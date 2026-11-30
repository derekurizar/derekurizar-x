"""Evento «procesaringenio»: el ingenio de azúcar por ETAPAS sobre una pieza `ingeniocorte`, cada una cuando la voz la
nombra y quieta entre pasos: `abrir`/`cerrar` (la carcasa a un `a` 0–1), `descarga`, `picado`, `molinos` (agua sobre los
que siguen al primero, sin numerar), `bagazo` (a calderas: fuego y humo), `vapor` (a la turbina; se encienden las
lámparas), `clarificar`, `evaporar`, `tachos`, `centrifugar`, `secar`, `ensacar` y `todo`. El color de lo que corre entre
estaciones cuenta el hilo: caña verde → jugo turbio → claro → miel ámbar → cristal blanco. Esquema genérico (sin número
de molinos, temperaturas ni marcas).

Las estaciones salen de los lugares que PUBLICA la pieza (`_lugares`: bascula, descarga, picado, molinos, calderas,
turbina, clarificador, evaporadores, tachos, centrifugas, secadora, ensacado, chimenea; se aceptan nombres parecidos). La
que falte se pone en la línea del proceso a lo largo del `rumbo` de la pieza (con aviso). A la pieza le dice en qué fase va
por el canal oficial `ctx.fase(pieza, nombre, avance)` (m412): «abrir» (la carcasa, 0–1), «lamparas» (0–1) y una por
estación con su intensidad (1 activa, 0.4 en marcha suave).
Resuelto: {pieza, x, y, rumbo, tamano, semilla, abierto0, tramo, a, previas, resalta, est: {nombre: [x, y]}, foco [x, y]}."""

import math

TRAMOS = ("abrir", "cerrar", "descarga", "picado", "molinos", "bagazo", "vapor", "clarificar", "evaporar", "tachos",
          "centrifugar", "secar", "ensacar", "todo")
# las estaciones en el orden de la línea y su posición por defecto (u en m × tamano, a lo largo del rumbo)
ESTACIONES = ("bascula", "descarga", "picado", "molinos", "calderas", "turbina", "clarificador", "evaporadores", "tachos",
              "centrifugas", "secadora", "ensacado", "chimenea")
DEFECTO = {"bascula": (-62, -10), "descarga": (-50, 0), "picado": (-40, 0), "molinos": (-27, 0), "calderas": (-25, 18),
           "turbina": (-10, 20), "clarificador": (-8, 0), "evaporadores": (6, 0), "tachos": (18, 0), "centrifugas": (29, 0),
           "secadora": (40, 0), "ensacado": (52, 0), "chimenea": (-30, 24)}
ALIAS = {"bascula": ("bascul",), "descarga": ("descarg", "volteo", "recepcion"), "picado": ("picad", "cuchill", "desfibr"),
         "molinos": ("molin", "tandem"), "calderas": ("calder",), "turbina": ("turbin", "generador"),
         "clarificador": ("clarific",), "evaporadores": ("evapor",), "tachos": ("tacho",), "centrifugas": ("centrif",),
         "secadora": ("secad",), "ensacado": ("ensac", "saco"), "chimenea": ("chimen",)}
# dónde pasa cada tramo (para los gates)
FOCO = {"abrir": "molinos", "cerrar": "molinos", "descarga": "descarga", "picado": "picado", "molinos": "molinos",
        "bagazo": "calderas", "vapor": "turbina", "clarificar": "clarificador", "evaporar": "evaporadores", "tachos": "tachos",
        "centrifugar": "centrifugas", "secar": "secadora", "ensacar": "ensacado", "todo": "clarificador"}


def _norm(s):
    s = str(s).lower()
    for a, b in (("á", "a"), ("é", "e"), ("í", "i"), ("ó", "o"), ("ú", "u"), ("ñ", "n")):
        s = s.replace(a, b)
    return s.split(".")[-1]


def resolver(e, X, que):
    pid = e["pieza"]
    pz = X.por_id.get(pid)
    if not pz:
        raise X.m3.Falla("M3D2", "%s: la pieza «%s» no está en mundo.piezas (procesaringenio corre sobre esa ingeniocorte)" % (que, pid))
    if pz.get("tipo") not in (None, "ingeniocorte"):
        raise X.m3.Falla("M3D2", "%s: «%s» es %s; procesaringenio necesita una ingeniocorte" % (que, pid, pz.get("tipo")))
    tramo = str(e.get("tramo", ""))
    if tramo not in TRAMOS:
        raise X.m3.Falla("M3D2", "%s: `tramo` es uno de %s" % (que, ", ".join(TRAMOS)))
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    tam = float(pz.get("tamano", 1) or 1)
    k = tam / um
    rumbo = float(pz.get("rumbo", 0) or 0)
    a = math.radians(rumbo)
    ux, uy = math.cos(a), math.sin(a)
    lug = pz.get("_lugares") or {}
    est, faltan = {}, []
    for nombre in ESTACIONES:
        hall = None
        for clave, L in lug.items():
            n = _norm(clave)
            if n == nombre or any(n.startswith(p) for p in ALIAS[nombre]):
                if isinstance(L, dict) and "x" in L and "y" in L:
                    hall = [round(float(L["x"]), 3), round(float(L["y"]), 3)]
                    break
        if hall is None:
            u, v = DEFECTO[nombre]
            hall = [round(pz["x"] + (u * ux - v * uy) * k, 3), round(pz["y"] + (u * uy + v * ux) * k, 3)]
            faltan.append(nombre)
        est[nombre] = hall
    if faltan:
        X.avisos.append("%s: la ingeniocorte «%s» no publica %s: van en la línea del proceso por defecto" % (que, pid, ", ".join(faltan)))
    defa = 1.0 if tramo == "abrir" else 0.0
    av = e.get("a")
    av = defa if av is None else max(0.0, min(1.0, float(av)))
    foco = est[FOCO[tramo]]
    return {"pieza": pid, "x": pz["x"], "y": pz["y"], "rumbo": rumbo, "tamano": tam, "semilla": int(pz.get("semilla", 1) or 1),
            "abierto0": max(0.0, min(1.0, float(pz.get("abierto", 0) or 0))), "tramo": tramo, "a": av,
            "previas": bool(e.get("previas", True)), "resalta": bool(e.get("resalta", True)), "est": est,
            "foco": [foco[0], foco[1]]}


def puntos(e, u, G):
    """Donde pasa: la estación del tramo (con `todo`, la línea entera)."""
    if e["tramo"] == "todo":
        return [tuple(e["est"][n]) for n in ("descarga", "molinos", "clarificador", "tachos", "ensacado")]
    return [tuple(e["foco"])]


def origen(e, G):
    return tuple(e["foco"])
