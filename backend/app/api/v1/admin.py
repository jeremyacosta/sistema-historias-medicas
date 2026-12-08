"""
api/v1/admin.py — Módulo M4 & M7: Gestión de Personal y Auditoría Forense
===========================================================================
Endpoints administrativos exclusivos para el Ingeniero de Informática (rol admin):
  - Listar, crear, editar cédula/datos, activar/suspender y resetear contraseñas
  - Consultar bitácora forense inmutable (M7)
  - Telemetría de PostgreSQL y sesiones activas
Instituto Municipal de Salud Ana Francisca Pérez de León.
"""

from datetime import datetime, timezone
from typing import Optional, List, Union
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel
from sqlalchemy import desc, text
from sqlalchemy.orm import Session

from app.core.security import require_roles, hash_password
from app.db.session import get_db
from app.models.usuario import Usuario, Rol
from app.models.security import AuditoriaAcceso

router = APIRouter(prefix="/admin", tags=["Administración M4 & Auditoría M7"])


def _limpiar_ip(ip: Optional[str]) -> str:
    if not ip or ip in ("testclient", "localhost"):
        return "127.0.0.1"
    return ip


def _registrar_auditoria_admin(
    db: Session,
    current_user: Usuario,
    request: Request,
    accion: str,
    descripcion: str,
    entidad_id: str = None,
):
    db.add(AuditoriaAcceso(
        usuario_id=current_user.id,
        usuario_cedula=current_user.cedula,
        usuario_rol=current_user.rol.nombre if current_user.rol else "admin",
        accion=accion,
        descripcion=descripcion,
        entidad="usuarios",
        entidad_id=entidad_id,
        ip_origen=_limpiar_ip(request.client.host if request.client else None),
        modulo="M4_ADMIN",
        exitoso=True,
    ))


# ── Schemas Pydantic ──────────────────────────────────────────

class UsuarioOut(BaseModel):
    id: Union[UUID, str]
    nombre: str
    apellido: str
    cedula: str
    rol: str
    correo: Optional[str] = None
    telefono: Optional[str] = None
    estado: str
    creado_en: Optional[datetime] = None
    ultimo_acceso: Optional[datetime] = None

    class Config:
        from_attributes = True


class UsuarioCreate(BaseModel):
    nombre: str
    apellido: str
    cedula: str
    rol: str
    correo: Optional[str] = None
    telefono: Optional[str] = None
    especialidad: Optional[str] = None


class UsuarioUpdate(BaseModel):
    cedula: Optional[str] = None
    nombre: Optional[str] = None
    apellido: Optional[str] = None
    correo: Optional[str] = None
    telefono: Optional[str] = None
    rol: Optional[str] = None


class EstadoUpdate(BaseModel):
    estado: str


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


# ── Endpoints M4: Gestión de Personal ─────────────────────────

@router.get("/usuarios", response_model=List[UsuarioOut])
def listar_usuarios(
    rol: Optional[str] = None,
    estado: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("admin")),
):
    query = db.query(Usuario)
    if rol and rol != "todos":
        query = query.join(Rol).filter(Rol.nombre == rol)
    if estado:
        if estado == "activo":
            query = query.filter(Usuario.activo == True)
        elif estado in ("suspendido", "bloqueado"):
            query = query.filter(Usuario.activo == False)

    usuarios = query.order_by(Usuario.nombre).all()
    return [_serializar_usuario(u) for u in usuarios]


@router.post("/usuarios", status_code=status.HTTP_201_CREATED)
def crear_usuario(
    datos: UsuarioCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("admin")),
):
    cedula_limpia = "".join(c for c in datos.cedula if c.isdigit()) or datos.cedula.strip()
    existente = db.query(Usuario).filter(Usuario.cedula == cedula_limpia).first()
    if existente:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Ya existe un usuario registrado con la cédula {cedula_limpia}.",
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
        cedula=cedula_limpia,
        rol_id=rol_obj.id,
        email=datos.correo.strip() if datos.correo else None,
        telefono=datos.telefono.strip() if datos.telefono else None,
        password_hash=hash_password("Test1234!"),
        activo=True,
        debe_cambiar_pass=True,
    )
    db.add(usuario)
    db.flush()

    _registrar_auditoria_admin(
        db, current_user, request,
        accion="USUARIO_CREADO",
        descripcion=f"Usuario {datos.nombre} {datos.apellido} (C.I: {cedula_limpia}, rol: {rol_obj.nombre}) dado de alta",
        entidad_id=str(usuario.id),
    )
    db.commit()
    db.refresh(usuario)

    return {
        "mensaje": f"Usuario {datos.nombre} {datos.apellido} registrado correctamente.",
        "usuario": _serializar_usuario(usuario),
        "password_temporal": "Test1234!",
    }


@router.patch("/usuarios/{usuario_id}")
def actualizar_usuario(
    usuario_id: str,
    datos: UsuarioUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("admin")),
):
    """Permite actualizar datos de un usuario (incluyendo asignar la cédula real del ingeniero)."""
    try:
        uid = UUID(usuario_id)
        usuario = db.query(Usuario).filter(Usuario.id == uid).first()
    except ValueError:
        usuario = db.query(Usuario).filter(Usuario.cedula == usuario_id).first()

    if not usuario:
        raise HTTPException(status_code=404, detail="Usuario no encontrado.")

    if datos.cedula:
        ced_limpia = "".join(c for c in datos.cedula if c.isdigit()) or datos.cedula.strip()
        if ced_limpia != usuario.cedula:
            dup = db.query(Usuario).filter(Usuario.cedula == ced_limpia).first()
            if dup:
                raise HTTPException(status_code=409, detail="Esa cédula ya pertenece a otro usuario.")
            usuario.cedula = ced_limpia
    if datos.nombre:
        usuario.nombre = datos.nombre.strip()
    if datos.apellido:
        usuario.apellido = datos.apellido.strip()
    if datos.correo is not None:
        usuario.email = datos.correo.strip() or None
    if datos.telefono is not None:
        usuario.telefono = datos.telefono.strip() or None
    if datos.rol:
        rol_obj = db.query(Rol).filter(Rol.nombre == datos.rol.lower().strip()).first()
        if rol_obj:
            usuario.rol_id = rol_obj.id

    _registrar_auditoria_admin(
        db, current_user, request,
        accion="USUARIO_ACTUALIZADO",
        descripcion=f"Datos actualizados para usuario {usuario.nombre_completo} (C.I: {usuario.cedula})",
        entidad_id=str(usuario.id),
    )
    db.commit()
    db.refresh(usuario)
    return {"mensaje": "Usuario actualizado.", "usuario": _serializar_usuario(usuario)}


@router.patch("/usuarios/{usuario_id}/estado")
def cambiar_estado(
    usuario_id: str,
    datos: EstadoUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("admin")),
):
    estados_validos = {"activo", "suspendido", "bloqueado"}
    if datos.estado not in estados_validos:
        raise HTTPException(status_code=422, detail=f"Estado inválido. Opciones: {', '.join(estados_validos)}.")

    try:
        uid = UUID(usuario_id)
        usuario = db.query(Usuario).filter(Usuario.id == uid).first()
    except ValueError:
        usuario = db.query(Usuario).filter(Usuario.cedula == usuario_id).first()

    if not usuario:
        raise HTTPException(status_code=404, detail="Usuario no encontrado.")

    if (usuario.id == current_user.id or usuario.cedula in ("12345678", "99000001")) and datos.estado != "activo":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No se puede suspender ni bloquear la cuenta principal de administración activa.",
        )

    estado_anterior = "activo" if usuario.activo else "suspendido"
    usuario.activo = (datos.estado == "activo")

    _registrar_auditoria_admin(
        db, current_user, request,
        accion="ESTADO_USUARIO_ACTUALIZADO",
        descripcion=f"Usuario {usuario.nombre_completo}: {estado_anterior} -> {datos.estado}",
        entidad_id=str(usuario.id),
    )
    db.commit()

    return {
        "mensaje": f"Estado del usuario actualizado: {estado_anterior} -> {datos.estado}.",
        "id": str(usuario.id),
        "estado_nuevo": datos.estado,
    }


@router.post("/usuarios/{usuario_id}/reset-password")
def reset_password(
    usuario_id: str,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("admin")),
):
    try:
        uid = UUID(usuario_id)
        usuario = db.query(Usuario).filter(Usuario.id == uid).first()
    except ValueError:
        usuario = db.query(Usuario).filter(Usuario.cedula == usuario_id).first()

    if not usuario:
        raise HTTPException(status_code=404, detail="Usuario no encontrado.")

    usuario.password_hash = hash_password("Test1234!")
    usuario.debe_cambiar_pass = True

    _registrar_auditoria_admin(
        db, current_user, request,
        accion="CONTRASENA_RESETEADA",
        descripcion=f"Contraseña temporal asignada al usuario {usuario.nombre_completo} (C.I: {usuario.cedula})",
        entidad_id=str(usuario.id),
    )
    db.commit()

    return {
        "mensaje": f"Contraseña de {usuario.nombre} {usuario.apellido} reseteada a temporal (Test1234!).",
        "id": str(usuario.id),
        "debe_cambiar_pass": True,
    }


@router.get("/telemetria", response_model=TelemetriaOut)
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


# ── Endpoint M7: Auditoría Forense Inmutable ──────────────────

@router.get("/auditoria")
def listar_auditoria(
    cedula: Optional[str] = Query(None),
    ip: Optional[str] = Query(None),
    accion: Optional[str] = Query(None),
    rol: Optional[str] = Query(None),
    limit: int = Query(150, ge=1, le=500),
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("admin")),
):
    """Retorna registros reales de auditoria_accesos (solo lectura)."""
    query = db.query(AuditoriaAcceso)
    if cedula and cedula.strip():
        ced = cedula.strip()
        query = query.filter(
            (AuditoriaAcceso.usuario_cedula.ilike(f"%{ced}%"))
            | (AuditoriaAcceso.paciente_cedula.ilike(f"%{ced}%"))
        )
    if ip and ip.strip():
        query = query.filter(text("CAST(ip_origen AS TEXT) ILIKE :ip")).params(ip=f"%{ip.strip()}%")
    if accion and accion != "TODAS":
        query = query.filter(AuditoriaAcceso.accion.ilike(f"%{accion}%"))
    if rol and rol != "todos":
        query = query.filter(AuditoriaAcceso.usuario_rol == rol)

    logs = query.order_by(desc(AuditoriaAcceso.registrado_en)).limit(limit).all()

    items = []
    for l in logs:
        ts = l.registrado_en
        nivel = "error" if not l.exitoso else (
            "warning" if any(k in (l.accion or "").upper() for k in ("USUARIO", "RESET", "ESTADO")) else (
                "success" if any(k in (l.accion or "").upper() for k in ("EXITOSO", "APERTURA", "EMITID", "ASIGNADA", "VALIDADO")) else "info"
            )
        )
        items.append({
            "id": str(l.id),
            "fecha": ts.strftime("%Y-%m-%d") if ts else "",
            "hora": ts.strftime("%H:%M:%S") if ts else "",
            "usuario": l.usuario_cedula or "Sistema",
            "cedula": l.usuario_cedula or "-",
            "rol": l.usuario_rol or "sistema",
            "accion": l.accion,
            "modulo": l.modulo or "Sistema",
            "ip": str(l.ip_origen) if l.ip_origen else "127.0.0.1",
            "detalle": l.descripcion or l.detalle_error or l.accion,
            "nivel": nivel,
        })

    return {
        "status": "success",
        "data": items,
        "message": f"{len(items)} eventos de auditoría recuperados.",
    }
