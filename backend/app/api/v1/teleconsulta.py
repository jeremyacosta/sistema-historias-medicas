"""
api/v1/teleconsulta.py — Router M6: Persistencia de Teleconsultas en PostgreSQL
=================================================================================
Gestiona citas de teleconsulta, mensajería clínica auditada y cierre con
nota SOAP. Registra toda acción en auditoria_accesos.
Instituto Municipal de Salud Ana Francisca Pérez de León.
"""

from datetime import datetime, timezone
from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.core.security import get_current_user, require_roles
from app.models.usuario import Usuario
from app.models.paciente import Paciente
from app.models.teleconsulta import CitaTeleconsulta, MensajeTeleconsulta
from app.models.security import AuditoriaAcceso
from app.schemas.teleconsulta import (
    CitaCreate, CitaResponse, CitaDetalleResponse,
    MensajeCreate, MensajeResponse, SoapUpdate,
)

router = APIRouter(prefix="/teleconsulta", tags=["Teleconsulta M6"])


def _limpiar_ip(ip: str | None) -> str:
    if not ip or ip in ("testclient", "localhost"):
        return "127.0.0.1"
    return ip


def _registrar_auditoria(
    db: Session,
    usuario: Usuario,
    accion: str,
    descripcion: str,
    request: Request | None = None,
):
    ip = _limpiar_ip(request.client.host if request and request.client else "127.0.0.1")
    db.add(AuditoriaAcceso(
        usuario_id=usuario.id,
        usuario_cedula=usuario.cedula,
        usuario_rol=usuario.rol.nombre if usuario.rol else "desconocido",
        accion=accion,
        descripcion=descripcion,
        modulo="Teleconsulta M6",
        entidad="citas_teleconsulta",
        ip_origen=ip,
        exitoso=True,
        registrado_en=datetime.now(timezone.utc),
    ))
    db.commit()


def _get_cita_o_404(cita_id: UUID, db: Session) -> CitaTeleconsulta:
    cita = db.query(CitaTeleconsulta).filter(CitaTeleconsulta.id == cita_id).first()
    if not cita:
        raise HTTPException(status_code=404, detail="Cita de teleconsulta no encontrada.")
    return cita


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.post(
    "/",
    response_model=CitaResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Solicitar cita de teleconsulta (Paciente)",
)
def solicitar_cita(
    payload: CitaCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("paciente", "admin")),
):
    """El paciente crea una nueva solicitud de teleconsulta."""
    paciente = db.query(Paciente).filter(Paciente.cedula == current_user.cedula).first()
    if not paciente:
        raise HTTPException(status_code=404, detail="Paciente no encontrado para este usuario.")

    # Protección anti-spam: paciente en verificación solo puede tener 1 teleconsulta activa
    if getattr(paciente, "estado_verificacion", "verificado") == "pendiente_verificacion":
        activas = (
            db.query(CitaTeleconsulta)
            .filter(
                CitaTeleconsulta.paciente_id == paciente.id,
                CitaTeleconsulta.estado.in_(("en_espera", "en_atencion")),
            )
            .count()
        )
        if activas >= 1:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=(
                    "Tu cuenta está pendiente de validación por Admisión. "
                    "Solo puedes mantener 1 solicitud de teleconsulta activa hasta que verifiquemos tu cédula."
                ),
            )

    cita = CitaTeleconsulta(
        paciente_id=paciente.id,
        estado="en_espera",
        motivo=payload.motivo,
        triaje_color=payload.triaje_color,
        triaje_nivel=payload.triaje_nivel,
        fecha_solicitud=datetime.now(timezone.utc),
    )
    db.add(cita)
    db.commit()
    db.refresh(cita)

    _registrar_auditoria(
        db, current_user,
        "TELECONSULTA_SOLICITADA",
        f"Cita {cita.id} solicitada por paciente C.I: {current_user.cedula} — Motivo: {payload.motivo[:80]}",
        request,
    )
    return cita


@router.get(
    "/",
    response_model=List[CitaResponse],
    summary="Listar citas de teleconsulta",
)
def listar_citas(
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    """
    Médico/Admin: ve todas las citas.
    Paciente: solo sus citas propias.
    """
    rol = current_user.rol.nombre if current_user.rol else ""

    if rol in ("medico", "admin"):
        citas = db.query(CitaTeleconsulta).order_by(CitaTeleconsulta.fecha_solicitud.desc()).all()
    else:
        paciente = db.query(Paciente).filter(Paciente.cedula == current_user.cedula).first()
        if not paciente:
            return []
        citas = (
            db.query(CitaTeleconsulta)
            .filter(CitaTeleconsulta.paciente_id == paciente.id)
            .order_by(CitaTeleconsulta.fecha_solicitud.desc())
            .all()
        )

    _registrar_auditoria(
        db, current_user,
        "TELECONSULTAS_LISTADAS",
        f"Consulta de lista de citas — Rol: {rol}",
        request,
    )
    return citas


@router.get(
    "/{cita_id}",
    response_model=CitaDetalleResponse,
    summary="Detalle de cita con mensajes",
)
def detalle_cita(
    cita_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    cita = _get_cita_o_404(cita_id, db)
    _registrar_auditoria(
        db, current_user,
        "TELECONSULTA_LEIDA",
        f"Cita {cita_id} consultada por {current_user.cedula}",
        request,
    )
    return cita


@router.post(
    "/{cita_id}/mensajes",
    response_model=MensajeResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Agregar mensaje al canal auditado",
)
def agregar_mensaje(
    cita_id: UUID,
    payload: MensajeCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    cita = _get_cita_o_404(cita_id, db)
    if cita.estado == "concluida":
        raise HTTPException(status_code=400, detail="No se pueden agregar mensajes a una consulta concluida.")

    rol = current_user.rol.nombre if current_user.rol else "desconocido"
    nombre = f"{current_user.nombre} {current_user.apellido}"

    mensaje = MensajeTeleconsulta(
        consulta_id=cita_id,
        remitente_tipo=rol if rol in ("medico", "paciente", "medibot") else "paciente",
        remitente_id=current_user.id,
        nombre_remitente=nombre,
        texto=payload.texto,
        created_at=datetime.now(timezone.utc),
    )
    db.add(mensaje)

    # Marcar cita en atención si médico responde por primera vez
    if rol == "medico" and cita.estado == "en_espera":
        cita.estado = "en_atencion"
        cita.medico_id = current_user.id
        cita.fecha_atencion = datetime.now(timezone.utc)

    db.commit()
    db.refresh(mensaje)

    _registrar_auditoria(
        db, current_user,
        "MENSAJE_TELECONSULTA_ENVIADO",
        f"Mensaje en cita {cita_id} por {rol} C.I: {current_user.cedula}",
        request,
    )
    return mensaje


@router.get(
    "/{cita_id}/mensajes",
    response_model=List[MensajeResponse],
    summary="Listar mensajes del canal auditado",
)
def listar_mensajes(
    cita_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    _get_cita_o_404(cita_id, db)
    mensajes = (
        db.query(MensajeTeleconsulta)
        .filter(MensajeTeleconsulta.consulta_id == cita_id)
        .order_by(MensajeTeleconsulta.created_at.asc())
        .all()
    )
    return mensajes


@router.patch(
    "/{cita_id}/concluir",
    response_model=CitaResponse,
    summary="Concluir teleconsulta con nota SOAP (Médico)",
)
def concluir_cita(
    cita_id: UUID,
    payload: SoapUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("medico", "admin")),
):
    """El médico cierra la consulta y registra la nota SOAP en PostgreSQL."""
    cita = _get_cita_o_404(cita_id, db)
    if cita.estado == "concluida":
        raise HTTPException(status_code=400, detail="La consulta ya fue concluida.")

    cita.estado             = "concluida"
    cita.medico_id          = current_user.id
    cita.fecha_cierre       = datetime.now(timezone.utc)
    cita.duracion_segundos  = payload.duracion_segundos
    cita.soap_subjetivo     = payload.soap_subjetivo
    cita.soap_objetivo      = payload.soap_objetivo
    cita.soap_analisis      = payload.soap_analisis
    cita.soap_plan          = payload.soap_plan

    if not cita.fecha_atencion:
        cita.fecha_atencion = datetime.now(timezone.utc)

    db.commit()
    db.refresh(cita)

    _registrar_auditoria(
        db, current_user,
        "TELECONSULTA_CONCLUIDA",
        f"Cita {cita_id} concluida por Dr/a. {current_user.nombre} {current_user.apellido} "
        f"C.I: {current_user.cedula} — Duración: {payload.duracion_segundos}s",
        request,
    )
    return cita


@router.patch(
    "/{cita_id}/asignar",
    response_model=CitaResponse,
    summary="Asignar médico a cita (Admin / Médico)",
)
def asignar_medico(
    cita_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("medico", "admin")),
):
    cita = _get_cita_o_404(cita_id, db)
    cita.medico_id      = current_user.id
    cita.estado         = "en_atencion"
    cita.fecha_atencion = datetime.now(timezone.utc)
    db.commit()
    db.refresh(cita)

    _registrar_auditoria(
        db, current_user,
        "TELECONSULTA_ASIGNADA",
        f"Cita {cita_id} asignada al Dr/a. {current_user.nombre} {current_user.apellido}",
        request,
    )
    return cita
