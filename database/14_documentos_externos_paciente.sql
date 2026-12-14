-- ============================================================
--  14_documentos_externos_paciente.sql
--  Documentos y escaneos subidos directamente por el paciente
--  (origen externo: clínicas privadas, laboratorios externos, RX)
--  Regla clínica obligatoria: Todo archivo subido por el paciente
--  nace con estado 'pendiente_verificacion' para advertir que no
--  proviene de entidad médica acreditada y debe ser verificado.
-- ============================================================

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
