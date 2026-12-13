// ============================================================
//  src/api/clinico.js — Servicios API: Notas SOAP y Récipes M5
// ============================================================

import apiClient, { getData } from './client'

const isDemoSession = () => {
  const token = localStorage.getItem('access_token') || ''
  return token.startsWith('demo-token-')
}

export const listarNotasEvolucion = async (cedula = '') => {
  try {
    const params = cedula ? { cedula } : {}
    const res = await apiClient.get('/notas/', { params })
    return getData(res) || []
  } catch (err) {
    if (isDemoSession()) return null
    throw err
  }
}

export const crearNotaEvolucion = async (datos) => {
  try {
    const res = await apiClient.post('/notas/', datos)
    return getData(res)
  } catch (err) {
    if (isDemoSession()) return null
    throw err
  }
}

export const listarRecetasBackend = async (cedula = '') => {
  try {
    const params = cedula ? { cedula_paciente: cedula } : {}
    const res = await apiClient.get('/recetas/', { params })
    return getData(res) || []
  } catch (err) {
    if (isDemoSession()) return null
    throw err
  }
}

export const emitirRecetaBackend = async (datos) => {
  try {
    const res = await apiClient.post('/recetas/', datos)
    return getData(res)
  } catch (err) {
    if (isDemoSession()) return null
    throw err
  }
}
