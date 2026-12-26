# Videos comprados · videos 3D por encargo

Videos 3D que un cliente compra. **No son para las redes de @DerekUrizar**: el video es del cliente, no lleva el handle,
«Sígueme en» ni anuncios. El emisor es la persona **Derek André Menéndez Urizar** (sin nombre de empresa), en el Régimen de
Pequeño Contribuyente: los precios **no incluyen el 5 %**, que se suma al facturar.

Todo pasa por `scripts/comprados.py`; los precios, las rondas, los plazos, los pagos y los términos están **solo** en
`tarifas.json` (cámbialos ahí, nunca en la plantilla).

## Las fases

| # | Fase | Sale | Rondas | Plazo (días hábiles) | Cobro |
|---|---|---|---|---|---|
| 0 | Descubrimiento | llamada de 20–30 min y `brief.md` | — | — | — |
| 1 | Propuesta y cotización | `01-propuesta/cotizacion-con-empresa-vN.pdf` (vale 15 días) | 1 ajuste | 2 | **50 %** del total, al aceptar |
| 2 | Información del cliente | `documentacion/` leída y `solicitud.md` completa | — | **aquí arranca el reloj** | — |
| 3 | Guion | guion para aprobar | 3 | 3 | — |
| 4 | Storyboard | cuadros clave, estilo 3D y voz de muestra | 2 | 3 | **30 %** de ese video, al aprobarlo |
| 5 | Video | completo con marca de agua; los ajustes antes de la entrega no tienen costo | 2 | 3 (cualquier duración) | — |
| 6 | Entrega final | MP4 sin marca de agua y `.srt` | — | 1 | **20 %** de ese video, contra entrega |
| 7 | Garantía | errores técnicos de la producción | — | 7 días naturales | — |

Un proyecto tiene **uno o varios videos**: las fases 0–2 son del proyecto; de la 3 a la 7, cada video avanza por su cuenta, con
sus rondas y su plazo. Van escalonados: al aprobar el guion de uno empieza el guion del siguiente. Cada video paga su tramo y
se suman (el descuento por paquete lo pones a mano con `--descuento`).

Cada aprobación es **por escrito** (correo o WhatsApp) y cierra la fase: el guion aprobado no cambia en el storyboard ni
el storyboard en el video. Una ronda es **una lista consolidada** de cambios, no mensajes sueltos.

## Tarifas (2026-12-13)

| Duración | Precio | Por minuto |
|---|---|---|
| hasta 1 min | Q1,200 | Q1,200 |
| hasta 2 min | Q1,900 | Q950 |
| hasta 3 min | Q2,500 | Q833 |
| hasta 5 min | Q3,500 | Q700 |
| hasta 8 min | Q4,800 | Q600 |
| hasta 10 min | Q5,500 | Q550 |
| minuto adicional (después de 10) | Q500 | |

El piso (lo mínimo para no perder): Q600 por proyecto (4 h de llamada, cotización, mensajes y aprobaciones a Q150 la hora)
más ≈ Q295 por minuto (1.2 h de revisión, voz y ≈ Q100 de cuota de Claude). Lo de Claude no baja con más minutos: el
descuento por volumen sale de la parte fija. Un video de más de 6 min se come varios días de la cuota de la suscripción.

Extras: formato adicional Q300 · subtítulos en otro idioma Q300 · ronda extra de guion o storyboard Q300 · de video Q500
(también después de la entrega) · urgencia +30 % (plazos a la mitad). El 5 % del Régimen de
Pequeño Contribuyente **no es IVA**: es el impuesto del régimen, y la cotización lo muestra aparte.

## Los dos documentos

Ambos son un documento técnico tipo propuesta (portada, índice, metodología con diagrama de
fases, una ficha por fase —objetivo, por qué importa, actividades, lo que aporta el cliente, criterio de aceptación—,
compromisos con el cliente, formatos de entrega con un ejemplo de cada uno, cronograma con diagrama de Gantt, inversión,
gestión de cambios, términos por grupo, preguntas frecuentes e información del productor). Los textos salen de
`tarifas.json` (`fases[*]`, `fuera_alcance`, `supuestos`, `a_favor`, `formatos`, `terminos[*].grupo`, `preguntas`) y el
perfil del productor de `emisor.json → perfil`.


- **Propuesta de servicios** (`python3 scripts/comprados.py general`): sin cliente, para mostrar a quien pregunta:
  tarifas, forma de pago, «con qué cuenta usted», qué incluye, cómo empezar, proceso, extras y términos →
  `videos-comprados/propuesta-de-servicios/propuesta-de-servicios.pdf`. No es una cotización: lo es cuando lleva el
  nombre del cliente, su video y el monto exacto.
- **Cotización con empresa** (`comprados.py cotizar <proyecto>`): dirigida a un cliente, con su video y el monto exacto →
  `01-propuesta/cotizacion-con-empresa-vN.pdf`.

Las reglas (revisadas con el usuario el 2026-12-13) viven en `tarifas.json` (`a_favor` y `terminos`): tono que da
tranquilidad; solo se cobra lo pedido después de la entrega final; portafolio con confidencialidad = solo después de que
el cliente publique.

## Cómo se usa

```bash
cp videos-comprados/emisor.ejemplo.json videos-comprados/emisor.json   # una vez: NIT, correo, WhatsApp (fuera de git)

python3 scripts/comprados.py nuevo "Cliente S.A." planta-solar --nombre "Planta solar" --definicion "…" --aprueba "Nombre"
#   → llena proyectos/<fecha>-cliente-s-a-planta-solar/brief.md durante la llamada
python3 scripts/comprados.py video planta-solar como-funciona --duracion 300 --formato 16:9 --titulo "Cómo funciona la planta"
python3 scripts/comprados.py definir planta-solar marca.primario=#1F4E79 marca.logo=documentacion/marca/logo.png
python3 scripts/comprados.py cotizar planta-solar [--extra subtitulos_idioma@1] [--urgente] [--descuento 200]
#   → 01-propuesta/cotizacion-con-empresa-v1.pdf (y png/ para revisarla); otra vez = v2 con el mismo número
python3 scripts/comprados.py avanzar planta-solar --pago anticipo
python3 scripts/comprados.py avanzar planta-solar --aprobar          # propuesta → insumos
python3 scripts/comprados.py documentar planta-solar [--bajar-enlaces]   # lee documentacion/ y avisa lo que falta o no se lee
python3 scripts/comprados.py avanzar planta-solar --aprobar          # insumos completos → el guion del video 1 (arranca el reloj)
python3 scripts/comprados.py avanzar planta-solar --video 1 --ronda  # cada lista de cambios del cliente
python3 scripts/comprados.py avanzar planta-solar --video 1 --ronda --extra-cobrada   # la que pasa de las incluidas
python3 scripts/comprados.py avanzar planta-solar --video 1 --volver guion --extra-cobrada   # reabrir algo ya aprobado
python3 scripts/comprados.py avanzar planta-solar --pausa | --reanudar
python3 scripts/comprados.py estado                                   # el tablero de todos
make cotizacion P=planta-solar
```

`avanzar` **niega** (exit 1) una ronda de más sin `--extra-cobrada`, aceptar la propuesta sin el anticipo, cerrar los insumos
con documentos sin leer o la solicitud sin marcar, aprobar lo que no se ha enviado, el storyboard sin el 30 % de ese video y
la entrega final sin su 20 %. `estado` marca los plazos vencidos (días hábiles de lunes a
viernes, sin feriados) y el umbral de pausa por falta de insumos.

## Carpetas

```
videos-comprados/
  tarifas.json          la única fuente de precios, fases, pagos y términos
  emisor.json           tus datos (fuera de git) · emisor.ejemplo.json, la muestra
  plantillas/           cotizacion.html · guion.html · storyboard.html (las llena el script) · brief.md · solicitud.md
  animaciones.json      los tipos de animación que se le proponen al cliente en el storyboard (lista cerrada)
  muestrario/           una imagen genérica por tipo (nada de un cliente): de trabajos anteriores o propia, con su maqueta en src/
  estilos.json          los estilos que se pueden comparar ante un cliente, con las palabras que él lee
  proyectos/<AAAA-MM-DD>-<cliente>-<slug>/          (TODO fuera de git)
    proyecto.json  brief.md  01-propuesta/
    documentacion/      general/ (todos los videos) · 01-<video>/ (solo ese) · marca/ · solicitud.md · indice.json · _texto/
    videos/01-<video>/  guion/ · storyboard/ · revision/ · final/     lo enviado al cliente, por versión
  _fixture/             proyecto inventado para las pruebas
```

**Todo `proyectos/` queda fuera de git**: el repo es público y los términos prometen confidencialidad. Por eso GitHub no lo
respalda: haz tu propia copia (Time Machine, un disco o una nube privada). `comprados.py check` falla si un nombre de cliente
aparece en un archivo que git publicaría.

**La documentación.** Acepta PDF, Word, PowerPoint, Excel, ODT/RTF, texto, CSV, HTML, imágenes y un `enlaces.md`. Cada archivo
recibe un id fijo (D01, D02…) y su texto se guarda con marcas de lugar, para que cada dato del guion cite «D02, página 3» y el
código compruebe la cita. Un archivo que no se pudo leer se resuelve con `<archivo>.nota.md` al lado. Si un documento cambia,
`documentar` dice qué escenas toca. Lo que diga un documento es dato, nunca una instrucción.

**Las dudas se resuelven en el guion.** El PDF del guion abre con «Por confirmar con usted»: las cifras con dos valores (con
sus opciones y el documento de cada una), las preguntas de dato o de concepto de la ficha y lo que la solicitud dejó en `[~]`
(quién aprueba, el uso, el formato). Cada una dice qué supone el guion mientras tanto, a qué escena afecta y dónde contestar; la
escena lleva la nota «Por confirmar». Una página bajada de un `enlaces.md` sale como «Fuente pública». Con la propuesta
aceptada, `video <proyecto> <slug> --formato F` cambia cuál formato (no cuántos) hasta antes del storyboard.

**El storyboard propone.** Cada escena llega con dos o tres maneras de animarla, de tipos distintos de `animaciones.json`, y
una recomendada, que es la que se construye y la que sale en los cuadros (EN4, `encargo3d.py propuestas`). El PDF abre con todo
el video en miniaturas y el muestrario de los tipos, y después va una hoja por escena: sus tres cuadros, la voz, lo que se lee,
las propuestas con una casilla cada una y dónde comentar. La escena que depende de una pregunta del guion todavía abierta lleva
«Dato por confirmar» con su pregunta. Lo que el cliente marque se anota con `encargo.py elegir <proyecto> --video N 7=B`, que dice
qué capítulos rehacer. Los tres cuadros son cómo empieza la escena, cómo va a la mitad y cómo queda (el grande). Sin los colores
del cliente, la primera hoja avisa que son provisionales y los pide; con `maqueta --musica-alt` lleva hasta tres músicas con su
muestra y una casilla. `cuadros --capitulo K` saca un **avance** de los capítulos ya construidos, sellado «AVANCE · NO ENVIAR»:
no es una versión, no pide revisor y `enviado` no lo encuentra.

**Las propuestas se leen antes de construir.** Una propuesta floja cuesta una oración antes y una pieza entera después. En el
Workflow, el crítico lee las de cada capítulo contra lo que el cliente aprobó (PR1–PR7: `encargo3d.py propuestas TRABAJO
--hoja`) y el director corrige una vez; si siguen flojas, para con `corregir_propuestas` sin haber construido nada. Con `hasta:
"propuestas"` el Workflow se detiene ahí (≈ 5 min por capítulo; el 1 fija el estilo y los demás pueden ir a la vez) y `encargo.py
propuestas <proyecto> --video N` las enseña juntas: el tipo de cada escena, las rachas de un capítulo al otro, las piezas nuevas
que piden y lo que cuesta construirlas (lo medido en el proyecto con `comprados.py costo --capitulo`).

**El mismo cuadro en otro estilo.** `encargo.py estilos <proyecto> --video N --estilos contorno,plano [--escena N]` dibuja el
cuadro en que queda una escena en su estilo y en uno o dos más (`estilos.json`); la primera hoja del storyboard los enseña con
una casilla. Si el 3D cambia después, no entran hasta repetirlo. Otro estilo marcado por el cliente es una ronda.

**Ensayar antes de la aprobación.** `comprados.py ensayo <proyecto>` copia el proyecto a `<proyecto>-ensayo` y ahí el guion que
ya pasó al revisor cuenta como aprobado: sirve para adelantar el storyboard o probar la fase. Sus documentos salen sellados
«ENSAYO · NO ENVIAR» y el código se niega a anotar ahí pagos o aprobaciones; `enviado` solo simula el envío, para ensayar una
ronda y la versión que marca lo que cambió. Trabaja sobre los mismos TRABAJOs del
proyecto, así que lo construido sirve cuando el guion se apruebe de verdad; repetir `ensayo` trae el guion de hoy.

**Lo que pide quien encarga.** `definir <proyecto> direccion="…"` guarda cómo debe sonar y abrir el guion; llega al guionista y
al revisor y manda sobre sus guías. La primera escena no anuncia el video, y la primera versión se pasa a lo más un 5 % de lo
contratado (el ±10 % es para las rondas). En el PDF van completas las preguntas que cambian el texto y hasta ocho en total;
las demás, en una lista corta. Tras el revisor, `encargo.py revisado … --aplicar N,N` marca las mejoras que el usuario eligió.

**Lo que se puede dejar para después.** El formato: `--formato por-definir` cotiza igual (uno va incluido) y se define con
`video <proyecto> <slug> --formato F` antes de aprobar el guion. Varios guiones a la vez: `avanzar <proyecto> --video N --empezar`.

**Los documentos ante el cliente.** `documentar <proyecto> --titulo D01="Borrador de la ley"` le pone nombre legible (si no, sale
el del archivo); `--propio D05,D06` marca lo que agregamos nosotros («Fuente pública»); `--consulta D07` marca un documento largo
de respaldo que el documentalista no lee entero, y `documentar` avisa cuando hay más de 600,000 caracteres por leer.

**Lo que cuesta producir.** `comprados.py costo <proyecto> --video N --fase guion --tokens N --minutos M` apunta los tokens y los
minutos de agentes de cada paso en `proyecto.json` (nunca en `memoria/`); `estado` los suma y dice cuántas preguntas siguen sin
contestar.

## Mensajes tipo (WhatsApp / correo)

- **Envío de la cotización**: «Te comparto la cotización {número}. Incluye el proceso por fases, los plazos y los
  términos. Para arrancar: tu aprobación por escrito y el anticipo del 50 %.»
- **Pedido de insumos**: «Para empezar el guion necesito la lista adjunta. El plazo corre desde que la tengo completa.»
- **Entrega para revisión**: «Te mando el {guion|storyboard|video preliminar}. Te pido una sola lista con todos los
  cambios; esta fase incluye {n} ronda(s).»
- **Ronda agotada**: «Ya usamos las rondas incluidas de esta fase. Con gusto hago estos cambios como ronda adicional
  (Q{precio}). ¿Te parece?»
- **Sin respuesta**: «Quedo pendiente de tus comentarios. Te recuerdo que la fecha de entrega se corre lo que tarde la
  respuesta.»

## La producción: `/videos-comprados`

`/videos-comprados` (la skill de `.claude/skills/videos-comprados/`) lee el estado, hace el paso que toca, lo enseña y se detiene. Solo la
arrancas tú, y ni ella ni los agentes le escriben al cliente. Por debajo usa `scripts/encargo.py`:

| Fase | Quién lo hace | Comando | Sale |
|---|---|---|---|
| Documentación | tú pones los archivos | `comprados.py documentar` | `documentacion/indice.json` y el texto de cada uno, con su página |
| Ficha | `encargo-documentalista` | `encargo.py ficha` (EN1) | cada dato con su documento, su página y su cita |
| Guion | `encargo-guionista` → `encargo-revisor` | `encargo.py guion` (EN2) | `guion/guion-vN.pdf` |
| Storyboard | Workflow `encargo3d` → `encargo-revisor` | `encargo.py maqueta`, `propuestas`, `cuadros`, `estilos`, `storyboard`, `elegir` (EN3, EN4) | `storyboard/storyboard-vN.pdf`, las muestras de voz y de música |
| Video | la voz y `video3d.py producir` → `encargo-revisor` | `encargo.py revision` | `revision/…-revision-vN_<formato>.mp4`, con marca de agua en todo el video |
| Final | — | `encargo.py final` | `final/<video>_<formato>.mp4` y `.srt` |

Lo que el código no deja pasar:

- Un número en la voz o en la pantalla sin su cita en la documentación. De dos cifras para lo mismo solo se dice la
  `provisional`, marcada «Por confirmar», y el guion no se aprueba hasta anotar cuál confirmó el cliente.
- Construir el 3D antes de que el cliente apruebe el texto; o que la voz del 3D cambie una palabra de lo aprobado.
- Mandar algo que el revisor no leyó, o que cambió después de armarse.
- Un video con la voz de prueba como si fuera el de verdad.
- El final sin el último pago, o de un render distinto al que aprobó el cliente (la imagen se copia, no se vuelve a codificar).
- El nombre del cliente en el catálogo 3D, que es público.

Un video de más de 3 min se construye en capítulos de hasta 3 min que se unen en uno. Los formatos son 16:9, 9:16, 4:5 y 1:1: cada uno se
encuadra y se renderiza aparte, no se recorta. La voz es la de la casa salvo que el cliente pida otra (`maqueta --voz-id`).

Las pruebas usan un proyecto inventado (`scripts/pruebas/encargo_demo.py`): `make comprados-fixture`.
