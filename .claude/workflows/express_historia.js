export const meta = {
  name: 'express_historia',
  description: 'Guion de /noticia-express-historia: verifica un hecho que acaba de pasar (oficial + prensa) y baja la foto del cuadro 0; un guionista escribe la noticia para la mesa de archivo (2D, ≤ 60 s) con cada frase anclada a lo verificado y, en paralelo, se escriben los 5 ganchos y los 5 cierres mientras el crítico lo revisa una vez; se detiene UNA sola vez para que el usuario elija gancho y cierre. 0 créditos.',
  whenToUse: 'Tras `express_historia.py preparar <slug> --tema … --musica-tema …` y `express.py evento`. args: {trabajo, tema, gancho, cierre, auto, sin_verificar, notas, reintento, reintento_en, permitir_fallback}. Devuelve no_verificado (el hecho central no llega al mínimo, o no hay foto para el cuadro 0: no hay video), sin_material (lo verificado no alcanza para 42 s), elegir_gancho_y_cierre (la única parada: trae `reanudar`, los args de esta corrida con un marcador «<…>» en gancho y en cierre; cópialo con resumeFromRunId y llena los dos) o listo_para_voz. Si una fase se rechaza tras sus reparaciones y la causa se arregla fuera, el error trae los args con `reintento`: fuerza SOLO esa llamada y lo anterior sale de la caché. La voz, el plano (Workflow `plano`), el render y la entrega los hace la sesión.',
  phases: [
    { title: 'Verificación', detail: 'dos historia-investigador en paralelo (fuentes oficiales · prensa) con express.py digesto y express.py leer (copia fechada de cada página); un historia-verificador cruza, marca lo preliminar con su hora de corte, baja la foto del cuadro 0 en cascada (oficial → medio con su crédito → de referencia) y deja express.py evento --check (NX1–NX6) y express_historia.py fotos --check (XH2) en 0. Sin 1 fuente oficial o 2 medios de grupos distintos para el hecho central: no_verificado' },
    { title: 'Guion', detail: 'historia-guionista en MODO express: la noticia en 4–6 escenas y un cierre, cada frase con sus anclas; express_historia.py guion --check (XH1–XH5, NX1–NX7, NX9, V, R, F) en 0. Luego, EN PARALELO con el crítico, un guionista escribe los 5 ganchos sobre el mismo cuadro 0 (g1 = la escena 1) y otro los 5 cierres probados' },
    { title: 'Crítica', detail: 'video-critico en modo express-historia, UNA pasada, a la vez que los ganchos y los cierres: lo dicho frente a lo verificado, lo preliminar con su corte, la atribución, el tono y el cierre; cada arreglo, probado. Lo que bloquea vuelve al guionista una vez' },
    { title: 'Antes de la voz', detail: 'solo al reanudar con el gancho y el cierre elegidos, si no son los que ya trae el guion: el guionista los pone (ganchos --usar, cierres --usar | --propio, los captions) y deja guion --check en 0' },
  ],
}

// Guías: referencias/flujo-express-historia.md, referencias/roles/historia-guionista/express.md y
// referencias/roles/video-critico/express-historia.md. Los gates viven en scripts/express_historia.py (XH1–XH5), en
// scripts/express.py (NX1–NX7, NX9) y en scripts/video.py; aquí no se repite ninguna regla.

// espejos de scripts/express.py y scripts/express_historia.py (scripts/check_workflows.py W17)
const DURACION_MIN_S = 42, DURACION_MAX_S = 57
const TECHO_REAL_S = 60
const ESCENAS_MIN = 4, ESCENAS_MAX = 6
const CANDIDATOS = 5, CIERRES_N = 5
const PUNTAJES = ['gancho', 'precision', 'flujo', 'tono', 'cierre']

// ── Argumentos ───────────────────────────────────────────────────────────────
const A = typeof args === 'string' ? { trabajo: args } : (args || {})
const trabajo = String(A.trabajo || '').replace(/\/+$/, '')
if (!/^sesiones\/(express-[a-z0-9-]+|_fixture_express_historia\/[a-z0-9_-]+)$/.test(trabajo)) throw new Error('args.trabajo debe ser sesiones/express-<slug> (la primera línea de `python3 scripts/express_historia.py preparar <slug> --tema … --musica-tema …`).')
const tema = String(A.tema || '').trim()
if (!tema) throw new Error('args.tema: qué pasó, tal como lo dio el usuario.')
const notas = String(A.notas || '').trim()
const ELIGE_USUARIO = !A.auto   // regla de oro 11: el usuario elige gancho y cierre (aquí, en una sola parada); auto solo si él lo pide
const XH = `python3 scripts/express_historia.py`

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
    properties: { archivo: { type: 'string', pattern: 'hallazgos_(oficial|prensa)\\.json$' }, hechos: { type: 'integer' }, cifras: { type: 'integer' },
      fotos: { type: 'integer' }, nota: { type: 'string' } },
  },
  verificacion: {
    type: 'object', required: ['archivo', 'gate', 'fallas', 'central'],
    properties: { archivo: { type: 'string', pattern: 'verificacion_nx\\.json$' }, gate: { type: 'string', enum: ['ok', 'falla'] },
      fallas: { type: 'array', items: { type: 'string' } }, central: { type: ['string', 'null'] }, foto: { type: ['string', 'null'] },
      publicables: { type: 'integer' }, preliminares: { type: 'array', items: { type: 'string' } }, corte: { type: ['string', 'null'] }, nota: { type: 'string' } },
  },
  guion: {
    type: 'object', required: ['archivo', 'gate', 'fallas', 'escenas', 'estimado_s'],
    properties: { archivo: { type: 'string', pattern: 'guion\\.json$' }, gate: { type: 'string', enum: ['ok', 'falla'] },
      fallas: { type: 'array', items: { type: 'string' } }, escenas: { type: 'integer' }, estimado_s: { type: 'number' },
      alcanza: { type: 'boolean' }, nota: { type: 'string' }, gancho_del_guion: { type: ['string', 'null'] } },
  },
  ganchos: {
    type: 'object', required: ['archivo', 'gate', 'fallas', 'ganchos', 'recomendado'],
    properties: { archivo: { type: 'string', pattern: 'ganchos\\.json$' }, gate: { type: 'string', enum: ['ok', 'falla'] }, fallas: { type: 'array', items: { type: 'string' } },
      ganchos: { type: 'array', items: { type: 'object', required: ['id', 'familia', 'pantalla', 'voz'],
        properties: { id: { type: 'string' }, familia: { type: 'string' }, pantalla: { type: 'string' }, linea: { type: 'string' }, voz: { type: 'string' } } } },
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
      gancho_recomendado: { type: ['string', 'null'] },
      faltas: { type: 'array', items: { type: 'object', required: ['regla', 'gravedad', 'problema', 'arreglo'],
        properties: { escena: { type: ['integer', 'null'] }, regla: { type: 'string' }, gravedad: { type: 'string', enum: ['bloquea', 'mejora'] },
          problema: { type: 'string' }, arreglo: { type: 'string' }, cambios: { type: 'array', items: { type: 'object' } }, probado: { type: 'boolean' } } } } },
  },
}

const rel = (p) => String(p || '').replace(/^\.\//, '').replace(/^.*?\/(?=sesiones\/)/, '')
const fallasDe = (r, gate) => (r.fallas && r.fallas.length) ? r.fallas : [`el gate \`${gate}\` falló sin detalle: córrelo y copia sus líneas FALLA`]
const archivoEs = (r, nombre) => rel(r.archivo) === `${trabajo}/${nombre}` ? [] : [`archivo debe ser ${trabajo}/${nombre}`]
// lo que no se «repara»: un hecho central que no alcanza (NX2) o ninguna foto para el cuadro 0 (XH2) → no hay video
const SIN_VIDEO = /NX2|XH2/

// ── 1. Verificación (la de /noticia-express, más la foto del cuadro 0) ───────
let V = null
if (!A.sin_verificar) {
  phase('Verificación')
  const investigar = (eje) => rol(
    `Eres investigador de una NOTICIA DE ÚLTIMA HORA (/noticia-express-historia; lee referencias/roles/historia-investigador.md para el método: cita literal de una página guardada, primaria antes que prensa; aquí sin encuadre.json: no corras historia.py digesto). TRABAJO = ${trabajo} · el hecho: «${tema}». ` +
      `Tu encargo, tus fuentes, las fotos candidatas y las reglas están en python3 scripts/express.py digesto ${trabajo} --para investigador --eje ${eje}: síguelo. ` +
      (eje === 'oficial' ? 'Eje OFICIAL: lo que publicaron las instituciones (boletines, notas, comunicados), con su hora. ' : 'Eje PRENSA: medios de la lista, de grupos distintos, para lo que las instituciones aún no publican y para confirmar el hecho central. ') +
      `Lee cada página con python3 scripts/express.py leer <url> --trabajo ${trabajo} (nunca historia.py leer: sirve la versión guardada) y usa como \`archivo\` la copia fechada que imprime; si dice «og:image: sí», anota esa nota como foto candidata. Escribe ${trabajo}/hallazgos_${eje}.json. ` +
      'Retorno: {archivo, hechos (cuántos), cifras (cuántas), fotos (candidatas), nota}.',
    { agentType: 'historia-investigador', schema: S.hallazgos, phase: 'Verificación', label: `investigador-${eje}` })
    .catch((e) => { avisar(`AVISO: el investigador del eje ${eje} no terminó (${String(e.message).split('\n')[0]}): el verificador trabaja con el otro eje.`); return null })
  const H = (await Promise.all(['oficial', 'prensa'].map(investigar))).filter(Boolean)
  if (!H.length) return cerrar({ trabajo, tema, veredicto: 'no_verificado', etapa: 'verificacion', fallas: ['ningún investigador terminó: no hay con qué verificar el hecho'], avisos: AVISOS_WF })
  V = await conRep('Verificación', (fallos) => rol(
    `Eres el verificador de una NOTICIA DE ÚLTIMA HORA (/noticia-express-historia; lee referencias/roles/historia-verificador.md para el método, sus cuatro veredictos y cómo se baja una foto; sin encuadre.json). TRABAJO = ${trabajo} · el hecho: «${tema}». ` +
      `Tu encargo y las reglas (el mínimo para publicar, lo preliminar con su \`corte\`, las personas, la foto del cuadro 0 en cascada) están en python3 scripts/express.py digesto ${trabajo} --para verificador: síguelo. Parte de ${H.map((h) => rel(h.archivo)).join(' y ')}; lo que leas de más, con python3 scripts/express.py leer <url> --trabajo ${trabajo}. ` +
      `Escribe ${trabajo}/verificacion_nx.json (también \`citas\` si hay una declaración textual verificada) y completa ${trabajo}/evento.json (\`central\` y \`personas\`; no toques \`inicio\`). Cierra con python3 scripts/historia.py hechos ${trabajo} --check --eje nx --sin-fotos, python3 scripts/express.py evento ${trabajo} --check y ${XH} fotos ${trabajo} --check en 0, y entonces corre ${XH} datos ${trabajo} --sumar ${trabajo}/verificacion_nx.json. ` +
      'Si el hecho central no llega al mínimo (1 fuente oficial o 2 medios de grupos distintos), NO lo fuerces: devuelve gate «falla» con esa línea NX2. Si ninguna foto con crédito sirve para el cuadro 0 (ni la oficial, ni la de un medio, ni una de referencia), devuelve gate «falla» con la línea XH2. ' +
      (fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : '') +
      'Retorno: {archivo, gate: ok|falla, fallas[] (las líneas FALLA que queden), central, foto (el id de la del cuadro 0), publicables (cuántos), preliminares[] (ids), corte (el último, AAAA-MM-DDTHH:MM o null), nota}.',
    { agentType: 'historia-verificador', schema: S.verificacion, phase: 'Verificación', label: 'verificador' }),
    (r) => r.gate === 'ok' || (r.fallas || []).some((x) => SIN_VIDEO.test(x)) ? archivoEs(r, 'verificacion_nx.json') : fallasDe(r, 'express.py evento --check'), 1)
  if (V.gate !== 'ok') return cerrar({ trabajo, tema, veredicto: 'no_verificado', etapa: 'verificacion', fallas: V.fallas, nota: V.nota, avisos: AVISOS_WF })
  log(`Verificación: central ${V.central} · foto ${V.foto || '—'} · ${V.publicables || 0} dato(s) publicables · ${(V.preliminares || []).length} preliminar(es)${V.corte ? ` (corte ${V.corte})` : ''}`)
}

// ── 2. Guion: la noticia, anclada ────────────────────────────────────────────
// El guionista NO lee el núcleo de historia-guionista (es de /historia: actos, promesa, narración de corrido): su guía
// es solo el modo express. La mesa dibuja después, con la voz grabada (Workflow `plano`).
const GUIA_GUIONISTA = 'lee SOLO referencias/roles/historia-guionista/express.md (no el núcleo historia-guionista.md ni referencias/flujo-historia.md: son de /historia)'
const guionista = (modo) => `Eres el GUIONISTA de /noticia-express-historia, MODO express · ${modo}: ${GUIA_GUIONISTA}. TRABAJO = ${trabajo} · el hecho: «${tema}». ` +
  `Insumo único: ${XH} digesto ${trabajo} (lo que se puede decir con su respaldo y su hora de corte, las cifras, las fotos, las fuentes, el presupuesto y el molde de guion.json). ` +
  (notas ? `PEDIDOS DEL USUARIO (mandan sobre tu criterio, dentro de lo verificado): «${notas}». ` : '')
const directivaGuion = (extra) => guionista('GUION') +
  `MODO GUION, UNA SOLA PASADA: escribe ${trabajo}/guion.json (${ESCENAS_MIN}–${ESCENAS_MAX} escenas y el cierre; la escena 1 es el gancho que mejor cumple R1–R15 y será g1) e itera con ${XH} guion ${trabajo} --check hasta 0 fallas (XH1–XH5, NX1–NX7, NX9, V2–V5, V9, F1–F9; ${DURACION_MIN_S}–${DURACION_MAX_S} s estimados, ≤ ${TECHO_REAL_S} s con la voz real). ` +
  'NO escribas ganchos.json ni cierres.json: en cuanto devuelvas, otros dos guionistas los escriben en paralelo con el crítico. ' +
  'Si lo verificado NO alcanza para el mínimo sin rellenar, no lo estires: devuelve alcanza: false y di en nota qué falta. ' + (extra || '') +
  'Retorno: {archivo, gate: ok|falla, fallas[], escenas, estimado_s, alcanza, nota, gancho_del_guion: "g1"}.'
const directivaGanchos = (extra) => guionista('GANCHOS') +
  `MODO GANCHOS (en paralelo con los cierres y el crítico: NO toques guion.json ni corras ganchos --usar). Lee la escena 1 de ${trabajo}/guion.json (ya pasa guion --check) y escribe ${trabajo}/ganchos.json con ${CANDIDATOS} candidatos de familias distintas sobre el MISMO cuadro 0 (la misma foto): g1 = la escena 1 TAL CUAL; los otros cuatro cambian familia, pantalla, línea, verbo y voz, y ABREN DISTINTO: entre los 5, ≥ 4 aperturas distintas y una «En Guatemala, …» (R16; una pregunta abierta es opcional y, si va, lleva respuesta{dato, texto}: R18). ` +
  `Déjalos en ${XH} ganchos ${trabajo} --check y en recomendado el que mejor cumple R1–R15. ` + (extra || '') +
  'Retorno: {archivo, gate: ok|falla, fallas[], ganchos[]{id, familia, pantalla, linea, voz}, recomendado (id)}.'
const directivaCierres = (extra) => guionista('CIERRES') +
  `MODO CIERRES (en paralelo con los ganchos y el crítico: NO toques guion.json). Escribe ${trabajo}/cierres.json con ${CIERRES_N} cierres (c1 = el del guion tal cual; la consecuencia para quien mira, con \`quien\` y \`mecanismo\` distintos) y pruébalos con ${XH} cierres ${trabajo} --opciones (cada uno puesto en una copia contra el gate completo; no copies el TRABAJO a mano); reescribe los ✗. ` + (extra || '') +
  'Retorno: {archivo, cierres[]{id, forma, texto, final}, elegibles[] (los ✓), rechazadas[]{id, falla}}.'
phase('Guion')
let G = await conRep('Guion express-historia', (fallos) => rol(directivaGuion(fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : ''),
  { agentType: 'historia-guionista', schema: S.guion, phase: 'Guion', label: 'guion-express' }),
  (r) => r.alcanza === false ? [] : r.gate !== 'ok' ? fallasDe(r, 'express_historia.py guion --check') :
    [...archivoEs(r, 'guion.json'), ...(r.escenas < ESCENAS_MIN || r.escenas > ESCENAS_MAX ? [`escenas: ${r.escenas}; van ${ESCENAS_MIN}–${ESCENAS_MAX} más el cierre`] : [])], 2)
if (G.alcanza === false) return cerrar({ trabajo, tema, veredicto: 'sin_material', etapa: 'guion', nota: G.nota, verificacion: V ? { central: V.central, corte: V.corte || null } : null, avisos: AVISOS_WF })

// ── 3. Ganchos, cierres y crítica, EN PARALELO ───────────────────────────────
// Los tres leen el guion que ya pasa sus gates y ninguno lo escribe. Un gancho o un cierre que no sale no tumba la
// corrida: la parada lo dice y el usuario dicta el suyo.
phase('Crítica')
const ganchosP = conRep('Ganchos express-historia', (fallos) => rol(directivaGanchos(fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : ''),
  { agentType: 'historia-guionista', schema: S.ganchos, phase: 'Guion', label: 'ganchos-express' }),
  (r) => r.gate !== 'ok' ? fallasDe(r, 'express_historia.py ganchos --check') : [...archivoEs(r, 'ganchos.json'),
    ...(r.ganchos.length < CANDIDATOS ? [`faltan ganchos: ${r.ganchos.length} de ${CANDIDATOS}`] : [])], 1)
  .catch((e) => { avisar(`AVISO: los ganchos no salieron (${String(e.message).split('\n')[0]}): la parada ofrece el del guion (g1) y que el usuario dicte el suyo.`); return null })
const cierresP = conRep('Cierres express-historia', (fallos) => rol(directivaCierres(fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : ''),
  { agentType: 'historia-guionista', schema: S.cierres, phase: 'Guion', label: 'cierres-express' }),
  (r) => [...archivoEs(r, 'cierres.json'), ...(r.cierres.length < CIERRES_N ? [`faltan cierres: ${r.cierres.length} de ${CIERRES_N}`] : []),
    ...(r.elegibles.length < CIERRES_N ? [`solo ${r.elegibles.length} elegibles: reescribe ${(r.rechazadas || []).map((x) => x.id).join(', ')}`] : [])], 1)
  .catch((e) => { avisar(`AVISO: los cierres no salieron (${String(e.message).split('\n')[0]}): la parada ofrece el del guion (c1) y que el usuario dicte el suyo.`); return null })
const criticaP = rol(
  `MODO express-historia (${guia('video-critico', 'express-historia')}): TRABAJO = ${trabajo} · el hecho: «${tema}». UNA sola pasada. Lee ${trabajo}/guion.json, ${trabajo}/locucion.json y ${XH} digesto ${trabajo} (lo que se puede decir, con su respaldo y su corte). ` +
    'Coteja cada frase con lo verificado: lo que bloquea es lo que tu modo lista (afirmar de más, preliminar sin corte, sin atribuir, alarma, culpa, un menor, morbo, un cierre sin respaldo). Juzga la escena 1 como gancho (los otros candidatos se escriben a la vez que tú: no los esperes). ' +
    `Cada arreglo de texto, probado antes con ${XH} probar ${trabajo} --cambios '<JSON>' y devuelto con sus \`cambios\` y probado: true. Escribe ${trabajo}/critica.json. ` +
    'Retorno: {archivo, veredicto: pasa|corregir, puntajes, gancho_recomendado, faltas[]{escena, regla, gravedad: bloquea|mejora, problema, arreglo, cambios, probado}}.',
  { agentType: 'video-critico', schema: S.critica, phase: 'Crítica', label: 'critica-express' })
const [K, CI, C] = await Promise.all([ganchosP, cierresP, criticaP])
const GANCHOS = K ? K.ganchos : [], CIERRES = CI ? CI.cierres.filter((c) => CI.elegibles.includes(c.id)) : []
log(`Ganchos ${GANCHOS.length} · cierres ${CIERRES.length} elegibles · crítica ${C.veredicto}`)
let pendientes = (C.faltas || []).filter((x) => x.gravedad === 'bloquea')
if (pendientes.length) {
  log(`Crítica: ${pendientes.length} falta(s) que bloquean → una corrección del guionista.`)
  G = await conRep('Corrección express-historia', (fallos) => rol(guionista('CORRECCIÓN') +
    `MODO CORRECCIÓN: el guion ya existe; aplica SOLO estas faltas del crítico, cada una con ${XH} aplicar ${trabajo} --cambios '<sus cambios>' (restaura si el gate lo rechaza): ${JSON.stringify(pendientes)}. ` +
    `Si tocas la voz de la escena 1, actualiza g1 en ${trabajo}/ganchos.json y vuelve a correr ganchos --check; si tocas el cierre, c1 en ${trabajo}/cierres.json y cierres --opciones. Deja ${XH} guion ${trabajo} --check en 0. ` +
    (fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : '') +
    'Retorno: el mismo de MODO GUION.',
    { agentType: 'historia-guionista', schema: S.guion, phase: 'Crítica', label: 'correccion-express' }),
    (r) => r.gate !== 'ok' ? fallasDe(r, 'express_historia.py guion --check') : archivoEs(r, 'guion.json'), 1)
    .then((r) => { pendientes = []; return r })
    .catch((e) => { avisar(`AVISO: la corrección no se pudo aplicar (${String(e.message).split('\n')[0]}): las faltas quedan en la parada para que el usuario decida.`); return G })
}
const recomendado = C.gancho_recomendado || (K && K.recomendado) || G.gancho_del_guion || (GANCHOS[0] || {}).id || 'g1'
const base = { trabajo, tema, escenas: G.escenas, estimado_s: G.estimado_s,
  puntajes: C.puntajes, faltas_pendientes: pendientes, mejoras: (C.faltas || []).filter((x) => x.gravedad === 'mejora'),
  verificacion: V ? { central: V.central, foto: V.foto || null, preliminares: V.preliminares || [], corte: V.corte || null } : null }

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
  G = await conRep('Antes de la voz', (fallos) => rol(guionista('ANTES DE LA VOZ') +
    `MODO ANTES DE LA VOZ: el usuario eligió el gancho «${ganchoFinal}» y el cierre «${cierreFinal}» (un id de ganchos.json y de cierres.json, o el texto que dictó: entonces ponlo casi tal cual). ` +
    `Pon el gancho con ${XH} ganchos ${trabajo} --usar ${/^g\d+$/.test(ganchoFinal) ? ganchoFinal : '<id>'} (si dictó un texto, añádelo a ganchos.json como candidato «gu» sobre la misma foto y con el hecho central, y usa ese), pon el cierre con ${XH} cierres ${trabajo} --usar ${/^c\d+$/.test(cierreFinal) ? cierreFinal : '<id>'} (si dictó un texto: cierres --propio "<su texto>" con --forma, --mecanismo, --quien y --verbo que casen) y rehaz los captions desde ese cierre, con su «Datos a las HH:MM». Nada más cambia. ` +
    `Deja ${XH} guion ${trabajo} --check en 0. ` + (fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : '') +
    'Retorno: el mismo de MODO GUION.',
    { agentType: 'historia-guionista', schema: S.guion, phase: 'Antes de la voz', label: 'antes-de-la-voz' }),
    (r) => r.gate !== 'ok' ? fallasDe(r, 'express_historia.py guion --check') : archivoEs(r, 'guion.json'), 2)
}
return cerrar({ ...base, escenas: G.escenas, estimado_s: G.estimado_s, veredicto: 'listo_para_voz', etapa: 'voz',
  gancho: ganchoFinal, cierre: cierreFinal, elegido_por: ELIGE_USUARIO ? 'usuario' : 'critico', avisos: AVISOS_WF })
