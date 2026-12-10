"""Pieza «ciudadbarro»: una ciudad maya preclásica de tierras altas (genérica, Esquema) en un valle abierto rodeado de
montañas: montículos de barro y talpetate de un solo tono, lisos, sin piedra ni pintura (hasta `alto_max_m`, ≤ 20 m), con
una escalinata simple de barro en la cara que mira al lago y una casita de madera y paja en la cima; dispuestos en
herradura alrededor de un lago central, con `juegos_pelota` patios genéricos entre dos montículos largos (sin forma en I),
plazas apisonadas, un canal excavado que sale de la orilla del lago hacia una barranca, árboles dispersos y gente que
camina y sube escalinatas.

Genérico: ni la disposición, ni el contorno, ni el trazo del canal, ni el número de montículos son los de ningún sitio
real (los parámetros son ilustrativos).

Ejes locales (metros): u hacia `rumbo` (la herradura abre hacia +u, por donde sale el canal; la barranca corre a lo
ancho, del lado +u), v a su izquierda. La meseta del valle está a LEV m sobre la mesa (el canto del bloque) y publica
su relieve como un `plano` (lo que otro módulo ponga encima la pisa).

Fases (ctx.fase(<id>, …), 0–1; las escribe el evento genérico `fase`; sin evento, manda su parámetro):
  levantar  los montículos brotan del suelo uno tras otro (parámetro `levantado`, defecto 1)
  canal     el agua llena el canal desde el lago hacia la barranca (parámetro `canal_lleno`, defecto 1)
  secar     el lago se retira hasta un charco, queda el fondo pardo, el canal se vacía y la gente se detiene
            (parámetro `seco`, defecto 0)

Publica sus LUGARES: lago, canal (a medio canal), monticulo-mayor (la cima, con `lev`), barranca (donde llega el canal),
juego-pelota-N (1…); su CAMINO «<id>.canal» (del lago a la barranca) y ELEMENTOS para `resaltar` con `elemento`
(0 = el lago, 1 = el montículo mayor, 2… = cada juego de pelota).
Resuelta: {x, y, rumbo, L, LEV, semilla, personas, canal, levantado, canal_lleno, seco, lago: {u, v, a, b},
barranca_u, canal_pts [[u, v]], monticulos [[u, v, a, b, H, rot, orden, escalinata]], mayor [...], juegos [[u, v, rot,
largo]], plazas [[u, v, r]], usa}."""
import math
import random

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

LEV = 26.0          # la meseta del valle sobre la mesa (m): la barranca baja 20 m


def _ang(a):
    while a > math.pi:
        a -= 2 * math.pi
    while a < -math.pi:
        a += 2 * math.pi
    return a


def disposicion(L, n, alto_max, njp, semilla):
    """La herradura en metros locales: lago, canal, montículos, juegos de pelota y plazas."""
    rnd = random.Random(semilla * 7919 + 17)
    S = L / 1200.0
    lu, lv, la, lb = -0.07 * L, 0.02 * L, 0.16 * L, 0.105 * L
    bu = 0.30 * L
    # el canal: de la orilla +u del lago a la barranca, con una curva suave
    u0, u1 = lu + la * 0.93, bu - 0.03 * L
    canal = []
    k = max(8, int((u1 - u0) / 10))
    for i in range(k + 1):
        f = i / k
        canal.append([round(u0 + (u1 - u0) * f, 2), round(lv + 0.035 * L * math.sin(math.pi * f) * (1 if semilla % 2 else -1), 2)])
    # el anillo alrededor del lago: (ángulo, separación) → punto
    def anillo(th, gap):
        return lu + (la + gap) * math.cos(th), lv + (lb + gap) * math.sin(th)

    ocupado = []          # [u, v, radio]

    def libre(u, v, r):
        if abs(u) > 0.36 * L or abs(v) > 0.36 * L:
            return False
        if u > bu - 0.06 * L:
            return False
        if ((u - lu) / (la + r + 8)) ** 2 + ((v - lv) / (lb + r + 8)) ** 2 < 1:
            return False
        for cu, cv in canal:
            if math.hypot(u - cu, v - cv) < r + 22:
                return False
        return all(math.hypot(u - q[0], v - q[1]) > r + q[2] + 6 for q in ocupado)

    # el montículo mayor: al fondo de la herradura (−u), mirando al lago
    Hm = float(alto_max)
    am = 34 + 1.6 * Hm
    mu, mv = anillo(math.pi, 26 + am)
    mayor = [round(mu, 2), round(mv, 2), round(am, 2), round(am * 0.8, 2), round(Hm, 2), round(math.atan2(lv - mv, lu - mu), 4), 0, 1]
    ocupado.append([mu, mv, am * 1.15])
    plazas = [[round(lu - la - 14, 2), round(lv, 2), round(min(70.0, 22 + am * 0.6), 2)]]
    # los juegos de pelota: repartidos en la herradura, tangentes al anillo
    juegos = []
    for j in range(njp):
        th = (0.9 + j * 4.5 / max(1, njp) + 0.2 * rnd.random()) if njp > 1 else 1.4
        th = math.pi + (th - math.pi) * 1.0
        for intento in range(12):
            gap = 40 + 60 * rnd.random() + intento * 10
            u, v = anillo(th + 0.05 * intento, gap)
            if libre(u, v, 40):
                rot = math.atan2(math.cos(th) * (lb + gap), -math.sin(th) * (la + gap))
                juegos.append([round(u, 2), round(v, 2), round(rot, 4), 56.0])
                ocupado.append([u, v, 40])
                plazas.append([round(u, 2), round(v, 2), 34.0])
                break
    # los montículos: hileras alrededor del lago, de mayor a menor hacia afuera
    mont = []
    intento = 0
    while len(mont) < n - 1 and intento < 4000:
        intento += 1
        fila = intento % 3
        th = rnd.uniform(0.62, 2 * math.pi - 0.62)
        gap = (24, 90, 165)[fila] + rnd.uniform(0, 45) + 0.06 * L * fila
        H = Hm * (0.72 - 0.16 * fila) * rnd.uniform(0.55, 1.0)
        H = max(3.0, min(Hm * 0.85, H))
        largo = rnd.random() < 0.18
        a = 10 + 1.5 * H + (rnd.uniform(14, 26) if largo else rnd.uniform(0, 8))
        b = (a * rnd.uniform(0.3, 0.42)) if largo else a * rnd.uniform(0.62, 0.95)
        if largo:
            H = max(3.0, H * 0.45)
        u, v = anillo(th, gap + a)
        if not libre(u, v, a * 1.05):
            continue
        rot = math.atan2(lv - v, lu - u) + (math.pi / 2 if largo and rnd.random() < 0.5 else 0)
        mont.append([round(u, 2), round(v, 2), round(a, 2), round(b, 2), round(H, 2), round(rot, 4), 0,
                     0 if largo or H < 5 else 1])
        ocupado.append([u, v, a * 1.05])
        if len(plazas) < 7 and H > Hm * 0.45 and rnd.random() < 0.5:
            pu, pv = u + math.cos(rot) * (a + 22), v + math.sin(rot) * (a + 22)
            plazas.append([round(pu, 2), round(pv, 2), 26.0])
    # el orden en que brotan (levantar): del fondo de la herradura hacia la boca
    todos = [mayor] + mont
    orden = sorted(range(len(todos)), key=lambda i: -abs(_ang(math.atan2(todos[i][1] - lv, todos[i][0] - lu))))
    for k, i in enumerate(orden):
        todos[i][6] = k
    return {"lago": {"u": round(lu, 2), "v": round(lv, 2), "a": round(la, 2), "b": round(lb, 2)}, "barranca_u": round(bu, 2),
            "canal_pts": canal, "mayor": mayor, "monticulos": mont, "juegos": juegos, "plazas": plazas, "S": S}


def resolver(p, X, que):
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    l = X.lugar(p["lugar"], que + " → lugar")
    L = float(p.get("tamano_m", 1200))
    r = {"x": round(l["x"], 3), "y": round(l["y"], 3), "rumbo": float(p.get("rumbo", 0) or 0), "L": L, "M": 1.0 / um,
         "LEV": LEV, "semilla": int(p.get("semilla", 1)), "personas": int(p.get("personas", 24)),
         "canal": bool(p.get("canal", True)), "levantado": float(p.get("levantado", 1)),
         "canal_lleno": float(p.get("canal_lleno", 1)), "seco": float(p.get("seco", 0)),
         "alto_max_m": float(p.get("alto_max_m", 20))}
    d = disposicion(L, int(p.get("monticulos", 36)), r["alto_max_m"], int(p.get("juegos_pelota", 3)), r["semilla"])
    r.update({k: v for k, v in d.items() if k != "S"})
    r["usa"] = (["persona"] if r["personas"] else []) + ["arbol"]
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def W(u, v):
        return [round(r["x"] + (u * ux - v * uy) / um, 3), round(r["y"] + (u * uy + v * ux) / um, 3)]

    lg = d["lago"]
    lug = {"lago": ("Lago", lg["u"], lg["v"], 0.8, 0.0)}
    mu, mv, H = d["mayor"][0], d["mayor"][1], d["mayor"][4]
    lug["monticulo-mayor"] = ("Montículo mayor", mu, mv, 0.9, H / um)
    if r["canal"]:
        cp = d["canal_pts"]
        q = cp[len(cp) // 2]
        lug["canal"] = ("Canal", q[0], q[1], 0.6, 0.0)
        lug["barranca"] = ("Barranca", d["barranca_u"], cp[-1][1], 0.5, 0.0)
        r["_caminos"] = {p["id"] + ".canal": cadena([W(u, v) for u, v in cp + [[d["barranca_u"], cp[-1][1]]]])}
    else:
        lug["barranca"] = ("Barranca", d["barranca_u"], lg["v"], 0.5, 0.0)
    for i, j in enumerate(d["juegos"]):
        lug["juego-pelota-%d" % (i + 1)] = ("Juego de pelota", j[0], j[1], 0.6, 0.0)
    r["_lugares"] = {}
    for k, (nom, u, v, peso, lev) in lug.items():
        x, y = W(u, v)
        dd = {"nombre": nom, "x": x, "y": y, "peso": peso}
        if lev:
            dd["lev"] = round(lev, 3)
        r["_lugares"][k] = dd
    el = [("lago", 0), ("monticulo-mayor", 1)] + [("juego-pelota-%d" % (i + 1), i + 2) for i in range(len(d["juegos"]))]
    r["elementos"] = [[r["_lugares"][n]["x"], r["_lugares"][n]["y"], i] for n, i in el]
    # el relieve: la meseta del valle (sin las montañas del borde ni la barranca)
    h = 0.36 * L
    pol = [W(-h, -h), W(0.24 * L, -h), W(0.24 * L, h), W(-h, h)]
    r["_alturas"] = [RL.plano(pol, LEV / um)]
    return r


def elemento(pz, x, y):
    """El elemento de la pieza en ese lugar (el más cercano): 0 = el lago, 1 = el montículo mayor, 2… = los juegos de
    pelota; para `resaltar` con `elemento`."""
    mejor, dm = -1, 1e18
    for ex, ey, i in pz.get("elementos", []):
        dd = math.hypot(ex - x, ey - y)
        if dd < dm:
            mejor, dm = i, dd
    return mejor


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio lado (m) del bloque en las dos direcciones y el rumbo en radianes."""
    h = pz.get("L", 1200) / 2.0
    return h, h, math.radians(pz.get("rumbo", 0))
