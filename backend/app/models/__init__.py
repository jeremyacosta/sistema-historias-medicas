"""
models/__init__.py — Registro central de modelos ORM
======================================================
Importa todos los modelos para que SQLAlchemy los registre
en el metadata de Base. Necesario para que Alembic detecte
los cambios y genere las migraciones correctamente.
"""

from app.models.usuario  import Rol, Permiso, RolPermiso, Usuario       # noqa: F401
from app.models.paciente import Paciente, PoliticaPrivacidadPaciente     # noqa: F401
from app.models.historia import HistoriaEmergencia051                    # noqa: F401
from app.models.morbilidad import ActividadMorbilidad                    # noqa: F401
from app.models.receta import RecetaMedica001                            # noqa: F401
from app.models.teleconsulta import CitaTeleconsulta, MensajeTeleconsulta  # noqa: F401
from app.models.registro_online import SolicitudRegistroPaciente            # noqa: F401
from app.models.digitalizacion import DocumentoDigitalizado                 # noqa: F401
from app.models.piloto import (                                           # noqa: F401
    CitaConsulta,
    NotaEvolucion,
    OrdenParaclinica,
    DocumentoExternoPaciente,
)
from app.models.security import (                                         # noqa: F401
    SesionActiva,
    IntentoLogin,
    BloqueosCuenta,
    AuditoriaAcceso,
)
