# /reconstruccion · un suceso real, contado con fichas sobre la mesa

Modo `reconstruccion` de `/video-3d` (usuario, 2026-12-16). Un suceso de Guatemala **ya aclarado** («ya se sabe cómo
fue») contado paso a paso sobre una mesa de madera: las personas son peones, los vehículos son carritos de juguete,
los lugares son bloques y hojas de calle, y los datos van en tarjetas de papel. 45–120 s, 9:16 + 4:5, subtítulo
palabra por palabra con la clave en acento y titulares cortos. Referencia de ritmo: @datos.map.

Comando: `.claude/commands/reconstruccion.md`. Código: `scripts/reconstruccion.py` (cadena, gates y la escena que
resuelve), `video/reconstruccion/fichas.js` (el motor: three.js sobre HyperFrames), `video/reconstruccion/capa.js`
(el «Sígueme» y el cierre dentro de la placa), `scripts/reconstruccion_encuadre.js` (RC11 en el navegador),
`scripts/reconstruccion_capas.js` (titulares y subtítulo). Colores: `design/reconstruccion/fichas.json`. Maqueta:
`sesiones/_fixture_reconstruccion/` (sin web ni voz). Pruebas: `scripts/pruebas/reconstruccion.py`.

## Cuándo sí y cuándo no

| | /video-3d | /noticia-express | /historia | /reconstruccion |
|---|---|---|---|---|
| Qué cuenta | un lugar o un mecanismo | un hecho de hoy | una historia de principio a fin | un suceso ya aclarado, paso a paso |
| Imagen | maqueta que vuela | plantilla 3D | mesa de archivo | fichas sobre una mesa de madera |
| Cámara | recorrido continuo | recorrido | quieta | quieta por toma, que se acerca despacio o sigue a una ficha |

Sí: un asalto, un atentado, una fuga, un rescate, un accidente, un operativo, cuando hay **versión oficial** (MP, PNC,
OJ, CONRED) o **dos medios de grupos distintos** que describen las acciones. No: lo que aún no se aclara (→
`/noticia-express`), lo que se entiende por el lugar (→ `/video-3d`), una vida o un proceso largo (→ `/historia`).

## Decisiones del usuario

- **2026-12-16 · el modo**: `/reconstruccion`, modo de `/video-3d` (como `/pueblo-100` y `/relieve`); entrega en
  `videos3d/`. **TM0 se queda**: ningún video real (ni la cámara de seguridad).
- **2026-12-17 · fichas, Blender fuera.** El motor en Blender (MakeHuman, sets realistas) se retiró: tardaba ≈ 6 h por
  video, tenía errores de física y el resultado no convenció. Lo reemplaza **«fichas sobre la mesa»**, elegido en un
  lienzo de estilos y aprobado en dos pilotos: simple, original, renderiza en minutos. El código viejo queda en la
  historia de git; el video de Blender de Cabral, en `videos3d/2026-12-16-facundo-cabral/_descartado/`.
- **2026-12-17 · fotos con licencia, «Sígueme» y cierre.** Las fotos de referencia entran solo con licencia libre y su
  crédito en pantalla (RC12), para que ninguna plataforma baje el video. El «Sígueme» de la mitad se anima como en los
  demás videos (el clic y la campanita), y el cierre «Sígueme en» es idéntico al de /video-3d (redes, botón y mensaje
  para anunciantes).
- **Nunca nadie a la vista dentro del vehículo después del ataque** (RC13), y nada gráfico: sin disparos, golpes,
  impactos, sangre ni nadie que cae (RC3).

## La estructura del guion

1. **Gancho** (≤ 6 s): el suceso con «Guatemala» y un verbo (R1–R18 de `ganchos.md`); la primera toma ya muestra a
   quién le pasó (su ficha y, si hay, su foto con licencia).
2. **Lo que estaba en juego**: quiénes, dónde, cuándo; un titular corto.
3. **La reconstrucción paso a paso** (≈ 60 %): el mapa cuando el dónde importa (un momento, ≤ 8 s), la calle con los
   vehículos, una tarjeta con la hora si la voz la da (RC6).
4. **Lo que quedó**: el proceso, la sentencia, el móvil (lo atribuido, atribuido).
5. **Cierre** de consecuencia (F1–F11, ≤ 160 caracteres) y «Sígueme en».

**Narración de corrido primero**: el director escribe la voz entera en `oraciones` y luego arma las tomas encima, sin
cambiar una palabra. Una toma empieza en una oración o en una palabra de ella (`desde: "o7"` o `"o7:fariñas"`) y dura
hasta que empieza la siguiente: una toma puede cubrir varias oraciones (la imagen cambia con el tema, nunca por reloj).

## Las reglas (gate: `reconstruccion.py guion TRABAJO --check`; RC11 con `encuadre`)

| Código | Regla |
|---|---|
| RC0 | El contrato: sitios, piezas, pasos y cámaras que existen; cada paso nombra una pieza de su toma y se ancla en una palabra que la voz de esa toma dice (`dice`, `vez`) o en segundos desde la toma (`en`); las tomas van en el orden de la voz; ≤ 180 s |
| RC1 | Cada oración y cada toma llevan `respaldo` (ids publicables del expediente); lo que no es `confirmado` se atribuye en la voz (aviso). Los lugares del mapa también llevan respaldo |
| RC2 | Una persona es una ficha: sin cara, retrato ni parecido; su imagen entra solo como foto con licencia. Vehículos sin marca, modelo, placa ni logo |
| RC3 | Nada gráfico: no existen pasos de disparar, golpear ni caer |
| RC4 | Una toma dura 1.2–15 s y no repite el encuadre de la anterior |
| RC6 | Si la voz da una hora, sale en una tarjeta o en un titular |
| RC7 | Titular de 1–3 palabras; entre el inicio de uno y el del siguiente, ≥ 5 s |
| RC8 | Sin video real (TM0) |
| RC9 | La voz: cifras en palabras, «Guatemala» en la primera oración, nada que anuncie el video, la última oración es el cierre (`cierre: true`, ≤ 160 caracteres) |
| RC10 | Subtítulo palabra por palabra (≤ 6 a la vez) con la clave (`*palabra*` en `sub`) en acento |
| RC11 | El encuadre, medido en el navegador con la cámara del motor (`encuadre`): lo que la cámara mira cabe en la franja segura (bajo el titular, sobre el subtítulo); rótulos que no se tapan ni se salen; fotos de ≥ 240 px por su lado corto; piezas que no se encaraman; nadie dentro de un vehículo desde el ataque |
| RC12 | Fotos: licencia libre (dominio público, CC0, CC BY, CC BY-SA, oficial o de un medio con «Foto: <medio>»; nunca NC ni ND ni «Works copyrighted in the U.S.»), crédito «Foto: autor · licencia» (o «Ilustración:», o «Foto de referencia:» si no es del lugar exacto), ≥ 480 px por su lado corto; nunca víctimas, cuerpos ni la escena del crimen |
| RC13 | `ataque`: la toma del ataque. Los ocupantes (`dentro`) solo se ven con el vehículo `abierta`; un paso `cierra` antes del ataque, y desde ahí ningún ocupante a la vista |

## El contrato: `TRABAJO/tomas.json` (versión 2)

```json
{"version": 2, "motor": "fichas", "fps": 30, "paleta": "terracota", "ataque": "t6",
 "oraciones": [{"id": "o1", "voz": "¿Por qué atacaron en Guatemala a …?", "sub": "¿Por qué *…*?", "respaldo": ["caso-h01"]},
               {"id": "o18", "voz": "…", "sub": "…", "respaldo": ["…"], "cierre": true}],
 "fotos": {"retrato": {"archivo": "fotos/retrato.jpg", "credito": "Foto: Autor · CC BY 2.0", "licencia": "CC BY 2.0",
                       "autor": "Autor", "url": "https://…", "que_muestra": "…", "referencia": false}},
 "sitios": {"exp": {"tipo": "mesa"},
            "hotel": {"tipo": "mesa", "suelo": {"tipo": "calle", "tam": [32, 24], "en": [0, 0]}},
            "mapa": {"tipo": "mapa", "lugares": {"a": {"lat": 14.62, "lon": -90.55, "rotulo": "…", "pin": true, "respaldo": ["…"]}},
                     "via": {"nombre": "Bulevar Liberación", "rotulo": "…"}, "ruta": {"de": "a", "a": "b"}},
            "calle": {"tipo": "calle", "largo": 150, "carriles": 3, "contrario": true, "rotulo": "BULEVAR … → AEROPUERTO"}},
 "piezas": {"camioneta": {"sitio": "calle", "tipo": "carro", "en": [-16, 0], "carril": 0, "color": "crema", "abierta": true},
            "chofer": {"sitio": "calle", "tipo": "peon", "dentro": "camioneta", "asiento": "conductor", "rotulo": "…"}},
 "tomas": [{"id": "t1", "desde": "o1", "sitio": "exp", "titulo": "¿Por qué *…*?", "respaldo": ["…"],
            "piezas": ["…"],
            "pasos": [{"pieza": "fecha", "hace": "entra", "dice": "guatemala", "mas": -0.1},
                      {"pieza": "camioneta", "hace": "va", "dice": "siguió", "a": {"pieza": "bomberos", "dx": -0.4, "carril": 1},
                       "hasta": {"dice": "bomberos", "mas": 0.9}}],
            "camara": {"mira": ["…"], "angulo": "alto", "rumbo": 4, "sigue": "camioneta", "acerca": 0.06, "ancho_min": 9}}]}
```

- **Sitios**: `mesa` (madera, con `suelo` opcional: una hoja de calle bajo las piezas), `calle` (una hoja larga con
  carriles, sentido contrario y un rótulo pintado) y `mapa` (OpenStreetMap: las vías de verdad, los alfileres de los
  `lugares` y la `ruta` por la `via` nombrada; `reconstruccion.py mapa TRABAJO` lo arma y dice las coordenadas de cada
  lugar en la mesa). Cada sitio queda lejos de los demás: la cámara ve uno a la vez.
- **Piezas**: `peon` (una persona; `color` del tono), `carro` (`escala`, `abierta`, `rumbo`), `tarjeta` (`tam`,
  `lineas` [{t, estilo: nota|texto|titulo|dato|grande}], `luto`), `foto` (`foto`, `ancho`), `bloque` (un edificio o
  un mueble: `tam` [ancho, fondo, alto], `ventanas`), `pin`, `aro` (`rodea`), `mazo`, `cajas`, `linea` (`tramos`
  [{puntos, punteada, tenue}]). Todas: `en` ([x, z] | "pieza" | {lugar, pieza, x, z, dx, dz, carril}), `rumbo` en
  grados, `rotulo` y `tono` (normal, oscuro, acento), `caida` (la altura desde la que caen al entrar), `sobre` (encima
  de otra), `junto` (pegada a otra pieza donde esa esté cuando entra), `sigue_ruta` (sobre la ruta del mapa).
- **Pasos** (`hace`): `entra`, `sale`, `va` (a un punto o a otra pieza, `dur` o `hasta`, `arco`, `curva: "frena"`),
  `avanza` (`vel` en unidades por segundo), `frena`, `para`, `traza` (una línea o la ruta, `hasta`), `rotula` y `nota`
  (`texto`; vacío lo quita), `cierra` (el vehículo) y `pasa_a` (el aro a otra pieza). Cada paso se ancla en una palabra
  de la voz: `dice` (la palabra), `vez` (la n-ésima vez en la toma) y `mas` (segundos de más o de menos).
- **Cámara**: `mira` (las piezas que encuadra: el motor busca la distancia para que quepan en la franja segura),
  `angulo` (alto, medio, bajo, cenital), `rumbo` (grados alrededor), `sigue` (una pieza que se mueve), `acerca` (el
  empuje lento) y `ancho_min` (el contexto mínimo, en unidades de mesa, cuando `mira` es una sola pieza).
- **Titular**: un texto (toda la toma) o `{texto, desde, hasta}` con «oración» u «oración:palabra».
- Las piezas de un mapa se nombran solas: `<sitio>_pin_<lugar>` y `<sitio>_ruta`.

## La cadena

1. `reconstruccion.py preparar <slug> --tema "…" --musica-tema crimen|justicia|desastre [--duracion 75]` →
   `sesiones/video3d-<slug>/` (los agentes de /historia corren `historia.py digesto|hechos --check` en él).
2. La investigación: `historia-investigador` ⇢ `historia-verificador` por eje (§ El brief); las fotos candidatas, con
   su licencia, su autor y su url.
3. El director (`video3d-director`, guía `referencias/roles/video3d-director/reconstruccion.md`) lee
   `reconstruccion.py digesto TRABAJO`, escribe los 5 ganchos; el `video-critico` recomienda y el usuario elige; el
   director escribe las oraciones y las tomas hasta `guion --check` en 0 y propone 5 cierres; el usuario elige.
4. **La hoja antes de la voz**: `mapa` (si hay un sitio mapa) → `tiempos --estimado` → `hf` → `encuadre` (RC11 en 0)
   → `render --prueba` → `hoja.png`, un cuadro por toma. Se corrige en `tomas.json` y se repite (segundos).
5. La voz: `video3d.py voz TRABAJO --plan` y `descargar` (`referencias/fragmentos/voz-mcp.md`); con `sin-voz`,
   `video3d.py voz-falsa`.
6. `reconstruccion.py producir TRABAJO`: tiempos (la voz manda) → hf → encuadre → render (la placa 9:16 y la 4:5, un
   proceso; ≈ 4 min por 85 s) → capas → montar (voz, música por tema con ducking, efectos del «Sígueme» y del cierre).
7. `reconstruccion.py entregar TRABAJO` → `videos3d/<fecha>-<slug>/`: video, 4:5, portada, caption con los créditos de
   las fotos y del mapa antes de los hashtags, subtítulos, `fuentes.md` (hechos, imágenes y mapa) y `guion.json`. No
   entrega con el encuadre en falla ni con tiempos estimados.

## El brief de la investigación

«Reconstruye el suceso paso a paso: cada acción es un hecho con su hora (o su orden), quién la hizo (rol: asaltante,
víctima, agente, testigo; el nombre solo si es público y necesario), dónde (el lugar con su dirección o coordenadas
si la fuente las da) y su cita literal. Primaria antes que prensa: MP, PNC, OJ, CONRED. El estado del caso (capturas,
proceso, condena) con su fecha de corte. Fotos solo con licencia libre y nunca de víctimas ni de la escena. Nada de
menores ni de detalles que identifiquen a una víctima particular más allá de lo publicado.»

## Costo y tiempo

- 0 créditos hasta la voz; la voz, ≈ 1 crédito por carácter (85 s ≈ 1,200).
- La hoja de prueba, ≈ 10 s; el encuadre, ≈ 5 s; la placa de 85 s en los dos formatos, ≈ 4 min; capas y montaje, ≈ 1 min.

## Lo que falta (por olas, con el usuario)

- `memoria.py --video3d` no registra una reconstrucción todavía (no hay `guion.json` de /video-3d en el TRABAJO).
- Más piezas cuando un suceso las pida (una moto, un helicóptero, una casa por dentro): se agregan a `fichas.js` con
  su tipo en `TIPOS_PIEZA`.
