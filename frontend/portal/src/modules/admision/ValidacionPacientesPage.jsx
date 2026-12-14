// ============================================================
//  src/modules/admision/ValidacionPacientesPage.jsx
//  Bandeja de Cuarentena y Validación de Registros Online (M1)
//  Permite a Admisión verificar foto de cédula y Aprobar (HPL-)
//  o Rechazar/Purgar solicitudes falsas.
//  Instituto Municipal de Salud Ana Francisca Pérez de León
//  © 2026 · Jeremy Acosta & Eli Araujo · USM · MPPS DS-7
// ============================================================

import { useState, useEffect, useCallback } from 'react'
import {
  listarSolicitudesOnline,
  aprobarSolicitudOnline,
  rechazarSolicitudOnline,
} from '../../api/registroOnline'

export default function ValidacionPacientesPage() {
  const [estadoFiltro, setEstadoFiltro] = useState('pendiente')
  const [solicitudes, setSolicitudes] = useState([])
  const [cargando, setCargando] = useState(true)
  const [observaciones, setObservaciones] = useState({})
  const [procesandoId, setProcesandoId] = useState(null)
  const [imagenAmpliada, setImagenAmpliada] = useState(null)
  const [toast, setToast] = useState('')

  const cargar = useCallback(async () => {
    setCargando(true)
    try {
      const data = await listarSolicitudesOnline(estadoFiltro)
      setSolicitudes(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('[ValidacionPacientes]', err)
    } finally {
      setCargando(false)
    }
  }, [estadoFiltro])

  useEffect(() => {
    cargar()
  }, [cargar])

  const notificar = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(''), 4500)
  }

  const handleAprobar = async (sol) => {
    setProcesandoId(sol.id)
    try {
      const res = await aprobarSolicitudOnline(sol.id, observaciones[sol.id] || '')
      notificar(res.message || 'Paciente verificado y aprobado.')
      await cargar()
    } catch (err) {
      alert(err.response?.data?.detail || 'No se pudo aprobar la solicitud.')
    } finally {
      setProcesandoId(null)
    }
  }

  const handleRechazar = async (sol) => {
    const motivo = observaciones[sol.id] || 'Documento de identidad ilegible o datos no válidos.'
    if (!window.confirm(`¿Rechazar y desactivar la cuenta temporal de ${sol.nombre_completo} (C.I: ${sol.cedula})?`)) return
    setProcesandoId(sol.id)
    try {
      const res = await rechazarSolicitudOnline(sol.id, motivo)
      notificar(res.message || 'Solicitud rechazada y purgada.')
      await cargar()
    } catch (err) {
      alert(err.response?.data?.detail || 'No se pudo rechazar la solicitud.')
    } finally {
      setProcesandoId(null)
    }
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">

      {/* Header */}
      <section className="rounded-3xl bg-white border border-slate-200/90 shadow-sm p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-3 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-600 text-white">
              Control Anti-Spam · Cuarentena M1
            </span>
            <span className="text-xs font-mono text-slate-400">Autorregistro Online Teleasistencia</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            Validación de Pacientes Online
          </h1>
          <p className="text-xs text-slate-500">
            Verifique la fotografía de la cédula adjunta antes de emitir Historia Clínica Oficial (HPL) o purgue registros falsos.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'pendiente', label: 'Pendientes' },
            { id: 'aprobada', label: 'Aprobadas' },
            { id: 'rechazada', label: 'Rechazadas' },
            { id: 'todas', label: 'Todas' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setEstadoFiltro(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                estadoFiltro === tab.id
                  ? 'bg-[#091528] text-white border-[#091528]'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {toast && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold">
          {toast}
        </div>
      )}

      {/* Listado */}
      {cargando ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-xs text-slate-400">
          Cargando solicitudes de validación...
        </div>
      ) : solicitudes.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-xs text-slate-500">
          No hay solicitudes en estado <strong>{estadoFiltro}</strong> en este momento.
        </div>
      ) : (
        <div className="space-y-4">
          {solicitudes.map((sol) => (
            <div key={sol.id} className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">

              {/* Foto de Cédula */}
              <div className="lg:col-span-4 space-y-2">
                <span className="text-[10px] font-black uppercase text-slate-400 block">Fotografía de Cédula Adjunta</span>
                {sol.foto_cedula_b64 ? (
                  <button
                    type="button"
                    onClick={() => setImagenAmpliada(sol.foto_cedula_b64)}
                    className="w-full rounded-xl overflow-hidden border border-slate-200 hover:border-blue-400 transition-all cursor-pointer block"
                    title="Clic para ampliar fotografía"
                  >
                    <img src={sol.foto_cedula_b64} alt={`Cédula ${sol.cedula}`} className="w-full h-44 object-cover bg-slate-100" />
                  </button>
                ) : (
                  <div className="h-44 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center text-xs text-slate-400">
                    Sin imagen adjunta
                  </div>
                )}
                <p className="text-[10px] font-mono text-slate-400">IP de registro: {sol.ip_origen}</p>
              </div>

              {/* Datos y Acciones */}
              <div className="lg:col-span-8 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <div>
                    <h3 className="text-base font-black text-slate-900">{sol.nombre_completo}</h3>
                    <p className="text-xs font-mono text-slate-600">
                      C.I: V-{sol.cedula} · F. Nac: {sol.fecha_nacimiento} · Sexo: {sol.sexo}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase border ${
                      sol.estado === 'aprobada'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : sol.estado === 'rechazada'
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}
                  >
                    {sol.estado}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="text-[10px] font-black uppercase text-slate-400 block">Teléfono</span>
                    <span className="font-mono font-bold text-slate-800">{sol.telefono}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase text-slate-400 block">Correo</span>
                    <span className="font-medium text-slate-800">{sol.email}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase text-slate-400 block">Dirección</span>
                    <span className="text-slate-700">{sol.direccion || 'No indicada'}</span>
                  </div>
                </div>

                {sol.motivo_teleconsulta && (
                  <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 text-xs">
                    <span className="text-[10px] font-black uppercase text-blue-700 block">Motivo de Teleconsulta Inicial</span>
                    <p className="text-slate-800 mt-0.5">{sol.motivo_teleconsulta}</p>
                  </div>
                )}

                {sol.estado === 'pendiente' ? (
                  <div className="space-y-3 pt-2">
                    <input
                      type="text"
                      value={observaciones[sol.id] || ''}
                      onChange={(e) => setObservaciones((prev) => ({ ...prev, [sol.id]: e.target.value }))}
                      placeholder="Observación de Admisión (opcional al aprobar, recomendado al rechazar)..."
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={procesandoId === sol.id}
                        onClick={() => handleAprobar(sol)}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-sm cursor-pointer disabled:opacity-50"
                      >
                        Aprobar y Asignar Historia Oficial (HPL)
                      </button>
                      <button
                        type="button"
                        disabled={procesandoId === sol.id}
                        onClick={() => handleRechazar(sol)}
                        className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black text-xs shadow-sm cursor-pointer disabled:opacity-50"
                      >
                        Rechazar y Purgar Registro
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                    Revisado por <strong>{sol.revisado_por || 'Admisión'}</strong> — {sol.observacion_revision || 'Sin observaciones'}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Ampliación de Foto de Cédula */}
      {imagenAmpliada && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4"
          onClick={() => setImagenAmpliada(null)}
        >
          <div className="max-w-3xl w-full bg-white rounded-2xl p-3 space-y-2">
            <img src={imagenAmpliada} alt="Cédula ampliada" className="w-full max-h-[78vh] object-contain rounded-xl" />
            <div className="text-right">
              <button
                type="button"
                onClick={() => setImagenAmpliada(null)}
                className="px-4 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer"
              >
                Cerrar Vista
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
