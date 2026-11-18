"""
schemas/teleconsulta.py — Schemas Pydantic: Teleconsulta M6
============================================================
Validación y serialización de datos para citas de teleconsulta
y mensajería clínica auditada.
Instituto Municipal de Salud Ana Francisca Pérez de León.
"""

from datetime import datetime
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
    motivo: str = Field(..., min_length=5, max_length=2000)
    triaje_color: Optional[str] = None
    triaje_nivel: Optional[str] = None


class SoapUpdate(BaseModel):
    soap_subjetivo: Optional[str] = None
    soap_objetivo:  Optional[str] = None
    soap_analisis:  Optional[str] = None
    soap_plan:      Optional[str] = None
    duracion_segundos: int = Field(default=0, ge=0)


class CitaResponse(BaseModel):
    id: UUID
    paciente_id: UUID
    medico_id: Optional[UUID]
    estado: str
    motivo: str
    triaje_color: Optional[str]
    triaje_nivel: Optional[str]
    fecha_solicitud: datetime
    fecha_atencion: Optional[datetime]
    fecha_cierre: Optional[datetime]
    duracion_segundos: int
    soap_subjetivo: Optional[str]
    soap_objetivo:  Optional[str]
    soap_analisis:  Optional[str]
    soap_plan:      Optional[str]
    created_at: datetime

    class Config:
        from_attributes = True


class CitaDetalleResponse(CitaResponse):
    mensajes: List[MensajeResponse] = []

    class Config:
        from_attributes = True
