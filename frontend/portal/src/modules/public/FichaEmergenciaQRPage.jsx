// ============================================================
//  src/modules/public/FichaEmergenciaQRPage.jsx
//  Vista Pública de Escaneo QR Vital de Emergencias (ISO/IEC 18004)
//  DISEÑO: "Cosmos Medical" — Carnet Biométrico de Respuesta Rápida
//  Instituto Municipal de Salud Ana Francisca Pérez de León
//  © 2026 · Jeremy Acosta & Eli Araujo · USM · MPPS DS-7
// ============================================================

import { useState, useEffect } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import axios from 'axios'

const API_BASE = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1'

function decodificarPayloadQR(encoded) {
  if (!encoded) return null
  try {
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
    const binStr = atob(padded)
    const bytes = Uint8Array.from(binStr, (c) => c.charCodeAt(0))
    const json = new TextDecoder().decode(bytes)
    return JSON.parse(json)
  } catch {
    return null
  }
}

export default function FichaEmergenciaQRPage() {
  const [searchParams] = useSearchParams()
  const ciParam = searchParams.get('ci') || ''
  const dataParam = searchParams.get('d') || ''

  const [ficha, setFicha] = useState(() => decodificarPayloadQR(dataParam))
  const [origenDatos, setOrigenDatos] = useState(dataParam ? 'offline' : 'cargando')
  const [errorMsg, setErrorMsg] = useState('')
  const [horaEscaneo] = useState(
    new Date().toLocaleString('es-VE', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    })
  )

  useEffect(() => {
    if (!ciParam) return
    let cancelado = false
    axios
      .get(`${API_BASE}/pacientes/emergencia-qr/${encodeURIComponent(ciParam)}`, { timeout: 5000 })
      .then((res) => {
        if (cancelado) return
        const d = res.data?.data
        if (d) {
          setFicha({
            nombre: d.nombre_completo,
            cedula: d.cedula,
            historia: d.numero_historia,
            fechaNacimiento: d.fecha_nacimiento,
            edad: d.edad,
            sexo: d.sexo,
            tipoSangre: d.tipo_sangre,
            alergias: d.alergias_conocidas,
            informacionVitalExtra: d.informacion_vital_extra,
            telefono: d.telefono_principal,
            contactoNombre: d.nombre_contacto_emergencia,
            contactoTel: d.telefono_emergencia,
            direccion: [d.direccion, d.municipio, d.estado_residencia].filter(Boolean).join(', '),
            verificado: d.verificado,
          })
          setOrigenDatos('vivo')
        }
      })
      .catch((err) => {
        if (cancelado) return
        if (err.response?.status === 403) {
          setErrorMsg(err.response.data?.detail || 'El titular desactivó el acceso público de su QR Vital.')
          setFicha(null)
        } else if (!dataParam) {
          setErrorMsg('No se pudo conectar con el servidor hospitalario ni se incluyeron datos offline en el QR.')
        }
      })
    return () => { cancelado = true }
  }, [ciParam, dataParam])

  const tieneAlergiaCritica =
    ficha?.alergias &&
    !['ninguna', 'ninguna conocida', 'negadas', 'no refiere', 'n/a', ''].includes(
      String(ficha.alergias).trim().toLowerCase()
    )

  const telEmergenciaLimpio = String(ficha?.contactoTel || '').replace(/[^\d+]/g, '')

  return (
    <div className="min-h-screen bg-[#f8fafc] py-6 px-4 flex flex-col items-center justify-center">
      <div className="w-full max-w-md space-y-4">

        {/* ── HEADER INSTITUCIONAL DE EMERGENCIA ── */}
        <header className="bg-[#091528] text-white rounded-3xl p-5 shadow-xl border border-slate-800">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-white p-1.5 flex items-center justify-center flex-shrink-0 shadow-md">
                <img
                  src="/IMSAFPL.jpg"
                  alt="Logo Instituto Municipal de Salud"
                  className="w-full h-full object-contain"
                  onError={(e) => { e.target.style.display = 'none' }}
                />
              </div>
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-emerald-300">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  QR Vital de Emergencia · MPPS DS-7
                </span>
                <h1 className="text-sm font-black leading-tight text-white truncate mt-0.5">
                  Inst. Municipal Ana Francisca Pérez de León
                </h1>
              </div>
            </div>
            <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase flex-shrink-0 ${
              origenDatos === 'vivo'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                : 'bg-blue-500/20 text-blue-200 border border-blue-400/40'
            }`}>
              {origenDatos === 'vivo' ? 'En Vivo' : 'Offline QR'}
            </span>
          </div>
        </header>

        {/* ── ERROR O CARGA ── */}
        {errorMsg ? (
          <div className="bg-white rounded-3xl border border-red-200 p-6 text-center shadow-sm space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <h2 className="text-base font-black text-slate-900">Acceso Restringido o No Disponible</h2>
            <p className="text-xs text-slate-600">{errorMsg}</p>
          </div>
        ) : !ficha ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center shadow-sm">
            <p className="text-xs font-bold text-slate-500">Verificando credencial clínica de emergencia...</p>
          </div>
        ) : (
          <>
            {/* ── TARJETA PRINCIPAL DEL TITULAR ── */}
            <section className="bg-white rounded-3xl border border-slate-200/90 shadow-lg overflow-hidden">
              {/* Banda superior de identificación */}
              <div className="p-5 bg-gradient-to-br from-emerald-900 via-emerald-950 to-slate-950 text-white space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-lg bg-white/10 border border-white/15 font-mono text-[11px] font-bold text-emerald-200">
                    Historia: {ficha.historia || 'N/R'}
                  </span>
                  <span className="text-[10px] font-mono text-white/60">ISO/IEC 18004</span>
                </div>

                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-300/80">Titular de Salud</p>
                  <h2 className="text-2xl font-black tracking-tight text-white mt-0.5">{ficha.nombre}</h2>
                  <p className="text-xs font-mono text-emerald-100/90 mt-1">
                    C.I. V-{ficha.cedula}
                    {ficha.edad ? ` · ${ficha.edad} años` : ''}
                    {ficha.sexo ? ` · Sexo: ${ficha.sexo}` : ''}
                  </p>
                </div>
              </div>

              {/* BLOQUE CRÍTICO: GRUPO SANGUÍNEO + ALERGIAS */}
              <div className="p-5 space-y-4">
                <div className="grid grid-cols-12 gap-3">
                  {/* Tipo de Sangre */}
                  <div className="col-span-5 rounded-2xl bg-rose-50 border-2 border-rose-200 p-3.5 flex flex-col items-center justify-center text-center">
                    <span className="text-[10px] font-black uppercase tracking-wider text-rose-600">Tipo de Sangre</span>
                    <span className="text-3xl font-black text-rose-700 font-mono mt-1">
                      {ficha.tipoSangre || 'N/R'}
                    </span>
                  </div>

                  {/* Alerta de Alergias */}
                  <div className={`col-span-7 rounded-2xl p-3.5 border-2 flex flex-col justify-between ${
                    tieneAlergiaCritica
                      ? 'bg-red-600 border-red-700 text-white shadow-md shadow-red-600/20'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  }`}>
                    <div className="flex items-center justify-between gap-1">
                      <span className={`text-[10px] font-black uppercase tracking-wider ${
                        tieneAlergiaCritica ? 'text-red-100' : 'text-emerald-700'
                      }`}>
                        Alerta Alérgica
                      </span>
                      {tieneAlergiaCritica && (
                        <span className="px-1.5 py-0.5 rounded bg-white/20 text-[9px] font-black uppercase">
                          Crítico
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-black leading-snug mt-1.5">
                      {ficha.alergias || 'Ninguna conocida'}
                    </p>
                  </div>
                </div>

                {/* INFORMACIÓN MÉDICA EXTRA / CIRUGÍAS / DISPOSITIVOS */}
                {ficha.informacionVitalExtra && (
                  <div className="rounded-2xl bg-amber-50 border-2 border-amber-300 p-4 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-800">
                        Información Médica Extra (Importancia Vital)
                      </span>
                      <span className="px-2 py-0.5 rounded bg-amber-200 text-amber-950 text-[9px] font-black uppercase">
                        Antecedente
                      </span>
                    </div>
                    <p className="text-xs font-bold text-slate-900 leading-relaxed">
                      {ficha.informacionVitalExtra}
                    </p>
                  </div>
                )}

                {/* CONTACTO DE EMERGENCIA CON BOTÓN DE LLAMADA DIRECTA */}
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                      Contacto de Emergencia
                    </span>
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  </div>

                  <div>
                    <p className="text-sm font-black text-slate-900">
                      {ficha.contactoNombre || ficha.contactoEmergencia || 'No especificado'}
                    </p>
                    {ficha.contactoTel && (
                      <p className="text-xs font-mono font-bold text-slate-600 mt-0.5">{ficha.contactoTel}</p>
                    )}
                  </div>

                  {telEmergenciaLimpio && (
                    <a
                      href={`tel:${telEmergenciaLimpio}`}
                      className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 transition-all"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                      </svg>
                      Llamar al Contacto de Emergencia
                    </a>
                  )}
                </div>

                {/* DATOS COMPLEMENTARIOS */}
                <div className="grid grid-cols-1 gap-2.5 text-xs pt-1">
                  {ficha.fechaNacimiento && (
                    <div className="flex items-center justify-between py-2 border-b border-slate-100">
                      <span className="text-slate-500 font-semibold">Fecha de Nacimiento</span>
                      <span className="font-mono font-bold text-slate-800">{ficha.fechaNacimiento}</span>
                    </div>
                  )}
                  {ficha.telefono && (
                    <div className="flex items-center justify-between py-2 border-b border-slate-100">
                      <span className="text-slate-500 font-semibold">Teléfono del Paciente</span>
                      <span className="font-mono font-bold text-slate-800">{ficha.telefono}</span>
                    </div>
                  )}
                  {ficha.direccion && (
                    <div className="py-2 border-b border-slate-100">
                      <span className="text-slate-500 font-semibold block">Domicilio Registrado</span>
                      <span className="font-semibold text-slate-800 mt-0.5 block">{ficha.direccion}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* PIE DE VERIFICACIÓN */}
              <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500">
                <span className="font-semibold">Escaneado: {horaEscaneo}</span>
                <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                  Verificado MPPS
                </span>
              </div>
            </section>
          </>
        )}

        {/* Enlace discreto al portal */}
        <div className="text-center pt-1">
          <Link to="/login" className="text-[11px] font-bold text-slate-500 hover:text-slate-800 underline">
            Acceso para Personal Médico del Hospital
          </Link>
        </div>
      </div>
    </div>
  )
}
