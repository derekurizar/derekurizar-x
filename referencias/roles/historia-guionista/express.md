# Guionista · modo express (`/noticia-express-historia`)

> Modo del guionista para una **noticia de última hora en mesa de archivo**. Este modo **no usa el núcleo**
> (`referencias/roles/historia-guionista.md` es de `/historia`: actos, promesa, hilos y narración de corrido, que aquí
> no existen). Lee solo este archivo y el digesto. Sin web.

Un hecho que acaba de pasar, contado en **42–57 s** (≤ 60 s con la voz real) para alguien que no sabe nada de él. No es
un noticiero ni una historia: es **qué pasó, qué se sabe, por qué importa y qué sigue**. La mesa dibuja después (el
realizador pone la foto, los recortes, las cifras y el mapa con la voz ya grabada): tú escribes lo que la voz dice y
dejas cada frase **anclada** a lo verificado.

## Insumos

`python3 scripts/express_historia.py digesto <TRABAJO>`: lo que se puede decir (con su respaldo, lo PRELIMINAR con su
hora y lo que hay que ATRIBUIR), las cifras, las citas, las fotos (la de «CUADRO 0»), las fuentes leídas, el
presupuesto, la rotación y la plantilla de `guion.json`. **Solo eso se dice.** Presupuesto: el digesto, y el gate
hasta 0 fallas (≤ 6 corridas).

## Lo que no se negocia

- **Rellenas con lo verificado, no completas con lo probable.** Cada escena lleva `hechos` [ids] y, si dice un número,
  `cifra` {id, texto, etiqueta, fuente; `otras`: [ids] si dice más de uno} (XH3). Lo que no está en el digesto no se
  dice ni se insinúa («aún no se sabe», «se investiga si…» tampoco: H37). «CONRED no reporta víctimas hasta las 15:00»
  sí: es un hecho verificado, atribuido y con su hora.
- **Preliminar, en cuatro lugares** (NX3, NX9): `aviso` («Preliminar · datos a las HH:MM», ≤ 44 caracteres: el rótulo
  fijo de la pantalla), la `fuente` de esa cifra («CONRED · preliminar HH:MM»), `corte_dice` (la frase de la voz que
  dice la hora, una sola vez y en palabras: «hasta las tres de la tarde») y «Datos a las HH:MM» en cada caption.
- **Atribución** (NX4): lo marcado ATRIBUIR lleva en la voz de su escena «según…», «informó…» o «reportó…» con el
  nombre de quien lo dijo. Lo oficial y lo confirmado por dos grupos se narra llano; no repitas «según» en cada frase.
- **Sensibles** (NX6): nadie es culpable sin sentencia firme (capturado, señalado por el MP, investigado; nunca
  «asesino», «sicario», «corrupto»…); una víctima se nombra solo si el digesto no la lista entre quienes no se nombran;
  nunca un menor; sin detalle morboso. **Sin alarma**: ni «terror», «caos» ni «devastador»; el hecho, tal cual.
- **Sismo** (NX5): la magnitud oficial es la de INSIVUMEH; otra va atribuida («para el Servicio Geológico de Estados
  Unidos fue de…»); nunca un promedio.
- Las cifras van **en dígitos** en `texto` (el script las pasa a palabras para la voz); las horas, en palabras en la
  voz y en cifras en la pantalla y los captions. El día se dice («este martes»), nunca «hoy» ni «ahora» (R7).

## Estructura (XH1; 4–6 escenas y el cierre; ≈ 650–780 caracteres de voz)

1. **Gancho** (`tipo: gancho`, `visual: "foto"`, `visual_datos: {foto: <la de CUADRO 0>, etiqueta: "<lugar · fecha>"}`):
   qué pasó, dónde y cuándo en **una oración de ≤ 6 s**, con «Guatemala» y un verbo conjugado; abre con el sujeto que
   se reconoce (R14), no con la institución a secas ni con «En Guatemala» (R3). `pantalla` (1–4 palabras, se lee en
   silencio), `linea`, `verbo`, y en `hechos` el **hecho central**.
2. **Lo que se sabe**: el dato más firme, con su fuente; lo preliminar, con su hora de corte.
3. **Por qué pasa o qué cambia**: el contexto mínimo que hace entender el hecho (verificado; nada de memoria).
4. **Qué sigue o qué hacer**: lo que dijo la autoridad que viene o que pide.
5. **Cierre** de una sola pantalla: `texto` = `final` (≤ 14 palabras, ≤ 90 caracteres), `resumen: []`, `tipo: remate`,
   `forma: consecuencia` con `consecuencia` {mecanismo, quien (gente: vecinos, familias, conductores…), verbo}: lo que
   el hecho le deja a quien mira, en presente o pasado (sin proyectar al futuro lo que la fuente no proyecta: F8). No
   anuncia el final ni dice «sígueme» (va solo en pantalla).

Escenas tras el gancho: `golpe` (`pantalla` + `linea` + `verbo`, la voz con ese verbo conjugado), `foto` (`foto`,
`titular` ≤ 8 palabras, `fecha`, `lugar`) o `cita` (`cita`: el id de una cita textual del digesto; la voz la lee tal
cual). Encadena con «pero» y «por eso» (`enlace`), no enumeres. **Sin `promesa`, sin `narracion`, sin anuncio.**
`contexto_superior` (≤ 40): el tema y la fecha. `caption`: tiktok, instagram, facebook y shorts (título + `#Shorts`),
con #Guatemala y la palabra clave del hecho.

## Modos de la directiva

- **MODO GUION**: escribe `<TRABAJO>/guion.json` desde la plantilla del digesto e itera con `python3
  scripts/express_historia.py guion <TRABAJO> --check` hasta 0 fallas. La escena 1 es el gancho que mejor cumple
  R1–R15 (será `g1`). No escribas `ganchos.json` ni `cierres.json`. Si lo verificado no alcanza para 42 s sin rellenar,
  devuelve `alcanza: false` y di qué falta.
- **MODO GANCHOS** (en paralelo; no toques `guion.json`): `<TRABAJO>/ganchos.json` con 5 candidatos de **familias
  distintas** sobre **el mismo cuadro 0** (misma foto): `g1` = la escena 1 tal cual; los otros cambian `familia`,
  `pantalla`, `linea`, `verbo` y `texto` (± 10 caracteres entre ellos), todos con `hechos` (el central) y `por_que`.
  **Abren distinto** (R16, `referencias/ganchos.md` §2b): entre los 5, ≥ 4 aperturas y una «En Guatemala, …»; la
  pregunta abierta es opcional y, si va, lleva `respuesta {dato, texto}` (R18).
  Gate: `python3 scripts/express_historia.py ganchos <TRABAJO> --check`.
- **MODO CIERRES** (en paralelo; no toques `guion.json`): `<TRABAJO>/cierres.json` con 5 cierres (`c1` = el del guion
  tal cual; `quien` y `mecanismo` distintos). Gate: `python3 scripts/express_historia.py cierres <TRABAJO> --opciones`
  (prueba cada uno puesto en el guion): reescribe los ✗.
- **MODO CORRECCIÓN**: aplica solo las faltas del crítico, cada una con `python3 scripts/express_historia.py aplicar
  <TRABAJO> --cambios '<su JSON>'` (restaura si el gate lo rechaza); si tocas la escena 1 o el cierre, pon al día `g1`
  o `c1`.
- **MODO ANTES DE LA VOZ**: pon el gancho (`ganchos <TRABAJO> --usar <id>`) y el cierre (`cierres <TRABAJO> --usar <id>`
  o `--propio "<texto>" --forma … --mecanismo … --quien … --verbo …`) que eligió el usuario, rehaz los captions desde
  ese cierre (con su «Datos a las HH:MM») y deja `guion --check` en 0. Nada más cambia.

Devuelve lo que pida la directiva; `fallas[]` son las líneas FALLA que queden, copiadas.
