export const meta = {
  name: 'historia',
  description: 'Guion de /historia y de cada parte de /serie: editor → investigador ⇢ verificador por eje → consolidar → ganchos → selección → guionista (narración de corrido, luego escenas) → oyente → crítico (≤ 2 pasadas) → animador. 0 créditos.',
  whenToUse: 'Sin args.gancho se detiene con veredicto elegir_gancho (el usuario elige; la sesión corre `ganchos --elegir` y reanuda con resumeFromRunId y args.gancho o args.gancho_usuario); con el guion aprobado devuelve 5 cierres para el usuario (también en retoque si el guion aún no tiene cierre elegido). Con desde: encuadre y sin gancho elegido por el usuario corre Ganchos y Selección y se detiene en elegir_gancho. args.auto deja la recomendación del crítico. Tras `historia.py preparar`. args: {trabajo, tema, angulo, desde: encuadre|ganchos|guion|retoque, notas, hasta: consolidar, serie, permitir_fallback}. Si el crítico no aprueba tras 2 pasadas devuelve veredicto corregir + faltas_pendientes (no falla). La voz, los tiempos, el plano y el render los hace la sesión después. Detalle: .claude/commands/historia.md y serie.md.',
  phases: [
    { title: 'Encuadre', detail: 'historia-editor: encuadre.json con la pregunta central, el protagonista, las revelaciones (lo que el video paga y el gancho no dice), fotos_clave (la primera es la imagen del protagonista), el arco, tres actos (planteamiento, nudo, desenlace) con la espina (detonante, punto medio, clímax, resolución), 2–6 hilos (lo que la historia abre), personajes con su presentación, 2–5 periodos que reparten 2–3 ejes de investigación, paleta, no_afirma y lo sensible (justicia); gate historia.py encuadre --check. En desde: encuadre, re-encuadra una cronología ya verificada' },
    { title: 'Investigación', detail: 'un historia-investigador por eje en paralelo: hechos con fecha y cita literal del texto guardado (historia.py leer: HTML, PDF o Wayback), cifras, frases literales y fotos candidatas → hallazgos_<eje>.json' },
    { title: 'Verificación', detail: 'un historia-verificador por eje en cuanto su investigador termina: segunda fuente independiente por hecho; cuatro veredictos (confirmado | una_fuente | en_disputa | no_confirmado) y tipo_hecho (acto | alegato | estimacion | opinion); fechas en conflicto, estado actual de los casos, fotos con licencia (historia.py foto; la og:image de las notas leídas con --de-fuente; la del protagonista con --protagonista) → verificacion_<eje>.json; gate historia.py hechos --check (H1–H3, H7, H12); si ninguna muestra al protagonista, un verificador la baja antes de los ganchos' },
    { title: 'Premisas', detail: 'historia-editor: tras verificar, historia.py premisas --check (H34): lo que el encuadre daba por hecho (espina, hilos, actos, personajes, revelaciones, fotos clave) y la verificación descartó sale del encuadre; si no hay, termina en una llamada' },
    { title: 'Reparto', detail: '/serie modo caso: tras consolidar, el editor reparte los ids de hechos, cifras y citas por parte (serie.columna, partes[].tema/hechos/obligatorio, serie.fuera) y pasa serie.py plan --check (SE10–SE11)' },
    { title: 'Ganchos', detail: 'video-gancho en modo historia: consolidar (cronología y base) y 5 candidatos de familias de historia (resultado, paradoja, contraste, misterio, personaje, lugar, pregunta, escala), todos con la foto del protagonista a sangre y sin adelantar una revelación; gate historia.py ganchos --check (R1–R9, H10, H12, H13)' },
    { title: 'Selección', detail: 'video-critico en modo selección: en silencio y con la voz; puntúa silencio, reserva (no regala una revelación), tension, alineacion, honestidad, novedad; ganador y segundo en seleccion.json; si ninguno llega a 3, video-gancho rehace una vez' },
    { title: 'Guion', detail: 'historia-guionista: ganchos --usar → PRIMERO guion.narracion (el texto corrido de cada acto, 320–400 palabras ≈ 150 s; historia.py narracion --check: conectores, ≤ 4 «según», personajes presentados, hilos pagados o declarados) → DESPUÉS las escenas sin cambiar una palabra (acto en cada una, rótulo en la primera de los actos 2 y 3, secuencias de voz, foto, cita, tarjeta, golpe, explica, giro en el nudo, cierre legado, captions); gate historia.py guion --check (H3–H20 + V1–V5, V9, F1–F8) y su línea RETORNO; en retoque aplica las notas del usuario y conserva las voces' },
    { title: 'Oyente', detail: 'historia-oyente (sonnet): primero la narración de corrido (como quien oye un documental con los ojos cerrados) y luego la voz escena por escena con lo que hay en pantalla (digesto --para oyente); oyente.json con de qué es la historia, qué prometió y qué dio, confusiones, saltos, repeticiones y preguntas sin responder; vuelve a correr tras cada corrección y tras las mejoras' },
    { title: 'Crítica', detail: 'video-critico en modo historia: gancho, tensión (la espina entera y en orden), claridad e hilo (personajes presentados, hilos pagados o declarados), flujo (la narración de corrido se oye como una sola voz, no como tarjetas leídas), precisión (lo una_fuente con la fuente en pantalla, ≤ 4 «según»), cierre; resuelve (bloquea) o justifica cada confusión, salto y pregunta sin responder del oyente; lo que bloquea vuelve al guionista (los arreglos probados, tal cual con historia.py aplicar), ≤ 2 vueltas (1 en retoque), desde la 2 y en retoque ACOTADAS (solo bloquea lo que cambió, lo pendiente, H-C5 o un puntaje ≤ 2); si la última solo bloquea con arreglos probados, se aplican y queda aprobado (aprobado_por: arreglos_probados); con «pasa», el guionista aplica las mejoras (también las de voz), repasa el gate y el oyente las vuelve a oír (se revierte solo la escena que confunde; una de precisión se queda)' },
    { title: 'Cierres', detail: 'el guionista escribe 5 cierres (cierres.json, F1–F9 con cierres --check; c1 = el del guion aprobado) y prueba cada uno puesto en el guion con el gate completo (cierres --opciones); en una parte de /serie que no es la última, los 5 de forma puente (SE6); vuelven solo los elegibles, para que el usuario elija antes de la voz (cierres --usar o --propio)' },
    { title: 'Animación', detail: 'video-animador por cada escena explica con animacion null (solo si el crítico aprueba): reusa del catálogo o escribe video/animaciones/<id>.js, --check, --registrar y --asignar' },
  ],
}

// Guías: referencias/flujo-historia.md, referencias/roles/historia-{editor,investigador,verificador,guionista}.md y el
// «Modo historia» de referencias/roles/video-{gancho,critico,animador}.md. Los agentes escriben su artefacto COMPLETO en
// <trabajo>/ y devuelven aquí un resumen validado por schema; los gates de contenido viven en scripts/historia.py
// (H1–H14, que llama a video.py para V1–V5, V9 y F1–F8). FAMILIAS, VISUALES, TIPOS y PUNTAJES son espejos literales de
// scripts/historia.py (los vigila scripts/check_workflows.py, W12). Modo retoque (args.desde = "retoque" + args.notas): las
// fases 1–5 se saltan y el guionista aplica las notas del usuario sobre el guion aprobado conservando las voces grabadas.

const TIPOS = ['gancho', 'tarjeta', 'golpe', 'definicion', 'adivina', 'mapa', 'ranking', 'escala', 'tiempo', 'explica', 'foto', 'cita', 'capitulo', 'red', 'vias', 'lupa', 'deptos', 'pagina', 'cortina', 'archivo', 'bandos']
const FAMILIAS = ['resultado', 'paradoja', 'contraste', 'misterio', 'personaje', 'lugar', 'pregunta', 'escala']
const VISUALES = ['foto']
const PUNTAJES = ['gancho', 'tension', 'claridad', 'flujo', 'precision', 'cierre', 'recompensa']
const REGLA_DE = { gancho: 'H-C1', tension: 'H-C2', claridad: 'H-C3', flujo: 'H-C4', precision: 'H-C5', cierre: 'H-C6', recompensa: 'H-C7' }
const EJES_MIN = 2, EJES_MAX = 3, HECHOS_MIN = 6
const ACTOS = 3, PERIODOS_MIN = 2, PERIODOS_MAX = 5, HILOS_MIN = 2, HILOS_MAX = 6, PERSONAJES_MAX = 12
const PALABRAS_MIN = 320, PALABRAS_MAX = 400, SEGUN_MAX = 4   // W12: PALABRAS y SEGUN_MAX_VIDEO de historia.py
// /serie (scripts/serie.py): la investigación compartida admite más ejes (toda la serie) y cada parte (≈ 90 s) menos palabras
const EJES_MAX_SERIE = 5, PALABRAS_SERIE_MIN = 190, PALABRAS_SERIE_MAX = 250   // W12: EJES_MAX_SERIE y PALABRAS_SERIE de historia.py
const RESUMEN_EXTRA_S = 30, RESUMEN_EXTRA_PAL = 72   // W12: SE14, la última parte suma el resumen de la serie (historia.aplicar_formato)
const PALABRAS_CASO_MIN = 290, PALABRAS_CASO_MAX = 350   // W12: FORMATOS['historia-caso'].PALABRAS de historia.py
const CANDIDATOS = 5, CIERRES_N = 5, GANCHO_USUARIO = 'gu', DURACION_MAX_S = 180
// 2026-12-05 (usuario): una serie va en 2–3 partes de hasta 3 min y sus partes no van a YouTube; el objetivo de cada parte
// llega en args.serie.objetivo_s (lo imprime `serie.py parte`) y de él salen sus palabras (video.rangos_parte)
const PARTE_SERIE_MAX_S = 180, PALABRAS_POR_MIN = 145   // W12: PARTE_SERIE_MAX_S y PALABRAS_POR_MIN de video.py
const VUELTAS_CRITICA = 2, PUNTAJE_MIN = 3

// ── Argumentos ───────────────────────────────────────────────────────────────
const A = typeof args === 'string' ? { trabajo: args } : (args || {})
const trabajo = String(A.trabajo || '').replace(/\/+$/, '')
if (!/^sesiones\/(historia-[a-z0-9-]+|serie-[a-z0-9-]+(\/parte-[1-8])?|_fixture_historia\/[a-z0-9_-]+|_fixture_serie\/[a-z0-9_-]+(\/parte-[1-8])?)$/.test(trabajo)) throw new Error('args.trabajo debe ser sesiones/historia-<slug> (la última línea que imprime `python3 scripts/historia.py preparar "<tema>"`) o, en /serie, sesiones/serie-<slug> (la investigación) o sesiones/serie-<slug>/parte-N (una parte).')
const tema = String(A.tema || '').trim()
if (!tema) throw new Error('args.tema: el tema de la historia, tal como lo dio el usuario.')
// desde: "" (todo) · "encuadre" (re-encuadre por actos de una cronología ya verificada → Guion) · "guion" (salta a Guion) ·
// "retoque" (guion aprobado y con voz: aplica args.notas conservando las voces)
const DESDE = String(A.desde || '')
if (!['', 'encuadre', 'ganchos', 'guion', 'retoque'].includes(DESDE)) throw new Error('args.desde: "encuadre" (re-encuadrar por actos una cronología verificada), "ganchos" (/serie: una parte sobre la investigación compartida, salta a los ganchos), "guion" (saltar al guion) o "retoque" (guion.json aprobado en TRABAJO + args.notas con lo que pidió el usuario).')
const RETOQUE = DESDE === 'retoque', REENCUADRE = DESDE === 'encuadre', DESDE_GUION = DESDE === 'guion', DESDE_GANCHOS = DESDE === 'ganchos'
// /serie: hasta: "consolidar" = la investigación compartida (encuadre con el plan de partes + verificación) y se detiene;
// serie = {partes: M} en la investigación o {parte: N, de: M, titulo, siguiente} en una parte
const HASTA = String(A.hasta || '')
if (!['', 'consolidar'].includes(HASTA)) throw new Error('args.hasta: "consolidar" (la investigación compartida de /serie) o nada.')
const SERIE = A.serie && typeof A.serie === 'object' ? A.serie : null
const PARTE = SERIE && SERIE.parte ? SERIE : null
if (HASTA && !(SERIE && SERIE.partes)) throw new Error('args.hasta: "consolidar" es de /serie: pasa args.serie = {partes: 2–3, objetivo_s, caso?} (una serie anterior al 2026-12-05: 3–5, 3–8 con caso: true, sin objetivo_s).')
if (DESDE_GANCHOS && !PARTE) throw new Error('args.desde: "ganchos" es de una parte de /serie: pasa args.serie = {parte, de, titulo, siguiente}.')
const ULTIMA_PARTE = !!(PARTE && PARTE.de && PARTE.parte === PARTE.de)   // SE14: lleva el resumen de la serie (+30 s ≈ 72 palabras, m132)
// una parte de serie nueva (2026-12-05): sus rangos salen de su objetivo, como en video.rangos_parte
const LARGA = !!(PARTE && Number(PARTE.objetivo_s) > 0), OBJ_PARTE = LARGA ? Number(PARTE.objetivo_s) : 0
const DURO_PARTE = LARGA ? Math.min(Math.round(OBJ_PARTE * 1.2), PARTE_SERIE_MAX_S) : 0
const TOPE_PAL = Math.round((PARTE_SERIE_MAX_S - 10) * PALABRAS_POR_MIN / 60)
const W_PARTE = OBJ_PARTE * PALABRAS_POR_MIN / 60
const P_MIN = LARGA ? Math.round(W_PARTE * 0.87) : PARTE ? (PARTE.caso ? PALABRAS_CASO_MIN : PALABRAS_SERIE_MIN) : PALABRAS_MIN
const P_MAX = LARGA ? Math.min(TOPE_PAL, Math.min(Math.round(W_PARTE * 1.13), TOPE_PAL) + (ULTIMA_PARTE ? RESUMEN_EXTRA_PAL : 0))
  : (PARTE ? (PARTE.caso ? PALABRAS_CASO_MAX : PALABRAS_SERIE_MAX) : PALABRAS_MAX) + (ULTIMA_PARTE ? RESUMEN_EXTRA_PAL : 0)
const OBJ_S = LARGA ? OBJ_PARTE + (ULTIMA_PARTE ? RESUMEN_EXTRA_S : 0) : (PARTE ? (PARTE.caso ? 130 : 90) : 150) + (ULTIMA_PARTE ? RESUMEN_EXTRA_S : 0)
const DURACION_MAX_EF = LARGA ? PARTE_SERIE_MAX_S : DURACION_MAX_S
const DURACION_PARTE = LARGA ? `≈ ${OBJ_PARTE} s (${Math.round(OBJ_PARTE * 0.8)}–${DURO_PARTE}${ULTIMA_PARTE ? `, +${RESUMEN_EXTRA_S} s del resumen sin pasar de ${PARTE_SERIE_MAX_S}` : ''}; una parte larga: va a TikTok, Instagram y Facebook, nunca a YouTube)`
  : PARTE && PARTE.caso ? '≈ 130 s (115–150)' : '≈ 90 s (75–110)'
// en modo caso, ≥ 8 hechos por cada 130 s de parte (SE10, serie.minimo_escalado)
const OBJ_SERIE = SERIE && Number(SERIE.objetivo_s) > 0 ? Number(SERIE.objetivo_s) : 0
const HECHOS_CASO = OBJ_SERIE ? Math.max(8, Math.ceil(8 * OBJ_SERIE / 130)) : 8
const EJES_MAX_EF = SERIE && SERIE.partes ? EJES_MAX_SERIE : EJES_MAX
// SE21 (2026-12-06): la parte 1 dice tras la promesa qué cuenta cada parte (serie.py parte → args.serie.temario)
const TEMARIO_SERIE = PARTE && Array.isArray(PARTE.temario) && PARTE.parte === 1 ? ` TEMARIO DE LA SERIE (SE21): la escena 3, justo después de la promesa, lleva \`temario_serie: true\` y su voz dice, en ≤ 28 palabras (≈ 9 s), cuántas partes son y qué cuenta cada una: ${PARTE.temario.map((p) => `${p.n === 1 ? 'hoy' : `en la ${['', '', 'segunda', 'tercera'][p.n] || p.n}`}, «${p.titulo || ''}» (${p.pregunta || ''})`).join('; ')}. Una palabra del título o la pregunta de cada parte; sin cifras ni años; «hoy», nunca «en la primera parte»; sin «vas a ver» ni «te cuento». Esa escena va en la narración como las demás (en su acto 1); la lista de las partes la dibuja el script (no va en el plano). Varía la forma (no siempre «Son tres partes»).` : ''
const MODO_SERIE = SERIE ? ` MODO SERIE (lee «Modo serie» en tu guía y referencias/flujo-serie.md): ${PARTE ? `esta es la PARTE ${PARTE.parte} de ${PARTE.de} («${PARTE.titulo || ''}»), ${PARTE.caso ? `${DURACION_PARTE}; modo caso: cuenta con detalle los hechos que se le repartieron, ≥ 60 % de ellos citados por id en sus escenas, y nada de lo que se reparte a partes siguientes: SE12` : DURACION_PARTE}, contada sola (nada de «como vimos»), solo lo que su periodo cubre; ${PARTE.parte < PARTE.de ? `cierre con forma «puente»: la pregunta que abre la parte ${PARTE.parte + 1} («${(PARTE.siguiente || {}).titulo || ''}»), sin anunciarla en la frase final («en la próxima parte»: P2); DESPUÉS, en cierre.invitacion (aparte de cierre.texto y de la narración), una oración que pide seguir la cuenta y dice qué cuenta la parte ${PARTE.parte + 1}: «Sígueme: en la ${['', '', 'segunda', 'tercera', 'cuarta', 'quinta', 'sexta', 'séptima', 'octava'][PARTE.parte + 1] || ''} parte te cuento …» (SE9: ≤ 18 palabras, sin cifras ni revelaciones); los hilos que siguen abiertos van con pasa_a: ${PARTE.parte + 1}` : 'es la ÚLTIMA: todos los hilos se pagan o se declaran sin respuesta; sin cierre.invitacion'}; captions ${LARGA ? 'de TikTok, Instagram y Facebook (sin caption.shorts: las partes no van a YouTube) ' : ''}que abren con «Serie · Parte ${PARTE.parte} de ${PARTE.de}: <título>»${LARGA ? '' : ` y el título de Shorts con «(${PARTE.parte}/${PARTE.de})»`}${PARTE.parte > 1 ? '; TikTok, Instagram y Facebook llevan además una línea que manda al inicio («¿Llegaste por aquí? La Parte 1 está fijada en mi perfil.»)' : ''} (SE8).${TEMARIO_SERIE}` : `la investigación compartida de una serie de ${SERIE.partes} partes.`}` : ''
const notas = String(A.notas || '').trim()
// angulo: lo que el usuario pidió para esta historia (el enfoque, el gancho); manda sobre el criterio de cada agente
const angulo = String(A.angulo || '').trim()
const ANGULO = angulo ? ` ÁNGULO Y PEDIDOS DEL USUARIO (mandan sobre tu criterio): «${angulo}».` : ''
if (RETOQUE && !notas) throw new Error('args.notas: en modo retoque, lo que pidió el usuario (cambiar el gancho por g3, reescribir la escena 7, otro cierre, quitar la cita de la 10…).')
// VUELTAS = correcciones que el crítico puede pedir; el crítico pasa VUELTAS + 1 veces, es decir VUELTAS_CRITICA
// (crítica → corrección → crítica acotada). Antes eran 3 pasadas de opus por corrida (2026-11-14).
const VUELTAS = VUELTAS_CRITICA - 1

const ELIGE_USUARIO = !(A.auto || !!A.fixture)   // sin args.auto, el usuario elige gancho y cierre
// Quién eligió el gancho o el cierre del TRABAJO (video.eleccion_gancho / eleccion_cierre: guion.json o ganchos/cierres.json):
// imprime {id, elegido_por, recomendado} o {} si nadie eligió. Lo corre el agente; el Workflow no lee archivos.
const ELECCION = (que) => `python3 -c "import sys, json; sys.path.insert(0, 'scripts'); import video; print(json.dumps(video.eleccion_${que}('${trabajo}')))"`
const ELEGIDO_USUARIO = ['usuario', 'propio']   // con args.auto queda «critico»: sin auto, eso no cuenta como elección del usuario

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

// ── Schemas de retorno ───────────────────────────────────────────────────────
const S = {
  cierres: {
    type: 'object', required: ['archivo', 'gate', 'fallas', 'candidatos', 'elegibles'],
    properties: {
      archivo: { type: 'string', pattern: 'cierres\\.json$' }, gate: { type: 'string', enum: ['ok', 'falla'] },
      fallas: { type: 'array', items: { type: 'string' } },
      candidatos: { type: 'array', items: { type: 'object', required: ['id', 'tipo', 'forma', 'final'],
        properties: { id: { type: 'string' }, tipo: { type: 'string' }, forma: { type: 'string' }, final: { type: 'string' } } } },
      // lo que dice `cierres --opciones` (el gate completo con cada cierre puesto): ids elegibles y las rechazadas con su falla
      elegibles: { type: 'array', items: { type: 'string' } },
      rechazadas: { type: 'array', items: { type: 'object', required: ['id', 'falla'], properties: { id: { type: 'string' }, falla: { type: 'string' } } } },
    },
  },
  rechequeo: { type: 'object', properties: { items: { type: 'array' } } },   // lo pide el bloque común; aquí no se usa
  encuadre: {
    type: 'object', required: ['archivo', 'pregunta', 'protagonista', 'revelaciones', 'fotos_clave', 'arco', 'actos', 'espina', 'hilos', 'personajes', 'periodos', 'ejes', 'paleta', 'justicia'],
    properties: {
      archivo: { type: 'string', pattern: 'encuadre\\.json$' }, pregunta: { type: 'string' }, arco: { type: 'string' },
      protagonista: { type: 'array', items: { type: 'string' } },
      revelaciones: { type: 'array', items: { type: 'string' } }, fotos_clave: { type: 'array', items: { type: 'string' } },
      actos: { type: 'array', items: { type: 'string' } },                      // los 3 títulos, en orden
      espina: { type: 'object', required: ['detonante', 'punto_medio', 'climax', 'resolucion'],
        properties: { detonante: { type: 'string' }, punto_medio: { type: 'string' }, climax: { type: 'string' }, resolucion: { type: 'string' } } },
      hilos: { type: 'array', items: { type: 'string', pattern: '^h\\d+$' } },   // los ids
      personajes: { type: 'array', items: { type: 'string' } },                 // los nombres
      periodos: { type: 'array', items: { type: 'string' } }, ejes: { type: 'array', items: { type: 'string', pattern: '^[a-z]{2,6}$' } },
      paleta: { type: 'string' }, justicia: { type: 'boolean' },
      gancho_elegido_por: { type: ['string', 'null'] },   // solo en re-encuadre (m431)
    },
  },
  hallazgos: {
    type: 'object', required: ['eje', 'archivo', 'hechos', 'cifras', 'citas', 'fotos'],
    properties: {
      eje: { type: 'string' }, archivo: { type: 'string', pattern: 'hallazgos_[a-z]+\\.json$' },
      hechos: { type: 'integer' }, cifras: { type: 'integer' }, citas: { type: 'integer' }, fotos: { type: 'integer' },
      huecos: { type: 'array', items: { type: 'string' } },
    },
  },
  verificacion: {
    type: 'object', required: ['eje', 'archivo', 'gate', 'confirmados', 'una_fuente', 'en_disputa', 'descartados', 'fotos'],
    properties: {
      eje: { type: 'string' }, archivo: { type: 'string', pattern: 'verificacion_[a-z]+\\.json$' },
      gate: { type: 'string', enum: ['ok', 'falla'] }, fallas: { type: 'array', items: { type: 'string' } },
      confirmados: { type: 'integer' }, una_fuente: { type: 'integer' }, en_disputa: { type: 'integer' }, descartados: { type: 'integer' },
      fotos: { type: 'integer' }, casos: { type: 'integer' }, protagonista: { type: 'integer' },
    },
  },
  ganchos: {
    type: 'object', required: ['archivo', 'gate', 'hechos', 'candidatos', 'intentos'],
    properties: {
      archivo: { type: 'string', pattern: 'ganchos\\.json$' }, gate: { type: 'string', enum: ['ok', 'falla'] },
      fallas: { type: 'array', items: { type: 'string' } }, hechos: { type: 'integer' },
      candidatos: {
        type: 'array',
        items: { type: 'object', required: ['id', 'familia', 'visual', 'pantalla'],
          properties: { id: { type: 'string' }, familia: { type: 'string', enum: FAMILIAS }, visual: { type: 'string', enum: VISUALES }, pantalla: { type: 'string' } } },
      },
      intentos: { type: 'integer' },
    },
  },
  seleccion: {
    type: 'object', required: ['archivo', 'ganador', 'segundo', 'puntajes', 'por_que', 'faltas'],
    properties: {
      archivo: { type: 'string', pattern: 'seleccion\\.json$' },
      ganador: { type: ['string', 'null'] }, segundo: { type: ['string', 'null'] }, puntajes: { type: 'object' }, por_que: { type: 'string' },
      faltas: { type: 'array', items: { type: 'object', required: ['candidato', 'regla', 'problema', 'arreglo'],
        properties: { candidato: { type: 'string' }, regla: { type: 'string' }, problema: { type: 'string' }, arreglo: { type: 'string' } } } },
    },
  },
  guion: {
    type: 'object', required: ['archivo', 'gate', 'escenas', 'tipos', 'actos', 'rotulos', 'palabras', 'segun', 'hilos_pagados', 'hilos_fuera', 'estimado_s', 'explica_sin_animacion'],
    properties: {
      archivo: { type: 'string', pattern: 'guion\\.json$' }, gate: { type: 'string', enum: ['ok', 'falla'] },
      fallas: { type: 'array', items: { type: 'string' } }, escenas: { type: 'integer' },
      tipos: { type: 'array', items: { type: 'string', enum: TIPOS } }, capitulos: { type: 'integer' }, estimado_s: { type: 'number' },
      actos: { type: 'integer' }, rotulos: { type: 'integer' }, palabras: { type: 'integer' }, segun: { type: 'integer' },
      hilos_pagados: { type: 'integer' }, hilos_fuera: { type: 'integer' }, secuencias: { type: 'integer' },
      explica_sin_animacion: { type: 'array', items: { type: 'integer' } },
      voces_cambiadas: { type: 'array', items: { type: 'integer' } },
      cierre_elegido_por: { type: ['string', 'null'] },   // solo en retoque (m384): sin cierre elegido, el retoque termina con los 5
      // un arreglo del crítico que el gate rechaza: se aplica lo más cercano que pasa y se devuelve aquí (no en silencio)
      arreglos_rechazados: { type: 'array', items: { type: 'object', required: ['n', 'falla'], properties: { n: { type: 'integer' }, falla: { type: 'string' } } } },
    },
  },
  mejoras: {
    type: 'object', required: ['archivo', 'gate', 'escenas', 'tipos', 'actos', 'palabras', 'segun', 'estimado_s', 'explica_sin_animacion', 'aplicadas', 'no_aplicadas'],
    properties: {
      archivo: { type: 'string', pattern: 'guion\\.json$' }, gate: { type: 'string', enum: ['ok', 'falla'] },
      fallas: { type: 'array', items: { type: 'string' } }, escenas: { type: 'integer' },
      tipos: { type: 'array', items: { type: 'string', enum: TIPOS } }, capitulos: { type: 'integer' }, estimado_s: { type: 'number' },
      actos: { type: 'integer' }, rotulos: { type: 'integer' }, palabras: { type: 'integer' }, segun: { type: 'integer' },
      hilos_pagados: { type: 'integer' }, hilos_fuera: { type: 'integer' }, secuencias: { type: 'integer' },
      explica_sin_animacion: { type: 'array', items: { type: 'integer' } },
      voces_cambiadas: { type: 'array', items: { type: 'integer' } },
      aplicadas: { type: 'array', items: { type: 'integer' } },
      no_aplicadas: { type: 'array', items: { type: 'object', required: ['n', 'motivo'], properties: { n: { type: 'integer' }, motivo: { type: 'string' } } } },
    },
  },
  critica: {
    type: 'object', required: ['archivo', 'vuelta', 'veredicto', 'puntajes', 'faltas'],
    properties: {
      archivo: { type: 'string', pattern: 'critica\\.json$' }, vuelta: { type: 'integer' }, veredicto: { type: 'string', enum: ['pasa', 'corregir'] },
      puntajes: { type: 'object', required: PUNTAJES, properties: Object.fromEntries(PUNTAJES.map((k) => [k, { type: 'integer', minimum: 1, maximum: 5 }])) },
      bloqueantes: { type: 'integer' }, mejoras: { type: 'integer' },
      faltas: { type: 'array', items: { type: 'object', required: ['regla', 'gravedad', 'problema', 'arreglo'],
        properties: { n: { type: 'integer' }, escena: { type: ['integer', 'null'] }, regla: { type: 'string', pattern: '^H-C[1-6]$' }, gravedad: { type: 'string', enum: ['bloquea', 'mejora'] }, problema: { type: 'string' }, arreglo: { type: 'string' },
          // el arreglo de texto ya pasó por historia.py probar (narracion + guion --check); false = el gate lo rechaza
          probado: { type: 'boolean' },
          // los mismos cambios que pasó a probar: el guionista los aplica tal cual con historia.py aplicar
          cambios: { type: 'array', items: { type: 'object' } } } } },
      // escena: null + pregunta = una pregunta_sin_responder del oyente descartada con motivo
      oyente_descartadas: { type: 'array', items: { type: 'object', required: ['escena', 'motivo'], properties: { escena: { type: ['integer', 'null'] }, pregunta: { type: 'string' }, motivo: { type: 'string' } } } },
    },
  },
  oyente: {
    type: 'object', required: ['archivo', 'de_que', 'promesa', 'confusiones', 'saltos', 'repeticiones', 'pregunta_sin_responder'],
    properties: {
      archivo: { type: 'string', pattern: 'oyente\\.json$' }, de_que: { type: 'string' },
      promesa: { type: 'object', required: ['me_prometio', 'me_dio'], properties: { me_prometio: { type: 'string' }, me_dio: { type: 'string' } } },
      confusiones: { type: 'array', items: { type: 'object', required: ['escena', 'cita_de_la_voz', 'que_no_entendi'],
        properties: { escena: { type: 'integer' }, cita_de_la_voz: { type: 'string' }, que_no_entendi: { type: 'string' } } } },
      saltos: { type: 'array', items: { type: 'object', required: ['de', 'a', 'por_que'], properties: { de: { type: 'integer' }, a: { type: 'integer' }, por_que: { type: 'string' } } } },
      repeticiones: { type: 'array', items: { type: 'string' } },
      pregunta_sin_responder: { type: 'array', items: { type: 'string' } },
    },
  },
  animacion: {
    type: 'object', required: ['id', 'archivo', 'check', 'reutilizada'],
    properties: {
      id: { type: 'string', pattern: '^[a-z0-9]+(-[a-z0-9]+)*$' }, archivo: { type: 'string' }, check: { type: 'string', enum: ['ok', 'falla'] },
      fallas: { type: 'array', items: { type: 'string' } }, lecturas: { type: 'integer' }, vueltas: { type: 'integer' }, reutilizada: { type: 'boolean' },
    },
  },
}

const rel = (p) => String(p || '').replace(/^\.\//, '').replace(/^.*?\/(?=sesiones\/)/, '')
const fallasDe = (r, gate) => (r.fallas && r.fallas.length) ? r.fallas : [`el gate \`${gate}\` falló sin detalle: córrelo y copia sus líneas FALLA`]

// En retoque y en desde: guion las fases 1–5 no corren (el gancho ya está en guion.json o en seleccion.json y la cronología
// en historia.json); en desde: encuadre corre solo la fase 1 en modo re-encuadre
let ENC = null, ver = [], K = { candidatos: [] }, SEL = { ganador: null, segundo: null, por_que: `${DESDE}: el gancho ya estaba elegido (seleccion.json)`, faltas: [] }
const directivaEncuadre = REENCUADRE
  ? `RE-ENCUADRE (lee «Re-encuadre» en referencias/roles/historia-editor.md): ${trabajo}/encuadre.json ya existe y la cronología está verificada: lee SOLO python3 scripts/historia.py digesto ${trabajo} --para editor. ` +
    `Conserva tema, slug, pregunta, protagonista, revelaciones, fotos_clave, arco, ejes, paleta, dominios_propios, sensibles y no_afirma; renombra capitulos → periodos (y ejes[].capitulos → ejes[].periodos) y AÑADE actos, espina, hilos y personajes. Lo que el digesto lista en «Premisas que la verificación tumbó» NO se conserva: quita ese nombre de donde aparezca (H34; python3 scripts/historia.py premisas ${trabajo} --check en 0). ` +
    `Al final corre ${ELECCION('gancho')} y añade a tu retorno gancho_elegido_por = su elegido_por (null si imprime {}): sin gancho elegido el Workflow se detiene a que el usuario elija (m431). `
  : (angulo ? `${ANGULO} El encuadre (pregunta, actos, ejes, revelaciones) sigue ese ángulo; una cifra que el usuario pide para el gancho NO va en revelaciones (H13 vetaría sus dígitos). ` : '') +
    `Escribe ${trabajo}/encuadre.json: pregunta central, protagonista (1–3 nombres con que se nombra a quien protagoniza: la marca, la persona, la empresa; el gancho lo nombra), ` +
    `revelaciones (3–5 frases: lo que el video revela y el gancho NO puede decir —la respuesta a la pregunta, de qué está hecho, quién lo hizo, cómo terminó— con sus números tal cual: el gate veta esos dígitos en el gancho), ` +
    `fotos_clave (2–4 imágenes que la historia necesita; la PRIMERA es siempre la del protagonista: el producto, el edificio, la persona), arco (el que le toca a ESTA historia; abierto), ` +
    `${PERIODOS_MIN}–${PERIODOS_MAX} periodos (el reparto de los ejes entre investigadores, cada uno con su pregunta), ${EJES_MIN}–${EJES_MAX} ejes con id de 2–6 letras y sus periodos, paleta del tema, dominios_propios (también el sitio de la marca), no_afirma y sensibles. `
const directivaPlan = SERIE && SERIE.partes
  ? ` PLAN DE LA SERIE (SE1, SE2): además escribe en encuadre.json serie = {partes: [${SERIE.partes} × {n, titulo (≤ 6 palabras), pregunta (la que abre esa parte), periodo {desde, hasta} (AAAA o AAAA-MM: los hechos de esa parte; las partes van en orden y no se pisan), actos (3, como arriba pero de la parte), espina (4 puntos de la parte), hilos (2–4 ids de la parte), revelaciones (2–3 que paga ESA parte), puente (la pregunta que deja abierta y abre la parte siguiente; la última: null)}]}. La parte N+1 abre con el puente de la N. Los ejes cubren TODA la serie (hasta ${EJES_MAX_SERIE}). Corre python3 scripts/serie.py plan ${trabajo} --check hasta 0 fallas.`
    + (SERIE.caso ? ` MODO CASO (/serie … caso; SE10–SE11; lee «Modo caso» en referencias/flujo-serie.md): las partes van por TEMA, no solo por periodo (los periodos pueden pisarse). serie.columna = los temas del caso en orden (cómo se descubrió, cómo cobraban, quiénes eran, la plaza, la caída, el juicio, lo que quedó…); cada parte lleva tema (uno de la columna) y hechos = [los ids de hechos, cifras y citas que cuenta ESA parte, ≥ ${HECHOS_CASO} hechos; un id en una sola parte] y obligatorio = [los que no pueden faltar]; serie.fuera = {id: motivo} para lo que no entra. ≥ 85 % de lo publicable repartido. Las partes duran ${OBJ_SERIE ? `≈ ${OBJ_SERIE} s (hasta ${PARTE_SERIE_MAX_S})` : '≈ 130 s (115–150)'}.` : '')
  : ''
const directivaActos = `ACTOS (la espina del documental): actos = exactamente ${ACTOS} {n, nombre: planteamiento | nudo | desenlace, titulo (≤ 4 palabras: es el rótulo), periodo, que_cuenta, termina_en}; ` +
  `espina = {detonante (acto 1), punto_medio (acto 2), climax (acto 2 o 3), resolucion (acto 3)} cada uno {frase, acto, ejes}; hilos = ${HILOS_MIN}–${HILOS_MAX} preguntas que la historia abre y debe pagar o declarar sin respuesta {id: h1…, pregunta, eje}; ` +
  `personajes = ≤ ${PERSONAJES_MAX} {nombre, alias[], presentacion (≤ 8 palabras: quién es), tipo (persona|institucion), cargo (≤ 28 caracteres, va en su tarjeta), bando (acusado|investigador|juez|otro)} sin el protagonista: cada persona que la voz nombra necesita retrato (H22). Corre python3 scripts/historia.py encuadre ${trabajo} --check hasta 0 fallas. ` +
  `Retorno: actos (los 3 títulos), espina (las 4 frases), hilos (los ids), personajes (los nombres), periodos (los títulos).`
if (!RETOQUE && !DESDE_GUION && !DESDE_GANCHOS) {
// ── 1. Encuadre ──────────────────────────────────────────────────────────────
phase('Encuadre')
ENC = await conReparacion('Encuadre', (fallos) => agentRol(
  `Eres el editor de /historia (lee referencias/roles/historia-editor.md). TRABAJO = ${trabajo} · tema: «${tema}».${MODO_SERIE} ` + directivaEncuadre + directivaActos + directivaPlan +
    (fallos.length ? ` REPARACIÓN: tu retorno anterior falló: ${fallos.join('; ')}.` : ''),
  { agentType: 'historia-editor', schema: S.encuadre, phase: 'Encuadre', label: REENCUADRE ? 'editor-reencuadre' : 'editor' }),
(r) => [
  ...(rel(r.archivo) !== `${trabajo}/encuadre.json` ? [`archivo debe ser ${trabajo}/encuadre.json`] : []),
  ...(r.actos.length !== ACTOS ? [`${r.actos.length} actos (van exactamente ${ACTOS}: planteamiento, nudo, desenlace)`] : []),
  ...(['detonante', 'punto_medio', 'climax', 'resolucion'].filter((k) => !String(r.espina[k] || '').trim()).map((k) => `espina.${k} vacío`)),
  ...(r.hilos.length < HILOS_MIN || r.hilos.length > HILOS_MAX ? [`${r.hilos.length} hilos (van ${HILOS_MIN}–${HILOS_MAX})`] : []),
  ...(r.personajes.length > PERSONAJES_MAX ? [`${r.personajes.length} personajes (van ≤ ${PERSONAJES_MAX})`] : []),
  ...(r.periodos.length < PERIODOS_MIN || r.periodos.length > PERIODOS_MAX ? [`${r.periodos.length} periodos (van ${PERIODOS_MIN}–${PERIODOS_MAX})`] : []),
  ...(r.ejes.length < EJES_MIN || r.ejes.length > EJES_MAX_EF ? [`${r.ejes.length} ejes (van ${EJES_MIN}–${EJES_MAX_EF})`] : []),
  ...(new Set(r.ejes).size !== r.ejes.length ? ['ids de eje repetidos'] : []),
  ...(!r.protagonista.some((x) => x.trim()) ? ['protagonista vacío (el nombre de la marca, la persona o la empresa)'] : []),
  ...(r.revelaciones.length < 3 || r.revelaciones.length > 5 ? [`${r.revelaciones.length} revelaciones (van 3–5: lo que el video paga y el gancho no dice)`] : []),
  ...(!r.fotos_clave.some((x) => x.trim()) ? ['fotos_clave vacío (la primera es la imagen del protagonista)'] : []),
], 1)
log(`Encuadre: «${ENC.pregunta}» · arco ${ENC.arco} · actos ${ENC.actos.join(' / ')} · espina ${ENC.espina.detonante} → ${ENC.espina.punto_medio} → ${ENC.espina.climax} → ${ENC.espina.resolucion} · hilos ${ENC.hilos.join(', ')} · ejes ${ENC.ejes.join(', ')} · paleta ${ENC.paleta}${ENC.justicia ? ' · justicia' : ''}`)
}
// m431: un re-encuadre de una parte sin gancho elegido por el usuario (ni args.gancho) NO salta los ganchos: corre
// Ganchos y Selección y se detiene en elegir_gancho (antes el guionista escribía su propio gancho: rompía la regla 11).
// La investigación no se repite. Al reanudar (resumeFromRunId + args.gancho) sigue de largo como siempre.
const SIN_GANCHO = REENCUADRE && ELIGE_USUARIO && !!ENC && !ELEGIDO_USUARIO.includes(ENC.gancho_elegido_por)
if (SIN_GANCHO) avisar(`Re-encuadre sin gancho elegido por el usuario (${ENC.gancho_elegido_por || 'ninguno'}): corren Ganchos y Selección y el usuario elige (m431).`)
if (!RETOQUE && !DESDE_GUION && (!REENCUADRE || SIN_GANCHO)) {
if (!DESDE_GANCHOS && !REENCUADRE) {   // una parte de /serie usa la investigación compartida (ya verificada); el re-encuadre, la suya

// ── 2–3. Investigación ⇢ Verificación (pipeline por eje) ─────────────────────
const verificaciones = await pipeline(ENC.ejes,
  (eje) => conReparacion(`investigación ${eje}`, (fallos) => agentRol(
    `Eres el investigador del eje «${eje}» de la historia «${tema}» (lee referencias/roles/historia-investigador.md). TRABAJO = ${trabajo}.${ANGULO} ` +
      `Insumo: python3 scripts/historia.py digesto ${trabajo} --para investigador --eje ${eje}. Guarda cada fuente con python3 scripts/historia.py leer <url>; ` +
      `escribe ${trabajo}/hallazgos_${eje}.json (ids ${eje}-h01, ${eje}-c01, ${eje}-q01, ${eje}-f01).` +
      (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
    { agentType: 'historia-investigador', schema: S.hallazgos, phase: 'Investigación', label: `investiga-${eje}` }),
  (r) => [...(r.eje !== eje ? [`eje ${r.eje} ≠ ${eje}`] : []), ...(r.hechos < 2 ? [`solo ${r.hechos} hechos: busca más (≥ 2 por eje)`] : [])], 1),
  (hz, eje) => conReparacion(`verificación ${eje}`, (fallos) => agentRol(
    `Eres el verificador del eje «${eje}» de la historia «${tema}» (lee referencias/roles/historia-verificador.md). TRABAJO = ${trabajo}.${ANGULO} ` +
      `Insumo: python3 scripts/historia.py digesto ${trabajo} --para verificador --eje ${eje} (${hz.hechos} hechos, ${hz.cifras} cifras, ${hz.citas} citas, ${hz.fotos} fotos candidatas). ` +
      `${ENC.justicia ? 'Historia de JUSTICIA: cada persona señalada lleva casos[] con su estado a hoy y su fuente. ' : ''}` +
      `Cuatro veredictos: confirmado (2 grupos) · una_fuente (UNA fuente seria sin nada que la contradiga: se narrará llano con la fuente en pantalla) · en_disputa (las fuentes difieren: nota con las dos versiones) · no_confirmado; y tipo_hecho acto | alegato | estimacion | opinion (lo que no es un acto público se atribuye en voz). ` +
      `Fotos: ≥ 2 por eje con python3 scripts/historia.py foto; la del PROTAGONISTA es obligatoria (H12): el digesto marca con * las og:image de tus fuentes que lo nombran, bájalas con historia.py foto ${trabajo} --id ${eje}-fNN --de-fuente <url> --descripcion "…" --protagonista. ` +
      `Sin tomas de video (retiradas el 2026-11-06): una declaración que importa va como cita literal guardada; el contexto, con fotos. ` +
      `Escribe ${trabajo}/verificacion_${eje}.json (fotos[] con los ids) y corre python3 scripts/historia.py hechos ${trabajo} --check --eje ${eje} hasta 0 fallas. Devuelve también una_fuente (cuántos) y protagonista (cuántas de tus fotos lo muestran).` +
      (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
    { agentType: 'historia-verificador', schema: S.verificacion, phase: 'Verificación', label: `verifica-${eje}` }),
  (r) => [...(r.eje !== eje ? [`eje ${r.eje} ≠ ${eje}`] : []), ...(r.gate !== 'ok' ? fallasDe(r, `historia.py hechos --check --eje ${eje}`) : [])], 1)
    .catch((e) => { avisar(`AVISO: el eje ${eje} no quedó verificado (${String(e.message).split('\n')[0]}).`); return null }))
ver = verificaciones.filter(Boolean)
const publicables = ver.reduce((s, v) => s + v.confirmados + (v.una_fuente || 0) + v.en_disputa, 0)
log(`Verificación: ${ver.map((v) => `${v.eje} ${v.confirmados}✓ ${v.una_fuente || 0}¹ ${v.en_disputa}≈ ${v.descartados}✗ · ${v.fotos} fotos · ${v.protagonista || 0} del protagonista`).join(' · ')}`)
if (publicables < HECHOS_MIN) fail(`Solo ${publicables} hechos publicables (van ≥ ${HECHOS_MIN}): la historia no se sostiene todavía.`)

// ── 3b. La foto del protagonista (H12): sin ella consolidar fallaría dentro de video-gancho, que no tiene web ──────
if (ver.reduce((s, v) => s + (v.protagonista || 0), 0) === 0) {
  const F = await conReparacion('foto del protagonista', (fallos) => agentRol(
    `Eres el verificador de /historia (lee referencias/roles/historia-verificador.md). TRABAJO = ${trabajo} · «${tema}». SOLO UNA TAREA: la foto del PROTAGONISTA (H12). ` +
      `Corre python3 scripts/historia.py hechos ${trabajo} --check: su FALLA H12 imprime las og:image de fuentes ya leídas con el comando foto --de-fuente listo; si no hay, busca en Commons "${ENC.protagonista[0]}" o la prensa de la empresa (≤ 4 búsquedas o descargas). ` +
      `Baja 1–2 con --protagonista (id <eje>-fNN del eje de esa fuente), añade los ids a fotos[] de esa verificacion_<eje>.json y repite hechos --check hasta 0 fallas. Devuelve el retorno de ese eje con protagonista = cuántas fotos lo muestran.` +
      (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
    { agentType: 'historia-verificador', schema: S.verificacion, phase: 'Verificación', label: 'foto-protagonista' }),
  (r) => [...(r.gate !== 'ok' ? fallasDe(r, 'historia.py hechos --check') : []), ...(!(r.protagonista > 0) ? ['ninguna foto marcada --protagonista'] : [])], 1)
    .catch((e) => { avisar(`AVISO: sigue sin foto del protagonista (${String(e.message).split('\n')[0]}); consolidar fallará H12: bájala tú y relanza.`); return null })
  if (F) log(`Foto del protagonista: ${F.protagonista} (eje ${F.eje})`)
}
// ── 3c. Premisas (H34, 2026-11-16, Pinulito): el encuadre no puede dar por hecho lo que la verificación descartó ─────
// (el editor encuadró «Santa Catarina Pinula»; los tres verificadores lo descartaron y aun así llegó a la voz). Si
// premisas --check sale en 0 el editor termina en una llamada; si no, quita el nombre del encuadre y repite.
phase('Premisas')
const PREM = await conReparacion('Premisas', (fallos) => agentRol(
  `Eres el editor de /historia (lee «Premisas caídas» en referencias/roles/historia-editor.md). TRABAJO = ${trabajo} · «${tema}». SOLO UNA TAREA: ` +
    `corre python3 scripts/historia.py premisas ${trabajo} --check. Si sale 0, devuelve {gate: "ok", cambios: 0} sin leer nada más. ` +
    `Si falla H34, lee python3 scripts/historia.py digesto ${trabajo} --para editor («Premisas que la verificación tumbó» y «Descartado por la verificación») y edita SOLO esos textos de ${trabajo}/encuadre.json: ` +
    `quita el nombre descartado (o cámbialo por lo que la cronología verificada sí dice), deja la pregunta sin él («¿de dónde sale el nombre?»), borra el personaje o la foto clave que solo existía por la premisa y añade a no_afirma lo que no se pudo confirmar. ` +
    `No cambies ejes, periodos, paleta ni protagonista. Repite premisas --check y encuadre --check hasta 0. Retorno: {gate: "ok"|"falla", cambios (cuántos textos tocaste), fallas: []}.` +
    (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
  { agentType: 'historia-editor', phase: 'Premisas', label: 'editor-premisas',
    schema: { type: 'object', properties: { gate: { type: 'string', enum: ['ok', 'falla'] }, cambios: { type: 'integer' }, fallas: { type: 'array', items: { type: 'string' } } }, required: ['gate', 'fallas'] } }),
(r) => (r.gate === 'ok' ? [] : (r.fallas.length ? r.fallas : ['historia.py premisas --check no pasó'])), 2)
  .catch((e) => fail(`H34: el encuadre sigue dando por hecho lo que la verificación descartó (${String(e.message).split('\n')[0]}). Corre python3 scripts/historia.py premisas ${trabajo} --check y re-encuadra (desde: encuadre).`))
if (PREM && PREM.cambios) log(`Premisas: ${PREM.cambios} textos del encuadre corregidos (H34)`)
// /serie modo caso: el REPARTO de los ids por parte va DESPUÉS de consolidar (al encuadrar todavía no existen los ids)
if (HASTA === 'consolidar' && SERIE && SERIE.caso) {
  phase('Reparto')
  const REP = await conReparacion('Reparto', (fallos) => agentRol(
    `MODO CASO · REPARTO (lee «Personajes y modo caso» en referencias/roles/historia-editor.md y «Modo caso» en referencias/flujo-serie.md). TRABAJO = ${trabajo} · «${tema}» en ${SERIE.partes} partes de ${OBJ_SERIE ? `≈ ${OBJ_SERIE} s` : '≈ 130 s'}. ` +
      `La investigación ya está consolidada; no investigues ni cambies hechos: solo reparte. Con python3 scripts/historia.py digesto ${trabajo} --para editor (y --para guionista para cifras y citas) escribe en encuadre.json → serie: ` +
      `columna (${SERIE.partes} temas en orden, uno por parte); en cada parte tema (de la columna), hechos (ids de hechos, cifras y citas de ESA parte: ≥ 8 hechos, idealmente 12–20 elementos; un id en una sola parte; puede contar en su tema algo que se reveló después) y obligatorio (3–6 ids); ` +
      `fuera = {id: motivo} para lo que no entra (≥ 85 % de lo publicable repartido o con motivo). Ajusta títulos, preguntas, puentes y revelaciones si no casan con los temas. ` +
      `Corre python3 scripts/serie.py plan ${trabajo} --check hasta 0 fallas (no apruebes el plan: lo aprueba el usuario). Retorno: {gate: "ok"|"falla", fallas: [], repartido_pct}.` +
      (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
    { agentType: 'historia-editor', phase: 'Reparto', label: 'editor-reparto',
      schema: { type: 'object', properties: { gate: { type: 'string', enum: ['ok', 'falla'] }, fallas: { type: 'array', items: { type: 'string' } }, repartido_pct: { type: 'number' } }, required: ['gate', 'fallas'] } }),
  (r) => (r.gate === 'ok' ? [] : (r.fallas.length ? r.fallas : ['serie.py plan --check no pasó'])), 2)
    .catch((e) => { avisar(`AVISO: el reparto no pasó plan --check (${String(e.message).split('\n')[0]}): repártelo antes de aprobar el plan.`); return null })
  if (REP) log(`Reparto: ${REP.repartido_pct ?? '?'} % de lo publicable`)
}
// /serie: la investigación compartida se detiene aquí; la sesión corre serie.py cobertura --check (consolidar + SE3)
if (HASTA === 'consolidar') {
  return { trabajo, tema, veredicto: 'investigada', etapa: 'consolidar', avisos: AVISOS_WF,
    encuadre: ENC ? { pregunta: ENC.pregunta, arco: ENC.arco, actos: ENC.actos, hilos: ENC.hilos, paleta: ENC.paleta, revelaciones: ENC.revelaciones } : null,
    verificacion: ver.map((v) => ({ eje: v.eje, confirmados: v.confirmados, una_fuente: v.una_fuente || 0, en_disputa: v.en_disputa, descartados: v.descartados, fotos: v.fotos, protagonista: v.protagonista || 0 })) }
}
}

// ── 4. Ganchos (consolidar + candidatos) ─────────────────────────────────────
phase('Ganchos')
const invocarGanchos = (fallos, faltasSel) => agentRol(
  `MODO HISTORIA (lee referencias/ganchos.md; ${guia('video-gancho', 'historia')}). TRABAJO = ${trabajo} · «${tema}».${ANGULO}${MODO_SERIE}\n` +
    `PRIMERO corre python3 scripts/historia.py consolidar ${trabajo} (cronología y base; exit 1 = pocos hechos: devuélvelo en fallas). ` +
    `Lee SOLO python3 scripts/historia.py digesto ${trabajo} --para gancho. Escribe ${trabajo}/ganchos.json con ${CANDIDATOS} candidatos de FAMILIAS DISTINTAS (si la rotación deja menos de 5 familias libres, repite familia con otra pantalla y otro ángulo: el usuario elige entre los 5; ${FAMILIAS.join(', ')}), TODOS con visual foto (la foto verificada a sangre que cubre la pantalla), TODOS nombrando al protagonista del encuadre (H10), cada uno con el momento de la historia (el problema que la hizo nacer, la persona, la decisión) y NUNCA la respuesta que el video paga ni el detalle técnico que explica después (de qué está hecho, cómo terminó), sin lo que bloquea la rotación. APERTURAS (R16–R18; las líneas «Aperturas» del digesto mandan): entre los candidatos, ≥ 4 formas DISTINTAS de abrir la voz, siempre una «En Guatemala, …» (sujeto y verbo después, nunca la cifra) y siempre una pregunta abierta («¿Por qué…?», «¿Quién…?», «¿De dónde…?») con respuesta{dato: id de un hecho o una cifra en estado confirmado, texto} que el gancho no adelanta y con «?» en la pantalla o la línea; si lo verificado no trae un porqué que contestar, sin_pregunta: "<razón>" en la raíz de ganchos.json. ` +
    `Corre python3 scripts/historia.py ganchos ${trabajo} --check hasta exit 0 (≤ 3 intentos).\n` +
    (faltasSel ? `EL CRÍTICO NO APROBÓ NINGUNO; rehaz los señalados:\n - ${faltasSel.map((f) => `[${f.candidato} · ${f.regla}] ${f.problema} → ${f.arreglo}`).join('\n - ')}\n` : '') +
    (fallos.length ? `REPARACIÓN: ${fallos.join('; ')}\n` : '') +
    'Retorno: {archivo, gate, fallas[], hechos (publicables según consolidar), candidatos[]{id, familia, visual, pantalla}, intentos}.',
  { agentType: 'video-gancho', schema: S.ganchos, phase: 'Ganchos', label: faltasSel ? 'ganchos-rehacer' : 'ganchos' })
const validarGanchos = (r) => {
  if (r.gate !== 'ok') return fallasDe(r, 'historia.py ganchos --check')
  const cs = r.candidatos
  return [
    ...(rel(r.archivo) !== `${trabajo}/ganchos.json` ? [`archivo debe ser ${trabajo}/ganchos.json`] : []),
    ...(cs.filter((c) => c.id !== GANCHO_USUARIO).length !== CANDIDATOS ? [`${cs.length} candidatos (van ${CANDIDATOS}, el usuario elige; + «${GANCHO_USUARIO}» si dicta el suyo)`] : []),
    ...(cs.some((c) => c.visual !== 'foto') ? ['todos los candidatos abren con visual foto (la foto a sangre)'] : []),
  ]
}
let K = await conReparacion('Ganchos', (f) => invocarGanchos(f, null), validarGanchos, 2)
log(`Ganchos: ${K.candidatos.map((c) => `${c.id} ${c.familia}/${c.visual} «${c.pantalla}»`).join(' · ')}`)

// ── 5. Selección ─────────────────────────────────────────────────────────────
phase('Selección')
const seleccionar = (vuelta) => conReparacion('Selección', (fallos) => agentRol(
  `MODO SELECCIÓN DE GANCHO de una HISTORIA (${guia('video-critico', 'seleccion', 'historia')}: de historia.md, solo «Selección»). TRABAJO = ${trabajo} · vuelta ${vuelta}.${ANGULO} ` +
    `Lee SOLO referencias/ganchos.md, ${trabajo}/ganchos.json y python3 scripts/historia.py digesto ${trabajo} --para gancho. Cada candidato primero en silencio y luego con la voz; puntúa silencio, reserva (no regala ninguna revelación del digesto: cuenta el momento, la persona, el problema; un candidato que dice una revelación tiene reserva ≤ 2 y no puede ganar), tension, alineacion, honestidad y novedad; ganador (ninguno ≤ 2) y segundo de otra familia, o ganador null con faltas. Escribe ${trabajo}/seleccion.json.` +
    (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
  { agentType: 'video-critico', schema: S.seleccion, phase: 'Selección', label: `seleccion-${vuelta}` }),
(r) => {
  const ids = K.candidatos.map((c) => c.id)
  return [
    ...(r.ganador !== null && !ids.includes(r.ganador) ? [`ganador «${r.ganador}» no es un candidato`] : []),
    ...(r.ganador !== null && (r.segundo === r.ganador || (r.segundo !== null && !ids.includes(r.segundo))) ? ['segundo debe ser otro candidato'] : []),
    ...(r.ganador === null && !r.faltas.length ? ['sin ganador: escribe las faltas con su arreglo'] : []),
    ...(r.ganador !== null && !(((r.puntajes || {})[r.ganador] || {}).reserva >= PUNTAJE_MIN) ? [`el ganador «${r.ganador}» necesita reserva ≥ ${PUNTAJE_MIN} (puntajes[id].reserva: no regala una revelación)`] : []),
  ]
}, 1)
SEL = await seleccionar(1)
if (SEL.ganador === null) {
  avisar(`Selección 1: ningún gancho aprobado → video-gancho rehace`)
  K = await conReparacion('Ganchos (rehacer)', (f, i) => invocarGanchos(f, i === 0 ? SEL.faltas : null), validarGanchos, 1)
  SEL = await seleccionar(2)
}
if (SEL.ganador === null) {
  avisar('AVISO: el crítico no aprobó ningún gancho: decide con el usuario antes de seguir.')
  return { trabajo, tema, veredicto: 'corregir', etapa: 'seleccion', faltas_pendientes: SEL.faltas, ganchos: K.candidatos, avisos: AVISOS_WF }
}
log(`Selección: gana ${SEL.ganador} · segundo ${SEL.segundo || '—'} · ${SEL.por_que}`)
// ── Elección del usuario (2026-11-03: «siempre me pones a escoger entre 5 opciones de hooks y cierres») ─────────
// Sin args.gancho el workflow se detiene aquí con las opciones: la sesión pregunta, corre `historia.py ganchos --elegir <id>`
// y relanza con resumeFromRunId y args.gancho (o args.gancho_usuario con el texto que dictó). args.auto (o el fixture)
// sigue con la recomendación del crítico.
if (ELIGE_USUARIO && !A.gancho && !A.gancho_usuario) {
  avisar(`Ganchos: el usuario elige entre ${K.candidatos.length} (recomendado ${SEL.ganador}, segundo ${SEL.segundo || '—'}): historia.py ganchos --opciones`)
  return { trabajo, veredicto: 'elegir_gancho', etapa: 'gancho', candidatos: K.candidatos, recomendado: SEL.ganador, segundo: SEL.segundo, por_que: SEL.por_que, avisos: AVISOS_WF }
}
if (A.gancho_usuario) {
  K = await conReparacion('Ganchos (del usuario)', (fallos) => agentRol(
    `GANCHO DEL USUARIO (lee referencias/roles/video-gancho.md, «Gancho del usuario»). TRABAJO = ${trabajo}. El usuario dictó su gancho: «${A.gancho_usuario}». ` +
      `Añade a ${trabajo}/ganchos.json (sin tocar los otros candidatos) uno con id «${GANCHO_USUARIO}»: su voz (texto) casi literal (solo lo que el gate obliga: cifras en dígitos, «Guatemala» dentro de la frase), ` +
      `y su pantalla, línea, verbo, familia, visual y lo demás que piden las reglas, con datos que el digesto respalda. Corre python3 scripts/historia.py ganchos ${trabajo} --check hasta 0 fallas ` +
      `y después python3 scripts/historia.py ganchos ${trabajo} --elegir ${GANCHO_USUARIO}. Si una regla no se puede cumplir sin cambiar lo que dijo, devuélvelo en fallas con la versión más cercana que pasa.` +
      (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : '') +
      ' Retorno: el mismo de los ganchos (todos los candidatos, también el del usuario).',
    { agentType: 'video-gancho', schema: S.ganchos, label: 'ganchos-usuario' }),
  (r) => [...validarGanchos(r), ...((r.candidatos || []).some((c) => c.id === GANCHO_USUARIO) ? [] : [`falta el candidato «${GANCHO_USUARIO}»`])], 1)
  SEL = { ...SEL, recomendado: SEL.ganador, segundo: SEL.ganador, ganador: GANCHO_USUARIO }
} else if (A.gancho) {
  if (!K.candidatos.some((c) => c.id === A.gancho)) fail(`args.gancho «${A.gancho}» no es un candidato de ganchos.json (${K.candidatos.map((c) => c.id).join(', ')}).`)
  SEL = { ...SEL, recomendado: SEL.ganador, segundo: A.gancho === SEL.ganador ? SEL.segundo : SEL.ganador, ganador: A.gancho }
}
avisar(`Gancho: ${SEL.ganador}${SEL.recomendado && SEL.recomendado !== SEL.ganador ? ` (elegido por el usuario; el crítico recomendaba ${SEL.recomendado})` : ''}`)
}

// ── 6. Guion ─────────────────────────────────────────────────────────────────
phase('Guion')
const directivaBase = `Eres el guionista de /historia (lee referencias/roles/historia-guionista.md). TRABAJO = ${trabajo} · «${tema}».${ANGULO}${MODO_SERIE} ` +
  ((DESDE_GUION || REENCUADRE) ? `PRIMERO corre python3 scripts/historia.py consolidar ${trabajo} (el encuadre cambió: rehace historia.json). ` : '') +
  `Lee SOLO python3 scripts/historia.py digesto ${trabajo} --para guionista. Corre python3 scripts/historia.py guion ${trabajo} --check hasta 0 fallas ` +
  `y devuelve TAL CUAL su última línea RETORNO (tipos trae el tipo de CADA escena en orden, sin el cierre). `
const directivaGuion = RETOQUE
  ? directivaBase + `RETOQUE: ${trabajo}/guion.json ya existe, aprobado y con voz grabada. Notas del usuario: «${notas}». Aplica SOLO lo que piden ` +
    `(si piden otro gancho: python3 scripts/historia.py ganchos ${trabajo} --usar <id> y relee el hilo entero, H11). Conserva palabra por palabra la voz ` +
    `(texto) de toda escena que no necesite cambiar (y su narracion): cada voz cambiada se vuelve a generar y cuesta créditos (con voz de corrido, la secuencia entera); lo que las notas piden conservar (el cierre, ` +
    `una escena, «ninguna voz») NO se toca ni por una falta del crítico. Si el gate te obliga a cambiar una voz (H11…), el cambio mínimo. Añade al RETORNO ` +
    `voces_cambiadas: [n de cada escena cuya voz cambió; el cierre es la escena N+1, como en locucion.json] y cierre_elegido_por: al terminar corre ${ELECCION('cierre')} y copia su elegido_por (null si imprime {}). `
  : directivaBase + `PRIMERO python3 scripts/historia.py ganchos ${trabajo} --usar (el gancho ${SEL.ganador || 'elegido en seleccion.json'} pasa a la escena 1 y NO lo cambias). ` +
    `DESPUÉS escribe la NARRACIÓN: guion.narracion = [{acto: 1, texto}, {acto: 2, texto}, {acto: 3, texto}], el texto corrido de cada acto como lo diría una sola voz ` +
    `(${P_MIN}–${P_MAX} palabras en total ≈ ${OBJ_S} s a 145 por minuto; empieza con la voz del gancho tal cual; cada oración sigue de la anterior con un porque, un pero o un entonces; ` +
    `los saltos de tiempo se dicen; cada personaje se presenta la primera vez; cada hilo se paga o se declara sin respuesta; ≤ ${SEGUN_MAX} «según»); mídela con python3 scripts/historia.py narracion ${trabajo} --check hasta 0 fallas. ` +
    `SOLO ENTONCES repártela en escenas SIN cambiar una palabra (H15): acto en cada escena, rotulo {anio, titulo, lugar?} en la primera escena de los actos 2 y 3, ` +
    `secuencias de 2–5 escenas consecutivas del mismo acto (la voz se graba de corrido), escenas foto, cita, tarjeta con grafico, golpe, explica y, cuando el archivo ES la prueba, las escenas con archivos reales (vias, lupa, deptos, pagina, cortina, archivo, bandos: su forma y sus ids están en el digesto; H27–H33; casi nunca más de dos o tres), un giro en el acto 2, ` +
    `guion.hilos (escena que paga o fuera: el hilo sin pagar queda fuera sin mencionarlo; la voz nunca declara lo que no se verificó, H37), promesa {texto, forma, en, pago, revela} que abre una pregunta de la historia SIN anunciar el video (nada de «al final», «vas a ver», «quédate», «falta saber»: P2) con una forma de referencias/promesas.md que no repita las «Promesas recientes» (P3), ` +
    `bisagra {texto, forma (otra), en, pago}: el segundo enganche justo antes del giro, dentro de la narración de corrido (P4), cierre legado (o consecuencia si termina mal) y captions; apunta a 150 s (135–165). `
const voces = new Set()
const sumaVoces = (r) => { if (r) (r.voces_cambiadas || []).forEach((n) => voces.add(n)); return r }
const validarGuion = (r) => {
  if (r.gate !== 'ok') return fallasDe(r, 'historia.py guion --check')
  return [
    ...(rel(r.archivo) !== `${trabajo}/guion.json` ? [`archivo debe ser ${trabajo}/guion.json`] : []),
    ...(r.tipos[0] !== 'gancho' ? ['la escena 1 es el gancho'] : []),
    ...(r.actos !== ACTOS ? [`${r.actos} actos (van ${ACTOS})`] : []),
    ...(r.palabras < P_MIN - 40 || r.palabras > P_MAX + 30 ? [`${r.palabras} palabras de narración (van ${P_MIN}–${P_MAX})`] : []),
    ...(r.segun > SEGUN_MAX ? [`${r.segun} «según» en voz (van ≤ ${SEGUN_MAX})`] : []),
    ...(r.estimado_s > DURACION_MAX_EF ? [`${r.estimado_s} s estimados (máximo ${DURACION_MAX_EF})`] : []),
    ...(r.tipos.length !== r.escenas ? [`tipos trae ${r.tipos.length} elementos: debe traer el tipo de CADA escena, en orden (${r.escenas})`] : []),
    ...(r.tipos.length === r.escenas ? r.explica_sin_animacion.filter((n) => r.tipos[n - 1] !== 'explica').map((n) => `la escena ${n} no es explica`) : []),
  ]
}
let G = sumaVoces(await conReparacion('Guion', (fallos) => agentRol(directivaGuion + (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
  { agentType: 'historia-guionista', schema: S.guion, phase: 'Guion', label: 'guionista' }),
  (r) => [...validarGuion(r), ...(RETOQUE && r.cierre_elegido_por === undefined ? [`falta cierre_elegido_por en el retorno: corre ${ELECCION('cierre')} y copia su elegido_por (null si imprime {})`] : [])], 2))
const CIERRE_RETOQUE = RETOQUE ? (G.cierre_elegido_por || null) : null   // m384
if (RETOQUE && !ELEGIDO_USUARIO.includes(CIERRE_RETOQUE)) avisar(`Retoque sin cierre elegido por el usuario (${CIERRE_RETOQUE || 'ninguno'}): termina con los ${CIERRES_N} cierres.`)
log(`Guion: ${G.escenas} escenas · ${G.actos} actos · ${G.rotulos} rótulos · ${G.palabras} palabras · ${G.segun} «según» · ${G.secuencias || 0} secuencias · ${G.estimado_s} s estimados${RETOQUE ? ` · voces cambiadas ${[...voces].join(', ') || 'ninguna'}` : ''}`)

// ── 6b. Oyente ingenuo: solo oye la voz y lee la pantalla; lo que no entiende va al crítico ─────────────────────────
const oir = (vuelta) => conReparacion(`oyente ${vuelta}`, (fallos) => agentRol(
  `Eres el OYENTE INGENUO de /historia (lee referencias/roles/historia-oyente.md). TRABAJO = ${trabajo}. ` +
    `Lee SOLO python3 scripts/historia.py digesto ${trabajo} --para oyente (primero la narración de corrido, como quien oye un documental con los ojos cerrados; luego el desglose por escena con la pantalla; no sabes nada más de la historia). ` +
    `Dos pasadas (la narración y luego las escenas), sin volver atrás; un salto es donde la narración no fluye. Escribe ${trabajo}/oyente.json y devuelve lo mismo.` + (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
  { agentType: 'historia-oyente', schema: S.oyente, phase: 'Oyente', label: `oyente-${vuelta}` }),
(r) => [
  ...(rel(r.archivo) !== `${trabajo}/oyente.json` ? [`archivo debe ser ${trabajo}/oyente.json`] : []),
  ...(!r.de_que.trim() ? ['de_que: una oración'] : []),
  ...r.confusiones.filter((c) => c.escena < 1 || c.escena > G.escenas + 1).map((c) => `confusión en la escena ${c.escena}: no existe (1–${G.escenas + 1})`),
], 1).catch((e) => { avisar(`AVISO: el oyente no terminó (${String(e.message).split('\n')[0]}); la crítica va sin oyente.json.`); return null })
phase('Oyente')
let O = await oir(1)
if (O) log(`Oyente: «${O.de_que}» · ${O.confusiones.length} confusiones · ${O.saltos.length} saltos · ${O.repeticiones.length} repeticiones · ${O.pregunta_sin_responder.length} sin responder`)

// ── 7. Crítica (≤ 2 vueltas; 1 en retoque) ───────────────────────────────────
// Vueltas ACOTADAS (desde la 2 y en todo el retoque): el oyente vuelve a oír el guion entero y encuentra confusiones
// nuevas donde nada cambió; si cada una bloquease, las vueltas no convergen. En una vuelta acotada solo bloquea lo que
// cambió (cambiadas), lo que la vuelta anterior dejó sin resolver, la precisión (H-C5) o un puntaje ≤ 2; lo demás es mejora.
phase('Crítica')
const validarCritica = (r, O, cambiadas = null, previas = []) => {
  const f = []
  const acotada = cambiadas !== null
  for (const k of PUNTAJES) if (r.puntajes[k] <= 2 && !r.faltas.some((x) => x.gravedad === 'bloquea' && x.regla === REGLA_DE[k])) f.push(`puntaje ${k} = ${r.puntajes[k]} sin falta «bloquea» de ${REGLA_DE[k]}`)
  const bloquea = r.faltas.some((x) => x.gravedad === 'bloquea') || PUNTAJES.some((k) => r.puntajes[k] < PUNTAJE_MIN)
  if ((r.veredicto === 'pasa') === bloquea) f.push(`veredicto ${r.veredicto} incoherente con las faltas y los puntajes`)
  for (const x of r.faltas) if (x.gravedad === 'bloquea' && x.probado === false) f.push(`la falta ${x.n ?? ''} (escena ${x.escena}) bloquea con un arreglo que el gate rechaza: ajústalo con historia.py probar hasta que pase, o dala como mejora con la falla del gate en problema`)
  for (const x of r.faltas) if (x.probado === true && !(x.cambios || []).length) f.push(`la falta ${x.n ?? ''} (escena ${x.escena}) trae probado: true sin cambios: copia en cambios el JSON exacto que pasaste a historia.py probar (el guionista lo aplica tal cual)`)
  if (acotada) {
    const deRegla = (x) => PUNTAJES.some((k) => REGLA_DE[k] === x.regla && r.puntajes[k] <= 2)
    for (const x of r.faltas.filter((y) => y.gravedad === 'bloquea')) {
      const vale = cambiadas.has(x.escena) || ((x.escena == null || x.escena === 'cierre') && cambiadas.size > 0) || previas.some((p) => p.escena === x.escena && p.regla === x.regla) || x.regla === 'H-C5' || deRegla(x)
      if (!vale) f.push(`la falta ${x.n ?? ''} (escena ${x.escena}, ${x.regla}) bloquea en una vuelta acotada: solo bloquea lo que cambió (escenas ${[...cambiadas].join(', ') || 'ninguna'}), lo que la vuelta anterior dejó sin resolver o un error de precisión (H-C5); dala como mejora`)
    }
  }
  // una confusión está atendida si una falta o una descartada lleva su escena, o si su texto la nombra («se resuelve en la escena 7… la 6»)
  const nombra = (x, n) => new RegExp(`\\b(?:escena|escenas|la)\\s+(?:\\d+\\s*(?:,|y|→|-|–)\\s*)*${n}\\b`).test(`${x.problema || ''} ${x.arreglo || ''} ${x.motivo || ''}`)
  const atendida = (n) => r.faltas.some((x) => x.escena === n || nombra(x, n)) || (r.oyente_descartadas || []).some((d) => d.escena === n || nombra(d, n))
  // en una vuelta acotada solo se atiende lo que el oyente encontró en las escenas que cambiaron
  const toca = (n) => !acotada || cambiadas.has(n)
  for (const c of (O ? O.confusiones : [])) if (toca(c.escena) && !atendida(c.escena)) f.push(`la confusión del oyente en la escena ${c.escena} («${c.que_no_entendi}») no tiene falta ni entrada en oyente_descartadas`)
  for (const s of (O ? O.saltos : [])) if (toca(s.a) && !atendida(s.a)) f.push(`el salto ${s.de}→${s.a} del oyente no tiene falta en la escena ${s.a} ni entrada en oyente_descartadas`)
  // cada pregunta sin responder del oyente: una falta H-C3 (escena null) que la cite, o una descartada con la pregunta literal
  const plano = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
  // m419: el crítico a veces cambia el arranque («¿cuál fue…» → «¿quién fue…»): vale también la coincidencia en los
  // últimos 24 caracteres, o que una de las dos esté contenida en la otra
  const cita = (texto, q) => {
    const p = plano(q), t = plano(texto), n = Math.min(p.length, 24)
    return p.length >= 8 && (t.includes(p.slice(0, n)) || t.includes(p.slice(-n)) || (t.length >= 8 && p.includes(t)))
  }
  for (const q of (O && !acotada ? O.pregunta_sin_responder : [])) {
    const ok = r.faltas.some((x) => x.escena === null && x.regla === 'H-C3' && cita(x.problema, q)) ||
      (r.oyente_descartadas || []).some((d) => d.escena === null && d.pregunta && (plano(d.pregunta) === plano(q) || cita(d.pregunta, q) || cita(q, d.pregunta)))
    if (!ok) f.push(`la pregunta sin responder del oyente («${q}») no tiene una falta H-C3 (escena null, que la cite en problema) ni una entrada en oyente_descartadas con escena null y pregunta`)
  }
  return f
}
let critica = null, previas = [], arreglosRechazados = []
// cambiadas = escenas cuya voz cambió en el paso anterior (null = vuelta completa: la primera de una corrida nueva)
let cambiadas = RETOQUE ? new Set(G.voces_cambiadas || []) : null
const conCambios = (lista) => lista.filter((x) => (x.cambios || []).length)
const aplicarDirectiva = (lista) => `Las que traen cambios se aplican TAL CUAL, sin reescribirlas: python3 scripts/historia.py aplicar ${trabajo} --cambios '<sus cambios>' ` +
  `(los cambios de varias faltas juntos en una sola llamada, como los probó el crítico: ${JSON.stringify(conCambios(lista).flatMap((x) => x.cambios))}); ` +
  `las que no traen cambios las redactas tú con su arreglo. `
for (let vuelta = 1; vuelta <= VUELTAS + 1; vuelta++) {
  if (vuelta > 1) O = await oir(vuelta)   // la corrección cambió la voz: el oyente vuelve a oírla
  const acotada = cambiadas !== null
  critica = await conReparacion(`crítica ${vuelta}`, (fallos) => agentRol(
    `MODO HISTORIA (${guia('video-critico', 'historia', 'recompensa')}). TRABAJO = ${trabajo}. Vuelta ${vuelta}.${ANGULO} ` +
      `Insumos: ${trabajo}/guion.json, ${trabajo}/locucion.json, ` +
      (O ? `${trabajo}/oyente.json (lo que un oyente que SOLO oyó la voz no entendió: cada confusión y cada salto se resuelve con una falta bloquea de H-C3 ` +
           `—H-C2 si es la promesa— con su arreglo exacto, o se justifica en critica.json → oyente_descartadas[]{escena, motivo}; cada pregunta_sin_responder que coincide con un hilo del encuadre ` +
           `no pagado ni declarado es una falta bloquea de H-C3 con escena null que la cite; las demás las descartas con {escena: null, pregunta: «la pregunta literal», motivo}; sus repeticiones las juzgas tú) y ` : '') +
      `python3 scripts/historia.py digesto ${trabajo} --para critico (la NARRACIÓN DE CORRIDO, la espina, los hilos, la cronología y las revelaciones). Duración objetivo ${PARTE ? DURACION_PARTE : '150 s (135–165)'}.${MODO_SERIE} ` +
      `H-C2: la espina está entera y en orden (detonante cierra el acto 1, punto medio en el 2, clímax y resolución en el 3) y la escena promesa.pago cuenta la revelación promesa.revela; ` +
      `H-C3: cada persona u organización llega presentada y cada hilo se paga o se declara; H-C4 FLUJO (no ritmo): lee la narración de corrido como un texto: ¿una sola voz que cuenta o tarjetas leídas? ` +
      `(bloquea una escena que arranca con un conector hueco, un salto de tiempo o de tema sin decirlo, aperturas repetidas); H-C5: lo una_fuente va con la fuente en pantalla y solo lo en_disputa o de parte se atribuye en voz (≤ ${SEGUN_MAX} «según»); H-C6, legado = gente haciendo algo hoy, no es neutro. ` +
      (acotada ? `VUELTA ACOTADA (lee «Vueltas» en el núcleo de tu guía): cambiaron las escenas ${[...cambiadas].join(', ') || 'ninguna'}. Solo BLOQUEA lo que cambió, lo que la vuelta anterior ` +
                 `dejó sin resolver, un error de precisión (H-C5) o un puntaje ≤ 2; del oyente atiendes solo las confusiones y saltos de esas escenas; todo lo demás va como mejora. ` : '') +
      (RETOQUE ? `RETOQUE con notas del usuario: «${notas}». Lo que las notas piden conservar (el cierre, una escena, «ninguna voz») el usuario ya lo aprobó: no va como ` +
                 `falta bloquea; si el oyente lo confunde, va en oyente_descartadas con el motivo «lo aprobó el usuario» y, si quieres, como mejora. ` : '') +
      `ARREGLOS PROBADOS: antes de escribir cada arreglo que cambia texto (texto de una escena, chip, promesa, cierre), pruébalo con ` +
      `python3 scripts/historia.py probar ${trabajo} --cambios '[{"escena": N, "texto": "…"}]' (también {"escena": N, "campo": "fecha", "valor": "…"}, {"promesa": "…", "forma"?}, {"bisagra": "…", "forma"?, "en"?, "pago"?}, {"cierre": "…"}); ` +
      `con exit 1 ajústalo hasta que pase; si ninguna versión pasa, va como mejora con la falla del gate en problema. Marca probado: true|false en cada falta y, con true, copia en cambios ` +
      `el JSON exacto que pasó (prueba juntas las faltas que se aplican juntas): el guionista lo aplica tal cual con historia.py aplicar. ` +
      `Escribe ${trabajo}/critica.json.` +
      (previas.length ? ` Faltas de la vuelta anterior (comprueba primero cada una): ${JSON.stringify(previas)}` : '') +
      (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
    { agentType: 'video-critico', schema: S.critica, phase: 'Crítica', label: `critica-${vuelta}` }), (r) => validarCritica(r, O, cambiadas, previas), 2)
  log(`Crítica ${vuelta}${acotada ? ' (acotada)' : ''}: ${critica.veredicto} · ${PUNTAJES.map((k) => `${k} ${critica.puntajes[k]}`).join(' · ')}`)
  if (critica.veredicto === 'pasa' || vuelta > VUELTAS) break
  previas = critica.faltas.filter((x) => x.gravedad === 'bloquea')
  G = sumaVoces(await conReparacion(`corrección ${vuelta}`, (fallos) => agentRol(directivaGuion +
    ` CORRECCIÓN ${vuelta}: guion.json ya existe; corrige SOLO lo que bloquea (con el arreglo exacto), conserva las demás voces y repasa el gate: ${JSON.stringify(previas)}. ` +
    aplicarDirectiva(previas) +
    `Un arreglo que el gate rechaza no lo reescribas en silencio: aplica lo más cercano que pase (pruébalo con python3 scripts/historia.py probar ${trabajo} --cambios …) y devuélvelo en arreglos_rechazados [{n, falla: la línea FALLA del gate}]. ` +
    `Añade al RETORNO voces_cambiadas: [n de cada escena cuya voz cambió; el cierre es la escena N+1].` +
    (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
  { agentType: 'historia-guionista', schema: S.guion, phase: 'Crítica', label: `guionista-corrige-${vuelta}` }), validarGuion, 1))
  // la vuelta siguiente es acotada a lo que esta corrección tocó (lo que el guionista dice, más las escenas de las faltas)
  cambiadas = new Set([...(G.voces_cambiadas || []), ...previas.map((x) => x.escena).filter((n) => Number.isInteger(n))])
  for (const x of G.arreglos_rechazados || []) {
    arreglosRechazados.push({ ...x, vuelta })
    avisar(`AVISO: el gate rechazó el arreglo ${x.n} de la crítica ${vuelta} (${x.falla}); el guionista aplicó lo más cercano que pasa.`)
  }
}

// ── 7a. Cierre con arreglos probados: si la última crítica solo bloquea con arreglos que ya pasaron probar, se aplican
// (historia.py aplicar) y el guion queda aprobado sin otra vuelta; si el gate los rechaza, queda «corregir» como antes ──
let aprobadoPor = critica.veredicto === 'pasa' ? 'critico' : null, aplicadasAlCierre = []
const pendientes = critica.faltas.filter((x) => x.gravedad === 'bloquea')
if (critica.veredicto !== 'pasa' && pendientes.length && pendientes.every((x) => x.probado === true && (x.cambios || []).length) &&
    PUNTAJES.every((k) => critica.puntajes[k] > 2)) {
  const C = await conReparacion('cierre con arreglos probados', (fallos) => agentRol(directivaGuion +
    ` CIERRE CON ARREGLOS PROBADOS: el crítico ya probó cada arreglo; aplícalos TODOS juntos y sin reescribirlos con UNA llamada: ` +
    `python3 scripts/historia.py aplicar ${trabajo} --cambios '${JSON.stringify(pendientes.flatMap((x) => x.cambios)).replace(/'/g, "'\\''")}'. ` +
    `Si sale 1 (el gate los rechaza), NO lo arregles: devuelve gate: "falla" con sus líneas FALLA. Con exit 0 corre python3 scripts/historia.py guion ${trabajo} --check ` +
    `y devuelve su RETORNO con voces_cambiadas (las escenas_cambiadas de aplicar).` + (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
  { agentType: 'historia-guionista', schema: S.guion, phase: 'Crítica', label: 'guionista-cierre' }), validarGuion, 0)
    .catch((e) => { avisar(`AVISO: los arreglos probados no pasaron el gate juntos (${String(e.message).split('\n')[0]}); queda «corregir».`); return null })
  if (C) {
    G = sumaVoces(C)
    aplicadasAlCierre = pendientes
    aprobadoPor = 'arreglos_probados'
    critica = { ...critica, veredicto: 'pasa', faltas: critica.faltas.filter((x) => x.gravedad !== 'bloquea') }
    avisar(`AVISO: la última crítica solo bloqueaba con arreglos probados: se aplicaron ${pendientes.length} (historia.py aplicar) y el guion queda aprobado sin otra vuelta.`)
    O = (await oir('cierre')) || O
  }
}

// ── 7b. Mejoras: con «pasa», el guionista aplica las mejoras del crítico antes de gastar voz (sin otra crítica) ──
let mejorasNoAplicadas = critica.veredicto === 'pasa' ? critica.faltas.filter((x) => x.gravedad === 'mejora') : []
if (mejorasNoAplicadas.length) {
  const lista = mejorasNoAplicadas
  const M = await conReparacion('mejoras', (fallos) => agentRol(directivaGuion +
    ` MEJORAS: el crítico aprobó el guion; aplica estas mejoras (también las de voz: aún no se graba nada) con su arreglo exacto, sin tocar nada más: ${JSON.stringify(lista)}. ` +
    `ANTES copia ${trabajo}/guion.json a ${trabajo}/guion.aprobado.json. Aplica una por una: la que trae cambios, tal cual con python3 scripts/historia.py aplicar ${trabajo} --cambios '<sus cambios>' ` +
    `(si sale 1, el gate la rechaza: va en no_aplicadas con su FALLA); la que no, a mano y corre python3 scripts/historia.py guion ${trabajo} --check; ` +
    `una mejora que el gate no deja pasar (ni con un ajuste mínimo) la deshaces y va en no_aplicadas con su motivo. Si al final el gate no llega a 0 fallas, ` +
    `restaura guion.aprobado.json, vuelve a correr el gate (locucion.json debe corresponder al guion final) y devuelve aplicadas: []. Devuelve aplicadas (los n de las mejoras), no_aplicadas ` +
    `y voces_cambiadas (n de cada escena cuya voz cambió; el cierre es N+1).` +
    (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
  { agentType: 'historia-guionista', schema: S.mejoras, phase: 'Crítica', label: 'guionista-mejoras' }), validarGuion, 1)
    .catch((e) => { avisar(`AVISO: las mejoras no se aplicaron (${String(e.message).split('\n')[0]}); queda el guion aprobado.`); return null })
  if (M) {
    G = sumaVoces(M)
    mejorasNoAplicadas = lista.filter((x) => !M.aplicadas.includes(x.n)).map((x) => ({ ...x, motivo: (M.no_aplicadas.find((y) => y.n === x.n) || {}).motivo || 'no aplicada' }))
    log(`Mejoras: ${M.aplicadas.length} aplicadas · ${mejorasNoAplicadas.length} no aplicadas`)
    // una mejora que cambió la voz vuelve a pasar por el oyente (barato): si confunde donde antes no, se revierte SOLO esa
    // escena; una de precisión (H-C5) se queda aunque confunda (la precisión manda sobre el flujo)
    if (M.aplicadas.length && (M.voces_cambiadas || []).length) {
      const O3 = await oir('mejoras')
      const cambiadasM = new Set(M.voces_cambiadas)
      const antes = new Set([...(O ? O.confusiones.map((c) => c.escena) : []), ...(O ? O.saltos.map((s) => s.a) : [])])
      const nuevas = new Set(O3 ? [...O3.confusiones.map((c) => c.escena), ...O3.saltos.map((s) => s.a)].filter((n) => cambiadasM.has(n) && !antes.has(n)) : [])
      const aplicadas = lista.filter((x) => M.aplicadas.includes(x.n) && nuevas.has(x.escena))
      const revertir = aplicadas.filter((x) => x.regla !== 'H-C5')
      for (const x of aplicadas.filter((y) => y.regla === 'H-C5')) avisar(`AVISO: la mejora de precisión ${x.n} (escena ${x.escena}) confundió al oyente; se queda (la precisión manda sobre el flujo).`)
      if (revertir.length) {
        const escenas = [...new Set(revertir.map((x) => x.escena))]
        avisar(`AVISO: las mejoras ${revertir.map((x) => x.n).join(', ')} confundieron al oyente en las escenas ${escenas.join(', ')}: se revierten solo esas escenas.`)
        const R = await conReparacion('revertir mejoras', (fallos) => agentRol(directivaGuion +
          ` REVIERTE SOLO las escenas ${escenas.join(', ')} (sus mejoras confundieron al oyente): toma el texto de cada una de ${trabajo}/guion.aprobado.json y aplícalo con ` +
          `python3 scripts/historia.py aplicar ${trabajo} --cambios '[{"escena": N, "texto": "<texto de guion.aprobado.json>"}, …]' (el cierre es la escena N+1, con {"cierre": "…"}); ` +
          `las demás mejoras se quedan. Corre python3 scripts/historia.py guion ${trabajo} --check y devuelve su RETORNO.` +
          (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
        { agentType: 'historia-guionista', schema: S.guion, phase: 'Crítica', label: 'guionista-revierte' }), validarGuion, 1)
          .catch((e) => { avisar(`AVISO: no se pudo revertir (${String(e.message).split('\n')[0]}); revisa guion.json contra guion.aprobado.json.`); return null })
        if (R) { G = R; escenas.forEach((n) => voces.delete(n)) }
        mejorasNoAplicadas = [...mejorasNoAplicadas, ...revertir.map((x) => ({ ...x, motivo: 'confundió al oyente: revertida esa escena' }))]
      }
      if (O3) O = O3
    }
  }
}

// ── Cierres: 5 opciones para que el usuario elija antes de la voz (c1 = el del guion aprobado) ─────────────────
// Cada opción se prueba puesta en el guion con el gate COMPLETO del flujo (`cierres --opciones`; m062: una ✓ de solo F1–F9
// la rechazó H16 al usarla) y aquí solo vuelven las que el usuario puede elegir. Donde el gate obliga una forma (SE6: una
// parte de /serie que no es la última cierra con «puente»; m079, m151: 4 de 5 opciones eran botones muertos) las 5 son de esa.
phase('Cierres')
let CIERRES = null
const CIERRE_FORMA = PARTE && PARTE.de && PARTE.parte < PARTE.de ? 'puente' : null   // la forma que el gate obliga (scripts/video.py forma_obligatoria)
const CIERRES_MIN = 3   // con menos opciones elegibles se avisa (video.CIERRES_ELEGIBLES_MIN)
// m384: un retoque cuyo guion aún no tiene cierre elegido por el usuario (P5 de una serie) también termina con los 5
// (antes hubo que lanzar un guionista aparte); si ya lo eligió, el retoque no lo vuelve a preguntar.
const CIERRE_PENDIENTE = !RETOQUE || !ELEGIDO_USUARIO.includes(CIERRE_RETOQUE)
if (critica.veredicto === 'pasa' && CIERRE_PENDIENTE && ELIGE_USUARIO) {
  let vueltaCierres = 0
  const eleg = (r) => (r.candidatos || []).filter((c) => (r.elegibles || []).includes(c.id) && (!CIERRE_FORMA || c.forma === CIERRE_FORMA))
  const fuera = (r) => (r.candidatos || []).filter((c) => !eleg(r).includes(c))
  const porQue = (r, c) => CIERRE_FORMA && c.forma !== CIERRE_FORMA ? `su forma es «${c.forma}» y aquí el gate solo acepta «${CIERRE_FORMA}»` : (((r.rechazadas || []).find((x) => x.id === c.id) || {}).falla || 'cierres --opciones lo marca ✗')
  CIERRES = await conReparacion('Cierres', (fallos, intento) => { vueltaCierres = intento; return agentRol(
    `CIERRES PARA EL USUARIO (lee «Cierres para el usuario» en referencias/roles/historia-guionista.md y referencias/cierres.md). TRABAJO = ${trabajo}. ` +
      `El guion ya está aprobado: NO cambies guion.json. Escribe ${trabajo}/cierres.json = {"candidatos": [...]} con ${CIERRES_N} cierres: c1 = guion.cierre TAL CUAL ` +
      (CIERRE_FORMA
        ? `(texto, final, tipo, forma). FORMA OBLIGATORIA (manda sobre tu guía): esta es la parte ${PARTE.parte} de ${PARTE.de} y el gate (SE6) solo acepta el cierre «puente», la pregunta que abre la parte ${PARTE.parte + 1} («${(PARTE.siguiente || {}).titulo || ''}»), así que los ${CIERRES_N} son de forma «${CIERRE_FORMA}» (tipo pregunta o remate) y NINGUNO es consecuencia, legado, pendiente ni quien_decide: el gate los rechaza y el usuario no podría elegirlos. c2–c${CIERRES_N} son ${CIERRES_N - 1} puentes distintos entre sí y de c1: otra frase final que deja abierta, con otras palabras o desde otro lado (quién, qué pasó, cuánto costó, qué quedó), la MISMA pregunta que abre la parte siguiente, sin anunciarla («en la próxima parte»: P2/F9) y sin tocar cierre.invitacion (va aparte). `
        : `(texto, final, tipo, forma, consecuencia); c2–c${CIERRES_N} distintos entre sí y de c1: otra frase final y otra forma o mecanismo (consecuencia quien|perdida|reloj|despues|espera, legado, pendiente, quien_decide; a lo más una pregunta). ` +
          `Al usuario le gusta la consecuencia humana para quien vive el tema (su tiempo, su familia, su bolsillo), dicha llano. `) +
      `Cada uno: id, texto (una oración que prepara, ≥ 3 s, y la frase final), final, tipo, forma, ` +
      `consecuencia {mecanismo?, quien, verbo} si es consecuencia o legado, y por_que. Solo lo que el guion y sus cifras sostienen. Corre python3 scripts/historia.py cierres ${trabajo} --check hasta 0 fallas (F1–F9). ` +
      `DESPUÉS corre python3 scripts/historia.py cierres ${trabajo} --opciones: prueba cada opción PUESTA en el guion con el gate completo (narración y guion: un número sin respaldo en la oración que prepara, un conector que el acto 3 pierde, la forma) y marca ✗ con su FALLA las que el usuario no podría elegir. Reescribe cada ✗ (su FALLA dice qué rompe) y repite --check y --opciones hasta que las ${CIERRES_N} salgan con ✓. ` +
      `Copia en tu retorno elegibles[] y rechazadas[] TAL CUAL de la última línea RETORNO de --opciones.` +
      (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : '') +
      ' Retorno: {archivo, gate: ok|falla, fallas[], candidatos[]{id, tipo, forma, final}, elegibles[] (ids), rechazadas[]{id, falla}}.',
    { agentType: 'historia-guionista', schema: S.cierres, label: 'cierres' }) },
  (r) => [...(rel(r.archivo) !== `${trabajo}/cierres.json` ? [`archivo debe ser ${trabajo}/cierres.json`] : []),
    ...(r.gate !== 'ok' ? ((r.fallas || []).length ? r.fallas : ['cierres --check falló sin detalle: córrelo y copia sus FALLA']) : []),
    ...(r.candidatos.length !== CIERRES_N ? [`${r.candidatos.length} cierres; van ${CIERRES_N}`] : []),
    // las que el gate completo rechaza se mandan a rehacer UNA vez; si siguen, se descartan abajo (no tumban la fase)
    ...(vueltaCierres < 1 ? fuera(r).map((c) => `${c.id} no es elegible: ${porQue(r, c)}; reescríbelo y vuelve a correr cierres --opciones`) : [])], 1)
    .catch((e) => { avisar(`AVISO: no hubo opciones de cierre (${String(e.message).split('\n')[0]}): pregunta al usuario con el cierre del guion o el suyo.`); return null })
  if (CIERRES) {
    const malas = fuera(CIERRES)
    if (malas.length) avisar(`Cierres: se descartan ${malas.map((c) => `${c.id} (${porQue(CIERRES, c)})`).join(' · ')}: no pasan el gate completo con ese cierre puesto y el usuario no podría elegirlos.`)
    CIERRES = { ...CIERRES, candidatos: eleg(CIERRES) }
    if (!CIERRES.candidatos.length) {
      avisar('AVISO: ningún cierre elegible: pregunta al usuario con el cierre del guion o el suyo.')
      CIERRES = null
    } else {
      if (CIERRES.candidatos.length < CIERRES_MIN) avisar(`AVISO: solo ${CIERRES.candidatos.length} cierre(s) elegible(s) (van al menos ${CIERRES_MIN}): ofrece esos y que el usuario pueda dictar el suyo (cierres --propio${CIERRE_FORMA ? ` --forma ${CIERRE_FORMA}` : ''}).`)
      avisar(`Cierres: ${CIERRES.candidatos.map((c) => `${c.id} ${c.forma} «${c.final}»`).join(' · ')} → el usuario elige (historia.py cierres --opciones)`)
    }
  }
}

// ── 8. Animación (solo si el crítico aprueba) ────────────────────────────────
phase('Animación')
const animaciones = []
if (critica.veredicto === 'pasa') {
  for (const n of G.explica_sin_animacion) {
    const r = await conReparacion(`animación escena ${n}`, (fallos) => agentRol(
      `MODO HISTORIA (lee referencias/roles/video-animador.md, también su «Modo historia»). TRABAJO = ${trabajo}. La escena ${n} de ${trabajo}/guion.json es explica con animacion null: lee su mecanismo, brief, titulo y pasos ahí (solo esa escena). ` +
        `Reutiliza del catálogo SOLO una del mismo mecanismo que cuente lo mismo (python3 scripts/animaciones.py --lista; el gate rechaza otro mecanismo y las de los últimos videos) o escribe video/animaciones/<id>.js con meta.mecanismo (queda como plantilla para otros videos; no copies la forma de cajas de cadena.js); --check, --registrar <id> --video ${trabajo.split('/').pop()} y --asignar ${trabajo} --escena ${n} --id <id>.` +
        (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
      { agentType: 'video-animador', schema: S.animacion, phase: 'Animación', label: `animacion-${n}` }),
    (x) => [...(x.archivo !== `video/animaciones/${x.id}.js` ? [`archivo debe ser video/animaciones/${x.id}.js`] : []),
      ...(x.check !== 'ok' && !(x.fallas || []).length ? ['check falla sin detalle'] : [])], 1).catch((e) => { avisar(`AVISO: la escena ${n} sigue sin animación (${String(e.message).split('\n')[0]}).`); return null })
    if (r) animaciones.push({ escena: n, id: r.id, reutilizada: r.reutilizada, check: r.check })
  }
}

return {
  trabajo, tema, veredicto: critica.veredicto, puntajes: critica.puntajes,
  aprobado_por: aprobadoPor, aplicadas_al_cierre: aplicadasAlCierre,
  faltas_pendientes: critica.faltas.filter((x) => x.gravedad === 'bloquea'),
  mejoras: critica.faltas.filter((x) => x.gravedad === 'mejora'),
  mejoras_no_aplicadas: mejorasNoAplicadas, arreglos_rechazados: arreglosRechazados,
  encuadre: ENC ? { pregunta: ENC.pregunta, arco: ENC.arco, actos: ENC.actos, espina: ENC.espina, hilos: ENC.hilos, personajes: ENC.personajes, paleta: ENC.paleta, justicia: ENC.justicia, revelaciones: ENC.revelaciones } : null,
  verificacion: ver.map((v) => ({ eje: v.eje, confirmados: v.confirmados, una_fuente: v.una_fuente || 0, en_disputa: v.en_disputa, descartados: v.descartados, fotos: v.fotos, protagonista: v.protagonista || 0, casos: v.casos || 0 })),
  gancho: { ganador: SEL.ganador, segundo: SEL.segundo, recomendado: SEL.recomendado || SEL.ganador, por_que: SEL.por_que },
  cierres: CIERRES ? CIERRES.candidatos : null,
  guion: { escenas: G.escenas, actos: G.actos, rotulos: G.rotulos, palabras: G.palabras, segun: G.segun, secuencias: G.secuencias || 0, hilos_pagados: G.hilos_pagados, hilos_fuera: G.hilos_fuera, estimado_s: G.estimado_s, explica_sin_animacion: (G.explica_sin_animacion || []).filter((n) => !animaciones.some((x) => x.escena === n)) },
  desde: DESDE, retoque: RETOQUE, voces_cambiadas: [...voces].sort((a, b) => a - b),
  oyente: O ? { de_que: O.de_que, promesa: O.promesa, confusiones: O.confusiones.length, saltos: O.saltos.length, repeticiones: O.repeticiones, pregunta_sin_responder: O.pregunta_sin_responder } : null,
  animaciones, avisos: AVISOS_WF,
}
