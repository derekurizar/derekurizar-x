# Modo plano: escribir el plano entero

Escribes `<TRABAJO>/plano.json`: qué pieza entra con cada oración. El borrador que trae tu digesto ya traduce lo que
el guion pedía; tú lo mejoras. La forma de cada pieza está en `piezas.md`: léelo ahora.

## Las dos unidades

- **Mesa**: un tema. En vertical es chica: una escena, a lo más dos, con ≤ 6 piezas y su `titulo`, que es el golpe
  de arriba (≤ 6 palabras, mejor ≤ 21 caracteres para que quepa en un renglón). Al cambiar de mesa, todo se barre.
- **Golpe**: una pieza que entra cuando la voz dice su `dice` (1–4 palabras literales de la voz de esa escena, en
  orden: las que nombran la pieza).

En el cuadro caben 2–3 piezas a la vez. Cuando la que entra no cabe, las de al frente pasan de un corte a su versión
compacta, arriba (el repliegue). Lo calcula el motor; si quieres que el corte caiga antes de la pieza que más
importa, ponle `"limpia": true` a esa pieza. Las piezas no llevan `x`, `y` ni `w` (`w` solo para achicar una foto que
acompaña a otra pieza).

```json
{"version": 1, "portada": {}, "mesas": [
 {"escenas": ["e1"], "titulo": "Del café a Barbados", "golpes": [
  {"tipo": "foto", "foto": "caf-f01", "pie": "Edificio central de Bancafé, zona 9"},
  {"tipo": "termino", "texto": "Bancafé"},
  {"tipo": "lugar", "dice": "banco en Barbados", "mapa": "mundo", "ruta": true, "puntos": [{"nombre": "Guatemala"}, {"nombre": "Barbados"}]}]},
 {"escenas": ["e4"], "titulo": "El heredero se va", "golpes": [
  {"tipo": "persona", "dice": "Manuel Eduardo González Castillo", "persona": "Manuel Eduardo González Castillo", "kicker": "Heredero de Bancafé"},
  {"tipo": "recorte", "dice": "dejó la presidencia", "medio": "La Hora", "fecha": "4 de octubre de 2017",
   "url": "https://lahora.gt/?p=157778", "titular": "La SIB: El perro guardián que no ladró"},
  {"tipo": "cifra", "dice": "dos años", "valor": "2 años", "rotulo": "tardó el relevo"}]}]}
```

## El cuadro 0

Es lo que se ve antes de que suene nada, y la miniatura del video.

- Los primeros golpes de la primera mesa van **sin `dice`**: son al menos dos y nombran al sujeto. La foto del
  protagonista (o un recorte con su titular, si no hay foto que se pueda usar) y su nombre en una nota (`termino`).
- Si el gancho trae su foto, el motor abre con ella a sangre y en duotono (la portada) y, cuando va a caer la
  primera pieza con `dice`, la foto se encoge hasta su sitio en la mesa. Pon esa foto como primer golpe y haz que la
  primera pieza con `dice` caiga al menos 1.2 s después y quepa junto a la foto: si la repliega enseguida, el
  aterrizaje se ve y salta.
- `"portada": {"sello": "EXPEDIENTE", "sello_sub": "MAYO · 2009"}` le pone un sello (dice qué es, nunca una
  acusación); `{}` va sin sello; `false` la deja lisa. En una serie, el número de la parte lo pone el motor.

## Lo que pone el motor, no tú

- **Los tableros.** Las escenas `explica`, `tarjeta`, `cuenta`, `vias`, `deptos`, `lupa`, `cortina`, `mapa`,
  `ranking`, `tiempo`, `escala` y `hemiciclo` ya tienen su animación aprobada: van solas en su mesa
  (`{"escenas": ["eN"], "golpes": []}`). Solo si la voz sigue ≥ 1 s después del último paso puedes ponerle golpes; el
  primero retira la animación de un corte. Una `tarjeta` que queda chica puede ir como piezas: `"tablero": false` y
  una `barra` con sus valores.
- **El cierre**, el temario de la parte 1 de una serie y el sello «PARTE N DE M»: no van en el plano.
- **El rótulo de acto** lo pone el motor, y lo controlas por mesa: `"rotulo": false` lo apaga y `"acto_dice":
  "<palabras de la voz>"` lo hace entrar cuando la voz las dice. Úsalos cuando su título nombra algo que la voz cuenta
  después o repite el golpe de arriba. El número de acto no se escribe nunca.
- **El sonido y la entrada de cada pieza**: cada tipo entra a su manera y el motor no repite la entrada anterior.

## Escribir para que se alcance a leer

- **Una pieza por oración.** Dos fichas para la misma frase se quitan tiempo una a otra.
- **No repitas en la ficha lo que la voz explica.** Si la voz dice «la Junta Monetaria, la autoridad de los bancos»,
  la ficha lleva el nombre y, como mucho, ese mismo rol: son palabras que se oyen y no cuentan como lectura.
- **Un recorte corto**: el titular o un extracto de ≤ 14 palabras; lo subrayado con `resalta` y `resalta_dice` tampoco
  cuenta. Prefiere la nota fechada cuando pasó lo que la voz cuenta: una nota de años después se lee como
  contradicción.
- **El pie de foto, 2–5 palabras.**
- Si una pieza importante pide más tiempo, quita la que la desplaza o ponla en mesa aparte; no acortes la que importa.
- **Que ninguna mesa sea «hojas que caen».** En cada mesa de piezas usa al menos una de las opciones de «La mesa con
  oficio» de tu digesto (una foto que se revela, un sello, una lupa, un contador): `piezas.md` dice cuándo va cada una.

<ejemplo>
Mal: la voz dice «En mayo, la Corte suspendió el cobro» y entran una `fecha`, una `institucion` y un `recorte` con
su titular entero: tres piezas en cuatro segundos, ninguna se lee.
Bien: entra el `recorte` de ese día con «suspendió» subrayado cuando la voz lo dice; la fecha ya viene en el recorte.
</ejemplo>

## Lo que el gate no ve y tú sí

- **Personas en un proceso judicial.** Una foto de una audiencia, de capturados o un retrato va solo donde la voz
  nombra a quien sale en ella. A alguien que la voz menciona por su cargo, ponle la pieza `persona` con su cargo y su
  situación si un hecho la trae («Absuelta»).
- **Una acusación se ve como acusación**: un sello («SEGÚN LA FISCALÍA») o la etiqueta de la `red`, no solo la voz.
- **Una animación genérica que nombra a alguien.** Si en un tablero la voz nombra a una persona o a una empresa, pon
  su ficha tras el último paso o parte la mesa; si no se puede sin romper la animación, dilo en `nota`.
- **Un documento con frase corta** se dibuja en grande con la miniatura de la página al lado; `"vista": "pagina"` si
  lo que importa es ver la página entera.
- **A lo sumo dos rótulos de texto seguidos.**

## Recursos nuevos

Primero lo que ya hay: las fotos de tu digesto y las notas de cada hecho. Si falta algo: `python3 scripts/historia.py
foto <TRABAJO> --id pl-fNN …` (una foto o un retrato con su crédito), `historia.py leer "<url>" --buscar "frase"`
(una nota y su frase literal) e `historia.py pagina <TRABAJO> --id pl-pNN --url "<PDF>" --frase "…" --fuente "…"` (la
página de un documento). El prefijo de tus recursos es `pl`.

## Por flujo

- **/historia y /serie**: fotos, notas, documentos y personas; la `red` como jerarquía.
- **/explica**: la pizarra, la animación, `adivina`, `escala` y las tarjetas son tableros. Los números de ejemplo son
  solo los que calculó el script (`ej-cNN`); el chip «Ejemplo» lo pone la mesa. El dato real de Guatemala del acto 3
  va con su fuente.
- **/sabias**: 20–30 s; el cuadro 0 ya trae «¿Sabías que…?» y el visual del dato. Una mesa por escena.
- **/video y /departamento**: casi todo son tarjetas del hilo (tableros); entre ellas, una `cifra` o una nota por
  golpe. En /departamento, el mapa de los 22 con el departamento y su puesto.
- **/congreso**: el `hemiciclo` es tablero y lleva los votos oficiales (no lo cambies a mano); el gancho abre con la
  foto del pleno y la `barra` de votos. Cada diputado que nombres, con el voto que dio; nunca un calificativo.

## Lo que la mesa no sabe dibujar

Si una oración pide algo que ninguna pieza, opción ni módulo cuenta (un objeto que la voz nombra, una gráfica de forma
propia, un mecanismo), deja en tu retorno un brief `{"motor": "mesa", "tipo_sugerido", "clase":
"objeto|animacion|cifra|grafica|miniatura|otro", "que_se_ve", "datos", "frase"}` (≤ 2 por video). El Workflow lo manda
al constructor y te devuelve el módulo. Mientras, deja en esa oración la mejor pieza que sí existe, con el gate en 0.
