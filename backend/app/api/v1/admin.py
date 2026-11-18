"""
api/v1/admin.py — Módulo M4: Gestión de Personal Hospitalario y Soporte
========================================================================
Endpoints administrativos para manejo de personal, estado de cuentas,
auditoría y telemetría del sistema.
Instituto Municipal de Salud Ana Francisca Pérez de León.
"""

from datetime import datetime, timezone
from typing import Optional, List, Union
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import text

from app.db.session import get_db
from app.core.security import get_current_user, require_roles, hash_password
from app.models.usuario import Usuario, Rol
from app.models.security import AuditoriaAcceso
from app.models.receta import RecetaMedica001

router = APIRouter(prefix="/admin", tags=["Administración M4"])


# ── Schemas Pydantic ──────────────────────────────────────────

class UsuarioOut(BaseModel):
    id: Union[UUID, str]
    nombre: str
    apellido: str
    cedula: str
    rol: str
    correo: Optional[str] = None
    telefono: Optional[str] = None
    estado: str  # activo | suspendido | bloqueado
    creado_en: Optional[datetime] = None
    ultimo_acceso: Optional[datetime] = None

    class Config:
        from_attributes = True


class UsuarioCreate(BaseModel):
    nombre: str
    apellido: str
    cedula: str
    rol: str        # admin | medico | admision | enfermeria
    correo: Optional[str] = None
    telefono: Optional[str] = None
    especialidad: Optional[str] = None


class EstadoUpdate(BaseModel):
    estado: str     # activo | suspendido | bloqueado


class TelemetriaOut(BaseModel):
    bd_estado: str
    bd_version: Optional[str] = None
    sesiones_activas: int
    usuarios_totales: int
    usuarios_activos: int
    uptime_servidor: str
    timestamp: datetime


def _serializar_usuario(u: Usuario) -> dict:
    rol_nombre = u.rol.nombre if u.rol else "desconocido"
    estado = "activo" if u.activo else "suspendido"
    return {
        "id": str(u.id),
        "nombre": u.nombre,
        "apellido": u.apellido,
        "cedula": u.cedula,
        "rol": rol_nombre,
        "correo": u.email,
        "telefono": u.telefono,
        "estado": estado,
        "creado_en": u.creado_en,
        "ultimo_acceso": u.ultimo_acceso,
    }


# ── Endpoints ─────────────────────────────────────────────────

@router.get(
    "/usuarios",
    response_model=List[UsuarioOut],
    summary="Listar personal hospitalario registrado",
)
def listar_usuarios(
    rol: Optional[str] = None,
    estado: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("admin")),
):
    query = db.query(Usuario)
    if rol:
        query = query.join(Rol).filter(Rol.nombre == rol)
    if estado:
        if estado == "activo":
            query = query.filter(Usuario.activo == True)
        elif estado in ("suspendido", "bloqueado"):
            query = query.filter(Usuario.activo == False)

    usuarios = query.order_by(Usuario.nombre).all()
    return [_serializar_usuario(u) for u in usuarios]


@router.post(
    "/usuarios",
    status_code=status.HTTP_201_CREATED,
    summary="Dar de alta un nuevo miembro del personal",
)
def crear_usuario(
    datos: UsuarioCreate,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("admin")),
):
    existente = db.query(Usuario).filter(Usuario.cedula == datos.cedula.strip()).first()
    if existente:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Ya existe un usuario registrado con la cédula {datos.cedula}.",
        )

    rol_obj = db.query(Rol).filter(Rol.nombre == datos.rol.lower().strip()).first()
    if not rol_obj:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"El rol '{datos.rol}' no existe en el sistema.",
        )

    usuario = Usuario(
        nombre=datos.nombre.strip(),
        apellido=datos.apellido.strip(),
        cedula=datos.cedula.strip(),
        rol_id=rol_obj.id,
        email=datos.correo.strip() if datos.correo else None,
        telefono=datos.telefono.strip() if datos.telefono else None,
        password_hash=hash_password("Test1234!"),
        activo=True,
        debe_cambiar_pass=True,
    )
    db.add(usuario)
    db.commit()
    db.refresh(usuario)

    return {
        "mensaje": f"Usuario {datos.nombre} {datos.apellido} registrado correctamente.",
        "id": str(usuario.id),
        "cedula": usuario.cedula,
        "rol": rol_obj.nombre,
        "estado": "activo",
    }


@router.patch(
    "/usuarios/{usuario_id}/estado",
    summary="Cambiar estado de acceso de un usuario",
)
def cambiar_estado(
    usuario_id: str,
    datos: EstadoUpdate,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("admin")),
):
    estados_validos = {"activo", "suspendido", "bloqueado"}
    if datos.estado not in estados_validos:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Estado inválido. Opciones: {', '.join(estados_validos)}.",
        )

    try:
        uid = UUID(usuario_id)
        usuario = db.query(Usuario).filter(Usuario.id == uid).first()
    except ValueError:
        usuario = db.query(Usuario).filter(Usuario.cedula == usuario_id).first()

    if not usuario:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Usuario no encontrado.")

    if usuario.cedula == "12345678" and datos.estado != "activo":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No se puede suspender ni bloquear la cuenta de administración principal del sistema.",
        )

    estado_anterior = "activo" if usuario.activo else "suspendido"
    usuario.activo = (datos.estado == "activo")
    db.commit()

    return {
        "mensaje": f"Estado del usuario actualizado: {estado_anterior} → {datos.estado}.",
        "id": str(usuario.id),
        "estado_anterior": estado_anterior,
        "estado_nuevo": datos.estado,
    }


@router.post(
    "/usuarios/{usuario_id}/reset-password",
    summary="Blanquear contraseña de un usuario",
)
def reset_password(
    usuario_id: str,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("admin")),
):
    try:
        uid = UUID(usuario_id)
        usuario = db.query(Usuario).filter(Usuario.id == uid).first()
    except ValueError:
        usuario = db.query(Usuario).filter(Usuario.cedula == usuario_id).first()

    if not usuario:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Usuario no encontrado.")

    usuario.password_hash = hash_password("Test1234!")
    usuario.debe_cambiar_pass = True
    db.commit()

    return {
        "mensaje": f"Contraseña de {usuario.nombre} {usuario.apellido} reseteada a temporal (Test1234!).",
        "id": str(usuario.id),
        "debe_cambiar_pass": True,
    }


@router.get(
    "/telemetria",
    response_model=TelemetriaOut,
    summary="Estado del sistema y métricas de PostgreSQL",
)
def telemetria(
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("admin")),
):
    import platform

    try:
        result = db.execute(text("SELECT version()")).fetchone()
        bd_version = result[0].split(",")[0] if result else "PostgreSQL 16"
        bd_estado = "operativa"
    except Exception:
        bd_version = None
        bd_estado = "error_conexion"

    try:
        sesiones = db.execute(
            text("SELECT count(*) FROM sesiones_activas WHERE revocado = false")
        ).scalar() or 0
    except Exception:
        sesiones = 0

    total = db.query(Usuario).count()
    activos = db.query(Usuario).filter(Usuario.activo == True).count()

    return TelemetriaOut(
        bd_estado=bd_estado,
        bd_version=bd_version,
        sesiones_activas=sesiones,
        usuarios_totales=total,
        usuarios_activos=activos,
        uptime_servidor=platform.node(),
        timestamp=datetime.now(timezone.utc),
    )


# ── Verificación Forense de Integridad Criptográfica SHA-256 ─────────────────

class VerificarIntegridadIn(BaseModel):
    folio: str = Field(..., description="Folio oficial, ej: REC-2026-000001")
    hash_esperado: Optional[str] = Field(None, description="Hash SHA-256 a cotejar (opcional)")


class VerificarIntegridadOut(BaseModel):
    folio: str
    tipo_documento: str
    autentico: bool
    hash_en_bd: str
    hash_recalculado: str
    coincide_hash_recalculado: bool
    coincide_con_hash_esperado: Optional[bool] = None
    fecha_emision: Optional[str] = None
    medico_emisor: Optional[str] = None
    paciente_cedula: Optional[str] = None
    dictamen: str
    marca_tiempo: datetime


@router.post(
    "/verificar-integridad",
    response_model=VerificarIntegridadOut,
    summary="Verificación forense de integridad SHA-256 de recetas y documentos oficiales",
)
def verificar_integridad_documento(
    payload: VerificarIntegridadIn,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("admin")),
):
    import hashlib

    folio = payload.folio.strip().upper()

    # Buscar en tabla de recetas oficiales
    receta = db.query(RecetaMedica001).filter(RecetaMedica001.folio == folio).first()

    if not receta:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Documento con folio '{folio}' no encontrado en los registros oficiales.",
        )

    # Recalcular hash original con la misma fórmula de recetas.py
    # raw = f"{folio}|{cedula_paciente}|{medico_cedula}|{rp.strip()}|{fecha}|MPPS-DS7"
    raw_str = (
        f"{receta.folio}|{receta.cedula_paciente}|{receta.medico_cedula}|"
        f"{receta.prescripcion_rp.strip()}|{receta.fecha_emision.isoformat()}|MPPS-DS7"
    )
    hash_recalculado = hashlib.sha256(raw_str.encode("utf-8")).hexdigest()
    hash_bd = receta.hash_integridad

    coincide_recalculado = (hash_recalculado == hash_bd)
    coincide_esperado = None
    if payload.hash_esperado:
        coincide_esperado = (payload.hash_esperado.strip().lower() == hash_bd.lower())

    autentico = coincide_recalculado and (coincide_esperado is not False)

    if autentico:
        dictamen = (
            "INTEGRIDAD FORENSE CERTIFICADA: El documento no ha sufrido modificaciones. "
            "El hash SHA-256 coincide exactamente con el sello criptográfico institucional "
            "registrado al momento de la emisión médica."
        )
    else:
        dictamen = (
            "ALERTA FORENSE - INTEGRIDAD VULNERADA: El contenido del documento difiere "
            "del registro original inmutable. Posible alteración en la prescripción médica, "
            "médico emisor o fecha de emisión."
        )

    # Registrar evento en auditoria_accesos
    db.add(AuditoriaAcceso(
        usuario_id=current_user.id,
        usuario_cedula=current_user.cedula,
        usuario_rol="admin",
        accion="VERIFICACION_INTEGRIDAD",
        descripcion=f"Verificación forense folio {folio} — Resultado: {'AUTÉNTICO' if autentico else 'ALTERADO'}",
        modulo="Auditoria M7",
        entidad="recetas_medicas",
        ip_origen="127.0.0.1",
        exitoso=autentico,
        registrado_en=datetime.now(timezone.utc),
    ))
    db.commit()

    return VerificarIntegridadOut(
        folio=folio,
        tipo_documento="Receta Médica Oficial Formato 001 MPPS",
        autentico=autentico,
        hash_en_bd=hash_bd,
        hash_recalculado=hash_recalculado,
        coincide_hash_recalculado=coincide_recalculado,
        coincide_con_hash_esperado=coincide_esperado,
        fecha_emision=receta.fecha_emision.isoformat() if receta.fecha_emision else None,
        medico_emisor=receta.medico_nombre,
        paciente_cedula=receta.cedula_paciente,
        dictamen=dictamen,
        marca_tiempo=datetime.now(timezone.utc),
    )

