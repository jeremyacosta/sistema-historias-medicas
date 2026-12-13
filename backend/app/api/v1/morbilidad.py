"""
api/v1/morbilidad.py — Endpoints: Morbilidad y Control de Actividad Médica (M3)
===============================================================================
Control y registro de actividades clínicas diarias, chequeo por día,
chequeo por cédula de paciente y auditoría de productividad médica.
Instituto Municipal de Salud Ana Francisca Pérez de León.
"""

from datetime import date, datetime, timezone
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session
from sqlalchemy import func, desc

from app.core.security import get_current_user, require_roles
from app.db.session import get_db
from app.models.morbilidad import ActividadMorbilidad
from app.models.paciente import Paciente
from app.models.usuario import Usuario
from app.models.security import AuditoriaAcceso
from app.schemas.morbilidad import (
    ActividadMorbilidadCreate,
    ActividadMorbilidadResponse,
    ResumenMorbilidadDiaria
)

router = APIRouter(prefix="/morbilidad", tags=["M3 — Morbilidad y Control Médico"])


def _limpiar_ip(ip: Optional[str]) -> str:
    if not ip or ip in ("testclient", "localhost"):
        return "127.0.0.1"
    return ip


@router.post("/", response_model=dict, status_code=status.HTTP_201_CREATED)
async def registrar_actividad_morbilidad(
    payload: ActividadMorbilidadCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("medico", "admision")),
):
    """
    Registra una actividad médica en el censo de morbilidad hospitalaria.
    Verifica que el paciente exista y asocia al médico activo.
    """
    # 1. Buscar expediente del paciente
    paciente = db.query(Paciente).filter(
        Paciente.cedula == payload.cedula_paciente,
        Paciente.activo == True
    ).first()

    if not paciente:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No se encontró un expediente activo para la cédula {payload.cedula_paciente}."
        )

    # 2. Crear actividad
    fecha_hoy = payload.fecha_actividad or date.today()
    hora_actual = datetime.now(timezone.utc).time()

    actividad = ActividadMorbilidad(
        paciente_id=paciente.id,
        cedula_paciente=paciente.cedula,
        nombre_paciente=paciente.nombre_completo,
        numero_historia=paciente.numero_historia,
        medico_id=current_user.id,
        medico_nombre=current_user.nombre_completo,
        medico_cedula=current_user.cedula,
        servicio=payload.servicio or "Emergencia Adultos",
        tipo_atencion=payload.tipo_atencion or "Emergencia",
        motivo_atencion=payload.motivo_atencion,
        diagnostico_cie10=payload.diagnostico_cie10,
        diagnostico_desc=payload.diagnostico_desc,
        conducta_tratamiento=payload.conducta_tratamiento,
        destino_egreso=payload.destino_egreso or "Alta Médica",
        fecha_actividad=fecha_hoy,
        hora_actividad=hora_actual,
        activo=True
    )
    db.add(actividad)
    db.flush()

    # 3. Auditoría inmutable
    client_ip = _limpiar_ip(request.client.host if request.client else None)
    auditoria = AuditoriaAcceso(
        usuario_id=current_user.id,
        usuario_cedula=current_user.cedula,
        usuario_rol=current_user.rol.nombre if current_user.rol else "medico",
        accion="REGISTRO_ACTIVIDAD_MORBILIDAD",
        descripcion=f"Registro de morbilidad médica en {payload.servicio} (CIE-10: {payload.diagnostico_cie10 or 'N/A'})",
        entidad="actividades_morbilidad",
        entidad_id=str(actividad.id),
        paciente_cedula=paciente.cedula,
        ip_origen=client_ip,
        modulo="M3_MORBILIDAD",
        exitoso=True
    )
    db.add(auditoria)
    db.commit()
    db.refresh(actividad)

    return {
        "status": "success",
        "data": ActividadMorbilidadResponse.model_validate(actividad).model_dump(mode="json"),
        "message": f"Atención médica registrada exitosamente en el libro de morbilidad."
    }


@router.get("/dia", response_model=dict)
async def consultar_morbilidad_por_dia(
    fecha: Optional[date] = Query(default=None, description="Fecha a consultar (YYYY-MM-DD). Por defecto: hoy"),
    servicio: Optional[str] = Query(default=None, description="Filtrar por servicio hospitalario"),
    medico_id: Optional[str] = Query(default=None, description="Filtrar por ID del médico tratante"),
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("medico", "admision")),
):
    """
    CHEQUEO POR DÍA: Retorna todas las atenciones médicas y estadísticas
    agregadas para una fecha determinada.
    """
    fecha_consulta = fecha or date.today()

    query = db.query(ActividadMorbilidad).filter(
        ActividadMorbilidad.fecha_actividad == fecha_consulta,
        ActividadMorbilidad.activo == True
    )

    if servicio and servicio != "TODOS":
        query = query.filter(ActividadMorbilidad.servicio.ilike(f"%{servicio.strip()}%"))

    if medico_id:
        query = query.filter(ActividadMorbilidad.medico_id == medico_id)

    atenciones = query.order_by(ActividadMorbilidad.hora_actividad.desc()).all()

    # Métricas agregadas del día
    por_servicio = {}
    por_destino = {}
    diagnosticos_cont = {}
    pacientes_unicos = set()

    for a in atenciones:
        pacientes_unicos.add(a.cedula_paciente)
        por_servicio[a.servicio] = por_servicio.get(a.servicio, 0) + 1
        por_destino[a.destino_egreso] = por_destino.get(a.destino_egreso, 0) + 1
        if a.diagnostico_cie10:
            clave = f"{a.diagnostico_cie10} — {a.diagnostico_desc or ''}".strip()
            diagnosticos_cont[clave] = diagnosticos_cont.get(clave, 0) + 1

    top_diagnosticos = [
        {"diagnostico": k, "cantidad": v}
        for k, v in sorted(diagnosticos_cont.items(), key=lambda x: x[1], reverse=True)[:5]
    ]

    items = [ActividadMorbilidadResponse.model_validate(a).model_dump(mode="json") for a in atenciones]

    resumen = {
        "fecha": fecha_consulta.isoformat(),
        "total_atenciones": len(atenciones),
        "total_pacientes_unicos": len(pacientes_unicos),
        "por_servicio": por_servicio,
        "por_destino": por_destino,
        "top_diagnosticos": top_diagnosticos,
        "atenciones": items
    }

    return {
        "status": "success",
        "data": resumen,
        "message": f"Reporte de morbilidad del día {fecha_consulta.isoformat()} cargado con éxito."
    }


@router.get("/paciente/{cedula}", response_model=dict)
async def consultar_morbilidad_por_paciente(
    cedula: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("medico", "admision")),
):
    """
    CHEQUEO POR CÉDULA: Retorna el historial cronológico completo de atenciones
    recibidas por un paciente en el Instituto.
    """
    cedula_limpia = cedula.strip().upper()
    paciente = db.query(Paciente).filter(
        Paciente.cedula == cedula_limpia,
        Paciente.activo == True
    ).first()

    if not paciente:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No se encontró ningún expediente activo para la cédula {cedula_limpia}."
        )

    atenciones = db.query(ActividadMorbilidad).filter(
        ActividadMorbilidad.paciente_id == paciente.id,
        ActividadMorbilidad.activo == True
    ).order_by(ActividadMorbilidad.fecha_actividad.desc(), ActividadMorbilidad.hora_actividad.desc()).all()

    items = [ActividadMorbilidadResponse.model_validate(a).model_dump(mode="json") for a in atenciones]

    # Auditoría de consulta
    client_ip = _limpiar_ip(request.client.host if request.client else None)
    auditoria = AuditoriaAcceso(
        usuario_id=current_user.id,
        usuario_cedula=current_user.cedula,
        usuario_rol=current_user.rol.nombre if current_user.rol else "medico",
        accion="CONSULTA_MORBILIDAD_PACIENTE",
        descripcion=f"Chequeo de historial de morbilidad para cédula {cedula_limpia}",
        entidad="actividades_morbilidad",
        entidad_id=str(paciente.id),
        paciente_cedula=cedula_limpia,
        ip_origen=client_ip,
        modulo="M3_MORBILIDAD",
        exitoso=True
    )
    db.add(auditoria)
    db.commit()

    return {
        "status": "success",
        "data": {
            "paciente": {
                "id": str(paciente.id),
                "numero_historia": paciente.numero_historia,
                "cedula": paciente.cedula,
                "nombre_completo": paciente.nombre_completo,
                "tipo_sangre": paciente.tipo_sangre,
                "alergias_conocidas": paciente.alergias_conocidas
            },
            "total_atenciones": len(items),
            "atenciones": items
        },
        "message": f"Historial de morbilidad recuperado para el paciente {paciente.nombre_completo}."
    }


@router.get("/doctor/resumen", response_model=dict)
async def control_actividad_doctor(
    fecha: Optional[date] = Query(default=None, description="Fecha a evaluar (por defecto: hoy)"),
    medico_id: Optional[str] = Query(default=None, description="ID del médico (por defecto: el usuario autenticado)"),
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("medico", "admision")),
):
    """
    CONTROL DE ACTIVIDAD DEL DOCTOR: Métricas de atenciones, tiempo y destinos
    del médico de guardia o especialista.
    """
    target_medico_id = medico_id or str(current_user.id)
    fecha_eval = fecha or date.today()

    atenciones = db.query(ActividadMorbilidad).filter(
        ActividadMorbilidad.medico_id == target_medico_id,
        ActividadMorbilidad.fecha_actividad == fecha_eval,
        ActividadMorbilidad.activo == True
    ).order_by(ActividadMorbilidad.hora_actividad.desc()).all()

    por_servicio = {}
    por_destino = {}
    for a in atenciones:
        por_servicio[a.servicio] = por_servicio.get(a.servicio, 0) + 1
        por_destino[a.destino_egreso] = por_destino.get(a.destino_egreso, 0) + 1

    items = [ActividadMorbilidadResponse.model_validate(a).model_dump(mode="json") for a in atenciones]

    return {
        "status": "success",
        "data": {
            "fecha": fecha_eval.isoformat(),
            "medico_id": target_medico_id,
            "total_pacientes_atendidos": len(atenciones),
            "por_servicio": por_servicio,
            "por_destino": por_destino,
            "atenciones": items
        },
        "message": f"Resumen de actividad del doctor generado para el {fecha_eval.isoformat()}."
    }


@router.get("/dashboard", response_model=dict)
async def dashboard_epidemiologico_morbilidad(
    periodo: str = Query(default="mes", description="dia | semana | mes | ano"),
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("admision", "medico", "admin")),
):
    """
    DASHBOARD EPIDEMIOLÓGICO DE MORBILIDAD (M3)
    Alimentado en tiempo real por:
      - actividades_morbilidad (EPI-12)
      - historias_emergencia_051 (F-051)
      - notas_evolucion (SOAP M2)
      - recetas_medicas (F-001 M5)
    Permite visualizar padecimientos, enfermedades en cantidades, demografía
    y evolución temporal por día, semana, mes y año.
    """
    from datetime import timedelta
    from collections import Counter
    from app.models.historia import HistoriaEmergencia051
    from app.models.piloto import NotaEvolucion
    from app.models.receta import RecetaMedica001

    p = (periodo or "mes").lower().strip()
    if p not in ("dia", "semana", "mes", "ano"):
        p = "mes"

    hoy = date.today()
    ahora = datetime.now(timezone.utc)

    if p == "dia":
        desde_date = hoy
        desde_dt = ahora.replace(hour=0, minute=0, second=0, microsecond=0)
        rango_label = f"Hoy ({hoy.strftime('%d/%m/%Y')})"
    elif p == "semana":
        desde_date = hoy - timedelta(days=6)
        desde_dt = ahora - timedelta(days=6)
        rango_label = f"Últimos 7 días ({desde_date.strftime('%d/%m')} — {hoy.strftime('%d/%m/%Y')})"
    elif p == "mes":
        desde_date = hoy - timedelta(days=29)
        desde_dt = ahora - timedelta(days=29)
        rango_label = f"Últimos 30 días ({desde_date.strftime('%d/%m')} — {hoy.strftime('%d/%m/%Y')})"
    else:
        desde_date = date(hoy.year, 1, 1)
        desde_dt = datetime(hoy.year, 1, 1, tzinfo=timezone.utc)
        rango_label = f"Año {hoy.year} (Ene — Dic)"

    # Consultar las 4 fuentes clínicas de historias
    morb_rows = db.query(ActividadMorbilidad).filter(
        ActividadMorbilidad.activo == True,
        ActividadMorbilidad.fecha_actividad >= desde_date,
    ).all()

    emerg_rows = db.query(HistoriaEmergencia051).filter(
        HistoriaEmergencia051.activo == True,
        HistoriaEmergencia051.fecha_atencion >= desde_dt,
    ).all()

    notas_rows = db.query(NotaEvolucion).filter(
        NotaEvolucion.activo == True,
        NotaEvolucion.fecha_nota >= desde_date,
    ).all()

    rec_rows = db.query(RecetaMedica001).filter(
        RecetaMedica001.activo == True,
        RecetaMedica001.fecha_emision >= desde_date,
    ).all()

    # Mapa rápido de pacientes para demografía (sexo y edad)
    pacientes_all = db.query(Paciente).filter(Paciente.activo == True).all()
    pac_by_ced = {pc.cedula: pc for pc in pacientes_all}

    # Unificar registros clínicos con (enfermedad, cie10, servicio, cedula, fecha_date, hora_int, fuente)
    eventos = []

    def _norm_dx(cie10: Optional[str], desc: Optional[str]) -> tuple[str, str]:
        c = (cie10 or "").strip().upper()
        d = (desc or "").strip()
        if not d and not c:
            return ("Z00.0", "Consulta / Evaluación Clínica General")
        if not d:
            d = f"Diagnóstico CIE-10 {c}"
        if not c:
            # Extraer posible código CIE-10 dentro del texto ej: (I10) o Z00.0
            import re
            m = re.search(r"\b([A-Z]\d{2}(?:\.\d{1,2})?)\b", d.upper())
            c = m.group(1) if m else "CLIN"
        return (c, d[:90])

    for m in morb_rows:
        c, d = _norm_dx(m.diagnostico_cie10, m.diagnostico_desc or m.motivo_atencion)
        h = m.hora_actividad.hour if m.hora_actividad else 12
        eventos.append((c, d, m.servicio or "Consulta Externa", m.cedula_paciente, m.fecha_actividad, h, "EPI-12"))

    for e in emerg_rows:
        c, d = _norm_dx(e.diagnostico_cie10, e.diagnostico_desc or e.motivo_consulta)
        f_dt = e.fecha_atencion or ahora
        eventos.append((c, d, "Emergencia Adultos", e.cedula_paciente, f_dt.date(), f_dt.hour, "F-051"))

    for n in notas_rows:
        c, d = _norm_dx(None, n.diagnostico_actualizado or n.motivo_nota)
        h = n.hora_nota.hour if n.hora_nota else 12
        eventos.append((c, d, n.servicio or "Consulta Externa", n.cedula_paciente, n.fecha_nota, h, "SOAP"))

    for r in rec_rows:
        c, d = _norm_dx(r.diagnostico_cie10, r.diagnostico_desc)
        eventos.append((c, d, "Prescripción F-001", r.cedula_paciente, r.fecha_emision, 12, "F-001"))

    # Contadores de enfermedades, servicios y demografía
    dx_counter = Counter()
    dx_cie_map = {}
    srv_counter = Counter()
    cedulas_unicas = set()
    sexo_counter = Counter({"Masculino": 0, "Femenino": 0})
    etario_counter = Counter({"0-14 años": 0, "15-29 años": 0, "30-59 años": 0, "60+ años": 0})

    for c, d, srv, ced, f_d, h_i, fuente in eventos:
        dx_counter[d] += 1
        dx_cie_map.setdefault(d, c)
        srv_counter[srv] += 1
        if ced:
            cedulas_unicas.add(ced)
            pac = pac_by_ced.get(ced)
            if pac:
                if (pac.sexo or "").upper() == "F":
                    sexo_counter["Femenino"] += 1
                else:
                    sexo_counter["Masculino"] += 1
                if pac.fecha_nacimiento:
                    edad = hoy.year - pac.fecha_nacimiento.year - ((hoy.month, hoy.day) < (pac.fecha_nacimiento.month, pac.fecha_nacimiento.day))
                    if edad < 15:
                        etario_counter["0-14 años"] += 1
                    elif edad < 30:
                        etario_counter["15-29 años"] += 1
                    elif edad < 60:
                        etario_counter["30-59 años"] += 1
                    else:
                        etario_counter["60+ años"] += 1

    total_casos = len(eventos)
    denom = total_casos or 1

    top_enfermedades = [
        {
            "cie10": dx_cie_map.get(nombre, "CLIN"),
            "enfermedad": nombre,
            "cantidad": cnt,
            "porcentaje": round((cnt / denom) * 100, 1),
        }
        for nombre, cnt in dx_counter.most_common(10)
    ]

    por_servicio = [
        {
            "servicio": srv,
            "cantidad": cnt,
            "porcentaje": round((cnt / denom) * 100, 1),
        }
        for srv, cnt in srv_counter.most_common(8)
    ]

    # Serie de evolución temporal según período elegido
    evolucion_temporal = []
    if p == "dia":
        bloques = [
            ("00-04h", 0, 4), ("04-08h", 4, 8), ("08-12h", 8, 12),
            ("12-16h", 12, 16), ("16-20h", 16, 20), ("20-24h", 20, 24),
        ]
        for lbl, h1, h2 in bloques:
            cnt = sum(1 for ev in eventos if h1 <= ev[5] < h2)
            evolucion_temporal.append({"etiqueta": lbl, "casos": cnt})
    elif p == "semana":
        dias_lbl = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]
        for i in range(6, -1, -1):
            d_i = hoy - timedelta(days=i)
            cnt = sum(1 for ev in eventos if ev[4] == d_i)
            evolucion_temporal.append({"etiqueta": f"{dias_lbl[d_i.weekday()]} {d_i.day}", "casos": cnt})
    elif p == "mes":
        # 6 bloques de 5 días para cubrir 30 días limpiamente
        for b in range(5, -1, -1):
            fin_b = hoy - timedelta(days=b * 5)
            ini_b = fin_b - timedelta(days=4)
            cnt = sum(1 for ev in eventos if ev[4] and ini_b <= ev[4] <= fin_b)
            evolucion_temporal.append({"etiqueta": f"{ini_b.day:02d}-{fin_b.day:02d}/{fin_b.month:02d}", "casos": cnt})
    else:
        meses_lbl = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"]
        for m_idx in range(1, 13):
            cnt = sum(1 for ev in eventos if ev[4] and ev[4].year == hoy.year and ev[4].month == m_idx)
            evolucion_temporal.append({"etiqueta": meses_lbl[m_idx - 1], "casos": cnt})

    principal = top_enfermedades[0] if top_enfermedades else None

    return {
        "status": "success",
        "data": {
            "periodo": p,
            "rango_label": rango_label,
            "kpis": {
                "total_casos": total_casos,
                "pacientes_unicos": len(cedulas_unicas),
                "enfermedades_distintas": len(dx_counter),
                "padecimiento_principal": principal["enfermedad"] if principal else "Sin registros en período",
                "cie10_principal": principal["cie10"] if principal else "—",
                "porcentaje_principal": principal["porcentaje"] if principal else 0,
                "fuentes": {
                    "epi12": len(morb_rows),
                    "emergencias_051": len(emerg_rows),
                    "notas_soap": len(notas_rows),
                    "recetas_001": len(rec_rows),
                },
            },
            "top_enfermedades": top_enfermedades,
            "por_servicio": por_servicio,
            "evolucion_temporal": evolucion_temporal,
            "por_sexo": [{"sexo": k, "cantidad": v} for k, v in sexo_counter.items()],
            "por_grupo_etario": [{"grupo": k, "cantidad": v} for k, v in etario_counter.items()],
        },
        "message": f"Dashboard epidemiológico generado para período '{p}'.",
    }
