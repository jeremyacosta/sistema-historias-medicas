// ============================================================
//  src/api/citas.js — Servicios API: Control de Citas (Admisión + Médicos)
//  Soporta sesiones con backend FastAPI y modo local/demo sin bloqueos
// ============================================================

import apiClient, { getData } from './client'

const STORAGE_KEY = 'tudoc_citas_v1'

export const getFechaLocalHoy = () => {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const isDemoSession = () => {
  const token = localStorage.getItem('access_token') || ''
  return token.startsWith('demo-token-')
}

const getDemoBase = () => {
  const hoy = getFechaLocalHoy()
  return [
    {
      id: 'cit-1',
      codigo_cita: 'CIT-2026-00001',
      cedula_paciente: '30047210',
      nombre_paciente: 'Jeremy Acosta',
      numero_historia: 'HPL-2024-00001',
      servicio: 'Sala de Consulta Externa (Adulto)',
      tipo_atencion: 'Primera Vez',
      fecha_cita: hoy,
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
      fecha_cita: hoy,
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
      fecha_cita: hoy,
      hora_cita: '10:00',
      consultorio: 'Consultorio 3 — Traumatología',
      medico_asignado: 'Dr. Héctor Morales',
      motivo_consulta: 'Revisión de placa radiográfica de rodilla derecha',
      triaje: 'III',
      estado: 'En Consulta',
    },
  ]
}

function leerDemo() {
  const hoy = getFechaLocalHoy()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) {
        let actualizado = false
        const saneado = parsed.map((c) => {
          if (['cit-1', 'cit-2', 'cit-3'].includes(c.id) && c.fecha_cita !== hoy && (c.estado === 'En Espera' || c.estado === 'En Consulta')) {
            actualizado = true
            return { ...c, fecha_cita: hoy }
          }
          return c
        })
        if (actualizado) localStorage.setItem(STORAGE_KEY, JSON.stringify(saneado))
        return saneado
      }
    }
  } catch {
    // ignore
  }
  const base = getDemoBase()
  localStorage.setItem(STORAGE_KEY, JSON.stringify(base))
  return base
}

function filtrarLocal(lista, params = {}) {
  let res = [...lista]
  if (params.fecha && params.fecha !== 'TODAS') {
    const target = params.fecha === 'HOY' ? getFechaLocalHoy() : params.fecha
    res = res.filter((c) => c.fecha_cita === target)
  }
  if (params.servicio && params.servicio !== 'TODOS') {
    res = res.filter((c) => (c.servicio || '').toLowerCase().includes(params.servicio.toLowerCase()))
  }
  if (params.estado && params.estado !== 'TODOS') {
    res = res.filter((c) => c.estado === params.estado)
  }
  if (params.q && params.q.trim()) {
    const t = params.q.trim().toLowerCase()
    res = res.filter((c) =>
      (c.nombre_paciente || '').toLowerCase().includes(t) ||
      String(c.cedula_paciente || '').toLowerCase().includes(t) ||
      (c.numero_historia || '').toLowerCase().includes(t) ||
      (c.codigo_cita || '').toLowerCase().includes(t) ||
      (c.consultorio || '').toLowerCase().includes(t)
    )
  }
  return res
}

export const listarCitas = async (params = {}) => {
  if (isDemoSession()) {
    return filtrarLocal(leerDemo(), params)
  }
  const apiParams = { ...params }
  if (apiParams.fecha === 'HOY') {
    apiParams.fecha = getFechaLocalHoy()
  } else if (apiParams.fecha === 'TODAS') {
    delete apiParams.fecha
  }

  try {
    const res = await apiClient.get('/citas/', { params: apiParams })
    return getData(res) || []
  } catch (err) {
    if (!err.response || err.response?.status >= 500) {
      console.warn('[listarCitas] Backend no disponible, usando agenda local:', err.message)
      return filtrarLocal(leerDemo(), params)
    }
    throw err
  }
}

export const crearCita = async (datos) => {
  const crearLocal = () => {
    const lista = leerDemo()
    const fechaCita = datos.fecha_cita || getFechaLocalHoy()
    const anio = String(fechaCita).slice(0, 4) || new Date().getFullYear()
    const nueva = {
      id: `cit-${Date.now()}`,
      codigo_cita: `CIT-${anio}-${String(lista.length + 1).padStart(5, '0')}`,
      ...datos,
      fecha_cita: fechaCita,
      hora_cita: datos.hora_cita || '08:30',
      medico_asignado: datos.medico_asignado || 'Por asignar',
      motivo_consulta: datos.motivo_consulta || 'Control por Consulta Externa',
      estado: 'En Espera',
    }
    const next = [nueva, ...lista]
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    return nueva
  }

  if (isDemoSession()) {
    return crearLocal()
  }

  try {
    const res = await apiClient.post('/citas/', datos)
    return getData(res)
  } catch (err) {
    if (!err.response || err.response?.status >= 500) {
      console.warn('[crearCita] Backend no disponible, guardando cita localmente:', err.message)
      return crearLocal()
    }
    throw err
  }
}

export const cambiarEstadoCita = async (citaId, estado) => {
  const actualizarLocal = () => {
    const next = leerDemo().map((c) => (c.id === citaId ? { ...c, estado } : c))
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    return next.find((c) => c.id === citaId)
  }

  if (isDemoSession()) {
    return actualizarLocal()
  }

  try {
    const res = await apiClient.patch(`/citas/${citaId}/estado`, { estado })
    return getData(res)
  } catch (err) {
    if (!err.response || err.response?.status >= 500) {
      console.warn('[cambiarEstadoCita] Backend no disponible, actualizando cita local:', err.message)
      return actualizarLocal()
    }
    throw err
  }
}
