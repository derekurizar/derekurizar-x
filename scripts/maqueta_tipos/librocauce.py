"""Pieza «librocauce»: un libro moderno abierto sobre una mesa larga, del que sale un cauce seco que se desenrolla por el
tablero con una fila de mojones en su orilla. Escala de MAQUETA, genérica: ni el libro, ni el río, ni la sala son de nadie.

El centro del libro queda en `lugar` y el cauce corre hacia `rumbo`; quien lee está al otro lado. Medidas locales en METROS
× `tamano` (x: por la mesa, del libro al extremo; z: a la derecha de quien lee), las mismas de piezas/librocauce.js.

- MANDA al motor el trazo (`eje`: [x, z] cada `eje_paso` metros de recorrido) y el sitio de cada mojón (`hitos`: su recorrido
  s): la cuenta vive solo aquí.
- Su RELIEVE (`_alturas`): el tablero, un plano a TH. PUBLICA `_lugares` (`lev` sobre el tablero): libro, articulo,
  cauce-inicio, cauce-medio, cauce-fin, mojon-1 y mojon-ultimo (sobre su cima).
- `_recorte` (con `suelo: true`): la huella de la sala."""
import math

from maqueta_tipos import _relieve as RL

TH = 3.4
MESA = (-5.6, 30.6, -7.0, 7.0)
SALA = (-24.0, 44.0, -16.0, 24.0)
X0, X1 = 0.2, 28.0        # dónde nace (en la página) y dónde termina el cauce
MW = 2.05                 # a cuánto del eje va la fila de mojones
ALTO_ORILLA, ALTO_MOJON = 0.48, 1.08
NE = 240


def _s3(v):
    v = max(0.0, min(1.0, v))
    return v * v * (3 - 2 * v)


def _z(x):
    return 1.6 * (1 - _s3((x - 2.5) / 7.0)) + 1.8 * math.sin(2 * math.pi * (x - 3.0) / 18.0) * _s3((x - 3.0) / 6.0)


def _eje():
    """El trazo remuestreado a paso constante → (puntos, paso)."""
    n = 4000
    P = [(X0 + (X1 - X0) * i / n, _z(X0 + (X1 - X0) * i / n)) for i in range(n + 1)]
    S = [0.0]
    for a, b in zip(P, P[1:]):
        S.append(S[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    paso, out, j = S[-1] / NE, [], 0
    for i in range(NE + 1):
        while j < n - 1 and S[j + 1] < i * paso:
            j += 1
        u = max(0.0, min(1.0, (i * paso - S[j]) / max(1e-9, S[j + 1] - S[j])))
        out.append((P[j][0] + (P[j + 1][0] - P[j][0]) * u, P[j][1] + (P[j + 1][1] - P[j][1]) * u))
    return out, paso


def _en(E, paso, s, w=0.0):
    f = max(0.0, min(NE - 1e-6, s / paso))
    i = int(f)
    a, b = E[i], E[i + 1]
    p, q = E[max(0, i - 1)], E[min(NE, i + 2)]
    dx, dz = q[0] - p[0], q[1] - p[1]
    d = math.hypot(dx, dz) or 1.0
    return a[0] + (b[0] - a[0]) * (f - i) - dz / d * w, a[1] + (b[1] - a[1]) * (f - i) + dx / d * w


def _hitos(E, paso, n):
    """El recorrido s de cada mojón: repartidos parejo a lo largo de SU línea (la orilla), no del eje."""
    L = paso * NE
    m, s0, s1 = 1200, 4.7, L - 0.7
    Q = [_en(E, paso, s0 + (s1 - s0) * i / m, MW) for i in range(m + 1)]
    D = [0.0]
    for a, b in zip(Q, Q[1:]):
        D.append(D[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    out, j = [], 0
    for i in range(n):
        d = D[-1] * i / (n - 1)
        while j < m - 1 and D[j + 1] < d:
            j += 1
        u = max(0.0, min(1.0, (d - D[j]) / max(1e-9, D[j + 1] - D[j])))
        out.append(s0 + (s1 - s0) * (j + u) / m)
    return out, D[-1] / (n - 1)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "mojones": int(p["mojones"]), "semilla": int(p["semilla"])}
    for f in ("sala", "lamparas", "utiles"):
        r[f] = bool(p.get(f, True))
    for f in ("abrir", "articulo", "cauce", "levantados"):
        r[f] = float(p.get(f, 0) or 0)
    E, paso = _eje()
    H, sep = _hitos(E, paso, r["mojones"])
    esc = round(min(1.0, sep / 0.85), 3)
    r["eje"] = [[round(a, 4), round(b, 4)] for a, b in E]
    r["eje_paso"] = round(paso, 6)
    r["hitos"] = [round(s, 3) for s in H]
    r["hito_esc"] = esc
    k = r["tamano"] / float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    a = math.radians(r["rumbo"])
    c, s = math.cos(a), math.sin(a)

    def w(x, z):
        return round(r["x"] + (c * x + s * z) * k, 2), round(r["y"] + (s * x - c * z) * k, 2)

    def rect(x0, x1, z0, z1):
        return [w(x, z) for x, z in ((x0, z0), (x1, z0), (x1, z1), (x0, z1))]

    r["_alturas"] = [RL.plano(rect(*MESA), TH * k)]
    r["_recorte"] = [{"poligono": [v for q in rect(*(SALA if r["sala"] else MESA)) for v in q], "suelo": True}]
    L = paso * NE
    cima = ALTO_ORILLA + ALTO_MOJON * esc + 0.1
    lug = {"libro": ("Libro", (0.0, 0.0), 1.0, 0.9), "articulo": ("Artículo", (-0.76, 1.75), 0.9, 0.75),
           "cauce-inicio": ("Inicio del cauce", _en(E, paso, 3.2), 0.8, 0.7),
           "cauce-medio": ("Cauce", _en(E, paso, L / 2), 1.0, 0.4), "cauce-fin": ("Fin del cauce", _en(E, paso, L - 1.0), 0.8, 0.4),
           "mojon-1": ("Primer mojón", _en(E, paso, H[0], MW), 0.9, cima),
           "mojon-ultimo": ("Último mojón", _en(E, paso, H[-1], MW), 0.9, cima)}
    r["_lugares"] = {}
    for i, (nombre, q, peso, lev) in lug.items():
        x, y = w(*q)
        r["_lugares"][i] = {"nombre": nombre, "x": x, "y": y, "peso": peso, "lev": round(lev * k, 2)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]
