"""
schemas/teleconsulta.py — Schemas Pydantic: Teleconsulta M6
============================================================
Validación y serialización de datos para citas de teleconsulta,
agenda médica con código de sala Jitsi WebRTC multi-red y
mensajería clínica auditada.
Instituto Municipal de Salud Ana Francisca Pérez de León.
"""

from datetime import date, datetime
from typing import Optional, List
from uuid import UUID
from pydantic import BaseModel, Field


# ── Mensajes ──────────────────────────────────────────────────────────────────

class MensajeCreate(BaseModel):
    texto: str = Field(..., min_length=1, max_length=5000)


class MensajeResponse(BaseModel):
    id: UUID
    consulta_id: UUID
    remitente_tipo: str
    remitente_id: Optional[UUID]
    nombre_remitente: str
    texto: str
    created_at: datetime

    class Config:
        from_attributes = True


# ── Citas ─────────────────────────────────────────────────────────────────────

class CitaCreate(BaseModel):
    paciente_cedula: Optional[str] = None
    motivo: str = Field(..., min_length=5, max_length=2000)
    servicio: Optional[str] = "Medicina General"
    fecha_programada: Optional[date] = None
    hora_programada: Optional[str] = None
    modalidad: Optional[str] = "programada"  # programada | inmediata
    triaje_color: Optional[str] = "Verde"
    triaje_nivel: Optional[str] = "Nivel IV"


class SoapUpdate(BaseModel):
    soap_subjetivo: Optional[str] = None
    soap_objetivo:  Optional[str] = None
    soap_analisis:  Optional[str] = None
    soap_plan:      Optional[str] = None
    diagnostico_cie10: Optional[str] = None
    diagnostico_desc:  Optional[str] = None
    duracion_segundos: int = Field(default=0, ge=0)


class CitaResponse(BaseModel):
    id: UUID
    paciente_id: UUID
    medico_id: Optional[UUID] = None
    estado: str
    motivo: str
    servicio: Optional[str] = "Medicina General"
    modalidad: Optional[str] = "programada"
    fecha_programada: Optional[date] = None
    hora_programada: Optional[str] = None
    codigo_sala: Optional[str] = None
    enlace_sala: Optional[str] = None
    triaje_color: Optional[str] = None
    triaje_nivel: Optional[str] = None
    diagnostico_cie10: Optional[str] = None
    diagnostico_desc: Optional[str] = None
    fecha_solicitud: datetime
    fecha_atencion: Optional[datetime] = None
    fecha_cierre: Optional[datetime] = None
    duracion_segundos: int = 0
    soap_subjetivo: Optional[str] = None
    soap_objetivo:  Optional[str] = None
    soap_analisis:  Optional[str] = None
    soap_plan:      Optional[str] = None
    created_at: datetime

    # Datos enriquecidos del paciente y médico
    paciente_nombre: Optional[str] = None
    paciente_cedula: Optional[str] = None
    paciente_historia: Optional[str] = None
    paciente_telefono: Optional[str] = None
    paciente_correo: Optional[str] = None
    paciente_edad: Optional[int] = None
    paciente_sexo: Optional[str] = None
    paciente_alergias: Optional[str] = None
    medico_nombre: Optional[str] = None
    medico_especialidad: Optional[str] = None
    medico_mpps: Optional[str] = None

    class Config:
        from_attributes = True


class CitaDetalleResponse(CitaResponse):
    mensajes: List[MensajeResponse] = []

    class Config:
        from_attributes = True
