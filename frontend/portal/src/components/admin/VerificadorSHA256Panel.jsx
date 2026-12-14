// ============================================================
//  src/components/admin/VerificadorSHA256Panel.jsx
//  Panel Forense de Integridad Criptográfica SHA-256 (M7)
//  Cosmos Clinical Command — Acento: Rojo Forense #DC2626
//  Instituto Municipal de Salud Ana Francisca Pérez de León
//  © 2026 — Jeremy Acosta & Eli Araujo — USM — MPPS DS-7
// ============================================================

import { useState } from 'react'

const API_BASE = 'http://localhost:8000/api/v1'

export default function VerificadorSHA256Panel() {
  const [folio, setFolio] = useState('')
  const [hashEsperado, setHashEsperado] = useState('')
  const [cargando, setCargando] = useState(false)
  const [resultado, setResultado] = useState(null)
  const [error, setError] = useState(null)
  const [copiado, setCopiado] = useState(false)

  const handleVerificar = async (e) => {
    e.preventDefault()
    if (!folio.trim()) return

    setCargando(true)
    setError(null)
    setResultado(null)

    try {
      const token = localStorage.getItem('access_token') || sessionStorage.getItem('access_token')
      const res = await fetch(`${API_BASE}/admin/verificar-integridad`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          folio: folio.trim().toUpperCase(),
          hash_esperado: hashEsperado.trim() || undefined,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.detail || 'Error al verificar integridad.')
      }

      setResultado(data)
    } catch (err) {
      setError(err.message || 'Error de conexión con el servidor forense.')
    } finally {
      setCargando(false)
    }
  }

  const copiarHash = (txt) => {
    navigator.clipboard.writeText(txt)
    setCopiado(true)
    setTimeout(() => setCopiado(false), 2000)
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden mb-6">
      {/* Header del Panel */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-red-950 px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-white">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-600/30 border border-red-500/40 flex items-center justify-center flex-shrink-0">
            <svg className="w-5 h-5 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-red-300 bg-red-950/60 px-2 py-0.5 rounded border border-red-800">
                Auditoría Criptográfica Forense M7
              </span>
              <span className="text-[10px] font-mono text-emerald-400 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                Algoritmo SHA-256 FIPS 180-4
              </span>
            </div>
            <h3 className="text-base font-black tracking-tight text-white mt-0.5">
              Verificador Forense de Inmutabilidad Documental
            </h3>
          </div>
        </div>
        <p className="text-xs text-slate-300 font-mono text-right max-w-xs">
          Cotejo en tiempo real contra registros inmutables de PostgreSQL 16
        </p>
      </div>

      {/* Formulario de Consulta */}
      <form onSubmit={handleVerificar} className="p-6 border-b border-slate-100 bg-slate-50/40">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* Folio */}
          <div className="md:col-span-5">
            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">
              Folio Oficial del Documento <span className="text-red-600">*</span>
            </label>
            <div className="relative">
              <input
                type="text"
                value={folio}
                onChange={(e) => setFolio(e.target.value)}
                placeholder="ej: REC-2026-000001"
                className="w-full text-sm font-mono font-bold text-slate-900 bg-white border border-slate-300 rounded-xl px-4 py-2.5 uppercase tracking-wide focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-all placeholder:text-slate-400"
                required
              />
              <span className="absolute right-3 top-2.5 text-[10px] font-black font-mono text-slate-400">
                MPPS DS-7
              </span>
            </div>
            <p className="text-[10px] text-slate-400 mt-1">Formato: REC-YYYY-NNNNNN para recetas oficiales</p>
          </div>

          {/* Hash Esperado (Opcional) */}
          <div className="md:col-span-5">
            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">
              Hash Criptográfico a Cotejar <span className="text-slate-400 font-normal">(Opcional)</span>
            </label>
            <input
              type="text"
              value={hashEsperado}
              onChange={(e) => setHashEsperado(e.target.value)}
              placeholder="Pegue aquí el hash SHA-256 de 64 caracteres..."
              className="w-full text-xs font-mono text-slate-700 bg-white border border-slate-300 rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-all placeholder:text-slate-400"
            />
            <p className="text-[10px] text-slate-400 mt-1">Opcional: compara el hash impreso contra el de la BD</p>
          </div>

          {/* Botón de Ejecución */}
          <div className="md:col-span-2 flex items-end">
            <button
              type="submit"
              disabled={cargando || !folio.trim()}
              className="w-full h-[42px] bg-red-600 hover:bg-red-700 active:scale-95 disabled:bg-slate-300 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-md shadow-red-600/20 flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
            >
              {cargando ? (
                <>
                  <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                  </svg>
                  <span>Auditando...</span>
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <span>Verificar</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {/* Error */}
      {error && (
        <div className="p-5 bg-red-50 border-b border-red-200 flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-red-100 flex items-center justify-center text-red-600 flex-shrink-0 mt-0.5">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <div>
            <h4 className="text-xs font-black text-red-900 uppercase tracking-wide">Documento No Encontrado o Inválido</h4>
            <p className="text-xs text-red-700 mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* Resultado Forense */}
      {resultado && (
        <div className="p-6 bg-slate-50/70 space-y-4">
          {/* Banner de Dictamen */}
          <div
            className={`p-4 rounded-xl border flex items-start gap-4 ${
              resultado.autentico
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-red-50 border-red-300 text-red-950'
            }`}
          >
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${
                resultado.autentico ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'
              }`}
            >
              {resultado.autentico ? (
                <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              ) : (
                <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              )}
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span
                  className={`text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider text-white ${
                    resultado.autentico ? 'bg-emerald-600' : 'bg-red-600'
                  }`}
                >
                  {resultado.autentico ? 'DOCUMENTO AUTÉNTICO E INMUTABLE' : 'ALERTA: POSIBLE ALTERACIÓN'}
                </span>
                <span className="text-[10px] font-mono text-slate-500">
                  {new Date(resultado.marca_tiempo).toLocaleString('es-VE')}
                </span>
              </div>
              <p className="text-xs font-bold mt-1.5 leading-relaxed">{resultado.dictamen}</p>
            </div>
          </div>

          {/* Comparador de Hashes Criptográficos */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Hash en BD */}
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                  Hash Original en Base de Datos (PostgreSQL 16)
                </span>
                <button
                  type="button"
                  onClick={() => copiarHash(resultado.hash_en_bd)}
                  className="text-[10px] text-red-600 hover:text-red-700 font-bold font-mono cursor-pointer"
                >
                  {copiado ? '✓ Copiado' : 'Copiar'}
                </button>
              </div>
              <div className="font-mono text-xs font-bold text-slate-800 bg-slate-50 p-2.5 rounded-lg break-all border border-slate-100">
                {resultado.hash_en_bd}
              </div>
            </div>

            {/* Hash Recalculado */}
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                  Hash Recalculado al Vuelo (Algoritmo Oficial)
                </span>
                <span
                  className={`text-[10px] font-black px-2 py-0.5 rounded ${
                    resultado.coincide_hash_recalculado
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-red-100 text-red-800'
                  }`}
                >
                  {resultado.coincide_hash_recalculado ? '100% IDÉNTICO' : 'DIVERGENCIA'}
                </span>
              </div>
              <div className="font-mono text-xs font-bold text-slate-800 bg-slate-50 p-2.5 rounded-lg break-all border border-slate-100">
                {resultado.hash_recalculado}
              </div>
            </div>
          </div>

          {/* Metadatos Forenses */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-black tracking-wider block">Folio</span>
              <span className="font-mono font-bold text-slate-800">{resultado.folio}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-black tracking-wider block">Tipo Documental</span>
              <span className="font-medium text-slate-800">{resultado.tipo_documento}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-black tracking-wider block">Médico Emisor</span>
              <span className="font-medium text-slate-800">{resultado.medico_emisor || 'No especificado'}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-black tracking-wider block">Fecha de Emisión</span>
              <span className="font-mono font-bold text-slate-800">{resultado.fecha_emision || 'N/A'}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
