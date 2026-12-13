# El estándar de lo 3D: explicar, animar, detallar

Decisión del usuario (2026-12-12): los videos 3D se planean con un estándar alto y no solo rápido. Lo que le molestaba:
**objetos simples, animación rígida y que no se ve qué se está explicando**. Esta guía dice qué exige el estándar, de
dónde sale y con qué se cumple. Vale para `/video-3d`, sus sagas y la maqueta dentro de la mesa. El detalle de cada
módulo está en su ficha (`maqueta3d.py catalogo`) y el del motor en `referencias/diseno/maqueta3d.md`.

## Lo que exige

| Principio | Qué exige aquí | Con qué |
|---|---|---|
| Señalización (Mayer: 26 de 28 pruebas la respaldan) | Lo que la voz nombra queda señalado en el 3D | anotación `foco` |
| En una animación la señal compite con el movimiento (de Koning y otros, 2009; Boucheix y Lowe, 2012) | La señal es dinámica y apaga lo demás: un brillo quieto no basta | `foco` (apaga, late al entrar, se desliza) |
| Coherencia (18 de 19) y puesta en escena | Un foco a la vez; nunca todo animándose junto | `foco` con `desde`; `escalonar` del kit animar |
| Contigüidad espacial y temporal | El rótulo va pegado a su parte, quieto respecto a ella, y entra con la palabra | anotación `partes` (cada parte con su `t`) |
| La técnica se elige por la pregunta del espectador | ¿Qué hay dentro? corte. ¿Cómo encajan? despiece. ¿Cuánto mide? cota. ¿Qué empuja a qué? flecha | `cota`, `flecha`; el corte y el despiece los trae cada pieza (abajo) |
| Doce principios de la animación (Lasseter, 1987) | Nada lineal: anticipación, sobrepaso y asentamiento, peso, acción secundaria | kit `animar` |
| Prueba de silueta | Cada cosa se reconoce por su contorno a tamaño de teléfono | la vara del constructor |
| El proceso de Kurzgesagt | La metáfora visual de cada escena se decide antes de construir | la dirección visual por frase |

## El kit de explicar (anotaciones de la capa 2D atadas al 3D)

Van sobre el mundo y siguen a su ancla (un lugar, `<pieza>.<lugar>` de los que publica una pieza, un actor o un vehículo
de un flujo). Sirven en three.js y en Blender, y no tocan ningún módulo: señalan cualquier pieza del catálogo que
publique sus partes como lugares (135 tipos ya lo hacen, con su altura en `lev`).

- **`foco`**: todo se apaga hacia el fondo del estilo y la parte queda viva en un círculo, con un aro que late al entrar.
  Con `desde`, se desliza de la parte anterior a esta sin volver a encender el mundo (el anterior lleva `sale_s: 0`).
  Va pegado al mundo y bajo la capa de texto: nunca apaga un rótulo. Dos focos vivos abren dos huecos en el mismo velo.
- **`partes`**: hasta 5 nombres (≤ 3 palabras), cada uno FIJO a su parte como una marca (`hacia`: arriba, en diagonal o a
  un lado, siempre el mismo) y unido a ella por su línea guía. Entran uno a uno (`t` de cada parte, o cada `cada_s`) y, al
  entrar el siguiente, los anteriores bajan de a poco. Una parte que sale del cuadro deja de rotularse. Nada se decide en
  cada cuadro: un rótulo que cambia de lado con la cámara rebota (usuario, 2026-12-12).
- **`flecha`**: de un ancla a otra, curva, se dibuja mientras la voz lo dice; rótulo corto opcional.
- **`cota`**: la medida entre dos anclas o `alto_m` hacia arriba, con sus topes y su rótulo (el número lleva respaldo).
- **`lupa`**: un recuadro redondo amplía una parte chica sin mover la cámara (copia el cuadro ya dibujado), unido a ella
  y fijo de su lado (`hacia`). Con un foco vivo, lo de dentro de la lupa sale sin apagar.

Prueba: `scripts/pruebas/maqueta_explicar.py`. Ejemplo visto sobre la planta de Chixoy: el foco pasa de la bocatoma a la
chimenea y a la casa de máquinas mientras entran sus cuatro rótulos.

**Corte, despiece y rayos X no son genéricos.** Unos 135 módulos traen su propio sombreado, así que un plano de corte
del núcleo no los alcanzaría. Los trae cada pieza de mecanismo como **fases** que mueve el evento genérico `fase`
(`abrir`, `despiece`, `rayosx`), y publica sus partes como lugares para que el kit las señale.

## El kit animar (`video/maqueta/kits/animar.js`, `MAQ.ANIMAR`)

Una ficha lo pide con `"kits": ["animar"]`. Funciones puras de su avance, sin colores ni three:

- **Curvas**: `suave`, `entra`, `sale`, `entraSale`, `sobrepaso`, `resorte`, `rebote`, `anticipa`.
- **`entrar(tr, {dur, peso, modo, alto})`** → `{escala, dy, sx, sy, op, golpe}`: lo ligero se pasa y se asienta, lo pesado
  llega sin pasarse; `caer` baja, golpea (`golpe` para el polvo, la sacudida, el sonido), rebota y se aplasta conservando
  el volumen; `brotar` sale de abajo; `posar` asienta algo que ya tiene su tamaño. **`salir`** se prepara y se va.
- **`escalonar(i, n, …)`**: el retraso de cada elemento, para que nunca entren todos a la vez.
- **`seguir`** (lo secundario llega tarde), **`latir`** (lo vivo que está quieto), **`arco`**, **`aplastar`**, **`temblor`**.

Dos eventos lo estrenan: **`entrar`** (un actor o un flujo entra con su peso) y **`sacudir`** (la cámara tiembla un
instante y se apaga). Con `oficio` 4 (los TRABAJOS preparados desde el 2026-12-12), `aparecer` y `desaparecer` también
entran y salen con el kit (`aparecer` trae `peso`); con un oficio menor dan la curva de siempre, número por número.
Prueba: `scripts/pruebas/maqueta_animar.py`.

**Las partículas** (`video/maqueta/kits/particulas.js`, `MAQ.PARTICULAS.nube`): polvo, humo, chispas y salpicaduras en
un solo sitio, puras de su avance. El evento **`rafaga`** las suelta desde un lugar: es la acción secundaria de un
impacto (va con el evento que lo causa y, si es fuerte, con `sacudir`). `crecer` (la pila de basura) conserva su
propia caída con rebote y polvo: ya tenía peso y no se tocó.

## El detalle no es lo que cuesta

Medido el 2026-12-12 (`maqueta3d.py medir`): dibujar un cuadro tarda 1–10 ms en los mundos entregados, incluso con 7.6
millones de triángulos y 31,725 instancias; el render gasta ≈ 55–70 ms por cuadro en capturar. No hay tope de triángulos.
`maqueta_modulo.py check` deja el peso de verdad en `peso` y avisa solo si el dibujo pasa de 25 ms por cuadro.

## Mirar el movimiento

Un cuadro suelto no dice cómo se mueve algo: en el piloto, unos rótulos que cambiaban de lado con la cámara se veían
bien en la hoja y rebotaban en el video. `python3 scripts/video3d.py revisar <TRABAJO>` saca del mp4 ya montado una tira
de cuadros seguidos (4 por segundo, 3 s) alrededor de cada señal (anotación, marca, evento, cambio de mundo) en
`revision/`. Se leen todas antes de entregar: ¿algo salta de sitio, parpadea, entra de golpe o todo a la vez, o un
rótulo se separa de su parte? No es un gate: es una mirada (`scripts/video3d_tiras.py`), y es el último paso de `producir`.

**El gate C3D25** (`guion --check`, sobre la maqueta construida): en un mundo de cerca, la parte de una pieza que la voz
nombra tiene su señal (un foco, su rótulo, una flecha, una cota, una marca, un evento o la cámara que la mira).

**La fase «Enriquecer»** del workflow: cuando el crítico aprueba pero un mundo de cerca no llega a 5 en detalle o en vida
y dice qué le falta, el director lo sube con el catálogo y, si hace falta, el constructor lo construye. Guarda antes una
copia del guion y la restaura si el gate no queda en 0 (`args.sin_enriquecer` la salta).

El director y el crítico ya traen el estándar en sus guías (señalar lo que la voz nombra, la técnica por pregunta, el
movimiento con peso), el constructor recibe hasta 5 encargos por mundo y 16 por video, y cada parte de `partes` se ancla
a la palabra que la nombra con su `dice`.

**Los videos de referencia** (`referencias/diseno/patron3d/`): `python3 scripts/video3d_tiras.py --patron videos3d/<entrega>
--por "<por qué>"` guarda seis tiras de un video que el usuario elige como vara y lo anota en `patron.json`; el crítico
mira una antes de puntuar el detalle y la vida de un mundo.

## Pendiente

- «Nada entra de golpe» no tiene gate sobre datos (una pieza sin evento de entrada está ahí desde el principio: no se
  distingue de una que salta): lo juzgan el crítico (3C11) y las tiras de movimiento.
- Un crítico (agente) sobre el video final: hoy las tiras las mira quien orquesta, con las preguntas de arriba.

## Fuentes

- Mayer, principios de instrucción multimedia: https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-research-based-principles-for-designing-multimedia-instruction-mayer.pdf
- de Koning y otros, señalización en animaciones: https://link.springer.com/article/10.1007/s10648-009-9098-7
- Boucheix y Lowe (2012): https://tecfa.unige.ch/tecfa/teaching/methodo/boucheix-lowe2012.pdf
- Lasseter, principios de animación en 3D: https://www.ics.uci.edu/~fowlkes/class/ics162/exercises/lasseter.pdf
- Heer y Robertson, transiciones animadas: https://idl.uw.edu/papers/animated-transitions
- Prueba de silueta (Autodesk University): https://www.autodesk.com/autodesk-university/article/How-Make-Appealing-Animations-Visualization-Architecture-and-Design-2017
- Proceso de Kurzgesagt: https://kurzgesagt.org/youtube/
