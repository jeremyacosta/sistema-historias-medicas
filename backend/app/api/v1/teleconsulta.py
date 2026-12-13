"""
api/v1/teleconsulta.py — Router M6: Teleasistencia con Agenda, Sala Jitsi Multi-Red y SOAP
===========================================================================================
Gestiona citas de teleconsulta programadas o inmediatas, selección dirigida de pacientes,
generación de salas cifradas multi-red (Jitsi WebRTC), mensajería clínica auditada y cierre
con sincronización automática a Nota de Evolución (Historia Clínica Unificada + Morbilidad).
Instituto Municipal de Salud Ana Francisca Pérez de León.
"""

import re
import secrets
from datetime import date, datetime, timezone
from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.core.security import get_current_user, require_roles
from app.models.usuario import Usuario
from app.models.paciente import Paciente
from app.models.teleconsulta import CitaTeleconsulta, MensajeTeleconsulta
from app.models.piloto import NotaEvolucion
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


def _limpiar_cedula(cedula: str) -> str:
    return re.sub(r"\D", "", str(cedula or ""))


def _calcular_edad(fecha_nac: date | None) -> int | None:
    if not fecha_nac:
        return None
    hoy = date.today()
    return hoy.year - fecha_nac.year - ((hoy.month, hoy.day) < (fecha_nac.month, fecha_nac.day))


def _generar_codigo_sala() -> str:
    anio = datetime.now(timezone.utc).year
    sufijo = secrets.token_hex(4).upper()
    return f"IMSAPPL-TC-{anio}-{sufijo}"


def _registrar_auditoria(
    db: Session,
    usuario: Usuario,
    accion: str,
    descripcion: str,
    request: Request | None = None,
    paciente_cedula: str | None = None,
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
        paciente_cedula=paciente_cedula,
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


def _serializar_cita(cita: CitaTeleconsulta, incluir_mensajes: bool = False) -> dict:
    pac = cita.paciente
    med = cita.medico
    codigo = cita.codigo_sala or f"IMSAPPL-TC-{str(cita.id).replace('-', '')[:10].upper()}"
    data = {
        "id": cita.id,
        "paciente_id": cita.paciente_id,
        "medico_id": cita.medico_id,
        "estado": cita.estado,
        "motivo": cita.motivo,
        "servicio": cita.servicio or "Medicina General",
        "modalidad": cita.modalidad or "programada",
        "fecha_programada": cita.fecha_programada,
        "hora_programada": cita.hora_programada,
        "codigo_sala": codigo,
        "enlace_sala": f"https://meet.jit.si/{codigo}",
        "triaje_color": cita.triaje_color,
        "triaje_nivel": cita.triaje_nivel,
        "diagnostico_cie10": cita.diagnostico_cie10,
        "diagnostico_desc": cita.diagnostico_desc,
        "fecha_solicitud": cita.fecha_solicitud,
        "fecha_atencion": cita.fecha_atencion,
        "fecha_cierre": cita.fecha_cierre,
        "duracion_segundos": cita.duracion_segundos or 0,
        "soap_subjetivo": cita.soap_subjetivo,
        "soap_objetivo": cita.soap_objetivo,
        "soap_analisis": cita.soap_analisis,
        "soap_plan": cita.soap_plan,
        "created_at": cita.created_at,
        # Datos del paciente
        "paciente_nombre": f"{pac.nombre} {pac.apellido}" if pac else "Paciente",
        "paciente_cedula": pac.cedula if pac else None,
        "paciente_historia": pac.numero_historia if pac else None,
        "paciente_telefono": pac.telefono_principal if pac else None,
        "paciente_correo": getattr(pac, "correo", None) if pac else None,
        "paciente_edad": _calcular_edad(pac.fecha_nacimiento) if pac else None,
        "paciente_sexo": pac.sexo if pac else None,
        "paciente_alergias": pac.alergias_conocidas if pac else None,
        # Datos del médico
        "medico_nombre": f"Dr/a. {med.nombre} {med.apellido}" if med else None,
        "medico_especialidad": getattr(med, "especialidad", None) if med else None,
        "medico_mpps": getattr(med, "mpps_numero", None) if med else None,
    }
    if incluir_mensajes:
        mensajes = sorted(cita.mensajes or [], key=lambda m: m.created_at)
        data["mensajes"] = [MensajeResponse.model_validate(m).model_dump() for m in mensajes]
    return data


def _siguiente_folio_evol(db: Session) -> str:
    anio = datetime.now(timezone.utc).year
    prefijo = f"EVOL-{anio}-"
    existentes = db.query(NotaEvolucion.folio).filter(NotaEvolucion.folio.like(f"{prefijo}%")).all()
    max_num = 0
    for (folio,) in existentes:
        try:
            max_num = max(max_num, int(folio.replace(prefijo, "")))
        except Exception:
            pass
    candidato = max_num + 1
    while db.query(NotaEvolucion).filter(NotaEvolucion.folio == f"{prefijo}{str(candidato).zfill(5)}").first():
        candidato += 1
    return f"{prefijo}{str(candidato).zfill(5)}"


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.post(
    "/",
    response_model=CitaResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Programar o iniciar teleconsulta (Médico, Admisión, Admin o Paciente)",
)
def crear_o_solicitar_cita(
    payload: CitaCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("paciente", "medico", "admision", "admin")),
):
    """
    - Médico / Admisión / Admin: seleccionan un paciente por cédula, eligen fecha/hora,
      servicio y modalidad ('programada' o 'inmediata'). Genera código de sala único.
    - Paciente: solicita su propia cita indicando motivo, especialidad y fecha/hora preferida.
    """
    rol = current_user.rol.nombre if current_user.rol else ""
    ahora = datetime.now(timezone.utc)

    if rol in ("medico", "admision", "admin"):
        if not payload.paciente_cedula:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Debe seleccionar un paciente (cédula) para programar o iniciar la teleconsulta.",
            )
        ced = _limpiar_cedula(payload.paciente_cedula)
        paciente = db.query(Paciente).filter(Paciente.cedula == ced, Paciente.activo == True).first()
        if not paciente:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"No se encontró ningún paciente activo con cédula {ced}.",
            )
        modalidad = payload.modalidad if payload.modalidad in ("inmediata", "programada") else "programada"
        estado_inicial = "en_atencion" if modalidad == "inmediata" else "en_espera"
        medico_id = current_user.id if rol == "medico" else None
        fecha_prog = payload.fecha_programada or date.today()
        hora_prog = payload.hora_programada or datetime.now().strftime("%H:%M")
    else:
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

        modalidad = "programada"
        estado_inicial = "en_espera"
        medico_id = None
        fecha_prog = payload.fecha_programada or date.today()
        hora_prog = payload.hora_programada or "09:00"

    codigo_sala = _generar_codigo_sala()
    cita = CitaTeleconsulta(
        paciente_id=paciente.id,
        medico_id=medico_id,
        estado=estado_inicial,
        motivo=payload.motivo.strip(),
        servicio=(payload.servicio or "Medicina General").strip(),
        modalidad=modalidad,
        fecha_programada=fecha_prog,
        hora_programada=hora_prog,
        codigo_sala=codigo_sala,
        triaje_color=payload.triaje_color or "Verde",
        triaje_nivel=payload.triaje_nivel or "Nivel IV",
        fecha_solicitud=ahora,
        fecha_atencion=ahora if estado_inicial == "en_atencion" else None,
    )
    db.add(cita)
    db.commit()
    db.refresh(cita)

    _registrar_auditoria(
        db, current_user,
        "TELECONSULTA_PROGRAMADA" if rol != "paciente" else "TELECONSULTA_SOLICITADA",
        f"Cita {cita.id} (Sala {codigo_sala}, {modalidad}) para paciente C.I. {paciente.cedula} — "
        f"{fecha_prog} {hora_prog} · {cita.servicio}",
        request,
        paciente_cedula=paciente.cedula,
    )
    return _serializar_cita(cita)


@router.get(
    "/",
    response_model=List[CitaResponse],
    summary="Listar citas de teleconsulta con datos del paciente, agenda y sala",
)
def listar_citas(
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    rol = current_user.rol.nombre if current_user.rol else ""

    if rol in ("medico", "admision", "admin"):
        citas = (
            db.query(CitaTeleconsulta)
            .filter(CitaTeleconsulta.activo == True)
            .order_by(CitaTeleconsulta.fecha_solicitud.desc())
            .all()
        )
    else:
        paciente = db.query(Paciente).filter(Paciente.cedula == current_user.cedula).first()
        if not paciente:
            return []
        citas = (
            db.query(CitaTeleconsulta)
            .filter(CitaTeleconsulta.paciente_id == paciente.id, CitaTeleconsulta.activo == True)
            .order_by(CitaTeleconsulta.fecha_solicitud.desc())
            .all()
        )

    return [_serializar_cita(c) for c in citas]


@router.get(
    "/{cita_id}",
    response_model=CitaDetalleResponse,
    summary="Detalle de cita con mensajes auditados y enlace de sala",
)
def detalle_cita(
    cita_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    cita = _get_cita_o_404(cita_id, db)
    return _serializar_cita(cita, incluir_mensajes=True)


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
    nombre = f"Dr/a. {current_user.nombre} {current_user.apellido}" if rol == "medico" else f"{current_user.nombre} {current_user.apellido}"

    mensaje = MensajeTeleconsulta(
        consulta_id=cita_id,
        remitente_tipo=rol if rol in ("medico", "paciente", "medibot") else "paciente",
        remitente_id=current_user.id,
        nombre_remitente=nombre,
        texto=payload.texto.strip(),
        created_at=datetime.now(timezone.utc),
    )
    db.add(mensaje)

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
        paciente_cedula=cita.paciente.cedula if cita.paciente else None,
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
    return (
        db.query(MensajeTeleconsulta)
        .filter(MensajeTeleconsulta.consulta_id == cita_id)
        .order_by(MensajeTeleconsulta.created_at.asc())
        .all()
    )


@router.patch(
    "/{cita_id}/asignar",
    response_model=CitaResponse,
    summary="Activar sala de videollamada / asignar médico (Médico / Admin)",
)
def asignar_medico(
    cita_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("medico", "admin")),
):
    cita = _get_cita_o_404(cita_id, db)
    if not cita.codigo_sala:
        cita.codigo_sala = _generar_codigo_sala()
    cita.medico_id = current_user.id
    cita.estado = "en_atencion"
    if not cita.fecha_atencion:
        cita.fecha_atencion = datetime.now(timezone.utc)
    db.commit()
    db.refresh(cita)

    _registrar_auditoria(
        db, current_user,
        "TELECONSULTA_SALA_ACTIVADA",
        f"Sala {cita.codigo_sala} activada por Dr/a. {current_user.nombre} {current_user.apellido}",
        request,
        paciente_cedula=cita.paciente.cedula if cita.paciente else None,
    )
    return _serializar_cita(cita)


@router.patch(
    "/{cita_id}/concluir",
    response_model=CitaResponse,
    summary="Concluir teleconsulta con nota SOAP y sincronizar a Historia Clínica (Médico)",
)
def concluir_cita(
    cita_id: UUID,
    payload: SoapUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("medico", "admin")),
):
    """
    El médico cierra la teleconsulta, guarda la nota SOAP en PostgreSQL y
    registra automáticamente una Nota de Evolución en la Historia Clínica Unificada.
    """
    cita = _get_cita_o_404(cita_id, db)
    if cita.estado == "concluida":
        raise HTTPException(status_code=400, detail="La consulta ya fue concluida.")

    ahora = datetime.now(timezone.utc)
    cita.estado = "concluida"
    cita.medico_id = current_user.id
    cita.fecha_cierre = ahora
    cita.duracion_segundos = payload.duracion_segundos
    cita.soap_subjetivo = payload.soap_subjetivo
    cita.soap_objetivo = payload.soap_objetivo
    cita.soap_analisis = payload.soap_analisis
    cita.soap_plan = payload.soap_plan
    cita.diagnostico_cie10 = payload.diagnostico_cie10
    cita.diagnostico_desc = payload.diagnostico_desc

    if not cita.fecha_atencion:
        cita.fecha_atencion = ahora

    # Sincronización automática a Nota de Evolución (visible en Admisión + Morbilidad)
    pac = cita.paciente
    if pac and any([payload.soap_subjetivo, payload.soap_analisis, payload.soap_plan, payload.diagnostico_desc]):
        diag_texto = (
            f"{payload.diagnostico_desc} ({payload.diagnostico_cie10})"
            if payload.diagnostico_cie10 and payload.diagnostico_desc
            else (payload.diagnostico_desc or payload.soap_analisis or "Evaluación de teleasistencia médica (Z00.0)")
        )
        nota = NotaEvolucion(
            folio=_siguiente_folio_evol(db),
            paciente_id=pac.id,
            cedula_paciente=pac.cedula,
            nombre_paciente=f"{pac.nombre} {pac.apellido}",
            numero_historia=pac.numero_historia,
            medico_id=current_user.id,
            medico_nombre=f"Dr/a. {current_user.nombre} {current_user.apellido}",
            servicio=f"Teleasistencia · {cita.servicio or 'Medicina General'}",
            motivo_nota=f"Teleconsulta ({cita.codigo_sala or 'M6'}): {cita.motivo}",
            subjetivo=payload.soap_subjetivo or cita.motivo,
            objetivo_signos=payload.soap_objetivo or "Evaluación remota por videollamada clínica MPPS DS-7.",
            diagnostico_actualizado=diag_texto,
            conducta_plan=payload.soap_plan or "Seguimiento ambulatorio según indicaciones médicas.",
            fecha_nota=date.today(),
            hora_nota=datetime.now().time().replace(microsecond=0),
            activo=True,
        )
        db.add(nota)

    db.commit()
    db.refresh(cita)

    _registrar_auditoria(
        db, current_user,
        "TELECONSULTA_CONCLUIDA",
        f"Cita {cita_id} concluida por Dr/a. {current_user.nombre} {current_user.apellido} "
        f"— Nota SOAP sincronizada a Historia Clínica",
        request,
        paciente_cedula=pac.cedula if pac else None,
    )
    return _serializar_cita(cita)
