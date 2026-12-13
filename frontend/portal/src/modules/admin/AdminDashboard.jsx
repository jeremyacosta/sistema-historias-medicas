// ============================================================
//  src/modules/admin/AdminDashboard.jsx
//  Consola Administrativa — Cosmos Clinical Command
//  Exclusivo para Soporte, Usuarios (M4), Auditoría (M7) y Telemetría
//  Instituto Municipal de Salud Ana Francisca Pérez de León
// ============================================================

import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import {
  listarUsuariosAdmin,
  listarAuditoriaAdmin,
  obtenerTelemetriaAdmin,
} from '../../api/admin'

const ROL_DISPLAY = {
  admin:    { label: 'Administrador', color: '#7C3AED', bg: 'bg-violet-50', text: 'text-violet-700', border: 'border-violet-200' },
  medico:   { label: 'Médico',        color: '#2563EB', bg: 'bg-blue-50',   text: 'text-blue-700',   border: 'border-blue-200'   },
  admision: { label: 'Admisión',      color: '#D97706', bg: 'bg-amber-50',  text: 'text-amber-700',  border: 'border-amber-200'  },
  paciente: { label: 'Paciente',      color: '#059669', bg: 'bg-emerald-50',text: 'text-emerald-700',border: 'border-emerald-200'},
}

const NIVEL_AUDITORIA = {
  info:    { dot: '#2563EB', label: 'INFO',    bg: 'bg-blue-50',   text: 'text-blue-700',   border: 'border-blue-200'   },
  success: { dot: '#16A34A', label: 'OK',      bg: 'bg-green-50',  text: 'text-green-700',  border: 'border-green-200'  },
  warning: { dot: '#D97706', label: 'ALERTA',  bg: 'bg-amber-50',  text: 'text-amber-700',  border: 'border-amber-200'  },
  error:   { dot: '#DC2626', label: 'ERROR',   bg: 'bg-red-50',    text: 'text-red-700',    border: 'border-red-200'    },
}

const IconUsuarios = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
  </svg>
)
const IconAuditoria = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
  </svg>
)
const IconDB = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4" />
  </svg>
)

export default function AdminDashboard() {
  const { usuario } = useAuth()
  const navigate    = useNavigate()
  const [tabActivo, setTabActivo]   = useState('auditoria')
  const [usuarios, setUsuarios]     = useState([])
  const [auditoria, setAuditoria]   = useState([])
  const [telemetria, setTelemetria] = useState(null)

  useEffect(() => {
    Promise.all([
      listarUsuariosAdmin().catch(() => []),
      listarAuditoriaAdmin({ limit: 15 }).catch(() => []),
      obtenerTelemetriaAdmin().catch(() => null),
    ]).then(([u, a, t]) => {
      setUsuarios(Array.isArray(u) ? u : [])
      setAuditoria(Array.isArray(a) ? a : [])
      setTelemetria(t)
    })
  }, [])

  const inicialesA = `${usuario?.nombre?.[0] || 'J'}${usuario?.apellido?.[0] || 'G'}`

  return (
    <div className="space-y-6">

      {/* ── HEADER — Consola Administrativa ── */}
      <div
        className="rounded-2xl p-5 text-white relative overflow-hidden"
        style={{
          background: 'linear-gradient(135deg, #3b0764 0%, #6d28d9 50%, #7c3aed 100%)',
          boxShadow: '0 8px 32px rgba(124,58,237,0.25)',
        }}
      >
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center text-xl font-black shadow-lg backdrop-blur-sm flex-shrink-0">
              {inicialesA}
            </div>
            <div>
              <span className="text-[10px] font-bold bg-white/20 border border-white/30 px-2 py-0.5 rounded-full tracking-widest uppercase">
                Consola de Soporte e Ingeniería · Acceso Administrativo
              </span>
              <h2 className="text-xl font-black leading-tight mt-1">
                {usuario?.nombre_completo || 'Ing. Jesús González'}
              </h2>
              <p className="text-violet-200 text-xs font-medium mt-0.5">
                Gestión de Cuentas (M4) y Auditoría Forense (M7) · Sin acceso a historias clínicas privadas
              </p>
            </div>
          </div>

          <button
            onClick={() => navigate('/admin/usuarios')}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-violet-700 hover:bg-violet-50 text-xs font-bold transition-all shadow-lg cursor-pointer self-start sm:self-auto"
          >
            <IconUsuarios />
            Gestionar Usuarios
          </button>
        </div>

        <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-white/15">
          {[
            { label: 'Usuarios Activos',      valor: telemetria?.usuarios_activos ?? usuarios.filter(u => u.estado === 'activo').length, dot: '#34d399' },
            { label: 'Sesiones Activas',      valor: telemetria?.sesiones_activas ?? 1, dot: '#818cf8' },
            { label: 'Eventos Auditoría',     valor: auditoria.length, dot: '#fbbf24' },
            { label: 'Base de Datos',         valor: telemetria?.bd_estado === 'operativa' ? 'ONLINE' : 'LOCAL', dot: '#34d399' },
          ].map((k) => (
            <div key={k.label} className="space-y-0.5">
              <div className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: k.dot }} />
                <span className="text-[9px] text-white/60 uppercase tracking-wider truncate">{k.label}</span>
              </div>
              <p className="text-2xl font-black tabular-nums">{k.valor}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── ACCESOS RÁPIDOS ADMINISTRATIVOS ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          {
            icon: <IconUsuarios />,
            titulo: 'Gestión de Usuarios (M4)',
            desc: 'Crear cuentas de Admisión, Historias y Médicos; editar cédulas y resetear claves',
            badge: 'M4',
            color: '#7C3AED',
            ruta: '/admin/usuarios',
          },
          {
            icon: <IconAuditoria />,
            titulo: 'Auditoría Forense (M7)',
            desc: 'Registro inmutable de inicios de sesión, acciones e IPs de origen',
            badge: 'M7',
            color: '#DC2626',
            ruta: '/admin/auditoria',
          },
          {
            icon: <IconDB />,
            titulo: 'Telemetría del Servidor',
            desc: telemetria?.bd_version || 'PostgreSQL Cloud · Estado operativo',
            badge: 'DB',
            color: '#059669',
            ruta: '/admin/dashboard',
          },
        ].map((acc) => (
          <button
            key={acc.titulo}
            onClick={() => navigate(acc.ruta)}
            className="bg-white rounded-2xl border border-slate-200/80 p-5 text-left hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer group"
          >
            <div className="flex items-start justify-between mb-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-md" style={{ background: acc.color }}>
                {acc.icon}
              </div>
              <span
                className="text-[9px] font-mono font-black px-2 py-0.5 rounded-lg border"
                style={{ color: acc.color, borderColor: `${acc.color}44`, background: `${acc.color}12` }}
              >
                {acc.badge}
              </span>
            </div>
            <h3 className="text-sm font-bold text-slate-900 group-hover:text-violet-700 transition-colors">{acc.titulo}</h3>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{acc.desc}</p>
          </button>
        ))}
      </div>

      {/* ── PANEL DUAL: USUARIOS + AUDITORÍA ── */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 flex items-center gap-3">
          {[
            { key: 'auditoria', label: 'Últimos Eventos de Auditoría' },
            { key: 'usuarios',  label: 'Personal Registrado' },
          ].map((t) => (
            <button
              key={t.key}
              onClick={() => setTabActivo(t.key)}
              className={`text-xs font-bold px-4 py-1.5 rounded-lg transition-colors cursor-pointer ${
                tabActivo === t.key ? 'bg-violet-600 text-white' : 'text-slate-500 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tabActivo === 'auditoria' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  {['Fecha / Hora', 'Usuario', 'Acción', 'Módulo', 'IP', 'Nivel'].map((h) => (
                    <th key={h} className="px-4 py-2.5 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditoria.map((r) => {
                  const nc = NIVEL_AUDITORIA[r.nivel] || NIVEL_AUDITORIA.info
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-bold text-slate-500 whitespace-nowrap">{r.fecha} {r.hora}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="font-bold text-slate-900">{r.usuario}</p>
                        <p className="text-slate-400 font-mono text-[10px]">{r.rol}</p>
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-slate-700 whitespace-nowrap">{r.accion}</td>
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{r.modulo}</td>
                      <td className="px-4 py-3 font-mono text-slate-400 whitespace-nowrap">{r.ip}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 text-[9px] font-black px-2 py-0.5 rounded-md border ${nc.bg} ${nc.text} ${nc.border}`}>
                          <span className="w-1.5 h-1.5 rounded-full" style={{ background: nc.dot }} />
                          {nc.label}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {tabActivo === 'usuarios' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  {['Nombre', 'Cédula', 'Rol', 'Estado', 'Correo', ''].map((h) => (
                    <th key={h} className="px-4 py-2.5 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {usuarios.map((u) => {
                  const rc = ROL_DISPLAY[u.rol] || ROL_DISPLAY.admision
                  return (
                    <tr key={u.id || u.cedula} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 whitespace-nowrap font-bold text-slate-900">
                        {u.nombre} {u.apellido}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap">{u.cedula}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={`text-[9px] font-black px-2 py-0.5 rounded-md border ${rc.bg} ${rc.text} ${rc.border}`}>
                          {rc.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-bold text-emerald-700">{u.estado}</td>
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{u.correo || '-'}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <button
                          onClick={() => navigate('/admin/usuarios')}
                          className="text-[10px] font-bold text-violet-600 hover:bg-violet-50 px-2.5 py-1 rounded-lg border border-violet-200 cursor-pointer"
                        >
                          Administrar
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  )
}
