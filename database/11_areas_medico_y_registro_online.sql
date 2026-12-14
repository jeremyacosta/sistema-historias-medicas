-- ============================================================
--  11_areas_medico_y_registro_online.sql
--  1. Ampliación de áreas de trabajo del médico en 'usuarios':
--       - areas_atencion (JSONB: servicios/áreas donde atiende)
--       - area_trabajo   (VARCHAR: área/consultorio principal)
--  2. Control de verificación en 'pacientes' (para autorregistro online):
--       - estado_verificacion ('verificado' | 'pendiente_verificacion' | 'rechazado')
--  3. Tabla 'solicitudes_registro_paciente' para cuarentena,
--     foto de cédula, rate limit por IP y aprobación en Admisión.
--  Instituto Municipal de Salud "Ana Francisca Pérez de León"
--  © 2026 · Jeremy Acosta & Eli Araujo · USM · MPPS DS-7
-- ============================================================

-- 1. Campos de áreas del médico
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

-- 2. Estado de verificación en pacientes (los ya existentes nacen verificados)
ALTER TABLE pacientes ADD COLUMN IF NOT EXISTS estado_verificacion VARCHAR(30) NOT NULL DEFAULT 'verificado';

-- 3. Tabla de solicitudes de autorregistro online de pacientes
CREATE TABLE IF NOT EXISTS solicitudes_registro_paciente (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cedula              VARCHAR(15) NOT NULL,
    nombre              VARCHAR(100) NOT NULL,
    apellido            VARCHAR(100) NOT NULL,
    fecha_nacimiento    DATE NOT NULL,
    sexo                VARCHAR(1) NOT NULL DEFAULT 'M',
    telefono            VARCHAR(20) NOT NULL,
    email               VARCHAR(150) NOT NULL,
    direccion           TEXT,
    foto_cedula_b64     TEXT,
    motivo_teleconsulta TEXT,
    ip_origen           VARCHAR(64) NOT NULL DEFAULT '127.0.0.1',
    estado              VARCHAR(30) NOT NULL DEFAULT 'pendiente',
                        -- 'pendiente' | 'aprobada' | 'rechazada'
    usuario_id          UUID REFERENCES usuarios(id) ON DELETE SET NULL,
    paciente_id         UUID REFERENCES pacientes(id) ON DELETE SET NULL,
    revisado_por_id     UUID REFERENCES usuarios(id) ON DELETE SET NULL,
    revisado_por_nombre VARCHAR(200),
    observacion_revision TEXT,
    creado_en           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revisado_en         TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_sol_reg_cedula ON solicitudes_registro_paciente (cedula);
CREATE INDEX IF NOT EXISTS idx_sol_reg_estado ON solicitudes_registro_paciente (estado);
CREATE INDEX IF NOT EXISTS idx_sol_reg_ip     ON solicitudes_registro_paciente (ip_origen, creado_en DESC);
