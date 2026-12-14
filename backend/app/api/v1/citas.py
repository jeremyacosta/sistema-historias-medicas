"""
api/v1/citas.py — Control de Citas y Asignación a Consultorio (Admisión + Médicos)
=================================================================================
Permite a Admisión registrar citas/turnos en ventanilla con servicio, fecha,
hora y consultorio, y alimenta en tiempo real la cola de atención del médico.
"""

from datetime import date, datetime, time, timezone
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.core.security import require_roles
from app.db.session import get_db
from app.models.paciente import Paciente
from app.models.piloto import CitaConsulta
from app.models.security import AuditoriaAcceso
from app.models.usuario import Usuario

router = APIRouter(prefix="/citas", tags=["Control de Citas — Admisión"])


def _limpiar_ip(ip: Optional[str]) -> str:
    if not ip or ip in ("testclient", "localhost"):
        return "127.0.0.1"
    return ip


class CitaCreate(BaseModel):
    cedula_paciente: str
    servicio: str
    tipo_atencion: str = "Primera Vez"
    fecha_cita: Optional[date] = None
    hora_cita: str = "08:00"
    consultorio: str
    medico_asignado: Optional[str] = None
    motivo_consulta: Optional[str] = None
    triaje: str = "IV"


class CitaEstadoUpdate(BaseModel):
    estado: str  # En Espera | En Consulta | Atendido | Cancelada


def _serializar_cita(c: CitaConsulta) -> dict:
    return {
        "id": str(c.id),
        "codigo_cita": c.codigo_cita,
        "paciente_id": str(c.paciente_id),
        "cedula_paciente": c.cedula_paciente,
        "nombre_paciente": c.nombre_paciente,
        "numero_historia": c.numero_historia,
        "servicio": c.servicio,
        "tipo_atencion": c.tipo_atencion,
        "fecha_cita": c.fecha_cita.isoformat() if c.fecha_cita else None,
        "hora_cita": c.hora_cita.strftime("%H:%M") if c.hora_cita else "08:00",
        "consultorio": c.consultorio,
        "medico_asignado": c.medico_asignado or "Por asignar",
        "motivo_consulta": c.motivo_consulta or "Control en consulta",
        "triaje": c.triaje,
        "estado": c.estado,
        "creado_en": c.creado_en.isoformat() if c.creado_en else None,
    }


@router.get("/", response_model=dict)
async def listar_citas(
    fecha: Optional[date] = Query(None),
    servicio: Optional[str] = Query(None),
    estado: Optional[str] = Query(None),
    q: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("admision", "medico")),
):
    """Lista las citas/turnos programados (Admisión y Médicos)."""
    query = db.query(CitaConsulta)
    if fecha:
        query = query.filter(CitaConsulta.fecha_cita == fecha)
    if servicio and servicio != "TODOS":
        query = query.filter(CitaConsulta.servicio.ilike(f"%{servicio}%"))
    if estado and estado != "TODOS":
        query = query.filter(CitaConsulta.estado == estado)
    if q and q.strip():
        t = f"%{q.strip()}%"
        query = query.filter(
            (CitaConsulta.cedula_paciente.ilike(t))
            | (CitaConsulta.nombre_paciente.ilike(t))
            | (CitaConsulta.numero_historia.ilike(t))
            | (CitaConsulta.consultorio.ilike(t))
        )

    citas = query.order_by(desc(CitaConsulta.fecha_cita), CitaConsulta.hora_cita).limit(200).all()
    return {
        "status": "success",
        "data": [_serializar_cita(c) for c in citas],
        "message": f"{len(citas)} citas encontradas.",
    }


@router.post("/", response_model=dict, status_code=status.HTTP_201_CREATED)
async def crear_cita(
    payload: CitaCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("admision", "medico")),
):
    """Registra una nueva cita/turno desde ventanilla de Admisión."""
    from sqlalchemy import or_
    raw_id = payload.cedula_paciente.strip()
    cedula_limpia = "".join(ch for ch in raw_id if ch.isdigit())
    criterios = [Paciente.cedula == raw_id, Paciente.numero_historia == raw_id]
    if cedula_limpia:
        criterios.append(Paciente.cedula == cedula_limpia)
    paciente = db.query(Paciente).filter(
        or_(*criterios),
        Paciente.activo == True,
    ).first()
    if not paciente:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No existe expediente activo para la identificación {raw_id}. Registre primero al paciente en Admisión.",
        )

    try:
        partes = payload.hora_cita.strip().split(":")
        hora_obj = time(int(partes[0]), int(partes[1]))
    except Exception:
        hora_obj = time(8, 0)

    fecha_obj = payload.fecha_cita or date.today()
    total_hoy = db.query(CitaConsulta).count()
    codigo = f"CIT-{fecha_obj.year}-{str(total_hoy + 1).zfill(5)}"

    cita = CitaConsulta(
        codigo_cita=codigo,
        paciente_id=paciente.id,
        cedula_paciente=paciente.cedula,
        nombre_paciente=paciente.nombre_completo,
        numero_historia=paciente.numero_historia,
        servicio=payload.servicio.strip(),
        tipo_atencion=payload.tipo_atencion,
        fecha_cita=fecha_obj,
        hora_cita=hora_obj,
        consultorio=payload.consultorio.strip(),
        medico_asignado=payload.medico_asignado.strip() if payload.medico_asignado else None,
        motivo_consulta=payload.motivo_consulta.strip() if payload.motivo_consulta else None,
        triaje=payload.triaje or "IV",
        estado="En Espera",
        registrado_por_id=current_user.id,
    )
    db.add(cita)
    db.flush()

    db.add(AuditoriaAcceso(
        usuario_id=current_user.id,
        usuario_cedula=current_user.cedula,
        usuario_rol=current_user.rol.nombre if current_user.rol else "admision",
        accion="CITA_ASIGNADA",
        descripcion=f"Cita {codigo} asignada en {payload.servicio} ({payload.consultorio}) para {fecha_obj} {hora_obj.strftime('%H:%M')}",
        entidad="citas_consultas",
        entidad_id=str(cita.id),
        paciente_cedula=paciente.cedula,
        ip_origen=_limpiar_ip(request.client.host if request.client else None),
        modulo="M1_CITAS",
        exitoso=True,
    ))
    db.commit()
    db.refresh(cita)

    return {
        "status": "success",
        "data": _serializar_cita(cita),
        "message": f"Cita {codigo} registrada en {payload.consultorio}.",
    }


@router.patch("/{cita_id}/estado", response_model=dict)
async def actualizar_estado_cita(
    cita_id: str,
    payload: CitaEstadoUpdate,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("admision", "medico")),
):
    """Actualiza el estado de una cita (En Espera / En Consulta / Atendido / Cancelada)."""
    mapa_estados = {
        "en espera": "En Espera",
        "en_espera": "En Espera",
        "programada": "En Espera",
        "en consulta": "En Consulta",
        "en_consulta": "En Consulta",
        "atendido": "Atendido",
        "atendida": "Atendido",
        "cancelada": "Cancelada",
    }
    estado_norm = mapa_estados.get(payload.estado.strip().lower(), payload.estado.strip())
    estados_validos = {"En Espera", "En Consulta", "Atendido", "Cancelada"}
    if estado_norm not in estados_validos:
        raise HTTPException(status_code=422, detail="Estado de cita inválido.")

    try:
        uid = UUID(cita_id)
        cita = db.query(CitaConsulta).filter(CitaConsulta.id == uid).first()
    except ValueError:
        cita = db.query(CitaConsulta).filter(CitaConsulta.codigo_cita == cita_id).first()

    if not cita:
        raise HTTPException(status_code=404, detail="Cita no encontrada.")

    cita.estado = estado_norm
    db.commit()
    db.refresh(cita)
    return {
        "status": "success",
        "data": _serializar_cita(cita),
        "message": f"Cita actualizada a estado: {payload.estado}.",
    }
