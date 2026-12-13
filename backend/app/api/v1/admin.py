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
from pydantic import BaseModel, Field
from sqlalchemy import desc, text
from sqlalchemy.orm import Session

from app.core.security import require_roles, hash_password
from app.db.session import get_db
from app.models.usuario import Usuario, Rol
from app.models.security import AuditoriaAcceso
from app.models.receta import RecetaMedica001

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
    especialidad: Optional[str] = None
    mpps_numero: Optional[str] = None
    colegio_medico: Optional[str] = None
    areas_atencion: List[str] = []
    area_trabajo: Optional[str] = None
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
    mpps_numero: Optional[str] = None
    colegio_medico: Optional[str] = None
    areas_atencion: Optional[List[str]] = None
    area_trabajo: Optional[str] = None


class UsuarioUpdate(BaseModel):
    cedula: Optional[str] = None
    nombre: Optional[str] = None
    apellido: Optional[str] = None
    correo: Optional[str] = None
    telefono: Optional[str] = None
    rol: Optional[str] = None
    especialidad: Optional[str] = None
    mpps_numero: Optional[str] = None
    colegio_medico: Optional[str] = None
    areas_atencion: Optional[List[str]] = None
    area_trabajo: Optional[str] = None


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
        "especialidad": u.especialidad,
        "mpps_numero": u.mpps_numero,
        "colegio_medico": u.colegio_medico,
        "areas_atencion": u.areas_atencion if isinstance(u.areas_atencion, list) else [],
        "area_trabajo": u.area_trabajo,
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
        especialidad=datos.especialidad.strip() if datos.especialidad else None,
        mpps_numero=datos.mpps_numero.strip() if datos.mpps_numero else None,
        colegio_medico=datos.colegio_medico.strip() if datos.colegio_medico else None,
        areas_atencion=datos.areas_atencion if isinstance(datos.areas_atencion, list) else [],
        area_trabajo=datos.area_trabajo.strip() if datos.area_trabajo else None,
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
    if datos.especialidad is not None:
        usuario.especialidad = datos.especialidad.strip() or None
    if datos.mpps_numero is not None:
        usuario.mpps_numero = datos.mpps_numero.strip() or None
    if datos.colegio_medico is not None:
        usuario.colegio_medico = datos.colegio_medico.strip() or None
    if datos.areas_atencion is not None:
        usuario.areas_atencion = datos.areas_atencion
    if datos.area_trabajo is not None:
        usuario.area_trabajo = datos.area_trabajo.strip() or None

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


# ── Endpoint Analítico: Control y Actividad de Pacientes (Admin & Admisión) ──

@router.get(
    "/actividad-pacientes",
    response_model=dict,
    summary="Analítica de actividad de pacientes por servicio, triaje y evolución diaria",
)
def actividad_pacientes_dashboard(
    dias: int = Query(30, ge=1, le=3650),
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("admin", "admision")),
):
    from datetime import date, timedelta
    from collections import Counter
    from app.models.paciente import Paciente
    from app.models.piloto import CitaConsulta, NotaEvolucion, OrdenParaclinica
    from app.models.morbilidad import ActividadMorbilidad
    from app.models.historia import HistoriaEmergencia051
    from app.models.teleconsulta import CitaTeleconsulta

    fecha_limite = datetime.now(timezone.utc) - timedelta(days=dias)
    fecha_limite_date = date.today() - timedelta(days=dias)

    total_pacientes = db.query(Paciente).filter(Paciente.activo == True).count()
    citas = db.query(CitaConsulta).filter(CitaConsulta.fecha_cita >= fecha_limite_date).all()
    morbilidades = db.query(ActividadMorbilidad).filter(ActividadMorbilidad.fecha_actividad >= fecha_limite_date).all()
    notas = db.query(NotaEvolucion).filter(NotaEvolucion.activo == True, NotaEvolucion.fecha_nota >= fecha_limite_date).all()
    emergencias = db.query(HistoriaEmergencia051).filter(HistoriaEmergencia051.activo == True, HistoriaEmergencia051.fecha_atencion >= fecha_limite).all()
    recetas = db.query(RecetaMedica001).filter(RecetaMedica001.activo == True, RecetaMedica001.fecha_emision >= fecha_limite_date).all()
    ordenes = db.query(OrdenParaclinica).filter(OrdenParaclinica.creado_en >= fecha_limite).all()
    teleconsultas = db.query(CitaTeleconsulta).filter(CitaTeleconsulta.activo == True, CitaTeleconsulta.fecha_solicitud >= fecha_limite).all()

    # Conteo por Servicio / Especialidad (unificando citas, morbilidad, notas y órdenes)
    servicios_counter = Counter()
    pacientes_por_servicio: dict[str, set] = {}

    def _sumar_servicio(nombre_serv: str, cedula: str):
        srv = (nombre_serv or "Consulta Externa").strip()
        servicios_counter[srv] += 1
        pacientes_por_servicio.setdefault(srv, set()).add(cedula or "N/D")

    for c in citas:
        _sumar_servicio(c.servicio, c.cedula_paciente)
    for m in morbilidades:
        _sumar_servicio(m.servicio, m.cedula_paciente)
    for n in notas:
        _sumar_servicio(n.servicio, n.cedula_paciente)
    for o in ordenes:
        _sumar_servicio(o.servicio, o.cedula_paciente)
    for e in emergencias:
        _sumar_servicio("Emergencia Adultos", e.cedula_paciente)

    total_flujos = sum(servicios_counter.values()) or 1
    por_servicio = [
        {
            "servicio": srv,
            "atenciones": cnt,
            "pacientes_unicos": len(pacientes_por_servicio.get(srv, set())),
            "porcentaje": round((cnt / total_flujos) * 100, 1),
        }
        for srv, cnt in servicios_counter.most_common()
    ]

    # Distribución Triaje Manchester (desde citas)
    triaje_counter = Counter({"I": 0, "II": 0, "III": 0, "IV": 0, "V": 0})
    estado_cita_counter = Counter({"En Espera": 0, "En Consulta": 0, "Atendido": 0, "Cancelada": 0})
    for c in citas:
        if c.triaje in triaje_counter:
            triaje_counter[c.triaje] += 1
        if c.estado in estado_cita_counter:
            estado_cita_counter[c.estado] += 1

    # Evolución diaria (últimos 7 días)
    hoy = date.today()
    diario_map = {(hoy - timedelta(days=i)).isoformat(): 0 for i in range(6, -1, -1)}
    for c in citas:
        k = c.fecha_cita.isoformat() if c.fecha_cita else ""
        if k in diario_map:
            diario_map[k] += 1
    for m in morbilidades:
        k = m.fecha_actividad.isoformat() if m.fecha_actividad else ""
        if k in diario_map:
            diario_map[k] += 1
    for n in notas:
        k = n.fecha_nota.isoformat() if n.fecha_nota else ""
        if k in diario_map:
            diario_map[k] += 1
    for e in emergencias:
        k = e.fecha_atencion.date().isoformat() if e.fecha_atencion else ""
        if k in diario_map:
            diario_map[k] += 1

    evolucion_diaria = [
        {"fecha": k[5:], "fecha_completa": k, "total": v}
        for k, v in diario_map.items()
    ]

    # Actividad reciente combinada (top 20)
    recientes = []
    for c in citas:
        recientes.append({
            "tipo": "Cita Asignada",
            "paciente": c.nombre_paciente,
            "cedula": c.cedula_paciente,
            "servicio": c.servicio,
            "responsable": c.medico_asignado or "Admisión",
            "estado": c.estado,
            "fecha": c.fecha_cita.strftime("%d/%m/%Y") if c.fecha_cita else "",
            "sort_key": str(c.creado_en or c.fecha_cita),
        })
    for n in notas:
        recientes.append({
            "tipo": "Nota Evolución SOAP",
            "paciente": n.nombre_paciente,
            "cedula": n.cedula_paciente,
            "servicio": n.servicio,
            "responsable": n.medico_nombre,
            "estado": n.folio,
            "fecha": n.fecha_nota.strftime("%d/%m/%Y") if n.fecha_nota else "",
            "sort_key": str(n.creado_en or n.fecha_nota),
        })
    for m in morbilidades:
        recientes.append({
            "tipo": "Morbilidad EPI-12",
            "paciente": m.nombre_paciente,
            "cedula": m.cedula_paciente,
            "servicio": m.servicio,
            "responsable": m.medico_nombre or "Médico",
            "estado": m.diagnostico_cie10 or "Registrado",
            "fecha": m.fecha_actividad.strftime("%d/%m/%Y") if m.fecha_actividad else "",
            "sort_key": str(m.registrado_en or m.fecha_actividad),
        })
    for r in recetas:
        recientes.append({
            "tipo": "Récipe F-001",
            "paciente": r.nombre_paciente,
            "cedula": r.cedula_paciente,
            "servicio": "Prescripción Médica",
            "responsable": r.medico_nombre,
            "estado": r.folio,
            "fecha": r.fecha_emision.strftime("%d/%m/%Y") if r.fecha_emision else "",
            "sort_key": str(r.created_at or r.fecha_emision),
        })

    recientes.sort(key=lambda x: x["sort_key"], reverse=True)
    for item in recientes:
        item.pop("sort_key", None)

    return {
        "status": "success",
        "data": {
            "periodo_dias": dias,
            "kpis": {
                "total_pacientes": total_pacientes,
                "total_citas": len(citas),
                "total_morbilidad": len(morbilidades),
                "total_emergencias_051": len(emergencias),
                "total_notas_soap": len(notas),
                "total_recetas": len(recetas),
                "total_paraclinicos": len(ordenes),
                "total_teleconsultas": len(teleconsultas),
                "total_actividad": len(citas) + len(morbilidades) + len(emergencias) + len(notas) + len(ordenes),
            },
            "por_servicio": por_servicio,
            "por_triaje": [{"nivel": k, "cantidad": v} for k, v in triaje_counter.items()],
            "por_estado_cita": [{"estado": k, "cantidad": v} for k, v in estado_cita_counter.items()],
            "evolucion_diaria": evolucion_diaria,
            "actividad_reciente": recientes[:20],
        },
        "message": "Analítica de actividad de pacientes generada con éxito.",
    }
