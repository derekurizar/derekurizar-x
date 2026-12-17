# /reconstruccion · un suceso real, reconstruido en 3D realista

Modo `reconstruccion` de `/video-3d` (usuario, 2026-12-16). Un suceso de Guatemala **ya aclarado** («ya se sabe cómo
fue») contado minuto a minuto con personas, lugares y objetos realistas: 45–90 s, 9:16 + 4:5, tomas de 1.5–4 s con
corte seco y un plano detalle por cada objeto que la voz nombra. Referencia: las reconstrucciones de @datos.map (78 s,
30 cortes, ≈ 2.5 s por toma, subtítulo palabra por palabra con la clave en ámbar, titulares cortos).

Comando: `.claude/commands/reconstruccion.md`. Código: `scripts/reconstruccion.py` (cadena y gates),
`scripts/reconstruccion_blender.py` + `scripts/reconstruccion_motor/` (la placa en Blender),
`scripts/reconstruccion_capas.js` (la capa de texto). Sets: `design/reconstruccion/sets.json`. Maqueta:
`sesiones/_fixture_reconstruccion/tomas.json` (el piloto 2). Pruebas: `scripts/pruebas/reconstruccion.py`.

## Cuándo sí y cuándo no

| | /video-3d | /noticia-express | /historia | /reconstruccion |
|---|---|---|---|---|
| Qué cuenta | un lugar o un mecanismo | un hecho de hoy | una historia de principio a fin | un suceso ya aclarado, minuto a minuto |
| Imagen | maqueta que vuela | plantilla 3D | mesa de archivo | personas y lugares realistas en tomas cortas |
| Cámara | recorrido continuo | recorrido | quieta | corte seco: general → detalle → general |

Sí: un asalto, una fuga, un rescate, un accidente, un operativo, cuando hay **versión oficial** (MP, PNC, OJ, CONRED) o
**dos medios de grupos distintos** que describen las acciones. No: lo que aún no se aclara (→ `/noticia-express`), lo
que se entiende por el lugar (→ `/video-3d`), una vida o un proceso largo (→ `/historia`).

## Decisiones del usuario (2026-12-16)

- **El nombre**: `/reconstruccion`, modo de `/video-3d` (como `/pueblo-100` y `/relieve`); entrega en `videos3d/`.
- **Las personas**: humanos MakeHuman (MPFB, CC0) con ropa y pelo reales, animados con el maniquí de Quaternius; no
  maniquíes. Los asaltantes, encapuchados con pasamontañas cuando la fuente lo dice.
- **TM0 se queda**: ningún video real (ni la cámara de seguridad); a lo más, una foto con su crédito.

## La estructura del guion

1. **Gancho** (≤ 6 s): el suceso con «Guatemala» y un verbo; la primera toma ya es el suceso (R1–R18 de `ganchos.md`).
2. **Lo que estaba en juego** (hasta ≈ 10 s): quiénes, dónde, cuánto; un titular corto.
3. **La pregunta** de la promesa (P1–P6): se paga en el último tercio, con su bisagra antes.
4. **La reconstrucción por hora** (≈ 60 %): reloj cuando la voz da la hora (RC6), entrada, lo que hicieron, en orden.
5. **El pago**: el desenlace o la huida.
6. **Lo que quedó**: los objetos de cerca y el estado del caso con su hora de corte («Preliminar» si no es firme).
7. **Cierre** de consecuencia (F1–F11, ≤ 160 caracteres) y «Sígueme en» con el mensaje para anunciantes.

**Narración de corrido primero** (como `/historia`): el director escribe la voz entera y luego la reparte en tomas sin
cambiar una palabra; cada oración es una o más tomas (las que la comparten llevan la misma `frase`).

## Las reglas (gate: `reconstruccion.py guion TRABAJO --check`)

| Código | Regla |
|---|---|
| RC0 | El contrato: sets, lugares, props, elenco, acciones, planos, lados y movimientos que existen; ≤ 180 s |
| RC1 | Cada toma lleva `respaldo`: ids de hechos publicables del expediente (`confirmado`, `una_fuente`, `en_disputa`); lo que no es `confirmado` se atribuye en la voz (aviso). Lo que la fuente no describe no se dibuja |
| RC2 | Nadie se parece a nadie: el elenco sale de su tipo (nunca de una foto, un retrato o un rostro) y el plano detalle es de objetos, nunca de una persona. Excepción (2026-12-17): una **figura pública** lleva `caracterizacion` con sus rasgos y la fuente de cada uno (§ Caracterización) |
| RC3 | Sin disparos, golpes ni el impacto: esas acciones no existen; la caída no muestra sangre ni herida |
| RC4 | Una toma dura 1.5–4 s (la cola del «Sígueme en» no cuenta); dos tomas seguidas no repiten encuadre; nunca tres tomas seguidas en el mismo plano |
| RC5 | Si la voz nombra un objeto chico de un set (≤ 0.8 m: el teléfono, el reloj), una toma de esa oración lo muestra en detalle; uno grande (la patrulla), la oración pasa por su set (aviso) |
| RC6 | Si la voz da una hora, sale el reloj o un titular con la hora |
| RC7 | Titular de ≤ 3 palabras («8:30 p. m.» son dos), a lo más uno cada 3 tomas |
| RC8 | Sin video real (TM0): ni `clip` ni `video` en una toma |
| RC9 | La voz: cifras en palabras (`voz` de la toma cuando la `frase` lleva números), «Guatemala» en la primera oración, nada que anuncie el video («al final», «vas a ver», «quédate»), la última toma es el cierre y dice ≤ 160 caracteres |
| RC10 | El subtítulo va palabra por palabra con la clave (`*palabra*` en `sub`) en acento; lo hace `capas` con los tiempos de la voz |

## El contrato: `TRABAJO/tomas.json`

```json
{"version": 1, "fps": 30, "paleta": "terracota",
 "sets": {"sala": {"tipo": "sala", "params": {}}, "reloj": {"tipo": "pared_reloj", "params": {"hora": "20:30"}}},
 "elenco": {"e1": {"tipo": "encapuchado", "rol": "asaltante"},
            "v": {"tipo": "civil", "rol": "victima", "genero": 0.0, "piel": "young_caucasian_female",
                  "colores": {"t-shirt": [0.5, 0.08, 0.08]}},
            "p": {"tipo": "pnc", "rol": "agente", "rotulo": "PNC"}},
 "tomas": [
  {"id": "t1", "set": "sala", "dur": 2.5, "frase": "…", "voz": "… (solo si la frase lleva cifras)", "respaldo": ["eje-h03"],
   "titulo": "8:30 *p. m.*", "sub": "Entran *corriendo* a la sala.", "hora": "20:30",
   "actores": [{"quien": "e1", "accion": "correr", "de": "puerta", "a": "centro", "desde": 0.3, "velocidad": 1.0},
               {"quien": "v", "accion": "esperar", "de": "frente_mesa", "mira": "puerta"}],
   "eventos": [{"prop": "telefono", "hace": "marcar", "numero": "110", "en": 0.5}],
   "camara": {"plano": "general", "sujeto": "e1", "lado": "frente_der", "movimiento": "quieta", "lente": 24, "f": 2.8}},
  {"id": "t9", "…": "…", "cierre": true}]}
```

- **`dur`** es la del guion; después de la voz, `tiempos` la reescribe (la voz manda) y guarda la original en
  `dur_guion`. Si una toma sale de 1.5–4 s, parte la oración en más tomas o júntala con la vecina.
- **`de`, `a`, `mira`**: un lugar con nombre del set o `[x, y]` en metros. Quien no se mueve lleva solo `de` y `mira`.
- **`camara`**: el plano, el sujeto (un actor de la toma o un prop del set), el lado (relativo a hacia donde mira el
  sujeto) y el movimiento; la cuenta (`reconstruccion.encuadre`) es la misma en el gate y en Blender. `de`, `a`,
  `mira_de`, `mira_a` explícitos mandan. `reconstruccion.py tomas TRABAJO --check --camaras` las imprime.
- **Planos**: `general` (7 m, 26 mm), `conjunto` (4.5 m), `medio` (2.6 m, 40 mm), `contrapicado` (desde 0.3 m),
  `picado` (desde 3.3 m), `espalda` (sigue al sujeto) y `detalle` (de un prop: la distancia sale de su tamaño).
- **Movimientos**: `quieta` (un empuje del 3 %), `acercar`, `alejar`, `lateral` (18°) y `seguir`.
- **Acciones**: el verbo → la animación del maniquí (`reconstruccion.ACCIONES`: caminar, correr, esperar, hablar, caer,
  agacharse, empujar, recoger, manipular, arrodillarse, sentarse, manejar, apuntar…). Las prohibidas no existen (RC3).
- **Elenco**: `encapuchado` (sudadera con capucha, pasamontañas, pantalón cargo), `civil` (camiseta, pantalón,
  zapatos; pelo corto o cola según `genero`), `pnc` (polo azul marino, `rotulo: "PNC"` en la espalda). `piel` es una
  de MakeHuman; `colores` tiñe una prenda por su nombre (`hooded`, `t-shirt`, `polo`, `pants`).

### Vehículos (2026-12-16)

Hechos en el motor (`reconstruccion_motor/vehiculos.py`: perfil lateral, pasos de rueda recortados, vidrios por puerta,
faros que alumbran el asfalto): `camioneta`, `pickup`, `sedan`, **sin marca, modelo, placa ni logo** (RC2), solo el
tipo y el color que da la fuente.

```json
"vehiculos": {"c1": {"tipo": "camioneta", "color": [0.86, 0.86, 0.84], "rol": "victima"}},
"tomas": [{"…": "…", "vehiculos": [{"quien": "c1", "de": "atras", "a": "ataque", "desde": 0, "hasta": 2.4,
           "perfil": "constante|frena|arranca", "ocupantes": {"conductor": "e1", "copiloto": "e2"},
           "impactos": {"en": 1.2, "lado": "izq"}}],
           "camara": {"plano": "espalda", "sujeto": "c1", "movimiento": "seguir"}}]
```

- La cámara encuadra un vehículo como a un actor, 1.6 veces más lejos; su `detalle` es el costado de las puertas.
- `impactos` son marcas en la lámina desde su segundo: lo que quedó en el vehículo, nunca sobre una persona ni en un
  vidrio frente a alguien.
- Los ocupantes van sentados (el conductor, con las manos al volante) y viajan con el vehículo.
- Set `bulevar_noche`: dos sentidos de tres carriles (la marcha hacia +Y), camellón con jacarandás (reducidos al 3 %
  una vez y guardados en `sesiones/_descargas/`), postes de luz de sodio y una estación de bomberos a la derecha.
  `evitar` en la ficha: zonas donde la cámara no se pone (el camellón).
- Los vidrios dejan ver adentro: el corte de las ventanas abre la carrocería, la cabina es hueca y la alumbra el
  tablero; de quien va sentado no se dibujan piernas ni zapatos. Tras un ataque, la toma lleva el vehículo **sin
  ocupantes**: nunca se muestra a nadie adentro.
- `microbus`: el bus de un hotel o de una empresa, de caja alta.

## Sets, luz y lugares con altura (2026-12-16)

- `hotel_noche`: la entrada de un hotel de la ciudad (torre, lobby tras el vidrio, marquesina con letrero «HOTEL» sin
  nombre, jardineras) y enfrente la calle donde alguien puede esperar (`afuera`). Prop `hotel` para el plano de
  situación.
- `tribunal`: sala de audiencias de día: estrado con tres jueces, mazo, mesas de las partes, banquillo de cinco
  (`banco1`–`banco5`), baranda y bancas. Sin escudo, bandera ni nombre.
- **Luz por set y por toma**: la ficha trae `luz` (`noche`, `madrugada`, `amanecer`, `interior`) y una toma la cambia
  con `"luz": "amanecer"` (lo que pasa después, al día siguiente). La cámara ve un cielo propio, nunca las torres del
  HDRI; cada set se dibuja solo en sus tomas.
- Un lugar `[x, y, z]` está sobre una tarima: quien se sienta ahí y la cámara que lo encuadra suben con él.
- Un prop grande en plano que no es detalle se ve entero (la cámara a 0.9 veces lo que mide).
- La hoja de prueba sale en el orden del guion y solo con los cuadros de esa corrida.

## Caracterización de una figura pública (2026-12-17)

El usuario la pidió para que Facundo Cabral se reconozca. Solo para una figura pública y con una foto de prensa que
muestre cada rasgo; **la cara sigue siendo la genérica de MakeHuman** (nunca se copia un rostro) y nunca hay plano
detalle de una persona. En el elenco:

```json
"cabral": {"tipo": "civil", "rol": "victima", "caracterizacion": {"figura_publica": true, "edad": 74,
  "piel": "old_caucasian_male", "prendas": ["male_casualsuit05", "shoes03"],
  "pelo": {"color": [0.66, 0.64, 0.61], "largo": 0.042, "rizo": 1.5}, "barba": {"color": [0.74, 0.72, 0.69], "alto": 0.44},
  "lentes": {"cristal": [0.5, 0.02, 0.03]},
  "fuente": {"url": "…", "credito": "…", "archivo": "TRABAJO/fuentes/…jpg", "rasgos": {"edad": "…", "pelo": "…"}}}}
```

- `edad` mueve la macro de edad; `pelo` sin `estilo` y `barba` son hebras de verdad (pelo de partículas) sobre el cuero
  cabelludo y la quijada, con los labios libres; `lentes` son aros redondos con cristal tintado pegados a la cabeza.
- Cada rasgo usado va anotado en `fuente.rasgos` (RC2 lo exige); la foto se guarda en `TRABAJO/fuentes/`.

## La cadena

1. `reconstruccion.py activos` en «listos» (si no: `--bajar` y `--instalar`; § Activos).
2. `reconstruccion.py preparar <slug> --tema "…" --musica-tema crimen|justicia|desastre [--duracion 75]` →
   `sesiones/video3d-<slug>/` (un TRABAJO 3D: los agentes de /historia corren `historia.py digesto|hechos --check` en él).
3. La investigación: `historia-investigador` ⇢ `historia-verificador` por eje (§ El brief de la investigación).
4. El director (`video3d-director`, guía `referencias/roles/video3d-director/reconstruccion.md`) lee
   `reconstruccion.py digesto TRABAJO` y escribe los 5 ganchos; el `video-critico` recomienda y el usuario elige; el
   director escribe la narración y `tomas.json` hasta `guion --check` en 0 y propone 5 cierres; el usuario elige.
5. `reconstruccion.py render TRABAJO --prueba` → `hoja.png` (un cuadro por toma): se mira antes de la voz.
6. La voz: `video3d.py voz TRABAJO --plan` (→ `video.py`; `referencias/fragmentos/voz-mcp.md`) y `descargar`; con
   `sin-voz`, `video3d.py voz-falsa TRABAJO`.
7. `reconstruccion.py producir TRABAJO` (tiempos → render → capas → montar) → `TRABAJO/salida/video_9x16.mp4` y
   `video_4x5.mp4`. El 4:5 es el centro del 9:16 (la placa se dibuja una vez) con su propia capa de texto.

## El brief de la investigación

«Reconstruye el suceso minuto a minuto: cada acción es un hecho con su hora (o su orden), quién la hizo (rol: asaltante,
víctima, agente, testigo; el nombre solo si es público y necesario), dónde (el tipo de lugar: sala, calle, tienda,
carretera), con qué objetos y su cita literal. Primaria antes que prensa: MP, PNC, OJ, CONRED. El estado del caso
(capturas, proceso, condena) con su fecha de corte. Nada de menores ni de detalles que identifiquen a una víctima
particular más allá de lo publicado.»

## Activos (todo CC0 salvo la sudadera; nada externo en el render)

- **Blender ≥ 5.3** (`$BLENDER` o `/Applications/Blender.app`) con la extensión **MPFB 2** (`activos --instalar` la
  instala desde `sesiones/_descargas/mpfb/mpfb.zip` y carga los paquetes de MakeHuman: sistema, camisas 01 y 02,
  pantalones 01, sombreros 01, máscaras 01).
- **Animaciones**: Universal Animation Library de Quaternius (CC0), `sesiones/_descargas/ual/`.
- **Muebles, texturas y cielo**: Poly Haven (CC0), `sesiones/_descargas/polyhaven/` (la API pide un User-Agent propio).
- **Crédito obligatorio**: la sudadera con capucha (`elvs_hooded_sweat_jacket1`) es CC-BY de Elvaerwyn: el caption lo
  lleva cuando sale un encapuchado (`reconstruccion.CREDITOS`).

## Costo y tiempo

- 0 créditos hasta la voz; la voz, ≈ 1 crédito por carácter (75 s ≈ 1,100–1,300).
- Render EEVEE a 1080×1920: ≈ 1.6 s por cuadro (6 tomas de prueba: 22 s a 50 %). Un video de 75 s son 2,250 cuadros:
  **≈ 1 h de placa**; capas y montaje, ≈ 2 min.

## Lo que falta (por olas, con el usuario)

- Más sets (carro por dentro, tienda o agencia bancaria, carretera, cárcel, campo; ya están bulevar, hotel y tribunal) y props de detalle (caja fuerte,
  dinero, cinchos, placas); cada set con su ficha en `sets.json` y su constructor en `reconstruccion_motor/sets.py`.
- `entregar` a `videos3d/<fecha>-<slug>/` con caption y `memoria.py`, y el crítico en modo reconstrucción.
