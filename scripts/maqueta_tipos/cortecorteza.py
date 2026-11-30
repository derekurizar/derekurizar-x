"""Pieza «cortecorteza»: un bloque-diagrama genérico de la Tierra cortada de la costa tierra adentro (esquema, no a escala,
sin lugar real), con la CORTEZA (la capa de roca de arriba, donde están las fallas) distinta del manto, la placa oceánica
que baja bajo la costa y, encima de un VALLE HUNDIDO entre dos fallas normales (un graben), un PUEBLO genérico.

Ejes: u del mar a la tierra (el sentido en que la placa entra bajo la costa), v a lo largo de la costa. Todo en METROS de
maqueta × `tamano`; z es la altura sobre el nivel del mar del bloque (negativa hacia abajo).

- EL BLOQUE: u de −L1 (el canto del mar) a L2 (el canto de tierra adentro) con la fosa en u = 0, v de −WV (la CARA DEL
  CORTE, la que se ve de frente con azimut = rumbo) a +WV, y D de hondo.
- La PLACA OCEÁNICA: su techo `techo(u)` baja con `angulo_grados` (ilustrativo, sin cifra); grosor TP.
- La CORTEZA: del suelo hasta TC de hondo (o hasta la placa cerca de la costa, donde se mezclan sin límite nítido).
- El GRABEN (`graben`): de UG0 a UG1 el suelo baja GH entre dos escarpes (las fallas normales que se inclinan hacia
  adentro); ahí va el pueblo.
- Los CONOS (`conos`, 0–3, decorado): al fondo (v > 0), entre la costa y el valle.
- La pieza PUBLICA su relieve (`_alturas`: la tapa, con el mar a ras, el valle hundido y los conos) y sus lugares: costa,
  placa y corteza (4 m delante de la cara del corte, con `lev`), valle y pueblo (sobre la tapa).
La misma cuenta vive en video/maqueta/piezas/cortecorteza.js (techo, tierra, graben, perfil de cono).
Resuelta: {x, y, rumbo, tamano, angulo, ta, graben, fallas, casas, personas, conos [[u, v, R, H]], semilla}."""
import math

from maqueta_tipos import _relieve as RL

L1, L2, WV, D = 350.0, 650.0, 240.0, 380.0      # el bloque (m de maqueta)
W0, DIP, FW = 28.0, 35.0, 70.0                  # el fondo del mar, lo que se hunde la fosa y su ancho del lado del mar
UCOSTA = 100.0                                  # donde la costa sale del agua
TC, TP, BEND = 150.0, 55.0, 110.0               # grosor de la corteza, de la placa y largo del doblez
UG0, UG1, GH, ESC = 330.0, 530.0, 26.0, 9.0     # el graben: bordes arriba, cuánto baja y el ancho del escarpe
UC = (L2 - L1) / 2.0                            # el centro del bloque en u (ahí cae `lugar`)
RC = 0.1
NOMBRES = {"costa": "Costa", "placa": "Placa oceánica", "corteza": "Corteza", "valle": "Valle hundido",
           "pueblo": "Pueblo"}


def liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


def techo(u, ta):
    """La hondura (m bajo el mar, positiva) del techo de la placa en u."""
    if u <= 0:
        return W0 + DIP * math.exp(-(u / FW) ** 2)
    return W0 + DIP + ta * (u - BEND * (1 - math.exp(-u / BEND)))


def hundido(u, graben):
    """0–1: cuánto del valle hundido hay en u (escarpes de ESC m)."""
    if not graben:
        return 0.0
    return liso(UG0 - ESC / 2, UG0 + ESC / 2, u) * (1 - liso(UG1 - ESC / 2, UG1 + ESC / 2, u))


def tierra(u, v, ph, graben):
    """La altura de la tierra (m sobre el mar) pasada la costa: sube tierra adentro, con lomas, hombros y el valle."""
    if u < UCOSTA:
        return 0.0
    h = 20.0 * liso(UCOSTA, UCOSTA + 180, u) + 5.0 * math.sin(u / 70.0 + ph) * math.sin(v / 90.0 + 1.3 * ph) * liso(UCOSTA + 30, UCOSTA + 160, u)
    if graben:
        # los hombros del valle, apenas levantados, y el piso hundido y llano
        hom = 7.0 * (math.exp(-((u - UG0 + 30) / 38.0) ** 2) + math.exp(-((u - UG1 - 30) / 38.0) ** 2))
        g = hundido(u, graben)
        piso = 20.0 - GH + 0.8 * math.sin(v / 47.0 + ph)
        h = (h + hom) * (1 - g) + piso * g
    return h


def azar(i, k):
    x = math.sin(i * 127.1 + k * 311.7) * 43758.5453
    return x - math.floor(x)


def conos(n, sem):
    """[[u, v, R, H], …]: decorado al fondo, entre la costa y el valle."""
    out = []
    for i in range(n):
        h1, h2, h3 = azar(sem + i, 1), azar(sem + i, 2), azar(sem + i, 3)
        R = 48.0 + 14.0 * h1
        out.append([round(205.0 + 30.0 * (h3 - 0.5), 2), round(WV * (0.62 - 0.3 * i) + 20 * (h2 - 0.5), 2), round(R, 2),
                    round(R * (1.25 + 0.3 * h2), 2)])
    return out


def perfil(x):
    if x >= 1:
        return 0.0
    if x < RC:
        return (1 - RC) ** 1.55 - 0.12 * (1 - (x / RC) ** 2)
    return (1 - x) ** 1.55


def alto_tapa(u, v, p):
    """La tapa del bloque (m sobre el mar): el mar a ras (0), la tierra, el valle y los conos."""
    if u < UCOSTA:
        return 0.0
    base = tierra(u, v, p["_ph"], p["graben"])
    h = max(0.0, base)
    for cu, cv, R, H in p["conos"]:
        x = math.hypot(u - cu, v - cv) / R
        if x < 1:
            h = max(h, base + H * perfil(x))
    return h


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    ang = float(p["angulo_grados"])
    ta = math.tan(math.radians(ang))
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "angulo": ang, "ta": ta, "graben": bool(p["graben"]), "fallas": int(p["fallas"]), "casas": int(p["casas"]),
         "personas": int(p["personas"]), "semilla": int(p["semilla"])}
    r["conos"] = conos(int(p["conos"]), r["semilla"])
    S = X.S
    um = float(getattr(S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    ph = fase(r["semilla"])

    def mundo(u, v):
        uu = u - UC
        return [r["x"] + (uu * ux - v * uy) * k, r["y"] + (uu * uy + v * ux) * k]

    def local(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        return dx * ux + dy * uy + UC, -dx * uy + dy * ux

    q = dict(r, _ph=ph)
    esq = [mundo(-L1, -WV), mundo(L2, -WV), mundo(L2, WV), mundo(-L1, WV)]
    xs, ys = [c[0] for c in esq], [c[1] for c in esq]
    pol = [c for e in esq for c in e]

    def f(x, y):
        u, v = local(x, y)
        if u < -L1 - 1 or u > L2 + 1 or abs(v) > WV + 1:
            return 0.0
        return (D - 0.8 + alto_tapa(u, v, q)) * k

    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], 141, 61, f, pol)]
    # los lugares: costa, valle y pueblo sobre la tapa; placa y corteza delante de la cara del corte (con su altura)
    uw = 0.0
    lo, hi = 0.0, 4000.0
    for _ in range(60):
        m = (lo + hi) / 2
        if techo(m, ta) < TC:
            lo = m
        else:
            hi = m
    uw = lo
    up = max(-L1 * 0.5, min(0.5 * uw, L2 - 60))
    zp = -(techo(up, ta) + 0.5 * TP)
    uc_ = UG1 + 60 if r["graben"] else 560.0
    zc = tierra(uc_, -WV, ph, r["graben"]) - 0.45 * TC
    ug = (UG0 + UG1) / 2
    sitios = {"costa": (UCOSTA, 0.0, None, 0.6), "placa": (up, -WV - 4, zp, 0.7), "corteza": (uc_, -WV - 4, zc, 0.7),
              "valle": (ug, -WV * 0.55, None, 0.7), "pueblo": (ug, 0.0, None, 0.8)}
    r["_lugares"] = {}
    for i, (u, v, z, peso) in sitios.items():
        x, y = mundo(u, v)
        lug = {"nombre": NOMBRES[i], "x": round(x, 2), "y": round(y, 2), "peso": peso}
        if z is not None:
            lug["lev"] = round(max(0.0, D - 0.8 + z) * k, 2)
        r["_lugares"][i] = lug
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (del mar a tierra adentro)."""
    k = pz.get("tamano", 1)
    return (L1 + L2) / 2 * k, WV * k, math.radians(pz.get("rumbo", 0))
