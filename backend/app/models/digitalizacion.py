"""
models/digitalizacion.py — Modelo ORM: Documentos Físicos Digitalizados con IA
==============================================================================
Almacena el respaldo legal de historias físicas escaneadas, texto OCR extraído,
metadatos estructurados verificados por el operador y vínculo con el expediente.
Instituto Municipal de Salud Ana Francisca Pérez de León.
"""

import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, ForeignKey, Numeric, String, Text
from sqlalchemy.dialects.postgresql import UUID, JSONB

from app.db.session import Base


class DocumentoDigitalizado(Base):
    __tablename__ = "documentos_digitalizados"

    id                    = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    paciente_id           = Column(UUID(as_uuid=True), ForeignKey("pacientes.id"), nullable=True, index=True)
    cedula_paciente       = Column(String(20), nullable=False, index=True)
    nombre_paciente       = Column(String(200), nullable=False)
    numero_historia       = Column(String(30), nullable=True)
    tipo_documento        = Column(String(60), nullable=False, default="Historia Clínica F-052")
    nombre_archivo        = Column(String(255), nullable=True)
    imagen_b64            = Column(Text, nullable=True)
    texto_ocr_raw         = Column(Text, nullable=True)
    datos_extraidos       = Column(JSONB, nullable=False, default=dict)
    motor_ia              = Column(String(40), nullable=False, default="tesseract_nlp")
    confianza_ocr         = Column(Numeric(5, 2), default=0)
    estado                = Column(String(30), nullable=False, default="verificado")
    verificado_por_id     = Column(UUID(as_uuid=True), ForeignKey("usuarios.id"), nullable=True)
    verificado_por_nombre = Column(String(150), nullable=True)
    nota_evolucion_id     = Column(UUID(as_uuid=True), nullable=True)
    creado_en             = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
