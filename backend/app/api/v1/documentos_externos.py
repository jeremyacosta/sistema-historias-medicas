"""
api/v1/documentos_externos.py — Documentos y Escaneos Subidos por el Paciente
=============================================================================
Permite que el paciente mantenga control completo de su historial clínico
subiendo o escaneando documentos externos (informes, laboratorios, placas RX,
récipes de otros centros).

Regla clínica de seguridad:
  - Todo archivo cargado por el paciente queda forzosamente etiquetado en el
    servidor como origen_carga = 'externo_paciente' y estado_verificacion =
    'pendiente_verificacion' para dejar explícito que NO proviene de entidad
    médica del Instituto y debe revisarse antes de tomar decisiones clínicas.
  - Solo un médico acreditado puede validar ('verificado_medico') u observar
    ('observado_no_confiable') el documento.
"""

from datetime import date, datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.core.security import get_current_user, require_roles
from app.db.session import get_db
from app.models.paciente import Paciente
from app.models.piloto import DocumentoExternoPaciente
from app.models.security import AuditoriaAcceso
from app.models.usuario import Usuario

router = APIRouter(
    prefix="/documentos-externos",
    tags=["Portal Paciente & M2 — Documentos Externos y Verificación"],
)

TIPOS_DOCUMENTO_PERMITIDOS = {
    "Informe Médico Externo",
    "Resultado de Laboratorio",
    "Estudio de Imagen / RX",
    "Récipe Externo",
    "Epicrisis Externa",
    "Otro Documento",
}

ESTADOS_VERIFICACION_MEDICA = {"verificado_medico", "observado_no_confiable"}


def _limpiar_ip(ip: Optional[str]) -> str:
    if not ip or ip in ("testclient", "localhost"):
        return "127.0.0.1"
    return ip


class DocumentoExternoCreate(BaseModel):
    titulo: str = Field(..., min_length=3, max_length=200)
    tipo_documento: str = Field(default="Informe Médico Externo", max_length=60)
    entidad_origen: str = Field(default="Centro / Laboratorio Externo", max_length=150)
    fecha_documento: Optional[date] = None
    notas_paciente: Optional[str] = Field(default="", max_length=1000)
    nombre_archivo: Optional[str] = Field(default="documento_escaneado", max_length=200)
    mime_type: str = Field(..., max_length=100)
    archivo_base64: str = Field(..., min_length=30)


class DocumentoVerificacionUpdate(BaseModel):
    estado_verificacion: str
    observacion_medica: Optional[str] = Field(default="", max_length=1000)


def _serializar(d: DocumentoExternoPaciente) -> dict:
    return {
        "id": str(d.id),
        "codigo_documento": d.codigo_documento,
        "cedula_paciente": d.cedula_paciente,
        "numero_historia": d.numero_historia,
        "titulo": d.titulo,
        "tipo_documento": d.tipo_documento,
        "entidad_origen": d.entidad_origen,
        "fecha_documento": d.fecha_documento.isoformat() if d.fecha_documento else "",
        "notas_paciente": d.notas_paciente or "",
        "nombre_archivo": d.nombre_archivo or "",
        "mime_type": d.mime_type,
        "archivo_base64": d.archivo_base64,
        "origen_carga": d.origen_carga,
        "estado_verificacion": d.estado_verificacion,
        "verificado_por_nombre": d.verificado_por_nombre or "",
        "observacion_medica": d.observacion_medica or "",
        "fecha_verificacion": (
            d.fecha_verificacion.strftime("%d/%m/%Y %H:%M") if d.fecha_verificacion else ""
        ),
        "subido_en": d.subido_en.strftime("%d/%m/%Y %H:%M") if d.subido_en else "",
    }


@router.get("/mis-documentos", response_model=dict)
async def listar_mis_documentos(
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("paciente")),
):
    docs = (
        db.query(DocumentoExternoPaciente)
        .filter(DocumentoExternoPaciente.cedula_paciente == current_user.cedula)
        .order_by(desc(DocumentoExternoPaciente.subido_en))
        .all()
    )
    return {
        "status": "success",
        "data": [_serializar(d) for d in docs],
        "message": f"{len(docs)} documento(s) externo(s) en tu historial.",
    }


@router.post("/mis-documentos", status_code=status.HTTP_201_CREATED, response_model=dict)
async def subir_documento_externo(
    body: DocumentoExternoCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("paciente")),
):
    paciente = db.query(Paciente).filter(Paciente.cedula == current_user.cedula).first()
    if not paciente:
        raise HTTPException(
            status_code=404,
            detail="No se encontró tu ficha de paciente asociada en el Instituto.",
        )

    archivo = body.archivo_base64.strip()
    if not (archivo.startswith("data:image/") or archivo.startswith("data:application/pdf")):
        raise HTTPException(
            status_code=400,
            detail="Solo se permiten imágenes escaneadas (JPG/PNG/WEBP) o archivos PDF.",
        )
    if len(archivo) > 5_800_000:
        raise HTTPException(
            status_code=413,
            detail="El archivo excede el tamaño máximo permitido (aprox. 4 MB).",
        )

    tipo_doc = (
        body.tipo_documento
        if body.tipo_documento in TIPOS_DOCUMENTO_PERMITIDOS
        else "Otro Documento"
    )

    total = db.query(DocumentoExternoPaciente).count()
    codigo = f"EXT-{datetime.now(timezone.utc).year}-{total + 1:05d}"
    while db.query(DocumentoExternoPaciente).filter(DocumentoExternoPaciente.codigo_documento == codigo).first():
        total += 1
        codigo = f"EXT-{datetime.now(timezone.utc).year}-{total + 1:05d}"

    # Se fuerza siempre el estado pendiente_verificacion desde el servidor
    nuevo = DocumentoExternoPaciente(
        codigo_documento=codigo,
        paciente_id=paciente.id,
        cedula_paciente=paciente.cedula,
        numero_historia=paciente.numero_historia,
        titulo=body.titulo.strip(),
        tipo_documento=tipo_doc,
        entidad_origen=body.entidad_origen.strip() or "Centro / Laboratorio Externo",
        fecha_documento=body.fecha_documento or date.today(),
        notas_paciente=(body.notas_paciente or "").strip(),
        nombre_archivo=(body.nombre_archivo or "documento_escaneado").strip(),
        mime_type=body.mime_type.strip(),
        archivo_base64=archivo,
        origen_carga="externo_paciente",
        estado_verificacion="pendiente_verificacion",
    )
    db.add(nuevo)
    db.flush()

    db.add(
        AuditoriaAcceso(
            usuario_id=current_user.id,
            usuario_cedula=current_user.cedula,
            usuario_rol="paciente",
            accion="DOC_EXTERNO_SUBIDO",
            descripcion=(
                f"Paciente subió documento externo {codigo} ({tipo_doc}) "
                f"marcado PENDIENTE POR VERIFICAR"
            ),
            entidad="documentos_externos_paciente",
            entidad_id=nuevo.id,
            paciente_cedula=paciente.cedula,
            ip_origen=_limpiar_ip(request.client.host if request.client else None),
            modulo="Billetera Paciente",
            exitoso=True,
        )
    )
    db.commit()
    db.refresh(nuevo)

    return {
        "status": "success",
        "data": _serializar(nuevo),
        "message": "Documento cargado en tu historia con estado PENDIENTE POR VERIFICAR.",
    }


@router.delete("/mis-documentos/{doc_id}", response_model=dict)
async def eliminar_mi_documento_pendiente(
    doc_id: str,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("paciente")),
):
    doc = db.query(DocumentoExternoPaciente).filter(DocumentoExternoPaciente.id == doc_id).first()
    if not doc or doc.cedula_paciente != current_user.cedula:
        raise HTTPException(status_code=404, detail="Documento no encontrado.")
    if doc.estado_verificacion != "pendiente_verificacion":
        raise HTTPException(
            status_code=409,
            detail="No se puede eliminar un documento que ya fue revisado por un médico.",
        )

    db.delete(doc)
    db.commit()
    return {
        "status": "success",
        "message": "Documento pendiente retirado de tu historial.",
    }


@router.get("/paciente/{cedula}", response_model=dict)
async def listar_documentos_paciente_medico(
    cedula: str,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("medico")),
):
    cedula_limpia = "".join(c for c in cedula if c.isdigit())
    docs = (
        db.query(DocumentoExternoPaciente)
        .filter(DocumentoExternoPaciente.cedula_paciente == cedula_limpia)
        .order_by(desc(DocumentoExternoPaciente.subido_en))
        .all()
    )
    return {
        "status": "success",
        "data": [_serializar(d) for d in docs],
        "message": f"{len(docs)} documento(s) externo(s) del paciente.",
    }


@router.patch("/{doc_id}/verificar", response_model=dict)
async def verificar_documento_externo_medico(
    doc_id: str,
    body: DocumentoVerificacionUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("medico")),
):
    if body.estado_verificacion not in ESTADOS_VERIFICACION_MEDICA:
        raise HTTPException(
            status_code=400,
            detail="Estado inválido. Use 'verificado_medico' u 'observado_no_confiable'.",
        )

    doc = db.query(DocumentoExternoPaciente).filter(DocumentoExternoPaciente.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Documento externo no encontrado.")

    nombre_medico = f"Dr./Dra. {current_user.nombre} {current_user.apellido}".strip()
    doc.estado_verificacion = body.estado_verificacion
    doc.verificado_por_id = current_user.id
    doc.verificado_por_nombre = nombre_medico
    doc.observacion_medica = (body.observacion_medica or "").strip()
    doc.fecha_verificacion = datetime.now(timezone.utc)

    db.add(
        AuditoriaAcceso(
            usuario_id=current_user.id,
            usuario_cedula=current_user.cedula,
            usuario_rol="medico",
            accion="DOC_EXTERNO_VERIFICADO",
            descripcion=(
                f"{nombre_medico} marcó documento externo {doc.codigo_documento} "
                f"como {body.estado_verificacion}"
            ),
            entidad="documentos_externos_paciente",
            entidad_id=doc.id,
            paciente_cedula=doc.cedula_paciente,
            ip_origen=_limpiar_ip(request.client.host if request.client else None),
            modulo="Historias M2",
            exitoso=True,
        )
    )
    db.commit()
    db.refresh(doc)

    return {
        "status": "success",
        "data": _serializar(doc),
        "message": f"Estado actualizado a {body.estado_verificacion}.",
    }
