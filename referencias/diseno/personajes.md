# La biblioteca de personajes 3D

Personajes reutilizables para `/video-3d` y para la maqueta dentro de la mesa: gente de hoy, personas con el traje de
un pueblo, mayas del periodo Clásico y animales. Cada uno es un **objeto de la maqueta** (lo ponen `actor`, `flujo` y
cualquier pieza con `ctx.flota`), con las mismas poses de `persona`, y se dibuja con el motor de siempre: lo que se
aprueba en una hoja es lo que sale en un video. Decisiones del usuario (2026-12-10): se construyen **en el motor**
(nada de `.glb` ni Blender), los trajes indígenas son de **pueblos concretos y verificados** antes de dibujarse, y los
personajes llevan **rostro mínimo** (lo eligió con la hoja piloto).

## Dónde vive cada cosa

| Qué | Dónde |
|---|---|
| La carpeta de la biblioteca | `design/personajes/` |
| La paleta (pieles, pelos, telas, materiales, pelajes) | `design/personajes/paleta.json` |
| Los trajes y fichas verificadas (una por personaje de pueblo, maya o animal) | `design/personajes/trajes/<id>.json` |
| Las hojas aprobadas y sus planes | `design/personajes/hojas/` |
| El índice (lo escribe solo `personajes.py reparto`) | `design/personajes/reparto.json` |
| Los kits: mallas, telas, cuerpo y fauna | `video/maqueta/kits/forma.js`, `tela.js`, `figura.js`, `fauna.js` |
| Cada personaje: su receta y su ficha | `video/maqueta/objetos/<tipo>.js` y `<tipo>.json` (campo `personaje`) |
| La herramienta | `scripts/personajes.py` (`hoja`, `trajes`, `reparto`) |
| La prueba | `scripts/pruebas/personajes.py` |

## El elenco

Lo dice siempre `design/personajes/reparto.json` (o `python3 scripts/maqueta3d.py catalogo --para sesion`); cada ola
tiene su hoja en `design/personajes/hojas/`. Hechos (2026-12-10):

- **Gente de hoy por papel (27):** oficina y empresa, escuela y universidad, salud, campo, pesca, obra, taller,
  transporte, mercado, tienda, venta ambulante, tortillería, calle, niñez y vejez; mujeres y hombres.
- **Pueblos con su traje de diario (15 personajes de 13 pueblos):** mujeres de Nebaj, Santiago Atitlán,
  Chichicastenango, Cobán, San Juan Sacatepéquez, Santa Catarina Palopó y San Antonio Aguas Calientes (una anciana: hoy
  a diario solo lo usan ellas); hombres de Todos Santos Cuchumatán, Sololá y Santiago Atitlán. Con traje «parcial» por
  decisión del usuario (P3): las mujeres de Sololá, Quetzaltenango y Patzún y el hombre de San Juan Atitán.
- **Migrantes (3, `ladino_mestizo`, 2026-12-11):** `migrante_joven` (gorra, mochila grande con colchoneta, botella),
  `migrante_mujer` (mochila mediana, a veces un niño a la cadera: `nino`) y `migrante_mayor` (sombrero, costal al hombro);
  `carga: 0` les quita la carga en una multitud. Hoja: `sesiones/_personajes/migrantes_v2/`.
- **Mayas del Clásico:** gobernante, escriba, guerrero, jugador de pelota, tejedora y cargador.
- **Animales:** domésticos genéricos (perro, vaca, caballo, mula, cerdo, gallina) y silvestres con ficha (jaguar, tapir,
  guacamaya roja, tucán real, pavo ocelado).

**Investigados y NO dibujados** (su ficha quedó «parcial»; está en `trajes/` con lo que falta): el milpero maya (su herramienta no tiene evidencia del Clásico) y el venado cola blanca (sin altura a la
cruz confiable para Mesoamérica). Por hacer: garífuna y xinka, hombres de otros pueblos, históricos.

Las hojas vigentes son las más recientes de cada ola (usuario, 2026-12-10); del piloto, la v2.

## Reglas

- **P1 · Por papel, no por origen.** «Ladino» y «mestizo» no se distinguen a la vista: esos personajes se nombran por lo
  que hacen (`vecino_urbano`, `vendedora_mercado`) y su grupo (`ladino_mestizo`) solo ordena el índice.
- **P2 · La piel va por instancia.** Es el tercer color de la instancia (`tinte3`): el motor elige uno de los seis tonos
  de la paleta por el id del actor, o el que pida `piel` (0–5) en la pieza `actor`. Ningún personaje tiene un tono fijo.
- **P3 · Un traje se dibuja solo verificado.** Lo que se dibuja se afirma. Un personaje de `pueblo` o `maya_clasico`
  lleva `personaje.traje`, y esa ficha (`design/personajes/trajes/<id>.json`) trae cada pieza con ≥ 2 evidencias de
  fuentes distintas (un museo o una fuente académica con su cita literal, y una foto con licencia donde la pieza se ve) y
  `estado: "verificada"`. Lo que quedó en `no_verificado` no se dibuja. `personajes.py trajes --check` lo exige. Un traje
  «parcial» se dibuja **solo si el usuario lo decide** para ese personaje: la ficha del personaje lo dice en
  `personaje.parcial_aprobado` (quién, cuándo y qué va genérico) y lo no verificado sigue sin dibujarse o va genérico y
  sin afirmar (usuario, 2026-12-10: Sololá y Quetzaltenango «no los dejes fuera»).
- **P4 · Un traje, su pueblo.** El personaje con el traje de un pueblo aparece solo cuando la voz o el lugar son ese
  pueblo (`personaje.solo_si`): se trata como un geodato. Para gente sin pueblo dicho, los personajes por papel.
- **P5 · De diario, no de fiesta**, salvo que el personaje diga otra cosa en su nombre: lo ceremonial se verifica y se
  dibuja aparte.
- **P6 · Rostro mínimo, nunca una persona real.** Los personajes llevan ojos, cejas, nariz y labios simples (`rostro: 1`
  en la paleta; usuario, 2026-12-10) y ninguno se parece a nadie. `persona` y `mujer` siguen sin rostro.
- **P7 · Ningún color escrito.** Los módulos y los kits nombran colores de la paleta (`MAQ.FORMA.color(ctx, "rojo")`);
  en `dia`, `color`, `contorno` y `voxel` salen reales y en `noche` y `plano` se llevan a los tonos del estilo.

## Cómo está hecho

- **Kits** (`video/maqueta/kits/`): código que varios módulos comparten. Una ficha los pide con `"kits": [...]`;
  `maqueta3d.modulos_de` los copia antes que los módulos y pasan el mismo lint. La paleta llega al motor en
  `estilo_cfg.personajes` (solo en la maqueta que dibuja un tipo con kits).
- **`forma`**: `malla(T, anillos, op)` tornea un tubo de sección elíptica por unos anillos (un torso, una manga, una
  falda, el lomo de un jaguar), con normales suaves, tapas, paños abiertos (`arco`) y color por celda (`motivo`).
- **`tela`**: los motivos de un tejido, celda a celda, sin texturas: `franjas`, `rayas`, `cuadros`, `jaspe`, `rombos`,
  `zigzag`, `porAltura`, `porVuelta`, `motas`, `rosetas`.
- **`figura`**: `MAQ.FIGURA.crear(receta)` → un objeto con el **esqueleto y las poses de `persona`** (por eso la ficha
  lleva `"usa": ["persona", "bicicleta"]`). Complexiones (`hombre`, `mujer`, `robusto`, `robusta`, `anciano`,
  `anciana`, `nino`, `nina`), peinados y prendas (`camisa`, `pantalon`, `falda`, `huipil`, `faja`, `cinturon`,
  `delantal`, `calzado`, `sombrero`, `gorra`, `casco`, `chaleco`, `corbata`, `lentes`, `estetoscopio`, `morral`,
  `canasto`, `rebozo`, `cinta`, `mochila` de viaje grande o mediana); lo propio de un traje va en `extra`. Pose
  `agarrado` (m849): de pie, en una escalerilla o un costado, con las dos manos arriba (`alcance`, `alto`); `sentado` con
  `sobre_mochila: 1` se sienta en su mochila tumbada.
- **`gente`**: `MAQ.GENTE.flota(ctx, reparto, n, op)` → la gente de una pieza con tipos mezclados (una `ctx.flota` por
  tipo; lo no cargado cae en `persona`). Lo usan `trenbestia`, `trailerhacinado` y `orillabalsas` (`personajes`, por
  defecto sí) y `sierravalles` y `vallafrontera` (`personajes: true`; por defecto como antes).
- **`fauna` (aves)**: `MAQ.FAUNA.ave(plan)` → tronco, cuello, cabeza con pico, alas que se pliegan de canto, cola y patas
  de dos tramos, con las poses `posado`, `caminar`, `comer` y `volar`; el plumaje y el pico son motivos por zona.
- **`fauna`**: `MAQ.FAUNA.cuadrupedo(plan)` → tronco, cuello, cabeza (la genérica: largo, ancho, hocico, orejas, cuernos;
  o una función propia), cuatro patas de dos tramos y cola de tres, con las poses `quieto`, `caminar`, `trotar`, `comer` y
  `echado`. Con `tintes`, el pelaje liso toma el color de la instancia. Un animal **doméstico** es genérico (sin raza
  afirmada) y no lleva ficha; uno **silvestre** lleva la suya verificada (medidas, forma y color) en `trajes/`.
- **El motor** (`video/maqueta/motor.js`, `geoObjeto` y `flota`) acepta en una parte `suave` (conserva sus normales),
  `porVertice` (el color de cada vértice) y `tinte3` (el tercer color de la instancia, `variantes3`). Sin esas
  banderas dibuja lo de siempre: los videos entregados no cambian.

## Añadir un personaje

1. Si lleva el traje de un pueblo, es maya clásico o es un animal: investiga y escribe su ficha en
   `design/personajes/trajes/<id>.json` (guarda cada página con `historia.py leer` y cada foto de referencia en
   `sesiones/_descargas/personajes/<id>/`; al repo van solo la URL, la cita, el autor y la licencia).
2. Escribe `video/maqueta/objetos/<tipo>.js` (la receta) y `<tipo>.json` (la ficha, con `kits` y `personaje: {grupo,
   traje, solo_si}`), dibujando solo lo verificado.
3. `python3 scripts/maqueta_modulo.py check objetos/<tipo> --oficio 2` y luego `registrar`.
4. `python3 scripts/personajes.py hoja --tipos <tipo> --rostro ambos` y mira la hoja; el usuario aprueba cada ola.
5. `python3 scripts/personajes.py reparto` y `python3 scripts/pruebas/personajes.py`.

## Pendiente (iteraciones)

Pliegues de la ropa; poses nuevas (correr, tejer, tortear, cargar con mecapal; m809); la pose
una versión ligera para multitudes y abrir la pieza `pueblo` a estos personajes (hoy solo admite
`persona` y `casa`); el respaldo de plumas, la capa y el cetro del gobernante (verificados como pieza, sin color
documentado); el morral de Todos Santos (sin verificar).
