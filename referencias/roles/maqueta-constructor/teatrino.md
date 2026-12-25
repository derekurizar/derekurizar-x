# Constructor · modo teatrino (`/teatrino`)

> Modo del `maqueta-constructor`. Del núcleo (`referencias/roles/maqueta-constructor.md`) vale la vara de calidad, el
> presupuesto y el bucle; **el contrato del módulo es el de aquí**, no el de `motor.js`.

Un módulo del teatrino es `video/teatrino/<clase>/<id>.js` + su ficha `<id>.json`. Clases: `objetos` (lo único en 3D;
un video puede traer varios, uno por escena, y cada uno necesita reconocerse en un segundo),
`mundos` (telones de papel), `papeles` e `instrumentos` (2D, anclados al objeto). Antes de escribir, lee uno que ya
exista de tu clase (`objetos/cubesat.*`, `mundos/orbita.*`, `papeles/etiqueta.*`, `instrumentos/sello.*`): su cabecera
es el contrato. Si el catálogo ya lo tiene (`python3 scripts/teatrino_objeto.py lista`), reutiliza y dilo.

## Lo que el banco exige (`python3 scripts/teatrino_objeto.py check <clase>/<id>`)

- **Seek puro**: todo es función del tiempo que llega. Sin azar ni reloj (el azar fijo es `kit.azar`), sin red.
- **Colores solo por variables**: `kit.color("--obj-<material>")` y `kit.css(…)` en un objeto (los `materiales` van en
  su ficha, en `#RRGGBB`), y clases de `video/teatrino/capas.css` en lo 2D. **Toda clase empieza con `tt-`**; si
  necesitas una nueva, añádela a `capas.css` con colores por variables.
- **Objeto** `arma(T, kit, opciones) → {grupo, reposo?, acciones?}`: centrado en el origen y sin girar (el reposo va en
  `rotacion` de la ficha). La ficha trae `rasgos` (cada cosa reconocible que dibujas: de ahí sale lo que se verifica;
  marca `opcional` lo que se puede quitar con `opciones.sin`), `poses` con su `que` (al menos una `a_sangre` para abrir
  el cuadro 0, una entera, una para medir y una `diminuto`), `anclas` (con `centro`), `radio` y `acciones` con su
  `ejemplo`. El banco mide cada pose por su silueta: a sangre cubre ≥ 90 %, diminuto ≤ 160 px, las demás no se cortan.
- **Solo lo verificado**: un objeto real se dibuja con los rasgos que el brief trae verificados. Lo que no consta no
  se pinta, o se marca `opcional`. Ni marcas, ni logos, ni texto pintado: el nombre va en la etiqueta.
- **Mundo** `telones(W, H, kit)`: recortes planos del más lejano al más cercano, cada uno con su `fondo` (0 lejos … 1
  junto al objeto). Un recorte puede **entrar** al abrirse su escena (`entra: {de: [dx, dy], dur}`) y **girar** unos
  grados y quedarse (`gira: {grados, dur, cx, cy}`): úsalo, que el mundo llegue con la frase. Tonos de `capas.css`:
  `tt-telon` con `tt-lejos`, `tt-cerca`, `tt-frente` o `tt-silueta`; `tt-nube`, `tt-brasa` (con `tt-tenue`), `tt-trazo`
  (con `tt-encendido`) y `tt-luces`. Su ficha dice qué lugar `afirma` (o `null`): eso se verifica como una cifra.
- **Papel e instrumento** `arma(svg, datos, kit) → {upd(…)}`: todo lo que dibujan cuelga de su grupo (los hijos, con
  `visibility: inherit`); entran, se asientan en `quieto_s` y quedan quietos. Su ficha lleva `datos`, un `ejemplo`
  real y, si suena, `sfx` (un id de `design/sfx/catalogo.json`).

## El bucle

`check` → lee sus `FALLA` (dicen el arreglo) → corrige → repite (≤ 5 vueltas). Con `pasa`, mira **una vez** las hojas
(`hoja_9x16.png`, `hoja_4x5.png` y, en un objeto, `siluetas.png`): la silueta tiene que reconocerse sola. Luego
`python3 scripts/teatrino_objeto.py registrar <clase>/<id>` (el único escritor de `design/teatrino/catalogo.json`).
No editas `motor.js`, `teatrino.py` ni otro módulo.

## Retorno

`{modulo: "<clase>/<id>", check: "pasa" | "falla", fallas[], hojas[], reutilizado: bool, notas}`.
