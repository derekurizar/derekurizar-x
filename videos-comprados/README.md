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
  plantillas/           cotizacion.html (la llena el script) · brief.md · solicitud.md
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

## Lo que falta (segundo paso)

El **modo encargo** de `/video-3d`: más de 3 min, 16:9, sin las reglas de las redes (gancho R1–R15, «Sígueme en», handle,
anuncios), con lo que manda el cliente como fuente, y el guion y el storyboard exportados en PDF para su aprobación, con
marca de agua en la preliminar. Mientras tanto, el guion y el storyboard se arman con el framework y se exportan a mano.
