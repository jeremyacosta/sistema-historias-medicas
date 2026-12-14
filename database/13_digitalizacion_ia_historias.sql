-- ============================================================
--  13_digitalizacion_ia_historias.sql
--  Módulo de Digitalización IA (OCR + Verificación Humana)
--  Respaldo inmutable de historias físicas digitalizadas
--  Instituto Municipal de Salud Ana Francisca Pérez de León
-- ============================================================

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

CREATE INDEX IF NOT EXISTS idx_docs_dig_cedula
    ON documentos_digitalizados (cedula_paciente);

CREATE INDEX IF NOT EXISTS idx_docs_dig_creado
    ON documentos_digitalizados (creado_en DESC);
