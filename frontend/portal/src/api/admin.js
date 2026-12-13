// ============================================================
//  src/api/admin.js — Servicios API: M4 Personal & M7 Auditoría
//  Conecta con /api/v1/admin/* en FastAPI/PostgreSQL
//  Mantiene fallback local SOLO en sesiones demo-token-*
// ============================================================

import apiClient, { getData } from './client'

const isDemoSession = () => {
  const token = localStorage.getItem('access_token') || ''
  return token.startsWith('demo-token-')
}

const STORAGE_USERS = 'tudoc_demo_usuarios_v1'

const PERSONAL_DEMO = [
  {
    id: '1',
    nombre: 'Jesús',
    apellido: 'González',
    nombre_completo: 'Ing. Jesús González',
    cedula: '99000001',
    rol: 'admin',
    correo: 'jdgreiter@gmail.com',
    telefono: '+58 416-3411685',
    estado: 'activo',
    ultimo_acceso: 'Hoy · Cuenta Maestra',
    creado_en: '07/12/2026',
  },
  {
    id: '2',
    nombre: 'Héctor',
    apellido: 'Morales',
    nombre_completo: 'Dr. Héctor Morales',
    cedula: '18765432',
    rol: 'medico',
    correo: 'hmorales@perezdeleon.gob.ve',
    telefono: '0414-8765432',
    estado: 'activo',
    ultimo_acceso: 'Hoy 16:42',
    creado_en: '15/01/2026',
  },
  {
    id: '3',
    nombre: 'María',
    apellido: 'González',
    nombre_completo: 'Adm. María González',
    cedula: '25333444',
    rol: 'admision',
    correo: 'mgonzalez@perezdeleon.gob.ve',
    telefono: '0424-7778888',
    estado: 'activo',
    ultimo_acceso: 'Hoy 16:38',
    creado_en: '15/01/2026',
  },
]

const AUDITORIA_DEMO = [
  {
    id: 'AUD-00000001',
    fecha: '2026-12-07',
    hora: '12:00:00',
    usuario: '99000001',
    cedula: '99000001',
    rol: 'admin',
    accion: 'CUENTA_MAESTRA_CONFIGURADA',
    modulo: 'M4_ADMIN',
    ip: '127.0.0.1',
    detalle: 'Cuenta maestra del Ing. Jesús González habilitada para gestión de personal y auditoría',
    nivel: 'warning',
  },
  {
    id: 'AUD-00000002',
    fecha: '2026-12-07',
    hora: '11:45:10',
    usuario: '25333444',
    cedula: '25333444',
    rol: 'admision',
    accion: 'CITA_ASIGNADA',
    modulo: 'M1_CITAS',
    ip: '192.168.1.18',
    detalle: 'Cita asignada en Sala de Consulta Externa (Adulto) — Consultorio 1',
    nivel: 'success',
  },
  {
    id: 'AUD-00000003',
    fecha: '2026-12-07',
    hora: '11:30:22',
    usuario: '18765432',
    cedula: '18765432',
    rol: 'medico',
    accion: 'HISTORIA_LEIDA',
    modulo: 'M2_HISTORIA',
    ip: '192.168.1.12',
    detalle: 'Consulta clínica autorizada (acceso exclusivo médico)',
    nivel: 'info',
  },
]

function getDemoUsers() {
  try {
    const raw = localStorage.getItem(STORAGE_USERS)
    if (raw) return JSON.parse(raw)
  } catch {
    // ignore
  }
  localStorage.setItem(STORAGE_USERS, JSON.stringify(PERSONAL_DEMO))
  return PERSONAL_DEMO
}

export const listarUsuariosAdmin = async (params = {}) => {
  try {
    const res = await apiClient.get('/admin/usuarios', { params })
    return Array.isArray(res.data) ? res.data : (getData(res) || [])
  } catch (err) {
    if (isDemoSession()) return getDemoUsers()
    throw err
  }
}

export const crearUsuarioAdmin = async (datos) => {
  try {
    const res = await apiClient.post('/admin/usuarios', datos)
    return res.data?.usuario || res.data
  } catch (err) {
    if (isDemoSession()) {
      const list = getDemoUsers()
      const nuevo = {
        id: String(Date.now()),
        nombre: datos.nombre,
        apellido: datos.apellido,
        nombre_completo: `${datos.nombre} ${datos.apellido}`,
        cedula: datos.cedula,
        rol: datos.rol,
        correo: datos.correo || '',
        telefono: datos.telefono || '',
        estado: 'activo',
        ultimo_acceso: 'Pendiente primer ingreso',
        creado_en: new Date().toLocaleDateString('es-VE'),
      }
      const next = [nuevo, ...list]
      localStorage.setItem(STORAGE_USERS, JSON.stringify(next))
      return nuevo
    }
    throw err
  }
}

export const actualizarUsuarioAdmin = async (usuarioId, datos) => {
  try {
    const res = await apiClient.patch(`/admin/usuarios/${usuarioId}`, datos)
    return res.data?.usuario || res.data
  } catch (err) {
    if (isDemoSession()) {
      const list = getDemoUsers().map((u) =>
        u.id === usuarioId ? { ...u, ...datos } : u
      )
      localStorage.setItem(STORAGE_USERS, JSON.stringify(list))
      return list.find((u) => u.id === usuarioId)
    }
    throw err
  }
}

export const cambiarEstadoUsuarioAdmin = async (usuarioId, estado) => {
  try {
    const res = await apiClient.patch(`/admin/usuarios/${usuarioId}/estado`, { estado })
    return res.data
  } catch (err) {
    if (isDemoSession()) {
      const list = getDemoUsers().map((u) =>
        u.id === usuarioId ? { ...u, estado } : u
      )
      localStorage.setItem(STORAGE_USERS, JSON.stringify(list))
      return { id: usuarioId, estado_nuevo: estado }
    }
    throw err
  }
}

export const resetPasswordUsuarioAdmin = async (usuarioId) => {
  try {
    const res = await apiClient.post(`/admin/usuarios/${usuarioId}/reset-password`)
    return res.data
  } catch (err) {
    if (isDemoSession()) {
      return { mensaje: 'Contraseña temporal Test1234! asignada (Modo Demo).' }
    }
    throw err
  }
}

export const obtenerTelemetriaAdmin = async () => {
  try {
    const res = await apiClient.get('/admin/telemetria')
    return res.data
  } catch (err) {
    if (isDemoSession()) {
      const users = getDemoUsers()
      return {
        bd_estado: 'modo_demo_local',
        bd_version: 'PostgreSQL (Modo Demo Offline)',
        sesiones_activas: 1,
        usuarios_totales: users.length,
        usuarios_activos: users.filter((u) => u.estado === 'activo').length,
        uptime_servidor: 'Local Preview',
        timestamp: new Date().toISOString(),
      }
    }
    throw err
  }
}

export const listarAuditoriaAdmin = async (params = {}) => {
  try {
    const res = await apiClient.get('/admin/auditoria', { params })
    return getData(res) || []
  } catch (err) {
    if (isDemoSession()) return AUDITORIA_DEMO
    throw err
  }
}

export const obtenerActividadPacientes = async (dias = 30) => {
  const res = await apiClient.get('/admin/actividad-pacientes', { params: { dias } })
  return getData(res)
}
