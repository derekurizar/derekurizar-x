#!/usr/bin/env python3
"""mesa_nucleo.py — lo que la mesa de archivo (scripts/mesa.py, video_hf.py) y /youtube-long (scripts/youtube.py,
youtube_hf.py) usan los dos, sin depender una de otro (m216). No tiene CLI.

Antes `mesa.py` importaba `youtube.py` dentro de sus funciones y `youtube.py` importaba `mesa.py` dentro de las suyas. Aquí
vive lo común, que solo necesita la stdlib y `video`:

  - los datos ilegibles de un gate: `DATOS_ILEGIBLES`, `avisar` y `aviso_datos` (un gate sin datos avisa, nunca se calla);
  - las personas: `es_persona`, `claves_personaje` y `retrato_de_personaje` (venían de historia.py: son puras);
  - lo que se saca de una serie (`Y`: {base, partes: [{trabajo}]}): `hechos_serie`, `fotos_serie`, `valores_de`,
    `elenco_serie` y `nombradas`;
  - los tramos de voz de una escena: `segmentos` (y sus constantes), `es_nombre`, `foto_id` y `claves_visuales`.

`youtube.py`, `historia.py` y `mesa.py` las reexportan con el mismo nombre: ningún llamador cambia (`YT.segmentos`,
`HI.es_persona`, `MS.aviso_datos`…). Este módulo NO importa `youtube`, `youtube_hf`, `mesa` ni `historia`
(scripts/pruebas/mesa_nucleo.py lo vigila).
"""
import glob
import json
import os
import re
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import video as VD   # noqa: E402


def leer(p):
    with open(p, encoding="utf-8") as fh:
        return json.load(fh)


# ---------- datos ilegibles: un gate sin sus datos avisa ----------
# Lo que de verdad pasa al leer los datos de un gate: el archivo no está (OSError), no es JSON (ValueError) o es JSON con otra
# forma (falta una clave, llega una lista donde iba un objeto). Se atrapa SOLO eso y siempre con `aviso_datos`: un gate sin
# datos no se calla. Un error de programación (NameError, ImportError…) no se atrapa: revienta a la vista.
DATOS_ILEGIBLES = (OSError, ValueError, LookupError, TypeError, AttributeError)


_AVISADOS = set()


def avisar(m):
    """Un AVISO por stderr, una sola vez por proceso (las medidas de una pieza se piden muchas veces)."""
    if m not in _AVISADOS:
        _AVISADOS.add(m)
        print("AVISO " + m, file=sys.stderr)
    return m


def aviso_datos(avisos, gate, que, ex):
    """Un gate se queda sin sus datos (DATOS_ILEGIBLES): se dice cuál y por qué, nunca se calla. El aviso queda en `avisos`
    (la lista de ctx["avisos"]: `revisar` la suma a los suyos y sale en `plano --check`) y además sale por stderr, una vez
    por proceso, para los comandos que arman el contexto sin correr el gate (digesto, proyecto). → el texto."""
    m = "%s sin datos: %s (%s: %s)" % (gate, que, type(ex).__name__, ex)
    if avisos is not None and m not in avisos:
        avisos.append(m)
    return avisar(m)


# ---------- personas: quién es persona, cómo se la nombra y cuál es su retrato (de historia.py; H21, H22) ----------
INSTITUCION = re.compile(r"\b(ministerio|comisi[oó]n|tribunal|congreso|corte|sala|fiscal[ií]a|gobierno|juzgado|polic[ií]a|"
                         r"contralor[ií]a|superintendencia|organismo|banco|universidad|empresa|partido|ej[eé]rcito|naciones)\b", re.I)


def es_persona(p):
    """Un personaje es una persona (lleva retrato y tarjeta) si el encuadre lo dice (tipo) o, sin tipo, si su nombre
    tiene al menos dos palabras con mayúscula, ninguna sigla y nada de institución."""
    if p.get("tipo"):
        return p["tipo"] == "persona"
    nom = (p.get("nombre") or "").strip()
    pal = nom.split()
    return len(pal) >= 2 and not INSTITUCION.search(nom) and not any(w.isupper() and len(w) > 1 for w in pal) \
        and sum(1 for w in pal if w[:1].isupper()) >= 2


def claves_personaje(p):
    # de una persona, un alias sin nombre propio («el presidente») no la identifica: «el presidente Bernardo Arévalo»
    # sacaba la tarjeta de Laugerud (terremoto P4). Las instituciones sí conservan los suyos («el Comité»)
    genero = (p.get("tipo") == "persona") if p.get("tipo") else es_persona(p)
    return [VD._plano(p["nombre"])] + [VD._plano(a) for a in p.get("alias") or [] if (a or "").strip()
                                       and not (genero and not any(c.isupper() for c in a))]


def retrato_de_personaje(p, fotos):
    """(archivo, foco, foto_id, evidencia) del retrato de un personaje: una cara de una foto marcada con su nombre
    (historia.py focos --persona) o una foto con su retrato_de (y su única cara); None si no hay."""
    claves = set(claves_personaje(p))
    for fid, rec in fotos.items():
        for f in rec.get("focos") or []:
            if f.get("persona") and VD._plano(f["persona"]) in claves:
                return rec.get("archivo"), f, fid, " ".join(filter(None, [f.get("evidencia"), rec.get("descripcion"), rec.get("retrato_evidencia")]))
    for fid, rec in fotos.items():
        # una foto de un proceso (audiencia, captura) nunca es el retrato de su ficha: insinúa culpa fuera de la escena
        # que cuenta ese proceso (H7c; Sandra Torres en una audiencia de 2020, caso Rosenberg, 2026-11-17)
        if rec.get("proceso"):
            continue
        if rec.get("retrato_de") and VD._plano(rec["retrato_de"]) in claves:
            fs = rec.get("focos") or []
            return rec.get("archivo"), (fs[0] if len(fs) == 1 else None), fid, \
                " ".join(filter(None, [rec.get("retrato_evidencia"), rec.get("descripcion")]))
    return None


# ---------- lo que se saca de una serie (Y: {base, partes: [{trabajo}]}) ----------
def hechos_serie(Y):
    """{id: hecho} de la cronología verificada de la serie (historia.json del TRABAJO base). Sin historia.json (un flujo sin
    cronología) no hay hechos; si está y no se puede leer, se avisa: los gates que cotejan con los hechos quedan sin ellos."""
    try:
        f = os.path.join(RAIZ, Y["base"], "historia.json")
    except TypeError:   # sin TRABAJO base
        return {}
    if not os.path.exists(f):
        return hechos_express(os.path.dirname(f))
    try:
        return {h["id"]: h for h in leer(f).get("hechos") or []}
    except DATOS_ILEGIBLES as ex:
        aviso_datos(None, "YT3/YT16", "no se pudieron leer los hechos verificados (%s); lo que una unión o una pieza diga solo pasa si la voz "
                                "lo dice" % os.path.relpath(f, RAIZ), ex)
        return {}


def hechos_express(trabajo):
    """/noticia-express-historia no tiene cronología (historia.json): sus hechos y cifras verificados están en los
    verificacion_*.json del TRABAJO, junto a evento.json. → {id: hecho | cifra} de lo publicable (confirmado | una_fuente);
    {} si el TRABAJO no es una noticia. Con ellos el digesto del realizador trae cada nota leída (un recorte posible) y MV4
    acepta en pantalla lo que la escena tiene verificado."""
    if not os.path.exists(os.path.join(trabajo, "evento.json")):
        return {}
    out = {}
    for ruta in sorted(glob.glob(os.path.join(trabajo, "verificacion*.json"))):
        if "_visual_" in os.path.basename(ruta):
            continue
        try:
            d = leer(ruta)
        except DATOS_ILEGIBLES as ex:
            aviso_datos(None, "MV4", "no se pudo leer %s (lo verificado de la noticia)" % os.path.relpath(ruta, RAIZ), ex)
            continue
        for clase in ("hechos", "cifras"):
            for h in d.get(clase) or []:
                if isinstance(h, dict) and h.get("id") and h.get("estado") in ("confirmado", "una_fuente"):
                    out.setdefault(h["id"], h)
    return out


def fotos_serie(Y):
    out = {}
    for p in Y["partes"]:
        for j in glob.glob(os.path.join(RAIZ, p["trabajo"], "fotos", "*.json")):
            try:
                r = leer(j)
            except (OSError, ValueError):
                continue
            if r.get("archivo"):
                out.setdefault(r.get("id") or os.path.basename(j)[:-5], dict(r, _trabajo=p["trabajo"]))
    return out


def valores_de(Y, sin_leer=None):
    """Las cifras verificadas de todas las partes de la serie: [(valor, factor de la unidad)] (VD.valores_respaldo). Una
    parte cuyos datos no se pueden leer no se calla: queda en `sin_leer` [(trabajo, error)] si se pasa la lista (mesa.revisar
    la vuelve aviso de su gate) o sale como AVISO; sin sus cifras, YT3, YT10 e YT16 no tienen contra qué cotejar un número."""
    vals = []
    for p in Y["partes"]:
        try:
            st = leer(os.path.join(RAIZ, p["trabajo"], "video.json"))
            v, _, _ = VD.valores_respaldo(st["hilo"])
            vals += v
        except DATOS_ILEGIBLES as ex:
            donde = (p.get("trabajo") if isinstance(p, dict) else None) or "una parte sin `trabajo`"
            if sin_leer is not None:
                sin_leer.append((donde, ex))
            else:
                aviso_datos(None, "YT3/YT10", "no se pudo leer el respaldo de las cifras de %s; los números que solo estén ahí no se cotejan" % donde, ex)
    return vals


def elenco_serie(Y):
    """Las personas de la serie (los `personajes` del encuadre de cada parte que son persona), una vez cada una, con su
    retrato y el foco de su cara: [{nombre, corto, cargo, claves, foto, foco}]."""
    fotos = fotos_serie(Y)
    out, vistos = [], set()
    for p_ in Y["partes"]:
        f = os.path.join(RAIZ, p_["trabajo"], "encuadre.json") if p_.get("trabajo") else None
        if not f or not os.path.exists(f):
            continue
        for p in leer(f).get("personajes") or []:
            if not isinstance(p, dict) or not (p.get("nombre") or "").strip() or not es_persona(p):
                continue
            k = VD._plano(p["nombre"])
            if k in vistos:
                continue
            vistos.add(k)
            r = retrato_de_personaje(p, fotos)
            alias = [a for a in p.get("alias") or [] if (a or "").strip() and a[:1].isupper()]
            pal = p["nombre"].split()
            corto = alias[0] if alias else (" ".join(pal[1:]) if len(pal) >= 3 else pal[-1])
            out.append({"nombre": p["nombre"], "corto": corto, "cargo": (p.get("cargo") or p.get("presentacion") or "").strip()[:60],
                        "claves": sorted(set(claves_personaje(p)), key=len, reverse=True),
                        "foto": r[0] if r else None, "foco": r[1] if r else None})
    # si se tiene la foto, se agrega (decisión del usuario, 2026-11-17, caso Rosenberg): una persona con retrato bajado
    # (`retrato_de`, sin `proceso`) que no está entre los personajes también entra al elenco, para que su ficha lleve su
    # cara y no solo el nombre (Luis Mendizábal y Mario David García salían sin foto)
    for fid, rec in sorted(fotos.items()):
        nom = (rec.get("retrato_de") or "").strip()
        if not nom or rec.get("proceso") or VD._plano(nom) in vistos:
            continue
        vistos.add(VD._plano(nom))
        pal = nom.split()
        fs = rec.get("focos") or []
        out.append({"nombre": nom, "corto": " ".join(pal[1:]) if len(pal) >= 3 else pal[-1], "cargo": "",
                    "claves": sorted({VD._plano(nom), VD._plano(pal[-1])} if len(pal) > 1 else {VD._plano(nom)}, key=len, reverse=True),
                    "foto": rec.get("archivo"), "foco": fs[0] if len(fs) == 1 else None})
    return out


def nombradas(S, elenco):
    """{índice de la persona: [segundos]}: cuándo la voz de la escena nombra a cada una (nombre o alias)."""
    pal = S.get("palabras") or []
    ws = [VD._plano(w["text"]) for w in pal]
    out, tomadas = {}, set()
    for i, p in enumerate(elenco):
        for c in p["claves"]:
            toks = c.split()
            for j in range(len(ws) - len(toks) + 1):
                if ws[j:j + len(toks)] == toks and not tomadas & set(range(j, j + len(toks))):
                    tomadas |= set(range(j, j + len(toks)))
                    out.setdefault(i, []).append(round(pal[j]["start"], 3))
    return {i: sorted(v) for i, v in out.items()}


# ---------- las oraciones de la voz y las claves de escena ----------
# Decisión del usuario (2026-11-13): dinamismo es que ENTRE en pantalla lo que la voz nombra (mesa de archivo en HyperFrames),
# nunca mover la cámara para aparentar ritmo. Aquí quedan los tramos de voz; el plano y sus gates viven en mesa.py y el
# render en video_hf.py y youtube_hf.py.
SEGMENTO_OBJETIVO_S = 5.0  # se parte una oración de más de esto (YT14: ningún hueco de más de 6 s sin un golpe)
SEGMENTO_MIN_S = 2.2        # un segmento de imagen más corto que esto se une al anterior (un corte cada 2 s marea)
CLAUSULA_MIN_S = 1.5       # una coma parte una oración larga si deja ≥ esto a cada lado
CLAUSULA = {"para", "pero", "porque", "que", "cuando", "donde", "mientras", "aunque", "sin", "desde", "hasta", "como",
            "y", "pues", "tras", "antes", "despues", "luego", "entonces"}
# m167: sin coma ni cláusula, la imagen no cambia tras una palabra que pide la siguiente («desde 1995 Bancafé le | pedía
# préstamos»): ni tras un artículo, un pronombre átono, una preposición o una contracción, ni dentro de un nombre o una cifra
TRAS_NO_PARTIR = {"el", "la", "los", "las", "lo", "un", "una", "unos", "unas", "le", "les", "se", "me", "te", "nos", "os",
                  "de", "del", "al", "a", "en", "con", "por", "para", "sin", "sobre", "entre", "su", "sus", "mi", "mis", "tu", "tus",
                  "este", "esta", "estos", "estas", "ese", "esa", "esos", "esas", "aquel", "aquella", "que", "y", "o", "e", "u", "ni",
                  "no", "muy", "mas", "cada", "otro", "otra", "otros", "otras", "todo", "toda", "todos", "todas", "cuyo", "cuya"}
# y se prefiere que el tramo nuevo empiece con una palabra con contenido (un sustantivo o un verbo), no con otra de estas
NO_ABRE = TRAS_NO_PARTIR - {"de", "del", "al", "a", "en", "con", "por", "para", "sin", "sobre", "entre", "que", "y", "ni", "no"}
RE_FIN_ORACION = re.compile(r"[.?!…:;»\"]$")
FOTO_ID = re.compile(r"(?:^|/)([a-z]{2,6}-f\d{2})\.(?:jpe?g|png|webp)$")




def es_nombre(w):
    t = w["text"].strip("«»“”\"(")
    return bool(t) and t[0].isupper()


def foto_id(ruta):
    m = FOTO_ID.search(ruta or "")
    return m.group(1) if m else None


def segmentos(S, cambio=None, minimo=SEGMENTO_MIN_S):
    """Los tramos de imagen de una escena: [{k, t, texto}]. Cada oración de la voz abre uno; una oración de más de
    `cambio` s se parte en la coma más cercana a su mitad (la imagen cambia con lo que se dice, nunca por reloj); un tramo
    de menos de `minimo` s se une al anterior."""
    cambio = cambio or SEGMENTO_OBJETIVO_S
    P = S.get("palabras") or []
    if not P:
        return [{"k": 0, "t": 0.0, "texto": ""}]
    cortes = [0] + [i for i in range(1, len(P)) if RE_FIN_ORACION.search(P[i - 1]["text"].strip())]
    dur = S.get("dur") or P[-1]["end"]

    def t_de(i):
        return 0.0 if i == 0 else max(0.0, P[i]["start"] - 0.12)

    def partir(i0, i1):   # [i0, i1) en palabras
        t0, t1 = t_de(i0), (t_de(i1) if i1 < len(P) else dur)
        if t1 - t0 <= cambio:
            return [i0]
        fin = t_de(i1) if i1 < len(P) else dur
        cabe = lambda j, m: t_de(j) - t0 >= m and fin - t_de(j) >= m   # noqa: E731
        def suelta(j):   # m167: P[j-1] no pide a P[j] (artículo, átono, preposición) y no parte un nombre ni una cifra
            return VD._plano(P[j - 1]["text"]) not in TRAS_NO_PARTIR and not (es_nombre(P[j - 1]) and es_nombre(P[j])) \
                and not (P[j - 1].get("num") and P[j].get("num"))
        comas = [j for j in range(i0 + 1, i1) if P[j - 1]["text"].strip().endswith(",") and cabe(j, CLAUSULA_MIN_S)]
        if not comas:   # sin coma útil: el inicio de una cláusula («para tapar…», «pero no…», «desde 1995…»)
            comas = [j for j in range(i0 + 1, i1) if VD._plano(P[j]["text"]) in CLAUSULA and cabe(j, minimo) and suelta(j)]
        if not comas:   # último recurso: la palabra más cercana a la mitad (un tramo nunca pasa del objetivo), pero
            # nunca tras un artículo o un átono, y mejor antes de un sustantivo o un verbo (m167)
            todas = [j for j in range(i0 + 1, i1) if cabe(j, CLAUSULA_MIN_S)]
            sueltas = [j for j in todas if suelta(j)]
            comas = [j for j in sueltas if VD._plano(P[j]["text"]) not in NO_ABRE] or sueltas or todas
        if not comas:
            return [i0]
        mid = (t0 + t1) / 2
        j = min(comas, key=lambda x: abs(t_de(x) - mid))
        return partir(i0, j) + partir(j, i1)

    oraciones_ = []   # una oración muy corta («Era Refco:») va con la siguiente; luego se parten las largas
    for i in cortes:
        if not oraciones_ or t_de(i) - t_de(oraciones_[-1]) >= minimo:
            oraciones_.append(i)
    if len(oraciones_) > 1 and (dur - t_de(oraciones_[-1])) < CLAUSULA_MIN_S:
        oraciones_.pop()
    inicios = []
    for a_, b_ in zip(oraciones_, oraciones_[1:] + [len(P)]):
        inicios += partir(a_, b_)
    out = [{"k": k, "t": round(t_de(i), 3), "i": i} for k, i in enumerate(inicios)]
    # la cola sin voz (una animación o una tarjeta que sigue tras la última palabra) también cambia
    fin_voz = S.get("fin_voz") or P[-1]["end"]
    if dur - out[-1]["t"] > cambio and dur - fin_voz >= CLAUSULA_MIN_S and fin_voz + 0.2 - out[-1]["t"] >= CLAUSULA_MIN_S:
        out.append({"k": len(out), "t": round(fin_voz + 0.2, 3), "i": len(P)})
    for j, s in enumerate(out):
        i1 = out[j + 1]["i"] if j + 1 < len(out) else len(P)
        s["texto"] = " ".join(w["text"] for w in P[s.pop("i"):i1])
        s["hasta"] = round(out[j + 1]["t"], 3) if j + 1 < len(out) else round(dur, 3)
    return out


def claves_visuales(escenas):
    """A cada escena, la clave estable con que imagenes.json la nombra: Pk.eN, o puente-1, puente-2, promesa."""
    vistos = {}
    for S in escenas:
        o = S.get("origen") or "E%d" % S["n"]
        if o.startswith("P") and "." in o:
            S["clave"] = o
        else:
            vistos[o] = vistos.get(o, 0) + 1
            S["clave"] = o if o == "promesa" else "%s-%d" % (o, vistos[o])
    return escenas
