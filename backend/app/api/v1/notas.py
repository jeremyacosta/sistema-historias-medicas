"""
api/v1/notas.py — Notas de Evolución Clínica SOAP (Solo Médicos)
=================================================================
Módulo M2 — Registro de evoluciones médicas foliadas EVOL-AAAA-XXXXX.
Restringido exclusivamente al rol 'medico' por secreto clínico.
"""

from datetime import date, datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.core.security import require_roles
from app.db.session import get_db
from app.models.paciente import Paciente
from app.models.piloto import NotaEvolucion
from app.models.security import AuditoriaAcceso
from app.models.usuario import Usuario

router = APIRouter(prefix="/notas", tags=["M2 — Notas de Evolución SOAP"])


def _limpiar_ip(ip: Optional[str]) -> str:
    if not ip or ip in ("testclient", "localhost"):
        return "127.0.0.1"
    return ip


class NotaCreate(BaseModel):
    cedula_paciente: str
    servicio: str = "Consulta Externa"
    motivo_nota: str
    subjetivo: str
    objetivo_signos: str
    diagnostico_actualizado: str
    conducta_plan: str


def _serializar_nota(n: NotaEvolucion) -> dict:
    return {
        "id": str(n.id),
        "folio": n.folio,
        "fecha": n.fecha_nota.strftime("%d/%m/%Y") if n.fecha_nota else "",
        "hora": n.hora_nota.strftime("%H:%M") if n.hora_nota else "",
        "servicio": n.servicio,
        "motivo_nota": n.motivo_nota,
        "subjetivo": n.subjetivo,
        "objetivo_signos": n.objetivo_signos,
        "diagnostico_actualizado": n.diagnostico_actualizado,
        "conducta_plan": n.conducta_plan,
        "medico": n.medico_nombre,
        "paciente": {
            "nombre_completo": n.nombre_paciente,
            "cedula": n.cedula_paciente,
            "numero_historia": n.numero_historia,
            "servicio_actual": n.servicio,
        },
    }


@router.get("/", response_model=dict)
async def listar_notas(
    cedula: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("medico", "admision", "admin")),
):
    """Lista las notas de evolución SOAP para médicos, admisión y dirección."""
    query = db.query(NotaEvolucion).filter(NotaEvolucion.activo == True)
    if cedula and cedula.strip():
        ced = "".join(c for c in cedula if c.isdigit())
        query = query.filter(NotaEvolucion.cedula_paciente == ced)
    notas = query.order_by(desc(NotaEvolucion.creado_en)).limit(150).all()
    return {
        "status": "success",
        "data": [_serializar_nota(n) for n in notas],
        "message": f"{len(notas)} notas recuperadas.",
    }


@router.post("/", response_model=dict, status_code=status.HTTP_201_CREATED)
async def crear_nota(
    payload: NotaCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("medico")),
):
    """Registra una nota de evolución clínica SOAP foliada."""
    ced = "".join(c for c in payload.cedula_paciente if c.isdigit())
    paciente = db.query(Paciente).filter(
        Paciente.cedula == ced,
        Paciente.activo == True,
    ).first()
    if not paciente:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No existe expediente activo para la cédula {ced}.",
        )

    total = db.query(NotaEvolucion).count()
    anio = date.today().year
    folio = f"EVOL-{anio}-{str(total + 1).zfill(5)}"
    ahora = datetime.now(timezone.utc)

    nota = NotaEvolucion(
        folio=folio,
        paciente_id=paciente.id,
        cedula_paciente=paciente.cedula,
        nombre_paciente=paciente.nombre_completo,
        numero_historia=paciente.numero_historia,
        medico_id=current_user.id,
        medico_nombre=current_user.nombre_completo,
        servicio=payload.servicio,
        motivo_nota=payload.motivo_nota,
        subjetivo=payload.subjetivo,
        objetivo_signos=payload.objetivo_signos,
        diagnostico_actualizado=payload.diagnostico_actualizado,
        conducta_plan=payload.conducta_plan,
        fecha_nota=date.today(),
        hora_nota=ahora.time(),
        activo=True,
    )
    db.add(nota)
    db.flush()

    db.add(AuditoriaAcceso(
        usuario_id=current_user.id,
        usuario_cedula=current_user.cedula,
        usuario_rol=current_user.rol.nombre if current_user.rol else "medico",
        accion="NOTA_EVOLUCION_EMITIDA",
        descripcion=f"Nota SOAP {folio} registrada en {payload.servicio}",
        entidad="notas_evolucion",
        entidad_id=str(nota.id),
        paciente_cedula=paciente.cedula,
        ip_origen=_limpiar_ip(request.client.host if request.client else None),
        modulo="M2_NOTAS_SOAP",
        exitoso=True,
    ))
    db.commit()
    db.refresh(nota)

    return {
        "status": "success",
        "data": _serializar_nota(nota),
        "message": f"Nota de evolución {folio} guardada correctamente.",
    }
