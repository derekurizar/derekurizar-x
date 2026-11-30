export const meta = {
  name: 'video3d',
  description: 'Guion de /video-3d: director (dirección visual por frase con el catálogo de la maqueta) → constructor por cada brief → ganchos 3D → selección → el usuario elige → guion y storyboard → crítico en modo 3D (≤ 2 pasadas) → 5 cierres → (al reanudar con el cierre elegido) el cierre y las mejoras aprobadas, antes de la voz. 0 créditos.',
  whenToUse: 'Tras `video3d.py preparar` (y la investigación). Se detiene con elegir_estilo (confianza baja; reanuda con args.estilo) y con elegir_gancho (reanuda con args.gancho); al final devuelve 5 cierres. args: {trabajo, tema, angulo, serie ({slug, parte, de, titulo, puente}: una parte de una serie 3D de 2 o 3 partes, solo si el usuario la pidió), estilo (id o {mundo: estilo}), gancho, datos, pistas, correcciones_aprobadas, cierre, mejoras_aprobadas, correcciones_texto, auto, fixture, sin_referencia, desde, notas, mundos, solo_mundos, correcciones, permitir_fallback}. Con faltan_datos (al guion le falta una cifra en base/datos.json): la sesión la suma y reanuda con args.datos. Con construir (el guion solo falla por M3D que arregla una pieza): construye y reanuda con args.pistas. Con corregir tras la crítica: si el usuario aprueba, reanuda con args.correcciones_aprobadas y sigue a los cierres. Con elegir_cierre: reanuda con args.cierre (el id c1…c5 o el texto que dicte el usuario) y, si las aprobó, args.mejoras_aprobadas (true o los números de `mejoras`) y args.correcciones_texto (lo que el usuario quiera cambiar del texto), repitiendo los demás args tal cual: el director pone el cierre, aplica las mejoras y rehace el caption ANTES de la voz y devuelve listo_para_voz. desde: "retoque_visual" + notas = cambia solo lo que se ve (con la voz ya grabada corre también tiempos; sin audio todavía, solo guion --check), aplica lo que el crítico vio (y args.correcciones) y devuelve retoque_listo; con args.solo_mundos (ids) la crítica y las correcciones se quedan en esos mundos y lo que se vea en otros vuelve en `fuera_de_alcance`, sin aplicar. La voz y el render los hace la sesión.',
  phases: [
    { title: 'Dirección', detail: 'video3d-director: direccion.json con la idea visual, el criterio (lugar o mecanismo), los mundos que la historia necesite (cada uno con su escala: pais, ciudad o esquema; tantos como haga falta, y se puede volver a uno), el estilo con razón y confianza, el borrador de la narración y el verbo visual del catálogo por frase; lo que el catálogo no tiene va en briefs[]' },
    { title: 'Referencia visual', detail: 'un historia-verificador por mundo de cerca (≤ 3 a la vez): cómo se ve ese lugar en la realidad, qué pasa ahí, con qué, y qué no se puede afirmar → verificacion_visual_<mundo>.json (los hechos que sostienen cada escena, C3D15)' },
    { title: 'Constructor', detail: 'un maqueta-constructor por brief (≤ 3 a la vez): módulo + ficha, maqueta_modulo.py check (lint, pureza, hojas 9:16 y 4:5) y registrar; o reutiliza un tipo del catálogo' },
    { title: 'Ganchos', detail: 'el director en modo ganchos: 5 candidatos de familias 3D distintas (evento en el segundo cero), video3d.py ganchos --check --cuadros' },
    { title: 'Selección', detail: 'video-critico en modo selección (gancho 3D, con las hojas de cada candidato): ganador y segundo; luego el usuario elige (elegir_gancho)' },
    { title: 'Guion', detail: 'el director: ganchos --usar, narración de corrido, dirección por frase final, escenas con camara, eventos, marcas y cifras con anclas dice, caption; video3d.py guion --check (C3D, V2–V5, M3D) y storyboard; los briefs nuevos van al constructor UNA vez' },
    { title: 'Crítica', detail: 'video-critico en modo 3D (3C1–3C13; 3C12 coteja la nota de cada cifra: alcance, población, región; coteja también hechos y los avisos del gate): ¿cada movimiento cuenta lo que la voz dice?, ¿un esquema se lee como lugar real?, ¿lo que se mueve insinúa un dato sin verificar?; arreglos probados en una copia; ≤ 2 pasadas, el director corrige' },
    { title: 'Cierres', detail: 'el director escribe 5 cierres (c1 = el del guion) probados en una copia con guion --check; el usuario elige antes de la voz' },
    { title: 'Antes de la voz', detail: 'solo al reanudar con args.cierre, args.mejoras_aprobadas o args.correcciones_texto: el director pone el cierre elegido, aplica las mejoras sin probar que el usuario aprobó y sus correcciones de texto, rehace el caption desde el cierre, guion --check y storyboard; lo que pida una pieza va al constructor una vez → listo_para_voz' },
  ],
}

// Guías: referencias/flujo-video3d.md, referencias/roles/video3d-director.md, referencias/roles/maqueta-constructor.md,
// referencias/roles/video-critico/3d.md. Los gates viven en scripts/video3d.py (C3D, G3D, V2–V5) y scripts/maqueta3d.py
// (M3D); el vocabulario de la maqueta (qué tipos existen) NO se lista aquí: lo leen los agentes con
// `maqueta3d.py catalogo` y lo valida el gate. ESCENAS_*, GANCHO_VOZ_S y DURACION_* son espejos de scripts/video3d.py (W15).
const ESCENAS_MIN = 4, ESCENAS_MAX = 9
const GANCHO_VOZ_S = 6.0
const DURACION_MIN_S = 20, DURACION_MAX_S = 180
const CANDIDATOS = 5, CIERRES_N = 5, BRIEFS_MAX = 12, BRIEFS_POR_MUNDO = 3, CONSTRUCTORES_MAX = 3   // encargos al constructor: ≤ 3 por mundo, ≤ 12 por video, 3 a la vez
const BRIEFS_CORRECCION = 2   // lo que la corrección de un retoque puede pedir al constructor
const TANDA_MUNDOS = 3, TANDA_DESDE = 5   // retoque: con 5 o más mundos de cerca, el director trabaja de 3 en 3 (una pasada con 7 llegó a 325 K de contexto)
const ESCENAS_TOPE = Math.max(ESCENAS_MAX, Math.floor(DURACION_MAX_S / 7))   // un video largo lleva las que necesite (video3d.py: SEG_POR_ESCENA)
const VERIFICADORES_MAX = 3, PUNTAJE_ESCENA_MIN = 3
const PUNTAJES_ESCENA = ['detalle', 'vida', 'realismo', 'claridad']
const VUELTAS_CRITICA = 2, PUNTAJE_MIN = 3
const PUNTAJES = ['gancho', 'claridad', 'concordancia', 'ritmo', 'promesa', 'cierre']

// ── Argumentos ───────────────────────────────────────────────────────────────
const A = typeof args === 'string' ? { trabajo: args } : (args || {})
const trabajo = String(A.trabajo || '').replace(/\/+$/, '')
if (!/^sesiones\/(video3d-[a-z0-9-]+|_fixture_video3d\/[a-z0-9_-]+)$/.test(trabajo)) throw new Error('args.trabajo debe ser sesiones/video3d-<slug> (la última línea de `python3 scripts/video3d.py preparar`).')
const tema = String(A.tema || '').trim()
if (!tema) throw new Error('args.tema: el tema del video, tal como lo dio el usuario.')
const angulo = String(A.angulo || '').trim()
const ANGULO = angulo ? ` ÁNGULO Y PEDIDOS DEL USUARIO (mandan sobre tu criterio): «${angulo}».` : ''
// Serie 3D (solo si el usuario la pidió; la sesión la prepara con `preparar --serie`): {slug, parte, de, titulo, puente?}
const SE = A.serie && typeof A.serie === 'object' ? A.serie : null
if (SE && !(SE.slug && SE.parte >= 1 && SE.de >= 2 && SE.de <= 3 && SE.parte <= SE.de)) throw new Error('args.serie: {slug, parte, de} con de 2 o 3 y parte de 1 a de (lo de video3d.json → serie).')
const SERIE = SE ? ` SERIE 3D «${SE.slug}»: ESTA ES LA PARTE ${SE.parte} DE ${SE.de}${SE.titulo ? ` («${SE.titulo}»)` : ''} (referencias/flujo-video3d.md § «Serie 3D»; el digesto trae lo que ya contaron las otras partes). Se entiende sola y trae lo nuevo (≤ 2 hechos ya contados, en una frase; nunca «como vimos»); guion.serie = {slug, parte, de, titulo}; el titular del gancho lleva el kicker «Parte ${SE.parte} de ${SE.de}»; cada caption dice «Parte ${SE.parte} de ${SE.de}»${SE.parte > 1 ? ' y «Empieza por la Parte 1, fijada en mi perfil»; el estilo global, la paleta y, si se puede, el mundo `pais` son los de la parte 1 (no elijas otro estilo: confianza alta)' : ''}; ${SE.parte < SE.de ? `el cierre lleva \`invitacion\`, la última oración de la voz tras la frase final («Sígueme: en la … parte, …», ≤ 18 palabras, sin adelantar una cifra)${SE.puente ? `: el puente acordado es «${SE.puente}»` : ''}` : 'es la última: sin `invitacion`, paga lo que las partes anteriores dejaron abierto'}. Gates S3D1–S3D6 en \`guion --check\`.` : ''
const ELIGE_USUARIO = !(A.auto || !!A.fixture)   // regla de oro 11: el usuario elige estilo dudoso, gancho y cierre

// <comun> generado por scripts/armar_workflows.py desde scripts/workflow_comun.js: no editar aquí
// Código común de los workflows hilo.js, dato.js, investigacion.js y video.js (el sandbox de Workflow no importa módulos).
// Fuente ÚNICA: este archivo. scripts/armar_workflows.py lo copia entre los marcadores de bloque común
// de cada workflow; scripts/check_workflows.py (W9) falla si una copia difiere.
// Requiere en el workflow, antes del bloque: `A` (args), `meta` y un esquema `S.rechequeo`.
const fail = (msg) => { throw new Error(msg) }
// Los avisos del workflow viajan también en el retorno (el journal no conserva los log()).
const AVISOS_WF = []
const avisar = (m) => { AVISOS_WF.push(String(m)); log(m) }

// Los roles viven en .claude/agents/ (hilo-*, informe-*) y se registran al arrancar la
// sesión. Si no existen todavía se falla con instrucciones claras: correr todo
// en general-purpose es caro, ignora los modelos por rol y rompe la caché de
// resume. Solo con args.permitir_fallback se degrada a general-purpose.
const agentRol = async (prompt, opts) => {
  try {
    return await agent(prompt, opts)
  } catch (e) {
    if (!opts || !opts.agentType || !/agent type .* not found/i.test(String(e && e.message))) throw e
    if (!A.permitir_fallback) fail(`El agente ${opts.agentType} no está registrado en esta sesión (los .claude/agents/ se cargan al arrancar). Reinicia Claude Code y vuelve a lanzar /${meta.name}, o pasa args.permitir_fallback: true para correr con general-purpose.`)
    avisar(`AVISO: ${opts.agentType} no registrado; se usa general-purpose (permitir_fallback).`)
    const { agentType, ...resto } = opts
    return agent(`Asume el rol definido en .claude/agents/${agentType}.md: léelo primero y sigue sus instrucciones y sus límites. ` + prompt, { ...resto, agentType: 'general-purpose' })
  }
}

// Guías por modo (2026-11-14): el rol lee su núcleo (referencias/roles/<rol>.md) y SOLO los archivos de su modo
// (referencias/roles/<rol>/<modo>.md). Antes leía la guía entera, con todos los modos, en cada pasada.
const guia = (rol, ...modos) =>
  `lee referencias/roles/${rol}.md (el núcleo) y, de referencias/roles/${rol}/, SOLO ${modos.map((m) => m + '.md').join(' y ')}`

// Verificación mecánica (scripts/verificacion.py V-A–V-E): forma única del veredicto, cierre que el verificador
// corre antes de devolver y una vuelta de reparación si quedan fallas; lo que siga fallando no se usa.
const FORMA_ITEM = '{"id", "veredicto": "verificada|ajustada|no_confirmada", "valor_final", "fuente_2", "url_2", "independencia": "alta|baja", "calculo"?, "serie_final"?, "partes_final"?, "nota"}'
const cierreVer = (ses, eje) =>
  `ANTES DE DEVOLVER corre python3 scripts/verificacion.py ${ses} --eje ${eje} y corrige cada FALLA: V-A, que la cita contenga el número o, si es derivado, «calculo» con la operación (p. ej. "(188442390/226077000-1)*100"); V-B, serie_final/partes_final con los puntos corregidos de una ajustada; V-C, independencia alta|baja (alta nunca con url_2 del mismo dominio que la primaria). Si no puedes, marca la cifra no_confirmada. Devuelve fallas_mecanicas[] con los ids que sigan fallando (vacío si 0). `
async function conMecanico(v, prompt, opts, ses, eje) {
  if (!v || !(v.fallas_mecanicas || []).length) return v
  avisar(`${eje}: verificacion.py deja ${v.fallas_mecanicas.length} falla(s) (${v.fallas_mecanicas.join(', ')}) → una vuelta de reparación.`)
  const r = await agentRol(`${prompt} REPARACIÓN: verificacion_${eje}.json ya existe; no repitas la verificación. Corre python3 scripts/verificacion.py ${ses} --eje ${eje} y corrige solo ${v.fallas_mecanicas.join(', ')} (o márcalas no_confirmada); devuelve el retorno completo del eje.`, { ...opts, label: `${opts.label}-mecanico` })
  const w = r || v
  const quedan = new Set(w.fallas_mecanicas || [])
  if (quedan.size) {
    avisar(`AVISO: ${eje}: ${[...quedan].join(', ')} siguen sin pasar verificacion.py; no se usan.`)
    w.ok = w.ok.filter((it) => !quedan.has(it.id))
    w.no_confirmadas = [...new Set([...(w.no_confirmadas || []), ...quedan])]
  }
  return w
}

// Rechequeo adversarial (referencias/roles/verificador.md «Rechequeo»): una invocación tras el guion sobre las
// pocas cifras que sostienen la conclusión; las que «caen» vuelven al guionista para quitarlas.
async function rechequear(ses, ids, extra, presupuesto) {
  if (!ids.length) return { items: [] }
  const r = await agentRol(
    `Eres el verificador en MODO RECHEQUEO (lee referencias/roles/verificador.md, sección «Rechequeo»). Sesión: ${ses}. ` +
      `Cifras que sostienen la conclusión: ${ids.join(', ')} (python3 scripts/digesto.py ${ses} --para verificador y --serie <id>; python3 scripts/verificacion.py ${ses} para sus avisos; no leas los JSON enteros). ${extra || ''}` +
      'Para cada una, ¿por qué podría estar mal? (definición o categoría distinta entre la base y el dato actual, periodo o universo mezclado, cifra preliminar revisada, segunda fuente que copia la primera). Busca una fuente de independencia alta si no la hay. ' +
      `Presupuesto: ${presupuesto}. No reescribas verificacion_*.json. Escribe ${ses}/rechequeo.json {"items": [{"id", "veredicto": "sostiene|matizar|caer", "motivo", "fuente"?, "url"?}]} y devuelve el mismo contenido.`,
    { agentType: 'hilo-verificador', schema: S.rechequeo, phase: 'Rechequeo', label: 'rechequeo' }
  )
  if (!r) { avisar('AVISO: el rechequeo no terminó; sigue la verificación de la primera pasada.'); return { items: [] } }
  const caen = r.items.filter((x) => x.veredicto === 'caer').map((x) => x.id)
  avisar(`Rechequeo: ${r.items.length} cifra(s) · ${caen.length} caen${caen.length ? ' (' + caen.join(', ') + ')' : ''} · ${r.items.filter((x) => x.veredicto === 'matizar').length} a matizar`)
  return r
}

// Bucle de reparación: valida el retorno y reinvoca con la lista de fallos.
async function conReparacion(etiqueta, invocar, validar, max = 2) {
  let fallos = []
  for (let intento = 0; intento <= max; intento++) {
    const r = await invocar(fallos, intento)
    if (!r) fail(`${etiqueta}: el agente no terminó.`)
    fallos = validar(r)
    if (!fallos.length) return r
    avisar(`${etiqueta}: ${fallos.length} fallo(s)${intento < max ? ` → reparación ${intento + 1}/${max}` : ''}:\n - ${fallos.join('\n - ')}`)
  }
  fail(`${etiqueta} rechazado tras ${max} reparaciones:\n - ${fallos.join('\n - ')}`)
}
// </comun>

const S = {
  rechequeo: { type: 'object', properties: { items: { type: 'array' } } },   // lo pide el bloque común; aquí no se usa
  direccion: {
    type: 'object', required: ['archivo', 'idea_visual', 'criterio', 'mundos', 'estilo', 'protagonista', 'frases', 'briefs'],
    properties: {
      archivo: { type: 'string', pattern: 'direccion\\.json$' }, idea_visual: { type: 'string' },
      criterio: { type: 'string', enum: ['lugar', 'mecanismo', 'ninguno'] },
      mundos: { type: 'array', items: { type: 'object', required: ['id', 'escala'], properties: { id: { type: 'string' }, escala: { type: 'string' }, para: { type: 'string' } } } },
      estilo: { type: 'object', required: ['id', 'razon', 'confianza'], properties: { id: { type: 'string' }, razon: { type: 'string' },
        confianza: { type: 'string', enum: ['alta', 'baja'] }, candidatos: { type: 'array', items: { type: 'string' } },
        cuadros: { type: 'array', items: { type: 'string' } },
        // m349: con varios mundos, el estilo que el director propone para cada uno ({mundo: estilo})
        propuesta_por_mundo: { type: 'object', additionalProperties: { type: 'string' } } } },
      protagonista: { type: 'string' },
      frases: { type: 'array', items: { type: 'object', required: ['frase', 'verbo'], properties: { frase: { type: 'string' }, mundo: { type: 'string' }, verbo: { type: 'string' }, que_se_ve: { type: 'string' }, brief: { type: ['string', 'null'] } } } },
      briefs: { type: 'array', items: { type: 'object', required: ['id', 'clase', 'escala', 'que_se_ve', 'frase'],
        properties: { id: { type: 'string' }, mundo: { type: 'string' }, tipo_sugerido: { type: 'string' }, clase: { type: 'string', enum: ['pieza', 'evento', 'objeto'] }, escala: { type: 'string' },
          que_se_ve: { type: 'string' }, parametros: { type: 'string' }, frase: { type: 'string' },
          // m478: `sobre` = el id del brief de la pieza sobre la que corre este evento; m499: `modificar` = cambiar un módulo que ya existe
          sobre: { type: 'string' }, modificar: { type: 'boolean' } } } },
      nota: { type: 'string' },
    },
  },
  referencia: {
    type: 'object', required: ['archivo', 'mundo', 'se_puede_dibujar', 'no_afirmar'],
    properties: { archivo: { type: 'string', pattern: 'verificacion_visual_[a-z0-9_-]+\\.json$' }, mundo: { type: 'string' },
      se_puede_dibujar: { type: 'array', items: { type: 'object', required: ['que', 'hecho'], properties: { que: { type: 'string' }, hecho: { type: 'string' }, estado: { type: 'string' } } } },
      no_afirmar: { type: 'array', items: { type: 'string' } }, nota: { type: 'string' } },
  },
  modulo: {
    type: 'object', required: ['tipo', 'clase', 'check', 'registrado', 'reutilizado'],
    properties: { tipo: { type: 'string', pattern: '^[a-z][a-z0-9_]*$' }, clase: { type: 'string' }, modulo: { type: 'string' },
      check: { type: 'string', enum: ['ok', 'falla'] }, registrado: { type: 'boolean' }, reutilizado: { type: 'boolean' },
      fallas: { type: 'array', items: { type: 'string' } }, vueltas: { type: 'integer' }, lecturas: { type: 'integer' },
      s_por_cuadro: { type: ['number', 'null'] }, ejemplo: { type: 'object' }, nucleo: { type: 'array', items: { type: 'string' } } },
  },
  ganchos: {
    type: 'object', required: ['archivo', 'gate', 'fallas', 'candidatos'],
    properties: { archivo: { type: 'string', pattern: 'ganchos\\.json$' }, gate: { type: 'string', enum: ['ok', 'falla'] },
      fallas: { type: 'array', items: { type: 'string' } },
      candidatos: { type: 'array', items: { type: 'object', required: ['id', 'familia', 'titular', 'voz'],
        properties: { id: { type: 'string' }, familia: { type: 'string' }, titular: { type: 'string' }, voz: { type: 'string' }, evento: { type: 'string' } } } },
      hojas: { type: 'array', items: { type: 'string' } } },
  },
  seleccion: {
    type: 'object', required: ['archivo', 'ganador', 'segundo', 'puntajes', 'por_que', 'faltas'],
    properties: { archivo: { type: 'string', pattern: 'seleccion\\.json$' }, ganador: { type: ['string', 'null'] }, segundo: { type: ['string', 'null'] },
      puntajes: { type: 'object' }, por_que: { type: 'string' },
      faltas: { type: 'array', items: { type: 'object', required: ['candidato', 'regla', 'problema', 'arreglo'],
        properties: { candidato: { type: 'string' }, regla: { type: 'string' }, problema: { type: 'string' }, arreglo: { type: 'string' } } } } },
  },
  guion: {
    type: 'object', required: ['archivo', 'gate', 'fallas', 'escenas', 'estimado_s', 'briefs', 'tipos_usados'],
    properties: { archivo: { type: 'string', pattern: 'guion\\.json$' }, gate: { type: 'string', enum: ['ok', 'falla'] },
      fallas: { type: 'array', items: { type: 'string' } }, escenas: { type: 'integer' }, estimado_s: { type: 'number' },
      tipos_usados: { type: 'array', items: { type: 'string' } }, storyboard: { type: 'string' },
      briefs: { type: 'array', items: { type: 'object' } }, aplicadas: { type: 'array', items: { type: 'integer' } },
      // m301: lo que el director no puede arreglar (falta una cifra en base/datos.json, que no escribe)
      faltan_datos: { type: 'array', items: { type: 'string' } }, archivo_datos: { type: 'string' } },
  },
  cuadros: { type: 'object', required: ['cuadros'], properties: { cuadros: { type: 'array', items: { type: 'string' } }, nota: { type: 'string' } } },
  critica: {
    type: 'object', required: ['archivo', 'vuelta', 'veredicto', 'puntajes', 'faltas'],
    properties: { archivo: { type: 'string', pattern: 'critica\\.json$' }, vuelta: { type: 'integer' }, veredicto: { type: 'string', enum: ['pasa', 'corregir'] },
      puntajes: { type: 'object', required: PUNTAJES, properties: Object.fromEntries(PUNTAJES.map((k) => [k, { type: 'integer', minimum: 1, maximum: 5 }])) },
      escenas: { type: 'array', items: { type: 'object', required: ['mundo', ...PUNTAJES_ESCENA],
        properties: { mundo: { type: 'string' }, ...Object.fromEntries(PUNTAJES_ESCENA.map((k) => [k, { type: 'integer', minimum: 1, maximum: 5 }])), que_falta: { type: 'string' } } } },
      faltas: { type: 'array', items: { type: 'object', required: ['regla', 'gravedad', 'que', 'arreglo'],
        properties: { escena: { type: ['integer', 'null'] }, mundo: { type: 'string' }, regla: { type: 'string', pattern: '^(3C1[0-3]|3C[1-9]|C1[0-2]|C[1-9])$' }, gravedad: { type: 'string', enum: ['bloquea', 'mejora'] },
          que: { type: 'string' }, arreglo: { type: 'string' }, probado: { type: 'boolean' } } } } },
  },
  cierres: {
    type: 'object', required: ['archivo', 'candidatos', 'elegibles'],
    properties: { archivo: { type: 'string', pattern: 'cierres\\.json$' },
      candidatos: { type: 'array', items: { type: 'object', required: ['id', 'forma', 'final'], properties: { id: { type: 'string' }, forma: { type: 'string' }, final: { type: 'string' } } } },
      elegibles: { type: 'array', items: { type: 'string' } },
      rechazadas: { type: 'array', items: { type: 'object', required: ['id', 'falla'], properties: { id: { type: 'string' }, falla: { type: 'string' } } } } },
  },
}

const rel = (p) => String(p || '').replace(/^\.\//, '').replace(/^.*?\/(?=sesiones\/)/, '')
const fallasDe = (r, gate) => (r.fallas && r.fallas.length) ? r.fallas : [`el gate \`${gate}\` falló sin detalle: córrelo y copia sus líneas FALLA`]
const archivoEs = (r, nombre) => rel(r.archivo) === `${trabajo}/${nombre}` ? [] : [`archivo debe ser ${trabajo}/${nombre}`]
const DIRECTOR = `Eres el DIRECTOR de /video-3d (lee referencias/roles/video3d-director.md y referencias/flujo-video3d.md). TRABAJO = ${trabajo} · tema: «${tema}».${ANGULO}${SERIE} ` +
  `Insumo: python3 scripts/video3d.py digesto ${trabajo} (trae el catálogo del vocabulario; nunca inventes un tipo: lo que falte va en briefs). `

// ── Constructor: un maqueta-constructor por brief, ≤ CONSTRUCTORES_MAX a la vez ─────────────────────────────────────
const resumenConstruidos = (hs) => hs.filter((r) => r.check === 'ok' && (r.registrado || r.reutilizado))
  .map((r) => `${r.brief} → tipo «${r.tipo}» (${r.clase}${r.reutilizado ? ', ya existía' : ', nuevo'}; ejemplo: ${JSON.stringify(r.ejemplo || {})})`).join('; ')
const construidos = []
// m532: dos briefs del MISMO objeto (el mismo tipo_sugerido) van a UN constructor (tres hicieron tres copias de una ladera).
// m478: un evento se construye DESPUÉS de las piezas y los objetos de su tanda, con lo ya registrado en su encargo (un
// evento se probó con las medidas de otra pieza porque la suya aún no existía). `referencia` = lo que la referencia
// visual verificó (cada rama pasa la suya).
const claveBrief = (b) => String(b.tipo_sugerido || '').trim().toLowerCase() || `#${b.id}`
async function construir(briefs, etapa, referencia) {
  const porMundo = {}
  const lista = (briefs || []).filter((b) => { const k = b.mundo || '(sin mundo)'; porMundo[k] = (porMundo[k] || 0) + 1; return porMundo[k] <= BRIEFS_POR_MUNDO }).slice(0, BRIEFS_MAX)
  if ((briefs || []).length > lista.length) avisar(`AVISO: ${briefs.length} briefs; se construyen ${lista.length} (≤ ${BRIEFS_POR_MUNDO} por mundo, ≤ ${BRIEFS_MAX} por video).`)
  if (!lista.length) return []
  phase('Constructor')
  const grupos = []
  for (const b of lista) {
    const g = grupos.find((x) => x.clave === claveBrief(b) && x.clase === b.clase)
    if (g) g.briefs.push(b); else grupos.push({ clave: claveBrief(b), clase: b.clase, briefs: [b] })
  }
  const fundidos = grupos.filter((g) => g.briefs.length > 1)
  if (fundidos.length) avisar(`Constructor: ${fundidos.map((g) => g.briefs.map((b) => b.id).join(' + ')).join('; ')} piden el mismo objeto: un solo constructor por grupo.`)
  const etapas = [grupos.filter((g) => g.clase !== 'evento'), grupos.filter((g) => g.clase === 'evento')].filter((e) => e.length)
  const hechos = []
  const encargo = (g, yaHechos) => agentRol(
    `Eres el CONSTRUCTOR de la maqueta 3D (lee referencias/roles/maqueta-constructor.md, con su VARA DE CALIDAD: un lugar completo antes que un objeto suelto, con vida, de día y de noche). ` +
      (g.briefs.length > 1 ? `BRIEFS (${etapa}, para ${trabajo}) QUE PIDEN EL MISMO OBJETO: UN solo módulo que sirva a todos sus usos (parámetros para lo que cambie de uno a otro): ${JSON.stringify(g.briefs)}. ` : `BRIEF (${etapa}, para ${trabajo}): ${JSON.stringify(g.briefs[0])}. `) +
      (referencia ? `Lo que la referencia visual verificó de ese lugar (dibuja solo eso; lo demás es genérico): ${referencia} ` : '') +
      (yaHechos ? `En esta misma tanda YA se construyó (si tu encargo corre sobre una de estas piezas, pruébalo con ELLA y lee su estado publicado, no copies sus cuentas): ${yaHechos}. ` : '') +
      (g.briefs.some((b) => b.modificar) ? 'El brief trae `modificar: true`: es CAMBIAR un módulo que ya existe (lo que se ve, no sus parámetros): edítalo como dice tu guía («Modificar un módulo que ya existe»), sin romper su ficha ni lo que ya lo usa, y vuelve a pasar check y registrar. ' :
        'Mira primero si el catálogo ya lo tiene (python3 scripts/maqueta3d.py catalogo --para sesion --escala <escala>); si no, escribe el módulo y su ficha. ') +
      'Deja python3 scripts/maqueta_modulo.py check <clase>/<tipo> en 0, mira su hoja (de día y a otra hora) y regístralo con maqueta_modulo.py registrar. ' +
      'Retorno: {tipo, clase, modulo, check, registrado, reutilizado, fallas[], vueltas, lecturas, s_por_cuadro, ejemplo, nucleo[]}.',
    { agentType: 'maqueta-constructor', schema: S.modulo, phase: 'Constructor', label: `constructor-${g.briefs.map((b) => b.id).join('-') || g.clave}` })
    .then((r) => ({ brief: g.briefs.map((b) => b.id).join('+'), ...r }))
    .catch((e) => { avisar(`AVISO: el constructor del brief ${g.briefs.map((b) => b.id).join('+')} no terminó (${String(e.message).split('\n')[0]}).`); return { brief: g.briefs.map((b) => b.id).join('+'), check: 'falla', registrado: false, reutilizado: false, fallas: ['no terminó'] } })
  for (const [n, deEtapa] of etapas.entries()) {
    const yaHechos = n ? resumenConstruidos(hechos) : ''
    for (let i = 0; i < deEtapa.length; i += CONSTRUCTORES_MAX) {
      hechos.push(...await Promise.all(deEtapa.slice(i, i + CONSTRUCTORES_MAX).map((g) => encargo(g, yaHechos))))
    }
  }
  for (const r of hechos) {
    if (r.check !== 'ok' || !(r.registrado || r.reutilizado)) avisar(`AVISO: brief ${r.brief}: no quedó un tipo usable (${(r.fallas || []).join('; ') || r.check}); el director cuenta esa frase con lo que hay.`)
    if ((r.nucleo || []).length) avisar(`NÚCLEO (brief ${r.brief}, tipo ${r.tipo}): ${r.nucleo.join(' · ')} — cambio para quien mantiene motor.js / maqueta3d.py.`)
  }
  construidos.push(...hechos)
  return hechos
}

// ── La referencia visual: cómo es cada lugar de cerca en la realidad (lo que se dibuja también se afirma) ─────────────
// Un historia-verificador por mundo de cerca (≤ VERIFICADORES_MAX a la vez), con la misma plantilla → {refs, txt}.
const referenciar = async (cerca, deDonde) => {
  const refs = []
  for (let i = 0; i < cerca.length; i += VERIFICADORES_MAX) {
    const tanda = await Promise.all(cerca.slice(i, i + VERIFICADORES_MAX).map((m) => agentRol(
      `Eres el verificador de la REFERENCIA VISUAL de un mundo de /video-3d (lee referencias/roles/historia-verificador.md para el método: cita literal guardada con python3 scripts/historia.py leer <url>, cuatro veredictos; sin fotos). TRABAJO = ${trabajo} · tema: «${tema}» · mundo «${m.id}» (${m.escala}): ${m.para || ''}. ` +
        `No hay encuadre.json: no corras historia.py digesto. ${deDonde} y los verificacion_*.json que ya existan (no repitas lo verificado). ` +
        'En un video 3D lo que se dibuja también se afirma. Verifica, con fuente primaria u oficial antes que prensa (≤ 8 búsquedas, ≤ 10 lecturas): 1) CÓMO SE VE ese lugar en la realidad (el entorno, las construcciones, los materiales); 2) QUÉ PASA ahí y en qué orden (el proceso); 3) QUIÉN lo hace y CON QUÉ (herramientas, máquinas, vehículos); 4) A QUÉ HORA o en qué época pasa, si importa; 5) lo que NO se puede afirmar (lo que ninguna fuente sostiene: va a no_afirmar y se dibuja genérico o no se dibuja). ' +
        `Escribe ${trabajo}/verificacion_visual_${m.id}.json {eje: "visual-${m.id}", hechos[] (ids visual-${m.id}-hNN, con estado confirmado|una_fuente|en_disputa|no_confirmado, fuentes[{url, medio, archivo, cita, fecha}] y nota), cifras[], fotos: [], videos: [], huecos[], no_afirmar[]}. Si historia.py hechos --check falla solo por fotos o por dominios sin clasificar, dilo y sigue. ` +
        'Retorno: {archivo, mundo, se_puede_dibujar[]{que, hecho (id), estado}, no_afirmar[], nota}.',
      { agentType: 'historia-verificador', schema: S.referencia, phase: 'Referencia visual', label: `referencia-${m.id}` })
      .catch((e) => { avisar(`AVISO: la referencia visual del mundo ${m.id} no terminó (${String(e.message).split('\n')[0]}): ese mundo se dibuja genérico (escena.ilustrativa) o con lo ya verificado.`); return null })))
    refs.push(...tanda.filter(Boolean))
  }
  const linea = (r) => `[${r.mundo}] se puede dibujar: ${r.se_puede_dibujar.map((x) => `${x.que} (${x.hecho})`).join('; ') || 'nada verificado'} · no afirmar: ${(r.no_afirmar || []).join('; ') || '—'}`
  return { refs, txt: refs.map(linea).join(' ‖ '), por: Object.fromEntries(refs.map((r) => [r.mundo, linea(r)])) }
}

// ── RETOQUE VISUAL (args.desde: "retoque_visual" + args.notas): la voz ya existe y NO se toca; cambia solo lo que se ve ──
// El director rehace mundos, cámaras, eventos y marcas con las notas del usuario → (constructor) → guion --check + tiempos
// (la voz real) + storyboard + hojas de escenas → el crítico revisa las escenas. Devuelve `retoque_listo` o `corregir`.
if (A.desde === 'retoque_visual') {
  const notas = String(A.notas || '').trim()
  if (!notas) fail('args.notas: qué quiere el usuario que cambie en lo que se ve.')
  // args.mundos [{id, escala, para}]: los lugares de cerca que el video tiene o va a tener (la sesión los lee del guion y
  // de las notas); cada uno pasa por la referencia visual antes de que el director toque nada
  let REFERENCIA_TXT = '', REFERENCIA_POR = {}
  // m544: args.solo_mundos (ids, de cualquier escala) = el ALCANCE del retoque. La crítica y sus correcciones se quedan en esos
  // mundos; lo que el crítico vea en otro vuelve en `fuera_de_alcance` sin aplicar (un retoque de caribe y regreso corrigió
  // también rio-hondo). Sin solo_mundos, el retoque es del video entero, como siempre.
  const ALCANCE = (Array.isArray(A.solo_mundos) ? A.solo_mundos : []).map((m) => String((m && m.id) || m || '').trim()).filter(Boolean)
  const dentro = (mundo) => !ALCANCE.length || !mundo || ALCANCE.includes(mundo)
  const ALCANCE_TXT = ALCANCE.length ? `ALCANCE DEL RETOQUE: SOLO los mundos ${ALCANCE.join(', ')} y las escenas que pasan en ellos; los demás mundos NO se tocan. ` : ''
  const cercaR = (Array.isArray(A.mundos) ? A.mundos : []).filter((m) => m && m.id && m.escala !== 'pais')
  if (cercaR.length && !A.sin_referencia && !A.fixture) {
    phase('Referencia visual')
    const RV = await referenciar(cercaR, `Lee ${trabajo}/guion.json (ese mundo y las escenas que pasan en él) y estas notas del usuario: «${notas}»`)
    REFERENCIA_TXT = RV.txt
    REFERENCIA_POR = RV.por
    log(`Referencia visual: ${RV.refs.length}/${cercaR.length} mundos`)
  }
  // m498: aplicar mejoras antes de grabar pasaba por este retoque, que exigía `tiempos` con la voz real y fallaba sin audio
  const TIEMPOS_R = `LUEGO, solo si ya hay voz grabada (existe ${trabajo}/audio/palabras_1.json), python3 scripts/video3d.py tiempos ${trabajo} (la voz real: tiene que quedar en 0); si todavía no hay audio NO corras tiempos: basta guion --check`
  phase('Guion')
  // Con TANDA_DESDE o más mundos de cerca, el director trabaja por TANDAS de TANDA_MUNDOS (una pasada tras otra, cada una
  // con sus mundos y solo la referencia de esos mundos): el contexto de cada pasada queda acotado.
  const tandasR = cercaR.length >= TANDA_DESDE ? cercaR.map((_, i) => i).filter((i) => i % TANDA_MUNDOS === 0).map((i) => cercaR.slice(i, i + TANDA_MUNDOS)) : [null]
  const referenciaDe = (tanda) => tanda ? tanda.map((m) => REFERENCIA_POR[m.id]).filter(Boolean).join(' ‖ ') : REFERENCIA_TXT
  const directivaRetoque = (extra, tanda, n) => DIRECTOR +
    `MODO RETOQUE VISUAL. LA VOZ NO SE TOCA (si ya está grabada, no se regraba): no cambies ni una palabra de ningún \`texto\`, ni el número de escenas, ni n, tipo, acto, secuencia, el titular y la voz del gancho ni el \`final\` del cierre. Cambia SOLO lo visual (mundos con su ficha \`escena\`, su hora y su estilo; el mundo de cada escena y sus \`cambios\`; cámaras, eventos, marcas, anotaciones). ${ALCANCE_TXT}NOTAS DEL USUARIO: «${notas}». ` +
    `Itera con python3 scripts/video3d.py guion ${trabajo} --check hasta 0, ${TIEMPOS_R}; después python3 scripts/video3d.py storyboard ${trabajo} y python3 scripts/maqueta3d.py escena ${trabajo}/maqueta.json --hoja --salida ${trabajo}/escenas; mira la hoja de cada mundo. ` +
    (tanda ? `EN ESTA PASADA (${n + 1} de ${tandasR.length}) trabaja SOLO estos mundos y las escenas que pasan en ellos: ${tanda.map((m) => m.id).join(', ')}. Los demás mundos y sus escenas NO se tocan (los hace otra pasada); las hojas, solo las de tus mundos. ` : '') +
    (referenciaDe(tanda) ? `REFERENCIA VISUAL (usa sus ids en escena.sostiene; lo que no esté ahí es \`generico\` o va a no_afirmar; suma sus verificacion_visual_<mundo>.json con video3d.py datos si traen cifras): ${referenciaDe(tanda)} ` : '') +
    `Lo que el catálogo no tenga, en briefs (≤ ${BRIEFS_POR_MUNDO} por mundo, con su \`mundo\`; ESCENARIOS completos antes que objetos sueltos). ` + (extra || '') +
    'Retorno: {archivo, gate, fallas[], escenas, estimado_s, tipos_usados[], storyboard, briefs[], aplicadas[]}.'
  let GR = null
  const briefsT = [], aplicadasT = []
  for (const [n, tanda] of tandasR.entries()) {
    GR = await conReparacion(tanda ? `Retoque visual (${tanda.map((m) => m.id).join(', ')})` : 'Retoque visual', (fallos) => agentRol(directivaRetoque(fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : '', tanda, n),
      { agentType: 'video3d-director', schema: S.guion, phase: 'Guion', label: tanda ? `retoque-visual-${n + 1}` : 'retoque-visual' }),
      (r) => r.gate !== 'ok' ? fallasDe(r, 'video3d.py guion --check y tiempos') : [...archivoEs(r, 'guion.json'), ...(!r.storyboard ? ['devuelve la ruta de la hoja del storyboard'] : [])], 2)
    briefsT.push(...(GR.briefs || [])); aplicadasT.push(...(GR.aplicadas || []))
  }
  GR = { ...GR, briefs: briefsT, aplicadas: [...new Set(aplicadasT)] }
  if (tandasR.length > 1) log(`Retoque visual: ${tandasR.length} pasadas del director (${cercaR.length} mundos de cerca, de ${TANDA_MUNDOS} en ${TANDA_MUNDOS})`)
  if (GR.briefs.length) {
    const hechosR = await construir(GR.briefs, 'retoque visual', REFERENCIA_TXT)
    const usables = resumenConstruidos(hechosR)
    if (usables) GR = await conReparacion('Retoque visual (con lo construido)', (fallos) => agentRol(directivaRetoque(`El constructor registró: ${usables}: úsalo. ${fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : ''}`),
      { agentType: 'video3d-director', schema: S.guion, phase: 'Guion', label: 'retoque-construido' }),
      (r) => r.gate !== 'ok' ? fallasDe(r, 'video3d.py guion --check y tiempos') : archivoEs(r, 'guion.json'), 1)
  }
  phase('Crítica')
  const CR = await agentRol(
    `MODO 3D (${guia('video-critico', '3d')}), ACOTADO A LO VISUAL de un retoque: TRABAJO = ${trabajo}. La voz y el texto no se juzgan. Lee ${trabajo}/guion.json, ${trabajo}/direccion.json y UNA hoja por mundo en ${trabajo}/escenas/<tramo>/hoja_9x16.jpg (python3 scripts/maqueta3d.py escena ${trabajo}/maqueta.json imprime la medida de cada tramo). ` +
      `NOTAS DEL USUARIO que el retoque debía cumplir: «${notas}». Puntúa cada mundo de cerca en \`escenas[]\` (detalle, vida, realismo, claridad; 1–5, con que_falta) y escribe las faltas (3C2, 3C5, 3C9–3C11) con su arreglo y, en cada una, \`mundo\` (el id del mundo de esa escena). ` +
      (ALCANCE.length ? `${ALCANCE_TXT}Mira y puntúa esos mundos; si ves algo en otro, anótalo con su \`mundo\` y gravedad mejora: no se va a corregir en este retoque. ` : '') +
      `Escribe ${trabajo}/critica.json.`,
    { agentType: 'video-critico', schema: S.critica, phase: 'Crítica', label: 'critica-retoque' })
  const flojasR = (CR.escenas || []).filter((e) => dentro(e.mundo) && PUNTAJES_ESCENA.some((k) => e[k] < PUNTAJE_ESCENA_MIN))
  const faltasIn = CR.faltas.filter((x) => dentro(x.mundo)), fueraR = CR.faltas.filter((x) => !dentro(x.mundo))
  if (fueraR.length) avisar(`Retoque: ${fueraR.length} falta(s) del crítico en mundos fuera del alcance (${[...new Set(fueraR.map((x) => x.mundo))].join(', ')}): no se aplican (m544).`)
  // Lo que el crítico vio se corrige aquí mismo, en UNA pasada del director y sin otra crítica (antes las mejoras volvían
  // en el reporte y la sesión las aplicaba a mano). args.correcciones: lo que la sesión o el usuario vieron en las hojas.
  const correcciones = String(A.correcciones || '').trim()
  let aplicadasR = [], sinAplicarR = []
  if (faltasIn.length || flojasR.length || correcciones) {
    const antes = GR
    GR = await conReparacion('Correcciones del retoque', (fallos) => agentRol(DIRECTOR +
      `MODO CORRECCIÓN DE UN RETOQUE VISUAL. LA VOZ YA ESTÁ GRABADA: no cambies ningún texto, ni n, tipo, acto, secuencia, el gancho ni el final. ` +
      `Aplica las faltas del crítico: las que traen probado true, TAL CUAL; las demás, resuélvelas tú con el catálogo (cámara, parámetros de una pieza, un actor, un evento, la hora) y pruébalas con el gate. ` +
      `Si una rompe un gate, déjala fuera y dilo en fallas[] con el prefijo «SIN APLICAR:»; si una pide algo que el catálogo no tiene, pídelo en briefs[] (≤ ${BRIEFS_CORRECCION}, ESCENARIOS completos, con su mundo); si pide cambiar CÓMO SE VE una pieza que ya existe (su módulo, no sus parámetros: un techo, un material, una pose, un lugar que publica), también va en briefs[] con tipo_sugerido = ese tipo y modificar: true (m499). Aplica todo lo demás. ${ALCANCE_TXT}FALTAS: ${JSON.stringify(faltasIn)}. ` +
      (flojasR.length ? `MUNDOS CON UN PUNTAJE BAJO (sube lo que les falta): ${JSON.stringify(flojasR)}. ` : '') +
      (correcciones ? `ADEMÁS, lo que se vio en las hojas: «${correcciones}». ` : '') +
      `Deja python3 scripts/video3d.py guion ${trabajo} --check en 0, ${TIEMPOS_R}, y python3 scripts/video3d.py storyboard ${trabajo} (rehace también las hojas de escenas); mira la hoja de cada mundo que cambiaste y corrige lo que siga mal. ` +
      'Retorno: {archivo, gate, fallas[] (solo las «SIN APLICAR: …» si el gate quedó en 0), escenas, estimado_s, tipos_usados[], storyboard, briefs[], aplicadas[] (escenas cambiadas)}.' +
      (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
    { agentType: 'video3d-director', schema: S.guion, phase: 'Crítica', label: 'correcciones-retoque' }),
    (r) => r.gate !== 'ok' ? fallasDe(r, 'video3d.py guion --check y tiempos') : archivoEs(r, 'guion.json'), 1)
      .catch((e) => { avisar(`AVISO: las correcciones del retoque no se pudieron aplicar (${String(e.message).split('\n')[0]}): quedan en el reporte.`); return antes })
    aplicadasR = GR === antes ? [] : (GR.aplicadas || [])
    sinAplicarR = GR === antes ? [] : (GR.fallas || []).filter((x) => /^SIN APLICAR/i.test(x))
    // lo que la corrección pide y el catálogo no tiene: el constructor lo hace y el director lo pone (una pasada más)
    const briefsC = GR === antes ? [] : (GR.briefs || []).slice(0, BRIEFS_CORRECCION)
    if (briefsC.length) {
      const hechosC = await construir(briefsC, 'corrección de un retoque visual', REFERENCIA_TXT)
      const usablesC = resumenConstruidos(hechosC)
      sinAplicarR.push(...hechosC.filter((r) => !(r.check === 'ok' && (r.registrado || r.reutilizado))).map((r) => `SIN APLICAR: el constructor no entregó el brief ${r.brief}`))
      if (usablesC) {
        phase('Crítica')
        const previo = GR
        GR = await conReparacion('Correcciones del retoque (con lo construido)', (fallos) => agentRol(DIRECTOR +
          `MODO CORRECCIÓN DE UN RETOQUE VISUAL. LA VOZ YA ESTÁ GRABADA: no cambies ningún texto, ni n, tipo, acto, secuencia, el gancho ni el final. ` +
          `El constructor registró lo que pediste: ${usablesC}. Ponlo donde lo pediste (briefs: ${JSON.stringify(briefsC)}) y no toques nada más. ` +
          `Deja python3 scripts/video3d.py guion ${trabajo} --check en 0, ${TIEMPOS_R}, y python3 scripts/video3d.py storyboard ${trabajo}; mira la hoja de ese mundo y corrige lo que siga mal. ` +
          'Retorno: {archivo, gate, fallas[], escenas, estimado_s, tipos_usados[], storyboard, briefs[] (vacío), aplicadas[] (escenas cambiadas)}.' +
          (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
        { agentType: 'video3d-director', schema: S.guion, phase: 'Crítica', label: 'correcciones-construido' }),
        (r) => r.gate !== 'ok' ? fallasDe(r, 'video3d.py guion --check y tiempos') : archivoEs(r, 'guion.json'), 1)
          .catch((e) => { avisar(`AVISO: lo construido en la corrección no se pudo poner (${String(e.message).split('\n')[0]}): queda en el catálogo.`); return previo })
        aplicadasR = [...new Set([...aplicadasR, ...(GR.aplicadas || [])])]
        // lo que quedó «sin aplicar» a la espera del constructor ya está puesto: manda lo que diga esta última pasada
        if (GR !== previo) sinAplicarR = [...(GR.fallas || []).filter((x) => /^SIN APLICAR/i.test(x)), ...sinAplicarR.filter((x) => /el constructor no entregó/.test(x))]
      }
    }
  }
  // SEGUNDA LECTURA (corta): si la corrección cambió algo, el crítico vuelve a mirar SOLO los mundos que cambiaron o que
  // estaban flojos; sus puntajes y sus faltas reemplazan a los de antes (el retorno ya no trae la nota de lo ya corregido).
  let escenasR = CR.escenas || [], faltasR = faltasIn, segunda = false
  if (aplicadasR.length) {
    const CR2 = await agentRol(
      `MODO 3D (${guia('video-critico', '3d')}), SEGUNDA LECTURA CORTA de un retoque visual ya corregido: TRABAJO = ${trabajo}. La voz y el texto no se juzgan. ` +
        `Tu primera lectura está en ${trabajo}/critica.json (no la reescribas). El director corrigió estas escenas: ${JSON.stringify(aplicadasR)}${flojasR.length ? `; los mundos con un puntaje bajo eran: ${flojasR.map((e) => e.mundo).join(', ')}` : ''}. ` +
        `Mira SOLO la hoja de los mundos de esas escenas y de esos mundos flojos (${trabajo}/escenas/<tramo>/hoja_9x16.jpg; python3 scripts/maqueta3d.py escena ${trabajo}/maqueta.json imprime la medida de cada tramo). ` +
        'Puntúa de nuevo SOLO esos mundos en escenas[] (detalle, vida, realismo, claridad; 1–5, con que_falta) y deja en faltas[] SOLO lo que sigue mal en ellos tras la corrección (lo ya corregido no se repite; no propongas rehacer lo que no viste). ' +
        `Escribe ${trabajo}/critica_2.json.`,
      { agentType: 'video-critico', schema: S.critica, phase: 'Crítica', label: 'critica-retoque-2' })
      .catch((e) => { avisar(`AVISO: la segunda lectura del crítico no terminó (${String(e.message).split('\n')[0]}): los puntajes son los de antes de corregir.`); return null })
    if (CR2) {
      const vistos = new Set((CR2.escenas || []).map((e) => e.mundo))
      escenasR = [...escenasR.filter((e) => !vistos.has(e.mundo)), ...(CR2.escenas || [])]
      faltasR = (CR2.faltas || []).filter((x) => dentro(x.mundo))
      segunda = true
    }
  }
  const flojasFin = escenasR.filter((e) => PUNTAJES_ESCENA.some((k) => e[k] < PUNTAJE_ESCENA_MIN))
  return { trabajo, tema, veredicto: flojasFin.length || faltasR.some((x) => x.gravedad === 'bloquea') ? 'corregir' : 'retoque_listo', etapa: 'retoque_visual',
    escenas: escenasR, segunda_lectura: segunda, faltas_pendientes: faltasR.filter((x) => x.gravedad === 'bloquea'), mejoras: faltasR.filter((x) => x.gravedad === 'mejora'),
    corregidas: aplicadasR, sin_aplicar: sinAplicarR, fuera_de_alcance: fueraR,
    storyboard: GR.storyboard, tipos_usados: GR.tipos_usados, avisos: AVISOS_WF }
}

// ── 1. Dirección ─────────────────────────────────────────────────────────────
// (la directiva no depende de args.estilo ni de args.gancho: al reanudar con resumeFromRunId esta llamada sale de la caché)
phase('Dirección')
const validarDireccion = (r) => [
  ...archivoEs(r, 'direccion.json'),
  ...(r.criterio === 'ninguno' ? [] : (!r.frases.length ? ['frases: una entrada por oración del borrador (frase, verbo del catálogo, que_se_ve)'] : [])),
  ...(r.briefs.length > BRIEFS_MAX ? [`${r.briefs.length} briefs; van ≤ ${BRIEFS_MAX} (≤ ${BRIEFS_POR_MUNDO} por mundo; cuenta lo demás con lo que hay en el catálogo)`] : []),
  ...(r.criterio !== 'ninguno' && !(r.mundos || []).length ? ['mundos: al menos uno, cada uno con su id y su escala'] : []),
  ...(r.estilo.confianza === 'baja' && (r.estilo.candidatos || []).length < 2 ? ['estilo con confianza baja: candidatos (2–3) y el mismo cuadro en cada uno (estilos/<id>/)'] : []),
]
const DIR = await conReparacion('Dirección', (fallos) => agentRol(DIRECTOR +
  `MODO DIRECCIÓN: escribe ${trabajo}/direccion.json (idea_visual, criterio lugar|mecanismo, mundos {id: mundo} — TANTOS COMO LA HISTORIA NECESITE, cada uno con su escala (el lugar en pais o ciudad; la escena humana o el mecanismo en esquema), y se puede volver a uno —, con su FICHA DE ESCENA («escena»: que_pasa, quien, con_que, se_mueve, sostiene[]; C3D14), su «hora» con «hora_razon» si no es de día (C3D19) y su «estilo» si no es el global —, estilo {id, razon, confianza, candidatos} (el global; cada mundo puede llevar el suyo), protagonista, borrador de la narración, frases[] con el mundo y el verbo visual del catálogo por oración, dudas_visuales por mundo (lo que quieres dibujar y hay que verificar: cómo se ve, qué pasa, con qué), briefs[] (≤ ${BRIEFS_POR_MUNDO} por mundo, ≤ ${BRIEFS_MAX}; cada uno con su «mundo»; ESCENARIOS completos antes que objetos sueltos), no_afirmar). ` +
    `EL ESTILO SE DECIDE POR MUNDO con lo que cada estilo dibuja (digesto: «Estilos» y «Qué estilo puede ir en cada mundo»): para cada mundo, el estilo que mejor cuenta SU idea, y en estilo.razon por qué no el segundo mejor; \`dia\` no es obligatorio en las escenas de cerca y un mundo \`pais\` puede ir en un estilo de Blender si solo usa lo que Blender dibuja. Al terminar corre python3 scripts/video3d.py estilo ${trabajo} --check: si falla (el estilo global domina los últimos videos), pon confianza "baja", candidatos y el mismo cuadro en cada uno. ` +
    'Si ni el lugar ni el mecanismo se entienden mejor viéndolos moverse, criterio "ninguno" y en nota el flujo que le toca. ' +
    'Retorno: {archivo, idea_visual, criterio, mundos[]{id, escala, para}, estilo, protagonista, frases[], briefs[], nota}.' +
    (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
  { agentType: 'video3d-director', schema: S.direccion, phase: 'Dirección', label: 'direccion' }), validarDireccion, 2)
log(`Dirección: «${DIR.idea_visual}» · ${DIR.criterio} · mundos ${DIR.mundos.map((m) => `${m.id} (${m.escala})`).join(' → ')} · estilo ${DIR.estilo.id} (${DIR.estilo.confianza}) · ${DIR.frases.length} frases · ${DIR.briefs.length} brief(s)`)
if (DIR.criterio === 'ninguno') {
  return { trabajo, tema, veredicto: 'no_es_3d', etapa: 'direccion', nota: DIR.nota || '', avisos: AVISOS_WF }
}

// ── 1b. Referencia visual: cómo es cada lugar de cerca en la realidad (lo que se dibuja también se afirma) ───────────
// Un verificador por mundo de cerca (≤ VERIFICADORES_MAX a la vez), con la misma plantilla; en fixture no hay web: se salta.
let REFERENCIA_TXT = ''
const REFERENCIAS = []
if (!A.fixture && !A.sin_referencia) {
  phase('Referencia visual')
  const cerca = (DIR.mundos || []).filter((m) => m.escala && m.escala !== 'pais')
  const RV = await referenciar(cerca, `Lee ${trabajo}/direccion.json (la ficha «escena» de ese mundo, sus dudas_visuales y no_afirmar)`)
  REFERENCIAS.push(...RV.refs); REFERENCIA_TXT = RV.txt
  log(`Referencia visual: ${REFERENCIAS.length}/${cerca.length} mundos · ${REFERENCIAS.reduce((n, r) => n + r.se_puede_dibujar.length, 0)} cosas con respaldo`)
}

// ── 2. Constructor (lo que el catálogo no tiene) ─────────────────────────────
const H1 = await construir(DIR.briefs, 'dirección', REFERENCIA_TXT)

// ── Estilo dudoso: el usuario elige (la sesión muestra los cuadros y reanuda con args.estilo) ─────────────────────
// m349: args.estilo es un id (un estilo para todo el video) o {mundo: estilo} (uno por mundo, p. ej. la propuesta_por_mundo
// que devolvió elegir_estilo): el director lo copia tal cual a mundos.<id>.estilo y el global es el del primer mundo
const ESTILO_POR_MUNDO = A.estilo && typeof A.estilo === 'object' && !Array.isArray(A.estilo) ? A.estilo : null
if (ESTILO_POR_MUNDO) {
  const ids = (DIR.mundos || []).map((m) => m.id)
  const ajenos = Object.keys(ESTILO_POR_MUNDO).filter((k) => !ids.includes(k))
  if (ajenos.length) fail(`args.estilo por mundo: ${ajenos.join(', ')} no son mundos de direccion.json (${ids.join(', ')}).`)
}
const estilo = ESTILO_POR_MUNDO ? (ESTILO_POR_MUNDO[(DIR.mundos[0] || {}).id] || Object.values(ESTILO_POR_MUNDO)[0]) : (A.estilo || DIR.estilo.id)
const ESTILO_QUIEN = A.estilo ? 'El estilo lo ELIGIÓ EL USUARIO: anota estilo.elegido_por_usuario: true (y confianza "alta"). ' : (!ELIGE_USUARIO ? 'Corrida automática: si el estilo tenía confianza baja o domina los últimos videos, anota estilo.comparado_auto: true. ' : '')
const ESTILO_MUNDOS = ESTILO_POR_MUNDO ? `ESTILO POR MUNDO (lo eligió el usuario: cópialo TAL CUAL a mundos.<id>.estilo; no lo unifiques): ${JSON.stringify(ESTILO_POR_MUNDO)}. ` : ''
if (ELIGE_USUARIO && !A.estilo && DIR.estilo.confianza === 'baja') {
  // m538: los cuadros de estilos/ se dibujaron en Dirección, antes de que el constructor hiciera las piezas del brief (el
  // sustituto salió como una ciudad de edificios y no servía para comparar): con lo ya construido, se rehacen
  let cuadrosEstilo = DIR.estilo.cuadros || []
  if (resumenConstruidos(H1)) {
    const CE = await agentRol(DIRECTOR +
      `PRUEBAS DE ESTILO (no cambies direccion.json salvo estilo.cuadros): el constructor ya registró lo que pediste: ${resumenConstruidos(H1)}. Rehaz ${trabajo}/estilos/<id>/maqueta.json de CADA candidato (${(DIR.estilo.candidatos || []).join(', ')}) con esas piezas en vez del sustituto que usaste (el mismo mundo y la misma cámara en todos; solo cambia el estilo) y dibuja su cuadro: python3 scripts/maqueta3d.py cuadro <ruta> --t 0.5 --salida ${trabajo}/estilos/<id>. Mira los cuadros UNA vez: tienen que servir para comparar. ` +
      'Retorno: {cuadros[] (la ruta del cuadro de cada candidato), nota}.',
      { agentType: 'video3d-director', schema: S.cuadros, phase: 'Dirección', label: 'estilos-con-piezas' })
      .catch((e) => { avisar(`AVISO: las pruebas de estilo no se rehicieron con las piezas construidas (${String(e.message).split('\n')[0]}): los cuadros son los del sustituto.`); return null })
    if (CE && CE.cuadros.length) cuadrosEstilo = CE.cuadros
  }
  avisar(`Estilo: confianza baja entre ${(DIR.estilo.candidatos || []).join(', ')} → el usuario elige (cuadros en ${trabajo}/estilos/)`)
  return { trabajo, veredicto: 'elegir_estilo', etapa: 'estilo', candidatos: DIR.estilo.candidatos, recomendado: DIR.estilo.id, razon: DIR.estilo.razon,
    propuesta_por_mundo: DIR.estilo.propuesta_por_mundo || null,
    nota: 'Reanuda con resumeFromRunId y args.estilo = el id elegido, o {mundo: estilo} (p. ej. propuesta_por_mundo tal cual) si va uno por mundo.',
    cuadros: cuadrosEstilo, construidos, avisos: AVISOS_WF }
}

// ── 3. Ganchos (los escribe el director: ganchos.json necesita su estilo, su mundo y eventos del catálogo) ──────
phase('Ganchos')
const invocarGanchos = (fallos, faltasSel) => agentRol(DIRECTOR +
  `MODO GANCHOS: escribe ${trabajo}/ganchos.json con el estilo «${estilo}» y lo de direccion.json. ${ESTILO_QUIEN}${ESTILO_MUNDOS}` +
  `${CANDIDATOS} candidatos de familias 3D distintas (evento en el segundo cero, voz ≤ ${GANCHO_VOZ_S} s con verbo, titular que se entiende sin sonido). ` +
    (H1.length ? `Tipos nuevos o confirmados por el constructor: ${resumenConstruidos(H1) || 'ninguno usable'}. ` : '') +
    `Corre python3 scripts/video3d.py ganchos ${trabajo} --check --cuadros hasta 0 fallas y mira UNA vez las hojas. ` +
    (faltasSel ? `EL CRÍTICO NO APROBÓ NINGUNO; rehaz los señalados: ${faltasSel.map((f) => `[${f.candidato} · ${f.regla}] ${f.problema} → ${f.arreglo}`).join(' · ')}. ` : '') +
    'Retorno: {archivo, gate, fallas[], candidatos[]{id, familia, titular, voz, evento}, hojas[]}.' +
    (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
  { agentType: 'video3d-director', schema: S.ganchos, phase: 'Ganchos', label: faltasSel ? 'ganchos-rehacer' : 'ganchos' })
const validarGanchos = (r) => r.gate !== 'ok' ? fallasDe(r, 'video3d.py ganchos --check') : [
  ...archivoEs(r, 'ganchos.json'),
  ...(r.candidatos.length !== CANDIDATOS ? [`${r.candidatos.length} candidatos; van ${CANDIDATOS} (el usuario elige)`] : []),
  ...(new Set(r.candidatos.map((c) => c.familia)).size < r.candidatos.length - 1 ? ['los candidatos son de familias distintas'] : []),
]
let K = await conReparacion('Ganchos', (f) => invocarGanchos(f, null), validarGanchos, 2)
log(`Ganchos: ${K.candidatos.map((c) => `${c.id} ${c.familia} «${c.titular}»`).join(' · ')}`)

// ── 4. Selección ─────────────────────────────────────────────────────────────
phase('Selección')
const seleccionar = (vuelta) => conReparacion('Selección', (fallos) => agentRol(
  `MODO SELECCIÓN DE UN GANCHO 3D (${guia('video-critico', 'seleccion', '3d')}: de 3d.md, «Selección del gancho 3D»). TRABAJO = ${trabajo} · vuelta ${vuelta}.${ANGULO} ` +
    `Lee ${trabajo}/ganchos.json (la escena 1 de cada candidato), mira UNA vez la hoja de cada uno en ${trabajo}/ganchos/<id>/ y el digesto (python3 scripts/video3d.py digesto ${trabajo}: rotación y rendimiento real). ` +
    `Primero en silencio (el cuadro cero y el titular), luego con la voz; puntúa silencio, tension, alineacion, honestidad y novedad; ganador (ninguno ≤ 2) y segundo de otra familia, o ganador null con faltas. Escribe ${trabajo}/seleccion.json.` +
    (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
  { agentType: 'video-critico', schema: S.seleccion, phase: 'Selección', label: `seleccion-${vuelta}` }),
(r) => {
  const ids = K.candidatos.map((c) => c.id)
  return [...(r.ganador !== null && !ids.includes(r.ganador) ? [`ganador «${r.ganador}» no es un candidato`] : []),
    ...(r.ganador !== null && r.segundo !== null && (r.segundo === r.ganador || !ids.includes(r.segundo)) ? ['segundo debe ser otro candidato'] : []),
    ...(r.ganador === null && !r.faltas.length ? ['sin ganador: escribe las faltas con su arreglo'] : [])]
}, 1)
let SEL = await seleccionar(1)
if (SEL.ganador === null) {
  K = await conReparacion('Ganchos (rehacer)', (f, i) => invocarGanchos(f, i === 0 ? SEL.faltas : null), validarGanchos, 1)
  SEL = await seleccionar(2)
}
if (SEL.ganador === null) return { trabajo, tema, veredicto: 'corregir', etapa: 'seleccion', faltas_pendientes: SEL.faltas, ganchos: K.candidatos, avisos: AVISOS_WF }
if (ELIGE_USUARIO && !A.gancho) {
  avisar(`Ganchos: el usuario elige entre ${K.candidatos.length} (recomendado ${SEL.ganador}, segundo ${SEL.segundo || '—'}); hojas en ${trabajo}/ganchos/<id>/`)
  return { trabajo, veredicto: 'elegir_gancho', etapa: 'gancho', estilo, candidatos: K.candidatos, recomendado: SEL.ganador, segundo: SEL.segundo, por_que: SEL.por_que, construidos, avisos: AVISOS_WF }
}
const gancho = A.gancho || SEL.ganador
if (!K.candidatos.some((c) => c.id === gancho)) fail(`args.gancho «${gancho}» no es un candidato de ganchos.json (${K.candidatos.map((c) => c.id).join(', ')}).`)
const elegidoPor = A.gancho ? 'usuario' : 'critico'

// ── 5. Guion (+ storyboard; los briefs nuevos van al constructor UNA vez) ───────────────────────────────────────
phase('Guion')
// m301: un guion que solo falla porque falta una cifra en base/datos.json no se repara (el director no escribe en
// base/): el Workflow se detiene con `faltan_datos`, la sesión suma lo verificado (video3d.py datos --sumar) y reanuda
// con args.datos (lo que sumó), que cambia la directiva y no deja que la caché repita el rechazo.
let FALTAN = null
// m369: en la fase Guion, un guion que solo falla por gates M3D y trae briefs (lo que lo arregla es una pieza nueva, no el
// director) no gasta reparaciones: pasa al constructor y, si aun así sigue fallando, el Workflow devuelve `construir`
let ACEPTA_M3D = false, M3D_PIEZAS = null
const soloM3D = (r) => ACEPTA_M3D && r.gate !== 'ok' && (r.fallas || []).length > 0 && r.fallas.every((x) => /\bM3D\d+/.test(x)) && (r.briefs || []).length > 0
const validarGuion = (r) => ((r.faltan_datos || []).length && r.gate !== 'ok') ? (FALTAN = r, []) : soloM3D(r) ? (M3D_PIEZAS = r, []) : r.gate !== 'ok' ? fallasDe(r, 'video3d.py guion --check') : [
  ...archivoEs(r, 'guion.json'),
  ...(r.escenas < ESCENAS_MIN || r.escenas > ESCENAS_TOPE ? [`${r.escenas} escenas; van ${ESCENAS_MIN}–${ESCENAS_TOPE} (≈ una cada 7 s del objetivo)`] : []),
  ...(r.estimado_s > DURACION_MAX_S * 1.2 ? [`estimado ${r.estimado_s} s: el tope es ${DURACION_MAX_S} s`] : []),
  ...(!r.storyboard ? ['corre python3 scripts/video3d.py storyboard y devuelve la ruta de la hoja'] : []),
]
const directivaGuion = (extra) => DIRECTOR +
  (A.datos ? `DATOS SUMADOS POR LA SESIÓN desde la pasada anterior (base/datos.json): ${A.datos}. Si guion.json ya existe y ahora pasa guion --check, no lo reescribas: corre storyboard y las hojas. ` : '') +
  // m369: lo que la sesión midió fuera del Workflow (un gate M3D tras construir, una hoja) llega también al MODO GUION
  (A.pistas ? `PISTAS DE LA SESIÓN (lo que se midió fuera; aplícalo): «${String(A.pistas).trim()}». ` : '') +
  `MODO GUION: el gancho es «${gancho}» (python3 scripts/video3d.py ganchos ${trabajo} --usar ${gancho} --por ${elegidoPor}); estilo «${estilo}». ${ESTILO_QUIEN}${ESTILO_MUNDOS}` +
  `Escribe PRIMERO la narración de corrido (guion.narracion), actualiza direccion.json → frases con ella y DESPUÉS repártela sin cambiar una palabra en las escenas que necesite (≥ ${ESCENAS_MIN}; ≈ una cada 7 s) con camara, eventos, marcas y cifras con anclas dice, el cierre y el caption. Cada mundo de cerca con su ficha \`escena\` (C3D14–C3D18) y su hora (C3D19). ` +
  (REFERENCIA_TXT ? `REFERENCIA VISUAL (usa sus ids en escena.sostiene; lo que no esté ahí es \`generico\` o va a no_afirmar): ${REFERENCIA_TXT} ` : '') +
  `Corre python3 scripts/video3d.py guion ${trabajo} --check hasta 0 fallas (C3D1–C3D19, M3D1–M3D21: cada escena de cerca llena, variada y viva), luego python3 scripts/video3d.py storyboard ${trabajo}, python3 scripts/maqueta3d.py escena ${trabajo}/maqueta.json --hoja --salida ${trabajo}/escenas, y mira la hoja del storyboard y UNA hoja por mundo. ` +
  (construidos.length ? `Tipos del constructor: ${resumenConstruidos(construidos) || 'ninguno usable'}. ` : '') +
  `Si aparece algo que el catálogo no tiene, cuéntalo con lo que hay y devuélvelo en briefs (≤ ${BRIEFS_POR_MUNDO} por mundo, con su \`mundo\`). ` +
  'Si guion --check falla SOLO porque a un número de la voz o de la pantalla (V2, C3D5; también un año) le falta su cifra en base/datos.json, no lo esquives ni reescribas: tú no escribes en base/. Devuelve gate falla, `faltan_datos` (cada número con su escena: «1541 · escena 2») y, si preparaste un archivo {cifras: […]} con su url y cita literal para que la sesión lo sume, `archivo_datos`. ' + (extra || '') +
  'Retorno: {archivo, gate, fallas[], escenas, estimado_s, tipos_usados[] (los tipos del catálogo que usa), storyboard (ruta de la hoja), briefs[], aplicadas[], faltan_datos?[], archivo_datos?}.'
const faltanDatos = (r) => ({ trabajo, tema, veredicto: 'faltan_datos', etapa: 'guion', gancho, estilo, faltan: r.faltan_datos, archivo_datos: r.archivo_datos || null,
  nota: `Revisa y suma lo verificado: python3 scripts/video3d.py datos ${trabajo} --sumar <verificacion_*.json${r.archivo_datos ? ' o ' + r.archivo_datos : ''}> (suma también el año de cada hecho fechado); luego reanuda con resumeFromRunId y args.datos = lo que sumaste.`,
  avisos: AVISOS_WF })
ACEPTA_M3D = true
let G = await conReparacion('Guion', (fallos) => agentRol(directivaGuion(fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : ''),
  { agentType: 'video3d-director', schema: S.guion, phase: 'Guion', label: 'guion' }), validarGuion, 2)
if (FALTAN) return faltanDatos(FALTAN)
if (G.briefs.length) {
  const H2 = await construir(G.briefs, 'guion', REFERENCIA_TXT)
  if (resumenConstruidos(H2)) {
    M3D_PIEZAS = null
    G = await conReparacion('Guion (con lo construido)', (fallos) => agentRol(directivaGuion(`El constructor registró lo que pediste: usa esos tipos en las frases de sus briefs (no pidas más). ${fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : ''}`),
      { agentType: 'video3d-director', schema: S.guion, phase: 'Guion', label: 'guion-construido' }), validarGuion, 1)
    if (FALTAN) return faltanDatos(FALTAN)
  }
}
ACEPTA_M3D = false
if (M3D_PIEZAS) {
  return { trabajo, tema, veredicto: 'construir', etapa: 'guion', gancho, estilo, fallas: M3D_PIEZAS.fallas, briefs: M3D_PIEZAS.briefs, construidos,
    nota: 'El guion solo falla por gates M3D que arregla una pieza: lanza al maqueta-constructor con estos briefs (o ajusta la pieza) y reanuda con resumeFromRunId y args.pistas = lo que se construyó o se midió.',
    avisos: AVISOS_WF }
}
log(`Guion: ${G.escenas} escenas · ≈ ${G.estimado_s} s · tipos ${G.tipos_usados.join(', ')}`)

// ── 6. Crítica en modo 3D (≤ 2 pasadas) ──────────────────────────────────────
phase('Crítica')
let critica = null
for (let vuelta = 1; vuelta <= VUELTAS_CRITICA; vuelta++) {
  critica = await conReparacion('Crítica', (fallos) => agentRol(
    `MODO 3D (${guia('video-critico', '3d')}). TRABAJO = ${trabajo} · vuelta ${vuelta}${vuelta > 1 ? ' (ACOTADA: solo bloquea lo que cambió o lo que la vuelta anterior dejó pendiente)' : ''}. ` +
      `Insumos: ${trabajo}/guion.json, ${trabajo}/locucion.json, ${trabajo}/direccion.json (frases: el verbo visual de cada oración), UNA lectura de ${G.storyboard} y UNA de la hoja de cada mundo en ${trabajo}/escenas/<tramo>/hoja_9x16.jpg (si faltan: python3 scripts/maqueta3d.py escena ${trabajo}/maqueta.json --hoja --salida ${trabajo}/escenas; ese comando también imprime la medida de cada tramo). No critiques lo que eligió el usuario (gancho, estilo, duración). ${SE ? `ES LA PARTE ${SE.parte} DE ${SE.de} DE UNA SERIE 3D: además revisa que se entienda sin haber visto otra parte, que traiga lo nuevo (≤ 2 hechos ya contados; el digesto dice qué contaron las otras)${SE.parte < SE.de ? ' y que la `invitacion` del cierre abra una pregunta de la parte siguiente sin adelantar su respuesta ni una cifra' : ' y que pague lo que las partes anteriores dejaron abierto'}; el kicker «Parte N de M», la invitación y el letrero de la Parte 1 son de la serie: no los cuentes como faltas. ` : ''}` +
      `LO QUE LA CIFRA CUBRE (3C12, m407): de cada cifra que el guion usa lee en ${trabajo}/base/datos.json (con python, solo esos ids) concepto, periodo, nota y la cita de evidencia, y coteja su alcance (población, región, periodo) con la frase que la dice y con lo dibujado: una frase que dice más que su fuente es una falta que bloquea. ` +
      `LOS AVISOS DEL GATE SON FALTAS TUYAS (m536): corre python3 scripts/video3d.py guion ${trabajo} --check y lleva a faltas[] cada AVISO C3D10 (el bucle: regla 3C6; pruébalo en tu copia con «video3d.py aplicar <copia> --sugerir bucle»), M3D18 y M3D21 (distancia de lectura, borde del mundo: 3C11), H37 y V2 (lo no verificado y un número sin respaldo: 3C5, bloquean), V5 del caption (3C12) y 3C13 (quién se ve), con su arreglo probado. ` +
      `COTEJA HECHOS, NO SOLO CIFRAS (3C5, m504): cada oración que afirma algo que pasó tiene un hecho confirmado o una_fuente en ${trabajo}/verificacion_*.json (los «hechos» de su escena o «hechos_voz»); si no, bloquea, y el arreglo quita la frase o la acota. ` +
      `REVISIÓN DE ESCENAS: por cada mundo de cerca, puntúa (1–5) detalle (¿es un lugar completo o cosas sueltas?), vida (¿se mueve gente y máquinas?), realismo (¿se parece a lo que pasa ahí? coteja con verificacion_visual_<mundo>.json) y claridad (¿se entiende qué es cada cosa a tamaño de teléfono?) en \`escenas[]\` con \`que_falta\`; un puntaje ≤ 2 es una falta que bloquea (regla 3C11) con arreglo «brief al constructor: …» o el cambio de cámara o de piezas. ` +
      `Cada arreglo, probado en una copia del TRABAJO con python3 scripts/video3d.py guion <copia> --check (probado: true/false). Escribe ${trabajo}/critica.json.` +
      (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
    { agentType: 'video-critico', schema: S.critica, phase: 'Crítica', label: `critica-${vuelta}` }),
  (r) => {
    const f = []
    const flojas = (r.escenas || []).filter((e) => PUNTAJES_ESCENA.some((k) => e[k] < PUNTAJE_ESCENA_MIN))
    const bloquea = r.faltas.some((x) => x.gravedad === 'bloquea') || PUNTAJES.some((k) => r.puntajes[k] < PUNTAJE_MIN) || flojas.length > 0
    if (flojas.length && !r.faltas.some((x) => x.gravedad === 'bloquea' && x.regla === '3C11')) f.push(`las escenas ${flojas.map((e) => e.mundo).join(', ')} tienen un puntaje < ${PUNTAJE_ESCENA_MIN}: escribe su falta 3C11 que bloquea, con el arreglo`)
    if ((r.veredicto === 'pasa') === bloquea) f.push(`veredicto ${r.veredicto} incoherente con las faltas y los puntajes`)
    for (const x of r.faltas) if (x.gravedad === 'bloquea' && x.probado === false) f.push(`la falta de la escena ${x.escena} bloquea con un arreglo que el gate rechaza: ajústalo hasta que pase o dala como mejora`)
    return f
  }, 1)
  log(`Crítica ${vuelta}: ${critica.veredicto} · ${PUNTAJES.map((k) => `${k} ${critica.puntajes[k]}`).join(' · ')}`)
  if (critica.veredicto === 'pasa' || vuelta === VUELTAS_CRITICA) break
  const bloquean = critica.faltas.filter((x) => x.gravedad === 'bloquea')
  G = await conReparacion('Corrección', (fallos) => agentRol(DIRECTOR +
    `MODO CORRECCIÓN: aplica SOLO estas faltas del crítico (los arreglos probados, tal cual), sin tocar el gancho: ${JSON.stringify(bloquean)}. ` +
    `Escenas flojas (puntaje < ${PUNTAJE_ESCENA_MIN}): ${JSON.stringify((critica.escenas || []).filter((e) => PUNTAJES_ESCENA.some((k) => e[k] < PUNTAJE_ESCENA_MIN)))}: llénalas con lo que el catálogo tiene (escenarios, gente con su pose, ambiente, cámara más cerca) y, si falta un tipo, devuélvelo en briefs con su \`mundo\`. ` +
    `Deja python3 scripts/video3d.py guion ${trabajo} --check en 0 y rehaz python3 scripts/video3d.py storyboard ${trabajo} y python3 scripts/maqueta3d.py escena ${trabajo}/maqueta.json --hoja --salida ${trabajo}/escenas. ` +
    'Retorno: {archivo, gate, fallas[], escenas, estimado_s, tipos_usados[], storyboard, briefs[], aplicadas[] (escenas cambiadas)}.' +
    (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
  { agentType: 'video3d-director', schema: S.guion, phase: 'Crítica', label: `correccion-${vuelta}` }), validarGuion, 1)
  if (G.briefs.length) {   // lo que el crítico pidió y el catálogo no tiene: el constructor lo hace y el director lo usa
    const H3 = await construir(G.briefs, `crítica ${vuelta}`, REFERENCIA_TXT)
    if (resumenConstruidos(H3)) {
      G = await conReparacion('Corrección (con lo construido)', (fallos) => agentRol(directivaGuion(`MODO CORRECCIÓN: el constructor registró lo que pediste (${resumenConstruidos(H3)}): úsalo en sus mundos, sin tocar el texto ni el gancho. ${fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : ''}`),
        { agentType: 'video3d-director', schema: S.guion, phase: 'Crítica', label: `correccion-construido-${vuelta}` }), validarGuion, 1)
    }
  }
}
if (critica.veredicto !== 'pasa') {
  // m363: con `corregir` tras la crítica, el usuario revisa las faltas; si las aprueba, la sesión reanuda con
  // resumeFromRunId y args.correcciones_aprobadas (true, o el texto de lo que aprobó y cómo): el director las aplica en
  // UNA pasada y el Workflow sigue a las mejoras probadas y a los 5 cierres (sin otra crítica)
  const pendientes = critica.faltas.filter((x) => x.gravedad === 'bloquea')
  if (!A.correcciones_aprobadas) {
    return { trabajo, tema, veredicto: 'corregir', etapa: 'critica', puntajes: critica.puntajes, faltas_pendientes: pendientes,
      gancho, estilo, construidos,
      nota: 'Si el usuario aprueba las faltas, reanuda con resumeFromRunId y args.correcciones_aprobadas: true (o el texto de lo que aprobó): el director las aplica y el Workflow sigue a los cierres.',
      avisos: AVISOS_WF }
  }
  const aprobadas = typeof A.correcciones_aprobadas === 'string' ? A.correcciones_aprobadas.trim() : ''
  G = await conReparacion('Correcciones aprobadas', (fallos) => agentRol(DIRECTOR +
    `MODO CORRECCIÓN: el usuario aprobó las faltas que el crítico dejó pendientes; aplícalas sin tocar el gancho: las que traen probado true, TAL CUAL; las demás, resuélvelas con el catálogo y pruébalas con el gate. FALTAS: ${JSON.stringify(pendientes)}. ` +
    (aprobadas ? `LO QUE DIJO EL USUARIO (manda sobre las faltas): «${aprobadas}». ` : '') +
    `Deja python3 scripts/video3d.py guion ${trabajo} --check en 0 y rehaz python3 scripts/video3d.py storyboard ${trabajo} y python3 scripts/maqueta3d.py escena ${trabajo}/maqueta.json --hoja --salida ${trabajo}/escenas. ` +
    'Retorno: {archivo, gate, fallas[], escenas, estimado_s, tipos_usados[], storyboard, briefs[] (vacío), aplicadas[] (escenas cambiadas)}.' +
    (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
  { agentType: 'video3d-director', schema: S.guion, phase: 'Crítica', label: 'correcciones-aprobadas' }), validarGuion, 1)
  if (FALTAN) return faltanDatos(FALTAN)
  avisar(`Correcciones aprobadas por el usuario: ${pendientes.length} falta(s) aplicada(s) (escenas ${(G.aplicadas || []).join(', ') || '—'}); sin otra crítica.`)
}

// ── 6b. Las mejoras PROBADAS del crítico se aplican solas (antes hacían falta a mano); una sola pasada, sin otra crítica ──
const probadas = critica.faltas.filter((x) => x.gravedad === 'mejora' && x.probado === true)
if (probadas.length) {
  const antes = G
  G = await conReparacion('Mejoras probadas', (fallos) => agentRol(DIRECTOR +
    `MODO CORRECCIÓN: el guion ya está aprobado; aplica TAL CUAL estas mejoras que el crítico probó (si una rompe un gate, déjala fuera y dilo): ${JSON.stringify(probadas)}. ` +
    `Sin tocar el gancho. Deja python3 scripts/video3d.py guion ${trabajo} --check en 0 y rehaz el storyboard y las hojas de escenas. ` +
    'Retorno: {archivo, gate, fallas[], escenas, estimado_s, tipos_usados[], storyboard, briefs[] (vacío), aplicadas[] (escenas cambiadas)}.' +
    (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
  { agentType: 'video3d-director', schema: S.guion, phase: 'Crítica', label: 'mejoras-probadas' }), validarGuion, 1)
    .catch((e) => { avisar(`AVISO: las mejoras probadas no se pudieron aplicar (${String(e.message).split('\n')[0]}): quedan en el reporte.`); return antes })
}

// ── 7. Cierres: 5 opciones para el usuario (regla de oro 11) ─────────────────
phase('Cierres')
let CIERRES = null
if (ELIGE_USUARIO) {
  CIERRES = await conReparacion('Cierres', (fallos) => agentRol(DIRECTOR +
    `MODO CIERRES: el guion está aprobado; NO cambies guion.json. Escribe ${trabajo}/cierres.json con ${CIERRES_N} cierres (c1 = el del guion tal cual; formas distintas de referencias/cierres.md) y prueba cada uno puesto en una copia con video3d.py guion --check (como dice tu guía); reescribe los que fallen. ` +
      'Retorno: {archivo, candidatos[]{id, forma, final}, elegibles[] (los que pasan), rechazadas[]{id, falla}}.' +
      (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
    { agentType: 'video3d-director', schema: S.cierres, phase: 'Cierres', label: 'cierres' }),
  (r) => [...archivoEs(r, 'cierres.json'), ...(r.candidatos.length !== CIERRES_N ? [`${r.candidatos.length} cierres; van ${CIERRES_N}`] : []),
    ...(r.elegibles.length < CIERRES_N ? [`solo ${r.elegibles.length} elegibles: reescribe ${(r.rechazadas || []).map((x) => x.id).join(', ')}`] : [])], 1)
    .catch((e) => { avisar(`AVISO: cierres incompletos (${String(e.message).split('\n')[0]}): ofrece el del guion y que el usuario dicte el suyo.`); return null })
}

// ── 8. Antes de la voz: el cierre elegido, las mejoras sin probar que el usuario aprobó y sus correcciones de texto ──
// (m469, m477, m496, m498, m505, m490) Hasta la ola I no había camino: tras elegir_cierre la sesión ponía el cierre a mano
// y lanzaba al director y al constructor sueltos, o grababa primero y corregía después con un retoque. Estos args se leen
// SOLO aquí: al reanudar con resumeFromRunId (y los demás args tal cual), todo lo anterior sale de la caché.
const sinProbar = critica.faltas.filter((x) => x.gravedad === 'mejora' && x.probado !== true)
const CIERRE_ARG = A.cierre == null ? '' : String(A.cierre).trim()
const TEXTO_ARG = String(A.correcciones_texto || '').trim()
const MEJ = A.mejoras_aprobadas
const mejorasOk = MEJ === true ? sinProbar : Array.isArray(MEJ) ? sinProbar.filter((_, i) => MEJ.map(Number).includes(i + 1)) : []
if (MEJ && MEJ !== true && !Array.isArray(MEJ)) fail('args.mejoras_aprobadas: true (todas las mejoras sin probar) o la lista de sus números (1 = la primera de `mejoras`); el texto libre va en args.correcciones_texto.')
if (CIERRE_ARG || mejorasOk.length || TEXTO_ARG) {
  phase('Antes de la voz')
  const cand = CIERRE_ARG && CIERRES ? CIERRES.candidatos.find((c) => c.id === CIERRE_ARG) : null
  if (CIERRE_ARG && /^c\d+$/.test(CIERRE_ARG) && !cand) fail(`args.cierre «${CIERRE_ARG}» no es un candidato de cierres.json (${CIERRES ? CIERRES.candidatos.map((c) => c.id).join(', ') : 'no hay cierres'}); para dictar uno, pasa su texto.`)
  const directivaVoz = (extra) => DIRECTOR +
    'MODO CORRECCIÓN ANTES DE LA VOZ: el guion está aprobado y AÚN NO HAY VOZ (se puede cambiar texto; no corras tiempos). No toques el gancho que eligió el usuario. ' +
    (cand ? `EL CIERRE QUE ELIGIÓ EL USUARIO es el candidato ${cand.id} de ${trabajo}/cierres.json: cópialo TAL CUAL a la escena de cierre (su texto y su final), con su clave de cámara de vuelta al gancho, y anota guion.cierre_elegido = {id: "${cand.id}", por: "usuario"}. ` : '') +
    (CIERRE_ARG && !cand ? `EL CIERRE QUE DICTÓ EL USUARIO va TAL CUAL como voz del cierre (su última oración es el final): «${CIERRE_ARG}»; anota guion.cierre_elegido = {id: "propio", por: "usuario"}. ` : '') +
    (mejorasOk.length ? `MEJORAS DEL CRÍTICO QUE EL USUARIO APROBÓ (no están probadas: resuélvelas con el catálogo y pruébalas con el gate; si una rompe un gate, déjala fuera y dilo en fallas[] con el prefijo «SIN APLICAR:»): ${JSON.stringify(mejorasOk)}. ` : '') +
    (TEXTO_ARG ? `CORRECCIONES DE TEXTO DEL USUARIO (mandan sobre lo demás): «${TEXTO_ARG}». Si cambian la narración, cámbiala en guion.narracion y en la escena, con sus anclas. ` : '') +
    'EL CAPTION SALE DEL GUION FINAL (m495): si cambió el cierre, una cifra o una frase, rehaz los cuatro captions: terminan con el cierre elegido (nunca con otro candidato), cada número con su cifra verificada y su alcance, y una cifra de otro año con su año o en pasado. ' +
    'Si una mejora pide cambiar CÓMO SE VE una pieza que ya existe (su módulo, no sus parámetros) o algo que el catálogo no tiene, devuélvela en briefs[] (con su mundo; `modificar: true` si es cambiar un módulo) y aplica todo lo demás. ' +
    `Deja python3 scripts/video3d.py guion ${trabajo} --check en 0 (C3D, V2–V5, H37, M3D) y rehaz python3 scripts/video3d.py storyboard ${trabajo} y python3 scripts/maqueta3d.py escena ${trabajo}/maqueta.json --hoja --salida ${trabajo}/escenas; mira la hoja de lo que cambiaste. ` + (extra || '') +
    'Retorno: {archivo, gate, fallas[] (solo las «SIN APLICAR: …» si el gate quedó en 0), escenas, estimado_s, tipos_usados[], storyboard, briefs[], aplicadas[] (escenas cambiadas), faltan_datos?[], archivo_datos?}.'
  FALTAN = null
  G = await conReparacion('Antes de la voz', (fallos) => agentRol(directivaVoz(fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : ''),
    { agentType: 'video3d-director', schema: S.guion, phase: 'Antes de la voz', label: 'antes-de-la-voz' }), validarGuion, 2)
  if (FALTAN) return faltanDatos(FALTAN)
  let sinAplicar = (G.fallas || []).filter((x) => /^SIN APLICAR/i.test(x))
  const aplicadasV = [...(G.aplicadas || [])]
  if ((G.briefs || []).length) {   // una mejora que pide una pieza: el constructor la hace UNA vez y el director la pone (m496, m499)
    const HV = await construir(G.briefs, 'antes de la voz', REFERENCIA_TXT)
    sinAplicar.push(...HV.filter((r) => !(r.check === 'ok' && (r.registrado || r.reutilizado))).map((r) => `SIN APLICAR: el constructor no entregó el brief ${r.brief}`))
    if (resumenConstruidos(HV)) {
      phase('Antes de la voz')
      const previo = G
      G = await conReparacion('Antes de la voz (con lo construido)', (fallos) => agentRol(directivaVoz(`El constructor registró lo que pediste: ${resumenConstruidos(HV)}. Ponlo donde lo pediste y no pidas más (briefs vacío). ${fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : ''}`),
        { agentType: 'video3d-director', schema: S.guion, phase: 'Antes de la voz', label: 'antes-de-la-voz-construido' }), validarGuion, 1)
        .catch((e) => { avisar(`AVISO: lo construido antes de la voz no se pudo poner (${String(e.message).split('\n')[0]}): queda en el catálogo.`); return previo })
      if (FALTAN) return faltanDatos(FALTAN)
      if (G !== previo) { aplicadasV.push(...(G.aplicadas || [])); sinAplicar = [...(G.fallas || []).filter((x) => /^SIN APLICAR/i.test(x)), ...sinAplicar.filter((x) => /el constructor no entregó/.test(x))] }
    }
  }
  log(`Antes de la voz: cierre ${cand ? cand.id : CIERRE_ARG ? 'dictado' : 'sin cambio'} · ${mejorasOk.length} mejora(s) · escenas ${[...new Set(aplicadasV)].join(', ') || '—'} · sin aplicar ${sinAplicar.length}`)
  return {
    trabajo, tema, veredicto: 'listo_para_voz', etapa: 'antes_de_la_voz', gancho, gancho_elegido_por: elegidoPor, estilo,
    cierre: cand ? cand.id : CIERRE_ARG ? 'propio' : null, mejoras_aplicadas: mejorasOk.length, corregidas: [...new Set(aplicadasV)], sin_aplicar: sinAplicar,
    mejoras_pendientes: sinProbar.filter((x) => !mejorasOk.includes(x)),
    puntajes: critica.puntajes, storyboard: G.storyboard, tipos_usados: G.tipos_usados, construidos, avisos: AVISOS_WF,
    nota: 'El guion quedó con el cierre y las mejoras, sin voz todavía: sigue con la voz (referencias/fragmentos/voz-mcp.md). Lo «sin aplicar» va al reporte.',
  }
}

return {
  trabajo, tema, veredicto: CIERRES ? 'elegir_cierre' : 'aprobado', etapa: 'cierres', gancho, gancho_elegido_por: elegidoPor, estilo,
  correcciones_aprobadas: critica.veredicto !== 'pasa',
  idea_visual: DIR.idea_visual, mundos: DIR.mundos, puntajes: critica.puntajes, escenas: critica.escenas || [],
  referencias: REFERENCIAS.map((r) => ({ mundo: r.mundo, archivo: r.archivo, con_respaldo: r.se_puede_dibujar.length })),
  mejoras: sinProbar,
  storyboard: G.storyboard, tipos_usados: G.tipos_usados,
  cierres: CIERRES ? CIERRES.candidatos.filter((c) => CIERRES.elegibles.includes(c.id)) : null,
  nota: 'Con el cierre elegido, reanuda con resumeFromRunId y args.cierre (el id c1…c5, o el texto que dicte el usuario), args.mejoras_aprobadas (true, o los números de `mejoras` que aprobó: 1 = la primera) y args.correcciones_texto (lo que quiera cambiar del texto), repitiendo los demás args tal cual (estilo, gancho, datos, pistas, correcciones_aprobadas): el director pone el cierre, aplica las mejoras y rehace el caption antes de la voz → listo_para_voz.',
  construidos, avisos: AVISOS_WF,
}
