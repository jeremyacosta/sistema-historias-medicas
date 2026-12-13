# ============================================================
#  ESTADO_MODULOS_PROYECTO.md
#  Sistema Interoperable de Historias Médicas y Teleasistencia
#  Instituto Municipal de Salud Ana Francisca Pérez de León
#  Trabajo Especial de Grado — Universidad Santa María (USM) 2026
#  Desarrolladores: Jeremy Acosta (30.047.210) & Eli Araujo (29.921.654)
#  Tutor: Prof. Hildren Morales
# ============================================================

## 📌 Balance General de Arquitectura (Octubre 2026)

El sistema hospitalario está concebido sobre una arquitectura de **4 Espacios de Trabajo Estrictamente Aislados (RBAC)** y **7 Módulos Clínicos Nucleares (M1 a M7)**, respaldado por PostgreSQL 16, FastAPI (Python 3.11+) y React con Tailwind CSS bajo el lenguaje visual institucional de alta fidelidad **Cosmos Medical**.

```
┌────────────────────────────────────────────────────────────────────────┐
│                   MAPA DE AVANCE GLOBAL: ~98% COMPLETADO               │
├───────┬──────────────────────────────────────────┬───────────┬─────────┤
│ MÓD.  │ NOMBRE Y ALCANCE CLÍNICO                 │ ESTADO    │ AVANCE  │
├───────┼──────────────────────────────────────────┼───────────┼─────────┤
│ M1    │ Admisión Central & Triaje Manchester     │ Operativo │  100%   │
│ M2    │ Historias Clínicas & Emergencia 051      │ Operativo │  100%   │
│ M3    │ Morbilidad Diaria de Triaje (EPI-12)     │ Operativo │  100%   │
│ M4    │ Consola Admin & Soporte de Usuarios      │ Operativo │  100%   │
│ M5    │ Récipes Médicos Digitales (Formato 001)  │ Operativo │  100%   │
│ M6    │ Teleasistencia 24H & MediBot IA          │ Operativo │   95%   │
│ M7    │ Auditoría Inmutable Forense              │ Operativo │   95%   │
│ M8    │ Estudios Paraclínicos (Lab & Rayos X)    │ Operativo │  100%   │
│ BDP   │ Billetera Digital del Paciente (Portal)  │ Operativo │  100%   │
└───────┴──────────────────────────────────────────┴───────────┴─────────┘
```

---

## 🏥 Detalle Módulo por Módulo: Qué está listo y qué falta

### Módulo M1 — Admisión Central & Apertura F-052 (95% Completado)
* **Lo que está listo y probado:**
  - Base de datos relacional con secuencia correlativa `historia_seq` (`HPL-2026-NNNNN`).
  - Formato 052 Parte 1 (Admisión y Filiación Inicial) con regla médico-legal de inmutabilidad (Append-Only).
  - Censo activo de pacientes hospitalarios con filtros por triaje Manchester (Niveles I al V) y servicios hospitalarios.
  - Creación automática de usuario con credenciales provisionales para el portal del paciente.
  - Búsqueda en vivo de cédula en PostgreSQL con fallback y botón de limpieza inmediata.
* **Lo que falta para el 100%:**
  - Generación de vista de impresión / exportación directa en formato PDF membretado reglamentario MPPS del Formato 052.

---

### Módulo M2 — Historias Médicas & Emergencia F-051 (100% Completado)
* **Lo que está listo y probado:**
  - Tabla relacional `historias_emergencia_051` con signos vitales, severidad del caso, antecedentes y CIE-10.
  - Endpoints `POST /api/v1/historias/emergencia-051` y `GET /api/v1/historias/paciente/{cedula}`.
  - Panel de Historial Clínico Unificado flotante en modal superpuesto (*Dialog Overlay*) con pestañas de atenciones de emergencia, récipes y curva de signos vitales.
  - Modales de Formato 051 (Trauma Shock / Emergencia 48h) y Notas de Evolución Oficiales.
  - Vista dedicada `/medico/historias` (`HistoriasPage.jsx`) con búsqueda universal de expedientes por cédula o número correlativo `HPL-2026-NNNNN`, filtros por triaje Manchester y acceso directo al historial unificado.
  - Vista dedicada `/medico/notas` (`NotasEvolucionPage.jsx`) con listado cronológico de notas de evolución en formato SOAP, selector de paciente y visor inmutable para impresión oficial.

---

### Módulo M3 — Control y Registro de Morbilidad Diaria (90% Completado)
* **Lo que está listo y probado:**
  - Tabla relacional `actividades_morbilidad` con desglose por fecha, servicio, médico tratante y diagnóstico CIE-10.
  - Consola oficial en Admisión (`/admision/morbilidad`) con telemetría en vivo, resumen por servicio y tabla cronológica.
  - Retiro definitivo del acceso en el perfil médico (para que el médico se concentre en atención clínica y la morbilidad quede centralizada en Admisión y Estadísticas Sanitarias).
* **Lo que falta para el 100%:**
  - Botón de exportación de la sábana de morbilidad en archivo Excel/CSV con el formato reglamentario del Ministerio (MPPS Distrito Sanitario N° 7).

---

### Módulo M4 — Consola Administrativa, Usuarios & Soporte (100% Completado)
* **Lo que está listo y probado:**
  - Esquema de base de datos con tablas `usuarios`, `roles`, `sesiones_activas` y contraseñas hasheadas con Bcrypt.
  - Dashboard de dirección con KPIs y métricas del sistema (`AdminDashboard.jsx`).
  - Backend `backend/app/api/v1/admin.py` con 5 endpoints administrativos:
    * `GET /api/v1/admin/usuarios` (listar todo el personal con estado activo/inactivo).
    * `POST /api/v1/admin/usuarios` (dar de alta a médicos, enfermeros y secretarios).
    * `PATCH /api/v1/admin/usuarios/{id}/estado` (activar, suspender o bloquear acceso ante incidentes).
    * `POST /api/v1/admin/usuarios/{id}/reset-password` (blanqueo o reseteo de claves de soporte técnico).
    * `GET /api/v1/admin/telemetria` (estado de conexión PostgreSQL, sesiones concurrentes y uptime).
  - Frontend: `GestionUsuariosPage.jsx` en `/admin/usuarios` con tabla interactiva, filtros por rol, buscador instantáneo, acciones rápidas y modal de alta.
  - Frontend: `AuditoriaPage.jsx` en `/admin/auditoria` (M7) con bitácora forense de solo lectura y filtros por cédula, fecha, IP y acción.

---

### Módulo M5 — Récipes Médicos Oficiales Formato 001 (100% Completado)
* **Lo que está listo y probado:**
  - Componente modal oficial `Formato001Modal.jsx` con división en dos columnas reglamentarias: *Rp. Prescripción* (para farmacia) e *Indicaciones* (para el paciente).
  - Backend `backend/app/api/v1/recetas.py`, modelos ORM y script SQL `database/07_m5_recetas_medicas.sql` con hash SHA-256.
  - Vista del médico `/medico/recetas` (`RecetasPage.jsx`) con catálogo farmacéutico e impresión foliada.
  - Visualización e impresión de récipes activos en la Billetera Digital del Paciente (`/paciente/recetas`).

---

### Módulo M6 — Teleasistencia Hospitalaria 24H & MediBot IA (95% Completado)
* **Lo que está listo y probado:**
  - Consola médica (`/medico/teleconsulta`, `TeleasistenciaMedicoPage.jsx`) y portal ciudadano (`/paciente/teleconsulta`, `TeleconsultaPage.jsx`).
  - Modal de videollamada WebRTC (`VideoLlamadaClinicaModal.jsx`) con HUD clínico y reconocimiento de voz real vía Web Speech API.
  - Copiloto **MediBot IA** con transcripción en vivo y resumen clínico estructurado SOAP.

---

### Módulo M7 — Auditoría Inmutable Forense (95% Completado)
* **Lo que está listo y probado:**
  - Tabla `auditoria_accesos` con trazabilidad absoluta: fecha, hora, usuario, rol, IP de origen, entidad afectada y acción realizada.
  - Sanitización estricta de IPs (tipo `INET` de PostgreSQL) y registro automático en endpoints críticos.
  - Visor visual para el Administrador en `/admin/auditoria` (`AuditoriaPage.jsx`) con filtros por cédula, rango de fechas, IP, rol y tipo de acción.

---

### Módulo M8 — Estudios Paraclínicos: Laboratorio, Rayos X y EKG (100% Completado)
* **Lo que está listo y probado:**
  - Consola médica `/medico/ordenes` (`OrdenesParaclinicasPage.jsx`) para emitir órdenes foliadas (`ORD-2026-XXXXX`) por categoría clínica, cargar resultados numéricos/radiológicos y generar informes oficiales imprimibles.
  - Motor interpretativo compartido (`api/paraclinicos.js`) con evaluación automática frente a rangos de referencia (Normal / Fuera de rango / Crítico).
  - Cuarta pestaña **"Estudios y Laboratorio"** integrada en el `HistorialClinicoPanel.jsx` para consulta médica directa desde guardia o archivo general.
  - Sección dedicada `/paciente/examenes` (`SeccionExamenesPaciente.jsx`) en la Billetera Digital del Paciente con diseño de **doble capa**: datos técnicos oficiales MPPS + semáforo visual y explicación clara en lenguaje cotidiano (sin emitir diagnósticos automáticos).

---

### Billetera Digital del Paciente (Portal del Paciente) (100% Completado)
* **Lo que está listo y probado:**
  - Carnet Clínico Biométrico con código QR Vital Offline ISO/IEC 18004.
  - Pestañas dinámicas: Carnet QR, Mis Récipes Digitales, Exámenes y Rayos X, Historial de Consultas, Teleconsulta y Soberanía de Datos.
  - Autogestión de datos vitales y contacto con auditoría inmutable.

---

## Cierre para Defensa TEG 2026

Con los módulos M1 al M8 y la Billetera Digital operativos, los frentes finales para la defensa son:
1. Pruebas integradas extremo a extremo entre los 4 roles (Admisión -> Médico -> Paciente -> Administrador).
2. Cierre estadístico de Capítulos IV y V de la tesis escrita con los resultados de la encuesta aplicada.
