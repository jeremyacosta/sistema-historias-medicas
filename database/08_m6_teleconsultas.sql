-- ============================================================
-- 08_m6_teleconsultas.sql — Módulo M6: Teleasistencia y Teleconsulta
-- Instituto Municipal de Salud Ana Francisca Pérez de León
-- © 2026 — Jeremy Acosta & Eli Araujo — USM — MPPS DS-7
-- ============================================================

-- 1. Tabla de Citas y Sesiones de Teleconsulta
CREATE TABLE IF NOT EXISTS citas_teleconsulta (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    paciente_id       UUID NOT NULL REFERENCES pacientes(id) ON DELETE RESTRICT,
    medico_id         UUID REFERENCES usuarios(id) ON DELETE SET NULL,
    estado            VARCHAR(30) NOT NULL DEFAULT 'en_espera',
                      -- 'en_espera' | 'en_atencion' | 'concluida' | 'cancelada'
    motivo            TEXT NOT NULL,
    triaje_color      VARCHAR(30),   -- 'Verde', 'Amarillo', 'Naranja', 'Rojo'
    triaje_nivel      VARCHAR(10),   -- 'Nivel I' .. 'Nivel V'
    fecha_solicitud   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    fecha_atencion    TIMESTAMP WITH TIME ZONE,
    fecha_cierre      TIMESTAMP WITH TIME ZONE,
    duracion_segundos INTEGER NOT NULL DEFAULT 0,
    -- Nota SOAP generada por MediBot IA / Médico
    soap_subjetivo    TEXT,
    soap_objetivo     TEXT,
    soap_analisis     TEXT,
    soap_plan         TEXT,
    activo            BOOLEAN NOT NULL DEFAULT TRUE,
    created_at        TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Índices de búsqueda clínica
CREATE INDEX IF NOT EXISTS idx_citas_teleconsulta_paciente_id ON citas_teleconsulta(paciente_id);
CREATE INDEX IF NOT EXISTS idx_citas_teleconsulta_medico_id ON citas_teleconsulta(medico_id);
CREATE INDEX IF NOT EXISTS idx_citas_teleconsulta_estado ON citas_teleconsulta(estado);
CREATE INDEX IF NOT EXISTS idx_citas_teleconsulta_fecha ON citas_teleconsulta(fecha_solicitud DESC);

-- 2. Tabla de Mensajes Auditados del Canal Clínico
CREATE TABLE IF NOT EXISTS mensajes_teleconsulta (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    consulta_id      UUID NOT NULL REFERENCES citas_teleconsulta(id) ON DELETE CASCADE,
    remitente_tipo   VARCHAR(20) NOT NULL, -- 'medico' | 'paciente' | 'medibot'
    remitente_id     UUID,
    nombre_remitente VARCHAR(200) NOT NULL,
    texto            TEXT NOT NULL,
    created_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mensajes_teleconsulta_consulta ON mensajes_teleconsulta(consulta_id);
CREATE INDEX IF NOT EXISTS idx_mensajes_teleconsulta_fecha ON mensajes_teleconsulta(created_at ASC);
