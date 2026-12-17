#!/usr/bin/env python3
"""/reconstruccion · un suceso real ya aclarado, contado con «fichas sobre la mesa» (modo `reconstruccion` de /video-3d).

Sobre una mesa de madera, en sitios separados (una mesa con el expediente, la calle impresa, el mapa de OpenStreetMap…),
fichas de madera (personas como peones, vehículos sin marca), tarjetas con fechas y nombres y fotos con licencia libre se
colocan, se deslizan o se levantan cuando la voz las nombra. Nada camina, nada choca, nada se rompe; nadie a la vista
dentro de un vehículo desde el ataque. La placa la dibuja three.js sobre HyperFrames (video/reconstruccion/fichas.js) en
minutos; la cámara se calcula sola (encuadra lo que mira entre el titular y el subtítulo). La fuente de verdad es
TRABAJO/tomas.json (contrato en referencias/flujo-reconstruccion.md); el titular y el subtítulo van encima
(scripts/reconstruccion_capas.js) y el «Sígueme» animado y el cierre con las redes, en la placa (video/reconstruccion/capa.js).

Subcomandos (la cadena, en orden):
  preparar SLUG --tema T --musica-tema M [--duracion 75]
                                     el TRABAJO sesiones/video3d-SLUG/ (video3d.py preparar) en modo reconstruccion
  digesto TRABAJO                    lo que lee el director: hechos publicables, sitios, piezas, pasos, fotos y reglas
  mapa TRABAJO                       el mapa de cada sitio `mapa` desde OpenStreetMap (caché en sesiones/_descargas/vias/)
  guion TRABAJO --check              RC0–RC10 y RC12–RC13 sobre tomas.json (también la voz y las fotos) y, si pasa,
                                     locucion.json para video3d.py voz|descargar
  tiempos TRABAJO                    la voz manda: voz.wav de corrido, tiempos.json (palabras) y el inicio de cada toma
  hf TRABAJO                         el proyecto HyperFrames de la placa (TRABAJO/hf/) con los tiempos ya resueltos
  encuadre TRABAJO                   RC11 con la cámara del motor (scripts/reconstruccion_encuadre.js) → encuadre.json
  render TRABAJO [--prueba]          --prueba: un cuadro por toma y la hoja (hoja.png); sin él, la placa 9:16 y la
                                     4:5 en TRABAJO/render/ (un proceso; RC11 en 0 antes)
  capas TRABAJO                      titulares y subtítulo palabra por palabra (hasta el cierre)
  montar TRABAJO                     placa + capas + barra de progreso + voz, música y efectos → TRABAJO/salida/
  producir TRABAJO [--sin-render]    tiempos → hf → encuadre → render → capas → montar
  entregar TRABAJO                   videos3d/<fecha>-<slug>/: video.mp4, video_4x5.mp4, portadas, caption.md (créditos de
                                     las fotos antes de los hashtags), subtitulos.srt, fuentes.md, guion.json de entrega

Salida: 0 ok · 1 fallo · 2 uso incorrecto. Python stdlib; el render corre en HyperFrames (Chromium).
"""
import argparse, glob, hashlib, heapq, json, math, os, re, shutil, struct, subprocess, sys, time, unicodedata
import urllib.parse, urllib.request

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
DESC = os.path.join(RAIZ, "sesiones", "_descargas")
MOTOR = os.path.join(RAIZ, "video", "reconstruccion")
FICHAS_JSON = os.path.join(RAIZ, "design", "reconstruccion", "fichas.json")
CAPAS_JS = os.path.join(AQUI, "reconstruccion_capas.js")
ENCUADRE_JS = os.path.join(AQUI, "reconstruccion_encuadre.js")
UA = "hilos-reconstruccion/1.0"

FPS = 30
DUR_MIN, DUR_MAX = 1.2, 15.0         # RC4: una toma dura 1.2–15 s (la imagen cambia con el tema, nunca por reloj)
TOTAL_MAX = 180.0                    # 3 min, como toda pieza de /video-3d
TITULO_MAX = 3                       # RC7: un titular de ≤ 3 palabras…
TITULO_CADA = 5.0                    # … y entre el inicio de uno y el del siguiente, ≥ 5 s
ANCHO_CARRIL = 2.6
SEPARA = 200.0                       # los sitios, separados sobre la mesa
SEGURA = [70, 560, 1010, 1290]       # la franja que encuadra la cámara (px del 9:16): bajo el titular, sobre el subtítulo y el pie
ROTULO_PX = 52                       # el alto del rótulo en pantalla (su lienzo; la pastilla, 100/128 de él)

TIPOS_SITIO = ("mesa", "calle", "mapa")
TIPOS_PIEZA = ("peon", "carro", "tarjeta", "foto", "bloque", "pin", "aro", "mazo", "cajas", "linea")
ESTILOS = ("nota", "texto", "titulo", "dato", "grande")
TONOS_ROTULO = {"normal": "rotulo_fondo", "oscuro": "rotulo_oscuro", "acento": "rotulo_acento"}
ASIENTOS = ("conductor", "copiloto", "atras_izq", "atras_der")
ANGULOS = ("alto", "medio", "bajo", "cenital")
HACES = {"entra": (), "sale": (), "va": ("a",), "avanza": ("vel",), "frena": (), "para": (), "traza": (), "rotula": ("texto",),
         "nota": ("texto",), "cierra": (), "pasa_a": ("a",)}
DUR_PASO = {"va": 0.7, "frena": 0.9, "traza": 0.9, "pasa_a": 0.7}
# RC3: lo que la reconstrucción nunca muestra (ni disparos, ni golpes, ni el impacto, ni a nadie caer)
PROHIBIDAS = ("disparar", "dispara", "golpear", "golpe", "herir", "herido", "caer", "cae", "sangre", "matar", "impacto")
CLAVES_PROHIBIDAS = ("cara", "retrato", "parecido", "clip", "video")   # RC2: una persona es una ficha · RC8: sin video (TM0)
LICENCIAS = re.compile(r"^(dominio público|PD|CC0|CC BY(-SA)?( \d\.\d)?|oficial|medio)$")
RE_FOTO_PROHIBIDA = re.compile(r"cad[aá]ver|cuerpo|sangr|herid|escena del crimen|v[ií]ctima|fallecid|muert", re.I)
FOTO_MIN = 480                       # el lado corto de una foto, en px
CREDITO_MAPA = "Mapa: © colaboradores de OpenStreetMap"

RE_HORA = re.compile(r"\b\d{1,2}:\d{2}\b|\b\d{1,2}\s*(a\.?\s?m\.?|p\.?\s?m\.?)|\ba las (una|dos|tres|cuatro|cinco|seis|"
                     r"siete|ocho|nueve|diez|once|doce)\b|\b(la|las) (una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|"
                     r"diez|once|doce) (de la|y)\b", re.I)


def falla(msg):
    print("ERROR: " + msg, file=sys.stderr)
    return 1


def leer(ruta, defecto=None):
    try:
        with open(ruta, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return defecto


def escribir(ruta, obj):
    with open(ruta + ".tmp", "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)
        f.write("\n")
    os.replace(ruta + ".tmp", ruta)


def rel(p):
    return os.path.relpath(p, RAIZ)


def ruta_tomas(trabajo):
    return trabajo if trabajo.endswith(".json") else os.path.join(trabajo, "tomas.json")


def cargar(trabajo):
    p = ruta_tomas(os.path.abspath(trabajo))
    T = leer(p)
    if T is None:
        raise SystemExit(falla("no existe %s" % rel(p)))
    return T, os.path.dirname(p)


def _norm(w):
    return re.sub(r"[^\wáéíóúñü0-9]", "", (w or "").lower())


def _palabras(titulo):
    """Las palabras de un titular: «8:30 p. m.» son dos (la hora y su «p. m.»)."""
    t = re.sub(r"\b([ap])\.\s?m\.", r"\1m", titulo.replace("*", ""), flags=re.I)
    return [w for w in re.sub(r"[«»“”\"¿?¡!.,;]", " ", t).split() if w]


def sin_tildes(s):
    return "".join(c for c in unicodedata.normalize("NFD", (s or "").lower()) if unicodedata.category(c) != "Mn")


def nombre_via(s):
    """El nombre de una vía para compararlo con OpenStreetMap: sin tildes y con las abreviaturas de siempre igualadas."""
    s = " " + re.sub(r"[^a-z0-9 ]", " ", sin_tildes(s)) + " "
    for a, b in ((" boulevard ", " bulevar "), (" blvd ", " bulevar "), (" bvd ", " bulevar "), (" av ", " avenida "),
                 (" calz ", " calzada "), (" cl ", " calle ")):
        s = s.replace(a, b)
    return " ".join(s.split())


def dims(ruta):
    """(ancho, alto) de un JPEG o un PNG, sin dependencias; None si no se puede leer."""
    try:
        with open(ruta, "rb") as f:
            b = f.read(26)
            if b[:8] == b"\x89PNG\r\n\x1a\n":
                return struct.unpack(">II", b[16:24])
            if b[:2] != b"\xff\xd8":
                return None
            f.seek(2)
            while True:
                m = f.read(2)
                if len(m) < 2 or m[0] != 0xFF:
                    return None
                if m[1] in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
                    f.read(3)
                    h, w = struct.unpack(">HH", f.read(4))
                    return w, h
                n = struct.unpack(">H", f.read(2))[0]
                f.seek(n - 2, 1)
    except OSError:
        return None


# ------------------------------------------------------------------ el expediente
PUBLICABLES = ("confirmado", "una_fuente", "en_disputa")   # como historia.PUBLICABLES
RE_ATRIBUYE = re.compile(r"\b(según|segun|de acuerdo con|dijo|dijeron|informó|informo|afirmó|afirma|señaló|denunció|reportó|dice)\b", re.I)


def ids_hechos(dirt):
    """{id: estado} del expediente verificado del TRABAJO: los hechos publicables de los verificacion_<eje>.json de los
    agentes de /historia (o un hechos.json); None si el TRABAJO no trae expediente (la maqueta)."""
    out = {}
    for f in sorted(glob.glob(os.path.join(dirt, "verificacion_*.json"))):
        for h in (leer(f) or {}).get("hechos") or []:
            if h.get("estado") in PUBLICABLES:
                out[h["id"]] = h["estado"]
    for n in ("hechos.json", os.path.join("base", "hechos.json")):
        H = leer(os.path.join(dirt, n))
        if H is not None:
            for h in (H.get("hechos", H) if isinstance(H, dict) else H):
                out[h["id"] if isinstance(h, dict) else h] = h.get("estado", "confirmado") if isinstance(h, dict) else "confirmado"
    return out or None


# ------------------------------------------------------------------ las tomas sobre la voz
def tramos_de(T):
    """[(i_toma, oración inicial, palabra inicial o None)]: cada toma empieza en una oración (o en una palabra de ella)."""
    ors = [o["id"] for o in T.get("oraciones") or []]
    out = []
    for i, t in enumerate(T.get("tomas") or []):
        d = t.get("desde") or (ors[0] if i == 0 and ors else None)
        o, _, w = (d or "").partition(":")
        out.append((i, o, w or None))
    return out


def oraciones_de_toma(T):
    """{id de toma: [ids de oración que cubre]} (la de su inicio y las que empiezan antes de la toma siguiente)."""
    ors = [o["id"] for o in T.get("oraciones") or []]
    tr = tramos_de(T)
    out = {}
    for k, (i, o, w) in enumerate(tr):
        t = T["tomas"][i]
        if o not in ors:
            out[t.get("id")] = []
            continue
        a = ors.index(o)
        if k + 1 < len(tr) and tr[k + 1][1] in ors:
            b = ors.index(tr[k + 1][1])
            fin = b if tr[k + 1][2] else b - 1   # si la siguiente empieza a mitad de una oración, esa oración se comparte
        else:
            fin = len(ors) - 1
        out[t.get("id")] = ors[a:max(a, fin) + 1]
    return out


def texto_toma(T, tid, cubre):
    """Las palabras (normalizadas) que la voz dice durante una toma, desde su palabra inicial si la tiene."""
    O = {o["id"]: o for o in T.get("oraciones") or []}
    t = next(x for x in T["tomas"] if x.get("id") == tid)
    ws = []
    for oid in cubre.get(tid) or []:
        ws += [_norm(w) for w in (O[oid].get("voz") or "").split()]
    _, _, w0 = (t.get("desde") or "").partition(":")
    if w0 and _norm(w0) in ws:
        ws = ws[ws.index(_norm(w0)):]
    return [w for w in ws if w]


def tiempos_oraciones(T, tiempos=None):
    """{id de oración: (ini, fin, palabras [(texto, start)])}: los reales si hay tiempos.json; si no, estimados por la
    cantidad de caracteres (15.5 por segundo, voz al 110 %)."""
    out, t = {}, 0.0
    for k, o in enumerate(T.get("oraciones") or []):
        if tiempos:
            e = tiempos["escenas"][k]
            out[o["id"]] = (e["ini"], e["fin"], [(w["text"], w["start"]) for w in tiempos["palabras"] if w["n"] == e["n"]])
        else:
            ws, dur = (o.get("voz") or "").split(), len(o.get("voz") or "") / 15.5 / VELOCIDAD
            out[o["id"]] = (t, t + dur + HUECO, [(w, t + dur * i / max(1, len(ws))) for i, w in enumerate(ws)])
            t += dur + HUECO
    return out


def ancla_oracion(T, a, to, defecto):
    """«o4» o «o4:palabra» → segundos (el inicio de la oración o de la palabra)."""
    if not a:
        return defecto
    o, _, w = a.partition(":")
    if o not in to:
        return defecto
    if not w:
        return to[o][0]
    m = [s_ for x, s_ in to[o][2] if _norm(x) == _norm(w)]
    return m[0] - 0.12 if m else to[o][0]


def ventanas_titulo(T, tiempos=None):
    """[(id de toma, texto, ini, fin)] de los titulares: `titulo` es un texto (toda la toma) o {texto, desde, hasta}
    con «oración» u «oración:palabra». Ninguno pasa del inicio del cierre."""
    to = tiempos_oraciones(T, tiempos)
    ors = T.get("oraciones") or []
    if not ors:
        return []
    cierre = to[ors[-1]["id"]][0]
    tramos = tramos_de(T)
    inis = []
    for i, o, w in tramos:
        t = T["tomas"][i]
        inis.append(float(t["ini"]) if tiempos and "ini" in t else ancla_oracion(T, t.get("desde") or o, to, 0.0))
    fin_total = to[ors[-1]["id"]][1]
    out = []
    for k, t in enumerate(T["tomas"]):
        ti = t.get("titulo")
        if not ti:
            continue
        a, b = inis[k], inis[k + 1] if k + 1 < len(inis) else fin_total
        if isinstance(ti, dict):
            texto = ti.get("texto", "")
            a, b = ancla_oracion(T, ti.get("desde"), to, a), ancla_oracion(T, ti.get("hasta"), to, b)
        else:
            texto = ti
        b = min(b, cierre)
        if b > a:
            out.append((t.get("id"), texto, a, b))
    return out


def anclas_paso(ps):
    """Las palabras que un paso usa de ancla: [(palabra, vez)]."""
    out = []
    if ps.get("dice"):
        out.append((_norm(ps["dice"]), int(ps.get("vez", 1))))
    h = ps.get("hasta")
    if isinstance(h, dict) and h.get("dice"):
        out.append((_norm(h["dice"]), int(h.get("vez", 1))))
    return out


# ------------------------------------------------------------------ las fotos (RC12)
def revisar_fotos(T, d):
    F, A = [], []
    for k, f in (T.get("fotos") or {}).items():
        for c in ("archivo", "credito", "licencia", "url", "que_muestra"):
            if not f.get(c):
                F.append("RC12 foto %s: sin `%s`" % (k, c))
        lic = f.get("licencia") or ""
        if lic and not LICENCIAS.match(lic):
            F.append("RC12 foto %s: licencia %r (dominio público, CC0, CC BY, CC BY-SA, oficial o medio; nunca NC ni ND)" % (k, lic))
        if lic == "medio" and not (f.get("credito") or "").startswith("Foto: "):
            F.append("RC12 foto %s: la de un medio va con «Foto: <medio>»" % k)
        if f.get("eeuu_protegida"):
            F.append("RC12 foto %s: Commons la marca «Works copyrighted in the U.S.»: las plataformas son de EE. UU." % k)
        cr = f.get("credito") or ""
        if cr and not re.match(r"^(Foto|Ilustración|Foto de referencia|Imagen)( de referencia)?: ", cr):
            F.append("RC12 foto %s: el crédito empieza por «Foto: », «Ilustración: » o «Foto de referencia: »" % k)
        if f.get("referencia") and not cr.startswith("Foto de referencia"):
            F.append("RC12 foto %s: una foto de referencia lo dice en su crédito («Foto de referencia: …»)" % k)
        if lic and lic not in ("oficial", "medio") and lic.split()[0] not in cr and lic not in cr:
            A.append("RC12 foto %s: el crédito no nombra la licencia (%s)" % (k, lic))
        if RE_FOTO_PROHIBIDA.search(f.get("que_muestra") or ""):
            F.append("RC12 foto %s: «%s» — ninguna foto de víctimas, cuerpos ni de la escena del crimen" % (k, f["que_muestra"]))
        if f.get("archivo"):
            p = os.path.join(d, f["archivo"])
            if not os.path.exists(p):
                F.append("RC12 foto %s: no existe %s" % (k, rel(p)))
            else:
                wh = dims(p)
                if not wh:
                    F.append("RC12 foto %s: %s no es JPEG ni PNG" % (k, f["archivo"]))
                elif min(wh) < FOTO_MIN:
                    F.append("RC12 foto %s: %d×%d px (el lado corto, ≥ %d)" % (k, wh[0], wh[1], FOTO_MIN))
    return F, A


# ------------------------------------------------------------------ RC0–RC10, RC12–RC13 sobre tomas.json
def revisar(T, hechos=None, d=None):
    """→ (fallas, avisos). `hechos`: los ids del expediente verificado (RC1); `d`: el TRABAJO (fotos y mapas)."""
    F, A = [], []
    if T.get("version") != 2 or T.get("motor") != "fichas":
        F.append("RC0 version: 2 y motor: fichas (el motor en Blender se retiró el 2026-12-17)")
    ors = T.get("oraciones") or []
    sitios = T.get("sitios") or {}
    piezas = T.get("piezas") or {}
    tomas = T.get("tomas") or []
    fotos = T.get("fotos") or {}
    if not ors or not tomas:
        return F + ["RC0 sin oraciones o sin tomas"], A
    oids = [o.get("id") for o in ors]
    if len(set(oids)) != len(oids) or not all(oids):
        F.append("RC0 cada oración lleva un id único")
    for o in ors:
        if not o.get("voz"):
            F.append("RC0 oración %s: sin voz" % o.get("id"))
        if not o.get("respaldo"):
            F.append("RC1 oración %s: sin respaldo (los hechos verificados que dice)" % o.get("id"))
        elif hechos is not None:
            for h in o["respaldo"]:
                if h not in hechos:
                    F.append("RC1 oración %s: respaldo %r no está en el expediente verificado" % (o.get("id"), h))
                elif hechos[h] != "confirmado" and not RE_ATRIBUYE.search(o.get("voz") or ""):
                    A.append("RC1 oración %s: %s es %s y la oración no lo atribuye («según el MP…»)" % (o.get("id"), h, hechos[h]))
    # sitios
    for sid, s in sitios.items():
        if s.get("tipo") not in TIPOS_SITIO:
            F.append("RC0 sitio %s: tipo %r (%s)" % (sid, s.get("tipo"), ", ".join(TIPOS_SITIO)))
        if s.get("tipo") == "mapa":
            if not s.get("lugares"):
                F.append("RC0 sitio %s: un mapa lleva sus `lugares` ({id: {lat, lon, rotulo}}) verificados" % sid)
            for lid, L in (s.get("lugares") or {}).items():
                if not (isinstance(L.get("lat"), (int, float)) and isinstance(L.get("lon"), (int, float))):
                    F.append("RC0 sitio %s: lugar %s sin lat/lon" % (sid, lid))
                if not L.get("respaldo"):
                    F.append("RC1 sitio %s: lugar %s sin respaldo (los geodatos se verifican como las cifras)" % (sid, lid))
            if d is not None and not os.path.exists(os.path.join(d, "mapas", sid + ".json")):
                F.append("RC0 sitio %s: falta el mapa (reconstruccion.py mapa %s)" % (sid, rel(d)))
    # piezas
    ids_auto = set()
    for sid, s in sitios.items():
        if s.get("tipo") == "mapa":
            ids_auto |= {"%s_pin_%s" % (sid, l) for l, L in (s.get("lugares") or {}).items() if L.get("pin")}
            if s.get("ruta"):
                ids_auto.add("%s_ruta" % sid)
    todas = set(piezas) | ids_auto
    for pid, p in piezas.items():
        tp = p.get("tipo")
        if tp not in TIPOS_PIEZA:
            F.append("RC0 pieza %s: tipo %r (%s)" % (pid, tp, ", ".join(TIPOS_PIEZA)))
            continue
        if p.get("sitio") not in sitios:
            F.append("RC0 pieza %s: sitio %r" % (pid, p.get("sitio")))
        for k in CLAVES_PROHIBIDAS:
            if k in p:
                F.append("RC2 pieza %s: «%s» — una persona es una ficha; su imagen solo entra como foto con licencia" % (pid, k))
        for k in ("marca", "modelo", "placa", "logo"):
            if k in p:
                F.append("RC2 pieza %s: «%s» — sin marca, modelo, placa ni logo" % (pid, k))
        if tp == "foto" and p.get("foto") not in fotos:
            F.append("RC12 pieza %s: foto %r no está en `fotos`" % (pid, p.get("foto")))
        if tp == "tarjeta":
            if not p.get("lineas") or not all(isinstance(l, dict) and l.get("t") for l in p["lineas"]):
                F.append("RC0 pieza %s: una tarjeta lleva `lineas` [{t, estilo}]" % pid)
            for l in p.get("lineas") or []:
                if isinstance(l, dict) and l.get("estilo", "titulo") not in ESTILOS:
                    F.append("RC0 pieza %s: estilo %r (%s)" % (pid, l.get("estilo"), ", ".join(ESTILOS)))
        if tp == "aro" and p.get("rodea") not in todas:
            F.append("RC0 pieza %s: un aro `rodea` una pieza" % pid)
        if tp == "linea" and not (p.get("tramos") or (p.get("de") and p.get("a"))):
            F.append("RC0 pieza %s: una línea lleva `tramos` [{puntos, punteada}] o `de` y `a`" % pid)
        if p.get("dentro"):
            v = piezas.get(p["dentro"])
            if not v or v.get("tipo") != "carro":
                F.append("RC0 pieza %s: `dentro` de %r, que no es un carro" % (pid, p["dentro"]))
            if p.get("asiento", "conductor") not in ASIENTOS:
                F.append("RC0 pieza %s: asiento %r (%s)" % (pid, p.get("asiento"), ", ".join(ASIENTOS)))
        if p.get("tono") and p["tono"] not in TONOS_ROTULO:
            F.append("RC0 pieza %s: tono %r (%s)" % (pid, p["tono"], ", ".join(TONOS_ROTULO)))
        for k in ("sobre",):
            if p.get(k) and p[k] not in piezas:
                F.append("RC0 pieza %s: %s %r" % (pid, k, p[k]))
    # tomas
    cubre = oraciones_de_toma(T)
    O = {o["id"]: o for o in ors}
    tr = tramos_de(T)
    ultimo = -1
    for k, (i, o, w) in enumerate(tr):
        t = tomas[i]
        tid = t.get("id") or "t%d" % (i + 1)
        if o not in O:
            F.append("RC0 %s: `desde` %r no es una oración (o «oración:palabra»)" % (tid, t.get("desde")))
            continue
        if oids.index(o) < ultimo:
            F.append("RC0 %s: empieza antes que la toma anterior" % tid)
        ultimo = oids.index(o)
        if w and _norm(w) not in [_norm(x) for x in O[o]["voz"].split()]:
            F.append("RC0 %s: la oración %s no dice «%s»" % (tid, o, w))
    previo = None
    for i, t in enumerate(tomas):
        tid = t.get("id") or "t%d" % (i + 1)
        s = sitios.get(t.get("sitio"))
        if not s:
            F.append("RC0 %s: sitio %r" % (tid, t.get("sitio")))
            continue
        if not t.get("respaldo"):
            F.append("RC1 %s: sin respaldo (los hechos verificados que dibuja esta toma)" % tid)
        elif hechos is not None:
            for h in t["respaldo"]:
                if h not in hechos:
                    F.append("RC1 %s: respaldo %r no está en el expediente verificado" % (tid, h))
        for kk in ("clip", "video"):
            if kk in t:
                F.append("RC8 %s: «%s» — TM0: sin tomas de video reales" % (tid, kk))
        lista = t.get("piezas") or []
        if not lista:
            F.append("RC0 %s: sin piezas" % tid)
        for pid in lista:
            if pid not in todas:
                F.append("RC0 %s: pieza %r no existe" % (tid, pid))
            elif pid in piezas and piezas[pid].get("sitio") != t.get("sitio"):
                F.append("RC0 %s: la pieza %s es del sitio %s, no de %s" % (tid, pid, piezas[pid].get("sitio"), t.get("sitio")))
        cam = t.get("camara") or {}
        for pid in cam.get("mira") or []:
            if pid not in lista:
                F.append("RC0 %s: la cámara mira %r, que no está en las piezas de la toma" % (tid, pid))
        if cam.get("angulo", "alto") not in ANGULOS:
            F.append("RC0 %s: ángulo %r (%s)" % (tid, cam.get("angulo"), ", ".join(ANGULOS)))
        if cam.get("sigue") and cam["sigue"] not in lista:
            F.append("RC0 %s: la cámara sigue %r, que no está en la toma" % (tid, cam["sigue"]))
        palabras = texto_toma(T, tid, cubre)
        for ps in t.get("pasos") or []:
            h = ps.get("hace")
            if h in PROHIBIDAS or any(x in (h or "") for x in PROHIBIDAS):
                F.append("RC3 %s: «%s» — sin disparos, golpes, impactos ni nadie que cae" % (tid, h))
                continue
            if h not in HACES:
                F.append("RC0 %s: paso %r (%s)" % (tid, h, ", ".join(HACES)))
                continue
            if ps.get("pieza") not in lista:
                F.append("RC0 %s: el paso %s mueve %r, que no está en las piezas de la toma" % (tid, h, ps.get("pieza")))
            for c in HACES[h]:
                if c not in ps:
                    F.append("RC0 %s: el paso %s lleva `%s`" % (tid, h, c))
            if "dice" not in ps and "en" not in ps:
                F.append("RC0 %s: el paso %s de %s lleva `dice` (la palabra de la voz) o `en` (segundos desde la toma)" % (tid, h, ps.get("pieza")))
            for w_, vez in anclas_paso(ps):
                if palabras.count(w_) < vez:
                    F.append("RC0 %s: el paso %s de %s se ancla en «%s» (vez %d) y la voz de la toma no lo dice%s" % (
                        tid, h, ps.get("pieza"), w_, vez, "" if palabras.count(w_) == 0 else " tantas veces"))
            if h == "pasa_a" and ps.get("a") not in todas:
                F.append("RC0 %s: pasa_a %r no es una pieza" % (tid, ps.get("a")))
            if h == "rotula" and ps.get("tono") and ps["tono"] not in TONOS_ROTULO:
                F.append("RC0 %s: tono %r" % (tid, ps["tono"]))
        clave = (t.get("sitio"), tuple(sorted(cam.get("mira") or lista)), cam.get("angulo", "alto"), cam.get("sigue"))
        if previo == clave and not cam.get("sigue"):
            F.append("RC4 %s: repite el encuadre de la toma anterior (mismo sitio, mismo ángulo, mira lo mismo): júntalas o cambia lo que se mira" % tid)
        previo = clave
        ti = t.get("titulo")
        if ti:
            texto = ti.get("texto", "") if isinstance(ti, dict) else ti
            n = len(_palabras(texto))
            if not texto or n > TITULO_MAX:
                F.append("RC7 %s: titular de %d palabras (1–%d)" % (tid, n, TITULO_MAX))
        if isinstance(t.get("dur"), (int, float)) and not DUR_MIN <= t["dur"] - (T.get("cola") or 0 if i == len(tomas) - 1 else 0) <= DUR_MAX:
            F.append("RC4 %s: %.1f s (una toma dura %.1f–%.0f s; la imagen cambia con el tema)" % (tid, t["dur"], DUR_MIN, DUR_MAX))
    vt = ventanas_titulo(T, (leer(os.path.join(d, "tiempos.json")) if d and all("ini" in t for t in tomas) else None))
    for (t1, _, a1, _), (t2, _, a2, _) in zip(vt, vt[1:]):
        if a2 - a1 < TITULO_CADA:
            F.append("RC7 %s: su titular entra %.1f s después del de %s (≥ %.0f s entre uno y otro)" % (t2, a2 - a1, t1, TITULO_CADA))
    # RC6: una hora dicha sale en una tarjeta o en un titular
    for o in ors:
        if RE_HORA.search(o.get("voz") or ""):
            ts = [t for t in tomas if o["id"] in (cubre.get(t.get("id")) or [])]
            ok = any(re.search(r"\d", json.dumps(t.get("titulo") or "")) for t in ts) or any(
                re.search(r"\d", " ".join(l.get("t", "") for l in (piezas.get(pid) or {}).get("lineas") or []))
                for t in ts for pid in t.get("piezas") or [])
            if not ok:
                F.append("RC6 oración %s: la voz da una hora y no sale en una tarjeta ni en un titular" % o["id"])
    # RC13: desde el ataque, nadie a la vista dentro de un vehículo
    at = T.get("ataque")
    if at:
        ids_t = [t.get("id") for t in tomas]
        if at not in ids_t:
            F.append("RC13 ataque: %r no es una toma" % at)
        else:
            k0 = ids_t.index(at)
            cerrados = set()
            for t in tomas[:k0]:
                for ps in t.get("pasos") or []:
                    if ps.get("hace") == "cierra":
                        cerrados.add(ps.get("pieza"))
            for t in tomas[k0:]:
                for pid in t.get("piezas") or []:
                    p = piezas.get(pid) or {}
                    if p.get("dentro"):
                        F.append("RC13 %s: «%s» va dentro de un vehículo después del ataque (desde %s nadie a la vista adentro)" % (t.get("id"), pid, at))
                    if p.get("tipo") == "carro" and p.get("abierta") and pid not in cerrados:
                        F.append("RC13 %s: el vehículo «%s» sigue abierto en el ataque (un paso `cierra` antes de %s)" % (t.get("id"), pid, at))
    elif any(p.get("dentro") for p in piezas.values()):
        A.append("RC13 hay personas dentro de un vehículo y el guion no dice en qué toma es el `ataque`")
    if d is not None:
        F2, A2 = revisar_fotos(T, d)
        F, A = F + F2, A + A2
    return F, A


# ------------------------------------------------------------------ la voz (el protocolo común: video.py voz / descargar)
VELOCIDAD = 1.1          # como video.VELOCIDAD: la voz se acelera con atempo sin cambiar el tono
HUECO = 0.25             # aire entre oraciones
COLA_CIERRE = 2.8        # como video.COLA_CIERRE: «Sígueme en» se queda tras la última palabra
SUB_MAX = 6              # RC10: a lo más 6 palabras a la vez en el subtítulo
CIERRE_MAX = 160         # F9: el cierre dice la consecuencia en ≤ 160 caracteres
SEGUIR_S = 3.0           # el «Sígueme» a mitad del video (V25), como en /video-3d
RE_ANUNCIA = re.compile(r"\b(al final|vas a ver|qu[ée]date|no te vayas|en este video|te voy a contar|hasta el final)\b", re.I)
ESTADO = "reconstruccion.json"


def revisar_voz(T):
    """RC9 sobre la voz, antes de gastar: cifras en palabras, «Guatemala» en la primera oración, nada que anuncie el
    video y un cierre de ≤ 160 caracteres en la última oración."""
    F, A = [], []
    ors = T.get("oraciones") or []
    if not ors:
        return F, A
    for o in ors:
        v = o.get("voz") or ""
        if re.search(r"\d", v):
            F.append("RC9 «%s»: la voz lleva cifras; van en palabras («ocho y media»)" % v[:60])
        if RE_ANUNCIA.search(v):
            F.append("RC9 «%s»: anuncia el video («%s»); la promesa abre una pregunta de la historia" % (v[:60], RE_ANUNCIA.search(v).group(0)))
    v1 = ors[0].get("voz") or ""
    if "guatemala" not in v1.lower():
        F.append("RC9 la primera oración no dice «Guatemala» (R3: en ≤ 6 s)")
    elif len(v1) / 15.5 / VELOCIDAD > 6.5:
        A.append("RC9 la primera oración dura ≈ %.1f s (≤ 6 s con «Guatemala» y un verbo)" % (len(v1) / 15.5 / VELOCIDAD))
    if not ors[-1].get("cierre"):
        F.append("RC9 la última oración no es el cierre (`cierre: true`)")
    elif len(ors[-1].get("voz") or "") > CIERRE_MAX:
        F.append("RC9 el cierre tiene %d caracteres (F9: ≤ %d)" % (len(ors[-1]["voz"]), CIERRE_MAX))
    return F, A


def locucion(T, st=None):
    """locucion.json desde las oraciones: una escena de voz por oración, de corrido en secuencias de ≤ 4 oraciones; así
    `video3d.py voz|descargar|voz-falsa` (→ video.py) la graban como cualquier 3D."""
    import video as VD  # la voz y su modelo, una sola fuente
    ors = T["oraciones"]
    cubre = oraciones_de_toma(T)
    escenas = []
    for n, o in enumerate(ors, 1):
        tipo = "gancho" if n == 1 else ("cierre" if o.get("cierre") else "tarjeta")
        acto = 1 if n <= max(1, len(ors) // 4) else (3 if n > len(ors) * 2 // 3 else 2)
        v = o["voz"]
        escenas.append({"n": n, "tipo": tipo, "acto": acto, "secuencia": None, "plantilla": "reconstruccion", "tuit": None,
                        "pantalla": o.get("sub", v).replace("*", ""), "voz": v, "prompt": v, "oracion": o["id"],
                        "tomas": [tid for tid, cs in cubre.items() if o["id"] in cs],
                        "segmentos": [{"p": v, "v": v, "num": False}]})
    secuencias = []
    for k, i in enumerate(range(0, len(escenas), 4), 1):
        bloque = escenas[i:i + 4]
        prompt = " ".join(e["voz"] for e in bloque)
        for e in bloque:
            e["secuencia"] = k
        secuencias.append({"k": k, "escenas": [e["n"] for e in bloque], "prompt": prompt, "caracteres": len(prompt)})
    car = sum(len(e["voz"]) for e in escenas)
    return {"voz": VD.VOZ, "caracteres": car, "estimado_s": round(car / 15.5 / VELOCIDAD, 1),
            "objetivo_s": (st or {}).get("duracion_s"), "n_escenas": len(escenas), "voz_continua": True,
            "secuencias": secuencias, "escenas": escenas, "modo": "reconstruccion"}


def cmd_preparar(a):
    r = subprocess.run([sys.executable, os.path.join(AQUI, "video3d.py"), "preparar", a.slug, "--tema", a.tema,
                        "--musica-tema", a.musica_tema, "--duracion", str(a.duracion)] + (["--de-cero"] if a.de_cero else []))
    if r.returncode:
        return r.returncode
    d = os.path.join(RAIZ, "sesiones", "video3d-" + a.slug)
    st = leer(os.path.join(d, ESTADO), {})
    st.update({"modo": "reconstruccion", "motor": "fichas", "slug": a.slug, "tema": a.tema})
    escribir(os.path.join(d, ESTADO), st)
    print("TRABAJO %s · modo reconstruccion, motor fichas (tomas.json: referencias/flujo-reconstruccion.md)" % rel(d))
    return 0


def cmd_guion(a):
    """RC0–RC10 y RC12–RC13 sobre tomas.json y, si pasa, locucion.json (lo que la voz va a decir)."""
    T, d = cargar(a.trabajo)
    F, A = revisar(T, ids_hechos(d), d)
    F2, A2 = revisar_voz(T)
    F, A = F + F2, A + A2
    for x in A:
        print("AVISO " + x)
    for x in F:
        print("FALLA " + x)
    if F:
        print("guion: %d fallas" % len(F))
        return 1
    st = leer(os.path.join(d, "video3d.json"), {})
    loc = locucion(T, st)
    previa = leer(os.path.join(d, "locucion.json"))
    if previa and [e["voz"] for e in previa.get("escenas", [])] == [e["voz"] for e in loc["escenas"]]:
        print("guion: la voz no cambió (la grabada sigue sirviendo)")
    escribir(os.path.join(d, "locucion.json"), loc)
    print("guion: 0 fallas → %s · %d oraciones · %d tomas · %d caracteres (≈ %d créditos) · ≈ %.0f s de voz" % (
        rel(os.path.join(d, "locucion.json")), loc["n_escenas"], len(T["tomas"]), loc["caracteres"], loc["caracteres"], loc["estimado_s"]))
    return 0


def _dur(ruta):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", ruta], capture_output=True, text=True)
    return float(r.stdout.strip())


def _poner_tomas(T, palabras, ini_o, n_o, total):
    """El inicio y la duración de cada toma: en su oración o en su palabra (−0.12 s), en cuadros enteros."""
    inis = []
    for i, o, w in tramos_de(T):
        if w:
            ws = [x for x in palabras if x["n"] == n_o[o] and _norm(x["text"]) == _norm(w)]
            inis.append(max(0.0, ws[0]["start"] - 0.12) if ws else ini_o[o])
        else:
            inis.append(ini_o[o])
    fps = T.get("fps", FPS)
    for k, tm in enumerate(T["tomas"]):
        fin = inis[k + 1] if k + 1 < len(inis) else total
        tm["ini"] = round(round(inis[k] * fps) / fps, 4)
        tm["dur"] = round(round(fin * fps) / fps - tm["ini"], 4)


def _tiempos_estimados(T, d, loc):
    """Sin voz todavía: cada oración dura sus caracteres a 15.5 por segundo (voz al 110 %) y las palabras se reparten
    por igual; sirve para la hoja (`render --prueba`) y el encuadre antes de gastar créditos. `tiempos` con la voz lo
    reemplaza."""
    palabras, escenas, t = [], [], 0.0
    for k, e in enumerate(loc["escenas"]):
        ws = (e.get("voz") or "").split()
        dur = len(e.get("voz") or "") / 15.5 / VELOCIDAD
        largo = dur + (COLA_CIERRE if k == len(loc["escenas"]) - 1 else HUECO)
        for i, w in enumerate(ws):
            a_ = t + dur * i / max(1, len(ws))
            palabras.append({"text": w, "start": round(a_, 3), "end": round(a_ + dur / max(1, len(ws)), 3), "n": e["n"]})
        escenas.append({"n": e["n"], "oracion": e.get("oracion"), "ini": round(t, 3), "voz_fin": round(t + dur, 3), "fin": round(t + largo, 3)})
        t += largo
    T["cola"] = COLA_CIERRE
    _poner_tomas(T, palabras, {o["id"]: escenas[k]["ini"] for k, o in enumerate(T["oraciones"])},
                 {o["id"]: k + 1 for k, o in enumerate(T["oraciones"])}, t)
    escribir(ruta_tomas(d), T)
    escribir(os.path.join(d, "tiempos.json"), {"total": round(t, 3), "escenas": escenas, "palabras": palabras, "estimado": True})
    F, _ = revisar(T, ids_hechos(d), d)
    for x in F:
        print("FALLA " + x)
    print("tiempos (estimados, sin voz): %.1f s · %d tomas%s" % (t, len(T["tomas"]), "" if not F else " · %d fallas" % len(F)))
    return 1 if F else 0


def cmd_tiempos(a):
    """La voz manda: cada oración dura lo que su voz (atempo 1.1) más el aire; escribe voz.wav (de corrido), tiempos.json
    (las palabras, con la oración `n`) y el inicio y la duración de cada toma (en su oración o en su palabra)."""
    T, d = cargar(a.trabajo)
    loc = leer(os.path.join(d, "locucion.json"))
    if not loc:
        return falla("falta locucion.json (reconstruccion.py guion %s --check)" % rel(d))
    if getattr(a, "estimado", False):
        return _tiempos_estimados(T, d, loc)
    audio = os.path.join(d, "audio")
    piezas, palabras, escenas, t = [], [], [], 0.0
    for e in loc["escenas"]:
        mp3, pal = os.path.join(audio, "voz_%d.mp3" % e["n"]), os.path.join(audio, "palabras_%d.json" % e["n"])
        if not (os.path.exists(mp3) and os.path.exists(pal)):
            return falla("falta la voz de la oración %d (video3d.py descargar|voz-falsa %s)" % (e["n"], rel(d)))
        wav = os.path.join(audio, "rc_%d.wav" % e["n"])
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", mp3, "-filter:a", "atempo=%s" % VELOCIDAD, "-ar", "48000", "-ac", "1", wav], check=True)
        dur = _dur(wav)
        ultima = e is loc["escenas"][-1]
        largo = dur + (COLA_CIERRE if ultima else HUECO)
        for w in leer(pal):
            palabras.append({"text": w["text"], "start": round(t + w["start"] / VELOCIDAD, 3), "end": round(t + w["end"] / VELOCIDAD, 3), "n": e["n"]})
        piezas.append((wav, largo))
        escenas.append({"n": e["n"], "oracion": e.get("oracion"), "ini": round(t, 3), "voz_fin": round(t + dur, 3), "fin": round(t + largo, 3)})
        t += largo
    total = t
    T["cola"] = COLA_CIERRE
    ini_o = {o["id"]: escenas[k]["ini"] for k, o in enumerate(T["oraciones"])}
    n_o = {o["id"]: k + 1 for k, o in enumerate(T["oraciones"])}
    _poner_tomas(T, palabras, ini_o, n_o, total)
    lista = os.path.join(audio, "rc_lista.txt")
    with open(lista, "w") as f:
        for k, (wav, largo) in enumerate(piezas):
            sil = os.path.join(audio, "rc_sil_%d.wav" % k)
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-t",
                            "%.3f" % max(0.01, largo - _dur(wav)), sil], check=True)
            f.write("file '%s'\nfile '%s'\n" % (wav, sil))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lista, "-c", "pcm_s16le", os.path.join(d, "voz.wav")], check=True)
    escribir(ruta_tomas(d), T)
    escribir(os.path.join(d, "tiempos.json"), {"total": round(total, 3), "escenas": escenas, "palabras": palabras})
    F, _ = revisar(T, ids_hechos(d), d)
    for x in F:
        print("FALLA " + x)
    print("tiempos: %.1f s · %d palabras · %d tomas%s" % (total, len(palabras), len(T["tomas"]), "" if not F else " · %d fallas" % len(F)))
    return 1 if F else 0


# ------------------------------------------------------------------ el mapa (OpenStreetMap)
CLASES_VIA = {"trunk": "troncal", "trunk_link": "troncal", "primary": "primaria", "primary_link": "primaria",
              "secondary": "secundaria", "secondary_link": "secundaria", "tertiary": "terciaria", "tertiary_link": "terciaria"}
MAPA_LADO = 75.0   # el lado largo del mapa, en unidades de la mesa


def _osm_bbox(sur, oeste, norte, este):
    """Las vías de OpenStreetMap que cubren la caja: una caché de sesiones/_descargas/vias/ que la contenga o, si no
    hay, una consulta a Overpass que se guarda ahí."""
    vias = os.path.join(DESC, "vias")
    os.makedirs(vias, exist_ok=True)
    for f in sorted(glob.glob(os.path.join(vias, "*.osm.json"))):
        D = leer(f) or {}
        pts = [(p["lat"], p["lon"]) for e in D.get("elements", []) for p in e.get("geometry", []) or []]
        if pts and min(p[0] for p in pts) <= sur and max(p[0] for p in pts) >= norte and min(p[1] for p in pts) <= oeste and max(p[1] for p in pts) >= este:
            return D, f
    clave = "rc_%.4f_%.4f_%.4f_%.4f" % (sur, oeste, norte, este)
    f = os.path.join(vias, clave + ".osm.json")
    q = ('[out:json][timeout:90];way["highway"~"^(trunk|primary|secondary|tertiary|residential|unclassified|trunk_link|'
         'primary_link|secondary_link|tertiary_link)$"](%f,%f,%f,%f);out geom;' % (sur, oeste, norte, este))
    req = urllib.request.Request("https://overpass-api.de/api/interpreter", data=urllib.parse.urlencode({"data": q}).encode(),
                                 headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=120) as r:
        D = json.loads(r.read().decode("utf-8"))
    escribir(f, D)
    return D, f


def _rdp(pts, eps):
    if len(pts) < 3:
        return pts
    (x0, y0), (x1, y1) = pts[0], pts[-1]
    L = math.hypot(x1 - x0, y1 - y0) or 1e-9
    dmax, k = 0, 0
    for i in range(1, len(pts) - 1):
        dd = abs((y1 - y0) * pts[i][0] - (x1 - x0) * pts[i][1] + x1 * y0 - y1 * x0) / L
        if dd > dmax:
            dmax, k = dd, i
    if dmax <= eps:
        return [pts[0], pts[-1]]
    return _rdp(pts[:k + 1], eps)[:-1] + _rdp(pts[k:], eps)


def construir_mapa(sid, s):
    """El mapa de un sitio: las vías por clase, la vía que se resalta, los lugares y la ruta (punteada donde la fuente
    no dice por qué calle), en unidades de la mesa (x al este, y al sur; el lado largo mide 75)."""
    L = s["lugares"]
    lats = [v["lat"] for v in L.values()]
    lons = [v["lon"] for v in L.values()]
    m = float(s.get("margen", 0.35))
    dlat, dlon = max(max(lats) - min(lats), 0.004), max(max(lons) - min(lons), 0.004)
    sur, norte = min(lats) - dlat * m, max(lats) + dlat * m
    oeste, este = min(lons) - dlon * m, max(lons) + dlon * m
    D, fuente = _osm_bbox(sur, oeste, norte, este)
    lat0 = (sur + norte) / 2
    kx = math.cos(math.radians(lat0))
    ancho, alto = (este - oeste) * kx, (norte - sur)
    esc = MAPA_LADO / max(ancho, alto)
    W, H = ancho * esc, alto * esc
    P = lambda la, lo: (round((lo - oeste) * kx * esc, 3), round((norte - la) * esc, 3))
    capas = {"troncal": [], "primaria": [], "secundaria": [], "terciaria": [], "otra": []}
    avisos = []
    via = s.get("via") or {}
    nombre = nombre_via(via.get("nombre"))
    resalta, grafo, nodos = [], {}, {}
    for e in D.get("elements", []):
        g = e.get("geometry") or []
        if e.get("type") != "way" or len(g) < 2:
            continue
        if not any(sur - dlat * 0.3 <= p["lat"] <= norte + dlat * 0.3 and oeste - dlon * 0.3 <= p["lon"] <= este + dlon * 0.3 for p in g):
            continue
        tags = e.get("tags") or {}
        pts = [P(p["lat"], p["lon"]) for p in g]
        if nombre and nombre in nombre_via(tags.get("name")):
            resalta.append(pts)
            for a_, b_ in zip(g, g[1:]):
                ka, kb = (round(a_["lat"], 7), round(a_["lon"], 7)), (round(b_["lat"], 7), round(b_["lon"], 7))
                nodos[ka], nodos[kb] = P(*ka), P(*kb)
                dd = math.dist(nodos[ka], nodos[kb])
                grafo.setdefault(ka, []).append((kb, dd))
                grafo.setdefault(kb, []).append((ka, dd))
        else:
            capas[CLASES_VIA.get(tags.get("highway"), "otra")].append(pts)
    if nombre and not resalta:
        parecidas = sorted({(e.get("tags") or {}).get("name") for e in D.get("elements", [])
                            if nombre.split()[-1] in nombre_via((e.get("tags") or {}).get("name"))} - {None})[:8]
        avisos.append("FALLA ninguna vía de OpenStreetMap se llama «%s» en el mapa%s" % (
            via.get("nombre"), " (parecidas: %s)" % ", ".join(parecidas) if parecidas else ""))
    lugares = {}
    for lid, v in L.items():
        x, y = P(v["lat"], v["lon"])
        lugares[lid] = {"x": x, "y": y, "rotulo": v.get("rotulo"), "rotulo_lado": v.get("rotulo_lado"), "rotulo_abajo": v.get("rotulo_abajo"), "pin": bool(v.get("pin"))}
    out = {"W": round(W, 3), "H": round(H, 3), "capas": capas, "resalta": resalta, "lugares": lugares, "via_rotulo": via.get("rotulo"),
           "credito": CREDITO_MAPA, "fuente": "© colaboradores de OpenStreetMap (ODbL) · %s" % rel(fuente), "bbox": [sur, oeste, norte, este]}
    ru = s.get("ruta")
    if ru:
        A_, B_ = lugares[ru["de"]], lugares[ru["a"]]
        camino = []
        if grafo:
            cerca = lambda q: min(grafo, key=lambda k: math.dist(nodos[k], q))
            ini, fin = cerca((A_["x"], A_["y"])), cerca((B_["x"], B_["y"]))
            dist, prev, cola = {ini: 0}, {}, [(0, ini)]
            while cola:
                dd, u = heapq.heappop(cola)
                if u == fin:
                    break
                if dd > dist.get(u, 1e18):
                    continue
                for v_, w_ in grafo[u]:
                    nd = dd + w_
                    if nd < dist.get(v_, 1e18):
                        dist[v_], prev[v_] = nd, u
                        heapq.heappush(cola, (nd, v_))
            if fin in dist:
                k = fin
                while k != ini:
                    camino.append(nodos[k])
                    k = prev[k]
                camino.append(nodos[ini])
                camino.reverse()
            else:
                avisos.append("la vía «%s» no une los dos puntos en OpenStreetMap: la ruta va punteada de punta a punta" % via.get("nombre"))
        tramos = []
        if camino:
            camino = _rdp(camino, 0.12)
            if math.dist((A_["x"], A_["y"]), camino[0]) > 0.3:
                tramos.append({"puntos": [[A_["x"], A_["y"]], list(camino[0])], "punteada": True})
            tramos.append({"puntos": [list(p) for p in camino], "punteada": False})
            if math.dist((B_["x"], B_["y"]), camino[-1]) > 0.3:
                tramos.append({"puntos": [list(camino[-1]), [B_["x"], B_["y"]]], "punteada": True})
            n = len(camino)
            out["via_ancla"] = [list(camino[int(n * 0.3)]), list(camino[min(n - 1, int(n * 0.65))])]
        else:
            tramos.append({"puntos": [[A_["x"], A_["y"]], [B_["x"], B_["y"]]], "punteada": True})
        out["ruta"] = tramos
    return out, avisos


def cmd_mapa(a):
    T, d = cargar(a.trabajo)
    hechos = 0
    for sid, s in (T.get("sitios") or {}).items():
        if s.get("tipo") != "mapa":
            continue
        M, avisos = construir_mapa(sid, s)
        os.makedirs(os.path.join(d, "mapas"), exist_ok=True)
        escribir(os.path.join(d, "mapas", sid + ".json"), M)
        for x in avisos:
            print(("FALLA mapa %s: %s" % (sid, x[6:])) if x.startswith("FALLA ") else "AVISO mapa %s: %s" % (sid, x))
            hechos = -999 if x.startswith("FALLA ") else hechos
        print("mapa %s: %.0f × %.0f · %d vías · %d de «%s» · lugares %s%s" % (
            sid, M["W"], M["H"], sum(len(v) for v in M["capas"].values()), len(M["resalta"]), (s.get("via") or {}).get("nombre"),
            ", ".join("%s (%.1f, %.1f)" % (k, v["x"] - M["W"] / 2, v["y"] - M["H"] / 2) for k, v in M["lugares"].items()),
            " · ruta en %d tramos" % len(M["ruta"]) if M.get("ruta") else ""))
        hechos += 1
    if hechos == 0:
        print("mapa: el guion no tiene sitios de tipo mapa")
    return 1 if hechos < 0 else 0


# ------------------------------------------------------------------ la escena que lee el motor (tiempos resueltos)
def _tiempos_toma(T, tiempos):
    """[(ini, fin)] de cada toma y las palabras de la voz con la toma a la que caen."""
    out, tomas = [], T["tomas"]
    for k, t in enumerate(tomas):
        ini = float(t["ini"])
        fin = float(tomas[k + 1]["ini"]) if k + 1 < len(tomas) else float(tiempos["total"])
        out.append((ini, fin))
    return out


def resolver(T, tiempos, d):
    """window.ESCENA: los sitios con su origen en la mesa, las piezas en coordenadas del sitio, los pasos en segundos del
    video y las tomas con su cámara. → (escena, fallas)."""
    F = []
    fc = leer(FICHAS_JSON)
    sitios, piezas, mapas = {}, {}, {}
    ids = list(T["sitios"])
    for k, sid in enumerate(ids):
        s = dict(T["sitios"][sid])
        s["origen"] = [(k % 3 - 1) * SEPARA, (k // 3) * SEPARA]
        if s["tipo"] == "calle":
            s.setdefault("largo", 150)
            s.setdefault("carriles", 3)
            s["ancho_carril"] = ANCHO_CARRIL
        if s["tipo"] == "mapa":
            M = leer(os.path.join(d, "mapas", sid + ".json"))
            if not M:
                F.append("falta el mapa del sitio %s (reconstruccion.py mapa)" % sid)
                continue
            s["mapa"] = M
            mapas[sid] = M
        if s.get("suelo"):
            s["suelo"] = dict({"tipo": "calle", "tam": [32, 24], "en": [0, 0]}, **s["suelo"])
        sitios[sid] = s
    # las piezas que pone el mapa: la ruta y los alfileres
    P_ = {k: dict(v) for k, v in T["piezas"].items()}
    for sid, M in mapas.items():
        cx, cy = M["W"] / 2, M["H"] / 2
        for lid, L in M["lugares"].items():
            if L.get("pin"):
                P_["%s_pin_%s" % (sid, lid)] = {"sitio": sid, "tipo": "pin", "en": {"lugar": lid}, "escala": T["sitios"][sid].get("escala_pin", 1)}
        if M.get("ruta"):
            P_["%s_ruta" % sid] = {"sitio": sid, "tipo": "ruta", "tramos": [{"puntos": [[x - cx, y - cy] for x, y in tr["puntos"]], "punteada": tr["punteada"]} for tr in M["ruta"]],
                                   "ancho": T["sitios"][sid].get("ancho_ruta", 0.38)}

    def lugar(sid, lid):
        M = mapas.get(sid)
        L = M and M["lugares"].get(lid)
        if not L:
            raise KeyError("lugar %s del sitio %s" % (lid, sid))
        return L["x"] - M["W"] / 2, L["y"] - M["H"] / 2

    pos = {}

    def donde(en, sid, carril=None):
        """[x, z] en el sitio de una posición: [x, z] · "pieza" · {lugar|pieza|x|z, dx, dz, carril}; en una calle, el
        carril pone z (carril 0 al centro)."""
        if en is None:
            en = [0, 0]
        if isinstance(en, str):
            en = {"pieza": en}
        dz = 0.0
        if isinstance(en, (list, tuple)):
            x, z = float(en[0]), float(en[1])
        else:
            if en.get("lugar"):
                x, z = lugar(sid, en["lugar"])
            elif en.get("pieza"):
                x, z = posicion_de(en["pieza"])
            else:
                x, z = float(en.get("x", 0)), float(en.get("z", 0))
            dz = float(en.get("dz", 0))
            x, z = x + float(en.get("dx", 0)), z + dz
            carril = en.get("carril", carril)
        if carril is not None and sitios[sid]["tipo"] == "calle":
            z = float(carril) * ANCHO_CARRIL + dz
        return round(x, 4), round(z, 4)

    def destino(a_, sid):
        """El destino de un `va` para el motor: [x, z] o {lugar} → fijo; "pieza" o {pieza, dx, dz} → pegado a esa pieza
        (en vivo); {x, z, dx, dz, carril, y} → lo que no se da queda donde estaba (dx, dz: relativo)."""
        if isinstance(a_, str):
            return {"pieza": a_}
        if isinstance(a_, (list, tuple)) or (isinstance(a_, dict) and a_.get("lugar")):
            x, z = donde(a_, sid)
            out = {"x": x, "z": z}
            if isinstance(a_, dict) and "y" in a_:
                out["y"] = float(a_["y"])
            return out
        out = {k: (a_[k] if k == "pieza" else float(a_[k])) for k in ("pieza", "x", "z", "dx", "dz", "y") if k in a_}
        if "carril" in a_ and sitios[sid]["tipo"] == "calle":
            out["z"] = float(a_["carril"]) * ANCHO_CARRIL
        return out

    def posicion_de(pid):
        if pid in pos:
            return pos[pid]
        p = P_[pid]
        pos[pid] = (0.0, 0.0)   # contra ciclos
        if p.get("dentro"):
            pos[pid] = posicion_de(p["dentro"])
        else:
            pos[pid] = donde(p.get("en"), p["sitio"], p.get("carril"))
        return pos[pid]

    for n, (pid, p) in enumerate(P_.items()):
        if p["sitio"] not in sitios:
            continue
        try:
            x, z = posicion_de(pid)
        except KeyError as e:
            F.append("pieza %s: %s" % (pid, e))
            continue
        q = {k: v for k, v in p.items() if k not in ("en",)}
        q.update(x=x, z=z, n=n)
        if q.get("tono"):
            q["tono"] = TONOS_ROTULO[q["tono"]]
        if p["tipo"] == "carro" and sitios[p["sitio"]]["tipo"] == "calle" and "rumbo" not in p:
            q["rumbo"] = 90
        if p["tipo"] == "aro":
            k = p.get("escala", 1)
            q["radio"] = p.get("radio") or [0.75 * k, 0.98 * k]
        if p["tipo"] == "linea" and not p.get("tramos"):
            a_, b_ = posicion_de(p["de"]), posicion_de(p["a"])
            q["tramos"] = [{"puntos": [list(a_), list(b_)], "punteada": p.get("punteada", True)}]
        if p["tipo"] == "linea":
            q.setdefault("ancho", 0.1)
            q["tramos"] = [dict(tr, puntos=[list(donde(pt, p["sitio"])) for pt in tr["puntos"]]) for tr in q["tramos"]]
        if p["tipo"] == "tarjeta":
            q["lineas"] = [{"t": l["t"], "estilo": l.get("estilo", "titulo")} for l in p["lineas"]]
            q.setdefault("tam", [4.2, 2.1])
        if p["tipo"] == "bloque":
            q.setdefault("tam", [2, 1.5, 2])
        if p["tipo"] == "foto":
            q.setdefault("ancho", 3.0)
        piezas[pid] = q
    # tiempos
    O = {o["id"]: k + 1 for k, o in enumerate(T["oraciones"])}
    ventanas = _tiempos_toma(T, tiempos)
    pal = tiempos["palabras"]
    pasos, tomas = [], []
    ataque = None
    for k, t in enumerate(T["tomas"]):
        ini, fin = ventanas[k]
        if T.get("ataque") == t["id"]:
            ataque = ini
        mias = [w for w in pal if ini - 0.13 <= w["start"] < fin]

        def ancla(x, defecto=None):
            if x is None:
                return defecto
            if isinstance(x, (int, float)):
                return ini + float(x)
            if "en" in x and "dice" not in x:
                return ini + float(x["en"]) + float(x.get("mas", 0))
            ws = [w for w in mias if _norm(w["text"]) == _norm(x["dice"])]
            vez = int(x.get("vez", 1))
            if len(ws) < vez:
                F.append("%s: la voz no dice «%s» (vez %d) dentro de la toma" % (t["id"], x["dice"], vez))
                return ini
            return ws[vez - 1]["start"] + float(x.get("mas", 0))

        for ps in t.get("pasos") or []:
            t0 = ancla(ps)
            q = {"pieza": ps["pieza"], "hace": ps["hace"], "t": round(t0, 3)}
            h = ps.get("hasta")
            if ps["hace"] in DUR_PASO or "dur" in ps or h is not None:
                t1 = ancla(h) if isinstance(h, dict) else (fin if h == "fin" else t0 + float(ps.get("dur", DUR_PASO.get(ps["hace"], 0.7))))
                q["t1"] = round(max(t1, t0 + 0.05), 3)
            if ps["hace"] == "va":
                pz = piezas.get(ps["pieza"]) or {}
                q["a"] = destino(ps["a"], pz.get("sitio"))
                for c in ("arco", "curva", "rumbo"):
                    if c in ps:
                        q[c] = ps[c]
            elif ps["hace"] in ("avanza",):
                q["vel"] = float(ps["vel"])
                if "rumbo" in ps:
                    q["rumbo"] = ps["rumbo"]
            elif ps["hace"] in ("rotula", "nota"):
                q["texto"] = ps["texto"]
                if ps.get("tono"):
                    q["tono"] = TONOS_ROTULO[ps["tono"]]
            elif ps["hace"] == "pasa_a":
                q["a"] = ps["a"]
            pasos.append(q)
        cam = t.get("camara") or {}
        tomas.append({"id": t["id"], "sitio": t["sitio"], "ini": round(ini, 4), "fin": round(fin, 4), "piezas": t["piezas"],
                      "mira": cam.get("mira") or [p for p in t["piezas"] if (piezas.get(p) or {}).get("tipo") not in ("linea",)],
                      "angulo": cam.get("angulo", "alto"), "rumbo": cam.get("rumbo", 4), "acerca": cam.get("acerca", 0.06), "ancho_min": float(cam.get("ancho_min", 0)),
                      "sigue": cam.get("sigue")})
    for pid, q in piezas.items():   # junto: donde está la otra pieza cuando esta entra (o cuando la toma empieza)
        j = T["piezas"].get(pid, {}).get("junto")
        if j:
            te = [x["t"] for x in pasos if x["pieza"] == pid and x["hace"] == "entra"]
            t_ = te[0] if te else next((tm["ini"] for tm in tomas if pid in tm["piezas"]), 0.0)
            q["junto"] = {"pieza": j["pieza"], "dx": float(j.get("dx", 0)), "dz": float(j.get("dz", 0)), "t": t_}
    fotos = {k: {"src": "assets/fotos/%s%s" % (k, os.path.splitext(f["archivo"])[1].lower()), "credito": f["credito"]} for k, f in (T.get("fotos") or {}).items()}
    E = {"dur": float(tiempos["total"]), "fps": T.get("fps", FPS), "colores": fc["colores"], "tonos": fc["tonos"], "segura": SEGURA, "rotulo_px": ROTULO_PX,
         "ataque": ataque, "fotos": fotos, "sitios": sitios, "piezas": piezas, "pasos": pasos, "tomas": tomas}
    return E, F


# ------------------------------------------------------------------ el proyecto HyperFrames de la placa
POS_CAPA = {"9x16": {"seguir": 452, "pie": 1312}, "4x5": {"seguir": 232, "pie": 1520}}


def capa_datos(T, tiempos):
    """window.CAPA (tiempos del «Sígueme» y del cierre), CAPA_HTML y CAPA_CSS: los mismos botones, iconos y redes que el
    cierre de /video-3d (video/maqueta/capa.css; maqueta3d.ICONOS y ZONAS; video.REDES; anuncio.MENSAJE)."""
    import maqueta3d as M3
    import video as VD
    import anuncio as AN_
    esc = lambda s: (s or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    total = float(tiempos["total"])
    ult = tiempos["escenas"][-1]
    frase = [w for w in tiempos["palabras"] if w["n"] == ult["n"]]
    t_redes = round(frase[-1]["end"] + 0.35, 3)
    C = {"seguir": {"t": round(total * 0.5, 3), "dur": SEGUIR_S},
         "cierre": {"t": round(ult["ini"], 3), "t_redes": t_redes, "velo": 0.72, "palabras": [round(w["start"], 3) for w in frase]},
         "pos": POS_CAPA}
    boton = '<div class="bt"><span class="lbl">Seguir</span><span class="ya"><svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>Siguiendo</span></div>'
    redes = "".join('<div class="c">%s<span class="h">%s</span></div>' % (
        '<div class="i"><svg viewBox="0 0 24 24">%s</svg></div>' % M3.ICONOS[M3.normal(r.get("nombre"))] if M3.normal(r.get("nombre")) in M3.ICONOS else "",
        esc(r.get("handle", ""))) for r in VD.REDES)
    html = ('<div id="capa"><div class="velo"></div><div id="seguir"><div class="vseguir">%s<div class="cam"><svg viewBox="0 0 24 24">'
            '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg></div></div></div>'
            '<div id="cierre"><div class="col"><div class="frase">%s</div><div class="sigue"><div class="fila"><span class="t">Sígueme en</span>%s</div>%s'
            '<div class="anm"><svg viewBox="0 0 22 18"><path d="M1 1H21V13H9L4 17V13H1Z"/></svg><span>%s</span></div></div></div></div></div>') % (
        boton, "".join("<span>%s</span>" % esc(w["text"]) for w in frase), boton, redes, esc(AN_.MENSAJE))
    css_m = open(os.path.join(RAIZ, "video", "maqueta", "capa.css"), encoding="utf-8").read()
    a = css_m.index("/* «Sígueme» a mitad del video")
    b = css_m.index("/* ANOTACIONES")
    tok = leer(os.path.join(RAIZ, "design", "tokens.json"))
    fc = leer(FICHAS_JSON)["colores"]
    base = {"ink": tok["noche"]["texto"], "tinta": tok["noche"]["anuncio"]["tinta"], "sombra": fc["sombra"], "an": tok["noche"]["anuncio"]["amarillo"]}
    vars_ = []
    for fmt, z in (("9x16", M3.ZONAS["9:16"]), ("4x5", M3.ZONAS["4:5"])):
        col = (z["der"] - z["izq"]) if fmt == "9x16" else (z["der"] - z["izq"] - 0)
        v = dict(base, **{"izq": "%dpx" % z["izq"], "col": "%dpx" % col, "seguir-y": "%dpx" % z["seguir_y"], "seguir-der": "%dpx" % z["seguir_der"],
                          "cierre-y": "%dpx" % z["cierre_y"], "cierre-gap": "%dpx" % z["cierre_gap"], "frase-px": "%dpx" % z["frase_px"],
                          "red-px": "%dpx" % z["red_px"], "red-txt": "%dpx" % z["red_txt"], "red-gap": "%dpx" % z["red_gap"]})
        vars_.append("#capa.f%s { %s }" % (fmt, " ".join("--%s: %s;" % kv for kv in v.items())))
    css = "\n".join(vars_) + ("\n#capa { position: absolute; left: 0; width: 1080px; color: var(--ink); font-family: Archivo, sans-serif; pointer-events: none; }\n"
                              "#capa.f9x16 { top: 0; height: 1920px; } #capa.f4x5 { top: 285px; height: 1350px; }\n"
                              "#capa .velo { position: absolute; inset: -400px 0; }\n") + css_m[a:b]
    return C, html, css


INDEX = """<!doctype html>
<!-- /reconstruccion · la placa de «fichas sobre la mesa» (generada por scripts/reconstruccion.py hf; no se edita a mano) -->
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1080, height=1920" />
    <style>
      @font-face { font-family: 'Archivo'; font-weight: 100 900; font-stretch: 62%% 125%%; src: url('assets/fonts/archivo-wdth.woff2') format('woff2'); }
      @font-face { font-family: 'JetBrains Mono'; font-weight: 100 800; src: url('assets/fonts/jetbrains-mono-var.woff2') format('woff2'); }
      :root { %(vars)s }
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 1080px; height: 1920px; overflow: hidden; background: var(--fondo); }
      #root { position: relative; width: 1080px; height: 1920px; overflow: hidden; }
      #gl { position: absolute; inset: 0; width: 1080px; height: 1920px; }
      #vin { position: absolute; inset: 0; background: radial-gradient(1100px 1500px at 50%% 48%%, transparent 55%%, color-mix(in srgb, var(--vineta) 60%%, transparent) 100%%); pointer-events: none; }
      #pie { position: absolute; right: 90px; top: 1312px; max-width: 1000px; font-family: 'JetBrains Mono'; font-size: 19px; line-height: 1.35; letter-spacing: .02em;
        color: var(--rotulo_tinta); text-align: right; background: color-mix(in srgb, var(--pie_fondo) 82%%, transparent); padding: 8px 14px; border-radius: 8px; }
      #pie:empty { display: none; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="%(dur).4f" data-fps="%(fps)d" data-width="1080" data-height="1920"
      data-layout-allow-overflow data-layout-allow-overlap>
      <canvas id="gl" width="1080" height="1920"></canvas>
      <div id="vin"></div>
      <div id="pie"></div>
    </div>
    <script src="assets/gsap.min.js"></script>
    <script>
      const tl = gsap.timeline({ paused: true });
      tl.set({}, {}, %(dur).4f);
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = tl;
    </script>
    <script src="assets/escena.js"></script>
    <script type="module" src="assets/fichas.js"></script>
    <script src="assets/fmt.js"></script>
    <script src="assets/capa_datos.js"></script>
    <script src="assets/capa.js"></script>
  </body>
</html>
"""


def hf_dir(d):
    return os.path.join(d, "hf")


def poner_formato(d, fmt):
    with open(os.path.join(hf_dir(d), "assets", "fmt.js"), "w") as f:
        f.write('window.FMT = "%s";\n' % fmt)


def cmd_hf(a):
    """TRABAJO/hf/: el proyecto HyperFrames de la placa, con la escena resuelta sobre los tiempos de la voz."""
    import versiones
    T, d = cargar(a.trabajo)
    tiempos = leer(os.path.join(d, "tiempos.json"))
    if not tiempos or any("ini" not in t for t in T["tomas"]):
        return falla("faltan los tiempos (reconstruccion.py tiempos %s)" % rel(d))
    F, _ = revisar(T, ids_hechos(d), d)
    E, F2 = resolver(T, tiempos, d)
    for x in F + F2:
        print("FALLA " + x)
    if F or F2:
        return 1
    H = hf_dir(d)
    A = os.path.join(H, "assets")
    shutil.rmtree(A, ignore_errors=True)
    for sub in ("fonts", "three", "fotos"):
        os.makedirs(os.path.join(A, sub))
    shutil.copyfile(versiones.GSAP_JS, os.path.join(A, "gsap.min.js"))
    for f in ("three.module.js", "three.core.js", "LICENSE"):
        shutil.copyfile(os.path.join(versiones.THREE_DIR, f), os.path.join(A, "three", f))
    for f in ("archivo-wdth.woff2", "jetbrains-mono-var.woff2"):
        shutil.copyfile(os.path.join(RAIZ, "design", "fonts", f), os.path.join(A, "fonts", f))
    for k, f in (T.get("fotos") or {}).items():
        shutil.copyfile(os.path.join(d, f["archivo"]), os.path.join(H, E["fotos"][k]["src"]))
    for f in ("fichas.js", "capa.js"):
        shutil.copyfile(os.path.join(MOTOR, f), os.path.join(A, f))
    with open(os.path.join(A, "escena.js"), "w", encoding="utf-8") as f:
        f.write("window.ESCENA = %s;\n" % json.dumps(E, ensure_ascii=False, separators=(",", ":")))
    C, html, css = capa_datos(T, tiempos)
    with open(os.path.join(A, "capa_datos.js"), "w", encoding="utf-8") as f:
        f.write("window.CAPA = %s;\nwindow.CAPA_HTML = %s;\nwindow.CAPA_CSS = %s;\n" % (
            json.dumps(C, ensure_ascii=False), json.dumps(html, ensure_ascii=False), json.dumps(css, ensure_ascii=False)))
    poner_formato(d, "9x16")
    fc = leer(FICHAS_JSON)["colores"]
    vars_ = " ".join("--%s: %s;" % (k, fc[k]) for k in ("fondo", "vineta", "rotulo_tinta", "pie_fondo"))
    with open(os.path.join(H, "index.html"), "w", encoding="utf-8") as f:
        f.write(INDEX % {"vars": vars_, "dur": E["dur"], "fps": E["fps"]})
    print("hf: %s · %d sitios · %d piezas · %d pasos · %d tomas · %.1f s" % (rel(H), len(E["sitios"]), len(E["piezas"]), len(E["pasos"]), len(E["tomas"]), E["dur"]))
    return 0


def cmd_encuadre(a):
    """RC11 con la cámara del motor: lo que se mira dentro de la franja segura, rótulos que no se tapan, fotos legibles,
    piezas que no se encaraman y nadie dentro de un vehículo desde el ataque."""
    T, d = cargar(a.trabajo)
    if not os.path.exists(os.path.join(hf_dir(d), "index.html")):
        return falla("falta el proyecto de la placa (reconstruccion.py hf %s)" % rel(d))
    poner_formato(d, "9x16")
    r = subprocess.run(["node", ENCUADRE_JS, hf_dir(d), os.path.join(d, "encuadre.json")])
    return 1 if r.returncode else 0


def _hf(args, log):
    import versiones
    with open(log, "w") as f:
        return subprocess.run(versiones.orden_hf(versiones.HF + args), stdout=f, stderr=subprocess.STDOUT, cwd=RAIZ).returncode


def cmd_render(a):
    """--prueba: un cuadro por toma (a 70 % de la toma) y la hoja; sin él, la placa 9:16 y la 4:5 (un proceso)."""
    T, d = cargar(a.trabajo)
    H = hf_dir(d)
    if not os.path.exists(os.path.join(H, "index.html")):
        return falla("falta el proyecto de la placa (reconstruccion.py hf %s)" % rel(d))
    rend = os.path.join(d, "render")
    os.makedirs(rend, exist_ok=True)
    t0 = time.time()
    if a.prueba:
        poner_formato(d, "9x16")
        sal = os.path.join(d, "prueba")
        shutil.rmtree(sal, ignore_errors=True)
        ats = ",".join("%.2f" % (float(t["ini"]) + float(t["dur"]) * 0.7) for t in T["tomas"])
        rc = _hf(["snapshot", H, "--at", ats, "--no-end", "--browser-gpu", "--timeout", "180000", "-o", sal], os.path.join(d, "prueba.log"))
        if rc:
            return falla("hyperframes snapshot salió con %d (ver %s)" % (rc, rel(os.path.join(d, "prueba.log"))))
        pngs = sorted(glob.glob(os.path.join(sal, "frame-*.png")))
        if pngs:
            lista = os.path.join(sal, "hoja.txt")
            with open(lista, "w") as f:
                f.write("".join("file '%s'\n" % x for x in pngs))
            cols = min(len(pngs), 6)
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lista, "-vf",
                            "scale=270:-1,tile=%dx%d" % (cols, (len(pngs) + cols - 1) // cols), "-frames:v", "1", os.path.join(d, "hoja.png")], check=False)
        print("prueba: %d cuadros en %.0f s → %s" % (len(pngs), time.time() - t0, rel(os.path.join(d, "hoja.png"))))
        return 0
    enc = leer(os.path.join(d, "encuadre.json"))
    if not enc or enc.get("fallas"):
        return falla("RC11 no está en 0 (reconstruccion.py encuadre %s)" % rel(d))
    for fmt in ("9x16", "4x5"):
        poner_formato(d, fmt)
        out = os.path.join(rend, "placa_%s.mp4" % fmt)
        rc = _hf(["render", H, "--fps", str(T.get("fps", FPS)), "--workers", "1", "--crf", "12", "--quality", "delivery",
                  "--browser-gpu", "-o", out], os.path.join(d, "render_%s.log" % fmt))
        if rc or not os.path.exists(out):
            poner_formato(d, "9x16")
            return falla("hyperframes render (%s) salió con %d (ver %s)" % (fmt, rc, rel(os.path.join(d, "render_%s.log" % fmt))))
        print("render %s: %s" % (fmt, rel(out)))
    poner_formato(d, "9x16")
    print("render: 2 placas en %.0f s" % (time.time() - t0))
    return 0


# ------------------------------------------------------------------ la capa de texto (titular y subtítulo)
FORMATOS = {"9x16": (1080, 1920), "4x5": (1080, 1350)}
RECORTE_45 = (1920 - 1350) // 2      # el 4:5 es el centro del 9:16
BARRA = {"9x16": (85, 200, 910, 8), "4x5": (85, 60, 910, 8)}


def piezas_capa(T, tiempos):
    """Lo que dibuja la capa: el titular de cada toma y los estados del subtítulo palabra por palabra (RC10, clave en
    acento), todo hasta que entra el cierre (el cierre, como el «Sígueme», lo dibuja la placa). → (piezas, total)."""
    total = float(tiempos["total"])
    t_cierre = float(tiempos["escenas"][-1]["ini"])
    piezas = [{"tipo": "titulo", "texto": texto, "ini": a, "fin": b, "id": "tit_" + tid} for tid, texto, a, b in ventanas_titulo(T, tiempos)]
    subs = []
    for o, e in zip(T["oraciones"], tiempos["escenas"]):
        if o.get("cierre"):
            continue
        claves = {_norm(w) for m in re.findall(r"\*(.+?)\*", o.get("sub") or "") for w in m.split()}
        mias = [w for w in tiempos["palabras"] if w["n"] == e["n"]]
        fin = min(t_cierre, float(e["fin"]))
        for c in range(0, len(mias), SUB_MAX):
            trozo = mias[c:c + SUB_MAX]
            fin_trozo = mias[c + SUB_MAX]["start"] if c + SUB_MAX < len(mias) else fin
            for j, w in enumerate(trozo):
                hasta = trozo[j + 1]["start"] if j + 1 < len(trozo) else fin_trozo
                subs.append({"ini": w["start"], "fin": min(hasta, t_cierre), "palabras": [
                    {"t": x["text"], "dicha": kk <= j, "clave": _norm(x["text"]) in claves} for kk, x in enumerate(trozo)]})
    for k, s in enumerate(subs):
        if s["fin"] > s["ini"]:
            s.update(tipo="sub", id="sub_%04d" % k)
            piezas.append(s)
    return piezas, total


def cmd_capas(a):
    T, d = cargar(a.trabajo)
    tiempos = leer(os.path.join(d, "tiempos.json"))
    if not tiempos:
        return falla("faltan los tiempos (reconstruccion.py tiempos %s)" % rel(d))
    st = leer(os.path.join(d, "video3d.json"), {})
    piezas, total = piezas_capa(T, tiempos)
    capas = os.path.join(d, "capas")
    shutil.rmtree(capas, ignore_errors=True)
    os.makedirs(capas)
    tok = leer(os.path.join(RAIZ, "design", "tokens.json"))
    pal = T.get("paleta") or st.get("paleta") or "maiz"
    lote = {"paleta": pal, "handle": tok.get("handle"), "formatos": FORMATOS, "piezas": piezas}
    escribir(os.path.join(capas, "lote.json"), lote)
    r = subprocess.run(["node", CAPAS_JS, os.path.join(capas, "lote.json"), capas])
    if r.returncode:
        return falla("reconstruccion_capas.js")
    for fmt in FORMATOS:   # el subtítulo de corrido: un video con transparencia por formato (cada estado, su duración)
        lista = os.path.join(capas, "subs_%s.txt" % fmt)
        vacio = os.path.join(capas, "vacio_%s.png" % fmt)
        with open(lista, "w") as f:
            t = 0.0
            for p in [p for p in piezas if p["tipo"] == "sub"] + [{"ini": total, "fin": total, "id": None}]:
                if p["ini"] > t + 1e-3:
                    f.write("file '%s'\nduration %.3f\n" % (vacio, p["ini"] - t))
                if p["id"]:
                    f.write("file '%s'\nduration %.3f\n" % (os.path.join(capas, "%s_%s.png" % (p["id"], fmt)), p["fin"] - p["ini"]))
                t = max(t, p["fin"])
            f.write("file '%s'\n" % vacio)
        r = subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lista, "-vf",
                            "fps=%d,format=rgba" % T.get("fps", FPS), "-c:v", "qtrle", os.path.join(capas, "subs_%s.mov" % fmt)])
        if r.returncode:
            return falla("ffmpeg (subtítulos %s)" % fmt)
    print("capas: %d piezas · %.1f s → %s" % (len(piezas), total, rel(capas)))
    return 0


def efectos(C):
    """Los efectos del «Sígueme» y del cierre, como en /video-3d: el clic al pasar a «Siguiendo» y la campanita."""
    cat = {x["id"]: x for x in leer(os.path.join(RAIZ, "design", "sfx", "catalogo.json"))["efectos"]}
    s, c = C["seguir"], C["cierre"]
    out = []
    for t, k in ((s["t"] + 0.45 * s["dur"], "voto"), (s["t"] + 0.5 * s["dur"] + 0.05, "tic"), (c["t_redes"] + 1.0, "voto"), (c["t_redes"] + 1.5, "tic")):
        out.append((round(t, 3), os.path.join(RAIZ, "design", "sfx", k + ".wav"), cat[k].get("ganancia_db", -18)))
    return out


def cmd_montar(a):
    T, d = cargar(a.trabajo)
    rend = os.path.join(d, "render")
    if not all(os.path.exists(os.path.join(rend, "placa_%s.mp4" % f)) for f in FORMATOS):
        return falla("falta la placa (reconstruccion.py render %s)" % rel(d))
    capas = os.path.join(d, "capas")
    lote = leer(os.path.join(capas, "lote.json"))
    tiempos = leer(os.path.join(d, "tiempos.json"))
    if not lote or not tiempos:
        return falla("faltan las capas (reconstruccion.py capas %s)" % rel(d))
    out = os.path.join(d, "salida")
    os.makedirs(out, exist_ok=True)
    fps = T.get("fps", FPS)
    total = float(tiempos["total"])
    st = leer(os.path.join(d, "video3d.json"), {})
    tok = leer(os.path.join(RAIZ, "design", "tokens.json"))
    acento = tok["noche"]["paletas"][lote["paleta"]]["acento"].lstrip("#")
    texto = tok["noche"]["texto"].lstrip("#")
    voz = os.path.join(d, "voz.wav")
    musica = None
    if st.get("musica"):
        cat = leer(os.path.join(RAIZ, "design", "musica", "catalogo.json"))
        m = next((x for x in cat["pistas"] if x["id"] == st["musica"]), None)
        musica = os.path.join(RAIZ, "design", "musica", m["archivo"]) if m else None
    C, _, _ = capa_datos(T, tiempos)
    sfx = efectos(C)
    import video as VD
    for fmt in FORMATOS:
        ins = ["-i", os.path.join(rend, "placa_%s.mp4" % fmt), "-i", os.path.join(capas, "subs_%s.mov" % fmt)]
        fil = ["[0:v]%s[b0]" % ("null" if fmt == "9x16" else "crop=1080:1350:0:%d" % RECORTE_45), "[b0][1:v]overlay=0:0[b1]"]
        ult, k = "[b1]", 2
        for p in lote["piezas"]:
            if p["tipo"] == "titulo":
                ins += ["-i", os.path.join(capas, "%s_%s.png" % (p["id"], fmt))]
                fil.append("%s[%d:v]overlay=0:0:enable='between(t,%.3f,%.3f)'[b%d]" % (ult, k, p["ini"], p["fin"] - 1e-3, k))
                ult, k = "[b%d]" % k, k + 1
        bx, by, bw, bh = BARRA[fmt]
        fil.append("color=c=0x%s@0.25:s=%dx%d:d=%.3f:r=%d[pista];color=c=0x%s:s=%dx%d:d=%.3f:r=%d[barra];"
                   "[pista][barra]overlay=x='-%d+%d*t/%.3f':y=0[prog];%s[prog]overlay=%d:%d,format=yuv420p[out]"
                   % (texto, bw, bh, total, fps, acento, bw, bh, total, fps, bw, bw, total, ult, bx, by))
        audio = []
        if os.path.exists(voz):
            ins += ["-i", voz]
            kv, k = k, k + 1
            pistas = ["[v]"]
            if musica and os.path.exists(musica):
                ins += ["-stream_loop", "-1", "-i", musica]
                fil.append("[%d:a]asplit=2[v][key];[%d:a]atrim=0:%.3f,volume=%s,afade=t=out:st=%.3f:d=3[m0];[m0][key]sidechaincompress=%s[m]"
                           % (kv, k, total, VD.MUSICA_VOLUMEN, max(0, total - 3), VD.DUCK))
                pistas.append("[m]")
                k += 1
            else:
                fil.append("[%d:a]anull[v]" % kv)
            for j, (t_, wav, db) in enumerate(sfx):
                ins += ["-i", wav]
                fil.append("[%d:a]volume=%sdB,adelay=%d|%d[s%d]" % (k, db, int(t_ * 1000), int(t_ * 1000), j))
                pistas.append("[s%d]" % j)
                k += 1
            fil.append("%samix=inputs=%d:duration=first:normalize=0[a]" % ("".join(pistas), len(pistas)))
            audio = ["-map", "[a]", "-c:a", "aac", "-b:a", "192k"]
        dest = os.path.join(out, "video_%s.mp4" % fmt)
        r = subprocess.run(["ffmpeg", "-v", "error", "-y"] + ins + ["-filter_complex", ";".join(fil), "-map", "[out]"] + audio +
                           ["-t", "%.3f" % total, "-c:v", "libx264", "-crf", "18", "-preset", "slow", "-r", str(fps), dest])
        if r.returncode:
            return falla("ffmpeg (%s)" % fmt)
        print("montado: %s (%.1f s)" % (rel(dest), total))
    return 0


def cmd_producir(a):
    """De la voz al video: tiempos (si hay voz) → hf → encuadre → render → capas → montar; se detiene en el primero que falla."""
    d = os.path.dirname(ruta_tomas(os.path.abspath(a.trabajo)))
    ns = argparse.Namespace(trabajo=d, prueba=False)
    pasos = []
    if os.path.exists(os.path.join(d, "audio", "voz_1.mp3")) and not a.sin_tiempos:
        pasos.append(("tiempos", cmd_tiempos))
    if not a.sin_render:
        pasos += [("hf", cmd_hf), ("encuadre", cmd_encuadre), ("render", cmd_render)]
    pasos += [("capas", cmd_capas), ("montar", cmd_montar)]
    for nombre, fn in pasos:
        print("== %s" % nombre)
        rc = fn(ns)
        if rc:
            return rc
    return 0


# ------------------------------------------------------------------ el digesto del director (regla 2: no lee JSON enteros)
def cmd_digesto(a):
    d = os.path.abspath(a.trabajo)
    print("# Digesto de /reconstruccion · %s\n" % rel(d))
    st = leer(os.path.join(d, "video3d.json"), {})
    print("Tema: %s · paleta %s · objetivo %s s\n" % (st.get("tema"), st.get("paleta"), st.get("duracion_s")))
    print("## Hechos publicables (el `respaldo` de cada oración y cada toma; una_fuente y en_disputa van atribuidos)\n")
    n = 0
    for f in sorted(glob.glob(os.path.join(d, "verificacion_*.json"))):
        for h in (leer(f) or {}).get("hechos") or []:
            if h.get("estado") in PUBLICABLES:
                n += 1
                print("- %s · %s · %s · %s · %s" % (h["id"], h["estado"], h.get("fecha") or "s/f", h.get("lugar") or "", h.get("texto", "")))
    if not n:
        print("(sin expediente: la investigación no ha cerrado; nada se dibuja sin respaldo)")
    for f in sorted(glob.glob(os.path.join(d, "mapas", "*.json"))):
        M = leer(f)
        print("\n## Mapa %s (%.0f × %.0f; lugares en coordenadas del sitio)\n%s" % (os.path.basename(f)[:-5], M["W"], M["H"], "\n".join(
            "- %s: [%.1f, %.1f]" % (k, v["x"] - M["W"] / 2, v["y"] - M["H"] / 2) for k, v in M["lugares"].items())))
    print("""
## El vocabulario (tomas.json v2, motor fichas · referencias/flujo-reconstruccion.md)
sitios: %s · una calle: largo, carriles, rotulo, contrario (piezas con `carril`) · un mapa: lugares {lat, lon, rotulo, pin,
  respaldo}, via {nombre, rotulo}, ruta {de, a} · una mesa puede llevar `suelo` (una calle impresa de fondo)
piezas: %s · peon (una persona; `dentro` + `asiento` %s) · carro (sin marca: tono, `abierta`) · tarjeta (lineas
  [{t, estilo: %s}], tam, luto) · foto (foto, ancho) · bloque (tam [w, h, d], ventanas [cols, filas]) · aro (rodea) ·
  linea (de/a o tramos, punteada) · pin · mazo · cajas · `en` [x, z] | {lugar|pieza, dx, dz} · rotulo, tono %s
pasos (anclados a una palabra de la voz: dice, vez, mas · o `en` segundos): %s
  va {a, dur, arco, curva} · avanza {vel} · frena {dur} · traza {hasta|dur} · rotula/nota {texto, tono} · pasa_a {a}
cámara: {mira, angulo %s, rumbo, sigue, acerca} — la distancia la calcula el motor (RC11 la mide)
fotos: {archivo, credito, licencia, autor, url, que_muestra, referencia} — licencia libre (PD, CC0, CC BY, CC BY-SA),
  oficial o de un medio con «Foto: medio»; lado corto ≥ %d px; nunca víctimas ni la escena del crimen

## Reglas (gate: reconstruccion.py guion TRABAJO --check; RC11: reconstruccion.py encuadre)
RC1 respaldo verificado por oración y por toma · RC2 una persona es una ficha; su imagen solo como foto con licencia ·
RC3 sin disparos, golpes ni impactos · RC4 toma de %.1f–%.0f s, sin repetir encuadre · RC6 hora dicha → tarjeta o
titular · RC7 titular ≤ %d palabras, ≥ %.0f s entre uno y otro · RC8 sin video real (TM0) · RC9 voz: cifras en palabras,
«Guatemala» en la 1.ª oración, nada que anuncie el video, cierre ≤ %d caracteres · RC10 subtítulo palabra por palabra ·
RC11 encuadre (lo mirado en la franja, rótulos sin taparse, fotos ≥ 240 px, piezas sin encaramarse) · RC12 fotos con
licencia y crédito · RC13 desde el `ataque`, nadie a la vista dentro de un vehículo""" % (
        ", ".join(TIPOS_SITIO), ", ".join(TIPOS_PIEZA), "|".join(ASIENTOS), "|".join(ESTILOS), "|".join(TONOS_ROTULO),
        ", ".join(HACES), "|".join(ANGULOS), FOTO_MIN, DUR_MIN, DUR_MAX, TITULO_MAX, TITULO_CADA, CIERRE_MAX))
    return 0


# ------------------------------------------------------------------ la entrega
PLATAFORMAS = (("tiktok", "TikTok"), ("instagram", "Instagram Reels (y feed con video_4x5.mp4)"), ("facebook", "Facebook"),
               ("youtube", "YouTube Shorts"))


def _srt_t(x):
    h, r = divmod(max(0.0, x), 3600)
    m, s_ = divmod(r, 60)
    return "%02d:%02d:%02d,%03d" % (h, m, int(s_), int(round((s_ - int(s_)) * 1000)) % 1000)


def creditos(T):
    """Los créditos de lo que sale en pantalla: cada foto y, si hay mapa, OpenStreetMap."""
    out = [f["credito"] for f in (T.get("fotos") or {}).values()]
    if any(s.get("tipo") == "mapa" for s in (T.get("sitios") or {}).values()):
        out.append(CREDITO_MAPA)
    return out


def caption_md(T, dur):
    """caption.md: el título, la palabra clave y un bloque por app; los créditos antes de los hashtags y nada después
    de ellos (V5h). → (texto, faltas)."""
    c = T.get("caption") or {}
    faltas = [k for k in ("titulo", "tiktok", "instagram", "facebook", "hashtags") if not c.get(k)]
    if faltas:
        return None, ["caption sin %s (tomas.json → caption)" % ", ".join(faltas)]
    cr = creditos(T)
    tags = " ".join(c["hashtags"])
    L = ["# Texto para publicar", "", "Título (máximo 60 caracteres, en YouTube con #Shorts):", "```", c["titulo"], "```"]
    if c.get("clave"):
        L += ["Palabra clave (que no falte al teclear): **%s**" % c["clave"]]
    L += ["", "Un video para las cuatro apps: **video.mp4** (9:16, %.0f s). Para el feed: **video_4x5.mp4**. Miniatura: "
          "portada.png. Reconstrucción con fichas: las personas y los vehículos son fichas, no se parecen a los reales." % dur, ""]
    for k, nombre in PLATAFORMAS:
        texto = c.get(k) or c["tiktok"]
        cuerpo = texto.strip() + ("\n\n" + "\n".join(cr) if cr else "")
        L += ["## " + nombre, "```", cuerpo, "", tags + (" #Shorts" if k == "youtube" else ""), "```", ""]
    return "\n".join(L), []


def cmd_entregar(a):
    T, d = cargar(a.trabajo)
    if (leer(os.path.join(d, "tiempos.json")) or {}).get("estimado"):
        return falla("los tiempos son estimados: falta la voz (reconstruccion.py tiempos %s)" % rel(d))
    st = leer(os.path.join(d, "video3d.json"), {})
    sal = os.path.join(d, "salida")
    tiempos = leer(os.path.join(d, "tiempos.json"))
    faltas = [f for f in ("video_9x16.mp4", "video_4x5.mp4") if not os.path.exists(os.path.join(sal, f))]
    if faltas or not tiempos:
        return falla("faltan %s (reconstruccion.py producir %s)" % (", ".join(faltas + ([] if tiempos else ["tiempos.json"])), rel(d)))
    F, _ = revisar(T, ids_hechos(d), d)
    F2, _ = revisar_voz(T)
    enc = leer(os.path.join(d, "encuadre.json")) or {"fallas": ["sin medir (reconstruccion.py encuadre)"]}
    F3 = ["RC11 " + x for x in enc.get("fallas", [])]
    dur = float(tiempos["total"])
    cap, F4 = caption_md(T, dur)
    F += F2 + F3 + F4
    slug = st.get("slug") or os.path.basename(d).replace("video3d-", "")
    destino = os.path.join(RAIZ, "videos3d", "%s-%s" % (st.get("fecha") or time.strftime("%Y-%m-%d"), slug))
    os.makedirs(destino, exist_ok=True)
    shutil.copyfile(os.path.join(sal, "video_9x16.mp4"), os.path.join(destino, "video.mp4"))
    shutil.copyfile(os.path.join(sal, "video_4x5.mp4"), os.path.join(destino, "video_4x5.mp4"))
    medio = float(T["tomas"][0]["dur"]) * 0.6
    for fmt, f in (("video_9x16.mp4", "portada.png"), ("video_4x5.mp4", "portada_4x5.png")):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", "%.2f" % medio, "-i", os.path.join(sal, fmt), "-frames:v", "1",
                        os.path.join(destino, f)], check=False)
    piezas, _ = piezas_capa(T, tiempos)
    trozos = []
    for p in piezas:   # un bloque de subtítulo por trozo (el último estado de cada trozo tiene todas sus palabras)
        if p["tipo"] == "sub":
            clave = tuple(w["t"] for w in p["palabras"])
            if trozos and trozos[-1][2] == clave:
                trozos[-1][1] = p["fin"]
            else:
                trozos.append([p["ini"], p["fin"], clave])
    ult = tiempos["escenas"][-1]
    trozos.append([ult["ini"], ult["voz_fin"], tuple((T["oraciones"][-1]["voz"]).split())])
    with open(os.path.join(destino, "subtitulos.srt"), "w", encoding="utf-8") as f:
        for k, (i, fi, ws) in enumerate(trozos, 1):
            f.write("%d\n%s --> %s\n%s\n\n" % (k, _srt_t(i), _srt_t(fi), " ".join(ws)))
    if cap:
        with open(os.path.join(destino, "caption.md"), "w", encoding="utf-8") as f:
            f.write(cap + "\n")
    hechos = {}
    for fv in sorted(glob.glob(os.path.join(d, "verificacion_*.json"))):
        for h in (leer(fv) or {}).get("hechos") or []:
            hechos[h["id"]] = h
    usados = []
    for x in list(T["oraciones"]) + list(T["tomas"]) + [L for s in T["sitios"].values() for L in (s.get("lugares") or {}).values()]:
        for h in x.get("respaldo") or []:
            if h not in usados:
                usados.append(h)
    with open(os.path.join(destino, "fuentes.md"), "w", encoding="utf-8") as f:
        f.write("# Fuentes de la reconstrucción\n\nCada oración y cada toma dicen o dibujan solo hechos publicables del expediente verificado.\n\n")
        for h in usados:
            x = hechos.get(h) or {}
            fu = "; ".join("%s %s" % (y.get("medio", ""), y.get("url", "")) for y in x.get("fuentes") or [])
            f.write("- **%s** (%s) %s — %s\n" % (h, x.get("estado", "s/e"), x.get("texto", ""), fu or "sin fuente en el TRABAJO"))
        f.write("\nEstilo: «fichas sobre la mesa» (three.js, hecho en el motor): las personas son fichas de madera y los vehículos, "
                "fichas sin marca; nada se parece a nadie real.\n")
        if T.get("fotos"):
            f.write("\n## Imágenes (licencia libre, verificada)\n\n")
            for k, x in T["fotos"].items():
                lic = "" if x["licencia"] in x["credito"] else " (%s)" % x["licencia"]
                f.write("- **%s** · %s%s · %s%s\n" % (k, x["credito"], lic, x["url"], " · foto de referencia" if x.get("referencia") else ""))
        for sid, s in T["sitios"].items():
            if s.get("tipo") == "mapa":
                M = leer(os.path.join(d, "mapas", sid + ".json")) or {}
                f.write("\nMapa (%s): %s.\n" % (sid, M.get("fuente", "© colaboradores de OpenStreetMap (ODbL)")))
    escribir(os.path.join(destino, "guion.json"), {
        "tipo": "reconstruccion", "modo": "reconstruccion", "motor": "fichas", "slug": slug, "tema": st.get("tema"), "fecha": st.get("fecha"),
        "paleta": T.get("paleta") or st.get("paleta"), "musica": st.get("musica"), "duracion_s": round(dur, 2),
        "gancho": dict(T.get("gancho") or {}, texto=T["oraciones"][0]["voz"]), "cierre": {"texto": T["oraciones"][-1]["voz"]},
        "tomas": len(T["tomas"]), "oraciones": len(T["oraciones"]), "fotos": len(T.get("fotos") or {}),
        "creditos_voz": (leer(os.path.join(d, "audio", "creditos.json")) or {}).get("total")})
    shutil.copyfile(ruta_tomas(d), os.path.join(destino, "tomas.json"))
    shutil.copyfile(os.path.join(d, "tiempos.json"), os.path.join(destino, "tiempos.json"))
    for x in F:
        print("FALLA " + x)
    print("entregado: %s · %.1f s · %s" % (rel(destino), dur, "listo" if not F else "incompleto (%d fallas)" % len(F)))
    return 1 if F else 0


def main():
    ap = argparse.ArgumentParser(prog="reconstruccion.py", description=__doc__.split("\n\n")[0],
                                 formatter_class=argparse.RawDescriptionHelpFormatter, epilog="Guía: referencias/flujo-reconstruccion.md")
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("preparar", help="el TRABAJO (sesiones/video3d-<slug>/, como /video-3d) en modo reconstruccion")
    s.add_argument("slug")
    s.add_argument("--tema", required=True)
    s.add_argument("--musica-tema", dest="musica_tema", required=True, help="el tema de la música (crimen, justicia, desastre…)")
    s.add_argument("--duracion", type=int, default=75)
    s.add_argument("--de-cero", dest="de_cero", action="store_true")
    for nombre, ayuda in (("digesto", "lo que el director necesita: hechos publicables, vocabulario y reglas"),
                          ("mapa", "el mapa de cada sitio `mapa` desde OpenStreetMap"),
                          ("tiempos", "la voz manda: voz.wav, tiempos.json y el inicio de cada toma"),
                          ("hf", "el proyecto HyperFrames de la placa (TRABAJO/hf/)"),
                          ("encuadre", "RC11 con la cámara del motor → encuadre.json"),
                          ("capas", "titulares y subtítulo palabra por palabra (9:16 y 4:5)"),
                          ("montar", "placa + capas + barra + voz, música y efectos → TRABAJO/salida/"),
                          ("entregar", "videos3d/<fecha>-<slug>/: video, 4:5, portada, caption, subtítulos, fuentes, guion de entrega")):
        s = sub.add_parser(nombre, help=ayuda)
        s.add_argument("trabajo")
        if nombre == "tiempos":
            s.add_argument("--estimado", action="store_true", help="sin voz: 15.5 caracteres por segundo (para la hoja antes de gastar)")
    s = sub.add_parser("guion", help="RC0–RC10 y RC12–RC13 sobre tomas.json y, si pasa, locucion.json para la voz")
    s.add_argument("trabajo")
    s.add_argument("--check", action="store_true")
    s = sub.add_parser("render", help="la placa en HyperFrames (--prueba: un cuadro por toma y la hoja)")
    s.add_argument("trabajo")
    s.add_argument("--prueba", action="store_true")
    s = sub.add_parser("producir", help="tiempos → hf → encuadre → render → capas → montar")
    s.add_argument("trabajo")
    s.add_argument("--sin-render", dest="sin_render", action="store_true", help="usa la placa que ya está en render/")
    s.add_argument("--sin-tiempos", dest="sin_tiempos", action="store_true")
    a = ap.parse_args()
    return {"preparar": cmd_preparar, "digesto": cmd_digesto, "mapa": cmd_mapa, "guion": cmd_guion, "tiempos": cmd_tiempos,
            "hf": cmd_hf, "encuadre": cmd_encuadre, "render": cmd_render, "capas": cmd_capas, "montar": cmd_montar,
            "producir": cmd_producir, "entregar": cmd_entregar}[a.cmd](a)


if __name__ == "__main__":
    sys.exit(main())
