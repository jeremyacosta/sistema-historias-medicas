// ============================================================
//  src/modules/admision/DigitalizacionIAPage.jsx
//  Digitalización Inteligente de Historias Físicas (OCR + IA)
//  Motor Híbrido: Tesseract.js (Gratuito) + NLP Clínico / Gemini Vision
//  Flujo Human-in-the-Loop: Escaneo → Extracción → Verificación → BD
//  DISEÑO: "Cosmos Medical" — Clinical Command Center
//  Instituto Municipal de Salud Ana Francisca Pérez de León
//  © 2026 · Jeremy Acosta & Eli Araujo · USM · MPPS DS-7
// ============================================================

import { useState, useEffect, useRef } from 'react'
import { createWorker } from 'tesseract.js'
import {
  analizarDocumentoIA,
  guardarDocumentoVerificado,
  listarDocumentosDigitalizados,
} from '../../api/digitalizacion'
import { ESPECIALIDADES_INSTITUTO } from '../../api/servicios'

// ── SVG Íconos Vectoriales (Cero Emojis) ─────────────────────
const IconScan = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 7V5a2 2 0 012-2h2m10 0h2a2 2 0 012 2v2m0 10v2a2 2 0 01-2 2h-2M7 21H5a2 2 0 01-2-2v-2M7 12h10" />
  </svg>
)
const IconUpload = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
  </svg>
)
const IconSparkles = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
  </svg>
)
const IconCheck = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
  </svg>
)
const IconArchive = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
  </svg>
)

const TIPOS_DOC = [
  'Historia Clínica F-052',
  'Historia de Emergencia F-051',
  'Informe Médico Externo',
  'Récipe Antiguo F-001',
  'Resultado de Laboratorio',
]

const FORM_INICIAL = {
  tipo_documento: 'Historia Clínica F-052',
  cedula: '',
  nombre: '',
  apellido: '',
  fecha_nacimiento: '',
  sexo: 'M',
  telefono_principal: '',
  correo: '',
  direccion: '',
  tipo_sangre: '',
  alergias_conocidas: 'Ninguna conocida',
  nombre_contacto_emergencia: '',
  telefono_emergencia: '',
  servicio: 'Medicina General',
  motivo_consulta: '',
  diagnostico_cie10: '',
  diagnostico_desc: '',
  tratamiento_plan: '',
  fecha_documento: new Date().toISOString().split('T')[0],
}

// Genera una imagen PNG realista de una historia física para probar el OCR real en 1 clic
function generarImagenHistoriaMuestra() {
  const canvas = document.createElement('canvas')
  canvas.width = 900
  canvas.height = 1120
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  ctx.strokeStyle = '#1e293b'
  ctx.lineWidth = 3
  ctx.strokeRect(30, 30, 840, 1060)

  ctx.fillStyle = '#0f172a'
  ctx.font = 'bold 22px Arial'
  ctx.fillText('MINISTERIO DEL PODER POPULAR PARA LA SALUD - MPPS', 90, 80)
  ctx.font = 'bold 18px Arial'
  ctx.fillText('INSTITUTO MUNICIPAL DE SALUD ANA FRANCISCA PEREZ DE LEON', 95, 112)
  ctx.font = 'bold 20px Arial'
  ctx.fillText('HISTORIA CLINICA DE ADMISION - FORMATO 052', 180, 155)

  ctx.beginPath()
  ctx.moveTo(50, 175)
  ctx.lineTo(850, 175)
  ctx.stroke()

  const lineas = [
    'NOMBRES: CARLOS ALBERTO',
    'APELLIDOS: MENDOZA PEREZ',
    'CEDULA: V-19458210',
    'FECHA DE NACIMIENTO: 14/08/1989',
    'SEXO: MASCULINO',
    'TELEFONO: 0414-7823411',
    'CORREO: carlos.mendoza@gmail.com',
    'DIRECCION: Urbanizacion Palo Verde, Calle 4, Petare',
    'TIPO DE SANGRE: O+',
    'ALERGIAS: Penicilina y Ibuprofeno',
    'CONTACTO DE EMERGENCIA: Maria Perez (Madre)',
    'SERVICIO: Medicina Interna',
    'MOTIVO: Cefalea intensa y tension arterial elevada de 2 dias',
    'DIAGNOSTICO: Hipertension Arterial Primaria I10',
    'TRATAMIENTO: Losartan 50mg cada 24 horas y dieta hiposodica',
  ]

  ctx.font = '20px Arial'
  let y = 230
  lineas.forEach((linea) => {
    ctx.fillText(linea, 65, y)
    y += 52
  })

  return canvas.toDataURL('image/png')
}

export default function DigitalizacionIAPage() {
  const fileInputRef = useRef(null)
  const cameraInputRef = useRef(null)

  const [tabActiva, setTabActiva] = useState('escanear') // 'escanear' | 'archivo'
  const [imagenPreview, setImagenPreview] = useState(null)
  const [nombreArchivo, setNombreArchivo] = useState('')
  const [zoom, setZoom] = useState(1)

  // Estados de procesamiento IA/OCR
  const [procesando, setProcesando] = useState(false)
  const [etapaProgreso, setEtapaProgreso] = useState('')
  const [porcentajeProgreso, setPorcentajeProgreso] = useState(0)
  const [motorUsado, setMotorUsado] = useState('')
  const [confianzaOCR, setConfianzaOCR] = useState(0)
  const [textoCrudo, setTextoCrudo] = useState('')
  const [mostrarTextoCrudo, setMostrarTextoCrudo] = useState(false)
  const [camposDetectadosIA, setCamposDetectadosIA] = useState([])

  // Formulario verificable por humano
  const [form, setForm] = useState(FORM_INICIAL)
  const [guardando, setGuardando] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [resultadoGuardado, setResultadoGuardado] = useState(null)

  // Archivo digitalizado
  const [archivoDocs, setArchivoDocs] = useState([])
  const [busquedaArchivo, setBusquedaArchivo] = useState('')
  const [docPreviewModal, setDocPreviewModal] = useState(null)

  const cargarArchivo = async (q = '') => {
    try {
      const list = await listarDocumentosDigitalizados(q)
      setArchivoDocs(Array.isArray(list) ? list : [])
    } catch (err) {
      console.warn('Error cargando archivo digitalizado:', err)
    }
  }

  useEffect(() => {
    if (tabActiva === 'archivo') cargarArchivo(busquedaArchivo)
  }, [tabActiva])

  // Reducir tamaño de imagen para almacenamiento eficiente en BD
  const comprimirImagenDataUrl = (dataUrl, maxW = 1100) =>
    new Promise((resolve) => {
      const img = new Image()
      img.onload = () => {
        const scale = img.width > maxW ? maxW / img.width : 1
        const c = document.createElement('canvas')
        c.width = Math.round(img.width * scale)
        c.height = Math.round(img.height * scale)
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
        resolve(c.toDataURL('image/jpeg', 0.82))
      }
      img.onerror = () => resolve(dataUrl)
      img.src = dataUrl
    })

  // Ejecutar OCR Tesseract.js (gratuito en navegador) + Análisis IA en Backend
  const procesarImagenConIA = async (dataUrlOriginal, archivoNombre) => {
    setErrorMsg('')
    setResultadoGuardado(null)
    setImagenPreview(dataUrlOriginal)
    setNombreArchivo(archivoNombre)
    setZoom(1)
    setProcesando(true)
    setPorcentajeProgreso(10)
    setEtapaProgreso('Preparando motor OCR gratuito (español)...')

    try {
      const imagenComprimida = await comprimirImagenDataUrl(dataUrlOriginal)
      setImagenPreview(imagenComprimida)

      // 1. Correr Tesseract.js en español directamente en el navegador
      let textoExtraido = ''
      let confianza = 0
      try {
        const worker = await createWorker('spa', 1, {
          logger: (m) => {
            if (m.status === 'recognizing text') {
              setEtapaProgreso('Leyendo documento físico con OCR en español...')
              setPorcentajeProgreso(25 + Math.round((m.progress || 0) * 55))
            } else if (m.status) {
              setEtapaProgreso(`Cargando reconocimiento óptico (${m.status})...`)
            }
          },
        })
        const { data } = await worker.recognize(imagenComprimida)
        textoExtraido = data?.text || ''
        confianza = Number(data?.confidence || 0)
        await worker.terminate()
      } catch (ocrErr) {
        console.warn('OCR local reportó advertencia:', ocrErr)
      }

      setPorcentajeProgreso(85)
      setEtapaProgreso('Extrayendo campos clínicos con IA (NLP / Vision)...')

      // 2. Enviar al backend (si tiene GEMINI_API_KEY usa Gemini Vision; si no, NLP Clínico)
      const resIA = await analizarDocumentoIA({
        texto_ocr: textoExtraido,
        imagen_b64: imagenComprimida,
        confianza_ocr: confianza,
        tipo_documento: form.tipo_documento,
      })

      const campos = resIA?.campos || {}
      setTextoCrudo(resIA?.texto_extraido || textoExtraido)
      setMotorUsado(resIA?.motor_ia || 'tesseract_nlp')
      setConfianzaOCR(resIA?.confianza || confianza)

      const detectados = Object.keys(campos).filter((k) => campos[k] && String(campos[k]).trim() !== '')
      setCamposDetectadosIA(detectados)

      setForm((prev) => ({
        ...prev,
        cedula: campos.cedula || prev.cedula,
        nombre: campos.nombre || prev.nombre,
        apellido: campos.apellido || prev.apellido,
        fecha_nacimiento: campos.fecha_nacimiento || prev.fecha_nacimiento,
        sexo: campos.sexo || prev.sexo,
        telefono_principal: campos.telefono_principal || prev.telefono_principal,
        correo: campos.correo || prev.correo,
        direccion: campos.direccion || prev.direccion,
        tipo_sangre: campos.tipo_sangre || prev.tipo_sangre,
        alergias_conocidas: campos.alergias_conocidas || prev.alergias_conocidas,
        nombre_contacto_emergencia: campos.nombre_contacto_emergencia || prev.nombre_contacto_emergencia,
        servicio: campos.servicio || prev.servicio,
        motivo_consulta: campos.motivo_consulta || prev.motivo_consulta,
        diagnostico_cie10: campos.diagnostico_cie10 || prev.diagnostico_cie10,
        diagnostico_desc: campos.diagnostico_desc || prev.diagnostico_desc,
        tratamiento_plan: campos.tratamiento_plan || prev.tratamiento_plan,
      }))

      setPorcentajeProgreso(100)
      setEtapaProgreso('Lectura completada. Verifique los datos extraídos y guarde.')
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || 'Error procesando el documento. Puede completar o corregir los campos manualmente.')
    } finally {
      setProcesando(false)
    }
  }

  const handleArchivoSeleccionado = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        procesarImagenConIA(reader.result, file.name)
      }
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  const handleProbarMuestra = () => {
    const dataUrl = generarImagenHistoriaMuestra()
    procesarImagenConIA(dataUrl, 'Historia_Fisica_Muestra_F052.png')
  }

  const handleGuardarVerificado = async (e) => {
    e.preventDefault()
    if (!form.cedula.trim() || !form.nombre.trim() || !form.apellido.trim()) {
      setErrorMsg('Cédula, Nombres y Apellidos son obligatorios para guardar en el expediente.')
      return
    }
    setGuardando(true)
    setErrorMsg('')
    try {
      const res = await guardarDocumentoVerificado({
        ...form,
        fecha_nacimiento: form.fecha_nacimiento || null,
        fecha_documento: form.fecha_documento || null,
        nombre_archivo: nombreArchivo || 'historia_digitalizada.jpg',
        imagen_b64: imagenPreview,
        texto_ocr_raw: textoCrudo,
        motor_ia: motorUsado || 'tesseract_nlp',
        confianza_ocr: confianzaOCR || 0,
      })
      setResultadoGuardado(res)
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || 'No se pudo guardar el documento verificado.')
    } finally {
      setGuardando(false)
    }
  }

  const limpiarParaNuevo = () => {
    setImagenPreview(null)
    setNombreArchivo('')
    setTextoCrudo('')
    setCamposDetectadosIA([])
    setResultadoGuardado(null)
    setErrorMsg('')
    setForm(FORM_INICIAL)
  }

  const badgeIA = (campo) =>
    camposDetectadosIA.includes(campo) ? (
      <span className="ml-1.5 px-1.5 py-0.5 rounded bg-violet-50 text-violet-700 border border-violet-200 text-[9px] font-black uppercase">
        IA
      </span>
    ) : null

  return (
    <div className="max-w-7xl mx-auto space-y-6">

      {/* ── HEADER COSMOS MEDICAL ── */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-violet-50 text-violet-800 border border-violet-200">
              <span className="w-2 h-2 rounded-full bg-violet-600 animate-pulse" />
              Digitalización IA · OCR Gratuito + Verificación Humana
            </span>
            <span className="text-xs font-mono text-slate-400">PostgreSQL 16 · Archivo Histórico MPPS</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            Escáner Inteligente de Historias Físicas
          </h1>
          <p className="text-xs text-slate-500 max-w-2xl font-medium">
            Suba o fotografíe historias clínicas en papel. La IA lee automáticamente los datos y rellena el formulario para que el operador solo verifique y guarde en PostgreSQL.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setTabActiva('escanear')}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
              tabActiva === 'escanear'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <IconScan /> Escanear Documento
          </button>
          <button
            onClick={() => setTabActiva('archivo')}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
              tabActiva === 'archivo'
                ? 'bg-slate-900 text-white shadow-md'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <IconArchive /> Archivo Digitalizado
          </button>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════
          PESTAÑA 1: ESCANEAR Y VERIFICAR CON IA
      ════════════════════════════════════════════════════════ */}
      {tabActiva === 'escanear' && (
        <>
          {/* Inputs ocultos de archivo y cámara */}
          <input ref={fileInputRef} type="file" accept="image/*" onChange={handleArchivoSeleccionado} className="hidden" />
          <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" onChange={handleArchivoSeleccionado} className="hidden" />

          {/* ZONA DE CARGA INICIAL */}
          {!imagenPreview ? (
            <section className="bg-white rounded-3xl border-2 border-dashed border-slate-300 p-8 sm:p-12 text-center space-y-5 shadow-sm">
              <div className="w-16 h-16 rounded-2xl bg-violet-50 border border-violet-200 text-violet-600 flex items-center justify-center mx-auto">
                <IconScan />
              </div>

              <div className="space-y-1.5 max-w-lg mx-auto">
                <h2 className="text-lg font-black text-slate-900">
                  Cargue una Historia Física, Informe o Récipe
                </h2>
                <p className="text-xs text-slate-500">
                  Compatible con fotografías de celular (JPG/PNG) y documentos escaneados. El motor OCR en español extrae automáticamente los campos para su verificación.
                </p>
              </div>

              <div className="flex items-center justify-center gap-3 flex-wrap pt-2">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-lg shadow-blue-600/20 cursor-pointer"
                >
                  <IconUpload /> Subir Imagen / Escaneo
                </button>
                <button
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-lg shadow-emerald-600/20 cursor-pointer"
                >
                  <IconScan /> Tomar Foto con Cámara
                </button>
                <button
                  onClick={handleProbarMuestra}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-800 border border-violet-200 text-xs font-black cursor-pointer"
                >
                  <IconSparkles /> Probar con Historia de Muestra (Demo IA)
                </button>
              </div>
            </section>
          ) : (
            <div className="space-y-5">
              {/* BARRA DE PROGRESO OCR / IA */}
              {procesando && (
                <div className="bg-white rounded-2xl border border-violet-200 p-4 shadow-sm space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-violet-900">
                    <span className="flex items-center gap-2">
                      <IconSparkles /> {etapaProgreso}
                    </span>
                    <span className="font-mono tabular-nums">{porcentajeProgreso}%</span>
                  </div>
                  <div className="w-full h-2.5 bg-violet-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-blue-600 to-violet-600 transition-all duration-300"
                      style={{ width: `${porcentajeProgreso}%` }}
                    />
                  </div>
                </div>
              )}

              {/* RESULTADO EXITOSO DE GUARDADO */}
              {resultadoGuardado && (
                <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-black uppercase text-emerald-800 flex items-center gap-1.5">
                      <IconCheck /> Documento Verificado y Archivado en PostgreSQL
                    </p>
                    <p className="text-sm font-bold text-emerald-950">
                      Expediente <span className="font-mono">{resultadoGuardado.numero_historia}</span> ({resultadoGuardado.accion_paciente}). El respaldo escaneado y la nota clínica ya están visibles en la Historia Unificada y Morbilidad.
                    </p>
                  </div>
                  <button
                    onClick={limpiarParaNuevo}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex-shrink-0 cursor-pointer"
                  >
                    Escanear Otro Documento
                  </button>
                </div>
              )}

              {errorMsg && (
                <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">
                  {errorMsg}
                </div>
              )}

              {/* ── VISTA DIVIDIDA: DOCUMENTO ORIGINAL (IZQ) ↔ FORMULARIO IA (DER) ── */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">

                {/* IZQUIERDA: VISOR DEL DOCUMENTO ESCANEADO */}
                <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 shadow-sm flex flex-col overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-black text-slate-900 truncate">Documento Original</p>
                      <p className="text-[10px] text-slate-500 font-mono truncate">{nombreArchivo}</p>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.2).toFixed(1))))}
                        className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                      >
                        -
                      </button>
                      <span className="text-[10px] font-mono font-bold text-slate-600 w-10 text-center">
                        {Math.round(zoom * 100)}%
                      </span>
                      <button
                        type="button"
                        onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.2).toFixed(1))))}
                        className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={limpiarParaNuevo}
                        className="px-2.5 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 text-[10px] font-bold text-slate-700 cursor-pointer"
                      >
                        Cambiar
                      </button>
                    </div>
                  </div>

                  <div className="p-4 bg-slate-100/80 overflow-auto max-h-[560px] flex items-start justify-center">
                    <img
                      src={imagenPreview}
                      alt="Documento físico escaneado"
                      style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}
                      className="rounded-xl shadow-md border border-slate-300 transition-transform max-w-full"
                    />
                  </div>

                  {/* Metadata OCR y Texto Crudo */}
                  <div className="p-4 border-t border-slate-200 bg-slate-50/70 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-slate-600">
                        Motor: <span className="font-mono text-violet-700">{motorUsado === 'gemini_vision' ? 'Gemini Vision IA' : 'Tesseract OCR + NLP Clínico'}</span>
                      </span>
                      <span className="font-mono font-black text-emerald-700">
                        Confianza: {Math.round(confianzaOCR)}%
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMostrarTextoCrudo((v) => !v)}
                      className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                    >
                      {mostrarTextoCrudo ? 'Ocultar texto OCR detectado' : 'Ver texto crudo leído por la IA'}
                    </button>
                    {mostrarTextoCrudo && (
                      <pre className="p-2.5 rounded-xl bg-white border border-slate-200 text-[10px] font-mono text-slate-700 whitespace-pre-wrap max-h-40 overflow-y-auto">
                        {textoCrudo || '(Sin texto detectado)'}
                      </pre>
                    )}
                  </div>
                </div>

                {/* DERECHA: FORMULARIO PRELLENADO POR LA IA PARA VERIFICACIÓN HUMANA */}
                <form
                  onSubmit={handleGuardarVerificado}
                  className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6 space-y-5"
                >
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                    <div>
                      <h2 className="text-sm font-black text-slate-900">
                        Verificación Humana de Datos Extraídos
                      </h2>
                      <p className="text-[11px] text-slate-500">
                        Revise y corrija cualquier campo antes de guardar en la base de datos oficial.
                      </p>
                    </div>
                    <select
                      value={form.tipo_documento}
                      onChange={(e) => setForm((f) => ({ ...f, tipo_documento: e.target.value }))}
                      className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                    >
                      {TIPOS_DOC.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>

                  {/* Bloque 1: Identificación del Paciente */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Cédula *{badgeIA('cedula')}</label>
                      <input
                        type="text"
                        required
                        value={form.cedula}
                        onChange={(e) => setForm((f) => ({ ...f, cedula: e.target.value }))}
                        placeholder="19458210"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Nombres *{badgeIA('nombre')}</label>
                      <input
                        type="text"
                        required
                        value={form.nombre}
                        onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Apellidos *{badgeIA('apellido')}</label>
                      <input
                        type="text"
                        required
                        value={form.apellido}
                        onChange={(e) => setForm((f) => ({ ...f, apellido: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Fecha Nacimiento{badgeIA('fecha_nacimiento')}</label>
                      <input
                        type="date"
                        value={form.fecha_nacimiento}
                        onChange={(e) => setForm((f) => ({ ...f, fecha_nacimiento: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Sexo{badgeIA('sexo')}</label>
                      <select
                        value={form.sexo}
                        onChange={(e) => setForm((f) => ({ ...f, sexo: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                      >
                        <option value="M">Masculino (M)</option>
                        <option value="F">Femenino (F)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Tipo de Sangre{badgeIA('tipo_sangre')}</label>
                      <select
                        value={form.tipo_sangre}
                        onChange={(e) => setForm((f) => ({ ...f, tipo_sangre: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                      >
                        <option value="">No especificado</option>
                        {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Teléfono{badgeIA('telefono_principal')}</label>
                      <input
                        type="tel"
                        value={form.telefono_principal}
                        onChange={(e) => setForm((f) => ({ ...f, telefono_principal: e.target.value }))}
                        placeholder="0414-1234567"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Correo{badgeIA('correo')}</label>
                      <input
                        type="email"
                        value={form.correo}
                        onChange={(e) => setForm((f) => ({ ...f, correo: e.target.value }))}
                        placeholder="correo@ejemplo.com"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Contacto Emergencia{badgeIA('nombre_contacto_emergencia')}</label>
                      <input
                        type="text"
                        value={form.nombre_contacto_emergencia}
                        onChange={(e) => setForm((f) => ({ ...f, nombre_contacto_emergencia: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Dirección{badgeIA('direccion')}</label>
                      <input
                        type="text"
                        value={form.direccion}
                        onChange={(e) => setForm((f) => ({ ...f, direccion: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Alergias{badgeIA('alergias_conocidas')}</label>
                      <input
                        type="text"
                        value={form.alergias_conocidas}
                        onChange={(e) => setForm((f) => ({ ...f, alergias_conocidas: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                    </div>
                  </div>

                  {/* Bloque 2: Contenido Clínico Histórico */}
                  <div className="pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Servicio / Especialidad{badgeIA('servicio')}</label>
                      <select
                        value={form.servicio}
                        onChange={(e) => setForm((f) => ({ ...f, servicio: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                      >
                        {ESPECIALIDADES_INSTITUTO.map((esp) => <option key={esp} value={esp}>{esp}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Código CIE-10{badgeIA('diagnostico_cie10')}</label>
                      <input
                        type="text"
                        value={form.diagnostico_cie10}
                        onChange={(e) => setForm((f) => ({ ...f, diagnostico_cie10: e.target.value }))}
                        placeholder="Ej: I10"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono uppercase"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Motivo de Consulta / Antecedente{badgeIA('motivo_consulta')}</label>
                      <input
                        type="text"
                        value={form.motivo_consulta}
                        onChange={(e) => setForm((f) => ({ ...f, motivo_consulta: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Diagnóstico Clínico{badgeIA('diagnostico_desc')}</label>
                      <input
                        type="text"
                        value={form.diagnostico_desc}
                        onChange={(e) => setForm((f) => ({ ...f, diagnostico_desc: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">Tratamiento / Conducta{badgeIA('tratamiento_plan')}</label>
                      <textarea
                        rows={2}
                        value={form.tratamiento_plan}
                        onChange={(e) => setForm((f) => ({ ...f, tratamiento_plan: e.target.value }))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-200">
                    <span className="text-[11px] text-slate-500">
                      Si la cédula ya existe, anexará el documento a su historia; si es nueva, creará su expediente HPL.
                    </span>
                    <button
                      type="submit"
                      disabled={guardando || procesando}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-black shadow-lg shadow-emerald-600/20 flex-shrink-0 cursor-pointer"
                    >
                      <IconCheck />
                      {guardando ? 'Guardando...' : 'Verificar y Guardar en Expediente'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </>
      )}

      {/* ════════════════════════════════════════════════════════
          PESTAÑA 2: ARCHIVO DIGITALIZADO (HISTORIAL DE ESCANEOS)
      ════════════════════════════════════════════════════════ */}
      {tabActiva === 'archivo' && (
        <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70">
            <div>
              <h2 className="text-sm font-black text-slate-900">Repositorio de Documentos Físicos Digitalizados</h2>
              <p className="text-[11px] text-slate-500">Respaldos legales inmutables verificados e integrados a PostgreSQL</p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={busquedaArchivo}
                onChange={(e) => setBusquedaArchivo(e.target.value)}
                placeholder="Buscar por cédula, nombre o historia..."
                className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs bg-white w-60"
              />
              <button
                onClick={() => cargarArchivo(busquedaArchivo)}
                className="px-3.5 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold cursor-pointer"
              >
                Buscar
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500 font-bold">
                  <th className="py-3 px-4">Fecha</th>
                  <th className="py-3 px-4">Paciente / Historia</th>
                  <th className="py-3 px-4">Tipo Documento</th>
                  <th className="py-3 px-4">Diagnóstico Extraído</th>
                  <th className="py-3 px-4">Motor IA</th>
                  <th className="py-3 px-4">Verificado Por</th>
                  <th className="py-3 px-4">Escaneo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {archivoDocs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      Aún no hay documentos físicos digitalizados en el archivo.
                    </td>
                  </tr>
                ) : (
                  archivoDocs.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        {d.creado_en ? new Date(d.creado_en).toLocaleDateString('es-VE') : ''}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-bold text-slate-900">{d.nombre_paciente}</p>
                        <p className="text-[10px] font-mono text-blue-700">V-{d.cedula_paciente} · {d.numero_historia}</p>
                      </td>
                      <td className="py-3 px-4 font-semibold">{d.tipo_documento}</td>
                      <td className="py-3 px-4 max-w-xs truncate">
                        {d.datos_extraidos?.diagnostico_desc || 'Expediente general'}
                        {d.datos_extraidos?.diagnostico_cie10 ? ` (${d.datos_extraidos.diagnostico_cie10})` : ''}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-violet-700">
                        {d.motor_ia === 'gemini_vision' ? 'Gemini Vision' : 'Tesseract + NLP'} ({Math.round(d.confianza_ocr)}%)
                      </td>
                      <td className="py-3 px-4 text-slate-600">{d.verificado_por_nombre}</td>
                      <td className="py-3 px-4">
                        {d.imagen_b64 ? (
                          <button
                            onClick={() => setDocPreviewModal(d)}
                            className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold hover:bg-blue-100 cursor-pointer"
                          >
                            Ver Original
                          </button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Modal Ver Escaneo Original */}
      {docPreviewModal && (
        <div
          onClick={() => setDocPreviewModal(null)}
          className="fixed inset-0 z-[9000] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl"
          >
            <div className="px-5 py-3.5 bg-[#091528] text-white flex items-center justify-between">
              <div>
                <p className="text-xs font-black">{docPreviewModal.tipo_documento} · {docPreviewModal.nombre_paciente}</p>
                <p className="text-[10px] text-slate-400 font-mono">{docPreviewModal.numero_historia} · {docPreviewModal.nombre_archivo}</p>
              </div>
              <button onClick={() => setDocPreviewModal(null)} className="text-slate-300 hover:text-white text-xl font-bold cursor-pointer">×</button>
            </div>
            <div className="p-4 bg-slate-100 overflow-auto flex justify-center">
              <img src={docPreviewModal.imagen_b64} alt="Escaneo original" className="max-w-full rounded-xl shadow" />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
