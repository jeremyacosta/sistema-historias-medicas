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
