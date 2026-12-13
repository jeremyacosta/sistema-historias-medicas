"""
models/teleconsulta.py — Modelo ORM: Citas y Mensajes de Teleconsulta (M6)
===========================================================================
Almacena las sesiones de teleconsulta médica oficial MPPS DS-7, incluyendo
videollamada WebRTC, notas SOAP generadas por MediBot IA y mensajería
auditada del canal clínico.
Instituto Municipal de Salud Ana Francisca Pérez de León.
"""

import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Column, Integer, String, Text, Boolean, Date, DateTime,
    ForeignKey
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.db.session import Base


class CitaTeleconsulta(Base):
    """
    Sesión de teleconsulta médica oficial MPPS.
    Vincula paciente y médico, almacena estado, triaje y nota SOAP final.
    """
    __tablename__ = "citas_teleconsulta"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, nullable=False)

    # Participantes
    paciente_id = Column(UUID(as_uuid=True), ForeignKey("pacientes.id"), nullable=False, index=True)
    medico_id   = Column(UUID(as_uuid=True), ForeignKey("usuarios.id"),  nullable=True,  index=True)

    # Datos clínicos del episodio
    estado          = Column(String(30), default="en_espera", nullable=False)
    # Estados: en_espera | en_atencion | concluida | cancelada
    motivo          = Column(Text, nullable=False)
    servicio        = Column(String(100), default="Medicina General", nullable=True)
    modalidad       = Column(String(20), default="programada", nullable=True)   # programada | inmediata
    fecha_programada = Column(Date, nullable=True)
    hora_programada = Column(String(10), nullable=True)
    codigo_sala     = Column(String(80), nullable=True, index=True)
    triaje_color    = Column(String(30),  nullable=True)   # Verde, Amarillo, Naranja, Rojo, Negro
    triaje_nivel    = Column(String(10),  nullable=True)   # Nivel I … V
    diagnostico_cie10 = Column(String(20), nullable=True)
    diagnostico_desc  = Column(String(255), nullable=True)

    # Tiempos
    fecha_solicitud = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    fecha_atencion  = Column(DateTime, nullable=True)
    fecha_cierre    = Column(DateTime, nullable=True)
    duracion_segundos = Column(Integer, default=0, nullable=False)

    # Nota SOAP generada por MediBot IA / médico
    soap_subjetivo  = Column(Text, nullable=True)
    soap_objetivo   = Column(Text, nullable=True)
    soap_analisis   = Column(Text, nullable=True)
    soap_plan       = Column(Text, nullable=True)

    activo     = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    # Relaciones ORM
    paciente  = relationship("Paciente", backref="teleconsultas")
    medico    = relationship("Usuario",  backref="teleconsultas_atendidas")
    mensajes  = relationship("MensajeTeleconsulta", back_populates="consulta", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<CitaTeleconsulta {self.id} estado={self.estado}>"


class MensajeTeleconsulta(Base):
    """
    Mensaje auditado del canal clínico de teleconsulta.
    Registra cada intervención del médico, paciente o MediBot IA.
    """
    __tablename__ = "mensajes_teleconsulta"

    id          = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, nullable=False)
    consulta_id = Column(UUID(as_uuid=True), ForeignKey("citas_teleconsulta.id"), nullable=False, index=True)

    # Remitente
    remitente_tipo = Column(String(20), nullable=False)   # 'medico' | 'paciente' | 'medibot'
    remitente_id   = Column(UUID(as_uuid=True), nullable=True)
    nombre_remitente = Column(String(200), nullable=False)

    texto      = Column(Text, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    # Relación ORM
    consulta = relationship("CitaTeleconsulta", back_populates="mensajes")

    def __repr__(self):
        return f"<MensajeTeleconsulta {self.id} de={self.remitente_tipo}>"
