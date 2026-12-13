// ============================================================
//  src/components/seguridad/ModalRegistroPacienteOnline.jsx
//  Autorregistro Online Blindado de Pacientes para Teleasistencia
//  Incluye: Foto obligatoria de Cédula, Reto Anti-Bot y Rate Limit IP
//  Instituto Municipal de Salud Ana Francisca Pérez de León
//  © 2026 · Jeremy Acosta & Eli Araujo · USM · MPPS DS-7
// ============================================================

import { useState, useMemo } from 'react'
import { registrarPacienteOnline } from '../../api/registroOnline'

const PREGUNTAS_SEGURIDAD = [
  '¿Cuál es el nombre de su primer colegio o liceo?',
  '¿En qué hospital o maternidad nació?',
  '¿Cuál es el segundo nombre de su abuela materna?',
  '¿Cuál fue el nombre de su primera mascota de la infancia?',
  '¿Cuál es la calle o sector donde creció de niño/a?',
]

export default function ModalRegistroPacienteOnline({ isOpen, onClose, onRegistroExitoso }) {
  const reto = useMemo(() => {
    const a = 3 + Math.floor(Math.random() * 6)
    const b = 2 + Math.floor(Math.random() * 7)
    return { a, b, esperado: a + b }
  }, [isOpen])

  const [form, setForm] = useState({
    cedula: '',
    nombre: '',
    apellido: '',
    fecha_nacimiento: '',
    sexo: 'M',
    telefono: '',
    email: '',
    direccion: '',
    password: '',
    passwordConfirm: '',
    pregunta_seguridad: PREGUNTAS_SEGURIDAD[0],
    respuesta_seguridad: '',
    motivo_teleconsulta: '',
    foto_cedula_b64: '',
    respuestaReto: '',
  })
  const [nombreArchivo, setNombreArchivo] = useState('')
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const [exito, setExito] = useState(null)

  if (!isOpen) return null

  const set = (k, v) => setForm((prev) => ({ ...prev, [k]: v }))

  const handleArchivoCedula = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('El archivo de la cédula debe ser una imagen (JPG, PNG o WEBP).')
      return
    }
    if (file.size > 2.5 * 1024 * 1024) {
      setError('La imagen de la cédula no puede superar 2.5 MB.')
      return
    }
    setError('')
    setNombreArchivo(file.name)
    const reader = new FileReader()
    reader.onload = () => set('foto_cedula_b64', String(reader.result || ''))
    reader.readAsDataURL(file)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (Number(form.respuestaReto) !== reto.esperado) {
      setError('La verificación humana (suma anti-bot) es incorrecta.')
      return
    }
    if (form.password !== form.passwordConfirm) {
      setError('Las contraseñas no coinciden.')
      return
    }
    if (!form.foto_cedula_b64) {
      setError('Debe adjuntar una fotografía legible de su Cédula de Identidad para validación en Admisión.')
      return
    }

    setCargando(true)
    try {
      const resp = await registrarPacienteOnline({
        cedula: form.cedula,
        nombre: form.nombre,
        apellido: form.apellido,
        fecha_nacimiento: form.fecha_nacimiento,
        sexo: form.sexo,
        telefono: form.telefono,
        email: form.email,
        direccion: form.direccion,
        password: form.password,
        pregunta_seguridad: form.pregunta_seguridad,
        respuesta_seguridad: form.respuesta_seguridad,
        foto_cedula_b64: form.foto_cedula_b64,
        motivo_teleconsulta: form.motivo_teleconsulta || null,
      })
      setExito(resp)
      if (onRegistroExitoso) onRegistroExitoso(resp?.data?.cedula)
    } catch (err) {
      const msg = err.response?.data?.message || err.response?.data?.detail || err.message || 'Error al procesar el registro online.'
      setError(msg)
    } finally {
      setCargando(false)
    }
  }

  const cerrarYLimpiar = () => {
    setExito(null)
    setError('')
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">

        {/* Cabecera Esmeralda */}
        <div
          className="px-6 py-5 text-white flex items-center justify-between flex-shrink-0"
          style={{ background: 'linear-gradient(135deg, #022c22 0%, #059669 100%)' }}
        >
          <div>
            <span className="text-[10px] font-mono font-black uppercase tracking-widest bg-white/15 px-2.5 py-0.5 rounded-full text-emerald-200">
              Portal Ciudadano · Teleasistencia Online M6
            </span>
            <h3 className="text-lg font-black mt-1">Registro Online de Paciente</h3>
            <p className="text-xs text-emerald-100 mt-0.5">
              Verificación por cédula en Admisión · Protegido contra registros falsos
            </p>
          </div>
          <button
            type="button"
            onClick={cerrarYLimpiar}
            className="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Contenido */}
        <div className="p-6 overflow-y-auto flex-1">
          {exito ? (
            <div className="text-center py-6 space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <svg className="w-9 h-9" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h4 className="text-xl font-black text-slate-900">Registro Enviado con Éxito</h4>
              <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                {exito.message}
              </p>
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 max-w-sm mx-auto text-xs space-y-1.5 text-left">
                <p><strong>Cédula de Acceso:</strong> <span className="font-mono">{exito.data?.cedula}</span></p>
                <p><strong>Historia Provisional:</strong> <span className="font-mono text-emerald-700 font-bold">{exito.data?.numero_historia_provisional}</span></p>
                <p><strong>Estado:</strong> Pendiente de validación de cédula por Admisión</p>
              </div>
              <button
                type="button"
                onClick={cerrarYLimpiar}
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-md cursor-pointer"
              >
                Ir a Iniciar Sesión
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] font-black text-slate-500 uppercase block mb-1">Cédula (solo números) *</label>
                  <input value={form.cedula} onChange={(e) => set('cedula', e.target.value)} placeholder="Ej: 28123456" required className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-mono" />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-500 uppercase block mb-1">Nombres *</label>
                  <input value={form.nombre} onChange={(e) => set('nombre', e.target.value)} required className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50" />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-500 uppercase block mb-1">Apellidos *</label>
                  <input value={form.apellido} onChange={(e) => set('apellido', e.target.value)} required className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] font-black text-slate-500 uppercase block mb-1">Fecha de Nacimiento *</label>
                  <input type="date" value={form.fecha_nacimiento} onChange={(e) => set('fecha_nacimiento', e.target.value)} required className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-mono" />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-500 uppercase block mb-1">Sexo *</label>
                  <select value={form.sexo} onChange={(e) => set('sexo', e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-semibold">
                    <option value="M">Masculino</option>
                    <option value="F">Femenino</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-500 uppercase block mb-1">Teléfono Celular VE *</label>
                  <input value={form.telefono} onChange={(e) => set('telefono', e.target.value)} placeholder="0412-1234567" required className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-mono" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-black text-slate-500 uppercase block mb-1">Correo Electrónico *</label>
                  <input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="paciente@correo.com" required className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50" />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-500 uppercase block mb-1">Dirección de Residencia</label>
                  <input value={form.direccion} onChange={(e) => set('direccion', e.target.value)} placeholder="Sector, Calle, Municipio Sucre" className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-black text-slate-500 uppercase block mb-1">Contraseña (8+ chars, 1 Mayús, 1 Núm) *</label>
                  <input type="password" value={form.password} onChange={(e) => set('password', e.target.value)} required className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50" />
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-500 uppercase block mb-1">Confirmar Contraseña *</label>
                  <input type="password" value={form.passwordConfirm} onChange={(e) => set('passwordConfirm', e.target.value)} required className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-black text-slate-500 uppercase block mb-1">Pregunta de Seguridad *</label>
                  <select value={form.pregunta_seguridad} onChange={(e) => set('pregunta_seguridad', e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50">
                    {PREGUNTAS_SEGURIDAD.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-500 uppercase block mb-1">Respuesta Secreta *</label>
                  <input value={form.respuesta_seguridad} onChange={(e) => set('respuesta_seguridad', e.target.value)} required className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50" />
                </div>
              </div>

              {/* Carga Obligatoria de Foto de Cédula */}
              <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                <label className="text-[10px] font-black text-emerald-900 uppercase tracking-wider block">
                  Verificación de Identidad — Foto de Cédula de Identidad (Obligatoria) *
                </label>
                <p className="text-[11px] text-emerald-800">
                  El personal de Admisión revisará esta imagen para asignarte tu Historia Clínica Oficial (HPL) y evitar registros duplicados o falsos.
                </p>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleArchivoCedula}
                  required
                  className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-emerald-600 file:text-white hover:file:bg-emerald-700 cursor-pointer"
                />
                {form.foto_cedula_b64 && (
                  <div className="flex items-center gap-3 pt-2">
                    <img src={form.foto_cedula_b64} alt="Vista previa cédula" className="h-16 rounded-lg border border-emerald-300 object-cover" />
                    <span className="text-[11px] font-bold text-emerald-800 truncate">{nombreArchivo}</span>
                  </div>
                )}
              </div>

              {/* Motivo de Teleconsulta Inicial (Opcional) */}
              <div>
                <label className="text-[10px] font-black text-slate-500 uppercase block mb-1">
                  Motivo de Teleconsulta Inicial (Opcional — crea tu primera solicitud online de inmediato)
                </label>
                <textarea
                  rows={2}
                  value={form.motivo_teleconsulta}
                  onChange={(e) => set('motivo_teleconsulta', e.target.value)}
                  placeholder="Ej: Control tensional, cefalea o consulta médica remota..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50"
                />
              </div>

              {/* Reto Anti-Bot */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <span className="text-[10px] font-black uppercase text-slate-500 block">Verificación Anti-Bot</span>
                  <span className="text-xs font-bold text-slate-800">¿Cuánto es {reto.a} + {reto.b}? *</span>
                </div>
                <input
                  type="number"
                  value={form.respuestaReto}
                  onChange={(e) => set('respuestaReto', e.target.value)}
                  required
                  placeholder="Resultado"
                  className="w-28 px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono font-bold text-center"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={cerrarYLimpiar} className="px-4 py-2.5 rounded-xl font-bold text-slate-600 hover:bg-slate-100 cursor-pointer">
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={cargando}
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black shadow-md disabled:opacity-50 cursor-pointer"
                >
                  {cargando ? 'Validando y Registrando...' : 'Completar Registro Online'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
