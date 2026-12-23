"""Pieza «aldeasinred»: una ladera de montaña con bosque, una vereda de tierra y casas rurales dispersas (tablas de madera,
lámina, piso de tierra); la línea de distribución sube en postes, alimenta las casas de abajo y termina en un último poste;
las casas de arriba no tienen cable (vela, fogón y humo). Genérica: ningún lugar real.

Centrada en `lugar` y orientada por `rumbo` (u: ladera ARRIBA; v: a su izquierda). METROS × `tamano`. La traza (VEREDA,
LINEA, las casillas de las casas, el relieve H) vive igual en video/maqueta/piezas/aldeasinred.js.

La pieza PUBLICA:
- `_alturas`: la ladera (una malla con el relieve H en el dominio U0..U1 × V0..V1): la gente de otros sube por ella;
- `_lugares` (también «<id>.<lugar>»): casas-red, transformador, linea, ultimo-poste, vereda, casa-lejana, fogon;
- `_caminos`: «<id>.vereda» (de abajo hasta la puerta de la casa lejana) y «<id>.linea» (los postes, de abajo al último);
- `_recorte`: la huella (calles y suelos de la receta no se dibujan dentro).
Resuelta: {x, y, rumbo, tamano, casas_red, casas_lejos, separacion, postes, red, personas, personajes, vela_s, semilla, tamano_gente, vela_brillo, usa}."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

U0, U1, V0, V1 = -90.0, 104.0, -84.0, 84.0
VEREDA = ((-90.0, 20.0), (-72.0, 30.0), (-56.0, 16.0), (-40.0, 30.0), (-24.0, 15.0), (-8.0, 29.0), (8.0, 15.0),
          (24.0, 28.0), (38.0, 16.0), (50.0, 30.0), (60.0, 23.0), (68.0, 31.0), (71.2, 33.0))
LINEA = ((-82.0, -6.0), (-50.0, -2.0), (-18.0, -5.0), (8.0, 0.0), (28.0, 2.0))
CASAS_RED = ((-70.0, -17.0), (-34.0, 9.0), (2.0, -17.0), (-60.0, 10.0), (-22.0, -21.0), (16.0, 11.0), (-46.0, -19.0),
             (-10.0, 10.0), (18.0, -19.0), (-56.0, -34.0), (-30.0, -38.0), (-4.0, -35.0))
CASAS_LEJOS = ((75.0, 33.0), (42.0, -9.0), (58.0, -28.0), (66.0, 58.0), (86.0, -2.0), (48.0, 52.0), (90.0, 40.0),
               (62.0, -52.0), (84.0, -36.0), (55.0, 6.0))
PUERTA = (72.6, 33.0)
FOGON = (74.4, 28.4)        # el fogón de la galera de la casa lejana (su lado −v)       # donde termina la vereda: la puerta de la casa lejana (su frente mira ladera abajo)


def sm(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def H(u, v):
    """El relieve de la ladera en metros (sin `tamano`); el mismo en aldeasinred.js."""
    b = u + 84.0
    base = 0.26 * (b + math.sqrt(b * b + 120.0)) / 2
    ola = (1.5 * math.sin(0.045 * v + 0.02 * u) + 0.9 * math.sin(0.09 * u - 0.06 * v + 1.3)) * sm(-92.0, -64.0, u)
    cresta = sm(92.0, 170.0, u) * (26.0 + 16.0 * math.sin(0.021 * v + 0.7) + 8.0 * math.sin(0.05 * v - 1.1))
    lados = sm(70.0, 150.0, abs(v)) * (22.0 + 11.0 * math.sin(0.03 * u + 0.4 + (0.9 if v < 0 else 0.0)))
    return base + ola + cresta + lados


def polil(pts):
    S = [0.0]
    for i in range(1, len(pts)):
        S.append(S[-1] + math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
    return S


def en_pol(pts, S, s):
    s = max(0.0, min(S[-1], s))
    k = 1
    while k < len(S) - 1 and S[k] < s:
        k += 1
    a, b = pts[k - 1], pts[k]
    l = (S[k] - S[k - 1]) or 1.0
    f = (s - S[k - 1]) / l
    return a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f


def postes_uv(n):
    S = polil(LINEA)
    n = max(2, int(n))
    return [en_pol(LINEA, S, S[-1] * j / (n - 1)) for j in range(n)]


def v_linea(u):
    for i in range(1, len(LINEA)):
        a, b = LINEA[i - 1], LINEA[i]
        if u <= b[0] or i == len(LINEA) - 1:
            f = max(0.0, min(1.0, (u - a[0]) / ((b[0] - a[0]) or 1.0)))
            return a[1] + (b[1] - a[1]) * f
    return LINEA[-1][1]


def casas_red(n, sep):
    """Las casas con red: la casilla, apretada hacia la línea según `separacion` (mínimo 8 m de ella)."""
    f = 0.55 + 0.45 * sep
    out = []
    for u, v in CASAS_RED[:n]:
        vl = v_linea(u)
        d = (v - vl) * f
        if abs(d) < 8.0:
            d = math.copysign(8.0, d)
        out.append((u, vl + d))
    return out


def casas_lejos(n, sep):
    """Las casas sin red: la primera (la protagonista) fija; las demás, acercadas a ella según `separacion`."""
    f = 0.55 + 0.45 * sep
    p0 = CASAS_LEJOS[0]
    return [p0] + [(p0[0] + (u - p0[0]) * f, p0[1] + (v - p0[1]) * f) for u, v in CASAS_LEJOS[1:n]]


def forma(lejos, i):
    """El giro (grados, sobre «ladera abajo»), el frente y el fondo (m) de la casa i; el mismo en aldeasinred.js."""
    if lejos and i == 0:
        return 0.0, 5.6, 4.2
    if lejos:
        return ((i * 29 + 3) % 9 - 4) * 5.0, 4.8 + (i * 11 % 5) * 0.3, 3.8 + (i * 5 % 4) * 0.25
    return ((i * 37) % 9 - 4) * 5.0, 5.2 + (i * 13 % 5) * 0.3, 4.0 + (i * 7 % 4) * 0.25


def patio(c, lejos, i):
    """El rellano de la casa i: (centro u, v, radio) — la casa y su patio delante (la protagonista, con su galera)."""
    g, la, lb = forma(lejos, i)
    a = math.radians(g)
    fu, fv = -math.cos(a), -math.sin(a)          # el frente mira ladera abajo, girado g
    rr = max(la, lb) / 2 + 2.6
    cu, cv = c[0] + fu * 1.2, c[1] + fv * 1.2
    if lejos and i == 0:
        cv -= 1.8
        rr = 7.0
    return cu, cv, rr


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    vs = p.get("vela_s")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p.get("rumbo", 90) or 0),
         "tamano": float(p.get("tamano", 1) or 1), "casas_red": int(p.get("casas_red", 7)),
         "casas_lejos": int(p.get("casas_lejos", 6)), "separacion": float(p.get("separacion", 0.8)),
         "postes": int(p.get("postes", 6)), "red": float(p.get("red", 1)), "personas": int(p.get("personas", 6)),
         "personajes": bool(p.get("personajes", True)), "vela_s": None if vs is None else float(vs),
         "semilla": int(p.get("semilla", 1)),
         "tamano_gente": min(2.0, max(1.0, float(p.get("tamano_gente", 1) or 1))),
         "vela_brillo": min(1.0, max(0.0, float(p.get("vela_brillo", 0.8))))}
    r["usa"] = (["campesina", "campesino", "anciana", "anciano", "nina", "nino", "persona", "mujer"]
                if r["personajes"] else ["persona", "mujer"])
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    def local(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        return dx * ux + dy * uy, -dx * uy + dy * ux

    pol = [mundo(U0, V0), mundo(U1, V0), mundo(U1, V1), mundo(U0, V1)]
    xs, ys = [q[0] for q in pol], [q[1] for q in pol]

    def f(x, y):
        u, v = local(x, y)
        return H(u, v) * k

    campos = [RL.malla([min(xs), min(ys), max(xs), max(ys)], 120, 110, f, [c for q in pol for c in q])]
    for lejos, lista in ((False, casas_red(r["casas_red"], r["separacion"])),
                         (True, casas_lejos(r["casas_lejos"], r["separacion"]))):
        for i, c0 in enumerate(lista):
            cu, cv, rr = patio(c0, lejos, i)
            z = (H(c0[0], c0[1]) + 0.12) * k
            campos.append(RL.plano([mundo(cu + rr * math.cos(math.pi * j / 6), cv + rr * math.sin(math.pi * j / 6))
                                    for j in range(12)], z))
    r["_alturas"] = campos
    c = mundo((U0 + U1) / 2, 0.0)
    r["_recorte"] = {"x": round(c[0], 2), "y": round(c[1], 2), "r": round(0.5 * math.hypot(U1 - U0, V1 - V0) * k, 2),
                     "suelo": True}
    P = postes_uv(r["postes"])
    R = casas_red(r["casas_red"], r["separacion"])
    jT = len(P) // 2 if len(P) > 2 else 0
    cr = (sum(q[0] for q in R) / len(R), sum(q[1] for q in R) / len(R)) if R else P[0]
    Sv = polil(VEREDA)
    ver = en_pol(VEREDA, Sv, Sv[-1] * 0.78)
    lug = {
        "casas-red": ("Casas con luz", cr, 0.8, 2.0),
        "transformador": ("Transformador de poste", P[jT], 0.7, 7.6),
        "linea": ("Línea de distribución", P[max(0, len(P) // 2 - 1)], 0.6, 8.6),
        "ultimo-poste": ("Último poste", P[-1], 1.0, 8.0),
        "vereda": ("Vereda", ver, 0.6, 0.5),
        "casa-lejana": ("Casa sin red", CASAS_LEJOS[0], 1.0, 1.6),
        "fogon": ("Fogón y vela", FOGON, 0.7, 0.8),
    }
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso, lev) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round(lev * k, 2)}
    r["_caminos"] = {p["id"] + ".vereda": cadena([mundo(u, v) for u, v in VEREDA[1:]] + [mundo(*PUERTA)]),
                     p["id"] + ".linea": cadena([mundo(u, v) for u, v in P])}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (ladera arriba), medio ancho (m) y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    return (U1 - U0) / 2 * k, (V1 - V0) / 2 * k, math.radians(pz.get("rumbo", 90))
