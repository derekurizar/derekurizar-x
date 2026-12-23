export const meta = {
  name: 'plano',
  description: 'El paso «Plano» de la mesa de archivo vertical: el video-realizador escribe plano.json (qué pieza entra con cada oración) y deja `plano --check` en 0.',
  whenToUse: 'Tras `<flujo>.py tiempos` con la voz real y antes de `grabar`, en todo video con "realizacion": "mesa". args: {trabajo, notas, sin_juez, sin_constructor, sin_pasos, permitir_fallback}. Si la falla está solo dentro de un tablero, prueba el arreglo de pasos (probar → aplicar → tiempos) y, si pasa, sigue al juez (pasos en el retorno). Devuelve plano_listo o plano_pendiente + fallas y la nota del último intento (con requiere: retoque_guion y escenas si la falla dentro del tablero sigue), y juez (lo que unos ojos frescos vieron en la hoja de golpes).',
  phases: [
    { title: 'Plano', detail: 'video-realizador: plano.json desde el digesto (video.py plano --digesto): el cuadro 0 con sujeto, una pieza por oración con su `dice`, mesas con `titulo`, los tableros solos, la jerarquía de personas con sus alegatos atribuidos; baja los recursos que falten; gate video.py plano --check --hoja (MV1–MV26; el cuadro 0 a sangre con la foto del gancho, MV22) y su RETORNO; ≤ 2 reparaciones' },
    { title: 'Pasos', detail: 'm387: si lo único que falla está dentro de un tablero (requiere retoque_guion), el realizador propone el arreglo de pasos (orden de la voz, un paso por oración larga, sin tocar ninguna voz), lo prueba con <flujo>.py probar y, si pasa, aplicar + tiempos + plano --check en 0, y sigue al juez; si no, plano_pendiente con requiere: retoque_guion. args.sin_pasos lo salta' },
    { title: 'Constructor', detail: 'OPCIONAL y acotado: si el realizador dejó briefs (≤ 2) —la mesa necesita una pieza que su catálogo no tiene (motor «mesa»: un objeto, una animación, una cifra, una gráfica) o la maqueta 3D algo de su vocabulario—, un mesa-constructor (mesa_modulo.py check → registrar) o un maqueta-constructor (maqueta_modulo.py) lo escribe UNA vez, y el realizador lo usa (una vuelta). args.sin_constructor lo salta' },
    { title: 'Juez', detail: 'historia-oyente en modo plano (sonnet): lee plano.md, la hoja de golpes, y mira las mesas ya dibujadas (plano --mirar) como quien ve el video por primera vez, y anota dónde la pantalla adelanta, contradice o no acompaña a la voz, o dónde una pieza se corta, se tapa o no se lee; lo que bloquea vuelve al realizador UNA vez (m183). args.sin_juez lo salta' },
  ],
}

// Guías: referencias/roles/video-realizador.md (núcleo y modos) y, para la sesión, referencias/flujo-mesa.md. Los gates viven en scripts/video_hf.py (MV1–MV26,
// sobre los datos: nunca sobre píxeles) y scripts/mesa.py.

// ── Argumentos ───────────────────────────────────────────────────────────────
const A = typeof args === 'string' ? { trabajo: args } : (args || {})
const trabajo = String(A.trabajo || '').replace(/\/+$/, '')
if (!/^sesiones\/[a-z0-9_-]+(\/[a-z0-9_-]+){0,2}$/.test(trabajo)) throw new Error('args.trabajo debe ser el TRABAJO del video (sesiones/<slug> o sesiones/<serie>/parte-N), ya con su voz y sus tiempos.')
const notas = String(A.notas || '').trim()
const BRIEFS_MAX = 2   // la fase del constructor: a lo más dos briefs por video (mesa o maqueta), una sola vez cada uno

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
  plano: {
    type: 'object', required: ['archivo', 'gate', 'fallas', 'piezas', 'recursos'],
    properties: { archivo: { type: 'string', pattern: 'plano\\.json$' }, gate: { type: 'string', enum: ['ok', 'falla'] },
      fallas: { type: 'array', items: { type: 'string' } }, piezas: { type: 'integer' }, archivo_real: { type: 'integer' },
      recursos: { type: 'array', items: { type: 'string' } }, nota: { type: 'string' },
      // lo que la mesa o la maqueta 3D no saben dibujar: {motor: "mesa"|"maqueta", tipo_sugerido, clase, que_se_ve, datos|parametros, frase (, escala)}
      briefs: { type: 'array', items: { type: 'object' } } },
  },
  modulo: {
    type: 'object', required: ['tipo', 'clase', 'check', 'registrado', 'reutilizado'],
    properties: { tipo: { type: 'string' }, clase: { type: 'string' }, modulo: { type: 'string' }, check: { type: 'string', enum: ['ok', 'falla'] },
      registrado: { type: 'boolean' }, reutilizado: { type: 'boolean' }, fallas: { type: 'array', items: { type: 'string' } },
      ejemplo: { type: 'object' }, nucleo: { type: 'array', items: { type: 'string' } } },
  },
  pasos: {
    type: 'object', required: ['archivo', 'gate', 'fallas', 'piezas', 'recursos', 'pasos'],
    properties: { archivo: { type: 'string', pattern: 'plano\\.json$' }, gate: { type: 'string', enum: ['ok', 'falla'] },
      fallas: { type: 'array', items: { type: 'string' } }, piezas: { type: 'integer' }, archivo_real: { type: 'integer' },
      recursos: { type: 'array', items: { type: 'string' } }, nota: { type: 'string' },
      pasos: { type: 'object', required: ['probado', 'aplicado'], properties: { probado: { type: 'boolean' }, aplicado: { type: 'boolean' },
        cambios: { type: 'array' }, escenas_cambiadas: { type: 'array', items: { type: 'integer' } }, voces_cambiadas: { type: 'integer' } } } },
  },
  juez: {
    type: 'object', required: ['archivo', 'entendi', 'desajustes'],
    properties: { archivo: { type: 'string', pattern: 'juez_plano\\.json$' }, entendi: { type: 'string' },
      desajustes: { type: 'array', items: { type: 'object', required: ['tiempo', 'dice', 'clase', 'gravedad', 'problema'],
        properties: { tiempo: { type: 'string' }, dice: { type: 'string' }, pieza: { type: 'string' },
          clase: { type: 'string', enum: ['adelanta', 'contradice', 'ajena', 'pantalla', 'vacio', 'repite', 'cortada', 'golpe'] },
          gravedad: { type: 'string', enum: ['bloquea', 'mejora'] }, problema: { type: 'string' } } } } },
  },
}
const rel = (p) => String(p || '').replace(/^\.\//, '').replace(/^.*?\/(?=sesiones\/)/, '')

phase('Plano')
// El realizador lee su núcleo y SOLO los archivos de su modo (referencias/roles/video-realizador/): escribir el plano
// entero es un modo; arreglar uno que ya existe (una reparación del gate, el juez, lo construido, una nota del usuario)
// es otro, que no vuelve a leer cómo se escribe un plano. Antes cada llamada leía la guía entera y flujo-mesa.md.
const GUIA_REALIZADOR = { plano: guia('video-realizador', 'plano', 'piezas'), corregir: guia('video-realizador', 'corregir', 'piezas') }
const directiva = (fallos, corrige) => `Eres el REALIZADOR del video vertical: ${GUIA_REALIZADOR[(notas || corrige || fallos.length) ? 'corregir' : 'plano']}. TRABAJO = ${trabajo}. ` +
  `Insumo: python3 scripts/video.py plano ${trabajo} --digesto. ` +
  (notas
    ? `MODO corregir · RETOQUE: ${trabajo}/plano.json ya existe y el usuario pidió esto: ${notas}. Cambia solo lo que piden esas notas y lo que el gate exija por ellas. `
    : (corrige || fallos.length)
      ? `MODO corregir: ${trabajo}/plano.json ya existe; consérvalo y arregla solo lo que se te pide abajo. `
      : `MODO plano: escribe ${trabajo}/plano.json (si ya existe, consérvalo y arregla solo lo que el gate marque). `) +
  `Corre python3 scripts/video.py plano ${trabajo} --check --hoja hasta que no quede ninguna falla. No edites código ni cambies el guion ni la voz. ` +
  `Devuelve el RETORNO del gate, recursos (los ids que bajaste), nota y briefs (≤ ${BRIEFS_MAX}: {motor: "mesa"} una pieza que la mesa no sabe dibujar y su catálogo no tiene —python3 scripts/mesa_modulo.py catalogo --para realizador—, o {motor: "maqueta"} lo que una maqueta 3D necesitaría; vacío si nada).` +
  (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : '')
const validarPlano = (x) => [...(rel(x.archivo) !== `${trabajo}/plano.json` ? [`archivo debe ser ${trabajo}/plano.json`] : []), ...(x.gate !== 'ok' ? (x.fallas.length ? x.fallas : ['el gate falló sin detalle: corre video.py plano --check y copia sus líneas FALLA']) : [])]
// m319: una falla MV2/MV8 dentro de una mesa de tablero (entre dos pasos de su animación ya aprobada) la marca el gate con
// «[tablero E<n>: requiere retoque_guion]» (video_hf.TABLERO_GUION): el realizador no la arregla; no se gastan reparaciones
const MARCA_GUION = /\[tablero E(\d+): requiere retoque_guion\]/
const delGuion = (x) => (x && x.gate !== 'ok' ? (x.fallas || []).filter((f) => MARCA_GUION.test(f)) : [])
// m290: el bucle de reparación propio (no conReparacion): guarda el ÚLTIMO intento del realizador, que sí terminó, para
// devolver su nota y sus fallas reales en vez de «el realizador no terminó»
let ultimo = null
let r = null
for (let intento = 0, fallos = []; intento <= 2; intento++) {
  const x = await agentRol(directiva(fallos), { agentType: 'video-realizador', schema: S.plano, phase: 'Plano', label: intento ? `plano-reparacion-${intento}` : 'plano' })
    .catch((e) => { avisar(`AVISO: el realizador no terminó (${String(e.message).split('\n')[0]})`); return null })
  if (!x) break
  ultimo = x
  fallos = validarPlano(x)
  if (!fallos.length) { r = x; break }
  if (delGuion(x).length) { avisar(`plano: ${delGuion(x).length} falla(s) dentro de un tablero: las arregla el guion, no el plano (sin gastar reparaciones).`); break }
  avisar(`plano: ${fallos.length} fallo(s)${intento < 2 ? ` → reparación ${intento + 1}/2` : ''}:\n - ${fallos.join('\n - ')}`)
}
// ── Pasos del tablero (m387): si lo único que falla está dentro de un tablero (m319) y el arreglo es de pasos —ponerlos en
// el orden en que la voz los dice y uno por oración larga—, el realizador lo propone, lo prueba con `probar` (en una copia)
// y, si pasa, lo aplica con `aplicar`, rehace `tiempos` y deja el plano en 0; entonces sigue al juez. Ninguna voz cambia.
// Si probar lo rechaza o el arreglo tocaría una voz, no aplica nada y queda requiere: "retoque_guion" como antes.
let pasos = null
const soloTablero = (x) => x && x.gate !== 'ok' && delGuion(x).length && validarPlano(x).every((f) => MARCA_GUION.test(f))
if (!r && soloTablero(ultimo) && !A.sin_pasos) {
  phase('Pasos')
  const fallasTab = delGuion(ultimo)
  const escenasTab = [...new Set(fallasTab.map((f) => Number(f.match(MARCA_GUION)[1])))]
  const x = await agentRol(
    `Eres el REALIZADOR del video vertical: ${GUIA_REALIZADOR.corregir}. TRABAJO = ${trabajo}. ` +
      `ARREGLO DE PASOS DEL TABLERO (m387): ${trabajo}/plano.json ya existe y solo falla dentro del tablero de ${escenasTab.map((n) => 'E' + n).join(', ')}: ${fallasTab.join(' · ')}. ` +
      `Eso no se arregla en el plano sino en los pasos de la animación de esa escena del guion. Propón el cambio MÍNIMO de sus pasos: en el orden en que la voz los dice y un paso por cada oración larga que hoy no tiene el suyo; ` +
      `NUNCA cambies una voz (texto, narración, promesa, cierre): la voz ya está grabada. El script es el del flujo con probar (el «tipo» de ${trabajo}/video.json: historia o serie → historia.py, explica → explica.py, los demás → video.py; el formato de --cambios en su probar --help). ` +
      `1) python3 scripts/<flujo>.py probar ${trabajo} --cambios '<cambios>' (una copia: el TRABAJO no se toca). 2) Solo si sale 0: python3 scripts/<flujo>.py aplicar ${trabajo} --cambios '<los mismos>' y python3 scripts/<flujo>.py tiempos ${trabajo}. ` +
      `3) python3 scripts/video.py plano ${trabajo} --check --hoja hasta 0 fallas (arregla en el plano solo lo que el cambio movió). Si probar lo rechaza dos veces o el arreglo pide cambiar una voz, NO apliques nada y explícalo en nota. ` +
      'Devuelve el RETORNO del gate, recursos, nota y pasos {probado (probar salió 0), aplicado, cambios (los que diste a probar), escenas_cambiadas, voces_cambiadas (deben ser 0)}.',
    { agentType: 'video-realizador', schema: S.pasos, phase: 'Pasos', label: 'plano-pasos' })
    .catch((e) => { avisar(`AVISO: el arreglo de pasos no terminó (${String(e.message).split('\n')[0]}).`); return null })
  if (x) {
    pasos = x.pasos || null
    if (pasos && pasos.aplicado && (pasos.voces_cambiadas || 0) > 0) avisar(`AVISO: el arreglo de pasos cambió ${pasos.voces_cambiadas} voz(ces): revisa con <flujo>.py voz --pendientes antes de grabar.`)
    if (pasos && pasos.aplicado && !validarPlano(x).length) { r = x; ultimo = x; avisar(`plano: arreglo de pasos probado y aplicado en ${escenasTab.map((n) => 'E' + n).join(', ')} (${(pasos.escenas_cambiadas || []).join(', ') || '—'}); plano en 0 → juez.`) }
    else { if (x.archivo) ultimo = x; avisar(`plano: el arreglo de pasos no dejó el plano en 0 (${pasos && pasos.probado ? 'probar pasó' : 'probar no pasó'}${pasos && pasos.aplicado ? ', aplicado' : ''}): ${x.nota || 'sin nota'}`) }
  }
}
if (!r && ultimo) avisar('AVISO: el plano no dejó el gate en 0; queda el último intento del realizador (su nota y sus fallas van en el retorno).')
// ── Constructor (opcional, acotado): cada brief del realizador (≤ BRIEFS_MAX) → un módulo de la mesa (mesa-constructor) o
// del vocabulario de la maqueta 3D (maqueta-constructor), UNA vez; luego el realizador los usa en una sola vuelta ──
let construidos = []
if (r && (r.briefs || []).length && !A.sin_constructor) {
  phase('Constructor')
  const briefs = r.briefs.slice(0, BRIEFS_MAX)
  if (r.briefs.length > BRIEFS_MAX) avisar(`AVISO: ${r.briefs.length} briefs del realizador; se construyen solo los ${BRIEFS_MAX} primeros.`)
  const hechos = await parallel(briefs.map((b, j) => () => {
    const mesa = String(b.motor || '').toLowerCase() !== 'maqueta' && !b.escala
    const prompt = mesa
      ? `Eres el CONSTRUCTOR de la mesa de archivo (lee referencias/roles/mesa-constructor.md). BRIEF del realizador de ${trabajo}: ${JSON.stringify(b)}. ` +
        'Mira primero si el catálogo ya lo tiene (python3 scripts/mesa_modulo.py catalogo) o si el motor ya lo hace con una opción de las piezas de siempre (referencias/flujo-mesa.md § 3c); si no, escribe el módulo y su ficha en video/mesa/modulos/, deja python3 scripts/mesa_modulo.py check <id> en 0, mira UNA vez su hoja y regístralo con mesa_modulo.py registrar <id>. ' +
        'Retorno: {tipo (el id), clase, modulo, check, registrado, reutilizado, fallas[], ejemplo (el golpe listo: {tipo: "modulo", modulo, datos}), nucleo[]}.'
      : `Eres el CONSTRUCTOR de la maqueta 3D (lee referencias/roles/maqueta-constructor.md). BRIEF del realizador de ${trabajo}: ${JSON.stringify(b)}. ` +
        'Mira primero si el catálogo ya lo tiene (python3 scripts/maqueta3d.py catalogo --para realizador --escala <escala>); si no, escribe el módulo y su ficha, deja python3 scripts/maqueta_modulo.py check <clase>/<tipo> en 0, mira UNA vez su hoja y regístralo con maqueta_modulo.py registrar. ' +
        'Retorno: {tipo, clase, modulo, check, registrado, reutilizado, fallas[], ejemplo, nucleo[]}.'
    return agentRol(prompt, { agentType: mesa ? 'mesa-constructor' : 'maqueta-constructor', schema: S.modulo, phase: 'Constructor', label: `constructor-${j + 1}` })
      .then((x) => (x ? { ...x, brief: b } : null))
      .catch((e) => { avisar(`AVISO: el constructor ${j + 1} no terminó (${String(e.message).split('\n')[0]}); el plano queda sin esa pieza.`); return null })
  }))
  for (const c of hechos.filter(Boolean)) {
    if ((c.nucleo || []).length) avisar(`NÚCLEO (${c.tipo}): ${c.nucleo.join(' · ')}`)
    if (c.check === 'ok' && (c.registrado || c.reutilizado)) construidos.push(c)
    else avisar(`AVISO: el constructor no dejó un tipo usable para «${(c.brief || {}).frase || c.tipo}» (${(c.fallas || []).join('; ') || c.check}).`)
  }
  if (construidos.length) {
    const lista = construidos.map((c) => `«${c.tipo}» (${c.clase}; ejemplo ${JSON.stringify(c.ejemplo || {})}) para la frase «${(c.brief || {}).frase || ''}»`).join('; ')
    const r3 = await conReparacion('plano (constructor)', (fallos) => agentRol(directiva(fallos, true) +
      ` CONSTRUCTOR: tus briefs ya existen en el catálogo: ${lista}. Úsalos en las mesas de esas frases si de verdad las cuentan mejor; cambia solo esas mesas y deja el gate en 0. No pidas más briefs.`,
    { agentType: 'video-realizador', schema: S.plano, phase: 'Constructor', label: 'plano-construido' }), validarPlano, 1)
      .catch((e) => { avisar(`AVISO: el realizador no dejó el gate en 0 con lo construido (${String(e.message).split('\n')[0]}); queda el plano anterior.`); return null })
    if (r3) r = r3
  }
}
const construido = construidos[0] || null

// ── Juez del plano (m183): el oyente y el crítico juzgaron el guion ANTES de la voz, con la pantalla de las escenas;
// el dibujo final es este plano y nadie lo había visto con ojos frescos. Un oyente (sonnet) lee la hoja de golpes y lo
// que bloquea (la pantalla adelanta, contradice o no tiene que ver con la voz) vuelve al realizador UNA sola vez. ──
let juez = null, corregidos = []
if (r && r.gate === 'ok' && !A.sin_juez) {
  phase('Juez')
  juez = await agentRol(
    `Eres el OYENTE INGENUO en MODO PLANO, el juez del plano (${guia('historia-oyente', 'plano')}). TRABAJO = ${trabajo}. ` +
      `Lee ${trabajo}/plano.md (la hoja de golpes: por oración de la voz, el golpe de arriba y lo que entra en pantalla) y mira las mesas ya dibujadas: python3 scripts/video.py plano ${trabajo} --mirar. ` +
      `Anota los desajustes (adelanta, contradice, ajena, pantalla: bloquean; vacio, repite, cortada, golpe: mejora) con la fila, la frase literal y la pieza; si no hay, lista vacía. ` +
      `Escribe ${trabajo}/juez_plano.json. Retorno: {archivo, entendi, desajustes[]{tiempo, dice, pieza, clase, gravedad, problema}}.`,
    { agentType: 'historia-oyente', schema: S.juez, phase: 'Juez', label: 'juez-plano' })
    .catch((e) => { avisar(`AVISO: el juez del plano no terminó (${String(e.message).split('\n')[0]}); el plano queda como lo dejó el gate.`); return null })
  const bloquean = juez ? juez.desajustes.filter((x) => x.gravedad === 'bloquea') : []
  if (juez) log(`Juez del plano: ${bloquean.length} desajuste(s) que bloquean · ${juez.desajustes.length - bloquean.length} mejora(s)`)
  if (bloquean.length) {
    const r2 = await conReparacion('plano (juez)', (fallos) => agentRol(directiva(fallos, true) +
      ` JUEZ DEL PLANO: un espectador que solo vio la hoja de golpes encontró esto; corrige SOLO estas filas en ${trabajo}/plano.json (otra pieza, otro golpe de arriba o mover la pieza a la oración que la nombra), sin tocar el resto, y deja el gate en 0: ${JSON.stringify(bloquean)}.`,
    { agentType: 'video-realizador', schema: S.plano, phase: 'Juez', label: 'plano-corrige' }), validarPlano, 1)
      .catch((e) => { avisar(`AVISO: el realizador no dejó el gate en 0 tras el juez (${String(e.message).split('\n')[0]}): revisa ${trabajo}/juez_plano.json y relanza con args.notas.`); return null })
    if (r2) { r = r2; corregidos = bloquean.map((x) => x.tiempo) }
  }
}

// m319: lo que solo arregla el guion (un hueco o un texto sin tiempo dentro de un tablero): la escena y el pedido
const guion = delGuion(r ? null : ultimo)
const escenasGuion = [...new Set(guion.map((f) => Number(f.match(MARCA_GUION)[1])))]
return {
  ...(escenasGuion.length ? { requiere: 'retoque_guion', escenas: escenasGuion,
    retoque: `Dentro del tablero de ${escenasGuion.map((n) => 'E' + n).join(', ')} queda un hueco o un texto sin tiempo entre dos pasos de su animación: ` +
      'el guion acerca los pasos a la voz (o parte la escena) con un retoque; luego `tiempos` y otra vez este Workflow.' } : {}),
  pasos: pasos ? { probado: !!pasos.probado, aplicado: !!pasos.aplicado, escenas_cambiadas: pasos.escenas_cambiadas || [], cambios: pasos.cambios || [] } : null,
  juez: juez ? { archivo: `${trabajo}/juez_plano.json`, entendi: juez.entendi, desajustes: juez.desajustes, corregidos } : null,
  veredicto: r && r.gate === 'ok' ? 'plano_listo' : 'plano_pendiente',
  archivo: `${trabajo}/plano.json`,
  hoja: `${trabajo}/plano.md`,
  piezas: (r || ultimo) ? (r || ultimo).piezas : null,
  archivo_real: (r || ultimo) ? (r || ultimo).archivo_real : null,
  recursos: (r || ultimo) ? ((r || ultimo).recursos || []) : [],
  construido: construido ? { tipo: construido.tipo, clase: construido.clase, check: construido.check, registrado: !!construido.registrado, reutilizado: !!construido.reutilizado, nucleo: construido.nucleo || [] } : null,
  construidos: construidos.map((c) => ({ tipo: c.tipo, clase: c.clase, registrado: !!c.registrado, reutilizado: !!c.reutilizado, motor: String((c.brief || {}).motor || 'mesa') })),
  // m290: sin plano en 0, la nota y las fallas del último intento (el realizador explica ahí qué cambio hace falta)
  nota: (r || ultimo) ? ((r || ultimo).nota || '') : '',
  fallas: r ? r.fallas : ultimo ? validarPlano(ultimo) : ['el realizador no terminó: corre python3 scripts/video.py plano <TRABAJO> --check'],
  avisos: AVISOS_WF,
}
