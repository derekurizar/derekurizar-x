"""Pieza «fosavalle»: un valle cortado en vertical a lo largo de una línea (puntos [lon, lat], de un borde al otro): el
frente se abre de la superficie hacia abajo y deja ver la FOSA (graben) entre dos bloques levantados (horst), el
RELLENO de pómez con su franja saturada (el acuífero superior, bajo el NIVEL del agua), la capa de CENIZA que encierra
y la ROCA volcánica fracturada (el acuífero inferior). Esquemático: proporciones y espesores no son cifras.

Resuelta: {cadena: [[x, y, s, salto]] (km), largo_km, hondo (unidades de la escena: lo que baja el corte bajo el
suelo), fosa: [s0, s1] (0–1, dónde corta cada falla en la superficie), relleno, ceniza, nivel, nivel_final, baja_desde,
baja_dur, abre_desde, abre_dur, luces, semilla, elementos: [[x, y]] (en el orden de ELEMENTOS)}.
Publica `_lugares` (delante de la cara del corte, a la profundidad de cada capa, con `lev` negativo): horst-oeste,
horst-este, superior, inferior, ceniza, nivel y fosa; `_cosas` (la cara del corte). `elemento` da la capa más cercana
(la aviva `resaltar` con `elemento`)."""
import math

import maqueta_escena as ME

PASO_KM = 0.1
ELEMENTOS = ["superior", "inferior", "ceniza", "horst-oeste", "horst-este", "nivel", "fosa"]
NOMBRES = {"superior": "Acuífero superior", "inferior": "Acuífero inferior", "ceniza": "Capa de ceniza",
           "horst-oeste": "Bloque levantado (oeste)", "horst-este": "Bloque levantado (este)",
           "nivel": "Nivel del agua", "fosa": "Fosa"}
CUBIERTA_HORST = 0.05     # el relleno delgado sobre un horst (fracción del hondo), el mismo de fosavalle.js


def _capas(p):
    F = float(p.get("relleno", 0.42))
    C = float(p.get("ceniza", 0.1))
    return F, C


def resolver(p, X, que):
    M3, S = X.m3, X.S
    if getattr(S, "escala", "pais") != "pais":
        raise M3.Falla("M3D2", "%s: «fosavalle» es de escala pais (km sobre el relieve del set)" % que)
    pts = p.get("puntos") or []
    if len(pts) < 2:
        raise M3.Falla("M3D2", "%s: el corte necesita `puntos` con al menos dos [lon, lat] (de un borde del valle al otro)" % que)
    ln = [S.xy(q[0], q[1]) for q in pts]
    if not all(S.dentro(x, y) for x, y in ln):
        raise M3.Falla("M3D2", "%s: hay puntos del corte fuera de la caja del set %s" % (que, S.id))
    if len(ln) >= 3:
        ln = M3.suavizar(ln, PASO_KM)
    cad, s = [], 0.0
    for i, (x, y) in enumerate(ln):
        if i:
            s += math.hypot(x - ln[i - 1][0], y - ln[i - 1][1])
        cad.append([round(x, 3), round(y, 3), round(s, 3), 0])
    cad[-1][3] = 1
    if s < 2:
        raise M3.Falla("M3D2", "%s: el corte mide %.2f km: muy corto para verse a escala de país (≥ 2 km)" % (que, s))
    f0, f1 = float(p.get("fosa_desde", 0.22)), float(p.get("fosa_hasta", 0.8))
    if f1 - f0 < 0.2:
        raise M3.Falla("M3D2", "%s: `fosa_desde` (%.2f) y `fosa_hasta` (%.2f) dejan una fosa de menos del 20 %% del corte" % (que, f0, f1))
    exag = float(getattr(S, "exag", 5.0) or 5.0)
    esq = bool(p.get("esquematica", True))
    hondo = float(p.get("profundo_m", 500)) / 1000.0 * exag * (2.0 if esq else 1.0)
    F, C = _capas(p)
    if F + C > 0.85:
        raise M3.Falla("M3D2", "%s: `relleno` + `ceniza` = %.2f: no deja roca debajo (≤ 0.85)" % (que, F + C))
    nivel = float(p.get("nivel", 0.6))
    nivel_f = p.get("nivel_final")
    cad3 = [q[:3] for q in cad]

    def en(r):
        q = M3.punto_en_s(cad3, s * r)
        return q[0], q[1]

    # la normal hacia el sur del corte (del lado de quien mira de frente): los lugares quedan delante de la cara
    ax, ay = en(0.0)
    bx, by = en(1.0)
    L = math.hypot(bx - ax, by - ay) or 1.0
    ux, uy = (bx - ax) / L, (by - ay) / L
    nx, ny = uy, -ux
    if ny > 0:
        nx, ny = -nx, -ny
    frente = 0.05
    rw = F * (1 - 0.8 * nivel)                         # profundidad (fracción del hondo) del nivel del agua
    sitios = {"horst-oeste": (f0 * 0.45, CUBIERTA_HORST + 0.35, 0.6),
              "horst-este": (f1 + (1 - f1) * 0.55, CUBIERTA_HORST + 0.35, 0.6),
              "superior": (f0 + (f1 - f0) * 0.42, (rw + F) / 2, 0.8),
              "nivel": (f0 + (f1 - f0) * 0.3, rw, 0.6),
              "ceniza": (f0 + (f1 - f0) * 0.62, F + C / 2, 0.6),
              "inferior": (f0 + (f1 - f0) * 0.5, F + C + (1 - F - C) * 0.45, 0.8),
              "fosa": (f0 + (f1 - f0) * 0.55, F * 0.2, 0.7)}
    lug, elementos = {}, []
    for k in ELEMENTOS:
        r, d, peso = sitios[k]
        x, y = en(r)
        x, y = x + nx * frente, y + ny * frente
        lug[k] = {"x": round(x, 3), "y": round(y, 3), "nombre": NOMBRES[k], "peso": peso, "lev": round(-d * hondo, 3)}
        elementos.append([round(x, 3), round(y, 3)])
    cx, cy = en(0.5)
    cosas = [ME.cosas_pieza("corte del valle", cx, cy, s * 1000, 300, hondo / exag * 1000, ux, uy)]
    return {"cadena": cad, "largo_km": round(s, 3), "hondo": round(hondo, 4), "fosa": [f0, f1], "relleno": F, "ceniza": C,
            "nivel": nivel, "nivel_final": float(nivel_f) if nivel_f is not None else nivel,
            "baja_desde": p.get("baja_desde"), "baja_dur": float(p.get("baja_dur", 3)),
            "abre_desde": p.get("abre_desde"), "abre_dur": float(p.get("abre_dur", 2.5)),
            "luces": bool(p.get("luces", True)), "esquematica": esq, "semilla": int(p.get("semilla", 1)),
            "elementos": elementos, "_lugares": lug, "_cosas": cosas}


def elemento(pz, x, y):
    """La capa en (x, y) (el lugar de la pieza más cercano): su índice en ELEMENTOS."""
    es = pz["elementos"]
    return min(range(len(es)), key=lambda i: (es[i][0] - x) ** 2 + (es[i][1] - y) ** 2)


def tramos(pz):
    return [[(q[0], q[1], bool(q[3])) for q in pz["cadena"]]]


def centro(pz, G):
    return G["m3"].punto_en_s([q[:3] for q in pz["cadena"]], pz["largo_km"] / 2)
