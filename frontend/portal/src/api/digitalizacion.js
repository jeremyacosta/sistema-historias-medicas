// ============================================================
//  src/api/digitalizacion.js — Cliente API: Digitalización IA
//  Instituto Municipal de Salud Ana Francisca Pérez de León
//  © 2026 · Jeremy Acosta & Eli Araujo · USM · MPPS DS-7
// ============================================================

import apiClient, { getData } from './client'

export const analizarDocumentoIA = async (payload) => {
  const res = await apiClient.post('/digitalizacion/analizar', payload)
  return getData(res)
}

export const guardarDocumentoVerificado = async (payload) => {
  const res = await apiClient.post('/digitalizacion/guardar', payload)
  return getData(res)
}

export const listarDocumentosDigitalizados = async (q = '') => {
  const res = await apiClient.get('/digitalizacion/', { params: q ? { q } : {} })
  return getData(res) || []
}
