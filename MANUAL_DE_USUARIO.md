# Manual de Usuario y Guía de Implementación Institucional

**Sistema Interoperable de Historias Médicas y Teleasistencia Digital**  
**Institución:** Instituto Municipal de Salud Ana Francisca Pérez de León  
**Entidad Rectora:** Ministerio del Poder Popular para la Salud (MPPS) · Distrito Sanitario N° 7  
**Respaldo Académico:** Universidad Santa María (USM) · Escuela de Ingeniería de Sistemas · 2026  
**Autores:** Jeremy Acosta & Eli Araujo · **Tutor:** Prof. Hildren Morales  

---

## Tabla de Contenido

1. [Propósito y Alcance del Sistema](#1-propósito-y-alcance-del-sistema)
2. [Arquitectura de Espacios de Trabajo (Roles RBAC)](#2-arquitectura-de-espacios-de-trabajo-roles-rbac)
3. [Guía de Implementación y Despliegue Técnico (Personal TI)](#3-guía-de-implementación-y-despliegue-técnico-personal-ti)
4. [Acceso al Sistema, Seguridad y Recuperación de Cuenta (M0)](#4-acceso-al-sistema-seguridad-y-recuperación-de-cuenta-m0)
5. [Manual Operativo: Personal de Admisión y Triaje](#5-manual-operativo-personal-de-admisión-y-triaje)
6. [Manual Operativo: Médico de Guardia y Especialista](#6-manual-operativo-médico-de-guardia-y-especialista)
7. [Manual Operativo: Paciente / Ciudadano (Billetera de Salud)](#7-manual-operativo-paciente--ciudadano-billetera-de-salud)
8. [Manual Operativo: Administrador del Sistema y Auditoría Forense](#8-manual-operativo-administrador-del-sistema-y-auditoría-forense)
9. [Solución de Problemas Frecuentes en Sitio (Troubleshooting)](#9-solución-de-problemas-frecuentes-en-sitio-troubleshooting)

---

## 1. Propósito y Alcance del Sistema

El **Sistema Interoperable de Historias Médicas y Teleasistencia Digital** digitaliza e integra el ciclo de atención clínica del **Instituto Municipal de Salud Ana Francisca Pérez de León**, sustituyendo los registros aislados en papel por expedientes electrónicos foliados, auditados y verificables criptográficamente.

### Capacidades Principales
- **Admisión y Triaje Manchester (M1):** Registro de ingreso bajo el **Formato Oficial 052 (P-1)** y clasificación clínica por niveles de prioridad (**I al V**) con control de tiempos máximos de espera (SLA).
- **Historias Clínicas de Emergencia y Evolución (M2):** Digitalización del **Formato Oficial 051** (validez de 48 horas), monitoreo de signos vitales y registro de Notas de Evolución foliadas.
- **Vigilancia Epidemiológica (M3):** Registro de morbilidad diaria con codificación **CIE-10** y exportación de la planilla **EPI-12 MPPS** en formato CSV compatible con Microsoft Excel (UTF-8 BOM).
- **Récipes Médicos Oficiales Criptográficos (M5):** Emisión de prescripciones bajo el **Formato Oficial 001**, con foliatura correlativa anual (`REC-YYYY-NNNNNN`) y firma matemática **SHA-256** contra falsificaciones.
- **Teleasistencia Digital y Copiloto MediBot IA (M6):** Canal de mensajería clínica, videollamada **WebRTC** en vivo, transcripción automática por voz en español (`Web Speech API`) y generación asistida de resúmenes clínicos en estructura **SOAP** (*Subjetivo, Objetivo, Análisis, Plan*) almacenados en PostgreSQL 16.
- **Auditoría Forense Inmutable (M7):** Trazabilidad de accesos en la tabla `auditoria_accesos` y herramienta en vivo de **Verificación Forense SHA-256** para comprobar la autenticidad de documentos emitidos.
- **Billetera Digital del Paciente (BDP):** Portal ciudadano con **Carnet Clínico de Emergencia**, código **QR Vital (ISO/IEC 18004)** legible sin conexión a internet, historial de consultas, descarga/impresión de récipes y control de privacidad.

---

## 2. Arquitectura de Espacios de Trabajo (Roles RBAC)

El sistema aplica **Control de Acceso Basado en Roles (RBAC)**. Ningún usuario puede visualizar ni alterar módulos fuera de su competencia; si intenta acceder por URL directa a un módulo ajeno, el sistema lo redirige automáticamente a la pantalla de **Acceso Restringido (`/acceso-denegado`)**.

| Rol en el Sistema | Ruta Principal | Color Identificativo | Módulos Habilitados |
| :--- | :--- | :--- | :--- |
| **`admision`** | `/admision/dashboard` | Azul Navy + Ámbar (`#D97706`) | Panel de Admisión en Vivo, Admisión F-052 (`/admision/pacientes`), Morbilidad EPI-12 (`/admision/morbilidad`) |
| **`medico`** | `/medico/dashboard` | Azul Navy + Azul Clínico (`#2563EB`) | Estación de Guardia, Historias F-051 (`/medico/historias`), Notas de Evolución (`/medico/notas`), Récipes F-001 (`/medico/recetas`), Teleasistencia & MediBot IA (`/medico/teleconsulta`) |
| **`paciente`** | `/paciente/dashboard` | Verde Esmeralda (`#022c22`) | Carnet QR & Ficha Vital (`/paciente/dashboard`), Mis Récipes (`/paciente/recetas`), Historial (`/paciente/historial`), Teleconsulta (`/paciente/teleconsulta`), Consentimiento & Privacidad (`/paciente/privacidad`) |
| **`admin`** | `/admin/dashboard` | Azul Navy + Violeta (`#7C3AED`) | Panel Administrativo, Gestión de Usuarios (`/admin/usuarios`), Auditoría Inmutable & Verificador SHA-256 (`/admin/auditoria`) |

---

## 3. Guía de Implementación y Despliegue Técnico (Personal TI)

Esta sección está dirigida al equipo de tecnología o responsables de la puesta en marcha en el servidor del centro de salud.

### 3.1 Requisitos de Hardware y Software

**Servidor / Equipo Host:**
- **Sistema Operativo:** Windows 10/11 o Linux (Ubuntu Server 22.04+ recomendado para producción).
- **Motor de Base de Datos:** PostgreSQL 16 (puerto por defecto `5432`).
- **Backend Runtime:** Python 3.11 o superior.
- **Frontend Build / Node:** Node.js 18+ y npm.

**Estaciones Cliente (Consultorios, Admisión, Dirección y Pacientes):**
- **Navegador recomendado:** Google Chrome, Brave o Microsoft Edge actualizados.
  > **Nota Técnica Importante:** La función de transcripción por voz en tiempo real de **MediBot IA** utiliza la *Web Speech API*, soportada nativamente en navegadores basados en Chromium (Chrome, Brave, Edge). Firefox no incluye soporte nativo por defecto para transcripción continua sin configuración adicional.
- **Periféricos en Teleconsulta:** Cámara web y micrófono habilitados.
- **Protocolo de Red (Crucial para Implementación en Red Local):** Los navegadores modernos bloquean el acceso a cámara y micrófono si el sistema se abre desde una IP de red mediante `http://` inseguro (solo permiten cámara/micrófono sin HTTPS en `http://localhost`). Para uso desde múltiples consultorios en red local o internet, el servidor proxy inverso (Nginx / Caddy / IIS) **debe servir el portal bajo HTTPS**.

### 3.2 Instalación Paso a Paso

#### Paso 1: Crear y Poblar la Base de Datos PostgreSQL 16
1. Cree la base de datos institucional en PostgreSQL:
   ```sql
   CREATE DATABASE hospital_baquero;
   ```
   *(Asegúrese de que el nombre coincida con la variable `DB_NAME` definida en su archivo `.env`).*

2. Ejecute los scripts DDL en el siguiente orden estricto desde la carpeta `sistema/`:
   ```powershell
   psql -U postgres -d hospital_baquero -f database/01_schema.sql
   psql -U postgres -d hospital_baquero -f database/02_seed_data.sql
   psql -U postgres -d hospital_baquero -f database/03_security_schema.sql
   psql -U postgres -d hospital_baquero -f database/04_paciente_seguridad.sql
   psql -U postgres -d hospital_baquero -f database/05_m1_pacientes_backend.sql
   psql -U postgres -d hospital_baquero -f database/06_morbilidad_actividades.sql
   psql -U postgres -d hospital_baquero -f backend/database/07_m5_recetas_medicas.sql
   psql -U postgres -d hospital_baquero -f database/08_m6_teleconsultas.sql
   ```
   > **Nota:** `database/02_seed_data.sql` inserta cuentas de prueba iniciales (`Test1234!`). En un entorno hospitalario real en producción, cree sus cuentas administrativas reales y omita o cambie inmediatamente las claves de prueba.

#### Paso 2: Configurar Variables de Entorno (`.env`)
Copie `sistema/.env.example` hacia `sistema/backend/.env` y complete los valores reales:
```ini
DB_HOST=localhost
DB_PORT=5432
DB_NAME=hospital_baquero
DB_USER=postgres
DB_PASSWORD=SU_CLAVE_SEGURA_POSTGRES

APP_HOST=0.0.0.0
APP_PORT=8000
APP_ENV=production
APP_DEBUG=false

SECRET_KEY=GENERAR_CLAVE_HEX_DE_64_CARACTERES
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=480
```
Para generar una clave criptográfica segura para `SECRET_KEY`, ejecute:
```powershell
python -c "import secrets; print(secrets.token_hex(32))"
```

#### Paso 3: Iniciar el Backend (FastAPI + Uvicorn)
```powershell
cd sistema\backend
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000
```
- **Verificación:** Al abrir `http://localhost:8000/docs` debe visualizarse la documentación interactiva OpenAPI (Swagger) del sistema.

#### Paso 4: Iniciar o Compilar el Frontend (`frontend/portal`)
Para desarrollo o pruebas en sitio:
```powershell
cd sistema\frontend\portal
npm install
npx vite --port 5174 --host 0.0.0.0
```
Para generar los archivos optimizados de producción (`dist/`):
```powershell
cd sistema\frontend\portal
npm run build
```
- **URL Local de Acceso:** `http://localhost:5174`

### 3.3 Lista de Verificación Obligatoria Antes de Pasar a Producción
Antes de abrir el sistema a pacientes y personal real, el equipo de TI debe confirmar:
1. [ ] Se cambió la contraseña de todos los usuarios semilla (`02_seed_data.sql`) o se eliminaron las cuentas de demostración.
2. [ ] `SECRET_KEY` es única, aleatoria y de al menos 64 caracteres.
3. [ ] `APP_DEBUG=false` en `backend/.env`.
4. [ ] El firewall restringe el acceso externo directo al puerto `5432` (PostgreSQL).
5. [ ] El acceso desde la red del hospital cuenta con certificado **HTTPS** para habilitar WebRTC (cámara/micrófono) en todas las estaciones.
6. [ ] Se configuró respaldo automático diario (`pg_dump`) de la base de datos `hospital_baquero`.

---

## 4. Acceso al Sistema, Seguridad y Recuperación de Cuenta (M0)

### 4.1 Inicio de Sesión (`/login`)
1. Ingrese a la dirección del portal (ej. `http://localhost:5174/login`).
2. En el campo **Cédula de Identidad**, escriba únicamente los dígitos numéricos de su cédula (sin puntos ni prefijos como `V-`).
3. Ingrese su **Contraseña** (puede usar el icono del ojo para verificar los caracteres escritos).
4. Presione **Ingresar al Sistema**.
5. El sistema detectará automáticamente su rol y lo llevará a su estación de trabajo asignada.

### 4.2 Políticas de Seguridad Activa
- **Duración de Sesión:** Cada sesión clínica tiene una vigencia estándar de **8 horas** (`480 minutos`), equivalente a un turno hospitalario regular.
- **Protección contra Fuerza Bruta:** Si se registran **5 intentos fallidos de contraseña** dentro de una ventana de **15 minutos**, la cuenta se bloqueará automáticamente durante **30 minutos** (respuesta HTTP `429`). Todo intento fallido queda registrado con la dirección IP en `intentos_login` y `auditoria_accesos`.
- **Cierre de Sesión Real:** Al pulsar **Cerrar Sesión**, el backend revoca el identificador único del token (`token_jti`) en la tabla `sesiones_activas`, invalidando la sesión de forma inmediata.

### 4.3 Primer Acceso (Activación Obligatoria / Onboarding)
Cuando un paciente o trabajador recibe una cuenta recién creada o reseteada por Administración (`debe_cambiar_pass = true`), al iniciar sesión por primera vez aparecerá automáticamente la ventana **Activación Obligatoria · Primer Acceso**:
1. Cree una **Nueva Contraseña** segura: mínimo **8 caracteres**, incluyendo al menos **1 letra mayúscula** y **1 número**.
2. Confirme su teléfono y correo electrónico de contacto.
3. Seleccione una **Pregunta de Seguridad** y escriba su **Respuesta Secreta** (mínimo 3 caracteres).
4. Al guardar, su cuenta quedará activada permanentemente.

### 4.4 Recuperación Autónoma de Contraseña ("¿Olvidó su contraseña?")
Si olvidó su clave, puede restablecerla sin acudir a soporte técnico:
1. En la pantalla de login, haga clic en **¿Olvidó su contraseña?**.
2. **Paso 1:** Ingrese su **Cédula de Identidad** y su **Fecha de Nacimiento** exacta.
3. **Paso 2:** El sistema le mostrará la pregunta secreta que configuró en su primer acceso. Escriba su respuesta y defina su nueva contraseña (mínimo 8 caracteres, 1 mayúscula y 1 número).
4. **Paso 3:** Confirmado el cambio, podrá ingresar de inmediato con su nueva clave.

---

## 5. Manual Operativo: Personal de Admisión y Triaje

El espacio de Admisión se distingue por su acento **Ámbar Institucional** en el menú lateral izquierdo.

### 5.1 Panel de Admisión (`/admision/dashboard`)
- Visualiza el **Censo en Vivo de Emergencias** ordenado bajo el protocolo **Triaje Manchester**:
  - **Nivel I (Rojo):** Reanimación / Paro.
  - **Nivel II (Naranja):** Emergencia Calificada (máx. 10 min).
  - **Nivel III (Amarillo):** Urgencia Menor (máx. 60 min).
  - **Nivel IV (Verde):** Consulta General (máx. 120 min).
  - **Nivel V (Azul):** No Urgente.
- Muestra signos vitales iniciales (T.A., SpO₂, FC, Temperatura), tiempo de espera transcurrido frente al tiempo máximo reglamentario (SLA) y médico asignado.
- Permite abrir el expediente rápido de emergencia (**Formato 051**) cuando el caso lo amerite.

### 5.2 Admisión de Pacientes y Formato 052 (`/admision/pacientes`)
1. **Buscar Paciente:** Escriba el número de cédula, nombre o número de historia en la barra superior de búsqueda y filtre por **Servicio Hospitalario** o **Nivel de Triaje**.
2. **Si el Paciente Ya Existe:**
   - Haga clic en el paciente para abrir su **Perfil de Expediente** o consultar su **Formato 052** histórico (en modo lectura inmutable).
   - Desde el selector de documentos puede anexar un nuevo **Formato 051**, **Nota de Evolución** o **Formato 001** según corresponda.
3. **Si el Paciente NO Existe (Nuevo Ingreso):**
   - El sistema mostrará una alerta indicando que la cédula no figura en los registros y habilitará el botón para **Abrir Nuevo Formato 052 (P-1)**.
   - Complete los datos del **Anverso** (identificación, dirección, teléfono, servicio de destino, médico tratante, motivo de consulta) y el **Dorso** según la planilla oficial MPPS.
   - Al guardar, se asigna número de historia y el paciente queda disponible en la cola del hospital.

### 5.3 Morbilidad Diaria y Exportación EPI-12 (`/admision/morbilidad`)
1. **Consulta por Día:** Seleccione la fecha y el servicio médico en la pestaña **Por Día** para visualizar el consolidado de atenciones registradas y distribución diagnóstica.
2. **Consulta por Cédula:** Cambie a la pestaña **Por Cédula** para revisar todas las atenciones ambulatorias o de emergencia de un ciudadano específico.
3. **Registrar Nueva Atención:** Presione el botón **Nueva Atención**, ingrese la cédula del paciente, servicio, tipo de atención, motivo, código **CIE-10**, descripción diagnóstica, conducta terapéutica y destino de egreso.
4. **Exportar Planilla Oficial EPI-12:** Haga clic en **Exportar CSV**. El sistema descargará el archivo con membrete del *Instituto Municipal de Salud Ana Francisca Pérez de León* y codificación **UTF-8 BOM** para que tildes y eñes se visualicen correctamente al abrirlo en Microsoft Excel.

---

## 6. Manual Operativo: Médico de Guardia y Especialista

El espacio Médico se distingue por su acento **Azul Clínico (`#2563EB`)**.

### 6.1 Estación de Guardia (`/medico/dashboard`)
Presenta la lista de pacientes activos asignados o en espera de atención, con indicadores de signos vitales en fila, alergias destacadas (ej. *Alergia PNC*) y accesos directos a los módulos clínicos.

### 6.2 Historias Médicas (`/medico/historias`) y Notas de Evolución (`/medico/notas`)
- **Historias Médicas (M2):** Permite buscar y consultar el historial clínico unificado del paciente (expedientes F-052 y **Historias de Emergencia F-051** con vigencia de 48 horas). Los documentos ya emitidos se muestran en modo de solo lectura para garantizar su inmutabilidad médico-legal.
- **Notas de Evolución (M2):** Permite registrar evoluciones médicas foliadas (`EVOL-YYYY-NNNNN`) estructuradas con motivo, subjetivo, objetivo (signos vitales), diagnóstico actualizado y conducta/plan.

### 6.3 Récipes Médicos Oficiales Formato 001 (`/medico/recetas`)
1. Haga clic en **Emitir Nuevo Récipe**.
2. Seleccione al paciente de la lista (buscando por nombre, cédula o historia clínica).
3. En la réplica digital del **Formato Oficial MPPS 001**:
   - Verifique los datos del paciente y del médico tratante (nombre y matrícula MPPS).
   - Redacte la prescripción (**Rp/**) con el nombre del fármaco, concentración, presentación y cantidad.
   - Redacte las **Indicaciones** (vía de administración, dosis, frecuencia y duración).
4. Al guardar, el sistema realiza automáticamente tres acciones:
   - Genera un **Folio Correlativo Institucional** único (ej. `REC-2026-000001`).
   - Calcula el **Hash Criptográfico SHA-256** que sella el contenido del récipe.
   - Lo sincroniza instantáneamente con la **Billetera Digital del Paciente** (`/paciente/recetas`) y habilita la vista de **Impresión Física**.

### 6.4 Consola de Teleasistencia Médica y Copiloto MediBot IA (`/medico/teleconsulta`)
Esta es la estación de atención remota (Módulo M6):

1. **Seleccionar Paciente:** En la columna izquierda (**Cola de Pacientes**), alterne entre citas **Activas** o **Completadas** y seleccione al paciente a evaluar. Verá su T.A. reportada, frecuencia cardíaca, SpO₂, temperatura y antecedentes.
2. **Canal de Chat Clínico Auditado:** En el panel central puede intercambiar mensajes escritos en tiempo real con el paciente. Cada mensaje queda auditado bajo normativa MPPS.
3. **Emitir Récipe Directo:** Desde la cabecera del paciente puede pulsar **Emitir Récipe F-001** sin abandonar la teleconsulta.
4. **Videollamada Clínica HD con MediBot IA (Opcional según criterio médico):**
   - Pulse el botón para iniciar la **Videollamada Clínica**.
   - Se abrirá la sala **WebRTC** en pantalla completa (asegúrese de aceptar los permisos de cámara y micrófono en su navegador).
   - En el panel derecho se encuentra **MediBot IA**:
     - Mientras el micrófono está encendido y el robot activo, **MediBot IA escucha la conversación en español (`es-VE`)** y muestra la **Transcripción en Tiempo Real**.
     - Puede activar o pausar el micrófono, la cámara o el asistente IA con los controles inferiores.
     - Al finalizar el diálogo clínico, haga clic en **Generar Resumen Clínico con IA**. MediBot IA analizará el texto transcrito, identificará síntomas y fármacos mencionados, y redactará automáticamente una **Nota Médica en formato SOAP**:
       - **S (Subjetivo):** Motivo y síntomas referidos por el paciente.
       - **O (Objetivo):** Signos y hallazgos evaluados.
       - **A (Análisis):** Impresión diagnóstica / evolución.
       - **P (Plan):** Tratamiento y seguimiento acordado.
     - Pulse **Copiar Texto** para llevar el resumen SOAP a la nota de evolución de cierre, o cuelgue la llamada con el botón rojo.
5. **Concluir Consulta:** Revise o ajuste la nota de evolución / resumen SOAP y presione **Concluir Consulta**. El sistema guardará el cierre en PostgreSQL (`citas_teleconsulta`), registrará la duración y asentará el evento en `auditoria_accesos`.

---

## 7. Manual Operativo: Paciente / Ciudadano (Billetera de Salud)

El Portal Ciudadano se distingue por su diseño en tono **Verde Esmeralda (`#022c22`)**.

### 7.1 Carnet QR & Ficha Vital (`/paciente/dashboard`)
- **Carnet Clínico de Emergencia:** Muestra su nombre, cédula, número de historia clínica, fecha de nacimiento, **Grupo Sanguíneo**, **Alertas Médicas / Alergias Críticas** y **Contacto de Resguardo**.
- **QR Vital de Urgencias (ISO/IEC 18004):** Permite que paramédicos o médicos de guardia escaneen su información vital crítica incluso sin conexión a internet.
- **Actualizar Datos:**
  - Use el botón **Editar Sangre / Alergias** para mantener actualizadas sus alergias y grupo sanguíneo.
  - Use **Imprimir Ficha** si desea llevar una copia física de respaldo.

### 7.2 Mis Récipes Digitales (`/paciente/recetas`)
- Muestra todos los **Récipes Oficiales (Formato 001)** emitidos a su nombre, con su número de folio, fecha de emisión, fármacos prescritos y médico tratante.
- Haga clic en cualquier récipe para abrir su formato oficial verificable e imprimirlo o presentarlo en farmacia.

### 7.3 Historial de Consultas (`/paciente/historial`)
- Presenta de forma cronológica sus episodios clínicos en el hospital (Admisiones **F-052**, Emergencias **F-051** y **Teleconsultas M6**), incluyendo fecha, médico tratante, diagnóstico y conducta indicada.

### 7.4 Teleconsulta Digital (`/paciente/teleconsulta`)
1. **Solicitar Nueva Cita:** Presione el botón **Solicitar Nueva Cita**, indique su motivo de consulta, especialidad requerida, fecha preferida y turno.
2. **Canal de Texto:** En la pestaña de mensajería puede enviar consultas o reportar su evolución escrita al médico.
3. **Unirse a Videollamada:** Cuando el médico inicie la videollamada clínica, aparecerá un banner azul destacado en la parte superior (**"Videollamada en Curso"**). Presione **Unirse a la Videollamada** para conectarse y autorizar su cámara/micrófono.

### 7.5 Consentimiento & Privacidad (`/paciente/privacidad`)
Permite al ciudadano ejercer su **Soberanía de Datos**, activando o restringiendo mediante interruptores interactivos:
- Acceso a historia clínica por médicos tratantes.
- Disponibilidad para sesiones de teleconsulta.
- Visibilidad del QR Vital en situaciones de emergencia pública.

---

## 8. Manual Operativo: Administrador del Sistema y Auditoría Forense

La Consola Administrativa se distingue por su acento **Violeta Gestión (`#7C3AED`)** y acceso exclusivo al personal autorizado con rol `admin`.

### 8.1 Panel Administrativo (`/admin/dashboard`)
- Resume la telemetría en tiempo real de **PostgreSQL 16**, sesiones activas, usuarios totales/activos y eventos recientes de auditoría.

### 8.2 Gestión de Usuarios (`/admin/usuarios`)
- Permite consultar el directorio del personal hospitalario (médicos, admisión, enfermería, administradores), filtrar por rol o estado (`activo`, `suspendido`).
- **Alta y Control:** Registro de nuevo personal y cambio de estado de cuentas.
- **Reseteo de Contraseña:** Si un trabajador queda bloqueado o pierde acceso total, el administrador puede restablecer su clave a la contraseña temporal estándar (`Test1234!`), activando automáticamente la bandera `debe_cambiar_pass = true` para obligar al usuario a configurar una clave propia y pregunta secreta al volver a entrar.

### 8.3 Auditoría Inmutable y Verificador Forense SHA-256 (`/admin/auditoria`)

#### A. Verificador Forense de Inmutabilidad Documental
Ubicado en la parte superior de `/admin/auditoria`, permite auditar matemáticamente si un documento (ej. un Récipe Médico Oficial Formato 001) es genuino o fue alterado:
1. Ingrese el **Folio Oficial del Documento** (ejemplo: `REC-2026-000001`).
2. *(Opcional)* Pegue en el segundo campo el **Hash SHA-256** de 64 caracteres que figura impreso en el documento físico o en el reporte del paciente.
3. Presione **Verificar**.
4. El backend consultará la base de datos y **recalculará el SHA-256 al vuelo** con la fórmula institucional original (`folio|cedula_paciente|medico_cedula|prescripcion_rp|fecha_emision|MPPS-DS7`), comparándolo contra el sello almacenado en PostgreSQL y contra el hash ingresado:
   - **Dictamen Verde (`DOCUMENTO AUTÉNTICO E INMUTABLE`):** El documento es 100% genuino y no ha sido alterado desde su firma médica.
   - **Dictamen Rojo (`ALERTA: POSIBLE ALTERACIÓN`):** Existe divergencia entre los datos impresos/aportados y el registro original inmutable.
5. Cada verificación ejecutada queda asentada automáticamente en `auditoria_accesos` bajo la acción `VERIFICACION_INTEGRIDAD`.

#### B. Log Inmutable de Auditoría (`auditoria_accesos`)
- Los registros de auditoría **no son editables ni eliminables por diseño**.
- Utilice la barra de filtros para investigar eventos por **Rango de Fechas**, **IP de Origen**, **Tipo de Acción** (`LOGIN_EXITOSO`, `LOGIN_FALLIDO`, `ACCESO_DENEGADO`, `RECETA_EMITIDA`, `VERIFICACION_INTEGRIDAD`, etc.) y **Rol de Usuario**.
- Haga clic en **Detalle** sobre cualquier fila para inspeccionar la traza completa del evento.

---

## 9. Solución de Problemas Frecuentes en Sitio (Troubleshooting)

| Síntoma / Situación | Causa Probable | Solución Operativa |
| :--- | :--- | :--- |
| **El botón de videollamada muestra "Permiso de cámara/micrófono denegado"** | El navegador bloqueó el acceso o el portal se está abriendo por IP sin `https://`. | 1. Haga clic en el candado junto a la barra de direcciones del navegador y autorice Cámara y Micrófono.<br>2. En red local (distinta a `localhost`), acceda mediante **HTTPS**. |
| **MediBot IA no transcribe lo que se habla por el micrófono** | Navegador no compatible con *Web Speech API* o micrófono silenciado en la llamada. | 1. Utilice **Google Chrome**, **Brave** o **Microsoft Edge**.<br>2. Verifique que el botón de micrófono esté activo (no tachado) y haya conexión a internet para el motor de reconocimiento de voz del navegador. |
| **Mensaje `"Cuenta bloqueada temporalmente"` al iniciar sesión** | Se superaron **5 intentos fallidos** de contraseña en menos de 15 minutos. | Espere **30 minutos** a que expire el bloqueo automático o utilice **¿Olvidó su contraseña?** si recuerda su respuesta secreta. |
| **El sistema redirige a `"Acceso Restringido"`** | Intentó abrir una URL correspondiente a otro rol (ej. cuenta de paciente entrando a `/medico/...`). | Presione **Volver a mi Estación** o cierre sesión para ingresar con las credenciales del rol correspondiente. |
| **Los caracteres especiales (ñ, tildes) se ven mal al abrir el CSV EPI-12** | Archivo CSV abierto con codificación incorrecta en versiones antiguas de Excel. | Utilice siempre el botón **Exportar CSV** del módulo M3 (genera UTF-8 con marca BOM) o importe el archivo en Excel seleccionando origen **UTF-8 (65001)**. |
| **El portal no carga datos o muestra error de red** | Servicio Backend (`uvicorn` en puerto `8000`) o PostgreSQL (`5432`) detenido. | El personal de TI debe verificar que PostgreSQL esté activo y reiniciar el servidor FastAPI (`uvicorn app.main:app --host 0.0.0.0 --port 8000`). |

---

*Documento oficial de implementación y operación — Instituto Municipal de Salud Ana Francisca Pérez de León · Distrito Sanitario N° 7 · USM 2026.*
