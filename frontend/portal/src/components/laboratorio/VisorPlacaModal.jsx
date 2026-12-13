// ============================================================
//  src/components/laboratorio/VisorPlacaModal.jsx
//  Visor Digital de Placas Radiográficas y Ecos (Traumatología M8)
//  Controles clínicos: Zoom, Brillo, Contraste, Negativo y Rotación
//  Instituto Municipal de Salud Ana Francisca Pérez de León
// ============================================================

import { useState } from 'react'

export default function VisorPlacaModal({ estudio, pacienteNombre, onClose }) {
  const [zoom, setZoom] = useState(100)
  const [brillo, setBrillo] = useState(100)
  const [contraste, setContraste] = useState(110)
  const [invertido, setInvertido] = useState(false)
  const [rotacion, setRotacion] = useState(0)

  if (!estudio) return null

  const reset = () => {
    setZoom(100)
    setBrillo(100)
    setContraste(110)
    setInvertido(false)
    setRotacion(0)
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5 bg-slate-950/90 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="bg-[#09101d] text-slate-100 rounded-3xl border border-slate-700/80 shadow-2xl w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden">

        {/* Header */}
        <div className="px-5 py-3.5 bg-[#050912] border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-cyan-400">
              Visor Diagnóstico Digital · Traumatología e Imagenología M8
            </p>
            <h3 className="text-sm font-black text-white mt-0.5">
              {estudio.titulo} {pacienteNombre ? `· ${pacienteNombre}` : ''}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer transition-colors"
          >
            Cerrar Visor
          </button>
        </div>

        {/* Barra de Herramientas Radiológicas */}
        <div className="px-5 py-3 bg-[#0d172a] border-b border-slate-800 flex flex-wrap items-center gap-4 text-xs">
          <label className="flex items-center gap-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase">Zoom ({zoom}%)</span>
            <input
              type="range" min="50" max="250" value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="w-24 accent-cyan-400 cursor-pointer"
            />
          </label>

          <label className="flex items-center gap-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase">Brillo ({brillo}%)</span>
            <input
              type="range" min="50" max="200" value={brillo}
              onChange={(e) => setBrillo(Number(e.target.value))}
              className="w-24 accent-cyan-400 cursor-pointer"
            />
          </label>

          <label className="flex items-center gap-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase">Contraste ({contraste}%)</span>
            <input
              type="range" min="50" max="220" value={contraste}
              onChange={(e) => setContraste(Number(e.target.value))}
              className="w-24 accent-cyan-400 cursor-pointer"
            />
          </label>

          <button
            onClick={() => setInvertido((v) => !v)}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
              invertido
                ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
            }`}
          >
            {invertido ? 'Modo Negativo Activo' : 'Invertir (Negativo)'}
          </button>

          <button
            onClick={() => setRotacion((r) => (r + 90) % 360)}
            className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700 cursor-pointer"
          >
            Rotar 90°
          </button>

          <button
            onClick={reset}
            className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-slate-800/60 text-slate-300 border border-slate-700 hover:bg-slate-700 cursor-pointer ml-auto"
          >
            Restablecer
          </button>
        </div>

        {/* Lienzo de Visualización */}
        <div className="flex-1 bg-black overflow-auto flex items-center justify-center p-6 min-h-[380px]">
          {estudio.imagenUrl ? (
            <img
              src={estudio.imagenUrl}
              alt={estudio.titulo}
              style={{
                transform: `scale(${zoom / 100}) rotate(${rotacion}deg)`,
                filter: `brightness(${brillo}%) contrast(${contraste}%) ${invertido ? 'invert(1)' : ''}`,
                transition: 'transform 0.15s ease',
              }}
              className="max-h-[65vh] object-contain select-none"
            />
          ) : (
            <div className="text-center space-y-2 max-w-md text-slate-400 text-xs">
              <p className="font-bold text-slate-200">No hay imagen adjunta en esta orden</p>
              <p>El técnico de Rayos X o Ecografía puede adjuntar la placa JPG/PNG desde el módulo M8 para visualizarla directamente en Traumatología.</p>
            </div>
          )}
        </div>

        {/* Pie clínico del informe */}
        <div className="px-5 py-3 bg-[#050912] border-t border-slate-800 text-xs space-y-1">
          <p className="text-slate-300">
            <strong className="text-white">Hallazgo técnico:</strong> {estudio.hallazgoTecnico}
          </p>
          <p className="text-cyan-300 font-semibold">
            <strong className="text-white">Conclusión:</strong> {estudio.conclusion}
          </p>
        </div>
      </div>
    </div>
  )
}
