// ============================================================
//  src/components/paciente/SeccionDocumentosExternosPaciente.jsx
//  Control Total del Paciente sobre su Historia Clínica:
//  Permite escanear con cámara (en vivo o móvil) y subir PDFs o
//  fotos de estudios externos al Instituto. Todo archivo cargado
//  por el paciente nace marcado como PENDIENTE POR VERIFICAR.
// ============================================================

import { useState, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import {
  TIPOS_DOCUMENTO_EXTERNO,
  ESTADO_VERIFICACION_CONFIG,
  prepararArchivoExterno,
  listarMisDocumentosExternos,
  subirDocumentoExternoPaciente,
  eliminarMiDocumentoExterno,
} from '../../api/documentosExternos'
import VisorDocumentoExternoModal from '../historias/VisorDocumentoExternoModal'

const IconCamera = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
  </svg>
)

const IconUpload = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
  </svg>
)

export default function SeccionDocumentosExternosPaciente({ cedula, historia }) {
  const [documentos, setDocumentos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [modalSubirAbierto, setModalSubirAbierto] = useState(false)
  const [modalCamaraAbierto, setModalCamaraAbierto] = useState(false)
  const [docParaVer, setDocParaVer] = useState(null)

  // Estado del formulario de carga
  const [titulo, setTitulo] = useState('')
  const [tipoDocumento, setTipoDocumento] = useState(TIPOS_DOCUMENTO_EXTERNO[0])
  const [entidadOrigen, setEntidadOrigen] = useState('')
  const [fechaDocumento, setFechaDocumento] = useState(new Date().toISOString().split('T')[0])
  const [notasPaciente, setNotasPaciente] = useState('')
  const [archivoListo, setArchivoListo] = useState(null)
  const [errorForm, setErrorForm] = useState('')
  const [guardando, setGuardando] = useState(false)

  // Camara en vivo
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const [errorCamara, setErrorCamara] = useState('')
  const [modoDocumentoBN, setModoDocumentoBN] = useState(false)
  const fileInputRef = useRef(null)
  const captureInputRef = useRef(null)

  const cargarDocs = useCallback(async () => {
    setCargando(true)
    try {
      const lista = await listarMisDocumentosExternos(cedula)
      setDocumentos(Array.isArray(lista) ? lista : [])
    } catch {
      setDocumentos([])
    } finally {
      setCargando(false)
    }
  }, [cedula])

  useEffect(() => {
    cargarDocs()
  }, [cargarDocs])

  const detenerCamara = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => detenerCamara()
  }, [detenerCamara])

  const abrirModalArchivo = () => {
    setErrorForm('')
    setArchivoListo(null)
    setTitulo('')
    setEntidadOrigen('')
    setNotasPaciente('')
    setModalSubirAbierto(true)
  }

  const abrirEscanerCamara = async () => {
    setErrorCamara('')
    setErrorForm('')
    setModalCamaraAbierto(true)
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorCamara('Tu navegador no permite cámara en vivo. Usa el botón "Tomar Foto / Seleccionar Imagen".')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
      }
    } catch {
      setErrorCamara('No se detectó cámara activa o no se concedió permiso. Puedes capturar con foto desde tu equipo.')
    }
  }

  const capturarDesdeCamara = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    if (modoDocumentoBN) {
      ctx.filter = 'grayscale(100%) contrast(145%) brightness(105%)'
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82)

    detenerCamara()
    setModalCamaraAbierto(false)
    setArchivoListo({
      archivo_base64: dataUrl,
      mime_type: 'image/jpeg',
      nombre_archivo: `escaneo_camara_${new Date().toISOString().slice(0, 10)}.jpg`,
    })
    setModalSubirAbierto(true)
  }

  const handleSeleccionArchivo = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setErrorForm('')
    try {
      const preparado = await prepararArchivoExterno(file)
      setArchivoListo(preparado)
      if (!titulo.trim()) {
        setTitulo(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '))
      }
      if (!modalSubirAbierto) {
        setModalSubirAbierto(true)
      }
      if (modalCamaraAbierto) {
        detenerCamara()
        setModalCamaraAbierto(false)
      }
    } catch (err) {
      setErrorForm(err.message)
    }
  }

  const handleGuardarDocumento = async (e) => {
    e.preventDefault()
    if (!archivoListo) {
      setErrorForm('Debes adjuntar o escanear un documento (imagen o PDF).')
      return
    }
    if (!titulo.trim()) {
      setErrorForm('Indica un título descriptivo para identificar este documento en tu historia.')
      return
    }
    setGuardando(true)
    setErrorForm('')
    try {
      await subirDocumentoExternoPaciente(
        {
          titulo: titulo.trim(),
          tipo_documento: tipoDocumento,
          entidad_origen: entidadOrigen.trim() || 'Centro / Laboratorio Externo',
          fecha_documento: fechaDocumento,
          notas_paciente: notasPaciente.trim(),
          nombre_archivo: archivoListo.nombre_archivo,
          mime_type: archivoListo.mime_type,
          archivo_base64: archivoListo.archivo_base64,
        },
        cedula,
        historia
      )
      setModalSubirAbierto(false)
      setArchivoListo(null)
      await cargarDocs()
    } catch (err) {
      setErrorForm(err.response?.data?.detail || err.message || 'Error al guardar el documento.')
    } finally {
      setGuardando(false)
    }
  }

  const handleRetirar = async (docId) => {
    try {
      await eliminarMiDocumentoExterno(docId)
      await cargarDocs()
    } catch (err) {
      alert(err.message || 'No se pudo retirar este documento.')
    }
  }

  const pendientesCount = documentos.filter((d) => d.estado_verificacion === 'pendiente_verificacion').length

  return (
    <section className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm space-y-5 animate-fadeIn">
      {/* Encabezado */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-black uppercase tracking-widest bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-0.5 rounded-full">
              Control de Historia por el Paciente · Origen Externo
            </span>
            {pendientesCount > 0 && (
              <span className="text-[10px] font-black uppercase bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-0.5 rounded-full">
                {pendientesCount} Pendiente por verificar
              </span>
            )}
          </div>
          <h2 className="text-base font-black text-slate-900 mt-1.5">
            Documentos Clínicos Externos y Escaneos en tu Historia
          </h2>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Escanea con cámara o sube informes, récipes, exámenes y placas obtenidas fuera del Instituto para centralizar toda tu historia médica.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={abrirEscanerCamara}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black shadow-sm cursor-pointer transition-colors"
          >
            <IconCamera />
            Escanear Documento
          </button>
          <button
            onClick={abrirModalArchivo}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-600 text-emerald-800 bg-emerald-50 hover:bg-emerald-100 text-xs font-black cursor-pointer transition-colors"
          >
            <IconUpload />
            Subir Archivo (PDF / Foto)
          </button>
        </div>
      </div>

      {/* Inputs ocultos */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,application/pdf"
        className="hidden"
        onChange={handleSeleccionArchivo}
      />
      <input
        ref={captureInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleSeleccionArchivo}
      />

      {/* Aviso Clinico Obligatorio */}
      <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-950 flex items-start gap-3">
        <span className="w-2.5 h-2.5 rounded-full bg-amber-500 mt-1 flex-shrink-0" />
        <div>
          <p className="font-black uppercase text-[11px] text-amber-900">
            Regla de Confiabilidad Médica (Origen No Institucional)
          </p>
          <p className="mt-0.5 leading-relaxed text-amber-900/90">
            Todo documento subido o escaneado directamente por ti se anexa con etiqueta{' '}
            <strong>PENDIENTE POR VERIFICAR</strong>. Esto indica claramente al personal médico que no proviene de una entidad médica del Instituto y debe ser revisado antes de confiar clínicamente en su contenido.
          </p>
        </div>
      </div>

      {/* Listado de documentos externos */}
      {cargando ? (
        <p className="text-xs text-slate-400 py-6 text-center">Cargando documentos externos...</p>
      ) : documentos.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center space-y-2">
          <p className="text-sm font-bold text-slate-700">No has subido documentos externos todavía</p>
          <p className="text-xs text-slate-500">
            Usa <strong>Escanear Documento</strong> o <strong>Subir Archivo</strong> para incorporar estudios o informes realizados en otros centros.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {documentos.map((doc) => {
            const est =
              ESTADO_VERIFICACION_CONFIG[doc.estado_verificacion] ||
              ESTADO_VERIFICACION_CONFIG.pendiente_verificacion
            return (
              <div
                key={doc.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 hover:shadow-xs transition-shadow flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-mono text-[10px] font-black bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                      {doc.codigo_documento}
                    </span>
                    <span className={`inline-flex items-center gap-1.5 text-[10px] font-black px-2.5 py-0.5 rounded-full border ${est.badgeClass}`}>
                      <span className="w-1.5 h-1.5 rounded-full" style={{ background: est.dotColor }} />
                      {est.label}
                    </span>
                  </div>

                  <div>
                    <h4 className="text-sm font-black text-slate-900">{doc.titulo}</h4>
                    <p className="text-[11px] text-slate-600 font-medium mt-0.5">
                      {doc.tipo_documento} · {doc.entidad_origen}
                    </p>
                    <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                      Fecha estudio: {doc.fecha_documento} · Cargado: {doc.subido_en}
                    </p>
                  </div>

                  {doc.estado_verificacion === 'pendiente_verificacion' && (
                    <p className="text-[11px] text-amber-900 bg-amber-50/80 border border-amber-200 rounded-xl px-3 py-2 font-medium">
                      Archivo aportado por el paciente. Debe ser verificado por un médico antes de utilizarse clínicamente.
                    </p>
                  )}

                  {doc.observacion_medica && (
                    <p className="text-[11px] text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                      <strong>Observación médica ({doc.verificado_por_nombre}):</strong> {doc.observacion_medica}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <button
                    onClick={() => setDocParaVer(doc)}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer transition-colors"
                  >
                    Ver Documento
                  </button>

                  {doc.estado_verificacion === 'pendiente_verificacion' && (
                    <button
                      onClick={() => handleRetirar(doc.id)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 hover:border-rose-300 hover:bg-rose-50 text-slate-600 hover:text-rose-700 text-xs font-bold cursor-pointer transition-colors"
                    >
                      Retirar
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* MODAL ESCANER DE CAMARA EN VIVO */}
      {modalCamaraAbierto && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-xl overflow-hidden">
            <div className="px-5 py-4 bg-[#022c22] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-emerald-300">
                  Escáner Clínico de Documentos
                </p>
                <h3 className="text-sm font-black">Capturar Informe, Examen o Placa</h3>
              </div>
              <button
                onClick={() => {
                  detenerCamara()
                  setModalCamaraAbierto(false)
                }}
                className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold cursor-pointer"
              >
                Cerrar
              </button>
            </div>

            <div className="p-5 space-y-4">
              {errorCamara ? (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-3">
                  <p className="font-semibold">{errorCamara}</p>
                  <button
                    onClick={() => captureInputRef.current?.click()}
                    className="px-4 py-2 rounded-xl bg-emerald-700 text-white font-bold cursor-pointer"
                  >
                    Tomar Foto / Seleccionar Imagen
                  </button>
                </div>
              ) : (
                <>
                  <div className="rounded-2xl overflow-hidden bg-slate-950 aspect-video flex items-center justify-center border border-slate-800">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      className={`w-full h-full object-cover ${modoDocumentoBN ? 'grayscale contrast-150' : ''}`}
                    />
                  </div>
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={modoDocumentoBN}
                        onChange={(e) => setModoDocumentoBN(e.target.checked)}
                        className="accent-emerald-700"
                      />
                      <span>Filtro Escáner Documento Nítido (B/N)</span>
                    </label>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => captureInputRef.current?.click()}
                        className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        Elegir Foto
                      </button>
                      <button
                        type="button"
                        onClick={capturarDesdeCamara}
                        className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer"
                      >
                        Capturar Página
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL SUBIR / COMPLETAR METADATOS DEL DOCUMENTO */}
      {modalSubirAbierto && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden my-auto">
            <div className="px-6 py-4 bg-[#022c22] text-white flex items-center justify-between">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-emerald-300">
                  Cargar a Mi Historia Clínica
                </p>
                <h3 className="text-base font-black">Registrar Documento Externo</h3>
              </div>
              <button
                onClick={() => setModalSubirAbierto(false)}
                className="px-3 py-1 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold cursor-pointer"
              >
                Cerrar
              </button>
            </div>

            <form onSubmit={handleGuardarDocumento} className="p-6 space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-semibold">
                Este archivo se guardará automáticamente como{' '}
                <strong>PENDIENTE POR VERIFICAR</strong> hasta que un médico del Instituto lo revise.
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                  Archivo o Escaneo (Imagen JPG/PNG o PDF max 3 MB)
                </label>
                {archivoListo ? (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2">
                    <span className="font-mono text-emerald-900 font-bold truncate">
                      {archivoListo.nombre_archivo}
                    </span>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-[11px] font-black text-emerald-800 underline cursor-pointer flex-shrink-0"
                    >
                      Cambiar
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex-1 py-2.5 px-3 rounded-xl border border-dashed border-emerald-400 bg-emerald-50/50 hover:bg-emerald-50 font-bold text-emerald-800 cursor-pointer"
                    >
                      Seleccionar Archivo (PDF / Foto)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setModalSubirAbierto(false)
                        abrirEscanerCamara()
                      }}
                      className="py-2.5 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 font-bold text-slate-700 cursor-pointer"
                    >
                      Usar Cámara
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                    Tipo de Documento
                  </label>
                  <select
                    value={tipoDocumento}
                    onChange={(e) => setTipoDocumento(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold"
                  >
                    {TIPOS_DOCUMENTO_EXTERNO.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                    Fecha del Estudio / Informe
                  </label>
                  <input
                    type="date"
                    value={fechaDocumento}
                    onChange={(e) => setFechaDocumento(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                  Título Descriptivo *
                </label>
                <input
                  type="text"
                  required
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  placeholder="Ej. Hematología completa / Informe Cardiología externo / RX Rodilla"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                  Centro, Clínica o Laboratorio de Origen
                </label>
                <input
                  type="text"
                  value={entidadOrigen}
                  onChange={(e) => setEntidadOrigen(e.target.value)}
                  placeholder="Ej. Laboratorio Privado / Clínica Externa / Médico Particular"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                  Notas para el Médico (Opcional)
                </label>
                <textarea
                  rows={2}
                  value={notasPaciente}
                  onChange={(e) => setNotasPaciente(e.target.value)}
                  placeholder="Contexto breve de por qué traes este estudio o informe..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
                />
              </div>

              {errorForm && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-semibold">
                  {errorForm}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalSubirAbierto(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-black cursor-pointer disabled:opacity-50"
                >
                  {guardando ? 'Guardando...' : 'Anexar a Mi Historia'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {docParaVer && (
        <VisorDocumentoExternoModal
          documento={docParaVer}
          esMedico={false}
          onClose={() => setDocParaVer(null)}
        />
      )}
    </section>
  )
}
