"""
api/v1/digitalizacion.py — Digitalización IA de Historias Físicas (OCR + Verificación Humana)
=============================================================================================
Motor híbrido:
  1) Si existe GEMINI_API_KEY en entorno → Gemini Flash Vision (lee impresos y manuscritos).
  2) Por defecto (100% gratuito) → Extractor Clínico NLP sobre el texto OCR (Tesseract.js).
Al verificar el operador humano, crea o actualiza el expediente del paciente en PostgreSQL,
registra Nota de Evolución (visible en Historia Unificada y Dashboard de Morbilidad) y
archiva el documento escaneado original con auditoría inmutable.
Instituto Municipal de Salud Ana Francisca Pérez de León.
"""

import json
import os
import re
import urllib.request
from datetime import date, datetime, timezone
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.security import require_roles, hash_password
from app.db.session import get_db
from app.models.digitalizacion import DocumentoDigitalizado
from app.models.paciente import Paciente, PoliticaPrivacidadPaciente
from app.models.piloto import NotaEvolucion
from app.models.security import AuditoriaAcceso
from app.models.usuario import Usuario, Rol

router = APIRouter(prefix="/digitalizacion", tags=["Digitalización IA — Archivo Histórico"])


# ── Schemas ───────────────────────────────────────────────────────────────────

class AnalizarDocumentoRequest(BaseModel):
    texto_ocr: Optional[str] = ""
    imagen_b64: Optional[str] = None
    confianza_ocr: Optional[float] = 0.0
    tipo_documento: Optional[str] = "Historia Clínica F-052"


class GuardarDocumentoVerificadoRequest(BaseModel):
    tipo_documento: str = "Historia Clínica F-052"
    nombre_archivo: Optional[str] = "historia_escaneada.png"
    imagen_b64: Optional[str] = None
    texto_ocr_raw: Optional[str] = ""
    motor_ia: Optional[str] = "tesseract_nlp"
    confianza_ocr: Optional[float] = 0.0

    # Datos del paciente verificados por humano
    cedula: str
    nombre: str
    apellido: str
    fecha_nacimiento: Optional[date] = None
    sexo: Optional[str] = "M"
    telefono_principal: Optional[str] = None
    correo: Optional[str] = None
    direccion: Optional[str] = None
    tipo_sangre: Optional[str] = None
    alergias_conocidas: Optional[str] = None
    nombre_contacto_emergencia: Optional[str] = None
    telefono_emergencia: Optional[str] = None

    # Datos clínicos extraídos del documento físico
    servicio: Optional[str] = "Medicina General"
    motivo_consulta: Optional[str] = None
    diagnostico_cie10: Optional[str] = None
    diagnostico_desc: Optional[str] = None
    tratamiento_plan: Optional[str] = None
    fecha_documento: Optional[date] = None


# ── Helpers de Extracción Clínica NLP (100% Gratuito) ─────────────────────────

def _limpiar_cedula(val: str | None) -> str:
    return re.sub(r"\D", "", str(val or ""))


def _normalizar_fecha(texto_fecha: str | None) -> str | None:
    if not texto_fecha:
        return None
    t = texto_fecha.strip()
    m_iso = re.search(r"(\d{4})[-/](\d{1,2})[-/](\d{1,2})", t)
    if m_iso:
        y, mo, d = int(m_iso.group(1)), int(m_iso.group(2)), int(m_iso.group(3))
        if 1905 <= y <= 2030 and 1 <= mo <= 12 and 1 <= d <= 31:
            return f"{y:04d}-{mo:02d}-{d:02d}"
    m_lat = re.search(r"(\d{1,2})[-/](\d{1,2})[-/](\d{4})", t)
    if m_lat:
        d, mo, y = int(m_lat.group(1)), int(m_lat.group(2)), int(m_lat.group(3))
        if 1905 <= y <= 2030 and 1 <= mo <= 12 and 1 <= d <= 31:
            return f"{y:04d}-{mo:02d}-{d:02d}"
    return None


def _extraer_campos_nlp(texto: str) -> dict:
    """Extrae campos clínicos estructurados desde texto OCR en español venezolano."""
    t = texto or ""
    lineas = [l.strip() for l in t.splitlines() if l.strip()]

    def buscar_etiqueta(patrones: list[str]) -> str:
        for pat in patrones:
            m = re.search(pat, t, re.IGNORECASE | re.MULTILINE)
            if m and m.group(1):
                val = m.group(1).strip(" :-|_\t")
                val = re.split(r"\s{2,}|\||$", val)[0].strip()
                if val:
                    return val
        return ""

    # 1. Cédula venezolana (V-12.345.678 o C.I.: 12345678)
    ced_raw = buscar_etiqueta([
        r"(?:c\.?\s*i\.?|c[eé]dula(?:\s+de\s+identidad)?)\s*[:#\-]?\s*([VEJPGvejpg]?\s*[-.]?\s*[\d\.]{6,12})",
        r"\b[VEve]\s*-\s*([\d\.]{6,11})\b",
    ])
    cedula = _limpiar_cedula(ced_raw)

    # 2. Nombres y Apellidos
    nombres = buscar_etiqueta([
        r"(?:nombres?)\s*[:\-]\s*([^\n\r]{2,60})",
    ])
    apellidos = buscar_etiqueta([
        r"(?:apellidos?)\s*[:\-]\s*([^\n\r]{2,60})",
    ])
    if not nombres and not apellidos:
        completo = buscar_etiqueta([
            r"(?:paciente|titular|nombre\s+completo|apellidos\s+y\s+nombres)\s*[:\-]\s*([^\n\r]{3,80})",
        ])
        if completo:
            partes = completo.split()
            if len(partes) >= 2:
                mitad = len(partes) // 2
                nombres = " ".join(partes[:mitad])
                apellidos = " ".join(partes[mitad:])
            else:
                nombres = completo

    # Limpiar etiquetas pegadas en la misma línea
    for stop in ("C.I", "CEDULA", "CÉDULA", "EDAD", "SEXO", "TELEFONO", "TELÉFONO", "FECHA"):
        if nombres:
            nombres = re.split(rf"\b{stop}\b", nombres, flags=re.IGNORECASE)[0].strip(" :,-")
        if apellidos:
            apellidos = re.split(rf"\b{stop}\b", apellidos, flags=re.IGNORECASE)[0].strip(" :,-")

    # 3. Fecha de nacimiento
    fnac_raw = buscar_etiqueta([
        r"(?:fecha\s+(?:de\s+)?nac(?:imiento)?|f\.?\s*nac\.?)\s*[:\-]?\s*([\d/\-]{8,10})",
    ])
    fecha_nacimiento = _normalizar_fecha(fnac_raw)

    # 4. Sexo
    sexo_raw = buscar_etiqueta([r"(?:sexo|g[eé]nero)\s*[:\-]?\s*([A-Za-zÁÉÍÓÚáéíóú]+)"])
    sexo = "F" if sexo_raw.upper().startswith("F") else "M"

    # 5. Teléfono venezolano
    tel_match = re.search(r"\b(0?4(?:12|14|24|16|26|12)[-\s]?\d{3}[-\s]?\d{4}|\b0212[-\s]?\d{7})\b", t)
    telefono = ""
    if tel_match:
        d = re.sub(r"\D", "", tel_match.group(1))
        if len(d) == 10 and not d.startswith("0"):
            d = "0" + d
        if len(d) >= 11:
            telefono = f"{d[:4]}-{d[4:11]}"

    # 6. Correo electrónico
    mail_match = re.search(r"([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})", t)
    correo = mail_match.group(1).lower() if mail_match else ""

    # 7. Tipo de sangre
    sangre_match = re.search(
        r"(?:tipo\s+de\s+sangre|grupo\s+sangu[ií]neo|sangre)\s*[:\-]?\s*((?:AB|A|B|O)\s*[+-])",
        t,
        re.IGNORECASE,
    )
    if not sangre_match:
        sangre_match = re.search(r"\b((?:AB|A|B|O)[+-])\b", t)
    tipo_sangre = sangre_match.group(1).replace(" ", "").upper() if sangre_match else ""

    # 8. Alergias
    alergias = buscar_etiqueta([
        r"(?:alergias?(?:\s+conocidas)?|antecedentes\s+al[eé]rgicos)\s*[:\-]\s*([^\n\r]{2,120})",
    ])

    # 9. Dirección
    direccion = buscar_etiqueta([
        r"(?:direcci[oó]n(?:\s+actual)?|domicilio)\s*[:\-]\s*([^\n\r]{4,140})",
    ])

    # 10. Contacto de emergencia
    contacto_em = buscar_etiqueta([
        r"(?:contacto\s+(?:de\s+)?emergencia|avisar\s+a|familiar)\s*[:\-]\s*([^\n\r]{3,100})",
    ])

    # 11. Código CIE-10 y Diagnóstico
    cie_match = re.search(r"\b([A-TV-Z]\d{2}(?:\.\d{1,2})?)\b", t)
    diagnostico_cie10 = cie_match.group(1).upper() if cie_match else ""
    diagnostico_desc = buscar_etiqueta([
        r"(?:diagn[oó]stico(?:\s+cl[ií]nico|\s+de\s+admisi[oó]n|\s+final)?|impresi[oó]n\s+diagn[oó]stica|dx)\s*[:\-]\s*([^\n\r]{3,180})",
    ])

    # 12. Motivo y Tratamiento
    motivo = buscar_etiqueta([
        r"(?:motivo(?:\s+de\s+consulta|\s+de\s+admisi[oó]n)?|enfermedad\s+actual)\s*[:\-]\s*([^\n\r]{3,200})",
    ])
    tratamiento = buscar_etiqueta([
        r"(?:tratamiento|plan(?:\s+terap[eé]utico)?|conducta|indicaciones|rp\.?)\s*[:\-]\s*([^\n\r]{3,220})",
    ])
    servicio = buscar_etiqueta([
        r"(?:servicio|especialidad|departamento)\s*[:\-]\s*([^\n\r]{3,80})",
    ]) or "Medicina General"

    # Detectar cuánta información útil se extrajo
    campos = {
        "cedula": cedula,
        "nombre": nombres.title() if nombres else "",
        "apellido": apellidos.title() if apellidos else "",
        "fecha_nacimiento": fecha_nacimiento or "",
        "sexo": sexo,
        "telefono_principal": telefono,
        "correo": correo,
        "direccion": direccion,
        "tipo_sangre": tipo_sangre,
        "alergias_conocidas": alergias or "Ninguna conocida",
        "nombre_contacto_emergencia": contacto_em,
        "telefono_emergencia": "",
        "servicio": servicio,
        "motivo_consulta": motivo,
        "diagnostico_cie10": diagnostico_cie10,
        "diagnostico_desc": diagnostico_desc,
        "tratamiento_plan": tratamiento,
    }
    detectados = sum(1 for k in ("cedula", "nombre", "apellido", "fecha_nacimiento", "telefono_principal", "tipo_sangre", "diagnostico_desc", "motivo_consulta") if campos.get(k))
    return {"campos": campos, "campos_detectados": detectados, "total_lineas": len(lineas)}


def _intentar_gemini_vision(imagen_b64: str) -> dict | None:
    """Si GEMINI_API_KEY está configurada en el entorno, usa Gemini Flash Vision para leer incluso manuscritos."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key or not imagen_b64 or "base64," not in imagen_b64:
        return None
    try:
        cabecera, b64_data = imagen_b64.split("base64,", 1)
        mime = "image/jpeg"
        m_mime = re.search(r"data:(image/[a-zA-Z0-9.+-]+);", cabecera)
        if m_mime:
            mime = m_mime.group(1)

        prompt = (
            "Eres un asistente médico de digitalización de historias clínicas del MPPS Venezuela. "
            "Lee la imagen (impresa o manuscrita) y devuelve ÚNICAMENTE un objeto JSON válido con las claves: "
            "cedula (solo dígitos), nombre, apellido, fecha_nacimiento (YYYY-MM-DD o vacío), sexo (M o F), "
            "telefono_principal, correo, direccion, tipo_sangre, alergias_conocidas, nombre_contacto_emergencia, "
            "servicio, motivo_consulta, diagnostico_cie10, diagnostico_desc, tratamiento_plan, texto_completo. "
            "Si un campo no aparece, déjalo como cadena vacía."
        )
        body = {
            "contents": [{
                "parts": [
                    {"text": prompt},
                    {"inline_data": {"mime_type": mime, "data": b64_data}},
                ]
            }],
            "generationConfig": {"temperature": 0.1},
        }
        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={api_key}"
        req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=20) as resp:
            res = json.loads(resp.read().decode("utf-8"))
        txt = res["candidates"][0]["content"]["parts"][0]["text"]
        m_json = re.search(r"\{[\s\S]*\}", txt)
        if not m_json:
            return None
        parsed = json.loads(m_json.group(0))
        texto_completo = parsed.pop("texto_completo", "")
        return {"campos": parsed, "texto_extraido": texto_completo, "motor_ia": "gemini_vision", "confianza": 95.0}
    except Exception:
        return None


def _siguiente_historia(db: Session) -> str:
    anio = datetime.now(timezone.utc).year
    prefijo = f"HPL-{anio}-"
    existentes = db.query(Paciente.numero_historia).filter(Paciente.numero_historia.like(f"{prefijo}%")).all()
    max_num = 0
    for (nh,) in existentes:
        try:
            max_num = max(max_num, int(nh.replace(prefijo, "")))
        except Exception:
            pass
    cand = max_num + 1
    while db.query(Paciente).filter(Paciente.numero_historia == f"{prefijo}{str(cand).zfill(5)}").first():
        cand += 1
    return f"{prefijo}{str(cand).zfill(5)}"


def _siguiente_folio_evol(db: Session) -> str:
    anio = datetime.now(timezone.utc).year
    prefijo = f"EVOL-{anio}-"
    existentes = db.query(NotaEvolucion.folio).filter(NotaEvolucion.folio.like(f"{prefijo}%")).all()
    max_num = 0
    for (f,) in existentes:
        try:
            max_num = max(max_num, int(f.replace(prefijo, "")))
        except Exception:
            pass
    cand = max_num + 1
    while db.query(NotaEvolucion).filter(NotaEvolucion.folio == f"{prefijo}{str(cand).zfill(5)}").first():
        cand += 1
    return f"{prefijo}{str(cand).zfill(5)}"


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.post("/analizar", response_model=dict)
async def analizar_documento_ia(
    payload: AnalizarDocumentoRequest,
    current_user: Usuario = Depends(require_roles("admision", "medico", "admin")),
):
    """
    Analiza un documento físico escaneado y devuelve los campos estructurados
    listos para verificación humana (Human-in-the-Loop).
    """
    # 1. Intentar Gemini Vision si hay API Key configurada
    if payload.imagen_b64:
        res_gemini = _intentar_gemini_vision(payload.imagen_b64)
        if res_gemini:
            return {
                "status": "success",
                "data": res_gemini,
                "message": "Documento analizado con Gemini Vision IA.",
            }

    # 2. Motor gratuito: Extractor Clínico NLP sobre texto OCR
    res_nlp = _extraer_campos_nlp(payload.texto_ocr or "")
    return {
        "status": "success",
        "data": {
            "campos": res_nlp["campos"],
            "campos_detectados": res_nlp["campos_detectados"],
            "texto_extraido": payload.texto_ocr or "",
            "motor_ia": "tesseract_nlp",
            "confianza": round(float(payload.confianza_ocr or 85.0), 1),
        },
        "message": f"Se extrajeron {res_nlp['campos_detectados']} campos clínicos listos para verificación.",
    }


@router.post("/guardar", response_model=dict, status_code=status.HTTP_201_CREATED)
async def guardar_documento_verificado(
    payload: GuardarDocumentoVerificadoRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("admision", "medico", "admin")),
):
    """
    Guarda el documento verificado por el operador:
    - Crea o actualiza el paciente en PostgreSQL (M1)
    - Registra Nota de Evolución con el diagnóstico/tratamiento histórico (M2 + M3 Morbilidad)
    - Archiva el escaneo original en documentos_digitalizados con auditoría inmutable
    """
    ced = _limpiar_cedula(payload.cedula)
    if len(ced) < 6:
        raise HTTPException(status_code=422, detail="La cédula del paciente debe tener al menos 6 dígitos.")

    paciente = db.query(Paciente).filter(Paciente.cedula == ced).first()
    accion_paciente = "actualizado"

    if not paciente:
        accion_paciente = "creado"
        anio = datetime.now(timezone.utc).year
        num_historia = _siguiente_historia(db)

        usuario_pac = db.query(Usuario).filter(Usuario.cedula == ced).first()
        if not usuario_pac:
            rol_pac = db.query(Rol).filter(Rol.nombre == "paciente").first()
            usuario_pac = Usuario(
                cedula=ced,
                nombre=payload.nombre.strip().title(),
                apellido=payload.apellido.strip().title(),
                telefono=payload.telefono_principal,
                email=(payload.correo.strip().lower() if payload.correo and payload.correo.strip() else None),
                password_hash=hash_password(f"{ced}{anio}"),
                rol_id=rol_pac.id if rol_pac else 4,
                debe_cambiar_pass=True,
                activo=True,
            )
            db.add(usuario_pac)
            db.flush()

        paciente = Paciente(
            numero_historia=num_historia,
            cedula=ced,
            nombre=payload.nombre.strip().title(),
            apellido=payload.apellido.strip().title(),
            fecha_nacimiento=payload.fecha_nacimiento or date(1990, 1, 1),
            sexo="F" if str(payload.sexo or "M").upper().startswith("F") else "M",
            direccion=(payload.direccion or "Petare, Municipio Sucre").strip(),
            municipio="Sucre",
            estado_residencia="Miranda",
            telefono_principal=payload.telefono_principal,
            correo=(payload.correo.strip().lower() if payload.correo and payload.correo.strip() else None),
            telefono_emergencia=payload.telefono_emergencia,
            nombre_contacto_emergencia=payload.nombre_contacto_emergencia,
            tipo_sangre=payload.tipo_sangre or None,
            alergias_conocidas=payload.alergias_conocidas or "Ninguna conocida",
            usuario_id=usuario_pac.id,
            activo=True,
            estado_verificacion="verificado",
        )
        db.add(paciente)
        db.flush()
        db.add(PoliticaPrivacidadPaciente(
            paciente_id=paciente.id,
            permite_ver_historia=True,
            permite_teleconsulta=True,
            permite_compartir_qr=True,
            acepto_terminos=True,
        ))
    else:
        # Completar campos faltantes sin sobrescribir datos buenos existentes
        if payload.telefono_principal and not paciente.telefono_principal:
            paciente.telefono_principal = payload.telefono_principal
        if payload.correo and not getattr(paciente, "correo", None):
            paciente.correo = payload.correo.strip().lower()
        if payload.tipo_sangre and not paciente.tipo_sangre:
            paciente.tipo_sangre = payload.tipo_sangre
        if payload.alergias_conocidas and (not paciente.alergias_conocidas or paciente.alergias_conocidas.lower() == "ninguna conocida"):
            paciente.alergias_conocidas = payload.alergias_conocidas

    # Crear Nota de Evolución histórica si hay datos clínicos
    nota_id = None
    if any([payload.motivo_consulta, payload.diagnostico_desc, payload.tratamiento_plan]):
        diag_completo = (
            f"{payload.diagnostico_desc} ({payload.diagnostico_cie10})"
            if payload.diagnostico_cie10 and payload.diagnostico_desc
            else (payload.diagnostico_desc or "Registro digitalizado desde archivo físico (Z00.0)")
        )
        nota = NotaEvolucion(
            folio=_siguiente_folio_evol(db),
            paciente_id=paciente.id,
            cedula_paciente=paciente.cedula,
            nombre_paciente=f"{paciente.nombre} {paciente.apellido}",
            numero_historia=paciente.numero_historia,
            medico_id=current_user.id,
            medico_nombre=f"{current_user.nombre} {current_user.apellido} (Digitalización IA)",
            servicio=payload.servicio or "Archivo Histórico Digitalizado",
            motivo_nota=f"[{payload.tipo_documento}] {payload.motivo_consulta or 'Historia física digitalizada'}",
            subjetivo=payload.motivo_consulta or "Transcripción verificada de documento físico.",
            objetivo_signos=f"Documento original escaneado: {payload.nombre_archivo or 'Archivo físico'}.",
            diagnostico_actualizado=diag_completo,
            conducta_plan=payload.tratamiento_plan or "Archivo histórico integrado al expediente digital.",
            fecha_nota=payload.fecha_documento or date.today(),
            hora_nota=datetime.now().time().replace(microsecond=0),
            activo=True,
        )
        db.add(nota)
        db.flush()
        nota_id = nota.id

    # Archivar respaldo inmutable del escaneo
    doc = DocumentoDigitalizado(
        paciente_id=paciente.id,
        cedula_paciente=paciente.cedula,
        nombre_paciente=f"{paciente.nombre} {paciente.apellido}",
        numero_historia=paciente.numero_historia,
        tipo_documento=payload.tipo_documento,
        nombre_archivo=payload.nombre_archivo,
        imagen_b64=payload.imagen_b64,
        texto_ocr_raw=payload.texto_ocr_raw,
        datos_extraidos={
            "servicio": payload.servicio,
            "motivo_consulta": payload.motivo_consulta,
            "diagnostico_cie10": payload.diagnostico_cie10,
            "diagnostico_desc": payload.diagnostico_desc,
            "tratamiento_plan": payload.tratamiento_plan,
            "tipo_sangre": payload.tipo_sangre,
            "alergias_conocidas": payload.alergias_conocidas,
        },
        motor_ia=payload.motor_ia or "tesseract_nlp",
        confianza_ocr=payload.confianza_ocr or 0,
        estado="verificado",
        verificado_por_id=current_user.id,
        verificado_por_nombre=f"{current_user.nombre} {current_user.apellido}",
        nota_evolucion_id=nota_id,
    )
    db.add(doc)

    # Auditoría
    ip = request.client.host if request and request.client else "127.0.0.1"
    if ip in ("testclient", "localhost"):
        ip = "127.0.0.1"
    db.add(AuditoriaAcceso(
        usuario_id=current_user.id,
        usuario_cedula=current_user.cedula,
        usuario_rol=current_user.rol.nombre if current_user.rol else "admision",
        accion="DIGITALIZACION_IA_VERIFICADA",
        descripcion=(
            f"Documento '{payload.tipo_documento}' verificado e integrado al expediente "
            f"{paciente.numero_historia} (Paciente {accion_paciente}, C.I. {paciente.cedula})"
        ),
        entidad="documentos_digitalizados",
        paciente_cedula=paciente.cedula,
        ip_origen=ip,
        modulo="DIGITALIZACION_IA",
        exitoso=True,
    ))

    db.commit()
    db.refresh(doc)

    return {
        "status": "success",
        "data": {
            "documento_id": str(doc.id),
            "paciente_id": str(paciente.id),
            "numero_historia": paciente.numero_historia,
            "accion_paciente": accion_paciente,
            "nota_evolucion_id": str(nota_id) if nota_id else None,
        },
        "message": (
            f"Historia digitalizada y verificada correctamente. "
            f"Expediente {paciente.numero_historia} ({accion_paciente}) integrado."
        ),
    }


@router.get("/", response_model=dict)
async def listar_documentos_digitalizados(
    q: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("admision", "medico", "admin")),
):
    query = db.query(DocumentoDigitalizado)
    if q and q.strip():
        t = f"%{q.strip()}%"
        query = query.filter(
            (DocumentoDigitalizado.cedula_paciente.ilike(t)) |
            (DocumentoDigitalizado.nombre_paciente.ilike(t)) |
            (DocumentoDigitalizado.numero_historia.ilike(t))
        )
    docs = query.order_by(DocumentoDigitalizado.creado_en.desc()).limit(50).all()
    items = [
        {
            "id": str(d.id),
            "cedula_paciente": d.cedula_paciente,
            "nombre_paciente": d.nombre_paciente,
            "numero_historia": d.numero_historia,
            "tipo_documento": d.tipo_documento,
            "nombre_archivo": d.nombre_archivo,
            "imagen_b64": d.imagen_b64,
            "datos_extraidos": d.datos_extraidos,
            "motor_ia": d.motor_ia,
            "confianza_ocr": float(d.confianza_ocr or 0),
            "estado": d.estado,
            "verificado_por_nombre": d.verificado_por_nombre,
            "creado_en": d.creado_en.isoformat() if d.creado_en else None,
        }
        for d in docs
    ]
    return {
        "status": "success",
        "data": items,
        "message": f"{len(items)} documentos digitalizados.",
    }
