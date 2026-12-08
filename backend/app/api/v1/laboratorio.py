"""
api/v1/laboratorio.py — M8 Estudios Paraclínicos, Rayos X y Placas Digitales
=============================================================================
Gestiona órdenes de laboratorio e imagenología (incluyendo imágenes de placas
radiográficas para Traumatología) y su exposición segura a la Billetera del Paciente.
"""

from datetime import datetime, timezone
from typing import List, Optional, Any

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.core.security import get_current_user, require_roles
from app.db.session import get_db
from app.models.paciente import Paciente
from app.models.piloto import OrdenParaclinica
from app.models.security import AuditoriaAcceso
from app.models.usuario import Usuario

router = APIRouter(prefix="/laboratorio", tags=["M8 — Estudios Paraclínicos e Imagenología"])


def _limpiar_ip(ip: Optional[str]) -> str:
    if not ip or ip in ("testclient", "localhost"):
        return "127.0.0.1"
    return ip


class OrdenCreate(BaseModel):
    cedula_paciente: str
    servicio: str = "Traumatología"
    examenes: List[str]
    motivo: str
    prioridad: str = "urgente"


class ResultadosUpdate(BaseModel):
    validado_por: Optional[str] = None
    laboratorio: List[dict[str, Any]] = []
    imagenologia: List[dict[str, Any]] = []


def _serializar_orden(o: OrdenParaclinica) -> dict:
    resultados = None
    if o.estado == "validado" or o.resultados_lab or o.resultados_imagenologia:
        resultados = {
            "fechaValidacion": o.fecha_validacion.strftime("%d/%m/%Y %H:%M") if o.fecha_validacion else "",
            "validadoPor": o.validado_por or "Servicio de Diagnóstico IMSAFPL",
            "laboratorio": o.resultados_lab or [],
            "imagenologia": o.resultados_imagenologia or [],
        }

    return {
        "id": str(o.id),
        "folio": o.folio,
        "fecha": o.creado_en.strftime("%d/%m/%Y") if o.creado_en else "",
        "hora": o.creado_en.strftime("%H:%M") if o.creado_en else "",
        "paciente": o.nombre_paciente,
        "cedula": o.cedula_paciente,
        "cedulaDisplay": o.cedula_paciente,
        "historia": o.numero_historia,
        "servicio": o.servicio,
        "examenes": o.examenes or [],
        "motivo": o.motivo,
        "medico": o.medico_nombre,
        "estado": o.estado,
        "prioridad": o.prioridad,
        "resultados": resultados,
    }


@router.get("/ordenes", response_model=dict)
async def listar_ordenes(
    cedula: Optional[str] = Query(None),
    estado: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("medico")),
):
    """Lista las órdenes paraclínicas (acceso médico)."""
    query = db.query(OrdenParaclinica)
    if cedula and cedula.strip():
        ced = "".join(c for c in cedula if c.isdigit())
        query = query.filter(OrdenParaclinica.cedula_paciente == ced)
    if estado and estado != "todos":
        query = query.filter(OrdenParaclinica.estado == estado)

    ordenes = query.order_by(desc(OrdenParaclinica.creado_en)).limit(200).all()
    return {
        "status": "success",
        "data": [_serializar_orden(o) for o in ordenes],
        "message": f"{len(ordenes)} órdenes recuperadas.",
    }


@router.get("/mis-ordenes", response_model=dict)
async def mis_ordenes_paciente(
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(get_current_user),
):
    """Retorna exclusivamente las órdenes y resultados del paciente autenticado."""
    ordenes = (
        db.query(OrdenParaclinica)
        .filter(OrdenParaclinica.cedula_paciente == current_user.cedula)
        .order_by(desc(OrdenParaclinica.creado_en))
        .all()
    )
    return {
        "status": "success",
        "data": [_serializar_orden(o) for o in ordenes],
        "message": "Estudios paraclínicos del paciente recuperados.",
    }


@router.post("/ordenes", response_model=dict, status_code=status.HTTP_201_CREATED)
async def crear_orden(
    payload: OrdenCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("medico")),
):
    """Emite una orden paraclínica foliada (ORD-AAAA-XXXXX)."""
    ced = "".join(c for c in payload.cedula_paciente if c.isdigit())
    paciente = db.query(Paciente).filter(
        Paciente.cedula == ced,
        Paciente.activo == True,
    ).first()
    if not paciente:
        raise HTTPException(
            status_code=404,
            detail=f"No se encontró expediente activo para la cédula {ced}.",
        )

    total = db.query(OrdenParaclinica).count()
    anio = datetime.now().year
    folio = f"ORD-{anio}-{str(total + 1).zfill(5)}"

    orden = OrdenParaclinica(
        folio=folio,
        paciente_id=paciente.id,
        cedula_paciente=paciente.cedula,
        nombre_paciente=paciente.nombre_completo,
        numero_historia=paciente.numero_historia,
        servicio=payload.servicio,
        medico_id=current_user.id,
        medico_nombre=current_user.nombre_completo,
        examenes=payload.examenes,
        motivo=payload.motivo,
        prioridad=payload.prioridad,
        estado="pendiente",
    )
    db.add(orden)
    db.flush()

    db.add(AuditoriaAcceso(
        usuario_id=current_user.id,
        usuario_cedula=current_user.cedula,
        usuario_rol=current_user.rol.nombre if current_user.rol else "medico",
        accion="ORDEN_PARACLINICA_EMITIDA",
        descripcion=f"Orden {folio} emitida ({len(payload.examenes)} estudios) en {payload.servicio}",
        entidad="ordenes_paraclinicas",
        entidad_id=str(orden.id),
        paciente_cedula=paciente.cedula,
        ip_origen=_limpiar_ip(request.client.host if request.client else None),
        modulo="M8_PARACLINICOS",
        exitoso=True,
    ))
    db.commit()
    db.refresh(orden)

    return {
        "status": "success",
        "data": _serializar_orden(orden),
        "message": f"Orden {folio} emitida correctamente.",
    }


@router.patch("/ordenes/{folio}/resultados", response_model=dict)
async def cargar_resultados(
    folio: str,
    payload: ResultadosUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: Usuario = Depends(require_roles("medico")),
):
    """Carga y valida resultados de laboratorio y/o placas de Rayos X."""
    orden = db.query(OrdenParaclinica).filter(OrdenParaclinica.folio == folio).first()
    if not orden:
        raise HTTPException(status_code=404, detail=f"Orden {folio} no encontrada.")

    orden.resultados_lab = payload.laboratorio
    orden.resultados_imagenologia = payload.imagenologia
    orden.validado_por = payload.validado_por or f"{current_user.nombre_completo} · IMSAFPL"
    orden.fecha_validacion = datetime.now(timezone.utc)
    orden.estado = "validado"

    db.add(AuditoriaAcceso(
        usuario_id=current_user.id,
        usuario_cedula=current_user.cedula,
        usuario_rol=current_user.rol.nombre if current_user.rol else "medico",
        accion="RESULTADO_PARACLINICO_VALIDADO",
        descripcion=f"Resultados cargados y validados para {folio}",
        entidad="ordenes_paraclinicas",
        entidad_id=str(orden.id),
        paciente_cedula=orden.cedula_paciente,
        ip_origen=_limpiar_ip(request.client.host if request.client else None),
        modulo="M8_PARACLINICOS",
        exitoso=True,
    ))
    db.commit()
    db.refresh(orden)

    return {
        "status": "success",
        "data": _serializar_orden(orden),
        "message": f"Resultados de {folio} validados y publicados.",
    }
