"""
models/piloto.py — Modelos ORM del Piloto: Citas, Notas SOAP y Paraclínicos M8
==============================================================================
Mapea las tablas definidas en database/08_piloto_citas_notas_lab.sql:
  - CitaConsulta     (citas_consultas)
  - NotaEvolucion    (notas_evolucion)
  - OrdenParaclinica (ordenes_paraclinicas)
"""

import uuid
from datetime import datetime, date, timezone
from sqlalchemy import (
    Boolean, Column, Date, DateTime, ForeignKey,
    String, Text, Time
)
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship

from app.db.session import Base


class CitaConsulta(Base):
    """Control de citas y asignación a consultorio desde Admisión."""
    __tablename__ = "citas_consultas"

    id                = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    codigo_cita       = Column(String(25), nullable=False, unique=True, index=True)
    paciente_id       = Column(UUID(as_uuid=True), ForeignKey("pacientes.id"), nullable=False, index=True)
    cedula_paciente   = Column(String(15), nullable=False, index=True)
    nombre_paciente   = Column(String(200), nullable=False)
    numero_historia   = Column(String(20), nullable=False)
    servicio          = Column(String(100), nullable=False, index=True)
    tipo_atencion     = Column(String(40), nullable=False, default="Primera Vez")
    fecha_cita        = Column(Date, nullable=False, default=date.today, index=True)
    hora_cita         = Column(Time, nullable=False)
    consultorio       = Column(String(60), nullable=False)
    medico_asignado   = Column(String(150))
    motivo_consulta   = Column(Text)
    triaje            = Column(String(5), nullable=False, default="IV")
    estado            = Column(String(30), nullable=False, default="En Espera", index=True)
    registrado_por_id = Column(UUID(as_uuid=True), ForeignKey("usuarios.id"))
    creado_en         = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    actualizado_en    = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc),
                               onupdate=lambda: datetime.now(timezone.utc))

    paciente          = relationship("Paciente", backref="citas")


class NotaEvolucion(Base):
    """Notas de evolución clínica en formato SOAP (EVOL-AAAA-XXXXX)."""
    __tablename__ = "notas_evolucion"

    id                      = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    folio                   = Column(String(30), nullable=False, unique=True, index=True)
    paciente_id             = Column(UUID(as_uuid=True), ForeignKey("pacientes.id"), nullable=False, index=True)
    cedula_paciente         = Column(String(15), nullable=False, index=True)
    nombre_paciente         = Column(String(200), nullable=False)
    numero_historia         = Column(String(20), nullable=False)
    medico_id               = Column(UUID(as_uuid=True), ForeignKey("usuarios.id"), nullable=False)
    medico_nombre           = Column(String(150), nullable=False)
    servicio                = Column(String(100), nullable=False)
    motivo_nota             = Column(Text, nullable=False)
    subjetivo               = Column(Text, nullable=False)
    objetivo_signos         = Column(Text, nullable=False)
    diagnostico_actualizado = Column(Text, nullable=False)
    conducta_plan           = Column(Text, nullable=False)
    fecha_nota              = Column(Date, nullable=False, default=date.today, index=True)
    hora_nota               = Column(Time, nullable=False)
    creado_en               = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    activo                  = Column(Boolean, default=True, nullable=False)

    paciente                = relationship("Paciente", backref="notas_evolucion")
    medico                  = relationship("Usuario", foreign_keys=[medico_id])


class OrdenParaclinica(Base):
    """Órdenes y resultados de Laboratorio, Rayos X (con placa) y EKG (M8)."""
    __tablename__ = "ordenes_paraclinicas"

    id                      = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    folio                   = Column(String(30), nullable=False, unique=True, index=True)
    paciente_id             = Column(UUID(as_uuid=True), ForeignKey("pacientes.id"), nullable=False, index=True)
    cedula_paciente         = Column(String(15), nullable=False, index=True)
    nombre_paciente         = Column(String(200), nullable=False)
    numero_historia         = Column(String(20), nullable=False)
    servicio                = Column(String(100), nullable=False)
    medico_id               = Column(UUID(as_uuid=True), ForeignKey("usuarios.id"), nullable=False)
    medico_nombre           = Column(String(150), nullable=False)
    examenes                = Column(JSONB, nullable=False, default=list)
    motivo                  = Column(Text, nullable=False)
    prioridad               = Column(String(20), nullable=False, default="urgente")
    estado                  = Column(String(20), nullable=False, default="pendiente", index=True)
    resultados_lab          = Column(JSONB, nullable=False, default=list)
    resultados_imagenologia = Column(JSONB, nullable=False, default=list)
    fecha_validacion        = Column(DateTime(timezone=True))
    validado_por            = Column(String(200))
    creado_en               = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    actualizado_en          = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc),
                                     onupdate=lambda: datetime.now(timezone.utc))

    paciente                = relationship("Paciente", backref="ordenes_paraclinicas")
    medico                  = relationship("Usuario", foreign_keys=[medico_id])


class DocumentoExternoPaciente(Base):
    """Documentos externos y escaneos subidos por el paciente (origen no institucional)."""
    __tablename__ = "documentos_externos_paciente"

    id                    = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    codigo_documento      = Column(String(30), nullable=False, unique=True, index=True)
    paciente_id           = Column(UUID(as_uuid=True), ForeignKey("pacientes.id"), nullable=False, index=True)
    cedula_paciente       = Column(String(15), nullable=False, index=True)
    numero_historia       = Column(String(20), nullable=False)
    titulo                = Column(String(200), nullable=False)
    tipo_documento        = Column(String(60), nullable=False)
    entidad_origen        = Column(String(150), nullable=False, default="Centro / Laboratorio Externo")
    fecha_documento       = Column(Date, nullable=False, default=date.today)
    notas_paciente        = Column(Text)
    nombre_archivo        = Column(String(200))
    mime_type             = Column(String(100), nullable=False)
    archivo_base64        = Column(Text, nullable=False)
    origen_carga          = Column(String(40), nullable=False, default="externo_paciente")
    estado_verificacion   = Column(String(40), nullable=False, default="pendiente_verificacion", index=True)
    verificado_por_id     = Column(UUID(as_uuid=True), ForeignKey("usuarios.id"))
    verificado_por_nombre = Column(String(150))
    observacion_medica    = Column(Text)
    fecha_verificacion    = Column(DateTime(timezone=True))
    subido_en             = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    actualizado_en        = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc),
                                     onupdate=lambda: datetime.now(timezone.utc))

    paciente              = relationship("Paciente", backref="documentos_externos")
    verificador           = relationship("Usuario", foreign_keys=[verificado_por_id])

