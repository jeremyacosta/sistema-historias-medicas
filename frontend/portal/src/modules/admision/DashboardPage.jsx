// ============================================================
//  src/modules/admision/DashboardPage.jsx — Ventanilla Consulta Externa
//  M1 — Verificación por Cédula + Sistema de Control de Citas
//  Instituto Municipal de Salud Ana Francisca Pérez de León
//  © 2026 · Jeremy Acosta & Eli Araujo · USM · MPPS DS-7
// ============================================================

import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { buscarPacientePorCedula } from '../../api/pacientes'
import { listarCitas, cambiarEstadoCita } from '../../api/citas'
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

  const [tipoCedula, setTipoCedula] = useState('V')
  const [numeroCedula, setNumeroCedula] = useState('')
  const [errorBusqueda, setErrorBusqueda] = useState('')
  const [pacienteEncontrado, setPacienteEncontrado] = useState(null)
  const [noInscritoCedula, setNoInscritoCedula] = useState('')

  const [citas, setCitas] = useState([])
  const [filtroServicio, setFiltroServicio] = useState('TODOS')
  const [cargando, setCargando] = useState(true)
  const [modalCitaAbierto, setModalCitaAbierto] = useState(false)

  const cargarCitas = async () => {
    setCargando(true)
    try {
      const data = await listarCitas({ servicio: filtroServicio })
      setCitas(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('[AdmisionDashboard] Error cargando citas:', err)
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    cargarCitas()
  }, [filtroServicio])

  const handleBuscarPaciente = async (e) => {
    e.preventDefault()
    const limpia = numeroCedula.trim().replace(/\D/g, '')
    if (!limpia) {
      setErrorBusqueda('Ingrese el número de cédula para verificar inscripción.')
      return
    }
    setErrorBusqueda('')
    setPacienteEncontrado(null)
    setNoInscritoCedula('')

    const encontrado = await buscarPacientePorCedula(limpia)
    if (encontrado) {
      setPacienteEncontrado(encontrado)
    } else {
      setNoInscritoCedula(limpia)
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
                ADMISIÓN · CONSULTA EXTERNA Y CONTROL DE CITAS
              </span>
              <span className="text-xs font-bold text-slate-600">
                Instituto Municipal de Salud Ana Francisca Pérez de León
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Recepción, Verificación de Inscripción y Citas
            </h1>
            <p className="text-xs text-slate-500 max-w-2xl">
              Operador en ventanilla: <strong className="text-slate-700">{usuario?.nombre_completo || 'Admisión'}</strong> · Verifique por cédula si el paciente posee historia F-052 y asigne servicio, fecha, hora y consultorio. (Acceso administrativo protegido: sin lectura de historias clínicas privadas).
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Citas Registradas', valor: stats.total, color: 'text-slate-900' },
              { label: 'En Espera',         valor: stats.enEspera, color: 'text-amber-600' },
              { label: 'En Consulta',       valor: stats.enConsulta, color: 'text-blue-600' },
              { label: 'Atendidos',         valor: stats.atendidos, color: 'text-emerald-600' },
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
              Paso 1 — Verificar por Cédula si el Paciente está Inscrito
            </h2>
            <p className="text-xs text-slate-500">
              Si ya posee expediente se asigna la cita directo; si es primera vez se abre el Formato 052.
            </p>
          </div>
          <button
            onClick={() => navigate('/admision/pacientes')}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer self-start sm:self-auto"
          >
            Ir al Censo Completo F-052
          </button>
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
            value={numeroCedula}
            onChange={(e) => setNumeroCedula(e.target.value)}
            placeholder="Ingrese número de cédula (ej. 30047210)..."
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-semibold focus:border-amber-500 focus:outline-none"
          />
          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black uppercase tracking-wider cursor-pointer"
          >
            Verificar Paciente
          </button>
        </form>

        {errorBusqueda && <p className="text-xs font-bold text-rose-600">{errorBusqueda}</p>}

        {pacienteEncontrado && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700">
                Paciente Inscrito en el Sistema
              </span>
              <p className="text-base font-black text-slate-900">
                {pacienteEncontrado.nombre_completo} · <span className="font-mono text-sm">{pacienteEncontrado.numero_historia}</span>
              </p>
              <p className="text-xs text-slate-600">
                C.I: {pacienteEncontrado.cedula} · Teléfono: {pacienteEncontrado.telefono_principal || 'No registrado'}
              </p>
            </div>
            <button
              onClick={() => setModalCitaAbierto(true)}
              className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black cursor-pointer shadow-sm"
            >
              Paso 2: Asignar Servicio, Hora y Consultorio
            </button>
          </div>
        )}

        {noInscritoCedula && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-black text-amber-900 uppercase">Paciente No Inscrito (C.I: {noInscritoCedula})</p>
              <p className="text-xs text-amber-800 mt-0.5">
                Debe registrarse primero su ficha demográfica inicial (Formato 052) para generar su número de historia.
              </p>
            </div>
            <button
              onClick={() => navigate(`/admision/pacientes?cedula=${tipoCedula}${noInscritoCedula}`)}
              className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
            >
              Inscribir y Abrir F-052
            </button>
          </div>
        )}
      </section>

      {/* ── AGENDA / COLA DE CITAS DE CONSULTA EXTERNA ─────────── */}
      <section className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider">
              Control de Citas y Turnos por Consultorio
            </h2>
            <p className="text-xs text-slate-500">Agenda sincronizada en tiempo real con los consultorios médicos.</p>
          </div>
          <select
            value={filtroServicio}
            onChange={(e) => setFiltroServicio(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 bg-white"
          >
            <option value="TODOS">Todas las Especialidades</option>
            {ESPECIALIDADES_INSTITUTO.map((esp) => (
              <option key={esp} value={esp}>{esp}</option>
            ))}
          </select>
        </div>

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
                <tr><td colSpan="8" className="py-8 text-center text-slate-400">No hay citas registradas para el filtro actual.</td></tr>
              ) : (
                citas.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-bold text-blue-700">{c.codigo_cita}</td>
                    <td className="py-3 px-4 font-mono font-semibold text-slate-700 whitespace-nowrap">
                      {c.fecha_cita} · {c.hora_cita}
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
                        <button
                          onClick={() => handleEstado(c.id, 'En Consulta')}
                          className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold cursor-pointer"
                        >
                          Pasar a Consulta
                        </button>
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

      <ModalAsignarCita
        abierto={modalCitaAbierto}
        cerrar={() => setModalCitaAbierto(false)}
        paciente={pacienteEncontrado}
        alGuardarExitoso={() => {
          setPacienteEncontrado(null)
          setNumeroCedula('')
          cargarCitas()
        }}
      />
    </div>
  )
}
