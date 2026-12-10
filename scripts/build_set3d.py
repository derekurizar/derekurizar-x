#!/usr/bin/env python3
"""Arma un «set 3D»: los geodatos de un territorio para la maqueta que vuela (/video-3d).

uso:
  python3 scripts/build_set3d.py guatemala            baja (con caché) y escribe design/sets3d/guatemala/
  python3 scripts/build_set3d.py guatemala --check    revisa el set ya escrito (sin red); 0 ok · 1 falla
  python3 scripts/build_set3d.py guatemala --capa lugares   rehace solo una capa (relieve|fallas|frontera|lugares|rios|lagos|carreteras|divisiones)
  python3 scripts/build_set3d.py guatemala --capa rios_extra   suma a rios.json los ríos de otro país (`rios_extra`: Belice)
  python3 scripts/build_set3d.py norte                Guatemala + México + el sur de EE. UU. (escala pais, ≈ 2.2 km por celda)
  python3 scripts/build_set3d.py capital              un set de ciudad (escala «ciudad»): design/sets3d/capital/
  python3 scripts/build_set3d.py capital --capa niveles     marca puentes y niveles (bridge/layer de OSM) en calles.json
  python3 scripts/build_set3d.py capital-norte        el norte de la capital (zonas 1, 2, 5, 6 y 17): los barrancos y el puente Belice
  python3 scripts/build_set3d.py cayala               Ciudad Cayalá y su entorno (zonas 15 y 16, ≈ 3.8 × 3.7 km)
  python3 scripts/build_set3d.py --lista              los sets que sabe armar, con su escala

Dos tipos de set (la ESCALA del mundo que los usa, `mundo.escala` del maqueta.json; fuente.json → escala):
  pais    un territorio grande en km (relieve a zoom 8, ≈ 0.7 km por celda). Capas:
    relieve.png + relieve.json   malla de alturas (Mapzen Terrain Tiles, formato terrarium; R = byte alto, G = byte bajo
                                 de «metros + desfase»; PNG sin perfil de color, filtro «Up»)
    fallas.json                  trazos de GEM Global Active Faults dentro de la caja (CC BY-SA 4.0)
    frontera.json                contorno del país y bordes de los vecinos dentro de la caja (Natural Earth 1:50m,
                                 design/mapas/paises-50m.json)
    lugares.json                 cabeceras, ciudades y pueblos de OpenStreetMap (Overpass, ODbL) con un peso para la luz
    rios.json                    los ríos principales del país (OSM waterway=river con nombre, cauces de ≥ 45 km y los de la
                                 frontera), cosidos y simplificados: id, nombre, km, orden (1 = ≥ 150 km) y lineas en lon/lat
    lagos.json                   los lagos y lagunas grandes (OSM natural=water con nombre, ≥ 2.5 km²): id, nombre, km2 y
                                 anillos (el contorno exterior) en lon/lat
    carreteras.json              la red troncal (OSM highway=motorway|trunk → troncal, primary → primaria) por número de
                                 ruta (`ref`: CA-1, CA-9, RN-14…), sin el doble sentido: id, ref, nombre, clase, km y lineas
    divisiones.json              los 22 departamentos (GT01–GT22) y los 340 municipios («GTxx-<slug>») de geoBoundaries
                                 (CONRED y OCHA; CC BY 3.0 IGO), en lon/lat con un punto interior para el rótulo (pieza mapadato)
  ciudad  una caja de pocos km en metros (relieve a zoom 14, ≈ 15 m por celda). Coordenadas en METROS locales:
          x = (lon − lon0)·m_lon (este), y = (lat − lat0)·m_lat (norte), enteros; lon0/lat0/m_lon/m_lat en relieve.json →
          proyeccion (de ahí se recupera lon/lat). Capas de OpenStreetMap (Overpass, ODbL):
    relieve.png + relieve.json   como en pais, con `base_m` (la altura más baja de la caja: el suelo de la maqueta)
    calles.json                  calles por clase (autopista, primaria, secundaria, terciaria, residencial, peatonal) y las
                                 arterias con nombre de design/vias/<vias>.fuente.json (la misma consulta y caché de
                                 scripts/build_vias.py en sesiones/_descargas/vias/, ahora en metros y no en píxeles)
    edificios.json               polígonos simplificados con su altura: `height`, o `building:levels` × 3 m; sin dato,
                                 una altura modesta por defecto (marcados: `con_altura` cuenta los que traen dato)
    agua.json                    lagos y estanques (polígonos) y ríos (líneas)
    zonas.json                   parques y áreas verdes (polígonos, con su nombre si lo tienen)
    lugares.json                 los lugares de la receta de las vías, los nodos con nombre (barrios, zonas, hitos) y los
                                 `lugares_extra` del set: un lugar que es una VÍA y no un nodo (un puente), con el id de sus
                                 vías de OSM, la etiqueta que lo identifica, su largo y sus dos extremos
  fuente.json                    fuente, licencia, fecha de descarga y atribución de cada capa; `pie` y `pie_claves` (lo
                                 que el pie del video tiene que nombrar, M3D7)

Las descargas quedan en sesiones/_descargas/sets3d/<set>/ (caché: no se vuelve a bajar lo que ya está; Overpass se
reintenta con calma en varios espejos). El render del video nunca llama a la red: solo lee design/sets3d/<set>/.
Python stdlib; decodifica los PNG de los mosaicos con ffmpeg. Salida: 0 ok · 1 falla · 2 uso incorrecto.
"""
import argparse, contextlib, datetime, io, json, math, os, re, struct, subprocess, sys, time, unicodedata, urllib.parse, urllib.request, zlib

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AGENTE = "set3d-build/1.0 (stdlib urllib)"

SETS = {
    "guatemala": {
        "escala": "pais",
        "nombre": "Guatemala",
        # la caja es mucho mayor que el país: con Guatemala entera en cuadro (9:16 y 4:5) el mundo llega a los bordes
        # del lienzo (México, Belice, Honduras, El Salvador y el fondo de los dos mares), sin banda vacía
        "caja": {"lon_min": -95.0, "lon_max": -85.4, "lat_min": 11.4, "lat_max": 20.4},
        "ancho": 1440, "alto": 1350,         # celdas: 1/150 de grado ≈ 0.72 km
        "zoom": 8,                           # mosaicos terrarium: ≈ 182 px por grado
        "pais_id": "320", "pais_iso": "GT",
        # las 22 cabeceras: departamento → nombre del lugar en OpenStreetMap (y su id en el set)
        "cabeceras": {
            "Guatemala": ("Ciudad de Guatemala", "guatemala"), "El Progreso": ("Guastatoya", "guastatoya"),
            "Sacatepéquez": ("Antigua Guatemala", "antigua-guatemala"), "Chimaltenango": ("Chimaltenango", "chimaltenango"),
            "Escuintla": ("Escuintla", "escuintla"), "Santa Rosa": ("Cuilapa", "cuilapa"), "Sololá": ("Sololá", "solola"),
            "Totonicapán": ("Totonicapán", "totonicapan"), "Quetzaltenango": ("Quetzaltenango", "quetzaltenango"),
            "Suchitepéquez": ("Mazatenango", "mazatenango"), "Retalhuleu": ("Retalhuleu", "retalhuleu"),
            "San Marcos": ("San Marcos", "san-marcos"), "Huehuetenango": ("Huehuetenango", "huehuetenango"),
            "Quiché": ("Santa Cruz del Quiché", "santa-cruz-del-quiche"), "Baja Verapaz": ("Salamá", "salama"),
            "Alta Verapaz": ("Cobán", "coban"), "Petén": ("Flores", "flores"), "Izabal": ("Puerto Barrios", "puerto-barrios"),
            "Zacapa": ("Zacapa", "zacapa"), "Chiquimula": ("Chiquimula", "chiquimula"), "Jalapa": ("Jalapa", "jalapa"),
            "Jutiapa": ("Jutiapa", "jutiapa"),
        },
        # pueblos que deben existir aunque OSM los tenga como aldea (los nombra el piloto del terremoto de 1976)
        "obligatorios": ["Los Amates", "Gualán", "Quiriguá", "Puerto Barrios", "Mixco", "Tecpán Guatemala",
                         "San Martín Jilotepeque", "Chimaltenango", "Guastatoya", "Zacapa", "El Progreso", "Joyabaj",
                         "Patzicía", "San Pedro Sacatepéquez", "Antigua Guatemala"],
        "alias": {"tecpan-guatemala": "tecpan", "ciudad-de-guatemala": "guatemala"},
        # ríos (capa `rios`): cauces con nombre de ≥ rio_min_km; los de la frontera se piden por nombre (regex de Overpass)
        "rio_min_km": 45.0, "rio_hueco_km": 6.0, "rio_tol_km": 0.12, "rio_frontera_km": 8.0,
        "rios_frontera": ["Usumacinta", "Suchiate", "Sarst[uú]n", "Salinas", "Chixoy", "R[ií]o Dulce$", "Motagua", "R[ií]o Paz$", "Santa Isabel", "Canc[uú]en"],
        "rios_obligatorios": ["motagua", "usumacinta", "polochic", "chixoy", "pasion", "suchiate", "samala", "dulce"],
        # m416: ríos de otro país que una historia necesita (capa `rios_extra`: se suman a rios.json con su `pais`, sin rehacer
        # los del país): los de Belice que marcan las concesiones de 1783 y 1786 (Hondo, Belice/Belize, Sibún), hasta 18.6 N
        "rios_extra": [{"pais": "Belice", "caja": {"lon_min": -89.3, "lon_max": -87.4, "lat_min": 16.9, "lat_max": 18.6},
                        "nombres": ["Hondo", "Belize River", "R[ií]o Belice", "Sib[uú]n"],
                        "alias": {"belize-river": "belice", "belize": "belice", "sibun-river": "sibun"},
                        "obligatorios": ["hondo", "belice", "sibun"]}],
        # lagos (capa `lagos`): natural=water con nombre de ≥ lago_min_km2
        "lago_min_km2": 2.5, "lago_tol_km": 0.08,
        "lagos_alias": {"empresa-chixoy": "embalse-chixoy"},   # así se llama en OSM el embalse de la hidroeléctrica (el nombre no se toca)
        "lagos_obligatorios": ["atitlan", "izabal", "peten-itza", "amatitlan", "guija"],
        # carreteras (capa `carreteras`): las rutas centroamericanas que no pueden faltar
        "carretera_tol_km": 0.1,
        "carreteras_obligatorias": ["ca-1", "ca-2", "ca-9", "ca-13", "ca-14"],
    },
    # m406: el NORTE, Guatemala + México + la franja sur de EE. UU. a menor zoom (≈ 2.2 km por celda), para las rutas
    # migratorias y de comercio por tierra hasta la frontera norte. Guatemala sigue siendo el país del set (su contorno);
    # México, EE. UU. y los demás son vecinos. Solo relieve, fallas, frontera y lugares (las ciudades grandes de la caja y los
    # cruces de frontera); los ríos, lagos y carreteras del detalle son de Guatemala y están en su set.
    "norte": {
        "escala": "pais",
        "nombre": "Guatemala, México y el sur de Estados Unidos",
        "caja": {"lon_min": -118.5, "lon_max": -86.0, "lat_min": 12.5, "lat_max": 34.0},
        "ancho": 1625, "alto": 1075,         # celdas: 1/50 de grado ≈ 2.2 km
        "zoom": 6,                           # mosaicos terrarium: ≈ 45 px por grado
        "pais_id": "320", "pais_iso": "GT",
        "capas": ["relieve", "fallas", "frontera", "lugares"],
        "max_m": [4400, 5800],               # el Pico de Orizaba (5 636 m), suavizado a ≈ 4 700 m por las celdas de 2 km
        "fallas_obligatorias": ["Motagua Fault", "Polochic Fault"],
        "cabeceras": {"Guatemala": ("Ciudad de Guatemala", "guatemala"), "Quetzaltenango": ("Quetzaltenango", "quetzaltenango"),
                      "Huehuetenango": ("Huehuetenango", "huehuetenango"), "Petén": ("Flores", "flores"),
                      "San Marcos": ("San Marcos", "san-marcos"), "Izabal": ("Puerto Barrios", "puerto-barrios")},
        # lugares fuera de Guatemala: las ciudades (place=city) de la caja con ≥ min_poblacion y los cruces de frontera por nombre
        "lugares_caja": {"min_poblacion": 250000,
                         "nombres": ["Ciudad Tecún Umán", "Ciudad Hidalgo", "Tapachula", "La Mesilla", "Ciudad Cuauhtémoc", "El Ceibo",
                                     "Tenosique", "Ciudad Juárez", "El Paso", "Tijuana", "San Diego", "Nuevo Laredo", "Laredo",
                                     "Reynosa", "McAllen", "Matamoros", "Brownsville", "Piedras Negras", "Eagle Pass", "Nogales",
                                     "Mexicali", "Ciudad de México", "Houston", "Los Angeles", "Phoenix", "Tucson", "San Antonio"]},
        "obligatorios": ["Ciudad Tecún Umán", "La Mesilla", "Tapachula", "Ciudad Juárez", "Tijuana", "Nuevo Laredo", "Reynosa",
                         "Matamoros", "Piedras Negras", "Nogales", "Mexicali", "El Paso", "San Diego", "Laredo", "Brownsville",
                         "Ciudad de México", "Houston", "Phoenix"],
        "alias": {"ciudad-de-guatemala": "guatemala"},
    },
    # el centro de la capital: zonas 1, 2, 3, 4, 5, 8, 9, 10, 11, 13 y El Trébol (≈ 6.5 × 7.2 km). La receta de las vías
    # (design/vias/capital.fuente.json) cubre 26 × 34 km: a escala de ciudad, con calles residenciales y edificios, esa caja
    # pesaría decenas de MB; esta guarda el repositorio por debajo de 5 MB y tiene lo que una historia de la capital nombra
    "capital": {
        "escala": "ciudad",
        "nombre": "Ciudad de Guatemala (centro)",
        "caja": {"lon_min": -90.550, "lon_max": -90.490, "lat_min": 14.585, "lat_max": 14.650},
        "celda_m": 15,                       # relieve: ≈ 15 m por celda
        "zoom": 14,                          # mosaicos terrarium: ≈ 9 m por píxel
        "vias": "capital",                   # design/vias/<vias>.fuente.json: arterias y lugares (y su caché de Overpass)
        "altura_defecto_m": 6.0,             # un edificio sin `height` ni `building:levels`: dos pisos
        "m_por_nivel": 3.0,
        "edificio_min_m2": 15,
        "lugares_obligatorios": ["capital", "el-trebol"],
        # arterias con nombre que la receta de las vías no trae (m353): se arman de los tramos de la capa calles con esos
        # nombres (su eje, sin red): `--capa arterias` las rehace sobre el calles.json ya escrito
        "arterias_calles": [{"id": "reforma", "nombre": "Avenida La Reforma", "nombres": ["Avenida Reforma"], "clases": ["primaria"]}],
    },
    # m503: el NORTE de la capital (≈ 6.5 × 7.2 km): el centro histórico al oeste y, hacia el este, los barrancos del río Las
    # Vacas con el puente Belice (CA-9 Norte, zona 6), que `capital` deja fuera (termina en lon −90.49); llega a las zonas 5
    # y 17. Es un set APARTE y no una caja más grande: ampliar `capital` movería su origen (el centro de la caja) y su altura
    # base (`base_m`, el punto más bajo) en las maquetas ya entregadas. Las dos cajas se traslapan entre lon −90.515 y −90.49
    # (zonas 1, 2 y 5). El puente queda hacia el centro (a ≈ 40 m del eje norte-sur y ≈ 370 m al sur del centro), con el
    # barranco entero y sus dos estribos. De la receta de vías solo pasa por aquí la arteria `atlantico`, que empieza en el
    # estribo oeste del puente (ahí empieza el nombre «Ruta al Atlántico» en OSM) y sigue 3.9 km al este.
    "capital-norte": {
        "escala": "ciudad",
        "nombre": "Ciudad de Guatemala (norte: barrancos y puente Belice)",
        "caja": {"lon_min": -90.515, "lon_max": -90.455, "lat_min": 14.620, "lat_max": 14.685},
        "celda_m": 15,
        "zoom": 14,
        "vias": "capital",                   # la misma receta de vías: trae la arteria `atlantico` (la CA-9 Norte)
        "altura_defecto_m": 6.0,
        "m_por_nivel": 3.0,
        "edificio_min_m2": 15,
        "lugares_obligatorios": ["puente-belice"],
        # un lugar que es una VÍA y no un nodo: su punto sale de la geometría de sus vías de OSM (no de una coordenada escrita).
        # Verificado en Overpass el 2026-11-30 (sesiones/_descargas/sets3d/capital-norte/overpass_puente_belice.json): las dos
        # calzadas de la Ruta al Atlántico (highway = trunk, ref = CA-9 Nor), bridge = yes, layer = 1, 248 m cada una
        "lugares_extra": [{"id": "puente-belice", "nombre": "Puente Belice", "clase": "puente", "osm_vias": [65624266, 65624269],
                           "etiqueta": ["bridge:name", "Puente Belice"]}],
    },
    # El SUR-ORIENTE de la capital (zonas 4, 9, 10, 13, 14, 15 y 16 enteras, ≈ 10.2 × 8.4 km): la plantilla express «alerta»
    # (2026-12-05) enciende las zonas 4, 9, 10 y 16 y la 16 llega a lon −90.445, fuera de `capital` (termina en −90.49).
    # Set aparte por la misma razón que capital-norte (ampliar `capital` movería las maquetas entregadas). Caja calculada
    # de los límites admin_level 10 de OSM (sesiones/video3d-capital-zonas-en-espiral/osm_zonas_limites.json) con ≈ 500 m
    # de margen. Es el doble de área que `capital`: celda de 20 m y edificios desde 40 m² para no pasar de ≈ 5 MB.
    "capital-oriente": {
        "escala": "ciudad",
        "nombre": "Ciudad de Guatemala (sur-oriente: zonas 4, 9, 10, 14, 15 y 16)",
        "caja": {"lon_min": -90.535, "lon_max": -90.440, "lat_min": 14.570, "lat_max": 14.646},
        "celda_m": 20,
        "zoom": 14,
        "vias": "capital",
        "altura_defecto_m": 6.0,
        "m_por_nivel": 3.0,
        "edificio_min_m2": 40,
        "lugares_obligatorios": [],
    },
    # Ciudad Cayalá y su entorno (zonas 15 y 16, ≈ 3.8 × 3.7 km): el barrio de Cayalá (Nominatim, place=quarter, centro
    # 14.6110, −90.4858; consultado el 2026-12-04), el bulevar Rafael Landívar, Vista Hermosa y los barrancos que lo rodean.
    # Queda al este de `capital` (que termina en lon −90.49). Set aparte por la misma razón que capital-norte. Caja más chica
    # que las otras dos: aquí se mira de cerca, calle por calle y edificio por edificio.
    "cayala": {
        "escala": "ciudad",
        "nombre": "Ciudad Cayalá y su entorno (zonas 15 y 16)",
        "caja": {"lon_min": -90.505, "lon_max": -90.467, "lat_min": 14.594, "lat_max": 14.628},
        "celda_m": 15,
        "zoom": 14,
        "vias": "capital",
        "altura_defecto_m": 6.0,
        "m_por_nivel": 3.0,
        "edificio_min_m2": 15,
        "lugares_obligatorios": [],
    },
}
DESFASE_M = 8000      # la altura se guarda como metros + DESFASE (el fondo del mar llega a −8000: la fosa se ve)
URL_RELIEVE = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
URL_FALLAS = "https://raw.githubusercontent.com/GEMScienceTools/gem-global-active-faults/master/geojson/gem_active_faults_harmonized.geojson"
URLS_OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]


def slug(s):
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def bajar(url, destino, datos=None, intentos=3):
    """Descarga con caché: si `destino` ya existe no toca la red."""
    if os.path.exists(destino) and os.path.getsize(destino) > 0:
        return destino
    os.makedirs(os.path.dirname(destino), exist_ok=True)
    ultimo = None
    for i in range(intentos):
        try:
            req = urllib.request.Request(url, data=datos, headers={"User-Agent": AGENTE})
            with urllib.request.urlopen(req, timeout=180) as r:
                cuerpo = r.read()
            with open(destino + ".tmp", "wb") as f:
                f.write(cuerpo)
            os.replace(destino + ".tmp", destino)
            return destino
        except Exception as e:  # red: se reintenta
            ultimo = e
            time.sleep(2 + 3 * i)
    raise RuntimeError("no se pudo bajar %s: %s" % (url, ultimo))


# ---------- PNG (escritura y lectura propias: RGB de 8 bits, filtro Up) ----------
def png_escribir(ruta, ancho, alto, filas_rgb):
    """filas_rgb: lista de `alto` bytes de 3·ancho. Filtro 2 (Up) en todas las filas; sin perfil de color."""
    def trozo(tipo, datos):
        c = struct.pack(">I", len(datos)) + tipo + datos
        return c + struct.pack(">I", zlib.crc32(tipo + datos) & 0xFFFFFFFF)
    crudo = bytearray()
    previa = bytes(3 * ancho)
    for fila in filas_rgb:
        crudo.append(2)
        crudo += bytes((a - b) & 255 for a, b in zip(fila, previa))
        previa = fila
    with open(ruta, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n" + trozo(b"IHDR", struct.pack(">IIBBBBB", ancho, alto, 8, 2, 0, 0, 0))
                + trozo(b"IDAT", zlib.compress(bytes(crudo), 9)) + trozo(b"IEND", b""))


def png_leer(ruta):
    """→ (ancho, alto, filas) de un PNG escrito por png_escribir (RGB 8 bits, filtros 0 o 2)."""
    with open(ruta, "rb") as f:
        d = f.read()
    assert d[:8] == b"\x89PNG\r\n\x1a\n", "no es PNG"
    p, idat, ancho, alto = 8, b"", 0, 0
    while p < len(d):
        n, tipo = struct.unpack(">I", d[p:p + 4])[0], d[p + 4:p + 8]
        if tipo == b"IHDR":
            ancho, alto, bits, color = struct.unpack(">IIBB", d[p + 8:p + 18])
            assert bits == 8 and color == 2, "PNG: se espera RGB de 8 bits"
        elif tipo == b"IDAT":
            idat += d[p + 8:p + 8 + n]
        p += 12 + n
    crudo = zlib.decompress(idat)
    paso = 3 * ancho + 1
    filas, previa = [], 0
    m7 = int.from_bytes(b"\x7f" * (3 * ancho), "big")
    m8 = int.from_bytes(b"\x80" * (3 * ancho), "big")
    for y in range(alto):
        filtro = crudo[y * paso]
        v = int.from_bytes(crudo[y * paso + 1:(y + 1) * paso], "big")
        if filtro == 2:   # suma byte a byte sin acarreo entre bytes
            v = ((v & m7) + (previa & m7)) ^ ((v ^ previa) & m8)
        elif filtro != 0:
            raise AssertionError("PNG: filtro %d no soportado" % filtro)
        previa = v
        filas.append(v.to_bytes(3 * ancho, "big"))
    return ancho, alto, filas


def decodificar_png_rgb(ruta):
    """Un PNG cualquiera → (ancho, alto, bytes RGB) con ffmpeg."""
    info = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height",
                           "-of", "csv=p=0", ruta], capture_output=True, text=True, check=True).stdout.strip().split(",")
    crudo = subprocess.run(["ffmpeg", "-v", "error", "-i", ruta, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                           capture_output=True, check=True).stdout
    w, h = int(info[0]), int(info[1])
    assert len(crudo) == w * h * 3, "ffmpeg devolvió %d bytes para %s" % (len(crudo), ruta)
    return w, h, crudo


# ---------- relieve ----------
def mosaico_xy(lon, lat, z):
    n = 2 ** z
    x = (lon + 180.0) / 360.0 * n
    y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    return x, y


def capa_relieve(sid, S, cache, salida):
    c, z = S["caja"], S["zoom"]
    x0, y0 = mosaico_xy(c["lon_min"], c["lat_max"], z)
    x1, y1 = mosaico_xy(c["lon_max"], c["lat_min"], z)
    tx0, tx1, ty0, ty1 = int(x0), int(x1), int(y0), int(y1)
    print("relieve: %d mosaicos z%d (x %d–%d, y %d–%d)" % ((tx1 - tx0 + 1) * (ty1 - ty0 + 1), z, tx0, tx1, ty0, ty1))
    mos = {}
    for ty in range(ty0, ty1 + 1):
        for tx in range(tx0, tx1 + 1):
            ruta = bajar(URL_RELIEVE.format(z=z, x=tx, y=ty), os.path.join(cache, "terrarium", "%d_%d_%d.png" % (z, tx, ty)))
            w, h, rgb = decodificar_png_rgb(ruta)
            assert (w, h) == (256, 256)
            mos[(tx, ty)] = rgb

    def altura_px(px, py):   # píxel global (entero) → metros
        tx, ty = px >> 8, py >> 8
        tx, ty = min(max(tx, tx0), tx1), min(max(ty, ty0), ty1)
        i = (((py - (ty << 8)) & 255) * 256 + ((px - (tx << 8)) & 255)) * 3
        m = mos[(tx, ty)]
        return m[i] * 256 + m[i + 1] + m[i + 2] / 256.0 - 32768.0

    W, H = S["ancho"], S["alto"]
    filas, hmin, hmax = [], 1e9, -1e9
    alturas = []
    for j in range(H):   # fila 0 = norte; la celda (i, j) es el centro de su casilla
        lat = c["lat_max"] - (j + 0.5) / H * (c["lat_max"] - c["lat_min"])
        fy = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * (2 ** z) * 256 - 0.5
        py = int(math.floor(fy)); wy = fy - py
        fila = bytearray(3 * W)
        for i in range(W):
            lon = c["lon_min"] + (i + 0.5) / W * (c["lon_max"] - c["lon_min"])
            fx = (lon + 180.0) / 360.0 * (2 ** z) * 256 - 0.5
            px = int(math.floor(fx)); wx = fx - px
            a = (altura_px(px, py) * (1 - wx) + altura_px(px + 1, py) * wx) * (1 - wy) + \
                (altura_px(px, py + 1) * (1 - wx) + altura_px(px + 1, py + 1) * wx) * wy
            v = int(round(min(max(a, -DESFASE_M), 60000) + DESFASE_M))
            fila[3 * i], fila[3 * i + 1] = v >> 8, v & 255
            alturas.append(v - DESFASE_M)
            hmin, hmax = min(hmin, v - DESFASE_M), max(hmax, v - DESFASE_M)
        filas.append(bytes(fila))
    png_escribir(os.path.join(salida, "relieve.png"), W, H, filas)
    lon0, lat0 = (c["lon_min"] + c["lon_max"]) / 2, (c["lat_min"] + c["lat_max"]) / 2
    # muestras para comprobar en el navegador que la imagen se leyó sin conversión de color
    muestras = [[i, j, alturas[j * W + i]] for (i, j) in ((W // 7, H // 5), (W // 2, H // 2), (W * 3 // 4, H // 3), (W // 3, H * 4 // 5), (W - 5, 4))]
    meta = {
        "set": sid, "archivo": "relieve.png", "ancho": W, "alto": H, "caja": c, "desfase_m": DESFASE_M,
        "codificacion": "altura_m = R*256 + G - desfase_m; fila 0 = norte; la celda es el centro de su casilla",
        "min_m": hmin, "max_m": hmax,
        # proyección local de la maqueta (km): x = (lon - lon0) * km_lon (este), y = (lat - lat0) * km_lat (norte)
        "proyeccion": {"lon0": lon0, "lat0": lat0, "km_lon": round(111.320 * math.cos(math.radians(lat0)), 4), "km_lat": 110.574},
        "muestras": muestras,
    }
    if S.get("escala") == "ciudad":   # la ciudad va en metros: x = (lon − lon0)·m_lon, y = (lat − lat0)·m_lat; el suelo es base_m
        meta["proyeccion"].update({"m_lon": round(111320.0 * math.cos(math.radians(lat0)), 2), "m_lat": 110574.0})
        meta["base_m"] = hmin
    with open(os.path.join(salida, "relieve.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    print("relieve: %d×%d celdas, de %d a %d m, %d KB" % (W, H, hmin, hmax, os.path.getsize(os.path.join(salida, "relieve.png")) // 1024))
    return {"fuente": "Mapzen Terrain Tiles (AWS Open Data), formato terrarium, zoom %d" % z,
            "url": "https://registry.opendata.aws/terrain-tiles/",
            "licencia": "Datos abiertos; atribución según la fuente de cada mosaico (SRTM, GMTED2010, ETOPO1 y otros)",
            "atribucion": "Relieve: Mapzen Terrain Tiles"}


# ---------- fallas ----------
def capa_fallas(sid, S, cache, salida):
    c = S["caja"]
    ruta = bajar(URL_FALLAS, os.path.join(os.path.dirname(cache), "_comun", "gem_active_faults_harmonized.geojson"))
    with open(ruta, encoding="utf-8") as f:
        G = json.load(f)
    dentro = lambda p: c["lon_min"] <= p[0] <= c["lon_max"] and c["lat_min"] <= p[1] <= c["lat_max"]
    trazos, sin_nombre = [], 0
    for ft in G["features"]:
        g, p = ft.get("geometry") or {}, ft.get("properties") or {}
        lineas = [g["coordinates"]] if g.get("type") == "LineString" else g.get("coordinates", []) if g.get("type") == "MultiLineString" else []
        for ln in lineas:
            # se recorta a la caja: se conservan los tramos seguidos que caen dentro
            tramo = []
            for pt in ln + [None]:
                if pt is not None and dentro(pt):
                    tramo.append([round(pt[0], 5), round(pt[1], 5)])
                else:
                    if len(tramo) >= 2:
                        nombre = (p.get("name") or "").strip()
                        if not nombre:
                            sin_nombre += 1
                        trazos.append({"nombre": nombre, "tipo": (p.get("slip_type") or "").strip(),
                                       "catalogo": p.get("catalog_name") or "", "id_gem": p.get("catalog_id") or p.get("ogc_fid"),
                                       "puntos": tramo})
                    tramo = []
    trazos.sort(key=lambda t: (t["nombre"] or "~", t["puntos"][0][0]))
    nombres = {}
    for t in trazos:
        if t["nombre"]:
            n = nombres.setdefault(t["nombre"], {"trazos": 0, "km": 0.0, "tipo": t["tipo"]})
            n["trazos"] += 1
            n["km"] += sum(dist_km(a, b) for a, b in zip(t["puntos"], t["puntos"][1:]))
    for n in nombres.values():
        n["km"] = round(n["km"], 1)
    with open(os.path.join(salida, "fallas.json"), "w", encoding="utf-8") as f:
        json.dump({"set": sid, "nombres": nombres, "trazos": trazos}, f, ensure_ascii=False, separators=(",", ":"))
    print("fallas: %d trazos (%d sin nombre), %d nombres: %s" % (len(trazos), sin_nombre, len(nombres), ", ".join(sorted(nombres))))
    return {"fuente": "GEM Global Active Faults Database (Styron y Pagani, 2020), capa armonizada", "url": URL_FALLAS,
            "licencia": "CC BY-SA 4.0", "atribucion": "Fallas: GEM (CC BY-SA 4.0)"}


def dist_km(a, b):
    la = math.radians((a[1] + b[1]) / 2)
    return math.hypot((b[0] - a[0]) * 111.320 * math.cos(la), (b[1] - a[1]) * 110.574)


# ---------- frontera ----------
NOMBRES_PAIS = {"484": "México", "084": "Belice", "340": "Honduras", "222": "El Salvador", "558": "Nicaragua",
                "188": "Costa Rica", "320": "Guatemala", "840": "Estados Unidos"}


def capa_vecinos(T, g_pais, caja, arco):
    """Los bordes de los países que caen en la caja, sin los del país del set (ya están en `anillos`): cada arco de
    Natural Earth una sola vez (el que comparten México y Belice no se dibuja dos veces), recortado a la caja en tramos
    seguidos. Incluye la costa de los vecinos: sin ella, un borde terrestre suelto no se entiende."""
    def idx(i):
        return i if i >= 0 else ~i

    def arcos_de(g):
        pols = [g["arcs"]] if g["type"] == "Polygon" else g["arcs"]
        return {idx(i) for pol in pols for r in pol for i in r}

    dentro = lambda p: caja["lon_min"] <= p[0] <= caja["lon_max"] and caja["lat_min"] <= p[1] <= caja["lat_max"]
    propios, vistos, lineas, paises = arcos_de(g_pais), set(), [], []
    for g in T["objects"]["countries"]["geometries"]:
        if g is g_pais or g.get("type") not in ("Polygon", "MultiPolygon"):
            continue
        n = 0
        for i in sorted(arcos_de(g) - propios - vistos):
            vistos.add(i)
            tramo = []
            for p in arco(i):
                if dentro(p):
                    tramo.append(p)
                else:
                    if len(tramo) >= 2:
                        lineas.append(tramo); n += 1
                    tramo = []
            if len(tramo) >= 2:
                lineas.append(tramo); n += 1
        if n:
            paises.append(NOMBRES_PAIS.get(str(g.get("id")), g.get("properties", {}).get("name")))
    return {"paises": paises, "lineas": lineas}


def capa_frontera(sid, S, cache, salida):
    with open(os.path.join(RAIZ, "design", "mapas", "paises-50m.json"), encoding="utf-8") as f:
        T = json.load(f)
    sx, sy = T["transform"]["scale"]; ox, oy = T["transform"]["translate"]

    def arco(i):
        pts, x, y = [], 0, 0
        for dx, dy in T["arcs"][i if i >= 0 else ~i]:
            x += dx; y += dy
            pts.append([round(x * sx + ox, 5), round(y * sy + oy, 5)])
        return pts if i >= 0 else pts[::-1]

    def anillo(indices):
        pts = []
        for i in indices:
            a = arco(i)
            pts += a if not pts else a[1:]
        return pts

    geos = [g for g in T["objects"]["countries"]["geometries"] if str(g.get("id")) == S["pais_id"]]
    assert geos, "país %s no está en paises-50m.json" % S["pais_id"]
    g = geos[0]
    poligonos = [g["arcs"]] if g["type"] == "Polygon" else g["arcs"]
    anillos = [anillo(r) for pol in poligonos for r in pol]
    anillos.sort(key=len, reverse=True)
    vecinos = capa_vecinos(T, g, S["caja"], arco)
    with open(os.path.join(salida, "frontera.json"), "w", encoding="utf-8") as f:
        json.dump({"set": sid, "pais": g.get("properties", {}).get("name"), "anillos": anillos, "vecinos": vecinos},
                  f, ensure_ascii=False, separators=(",", ":"))
    print("frontera: %d anillo(s), %d puntos · vecinos: %s (%d líneas, %d puntos)"
          % (len(anillos), sum(map(len, anillos)), ", ".join(vecinos["paises"]),
             len(vecinos["lineas"]), sum(map(len, vecinos["lineas"]))))
    return {"fuente": "Natural Earth 1:50m (design/mapas/paises-50m.json)", "url": "https://www.naturalearthdata.com/",
            "licencia": "Dominio público", "atribucion": "Frontera: Natural Earth"}


# ---------- lugares ----------
def capa_lugares(sid, S, cache, salida):
    c = S["caja"]
    consulta = ('[out:json][timeout:120];area["ISO3166-1"="%s"][admin_level=2]->.a;'
                '(node(area.a)[place~"^(city|town)$"];node(area.a)[place~"^(village|suburb)$"][name~"^(%s)$"];);out body;'
                % (S["pais_iso"], "|".join(sorted(set(S["obligatorios"])))))
    destino = os.path.join(cache, "overpass_lugares.json")
    if not os.path.exists(destino):
        ultimo = None
        for url in URLS_OVERPASS:
            try:
                bajar(url, destino, datos=urllib.parse.urlencode({"data": consulta}).encode(), intentos=2)
                break
            except RuntimeError as e:
                ultimo = e
        else:
            raise ultimo
    with open(destino, encoding="utf-8") as f:
        R = json.load(f)
    LC = S.get("lugares_caja")
    if LC:   # m406: fuera del país, las ciudades grandes de la caja y los lugares que se piden por nombre (cruces de frontera)
        caja = "(%s,%s,%s,%s)" % (c["lat_min"], c["lon_min"], c["lat_max"], c["lon_max"])
        ruta2 = overpass('[out:json][timeout:180];(node[place="city"]%s;node[place~"^(city|town|village)$"][name~"^(%s)$"]%s;);out body;'
                         % (caja, "|".join(LC["nombres"]), caja), os.path.join(cache, "overpass_lugares_caja.json"))
        pedidos = {slug(n) for n in LC["nombres"]}
        with open(ruta2, encoding="utf-8") as f:
            ya = {e["id"] for e in R["elements"]}
            for e in json.load(f)["elements"]:
                t = e.get("tags", {})
                try:
                    pob = int(re.sub(r"[^0-9]", "", t.get("population", "")) or 0)
                except ValueError:
                    pob = 0
                if e["id"] not in ya and (pob >= LC.get("min_poblacion", 0) or slug(t.get("name:es") or t.get("name") or "") in pedidos
                                          or slug(t.get("name") or "") in pedidos):
                    R["elements"].append(e)
    orden = {"city": 0, "town": 1, "suburb": 2, "village": 3}
    nodos = []
    for e in R["elements"]:
        t = e.get("tags", {})
        nombre = t.get("name:es") or t.get("name")
        if not nombre or not (c["lon_min"] <= e["lon"] <= c["lon_max"] and c["lat_min"] <= e["lat"] <= c["lat_max"]):
            continue
        try:
            pob = int(re.sub(r"[^0-9]", "", t.get("population", "")) or 0)
        except ValueError:
            pob = 0
        nodos.append({"nombre": nombre, "lon": round(e["lon"], 5), "lat": round(e["lat"], 5), "clase": t.get("place"), "poblacion": pob,
                      "capital": t.get("capital") or "", "osm": e["id"]})
    cab = {slug(n): (dep, i) for dep, (n, i) in S["cabeceras"].items()}
    nodos.sort(key=lambda n: (orden.get(n["clase"], 9), -n["poblacion"], n["nombre"]))
    lugares, usados = {}, {}
    for n in nodos:
        s = slug(n["nombre"])
        dep = None
        if s in cab and cab[s][1] not in lugares:
            dep, s = cab[s][0], cab[s][1]
        else:
            s = S["alias"].get(s, s)
            if s in lugares:
                usados[s] = usados.get(s, 1) + 1
                s = "%s-%d" % (s, usados[s])
        # peso para la luz (0.2–1): por población si OSM la trae, si no por clase
        base = {"city": 0.62, "town": 0.36, "suburb": 0.3, "village": 0.22}.get(n["clase"], 0.2)
        if n["poblacion"] > 0:
            base = max(base, min(1.0, 0.16 + 0.14 * math.log10(max(n["poblacion"], 10)) - 0.2))
        if dep:
            base = max(base, 0.55)
        if s == "guatemala":
            base = 1.0
        lugares[s] = {"nombre": n["nombre"], "lon": n["lon"], "lat": n["lat"], "clase": n["clase"], "peso": round(base, 2)}
        if n["poblacion"]:
            lugares[s]["poblacion"] = n["poblacion"]
        if dep:
            lugares[s]["cabecera_de"] = dep
    with open(os.path.join(salida, "lugares.json"), "w", encoding="utf-8") as f:
        json.dump({"set": sid, "lugares": lugares}, f, ensure_ascii=False, indent=0, separators=(",", ":"))
    print("lugares: %d (%d cabeceras)" % (len(lugares), sum(1 for l in lugares.values() if l.get("cabecera_de"))))
    return {"fuente": "OpenStreetMap (Overpass API): nodos place=city|town del país y los pueblos del piloto",
            "url": "https://www.openstreetmap.org/copyright", "licencia": "ODbL 1.0",
            "atribucion": "Lugares: © OpenStreetMap"}


# ---------- agua y carreteras del país (OpenStreetMap): ríos, lagos y la red troncal ----------
# Tres capas de detalle para el MAPA (escala «pais»), en lon/lat como las fallas y la frontera. Salen de OpenStreetMap
# (Overpass, ODbL) dentro del país del set: Natural Earth 1:10m solo trae 3 lagos y una docena de ríos de Guatemala, y sus
# carreteras no llevan el número de ruta. Todo se cose (los tramos de OSM, de punta a punta), se simplifica
# (Douglas-Peucker en km) y se redondea a 4 decimales (≈ 11 m: la celda del relieve mide ≈ 720 m).
def area_pais(S):
    return 'area["ISO3166-1"="%s"][admin_level=2]->.a;' % S["pais_iso"]


def proyector_km(S):
    """lon, lat → (x, y) en km locales (la cuenta de relieve.json → proyeccion): para medir y simplificar."""
    c = S["caja"]
    lon0, lat0 = (c["lon_min"] + c["lon_max"]) / 2, (c["lat_min"] + c["lat_max"]) / 2
    kx = 111.320 * math.cos(math.radians(lat0))
    return lambda q: ((q[0] - lon0) * kx, (q[1] - lat0) * 110.574)


def largo_km(pts, xy):
    k = [xy(q) for q in pts]
    return sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(k, k[1:]))


def geo_osm(e):
    """La geometría de un way de Overpass (`out geom`) → [(lon, lat), …]."""
    return [(p["lon"], p["lat"]) for p in e.get("geometry") or [] if p]


def coser(tramos):
    """Tramos [(lon, lat), …] que comparten una punta (el mismo nodo de OSM) → polilíneas más largas. Voraz y
    determinista: cada polilínea crece por su cola y luego por su cabeza mientras haya un tramo sin usar que empiece o
    termine ahí. Un tramo cerrado queda como está."""
    tramos = [list(t) for t in tramos if len(t) >= 2]
    puntas = {}
    for i, t in enumerate(tramos):
        puntas.setdefault(t[0], []).append(i)
        puntas.setdefault(t[-1], []).append(i)
    usado, out = [False] * len(tramos), []

    def siguiente(p):
        for j in puntas.get(p, ()):
            if not usado[j]:
                return j
        return None

    for i in range(len(tramos)):
        if usado[i]:
            continue
        usado[i] = True
        linea = list(tramos[i])
        for cola in (True, False):
            while linea[0] != linea[-1]:
                j = siguiente(linea[-1] if cola else linea[0])
                if j is None:
                    break
                usado[j] = True
                t = tramos[j]
                if cola:
                    linea += (t if t[0] == linea[-1] else t[::-1])[1:]
                else:
                    linea = (t if t[-1] == linea[0] else t[::-1])[:-1] + linea
        out.append(linea)
    return out


def simplificar(pts, xy, tol_km):
    """Douglas-Peucker en km sobre puntos lon/lat → [[lon, lat], …] a 4 decimales, sin repetidos seguidos."""
    k = [xy(q) for q in pts]
    donde = {}
    for i, q in enumerate(k):       # dp devuelve los mismos puntos: de cada (x, y) a su índice (el primero que lo tenga)
        donde.setdefault(q, i)
    out = []
    for q in dp(k, tol_km):
        a = pts[donde[q]]
        r = [round(a[0], 4), round(a[1], 4)]
        if not out or out[-1] != r:
            out.append(r)
    return out


def simplificar_anillo(pol, xy, tol_km):
    """Un anillo (sin repetir el primer punto) → simplificado. Douglas-Peucker necesita dos puntas distintas: se parte
    en dos mitades por el punto más lejano del primero."""
    if len(pol) < 4:
        return [[round(q[0], 4), round(q[1], 4)] for q in pol]
    k = [xy(q) for q in pol]
    m = max(range(len(pol)), key=lambda i: (k[i][0] - k[0][0]) ** 2 + (k[i][1] - k[0][1]) ** 2)
    a, b = simplificar(pol[:m + 1], xy, tol_km), simplificar(pol[m:] + pol[:1], xy, tol_km)
    return a + b[1:-1]


def grupos_cercanos(lineas, xy, hueco_km):
    """Polilíneas → grupos de las que quedan a menos de `hueco_km` una de otra (punta contra cualquier vértice): un río
    cuyo trazo en OSM se corta en un embalse o en un tramo sin nombre sigue siendo un río; dos ríos del mismo nombre en
    lugares distintos, no. → lista de listas de índices."""
    K = [[xy(q) for q in ln] for ln in lineas]
    cajas = [(min(p[0] for p in k), min(p[1] for p in k), max(p[0] for p in k), max(p[1] for p in k)) for k in K]
    padre = list(range(len(K)))

    def raiz(i):
        while padre[i] != i:
            padre[i] = padre[padre[i]]
            i = padre[i]
        return i

    def cerca(a, b):
        ca, cb = cajas[a], cajas[b]
        if ca[0] - hueco_km > cb[2] or cb[0] - hueco_km > ca[2] or ca[1] - hueco_km > cb[3] or cb[1] - hueco_km > ca[3]:
            return False
        for u, v in ((a, b), (b, a)):
            for p in (K[u][0], K[u][-1]):
                if any(math.hypot(p[0] - q[0], p[1] - q[1]) <= hueco_km for q in K[v]):
                    return True
        return False

    for a in range(len(K)):
        for b in range(a + 1, len(K)):
            if raiz(a) != raiz(b) and cerca(a, b):
                padre[raiz(b)] = raiz(a)
    g = {}
    for i in range(len(K)):
        g.setdefault(raiz(i), []).append(i)
    return list(g.values())


def id_unico(base, usados):
    usados[base] = usados.get(base, 0) + 1
    return base if usados[base] == 1 else "%s-%d" % (base, usados[base])


def sin_prefijo(nombre, prefijos):
    """El id de un río o un lago: su nombre sin «Río», «Lago de»… («Lago de Atitlán» → atitlan)."""
    s = slug(nombre)
    for pre in prefijos:
        if s.startswith(pre + "-") and len(s) > len(pre) + 1:
            return s[len(pre) + 1:]
    return s


def cerca_del_pais(sid, S, salida, margen_km):
    """→ (prueba(q) «el punto lon/lat cae dentro del país o a ≤ margen_km de su borde», caja lon/lat del país con ese
    margen). El país es el contorno del set (frontera.json → anillos: la capa `frontera` va antes)."""
    with open(os.path.join(salida, "frontera.json"), encoding="utf-8") as f:
        anillos = json.load(f)["anillos"]
    xy = proyector_km(S)
    K = [[xy(q) for q in an] for an in anillos]
    lons, lats = [q[0] for an in anillos for q in an], [q[1] for an in anillos for q in an]
    g = margen_km / 105.0
    caja = (min(lons) - g, min(lats) - g, max(lons) + g, max(lats) + g)

    def prueba(q):
        if not (caja[0] <= q[0] <= caja[2] and caja[1] <= q[1] <= caja[3]):
            return False
        x, y = xy(q)
        for k in K:
            d2, adentro = 1e18, False
            for (ax, ay), (bx, by) in zip(k, k[1:] + k[:1]):
                if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / ((by - ay) or 1e-12) + ax:
                    adentro = not adentro
                dx, dy = bx - ax, by - ay
                h = min(1.0, max(0.0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy or 1e-12)))
                d2 = min(d2, (x - ax - dx * h) ** 2 + (y - ay - dy * h) ** 2)
            if adentro or d2 <= margen_km * margen_km:
                return True
        return False
    return prueba, caja


OSM_PAIS = {"url": "https://www.openstreetmap.org/copyright", "licencia": "ODbL 1.0"}
RIO_ORDEN_KM = (150.0, 70.0)        # orden 1: ≥ 150 km de cauce en el set · 2: ≥ 70 km · 3: el resto
PREFIJOS_RIO = ("rio-de-la", "rio-de-los", "rio-de-las", "rio-del", "rio-de", "rio-la", "rio-el", "rio-los", "rio-las", "rio", "riachuelo", "arroyo")
PREFIJOS_LAGO = ("lago-de", "lago", "laguna-de", "laguna-del", "laguna", "lagunas-de", "embalse-de", "embalse", "presa-de", "presa")


def capa_rios(sid, S, cache, salida):
    """Los ríos principales del país: los `waterway=river` con nombre, cosidos y agrupados por nombre y cercanía; se
    quedan los cauces de ≥ rio_min_km (y los obligatorios, midan lo que midan)."""
    c, xy = S["caja"], proyector_km(S)
    ruta = overpass('[out:json][timeout:300];' + area_pais(S) + 'way(area.a)["waterway"="river"]["name"];out tags geom;',
                    os.path.join(cache, "overpass_rios.json"))
    with open(ruta, encoding="utf-8") as f:
        els = {e["id"]: e for e in json.load(f)["elements"] if e.get("type") == "way"}
    # los ríos que SON la frontera (o la cruzan) no salen enteros de la consulta por área: se piden por nombre en la caja
    # del país y se recortan a «dentro del país o a ≤ rio_frontera_km de su borde»
    cerca_pais, caja_p = cerca_del_pais(sid, S, salida, S.get("rio_frontera_km", 8.0))
    propios = set(els)
    if S.get("rios_frontera"):
        ruta2 = overpass('[out:json][timeout:300];way["waterway"="river"]["name"~"%s"](%s,%s,%s,%s);out tags geom;'
                         % ("|".join(S["rios_frontera"]), caja_p[1], caja_p[0], caja_p[3], caja_p[2]), os.path.join(cache, "overpass_rios_frontera.json"))
        with open(ruta2, encoding="utf-8") as f:
            for e in json.load(f)["elements"]:
                if e.get("type") == "way":
                    els.setdefault(e["id"], e)
    dentro = lambda q: c["lon_min"] <= q[0] <= c["lon_max"] and c["lat_min"] <= q[1] <= c["lat_max"]
    alias, por_nombre = S.get("rios_alias", {}), {}
    for e in sorted(els.values(), key=lambda e: e["id"]):
        t = e.get("tags", {})
        nombre = (t.get("name:es") or t.get("name") or "").strip()
        if not nombre:
            continue
        base = sin_prefijo(nombre, PREFIJOS_RIO)
        base = alias.get(base, base)
        g = por_nombre.setdefault(base, {"nombres": {}, "tramos": []})
        g["nombres"][nombre] = g["nombres"].get(nombre, 0) + 1
        g["tramos"] += recortes(geo_osm(e), dentro if e["id"] in propios else cerca_pais)
    obligatorios = set(S.get("rios_obligatorios", []))
    rios, usados = [], {}
    cand = []
    for base in sorted(por_nombre):
        g = por_nombre[base]
        lineas = coser(g["tramos"])
        nombre = sorted(g["nombres"].items(), key=lambda kv: (-kv[1], kv[0]))[0][0]
        for grupo in grupos_cercanos(lineas, xy, S.get("rio_hueco_km", 6.0)):
            ls = [lineas[i] for i in grupo]
            cand.append((sum(largo_km(l, xy) for l in ls), base, nombre, ls))
    cand.sort(key=lambda k: (-k[0], k[1]))
    for km, base, nombre, ls in cand:
        primero = base not in usados
        if km < S.get("rio_min_km", 45.0) and not (primero and base in obligatorios):
            continue
        ls = [simplificar(l, xy, S.get("rio_tol_km", 0.12)) for l in sorted(ls, key=lambda l: -largo_km(l, xy)) if largo_km(l, xy) >= 1.5]
        ls = [l for l in ls if len(l) >= 2]
        if not ls:
            continue
        rios.append({"id": id_unico(base, usados), "nombre": nombre, "km": round(km, 1),
                     "orden": 1 if km >= RIO_ORDEN_KM[0] else 2 if km >= RIO_ORDEN_KM[1] else 3, "lineas": ls})
    with open(os.path.join(salida, "rios.json"), "w", encoding="utf-8") as f:
        json.dump({"set": sid, "formato": "lineas: [[[lon, lat], …], …] por río; orden 1 = ≥ %d km, 2 = ≥ %d km, 3 = el resto; km = cauce dentro del país" % RIO_ORDEN_KM,
                   "rios": rios}, f, ensure_ascii=False, separators=(",", ":"))
    print("rios: %d (%s) · %d puntos · %d KB · los más largos: %s"
          % (len(rios), ", ".join("orden %d: %d" % (o, sum(1 for r in rios if r["orden"] == o)) for o in (1, 2, 3)),
             sum(len(l) for r in rios for l in r["lineas"]), os.path.getsize(os.path.join(salida, "rios.json")) // 1024,
             ", ".join("%s %d km" % (r["id"], r["km"]) for r in rios[:8])))
    return dict(OSM_PAIS, fuente="OpenStreetMap (Overpass API): waterway=river con nombre dentro del país y los de su frontera, cauces de ≥ %d km" % S.get("rio_min_km", 45),
                atribucion="Ríos: © OpenStreetMap")


def capa_rios_extra(sid, S, cache, salida):
    """m416: los ríos de `rios_extra` (de otro país, por nombre y en su caja) → se suman a rios.json con su `pais` (los que
    ya traían ese `pais` se reemplazan; los del país del set no se tocan). Cosidos y simplificados como los demás."""
    xy = proyector_km(S)
    ruta_r = os.path.join(salida, "rios.json")
    with open(ruta_r, encoding="utf-8") as f:
        R = json.load(f)
    paises = {x["pais"] for x in S.get("rios_extra") or []}
    rios = [r for r in R["rios"] if r.get("pais") not in paises]
    usados = {}
    for r in rios:
        id_unico(r["id"], usados)
    nuevos, fuentes = [], []
    for k, X in enumerate(S.get("rios_extra") or []):
        c = X["caja"]
        ruta = overpass('[out:json][timeout:180];way["waterway"="river"]["name"~"%s"](%s,%s,%s,%s);out tags geom;'
                        % ("|".join(X["nombres"]), c["lat_min"], c["lon_min"], c["lat_max"], c["lon_max"]),
                        os.path.join(cache, "overpass_rios_extra_%d.json" % k))
        dentro = lambda q, c=c: c["lon_min"] <= q[0] <= c["lon_max"] and c["lat_min"] <= q[1] <= c["lat_max"]
        por_nombre = {}
        with open(ruta, encoding="utf-8") as f:
            for e in sorted((e for e in json.load(f)["elements"] if e.get("type") == "way"), key=lambda e: e["id"]):
                t = e.get("tags", {})
                nombre = (t.get("name:es") or t.get("name") or "").strip()
                if not nombre:
                    continue
                base = sin_prefijo(nombre, PREFIJOS_RIO)
                base = re.sub(r"-river$", "", base) if base.endswith("-river") and base[:-6] not in X.get("alias", {}) else base
                base = X.get("alias", {}).get(base, base)
                g = por_nombre.setdefault(base, {"nombres": {}, "tramos": []})
                g["nombres"][nombre] = g["nombres"].get(nombre, 0) + 1
                g["tramos"] += recortes(geo_osm(e), dentro)
        for base in sorted(por_nombre):
            g = por_nombre[base]
            lineas = coser(g["tramos"])
            ls = [simplificar(l, xy, S.get("rio_tol_km", 0.12)) for l in sorted(lineas, key=lambda l: -largo_km(l, xy)) if largo_km(l, xy) >= 1.5]
            ls = [l for l in ls if len(l) >= 2]
            if not ls:
                continue
            km = sum(largo_km(l, xy) for l in ls)
            nombre = sorted(g["nombres"].items(), key=lambda kv: (-kv[1], kv[0]))[0][0]
            nuevos.append({"id": id_unico(base, usados), "nombre": nombre, "km": round(km, 1), "pais": X["pais"],
                           "orden": 1 if km >= RIO_ORDEN_KM[0] else 2 if km >= RIO_ORDEN_KM[1] else 3, "lineas": ls})
        falta = [o for o in X.get("obligatorios", []) if o not in {r["id"] for r in nuevos}]
        if falta:
            raise RuntimeError("rios_extra (%s): OpenStreetMap no trajo %s (hay: %s)" % (X["pais"], ", ".join(falta), ", ".join(sorted(por_nombre)) or "ninguno"))
        fuentes.append("%s (%s)" % (X["pais"], ", ".join(r["nombre"] for r in nuevos if r["pais"] == X["pais"])))
    R["rios"] = rios + nuevos
    with open(ruta_r, "w", encoding="utf-8") as f:
        json.dump(R, f, ensure_ascii=False, separators=(",", ":"))
    print("rios_extra: %s · rios.json %d KB" % ("; ".join("%s %s %d km" % (r["pais"], r["id"], r["km"]) for r in nuevos), os.path.getsize(ruta_r) // 1024))
    return dict(OSM_PAIS, fuente="OpenStreetMap (Overpass API): waterway=river por nombre en la caja de cada país vecino: " + "; ".join(fuentes),
                atribucion="Ríos: © OpenStreetMap")


def anillos_osm(e):
    """Los anillos exteriores de un `natural=water` de Overpass (way cerrado o relación multipolígono) → [[(lon, lat)…]]
    cerrados (sin repetir el primer punto)."""
    if e.get("type") == "way":
        partes = [geo_osm(e)]
    else:
        partes = coser([geo_osm(m) for m in e.get("members", []) if m.get("type") == "way" and m.get("role") in ("outer", "")])
    return [p[:-1] for p in partes if len(p) >= 4 and p[0] == p[-1]]


def area_km2(pol, xy):
    k = [xy(q) for q in pol]
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(k, k[1:] + k[:1]))) / 2


def capa_lagos(sid, S, cache, salida):
    """Los lagos y las lagunas grandes del país: `natural=water` con nombre y ≥ lago_min_km2 (sin los cauces de río
    mapeados como área). Solo el anillo exterior: una isla no se ve a ≈ 720 m por celda."""
    c, xy = S["caja"], proyector_km(S)
    ruta = overpass('[out:json][timeout:300];' + area_pais(S) + '(way(area.a)["natural"="water"]["name"];relation(area.a)["natural"="water"]["name"];);out geom;',
                    os.path.join(cache, "overpass_lagos.json"))   # `out geom` (no `out tags geom`): las relaciones llegan con sus miembros
    with open(ruta, encoding="utf-8") as f:
        els = json.load(f)["elements"]
    cand = []
    for e in sorted(els, key=lambda e: (e["type"], e["id"])):
        t = e.get("tags", {})
        nombre = (t.get("name:es") or t.get("name") or "").strip()
        if not nombre or t.get("water") in ("river", "stream", "canal", "ditch", "drain", "wastewater", "oxbow") or t.get("waterway"):
            continue
        if slug(nombre).startswith("rio-"):
            continue
        anillos = [a for a in anillos_osm(e) if sum(1 for q in a if c["lon_min"] <= q[0] <= c["lon_max"] and c["lat_min"] <= q[1] <= c["lat_max"]) == len(a)]
        km2 = sum(area_km2(a, xy) for a in anillos)
        if km2 >= S.get("lago_min_km2", 2.5):
            cand.append((km2, nombre, anillos, t.get("water", "")))
    cand.sort(key=lambda k: (-k[0], k[1]))
    lagos, usados, vistos = [], {}, []
    for km2, nombre, anillos, clase in cand:
        cx, cy = xy((sum(q[0] for q in anillos[0]) / len(anillos[0]), sum(q[1] for q in anillos[0]) / len(anillos[0])))
        if any(n == nombre and math.hypot(cx - x, cy - y) < 1.0 for n, x, y in vistos):   # el mismo lago como way y como relación
            continue
        vistos.append((nombre, cx, cy))
        ans = []
        for a in sorted(anillos, key=lambda a: -area_km2(a, xy)):
            if area_km2(a, xy) < 0.3:
                continue
            s_ = simplificar_anillo(a, xy, S.get("lago_tol_km", 0.08))
            if len(s_) >= 3:
                ans.append(s_)
        if ans:
            base = sin_prefijo(nombre, PREFIJOS_LAGO)
            lagos.append({"id": id_unico(S.get("lagos_alias", {}).get(base, base), usados), "nombre": nombre, "km2": round(km2, 1), "clase": clase or "lago", "anillos": ans})
    with open(os.path.join(salida, "lagos.json"), "w", encoding="utf-8") as f:
        json.dump({"set": sid, "formato": "anillos: [[[lon, lat], …], …] exteriores sin repetir el primer punto; km2 = superficie del polígono de OSM",
                   "lagos": lagos}, f, ensure_ascii=False, separators=(",", ":"))
    print("lagos: %d · %d puntos · %d KB · %s" % (len(lagos), sum(len(a) for l in lagos for a in l["anillos"]), os.path.getsize(os.path.join(salida, "lagos.json")) // 1024,
                                                   ", ".join("%s %.0f km²" % (l["id"], l["km2"]) for l in lagos[:10])))
    return dict(OSM_PAIS, fuente="OpenStreetMap (Overpass API): natural=water con nombre dentro del país, de ≥ %s km²" % S.get("lago_min_km2", 2.5),
                atribucion="Lagos: © OpenStreetMap")


CLASE_CARRETERA = {"motorway": "troncal", "trunk": "troncal", "primary": "primaria"}
CLASES_CARRETERA = ("troncal", "primaria")


def ref_carretera(t):
    """El número de ruta de un way: «CA-9», «RN-14»… (el primero si trae varios; «CA 9 Norte» → CA-9; «RN-07W» → RN-7W)."""
    r = (t.get("ref") or "").split(";")[0].strip().upper()
    m = re.match(r"^([A-Z]{1,4})[\s\-]*([0-9]+)([A-Z]?)", r)
    return "%s-%d%s" % (m.group(1), int(m.group(2)), m.group(3)) if m else ""   # «CA-02» y «CA-2» son la misma ruta


def sin_dobles(lineas, xy, celda_km=0.25):
    """Quita lo ya cubierto: los dos sentidos de una autopista son dos líneas a ≈ 20 m, que a escala de país son la
    misma. Se recorren de la más larga a la más corta; un vértice está cubierto si su celda (o una vecina) ya la pisó
    OTRA línea aceptada; de cada línea quedan los tramos sin cubrir (con un vértice cubierto en cada punta, para que el
    empalme no se abra)."""
    marcadas, out = set(), []

    def celdas(ln):
        s = set()
        K = [xy(q) for q in ln]
        for a, b in zip(K, K[1:]):
            n = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) / (celda_km * 0.5)))
            for i in range(n + 1):
                s.add((int(math.floor((a[0] + (b[0] - a[0]) * i / n) / celda_km)), int(math.floor((a[1] + (b[1] - a[1]) * i / n) / celda_km))))
        return s

    for ln in sorted(lineas, key=lambda l: -largo_km(l, xy)):
        cub = []
        for q in ln:
            x, y = xy(q)
            i, j = int(math.floor(x / celda_km)), int(math.floor(y / celda_km))
            cub.append(any((i + a, j + b) in marcadas for a in (-1, 0, 1) for b in (-1, 0, 1)))
        tramo, nuevas = [], []
        for k, q in enumerate(ln):
            if not cub[k]:
                if not tramo and k > 0:
                    tramo.append(ln[k - 1])
                tramo.append(q)
            elif tramo:
                tramo.append(q); nuevas.append(tramo); tramo = []
        if tramo:
            nuevas.append(tramo)
        for t in nuevas:
            if len(t) >= 2 and largo_km(t, xy) >= 0.3:
                out.append(t)
                marcadas |= celdas(t)
    return out


def capa_carreteras(sid, S, cache, salida):
    """La red troncal del país: `highway=motorway|trunk` (troncal: las rutas centroamericanas, CA) y `primary` (primaria:
    las rutas nacionales), agrupadas por su número de ruta (`ref`), cosidas, sin el doble sentido y simplificadas."""
    c, xy = S["caja"], proyector_km(S)
    ruta = overpass('[out:json][timeout:300];' + area_pais(S) + 'way(area.a)["highway"~"^(motorway|trunk|primary)$"];out tags geom;',
                    os.path.join(cache, "overpass_carreteras.json"))
    with open(ruta, encoding="utf-8") as f:
        els = json.load(f)["elements"]
    dentro = lambda q: c["lon_min"] <= q[0] <= c["lon_max"] and c["lat_min"] <= q[1] <= c["lat_max"]
    grupos = {}
    for e in sorted(els, key=lambda e: e["id"]):
        t = e.get("tags", {})
        cl = CLASE_CARRETERA.get(t.get("highway"))
        if e.get("type") != "way" or not cl:
            continue
        g = grupos.setdefault((cl, ref_carretera(t)), {"nombres": {}, "tramos": []})
        n = (t.get("name") or "").strip()
        if n:
            g["nombres"][n] = g["nombres"].get(n, 0) + 1
        g["tramos"] += recortes(geo_osm(e), dentro)
    carreteras = []
    for (cl, ref) in sorted(grupos, key=lambda k: (CLASES_CARRETERA.index(k[0]), k[1] == "", k[1])):
        g = grupos[(cl, ref)]
        lineas = sin_dobles(coser(g["tramos"]), xy)
        lineas = [l for l in (simplificar(l, xy, S.get("carretera_tol_km", 0.1)) for l in coser(lineas)) if len(l) >= 2]
        lineas.sort(key=lambda l: -largo_km(l, xy))
        km = sum(largo_km(l, xy) for l in lineas)
        if not lineas or km < 1.0:
            continue
        nombre = sorted(g["nombres"].items(), key=lambda kv: (-kv[1], kv[0]))[0][0] if g["nombres"] and ref else ""
        carreteras.append({"id": slug(ref) if ref else "sin-ref-" + cl, "ref": ref, "nombre": nombre, "clase": cl, "km": round(km, 1), "lineas": lineas})
    ids = {}
    for k in carreteras:   # una ruta con tramos troncales y primarios: el id de los primarios lleva la clase
        ids[k["id"]] = ids.get(k["id"], 0) + 1
        if ids[k["id"]] > 1:
            k["id"] = "%s-%s" % (k["id"], k["clase"])
    with open(os.path.join(salida, "carreteras.json"), "w", encoding="utf-8") as f:
        json.dump({"set": sid, "clases": list(CLASES_CARRETERA),
                   "formato": "lineas: [[[lon, lat], …], …] por ruta y clase; troncal = highway motorway|trunk, primaria = primary; km sin el doble sentido",
                   "carreteras": carreteras}, f, ensure_ascii=False, separators=(",", ":"))
    print("carreteras: %d rutas (%s) · %d puntos · %d KB · %s"
          % (len(carreteras), ", ".join("%s %d km" % (cl, sum(k["km"] for k in carreteras if k["clase"] == cl)) for cl in CLASES_CARRETERA),
             sum(len(l) for k in carreteras for l in k["lineas"]), os.path.getsize(os.path.join(salida, "carreteras.json")) // 1024,
             ", ".join("%s %d km" % (k["ref"] or k["id"], k["km"]) for k in sorted(carreteras, key=lambda k: -k["km"])[:10])))
    return dict(OSM_PAIS, fuente="OpenStreetMap (Overpass API): highway=motorway|trunk|primary dentro del país, por número de ruta (ref)",
                atribucion="Carreteras: © OpenStreetMap")


# ---------- divisiones: departamentos y municipios (geoBoundaries; /relieve y la pieza `mapadato`) ----------
# geoBoundaries gbOpen GTM (fuente: CONRED y OCHA FISS; CC BY 3.0 IGO), versión fijada por commit: el mismo archivo hoy y
# mañana. ADM1 = los 22 departamentos; ADM2 = los municipios (sin código INE: el id es «GTxx-<slug del nombre>», con el
# departamento sacado de dónde cae el municipio)
URL_GEOB = "https://github.com/wmgeolab/geoBoundaries/raw/9469f09/releaseData/gbOpen/GTM/{n}/geoBoundaries-GTM-{n}_simplified.geojson"
DIV_TOL_KM = {"departamentos": 0.45, "municipios": 0.18}


def _poligonos_geojson(g):
    """Los anillos EXTERIORES de un Polygon o MultiPolygon de GeoJSON (las islas de un lago no se ven a esta escala)."""
    cerrar = lambda a: [q[:2] for q in (a[:-1] if len(a) > 1 and a[0][:2] == a[-1][:2] else a)]
    if g["type"] == "Polygon":
        return [cerrar(g["coordinates"][0])]
    if g["type"] == "MultiPolygon":
        return [cerrar(p[0]) for p in g["coordinates"]]
    return []


def _dentro_anillo(lon, lat, an):
    c, n = False, len(an)
    for i in range(n):
        x1, y1 = an[i][0], an[i][1]
        x2, y2 = an[i - 1][0], an[i - 1][1]
        if (y1 > lat) != (y2 > lat) and lon < (x2 - x1) * (lat - y1) / (y2 - y1) + x1:
            c = not c
    return c


def _punto_rotulo(anillos, xy):
    """Un punto DENTRO del polígono, lejos de sus bordes (donde va el nombre): el de la rejilla con más distancia al borde
    del anillo más grande. Un centroide puede caer fuera (Petén con su cola, un municipio en media luna)."""
    an = max(anillos, key=lambda a: abs(area_km2(a, xy)))
    lons, lats = [q[0] for q in an], [q[1] for q in an]
    P = [xy(q) for q in an]
    mejor, dmax = None, -1.0
    for i in range(1, 30):
        for j in range(1, 30):
            lon = min(lons) + (max(lons) - min(lons)) * i / 30.0
            lat = min(lats) + (max(lats) - min(lats)) * j / 30.0
            if not _dentro_anillo(lon, lat, an):
                continue
            x, y = xy((lon, lat))
            d = min(_dist_segmento(x, y, P[k - 1], P[k]) for k in range(len(P)))
            if d > dmax:
                mejor, dmax = [round(lon, 4), round(lat, 4)], d
    if mejor is None:
        mejor = [round(sum(lons) / len(lons), 4), round(sum(lats) / len(lats), 4)]
    return mejor


def _dist_segmento(x, y, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    L = dx * dx + dy * dy
    u = 0.0 if L == 0 else max(0.0, min(1.0, ((x - a[0]) * dx + (y - a[1]) * dy) / L))
    return math.hypot(x - a[0] - u * dx, y - a[1] - u * dy)


def _depto_de(anillos, por_cod):
    """El departamento donde cae la MAYOR parte del municipio (votan los puntos de una rejilla dentro de él): los bordes de
    ADM1 y ADM2 no coinciden del todo y un solo punto equivoca los municipios de la orilla (Río Bravo, Purulhá)."""
    votos = {}
    for an in anillos:
        lons, lats = [q[0] for q in an], [q[1] for q in an]
        for i in range(1, 16):
            for j in range(1, 16):
                lon = min(lons) + (max(lons) - min(lons)) * i / 16.0
                lat = min(lats) + (max(lats) - min(lats)) * j / 16.0
                if _dentro_anillo(lon, lat, an):
                    c = next((c for c, pols in por_cod.items() if any(_dentro_anillo(lon, lat, a) for a in pols)), None)
                    if c:
                        votos[c] = votos.get(c, 0) + 1
    return max(votos, key=votos.get) if votos else None


def capa_divisiones(sid, S, cache, salida):
    """Los 22 departamentos (con el código GT01–GT22 de templates/base.html, el mismo de las tarjetas y de
    scripts/departamentos.py) y los municipios de cada uno, en lon/lat, simplificados, con un punto interior para el
    rótulo. Solo el set de Guatemala (lo pide la pieza `mapadato`)."""
    if S.get("pais_iso") != "GT":
        raise SystemExit("divisiones: solo el set de Guatemala trae departamentos y municipios")
    sys.path.insert(0, os.path.join(RAIZ, "scripts"))
    import departamentos as DEP
    xy = proyector_km(S)
    capas = {}
    for n in ("ADM1", "ADM2"):
        ruta = bajar(URL_GEOB.format(n=n), os.path.join(cache, "geoboundaries_%s.geojson" % n.lower()))
        with open(ruta, encoding="utf-8") as f:
            capas[n] = json.load(f)["features"]
    nombres = DEP.nombres_base()
    deptos, por_cod = [], {}
    for f in capas["ADM1"]:
        cod = DEP.resolver(f["properties"]["shapeName"])
        if not cod or cod in por_cod:
            raise SystemExit("divisiones: el departamento «%s» de geoBoundaries no se reconoce (o se repite)" % f["properties"]["shapeName"])
        anillos = [simplificar_anillo([q[:2] for q in a], xy, DIV_TOL_KM["departamentos"]) for a in _poligonos_geojson(f["geometry"])
                   if area_km2([q[:2] for q in a], xy) >= 2.0]
        anillos = [[[round(q[0], 4), round(q[1], 4)] for q in a] for a in anillos if len(a) >= 3]
        d = {"id": cod, "nombre": nombres.get(cod, f["properties"]["shapeName"]), "anillos": anillos,
             "rotulo": _punto_rotulo(anillos, xy), "km2": round(sum(area_km2(a, xy) for a in anillos))}
        deptos.append(d)
        por_cod[cod] = [[q for q in a] for a in _poligonos_geojson(f["geometry"])]
    if len(deptos) != 22:
        raise SystemExit("divisiones: geoBoundaries trae %d departamentos (se esperaban 22)" % len(deptos))
    munis, usados = [], set()
    for f in capas["ADM2"]:
        ans = [[q[:2] for q in a] for a in _poligonos_geojson(f["geometry"])]
        if slug(f["properties"]["shapeName"]).startswith("lago-"):   # geoBoundaries trae Atitlán y Amatitlán como «municipios»
            continue
        cod = _depto_de(ans, por_cod)
        if not cod:
            print("AVISO divisiones: el municipio «%s» no cae en ningún departamento: fuera" % f["properties"]["shapeName"])
            continue
        mid = "%s-%s" % (cod, slug(f["properties"]["shapeName"]))
        if mid in usados:
            print("AVISO divisiones: «%s» se repite en %s: fuera el segundo" % (f["properties"]["shapeName"], cod))
            continue
        usados.add(mid)
        anillos = [simplificar_anillo(a, xy, DIV_TOL_KM["municipios"]) for a in ans if abs(area_km2(a, xy)) >= 0.3]
        anillos = [[[round(q[0], 4), round(q[1], 4)] for q in a] for a in anillos if len(a) >= 3]
        munis.append({"id": mid, "nombre": f["properties"]["shapeName"], "depto": cod, "anillos": anillos,
                      "rotulo": _punto_rotulo(anillos, xy), "km2": round(sum(area_km2(a, xy) for a in anillos), 1)})
    deptos.sort(key=lambda d: d["id"])
    munis.sort(key=lambda m: m["id"])
    for d in deptos:
        d["municipios"] = sum(1 for m in munis if m["depto"] == d["id"])
    with open(os.path.join(salida, "divisiones.json"), "w", encoding="utf-8") as f:
        json.dump({"set": sid, "formato": "anillos: [[[lon, lat], …], …] exteriores sin repetir el primer punto; rotulo = un punto interior lejos del borde; "
                   "id de departamento GT01–GT22 (templates/base.html), de municipio «GTxx-<slug>»",
                   "departamentos": deptos, "municipios": munis}, f, ensure_ascii=False, separators=(",", ":"))
    print("divisiones: %d departamentos · %d municipios · %d KB · %s" % (len(deptos), len(munis), os.path.getsize(os.path.join(salida, "divisiones.json")) // 1024,
                                                                        ", ".join("%s %d" % (d["id"], d["municipios"]) for d in deptos)))
    return {"fuente": "geoBoundaries gbOpen GTM ADM1 y ADM2 (Coordinadora Nacional para la Reducción de Desastres, OCHA FISS), versión 9469f09",
            "url": "https://www.geoboundaries.org/", "licencia": "CC BY 3.0 IGO", "atribucion": "Límites: geoBoundaries (CC BY 3.0 IGO)"}


CAPAS_OPCIONALES = {"rios_extra": "rios_extra"}   # capa → la clave del set que la pide (sin ella, la capa no aplica)
CAPAS = {"relieve": capa_relieve, "fallas": capa_fallas, "frontera": capa_frontera, "lugares": capa_lugares,
         "rios": capa_rios, "rios_extra": capa_rios_extra, "lagos": capa_lagos, "carreteras": capa_carreteras, "divisiones": capa_divisiones}


# ---------- sets de ciudad (escala «ciudad»): todo en metros locales ----------
OSM_CIUDAD = "© OpenStreetMap"
CLASE_CALLE = {"motorway": "autopista", "motorway_link": "autopista", "trunk": "autopista", "trunk_link": "autopista",
               "primary": "primaria", "primary_link": "primaria", "secondary": "secundaria", "secondary_link": "secundaria",
               "tertiary": "terciaria", "tertiary_link": "terciaria", "residential": "residencial", "unclassified": "residencial",
               "living_street": "residencial", "pedestrian": "peatonal"}
CLASES_CIUDAD = ("autopista", "primaria", "secundaria", "terciaria", "residencial", "peatonal")


def tamano_ciudad(S):
    """Celdas del relieve de una ciudad: la caja a ≈ celda_m metros por celda."""
    c, lat0 = S["caja"], (S["caja"]["lat_min"] + S["caja"]["lat_max"]) / 2
    ancho = int(round((c["lon_max"] - c["lon_min"]) * 111320.0 * math.cos(math.radians(lat0)) / S["celda_m"]))
    alto = int(round((c["lat_max"] - c["lat_min"]) * 110574.0 / S["celda_m"]))
    return ancho, alto


def proyector_m(S):
    """lon, lat → (x, y) en metros locales (el centro de la caja es 0, 0), la misma cuenta que relieve.json → proyeccion."""
    c = S["caja"]
    lon0, lat0 = (c["lon_min"] + c["lon_max"]) / 2, (c["lat_min"] + c["lat_max"]) / 2
    mlon, mlat = round(111320.0 * math.cos(math.radians(lat0)), 2), 110574.0
    return lambda lon, lat: ((lon - lon0) * mlon, (lat - lat0) * mlat)


def overpass(consulta, destino, espejos=None):
    """Una consulta a Overpass con caché y calma: varios espejos, reintentos con espera creciente (el servidor público
    se satura). Si `destino` ya existe no toca la red."""
    if os.path.exists(destino) and os.path.getsize(destino) > 0:
        return destino
    ultimo = None
    for vuelta in range(3):
        for url in espejos or URLS_OVERPASS:
            try:
                bajar(url, destino, datos=urllib.parse.urlencode({"data": consulta}).encode(), intentos=1)
                with open(destino, encoding="utf-8") as f:
                    r = json.load(f)
                if "error" in str(r.get("remark", "")).lower():   # Overpass corta por tiempo o memoria y responde 200 a medias
                    raise RuntimeError(r["remark"])
                return destino
            except Exception as e:   # red, 429/504, o una respuesta que no es JSON
                ultimo = e
                if os.path.exists(destino):
                    os.remove(destino)
        time.sleep(20 * (vuelta + 1))
    raise RuntimeError("Overpass no respondió (%s)" % ultimo)


def osm_ciudad(sid, S, cache):
    """Los elementos de OpenStreetMap de la caja: las vías de la receta de build_vias.py (su caché) + una consulta propia
    con las calles menores, los edificios, el agua, las zonas verdes y los lugares con nombre. → lista de elementos."""
    import build_vias as BV
    c = S["caja"]
    receta = BV.leer_receta(S["vias"])
    els = {("v", e["id"]): e for e in BV.bajar(receta)}   # la misma caché: sesiones/_descargas/vias/<vias>.osm.json
    caja = "(%s,%s,%s,%s)" % (c["lat_min"], c["lon_min"], c["lat_max"], c["lon_max"])
    consulta = ('[out:json][timeout:180];('
                'way["highway"~"^(motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|'
                'residential|unclassified|living_street|pedestrian)$"]{c};'
                'way["building"]{c};'
                'way["natural"="water"]{c};relation["natural"="water"]{c};way["waterway"~"^(river|stream|canal)$"]{c};'
                'way["leisure"~"^(park|garden|pitch|stadium)$"]{c};way["landuse"~"^(grass|recreation_ground|forest|cemetery|village_green)$"]{c};'
                'node["place"~"^(suburb|neighbourhood|quarter)$"]["name"]{c};'
                'node["amenity"~"^(townhall|university|hospital|marketplace)$"]["name"]{c};node["tourism"~"^(attraction|museum)$"]["name"]{c};'
                ');out tags geom;').replace("{c}", caja)
    ruta = overpass(consulta, os.path.join(cache, "overpass_ciudad.json"))
    with open(ruta, encoding="utf-8") as f:
        for e in json.load(f)["elements"]:
            els[(e["type"][0], e["id"])] = e
    return list(els.values()), receta


def dp(pts, tol):
    """Douglas-Peucker (iterativo) sobre [(x, y), …]."""
    if len(pts) < 3:
        return list(pts)
    guarda, pila = {0, len(pts) - 1}, [(0, len(pts) - 1)]
    while pila:
        a, b = pila.pop()
        (x1, y1), (x2, y2) = pts[a], pts[b]
        dx, dy = x2 - x1, y2 - y1
        L = math.hypot(dx, dy) or 1e-9
        imax, dmax = 0, 0.0
        for i in range(a + 1, b):
            d = abs(dy * (pts[i][0] - x1) - dx * (pts[i][1] - y1)) / L
            if d > dmax:
                imax, dmax = i, d
        if dmax > tol:
            guarda.add(imax); pila += [(a, imax), (imax, b)]
    return [pts[i] for i in sorted(guarda)]


def recortes(pts, dentro):
    """Una polilínea → sus tramos seguidos dentro de la caja (al menos 2 puntos)."""
    out, tramo = [], []
    for q in pts + [None]:
        if q is not None and dentro(q):
            tramo.append(q)
        else:
            if len(tramo) >= 2:
                out.append(tramo)
            tramo = []
    return out


def area_m2(pol):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pol, pol[1:] + pol[:1]))) / 2


def entero(v):
    return int(round(v))


def altura_osm(t, S):
    """La altura de un edificio en metros y si viene de un dato (`height` o `building:levels`)."""
    for k in ("height", "building:height"):
        mo = re.match(r"\s*([0-9]+(?:[.,][0-9]+)?)", t.get(k, ""))
        if mo:
            v = float(mo.group(1).replace(",", "."))
            if 2 <= v <= 400:
                return round(v, 1), True
    mo = re.match(r"\s*([0-9]+)", t.get("building:levels", ""))
    if mo and 1 <= int(mo.group(1)) <= 120:
        return round(int(mo.group(1)) * S["m_por_nivel"], 1), True
    return S["altura_defecto_m"], False


def arteria_de_calles(calles, nombres, clases=None, paso=25.0):
    """El EJE de una avenida a partir de sus tramos con nombre (las dos calzadas): los puntos se proyectan sobre su eje
    principal, se agrupan cada `paso` m a lo largo y cada grupo da su punto medio. Sirve para una avenida casi recta (la
    Reforma); sin red. → [[x, y], …] (m) o None."""
    pts = []
    for q in calles:
        if q["nombre"] in nombres and (not clases or q["clase"] in clases):
            P = q["puntos"]
            for a, b in zip(P, P[1:]):   # densificado a ≤ 10 m: el peso de cada tramo es su largo
                k = max(1, int(math.ceil(math.hypot(b[0] - a[0], b[1] - a[1]) / 10.0)))
                pts += [(a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k) for j in range(k)]
            pts.append(tuple(P[-1]))
    if len(pts) < 4:
        return None
    mx, my = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
    sxx = sum((p[0] - mx) ** 2 for p in pts); syy = sum((p[1] - my) ** 2 for p in pts); sxy = sum((p[0] - mx) * (p[1] - my) for p in pts)
    ang = 0.5 * math.atan2(2 * sxy, sxx - syy)
    ux, uy = math.cos(ang), math.sin(ang)
    grupos = {}
    for x, y in pts:
        grupos.setdefault(int(math.floor(((x - mx) * ux + (y - my) * uy) / paso)), []).append((x, y))
    eje = [(sum(p[0] for p in g) / len(g), sum(p[1] for p in g) / len(g)) for _, g in sorted(grupos.items())]
    return [[entero(x), entero(y)] for x, y in dp(eje, 3.0)]


def arterias_de_calles(calles, S):
    """Las arterias del set que salen de la capa calles (`arterias_calles` del set): {id: {nombre, puntos, m}}."""
    out = {}
    for a in S.get("arterias_calles") or []:
        pts = arteria_de_calles(calles, set(a.get("nombres") or [a["nombre"]]), a.get("clases"))
        if not pts:
            continue
        L = sum(math.hypot(b[0] - q[0], b[1] - q[1]) for q, b in zip(pts, pts[1:]))
        if L >= 400:
            out[a["id"]] = {"nombre": a["nombre"], "puntos": pts, "m": entero(L)}
    return out


def rehacer_arterias(sid, S):
    """`--capa arterias`: suma (o rehace) las arterias de `arterias_calles` en el calles.json ya escrito, sin red."""
    ruta = os.path.join(RAIZ, "design", "sets3d", sid, "calles.json")
    with open(ruta, encoding="utf-8") as f:
        C = json.load(f)
    nuevas = arterias_de_calles(C["calles"], S)
    C["arterias"] = dict(C.get("arterias") or {}, **nuevas)
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump(C, f, ensure_ascii=False, separators=(",", ":"))
    print("calles.json: arterias %s (%s)" % (", ".join(C["arterias"]), ", ".join("%s %d m" % (k, v["m"]) for k, v in nuevas.items()) or "ninguna nueva"))


def rehacer_niveles(sid, S):
    """m375 · `--capa niveles`: marca en el calles.json ya escrito los tramos que OpenStreetMap da como puente (`bridge`) o en
    otro nivel (`layer`), sin rehacer las demás capas: una consulta chica (solo esas vías de la caja, con caché) y cada tramo
    se marca si TODOS sus puntos caen a ≤ 3 m de una de ellas con su mismo nombre. → `puente` (1 o el tipo de OSM) y `nivel`
    (el layer, ≠ 0) en el tramo: los tableros de un nudo (trebol, pasodesnivel) salen de la fuente y no de los cruces."""
    cache = os.path.join(RAIZ, "sesiones", "_descargas", "sets3d", sid)
    os.makedirs(cache, exist_ok=True)
    c, xy = S["caja"], proyector_m(S)
    caja = "(%s,%s,%s,%s)" % (c["lat_min"], c["lon_min"], c["lat_max"], c["lon_max"])
    ruta = overpass('[out:json][timeout:120];(way["highway"]["bridge"]%s;way["highway"]["layer"]%s;);out tags geom;' % (caja, caja),
                    os.path.join(cache, "overpass_niveles.json"))
    with open(ruta, encoding="utf-8") as f:
        vias = []
        for e in json.load(f)["elements"]:
            t = e.get("tags", {})
            if e.get("type") != "way" or CLASE_CALLE.get(t.get("highway")) is None:
                continue
            extra = {}
            if t.get("bridge") and t.get("bridge") != "no":
                extra["puente"] = t["bridge"] if t["bridge"] != "yes" else 1
            mo = re.match(r"\s*(-?[0-9]+)", t.get("layer", ""))
            if mo and int(mo.group(1)) != 0:
                extra["nivel"] = int(mo.group(1))
            if extra:
                vias.append((t.get("name", ""), [xy(p["lon"], p["lat"]) for p in e.get("geometry") or [] if p], extra))
    ruta_c = os.path.join(RAIZ, "design", "sets3d", sid, "calles.json")
    with open(ruta_c, encoding="utf-8") as f:
        C = json.load(f)

    def cerca(q, pts, tol=3.0):
        for a, b in zip(pts, pts[1:]):
            dx, dy = b[0] - a[0], b[1] - a[1]
            h = min(1.0, max(0.0, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / (dx * dx + dy * dy or 1e-9)))
            if math.hypot(q[0] - a[0] - dx * h, q[1] - a[1] - dy * h) <= tol:
                return True
        return False
    n = {"puente": 0, "nivel": 0}
    for q in C["calles"]:
        q.pop("puente", None); q.pop("nivel", None)
        for nombre, pts, extra in vias:
            if nombre == q["nombre"] and len(pts) >= 2 and all(cerca(p, pts) for p in q["puntos"]):
                q.update(extra)
                for k in extra:
                    n[k] += 1
                break
    with open(ruta_c, "w", encoding="utf-8") as f:
        json.dump(C, f, ensure_ascii=False, separators=(",", ":"))
    print("calles.json: %d vías de OSM con bridge/layer · %d tramos marcados puente, %d con nivel" % (len(vias), n["puente"], n["nivel"]))


def capas_ciudad(sid, S, cache, salida):
    """Calles, edificios, agua, zonas y lugares de la caja (metros locales enteros). → {capa: info de fuente.json}."""
    import build_vias as BV
    els, receta = osm_ciudad(sid, S, cache)
    xy = proyector_m(S)
    c = S["caja"]
    (bx0, by0), (bx1, by1) = xy(c["lon_min"], c["lat_min"]), xy(c["lon_max"], c["lat_max"])
    dentro = lambda q: bx0 <= q[0] <= bx1 and by0 <= q[1] <= by1
    geo = lambda e: [xy(p["lon"], p["lat"]) for p in e.get("geometry") or [] if p]
    hoy = datetime.date.today().isoformat()
    osm = {"fuente": "OpenStreetMap (Overpass API) y la receta de las vías design/vias/%s.fuente.json" % S["vias"], "url": "https://www.openstreetmap.org/copyright",
           "licencia": "ODbL 1.0", "atribucion": "Calles, edificios y lugares: © OpenStreetMap", "descarga": hoy}

    # calles por clase (las arterias de la receta, además, como UN trazo con nombre: el camino de una `carretera`)
    calles, vistos = [], set()
    for e in els:
        t = e.get("tags", {})
        cl = CLASE_CALLE.get(t.get("highway"))
        if e.get("type") != "way" or not cl or e["id"] in vistos:
            continue
        vistos.add(e["id"])
        # m375: si OSM dice que el tramo es un puente (bridge) o va en otro nivel (layer), se guarda: los tableros de un nudo
        # salen de la fuente y no de los cruces
        extra = {}
        if t.get("bridge") and t.get("bridge") != "no":
            extra["puente"] = t["bridge"] if t["bridge"] != "yes" else 1
        mo = re.match(r"\s*(-?[0-9]+)", t.get("layer", ""))
        if mo and int(mo.group(1)) != 0:
            extra["nivel"] = int(mo.group(1))
        for tramo in recortes(geo(e), dentro):
            pts = [[entero(x), entero(y)] for x, y in dp(tramo, 1.5)]
            if len(pts) >= 2:
                calles.append(dict({"clase": cl, "nombre": t.get("name", ""), "puntos": pts}, **extra))
    calles.sort(key=lambda k: (CLASES_CIUDAD.index(k["clase"]), k["nombre"], k["puntos"][0]))
    ancho_m, alto_m = bx1 - bx0, by1 - by0
    xy_lienzo = lambda lat, lon: (xy(lon, lat)[0] - bx0, by1 - xy(lon, lat)[1])   # el «lienzo» de build_vias.arteria, en metros
    rc = dict(receta, lienzo=[ancho_m, alto_m])
    arterias = {}
    for a in receta["arterias"]:
        try:
            with contextlib.redirect_stderr(io.StringIO()):   # build_vias avisa «FALLA» y sale: aquí no es una falla
                r = BV.arteria(els, xy_lienzo, rc, a)
        except SystemExit:   # la arteria no pasa por esta caja
            continue
        nums = [float(v) for v in re.findall(r"-?[0-9.]+", r["d"])]
        pts = [[entero(nums[i] + bx0), entero(by1 - nums[i + 1])] for i in range(0, len(nums) - 1, 2)]
        L = sum(math.hypot(b[0] - a_[0], b[1] - a_[1]) for a_, b in zip(pts, pts[1:]))
        if L >= 400:
            arterias[a["id"]] = {"nombre": a["nombre"], "puntos": pts, "m": entero(L)}
    arterias.update(arterias_de_calles(calles, S))
    with open(os.path.join(salida, "calles.json"), "w", encoding="utf-8") as f:
        json.dump({"set": sid, "unidad": "m", "clases": list(CLASES_CIUDAD), "calles": calles, "arterias": arterias}, f, ensure_ascii=False, separators=(",", ":"))
    print("calles: %d tramos (%s) · %d arterias con nombre: %s" % (len(calles), ", ".join("%s %d" % (k, sum(1 for q in calles if q["clase"] == k)) for k in CLASES_CIUDAD),
                                                                    len(arterias), ", ".join(arterias)))

    # edificios: [altura_m, x0, y0, x1, y1, …] (anillo exterior simplificado, sin repetir el primer punto)
    edificios, nombres, con_altura = [], {}, 0
    for e in els:
        t = e.get("tags", {})
        if e.get("type") != "way" or "building" not in t:
            continue
        pol = geo(e)
        if len(pol) < 4 or not all(dentro(q) for q in pol):
            continue
        pol = dp(pol[:-1] if pol[0] == pol[-1] else pol, 0.8)
        if len(pol) < 3 or area_m2(pol) < S["edificio_min_m2"]:
            continue
        h, dato = altura_osm(t, S)
        con_altura += dato
        if t.get("name"):
            nombres[str(len(edificios))] = t["name"]
        edificios.append([h] + [entero(v) for q in pol for v in q])
    with open(os.path.join(salida, "edificios.json"), "w", encoding="utf-8") as f:
        json.dump({"set": sid, "unidad": "m", "formato": "[altura_m, x0, y0, x1, y1, …]: anillo exterior sin cerrar", "altura_defecto_m": S["altura_defecto_m"],
                   "con_altura": con_altura, "edificios": edificios, "nombres": nombres}, f, ensure_ascii=False, separators=(",", ":"))
    print("edificios: %d (%d con altura de OSM; el resto %.0f m)" % (len(edificios), con_altura, S["altura_defecto_m"]))

    # agua: polígonos (lagos, estanques; anillos exteriores de las relaciones) y ríos
    poligonos, rios = [], []
    for e in els:
        t = e.get("tags", {})
        if t.get("natural") == "water":
            anillos = [geo(e)] if e["type"] == "way" else [[xy(p["lon"], p["lat"]) for p in m.get("geometry") or []] for m in e.get("members", []) if m.get("role") == "outer"]
            for pol in anillos:
                if len(pol) >= 4 and sum(dentro(q) for q in pol) >= len(pol) // 2:
                    pol = [(min(max(x, bx0), bx1), min(max(y, by0), by1)) for x, y in dp(pol[:-1] if pol[0] == pol[-1] else pol, 1.5)]
                    if len(pol) >= 3 and area_m2(pol) >= 40:
                        poligonos.append({"nombre": t.get("name", ""), "puntos": [[entero(x), entero(y)] for x, y in pol]})
        elif t.get("waterway") in ("river", "stream", "canal") and e["type"] == "way":
            for tramo in recortes(geo(e), dentro):
                rios.append({"nombre": t.get("name", ""), "clase": t["waterway"], "puntos": [[entero(x), entero(y)] for x, y in dp(tramo, 2.0)]})
    with open(os.path.join(salida, "agua.json"), "w", encoding="utf-8") as f:
        json.dump({"set": sid, "unidad": "m", "poligonos": poligonos, "rios": rios}, f, ensure_ascii=False, separators=(",", ":"))
    print("agua: %d polígonos, %d ríos" % (len(poligonos), len(rios)))

    # zonas: parques y áreas verdes (id por su nombre: lo que `zona` puede teñir con `area`)
    zonas, ids = [], {}
    for e in els:
        t = e.get("tags", {})
        clase = t.get("leisure") if t.get("leisure") in ("park", "garden", "pitch", "stadium") else t.get("landuse") if t.get("landuse") in (
            "grass", "recreation_ground", "forest", "cemetery", "village_green") else None
        if not clase or e.get("type") != "way":
            continue
        pol = geo(e)
        if len(pol) < 4 or sum(dentro(q) for q in pol) < len(pol) // 2:
            continue
        pol = [(min(max(x, bx0), bx1), min(max(y, by0), by1)) for x, y in dp(pol[:-1] if pol[0] == pol[-1] else pol, 1.5)]
        if len(pol) < 3 or area_m2(pol) < 150:
            continue
        base = slug(t.get("name", "")) or "%s-%d" % (clase, len(zonas) + 1)
        ids[base] = ids.get(base, 0) + 1
        zid = base if ids[base] == 1 else "%s-%d" % (base, ids[base])
        zonas.append({"id": zid, "nombre": t.get("name", ""), "clase": clase, "puntos": [[entero(x), entero(y)] for x, y in pol]})
    with open(os.path.join(salida, "zonas.json"), "w", encoding="utf-8") as f:
        json.dump({"set": sid, "unidad": "m", "zonas": zonas}, f, ensure_ascii=False, separators=(",", ":"))
    print("zonas: %d (%d con nombre)" % (len(zonas), sum(1 for z in zonas if z["nombre"])))

    # lugares: los de la receta de las vías que caen en la caja, y los nodos con nombre (lon/lat, como en un set de país)
    lugares = {}
    for lg in receta.get("lugares", []):
        lat, lon = lg["pos"]
        if dentro(xy(lon, lat)):
            lugares[lg["id"]] = {"nombre": lg["nombre"], "lon": round(lon, 6), "lat": round(lat, 6), "clase": "receta", "peso": 1.0}
    peso = {"suburb": 0.8, "quarter": 0.7, "neighbourhood": 0.6}
    for e in sorted((e for e in els if e.get("type") == "node" and e.get("tags", {}).get("name")), key=lambda e: e["id"]):
        t = e["tags"]
        if not dentro(xy(e["lon"], e["lat"])):
            continue
        lid = slug(t["name"])
        if not lid or lid in lugares:
            continue
        clase = t.get("place") or t.get("amenity") or t.get("tourism")
        lugares[lid] = {"nombre": t["name"], "lon": round(e["lon"], 6), "lat": round(e["lat"], 6), "clase": clase, "peso": peso.get(clase, 0.5)}
    # m503 · `lugares_extra`: un lugar que es una VÍA y no un nodo (un puente). Su punto es el medio de sus vías de OSM y sus
    # extremos, los de esas vías: nada se escribe a mano. Cada vía tiene que seguir en la fuente con la etiqueta que la
    # identifica (un id de OSM se puede reusar o partir): si no, el set no se arma
    vias_osm = {e["id"]: e for e in els if e.get("type") == "way" and e.get("geometry")}
    for ex in S.get("lugares_extra") or []:
        clave, valor = ex["etiqueta"]
        vs = []
        for wid in ex["osm_vias"]:
            e = vias_osm.get(wid)
            if e is None or e.get("tags", {}).get(clave) != valor:
                raise RuntimeError("lugares_extra «%s»: la vía %d de OpenStreetMap %s: verifica el lugar otra vez en la fuente"
                                   % (ex["id"], wid, "ya no está en la caja" if e is None else "ya no lleva %s = %s" % (clave, valor)))
            vs.append(e)
        medios, cabos, largos = [], [[], []], []
        for e in vs:
            g = [(p["lon"], p["lat"]) for p in e["geometry"] if p]
            m = [xy(*q) for q in g]
            d = [math.hypot(b_[0] - a_[0], b_[1] - a_[1]) for a_, b_ in zip(m, m[1:])]
            L, s_ = sum(d), 0.0
            largos.append(L)
            for (a_, b_), dd in zip(zip(g, g[1:]), d):       # el punto medio a lo largo de la vía
                if s_ + dd >= L / 2:
                    u = (L / 2 - s_) / (dd or 1)
                    medios.append((a_[0] + (b_[0] - a_[0]) * u, a_[1] + (b_[1] - a_[1]) * u))
                    break
                s_ += dd
            # sus dos cabos, cada uno con el cabo más cercano de la primera vía (las calzadas van en sentidos contrarios)
            ref = [vs[0]["geometry"][0], vs[0]["geometry"][-1]]
            for q in (g[0], g[-1]):
                k = min((0, 1), key=lambda i: math.hypot(*[a_ - b_ for a_, b_ in zip(xy(*q), xy(ref[i]["lon"], ref[i]["lat"]))]))
                cabos[k].append(q)
        if not all(cabos) or not all(dentro(xy(*q)) for q in medios + cabos[0] + cabos[1]):
            raise RuntimeError("lugares_extra «%s»: sus vías no caben enteras en la caja del set" % ex["id"])
        prom = lambda qs: [round(sum(q[0] for q in qs) / len(qs), 6), round(sum(q[1] for q in qs) / len(qs), 6)]
        lon, lat = prom(medios)
        lugares[ex["id"]] = {"nombre": ex["nombre"], "lon": lon, "lat": lat, "clase": ex.get("clase", "via"), "peso": 1.0,
                             "osm": ["way/%d" % w for w in ex["osm_vias"]], "etiqueta": "%s = %s" % (clave, valor),
                             "largo_m": entero(sum(largos) / len(largos)), "extremos": [prom(cabos[0]), prom(cabos[1])],
                             "fuente": "OpenStreetMap: el medio de %s (%s = %s)" % (" y ".join("way/%d" % w for w in ex["osm_vias"]), clave, valor)}
    with open(os.path.join(salida, "lugares.json"), "w", encoding="utf-8") as f:
        json.dump({"set": sid, "lugares": lugares}, f, ensure_ascii=False, indent=0, separators=(",", ":"))
    print("lugares: %d" % len(lugares))
    return {"calles": dict(osm, atribucion="Calles: © OpenStreetMap"), "edificios": dict(osm, atribucion="Edificios: © OpenStreetMap"),
            "agua": dict(osm, atribucion="Agua: © OpenStreetMap"), "zonas": dict(osm, atribucion="Zonas verdes: © OpenStreetMap"),
            "lugares": dict(osm, atribucion="Lugares: © OpenStreetMap")}


def construir_ciudad(sid, S, solo=None):
    cache = os.path.join(RAIZ, "sesiones", "_descargas", "sets3d", sid)
    salida = os.path.join(RAIZ, "design", "sets3d", sid)
    os.makedirs(cache, exist_ok=True); os.makedirs(salida, exist_ok=True)
    ruta_f = os.path.join(salida, "fuente.json")
    fuente = {"set": sid, "escala": "ciudad", "nombre": S["nombre"], "caja": S["caja"], "capas": {}}
    if os.path.exists(ruta_f):
        with open(ruta_f, encoding="utf-8") as f:
            fuente = json.load(f)
    hoy = datetime.date.today().isoformat()
    if solo in (None, "relieve"):
        ancho, alto = tamano_ciudad(S)
        info = capa_relieve(sid, dict(S, ancho=ancho, alto=alto), cache, salida)
        info["fuente"] = info["fuente"].replace("zoom %d" % S["zoom"], "zoom %d (≈ %d m por celda)" % (S["zoom"], S["celda_m"]))
        info["descarga"] = hoy
        fuente["capas"]["relieve"] = info
    if solo is None or solo in ("calles", "edificios", "agua", "zonas", "lugares"):
        fuente["capas"].update(capas_ciudad(sid, S, cache, salida))
    orden = [k for k in ("relieve", "calles", "edificios", "agua", "zonas", "lugares") if k in fuente["capas"]]
    fuente["escala"] = "ciudad"
    fuente["pie"] = "Relieve: Mapzen Terrain Tiles · Calles, edificios y lugares: © OpenStreetMap (ODbL)"
    fuente["pie_claves"] = {"relieve": "Mapzen", "calles": "OpenStreetMap", "edificios": "OpenStreetMap", "agua": "OpenStreetMap",
                            "zonas": "OpenStreetMap", "lugares": "OpenStreetMap"}
    fuente["capas"] = {k: fuente["capas"][k] for k in orden}
    with open(ruta_f, "w", encoding="utf-8") as f:
        json.dump(fuente, f, ensure_ascii=False, indent=1)
    print("fuente.json: " + fuente["pie"])


def revisar_ciudad(sid):
    S = SETS[sid]
    d = os.path.join(RAIZ, "design", "sets3d", sid)
    fallas = []

    def falla(m):
        fallas.append(m); print("  FALLA " + m)
    capas = ("relieve.png", "relieve.json", "calles.json", "edificios.json", "agua.json", "zonas.json", "lugares.json", "fuente.json")
    for f in capas:
        if not os.path.exists(os.path.join(d, f)):
            falla("falta %s (corre: python3 scripts/build_set3d.py %s)" % (f, sid))
    if fallas:
        return 1
    carga = lambda f: json.load(open(os.path.join(d, f), encoding="utf-8"))
    M = carga("relieve.json")
    w, h, filas = png_leer(os.path.join(d, "relieve.png"))
    if (w, h) != (M["ancho"], M["alto"]):
        falla("relieve.png mide %d×%d y relieve.json dice %d×%d" % (w, h, M["ancho"], M["alto"]))
    for i, j, v in M["muestras"]:
        if filas[j][3 * i] * 256 + filas[j][3 * i + 1] - M["desfase_m"] != v:
            falla("relieve: la muestra (%d, %d) no coincide" % (i, j))
    for k in ("m_lon", "m_lat"):
        if not M["proyeccion"].get(k):
            falla("relieve.json: la proyección de una ciudad va en metros (falta %s)" % k)
    if "base_m" not in M:
        falla("relieve.json: falta base_m (el suelo de la maqueta)")
    C, E, A, Zo, L = carga("calles.json"), carga("edificios.json"), carga("agua.json"), carga("zonas.json"), carga("lugares.json")["lugares"]
    if len(C["calles"]) < 200 or not any(q["clase"] in ("autopista", "primaria") for q in C["calles"]):
        falla("calles: muy pocas (%d) o sin autopistas ni primarias" % len(C["calles"]))
    if not C.get("arterias"):
        falla("calles: ninguna arteria con nombre de la receta de las vías")
    if len(E["edificios"]) < 500:
        falla("edificios: solo %d" % len(E["edificios"]))
    if any(len(e) < 7 or len(e) % 2 == 0 or not 2 <= e[0] <= 400 for e in E["edificios"]):
        falla("edificios: hay alguno sin [altura, x0, y0, x1, y1, x2, y2…] o con una altura imposible")
    if not Zo["zonas"]:
        falla("zonas: ninguna zona verde")
    for i in S.get("lugares_obligatorios", []):
        if i not in L:
            falla("lugares: falta «%s»" % i)
    c = S["caja"]
    for i, l in L.items():
        if not (c["lon_min"] <= l["lon"] <= c["lon_max"] and c["lat_min"] <= l["lat"] <= c["lat_max"]):
            falla("lugares: «%s» cae fuera de la caja" % i)
    # m503: un lugar extra (una vía: un puente) trae de dónde salió y, si es un puente, su tramo marcado `puente` en calles.json
    # (sin la marca, las piezas `calles` y `carretera` no tienden tablero y la vía baja al fondo del barranco)
    xy = proyector_m(S)
    for ex in S.get("lugares_extra") or []:
        l = L.get(ex["id"])
        if not l:
            continue
        if not (l.get("osm") and l.get("fuente") and len(l.get("extremos") or []) == 2):
            falla("lugares: «%s» (lugar extra) no trae sus vías de OSM, su fuente y sus dos extremos" % ex["id"])
        elif ex.get("clase") == "puente":
            x, y = xy(l["lon"], l["lat"])
            cerca = [q for q in C["calles"] if q.get("puente") and min(math.hypot(p[0] - x, p[1] - y) for p in q["puntos"]) <= l.get("largo_m", 0) / 2 + 30]
            if not cerca:
                falla("calles: ningún tramo marcado `puente` junto a «%s»: sin la marca la vía no cruza por su tablero" % ex["id"])
    Fu = carga("fuente.json")
    if Fu.get("escala") != "ciudad":
        falla("fuente.json: `escala` debe ser «ciudad»")
    for k in ("relieve", "calles", "edificios", "agua", "zonas", "lugares"):
        cc = Fu["capas"].get(k) or {}
        if not all(cc.get(x) for x in ("fuente", "licencia", "descarga", "atribucion")):
            falla("fuente.json: la capa «%s» no trae fuente, licencia, descarga y atribución" % k)
        clave = (Fu.get("pie_claves") or {}).get(k)
        if not clave or clave not in Fu.get("pie", ""):
            falla("fuente.json: el pie no nombra la fuente de la capa «%s»" % k)
    peso = sum(os.path.getsize(os.path.join(d, f)) for f in capas)
    if peso > 5e6:
        falla("el set pesa %.1f MB (tope 5 MB en el repositorio): achica la caja o simplifica más" % (peso / 1e6))
    print("%s (ciudad): relieve %d×%d (%d a %d m) · %d calles, %d arterias · %d edificios (%d con altura) · %d agua · %d zonas · %d lugares · %.2f MB · %s"
          % (sid, w, h, M["min_m"], M["max_m"], len(C["calles"]), len(C["arterias"]), len(E["edificios"]), E["con_altura"],
             len(A["poligonos"]) + len(A["rios"]), len(Zo["zonas"]), len(L), peso / 1e6, "OK" if not fallas else "%d fallas" % len(fallas)))
    return 1 if fallas else 0


ORDEN_PAIS = ("relieve", "fallas", "frontera", "lugares", "rios", "lagos", "carreteras")
PIE_CLAVES_PAIS = {"relieve": "Mapzen", "fallas": "GEM", "lugares": "OpenStreetMap", "rios": "OpenStreetMap", "lagos": "OpenStreetMap",
                   "carreteras": "OpenStreetMap", "divisiones": "geoBoundaries"}   # divisiones no va en el pie del set: la pone quien usa la pieza mapadato
PIE_MAX = 132   # lo que cabe en el pie del video (dos renglones; M3D7 en maqueta3d.py)
PIE_CORTO = (("Mapzen Terrain Tiles", "Mapzen"), (" · Frontera: Natural Earth", ""))   # Natural Earth es dominio público: no exige atribución


def pie_de(atribuciones):
    """«Capa: fuente» de cada capa → el pie sugerido, con las capas de una misma fuente juntas («Lugares, ríos, lagos y
    carreteras: © OpenStreetMap»): cada capa con la suya no cabe en los dos renglones del pie."""
    grupos = {}
    for a in atribuciones:
        capa, _, quien = a.partition(": ")
        grupos.setdefault(quien, []).append(capa)
    partes = []
    for quien, capas in grupos.items():
        capas = [capas[0]] + [c[0].lower() + c[1:] for c in capas[1:]]
        partes.append("%s: %s" % (capas[0] if len(capas) == 1 else ", ".join(capas[:-1]) + " y " + capas[-1], quien))
    pie = " · ".join(partes)
    for largo, corto in PIE_CORTO:      # si no cabe: primero los nombres largos (la palabra clave de M3D7 se queda)
        if len(pie) > PIE_MAX:
            pie = pie.replace(largo, corto)
    return pie


def construir(sid, solo=None):
    S = SETS[sid]
    if S.get("escala") == "ciudad" and solo == "arterias":
        return rehacer_arterias(sid, S)
    if S.get("escala") == "ciudad" and solo == "niveles":
        return rehacer_niveles(sid, S)
    if S.get("escala") == "ciudad":
        return construir_ciudad(sid, S, solo)
    cache = os.path.join(RAIZ, "sesiones", "_descargas", "sets3d", sid)
    salida = os.path.join(RAIZ, "design", "sets3d", sid)
    os.makedirs(cache, exist_ok=True); os.makedirs(salida, exist_ok=True)
    ruta_f = os.path.join(salida, "fuente.json")
    fuente = {"set": sid, "nombre": S["nombre"], "caja": S["caja"], "capas": {}}
    if os.path.exists(ruta_f):
        with open(ruta_f, encoding="utf-8") as f:
            fuente = json.load(f)
    fuente["caja"] = S["caja"]            # m416: la caja del set es la del relieve (la de un fuente.json viejo quedaba atrás)
    hoy = datetime.date.today().isoformat()
    for capa, fn in CAPAS.items():
        if solo and capa != solo:
            continue
        if (capa in CAPAS_OPCIONALES and not S.get(CAPAS_OPCIONALES[capa])) or (S.get("capas") and capa not in S["capas"]):
            if solo:
                raise RuntimeError("la capa «%s» no aplica al set %s" % (capa, sid))
            continue                      # la capa no aplica a este set (sin su configuración, o fuera de `capas`)
        info = fn(sid, S, cache, salida)
        info["descarga"] = hoy
        fuente["capas"][capa] = info
    orden = [k for k in ORDEN_PAIS if k in fuente["capas"]]
    fuente["capas"] = dict([(k, fuente["capas"][k]) for k in orden] + [(k, v) for k, v in fuente["capas"].items() if k not in orden])
    fuente["pie"] = pie_de(fuente["capas"][k]["atribucion"] for k in orden)
    # lo mínimo que el pie del video debe nombrar (M3D7): una palabra clave por capa con licencia de atribución
    fuente["pie_claves"] = {k: v for k, v in PIE_CLAVES_PAIS.items() if k in fuente["capas"]}
    with open(ruta_f, "w", encoding="utf-8") as f:
        json.dump(fuente, f, ensure_ascii=False, indent=1)
    print("fuente.json: " + fuente["pie"])


def revisar(sid):
    S = SETS[sid]
    if S.get("escala") == "ciudad":
        return revisar_ciudad(sid)
    d = os.path.join(RAIZ, "design", "sets3d", sid)
    fallas = []
    def falla(m):
        fallas.append(m); print("  FALLA " + m)
    for f in ("relieve.png", "relieve.json", "fallas.json", "frontera.json", "lugares.json", "fuente.json"):
        if not os.path.exists(os.path.join(d, f)):
            falla("falta %s (corre: python3 scripts/build_set3d.py %s)" % (f, sid))
    if fallas:
        return 1
    carga = lambda f: json.load(open(os.path.join(d, f), encoding="utf-8"))
    M = carga("relieve.json")
    w, h, filas = png_leer(os.path.join(d, "relieve.png"))
    if (w, h) != (M["ancho"], M["alto"]):
        falla("relieve.png mide %d×%d y relieve.json dice %d×%d" % (w, h, M["ancho"], M["alto"]))
    for i, j, v in M["muestras"]:
        got = filas[j][3 * i] * 256 + filas[j][3 * i + 1] - M["desfase_m"]
        if got != v:
            falla("relieve: la muestra (%d, %d) da %d y debía dar %d" % (i, j, got, v))
    peso = os.path.getsize(os.path.join(d, "relieve.png"))
    if peso > 2.6e6:
        falla("relieve.png pesa %.1f MB (tope ≈ 2.5 MB)" % (peso / 1e6))
    lo, hi = S.get("max_m", (3500, 4400))
    if not (lo <= M["max_m"] <= hi):
        falla("relieve: la altura máxima es %d m (debía caer entre %d y %d m; en Guatemala, el Tajumulco mide 4 220 m)" % (M["max_m"], lo, hi))
    F = carga("fallas.json")
    for n in S.get("fallas_obligatorias", ("Motagua Fault", "Western Motagua Fault", "Mixco Fault", "Polochic Fault")):
        if n not in F["nombres"]:
            falla("fallas: falta «%s»" % n)
    B = carga("frontera.json")
    if not B["anillos"] or len(B["anillos"][0]) < 50:
        falla("frontera: el contorno tiene muy pocos puntos")
    L = carga("lugares.json")["lugares"]
    for dep, (n, i) in S["cabeceras"].items():
        if i not in L or L[i].get("cabecera_de") != dep:
            falla("lugares: falta la cabecera de %s (%s, id «%s»)" % (dep, n, i))
    for n in S["obligatorios"]:
        s = S["alias"].get(slug(n), slug(n))
        if s not in L and not any(slug(v["nombre"]) == slug(n) for v in L.values()):
            falla("lugares: falta «%s»" % n)
    c = S["caja"]
    for i, l in L.items():
        if not (c["lon_min"] <= l["lon"] <= c["lon_max"] and c["lat_min"] <= l["lat"] <= c["lat_max"]):
            falla("lugares: «%s» cae fuera de la caja" % i)
    # m503: un lugar extra (una vía: un puente) trae de dónde salió y, si es un puente, su tramo marcado `puente` en calles.json
    # (sin la marca, las piezas `calles` y `carretera` no tienden tablero y la vía baja al fondo del barranco)
    xy = proyector_m(S)
    for ex in S.get("lugares_extra") or []:
        l = L.get(ex["id"])
        if not l:
            continue
        if not (l.get("osm") and l.get("fuente") and len(l.get("extremos") or []) == 2):
            falla("lugares: «%s» (lugar extra) no trae sus vías de OSM, su fuente y sus dos extremos" % ex["id"])
        elif ex.get("clase") == "puente":
            x, y = xy(l["lon"], l["lat"])
            cerca = [q for q in C["calles"] if q.get("puente") and min(math.hypot(p[0] - x, p[1] - y) for p in q["puntos"]) <= l.get("largo_m", 0) / 2 + 30]
            if not cerca:
                falla("calles: ningún tramo marcado `puente` junto a «%s»: sin la marca la vía no cruza por su tablero" % ex["id"])
    Fu = carga("fuente.json")
    detalle = revisar_detalle(sid, S, d, carga, falla)
    for k in ("relieve", "fallas", "frontera", "lugares") + tuple(detalle):
        cc = Fu["capas"].get(k) or {}
        if not all(cc.get(x) for x in ("fuente", "licencia", "descarga", "atribucion")):
            falla("fuente.json: la capa «%s» no trae fuente, licencia, descarga y atribución" % k)
        clave = PIE_CLAVES_PAIS.get(k)
        if clave and ((Fu.get("pie_claves") or {}).get(k) != clave or (clave not in Fu.get("pie", "") and k not in FUERA_DEL_PIE)):
            falla("fuente.json: el pie no nombra la fuente de la capa «%s» («%s»; rehaz la capa: build_set3d.py %s --capa %s)" % (k, clave, sid, k))
    if len(Fu.get("pie", "")) > PIE_MAX:
        falla("fuente.json: el pie sugerido tiene %d caracteres y caben %d" % (len(Fu["pie"]), PIE_MAX))
    print("%s: relieve %d×%d (%d KB, %d a %d m) · %d trazos de falla · frontera %d puntos · %d lugares%s · %s"
          % (sid, w, h, peso // 1024, M["min_m"], M["max_m"], len(F["trazos"]), len(B["anillos"][0]), len(L),
             "".join(" · " + x for x in detalle.values()), "OK" if not fallas else "%d fallas" % len(fallas)))
    return 1 if fallas else 0


TOPE_KB = {"rios": 300, "lagos": 150, "carreteras": 400, "divisiones": 450}
FUERA_DEL_PIE = ("divisiones",)   # capas que no van en el pie del set (no caben): el pie del video las nombra si su pieza las usa (M3D7)
MUNICIPIOS_GT = 340   # INE: los municipios de Guatemala (Petatán, Sipacate, Raxruhá, La Blanca… ya incluidos)   # lo que cada capa de detalle puede pesar en el repositorio


def revisar_detalle(sid, S, d, carga, falla):
    """Las capas de detalle del mapa (rios, lagos, carreteras): son opcionales (un set puede no traerlas), pero la que
    está se revisa: peso, forma, que todo caiga en la caja y que no falte lo que el país no puede no tener.
    → {capa: resumen} de las que hay."""
    c, hay = S["caja"], {}
    dentro = lambda q: c["lon_min"] <= q[0] <= c["lon_max"] and c["lat_min"] <= q[1] <= c["lat_max"]

    def lineas_ok(capa, quien, lineas, minimo):
        if not lineas or any(len(l) < minimo for l in lineas):
            falla("%s: «%s» tiene una línea de menos de %d puntos (o ninguna)" % (capa, quien, minimo))
        elif not all(isinstance(q, list) and len(q) == 2 and dentro(q) for l in lineas for q in l):
            falla("%s: «%s» tiene puntos fuera de la caja del set (o que no son [lon, lat])" % (capa, quien))

    for capa, clave, obligatorios, campo, minimo in (("rios", "rios", "rios_obligatorios", "lineas", 2), ("lagos", "lagos", "lagos_obligatorios", "anillos", 3),
                                                     ("carreteras", "carreteras", "carreteras_obligatorias", "lineas", 2)):
        ruta = os.path.join(d, capa + ".json")
        if not os.path.exists(ruta):
            continue
        kb = os.path.getsize(ruta) / 1024.0
        if kb > TOPE_KB[capa]:
            falla("%s.json pesa %d KB (tope %d KB): sube la tolerancia o el mínimo en SETS" % (capa, kb, TOPE_KB[capa]))
        lista = carga(capa + ".json")[clave]
        ids = [x["id"] for x in lista]
        if len(set(ids)) != len(ids):
            falla("%s: hay ids repetidos" % capa)
        for x in lista:
            lineas_ok(capa, x["id"], x.get(campo), minimo)
        for o in S.get(obligatorios, []):
            if o not in ids:
                falla("%s: falta «%s»" % (capa, o))
        if capa == "rios" and any(x.get("orden") not in (1, 2, 3) for x in lista):
            falla("rios: cada río lleva `orden` 1, 2 o 3")
        if capa == "carreteras" and any(x.get("clase") not in CLASES_CARRETERA for x in lista):
            falla("carreteras: cada ruta lleva `clase` %s" % " o ".join(CLASES_CARRETERA))
        hay[capa] = "%d %s (%d KB)" % (len(lista), {"rios": "ríos", "lagos": "lagos", "carreteras": "rutas"}[capa], round(kb))
    ruta = os.path.join(d, "divisiones.json")
    if os.path.exists(ruta):
        kb = os.path.getsize(ruta) / 1024.0
        if kb > TOPE_KB["divisiones"]:
            falla("divisiones.json pesa %d KB (tope %d KB): sube DIV_TOL_KM" % (kb, TOPE_KB["divisiones"]))
        D = carga("divisiones.json")
        ids = [x["id"] for x in D["departamentos"]]
        if sorted(ids) != ["GT%02d" % i for i in range(1, 23)]:
            falla("divisiones: los departamentos no son GT01–GT22")
        for x in D["departamentos"] + D["municipios"]:
            lineas_ok("divisiones", x["id"], x.get("anillos"), 3)
            if not (isinstance(x.get("rotulo"), list) and dentro(x["rotulo"])):
                falla("divisiones: «%s» sin punto de rótulo dentro de la caja" % x["id"])
        mids = [m["id"] for m in D["municipios"]]
        if len(set(mids)) != len(mids):
            falla("divisiones: hay municipios repetidos")
        for x in D["departamentos"]:
            if x.get("municipios") != sum(1 for m in D["municipios"] if m["depto"] == x["id"]) or not x.get("municipios"):
                falla("divisiones: %s no cuadra con sus municipios" % x["id"])
        if len(mids) != MUNICIPIOS_GT:
            falla("divisiones: %d municipios (Guatemala tiene %d)" % (len(mids), MUNICIPIOS_GT))
        hay["divisiones"] = "%d departamentos y %d municipios (%d KB)" % (len(ids), len(mids), round(kb))
    return hay


def main():
    ap = argparse.ArgumentParser(description="Arma (o revisa) un set 3D de geodatos para la maqueta de /video-3d.",
                                 epilog="Sets: " + ", ".join(SETS))
    ap.add_argument("set", nargs="?", help="id del set (carpeta de design/sets3d/)")
    ap.add_argument("--check", action="store_true", help="solo revisa el set ya escrito (sin red)")
    ap.add_argument("--capa", choices=list(CAPAS) + ["calles", "edificios", "agua", "zonas", "arterias", "niveles"],
                    help="rehace solo esa capa (en una ciudad, calles|edificios|agua|zonas|lugares rehacen las cinco de OSM; arterias: suma las de `arterias_calles` al calles.json ya escrito, sin red; niveles: marca puentes y niveles de OSM en el calles.json ya escrito, con una consulta chica)")
    ap.add_argument("--lista", action="store_true", help="los sets que sabe armar, con su escala")
    a = ap.parse_args()
    if a.lista:
        for k, v in SETS.items():
            print("%-10s escala %-7s %s" % (k, v.get("escala", "pais"), v["nombre"]))
        return 0
    if not a.set:
        ap.print_usage(sys.stderr)
        return 2
    if a.set not in SETS:
        print("set desconocido: %s (hay: %s)" % (a.set, ", ".join(SETS)), file=sys.stderr)
        return 2
    if not a.check:
        try:
            construir(a.set, a.capa)
        except (RuntimeError, AssertionError, subprocess.CalledProcessError) as e:
            print("FALLA al armar el set: %s" % e, file=sys.stderr)
            return 1
    return revisar(a.set)


if __name__ == "__main__":
    sys.exit(main())
