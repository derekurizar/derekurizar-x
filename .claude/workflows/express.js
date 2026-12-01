export const meta = {
  name: 'express',
  description: 'Guion de /noticia-express: verifica un hecho que acaba de pasar (oficial + prensa), el director rellena la plantilla 3D de su tipo (sin constructor), el crítico lo revisa una vez y se detiene UNA sola vez para que el usuario elija gancho y cierre. 0 créditos.',
  whenToUse: 'Tras `video3d.py preparar <slug> --modo express`, `express.py evento` y `express.py plantilla`. args: {trabajo, tema, plantilla, gancho, cierre, auto, sin_verificar, notas, permitir_fallback}. Devuelve no_verificado (el hecho central no llega al mínimo: no hay video), sin_plantilla (el hecho no cabe en la plantilla), elegir_gancho_y_cierre (la única parada: reanuda con resumeFromRunId + args.gancho y args.cierre, repitiendo los demás args) o listo_para_voz. La voz, el render y la entrega los hace la sesión.',
  phases: [
    { title: 'Verificación', detail: 'dos historia-investigador en paralelo (fuentes oficiales · prensa) con express.py digesto y express.py leer (copia fechada de cada página); un historia-verificador cruza, marca lo preliminar con su hora de corte y deja express.py evento --check (NX1–NX6) en 0. Si el hecho central no tiene 1 fuente oficial o 2 medios de grupos distintos: no_verificado' },
    { title: 'Guion', detail: 'video3d-director en MODO express: rellena la plantilla de escenario (plantilla.json) sin briefs ni constructor; 5 ganchos sobre el mismo cuadro cero, guion --check (C3D1–C3D20, NX1–NX10) en 0, storyboard, hojas de escena y 5 cierres probados' },
    { title: 'Crítica', detail: 'video-critico en modo 3D · express, UNA pasada: lo dicho frente a lo verificado, lo preliminar con su corte, la atribución, lo sensible y lo dibujado; lo que bloquea vuelve al director una vez' },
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
if (!/^sesiones\/(video3d-[a-z0-9-]+|_fixture_express\/[a-z0-9_-]+)$/.test(trabajo)) throw new Error('args.trabajo debe ser sesiones/video3d-<slug> (la última línea de `python3 scripts/video3d.py preparar <slug> --modo express`).')
const tema = String(A.tema || '').trim()
if (!tema) throw new Error('args.tema: qué pasó, tal como lo dio el usuario.')
const plantilla = String(A.plantilla || '').trim()
if (!/^[a-z][a-z0-9-]*$/.test(plantilla)) throw new Error('args.plantilla: la plantilla de escenario que la sesión trajo con `python3 scripts/express.py plantilla <TRABAJO> <nombre>`.')
const notas = String(A.notas || '').trim()
const ELIGE_USUARIO = !A.auto   // regla de oro 11: el usuario elige gancho y cierre (aquí, en una sola parada); auto solo si él lo pide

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
  rechequeo: { type: 'object', required: ['items'], properties: { items: { type: 'array' } } },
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
    type: 'object', required: ['archivo', 'gate', 'fallas', 'escenas', 'estimado_s', 'briefs', 'ganchos', 'recomendado', 'cierres'],
    properties: { archivo: { type: 'string', pattern: 'guion\\.json$' }, gate: { type: 'string', enum: ['ok', 'falla'] },
      fallas: { type: 'array', items: { type: 'string' } }, escenas: { type: 'integer' }, estimado_s: { type: 'number' },
      storyboard: { type: 'string' }, briefs: { type: 'array', items: { type: 'object' } }, cabe: { type: 'boolean' }, nota: { type: 'string' },
      ganchos: { type: 'array', items: { type: 'object', required: ['id', 'familia', 'titular', 'voz'],
        properties: { id: { type: 'string' }, familia: { type: 'string' }, titular: { type: 'string' }, voz: { type: 'string' } } } },
      recomendado: { type: ['string', 'null'] }, gancho_del_guion: { type: ['string', 'null'] },
      cierres: { type: 'array', items: { type: 'object', required: ['id', 'forma', 'final'],
        properties: { id: { type: 'string' }, forma: { type: 'string' }, texto: { type: 'string' }, final: { type: 'string' } } } } },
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
  const investigar = (eje) => agentRol(
    `Eres investigador de una NOTICIA DE ÚLTIMA HORA (/noticia-express; lee referencias/roles/historia-investigador.md para el método: cita literal de una página guardada, primaria antes que prensa; aquí SIN fotos y sin encuadre.json: no corras historia.py digesto). TRABAJO = ${trabajo} · el hecho: «${tema}». ` +
      `Tu encargo, tus fuentes y las reglas están en python3 scripts/express.py digesto ${trabajo} --para investigador --eje ${eje}: síguelo. ` +
      (eje === 'oficial' ? 'Eje OFICIAL: lo que publicaron las instituciones (boletines, notas, comunicados), con su hora. ' : 'Eje PRENSA: medios de la lista, de grupos distintos, para lo que las instituciones aún no publican y para confirmar el hecho central. ') +
      `Lee cada página con python3 scripts/express.py leer <url> --trabajo ${trabajo} (nunca historia.py leer: sirve la versión guardada) y usa como \`archivo\` la copia fechada que imprime. Escribe ${trabajo}/hallazgos_${eje}.json. ` +
      'Retorno: {archivo, hechos (cuántos), cifras (cuántas), nota}.',
    { agentType: 'historia-investigador', schema: S.hallazgos, phase: 'Verificación', label: `investigador-${eje}` })
    .catch((e) => { avisar(`AVISO: el investigador del eje ${eje} no terminó (${String(e.message).split('\n')[0]}): el verificador trabaja con el otro eje.`); return null })
  const H = (await Promise.all(['oficial', 'prensa'].map(investigar))).filter(Boolean)
  if (!H.length) return { trabajo, tema, veredicto: 'no_verificado', etapa: 'verificacion', fallas: ['ningún investigador terminó: no hay con qué verificar el hecho'], avisos: AVISOS_WF }
  V = await conReparacion('Verificación', (fallos) => agentRol(
    `Eres el verificador de una NOTICIA DE ÚLTIMA HORA (/noticia-express; lee referencias/roles/historia-verificador.md para el método y sus cuatro veredictos; SIN fotos y sin encuadre.json). TRABAJO = ${trabajo} · el hecho: «${tema}». ` +
      `Tu encargo y las reglas (el mínimo para publicar, lo preliminar con su \`corte\`, las personas) están en python3 scripts/express.py digesto ${trabajo} --para verificador: síguelo. Parte de ${H.map((h) => rel(h.archivo)).join(' y ')}; lo que leas de más, con python3 scripts/express.py leer <url> --trabajo ${trabajo}. ` +
      `Escribe ${trabajo}/verificacion_nx.json y completa ${trabajo}/evento.json (\`central\` y \`personas\`; no toques \`inicio\`). Cierra con python3 scripts/historia.py hechos ${trabajo} --check --eje nx --sin-fotos y python3 scripts/express.py evento ${trabajo} --check en 0, y entonces corre python3 scripts/video3d.py datos ${trabajo} --sumar ${trabajo}/verificacion_nx.json. ` +
      'Si el hecho central no llega al mínimo (1 fuente oficial o 2 medios de grupos distintos), NO lo fuerces: devuelve gate «falla» con esa línea NX2. ' +
      (fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : '') +
      'Retorno: {archivo, gate: ok|falla, fallas[] (las líneas FALLA que queden), central, publicables (cuántos), preliminares[] (ids), corte (el último, AAAA-MM-DDTHH:MM o null), nota}.',
    { agentType: 'historia-verificador', schema: S.verificacion, phase: 'Verificación', label: 'verificador' }),
    // un hecho central que no alcanza no se «repara»: se devuelve tal cual (NX2) y el Workflow se detiene sin video
    (r) => r.gate === 'ok' || (r.fallas || []).some((x) => /NX2/.test(x)) ? archivoEs(r, 'verificacion_nx.json') : fallasDe(r, 'express.py evento --check'), 1)
  if (V.gate !== 'ok') return { trabajo, tema, veredicto: 'no_verificado', etapa: 'verificacion', fallas: V.fallas, nota: V.nota, avisos: AVISOS_WF }
  log(`Verificación: central ${V.central} · ${V.publicables || 0} dato(s) publicables · ${(V.preliminares || []).length} preliminar(es)${V.corte ? ` (corte ${V.corte})` : ''}`)
}

// ── 2. Guion: el director rellena la plantilla ───────────────────────────────
const DIRECTOR = `Eres el DIRECTOR de /video-3d en MODO express (lee referencias/roles/video3d-director.md y referencias/roles/video3d-director/express.md). TRABAJO = ${trabajo} · el hecho: «${tema}». ` +
  `Insumos: python3 scripts/video3d.py digesto ${trabajo} (el hecho, lo que se puede decir con su respaldo y su hora de corte) y ${trabajo}/plantilla.json (la plantilla «${plantilla}»: el guion modelo que rellenas). ` +
  (notas ? `PEDIDOS DEL USUARIO (mandan sobre tu criterio, dentro de la plantilla): «${notas}». ` : '')
const directivaGuion = (extra) => DIRECTOR +
  `MODO GUION EXPRESS, UNA SOLA PASADA: (1) copia plantilla.guion a ${trabajo}/guion.json y rellénalo (voz, titular, marcas, cifras con su \`cifra\`, lugares reales del hecho, \`aviso\`, \`corte_dice\`, \`caption\`, \`plantilla: "${plantilla}"\`), sin cambiar mundos, estilo, hora ni tomas y SIN briefs; ` +
  `(2) escribe ${trabajo}/ganchos.json con ${CANDIDATOS} candidatos de familias distintas que cambian SOLO el titular y la voz de la escena 1 (mismo evento 3D y misma cámara, ± 8 caracteres entre ellos) y déjalos en python3 scripts/video3d.py ganchos ${trabajo} --check; el guion lleva el que mejor cumple R1–R15; ` +
  `(3) itera con python3 scripts/video3d.py guion ${trabajo} --check hasta 0 fallas (C3D1–C3D20, NX1–NX10, V2–V5, H37, M3D; ${DURACION_MIN_S}–${DURACION_MAX_S} s estimados, ≤ ${TECHO_REAL_S} s con la voz real), luego python3 scripts/video3d.py storyboard ${trabajo} y python3 scripts/maqueta3d.py escena ${trabajo}/maqueta.json --hoja --salida ${trabajo}/escenas; mira la hoja; ` +
  `(4) escribe ${trabajo}/cierres.json con ${CIERRES_N} cierres (c1 = el del guion), cada uno probado en una copia con guion --check. ` +
  'Si el hecho NO cabe en la plantilla (pide un mundo o una pieza que no trae), no la fuerces: devuelve cabe: false y di por qué en nota. ' + (extra || '') +
  'Retorno: {archivo, gate: ok|falla, fallas[], escenas, estimado_s, storyboard, briefs: [], cabe, nota, ganchos[]{id, familia, titular, voz}, recomendado (id), gancho_del_guion (id), cierres[]{id, forma, texto, final}}.'
phase('Guion')
let G = await conReparacion('Guion express', (fallos) => agentRol(directivaGuion(fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : ''),
  { agentType: 'video3d-director', schema: S.guion, phase: 'Guion', label: 'guion-express' }),
  (r) => r.cabe === false ? [] : r.gate !== 'ok' ? fallasDe(r, 'video3d.py guion --check') :
    [...archivoEs(r, 'guion.json'), ...(r.briefs.length ? ['en express no hay briefs: cuenta con lo que trae la plantilla'] : []),
      ...(r.ganchos.length < CANDIDATOS ? [`faltan ganchos: ${r.ganchos.length} de ${CANDIDATOS}`] : []),
      ...(r.cierres.length < CIERRES_N ? [`faltan cierres: ${r.cierres.length} de ${CIERRES_N}`] : []),
      ...(!r.storyboard ? ['devuelve la ruta de la hoja del storyboard'] : [])], 2)
if (G.cabe === false) return { trabajo, tema, veredicto: 'sin_plantilla', etapa: 'guion', plantilla, nota: G.nota, avisos: AVISOS_WF }

// ── 3. Crítica: una pasada ───────────────────────────────────────────────────
phase('Crítica')
const C = await agentRol(
  `MODO 3D (${guia('video-critico', '3d')}), «Modo express»: TRABAJO = ${trabajo} · el hecho: «${tema}». UNA sola pasada. Lee ${trabajo}/guion.json, ${trabajo}/ganchos.json, python3 scripts/video3d.py digesto ${trabajo} (lo que se puede decir, con su respaldo y su corte) y UNA hoja por mundo en ${trabajo}/escenas/<tramo>/hoja_9x16.jpg. ` +
    'Coteja cada frase y cada cosa dibujada con lo verificado: lo que bloquea es lo que el modo express dice (afirmar de más, preliminar sin corte, sin atribuir, alarma, culpa, un menor, morbo, daños o víctimas dibujados sin hecho). ' +
    `Puntúa el guion y cada mundo de cerca en \`escenas[]\` (${PUNTAJES_ESCENA.join(', ')}; 1–5, con que_falta), recomienda UN gancho de los ${CANDIDATOS} (gancho_recomendado) y escribe las faltas con su arreglo exacto (de texto, marcas, cifras o cámara: nunca una pieza ni un mundo nuevo). Escribe ${trabajo}/critica.json. ` +
    'Retorno: {archivo, veredicto: pasa|corregir, puntajes, escenas[], gancho_recomendado, faltas[]{escena, mundo, regla, gravedad: bloquea|mejora, que, arreglo, probado}}.',
  { agentType: 'video-critico', schema: S.critica, phase: 'Crítica', label: 'critica-express' })
let pendientes = (C.faltas || []).filter((x) => x.gravedad === 'bloquea')
if (pendientes.length) {
  log(`Crítica: ${pendientes.length} falta(s) que bloquean → una corrección del director.`)
  G = await conReparacion('Corrección express', (fallos) => agentRol(DIRECTOR +
    `MODO CORRECCIÓN EXPRESS: el guion ya existe; aplica SOLO estas faltas del crítico, con su arreglo, sin salirte de la plantilla ni cambiar el evento del cuadro cero: ${JSON.stringify(pendientes)}. ` +
    `Si tocas la voz de la escena 1, actualiza los ${CANDIDATOS} ganchos; si tocas el cierre, los ${CIERRES_N} cierres. Deja python3 scripts/video3d.py guion ${trabajo} --check en 0, y storyboard y hojas al día. ` +
    (fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : '') +
    'Retorno: el mismo de MODO GUION EXPRESS (con ganchos y cierres al día).',
    { agentType: 'video3d-director', schema: S.guion, phase: 'Crítica', label: 'correccion-express' }),
    (r) => r.gate !== 'ok' ? fallasDe(r, 'video3d.py guion --check') : archivoEs(r, 'guion.json'), 1)
    .then((r) => { pendientes = []; return r })
    .catch((e) => { avisar(`AVISO: la corrección no se pudo aplicar (${String(e.message).split('\n')[0]}): las faltas quedan en la parada para que el usuario decida.`); return G })
}
const flojas = (C.escenas || []).filter((e) => PUNTAJES_ESCENA.some((k) => e[k] < PUNTAJE_ESCENA_MIN))
if (flojas.length) avisar(`AVISO: el crítico puntúa por debajo de ${PUNTAJE_ESCENA_MIN} ${flojas.map((e) => e.mundo).join(', ')}: la plantilla «${plantilla}» necesita trabajo (no se arregla en la corrida).`)
const recomendado = C.gancho_recomendado || G.recomendado || G.gancho_del_guion || (G.ganchos[0] || {}).id || null
const base = { trabajo, tema, plantilla, escenas: G.escenas, estimado_s: G.estimado_s, storyboard: G.storyboard,
  puntajes: C.puntajes, escenas_mundo: C.escenas || [], faltas_pendientes: pendientes, mejoras: (C.faltas || []).filter((x) => x.gravedad === 'mejora'),
  verificacion: V ? { central: V.central, preliminares: V.preliminares || [], corte: V.corte || null } : null }

// ── 4. La única parada, o antes de la voz ────────────────────────────────────
const gancho = String(A.gancho || '').trim(), cierre = String(A.cierre || '').trim()
if (ELIGE_USUARIO && !(gancho && cierre)) {
  return { ...base, veredicto: 'elegir_gancho_y_cierre', etapa: 'parada',
    ganchos: G.ganchos, gancho_del_guion: G.gancho_del_guion || null, recomendado, cierres: G.cierres, cierre_del_guion: 'c1', avisos: AVISOS_WF }
}
const ganchoFinal = gancho || G.gancho_del_guion || recomendado, cierreFinal = cierre || 'c1'
if ((ganchoFinal && ganchoFinal !== G.gancho_del_guion) || cierreFinal !== 'c1') {
  phase('Antes de la voz')
  G = await conReparacion('Antes de la voz', (fallos) => agentRol(DIRECTOR +
    `MODO ANTES DE LA VOZ: el usuario eligió el gancho «${ganchoFinal}» y el cierre «${cierreFinal}» (un id de ${trabajo}/cierres.json, o el texto que dictó: entonces ponlo tal cual). ` +
    `Pon el gancho con python3 scripts/video3d.py ganchos ${trabajo} --usar ${/^g\d+$/.test(ganchoFinal) ? ganchoFinal : '<id>'} (si dictó un texto, escríbelo en la escena 1 sin cambiar su evento ni su cámara), pon el cierre en la escena de cierre (\`texto\` y \`final\`) y rehaz los captions desde ese cierre, con su hora de corte. Nada más cambia. ` +
    `Deja python3 scripts/video3d.py guion ${trabajo} --check en 0 y el storyboard al día. ` + (fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : '') +
    'Retorno: el mismo de MODO GUION EXPRESS.',
    { agentType: 'video3d-director', schema: S.guion, phase: 'Antes de la voz', label: 'antes-de-la-voz' }),
    (r) => r.gate !== 'ok' ? fallasDe(r, 'video3d.py guion --check') : archivoEs(r, 'guion.json'), 2)
}
return { ...base, escenas: G.escenas, estimado_s: G.estimado_s, storyboard: G.storyboard, veredicto: 'listo_para_voz', etapa: 'voz',
  gancho: ganchoFinal, cierre: cierreFinal, elegido_por: ELIGE_USUARIO ? 'usuario' : 'critico', avisos: AVISOS_WF }
