// ============================================================
//  src/components/historias/VisorDocumentoExternoModal.jsx
//  Visor de Documentos Escaneados e Imagenes/PDF Externos
//  Muestra banner obligatorio PENDIENTE POR VERIFICAR cuando el
//  archivo fue cargado directamente por el paciente.
// ============================================================

import { useState } from 'react'
import { createPortal } from 'react-dom'
import { ESTADO_VERIFICACION_CONFIG } from '../../api/documentosExternos'

export default function VisorDocumentoExternoModal({
  documento,
  esMedico = false,
  onVerificar,
  onClose,
}) {
  const [zoom, setZoom] = useState(100)
  const [contraste, setContraste] = useState(100)
  const [rotacion, setRotacion] = useState(0)
  const [notaMedica, setNotaMedica] = useState(documento?.observacion_medica || '')
  const [procesando, setProcesando] = useState(false)

  if (!documento) return null

  const esPdf =
    documento.mime_type === 'application/pdf' ||
    String(documento.archivo_base64 || '').startsWith('data:application/pdf')

  const est =
    ESTADO_VERIFICACION_CONFIG[documento.estado_verificacion] ||
    ESTADO_VERIFICACION_CONFIG.pendiente_verificacion

  const handleValidar = async (nuevoEstado) => {
    if (!onVerificar || procesando) return
    setProcesando(true)
    try {
      await onVerificar(documento.id, nuevoEstado, notaMedica)
      onClose()
    } finally {
      setProcesando(false)
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center p-3 sm:p-5 bg-slate-950/90 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="bg-white rounded-3xl border border-slate-300 shadow-2xl w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden">

        {/* Cabecera */}
        <div className="px-6 py-4 bg-[#091528] text-white flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-[10px] font-black px-2 py-0.5 rounded bg-white/15 border border-white/20">
                {documento.codigo_documento}
              </span>
              <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border ${est.badgeClass}`}>
                {est.label}
              </span>
              <span className="text-[10px] text-slate-300 font-semibold">
                {documento.tipo_documento}
              </span>
            </div>
            <h3 className="text-base font-black text-white mt-1">{documento.titulo}</h3>
            <p className="text-[11px] text-slate-300">
              Origen reportado: <strong className="text-white">{documento.entidad_origen}</strong> · Fecha: {documento.fecha_documento}
            </p>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer transition-colors"
          >
            Cerrar
          </button>
        </div>

        {/* Banner de Advertencia Clinica Obligatoria */}
        <div
          className={`px-6 py-2.5 border-b text-xs font-semibold flex flex-wrap items-center justify-between gap-2 ${
            documento.estado_verificacion === 'pendiente_verificacion'
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : documento.estado_verificacion === 'verificado_medico'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <span>{est.avisoClinico}</span>
          {documento.verificado_por_nombre && (
            <span className="font-mono text-[11px]">
              Revisión: {documento.verificado_por_nombre} ({documento.fecha_verificacion})
            </span>
          )}
        </div>

        {/* Herramientas si es imagen */}
        {!esPdf && (
          <div className="px-6 py-2.5 bg-slate-900 text-slate-100 flex flex-wrap items-center gap-4 text-xs">
            <label className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-slate-400 uppercase">Zoom ({zoom}%)</span>
              <input
                type="range"
                min="60"
                max="240"
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="w-24 accent-emerald-400 cursor-pointer"
              />
            </label>
            <label className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-slate-400 uppercase">Contraste ({contraste}%)</span>
              <input
                type="range"
                min="70"
                max="200"
                value={contraste}
                onChange={(e) => setContraste(Number(e.target.value))}
                className="w-24 accent-emerald-400 cursor-pointer"
              />
            </label>
            <button
              onClick={() => setRotacion((r) => (r + 90) % 360)}
              className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] font-bold cursor-pointer"
            >
              Rotar 90°
            </button>
            <button
              onClick={() => {
                setZoom(100)
                setContraste(100)
                setRotacion(0)
              }}
              className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] font-bold cursor-pointer"
            >
              Restablecer
            </button>
          </div>
        )}

        {/* Area de Visualizacion */}
        <div className="flex-1 overflow-auto bg-slate-950 p-4 flex items-center justify-center min-h-[340px]">
          {esPdf ? (
            <iframe
              title={documento.titulo}
              src={documento.archivo_base64}
              className="w-full h-[55vh] rounded-xl bg-white"
            />
          ) : (
            <img
              src={documento.archivo_base64}
              alt={documento.titulo}
              className="max-h-[55vh] object-contain rounded-lg transition-transform duration-150 select-none bg-white"
              style={{
                transform: `scale(${zoom / 100}) rotate(${rotacion}deg)`,
                filter: `contrast(${contraste}%)`,
              }}
            />
          )}
        </div>

        {/* Footer: Notas del Paciente + Acciones de Verificacion del Medico */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 space-y-3">
          {documento.notas_paciente && (
            <p className="text-xs text-slate-700">
              <strong>Nota del paciente:</strong> {documento.notas_paciente}
            </p>
          )}

          {esMedico && (
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end pt-1">
              <div className="flex-1">
                <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                  Observación / Criterio Médico sobre este documento externo
                </label>
                <input
                  type="text"
                  value={notaMedica}
                  onChange={(e) => setNotaMedica(e.target.value)}
                  placeholder="Ej. Resultado cotejado con informe impreso firmado / Imagen borrosa requiere repetir..."
                  className="w-full text-xs bg-white border border-slate-300 rounded-xl px-3 py-2 focus:outline-none focus:border-blue-600"
                />
              </div>
              <div className="flex gap-2 flex-wrap">
                <button
                  onClick={() => handleValidar('verificado_medico')}
                  disabled={procesando}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer disabled:opacity-50"
                >
                  Verificar Clínicamente
                </button>
                <button
                  onClick={() => handleValidar('observado_no_confiable')}
                  disabled={procesando}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black cursor-pointer disabled:opacity-50"
                >
                  Marcar No Confiable
                </button>
              </div>
            </div>
          )}

          {!esMedico && (
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <span className="text-[11px] text-slate-500">
                Archivo original: <code className="font-mono">{documento.nombre_archivo}</code>
              </span>
              <a
                href={documento.archivo_base64}
                download={documento.nombre_archivo || `${documento.codigo_documento}.jpg`}
                className="px-3.5 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700"
              >
                Descargar Copia
              </a>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
