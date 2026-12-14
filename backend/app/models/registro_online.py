"""
models/registro_online.py — Solicitudes de Autorregistro Online de Pacientes
============================================================================
Almacena las solicitudes enviadas desde el portal público para teleasistencia,
con foto de cédula, IP de origen (rate limit anti-spam) y estado de revisión
por el personal de Admisión.
"""

import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, Date, DateTime, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import UUID
from app.db.session import Base


class SolicitudRegistroPaciente(Base):
    __tablename__ = "solicitudes_registro_paciente"

    id                   = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    cedula               = Column(String(15), nullable=False, index=True)
    nombre               = Column(String(100), nullable=False)
    apellido             = Column(String(100), nullable=False)
    fecha_nacimiento     = Column(Date, nullable=False)
    sexo                 = Column(String(1), nullable=False, default="M")
    telefono             = Column(String(20), nullable=False)
    email                = Column(String(150), nullable=False)
    direccion            = Column(Text, nullable=True)
    foto_cedula_b64      = Column(Text, nullable=True)
    motivo_teleconsulta  = Column(Text, nullable=True)
    ip_origen            = Column(String(64), nullable=False, default="127.0.0.1")
    estado               = Column(String(30), nullable=False, default="pendiente", index=True)

    usuario_id           = Column(UUID(as_uuid=True), ForeignKey("usuarios.id", ondelete="SET NULL"), nullable=True)
    paciente_id          = Column(UUID(as_uuid=True), ForeignKey("pacientes.id", ondelete="SET NULL"), nullable=True)
    revisado_por_id      = Column(UUID(as_uuid=True), ForeignKey("usuarios.id", ondelete="SET NULL"), nullable=True)
    revisado_por_nombre  = Column(String(200), nullable=True)
    observacion_revision = Column(Text, nullable=True)
    creado_en            = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    revisado_en          = Column(DateTime(timezone=True), nullable=True)
