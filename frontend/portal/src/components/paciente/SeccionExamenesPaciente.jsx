// ============================================================
//  src/components/paciente/SeccionExamenesPaciente.jsx
//  Billetera Digital — Mis Exámenes de Laboratorio y Rayos X
//  Doble Capa: Dato Técnico Oficial + Guía Clara para el Paciente
//  Instituto Municipal de Salud Ana Francisca Pérez de León
//  © 2026 · Jeremy Acosta & Eli Araujo · USM · MPPS DS-7
// ============================================================

import { useState, useEffect } from 'react'
import { listarMisOrdenesPacienteAsync } from '../../api/paraclinicos'
import VisorPlacaModal from '../laboratorio/VisorPlacaModal'

const SEMAFORO_PACIENTE = {
  normal: {
    badge: 'Dentro del rango normal',
    barColor: '#10B981',
    bgCard: 'bg-emerald-50/40',
    borderCard: 'border-emerald-200',
    pillBg: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    dot: '#059669',
  },
  atencion: {
    badge: 'Fuera de rango · Consultar al médico',
    barColor: '#F59E0B',
    bgCard: 'bg-amber-50/40',
    borderCard: 'border-amber-200',
    pillBg: 'bg-amber-100 text-amber-800 border-amber-200',
    dot: '#D97706',
  },
  critico: {
    badge: 'Valor prioritario · Revisión médica inmediata',
    barColor: '#EF4444',
    bgCard: 'bg-rose-50/50',
    borderCard: 'border-rose-200',
    pillBg: 'bg-rose-100 text-rose-800 border-rose-200',
    dot: '#DC2626',
  },
}

const IconLab = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 3h6m-6 0a1 1 0 00-1 1v5.586L4.293 14.293A1 1 0 004 15v3a2 2 0 002 2h12a2 2 0 002-2v-3a1 1 0 00-.293-.707L15 9.586V4a1 1 0 00-1-1m-6 0h6" />
  </svg>
)

const IconRayosX = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
  </svg>
)

const IconPrint = () => (
  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
  </svg>
)

const IconInfo = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
)

export default function SeccionExamenesPaciente({ cedula, historia }) {
  const [informeImprimir, setInformeImprimir] = useState(null)
  const [mostrarTecnicoImg, setMostrarTecnicoImg] = useState({})
  const [ordenes, setOrdenes] = useState([])
  const [placaActiva, setPlacaActiva] = useState(null)

  useEffect(() => {
    let activo = true
    listarMisOrdenesPacienteAsync(cedula, historia)
      .then((res) => { if (activo && Array.isArray(res)) setOrdenes(res) })
      .catch(() => {})
    return () => { activo = false }
  }, [cedula, historia])

  const toggleTecnicoImg = (key) => {
    setMostrarTecnicoImg((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  return (
    <section className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm space-y-5 animate-fadeIn">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-black text-slate-900">
              Mis Exámenes de Laboratorio, Rayos X y EKG
            </h2>
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          </div>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Resultados clínicos oficiales con semáforo de referencia y explicación clara para su comprensión.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 self-start sm:self-auto">
          {ordenes.length} {ordenes.length === 1 ? 'Estudio Registrado' : 'Estudios Registrados'}
        </span>
      </div>

      {/* Aviso bioético / médico-legal */}
      <div className="rounded-xl bg-sky-50/70 border border-sky-200 p-3.5 flex items-start gap-3">
        <div className="text-sky-700 mt-0.5 flex-shrink-0">
          <IconInfo />
        </div>
        <p className="text-[11px] text-sky-900 leading-relaxed">
          <strong className="font-black">Cómo leer esta sección:</strong> Cada examen conserva su{' '}
          <strong className="font-bold">dato técnico oficial</strong> (útil para cualquier médico) junto a una{' '}
          <strong className="font-bold">guía en lenguaje sencillo</strong> para ayudarle a comprender sus resultados.
          Esta orientación informativa no reemplaza la evaluación ni el diagnóstico de su médico tratante.
        </p>
      </div>

      {/* Listado de órdenes */}
      {ordenes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center bg-slate-50/50">
          <p className="text-xs font-bold text-slate-600">
            No posee órdenes de laboratorio o imagenología registradas hasta el momento.
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            Cuando su médico solicite estudios paraclínicos y sean validados, aparecerán aquí automáticamente.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {ordenes.map((ord) => {
            const validado = ord.estado === 'validado' && ord.resultados
            return (
              <div
                key={ord.folio}
                className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs"
              >
                {/* Header de la Orden */}
                <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-black text-xs text-blue-800 bg-blue-100/80 px-2.5 py-0.5 rounded-lg border border-blue-200">
                        {ord.folio}
                      </span>
                      <span className="text-xs font-black text-slate-900">{ord.servicio}</span>
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                          validado
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {validado ? 'Resultados Disponibles' : 'En Proceso de Análisis'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Solicitado por <strong className="text-slate-700">{ord.medico}</strong> · {ord.fecha} {ord.hora}
                    </p>
                  </div>

                  {validado && (
                    <button
                      onClick={() => setInformeImprimir(ord)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer self-start sm:self-auto"
                    >
                      <IconPrint />
                      <span>Ver / Imprimir Informe Oficial</span>
                    </button>
                  )}
                </div>

                {/* Cuerpo de la Orden */}
                <div className="p-5 space-y-5">
                  {!validado ? (
                    <div className="rounded-xl bg-amber-50/60 border border-amber-200 p-4 space-y-2">
                      <p className="text-xs font-black text-amber-900">
                        Solicitud en procesamiento hospitalario
                      </p>
                      <p className="text-[11px] text-amber-800">
                        Estudios solicitados: {ord.examenes.join(' · ')}
                      </p>
                      <p className="text-[10px] text-amber-700">
                        Tan pronto como el servicio de Bioanálisis o Radiología valide este estudio, recibirá sus resultados explicados aquí.
                      </p>
                    </div>
                  ) : (
                    <>
                      {/* BLOQUE A: LABORATORIO CLÍNICO */}
                      {ord.resultados.laboratorio?.length > 0 && (
                        <div className="space-y-3">
                          <div className="flex items-center gap-2 text-xs font-black text-slate-800 uppercase tracking-wider">
                            <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                              <IconLab />
                            </span>
                            <span>Resultados de Laboratorio (Bioanálisis)</span>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {ord.resultados.laboratorio.map((lab, idx) => {
                              const sem = SEMAFORO_PACIENTE[lab.estado] || SEMAFORO_PACIENTE.normal
                              return (
                                <div
                                  key={idx}
                                  className={`rounded-2xl border p-4 space-y-2.5 ${sem.bgCard} ${sem.borderCard}`}
                                >
                                  {/* Capa 1: Dato técnico + Semáforo */}
                                  <div className="flex items-start justify-between gap-2">
                                    <div>
                                      <p className="text-xs font-black text-slate-900">{lab.parametro}</p>
                                      <p className="text-[10px] font-mono text-slate-500 mt-0.5">
                                        Rango normal: {lab.referencia}
                                      </p>
                                    </div>
                                    <div className="text-right">
                                      <p className="text-sm font-mono font-black text-slate-900">{lab.valor}</p>
                                    </div>
                                  </div>

                                  {/* Barra visual del semáforo */}
                                  <div className="flex items-center gap-2">
                                    <span className={`inline-flex items-center gap-1.5 text-[10px] font-black px-2.5 py-0.5 rounded-full border ${sem.pillBg}`}>
                                      <span className="w-1.5 h-1.5 rounded-full" style={{ background: sem.dot }} />
                                      {sem.badge}
                                    </span>
                                  </div>

                                  {/* Capa 2: Explicación clara en lenguaje cotidiano */}
                                  <div className="bg-white/90 rounded-xl border border-slate-200/80 p-3">
                                    <p className="text-[9px] font-black uppercase tracking-wider text-slate-400 mb-1">
                                      Qué significa este resultado
                                    </p>
                                    <p className="text-[11px] text-slate-700 leading-relaxed">
                                      {lab.explicacionPaciente}
                                    </p>
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      )}

                      {/* BLOQUE B: IMAGENOLOGÍA, RAYOS X Y EKG */}
                      {ord.resultados.imagenologia?.length > 0 && (
                        <div className="space-y-3 pt-2 border-t border-slate-100">
                          <div className="flex items-center gap-2 text-xs font-black text-slate-800 uppercase tracking-wider">
                            <span className="w-6 h-6 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
                              <IconRayosX />
                            </span>
                            <span>Estudios de Rayos X, Imagenología y Cardiología</span>
                          </div>

                          <div className="space-y-3">
                            {ord.resultados.imagenologia.map((img, idx) => {
                              const key = `${ord.folio}-img-${idx}`
                              const verTecnico = Boolean(mostrarTecnicoImg[key])
                              return (
                                <div
                                  key={key}
                                  className="rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50/40 via-white to-slate-50/40 p-4 space-y-3"
                                >
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <div>
                                      <div className="flex items-center gap-2">
                                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-blue-100 text-blue-800 border border-blue-200">
                                          {img.tipo}
                                        </span>
                                        <h4 className="text-xs font-black text-slate-900">{img.titulo}</h4>
                                      </div>
                                      <p className="text-[10px] text-slate-500 mt-0.5">
                                        Validado por: {img.especialista} · {img.fecha}
                                      </p>
                                    </div>
                                    <div className="flex items-center gap-2 flex-wrap">
                                      {img.imagenUrl && (
                                        <button
                                          onClick={() => setPlacaActiva(img)}
                                          className="text-[10px] font-bold text-white bg-slate-900 hover:bg-blue-700 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                                        >
                                          Ver Placa Digital
                                        </button>
                                      )}
                                      <button
                                        onClick={() => toggleTecnicoImg(key)}
                                        className="text-[10px] font-bold text-blue-700 hover:text-blue-900 bg-white border border-blue-200 px-3 py-1.5 rounded-lg transition-colors cursor-pointer self-start sm:self-auto"
                                      >
                                        {verTecnico ? 'Ocultar Informe Técnico' : 'Ver Informe Técnico para Médico'}
                                      </button>
                                    </div>
                                  </div>

                                  {/* Capa comprensible para el paciente */}
                                  <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-3.5">
                                    <p className="text-[9px] font-black uppercase tracking-wider text-emerald-700 mb-1">
                                      Explicación Clara del Estudio
                                    </p>
                                    <p className="text-xs text-slate-800 leading-relaxed">
                                      {img.explicacionPaciente}
                                    </p>
                                  </div>

                                  {/* Capa técnica médica (expandible para mostrar a otro doctor) */}
                                  {verTecnico && (
                                    <div className="bg-slate-900 text-slate-100 rounded-xl p-4 space-y-2 text-xs">
                                      <p className="text-[9px] font-black uppercase tracking-widest text-blue-300">
                                        Informe Radiológico / Técnico Oficial (Lectura Médica)
                                      </p>
                                      <p className="leading-relaxed text-slate-200">
                                        <strong className="text-white">Hallazgo técnico:</strong> {img.hallazgoTecnico}
                                      </p>
                                      <p className="leading-relaxed text-emerald-300 font-semibold">
                                        <strong className="text-white">Conclusión:</strong> {img.conclusion}
                                      </p>
                                    </div>
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      )}

                      <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400 font-mono">
                        <span>Validado el {ord.resultados.fechaValidacion}</span>
                        <span>{ord.resultados.validadoPor}</span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ══ MODAL DE INFORME IMPRIMIBLE PARA EL PACIENTE ═════════ */}
      {informeImprimir && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/75 backdrop-blur-sm overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setInformeImprimir(null)
          }}
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="bg-[#022c22] text-white px-6 py-4 flex items-center justify-between flex-shrink-0">
              <div>
                <p className="text-[9px] font-black uppercase tracking-widest text-emerald-300">
                  Instituto Municipal de Salud Ana Francisca Pérez de León · MPPS DS-7
                </p>
                <h3 className="text-base font-black mt-0.5">
                  Informe Oficial de Estudios Paraclínicos — {informeImprimir.folio}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold cursor-pointer"
                >
                  <IconPrint />
                  <span>Imprimir</span>
                </button>
                <button
                  onClick={() => setInformeImprimir(null)}
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 printable-sheet text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <span className="text-[9px] font-bold uppercase text-slate-400 block">Paciente</span>
                  <span className="font-black text-slate-900">{informeImprimir.paciente}</span>
                </div>
                <div>
                  <span className="text-[9px] font-bold uppercase text-slate-400 block">Cédula / Historia</span>
                  <span className="font-mono font-bold text-slate-800">
                    V-{informeImprimir.cedulaDisplay || informeImprimir.cedula} · {informeImprimir.historia}
                  </span>
                </div>
                <div>
                  <span className="text-[9px] font-bold uppercase text-slate-400 block">Servicio / Fecha</span>
                  <span className="font-bold text-slate-800">
                    {informeImprimir.servicio} · {informeImprimir.fecha}
                  </span>
                </div>
              </div>

              {informeImprimir.resultados?.laboratorio?.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-black text-slate-900 uppercase tracking-wider">Bioanálisis / Laboratorio Clínico</h4>
                  <table className="w-full border border-slate-300 border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-[10px] font-black uppercase text-slate-700">
                        <th className="border border-slate-300 py-2 px-3 text-left">Examen</th>
                        <th className="border border-slate-300 py-2 px-3 text-left">Resultado</th>
                        <th className="border border-slate-300 py-2 px-3 text-left">Valores de Referencia</th>
                        <th className="border border-slate-300 py-2 px-3 text-left">Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {informeImprimir.resultados.laboratorio.map((lab, i) => (
                        <tr key={i}>
                          <td className="border border-slate-300 py-2 px-3 font-bold">{lab.parametro}</td>
                          <td className="border border-slate-300 py-2 px-3 font-mono font-black">{lab.valor}</td>
                          <td className="border border-slate-300 py-2 px-3 font-mono">{lab.referencia}</td>
                          <td className="border border-slate-300 py-2 px-3 font-bold uppercase text-[10px]">
                            {lab.estado === 'critico' ? 'Prioritario' : lab.estado === 'atencion' ? 'Fuera de rango' : 'Normal'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {informeImprimir.resultados?.imagenologia?.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-black text-slate-900 uppercase tracking-wider">Imagenología / Estudios Especiales</h4>
                  {informeImprimir.resultados.imagenologia.map((img, i) => (
                    <div key={i} className="p-3.5 rounded-xl border border-slate-300 space-y-1.5">
                      <p className="font-black text-slate-900">{img.titulo}</p>
                      <p><strong>Hallazgos:</strong> {img.hallazgoTecnico}</p>
                      <p><strong>Conclusión:</strong> {img.conclusion}</p>
                      <p className="text-[10px] text-slate-500">Especialista: {img.especialista} · {img.fecha}</p>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-4 border-t border-slate-200 flex justify-between text-[10px] text-slate-500 font-mono">
                <span>Médico solicitante: {informeImprimir.medico}</span>
                <span>Validado: {informeImprimir.resultados?.validadoPor}</span>
              </div>
            </div>
          </div>
        </div>
      )}
      {placaActiva && (
        <VisorPlacaModal
          estudio={placaActiva}
          onClose={() => setPlacaActiva(null)}
        />
      )}
    </section>
  )
}
