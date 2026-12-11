"""Pieza «sierravalles»: el escenario de una sierra alta NO volcánica, de cerca. En el centro, una tierra alta (pasto, roca
clara genérica, pinos y cipreses) con una hondonada; de ella bajan 3–6 valles hondos, cada uno con su río, separados por
crestas. En cada valle, 1–2 aldeas; una vereda de tierra va de aldea en aldea cruzando las crestas. Sin lugar real.

Centrada en `lugar` y orientada por `rumbo` (u: hacia `rumbo`; v: a su izquierda). METROS locales (u, v) × `tamano`.
Los valles salen en ángulos LOCALES fijos por número (3: norte, este y oeste; 4: + sur; 5 y 6: + sureste y suroeste…) y
se recorren en el orden de la vereda: desde el sur, en el sentido del reloj (oeste → norte → este con 3).

- EL TERRENO (la misma cuenta que sierravalles.js → geo): la tierra alta a HT sobre el suelo, con una hondonada de
  HT − HB en el centro; los valles tallan su perfil (fondo plano de medio ancho wf, laderas de ancho ws que crecen
  valle abajo) bajo el piso del valle F(al), que cae de HB a 2 m; fuera de RE todo baja a cero en FD.
- La superficie que se DIBUJA es la malla de nodos cada DS metros (hLam: la misma interpolación por triángulos que la
  lámina del módulo): con ella se publican el relieve (`_alturas`) y la altura de la vereda (z por punto), para que el
  caminante pise lo que se ve.
- Publica `_caminos` «<id>.vereda» (de la aldea 1 a la última, por las crestas; con z) y `_lugares`: tierra-alta, madre,
  aldea-1…N (orden de la vereda), nueva (la que nace al «partir»), valle-<rumbo> y cresta-1…N−1 (donde la vereda cruza).
- `suelo_propio` (sin valor: sí en «origen», no en «hoy»): afuera de RE la sierra no baja a cero, sigue en lomas hasta la
  orilla de la placa del mundo (caja ± 12 %, donde se funde con el exterior) y los valles siguen abiertos; publica
  `_recorte` (la caja del mundo, `suelo: true`: la receta no pinta parcelas ni `calles` sus caminos) y un segundo campo de
  `_alturas` para lo de afuera (0 dentro de la lámina fina, que manda ahí). Adentro de RE − 20 nada cambia.
Resuelta: {x, y, rumbo, tamano, epoca, valles, aldeas_por_valle, personas, vereda, tonos, pulsos, bajar, separar,
partir, parte_aldea, arboles, ovejas, molino, semilla, caminante, suelo_propio, suelo_caja, angulos, nombres_valles,
aldeas, madre, nueva, vereda_uv, s_aldeas, usa}."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

HT, HB, RB, RE, FD, A0, LAM = 100.0, 92.0, 50.0, 360.0, 150.0, 22.0, 70.0
RG, DS = 518.0, 7.0
NG = int(round(2 * RG / DS))
AL_ALDEA = {1: [215.0], 2: [165.0, 270.0]}
ANGULOS = {3: [90, 0, 180], 4: [90, 0, 180, 270], 5: [90, 5, 175, 240, 300], 6: [90, 15, 165, 270, 330, 210]}
CARDINALES = [(0, "este"), (45, "noreste"), (90, "norte"), (135, "noroeste"), (180, "oeste"), (225, "suroeste"),
              (270, "sur"), (315, "sureste")]


def liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


def azar(i, k, sem):
    v = math.sin(i * 12.9898 + k * 78.233 + sem * 0.3711) * 43758.5453
    return v - math.floor(v)


def nombre_rumbo(a):
    return min(CARDINALES, key=lambda c: abs(((a - c[0] + 540) % 360) - 180))[1]


def lomas(u, v, ph):
    """Las lomas y cerros de afuera (suelo propio): la misma cuenta que sierravalles.js → lomas."""
    return (24 * math.sin(u / 187 + 0.7 * ph) * math.sin(v / 163 + 1.9 * ph) + 12 * math.sin((u + v) / 109 + 2.3 * ph)
            + 7 * math.sin((u - 2 * v) / 71 + 0.4 * ph) + 3 * math.sin((2 * u + v) / 33 + 1.1 * ph))


def orden_vereda(angulos):
    """Los valles en el orden en que la vereda los recorre: desde el sur (270), en el sentido del reloj."""
    return sorted(angulos, key=lambda a: (270 - a) % 360)


class Geo:
    """La cuenta del terreno (la misma de sierravalles.js → geo). `angulos`: grados locales, en el orden de la vereda."""

    def __init__(self, angulos, ph, sp=False):
        self.ph, self.sp = ph, bool(sp)
        self.A = [(math.cos(math.radians(a)), math.sin(math.radians(a))) for a in angulos]
        self._nodos = {}

    def base(self, u, v):
        r, ph = math.hypot(u, v), self.ph
        ridge = HT - 0.5 * HT * liso(80, RE, r)
        hondo = (HT - HB) * (1 - liso(RB * 0.35, RB * 1.4, r))
        ond = (5 * math.sin(u / 53 + ph) * math.sin(v / 47 + 1.3 * ph) + 3 * math.sin((u - v) / 31 + 2 * ph)
               + 2 * math.sin((u + 2 * v) / 19 + 0.5 * ph)) * liso(40, 110, r)
        if self.sp:
            ond += lomas(u, v, ph) * liso(RE, RE + FD + 150, r)
        return ridge - hondo + ond

    @staticmethod
    def F(al):
        x = max(0.0, al - A0)
        return HB - (HB - 2) * (1 - math.exp(-x * x / (LAM * (x + 30))))

    @staticmethod
    def wf(al):
        return 6 + 0.08 * max(0.0, al)

    @staticmethod
    def ws(al):
        return 28 + 0.55 * max(0.0, al)

    def latc(self, al, k):
        return 12 * math.sin(al / 64 + self.ph + 1.7 * k) * liso(60, 160, al)

    def valle(self, u, v, k):
        ax, ay = self.A[k]
        al, lat = u * ax + v * ay, -u * ay + v * ax
        s = lat - self.latc(al, k)
        X = min(1.0, max(0.0, (abs(s) - self.wf(al)) / self.ws(al)))
        return al, s, X

    def alto(self, u, v):
        b = self.base(u, v)
        h = b
        for k in range(len(self.A)):
            al, s, X = self.valle(u, v, k)
            hd = liso(A0 - 25, A0 + 15, al)
            if hd <= 0:
                continue
            Fk = self.F(al)
            if Fk >= b:
                continue
            hk = Fk + (b - Fk) * X ** 1.35
            h = min(h, b + (hk - b) * hd)
        return h if self.sp else h * liso(RE + FD, RE - 20, math.hypot(u, v))

    def nodo(self, i, j):
        q = self._nodos.get((i, j))
        if q is None:
            q = self._nodos[(i, j)] = self.alto(-RG + i * DS, -RG + j * DS) - 0.6
        return q

    def lam(self, u, v):
        """La superficie dibujada: la lámina de nodos cada DS, partida en triángulos como la del módulo."""
        fu = min(NG - 1e-6, max(0.0, (u + RG) / DS))
        fv = min(NG - 1e-6, max(0.0, (v + RG) / DS))
        i, j = int(fu), int(fv)
        a, b = fu - i, fv - j
        h00, h01, h10, h11 = self.nodo(i, j), self.nodo(i, j + 1), self.nodo(i + 1, j), self.nodo(i + 1, j + 1)
        if a + b <= 1:
            return h00 + (h10 - h00) * a + (h01 - h00) * b
        return h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b)

    def vis(self, u, v):
        return max(0.0, self.lam(u, v))


def _aldeas(G, angulos, npv, sem):
    """Las aldeas en el orden de la vereda: en el valle j (par: de afuera hacia adentro; impar: de adentro hacia afuera)."""
    out = []
    for j, a in enumerate(angulos):
        als = list(AL_ALDEA[npv])
        if j % 2 == 0:
            als = als[::-1]
        ax, ay = G.A[j]
        for al in als:
            lado = 1 if azar(j * 7 + int(al), 3, sem) < 0.5 else -1
            lat = G.latc(al, j) + lado * (G.wf(al) + 9)
            out.append({"u": round(al * ax - lat * ay, 2), "v": round(al * ay + lat * ax, 2), "valle": j, "al": al,
                        "lado": lado, "j": AL_ALDEA[npv].index(al)})
    return out


def _vereda(G, angulos, aldeas, ph):
    """La vereda local [[u, v], …] (≈ 3 m entre puntos) y el índice de cada aldea en ella; y las crestas que cruza."""
    pts, idx, crestas = [[aldeas[0]["u"], aldeas[0]["v"]]], [0], []
    for A, B in zip(aldeas, aldeas[1:]):
        if A["valle"] == B["valle"]:
            k = A["valle"]
            ax, ay = G.A[k]
            la, lb = A["lado"] * (G.wf(A["al"]) + 9), B["lado"] * (G.wf(B["al"]) + 9)
            n = max(2, int(math.ceil(abs(B["al"] - A["al"]) / 3)))
            for q in range(1, n + 1):
                t = q / n
                al = A["al"] + (B["al"] - A["al"]) * t
                lat = G.latc(al, k) + la + (lb - la) * liso(0, 1, t) + 2.5 * math.sin(al / 17 + ph) * math.sin(math.pi * t)
                pts.append([al * ax - lat * ay, al * ay + lat * ax])
        else:
            ta, tb = angulos[A["valle"]], angulos[B["valle"]]
            d = ((tb - ta + 540) % 360) - 180
            tc = math.radians(ta + d / 2)
            rc = (math.hypot(A["u"], A["v"]) + math.hypot(B["u"], B["v"])) / 2
            C = (rc * math.cos(tc), rc * math.sin(tc))
            crestas.append(C)
            Q = (2 * C[0] - (A["u"] + B["u"]) / 2, 2 * C[1] - (A["v"] + B["v"]) / 2)
            L = math.hypot(C[0] - A["u"], C[1] - A["v"]) + math.hypot(B["u"] - C[0], B["v"] - C[1])
            n = max(4, int(math.ceil(L / 3)))
            for q in range(1, n + 1):
                t = q / n
                x = (1 - t) ** 2 * A["u"] + 2 * t * (1 - t) * Q[0] + t * t * B["u"]
                y = (1 - t) ** 2 * A["v"] + 2 * t * (1 - t) * Q[1] + t * t * B["v"]
                tx = 2 * (1 - t) * (Q[0] - A["u"]) + 2 * t * (B["u"] - Q[0])
                ty = 2 * (1 - t) * (Q[1] - A["v"]) + 2 * t * (B["v"] - Q[1])
                tl = math.hypot(tx, ty) or 1.0
                w = min(1.0, 4 * t * (1 - t) * 1.6) * (1 - 0.8 * math.exp(-((t - 0.5) / 0.07) ** 2))
                off = 7 * math.sin(2 * math.pi * t * L / 40) * w
                pts.append([x - ty / tl * off, y + tx / tl * off])
        idx.append(len(pts) - 1)
    return pts, idx, crestas


def armar(r, pid):
    """La geometría local de una pieza resuelta (la usan resolver y las pruebas)."""
    angulos = orden_vereda(ANGULOS[r["valles"]])
    ph = fase(r["semilla"])
    G = Geo(angulos, ph, r.get("suelo_propio"))
    aldeas = _aldeas(G, angulos, r["aldeas_por_valle"], r["semilla"])
    pts, idx, crestas = _vereda(G, angulos, aldeas, ph)
    P = max(1, min(len(aldeas), int(r["parte_aldea"]))) - 1
    A = aldeas[P]
    ax, ay = G.A[A["valle"]]
    al = A["al"] + 48
    lado = -A["lado"]
    lat = G.latc(al, A["valle"]) + lado * (G.wf(al) + 9)
    nueva = {"u": round(al * ax - lat * ay, 2), "v": round(al * ay + lat * ax, 2), "valle": A["valle"], "al": al,
             "lado": lado, "de": P}
    madre = {"u": 0.0, "v": -6.0}
    return G, angulos, aldeas, pts, idx, crestas, nueva, madre


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "epoca": p["epoca"], "valles": int(p["valles"]), "aldeas_por_valle": int(p["aldeas_por_valle"]),
         "personas": int(p["personas"]), "vereda": bool(p["vereda"]), "tonos": bool(p["tonos"]),
         "pulsos": int(p["pulsos"]), "bajar": float(p["bajar"]), "separar": float(p["separar"]),
         "partir": float(p["partir"]), "parte_aldea": int(p["parte_aldea"]), "arboles": int(p["arboles"]),
         "ovejas": int(p["ovejas"]), "molino": bool(p["molino"]), "semilla": int(p["semilla"]),
         "caminante": p.get("caminante")}
    hoy = r["epoca"] != "origen"
    sp = p.get("suelo_propio")
    r["suelo_propio"] = (not hoy) if sp is None else bool(sp)
    r["usa"] = ["persona", "mujer"] if (r["personas"] or (hoy and r["ovejas"])) else []
    r["personajes"] = bool(p.get("personajes", False))
    if r["personajes"] and hoy and r["usa"]:   # m849: la gente de las aldeas con personajes de la biblioteca
        r["usa"] = ["campesino", "campesina", "tortillera", "anciano", "anciana", "nino", "nina", "persona", "mujer"]
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    G, angulos, aldeas, pts, idx, crestas, nueva, madre = armar(r, p["id"])
    r["angulos"] = angulos
    r["nombres_valles"] = [nombre_rumbo(an) for an in angulos]
    r["aldeas"], r["nueva"], r["madre"] = aldeas, nueva, madre
    r["vereda_uv"] = [[round(u, 2), round(v, 2)] for u, v in pts]

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    # la vereda: un camino con su altura por punto (sobre el suelo del mundo): el caminante pisa la lámina
    cad = cadena([mundo(u, v) for u, v in pts])
    for q, (u, v) in zip(cad, pts):
        q.append(round(G.vis(u, v) * k + 0.03 * k, 3))
    r["s_aldeas"] = [cad[i][2] for i in idx]
    if r["vereda"]:
        r["_caminos"] = {p["id"] + ".vereda": cad}

    # el relieve: la lámina dibujada, en una malla del mundo
    caja_loc = [(-RG, -RG), (RG, -RG), (RG, RG), (-RG, RG)]
    poligono = [c for q in caja_loc for c in mundo(*q)]
    xs, ys = [mundo(*q)[0] for q in caja_loc], [mundo(*q)[1] for q in caja_loc]

    def f(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        return G.vis(dx * ux + dy * uy, -dx * uy + dy * ux) * k

    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], 151, 151, f, poligono)]

    # el suelo propio: la sierra sigue hasta la orilla de la placa del mundo (la misma caja que la lámina de afuera del módulo)
    if r["suelo_propio"]:
        cj = getattr(X.S, "caja", None)
        cj = cj() if callable(cj) else cj
        if not cj:
            e = (RG + 300) * k
            cj = (r["x"] - e, r["y"] - e, r["x"] + e, r["y"] + e)
        cj = [float(c) for c in cj]
        r["suelo_caja"] = [round(c, 2) for c in cj]
        T = max(cj[2] - cj[0], cj[3] - cj[1])
        ub, ext = 0.1 * T, 0.07 * T
        X0, Y0, X1, Y1 = cj[0] - ext, cj[1] - ext, cj[2] + ext, cj[3] + ext
        r["_recorte"] = [{"poligono": [round(c, 2) for c in (cj[0] - 1, cj[1] - 1, cj[2] + 1, cj[1] - 1, cj[2] + 1, cj[3] + 1, cj[0] - 1, cj[3] + 1)],
                          "suelo": True}]

        def f_fuera(x, y):
            dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
            u, v = dx * ux + dy * uy, -dx * uy + dy * ux
            if abs(u) < RG and abs(v) < RG:
                return 0.0                                       # ahí manda la lámina fina
            fz = liso(-0.6 * ub, ub, min(x - cj[0], cj[2] - x, y - cj[1], cj[3] - y))
            return max(0.0, G.alto(u, v) * fz - 0.6) * k

        r["_alturas"].append(RL.malla([X0, Y0, X1, Y1], 121, 121, f_fuera, [X0, Y0, X1, Y0, X1, Y1, X0, Y1]))

    # los lugares
    asc = sorted(angulos)
    gaps = [((asc[(i + 1) % len(asc)] - asc[i]) % 360 or 360, asc[i]) for i in range(len(asc))]
    hueco, desde = max(gaps)
    ta = math.radians(desde + hueco / 2)
    lug = {"tierra-alta": ("Tierra alta", (95 * math.cos(ta), 95 * math.sin(ta)), 0.8), "madre": ("Aldea madre", (madre["u"], madre["v"]), 0.6),
           "nueva": ("Aldea nueva", (nueva["u"], nueva["v"]), 0.5)}
    for i, al in enumerate(aldeas):
        lug["aldea-%d" % (i + 1)] = ("Aldea %d" % (i + 1), (al["u"], al["v"]), 0.6)
    for j, an in enumerate(angulos):
        ax, ay = G.A[j]
        lat = G.latc(205.0, j)
        lug["valle-" + nombre_rumbo(an)] = ("Valle " + nombre_rumbo(an), (205 * ax - lat * ay, 205 * ay + lat * ax), 0.6)
    for j, C in enumerate(crestas):
        lug["cresta-%d" % (j + 1)] = ("Cresta %d" % (j + 1), C, 0.5)
    r["_lugares"] = {}
    for i, (nombre, (uu, vv), peso) in lug.items():
        x, y = mundo(uu, vv)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]
