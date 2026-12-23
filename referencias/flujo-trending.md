# /trending · qué está en tendencia hoy que valga un video

`/trending [pulso] [enfoque] [n] [sin-redes] [fixture]` lee lo que está en tendencia en Guatemala y devuelve **las 5 mejores
opciones para un video** (3D, historia o express), cada una con su **puntuación de viralidad (0–100)**, su desglose, su
**reloj** («listo en ≤ …») y el **comando exacto** para producirla. Está hecho para correrse cada día. Al final pregunta
cuál producir y arranca ese flujo con lo que ya encontró (§ 7b). No escribe en la agenda.

Decisiones del usuario (2026-12-14):

- **Alcance:** Guatemala, y lo mundial solo con un ángulo guatemalteco que se pueda verificar (TR4).
- **Fuentes:** siempre la web (Google Trends, Google Noticias y los medios) **y las redes leídas en Chrome** (X y TikTok).
- **Salida:** la lista, con el comando y la puntuación de cada opción; desde la v2 (mismo día), **«Elegir y
  arrancar»**: tras la lista pregunta cuál producir y la arranca con su expediente.
- **El formato no se cambia por la prisa:** el reporte dice en cuánto tiene que estar listo (§ 5b); decide el usuario.
- **Corrida diaria:** manual, más un **pulso** sin Chrome que sí lee la web y da puntuación (§ 7c). Sin tarea programada.
- **Sin deporte** (2026-12-20): «que se omita todo lo de deporte a menos que sea por algo de corrupción o político»
  (TR7, § 6c).

Lo propio vive en `scripts/trending.py` (único escritor de `ideas/trending.json`); los candidatos los escriben tres
`ideas-explorador` con la sección «Modo tendencias» de `referencias/roles/explorador.md`. No hay Workflow.

## 1. Pasos

1. **Preflight.** `make doctor`; `date +%F-%H%M%S` → `dir = sesiones/_trending/<fecha-hora>`;
   `python3 scripts/trending.py excluir --dir <dir>` → `excluir.txt` (lo producido en 60 días, lo descartado, lo ya
   propuesto y lo saturado).
2. **Señales sin navegador.** `python3 scripts/trending.py senales --dir <dir>` (≈ 10 s).
3. **Señales en Chrome** (§ 3; solo lectura). Con `sin-redes`, o si Chrome no responde, se salta y se dice.
4. **Fundir.** `python3 scripts/trending.py senales --dir <dir> --fundir` → `senales.json` y el digesto `senales.txt`.
5. **Exploradores.** Cuatro `ideas-explorador` en un solo mensaje (herramienta Agent): uno por frente y uno para lo que
   viene (§ 7d); con `enfoque`, uno solo (`frente: enfoque`). Cada uno lee `<dir>/senales.txt` y `<dir>/excluir.txt` y escribe
   `<dir>/tendencias_<frente>.json`.
6. **Ranking.** `python3 scripts/trending.py importar <dir> --top <n>` y `make validate`.
7. **Reporte.** Lo que imprime `importar`, tal cual: las opciones, «ya lo tienes» y las descartadas con su motivo.
8. **Elegir y arrancar** (§ 7b): una pregunta, «¿Cuál produzco ahora?».

Los frentes:

| Frente | Cubre |
|---|---|
| `viene` | lo que tiene fecha en los próximos 7 días (§ 7d): va en su propia sección del reporte |
| `poder` | política, Congreso, justicia, seguridad, corrupción, las elecciones |
| `calle` | cultura y farándula, redes y virales, tecnología que afecta a la gente (el deporte, solo por TR7) |
| `territorio` | clima y desastres, volcanes, obras y movilidad, precios y economía, salud |

## 2. Fuentes (comprobadas el 2026-12-14)

| Fuente | Cómo se lee | Qué da |
|---|---|---|
| Google Trends de Guatemala (`trends.google.com/trending/rss?geo=GT`) | `senales` | 10 términos con tráfico, hora y notas |
| Google Noticias, búsqueda «guatemala» de las últimas 24 h, edición GT | `senales` | ≈ 100 titulares con medio, dominio y hora |
| Google Noticias, portada de la edición GT | `senales` | ≈ 25 titulares, casi todos internacionales: sirven para el ángulo local |
| Feeds de Prensa Libre, Publinews, Emisoras Unidas, La Hora, Prensa Comunitaria y CONRED | `senales` | lo último de cada medio |
| X · `x.com/explore/tabs/trending` (sesión del usuario) | Chrome | 30 tendencias con su rótulo («Tendencia en Guatemala» o una categoría) y sus publicaciones |
| TikTok · búsqueda (`tiktok.com/search/video?q=…`) | Chrome | videos con «me gusta», texto, autor y antigüedad |
| TikTok Studio · Inspiración → Recomendadas → «Visto por seguidores» | Chrome | lo que ven los seguidores del canal (contexto de gustos, no tendencia del país) |

**Lo que no sirve:** TikTok Studio → Inspiración → Tendencias (su filtro de región no tiene Guatemala) y TikTok Creative
Center (muestra Estados Unidos y pide sesión de anunciante). Sin feed útil: Guatevisión (plantillas viejas), AGN,
República y Plaza Pública (404), CRN (403) y Soy502 (sin ítems); sus notas entran por la búsqueda de Google Noticias.
La lista vive en `FEEDS` de `scripts/trending.py`: un feed caído es un aviso y se revisa cuando deja de responder.

**Cómo se cuenta la cobertura.** Para el digesto, `senales` agrupa los titulares que cuentan el mismo hecho y cuenta en
cuántos **grupos de medios distintos** salió. Desde la v3 los une **por nombres propios** (dos en común; los enlaza en
cadena, así que un hecho es más bien «una historia»: el estado de sitio del 2026-12-14 quedó en 12 titulares de 6
grupos) y lo que no trae dos nombres, o viene en «Title Case», por las claves de `agenda.py` como antes. Cada hecho
enseña enlaces **directos de grupos distintos**, el oficial primero, para que el explorador cite el segundo medio sin
buscarlo. Los grupos salen de la tabla de `scripts/fuentes_web.py` (la
de NX2: Prensa Libre y Guatevisión son un solo grupo; un dominio fuera de la tabla cuenta como dominio, no como grupo).
Un hecho cuyo primer titular tiene ≤ 6 h queda como **«última hora»**. El horóscopo, la opinión y los publirreportajes
no entran.

Esos «hechos» se quedan cortos (cada medio titula distinto: el 2026-12-14 la final Municipal–Xelajú quedó en cinco
hechos de un grupo cada uno), así que **la cobertura de un candidato se cuenta sobre los titulares crudos**
(`cobertura()`): un titular habla del candidato si comparten **dos nombres propios**, o uno y tres claves, o cinco
claves. Nombre propio = una palabra con mayúscula que no abre frase y no es genérica («Nacional», «Congreso»), una
sigla o un compuesto con número («km 18», «zona 18», «CA-9»), como palabra entera («Municipal» no es «Municipalidad»).

**De qué habla cada tendencia.** Cada término de X o de Google trae su `contexto`: las claves que más se repiten en lo
que la prensa dice hoy con esa palabra (una búsqueda en Google Noticias por cada tendencia de X «en Guatemala», las
notas de Google Trends y los titulares de los feeds que la traen). El digesto lo enseña («en la prensa hoy va con: …»).

**Un titular es una señal, no una fuente verificada.** Que tres medios lo publiquen sube «tendencia»; las cifras y los
nombres se verifican después, en el flujo del video.

## 3. Captura en Chrome (solo lectura)

Las reglas son las de `referencias/analisis/captura.md`: una pestaña nueva que se cierra al final, una página a la vez,
nunca `location.href` en la salida, no se pulsa nada que publique, siga, guarde o acepte, y no se escribe ninguna
contraseña. Cada fragmento deja el JSON en un `<textarea>` fijo: `computer left_click (150, 60)` → `key cmd+a cmd+c` →
`pbpaste > <dir>/captura_<x|tiktok|seguidores>.json`, y se comprueba que el JSON se lea. Si una página pide iniciar
sesión o su fragmento falla dos veces, se salta y se dice en el reporte (`senales` la marca «no leída»). **Los rótulos
cambian:** antes de confiar en un fragmento, mira que el resumen que devuelve traiga datos; si no, lee
`document.body.innerText` y ajusta la expresión aquí.

**X** · `https://x.com/explore/tabs/trending`

```js
await new Promise(r=>setTimeout(r,6000));
const col=document.querySelector('[data-testid="primaryColumn"]')||document.querySelector('main')||document.body;
const L=col.innerText.split('\n').map(s=>s.trim()).filter(Boolean); const out=[];
for(let k=0;k<L.length;k++) if(/^\d{1,2}$/.test(L[k]) && /Tendencia|Trending/i.test(L[k+1]||''))
  out.push({pos:+L[k], linea:L[k+1], nombre:L[k+2]||'', extra:/publicaciones|posts/i.test(L[k+3]||'')?L[k+3]:''});
document.querySelectorAll('textarea.__cap').forEach(e=>e.remove()); const ta=document.createElement('textarea'); ta.className='__cap';
ta.value=JSON.stringify({plataforma:'x', fecha:new Date().toISOString().slice(0,10), tendencias:out});
ta.style.cssText='position:fixed;top:10px;left:10px;width:300px;height:100px;z-index:999999'; document.body.appendChild(ta);
JSON.stringify({n:out.length, en_guatemala:out.filter(t=>/Guatemala/i.test(t.linea)).length, ej:out.slice(0,3)})
```

**TikTok · búsqueda** · `https://www.tiktok.com/search/video?q=guatemala%20hoy`, luego `?q=guatemala%20noticias` y, con
`enfoque`, `?q=guatemala%20<enfoque>`. El mismo fragmento en cada consulta: acumula en `sessionStorage` y deja en el
textarea todo lo leído hasta ahí, así basta copiar una vez, tras la última. En la **primera** consulta, `PRIMERA=true`.

```js
const PRIMERA=false; const CONSULTA=decodeURIComponent((location.search.match(/q=([^&]*)/)||[])[1]||'');
await new Promise(r=>setTimeout(r,6000)); window.scrollBy(0,2400); await new Promise(r=>setTimeout(r,2500));
const esN=s=>/^[\d.,]+\s*[KkMm]?$/.test(s), esF=s=>/^Hace |^\d{1,2}-\d{1,2}$|^\d{4}-\d{1,2}-\d{1,2}$/.test(s);
const tarjetas=[...document.querySelectorAll('[id^="grid-item-container"],[data-e2e="search_video-item-list"] > div')];
const nuevos=tarjetas.map(e=>e.innerText.split('\n').map(s=>s.trim()).filter(Boolean)).map(l=>{ const f=l.findIndex(esF);
  return {likes:l.find(esN)||'', hace:f>=0?l[f]:'', autor:f>0?l[f-1]:'', texto:l.filter(s=>!esN(s)&&!esF(s)).sort((a,b)=>b.length-a.length)[0]||'', consulta:CONSULTA}; })
  .filter(v=>v.texto&&v.hace);
const prev=PRIMERA?[]:JSON.parse(sessionStorage.getItem('__tt')||'[]'); const todos=prev.concat(nuevos); sessionStorage.setItem('__tt',JSON.stringify(todos));
document.querySelectorAll('textarea.__cap').forEach(e=>e.remove()); const ta=document.createElement('textarea'); ta.className='__cap';
ta.value=JSON.stringify({plataforma:'tiktok', fecha:new Date().toISOString().slice(0,10), videos:todos});
ta.style.cssText='position:fixed;top:10px;left:10px;width:300px;height:100px;z-index:999999'; document.body.appendChild(ta);
JSON.stringify({consulta:CONSULTA, nuevos:nuevos.length, total:todos.length, ej:nuevos.slice(0,2)})
```

`senales` se queda con los videos de ≤ 72 h; para la puntuación cuentan los de ≤ 48 h con ≥ 5,000 «me gusta».

**TikTok por tema** (v3). Con solo «guatemala hoy» y «guatemala noticias», el 2026-12-14 contaron 3 de 48 videos. Tras
leer X, `python3 scripts/trending.py consultas --dir <dir>` da las URL de la corrida: las dos genéricas y **una por
cada una de las 2 tendencias de X «en Guatemala» más altas con contexto en la prensa** (una por historia). Con eso cada
opción guarda `tiktok` y el reporte lo dice: «ya hay 4 videos de ≤ 72 h sobre esto (el mayor, 19,900 «me gusta»)» o «se
buscó «…» y no hay videos: nadie lo ha hecho todavía». Sin búsqueda de tema, cero videos no dice nada y no se imprime.

**TikTok Studio · lo que ven los seguidores** · `https://www.tiktok.com/tiktokstudio/inspiration/recommended`

```js
await new Promise(r=>setTimeout(r,5000));
const b=[...document.querySelectorAll('button,div,span')].filter(e=>e.children.length<=1 && e.innerText && e.innerText.trim()==='Visto por seguidores').pop();
if(b) b.click(); await new Promise(r=>setTimeout(r,5000));
const L=document.body.innerText.split('\n').map(s=>s.trim()).filter(Boolean); const i=L.lastIndexOf('Creadores similares');
const esN=s=>/^[\d.,]+\s*[KkMm]?$/.test(s); const out=[];
for(let k=i+1;k<L.length-2;k++) if(esN(L[k]) && esN(L[k+1]) && !esN(L[k+2])){ out.push({vistas:L[k], likes:L[k+1], texto:L[k+2].slice(0,200)}); k+=2; }
document.querySelectorAll('textarea.__cap').forEach(e=>e.remove()); const ta=document.createElement('textarea'); ta.className='__cap';
ta.value=JSON.stringify({plataforma:'tiktok_seguidores', fecha:new Date().toISOString().slice(0,10), videos:out});
ta.style.cssText='position:fixed;top:10px;left:10px;width:300px;height:100px;z-index:999999'; document.body.appendChild(ta);
JSON.stringify({clic:!!b, n:out.length, ej:out.slice(0,2)})
```

## 4. La regla del ángulo y el formato

**La tendencia es el gancho; el video contesta la pregunta que deja abierta.** «Portillo es tendencia» no es un video;
«¿qué decidió hoy la corte y qué cambia?» sí. Así el video sigue valiendo cuando termina de producirse. **Un tema, un
video:** nunca un resumen de varias noticias (decisión «sin noticieros»).

| Formato (`formato.flujo`) | Cuándo | Lo que exige TR6 |
|---|---|---|
| `video3d` → `/video-3d` | el lugar o el mecanismo se entienden viéndolos moverse | `idea_visual` y `criterio` (`lugar` o `mecanismo`) |
| `relieve` → `/relieve` | un indicador por departamento o por municipio | `idea_visual` |
| `historia` → `/historia` | una persona, un equipo o un caso con cara y arco | `protagonista` y `foto_url` |
| `explica` → `/explica` | una regla o un proceso que la noticia da por sabido | — |
| `express` → `/noticia-express` | un hecho de ≤ 48 h en el que el lugar o el mecanismo se entienden mejor viéndolos. Con plantilla 3D admitida de su `tipo` (`express.py plantillas`; hoy un sismo y una alerta de seguridad oficial) sale en ≈ 45 min; sin ella va **a medida** (se construye en la corrida, a lo más 3 mundos; usuario, 2026-12-14), con su aviso y su propio reloj | sin plantilla del `tipo`, `idea_visual`; si falta, pasa a `express_historia` |
| `express_historia` → `/noticia-express-historia` | un hecho de ≤ 48 h que se cuenta con personas, papeles y decisiones | el hecho de ≤ 48 h |

## 5. Puntuación de viralidad (0–100)

Cada parte va de 1 a 5 y aporta `(valor − 1) / 4 × peso`.

| Parte | Peso | Quién la pone | Cómo |
|---|---|---|---|
| Tendencia | 25 | el código | empieza en 1; Google Trends GT +2; X «Tendencia en Guatemala» +2 (otra categoría +1); cobertura en 48 h sobre los titulares crudos: ≥ 3 grupos de medios +2, 2 grupos o ≥ 4 dominios +1; TikTok de ≤ 48 h con ≥ 5,000 «me gusta» +1; tope 5. Un término de **una sola palabra** sin contexto en la prensa suma la mitad (+1) |
| Compartible | 20 | el explorador | toca donde vive la gente o un riesgo que le puede pasar (medido el 2026-12-13: compartidos ↔ vistas 0.58) |
| Sujeto | 15 | el explorador | la escala `sujeto` de `referencias/roles/explorador.md` (R14) |
| Encaje | 15 | el explorador | se entiende viéndolo moverse (3D) o tiene protagonista con foto y arco (historia) |
| Verificable | 15 | el código | con las fuentes del hecho (≤ 7 días) **cuya cita está en su página**: 1 oficial o 2 grupos de medios = 5; 1 grupo y otro dominio = 3; 1 grupo = 2; ninguna = 1. Si eso no llega a 4 pero **los titulares de otros medios** lo respaldan (≥ 2 grupos entre lo citado y los titulares, o uno oficial) = **4, «respaldo en titulares»** |
| Ventana | 10 | el código | cuántas veces cabe la producción en la vida de la tendencia (`vida_h` ÷ el **reloj** del formato, § 5b): ≥ 24 → 5, ≥ 12 → 4, ≥ 6 → 3, ≥ 3 → 2, menos → 1 |

- **Saturado:** resta 10 si alguna clave del tema aparece en ≥ 3 piezas de los últimos 7 días (los cuatro volcanes en
  una semana del 2026-12-13).
- **Una señal solo suma si casa:** el explorador cita los ids de `senales.json` y el código quita las que no hablan de
  lo mismo («señal quitada» en los avisos). Una tendencia de **una sola palabra** («Antigua», «Pacífico») solo suma si
  su contexto toca al candidato: el 2026-12-14 «Antigua» era el partido de Antigua GFC y no la ceniza del Fuego.
- **Respaldo en titulares** (v3; `respaldos_de()`). El 2026-12-14, 11 de 14 opciones salían «por confirmar» aunque la
  prensa las cubría (el estado de sitio: 6 grupos de medios y `verificable` 2), porque solo contaba la nota que abrió el
  explorador. Ahora los titulares de ≤ 7 días de **otros grupos** que hablan de lo mismo (dos nombres propios en común,
  o uno y cuatro claves) suben `verificable` a 4 y el aviso dice «respaldo en titulares de N grupos (sin abrir): …» en
  vez de «por confirmar». Dice que varios medios lo publican, **no que el hecho esté verificado**: el 5 sigue siendo
  solo de fuentes citadas con su cita comprobada, y la verificación sigue en el flujo del video. Esos titulares viajan
  en el expediente como pistas.
- **Las citas se comprueban.** Al importar, la cita de las primeras 3 fuentes de cada opción que queda arriba se busca
  en su página (`comprobar_fuentes`; caché en `<dir>/paginas/`): ✓ cita comprobada · ✗ cita no encontrada (esa fuente
  no cuenta) · una página que no abre queda «sin comprobar» y sí cuenta. La fecha que dice la página manda sobre la
  que escribió el explorador. Comprobar una cita dice que la nota la trae, no que el hecho sea cierto.
- **Es una estimación para ordenar opciones, no una predicción.** `python3 scripts/trending.py calibrar` compara la
  puntuación con las vistas por día de lo que sí se produjo desde una tendencia; con n < 3 es una hipótesis.

## 5b. El reloj: «listo en ≤ …»

Usuario, 2026-12-14: «No importa el formato, vamos a ir reduciendo el tiempo que se tarde en crearlo, sin embargo,
menciona en cuánto tiempo debería estar listo para que sí funcione». **El formato no se cambia por la prisa**: cada
opción dice su reloj y el usuario decide.

- **Cuánto toma hoy un formato** (`relojes()`): el reloj real hasta la entrega (`minutos_pieza` de
  `memoria/costos.json`, una vez por pieza), mediana y «1 de cada 4, más de…» de las **últimas 10 piezas** medidas; un
  `/video-3d` normal, un `/relieve` y un express 3D se miden aparte (el `modo` de `memoria/videos3d.json`). Con menos de
  3 medidas, el estimado de `agenda.py` (un express, 45 min). Un **express a medida** (sin plantilla) tiene su reloj aparte (`reloj_a_medida`): los express a medida ya medidos; mientras no haya 3, los videos 3D de ≤ 60 s que también se construyeron (hoy, 1 h 26); y si tampoco, 90 min. Son minutos de reloj, con las esperas, no de trabajo activo.
- **Dos marcas por opción**, redondeadas a 30 min hacia abajo:
  - **límite** = la hora de la corrida + `vida_h` (o el `pico` si cae después): pasado eso ya no vale como tendencia;
  - **mejor antes de** = el primer tercio de esa vida (o el `pico`, si es futuro y cae antes).
  `pico` es opcional: el momento de más atención cuando se conoce (el partido, la votación, el plazo).
- **La línea `reloj:`** se calcula contra la hora en que se imprime (también en `top`): en cuánto tiene que estar listo,
  cuánto toma hoy ese formato y si llega arrancando ya (✓ llega al mejor momento · △ entra antes del límite · ✗ no
  llega, y a cuánto habría que bajarlo).
- **Es una regla, no una medida.** `calibrar` la contrasta con las vistas de lo que salió a tiempo y de lo que no.
- **`python3 scripts/trending.py tiempos`**: el reloj por formato (y si los últimos 5 van bajando o subiendo frente a
  los 5 anteriores) y, de cada video salido de una tendencia, en qué se fue: agentes, producir y espera.

## 5b2. Señales sin opción, repesca y fuerza de la demanda

- **«Tendencias que nadie cubrió»** (`senales_sin_opcion()`). El 2026-12-14 «Cristian Álvarez renuncia a CREO» estaba en
  X Guatemala y en 5 grupos de medios y nadie la propuso; el reporte no lo decía. Ahora lista las señales **fuertes**
  que ninguna opción cubre: una tendencia de X «en Guatemala» con contexto en la prensa, un término de Google Trends con
  ≥ 1,000 búsquedas o un hecho con ≥ 3 grupos de medios, juntas por historia y ordenadas por fuerza (hasta 8).
- **El motivo.** Cada explorador escribe en `descartes` por qué no propuso una señal fuerte de su frente. También vale
  el motivo de un candidato que cayó en un gate, o «ya lo tienes». Lo que no tiene motivo sale «SIN MOTIVO: nadie la miró».
- **Repesca.** Con señales fuertes sin opción y sin motivo, la sesión lanza **un** explorador más (`frente: repesca`,
  ≤ 3 señales, ≈ 70 s) y vuelve a importar. Una sola vez por corrida (`tendencias_repesca.json` en la carpeta la apaga).
- **Términos largos.** Un término de ≥ 3 claves («club social y deportivo xelajú mario camposeco») casa con tres claves
  en común, o con dos si además su contexto toca al candidato.
- **Fuerza de la demanda** (`fuerza_de()`, 0–100): la posición en X si es de Guatemala (n.º 1 → 100, n.º 30 → 13) y el
  tráfico de Google (1,000 → 60, 10,000 → 80). **Solo desempata** opciones con la misma puntuación y se muestra en la
  línea `señal:` («demanda: n.º 1 en X»): no entra en los 100 puntos (usuario, 2026-12-14; con dos videos producidos no
  hay datos para eso). El 2026-12-14, 7 de 14 opciones tenían tendencia 5 de 5.

## 5c. Noticia no es tendencia: la clase de cada opción

Usuario, 2026-12-14: «una última noticia no quiere decir que esté trending». Son dos cosas:

- **Última hora es oferta:** algo acaba de pasar y un medio lo publicó. La decide la redacción.
- **Tendencia es demanda:** la gente lo busca o lo habla. La dicen Google Trends, X y TikTok.
- **La cobertura** (cuántos grupos de medios) queda en medio: la prensa lo cree importante; no dice que interese.

Cada opción lleva su `clase` (`clase_de()`), que sale en la línea `señal:` del reporte y en el encabezado («de las 5: 3
en tendencia · 1 noticia, aún no tendencia · 1 tema propio»):

| Clase | Cuándo | Qué quiere decir |
|---|---|---|
| **En tendencia** | contó al menos una señal de demanda: un término de Google Trends o de X que casa (no una palabra suelta sin contexto) o un TikTok de ≤ 48 h con ≥ 5,000 «me gusta» | ya hay gente buscándolo: el reloj importa |
| **Noticia, aún no tendencia** | sin demanda, pero es un hecho de las últimas 48 h, es «última hora» o lo publican ≥ 2 grupos de medios | puede volverse tendencia o no; en el pulso es lo normal, porque no lee X ni TikTok |
| **Tema propio** | ninguna señal hoy | vale por el tema, no por el momento: no depende del reloj |

- **La clase no cambia la puntuación.** De los 100 puntos solo 25 son «tendencia», y esos mezclan demanda y cobertura; con
  pocos videos no se sabe cuál rinde más. `calibrar` compara las vistas por día de cada clase (con menos de 3 por clase,
  hipótesis).
- **El pulso dice «noticias nuevas», no «tendencias».** Solo marca «YA SE BUSCA» lo que casa con un término de Google
  Trends. El 2026-12-14 el estado de sitio ampliado fue una noticia en el pulso de las 17:54 (59 puntos, 2 grupos de
  medios) y una tendencia en la corrida de las 18:08 (n.º 1 de X en Guatemala, 78 puntos).

## 6. Gates TR1–TR7 (`trending.py importar`)

| Gate | Qué exige |
|---|---|
| TR1 | el esquema del candidato (y del registro, con `--check`): cada subpuntaje con su razón, ≥ 1 fuente con url y cita |
| TR2 | el hecho tiene ≤ 7 días o casa con una señal viva; si no, no es tendencia |
| TR3 | sin 1 fuente oficial o 2 grupos de medios **sobre el hecho** (fechadas en los últimos 7 días; una nota más vieja o sin fecha es un antecedente y no confirma lo de hoy; una cita que no está en su página no cuenta): `verificable` ≤ 3 y el aviso «por confirmar», salvo que haya respaldo en titulares de otros grupos (4, y lo dice) |
| TR4 | lo de fuera de Guatemala sin `angulo_gt` con su fuente se descarta |
| TR5 | lo ya producido en 60 días no se propone (casa por tema **y** por alguna palabra del id del candidato: «acatenango-…» no repite «la erupción del volcán de Fuego»): sale en «ya lo tienes» (puede valer volver a subirlo), salvo un express de ≤ 48 h, que es un hecho nuevo y se queda con el aviso; lo descartado no vuelve en 14 días; lo propuesto en los últimos 3 días que sigue vivo sale como «sigue · día N» |
| TR6 | el formato cumple lo suyo (§ 4) |
| TR7 | sin deporte: un candidato de deporte se descarta salvo que su ángulo sea de corrupción o político y traiga `angulo_poder` {texto, url} con su fuente (§ 6c) |

## 6c. Sin deporte (TR7)

Usuario, 2026-12-20: «que se omita todo lo de deporte a menos que sea por algo de corrupción o político». La final del
Apertura, un gol nominado o un técnico campeón fuera ya no son opciones aunque sean la tendencia n.º 1 de X; la CDAG y
sus fondos, un amaño investigado por el MP o una ley del deporte en el Congreso, sí.

- **Qué es deporte** (`es_deporte()`): palabras, prefijos y frases sobre el texto sin tildes (fútbol, gol, torneo,
  campeón, Concacaf, estadio, jugador, Liga Nacional, Xelajú…), y las raíces cortas del `contexto` de una tendencia. No
  cuentan las que chocan con otra cosa: «deportados», «estadística», «Municipal» (la municipalidad), «Comunicaciones»
  (el ministerio), «tenis» (los zapatos).
- **Qué lo vuelve político** (`es_poder()`): corrupción, soborno, lavado, fraude, fondos públicos, el MP, la FECI, un
  juez, el Congreso, el gobierno, un ministro, una ley, una elección, la CDAG o el Comité Olímpico.
- **El candidato** pasa solo si su ángulo (título, qué pasa, ángulo y tema) es político **y** trae `angulo_poder` con un
  texto político y la url de su fuente; si no, sale en «Descartadas» con «TR7 deporte: …».
- **Las señales:** el digesto marca «DEPORTE (TR7)» (el explorador lo ve por si hay un caso de corrupción detrás); el
  deporte sin ángulo de poder no sale en «Tendencias que nadie cubrió» ni pide repesca, no se busca en TikTok, no entra
  en las noticias nuevas ni en lo que subió del pulso, no sale en «ya lo tienes» y lo propuesto antes de TR7 no se
  arrastra.
- La lista de palabras vive en `DEPORTE_*` y `PODER_*` de `scripts/trending.py`: si algo se cuela o se pierde, se ajusta
  ahí con su prueba.

## 6b. «Ya lo tienes»: volver a subir toma 0 minutos

Lo más rápido para llegar a tiempo es lo que ya está hecho. La sección sale de dos sitios: lo que un explorador propuso
y ya estaba producido (TR5), y **las señales mismas**: una pieza del canal (todo el inventario, no solo 60 días) de la
que hoy hablan ≥ 2 grupos de medios, o que casa con una tendencia de Guatemala de dos palabras o más. Cada línea dice
sus vistas, dónde y cuándo se publicó (`memoria/metricas.json`) y por qué sale hoy. Hasta 5.

## 7. El registro

`ideas/trending.json` guarda cada corrida (las 10 mejores, «ya lo tienes» y las descartadas). Un video que salió de una
tendencia la marca solo al registrar su entrega (§ 7b); a mano: `python3 scripts/trending.py marcar <id> --estado
producida --pieza <ruta de la entrega>`; si una opción no interesa: `marcar <id> --estado descartada --nota "…"`. `top` vuelve a imprimir la última corrida y
`make trending-fixture` corre la maqueta sin web ni Chrome.

## 7b. De la lista al video

- **La parada.** Tras el reporte, AskUserQuestion «¿Cuál produzco ahora?»: las 3 de mayor puntuación que no han
  vencido y «Ninguna por ahora»; la cuarta y la quinta se escriben en «Otro». Con la elegida, la sesión corre su
  comando con `tendencia:<id>`. Desde la v3 la arma el script: `python3 scripts/trending.py pregunta` imprime el JSON
  de AskUserQuestion (la recomendada primero: la mejor que llega a tiempo) y `arranque`, que dice por cada etiqueta
  con qué skill y qué args lanzar el flujo.
- **La lista, limpia** (v3). Lo que ya se produjo y lo que está en producción no ocupan lugar entre las opciones: van
  en «Ya salieron de esta lista» y «En producción». Dos opciones que comparten dos nombres propios se marcan «mismo
  tema» (el express del estado de sitio y la previa del voto en el Congreso): son dos ángulos, no dos temas.
- **El expediente** (`python3 scripts/trending.py expediente <id> [--trabajo <TRABAJO>]`): qué pasa y cuándo, el ángulo,
  las fuentes con su cita, los avisos y el reloj. Con `--trabajo` deja `tendencia.json` y `tendencia.md` en la sesión
  del video y anota la tendencia «en producción» (sale así en `top` y en `excluir`).
- **Cómo llega al flujo** (`referencias/fragmentos/tendencia.md`): por los digestos, no por los Workflows. `historia.py`,
  `explica.py` y `express.py digesto --para investigador|verificador` añaden «Lo que ya encontró /trending»
  (`trending.lineas_expediente`). Son **pistas**: se abren con `leer` y se verifican igual.
- **Marcar sola.** Al registrar una entrega, `memoria.py` llama a `trending.ligar_pieza` (junto a la agenda, con sus
  mismas guardas: nunca una maqueta): marca `producida` la tendencia cuya sesión es la del expediente o, sin
  expediente, la **única** propuesta de los últimos 10 días que casa por tema; si casan varias no marca ninguna y dice
  el `marcar`. Guarda `entregada`.
- **`calibrar`** dice de cada video salido de una tendencia si salió a tiempo (antes de «mejor antes de»), pasado
  el mejor momento o fuera de tiempo, y con ≥ 3 por lado compara sus vistas por día. `/analyze-improve` lo corre en su
  diagnóstico. Desde la v3 mide contra la **publicación real** cuando `memoria/metricas.json` la trae con hora
  («publicado a tiempo»); si no, contra la entrega («entregado a tiempo; sin publicación medida»).
- **Vida observada** (v3). El `vida_h` del que sale el reloj es una estimación del explorador. `trayectoria()` recorre
  las corridas y pulsos donde salió una tendencia (el arrastre la trae mientras no venza) y `calibrar` compara lo
  estimado con las horas que de verdad tuvo señal de demanda, solo en las que volvieron a salir ya sin ella; con
  menos de 3, hipótesis.

## 7c. El pulso (`/trending pulso` · `make trending-pulso`)

La corrida completa es una foto de la mañana; el pulso es la de la tarde o la de «acaba de pasar algo». Sin Chrome y sin
agentes (≈ 2 min con candidatos; ≈ 15 s en la terminal).

1. `senales --dir <dir nuevo>` baja otra vez los feeds y `pulso --dir <dir>` los compara con la **última corrida
   completa del día** (su `senales.json` y sus opciones):
   - **Noticias nuevas** (no «tendencias»: § 5c): hechos cuyo primer titular es posterior a esa corrida y que no estaban. Entra lo que ya publicaron dos
     medios, lo que se busca en Google y las alertas de CONRED o INSIVUMEH; un boletín suelto de otra oficina solo se
     cuenta («… y N hechos más de un solo medio»).
   - **Subió**: el mismo hecho con más grupos de medios que en la mañana; y los términos nuevos de Google Trends.
   - **Señal sobre 40**: `tendencia` (25) y `verificable` (15) con las reglas del § 5, que es lo que el código puede
     poner sin un candidato. No es la puntuación: le faltan el juicio (compartible, sujeto, encaje) y la ventana.
   - **Las opciones de la mañana, al día**: la `ventana` se recalcula con la vida que queda y `tendencia` sube 1 si la
     cobertura llegó a 3 grupos. «Sin titulares nuevos» (12 h) se dice pero **no resta**: el pulso no ve X ni TikTok,
     que es de donde venía la tendencia de varias. Pasado su límite, «venció».
2. La sesión escribe `tendencias_pulso.json` con ≤ 5 candidatos de lo nuevo (frente `pulso`), con los enlaces del feed
   y ≤ 3 fetch, y `importar <dir> --pulso` deja una corrida `tipo: "pulso"`: lo nuevo y lo de la mañana que sigue vivo,
   **en la misma escala 0–100**. `top` enseña esa corrida; el pulso siguiente sigue comparando con la completa.

## 7c2. El arrastre: lo propuesto que sigue vivo

Los exploradores no vuelven a proponer lo que ya está propuesto (`excluir.txt`). Para que eso no saque de la lista lo
que nació en un pulso o en la corrida de ayer, **una corrida completa arrastra** las propuestas de los últimos 3 días (lo
que viene, hasta su pico) que no han vencido y que ningún candidato de hoy repite (`arrastrar()`):

- su `tendencia` se vuelve a medir contra las señales de ahora, sin ids: los términos de Google y de X que la nombran
  (uno de una sola palabra, solo si su contexto la toca), la cobertura por titulares y TikTok. Si la corrida no leyó X,
  no baja de la que tenía;
- su `ventana` usa la vida que queda, sus citas se comprueban y sus avisos de fuentes se rehacen;
- sale como «sigue de las HH:MM (antes N)» si es de hoy, o «sigue · día N».

El 2026-12-14 el estado de sitio ampliado nació en el pulso de las 17:54 con 59 puntos (sin X); en la corrida completa de
las 18:08, ya como tendencia n.º 1 de X y con 6 grupos de medios, subió a 78 sin que nadie lo volviera a proponer.

## 7d. Lo que viene

El 2026-12-14 la final (17 y 20 de diciembre) y las Gemínidas salieron cuando ya estaban encima. El cuarto explorador
(`viene`) busca **lo que ya tiene fecha en los próximos 7 días** (partidos, sesiones y votaciones, audiencias, plazos del
TSE, conciertos, feriados, fenómenos del cielo, publicaciones oficiales; parte de `calendario.py --proximas 7`) y propone
**la previa**, para que el video esté publicado antes de que pase.

- `pico` obligatorio y futuro, a ≤ 7 días (TR1, TR2). Nunca `express` ni `express_historia`: eso es del día del hecho (TR6).
- **Su reloj se mide contra el pico:** límite = el pico; «mejor antes de» = un día antes (o el primer tercio de lo que
  falta, si falta menos de día y medio). La `ventana` usa lo que falta para el pico.
- **Sección propia** en el reporte («Lo que viene», V1…V3; se guardan hasta 5), fuera de las opciones de hoy, con «pico
  jue 17, 20:00 (faltan 3 d 11 h)». Vuelve cada día como «sigue · día N» hasta que pasa.
- En la parada final se puede elegir una («V1»): se produce igual, con `tendencia:<id>`.

## 8. Límites

- La puntuación ordena; no promete vistas hasta que `calibrar` tenga ≥ 3 videos producidos desde una tendencia.
- TikTok no publica tendencias por país para Guatemala: su señal sale de la búsqueda y de lo que ven los seguidores.
- El pulso no lee X ni TikTok: la `tendencia` de lo nuevo se apoya solo en Google Trends y en la prensa, así que puntúa
  algo más bajo que la corrida completa.
- Los fragmentos de Chrome se rompen cuando las páginas cambian sus rótulos; el comando sigue con lo que sí pudo leer.
- El contexto de una tendencia de X es lo que dice la prensa con esa palabra, no lo que dice X: sirve para descartar un
  cruce equivocado, no para saber de qué hablan los usuarios.
- Nada de lo que trae una tendencia llega a un video sin pasar por la investigación y la verificación de su flujo.
