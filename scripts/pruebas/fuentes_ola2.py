#!/usr/bin/env python3
"""Pruebas de la ola 2 · fuentes y verificación (scripts/historia.py), sin red, sin créditos y sin render:
  m523  usda.gov (apps.fas.usda.gov) cuenta como oficial; el sitio de un gremio no entra a ninguna lista global.
  m486  las agencias de la ONU con dominio propio (unfpa.org, unicef.org, who.int, paho.org, wfp.org, unhcr.org,
        acnur.org, ilo.org) cuentan como oficiales.
  m530  springer.com y *.ac.uk son académicas; el crédito de una agencia al pie del texto («(EFE)» cerrando el último
        párrafo, «Fuente: EFE», «Con información de AFP», «EFE» sola en la última línea) cuenta como la agencia; una
        mención en el cuerpo, «Foto: EFE» y el crédito bajo una foto no.
  m486 + m507 + m518  `dominios_propios` de video3d.json en un TRABAJO 3D (sin encuadre.json) y `leer --trabajo`.
  m473  la clase «geodato»: un set de design/sets3d cuenta como una_fuente solo con `calculo` y tipo_hecho «estimacion».
  m493  el aviso de OSM/Nominatim/Overpass en `leer` y en `hechos --check`.
  m474  `valor: [mínimo, máximo]` pasa H1 (y [máximo, mínimo] no); la cita corta y la cita que no está tienen cada una
        su mensaje; `consolidar` respalda los dos extremos del rango.
Todo lo que escribe va a un directorio temporal. Exit 0 ok · 1 falla."""
import contextlib
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import historia as HI  # noqa: E402

F = []
TMP = tempfile.mkdtemp(prefix="fuentes_ola2_")
DESC = os.path.join(TMP, "descargas")
os.makedirs(DESC)
HI.DESCARGAS = DESC   # la caché de `leer`, fuera del repo (los subprocesos la reciben por HISTORIA_DESCARGAS)


def ok(cond, que):
    if not cond:
        F.append(que)
    return bool(cond)


def escribir(ruta, datos):
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    with open(ruta, "w", encoding="utf-8") as f:
        if isinstance(datos, str):
            f.write(datos)
        else:
            json.dump(datos, f, ensure_ascii=False)
    return ruta


def leer(ruta):
    with open(ruta, encoding="utf-8") as f:
        return json.load(f)


def historia(*args):
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "historia.py")] + [str(x) for x in args], cwd=RAIZ,
                       capture_output=True, text=True, env=dict(os.environ, HISTORIA_DESCARGAS=DESC))
    return r.returncode, r.stdout + r.stderr


def guardada(url, texto):
    """Una fuente ya leída en la caché de prueba (como la deja `leer`, con la clase de cuando se guardó) → su .txt."""
    base = HI.ruta_fuente(url)
    escribir(base + ".txt", texto)
    escribir(base + ".json", {"url": url, "leida_de": url, "dominio": HI.FW.dominio(url), "clase": None, "titulo": "prueba", "fecha": None,
                              "og_image": None, "formato": "html", "archivo": base + ".txt", "caracteres": len(texto), "agencia": None})
    return base + ".txt"


# ---------- m523, m486, m530: las tablas ----------
for url, clase, grupo in (("https://apps.fas.usda.gov/newgainapi/api/Report/x", "oficial", "usda.gov"),
                          ("https://www.usda.gov/x", "oficial", "usda.gov"),
                          ("https://www.eird.org/esp/revista/No1_2001/pagina9.htm", "oficial", "eird.org"),   # m546
                          ("https://www.undrr.org/publication/x", "oficial", "undrr.org"),
                          ("https://guatemala.unfpa.org/sites/default/files/x.pdf", "oficial", "unfpa.org"),
                          ("https://data.unicef.org/x", "oficial", "unicef.org"), ("https://apps.who.int/x", "oficial", "who.int"),
                          ("https://iris.paho.org/x", "oficial", "paho.org"), ("https://www.wfp.org/x", "oficial", "wfp.org"),
                          ("https://www.unhcr.org/x", "oficial", "unhcr.org"), ("https://www.acnur.org/x", "oficial", "acnur.org"),
                          ("https://ilostat.ilo.org/x", "oficial", "ilo.org"),
                          ("https://link.springer.com/chapter/10.1007/x", "academica", "link.springer.com"),
                          ("https://books.ed.ac.uk/edinburgh-diamond/x", "academica", "books.ed.ac.uk"),
                          ("https://www.geog.cam.ac.uk/x", "academica", "geog.cam.ac.uk")):
    ok(HI.clasificar(url) == (clase, grupo), "%s no es (%s, %s): %s" % (url, clase, grupo, HI.clasificar(url)))
for url in ("https://www.guatecana.com/x", "https://usda.gov.ejemplo.com/x", "https://fakeac.uk/x", "https://notspringer.com/x",
            "https://www.cooperativa.cl/x"):
    ok(HI.clasificar(url)[0] is None, "m523/m530: %s cuenta sin estar en ninguna lista: %s" % (url, HI.clasificar(url)))
ok(HI.clasificar("https://www.guatecana.com/x", ["guatecana.com"]) == ("empresa", "guatecana.com"),
   "m523: el sitio del gremio no cuenta como empresa con dominios_propios")

# ---------- m530: el crédito de la agencia al pie ----------
P = ["El deslave que sepultó la aldea dejó cientos de desaparecidos y obligó a suspender la búsqueda entre el lodo, informaron "
     "las autoridades locales tras una reunión con los vecinos y los cuerpos de socorro que trabajan en la zona.",
     "Los bomberos explicaron que el terreno sigue inestable y que las lluvias de los últimos días impiden el paso de la "
     "maquinaria pesada hacia las comunidades de la orilla del lago, donde vivían unas mil cuatrocientas personas.",
     "El alcalde pidió declarar el lugar camposanto y los líderes comunitarios respaldaron la propuesta en una asamblea "
     "abierta, a la que llegaron sobrevivientes de las aldeas vecinas con listas de los familiares que aún buscan.",
     "Esa decisión, explicó el vicepresidente, la puede tomar el alcalde junto a su consejo municipal, \"siempre y cuando la "
     "mayoría de los sobrevivientes estén de acuerdo\"."]
# la nota pasa de AGENCIA_CARACTERES: lo que cierra el texto queda fuera de «la firma de arriba» y lo decide el pie
P = ["%s %s" % (antes, x) for antes in ("Primer parte del día.", "Segundo parte, a media tarde.", "Tercer parte, ya de noche.") for x in P[:3]] + P
CUERPO = "Portada\n\nInternacional\n\nGuatemala declara camposanto una aldea sepultada\n\n" + "\n\n".join(P)
ok(len(CUERPO) - len(P[-1]) > HI.AGENCIA_CARACTERES and len(set(P)) == len(P) and min(len(x) for x in P) >= HI.PIE_PARRAFO_CARACTERES,
   "la nota de prueba no sirve: su último párrafo cae en los primeros %d caracteres" % HI.AGENCIA_CARACTERES)
PIE = "\n\nTemas relacionados\n\nGuatemala\n\nLluvias\n\nTérminos y condiciones"
URL_C = "https://www.cooperativa.cl/noticias/mundo/guatemala/x.html"
for nombre, texto, espera in (
        ("«(EFE)» cerrando el último párrafo", CUERPO + " (EFE)" + PIE, "efe"),
        ("«Fuente: EFE»", CUERPO + "\n\nFuente: EFE" + PIE, "efe"),
        ("«FUENTE: Agencia EFE.»", CUERPO + "\n\nFUENTE: Agencia EFE." + PIE, "efe"),
        ("«Con información de AFP»", CUERPO + "\n\nCon información de AFP" + PIE, "afp"),
        ("«Con información de la agencia AP» al final de su línea", CUERPO + " Con información de la agencia AP." + PIE, "ap"),
        ("«EFE» sola en la última línea", CUERPO + "\n\nEFE" + PIE, "efe"),
        ("«Agencia Reuters» sola", CUERPO + "\n\nAgencia Reuters\n", "reuters"),
        ("una mención en el cuerpo", CUERPO.replace("explicó el vicepresidente", "explicó el vicepresidente a EFE") + PIE, None),
        ("«la agencia EFE informó» en el cuerpo", CUERPO + "\n\nLa agencia EFE informó que la búsqueda seguirá mañana." + PIE, None),
        ("«(EFE)» a mitad de una oración", CUERPO.replace("explicó el vicepresidente", "explicó (EFE) el vicepresidente") + PIE, None),
        ("«(EFE)» cerrando un párrafo que no es el último", "\n\n".join(P[:-2]) + " (EFE)\n\n" + "\n\n".join(P[-2:]) + PIE, None),
        ("«Foto: EFE» al pie", CUERPO + "\n\nFoto: EFE" + PIE, None),
        ("el crédito de una foto de arriba", "Portada\n\n" + P[0] + "\n\nReuters\n\nhide caption\n\n" + P[0] + "\n\nReuters\n\n" + "\n\n".join(P[1:]) + PIE, None),
        ("un pie de foto repetido y su crédito (npr.org)", "Portada\n\n" + P[0] + "\n\n" + P[1] + "\n\nReuters\n\nhide caption\n\n" + P[1] + "\n\nReuters\n\nNotas relacionadas", None),
        ("el crédito de una foto intercalada", "\n\n".join(P[:-2]) + "\n\nEFE\n\n" + "\n\n".join(P[-2:]) + PIE, None),
        ("«Fuente: EFE» bajo una foto intercalada", "\n\n".join(P[:-2]) + "\n\nFuente: EFE\n\n" + "\n\n".join(P[-2:]) + PIE, None),
        ("una nota de un solo párrafo", P[0] + "\n\nFuente: EFE", None),
        ("la agencia en una lista de etiquetas", CUERPO + "\n\nEtiquetas\n\nEFE\n\nLluvias", None)):
    arch = escribir(os.path.join(TMP, "pie.txt"), texto)
    ok(HI.agencia_de(arch) == espera, "m530: %s → %s (esperaba %s)" % (nombre, HI.agencia_de(arch), espera))
    ok(HI.clasificar(URL_C, (), arch) == (("medio", espera) if espera else (None, "cooperativa.cl")),
       "m530: %s → clasificar da %s" % (nombre, HI.clasificar(URL_C, (), arch)))
arch = escribir(os.path.join(TMP, "cabeza.txt"), "Happy Meals\nBy Associated Press\nKANSAS CITY (AP) texto")
ok(HI.agencia_de(arch) == "ap", "m530: la firma de arriba dejó de contar")
arch = escribir(os.path.join(TMP, "pdf.txt"), "\n".join(x[:90] for x in P) + "\nFuente: EFE\n")
ok(HI.agencia_de(arch) is None, "m530: un texto sin párrafos largos (un PDF) cuenta por su pie")

# ---------- m486, m507, m518: dominios_propios en un TRABAJO 3D ----------
T3 = os.path.join(TMP, "video3d-prueba")
V3 = {"tipo": "video3d", "slug": "prueba", "tema": "La red de EEGSA", "dominios_propios": ["https://www.EEGSA.com/", "agies.org", "", 7]}
escribir(os.path.join(T3, "video3d.json"), V3)
ok(HI.es_video3d(T3) and HI.encuadre(T3).get("dominios_propios") == ["eegsa.com", "agies.org"],
   "m507: encuadre() no toma dominios_propios de video3d.json: %s" % HI.encuadre(T3))
escribir(os.path.join(T3, "encuadre.json"), {"dominios_propios": ["otra.com"]})
ok(HI.encuadre(T3).get("dominios_propios") == ["otra.com"], "m507: con encuadre.json que trae la clave, manda el encuadre")
escribir(os.path.join(T3, "encuadre.json"), {"pregunta": "x"})
ok(HI.encuadre(T3) == {"pregunta": "x", "dominios_propios": ["eegsa.com", "agies.org"]}, "m507: un encuadre sin la clave no la toma de video3d.json")
os.remove(os.path.join(T3, "encuadre.json"))
TH = os.path.join(TMP, "historia-prueba")   # un TRABAJO que no es 3D (tiene video.json) no mira video3d.json
escribir(os.path.join(TH, "video3d.json"), V3)
escribir(os.path.join(TH, "video.json"), {"tipo": "historia"})
ok(HI.encuadre(TH) == {}, "m507: un TRABAJO con video.json leyó dominios_propios de video3d.json")
T0 = os.path.join(TMP, "video3d-sin")
escribir(os.path.join(T0, "video3d.json"), {"tipo": "video3d", "slug": "sin"})
ok(HI.encuadre(T0) == {}, "m507: un TRABAJO 3D sin dominios_propios no devuelve un encuadre vacío")

URL_E = "https://www.eegsa.com/informe-anual-2024"
TXT_E = "Informe anual. La red de distribución de EEGSA atiende a 1,487,000 clientes en Guatemala, Escuintla y Sacatepéquez."
ARCH_E = guardada(URL_E, TXT_E)
rc, out = historia("leer", URL_E)
ok(rc == 0 and "NO CUENTA: eegsa.com" in out and "--dominio-propio eegsa.com" in out, "m507: leer sin --trabajo no dice NO CUENTA con la salida\n" + out[:400])
rc, out = historia("leer", URL_E, "--trabajo", T3)
ok(rc == 0 and "CUENTA como fuente propia (clase «empresa»)" in out and "NO CUENTA" not in out and '"clase": "empresa"' in out,
   "m507: leer --trabajo no cuenta el dominio propio de video3d.json\n" + out[:400])
ok(leer(HI.ruta_fuente(URL_E) + ".json")["clase"] is None, "m507: leer --trabajo escribió la clase «empresa» en la caché común")
rc, out = historia("leer", URL_E, "--trabajo", T0)
ok(rc == 0 and "NO CUENTA: eegsa.com" in out, "m507: leer --trabajo cuenta un dominio que el TRABAJO no declara")
rc, out = historia("leer", URL_E, "--trabajo", os.path.join(TMP, "no-existe"))
ok(rc == 2, "m507: leer --trabajo con un TRABAJO que no existe no sale con 2 (rc %d)" % rc)
URL_U = "https://apps.fas.usda.gov/newgainapi/api/Report/sugar-annual"
guardada(URL_U, "Sugar Annual. Guatemala. " + "Sugar production is forecast at 2.6 million metric tons. " * 12)
rc, out = historia("leer", URL_U)   # la caché dice clase null (se guardó antes de m523): la clase se calcula con la tabla de hoy
ok(rc == 0 and "NO CUENTA" not in out and '"clase": "oficial"' in out, "m523: leer de una fuente guardada antes de sumar su dominio sigue en NO CUENTA\n" + out[:300])

CIFRA_E = {"id": "red-c01", "texto": "1,487,000 clientes", "valor": 1487000, "unidad": "clientes", "anio": 2024, "estado": "una_fuente",
           "fuentes": [{"medio": "EEGSA", "url": URL_E, "archivo": ARCH_E, "fecha": "2025-03-01",
                        "cita": "La red de distribución de EEGSA atiende a 1,487,000 clientes"}]}
HECHO_E = {"id": "red-h01", "fecha": "2024", "precision": "aprox", "texto": "EEGSA distribuye en Guatemala, Escuintla y Sacatepéquez",
           "estado": "una_fuente", "fuentes": [{"medio": "EEGSA", "url": URL_E, "archivo": ARCH_E, "fecha": "2025-03-01",
                                                "cita": "atiende a 1,487,000 clientes en Guatemala, Escuintla y Sacatepéquez"}]}
escribir(os.path.join(T3, "verificacion_red.json"), {"eje": "red", "hechos": [HECHO_E], "cifras": [CIFRA_E], "fotos": []})
rc, out = historia("hechos", T3, "--check", "--eje", "red")
ok(rc == 0 and "H1–H3 ok" in out, "m507: hechos --check no cuenta el dominio propio de video3d.json (rc %d)\n%s" % (rc, out[-500:]))
escribir(os.path.join(T0, "verificacion_red.json"), {"eje": "red", "hechos": [HECHO_E], "cifras": [CIFRA_E], "fotos": []})
rc, out = historia("hechos", T0, "--check", "--eje", "red")
ok(rc == 1 and "H2 red-c01: una_fuente pide ≥ 1 fuente válida" in out and "eegsa.com no cuenta para confirmar" in out,
   "m507: sin dominios_propios la fuente de la empresa contó (rc %d)\n%s" % (rc, out[-500:]))


# ---------- m473, m493, m474: revisar_eje ----------
def eje(hechos=(), cifras=(), casos=()):
    f, av = HI.revisar_eje({"eje": "geo", "hechos": [HECHO_E_GEO] + list(hechos), "cifras": list(cifras), "casos": list(casos)}, T3, [])
    return f, av


SET = "design/sets3d/guatemala/carreteras.json"
ok(os.path.isfile(os.path.join(RAIZ, SET)), "falta %s (el set de la prueba)" % SET)
CALC = "distancia haversine del Palacio Nacional (14.6391, -90.5079) al punto más cercano de la CA-2 en carreteras.json = 48.5 km"
GEO = {"medio": "OpenStreetMap (set guatemala, ODbL)", "archivo": SET, "fecha": "2026-11-16"}
HECHO_E_GEO = {"id": "geo-h01", "fecha": "2026", "precision": "aprox", "texto": "La CA-2 no entra a la capital: pasa a 48.5 km del Palacio Nacional",
               "estado": "una_fuente", "tipo_hecho": "estimacion", "calculo": CALC, "fuentes": [GEO]}
C_GEO = {"id": "geo-c01", "texto": "48.5 km", "valor": 48.5, "unidad": "km", "estado": "una_fuente", "tipo_hecho": "estimacion",
         "calculo": CALC, "fuentes": [GEO]}
f, av = eje(cifras=[C_GEO])
ok(f == [], "m473: un geodato con calculo y tipo_hecho estimacion no cuenta como una_fuente: %s" % f)
ok(HI.geodato_de(GEO) == (SET, "guatemala") and HI.geodato_de({"url": "./" + SET}) == (SET, "guatemala")
   and HI.geodato_de({"archivo": os.path.join(RAIZ, SET)}) == (SET, "guatemala"), "m473: geodato_de no reconoce el set por archivo, url o ruta absoluta")
ok(HI.geodato_de({"archivo": "design/sets3d/estilos.json"}) is None and HI.geodato_de({"archivo": "design/sets3d/../../x.json"}) is None
   and HI.geodato_de({"archivo": "sesiones/x/design/sets3d/guatemala/lugares.json"}) is None, "m473: geodato_de acepta algo que no es un set propio")
fx, avx = [], []
ok(HI.revisar_fuentes(C_GEO, [], fx, avx, "geo-c01")[0] == [] and [k for k, _, _ in HI.revisar_fuentes(C_GEO, [], [], [], "geo-c01", geodatos=True)[0]] == ["geodato"],
   "m473: la clase geodato sale sin pedirla (el gate de /explica no la conoce)")
for nombre, mut in (("sin calculo", lambda c: c.pop("calculo")), ("con calculo vacío", lambda c: c.update(calculo="  ")),
                    ("sin tipo_hecho", lambda c: c.pop("tipo_hecho")), ("con tipo_hecho acto", lambda c: c.update(tipo_hecho="acto"))):
    c = json.loads(json.dumps(C_GEO))
    mut(c)
    f, av = eje(cifras=[c])
    ok(any("H2 geo-c01: una_fuente pide ≥ 1 fuente válida" in x for x in f) and any("el geodato %s no cuenta" % SET in x for x in av),
       "m473: un geodato %s contó: %s | %s" % (nombre, f, av))
f, av = eje(cifras=[dict(C_GEO, fuentes=[dict(GEO, archivo="design/sets3d/guatemala/no_existe.json")])])
ok(any("el geodato design/sets3d/guatemala/no_existe.json no existe" in x for x in f), "m473: un set que no existe no falla: %s" % f)
f, av = eje(cifras=[dict(C_GEO, estado="confirmado")])
ok(any("H2 geo-c01: una cifra confirmada pide 2 fuentes" in x and "geodato" in x for x in f), "m473: un geodato solo confirmó una cifra: %s" % f)
MEDIO = {"medio": "Prensa Libre (maqueta)", "url": "https://www.prensalibre.com/maqueta/la-espiga-1990", "fecha": "1990-06-01",
         "archivo": "sesiones/_fixture_historia/fuentes/ori-1.txt", "cita": "En 1990 La Espiga abrió su sucursal número 25"}
f, av = eje(hechos=[dict(HECHO_E_GEO, id="geo-h02", estado="confirmado", fuentes=[GEO, MEDIO])])
ok(any("H2 geo-h02: confirmado pide 2 fuentes independientes" in x for x in f), "m473: un geodato completó las dos fuentes de «confirmado»: %s" % f)
f, av = eje(hechos=[dict(HECHO_E_GEO, id="geo-h02", texto="La CA-2 pasa a 51.2 km del Palacio Nacional")])
ok(any("H2 geo-h02: el número «51.2» del texto no está en sus citas ni en su `calculo`" in x for x in f),
   "m473: la medida de un hecho que no está en su calculo pasó: %s" % f)

URL_N = "https://nominatim.openstreetmap.org/search?q=Palacio+Nacional+Guatemala&format=json"
for url in (URL_N, "https://www.openstreetmap.org/way/1", "https://overpass-api.de/api/interpreter?data=x", "https://overpass.kumi.systems/api/x",
            "https://nominatim.geocoding.ai/search"):
    ok(HI.es_osm(url), "m493: %s no se reconoce como OSM/Nominatim/Overpass" % url)
for url in ("https://www.prensalibre.com/x", "https://wiki.osmfoundation.org/x", "https://www.eegsa.com/x"):
    ok(not HI.es_osm(url), "m493: %s se toma por OSM" % url)
C_OSM = {"id": "geo-c02", "texto": "48.5 km", "valor": 48.5, "unidad": "km", "estado": "una_fuente",
         "fuentes": [{"medio": "Nominatim", "url": URL_N, "archivo": None, "cita": "Palacio Nacional de la Cultura, 6A Avenida"}]}
f, av = eje(cifras=[C_OSM])
ok(any("H2 geo-c02: la fuente %s no tiene archivo local" % URL_N in x and HI.AVISO_OSM in x and "historia.py leer" not in x for x in f),
   "m493: una URL de Nominatim sin archivo no falla con su aviso: %s" % f)
ARCH_N = guardada(URL_N, '[{"display_name": "Palacio Nacional de la Cultura, 6A Avenida, Zona 1, Ciudad de Guatemala", "lat": "14.6391"}]' + " relleno" * 80)
f, av = eje(cifras=[dict(C_OSM, fuentes=[dict(C_OSM["fuentes"][0], archivo=ARCH_N)])])
ok(any("H2 geo-c02: una_fuente pide ≥ 1 fuente válida" in x for x in f) and any("nominatim.openstreetmap.org no cuenta para confirmar" in x
                                                                                  and HI.AVISO_OSM in x for x in av),
   "m493: una URL de Nominatim guardada contó o no trae su aviso: %s | %s" % (f, av))
rc, out = historia("leer", URL_N)
ok(rc == 0 and out.startswith("NO CUENTA: " + HI.AVISO_OSM) and out.count("NO CUENTA") == 1, "m493: leer de Nominatim no da su aviso\n" + out[:400])
escribir(os.path.join(T3, "verificacion_geo.json"), {"eje": "geo", "hechos": [HECHO_E_GEO], "cifras": [C_GEO, dict(C_OSM, id="geo-c03")], "fotos": []})
rc, out = historia("hechos", T3, "--check", "--eje", "geo")
ok(rc == 1 and "FALLA H2 geo-c03: la fuente" in out and HI.AVISO_OSM in out and "FALLA H2 geo-c01" not in out and "geo-h01" not in out,
   "m473/m493: hechos --check sobre un TRABAJO 3D (rc %d)\n%s" % (rc, out[-600:]))
escribir(os.path.join(T3, "verificacion_geo.json"), {"eje": "geo", "hechos": [HECHO_E_GEO], "cifras": [C_GEO], "fotos": []})
rc, out = historia("hechos", T3, "--check", "--eje", "geo")
ok(rc == 0 and "H1–H3 ok" in out, "m473: hechos --check con un geodato bien dado no pasa (rc %d)\n%s" % (rc, out[-600:]))

# ---------- m474: rangos y el mensaje de la cita ----------
ARCH_V = guardada("https://www.sat.gob.gt/parque-vehicular", "El parque vehicular activo del área metropolitana se estima entre 1.3 y 1.7 millones "
                  "de vehículos, según el método de conteo. " + "Más texto del informe. " * 30)
F_V = {"medio": "SAT", "url": "https://www.sat.gob.gt/parque-vehicular", "archivo": ARCH_V, "fecha": "2025-01-01",
       "cita": "se estima entre 1.3 y 1.7 millones de vehículos"}
C_R = {"id": "geo-c04", "texto": "1.3–1.7 millones", "valor": [1.3, 1.7], "unidad": "millones de vehículos", "alcance": "metropolitano",
       "estado": "confirmado", "fuentes": [F_V]}
ok(HI.valores_de_cifra(C_R) == [1.3, 1.7] and HI.valores_de_cifra({"valor": 5}) == [5.0] and HI.valores_de_cifra({"valor": [1.7, 1.3]}) == []
   and HI.valores_de_cifra({"valor": [1.3, 1.3]}) == [] and HI.valores_de_cifra({"valor": [1, 2, 3]}) == [] and HI.valores_de_cifra({"valor": [1, "2"]}) == []
   and HI.valores_de_cifra({"valor": True}) == [] and HI.valores_de_cifra({"valor": [True, 2]}) == [] and HI.valores_de_cifra({}) == [],
   "m474: valores_de_cifra")
f, av = eje(cifras=[C_R])
ok(f == [], "m474: valor [mínimo, máximo] no pasa H1/H2: %s" % f)
f, av = eje(cifras=[dict(C_R, valor=[1300000, 1700000], unidad="vehículos")])
ok(f == [], "m474: un rango en unidades crudas con la escala escrita una vez no pasa: %s" % f)
f, av = eje(cifras=[dict(C_R, valor=[1.7, 1.3])])
ok(any("H1 geo-c04: valor numérico, o un rango [mínimo, máximo]" in x for x in f), "m474: valor [máximo, mínimo] pasó H1: %s" % f)
f, av = eje(cifras=[dict(C_R, valor="1.3-1.7")])
ok(any("H1 geo-c04: valor numérico" in x for x in f), "m474: un valor de texto pasó H1: %s" % f)
f, av = eje(cifras=[dict(C_R, valor=[1.3, 1.9])])
ok(any("H2 geo-c04: «1.3–1.7 millones» no es su valor" in x for x in f), "m474: un rango cuyo máximo no es el del texto pasó: %s" % f)
f, av = eje(cifras=[dict(C_R, texto="2.4–2.9 millones", valor=[2.4, 2.9])])
ok(any("H2 geo-c04: ninguna cita trae el número" in x for x in f), "m474: un rango que no está en la cita pasó: %s" % f)
f, av = eje(cifras=[dict(C_R, fuentes=[dict(F_V, cita="1.7 millones")])])
ok(any("H2 geo-c04: la cita de SAT es demasiado corta (12 < %d caracteres)" % HI.CITA_MIN in x for x in f)
   and not any("no está en su texto guardado" in x for x in f), "m474: la cita corta no da su mensaje: %s" % f)
f, av = eje(cifras=[dict(C_R, fuentes=[dict(F_V, cita="se estima entre 1.3 y 1.9 millones de vehículos")])])
ok(any("H2 geo-c04: la cita de SAT no está en su texto guardado" in x for x in f) and not any("demasiado corta" in x for x in f),
   "m474: la cita que no está no da su mensaje: %s" % f)
CASO = {"persona": "Fulano de Tal", "estado_actual": "proceso abierto", "fecha_consulta": "2026-11-30", "fuente": dict(F_V, cita="1.7 millones")}
f, av = eje(casos=[CASO])
ok(any("H3 caso Fulano de Tal" in x and "demasiado corta (12 < %d caracteres)" % HI.CITA_MIN in x for x in f), "m474: H3 con cita corta: %s" % f)
f, av = eje(casos=[dict(CASO, fuente=dict(F_V, cita="el caso sigue abierto en el juzgado de mayor riesgo"))])
ok(any("H3 caso Fulano de Tal" in x and "no está en su texto guardado" in x for x in f), "m474: H3 con una cita que no está: %s" % f)
f, av = eje(casos=[dict(CASO, fuente=dict(F_V, archivo=None))])
ok(any("H3 caso Fulano de Tal" in x and "historia.py leer" in x for x in f), "m474: H3 sin fuente guardada: %s" % f)
f, av = eje(casos=[dict(CASO, fuente=F_V)])
ok(not any("H3" in x for x in f), "m474: H3 con su cita literal falla: %s" % f)

# un rango con `alcance` no rompe el aviso de «todo el país» (antes: float() de una lista)
buf = io.StringIO()
try:
    with contextlib.redirect_stdout(buf):
        HI.alcance_contra_pantalla([{"texto": "En todo el país circulan entre 1.3 y 1.7 millones de vehículos."}], {"cifras": [C_R]})
    ok("AVISO H4 escena 1" in buf.getvalue() and "geo-c04" in buf.getvalue(), "m474: el aviso de alcance no ve un rango: %s" % buf.getvalue())
except Exception as ex:  # noqa: BLE001
    ok(False, "m474: alcance_contra_pantalla con un rango revienta: %r" % ex)

# consolidar: el rango respalda sus dos extremos en base/datos.json
TC = os.path.join(TMP, "historia-rango")
rc, out = historia("preparar", "La Espiga de prueba", "--trabajo", TC, "--fixture")
if ok(rc == 0, "m474: preparar --fixture falló (rc %d)\n%s" % (rc, out[-400:])):
    v = leer(os.path.join(TC, "verificacion_ori.json"))
    v["cifras"].append(dict(C_R, id="ori-c02"))
    escribir(os.path.join(TC, "verificacion_ori.json"), v)
    rc, out = historia("consolidar", TC)
    ok(rc == 0, "m474: consolidar con un rango falla (rc %d)\n%s" % (rc, out[-600:]))
    if rc == 0:
        c = next((x for x in leer(os.path.join(TC, "base", "datos.json"))["cifras"] if x["id"] == "ori-c02"), {})
        ok(c.get("valor") == 1.3 and c.get("rango") == [1.3, 1.7] and [p["valor"] for p in c.get("partes") or []] == [1.3, 1.7],
           "m474: el rango no quedó con sus dos extremos en base/datos.json: %s" % c)
        ok(next(x for x in leer(os.path.join(TC, "historia.json"))["cifras"] if x["id"] == "ori-c02")["valor"] == [1.3, 1.7],
           "m474: historia.json no conserva el rango")
        sys.path.insert(0, os.path.join(RAIZ, "scripts"))
        import video as VD  # noqa: E402
        vals, _, _ = VD.valores_respaldo(os.path.relpath(os.path.join(TC, "base"), RAIZ))
        ok({1.3, 1.7} <= {x for x, _ in vals}, "m474: video.py no respalda los dos extremos del rango: %s" % vals)

shutil.rmtree(TMP, ignore_errors=True)
for x in F:
    print("FALLA", x)
print("ola 2 · fuentes y verificación: %s" % ("ok" if not F else "%d falla(s)" % len(F)))
sys.exit(1 if F else 0)
