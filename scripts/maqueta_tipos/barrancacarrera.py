"""Pieza «barrancacarrera»: un tramo RECTO de barranca de arena gris que baja de un volcán y, en paralelo, una carretera
de dos carriles; con la fase «carrera» el frente de un flujo piroclástico baja por el cauce a `vel_flujo_kmh` y una
persona corre por el hombro de la carretera a `vel_corredor_kmh` (y, si se pide, un carro va por el carril a
`vel_carro_kmh`): la carrera es un ESQUEMA ilustrativo (ninguna carretera real corre así junto a una barranca).

Ejes locales: u = hacia el volcán (`rumbo`), v = a su izquierda. Todo en METROS. La barranca corre por v = 0; la
carretera, a la derecha de quien mira al volcán (v < 0), y cerca del cono se dobla hacia afuera. La misma cuenta vive en
video/maqueta/piezas/barrancacarrera.js (función `geo`).

LA CARRERA: los tres salen juntos de la línea de salida (u = US) cuesta abajo. Con la fase f (0–1) el frente ha bajado
f · D metros (D = el largo del tramo recto); el corredor, f · D · vel_corredor / vel_flujo; el carro, f · D · vel_carro /
vel_flujo. Lo que se conserva es la PROPORCIÓN de las velocidades, no el tiempo real.

Publica: `_caminos` «<id>.carretera» (el eje de la vía, de arriba hacia abajo: un actor que la sigue baja con el flujo) y
«<id>.cauce» (el fondo de la barranca, de arriba hacia abajo); `_lugares` volcan, cauce, carretera, salida, meta y los
MÓVILES frente y corredor (y carro con vel_carro_kmh > 0), que con eventos `fase` «carrera» siguen a la carrera
(`con_eventos`: tramos cada 0.25 s); `_alturas` la malla del terreno con la muesca del cauce, el perfil del fondo y el de
la carretera."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

Z0, GRADO, FD, DB = 6.0, 0.03, 200.0, 12.0


def liso(a, b, x):
    if a == b:
        return 1.0 if x >= b else 0.0
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


class Geo:
    """La cuenta del terreno (la misma de barrancacarrera.js → geo)."""

    def __init__(self, L, W, ph, volcan):
        self.L, self.W, self.ph, self.volcan = L, W, ph, volcan
        self.RB = min(1400.0, max(450.0, 0.55 * L))
        self.HS = 0.72 * self.RB
        self.UC, self.VC = L / 2 + self.RB, 0.1 * self.RB
        self.UTOP = self.UC - 0.45 * self.RB if volcan else L / 2 + 120
        self.VR0 = -(W / 2 + 20.0)
        self.UBEND = L / 2 - 80
        self.US, self.UE = L / 2 - 120, -L / 2 + 80
        self.D = self.US - self.UE
        self.UA = -L / 2 - 260
        self.UB = self.UC + self.RB + 40 if volcan else L / 2 + 300
        self.VA = min(self.VC - self.RB - 40, self.VR0 - 300) if volcan else self.VR0 - 300
        self.VB = max(self.VC + self.RB + 40, W / 2 + 260) if volcan else W / 2 + 300

    def plain(self, u):
        return Z0 + GRADO * (u + self.L / 2)

    def cone(self, u, v):
        if not self.volcan:
            return 0.0
        du, dv = u - self.UC, v - self.VC
        x = math.hypot(du, dv) / self.RB
        if x >= 1:
            return 0.0
        th = math.atan2(dv, -du)
        h = self.HS * (1 - x) ** 1.45
        h *= 1 + 0.05 * math.sin(9 * th + self.ph) * 4 * x * (1 - x)
        h += 6 * math.exp(-((x - 0.07) / 0.025) ** 2)
        if x < 0.07:
            h -= 40 * (1 - (x / 0.07) ** 2)
        return h

    def ondula(self, u, v):
        w = liso(self.W / 2 + 40, self.W / 2 + 140, v) + (1 - liso(self.VR0 - 140, self.VR0 - 40, v))
        return 5 * math.sin(u / 170 + self.ph) * math.sin(v / 130 + 2 * self.ph) * w

    def base(self, u, v):
        return self.plain(u) + self.cone(u, v) + self.ondula(u, v)

    def fade(self, u, v):
        return liso(self.UA - FD, self.UA, u) * liso(self.UB + FD, self.UB, u) * liso(self.VA - FD, self.VA, v) * liso(self.VB + FD, self.VB, v)

    def hw(self, u):
        return self.W / 2 * (0.35 + 0.65 * (1 - liso(self.L / 2 - 100, self.UTOP, u)))

    def floor(self, u):
        b = self.base(u, 0.0)
        return b - DB * (0.5 + 0.5 * (1 - liso(self.L / 2, self.UTOP, u))) * (1 - liso(self.UTOP - 120, self.UTOP, u))

    def m(self, u, v):
        return 99.0 if u > self.UTOP else abs(v) / max(1e-6, self.hw(u))

    def carved(self, u, v):
        b = self.base(u, v)
        pr = 1 - liso(0.7, 1.12, self.m(u, v))
        return b + (self.floor(u) - b) * pr

    def alto(self, u, v):
        return self.fade(u, v) * self.carved(u, v)

    def vis(self, u, v):
        return max(0.0, self.alto(u, v) - 0.6)

    def vr(self, u):
        """La v del eje de la carretera en u (cerca del cono se dobla hacia afuera)."""
        if not self.volcan:
            return self.VR0
        return self.VR0 - 0.003 * max(0.0, u - self.UBEND) ** 2

    def hroad(self, u):
        return self.vis(u, self.vr(u)) + 0.12

    def road_us(self):
        """Las u de la carretera, de arriba hacia abajo (hasta que sale por el costado o por abajo)."""
        out, u = [], self.UB + FD
        while u >= self.UA - FD:
            if self.vr(u) > self.VA - FD + 10:
                out.append(u)
            u -= 8.0
        return out


def km_m(kmh):
    return kmh / 3.6


def carrera_s(G, f, vel, vf):
    """Los metros recorridos desde la salida con la fase f, a `vel` km/h (la proporción frente a vel_flujo)."""
    return G.D * max(0.0, min(1.0, f)) * (vel / vf if vf > 0 else 0.0)


def _valor_fase(evs, t):
    """El valor de una fase en t con sus eventos `fase` (el máximo del cuadro, como ctx.fase), o None si nadie escribe."""
    val = None
    for e in evs:
        t0, dur = float(e.get("t", 0)), max(0.05, float(e.get("dur", 1)))
        if t < t0:
            continue
        u = min(1.0, (t - t0) / dur)
        if u >= 1 and e.get("sostener") is False:
            continue
        w = u if e.get("curva") == "lineal" else u * u * (3 - 2 * u)
        v = float(e.get("de", 0)) + (float(e.get("a", 1)) - float(e.get("de", 0))) * w
        val = v if val is None else max(val, v)
    return val


def _geo(pz):
    return Geo(pz["largo_m"], pz["ancho_barranca_m"], fase(pz["semilla"]), pz["volcan"])


def _mundo(pz):
    a = math.radians(pz["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    k = pz["escala_k"]
    return lambda u, v: [pz["x"] + (u * ux - v * uy) * k, pz["y"] + (u * uy + v * ux) * k]


def moviles(pz, G, f):
    """(u, v, lev) del frente, del corredor y del carro con la fase f."""
    vf = pz["vel_flujo_kmh"]
    uf = G.US - carrera_s(G, f, vf, vf)
    uc = G.US - carrera_s(G, f, pz["vel_corredor_kmh"], vf)
    ua = G.US - carrera_s(G, f, pz["vel_carro_kmh"], vf)
    tc = min(6.0, max(1.0, float(pz.get("tamano_carro", 1))))
    return {"frente": (uf, 0.0, 14.0), "corredor": (uc, G.vr(uc) + 4.9, 2.5), "carro": (ua, G.vr(ua) + 1.8 - (tc - 1) * 1.1, 2.0 * tc)}


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p.get("rumbo", 0)), "largo_m": float(p.get("largo_m", 1500)),
         "ancho_barranca_m": float(p.get("ancho_barranca_m", 50)), "vel_flujo_kmh": float(p.get("vel_flujo_kmh", 80)),
         "vel_corredor_kmh": float(p.get("vel_corredor_kmh", 20)), "vel_carro_kmh": float(p.get("vel_carro_kmh", 0)),
         "carrera": float(p.get("carrera", 0)), "volcan": bool(p.get("volcan", True)), "semilla": int(p.get("semilla", 1)),
         "tamano_gente": float(p.get("tamano_gente", 1)), "tamano_carro": float(p.get("tamano_carro", 1)), "personajes": bool(p.get("personajes", True))}
    if r["vel_flujo_kmh"] <= 0:
        raise X.m3.Falla("M3D2", "%s: vel_flujo_kmh tiene que ser mayor que 0" % que)
    usa = []
    if r["vel_corredor_kmh"] >= 0:
        usa.append("joven_urbano" if r["personajes"] else "persona")
        if "persona" not in usa:
            usa.append("persona")
    if r["vel_carro_kmh"] > 0:
        usa.append("carro")
    r["usa"] = usa
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    r["escala_k"] = 1.0 / um
    G = _geo(r)
    W2 = _mundo(r)
    k = r["escala_k"]

    # los caminos (de arriba hacia abajo)
    ru = G.road_us()
    road = [(u, G.vr(u)) for u in ru]
    cauce = []
    u = G.UTOP - 30
    while u > G.UA - FD + 20:
        cauce.append((u, 0.0))
        u -= 10.0
    r["_caminos"] = {p["id"] + ".carretera": cadena([W2(*q) for q in road]),
                     p["id"] + ".cauce": cadena([W2(*q) for q in cauce])}

    # el relieve: la malla (sin el cauce) con la muesca de la barranca, el perfil del fondo y el de la carretera
    rim = 1.12
    izq = [W2(uu, G.hw(uu) * rim) for uu, _ in cauce]
    der = [W2(uu, -G.hw(uu) * rim) for uu, _ in cauce]
    E0, E1, F0, F1 = G.UA - FD, G.UB + FD, G.VA - FD, G.VB + FD
    # del borde de abajo por la orilla derecha hasta arriba, la vuelta por el recuadro y de regreso por la izquierda
    caja = [(E0, F0), (E1, F0), (E1, F1), (E0, F1)]
    # el recuadro entero menos la franja del cauce: recuadro (abajo-der → arriba-der → arriba-izq → abajo-izq) y la muesca
    pol = [W2(E0, F0)] + der[::-1] + izq + [W2(E0, F1), W2(E1, F1), W2(E1, F0)]
    poligono = [c for q in pol for c in q]
    xs = [W2(*q)[0] for q in caja]
    ys = [W2(*q)[1] for q in caja]
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def f(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        uu, vv = dx * ux + dy * uy, -dx * uy + dy * ux
        return max(0.0, G.fade(uu, vv) * G.base(uu, vv) - 0.6) * k

    nx = int(min(140, max(70, (E1 - E0) / 30)))
    campos = [RL.malla([min(xs), min(ys), max(xs), max(ys)], nx, nx, f, poligono)]
    campos.append(RL.perfil([W2(uu, 0.0) + [G.vis(uu, 0.0) * k] for uu, _ in cauce], G.W / 2 * 0.72 * k))
    campos.append(RL.perfil([W2(uu, vv) + [G.hroad(uu) * k] for uu, vv in road], 6.4 * k))
    r["_alturas"] = campos

    # los lugares (los móviles, en la fase de la pieza; con eventos, con_eventos los mueve)
    lug = {"cauce": ("Barranca", (0.0, 0.0, 6.0), 0.7), "carretera": ("Carretera", (0.0, G.VR0, 2.0), 0.5),
           "salida": ("Salida", (G.US, G.vr(G.US), 2.0), 0.4), "meta": ("Abajo", (G.UE, G.vr(G.UE), 2.0), 0.4)}
    if r["volcan"]:
        lug["volcan"] = ("Volcán", (G.UC, G.VC, 0.0), 0.8)
    mv = moviles(r, G, r["carrera"])
    lug["frente"] = ("Frente del flujo", mv["frente"], 0.9)
    lug["corredor"] = ("Corredor", mv["corredor"], 0.7)
    if r["vel_carro_kmh"] > 0:
        lug["carro"] = ("Carro", mv["carro"], 0.6)
    r["_lugares"] = {}
    for i, (nombre, (uu, vv, lev), peso) in lug.items():
        x, y = W2(uu, vv)
        q = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
        if lev:
            q["lev"] = round(lev * k, 2)
        r["_lugares"][i] = q
    return r


def con_eventos(lista, eventos, X):
    """Los lugares «frente», «corredor» (y «carro») siguen a la carrera: TRAMOS cada 0.25 s de los eventos `fase` «carrera»."""
    out = {}
    for pz in lista:
        evs = [e for e in eventos if e.get("tipo") == "fase" and e.get("pieza") == pz["id"] and e.get("nombre") == "carrera"]
        if not evs:
            continue
        G, W2 = _geo(pz), _mundo(pz)
        t0 = min(float(e.get("t", 0)) for e in evs)
        t1 = max(float(e.get("t", 0)) + float(e.get("dur", 1)) for e in evs)
        tr = {"frente": [], "corredor": [], "carro": []}
        t = t0
        while t <= t1 + 0.26:
            v = _valor_fase(evs, t)
            f = v if v else pz["carrera"]
            for nombre, (uu, vv, _) in moviles(pz, G, f).items():
                x, y = W2(uu, vv)
                tr[nombre].append({"desde_t": round(t, 2), "x": round(x, 2), "y": round(y, 2)})
            t += 0.25
        mv = moviles(pz, G, pz["carrera"])
        res = {"frente": {"nombre": "Frente del flujo", "peso": 0.9, "lev": round(mv["frente"][2] * pz["escala_k"], 2), "tramos": tr["frente"]},
               "corredor": {"nombre": "Corredor", "peso": 0.7, "lev": round(mv["corredor"][2] * pz["escala_k"], 2), "tramos": tr["corredor"]}}
        if pz["vel_carro_kmh"] > 0:
            res["carro"] = {"nombre": "Carro", "peso": 0.6, "lev": round(mv["carro"][2] * pz["escala_k"], 2), "tramos": tr["carro"]}
        out[pz["id"]] = res
    return out


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (el recuadro del terreno, con el cono si lo hay)."""
    G = Geo(float(pz.get("largo_m", 1500)), float(pz.get("ancho_barranca_m", 50)), 0.0, bool(pz.get("volcan", True)))
    return max(abs(G.UA), abs(G.UB)), max(abs(G.VA), abs(G.VB)), math.radians(pz.get("rumbo", 0))
