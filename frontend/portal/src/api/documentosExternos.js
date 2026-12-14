// ============================================================
//  src/api/documentosExternos.js
//  Documentos y escaneos subidos directamente por el paciente
//  Regla: Todo documento subido fuera de entidad medica nace
//  con estado 'pendiente_verificacion'.
// ============================================================

import apiClient, { getData } from './client'

const STORAGE_DOCS_EXT = 'tudoc_demo_docs_externos_v1'

export const TIPOS_DOCUMENTO_EXTERNO = [
  'Informe Médico Externo',
  'Resultado de Laboratorio',
  'Estudio de Imagen / RX',
  'Récipe Externo',
  'Epicrisis Externa',
  'Otro Documento',
]

export const ESTADO_VERIFICACION_CONFIG = {
  pendiente_verificacion: {
    label: 'PENDIENTE POR VERIFICAR',
    corto: 'Pendiente por verificar',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
    dotColor: '#D97706',
    avisoClinico:
      'Documento subido por el paciente (origen externo). No ha sido validado por personal médico; revise su autenticidad antes de tomar decisiones clínicas.',
  },
  verificado_medico: {
    label: 'VERIFICADO POR MÉDICO',
    corto: 'Verificado',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    dotColor: '#059669',
    avisoClinico:
      'Documento externo revisado y validado clínicamente por personal médico del Instituto.',
  },
  observado_no_confiable: {
    label: 'OBSERVADO / NO CONFIABLE',
    corto: 'Observado / No válido',
    badgeClass: 'bg-rose-100 text-rose-900 border-rose-300',
    dotColor: '#DC2626',
    avisoClinico:
      'El médico revisó este documento y determinó que es ilegible, incompleto o no confiable.',
  },
}

const isDemoMode = () => {
  const token = localStorage.getItem('access_token') || ''
  return token.startsWith('demo-token-')
}

// SVG didáctico en Base64 para demostrar escaneo externo en modo offline
const DEMO_SCAN_DATA_URL =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="520" viewBox="0 0 800 520">
  <rect width="800" height="520" fill="#f8fafc"/>
  <rect x="30" y="30" width="740" height="460" rx="16" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
  <rect x="30" y="30" width="740" height="72" rx="16" fill="#fef3c7"/>
  <text x="56" y="64" font-family="Arial, sans-serif" font-size="18" font-weight="bold" fill="#92400e">LABORATORIO PARTICULAR EXTERNO (FUERA DEL INSTITUTO)</text>
  <text x="56" y="88" font-family="Arial, sans-serif" font-size="13" fill="#b45309">Documento escaneado y cargado directamente por el paciente — Pendiente por verificar</text>
  <text x="56" y="145" font-family="Arial, sans-serif" font-size="16" font-weight="bold" fill="#0f172a">PERFIL HEMATOLÓGICO Y QUÍMICA SANGUÍNEA</text>
  <line x1="56" y1="162" x2="740" y2="162" stroke="#e2e8f0" stroke-width="2"/>
  <text x="56" y="200" font-family="Consolas, monospace" font-size="15" fill="#334155">Hemoglobina ............ 13.8 g/dL     (Ref: 12.0 - 16.5)</text>
  <text x="56" y="236" font-family="Consolas, monospace" font-size="15" fill="#334155">Hematocrito ............ 41.2 %        (Ref: 37.0 - 48.0)</text>
  <text x="56" y="272" font-family="Consolas, monospace" font-size="15" fill="#334155">Leucocitos ............. 8,400 /mm3    (Ref: 4,500 - 11,000)</text>
  <text x="56" y="308" font-family="Consolas, monospace" font-size="15" fill="#334155">Glicemia en Ayunas ..... 94 mg/dL      (Ref: 70 - 105)</text>
  <text x="56" y="344" font-family="Consolas, monospace" font-size="15" fill="#334155">Creatinina ............. 0.92 mg/dL    (Ref: 0.70 - 1.20)</text>
  <rect x="56" y="390" width="684" height="68" rx="10" fill="#fffbeb" stroke="#fcd34d"/>
  <text x="74" y="420" font-family="Arial, sans-serif" font-size="13" font-weight="bold" fill="#92400e">ESTADO: PENDIENTE POR VERIFICAR</text>
  <text x="74" y="442" font-family="Arial, sans-serif" font-size="12" fill="#78350f">Debe ser cotejado y aprobado por un médico tratante antes de usarse en consulta.</text>
</svg>
`)

const DOCS_DEMO_INICIALES = [
  {
    id: 'ext-demo-001',
    codigo_documento: 'EXT-2026-00001',
    cedula_paciente: '30047210',
    numero_historia: 'HPL-2026-00001',
    titulo: 'Perfil 20 — Laboratorio Particular Externo',
    tipo_documento: 'Resultado de Laboratorio',
    entidad_origen: 'Laboratorio Clínico Privado La California (Externo)',
    fecha_documento: '2026-12-05',
    notas_paciente: 'Examen que me realicé por fuera antes de venir a consulta.',
    nombre_archivo: 'perfil20_escaneado.png',
    mime_type: 'image/svg+xml',
    archivo_base64: DEMO_SCAN_DATA_URL,
    origen_carga: 'externo_paciente',
    estado_verificacion: 'pendiente_verificacion',
    verificado_por_nombre: '',
    observacion_medica: '',
    fecha_verificacion: '',
    subido_en: '05/12/2026 09:15',
  },
]

const leerDocsDemo = () => {
  try {
    const raw = localStorage.getItem(STORAGE_DOCS_EXT)
    if (!raw) {
      localStorage.setItem(STORAGE_DOCS_EXT, JSON.stringify(DOCS_DEMO_INICIALES))
      return DOCS_DEMO_INICIALES
    }
    return JSON.parse(raw)
  } catch {
    return DOCS_DEMO_INICIALES
  }
}

const guardarDocsDemo = (lista) => {
  localStorage.setItem(STORAGE_DOCS_EXT, JSON.stringify(lista))
}

/**
 * Procesa una imagen (comprimiéndola a JPEG ligero) o un PDF (hasta 3 MB)
 * para enviarlo de forma eficiente a almacenamiento en la nube.
 */
export const prepararArchivoExterno = (file) =>
  new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No se seleccionó ningún archivo.'))
      return
    }

    if (file.type === 'application/pdf') {
      if (file.size > 3 * 1024 * 1024) {
        reject(new Error('El archivo PDF supera el límite de 3 MB.'))
        return
      }
      const reader = new FileReader()
      reader.onload = () =>
        resolve({
          archivo_base64: reader.result,
          mime_type: 'application/pdf',
          nombre_archivo: file.name || 'documento.pdf',
        })
      reader.onerror = () => reject(new Error('No se pudo leer el archivo PDF.'))
      reader.readAsDataURL(file)
      return
    }

    if (!file.type.startsWith('image/')) {
      reject(new Error('Formato inválido. Sube una imagen (JPG, PNG, WEBP) o un archivo PDF.'))
      return
    }

    const objectUrl = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      try {
        const maxW = 1400
        const scale = img.width > maxW ? maxW / img.width : 1
        const w = Math.round(img.width * scale)
        const h = Math.round(img.height * scale)

        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, w, h)
        ctx.drawImage(img, 0, 0, w, h)

        const dataUrl = canvas.toDataURL('image/jpeg', 0.8)
        resolve({
          archivo_base64: dataUrl,
          mime_type: 'image/jpeg',
          nombre_archivo: file.name || `escaneo_${Date.now()}.jpg`,
        })
      } catch (e) {
        reject(e)
      } finally {
        URL.revokeObjectURL(objectUrl)
      }
    }
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('No se pudo procesar la imagen seleccionada.'))
    }
    img.src = objectUrl
  })

/**
 * Paciente: lista todos sus documentos externos cargados en su historia.
 */
export const listarMisDocumentosExternos = async (cedulaFallback = '') => {
  try {
    const res = await apiClient.get('/documentos-externos/mis-documentos')
    return getData(res) || []
  } catch (err) {
    if (isDemoMode() || !err.response) {
      const cedLimpia = String(cedulaFallback || '').replace(/\D/g, '')
      const todos = leerDocsDemo()
      return cedLimpia
        ? todos.filter((d) => String(d.cedula_paciente).replace(/\D/g, '') === cedLimpia)
        : todos
    }
    throw err
  }
}

/**
 * Paciente: sube un nuevo archivo/escaneo externo (siempre inicia pendiente_verificacion).
 */
export const subirDocumentoExternoPaciente = async (datos, cedulaFallback = '', historiaFallback = '') => {
  try {
    const res = await apiClient.post('/documentos-externos/mis-documentos', datos)
    return getData(res)
  } catch (err) {
    if (isDemoMode() || !err.response) {
      const lista = leerDocsDemo()
      const cedLimpia = String(cedulaFallback || '30047210').replace(/\D/g, '')
      const nuevo = {
        id: `ext-${Date.now()}`,
        codigo_documento: `EXT-2026-${String(lista.length + 1).padStart(5, '0')}`,
        cedula_paciente: cedLimpia,
        numero_historia: historiaFallback || 'HPL-2026-00001',
        titulo: datos.titulo,
        tipo_documento: datos.tipo_documento,
        entidad_origen: datos.entidad_origen || 'Centro / Laboratorio Externo',
        fecha_documento: datos.fecha_documento || new Date().toISOString().split('T')[0],
        notas_paciente: datos.notas_paciente || '',
        nombre_archivo: datos.nombre_archivo || 'documento_escaneado.jpg',
        mime_type: datos.mime_type,
        archivo_base64: datos.archivo_base64,
        // Regla obligatoria: todo archivo del paciente nace pendiente por verificar
        origen_carga: 'externo_paciente',
        estado_verificacion: 'pendiente_verificacion',
        verificado_por_nombre: '',
        observacion_medica: '',
        fecha_verificacion: '',
        subido_en:
          new Date().toLocaleDateString('es-VE') +
          ' ' +
          new Date().toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' }),
      }
      guardarDocsDemo([nuevo, ...lista])
      return nuevo
    }
    throw err
  }
}

/**
 * Paciente: retira un documento propio que siga pendiente por verificar.
 */
export const eliminarMiDocumentoExterno = async (docId) => {
  try {
    const res = await apiClient.delete(`/documentos-externos/mis-documentos/${docId}`)
    return res.data
  } catch (err) {
    if (isDemoMode() || !err.response) {
      const lista = leerDocsDemo()
      const target = lista.find((d) => d.id === docId)
      if (target && target.estado_verificacion !== 'pendiente_verificacion') {
        throw new Error('No se puede eliminar un documento ya revisado por un médico.')
      }
      guardarDocsDemo(lista.filter((d) => d.id !== docId))
      return { status: 'success' }
    }
    throw err
  }
}

/**
 * Médico: lista los documentos externos del paciente en el Historial Clínico Unificado.
 */
export const listarDocumentosExternosPaciente = async (cedula) => {
  const cedLimpia = String(cedula || '').replace(/\D/g, '')
  if (!cedLimpia) return []
  try {
    const res = await apiClient.get(`/documentos-externos/paciente/${cedLimpia}`)
    return getData(res) || []
  } catch (err) {
    if (isDemoMode() || !err.response) {
      return leerDocsDemo().filter(
        (d) => String(d.cedula_paciente).replace(/\D/g, '') === cedLimpia
      )
    }
    throw err
  }
}

/**
 * Médico: verifica u observa un documento externo subido por el paciente.
 */
export const verificarDocumentoExternoMedico = async (
  docId,
  estado_verificacion,
  observacion_medica = '',
  nombreMedicoFallback = 'Dr. Médico Tratante'
) => {
  try {
    const res = await apiClient.patch(`/documentos-externos/${docId}/verificar`, {
      estado_verificacion,
      observacion_medica,
    })
    return getData(res)
  } catch (err) {
    if (isDemoMode() || !err.response) {
      const lista = leerDocsDemo()
      const ahora =
        new Date().toLocaleDateString('es-VE') +
        ' ' +
        new Date().toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' })
      let actualizado = null
      const next = lista.map((d) => {
        if (d.id !== docId) return d
        actualizado = {
          ...d,
          estado_verificacion,
          verificado_por_nombre: nombreMedicoFallback,
          observacion_medica,
          fecha_verificacion: ahora,
        }
        return actualizado
      })
      guardarDocsDemo(next)
      return actualizado
    }
    throw err
  }
}
