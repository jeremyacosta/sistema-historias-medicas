// ============================================================
//  src/components/admision/ModalAsignarCita.jsx
//  Modal de Control de Citas — Ventanilla Consulta Externa / Admisión
//  Soporta paciente verificado, búsqueda rápida de inscritos y
//  registro rápido en ventanilla (incluyendo pacientes Sin Cédula)
//  Instituto Municipal de Salud Ana Francisca Pérez de León
// ============================================================

import { useEffect, useState } from 'react'
import { ESPECIALIDADES_INSTITUTO, CONSULTORIOS_INSTITUTO, TIPOS_CITA } from '../../api/servicios'
import { crearCita, getFechaLocalHoy } from '../../api/citas'
import { listarPacientes, registrarPacienteF052 } from '../../api/pacientes'

const SUGERENCIA_CONSULTORIO = (servicio) => {
  const s = (servicio || '').toLowerCase()
  if (s.includes('pediatr')) return 'Consultorio 2 — Pediatría'
  if (s.includes('emergencia')) return 'Sala de Emergencia / Observación'
  if (s.includes('traumatolog')) return 'Consultorio 3 — Traumatología'
  if (s.includes('ginecolog')) return 'Consultorio 4 — Ginecología'
  if (s.includes('neurocirug')) return 'Consultorio 5 — Neurocirugía'
  if (s.includes('rehabilitac') || s.includes('fisioterap')) return 'Sala de Rehabilitación y Fisioterapia'
  if (s.includes('eco')) return 'Sala de Ecos (Ecografía)'
  return 'Consultorio 1 — Medicina Adulto'
}

export default function ModalAsignarCita({
  abierto,
  cerrar,
  paciente,
  alGuardarExitoso,
  modoInicial = 'inscrito', // 'inscrito' | 'nuevo'
  cedulaInicial = '',
}) {
  const [modoPaciente, setModoPaciente] = useState(modoInicial)
  const [pacienteElegido, setPacienteElegido] = useState(paciente || null)
  const [listaPacientes, setListaPacientes] = useState([])
  const [filtroPac, setFiltroPac] = useState('')

  const [nuevoPac, setNuevoPac] = useState({
    nombres: '',
    apellidos: '',
    cedula: cedulaInicial || '',
    sin_cedula: false,
    telefono: '',
    fecha_nacimiento: '',
    sexo: 'M',
  })

  const [form, setForm] = useState({
    servicio: ESPECIALIDADES_INSTITUTO[0],
    tipo_atencion: 'Primera Vez',
    fecha_cita: getFechaLocalHoy(),
    hora_cita: '08:30',
    consultorio: CONSULTORIOS_INSTITUTO[0],
    medico_asignado: '',
    motivo_consulta: '',
    triaje: 'IV',
  })
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!abierto) return
    setError('')
    setPacienteElegido(paciente || null)
    setModoPaciente(paciente ? 'inscrito' : modoInicial)
    setFiltroPac('')
    setNuevoPac({
      nombres: '',
      apellidos: '',
      cedula: cedulaInicial || '',
      sin_cedula: false,
      telefono: '',
      fecha_nacimiento: '',
      sexo: 'M',
    })
    setForm({
      servicio: ESPECIALIDADES_INSTITUTO[0],
      tipo_atencion: 'Primera Vez',
      fecha_cita: getFechaLocalHoy(),
      hora_cita: `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`,
      consultorio: CONSULTORIOS_INSTITUTO[0],
      medico_asignado: '',
      motivo_consulta: '',
      triaje: 'IV',
    })
    if (!paciente) {
      listarPacientes().then((res) => {
        setListaPacientes(Array.isArray(res) ? res : [])
      }).catch(() => {})
    }
  }, [abierto, paciente, modoInicial, cedulaInicial])

  if (!abierto) return null

  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }))

  const handleCambioServicio = (nuevoServicio) => {
    setForm((p) => ({
      ...p,
      servicio: nuevoServicio,
      consultorio: SUGERENCIA_CONSULTORIO(nuevoServicio),
      tipo_atencion: nuevoServicio.toLowerCase().includes('emergencia') ? 'Emergencia' : p.tipo_atencion,
    }))
  }

  const pacientesFiltrados = listaPacientes.filter((p) => {
    const q = filtroPac.trim().toLowerCase()
    if (!q) return true
    const nom = (p.nombre_completo || `${p.nombre || ''} ${p.apellido || ''}`).toLowerCase()
    return (
      nom.includes(q) ||
      String(p.cedula || '').toLowerCase().includes(q) ||
      String(p.numero_historia || '').toLowerCase().includes(q)
    )
  })

  const handleSubmit = async (e) => {
    e.preventDefault()
    setGuardando(true)
    setError('')
    try {
      let pacObjetivo = paciente || pacienteElegido

      if (!pacObjetivo && modoPaciente === 'nuevo') {
        if (!nuevoPac.nombres.trim() || !nuevoPac.apellidos.trim()) {
          throw new Error('Ingrese al menos Nombres y Apellidos del paciente para registrarlo en ventanilla.')
        }
        const cedDigitos = nuevoPac.cedula.replace(/\D/g, '')
        if (!nuevoPac.sin_cedula && cedDigitos.length < 6) {
          throw new Error('Ingrese una cédula válida o marque la casilla "Sin Cédula (Provisional)".')
        }
        pacObjetivo = await registrarPacienteF052({
          nombres: nuevoPac.nombres.trim(),
          apellidos: nuevoPac.apellidos.trim(),
          cedula: nuevoPac.sin_cedula ? '' : cedDigitos,
          sin_cedula: nuevoPac.sin_cedula,
          telefono: nuevoPac.telefono.trim() || 'Por registrar',
          fecha_nacimiento: nuevoPac.fecha_nacimiento || '1990-01-01',
          sexo: nuevoPac.sexo,
          servicio: form.servicio,
          motivo_admision: form.motivo_consulta || 'Registro rápido en ventanilla para cita',
          triaje_actual: form.tipo_atencion === 'Emergencia' ? 'II' : 'IV',
        })
      }

      if (!pacObjetivo) {
        throw new Error('Seleccione un paciente inscrito o registre uno nuevo en la pestaña "Nuevo / Sin Cédula".')
      }

      const cita = await crearCita({
        cedula_paciente: pacObjetivo.cedula,
        nombre_paciente: pacObjetivo.nombre_completo || `${pacObjetivo.nombre || ''} ${pacObjetivo.apellido || ''}`.trim(),
        numero_historia: pacObjetivo.numero_historia,
        servicio: form.servicio,
        tipo_atencion: form.tipo_atencion,
        fecha_cita: form.fecha_cita || getFechaLocalHoy(),
        hora_cita: form.hora_cita || '08:30',
        consultorio: form.consultorio,
        medico_asignado: form.medico_asignado.trim() || 'Por asignar',
        motivo_consulta: form.motivo_consulta.trim() || 'Control por Consulta Externa',
        triaje: form.tipo_atencion === 'Emergencia' ? 'II' : form.triaje,
      })

      alGuardarExitoso?.(cita, pacObjetivo)
      cerrar()
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'No se pudo asignar la cita.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm overflow-y-auto"
      onClick={(e) => { if (e.target === e.currentTarget) cerrar() }}
    >
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-xl max-h-[94vh] flex flex-col overflow-hidden my-auto">
        <div className="bg-[#091528] text-white px-6 py-4 flex items-center justify-between flex-shrink-0">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-amber-300">
              Control de Citas · Ventanilla de Admisión
            </p>
            <h3 className="text-base font-black mt-0.5">Agendar Cita, Servicio y Consultorio</h3>
          </div>
          <button
            type="button"
            onClick={cerrar}
            className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer"
          >
            Cerrar
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs overflow-y-auto">
          {/* Bloque Paciente Seleccionado o Selector Ventanilla */}
          {paciente ? (
            <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 flex items-center justify-between">
              <div>
                <p className="font-black text-slate-900 text-sm">
                  {paciente.nombre_completo || `${paciente.nombre || ''} ${paciente.apellido || ''}`.trim()}
                </p>
                <p className="font-mono text-[11px] text-slate-600">
                  C.I: {paciente.cedula} · Historia: {paciente.numero_historia}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-black text-[10px] border border-emerald-200">
                Inscrito
              </span>
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => { setModoPaciente('inscrito'); setError('') }}
                  className={`flex-1 py-2 px-3 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                    modoPaciente === 'inscrito'
                      ? 'bg-[#091528] text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Paciente Inscrito
                </button>
                <button
                  type="button"
                  onClick={() => { setModoPaciente('nuevo'); setPacienteElegido(null); setError('') }}
                  className={`flex-1 py-2 px-3 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                    modoPaciente === 'nuevo'
                      ? 'bg-amber-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Nuevo / Sin Cédula (Ventanilla)
                </button>
              </div>

              {modoPaciente === 'inscrito' ? (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={filtroPac}
                    onChange={(e) => setFiltroPac(e.target.value)}
                    placeholder="Filtrar paciente por cédula, nombre o historia HPL..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-medium focus:border-amber-500 focus:outline-none"
                  />
                  <div className="max-h-32 overflow-y-auto divide-y divide-slate-100 bg-white rounded-xl border border-slate-200">
                    {pacientesFiltrados.length === 0 ? (
                      <div className="p-3 text-center text-slate-400">
                        Sin coincidencias. Cambie a &quot;Nuevo / Sin Cédula&quot; para inscribir en 1 paso.
                      </div>
                    ) : (
                      pacientesFiltrados.map((p) => {
                        const seleccionado = pacienteElegido?.cedula === p.cedula && pacienteElegido?.numero_historia === p.numero_historia
                        const nom = p.nombre_completo || `${p.nombre || ''} ${p.apellido || ''}`.trim()
                        return (
                          <button
                            key={p.id || p.cedula}
                            type="button"
                            onClick={() => setPacienteElegido(p)}
                            className={`w-full px-3 py-2 text-left flex items-center justify-between transition-colors cursor-pointer ${
                              seleccionado ? 'bg-amber-50 font-bold' : 'hover:bg-slate-50'
                            }`}
                          >
                            <div>
                              <p className="text-slate-900 font-bold">{nom}</p>
                              <p className="font-mono text-[10px] text-slate-500">
                                {p.tipo_cedula || 'V'}-{p.cedula} · {p.numero_historia}
                              </p>
                            </div>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                              seleccionado ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-600'
                            }`}>
                              {seleccionado ? 'Seleccionado' : 'Elegir'}
                            </span>
                          </button>
                        )
                      })
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">Nombres *</label>
                    <input
                      type="text"
                      value={nuevoPac.nombres}
                      onChange={(e) => setNuevoPac((p) => ({ ...p, nombres: e.target.value }))}
                      placeholder="Ej: Carlos"
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-slate-900 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">Apellidos *</label>
                    <input
                      type="text"
                      value={nuevoPac.apellidos}
                      onChange={(e) => setNuevoPac((p) => ({ ...p, apellidos: e.target.value }))}
                      placeholder="Ej: Mendoza"
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-slate-900 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">Cédula de Identidad</label>
                    <input
                      type="text"
                      disabled={nuevoPac.sin_cedula}
                      value={nuevoPac.sin_cedula ? 'Provisional SC' : nuevoPac.cedula}
                      onChange={(e) => setNuevoPac((p) => ({ ...p, cedula: e.target.value.replace(/\D/g, '') }))}
                      placeholder="Ej: 28111222"
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-mono font-bold text-slate-900 disabled:bg-slate-100 disabled:text-slate-400"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">Teléfono</label>
                    <input
                      type="text"
                      value={nuevoPac.telefono}
                      onChange={(e) => setNuevoPac((p) => ({ ...p, telefono: e.target.value }))}
                      placeholder="0412-0000000"
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-mono text-slate-900"
                    />
                  </div>
                  <div className="sm:col-span-2 flex items-center justify-between gap-3 pt-1">
                    <label className="inline-flex items-center gap-2 cursor-pointer text-[11px] font-bold text-slate-700">
                      <input
                        type="checkbox"
                        checked={nuevoPac.sin_cedula}
                        onChange={(e) => setNuevoPac((p) => ({ ...p, sin_cedula: e.target.checked }))}
                        className="rounded accent-amber-600 cursor-pointer"
                      />
                      <span>Sin Cédula (Menor / Emergencia · Genera código provisional)</span>
                    </label>
                    <select
                      value={nuevoPac.sexo}
                      onChange={(e) => setNuevoPac((p) => ({ ...p, sexo: e.target.value }))}
                      className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-bold text-slate-700"
                    >
                      <option value="M">Masc (M)</option>
                      <option value="F">Fem (F)</option>
                    </select>
                  </div>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-bold">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">Servicio / Especialidad</label>
              <select
                value={form.servicio}
                onChange={(e) => handleCambioServicio(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-800"
              >
                {ESPECIALIDADES_INSTITUTO.map((esp) => (
                  <option key={esp} value={esp}>{esp}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">Fecha de la Cita</label>
              <input
                type="date"
                required
                value={form.fecha_cita}
                onChange={(e) => set('fecha_cita', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 font-mono font-bold text-slate-800"
              />
            </div>

            <div>
              <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">Hora Asignada</label>
              <input
                type="time"
                required
                value={form.hora_cita}
                onChange={(e) => set('hora_cita', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 font-mono font-bold text-slate-800"
              />
            </div>

            <div>
              <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">Consultorio / Sala</label>
              <select
                value={form.consultorio}
                onChange={(e) => set('consultorio', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-800"
              >
                {CONSULTORIOS_INSTITUTO.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">Tipo de Atención</label>
              <select
                value={form.tipo_atencion}
                onChange={(e) => set('tipo_atencion', e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-800"
              >
                {TIPOS_CITA.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">Médico Asignado (Opcional)</label>
              <input
                type="text"
                value={form.medico_asignado}
                onChange={(e) => set('medico_asignado', e.target.value)}
                placeholder="Ej: Dr. Héctor Morales / Médico de Turno"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-slate-800"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-[10px] font-black uppercase text-slate-500 block mb-1">Motivo Administrativo de Consulta</label>
              <input
                type="text"
                value={form.motivo_consulta}
                onChange={(e) => set('motivo_consulta', e.target.value)}
                placeholder="Ej: Control consulta externa / Evaluación traumatología..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-slate-800"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={cerrar} className="px-4 py-2 rounded-xl font-bold text-slate-600 hover:bg-slate-100 cursor-pointer">
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando}
              className="px-5 py-2 rounded-xl font-bold text-white bg-amber-600 hover:bg-amber-700 cursor-pointer disabled:opacity-50"
            >
              {guardando ? 'Registrando...' : 'Confirmar y Agendar Cita'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
