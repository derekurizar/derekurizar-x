# Modo escribir: el guion nuevo

Escribes `<TRABAJO>/guion.json` en este orden: el gancho ya elegido, la narración de corrido, su reparto en escenas,
el cierre y los captions. Los límites vienen en tu digesto; aquí está el oficio que ningún gate mide.

## 1. El gancho ya está decidido

`python3 scripts/historia.py ganchos <TRABAJO> --usar` pasa el gancho elegido a la escena 1. No lo cambias: el
usuario lo eligió y el gate lo comprueba.

- Lo que el gancho calla son las **revelaciones** del digesto (la respuesta, de qué está hecho, cómo terminó): eso es
  lo que el video revela después, así que no lo adelantes en la escena 2.
- Si el gancho no dijo «Guatemala», la primera oración de la escena 2 lo dice.
- Si el gancho abre una pregunta («¿Por qué…?»), `--usar` deja en `guion.gancho.respuesta` el dato y el texto de la
  respuesta. Pon `pista_en: 2` y `pago_en: <escena>`: la escena 2 da la primera pista y la respuesta entera se dice en
  el último tercio, con las palabras de `respuesta.texto`. Con una pregunta ya abierta, la promesa lleva otra forma.

## 2. La narración de corrido

Escribe la historia por acto, como la contaría una sola persona, en `guion.narracion` (tres entradas `{acto,
texto}`). El acto 1 empieza con la voz del gancho tal cual y el acto 3 termina con el texto del cierre. Léela en voz
alta antes de pensar en escenas.

- **Cada oración sale de la anterior** con un porque, un pero o un entonces. «Y luego» solo suma hechos; la causa es
  lo que hace que alguien quiera oír la siguiente.
- **Los saltos de tiempo se dicen**: «dos años después», «esa misma semana», «mientras tanto».
- **Cada persona u organización se presenta la primera vez** con una aposición corta: «Mario Baldetti, hermano de la
  vicepresidenta». Usa el nombre completo si dos personas comparten alias.
- **Nombra con las palabras que se van a ver**: la persona por su nombre, la institución por el suyo, el documento
  por lo que es («el informe de la SIB»), la fecha con su año. La pieza entra en pantalla con esas palabras. Si al
  releer una oración la respuesta a «¿qué archivo entraría aquí?» es «ninguno», dale un nombre propio, una fecha o un
  lugar que la cronología sostenga, o fúndela con la vecina.
- **La voz no describe lo que ya se ve**: la imagen añade una capa.
- **Los tres actos**: el planteamiento presenta el mundo y al protagonista y termina en el detonante; el nudo sube
  la apuesta y trae el giro; el desenlace trae el clímax y lo que quedó. La espina viene del encuadre: cuelga la
  historia de ella y cierra cada acto en lo que hace querer el siguiente.

<ejemplo>
Mal: «Ese secretario era Monzón. Pero ese día estaba en Corea.» El «pero» llega antes de que el oyente sepa qué
contradice.
Bien: «Arrestaron a más de veinte. Entre los detenidos faltaba uno: el secretario, Juan Carlos Monzón.» Primero el
hueco, después quién.
</ejemplo>

**Lo que suena mal al oído.** Una letra suelta se dice por su nombre («la te de Tecún»). Una sigla con «&» va la
primera vez por su nombre completo. «Tuit» se oye «tweet»: «publicación» se entiende igual. Un nombre con dígitos
(«Soy502») no va en la voz: di el medio por su nombre o atribúyelo en pantalla.

Mídela con `python3 scripts/historia.py narracion <TRABAJO> --check` hasta 0 fallas antes de repartirla.

## 3. Lo que sostiene la atención

- **La promesa** es una oración propia de la escena 2 que abre una pregunta concreta de la historia. No anuncia el
  video («al final», «vas a ver», «quédate»): quien oye que le prometen algo para después reconoce el truco y se va.
  Su forma sale del catálogo de `referencias/promesas.md` (léelo: trae las formas, sus ejemplos y las que ya se
  usaron). Una `pregunta` dramática («¿Cómo pasa una panadería de 25 sucursales a ninguna?»), un `presagio`
  («Décadas después, la marca llegaría a Estados Unidos, donde ya la esperaban»), una `apuesta`, un `reloj`, una
  `contradiccion` o un `secreto`. El presagio adelanta que algo pasa, no qué se revela.
- `promesa.pregunta` es esa pregunta para la pantalla (≤ 9 palabras, con el sujeto del gancho); se muestra cuando
  se paga. Que el espectador pueda intentar contestarla y que la respuesta sorprenda.
- **La bisagra** es el segundo enganche, justo antes del giro: la última oración de la escena anterior o la primera
  de la escena del giro, con otra forma que la promesa. «Nadie en la familia imaginaba quién tocaría la puerta», y
  la escena del giro abre con la inspección.
- **La tensión sube por peldaños.** Cada tercio abre o paga algo. Cuando pagas un hilo en el nudo, deja otro
  abierto; pagarlos todos en la misma escena vacía el último tercio.
- **Los hilos** del encuadre se pagan en una escena o quedan fuera con su motivo. El que queda fuera no se menciona.
- **Una persona antes que el número.** Si la cronología trae a una persona afectada, verificada y con nombre,
  cuéntala en su escena antes de dar la cifra de afectados, no en la misma.
- **El hilo conductor.** Lee todo como quien lo oye por primera vez: cada «ese», «así» o «ellos» apunta a algo que
  ya se oyó. Si cambias una escena, relee el hilo entero.

## 4. La verdad al escribir

- Los números van en **dígitos** (`US$1.15`, `Q2.50`): el script los pasa a palabras para la voz.
- **Se atribuye en voz lo que no está corroborado o es de parte**: un hecho `en_disputa`, un alegato, una estimación
  no oficial, una opinión y toda cita. El digesto marca cada hecho con su estado y ` · ALEGATO`, ` · ESTIMACIÓN` u
  ` · OPINIÓN`.
- **Un hecho `una_fuente` se narra llano**, con la fuente en pantalla (`fuente: "Prensa Libre"`). Es una fuente
  seria sobre un acto público; repetir «según la prensa» en cada escena cansa y no le añade verdad.
- **Varía la forma de atribuir**: la aposición («AMSA, la autoridad del lago, calculó…»), el verbo de la fuente como
  acción («el tribunal calificó…»), o nombrarla la primera vez y después solo el chip.
- **Presunción de inocencia**: sin sentencia firme, alguien es señalado o acusado.
- **Insinuar es afirmar.** «Suena a», «recuerda a» o «quizá por» sobre algo descartado cuentan como decirlo. Si el
  origen de algo no está verificado, la voz no propone un candidato.
- **Una foto de un proceso** (alguien detenido, esposado o en audiencia) va solo en la escena que nombra a esa
  persona y cuenta ese proceso: en cualquier otra insinúa culpa por imagen.

## 5. Repartir en escenas

Cada escena toma un tramo de la narración sin cambiar una palabra y decide qué se ve mientras se oye. La forma y los
topes de cada tipo vienen en tu digesto; cuándo conviene cada uno, en `escenas.md`: léelo ahora.

- **Corta por contenido, no por reloj.** Una escena nueva cuando la voz pasa a otra persona, otro lugar, otro
  documento u otra fecha. Mientras la voz siga en lo mismo, la imagen se queda; partirla para «que se mueva»
  confunde. La cámara no se mueve: el ritmo lo da la pieza que entra con cada oración.
- **Secuencias**: 2–5 escenas seguidas del mismo acto, para que su voz se grabe de corrido.
- **El rótulo de acto** (`rotulo {anio, titulo, lugar?}`) va en la primera escena de los actos 2 y 3. Su título no
  adelanta lo que la voz dice varios segundos después. Un año anterior al del rótulo es un flashback: muévelo al
  acto que le toca o dilo como recuerdo.
- **Una cifra que la voz dice se ve entrar**: en una foto, con su `cifra`; si no cabe, en un `golpe`. Y lo que
  escribes en pantalla lo dice la voz de esa escena.

## 6. El cierre y los captions

Lee `referencias/cierres.md`: las formas, sus ejemplos y por qué un cierre que anuncia el final pierde a la gente.

- **Lo normal es `legado`**: lo que la gente hace hoy con lo que la historia dejó. «Hoy, sus hijos y sus nietos
  siguen tomando Incaparina.» Lleva `consecuencia {quien, verbo}`: quién (gente: nietos, clientes, trabajadores) y
  qué hace, en presente, tal cual en la frase.
- **`consecuencia`** con su `mecanismo` cuando la historia termina mal: lo que le hizo a una persona o a un grupo
  concreto, dicho llano.
- **Un cierre donde nadie hace nada es neutro** («la empresa creció», un resumen, un dato) y el crítico lo
  bloquea. La emoción la pone el hecho, no los adjetivos.
- `final` es la última oración del texto, y cada línea del `resumen` es un recorte literal de la voz que la precede.
- **Captions** `{tiktok, instagram, facebook, shorts}`: `palabra_clave` (lo que la gente busca, casi siempre el
  protagonista) abre la primera línea de cada uno; `facebook` lleva «Fuentes en el primer comentario»; los hashtags
  cierran el caption.
