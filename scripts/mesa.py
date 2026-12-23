#!/usr/bin/env python3
"""mesa.py — el núcleo de la «mesa de archivo»: lo que comparten el 16:9 de /youtube-long (scripts/youtube_hf.py) y el
vertical de los demás videos (scripts/video_hf.py). No tiene CLI.

Dinamismo es que ENTRE en pantalla lo que la voz nombra (usuario, 2026-11-13): cada pieza cae sobre una mesa cuando la voz
la dice y, una vez puesta, se queda quieta. La cámara no se mueve. Aquí viven el plano (golpes con `dice` → segundos y
mesas), los gates sobre los datos (nunca sobre píxeles), la clase Mesa (clips y línea de tiempo de una composición de
HyperFrames) y los recursos comunes (mapas, páginas de documento, colores, enlaces).

La MAQUETA 3D es la única excepción a la cámara quieta: una mesa puede llevar `maqueta` (un render 3D de la situación,
scripts/maqueta3d.py en modo pieza) que entra como un tablero; aquí viven sus tiempos (`maqueta_tiempos`), su maqueta.json
(`maqueta_json`), sus gates YT20–YT24 (`revisar_maqueta`, `revisar_maquetas`) y su render con caché (`grabar_maquetas`).

Cada formato pone lo suyo: tamaños, colocación, dibujo de cada pieza y comandos. Las reglas que cambian por formato
llegan en ctx["reglas"] ({nombre de constante: valor}); lo que el 16:9 saca de la serie (elenco, respaldo, hechos) puede
llegar ya resuelto en ctx["elenco"], ctx["respaldo"], ctx["hechos"] y ctx["hechos_de"].
"""
import glob
import hashlib
import json
import math
import os
import re
import shutil
import signal
import subprocess
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import video as VD   # noqa: E402
import mesa_nucleo as NU   # noqa: E402  (lo común con /youtube-long: sin importar youtube.py, m216)
from mesa_nucleo import DATOS_ILEGIBLES, _AVISADOS, avisar, aviso_datos, segmentos   # noqa: E402,F401  (se reexportan: MS.aviso_datos, MS.segmentos…)
from versiones import HF, HF_VERSION, GSAP_JS   # noqa: E402,F401  (las versiones fijadas viven en scripts/versiones.py, y solo ahí)

FPS = 30
# `DATOS_ILEGIBLES`, `avisar` y `aviso_datos` (un gate sin datos avisa, nunca se calla) viven en scripts/mesa_nucleo.py
CARPETAS_NOTAS = tuple(os.path.join(RAIZ, "sesiones", "_descargas", d) for d in ("historia", "congreso"))   # `historia.py leer` y `congreso.py leer`
RENDER_LIMITE_BASE_S = 600   # lo fijo de un render de HyperFrames: bajar el paquete la primera vez, arrancar Chrome, codificar
RENDER_LIMITE_POR_S = 20     # y por segundo de video: con un proceso va a ≈ 1.6× la duración (medido); a 20× está colgado
LEAD = 0.30            # la pieza empieza a caer 0.3 s antes de su palabra y aterriza en ella
ENTRA = 0.5
VISIBLES = 3           # YT18: con 3 piezas nuevas encima, la de abajo se atenúa
MESA_S = (4.0, 45.0)   # YT18: lo que dura una mesa
MESA_PIEZAS = 12       # YT18
HUECO_MAX_S = 6.0      # YT14: ningún tramo de voz de más de esto sin un golpe
HUECO_TABLERO_S = None  # el hueco que se tolera dentro de un tablero (None = el mismo); el vertical pone el suyo
TABLERO_SOLO = False    # el vertical: un tablero va solo en su mesa y sus oraciones no piden pieza
ENTRE_GOLPES_S = 0.3   # YT18: dos piezas no entran a menos de esto
PIEZA_NUEVA_MIN = 0.5  # YT17: fracción de oraciones con pieza nueva
ARCHIVO_MIN = 0.35     # YT17: fracción de piezas que son archivo real (aviso bajo 0.5)
TIPOS_MIN = 4          # YT17: tipos distintos por capítulo
TEXTO_SEGUIDOS = 2     # YT17: rótulos de solo texto seguidos
FOTO_USOS_MAX = 2      # YT15
FOTO_SEPARACION_S = 180
IMAGEN_USOS_AVISO = 2  # YT15/MV3 (m391): la misma imagen (por archivo: foto, portada o retrato de una ficha) más veces que esto → aviso
TIPOS = ("foto", "recorte", "documento", "persona", "institucion", "lugar", "fecha", "cifra", "termino", "cita", "lista")
# 2026-11-18 · la mesa con oficio (propuesta «Mesa dinámica», aprobada por el usuario): cada tipo de pieza suena distinto
# (antes todas sonaban a «papel») y dos piezas iguales seguidas no entran igual (ENTRADAS; el motor alterna). Los
# sonidos son del catálogo fijo design/sfx/ (scripts/sfx.py).
SONIDO = {"foto": "obturador", "recorte": "papel", "persona": "roce", "institucion": "papel", "termino": "papel", "lugar": "alfiler",
          "fecha": "teclas", "cifra": "impacto", "cita": "papel", "documento": "papel", "lista": "teclas", "regla": "tic", "modulo": "papel",
          "etapas": "papel", "cambio": "papel", "trayectoria": "roce"}
ENTRADAS = ("cae", "desliza", "reparte", "asienta")
PIEZAS_OFICIO = ("regla", "modulo", "etapas", "cambio", "trayectoria")   # la mesa con oficio: regla de años, módulo del constructor y
                                                                       # las piezas para explicar (3b); van en los dos formatos (TIPOS de cada uno)
MARCAS_MESA = ("hilo", "luz")   # golpes que no ocupan lugar en la mesa: obran sobre piezas ya puestas (un hilo entre dos, la luz sobre una)
ARCHIVO = ("foto", "recorte", "documento", "lugar")   # archivo real (más la persona con retrato y los tableros)
SOLO_TEXTO = ("termino", "lista")
TABLERO = ("explica", "tarjeta")
TABLERO_PIEZAS = ()     # m320: los tableros que una mesa puede contar con piezas (`"tablero": false` en el plano); el vertical: la tarjeta
PROPIAS = ("capitulo", "cierre")
EVENTOS_TABLERO = ("paso", "foco", "cifra", "nodo", "entra", "golpe_arriba", "acto", "nota", "lienzo")
INSTITUCION = re.compile(r"\b(banco|junta|superintendencia|ministerio|fondo|tribunal|juzgado|corte|sala|congreso|fiscalia|comision|grupo|bolsa|sociedad|empresa)\b")
JUDICIAL = re.compile(r"\b(audiencia|capturad|detenid|procesad|ligad[oa]s? a proceso|esposad|primera declaraci[oó]n|sindicad|acusad|imputad)", re.I)
EN_PALABRAS = dict({w: str(i) for i, w in enumerate("cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete "
                                                     "dieciocho diecinueve veinte".split())},
                   un="1", una="1", treinta="30", cuarenta="40", cincuenta="50", sesenta="60", setenta="70", ochenta="80", noventa="90", cien="100", mil="1000",
                   primer="1", primero="1", primera="1", segundo="2", segunda="2", tercer="3", tercero="3", tercera="3", cuarto="4", cuarta="4", quinto="5",
                   quinta="5", sexto="6", septimo="7", octavo="8", noveno="9", decimo="10", doble="2", triple="3", mitad="2")
# La MAQUETA 3D (usuario, 2026-11-14): cuando el lugar es la información (una ruta, una falla, una cuenca, dónde queda algo),
# una mesa puede llevar un render 3D de la situación. Entra como un tablero (un clip aparte que la mesa aloja), pero lo
# decide el realizador DESPUÉS de la voz: `maqueta` a nivel de mesa en plano.json, con `dice` en cámara, eventos y marcas.
# Dentro de la maqueta la cámara SÍ se mueve (la única excepción a la cámara quieta). Motor: scripts/maqueta3d.py en modo
# pieza (contrato: referencias/diseno/maqueta3d.md). Gates YT20–YT24 (MV15–MV19 en vertical).
MAQUETA_LIENZO = (1120, 1080)          # el lienzo del clip: el del tablero del 16:9 (el vertical pone 950×1040)
MAQUETA_CARPETA = "clips_maqueta_16x9"  # TRABAJO/<carpeta>/<mesa>.mp4 (el vertical: clips_maqueta)
MAQUETA_MIN_S = 5.0                    # YT23: una maqueta de menos no se entiende (la cámara apenas llega)
MAQUETAS_MAX = 4                       # YT23: maquetas por video (el vertical: 2)
MAQUETAS_CAP_MAX = 2                   # YT23: y por capítulo (None = sin tope por capítulo)
MAQUETA_GOLPES = 3                     # YT23: piezas de la mesa encima (o al lado) de una maqueta
MAQUETA_MOTORES = ("three",)           # los motores con render si scripts/maqueta3d.py no declara los suyos (MOTORES): ver motores_maqueta()
MAQUETA_FPS = (10, 60)                 # los fps que acepta el motor (M3D1): una maqueta de prueba a 6 fps renderiza su maqueta a 10
MAQUETA_AVISO = ""   # «Maqueta · no a escala» ya no va por costumbre (usuario, 2026-11-14): solo si el bloque trae `aviso`
MAQUETA_SOLO_PLANO = ("dice", "vez", "al", "escena", "hasta_dice", "dura", "adelanto")   # lo que no pasa al maqueta.json
LUGARES = {   # (lon, lat) de los lugares que suelen salir; otro lugar lleva lon y lat en el golpe
    "guatemala": (-90.52, 14.63), "ciudad de guatemala": (-90.52, 14.63), "barbados": (-59.62, 13.10), "bridgetown": (-59.62, 13.10),
    "nueva york": (-74.00, 40.71), "panama": (-79.52, 8.98), "ciudad de panama": (-79.52, 8.98), "gran caiman": (-81.38, 19.29),
    "islas caiman": (-81.38, 19.29), "miami": (-80.19, 25.76), "washington": (-77.04, 38.90), "mexico": (-99.13, 19.43),
    "el salvador": (-89.19, 13.69), "san salvador": (-89.19, 13.69), "honduras": (-87.20, 14.07), "tegucigalpa": (-87.20, 14.07),
    "costa rica": (-84.09, 9.93), "nicaragua": (-86.25, 12.13), "belice": (-88.77, 17.25), "bahamas": (-77.35, 25.05),
    "madrid": (-3.70, 40.42), "espana": (-3.70, 40.42), "houston": (-95.37, 29.76), "los angeles": (-118.24, 34.05),
    "colombia": (-74.07, 4.71), "bogota": (-74.07, 4.71), "suiza": (8.54, 47.37), "londres": (-0.13, 51.51)}


def leer(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def escribir(p, obj):
    """Escritura atómica: varios realizadores corren `plano --check` a la vez sobre el mismo plano.json."""
    os.makedirs(os.path.dirname(p), exist_ok=True)
    tmp = "%s.%d.tmp" % (p, os.getpid())
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)
        f.write("\n")
    os.replace(tmp, p)


def rel(p):
    return os.path.relpath(p, RAIZ)


def falla(m):
    print("ERROR: " + m, file=sys.stderr)
    return 1


def numeros_respaldo(vals):
    """Los valores con respaldo como números sueltos, para cotejar lo que una pieza pone en pantalla: de cada (valor, factor
    de la unidad) —lo que da VD.valores_respaldo— el valor y el valor por su factor, y cada uno también como lo redondea una
    tarjeta (entero y a un decimal). Un número suelto pasa tal cual."""
    nums = []
    for v in vals or []:
        if isinstance(v, (tuple, list)) and len(v) == 2 and all(isinstance(x, (int, float)) and not isinstance(x, bool) for x in v):
            nums += [v[0], v[0] * v[1]]
        elif isinstance(v, (int, float)) and not isinstance(v, bool):
            nums.append(v)
    return nums + [round(v) for v in nums] + [round(v, 1) for v in nums]


def esc(s):
    return (s or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def cuadro(t):
    return round(round(t * FPS) / FPS, 4)


def regla(ctx, nombre):
    """Una constante de los gates, o la que el formato pone en ctx["reglas"] (el vertical tiene las suyas)."""
    return (ctx.get("reglas") or {}).get(nombre, globals()[nombre])


def cap_de(ctx, i):
    return next(c["numero"] for c in ctx["caps"] if i in c["idx"])


def fichas(trabajo):
    out = {}
    for f in glob.glob(os.path.join(trabajo, "fotos", "*.json")):
        try:
            d = leer(f)
            out[d.get("id") or os.path.basename(f)[:-5]] = d
        except (OSError, ValueError):
            pass
    return out


def toks_de(S):
    """Las palabras de la voz en fichas normalizadas: [(ficha, índice de palabra)] («US$256» son dos fichas de una palabra)."""
    out = []
    for i, w in enumerate(S.get("palabras") or []):
        for t in VD._plano(w["text"]).split():
            out.append((t, i))
    return out


def buscar(S, dice, desde=0):
    """Dónde dice la voz de la escena la frase `dice`, desde la ficha `desde` → (ficha inicial, palabra inicial, palabra final) o None."""
    T = toks_de(S)
    ws = [t for t, _ in T]
    literal = VD._plano(dice).split()
    en_palabras = VD._plano(VD.dicho(dice)).split()   # «1995» → como lo dice la voz (la misma conversión que /video-3d)
    for q in ([literal] if en_palabras == literal else [literal, en_palabras]):
        if not q:
            continue
        for j in range(desde, len(ws) - len(q) + 1):
            if ws[j:j + len(q)] == q:
                return j, T[j][1], T[j + len(q) - 1][1]
    return None


def resolver(ctx, P):
    """Pone a cada golpe su segundo global (`_t`), el fin de su frase (`_fin`) y su escena (`_i`); arma las mesas del video en
    orden (las del plano, más los rótulos de capítulo, el cierre y lo que falte). → (mesas, fallas)."""
    es, offs, fallas = ctx["es"], ctx["offs"], []
    PROPIAS, TABLERO = regla(ctx, "PROPIAS"), regla(ctx, "TABLERO")
    cubiertas, mesas = {}, []
    for k, M in enumerate((P or {}).get("mesas") or []):
        claves = [c for c in M.get("escenas") or [] if isinstance(c, str)]
        idx = [ctx["por_clave"].get(c) for c in claves]
        nom = "mesa %d (%s)" % (k + 1, ", ".join(claves)[:60])
        if not idx or any(i is None for i in idx):
            fallas.append("YT16 %s: escena que no existe en el montaje: %s" % (nom, [c for c, i in zip(claves, idx) if i is None]))
            continue
        if idx != list(range(idx[0], idx[0] + len(idx))):
            fallas.append("YT18 %s: sus escenas van seguidas y en orden" % nom)
            continue
        if any(i in cubiertas for i in idx):
            fallas.append("YT18 %s: una escena no va en dos mesas" % nom)
            continue
        tipos = {es[i]["tipo"] for i in idx}
        # m320: una escena tablero que el formato sabe contar con piezas (TABLERO_PIEZAS: en vertical, la `tarjeta`) deja su
        # animación si el plano lo pide (`"tablero": false`): su mesa es de piezas (una `barra` con los valores de la tarjeta)
        if M.get("tablero") is False and tipos & set(TABLERO):
            if tipos & set(TABLERO) <= set(regla(ctx, "TABLERO_PIEZAS") or ()):
                tipos = tipos - set(TABLERO)
            else:
                fallas.append("YT18 %s: `\"tablero\": false` solo vale en una escena %s; la de esta mesa (%s) se graba con su animación"
                              % (nom, " o ".join(regla(ctx, "TABLERO_PIEZAS") or ()) or "(ninguna en este formato)", "/".join(sorted(tipos & set(TABLERO)))))
                continue
        if tipos & set(PROPIAS) or any(es[i].get("_propia") for i in idx):
            fallas.append("YT18 %s: los rótulos de capítulo, el temario de la serie y el cierre los arma el script: quítalos del plano" % nom)
            continue
        if tipos & set(TABLERO) and len(idx) > 1:
            fallas.append("YT18 %s: una escena %s (tablero) va sola en su mesa" % (nom, "/".join(sorted(tipos & set(TABLERO)))))
            continue
        maq = None
        if M.get("maqueta") is not None:
            if tipos & set(TABLERO):
                fallas.append("YT20 %s: la escena %s ya trae su animación (es un tablero): la maqueta va en una mesa de escenas sin tablero"
                              % (nom, "/".join(sorted(tipos & set(TABLERO)))))
            else:
                maq, fm = maqueta_tiempos(ctx, M["maqueta"], claves, nom)
                fallas += fm
        cursor, golpes = {}, []
        for j, g in enumerate(M.get("golpes") or []):
            if not isinstance(g, dict):
                continue
            g = dict(g)
            cl = g.get("escena") or claves[0]
            if cl not in claves:
                fallas.append("YT16 %s golpe %d: su escena «%s» no es de esta mesa" % (nom, j + 1, cl))
                continue
            i = ctx["por_clave"][cl]
            S = es[i]
            dice = (g.get("dice") or "").strip()
            g["_j"] = j   # su lugar en la mesa del plano (un hilo o una luz apuntan a una pieza por su número)
            if not dice:
                if i == 0 and all(x.get("_ya") for x in golpes) and len(golpes) < 3:   # el primer cuadro del video no espera a la voz
                    g.update(_t=0.0, _fin=0.6, _i=i, _ya=True)
                    golpes.append(g)
                    continue
                fallas.append("YT14 %s golpe %d (%s): falta `dice` (las palabras de la voz que lo hacen entrar)" % (nom, j + 1, g.get("tipo")))
                continue
            r = buscar(S, dice, cursor.get(i, 0))
            if not r:
                antes = buscar(S, dice, 0)
                fallas.append("YT14 %s golpe %d: la voz de %s no dice «%s»%s" % (nom, j + 1, cl, dice, " después del golpe anterior (van en orden)" if antes else ""))
                continue
            cursor[i] = r[0]
            pal = S["palabras"]
            g.update(_t=round(offs[i] + pal[r[1]]["start"], 3), _fin=round(offs[i] + pal[r[2]]["end"], 3), _i=i)
            golpes.append(g)
        golpes.sort(key=lambda x: x["_t"])
        for i in idx:
            cubiertas[i] = True
        mesas.append(dict({"idx": idx, "golpes": golpes, "clase": "tablero" if tipos & set(TABLERO) else "maqueta" if maq else "mesa", "titulo": M.get("titulo") or ""},
                          **({"maqueta": maq} if maq else {}),
                          # lo que el plano dice del rótulo de acto de la mesa (m311/m321: el vertical lo lee en video_hf.resolver_v)
                          **{c: M[c] for c in ("rotulo", "acto_dice", "superficie") if c in M},
                          **({"sin_tablero": True} if M.get("tablero") is False and not tipos & set(TABLERO) and {es[i]["tipo"] for i in idx} & set(TABLERO) else {})))
    for i, S in enumerate(es):
        if i in cubiertas:
            continue
        if S["tipo"] in PROPIAS or S.get("_propia"):   # `_propia`: el temario de una serie (video_hf.contexto_v, SE21)
            mesas.append({"idx": [i], "golpes": [], "clase": S.get("_propia") or S["tipo"]})
        elif S["tipo"] in TABLERO:
            mesas.append({"idx": [i], "golpes": [], "clase": "tablero"})
        else:
            fallas.append("YT14 E%d (%s, %s): ninguna mesa del plano la cubre" % (S["n"], S["clave"], S["tipo"]))
            mesas.append({"idx": [i], "golpes": [], "clase": "mesa", "vacia": True})
    mesas.sort(key=lambda m: m["idx"][0])
    for k, M in enumerate(mesas):
        o = offs[M["idx"][0]]
        g1 = M["golpes"][0]["_t"] if M["golpes"] else o
        # la mesa anterior se queda hasta que la primera pieza de esta va a caer (sin mesa vacía entre las dos)
        M["ini"] = cuadro(o if (k == 0 or M["clase"] != "mesa" or mesas[k - 1]["clase"] in PROPIAS) else max(o, g1 - LEAD - 0.15))
        M["cap"] = cap_de(ctx, M["idx"][0])
    n = 0
    for k, M in enumerate(mesas):
        M["fin"] = mesas[k + 1]["ini"] if k + 1 < len(mesas) else ctx["total"]
        if M["clase"] == "anuncio":   # la pausa de anuncio (scripts/anuncio.py) no corre la numeración: los clips de maqueta y de
            M["id"] = "man"           # tablero ya grabados se llaman como su mesa, y el anuncio entra sobre un video ya producido
            continue
        n += 1
        M["id"] = "m%d" % n
    return mesas, fallas


def eventos_de(ctx, M):
    """Los segundos en que ENTRA algo en una mesa: [(t, 'pieza'|'marca'|'tablero', tipo)]."""
    ev = []
    for g in M["golpes"]:
        ev.append((g["_t"], "pieza", g.get("tipo")))
        for sub in subgolpes(ctx, g):
            ev.append((sub, "marca", g.get("tipo")))
    if M["clase"] == "tablero":
        i = M["idx"][0]
        for x in ctx["es"][i].get("eventos") or []:
            if x.get("tipo") in regla(ctx, "EVENTOS_TABLERO"):
                ev.append((round(ctx["offs"][i] + x["t"], 3), "tablero", x["tipo"]))
    if M["clase"] == "maqueta":   # lo que pasa en la maqueta cuenta como entrada: la cámara que llega a un lugar, un evento, una marca
        ev += [(t, "maqueta", que) for t, que, _ in entradas_maqueta(ctx, M)]
    return sorted(ev)


def subgolpes(ctx, g):
    """Los segundos de lo que una pieza hace después de entrar (un subrayado, cada elemento de una lista, el lazo)."""
    S = ctx["es"][g["_i"]]
    o, out = ctx["offs"][g["_i"]], []

    def t_de(frase):
        r = buscar(S, frase or "", 0)
        return round(o + S["palabras"][r[1]]["start"], 3) if r else None
    if g.get("tipo") in ("documento", "cita"):
        a_, b_ = lectura(ctx, g)
        t = a_
        while a_ is not None and t < b_:
            if t > g["_t"] + 0.2:
                out.append(round(t, 3))
            t += 2.6
    if g.get("resalta_dice") and g.get("tipo") == "recorte":
        t = t_de(g["resalta_dice"])
        if t is not None and t > g["_t"] + 0.2:
            out.append(t)
    for it in (g.get("items") or [])[1:]:
        t = t_de(it.get("dice")) if isinstance(it, dict) else None
        if t is not None:
            out.append(t)
    if isinstance(g.get("lazo"), dict):
        t = t_de(g["lazo"].get("dice"))
        if t is not None:
            out.append(t)
    # la mesa con oficio: lo que una pieza hace después de entrar (la ficha que se voltea, el sello, la lupa, cada marca de la
    # regla, los tiempos de un módulo) también es algo que entra con la voz
    extra = [g.get("voltea_dice"), g.get("sello_dice"), (g.get("lupa") or {}).get("dice") if isinstance(g.get("lupa"), dict) else None]
    extra += [q.get("dice") for q in g.get("marcas") or [] if isinstance(q, dict)]
    extra += [g.get("hoy_dice"), g.get("cambio_dice"), (g.get("equivale") or {}).get("dice") if isinstance(g.get("equivale"), dict) else None,
              (g.get("tacha") or {}).get("dice") if isinstance(g.get("tacha"), dict) else None]
    extra += [c.get("dice") for c in g.get("cargos") or [] if isinstance(c, dict)]
    extra += [v for c, v in (g.get("datos") or {}).items() if c.endswith("_dice") and isinstance(v, str)] if isinstance(g.get("datos"), dict) else []
    for frase in extra:
        t = t_de(frase) if frase else None
        if t is not None and t > g["_t"] + 0.2:
            out.append(t)
    for grupo in ("nodos", "aristas", "acusadores", "pasos", "barras"):   # las piezas compuestas del vertical: cada parte entra con su `dice`
        for it in g.get(grupo) or []:
            for c in ("clave_dice", "dice"):
                t = t_de(it.get(c)) if isinstance(it, dict) and it.get(c) else None
                if t is not None and t > g["_t"] + 0.2:
                    out.append(t)
    return out


def lectura(ctx, g):
    """De cuándo a cuándo la voz LEE un documento (`lee` … `lee_hasta`) o una cita (su texto): (t0, t1) o (None, None)."""
    S = ctx["es"][g["_i"]]
    o = ctx["offs"][g["_i"]]
    if g.get("tipo") == "documento":
        ini, fin = g.get("lee"), g.get("lee_hasta") or g.get("lee")
    else:
        pal = (g.get("texto") or "").split()
        ini, fin = " ".join(pal[:3]), " ".join(pal[-3:])
    a = buscar(S, ini or "", 0)
    if not a:
        return None, None
    b = buscar(S, fin or "", a[0]) or a
    return round(o + S["palabras"][a[1]]["start"], 3), round(o + S["palabras"][b[2]]["end"], 3)


def numeros(txt):
    return {re.sub(r"[.,]", "", x) for x in re.findall(r"\d[\d.,]*\d|\d", txt or "")}


def textos_de(g):
    """Todo el texto que una pieza pone en pantalla (para YT13 y para el respaldo de sus números)."""
    partes = [g.get(c) for c in ("valor", "rotulo", "grande", "chico", "arriba", "texto", "definicion", "pie", "nombre", "kicker", "rol", "titulo",
                                 "subtitulo", "extracto", "titular", "persona", "cargo", "autor")]
    partes += [it.get("texto") for it in g.get("items") or [] if isinstance(it, dict)]
    partes += [p.get("nombre") for p in g.get("puntos") or [] if isinstance(p, dict)]
    partes += [n.get(c) for grupo in ("nodos", "acusadores", "pasos") for n in g.get(grupo) or [] if isinstance(n, dict) for c in ("nombre", "cargo", "texto", "anio")]
    partes += ["%s %s" % (b.get("etiqueta") or "", b.get("texto") or b.get("valor") or "") for b in g.get("barras") or [] if isinstance(b, dict)]
    # la mesa con oficio (2026-11-18): el sello, la regla de años y los datos de un módulo también ponen texto en pantalla
    partes += [g.get("sello")] + ["%s %s" % (q.get("anio") or "", q.get("texto") or "") for q in g.get("marcas") or [] if isinstance(q, dict)]
    if g.get("tipo") == "regla":
        partes += [g.get("desde"), g.get("hasta")]
    # 3b: la equivalencia, la idea tachada y la que es, la sigla abierta, las etapas, el cambio y los cargos
    eq, tc = g.get("equivale") if isinstance(g.get("equivale"), dict) else {}, g.get("tacha") if isinstance(g.get("tacha"), dict) else {}
    partes += [eq.get("texto"), tc.get("es"), tc.get("fuente"), (g.get("puntos") or {}).get("rotulo") if isinstance(g.get("puntos"), dict) else None,
               g.get("sigla_sub"), g.get("hoy"), g.get("antes"), g.get("despues"), g.get("nota")]
    partes += [str(x) for x in g.get("sigla") or [] if isinstance(g.get("sigla"), list)]
    partes += ["%s %s" % (c.get("anio") or "", c.get("cargo") or "") for c in g.get("cargos") or [] if isinstance(c, dict)]
    if isinstance(g.get("datos"), dict):   # lo que un módulo pone en pantalla: también lo que va anidado (las cantidades de sus grupos)
        def hojas(v, c=""):
            if isinstance(v, dict):
                return [x for k, w in v.items() if not str(k).endswith("_dice") for x in hojas(w, k)]
            if isinstance(v, list):
                return [x for w in v for x in hojas(w, c)]
            return [v] if isinstance(v, (str, int, float)) and not isinstance(v, bool) else []
        partes += hojas(g["datos"])
    return " ".join(str(x) for x in partes if x)


def ref_golpe(M, valor):
    """La pieza de la mesa a la que apunta un hilo o una luz → el golpe o None. `valor`: su número en la mesa del plano (1 = el
    primer golpe de esa mesa) o un texto: el id de su foto, el nombre de la persona o institución, el texto de una nota o
    del término, el medio de un recorte, el autor de una cita."""
    gs = [g for g in M["golpes"] if not g.get("_acto") and g.get("tipo") not in MARCAS_MESA]
    if isinstance(valor, int) and not isinstance(valor, bool):
        return next((g for g in gs if g.get("_j") == valor - 1), None)
    k = VD._plano(str(valor or ""))
    if not k:
        return None
    for g in gs:
        if g.get("foto") == valor:
            return g
    for g in gs:
        for c in ("persona", "nombre", "texto", "medio", "autor", "titular", "pie"):
            v = VD._plano(str(g.get(c) or ""))
            if v and (v == k or (len(k) >= 4 and k in v)):
                return g
    return None


def notas_de(carpeta):
    """Las notas guardadas en una carpeta de descargas: {url: ficha}. `historia.py leer` deja la ficha <hash>.json junto a su
    texto; `congreso.py leer` deja solo <hash>.txt (línea 1 la url; línea 2 el titular, vacía si es un PDF) y, de una
    iniciativa, <hash>.pdf: su ficha se arma aquí, con las claves que usan `texto_nota` y `pdf_de`."""
    out = {}
    for f in sorted(glob.glob(os.path.join(carpeta, "*.json"))):
        try:
            d = leer(f)
        except (OSError, ValueError):
            continue
        if isinstance(d, dict) and d.get("url"):
            d["_json"] = f
            out[d["url"]] = d
    for f in sorted(glob.glob(os.path.join(carpeta, "*.txt"))):
        if os.path.exists(f[:-4] + ".json"):
            continue   # el texto de una ficha ya leída
        try:
            with open(f, encoding="utf-8", errors="ignore") as fh:
                url, titulo = fh.readline().strip(), fh.readline().strip()
        except OSError:
            continue
        if re.match(r"https?://\S+$", url) and url not in out:
            out[url] = {"url": url, "titulo": titulo, "archivo": f, "_json": f[:-4] + ".json"}
    return out


def notas_leidas(carpetas=None):
    """Las notas ya leídas: {url: ficha}. Las de `historia.py leer` (sesiones/_descargas/historia) y las de `congreso.py leer`
    (sesiones/_descargas/congreso); si una url está en las dos, vale la primera. Con `carpetas` (las pruebas) no usa la caché."""
    if carpetas is None and hasattr(notas_leidas, "c"):
        return notas_leidas.c
    out = {}
    for carpeta in (CARPETAS_NOTAS if carpetas is None else carpetas):
        for url, d in notas_de(carpeta).items():
            out.setdefault(url, d)
    if carpetas is None:
        notas_leidas.c = out
    return out


def texto_nota(n):
    for p in (n.get("archivo"), n["_json"][:-5] + ".txt"):
        if p and os.path.exists(p if os.path.isabs(p) else os.path.join(RAIZ, p)):
            return open(p if os.path.isabs(p) else os.path.join(RAIZ, p), encoding="utf-8", errors="ignore").read()
    return ""


def revisar(ctx, P, mesas=None, f0=None):
    """YT13–YT19 sobre el plano → (fallas, avisos, medidas)."""
    mini_vistas = []   # 3c: las miniaturas 3D del video (≤ MINIATURAS_MAX)
    es, offs = ctx["es"], ctx["offs"]
    (MESA_S, MESA_PIEZAS, HUECO_MAX_S, ENTRE_GOLPES_S, PIEZA_NUEVA_MIN, ARCHIVO_MIN, TIPOS_MIN, TEXTO_SEGUIDOS, FOTO_USOS_MAX, FOTO_SEPARACION_S, TIPOS, ARCHIVO,
     SOLO_TEXTO, PROPIAS) = (regla(ctx, n) for n in ("MESA_S", "MESA_PIEZAS", "HUECO_MAX_S", "ENTRE_GOLPES_S", "PIEZA_NUEVA_MIN", "ARCHIVO_MIN", "TIPOS_MIN",
                                                    "TEXTO_SEGUIDOS", "FOTO_USOS_MAX", "FOTO_SEPARACION_S", "TIPOS", "ARCHIVO", "SOLO_TEXTO", "PROPIAS"))
    if mesas is None:
        mesas, f0 = resolver(ctx, P)
    f, av = list(f0 or []), []
    F = fichas(ctx["trabajo"])
    elenco = ctx["elenco"] if "elenco" in ctx else NU.elenco_serie(ctx["Y"])
    nombres = {VD._plano(c) for p in elenco for c in p["claves"]} | {VD._plano(p["nombre"]) for p in elenco}
    # el protagonista del encuadre también es alguien a quien la voz nombra (caso Rosenberg, 2026-11-17: sin esto, su
    # retrato en el gancho caía en YT16/MV4 aunque la voz dijera «Rodrigo Rosenberg» y el gancho exige su foto, H12)
    try:
        enc = json.load(open(os.path.join(ctx["trabajo"], "encuadre.json"), encoding="utf-8"))
        nombres |= {VD._plano(x) for x in enc.get("protagonista") or [] if (x or "").strip()}
    except (OSError, ValueError, TypeError, KeyError):
        pass
    for m in ctx.get("avisos") or []:   # lo que el contexto no pudo leer (aviso_datos): el gate lo dice, no se calla
        if m not in av:
            av.append(m)
    if "respaldo" in ctx:   # el vertical lo trae resuelto (números sueltos)
        vals = ctx["respaldo"]
    else:                   # el 16:9: las cifras verificadas de cada parte de la serie
        sin_leer = []
        try:
            vals = numeros_respaldo(NU.valores_de(ctx["Y"], sin_leer))
        except DATOS_ILEGIBLES as ex:
            vals, sin_leer = [], [("la serie (su estado no trae las partes)", ex)]
        for donde, ex in sin_leer:
            aviso_datos(av, "YT16", "no se pudo leer el respaldo de las cifras de %s; un número en pantalla solo pasa si la voz lo dice "
                                    "o está en los hechos de la mesa" % donde, ex)
    respaldo = {re.sub(r"\.0+$", "", ("%f" % v).rstrip("0").rstrip(".")) for v in vals if isinstance(v, (int, float)) and not isinstance(v, bool)}
    PG = leer(os.path.join(ctx["trabajo"], "paginas.json")) if os.path.exists(os.path.join(ctx["trabajo"], "paginas.json")) else {}
    # lo que respalda un número o un nombre además de la voz de la mesa: todo lo que la voz dice en el video y los hechos
    # verificados de las escenas de la mesa (su texto, su fecha, sus citas, sus actores)
    todo_dicho = {x for S in es for w in S.get("palabras") or [] for x in numeros(w["text"])} | {EN_PALABRAS[t] for S in es for t, _ in toks_de(S) if t in EN_PALABRAS}
    try:
        H = ctx["hechos"] if "hechos" in ctx else NU.hechos_serie(ctx["Y"])
        hechos_de = ctx["hechos_de"] if "hechos_de" in ctx else {
            e.get("id"): e.get("hechos") or [] for e in leer(os.path.join(ctx["trabajo"], "indice.json")).get("escenas") or []}
    except DATOS_ILEGIBLES as ex:
        H, hechos_de = {}, {}
        aviso_datos(av, "YT16", "no se pudieron leer los hechos verificados de las escenas (%s); un número o un nombre en pantalla solo "
                                "pasa si la voz lo dice" % rel(os.path.join(ctx["trabajo"], "indice.json")), ex)

    def hechos_mesa(M):
        return [H[h] for i in M["idx"] for h in hechos_de.get(es[i]["clave"]) or [] if h in H]

    def personas_de(hs):
        out = set()
        for h in hs:
            for a_ in h.get("actores") or []:
                k = VD._plano(a_)
                if 2 <= len(k.split()) <= 6 and not INSTITUCION.search(k):
                    out |= {t for t in k.split() if len(t) > 3}
        return out
    voz_video = " ".join(VD._plano(w["text"]) for S in es for w in S.get("palabras") or [])
    usos, por_cap = {}, {}
    imagenes = {}   # m391: archivo → [(t, qué)]: las fotos y los retratos de las fichas `persona`/`trayectoria` (la misma cara cuenta igual)
    n_seg = n_nueva = 0
    for M in mesas:
        if M["clase"] in PROPIAS:
            continue
        nom = "%s E%s" % (M["id"], "–".join(str(es[i]["n"]) for i in (M["idx"][0], M["idx"][-1])) if len(M["idx"]) > 1 else es[M["idx"][0]]["n"])
        d = M["fin"] - M["ini"]
        if M["clase"] == "mesa" and not MESA_S[0] <= d <= MESA_S[1] and not M.get("vacia"):
            f.append("YT18 %s: la mesa dura %.1f s; va de %.0f a %.0f s (parte la mesa por tema, o únela a la vecina)" % (nom, d, *MESA_S))
        n_piezas = sum(1 for g in M["golpes"] if g.get("tipo") not in MARCAS_MESA)   # un hilo o una luz no ocupan lugar
        if n_piezas > MESA_PIEZAS:
            f.append("YT18 %s: %d piezas en una mesa (máximo %d): parte la mesa" % (nom, n_piezas, MESA_PIEZAS))
        ev = eventos_de(ctx, M)
        voz_mesa = " ".join(VD._plano(w["text"]) for i in M["idx"] for w in es[i]["palabras"])
        dichos = {x for i in M["idx"] for w in es[i]["palabras"] for x in numeros(w["text"])}
        dichos |= {EN_PALABRAS[t] for i in M["idx"] for t, _ in toks_de(es[i]) if t in EN_PALABRAS}
        hs = hechos_mesa(M)
        de_hechos = numeros(" ".join(" ".join(str(x) for x in (h.get("texto"), h.get("fecha"))) + " " + " ".join(fu.get("cita") or "" for fu in h.get("fuentes") or []) for h in hs))
        apellidos = personas_de(hs)
        # YT14: cada oración trae un golpe; ningún hueco largo
        for i in M["idx"]:
            S = es[i]
            for sg in segmentos(S):
                if not (sg.get("texto") or "").strip():
                    continue
                a, b = offs[i] + sg["t"], offs[i] + sg["hasta"]
                dentro = [e for e in ev if a - 0.6 <= e[0] < b]
                n_seg += 1
                n_nueva += any(e[1] in ("pieza", "tablero", "maqueta") for e in dentro)
                if not dentro and M["clase"] == "tablero" and regla(ctx, "TABLERO_SOLO"):
                    n_nueva += 1   # en vertical el tablero va solo: su animación ya aprobada es lo que se ve
                    continue
                if not dentro:
                    f.append("YT14 %s %s %.1f s: ninguna pieza entra con «%s»" % (nom, S["clave"], a, sg["texto"][:70]))
        ts = [M["ini"]] + [e[0] for e in ev] + [min(M["fin"], offs[M["idx"][-1]] + es[M["idx"][-1]].get("fin_voz", es[M["idx"][-1]]["dur"]))]
        for a, b in zip(ts, ts[1:]):
            if b - a > (regla(ctx, "HUECO_TABLERO_S") or HUECO_MAX_S if M["clase"] in ("tablero", "maqueta") else HUECO_MAX_S):
                f.append("YT14 %s: %.1f s sin que entre nada (de %.1f a %.1f s; máximo %.0f s)" % (nom, b - a, a, b, HUECO_MAX_S))
        ent = [g["_t"] for g in M["golpes"] if not g.get("_acto")]   # el rótulo de acto lo pone el motor: no cuenta como entrada del plano
        for a, b in zip(ent, ent[1:]):
            if b - a < ENTRE_GOLPES_S and b > 0.01:
                f.append("YT18 %s: dos piezas entran con %.2f s de diferencia en %.1f s (mínimo %.1f s): una lista, o separa los `dice`" % (nom, b - a, a, ENTRE_GOLPES_S))
        # YT13: cada cifra o año dicho se ve cuando se dice
        if M["clase"] in ("mesa", "maqueta"):   # la maqueta no trae cifras: las pone un golpe de la mesa (o el texto de una marca)
            marcas = [k for k in (M.get("maqueta") or {}).get("marcas") or [] if isinstance(k, dict) and k.get("_t") is not None]
            for i in M["idx"]:
                for w in es[i]["palabras"]:
                    if not w.get("num"):
                        continue
                    t = offs[i] + w["start"]
                    ns = numeros(w["text"])
                    # m233: la pieza que muestra el número tiene que seguir en pantalla (al frente o compacta) cuando la voz lo dice;
                    # el formato que sabe dónde está cada pieza lo dice con ctx["visible"](M, g, t) (el vertical: `componer`).
                    # Sin él (el 16:9), basta con que haya entrado.
                    vis = ctx.get("visible")
                    if not any(ns & numeros(textos_de(g)) and g["_t"] <= t + 1.0 and (vis is None or vis(M, g, t)) for g in M["golpes"]) and \
                            not any(ns & numeros("%s %s" % (k.get("texto") or "", k.get("sub") or "")) and k["_t"] <= t + 1.0 for k in marcas):
                        f.append("YT13 %s %s %.1f s: la voz dice «%s» y ninguna pieza lo muestra" % (nom, es[i]["clave"], t, w["text"]))
        seguidos = 0
        for j, g in enumerate(M["golpes"]):
            t = g.get("tipo")
            q = "%s golpe %d (%s, %.1f s)" % (nom, j + 1, t, g["_t"])
            for arch, que in imagenes_de(F, elenco, g):
                imagenes.setdefault(arch, []).append((g["_t"], que))
            if t not in TIPOS:
                f.append("YT16 %s: tipo desconocido; van %s" % (q, " · ".join(TIPOS)))
                continue
            if t in MARCAS_MESA:   # un hilo o una luz: obran sobre piezas de la mesa ya puestas
                for c in (("de", "a") if t == "hilo" else ("a",)):
                    r_ = ref_golpe(M, g.get(c))
                    if r_ is None:
                        f.append("YT16 %s: `%s` no apunta a ninguna pieza de esta mesa (su número en la mesa del plano, o el id de su foto, el nombre "
                                 "de la persona o el texto de la nota)" % (q, c))
                    elif r_["_t"] > g["_t"] + 0.05:
                        f.append("YT16 %s: `%s` apunta a una pieza que entra después (%.1f s): el hilo y la luz van sobre piezas ya puestas" % (q, c, r_["_t"]))
                if t == "hilo" and ref_golpe(M, g.get("de")) is not None and ref_golpe(M, g.get("de")) is ref_golpe(M, g.get("a")):
                    f.append("YT16 %s: el hilo va de una pieza a OTRA" % q)
                if len((g.get("texto") or "").split()) > 4:
                    f.append("YT16 %s: la etiqueta del hilo va de 1 a 4 palabras" % q)
                continue
            por_cap.setdefault(M["cap"], []).append(g)
            seguidos = seguidos + 1 if t in SOLO_TEXTO else 0
            if g.get("sello") and len(str(g["sello"]).split()) > 4:
                f.append("YT16 %s: el `sello` va de 1 a 4 palabras («SEGÚN SU VIDEO»)" % q)
            if t == "regla":
                try:
                    a0, a1 = int(g.get("desde")), int(g.get("hasta"))
                    ok = 1000 <= a0 < a1 <= 2100 and a1 - a0 <= 200
                except (TypeError, ValueError):
                    ok = False
                mks = [x for x in g.get("marcas") or [] if isinstance(x, dict)]
                if not ok:
                    f.append("YT16 %s: la regla lleva `desde` y `hasta` (años, desde < hasta)" % q)
                elif not 1 <= len(mks) <= 5 or any(not str(x.get("anio", "")).isdigit() or not a0 <= int(x["anio"]) <= a1 for x in mks):
                    f.append("YT16 %s: la regla lleva 1 a 5 `marcas` {anio dentro de desde–hasta, texto, dice}" % q)
                elif any(len((x.get("texto") or "").split()) > 4 for x in mks):
                    f.append("YT16 %s: el texto de cada marca de la regla va de 1 a 4 palabras" % q)
            if t == "modulo":
                fi = modulos().get(g.get("modulo"))
                if not fi:
                    f.append("YT16 %s: el módulo «%s» no está en el catálogo de la mesa (mesa_modulo.py catalogo; uno nuevo lo pide un brief "
                             "al constructor)" % (q, g.get("modulo")))
                else:
                    datos = g.get("datos") if isinstance(g.get("datos"), dict) else {}
                    falta = [c for c, d in (fi.get("parametros") or {}).items() if isinstance(d, dict) and d.get("requerido") and c not in datos]
                    if falta:
                        f.append("YT16 %s: al módulo «%s» le faltan %s en `datos`" % (q, g["modulo"], ", ".join(falta)))
                    if fi.get("motor") == "three":   # 3c: las miniaturas 3D, ≤ MINIATURAS_MAX por video (cada una es un lienzo WebGL)
                        mini_vistas.append(q)
                        if len(mini_vistas) == MINIATURAS_MAX + 1:
                            f.append("YT16 %s: van ≤ %d miniaturas 3D por video (%s); las demás, piezas de papel" % (q, MINIATURAS_MAX, ", ".join(mini_vistas)))
            if t == "cifra" and g.get("cada100") is not None:
                n100 = cada100_de(g)
                vs = {float(x) for x in numeros(str(g.get("valor") or "") + " " + str(g.get("rotulo") or "")) if x}
                if not n100:
                    f.append("YT16 %s: `cada100` es un entero de 1 a 99 (cuántas de cien figuras se encienden)" % q)
                elif not ({n100, n100 / 10.0, n100 / 100.0} & vs or any(abs(v - n100) < 0.6 for v in vs)):
                    f.append("YT16 %s: `cada100` (%d) no corresponde a la cifra «%s» («6 de cada 10» → 60; «60 %%» → 60)" % (q, n100, g.get("valor")))
            if t == "cifra" and g.get("puntos") is not None and not puntos_de(g):
                f.append("YT16 %s: `puntos` {cada, rotulo} parte la cifra en 10–%d puntos exactos (valor ÷ cada; con `cuenta` o `total` si el valor es texto)" % (q, PUNTOS_MAX))
            if t == "cifra" and isinstance(g.get("equivale"), dict) and len((g["equivale"].get("texto") or "").split()) > 14:
                f.append("YT16 %s: la `equivale` va de 1 a 14 palabras (la cuenta la hace el script, con respaldo)" % q)
            if t == "termino" and g.get("sigla") is not None:
                letras = [c for c in VD._plano(g.get("texto") or "") if c.isalpha()]
                ini = [VD._plano(str(x))[:1] for x in g.get("sigla") or []] if isinstance(g.get("sigla"), list) else []
                if not ini or ini != letras:
                    f.append("YT16 %s: `sigla` lleva una palabra por letra de «%s», cada una empezando con su letra («Comisión», «Internacional»…)" % (q, g.get("texto")))
            if t == "termino" and g.get("tacha") is not None:
                tc = g.get("tacha") if isinstance(g.get("tacha"), dict) else {}
                if not (tc.get("es") or "").strip() or len(tc["es"].split()) > 16:
                    f.append("YT16 %s: `tacha` lleva `es` (la idea correcta, 1 a 16 palabras), con `fuente` si da un dato" % q)
            if t == "etapas":
                ets = [str(e) for e in (g.get("etapas") or PROCESO_PENAL)]
                if not 3 <= len(ets) <= 9:
                    f.append("YT16 %s: van de 3 a 9 `etapas`" % q)
                elif VD._plano(g.get("hoy") or "") not in [VD._plano(e) for e in ets]:
                    f.append("YT16 %s: `hoy` es una de las etapas (%s)" % (q, ", ".join(ets)))
                else:
                    toks = {x for x in VD._plano(g.get("hoy") or "").split() if len(x) >= 4}
                    hechos_txt = VD._plano(" ".join(str(h.get("texto") or "") for h in hs))
                    if toks and not any(x in voz_mesa or x in hechos_txt for x in toks):
                        f.append("YT16 %s: la etapa de hoy («%s») no la dice la voz ni un hecho verificado de la mesa: el estado de un caso nunca se deduce" % (q, g.get("hoy")))
            if t == "cambio":
                n_ = notas_leidas().get(g.get("url"))
                if not (g.get("antes") and g.get("despues")) or VD._plano(g["antes"]) == VD._plano(g["despues"]):
                    f.append("YT16 %s: `cambio` lleva `antes` y `despues` (la frase del texto, distinta)" % q)
                elif not n_ or VD._plano(g["despues"]) not in VD._plano(texto_nota(n_)):
                    f.append("YT16 %s: `despues` va literal de una nota o documento ya leído (`url`, historia.py leer)" % q)
                elif g.get("nota") and len(str(g["nota"]).split()) > 7:
                    f.append("YT16 %s: la `nota` al margen va de 1 a 7 palabras" % q)
            if t == "trayectoria":
                cgs = [c for c in g.get("cargos") or [] if isinstance(c, dict)]
                p_ = next((p for p in elenco if VD._plano(g.get("persona") or "") in [VD._plano(p["nombre"])] + [VD._plano(c) for c in p["claves"]]), None)
                if not p_ and VD._plano(g.get("persona") or "") not in voz_video:
                    f.append("YT16 %s: «%s» no es del elenco ni la nombra la voz" % (q, g.get("persona")))
                if not 2 <= len(cgs) <= 6 or any(not c.get("cargo") or len(str(c["cargo"]).split()) > 5 for c in cgs):
                    f.append("YT16 %s: `cargos` son 2 a 6 {anio, cargo (1–5 palabras), dice}, en orden; el último es el de hoy" % q)
            if t == "fecha" and g.get("desde") and not paginas_calendario(g.get("desde"), g.get("iso")):
                f.append("YT16 %s: el calendario que pasa hojas lleva `estilo: calendario`, `desde` y `iso` (AAAA-MM[-DD], desde antes que iso)" % q)
            if seguidos > TEXTO_SEGUIDOS:
                f.append("YT17 %s: %d rótulos de solo texto seguidos (máximo %d): pon un archivo real entre ellos" % (q, seguidos, TEXTO_SEGUIDOS))
            # los números que una pieza pone en pantalla: dichos por la voz de la mesa o con respaldo
            if t not in ("recorte", "documento", "cita"):
                propios = numeros(" ".join(str(g.get(c) or "") for c in ("valor", "grande", "chico", "arriba", "rotulo", "texto", "definicion", "rol"))
                                  + " " + " ".join("%s %s" % (b.get("etiqueta") or "", b.get("texto") or b.get("valor") or "") for b in g.get("barras") or [] if isinstance(b, dict))
                                  + " " + " ".join("%s %s" % (c.get("anio") or "", c.get("cargo") or "") for c in g.get("cargos") or [] if isinstance(c, dict))
                                  + " " + " ".join(str((g.get(k) or {}).get(c) or "") for k, c in (("equivale", "texto"), ("tacha", "es"), ("tacha", "fuente")) if isinstance(g.get(k), dict))
                                  + " " + str(g.get("sigla_sub") or "") + " " + str((g.get("puntos") or {}).get("rotulo") or "" if isinstance(g.get("puntos"), dict) else ""))
                sin = sorted(x for x in propios if x not in dichos and x not in respaldo and x not in todo_dicho and x not in de_hechos
                             and not (t == "fecha" and len(x) <= 2))
                if sin:
                    f.append("YT16 %s: «%s» no lo dice la voz, no está en los hechos de la mesa ni tiene respaldo en los datos" % (q, ", ".join(sin)))
            if t == "foto":
                r = F.get(g.get("foto"))
                if not r or not r.get("credito") or not os.path.exists(os.path.join(ctx["trabajo"], r.get("archivo") or "x")):
                    f.append("YT16 %s: la foto «%s» no tiene ficha, crédito o archivo (historia.py foto)" % (q, g.get("foto")))
                    continue
                if r.get("solo_ficha"):
                    f.append("YT16 %s: «%s» es un retrato --solo-ficha (pequeño): va solo en la ficha `persona` de %s, no como foto"
                             % (q, g["foto"], r.get("retrato_de")))
                usos.setdefault(g["foto"], []).append(g["_t"])
                if not (g.get("pie") or "").strip() or len(g["pie"].split()) > 9:
                    f.append("YT16 %s: `pie` de 1 a 9 palabras que diga qué se ve" % q)
                oracion = VD._plano(" ".join(w["text"] for w in es[g["_i"]]["palabras"]))
                if (JUDICIAL.search(r.get("descripcion") or "") or r.get("retrato_de")) and not any(n and n in oracion for n in nombres) \
                        and not (apellidos & set(oracion.split())):
                    f.append("YT16 %s: «%s» muestra a personas en un proceso o es un retrato, y la voz de %s no nombra a nadie: ahí da a entender "
                             "que son los acusados; usa un edificio, un documento o un recorte" % (q, g["foto"], es[g["_i"]]["clave"]))
            elif t == "recorte":
                n = notas_leidas().get(g.get("url"))
                if not n:
                    f.append("YT16 %s: `url` de una nota ya leída con historia.py leer" % q)
                    continue
                cuerpo = VD._plano(texto_nota(n))
                if g.get("titular") and VD._plano(g["titular"]) != VD._plano(n.get("titulo") or ""):
                    f.append("YT16 %s: el titular no es el de la nota («%s»)" % (q, (n.get("titulo") or "")[:80]))
                if g.get("extracto") and VD._plano(g["extracto"]) not in cuerpo:
                    f.append("YT16 %s: el extracto no está literal en la nota guardada" % q)
                if g.get("resalta") and g["resalta"] not in (g.get("extracto") or ""):
                    f.append("YT16 %s: `resalta` es un trozo literal del extracto" % q)
                if not (g.get("medio") and g.get("fecha") and (g.get("titular") or g.get("extracto"))):
                    f.append("YT16 %s: lleva medio, fecha y titular o extracto" % q)
            elif t == "documento":
                if g.get("pagina"):
                    if g["pagina"] not in PG:
                        f.append("YT16 %s: la página «%s» no está en paginas.json (historia.py pagina)" % (q, g["pagina"]))
                elif not (isinstance(g.get("portada"), dict) and notas_leidas().get(g["portada"].get("url")) and g.get("titulo")):
                    f.append("YT16 %s: lleva `pagina` (historia.py pagina) o `portada` {url de un PDF ya leído, pagina} con `titulo`" % q)
            elif t == "persona":
                p = next((p for p in elenco if VD._plano(g.get("persona") or "") in [VD._plano(p["nombre"])] + [VD._plano(c) for c in p["claves"]]), None)
                # alguien que no es del elenco: su nombre lo dice la voz (en esta mesa o antes, con nombre y apellido)
                if not p and not (g.get("cargo") and (VD._plano(g.get("persona") or "") in voz_mesa or VD._plano(g.get("persona") or "") in voz_video)):
                    f.append("YT16 %s: «%s» no es del elenco: lleva el nombre como lo dice la voz y su `cargo`" % (q, g.get("persona")))
            elif t == "institucion" and not g.get("_acto"):   # el chip de acto lo arma el motor desde el guion: no es una ficha del plano
                if not (g.get("nombre") and (g.get("kicker") or g.get("rol"))):
                    f.append("YT16 %s: lleva nombre y kicker o rol (qué es)" % q)
            elif t == "lugar":
                if g.get("mapa") == "guatemala":
                    if not g.get("depto"):
                        f.append("YT16 %s: el mapa de Guatemala lleva `depto`" % q)
                elif g.get("mapa") == "mundo":
                    for p in g.get("puntos") or []:
                        if not (isinstance(p, dict) and p.get("nombre") and (VD._plano(p["nombre"]) in LUGARES or ("lon" in p and "lat" in p))):
                            f.append("YT16 %s: el punto «%s» no está en la lista de lugares: ponle lon y lat" % (q, (p or {}).get("nombre")))
                    if not g.get("puntos"):
                        f.append("YT16 %s: el mapa del mundo lleva `puntos`" % q)
                else:
                    f.append("YT16 %s: `mapa` es «guatemala» o «mundo»" % q)
            elif t == "fecha" and not g.get("grande"):
                f.append("YT16 %s: lleva `grande` (el año o el día)" % q)
            elif t == "cifra" and not (g.get("valor") and g.get("rotulo")):
                f.append("YT16 %s: lleva `valor` y `rotulo` (de qué es la cifra)" % q)
            elif t == "termino" and (not g.get("texto") or len(g["texto"].split()) > 6):
                f.append("YT16 %s: `texto` de 1 a 6 palabras" % q)
            elif t == "cita" and not (g.get("texto") and g.get("autor")):
                f.append("YT16 %s: lleva `texto` literal y `autor`" % q)
            elif t == "lista" and not (isinstance(g.get("items"), list) and 2 <= len(g["items"]) <= 6):
                f.append("YT16 %s: `items` son 2 a 6 {texto, dice}" % q)
        if M["clase"] == "maqueta":   # YT20–YT24: la maqueta 3D de la mesa
            fm, am = revisar_maqueta(ctx, M, nom, lambda x: x in dichos or x in respaldo or x in todo_dicho or x in de_hechos)
            f += fm
            av += am
    f += revisar_maquetas(ctx, mesas)
    # YT15: una foto, pocas veces y lejos
    for fid, ts in sorted(usos.items()):
        if len(ts) > FOTO_USOS_MAX:
            f.append("YT15 la foto %s sale %d veces (máximo %d): %s" % (fid, len(ts), FOTO_USOS_MAX, ", ".join(VD.mmss(t) if hasattr(VD, "mmss") else "%.0f s" % t for t in ts)))
        for a, b in zip(ts, ts[1:]):
            if b - a < FOTO_SEPARACION_S:
                f.append("YT15 la foto %s vuelve a los %.0f s (mínimo %d s entre una y otra): %.0f s y %.0f s" % (fid, b - a, FOTO_SEPARACION_S, a, b))
    # m391: la misma imagen, contada por archivo (la foto de la Portada A es la primera foto del plano): el retrato de una
    # ficha es la misma cara que su foto. Aviso, no falla: YT15/MV3 sigue contando las fotos por id
    for arch, us in sorted(imagenes.items()):
        if len(us) > IMAGEN_USOS_AVISO and any(que != "foto" for _, que in us):
            av.append("YT15 la imagen %s sale %d veces (fotos y retratos de ficha; más de %d cansa): %s. Quita una ficha, usa otro retrato o deja "
                      "la ficha sin cara" % (arch, len(us), IMAGEN_USOS_AVISO, ", ".join("%s a los %.0f s" % (que, t_) for t_, que in us)))
    # YT17: que no sea relleno
    medidas = {"oraciones": n_seg, "con_pieza_nueva": n_nueva, "capitulos": {}, "maquetas": sum(1 for M in mesas if M["clase"] == "maqueta")}
    if n_seg and n_nueva / n_seg < PIEZA_NUEVA_MIN:
        f.append("YT17 solo %d de %d oraciones traen una pieza nueva (mínimo %.0f %%)" % (n_nueva, n_seg, 100 * PIEZA_NUEVA_MIN))
    tab = {}
    for M in mesas:
        if M["clase"] == "tablero":
            tab[M["cap"]] = tab.get(M["cap"], 0) + 1
    for cap, gs in sorted(por_cap.items()):
        tipos = sorted({g["tipo"] for g in gs})
        real = sum(1 for g in gs if g["tipo"] in ARCHIVO or (g["tipo"] == "persona" and retrato_de(elenco, g))) + tab.get(cap, 0)
        n = len(gs) + tab.get(cap, 0)
        medidas["capitulos"][cap] = {"piezas": n, "archivo_real": real, "tipos": tipos}
        if len(tipos) < TIPOS_MIN:
            f.append("YT17 capítulo %d: %d tipos de pieza (%s); van al menos %d distintos" % (cap, len(tipos), ", ".join(tipos), TIPOS_MIN))
        if n and real / n < ARCHIVO_MIN:
            f.append("YT17 capítulo %d: %d de %d piezas son archivo real (%.0f %%; mínimo %.0f %%): más fotos, recortes, documentos y mapas"
                     % (cap, real, n, 100 * real / n, 100 * ARCHIVO_MIN))
        elif n and real / n < 0.5:
            av.append("YT17 capítulo %d: %.0f %% de archivo real (%d de %d); la meta es 50 %%" % (cap, 100 * real / n, real, n))
    # YT19: nada de cámara para aparentar ritmo
    for S in es:
        if S.get("saltos"):
            f.append("YT19 E%d lleva saltos de cámara: en el 16:9 la cámara no se mueve" % S["n"])
    f += fallas_hemiciclo(ctx, mesas)
    return f, av, medidas


def fases_guion(ctx, clave):
    """Las `fases` de una escena hemiciclo según guion.json (las escenas del montaje no siempre las copian)."""
    try:
        G = json.load(open(os.path.join(ctx.get("trabajo") or "", "guion.json"), encoding="utf-8")).get("escenas") or []
        i = ctx["por_clave"].get(clave)
        return (G[i].get("fases") or []) if i is not None and i < len(G) else []
    except (OSError, ValueError):
        return []


def fallas_hemiciclo(ctx, mesas):
    """/congreso en la mesa (CG11): cada escena `hemiciclo` que llena el pleno lleva en su mesa el minihemiciclo, y sus
    números son los de la votación oficial (TRABAJO/votacion.json: a favor, en contra, ausentes y el umbral)."""
    fv = os.path.join(ctx.get("trabajo") or "", "votacion.json")
    if not os.path.exists(fv) or "hemiciclo" in (ctx.get("reglas") or {}).get("TABLERO", ()):
        return []
    V = json.load(open(fv, encoding="utf-8"))
    oficiales = {k: (v["favor"], v["contra"], v["ausente"], v["umbral"]) for k, v in V.items() if k in ("decisiva", "urgencia") and isinstance(v, dict)}
    f = []
    for M in mesas:
        hs = [g for g in M.get("golpes") or [] if g.get("tipo") == "modulo" and g.get("modulo") == "minihemiciclo"]
        for g in hs:
            d = g.get("datos") or {}
            n = (d.get("a_favor"), d.get("en_contra"), d.get("ausentes"), d.get("umbral", 81))
            if n not in oficiales.values():
                f.append("CG11 %s: el minihemiciclo dice %s a favor, %s en contra, %s ausentes y umbral %s; la votación oficial es %s "
                         "(votacion.json; video_hf.py borrador lo arma con los números del listado nominal)"
                         % (M.get("id") or "mesa", n[0], n[1], n[2], n[3], " o ".join("%s: %d/%d/%d/%d" % ((k,) + o) for k, o in oficiales.items())))
        escenas = [ctx["es"][i] for i in M.get("idx") or [] if isinstance(i, int) and i < len(ctx["es"])]
        llenar = [S["clave"] for S in escenas if S["tipo"] == "hemiciclo" and "llenar" in (S.get("fases") or fases_guion(ctx, S["clave"]))]
        if llenar and not hs:
            f.append("CG11 %s: la escena %s llena el pleno: su mesa lleva el minihemiciclo con los votos oficiales" % (M.get("id") or "mesa", ", ".join(llenar)))
    return f


def imagenes_de(F, elenco, g):
    """m391: las imágenes (por archivo) que un golpe pone en pantalla → [(archivo, qué)]: la foto de un `foto` y el retrato del
    elenco que lleva una ficha `persona` o una `trayectoria` (la misma cara que su foto, aunque el plano no la llame foto)."""
    t = g.get("tipo")
    if t == "foto":
        a = (F.get(g.get("foto")) or {}).get("archivo")
        return [(a, "foto")] if a else []
    if t in ("persona", "trayectoria"):
        p = retrato_de(elenco, {"persona": g.get("persona")})
        return [(p["foto"], "retrato de la ficha %s" % t)] if p else []
    return []


def retrato_de(elenco, g):
    k = VD._plano(g.get("persona") or "")
    p = next((p for p in elenco if k in [VD._plano(p["nombre"])] + [VD._plano(c) for c in p["claves"]]), None)
    return p if p and p.get("foto") else None


def renglones(txt, px, ancho, cond=True):
    """Cuántos renglones ocupa un texto (estimado: la condensada mide ≈ 0.40 em por carácter; la normal, 0.52)."""
    por = max(4, int(ancho / (px * (0.455 if cond else 0.52))))
    n, linea = 1, 0
    for p in (txt or "").split():
        if len(p) > por:   # una palabra sola más ancha que el renglón no cabe a este cuerpo (se salía de la ficha:
            return 99      # «CONSTITUCIONALIDAD», caso Rosenberg, 2026-11-18)
        if linea and linea + 1 + len(p) > por:
            n, linea = n + 1, len(p)
        else:
            linea += (1 if linea else 0) + len(p)
    return n


def tam_nombre(txt, ancho, maximo=104, minimo=64):
    """El cuerpo de un nombre: en un renglón si cabe a ≥ 72 px; si no, el mayor que quepa en dos."""
    for px in range(maximo, 71, -6):
        if renglones(txt, px, ancho) == 1:
            return px
    for px in range(maximo, minimo - 1, -6):
        if renglones(txt, px, ancho) <= 2:
            return px
    return minimo


def atlas(puntos, ancho=1150):
    """Un mapa del mundo (Natural Earth 50 m, dominio público: design/mapas/paises-50m.json) encuadrado en sus puntos."""
    pts = []
    for p in puntos:
        if not isinstance(p, dict):
            continue
        lo, la = (p["lon"], p["lat"]) if "lon" in p and "lat" in p else LUGARES.get(VD._plano(p.get("nombre") or ""), (None, None))
        if lo is not None:
            pts.append((p.get("nombre") or "", float(lo), float(la)))
    if not pts:
        pts = [("Guatemala", -90.52, 14.63)]
    lons, lats = [p[1] for p in pts], [p[2] for p in pts]
    L0, L1, B0, B1 = min(lons) - 5, max(lons) + 5, min(lats) - 5.5, max(lats) + 5.5
    phi = math.radians((B0 + B1) / 2)
    if (L1 - L0) * math.cos(phi) / (B1 - B0) < 1.9:   # proporción ≈ 2:1 (una tira de atlas)
        extra = (1.9 * (B1 - B0) / math.cos(phi) - (L1 - L0)) / 2
        L0, L1 = L0 - extra, L1 + extra
    else:
        extra = ((L1 - L0) * math.cos(phi) / 1.9 - (B1 - B0)) / 2
        B0, B1 = B0 - extra, B1 + extra
    k = ancho / ((L1 - L0) * math.cos(phi))
    alto = int((B1 - B0) * k)

    def P(lon, lat):
        return ((lon - L0) * math.cos(phi) * k, (B1 - lat) * k)
    if not hasattr(atlas, "T"):
        T = leer(os.path.join(RAIZ, "design", "mapas", "paises-50m.json"))
        sx, sy = T["transform"]["scale"]
        tx, ty = T["transform"]["translate"]
        arcs = []
        for a in T["arcs"]:
            x = y = 0
            ps = []
            for dx, dy in a:
                x += dx
                y += dy
                ps.append((x * sx + tx, y * sy + ty))
            arcs.append(ps)
        atlas.T = (T, arcs)
    T, arcs = atlas.T
    tierra, gt = [], []
    for geo in T["objects"]["countries"]["geometries"]:
        polys = [geo["arcs"]] if geo["type"] == "Polygon" else geo["arcs"] if geo["type"] == "MultiPolygon" else []
        for poly in polys:
            for ring in poly:
                ps = []
                for i in ring:
                    a = arcs[i] if i >= 0 else arcs[~i][::-1]
                    ps += a if not ps else a[1:]
                if not any(L0 - 4 < lo < L1 + 4 and B0 - 4 < la < B1 + 4 for lo, la in ps):
                    continue
                paso = max(1, len(ps) // 900)
                d = "M" + "L".join("%.1f %.1f" % P(lo, la) for lo, la in ps[::paso]) + "Z"
                (gt if geo.get("id") == "320" else tierra).append(d)
    return {"w": int(ancho), "h": alto, "tierra": "".join(tierra), "gt": "".join(gt), "pts": [(n, *P(lo, la)) for n, lo, la in pts]}


def deptos():
    """Los 22 departamentos (design/mapa_geometria.svg): [(d, id, nombre, (cx, cy))]."""
    if not hasattr(deptos, "c"):
        s = open(os.path.join(RAIZ, "design", "mapa_geometria.svg"), encoding="utf-8").read()
        out = []
        for m in re.finditer(r"<path\b([^>]*)>", s):
            at = dict(re.findall(r'(\w+)="([^"]*)"', m.group(1)))
            if not re.fullmatch(r"GT\d\d", at.get("id") or ""):
                continue
            x = y = 0.0
            pts, cmd, buf = [], None, []
            for t in re.findall(r"[MmLlZz]|-?\d+\.?\d*", at["d"]):
                if t in "MmLlZz":
                    cmd, buf = t, []
                    continue
                buf.append(float(t))
                if len(buf) == 2:
                    x, y = (buf[0], buf[1]) if cmd in "ML" else (x + buf[0], y + buf[1])
                    pts.append((x, y))
                    buf = []
                    cmd = "L" if cmd == "M" else "l" if cmd == "m" else cmd
            out.append((at["d"], at["id"], at.get("name") or "", (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))))
        deptos.c = out
    return deptos.c


def pdf_de(url):
    n = notas_leidas().get(url)
    if not n:
        return None
    p = n["_json"][:-5] + ".pdf"
    return p if os.path.exists(p) else None


def pagina_guardada(trabajo, url, pagina):
    """m333: la entrada de <TRABAJO>/paginas.json (la escribe `historia.py pagina`) con la misma url y página, o None. Su
    `archivo` (fotos/pl-pNN.jpg) ya viene recortado a la media hoja si la hoja era un pliego, y sus `lineas` son relativas a
    esa imagen: volver a rasterizar la url daría la hoja entera y el encuadre caería en el margen del centro."""
    ruta = os.path.join(trabajo, "paginas.json")
    if not url or not os.path.isfile(ruta):
        return None
    try:
        todo = leer(ruta)
    except (OSError, ValueError):
        return None
    for e in (todo.values() if isinstance(todo, dict) else []):
        if (isinstance(e, dict) and e.get("url") == url and int(e.get("pagina") or 0) == int(pagina or 0) and e.get("archivo")
                and not e.get("pliego") and os.path.isfile(os.path.join(trabajo, e["archivo"]))):
            return e   # una media hoja (`pliego`) no es la página: para una portada se rasteriza la hoja como antes
    return None


def pagina_png(trabajo, url, pagina, dpi=200):
    """La página de un PDF ya leído como imagen (fotos/_doc-<hash>-p<N>.jpg, con poppler). → (ruta relativa al TRABAJO, ancho, alto) o None.
    m333: si paginas.json ya guarda esa página entera (misma url y página), se usa su imagen en vez de volver a rasterizar."""
    e = pagina_guardada(trabajo, url, pagina)
    if e:
        r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=width,height", "-of", "csv=p=0", os.path.join(trabajo, e["archivo"])],
                           capture_output=True, text=True).stdout.strip().split(",")
        if len(r) >= 2 and r[0].isdigit() and r[1].isdigit():
            return e["archivo"], int(r[0]), int(r[1])
    pdf = pdf_de(url)
    if not pdf:
        return None   # no es un PDF ya leído: la pieza se dibuja sin la imagen de la página
    base = "_doc-%s-p%d" % (hashlib.sha1(url.encode()).hexdigest()[:8], pagina)
    dst = os.path.join(trabajo, "fotos", base + ".jpg")
    if not os.path.exists(dst):
        if not shutil.which("pdftoppm"):
            avisar("falta pdftoppm (brew install poppler): la página %d de %s no se puede sacar como imagen y el documento sale sin ella" % (pagina, rel(pdf)))
            return None
        tmp = os.path.join(trabajo, "fotos", base)
        r = subprocess.run(["pdftoppm", "-r", str(dpi), "-f", str(pagina), "-l", str(pagina), "-jpeg", "-jpegopt", "quality=88", "-singlefile", pdf, tmp],
                           check=False, capture_output=True, text=True)
        if not os.path.exists(dst):
            avisar("pdftoppm no sacó la página %d de %s (código %d%s): el documento sale sin la imagen de la página"
                   % (pagina, rel(pdf), r.returncode, ": " + (r.stderr.strip().splitlines() or ["sin detalle"])[-1][:160] if r.stderr.strip() else ""))
    if not os.path.exists(dst):
        return None
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=width,height", "-of", "csv=p=0", dst], capture_output=True, text=True).stdout.strip().split(",")
    return "fotos/" + base + ".jpg", int(r[0]), int(r[1])


class Mesa:
    def __init__(self, mid, ini, fin, barrer, css, ancho=1920, alto=1080, centro=(760, 1160), medio_y=520, barrido=-2400):
        self.id, self.ini, self.fin, self.barrer, self.css = mid, ini, fin, barrer, css
        self.ancho, self.alto, self.centro, self.medio_y, self.barrido = ancho, alto, centro, medio_y, barrido
        self.html, self.tl, self.piezas, self.sfx, self.k, self.extra, self.f = [], [], [], [], 0, [], 1.0
        self.entrada = None   # la entrada de la próxima pieza (ENTRADAS); la pone quien dibuja y se gasta en una pieza

    def loc(self, g):
        return round(max(0.0, g - self.ini), 3)

    def pieza(self, g, x, y, w, giro, dentro, sfx="papel", ya=False, sombra=True, velo=True):
        if self.f != 1:   # la mesa va llena: todo a escala (zoom de Chrome: el texto se vuelve a dibujar nítido)
            dentro = '<div style="zoom:%.3f;width:%dpx">%s</div>' % (self.f, w, dentro)
            w = int(w * self.f)
        self.k += 1
        pid = "%s-p%d" % (self.id, self.k)
        t0 = 0.0 if ya else self.loc(g - LEAD)
        dx = -130 if x + w / 2 < self.centro[0] else 130 if x + w / 2 > self.centro[1] else 0
        dy = 100 if y > self.medio_y else -90
        ent, self.entrada = self.entrada or "cae", None
        self.html.append(
            '<div id="%s" class="clip pz" data-start="%.3f" data-duration="%.3f" data-track-index="%d" data-layout-allow-overlap '
            'data-layout-allow-occlusion style="left:%dpx;top:%dpx;width:%dpx;z-index:%d"><div id="%s-mov" class="mov">'
            '<div id="%s-pila" class="pila"%s>%s%s</div></div></div>'
            % (pid, t0, max(0.1, round(self.fin - self.ini - t0, 3)), 1 + self.k % 6, x, y, w, 10 + self.k, pid, pid,
               "" if sombra else ' style="box-shadow:none"', dentro, '<i id="%s-velo" class="velo"></i>' % pid if velo else ""))
        if ya:
            self.tl.append('tl.set("#%s-mov",{rotation:%s},0);' % (pid, giro))
        else:
            if ent == "desliza":     # entra de lado, deslizándose sobre la mesa
                sx = -760 if x + w / 2 < (self.centro[0] + self.centro[1]) / 2 else 760
                self.tl.append('tl.fromTo("#%s-mov",{x:%d,y:0,rotation:%s,scale:1,opacity:1},{x:0,y:0,rotation:%s,scale:1,opacity:1,duration:.5,ease:"power3.out"},%.3f);'
                               % (pid, sx, giro + (8 if sx < 0 else -8), giro, t0))
            elif ent == "reparte":   # como una carta repartida: desde abajo, girando
                self.tl.append('tl.fromTo("#%s-mov",{x:%d,y:560,rotation:%s,scale:.94,opacity:0},{x:0,y:0,rotation:%s,scale:1,opacity:1,duration:.55,ease:"power4.out"},%.3f);'
                               % (pid, dx * 3 or 260, giro + (26 if dx <= 0 else -26), giro, t0))
            elif ent == "asienta":   # baja desde arriba y se asienta
                self.tl.append('tl.fromTo("#%s-mov",{x:0,y:0,rotation:%s,scale:1.3,opacity:0},{x:0,y:0,rotation:%s,scale:1,opacity:1,duration:.42,ease:"power2.out"},%.3f);'
                               % (pid, giro * 2 or -3, giro, t0))
            else:
                self.tl.append('tl.fromTo("#%s-mov",{x:%d,y:%d,rotation:%s,scale:1.1,opacity:0},{x:0,y:0,rotation:%s,scale:1,opacity:1,duration:%.2f,'
                               'ease:"power3.out"},%.3f);' % (pid, dx, dy, giro + (5 if giro >= 0 else -5), giro, ENTRA, t0))
            if sfx:
                self.sfx.append((round(self.ini + t0 + ENTRA * 0.55, 3), sfx))
        self.piezas.append({"id": pid, "t0": t0, "giro": giro, "velo": velo})
        return pid

    def cerrar(self):
        P = self.piezas
        for i, p in enumerate(P):
            if p["velo"] and i + VISIBLES < len(P):
                self.tl.append('tl.fromTo("#%s-velo",{opacity:0},{opacity:.5,duration:.45,ease:"power1.out"},%.3f);' % (p["id"], P[i + VISIBLES]["t0"] + 0.1))
        if self.barrer:
            t = round(self.fin - self.ini - 0.46, 3)
            if t > 0.2:
                for i, p in enumerate(P):
                    self.tl.append('tl.fromTo("#%s-mov",{x:0,y:0,rotation:%s},{x:%d,y:%d,rotation:%s,duration:.42,ease:"power2.in",immediateRender:false},%.3f);'
                                   % (p["id"], p["giro"], self.barrido, 30 + 12 * (i % 3), p["giro"] - 9, t + 0.012 * i))
                for sel in self.extra:
                    self.tl.append('tl.fromTo("%s",{x:0},{x:%d,duration:.42,ease:"power2.in",immediateRender:false},%.3f);' % (sel, self.barrido, t))
                self.sfx.append((round(self.fin - 0.34, 3), "whoosh"))
        return ('<template>\n<style>%s</style>\n<div id="root" data-composition-id="%s" data-width="%d" data-height="%d">\n%s\n</div>\n'
                '<script>\n(function(){\nconst tl = gsap.timeline({paused:true});\n%s\nwindow.__timelines["%s"] = tl;\n})();\n</script>\n</template>\n'
                % (self.css, self.id, self.ancho, self.alto, "\n".join(self.html), "\n".join(self.tl), self.id))


def colores(E):
    c = E.get("colores") or {}
    return {"mesa": c.get("bg") or "#1E130E", "mesa2": c.get("fondo_acto2") or "#0F0A07", "papel": c.get("ink") or "#F6F2E8", "papel2": "#E9E1CF",
            "tinta": c.get("tinta_acento") or "#1A1208", "acento": c.get("a1") or "#D9A66B", "gris": c.get("a2") or "#958E86", "cafe": c.get("a3") or "#856441"}


def enlazar(src, dst):
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    if os.path.lexists(dst):
        os.remove(dst)
    try:
        os.link(src, dst)
    except OSError:
        shutil.copy2(src, dst)


def VD_mmss(t):
    return "%d:%02d" % (int(t) // 60, int(t) % 60)


def gsap_local(P):
    """GSAP del repositorio en el proyecto P (assets/vendor/gsap.min.js) → la etiqueta que lo carga. El render no llama a la
    red: ningún proyecto de la mesa (vertical o 16:9) trae un <script> de un CDN."""
    enlazar(GSAP_JS, os.path.join(P, "assets", "vendor", "gsap.min.js"))
    return '<script src="assets/vendor/gsap.min.js"></script>'


def hf(P, *args, timeout=3600):
    return subprocess.run(HF + list(args), cwd=P, capture_output=True, text=True, timeout=timeout)


# ---------- el render de HyperFrames: un proceso y un límite de tiempo ----------
def limite_render(dur_s):
    """Cuánto puede tardar un render antes de darlo por colgado (segundos): proporcional a lo que dura el video
    (RENDER_LIMITE_BASE_S + RENDER_LIMITE_POR_S por segundo). MESA_RENDER_LIMITE_S lo fija a mano (una máquina lenta)."""
    env = os.environ.get("MESA_RENDER_LIMITE_S")
    if env:
        try:
            return max(1.0, float(env))
        except ValueError:
            avisar("MESA_RENDER_LIMITE_S=%r no es un número de segundos: vale el límite por duración" % env)
    return RENDER_LIMITE_BASE_S + RENDER_LIMITE_POR_S * max(0.0, float(dur_s or 0))


def texto_limite(que, limite, dur_s, log):
    """El mensaje de un render que pasó su límite: qué se detuvo, cuánto se le dio y qué hacer."""
    return ("%s pasó su límite de %s (%.0f s para %.1f s de video; lo normal es ≈ 1.6× la duración) y se detuvo. Mira %s; si la máquina "
            "de verdad va así de lenta, vuelve a correrlo con MESA_RENDER_LIMITE_S=<segundos>" % (que, VD_mmss(limite), limite, dur_s, rel(log)))


def lanzar_render(P, args, log):
    """`hyperframes render` en el proyecto P, en su propio grupo de procesos (para poder detenerlo entero) → Popen.
    SIEMPRE con un proceso (--workers 1 va en `args`): con varios el video tiembla."""
    return subprocess.Popen(HF + ["render"] + list(args), cwd=P, stdout=log, stderr=subprocess.STDOUT, start_new_session=True)


def detener_render(pr):
    """Termina un render y todo lo que lanzó (npx → node → Chrome → ffmpeg): si queda vivo, sostiene el candado global de
    HyperFrames y el siguiente render se queda en fila."""
    for senal in (signal.SIGTERM, signal.SIGKILL):
        try:
            os.killpg(pr.pid, senal)
        except OSError:
            break   # ya no queda nadie en el grupo
        try:
            pr.wait(timeout=8)
        except subprocess.TimeoutExpired:
            pass
    if pr.poll() is None:
        pr.kill()
        pr.wait()


RE_RED_RENDER = re.compile(r"Fetched \d+ font face\(s\) for \"([^\"]+)\" from Google Fonts")


def descargas_del_render(ruta_log):
    """Regla 4 (cero dependencias externas en lo que se renderiza): las familias que HyperFrames bajó de Google Fonts en ese
    render. HyperFrames sustituye las fuentes de sistema por una suya («Georgia» → EB Garamond, «Arial» → Inter…) y, si no
    la tiene, la descarga: un `font-family` con un nombre de sistema en lo que se renderiza hace que el render toque la red
    (19 renders de la mesa bajaron EB Garamond por un `Georgia` de respaldo; ola I, 2026-11-30)."""
    try:
        with open(ruta_log, encoding="utf-8", errors="ignore") as fh:
            return sorted(set(RE_RED_RENDER.findall(fh.read())))
    except OSError:
        return []


def render_hf(P, args, limite, ruta_log):
    """Un render con límite de tiempo → (código de salida, vencido). Si pasa `limite` segundos se detiene con todos sus
    procesos y devuelve (None, True); el registro queda en `ruta_log`."""
    with open(ruta_log, "w") as log:
        pr = lanzar_render(P, args, log)
        try:
            return pr.wait(timeout=limite), False
        except subprocess.TimeoutExpired:
            return None, True
        finally:
            if pr.poll() is None:   # venció, o se interrumpió a mano: no queda huérfano
                detener_render(pr)
            for familia in descargas_del_render(ruta_log):
                print("AVISO regla 4: el render bajó la fuente «%s» de Google Fonts (un `font-family` con un nombre de sistema en lo que se "
                      "renderiza): las familias van solo de design/fonts/ con respaldo genérico (serif, sans-serif, monospace)" % familia)


def hoja_de(ctx, mesas):
    es, offs = ctx["es"], ctx["offs"]
    L = ["# Hoja de golpes\n", "Cada fila es una oración de la voz y lo que entra en pantalla con ella.\n"]
    cap = None
    for M in mesas:
        if M["cap"] != cap:
            cap = M["cap"]
            c = next(c for c in ctx["caps"] if c["numero"] == cap)
            L.append("\n## Capítulo %d%s\n\n| Tiempo | La voz dice | Entra en pantalla |\n|---|---|---|" % (cap, " · " + c["titulo"] if c["titulo"] else ""))
        if M["clase"] in PROPIAS:
            L.append("| %s | (sin voz) | %s |" % (VD_mmss(M["ini"]), "Rótulo del capítulo" if M["clase"] == "capitulo" else "Cierre y «Suscríbete»"))
            continue
        ev = eventos_de(ctx, M)
        for i in M["idx"]:
            for sg in segmentos(es[i]):
                if not (sg.get("texto") or "").strip():
                    continue
                a, b = offs[i] + sg["t"], offs[i] + sg["hasta"]
                gs = [g for g in M["golpes"] if a - 0.6 <= g["_t"] < b]
                txt = "; ".join("**%s**: %s" % (g["tipo"], resumen_golpe(g)) for g in gs)
                if not txt:
                    dentro = [e for e in ev if a - 0.6 <= e[0] < b]
                    if any(e[1] == "tablero" for e in dentro):
                        txt = "un paso de la animación ya hecha (%s)" % es[i]["tipo"]
                    elif any(e[1] == "maqueta" for e in dentro):
                        txt = ""
                    elif dentro:
                        txt = "sigue el subrayado o la lista de la pieza anterior"
                txt = "; ".join(x for x in (txt, resumen_maqueta(ctx, M, a - 0.6, b)) if x)
                L.append("| %s | %s | %s |" % (VD_mmss(a), sg["texto"].replace("|", "/"), txt or "—"))
    return "\n".join(L) + "\n"


def _hasta(txt, n=70):
    """Un texto para la hoja: si se corta, lo dice con «…» (quien la lee no debe tomar el corte de la hoja por uno de la pantalla)."""
    txt = str(txt or "")
    return txt if len(txt) <= n else txt[:n].rsplit(" ", 1)[0] + "…"


def resumen_golpe(g):
    t = g["tipo"]
    if g.get("_acto"):   # el chip de acto que pone el motor (vertical)
        return " · ".join(str(x) for x in (g.get("nombre"), g.get("kicker"), g.get("rol")) if x)
    if t == "barra":     # m323: el rótulo y cada barra con su valor (antes la hoja decía «barra:» vacía)
        bs = [b for b in g.get("barras") or [] if isinstance(b, dict)]
        return "%s%s" % ("%s: " % g["titulo"] if g.get("titulo") else "",
                         "; ".join("%s %s" % (b.get("etiqueta") or "", b.get("texto") or b.get("valor") or "") for b in bs))
    if t == "foto":
        return "%s («%s»)" % (g.get("foto"), g.get("pie"))
    if t == "recorte":
        return "%s, %s: %s" % (g.get("medio"), g.get("fecha"), _hasta(g.get("titular") or g.get("extracto")))
    if t == "documento":
        return g.get("titulo") or g.get("pagina") or ""
    if t == "persona":
        return "%s (%s)" % (g.get("persona"), g.get("cargo") or "")
    if t == "institucion":
        return g.get("nombre") or ""
    if t == "lugar":
        return g.get("rotulo") or g.get("depto") or " → ".join(p.get("nombre", "") for p in g.get("puntos") or [])
    if t == "fecha":
        # como se lee en pantalla, de arriba abajo: el calendario lleva el mes arriba, el día y el año; la otra, lo chico sobre lo grande
        cal = g.get("estilo") == "calendario"
        return ("(calendario) " if cal else "") + " / ".join(str(x) for x in ((g.get("arriba"), g.get("grande"), g.get("chico")) if cal else (g.get("chico"), g.get("grande"))) if x)
    if t == "cifra":
        return "%s %s" % (g.get("valor"), g.get("rotulo"))
    if t == "lista":
        return ", ".join(it.get("texto", "") for it in g.get("items") or [])
    if t == "regla":
        return "%s–%s: %s" % (g.get("desde"), g.get("hasta"), "; ".join("%s %s" % (q.get("anio"), q.get("texto") or "") for q in g.get("marcas") or [] if isinstance(q, dict)))
    if t == "modulo":
        return "%s %s" % (g.get("modulo"), json.dumps({c: v for c, v in (g.get("datos") or {}).items() if not c.endswith("_dice")}, ensure_ascii=False)[:60])
    if t == "etapas":
        return "en %s (%d etapas)" % (g.get("hoy"), len(g.get("etapas") or PROCESO_PENAL))
    if t == "cambio":
        pre, quita, pone, suf = diferencia(g.get("antes"), g.get("despues"))
        return "%s: «%s» → «%s»" % (g.get("titulo") or "documento", quita, pone)
    if t == "trayectoria":
        return "%s: %s" % (g.get("persona"), " → ".join("%s %s" % (c.get("anio") or "", c.get("cargo") or "") for c in g.get("cargos") or [] if isinstance(c, dict)))
    if t == "hilo":
        return "%s → %s%s" % (g.get("de"), g.get("a"), " («%s»)" % g["texto"] if g.get("texto") else "")
    if t == "luz":
        return "sobre %s" % g.get("a")
    return _hasta(g.get("texto"))


DOC_ANCHOS = {"pagina": 1040, "portada": 640, "portada_h": 600, "tab": (44, 700)}


def doc_de(ctx, g):
    """Lo que hace falta para dibujar un documento: la imagen de la página, el recorte que se ve y los renglones a subrayar."""
    trabajo = ctx["trabajo"]
    DW = dict(DOC_ANCHOS, **(ctx.get("doc") or {}))   # los anchos del formato (16:9 por defecto)
    if g.get("pagina"):
        PG = leer(os.path.join(trabajo, "paginas.json"))[g["pagina"]]
        # m333: la imagen que guardó `historia.py pagina` va con sus `lineas` (en un pliego, la media hoja de la frase):
        # rasterizar otra vez la url daba la hoja entera y el subrayado caía fuera de su renglón
        img = None if os.path.isfile(os.path.join(trabajo, PG.get("archivo") or "")) or not PG.get("url") else \
            pagina_png(trabajo, PG["url"], int(PG.get("pagina") or 1))
        if not img:
            arch = os.path.join(trabajo, PG["archivo"])
            r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=width,height", "-of", "csv=p=0", arch], capture_output=True, text=True).stdout.strip().split(",")
            img = (PG["archivo"], int(r[0]), int(r[1]))
        L = PG.get("lineas") or []
        y0 = max(0.0, min(l[1] for l in L) - 0.12) if L else 0.1
        y1 = min(1.0, max(l[1] + l[3] for l in L) + 0.08) if L else 0.45
        x0, x1 = 0.08, 0.92
        w = DW["pagina"]
        k = w / ((x1 - x0) * img[1])
        tit = g.get("titulo") or ""
        tab_h = 40 + DW["tab"][0] * renglones(tit, DW["tab"][0], DW["tab"][1]) + 16   # la pestaña va abajo: la página se alarga para que no tape lo subrayado
        return {"img": img[0], "w": w, "h": int((y1 - y0) * img[2] * k) + tab_h, "k": k, "x0": x0, "y0": y0, "pw": img[1], "ph": img[2], "lineas": L,
                "tab": ((PG.get("fuente") or "")[:60], tit), "frase": PG.get("frase") or ""}
    po = g.get("portada") or {}
    img = pagina_png(trabajo, po.get("url") or "", int(po.get("pagina") or 1))
    if not img:
        return {"img": None, "w": DW["portada"], "h": DW["portada_h"], "k": 1, "x0": 0, "y0": 0, "pw": DW["portada"], "ph": DW["portada_h"], "lineas": [], "tab": (g.get("kicker") or "", g.get("titulo") or ""), "sub": g.get("subtitulo") or ""}
    x0, x1, y0 = 0.09, 0.91, 0.045
    w = DW["portada"]
    k = w / ((x1 - x0) * img[1])
    return {"img": img[0], "w": w, "h": DW["portada_h"], "k": k, "x0": x0, "y0": y0, "pw": img[1], "ph": img[2], "lineas": [], "tab": (g.get("kicker") or "", g.get("titulo") or ""),
            "sub": g.get("subtitulo") or "", "abajo": True}


# ---------- el acento: qué piezas lo llevan (MV13 del vertical: un solo acento al frente a la vez) ----------
CREMA_TIPOS = ("cifra", "termino", "barra")   # las que el motor sabe dibujar sin acento: `"crema": true` en el golpe


def en_acento(g):
    """Lo que una pieza lleva en el color de acento, leído de sus datos (lo mismo que `dibujar` pinta con `$acento`), o "" si no
    lleva nada. Es la regla Noche «acento = una sola cosa» (referencias/diseno/sistema.md) llevada a la mesa:
      cifra      el valor (y sus `cuadros`)             termino   la nota entera (sin `definicion`; con ella es una ficha de papel)
      barra      la barra destacada y su valor          recorte   el subrayado de `resalta`
      documento  el marcador sobre la página (`pagina`; una `portada` no lleva)
      lista      el chip de `acento` o el `lazo`        red       la `etiqueta` «Según…» o una `clave`
    `"crema": true` en una cifra, una nota o una barra la deja sin acento (el motor la dibuja en crema: CREMA_TIPOS). No cuentan
    las marcas chicas que no se leen como acento (los puntos de un mapa del mundo, la línea de crédito de la pestaña de un
    documento) ni el cuadro (kicker, palabra activa del subtítulo), que no son piezas."""
    t = g.get("tipo")
    if g.get("crema") and t in CREMA_TIPOS:
        return ""
    if t == "cifra":
        return "la cifra «%s»" % g.get("valor")
    if t == "termino" and not g.get("definicion"):
        return "la nota «%s»" % (g.get("texto") or "")[:40]
    if t == "barra":
        bs = [b for b in g.get("barras") or [] if isinstance(b, dict)]
        b = next((b for b in bs if b.get("acento")), bs[-1] if bs else None)
        return "la barra «%s»" % (b or {}).get("etiqueta") if b else ""
    if t == "recorte" and g.get("resalta") and g["resalta"] in (g.get("extracto") or ""):
        return "el subrayado del recorte"
    if t == "documento" and g.get("pagina"):
        return "el marcador del documento"
    if t == "lista":
        n = len([it for it in g.get("items") or [] if isinstance(it, dict)])
        if isinstance(g.get("lazo"), dict) or (isinstance(g.get("acento"), int) and not isinstance(g.get("acento"), bool) and 0 <= g["acento"] < n):
            return "la lista (su %s)" % ("lazo" if isinstance(g.get("lazo"), dict) else "chip de `acento`")
        return ""
    if t == "red" and (g.get("etiqueta") or any(isinstance(n, dict) and n.get("clave") for n in g.get("nodos") or [])):
        return "la jerarquía (su %s)" % ("etiqueta «%s»" % g["etiqueta"] if g.get("etiqueta") else "clave")
    return ""


def peso_acento(g):
    """Cuánto pesa el acento de una pieza: «dato» (el acento ES la cifra: `cifra`, `barra`), «bloque» (una caja entera en
    acento: la nota, el chip de una lista, la etiqueta o la clave de una jerarquía), «marca» (un trazo de marcador sobre papel:
    el subrayado de un recorte, el marcador de un documento, el lazo de una lista) o "" (no lleva acento)."""
    que = en_acento(g)
    if not que:
        return ""
    t = g.get("tipo")
    if t in ("cifra", "barra"):
        return "dato"
    if t in ("recorte", "documento") or (t == "lista" and "lazo" in que):
        return "marca"
    return "bloque"


def acento_compite(a, b):
    """¿Dos piezas en acento al frente BLOQUEAN (MV13 falla) o solo se avisan? Bloquea cuando una es un dato (cifra o barra) y
    la otra es otro dato o un bloque: con una cifra en pantalla el acento es solo suyo (la regla Noche: la cifra, no la cifra y
    su nota). Lo demás (dos notas, una nota junto a un subrayado, una cifra junto a la frase subrayada de la que sale) solo se
    avisa: así salieron los dos pilotos que el usuario aprobó (Bancafé parte 1 y La Línea parte 3: 9 coincidencias de esas y
    ninguna de dato con bloque), y un gate no rechaza la referencia aprobada."""
    pa, pb = peso_acento(a), peso_acento(b)
    return bool(pa and pb) and "dato" in (pa, pb) and "marca" not in (pa, pb)


def acentos_a_la_vez(piezas, fin):
    """MV13 sobre una mesa ya compuesta: las piezas en acento (`en_acento`) que coinciden AL FRENTE. `piezas` = [{g, t, hasta, k}]
    (t = cuando entra; hasta = cuando se repliega o se va, None = sigue hasta `fin`). Una pieza replegada (su compacta va
    atenuada) ya no cuenta. → [(la que entra, [las que seguían al frente en acento])], una entrada por pieza que entra."""
    ac = sorted(((p, en_acento(p["g"])) for p in piezas), key=lambda x: (x[0]["t"], x[0]["k"]))
    ac = [(p, q) for p, q in ac if q]
    out = []
    for i, (b, _) in enumerate(ac):
        antes = [a for a, _ in ac[:i] if (a["hasta"] if a["hasta"] is not None else fin) > b["t"] + 0.05]
        if antes:
            out.append((b, antes))
    return out


def limpia_rompe_lectura(piezas, b, pide, lead=LEAD):
    """m437: si la pieza `b` llevara `"limpia": true`, lo que sigue al frente se replegaría cuando ella empieza a caer
    (b.t − LEAD). → las piezas que entonces quedarían al frente menos de lo que piden (MV8). `piezas` = [{g, t, hasta, k}] (como
    en `acentos_a_la_vez`); `pide(g, desde, hasta)` = los segundos que la pieza pide al frente (0 si no tiene texto que leer)."""
    t_rep = round(b["t"] - lead, 3)
    out = []
    for p in piezas:
        if p is b or p["g"].get("_ya") or p["t"] >= b["t"] or (p["hasta"] is not None and p["hasta"] <= t_rep + 0.05):
            continue
        quiere = pide(p["g"], p["t"], t_rep)
        if quiere and t_rep - p["t"] < quiere - 0.05:
            out.append(p)
    return out


def arreglo_mv13(grave, rompe):
    """m437: el arreglo que propone MV13. `"limpia": true` en la que entra solo si no deja a nadie bajo MV8 (`rompe`, de
    `limpia_rompe_lectura`); si lo deja, se dice por qué no y queda `crema`."""
    crema = "`\"crema\": true` en la que no es el dato que la voz está diciendo (cifra, nota o barra)" if grave else "`\"crema\": true` (cifra, nota o barra)"
    if rompe:
        limpia = ("(`limpia` no: replegaría %s antes de su tiempo de lectura, MV8)"
                  % " y ".join("el golpe %d" % (p["k"] + 1) for p in rompe))
    else:
        limpia = "`\"limpia\": true` en la que entra (repliega lo anterior)"
    if grave:
        return "Pon %s, %squita el `acento` de la lista, o llévala a otra mesa%s" % (crema, "" if rompe else limpia + ", ", " " + limpia if rompe else "")
    return "Si compiten, deja uno: %s, %so quita el subrayado o el lazo que sobra%s" % (crema, "" if rompe else limpia + ", ", " " + limpia if rompe else "")


GIROS = [-2, 3, -1.5, 2, -3, 1.5, -2.5, 2.5, -1, 3.5, -3.5, 1]


# ---------- la mesa con oficio (2026-11-18): lo que una pieza hace al entrar, según lo que es ----------
MESES_ES = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split()
DIAS_ES = "lunes martes miércoles jueves viernes sábado domingo".split()
MODULOS_DIR = os.path.join(RAIZ, "video", "mesa", "modulos")


def odometro(pid, v, vueltas=2):
    """La cifra que se cuenta como un odómetro: cada dígito es una columna que rueda hasta el suyo (las de la derecha dan
    más vueltas); lo que no es dígito («Q», «,», «%») queda quieto. → (html, [(id de la columna, largo)])."""
    out, cols, k = [], [], 0
    for c in str(v):
        if c not in "0123456789":   # «²» o «³» pasan isdigit() y no son una columna que rueda
            out.append("<span>%s</span>" % esc(c))
            continue
        seq = list(range(10)) * min(vueltas, k) + list(range(int(c) + 1))
        cid = "%s-o%d" % (pid, k)
        # cada dígito declara su capa intencional: los que no están en la ventana quedan recortados por `.odo`, pero para
        # `hyperframes check` siguen «debajo» de lo que haya detrás (el clip de una maqueta 3D: 12 errores text_occluded
        # en video-fixture-maqueta); la marca no se hereda del contenedor de la pieza
        out.append('<span class="odo"><b id="%s">%s</b></span>' % (cid, "".join("<i data-layout-allow-occlusion>%d</i>" % d for d in seq)))
        cols.append((cid, len(seq)))
        k += 1
    return "".join(out), cols


def rodar(m, cols, t, dur):
    for cid, L in cols:
        if L > 1:
            m.tl.append('tl.fromTo("#%s",{yPercent:0},{yPercent:%.4f,duration:%.2f,ease:"power3.out"},%.3f);' % (cid, -100.0 * (L - 1) / L, dur, m.loc(t)))


def odometro_cabe(v):
    """¿La cifra se puede contar como odómetro? Un número con ≤ 7 dígitos y a lo más un prefijo o sufijo corto."""
    return bool(re.match(r"^[^0-9]{0,3}[0-9][0-9,.]*[^0-9]{0,4}$", str(v or ""))) and sum(c in "0123456789" for c in str(v)) <= 7


FECHA_B_PX, FECHA_B_MIN_PX, FECHA_CAR, FECHA_BORDE_PX = 170, 64, 0.5, 82   # m798: la letra del `grande` de una fecha, lo mínimo, el ancho de una letra (em) y lo que no es texto


def tecleado(pid, txt):
    """El texto letra por letra (la máquina de escribir): cada letra es un span que se enciende en su tiempo → (html, letras)."""
    return "".join('<span id="%s-t%d" class="tec">%s</span>' % (pid, j, esc(c) if c != " " else "&nbsp;") for j, c in enumerate(str(txt or ""))), len(str(txt or ""))


def teclear(m, pid, n, t, ya=False, paso=0.06):
    if ya:   # ya puesta (el cuadro 0, el bucle): el texto entero
        m.tl.append('tl.set("#%s .tec",{opacity:1},0);' % pid)
        return
    for j in range(n):
        m.tl.append('tl.set("#%s-t%d",{opacity:1},%.3f);' % (pid, j, m.loc(t + j * paso)))
    m.sfx.append((round(t, 3), "teclas"))
    if n * paso >= 0.42:
        m.sfx.append((round(t + n * paso + 0.05, 3), "campanilla"))


def sello_sobre(m, g, x, y, w, h, T, t_de):
    """El sello de atribución («SEGÚN SU VIDEO», «NUNCA SE PROBÓ»): golpea sobre la pieza cuando la voz lo pide (`sello_dice`)
    y se queda. La atribución se ve, no solo se oye. Vive DENTRO de su pieza (montado sobre el filo de abajo, a la derecha):
    se mueve, se repliega y se va con ella, y lo que cae después lo tapa como a un papel (antes flotaba suelto: tapaba
    nombres y, si la pieza se replegaba antes del golpe, quedaba solo sobre los subtítulos)."""
    txt = (g.get("sello") or "").strip()
    if not txt:
        return
    pid = "%s-p%d" % (m.id, m.k)
    sid = "%s-s%d" % (m.id, m.k)
    ts = max(T + 0.45, t_de(g.get("sello_dice"), T + 0.7))
    hasta = getattr(m, "hasta", None)
    if hasta is not None and ts > hasta - 0.5:   # la pieza se repliega antes de la palabra: el sello golpea antes, o no golpea
        ts = hasta - 0.6
        if ts < T + 0.45:
            return
    px = 62 if len(txt) <= 16 else 50
    sw = (len(txt) * px * 0.5 + 60) * m.f
    top = int(h * m.f - px * 0.45 * m.f)
    y1 = getattr(m, "y1", None)
    if y1 and y + top + px * 1.25 * m.f > y1:   # el filo de abajo cae sobre los subtítulos: el sello se monta en el de arriba
        top = int(-px * 0.7 * m.f)
    # m435: el sello tapa a propósito el filo de su pieza (la nota «Un nombre» bajo «SIN NOMBRE»): marcado como capa intencional
    html = '<div id="%s" class="sello cond" style="left:%dpx;top:%dpx;font-size:%dpx;z-index:5" data-layout-allow-occlusion>%s</div>' % (
        sid, max(0, int(w * m.f - sw + 24 * m.f)), top, int(px * m.f), esc(txt))
    for k in range(len(m.html) - 1, -1, -1):
        if m.html[k].startswith('<div id="%s"' % pid) and m.html[k].endswith("</div></div>"):
            m.html[k] = m.html[k][:-len("</div></div>")] + html + "</div></div>"   # dentro de #pid-mov, después de la pila
            break
    else:
        return
    m.tl.append('tl.fromTo("#%s",{opacity:0,scale:2.1,rotation:-11},{opacity:.95,scale:1,rotation:-11,duration:.16,ease:"power4.in"},%.3f);' % (sid, m.loc(ts)))
    m.sfx.append((round(ts + 0.14, 3), "sello"))


def escaner_sobre(m, x, y, w, h, t):
    """Una luz de escáner recorre el papel UNA vez (de arriba abajo) y termina cuando empieza el marcador (t)."""
    eid = "%s-e%d" % (m.id, m.k)
    m.html.append('<div id="%s" class="pz escaner" style="left:%dpx;top:%dpx;width:%dpx;z-index:%d" data-layout-ignore></div>'
                  % (eid, x - 20, y - 50, int(w * m.f) + 40, 45 + m.k))
    m.tl.append('tl.fromTo("#%s",{y:0,opacity:0},{y:%d,opacity:1,duration:.8,ease:"none"},%.3f);' % (eid, int(h * m.f), m.loc(t - 0.85)))
    m.tl.append('tl.to("#%s",{opacity:0,duration:.12},%.3f);' % (eid, m.loc(t - 0.05)))
    m.sfx.append((round(t - 0.85, 3), "escaner"))
    m.extra.append("#" + eid)


def paginas_calendario(desde, hasta):
    """Las hojas que pasa el calendario (`desde` → la fecha de la pieza, ISO «AAAA-MM[-DD]»): [(arriba, grande, chico)] de la
    primera hasta la anterior a la de la pieza. Con más de 12 meses de por medio, salta (ningún video pasa 40 hojas)."""
    def iso(s):
        p = [int(x) for x in re.findall(r"\d+", str(s or ""))[:3]]
        return p if len(p) >= 2 and 1 <= p[1] <= 12 else None
    a, b = iso(desde), iso(hasta)
    if not a or not b:
        return []
    if (a[0], a[1]) == (b[0], b[1]):   # m428: el mismo mes con días distintos pasa una sola hoja (la de `desde`)
        if len(a) >= 3 and len(b) >= 3 and a[2] < b[2]:
            import datetime
            try:
                dia = DIAS_ES[datetime.date(a[0], a[1], a[2]).weekday()]
            except ValueError:
                dia = ""
            return [("%s %d" % (MESES_ES[a[1] - 1], a[0]), str(a[2]), dia)]
        return []
    if (a[0], a[1]) > (b[0], b[1]):
        return []
    hojas = []
    if len(a) >= 3:
        import datetime
        try:
            dia = DIAS_ES[datetime.date(a[0], a[1], a[2]).weekday()]
        except ValueError:
            dia = ""
        hojas.append(("%s %d" % (MESES_ES[a[1] - 1], a[0]), str(a[2]), dia))
    else:
        hojas.append(("%d" % a[0], MESES_ES[a[1] - 1][:3], ""))
    y_, mo = a[0], a[1]
    medio = []
    while True:
        mo += 1
        if mo > 12:
            y_, mo = y_ + 1, 1
        if (y_, mo) >= (b[0], b[1]):
            break
        medio.append(("%d" % y_, MESES_ES[mo - 1][:3], ""))
    if len(medio) > 12:
        medio = medio[:4] + medio[-8:]
    return hojas + medio


# ---------- 3b · piezas para explicar (2026-11-18) ----------
PROCESO_PENAL = ["Denuncia", "Investigación del MP", "Primera declaración", "Ligado a proceso", "Acusación", "Etapa intermedia", "Juicio", "Sentencia"]
PUNTOS_MAX = 2000
REMATE_S = 1.0   # usuario 2026-11-18: lo que se anima por pasos (revelar, marcar) termina ≥ 1 s antes de que la pieza se vaya


def ventana_anim(m, t0, dur, minimo=0.5):
    """¿Cabe una animación que empieza en t0 (s del video) y dura `dur` antes de que su pieza se vaya (repliegue o fin de la
    mesa), con REMATE_S de margen? → la duración que cabe (dur, o menos si se acelera hasta `minimo`) o None: no se hace
    («no ir marcando el texto si no se va a poder terminar de marcar completo»)."""
    fin = getattr(m, "hasta", None)
    fin = m.fin if fin is None else fin
    cabe = fin - REMATE_S - t0
    return dur if cabe >= dur else round(cabe, 3) if cabe >= minimo else None


MINIATURAS_MAX = 2   # 3c: miniaturas 3D por video (lienzos WebGL; la novedad, no el relleno)


def cada100_de(g):
    """`cada100`: cuántas de cien figuras se encienden (1–99) o None."""
    v = g.get("cada100")
    return v if isinstance(v, int) and not isinstance(v, bool) and 1 <= v <= 99 else None


def puntos_de(g):
    """`puntos` {cada, rotulo}: la cifra partida en unidades que se ven → (cuántos puntos, rótulo) o None (si no da un
    número entero de puntos entre 10 y PUNTOS_MAX)."""
    p = g.get("puntos")
    if not isinstance(p, dict) or not p.get("cada"):
        return None
    try:
        total = float(g["cuenta"]) if isinstance(g.get("cuenta"), (int, float)) and not isinstance(g.get("cuenta"), bool) else \
            float(re.sub(r"[^\d.]", "", str(g.get("total") or g.get("valor") or "").replace(",", "")) or "nan")
        n = total / float(p["cada"])
    except (TypeError, ValueError, ZeroDivisionError):
        return None
    if n != n or abs(n - round(n)) > 0.01 * max(1.0, n) or not 10 <= round(n) <= PUNTOS_MAX:
        return None
    return int(round(n)), str(p.get("rotulo") or "")


def diferencia(antes, despues):
    """Lo que cambió entre dos frases, por palabras → (prefijo, quitado, puesto, sufijo)."""
    a, b = str(antes or "").split(), str(despues or "").split()
    i = 0
    while i < min(len(a), len(b)) and a[i] == b[i]:
        i += 1
    j = 0
    while j < min(len(a), len(b)) - i and a[-1 - j] == b[-1 - j]:
        j += 1
    return " ".join(a[:i]), " ".join(a[i:len(a) - j]), " ".join(b[i:len(b) - j]), " ".join(a[len(a) - j:]) if j else ""


def retrato_html(F, ret, lado):
    """El retrato de alguien del elenco (con su foco si lo tiene) recortado a un cuadrado de `lado` px → <img> o ""."""
    if not ret or not ret.get("foto"):
        return ""
    rr = next((r for r in F.values() if r.get("archivo") == ret["foto"]), {})
    tw, th = (rr.get("tamano") or [800, 800])[:2]
    fo = ret.get("foco") or {}
    if fo and "x" in fo:
        s = lado / max(1.0, fo["w"] * tw * 1.9)
        ix, iy = lado / 2 - (fo["x"] + fo["w"] / 2) * tw * s, lado / 2 - (fo["y"] + fo["h"] / 2) * th * s
    else:
        s = max(lado / tw, lado / th)
        ix, iy = (lado - tw * s) / 2, (lado - th * s) / 2
    return '<img src="assets/%s" style="left:%.0fpx;top:%.0fpx;width:%.0fpx" alt="">' % (ret["foto"], ix, iy, tw * s)


def modulos():
    """El catálogo de módulos de la mesa (video/mesa/modulos/catalogo.json, lo escribe scripts/mesa_modulo.py) → {id: ficha}."""
    f = os.path.join(MODULOS_DIR, "catalogo.json")
    try:
        return {x["id"]: x for x in leer(f).get("modulos") or [] if isinstance(x, dict) and x.get("id")}
    except (OSError, ValueError, KeyError, TypeError):
        return {}


def pasos_sonido(sn, datos):
    """m393: los desfases (s) en que suena un sonido de la ficha de un módulo. Sin `por`, uno: [0]. Con `por` (un parámetro:
    una lista → su largo, un número → su entero), uno por cada elemento: el primero en 0 y los demás cada `paso` s, o con
    `reparte` (s) divididos entre todos y acotados a [`paso_min`, `paso_max`] (como el módulo reparte sus tiempos); `max`
    tope de repeticiones (el que el módulo dibuja). Un dato que falta o no cuenta → ningún sonido."""
    por = sn.get("por")
    if not por:
        return [0.0]
    v = (datos or {}).get(por)
    if isinstance(v, bool):
        return []
    try:
        n = len(v) if isinstance(v, (list, tuple, dict)) else int(round(float(v)))
    except (TypeError, ValueError):
        return []
    n = max(0, min(n, int(sn.get("max") or 60)))
    if not n:
        return []
    if sn.get("reparte") is not None:
        paso = float(sn["reparte"]) / n
        paso = max(float(sn.get("paso_min") or 0.0), min(float(sn.get("paso_max") or paso), paso))
    else:
        paso = float(sn.get("paso") or 0.25)
    return [round(j * paso, 3) for j in range(n)]


def modulo_js(mid):
    with open(os.path.join(MODULOS_DIR, "%s.js" % mid), encoding="utf-8") as fh:
        return fh.read()


def dibujar(ctx, m, g, x, y, w, h, ex, k, F, usados):
    """Una pieza del plano → su HTML dentro de la mesa `m` (y sus animaciones propias)."""
    t, T = g["tipo"], g["_t"]
    C = ctx["C"]
    giro = g.get("giro", GIROS[k % len(GIROS)])
    ya = bool(g.get("_ya"))
    pid = "%s-p%d" % (m.id, m.k + 1)
    S = ctx["es"][g["_i"]]
    o = ctx["offs"][g["_i"]]

    def t_de(frase, por=None):
        r = buscar(S, frase or "", 0)
        return round(o + S["palabras"][r[1]]["start"], 3) if r else por

    def fin_de(frase, por=None):
        r = buscar(S, frase or "", 0)
        return round(o + S["palabras"][r[2]]["end"], 3) if r else por
    if t == "foto":
        r = F[g["foto"]]
        usados.add(r["archivo"])
        rc, hi, wi = ex["rc"], ex["hi"], w - 28
        tw, th = (r.get("tamano") or [1600, 1000])[:2]
        cw, ch = tw * rc[2], th * rc[3]
        s = max(wi / cw, hi / ch)
        fx, fy = (g.get("pos") or [0.5, 0.4])[:2]
        ix = -(rc[0] * tw * s) - max(0, cw * s - wi) * fx
        iy = -(rc[1] * th * s) - max(0, ch * s - hi) * fy
        cred = (r.get("credito") or "") + (" · %s" % str(r["fecha"])[:4] if r.get("fecha") and str(r["fecha"])[:4] not in (g.get("pie") or "") else "")
        d_rev = ventana_anim(m, T + 0.2, 2.2, 0.9) if g.get("revela") and not ya else None
        pol = d_rev is not None   # la polaroid que se revela mientras la voz habla de ella (solo si termina de revelarse)
        dentro = ('<div class="foto%s"><div class="im" style="width:%dpx;height:%dpx"><img id="%s-img" src="assets/%s" style="left:%.0fpx;top:%.0fpx;width:%.0fpx;height:%.0fpx" alt="">%s</div>'
                  '<div class="pie"><b>%s</b><span data-layout-ignore>%s</span></div></div>'
                  % (" pol" if pol else "", wi, hi, pid, r["archivo"], ix, iy, tw * s, th * s, '<i id="%s-lc" class="leche"></i>' % pid if pol else "",
                     esc(g.get("pie")), esc(cred)))
        lp = g.get("lupa") if isinstance(g.get("lupa"), dict) else None
        m.pieza(T, x, y, w, max(-1.0, min(1.0, giro)) if lp else giro, dentro, sfx="polaroid" if pol else SONIDO["foto"], ya=ya)
        if pol:
            m.tl.append('tl.fromTo("#%s-img",{filter:"brightness(1.9) contrast(0.3) sepia(0.9) blur(3px)"},{filter:"brightness(1) contrast(1) sepia(0) blur(0px)",duration:%.2f,ease:"power1.out"},%.3f);'
                        % (pid, d_rev, m.loc(T + 0.2)))
            m.tl.append('tl.fromTo("#%s-lc",{opacity:1},{opacity:0,duration:%.2f,ease:"power1.in"},%.3f);' % (pid, d_rev * 0.86, m.loc(T + 0.2)))
        if lp and not ya:   # la lupa: una pieza que se posa sobre un detalle de la foto y lo agranda (la cámara no se mueve)
            R, z = 118, max(1.5, min(4.0, float(lp.get("zoom") or 2.2)))
            px_, py_ = max(0.08, min(0.92, float(lp.get("x", 0.5)))) * wi, max(0.08, min(0.92, float(lp.get("y", 0.4)))) * hi
            cx, cy = x + (14 + px_) * m.f, y + (14 + py_) * m.f
            lid = "%s-lupa" % pid
            tl_ = max(T + 0.6, t_de(lp.get("dice"), T + 0.9))
            m.html.append('<div id="%s" class="pz" style="left:%dpx;top:%dpx;z-index:%d" data-layout-ignore><div style="zoom:%.3f;position:relative;width:%dpx;height:%dpx">'
                          '<div class="lente-mango" style="left:%dpx;top:%dpx"></div><div class="lente" style="left:0;top:0;width:%dpx;height:%dpx">'
                          '<img src="assets/%s" style="left:%.0fpx;top:%.0fpx;width:%.0fpx;height:%.0fpx" alt=""></div></div></div>'
                          % (lid, cx - (R + 10) * m.f, cy - (R + 10) * m.f, 50 + m.k, m.f, 2 * R + 20, 2 * R + 20, int(R * 1.68), int(R * 1.68), 2 * R, 2 * R,
                             r["archivo"], R - (px_ - ix) * z, R - (py_ - iy) * z, tw * s * z, th * s * z))
            m.tl.append('tl.fromTo("#%s",{x:90,y:130,opacity:0},{x:0,y:0,opacity:1,duration:.5,ease:"power3.out"},%.3f);' % (lid, m.loc(tl_)))
            m.sfx.append((round(tl_, 3), "foco"))
            m.extra.append("#" + lid)
    elif t == "recorte":
        ext = g.get("extracto") or ""
        if g.get("resalta") and g["resalta"] in ext:
            a, b = ext.split(g["resalta"], 1)
            cuerpo = "«%s<span id=\"%s-hl\" class=\"hl\">%s</span>%s»" % (esc(a), pid, esc(g["resalta"]), esc(b))
        else:
            cuerpo = "«%s»" % esc(ext)
        dentro = ('<div class="recorte"><div class="cab"><div class="m cond">%s</div><div class="d" data-layout-ignore>%s</div></div>%s%s</div>'
                  % (esc(g.get("medio")), esc(g.get("fecha")), '<div class="t cond">%s</div>' % esc(g["titular"]) if g.get("titular") else "",
                     '<div class="x">%s</div>' % cuerpo if ext else ""))
        m.pieza(T, x, y, w, giro, dentro, sfx=SONIDO["recorte"], ya=ya)
        if g.get("resalta") and g["resalta"] in ext:
            t0 = max(T + 0.35, t_de(g.get("resalta_dice"), T + 0.5))
            if g.get("escanea") and not ya:   # la luz del escáner pasa una vez y deja el marcador
                t0 = max(t0, T + 1.0)
                escaner_sobre(m, x, y, w, h, t0)
            t1 = max(t0 + 0.8, fin_de(g.get("resalta_dice"), t0 + 1.4))
            d_hl = ventana_anim(m, t0, min(t1 - t0, 2.4)) if not ya else min(t1 - t0, 2.4)
            if d_hl:   # sin tiempo para terminar de marcar, no se marca
                m.tl.append('tl.fromTo("#%s-hl",{backgroundSize:"0%% 100%%"},{backgroundSize:"100%% 100%%",duration:%.2f,ease:"none"},%.3f);' % (pid, d_hl, m.loc(t0)))
                m.sfx.append((t0, "marcador"))
        elif g.get("escanea") and not ya:
            escaner_sobre(m, x, y, w, h, T + 1.05)
    elif t in ("persona", "institucion") or (t == "termino" and g.get("definicion")):
        if t == "persona":
            kicker, nombre, rol = g.get("kicker") or "", g.get("persona") or "", g.get("cargo") or ""
            ret = ex.get("ret")
            if ret and not kicker:
                kicker = ""
        elif t == "institucion":
            kicker, nombre, rol, ret = g.get("kicker") or "", g.get("nombre") or "", g.get("rol") or "", None
        else:
            kicker, nombre, rol, ret = g.get("kicker") or "Para entender", g.get("texto") or "", g.get("definicion") or "", None
        cuerpo = ('%s<div class="n cond" style="font-size:%dpx">%s</div>%s%s' % (
            '<div class="k mono">%s</div>' % esc(kicker) if kicker else "", ex.get("px", 78), esc(nombre), '<div class="r">%s</div>' % esc(rol) if rol else "",
            '<div class="f" data-layout-ignore>%s</div>' % esc(g["fuente"]) if g.get("fuente") else ""))
        if ret:
            usados.add(ret["foto"])
            fo = ret.get("foco") or {}
            rr = next((r for r in F.values() if r.get("archivo") == ret["foto"]), {})
            tw, th = (rr.get("tamano") or [800, 800])[:2]
            if fo and "x" in fo:
                s = 210 / max(1.0, fo["w"] * tw * 1.9)
                ix, iy = 105 - (fo["x"] + fo["w"] / 2) * tw * s, 110 - (fo["y"] + fo["h"] / 2) * th * s
            else:
                s = max(210 / tw, 250 / th)
                ix, iy = (210 - tw * s) / 2, (250 - th * s) / 2
            dentro = ('<div class="ficha per"><div class="ret"><img src="assets/%s" style="left:%.0fpx;top:%.0fpx;width:%.0fpx" alt=""></div><div>%s</div></div>'
                      % (ret["foto"], ix, iy, tw * s, cuerpo))
        else:
            dentro = '<div class="ficha">%s</div>' % cuerpo
        voltea = t == "persona" and g.get("voltea") and not ya
        if voltea:   # la ficha llega boca abajo (quién es, escrito a mano) y se voltea a la cara cuando la voz dice el nombre
            dorso = '<div class="dorso">%s<div class="mano">%s</div>%s</div>' % (
                '<div class="k mono">%s</div>' % esc(kicker) if kicker else "", esc(nombre), '<div class="mano2">%s</div>' % esc(rol) if rol else "")
            dentro = '<div id="%s-fl" class="flip"><div class="cara">%s</div>%s</div>' % (pid, dentro, dorso)
        m.pieza(T, x, y, w, giro, dentro, sfx=SONIDO.get(t, "papel") if not voltea else "papel", ya=ya)
        if voltea:
            tv = max(T + 0.6, t_de(g.get("voltea_dice") or nombre, T + 0.9))
            m.tl.append('tl.fromTo("#%s-fl",{rotationY:180,transformPerspective:2000},{rotationY:360,transformPerspective:2000,duration:.55,ease:"power2.inOut"},%.3f);'
                        % (pid, m.loc(tv)))
            m.sfx.append((round(tv, 3), "roce"))
    elif t == "lugar":
        if g.get("mapa") == "guatemala":
            D = deptos()
            k_ = VD._plano(g.get("depto") or "")
            sel = next((d for d in D if VD._plano(d[2]) == k_), None) or next((d for d in D if VD._plano(d[2]) == "guatemala"), D[0])
            cx, cy = sel[3]
            dentro = ('<div class="mapa"><svg viewBox="40 40 860 900" width="400" height="418">%s<circle id="%s-on" cx="%.0f" cy="%.0f" r="30" fill="none" stroke="%s" stroke-width="7" opacity="0"/>'
                      '<g id="%s-pin"><circle cx="%.0f" cy="%.0f" r="34" fill="none" stroke="%s" '
                      'stroke-width="9"/><circle cx="%.0f" cy="%.0f" r="13" fill="%s"/></g></svg><div class="cond" style="font-size:40px;padding:12px 4px 2px">%s</div></div>'
                      % ("".join('<path class="%s" d="%s"/>' % ("gt" if d is sel else "tierra", d[0]) for d in D), pid, cx, cy, C["acento"], pid, cx, cy, C["tinta"], cx, cy, C["tinta"],
                         esc(g.get("rotulo") or sel[2])))
            m.pieza(T, x, y, w, giro if abs(giro) <= 3 else 3, dentro, sfx=None, ya=ya)
            m.tl.append('tl.fromTo("#%s-pin",{opacity:0,y:-70},{opacity:1,y:0,duration:.32,ease:"bounce.out"},%.3f);' % (pid, m.loc(T + 0.1)))
            if not ya:   # el alfiler cae y deja una onda
                m.tl.append('tl.fromTo("#%s-on",{attr:{r:30},opacity:1},{attr:{r:170},opacity:0,duration:.8,ease:"power2.out"},%.3f);' % (pid, m.loc(T + 0.4)))
                m.sfx.append((round(T + 0.4, 3), SONIDO["lugar"]))
        else:
            A = ex["A"]
            pts = A["pts"]
            marcas, anim = "", []
            fs = int(max(30, min(50, 50 * A["w"] / 1150.0)))
            cajas = []
            for j, (nombre, px_, py_) in enumerate(pts):
                der = px_ > A["w"] * 0.55
                ancho_t = len(nombre) * fs * 0.5
                tx = px_ + (-22 if der else 22)
                ops = [py_ + fs * 1.35, py_ - fs * 0.6, py_ + fs * 2.3, py_ - fs * 1.5]
                ty = next((y_ for y_ in ops if fs < y_ < A["h"] - 8 and not any(abs(y_ - cy_) < fs and min(tx, tx - ancho_t if der else tx + ancho_t) < cx1 and
                                                                                 max(tx, tx - ancho_t if der else tx + ancho_t) > cx0 for cx0, cx1, cy_ in cajas)), ops[0])
                cajas.append((min(tx, tx - ancho_t if der else tx + ancho_t), max(tx, tx - ancho_t if der else tx + ancho_t), ty))
                marcas += ('<circle id="%s-on%d" cx="%.1f" cy="%.1f" r="14" fill="none" stroke="%s" stroke-width="5" opacity="0"/>'
                           '<g id="%s-pt%d"><circle cx="%.1f" cy="%.1f" r="13" fill="%s" stroke="%s" stroke-width="5"/><text x="%.0f" y="%.0f" font-size="%d" text-anchor="%s">%s</text></g>'
                           % (pid, j, px_, py_, C["acento"], pid, j, px_, py_, C["acento"], C["tinta"], tx, ty, fs, "end" if der else "start", esc(nombre)))
                tj = t_de(nombre, T + 0.25 + 0.5 * j) if j else T
                anim.append((j, max(T + 0.1, tj)))
            ruta = ""
            if g.get("ruta") and len(pts) >= 2:
                d = "M%.1f %.1f" % (pts[0][1], pts[0][2])
                for a, b in zip(pts, pts[1:]):
                    d += " Q%.1f %.1f %.1f %.1f" % ((a[1] + b[1]) / 2, min(a[2], b[2]) - abs(b[1] - a[1]) * 0.22, b[1], b[2])
                ruta = ('<path id="%s-ruta" d="%s" fill="none" stroke="%s" stroke-width="6" stroke-linecap="round" pathLength="100" stroke-dasharray="100 120" stroke-dashoffset="110"/>'
                        % (pid, d, C["tinta"]))
            dentro = ('<div class="mapa"><svg viewBox="0 0 %d %d" width="%d" height="%d"><path class="tierra" d="%s"/><path class="gt" d="%s"/>%s%s</svg></div>'
                      % (A["w"], A["h"], A["w"], A["h"], A["tierra"], A["gt"], ruta, marcas))
            m.pieza(T, x, y, w, max(-1.5, min(1.5, giro)), dentro, sfx=SONIDO["lugar"], ya=ya)
            ult = max(t_ for _, t_ in anim)
            if not ya:   # cada punto deja su onda (el alfiler que cae)
                for j, tj in anim:
                    m.tl.append('tl.fromTo("#%s-on%d",{attr:{r:14},opacity:1},{attr:{r:90},opacity:0,duration:.7,ease:"power2.out"},%.3f);' % (pid, j, m.loc(tj + 0.15)))
                    if j:
                        m.sfx.append((round(tj + 0.1, 3), "alfiler"))
            if ruta:
                t0 = anim[1][1] - 0.6 if len(anim) > 1 else T + 0.2
                m.tl.append('tl.fromTo("#%s-ruta",{strokeDashoffset:110},{strokeDashoffset:0,duration:%.2f,ease:"power1.inOut"},%.3f);' % (pid, max(0.6, ult - t0), m.loc(max(T, t0))))
                m.sfx.append((max(T, t0), "marcador"))
            for j, tj in anim[1:]:
                m.tl.append('tl.fromTo("#%s-pt%d",{opacity:0,scale:.6,transformOrigin:"%.0fpx %.0fpx"},{opacity:1,scale:1,duration:.3,ease:"back.out(2)"},%.3f);'
                            % (pid, j, pts[j][1], pts[j][2], m.loc(tj)))
    elif t == "fecha":
        if g.get("estilo") == "calendario":
            # con `desde` (ISO) y `iso` (la fecha de la pieza): el calendario pasa hojas desde aquella fecha hasta esta (el salto de tiempo)
            hojas = paginas_calendario(g.get("desde"), g.get("iso")) if g.get("desde") and not ya else []
            capa = "".join('<div id="%s-h%d" class="hoja" style="z-index:%d" data-layout-allow-occlusion><div class="top cond" data-layout-allow-occlusion>%s</div><div class="mes cond" data-layout-allow-occlusion>%s</div><div class="sub mono" data-layout-allow-occlusion>%s</div></div>'
                           % (pid, j, 40 - j, esc(a_), esc(b_), esc(c_) or "&nbsp;") for j, (a_, b_, c_) in enumerate(hojas))
            # las hojas que pasan tapan a propósito la fecha final (y unas a otras) hasta que caen
            oc = " data-layout-allow-occlusion" if hojas else ""   # las hojas que pasan tapan a propósito la fecha final
            dentro = '<div class="cal"%s><div class="top cond"%s>%s</div><div class="mes cond"%s>%s</div><div class="sub mono"%s>%s</div>%s</div>' % (
                oc, oc, esc(g.get("arriba")), oc, esc(g.get("grande")), oc, esc(g.get("chico")), capa)
            m.pieza(T, x, y, w, -5 if k % 2 else 4, dentro, sfx="hojas" if hojas else "papel", ya=ya)
            for j in range(len(hojas)):
                m.tl.append('tl.to("#%s-h%d",{rotationX:-105,opacity:0,transformPerspective:1400,transformOrigin:"50%% 0%%",duration:.15,ease:"power1.in"},%.3f);'
                            % (pid, j, m.loc(T + 0.55 + j * max(0.09, min(0.2, 1.6 / len(hojas))))))
        else:   # la máquina de escribir: el año o el día se teclea letra a letra
            tx, nl = tecleado(pid, str(g.get("grande")))
            # m798: `.fecha .b` va en un renglón (nowrap) a FECHA_B_PX: «25 de noviembre» o «Noviembre de 2025» se salían del
            # papel (tres retoques del plano y tres renders en una serie). Solo si no cabe, la letra baja hasta caber
            cabe = (w - FECHA_BORDE_PX) / (FECHA_CAR * max(1, nl))
            chica = ' style="font-size:%dpx"' % max(FECHA_B_MIN_PX, int(cabe)) if cabe < FECHA_B_PX else ""
            dentro = '<div class="fecha"><div class="in"><div class="s mono">%s</div><div class="b cond"%s>%s</div></div></div>' % (esc(g.get("chico") or "año"), chica, tx)
            m.pieza(T, x, y, w, -5 if k % 2 else 4, dentro, sfx=None, ya=ya)
            teclear(m, pid, nl, T + 0.12, ya=ya)
    elif t == "cifra":
        v = str(g.get("valor"))
        cu = int(g.get("cuadros") or 0)
        # el odómetro (2026-11-18): un número corto rueda dígito a dígito hasta su valor y se queda; `"cuenta": false` lo apaga
        rueda = not ya and g.get("cuenta") is not False and odometro_cabe(v)
        vhtml, cols = odometro(pid, v) if rueda else (esc(v), [])
        # 3b (2026-11-18): `cada100` (cien figuras, se encienden las que son), `puntos` (la cifra en unidades que se ven) y
        # `equivale` (la equivalencia que la aterriza)
        extra = ""
        n100 = cada100_de(g)
        if n100:
            filas = [(r, 10 if r < n100 // 10 else n100 % 10) for r in range((n100 + 9) // 10)]
            extra += '<div class="cien"><i class="base"></i>%s</div>' % "".join(
                '<i id="%s-f%d" style="top:%dpx;width:%dpx"></i>' % (pid, r, 50 * r, 44 * k) for r, k in filas)
        pts = puntos_de(g)
        if pts:
            n, rot = pts
            extra += '<div class="pts">%s<div class="r mono">%s</div></div>' % ("".join(
                '<i id="%s-q%d" style="width:%.1fpx"></i>' % (pid, r, 11.8 * min(40, n - 40 * r)) for r in range((n + 39) // 40)), esc(rot))
        eq = g.get("equivale") if isinstance(g.get("equivale"), dict) and (g["equivale"].get("texto") or "").strip() else None
        if eq:
            extra += '<div id="%s-eq" class="equi"><div class="k mono">%s</div><div class="t cond">%s</div></div>' % (pid, esc(eq.get("kicker") or "Es como"), esc(eq["texto"]))
        dentro = ('<div class="cifra%s"><div id="%s-v" class="v cond" style="font-size:%dpx">%s</div><div class="l cond">%s</div>%s%s%s</div>'
                  % (" cr" if g.get("crema") else "", pid, ex["px"], vhtml, esc(g.get("rotulo")), '<div class="cuad">%s</div>' % "".join('<i id="%s-c%d"></i>' % (pid, i) for i in range(cu)) if cu else "",
                     extra, '<div class="f" data-layout-ignore>%s</div>' % esc(g["fuente"]) if g.get("fuente") else ""))
        m.pieza(T, x, y, w, giro, dentro, sfx=None if cols else SONIDO["cifra"], ya=ya)
        if cols:
            t1 = max(T + 0.95, min(g["_fin"], T + 1.7))
            rodar(m, cols, T + 0.08, t1 - T - 0.08)
            m.sfx += [(round(T + 0.12, 3), "tic"), (round(t1, 3), "pulso")]
        if n100 and not ya:   # las figuras se encienden fila por fila
            for r, _ in filas:
                m.tl.append('tl.fromTo("#%s-f%d",{clipPath:"inset(0 100%% 0 0)"},{clipPath:"inset(0 0%% 0 0)",duration:.22,ease:"none"},%.3f);' % (pid, r, m.loc(T + 0.5 + 0.24 * r)))
                m.sfx.append((round(T + 0.5 + 0.24 * r, 3), "tic"))
        if pts and not ya:    # los puntos se llenan fila por fila (cada uno, una unidad)
            for r in range((pts[0] + 39) // 40):
                m.tl.append('tl.fromTo("#%s-q%d",{clipPath:"inset(0 100%% 0 0)"},{clipPath:"inset(0 0%% 0 0)",duration:.12,ease:"none"},%.3f);' % (pid, r, m.loc(T + 0.8 + 0.06 * r)))
            m.sfx.append((round(T + 0.8, 3), "tic"))
        if eq and not ya:
            te = max(T + 1.4, t_de(eq.get("dice"), T + 1.9))
            m.tl.append('tl.fromTo("#%s-eq",{opacity:0,y:18},{opacity:1,y:0,duration:.35,ease:"power3.out"},%.3f);' % (pid, m.loc(te)))
            m.sfx.append((round(te, 3), "pulso"))
        for i in range(cu):
            m.tl.append('tl.fromTo("#%s-c%d",{opacity:0},{opacity:1,duration:.08},%.3f);' % (pid, i, m.loc(T + i * 0.05)))
    elif t == "termino" and isinstance(g.get("sigla"), list) and g["sigla"]:
        # 3b: la sigla que se abre: cada letra baja y se vuelve su palabra (la inicial en el acento)
        lineas = [str(x) for x in g["sigla"]]
        letras = "".join('<b>%s</b>' % esc(c) if j == 0 else esc(c) for j, c in enumerate(g.get("texto") or ""))
        cuerpo = "".join('<div id="%s-l%d" class="ln cond"><b>%s</b>%s</div>' % (pid, j, esc(s[:1]), esc(s[1:])) for j, s in enumerate(lineas))
        dentro = '<div class="sigla"><div class="sg cond">%s</div>%s%s</div>' % (letras, cuerpo, '<div id="%s-sb" class="sub mono">%s</div>' % (pid, esc(g["sigla_sub"])) if g.get("sigla_sub") else "")
        m.pieza(T, x, y, w, giro, dentro, sfx="papel", ya=ya)
        for j in range(len(lineas)):
            if ya:
                m.tl.append('tl.set("#%s-l%d",{opacity:1},0);' % (pid, j))
                continue
            tj = T + 0.55 + 0.32 * j
            m.tl.append('tl.fromTo("#%s-l%d",{opacity:0,y:-46},{opacity:1,y:0,duration:.3,ease:"power3.out"},%.3f);' % (pid, j, m.loc(tj)))
            m.sfx.append((round(tj, 3), "teclas"))
        if g.get("sigla_sub"):
            m.tl.append('tl.fromTo("#%s-sb",{opacity:0},{opacity:1,duration:.3},%.3f);' % (pid, 0 if ya else m.loc(T + 0.6 + 0.32 * len(lineas))))
    elif t == "termino" and isinstance(g.get("tacha"), dict) and (g["tacha"].get("es") or "").strip():
        # 3b: lo que se cree, tachado: la idea equivocada se tacha con dos trazos de marcador y debajo se escribe a mano la que es
        tc = g["tacha"]
        t1 = T if ya else max(T + 0.7, t_de(tc.get("dice"), T + 1.0))
        dentro = ('<div class="cree"><div class="k mono">%s</div><div class="t cond">%s<i id="%s-x1" class="tc" style="top:28%%;transform:rotate(-2deg) scaleX(0)"></i>'
                  '<i id="%s-x2" class="tc" style="top:64%%;transform:rotate(1.5deg) scaleX(0)"></i></div></div>'
                  '<div id="%s-es" class="es"><div class="k mono">%s</div><div class="t mano">%s</div>%s</div>'
                  % (esc(tc.get("kicker") or "Lo que se cree"), esc(g.get("texto")), pid, pid, pid, esc(tc.get("kicker_es") or "Lo que es"), esc(tc["es"]),
                     '<div class="f mono">%s</div>' % esc(tc["fuente"]) if tc.get("fuente") else ""))
        m.pieza(T, x, y, w, giro, dentro, sfx="papel", ya=ya)
        for j, d in ((1, 0.0), (2, 0.15)):
            m.tl.append('tl.fromTo("#%s-x%d",{scaleX:0},{scaleX:1,duration:.3,ease:"power2.out"},%.3f);' % (pid, j, m.loc(t1 + d)))
        m.tl.append('tl.fromTo("#%s-es",{opacity:0,y:24},{opacity:1,y:0,duration:.4,ease:"power3.out"},%.3f);' % (pid, m.loc(t1 + (0 if ya else 0.55))))
        if not ya:
            m.sfx += [(round(t1, 3), "marcador"), (round(t1 + 0.55, 3), "roce")]
    elif t == "termino":
        m.pieza(T, x, y, w, giro, '<div class="nota%s"><div class="cond">%s</div></div>' % (" cr" if g.get("crema") else "", esc(g.get("texto"))), sfx="papel", ya=ya)
    elif t == "cita":
        # la cita entra atenuada y cada palabra se entinta cuando la voz la lee (la voz dice quién habla y luego la lee)
        # `tapa`: cada palabra está tapada por una barra que se levanta cuando la voz la dice; `grabada`: lo que alguien dijo
        # grabado (un video, un audio, una llamada): tarjeta oscura con la onda que late mientras la voz lee (no es una toma)
        pal = (g.get("texto") or "").split()
        tapa, grab = bool(g.get("tapa")) and not ya, bool(g.get("grabada"))
        cuerpo = "«" + " ".join('<span id="%s-w%d" class="w%s">%s</span>' % (pid, j, " tapa" if tapa else "", esc(w)) for j, w in enumerate(pal)) + "»"
        onda = ""
        if grab:
            onda = '<div class="onda">%s</div>' % "".join('<i id="%s-b%d" style="height:%dpx"></i>' % (pid, j, 46 + (j * 37 % 9) * 10) for j in range(36))
        dentro = ('<div class="cita%s">%s%s<div class="q">%s</div><div class="a cond">%s</div>%s</div>'
                  % (" grab" if grab else "", '<div class="og mono">%s</div>' % esc(g.get("grabada") if isinstance(g.get("grabada"), str) else "Grabación") if grab else "",
                     onda, cuerpo, esc(g.get("autor")), '<div class="c">%s</div>' % esc(g["cargo"]) if g.get("cargo") else ""))
        m.pieza(T, x, y, w, max(-1.5, min(1.5, giro)), dentro, sfx=None if grab else SONIDO["cita"], ya=ya)
        t0, t1 = lectura(ctx, g)
        if t0 is None:
            t0, t1 = T + 0.4, T + 0.4 + 0.28 * len(pal)
        if grab and not ya:   # la onda late mientras la voz lee la cita y se aplana al terminar
            m.sfx.append((round(max(T + 0.1, t0 - 0.3), 3), "casete"))
            for j in range(36):
                d = 0.15 + (j * 13 % 7) * 0.03
                n = max(1, int((t1 - t0) / d))
                m.tl.append('tl.fromTo("#%s-b%d",{scaleY:.18},{scaleY:1,duration:%.2f,repeat:%d,yoyo:true,ease:"sine.inOut"},%.3f);' % (pid, j, d, n | 1, m.loc(max(T + 0.2, t0))))
            m.tl.append('tl.to("#%s .onda i",{scaleY:.12,duration:.3,ease:"power2.out"},%.3f);' % (pid, m.loc(max(T + 0.5, t1))))
        T_ = toks_de(S)
        cur = (buscar(S, " ".join(pal[:3]), 0) or (0, 0, 0))[0]
        for j, pw in enumerate(pal):   # m425: `pw`, no `w` (el ancho de la pieza, que usa sello_sobre al final)
            q = VD._plano(pw).split()
            tj = None
            if q:
                for c in range(cur, min(len(T_), cur + 8)):
                    if T_[c][0] == q[0]:
                        tj, cur = o + S["palabras"][T_[c][1]]["start"], c + len(q)
                        break
            if tj is None:
                tj = t0 + (t1 - t0) * j / max(1, len(pal))
            if tapa:
                m.tl.append('tl.fromTo("#%s-w%d",{backgroundSize:"100%% 100%%"},{backgroundSize:"0%% 100%%",duration:.2,ease:"power1.in"},%.3f);' % (pid, j, m.loc(max(tj, T + 0.3))))
            elif grab:
                m.tl.append('tl.fromTo("#%s-w%d",{opacity:.28},{opacity:1,duration:.18,ease:"none"},%.3f);' % (pid, j, m.loc(max(tj, T + 0.3))))
            else:
                m.tl.append('tl.fromTo("#%s-w%d",{color:"%s"},{color:"%s",duration:.18,ease:"none"},%.3f);' % (pid, j, "#a89a80", "#1f160d", m.loc(max(tj, T + 0.3))))
        if not grab:
            m.sfx.append((max(t0, T + 0.3), "marcador"))
    elif t == "documento" and ex.get("texto"):
        D = ex["D"]
        dentro = ('<div class="recorte doc-txt"><div class="cab"><div class="m cond" style="font-size:30px">Documento</div><div class="d" data-layout-ignore>%s</div></div>'
                  '<div class="t cond" style="font-size:50px">%s</div><div class="x" style="font-size:34px">«<span id="%s-hl" class="hl">%s</span>»</div></div>'
                  % (esc(D["tab"][0])[:44], esc(g.get("titulo") or D["tab"][0]), pid, esc(D["frase"])))
        m.pieza(T, x, y, w, max(-1.5, min(1.5, giro)), dentro, sfx=SONIDO["recorte"], ya=ya)
        t0 = max(T + 0.4, t_de(g.get("lee"), T + 0.6))
        if not ya and g.get("escanea", True) is not False:   # la luz del escáner pasa una vez y deja el marcador
            t0 = max(t0, T + 1.0)
            escaner_sobre(m, x, y, w, h, t0)
        m.tl.append('tl.fromTo("#%s-hl",{backgroundSize:"0%% 100%%"},{backgroundSize:"100%% 100%%",duration:1.6,ease:"none"},%.3f);' % (pid, m.loc(t0)))
        m.sfx.append((t0, "marcador"))
    elif t == "documento":
        D, kk = ex["D"], ex["k"]
        e = D["k"] * kk
        marcas = ""
        for j, (lx, ly, lw, lh) in enumerate(D["lineas"]):
            marcas += ('<div id="%s-l%d" class="marca" style="left:%.0fpx;top:%.0fpx;width:%.0fpx;height:%.0fpx"></div>'
                       % (pid, j, (lx - D["x0"]) * D["pw"] * e - 4, (ly - D["y0"]) * D["ph"] * e - 3, lw * D["pw"] * e + 8, lh * D["ph"] * e + 6))
        if D.get("img"):
            usados.add(D["img"])
        tab = ('<div class="tab" style="%s"><div class="mono" data-layout-ignore>%s</div><div class="cond">%s</div>%s</div>'
               % ("bottom:0;left:0;right:0" if D.get("abajo") else "bottom:0;right:0", esc(D["tab"][0]), esc(D["tab"][1]),
                  '<div class="cond" style="font-size:30px;color:%s;margin-top:4px">%s</div>' % (C["papel2"], esc(D["sub"])) if D.get("sub") else "")
               if D["tab"][0] or D["tab"][1] else "")
        img = ('<img src="assets/%s" style="left:%.0fpx;top:%.0fpx;width:%.0fpx" alt="">' % (D["img"], -D["x0"] * D["pw"] * e, -D["y0"] * D["ph"] * e, D["pw"] * e)) if D.get("img") else ""
        dentro = '<div class="doc" style="width:%dpx;height:%dpx">%s%s%s</div>' % (w, h, img, marcas, tab)
        m.pieza(T, x, y, w, max(-1.5, min(1.5, giro)), dentro, sfx=SONIDO["recorte"], ya=ya)
        if D["lineas"]:
            t0 = max(T + 0.4, t_de(g.get("lee"), T + 0.6))
            if not ya and g.get("escanea", True) is not False:
                t0 = max(t0, T + 1.0)
                escaner_sobre(m, x, y, w, h, t0)
            t1 = max(t0 + 1.0, fin_de(g.get("lee_hasta") or g.get("lee"), t0 + 2.2 * len(D["lineas"])))
            largo = [l[2] for l in D["lineas"]]
            acum = 0.0
            for j, lw in enumerate(largo):
                d = (t1 - t0) * lw / sum(largo)
                m.tl.append('tl.fromTo("#%s-l%d",{scaleX:0,transformOrigin:"0%% 50%%"},{scaleX:1,duration:%.2f,ease:"none"},%.3f);' % (pid, j, d, m.loc(t0 + acum)))
                m.sfx.append((t0 + acum, "marcador"))
                acum += d
    elif t == "lista":
        items = [it for it in g.get("items") or [] if isinstance(it, dict)]
        ult, tiempos = T, []
        for j, it in enumerate(items):
            tj = T if j == 0 else max(ult + 0.22, t_de(it.get("dice"), ult + 0.5))
            ult = tj
            tiempos.append(tj)
            cx = x + int((20 if j % 2 == 0 else 20 + ex.get("corr", 200)) * m.f)
            m.pieza(tj, cx, y + int((20 + j * 100) * m.f), ex.get("ficha_w", 260), [-3, 4, 2, -3, 3, -2][j % 6],
                    '<div class="chip%s"><div class="cond">%s</div></div>' % (" ac" if g.get("acento") == j else "", esc(it.get("texto"))), sombra=False,
                    sfx=SONIDO["lista"], velo=False, ya=ya and j == 0)
        if g.get("cuenta") and items and not ya:   # el contador: sube uno con cada elemento que entra
            cid = "%s-cnt" % pid
            n = len(items)
            m.html.append('<div id="%s" class="pz contador" style="left:%dpx;top:%dpx;z-index:%d" data-layout-ignore><div style="zoom:%.3f">'
                          '<div class="v cond"><span class="odo"><b id="%s-o">%s</b></span></div><div class="l cond">%s</div></div></div>'
                          % (cid, x + int(20 * m.f), y + int((30 + n * 100 + (60 if g.get("lazo") else 0)) * m.f), 30 + m.k, m.f, cid, "".join("<i>%d</i>" % d for d in range(n + 1)),
                             esc(g["cuenta"] if isinstance(g.get("cuenta"), str) else "")))
            m.tl.append('tl.fromTo("#%s",{opacity:0,y:-20},{opacity:1,y:0,duration:.3,ease:"power3.out"},%.3f);' % (cid, m.loc(T)))
            for j, tj in enumerate(tiempos):
                m.tl.append('tl.to("#%s-o",{yPercent:%.4f,duration:.3,ease:"power3.out"},%.3f);' % (cid, -100.0 * (j + 1) / (n + 1), m.loc(tj + 0.2)))
                m.sfx.append((round(tj + 0.3, 3), "tic"))
            m.extra.append("#" + cid)
        if isinstance(g.get("lazo"), dict):
            tl_ = max(ult + 0.3, t_de(g["lazo"].get("dice"), ult + 0.6))
            hh = 100 * len(items) + 60
            sid = "%s-lz%d" % (m.id, m.k)
            m.html.append('<svg id="%s" class="pz" style="left:%dpx;top:%dpx;z-index:60" width="%d" height="%d" viewBox="0 0 560 %d" preserveAspectRatio="none" data-layout-ignore>'
                          '<path id="%s-p" d="M70 30 C210 -12 480 6 530 %d C585 %d 525 %d 335 %d C150 %d 22 %d 22 %d C22 %d 36 60 70 30" fill="none" stroke="%s" '
                          'stroke-width="7" stroke-linecap="round" pathLength="100" stroke-dasharray="100 120" stroke-dashoffset="110"/></svg>'
                          % (sid, x - int(30 * m.f), y - int(26 * m.f), int((w + 60) * m.f), int((hh + 20) * m.f), hh + 20, sid, int(hh * .28), int(hh * .6), int(hh * .94), hh, hh + 8, int(hh * .88), int(hh * .52), int(hh * .3), C["acento"]))
            m.tl.append('tl.fromTo("#%s-p",{strokeDashoffset:110},{strokeDashoffset:0,duration:.8,ease:"power1.inOut"},%.3f);' % (sid, m.loc(tl_)))
            m.sfx.append((tl_, "marcador"))
            m.extra.append("#" + sid)
    elif t == "regla":
        # la regla de años: el año rueda de una marca a la siguiente mientras el cursor corre; las marcas ya contadas se quedan
        a0, a1 = int(g["desde"]), int(g["hasta"])
        mk = sorted([q for q in g.get("marcas") or [] if isinstance(q, dict) and str(q.get("anio", "")).strip().isdigit()], key=lambda q: int(q["anio"]))
        W_ = w - 68
        xa = lambda a: W_ * (int(a) - a0) / float(max(1, a1 - a0))
        anios = [a0] + [int(q["anio"]) for q in mk if int(q["anio"]) != a0]
        paso = W_ / float(max(1, a1 - a0))
        pts = "".join('<i id="%s-pt%d" class="pt" style="left:%.0fpx"></i><div id="%s-et%d" class="et" style="left:%.0fpx;top:%dpx;%s"><b>%s</b> %s</div>'
                      % (pid, j, xa(q["anio"]), pid, j, xa(q["anio"]), 64 + 38 * (j % 2), "transform:translateX(-100%)" if xa(q["anio"]) > W_ * 0.6 else "",
                         esc(str(q["anio"])), esc(q.get("texto") or "")) for j, q in enumerate(mk))
        dentro = ('<div class="regla"><div class="an"><b id="%s-an">%s</b></div><div class="eje" style="width:%dpx">'
                  '<div class="tk" style="background:repeating-linear-gradient(90deg,var(--filo2) 0 3px,transparent 3px %.2fpx)"></div><div class="ln"></div>'
                  '<div id="%s-cur" class="cur"></div>%s</div></div>'
                  % (pid, "".join("<i>%d</i>" % a for a in anios), W_, paso, pid, pts))
        m.pieza(T, x, y, w, max(-1.0, min(1.0, giro)), dentro, sfx=None, ya=ya)
        ult = T + 0.3
        for j, q in enumerate(mk):
            tj = max(ult + 0.35, t_de(q.get("dice"), T + 0.6 + 0.9 * j)) if not ya else T
            k_an = anios.index(int(q["anio"]))
            m.tl.append('tl.to("#%s-cur",{x:%.0f,duration:%.2f,ease:"power2.inOut"},%.3f);' % (pid, xa(q["anio"]), 0.01 if ya else 0.55, m.loc(tj - (0 if ya else 0.25))))
            m.tl.append('tl.to("#%s-an",{yPercent:%.4f,duration:%.2f,ease:"power3.out"},%.3f);' % (pid, -100.0 * k_an / len(anios), 0.01 if ya else 0.55, m.loc(tj - (0 if ya else 0.25))))
            m.tl.append('tl.fromTo("#%s-pt%d",{opacity:0,scale:.3},{opacity:1,scale:1,duration:.25,ease:"back.out(2)"},%.3f);' % (pid, j, m.loc(tj + 0.2)))
            m.tl.append('tl.fromTo("#%s-et%d",{opacity:0},{opacity:1,duration:.25,ease:"none"},%.3f);' % (pid, j, m.loc(tj + 0.25)))
            if not ya:
                m.sfx.append((round(tj, 3), "pulso" if j == len(mk) - 1 else "tic"))
            ult = tj
    elif t == "modulo":
        # una pieza que escribió el constructor de la mesa (video/mesa/modulos/<id>.js, registrada con scripts/mesa_modulo.py):
        # un objeto, una animación, una cifra o una gráfica; su función arma el DOM y sus tweens en el timeline de la mesa
        fi = modulos().get(g.get("modulo")) or {}
        mw, mh = [int(v_) for v_ in (fi.get("tamano") or [600, 400])[:2]]
        datos = g.get("datos") if isinstance(g.get("datos"), dict) else {}
        tiempos = {c[:-5]: m.loc(t_de(v_, T)) for c, v_ in datos.items() if c.endswith("_dice") and isinstance(v_, str)}
        pie = ('<div class="pie-mod mono" data-layout-ignore>%s</div>' % esc(g["pie"])) if g.get("pie") else ""
        dentro = '<div class="modulo%s"><div id="%s-mod" class="mod" style="width:%dpx;height:%dpx"></div>%s</div>' % (
            "" if fi.get("fondo", "papel") == "ninguno" else " papel", pid, mw, mh, pie)
        m.pieza(T, x, y, w, max(-1.5, min(1.5, giro)), dentro, sfx=fi.get("sonido") or SONIDO["modulo"], ya=ya, sombra=fi.get("fondo", "papel") != "ninguno")
        cargados = m.__dict__.setdefault("_modulos", set())
        if g.get("modulo") not in cargados and fi:
            cargados.add(g["modulo"])
            m.tl.append(modulo_js(g["modulo"]))
        if fi:
            m.tl.append('MESA_MODULOS[%s](document.querySelector("#%s-mod"),%s,{tl:tl,t0:%.3f,t:%s,w:%d,h:%d,ya:%s,dur:%.3f});'
                        % (json.dumps(g["modulo"]), pid, json.dumps(datos, ensure_ascii=False), m.loc(T), json.dumps(tiempos), mw, mh, "true" if ya else "false",
                           m.fin - m.ini))
            for sn in fi.get("sonidos") or []:
                if isinstance(sn, dict) and sn.get("id") and not ya:   # «en»: una clave de tiempo del módulo (sus `*_dice`) o segundos desde que entra
                    en = sn.get("en")
                    # sin el `<clave>_dice` en el plano, el módulo cae a su tiempo escalonado: `si_no` (segundos desde que entra) lo dice;
                    # `"si_no": null` = ese sonido no suena si el plano no trae su _dice (algo que solo pasa con la voz)
                    if isinstance(en, str) and en not in tiempos and "si_no" in sn and sn["si_no"] is None:
                        continue
                    if sn.get("si") and datos.get(sn["si"]) in (None, "", False, [], {}):   # `si`: suena solo si el golpe trae ese dato
                        continue
                    base = m.ini + tiempos[en] if isinstance(en, str) and en in tiempos else \
                        T + (float(en) if isinstance(en, (int, float)) else float(sn.get("si_no") or 0.0))
                    for d_ in pasos_sonido(sn, datos):   # m393: `por` repite el sonido según los datos del golpe
                        m.sfx.append((round(base + float(sn.get("desfase") or 0) + d_, 3), sn["id"]))
    elif t == "etapas":
        # 3b: en qué va un proceso: la ficha baja por las etapas hasta la de hoy; lo que falta, en gris
        ets = [str(e) for e in (g.get("etapas") or PROCESO_PENAL)]
        k_hoy = next((j for j, e in enumerate(ets) if VD._plano(e) == VD._plano(g.get("hoy") or "")), len(ets) - 1)
        th_ = T if ya else max(T + 0.6, t_de(g.get("hoy_dice"), T + 0.6 + 0.12 * k_hoy))
        filas = "".join('<div class="et%s"><i id="%s-e%d"></i><span class="cond">%s</span></div>' % (" hoy" if j == k_hoy else " fut" if j > k_hoy else "", pid, j, esc(e))
                        for j, e in enumerate(ets))
        dentro = ('<div class="etapas"><i class="tr" style="height:%dpx"></i>%s<div id="%s-mk" class="mk cond" style="top:%dpx">%s</div></div>'
                  % (64 * (len(ets) - 1), filas, pid, 26 + 12, esc(g.get("rotulo") or "El caso")))
        m.pieza(T, x, y, w, max(-1.0, min(1.0, giro)), dentro, sfx="papel", ya=ya)
        m.tl.append('tl.fromTo("#%s-mk",{y:0},{y:%d,duration:%.2f,ease:"power2.inOut"},%.3f);' % (pid, 64 * k_hoy, 0.01 if ya else max(0.4, min(1.4, 0.18 * k_hoy)), m.loc(th_ - (0 if ya else max(0.4, min(1.4, 0.18 * k_hoy))))))
        for j in range(k_hoy):   # las etapas pasadas se llenan cuando la ficha pasa por ellas
            tj = th_ - (0 if ya else max(0.4, min(1.4, 0.18 * k_hoy)) * (1 - j / float(max(1, k_hoy))))
            m.tl.append('tl.fromTo("#%s-e%d",{backgroundColor:"rgba(0,0,0,0)"},{backgroundColor:"%s",duration:.12},%.3f);' % (pid, j, C["papel"], m.loc(tj)))
        if not ya:
            m.sfx.append((round(th_, 3), "pulso"))
    elif t == "cambio":
        # 3b: lo que cambió en una ley o un contrato: lo que se quitó se tacha y lo que se agregó se teclea en su lugar
        pre, quita, pone, suf = diferencia(g.get("antes"), g.get("despues"))
        tc = T if ya else max(T + 0.8, t_de(g.get("cambio_dice"), T + 1.0))
        tx, nl = tecleado(pid, pone)
        dentro = ('<div class="cambio"><div class="k mono">%s</div><div class="x">%s %s %s %s</div>%s</div>'
                  % (esc(g.get("titulo") or "Documento"), esc(pre), '<span class="q">%s<i id="%s-qx"></i></span>' % (esc(quita), pid) if quita else "",
                     '<span class="p">%s</span>' % tx if pone else "", esc(suf),
                     '<div id="%s-nt" class="nt mano">%s</div>' % (pid, esc(g["nota"])) if g.get("nota") else ""))
        m.pieza(T, x, y, w, max(-1.0, min(1.0, giro)), dentro, sfx=SONIDO["documento"], ya=ya)
        if quita:
            m.tl.append('tl.fromTo("#%s-qx",{scaleX:0},{scaleX:1,duration:.3,ease:"power2.out"},%.3f);' % (pid, m.loc(tc)))
        if pone:
            teclear(m, pid, nl, tc + 0.4, ya=ya)
        if g.get("nota"):
            m.tl.append('tl.fromTo("#%s-nt",{opacity:0,x:16},{opacity:1,x:0,duration:.35},%.3f);' % (pid, m.loc(tc + (0 if ya else 0.6 + 0.06 * nl))))
        if not ya:
            m.sfx.append((round(tc, 3), "marcador"))
    elif t == "trayectoria":
        # 3b: quién es alguien por lo que fue antes: los cargos bajan en orden con sus años; el de hoy, en el acento
        cgs = [c for c in g.get("cargos") or [] if isinstance(c, dict)]
        ret = ex.get("ret")
        if ret:
            usados.add(ret["foto"])
        filas = "".join('<div id="%s-c%d" class="cg%s"><i></i><div><div class="a mono">%s</div><div class="c cond">%s</div></div></div>'
                        % (pid, j, " hoy" if j == len(cgs) - 1 else "", esc(str(c.get("anio") or "")), esc(str(c.get("cargo") or ""))) for j, c in enumerate(cgs))
        dentro = ('<div class="tray"><div class="cab"><div class="ret">%s</div><div><div class="n cond">%s</div>%s</div></div><i id="%s-ln" class="ln" style="height:%dpx"></i>%s</div>'
                  % (retrato_html(F, ret, 120), esc(g.get("persona")), '<div class="k mono">%s</div>' % esc(g["kicker"]) if g.get("kicker") else "", pid,
                     max(40, 78 * len(cgs) - 30), filas))
        m.pieza(T, x, y, w, max(-1.0, min(1.0, giro)), dentro, sfx="roce", ya=ya)
        m.tl.append('tl.fromTo("#%s-ln",{scaleY:0},{scaleY:1,duration:%.2f,ease:"none"},%.3f);' % (pid, 0.01 if ya else 0.6, m.loc(T + (0 if ya else 0.3))))
        ult = T + 0.3
        for j, c in enumerate(cgs):
            tj = T if ya else max(ult + 0.3, t_de(c.get("dice"), T + 0.55 + 0.4 * j))
            ult = tj
            m.tl.append('tl.fromTo("#%s-c%d",{opacity:0,x:30},{opacity:1,x:0,duration:.3,ease:"power3.out"},%.3f);' % (pid, j, m.loc(tj)))
            if not ya:
                m.sfx.append((round(tj, 3), "roce"))
    if g.get("sello") and t in ("foto", "recorte", "persona", "institucion", "documento", "cita", "termino", "etapas", "cambio") and not ya:
        sello_sobre(m, g, x, y, w, h, T, t_de)


# ---------- la maqueta 3D: una mesa con un render 3D de la situación (scripts/maqueta3d.py en modo pieza) ----------
def sets_maqueta():
    d = os.path.join(RAIZ, "design", "sets3d")
    return sorted(x for x in os.listdir(d) if os.path.isfile(os.path.join(d, x, "fuente.json"))) if os.path.isdir(d) else []


def estilos_maqueta():
    """El catálogo de estilos de la maqueta: {id: {motor, cuando, …}} (design/sets3d/estilos.json)."""
    try:
        return {e["id"]: e for e in leer(os.path.join(RAIZ, "design", "sets3d", "estilos.json"))["estilos"]}
    except (OSError, ValueError, KeyError, TypeError):
        return {}


def motores_maqueta():
    """Los motores con los que la maqueta renderiza hoy: los que declara scripts/maqueta3d.py (`MOTORES`); si no los declara
    (o no carga), three.js. El catálogo de estilos dice el motor de cada uno."""
    try:
        import maqueta3d
        return tuple(getattr(maqueta3d, "MOTORES", MAQUETA_MOTORES))
    except Exception:
        return MAQUETA_MOTORES


def lugares_maqueta(sid):
    """Los lugares de un set: {id: {nombre, lon, lat, …}} (design/sets3d/<set>/lugares.json)."""
    try:
        return leer(os.path.join(RAIZ, "design", "sets3d", sid or "", "lugares.json"))["lugares"]
    except (OSError, ValueError, KeyError, TypeError):
        return {}


def pie_maqueta(q):
    """La atribución de los geodatos que una maqueta USA (fuente.json del set → capas[].atribucion): el relieve siempre, las
    fallas y la frontera si son piezas, los lugares si hay luces, rutas, marcas o un lugar por su id. Va dentro del clip, al pie."""
    try:
        d = leer(os.path.join(RAIZ, "design", "sets3d", q.get("set") or "", "fuente.json"))
    except (OSError, ValueError):
        return ""
    capas = d.get("capas") if isinstance(d.get("capas"), dict) else {}
    tipos = {p.get("tipo") for p in q.get("piezas") or [] if isinstance(p, dict)}
    por_id = bool(q.get("marcas")) or any(isinstance(x.get(k), str) for grupo in ("camara", "eventos") for x in q.get(grupo) or [] if isinstance(x, dict)
                                          for k in ("mira", "lugar", "centro", "desde", "en"))
    usa = ["relieve"] + [k for k, si in (("fallas", "falla" in tipos), ("frontera", "frontera" in tipos), ("lugares", bool(tipos & {"luces", "ruta"}) or por_id)) if si]
    partes = [capas[k]["atribucion"] for k in usa if isinstance(capas.get(k), dict) and capas[k].get("atribucion")]
    return " · ".join(partes) or d.get("pie") or ""


def credito_maqueta(q):
    """El pie del marco de una maqueta: la atribución de sus geodatos y, solo si el bloque lo pide (`aviso`), un aviso
    como «Maqueta · no a escala» o «Traza esquemática». Lo dibuja la mesa (el anfitrión), a su tamaño de crédito, no el
    clip: el contrato del modo pieza deja la atribución al anfitrión."""
    return " · ".join(x for x in (q["aviso"] if isinstance(q.get("aviso"), str) else MAQUETA_AVISO, q["pie"] if isinstance(q.get("pie"), str) else pie_maqueta(q)) if x)


def credito_maqueta_alto(q, ancho, px):
    """(renglones, alto en px) del pie del marco con letra mono de `px` en un ancho dado."""
    n = max(1, -(-len(credito_maqueta(q)) // max(8, int(ancho / (px * 0.605)))))
    return n, int(n * px * 1.3) + 12


def maqueta_tiempos(ctx, q, claves, nom):
    """Los `dice` de la maqueta de una mesa → segundos del video. Cada clave de cámara, evento y marca recibe `_t` (y `_fin`;
    `_hasta` con `hasta_dice`): el `dice` se busca en la voz de las escenas de la mesa, en orden (o en su `escena`; `vez: N`
    = la N.ª vez que se dice). Sin `dice`, al empezar la mesa. → (maqueta resuelta o None, fallas)."""
    if not isinstance(q, dict):
        return None, ["YT20 %s: `maqueta` es un objeto {set, estilo, protagonista, piezas, camara, eventos, marcas}" % nom]
    es, offs, f = ctx["es"], ctx["offs"], []
    o0 = offs[ctx["por_clave"][claves[0]]]

    def donde(x, campo, que, desde=None):
        frase = (x.get(campo) or "").strip()
        if x.get("escena") and x["escena"] not in claves:
            f.append("YT21 %s %s: su escena «%s» no es de esta mesa" % (nom, que, x["escena"]))
            return None
        vez, n = (int(x["vez"]) if campo == "dice" and isinstance(x.get("vez"), int) and x["vez"] > 0 else 1), 0
        for c in ([x["escena"]] if x.get("escena") else claves):
            i = ctx["por_clave"][c]
            S, j = es[i], 0
            while True:
                r = buscar(S, frase, j)
                if not r:
                    break
                j = r[0] + 1
                a, b = offs[i] + S["palabras"][r[1]]["start"], offs[i] + S["palabras"][r[2]]["end"]
                if desde is not None and a < desde - 0.01:
                    continue
                n += 1
                if n >= vez:
                    return round(a, 3), round(b, 3)
        f.append("YT21 %s %s: la voz de %s no dice «%s»%s: `%s` son palabras literales de la voz de esta mesa"
                 % (nom, que, ", ".join(claves), frase, " %d veces" % vez if vez > 1 else " después de su `dice`" if desde is not None else "", campo))
        return None

    out = dict(q)
    for grupo, uno in (("camara", "cámara"), ("eventos", "evento"), ("marcas", "marca")):
        lista = []
        for j, x in enumerate(q.get(grupo) or [] if isinstance(q.get(grupo) or [], list) else []):
            if not isinstance(x, dict):
                continue
            x = dict(x)
            que = "%s %d" % (uno, j + 1)
            if (x.get("dice") or "").strip() and not (grupo == "camara" and j == 0):
                r = donde(x, "dice", que)
                if r:
                    x.update(_t=r[1] if grupo == "camara" and x.get("al") == "fin" else r[0], _fin=r[1])
                else:
                    x.update(_t=None, _falla=True)
            elif grupo == "camara" and j and x.get("al") == "fin":
                x.update(_t=None, _al_fin=True)   # sin `dice` y `al: "fin"`: el encuadre al que la cámara llega cuando termina la mesa
            elif grupo == "camara" and j:
                f.append("YT21 %s %s: falta `dice` (las palabras de la voz con las que la cámara llega a ese encuadre; o `\"al\": \"fin\"` "
                         "para que llegue al terminar la mesa)" % (nom, que))
                x.update(_t=None, _falla=True)
            else:
                x.update(_t=round(o0, 3), _fin=round(o0, 3))
            if x.get("hasta_dice") and x.get("_t") is not None:
                r = donde(x, "hasta_dice", que, desde=x["_t"])
                if r:
                    x["_hasta"] = r[1]
                else:
                    x["_falla"] = True
            lista.append(x)
        out[grupo] = lista
    out["_fallas"] = len(f)
    return out, f


def entradas_maqueta(ctx, M):
    """Lo que ENTRA en una maqueta y cuándo: [(segundo del video, 'camara'|'marca'|tipo de evento, texto para la hoja)]."""
    q, out = M["maqueta"], []

    def lugar(v):
        return v if isinstance(v, str) else "(%s)" % ", ".join(str(x) for x in v) if isinstance(v, (list, tuple)) else ""
    for j, c in enumerate(q.get("camara") or []):
        if c.get("_t") is not None and not c.get("_falla"):
            out.append((c["_t"], "camara", "la cámara %s %s" % ("abre en" if j == 0 else "llega a", lugar(c.get("mira")))))
    for x in q.get("eventos") or []:
        if x.get("_t") is not None and not x.get("_falla"):
            sobre = x.get("lugar") or x.get("pieza") or x.get("centro") or x.get("desde")
            out.append((x["_t"], x.get("tipo") or "evento", "%s%s" % (x.get("tipo"), " (%s)" % lugar(sobre) if sobre else "")))
    for k in q.get("marcas") or []:
        if k.get("_t") is not None and not k.get("_falla"):
            out.append((k["_t"], "marca", "marca «%s»" % (k.get("texto") or "")))
    return sorted(out, key=lambda e: e[0])


def resumen_maqueta(ctx, M, a, b):
    """Para la hoja de golpes: lo que pasa en la maqueta de la mesa entre dos segundos."""
    if M.get("clase") != "maqueta":
        return ""
    xs = [txt for t, _, txt in entradas_maqueta(ctx, M) if a <= t < b]
    return "**maqueta 3D** (%s): %s" % (M["maqueta"].get("estilo"), "; ".join(xs)) if xs else ""


def paleta_maqueta(ctx):
    return (ctx.get("st") or {}).get("paleta") or (ctx.get("Y") or {}).get("paleta") or (ctx.get("E") or {}).get("paleta")


def maqueta_json(ctx, M, fps=FPS):
    """El maqueta.json de una mesa (referencias/diseno/maqueta3d.md, modo pieza): los segundos son relativos al inicio de la
    mesa y dura lo que la mesa; la paleta es la del video; va sin `capa`: el golpe de arriba, las cifras, los subtítulos y el
    pie con la atribución de los geodatos (`credito_maqueta`) son de la mesa."""
    q, ini = M["maqueta"], M["ini"]
    D = round(M["fin"] - M["ini"], 3)

    def limpio(x):
        return {k: v for k, v in x.items() if k not in MAQUETA_SOLO_PLANO and not k.startswith("_")}

    def t_de(t):
        return round(min(max(0.0, t - ini), D), 3)
    cam, ev, mk = [], [], []
    for j, c in enumerate(q.get("camara") or []):
        if c.get("_falla"):
            continue
        cam.append(dict(limpio(c), t=0.0 if j == 0 else round(max(0.0, D - 0.2), 3) if c.get("_al_fin") else t_de(c["_t"])))
    for x in q.get("eventos") or []:
        if x.get("_falla") or x.get("_t") is None:
            continue
        t = t_de(x["_t"] - float(x.get("adelanto") or 0.0))
        dur = float(x["dur"]) if isinstance(x.get("dur"), (int, float)) else (t_de(x["_hasta"] + 0.3) - t if x.get("_hasta") is not None else 2.0)
        ev.append(dict(limpio(x), t=t, dur=round(max(0.2, min(dur, D - t)), 3)))
    for k in q.get("marcas") or []:
        if k.get("_falla") or k.get("_t") is None:
            continue
        t = t_de(k["_t"] - LEAD)
        hasta = t + float(k["dura"]) if isinstance(k.get("dura"), (int, float)) else t_de(k["_hasta"] + 0.4) if k.get("_hasta") is not None else D
        mk.append(dict(limpio(k), t=t, hasta=round(min(max(hasta, t + 0.2), D), 3)))
    mundo = {"set": q.get("set"), "lugares": q.get("lugares") or {}, "piezas": q.get("piezas") or []}
    if isinstance(q.get("exageracion"), (int, float)):
        mundo["exageracion"] = q["exageracion"]
    mj = {"version": 1, "estilo": q.get("estilo"), "paleta": paleta_maqueta(ctx), "fps": min(MAQUETA_FPS[1], max(MAQUETA_FPS[0], int(fps))), "duracion_s": D, "mundo": mundo,
          "camara": cam, "eventos": sorted(ev, key=lambda x: x["t"]), "marcas": mk}
    if q.get("protagonista"):
        mj["protagonista"] = q["protagonista"]
    return mj


def maqueta_ruta(ctx, M):
    return os.path.join(ctx["trabajo"], "maquetas", M["id"], "maqueta.json")


def maqueta_huella(ctx, mj):
    """La huella de un maqueta.json y su lienzo (sin los fps: como los tableros, un clip a otros fps se rehace con --todo)."""
    return hashlib.sha1(("v1|%dx%d|" % tuple(regla(ctx, "MAQUETA_LIENZO")) + json.dumps({k: v for k, v in mj.items() if k != "fps"}, sort_keys=True,
                                                                                    ensure_ascii=False)).encode("utf-8")).hexdigest()[:16]


def nombre_mesa(ctx, M):
    es = ctx["es"]
    return "%s E%s" % (M["id"], "–".join(str(es[i]["n"]) for i in (M["idx"][0], M["idx"][-1])) if len(M["idx"]) > 1 else es[M["idx"][0]]["n"])


def revisar_maqueta(ctx, M, nom, respaldado):
    """Los gates de la maqueta de UNA mesa → (fallas, avisos). YT20 forma · YT21 concordancia con la voz (lo demás lo vio
    `maqueta_tiempos`) · YT23 carga · YT24 `maqueta3d.py check --pieza` (los gates M3D del motor, reenviados) · YT16 los
    números de una marca. Sobre los datos: nada de píxeles."""
    q, f, av = M["maqueta"], [], []
    E = estilos_maqueta()
    con_motor = [k for k, e in E.items() if e.get("motor") in motores_maqueta()]
    extra = sorted(k for k in q if not k.startswith("_") and k not in ("set", "estilo", "protagonista", "piezas", "lugares", "camara", "eventos", "marcas", "exageracion", "pie", "aviso"))
    if extra:
        f.append("YT20 %s: la maqueta no lleva %s: el golpe de arriba es el `titulo` de la mesa, las cifras son golpes y los subtítulos los pone la mesa "
                 "(van: set, estilo, protagonista, piezas, lugares, camara, eventos, marcas)" % (nom, ", ".join("`%s`" % k for k in extra)))
    if q.get("set") not in sets_maqueta():
        f.append("YT20 %s: el set «%s» no existe en design/sets3d/ (hay: %s; uno nuevo se arma con scripts/build_set3d.py)" % (nom, q.get("set"), ", ".join(sets_maqueta()) or "ninguno"))
    if q.get("estilo") not in E:
        f.append("YT20 %s: el estilo «%s» no está en el catálogo (design/sets3d/estilos.json); van: %s" % (nom, q.get("estilo"), " · ".join(con_motor)))
    elif q["estilo"] not in con_motor:
        f.append("YT20 %s: el estilo «%s» es de motor %s, que aún no renderiza; van: %s" % (nom, q["estilo"], E[q["estilo"]].get("motor"), " · ".join(con_motor)))
    pz = q.get("piezas")
    if not (isinstance(pz, list) and pz and all(isinstance(p, dict) and p.get("id") and p.get("tipo") for p in pz)):
        f.append("YT20 %s: `piezas` son una o más {id, tipo, …}: lo que hay sobre el mundo (los tipos: maqueta3d.py catalogo --para realizador)" % nom)
        pz = []
    if q.get("protagonista") and q["protagonista"] not in {p["id"] for p in pz}:
        f.append("YT20 %s: `protagonista` («%s») es el id de una de sus piezas (%s): la única que va en el acento"
                 % (nom, q["protagonista"], ", ".join(p["id"] for p in pz) or "no hay"))
    cam = q.get("camara") or []
    if not cam:
        f.append("YT20 %s: `camara` son una o más claves {mira, dist_km, azimut, elevacion}; la primera sin `dice`: es el encuadre con que abre la mesa" % nom)
    elif (cam[0].get("dice") or "").strip() or cam[0].get("al"):
        f.append("YT20 %s cámara 1: la primera clave va sin `dice` (ni `al`): es el encuadre con que abre la mesa; el movimiento empieza en la segunda" % nom)
    for j, c in enumerate(cam):
        faltan = [k for k in ("mira", "dist_km", "elevacion") if c.get(k) is None]
        if faltan:
            f.append("YT20 %s cámara %d: falta %s (mira = un lugar del set o [lon, lat]; dist_km = del ojo al punto; elevacion = grados sobre el horizonte)"
                     % (nom, j + 1, ", ".join("`%s`" % k for k in faltan)))
    for j, x in enumerate(q.get("eventos") or []):
        if not x.get("tipo") or not (isinstance(x.get("dur"), (int, float)) or x.get("hasta_dice")):
            f.append("YT20 %s evento %d: lleva `tipo` y `dur` (segundos) o `hasta_dice` (las palabras con las que termina)" % (nom, j + 1))
    for j, k in enumerate(q.get("marcas") or []):
        if not k.get("lugar") or not (k.get("texto") or "").strip():
            f.append("YT20 %s marca %d: lleva `lugar` (del set, de `lugares` o [lon, lat]) y `texto` (lo que dice el pin)" % (nom, j + 1))
            continue
        sin = sorted(x for x in numeros("%s %s" % (k.get("texto") or "", k.get("sub") or "")) if not respaldado(x))
        if sin:
            f.append("YT16 %s marca %d («%s»): «%s» no lo dice la voz, no está en los hechos de la mesa ni tiene respaldo en los datos" % (nom, j + 1, k["texto"], ", ".join(sin)))
    # YT21: la cámara llega a sus encuadres en el orden en que la voz los dice
    ts = [(j + 1, c["_t"]) for j, c in enumerate(cam) if c.get("_t") is not None and not c.get("_falla")]
    for (ja, ta), (jb, tb) in zip(ts, ts[1:]):
        if tb - ta < 1.0 / FPS:
            f.append("YT21 %s cámara %d: llega a los %.1f s y la clave %d a los %.1f s: las claves van en el orden en que la voz las dice (y no dos en la misma palabra)"
                     % (nom, jb, tb, ja, ta))
    # YT23: carga
    d = M["fin"] - M["ini"]
    lo, hi = regla(ctx, "MAQUETA_MIN_S"), regla(ctx, "MESA_S")[1]
    if not lo <= d <= hi:
        f.append("YT23 %s: la mesa de la maqueta dura %.1f s; va de %.0f a %.0f s (%s)" % (
            nom, d, lo, hi, "una maqueta corta no se entiende: súmale la escena vecina, o cuenta eso con piezas" if d < lo else "pártela: la maqueta para una parte y piezas para lo demás"))
    n = sum(1 for g in M["golpes"] if not g.get("_acto"))
    if n > regla(ctx, "MAQUETA_GOLPES"):
        f.append("YT23 %s: %d piezas con la maqueta (máximo %d): la maqueta es lo que se mira; lo demás va en otra mesa" % (nom, n, regla(ctx, "MAQUETA_GOLPES")))
    # YT24: los gates del motor (M3D), sobre el maqueta.json ya con sus segundos
    if not f and not q.get("_fallas"):
        ruta = maqueta_ruta(ctx, M)
        escribir(ruta, maqueta_json(ctx, M))
        W, H = regla(ctx, "MAQUETA_LIENZO")
        r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "maqueta3d.py"), "check", ruta, "--pieza", "--lienzo", "%dx%d" % (W, H)],
                           cwd=RAIZ, capture_output=True, text=True)
        desde = " (sus segundos cuentan desde el inicio de la mesa, %s; el json: %s)" % (VD_mmss(M["ini"]), rel(ruta))
        n0 = len(f)
        for ln in r.stdout.splitlines():
            ln = ln.strip()
            if ln.startswith("FALLA "):
                f.append("YT24 %s: %s%s" % (nom, ln[6:], desde))
            elif ln.startswith("aviso · "):
                av.append("YT24 %s: %s" % (nom, ln[8:]))
        if r.returncode and len(f) == n0:
            f.append("YT24 %s: `maqueta3d.py check --pieza` no corrió: %s" % (nom, " ".join((r.stderr or r.stdout).split())[-240:]))
    return f, av


def revisar_maquetas(ctx, mesas):
    """YT22 (un solo estilo de maqueta por video) y YT23 (cuántas maquetas caben en un video y en un capítulo) → fallas."""
    ms = [M for M in mesas if M["clase"] == "maqueta"]
    f = []
    tope, tope_cap = regla(ctx, "MAQUETAS_MAX"), regla(ctx, "MAQUETAS_CAP_MAX")
    por_cap = {}
    for k, M in enumerate(ms):
        nom = nombre_mesa(ctx, M)
        e0, e = ms[0]["maqueta"].get("estilo"), M["maqueta"].get("estilo")
        if e != e0:
            f.append("YT22 %s: su maqueta va en estilo «%s» y la primera del video (%s), en «%s»: un solo estilo de maqueta por video" % (nom, e, ms[0]["id"], e0))
        if k >= tope:
            f.append("YT23 %s: es la maqueta n.º %d del video (máximo %d): la maqueta es para cuando el lugar es la información; lo demás, con piezas" % (nom, k + 1, tope))
        por_cap[M["cap"]] = por_cap.get(M["cap"], 0) + 1
        if tope_cap and por_cap[M["cap"]] > tope_cap and k < tope:
            f.append("YT23 %s: es la maqueta n.º %d del capítulo %d (máximo %d por capítulo)" % (nom, por_cap[M["cap"]], M["cap"], tope_cap))
    return f


def clip_maqueta(ctx, M):
    """El clip ya renderizado de la maqueta de una mesa → (ruta, al día). «Al día» = su huella es la del plano de ahora."""
    cd = os.path.join(ctx["trabajo"], regla(ctx, "MAQUETA_CARPETA"))
    ruta = os.path.join(cd, M["id"] + ".mp4")
    try:
        h = leer(os.path.join(cd, "huellas.json")).get(M["id"]) or {}
    except (OSError, ValueError):
        h = {}
    return ruta, os.path.exists(ruta) and h.get("huella") == maqueta_huella(ctx, maqueta_json(ctx, M))


def efectos_maqueta(ctx, M):
    """Los efectos de sonido de una maqueta, en segundos del video: [(t, id)] (lo que escribió el render, o los `sfx` del plano)."""
    fe = os.path.join(ctx["trabajo"], regla(ctx, "MAQUETA_CARPETA"), M["id"] + ".efectos.json")
    try:
        lista = leer(fe)
    except (OSError, ValueError):
        mj = maqueta_json(ctx, M)
        lista = [[o["t"], o["sfx"]] for o in mj["eventos"] + mj["marcas"] if o.get("sfx")]
    return [(round(M["ini"] + float(t), 3), i) for t, i in lista]


def grabar_maquetas(ctx, mesas, fps=FPS, todo=False):
    """Los clips de las mesas con maqueta 3D: TRABAJO/maquetas/<mesa>/maqueta.json → `maqueta3d.py pieza` → TRABAJO/<carpeta>/
    <mesa>.mp4, del lienzo del formato y de la duración exacta de la mesa (con un cuadro clave por segundo: HyperFrames busca
    dentro del clip) y <mesa>.efectos.json. Solo se renderiza la que cambió (huellas.json; un clip se reusa por su contenido
    aunque la mesa cambie de número). MESA_RENDER=0 (maquetas de prueba): un doble del tamaño y la duración exactos, sin
    llamar al motor; un doble nunca cuenta como render. → 0 ok · 1 falla."""
    trabajo = ctx["trabajo"]
    W, H = regla(ctx, "MAQUETA_LIENZO")
    cd = os.path.join(trabajo, regla(ctx, "MAQUETA_CARPETA"))
    ms = [M for M in mesas if M["clase"] == "maqueta"]
    for d in glob.glob(os.path.join(trabajo, "maquetas", "*")):   # lo de una mesa que ya no lleva maqueta (o cambió de número)
        if os.path.basename(d) not in {M["id"] for M in ms}:
            shutil.rmtree(d, ignore_errors=True)
    if not ms:
        shutil.rmtree(cd, ignore_errors=True)
        return 0
    os.makedirs(cd, exist_ok=True)
    fh = os.path.join(cd, "huellas.json")
    antes = leer(fh) if os.path.exists(fh) else {}
    doble = os.environ.get("MESA_RENDER") == "0"
    viejos = {v.get("huella"): (mid, v) for mid, v in antes.items() if os.path.exists(os.path.join(cd, mid + ".mp4")) and (doble or not v.get("doble"))}
    tmp = os.path.join(cd, ".reuso")
    shutil.rmtree(tmp, ignore_errors=True)
    os.makedirs(tmp)
    ahora, faltan = {}, []
    for M in ms:
        mj = maqueta_json(ctx, M, fps)
        escribir(maqueta_ruta(ctx, M), mj)
        h = maqueta_huella(ctx, mj)
        if h in viejos and not todo:
            mid, v = viejos[h]
            for ext in (".mp4", ".efectos.json"):
                if os.path.exists(os.path.join(cd, mid + ext)):
                    shutil.copy2(os.path.join(cd, mid + ext), os.path.join(tmp, M["id"] + ext))
            ahora[M["id"]] = dict(v)
        else:
            faltan.append((M, mj, h))
    for g in glob.glob(os.path.join(cd, "*.mp4")) + glob.glob(os.path.join(cd, "*.efectos.json")):
        os.remove(g)
    for g in glob.glob(os.path.join(tmp, "*")):
        os.replace(g, os.path.join(cd, os.path.basename(g)))
    os.rmdir(tmp)
    escribir(fh, ahora)
    for M, mj, h in faltan:
        dst = os.path.join(cd, M["id"] + ".mp4")
        D, fps = mj["duracion_s"], mj["fps"]
        if doble:
            VD.ff("-f", "lavfi", "-i", "color=c=0x14100d:s=%dx%d:r=%d:d=%.4f" % (W, H, int(fps), D), "-g", str(int(fps)), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-an", dst)
            escribir(dst[:-4] + ".efectos.json", sorted([o["t"], o["sfx"]] for o in mj["eventos"] + mj["marcas"] if o.get("sfx")))
        else:
            crudo = os.path.join(trabajo, "maquetas", M["id"], "pieza.mp4")
            for viejo in (crudo, crudo[:-4] + ".efectos.json"):
                if os.path.exists(viejo):
                    os.remove(viejo)
            rc = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "maqueta3d.py"), "pieza", maqueta_ruta(ctx, M), "--lienzo", "%dx%d" % (W, H),
                                 "--salida", crudo], cwd=RAIZ).returncode
            if rc or not os.path.exists(crudo):
                return falla("la maqueta de %s no se renderizó: lo que dijo el motor está arriba (maqueta3d.py pieza %s --lienzo %dx%d; sus gates: `plano --check`; el registro del render: %s)"
                             % (nombre_mesa(ctx, M), rel(maqueta_ruta(ctx, M)), W, H, rel(crudo[:-4] + ".render.log")))
            VD.ff("-i", crudo, "-g", str(int(fps)), "-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p", "-an", dst)
            if os.path.exists(crudo[:-4] + ".efectos.json"):
                shutil.copy2(crudo[:-4] + ".efectos.json", dst[:-4] + ".efectos.json")
            os.remove(crudo)   # queda el clip con sus cuadros clave; el proyecto y el registro del render siguen en maquetas/<mesa>/
        d = VD.ffprobe_dur(dst)
        if abs(d - D) > 2.0 / int(fps) + 0.05:
            return falla("el clip de la maqueta de %s dura %.2f s y su mesa %.2f s" % (nombre_mesa(ctx, M), d, D))
        ahora[M["id"]] = {"huella": h, "doble": doble, "dur": D, "lienzo": "%dx%d" % (W, H)}
        escribir(fh, ahora)
    if faltan:
        print("maquetas: %d de %d %s (%s) → %s" % (len(faltan), len(ms), "dobles sin render (MESA_RENDER=0)" if doble else "renderizadas",
                                                    ", ".join(M["id"] for M, _, _ in faltan), rel(cd)))
    else:
        print("maquetas: nada que renderizar (%d al día) → %s" % (len(ms), rel(cd)))
    return 0


def digesto_maqueta(ctx):
    """Lo que el realizador necesita para decidir una maqueta 3D: cuándo va, los estilos, los sets y los lugares del set que la
    voz nombra (con su id). → renglones para el digesto."""
    E = estilos_maqueta()
    L = ["", "## Maqueta 3D (opcional: solo cuando el LUGAR es la información; ≤ %d por video%s, un solo estilo; mesa de ≥ %.0f s)" % (
        regla(ctx, "MAQUETAS_MAX"), " y ≤ %d por capítulo" % regla(ctx, "MAQUETAS_CAP_MAX") if regla(ctx, "MAQUETAS_CAP_MAX") else "", regla(ctx, "MAQUETA_MIN_S")),
        "  bloque `maqueta` a nivel de mesa: referencias/flujo-mesa.md («La maqueta»). Los ids de lugar: minúsculas, sin tildes y con guiones."]
    L.append("  estilos: %s" % " · ".join("%s (%s)" % (k, (e.get("cuando") or "").split(":")[0].split(".")[0][:60]) for k, e in E.items() if e.get("motor") in motores_maqueta()))
    for sid in sets_maqueta():
        lug = lugares_maqueta(sid)
        dichos = []
        for lid, l in lug.items():
            nombre = l.get("nombre") or lid
            if len(VD._plano(nombre)) < 5:
                continue
            for i, S in enumerate(ctx["es"]):
                r = buscar(S, nombre, 0) if S.get("palabras") else None
                if r:
                    dichos.append("%s («%s», %s a los %.1f s)" % (lid, nombre, S["clave"], ctx["offs"][i] + S["palabras"][r[1]]["start"]))
                    break
        L.append("  set %s: %d lugares (las 22 cabeceras y los pueblos de OpenStreetMap). La voz nombra: %s" % (sid, len(lug), "; ".join(dichos[:14]) or "ninguno por su nombre"))
    # El vocabulario de la maqueta (piezas y eventos con sus parámetros) pesa unos 200 mil caracteres, tres veces el resto
    # del digesto, y casi ningún plano lleva maqueta: iba entero en cada digesto y el realizador lo esquivaba guardando el
    # digesto a un archivo y leyéndolo por partes (24 K de contexto de más en la historia de MarbEx). Ahora se pide.
    n = len(catalogo_maqueta())
    L.append("  vocabulario (piezas y eventos con sus parámetros, %d renglones): solo si vas a poner una maqueta, y solo su escala → "
             "python3 scripts/maqueta3d.py catalogo --para realizador --escala pais|ciudad|esquema" % n)
    return L


def catalogo_maqueta():
    """El vocabulario de la maqueta para el realizador (maqueta3d.py catalogo --para realizador), solo lo que dibujan los
    motores con render (motores_maqueta). → renglones; vacío si no se puede leer."""
    try:
        import maqueta3d
        mot = motores_maqueta()
        return maqueta3d.lineas_catalogo("realizador", motor=mot[0] if len(mot) == 1 else None)
    except (ImportError, OSError, ValueError, KeyError) as e:   # el digesto no se cae por el catálogo, pero lo dice
        return ["(no se pudo leer el catálogo de la maqueta: %s; python3 scripts/maqueta3d.py catalogo --para realizador)" % e]


# ---------- la mesa con oficio, común al vertical (video_hf.py) y al 16:9 (youtube_hf.py) ----------
# (2026-11-20: subido desde video_hf.py para que /youtube-long tenga lo mismo: CSS, colores, entradas, superficie, miniaturas)
CSS_OFICIO = """.superficie{position:absolute;left:0;top:0;width:100%;height:100%;z-index:0}
.sup-corcho{background:radial-gradient(rgba(0,0,0,.30) 1.6px,transparent 2.2px) 0 0/15px 15px,radial-gradient(900px 1200px at 46% 38%,$corcho2 0%,$corcho 55%,$fondo 100%)}
.sup-expediente{background:repeating-linear-gradient(0deg,rgba(0,0,0,.07) 0 2px,transparent 2px 7px),radial-gradient(900px 1200px at 46% 38%,$exped2 0%,$exped 58%,$fondo 100%)}
.carpeta{position:absolute;z-index:95;background:$kraft;border-radius:8px 18px 18px 18px;box-shadow:0 50px 90px rgba(0,0,0,.6)}
.carpeta .pest{position:absolute;left:44px;top:-78px;height:84px;background:$kraft;border-radius:18px 18px 0 0;padding:20px 38px 0;font-size:54px;color:$tinta;white-space:nowrap}
.carpeta .etq{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);background:$papel;padding:24px 40px 20px;text-align:center;color:$tinta}
.carpeta .etq .mono{font-size:24px;font-weight:700}
.carpeta .etq .cond{font-size:64px;margin-top:6px}
.mano{font-family:'Instrument Serif',serif;font-style:italic;text-transform:none;letter-spacing:0}
.tec{opacity:0}
.odo{display:inline-block;height:.94em;overflow:hidden;vertical-align:top}
.odo b{display:block;font-weight:inherit}
.odo i{display:block;font-style:normal;height:.94em;line-height:.94em}
.foto.pol{padding:18px 18px 0}
.foto .leche{position:absolute;inset:0;background:$papel2}
.lente{position:absolute;border-radius:50%;overflow:hidden;border:10px solid $papel;background:$papel2;box-shadow:0 26px 50px rgba(0,0,0,.6),inset 0 0 30px rgba(0,0,0,.35)}
.lente img{position:absolute;display:block;max-width:none}
.lente-mango{position:absolute;width:30px;height:150px;background:$tinta;border:5px solid $papel;border-radius:12px;transform:rotate(-45deg);transform-origin:50% 0}
.sello{position:absolute;border:8px solid $acento;color:$acento;background:$sellofondo;padding:12px 22px 8px;white-space:nowrap;opacity:0;box-shadow:0 0 0 3px $sellofondo}
.escaner{position:absolute;height:100px;opacity:0;background:linear-gradient(180deg,transparent 0%,$luzesc 44%,$papel 50%,$luzesc 56%,transparent 100%);mix-blend-mode:screen}
.flip{position:relative;transform-style:preserve-3d}
.flip .cara{-webkit-backface-visibility:hidden;backface-visibility:hidden}
.flip .dorso{position:absolute;left:0;top:0;right:0;bottom:0;transform:rotateY(180deg);-webkit-backface-visibility:hidden;backface-visibility:hidden;background:$papel2;padding:28px 36px;display:flex;flex-direction:column;justify-content:center;gap:8px;border-top:12px solid $cafe}
.flip .dorso .k{font-size:24px;color:$sepia;font-weight:600}
.flip .dorso .mano{font-size:88px;line-height:.98;color:$tinta}
.flip .dorso .mano2{font-family:'Instrument Serif',serif;font-style:italic;font-size:46px;line-height:1.05;color:$sepia2}
.cita .w.tapa{color:$tinta;background-image:linear-gradient($tinta,$tinta);background-repeat:no-repeat;background-position:100% 0;background-size:100% 100%;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.cita.grab{background:$mesa2;border:1px solid $filo;border-left:14px solid $acento;color:$papel}
.cita.grab .q{color:$papel}
.cita.grab .w.tapa{color:$papel;background-image:linear-gradient($papel,$papel)}
.cita.grab .c{color:$gris}
.cita .og{font-size:24px;font-weight:700;color:$acento}
.onda{display:flex;align-items:center;justify-content:center;gap:8px;height:140px;margin:10px 0 18px}
.onda i{display:block;width:10px;border-radius:5px;background:$acento;transform:scaleY(.15)}
.contador{position:absolute;background:$mesa2;border:1px solid $filo;color:$papel;padding:12px 26px 14px;text-align:center;box-shadow:0 18px 36px rgba(0,0,0,.55)}
.contador .v{font-size:130px;color:$acento}
.contador .l{font-size:28px;margin-top:4px}
.regla{background:$mesa2;border:1px solid $filo;padding:22px 34px 18px;color:$papel}
.regla .an{height:.94em;overflow:hidden;font-size:190px;color:$acento;font-family:'Archivo',sans-serif;font-stretch:62%;font-weight:800;line-height:.94}
.regla .an b{display:block;font-weight:inherit}
.regla .an i{display:block;font-style:normal;height:.94em;line-height:.94em}
.regla .eje{position:relative;height:150px;margin-top:18px}
.regla .tk{position:absolute;left:0;right:0;top:22px;height:22px}
.regla .ln{position:absolute;left:0;right:0;top:44px;height:4px;background:$papel}
.regla .cur{position:absolute;left:-3px;top:0;width:6px;height:72px;background:$papel}
.regla .pt{position:absolute;top:34px;width:24px;height:24px;margin-left:-12px;border-radius:50%;background:$acento;opacity:0}
.regla .et{position:absolute;font-family:'JetBrains Mono',monospace;font-size:26px;white-space:nowrap;opacity:0;color:$papel}
.regla .et b{color:$acento}
.cien{position:relative;width:440px;height:500px;margin-top:16px}
.cien i{position:absolute;left:0;height:50px;background:radial-gradient(circle at 22px 12px,$acento 0 9px,transparent 9.5px),radial-gradient(14px 15px at 22px 38px,$acento 0 98%,transparent 100%);background-size:44px 50px}
.cien i.base{top:0;width:440px;height:500px;background:radial-gradient(circle at 22px 12px,$filo 0 9px,transparent 9.5px),radial-gradient(14px 15px at 22px 38px,$filo 0 98%,transparent 100%);background-size:44px 50px}
.pts{margin-top:16px}
.pts i{display:block;height:10px;margin-bottom:2px;background:radial-gradient(circle,$acento 0 3.6px,transparent 4px) 0 0/11.8px 10px repeat-x}
.pts .r{font-size:22px;color:$gris;margin-top:10px}
.equi{background:$papel;color:$tinta;padding:16px 22px 18px;margin-top:18px;opacity:0}
.equi .k{font-size:22px;color:$sepia;font-weight:700}
.equi .t{font-size:44px;margin-top:8px}
.sigla{background:$mesa2;border:1px solid $filo;padding:24px 34px 26px;color:$papel}
.sigla .sg{font-size:150px;line-height:1;letter-spacing:.02em}
.sigla b{color:$acento;font-weight:inherit}
.sigla .ln{font-size:60px;margin-top:4px;height:60px;opacity:0}
.sigla .sub{margin-top:16px;font-size:24px;color:$acento}
.cree{background:$papel;padding:24px 30px;color:$tinta}
.cree .k,.es .k{font-size:22px;color:$sepia;font-weight:700}
.cree .t{position:relative;font-size:60px;margin-top:10px}
.cree .tc{position:absolute;left:-8px;right:-8px;height:10px;background:$acento;transform-origin:0 50%}
.es{background:$papel2;padding:26px 30px 24px;border-top:12px solid $acento;margin-top:22px;color:$tinta;opacity:0}
.es .t{font-size:52px;line-height:1.04;margin-top:10px}
.es .f{font-size:20px;margin-top:12px;font-weight:700}
.etapas{position:relative;background:$mesa2;border:1px solid $filo;padding:26px 34px 22px;color:$papel}
.etapas .tr{position:absolute;left:46px;top:58px;width:4px;background:$filo}
.etapas .et{position:relative;display:flex;align-items:center;gap:26px;height:64px}
.etapas .et i{flex:none;width:28px;height:28px;border-radius:50%;border:4px solid $papel;box-sizing:border-box}
.etapas .et span{font-size:42px}
.etapas .fut{opacity:.35}
.etapas .hoy i{background:$acento;border-color:$acento}
.etapas .hoy span{color:$acento}
.etapas .mk{position:absolute;right:30px;background:$acento;color:$tinta;padding:8px 14px 6px;font-size:30px;box-shadow:0 10px 22px rgba(0,0,0,.5)}
.cambio{background:$hoja;padding:26px 30px 30px;color:$tinta}
.cambio .k{font-size:22px;color:$sepia;font-weight:700}
.cambio .x{font-family:'Instrument Serif',serif;font-size:44px;line-height:1.25;margin-top:14px}
.cambio .q{position:relative;display:inline-block}
.cambio .q i{position:absolute;left:-3px;right:-3px;top:54%;height:5px;background:$tinta;transform-origin:0 50%;transform:scaleX(0)}
.cambio .p{font-family:'JetBrains Mono',monospace;font-weight:800;font-size:36px;background:linear-gradient(transparent 52%,$acento 52%)}
.cambio .nt{font-size:44px;line-height:1.05;color:$sepia2;margin-top:16px;opacity:0}
.tray{position:relative;background:$mesa2;border:1px solid $filo;padding:26px 30px;color:$papel}
.tray .cab{display:flex;align-items:center;gap:24px}
.tray .ret{flex:none;position:relative;width:120px;height:120px;border-radius:50%;overflow:hidden;border:6px solid $papel;background:$papel2}
.tray .ret img{position:absolute;display:block}
.tray .n{font-size:56px}
.tray .k{font-size:22px;color:$gris;margin-top:6px}
.tray .ln{position:absolute;left:94px;top:184px;width:5px;background:$filo2;transform-origin:50% 0}
.tray .cg{display:flex;align-items:center;gap:26px;margin:34px 0 0 44px;opacity:0}
.tray .cg i{flex:none;width:44px;height:44px;border-radius:50%;background:$papel}
.tray .cg .a{font-size:22px;color:$acento;font-weight:700}
.tray .cg .c{font-size:44px}
.tray .cg.hoy i{background:$acento;box-shadow:0 0 0 7px $sellofondo}
.tray .cg.hoy .c{color:$acento}
.hilo-tag{position:absolute;background:$papel2;color:$tinta;font-size:40px;padding:10px 16px 6px;white-space:nowrap;opacity:0;box-shadow:0 10px 22px rgba(0,0,0,.5)}
.luz{position:absolute;pointer-events:none;opacity:0}
.modulo.papel{background:$papel;padding:18px}
.modulo .mod{position:relative}
.modulo .pie-mod{font-size:22px;color:$sepia;padding:10px 4px 0}"""   # sin salto final: va entre dos renglones del CSS de cada formato


def mezcla(c1, c2, k):
    """Un color entre dos hex (k = 0 → c1, 1 → c2)."""
    a = [int(c1.lstrip("#")[i:i + 2], 16) for i in (0, 2, 4)]
    b = [int(c2.lstrip("#")[i:i + 2], 16) for i in (0, 2, 4)]
    return "#%02x%02x%02x" % tuple(int(round(x + (y - x) * k)) for x, y in zip(a, b))


def colores_mesa(E):
    """Los colores de la mesa (vertical y 16:9): los del tema más los tonos derivados y los de la mesa con oficio (ningún hex
    suelto en el dibujo)."""
    C = colores(E)
    C.update(sepia=mezcla(C["tinta"], C["papel"], 0.36), sepia2=mezcla(C["tinta"], C["papel"], 0.14), sombra=mezcla(C["mesa2"], "#000000", 0.3),
             hoja=mezcla(C["papel"], "#ffffff", 0.5), mar=mezcla(C["papel2"], C["cafe"], 0.1), tierra=mezcla(C["papel2"], C["cafe"], 0.34),
             costa=mezcla(C["papel2"], C["tinta"], 0.5), luz=mezcla(C["mesa"], "#ffffff", 0.055), fondo=mezcla(C["mesa"], "#000000", 0.4),
             filo="rgba(%d,%d,%d,.22)" % tuple(int(C["papel"].lstrip("#")[i:i + 2], 16) for i in (0, 2, 4)),
             filo2="rgba(%d,%d,%d,.85)" % tuple(int(C["papel"].lstrip("#")[i:i + 2], 16) for i in (0, 2, 4)))
    # la mesa con oficio (2026-11-18): las superficies por tramo y la carpeta salen del tema (ningún color fuera de la paleta)
    C.update(corcho=mezcla(C["mesa"], C["acento"], 0.16), corcho2=mezcla(C["mesa"], C["acento"], 0.24),
             exped=mezcla(C["mesa"], C["papel2"], 0.10), exped2=mezcla(C["mesa"], C["papel2"], 0.17),
             kraft=mezcla(C["papel2"], C["acento"], 0.24),
             sellofondo="rgba(%d,%d,%d,.82)" % tuple(int(C["tinta"].lstrip("#")[i:i + 2], 16) for i in (0, 2, 4)),
             luzesc="rgba(%d,%d,%d,.42)" % tuple(int(C["papel"].lstrip("#")[i:i + 2], 16) for i in (0, 2, 4)))
    C["minivars"] = ";".join("--mini-%s:%s" % kv for kv in MINI.items())
    return C


# 3c · la paleta de las MINIATURAS 3D (los materiales de juguete: teja, pared encalada, agua, árbol…); los módulos la leen
# por variable (--mini-teja) desde video/mesa/miniatura.js; el acento y el papel siguen siendo los del tema
MINI = {"base": "#EAE6DF", "canto": "#CFC9BF", "teja": "#B45E3A", "pared": "#F1EDE4", "madera": "#6B4A2E", "oscuro": "#2E3138",
        "verde": "#5E9B54", "agua": "#4F9BD6", "amarillo": "#E2B53E", "azul": "#6FA3D6", "rosa": "#E8B8A0", "ocre": "#D9C27A",
        "piedra": "#E9E5DD", "metal": "#9AA0A8", "vidrio": "#3B4250", "gris": "#B8B2A8"}


def usa_miniaturas(mesas):
    """¿Alguna mesa trae una miniatura 3D (un módulo cuya ficha dice "motor": "three")?"""
    cat = modulos()
    return any(g.get("tipo") == "modulo" and (cat.get(g.get("modulo")) or {}).get("motor") == "three" for M in mesas for g in M.get("golpes") or [])


def tres_js(P, mesas):
    from versiones import THREE_DIR
    """three.js (del repositorio, design/vendor/) y el runtime de las miniaturas en el proyecto, solo si el video las usa →
    las etiquetas del <head>. El render no llama a la red."""
    if not usa_miniaturas(mesas):
        return ""
    for f in ("three.module.js", "three.core.js"):
        enlazar(os.path.join(THREE_DIR, f), os.path.join(P, "assets", "vendor", "three", f))
    enlazar(os.path.join(RAIZ, "video", "mesa", "miniatura.js"), os.path.join(P, "assets", "vendor", "miniatura.js"))
    return ('\n    <script type="module">import * as T from "./assets/vendor/three/three.module.js"; window.THREE = T;</script>'
            '\n    <script src="assets/vendor/miniatura.js"></script>')


SUPERFICIE_ACTO = {2: "corcho", 3: "expediente"}   # la superficie de cada tramo (el plano la cambia con `"superficie"` en la mesa)
ENTRADA_TIPO = {"recorte": "reparte", "persona": "desliza", "fecha": "asienta", "cifra": "asienta", "regla": "desliza", "modulo": "asienta",
                "etapas": "desliza", "cambio": "asienta", "trayectoria": "desliza"}


def entrada_de(g, previa):
    """Cómo entra una pieza: la del plano (`entrada`), o la de su tipo; nunca la misma que la pieza anterior (el ciclo sigue)."""
    if g.get("entrada") in ENTRADAS:
        return g["entrada"]
    e = ENTRADA_TIPO.get(g.get("tipo"), "cae")
    if previa and previa[1] == e:
        e = ENTRADAS[(ENTRADAS.index(e) + 1) % len(ENTRADAS)]
    return e


def ancho_cifra_oficio(g, w, W):
    """3b: la cifra crece a lo ancho si lleva sus cien figuras (`cada100`) o sus puntos (`puntos`)."""
    if cada100_de(g):
        w = min(W, max(w, 440 + 70))
    if puntos_de(g):
        w = min(W, max(w, 472 + 70))
    return w


def alto_cifra_oficio(g, w):
    """3b: lo que la cifra crece hacia abajo con `cada100`, `puntos` y `equivale` (las medidas de CSS_OFICIO)."""
    n100, pts = cada100_de(g), puntos_de(g)
    eq = g.get("equivale") if isinstance(g.get("equivale"), dict) and g["equivale"].get("texto") else None
    h = (16 + 50 * -(-n100 // 10) if n100 else 0) + (16 + 12 * -(-pts[0] // 40) + 36 if pts else 0)
    return h + (18 + 16 + 26 + 8 + 44 * renglones(eq["texto"], 44, w - 110) + 16 if eq else 0)


def medida_oficio(g, W, elenco, ancho_pieza):
    """(ancho, alto, extras) de las piezas de la mesa con oficio que miden lo mismo en los dos formatos (CSS_OFICIO): la sigla
    y la tacha del término, etapas, cambio, trayectoria, regla y módulo; None si la pieza no es de esas. `W` es el ancho que
    deja la mesa y `ancho_pieza` el de una pieza completa del formato."""
    t = g.get("tipo")
    if t == "termino" and isinstance(g.get("sigla"), list) and g["sigla"]:   # 3b: la sigla que se abre
        w = min(W, ancho_pieza)
        return w, 24 + 150 + 16 + 64 * len(g["sigla"]) + (46 if g.get("sigla_sub") else 0) + 26, {}
    if t == "termino" and isinstance(g.get("tacha"), dict) and g["tacha"].get("es"):   # 3b: lo que se cree, tachado
        w = min(W, ancho_pieza)
        tc = g["tacha"]
        return w, (24 + 26 + 10 + 57 * renglones(g.get("texto"), 60, w - 70) + 24) + 22 + (12 + 24 + 26 + 10 + 54 * renglones(tc["es"], 52, w - 70, False)
                                                                                         + (34 if tc.get("fuente") else 0) + 24), {}
    if t == "etapas":
        return min(W, ancho_pieza), 26 + 64 * len(g.get("etapas") or PROCESO_PENAL) + 22, {}
    if t == "cambio":
        w = min(W, ancho_pieza)
        txt = "%s %s" % (g.get("antes") or "", diferencia(g.get("antes"), g.get("despues"))[2])
        return w, 26 + 26 + 14 + int(44 * 1.25) * renglones(txt, 44, w - 60, False) + (16 + 48 * renglones(g.get("nota"), 44, w - 60, False) if g.get("nota") else 0) + 30, {}
    if t == "trayectoria":
        ret = retrato_de(elenco, {"persona": g.get("persona")})
        return min(W, ancho_pieza), 26 + 132 + 20 + 78 * len([c for c in g.get("cargos") or [] if isinstance(c, dict)]) + 26, {"ret": ret}
    if t == "regla":
        return min(W, ancho_pieza), 22 + 179 + 18 + 150 + 18, {}
    if t == "modulo":
        fi = modulos().get(g.get("modulo")) or {}
        mw, mh = [int(v) for v in (fi.get("tamano") or [600, 400])[:2]]
        pad = 0 if fi.get("fondo", "papel") == "ninguno" else 36
        f = min(1.0, W / float(mw + pad))   # medida base; si no cabe a lo ancho, la pieza entera va a escala
        return mw + pad, mh + pad + (40 if g.get("pie") else 0), ({"f": round(f, 3)} if f < 1 else {})
    return None


def lineas_oficio(rol):
    """Las líneas del digesto del realizador (vertical y 16:9) con la mesa con oficio: lo que cada pieza puede hacer al entrar,
    los tipos nuevos, las piezas para explicar, la portada, el catálogo de módulos (mesa_modulo.py) y el brief al constructor."""
    L = []
    L.append("\n## La mesa con oficio (%s): ≥ 1 por mesa de piezas" % rol)
    L.append("  opciones: foto `revela` · foto `lupa` {x, y, zoom, dice} · persona `voltea` (+ `voltea_dice`) · `sello` + `sello_dice` (lo que no se probó) · "
          "recorte `escanea` · cita `tapa` · cita `grabada` · lista `cuenta` · fecha calendario `desde` + `iso` · `silencio` (la revelación)")
    L.append("  tipos: `regla` {desde, hasta, marcas[{anio, texto, dice}]} · `hilo` {de, a, texto} · `luz` {a} · `modulo` {modulo, datos}")
    L.append("  para explicar (3b): cifra `cada100` · cifra `puntos` {cada, rotulo} · cifra `equivale` {texto, dice} · termino `sigla` [palabras] (+ `sigla_sub`) · "
          "termino `tacha` {es, fuente, dice} · `etapas` {etapas?, hoy, hoy_dice, rotulo} · `cambio` {titulo, antes, despues, url, cambio_dice, nota} · "
          "`trayectoria` {persona, kicker, cargos[{anio, cargo, dice}]}")
    L.append("  portada (arriba de `mesas`): {\"sello\": …, \"sello_sub\": …} · {} · false")
    import mesa_modulo as MM   # noqa: E402
    for x in MM.catalogo():
        ps = ", ".join("%s%s" % (k, "*" if d.get("requerido") else "") for k, d in (x.get("parametros") or {}).items())
        L.append("  módulo %s (%s): %s · cuándo: %s · datos: %s · ejemplo %s" % (x["id"], x.get("clase"), x.get("descripcion"), x.get("cuando"), ps,
                                                                           json.dumps((x.get("ejemplo") or {}).get("datos"), ensure_ascii=False)))
    L.append("  ¿no hay pieza para lo que la voz nombra? brief {\"motor\": \"mesa\", tipo_sugerido, clase, que_se_ve, datos, frase} (≤ 2 por video)")
    return L
