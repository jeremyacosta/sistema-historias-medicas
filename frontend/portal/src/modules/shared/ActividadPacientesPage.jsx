// ============================================================
//  src/modules/shared/ActividadPacientesPage.jsx
//  Dashboard de Control y Actividad de Pacientes por Servicio
//  Compartido en Consola Administrativa (/admin/actividad)
//  y Portal de Admisión (/admision/actividad)
//  DISEÑO: "Cosmos Medical" — Fondo Blanco Institucional
//  Instituto Municipal de Salud Ana Francisca Pérez de León
//  © 2026 · Jeremy Acosta & Eli Araujo · USM · MPPS DS-7
// ============================================================

import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { obtenerActividadPacientes } from '../../api/admin'

const TRIAJE_META = {
  I:   { label: 'Nivel I · Reanimación',  color: '#DC2626', bg: 'bg-red-50',     text: 'text-red-700',     border: 'border-red-200' },
  II:  { label: 'Nivel II · Emergencia',  color: '#EA580C', bg: 'bg-orange-50',  text: 'text-orange-700',  border: 'border-orange-200' },
  III: { label: 'Nivel III · Urgencia',   color: '#CA8A04', bg: 'bg-amber-50',   text: 'text-amber-700',   border: 'border-amber-200' },
  IV:  { label: 'Nivel IV · Consulta',    color: '#16A34A', bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  V:   { label: 'Nivel V · No Urgente',   color: '#2563EB', bg: 'bg-blue-50',    text: 'text-blue-700',    border: 'border-blue-200' },
}

const COLORES_BARRAS = [
  '#2563EB', '#7C3AED', '#059669', '#D97706', '#0EA5E9', '#DC2626', '#4F46E5', '#0D9488'
]

export default function ActividadPacientesPage() {
  const { usuario } = useAuth()
  const [dias, setDias] = useState(30)
  const [datos, setDatos] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  const cargar = useCallback(async () => {
    setCargando(true)
    setError('')
    try {
      const res = await obtenerActividadPacientes(dias)
      setDatos(res)
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'No se pudo cargar la analítica de actividad.')
    } finally {
      setCargando(false)
    }
  }, [dias])

  useEffect(() => {
    cargar()
  }, [cargar])

  const kpis = datos?.kpis || {}
  const porServicio = datos?.por_servicio || []
  const porTriaje = datos?.por_triaje || []
  const porEstadoCita = datos?.por_estado_cita || []
  const evolucionDiaria = datos?.evolucion_diaria || []
  const actividadReciente = datos?.actividad_reciente || []

  const maxServicio = Math.max(...porServicio.map(s => s.atenciones), 1)
  const maxDiario = Math.max(...evolucionDiaria.map(d => d.total), 1)
  const totalTriaje = porTriaje.reduce((acc, t) => acc + t.cantidad, 0) || 1
  const servicioLider = porServicio[0] || null

  const esAdmin = usuario?.rol === 'admin'

  return (
    <div className="max-w-[1600px] mx-auto space-y-6 pb-12">

      {/* ── HEADER DE COMANDO ANALÍTICO ── */}
      <section className="rounded-3xl bg-white border border-slate-200/90 shadow-sm p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider text-white ${esAdmin ? 'bg-violet-600' : 'bg-amber-600'}`}>
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              Control y Analítica de Pacientes · PostgreSQL 16
            </span>
            <span className="text-xs font-mono text-slate-400">MPPS Distrito Sanitario N° 7</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Dashboard de Actividad y Afluencia por Servicios
          </h1>
          <p className="text-xs text-slate-500">
            Evaluación en tiempo real de la cantidad de pacientes, demanda por especialidad/sección y control operativo general del instituto.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { label: '7 días', val: 7 },
            { label: '30 días', val: 30 },
            { label: '90 días', val: 90 },
            { label: 'Histórico', val: 3650 },
          ].map(opt => (
            <button
              key={opt.val}
              onClick={() => setDias(opt.val)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                dias === opt.val
                  ? 'bg-[#091528] text-white border-[#091528] shadow-sm'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
          <button
            onClick={cargar}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all cursor-pointer"
          >
            Actualizar
          </button>
        </div>
      </section>

      {error && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">
          {error}
        </div>
      )}

      {/* ── KPIs PRINCIPALES (HUD) ── */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {[
          { label: 'Pacientes Registrados', valor: kpis.total_pacientes ?? 0, sub: 'Expedientes F-052', accent: 'text-blue-700', bg: 'bg-blue-50 border-blue-200' },
          { label: 'Actividad Total', valor: kpis.total_actividad ?? 0, sub: `Últimos ${dias === 3650 ? 'todo' : dias + 'd'}`, accent: 'text-slate-900', bg: 'bg-slate-50 border-slate-200' },
          { label: 'Citas Asignadas', valor: kpis.total_citas ?? 0, sub: 'Control Ventanilla', accent: 'text-amber-700', bg: 'bg-amber-50 border-amber-200' },
          { label: 'Notas SOAP (M2)', valor: kpis.total_notas_soap ?? 0, sub: 'Evoluciones Médicas', accent: 'text-sky-700', bg: 'bg-sky-50 border-sky-200' },
          { label: 'Récipes F-001', valor: kpis.total_recetas ?? 0, sub: 'Sellados SHA-256', accent: 'text-violet-700', bg: 'bg-violet-50 border-violet-200' },
          { label: 'Paraclínicos M8', valor: kpis.total_paraclinicos ?? 0, sub: 'Lab y Rayos X', accent: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200' },
        ].map(k => (
          <div key={k.label} className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm flex flex-col justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">{k.label}</span>
            <p className={`text-3xl font-black tabular-nums mt-2 ${k.accent}`}>{cargando ? '—' : k.valor}</p>
            <span className={`inline-block mt-2 text-[10px] font-bold px-2 py-0.5 rounded-md border w-fit ${k.bg} ${k.accent}`}>
              {k.sub}
            </span>
          </div>
        ))}
      </section>

      {/* ── GRÁFICAS PRINCIPALES ── */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">

        {/* GRÁFICA 1: RANKING DE AFLUENCIA POR SERVICIO / SECCIÓN */}
        <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-black text-slate-900">Afluencia de Pacientes por Servicio / Sección</h2>
              <p className="text-xs text-slate-500">Identifica qué áreas reciben mayor demanda clínica (citas, morbilidad, notas y estudios).</p>
            </div>
            {servicioLider && (
              <div className="px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-right">
                <span className="text-[9px] font-black uppercase text-blue-600 block">Sección con Mayor Demanda</span>
                <span className="text-xs font-black text-blue-950">{servicioLider.servicio} ({servicioLider.porcentaje}%)</span>
              </div>
            )}
          </div>

          {porServicio.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No hay actividad registrada en el rango seleccionado. Al asignar citas, registrar morbilidad o emitir notas médicas, la distribución aparecerá aquí en vivo.
            </div>
          ) : (
            <div className="space-y-4">
              {porServicio.map((s, idx) => {
                const ancho = Math.max(Math.round((s.atenciones / maxServicio) * 100), 4)
                const color = COLORES_BARRAS[idx % COLORES_BARRAS.length]
                return (
                  <div key={s.servicio} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-5 h-5 rounded-md bg-slate-100 text-slate-700 font-mono text-[10px] font-black flex items-center justify-center flex-shrink-0">
                          {idx + 1}
                        </span>
                        <span className="font-bold text-slate-800 truncate">{s.servicio}</span>
                      </div>
                      <div className="flex items-center gap-3 flex-shrink-0 font-mono text-[11px] tabular-nums">
                        <span className="text-slate-500">{s.pacientes_unicos} pac.</span>
                        <span className="font-black text-slate-900">{s.atenciones} act.</span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 font-black text-slate-700">{s.porcentaje}%</span>
                      </div>
                    </div>
                    <div className="w-full h-3.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-700"
                        style={{ width: `${ancho}%`, background: color }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* GRÁFICA 2 + 3: EVOLUCIÓN DIARIA Y SEMÁFORO MANCHESTER */}
        <div className="xl:col-span-5 space-y-6">

          {/* Evolución Diaria (Últimos 7 días) */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 space-y-4">
            <div className="pb-2 border-b border-slate-100">
              <h2 className="text-sm font-black text-slate-900">Evolución de Actividad Diaria (Últimos 7 Días)</h2>
              <p className="text-[11px] text-slate-500">Volumen diario consolidado de atenciones y registros clínicos.</p>
            </div>
            <div className="h-44 flex items-end justify-between gap-2 pt-4">
              {evolucionDiaria.map((d) => {
                const altura = d.total > 0 ? Math.max(Math.round((d.total / maxDiario) * 100), 12) : 4
                return (
                  <div key={d.fecha_completa} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                    <span className="text-[10px] font-mono font-black text-slate-700 tabular-nums">{d.total}</span>
                    <div className="w-full bg-slate-100 rounded-t-lg h-28 flex items-end overflow-hidden">
                      <div
                        className="w-full rounded-t-lg transition-all duration-500"
                        style={{
                          height: `${altura}%`,
                          background: d.total > 0 ? 'linear-gradient(180deg, #2563EB 0%, #1E40AF 100%)' : '#E2E8F0',
                        }}
                      />
                    </div>
                    <span className="text-[10px] font-mono text-slate-500">{d.fecha}</span>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Semáforo Manchester + Estado de Citas */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 space-y-4">
            <h2 className="text-sm font-black text-slate-900 border-b border-slate-100 pb-2">
              Distribución Triaje Manchester &amp; Estado de Citas
            </h2>
            <div className="space-y-2.5">
              {porTriaje.map((t) => {
                const meta = TRIAJE_META[t.nivel] || TRIAJE_META.IV
                const pct = Math.round((t.cantidad / totalTriaje) * 100)
                return (
                  <div key={t.nivel} className="flex items-center gap-3 text-xs">
                    <span className={`w-36 text-[10px] font-black px-2 py-0.5 rounded-md border ${meta.bg} ${meta.text} ${meta.border}`}>
                      {meta.label}
                    </span>
                    <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: meta.color }} />
                    </div>
                    <span className="w-12 text-right font-mono font-bold text-slate-700 tabular-nums">{t.cantidad}</span>
                  </div>
                )
              })}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-slate-100">
              {porEstadoCita.map((ec) => (
                <div key={ec.estado} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-center">
                  <p className="text-lg font-black text-slate-900 tabular-nums">{ec.cantidad}</p>
                  <p className="text-[10px] font-bold text-slate-500">{ec.estado}</p>
                </div>
              ))}
            </div>
          </div>

        </div>
      </div>

      {/* ── TABLA DE CONTROL GENERAL DE ACTIVIDAD RECIENTE ── */}
      <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-black text-slate-900">Control General de Actividad Reciente de Pacientes</h2>
            <p className="text-xs text-slate-500">Últimos movimientos combinados: citas, notas de evolución SOAP, morbilidad y récipes.</p>
          </div>
          <span className="text-[11px] font-mono font-bold text-slate-500">{actividadReciente.length} registros</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                {['Fecha', 'Tipo de Actividad', 'Paciente', 'Cédula', 'Servicio / Sección', 'Responsable', 'Folio / Estado'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {actividadReciente.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    Sin movimientos recientes en el período seleccionado.
                  </td>
                </tr>
              ) : actividadReciente.map((a, i) => (
                <tr key={i} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-slate-500 whitespace-nowrap">{a.fecha}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 font-bold text-[10px]">
                      {a.tipo}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-bold text-slate-900 whitespace-nowrap">{a.paciente}</td>
                  <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap">{a.cedula}</td>
                  <td className="px-4 py-3 text-slate-700 font-medium whitespace-nowrap">{a.servicio}</td>
                  <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{a.responsable}</td>
                  <td className="px-4 py-3 font-mono text-[10px] font-bold text-slate-700 whitespace-nowrap">{a.estado}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

    </div>
  )
}
