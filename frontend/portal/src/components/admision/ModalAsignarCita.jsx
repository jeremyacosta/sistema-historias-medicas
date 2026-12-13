// ============================================================
//  src/components/admision/ModalAsignarCita.jsx
//  Modal de Control de Citas — Ventanilla Consulta Externa / Admisión
//  Campos: Paciente (verificado), Servicio, Tipo, Fecha, Hora, Consultorio
//  Instituto Municipal de Salud Ana Francisca Pérez de León
// ============================================================

import { useState } from 'react'
import { ESPECIALIDADES_INSTITUTO, CONSULTORIOS_INSTITUTO, TIPOS_CITA } from '../../api/servicios'
import { crearCita } from '../../api/citas'

export default function ModalAsignarCita({ abierto, cerrar, paciente, alGuardarExitoso }) {
  const [form, setForm] = useState({
    servicio: ESPECIALIDADES_INSTITUTO[0],
    tipo_atencion: 'Primera Vez',
    fecha_cita: new Date().toISOString().split('T')[0],
    hora_cita: '08:30',
    consultorio: CONSULTORIOS_INSTITUTO[0],
    medico_asignado: '',
    motivo_consulta: '',
    triaje: 'IV',
  })
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  if (!abierto || !paciente) return null

  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    setGuardando(true)
    setError('')
    try {
      const cita = await crearCita({
        cedula_paciente: paciente.cedula,
        nombre_paciente: paciente.nombre_completo || `${paciente.nombre || ''} ${paciente.apellido || ''}`.trim(),
        numero_historia: paciente.numero_historia,
        servicio: form.servicio,
        tipo_atencion: form.tipo_atencion,
        fecha_cita: form.fecha_cita,
        hora_cita: form.hora_cita,
        consultorio: form.consultorio,
        medico_asignado: form.medico_asignado || 'Por asignar',
        motivo_consulta: form.motivo_consulta || 'Control por Consulta Externa',
        triaje: form.tipo_atencion === 'Emergencia' ? 'II' : form.triaje,
      })
      alGuardarExitoso?.(cita)
      cerrar()
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'No se pudo asignar la cita.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) cerrar() }}
    >
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
        <div className="bg-[#091528] text-white px-6 py-4 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-amber-300">
              Control de Citas · Ventanilla de Admisión
            </p>
            <h3 className="text-base font-black mt-0.5">Asignar Servicio, Hora y Consultorio</h3>
          </div>
          <button onClick={cerrar} className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer">
            Cerrar
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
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
                onChange={(e) => set('servicio', e.target.value)}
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
              {guardando ? 'Registrando...' : 'Confirmar y Asignar Cita'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
