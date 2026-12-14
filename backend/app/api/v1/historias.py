"""
api/v1/historias.py — Endpoints: Historias Clínicas (051 Emergencia y Consulta)
================================================================================
Maneja el registro de Historias de Emergencia (F-051, 48 horas) por el médico de guardia
y la consulta unificada del expediente histórico para el Historial Clínico del Doctor.
Instituto Municipal de Salud Ana Francisca Pérez de León.
"""

from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user, require_roles
from app.db.session import get_db
from app.models.paciente import Paciente
from app.models.historia import HistoriaEmergencia051
from app.models.piloto import NotaEvolucion, OrdenParaclinica, CitaConsulta
from app.models.receta import RecetaMedica001
from app.models.usuario import Usuario
from app.models.security import AuditoriaAcceso
from app.schemas.historia import HistoriaEmergencia051Create, HistoriaEmergencia051Response
from app.schemas.paciente import PacienteResponse

router = APIRouter(prefix="/historias", tags=["M2 — Historias Clínicas y Emergencias"])


def _limpiar_ip(ip: Optional[str]) -> str:
    if not ip or ip in ("testclient", "localhost"):
        return "127.0.0.1"
    return ip


@router.post("/emergencia-051", response_model=dict, status_code=status.HTTP_201_CREATED)
async def registrar_historia_051(
    payload: HistoriaEmergencia051Create,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("medico")),
):
    """
    Registro oficial de Historia Clínica de Emergencia F-051 (Validez: 48 Horas).
    Uso exclusivo para Médicos de Guardia.
    """
    # 1. Verificar existencia del paciente
    paciente = db.query(Paciente).filter(
        Paciente.cedula == payload.paciente_cedula,
        Paciente.activo == True
    ).first()

    if not paciente:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No se encontró ningún expediente activo para la cédula {payload.paciente_cedula}."
        )

    # 2. Crear registro F-051
    nueva_historia = HistoriaEmergencia051(
        paciente_id=paciente.id,
        numero_historia=paciente.numero_historia,
        cedula_paciente=paciente.cedula,
        medico_id=current_user.id,
        fecha_atencion=datetime.now(timezone.utc),
        ta_sistolica=payload.ta_sistolica,
        ta_diastolica=payload.ta_diastolica,
        spo2=payload.spo2,
        frecuencia_cardiaca=payload.frecuencia_cardiaca,
        temperatura=payload.temperatura,
        motivo_consulta=payload.motivo_consulta,
        examen_fisico=payload.examen_fisico,
        diagnostico_cie10=payload.diagnostico_cie10,
        diagnostico_desc=payload.diagnostico_desc,
        tratamiento=payload.tratamiento,
        requiere_hospitalizacion=payload.requiere_hospitalizacion,
        derivado_cirugia=payload.derivado_cirugia,
        resolucion=payload.resolucion,
        activo=True
    )
    db.add(nueva_historia)
    db.flush()

    # 3. Auditoría inmutable de atención de emergencia
    client_ip = _limpiar_ip(request.client.host if request.client else None)
    auditoria = AuditoriaAcceso(
        usuario_id=current_user.id,
        usuario_cedula=current_user.cedula,
        usuario_rol=current_user.rol.nombre if current_user.rol else "medico",
        accion="REGISTRO_HISTORIA_EMERGENCIA_051",
        descripcion=f"Atención de emergencia F-051 para historia {paciente.numero_historia} (CIE-10: {payload.diagnostico_cie10 or 'N/A'})",
        entidad="historias_emergencia_051",
        entidad_id=str(nueva_historia.id),
        paciente_cedula=paciente.cedula,
        ip_origen=client_ip,
        modulo="M2_EMERGENCIA_051",
        exitoso=True
    )
    db.add(auditoria)
    db.commit()
    db.refresh(nueva_historia)

    # Formatear respuesta con nombre de médico
    resp_data = HistoriaEmergencia051Response.model_validate(nueva_historia).model_dump(mode="json")
    resp_data["medico_nombre"] = current_user.nombre_completo

    return {
        "status": "success",
        "data": resp_data,
        "message": f"Historia F-051 registrada exitosamente para el paciente {paciente.nombre_completo}."
    }


@router.get("/paciente/{cedula}", response_model=dict)
async def consultar_historial_paciente(
    cedula: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("medico", "admision", "admin")),
):
    """
    Consulta integral y unificada del expediente del paciente para Médicos y Admisión.
    Retorna filiación F-052, emergencias F-051, notas de evolución SOAP, récipes F-001,
    órdenes paraclínicas M8 y citas médicas.
    """
    ced_limpia = "".join(c for c in cedula if c.isdigit()) or cedula.strip()
    paciente = db.query(Paciente).filter(
        Paciente.cedula == ced_limpia,
        Paciente.activo == True
    ).first()

    if not paciente:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No se encontró ningún paciente con la cédula {ced_limpia}."
        )

    # 1. Historias de emergencia 051
    historias = db.query(HistoriaEmergencia051).filter(
        HistoriaEmergencia051.paciente_id == paciente.id,
        HistoriaEmergencia051.activo == True
    ).order_by(HistoriaEmergencia051.fecha_atencion.desc()).all()

    items = []
    for h in historias:
        item = HistoriaEmergencia051Response.model_validate(h).model_dump(mode="json")
        item["medico_nombre"] = h.medico.nombre_completo if h.medico else "Médico de Guardia"
        items.append(item)

    # 2. Notas de evolución SOAP (M2)
    notas_q = db.query(NotaEvolucion).filter(
        NotaEvolucion.paciente_id == paciente.id,
        NotaEvolucion.activo == True
    ).order_by(NotaEvolucion.creado_en.desc()).all()

    notas_items = [
        {
            "id": str(n.id),
            "folio": n.folio,
            "fecha": n.fecha_nota.strftime("%d/%m/%Y") if n.fecha_nota else "",
            "hora": n.hora_nota.strftime("%H:%M") if n.hora_nota else "",
            "servicio": n.servicio,
            "motivo_nota": n.motivo_nota,
            "subjetivo": n.subjetivo,
            "objetivo_signos": n.objetivo_signos,
            "diagnostico_actualizado": n.diagnostico_actualizado,
            "conducta_plan": n.conducta_plan,
            "medico": n.medico_nombre,
        }
        for n in notas_q
    ]

    # 3. Récipes médicos oficiales F-001 (M5)
    recetas_q = db.query(RecetaMedica001).filter(
        RecetaMedica001.paciente_id == paciente.id,
        RecetaMedica001.activo == True
    ).order_by(RecetaMedica001.created_at.desc()).all()

    recetas_items = [
        {
            "id": str(r.id),
            "folio": r.folio,
            "fecha_emision": r.fecha_emision.strftime("%d/%m/%Y") if r.fecha_emision else "",
            "fecha_vencimiento": r.fecha_vencimiento.strftime("%d/%m/%Y") if r.fecha_vencimiento else "",
            "medico_nombre": r.medico_nombre,
            "medico_mpps": r.medico_mpps,
            "diagnostico_cie10": r.diagnostico_cie10,
            "diagnostico_desc": r.diagnostico_desc,
            "prescripcion_rp": r.prescripcion_rp,
            "indicaciones": r.indicaciones,
            "estado": r.estado,
            "hash_integridad": r.hash_integridad,
        }
        for r in recetas_q
    ]

    # 4. Órdenes paraclínicas M8 (Lab + Rayos X)
    ordenes_q = db.query(OrdenParaclinica).filter(
        OrdenParaclinica.paciente_id == paciente.id
    ).order_by(OrdenParaclinica.creado_en.desc()).all()

    ordenes_items = [
        {
            "id": str(o.id),
            "folio": o.folio,
            "servicio": o.servicio,
            "medico": o.medico_nombre,
            "examenes": o.examenes or [],
            "motivo": o.motivo,
            "prioridad": o.prioridad,
            "estado": o.estado,
            "fecha": o.creado_en.strftime("%d/%m/%Y %H:%M") if o.creado_en else "",
            "resultados_lab": o.resultados_lab or [],
            "resultados_imagenologia": o.resultados_imagenologia or [],
        }
        for o in ordenes_q
    ]

    # 5. Citas registradas
    citas_q = db.query(CitaConsulta).filter(
        CitaConsulta.paciente_id == paciente.id
    ).order_by(CitaConsulta.fecha_cita.desc(), CitaConsulta.hora_cita.desc()).limit(30).all()

    citas_items = [
        {
            "id": str(c.id),
            "codigo_cita": c.codigo_cita,
            "servicio": c.servicio,
            "consultorio": c.consultorio,
            "medico_asignado": c.medico_asignado,
            "fecha_cita": c.fecha_cita.strftime("%d/%m/%Y") if c.fecha_cita else "",
            "hora_cita": c.hora_cita.strftime("%H:%M") if c.hora_cita else "",
            "triaje": c.triaje,
            "estado": c.estado,
            "motivo_consulta": c.motivo_consulta,
        }
        for c in citas_q
    ]

    # Auditoría de consulta de expediente
    client_ip = _limpiar_ip(request.client.host if request.client else None)
    auditoria = AuditoriaAcceso(
        usuario_id=current_user.id,
        usuario_cedula=current_user.cedula,
        usuario_rol=current_user.rol.nombre if current_user.rol else "medico",
        accion="CONSULTA_HISTORIAL_CLINICO",
        descripcion=f"Acceso al historial clínico unificado del paciente cédula {ced_limpia}",
        entidad="pacientes",
        entidad_id=str(paciente.id),
        paciente_cedula=ced_limpia,
        ip_origen=client_ip,
        modulo="HISTORIAL_CLINICO",
        exitoso=True
    )
    db.add(auditoria)
    db.commit()

    return {
        "status": "success",
        "data": {
            "paciente": PacienteResponse.model_validate(paciente).model_dump(mode="json"),
            "historias_emergencia": items,
            "notas_evolucion": notas_items,
            "recetas": recetas_items,
            "ordenes_paraclinicas": ordenes_items,
            "citas": citas_items,
        },
        "message": "Historial clínico unificado recuperado con éxito."
    }
