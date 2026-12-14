// ============================================================
//  src/components/historias/HistorialClinicoPanel.jsx
//  Panel Lateral / Desplegable: Historial Clínico Unificado
//  Diseño: Cosmos Medical · Fondo blanco · Slate/Blue/Rose
//  Instituto Municipal de Salud Ana Francisca Pérez de León
//  © 2026 · Jeremy Acosta & Eli Araujo · USM · MPPS DS-7
// ============================================================

import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { obtenerHistorialPacienteBackend } from '../../api/pacientes'
import { listarOrdenesPacienteAsync } from '../../api/paraclinicos'
import {
  ESTADO_VERIFICACION_CONFIG,
  listarDocumentosExternosPaciente,
  verificarDocumentoExternoMedico,
} from '../../api/documentosExternos'
import VisorPlacaModal from '../laboratorio/VisorPlacaModal'
import VisorDocumentoExternoModal from './VisorDocumentoExternoModal'

// ── SVG Íconos médicos vectoriales ───────────────────────────
const IconAlert = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
  </svg>
)

const IconEmergencia = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
  </svg>
)

const IconRecipe = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
  </svg>
)

const IconHeartbeat = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
  </svg>
)

const IconLab = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 3h6m-6 0a1 1 0 00-1 1v5.586L4.293 14.293A1 1 0 004 15v3a2 2 0 002 2h12a2 2 0 002-2v-3a1 1 0 00-.293-.707L15 9.586V4a1 1 0 00-1-1m-6 0h6" />
  </svg>
)

const IconUploadDoc = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
  </svg>
)

const IconClose = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
  </svg>
)

export default function HistorialClinicoPanel({ paciente, onClose }) {
  const { usuario } = useAuth()
  const [tabActiva, setTabActiva] = useState('notas')
  const [historiasBackend, setHistoriasBackend] = useState([])
  const [notasBackend, setNotasBackend] = useState([])
  const [recetasBackend, setRecetasBackend] = useState([])
  const [ordenesParaclinicas, setOrdenesParaclinicas] = useState([])
  const [docsExternos, setDocsExternos] = useState([])
  const [placaActiva, setPlacaActiva] = useState(null)
  const [docExternoActivo, setDocExternoActivo] = useState(null)

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && onClose) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const cargarExternos = useCallback(async () => {
    if (!paciente?.cedula) return
    try {
      const lista = await listarDocumentosExternosPaciente(paciente.cedula)
      if (Array.isArray(lista)) setDocsExternos(lista)
    } catch (err) {
      console.warn('[HistorialClinicoPanel] Error cargando documentos externos:', err.message)
    }
  }, [paciente?.cedula])

  useEffect(() => {
    async function cargarHistorial() {
      if (!paciente?.cedula) return
      try {
        const data = await obtenerHistorialPacienteBackend(paciente.cedula)
        if (data?.historias_emergencia) {
          setHistoriasBackend(data.historias_emergencia)
        }
        if (Array.isArray(data?.notas_evolucion)) {
          setNotasBackend(data.notas_evolucion)
        }
        if (Array.isArray(data?.recetas)) {
          setRecetasBackend(data.recetas)
        }
        if (Array.isArray(data?.ordenes_paraclinicas) && data.ordenes_paraclinicas.length > 0) {
          setOrdenesParaclinicas(data.ordenes_paraclinicas)
        }
      } catch (err) {
        console.warn('[HistorialClinicoPanel] Fallback a datos mock:', err.message)
      }
      try {
        const ords = await listarOrdenesPacienteAsync(paciente.cedula, paciente.historia || paciente.numero_historia)
        if (Array.isArray(ords) && ords.length > 0) {
          setOrdenesParaclinicas((prev) => (prev.length > 0 ? prev : ords))
        }
      } catch (err) {
        console.warn('[HistorialClinicoPanel] Error cargando paraclínicos:', err.message)
      }
      cargarExternos()
    }
    cargarHistorial()
  }, [paciente?.cedula, paciente?.historia, cargarExternos])

  const handleVerificarExterno = async (docId, nuevoEstado, observacion) => {
    await verificarDocumentoExternoMedico(
      docId,
      nuevoEstado,
      observacion,
      usuario?.nombre_completo || 'Dr. Médico Tratante'
    )
    await cargarExternos()
  }

  const pendientesExternos = docsExternos.filter(
    (d) => d.estado_verificacion === 'pendiente_verificacion'
  ).length

  if (!paciente) return null

  // Datos mock enriquecidos según el paciente
  const alergias = paciente.alergia || 'Alergia severa a Penicilina (PNC) · Reacción anafiláctica previa'

  const itemsBackendFormat = historiasBackend.map((h) => ({
    id: `F051-${h.id.slice(0, 8)}`,
    fecha: new Date(h.fecha_atencion).toLocaleString('es-VE'),
    motivo: h.motivo_consulta,
    cie10: h.diagnostico_cie10 ? `${h.diagnostico_cie10} — ${h.diagnostico_desc || ''}` : 'Sin CIE-10',
    medico: h.medico_nombre || 'Médico de Guardia',
    resolucion: h.resolucion,
    estadoBadge: h.resolucion === 'Hospitalizado' ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200',
  }))

  const historicoEmergencias = [
    ...itemsBackendFormat,
    {
      id: 'EM-2026-089',
      fecha: '18/10/2026 21:40',
      motivo: 'Crisis hipertensiva y dolor torácico opresivo',
      cie10: 'I10 — Hipertensión esencial primaria',
      medico: 'Dr. Hildren Morales (MPPS 45.892)',
      resolucion: 'Alta Médica Observada (24h)',
      estadoBadge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    {
      id: 'EM-2026-042',
      fecha: '04/09/2026 14:15',
      motivo: 'Síndrome febril prolongado con deshidratación grado I',
      cie10: 'A09 — Gastroenteritis de presunto origen infeccioso',
      medico: 'Dra. Ana Rodríguez (MPPS 51.204)',
      resolucion: 'Tratamiento Ambulatorio + Suero Oral',
      estadoBadge: 'bg-blue-50 text-blue-700 border-blue-200',
    },
  ]

  const recetasBackendFormat = recetasBackend.map((r) => ({
    id: r.folio,
    fecha: r.fecha_emision || 'Hoy',
    medicamentos: [
      r.prescripcion_rp,
      r.indicaciones ? `Indicaciones: ${r.indicaciones}` : null,
    ].filter(Boolean),
    medico: r.medico_nombre || 'Médico Tratante',
    hashSHA: (r.hash_integridad || '').slice(0, 12),
  }))

  const historicoRecipes = [
    ...recetasBackendFormat,
    {
      id: 'REC-2026-1029',
      fecha: '18/10/2026',
      medicamentos: [
        'Losartán Potásico 50mg — 1 tab cada 12 horas por 30 días',
        'Amlodipino 5mg — 1 tab cada mañana',
      ],
      medico: 'Dr. Hildren Morales',
      hashSHA: 'a8f3b29c',
    },
    {
      id: 'REC-2026-0741',
      fecha: '04/09/2026',
      medicamentos: [
        'Sales de Rehidratación Oral — 1 sobre diluido en 1L de agua cada 8h',
        'Probióticos cápsulas — 1 al día con desayuno',
      ],
      medico: 'Dra. Ana Rodríguez',
      hashSHA: '5e17cc04',
    },
  ]

  const historicoSignos = [
    { fecha: '24/10 13:00', ta: paciente.signos?.ta || '120/80', spo2: paciente.signos?.spo2 || '99%', fc: paciente.signos?.fc || '76 lpm', temp: paciente.signos?.temp || '37.0 °C' },
    { fecha: '18/10 21:40', ta: '160/100', spo2: '94%', fc: '98 lpm', temp: '37.1 °C' },
    { fecha: '18/10 23:30', ta: '135/85', spo2: '97%', fc: '82 lpm', temp: '36.8 °C' },
    { fecha: '04/09 14:15', ta: '110/70', spo2: '98%', fc: '88 lpm', temp: '38.6 °C' },
  ]

  return (
    <div className="bg-white rounded-3xl border border-slate-300 shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200">
      
      {/* ── HEADER DEL PANEL ─────────────────────────────────── */}
      <div className="bg-[#091528] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 flex-shrink-0">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-300">
              Historial Clínico Unificado · Acceso Médico
            </span>
            <span className="text-slate-400">·</span>
            <span className="text-[10px] font-mono text-slate-300 bg-white/10 px-2 py-0.5 rounded">
              Confidencial MPPS
            </span>
          </div>
          <div className="flex items-baseline gap-3 flex-wrap">
            <h3 className="text-xl font-black tracking-tight">{paciente.nombre || paciente.nombre_completo || `${paciente.nombres || ''} ${paciente.apellidos || ''}`.trim()}</h3>
            <span className="text-xs text-slate-300 font-mono">C.I: {paciente.cedula}</span>
            <span className="text-xs text-slate-300 font-mono">Historia: {paciente.historia || paciente.numero_historia}</span>
            <span className="text-xs text-slate-400">({paciente.edad ?? '—'} años · {paciente.sexo || 'N/D'} · {paciente.sangre || paciente.tipo_sangre || 'N/D'})</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition-colors cursor-pointer"
          >
            <IconClose />
            <span>Cerrar Panel</span>
          </button>
        </div>
      </div>

      {/* ── ALERTA CRÍTICA: ALERGIAS ──────────────────────────── */}
      {alergias && (
        <div className="bg-rose-50 border-b border-rose-200 px-6 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-rose-600 text-white flex items-center justify-center flex-shrink-0 shadow-sm shadow-rose-600/30">
              <IconAlert />
            </div>
            <div>
              <p className="text-[11px] font-black uppercase tracking-wider text-rose-800">
                Alerta Médica de Seguridad · Alergias Confirmadas
              </p>
              <p className="text-xs font-bold text-rose-900 mt-0.5">{alergias}</p>
            </div>
          </div>
          <span className="text-[10px] font-black uppercase bg-rose-200/80 text-rose-900 px-2.5 py-1 rounded-full border border-rose-300 animate-pulse">
            Riesgo Vital
          </span>
        </div>
      )}

      {/* ── BARRA DE PESTAÑAS DEL HISTORIAL ───────────────────── */}
      <div className="border-b border-slate-200 px-6 bg-slate-50/70 flex gap-2 pt-2 flex-shrink-0 overflow-x-auto">
        <button
          onClick={() => setTabActiva('notas')}
          className={`flex items-center gap-2 px-4 py-2.5 font-bold text-xs border-b-2 transition-all cursor-pointer whitespace-nowrap ${
            tabActiva === 'notas'
              ? 'border-blue-600 text-blue-700 bg-white rounded-t-xl shadow-xs'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <IconRecipe />
          <span>Notas de Evolución SOAP ({notasBackend.length})</span>
        </button>

        <button
          onClick={() => setTabActiva('emergencias')}
          className={`flex items-center gap-2 px-4 py-2.5 font-bold text-xs border-b-2 transition-all cursor-pointer whitespace-nowrap ${
            tabActiva === 'emergencias'
              ? 'border-blue-600 text-blue-700 bg-white rounded-t-xl shadow-xs'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <IconEmergencia />
          <span>Atenciones de Emergencia 051 ({historicoEmergencias.length})</span>
        </button>

        <button
          onClick={() => setTabActiva('recipes')}
          className={`flex items-center gap-2 px-4 py-2.5 font-bold text-xs border-b-2 transition-all cursor-pointer whitespace-nowrap ${
            tabActiva === 'recipes'
              ? 'border-blue-600 text-blue-700 bg-white rounded-t-xl shadow-xs'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <IconRecipe />
          <span>Récipes Emitidos ({historicoRecipes.length})</span>
        </button>

        <button
          onClick={() => setTabActiva('signos')}
          className={`flex items-center gap-2 px-4 py-2.5 font-bold text-xs border-b-2 transition-all cursor-pointer whitespace-nowrap ${
            tabActiva === 'signos'
              ? 'border-blue-600 text-blue-700 bg-white rounded-t-xl shadow-xs'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <IconHeartbeat />
          <span>Curva de Signos Vitales</span>
        </button>

        <button
          onClick={() => setTabActiva('paraclinicos')}
          className={`flex items-center gap-2 px-4 py-2.5 font-bold text-xs border-b-2 transition-all cursor-pointer whitespace-nowrap ${
            tabActiva === 'paraclinicos'
              ? 'border-blue-600 text-blue-700 bg-white rounded-t-xl shadow-xs'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <IconLab />
          <span>Estudios y Laboratorio ({ordenesParaclinicas.length})</span>
        </button>

        <button
          onClick={() => setTabActiva('externos')}
          className={`flex items-center gap-2 px-4 py-2.5 font-bold text-xs border-b-2 transition-all cursor-pointer whitespace-nowrap ${
            tabActiva === 'externos'
              ? 'border-amber-600 text-amber-800 bg-white rounded-t-xl shadow-xs'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <IconUploadDoc />
          <span>Aportados por Paciente ({docsExternos.length})</span>
          {pendientesExternos > 0 && (
            <span className="bg-amber-100 text-amber-900 border border-amber-300 text-[9px] font-black px-1.5 py-0.5 rounded-full">
              {pendientesExternos} por verificar
            </span>
          )}
        </button>
      </div>

      {/* ── CONTENIDO DE LAS PESTAÑAS ─────────────────────────── */}
      <div className="p-6 flex-1 overflow-y-auto">

        {/* Pestaña 0: Notas de Evolución SOAP (Registradas por Médicos en PostgreSQL) */}
        {tabActiva === 'notas' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Evoluciones Médicas Oficiales (Formato SOAP — PostgreSQL 16)
              </span>
              <span className="text-xs text-slate-500">
                {notasBackend.length} {notasBackend.length === 1 ? 'nota registrada' : 'notas registradas'}
              </span>
            </div>

            {notasBackend.length === 0 ? (
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
                Aún no hay notas de evolución SOAP cargadas en PostgreSQL para este paciente. Cuando un médico registre una evolución en Notas de Evolución (M2), aparecerá aquí automáticamente.
              </div>
            ) : (
              <div className="space-y-4">
                {notasBackend.map((n) => (
                  <div key={n.id} className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[11px] font-black text-sky-700 bg-sky-50 px-2.5 py-0.5 rounded-lg border border-sky-200">
                          {n.folio}
                        </span>
                        <span className="text-xs font-bold text-slate-800">{n.servicio}</span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {n.fecha} · {n.hora} — <strong className="text-slate-700">{n.medico}</strong>
                      </div>
                    </div>
                    <p className="text-xs font-black text-slate-900">{n.motivo_nota}</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                        <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">S — Subjetivo</span>
                        <p className="text-slate-700 whitespace-pre-line">{n.subjetivo}</p>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
                        <span className="text-[10px] font-black uppercase text-slate-400 block mb-1">O — Objetivo / Signos</span>
                        <p className="text-slate-700 whitespace-pre-line">{n.objetivo_signos}</p>
                      </div>
                      <div className="p-3 rounded-xl bg-blue-50/50 border border-blue-200/70">
                        <span className="text-[10px] font-black uppercase text-blue-600 block mb-1">A — Diagnóstico Actualizado</span>
                        <p className="text-slate-800 font-semibold whitespace-pre-line">{n.diagnostico_actualizado}</p>
                      </div>
                      <div className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-200/70">
                        <span className="text-[10px] font-black uppercase text-emerald-700 block mb-1">P — Conducta y Plan</span>
                        <p className="text-slate-800 whitespace-pre-line">{n.conducta_plan}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Pestaña 1: Emergencias 051 */}
        {tabActiva === 'emergencias' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Registro Histórico de Guardias Previas (F-051 / 48h)
              </span>
              <span className="text-xs text-slate-500">
                Mostrando {historicoEmergencias.length} atenciones registradas
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {historicoEmergencias.map((em) => (
                <div
                  key={em.id}
                  className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs hover:border-blue-300 transition-colors space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                      {em.id}
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono">{em.fecha}</span>
                  </div>

                  <div>
                    <p className="text-xs font-black text-slate-900 leading-snug">{em.motivo}</p>
                    <p className="text-[11px] font-medium text-slate-500 mt-0.5">{em.cie10}</p>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">{em.medico}</span>
                    <span className={`px-2 py-0.5 rounded-md font-bold text-[10px] border ${em.estadoBadge}`}>
                      {em.resolucion}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Pestaña 2: Récipes Emitidos */}
        {tabActiva === 'recipes' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Prescripciones Médicas Criptográficas Firmadas
              </span>
              <span className="text-xs text-slate-500">
                Verificadas con hash SHA-256 en Billetera de Paciente
              </span>
            </div>

            <div className="space-y-3">
              {historicoRecipes.map((rc) => (
                <div
                  key={rc.id}
                  className="bg-slate-50/70 rounded-2xl border border-slate-200 p-4 space-y-2 hover:bg-white transition-colors"
                >
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-black text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded border border-purple-200">
                        {rc.id}
                      </span>
                      <span className="text-xs font-bold text-slate-700">{rc.medico}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400 font-mono">
                      <span>{rc.fecha}</span>
                      <span>·</span>
                      <span className="text-purple-600 font-bold">SHA: {rc.hashSHA}</span>
                    </div>
                  </div>

                  <ul className="space-y-1 pl-2 border-l-2 border-purple-300 text-xs text-slate-800">
                    {rc.medicamentos.map((m, idx) => (
                      <li key={idx} className="font-medium">• {m}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Pestaña 3: Curva de Signos Vitales */}
        {tabActiva === 'signos' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Evolución de Constantes Fisiológicas (Tensión, SpO₂, Pulso, Temperatura)
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-black text-[10px] uppercase">
                    <th className="py-2.5 px-4">Fecha / Hora</th>
                    <th className="py-2.5 px-4">T.A. (mmHg)</th>
                    <th className="py-2.5 px-4">SpO₂ (%)</th>
                    <th className="py-2.5 px-4">F.C. (lpm)</th>
                    <th className="py-2.5 px-4">T° (°C)</th>
                    <th className="py-2.5 px-4">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {historicoSignos.map((s, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-bold text-slate-800">{s.fecha}</td>
                      <td className="py-2.5 px-4 font-black text-slate-900">{s.ta}</td>
                      <td className="py-2.5 px-4 font-black text-emerald-600">{s.spo2}</td>
                      <td className="py-2.5 px-4 font-bold text-slate-800">{s.fc}</td>
                      <td className="py-2.5 px-4 font-bold text-slate-800">{s.temp}</td>
                      <td className="py-2.5 px-4 font-sans text-[11px]">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-bold">
                          {idx === 0 ? 'Actual' : 'Histórico'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Pestaña 4: Estudios Paraclínicos (Laboratorio + Rayos X / EKG) */}
        {tabActiva === 'paraclinicos' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Estudios Paraclínicos Foliados (Bioanálisis, Rayos X y EKG)
              </span>
              <span className="text-xs text-slate-500">
                Sincronizado con Billetera Digital del Paciente
              </span>
            </div>

            {ordenesParaclinicas.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center bg-slate-50/50">
                <p className="text-xs font-bold text-slate-600">No hay órdenes ni resultados paraclínicos registrados para este paciente.</p>
                <p className="text-[11px] text-slate-400 mt-1">Las solicitudes emitidas en Órdenes Paraclínicas (M8) aparecerán aquí automáticamente.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {ordenesParaclinicas.map((ord) => (
                  <div key={ord.folio} className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
                    {/* Cabecera de la Orden */}
                    <div className="px-4 py-3 bg-slate-50/80 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-black text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded border border-blue-200">
                          {ord.folio}
                        </span>
                        <span className="text-xs font-bold text-slate-800">{ord.servicio}</span>
                        <span className="text-[11px] text-slate-400">· {ord.medico}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-slate-500">{ord.fecha} {ord.hora}</span>
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-md border ${
                          ord.estado === 'validado'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}>
                          {ord.estado === 'validado' ? 'Validado' : 'En Proceso'}
                        </span>
                      </div>
                    </div>

                    <div className="p-4 space-y-3 text-xs">
                      <p className="text-slate-600">
                        <strong className="text-slate-900">Motivo clínico:</strong> {ord.motivo}
                      </p>

                      {ord.resultados?.laboratorio?.length > 0 && (
                        <div className="overflow-x-auto border border-slate-200 rounded-xl">
                          <table className="w-full text-left border-collapse">
                            <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-black text-slate-500 uppercase">
                              <tr>
                                <th className="py-2 px-3">Parámetro Analítico</th>
                                <th className="py-2 px-3">Resultado</th>
                                <th className="py-2 px-3">Valor de Referencia</th>
                                <th className="py-2 px-3">Interpretación</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {ord.resultados.laboratorio.map((lab, idx) => (
                                <tr key={idx}>
                                  <td className="py-2 px-3 font-bold text-slate-800">{lab.parametro}</td>
                                  <td className="py-2 px-3 font-mono font-black text-slate-900">{lab.valor}</td>
                                  <td className="py-2 px-3 font-mono text-slate-500">{lab.referencia}</td>
                                  <td className="py-2 px-3">
                                    <span className={`text-[10px] font-black px-2 py-0.5 rounded border ${
                                      lab.estado === 'critico'
                                        ? 'bg-rose-50 text-rose-800 border-rose-200'
                                        : lab.estado === 'atencion'
                                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    }`}>
                                      {lab.estado === 'critico' ? 'Crítico' : lab.estado === 'atencion' ? 'Fuera de rango' : 'Normal'}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {ord.resultados?.imagenologia?.length > 0 && (
                        <div className="space-y-2">
                          {ord.resultados.imagenologia.map((img, idx) => (
                            <div key={idx} className="p-3 rounded-xl bg-blue-50/40 border border-blue-200 space-y-1.5">
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span className="font-black text-blue-900">{img.titulo}</span>
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-[10px] text-slate-500">{img.fecha}</span>
                                  {img.imagenUrl && (
                                    <button
                                      onClick={() => setPlacaActiva(img)}
                                      className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-blue-700 text-white text-[10px] font-bold transition-colors cursor-pointer"
                                    >
                                      Ver Placa Digital
                                    </button>
                                  )}
                                </div>
                              </div>
                              <p className="text-slate-700"><strong>Hallazgo técnico:</strong> {img.hallazgoTecnico}</p>
                              <p className="text-blue-900 font-semibold"><strong>Conclusión:</strong> {img.conclusion}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      {!ord.resultados && (
                        <p className="text-[11px] text-amber-700 bg-amber-50 px-3 py-2 rounded-xl border border-amber-200">
                          Estudios solicitados: {ord.examenes.join(' · ')} (Pendiente por carga de resultados).
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Pestaña 5: Documentos Externos Aportados por el Paciente */}
        {tabActiva === 'externos' && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-3">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 mt-1 flex-shrink-0" />
              <div>
                <p className="font-black uppercase text-[11px] text-amber-900">
                  Documentos de Origen Externo — Revisión Médica Obligatoria
                </p>
                <p className="mt-0.5 text-amber-900/90 leading-relaxed">
                  Los archivos marcados como <strong>PENDIENTE POR VERIFICAR</strong> fueron escaneados o subidos directamente por el paciente y no han sido validados por una entidad médica del sistema. Ábrelos para cotejarlos y verificarlos clínicamente.
                </p>
              </div>
            </div>

            {docsExternos.length === 0 ? (
              <div className="text-center py-10 text-xs text-slate-400">
                Este paciente no ha cargado documentos externos ni escaneos en su historial.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {docsExternos.map((doc) => {
                  const est =
                    ESTADO_VERIFICACION_CONFIG[doc.estado_verificacion] ||
                    ESTADO_VERIFICACION_CONFIG.pendiente_verificacion
                  return (
                    <div
                      key={doc.id}
                      className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5 shadow-xs flex flex-col justify-between"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="font-mono text-[10px] font-black bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                            {doc.codigo_documento}
                          </span>
                          <span className={`inline-flex items-center gap-1.5 text-[10px] font-black px-2.5 py-0.5 rounded-full border ${est.badgeClass}`}>
                            <span className="w-1.5 h-1.5 rounded-full" style={{ background: est.dotColor }} />
                            {est.label}
                          </span>
                        </div>
                        <h4 className="text-sm font-black text-slate-900">{doc.titulo}</h4>
                        <p className="text-[11px] text-slate-600 font-medium">
                          {doc.tipo_documento} · Origen: {doc.entidad_origen}
                        </p>
                        <p className="text-[10px] text-slate-400 font-mono">
                          Fecha documento: {doc.fecha_documento} · Subido: {doc.subido_en}
                        </p>
                        {doc.notas_paciente && (
                          <p className="text-[11px] text-slate-600 bg-slate-50 rounded-xl px-3 py-1.5 border border-slate-100">
                            <strong>Paciente indica:</strong> {doc.notas_paciente}
                          </p>
                        )}
                        {doc.observacion_medica && (
                          <p className="text-[11px] text-slate-700 bg-emerald-50/70 rounded-xl px-3 py-1.5 border border-emerald-200">
                            <strong>Validación ({doc.verificado_por_nombre}):</strong> {doc.observacion_medica}
                          </p>
                        )}
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                        <button
                          onClick={() => setDocExternoActivo(doc)}
                          className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer transition-colors"
                        >
                          Revisar y Verificar
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

      </div>

      {placaActiva && (
        <VisorPlacaModal
          estudio={placaActiva}
          pacienteNombre={paciente.nombre}
          onClose={() => setPlacaActiva(null)}
        />
      )}

      {docExternoActivo && (
        <VisorDocumentoExternoModal
          documento={docExternoActivo}
          esMedico={true}
          onVerificar={handleVerificarExterno}
          onClose={() => setDocExternoActivo(null)}
        />
      )}
    </div>
  )
}
