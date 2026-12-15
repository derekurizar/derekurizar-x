export const meta = {
  name: 'express',
  description: 'Guion de /noticia-express: verifica un hecho que acaba de pasar (oficial + prensa), el director rellena la plantilla 3D de su tipo (sin constructor) y, en paralelo, otros dos directores escriben los 5 ganchos y los 5 cierres mientras el crítico lo revisa una vez y se detiene UNA sola vez para que el usuario elija gancho y cierre. Con solo_verificar (un express A MEDIDA, sin plantilla): solo la Verificación; el guion lo escribe el Workflow video3d con modo express. 0 créditos.',
  whenToUse: 'Tras `video3d.py preparar <slug> --modo express`, `express.py evento` y `express.py plantilla`. args: {trabajo, tema, plantilla, solo_verificar, gancho, cierre, auto, sin_verificar, notas, reintento, reintento_en, permitir_fallback}. A MEDIDA (no hay plantilla del tipo; `express.py evento --a-medida`): {trabajo, tema, solo_verificar: true} corre solo la Verificación y devuelve verificado (sigue el Workflow video3d con modo: "express") o no_verificado. Devuelve no_verificado (el hecho central no llega al mínimo: no hay video), sin_plantilla (el hecho no cabe en la plantilla: sigue a medida), elegir_gancho_y_cierre (la única parada: trae `reanudar`, los args de esta corrida con un marcador «<…>» en gancho y en cierre; cópialo con resumeFromRunId y llena los dos) o listo_para_voz. Si una fase se rechaza tras sus reparaciones y la causa se arregla fuera, el error trae los args con `reintento` ({etiqueta: N}; o reintento: N + reintento_en: etiqueta): fuerza SOLO esa llamada y lo anterior sale de la caché. La voz, el render y la entrega los hace la sesión.',
  phases: [
    { title: 'Verificación', detail: 'dos historia-investigador en paralelo (fuentes oficiales · prensa) con express.py digesto y express.py leer (copia fechada de cada página); un historia-verificador cruza, marca lo preliminar con su hora de corte y deja express.py evento --check (NX1–NX6) en 0. Si el hecho central no tiene 1 fuente oficial o 2 medios de grupos distintos: no_verificado' },
    { title: 'Guion', detail: 'video3d-director en MODO express: rellena la plantilla de escenario (plantilla.json) sin briefs ni constructor; guion --check (C3D1–C3D25, NX1–NX10) en 0, storyboard y hojas de escena. Luego, EN PARALELO con el crítico (m588), un director escribe los 5 ganchos sobre el mismo cuadro cero (g1 = la escena 1 del guion; ganchos --check) y otro los 5 cierres probados (cierres --probar)' },
    { title: 'Crítica', detail: 'video-critico en modo 3D · express, UNA pasada, a la vez que los ganchos y los cierres: lo dicho frente a lo verificado, lo preliminar con su corte, la atribución, lo sensible, lo dibujado y el oficio (3C14: lo que suena con sus segundos, los textos sobre su fondo, la cámara, el 4:5); lo que bloquea vuelve al director una vez' },
    { title: 'Antes de la voz', detail: 'solo al reanudar con el gancho y el cierre elegidos, si no son los que ya trae el guion: el director los pone (ganchos --usar, el cierre y los captions) y deja guion --check y el storyboard' },
  ],
}

// Guías: referencias/flujo-express.md, referencias/roles/video3d-director/express.md y referencias/roles/video-critico/3d.md
// («Modo express»). Los gates viven en scripts/express.py (NX1–NX10) y scripts/video3d.py; aquí no se repite ninguna regla
// ni se lista el vocabulario de la maqueta (los agentes leen el digesto y la plantilla).

// espejos de scripts/express.py (scripts/check_workflows.py W16)
const DURACION_MIN_S = 42, DURACION_MAX_S = 57
const TECHO_REAL_S = 60
const CANDIDATOS = 5, CIERRES_N = 5
const PUNTAJE_ESCENA_MIN = 3
const PUNTAJES = ['gancho', 'claridad', 'concordancia', 'ritmo', 'promesa', 'cierre']
const PUNTAJES_ESCENA = ['detalle', 'vida', 'realismo', 'claridad']

// ── Argumentos ───────────────────────────────────────────────────────────────
const A = typeof args === 'string' ? { trabajo: args } : (args || {})
const trabajo = String(A.trabajo || '').replace(/\/+$/, '')
// El storyboard y las hojas de escena salen de UN comando, en los dos formatos (antes la directiva mandaba además
// `maqueta3d.py escena --hoja`, que volvía a dibujar las mismas hojas)
const STORYBOARD = `python3 scripts/video3d.py storyboard ${trabajo} (ese solo comando deja la hoja del storyboard y UNA hoja por mundo con su medida, en 9:16 y en 4:5: ${trabajo}/storyboard/hoja_9x16.jpg, ${trabajo}/storyboard_4x5/hoja_4x5.jpg, ${trabajo}/escenas/<tramo>/hoja_9x16.jpg y ${trabajo}/escenas_4x5/<tramo>/hoja_4x5.jpg; no corras aparte maqueta3d.py escena --hoja)`
if (!/^sesiones\/(video3d-[a-z0-9-]+|_fixture_express\/[a-z0-9_-]+)$/.test(trabajo)) throw new Error('args.trabajo debe ser sesiones/video3d-<slug> (la última línea de `python3 scripts/video3d.py preparar <slug> --modo express`).')
const tema = String(A.tema || '').trim()
if (!tema) throw new Error('args.tema: qué pasó, tal como lo dio el usuario.')
// A MEDIDA (usuario, 2026-12-14: la plantilla es un atajo, no un requisito): sin plantilla del tipo, este Workflow corre SOLO
// la Verificación (la misma fase, sin tocar) y el guion lo escribe video3d.js con modo "express" (director, referencia
// visual, constructor y crítico con la vara de un 3D normal). Aquí no se construye: el camino de plantilla sigue sin briefs
const SOLO_VERIFICAR = A.solo_verificar === true
if (SOLO_VERIFICAR && A.sin_verificar) throw new Error('args.solo_verificar y args.sin_verificar a la vez: no queda nada que hacer.')
const plantilla = String(A.plantilla || '').trim()
if (!SOLO_VERIFICAR && !/^[a-z][a-z0-9-]*$/.test(plantilla)) throw new Error('args.plantilla: la plantilla de escenario que la sesión trajo con `python3 scripts/express.py plantilla <TRABAJO> <nombre>`.')
const notas = String(A.notas || '').trim()
const ELIGE_USUARIO = !A.auto   // regla de oro 11: el usuario elige gancho y cierre (aquí, en una sola parada); auto solo si él lo pide

// <comun> generado por scripts/armar_workflows.py desde scripts/workflow_comun.js: no editar aquí
// Código común de los workflows hilo.js, dato.js, investigacion.js y video.js (el sandbox de Workflow no importa módulos).
// Fuente ÚNICA: este archivo. scripts/armar_workflows.py lo copia entre los marcadores de bloque común
// de cada workflow; scripts/check_workflows.py (W9) falla si una copia difiere.
// Solo núcleo (armar_workflows.SOLO_NUCLEO): sin la verificación mecánica ni el rechequeo. Requiere antes del bloque: `A` (args) y `meta`.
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

// <reanudar> m589 · este bloque es idéntico en video3d.js y express.js (lo coteja scripts/pruebas/video3d_workflow.py)
// `reanudar`: cada parada devuelve los args de ESTA corrida tal cual más lo que la parada pide, con un marcador «<…>»
// donde decide el usuario: la sesión lo copia entero con resumeFromRunId y solo llena los marcadores. La caché de un
// Workflow es posicional por (prompt, opts): si al reanudar falta un arg que entra en una directiva (`datos`, `pistas`),
// esa llamada y todo lo que sigue se rehacen.
// `reintento`: una fase que agotó sus reparaciones repite su rechazo desde la caché aunque la causa ya esté arreglada
// fuera del Workflow (un gate, un script, un dato). `args.reintento: N` con `args.reintento_en: "<etiqueta>"` (la del
// agente que falló, tal como la da el error; o `args.reintento: {"<etiqueta>": N}`) suma «REINTENTO N» a la directiva de
// ESA llamada: lo anterior sale de la caché y ella corre de nuevo. Los reintentos viajan en `reanudar`: si se quitan en
// una reanudación posterior, esa directiva vuelve a cambiar y la fase se rehace.
const MARCADOR = /^<[^<>]*>$/
const pedir = (que) => `<${que}>`
const SIN_LLENAR = Object.keys(A).filter((k) => typeof A[k] === 'string' && MARCADOR.test(A[k].trim()))
if (SIN_LLENAR.length) fail(`args.${SIN_LLENAR.join(', args.')}: trae el marcador «<…>» de \`reanudar\` sin llenar; pon ahí lo que decidió el usuario (o quita la clave si es opcional).`)
const llano = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
const REINTENTOS = {}
if (A.reintento && typeof A.reintento === 'object' && !Array.isArray(A.reintento)) {
  for (const [k, v] of Object.entries(A.reintento)) {
    if (!llano(k) || !(Number(v) >= 1)) fail(`args.reintento: {etiqueta: número ≥ 1}; «${k}: ${v}» no vale.`)
    REINTENTOS[llano(k)] = Math.floor(Number(v))
  }
} else if (A.reintento != null && A.reintento !== false) {
  if (!(Number(A.reintento) >= 1) || !llano(A.reintento_en)) fail('args.reintento: un número ≥ 1 junto con args.reintento_en = la etiqueta del agente que falló (la que da el error: «guion», «critica-1», «antes-de-la-voz»…), o {etiqueta: número}.')
  REINTENTOS[llano(A.reintento_en)] = Math.floor(Number(A.reintento))
}
const ARGS = (() => { const { reintento, reintento_en, ...resto } = A; return Object.keys(REINTENTOS).length ? { ...resto, reintento: { ...REINTENTOS } } : resto })()
const reanudar = (pide) => ({ ...ARGS, ...(pide || {}) })
const conReintento = (etiqueta) => ({ ...ARGS, reintento: { ...REINTENTOS, [llano(etiqueta)]: (REINTENTOS[llano(etiqueta)] || 0) + 1 } })
// rol() = agentRol() + el reintento de su etiqueta (o de la fase de conRep que la está invocando). FASE_VIVA y
// ETIQUETA_VIVA se leen en el mismo tick en que conRep llama a `invocar`, que llama a rol() sin esperar nada antes.
let FASE_VIVA = '', ETIQUETA_VIVA = ''
const REINTENTOS_USADOS = new Set()
// m645 · una caída de RED (ENOTFOUND, «Can't reach the API», ECONNRESET, 5xx del proveedor) tumbaba el Workflow tras dos horas y
// había que relanzarlo a mano con `reintento`: un agente que falla por red se repite UNA vez aquí mismo, con la misma
// directiva más una marca (la marca cambia el prompt, así que no devuelve el error desde la caché).
const ES_DE_RED = /ENOTFOUND|ECONNRESET|ETIMEDOUT|EAI_AGAIN|socket hang up|Can.t reach the API|network error|fetch failed|overloaded|\b50[234]\b/i
const conRed = (prompt, opts) => agentRol(prompt, opts).catch((e) => {
  if (!ES_DE_RED.test(String((e && e.message) || e))) throw e
  avisar(`AVISO: «${(opts && opts.label) || 'agente'}» falló por la red (${String((e && e.message) || e).split('\n')[0].slice(0, 120)}): se repite una vez (m645).`)
  return agentRol(`${prompt} (segundo intento: el primero se cortó por la red; trabaja como la primera vez.)`, opts)
})
const rol = (prompt, opts) => {
  ETIQUETA_VIVA = (opts && opts.label) || ''
  const clave = [llano(ETIQUETA_VIVA), llano(FASE_VIVA)].find((k) => k && REINTENTOS[k])
  if (!clave) return conRed(prompt, opts)
  REINTENTOS_USADOS.add(clave)
  return conRed(`${prompt} REINTENTO ${REINTENTOS[clave]}: una corrida anterior de esta fase falló y su causa ya se arregló fuera del Workflow; trabaja como la primera vez y vuelve a correr tus gates antes de devolver.`, opts)
}
// conRep() = conReparacion() que, si la fase se rechaza, dice en el error cómo forzar SOLO esa fase al reanudar.
const conRep = (etiqueta, invocar, validar, max) => {
  let ultima = ''
  return conReparacion(etiqueta, (fallos, intento) => {
    FASE_VIVA = etiqueta; ETIQUETA_VIVA = ''
    try { return invocar(fallos, intento) } finally { ultima = ETIQUETA_VIVA || ultima; FASE_VIVA = '' }
  }, validar, max).catch((e) => {
    const clave = ultima || etiqueta
    throw new Error(`${e.message}\nREANUDAR (m589): si la causa ya se arregló fuera del Workflow, no lances una corrida nueva: reanuda con resumeFromRunId y args = ${JSON.stringify(conReintento(clave))} (lo anterior sale de la caché; «${clave}» y lo que sigue corren de nuevo).`)
  })
}
// cerrar() = todo retorno pasa por aquí: avisa si un reintento pedido no tocó ninguna llamada de esta corrida.
const cerrar = (r) => {
  const sinUso = Object.keys(REINTENTOS).filter((k) => !REINTENTOS_USADOS.has(k))
  if (sinUso.length) avisar(`AVISO: args.reintento «${sinUso.join('», «')}» no tocó ninguna llamada de esta corrida (¿es la etiqueta que dio el error?, ¿la corrida paró antes de esa fase?).`)
  return r
}
// </reanudar>

const S = {
  hallazgos: {
    type: 'object', required: ['archivo', 'hechos', 'cifras'],
    properties: { archivo: { type: 'string', pattern: 'hallazgos_(oficial|prensa)\\.json$' }, hechos: { type: 'integer' }, cifras: { type: 'integer' }, nota: { type: 'string' } },
  },
  verificacion: {
    type: 'object', required: ['archivo', 'gate', 'fallas', 'central'],
    properties: { archivo: { type: 'string', pattern: 'verificacion_nx\\.json$' }, gate: { type: 'string', enum: ['ok', 'falla'] },
      fallas: { type: 'array', items: { type: 'string' } }, central: { type: ['string', 'null'] },
      publicables: { type: 'integer' }, preliminares: { type: 'array', items: { type: 'string' } }, corte: { type: ['string', 'null'] }, nota: { type: 'string' } },
  },
  guion: {
    // m588: el guion ya no trae ganchos ni cierres (los escriben otros dos directores en paralelo con el crítico)
    type: 'object', required: ['archivo', 'gate', 'fallas', 'escenas', 'estimado_s', 'briefs'],
    properties: { archivo: { type: 'string', pattern: 'guion\\.json$' }, gate: { type: 'string', enum: ['ok', 'falla'] },
      fallas: { type: 'array', items: { type: 'string' } }, escenas: { type: 'integer' }, estimado_s: { type: 'number' },
      storyboard: { type: 'string' }, briefs: { type: 'array', items: { type: 'object' } }, cabe: { type: 'boolean' }, nota: { type: 'string' },
      ganchos: { type: 'array', items: { type: 'object', required: ['id', 'familia', 'titular', 'voz'],
        properties: { id: { type: 'string' }, familia: { type: 'string' }, titular: { type: 'string' }, voz: { type: 'string' } } } },
      recomendado: { type: ['string', 'null'] }, gancho_del_guion: { type: ['string', 'null'] },
      cierres: { type: 'array', items: { type: 'object', required: ['id', 'forma', 'final'],
        properties: { id: { type: 'string' }, forma: { type: 'string' }, texto: { type: 'string' }, final: { type: 'string' } } } } },
  },
  // m588: los 5 ganchos y los 5 cierres, cada uno de su director, en paralelo con el crítico
  ganchos: {
    type: 'object', required: ['archivo', 'gate', 'fallas', 'ganchos', 'recomendado'],
    properties: { archivo: { type: 'string', pattern: 'ganchos\\.json$' }, gate: { type: 'string', enum: ['ok', 'falla'] }, fallas: { type: 'array', items: { type: 'string' } },
      ganchos: { type: 'array', items: { type: 'object', required: ['id', 'familia', 'titular', 'voz'],
        properties: { id: { type: 'string' }, familia: { type: 'string' }, titular: { type: 'string' }, voz: { type: 'string' } } } },
      recomendado: { type: ['string', 'null'] } },
  },
  cierres: {
    type: 'object', required: ['archivo', 'cierres', 'elegibles'],
    properties: { archivo: { type: 'string', pattern: 'cierres\\.json$' },
      cierres: { type: 'array', items: { type: 'object', required: ['id', 'forma', 'final'],
        properties: { id: { type: 'string' }, forma: { type: 'string' }, texto: { type: 'string' }, final: { type: 'string' } } } },
      elegibles: { type: 'array', items: { type: 'string' } },
      rechazadas: { type: 'array', items: { type: 'object', required: ['id', 'falla'], properties: { id: { type: 'string' }, falla: { type: 'string' } } } } },
  },
  critica: {
    type: 'object', required: ['archivo', 'veredicto', 'puntajes', 'faltas'],
    properties: { archivo: { type: 'string', pattern: 'critica\\.json$' }, veredicto: { type: 'string', enum: ['pasa', 'corregir'] },
      puntajes: { type: 'object', required: PUNTAJES, properties: Object.fromEntries(PUNTAJES.map((k) => [k, { type: 'integer', minimum: 1, maximum: 5 }])) },
      escenas: { type: 'array', items: { type: 'object', required: ['mundo', ...PUNTAJES_ESCENA],
        properties: { mundo: { type: 'string' }, ...Object.fromEntries(PUNTAJES_ESCENA.map((k) => [k, { type: 'integer', minimum: 1, maximum: 5 }])), que_falta: { type: 'string' } } } },
      gancho_recomendado: { type: ['string', 'null'] },
      faltas: { type: 'array', items: { type: 'object', required: ['regla', 'gravedad', 'que', 'arreglo'],
        properties: { escena: { type: ['integer', 'null'] }, mundo: { type: 'string' }, regla: { type: 'string' }, gravedad: { type: 'string', enum: ['bloquea', 'mejora'] },
          que: { type: 'string' }, arreglo: { type: 'string' }, probado: { type: 'boolean' } } } } },
  },
}

const rel = (p) => String(p || '').replace(/^\.\//, '').replace(/^.*?\/(?=sesiones\/)/, '')
const fallasDe = (r, gate) => (r.fallas && r.fallas.length) ? r.fallas : [`el gate \`${gate}\` falló sin detalle: córrelo y copia sus líneas FALLA`]
const archivoEs = (r, nombre) => rel(r.archivo) === `${trabajo}/${nombre}` ? [] : [`archivo debe ser ${trabajo}/${nombre}`]

// ── 1. Verificación ──────────────────────────────────────────────────────────
let V = null
if (!A.sin_verificar) {
  phase('Verificación')
  const investigar = (eje) => rol(
    `Eres investigador de una NOTICIA DE ÚLTIMA HORA (/noticia-express; lee referencias/roles/historia-investigador.md para el método: cita literal de una página guardada, primaria antes que prensa; aquí SIN fotos y sin encuadre.json: no corras historia.py digesto). TRABAJO = ${trabajo} · el hecho: «${tema}». ` +
      `Tu encargo, tus fuentes y las reglas están en python3 scripts/express.py digesto ${trabajo} --para investigador --eje ${eje}: síguelo. ` +
      (eje === 'oficial' ? 'Eje OFICIAL: lo que publicaron las instituciones (boletines, notas, comunicados), con su hora. ' : 'Eje PRENSA: medios de la lista, de grupos distintos, para lo que las instituciones aún no publican y para confirmar el hecho central. ') +
      `Lee cada página con python3 scripts/express.py leer <url> --trabajo ${trabajo} (nunca historia.py leer: sirve la versión guardada) y usa como \`archivo\` la copia fechada que imprime. Escribe ${trabajo}/hallazgos_${eje}.json. ` +
      'Retorno: {archivo, hechos (cuántos), cifras (cuántas), nota}.',
    { agentType: 'historia-investigador', schema: S.hallazgos, phase: 'Verificación', label: `investigador-${eje}` })
    .catch((e) => { avisar(`AVISO: el investigador del eje ${eje} no terminó (${String(e.message).split('\n')[0]}): el verificador trabaja con el otro eje.`); return null })
  const H = (await Promise.all(['oficial', 'prensa'].map(investigar))).filter(Boolean)
  if (!H.length) return cerrar({ trabajo, tema, veredicto: 'no_verificado', etapa: 'verificacion', fallas: ['ningún investigador terminó: no hay con qué verificar el hecho'], avisos: AVISOS_WF })
  V = await conRep('Verificación', (fallos) => rol(
    `Eres el verificador de una NOTICIA DE ÚLTIMA HORA (/noticia-express; lee referencias/roles/historia-verificador.md para el método y sus cuatro veredictos; SIN fotos y sin encuadre.json). TRABAJO = ${trabajo} · el hecho: «${tema}». ` +
      `Tu encargo y las reglas (el mínimo para publicar, lo preliminar con su \`corte\`, las personas) están en python3 scripts/express.py digesto ${trabajo} --para verificador: síguelo. Parte de ${H.map((h) => rel(h.archivo)).join(' y ')}; lo que leas de más, con python3 scripts/express.py leer <url> --trabajo ${trabajo}. ` +
      `Escribe ${trabajo}/verificacion_nx.json y completa ${trabajo}/evento.json (\`central\` y \`personas\`; no toques \`inicio\`). Cierra con python3 scripts/historia.py hechos ${trabajo} --check --eje nx --sin-fotos y python3 scripts/express.py evento ${trabajo} --check en 0, y entonces corre python3 scripts/video3d.py datos ${trabajo} --sumar ${trabajo}/verificacion_nx.json. ` +
      'Si el hecho central no llega al mínimo (1 fuente oficial o 2 medios de grupos distintos), NO lo fuerces: devuelve gate «falla» con esa línea NX2. ' +
      (fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : '') +
      'Retorno: {archivo, gate: ok|falla, fallas[] (las líneas FALLA que queden), central, publicables (cuántos), preliminares[] (ids), corte (el último, AAAA-MM-DDTHH:MM o null), nota}.',
    { agentType: 'historia-verificador', schema: S.verificacion, phase: 'Verificación', label: 'verificador' }),
    // un hecho central que no alcanza no se «repara»: se devuelve tal cual (NX2) y el Workflow se detiene sin video
    (r) => r.gate === 'ok' || (r.fallas || []).some((x) => /NX2/.test(x)) ? archivoEs(r, 'verificacion_nx.json') : fallasDe(r, 'express.py evento --check'), 1)
  if (V.gate !== 'ok') return cerrar({ trabajo, tema, veredicto: 'no_verificado', etapa: 'verificacion', fallas: V.fallas, nota: V.nota, avisos: AVISOS_WF })
  log(`Verificación: central ${V.central} · ${V.publicables || 0} dato(s) publicables · ${(V.preliminares || []).length} preliminar(es)${V.corte ? ` (corte ${V.corte})` : ''}`)
}
if (SOLO_VERIFICAR) {
  return cerrar({ trabajo, tema, veredicto: 'verificado', etapa: 'verificacion', a_medida: true, central: V.central, publicables: V.publicables || 0,
    preliminares: V.preliminares || [], corte: V.corte || null, nota: V.nota,
    sigue: 'Workflow video3d con {trabajo, tema, modo: "express"}: el director diseña a lo más 3 mundos, el constructor hace lo que falte y la corrida para UNA vez (elegir_gancho_y_cierre).',
    avisos: AVISOS_WF })
}

// ── 2. Guion: el director rellena la plantilla ───────────────────────────────
// m585: el director lee su núcleo y SOLO el archivo de express (más correccion.md en una corrección) y pide el digesto de
// ese modo: antes leía la guía con todos los modos y un digesto de ≈ 20,000 palabras (el catálogo entero y los lugares
// de todos los sets) para rellenar una plantilla que ya trae su vocabulario.
const GUIA_DIRECTOR = { guion: guia('video3d-director', 'express'), ganchos: guia('video3d-director', 'express'), cierres: guia('video3d-director', 'express'),
  correccion: guia('video3d-director', 'express', 'correccion') }
const director = (modo) => `Eres el DIRECTOR de /video-3d en MODO express: ${GUIA_DIRECTOR[modo]}. No leas referencias/flujo-video3d.md ni los archivos de los otros modos. TRABAJO = ${trabajo} · el hecho: «${tema}». ` +
  `Insumos: python3 scripts/video3d.py digesto ${trabajo} --para director --modo ${modo} (el hecho, lo que se puede decir con su respaldo y su hora de corte, y la ficha completa de lo que la plantilla usa; la de otro tipo: … digesto ${trabajo} --ficha <tipo>) y ${trabajo}/plantilla.json (la plantilla «${plantilla}»: el guion modelo que rellenas). ` +
  (notas ? `PEDIDOS DEL USUARIO (mandan sobre tu criterio, dentro de la plantilla): «${notas}». ` : '')
// m588 · el guion primero; DESPUÉS, en paralelo, los 5 ganchos, los 5 cierres y el crítico (antes un solo director hacía
// guion, ganchos y cierres en serie: 15 min y un contexto de hasta 191 K). Ninguno de los tres escribe guion.json.
const directivaGuion = (extra) => director('guion') +
  `MODO GUION EXPRESS, UNA SOLA PASADA: (1) copia plantilla.guion a ${trabajo}/guion.json y rellénalo (voz, titular, marcas, cifras con su \`cifra\`, lugares reales del hecho, \`aviso\`, \`corte_dice\`, \`caption\`, \`plantilla: "${plantilla}"\`), sin cambiar mundos, estilo, hora ni tomas y SIN briefs; la escena 1 es el gancho que mejor cumple R1–R15 (será g1); ` +
  `(2) itera con python3 scripts/video3d.py guion ${trabajo} --check hasta 0 fallas (C3D1–C3D25, NX1–NX10, V2–V5, H37, M3D; ${DURACION_MIN_S}–${DURACION_MAX_S} s estimados, ≤ ${TECHO_REAL_S} s con la voz real), luego ${STORYBOARD}; mira la hoja. ` +
  'NO escribas ganchos.json ni cierres.json: en cuanto devuelvas, otros dos directores los escriben en paralelo con el crítico. ' +
  'Si el hecho NO cabe en la plantilla (pide un mundo o una pieza que no trae), no la fuerces: devuelve cabe: false y di por qué en nota. ' + (extra || '') +
  'Retorno: {archivo, gate: ok|falla, fallas[], escenas, estimado_s, storyboard, briefs: [], cabe, nota, gancho_del_guion: "g1"}.'
const directivaGanchos = (extra) => director('ganchos') +
  `MODO GANCHOS EXPRESS (en paralelo con los cierres y el crítico: NO toques guion.json ni corras ganchos --usar). Lee la escena 1 de ${trabajo}/guion.json (ya pasa guion --check) y escribe ${trabajo}/ganchos.json con ${CANDIDATOS} candidatos de familias distintas: g1 = la escena 1 del guion TAL CUAL; los otros cuatro cambian SOLO el titular y la voz (mismo evento 3D y misma cámara, ± 8 caracteres entre ellos) y ABREN DISTINTO: entre los 5, ≥ 4 aperturas distintas y una «En Guatemala, …» (R16; una pregunta abierta es opcional y, si va, lleva respuesta{dato, texto} verificada: R18). ` +
  `Déjalos en python3 scripts/video3d.py ganchos ${trabajo} --check y en recomendado el que mejor cumple R1–R15. ` + (extra || '') +
  'Retorno: {archivo, gate: ok|falla, fallas[], ganchos[]{id, familia, titular, voz}, recomendado (id)}.'
const directivaCierres = (extra) => director('cierres') +
  `MODO CIERRES EXPRESS (en paralelo con los ganchos y el crítico: NO toques guion.json). Escribe ${trabajo}/cierres.json con ${CIERRES_N} cierres (c1 = el del guion tal cual; la consecuencia para quien mira, cada uno con un hecho verificado; formas distintas) y pruébalos con python3 scripts/video3d.py cierres ${trabajo} --probar (cada uno puesto en una copia contra todos los gates; no copies el TRABAJO a mano); reescribe los que fallen. ` + (extra || '') +
  'Retorno: {archivo, cierres[]{id, forma, texto, final}, elegibles[] (los que pasan), rechazadas[]{id, falla}}.'
phase('Guion')
let G = await conRep('Guion express', (fallos) => rol(directivaGuion(fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : ''),
  { agentType: 'video3d-director', schema: S.guion, phase: 'Guion', label: 'guion-express' }),
  (r) => r.cabe === false ? [] : r.gate !== 'ok' ? fallasDe(r, 'video3d.py guion --check') :
    [...archivoEs(r, 'guion.json'), ...(r.briefs.length ? ['en express no hay briefs: cuenta con lo que trae la plantilla'] : []),
      ...(!r.storyboard ? ['devuelve la ruta de la hoja del storyboard'] : [])], 2)
if (G.cabe === false) return cerrar({ trabajo, tema, veredicto: 'sin_plantilla', etapa: 'guion', plantilla, nota: G.nota, avisos: AVISOS_WF })

// ── 3. Ganchos, cierres y crítica, EN PARALELO (m588) ────────────────────────
// Los tres leen el guion que ya pasa sus gates y ninguno lo escribe: ganchos.json, cierres.json y critica.json son de
// cada uno. Un gancho o un cierre que no sale no tumba la corrida: la parada lo dice y el usuario dicta el suyo.
phase('Crítica')
const ganchosP = conRep('Ganchos express', (fallos) => rol(directivaGanchos(fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : ''),
  { agentType: 'video3d-director', schema: S.ganchos, phase: 'Guion', label: 'ganchos-express' }),
  (r) => r.gate !== 'ok' ? fallasDe(r, 'video3d.py ganchos --check') : [...archivoEs(r, 'ganchos.json'),
    ...(r.ganchos.length < CANDIDATOS ? [`faltan ganchos: ${r.ganchos.length} de ${CANDIDATOS}`] : [])], 1)
  .catch((e) => { avisar(`AVISO: los ganchos no salieron (${String(e.message).split('\n')[0]}): la parada ofrece el del guion (g1) y que el usuario dicte el suyo.`); return null })
const cierresP = conRep('Cierres express', (fallos) => rol(directivaCierres(fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : ''),
  { agentType: 'video3d-director', schema: S.cierres, phase: 'Guion', label: 'cierres-express' }),
  (r) => [...archivoEs(r, 'cierres.json'), ...(r.cierres.length < CIERRES_N ? [`faltan cierres: ${r.cierres.length} de ${CIERRES_N}`] : []),
    ...(r.elegibles.length < CIERRES_N ? [`solo ${r.elegibles.length} elegibles: reescribe ${(r.rechazadas || []).map((x) => x.id).join(', ')}`] : [])], 1)
  .catch((e) => { avisar(`AVISO: los cierres no salieron (${String(e.message).split('\n')[0]}): la parada ofrece el del guion (c1) y que el usuario dicte el suyo.`); return null })
const criticaP = rol(
  `MODO 3D (${guia('video-critico', '3d')}), «Modo express»: TRABAJO = ${trabajo} · el hecho: «${tema}». UNA sola pasada. Lee ${trabajo}/guion.json, ${trabajo}/ganchos.json, python3 scripts/video3d.py digesto ${trabajo} --para critico (lo que se puede decir, con su respaldo y su corte) y UNA hoja por mundo en ${trabajo}/escenas/<tramo>/hoja_9x16.jpg. ` +
    'Coteja cada frase y cada cosa dibujada con lo verificado: lo que bloquea es lo que el modo express dice (afirmar de más, preliminar sin corte, sin atribuir, alarma, culpa, un menor, morbo, daños o víctimas dibujados sin hecho). ' +
    `OFICIO (3C14, m615): corre python3 scripts/video3d.py efectos ${trabajo} (cada efecto con su segundo, los eventos SIN sonido y el silencio más largo) y mira UNA vez la hoja 4:5 del storyboard, ${trabajo}/storyboard_4x5/hoja_4x5.jpg (la deja el paso storyboard junto a la 9:16; si falta: python3 scripts/video3d.py storyboard ${trabajo} --formato 4:5 --sin-escenas, que no toca las hojas 9:16; se revisa igual que la 9:16 y, si en ella un mundo sale cortado o vacío, su hoja 4:5 está en ${trabajo}/escenas_4x5/<tramo>/hoja_4x5.jpg): ¿suena el evento del cuadro cero?, ¿se lee cada texto sobre su fondo?, ¿algún rótulo queda a medio apagar?, ¿la cámara frena a mitad de un movimiento?, ¿hay media pantalla vacía?, ¿el 4:5 corta o tapa algo? ` +
    `Puntúa el guion y cada mundo de cerca en \`escenas[]\` (${PUNTAJES_ESCENA.join(', ')}; 1–5, con que_falta), juzga la escena 1 como gancho (los otros candidatos se escriben a la vez que tú: no los esperes) y escribe las faltas con su arreglo exacto (de texto, marcas, cifras o cámara: nunca una pieza ni un mundo nuevo). Escribe ${trabajo}/critica.json. ` +
    'Retorno: {archivo, veredicto: pasa|corregir, puntajes, escenas[], faltas[]{escena, mundo, regla, gravedad: bloquea|mejora, que, arreglo, probado}}.',
  { agentType: 'video-critico', schema: S.critica, phase: 'Crítica', label: 'critica-express' })
const [K, CI, C] = await Promise.all([ganchosP, cierresP, criticaP])
const GANCHOS = K ? K.ganchos : [], CIERRES = CI ? CI.cierres.filter((c) => CI.elegibles.includes(c.id)) : []
log(`Ganchos ${GANCHOS.length} · cierres ${CIERRES.length} elegibles · crítica ${C.veredicto}`)
let pendientes = (C.faltas || []).filter((x) => x.gravedad === 'bloquea')
if (pendientes.length) {
  log(`Crítica: ${pendientes.length} falta(s) que bloquean → una corrección del director.`)
  G = await conRep('Corrección express', (fallos) => rol(director('correccion') +
    `MODO CORRECCIÓN EXPRESS: el guion ya existe; aplica SOLO estas faltas del crítico, con su arreglo, sin salirte de la plantilla ni cambiar el evento del cuadro cero: ${JSON.stringify(pendientes)}. ` +
    `Si tocas la voz de la escena 1, actualiza g1 en ${trabajo}/ganchos.json (y los otros si dejan de medir lo mismo, ± 8 caracteres) y vuelve a correr ganchos --check; si tocas el cierre, c1 en ${trabajo}/cierres.json y cierres --probar. Deja python3 scripts/video3d.py guion ${trabajo} --check en 0, y storyboard y hojas al día. ` +
    (fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : '') +
    'Retorno: el mismo de MODO GUION EXPRESS (con ganchos y cierres al día).',
    { agentType: 'video3d-director', schema: S.guion, phase: 'Crítica', label: 'correccion-express' }),
    (r) => r.gate !== 'ok' ? fallasDe(r, 'video3d.py guion --check') : archivoEs(r, 'guion.json'), 1)
    .then((r) => { pendientes = []; return r })
    .catch((e) => { avisar(`AVISO: la corrección no se pudo aplicar (${String(e.message).split('\n')[0]}): las faltas quedan en la parada para que el usuario decida.`); return G })
}
const flojas = (C.escenas || []).filter((e) => PUNTAJES_ESCENA.some((k) => e[k] < PUNTAJE_ESCENA_MIN))
if (flojas.length) avisar(`AVISO: el crítico puntúa por debajo de ${PUNTAJE_ESCENA_MIN} ${flojas.map((e) => e.mundo).join(', ')}: la plantilla «${plantilla}» necesita trabajo (no se arregla en la corrida).`)
const recomendado = C.gancho_recomendado || (K && K.recomendado) || G.gancho_del_guion || (GANCHOS[0] || {}).id || 'g1'
const base = { trabajo, tema, plantilla, escenas: G.escenas, estimado_s: G.estimado_s, storyboard: G.storyboard,
  puntajes: C.puntajes, escenas_mundo: C.escenas || [], faltas_pendientes: pendientes, mejoras: (C.faltas || []).filter((x) => x.gravedad === 'mejora'),
  verificacion: V ? { central: V.central, preliminares: V.preliminares || [], corte: V.corte || null } : null }

// ── 4. La única parada, o antes de la voz ────────────────────────────────────
const gancho = String(A.gancho || '').trim(), cierre = String(A.cierre || '').trim()
if (ELIGE_USUARIO && !(gancho && cierre)) {
  return cerrar({ ...base, veredicto: 'elegir_gancho_y_cierre', etapa: 'parada',
    ganchos: GANCHOS, gancho_del_guion: G.gancho_del_guion || 'g1', recomendado, cierres: CIERRES, cierre_del_guion: 'c1',
    reanudar: reanudar({ gancho: pedir('el id del gancho que elija el usuario, o el texto que dicte'), cierre: pedir('c1…c5, o el texto del cierre que dicte el usuario') }),
    avisos: AVISOS_WF })
}
const ganchoFinal = gancho || G.gancho_del_guion || 'g1', cierreFinal = cierre || 'c1'
if (ganchoFinal !== (G.gancho_del_guion || 'g1') || cierreFinal !== 'c1') {
  phase('Antes de la voz')
  G = await conRep('Antes de la voz', (fallos) => rol(director('correccion') +
    `MODO ANTES DE LA VOZ: el usuario eligió el gancho «${ganchoFinal}» y el cierre «${cierreFinal}» (un id de ${trabajo}/cierres.json, o el texto que dictó: entonces ponlo tal cual). ` +
    `Pon el gancho con python3 scripts/video3d.py ganchos ${trabajo} --usar ${/^g\d+$/.test(ganchoFinal) ? ganchoFinal : '<id>'} (si dictó un texto, escríbelo en la escena 1 sin cambiar su evento ni su cámara), pon el cierre con python3 scripts/video3d.py cierres ${trabajo} --usar <id> (si dictó un texto, en la escena de cierre: \`texto\` y \`final\`) y rehaz los captions desde ese cierre, con su hora de corte. Nada más cambia. ` +
    `Deja python3 scripts/video3d.py guion ${trabajo} --check en 0 y el storyboard al día. ` + (fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : '') +
    'Retorno: el mismo de MODO GUION EXPRESS.',
    { agentType: 'video3d-director', schema: S.guion, phase: 'Antes de la voz', label: 'antes-de-la-voz' }),
    (r) => r.gate !== 'ok' ? fallasDe(r, 'video3d.py guion --check') : archivoEs(r, 'guion.json'), 2)
}
return cerrar({ ...base, escenas: G.escenas, estimado_s: G.estimado_s, storyboard: G.storyboard, veredicto: 'listo_para_voz', etapa: 'voz',
  gancho: ganchoFinal, cierre: cierreFinal, elegido_por: ELIGE_USUARIO ? 'usuario' : 'critico', avisos: AVISOS_WF })
