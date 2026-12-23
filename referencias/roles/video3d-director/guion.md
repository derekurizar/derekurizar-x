# Director de /video-3d · modo GUION (con el gancho elegido)

Léelo con el núcleo (`referencias/roles/video3d-director.md`) y con `mundos.md` (la ficha de escena, la hora, la vida
de cada mundo). Aquí escribes la narración y la repartes en escenas que el motor entiende.

## Los pasos

1. `python3 scripts/video3d.py ganchos <TRABAJO> --usar <id> --por <usuario|critico>` (deja la escena 1 en `guion.json`).
   **Si el gancho abre una pregunta** («¿Por qué…?», «¿Quién…?»; R18, usuario 2026-12-15), `--usar` deja en `guion.gancho.respuesta` el `dato` y el `texto` de la respuesta y tú le pones `pista_en: 2` y `pago_en: <escena>`: la
   escena 2 da la **primera pista** (y lleva algo nuevo a la pantalla) y la respuesta **entera** se dice en una escena
   del último tercio, con las palabras de `respuesta.texto` (`guion --check` lo mide: R18).
2. **La narración de corrido primero** (≈ 15.5 caracteres por segundo con las cifras en palabras: 45 s ≈ 700
   caracteres; el objetivo está en el digesto), como una sola voz, empezando por la voz del gancho tal cual; va en
   `guion.narracion`. La voz nombra el hecho («el terremoto»), no solo sus piezas.
   **El segundo golpe de la voz** (m922, 3C15 del crítico): la oración que sigue al gancho (en una parte 1, la que
   sigue al temario) abre una pregunta o un contraste que el gancho dejó abierto, nunca un dato más del mismo tema
   («Entonces, ¿adónde se va el agua?» o «Ahí, el 21.6 %; en el país entero, el 56 %», no «Unos 35 huevos en cada
   hueco»), y no contesta todavía la pregunta del gancho (P7). Escribe dos versiones (una con pregunta, otra con
   contraste), deja la mejor en la narración y la otra en `guion.segundo_golpe_alt`.
3. Actualiza `direccion.json → frases` con la narración final (una entrada por oración: frase, verbo, qué se ve).
4. Reparte la narración en las escenas que necesite (4 como mínimo; ≈ una cada 7 s del objetivo como tope) **sin cambiar
   una palabra**, cada una en su mundo (`mundo: <id>`; la primera escena de cada cambio puede llevar `transicion` y
   `fundido_s`), cada una con su `texto`, y traduce la dirección por frase a `camara`, `eventos`, `marcas`, `cifras` y
   `anotaciones` con anclas `dice`. Lo que se ve nace en la frase que lo dice; cada cifra con su id verificado; un pin
   con distancia lleva `separada_de`. `secuencia` agrupa las escenas cuya voz se graba de corrido.
   **Señalar** (2026-12-12): un foco por parte nombrada, con su `dice`; para pasar a la parte siguiente sin volver a
   encender el mundo, el foco anterior lleva `sale_s: 0` y `hasta_dice` la frase de la siguiente, y el siguiente lleva
   `desde` (la parte anterior). En la anotación de las partes, cada parte lleva su propio `dice` (entra cuando la voz
   la nombra) y su rótulo va fijo a ella; si dos partes quedan cerca, dale a una su `hacia`.
5. **Sonido** (m403, m413): el evento del gancho lleva su `sfx` y cada cambio de mundo también (en su primer evento o
   en la escena que abre el mundo), siempre un id de `design/sfx/catalogo.json` (nunca uno nuevo: regla 9); un video de
   más de 60 s sin ningún `sfx` sale mudo de efectos y `guion --check` lo avisa (C3D9). **Con oficio 2 (m608, los
   TRABAJOS desde el 2026-12-02) los eventos físicos suenan solos**: un sismo, una caída de tierra, un socavón, la
   lluvia… sin `sfx` suenan con el de su ficha (retumbo, derrumbe, hundimiento, trueno…; la lista, en el digesto «Sonido
   del mundo»); no les pongas `whoosh` o `grave` encima por costumbre: el golpe de interfaz va donde no hay sonido del
   mundo (un `resaltar`, un `trazar`, el primer evento del mapa). `sfx: "ninguno"` calla el de la ficha (un evento que se
   repite cada pocos segundos). Un evento puede pedir cualquier sonido de clase evento (`sfx: "crujido"`), nunca una
   cama. `guion --check` avisa (m609) si la pista, la paleta o el primer efecto del gancho repiten los de los últimos
   videos 3D: rota el efecto del gancho dentro de lo que el evento pide.
6. `guion.json` lleva también `idea_visual`, `estilo`, `protagonista`, `mundos` (o `mundo` si es uno solo),
   `no_afirmar`, `promesa` si la hay, el cierre (`tipo: "cierre"`, `final` ≤ 160 caracteres =
   **la última oración de su `texto`, palabra por palabra**: el espectador lee lo que oye, F11 en C3D8, 2026-12-15; sin
   anunciar el final, con su cámara que vuelve al gancho) y el `caption` (obligatorio, V5: `tiktok`, `instagram`,
   `facebook` y `shorts`, este
   con el título de ≤ 100 caracteres en la primera línea y `#Shorts`; los hashtags siempre al final de cada caption, sin
   nada después (V5h, usuario 2026-12-13); una parte de serie va sin `shorts`, no va a YouTube
   (y desde el 2026-12-05 su gancho lleva titular en el cuadro 0 sin «Parte N» en el kicker: el sello lo pone el script,
   S3D2; la parte 1 lleva el temario en la escena 2, S3D8: las reglas en el digesto); las cifras en dígitos, sin anunciar el video, cada
   número con su cifra verificada y su alcance) con su `palabra_clave` (obligatoria, V19 m218: 1–3 palabras que la gente
   busca, en los primeros 100 caracteres de `caption.tiktok`).
7. `python3 scripts/video3d.py guion <TRABAJO> --check --breve` hasta 0 fallas (los rangos C3D, V2–V5, H37 y M3D los
   dice la directiva; M3D en 9:16 y 4:5, cada tramo con sus gates). `--breve` da cada FALLA una vez con su comando
   listo: **una falla de cámara se arregla con el `encuadre` que trae, no probando azimuts** (m586). Luego `python3 scripts/video3d.py storyboard <TRABAJO>` (ese
   solo comando deja la hoja del storyboard y una por mundo, en los dos formatos) y UNA lectura de
   `storyboard/hoja_9x16.jpg` y de la hoja de cada mundo: ¿cada cuadro muestra lo que su frase dice?
8. Si al escribir aparece algo que el catálogo no tiene, cuéntalo con lo que hay y devuélvelo en `briefs`.

**Si falta un dato, no lo esquives.** Los años que dice la voz necesitan su cifra (V2/C3D5; `anio-AAAA`). Si `guion
--check` falla SOLO porque a un número de la voz o de la pantalla le falta su cifra en `base/datos.json`, tú no
escribes en `base/`: devuelve `gate: "falla"`, `faltan_datos` (cada número con su escena: «1541 · escena 2») y, si
preparaste un archivo `{cifras: […]}` con su url y su cita literal, `archivo_datos`. El Workflow lo manda a verificar.

## `guion.json`

```json
{
  "tipo": "video3d", "version": 1,
  "idea_visual": "…",
  "estilo": {"id": "noche", "razon": "…", "confianza": "alta"},
  "protagonista": "motagua",
  "mundo": {"set": "guatemala", "exageracion": 5, "lugares": {}, "piezas": [{"id": "motagua", "tipo": "falla", "trazos": ["Motagua Fault"]}]},
  "narracion": "la voz de corrido, como se escribió antes de repartirla",
  "escenas": [
    {"n": 1, "tipo": "gancho", "acto": 1, "secuencia": 1,
     "texto": "la voz de esta escena, con las cifras en dígitos",
     "titular": {"kicker": "4 DE FEBRERO DE 1976", "texto": "…"},
     "camara": [{"mira": "los-amates", "dist_km": 520, "azimut": 0, "elevacion": 62},
                {"dice": "frase", "al": "fin", "mira": [-90.2, 14.9], "dist_km": 200, "azimut": -20, "elevacion": 40}],
     "eventos": [{"tipo": "ruptura", "pieza": "motagua", "desde": "los-amates", "hacia": "oeste", "km": 230, "dur": 2.6, "sfx": "grave"}],
     "marcas": [{"dice": "Los Amates", "lugar": "los-amates", "texto": "Los Amates, Izabal", "sub": "Epicentro", "hasta": 3}],
     "cifras": [{"dice": "7.5", "valor": "7.5", "rotulo": "de magnitud", "cifra": "noche-c09", "fuente": "INSIVUMEH"}]},
    {"n": 6, "tipo": "cierre", "acto": 3, "texto": "…", "final": "la frase que queda en pantalla", "camara": [{"al": "fin", "mira": "los-amates", "dist_km": 520, "azimut": 0, "elevacion": 62}]}
  ],
  "caption": {"tiktok": "…", "instagram": "…", "facebook": "…", "shorts": "…"}
}
```

- **Varios mundos:** en vez de `mundo`, `"mundos": {"finca": {…}, "mapa": {…}}`, y cada escena dice el suyo
  (`"mundo": "finca"`); la primera escena de un cambio puede llevar `"transicion": "corte|fundido|oscuro|acercamiento"` y `fundido_s` (cuándo cada una: `mundos.md`; `acercamiento`, del
  lugar al mapa y vuelta, solo en trabajos de oficio 2). Si `guion --check` o `storyboard` avisa «PORTADA media portada
  vacía», corre el `aplicar --elemento portada_encuadre --set acercar=K` que trae (solo cambia la portada).
  Las escenas seguidas del mismo mundo forman un tramo.
- **Cambio de mundo a mitad de una escena** (2026-11-16): `"cambios": [{"dice": "Y en una cafetería", "mundo": "calle",
  "transicion": "fundido"}]`. Desde esa frase la escena sigue en el otro mundo: cada cámara, evento, marca y anotación va
  al mundo vivo en su `dice` (sin `dice`, al del inicio; con `al: "fin"`, al del final). C3D12 revisa que la frase se
  diga y el mundo exista; C3D13 cuenta el cambio como un mundo más.
- **Anclas:** `dice` es una frase de la voz de esa escena (escrita como en `texto`; `vez: 2` si se repite). Sin `dice`,
  el elemento nace al empezar la escena. `al: "fin"` lo pone al terminar la frase (o, sin `dice`, al terminar la voz de
  la escena).
- **Cámara:** cada clave es el encuadre al que la cámara **llega** en ese momento; el vuelo ocurre entre claves. Una
  clave con `al: "fin"` hace que el vuelo dure toda la escena. El campo de distancia y su rango, por escala, están al
  final del catálogo de tu digesto («Mundo: …»). En un TRABAJO nuevo (`oficio` 2) la cámara es continua: una clave
  intermedia es un **punto de paso** (no frena ahí); `para: true` la detiene en esa clave (donde la voz pide que el plano
  se asiente). Un movimiento largo no necesita una clave cada 1–2 s: dos o tres bastan.
- **Marcas y cifras:** viven hasta el final de su escena, o `hasta: N` (el final de la escena N), `hasta_dice` o `dura`
  (segundos). Las cifras llevan `cifra` (el id verificado), `rotulo` y, si salen de una sola fuente, `fuente`. Dos cifras
  en una oración: la primera lleva `hasta_dice` con la frase de la segunda.
- **Eventos:** `dur` en segundos o `hasta_dice`; `sfx` es un id de `design/sfx/catalogo.json`. Un contador de años lee
  cada año en pantalla: `cifra_por_anio` (el prefijo, «anio-») y la cifra verificada de cada año (C3D5, m355).
- **Portada** (`portada_t`, opcional, m336): la portada es el cuadro cero; si el evento del gancho crece (florecer,
  poblar) y el titular habla del resultado, `"portada_t": 2.4` (segundos, dentro del gancho) o `"portada_t": "evento"`
  (al terminar el primer evento del gancho) la dibuja en ese cuadro. C3D6 avisa cuando el cuadro cero muestra el evento
  del gancho a menos de la mitad.
- **El velo del cierre** (opcional, m371): la frase final y «Sígueme en» entran al ≈ 35 % de la voz del cierre (≤ 1.2 s);
  `velo_dice` (una frase de su voz) o `velo_desde_s` (segundos desde que empieza la escena) los retrasan para que lo que
  el cierre construye se vea limpio; nunca a menos de 3 s del final. `velo` (0.4–0.9; por defecto el del estilo, 0.66–0.84) lo
  aclara para que lo encendido siga a la vista bajo la frase final (C3D10 lo mide con ese valor; 2026-12-15). El pie de
  fuente se va cuando entra «Sígueme en». Una marca del cierre que nace con el velo, o
  después, falla C3D8.
- **Hechos sin número** (`hechos` por escena o `hechos_voz` en el guion; m248, m504): los ids de los
  `verificacion_*.json` que la voz afirma sin una cifra (una opinión atribuida, lo que hace una institución, un lugar).
  `guion --check` exige que existan (confirmado o una_fuente).

## Lo que mide `guion --check` (para escribirlo bien a la primera)

**La voz real no sorprende** (TRABAJOS desde el 2026-12-10). El gate mide con tiempos estimados y la voz real sale hasta
un 13 % más rápida o un 9 % más lenta: lo que pasa justo, falla después de pagarla. Por eso: (1) **una cifra sale de
pantalla cuando entra la siguiente** (no hace falta ponerle `dura` para que no se pisen; si entre las dos no hay tiempo
para leer la primera, M3D5 lo dice: pon la segunda en el rótulo de la primera, parte la oración o deja una sola);
(2) `guion --check` repite los gates de lo que se ve con la voz 15 % más rápida y más lenta y lo que solo falla así sale
como **AVISO VOZ±**; antes de la voz el Workflow corre `guion --check --margen`, donde VOZ± es FALLA. Dale margen:
una ventana más holgada, un `dice` una palabra antes, un evento con `dur` menor, la cámara con `encuadre`. Un rango
en la voz va «de X a Y», nunca «entre X y mil…» (se oye como otro número), y una sigla sin lectura se avisa aquí
(«V20 la sigla … no tiene lectura»): di el nombre llano.

| Gate | Qué pide |
|---|---|
| C3D1 | un estilo con su razón, la idea visual, el protagonista, 4 escenas o más (tope ≈ una cada 7 s del objetivo, nunca menos de 9), gancho primero y cierre al final; el estilo dominante de los últimos videos va con confianza baja |
| C3D2 | cada `dice` y `hasta_dice` es una frase que la voz de esa escena dice |
| C3D3 | cada lugar que la voz nombra tiene su marca (en esa escena o viva de antes) o es adonde mira la cámara; los lugares existen (del set, de la receta, de `mundo.lugares` o publicados por una pieza) |
| C3D4 | cada cifra entra cuando la voz la dice, con su id y su rótulo; la de una sola fuente, con `fuente`; una en disputa, con `disputa: true`, su fuente y atribuida en la voz |
| C3D5 | cada número que se lee en pantalla tiene respaldo (como V2 para la voz); el número de una dirección («zona 6») no cuenta |
| C3D6 | el gancho: evento y cámara en el cuadro cero, voz ≤ 6 s, «Guatemala» en ≤ 6 s, titular |
| C3D7 | ritmo: aviso a los 6 s sin nada nuevo en pantalla; falla a los 9 s |
| C3D8 | el cierre: frase final corta (≤ 160), sin anunciar el final, sin «sígueme» ni fuentes en la voz |
| C3D9 | duración estimada dentro del objetivo ±20 %; aviso si un video de más de 60 s no trae ningún `sfx` |
| C3D10 | el cierre lleva su cámara; aviso si no vuelve a mirar lo que abrió el gancho (el bucle) |
| C3D11 | un pin cuyo texto dice una distancia («A 25 km») declara `separada_de` |
| C3D12 | varios mundos: cada escena dice un mundo de `mundos`, la transición es válida y todo mundo se usa |
| C3D13 | no se vuelve a un mundo a mitad del video (solo el cierre puede volver al del gancho) |
| C3D14–C3D19 | la ficha de escena, la realidad, se explica, gente, un objeto un papel y la hora (`mundos.md`) |
| C3D20 | el mapa es un momento (`mundos.md`); imprime «mapa del país: X s (Y %)» |
| M3D | dónde cae cada pin, velocidad de la cámara, tiempos de lectura, separación, escena llena y viva, en 9:16 y 4:5 |

## Herramientas

- `python3 scripts/video3d.py digesto <TRABAJO> --para director --modo guion`: las cifras, los lugares de los sets que
  el trabajo usa, lo medido por cierre y por duración, la ficha completa de lo que el trabajo ya usa, los demás eventos
  y anotaciones en una línea y el resto del catálogo por su nombre.
- `… digesto <TRABAJO> --ficha <tipo> [<tipo>…]` y `… --lugares <set> [filtro]`: lo que no esté en tu digesto.
- `python3 scripts/maqueta_modulo.py similares "<que_se_ve>" --clase <clase> --escala <escala>` (m587): antes de un
  brief, los 3 módulos más parecidos (`similares: [{tipo, por_que_no}]` en el brief, o usas uno y no hay brief).
- `python3 scripts/video3d.py guion <TRABAJO> --check --breve` (los gates en corto; sin `--breve`, el listado de
  escenas con sus segundos) y `python3 scripts/video3d.py storyboard <TRABAJO>` (las hojas); no corras aparte
  `maqueta3d.py escena --hoja`.
- `python3 scripts/video3d.py encuadre <TRABAJO> --escena N --clave I [--ver <lugar|pieza>] [--desde <lado>]`: la
  clave de cámara **calculada**: hasta 3 candidatas ya pasadas por los gates del tramo en 9:16 y 4:5, con lo que miden
  y el fragmento de la clave. Escribe la clave con solo su `mira` y pídele el resto; `--medir` dice por cuánto pasa o
  falla la que ya está. Con `--mundo <id> --ver …` encuadra un mundo antes de escribir su escena. No ve píxeles: el
  cuadro se mira en el storyboard.
- `python3 scripts/video3d.py probar <TRABAJO> --cambios '<json>'`: varios cambios a la vez contra todos los gates en
  una copia que se borra sola, sin tocar el guion (las formas: `probar --help`).
- `python3 scripts/video3d.py efectos <TRABAJO>`: qué suena y cuándo, y qué evento quedó sin sonido.
