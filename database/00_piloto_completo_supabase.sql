-- TUDOC - Script SQL consolidado para Supabase (01 al 09)

-- === 01_schema.sql ===
-- ============================================================
--  01_schema.sql — Esquema Base del Sistema Hospital Baquero
--  Autor:    Acosta, Jeremy | Araujo, Eli
--  Tutor:    Prof. Hildren Morales
--  Versión:  1.0.0 — Fase 0: Cimientos
--  Norma:    Formatos clínicos oficiales Hospital Dr. Ricardo
--            Baquero González, Petare, Caracas
-- ============================================================

-- ── Extensiones ──────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "pgcrypto";  -- Para hashing de contraseñas
CREATE EXTENSION IF NOT EXISTS "uuid-ossp"; -- Para UUIDs únicos globales

-- ============================================================
--  TABLA: roles
--  Define los perfiles de acceso del sistema
-- ============================================================
CREATE TABLE IF NOT EXISTS roles (
    id          SERIAL          PRIMARY KEY,
    nombre      VARCHAR(50)     NOT NULL UNIQUE,
    descripcion TEXT,
    creado_en   TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    activo      BOOLEAN         NOT NULL DEFAULT TRUE
);

-- Roles iniciales del sistema hospitalario
INSERT INTO roles (nombre, descripcion) VALUES
    ('admin',       'Administrador del sistema con acceso total'),
    ('medico',      'Médico tratante — registra y firma historias clínicas'),
    ('admision',    'Personal de admisión — apertura de expedientes y búsqueda'),
    ('paciente',    'Paciente ciudadano — consulta propia historia y récipes')
ON CONFLICT (nombre) DO NOTHING;

-- ============================================================
--  TABLA: usuarios
--  Personal del hospital y pacientes con acceso al sistema
-- ============================================================
CREATE TABLE IF NOT EXISTS usuarios (
    id              UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    cedula          VARCHAR(15)     NOT NULL UNIQUE,
    nombre          VARCHAR(100)    NOT NULL,
    apellido        VARCHAR(100)    NOT NULL,
    email           VARCHAR(150)    UNIQUE,
    telefono        VARCHAR(20),
    password_hash   TEXT            NOT NULL,
    rol_id          INTEGER         NOT NULL REFERENCES roles(id),
    activo          BOOLEAN         NOT NULL DEFAULT TRUE,
    ultimo_acceso   TIMESTAMPTZ,
    creado_en       TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    actualizado_en  TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

-- Índices para búsqueda rápida por cédula y email
CREATE INDEX IF NOT EXISTS idx_usuarios_cedula ON usuarios (cedula);
CREATE INDEX IF NOT EXISTS idx_usuarios_email  ON usuarios (email);
CREATE INDEX IF NOT EXISTS idx_usuarios_rol    ON usuarios (rol_id);

-- ============================================================
--  TABLA: pacientes
--  Expediente digital según Formato Oficial 052 del Hospital
--  Instituto Municipal de Salud "Ana Francisca Pérez de León" — Datos de Identificación
-- ============================================================
CREATE TABLE IF NOT EXISTS pacientes (
    id                  UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    numero_historia     VARCHAR(20)     NOT NULL UNIQUE,    -- N° Historia Clínica oficial
    cedula              VARCHAR(15)     NOT NULL UNIQUE,
    nombre              VARCHAR(100)    NOT NULL,
    apellido            VARCHAR(100)    NOT NULL,
    fecha_nacimiento    DATE            NOT NULL,
    sexo                CHAR(1)         NOT NULL CHECK (sexo IN ('M', 'F')),
    estado_civil        VARCHAR(20)     CHECK (estado_civil IN (
                            'soltero', 'soltera', 'casado', 'casada', 
                            'divorciado', 'divorciada', 'viudo', 'viuda', 'union_libre'
                        )),
    -- Contacto y domicilio (Formato 052)
    direccion           TEXT,
    municipio           VARCHAR(100),
    estado_residencia   VARCHAR(100),
    telefono_principal  VARCHAR(20),
    telefono_emergencia VARCHAR(20),
    nombre_contacto_emergencia VARCHAR(150),
    -- Datos de salud básicos
    tipo_sangre         VARCHAR(5)      CHECK (tipo_sangre IN (
                            'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'
                        )),
    alergias_conocidas  TEXT,
    -- Control de registro
    usuario_id          UUID            REFERENCES usuarios(id),  -- Quién abrió el expediente
    creado_en           TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    actualizado_en      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    activo              BOOLEAN         NOT NULL DEFAULT TRUE
);

-- Índices críticos para búsqueda clínica en Admisión (M1)
CREATE INDEX IF NOT EXISTS idx_pacientes_cedula          ON pacientes (cedula);
CREATE INDEX IF NOT EXISTS idx_pacientes_numero_historia ON pacientes (numero_historia);
CREATE INDEX IF NOT EXISTS idx_pacientes_apellido        ON pacientes (apellido);

-- ============================================================
--  FUNCIÓN: actualizar_timestamp
--  Mantiene "actualizado_en" sincronizado automáticamente
-- ============================================================
CREATE OR REPLACE FUNCTION actualizar_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.actualizado_en = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Disparadores para actualización automática
DROP TRIGGER IF EXISTS trg_usuarios_actualizado ON usuarios;
CREATE TRIGGER trg_usuarios_actualizado
    BEFORE UPDATE ON usuarios
    FOR EACH ROW EXECUTE FUNCTION actualizar_timestamp();

DROP TRIGGER IF EXISTS trg_pacientes_actualizado ON pacientes;
CREATE TRIGGER trg_pacientes_actualizado
    BEFORE UPDATE ON pacientes
    FOR EACH ROW EXECUTE FUNCTION actualizar_timestamp();

-- ============================================================
--  RESUMEN DE TABLAS CREADAS (Fase 0)
-- ============================================================
-- ✅ roles           — 4 perfiles: admin, medico, admision, paciente
-- ✅ usuarios        — Personal y acceso al sistema (Auth JWT)
-- ✅ pacientes       — Expediente base según Formato 052 Baquero González
-- ── Próxima Fase: historia_emergencia, historia_adulto, recipes, morbilidad


-- === 02_seed_data.sql ===
-- ============================================================
--  02_seed_data.sql — Datos de Prueba (Seeds)
--  SOLO para ambiente de DESARROLLO. NO ejecutar en producción.
--  Genera 1 admin, 2 médicos, 1 personal de admisión y
--  3 pacientes ficticios para verificar el sistema desde día 1.
-- ============================================================

-- NOTA: Las contraseñas están hasheadas con bcrypt.
-- Contraseña real de todos los usuarios de prueba: "Test1234!"
-- Recuerda cambiarlas antes de cualquier piloto hospitalario.

-- ── Usuarios del Hospital (Personal) ─────────────────────────
INSERT INTO usuarios (cedula, nombre, apellido, email, telefono, password_hash, rol_id)
VALUES
    -- Admin del sistema
    ('12345678',
     'Carlos', 'Medina',
     'admin@hospitalbaquero.gob.ve',
     '0412-1234567',
     '$2b$12$/fMuCO3VMYdzlxSZCGsvIehqa8pAzavyrnOCnxs2eY87yQfAd5z5W',
     (SELECT id FROM roles WHERE nombre = 'admin')),

    -- Médico 1 — Medicina General
    ('18765432',
     'Hildren', 'Morales',
     'hmorales@hospitalbaquero.gob.ve',
     '0414-9876543',
     '$2b$12$/fMuCO3VMYdzlxSZCGsvIehqa8pAzavyrnOCnxs2eY87yQfAd5z5W',
     (SELECT id FROM roles WHERE nombre = 'medico')),

    -- Médico 2 — Pediatría
    ('20111222',
     'Ana', 'Rodríguez',
     'arodriguez@hospitalbaquero.gob.ve',
     '0416-5551234',
     '$2b$12$/fMuCO3VMYdzlxSZCGsvIehqa8pAzavyrnOCnxs2eY87yQfAd5z5W',
     (SELECT id FROM roles WHERE nombre = 'medico')),

    -- Personal de Admisión
    ('25333444',
     'María', 'González',
     'mgonzalez@hospitalbaquero.gob.ve',
     '0424-7778888',
     '$2b$12$/fMuCO3VMYdzlxSZCGsvIehqa8pAzavyrnOCnxs2eY87yQfAd5z5W',
     (SELECT id FROM roles WHERE nombre = 'admision'))

ON CONFLICT (cedula) DO NOTHING;

-- ── Pacientes Ficticios de Prueba ─────────────────────────────
INSERT INTO pacientes (
    numero_historia, cedula, nombre, apellido,
    fecha_nacimiento, sexo, estado_civil,
    direccion, municipio, estado_residencia,
    telefono_principal, telefono_emergencia,
    nombre_contacto_emergencia,
    tipo_sangre, alergias_conocidas,
    usuario_id
)
VALUES
    -- Paciente 1 — Adulto masculino
    ('HBG-2024-00001',
     '30047210', 'Jeremy', 'Acosta',
     '2000-05-15', 'M', 'soltero',
     'Barrio 24 de Marzo, Calle 5, Casa 12', 'Sucre', 'Miranda',
     '0412-3334455', '0412-9998877', 'Laura Acosta',
     'O+', 'Penicilina',
     (SELECT id FROM usuarios WHERE cedula = '12345678')),

    -- Paciente 2 — Adulta femenina
    ('HBG-2024-00002',
     '29921654', 'Eli', 'Araujo',
     '2001-03-22', 'F', 'soltera',
     'Urb. La Dolorita, Bloque 8, Apto 4-B', 'Sucre', 'Miranda',
     '0414-6667788', '0414-1112233', 'Rosa Araujo',
     'A+', 'Ninguna conocida',
     (SELECT id FROM usuarios WHERE cedula = '12345678')),

    -- Paciente 3 — Adulto mayor
    ('HBG-2024-00003',
     '5100200', 'Roberto', 'Pérez',
     '1955-11-08', 'M', 'casado',
     'Petare Norte, Calle Real, Casa 88', 'Sucre', 'Miranda',
     '0416-4445566', '0416-7778899', 'Carmen Pérez',
     'B+', 'Aspirina, Ibuprofeno',
     (SELECT id FROM usuarios WHERE cedula = '12345678'))

ON CONFLICT (cedula) DO NOTHING;

-- ── Verificación rápida post-inserción ───────────────────────
-- SELECT u.nombre, u.apellido, r.nombre AS rol FROM usuarios u JOIN roles r ON u.rol_id = r.id;
-- SELECT numero_historia, cedula, nombre, apellido, tipo_sangre FROM pacientes;


-- === 03_security_schema.sql ===
-- ============================================================
--  03_security_schema.sql — Seguridad del Sistema Hospitalario
--  Autor:    Acosta, Jeremy | Araujo, Eli
--  Tutor:    Prof. Hildren Morales
--  Versión:  1.0.0 — Fase 0: Cimientos de Seguridad
--
--  IMPORTANTE: Los datos clínicos de pacientes son información
--  sensible de salud. Este módulo garantiza:
--  ① Autenticación robusta con JWT + bloqueo por intentos
--  ② Autorización RBAC granular por rol hospitalario
--  ③ Auditoría inmutable de todos los accesos a historias
--  ④ Protección de datos del paciente (soberanía del dato)
-- ============================================================


-- ============================================================
--  TABLA: permisos
--  Define cada acción granular que puede realizarse en el sistema
-- ============================================================
CREATE TABLE IF NOT EXISTS permisos (
    id          SERIAL      PRIMARY KEY,
    codigo      VARCHAR(80) NOT NULL UNIQUE,  -- Ej: "paciente:leer", "historia:crear"
    descripcion TEXT,
    modulo      VARCHAR(50) NOT NULL          -- Ej: "admision", "historia", "recetas"
);

-- Permisos nucleares del sistema hospitalario
INSERT INTO permisos (codigo, descripcion, modulo) VALUES
    -- Módulo: Pacientes
    ('paciente:leer',           'Buscar y consultar datos básicos de un paciente',          'admision'),
    ('paciente:crear',          'Abrir un nuevo expediente (apertura de historia)',          'admision'),
    ('paciente:editar',         'Modificar datos demográficos del paciente',                'admision'),
    ('paciente:inactivar',      'Marcar un expediente como inactivo',                       'admision'),
    -- Módulo: Historias Clínicas
    ('historia:leer',           'Ver el contenido completo de una historia clínica',        'historia'),
    ('historia:crear',          'Registrar una nueva entrada clínica (consulta/emergencia)','historia'),
    ('historia:editar',         'Corregir una entrada clínica existente (con trazabilidad)','historia'),
    -- Módulo: Récipes
    ('receta:emitir',           'Emitir un récipe médico oficial con código QR',            'recetas'),
    ('receta:leer_propia',      'Ver récipes propios (solo paciente)',                      'recetas'),
    -- Módulo: Morbilidad
    ('morbilidad:generar',      'Generar la planilla de morbilidad diaria al cierre',       'morbilidad'),
    ('morbilidad:leer',         'Consultar reportes de morbilidad',                         'morbilidad'),
    -- Módulo: Usuarios (Solo Admin)
    ('usuario:crear',           'Crear cuentas de personal hospitalario',                   'admin'),
    ('usuario:editar',          'Modificar datos y roles del personal',                     'admin'),
    ('usuario:inactivar',       'Deshabilitar acceso a un usuario del sistema',             'admin'),
    ('usuario:leer_todos',      'Ver el listado completo de usuarios del sistema',          'admin'),
    -- Módulo: Teleasistencia
    ('teleconsulta:iniciar',    'Iniciar o programar una videoconsulta',                    'teleasistencia'),
    ('teleconsulta:unirse',     'Unirse a una videoconsulta en curso',                      'teleasistencia'),
    -- Módulo: Auditoría
    ('auditoria:leer',          'Consultar el log de auditoría del sistema',                'admin')
ON CONFLICT (codigo) DO NOTHING;

-- ============================================================
--  TABLA: rol_permisos
--  Relaciona cada rol con los permisos que tiene asignados (RBAC)
-- ============================================================
CREATE TABLE IF NOT EXISTS rol_permisos (
    rol_id      INTEGER     NOT NULL REFERENCES roles(id)    ON DELETE CASCADE,
    permiso_id  INTEGER     NOT NULL REFERENCES permisos(id) ON DELETE CASCADE,
    PRIMARY KEY (rol_id, permiso_id)
);

-- ── Asignación de permisos por rol ──────────────────────────

-- ADMIN: acceso total
INSERT INTO rol_permisos (rol_id, permiso_id)
SELECT r.id, p.id FROM roles r, permisos p
WHERE r.nombre = 'admin'
ON CONFLICT DO NOTHING;

-- MEDICO: historia + récipes + teleconsulta (NO administración de usuarios)
INSERT INTO rol_permisos (rol_id, permiso_id)
SELECT r.id, p.id FROM roles r
JOIN permisos p ON p.codigo IN (
    'paciente:leer',
    'historia:leer', 'historia:crear', 'historia:editar',
    'receta:emitir',
    'morbilidad:generar', 'morbilidad:leer',
    'teleconsulta:iniciar', 'teleconsulta:unirse'
)
WHERE r.nombre = 'medico'
ON CONFLICT DO NOTHING;

-- ADMISION: solo apertura y búsqueda de expedientes
INSERT INTO rol_permisos (rol_id, permiso_id)
SELECT r.id, p.id FROM roles r
JOIN permisos p ON p.codigo IN (
    'paciente:leer', 'paciente:crear', 'paciente:editar'
)
WHERE r.nombre = 'admision'
ON CONFLICT DO NOTHING;

-- PACIENTE: solo sus propios datos
INSERT INTO rol_permisos (rol_id, permiso_id)
SELECT r.id, p.id FROM roles r
JOIN permisos p ON p.codigo IN (
    'historia:leer',
    'receta:leer_propia',
    'teleconsulta:unirse'
)
WHERE r.nombre = 'paciente'
ON CONFLICT DO NOTHING;

-- ============================================================
--  TABLA: intentos_login
--  Control de intentos fallidos para bloqueo automático
--  Regla: 5 intentos fallidos = bloqueo temporal de 30 minutos
-- ============================================================
CREATE TABLE IF NOT EXISTS intentos_login (
    id              SERIAL      PRIMARY KEY,
    cedula          VARCHAR(15) NOT NULL,
    ip_origen       INET,                       -- Dirección IP del intento
    exitoso         BOOLEAN     NOT NULL DEFAULT FALSE,
    mensaje_fallo   VARCHAR(100),               -- Ej: "Contraseña incorrecta"
    intentado_en    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índice para consulta rápida de intentos recientes por cédula
CREATE INDEX IF NOT EXISTS idx_intentos_cedula_fecha
    ON intentos_login (cedula, intentado_en DESC);

-- ============================================================
--  TABLA: sesiones_activas
--  Registro de sesiones JWT emitidas (permite logout real)
--  Un JWT revocado aquí es rechazado aunque su firma sea válida
-- ============================================================
CREATE TABLE IF NOT EXISTS sesiones_activas (
    id              UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
    usuario_id      UUID        NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    token_jti       VARCHAR(36) NOT NULL UNIQUE,  -- JWT ID único del token
    ip_origen       INET,
    dispositivo     TEXT,                         -- User-Agent del navegador/app
    expira_en       TIMESTAMPTZ NOT NULL,
    revocado        BOOLEAN     NOT NULL DEFAULT FALSE,
    revocado_en     TIMESTAMPTZ,
    creado_en       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sesiones_usuario    ON sesiones_activas (usuario_id);
CREATE INDEX IF NOT EXISTS idx_sesiones_jti        ON sesiones_activas (token_jti);
CREATE INDEX IF NOT EXISTS idx_sesiones_activas    ON sesiones_activas (revocado, expira_en);

-- ============================================================
--  TABLA: auditoria_accesos
--  Registro INMUTABLE de todas las acciones sobre datos clínicos
--  Requisito ético y de compliance para sistemas de salud.
--  NUNCA se permiten UPDATE ni DELETE en esta tabla.
-- ============================================================
CREATE TABLE IF NOT EXISTS auditoria_accesos (
    id              UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
    -- ¿Quién realizó la acción?
    usuario_id      UUID        REFERENCES usuarios(id),
    usuario_cedula  VARCHAR(15),                  -- Copia desnormalizada (histórico)
    usuario_rol     VARCHAR(50),                  -- Rol al momento de la acción
    -- ¿Qué hizo?
    accion          VARCHAR(80) NOT NULL,          -- Ej: "historia:leer", "receta:emitir"
    descripcion     TEXT,                         -- Descripción legible de la acción
    -- ¿Sobre qué dato?
    entidad         VARCHAR(50),                  -- Ej: "paciente", "historia", "receta"
    entidad_id      TEXT,                         -- ID del registro afectado
    paciente_cedula VARCHAR(15),                  -- Cédula del paciente involucrado
    -- ¿Desde dónde?
    ip_origen       INET,
    modulo          VARCHAR(50),                  -- Módulo del sistema (M1-M7)
    -- ¿Cuándo y con qué resultado?
    exitoso         BOOLEAN     NOT NULL DEFAULT TRUE,
    detalle_error   TEXT,                         -- Solo si exitoso = FALSE
    registrado_en   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices para búsquedas de auditoría frecuentes
CREATE INDEX IF NOT EXISTS idx_auditoria_usuario     ON auditoria_accesos (usuario_id, registrado_en DESC);
CREATE INDEX IF NOT EXISTS idx_auditoria_paciente    ON auditoria_accesos (paciente_cedula, registrado_en DESC);
CREATE INDEX IF NOT EXISTS idx_auditoria_accion      ON auditoria_accesos (accion, registrado_en DESC);
CREATE INDEX IF NOT EXISTS idx_auditoria_fecha       ON auditoria_accesos (registrado_en DESC);

-- Regla de inmutabilidad: bloquear UPDATE y DELETE en auditoría
CREATE OR REPLACE RULE no_update_auditoria AS ON UPDATE TO auditoria_accesos DO INSTEAD NOTHING;
CREATE OR REPLACE RULE no_delete_auditoria AS ON DELETE TO auditoria_accesos DO INSTEAD NOTHING;

-- ============================================================
--  TABLA: bloqueos_cuenta
--  Registro de bloqueos temporales por intentos fallidos
-- ============================================================
CREATE TABLE IF NOT EXISTS bloqueos_cuenta (
    id              SERIAL      PRIMARY KEY,
    cedula          VARCHAR(15) NOT NULL,
    bloqueado_hasta TIMESTAMPTZ NOT NULL,
    motivo          TEXT,
    intentos        INTEGER     NOT NULL DEFAULT 5,
    creado_en       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bloqueos_cedula ON bloqueos_cuenta (cedula, bloqueado_hasta);

-- ============================================================
--  TABLA: politica_privacidad_paciente
--  El paciente controla el nivel de acceso a su propia historia
--  (Principio de Soberanía del Dato — Ley de Infogobierno 2013)
-- ============================================================
CREATE TABLE IF NOT EXISTS politica_privacidad_paciente (
    id                      UUID    PRIMARY KEY DEFAULT uuid_generate_v4(),
    paciente_id             UUID    NOT NULL UNIQUE REFERENCES pacientes(id),
    -- Consentimientos granulares
    permite_ver_historia    BOOLEAN NOT NULL DEFAULT TRUE,   -- Médicos pueden ver su historia
    permite_teleconsulta    BOOLEAN NOT NULL DEFAULT TRUE,   -- Acepta videoconsultas
    permite_compartir_qr    BOOLEAN NOT NULL DEFAULT TRUE,   -- QR de emergencia visible
    -- Control de datos
    acepto_terminos         BOOLEAN NOT NULL DEFAULT FALSE,
    fecha_aceptacion        TIMESTAMPTZ,
    ip_aceptacion           INET,
    actualizado_en          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
--  FUNCIÓN: registrar_auditoria()
--  Función de ayuda para insertar registros de auditoría
--  desde los triggers del backend de forma estandarizada
-- ============================================================
CREATE OR REPLACE FUNCTION registrar_auditoria(
    p_usuario_id        UUID,
    p_usuario_cedula    VARCHAR,
    p_usuario_rol       VARCHAR,
    p_accion            VARCHAR,
    p_descripcion       TEXT,
    p_entidad           VARCHAR,
    p_entidad_id        TEXT,
    p_paciente_cedula   VARCHAR,
    p_ip_origen         INET,
    p_modulo            VARCHAR,
    p_exitoso           BOOLEAN DEFAULT TRUE,
    p_detalle_error     TEXT DEFAULT NULL
)
RETURNS VOID AS $$
BEGIN
    INSERT INTO auditoria_accesos (
        usuario_id, usuario_cedula, usuario_rol,
        accion, descripcion,
        entidad, entidad_id, paciente_cedula,
        ip_origen, modulo,
        exitoso, detalle_error
    ) VALUES (
        p_usuario_id, p_usuario_cedula, p_usuario_rol,
        p_accion, p_descripcion,
        p_entidad, p_entidad_id, p_paciente_cedula,
        p_ip_origen, p_modulo,
        p_exitoso, p_detalle_error
    );
END;
$$ LANGUAGE plpgsql;

-- ============================================================
--  VISTAS DE CONSULTA RÁPIDA PARA EL ADMIN
-- ============================================================

-- Vista: Sesiones activas actuales (no expiradas, no revocadas)
CREATE OR REPLACE VIEW v_sesiones_activas AS
SELECT
    s.id,
    u.cedula,
    u.nombre || ' ' || u.apellido AS usuario,
    r.nombre AS rol,
    s.ip_origen,
    s.dispositivo,
    s.creado_en AS inicio_sesion,
    s.expira_en
FROM sesiones_activas s
JOIN usuarios u  ON s.usuario_id = u.id
JOIN roles    r  ON u.rol_id     = r.id
WHERE s.revocado = FALSE
  AND s.expira_en > NOW();

-- Vista: Últimos 100 accesos a historias clínicas (para el Admin)
CREATE OR REPLACE VIEW v_auditoria_reciente AS
SELECT
    a.registrado_en,
    a.usuario_cedula,
    a.usuario_rol,
    a.accion,
    a.descripcion,
    a.paciente_cedula,
    a.ip_origen,
    a.exitoso
FROM auditoria_accesos a
ORDER BY a.registrado_en DESC
LIMIT 100;

-- ============================================================
--  RESUMEN DE SEGURIDAD IMPLEMENTADA (Fase 0 — Seguridad)
-- ============================================================
-- ✅ permisos            — 17 permisos granulares por módulo clínico
-- ✅ rol_permisos         — Matriz RBAC: 4 roles × permisos asignados
-- ✅ intentos_login       — Control de intentos fallidos (anti-fuerza-bruta)
-- ✅ sesiones_activas     — Blacklist JWT para logout real
-- ✅ auditoria_accesos    — Registro inmutable (UPDATE/DELETE bloqueados)
-- ✅ bloqueos_cuenta      — Bloqueo temporal tras 5 intentos fallidos
-- ✅ politica_privacidad  — Soberanía del dato del paciente (Infogobierno 2013)
-- ✅ v_sesiones_activas   — Vista para monitoreo del Admin
-- ✅ v_auditoria_reciente — Vista para revisión de accesos clínicos


-- === 04_paciente_seguridad.sql ===
-- ============================================================
--  04_paciente_seguridad.sql
--  Seguridad, Onboarding y Recuperación Híbrida de Pacientes
--  Instituto Municipal de Salud "Ana Francisca Pérez de León"
--  © 2026 · Jeremy Acosta & Eli Araujo · USM · MPPS DS-7
-- ============================================================

-- 1. Agregar columnas de control a la tabla usuarios
ALTER TABLE usuarios 
ADD COLUMN IF NOT EXISTS debe_cambiar_pass BOOLEAN NOT NULL DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS pregunta_seguridad VARCHAR(200),
ADD COLUMN IF NOT EXISTS respuesta_seguridad_hash TEXT,
ADD COLUMN IF NOT EXISTS telefono_verificado BOOLEAN NOT NULL DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS email_verificado BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Asegurar que los pacientes de prueba tengan debe_cambiar_pass = FALSE inicialmente
UPDATE usuarios 
SET debe_cambiar_pass = FALSE 
WHERE rol_id = (SELECT id FROM roles WHERE nombre = 'paciente');

-- 3. Crear índice para optimizar búsquedas por pregunta de seguridad si aplica
COMMENT ON COLUMN usuarios.debe_cambiar_pass IS 'Indica si el usuario tiene una clave provisional generada en admisión y debe completar el onboarding';
COMMENT ON COLUMN usuarios.pregunta_seguridad IS 'Pregunta secreta elegida por el paciente durante el onboarding';
COMMENT ON COLUMN usuarios.respuesta_seguridad_hash IS 'Hash Bcrypt de la respuesta de seguridad para recuperación de clave';


-- === 05_m1_pacientes_backend.sql ===
-- ============================================================
--  05_m1_pacientes_backend.sql — Módulo M1: Admisión y Expedientes
--  Agrega la secuencia correlativa de Número de Historia Clínica
--  y la tabla de historias de emergencia 051 (48h)
--  Instituto Municipal de Salud "Ana Francisca Pérez de León"
--  © 2026 · Jeremy Acosta & Eli Araujo · USM · MPPS DS-7
-- ============================================================

-- ── 1. Secuencia para Número de Historia Único HPL-YYYY-NNNNN ──
CREATE SEQUENCE IF NOT EXISTS historia_seq
    START WITH 1
    INCREMENT BY 1
    NO MAXVALUE
    CACHE 1;

-- ── 2. Tabla de Historias de Emergencia 051 (48 horas) ─────────
CREATE TABLE IF NOT EXISTS historias_emergencia_051 (
    id                  UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    paciente_id         UUID            NOT NULL REFERENCES pacientes(id),
    numero_historia     VARCHAR(20)     NOT NULL,               -- Referencia al expediente 052
    cedula_paciente     VARCHAR(15)     NOT NULL,
    medico_id           UUID            NOT NULL REFERENCES usuarios(id),
    fecha_atencion      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    -- Signos vitales al ingreso
    ta_sistolica        SMALLINT,                               -- mmHg
    ta_diastolica       SMALLINT,                               -- mmHg
    spo2                SMALLINT,                               -- %
    frecuencia_cardiaca SMALLINT,                               -- lpm
    temperatura         NUMERIC(4,1),                           -- °C
    -- Datos clínicos
    motivo_consulta     TEXT            NOT NULL,
    examen_fisico       TEXT,
    diagnostico_cie10   VARCHAR(20),                            -- Código CIE-10
    diagnostico_desc    TEXT,
    tratamiento         TEXT,
    -- Control de hospitalización
    requiere_hospitalizacion BOOLEAN    NOT NULL DEFAULT FALSE,
    derivado_cirugia    BOOLEAN         NOT NULL DEFAULT FALSE,
    resolucion          VARCHAR(50)     DEFAULT 'En Atención'
                        CHECK (resolucion IN ('En Atención', 'Alta Médica', 'Hospitalizado', 'Referido', 'Fallecido')),
    -- Timestamps y auditoría
    creado_en           TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    actualizado_en      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    activo              BOOLEAN         NOT NULL DEFAULT TRUE
);

CREATE INDEX IF NOT EXISTS idx_he051_paciente   ON historias_emergencia_051 (paciente_id);
CREATE INDEX IF NOT EXISTS idx_he051_cedula     ON historias_emergencia_051 (cedula_paciente);
CREATE INDEX IF NOT EXISTS idx_he051_fecha      ON historias_emergencia_051 (fecha_atencion DESC);
CREATE INDEX IF NOT EXISTS idx_he051_medico     ON historias_emergencia_051 (medico_id);

DROP TRIGGER IF EXISTS trg_he051_actualizado ON historias_emergencia_051;
CREATE TRIGGER trg_he051_actualizado
    BEFORE UPDATE ON historias_emergencia_051
    FOR EACH ROW EXECUTE FUNCTION actualizar_timestamp();

COMMENT ON TABLE historias_emergencia_051 IS 'Historia clínica de emergencia (F-051). Validez 48 horas. Solo Médico de Guardia. Nivel Manchester I y II.';


-- === 06_morbilidad_actividades.sql ===
-- ============================================================
--  06_morbilidad_actividades.sql — Módulo M3: Registro de Morbilidad y Control Médico
--  Instituto Municipal de Salud "Ana Francisca Pérez de León"
--  © 2026 · Jeremy Acosta & Eli Araujo · USM · MPPS DS-7
-- ============================================================

CREATE TABLE IF NOT EXISTS actividades_morbilidad (
    id                      UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    paciente_id             UUID            NOT NULL REFERENCES pacientes(id),
    cedula_paciente         VARCHAR(15)     NOT NULL,
    nombre_paciente         VARCHAR(150)    NOT NULL,
    numero_historia         VARCHAR(20)     NOT NULL,
    
    -- Control del Médico y Actividad
    medico_id               UUID            NOT NULL REFERENCES usuarios(id),
    medico_nombre           VARCHAR(150)    NOT NULL,
    medico_cedula           VARCHAR(15)     NOT NULL,
    servicio                VARCHAR(100)    NOT NULL DEFAULT 'Emergencia Adultos',
    tipo_atencion           VARCHAR(50)     NOT NULL DEFAULT 'Emergencia'
                            CHECK (tipo_atencion IN (
                                'Emergencia', 'Consulta Primera Vez', 'Consulta Sucesiva', 
                                'Triaje Ambulatorio', 'Control Post-Operatorio', 'Interconsulta'
                            )),

    -- Diagnóstico y Registro Epidemiológico (CIE-10)
    motivo_atencion         TEXT            NOT NULL,
    diagnostico_cie10       VARCHAR(20),
    diagnostico_desc        TEXT,
    conducta_tratamiento    TEXT,
    destino_egreso          VARCHAR(50)     NOT NULL DEFAULT 'Alta Médica'
                            CHECK (destino_egreso IN (
                                'Alta Médica', 'En Observación', 'Hospitalización', 
                                'Quirófano / Cirugía', 'Referido', 'Fallecido'
                            )),

    -- Temporalidad
    fecha_actividad         DATE            NOT NULL DEFAULT CURRENT_DATE,
    hora_actividad          TIME            NOT NULL DEFAULT CURRENT_TIME,
    
    -- Auditoría
    registrado_en           TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    actualizado_en          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    activo                  BOOLEAN         NOT NULL DEFAULT TRUE
);

-- Índices optimizados para consulta por día y por cédula
CREATE INDEX IF NOT EXISTS idx_morbilidad_fecha     ON actividades_morbilidad (fecha_actividad DESC);
CREATE INDEX IF NOT EXISTS idx_morbilidad_cedula    ON actividades_morbilidad (cedula_paciente);
CREATE INDEX IF NOT EXISTS idx_morbilidad_medico    ON actividades_morbilidad (medico_id, fecha_actividad DESC);
CREATE INDEX IF NOT EXISTS idx_morbilidad_historia  ON actividades_morbilidad (numero_historia);
CREATE INDEX IF NOT EXISTS idx_morbilidad_servicio  ON actividades_morbilidad (servicio);

DROP TRIGGER IF EXISTS trg_morbilidad_actualizado ON actividades_morbilidad;
CREATE TRIGGER trg_morbilidad_actualizado
    BEFORE UPDATE ON actividades_morbilidad
    FOR EACH ROW EXECUTE FUNCTION actualizar_timestamp();

COMMENT ON TABLE actividades_morbilidad IS 'Registro oficial de morbilidad diaria y control de actividades médicas del Instituto Municipal de Salud Ana Francisca Pérez de León.';


-- === 07_m5_recetas_medicas.sql ===
-- ============================================================
--  07_m5_recetas_medicas.sql — Módulo M5: Récipes Médicos Oficiales Formato 001 MPPS
--  Instituto Municipal de Salud "Ana Francisca Pérez de León"
--  Ministerio del Poder Popular para la Salud · Distrito Sanitario N° 7
--  © 2026 · Jeremy Acosta & Eli Araujo · USM · MPPS DS-7
-- ============================================================

-- Tabla principal de récipes médicos oficiales con integridad SHA-256
CREATE TABLE IF NOT EXISTS recetas_medicas (
    id                  SERIAL          PRIMARY KEY,
    folio               VARCHAR(50)     NOT NULL UNIQUE,

    -- Expediente del Paciente
    paciente_id         UUID            NOT NULL REFERENCES pacientes(id),
    cedula_paciente     VARCHAR(20)     NOT NULL,
    nombre_paciente     VARCHAR(200)    NOT NULL,
    numero_historia     VARCHAR(50)     NOT NULL,

    -- Facultativo Emisor
    medico_id           UUID            NOT NULL REFERENCES usuarios(id),
    medico_nombre       VARCHAR(200)    NOT NULL,
    medico_cedula       VARCHAR(20)     NOT NULL,
    medico_mpps         VARCHAR(50),

    -- Diagnóstico y Prescripción
    diagnostico_cie10   VARCHAR(20),
    diagnostico_desc    VARCHAR(300),
    prescripcion_rp     TEXT            NOT NULL,
    indicaciones        TEXT            NOT NULL,

    -- Vigencia
    dias_validez        INTEGER         NOT NULL DEFAULT 7,
    fecha_emision       DATE            NOT NULL DEFAULT CURRENT_DATE,
    fecha_vencimiento   DATE            NOT NULL,
    estado              VARCHAR(20)     NOT NULL DEFAULT 'activo'
                        CHECK (estado IN ('activo', 'dispensado', 'vencido', 'anulado')),

    -- Integridad Criptográfica Inmutable
    hash_integridad     VARCHAR(64)     NOT NULL,

    -- Auditoría
    activo              BOOLEAN         NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

-- Índices para consulta por folio, paciente, médico e historia
CREATE UNIQUE INDEX IF NOT EXISTS ix_recetas_medicas_folio         ON recetas_medicas (folio);
CREATE INDEX IF NOT EXISTS idx_recetas_cedula_paciente             ON recetas_medicas (cedula_paciente);
CREATE INDEX IF NOT EXISTS idx_recetas_paciente_id                 ON recetas_medicas (paciente_id);
CREATE INDEX IF NOT EXISTS idx_recetas_medico_id                   ON recetas_medicas (medico_id);
CREATE INDEX IF NOT EXISTS idx_recetas_numero_historia             ON recetas_medicas (numero_historia);
CREATE INDEX IF NOT EXISTS idx_recetas_fecha_emision               ON recetas_medicas (fecha_emision DESC);
CREATE INDEX IF NOT EXISTS idx_recetas_estado                      ON recetas_medicas (estado);

COMMENT ON TABLE recetas_medicas IS 'Récipes Médicos Oficiales Formato 001 MPPS emitidos en el Instituto Municipal de Salud Ana Francisca Pérez de León. Cada registro incluye folio institucional secuencial, prescripción médica con indicaciones, vigencia y hash SHA-256 de integridad inmutable.';
COMMENT ON COLUMN recetas_medicas.folio IS 'Folio institucional correlativo anual: REC-YYYY-NNNNNN generado automáticamente por el backend.';
COMMENT ON COLUMN recetas_medicas.hash_integridad IS 'SHA-256 calculado sobre: folio | cedula_paciente | medico_cedula | prescripcion_rp | fecha_emision | MPPS-DS7. Garantiza inmutabilidad del documento.';


-- === 08_piloto_citas_notas_lab.sql ===
-- ============================================================
--  08_piloto_citas_notas_lab.sql — Tablas del Piloto Real
--  Agrega:
--    1. citas_consultas (Control de Citas / Ventanilla Admisión)
--    2. notas_evolucion (Notas SOAP foliadas EVOL-AAAA-XXXXX)
--    3. ordenes_paraclinicas (M8 Laboratorio + Visor Placas Rx)
--    4. Permisos de Morbilidad M3 habilitados para rol 'admision'
--  Instituto Municipal de Salud "Ana Francisca Pérez de León"
--  © 2026 · Jeremy Acosta & Eli Araujo · USM · MPPS DS-7
-- ============================================================

-- ── 1. Control de Citas y Asignación a Consultorio (Admisión) ─
CREATE TABLE IF NOT EXISTS citas_consultas (
    id                  UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    codigo_cita         VARCHAR(25)     NOT NULL UNIQUE,
    paciente_id         UUID            NOT NULL REFERENCES pacientes(id),
    cedula_paciente     VARCHAR(15)     NOT NULL,
    nombre_paciente     VARCHAR(200)    NOT NULL,
    numero_historia     VARCHAR(20)     NOT NULL,
    servicio            VARCHAR(100)    NOT NULL,
    tipo_atencion       VARCHAR(40)     NOT NULL DEFAULT 'Primera Vez'
                        CHECK (tipo_atencion IN ('Primera Vez', 'Sucesiva', 'Emergencia')),
    fecha_cita          DATE            NOT NULL DEFAULT CURRENT_DATE,
    hora_cita           TIME            NOT NULL DEFAULT CURRENT_TIME,
    consultorio         VARCHAR(60)     NOT NULL,
    medico_asignado     VARCHAR(150),
    motivo_consulta     TEXT,
    triaje              VARCHAR(5)      NOT NULL DEFAULT 'IV'
                        CHECK (triaje IN ('I', 'II', 'III', 'IV', 'V')),
    estado              VARCHAR(30)     NOT NULL DEFAULT 'En Espera'
                        CHECK (estado IN ('En Espera', 'En Consulta', 'Atendido', 'Cancelada')),
    registrado_por_id   UUID            REFERENCES usuarios(id),
    creado_en           TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    actualizado_en      TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_citas_fecha      ON citas_consultas (fecha_cita DESC);
CREATE INDEX IF NOT EXISTS idx_citas_servicio   ON citas_consultas (servicio);
CREATE INDEX IF NOT EXISTS idx_citas_cedula     ON citas_consultas (cedula_paciente);
CREATE INDEX IF NOT EXISTS idx_citas_estado     ON citas_consultas (estado);

DROP TRIGGER IF EXISTS trg_citas_actualizado ON citas_consultas;
CREATE TRIGGER trg_citas_actualizado
    BEFORE UPDATE ON citas_consultas
    FOR EACH ROW EXECUTE FUNCTION actualizar_timestamp();

-- ── 2. Notas de Evolución Clínica SOAP (M2) ───────────────────
CREATE TABLE IF NOT EXISTS notas_evolucion (
    id                      UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    folio                   VARCHAR(30)     NOT NULL UNIQUE,
    paciente_id             UUID            NOT NULL REFERENCES pacientes(id),
    cedula_paciente         VARCHAR(15)     NOT NULL,
    nombre_paciente         VARCHAR(200)    NOT NULL,
    numero_historia         VARCHAR(20)     NOT NULL,
    medico_id               UUID            NOT NULL REFERENCES usuarios(id),
    medico_nombre           VARCHAR(150)    NOT NULL,
    servicio                VARCHAR(100)    NOT NULL,
    motivo_nota             TEXT            NOT NULL,
    subjetivo               TEXT            NOT NULL,
    objetivo_signos         TEXT            NOT NULL,
    diagnostico_actualizado TEXT            NOT NULL,
    conducta_plan           TEXT            NOT NULL,
    fecha_nota              DATE            NOT NULL DEFAULT CURRENT_DATE,
    hora_nota               TIME            NOT NULL DEFAULT CURRENT_TIME,
    creado_en               TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    activo                  BOOLEAN         NOT NULL DEFAULT TRUE
);

CREATE INDEX IF NOT EXISTS idx_notas_cedula  ON notas_evolucion (cedula_paciente);
CREATE INDEX IF NOT EXISTS idx_notas_fecha   ON notas_evolucion (fecha_nota DESC);

-- ── 3. Órdenes y Resultados Paraclínicos M8 (Lab + Rayos X) ───
CREATE TABLE IF NOT EXISTS ordenes_paraclinicas (
    id                      UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    folio                   VARCHAR(30)     NOT NULL UNIQUE,
    paciente_id             UUID            NOT NULL REFERENCES pacientes(id),
    cedula_paciente         VARCHAR(15)     NOT NULL,
    nombre_paciente         VARCHAR(200)    NOT NULL,
    numero_historia         VARCHAR(20)     NOT NULL,
    servicio                VARCHAR(100)    NOT NULL,
    medico_id               UUID            NOT NULL REFERENCES usuarios(id),
    medico_nombre           VARCHAR(150)    NOT NULL,
    examenes                JSONB           NOT NULL DEFAULT '[]'::jsonb,
    motivo                  TEXT            NOT NULL,
    prioridad               VARCHAR(20)     NOT NULL DEFAULT 'urgente'
                            CHECK (prioridad IN ('critico', 'urgente', 'rutina')),
    estado                  VARCHAR(20)     NOT NULL DEFAULT 'pendiente'
                            CHECK (estado IN ('pendiente', 'procesado', 'validado')),
    resultados_lab          JSONB           NOT NULL DEFAULT '[]'::jsonb,
    resultados_imagenologia JSONB           NOT NULL DEFAULT '[]'::jsonb,
    fecha_validacion        TIMESTAMPTZ,
    validado_por            VARCHAR(200),
    creado_en               TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    actualizado_en          TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ordenes_cedula ON ordenes_paraclinicas (cedula_paciente);
CREATE INDEX IF NOT EXISTS idx_ordenes_estado ON ordenes_paraclinicas (estado);
CREATE INDEX IF NOT EXISTS idx_ordenes_fecha  ON ordenes_paraclinicas (creado_en DESC);

DROP TRIGGER IF EXISTS trg_ordenes_actualizado ON ordenes_paraclinicas;
CREATE TRIGGER trg_ordenes_actualizado
    BEFORE UPDATE ON ordenes_paraclinicas
    FOR EACH ROW EXECUTE FUNCTION actualizar_timestamp();

-- ── 4. Habilitar Morbilidad M3 para rol 'admision' en BD ──────
INSERT INTO rol_permisos (rol_id, permiso_id)
SELECT r.id, p.id
FROM roles r
JOIN permisos p ON p.codigo IN ('morbilidad:generar', 'morbilidad:leer')
WHERE r.nombre = 'admision'
ON CONFLICT DO NOTHING;


-- === 09_seed_piloto_admin.sql ===
-- ============================================================
--  09_seed_piloto_admin.sql — Cuenta Maestra del Piloto Real
--  Crea la cuenta de Administrador para el Ing. Jesús González
--  (quien creará las cuentas reales de Admisión, Historias y Médicos
--   desde el Módulo M4 en producción).
--  Instituto Municipal de Salud "Ana Francisca Pérez de León"
-- ============================================================

-- Identificador provisional de acceso: 99000001
-- Contraseña inicial temporal: Test1234! (se exige cambio al primer ingreso)
-- Nota: Desde M4 puede editar su cédula real cuando disponga de ella.
INSERT INTO usuarios (
    cedula,
    nombre,
    apellido,
    email,
    telefono,
    password_hash,
    rol_id,
    activo,
    debe_cambiar_pass
)
VALUES (
    '99000001',
    'Jesús',
    'González',
    'jdgreiter@gmail.com',
    '+58 416-3411685',
    '$2b$12$/fMuCO3VMYdzlxSZCGsvIehqa8pAzavyrnOCnxs2eY87yQfAd5z5W',
    (SELECT id FROM roles WHERE nombre = 'admin'),
    TRUE,
    TRUE
)
ON CONFLICT (cedula) DO UPDATE SET
    nombre   = EXCLUDED.nombre,
    apellido = EXCLUDED.apellido,
    email    = EXCLUDED.email,
    telefono = EXCLUDED.telefono,
    activo   = TRUE;



-- === 08_m6_teleconsultas.sql ===
CREATE TABLE IF NOT EXISTS citas_teleconsulta (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    paciente_id       UUID NOT NULL REFERENCES pacientes(id) ON DELETE RESTRICT,
    medico_id         UUID REFERENCES usuarios(id) ON DELETE SET NULL,
    estado            VARCHAR(30) NOT NULL DEFAULT 'en_espera',
    motivo            TEXT NOT NULL,
    triaje_color      VARCHAR(30),
    triaje_nivel      VARCHAR(10),
    fecha_solicitud   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    fecha_atencion    TIMESTAMP WITH TIME ZONE,
    fecha_cierre      TIMESTAMP WITH TIME ZONE,
    duracion_segundos INTEGER NOT NULL DEFAULT 0,
    soap_subjetivo    TEXT,
    soap_objetivo     TEXT,
    soap_analisis     TEXT,
    soap_plan         TEXT,
    activo            BOOLEAN NOT NULL DEFAULT TRUE,
    created_at        TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_citas_teleconsulta_paciente_id ON citas_teleconsulta(paciente_id);
CREATE INDEX IF NOT EXISTS idx_citas_teleconsulta_medico_id ON citas_teleconsulta(medico_id);
CREATE INDEX IF NOT EXISTS idx_citas_teleconsulta_estado ON citas_teleconsulta(estado);
CREATE INDEX IF NOT EXISTS idx_citas_teleconsulta_fecha ON citas_teleconsulta(fecha_solicitud DESC);

CREATE TABLE IF NOT EXISTS mensajes_teleconsulta (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    consulta_id      UUID NOT NULL REFERENCES citas_teleconsulta(id) ON DELETE CASCADE,
    remitente_tipo   VARCHAR(20) NOT NULL,
    remitente_id     UUID,
    nombre_remitente VARCHAR(200) NOT NULL,
    texto            TEXT NOT NULL,
    created_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mensajes_teleconsulta_consulta ON mensajes_teleconsulta(consulta_id);
CREATE INDEX IF NOT EXISTS idx_mensajes_teleconsulta_fecha ON mensajes_teleconsulta(created_at ASC);

-- === 10_medico_especialidad_mpps.sql ===
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS especialidad   VARCHAR(120);
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS mpps_numero    VARCHAR(50);
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS colegio_medico VARCHAR(50);

UPDATE usuarios
SET especialidad   = COALESCE(especialidad, 'Medicina General / Emergencia Adultos'),
    mpps_numero    = COALESCE(mpps_numero, 'MPPS 45.892'),
    colegio_medico = COALESCE(colegio_medico, 'CM-18.234')
WHERE cedula = '18765432';

UPDATE usuarios
SET especialidad   = COALESCE(especialidad, 'Pediatría'),
    mpps_numero    = COALESCE(mpps_numero, 'MPPS 51.204'),
    colegio_medico = COALESCE(colegio_medico, 'CM-21.409')
WHERE cedula = '20111222';

-- === 11_areas_medico_y_registro_online.sql ===
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS areas_atencion JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS area_trabajo   VARCHAR(150);

UPDATE usuarios
SET areas_atencion = '["Emergencia Adultos", "Sala de Consulta Externa (Adulto)", "Teleasistencia Digital 24H"]'::jsonb,
    area_trabajo   = COALESCE(area_trabajo, 'Box de Emergencia Adultos · Guardia 24H')
WHERE cedula = '18765432' AND (areas_atencion = '[]'::jsonb OR areas_atencion IS NULL);

UPDATE usuarios
SET areas_atencion = '["Emergencia Pediátrica", "Sala de Consulta Externa (Pediátrica)", "Teleasistencia Digital 24H"]'::jsonb,
    area_trabajo   = COALESCE(area_trabajo, 'Consultorio 2 · Pediatría')
WHERE cedula = '20111222' AND (areas_atencion = '[]'::jsonb OR areas_atencion IS NULL);

ALTER TABLE pacientes ADD COLUMN IF NOT EXISTS estado_verificacion VARCHAR(30) NOT NULL DEFAULT 'verificado';

CREATE TABLE IF NOT EXISTS solicitudes_registro_paciente (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cedula               VARCHAR(15) NOT NULL,
    nombre               VARCHAR(100) NOT NULL,
    apellido             VARCHAR(100) NOT NULL,
    fecha_nacimiento     DATE NOT NULL,
    sexo                 VARCHAR(1) NOT NULL DEFAULT 'M',
    telefono             VARCHAR(20) NOT NULL,
    email                VARCHAR(150) NOT NULL,
    direccion            TEXT,
    foto_cedula_b64      TEXT,
    motivo_teleconsulta  TEXT,
    ip_origen            VARCHAR(64) NOT NULL DEFAULT '127.0.0.1',
    estado               VARCHAR(30) NOT NULL DEFAULT 'pendiente',
    usuario_id           UUID REFERENCES usuarios(id) ON DELETE SET NULL,
    paciente_id          UUID REFERENCES pacientes(id) ON DELETE SET NULL,
    revisado_por_id      UUID REFERENCES usuarios(id) ON DELETE SET NULL,
    revisado_por_nombre  VARCHAR(200),
    observacion_revision TEXT,
    creado_en            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revisado_en          TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_sol_reg_cedula ON solicitudes_registro_paciente (cedula);
CREATE INDEX IF NOT EXISTS idx_sol_reg_estado ON solicitudes_registro_paciente (estado);
CREATE INDEX IF NOT EXISTS idx_sol_reg_ip     ON solicitudes_registro_paciente (ip_origen, creado_en DESC);

-- === 12_teleconsulta_agenda_y_correo_paciente.sql ===
ALTER TABLE pacientes
    ADD COLUMN IF NOT EXISTS correo VARCHAR(150);

UPDATE pacientes p
SET correo = u.email
FROM usuarios u
WHERE p.usuario_id = u.id
  AND p.correo IS NULL
  AND u.email IS NOT NULL;

ALTER TABLE citas_teleconsulta
    ADD COLUMN IF NOT EXISTS servicio VARCHAR(100) DEFAULT 'Medicina General',
    ADD COLUMN IF NOT EXISTS fecha_programada DATE,
    ADD COLUMN IF NOT EXISTS hora_programada VARCHAR(10),
    ADD COLUMN IF NOT EXISTS codigo_sala VARCHAR(80),
    ADD COLUMN IF NOT EXISTS modalidad VARCHAR(20) DEFAULT 'programada',
    ADD COLUMN IF NOT EXISTS diagnostico_cie10 VARCHAR(20),
    ADD COLUMN IF NOT EXISTS diagnostico_desc VARCHAR(255);

UPDATE citas_teleconsulta
SET codigo_sala = 'IMSAPPL-TC-' || UPPER(SUBSTRING(REPLACE(id::text, '-', ''), 1, 10))
WHERE codigo_sala IS NULL;

CREATE INDEX IF NOT EXISTS idx_citas_teleconsulta_codigo_sala
    ON citas_teleconsulta (codigo_sala);
CREATE INDEX IF NOT EXISTS idx_citas_teleconsulta_fecha_programada
    ON citas_teleconsulta (fecha_programada);

-- === 13_digitalizacion_ia_historias.sql ===
CREATE TABLE IF NOT EXISTS documentos_digitalizados (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    paciente_id             UUID REFERENCES pacientes(id) ON DELETE SET NULL,
    cedula_paciente         VARCHAR(20) NOT NULL,
    nombre_paciente         VARCHAR(200) NOT NULL,
    numero_historia         VARCHAR(30),
    tipo_documento          VARCHAR(60) NOT NULL DEFAULT 'Historia Clínica F-052',
    nombre_archivo          VARCHAR(255),
    imagen_b64              TEXT,
    texto_ocr_raw           TEXT,
    datos_extraidos         JSONB NOT NULL DEFAULT '{}'::jsonb,
    motor_ia                VARCHAR(40) NOT NULL DEFAULT 'tesseract_nlp',
    confianza_ocr           NUMERIC(5,2) DEFAULT 0,
    estado                  VARCHAR(30) NOT NULL DEFAULT 'verificado',
    verificado_por_id       UUID REFERENCES usuarios(id) ON DELETE SET NULL,
    verificado_por_nombre   VARCHAR(150),
    nota_evolucion_id       UUID,
    creado_en               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_docs_dig_cedula ON documentos_digitalizados (cedula_paciente);
CREATE INDEX IF NOT EXISTS idx_docs_dig_creado ON documentos_digitalizados (creado_en DESC);

-- === 14_documentos_externos_paciente.sql ===
CREATE TABLE IF NOT EXISTS documentos_externos_paciente (
    id                      UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    codigo_documento        VARCHAR(30)     NOT NULL UNIQUE,
    paciente_id             UUID            NOT NULL REFERENCES pacientes(id) ON DELETE CASCADE,
    cedula_paciente         VARCHAR(15)     NOT NULL,
    numero_historia         VARCHAR(20)     NOT NULL,
    titulo                  VARCHAR(200)    NOT NULL,
    tipo_documento          VARCHAR(60)     NOT NULL,
    entidad_origen          VARCHAR(150)    NOT NULL DEFAULT 'Centro / Laboratorio Externo',
    fecha_documento         DATE            NOT NULL DEFAULT CURRENT_DATE,
    notas_paciente          TEXT,
    nombre_archivo          VARCHAR(200),
    mime_type               VARCHAR(100)    NOT NULL,
    archivo_base64          TEXT            NOT NULL,
    origen_carga            VARCHAR(40)     NOT NULL DEFAULT 'externo_paciente',
    estado_verificacion     VARCHAR(40)     NOT NULL DEFAULT 'pendiente_verificacion',
    verificado_por_id       UUID            REFERENCES usuarios(id),
    verificado_por_nombre   VARCHAR(150),
    observacion_medica      TEXT,
    fecha_verificacion      TIMESTAMPTZ,
    subido_en               TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    actualizado_en          TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_docext_cedula ON documentos_externos_paciente (cedula_paciente);
CREATE INDEX IF NOT EXISTS idx_docext_estado ON documentos_externos_paciente (estado_verificacion);
CREATE INDEX IF NOT EXISTS idx_docext_fecha  ON documentos_externos_paciente (subido_en DESC);

DROP TRIGGER IF EXISTS trg_docext_actualizado ON documentos_externos_paciente;
CREATE TRIGGER trg_docext_actualizado
    BEFORE UPDATE ON documentos_externos_paciente
    FOR EACH ROW EXECUTE FUNCTION actualizar_timestamp();

-- === 15_paciente_info_vital_extra.sql ===
ALTER TABLE pacientes
    ADD COLUMN IF NOT EXISTS informacion_vital_extra TEXT;

