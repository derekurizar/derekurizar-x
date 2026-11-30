"""Pieza «barrancopuente»: el corte de un barranco urbano genérico bajo un puente de vigas de acero, con un barrio de casas
de block, madera y lámina en terrazas en la ladera oeste, relleno de tierra con basura en la este, un río angosto turbio al
fondo, la ciudad arriba en los dos bordes y, si se pide, una calzada con baranda y faroles pegada al borde este que baja
junto al puente. Sin lugar real: el trazo es ilustrativo. Centrada en `lugar` (el centro del puente) y orientada por
`rumbo` (u: a lo largo del puente, de la ladera habitada a la de relleno; v: a su izquierda, río abajo). METROS × tamano.

- EL TERRENO (la misma cuenta que barrancopuente.js → geo): meseta urbana a Z0 = 42 m sobre el suelo del mundo, la orilla
  oeste en u = UW(v) y la este en u = UE(v); la ladera oeste en NT terrazas hasta el fondo (ZF = 2 m) con el cauce del
  río (UR(v), medio ancho RW) y la ladera este de relleno; la calzada (si la hay) corre en u ∈ [UE, UE + UCW] y baja de Z0
  a Z0 − 14 entre v = 20 y v = VA. En `encuadre: corte` el bloque termina en paredes verticales (bloque-diagrama); en los
  demás, la meseta baja a cero en FD m por fuera del recuadro.
- EL PUENTE: tablero a ZD = Z0 + 0.9 de borde a borde en v = 0, cuatro vigas de acero de canto dG(u) (más hondas sobre las
  dos pilas, u = ±UP: un voladizo), dos estribos. La CASA bajo la viga: dos plantas (lámina gris abajo, madera arriba, techo de lámina corrugada gris) con el
  techo 3 m bajo la cara inferior de la viga, en la ladera oeste (u = uh, por bisección).
Con `resaltar` y `elemento: «<id>.techo-bajo-viga»` (m501) solo la casa bajo la viga va al acento; sin `elemento`, la pieza entera.
La pieza PUBLICA: `_alturas` (la malla del terreno), `_lugares` (puente, tablero, viga, techo-bajo-viga, ladera,
sector-1..N, rio, calzada, borde, vereda, encuadre; con `lev` lo que está en el aire), `_caminos` («<id>.tablero-este»,
«<id>.tablero-oeste» y «<id>.caida» con altura por punto; «<id>.vereda»; «<id>.calzada» si la hay) y `_recorte`.
Resuelta: {x, y, rumbo, tamano, casas, personas, vehiculos, sectores, calzada, baranda, tiembla, encuadre, despejar,
semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

Z0, ZF, FW, RW, UCW = 42.0, 2.0, 9.0, 3.5, 9.0
UA, VA, FD, UP, NT, HC = 240.0, 200.0, 60.0, 40.0, 10, 5.8
ZD = Z0 + 0.9
VEH = ("carro", "camion", "carro", "bus", "carro", "camion", "carro", "carro", "bus", "carro")
PESADOS = ("camion", "bus")
ELEMENTOS = (("techo-bajo-viga", 0),)      # m501: lo que `resaltar` aviva por separado (lugar que publica, índice)


def liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


class Geo:
    """La cuenta del terreno y del puente (la misma de barrancopuente.js → geo)."""

    def __init__(self, ph, calzada, corte):
        self.ph, self.calz, self.corte = ph, bool(calzada), bool(corte)
        self.uh, self.zb = self._casa()

    def UW(self, v):
        return -105 + 6 * math.sin(v / 80 + self.ph)

    def UE(self, v):
        return 95 + 5 * math.sin(v / 70 + 2 * self.ph)

    def UR(self, v):
        return 26 + 6 * math.sin(v / 95 + self.ph)

    def zc(self, v):
        return Z0 - 14 * liso(20, VA, v) if self.calz else Z0

    def oeste(self, u, v):
        a = self.UR(v) - FW
        s = min(1.0, max(0.0, (a - u) / (a - self.UW(v))))
        x = s * NT
        i = min(NT, math.floor(x))
        f = x - i
        zt = (i + liso(0.7, 1.0, f)) / NT
        return ZF + (Z0 - ZF) * (0.35 * s ** 0.85 + 0.65 * zt)

    def este(self, u, v):
        a = self.UR(v) + FW
        s = min(1.0, max(0.0, (u - a) / (self.UE(v) - a)))
        top = self.zc(v)
        bump = 1.5 * math.sin(u / 11 + self.ph) * math.sin(v / 15 + 2 * self.ph) * 4 * s * (1 - s)
        return ZF + (top - ZF) * s ** 1.25 + bump

    def base(self, u, v):
        uw, ue, ur = self.UW(v), self.UE(v), self.UR(v)
        if u <= uw:
            return Z0
        if u >= ue:
            return self.zc(v) if (self.calz and u < ue + UCW) else Z0
        du = u - ur
        if abs(du) < FW:
            return ZF - 1.6 * (1 - liso(RW - 1, RW + 1.5, abs(du)))
        return self.oeste(u, v) if du < 0 else self.este(u, v)

    def fade(self, u, v):
        if self.corte:
            return 1.0
        return liso(-UA - FD, -UA, u) * liso(UA + FD, UA, u) * liso(-VA - FD, -VA, v) * liso(VA + FD, VA, v)

    def alto(self, u, v):
        return self.base(u, v) * self.fade(u, v)

    def dG(self, u):
        return 3.0 + 3.2 * math.exp(-((abs(u) - UP) / 26) ** 2)

    def gb(self, u):
        """La cara inferior de las vigas."""
        return ZD - 0.6 - self.dG(u)

    def U0(self):
        return self.UW(0) - 3

    def U1(self):
        return self.UE(0) + 3

    def _casa(self):
        a, b = self.UW(0) + 10, -UP - 8
        g = lambda u: self.base(u, 0) + HC + 3 - self.gb(u)
        if g(a) * g(b) > 0:
            u = -62.0
        else:
            for _ in range(40):
                m = (a + b) / 2
                if g(a) * g(m) <= 0:
                    b = m
                else:
                    a = m
            u = (a + b) / 2
        return u, self.gb(u) - 3 - HC

    def zcamino(self, u, v):
        if self.U0() <= u <= self.U1():
            return ZD
        return self.alto(u, v) + 0.05

    def vereda(self):
        """La vereda con gradas: baja en zigzag de la calle de arriba al río (puntos u, v)."""
        pts = [(self.UW(14) - 4, 14.0)]
        a, b, K = self.UW(30) + 2, self.UR(30) - FW - 2, 6
        for i in range(1, K + 1):
            pts.append((a + (b - a) * i / K, 46.0 if i % 2 else 14.0))
        pts.append((self.UR(30) - FW + 1.5, 30.0))
        return pts


def _paso(a, b, d):
    n = max(1, int(round(abs(b - a) / d)))
    return [a + (b - a) * i / n for i in range(n + 1)]


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "casas": int(p["casas"]), "personas": int(p["personas"]), "vehiculos": int(p.get("vehiculos", 6)),
         "sectores": int(p.get("sectores", 4)), "calzada": bool(p.get("calzada", True)),
         "baranda": bool(p.get("baranda", True)), "tiembla": bool(p.get("tiembla", True)),
         "encuadre": str(p.get("encuadre", "corte")), "despejar": bool(p.get("despejar", True)),
         "semilla": int(p["semilla"])}
    usa = ["persona"] if r["personas"] else []
    for t in VEH[:r["vehiculos"]]:
        if t not in usa:
            usa.append(t)
    r["usa"] = usa
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    G = Geo(fase(r["semilla"]), r["calzada"], r["encuadre"] == "corte")

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    def con_z(pts):
        cad = cadena([mundo(u, v) for u, v, _ in pts])
        for q, (_, _, z) in zip(cad, pts):
            q.append(round(z * k, 2))
        return cad

    # los caminos
    caminos = {}
    for nombre, vv, sg in (("tablero-este", -3.6, 1), ("tablero-oeste", 3.6, -1)):
        us = _paso(-UA + 2, UA - 2, 6)
        if sg < 0:
            us = us[::-1]
        caminos[p["id"] + "." + nombre] = con_z([(u, vv, G.zcamino(u, vv)) for u in us])
    caminos[p["id"] + ".vereda"] = cadena([mundo(u, v) for u, v in G.vereda()])
    if G.calz:
        caminos[p["id"] + ".calzada"] = con_z([(G.UE(v) + UCW / 2, v, G.zc(v) + 0.05) for v in _paso(-VA + 2, VA - 2, 8)])
    vC = 60.0
    u0c = G.UE(vC) + (2.0 if G.calz else -1.0)
    caida = [(u0c, vC, G.base(u0c, vC) + 0.8)]
    uf = G.UR(vC + 6)
    for u in _paso(G.UE(vC) - 2, uf + 1, 5):
        f = (G.UE(vC) - u) / max(1.0, G.UE(vC) - uf)
        vv = vC + 6 * f
        caida.append((u, vv, max(G.base(u, vv), ZF - 1.0) + 1.2))
    caida.append((uf, vC + 6, ZF - 0.8))
    caminos[p["id"] + ".caida"] = con_z(caida)
    r["_caminos"] = caminos

    # el relieve: una malla del terreno (en corte, el recuadro; si no, con su bajada)
    m = 0.0 if G.corte else FD
    E0, E1, F0, F1 = -UA - m, UA + m, -VA - m, VA + m
    esq = [mundo(E0, F0), mundo(E1, F0), mundo(E1, F1), mundo(E0, F1)]
    xs, ys = [q[0] for q in esq], [q[1] for q in esq]

    def f(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        uu, vv = dx * ux + dy * uy, -dx * uy + dy * ux
        if uu < E0 or uu > E1 or vv < F0 or vv > F1:
            return 0.0
        return G.alto(uu, vv) * k

    poligono = [c for q in esq for c in q]
    nx = int(min(170, max(60, (E1 - E0) / 3.2)))
    ny = int(min(170, max(60, (F1 - F0) / 3.2)))
    if abs(math.sin(2 * a)) > 0.05:          # girada: la caja crece; más puntos
        nx, ny = min(190, int(nx * 1.25)), min(190, int(ny * 1.25))
    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], nx, ny, f, poligono)]

    # los lugares
    N = max(1, min(4, r["sectores"]))

    def oeste_u(s, v):
        return G.UR(v) - FW - s * (G.UR(v) - FW - G.UW(v))

    lug = {
        "puente": ("Puente", (0.0, 0.0), 0.9, ZD),
        "tablero": ("Tablero", ((G.U0() + 0.0) / 2, 0.0), 0.7, ZD),
        "viga": ("Viga de acero", (G.uh, 0.0), 0.8, G.gb(G.uh)),
        "techo-bajo-viga": ("Casa bajo la viga", (G.uh, 0.0), 1.0, G.zb + HC + 0.3),
        "ladera": ("Ladera", (oeste_u(0.5, -40.0), -40.0), 0.7, None),
        "rio": ("Río", (G.UR(-60.0), -60.0), 0.7, None),
        "borde": ("Borde del barranco", (G.UW(18.0) + 1.0, 18.0), 0.5, None),
    }
    for i in range(1, N + 1):
        s = 1 - (i - 0.5) / N
        lug["sector-%d" % i] = ("Sector %d" % i, (oeste_u(s, -50.0), -50.0), 0.6, None)
    if G.calz:
        lug["calzada"] = ("Calzada", (G.UE(60.0) + UCW / 2, 60.0), 0.6, None)
    else:
        lug["calzada"] = ("Calle del borde", (G.UE(60.0) + 6, 60.0), 0.4, None)
    vpts = G.vereda()
    vm = vpts[len(vpts) // 2]
    lug["vereda"] = ("Vereda", vm, 0.5, None)
    enc = r["encuadre"]
    if enc == "sector":
        lug["encuadre"] = ("Encuadre", (oeste_u(1 - (2.5 / 4 if N >= 3 else 0.5), -50.0), -50.0), 0.3, None)
    elif enc == "talud":
        lug["encuadre"] = ("Encuadre", (oeste_u(0.12, -30.0), -30.0), 0.3, None)
    elif enc == "calzada":
        lug["encuadre"] = ("Encuadre", (G.UE(60.0) + 2, 60.0), 0.3, None)
    else:
        lug["encuadre"] = ("Encuadre", (-20.0, 0.0), 0.3, None)
    r["_lugares"] = {}
    for i, (nombre, (uu, vv), peso, z) in lug.items():
        x, y = mundo(uu, vv)
        d = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
        if z is not None:
            d["lev"] = round(max(0.0, z - G.alto(uu, vv)) * k, 2)
        r["_lugares"][i] = d
    # m501: los ELEMENTOS que `resaltar` puede avivar uno por uno con `elemento: <lugar>` ([x, y, índice]; 0 = la casa bajo
    # la viga). Viajan al motor con la pieza: barrancopuente.js lee ctx.cuadro.elementos[id] y aviva SOLO ese.
    r["elementos"] = [[r["_lugares"][n]["x"], r["_lugares"][n]["y"], i] for n, i in ELEMENTOS if n in r["_lugares"]]
    c = mundo(0.0, 0.0)
    r["_recorte"] = {"x": round(c[0], 2), "y": round(c[1], 2), "r": round(math.hypot(UA + m, VA + m) * k, 2), "suelo": True}
    return r


def elemento(pz, x, y):
    """m501: el elemento de la pieza que está en ese lugar (el más cercano; hoy uno: 0 = la casa bajo la viga, el lugar
    «<id>.techo-bajo-viga»), para `resaltar` con `elemento`: solo ese va al acento, no el barranco entero."""
    mejor, dm = -1, 1e18
    for ex, ey, i in pz.get("elementos", []):
        d = math.hypot(ex - x, ey - y)
        if d < dm:
            mejor, dm = i, d
    return mejor


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (a lo largo del puente), medio ancho (m) y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    m = 0.0 if pz.get("encuadre", "corte") == "corte" else FD
    return (UA + m) * k, (VA + m) * k, math.radians(pz.get("rumbo", 0))
