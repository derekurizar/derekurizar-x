"""Pieza «circuitosciudad»: una subestación de distribución GENÉRICA (sin marca ni distribuidora) de la que salen
`circuitos` líneas en postes hacia sectores repartidos alrededor (cada sector: manzanas con edificios, ventanas, farolas y
un semáforo), y aparte, cada una con su circuito propio, las cargas esenciales genéricas (hospital, bomberos, radio, torre
de control). Todo en METROS locales (u, v) × `tamano`, centrado en `lugar` (la subestación) y girado por `rumbo`.

Aquí se calcula, UNA vez, dónde va cada cosa (y viaja resuelto al motor: piezas/circuitosciudad.js no repite la cuenta):
- `sectores`: [{a, d, u, v, curva, en}]: el ángulo (rad, local), la distancia del centro del sector, su centro (u, v), el
  desvío de la línea a medio camino (m) y si entra al esquema de corte (`en`). Los que entran se reparten lo más posible
  (uno de cada n/m, nunca vecinos si alcanza): «manchas dispersas, no un barrio».
- `esenciales`: [{nombre, a, d, u, v}] en los huecos entre sectores, a su propia distancia.
Publica sus LUGARES (`_lugares`; también «<id>.<lugar>»): subestacion, circuito-1…circuito-N (el centro de cada sector),
y los esenciales que lleve: hospital, bomberos, radio, torre-aeropuerto. Con `resaltar` + `elemento` (uno de esos lugares)
se tiñe solo ese circuito; con `resaltar` de la pieza entera, los circuitos que entran al esquema.
Resuelta: {x, y, rumbo, tamano, circuitos, en_esquema, esenciales, semaforos, personas, semilla, sectores, esenciales_pos,
elementos, usa}."""
import math

YARD = 48.0                                    # radio (m) de la ronda de postes de salida alrededor del patio
DIST = {"hospital": 165.0, "bomberos": 190.0, "radio": 215.0, "torre-aeropuerto": 470.0}
NOMBRES = {"hospital": "Hospital", "bomberos": "Bomberos", "radio": "Radio", "torre-aeropuerto": "Torre de control"}
ESENCIALES = ("hospital", "bomberos", "radio", "torre-aeropuerto")


def azar(sem, i, k):
    """Azar fijo en [0, 1) (el mismo en cualquier Python)."""
    v = math.sin((sem * 0.6180339 + i * 12.9898 + k * 78.233) * 1.0) * 43758.5453
    return v - math.floor(v)


def elegidos(n, m):
    """Los m índices de 0..n-1 más repartidos (uno cada n/m)."""
    if m <= 0:
        return []
    m = min(n, m)
    return sorted({int(math.floor((j + 0.5) * n / m)) % n for j in range(m)})


def resolver(p, X, que):
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    l = X.lugar(p["lugar"], que + " → lugar")
    n = int(p["circuitos"])
    es = [e for e in (p.get("esenciales") or []) if e in ESENCIALES]
    for e in p.get("esenciales") or []:
        if e not in ESENCIALES:
            X.avisos.append("%s: esencial «%s» desconocido (vale: %s): se ignora" % (que, e, ", ".join(ESENCIALES)))
    es = list(dict.fromkeys(es))
    sem = int(p["semilla"])
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "circuitos": n, "en_esquema": float(p["en_esquema"]), "semaforos": bool(p["semaforos"]),
         "personas": int(p["personas"]), "semilla": sem}
    m = int(round(n * r["en_esquema"]))
    if r["en_esquema"] > 0 and m == 0:
        m = 1
    dentro = set(elegidos(n, m))
    paso = 2 * math.pi / n
    sect = []
    for i in range(n):
        a = paso * (i + 0.5) + (azar(sem, i, 1) - 0.5) * 0.36 * paso
        d = 255.0 + 150.0 * azar(sem, i, 2)
        sect.append({"a": round(a, 4), "d": round(d, 1), "u": round(d * math.cos(a), 2), "v": round(d * math.sin(a), 2),
                     "curva": round((azar(sem, i, 3) - 0.5) * 30.0, 1), "en": i in dentro})
    pos = []
    for k, nom in enumerate(es):
        j = int(math.floor(k * n / max(1, len(es))))
        a = paso * (j + 1) + (azar(sem, 50 + k, 4) - 0.5) * 0.12 * paso
        d = DIST[nom]
        pos.append({"nombre": nom, "a": round(a, 4), "d": d, "u": round(d * math.cos(a), 2), "v": round(d * math.sin(a), 2)})
    r["sectores"], r["esenciales_pos"] = sect, pos
    r["usa"] = ["carro"] + (["persona"] if r["personas"] else [])
    ang = math.radians(r["rumbo"])
    ux, uy, K = math.cos(ang), math.sin(ang), r["tamano"] / um

    def W(u, v):
        return round(l["x"] + (u * ux - v * uy) * K, 3), round(l["y"] + (u * uy + v * ux) * K, 3)
    r["_lugares"], elem = {}, []
    x, y = W(0, 0)
    r["_lugares"]["subestacion"] = {"nombre": "Subestación", "x": x, "y": y, "peso": 0.9}
    for i, s in enumerate(sect):
        x, y = W(s["u"], s["v"])
        r["_lugares"]["circuito-%d" % (i + 1)] = {"nombre": "Circuito %d" % (i + 1), "x": x, "y": y, "peso": 0.5}
        elem.append([x, y, i])
    for k, e in enumerate(pos):
        x, y = W(e["u"], e["v"])
        r["_lugares"][e["nombre"]] = {"nombre": NOMBRES[e["nombre"]], "x": x, "y": y, "peso": 0.7}
        elem.append([x, y, n + k])
    r["elementos"] = elem
    r["_recorte"] = {"x": r["x"], "y": r["y"], "r": round(40.0 * K, 2)}
    return r


def elemento(pz, x, y):
    """El circuito (0…N−1) o el esencial (N…) del lugar nombrado: el más cercano; lejos de todos, −1 (los del esquema)."""
    mejor, dm = -1, 1e18
    for ex, ey, i in pz.get("elementos", []):
        d = math.hypot(ex - x, ey - y)
        if d < dm:
            mejor, dm = i, d
    return mejor if dm < 60.0 * pz.get("tamano", 1) else -1


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo: el círculo de sectores (≈ 460 m) o hasta la torre de control y su pista."""
    k = pz.get("tamano", 1)
    lejos = max([s["d"] + 60 for s in pz.get("sectores", [])] + [e["d"] + 170 for e in pz.get("esenciales_pos", [])] + [460])
    return lejos * k, lejos * k, math.radians(pz.get("rumbo", 0))
