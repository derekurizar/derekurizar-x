"""Pieza «suelocorte»: bloque-diagrama GENÉRICO de un terreno urbano cortado de frente (esquema, no a escala, sin lugar
real): a la izquierda roca firme, a la derecha sedimento blando sobre la roca; encima dos edificios gemelos con su
cimiento visible en el corte y, entre ellos, una perforadora geotécnica genérica sobre un camión chico con técnicos que
sacan y revisan muestras. Centrado en `lugar` y orientado por `rumbo` (u: de la roca al blando; v: a su izquierda; la
CARA del corte es v = −WV y se ve de frente con azimut = rumbo). METROS × `tamano`; z = altura sobre el piso del terreno.

- EL BLOQUE: u de −L a +L, v de −WV a +WV, D de hondo; se apoya en el suelo del mundo (el terreno queda D más arriba).
- El techo de la roca baja de −1.5 m (izquierda) a −espesor_blando × D (derecha) entre u = −18 y u = 14.
- `obra` agranda la perforadora, su mesa y sus técnicos alrededor de la torre (U_PERF, V_PERF), para que se lean con la
  cámara lejos (maqueta, no a escala); la torre y el sondeo de la cara no se mueven (amplificar los usa).
- Publica su relieve (`_alturas`: la tapa plana del bloque) y sus lugares: roca, blando (en la cara del corte, dentro de
  su capa), edificio-roca, edificio-blando (en la azotea), cimiento-roca, cimiento-blando (en la cara, bajo cada
  edificio) y, con `perforadora`, perforadora (a media torre) y muestras (la mesa). El `lev` de un lugar va sobre el
  suelo que ya incluye la tapa del bloque (S.suelo suma `_alturas`): dentro de la huella se cuenta desde la tapa, en
  la cara (medio metro afuera) desde el pie del bloque; así la marca queda pegada a lo que nombra.
La misma cuenta vive en video/maqueta/piezas/suelocorte.js (`techoRoca`, constantes)."""
import math

from maqueta_tipos import _relieve as RL

L, WV, D = 60.0, 30.0, 40.0
UB, HB = 32.0, 7.0            # centro de cada gemelo (±UB) y su medio ancho
VB0, VB1 = -WV + 1.0, -WV + 15.0
PISO = 3.2
U_PERF, V_PERF = 3.6, -WV + 2.2
TT = 7.6                      # alto de la torre (m, antes de `obra`)
UM, VM = U_PERF - 7.5, -WV + 6.2   # la mesa de muestras (antes de `obra`)
NOMBRES = {"roca": "Roca", "blando": "Suelo blando", "edificio-roca": "Edificio sobre roca",
           "edificio-blando": "Edificio sobre suelo blando", "cimiento-roca": "Cimiento en roca",
           "cimiento-blando": "Cimiento en suelo blando", "perforadora": "Perforadora", "muestras": "Muestras"}


def liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


def techo_roca(u, esp, ph):
    """z del techo de la roca (negativo) en u."""
    w = liso(-18.0, 14.0, u)
    return -1.5 - (esp * D - 1.5) * w + 1.2 * math.sin(u / 9.0 + ph) * w


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "pisos": int(p["pisos"]), "espesor_blando": float(p["espesor_blando"]), "perforadora": bool(p["perforadora"]),
         "personas": int(p["personas"]), "obra": float(p.get("obra") if p.get("obra") is not None else 1.8), "cimiento": p.get("cimiento") or "zapatas",
         "sacude_desde": None, "sacude_s": float(p["sacude_s"]), "semilla": int(p["semilla"])}
    if p.get("sacude_desde") is not None:
        r["sacude_desde"] = float(p["sacude_desde"])
    if not r["perforadora"] and r["personas"] > 0:
        X.avisos.append("%s: sin perforadora, los técnicos quedan junto a la mesa de muestras" % que)
    usa = []
    if r["personas"]:
        usa.append("persona")
    usa.append("arbol")
    r["usa"] = usa
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    ph = fase(r["semilla"])

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    esq = [mundo(-L, -WV), mundo(L, -WV), mundo(L, WV), mundo(-L, WV)]
    r["_alturas"] = [RL.plano(esq, D * k)]
    H = r["pisos"] * PISO + 1.0
    esp = max(0.2, min(0.8, r["espesor_blando"]))
    hs = -techo_roca(UB, esp, ph)
    so = max(1.0, min(2.5, r["obra"]))
    hs_b = -techo_roca(46.0, esp, ph)
    cara = -WV - 0.5                                   # medio metro frente a la cara: fuera de la huella
    # (u, v, z sobre la tapa del bloque, peso): z negativo = dentro del corte
    sitios = {
        "roca": (-46.0, cara, -22.0, 0.6),
        "blando": (46.0, cara, -min(hs_b * 0.45, hs_b - 2.0), 0.6),
        "edificio-roca": (-UB, (VB0 + VB1) / 2, H, 0.8),
        "edificio-blando": (UB, (VB0 + VB1) / 2, H, 0.8),
        "cimiento-roca": (-UB, cara, -2.5, 0.5),
        "cimiento-blando": (UB, cara, -2.5, 0.5),
    }
    if r["perforadora"]:
        sitios["perforadora"] = (U_PERF, V_PERF, TT * so * 0.5, 0.6)
    sitios["muestras"] = (U_PERF + (UM - U_PERF) * so, V_PERF + (VM - V_PERF) * so, 1.0 * so, 0.5)
    pol = [c for q in esq for c in q]
    r["_lugares"] = {}
    for i, (u, v, z, peso) in sitios.items():
        x, y = mundo(u, v)
        lev = z if RL._dentro(pol, x, y) else D + z     # S.suelo ya suma la tapa dentro de la huella
        r["_lugares"][i] = {"nombre": NOMBRES[i], "x": round(x, 2), "y": round(y, 2), "peso": peso,
                            "lev": round(max(0.1, lev) * k, 2)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (de la roca al blando), medio ancho (m) y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    return L * k, WV * k, math.radians(pz.get("rumbo", 0))
