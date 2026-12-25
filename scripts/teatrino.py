#!/usr/bin/env python3
"""teatrino.py — el modo «teatrino» de la familia /video-3d: telones 2D de papel y UN objeto 3D.

El guion visual es TRABAJO/teatro.json (versión 1): la paleta, los objetos del catálogo (uno por escena) y las tomas. Cada toma nace en una
frase de la voz (`dice`) y trae lo que pasa con ella: a qué pose va la cámara, si el objeto gira, qué papel o qué
instrumento entra, y el titular o la cifra de la capa. Este script resuelve los tiempos contra las palabras de la voz y
arma el proyecto de HyperFrames:

  · el mundo lo dibuja video/teatrino/motor.js (telones en SVG, el objeto en three.js, papeles e instrumentos en SVG);
  · la capa 2D (titulares, cifras, subtítulos, progreso, cierre con «Sígueme en») es la MISMA de /video-3d: la escribe
    maqueta3d.escribir_proyecto en modo placa y aquí solo se cambia la placa por el lienzo del teatrino.

Uso:
  teatrino.py teatro TRABAJO --check [--hoja]              los gates TT0–TT11 sobre teatro.json (scripts/teatrino_gates.py);
                                                           --hoja: un cuadro por toma, en 9:16 y 4:5, para mirarla UNA vez
  teatrino.py reglas [--para director] [ID…]               la tabla de lo que exigen (scripts/reglas/teatrino.json)
  teatrino.py proyecto TRABAJO [--formato 9:16|4:5]        TRABAJO/hf/<9x16|4x5>/ (el proyecto de HyperFrames)
  teatrino.py cuadro TRABAJO --t 0,2.5,6 [--formato F] [--hoja]   cuadros sueltos en TRABAJO/cuadros/<formato>/
  teatrino.py render TRABAJO [--formato F|todos]           TRABAJO/salida/teatrino_<formato>.mp4 (un solo proceso)
  teatrino.py probar | aplicar TRABAJO --cambios JSON|critica.json [--faltas 1,2 | --menos 3]
                                                           los cambios del crítico: en una copia con el gate, o en el TRABAJO
  teatrino.py preparar | digesto | ganchos | cierres | tiempos | montar | producir | entregar …
                                                           la cadena del dato al video entregado (scripts/teatrino_flujo.py)
  teatrino.py voz | voz-falsa | descargar | escuchar TRABAJO …   → scripts/video3d.py (la voz de toda la familia)

Salidas: 0 bien · 1 falla · 2 uso incorrecto.
"""
import argparse, json, os, re, shutil, subprocess, sys

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
import versiones            # noqa: E402
import maqueta3d as M3      # noqa: E402  (la capa 2D, la zona segura y el corredor de HyperFrames)
import maqueta_cache as CA  # noqa: E402  (la calidad de render de la familia 3D)

MOTOR = os.path.join(RAIZ, "video", "teatrino")
CATALOGO = os.path.join(RAIZ, "design", "teatrino", "catalogo.json")
FORMATOS = ("9:16", "4:5")
# fuentes de design/fonts que un módulo puede pedir en su ficha (`fuentes`), además de las de la capa: solo viajan si se usan
FUENTES = {"cursiva": {"archivo": "instrument-serif-400i.woff2", "familia": "Instrument Serif", "estilo": "italic", "peso": "400"}}
CAR_S, PAUSA_S, COLA_S = 15.5, 0.42, 3.0     # la voz falsa del fixture, y la cola del cierre («Sígueme en»)
PRISA_MAX = 1.35                             # cuánto puede apurarse una pieza que no alcanza a terminar su entrada
LEE_S = 0.8                                  # lo que una pieza que entra con la cámara se queda quieta, para leerla
MOV_MIN_S, LLEGA_ANTES_S = 0.8, 0.45         # lo menos que dura un viaje de cámara acortado · cuánto antes de que llegue entra su instrumento
SEGUIR_MIN_S = 2.2                           # lo menos que dura cuando tiene que entrar entre dos titulares
SEGUIR_DESDE_S, SEGUIR_S = 45.0, 3.0         # «Sígueme» a mitad: como en todo video, solo desde 45 s (V25)
TONOS = (("t1", 0.18), ("t2", 0.32), ("t3", 0.5))   # telones: cuánto del color del tema sobre el fondo de la noche


RE_MARCA = re.compile(r"\{([^:{}]+):[a-z]+\}")   # «{1:m}»: la marca de género de una cifra, que solo le habla a la voz


class Falla(Exception):
    pass


def rel(p):
    return os.path.relpath(p, RAIZ)


def leer(ruta, defecto=None):
    if not os.path.isfile(ruta):
        if defecto is not None:
            return defecto
        raise Falla("no existe %s" % rel(ruta))
    with open(ruta, encoding="utf-8") as f:
        return json.load(f)


def mezcla(a, b, p):
    """El color `a` puesto al p (0–1) sobre `b`, en sRGB: «#rrggbb»."""
    ca, cb = [int(a[i:i + 2], 16) for i in (1, 3, 5)], [int(b[i:i + 2], 16) for i in (1, 3, 5)]
    return "#%02X%02X%02X" % tuple(round(y + (x - y) * p) for x, y in zip(ca, cb))


def voz_falsa(tomas):
    """Las palabras de una voz que no existe (fixture): cada frase a 15.5 caracteres por segundo, con su pausa."""
    palabras, t = [], 0.0
    for o in tomas:
        ws = RE_MARCA.sub(r"\1", str(o["dice"])).split()   # como se lee en pantalla (sin «{1:m}»)
        peso = [len(re.sub(r"\d", "xxxx", w)) for w in ws]   # una cifra en dígitos pesa lo que sus palabras
        dur = max(0.6, (sum(peso) + len(ws) - 1) / CAR_S)
        largo = sum(peso) or 1
        for w, k in zip(ws, peso):
            d = dur * k / largo
            palabras.append({"text": w, "start": round(t, 3), "end": round(t + d, 3)})
            t += d
        t += PAUSA_S
    return palabras


def ubicar(dice, palabras, desde):
    """Dónde dice la voz la frase `dice`, buscando desde la palabra `desde`: (i0, i1) o None."""
    quiero = [M3.normal(w) for w in RE_MARCA.sub(r"\1", str(dice)).split()]
    quiero = [w for w in quiero if w]
    if not quiero:
        return None
    oido = [M3.normal(p["text"]) for p in palabras]
    for i in range(desde, len(oido) - len(quiero) + 1):
        j, k = i, 0
        while j < len(oido) and k < len(quiero):
            if not oido[j]:
                j += 1
                continue
            if oido[j] != quiero[k]:
                break
            j += 1
            k += 1
        if k == len(quiero):
            return i, j - 1
    return None


def resolver(trabajo, formato):
    """teatro.json + las palabras de la voz → (la maqueta de la capa para maqueta3d, los datos del motor, el catálogo usado)."""
    T = leer(os.path.join(trabajo, "teatro.json"))
    cat, tokens = leer(CATALOGO), leer(os.path.join(RAIZ, "design", "tokens.json"))
    if T.get("version") != 1 or T.get("motor") != "teatrino":
        raise Falla("teatro.json: se espera version 1 y motor «teatrino»")
    paleta = T.get("paleta")
    if paleta not in tokens["noche"]["paletas"]:
        raise Falla("teatro.json: paleta %r no está en design/tokens.json" % paleta)
    oid = (T.get("objeto") or {}).get("id")
    if oid not in cat["objetos"]:
        raise Falla("teatro.json: el objeto %r no está en %s" % (oid, rel(CATALOGO)))
    tomas = T.get("tomas") or []
    if not tomas:
        raise Falla("teatro.json: sin tomas")
    # la voz real (palabras.json, de `tiempos`) manda; sin ella, los tiempos se estiman para la hoja y los gates
    real = leer(os.path.join(trabajo, "palabras.json"), {})
    real = real if isinstance(real, dict) and real.get("palabras") else {}
    palabras = real.get("palabras") or voz_falsa(tomas)

    # cada toma, en su frase
    cursor, R = 0, []
    for n, o in enumerate(tomas, 1):
        donde = ubicar(o.get("dice", ""), palabras, cursor)
        if not donde:
            raise Falla("toma %d: la voz no dice «%s» después de la toma anterior" % (n, o.get("dice", "")))
        cursor = donde[1] + 1
        R.append(dict(o, n=n, t0=palabras[donde[0]]["start"], t1=palabras[donde[1]]["end"], _i=donde))
    fin_voz = palabras[-1]["end"]
    dur = round(float(real.get("total_s") or T.get("duracion_s") or fin_voz + COLA_S), 4)
    for o, sig in zip(R, R[1:] + [None]):
        o["fin"] = sig["t0"] if sig else dur                  # hasta que empieza la siguiente toma
        o["mundo"] = o.get("mundo") or (R[R.index(o) - 1]["mundo"] if R.index(o) else next(iter(cat["mundos"])))
        if o["mundo"] not in cat["mundos"]:
            raise Falla("toma %d: el mundo %r no está en el catálogo" % (o["n"], o["mundo"]))
    # el objeto de cada toma (se hereda, como el mundo): un teatro puede traer varios, uno por escena. Cuando cambia el
    # objeto o el mundo hay CORTE: la cámara aparece en la escena nueva y nada de la anterior lo cruza
    actual = oid
    for i, o in enumerate(R):
        actual = o.get("objeto") or actual
        if actual not in cat["objetos"]:
            raise Falla("toma %d: el objeto %r no está en el catálogo" % (o["n"], actual))
        o["objeto"] = actual
        o["corte"] = bool(i) and (actual != R[i - 1]["objeto"] or o["mundo"] != R[i - 1]["mundo"])
    # autoarreglo: lo que entra «cuando llega la cámara» necesita su tiempo en pantalla antes de que la toma acabe. Sin un
    # `mov` del director la cámara usaba toda la frase y el instrumento quedaba medio segundo: ahora llega antes y se lo
    # deja (lo que ni así cabe lo dice TT2, en revisar_resuelto)
    for o in R:
        c = o.get("camara") or {}
        if c.get("a") and not c.get("mov"):
            pide = [float(cat["instrumentos"][q["tipo"]].get("quieto_s") or 0) for q in o.get("instrumentos") or []
                    if q.get("tipo") in cat["instrumentos"] and not cat["instrumentos"][q["tipo"]].get("lista") and not q.get("dice") and q.get("cuando", "llega") == "llega"]
            if pide:
                o["_mov"] = round(max(MOV_MIN_S, o["fin"] - camara_de(o)["t0"] + LLEGA_ANTES_S - max(pide) - LEE_S), 4)

    def hasta_de(o, dura):
        """Cuándo se va lo que entró en la toma `o`: «toma» (con la siguiente), «mundo» (lo que dure su escena), «siempre»,
        o N = dura N tomas. Nunca pasa de un corte: lo que cuelga de un objeto se va con su escena."""
        i = R.index(o)
        tope = next((x["t0"] for x in R[i + 1:] if x["corte"]), dur)
        if dura == "siempre":
            return tope
        if isinstance(dura, int):
            return min(tope, R[min(len(R) - 1, i + dura - 1)]["fin"])
        if dura == "mundo":
            return next((x["t0"] for x in R[i + 1:] if x["corte"] or x.get("cierre")), dur)
        return o["fin"]

    def cuando(o, q, defecto):
        """El segundo en que entra `q` (un papel, un instrumento, un titular, una cifra): cuando la voz dice su `dice`
        dentro de la frase de su toma o, si no lo trae, `defecto`."""
        if not (isinstance(q, dict) and q.get("dice")):
            return defecto
        r = ubicar(q["dice"], palabras[:o["_i"][1] + 1], o["_i"][0])
        if not r:
            raise Falla("toma %d: «%s» no está en su frase («%s»)" % (o["n"], q["dice"], o.get("dice", "")))
        return palabras[r[0]]["start"]

    def accion_de(o):
        """La acción de una toma para el motor. Con `dice` empieza cuando la voz dice esa palabra (y no al empezar la
        frase); `salir` e `irse`, que son del motor, llevan siempre su segundo."""
        ac = o.get("accion")
        if isinstance(ac, dict) and (ac.get("dice") or ac.get("tipo") in ("salir", "irse")):
            return dict({k: v for k, v in ac.items() if k != "dice"}, t=round(cuando(o, ac, camara_de(o)["t0"]), 4))
        return ac

    mundos = []
    for o in R:
        if mundos and mundos[-1]["id"] == o["mundo"]:
            mundos[-1]["hasta"] = o["fin"]
        else:
            mundos.append({"id": o["mundo"], "desde": 0.0 if not mundos else o["t0"], "hasta": o["fin"]})
    mundos[-1]["hasta"] = dur + 1
    papeles, instrumentos, titulares, cifras, fines = [], [], [], [], {}
    for o in R:
        for q in o.get("papeles") or []:
            if q.get("tipo") not in cat["papeles"]:
                raise Falla("toma %d: el papel %r no está en el catálogo" % (o["n"], q.get("tipo")))
            papeles.append({"tipo": q["tipo"], "n": o["n"], "ancla": q.get("ancla", "centro"), "t": cuando(o, q, o["t0"]), "hasta": hasta_de(o, q.get("dura", "toma")),
                            "datos": {k: v for k, v in q.items() if k not in ("tipo", "ancla", "dura", "dice")}})
        for q in o.get("instrumentos") or []:
            if q.get("tipo") not in cat["instrumentos"]:
                raise Falla("toma %d: el instrumento %r no está en el catálogo" % (o["n"], q.get("tipo")))
            cam = camara_de(o)
            llega = q.get("cuando", "llega" if (o.get("camara") or {}).get("a") else "frase") == "llega"   # si la toma mueve la cámara, entra cuando llega
            t_q = cuando(o, q, round(max(o["t0"], cam["t0"] + cam["mov"] - LLEGA_ANTES_S), 4) if llega else o["t0"])
            datos = {k: v for k, v in q.items() if k not in ("tipo", "dura", "cuando", "dice")}
            if cat["instrumentos"][q["tipo"]].get("lista"):   # una lista: cada casilla entra cuando la voz dice su palabra
                marcas = [cuando(o, it, None) for it in q.get("items") or []]
                if any(m is None for m in marcas):
                    raise Falla("toma %d: cada casilla de «%s» lleva su `dice` (la palabra de la voz que la marca)" % (o["n"], q["tipo"]))
                t_q = min([t_q] + marcas)
                datos["tiempos"] = [round(m - t_q, 4) for m in marcas]
            instrumentos.append({"tipo": q["tipo"], "n": o["n"], "t": t_q, "hasta": hasta_de(o, q.get("dura", "toma")), "datos": datos})
        if o.get("titular"):
            titulares.append(dict({k: v for k, v in o["titular"].items() if k not in ("dice", "dura")}, t=cuando(o, o["titular"], o["t0"])))
            if o["titular"].get("dura") == "toma":            # se va con su toma aunque la siguiente no traiga otro
                fines[titulares[-1]["t"]] = o["fin"]
        if o.get("cifra"):
            cifras.append(dict({k: v for k, v in o["cifra"].items() if k not in ("dice", "respaldo")}, t=cuando(o, o["cifra"], o["t0"]), hasta=round(min(dur, o["fin"] + 0.3), 4)))
    # autoarreglo: a la pieza que le falta un poco para terminar de entrar antes de irse, el motor la apura (hasta PRISA_MAX);
    # lo que ni así cabe lo dice TT2 (revisar_resuelto). Una lista no: sus casillas entran con sus palabras
    for clase, piezas in (("papeles", papeles), ("instrumentos", instrumentos)):
        for q in piezas:
            pide, tiene = float(cat[clase][q["tipo"]].get("quieto_s") or 0), q["hasta"] - q["t"] - 0.1
            if pide and not cat[clase][q["tipo"]].get("lista") and 0 < tiene < pide:
                q["prisa"] = round(min(PRISA_MAX, pide / tiene), 4)
    cierre = next((o for o in R if o.get("cierre")), None)
    cortes = sorted({o["t0"] for o in R if o.get("titular") or o.get("cifra") or o.get("cierre")} | {dur})
    for x in titulares:                                       # un titular dura hasta el siguiente titular, cifra o cierre
        x["hasta"] = min(next(c for c in cortes if c > x["t"]), fines.get(x["t"], dur))
    capa = {"titulares": titulares, "cifras": cifras, "palabras": palabras, "progreso": {"actos": [o["t0"] for o in R if o.get("acto")] or [0.0]},
            "seguir": None, "handle": tokens.get("handle", ""), "pie": "", "aviso": str(T.get("aviso") or ""),
            "aviso_ventanas": None if T.get("aviso") else [], "pie_ventanas": []}   # el aviso («Maqueta · no a escala») va todo el video
    capa["progreso"]["actos"][0] = 0.0
    if dur >= SEGUIR_DESDE_S:
        fin_t = cierre["t0"] if cierre else dur
        libres = [dur * (0.4 + 0.01 * k) for k in range(26)]
        libres = [t for t in libres if t + SEGUIR_S <= fin_t and not any(len(x["texto"]) > 14 and min(x["hasta"], t + SEGUIR_S) - max(x["t"], t) > 0 for x in titulares)]
        if libres:
            capa["seguir"] = {"t": round(min(libres, key=lambda t: abs(t - dur * 0.5)), 4), "dur": SEGUIR_S}
        else:
            # un video que explica lleva un titular casi en cada frase y no deja hueco: el «Sígueme» entra más corto y el
            # titular que ya tuvo su tiempo de lectura (0.5 s + 0.3 s por palabra, y 1 s de margen) le cede el sitio
            largos = [x for x in titulares if len(x["texto"]) > 14]
            def cabe(t):
                return t + SEGUIR_MIN_S <= fin_t and not any(t - 0.15 <= x["t"] < t + SEGUIR_MIN_S or (x["t"] < t < x["hasta"] and t - x["t"] < 1.5 + 0.3 * len(x["texto"].split()))
                                                             for x in largos)
            cand = [t for t in (dur * (0.4 + 0.005 * k) for k in range(51)) if cabe(t)]
            if cand:
                t = min(cand, key=lambda t: abs(t - dur * 0.5))
                for x in largos:
                    if x["t"] < t < x["hasta"]:
                        x["hasta"] = round(t - 0.15, 4)
                capa["seguir"] = {"t": round(t, 4), "dur": SEGUIR_MIN_S}
    if cierre:
        import video as VD   # las redes del cierre «Sígueme en», las mismas de todos los videos
        capa["cierre"] = {"t": cierre["t0"], "frase": cierre["dice"], "redes": [{"nombre": r["nombre"], "handle": r["handle"]} for r in VD.REDES]}
    # la maqueta de la capa: un mundo cualquiera, quieto y sin piezas (en modo placa no se dibuja); solo importa la capa
    g = {"version": 1, "estilo": "noche", "paleta": paleta, "fps": int(T.get("fps") or 30), "duracion_s": dur, "oficio": 2, "_capa_global": True,
         "mundo": {"set": "guatemala", "lugares": {}, "piezas": []}, "camara": [{"mira": [-90.4, 15.6], "dist_km": 760, "azimut": 0, "elevacion": 62, "t": 0.0}],
         "eventos": [], "marcas": [], "anotaciones": [], "capa": capa}
    objetos = {}
    for k in dict.fromkeys(o["objeto"] for o in R):
        ficha = cat["objetos"][k]
        sin = list((T["objeto"].get("sin") if k == oid else ((T.get("objetos") or {}).get(k) or {}).get("sin")) or [])
        for r in sin:
            if not any(x["id"] == r and x.get("opcional") for x in ficha.get("rasgos") or []):
                raise Falla("teatro.json: «%s» no es un rasgo opcional de «%s» (`sin`)" % (r, k))
        objetos[k] = {"poses": ficha["poses"], "anclas": ficha["anclas"], "radio": ficha["radio"], "rotacion": ficha.get("rotacion"), "opciones": {"sin": sin}}
        suyas = [t for t, a in (ficha.get("acciones") or {}).items() if a.get("por_escena")]
        if suyas:                                             # acciones que solo valen en su escena
            objetos[k]["por_escena"] = suyas
    motor = {"version": 1, "formato": formato, "paleta": paleta, "bucle": bool(T.get("bucle")), "mundos": mundos, "real": bool(real.get("real")),
             "objetos": objetos, **({"oculta": T["_oculta"]} if T.get("_oculta") else {}), **({"fuentes": fuentes_de(cat, objetos)} if fuentes_de(cat, objetos) else {}),
             "tomas": [dict(camara_de(o), desde=round(o["t0"], 4), n=o["n"], accion=accion_de(o), objeto=o["objeto"], corte=o["corte"], mundo=o["mundo"]) for o in R],
             "papeles": papeles, "instrumentos": instrumentos}
    usados = {"objetos": {k: cat["objetos"][k] for k in objetos}, "mundos": {w["id"]: cat["mundos"][w["id"]] for w in mundos},
              "papeles": {p["tipo"]: cat["papeles"][p["tipo"]] for p in papeles}, "instrumentos": {p["tipo"]: cat["instrumentos"][p["tipo"]] for p in instrumentos}}
    pal, clasica = tokens["noche"]["paletas"][paleta], tokens["paletas"][paleta]
    colores = {"tt-fondo": pal["fondo"], "tt-fondo2": pal["fondo_acto2"], "tt-luz": cat["luz"]["clave"]}
    colores.update({"tt-" + k: mezcla(clasica["bg"], pal["fondo"], p) for k, p in TONOS})
    for k in objetos:   # los materiales de cada objeto, en variables propias: --obj-<objeto>-<material>
        colores.update({"obj-%s-%s" % (k, m): v for m, v in cat["objetos"][k]["materiales"].items()})
    return g, motor, usados, colores


def fuentes_de(cat, objetos):
    """Las fuentes que piden los objetos de este teatro, como las lee document.fonts.load → [str]."""
    pide = sorted({x for k in objetos for x in cat["objetos"][k].get("fuentes") or []})
    ajenas = [x for x in pide if x not in FUENTES]
    if ajenas:
        raise Falla("la fuente «%s» no está en FUENTES (%s)" % (ajenas[0], ", ".join(FUENTES)))
    return ['%s %s 80px "%s"' % (FUENTES[x]["estilo"], FUENTES[x]["peso"], FUENTES[x]["familia"]) for x in pide]


def camara_de(o):
    """El movimiento de cámara de una toma, dentro de su frase: arranca tras `espera` y dura `mov` (o lo que quede)."""
    c = o.get("camara") or {}
    t0 = min(o["t1"], o["t0"] + max(0.0, float(c.get("espera") or 0.0)))
    return {"t0": round(t0, 4), "t1": o["t1"], "mov": round(max(0.001, min(o["t1"] - t0, float(c.get("mov") or o.get("_mov") or 1e9))), 4), "de": c.get("de"), "a": c.get("a")}


CAPAS_HTML = """<div id="tt" class="clip" data-start="0" data-duration="@D@" data-track-index="0">
        <div id="tt-fondo"></div>
        <svg id="tt-telones" width="@W@" height="@H@" viewBox="0 0 @W@ @H@" aria-hidden="true"><defs><filter id="tt-som" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="12" stdDeviation="14" style="flood-color: var(--sombra); flood-opacity: .75" /></filter></defs></svg>
        <div id="tt-halo"></div>
        <canvas id="gl" width="@W@" height="@H@"></canvas>
        <div id="tt-velo"></div>
        <svg id="tt-papel" width="@W@" height="@H@" viewBox="0 0 @W@ @H@" aria-hidden="true"><defs><filter id="tt-som-papel" x="-30%" y="-30%" width="160%" height="180%"><feDropShadow dx="0" dy="10" stdDeviation="12" style="flood-color: var(--sombra); flood-opacity: .7" /></filter></defs></svg>
      </div>"""
RE_PLACA = re.compile(r'<video id="placa"[^>]*></video>')
GUION_PLACA = '<script src="assets/placa.js"></script>'


def escribir_proyecto(trabajo, formato):
    """TRABAJO/hf/<formato>/: la capa de /video-3d tal como la escribe maqueta3d en modo placa, con el lienzo del
    teatrino en el sitio de la placa y su motor en el sitio de placa.js."""
    g, motor, usados, colores = resolver(trabajo, formato)
    proy = os.path.join(trabajo, "hf", formato.replace(":", "x"))
    os.makedirs(proy, exist_ok=True)
    R = M3.escribir_proyecto(g, formato, proy, placa_externa=True)
    Z, A = R["zona"], os.path.join(proy, "assets")
    indice = os.path.join(proy, "index.html")
    with open(indice, encoding="utf-8") as f:
        doc = f.read()
    if len(RE_PLACA.findall(doc)) != 1 or doc.count(GUION_PLACA) != 1 or doc.count("</style>") != 1:
        raise Falla("maqueta3d cambió la forma de su proyecto en modo placa: teatrino.py ya no sabe dónde poner su lienzo")
    capas = CAPAS_HTML.replace("@W@", str(Z["W"])).replace("@H@", str(Z["H"])).replace("@D@", str(R["dur"]))
    with open(os.path.join(MOTOR, "capas.css"), encoding="utf-8") as f:
        estilos = ":root { " + " ".join("--%s: %s;" % kv for kv in colores.items()) + " }\n" + f.read()
    for x in FUENTES.values():
        if any(x["familia"] in q for q in motor.get("fuentes") or []):
            shutil.copyfile(os.path.join(RAIZ, "design", "fonts", x["archivo"]), os.path.join(A, "fonts", x["archivo"]))
            estilos += "@font-face { font-family: '%s'; font-style: %s; font-weight: %s; src: url(assets/fonts/%s) format('woff2'); }\n" % (x["familia"], x["estilo"], x["peso"], x["archivo"])
    doc = RE_PLACA.sub(lambda _: capas, doc)
    doc = doc.replace(GUION_PLACA, '<script src="assets/teatro.js"></script>\n    <script type="module" src="assets/teatrino/motor.js"></script>')
    doc = doc.replace("</style>", estilos + "    </style>")
    with open(indice, "w", encoding="utf-8") as f:
        f.write(doc)
    # lo de la placa no se usa; entran three.js, el motor y SOLO los módulos que usa este teatro
    shutil.rmtree(os.path.join(A, "placa"), ignore_errors=True)
    if os.path.isfile(os.path.join(A, "placa.js")):
        os.remove(os.path.join(A, "placa.js"))
    dest = os.path.join(A, "teatrino")
    shutil.rmtree(dest, ignore_errors=True)
    os.makedirs(os.path.join(dest, "three"))
    for f in ("three.module.js", "three.core.js", "LICENSE"):
        shutil.copyfile(os.path.join(versiones.THREE_DIR, f), os.path.join(dest, "three", f))
    shutil.copyfile(os.path.join(MOTOR, "motor.js"), os.path.join(dest, "motor.js"))
    lineas, cuerpo = [], {"objetos": [], "mundos": [], "papeles": [], "instrumentos": []}

    def modulo(ficha, nombre):
        os.makedirs(os.path.join(dest, os.path.dirname(ficha["archivo"])), exist_ok=True)
        shutil.copyfile(os.path.join(MOTOR, ficha["archivo"]), os.path.join(dest, ficha["archivo"]))
        lineas.append('import %s from "./%s";' % (nombre, ficha["archivo"]))
        return nombre
    for clase in ("objetos", "mundos", "papeles", "instrumentos"):
        for i, (k, ficha) in enumerate(sorted(usados[clase].items())):
            cuerpo[clase].append('"%s": %s' % (k, modulo(ficha, "%s%d" % (clase[0], i))))
    with open(os.path.join(dest, "usados.js"), "w", encoding="utf-8") as f:
        f.write("// Lo que usa este teatro (lo escribe scripts/teatrino.py).\n" + "\n".join(lineas) + "\nexport default { objetos: { %s }, mundos: { %s }, papeles: { %s }, instrumentos: { %s } };\n"
                % (", ".join(cuerpo["objetos"]), ", ".join(cuerpo["mundos"]), ", ".join(cuerpo["papeles"]), ", ".join(cuerpo["instrumentos"])))
    with open(os.path.join(A, "teatro.js"), "w", encoding="utf-8") as f:
        f.write("window.TEATRO = " + json.dumps(motor, ensure_ascii=False, separators=(",", ":")) + ";\n")
    return {"proy": proy, "dur": R["dur"], "fps": R["fps"], "zona": Z, "motor": motor}


def formatos_de(a):
    f = a.formato or "9:16"
    if f == "todos":
        return list(FORMATOS)
    if f not in FORMATOS:
        raise Falla("--formato: %s" % " | ".join(FORMATOS + ("todos",)))
    return [f]


def cmd_proyecto(a):
    for f in formatos_de(a):
        P = escribir_proyecto(a.trabajo, f)
        print("proyecto %s: %s · %.2f s · %d tomas" % (f, rel(P["proy"]), P["dur"], len(P["motor"]["tomas"])))
    return 0


def cuadros(trabajo, formato, tiempos, hoja=False):
    """Cuadros sueltos de un TRABAJO en un formato → (código, mensaje, [rutas de los PNG en el orden de `tiempos`])."""
    P = escribir_proyecto(trabajo, formato)
    malos = [t for t in tiempos if not 0 <= t <= P["dur"]]
    if malos:
        return 2, "--t fuera del video (0–%.2f s): %s" % (P["dur"], malos), []
    snap = os.path.join(P["proy"], "_cuadros")
    shutil.rmtree(snap, ignore_errors=True)
    p, seg = M3.correr(versiones.HF + ["snapshot", "--at", ",".join("%g" % t for t in tiempos), "--no-end", "--keep", "--browser-gpu", "--timeout", "120000", "-o", snap],
                       P["proy"], os.path.join(P["proy"], "cuadro.log"))
    pngs = sorted((x for x in os.listdir(snap) if x.endswith(".png")), key=lambda x: float(re.sub(r"[^0-9.]", "", x.rsplit("s.", 1)[0]) or 0)) if os.path.isdir(snap) else []
    if p.returncode != 0 or len(pngs) != len(set(tiempos)):
        causa = next((l.strip() for l in ((p.stdout or "") + "\n" + (p.stderr or "")).splitlines() if "Snapshot failed" in l or "TT_ERROR" in l), "")
        return 1, "FALLA cuadro %s: HyperFrames devolvió %d y %d de %d cuadros (%s; ver %s)" % (
            formato, p.returncode, len(pngs), len(set(tiempos)), causa or "sin causa en la salida", rel(os.path.join(P["proy"], "cuadro.log"))), []
    salida = os.path.join(trabajo, "cuadros", formato.replace(":", "x"))
    shutil.rmtree(salida, ignore_errors=True)
    os.makedirs(salida)
    de_t = dict(zip(sorted(set(tiempos)), pngs))
    rutas = []
    for t in tiempos:
        rutas.append(os.path.join(salida, "t_%07.3f.png" % t))
        shutil.copyfile(os.path.join(snap, de_t[t]), rutas[-1])
    msg = "cuadros %s: %d en %.1f s → %s" % (formato, len(pngs), seg, rel(salida))
    if hoja:
        ruta = os.path.join(trabajo, "cuadros", "hoja_%s.png" % formato.replace(":", "x"))
        r = hoja_de([os.path.join(salida, "t_%07.3f.png" % t) for t in sorted(set(tiempos))], ruta)
        if r:
            return 1, "FALLA hoja %s: %s" % (formato, r), rutas
        msg += "\nhoja %s: %s" % (formato, rel(ruta))
    return 0, msg, rutas


def hoja_de(pngs, ruta, ancho=360):
    """Una hoja de contacto con esos PNG, en orden. → "" o el error de ffmpeg."""
    cols = min(6, len(pngs))
    lista = ruta + ".txt"
    with open(lista, "w", encoding="utf-8") as f:
        f.write("".join("file '%s'\nduration 1\n" % x for x in pngs))
    r = subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lista, "-vf",
                        "scale=%d:-1,tile=%dx%d:padding=6:color=white" % (ancho, cols, -(-len(pngs) // cols)), "-frames:v", "1", ruta], capture_output=True, text=True)
    os.remove(lista)
    return "" if r.returncode == 0 else r.stderr.strip()[-200:]


def cmd_cuadro(a):
    try:
        tiempos = [float(x) for x in str(a.t).split(",") if x.strip() != ""]
    except ValueError:
        print("--t: segundos separados por comas (0,2.5,6)")
        return 2
    for f in formatos_de(a):
        rc, msg, _ = cuadros(a.trabajo, f, tiempos, a.hoja)
        print(msg)
        if rc:
            return rc
    return 0


def cmd_teatro(a):
    """Los gates TT0–TT11 sobre TRABAJO/teatro.json; con --hoja y sin fallas, un cuadro por toma (cuando su cámara llega)."""
    import teatrino_gates as TG
    T = leer(os.path.join(a.trabajo, "teatro.json"))
    F, A = TG.revisar(T, a.trabajo)
    motor = g = None
    if not F:
        try:
            for f in FORMATOS:
                g, motor, _, _ = resolver(a.trabajo, f)
        except Falla as e:
            F.append("TT2 %s" % e)
    if not F:                                                 # lo que solo se sabe con los tiempos (la voz grabada o su estimado)
        F += TG.revisar_resuelto(g, motor, leer(CATALOGO, {}), SEGUIR_DESDE_S, SEGUIR_MIN_S)
    lineas = []
    if not F:
        import teatrino_flujo as FL
        if FL.es_trabajo(a.trabajo):   # un TRABAJO de verdad: el gancho y el cierre elegidos, el caption y la locución
            F2, lineas = FL.tras_gates(a.trabajo, T)
            F += F2
    for x in A:
        print("AVISO " + x)
    for x in F:
        print("FALLA " + x)
    if F:
        print("teatro: %d falla(s) · python3 scripts/teatrino.py reglas %s" % (len(F), " ".join(sorted({x.split()[0] for x in F if x.startswith("TT")}))))
        return 1
    dur = g["duracion_s"]
    print("teatro: 0 fallas · %d tomas · %s · %s%.1f s%s" % (len(motor["tomas"]), " → ".join(w["id"] for w in motor["mundos"]), "" if motor["real"] else "≈ ",
                                                           dur, " con la voz grabada" if motor["real"] else " (estimado: la voz grabada manda)"))
    for x in lineas:
        print(x)
    if a.hoja:
        tiempos = [0.0] + [round(min(o["t1"], o["t0"] + o["mov"]) + 0.3, 2) for o in motor["tomas"]]
        for f in FORMATOS:
            rc, msg, _ = cuadros(a.trabajo, f, [min(t, dur - 0.05) for t in tiempos], True)
            print(msg)
            if rc:
                return rc
    return 0


def cmd_render(a):
    for f in formatos_de(a):
        P = escribir_proyecto(a.trabajo, f)
        os.makedirs(os.path.join(a.trabajo, "salida"), exist_ok=True)
        final = os.path.abspath(os.path.join(a.trabajo, "salida", "teatrino_%s.mp4" % f.replace(":", "x")))
        if os.path.exists(final):
            os.remove(final)
        # un solo proceso de Chrome SIEMPRE: con varios, el video tiembla
        orden = versiones.HF + ["render", "--fps", str(P["fps"]), "--workers", "1", "--crf", str(M3.CRF_FINAL), "--quality", CA.CALIDAD, "--browser-gpu", "-o", final]
        p, seg = M3.correr(orden, P["proy"], os.path.join(P["proy"], "render.log"), limite=max(600, P["dur"] * 60))
        if p.returncode != 0 or not os.path.exists(final):
            print("FALLA render %s: HyperFrames devolvió %d (ver %s)" % (f, p.returncode, rel(os.path.join(P["proy"], "render.log"))))
            return 1
        print("render %s: %.1f s de video en %.0f s → %s" % (f, P["dur"], seg, rel(final)))
    return 0


def main():
    ap = argparse.ArgumentParser(description="El modo «teatrino» de /video-3d: telones 2D de papel y un objeto 3D.")
    sub = ap.add_subparsers(dest="cmd")
    for nombre, ayuda in (("proyecto", "escribe el proyecto de HyperFrames"), ("cuadro", "saca cuadros sueltos"), ("render", "graba el video (un solo proceso)")):
        p = sub.add_parser(nombre, help=ayuda)
        p.add_argument("trabajo", help="la carpeta del trabajo (con teatro.json)")
        p.add_argument("--formato", help="9:16 (por defecto) | 4:5 | todos")
        if nombre == "cuadro":
            p.add_argument("--t", required=True, help="segundos separados por comas")
            p.add_argument("--hoja", action="store_true", help="además, una hoja con todos los cuadros")
    p = sub.add_parser("teatro", help="los gates TT0–TT11 sobre teatro.json")
    p.add_argument("trabajo", help="la carpeta del trabajo (con teatro.json)")
    p.add_argument("--check", action="store_true", required=True, help="revisa (lo único que hace)")
    p.add_argument("--hoja", action="store_true", help="sin fallas, un cuadro por toma en 9:16 y 4:5")
    import reglas as RG   # la tabla de las reglas con código (scripts/reglas/teatrino.json): las guías no la repiten
    RG.argumentos(sub.add_parser("reglas", help="las reglas TT0–TT11: --para director|verificador, --gate, o sus ids"))
    import teatrino_flujo as FL   # la cadena alrededor del motor: preparar, digesto, ganchos, cierres, tiempos, montar, producir, entregar
    FL.argumentos(sub)
    for nombre in FL.REENVIO:
        sub.add_parser(nombre, help="→ scripts/video3d.py %s (la voz de toda la familia)" % nombre, add_help=False)
    if len(sys.argv) > 1 and sys.argv[1] in FL.REENVIO:
        return FL.reenviar(sys.argv[1:])
    a = ap.parse_args()
    if not a.cmd:
        ap.print_help()
        return 2
    if a.cmd == "reglas":
        return RG.cmd("teatrino", a)
    if a.cmd in FL.COMANDOS:
        return FL.COMANDOS[a.cmd](a)
    if not os.path.isdir(a.trabajo):
        print("no existe la carpeta %s" % a.trabajo)
        return 2
    a.trabajo = os.path.abspath(a.trabajo)   # HyperFrames corre dentro del proyecto: las rutas que recibe van absolutas
    try:
        return {"proyecto": cmd_proyecto, "cuadro": cmd_cuadro, "render": cmd_render, "teatro": cmd_teatro}[a.cmd](a)
    except Falla as e:
        print("FALLA %s" % e)
        return 1


if __name__ == "__main__":
    sys.exit(main())
