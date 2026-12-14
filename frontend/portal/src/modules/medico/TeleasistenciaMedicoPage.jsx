// ============================================================
//  src/modules/medico/TeleasistenciaMedicoPage.jsx
//  M6 — Consola de Teleasistencia Médica Real (PostgreSQL)
//       Agenda con Paciente Específico, Sala Jitsi Multi-Red,
//       Invitación WhatsApp/Correo, Chat Auditado y MediBot IA
//  Cosmos Clinical Command · Acento: Azul Clínico #2563EB
//  Instituto Municipal de Salud Ana Francisca Pérez de León
//  © 2026 · Jeremy Acosta & Eli Araujo · USM · MPPS DS-7
// ============================================================

import { useState, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { useAuth } from '../../contexts/AuthContext'
import { listarPacientes } from '../../api/pacientes'
import { ESPECIALIDADES_INSTITUTO } from '../../api/servicios'
import {
  listarTeleconsultas,
  obtenerDetalleTeleconsulta,
  crearTeleconsulta,
  activarSalaTeleconsulta,
  enviarMensajeTeleconsulta,
  concluirTeleconsulta,
} from '../../api/teleconsulta'
import Formato001Modal from '../../components/formatos/Formato001Modal'
import VideoLlamadaClinicaModal from '../../components/teleconsulta/VideoLlamadaClinicaModal'

// ── SVG Íconos Vectoriales (Cero Emojis) ─────────────────────
const IconVideo = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 10l4.553-2.069A1 1 0 0121 8.816v6.368a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
  </svg>
)
const IconPlus = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
  </svg>
)
const IconSend = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
  </svg>
)
const IconCheckCircle = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
)
const IconDocument = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
  </svg>
)
const IconPhone = () => (
  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
  </svg>
)
const IconMail = () => (
  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
  </svg>
)
const IconLink = () => (
  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
  </svg>
)
const IconCalendar = () => (
  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
  </svg>
)
const IconRefresh = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
  </svg>
)

const COLOR_TRIAJE = {
  Rojo: 'bg-red-600',
  Naranja: 'bg-orange-500',
  Amarillo: 'bg-amber-500',
  Verde: 'bg-emerald-500',
  Azul: 'bg-blue-500',
}

function normalizarTelefonoWhatsApp(tel) {
  if (!tel) return null
  const digitos = String(tel).replace(/\D/g, '')
  if (!digitos) return null
  if (digitos.startsWith('58')) return digitos
  if (digitos.startsWith('0')) return `58${digitos.slice(1)}`
  return `58${digitos}`
}

export default function TeleasistenciaMedicoPage() {
  const { usuario } = useAuth()

  const [citas, setCitas] = useState([])
  const [citaActivaId, setCitaActivaId] = useState(null)
  const [mensajes, setMensajes] = useState([])
  const [cargando, setCargando] = useState(true)
  const [filtroTab, setFiltroTab] = useState('activas') // 'activas' | 'cerradas'

  // Chat
  const [mensajeTexto, setMensajeTexto] = useState('')
  const [enviandoMsg, setEnviandoMsg] = useState(false)

  // Modal Nueva Teleconsulta (Selector de Paciente + Fecha/Hora)
  const [modalNueva, setModalNueva] = useState(false)
  const [pacientesLista, setPacientesLista] = useState([])
  const [busquedaPac, setBusquedaPac] = useState('')
  const [pacienteElegido, setPacienteElegido] = useState(null)
  const [formNueva, setFormNueva] = useState({
    servicio: 'Medicina General',
    fecha_programada: new Date().toISOString().split('T')[0],
    hora_programada: new Date().toTimeString().slice(0, 5),
    modalidad: 'programada',
    triaje_color: 'Verde',
    triaje_nivel: 'Nivel IV',
    motivo: '',
  })
  const [creandoCita, setCreandoCita] = useState(false)
  const [errorNueva, setErrorNueva] = useState('')

  // Modales Clínicos
  const [modalVideo, setModalVideo] = useState(false)
  const [modalReceta, setModalReceta] = useState(false)
  const [modalConcluir, setModalConcluir] = useState(false)
  const [formCierre, setFormCierre] = useState({
    soap_subjetivo: '',
    soap_objetivo: '',
    soap_analisis: '',
    soap_plan: '',
    diagnostico_cie10: 'Z00.0',
    diagnostico_desc: '',
    duracion_segundos: 0,
  })
  const [concluyendo, setConcluyendo] = useState(false)

  const [toastMsg, setToastMsg] = useState('')
  const [horaActual, setHoraActual] = useState(
    new Date().toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' })
  )

  const toast = (msg) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(''), 5000)
  }

  useEffect(() => {
    const t = setInterval(() => {
      setHoraActual(new Date().toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' }))
    }, 30000)
    return () => clearInterval(t)
  }, [])

  const cargarCitas = useCallback(async (mantenerSeleccion = true) => {
    try {
      const lista = await listarTeleconsultas()
      setCitas(lista)
      if (lista.length > 0 && (!mantenerSeleccion || !citaActivaId)) {
        setCitaActivaId(lista[0].id)
      }
    } catch (err) {
      console.warn('Error cargando teleconsultas:', err)
    } finally {
      setCargando(false)
    }
  }, [citaActivaId])

  useEffect(() => {
    cargarCitas(false)
  }, [])

  // Cargar detalle y mensajes de la cita seleccionada + auto-refresco cada 10s
  const cargarDetalle = useCallback(async (id) => {
    if (!id) return
    try {
      const det = await obtenerDetalleTeleconsulta(id)
      setMensajes(det.mensajes || [])
      setCitas((prev) => prev.map((c) => (c.id === det.id ? { ...c, ...det } : c)))
    } catch (err) {
      console.warn('Error cargando detalle de teleconsulta:', err)
    }
  }, [])

  useEffect(() => {
    if (!citaActivaId) return
    cargarDetalle(citaActivaId)
    const interval = setInterval(() => cargarDetalle(citaActivaId), 10000)
    return () => clearInterval(interval)
  }, [citaActivaId, cargarDetalle])

  // Cargar pacientes al abrir modal de Nueva Teleconsulta
  const abrirModalNueva = async () => {
    setErrorNueva('')
    setPacienteElegido(null)
    setBusquedaPac('')
    setFormNueva({
      servicio: usuario?.especialidad || 'Medicina General',
      fecha_programada: new Date().toISOString().split('T')[0],
      hora_programada: new Date().toTimeString().slice(0, 5),
      modalidad: 'programada',
      triaje_color: 'Verde',
      triaje_nivel: 'Nivel IV',
      motivo: '',
    })
    setModalNueva(true)
    try {
      const list = await listarPacientes({})
      setPacientesLista(Array.isArray(list) ? list : [])
    } catch {
      setPacientesLista([])
    }
  }

  const citaActiva = citas.find((c) => c.id === citaActivaId) || null
  const citasFiltradas = citas.filter((c) =>
    filtroTab === 'activas' ? c.estado !== 'concluida' && c.estado !== 'cancelada' : c.estado === 'concluida'
  )

  const totalEspera = citas.filter((c) => c.estado === 'en_espera').length
  const totalEnCurso = citas.filter((c) => c.estado === 'en_atencion').length
  const totalConcluidas = citas.filter((c) => c.estado === 'concluida').length

  // Crear nueva teleconsulta dirigida a un paciente específico
  const handleCrearTeleconsulta = async (e) => {
    e.preventDefault()
    if (!pacienteElegido) {
      setErrorNueva('Seleccione un paciente del padrón para programar o iniciar la teleconsulta.')
      return
    }
    if (!formNueva.motivo.trim() || formNueva.motivo.trim().length < 5) {
      setErrorNueva('Describa el motivo de la teleconsulta (mínimo 5 caracteres).')
      return
    }

    setCreandoCita(true)
    setErrorNueva('')
    try {
      const nueva = await crearTeleconsulta({
        paciente_cedula: pacienteElegido.cedula,
        servicio: formNueva.servicio,
        fecha_programada: formNueva.fecha_programada,
        hora_programada: formNueva.hora_programada,
        modalidad: formNueva.modalidad,
        triaje_color: formNueva.triaje_color,
        triaje_nivel: formNueva.triaje_nivel,
        motivo: formNueva.motivo.trim(),
      })
      setCitas((prev) => [nueva, ...prev])
      setCitaActivaId(nueva.id)
      setMensajes([])
      setFiltroTab('activas')
      setModalNueva(false)

      if (formNueva.modalidad === 'inmediata') {
        toast(`Sala ${nueva.codigo_sala} activada para ${nueva.paciente_nombre}. Abriendo videollamada...`)
        setModalVideo(true)
      } else {
        toast(`Teleconsulta programada para ${nueva.paciente_nombre} (${nueva.fecha_programada} ${nueva.hora_programada}). Sala: ${nueva.codigo_sala}`)
      }
    } catch (err) {
      setErrorNueva(err.response?.data?.detail || 'No se pudo crear la teleconsulta.')
    } finally {
      setCreandoCita(false)
    }
  }

  // Iniciar / entrar a sala de videollamada (activa estado en PostgreSQL para que el paciente vea el botón)
  const handleAbrirVideollamada = async () => {
    if (!citaActiva) return
    try {
      if (citaActiva.estado === 'en_espera') {
        const actualizada = await activarSalaTeleconsulta(citaActiva.id)
        setCitas((prev) => prev.map((c) => (c.id === actualizada.id ? { ...c, ...actualizada } : c)))
      }
      setModalVideo(true)
    } catch (err) {
      toast(err.response?.data?.detail || 'No se pudo activar la sala.')
    }
  }

  // Al cerrar videollamada, prellenar SOAP si MediBot generó resumen
  const alFinalizarVideo = ({ duracion, duracionSegundos, resumen }) => {
    setModalVideo(false)
    if (resumen) {
      setFormCierre((prev) => ({
        ...prev,
        soap_subjetivo: resumen.subjetivo || prev.soap_subjetivo,
        soap_objetivo: resumen.objetivo || prev.soap_objetivo,
        soap_analisis: resumen.analisis || prev.soap_analisis,
        soap_plan: resumen.plan || prev.soap_plan,
        duracion_segundos: duracionSegundos || 0,
      }))
      toast(`Videollamada finalizada (${duracion}). Resumen SOAP de MediBot IA precargado para concluir.`)
      setModalConcluir(true)
    } else {
      setFormCierre((prev) => ({ ...prev, duracion_segundos: duracionSegundos || 0 }))
      toast(`Videollamada finalizada (${duracion}).`)
    }
  }

  // Enviar mensaje en el canal auditado
  const handleEnviarMensaje = async (e) => {
    e?.preventDefault()
    if (!mensajeTexto.trim() || !citaActiva || enviandoMsg) return
    setEnviandoMsg(true)
    try {
      const msg = await enviarMensajeTeleconsulta(citaActiva.id, mensajeTexto.trim())
      setMensajes((prev) => [...prev, msg])
      setMensajeTexto('')
      if (citaActiva.estado === 'en_espera') {
        setCitas((prev) => prev.map((c) => (c.id === citaActiva.id ? { ...c, estado: 'en_atencion' } : c)))
      }
    } catch (err) {
      toast(err.response?.data?.detail || 'No se pudo enviar el mensaje.')
    } finally {
      setEnviandoMsg(false)
    }
  }

  // Concluir teleconsulta + sincronizar Nota de Evolución
  const handleConcluirConsulta = async (e) => {
    e.preventDefault()
    if (!citaActiva || concluyendo) return
    setConcluyendo(true)
    try {
      const cerrada = await concluirTeleconsulta(citaActiva.id, formCierre)
      setCitas((prev) => prev.map((c) => (c.id === cerrada.id ? { ...c, ...cerrada } : c)))
      setModalConcluir(false)
      toast('Teleconsulta concluida y Nota SOAP sincronizada automáticamente a la Historia Clínica y Morbilidad.')
    } catch (err) {
      toast(err.response?.data?.detail || 'Error al concluir la consulta.')
    } finally {
      setConcluyendo(false)
    }
  }

  // Compartir invitación por WhatsApp, Correo o Portapapeles
  const copiarInvitacion = () => {
    if (!citaActiva) return
    const texto = `Instituto Municipal de Salud Ana Francisca Pérez de León — Teleasistencia MPPS\nPaciente: ${citaActiva.paciente_nombre}\nEspecialidad: ${citaActiva.servicio}\nFecha/Hora: ${citaActiva.fecha_programada || 'Hoy'} ${citaActiva.hora_programada || ''}\nEnlace directo a su videollamada: ${citaActiva.enlace_sala}`
    navigator.clipboard?.writeText(texto)
    toast('Invitación con enlace de videollamada copiada al portapapeles.')
  }

  const abrirWhatsApp = () => {
    if (!citaActiva) return
    const tel = normalizarTelefonoWhatsApp(citaActiva.paciente_telefono)
    if (!tel) {
      toast('Este paciente no tiene teléfono registrado. Copie el enlace manualmente.')
      return
    }
    const msg = encodeURIComponent(
      `Hola ${citaActiva.paciente_nombre}, le escribe el equipo médico del Instituto Municipal de Salud Ana Francisca Pérez de León. Su teleconsulta de ${citaActiva.servicio} está programada para el ${citaActiva.fecha_programada || 'día de hoy'} a las ${citaActiva.hora_programada || 'hora acordada'}. Puede entrar a su videollamada desde cualquier red aquí: ${citaActiva.enlace_sala}`
    )
    window.open(`https://wa.me/${tel}?text=${msg}`, '_blank', 'noopener,noreferrer')
  }

  const abrirCorreo = () => {
    if (!citaActiva?.paciente_correo) {
      toast('Este paciente no tiene correo electrónico registrado.')
      return
    }
    const asunto = encodeURIComponent(`Cita de Teleasistencia · ${citaActiva.servicio} · Hospital Ana Francisca Pérez de León`)
    const cuerpo = encodeURIComponent(
      `Estimado(a) ${citaActiva.paciente_nombre},\n\nSu teleconsulta médica ha sido programada:\n- Especialidad: ${citaActiva.servicio}\n- Fecha: ${citaActiva.fecha_programada || 'Hoy'}\n- Hora: ${citaActiva.hora_programada || ''}\n- Código de Sala: ${citaActiva.codigo_sala}\n\nIngrese a su videollamada segura desde su computadora o teléfono:\n${citaActiva.enlace_sala}\n\nInstituto Municipal de Salud Ana Francisca Pérez de León · MPPS DS-7`
    )
    window.open(`mailto:${citaActiva.paciente_correo}?subject=${asunto}&body=${cuerpo}`, '_blank')
  }

  const pacientesFiltradosModal = pacientesLista.filter((p) => {
    const q = busquedaPac.trim().toLowerCase()
    if (!q) return true
    const nombre = `${p.nombre || ''} ${p.apellido || ''} ${p.nombre_completo || ''}`.toLowerCase()
    return nombre.includes(q) || String(p.cedula || '').includes(q) || String(p.numero_historia || '').toLowerCase().includes(q)
  })

  return (
    <div className="max-w-7xl mx-auto space-y-6">

      {/* Toast */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-[9500] max-w-md bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-2xl border border-slate-700 text-xs font-semibold flex items-center gap-2.5 animate-fadeIn">
          <span className="w-2 h-2 rounded-full bg-emerald-400 flex-shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* ── HEADER DE COMANDO CLÍNICO ─────────────────────────── */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
              <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
              Módulo M6 · Teleasistencia Multi-Red &amp; Agenda Clínica
            </span>
            <span className="text-xs font-mono text-slate-500 font-semibold">{horaActual}</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            Consola de Teleasistencia Médica
          </h1>
          <p className="text-xs text-slate-500 max-w-2xl font-medium">
            Selección directa de pacientes, programación por fecha y hora, salas cifradas WebRTC compatibles con cualquier red (Wi-Fi / 4G / 5G) y copiloto MediBot IA.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-center">
              <p className="text-[9px] font-bold uppercase text-amber-700">En Espera</p>
              <p className="text-base font-black text-amber-800 font-mono tabular-nums">{totalEspera}</p>
            </div>
            <div className="px-3 py-2 rounded-xl bg-blue-50 border border-blue-200 text-center">
              <p className="text-[9px] font-bold uppercase text-blue-700">En Sala</p>
              <p className="text-base font-black text-blue-800 font-mono tabular-nums">{totalEnCurso}</p>
            </div>
            <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
              <p className="text-[9px] font-bold uppercase text-emerald-700">Concluidas</p>
              <p className="text-base font-black text-emerald-800 font-mono tabular-nums">{totalConcluidas}</p>
            </div>
          </div>

          <button
            onClick={abrirModalNueva}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-lg shadow-blue-600/25 active:scale-[0.98] transition-all cursor-pointer"
          >
            <IconPlus />
            Programar / Iniciar Teleconsulta
          </button>
        </div>
      </section>

      {/* ── CONSOLA PRINCIPAL: AGENDA/COLA (IZQ) + ESTACIÓN ACTIVA (DER) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">

        {/* COLUMNA IZQUIERDA: AGENDA Y COLA DE PACIENTES */}
        <aside className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/90 shadow-sm flex flex-col overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50/70">
            <div>
              <h2 className="text-xs font-black text-slate-900 uppercase tracking-wider">Agenda de Teleconsultas</h2>
              <p className="text-[10px] text-slate-500">Conectada en vivo a PostgreSQL</p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setFiltroTab('activas')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                  filtroTab === 'activas' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Activas ({totalEspera + totalEnCurso})
              </button>
              <button
                onClick={() => setFiltroTab('cerradas')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                  filtroTab === 'cerradas' ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Cerradas ({totalConcluidas})
              </button>
              <button
                onClick={() => cargarCitas(true)}
                title="Refrescar agenda"
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <IconRefresh />
              </button>
            </div>
          </div>

          <div className="p-3 space-y-2.5 max-h-[600px] overflow-y-auto">
            {cargando ? (
              <div className="py-12 text-center text-xs text-slate-400">Cargando agenda de teleconsultas...</div>
            ) : citasFiltradas.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-2">
                <p className="text-xs font-bold text-slate-700">
                  {filtroTab === 'activas' ? 'No hay teleconsultas activas en agenda.' : 'No hay teleconsultas concluidas aún.'}
                </p>
                <p className="text-[11px] text-slate-400">
                  Presione &quot;Programar / Iniciar Teleconsulta&quot; para elegir un paciente y agendar su cita.
                </p>
              </div>
            ) : (
              citasFiltradas.map((c) => {
                const activa = c.id === citaActivaId
                const colorTriaje = COLOR_TRIAJE[c.triaje_color] || 'bg-emerald-500'
                return (
                  <button
                    key={c.id}
                    onClick={() => setCitaActivaId(c.id)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer space-y-2 ${
                      activa
                        ? 'border-blue-500 bg-blue-50/60 ring-2 ring-blue-500/20'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-black text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                        {c.codigo_sala || 'M6'}
                      </span>
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold text-white ${colorTriaje}`}>
                        {c.triaje_nivel || 'Nivel IV'}
                      </span>
                    </div>

                    <div>
                      <p className="text-sm font-black text-slate-900 truncate">{c.paciente_nombre}</p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        V-{c.paciente_cedula} · {c.paciente_historia}
                      </p>
                    </div>

                    <p className="text-xs text-slate-600 line-clamp-2 italic">&quot;{c.motivo}&quot;</p>

                    <div className="flex items-center justify-between text-[10px] pt-1 border-t border-slate-100">
                      <span className="inline-flex items-center gap-1 font-bold text-slate-600">
                        <IconCalendar />
                        {c.fecha_programada || 'Hoy'} · {c.hora_programada || '--:--'}
                      </span>
                      <span className={`font-black uppercase ${
                        c.estado === 'en_atencion' ? 'text-emerald-600' :
                        c.estado === 'en_espera' ? 'text-amber-600' : 'text-slate-500'
                      }`}>
                        {c.estado === 'en_atencion' ? 'Sala Activa' : c.estado === 'en_espera' ? 'Programada' : 'Concluida'}
                      </span>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </aside>

        {/* COLUMNA DERECHA: DETALLE DE PACIENTE, SALA MULTI-RED Y CHAT */}
        <section className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/90 shadow-sm flex flex-col overflow-hidden">
          {!citaActiva ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <IconVideo />
              </div>
              <h3 className="text-base font-black text-slate-900">Seleccione o Programe una Teleconsulta</h3>
              <p className="text-xs text-slate-500 max-w-md">
                Elija un paciente de la agenda a la izquierda o cree una nueva teleconsulta dirigida seleccionando un paciente, fecha y hora.
              </p>
              <button
                onClick={abrirModalNueva}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
              >
                <IconPlus /> Nueva Teleconsulta
              </button>
            </div>
          ) : (
            <>
              {/* FICHA DEL PACIENTE + ACCIONES PRINCIPALES */}
              <div className="p-5 border-b border-slate-200 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-lg font-black text-slate-900">{citaActiva.paciente_nombre}</h2>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-xs font-bold">
                        V-{citaActiva.paciente_cedula}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-mono text-[11px] font-bold">
                        {citaActiva.paciente_historia}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {citaActiva.paciente_edad ? `${citaActiva.paciente_edad} años · ` : ''}
                      Sexo: {citaActiva.paciente_sexo || 'N/E'} · Servicio: <strong className="text-slate-700">{citaActiva.servicio}</strong>
                    </p>
                    <div className="flex items-center gap-4 flex-wrap mt-2 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1 font-mono">
                        <IconPhone />
                        {citaActiva.paciente_telefono || 'Sin teléfono'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <IconMail />
                        {citaActiva.paciente_correo || 'Sin correo'}
                      </span>
                      <span className="inline-flex items-center gap-1 font-bold text-blue-700">
                        <IconCalendar />
                        {citaActiva.fecha_programada || 'Hoy'} · {citaActiva.hora_programada || '--:--'}
                      </span>
                    </div>
                  </div>

                  {/* Botones de Acción Clínica */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {citaActiva.estado !== 'concluida' && (
                      <>
                        <button
                          onClick={handleAbrirVideollamada}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-md shadow-blue-600/20 cursor-pointer"
                        >
                          <IconVideo />
                          {citaActiva.estado === 'en_atencion' ? 'Entrar a Sala' : 'Iniciar Videollamada'}
                        </button>
                        <button
                          onClick={() => setModalReceta(true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-700 border border-violet-200 text-xs font-bold cursor-pointer"
                        >
                          <IconDocument />
                          Récipe F-001
                        </button>
                        <button
                          onClick={() => setModalConcluir(true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                        >
                          <IconCheckCircle />
                          Concluir SOAP
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* BARRA DE SALA MULTI-RED E INVITACIÓN DIRECTA AL PACIENTE */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                        Sala Segura Multi-Red (Wi-Fi / 4G / 5G):
                      </span>
                      <span className="font-mono text-xs font-black text-blue-700">{citaActiva.codigo_sala}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate font-mono">{citaActiva.enlace_sala}</p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap flex-shrink-0">
                    <button
                      onClick={copiarInvitacion}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-[11px] font-bold cursor-pointer"
                    >
                      <IconLink /> Copiar Enlace
                    </button>
                    <button
                      onClick={abrirWhatsApp}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                    >
                      <IconPhone /> Enviar WhatsApp
                    </button>
                    <button
                      onClick={abrirCorreo}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-[11px] font-bold cursor-pointer"
                    >
                      <IconMail /> Enviar Correo
                    </button>
                  </div>
                </div>

                {citaActiva.paciente_alergias && (
                  <div className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                    <strong>Alergias / Alertas:</strong> {citaActiva.paciente_alergias}
                  </div>
                )}
              </div>

              {/* RESUMEN SOAP SI YA ESTÁ CONCLUIDA */}
              {citaActiva.estado === 'concluida' && (
                <div className="mx-5 mt-4 p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1.5 text-xs text-emerald-950">
                  <p className="font-black text-emerald-800 uppercase text-[11px]">
                    Teleconsulta Concluida · Sincronizada a Historia Clínica Unificada
                  </p>
                  {citaActiva.diagnostico_desc && (
                    <p><strong>Diagnóstico:</strong> {citaActiva.diagnostico_desc} ({citaActiva.diagnostico_cie10 || 'CIE-10'})</p>
                  )}
                  {citaActiva.soap_subjetivo && <p><strong>S:</strong> {citaActiva.soap_subjetivo}</p>}
                  {citaActiva.soap_objetivo && <p><strong>O:</strong> {citaActiva.soap_objetivo}</p>}
                  {citaActiva.soap_analisis && <p><strong>A:</strong> {citaActiva.soap_analisis}</p>}
                  {citaActiva.soap_plan && <p><strong>P:</strong> {citaActiva.soap_plan}</p>}
                </div>
              )}

              {/* CANAL AUDITADO DE MENSAJERÍA (POSTGRESQL) */}
              <div className="flex-1 p-5 flex flex-col justify-between min-h-[300px] bg-slate-50/40">
                <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-600">
                      Canal Auditado de Teleconsulta (PostgreSQL)
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">Motivo: {citaActiva.motivo}</span>
                  </div>

                  {mensajes.length === 0 ? (
                    <p className="py-10 text-center text-xs text-slate-400">
                      Aún no hay mensajes en este canal. Inicie la conversación o abra la videollamada multi-red.
                    </p>
                  ) : (
                    mensajes.map((m) => {
                      const esMedico = m.remitente_tipo === 'medico'
                      return (
                        <div key={m.id} className={`flex flex-col ${esMedico ? 'items-end' : 'items-start'}`}>
                          <span className="text-[10px] text-slate-400 mb-0.5 px-1 font-medium">
                            {m.nombre_remitente} · {new Date(m.created_at).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          <div className={`max-w-[80%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed shadow-sm ${
                            esMedico
                              ? 'bg-blue-600 text-white rounded-br-sm'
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
                      placeholder="Escriba indicaciones o mensajes auditados al paciente..."
                      className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={enviandoMsg || !mensajeTexto.trim()}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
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

      {/* ── MODAL: PROGRAMAR O INICIAR TELECONSULTA CON PACIENTE ESPECÍFICO ── */}
      {modalNueva && createPortal(
        <div className="fixed inset-0 z-[9000] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
            <div className="bg-[#091528] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-wider text-blue-300 font-bold">Módulo M6 · Agenda Multi-Red</p>
                <h3 className="text-base font-black">Programar o Iniciar Teleconsulta</h3>
              </div>
              <button onClick={() => setModalNueva(false)} className="text-slate-400 hover:text-white text-xl font-bold cursor-pointer">×</button>
            </div>

            <form onSubmit={handleCrearTeleconsulta} className="p-6 space-y-5">
              {errorNueva && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-bold">
                  {errorNueva}
                </div>
              )}

              {/* Paso 1: Elegir Paciente */}
              <div className="space-y-2">
                <label className="block text-xs font-black text-slate-800 uppercase tracking-wider">
                  1. Seleccionar Paciente *
                </label>
                <input
                  type="text"
                  value={busquedaPac}
                  onChange={(e) => setBusquedaPac(e.target.value)}
                  placeholder="Buscar por nombre, apellido, cédula o número de historia..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />

                {pacienteElegido ? (
                  <div className="p-3 rounded-xl bg-blue-50 border border-blue-300 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-black text-blue-950">
                        {pacienteElegido.nombre_completo || `${pacienteElegido.nombre} ${pacienteElegido.apellido}`}
                      </p>
                      <p className="text-[11px] font-mono text-blue-700">
                        V-{pacienteElegido.cedula} · {pacienteElegido.numero_historia} · Tel: {pacienteElegido.telefono_principal || 'N/R'} · {pacienteElegido.correo || 'Sin correo'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPacienteElegido(null)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-blue-300 text-[11px] font-bold text-blue-700 cursor-pointer"
                    >
                      Cambiar
                    </button>
                  </div>
                ) : (
                  <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
                    {pacientesFiltradosModal.slice(0, 12).map((p) => (
                      <button
                        key={p.id || p.cedula}
                        type="button"
                        onClick={() => setPacienteElegido(p)}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-blue-50 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div>
                          <p className="text-xs font-bold text-slate-900">
                            {p.nombre_completo || `${p.nombre} ${p.apellido}`}
                          </p>
                          <p className="text-[10px] font-mono text-slate-500">
                            V-{p.cedula} · {p.numero_historia}
                          </p>
                        </div>
                        <span className="text-[10px] text-slate-500 font-mono">
                          {p.telefono_principal || 'Sin tlf'}
                        </span>
                      </button>
                    ))}
                    {pacientesFiltradosModal.length === 0 && (
                      <p className="p-3 text-center text-xs text-slate-400">No se encontraron pacientes con ese criterio.</p>
                    )}
                  </div>
                )}
              </div>

              {/* Paso 2: Modalidad, Fecha, Hora y Servicio */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Modalidad *</label>
                  <select
                    value={formNueva.modalidad}
                    onChange={(e) => setFormNueva((f) => ({ ...f, modalidad: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900 bg-white"
                  >
                    <option value="programada">Programar Cita (Fecha y Hora)</option>
                    <option value="inmediata">Iniciar Videollamada Ahora Mismo</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Servicio / Especialidad *</label>
                  <select
                    value={formNueva.servicio}
                    onChange={(e) => setFormNueva((f) => ({ ...f, servicio: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900 bg-white"
                  >
                    {ESPECIALIDADES_INSTITUTO.map((esp) => (
                      <option key={esp} value={esp}>{esp}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Fecha *</label>
                  <input
                    type="date"
                    required
                    value={formNueva.fecha_programada}
                    onChange={(e) => setFormNueva((f) => ({ ...f, fecha_programada: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-mono text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Hora *</label>
                  <input
                    type="time"
                    required
                    value={formNueva.hora_programada}
                    onChange={(e) => setFormNueva((f) => ({ ...f, hora_programada: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-mono text-slate-900"
                  />
                </div>
              </div>

              {/* Paso 3: Motivo */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Motivo Clínico de la Teleconsulta *</label>
                <textarea
                  rows={3}
                  required
                  value={formNueva.motivo}
                  onChange={(e) => setFormNueva((f) => ({ ...f, motivo: e.target.value }))}
                  placeholder="Ej: Control tensional post-tratamiento, revisión de resultados de laboratorio..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalNueva(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={creandoCita}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-black shadow-md cursor-pointer"
                >
                  <IconVideo />
                  {creandoCita
                    ? 'Generando sala...'
                    : formNueva.modalidad === 'inmediata'
                      ? 'Crear Sala e Iniciar Video'
                      : 'Programar Teleconsulta'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ── MODAL: CONCLUIR TELECONSULTA CON SOAP + CIE-10 ── */}
      {modalConcluir && citaActiva && createPortal(
        <div className="fixed inset-0 z-[9000] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-xl max-h-[92vh] overflow-y-auto">
            <div className="bg-emerald-700 text-white px-6 py-4 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-wider text-emerald-200 font-bold">Cierre Clínico Auditado</p>
                <h3 className="text-base font-black">Concluir Teleconsulta · {citaActiva.paciente_nombre}</h3>
              </div>
              <button onClick={() => setModalConcluir(false)} className="text-emerald-200 hover:text-white text-xl font-bold cursor-pointer">×</button>
            </div>
            <form onSubmit={handleConcluirConsulta} className="p-6 space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Código CIE-10</label>
                  <input
                    type="text"
                    value={formCierre.diagnostico_cie10}
                    onChange={(e) => setFormCierre((f) => ({ ...f, diagnostico_cie10: e.target.value }))}
                    placeholder="Ej: I10"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Diagnóstico Clínico</label>
                  <input
                    type="text"
                    required
                    value={formCierre.diagnostico_desc}
                    onChange={(e) => setFormCierre((f) => ({ ...f, diagnostico_desc: e.target.value }))}
                    placeholder="Ej: Hipertensión Arterial Primaria Controlada"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">S (Subjetivo)</label>
                <textarea rows={2} value={formCierre.soap_subjetivo} onChange={(e) => setFormCierre((f) => ({ ...f, soap_subjetivo: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">O (Objetivo)</label>
                <textarea rows={2} value={formCierre.soap_objetivo} onChange={(e) => setFormCierre((f) => ({ ...f, soap_objetivo: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">A (Análisis)</label>
                <textarea rows={2} value={formCierre.soap_analisis} onChange={(e) => setFormCierre((f) => ({ ...f, soap_analisis: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">P (Plan Terapéutico)</label>
                <textarea rows={2} value={formCierre.soap_plan} onChange={(e) => setFormCierre((f) => ({ ...f, soap_plan: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
              </div>
              <p className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 font-medium">
                Al concluir, esta nota SOAP se guardará automáticamente como Nota de Evolución en la Historia Clínica Unificada (visible en Admisión) y alimentará el Dashboard de Morbilidad.
              </p>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setModalConcluir(false)} className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer">Cancelar</button>
                <button type="submit" disabled={concluyendo} className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer">
                  {concluyendo ? 'Guardando...' : 'Guardar y Concluir'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ── MODAL DE VIDEOLLAMADA MULTI-RED (JITSI + MEDIBOT IA) ── */}
      {modalVideo && citaActiva && createPortal(
        <VideoLlamadaClinicaModal
          paciente={citaActiva}
          medico={{ nombre: `Dr/a. ${usuario?.nombre || ''} ${usuario?.apellido || ''}`.trim() }}
          rol="medico"
          codigoSala={citaActiva.codigo_sala}
          enlaceSala={citaActiva.enlace_sala}
          alCerrar={alFinalizarVideo}
        />,
        document.body
      )}

      {/* ── MODAL RÉCIPE F-001 ── */}
      {modalReceta && citaActiva && (
        <Formato001Modal
          abierto={modalReceta}
          cerrar={() => setModalReceta(false)}
          paciente={{
            nombre_completo: citaActiva.paciente_nombre,
            cedula: citaActiva.paciente_cedula,
            numero_historia: citaActiva.paciente_historia,
          }}
        />
      )}
    </div>
  )
}
