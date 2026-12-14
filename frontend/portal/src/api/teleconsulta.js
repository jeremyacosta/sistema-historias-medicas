// ============================================================
//  src/api/teleconsulta.js — Cliente API: Teleasistencia M6
//  Conectado 100% a PostgreSQL (/api/v1/teleconsulta)
//  Instituto Municipal de Salud Ana Francisca Pérez de León
//  © 2026 · Jeremy Acosta & Eli Araujo · USM · MPPS DS-7
// ============================================================

import apiClient from './client'

export const listarTeleconsultas = async () => {
  const res = await apiClient.get('/teleconsulta/')
  return Array.isArray(res.data) ? res.data : (res.data?.data || [])
}

export const obtenerDetalleTeleconsulta = async (citaId) => {
  const res = await apiClient.get(`/teleconsulta/${citaId}`)
  return res.data?.data || res.data
}

export const crearTeleconsulta = async (payload) => {
  const res = await apiClient.post('/teleconsulta/', payload)
  return res.data?.data || res.data
}

export const activarSalaTeleconsulta = async (citaId) => {
  const res = await apiClient.patch(`/teleconsulta/${citaId}/asignar`)
  return res.data?.data || res.data
}

export const enviarMensajeTeleconsulta = async (citaId, texto) => {
  const res = await apiClient.post(`/teleconsulta/${citaId}/mensajes`, { texto })
  return res.data?.data || res.data
}

export const listarMensajesTeleconsulta = async (citaId) => {
  const res = await apiClient.get(`/teleconsulta/${citaId}/mensajes`)
  return Array.isArray(res.data) ? res.data : (res.data?.data || [])
}

export const concluirTeleconsulta = async (citaId, payload) => {
  const res = await apiClient.patch(`/teleconsulta/${citaId}/concluir`, payload)
  return res.data?.data || res.data
}
