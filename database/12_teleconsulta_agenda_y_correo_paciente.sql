-- ============================================================
--  12_teleconsulta_agenda_y_correo_paciente.sql
--  M1 + M6: Correo electrónico en pacientes + Agenda y Sala
--           Jitsi WebRTC multi-red en citas_teleconsulta
--  Instituto Municipal de Salud Ana Francisca Pérez de León
-- ============================================================

-- 1. Agregar correo electrónico a la ficha oficial del paciente (M1)
ALTER TABLE pacientes
    ADD COLUMN IF NOT EXISTS correo VARCHAR(150);

-- Sincronizar correos existentes desde usuarios si el paciente ya tiene usuario asociado
UPDATE pacientes p
SET correo = u.email
FROM usuarios u
WHERE p.usuario_id = u.id
  AND p.correo IS NULL
  AND u.email IS NOT NULL;

-- 2. Ampliar citas_teleconsulta con agenda, especialidad, modalidad y código de sala WebRTC (M6)
ALTER TABLE citas_teleconsulta
    ADD COLUMN IF NOT EXISTS servicio VARCHAR(100) DEFAULT 'Medicina General',
    ADD COLUMN IF NOT EXISTS fecha_programada DATE,
    ADD COLUMN IF NOT EXISTS hora_programada VARCHAR(10),
    ADD COLUMN IF NOT EXISTS codigo_sala VARCHAR(80),
    ADD COLUMN IF NOT EXISTS modalidad VARCHAR(20) DEFAULT 'programada',
    ADD COLUMN IF NOT EXISTS diagnostico_cie10 VARCHAR(20),
    ADD COLUMN IF NOT EXISTS diagnostico_desc VARCHAR(255);

-- Poblar codigo_sala para citas existentes que no tengan uno
UPDATE citas_teleconsulta
SET codigo_sala = 'IMSAPPL-TC-' || UPPER(SUBSTRING(REPLACE(id::text, '-', ''), 1, 10))
WHERE codigo_sala IS NULL;

CREATE INDEX IF NOT EXISTS idx_citas_teleconsulta_codigo_sala
    ON citas_teleconsulta (codigo_sala);

CREATE INDEX IF NOT EXISTS idx_citas_teleconsulta_fecha_programada
    ON citas_teleconsulta (fecha_programada);
