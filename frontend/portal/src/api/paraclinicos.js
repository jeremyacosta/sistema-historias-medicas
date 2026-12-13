// ============================================================
//  src/api/paraclinicos.js — Servicios M8 Estudios Paraclínicos
//  Laboratorio Clínico, Imagenología (Rayos X) y Métodos Funcionales
//  Incluye capa clínica técnica + guía legible para Billetera Digital
//  Instituto Municipal de Salud Ana Francisca Pérez de León
//  © 2026 · Jeremy Acosta & Eli Araujo · USM · MPPS DS-7
// ============================================================

const STORAGE_KEY = 'imsafpl_paraclinicos_v1'

// ── Diccionario de interpretación de parámetros frecuentes ──────
export const DICCIONARIO_PARAMETROS = {
  leucocitos: {
    nombre: 'Leucocitos (Glóbulos Blancos)',
    unidad: '/mm3',
    min: 4500,
    max: 10000,
    criticoAlto: 18000,
    criticoBajo: 2000,
    refTexto: '4.500 - 10.000 /mm3',
    descNormal: 'Células encargadas de defender tu cuerpo contra infecciones. Tu nivel está dentro del rango saludable.',
    descAlto: 'Células de defensa del cuerpo. Están elevadas, lo que suele indicar que el organismo está respondiendo activamente a una infección o inflamación. Tu médico evaluará el tratamiento adecuado.',
    descBajo: 'Células de defensa del cuerpo. Se encuentran por debajo de lo habitual, lo cual requiere valoración médica para proteger tus defensas.',
  },
  hemoglobina: {
    nombre: 'Hemoglobina (Hb)',
    unidad: 'g/dL',
    min: 12.5,
    max: 17.5,
    criticoAlto: 20.0,
    criticoBajo: 8.0,
    refTexto: '12.5 - 17.5 g/dL',
    descNormal: 'Proteína de los glóbulos rojos que transporta oxígeno por todo tu cuerpo. Nivel óptimo y sin signos de anemia.',
    descAlto: 'Concentración elevada de glóbulos rojos que transportan oxígeno. Puede relacionarse con deshidratación leve; tu médico lo revisará.',
    descBajo: 'Nivel por debajo del rango esperado de la proteína que lleva oxígeno en la sangre, lo cual puede causar cansancio o palidez (anemia). Consulta con tu médico.',
  },
  plaquetas: {
    nombre: 'Plaquetas (PLT)',
    unidad: '/mm3',
    min: 150000,
    max: 450000,
    criticoAlto: 800000,
    criticoBajo: 80000,
    refTexto: '150.000 - 450.000 /mm3',
    descNormal: 'Células responsables de coagular la sangre y evitar sangrados. Tus valores están en rango seguro y estable.',
    descAlto: 'Valores ligeramente altos de las células de coagulación. Tu médico verificará si es una respuesta pasajera.',
    descBajo: 'Nivel disminuido de células encargadas de la coagulación. Es importante que tu médico haga seguimiento cercano para prevenir sangrados.',
  },
  glicemia: {
    nombre: 'Glicemia en Ayunas (Azúcar)',
    unidad: 'mg/dL',
    min: 70,
    max: 100,
    criticoAlto: 250,
    criticoBajo: 55,
    refTexto: '70 - 100 mg/dL',
    descNormal: 'Nivel de glucosa (azúcar) en sangre dentro de los valores normales para generar energía.',
    descAlto: 'Azúcar en sangre por encima de lo esperado en ayunas. Conviene control médico para evaluar tu alimentación y metabolismo.',
    descBajo: 'Nivel de azúcar en sangre bajo, lo cual puede provocar mareos o debilidad. Requiere atención pronta.',
  },
  creatinina: {
    nombre: 'Creatinina Sérica (Función Renal)',
    unidad: 'mg/dL',
    min: 0.6,
    max: 1.2,
    criticoAlto: 2.5,
    criticoBajo: 0.3,
    refTexto: '0.6 - 1.2 mg/dL',
    descNormal: 'Indicador de cómo filtran tus riñones. Tu función renal se encuentra dentro de parámetros normales.',
    descAlto: 'Valor elevado que sugiere que tus riñones están trabajando con mayor esfuerzo o hay deshidratación. Tu médico tratante lo evaluará.',
    descBajo: 'Valor discretamente por debajo de lo habitual, usualmente sin relevancia clínica en reposo.',
  },
  troponina: {
    nombre: 'Troponina I Ultrasensible',
    unidad: 'ng/mL',
    min: 0,
    max: 0.04,
    criticoAlto: 0.04,
    criticoBajo: -1,
    refTexto: '< 0.04 ng/mL',
    descNormal: 'Marcador cardíaco en rango negativo/normal. No muestra señales de lesión reciente en el músculo del corazón.',
    descAlto: 'Proteína cardíaca que se eleva cuando el músculo del corazón sufre estrés o falta de irrigación. Su valor requiere evaluación médica inmediata.',
    descBajo: 'Valor dentro del rango esperado.',
  },
  pcr: {
    nombre: 'Proteína C Reactiva (PCR)',
    unidad: 'mg/L',
    min: 0,
    max: 5.0,
    criticoAlto: 50.0,
    criticoBajo: -1,
    refTexto: '< 5.0 mg/L',
    descNormal: 'Marcador general de inflamación en rango normal.',
    descAlto: 'Indicador general de inflamación en el cuerpo. Su elevación confirma una respuesta inflamatoria o infecciosa activa que tu médico revisará.',
    descBajo: 'Sin signos de inflamación activa.',
  },
}

export function interpretarValorNumerico(clave, valorNumerico) {
  const spec = DICCIONARIO_PARAMETROS[clave]
  const num = Number(valorNumerico)
  if (!spec || Number.isNaN(num)) return null

  let estado = 'normal'
  let explicacion = spec.descNormal

  if (num > spec.max) {
    estado = spec.criticoAlto !== undefined && num >= spec.criticoAlto ? 'critico' : 'atencion'
    explicacion = spec.descAlto
  } else if (num < spec.min) {
    estado = spec.criticoBajo !== undefined && num <= spec.criticoBajo ? 'critico' : 'atencion'
    explicacion = spec.descBajo
  }

  return {
    parametro: spec.nombre,
    valor: `${num} ${spec.unidad}`,
    referencia: spec.refTexto,
    estado, // 'normal' | 'atencion' | 'critico'
    explicacionPaciente: explicacion,
  }
}

// ── Datos iniciales sincronizados entre Médico y Paciente ─────
const ORDENES_SEED = [
  {
    id: 101,
    folio: 'ORD-2026-00089',
    fecha: '25/11/2026',
    hora: '14:15',
    paciente: 'Roberto Pérez',
    cedula: '5100200',
    cedulaDisplay: '5.100.200',
    historia: 'HPL-2026-00003',
    servicio: 'Emergencia Adultos',
    examenes: [
      'Troponina I / Troponina T (Ultrasensible)',
      'Electrocardiograma (EKG) 12 Derivaciones',
      'Hematología Completa (HBC)',
    ],
    motivo: 'Dolor precordial con irradiación a brazo izquierdo. Descartar SCA.',
    medico: 'Dr. Héctor Morales (MPPS 45.892)',
    estado: 'validado',
    prioridad: 'critico',
    resultados: {
      fechaValidacion: '25/11/2026 14:42',
      validadoPor: 'Lic. Carlos Márquez (Bioanálisis) / Dr. Héctor Morales',
      laboratorio: [
        {
          parametro: 'Troponina I Ultrasensible',
          valor: '0.18 ng/mL',
          referencia: '< 0.04 ng/mL',
          estado: 'critico',
          explicacionPaciente:
            'Proteína cardíaca que se eleva cuando el músculo del corazón sufre estrés o falta de irrigación. Su valor está por encima de lo normal y requiere vigilancia continua en el área de observación.',
        },
        {
          parametro: 'Leucocitos (Glóbulos Blancos)',
          valor: '11.400 /mm3',
          referencia: '4.500 - 10.000 /mm3',
          estado: 'atencion',
          explicacionPaciente:
            'Células encargadas de las defensas del cuerpo. Se encuentran ligeramente elevadas como respuesta física al evento agudo.',
        },
        {
          parametro: 'Hemoglobina (Hb)',
          valor: '13.8 g/dL',
          referencia: '13.0 - 17.5 g/dL',
          estado: 'normal',
          explicacionPaciente:
            'Proteína de los glóbulos rojos que transporta oxígeno por el organismo. Nivel dentro del rango normal.',
        },
      ],
      imagenologia: [
        {
          codigo: 'FN001',
          tipo: 'Electrocardiograma',
          titulo: 'Electrocardiograma (EKG) de 12 Derivaciones',
          fecha: '25/11/2026 14:22',
          especialista: 'Dr. Héctor Morales · Cardiología de Guardia',
          hallazgoTecnico:
            'Ritmo sinusal regular a 84 lpm. Eje eléctrico normal (+30 grados). Onda T invertida y simétrica en derivaciones precordiales V2-V4. Segmento PR 0.16 seg. Sin supradesnivel agudo del ST.',
          conclusion:
            'Signos electrocardiográficos compatibles con isquemia subepicárdica anterior. Correlacionar con curva de Troponina I.',
          explicacionPaciente:
            'Estudio que registra la actividad eléctrica del corazón. Muestra cambios que tu médico ya está atendiendo con monitoreo y tratamiento prioritario en emergencia.',
        },
      ],
    },
  },
  {
    id: 102,
    folio: 'ORD-2026-00088',
    fecha: '25/11/2026',
    hora: '11:30',
    paciente: 'Jeremy Acosta',
    cedula: '30047210',
    cedulaDisplay: '30.047.210',
    historia: 'HPL-2024-00001',
    servicio: 'Emergencia Adultos',
    examenes: [
      'Hematología Completa (HBC)',
      'PCR (Proteína C Reactiva) — Marcador Infeccioso',
      'Prueba Rápida de Dengue NS1 + IgM/IgG',
      'Rayos X de Tórax PA y Lateral',
    ],
    motivo: 'Síndrome febril agudo de 48 horas y cefalea pulsátil. Descarte infeccioso.',
    medico: 'Dr. Héctor Morales (MPPS 45.892)',
    estado: 'validado',
    prioridad: 'urgente',
    resultados: {
      fechaValidacion: '25/11/2026 12:15',
      validadoPor: 'Dra. Sofía Mendoza (Imagenología) / Lab. Central IMSAFPL',
      laboratorio: [
        {
          parametro: 'Leucocitos (Glóbulos Blancos)',
          valor: '13.800 /mm3',
          referencia: '4.500 - 10.000 /mm3',
          estado: 'atencion',
          explicacionPaciente:
            'Células de defensa del cuerpo. Están elevadas, lo que suele indicar que tu organismo está respondiendo activamente a una infección o inflamación. Tu médico evaluará el tratamiento indicado.',
        },
        {
          parametro: 'Hemoglobina (Hb)',
          valor: '14.6 g/dL',
          referencia: '13.0 - 17.5 g/dL',
          estado: 'normal',
          explicacionPaciente:
            'Nivel óptimo de glóbulos rojos para transportar oxígeno hacia los tejidos. Sin signos de anemia.',
        },
        {
          parametro: 'Plaquetas (PLT)',
          valor: '195.000 /mm3',
          referencia: '150.000 - 450.000 /mm3',
          estado: 'normal',
          explicacionPaciente:
            'Células encargadas de la coagulación normal de la sangre. Se encuentran dentro de valores seguros y estables.',
        },
        {
          parametro: 'Proteína C Reactiva (PCR)',
          valor: '24.5 mg/L',
          referencia: '< 5.0 mg/L',
          estado: 'atencion',
          explicacionPaciente:
            'Indicador general de inflamación en el cuerpo. Su elevación acompaña el cuadro febril actual y sirve de guía para tu médico.',
        },
        {
          parametro: 'Prueba Rápida Dengue (NS1 / IgM)',
          valor: 'Negativo',
          referencia: 'Negativo',
          estado: 'normal',
          explicacionPaciente:
            'No se detectaron marcadores activos del virus del dengue en la muestra de sangre analizada.',
        },
      ],
      imagenologia: [
        {
          codigo: 'RX001',
          tipo: 'Radiografía',
          titulo: 'Rayos X de Tórax (Proyección PA y Lateral)',
          fecha: '25/11/2026 12:05',
          especialista: 'Dra. Sofía Mendoza · Radiología MPPS 39.110',
          hallazgoTecnico:
            'Parénquima pulmonar bilateral adecuadamente expandido y normoventilado. Trama broncovascular conservada sin infiltrados alveolares ni focos de condensación. Índice cardiotorácico < 0.50. Senos costofrénicos y cardiofrénicos libres.',
          conclusion:
            'Radiografía de tórax dentro de límites anatómicos normales. Sin evidencia de procesos infecciosos pleuropulmonares agudos.',
          explicacionPaciente:
            'Placa radiográfica de tu pecho y pulmones. La especialista confirmó que tus pulmones y corazón lucen limpios y sin infecciones respiratorias agudas.',
        },
      ],
    },
  },
  {
    id: 103,
    folio: 'ORD-2026-00087',
    fecha: '25/11/2026',
    hora: '09:00',
    paciente: 'Carmen López',
    cedula: '8900100',
    cedulaDisplay: '8.900.100',
    historia: 'HPL-2026-00005',
    servicio: 'Medicina Interna',
    examenes: [
      'Urea y Creatinina (Función Renal)',
      'Sodio y Potasio (Electrolitos Séricos)',
      'Rayos X de Tórax PA y Lateral',
    ],
    motivo: 'Control de función renal tras descompensación hipertensiva.',
    medico: 'Dr. Pedro Ramírez (MPPS 51.402)',
    estado: 'pendiente',
    prioridad: 'urgente',
    resultados: null,
  },
  {
    id: 104,
    folio: 'ORD-2026-00086',
    fecha: '22/11/2026',
    hora: '10:20',
    paciente: 'Eli Araujo',
    cedula: '29921654',
    cedulaDisplay: '29.921.654',
    historia: 'HPL-2024-00002',
    servicio: 'Consulta Externa',
    examenes: [
      'Hematología Completa (HBC)',
      'Glicemia en Ayunas',
      'Perfil Lipídico (Colesterol Total, HDL, LDL, Triglicéridos)',
    ],
    motivo: 'Chequeo preventivo integral y control metabólico anual.',
    medico: 'Dr. Pedro Ramírez (MPPS 51.402)',
    estado: 'validado',
    prioridad: 'rutina',
    resultados: {
      fechaValidacion: '22/11/2026 11:40',
      validadoPor: 'Lab. Central IMSAFPL · Lic. Elena Torres',
      laboratorio: [
        {
          parametro: 'Hemoglobina (Hb)',
          valor: '13.4 g/dL',
          referencia: '12.0 - 16.0 g/dL',
          estado: 'normal',
          explicacionPaciente:
            'Proteína de los glóbulos rojos encargada de transportar oxígeno. Se encuentra en un nivel saludable y óptimo.',
        },
        {
          parametro: 'Glicemia en Ayunas',
          valor: '86 mg/dL',
          referencia: '70 - 100 mg/dL',
          estado: 'normal',
          explicacionPaciente:
            'Nivel de azúcar en la sangre completamente normal en ayunas.',
        },
        {
          parametro: 'Leucocitos (Glóbulos Blancos)',
          valor: '6.800 /mm3',
          referencia: '4.500 - 10.000 /mm3',
          estado: 'normal',
          explicacionPaciente:
            'Células de defensa en equilibrio normal, sin señales de infección.',
        },
        {
          parametro: 'Colesterol Total',
          valor: '174 mg/dL',
          referencia: '< 200 mg/dL',
          estado: 'normal',
          explicacionPaciente:
            'Grasas en sangre dentro de límites saludables que protegen la salud cardiovascular.',
        },
      ],
      imagenologia: [],
    },
  },
]

function leerStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    }
  } catch (e) {
    console.warn('[paraclinicos] Error leyendo storage:', e)
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(ORDENES_SEED))
  return ORDENES_SEED
}

function guardarStorage(lista) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lista))
  } catch (e) {
    console.warn('[paraclinicos] Error guardando storage:', e)
  }
}

export function getOrdenesParaclinicas() {
  return leerStorage()
}

export function getOrdenesPorPaciente(cedula, historia = '') {
  const cedLimpia = String(cedula || '').replace(/\D/g, '')
  const histLimpia = String(historia || '').trim().toUpperCase()
  const todas = leerStorage()
  return todas.filter((o) => {
    const oCed = String(o.cedula || o.cedulaDisplay || '').replace(/\D/g, '')
    const oHist = String(o.historia || '').trim().toUpperCase()
    return (cedLimpia && oCed === cedLimpia) || (histLimpia && oHist === histLimpia)
  })
}

export function crearOrdenParaclinica(nuevaOrden) {
  const actuales = leerStorage()
  const folio = `ORD-2026-${String(actuales.length + 86).padStart(5, '0')}`
  const ordenCompleta = {
    id: Date.now(),
    folio,
    fecha: new Date().toLocaleDateString('es-VE'),
    hora: new Date().toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' }),
    cedula: String(nuevaOrden.cedula || '').replace(/\D/g, ''),
    cedulaDisplay: nuevaOrden.cedula,
    ...nuevaOrden,
    estado: 'pendiente',
    resultados: null,
  }
  const actualizadas = [ordenCompleta, ...actuales]
  guardarStorage(actualizadas)
  return { orden: ordenCompleta, lista: actualizadas }
}

export function cargarResultadoOrden(folio, resultados) {
  const actuales = leerStorage()
  const actualizadas = actuales.map((o) => {
    if (o.folio !== folio) return o
    return {
      ...o,
      estado: 'validado',
      resultados: {
        fechaValidacion: new Date().toLocaleString('es-VE'),
        validadoPor: resultados.validadoPor || 'Lab. Central e Imagenología IMSAFPL',
        laboratorio: resultados.laboratorio || [],
        imagenologia: resultados.imagenologia || [],
      },
    }
  })
  guardarStorage(actualizadas)
  return actualizadas
}

// ── Funciones Async conectadas a FastAPI / PostgreSQL ────────
import apiClient, { getData } from './client'

const isDemoSession = () => {
  const token = localStorage.getItem('access_token') || ''
  return token.startsWith('demo-token-')
}

export async function listarOrdenesParaclinicasAsync(params = {}) {
  try {
    const res = await apiClient.get('/laboratorio/ordenes', { params })
    return getData(res) || []
  } catch (err) {
    if (isDemoSession()) return getOrdenesParaclinicas()
    throw err
  }
}

export async function listarOrdenesPacienteAsync(cedula, historia = '') {
  try {
    const res = await apiClient.get('/laboratorio/ordenes', { params: { cedula } })
    return getData(res) || []
  } catch (err) {
    if (isDemoSession()) return getOrdenesPorPaciente(cedula, historia)
    throw err
  }
}

export async function listarMisOrdenesPacienteAsync(cedula, historia = '') {
  try {
    const res = await apiClient.get('/laboratorio/mis-ordenes')
    return getData(res) || []
  } catch (err) {
    if (isDemoSession()) return getOrdenesPorPaciente(cedula, historia)
    throw err
  }
}

export async function crearOrdenParaclinicaAsync(nuevaOrden) {
  try {
    const res = await apiClient.post('/laboratorio/ordenes', {
      cedula_paciente: String(nuevaOrden.cedula || '').replace(/\D/g, ''),
      servicio: nuevaOrden.servicio,
      examenes: nuevaOrden.examenes,
      motivo: nuevaOrden.motivo,
      prioridad: nuevaOrden.prioridad,
    })
    return getData(res)
  } catch (err) {
    if (isDemoSession()) return crearOrdenParaclinica(nuevaOrden).orden
    throw err
  }
}

export async function cargarResultadoOrdenAsync(folio, resultados) {
  try {
    const res = await apiClient.patch(`/laboratorio/ordenes/${folio}/resultados`, {
      validado_por: resultados.validadoPor,
      laboratorio: resultados.laboratorio || [],
      imagenologia: resultados.imagenologia || [],
    })
    return getData(res)
  } catch (err) {
    if (isDemoSession()) {
      const lista = cargarResultadoOrden(folio, resultados)
      return lista.find((o) => o.folio === folio)
    }
    throw err
  }
}

/**
 * Comprime una placa radiográfica / eco en el navegador (máx 1400px JPEG 0.78)
 * para optimizar almacenamiento gratuito en nube y velocidad en red del hospital.
 */
export function comprimirImagenPlaca(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const img = new Image()
      img.onload = () => {
        const maxDim = 1400
        let { width, height } = img
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width)
            width = maxDim
          } else {
            width = Math.round((width * maxDim) / height)
            height = maxDim
          }
        }
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0, width, height)
        resolve(canvas.toDataURL('image/jpeg', 0.78))
      }
      img.onerror = reject
      img.src = e.target.result
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

