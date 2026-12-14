// ============================================================
//  src/api/registroOnline.js — Autorregistro Online de Pacientes
//  Endpoints /api/v1/registro-online/* con respaldo local demo
// ============================================================

import apiClient, { getData } from './client'
import { registrarPacienteF052 } from './pacientes'

const STORAGE_KEY = 'tudoc_demo_registro_online_v1'

const isDemoMode = () => {
  const token = localStorage.getItem('access_token') || ''
  return token.startsWith('demo-token-')
}

function leerDemo() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export const registrarPacienteOnline = async (payload) => {
  try {
    const res = await apiClient.post('/registro-online/paciente', payload)
    return res.data
  } catch (err) {
    if (!err.response || err.response?.status >= 500) {
      const lista = leerDemo()
      const sol = {
        id: `sol-${Date.now()}`,
        cedula: String(payload.cedula || '').replace(/\D/g, ''),
        nombre: payload.nombre || '',
        apellido: payload.apellido || '',
        nombre_completo: `${payload.nombre || ''} ${payload.apellido || ''}`.trim(),
        fecha_nacimiento: payload.fecha_nacimiento || '1990-01-01',
        sexo: payload.sexo || 'M',
        telefono: payload.telefono || '',
        email: payload.email || '',
        direccion: payload.direccion || '',
        foto_cedula_b64: payload.foto_cedula_b64 || null,
        motivo_teleconsulta: payload.motivo_teleconsulta || '',
        ip_origen: '127.0.0.1',
        estado: 'pendiente',
        creado_en: new Date().toISOString(),
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify([sol, ...lista]))
      return {
        status: 'success',
        data: sol,
        message: 'Solicitud registrada en bandeja de verificación de Admisión (Modo Local).',
      }
    }
    throw err
  }
}

export const listarSolicitudesOnline = async (estado = 'pendiente') => {
  const filtrarLocal = () => {
    const lista = leerDemo()
    if (!estado || estado === 'todas') return lista
    return lista.filter((s) => s.estado === estado)
  }

  if (isDemoMode()) return filtrarLocal()

  try {
    const res = await apiClient.get('/registro-online/solicitudes', { params: { estado } })
    return getData(res) || []
  } catch (err) {
    if (!err.response || err.response?.status >= 500) {
      return filtrarLocal()
    }
    throw err
  }
}

export const aprobarSolicitudOnline = async (solicitudId, observacion = '') => {
  const aprobarLocal = async () => {
    const lista = leerDemo()
    const sol = lista.find((s) => s.id === solicitudId)
    if (!sol) throw new Error('Solicitud no encontrada.')
    const pac = await registrarPacienteF052({
      cedula: sol.cedula,
      nombres: sol.nombre,
      apellidos: sol.apellido,
      fecha_nacimiento: sol.fecha_nacimiento,
      sexo: sol.sexo,
      telefono_principal: sol.telefono,
      correo: sol.email,
      direccion: sol.direccion,
      motivo_admision: sol.motivo_teleconsulta || 'Autorregistro Online validado en Admisión',
    })
    const next = lista.map((s) =>
      s.id === solicitudId
        ? { ...s, estado: 'aprobada', observacion_revision: observacion, numero_historia: pac.numero_historia }
        : s
    )
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    return {
      status: 'success',
      message: `Paciente verificado y aprobado (${pac.numero_historia}).`,
    }
  }

  if (isDemoMode()) return aprobarLocal()

  try {
    const res = await apiClient.post(`/registro-online/${solicitudId}/aprobar`, { observacion })
    return res.data
  } catch (err) {
    if (!err.response || err.response?.status >= 500) {
      return aprobarLocal()
    }
    throw err
  }
}

export const rechazarSolicitudOnline = async (solicitudId, observacion = '') => {
  const rechazarLocal = () => {
    const lista = leerDemo()
    const next = lista.map((s) =>
      s.id === solicitudId
        ? { ...s, estado: 'rechazada', observacion_revision: observacion }
        : s
    )
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    return {
      status: 'success',
      message: 'Solicitud rechazada y purgada de la cola.',
    }
  }

  if (isDemoMode()) return rechazarLocal()

  try {
    const res = await apiClient.post(`/registro-online/${solicitudId}/rechazar`, { observacion })
    return res.data
  } catch (err) {
    if (!err.response || err.response?.status >= 500) {
      return rechazarLocal()
    }
    throw err
  }
}
