// ============================================================
//  src/modules/admin/GestionUsuariosPage.jsx
//  M4 — Gestión de Personal Hospitalario (Conectado a PostgreSQL)
//  Instituto Municipal de Salud Ana Francisca Pérez de León
// ============================================================

import { useState, useEffect, useMemo } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { ESPECIALIDADES_INSTITUTO } from '../../api/servicios'
import {
  listarUsuariosAdmin,
  crearUsuarioAdmin,
  actualizarUsuarioAdmin,
  cambiarEstadoUsuarioAdmin,
  resetPasswordUsuarioAdmin,
} from '../../api/admin'

const ROL_CONFIG = {
  admin:    { label: 'Administrador', bg: 'bg-violet-50', text: 'text-violet-700', border: 'border-violet-200', dot: '#7C3AED' },
  medico:   { label: 'Médico',        bg: 'bg-blue-50',   text: 'text-blue-700',   border: 'border-blue-200',   dot: '#2563EB' },
  admision: { label: 'Admisión / Historias', bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', dot: '#D97706' },
  paciente: { label: 'Paciente',      bg: 'bg-emerald-50',text: 'text-emerald-700',border: 'border-emerald-200',dot: '#059669' },
}

const ESTADO_CONFIG = {
  activo:     { label: 'Activo',     bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', dot: '#16A34A', pulse: true  },
  suspendido: { label: 'Suspendido', bg: 'bg-amber-50',   text: 'text-amber-700',   border: 'border-amber-200',   dot: '#D97706', pulse: false },
  bloqueado:  { label: 'Bloqueado',  bg: 'bg-red-50',     text: 'text-red-700',     border: 'border-red-200',     dot: '#DC2626', pulse: false },
}

const ROLES_FILTRO = [
  { value: 'todos',    label: 'Todos los roles' },
  { value: 'admin',    label: 'Administrador' },
  { value: 'medico',   label: 'Médico' },
  { value: 'admision', label: 'Admisión / Historias' },
]

const IconBuscar = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
  </svg>
)
const IconMas = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
  </svg>
)
const IconCerrar = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
  </svg>
)

function ModalUsuarioForm({ usuarioEditar, onCerrar, onGuardar }) {
  const esEdicion = Boolean(usuarioEditar)
  const [form, setForm] = useState({
    nombre: usuarioEditar?.nombre || '',
    apellido: usuarioEditar?.apellido || '',
    cedula: usuarioEditar?.cedula || '',
    rol: usuarioEditar?.rol || 'admision',
    correo: usuarioEditar?.correo || '',
    telefono: usuarioEditar?.telefono || '',
    especialidad: usuarioEditar?.especialidad || '',
    mpps_numero: usuarioEditar?.mpps_numero || '',
    colegio_medico: usuarioEditar?.colegio_medico || '',
    areas_atencion: Array.isArray(usuarioEditar?.areas_atencion) ? usuarioEditar.areas_atencion : [],
    area_trabajo: usuarioEditar?.area_trabajo || '',
  })
  const [guardando, setGuardando] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  const set = (k, v) => setForm(prev => ({ ...prev, [k]: v }))
  const toggleArea = (area) => {
    setForm(prev => {
      const lista = prev.areas_atencion || []
      return {
        ...prev,
        areas_atencion: lista.includes(area) ? lista.filter(a => a !== area) : [...lista, area],
      }
    })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.nombre.trim() || !form.apellido.trim() || !form.cedula.trim()) {
      setErrorMsg('Nombre, apellido y cédula son obligatorios.')
      return
    }
    setGuardando(true)
    setErrorMsg('')
    try {
      await onGuardar(form, usuarioEditar?.id)
      onCerrar()
    } catch (err) {
      setErrorMsg(err.response?.data?.detail || err.message || 'No se pudo guardar el usuario.')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-xl max-h-[92vh] overflow-y-auto">
        <div
          className="px-6 py-4 border-b border-slate-100 flex items-center justify-between"
          style={{ background: 'linear-gradient(135deg, #3b0764 0%, #7c3aed 100%)' }}
        >
          <div>
            <p className="text-[9px] font-black text-violet-200 uppercase tracking-widest">M4 — Directorio del Personal</p>
            <h3 className="text-base font-black text-white">
              {esEdicion ? 'Editar Datos / Cédula del Usuario' : 'Registrar Nuevo Personal'}
            </h3>
          </div>
          <button onClick={onCerrar} className="w-8 h-8 rounded-lg bg-white/20 hover:bg-white/30 text-white flex items-center justify-center cursor-pointer">
            <IconCerrar />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-3.5 text-xs">
          {errorMsg && <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold">{errorMsg}</div>}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-black text-slate-500 uppercase block mb-1">Nombre</label>
              <input value={form.nombre} onChange={e => set('nombre', e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50" />
            </div>
            <div>
              <label className="text-[10px] font-black text-slate-500 uppercase block mb-1">Apellido</label>
              <input value={form.apellido} onChange={e => set('apellido', e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-black text-slate-500 uppercase block mb-1">Cédula de Identidad</label>
              <input value={form.cedula} onChange={e => set('cedula', e.target.value)} placeholder="Ej: 25333444" className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-mono" />
            </div>
            <div>
              <label className="text-[10px] font-black text-slate-500 uppercase block mb-1">Rol del Sistema</label>
              <select value={form.rol} onChange={e => set('rol', e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-semibold">
                <option value="admision">Admisión / Historias</option>
                <option value="medico">Médico (Consulta / Emergencia)</option>
                <option value="admin">Administrador (Soporte)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-black text-slate-500 uppercase block mb-1">Correo Electrónico</label>
              <input type="email" value={form.correo} onChange={e => set('correo', e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50" />
            </div>
            <div>
              <label className="text-[10px] font-black text-slate-500 uppercase block mb-1">Teléfono</label>
              <input value={form.telefono} onChange={e => set('telefono', e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50" />
            </div>
          </div>

          {form.rol === 'medico' && (
            <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-3">
              <p className="text-[10px] font-black text-blue-800 uppercase tracking-wider">
                Credenciales Profesionales del Médico
              </p>
              <div>
                <label className="text-[10px] font-black text-slate-600 uppercase block mb-1">Especialidad Médica</label>
                <input
                  list="lista-especialidades-medicas"
                  value={form.especialidad}
                  onChange={e => set('especialidad', e.target.value)}
                  placeholder="Ej: Medicina Interna, Pediatría, Cardiología..."
                  className="w-full px-3 py-2 rounded-xl border border-blue-200 bg-white font-medium"
                />
                <datalist id="lista-especialidades-medicas">
                  {ESPECIALIDADES_INSTITUTO.map((esp) => (
                    <option key={esp} value={esp} />
                  ))}
                  <option value="Medicina Interna" />
                  <option value="Medicina General" />
                  <option value="Pediatría" />
                  <option value="Cardiología" />
                  <option value="Ginecología y Obstetricia" />
                  <option value="Cirugía General" />
                  <option value="Traumatología y Ortopedia" />
                </datalist>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-black text-slate-600 uppercase block mb-1">N° Matrícula MPPS</label>
                  <input
                    value={form.mpps_numero}
                    onChange={e => set('mpps_numero', e.target.value)}
                    placeholder="Ej: MPPS 45.892"
                    className="w-full px-3 py-2 rounded-xl border border-blue-200 bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-600 uppercase block mb-1">N° Colegio Médico / ID</label>
                  <input
                    value={form.colegio_medico}
                    onChange={e => set('colegio_medico', e.target.value)}
                    placeholder="Ej: CM-18.234"
                    className="w-full px-3 py-2 rounded-xl border border-blue-200 bg-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-black text-slate-600 uppercase block mb-1">
                  Área / Consultorio Principal donde Trabaja
                </label>
                <input
                  value={form.area_trabajo}
                  onChange={e => set('area_trabajo', e.target.value)}
                  placeholder="Ej: Consultorio 2 · Medicina Interna / Box de Emergencia Adultos"
                  className="w-full px-3 py-2 rounded-xl border border-blue-200 bg-white font-medium"
                />
              </div>

              <div>
                <label className="text-[10px] font-black text-slate-600 uppercase block mb-1.5">
                  Áreas / Servicios donde Atiende (seleccione una o varias)
                </label>
                <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-2 rounded-xl bg-white border border-blue-200">
                  {[...ESPECIALIDADES_INSTITUTO, 'Teleasistencia Digital 24H', 'Hospitalización'].map((area) => {
                    const activa = (form.areas_atencion || []).includes(area)
                    return (
                      <button
                        type="button"
                        key={area}
                        onClick={() => toggleArea(area)}
                        className={`text-[10px] font-bold px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                          activa
                            ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-blue-50'
                        }`}
                      >
                        {activa ? '✓ ' : '+ '}{area}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {!esEdicion && (
            <div className="bg-violet-50 border border-violet-200 rounded-xl p-3 text-[10px] text-violet-800">
              Contraseña inicial asignada: <strong>Test1234!</strong>. El sistema exigirá cambiarla en el primer inicio de sesión.
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onCerrar} className="px-4 py-2 font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer">
              Cancelar
            </button>
            <button type="submit" disabled={guardando} className="px-5 py-2 font-bold text-white rounded-xl bg-violet-600 hover:bg-violet-700 cursor-pointer disabled:opacity-50">
              {guardando ? 'Guardando...' : esEdicion ? 'Guardar Cambios' : 'Crear Usuario'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function GestionUsuariosPage() {
  const { usuario } = useAuth()
  const [personal, setPersonal]           = useState([])
  const [cargando, setCargando]           = useState(true)
  const [busqueda, setBusqueda]           = useState('')
  const [filtroRol, setFiltroRol]         = useState('todos')
  const [modalUsuario, setModalUsuario]   = useState(null) // null | { modo: 'nuevo' } | { modo: 'editar', usr }
  const [toast, setToast]                 = useState('')

  const cargar = async () => {
    setCargando(true)
    try {
      const data = await listarUsuariosAdmin()
      setPersonal(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('[GestionUsuarios] Error:', err)
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    cargar()
  }, [])

  const notificar = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(''), 4000)
  }

  const personalFiltrado = useMemo(() => {
    const q = busqueda.toLowerCase().trim()
    return personal.filter(u => {
      const nom = `${u.nombre || ''} ${u.apellido || ''}`.toLowerCase()
      const matchBusqueda = !q || nom.includes(q) || String(u.cedula).includes(q) || (u.correo || '').toLowerCase().includes(q)
      const matchRol = filtroRol === 'todos' || u.rol === filtroRol
      return matchBusqueda && matchRol
    })
  }, [personal, busqueda, filtroRol])

  const stats = useMemo(() => ({
    total:       personal.length,
    activos:     personal.filter(u => u.estado === 'activo').length,
    suspendidos: personal.filter(u => u.estado === 'suspendido').length,
    medicos:     personal.filter(u => u.rol === 'medico').length,
    admision:    personal.filter(u => u.rol === 'admision').length,
  }), [personal])

  const handleGuardarUsuario = async (datos, usuarioId) => {
    if (usuarioId) {
      await actualizarUsuarioAdmin(usuarioId, datos)
      notificar('Datos del usuario actualizados en base de datos.')
    } else {
      await crearUsuarioAdmin(datos)
      notificar(`Cuenta creada para ${datos.nombre} ${datos.apellido}. Clave temporal: Test1234!`)
    }
    await cargar()
  }

  const handleToggleEstado = async (u) => {
    const nuevoEstado = u.estado === 'activo' ? 'suspendido' : 'activo'
    try {
      await cambiarEstadoUsuarioAdmin(u.id, nuevoEstado)
      notificar(`Estado de ${u.nombre} ${u.apellido} actualizado a ${nuevoEstado}.`)
      await cargar()
    } catch (err) {
      alert(err.response?.data?.detail || 'No se pudo cambiar el estado.')
    }
  }

  const handleResetPass = async (u) => {
    try {
      await resetPasswordUsuarioAdmin(u.id)
      notificar(`Contraseña de ${u.nombre} ${u.apellido} reseteada a Test1234!`)
    } catch (err) {
      alert(err.response?.data?.detail || 'No se pudo resetear la contraseña.')
    }
  }

  const inicialesAdmin = `${usuario?.nombre?.[0] || 'J'}${usuario?.apellido?.[0] || 'G'}`

  return (
    <div className="space-y-5">
      {/* Header */}
      <div
        className="rounded-2xl p-5 text-white relative overflow-hidden"
        style={{ background: 'linear-gradient(135deg, #3b0764 0%, #6d28d9 50%, #7c3aed 100%)', boxShadow: '0 8px 32px rgba(124,58,237,0.25)' }}
      >
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center text-xl font-black shadow-lg">
              {inicialesAdmin}
            </div>
            <div>
              <span className="text-[10px] font-bold bg-white/20 border border-white/30 px-2 py-0.5 rounded-full tracking-widest uppercase">
                M4 — Gestión de Personal Hospitalario
              </span>
              <h2 className="text-xl font-black leading-tight mt-1">Control de Cuentas del Instituto</h2>
              <p className="text-violet-200 text-xs font-medium mt-0.5">
                Responsable: {usuario?.nombre_completo || 'Ing. Jesús González'} · Cree y administre las cuentas del departamento
              </p>
            </div>
          </div>
          <button
            onClick={() => setModalUsuario({ modo: 'nuevo' })}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-violet-700 hover:bg-violet-50 text-xs font-bold shadow-lg cursor-pointer self-start sm:self-auto"
          >
            <IconMas />
            Nuevo Usuario
          </button>
        </div>

        <div className="relative z-10 grid grid-cols-2 sm:grid-cols-5 gap-3 mt-5 pt-4 border-t border-white/15">
          {[
            { label: 'Total Cuentas',      valor: stats.total,       dot: '#818cf8' },
            { label: 'Activas',            valor: stats.activos,     dot: '#34d399' },
            { label: 'Suspendidas',        valor: stats.suspendidos, dot: '#fbbf24' },
            { label: 'Médicos',            valor: stats.medicos,     dot: '#60a5fa' },
            { label: 'Admisión/Historias', valor: stats.admision,    dot: '#f59e0b' },
          ].map(k => (
            <div key={k.label} className="space-y-0.5">
              <div className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: k.dot }} />
                <span className="text-[9px] text-white/60 uppercase tracking-wider truncate">{k.label}</span>
              </div>
              <p className="text-2xl font-black tabular-nums">{k.valor}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Buscador y Filtros */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm px-5 py-4 flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative flex-1 w-full">
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
            <IconBuscar />
          </div>
          <input
            type="text"
            value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre, cédula o correo..."
            className="w-full text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-4 py-2 focus:outline-none focus:ring-2 focus:ring-violet-400"
          />
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap">
          {ROLES_FILTRO.map(r => (
            <button
              key={r.value}
              onClick={() => setFiltroRol(r.value)}
              className={`text-[10px] font-black px-3 py-1.5 rounded-lg border cursor-pointer ${
                filtroRol === r.value ? 'bg-violet-600 text-white border-violet-600' : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tabla */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                {['Personal', 'Cédula', 'Rol', 'Especialidad / ID Médico', 'Contacto', 'Estado', 'Acciones'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cargando ? (
                <tr><td colSpan="7" className="py-10 text-center text-slate-400">Cargando directorio desde PostgreSQL...</td></tr>
              ) : personalFiltrado.map(u => {
                const rc = ROL_CONFIG[u.rol] || ROL_CONFIG.admision
                const ec = ESTADO_CONFIG[u.estado] || ESTADO_CONFIG.activo
                return (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 whitespace-nowrap font-bold text-slate-900">
                      {u.nombre} {u.apellido}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700 whitespace-nowrap">{u.cedula}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1 text-[9px] font-black px-2 py-0.5 rounded-md border ${rc.bg} ${rc.text} ${rc.border}`}>
                        <span className="w-1.5 h-1.5 rounded-full" style={{ background: rc.dot }} />
                        {rc.label}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {u.rol === 'medico' ? (
                        <div className="space-y-1 max-w-xs">
                          <p className="font-bold text-blue-900 text-[11px]">{u.especialidad || 'Sin especialidad asignada'}</p>
                          <p className="text-[10px] font-mono text-slate-500">
                            {u.mpps_numero || 'MPPS N/D'}{u.colegio_medico ? ` · ${u.colegio_medico}` : ''}
                          </p>
                          {u.area_trabajo && (
                            <p className="text-[10px] font-semibold text-slate-700">
                              Área: {u.area_trabajo}
                            </p>
                          )}
                          {Array.isArray(u.areas_atencion) && u.areas_atencion.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              {u.areas_atencion.slice(0, 3).map((a) => (
                                <span key={a} className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                                  {a}
                                </span>
                              ))}
                              {u.areas_atencion.length > 3 && (
                                <span className="text-[9px] font-bold text-slate-400">+{u.areas_atencion.length - 3}</span>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-[10px] text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="text-slate-700">{u.correo || '-'}</p>
                      <p className="text-[10px] font-mono text-slate-400">{u.telefono || ''}</p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1 text-[9px] font-black px-2 py-0.5 rounded-md border ${ec.bg} ${ec.text} ${ec.border}`}>
                        <span className="w-1.5 h-1.5 rounded-full" style={{ background: ec.dot }} />
                        {ec.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap space-x-1.5">
                      <button
                        onClick={() => setModalUsuario({ modo: 'editar', usr: u })}
                        className="text-[10px] font-bold text-violet-700 bg-violet-50 hover:bg-violet-100 border border-violet-200 px-2.5 py-1 rounded-lg cursor-pointer"
                      >
                        Editar
                      </button>
                      <button
                        onClick={() => handleResetPass(u)}
                        className="text-[10px] font-bold text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-lg cursor-pointer"
                      >
                        Reset Clave
                      </button>
                      <button
                        onClick={() => handleToggleEstado(u)}
                        className="text-[10px] font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2.5 py-1 rounded-lg cursor-pointer"
                      >
                        {u.estado === 'activo' ? 'Suspender' : 'Activar'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl bg-violet-900 text-white text-xs font-bold shadow-xl">
          {toast}
        </div>
      )}

      {modalUsuario && (
        <ModalUsuarioForm
          usuarioEditar={modalUsuario.usr || null}
          onCerrar={() => setModalUsuario(null)}
          onGuardar={handleGuardarUsuario}
        />
      )}
    </div>
  )
}
