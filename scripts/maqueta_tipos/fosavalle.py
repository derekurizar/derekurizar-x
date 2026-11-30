"""Pieza «fosavalle»: un valle cortado en vertical a lo largo de una línea (puntos [lon, lat], de un borde al otro): el
frente se abre de la superficie hacia abajo y deja ver la FOSA (graben) entre dos bloques levantados (horst), el
RELLENO de pómez con su franja saturada (el acuífero superior, bajo el NIVEL del agua), la capa de CENIZA que encierra
y la ROCA volcánica fracturada (el acuífero inferior). Esquemático: proporciones y espesores no son cifras.

Resuelta: {cadena: [[x, y, s, salto]] (km), largo_km, hondo (unidades de la escena: lo que baja el corte bajo el
suelo), fosa: [s0, s1] (0–1, dónde corta cada falla en la superficie), relleno, ceniza, nivel, nivel_final, baja_desde,
baja_dur, abre_desde, abre_dur, luces, semilla, elementos: [[x, y]] (en el orden de ELEMENTOS)}.
Publica `_lugares` (delante de la cara del corte, a la profundidad de cada capa, con `lev` negativo): horst-oeste,
horst-este, superior, inferior, ceniza, nivel y fosa; `_cosas` (la cara del corte). `elemento` da la capa más cercana
(la aviva `resaltar` con `elemento`).

EL FRENTE (m472; `frente`): «hundido» (por defecto) baja de verdad el terreno de DELANTE de la cara, en cuña, para que el
corte se vea con su profundidad real y nada lo atraviese: la pieza publica un corte animado (`_alturas`:
RL.hundir(malla, fase="abrir"); solo visual, nada medido cambia) que el mundo pais abre con la fase «abrir» de la pieza.
La cuña baja en la línea todo el hondo y sube hasta el suelo `frente_km` más adelante; sin `frente_km` sale de la
elevación más baja de la cámara mientras el corte está abierto (hondo / tan(elevación)). «ventana» es el dibujo de antes:
la cara se ve a través del terreno, sin tocarlo (y es lo que queda en un estilo que no dibuja el corte: voxel)."""
import math

import maqueta_escena as ME
from maqueta_tipos import _relieve as RL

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
    modo = "ventana" if p.get("frente") == "ventana" else "hundido"
    extra = {"frente": modo}
    if modo == "hundido":
        extra.update(_cuna(p, X, que, cad3, s, hondo, (ux, uy), (nx, ny)))
    return dict(_base(cad, s, hondo, f0, f1, F, C, nivel, nivel_f, p, esq, elementos, lug, cosas), **extra)


def _base(cad, s, hondo, f0, f1, F, C, nivel, nivel_f, p, esq, elementos, lug, cosas):
    return {"cadena": cad, "largo_km": round(s, 3), "hondo": round(hondo, 4), "fosa": [f0, f1], "relleno": F, "ceniza": C,
            "nivel": nivel, "nivel_final": float(nivel_f) if nivel_f is not None else nivel,
            "baja_desde": p.get("baja_desde"), "baja_dur": float(p.get("baja_dur", 3)),
            "abre_desde": p.get("abre_desde"), "abre_dur": float(p.get("abre_dur", 2.5)),
            "luces": bool(p.get("luces", True)), "esquematica": esq, "semilla": int(p.get("semilla", 1)),
            "elementos": elementos, "_lugares": lug, "_cosas": cosas}


def _cuna(p, X, que, cad3, largo, hondo, u, n):
    """El corte animado del frente «hundido»: la cuña de terreno que baja delante de la cara (ver el encabezado).
    → {frente_km, _alturas}. (ux, uy): a lo largo de la línea; (nx, ny): hacia quien mira (el sur)."""
    M3, S = X.m3, X.S
    suelo = getattr(S, "suelo_base", None) or S.suelo
    ux, uy = u
    nx, ny = n
    N = max(8, min(80, int(math.ceil(largo / 0.25))))
    pts = [M3.punto_en_s(cad3, largo * i / N) for i in range(N + 1)]
    tops = [suelo(q[0], q[1]) for q in pts]
    zmin = min(tops)
    hond = [(t - zmin + hondo) * 1.03 for t in tops]          # lo que baja en cada punto de la línea: hasta el fondo plano
    fk = p.get("frente_km")
    if fk is None:
        # la elevación más baja de la cámara mientras el corte está abierto (la clave anterior a `abre_desde` cuenta)
        t0 = float(p.get("abre_desde") or 0)
        claves = sorted(getattr(X, "camara", None) or [], key=lambda k: float(k.get("t", 0) or 0))
        els = [89.0 if k.get("cenital") is True else float(k.get("elevacion", 30) or 30)
               for i, k in enumerate(claves) if float(k.get("t", 0) or 0) >= t0 or i + 1 == len(claves) or float(claves[i + 1].get("t", 0) or 0) > t0]
        el = max(8.0, min(els)) if els else 20.0
        fk = max(hond) / math.tan(math.radians(max(6.0, el - 2.0)))
        if fk > 30:
            X.avisos.append("%s: con la cámara a %.0f° el frente hundido abre una cuña de %.0f km delante del corte: sube la elevación "
                            "(≥ 18°), baja `profundo_m` o usa frente: \"ventana\"" % (que, el, fk))
    fk = max(0.5, min(60.0, float(fk)))
    us = [(q[0] - pts[0][0]) * ux + (q[1] - pts[0][1]) * uy for q in pts]

    def f(x, y):
        a = (x - pts[0][0]) * ux + (y - pts[0][1]) * uy
        k = 0
        while k < N - 1 and us[k + 1] < a:
            k += 1
        w = min(1.0, max(0.0, (a - us[k]) / ((us[k + 1] - us[k]) or 1e-9)))
        qx, qy = pts[k][0] + (pts[k + 1][0] - pts[k][0]) * w, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * w
        d = (x - qx) * nx + (y - qy) * ny                      # delante de la cara (> 0) o detrás
        h = hond[k] + (hond[k + 1] - hond[k]) * w
        return -h * (1.0 - min(1.0, max(0.0, d / fk)))

    pol = [c for q in pts for c in (q[0], q[1])] + [c for q in reversed(pts) for c in (q[0] + nx * fk, q[1] + ny * fk)]
    xs, ys = pol[0::2], pol[1::2]
    caja = [min(xs) - 0.05, min(ys) - 0.05, max(xs) + 0.05, max(ys) + 0.05]
    gx = max(8, min(110, int(math.ceil((caja[2] - caja[0]) / 0.25)) + 1))
    gy = max(8, min(110, int(math.ceil((caja[3] - caja[1]) / 0.25)) + 1))
    return {"frente_km": round(fk, 3), "_alturas": [RL.hundir(RL.malla(caja, gx, gy, f, pol), fase="abrir")]}


def con_eventos(lista, eventos, X):
    """Con todas las piezas ya resueltas: avisa de lo que otras piezas posaron en la cuña del frente hundido (no baja)."""
    for pz in lista:
        for c in pz.get("_alturas") or ():
            dentro = RL.en_huella(c, X.por_id.values(), salvo=pz.get("id"))
            if dentro:
                X.avisos.append("pieza «%s»: el frente hundido baja el terreno delante del corte, pero lo de otras piezas que cae en esa cuña NO baja "
                                "(%s): queda a su altura de antes, sobre el hueco. Quítalo de ahí (`nombres`, `lugares`), acorta la cuña "
                                "(`frente_km`, más elevación de cámara) o usa frente: \"ventana\""
                                % (pz.get("id"), ", ".join("«%s» (%s): %d puntos" % d for d in dentro)))
    return {}


def elemento(pz, x, y):
    """La capa en (x, y) (el lugar de la pieza más cercano): su índice en ELEMENTOS."""
    es = pz["elementos"]
    return min(range(len(es)), key=lambda i: (es[i][0] - x) ** 2 + (es[i][1] - y) ** 2)


def tramos(pz):
    return [[(q[0], q[1], bool(q[3])) for q in pz["cadena"]]]


def centro(pz, G):
    return G["m3"].punto_en_s([q[:3] for q in pz["cadena"]], pz["largo_km"] / 2)
