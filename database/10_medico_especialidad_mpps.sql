-- ============================================================
--  10_medico_especialidad_mpps.sql
--  Ampliación del perfil profesional del personal médico:
--    - especialidad (ej. Medicina Interna, Pediatría, Cardiología)
--    - mpps_numero (Matrícula MPPS)
--    - colegio_medico (N° Colegio de Médicos / Identificación profesional)
--  Instituto Municipal de Salud "Ana Francisca Pérez de León"
--  © 2026 · Jeremy Acosta & Eli Araujo · USM · MPPS DS-7
-- ============================================================

ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS especialidad   VARCHAR(120);
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS mpps_numero    VARCHAR(50);
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS colegio_medico VARCHAR(50);

-- Poblar credenciales por defecto en médicos semilla si están vacías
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
