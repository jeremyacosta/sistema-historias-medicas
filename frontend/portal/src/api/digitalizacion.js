// ============================================================
//  src/api/digitalizacion.js — Cliente API: Digitalización IA
//  Incluye extractor NLP clínico local para funcionar en modo
//  demo/offline cuando el backend FastAPI no esté encendido
//  Instituto Municipal de Salud Ana Francisca Pérez de León
//  © 2026 · Jeremy Acosta & Eli Araujo · USM · MPPS DS-7
// ============================================================

import apiClient, { getData } from './client'
import { registrarPacienteF052 } from './pacientes'

const STORAGE_KEY = 'tudoc_demo_digitalizacion_v1'

const isDemoMode = () => {
  const token = localStorage.getItem('access_token') || ''
  return token.startsWith('demo-token-')
}

function normalizarFechaTexto(textoFecha) {
  if (!textoFecha) return ''
  const mIso = textoFecha.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/)
  if (mIso) {
    const [, y, mo, d] = mIso
    return `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`
  }
  const mLat = textoFecha.match(/(\d{1,2})[-/](\d{1,2})[-/](\d{4})/)
  if (mLat) {
    const [, d, mo, y] = mLat
    return `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`
  }
  return ''
}

function extraerCamposNLPLocal(texto) {
  const t = String(texto || '')
  const buscar = (patrones) => {
    for (const pat of patrones) {
      const m = t.match(pat)
      if (m && m[1]) {
        const clean = m[1].replace(/^[\s:\-|_]+|[\s:\-|_]+$/g, '').split(/\s{2,}|\|/)[0].trim()
        if (clean) return clean
      }
    }
    return ''
  }

  const cedRaw = buscar([
    /(?:c\.?\s*i\.?|c[eé]dula(?:\s+de\s+identidad)?)\s*[:#-]?\s*([VEJPGvejpg]?\s*[-.]?\s*[\d.]{6,12})/i,
    /\b[VEve]\s*-\s*([\d.]{6,11})\b/,
  ])
  const cedula = cedRaw.replace(/\D/g, '')

  let nombre = buscar([/nombres?\s*[:-]\s*([^\n\r]{2,60})/i])
  let apellido = buscar([/apellidos?\s*[:-]\s*([^\n\r]{2,60})/i])
  if (!nombre && !apellido) {
    const comp = buscar([/(?:paciente|titular|nombre\s+completo)\s*[:-]\s*([^\n\r]{3,80})/i])
    if (comp) {
      const partes = comp.split(/\s+/)
      const mitad = Math.floor(partes.length / 2) || 1
      nombre = partes.slice(0, mitad).join(' ')
      apellido = partes.slice(mitad).join(' ')
    }
  }

  const stripStop = (s) => s.replace(/\b(C\.I|CEDULA|CÉDULA|EDAD|SEXO|TELEFONO|TELÉFONO|FECHA)\b.*/i, '').trim()
  nombre = stripStop(nombre)
  apellido = stripStop(apellido)

  const fnacRaw = buscar([/(?:fecha\s+(?:de\s+)?nac(?:imiento)?|f\.?\s*nac\.?)\s*[:-]?\s*([\d/\-]{8,10})/i])
  const fecha_nacimiento = normalizarFechaTexto(fnacRaw)
  const sexoRaw = buscar([/(?:sexo|g[eé]nero)\s*[:-]?\s*([A-Za-zÁÉÍÓÚáéíóú]+)/i])
  const sexo = sexoRaw.toUpperCase().startsWith('F') ? 'F' : 'M'

  const telM = t.match(/\b(0?4(?:12|14|24|16|26)[-\s]?\d{3}[-\s]?\d{4}|0212[-\s]?\d{7})\b/)
  let telefono_principal = ''
  if (telM) {
    let d = telM[1].replace(/\D/g, '')
    if (d.length === 10 && !d.startsWith('0')) d = `0${d}`
    if (d.length >= 11) telefono_principal = `${d.slice(0, 4)}-${d.slice(4, 11)}`
  }

  const mailM = t.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/)
  const correo = mailM ? mailM[1].toLowerCase() : ''

  const sangreM =
    t.match(/(?:tipo\s+de\s+sangre|grupo\s+sangu[ií]neo|sangre)\s*[:-]?\s*((?:AB|A|B|O)\s*[+-])/i) ||
    t.match(/\b((?:AB|A|B|O)[+-])\b/)
  const tipo_sangre = sangreM ? sangreM[1].replace(/\s+/g, '').toUpperCase() : ''

  const alergias_conocidas =
    buscar([/(?:alergias?(?:\s+conocidas)?|antecedentes\s+al[eé]rgicos)\s*[:-]\s*([^\n\r]{2,120})/i]) ||
    'Ninguna conocida'
  const direccion = buscar([/(?:direcci[oó]n(?:\s+actual)?|domicilio)\s*[:-]\s*([^\n\r]{4,140})/i])
  const nombre_contacto_emergencia = buscar([/(?:contacto\s+(?:de\s+)?emergencia|avisar\s+a|familiar)\s*[:-]\s*([^\n\r]{3,100})/i])
  const cieM = t.match(/\b([A-TV-Z]\d{2}(?:\.\d{1,2})?)\b/)
  const diagnostico_cie10 = cieM ? cieM[1].toUpperCase() : ''
  const diagnostico_desc = buscar([/(?:diagn[oó]stico(?:\s+cl[ií]nico|\s+de\s+admisi[oó]n|\s+final)?|impresi[oó]n\s+diagn[oó]stica|dx)\s*[:-]\s*([^\n\r]{3,180})/i])
  const motivo_consulta = buscar([/(?:motivo(?:\s+de\s+consulta|\s+de\s+admisi[oó]n)?|enfermedad\s+actual)\s*[:-]\s*([^\n\r]{3,200})/i])
  const tratamiento_plan = buscar([/(?:tratamiento|plan(?:\s+terap[eé]utico)?|conducta|indicaciones|rp\.?)\s*[:-]\s*([^\n\r]{3,220})/i])
  const servicio = buscar([/(?:servicio|especialidad|departamento)\s*[:-]\s*([^\n\r]{3,80})/i]) || 'Medicina General'

  return {
    campos: {
      cedula,
      nombre,
      apellido,
      fecha_nacimiento,
      sexo,
      telefono_principal,
      correo,
      direccion,
      tipo_sangre,
      alergias_conocidas,
      nombre_contacto_emergencia,
      telefono_emergencia: '',
      servicio,
      motivo_consulta,
      diagnostico_cie10,
      diagnostico_desc,
      tratamiento_plan,
    },
    texto_extraido: t,
    motor_ia: 'tesseract_nlp_local',
  }
}

function leerDemo() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export const analizarDocumentoIA = async (payload) => {
  const localParse = () => ({
    ...extraerCamposNLPLocal(payload?.texto_ocr || ''),
    confianza: payload?.confianza_ocr || 0,
  })

  if (isDemoMode()) return localParse()

  try {
    const res = await apiClient.post('/digitalizacion/analizar', payload)
    return getData(res)
  } catch (err) {
    if (!err.response || err.response?.status >= 500) {
      return localParse()
    }
    throw err
  }
}

export const guardarDocumentoVerificado = async (payload) => {
  const guardarLocal = async () => {
    const pac = await registrarPacienteF052({
      cedula: payload.cedula,
      nombres: payload.nombre,
      apellidos: payload.apellido,
      fecha_nacimiento: payload.fecha_nacimiento || '1990-01-01',
      sexo: payload.sexo || 'M',
      telefono_principal: payload.telefono_principal,
      correo: payload.correo,
      direccion: payload.direccion,
      tipo_sangre: payload.tipo_sangre,
      alergias_conocidas: payload.alergias_conocidas,
      nombre_contacto_emergencia: payload.nombre_contacto_emergencia,
      telefono_emergencia: payload.telefono_emergencia,
      servicio: payload.servicio,
      motivo_admision: payload.motivo_consulta,
      diagnostico_admision: payload.diagnostico_desc,
    })
    const lista = leerDemo()
    const item = {
      id: `dig-${Date.now()}`,
      cedula_paciente: payload.cedula,
      nombre_paciente: `${payload.nombre} ${payload.apellido}`.trim(),
      numero_historia: pac.numero_historia,
      tipo_documento: payload.tipo_documento,
      nombre_archivo: payload.nombre_archivo,
      motor_ia: payload.motor_ia || 'tesseract_nlp',
      confianza_ocr: payload.confianza_ocr || 0,
      estado: 'verificado',
      creado_en: new Date().toISOString(),
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify([item, ...lista]))
    return {
      documento: item,
      numero_historia: pac.numero_historia,
      paciente_nuevo: true,
      mensaje: 'Documento digitalizado y verificado localmente en el expediente.',
    }
  }

  if (isDemoMode()) return guardarLocal()

  try {
    const res = await apiClient.post('/digitalizacion/guardar', payload)
    return getData(res)
  } catch (err) {
    if (!err.response || err.response?.status >= 500) {
      return guardarLocal()
    }
    throw err
  }
}

export const listarDocumentosDigitalizados = async (q = '') => {
  const filtrarLocal = () => {
    const lista = leerDemo()
    if (!q.trim()) return lista
    const t = q.trim().toLowerCase()
    return lista.filter((d) =>
      (d.nombre_paciente || '').toLowerCase().includes(t) ||
      String(d.cedula_paciente || '').includes(t) ||
      (d.numero_historia || '').toLowerCase().includes(t)
    )
  }

  if (isDemoMode()) return filtrarLocal()

  try {
    const res = await apiClient.get('/digitalizacion/', { params: q ? { q } : {} })
    return getData(res) || []
  } catch (err) {
    if (!err.response || err.response?.status >= 500) {
      return filtrarLocal()
    }
    throw err
  }
}
