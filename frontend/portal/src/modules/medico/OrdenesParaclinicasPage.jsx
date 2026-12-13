// ============================================================
//  src/modules/medico/OrdenesParaclinicasPage.jsx
//  M8 — Órdenes Paraclínicas, Laboratorio y Visor de Placas Rx
//  Cosmos Clinical Command · Acento: Azul Clínico #2563EB
//  Instituto Municipal de Salud Ana Francisca Pérez de León
//  © 2026 · Jeremy Acosta & Eli Araujo · USM · MPPS DS-7
// ============================================================

import { useState, useEffect, useMemo } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { listarPacientes } from '../../api/pacientes'
import {
  DICCIONARIO_PARAMETROS,
  listarOrdenesParaclinicasAsync,
  crearOrdenParaclinicaAsync,
  cargarResultadoOrdenAsync,
  interpretarValorNumerico,
  comprimirImagenPlaca,
} from '../../api/paraclinicos'
import VisorPlacaModal from '../../components/laboratorio/VisorPlacaModal'

const CATALOGO_PARACLINICOS = [
  {
    categoria: 'Hematología y Coagulación',
    color: '#DC2626',
    colorBg: '#FEF2F2',
    colorBorder: '#FECACA',
    examenes: [
      { id: 'HC001', nombre: 'Hematología Completa (HBC)', urgencia: 'urgente', tiempo: '45 min' },
      { id: 'HC002', nombre: 'Tiempo de Protrombina (PT) y Tiempo de Tromboplastina (PTT)', urgencia: 'urgente', tiempo: '30 min' },
      { id: 'HC003', nombre: 'Plaquetas (Recuento)', urgencia: 'rutina', tiempo: '30 min' },
    ],
  },
  {
    categoria: 'Química Sanguínea y Metabólica',
    color: '#D97706',
    colorBg: '#FFFBEB',
    colorBorder: '#FDE68A',
    examenes: [
      { id: 'QS001', nombre: 'Glicemia en Ayunas', urgencia: 'urgente', tiempo: '30 min' },
      { id: 'QS002', nombre: 'Urea y Creatinina (Función Renal)', urgencia: 'urgente', tiempo: '45 min' },
      { id: 'QS003', nombre: 'Perfil Lipídico (Colesterol Total, HDL, LDL, Triglicéridos)', urgencia: 'rutina', tiempo: '60 min' },
      { id: 'QS004', nombre: 'Transaminasas Hepáticas (TGO / TGP)', urgencia: 'rutina', tiempo: '45 min' },
    ],
  },
  {
    categoria: 'Marcadores Cardíacos y de Urgencia',
    color: '#BE185D',
    colorBg: '#FDF2F8',
    colorBorder: '#F9A8D4',
    examenes: [
      { id: 'MC001', nombre: 'Troponina I / Troponina T (Ultrasensible)', urgencia: 'critico', tiempo: '20 min' },
      { id: 'MC002', nombre: 'Dímero D (Tromboembolismo / TVP)', urgencia: 'critico', tiempo: '20 min' },
      { id: 'MC003', nombre: 'PCR (Proteína C Reactiva)', urgencia: 'urgente', tiempo: '30 min' },
    ],
  },
  {
    categoria: 'Imagenología, Traumatología y Ecos',
    color: '#2563EB',
    colorBg: '#EFF6FF',
    colorBorder: '#BFDBFE',
    examenes: [
      { id: 'RX001', nombre: 'Rayos X de Tórax PA y Lateral', urgencia: 'urgente', tiempo: '20 min' },
      { id: 'RX002', nombre: 'Rayos X de Extremidades / Traumatología (AP y Lateral)', urgencia: 'urgente', tiempo: '15 min' },
      { id: 'RX003', nombre: 'Rayos X de Columna Lumbosacra / Cervical', urgencia: 'rutina', tiempo: '20 min' },
      { id: 'EC001', nombre: 'Eco (Ecografía) Abdominal, Pélvica o Partes Blandas', urgencia: 'urgente', tiempo: '30 min' },
    ],
  },
  {
    categoria: 'Métodos Funcionales y Cardiología',
    color: '#7C3AED',
    colorBg: '#F5F3FF',
    colorBorder: '#DDD6FE',
    examenes: [
      { id: 'FN001', nombre: 'Electrocardiograma (EKG) 12 Derivaciones', urgencia: 'critico', tiempo: '5 min' },
      { id: 'FN002', nombre: 'Espirometría (Función Pulmonar)', urgencia: 'rutina', tiempo: '30 min' },
    ],
  },
]

const ESTADO_CONFIG = {
  pendiente:  { label: 'Pendiente',  bg: 'bg-amber-50',   text: 'text-amber-700',  border: 'border-amber-200',  dot: '#D97706' },
  procesado:  { label: 'Procesado',  bg: 'bg-blue-50',    text: 'text-blue-700',   border: 'border-blue-200',   dot: '#2563EB' },
  validado:   { label: 'Validado',   bg: 'bg-emerald-50', text: 'text-emerald-700',border: 'border-emerald-200',dot: '#059669' },
}

const PRIORIDAD_CONFIG = {
  critico: { label: 'Crítico', bg: 'bg-rose-100',   text: 'text-rose-800',   dot: '#DC2626' },
  urgente: { label: 'Urgente', bg: 'bg-amber-100',  text: 'text-amber-800',  dot: '#D97706' },
  rutina:  { label: 'Rutina',  bg: 'bg-slate-100',  text: 'text-slate-600',  dot: '#94A3B8' },
}

const SEMAFORO_LAB = {
  normal:   { label: 'Normal',         bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  atencion: { label: 'Fuera de rango', bg: 'bg-amber-50',   text: 'text-amber-800',   border: 'border-amber-200' },
  critico:  { label: 'Valor crítico',  bg: 'bg-rose-50',    text: 'text-rose-800',    border: 'border-rose-200' },
}

const IconCheck = () => (
  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
  </svg>
)
const IconMas = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
  </svg>
)
const IconX = () => (
  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
  </svg>
)
const IconPrinter = () => (
  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
  </svg>
)
const IconBuscar = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
  </svg>
)

export default function OrdenesParaclinicasPage() {
  const { usuario } = useAuth()

  const [ordenes, setOrdenes]                   = useState([])
  const [pacientes, setPacientes]               = useState([])
  const [busqueda, setBusqueda]                 = useState('')
  const [filtroEstado, setFiltroEstado]         = useState('todos')
  const [guardando, setGuardando]               = useState(false)

  // Modal: Emitir Nueva Orden
  const [modalAbierto, setModalAbierto]         = useState(false)
  const [seleccionados, setSeleccionados]       = useState([])
  const [pacienteElegido, setPacienteElegido]   = useState(null)
  const [busquedaPac, setBusquedaPac]           = useState('')
  const [motivoClinico, setMotivoClinico]       = useState('')
  const [prioridadElegida, setPrioridadElegida] = useState('urgente')
  const [paso, setPaso]                         = useState(1)

  // Modal: Cargar Resultados (Lab + Placa Rayos X / Eco)
  const [ordenCargar, setOrdenCargar]           = useState(null)
  const [valoresLab, setValoresLab]             = useState({})
  const [incluirRx, setIncluirRx]               = useState(false)
  const [rxForm, setRxForm] = useState({
    titulo: 'Rayos X de Extremidades / Traumatología',
    hallazgoTecnico: '',
    conclusion: '',
    explicacionPaciente: '',
    imagenUrl: '',
  })

  // Modal: Ver Informe y Visor Digital de Placas
  const [ordenVer, setOrdenVer]                 = useState(null)
  const [placaVisor, setPlacaVisor]             = useState(null)

  const cargarTodo = async () => {
    try {
      const [ords, pacs] = await Promise.all([
        listarOrdenesParaclinicasAsync(),
        listarPacientes(),
      ])
      setOrdenes(Array.isArray(ords) ? ords : [])
      setPacientes(
        (pacs || []).map((p) => ({
          nombre: p.nombre_completo || `${p.nombre || ''} ${p.apellido || ''}`.trim(),
          cedula: p.cedula,
          historia: p.numero_historia,
          servicio: p.servicio_actual || 'Sala de Consulta Externa (Adulto)',
        }))
      )
    } catch (err) {
      console.error('[OrdenesParaclinicas] Error cargando datos:', err)
    }
  }

  useEffect(() => {
    cargarTodo()
  }, [])

  const ordenesFiltradas = useMemo(() => {
    const q = busqueda.toLowerCase().trim()
    return ordenes.filter(o => {
      const matchBusq =
        !q ||
        (o.paciente || '').toLowerCase().includes(q) ||
        (o.folio || '').toLowerCase().includes(q) ||
        String(o.cedulaDisplay || o.cedula).replace(/\./g, '').includes(q.replace(/\./g, ''))
      const matchEst = filtroEstado === 'todos' || o.estado === filtroEstado
      return matchBusq && matchEst
    })
  }, [ordenes, busqueda, filtroEstado])

  const pacientesFiltrados = useMemo(() => {
    const q = busquedaPac.toLowerCase().trim()
    if (!q) return pacientes
    return pacientes.filter(p =>
      p.nombre.toLowerCase().includes(q) ||
      String(p.cedula).includes(q) ||
      (p.historia || '').toLowerCase().includes(q)
    )
  }, [pacientes, busquedaPac])

  const stats = useMemo(() => ({
    total:      ordenes.length,
    criticas:   ordenes.filter(o => o.prioridad === 'critico').length,
    pendientes: ordenes.filter(o => o.estado === 'pendiente').length,
    validadas:  ordenes.filter(o => o.estado === 'validado').length,
  }), [ordenes])

  const toggleExamen = (nombre) => {
    setSeleccionados(prev =>
      prev.includes(nombre) ? prev.filter(e => e !== nombre) : [...prev, nombre]
    )
  }

  const abrirModalNueva = () => {
    setModalAbierto(true)
    setPaso(1)
    setSeleccionados([])
    setPacienteElegido(null)
    setBusquedaPac('')
    setMotivoClinico('')
    setPrioridadElegida('urgente')
  }

  const handleEmitir = async () => {
    if (!pacienteElegido || seleccionados.length === 0 || !motivoClinico.trim()) return
    setGuardando(true)
    try {
      await crearOrdenParaclinicaAsync({
        paciente: pacienteElegido.nombre,
        cedula: pacienteElegido.cedula,
        historia: pacienteElegido.historia,
        servicio: pacienteElegido.servicio,
        examenes: [...seleccionados],
        motivo: motivoClinico,
        medico: usuario?.nombre_completo || 'Dr. Médico de Consulta',
        prioridad: prioridadElegida,
      })
      await cargarTodo()
      setModalAbierto(false)
    } catch (err) {
      alert(err.response?.data?.detail || 'Error al emitir la orden paraclínica.')
    } finally {
      setGuardando(false)
    }
  }

  const abrirModalCargar = (orden) => {
    setOrdenCargar(orden)
    setValoresLab({})
    const estudioImg = orden.examenes.find(
      e => /rayos x|eco|electrocardiograma|traumatolog/i.test(e)
    )
    setIncluirRx(Boolean(estudioImg))
    setRxForm({
      titulo: estudioImg || 'Rayos X de Extremidades / Traumatología',
      hallazgoTecnico: '',
      conclusion: '',
      explicacionPaciente: '',
      imagenUrl: '',
    })
  }

  const handleSubirPlaca = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const compressed = await comprimirImagenPlaca(file)
      setRxForm(prev => ({ ...prev, imagenUrl: compressed }))
    } catch {
      alert('No se pudo procesar la imagen seleccionada.')
    }
  }

  const aplicarPlantillaResultados = (tipo) => {
    if (tipo === 'trauma') {
      setValoresLab({})
      setIncluirRx(true)
      setRxForm(prev => ({
        ...prev,
        titulo: 'Rayos X AP y Lateral (Traumatología)',
        hallazgoTecnico: 'Alineación cortical conservada en articulación evaluada. Sin trazos de fractura desplazada ni luxación evidente. Espacios articulares preservados.',
        conclusion: 'Estudio radiológico óseo sin lesiones traumáticas agudas desplazadas.',
        explicacionPaciente: 'Placa revisada por Traumatología: no se observan fracturas óseas desplazadas. Tu médico indicará el reposo o rehabilitación necesaria.',
      }))
    } else if (tipo === 'normal') {
      setValoresLab({ leucocitos: '6900', hemoglobina: '14.2', plaquetas: '240000', glicemia: '88', creatinina: '0.9' })
    } else if (tipo === 'infeccioso') {
      setValoresLab({ leucocitos: '15200', hemoglobina: '13.5', plaquetas: '210000', pcr: '36.4' })
    }
  }

  const handleGuardarResultados = async () => {
    if (!ordenCargar) return
    const laboratorio = Object.entries(valoresLab)
      .filter(([, val]) => String(val).trim() !== '')
      .map(([clave, val]) => interpretarValorNumerico(clave, val))
      .filter(Boolean)

    const imagenologia = incluirRx && (rxForm.hallazgoTecnico.trim() || rxForm.imagenUrl)
      ? [{
          codigo: 'RX-IMG',
          tipo: /eco/i.test(rxForm.titulo) ? 'Ecografía' : /electrocardiograma/i.test(rxForm.titulo) ? 'Electrocardiograma' : 'Radiografía',
          titulo: rxForm.titulo,
          fecha: new Date().toLocaleString('es-VE'),
          especialista: usuario?.nombre_completo || 'Servicio de Imagenología IMSAFPL',
          hallazgoTecnico: rxForm.hallazgoTecnico.trim() || 'Placa radiológica adjunta para valoración en Traumatología.',
          conclusion: rxForm.conclusion.trim() || 'Estudio validado con imagen digital disponible.',
          explicacionPaciente: rxForm.explicacionPaciente.trim() || 'Estudio de imagen validado. Tu médico tratante revisará la placa directamente contigo en consulta.',
          imagenUrl: rxForm.imagenUrl || null,
        }]
      : []

    if (laboratorio.length === 0 && imagenologia.length === 0) return

    setGuardando(true)
    try {
      await cargarResultadoOrdenAsync(ordenCargar.folio, {
        validadoPor: `${usuario?.nombre_completo || 'Médico'} · IMSAFPL`,
        laboratorio,
        imagenologia,
      })
      await cargarTodo()
      setOrdenCargar(null)
    } catch (err) {
      alert(err.response?.data?.detail || 'Error al guardar resultados.')
    } finally {
      setGuardando(false)
    }
  }

  const inicialesM = `${usuario?.nombre?.[0] || 'M'}${usuario?.apellido?.[0] || 'D'}`

  return (
    <div className="space-y-5">

      {/* ══ HEADER ══════════════════════════════════════════════ */}
      <div
        className="rounded-2xl p-5 text-white relative overflow-hidden"
        style={{ background: 'linear-gradient(135deg, #1e3a8a 0%, #1d4ed8 50%, #2563eb 100%)', boxShadow: '0 8px 32px rgba(37,99,235,0.25)' }}
      >
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center text-xl font-black shadow-lg backdrop-blur-sm flex-shrink-0">
              {inicialesM}
            </div>
            <div>
              <span className="text-[10px] font-bold bg-white/20 border border-white/30 px-2 py-0.5 rounded-full tracking-widest uppercase">
                M8 — Laboratorio, Ecos y Visor Digital de Placas (Traumatología)
              </span>
              <h2 className="text-xl font-black leading-tight mt-1">Órdenes, Resultados y Placas Rx</h2>
              <p className="text-blue-200 text-xs font-medium mt-0.5">
                {usuario?.nombre_completo || 'Médico Tratante'} · Consulta de placas sin desplazamientos físicos
              </p>
            </div>
          </div>
          <button
            onClick={abrirModalNueva}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-blue-700 hover:bg-blue-50 text-xs font-bold transition-all shadow-lg cursor-pointer self-start sm:self-auto"
          >
            <IconMas />
            Emitir Nueva Orden
          </button>
        </div>

        <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-white/15">
          {[
            { label: 'Órdenes Totales',       valor: stats.total,      dot: '#818cf8' },
            { label: 'Prioridad Crítica',     valor: stats.criticas,   dot: '#f87171' },
            { label: 'Pendientes Resultado',  valor: stats.pendientes, dot: '#fbbf24' },
            { label: 'Validadas en Billetera',valor: stats.validadas,  dot: '#34d399' },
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

      {/* ══ BUSCADOR Y FILTROS ══════════════════════════════════ */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm px-5 py-3.5 flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative flex-1 w-full">
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
            <IconBuscar />
          </div>
          <input
            type="text"
            value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
            placeholder="Buscar orden por paciente, cédula o folio (ORD-2026-...)..."
            className="w-full text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400 placeholder:text-slate-400"
          />
        </div>
        <div className="flex items-center gap-1.5 w-full sm:w-auto">
          {[
            { v: 'todos', label: 'Todos' },
            { v: 'pendiente', label: 'Pendientes' },
            { v: 'validado', label: 'Validados' },
          ].map(f => (
            <button
              key={f.v}
              onClick={() => setFiltroEstado(f.v)}
              className={`text-[10px] font-black px-3 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                filtroEstado === f.v
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* ══ TABLA DE ÓRDENES ════════════════════════════════════ */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-2 h-2 rounded-full bg-blue-600" />
            <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider">Órdenes Paraclínicas y Placas</h3>
          </div>
          <span className="text-[10px] font-bold text-slate-400">{ordenesFiltradas.length} registros</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                {['Folio', 'Paciente', 'Estudios Solicitados', 'Motivo Clínico', 'Prioridad', 'Estado', 'Hora', 'Acciones'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ordenesFiltradas.map(o => {
                const ec = ESTADO_CONFIG[o.estado] || ESTADO_CONFIG.pendiente
                const pc = PRIORIDAD_CONFIG[o.prioridad] || PRIORIDAD_CONFIG.urgente
                const placaAdjunta = o.resultados?.imagenologia?.find(img => img.imagenUrl)
                return (
                  <tr key={o.folio} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="font-mono font-black text-blue-700 text-[11px] bg-blue-50 px-2 py-0.5 rounded border border-blue-200">{o.folio}</span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="font-bold text-slate-900">{o.paciente}</p>
                      <p className="text-slate-400 font-mono text-[9px]">{o.cedulaDisplay || o.cedula} · {o.historia}</p>
                      <p className="text-slate-400 text-[9px]">{o.servicio}</p>
                    </td>
                    <td className="px-4 py-3 max-w-[220px]">
                      <div className="space-y-1">
                        {o.examenes.slice(0, 3).map((e, i) => (
                          <div key={i} className="flex items-center gap-1.5">
                            <span className="w-1 h-1 rounded-full bg-slate-400 flex-shrink-0" />
                            <span className="text-slate-700 leading-snug text-[10px] truncate">{e}</span>
                          </div>
                        ))}
                        {o.examenes.length > 3 && (
                          <span className="text-[9px] text-slate-400 font-bold">+{o.examenes.length - 3} más</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 max-w-[160px]">
                      <p className="text-slate-600 text-[11px] leading-snug line-clamp-2">{o.motivo}</p>
                      <p className="text-slate-400 text-[9px] mt-0.5">{o.medico}</p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1 text-[9px] font-black px-2 py-0.5 rounded-md ${pc.bg} ${pc.text}`}>
                        <span className="w-1.5 h-1.5 rounded-full" style={{ background: pc.dot }} />
                        {pc.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1 text-[9px] font-black px-2 py-0.5 rounded-md border ${ec.bg} ${ec.text} ${ec.border}`}>
                        <span className="w-1.5 h-1.5 rounded-full" style={{ background: ec.dot }} />
                        {ec.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-mono text-slate-500 text-[10px]">
                      {o.fecha}<br />{o.hora}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        {o.estado === 'pendiente' ? (
                          <button
                            onClick={() => abrirModalCargar(o)}
                            className="text-[10px] font-bold text-white bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
                          >
                            Cargar Resultados / Placa
                          </button>
                        ) : (
                          <>
                            <button
                              onClick={() => setOrdenVer(o)}
                              className="text-[10px] font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
                            >
                              Ver Informe
                            </button>
                            {placaAdjunta && (
                              <button
                                onClick={() => setPlacaVisor({ ...placaAdjunta, pacienteNombre: o.paciente })}
                                className="text-[10px] font-bold text-white bg-slate-900 hover:bg-cyan-700 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
                              >
                                Visor Placa
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ══ MODAL 1: NUEVA ORDEN DE EXÁMENES ════════════════════ */}
      {modalAbierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/75 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col">

            <div className="bg-[#091528] text-white px-6 py-5 rounded-t-3xl flex items-center justify-between flex-shrink-0">
              <div>
                <p className="text-[9px] font-black uppercase tracking-widest text-blue-300">Nueva Orden Paraclínica</p>
                <h3 className="text-base font-black mt-0.5">
                  {paso === 1 ? 'Paso 1 — Seleccionar Paciente' : paso === 2 ? 'Paso 2 — Elegir Estudios' : 'Paso 3 — Confirmar Orden'}
                </h3>
              </div>
              <button onClick={() => setModalAbierto(false)} className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer">
                <IconX />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {paso === 1 && (
                <div className="space-y-4">
                  <input
                    type="text"
                    value={busquedaPac}
                    onChange={e => setBusquedaPac(e.target.value)}
                    placeholder="Filtrar paciente inscrito por nombre, cédula o historia..."
                    className="w-full text-xs bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-400"
                  />
                  <div className="space-y-2 max-h-56 overflow-y-auto">
                    {pacientesFiltrados.map(p => (
                      <button
                        key={p.cedula}
                        onClick={() => setPacienteElegido(p)}
                        className={`w-full text-left p-3.5 rounded-2xl border-2 transition-all cursor-pointer ${
                          pacienteElegido?.cedula === p.cedula
                            ? 'border-blue-500 bg-blue-50'
                            : 'border-slate-200 hover:border-blue-300 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-bold text-slate-900 text-sm">{p.nombre}</p>
                            <p className="text-xs text-slate-400 font-mono mt-0.5">C.I: {p.cedula} · {p.historia} · {p.servicio}</p>
                          </div>
                          {pacienteElegido?.cedula === p.cedula && (
                            <div className="w-6 h-6 rounded-full bg-blue-600 flex items-center justify-center text-white flex-shrink-0">
                              <IconCheck />
                            </div>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="space-y-2.5 pt-2 border-t border-slate-100">
                    <div>
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider block mb-1.5">Prioridad de la Orden</label>
                      <div className="flex gap-2">
                        {[
                          { v: 'critico', label: 'Crítico', color: 'bg-rose-600 border-rose-600 text-white', hover: 'border-rose-200 text-rose-700' },
                          { v: 'urgente', label: 'Urgente', color: 'bg-amber-500 border-amber-500 text-white', hover: 'border-amber-200 text-amber-700' },
                          { v: 'rutina',  label: 'Rutina',  color: 'bg-slate-600 border-slate-600 text-white', hover: 'border-slate-200 text-slate-700' },
                        ].map(op => (
                          <button
                            key={op.v}
                            onClick={() => setPrioridadElegida(op.v)}
                            className={`text-xs font-bold px-3 py-1.5 rounded-lg border cursor-pointer ${prioridadElegida === op.v ? op.color : `bg-white ${op.hover}`}`}
                          >
                            {op.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider block mb-1.5">Motivo Clínico / Sospecha Diagnóstica</label>
                      <textarea
                        value={motivoClinico}
                        onChange={e => setMotivoClinico(e.target.value)}
                        placeholder="Ej: Traumatismo de rodilla derecha / Descarte de lesión ósea..."
                        rows={3}
                        className="w-full text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-blue-400 resize-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {paso === 2 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-slate-500">Selecciona uno o varios estudios:</p>
                    <span className="text-[10px] font-black text-blue-600 bg-blue-50 px-2 py-0.5 rounded-lg border border-blue-200">
                      {seleccionados.length} seleccionados
                    </span>
                  </div>

                  {CATALOGO_PARACLINICOS.map(cat => (
                    <div key={cat.categoria} className="rounded-2xl border overflow-hidden" style={{ borderColor: cat.colorBorder }}>
                      <div className="px-4 py-2.5 flex items-center gap-2" style={{ background: cat.colorBg }}>
                        <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: cat.color }} />
                        <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: cat.color }}>{cat.categoria}</span>
                      </div>
                      <div className="divide-y divide-slate-100 bg-white">
                        {cat.examenes.map(ex => {
                          const isSelected = seleccionados.includes(ex.nombre)
                          const pc = PRIORIDAD_CONFIG[ex.urgencia]
                          return (
                            <button
                              key={ex.id}
                              onClick={() => toggleExamen(ex.nombre)}
                              className={`w-full flex items-center justify-between px-4 py-3 text-left transition-colors cursor-pointer text-xs ${isSelected ? 'bg-blue-50' : 'hover:bg-slate-50/70'}`}
                            >
                              <div className="flex items-center gap-3">
                                <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 ${isSelected ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-300'}`}>
                                  {isSelected && <IconCheck />}
                                </div>
                                <div>
                                  <p className={`font-bold ${isSelected ? 'text-blue-800' : 'text-slate-800'}`}>{ex.nombre}</p>
                                  <p className="text-slate-400 text-[10px]">Código: {ex.id} · Tiempo: {ex.tiempo}</p>
                                </div>
                              </div>
                              <span className={`text-[9px] font-black px-2 py-0.5 rounded-md ml-2 ${pc.bg} ${pc.text}`}>{pc.label}</span>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {paso === 3 && pacienteElegido && (
                <div className="space-y-4">
                  <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 space-y-2 text-xs">
                    <p className="text-[10px] font-black text-blue-700 uppercase">Resumen de la Orden</p>
                    <p><strong>Paciente:</strong> {pacienteElegido.nombre} (C.I: {pacienteElegido.cedula})</p>
                    <p><strong>Motivo:</strong> {motivoClinico}</p>
                  </div>
                  <ul className="rounded-2xl border border-slate-200 divide-y divide-slate-100">
                    {seleccionados.map((e, i) => (
                      <li key={i} className="px-4 py-2.5 text-xs font-medium text-slate-800">{i + 1}. {e}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-100 flex justify-between flex-shrink-0">
              <button
                onClick={() => paso === 1 ? setModalAbierto(false) : setPaso(p => p - 1)}
                className="text-xs font-bold text-slate-600 px-4 py-2 rounded-xl hover:bg-slate-100 cursor-pointer"
              >
                {paso === 1 ? 'Cancelar' : 'Atrás'}
              </button>
              <button
                onClick={() => {
                  if (paso === 1 && pacienteElegido && motivoClinico.trim()) setPaso(2)
                  else if (paso === 2 && seleccionados.length > 0) setPaso(3)
                  else if (paso === 3) handleEmitir()
                }}
                disabled={
                  guardando ||
                  (paso === 1 && (!pacienteElegido || !motivoClinico.trim())) ||
                  (paso === 2 && seleccionados.length === 0)
                }
                className="text-xs font-bold px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white cursor-pointer disabled:opacity-40"
              >
                {guardando ? 'Guardando...' : paso === 3 ? 'Confirmar y Emitir Orden' : 'Siguiente'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══ MODAL 2: CARGAR RESULTADOS Y PLACA RX DIGITAL ════════ */}
      {ordenCargar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/75 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col">
            <div className="bg-[#091528] text-white px-6 py-4 rounded-t-3xl flex items-center justify-between flex-shrink-0">
              <div>
                <p className="text-[9px] font-black uppercase tracking-widest text-emerald-300">Validación de Laboratorio, Rayos X y Placas Digitales</p>
                <h3 className="text-base font-black mt-0.5">
                  {ordenCargar.folio} · {ordenCargar.paciente} ({ordenCargar.cedulaDisplay || ordenCargar.cedula})
                </h3>
              </div>
              <button onClick={() => setOrdenCargar(null)} className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer">
                <IconX />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-black text-slate-600 uppercase tracking-wider">Plantillas de Prueba:</span>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => aplicarPlantillaResultados('trauma')} className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 border border-blue-200 hover:bg-blue-100 cursor-pointer">
                    Traumatología / Placa Rx
                  </button>
                  <button type="button" onClick={() => aplicarPlantillaResultados('infeccioso')} className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100 cursor-pointer">
                    Perfil Infeccioso Alto
                  </button>
                  <button type="button" onClick={() => aplicarPlantillaResultados('normal')} className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 cursor-pointer">
                    Valores Normales
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {Object.entries(DICCIONARIO_PARAMETROS).map(([clave, spec]) => {
                  const preview = valoresLab[clave] ? interpretarValorNumerico(clave, valoresLab[clave]) : null
                  const sem = preview ? SEMAFORO_LAB[preview.estado] : null
                  return (
                    <div key={clave} className="p-3 rounded-xl border border-slate-200 bg-white space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-[11px] font-bold text-slate-800">{spec.nombre}</label>
                        <span className="text-[9px] font-mono text-slate-400">Ref: {spec.refTexto}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number" step="any"
                          value={valoresLab[clave] ?? ''}
                          onChange={e => setValoresLab(prev => ({ ...prev, [clave]: e.target.value }))}
                          placeholder={`Ej: ${spec.min}`}
                          className="flex-1 text-xs font-mono font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5"
                        />
                        <span className="text-[10px] font-mono text-slate-500 w-12">{spec.unidad}</span>
                      </div>
                      {sem && (
                        <span className={`inline-block text-[9px] font-black px-2 py-0.5 rounded border ${sem.bg} ${sem.text} ${sem.border}`}>
                          {sem.label}
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>

              <div className="border-t border-slate-200 pt-4 space-y-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={incluirRx}
                    onChange={e => setIncluirRx(e.target.checked)}
                    className="w-4 h-4 accent-blue-600 rounded"
                  />
                  <span className="text-xs font-black text-slate-900 uppercase tracking-wider">Adjuntar Informe y Placa de Rayos X / Eco (Traumatología)</span>
                </label>

                {incluirRx && (
                  <div className="space-y-3 bg-blue-50/40 border border-blue-200 rounded-2xl p-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] font-black text-slate-600 uppercase block mb-1">Nombre del Estudio</label>
                        <input
                          type="text"
                          value={rxForm.titulo}
                          onChange={e => setRxForm(p => ({ ...p, titulo: e.target.value }))}
                          className="w-full text-xs font-bold text-slate-900 bg-white border border-slate-200 rounded-xl px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-black text-blue-700 uppercase block mb-1">Cargar Imagen de Placa (JPG/PNG)</label>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleSubirPlaca}
                          className="w-full text-[11px] text-slate-700 bg-white border border-blue-200 rounded-xl px-2.5 py-1.5 cursor-pointer"
                        />
                      </div>
                    </div>

                    {rxForm.imagenUrl && (
                      <div className="bg-slate-950 rounded-xl p-2 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <img src={rxForm.imagenUrl} alt="Vista previa placa" className="w-16 h-12 object-cover rounded border border-slate-700" />
                          <span className="text-[11px] text-cyan-300 font-bold">Placa comprimida lista para el Visor de Traumatología</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setRxForm(p => ({ ...p, imagenUrl: '' }))}
                          className="text-[10px] text-rose-400 font-bold px-2 py-1 cursor-pointer"
                        >
                          Quitar
                        </button>
                      </div>
                    )}

                    <div>
                      <label className="text-[10px] font-black text-slate-600 uppercase block mb-1">Hallazgo Técnico</label>
                      <textarea
                        rows={2}
                        value={rxForm.hallazgoTecnico}
                        onChange={e => setRxForm(p => ({ ...p, hallazgoTecnico: e.target.value }))}
                        placeholder="Descripción radiológica técnica..."
                        className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-xl p-2.5"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] font-black text-slate-600 uppercase block mb-1">Conclusión Especializada</label>
                        <input
                          type="text"
                          value={rxForm.conclusion}
                          onChange={e => setRxForm(p => ({ ...p, conclusion: e.target.value }))}
                          className="w-full text-xs text-slate-800 bg-white border border-slate-200 rounded-xl px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-black text-emerald-700 uppercase block mb-1">Guía Clara para el Paciente</label>
                        <input
                          type="text"
                          value={rxForm.explicacionPaciente}
                          onChange={e => setRxForm(p => ({ ...p, explicacionPaciente: e.target.value }))}
                          className="w-full text-xs text-slate-800 bg-white border border-emerald-200 rounded-xl px-3 py-2"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-100 flex justify-end gap-2 flex-shrink-0">
              <button onClick={() => setOrdenCargar(null)} className="text-xs font-bold text-slate-600 px-4 py-2 rounded-xl hover:bg-slate-100 cursor-pointer">
                Cancelar
              </button>
              <button
                onClick={handleGuardarResultados}
                disabled={guardando}
                className="text-xs font-bold px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-50"
              >
                {guardando ? 'Validando...' : 'Validar y Publicar en Historia y Billetera'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══ MODAL 3: VER INFORME OFICIAL VALIDADO ═══════════════ */}
      {ordenVer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/75 backdrop-blur-sm overflow-y-auto"
          onClick={e => { if (e.target === e.currentTarget) setOrdenVer(null) }}
        >
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col">
            <div className="bg-[#091528] text-white px-6 py-5 rounded-t-3xl flex items-center justify-between flex-shrink-0">
              <div>
                <p className="text-[9px] font-black uppercase tracking-widest text-blue-300">Informe Paraclínico Oficial · IMSAFPL MPPS DS-7</p>
                <h3 className="text-base font-black mt-0.5">{ordenVer.folio} — {ordenVer.paciente}</h3>
                <p className="text-[11px] text-slate-300 font-mono">C.I: {ordenVer.cedulaDisplay || ordenVer.cedula} · {ordenVer.historia}</p>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold cursor-pointer">
                  <IconPrinter /> Imprimir
                </button>
                <button onClick={() => setOrdenVer(null)} className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer">
                  <IconX />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {ordenVer.resultados?.laboratorio?.length > 0 && (
                <table className="w-full text-xs border border-slate-200 rounded-xl overflow-hidden">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr className="text-[10px] font-black text-slate-500 uppercase">
                      <th className="py-2.5 px-3 text-left">Parámetro</th>
                      <th className="py-2.5 px-3 text-left">Resultado</th>
                      <th className="py-2.5 px-3 text-left">Referencia</th>
                      <th className="py-2.5 px-3 text-left">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ordenVer.resultados.laboratorio.map((lab, i) => {
                      const sem = SEMAFORO_LAB[lab.estado] || SEMAFORO_LAB.normal
                      return (
                        <tr key={i}>
                          <td className="py-2.5 px-3 font-bold text-slate-900">{lab.parametro}</td>
                          <td className="py-2.5 px-3 font-mono font-black text-slate-900">{lab.valor}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-500">{lab.referencia}</td>
                          <td className="py-2.5 px-3">
                            <span className={`text-[9px] font-black px-2 py-0.5 rounded border ${sem.bg} ${sem.text} ${sem.border}`}>{sem.label}</span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )}

              {ordenVer.resultados?.imagenologia?.length > 0 && (
                <div className="space-y-3">
                  {ordenVer.resultados.imagenologia.map((img, i) => (
                    <div key={i} className="p-4 rounded-2xl border border-blue-200 bg-blue-50/30 space-y-2 text-xs">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <span className="font-black text-blue-900">{img.titulo}</span>
                        {img.imagenUrl && (
                          <button
                            onClick={() => setPlacaVisor({ ...img, pacienteNombre: ordenVer.paciente })}
                            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-cyan-700 text-white text-[10px] font-bold cursor-pointer"
                          >
                            Abrir en Visor de Placas (Zoom/Negativo)
                          </button>
                        )}
                      </div>
                      <p className="text-slate-700"><strong className="text-slate-900">Hallazgo:</strong> {img.hallazgoTecnico}</p>
                      <p className="text-blue-900 font-semibold"><strong>Conclusión:</strong> {img.conclusion}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {placaVisor && (
        <VisorPlacaModal
          estudio={placaVisor}
          pacienteNombre={placaVisor.pacienteNombre}
          onClose={() => setPlacaVisor(null)}
        />
      )}
    </div>
  )
}
