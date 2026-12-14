// ============================================================
//  src/modules/admision/DashboardPage.jsx — Ventanilla Consulta Externa
//  M1 — Ventanilla del Día: Verificación de Pacientes + Control de Citas
//  Instituto Municipal de Salud Ana Francisca Pérez de León
//  © 2026 · Jeremy Acosta & Eli Araujo · USM · MPPS DS-7
// ============================================================

import { useState, useEffect, useMemo, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { buscarPacientesVentanilla, listarPacientes } from '../../api/pacientes'
import { listarCitas, cambiarEstadoCita, getFechaLocalHoy } from '../../api/citas'
import { ESPECIALIDADES_INSTITUTO } from '../../api/servicios'
import ModalAsignarCita from '../../components/admision/ModalAsignarCita'

const ESTADO_CITA_STYLE = {
  'En Espera':   'bg-amber-50 text-amber-800 border-amber-200',
  'En Consulta': 'bg-blue-50 text-blue-800 border-blue-200',
  'Atendido':    'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Cancelada':   'bg-slate-100 text-slate-500 border-slate-200',
}

export default function DashboardPage() {
  const { usuario } = useAuth()
  const navigate = useNavigate()
  const fechaHoy = getFechaLocalHoy()

  const [tipoCedula, setTipoCedula] = useState('V')
  const [terminoBusqueda, setTerminoBusqueda] = useState('')
  const [buscandoPac, setBuscandoPac] = useState(false)
  const [errorBusqueda, setErrorBusqueda] = useState('')
  const [pacienteEncontrado, setPacienteEncontrado] = useState(null)
  const [coincidenciasMultiples, setCoincidenciasMultiples] = useState([])
  const [noInscritoTermino, setNoInscritoTermino] = useState('')
  const [pacientesRapidos, setPacientesRapidos] = useState([])

  const [citas, setCitas] = useState([])
  const [filtroFecha, setFiltroFecha] = useState('HOY') // 'HOY' | 'TODAS' | 'YYYY-MM-DD'
  const [filtroServicio, setFiltroServicio] = useState('TODOS')
  const [filtroAgendaQ, setFiltroAgendaQ] = useState('')
  const [cargando, setCargando] = useState(true)
  const [errorAgenda, setErrorAgenda] = useState('')

  const [modalCitaAbierto, setModalCitaAbierto] = useState(false)
  const [modoModalCita, setModoModalCita] = useState('inscrito')
  const [cedulaModalCita, setCedulaModalCita] = useState('')
  const [toastCita, setToastCita] = useState('')

  const cargarPacientesRapidos = useCallback(async () => {
    try {
      const lista = await listarPacientes()
      if (Array.isArray(lista)) {
        setPacientesRapidos(lista.slice(0, 6))
      }
    } catch {
      // ignore
    }
  }, [])

  const cargarCitas = useCallback(async () => {
    setCargando(true)
    setErrorAgenda('')
    try {
      const data = await listarCitas({
        fecha: filtroFecha,
        servicio: filtroServicio,
        q: filtroAgendaQ,
      })
      setCitas(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('[AdmisionDashboard] Error cargando citas:', err)
      setErrorAgenda(err.response?.data?.detail || err.message || 'No se pudo cargar la agenda de citas.')
    } finally {
      setCargando(false)
    }
  }, [filtroFecha, filtroServicio, filtroAgendaQ])

  useEffect(() => {
    cargarPacientesRapidos()
  }, [cargarPacientesRapidos])

  useEffect(() => {
    cargarCitas()
  }, [cargarCitas])

  const abrirModalAgendar = ({ paciente = null, modo = 'inscrito', cedula = '' } = {}) => {
    setPacienteEncontrado(paciente)
    setModoModalCita(modo)
    setCedulaModalCita(cedula)
    setModalCitaAbierto(true)
  }

  const handleBuscarPaciente = async (e) => {
    e.preventDefault()
    const raw = terminoBusqueda.trim()
    if (!raw) {
      setErrorBusqueda('Ingrese cédula, nombre del paciente o N° de historia para verificar.')
      return
    }
    setBuscandoPac(true)
    setErrorBusqueda('')
    setPacienteEncontrado(null)
    setCoincidenciasMultiples([])
    setNoInscritoTermino('')

    try {
      const resultados = await buscarPacientesVentanilla(raw)
      if (resultados.length === 1) {
        setPacienteEncontrado(resultados[0])
      } else if (resultados.length > 1) {
        setCoincidenciasMultiples(resultados)
      } else {
        setNoInscritoTermino(raw)
      }
    } catch (err) {
      setErrorBusqueda(err.message || 'Error verificando paciente.')
    } finally {
      setBuscandoPac(false)
    }
  }

  const handleEstado = async (citaId, nuevoEstado) => {
    try {
      await cambiarEstadoCita(citaId, nuevoEstado)
      await cargarCitas()
    } catch (err) {
      alert(err.response?.data?.detail || 'No se pudo actualizar el estado de la cita.')
    }
  }

  const stats = useMemo(() => ({
    total:      citas.length,
    enEspera:   citas.filter((c) => c.estado === 'En Espera').length,
    enConsulta: citas.filter((c) => c.estado === 'En Consulta').length,
    atendidos:  citas.filter((c) => c.estado === 'Atendido').length,
  }), [citas])

  return (
    <div className="max-w-[1600px] mx-auto space-y-6 pb-12">

      {/* ── HERO: VENTANILLA DE CONSULTA EXTERNA & CONTROL DE CITAS ── */}
      <section className="relative overflow-hidden rounded-3xl bg-white border border-slate-200/90 shadow-sm p-6 sm:p-8">
        <div className="relative flex flex-col xl:flex-row xl:items-center justify-between gap-6">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black bg-amber-600 text-white shadow-sm">
                <span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse" />
                ADMISIÓN · VENTANILLA DEL DÍA Y CONTROL DE CITAS
              </span>
              <span className="text-xs font-bold text-slate-600">
                Instituto Municipal de Salud Ana Francisca Pérez de León
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Recepción, Verificación de Inscripción y Citas
            </h1>
            <p className="text-xs text-slate-500 max-w-2xl">
              Operador en ventanilla: <strong className="text-slate-700">{usuario?.nombre_completo || 'Admisión'}</strong> · Verifique por cédula o nombre si el paciente posee historia F-052 o agende directamente su cita con servicio, fecha, hora y consultorio.
            </p>
            <div className="pt-1 flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => abrirModalAgendar({ paciente: null, modo: 'inscrito', cedula: '' })}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black shadow-md shadow-amber-600/20 cursor-pointer transition-all"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                </svg>
                <span>Agendar Cita en Ventanilla</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/admision/pacientes')}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer transition-colors"
              >
                Ir al Censo Completo F-052
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: filtroFecha === 'HOY' ? 'Citas de Hoy' : 'Citas Listadas', valor: stats.total, color: 'text-slate-900' },
              { label: 'En Espera',   valor: stats.enEspera,   color: 'text-amber-600' },
              { label: 'En Consulta', valor: stats.enConsulta, color: 'text-blue-600' },
              { label: 'Atendidos',   valor: stats.atendidos,  color: 'text-emerald-600' },
            ].map((k) => (
              <div key={k.label} className="px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200/80 text-center">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">{k.label}</p>
                <p className={`text-2xl font-black tabular-nums mt-0.5 ${k.color}`}>{k.valor}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── BUSCADOR RÁPIDO EN VENTANILLA ──────────────────────── */}
      <section className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider">
              Paso 1 — Verificar Paciente en Ventanilla (Cédula, Nombre o Historia)
            </h2>
            <p className="text-xs text-slate-500">
              Si ya posee expediente se asigna la cita directo; si es primera vez o viene sin cédula puede inscribirlo rápido aquí mismo.
            </p>
          </div>
        </div>

        <form onSubmit={handleBuscarPaciente} className="flex flex-col sm:flex-row gap-3">
          <select
            value={tipoCedula}
            onChange={(e) => setTipoCedula(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-bold bg-slate-50"
          >
            <option value="V">V-</option>
            <option value="E">E-</option>
            <option value="P">P-</option>
          </select>
          <input
            type="text"
            value={terminoBusqueda}
            onChange={(e) => setTerminoBusqueda(e.target.value)}
            placeholder="Ej: 30047210, Jeremy Acosta o HPL-2024-00001..."
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:border-amber-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={buscandoPac}
            className="px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black uppercase tracking-wider cursor-pointer disabled:opacity-60"
          >
            {buscandoPac ? 'Verificando...' : 'Verificar Paciente'}
          </button>
        </form>

        {/* Selección rápida de pacientes recientes inscritos */}
        {pacientesRapidos.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap pt-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
              Inscritos frecuentes:
            </span>
            {pacientesRapidos.map((p) => {
              const nom = p.nombre_completo || `${p.nombre || ''} ${p.apellido || ''}`.trim()
              const activo = pacienteEncontrado?.cedula === p.cedula && pacienteEncontrado?.numero_historia === p.numero_historia
              return (
                <button
                  key={p.id || p.cedula}
                  type="button"
                  onClick={() => {
                    setErrorBusqueda('')
                    setNoInscritoTermino('')
                    setCoincidenciasMultiples([])
                    setPacienteEncontrado(p)
                    setTerminoBusqueda(String(p.cedula))
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                    activo
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 hover:bg-amber-50 text-slate-700 border-slate-200 hover:border-amber-300'
                  }`}
                >
                  {nom} · <span className="font-mono">{p.tipo_cedula || 'V'}-{p.cedula}</span>
                </button>
              )
            })}
          </div>
        )}

        {errorBusqueda && <p className="text-xs font-bold text-rose-600">{errorBusqueda}</p>}

        {coincidenciasMultiples.length > 1 && (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
            <p className="text-xs font-black text-slate-800 uppercase">
              Se encontraron {coincidenciasMultiples.length} pacientes — Seleccione uno para agendar:
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {coincidenciasMultiples.map((p) => (
                <button
                  key={p.id || p.cedula}
                  type="button"
                  onClick={() => {
                    setCoincidenciasMultiples([])
                    setPacienteEncontrado(p)
                  }}
                  className="p-3 rounded-xl bg-white border border-slate-200 hover:border-amber-400 text-left flex items-center justify-between cursor-pointer"
                >
                  <div>
                    <p className="text-xs font-black text-slate-900">
                      {p.nombre_completo || `${p.nombre || ''} ${p.apellido || ''}`.trim()}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500">
                      {p.tipo_cedula || 'V'}-{p.cedula} · {p.numero_historia}
                    </p>
                  </div>
                  <span className="text-[11px] font-bold text-amber-700">Seleccionar</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {pacienteEncontrado && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700">
                Paciente Inscrito en el Sistema
              </span>
              <p className="text-base font-black text-slate-900">
                {pacienteEncontrado.nombre_completo || `${pacienteEncontrado.nombre || ''} ${pacienteEncontrado.apellido || ''}`.trim()} · <span className="font-mono text-sm">{pacienteEncontrado.numero_historia}</span>
              </p>
              <p className="text-xs text-slate-600">
                C.I: {pacienteEncontrado.tipo_cedula || 'V'}-{pacienteEncontrado.cedula} · Teléfono: {pacienteEncontrado.telefono_principal || 'No registrado'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => abrirModalAgendar({ paciente: pacienteEncontrado, modo: 'inscrito' })}
              className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black cursor-pointer shadow-sm"
            >
              Paso 2: Asignar Servicio, Hora y Consultorio
            </button>
          </div>
        )}

        {noInscritoTermino && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-black text-amber-900 uppercase">
                Paciente No Inscrito ({noInscritoTermino})
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                Puede inscribirlo rápido en ventanilla (con o sin cédula) y agendar la cita al instante, o abrir la planilla completa Formato 052.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  const soloDigitos = noInscritoTermino.replace(/\D/g, '')
                  abrirModalAgendar({ paciente: null, modo: 'nuevo', cedula: soloDigitos })
                }}
                className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black cursor-pointer shadow-sm"
              >
                Registro Rápido y Agendar Cita Aquí
              </button>
              <button
                type="button"
                onClick={() => navigate(`/admision/pacientes?cedula=${tipoCedula}${noInscritoTermino.replace(/\D/g, '') || noInscritoTermino}`)}
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
              >
                Abrir Planilla Completa F-052
              </button>
            </div>
          </div>
        )}
      </section>

      {/* ── AGENDA / VENTANILLA DEL DÍA POR CONSULTORIO ────────── */}
      <section className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                Ventanilla del Día — Control de Citas y Turnos por Consultorio
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-50 text-amber-800 border border-amber-200 font-mono">
                Hoy: {fechaHoy}
              </span>
            </div>
            <p className="text-xs text-slate-500">Agenda sincronizada en tiempo real con los consultorios médicos.</p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Filtro Ventanilla de Hoy vs Agenda Completa */}
            <div className="inline-flex rounded-xl border border-slate-300 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setFiltroFecha('HOY')}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  filtroFecha === 'HOY' ? 'bg-amber-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Ventanilla de Hoy
              </button>
              <button
                type="button"
                onClick={() => setFiltroFecha('TODAS')}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  filtroFecha === 'TODAS' ? 'bg-[#091528] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Todas las Fechas
              </button>
            </div>

            <input
              type="date"
              value={filtroFecha !== 'HOY' && filtroFecha !== 'TODAS' ? filtroFecha : ''}
              onChange={(e) => setFiltroFecha(e.target.value || 'HOY')}
              title="Filtrar por fecha específica"
              className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-mono font-semibold text-slate-700 bg-white"
            />

            <input
              type="text"
              value={filtroAgendaQ}
              onChange={(e) => setFiltroAgendaQ(e.target.value)}
              placeholder="Buscar en agenda..."
              className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs text-slate-700 bg-white w-40"
            />

            <select
              value={filtroServicio}
              onChange={(e) => setFiltroServicio(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 bg-white"
            >
              <option value="TODOS">Todas las Especialidades</option>
              {ESPECIALIDADES_INSTITUTO.map((esp) => (
                <option key={esp} value={esp}>{esp}</option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => abrirModalAgendar({ paciente: null, modo: 'inscrito' })}
              className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black cursor-pointer"
            >
              + Nueva Cita
            </button>
          </div>
        </div>

        {errorAgenda && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-800">
            {errorAgenda}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#091528] text-white text-[10px] font-black uppercase tracking-wider">
                <th className="py-3 px-4">Código</th>
                <th className="py-3 px-4">Fecha / Hora</th>
                <th className="py-3 px-4">Paciente / Historia</th>
                <th className="py-3 px-4">Servicio / Especialidad</th>
                <th className="py-3 px-4">Consultorio</th>
                <th className="py-3 px-4">Tipo</th>
                <th className="py-3 px-4">Estado</th>
                <th className="py-3 px-4 text-right">Control</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cargando ? (
                <tr><td colSpan="8" className="py-8 text-center text-slate-400">Cargando agenda de citas...</td></tr>
              ) : citas.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-10 text-center text-slate-400 space-y-2">
                    <p>No hay citas registradas para el filtro actual.</p>
                    <button
                      type="button"
                      onClick={() => abrirModalAgendar({ paciente: null, modo: 'inscrito' })}
                      className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
                    >
                      Agendar Primera Cita en Ventanilla
                    </button>
                  </td>
                </tr>
              ) : (
                citas.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-bold text-blue-700 whitespace-nowrap">{c.codigo_cita}</td>
                    <td className="py-3 px-4 font-mono font-semibold text-slate-700 whitespace-nowrap">
                      {c.fecha_cita} · {c.hora_cita}
                      {c.fecha_cita === fechaHoy && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-black">
                          HOY
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-black text-slate-900">{c.nombre_paciente}</p>
                      <p className="font-mono text-[10px] text-slate-500">C.I: {c.cedula_paciente} · {c.numero_historia}</p>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-800">{c.servicio}</td>
                    <td className="py-3 px-4 text-slate-700">{c.consultorio}</td>
                    <td className="py-3 px-4 text-slate-600">{c.tipo_atencion}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-black border ${ESTADO_CITA_STYLE[c.estado] || ESTADO_CITA_STYLE['En Espera']}`}>
                        {c.estado}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                      {c.estado === 'En Espera' && (
                        <>
                          <button
                            onClick={() => handleEstado(c.id, 'En Consulta')}
                            className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold cursor-pointer"
                          >
                            Pasar a Consulta
                          </button>
                          <button
                            onClick={() => handleEstado(c.id, 'Cancelada')}
                            className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-[10px] font-bold cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </>
                      )}
                      {c.estado === 'En Consulta' && (
                        <button
                          onClick={() => handleEstado(c.id, 'Atendido')}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer"
                        >
                          Finalizar
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {toastCita && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl bg-emerald-900 text-white text-xs font-bold shadow-xl border border-emerald-700 flex items-center gap-2.5">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          <span>{toastCita}</span>
        </div>
      )}

      <ModalAsignarCita
        abierto={modalCitaAbierto}
        cerrar={() => setModalCitaAbierto(false)}
        paciente={pacienteEncontrado}
        modoInicial={modoModalCita}
        cedulaInicial={cedulaModalCita}
        alGuardarExitoso={(cita) => {
          setPacienteEncontrado(null)
          setCoincidenciasMultiples([])
          setNoInscritoTermino('')
          setTerminoBusqueda('')
          if (cita?.fecha_cita && cita.fecha_cita !== fechaHoy && filtroFecha === 'HOY') {
            setFiltroFecha('TODAS')
          }
          if (cita?.servicio && filtroServicio !== 'TODOS' && filtroServicio !== cita.servicio) {
            setFiltroServicio('TODOS')
          }
          cargarPacientesRapidos()
          cargarCitas()
          setToastCita(`Cita ${cita.codigo_cita} agendada para ${cita.nombre_paciente} (${cita.fecha_cita} · ${cita.hora_cita}) en ${cita.consultorio}.`)
          setTimeout(() => setToastCita(''), 5000)
        }}
      />
    </div>
  )
}
