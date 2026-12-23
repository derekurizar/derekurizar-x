"""Pieza «manglarcosta»: un ESQUEMA GENÉRICO de la costa del Pacífico con su manglar (ningún lugar real). Centrada en
`lugar` (el BORDE del manglar: donde el estero toca las primeras raíces) y orientada por `rumbo` (u: del mar hacia
tierra; v: a su izquierda). METROS × `tamano`.

La disposición que verificó la referencia visual (visual-orilla-h01/h02): el MAR con su playa de arena negra, una BARRA
estrecha de arena con las casas dispersas de la aldea, el ESTERO (canal) detrás y el MANGLAR en la otra orilla del canal
(no entre el mar abierto y las casas); a un lado, la BOCABARRA por donde el estero se abre al mar (visual-criadero-h07).
Franjas (u, con We = `ancho_estero_m` y F = `ancho_franja_m`): el mar (u < UO = −We − BW), la playa y la barra
(UO … −We), el estero (−We … 0), el manglar (0 … F: rojo al borde, blanco, negro y botoncillo hacia tierra, según el INAB)
y la tierra firme (F … F + UT).

El nivel del agua (estero y mar: la misma marea) es nivel(marea) = ZL + ZA·marea (ilustrativo, sin cota: ninguna fuente da
el rango de marea del Pacífico guatemalteco). El suelo del manglar sube de ZM0 en el borde a ZM1 atrás: con marea baja el
lodo del borde queda al aire y con marea alta el agua entra entre las raíces.

La pieza PUBLICA:
- `_alturas`: una malla con el suelo de la pieza (lo que queda bajo el agua cuenta 0) y la cubierta del muelle (plano);
- `_lugares` (también «<id>.<lugar>»): mar, playa, aldea, muelle, estero, borde, raices, interior, corte, boca, tierra
  (con `lev` donde la cámara o un rótulo deben mirar arriba del suelo);
- `_caminos`: «<id>.estero» (por el medio del estero: un cayuco), «<id>.playa» (por la arena mojada) y «<id>.barra» (por
  la cresta de la barra, entre las casas).
La misma geometría vive en video/maqueta/piezas/manglarcosta.js (las mismas fórmulas y constantes)."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

BW = 70.0           # ancho de la barra de arena (de la orilla del mar a la del estero)
UT = 160.0          # cuánto entra la tierra firme detrás del manglar
LV = 300.0          # medio largo de la pieza a lo largo de v
VB0, VB1 = 170.0, 215.0   # la bocabarra (v): ahí la barra se corta y el estero se abre al mar
ZL, ZA = 0.12, 0.8  # el nivel del agua con marea 0 y lo que sube con marea 1 (m; ilustrativo)
ZM0, ZM1 = 0.22, 0.9      # el suelo del manglar en el borde y al fondo de la franja
ZE = 0.03           # el fondo del estero
ZB = 2.22           # la cresta de la barra
H_MUELLE = 1.35     # la cubierta del muelle de palos (sobre la marea alta)
MUELLE_V = -12.0    # dónde sale el muelle (v)
MUELLE_L = 15.0     # cuánto entra en el estero
MUELLE_W = 1.7      # ancho de la cubierta
# los cangrejeros (u, v): el primero es el lugar «cangrejera» (lo mismo que CANG en el .js)
CANG = [(-0.2, -2.0), (0.5, -10.2), (-0.4, 3.8)]


def sv(x):
    s = max(0.0, min(1.0, x))
    return s * s * (3 - 2 * s)


def boca_k(v, boca=True):
    """1 donde hay barra; 0 en la bocabarra (con las puntas de arena redondeadas)."""
    if not boca:
        return 1.0
    if v < VB0 - 14 or v > VB1 + 14:
        return 1.0
    if v < VB0:
        return 1 - sv((v - (VB0 - 14)) / 14)
    if v > VB1:
        return sv((v - VB1) / 14)
    return 0.0


def nivel(marea):
    return ZL + ZA * max(0.0, min(1.0, marea))


def suelo(u, v, We, F, boca=True):
    """La altura (m sobre el suelo del mundo) del terreno de la pieza en (u, v). Lo mismo que `suelo` del .js."""
    UO = -We - BW
    if u < -We:
        x = u - UO
        if x < 0:
            hb = max(ZE, ZL + 0.045 * x)
        elif x < 26:
            hb = ZL + (ZB - ZL) * sv(x / 26)
        elif x < 56:
            hb = ZB + 0.1 * math.sin(0.21 * x) * math.sin(0.037 * v)
        else:
            hb = ZB - (ZB - ZE) * sv((x - 56) / 14)
        k = boca_k(v, boca)
        return ZE + (max(ZE, hb) - ZE) * k
    if u < -3:
        return ZE
    if u < 0:
        return ZE + (ZM0 - ZE) * sv((u + 3) / 3)
    if u <= F:
        q = u / F
        return ZM0 + (ZM1 - ZM0) * q ** 1.3 + 0.04 * math.sin(0.13 * u + 0.07 * v) * math.sin(0.05 * v)
    return ZM1 + 0.6 * sv((u - F) / 14) + 0.12 * math.sin(0.03 * u) * math.sin(0.021 * v)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "ancho_franja_m": float(p["ancho_franja_m"]), "ancho_estero_m": float(p["ancho_estero_m"]),
         "densidad_raices": float(p["densidad_raices"]), "aldea": bool(p["aldea"]), "pescadores": int(p["pescadores"]),
         "vecinos": int(p["vecinos"]), "cayucos": int(p["cayucos"]), "lanchas_mar": int(p["lanchas_mar"]),
         "marea": float(p["marea"]), "oleaje": float(p["oleaje"]), "abrir": float(p["abrir"]), "boca": bool(p["boca"]),
         "redes": bool(p["redes"]), "personajes": bool(p.get("personajes", True)), "semilla": int(p["semilla"]),
         "lectura": max(0.0, min(1.0, float(p.get("lectura", 0) or 0))),
         "cangrejeros": max(0, min(3, int(p.get("cangrejeros", 0) or 0)))}
    r["usa"] = ["cayuco", "persona"] + (["pescador", "campesina", "nina", "nino"] if r["personajes"] else [])
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    We, F, boca = r["ancho_estero_m"], r["ancho_franja_m"], r["boca"]
    UO = -We - BW

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    # el relieve: el suelo de la pieza (sobre el agua; lo de abajo cuenta 0: nadie pisa el fondo) y el muelle
    u0, u1 = UO - 12, F + UT
    esq = [mundo(u0, -LV), mundo(u1, -LV), mundo(u1, LV), mundo(u0, LV)]
    xs, ys = [q[0] for q in esq], [q[1] for q in esq]
    caja = [min(xs), min(ys), max(xs), max(ys)]

    def f(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        u, v = dx * ux + dy * uy, -dx * uy + dy * ux
        if u < u0 or u > u1 or abs(v) > LV:
            return 0.0
        h = suelo(u, v, We, F, boca)
        return (h if h > ZL + 0.02 else 0.0) * k

    paso = 4.0 * k
    nx = int(math.ceil((caja[2] - caja[0]) / paso)) + 1
    ny = int(math.ceil((caja[3] - caja[1]) / paso)) + 1
    campos = [RL.malla(caja, nx, ny, f, [c for q in esq for c in q])]
    um0, um1 = -We - 8.0, -We + MUELLE_L
    deck = [mundo(uu, vv) for uu, vv in ((um0, MUELLE_V - MUELLE_W / 2), (um1, MUELLE_V - MUELLE_W / 2),
                                           (um1, MUELLE_V + MUELLE_W / 2), (um0, MUELLE_V + MUELLE_W / 2))]
    campos.append(RL.plano(deck, H_MUELLE * k))
    r["_alturas"] = campos

    vb = (VB0 + VB1) / 2
    lug = {"mar": ("Mar", (UO - 45.0, 0.0), 0.6, 0.5), "playa": ("Playa", (UO + 8.0, -20.0), 0.6, 0.5),
           "aldea": ("Aldea", (UO + 40.0, -60.0), 0.7, 2.0), "muelle": ("Muelle", (um1 - 2.0, MUELLE_V), 0.6, 1.6),
           "estero": ("Estero", (-We * 0.5, 0.0), 0.7, 0.4), "borde": ("Borde del manglar", (2.0, 0.0), 0.9, 1.2),
           "raices": ("Raíces", (-1.2, -6.0), 0.8, 1.0),
           "cangrejera": ("Cangrejera", CANG[0], 0.7, 0.6), "interior": ("Interior", (F * 0.6, 0.0), 0.7, 1.5),
           "corte": ("Corte", (F * 0.35, 0.0), 0.6, 0.6), "tierra": ("Tierra firme", (F + 30.0, 0.0), 0.5, 1.5)}
    if boca:
        lug["boca"] = ("Bocabarra", (UO + 30.0, vb), 0.6, 0.3)
    r["_lugares"] = {}
    for i, (nombre, (uu, vv), peso, lev) in lug.items():
        x, y = mundo(uu, vv)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round(lev * k, 2)}
    lim = VB0 - 25 if boca else LV - 20
    r["_caminos"] = {p["id"] + ".estero": cadena([mundo(-We * 0.5, vv) for vv in range(-280, 281, 20)]),
                     p["id"] + ".playa": cadena([mundo(UO + 4.0, vv) for vv in range(-280, int(lim) + 1, 20)]),
                     p["id"] + ".barra": cadena([mundo(UO + 23.5, vv) for vv in range(-260, int(lim) + 1, 20)])}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]
