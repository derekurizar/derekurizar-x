export const meta = {
  name: 'video3d',
  description: 'Guion de /video-3d: director (dirección visual por frase con el catálogo de la maqueta) → constructor por cada brief → ganchos 3D → selección → el usuario elige → guion y storyboard → crítico en modo 3D (≤ 2 pasadas) → 5 cierres → (al reanudar con el cierre elegido) el cierre y las mejoras aprobadas, antes de la voz. 0 créditos.',
  whenToUse: 'Tras `video3d.py preparar` (y la investigación). Se detiene con elegir_estilo (confianza baja; reanuda con args.estilo) y con elegir_gancho (reanuda con args.gancho); al final devuelve 5 cierres. args: {trabajo, tema, angulo (solo lo que pidió el usuario), modo (pueblo|relieve|hipotesis|express: el `modo` de video3d.json; el director lo lee como su guía de saga, no como un pedido. express = /noticia-express A MEDIDA, sin plantilla: tras el Workflow express con solo_verificar; a lo más 3 mundos y UNA sola parada, elegir_gancho_y_cierre), serie ({slug, parte, de, titulo, puente}: una parte de una serie 3D de 2 o 3 partes, solo si el usuario la pidió), estilo (id o {mundo: estilo}), gancho, datos, pistas, correcciones_aprobadas, cierre, mejoras_aprobadas, correcciones_texto, auto, fixture, sin_referencia, desde, notas, mundos, solo_mundos, correcciones, reintento, reintento_en, sin_web, permitir_fallback}. TRES PARADAS QUE NO SON DEL USUARIO SE RESUELVEN DENTRO (m583): si al guion le falta una cifra en base/datos.json, un verificador la busca, la suma con datos --sumar y el guion se repite (una vuelta; lo que no se verifica no entra y la frase se reescribe sin eso); si el guion solo falla por M3D que arregla una pieza, el constructor tiene una vuelta más; si la última crítica solo bloquea con arreglos que el crítico ya probó, se aplican (aprobado_por: arreglos_probados) y lo que el guion no acepte va a `mejoras`. Solo si eso no alcanza (o sin web: args.fixture, args.sin_web) vuelven las paradas de siempre: faltan_datos (suma lo verificado y reanuda con `reanudar`: trae el reintento de la fase, o pide args.datos), construir (construye o ajusta la pieza y reanuda con args.pistas) y corregir (si el usuario aprueba las faltas, args.correcciones_aprobadas y sigue a los cierres). Con elegir_cierre: reanuda con args.cierre (el id c1…c5 o el texto que dicte el usuario) y, si las aprobó, args.mejoras_aprobadas (true o los números de `mejoras`) y args.correcciones_texto (lo que el usuario quiera cambiar del texto): el director pone el cierre, aplica las mejoras y rehace el caption ANTES de la voz y devuelve listo_para_voz. CADA PARADA TRAE `reanudar`: los args de esta corrida tal cual más lo que pide, con un marcador «<…>» donde decide el usuario; cópialo entero con resumeFromRunId y llena los marcadores (si falta un arg ya dado, como datos o pistas, el guion se rehace). Si una fase se rechaza tras sus reparaciones y la causa se arregla fuera, el error trae los args con `reintento` ({etiqueta: N}; o reintento: N + reintento_en: etiqueta): fuerza SOLO esa llamada y lo anterior sale de la caché. desde: "retoque_visual" + notas = cambia solo lo que se ve (con la voz ya grabada corre también tiempos; sin audio todavía, solo guion --check), aplica lo que el crítico vio (y args.correcciones) y devuelve retoque_listo; con args.solo_mundos (ids) la crítica y las correcciones se quedan en esos mundos y lo que se vea en otros vuelve en `fuera_de_alcance`, sin aplicar. args.una_parada (m584, opción; el defecto son las dos paradas): el guion va con el gancho recomendado y el Workflow para UNA vez tras los cierres con elegir_gancho_y_cierre (reanudar llena gancho y cierre; si el usuario elige otro gancho, «Antes de la voz» lo pone y repite el gate). La parada del cierre trae ver (storyboard y una hoja por mundo), mapa (C3D20) y previa (m591; args.previa: true la pide y vuelve en listo_para_voz con sus comandos sobre una copia). La voz y el render los hace la sesión.',
  phases: [
    { title: 'Dirección', detail: 'video3d-director: direccion.json con la idea visual, el criterio (lugar o mecanismo), los mundos que la historia necesite (cada uno con su escala: pais, ciudad o esquema; tantos como haga falta, y se puede volver a uno), el estilo con razón y confianza, el borrador de la narración y el verbo visual del catálogo por frase; lo que el catálogo no tiene va en briefs[]' },
    { title: 'Referencia visual', detail: 'un historia-verificador por mundo de cerca (≤ 3 a la vez): cómo se ve ese lugar en la realidad, qué pasa ahí, con qué, y qué no se puede afirmar → verificacion_visual_<mundo>.json (los hechos que sostienen cada escena, C3D15)' },
    { title: 'Constructor', detail: 'un maqueta-constructor por brief (≤ 5 a la vez): módulo + ficha, maqueta_modulo.py check (lint, pureza, hojas 9:16 y 4:5) y registrar; o reutiliza un tipo del catálogo' },
    { title: 'Ganchos', detail: 'el director en modo ganchos: 5 candidatos de familias 3D distintas (evento en el segundo cero), video3d.py ganchos --check --cuadros' },
    { title: 'Selección', detail: 'video-critico en modo selección (gancho 3D, con las hojas de cada candidato): ganador y segundo; luego el usuario elige (elegir_gancho)' },
    { title: 'Guion', detail: 'el director: ganchos --usar, narración de corrido, dirección por frase final, escenas con camara, eventos, marcas y cifras con anclas dice, caption; video3d.py guion --check (C3D, V2–V5, M3D) y storyboard; los briefs nuevos van al constructor (una vuelta más si el guion sigue fallando solo por M3D); si falta una cifra en base/datos.json, un historia-verificador la busca y la suma dentro (una vuelta)' },
    { title: 'Crítica', detail: 'video-critico en modo 3D (3C1–3C15; 3C12 coteja la nota de cada cifra: alcance, población, región; coteja también hechos y los avisos del gate; 3C14 el oficio: lo que suena con sus segundos, cada texto sobre su fondo, la cámara, el cuadro lleno y el 4:5): ¿cada movimiento cuenta lo que la voz dice?, ¿un esquema se lee como lugar real?, ¿lo que se mueve insinúa un dato sin verificar?; arreglos probados en una copia; ≤ 2 pasadas, el director corrige; si la última solo bloquea con arreglos probados, se aplican y queda aprobado (aprobado_por: arreglos_probados)' },
    { title: 'Enriquecer', detail: 'el estándar de lo 3D (2026-12-12): si el crítico aprueba pero un mundo de cerca no llega a 5 en detalle o en vida y dice qué le falta, el director lo sube con el catálogo (personajes, entradas con peso, el foco y los rótulos de las partes) y, si hace falta, el constructor lo construye; guarda antes una copia del guion y la restaura si el gate no queda en 0; args.sin_enriquecer la salta' },
    { title: 'Cierres', detail: 'el director escribe 5 cierres (c1 = el del guion) y los prueba con video3d.py cierres --probar (cada uno puesto en una copia contra todos los gates); el usuario elige antes de la voz' },
    { title: 'Antes de la voz', detail: 'solo al reanudar con args.cierre, args.mejoras_aprobadas o args.correcciones_texto: el director pone el cierre elegido, aplica las mejoras sin probar que el usuario aprobó y sus correcciones de texto, rehace el caption desde el cierre, guion --check y storyboard; lo que pida una pieza va al constructor una vez → listo_para_voz' },
  ],
}

// Guías: referencias/flujo-video3d.md (la de la sesión), referencias/roles/video3d-director.md y su carpeta (el núcleo y un
// archivo por modo: el director lee solo el suyo, m585), referencias/roles/maqueta-constructor.md,
// referencias/roles/video-critico/3d.md. Los gates viven en scripts/video3d.py (C3D, G3D, V2–V5) y scripts/maqueta3d.py
// (M3D); el vocabulario de la maqueta (qué tipos existen) NO se lista aquí: lo leen los agentes con
// `maqueta3d.py catalogo` y lo valida el gate. ESCENAS_*, GANCHO_VOZ_S y DURACION_* son espejos de scripts/video3d.py (W15),
// igual que los rangos C3D1–C3D<N> y M3D1–M3D<N> que nombran las directivas (video3d.C3D_ULTIMO, maqueta3d.M3D_ULTIMO).
// ESCENAS_MAX = 9 NO es el tope de escenas: es el PISO del tope (C3D1: max(9, duración objetivo // 7) → 10 a 75 s, 12 a
// 90 s). Aquí el Workflow no conoce la duración del TRABAJO: admite hasta ESCENAS_TOPE_EF (≈ una cada 7 s del tope: 180 s,
// o 180 s también en una parte de serie) y el gate decide (m594).
const ESCENAS_MIN = 4, ESCENAS_MAX = 9
const GANCHO_VOZ_S = 6.0
const DURACION_MIN_S = 20, DURACION_MAX_S = 180
const DURACION_MAX_PARTE_S = 180   // 2026-12-08: una parte de serie 3D no va a YouTube y llega a 3 min (Instagram) (W15: video3d.py)
const CANDIDATOS = 5, CIERRES_N = 5, BRIEFS_MAX = 16, BRIEFS_POR_MUNDO = 5, CONSTRUCTORES_MAX = 5   // encargos al constructor: ≤ 5 por mundo, ≤ 16 por video, 5 a la vez en fila continua (usuario, 2026-12-12: más detalle, hasta el doble de tiempo y tokens)
const BRIEFS_CORRECCION = 2   // lo que la corrección de un retoque puede pedir al constructor
const TANDA_MUNDOS = 3, TANDA_DESDE = 5   // retoque: con 5 o más mundos de cerca, el director trabaja de 3 en 3 (una pasada con 7 llegó a 325 K de contexto)
const VERIFICADORES_MAX = 3, PUNTAJE_ESCENA_MIN = 3, PUNTAJE_DETALLE_MIN = 4   // detalle: usuario, 2026-12-11 («más detalles a las escenas»)
const PUNTAJES_ESCENA = ['detalle', 'vida', 'realismo', 'claridad']
const floja = (e) => PUNTAJES_ESCENA.some((k) => e[k] < (k === 'detalle' ? PUNTAJE_DETALLE_MIN : PUNTAJE_ESCENA_MIN))
const VUELTAS_CRITICA = 2, PUNTAJE_MIN = 3
const CONSTRUIR_VUELTAS = 2   // m583: los briefs del guion van al constructor y, si el guion sigue fallando SOLO por M3D que arregla una pieza, UNA vuelta más dentro
const PUNTAJES = ['gancho', 'claridad', 'concordancia', 'ritmo', 'promesa', 'cierre']

// ── Argumentos ───────────────────────────────────────────────────────────────
const A = typeof args === 'string' ? { trabajo: args } : (args || {})
const trabajo = String(A.trabajo || '').replace(/\/+$/, '')
// El storyboard y las hojas de escena salen de UN comando, en los dos formatos (antes las directivas mandaban además
// `maqueta3d.py escena --hoja`, que volvía a dibujar las mismas hojas: ≈ 40 s repetidos por pasada)
const STORYBOARD = `python3 scripts/video3d.py storyboard ${trabajo} (ese solo comando deja la hoja del storyboard y UNA hoja por mundo con su medida, en 9:16 y en 4:5: ${trabajo}/storyboard/hoja_9x16.jpg, ${trabajo}/storyboard_4x5/hoja_4x5.jpg, ${trabajo}/escenas/<tramo>/hoja_9x16.jpg y ${trabajo}/escenas_4x5/<tramo>/hoja_4x5.jpg; no corras aparte maqueta3d.py escena --hoja)`
if (!/^sesiones\/(video3d-[a-z0-9-]+|_fixture_video3d\/[a-z0-9_-]+)$/.test(trabajo)) throw new Error('args.trabajo debe ser sesiones/video3d-<slug> (la última línea de `python3 scripts/video3d.py preparar`).')
const tema = String(A.tema || '').trim()
if (!tema) throw new Error('args.tema: el tema del video, tal como lo dio el usuario.')
const angulo = String(A.angulo || '').trim()
const ANGULO = angulo ? ` ÁNGULO Y PEDIDOS DEL USUARIO (mandan sobre tu criterio): «${angulo}».` : ''
// m585: la saga (pueblo, relieve) o el formato (hipotesis) NO es un pedido del usuario: es el `modo` de video3d.json. La
// sesión lo pasa en args.modo y el director lo recibe como su guía de saga; si no llega, el digesto del director lo dice
// igual en su primera línea («MODO DE SAGA»). Un `angulo` antiguo que empieza con «MODO pueblo…» se sigue entendiendo.
const SAGAS = ['pueblo', 'relieve', 'hipotesis', 'express']
const SAGA = String(A.modo || '').trim().toLowerCase() || ((/^\s*MODO\s+(pueblo|relieve|hipotesis)\b/i.exec(angulo.normalize('NFD').replace(/[\u0300-\u036f]/g, '')) || [])[1] || '').toLowerCase()
if (SAGA && !SAGAS.includes(SAGA)) throw new Error(`args.modo: ${SAGAS.join(', ')} (el \`modo\` de video3d.json; una noticia express CON plantilla va por el Workflow express). «${SAGA}» no vale.`)
// /noticia-express A MEDIDA (usuario, 2026-12-14: «¿por qué ese framework limita a plantillas cuando debería ser un video 3D
// que aunque se construya es express y dura menos de 1 minuto?»): sin plantilla de su tipo, el hecho ya verificado (Workflow
// express con solo_verificar) se dirige y se construye aquí como cualquier /video-3d, con tres cosas propias: a lo más
// MUNDOS_EXPRESS mundos (NX8 a medida; espejo de express.MUNDOS_A_MEDIDA, check_workflows W16), UNA sola parada (decisión del
// 2026-11-30) y sin promesa (su puntaje no bloquea). La verdad de la noticia (NX1–NX10) la mide `guion --check`
const EXPRESS = SAGA === 'express'
const MUNDOS_EXPRESS = 3
const MUNDOS_TXT = EXPRESS ? 'A LO MÁS ' + MUNDOS_EXPRESS + ' (NX8 a medida: los que la noticia pida y ni uno más; cada mundo de más son minutos y la noticia envejece)' : 'TANTOS COMO LA HISTORIA NECESITE'
// Serie 3D (solo si el usuario la pidió; la sesión la prepara con `preparar --serie`): {slug, parte, de, titulo, puente?}
const SE = A.serie && typeof A.serie === 'object' ? A.serie : null
if (SE && !(SE.slug && SE.parte >= 1 && SE.de >= 2 && SE.de <= 3 && SE.parte <= SE.de)) throw new Error('args.serie: {slug, parte, de} con de 2 o 3 y parte de 1 a de (lo de video3d.json → serie).')
// una parte de serie llega a 3 min (no va a YouTube): el tope de escenas y de duración del Workflow es el suyo
if (EXPRESS && SE) throw new Error('args.modo "express" con args.serie: una noticia express es UN video de ≤ 60 s, nunca una parte de serie.')
const DURACION_TOPE = SE ? DURACION_MAX_PARTE_S : DURACION_MAX_S
const ESCENAS_TOPE_EF = Math.max(ESCENAS_MAX, Math.floor(DURACION_TOPE / 7))   // un video largo lleva las que necesite (video3d.py: SEG_POR_ESCENA)
// m726 (2026-12-10): la directiva de serie se arma con + y sin ningún backtick dentro de una expresión. Antes era una plantilla
// con plantillas anidadas y `…` dentro de cadenas: node la acepta, pero el parser del runtime del Workflow fallaba al cargarla
// («Unexpected token (63:560)»). check_workflows.py W18 lo vigila en todos los workflows
const TIC = String.fromCharCode(96)
const SERIE = SE ? ' SERIE 3D «' + SE.slug + '»: ESTA ES LA PARTE ' + SE.parte + ' DE ' + SE.de + ' (su título está en video3d.json → serie.titulo: léelo del digesto; m706)' + ' (referencias/flujo-video3d.md § «Serie 3D»; el digesto trae lo que ya contaron las otras partes). La parte va a TikTok, Instagram y Facebook, NUNCA a YouTube: caption sin ' + TIC + 'shorts' + TIC + ' y hasta ' + DURACION_MAX_PARTE_S + ' s (la duración es la de video3d.json). Se entiende sola y trae lo nuevo (≤ 2 hechos ya contados, en una frase; nunca «como vimos»); guion.serie = {slug, parte, de, titulo}; el titular del gancho entra en el cuadro 0 (sin ' + TIC + 'dice' + TIC + ') y su kicker NO dice la parte: el script le pone el sello «PARTE ' + SE.parte + ' DE ' + SE.de + '»' + (SE.parte > 1 ? ' con «Empieza por la Parte 1 · fijada en mi perfil»' : '') + ' y luego la etiqueta chica (S3D2; en una serie anterior al 2026-12-05 el digesto pide el kicker «Parte N de M»)' + (SE.parte === 1 ? ('; la escena 2 (o la 3, si la 2 abre la promesa) es el TEMARIO: ' + TIC + 'temario_serie: true' + TIC + ', su voz dice en ≤ 28 palabras cuántas partes son y qué cuenta cada una («Hoy, …; en la segunda, …»), sin cifras ni años, en el mundo del gancho, sin titular, marcas, cifras ni eventos (la lista de las partes la pone el script; reglas en el digesto, S3D8)') : '') + '; cada caption (tiktok, instagram, facebook) dice «Parte ' + SE.parte + ' de ' + SE.de + '»' + (SE.parte > 1 ? (' y «Empieza por la Parte 1, fijada en mi perfil»; el estilo global, la paleta y, si se puede, el mundo ' + TIC + 'pais' + TIC + ' son los de la parte 1 (no elijas otro estilo: confianza alta)') : '') + '; ' + (SE.parte < SE.de ? ('el cierre lleva ' + TIC + 'invitacion' + TIC + ', la última oración de la voz tras la frase final («Sígueme: en la … parte, …», ≤ 18 palabras, sin adelantar una cifra)' + (SE.puente ? (': el puente acordado es «' + SE.puente + '»') : '')) : ('es la última: sin ' + TIC + 'invitacion' + TIC + ', paga lo que las partes anteriores dejaron abierto')) + '. Gates S3D1–S3D6 y S3D8 en ' + TIC + 'guion --check' + TIC + '.' : ''
const NOTICIA = EXPRESS ? ' NOTICIA EXPRESS A MEDIDA (/noticia-express sin plantilla): un hecho recién ocurrido en 42–57 s estimados (≤ 60 s con la voz real), 4–6 escenas y el cierre, SIN promesa, en a lo más ' + MUNDOS_EXPRESS + ' mundos construidos en esta corrida con la vara de cualquier /video-3d (de cerca, con personajes y algo pasando en cada oración). Solo se dice lo que trae «Lo que se puede decir» de tu digesto (sección NOTICIA EXPRESS), con lo preliminar y su hora de corte, la atribución y lo sensible (NX1–NX10); lo dibujado también se afirma (NX10): ningún daño, humo ni víctima que una fuente no sostenga. NO declares ' + TIC + 'plantilla' + TIC + ' en el guion y no copies ninguna.' : ''
const CRITICA_EXPRESS = EXPRESS ? 'ES UNA NOTICIA EXPRESS A MEDIDA (sin plantilla): además de lo de siempre, lo de «Modo express» de tu guía (lo dicho frente a lo verificado, lo preliminar con su hora de corte, la atribución, lo sensible y lo dibujado: NX3–NX6 y NX10 bloquean). A diferencia de un express de plantilla, aquí SÍ puedes pedir piezas y la vara de cada mundo de cerca es la de cualquier /video-3d. No lleva promesa: puntúa ' + TIC + 'promesa' + TIC + ' por lo que el gancho deja abierto y el video responde, y no la pidas; tampoco pidas más duración (42–57 s) ni un cuarto mundo. ' : ''
// sin promesa, su puntaje no puede bloquear un express (los demás, como siempre)
const PUNTAJES_BLOQUEAN = EXPRESS ? ['gancho', 'claridad', 'concordancia', 'ritmo', 'cierre'] : ['gancho', 'claridad', 'concordancia', 'ritmo', 'promesa', 'cierre']
const ELIGE_USUARIO = !(A.auto || !!A.fixture)   // regla de oro 11: el usuario elige estilo dudoso, gancho y cierre
// m584 · UNA SOLA PARADA (opción, apagada por defecto; el usuario sigue eligiendo gancho y cierre entre 5, regla 11): el
// guion se escribe con el gancho que recomienda el crítico y el Workflow para UNA vez, tras los cierres, con los 5 ganchos,
// los 5 cierres, las mejoras, la línea C3D20 y las hojas de cada mundo; si el usuario elige otro gancho, «Antes de la
// voz» lo pone (ganchos --usar) y repite el gate. args.gancho NO entra en ninguna directiva anterior a esa fase: al
// reanudar con gancho y cierre, todo lo anterior sale de la caché. La parada doble sigue siendo el defecto.
const UNA_PARADA_PEDIDA = A.una_parada === true || EXPRESS   // un express para UNA vez (usuario, 2026-11-30)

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
          sobre: { type: 'string' }, modificar: { type: 'boolean' },
          // m587: los 3 módulos más parecidos (maqueta_modulo.py similares) y por qué no sirven
          similares: { type: 'array', items: { type: 'object', required: ['tipo'], properties: { tipo: { type: 'string' }, por_que_no: { type: 'string' } } } } } } },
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
      // m583: de una lista de arreglos ya probados, los números (1 = el primero) de los que el guion real no aceptó
      sin_aplicar: { type: 'array', items: { type: 'integer' } },
      // m301: lo que el director no puede arreglar (falta una cifra en base/datos.json, que no escribe)
      faltan_datos: { type: 'array', items: { type: 'string' } }, archivo_datos: { type: 'string' } },
  },
  // m583: lo que el verificador de las cifras que faltan sumó a base/datos.json y lo que no pudo verificar
  faltantes: {
    type: 'object', required: ['archivo', 'sumadas', 'sin_verificar'],
    properties: { archivo: { type: 'string', pattern: 'verificacion_faltantes\\.json$' }, sumadas: { type: 'array', items: { type: 'string' } },
      sin_verificar: { type: 'array', items: { type: 'string' } }, nota: { type: 'string' } },
  },
  cuadros: { type: 'object', required: ['cuadros'], properties: { cuadros: { type: 'array', items: { type: 'string' } }, nota: { type: 'string' } } },
  critica: {
    type: 'object', required: ['archivo', 'vuelta', 'veredicto', 'puntajes', 'faltas'],
    properties: { archivo: { type: 'string', pattern: 'critica\\.json$' }, vuelta: { type: 'integer' }, veredicto: { type: 'string', enum: ['pasa', 'corregir'] },
      puntajes: { type: 'object', required: PUNTAJES, properties: Object.fromEntries(PUNTAJES.map((k) => [k, { type: 'integer', minimum: 1, maximum: 5 }])) },
      escenas: { type: 'array', items: { type: 'object', required: ['mundo', ...PUNTAJES_ESCENA],
        properties: { mundo: { type: 'string' }, ...Object.fromEntries(PUNTAJES_ESCENA.map((k) => [k, { type: 'integer', minimum: 1, maximum: 5 }])), que_falta: { type: 'string' } } } },
      faltas: { type: 'array', items: { type: 'object', required: ['regla', 'gravedad', 'que', 'arreglo'],
        properties: { escena: { type: ['integer', 'null'] }, mundo: { type: 'string' }, regla: { type: 'string', pattern: '^(3C1[0-5]|3C[1-9]|C1[0-2]|C[1-9])$' }, gravedad: { type: 'string', enum: ['bloquea', 'mejora'] },
          que: { type: 'string' }, arreglo: { type: 'string' }, probado: { type: 'boolean' } } } } },
  },
  cierres: {
    type: 'object', required: ['archivo', 'candidatos', 'elegibles'],
    properties: { archivo: { type: 'string', pattern: 'cierres\\.json$' },
      candidatos: { type: 'array', items: { type: 'object', required: ['id', 'forma', 'final'], properties: { id: { type: 'string' }, forma: { type: 'string' }, final: { type: 'string' } } } },
      elegibles: { type: 'array', items: { type: 'string' } },
      rechazadas: { type: 'array', items: { type: 'object', required: ['id', 'falla'], properties: { id: { type: 'string' }, falla: { type: 'string' } } } },
      // m591: el RETORNO de `video3d.py ver` (storyboard, una hoja por mundo, la línea C3D20, la previa): lo que el usuario ve en la parada
      ver: { type: 'object', properties: { storyboard: { type: 'object' }, hojas: { type: 'array', items: { type: 'object' } }, mapa: { type: 'object' }, previa: { type: 'object' }, faltan: { type: 'array' } } } },
  },
}

const rel = (p) => String(p || '').replace(/^\.\//, '').replace(/^.*?\/(?=sesiones\/)/, '')
const fallasDe = (r, gate) => (r.fallas && r.fallas.length) ? r.fallas : [`el gate \`${gate}\` falló sin detalle: córrelo y copia sus líneas FALLA`]
const archivoEs = (r, nombre) => rel(r.archivo) === `${trabajo}/${nombre}` ? [] : [`archivo debe ser ${trabajo}/${nombre}`]
// m585 · El director lee su núcleo y SOLO los archivos de su modo (referencias/roles/video3d-director/<modo>.md), y pide el
// digesto DE ESE MODO. Antes cada llamada (222 agentes medidos) leía la guía con todos los modos, flujo-video3d.md entero
// (≈ 12,700 palabras entre las dos) y un digesto de ≈ 20,000 que no cabe en una salida. `visual` = una corrección que
// arma o cambia mundos (el retoque visual, las escenas flojas): suma mundos.md. scripts/pruebas/maqueta_orquestacion.py
// falla si un modo no tiene su archivo o si una directiva vuelve a mandar leer la guía entera.
const GUIA_DIRECTOR = {
  direccion: guia('video3d-director', 'direccion', 'mundos'),
  ganchos: guia('video3d-director', 'ganchos'),
  guion: guia('video3d-director', 'guion', 'mundos'),
  correccion: guia('video3d-director', 'correccion'),
  visual: guia('video3d-director', 'correccion', 'mundos'),
  cierres: guia('video3d-director', 'cierres'),
}
const DIGESTO_DIRECTOR = { direccion: 'direccion', ganchos: 'ganchos', guion: 'guion', correccion: 'correccion', visual: 'correccion', cierres: 'cierres' }
const GUIA_SAGA = SAGA ? ` y, por la saga, ${SAGA}.md. GUÍA DE SAGA «${SAGA}» (el modo de video3d.json: es tu guía, no un pedido del usuario)` : '; si tu digesto dice «MODO DE SAGA», lee además el archivo que nombra'
const digestoTmp = (modo) => `${trabajo}/_tmp/digesto-${DIGESTO_DIRECTOR[modo]}.md`   // m829, m625: por modo y dentro del TRABAJO (antes, uno solo en /tmp para todos)
const director = (modo) => `Eres el DIRECTOR de /video-3d: ${GUIA_DIRECTOR[modo]}${GUIA_SAGA}. No leas referencias/flujo-video3d.md ni los archivos de los otros modos. TRABAJO = ${trabajo} · tema: «${tema}».${ANGULO}${SERIE}${NOTICIA} ` +
  `Insumo, UNA vez y guardado: mkdir -p ${trabajo}/_tmp && python3 scripts/video3d.py digesto ${trabajo} --para director --modo ${DIGESTO_DIRECTOR[modo]} > ${digestoTmp(modo)} y léelo con Read (trae lo de este paso: las cifras y, del catálogo, la ficha completa de lo que el trabajo ya usa). La ficha entera de otro tipo: python3 scripts/video3d.py digesto ${trabajo} --ficha <tipo> [<tipo>…] (todos en una llamada); un lugar: … --lugares <set> [filtro]. Nunca inventes un tipo: lo que falte va en briefs. `

const DESTINO = trabajo, NOTA_CONSTRUCTOR = ''
// <constructor> este bloque es idéntico en video3d.js y encargo3d.js (lo coteja scripts/pruebas/video3d_workflow.py); DESTINO y NOTA_CONSTRUCTOR son de cada uno
// ── Constructor: un maqueta-constructor por brief, ≤ CONSTRUCTORES_MAX a la vez ─────────────────────────────────────
// FILA CONTINUA (2026-12-12): a lo más n a la vez y, al terminar uno, entra el siguiente (antes eran tandas fijas de 3 y
// cada tanda esperaba a su constructor más lento). El resultado conserva el orden de `items`.
async function enFila(items, n, fn) {
  const out = new Array(items.length)
  let i = 0
  const obrero = async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k) } }
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, obrero))
  return out
}
const resumenConstruidos = (hs) => hs.filter((r) => r.check === 'ok' && (r.registrado || r.reutilizado))
  .map((r) => `${r.brief} → tipo «${r.tipo}» (${r.clase}${r.reutilizado ? ', ya existía' : ', nuevo'}; ejemplo: ${JSON.stringify(r.ejemplo || {})})`).join('; ')
const construidos = []
// m532: dos briefs del MISMO objeto (el mismo tipo_sugerido) van a UN constructor (tres hicieron tres copias de una ladera).
// m478: un evento se construye DESPUÉS de las piezas y los objetos de su tanda, con lo ya registrado en su encargo (un
// evento se probó con las medidas de otra pieza porque la suya aún no existía). `referencia` = lo que la referencia
// visual verificó (cada rama pasa la suya).
const claveBrief = (b) => String(b.tipo_sugerido || '').trim().toLowerCase() || `#${b.id}`
// m587: un brief nuevo cita los módulos más parecidos del catálogo (`maqueta_modulo.py similares`) con su por_que_no;
// si falta, AVISO (no se exige: el constructor los busca igual). `modificar: true` no los necesita (es ese módulo).
const briefSinSimilares = (b) => !b.modificar && !(Array.isArray(b.similares) && b.similares.some((x) => x && x.tipo && String(x.por_que_no || '').trim()))
async function construir(briefs, etapa, referencia) {
  const porMundo = {}
  const lista = (briefs || []).filter((b) => { const k = b.mundo || '(sin mundo)'; porMundo[k] = (porMundo[k] || 0) + 1; return porMundo[k] <= BRIEFS_POR_MUNDO }).slice(0, BRIEFS_MAX)
  if ((briefs || []).length > lista.length) avisar(`AVISO: ${briefs.length} briefs; se construyen ${lista.length} (≤ ${BRIEFS_POR_MUNDO} por mundo, ≤ ${BRIEFS_MAX} por video).`)
  if (!lista.length) return []
  const sinSim = lista.filter(briefSinSimilares)
  if (sinSim.length) avisar(`AVISO m587: ${sinSim.map((b) => b.id).join(', ')} sin «similares» (los 3 módulos más parecidos con su por_que_no: python3 scripts/maqueta_modulo.py similares "<que_se_ve>" --clase <clase> --escala <escala>); el constructor los busca antes de escribir.`)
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
  const encargo = (g, yaHechos) => rol(
    `Eres el CONSTRUCTOR de la maqueta 3D (lee referencias/roles/maqueta-constructor.md, con su VARA DE CALIDAD: un lugar completo antes que un objeto suelto, con vida, de día y de noche). ` +
      (g.briefs.length > 1 ? `BRIEFS (${etapa}, para ${DESTINO}) QUE PIDEN EL MISMO OBJETO: UN solo módulo que sirva a todos sus usos (parámetros para lo que cambie de uno a otro): ${JSON.stringify(g.briefs)}. ` : `BRIEF (${etapa}, para ${DESTINO}): ${JSON.stringify(g.briefs[0])}. `) +
      (referencia ? `Lo que la referencia visual verificó de ese lugar (dibuja solo eso; lo demás es genérico): ${referencia} ` : '') +
      (yaHechos ? `En esta misma tanda YA se construyó (si tu encargo corre sobre una de estas piezas, pruébalo con ELLA y lee su estado publicado, no copies sus cuentas): ${yaHechos}. ` : '') +
      (g.briefs.some((b) => b.modificar) ? 'El brief trae `modificar: true`: es CAMBIAR un módulo que ya existe (lo que se ve, no sus parámetros): edítalo como dice tu guía («Modificar un módulo que ya existe»), sin romper su ficha ni lo que ya lo usa, y vuelve a pasar check y registrar. ' :
        'Mira primero si el catálogo ya lo tiene: los «similares» del brief y python3 scripts/maqueta_modulo.py similares "<que_se_ve>" --clase <clase> --escala <escala>; si uno sirve con sus parámetros, devuélvelo reutilizado. Si no, lee el contrato de tu clase (python3 scripts/maqueta_modulo.py contrato --clase <clase>, no la guía entera) y escribe el módulo y su ficha. ') +
      'Deja python3 scripts/maqueta_modulo.py check <clase>/<tipo> en 0, mira su hoja (de día y a otra hora) y regístralo con maqueta_modulo.py registrar. ' +
      NOTA_CONSTRUCTOR + 'Retorno: {tipo, clase, modulo, check, registrado, reutilizado, fallas[], vueltas, lecturas, s_por_cuadro, ejemplo, nucleo[]}.',
    { agentType: 'maqueta-constructor', schema: S.modulo, phase: 'Constructor', label: `constructor-${g.briefs.map((b) => b.id).join('-') || g.clave}` })
    .then((r) => ({ brief: g.briefs.map((b) => b.id).join('+'), ...r }))
    .catch((e) => { avisar(`AVISO: el constructor del brief ${g.briefs.map((b) => b.id).join('+')} no terminó (${String(e.message).split('\n')[0]}).`); return { brief: g.briefs.map((b) => b.id).join('+'), check: 'falla', registrado: false, reutilizado: false, fallas: ['no terminó'] } })
  for (const [n, deEtapa] of etapas.entries()) {
    const yaHechos = n ? resumenConstruidos(hechos) : ''
    hechos.push(...await enFila(deEtapa, CONSTRUCTORES_MAX, (g) => encargo(g, yaHechos)))
  }
  for (const r of hechos) {
    if (r.check !== 'ok' || !(r.registrado || r.reutilizado)) avisar(`AVISO: brief ${r.brief}: no quedó un tipo usable (${(r.fallas || []).join('; ') || r.check}); el director cuenta esa frase con lo que hay.`)
    if ((r.nucleo || []).length) avisar(`NÚCLEO (brief ${r.brief}, tipo ${r.tipo}): ${r.nucleo.join(' · ')} — cambio para quien mantiene motor.js / maqueta3d.py.`)
  }
  construidos.push(...hechos)
  return hechos
}
// </constructor>

// ── La referencia visual: cómo es cada lugar de cerca en la realidad (lo que se dibuja también se afirma) ─────────────
// Un historia-verificador por mundo de cerca (≤ VERIFICADORES_MAX a la vez), con la misma plantilla → {refs, txt}.
const referenciar = async (cerca, deDonde) => {
  const refs = []
  for (let i = 0; i < cerca.length; i += VERIFICADORES_MAX) {
    const tanda = await Promise.all(cerca.slice(i, i + VERIFICADORES_MAX).map((m) => rol(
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
  const directivaRetoque = (extra, tanda, n) => director('visual') +
    `MODO RETOQUE VISUAL. LA VOZ NO SE TOCA (si ya está grabada, no se regraba): no cambies ni una palabra de ningún \`texto\`, ni el número de escenas, ni n, tipo, acto, secuencia, el titular y la voz del gancho ni el \`final\` del cierre. Cambia SOLO lo visual (mundos con su ficha \`escena\`, su hora y su estilo; el mundo de cada escena y sus \`cambios\`; cámaras, eventos, marcas, anotaciones). ${ALCANCE_TXT}NOTAS DEL USUARIO: «${notas}». ` +
    `Itera con python3 scripts/video3d.py guion ${trabajo} --check hasta 0, ${TIEMPOS_R}; después ${STORYBOARD}; mira la hoja de cada mundo. ` +
    (tanda ? `EN ESTA PASADA (${n + 1} de ${tandasR.length}) trabaja SOLO estos mundos y las escenas que pasan en ellos: ${tanda.map((m) => m.id).join(', ')}. Los demás mundos y sus escenas NO se tocan (los hace otra pasada); las hojas, solo las de tus mundos. ` : '') +
    (referenciaDe(tanda) ? `REFERENCIA VISUAL (usa sus ids en escena.sostiene; lo que no esté ahí es \`generico\` o va a no_afirmar; suma sus verificacion_visual_<mundo>.json con video3d.py datos si traen cifras): ${referenciaDe(tanda)} ` : '') +
    `Lo que el catálogo no tenga, en briefs (≤ ${BRIEFS_POR_MUNDO} por mundo, con su \`mundo\`; ESCENARIOS completos antes que objetos sueltos). ` + (extra || '') +
    'Retorno: {archivo, gate, fallas[], escenas, estimado_s, tipos_usados[], storyboard, briefs[], aplicadas[]}.'
  let GR = null
  const briefsT = [], aplicadasT = []
  for (const [n, tanda] of tandasR.entries()) {
    GR = await conRep(tanda ? `Retoque visual (${tanda.map((m) => m.id).join(', ')})` : 'Retoque visual', (fallos) => rol(directivaRetoque(fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : '', tanda, n),
      { agentType: 'video3d-director', schema: S.guion, phase: 'Guion', label: tanda ? `retoque-visual-${n + 1}` : 'retoque-visual' }),
      (r) => r.gate !== 'ok' ? fallasDe(r, 'video3d.py guion --check y tiempos') : [...archivoEs(r, 'guion.json'), ...(!r.storyboard ? ['devuelve la ruta de la hoja del storyboard'] : [])], 2)
    briefsT.push(...(GR.briefs || [])); aplicadasT.push(...(GR.aplicadas || []))
  }
  GR = { ...GR, briefs: briefsT, aplicadas: [...new Set(aplicadasT)] }
  if (tandasR.length > 1) log(`Retoque visual: ${tandasR.length} pasadas del director (${cercaR.length} mundos de cerca, de ${TANDA_MUNDOS} en ${TANDA_MUNDOS})`)
  if (GR.briefs.length) {
    const hechosR = await construir(GR.briefs, 'retoque visual', REFERENCIA_TXT)
    const usables = resumenConstruidos(hechosR)
    if (usables) GR = await conRep('Retoque visual (con lo construido)', (fallos) => rol(directivaRetoque(`El constructor registró: ${usables}: úsalo. ${fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : ''}`),
      { agentType: 'video3d-director', schema: S.guion, phase: 'Guion', label: 'retoque-construido' }),
      (r) => r.gate !== 'ok' ? fallasDe(r, 'video3d.py guion --check y tiempos') : archivoEs(r, 'guion.json'), 1)
  }
  phase('Crítica')
  const CR = await rol(
    `MODO 3D (${guia('video-critico', '3d')}), ACOTADO A LO VISUAL de un retoque: TRABAJO = ${trabajo}. La voz y el texto no se juzgan. Lee ${trabajo}/guion.json, ${trabajo}/direccion.json y UNA hoja por mundo en ${trabajo}/escenas/<tramo>/hoja_9x16.jpg (python3 scripts/maqueta3d.py escena ${trabajo}/maqueta.json imprime la medida de cada tramo). ` +
      `NOTAS DEL USUARIO que el retoque debía cumplir: «${notas}». Puntúa cada mundo de cerca en \`escenas[]\` (detalle, vida, realismo, claridad; 1–5, con que_falta) y escribe las faltas (3C2, 3C5, 3C9–3C11 y 3C14 en lo que se ve) con su arreglo y, en cada una, \`mundo\` (el id del mundo de esa escena). ` +
      (ALCANCE.length ? `${ALCANCE_TXT}Mira y puntúa esos mundos; si ves algo en otro, anótalo con su \`mundo\` y gravedad mejora: no se va a corregir en este retoque. ` : '') +
      `Escribe ${trabajo}/critica.json.`,
    { agentType: 'video-critico', schema: S.critica, phase: 'Crítica', label: 'critica-retoque' })
  const flojasR = (CR.escenas || []).filter((e) => dentro(e.mundo) && floja(e))
  const faltasIn = CR.faltas.filter((x) => dentro(x.mundo)), fueraR = CR.faltas.filter((x) => !dentro(x.mundo))
  if (fueraR.length) avisar(`Retoque: ${fueraR.length} falta(s) del crítico en mundos fuera del alcance (${[...new Set(fueraR.map((x) => x.mundo))].join(', ')}): no se aplican (m544).`)
  // Lo que el crítico vio se corrige aquí mismo, en UNA pasada del director y sin otra crítica (antes las mejoras volvían
  // en el reporte y la sesión las aplicaba a mano). args.correcciones: lo que la sesión o el usuario vieron en las hojas.
  const correcciones = String(A.correcciones || '').trim()
  let aplicadasR = [], sinAplicarR = []
  if (faltasIn.length || flojasR.length || correcciones) {
    const antes = GR
    GR = await conRep('Correcciones del retoque', (fallos) => rol(director('visual') +
      `MODO CORRECCIÓN DE UN RETOQUE VISUAL. LA VOZ YA ESTÁ GRABADA: no cambies ningún texto, ni n, tipo, acto, secuencia, el gancho ni el final. ` +
      `Aplica las faltas del crítico: las que traen probado true, TAL CUAL (si su arreglo termina con «cambios: […]», con video3d.py aplicar --lote y ese JSON); las demás, resuélvelas tú con el catálogo (la cámara, calculada con video3d.py encuadre; parámetros de una pieza, un actor, un evento, la hora) y pruébalas antes de escribirlas con video3d.py probar --cambios. ` +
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
        GR = await conRep('Correcciones del retoque (con lo construido)', (fallos) => rol(director('visual') +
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
    const CR2 = await rol(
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
  const flojasFin = escenasR.filter((e) => floja(e))
  const quedaR = flojasFin.length > 0 || faltasR.some((x) => x.gravedad === 'bloquea')
  return cerrar({ trabajo, tema, veredicto: quedaR ? 'corregir' : 'retoque_listo', etapa: 'retoque_visual',
    escenas: escenasR, segunda_lectura: segunda, faltas_pendientes: faltasR.filter((x) => x.gravedad === 'bloquea'), mejoras: faltasR.filter((x) => x.gravedad === 'mejora'),
    corregidas: aplicadasR, sin_aplicar: sinAplicarR, fuera_de_alcance: fueraR,
    ...(quedaR ? { reanudar: reanudar({ correcciones: pedir('lo que el usuario aprobó corregir de faltas_pendientes, o lo que vio en las hojas') }) } : {}),
    storyboard: GR.storyboard, tipos_usados: GR.tipos_usados, avisos: AVISOS_WF })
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
const DIR = await conRep('Dirección', (fallos) => rol(director('direccion') +
  `MODO DIRECCIÓN: escribe ${trabajo}/direccion.json (idea_visual, criterio lugar|mecanismo, mundos {id: mundo} — ${MUNDOS_TXT}, cada uno con su escala (el lugar en pais o ciudad; la escena humana o el mecanismo en esquema), y se puede volver a uno —, con su FICHA DE ESCENA («escena»: que_pasa, quien, con_que, se_mueve, sostiene[]; C3D14), su «hora» con «hora_razon» si no es de día (C3D19) y su «estilo» si no es el global —, estilo {id, razon, confianza, candidatos} (el global; cada mundo puede llevar el suyo), protagonista, borrador de la narración, frases[] con el mundo y el verbo visual del catálogo por oración, dudas_visuales por mundo (lo que quieres dibujar y hay que verificar: cómo se ve, qué pasa, con qué), briefs[] (≤ ${BRIEFS_POR_MUNDO} por mundo, ≤ ${BRIEFS_MAX}; cada uno con su «mundo»; ESCENARIOS completos antes que objetos sueltos), no_afirmar). ` +
    `EL ESTILO SE DECIDE POR MUNDO con lo que cada estilo dibuja (digesto: «Estilos» y «Qué estilo puede ir en cada mundo»): para cada mundo, el estilo que mejor cuenta SU idea, y en estilo.razon por qué no el segundo mejor; \`dia\` no es obligatorio en las escenas de cerca y un mundo \`pais\` puede ir en un estilo de Blender si solo usa lo que Blender dibuja. Al terminar corre python3 scripts/video3d.py estilo ${trabajo} --check: si falla (el estilo global domina los últimos videos), pon confianza "baja", candidatos y el mismo cuadro en cada uno. ` +
    'Si ni el lugar ni el mecanismo se entienden mejor viéndolos moverse, criterio "ninguno" y en nota el flujo que le toca. ' +
    'Retorno: {archivo, idea_visual, criterio, mundos[]{id, escala, para}, estilo, protagonista, frases[], briefs[], nota}.' +
    (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
  { agentType: 'video3d-director', schema: S.direccion, phase: 'Dirección', label: 'direccion' }), validarDireccion, 2)
log(`Dirección: «${DIR.idea_visual}» · ${DIR.criterio} · mundos ${DIR.mundos.map((m) => `${m.id} (${m.escala})`).join(' → ')} · estilo ${DIR.estilo.id} (${DIR.estilo.confianza}) · ${DIR.frases.length} frases · ${DIR.briefs.length} brief(s)`)
if (DIR.criterio === 'ninguno') {
  return cerrar({ trabajo, tema, veredicto: 'no_es_3d', etapa: 'direccion', nota: DIR.nota || '', avisos: AVISOS_WF })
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
// m594: la pregunta de las capas de `plano` («todas o la versión limpia»; usuario, 2026-11-15) no es una parada propia: la
// sesión la hace en elegir_estilo si plano es candidato o, si el Workflow no paró por el estilo, en elegir_gancho; la
// respuesta viaja en args.pistas (llega al MODO GUION, que escribe mundo.capas).
const CAPAS_PLANO = 'Algún mundo va (o puede ir) en el estilo plano: enséñale al usuario el mismo cuadro con todas las capas y en versión limpia (mundo.capas: curvas, batimetria, reticula), y pon su respuesta en args.pistas al reanudar.'
const PREGUNTA_CAPAS = !A.pistas && [estilo, ...Object.values(ESTILO_POR_MUNDO || DIR.estilo.propuesta_por_mundo || {})].includes('plano')
const ESTILO_MUNDOS = ESTILO_POR_MUNDO ? `ESTILO POR MUNDO (lo eligió el usuario: cópialo TAL CUAL a mundos.<id>.estilo; no lo unifiques): ${JSON.stringify(ESTILO_POR_MUNDO)}. ` : ''
if (ELIGE_USUARIO && !A.estilo && DIR.estilo.confianza === 'baja') {
  // m538: los cuadros de estilos/ se dibujaron en Dirección, antes de que el constructor hiciera las piezas del brief (el
  // sustituto salió como una ciudad de edificios y no servía para comparar): con lo ya construido, se rehacen
  let cuadrosEstilo = DIR.estilo.cuadros || []
  if (resumenConstruidos(H1)) {
    const CE = await rol(director('direccion') +
      `PRUEBAS DE ESTILO (no cambies direccion.json salvo estilo.cuadros): el constructor ya registró lo que pediste: ${resumenConstruidos(H1)}. Rehaz ${trabajo}/estilos/<id>/maqueta.json de CADA candidato (${(DIR.estilo.candidatos || []).join(', ')}) con esas piezas en vez del sustituto que usaste (el mismo mundo y la misma cámara en todos; solo cambia el estilo) y dibuja su cuadro: python3 scripts/maqueta3d.py cuadro <ruta> --t 0.5 --salida ${trabajo}/estilos/<id>. Mira los cuadros UNA vez: tienen que servir para comparar. ` +
      'Retorno: {cuadros[] (la ruta del cuadro de cada candidato), nota}.',
      { agentType: 'video3d-director', schema: S.cuadros, phase: 'Dirección', label: 'estilos-con-piezas' })
      .catch((e) => { avisar(`AVISO: las pruebas de estilo no se rehicieron con las piezas construidas (${String(e.message).split('\n')[0]}): los cuadros son los del sustituto.`); return null })
    if (CE && CE.cuadros.length) cuadrosEstilo = CE.cuadros
  }
  avisar(`Estilo: confianza baja entre ${(DIR.estilo.candidatos || []).join(', ')} → el usuario elige (cuadros en ${trabajo}/estilos/)`)
  return cerrar({ trabajo, veredicto: 'elegir_estilo', etapa: 'estilo', candidatos: DIR.estilo.candidatos, recomendado: DIR.estilo.id, razon: DIR.estilo.razon,
    propuesta_por_mundo: DIR.estilo.propuesta_por_mundo || null,
    reanudar: reanudar({ estilo: pedir('el id del estilo que elija el usuario, o el objeto {mundo: estilo}') }),
    // m594: las capas del estilo plano no son una parada propia; la sesión las pregunta aquí, junto con el estilo
    ...((DIR.estilo.candidatos || []).includes('plano') ? { capas_plano: CAPAS_PLANO, reanudar_opcional: { pistas: 'si elige plano: las capas que quiere («capas de plano: todas», o «limpio, sin curvas ni batimetria»)' } } : {}),
    nota: 'Reanuda con resumeFromRunId y los args de `reanudar`, con estilo = el id elegido, o {mundo: estilo} (p. ej. propuesta_por_mundo tal cual) si va uno por mundo.',
    cuadros: cuadrosEstilo, construidos, avisos: AVISOS_WF })
}

// ── 3. Ganchos (los escribe el director: ganchos.json necesita su estilo, su mundo y eventos del catálogo) ──────
phase('Ganchos')
const invocarGanchos = (fallos, faltasSel) => rol(director('ganchos') +
  `MODO GANCHOS: escribe ${trabajo}/ganchos.json con el estilo «${estilo}» y lo de direccion.json. ${ESTILO_QUIEN}${ESTILO_MUNDOS}` +
  `${CANDIDATOS} candidatos de familias 3D distintas (evento en el segundo cero, voz ≤ ${GANCHO_VOZ_S} s con verbo, titular que se entiende sin sonido). ` +
  'La VOZ abre distinto en cada uno (R16–R18; lo que pide este modo está en «Rotación del gancho» del digesto, y la familia 3D no decide la apertura): ≥ 4 aperturas distintas, una «En Guatemala, …» (sujeto y verbo después) y una pregunta abierta («¿Por qué…?», «¿De dónde…?») cuyo titular es la pregunta y que trae respuesta{dato: id verificado, texto} junto a id, familia y escena, sin adelantar un número de la respuesta; si lo verificado no trae un porqué, sin_pregunta: "<razón>" en la raíz de ganchos.json. ' +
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
let K = await conRep('Ganchos', (f) => invocarGanchos(f, null), validarGanchos, 2)
log(`Ganchos: ${K.candidatos.map((c) => `${c.id} ${c.familia} «${c.titular}»`).join(' · ')}`)

// ── 4. Selección ─────────────────────────────────────────────────────────────
phase('Selección')
const seleccionar = (vuelta) => conRep('Selección', (fallos) => rol(
  `MODO SELECCIÓN DE UN GANCHO 3D (${guia('video-critico', 'seleccion', '3d')}: de 3d.md, «Selección del gancho 3D»). TRABAJO = ${trabajo} · vuelta ${vuelta}.${ANGULO} ` +
    `Lee ${trabajo}/ganchos.json (la escena 1 de cada candidato), mira UNA vez la hoja de cada uno en ${trabajo}/ganchos/<id>/ y el digesto del crítico (python3 scripts/video3d.py digesto ${trabajo} --para critico: rotación y rendimiento real). ` +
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
  K = await conRep('Ganchos (rehacer)', (f, i) => invocarGanchos(f, i === 0 ? SEL.faltas : null), validarGanchos, 1)
  SEL = await seleccionar(2)
}
if (SEL.ganador === null) return cerrar({ trabajo, tema, veredicto: 'corregir', etapa: 'seleccion', faltas_pendientes: SEL.faltas, ganchos: K.candidatos, avisos: AVISOS_WF })
// m584: con la pregunta de las capas del estilo plano pendiente (su respuesta, args.pistas, entra en el MODO GUION) la
// parada única no puede escribir el guion antes de preguntar: vuelve la parada doble y `reanudar` la apaga
const UNA_PARADA = ELIGE_USUARIO && UNA_PARADA_PEDIDA && !PREGUNTA_CAPAS
if (ELIGE_USUARIO && !A.gancho && !UNA_PARADA) {
  if (UNA_PARADA_PEDIDA) avisar('AVISO: args.una_parada con el estilo plano: antes del guion hay que preguntar las capas, así que esta corrida para dos veces (gancho y cierre); `reanudar` lleva una_parada: false (m584).')
  avisar(`Ganchos: el usuario elige entre ${K.candidatos.length} (recomendado ${SEL.ganador}, segundo ${SEL.segundo || '—'}); hojas en ${trabajo}/ganchos/<id>/`)
  return cerrar({ trabajo, veredicto: 'elegir_gancho', etapa: 'gancho', estilo, candidatos: K.candidatos, recomendado: SEL.ganador, segundo: SEL.segundo, por_que: SEL.por_que,
    ...(PREGUNTA_CAPAS ? { capas_plano: CAPAS_PLANO } : {}),
    reanudar: reanudar({ gancho: pedir('el id del gancho que elija el usuario'), ...(PREGUNTA_CAPAS ? { pistas: pedir('las capas del estilo plano que eligió el usuario: «capas de plano: todas», o «limpio, sin curvas ni batimetria»') } : {}), ...(UNA_PARADA_PEDIDA ? { una_parada: false } : {}) }),
    construidos, avisos: AVISOS_WF })
}
const gancho = A.gancho || SEL.ganador
if (!K.candidatos.some((c) => c.id === gancho)) fail(`args.gancho «${gancho}» no es un candidato de ganchos.json (${K.candidatos.map((c) => c.id).join(', ')}).`)
const elegidoPor = A.gancho ? 'usuario' : 'critico'
// m584: el gancho con que se ESCRIBE el guion. En la parada única es siempre el recomendado (así args.gancho, que llega al
// reanudar, no cambia ninguna directiva anterior y todo sale de la caché); el del usuario lo pone «Antes de la voz».
const ganchoGuion = UNA_PARADA ? SEL.ganador : gancho
const porGuion = UNA_PARADA ? 'critico' : elegidoPor
const CAMBIA_GANCHO = UNA_PARADA && !!A.gancho && A.gancho !== ganchoGuion

// ── 5. Guion (+ storyboard; los briefs nuevos van al constructor UNA vez) ───────────────────────────────────────
phase('Guion')
// m301: un guion que solo falla porque falta una cifra en base/datos.json no se repara (el director no escribe en
// base/). m583: lo que falta se verifica DENTRO (abajo, conDatos); solo si tras esa vuelta sigue faltando, o sin web, el
// Workflow se detiene con `faltan_datos` y la sesión suma lo verificado (video3d.py datos --sumar) y reanuda.
let FALTAN = null
// m369: en la fase Guion, un guion que solo falla por gates M3D y trae briefs (lo que lo arregla es una pieza nueva, no el
// director) no gasta reparaciones: pasa al constructor (hasta CONSTRUIR_VUELTAS, m583) y, si aun así sigue fallando, el
// Workflow devuelve `construir`
let ACEPTA_M3D = false, M3D_PIEZAS = null
const soloM3D = (r) => ACEPTA_M3D && r.gate !== 'ok' && (r.fallas || []).length > 0 && r.fallas.every((x) => /\bM3D\d+/.test(x)) && (r.briefs || []).length > 0
const validarGuion = (r) => ((r.faltan_datos || []).length && r.gate !== 'ok') ? (FALTAN = r, []) : soloM3D(r) ? (M3D_PIEZAS = r, []) : r.gate !== 'ok' ? fallasDe(r, 'video3d.py guion --check') : [
  ...archivoEs(r, 'guion.json'),
  ...(r.escenas < ESCENAS_MIN || r.escenas > ESCENAS_TOPE_EF ? [`${r.escenas} escenas; van ${ESCENAS_MIN}–${ESCENAS_TOPE_EF} (≈ una cada 7 s del objetivo)`] : []),
  ...(r.estimado_s > DURACION_TOPE * 1.2 ? [`estimado ${r.estimado_s} s: el tope es ${DURACION_TOPE} s`] : []),
  ...(!r.storyboard ? ['corre python3 scripts/video3d.py storyboard y devuelve la ruta de la hoja'] : []),
]
const directivaGuion = (extra) => director('guion') +
  (A.datos ? `DATOS SUMADOS POR LA SESIÓN desde la pasada anterior (base/datos.json): ${A.datos}. Si guion.json ya existe y ahora pasa guion --check, no lo reescribas: corre storyboard y las hojas. ` : '') +
  // m369: lo que la sesión midió fuera del Workflow (un gate M3D tras construir, una hoja) llega también al MODO GUION
  (A.pistas ? `PISTAS DE LA SESIÓN (lo que se midió fuera; aplícalo): «${String(A.pistas).trim()}». ` : '') +
  `MODO GUION: el gancho es «${ganchoGuion}» (python3 scripts/video3d.py ganchos ${trabajo} --usar ${ganchoGuion} --por ${porGuion}); estilo «${estilo}». ${ESTILO_QUIEN}${ESTILO_MUNDOS}` +
  `Escribe PRIMERO la narración de corrido (guion.narracion), actualiza direccion.json → frases con ella y DESPUÉS repártela sin cambiar una palabra en las escenas que necesite (≥ ${ESCENAS_MIN}; ≈ una cada 7 s) con camara, eventos, marcas y cifras con anclas dice, el cierre y el caption. Cada mundo de cerca con su ficha \`escena\` (C3D14–C3D18) y su hora (C3D19). ` +
  (REFERENCIA_TXT ? `REFERENCIA VISUAL (usa sus ids en escena.sostiene; lo que no esté ahí es \`generico\` o va a no_afirmar): ${REFERENCIA_TXT} ` : '') +
  `Corre python3 scripts/video3d.py guion ${trabajo} --check hasta 0 fallas (C3D1–C3D25, M3D1–M3D21: cada escena de cerca llena, variada y viva), luego ${STORYBOARD}, y mira la hoja del storyboard y UNA hoja por mundo. ` +
  (construidos.length ? `Tipos del constructor: ${resumenConstruidos(construidos) || 'ninguno usable'}. ` : '') +
  `Si aparece algo que el catálogo no tiene, cuéntalo con lo que hay y devuélvelo en briefs (≤ ${BRIEFS_POR_MUNDO} por mundo, con su \`mundo\`). ` +
  'Si guion --check falla SOLO porque a un número de la voz o de la pantalla (V2, C3D5; también un año) le falta su cifra en base/datos.json, no lo esquives ni reescribas: tú no escribes en base/. Devuelve gate falla, `faltan_datos` (cada número con su escena: «1541 · escena 2») y, si preparaste un archivo {cifras: […]} con su url y cita literal, `archivo_datos`: un verificador lo revisa y suma lo que se sostenga. ' + (extra || '') +
  'Retorno: {archivo, gate, fallas[], escenas, estimado_s, tipos_usados[] (los tipos del catálogo que usa), storyboard (ruta de la hoja), briefs[], aplicadas[], faltan_datos?[], archivo_datos?}.'
// m589: `etiqueta` = el agente que se quedó sin el dato cuando NO es el primer guion. Ahí cambiar args.datos rehacía el
// guion entero (args.datos entra en la directiva del guion, que va antes en la caché): se reanuda con un reintento de esa
// llamada y los demás args tal cual.
const faltanDatos = (r, etiqueta) => cerrar({ trabajo, tema, veredicto: 'faltan_datos', etapa: etiqueta || 'guion', gancho, estilo, faltan: r.faltan_datos, archivo_datos: r.archivo_datos || null,
  verificado_dentro: Object.keys(DATOS_DENTRO).length ? DATOS_DENTRO : null,
  reanudar: etiqueta ? conReintento(etiqueta) : reanudar({ datos: pedir('lo que sumaste con datos --sumar (un texto distinto al de una reanudación anterior)') }),
  nota: `${Object.keys(DATOS_DENTRO).length ? 'Un verificador ya buscó lo que faltaba dentro del Workflow (verificado_dentro) y el guion aún pide datos. ' : ''}Revisa y suma lo verificado: python3 scripts/video3d.py datos ${trabajo} --sumar <verificacion_*.json${r.archivo_datos ? ' o ' + r.archivo_datos : ''}> (suma también el año de cada hecho fechado); luego reanuda con resumeFromRunId y los args de \`reanudar\`${etiqueta ? ` tal cual (traen el reintento de «${etiqueta}»; no cambies args.datos: rehace el guion)` : ', con datos = lo que sumaste'}.`,
  avisos: AVISOS_WF })

// m583 · `faltan_datos` se resuelve DENTRO (el 27 % de las piezas paraba aquí). Un verificador busca lo que falta con las
// reglas de siempre (regla de oro 1: fuente primaria, segunda fuente, cita literal guardada), lo suma con `datos --sumar`
// (que solo deja entrar lo verificado) y la fase se repite UNA vez con esos datos; lo que no se pudo verificar NO entra y
// el director reescribe esa frase sin eso. Si tras esa vuelta aún falta algo, la parada de siempre. Sin web (args.fixture,
// args.sin_web) no hay verificador. El patrón es el del verificador de express.js; el agente, el de la referencia visual.
const VERIFICA_DENTRO = !A.fixture && !A.sin_web
const DATOS_DENTRO = {}   // etiqueta de la fase → {archivo, sumadas[], sin_verificar[]} (viaja en el retorno)
const verificarFaltantes = (r, etiqueta, fase) => rol(
  `Eres el verificador de LAS CIFRAS QUE LE FALTAN al guion de un /video-3d (lee referencias/roles/historia-verificador.md para el método: fuente primaria u oficial antes que prensa, segunda fuente independiente, cita literal de una página guardada con python3 scripts/historia.py leer <url>, cuatro veredictos; sin fotos). TRABAJO = ${trabajo} · tema: «${tema}». No hay encuadre.json: no corras historia.py digesto. ` +
    `El director escribió el guion y \`video3d.py guion --check\` falla SOLO porque estos números de la voz o de la pantalla no tienen su cifra en ${trabajo}/base/datos.json: ${r.faltan_datos.join('; ')}. ` +
    (r.archivo_datos ? `El director dejó lo que encontró en ${rel(r.archivo_datos)} (con url y cita, SIN verificar: es tu punto de partida, no un respaldo). ` : '') +
    'Mira primero los verificacion_*.json y hallazgos_*.json del TRABAJO: no repitas lo verificado, y si el número ya está ahí verificado y solo faltó sumarlo, súmalo. Por cada número: ≤ 3 búsquedas y ≤ 4 lecturas (≤ 10 min en total); el valor es el de la cita, sin redondear ni extrapolar. Un AÑO que la voz dice se respalda con un hecho fechado (`fecha` AAAA-…) cuya cita literal trae ese año: `datos --sumar` lo vuelve la cifra anio-AAAA. ' +
    `Escribe ${trabajo}/verificacion_faltantes.json {eje: "faltantes", hechos[] (ids faltantes-hNN), cifras[] (ids faltantes-cNN: concepto, valor, unidad, periodo, estado confirmado|una_fuente|en_disputa|no_confirmado, fuentes[{url, medio, archivo, cita, fecha}], nota), fotos: [], videos: [], huecos[]} (si ya existe, amplíalo sin borrar lo que tiene), ciérralo con python3 scripts/historia.py hechos ${trabajo} --check --eje faltantes --sin-fotos (si falla solo por dominios sin clasificar, dilo en nota y sigue) y corre python3 scripts/video3d.py datos ${trabajo} --sumar ${trabajo}/verificacion_faltantes.json: solo entra lo verificado (lo que deja fuera lo dice con AVISO). ` +
    'LO QUE NO SE VERIFICA NO ENTRA: va en sin_verificar[] con su porqué, y el director reescribirá esa frase sin el número. No fuerces un veredicto. ' +
    'Retorno: {archivo, sumadas[] («número · id de la cifra»), sin_verificar[] («número · por qué»), nota}.',
  { agentType: 'historia-verificador', schema: S.faltantes, phase: fase, label: `verificador-faltantes${etiqueta === 'guion' ? '' : '-' + etiqueta}` })
  .catch((e) => { avisar(`AVISO: el verificador de lo que falta no terminó (${String(e.message).split('\n')[0]}): queda la parada faltan_datos.`); return null })
const textoDatos = (VF) => `DATOS VERIFICADOS DENTRO DEL WORKFLOW y ya sumados a base/datos.json (${rel(VF.archivo)}): ${VF.sumadas.join('; ') || 'ninguno'}. ` +
  (VF.sin_verificar.length ? `NO SE PUDIERON VERIFICAR, así que NO ENTRAN: ${VF.sin_verificar.join('; ')}. Reescribe esas frases SIN ese número ni lo que afirmaba (en la narración, la escena, sus anclas y los captions): lo que no se verificó no se dice ni se declara como hueco (H37). ` : '') +
  'guion.json ya existe: no lo rehagas; corrige lo que haga falta, pon los ids nuevos en sus cifras, deja guion --check en 0 y corre storyboard y las hojas. Si AÚN falta un dato, devuélvelo otra vez en faltan_datos. '
// conDatos(etiqueta, fase, corre): `corre(extra, sufijo)` es el conRep de esa fase (su validador deja FALTAN cuando lo único
// que falla es un dato). → [retorno, etiqueta]: la etiqueta de la ÚLTIMA llamada del director (la que se fuerza con un reintento).
// Las directivas de la primera llamada no cambian: al reanudar, ella y el verificador salen de la caché.
async function conDatos(etiqueta, fase, corre) {
  FALTAN = null
  const r = await corre('', '')
  if (!FALTAN || !VERIFICA_DENTRO) return [r, etiqueta]
  const pedido = FALTAN
  avisar(`${fase}: faltan ${pedido.faltan_datos.length} dato(s) en base/datos.json (${pedido.faltan_datos.join('; ')}) → un verificador los busca dentro del Workflow (m583; una vuelta).`)
  const VF = await verificarFaltantes(pedido, etiqueta, fase)
  if (!VF) return [r, etiqueta]
  DATOS_DENTRO[etiqueta] = { archivo: rel(VF.archivo), sumadas: VF.sumadas, sin_verificar: VF.sin_verificar }
  FALTAN = null
  phase(fase)
  return [await corre(textoDatos(VF), '-datos'), `${etiqueta}-datos`]
}
ACEPTA_M3D = true
const RG = await conDatos('guion', 'Guion', (extra, suf) => conRep(suf ? 'Guion (con los datos verificados)' : 'Guion', (fallos) => rol(directivaGuion(`${extra}${fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : ''}`),
  { agentType: 'video3d-director', schema: S.guion, phase: 'Guion', label: `guion${suf}` }), validarGuion, 2))
let G = RG[0]
if (FALTAN) return faltanDatos(FALTAN, RG[1] === 'guion' ? null : RG[1])
// Los briefs del guion van al constructor UNA vez y el director usa lo construido. m583: si tras eso el guion sigue fallando
// SOLO por M3D que arregla una pieza (o el constructor no entregó nada usable), UNA vuelta más del constructor dentro, con
// las fallas M3D en su encargo; antes el Workflow devolvía `construir` para que la sesión lanzara a ese mismo constructor.
for (let v = 1; v <= CONSTRUIR_VUELTAS && G.briefs.length; v++) {
  const sufV = v === 1 ? '' : `-${v}`
  const H2 = await construir(G.briefs, v === 1 ? 'guion' : `guion, vuelta ${v}: el guion sigue fallando solo por ${(M3D_PIEZAS ? M3D_PIEZAS.fallas : []).slice(0, 4).join(' · ')}`, REFERENCIA_TXT)
  if (!resumenConstruidos(H2)) { if (M3D_PIEZAS && v < CONSTRUIR_VUELTAS) continue; break }
  M3D_PIEZAS = null
  phase('Guion')
  const RC = await conDatos(`guion-construido${sufV}`, 'Guion', (extra, suf) => conRep(`Guion (con lo construido${v > 1 ? `, vuelta ${v}` : ''}${suf ? ' y los datos verificados' : ''})`, (fallos) => rol(directivaGuion(`El constructor registró lo que pediste${v > 1 ? ` en su vuelta ${v} (${resumenConstruidos(H2)})` : ''}: usa esos tipos en las frases de sus briefs (no pidas más). ${extra}${fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : ''}`),
    { agentType: 'video3d-director', schema: S.guion, phase: 'Guion', label: `guion-construido${sufV}${suf}` }), validarGuion, 1))
  G = RC[0]
  if (FALTAN) return faltanDatos(FALTAN, RC[1])
  if (!M3D_PIEZAS) break
  if (v < CONSTRUIR_VUELTAS) avisar(`Guion: sigue fallando solo por M3D que arregla una pieza (${M3D_PIEZAS.fallas.length} falla(s), ${M3D_PIEZAS.briefs.length} brief(s)) → una vuelta más del constructor dentro del Workflow (m583).`)
}
ACEPTA_M3D = false
if (M3D_PIEZAS) {
  return cerrar({ trabajo, tema, veredicto: 'construir', etapa: 'guion', gancho, estilo, fallas: M3D_PIEZAS.fallas, briefs: M3D_PIEZAS.briefs, construidos,
    reanudar: reanudar({ pistas: pedir('lo que se construyó o se midió') }),
    nota: `El guion solo falla por gates M3D que arregla una pieza, y el constructor ya tuvo sus ${CONSTRUIR_VUELTAS} vueltas dentro del Workflow: lanza al maqueta-constructor con estos briefs (o ajusta la pieza a mano) y reanuda con resumeFromRunId y los args de \`reanudar\`, con pistas = lo que se construyó o se midió.`,
    avisos: AVISOS_WF })
}
log(`Guion: ${G.escenas} escenas · ≈ ${G.estimado_s} s · tipos ${G.tipos_usados.join(', ')}`)

// ── 6. Crítica en modo 3D (≤ 2 pasadas) ──────────────────────────────────────
phase('Crítica')
let critica = null
for (let vuelta = 1; vuelta <= VUELTAS_CRITICA; vuelta++) {
  critica = await conRep('Crítica', (fallos) => rol(
    `MODO 3D (${guia('video-critico', '3d')}). TRABAJO = ${trabajo} · vuelta ${vuelta}${vuelta > 1 ? ' (ACOTADA: solo bloquea lo que cambió o lo que la vuelta anterior dejó pendiente)' : ''}. ` +
      `Insumos: ${trabajo}/guion.json, ${trabajo}/locucion.json, ${trabajo}/direccion.json (frases: el verbo visual de cada oración), UNA lectura de ${G.storyboard} y UNA de la hoja de cada mundo en ${trabajo}/escenas/<tramo>/hoja_9x16.jpg (las deja el paso storyboard, con su 4:5 en ${trabajo}/escenas_4x5/; si faltan: python3 scripts/video3d.py storyboard ${trabajo}. La medida de cada tramo, sin dibujar nada: python3 scripts/maqueta3d.py escena ${trabajo}/maqueta.json). No critiques lo que eligió el usuario (gancho, estilo, duración). ${CRITICA_EXPRESS}${SE ? `ES LA PARTE ${SE.parte} DE ${SE.de} DE UNA SERIE 3D: además revisa que se entienda sin haber visto otra parte, que traiga lo nuevo (≤ 2 hechos ya contados; el digesto dice qué contaron las otras)${SE.parte < SE.de ? ' y que la ' + TIC + 'invitacion' + TIC + ' del cierre abra una pregunta de la parte siguiente sin adelantar su respuesta ni una cifra' : ' y que pague lo que las partes anteriores dejaron abierto'}; el sello y la etiqueta «Parte N de M» (o el kicker de una serie anterior), el temario de la parte 1 (nombra las partes que vienen a propósito: no es «anunciar el video»; sí es falta si adelanta una revelación o una cifra), la invitación y el letrero de la Parte 1 son de la serie: no los cuentes como faltas. ` : ''}` +
      `LO QUE LA CIFRA CUBRE (3C12, m407): de cada cifra que el guion usa lee en ${trabajo}/base/datos.json (con python, solo esos ids) concepto, periodo, nota y la cita de evidencia, y coteja su alcance (población, región, periodo) con la frase que la dice y con lo dibujado: una frase que dice más que su fuente es una falta que bloquea. ` +
      `LOS AVISOS DEL GATE SON FALTAS TUYAS (m536): corre python3 scripts/video3d.py guion ${trabajo} --check y lleva a faltas[] cada AVISO C3D10 (el bucle: regla 3C6; pruébalo con «video3d.py probar ${trabajo} --cambios '[{"bucle": true}]'»), M3D18 y M3D21 (distancia de lectura, borde del mundo: 3C11), H37 y V2 (lo no verificado y un número sin respaldo: 3C5, bloquean), V5 del caption (3C12) y 3C13 (quién se ve), con su arreglo probado. ` +
      `OFICIO (3C14, m615): corre python3 scripts/video3d.py efectos ${trabajo} (cada efecto con su segundo y qué lo dispara, los eventos SIN sonido y el silencio más largo) y mira UNA vez la hoja 4:5 del storyboard, ${trabajo}/storyboard_4x5/hoja_4x5.jpg (la deja el paso storyboard junto a la 9:16; si falta: python3 scripts/video3d.py storyboard ${trabajo} --formato 4:5 --sin-escenas, que no toca las hojas 9:16); se revisa igual que la 9:16 y, si en ella un mundo sale cortado o vacío, su hoja 4:5 está en ${trabajo}/escenas_4x5/<tramo>/hoja_4x5.jpg. Con eso y las hojas: ¿suena el evento del cuadro cero y cada golpe que la voz nombra?, ¿se lee cada texto sobre su fondo?, ¿algún rótulo queda a medio apagar?, ¿la cámara fluye o frena a mitad de un movimiento?, ¿hay media pantalla vacía?, ¿el 4:5 corta o tapa algo? ` +
      `EL SEGUNDO GOLPE DE LA VOZ (3C15, m922; no en express): la primera oración después del gancho (en una parte 1, la que sigue al temario) abre una pregunta o un contraste que el gancho dejó abierto, no un dato más del mismo tema, y no contesta todavía la pregunta del gancho; si no, es una falta que bloquea, con dos versiones de esa oración (una con pregunta, otra con contraste, cada número con su cifra verificada) y la que recomiendas; el gancho no se toca. ` +
      `COTEJA HECHOS, NO SOLO CIFRAS (3C5, m504): cada oración que afirma algo que pasó tiene un hecho confirmado o una_fuente en ${trabajo}/verificacion_*.json (los «hechos» de su escena o «hechos_voz»); si no, bloquea, y el arreglo quita la frase o la acota. ` +
      `REVISIÓN DE ESCENAS: por cada mundo de cerca, puntúa (1–5) detalle (¿es un lugar completo o cosas sueltas?), vida (¿se mueve gente y máquinas?), realismo (¿se parece a lo que pasa ahí? coteja con verificacion_visual_<mundo>.json) y claridad (¿se entiende qué es cada cosa a tamaño de teléfono?) en \`escenas[]\` con \`que_falta\`; un puntaje ≤ 2 es una falta que bloquea (regla 3C11) con arreglo «brief al constructor: …» o el cambio de cámara o de piezas. ` +
      `Cada arreglo, probado SIN copiar el TRABAJO: python3 scripts/video3d.py probar ${trabajo} --cambios '<json>' (lo aplica en una copia que se borra sola y corre todos los gates; probado: true solo si dice PASA) y, si es de cámara, calculado con python3 scripts/video3d.py encuadre ${trabajo} --escena N --clave I --ver <lo que la frase nombra>; el arreglo termina con el JSON probado («… · cambios: […]»). Escribe ${trabajo}/critica.json.` +
      (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
    { agentType: 'video-critico', schema: S.critica, phase: 'Crítica', label: `critica-${vuelta}` }),
  (r) => {
    const f = []
    const flojas = (r.escenas || []).filter((e) => floja(e))
    const bloquea = r.faltas.some((x) => x.gravedad === 'bloquea') || PUNTAJES_BLOQUEAN.some((k) => r.puntajes[k] < PUNTAJE_MIN) || flojas.length > 0
    if (flojas.length && !r.faltas.some((x) => x.gravedad === 'bloquea' && x.regla === '3C11')) f.push(`las escenas ${flojas.map((e) => e.mundo).join(', ')} tienen un puntaje < ${PUNTAJE_ESCENA_MIN} (detalle < ${PUNTAJE_DETALLE_MIN}): escribe su falta 3C11 que bloquea, con el arreglo`)
    if ((r.veredicto === 'pasa') === bloquea) f.push(`veredicto ${r.veredicto} incoherente con las faltas y los puntajes`)
    for (const x of r.faltas) if (x.gravedad === 'bloquea' && x.probado === false) f.push(`la falta de la escena ${x.escena} bloquea con un arreglo que el gate rechaza: ajústalo hasta que pase o dala como mejora`)
    return f
  }, 1)
  log(`Crítica ${vuelta}: ${critica.veredicto} · ${PUNTAJES.map((k) => `${k} ${critica.puntajes[k]}`).join(' · ')}`)
  if (critica.veredicto === 'pasa' || vuelta === VUELTAS_CRITICA) break
  const bloquean = critica.faltas.filter((x) => x.gravedad === 'bloquea')
  const flojasV = (critica.escenas || []).filter((e) => floja(e))
  G = await conRep('Corrección', (fallos) => rol(director(flojasV.length ? 'visual' : 'correccion') +
    `MODO CORRECCIÓN: aplica SOLO estas faltas del crítico (los arreglos probados, tal cual), sin tocar el gancho: ${JSON.stringify(bloquean)}. ` +
    `Escenas flojas (puntaje < ${PUNTAJE_ESCENA_MIN}, detalle < ${PUNTAJE_DETALLE_MIN}): ${JSON.stringify(flojasV)}: llénalas con lo que el catálogo tiene (escenarios, gente con su pose, ambiente, cámara más cerca) y, si falta un tipo, devuélvelo en briefs con su \`mundo\`. ` +
    `Deja python3 scripts/video3d.py guion ${trabajo} --check en 0 y rehaz ${STORYBOARD}. ` +
    'Retorno: {archivo, gate, fallas[], escenas, estimado_s, tipos_usados[], storyboard, briefs[], aplicadas[] (escenas cambiadas)}.' +
    (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
  { agentType: 'video3d-director', schema: S.guion, phase: 'Crítica', label: `correccion-${vuelta}` }), validarGuion, 1)
  if (FALTAN) return faltanDatos(FALTAN, `correccion-${vuelta}`)   // m625: antes el guion seguía de largo con gate «falla» y faltan_datos
  if (G.briefs.length) {   // lo que el crítico pidió y el catálogo no tiene: el constructor lo hace y el director lo usa
    const H3 = await construir(G.briefs, `crítica ${vuelta}`, REFERENCIA_TXT)
    if (resumenConstruidos(H3)) {
      G = await conRep('Corrección (con lo construido)', (fallos) => rol(directivaGuion(`MODO CORRECCIÓN: el constructor registró lo que pediste (${resumenConstruidos(H3)}): úsalo en sus mundos, sin tocar el texto ni el gancho. ${fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : ''}`),
        { agentType: 'video3d-director', schema: S.guion, phase: 'Crítica', label: `correccion-construido-${vuelta}` }), validarGuion, 1)
    }
  }
}
// ── 5b. ENRIQUECER (el estándar de lo 3D; usuario, 2026-12-12: «objetos simples, animación rígida, no se ve qué se explica»,
// y hasta el doble de tiempo y tokens). El crítico aprobó, pero un mundo de cerca no llega a 5 en detalle o en vida y él
// mismo dice qué le falta: una pasada más lo sube (antes solo se tocaba el mundo que reprobaba). Nunca rompe lo aprobado:
// el director guarda una copia del guion y la restaura si el gate no queda en 0; si algo falla, se avisa y el video sigue
// con el guion que el crítico aprobó. args.sin_enriquecer la salta.
const conMargen = critica.veredicto === 'pasa' && !A.sin_enriquecer && !A.fixture
  ? (critica.escenas || []).filter((e) => (e.detalle < 5 || e.vida < 5) && String(e.que_falta || '').trim()) : []
let enriquecido = null
if (conMargen.length) {
  phase('Enriquecer')
  const soloGate = (r) => r.gate !== 'ok' ? fallasDe(r, 'video3d.py guion --check') : []
  const COPIA = `${trabajo}/guion.antes_de_enriquecer.json`
  try {
    let E = await conRep('Enriquecer', (fallos) => rol(director('visual') +
      `MODO ENRIQUECER (el estándar de lo 3D: referencias/diseno/estandar3d.md). El crítico APROBÓ el guion; estos mundos de cerca todavía no llegan a 5 y él dice qué les falta: ${JSON.stringify(conMargen)}. ` +
      `ANTES DE TOCAR NADA: cp ${trabajo}/guion.json ${COPIA}. Súbelos SIN cambiar una palabra de la voz, el gancho ni el cierre: más cosas del catálogo que hagan algo (personajes de la biblioteca con su pose, máquinas, ambiente), que lo que entra lo haga con su peso y nunca todo a la vez, y que cada parte que la voz nombra quede señalada (el foco, el rótulo de la parte con su \`dice\`, una flecha o una cota: C3D25). ` +
      `Lo que el catálogo no tenga, en briefs (≤ ${BRIEFS_POR_MUNDO} por mundo, con su \`mundo\`; para cambiar cómo se ve una pieza que ya existe, \`modificar: true\`). Prueba cada cambio con python3 scripts/video3d.py probar ${trabajo} --cambios '<json>' antes de escribirlo. ` +
      `Deja python3 scripts/video3d.py guion ${trabajo} --check en 0 y rehaz ${STORYBOARD}. SI NO QUEDA EN 0: cp ${COPIA} ${trabajo}/guion.json, corre el check de nuevo y devuelve gate ok con aplicadas: []. ` +
      'Retorno: {archivo, gate, fallas[], escenas, estimado_s, tipos_usados[], storyboard, briefs[], aplicadas[] (escenas cambiadas)}.' +
      (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
    { agentType: 'video3d-director', schema: S.guion, phase: 'Enriquecer', label: 'enriquecer' }), soloGate, 1)
    if ((E.briefs || []).length) {
      const HE = await construir(E.briefs, 'enriquecer', REFERENCIA_TXT)
      if (resumenConstruidos(HE)) {
        E = await conRep('Enriquecer (con lo construido)', (fallos) => rol(directivaGuion(`MODO CORRECCIÓN: el constructor registró lo que pediste para enriquecer (${resumenConstruidos(HE)}): úsalo en sus mundos, sin tocar el texto, el gancho ni el cierre; si el gate no queda en 0, cp ${COPIA} ${trabajo}/guion.json y devuelve gate ok con aplicadas: []. ${fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : ''}`),
          { agentType: 'video3d-director', schema: S.guion, phase: 'Enriquecer', label: 'enriquecer-construido' }), soloGate, 1)
      }
    }
    G = E
    enriquecido = { mundos: conMargen.map((e) => e.mundo), aplicadas: E.aplicadas || [] }
    log(`Enriquecer: ${enriquecido.mundos.join(', ')} · escenas cambiadas: ${(enriquecido.aplicadas || []).join(', ') || 'ninguna'}`)
  } catch (e) {
    avisar(`AVISO Enriquecer no se aplicó (${String(e.message).split('\n')[0]}): el video sigue con el guion que el crítico aprobó. Si ${trabajo}/guion.json quedó a medias, restaura ${COPIA}.`)
  }
}
// ── 6a. m583 · Arreglos probados (la regla de /historia): si la última crítica solo bloquea con arreglos que el crítico YA
// PROBÓ en una copia con el gate (y ningún puntaje del guion ni de una escena quedó bajo), el director los aplica tal cual
// y el guion queda aprobado sin parar (el 15 % de las piezas paraba aquí con `corregir` para que el usuario dijera que sí
// a lo ya probado). Lo que el guion real no acepte de esa lista va a `mejoras`, en la parada del cierre. Si no se pueden
// aplicar, o si alguna falta que bloquea no está probada, queda la parada `corregir` de siempre.
let aprobadoPor = critica.veredicto === 'pasa' ? 'critico' : null
let quedaron = []
if (critica.veredicto !== 'pasa') {
  const bloqueanF = critica.faltas.filter((x) => x.gravedad === 'bloquea')
  const flojasF = (critica.escenas || []).filter((e) => floja(e))
  if (bloqueanF.length && bloqueanF.every((x) => x.probado === true) && PUNTAJES_BLOQUEAN.every((k) => critica.puntajes[k] > 2) && !flojasF.length) {
    FALTAN = null
    const AP = await conRep('Arreglos probados', (fallos) => rol(director('correccion') +
      `MODO CORRECCIÓN: la última crítica solo bloquea con arreglos que el crítico YA PROBÓ en una copia con el gate. Aplícalos TODOS, TAL CUAL y sin reescribirlos, sin tocar el gancho: ${JSON.stringify(bloqueanF)}. ` +
      'Si uno rompe un gate en el guion real, déjalo fuera: dilo en fallas[] con el prefijo «SIN APLICAR:» y pon su número (1 = el primero de la lista) en sin_aplicar[]. ' +
      `Deja python3 scripts/video3d.py guion ${trabajo} --check en 0 y rehaz ${STORYBOARD}. ` +
      'Retorno: {archivo, gate, fallas[] (solo las «SIN APLICAR: …» si el gate quedó en 0), escenas, estimado_s, tipos_usados[], storyboard, briefs[] (vacío), aplicadas[] (escenas cambiadas), sin_aplicar[]}.' +
      (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
    { agentType: 'video3d-director', schema: S.guion, phase: 'Crítica', label: 'arreglos-probados' }), validarGuion, 1)
      .catch((e) => { avisar(`AVISO: los arreglos probados no pasaron el gate en el guion real (${String(e.message).split('\n')[0]}): queda «corregir».`); return null })
    const fuera = AP && AP.gate === 'ok' ? bloqueanF.filter((_, i) => (AP.sin_aplicar || []).map(Number).includes(i + 1)) : bloqueanF
    FALTAN = null
    if (fuera.length < bloqueanF.length) {
      G = AP
      quedaron = fuera
      aprobadoPor = 'arreglos_probados'
      critica = { ...critica, veredicto: 'pasa', faltas: critica.faltas.filter((x) => x.gravedad !== 'bloquea') }
      avisar(`AVISO: la última crítica solo bloqueaba con arreglos probados: se aplicaron ${bloqueanF.length - fuera.length} de ${bloqueanF.length} y el guion queda aprobado sin otra vuelta (m583)${fuera.length ? `; ${fuera.length} que el guion real no aceptó va(n) a \`mejoras\`, en la parada del cierre` : ''}.`)
    }
  }
}
if (critica.veredicto !== 'pasa') {
  // m363: con `corregir` tras la crítica, el usuario revisa las faltas; si las aprueba, la sesión reanuda con
  // resumeFromRunId y args.correcciones_aprobadas (true, o el texto de lo que aprobó y cómo): el director las aplica en
  // UNA pasada y el Workflow sigue a las mejoras probadas y a los 5 cierres (sin otra crítica)
  const pendientes = critica.faltas.filter((x) => x.gravedad === 'bloquea')
  if (!A.correcciones_aprobadas) {
    return cerrar({ trabajo, tema, veredicto: 'corregir', etapa: 'critica', puntajes: critica.puntajes, faltas_pendientes: pendientes,
      gancho, estilo, construidos,
      reanudar: reanudar({ correcciones_aprobadas: pedir('true (sin comillas), o el texto de lo que aprobó el usuario') }),
      nota: 'Si el usuario aprueba las faltas, reanuda con resumeFromRunId y los args de `reanudar`, con correcciones_aprobadas: true (o el texto de lo que aprobó): el director las aplica y el Workflow sigue a los cierres.',
      avisos: AVISOS_WF })
  }
  const aprobadas = typeof A.correcciones_aprobadas === 'string' ? A.correcciones_aprobadas.trim() : ''
  const RA = await conDatos('correcciones-aprobadas', 'Crítica', (extra, suf) => conRep(suf ? 'Correcciones aprobadas (con los datos verificados)' : 'Correcciones aprobadas', (fallos) => rol(director('correccion') +
    `MODO CORRECCIÓN: el usuario aprobó las faltas que el crítico dejó pendientes; aplícalas sin tocar el gancho: las que traen probado true, TAL CUAL (si su arreglo termina con «cambios: […]», con video3d.py aplicar --lote y ese JSON); las demás, resuélvelas con el catálogo (la cámara, con video3d.py encuadre) y pruébalas antes de escribirlas con video3d.py probar --cambios. FALTAS: ${JSON.stringify(pendientes)}. ` +
    (aprobadas ? `LO QUE DIJO EL USUARIO (manda sobre las faltas): «${aprobadas}». ` : '') + extra +
    `Deja python3 scripts/video3d.py guion ${trabajo} --check en 0 y rehaz ${STORYBOARD}. ` +
    'Retorno: {archivo, gate, fallas[], escenas, estimado_s, tipos_usados[], storyboard, briefs[] (vacío), aplicadas[] (escenas cambiadas), faltan_datos?[], archivo_datos?}.' +
    (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
  { agentType: 'video3d-director', schema: S.guion, phase: 'Crítica', label: `correcciones-aprobadas${suf}` }), validarGuion, 1))
  G = RA[0]
  if (FALTAN) return faltanDatos(FALTAN, RA[1])
  aprobadoPor = 'usuario'
  avisar(`Correcciones aprobadas por el usuario: ${pendientes.length} falta(s) aplicada(s) (escenas ${(G.aplicadas || []).join(', ') || '—'}); sin otra crítica.`)
}

// ── 6b. Las mejoras PROBADAS del crítico se aplican solas (antes hacían falta a mano); una sola pasada, sin otra crítica ──
const probadas = critica.faltas.filter((x) => x.gravedad === 'mejora' && x.probado === true)
if (probadas.length) {
  const antes = G
  G = await conRep('Mejoras probadas', (fallos) => rol(director('correccion') +
    `MODO CORRECCIÓN: el guion ya está aprobado; aplica TAL CUAL estas mejoras que el crítico probó (si una rompe un gate, déjala fuera y dilo): ${JSON.stringify(probadas)}. ` +
    `Sin tocar el gancho. Deja python3 scripts/video3d.py guion ${trabajo} --check en 0 y rehaz el storyboard y las hojas de escenas. ` +
    'Retorno: {archivo, gate, fallas[], escenas, estimado_s, tipos_usados[], storyboard, briefs[] (vacío), aplicadas[] (escenas cambiadas)}.' +
    (fallos.length ? ` REPARACIÓN: ${fallos.join('; ')}.` : ''),
  { agentType: 'video3d-director', schema: S.guion, phase: 'Crítica', label: 'mejoras-probadas' }), validarGuion, 1)
    .catch((e) => { avisar(`AVISO: las mejoras probadas no se pudieron aplicar (${String(e.message).split('\n')[0]}): quedan en el reporte.`); return antes })
  if (FALTAN) {   // m625: una mejora probada que pide un dato que no está: no se aplica (el guion aprobado sigue) y se dice
    avisar(`AVISO: las mejoras probadas pedían ${FALTAN.faltan_datos.length} dato(s) que no están en base/datos.json (${FALTAN.faltan_datos.join('; ')}): no se aplicaron; quedan en el reporte.`)
    FALTAN = null
    G = antes
  }
}

// ── 7. Cierres: 5 opciones para el usuario (regla de oro 11) ─────────────────
phase('Cierres')
let CIERRES = null
if (ELIGE_USUARIO) {
  CIERRES = await conRep('Cierres', (fallos) => rol(director('cierres') +
    `MODO CIERRES: el guion está aprobado; NO cambies guion.json. Escribe ${trabajo}/cierres.json con ${CIERRES_N} cierres (c1 = el del guion tal cual; formas distintas de referencias/cierres.md) y pruébalos con python3 scripts/video3d.py cierres ${trabajo} --probar (pone cada uno en una copia que él mismo borra y corre todos los gates; el que cambia una frase anclada lleva sus \`anclas\`, como dice tu guía; NO copies el TRABAJO a mano); reescribe los que fallen y devuelve los elegibles y las rechazadas de su línea RETORNO. ` +
      `AL TERMINAR corre python3 scripts/video3d.py ver ${trabajo} --generar (no escribe nada salvo las hojas que falten; 0 créditos) y copia TAL CUAL el JSON de su línea RETORNO en \`ver\`: es lo que el usuario ve en la parada (m591). ` +
      'Retorno: {archivo, candidatos[]{id, forma, final}, elegibles[] (los que pasan), rechazadas[]{id, falla}, ver}.' +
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
// m583: lo que quedó fuera de los arreglos probados (`quedaron`) va al final de `mejoras`, con su gravedad a la vista
const sinProbar = [...critica.faltas.filter((x) => x.gravedad === 'mejora' && x.probado !== true), ...quedaron]
const CIERRE_ARG = A.cierre == null ? '' : String(A.cierre).trim()
const TEXTO_ARG = String(A.correcciones_texto || '').trim()
const MEJ = A.mejoras_aprobadas
const mejorasOk = MEJ === true ? sinProbar : Array.isArray(MEJ) ? sinProbar.filter((_, i) => MEJ.map(Number).includes(i + 1)) : []
if (MEJ && MEJ !== true && !Array.isArray(MEJ)) fail('args.mejoras_aprobadas: true (todas las mejoras sin probar) o la lista de sus números (1 = la primera de `mejoras`); el texto libre va en args.correcciones_texto.')
// m591 · VER ANTES DE LA VOZ: la parada del cierre (y la única de m584) trae lo que `video3d.py ver` midió en la fase
// Cierres: el storyboard y una hoja por mundo en 9:16 y 4:5, la línea C3D20 y la previa con voz falsa (recomendada en un
// tema nuevo; args.previa = la pidió el usuario). args.previa NO entra en ninguna directiva: pedirla al reanudar no rehace
// nada; la previa se corre sobre el guion final, tras «Antes de la voz», en una copia del TRABAJO (0 créditos).
const VER = CIERRES && CIERRES.ver && CIERRES.ver.storyboard ? CIERRES.ver : null
const PREVIA_PEDIDA = A.previa === true
const verParada = VER ? { storyboard: VER.storyboard, hojas: VER.hojas || [], ...((VER.faltan || []).length ? { faltan: VER.faltan } : {}) }
  : { storyboard: { '9:16': G.storyboard, '4:5': `${trabajo}/storyboard_4x5/hoja_4x5.jpg` }, hojas: null, nota: `faltan las hojas de cada mundo: python3 scripts/video3d.py ver ${trabajo} --generar (0 créditos)` }
const mapaParada = VER ? (VER.mapa || null) : null
const previaVer = VER && VER.previa ? VER.previa : null
const previa = previaVer ? { ...previaVer, recomendada: !!previaVer.recomendada || PREVIA_PEDIDA, por_que: PREVIA_PEDIDA && !previaVer.recomendada ? 'la pidió el usuario' : previaVer.por_que }
  : PREVIA_PEDIDA ? { recomendada: true, por_que: 'la pidió el usuario', comandos: null, nota: `los comandos: python3 scripts/video3d.py ver ${trabajo} --previa` } : null
const REANUDAR_OPCIONAL = { mejoras_aprobadas: 'true, o la lista de los números de `mejoras` que aprobó el usuario (1 = la primera)', correcciones_texto: 'lo que el usuario quiera cambiar del texto',
  previa: 'true si el usuario quiere ver el video con voz falsa antes de grabar la voz (0 créditos; los minutos que dice previa.minutos, de ≈ 7 a más de 30 si un mundo va en Blender; se corre tras «Antes de la voz»)' }

// ── 7b. m584 · La parada única: gancho y cierre a la vez (solo con args.una_parada) ───────────────────────────────────
if (UNA_PARADA && !(A.gancho && CIERRE_ARG)) {
  avisar(`Parada única: el guion va con el gancho recomendado (${ganchoGuion}); el usuario elige gancho entre ${K.candidatos.length} y cierre${CIERRES ? ` entre ${CIERRES.elegibles.length}` : ' (dictado: los cierres no salieron)'}; si elige otro gancho, «Antes de la voz» lo pone y repite el gate.`)
  return cerrar({
    trabajo, tema, veredicto: 'elegir_gancho_y_cierre', etapa: 'parada_unica', una_parada: true, estilo,
    candidatos: K.candidatos, recomendado: SEL.ganador, segundo: SEL.segundo, por_que: SEL.por_que, gancho_del_guion: ganchoGuion,
    cierres: CIERRES ? CIERRES.candidatos.filter((c) => CIERRES.elegibles.includes(c.id)) : null, cierre_del_guion: 'c1',
    mejoras: sinProbar, mapa: mapaParada, ver: verParada, previa,
    aprobado_por: aprobadoPor, arreglos_sin_aplicar: quedaron.length, verificado_dentro: Object.keys(DATOS_DENTRO).length ? DATOS_DENTRO : null,
    idea_visual: DIR.idea_visual, mundos: DIR.mundos, puntajes: critica.puntajes, escenas: critica.escenas || [],
    referencias: REFERENCIAS.map((r) => ({ mundo: r.mundo, archivo: r.archivo, con_respaldo: r.se_puede_dibujar.length })),
    storyboard: G.storyboard, tipos_usados: G.tipos_usados,
    reanudar: reanudar({ gancho: pedir('el id del gancho que elija el usuario (g1…g5)'), cierre: pedir('c1…c5, o el texto del cierre que dicte el usuario') }),
    reanudar_opcional: REANUDAR_OPCIONAL,
    nota: `Enséñale al usuario los ${K.candidatos.length} ganchos (hojas en ${trabajo}/ganchos/<id>/; el guion ya va con ${ganchoGuion}, el recomendado), los cierres, las mejoras, la línea del mapa (C3D20) y las hojas de \`ver\`. Reanuda con resumeFromRunId y los args de \`reanudar\` con gancho y cierre llenos (y, si los pidió, las claves de \`reanudar_opcional\`): lo anterior sale de la caché y solo corre «Antes de la voz» → listo_para_voz.`,
    construidos, avisos: AVISOS_WF,
  })
}
if (CIERRE_ARG || mejorasOk.length || TEXTO_ARG) {
  phase('Antes de la voz')
  const cand = CIERRE_ARG && CIERRES ? CIERRES.candidatos.find((c) => c.id === CIERRE_ARG) : null
  if (CIERRE_ARG && /^c\d+$/.test(CIERRE_ARG) && !cand) fail(`args.cierre «${CIERRE_ARG}» no es un candidato de cierres.json (${CIERRES ? CIERRES.candidatos.map((c) => c.id).join(', ') : 'no hay cierres'}); para dictar uno, pasa su texto.`)
  const directivaVoz = (extra) => director('correccion') +
    'MODO CORRECCIÓN ANTES DE LA VOZ: el guion está aprobado y AÚN NO HAY VOZ (se puede cambiar texto; no corras tiempos). ' +
    (CAMBIA_GANCHO ? `EL GANCHO QUE ELIGIÓ EL USUARIO es «${A.gancho}» y el guion se escribió con «${ganchoGuion}», el que recomendó el crítico (m584, parada única). Hazlo PRIMERO: python3 scripts/video3d.py ganchos ${trabajo} --usar ${A.gancho} --por usuario (reemplaza la escena 1 entera por la del candidato). Luego deja el resto coherente con el gancho nuevo, sin cambiar otras escenas si no hace falta: guion.narracion y direccion.json → frases con la voz nueva de la escena 1; que la escena 2 (la promesa) siga del gancho nuevo; la portada (portada_t) y la última clave de cámara del cierre de vuelta al encuadre del gancho nuevo (C3D10: python3 scripts/video3d.py aplicar ${trabajo} --sugerir bucle); los captions abren con el gancho nuevo. REPITE EL GATE con el gancho nuevo. ` :
      UNA_PARADA ? `El usuario eligió «${ganchoGuion}», el gancho con que ya se escribió el guion: NO corras ganchos --usar (borraría los ajustes de la escena 1); solo anota guion.gancho.elegido_por = "usuario". ` : 'No toques el gancho que eligió el usuario. ') +
    (cand ? `EL CIERRE QUE ELIGIÓ EL USUARIO es el candidato ${cand.id} de ${trabajo}/cierres.json: ponlo TAL CUAL con python3 scripts/video3d.py cierres ${trabajo} --usar ${cand.id} (deja su texto, su final, la narración, sus anclas y guion.cierre_elegido = {id: "${cand.id}", por: "usuario"} si pasa los gates), con su clave de cámara de vuelta al gancho. ` : '') +
    (CIERRE_ARG && !cand ? `EL CIERRE QUE DICTÓ EL USUARIO va TAL CUAL como voz del cierre (su última oración es el final): «${CIERRE_ARG}»; anota guion.cierre_elegido = {id: "propio", por: "usuario"}. ` : '') +
    (mejorasOk.length ? `MEJORAS DEL CRÍTICO QUE EL USUARIO APROBÓ (no están probadas: resuélvelas con el catálogo, la cámara con video3d.py encuadre, y pruébalas antes de escribirlas con video3d.py probar --cambios; si una rompe un gate, déjala fuera y dilo en fallas[] con el prefijo «SIN APLICAR:»): ${JSON.stringify(mejorasOk)}. ` : '') +
    (TEXTO_ARG ? `CORRECCIONES DE TEXTO DEL USUARIO (mandan sobre lo demás): «${TEXTO_ARG}». Si cambian la narración, cámbiala en guion.narracion y en la escena, con sus anclas. ` : '') +
    'EL CAPTION SALE DEL GUION FINAL (m495): si cambió el cierre, una cifra o una frase, rehaz los cuatro captions: terminan con el cierre elegido (nunca con otro candidato), cada número con su cifra verificada y su alcance, y una cifra de otro año con su año o en pasado. ' +
    'Si una mejora pide cambiar CÓMO SE VE una pieza que ya existe (su módulo, no sus parámetros) o algo que el catálogo no tiene, devuélvela en briefs[] (con su mundo; `modificar: true` si es cambiar un módulo) y aplica todo lo demás. ' +
    `Deja python3 scripts/video3d.py guion ${trabajo} --check --margen en 0 (C3D, V2–V5, H37, M3D y VOZ±: lo que fallaría si la voz real sale 15 % más rápida o más lenta que el estimado; es lo que antes se descubría después de pagar la voz. Arréglalo dando margen: una cifra con dura más corta o en otra oración, una marca con otra ventana, un evento con dur menor o su dice una palabra antes, la cámara con video3d.py encuadre) y rehaz ${STORYBOARD}; mira la hoja de lo que cambiaste. ` + (extra || '') +
    'Retorno: {archivo, gate, fallas[] (solo las «SIN APLICAR: …» si el gate quedó en 0), escenas, estimado_s, tipos_usados[], storyboard, briefs[], aplicadas[] (escenas cambiadas), faltan_datos?[], archivo_datos?}.'
  const RV = await conDatos('antes-de-la-voz', 'Antes de la voz', (extra, suf) => conRep(suf ? 'Antes de la voz (con los datos verificados)' : 'Antes de la voz', (fallos) => rol(directivaVoz(`${extra}${fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : ''}`),
    { agentType: 'video3d-director', schema: S.guion, phase: 'Antes de la voz', label: `antes-de-la-voz${suf}` }), validarGuion, 2))
  G = RV[0]
  if (FALTAN) return faltanDatos(FALTAN, RV[1])
  let sinAplicar = (G.fallas || []).filter((x) => /^SIN APLICAR/i.test(x))
  const aplicadasV = [...(G.aplicadas || [])]
  if ((G.briefs || []).length) {   // una mejora que pide una pieza: el constructor la hace UNA vez y el director la pone (m496, m499)
    const HV = await construir(G.briefs, 'antes de la voz', REFERENCIA_TXT)
    sinAplicar.push(...HV.filter((r) => !(r.check === 'ok' && (r.registrado || r.reutilizado))).map((r) => `SIN APLICAR: el constructor no entregó el brief ${r.brief}`))
    if (resumenConstruidos(HV)) {
      phase('Antes de la voz')
      const previo = G
      const RVC = await conDatos('antes-de-la-voz-construido', 'Antes de la voz', (extra, suf) => conRep(`Antes de la voz (con lo construido${suf ? ' y los datos verificados' : ''})`, (fallos) => rol(directivaVoz(`El constructor registró lo que pediste: ${resumenConstruidos(HV)}. Ponlo donde lo pediste y no pidas más (briefs vacío). ${extra}${fallos.length ? `REPARACIÓN: ${fallos.join('; ')}. ` : ''}`),
        { agentType: 'video3d-director', schema: S.guion, phase: 'Antes de la voz', label: `antes-de-la-voz-construido${suf}` }), validarGuion, 1)
        .catch((e) => { avisar(`AVISO: lo construido antes de la voz no se pudo poner (${String(e.message).split('\n')[0]}): queda en el catálogo.`); return previo }))
      G = RVC[0]
      if (FALTAN) return faltanDatos(FALTAN, RVC[1])
      if (G !== previo) { aplicadasV.push(...(G.aplicadas || [])); sinAplicar = [...(G.fallas || []).filter((x) => /^SIN APLICAR/i.test(x)), ...sinAplicar.filter((x) => /el constructor no entregó/.test(x))] }
    }
  }
  log(`Antes de la voz: cierre ${cand ? cand.id : CIERRE_ARG ? 'dictado' : 'sin cambio'} · ${mejorasOk.length} mejora(s) · escenas ${[...new Set(aplicadasV)].join(', ') || '—'} · sin aplicar ${sinAplicar.length}`)
  return cerrar({
    trabajo, tema, veredicto: 'listo_para_voz', etapa: 'antes_de_la_voz', gancho, gancho_elegido_por: elegidoPor, estilo,
    ...(UNA_PARADA ? { una_parada: true, gancho_del_guion: ganchoGuion, gancho_cambiado: CAMBIA_GANCHO } : {}),
    // m591: la previa con voz falsa, sobre el guion final (recomendada en un tema nuevo o pedida con args.previa)
    ver: verParada, previa: previa && previa.recomendada ? previa : null,
    cierre: cand ? cand.id : CIERRE_ARG ? 'propio' : null, mejoras_aplicadas: mejorasOk.length, corregidas: [...new Set(aplicadasV)], sin_aplicar: sinAplicar,
    mejoras_pendientes: sinProbar.filter((x) => !mejorasOk.includes(x)),
    aprobado_por: aprobadoPor, verificado_dentro: Object.keys(DATOS_DENTRO).length ? DATOS_DENTRO : null,
    puntajes: critica.puntajes, storyboard: G.storyboard, tipos_usados: G.tipos_usados, construidos, avisos: AVISOS_WF,
    nota: `El guion quedó con el cierre y las mejoras, sin voz todavía: ${previa && previa.recomendada ? 'PRIMERO la previa con voz falsa (los comandos de ' + TIC + 'previa' + TIC + ', en una copia; enséñale al usuario el video y bórrala), luego ' : ''}sigue con la voz (referencias/fragmentos/voz-mcp.md). Lo «sin aplicar» va al reporte.`,
  })
}

return cerrar({
  trabajo, tema, veredicto: CIERRES ? 'elegir_cierre' : 'aprobado', etapa: 'cierres', gancho, gancho_elegido_por: elegidoPor, estilo,
  correcciones_aprobadas: aprobadoPor === 'usuario',
  // m583: critico = pasó la crítica · arreglos_probados = la última vuelta solo bloqueaba con arreglos ya probados, que se
  // aplicaron dentro · usuario = aprobó las faltas pendientes en la parada `corregir`
  aprobado_por: aprobadoPor, arreglos_sin_aplicar: quedaron.length,
  verificado_dentro: Object.keys(DATOS_DENTRO).length ? DATOS_DENTRO : null,
  idea_visual: DIR.idea_visual, mundos: DIR.mundos, puntajes: critica.puntajes, escenas: critica.escenas || [],
  referencias: REFERENCIAS.map((r) => ({ mundo: r.mundo, archivo: r.archivo, con_respaldo: r.se_puede_dibujar.length })),
  mejoras: sinProbar,
  storyboard: G.storyboard, tipos_usados: G.tipos_usados,
  // m591: lo que el usuario ve antes de la voz (storyboard y una hoja por mundo en 9:16 y 4:5, la línea C3D20, la previa)
  ver: verParada, mapa: mapaParada, previa,
  cierres: CIERRES ? CIERRES.candidatos.filter((c) => CIERRES.elegibles.includes(c.id)) : null,
  ...(CIERRES ? { reanudar: reanudar({ cierre: pedir('c1…c5, o el texto del cierre que dicte el usuario') }),
    reanudar_opcional: REANUDAR_OPCIONAL } : {}),
  nota: 'Con el cierre elegido, reanuda con resumeFromRunId y los args de `reanudar` (los de esta corrida tal cual: estilo, gancho, datos, pistas, correcciones_aprobadas…), con cierre = el id c1…c5 o el texto que dicte el usuario y, si los pidió, las claves de `reanudar_opcional` (mejoras_aprobadas, correcciones_texto): el director pone el cierre, aplica las mejoras y rehace el caption antes de la voz → listo_para_voz.',
  construidos, avisos: AVISOS_WF,
})
