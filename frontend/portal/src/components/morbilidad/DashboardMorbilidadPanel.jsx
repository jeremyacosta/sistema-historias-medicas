// ============================================================
//  src/components/morbilidad/DashboardMorbilidadPanel.jsx
//  Dashboard Epidemiológico de Morbilidad y Padecimientos (M3)
//  Alimentado automáticamente por Historias F-051, Notas SOAP,
//  Récipes F-001 y EPI-12 · Filtros: Día / Semana / Mes / Año
//  DISEÑO: "Cosmos Medical" — Gráficas SVG Vectoriales
//  Instituto Municipal de Salud Ana Francisca Pérez de León
//  © 2026 · Jeremy Acosta & Eli Araujo · USM · MPPS DS-7
// ============================================================

import { useState, useEffect, useCallback } from 'react'
import { obtenerDashboardMorbilidad } from '../../api/morbilidad'

const PALETA = ['#2563EB', '#059669', '#D97706', '#7C3AED', '#DC2626', '#0EA5E9', '#4F46E5', '#0D9488']

function GraficaDonutSVG({ items, total }) {
  const top = items.slice(0, 6)
  const radius = 58
  const circumference = 2 * Math.PI * radius
  let acumulado = 0

  if (total === 0 || top.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-xs text-slate-400">
        Sin padecimientos registrados en este período.
      </div>
    )
  }

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative w-44 h-44 flex-shrink-0">
        <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90">
          <circle cx="80" cy="80" r={radius} fill="none" stroke="#F1F5F9" strokeWidth="20" />
          {top.map((item, idx) => {
            const frac = item.cantidad / total
            const dash = frac * circumference
            const offset = -acumulado * circumference
            acumulado += frac
            return (
              <circle
                key={item.enfermedad + idx}
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke={PALETA[idx % PALETA.length]}
                strokeWidth="20"
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={offset}
                className="transition-all duration-700"
              />
            )
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-black text-slate-900 tabular-nums">{total}</span>
          <span className="text-[9px] font-black uppercase tracking-wider text-slate-400">Casos</span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2">
        {top.map((item, idx) => (
          <div key={item.enfermedad + idx} className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: PALETA[idx % PALETA.length] }} />
              <span className="font-mono text-[10px] font-bold text-slate-500 flex-shrink-0">{item.cie10}</span>
              <span className="font-semibold text-slate-800 truncate">{item.enfermedad}</span>
            </div>
            <div className="flex items-center gap-2 font-mono text-[11px] flex-shrink-0 tabular-nums">
              <span className="font-black text-slate-900">{item.cantidad}</span>
              <span className="text-slate-400 w-10 text-right">{item.porcentaje}%</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function GraficaTendenciaAreaSVG({ puntos }) {
  if (!puntos || puntos.length === 0) return null
  const W = 560
  const H = 190
  const padX = 36
  const padTop = 24
  const padBot = 34
  const maxVal = Math.max(...puntos.map((p) => p.casos), 1)
  const stepX = puntos.length > 1 ? (W - padX * 2) / (puntos.length - 1) : 0

  const coords = puntos.map((p, i) => {
    const x = padX + i * stepX
    const y = padTop + (1 - p.casos / maxVal) * (H - padTop - padBot)
    return { ...p, x, y }
  })

  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ')
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${H - padBot} L ${coords[0].x.toFixed(1)} ${H - padBot} Z`

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-52 min-w-[420px]">
        <defs>
          <linearGradient id="morbGradBlue" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2563EB" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#2563EB" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {/* Líneas guía */}
        {[0, 0.5, 1].map((f) => {
          const y = padTop + (1 - f) * (H - padTop - padBot)
          return (
            <g key={f}>
              <line x1={padX} y1={y} x2={W - padX} y2={y} stroke="#E2E8F0" strokeDasharray="3 3" />
              <text x={padX - 6} y={y + 3} textAnchor="end" fontSize="9" fill="#94A3B8" fontFamily="monospace">
                {Math.round(f * maxVal)}
              </text>
            </g>
          )
        })}
        <path d={areaPath} fill="url(#morbGradBlue)" />
        <path d={linePath} fill="none" stroke="#2563EB" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        {coords.map((c, i) => (
          <g key={i}>
            <circle cx={c.x} cy={c.y} r="4.5" fill="#FFFFFF" stroke="#2563EB" strokeWidth="2.5" />
            {c.casos > 0 && (
              <text x={c.x} y={c.y - 9} textAnchor="middle" fontSize="10" fontWeight="bold" fill="#0F172A" fontFamily="monospace">
                {c.casos}
              </text>
            )}
            <text x={c.x} y={H - 12} textAnchor="middle" fontSize="9.5" fill="#64748B" fontFamily="monospace">
              {c.etiqueta}
            </text>
          </g>
        ))}
      </svg>
    </div>
  )
}

export default function DashboardMorbilidadPanel() {
  const [periodo, setPeriodo] = useState('mes')
  const [data, setData] = useState(null)
  const [cargando, setCargando] = useState(true)

  const cargar = useCallback(async () => {
    setCargando(true)
    try {
      const res = await obtenerDashboardMorbilidad(periodo)
      setData(res)
    } catch (err) {
      console.error('[DashboardMorbilidad]', err)
    } finally {
      setCargando(false)
    }
  }, [periodo])

  useEffect(() => {
    cargar()
  }, [cargar])

  const kpis = data?.kpis || {}
  const topEnf = data?.top_enfermedades || []
  const porServicio = data?.por_servicio || []
  const evolucion = data?.evolucion_temporal || []
  const porSexo = data?.por_sexo || []
  const porEtario = data?.por_grupo_etario || []

  const maxEnf = Math.max(...topEnf.map((e) => e.cantidad), 1)
  const maxEtario = Math.max(...porEtario.map((g) => g.cantidad), 1)
  const totalSexo = porSexo.reduce((a, s) => a + s.cantidad, 0) || 1

  return (
    <div className="p-6 space-y-6 bg-[#f8fafc]/60">

      {/* Barra de período: Día / Semana / Mes / Año */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div>
          <span className="text-[10px] font-black uppercase tracking-widest text-blue-600">
            Vigilancia Epidemiológica en Vivo · Alimentada por Historias Clínicas
          </span>
          <h2 className="text-base font-black text-slate-900">
            Panorama de Enfermedades y Padecimientos — {data?.rango_label || 'Cargando...'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'dia', label: 'Día' },
            { id: 'semana', label: 'Semana' },
            { id: 'mes', label: 'Mes' },
            { id: 'ano', label: 'Año' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPeriodo(opt.id)}
              className={`px-4 py-2 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                periodo === opt.id
                  ? 'bg-[#091528] text-white border-[#091528] shadow-sm'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
          <button
            type="button"
            onClick={cargar}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
          >
            Actualizar
          </button>
        </div>
      </div>

      {/* KPIs Epidemiológicos */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Casos Clínicos Analizados</span>
          <p className="text-3xl font-black text-slate-900 tabular-nums mt-1">{cargando ? '—' : (kpis.total_casos ?? 0)}</p>
          <p className="text-[10px] text-slate-500 mt-1 font-mono">
            EPI-12: {kpis.fuentes?.epi12 ?? 0} · F-051: {kpis.fuentes?.emergencias_051 ?? 0} · SOAP: {kpis.fuentes?.notas_soap ?? 0} · F-001: {kpis.fuentes?.recetas_001 ?? 0}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Pacientes Únicos Evaluados</span>
          <p className="text-3xl font-black text-blue-700 tabular-nums mt-1">{cargando ? '—' : (kpis.pacientes_unicos ?? 0)}</p>
          <p className="text-[10px] text-blue-600 mt-1 font-semibold">Con trazabilidad por cédula</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Padecimientos Distintos</span>
          <p className="text-3xl font-black text-emerald-700 tabular-nums mt-1">{cargando ? '—' : (kpis.enfermedades_distintas ?? 0)}</p>
          <p className="text-[10px] text-emerald-600 mt-1 font-semibold">Diagnósticos CIE-10 / SOAP</p>
        </div>

        <div className="bg-white rounded-2xl border border-blue-200 p-5 shadow-xs bg-gradient-to-br from-white to-blue-50/50">
          <span className="text-[10px] font-black uppercase tracking-wider text-blue-600">Padecimiento Predominante</span>
          <p className="text-sm font-black text-slate-900 mt-1.5 line-clamp-2">{kpis.padecimiento_principal || '—'}</p>
          <p className="text-[11px] font-mono font-bold text-blue-700 mt-1">
            {kpis.cie10_principal || '—'} · {kpis.porcentaje_principal ?? 0}% del total
          </p>
        </div>
      </div>

      {/* Gráfica 1 (Donut) + Gráfica 2 (Curva de Tendencia) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-sm font-black text-slate-900">Proporción de Padecimientos Principales</h3>
            <p className="text-[11px] text-slate-500">Distribución porcentual de las patologías más frecuentes.</p>
          </div>
          <GraficaDonutSVG items={topEnf} total={kpis.total_casos ?? 0} />
        </div>

        <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs space-y-4">
          <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-black text-slate-900">Curva de Evolución Epidemiológica</h3>
              <p className="text-[11px] text-slate-500">Comportamiento temporal de casos según el filtro ({periodo.toUpperCase()}).</p>
            </div>
            <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 uppercase">
              Serie Temporal
            </span>
          </div>
          <GraficaTendenciaAreaSVG puntos={evolucion} />
        </div>
      </div>

      {/* Gráfica 3 (Ranking Completo de Enfermedades) + Gráfica 4 (Demografía & Servicios) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-sm font-black text-slate-900">Ranking de Enfermedades y Diagnósticos (Cantidades)</h3>
            <p className="text-[11px] text-slate-500">Consolidado automático desde historias F-051, evoluciones SOAP, récipes F-001 y morbilidad EPI-12.</p>
          </div>
          {topEnf.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">Sin datos diagnósticos en este rango.</p>
          ) : (
            <div className="space-y-3">
              {topEnf.map((e, i) => (
                <div key={e.enfermedad + i} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-2 py-0.5 rounded bg-slate-100 font-mono text-[10px] font-black text-slate-700 flex-shrink-0">
                        {e.cie10}
                      </span>
                      <span className="font-bold text-slate-800 truncate">{e.enfermedad}</span>
                    </div>
                    <span className="font-mono text-[11px] font-black text-slate-900 flex-shrink-0 tabular-nums">
                      {e.cantidad} casos ({e.porcentaje}%)
                    </span>
                  </div>
                  <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${Math.max(Math.round((e.cantidad / maxEnf) * 100), 4)}%`,
                        background: PALETA[i % PALETA.length],
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="xl:col-span-5 space-y-6">
          {/* Demografía: Grupos Etarios y Sexo */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs space-y-4">
            <h3 className="text-sm font-black text-slate-900 border-b border-slate-100 pb-2">
              Perfil Demográfico de Pacientes Atendidos
            </h3>
            <div className="space-y-2.5">
              {porEtario.map((g) => (
                <div key={g.grupo} className="flex items-center gap-3 text-xs">
                  <span className="w-24 font-bold text-slate-600">{g.grupo}</span>
                  <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-600"
                      style={{ width: `${g.cantidad > 0 ? Math.max(Math.round((g.cantidad / maxEtario) * 100), 6) : 0}%` }}
                    />
                  </div>
                  <span className="w-8 text-right font-mono font-black text-slate-800 tabular-nums">{g.cantidad}</span>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100">
              {porSexo.map((s) => (
                <div key={s.sexo} className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">{s.sexo}</span>
                  <span className="text-sm font-black font-mono text-slate-900 tabular-nums">
                    {s.cantidad} ({Math.round((s.cantidad / totalSexo) * 100)}%)
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Distribución por Servicio */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs space-y-3">
            <h3 className="text-sm font-black text-slate-900 border-b border-slate-100 pb-2">
              Casos por Servicio / Sección Hospitalaria
            </h3>
            {porServicio.length === 0 ? (
              <p className="text-xs text-slate-400">Sin servicios con actividad en el período.</p>
            ) : (
              <div className="space-y-2">
                {porServicio.map((s) => (
                  <div key={s.servicio} className="flex items-center justify-between text-xs py-1 border-b border-slate-50 last:border-0">
                    <span className="font-semibold text-slate-700 truncate pr-2">{s.servicio}</span>
                    <span className="font-mono font-black text-slate-900 tabular-nums flex-shrink-0">
                      {s.cantidad} ({s.porcentaje}%)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

    </div>
  )
}
