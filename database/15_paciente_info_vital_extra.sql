-- ============================================================
--  11_paciente_info_vital_extra.sql
--  Agrega campo editable de Informacion Medica Extra / Antecedentes Vitales
--  en el Carnet Clinico de Emergencia y QR del Paciente.
-- ============================================================

ALTER TABLE pacientes
    ADD COLUMN IF NOT EXISTS informacion_vital_extra TEXT;
