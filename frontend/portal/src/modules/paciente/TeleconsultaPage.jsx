// ============================================================
//  src/modules/paciente/TeleconsultaPage.jsx
//  M6 — Teleconsulta Digital del Paciente (PostgreSQL + Jitsi Multi-Red)
//  Cosmos Clinical Command · Acento: Esmeralda #059669
//  Instituto Municipal de Salud Ana Francisca Pérez de León
//  © 2026 · Jeremy Acosta & Eli Araujo · USM · MPPS DS-7
// ============================================================

import { useState, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { useAuth } from '../../contexts/AuthContext'
import { ESPECIALIDADES_INSTITUTO } from '../../api/servicios'
import {
  listarTeleconsultas,
  obtenerDetalleTeleconsulta,
  crearTeleconsulta,
  enviarMensajeTeleconsulta,
} from '../../api/teleconsulta'
import VideoLlamadaClinicaModal from '../../components/teleconsulta/VideoLlamadaClinicaModal'

// ── SVG Íconos Vectoriales (Cero Emojis) ─────────────────────
const IconVideo = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 10l4.553-2.069A1 1 0 0121 8.816v6.368a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
  </svg>
)
const IconCalendar = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
  </svg>
)
const IconSend = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
  </svg>
)
const IconPlus = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
  </svg>
)
const IconRefresh = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
  </svg>
)

export default function TeleconsultaPage() {
  const { usuario } = useAuth()

  const [citas, setCitas] = useState([])
  const [citaActivaId, setCitaActivaId] = useState(null)
  const [mensajes, setMensajes] = useState([])
  const [cargando, setCargando] = useState(true)

  const [mensajeTexto, setMensajeTexto] = useState('')
  const [enviandoMsg, setEnviandoMsg] = useState(false)
  const [modalVideo, setModalVideo] = useState(false)

  // Modal Solicitar Teleconsulta
  const [modalSolicitar, setModalSolicitar] = useState(false)
  const [formSolicitud, setFormSolicitud] = useState({
    servicio: 'Medicina General',
    fecha_programada: new Date().toISOString().split('T')[0],
    hora_programada: '09:00',
    motivo: '',
  })
  const [enviandoSol, setEnviandoSol] = useState(false)
  const [errorSol, setErrorSol] = useState('')
  const [toastMsg, setToastMsg] = useState('')

  const toast = (msg) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(''), 5000)
  }

  const cargarCitas = useCallback(async (mantener = true) => {
    try {
      const lista = await listarTeleconsultas()
      setCitas(lista)
      if (lista.length > 0 && (!mantener || !citaActivaId)) {
        const activa = lista.find((c) => c.estado === 'en_atencion') || lista[0]
        setCitaActivaId(activa.id)
      }
    } catch (err) {
      console.warn('Error cargando mis teleconsultas:', err)
    } finally {
      setCargando(false)
    }
  }, [citaActivaId])

  useEffect(() => {
    cargarCitas(false)
    const poll = setInterval(() => cargarCitas(true), 12000)
    return () => clearInterval(poll)
  }, [])

  const cargarDetalle = useCallback(async (id) => {
    if (!id) return
    try {
      const det = await obtenerDetalleTeleconsulta(id)
      setMensajes(det.mensajes || [])
      setCitas((prev) => prev.map((c) => (c.id === det.id ? { ...c, ...det } : c)))
    } catch (err) {
      console.warn('Error cargando mensajes:', err)
    }
  }, [])

  useEffect(() => {
    if (!citaActivaId) return
    cargarDetalle(citaActivaId)
    const interval = setInterval(() => cargarDetalle(citaActivaId), 10000)
    return () => clearInterval(interval)
  }, [citaActivaId, cargarDetalle])

  const citaActiva = citas.find((c) => c.id === citaActivaId) || null
  const citaEnSala = citas.find((c) => c.estado === 'en_atencion') || null

  const handleSolicitarCita = async (e) => {
    e.preventDefault()
    if (!formSolicitud.motivo.trim() || formSolicitud.motivo.trim().length < 5) {
      setErrorSol('Por favor describa sus síntomas o motivo de consulta (mínimo 5 caracteres).')
      return
    }
    setEnviandoSol(true)
    setErrorSol('')
    try {
      const nueva = await crearTeleconsulta({
        servicio: formSolicitud.servicio,
        fecha_programada: formSolicitud.fecha_programada,
        hora_programada: formSolicitud.hora_programada,
        modalidad: 'programada',
        motivo: formSolicitud.motivo.trim(),
      })
      setCitas((prev) => [nueva, ...prev])
      setCitaActivaId(nueva.id)
      setMensajes([])
      setModalSolicitar(false)
      setFormSolicitud({
        servicio: 'Medicina General',
        fecha_programada: new Date().toISOString().split('T')[0],
        hora_programada: '09:00',
        motivo: '',
      })
      toast(`Solicitud enviada. Código de sala reservado: ${nueva.codigo_sala}`)
    } catch (err) {
      setErrorSol(err.response?.data?.detail || 'No se pudo enviar la solicitud de teleconsulta.')
    } finally {
      setEnviandoSol(false)
    }
  }

  const handleEnviarMensaje = async (e) => {
    e?.preventDefault()
    if (!mensajeTexto.trim() || !citaActiva || enviandoMsg) return
    setEnviandoMsg(true)
    try {
      const msg = await enviarMensajeTeleconsulta(citaActiva.id, mensajeTexto.trim())
      setMensajes((prev) => [...prev, msg])
      setMensajeTexto('')
    } catch (err) {
      toast(err.response?.data?.detail || 'No se pudo enviar el mensaje.')
    } finally {
      setEnviandoMsg(false)
    }
  }

  const alFinalizarVideo = ({ duracion }) => {
    setModalVideo(false)
    toast(`Videollamada finalizada (${duracion}). El resumen médico aparecerá en tu expediente.`)
    cargarCitas(true)
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">

      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-[9500] max-w-md bg-emerald-950 text-white px-4 py-3 rounded-2xl shadow-2xl border border-emerald-700 text-xs font-semibold flex items-center gap-2.5 animate-fadeIn">
          <span className="w-2 h-2 rounded-full bg-emerald-400 flex-shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* ── HEADER PORTAL PACIENTE ────────────────────────────── */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Módulo M6 · Teleasistencia Ciudadana MPPS DS-7
          </span>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            Mis Teleconsultas Médicas
          </h1>
          <p className="text-xs text-slate-500 max-w-2xl font-medium">
            Conéctate con tu médico desde casa o datos móviles (4G/5G) mediante sala cifrada WebRTC, revisa tu agenda y consulta tu resumen clínico.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => cargarCitas(true)}
            className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
            title="Actualizar estado de citas"
          >
            <IconRefresh />
          </button>
          <button
            onClick={() => { setErrorSol(''); setModalSolicitar(true) }}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-lg shadow-emerald-600/20 active:scale-[0.98] transition-all cursor-pointer"
          >
            <IconPlus />
            Solicitar Teleconsulta
          </button>
        </div>
      </section>

      {/* ── BANNER DE SALA ACTIVA EN VIVO (CUANDO EL MÉDICO LLAMA) ── */}
      {citaEnSala && (
        <section className="bg-gradient-to-r from-emerald-900 to-teal-800 text-white rounded-2xl p-5 shadow-lg border border-emerald-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-300 animate-ping" />
              <span className="text-[11px] font-black uppercase tracking-wider text-emerald-200">
                Tu médico está esperando en sala · {citaEnSala.codigo_sala}
              </span>
            </div>
            <h2 className="text-lg font-black">
              {citaEnSala.medico_nombre || 'Médico de Guardia'} · {citaEnSala.servicio}
            </h2>
            <p className="text-xs text-emerald-100">
              Cita: {citaEnSala.fecha_programada || 'Hoy'} · {citaEnSala.hora_programada || 'Ahora'} — &quot;{citaEnSala.motivo}&quot;
            </p>
          </div>

          <button
            onClick={() => { setCitaActivaId(citaEnSala.id); setModalVideo(true) }}
            className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-900 text-xs font-black shadow-xl active:scale-[0.98] transition-all cursor-pointer flex-shrink-0"
          >
            <IconVideo />
            Unirse a la Videollamada
          </button>
        </section>
      )}

      {/* ── CONSOLA: MIS CITAS (IZQ) + CHAT Y SALA (DER) ──────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">

        {/* LISTA DE MIS CITAS */}
        <aside className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 bg-slate-50/70">
            <h2 className="text-xs font-black text-slate-900 uppercase tracking-wider">Historial y Agenda de Citas</h2>
            <p className="text-[10px] text-slate-500">Se actualiza automáticamente cuando tu médico abre la sala</p>
          </div>

          <div className="p-3 space-y-2.5 max-h-[540px] overflow-y-auto">
            {cargando ? (
              <p className="py-12 text-center text-xs text-slate-400">Cargando tus teleconsultas...</p>
            ) : citas.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-2">
                <p className="text-xs font-bold text-slate-700">Aún no tienes teleconsultas registradas.</p>
                <p className="text-[11px] text-slate-400">
                  Pulsa &quot;Solicitar Teleconsulta&quot; o espera a que tu médico te agende una cita.
                </p>
              </div>
            ) : (
              citas.map((c) => {
                const sel = c.id === citaActivaId
                return (
                  <button
                    key={c.id}
                    onClick={() => setCitaActivaId(c.id)}
                    className={`w-full text-left p-4 rounded-xl border transition-all cursor-pointer space-y-2 ${
                      sel
                        ? 'border-emerald-500 bg-emerald-50/50 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-black text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        {c.codigo_sala || 'M6'}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                        c.estado === 'en_atencion'
                          ? 'bg-emerald-600 text-white'
                          : c.estado === 'en_espera'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-600'
                      }`}>
                        {c.estado === 'en_atencion' ? 'Sala Activa' : c.estado === 'en_espera' ? 'Programada' : 'Concluida'}
                      </span>
                    </div>

                    <div>
                      <p className="text-sm font-black text-slate-900">{c.servicio || 'Medicina General'}</p>
                      <p className="text-xs text-slate-600 font-semibold">
                        {c.medico_nombre || 'Por asignar médico de guardia'}
                      </p>
                    </div>

                    <p className="text-xs text-slate-500 line-clamp-2 italic">&quot;{c.motivo}&quot;</p>

                    <div className="flex items-center justify-between text-[11px] pt-1.5 border-t border-slate-100 text-slate-600 font-semibold">
                      <span className="inline-flex items-center gap-1">
                        <IconCalendar />
                        {c.fecha_programada || 'Hoy'} · {c.hora_programada || '--:--'}
                      </span>
                      {c.estado === 'en_atencion' && (
                        <span className="text-emerald-700 font-black">Entrar →</span>
                      )}
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </aside>

        {/* DETALLE Y CHAT AUDITADO */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 shadow-sm flex flex-col overflow-hidden">
          {!citaActiva ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center space-y-2">
              <p className="text-sm font-bold text-slate-700">Selecciona una cita para ver su detalle y canal de chat</p>
              <p className="text-xs text-slate-400">Aquí aparecerá el botón de videollamada cuando tu médico active la sala.</p>
            </div>
          ) : (
            <>
              <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-mono font-bold text-emerald-700 uppercase">
                    Sala {citaActiva.codigo_sala} · {citaActiva.fecha_programada || 'Hoy'} {citaActiva.hora_programada || ''}
                  </p>
                  <h3 className="text-base font-black text-slate-900">
                    {citaActiva.medico_nombre || 'Equipo Médico de Guardia'} · {citaActiva.servicio}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">{citaActiva.motivo}</p>
                </div>

                {citaActiva.estado !== 'concluida' && (
                  <button
                    onClick={() => setModalVideo(true)}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black shadow-md transition-all cursor-pointer flex-shrink-0 ${
                      citaActiva.estado === 'en_atencion'
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-slate-800 hover:bg-slate-900 text-white'
                    }`}
                  >
                    <IconVideo />
                    {citaActiva.estado === 'en_atencion' ? 'Unirse a Videollamada' : 'Abrir Sala de Espera'}
                  </button>
                )}
              </div>

              {citaActiva.estado === 'concluida' && (citaActiva.soap_plan || citaActiva.diagnostico_desc) && (
                <div className="mx-5 mt-4 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 space-y-1">
                  <p className="font-black text-emerald-800 uppercase text-[10px]">Resumen Clínico de tu Teleconsulta</p>
                  {citaActiva.diagnostico_desc && <p><strong>Diagnóstico:</strong> {citaActiva.diagnostico_desc}</p>}
                  {citaActiva.soap_analisis && <p><strong>Evaluación:</strong> {citaActiva.soap_analisis}</p>}
                  {citaActiva.soap_plan && <p><strong>Indicaciones:</strong> {citaActiva.soap_plan}</p>}
                </div>
              )}

              <div className="flex-1 p-5 flex flex-col justify-between min-h-[300px] bg-slate-50/40">
                <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                  {mensajes.length === 0 ? (
                    <p className="py-10 text-center text-xs text-slate-400">
                      Envía un mensaje a tu médico o únete a la videollamada cuando sea la hora de tu cita.
                    </p>
                  ) : (
                    mensajes.map((m) => {
                      const esPaciente = m.remitente_tipo === 'paciente'
                      return (
                        <div key={m.id} className={`flex flex-col ${esPaciente ? 'items-end' : 'items-start'}`}>
                          <span className="text-[10px] text-slate-400 mb-0.5 px-1">
                            {m.nombre_remitente} · {new Date(m.created_at).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          <div className={`max-w-[80%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed shadow-sm ${
                            esPaciente
                              ? 'bg-emerald-600 text-white rounded-br-sm'
                              : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm'
                          }`}>
                            {m.texto}
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>

                {citaActiva.estado !== 'concluida' && (
                  <form onSubmit={handleEnviarMensaje} className="mt-4 flex items-center gap-2">
                    <input
                      type="text"
                      value={mensajeTexto}
                      onChange={(e) => setMensajeTexto(e.target.value)}
                      placeholder="Escribe un mensaje a tu médico..."
                      className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={enviandoMsg || !mensajeTexto.trim()}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                    >
                      <IconSend /> Enviar
                    </button>
                  </form>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      {/* ── MODAL SOLICITAR TELECONSULTA ── */}
      {modalSolicitar && createPortal(
        <div className="fixed inset-0 z-[9000] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="bg-[#022c22] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-wider text-emerald-300 font-bold">Módulo M6 · Teleasistencia</p>
                <h3 className="text-base font-black">Solicitar Nueva Teleconsulta</h3>
              </div>
              <button onClick={() => setModalSolicitar(false)} className="text-emerald-300 hover:text-white text-xl font-bold cursor-pointer">×</button>
            </div>

            <form onSubmit={handleSolicitarCita} className="p-6 space-y-4">
              {errorSol && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-bold">
                  {errorSol}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Especialidad *</label>
                <select
                  value={formSolicitud.servicio}
                  onChange={(e) => setFormSolicitud((f) => ({ ...f, servicio: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                >
                  {ESPECIALIDADES_INSTITUTO.map((esp) => (
                    <option key={esp} value={esp}>{esp}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Fecha Preferida *</label>
                  <input
                    type="date"
                    required
                    value={formSolicitud.fecha_programada}
                    onChange={(e) => setFormSolicitud((f) => ({ ...f, fecha_programada: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Hora Preferida *</label>
                  <input
                    type="time"
                    required
                    value={formSolicitud.hora_programada}
                    onChange={(e) => setFormSolicitud((f) => ({ ...f, hora_programada: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Motivo y Síntomas *</label>
                <textarea
                  rows={3}
                  required
                  value={formSolicitud.motivo}
                  onChange={(e) => setFormSolicitud((f) => ({ ...f, motivo: e.target.value }))}
                  placeholder="Describe brevemente tus síntomas o el motivo de la consulta..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={() => setModalSolicitar(false)} className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer">Cancelar</button>
                <button type="submit" disabled={enviandoSol} className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer">
                  {enviandoSol ? 'Enviando...' : 'Confirmar Solicitud'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ── MODAL VIDEOLLAMADA MULTI-RED (MISMA SALA JITSI QUE EL MÉDICO) ── */}
      {modalVideo && citaActiva && createPortal(
        <VideoLlamadaClinicaModal
          paciente={{
            ...citaActiva,
            paciente_nombre: `${usuario?.nombre || ''} ${usuario?.apellido || ''}`.trim() || citaActiva.paciente_nombre,
          }}
          medico={{ nombre: citaActiva.medico_nombre || 'Médico de Guardia' }}
          rol="paciente"
          codigoSala={citaActiva.codigo_sala}
          enlaceSala={citaActiva.enlace_sala}
          alCerrar={alFinalizarVideo}
        />,
        document.body
      )}
    </div>
  )
}
