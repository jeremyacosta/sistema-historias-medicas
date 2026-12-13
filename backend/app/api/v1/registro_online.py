"""
api/v1/registro_online.py — Autorregistro Online Blindado de Pacientes (Teleasistencia)
========================================================================================
Permite que ciudadanos se registren online sin acudir presencialmente al hospital,
protegiendo la base de datos mediante:
  1. Rate Limiting por IP (máx. 3 registros por IP cada 60 minutos).
  2. Validación estricta de cédula venezolana, teléfono, correo, clave segura y foto de cédula.
  3. Cuarentena: el paciente inicia como 'pendiente_verificacion' con historia temporal TEMP-
     (limitado a 1 teleconsulta activa hasta ser aprobado).
  4. Bandeja de Validación en Admisión: Aprobar (asigna historia oficial HPL-) o
     Rechazar/Purgar (desactiva cuenta y revoca sesiones).
Instituto Municipal de Salud Ana Francisca Pérez de León.
"""

import re
from datetime import date, datetime, timedelta, timezone
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.core.security import hash_password, require_roles
from app.db.session import get_db
from app.models.paciente import Paciente, PoliticaPrivacidadPaciente
from app.models.registro_online import SolicitudRegistroPaciente
from app.models.security import AuditoriaAcceso, SesionActiva
from app.models.teleconsulta import CitaTeleconsulta
from app.models.usuario import Rol, Usuario

router = APIRouter(prefix="/registro-online", tags=["Autorregistro Online de Pacientes"])

MAX_REGISTROS_POR_IP_HORA = 3


def _limpiar_ip(ip: Optional[str]) -> str:
    if not ip or ip in ("testclient", "localhost"):
        return "127.0.0.1"
    return ip


def _siguiente_historia(db: Session, prefijo: str) -> str:
    """Genera un número de historia correlativo garantizado único (TEMP-AAAA-NNNNN o HPL-AAAA-NNNNN)."""
    anio = date.today().year
    patron = f"{prefijo}-{anio}-%"
    existentes = db.query(Paciente.numero_historia).filter(Paciente.numero_historia.like(patron)).all()
    max_num = 0
    for (nh,) in existentes:
        try:
            max_num = max(max_num, int(str(nh).split("-")[-1]))
        except Exception:
            pass
    candidato_num = max_num + 1
    while True:
        candidato = f"{prefijo}-{anio}-{str(candidato_num).zfill(5)}"
        if not db.query(Paciente).filter(Paciente.numero_historia == candidato).first():
            return candidato
        candidato_num += 1


class RegistroOnlinePacienteIn(BaseModel):
    cedula: str = Field(..., min_length=6, max_length=15)
    nombre: str = Field(..., min_length=2, max_length=100)
    apellido: str = Field(..., min_length=2, max_length=100)
    fecha_nacimiento: date
    sexo: str = Field(default="M")
    telefono: str = Field(..., min_length=10, max_length=20)
    email: str = Field(..., min_length=5, max_length=150)
    direccion: Optional[str] = Field(default="Petare, Municipio Sucre")
    password: str = Field(..., min_length=8, max_length=100)
    pregunta_seguridad: str = Field(default="¿Cuál es el nombre de su primer colegio o liceo?")
    respuesta_seguridad: str = Field(..., min_length=3, max_length=150)
    foto_cedula_b64: str = Field(..., min_length=20)
    motivo_teleconsulta: Optional[str] = Field(default=None, max_length=1000)


class RevisionSolicitudIn(BaseModel):
    observacion: Optional[str] = Field(default=None, max_length=500)


@router.post("/paciente", response_model=dict, status_code=status.HTTP_201_CREATED)
def registrar_paciente_online(
    payload: RegistroOnlinePacienteIn,
    request: Request,
    db: Session = Depends(get_db),
):
    """Endpoint público con controles anti-spam para autorregistro de pacientes de teleasistencia."""
    ip = _limpiar_ip(request.client.host if request.client else None)

    # 1. Rate Limit por IP (máx. 3 registros por hora)
    hace_una_hora = datetime.now(timezone.utc) - timedelta(hours=1)
    recientes_ip = (
        db.query(SolicitudRegistroPaciente)
        .filter(
            SolicitudRegistroPaciente.ip_origen == ip,
            SolicitudRegistroPaciente.creado_en >= hace_una_hora,
        )
        .count()
    )
    if recientes_ip >= MAX_REGISTROS_POR_IP_HORA:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Se alcanzó el límite de registros permitidos desde esta conexión (máx. 3 por hora). Intente más tarde.",
        )

    # 2. Validaciones estrictas de identidad
    ced = re.sub(r"\D", "", payload.cedula)
    if not re.match(r"^\d{6,9}$", ced):
        raise HTTPException(status_code=422, detail="La cédula venezolana debe tener entre 6 y 9 dígitos numéricos.")

    email_norm = payload.email.strip().lower()
    if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email_norm):
        raise HTTPException(status_code=422, detail="Ingrese un correo electrónico válido.")

    tel_digitos = re.sub(r"\D", "", payload.telefono)
    if not re.match(r"^04(12|14|24|16|26)\d{7}$", tel_digitos):
        raise HTTPException(
            status_code=422,
            detail="Ingrese un número de teléfono celular venezolano válido (0412, 0414, 0424, 0416 o 0426).",
        )

    if len(payload.password) < 8 or not re.search(r"[A-Z]", payload.password) or not re.search(r"\d", payload.password):
        raise HTTPException(
            status_code=422,
            detail="La contraseña debe tener mínimo 8 caracteres, al menos una letra mayúscula y un número.",
        )

    if payload.fecha_nacimiento > date.today() or payload.fecha_nacimiento.year < 1905:
        raise HTTPException(status_code=422, detail="La fecha de nacimiento no es válida.")

    if not payload.foto_cedula_b64.startswith("data:image/"):
        raise HTTPException(
            status_code=422,
            detail="Debe adjuntar una fotografía válida de su Cédula de Identidad (JPG/PNG/WEBP).",
        )
    if len(payload.foto_cedula_b64) > 3_500_000:
        raise HTTPException(
            status_code=422,
            detail="La imagen de la cédula es demasiado pesada (máximo 2.5 MB).",
        )

    # 3. Verificar duplicados en usuarios / pacientes
    if db.query(Usuario).filter(Usuario.cedula == ced).first():
        raise HTTPException(
            status_code=409,
            detail=f"La cédula {ced} ya posee una cuenta registrada. Inicie sesión o use recuperación de contraseña.",
        )
    if db.query(Usuario).filter(Usuario.email == email_norm).first():
        raise HTTPException(
            status_code=409,
            detail="Ese correo electrónico ya se encuentra registrado en otra cuenta.",
        )

    rol_paciente = db.query(Rol).filter(Rol.nombre == "paciente").first()
    if not rol_paciente:
        raise HTTPException(status_code=500, detail="Rol 'paciente' no configurado en base de datos.")

    # 4. Crear usuario con acceso inmediato a teleconsulta (en cuarentena)
    nuevo_usuario = Usuario(
        cedula=ced,
        nombre=payload.nombre.strip().title(),
        apellido=payload.apellido.strip().title(),
        email=email_norm,
        telefono=f"{tel_digitos[:4]}-{tel_digitos[4:]}",
        password_hash=hash_password(payload.password),
        rol_id=rol_paciente.id,
        activo=True,
        debe_cambiar_pass=False,
        pregunta_seguridad=payload.pregunta_seguridad.strip(),
        respuesta_seguridad_hash=hash_password(payload.respuesta_seguridad.strip().lower()),
        telefono_verificado=False,
        email_verificado=False,
    )
    db.add(nuevo_usuario)
    db.flush()

    # 5. Crear expediente temporal (TEMP-) si no existía paciente previo
    paciente = db.query(Paciente).filter(Paciente.cedula == ced).first()
    if not paciente:
        historia_temp = _siguiente_historia(db, "TEMP")
        paciente = Paciente(
            numero_historia=historia_temp,
            cedula=ced,
            nombre=nuevo_usuario.nombre,
            apellido=nuevo_usuario.apellido,
            fecha_nacimiento=payload.fecha_nacimiento,
            sexo="F" if payload.sexo.upper() == "F" else "M",
            direccion=(payload.direccion or "Petare, Municipio Sucre").strip(),
            municipio="Sucre",
            estado_residencia="Miranda",
            telefono_principal=nuevo_usuario.telefono,
            correo=email_norm,
            usuario_id=nuevo_usuario.id,
            activo=True,
            estado_verificacion="pendiente_verificacion",
        )
        db.add(paciente)
        db.flush()
        db.add(PoliticaPrivacidadPaciente(
            paciente_id=paciente.id,
            permite_ver_historia=True,
            permite_teleconsulta=True,
            permite_compartir_qr=True,
            acepto_terminos=True,
            fecha_aceptacion=datetime.now(timezone.utc),
        ))
    else:
        paciente.usuario_id = nuevo_usuario.id

    # 6. Registrar solicitud en bandeja de cuarentena de Admisión
    solicitud = SolicitudRegistroPaciente(
        cedula=ced,
        nombre=nuevo_usuario.nombre,
        apellido=nuevo_usuario.apellido,
        fecha_nacimiento=payload.fecha_nacimiento,
        sexo=paciente.sexo,
        telefono=nuevo_usuario.telefono,
        email=email_norm,
        direccion=paciente.direccion,
        foto_cedula_b64=payload.foto_cedula_b64,
        motivo_teleconsulta=payload.motivo_teleconsulta.strip() if payload.motivo_teleconsulta else None,
        ip_origen=ip,
        estado="pendiente",
        usuario_id=nuevo_usuario.id,
        paciente_id=paciente.id,
    )
    db.add(solicitud)

    # 7. Si indicó motivo de teleconsulta inicial, crear su 1ra solicitud automáticamente
    cita_creada_id = None
    if payload.motivo_teleconsulta and len(payload.motivo_teleconsulta.strip()) >= 5:
        cita = CitaTeleconsulta(
            paciente_id=paciente.id,
            estado="en_espera",
            motivo=payload.motivo_teleconsulta.strip(),
            triaje_color="Verde",
            triaje_nivel="Nivel IV",
            fecha_solicitud=datetime.now(timezone.utc),
        )
        db.add(cita)
        db.flush()
        cita_creada_id = str(cita.id)

    # 8. Auditoría inmutable
    db.add(AuditoriaAcceso(
        usuario_id=nuevo_usuario.id,
        usuario_cedula=ced,
        usuario_rol="paciente",
        accion="REGISTRO_ONLINE_PACIENTE",
        descripcion=f"Autorregistro online enviado por {nuevo_usuario.nombre_completo} (Historia temporal: {paciente.numero_historia})",
        entidad="solicitudes_registro_paciente",
        entidad_id=str(solicitud.id),
        paciente_cedula=ced,
        ip_origen=ip,
        modulo="M1_REGISTRO_ONLINE",
        exitoso=True,
    ))
    db.commit()

    return {
        "status": "success",
        "data": {
            "solicitud_id": str(solicitud.id),
            "cedula": ced,
            "numero_historia_provisional": paciente.numero_historia,
            "estado_verificacion": paciente.estado_verificacion,
            "teleconsulta_inicial_id": cita_creada_id,
        },
        "message": (
            "Registro online completado. Ya puedes iniciar sesión para tu teleconsulta inicial "
            "(máx. 1 solicitud activa mientras Admisión verifica tu cédula)."
        ),
    }


@router.get("/solicitudes", response_model=dict)
def listar_solicitudes_registro(
    estado: str = Query("pendiente"),
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("admision", "admin")),
):
    """Bandeja de validación para Admisión y Administración."""
    q = db.query(SolicitudRegistroPaciente)
    if estado and estado != "todas":
        q = q.filter(SolicitudRegistroPaciente.estado == estado)
    solicitudes = q.order_by(desc(SolicitudRegistroPaciente.creado_en)).limit(100).all()

    items = [
        {
            "id": str(s.id),
            "cedula": s.cedula,
            "nombre": s.nombre,
            "apellido": s.apellido,
            "nombre_completo": f"{s.nombre} {s.apellido}",
            "fecha_nacimiento": s.fecha_nacimiento.isoformat() if s.fecha_nacimiento else "",
            "sexo": s.sexo,
            "telefono": s.telefono,
            "email": s.email,
            "direccion": s.direccion,
            "foto_cedula_b64": s.foto_cedula_b64,
            "motivo_teleconsulta": s.motivo_teleconsulta,
            "ip_origen": s.ip_origen,
            "estado": s.estado,
            "revisado_por": s.revisado_por_nombre,
            "observacion_revision": s.observacion_revision,
            "creado_en": s.creado_en.isoformat() if s.creado_en else "",
            "revisado_en": s.revisado_en.isoformat() if s.revisado_en else None,
        }
        for s in solicitudes
    ]
    return {
        "status": "success",
        "data": items,
        "message": f"{len(items)} solicitudes encontradas.",
    }


@router.post("/{solicitud_id}/aprobar", response_model=dict)
def aprobar_solicitud_online(
    solicitud_id: UUID,
    payload: RevisionSolicitudIn,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("admision", "admin")),
):
    """Admisión valida la cédula, asigna historia oficial HPL- y activa completamente al paciente."""
    sol = db.query(SolicitudRegistroPaciente).filter(SolicitudRegistroPaciente.id == solicitud_id).first()
    if not sol:
        raise HTTPException(status_code=404, detail="Solicitud no encontrada.")
    if sol.estado != "pendiente":
        raise HTTPException(status_code=400, detail=f"La solicitud ya fue procesada ({sol.estado}).")

    historia_oficial = None
    if sol.paciente_id:
        pac = db.query(Paciente).filter(Paciente.id == sol.paciente_id).first()
        if pac:
            if pac.numero_historia.startswith("TEMP-"):
                pac.numero_historia = _siguiente_historia(db, "HPL")
            pac.estado_verificacion = "verificado"
            pac.activo = True
            historia_oficial = pac.numero_historia

    sol.estado = "aprobada"
    sol.revisado_por_id = current_user.id
    sol.revisado_por_nombre = current_user.nombre_completo
    sol.observacion_revision = payload.observacion or "Identidad verificada mediante cédula adjunta."
    sol.revisado_en = datetime.now(timezone.utc)

    db.add(AuditoriaAcceso(
        usuario_id=current_user.id,
        usuario_cedula=current_user.cedula,
        usuario_rol=current_user.rol.nombre if current_user.rol else "admision",
        accion="REGISTRO_ONLINE_APROBADO",
        descripcion=f"Paciente {sol.nombre} {sol.apellido} (C.I: {sol.cedula}) aprobado con historia {historia_oficial}",
        entidad="solicitudes_registro_paciente",
        entidad_id=str(sol.id),
        paciente_cedula=sol.cedula,
        ip_origen=_limpiar_ip(request.client.host if request.client else None),
        modulo="M1_REGISTRO_ONLINE",
        exitoso=True,
    ))
    db.commit()

    return {
        "status": "success",
        "data": {"id": str(sol.id), "estado": "aprobada", "numero_historia": historia_oficial},
        "message": f"Paciente aprobado exitosamente. Historia oficial asignada: {historia_oficial}.",
    }


@router.post("/{solicitud_id}/rechazar", response_model=dict)
def rechazar_solicitud_online(
    solicitud_id: UUID,
    payload: RevisionSolicitudIn,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("admision", "admin")),
):
    """Rechaza un registro falso/inválido, desactiva el acceso y revoca sesiones para proteger la BD."""
    sol = db.query(SolicitudRegistroPaciente).filter(SolicitudRegistroPaciente.id == solicitud_id).first()
    if not sol:
        raise HTTPException(status_code=404, detail="Solicitud no encontrada.")
    if sol.estado != "pendiente":
        raise HTTPException(status_code=400, detail=f"La solicitud ya fue procesada ({sol.estado}).")

    if sol.usuario_id:
        usr = db.query(Usuario).filter(Usuario.id == sol.usuario_id).first()
        if usr:
            usr.activo = False
        # Revocar cualquier sesión activa
        db.query(SesionActiva).filter(
            SesionActiva.usuario_id == sol.usuario_id,
            SesionActiva.revocado == False,
        ).update({"revocado": True, "revocado_en": datetime.now(timezone.utc)})

    if sol.paciente_id:
        pac = db.query(Paciente).filter(Paciente.id == sol.paciente_id).first()
        if pac:
            pac.activo = False
            pac.estado_verificacion = "rechazado"

    sol.estado = "rechazada"
    sol.revisado_por_id = current_user.id
    sol.revisado_por_nombre = current_user.nombre_completo
    sol.observacion_revision = payload.observacion or "Documento de identidad ilegible o datos inconsistentes."
    sol.revisado_en = datetime.now(timezone.utc)

    db.add(AuditoriaAcceso(
        usuario_id=current_user.id,
        usuario_cedula=current_user.cedula,
        usuario_rol=current_user.rol.nombre if current_user.rol else "admision",
        accion="REGISTRO_ONLINE_RECHAZADO",
        descripcion=f"Registro online rechazado para C.I: {sol.cedula}. Motivo: {sol.observacion_revision}",
        entidad="solicitudes_registro_paciente",
        entidad_id=str(sol.id),
        paciente_cedula=sol.cedula,
        ip_origen=_limpiar_ip(request.client.host if request.client else None),
        modulo="M1_REGISTRO_ONLINE",
        exitoso=True,
    ))
    db.commit()

    return {
        "status": "success",
        "data": {"id": str(sol.id), "estado": "rechazada"},
        "message": "Solicitud rechazada. Cuenta temporal desactivada y purgada del censo activo.",
    }
