// ============================================================
//  src/api/morbilidad.js — Servicios API: Morbilidad y Control Médico (M3)
//  Instituto Municipal de Salud "Ana Francisca Pérez de León"
//  © 2026 · Jeremy Acosta & Eli Araujo · USM · MPPS DS-7
// ============================================================

import apiClient, { getData } from './client'

const isDemoMode = () => {
  const token = localStorage.getItem('access_token') || ''
  return token.startsWith('demo-token-')
}

const STORAGE_MORB = 'tudoc_demo_morbilidad_v1'

const getStoredMorb = () => {
  try {
    const raw = localStorage.getItem(STORAGE_MORB)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

const calcularResumen = (actividades) => {
  const porServicio = {}
  actividades.forEach((a) => {
    const s = a.servicio || 'Sala de Consulta Externa (Adulto)'
    porServicio[s] = (porServicio[s] || 0) + 1
  })
  return {
    total_atenciones: actividades.length,
    atenciones_hoy: actividades.length,
    servicios_activos: Object.keys(porServicio).length,
    por_servicio: porServicio,
  }
}

/**
 * Registrar una atención clínica en el libro de morbilidad
 */
export const registrarActividadMorbilidad = async (datos) => {
  try {
    const res = await apiClient.post('/morbilidad/', datos)
    return getData(res)
  } catch (err) {
    if (isDemoMode() || !err.response) {
      const list = getStoredMorb()
      const nuevo = {
        id: `morb-${Date.now()}`,
        fecha_atencion: datos.fecha_atencion || new Date().toISOString().split('T')[0],
        hora_atencion: new Date().toTimeString().slice(0, 5),
        servicio: datos.servicio || 'Sala de Consulta Externa (Adulto)',
        tipo_atencion: datos.tipo_atencion || 'consulta_externa',
        diagnostico_cie10: datos.diagnostico_cie10 || 'Z00.0',
        diagnostico_descripcion: datos.diagnostico_descripcion || 'Control médico general',
        observaciones: datos.observaciones || '',
        paciente_cedula: String(datos.paciente_cedula || '').replace(/\D/g, ''),
        paciente_nombre: datos.paciente_nombre || `Paciente C.I. ${datos.paciente_cedula || ''}`,
        medico_nombre: datos.medico_nombre || 'Personal Institucional',
        edad_paciente: datos.edad_paciente || null,
        sexo_paciente: datos.sexo_paciente || null,
      }
      const next = [nuevo, ...list]
      localStorage.setItem(STORAGE_MORB, JSON.stringify(next))
      return nuevo
    }
    throw err
  }
}

/**
 * Chequeo por Día: Obtiene todas las atenciones y estadísticas agregadas para una fecha
 */
export const consultarMorbilidadPorDia = async (params = {}) => {
  try {
    const res = await apiClient.get('/morbilidad/dia', { params })
    return getData(res)
  } catch (err) {
    if (isDemoMode() || !err.response) {
      let actividades = getStoredMorb()
      if (params.fecha) {
        actividades = actividades.filter((a) => a.fecha_atencion === params.fecha)
      }
      if (params.servicio && params.servicio !== 'TODOS') {
        actividades = actividades.filter((a) => a.servicio === params.servicio)
      }
      return {
        actividades,
        estadisticas: calcularResumen(actividades),
      }
    }
    throw err
  }
}

/**
 * Chequeo por Cédula: Consulta el historial de atenciones de un paciente
 */
export const consultarMorbilidadPorPaciente = async (cedula) => {
  const cedulaLimpia = String(cedula).replace(/\D/g, '')
  try {
    const res = await apiClient.get(`/morbilidad/paciente/${cedulaLimpia}`)
    return getData(res)
  } catch (err) {
    if (isDemoMode() || !err.response) {
      const actividades = getStoredMorb().filter(
        (a) => String(a.paciente_cedula).replace(/\D/g, '') === cedulaLimpia
      )
      return {
        paciente: { cedula: cedulaLimpia, nombre: actividades[0]?.paciente_nombre || 'Paciente' },
        actividades,
        total_atenciones: actividades.length,
      }
    }
    throw err
  }
}

/**
 * Control de Actividad del Doctor: Resumen de productividad médica en una fecha
 */
export const consultarResumenDoctor = async (params = {}) => {
  try {
    const res = await apiClient.get('/morbilidad/doctor/resumen', { params })
    return getData(res)
  } catch (err) {
    if (isDemoMode() || !err.response) {
      const actividades = getStoredMorb()
      return {
        actividades,
        estadisticas: calcularResumen(actividades),
      }
    }
    throw err
  }
}

/**
 * Dashboard Epidemiológico de Morbilidad (Día, Semana, Mes, Año)
 * Consolida diagnósticos y patologías desde historias, notas, récipes y morbilidad.
 */
export const obtenerDashboardMorbilidad = async (periodo = 'mes') => {
  const res = await apiClient.get('/morbilidad/dashboard', { params: { periodo } })
  return getData(res)
}
