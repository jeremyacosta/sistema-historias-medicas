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
