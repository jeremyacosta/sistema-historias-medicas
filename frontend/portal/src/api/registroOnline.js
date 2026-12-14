// ============================================================
//  src/api/registroOnline.js — Autorregistro Online de Pacientes
//  Endpoints /api/v1/registro-online/*
// ============================================================

import apiClient, { getData } from './client'

export const registrarPacienteOnline = async (payload) => {
  const res = await apiClient.post('/registro-online/paciente', payload)
  return res.data
}

export const listarSolicitudesOnline = async (estado = 'pendiente') => {
  const res = await apiClient.get('/registro-online/solicitudes', { params: { estado } })
  return getData(res) || []
}

export const aprobarSolicitudOnline = async (solicitudId, observacion = '') => {
  const res = await apiClient.post(`/registro-online/${solicitudId}/aprobar`, { observacion })
  return res.data
}

export const rechazarSolicitudOnline = async (solicitudId, observacion = '') => {
  const res = await apiClient.post(`/registro-online/${solicitudId}/rechazar`, { observacion })
  return res.data
}
