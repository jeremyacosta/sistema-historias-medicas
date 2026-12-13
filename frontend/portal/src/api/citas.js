// ============================================================
//  src/api/citas.js — Servicios API: Control de Citas (Admisión + Médicos)
// ============================================================

import apiClient, { getData } from './client'

const STORAGE_KEY = 'tudoc_citas_v1'

const isDemoSession = () => {
  const token = localStorage.getItem('access_token') || ''
  return token.startsWith('demo-token-')
}

const CITAS_DEMO = [
  {
    id: 'cit-1',
    codigo_cita: 'CIT-2026-00001',
    cedula_paciente: '30047210',
    nombre_paciente: 'Jeremy Acosta',
    numero_historia: 'HPL-2024-00001',
    servicio: 'Sala de Consulta Externa (Adulto)',
    tipo_atencion: 'Primera Vez',
    fecha_cita: new Date().toISOString().split('T')[0],
    hora_cita: '08:30',
    consultorio: 'Consultorio 1 — Medicina Adulto',
    medico_asignado: 'Dr. Héctor Morales',
    motivo_consulta: 'Control post-síndrome febril y evaluación general',
    triaje: 'IV',
    estado: 'En Espera',
  },
  {
    id: 'cit-2',
    codigo_cita: 'CIT-2026-00002',
    cedula_paciente: '29921654',
    nombre_paciente: 'Eli Araujo',
    numero_historia: 'HPL-2024-00002',
    servicio: 'Ginecología',
    tipo_atencion: 'Sucesiva',
    fecha_cita: new Date().toISOString().split('T')[0],
    hora_cita: '09:15',
    consultorio: 'Consultorio 4 — Ginecología',
    medico_asignado: 'Por asignar',
    motivo_consulta: 'Control periódico por consulta externa',
    triaje: 'IV',
    estado: 'En Espera',
  },
  {
    id: 'cit-3',
    codigo_cita: 'CIT-2026-00003',
    cedula_paciente: '5100200',
    nombre_paciente: 'Roberto Pérez',
    numero_historia: 'HPL-2024-00003',
    servicio: 'Traumatología',
    tipo_atencion: 'Sucesiva',
    fecha_cita: new Date().toISOString().split('T')[0],
    hora_cita: '10:00',
    consultorio: 'Consultorio 3 — Traumatología',
    medico_asignado: 'Dr. Héctor Morales',
    motivo_consulta: 'Revisión de placa radiográfica de rodilla derecha',
    triaje: 'III',
    estado: 'En Consulta',
  },
]

function leerDemo() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw)
  } catch {
    // ignore
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(CITAS_DEMO))
  return CITAS_DEMO
}

export const listarCitas = async (params = {}) => {
  try {
    const res = await apiClient.get('/citas/', { params })
    return getData(res) || []
  } catch (err) {
    if (isDemoSession()) {
      let lista = leerDemo()
      if (params.servicio && params.servicio !== 'TODOS') {
        lista = lista.filter((c) => c.servicio.toLowerCase().includes(params.servicio.toLowerCase()))
      }
      if (params.estado && params.estado !== 'TODOS') {
        lista = lista.filter((c) => c.estado === params.estado)
      }
      return lista
    }
    throw err
  }
}

export const crearCita = async (datos) => {
  try {
    const res = await apiClient.post('/citas/', datos)
    return getData(res)
  } catch (err) {
    if (isDemoSession()) {
      const lista = leerDemo()
      const nueva = {
        id: `cit-${Date.now()}`,
        codigo_cita: `CIT-2026-${String(lista.length + 1).padStart(5, '0')}`,
        ...datos,
        fecha_cita: datos.fecha_cita || new Date().toISOString().split('T')[0],
        estado: 'En Espera',
      }
      const next = [nueva, ...lista]
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      return nueva
    }
    throw err
  }
}

export const cambiarEstadoCita = async (citaId, estado) => {
  try {
    const res = await apiClient.patch(`/citas/${citaId}/estado`, { estado })
    return getData(res)
  } catch (err) {
    if (isDemoSession()) {
      const next = leerDemo().map((c) => (c.id === citaId ? { ...c, estado } : c))
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      return next.find((c) => c.id === citaId)
    }
    throw err
  }
}
