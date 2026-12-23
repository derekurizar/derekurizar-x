# La maqueta dentro de una mesa

A veces el lugar es la información: una ruta entre dos sitios, una cuenca, qué tan lejos queda algo. Para esas mesas
puedes pedir un render 3D: el relieve real con sus pueblos y una cámara que vuela mientras la voz cuenta. Es la única
pieza donde la cámara se mueve.

- **Úsala** cuando la voz de la mesa nombra ≥ 2 lugares o un recorrido, y verlos en su sitio explica la oración. Tu
  digesto dice, por set, qué lugares nombra la voz (con su id) y los estilos.
- **También para un mecanismo que se mueve** (cómo se forma una cola, cómo se llena un embalse): una maqueta de
  escala `esquema`, un mundo genérico sin geografía real, con el aviso «Esquema». En /explica, mira si el editor dejó
  `maqueta_sugerida` en `encuadre.json`.
- **No la uses** para ubicar un solo lugar (pieza `lugar`), para adornar, en un tablero, en el gancho, ni donde hay
  una foto, un recorte o un documento que pruebe lo que se dice: la maqueta no cuenta como archivo real.
- ≤ 2 por video, del mismo `estilo`, en una mesa de 5–24 s.

El vocabulario (piezas y eventos con sus parámetros) se pide por escala: `python3 scripts/maqueta3d.py catalogo --para
realizador --escala pais|ciudad|esquema`.

```json
{"escenas": ["e5"], "titulo": "De la capital al puerto",
 "maqueta": {"set": "guatemala", "estilo": "noche", "protagonista": "ruta",
  "piezas": [{"id": "ruta", "tipo": "ruta", "lugares": ["guatemala", "escuintla"]}, {"id": "pueblos", "tipo": "luces", "lugares": "todos"},
             {"id": "frontera", "tipo": "frontera"}],
  "camara": [{"mira": "guatemala", "dist_km": 420, "azimut": 0, "elevacion": 55},
             {"dice": "hasta Escuintla", "mira": "escuintla", "dist_km": 160, "azimut": -15, "elevacion": 40}],
  "eventos": [{"dice": "hasta Escuintla", "tipo": "resaltar", "lugar": "escuintla", "dur": 2.0}],
  "marcas": [{"dice": "Escuintla", "lugar": "escuintla", "texto": "Escuintla"}]},
 "golpes": [{"tipo": "cifra", "dice": "sesenta kilómetros", "valor": "60 km", "rotulo": "de carretera"}]}
```

- **Lo que se ve es lo que la voz dice.** Cada oración de la mesa trae una entrada: la cámara que llega a un lugar
  (su `dice` es el nombre del lugar), un evento o una marca. Ningún hueco de más de 6 s.
- **Cámara**: la primera clave va sin `dice` (el encuadre con que abre: de lejos, que se reconozca la región); las
  demás, con el `dice` en el que llegan. Dos o tres claves bastan; un cierre con `"al": "fin"` deja un acercamiento
  lento. El gate frena los vuelos bruscos y dice cuánto.
- **Marcas**: una por lugar que la voz nombra, con el nombre como se dice; `sub` para lo que es («Puerto»). Sin
  números que la voz no diga.
- **Piezas y eventos**: solo los del vocabulario. Lo habitual: `resaltar` un lugar cuando la voz llega a él.
- **Golpes encima**: ≤ 3, uno a la vez y chicos (la `cifra` o la `fecha` que la voz dice). El `titulo` de la mesa es
  el golpe de arriba; la maqueta no lleva titulares propios.
- **Si falta una pieza en el vocabulario**, no la inventes: cuenta esa oración con piezas de la mesa y deja un brief
  `{"motor": "maqueta", tipo_sugerido, clase (pieza|evento|objeto), escala, que_se_ve, parametros, frase, similares}`.
  Antes corre `python3 scripts/maqueta_modulo.py similares "<lo que tiene que verse>"` y pon lo que salió en
  `similares`, o usa uno de esos y no pidas brief.

Sus reglas: `python3 scripts/video.py reglas MV15 MV16 MV17 MV18 MV19`.
