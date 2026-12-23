"""Pieza «orillalago»: la orilla de un lago de montaña genérico, de cerca. Centrada en `lugar` (la línea del agua con el
lago lleno: donde la playa toca el agua) y orientada por `rumbo` (u: hacia el lago; v: a su izquierda). METROS × `tamano`.

Franjas (u): el lago (u > linea del agua; con `seco` el agua se retira hasta SECO_M y deja un lecho de lodo y el tul en seco),
la playa angosta (−10…0), los lotes de hoteles y casas de campo (−14…−80, en ranuras fijas a lo largo de v; el acceso
público al muelle en v ≈ 0), el camino (u = U_CAMINO), los huertos y el pueblito (detrás del camino).
La pieza PUBLICA:
- `_alturas`: la tierra (un plano a HL m), la playa en rampa (perfiles), la cubierta del muelle (un plano a H_MUELLE m) y el
  agua del lago (a HA m: lo que se pone en el lago flota), para que la gente, los vehículos y los botes queden encima;
- `_lugares` (también «<id>.<lugar>»): orilla, muelle, playa, agua-cerca, agua-lejos, tular (la mancha de tul más grande), tul-1…tul-N (cada mancha de
  tul: de 2 con tul bajo a 12 con tul 1), camino, pueblo, huertos, agua-abierta, linea-agua, hotel, casas, y el agua frente al
  muelle: frente-muelle, muelle-izq, muelle-der, agua-primer-plano;
- `_caminos`: «<id>.camino» (el camino, a lo largo de v) y «<id>.orilla» (por la playa).
La misma geometría vive en video/maqueta/piezas/orillalago.js (constantes con el mismo nombre).
Resuelta: {x, y, rumbo, tamano, tul, seco, construcciones, epoca, camino, personas, cargadores, vendedoras (−1 = los de
`personas`), dispersion, gente_escala, cayucos, lanchas, aves, semilla, volcanes_fondo, volcanes_lado, volcanes_detalle, oleaje, usa, manchas_tul: [[u, v, radio], …],
lanchas_amarradas (−1 = la mitad de `lanchas`, como antes), lanchas_escala, cayucos_orilla, en_muelle, personajes,
tul_ventana: [v0, v1] | None}."""
import math
import random

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

HL = 0.6            # la tierra sobre el suelo del mundo (m)
HA = 0.08           # el agua del lago
H_MUELLE = 1.3      # la cubierta del muelle
SECO_M = 24.0       # cuánto se retira el agua con seco = 1 (m; ilustrativo, sin medida)
U_PLAYA = -10.0     # donde empieza la playa (borde de la tierra)
U_CAMINO = -95.0    # el eje del camino
MUELLE_U = (-6.0, 48.0)
MUELLE_V = 1.6
LV_TIERRA = 700.0   # medio largo de la tierra y del lago a lo largo de v
U_OTRA = 1300.0     # la otra orilla del lago cuando hay volcanes_fondo (m; maqueta, no a escala)
TU0 = 5.0           # donde empieza el tular (u, m); termina en 5 + 34·max(0.25, tul)


def ventana_tul(tramo, lado):
    """El tramo de la orilla (v0, v1, m locales) que lleva tul, o None si va en toda (sin `tul_tramo` ni `tul_lado`, o tramo 1).
    izq = +v, der = −v (visto desde la orilla mirando al lago, como `volcanes_lado`), centro = a los dos lados del muelle."""
    if tramo is None and not lado:
        return None
    tramo = 0.3 if tramo is None else max(0.0, min(1.0, float(tramo)))
    if tramo >= 0.999:
        return None
    w = 30.0 + 170.0 * tramo
    c = {"izq": 12.0 + w, "der": -(12.0 + w)}.get(lado or "izq", 0.0)
    return [round(c - w, 2), round(c + w, 2)]


def manchas_tul(tul, semilla, ventana=None):
    """m341: las manchas de tul [[u, v, radio], …] (m locales): de 2 (tul bajo) a 12 (tul 1), separadas, en el agua baja a los
    dos lados del muelle (más del lado +v). Las dibuja el módulo (llenas: cada una con sus juncos) y se publican como lugares.
    Con `ventana` [v0, v1] (tul_tramo / tul_lado): solo en ese tramo de la orilla, menos manchas y más juntas (un manchón),
    nunca encima del muelle ni de lo que se amarra a él."""
    if tul <= 0.01:
        return []
    if ventana:
        v0, v1 = ventana
        frac = min(1.0, (v1 - v0 - 60.0) / 340.0)
        rnd = random.Random("tul|%d|%.3f|%.1f|%.1f" % (semilla, tul, v0, v1))
        tu1 = 5.0 + 34.0 * max(0.25, tul)
        n = max(2, int(round((2 + 10 * tul) * (0.3 + 0.7 * frac))))
        out = []
        for k in range(n):
            for _ in range(60):
                R = 5.0 + 6.0 * rnd.random() + 4.0 * tul
                a, b = v0 + 1.3 * R, v1 - 1.3 * R
                if b <= a:
                    a = b = (v0 + v1) / 2
                v = a + (b - a) * rnd.random()
                if abs(v) < 6.0 + 1.3 * R:
                    continue
                u = TU0 + R * 0.5 + (tu1 - TU0) * 0.6 * rnd.random()
                if all(math.hypot(u - a2, v - b2) > R + c2 + 2 for a2, b2, c2 in out):
                    out.append([round(u, 2), round(v, 2), round(R, 2)])
                    break
        return out
    rnd = random.Random("tul|%d|%.3f" % (semilla, tul))
    tu1 = 5.0 + 34.0 * max(0.25, tul)
    n = max(2, int(round(2 + 10 * tul)))
    out = []
    for k in range(n):
        for _ in range(40):
            lado = 1 if rnd.random() < 0.62 else -1
            v = 30 + 180 * rnd.random() if lado > 0 else -(58 + 140 * rnd.random())
            R = 5.0 + 6.0 * rnd.random() + 4.0 * tul
            u = TU0 + R * 0.5 + (tu1 - TU0) * 0.6 * rnd.random()
            if all(math.hypot(u - a, v - b) > R + c + 3 for a, b, c in out):
                out.append([round(u, 2), round(v, 2), round(R, 2)])
                break
    return out


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "tul": float(p["tul"]), "seco": float(p["seco"]), "construcciones": float(p["construcciones"]),
         "epoca": p["epoca"], "camino": p["camino"], "personas": int(p["personas"]), "cayucos": int(p["cayucos"]),
         "lanchas": int(p["lanchas"]), "aves": int(p["aves"]), "semilla": int(p["semilla"]),
         "cargadores": int(p["cargadores"]) if p.get("cargadores") is not None else -1,
         "vendedoras": int(p["vendedoras"]) if p.get("vendedoras") is not None else -1,
         "dispersion": float(p.get("dispersion") or 0), "gente_escala": float(p.get("gente_escala") or 1.25),
         "volcanes_fondo": int(p.get("volcanes_fondo") or 0), "volcanes_lado": p.get("volcanes_lado") or "centro",
         # 2026-12-18 (brief b1, xocomil): estratovolcanes con barrancos, bosque, cultivo y cráter (1) o los conos de antes (0)
         "volcanes_detalle": min(1.0, max(0.0, float(p["volcanes_detalle"]) if p.get("volcanes_detalle") is not None else 1.0)),
         "oleaje": min(1.0, max(0.0, float(p.get("oleaje") or 0))),
         # 2026-12-18 (brief b1, xocomil): lanchas atadas al muelle (objeto `lancha`), cayucos en la orilla junto al muelle,
         # gente en el muelle y el tul en un tramo; sin ellos la pieza queda como estaba
         "lanchas_amarradas": int(p["lanchas_amarradas"]) if p.get("lanchas_amarradas") is not None else -1,
         "lanchas_escala": min(2.0, max(1.0, float(p.get("lanchas_escala") or 1))),
         "cayucos_orilla": int(p.get("cayucos_orilla") or 0), "en_muelle": int(p.get("en_muelle") or 0),
         "personajes": bool(p.get("personajes"))}
    r["tul_ventana"] = ventana_tul(p.get("tul_tramo"), p.get("tul_lado"))
    usa = ["persona"]
    usa += ["carro", "bus", "camion"]
    if r["lanchas_amarradas"] > 0:
        usa.append("lancha")
    if r["cayucos_orilla"] > 0:
        usa.append("cayuco")
    if r["en_muelle"] > 0 or r["personajes"]:
        usa += ["vecino_urbano", "vecina_urbana", "joven_urbano", "universitaria"]
    r["usa"] = usa
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    useco = SECO_M * r["seco"]
    # el relieve: la tierra, la playa en rampa y la cubierta del muelle (alturas en unidades de la escena)
    tierra = [mundo(u, v) for u, v in ((U_PLAYA, -LV_TIERRA), (U_PLAYA, LV_TIERRA), (-380, LV_TIERRA), (-380, -LV_TIERRA))]
    campos = [RL.plano(tierra, HL * k)]
    for i in range(4):
        u = U_PLAYA + 1.25 + 2.5 * i
        z = HL + (HA + 0.04 - HL) * (u - U_PLAYA) / (-U_PLAYA)
        campos.append(RL.perfil([mundo(u, -260) + [z * k], mundo(u, 260) + [z * k]], 1.3 * k))
    deck = [mundo(u, v) for u, v in ((MUELLE_U[0], -MUELLE_V), (MUELLE_U[1], -MUELLE_V), (MUELLE_U[1], MUELLE_V), (MUELLE_U[0], MUELLE_V))]
    campos.append(RL.plano(deck, H_MUELLE * k))
    # 2026-12-18 (brief b4): el AGUA también es piso: lo que se pone en el lago (un actor kayak o cayuco con `lugar` o
    # `puntos`) queda en la línea de flotación y no en el lecho. A la altura del agua que dibuja el módulo (el suelo del
    # mundo en el centro de la pieza + HA), aunque el suelo del mundo baje bajo el lago (malla) o no (plano)
    u1 = (U_OTRA + 30.0) if r["volcanes_fondo"] > 0 else 760.0
    lago = [mundo(u, v) for u, v in ((useco + 0.6, -LV_TIERRA), (u1, -LV_TIERRA), (u1, LV_TIERRA), (useco + 0.6, LV_TIERRA))]
    suelo = getattr(X.S, "suelo_base", None) or getattr(X.S, "suelo", None)
    try:
        z0 = float(suelo(r["x"], r["y"])) if suelo else 0.0
        zs = [float(suelo(x, y)) for x, y in lago] if suelo else [z0] * 4
    except Exception:
        suelo, z0, zs = None, 0.0, [0.0] * 4
    if suelo is None or max(abs(z - z0) for z in zs) < 0.01:
        campos.append(RL.plano(lago, HA * k))
    else:
        xs, ys = [q[0] for q in lago], [q[1] for q in lago]
        campos.append(RL.malla([min(xs), min(ys), max(xs), max(ys)], 32, 32,
                               lambda x, y: max(0.0, z0 + HA * k - float(suelo(x, y))), [c for q in lago for c in q]))
    r["_alturas"] = campos

    lug = {"orilla": ("Orilla", (-4.0, -26.0), 0.7), "muelle": ("Muelle", (MUELLE_U[1] - 2, 0.0), 0.7),
           "tular": ("Tular", (20.0, 110.0), 0.7), "camino": ("Camino", (U_CAMINO, 0.0), 0.6),
           "pueblo": ("Pueblo", (-160.0, 40.0), 0.6), "huertos": ("Huertos", (-120.0, -125.0), 0.5),
           "agua-abierta": ("Agua abierta", (260.0, 0.0), 0.5), "linea-agua": ("Línea del agua", (useco + 1.0, -60.0), 0.6),
           "hotel": ("Hotel", (-46.0, 70.0), 0.6), "casas": ("Casas de campo", (-46.0, -110.0), 0.5),
           # para el oleaje: la playa (arena, junto a las vendedoras), el agua cerca (entre el muelle y el tul del lado −v,
           # donde llega la espuma) y el agua lejos (mar adentro, donde se leen las rayas de viento y las crestas)
           "playa": ("Playa", (-4.0, -45.0), 0.6), "agua-cerca": ("Agua cerca", (useco + 26.0, -30.0), 0.6),
           "agua-lejos": ("Agua lejos", (520.0, 0.0), 0.5)}
    # m341: el tul en manchas (las dibuja el módulo) y cada una como lugar «tul-N»; «tular» = la más grande (donde hay juncos)
    r["manchas_tul"] = manchas_tul(r["tul"], r["semilla"], r["tul_ventana"])
    if r["manchas_tul"]:
        g = max(r["manchas_tul"], key=lambda m: m[2])
        lug["tular"] = ("Tular", (g[0], g[1]), 0.7)
    for n, (u, v, R) in enumerate(r["manchas_tul"], 1):
        lug["tul-%d" % n] = ("Tul %d" % n, (u, v), 0.4)
    # lo atado al muelle: las lanchas (al centro de las amarradas, del lado −v) y los cayucos de la orilla
    if r["lanchas_amarradas"] > 0:
        le = r["lanchas_escala"]
        lug["amarradas"] = ("Lanchas amarradas", (MUELLE_U[1] - 1.2 - 4.3 * le - (4.3 * le + 0.9 if r["lanchas_amarradas"] > 2 else 0),
                                                  -(MUELLE_V + 1.05 * le + 0.35)), 0.7)
    if r["cayucos_orilla"] > 0:
        lug["cayucos-orilla"] = ("Cayucos", (useco + 2.4, -(MUELLE_V + 3.0)), 0.5)
    # 2026-12-18 (brief b4): el agua frente al muelle, para poner kayaks y cayucos (actor con `lugar`) cuando la cámara mira
    # el muelle desde el agua (azimut = rumbo + 90, elevación 2–12°): frente a la punta, a sus dos lados (izq y der VISTOS
    # DESDE EL AGUA, como los ve esa cámara: izq = −v, der = +v) y el primer plano (entre la cámara y el muelle). A nivel
    # del agua (el agua es piso, arriba) y fuera del tul y de lo amarrado: si una mancha cae encima, se corren mar adentro
    def libre(u, v):
        for _ in range(40):
            if all(math.hypot(u - a, v - b) > R + 4.0 for a, b, R in r["manchas_tul"]):
                break
            u += 3.0
        return u, v
    for i, nombre, (u, v) in (("frente-muelle", "Frente al muelle", (MUELLE_U[1] + 14.0, 0.0)),
                              ("muelle-izq", "Junto al muelle (izq.)", (MUELLE_U[1] + 4.0, -15.0)),
                              ("muelle-der", "Junto al muelle (der.)", (MUELLE_U[1] + 4.0, 15.0)),
                              ("agua-primer-plano", "Agua en primer plano", (MUELLE_U[1] + 60.0, 6.0))):
        lug[i] = (nombre, libre(max(u, useco + 6.0), v), 0.6)
    # los volcanes del otro lado del agua (volcanes_fondo > 0): la otra orilla a U_OTRA y el centro de los conos
    if r["volcanes_fondo"] > 0:
        lado = {"izq": 1, "der": -1}.get(r["volcanes_lado"], 0)
        lug["otra-orilla"] = ("Otra orilla", (U_OTRA, lado * 900.0), 0.5)
        lug["volcanes"] = ("Volcanes", (U_OTRA + 1600.0, lado * 900.0), 0.6)
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    r["_caminos"] = {p["id"] + ".camino": cadena([mundo(U_CAMINO + 1.8, v) for v in range(-420, 421, 20)]),
                     p["id"] + ".orilla": cadena([mundo(-4.0, v) for v in range(-220, 221, 20)])}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (a lo largo de u, de la tierra al lago) y medio ancho (m), y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    return 300 * k, 260 * k, math.radians(pz.get("rumbo", 0))
