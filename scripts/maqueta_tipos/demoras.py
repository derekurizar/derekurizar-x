"""Pieza «demoras»: las demoras de un mecanismo como estaciones en fila sobre un camino (por defecto casa, encrucijada,
tramo de camino de montaña y puerta de hospital) y, delante de cada una, un montón de figuritas sin rostro con su conteo
exacto (una figura por caso). Centrada en `lugar` y orientada por `rumbo` (u: a lo largo de la fila, de la estación 1 a la
N; v: a su izquierda, hacia el fondo de las estaciones; los montones crecen hacia −v, hacia la cámara). Todo en METROS
locales × `tamano`.

- Su RELIEVE (`_alturas`): el piso de la pieza, un plano a BASE m sobre el rectángulo que ocupa.
- `_recorte` (con `suelo: true`): esa huella; las calles y los suelos de la receta no se dibujan dentro.
- Sus LUGARES (`_lugares`; siempre también «<id>.<lugar>»): «estacion-1…N» (el centro de cada estación) y «monton-1…N»
  (el centro del montón lleno de cada una).
- `elemento` (para «resaltar» con `elemento`): la estación cuyo lugar (estación o montón) está más cerca: su montón se
  pinta en el acento.
La misma traza vive en video/maqueta/piezas/demoras.js (COLS_MAX, PASO, V_EST, V_MON, VA, EXT, KS).
Resuelta: {x, y, rumbo, tamano, conteos, estaciones, llenan, llenado_s, separacion_m, destaca, tamano_figura, arboles,
semilla, usa}. `tamano_figura` agranda las figuras y su paso (`_paso`); las columnas caben en la separación (`_cols`) y, con
estaciones juntas, las estaciones se dibujan a escala `_ks` desde la orilla del camino."""
import math

from maqueta_tipos import _relieve as RL

TIPOS = ("casa", "cruce", "camino", "hospital")
COLS_MAX, PASO = 10, 0.85      # columnas de cada montón (a lo más) y metros entre figura y figura
V_EST, V_MON = 9.0, -2.4       # el centro de las estaciones (v, local) y el borde del montón junto al camino
VA = 2.3                       # la orilla del camino desde donde se escalan las estaciones (KS)
EXT = {"casa": (5, 5), "cruce": (4, 4), "camino": (10.5, 10.5), "hospital": (7.8, 12.4)}
BASE = 0.1
MAX_TOTAL = 1200


def _entero(v):
    if isinstance(v, bool):
        raise ValueError(v)
    f = float(str(v).strip().replace(",", ""))
    if f != int(f):
        raise ValueError(v)
    return int(f)


def _numero(v):
    if isinstance(v, bool):
        raise ValueError(v)
    return float(str(v).strip())


def _paso(tf):
    """Metros entre figura y figura con `tamano_figura` tf: crece menos que la figura (hombro con hombro)."""
    return PASO * (1 + 0.35 * (tf - 1))


def _separacion(sep, tf):
    """La separación entre estaciones: la pedida, y al menos lo que ocupan 3 columnas."""
    return max(sep, 3 * _paso(tf) + 1.2)


def _cols(sep, tf):
    """Las columnas de cada montón: las que caben en la separación (3–10)."""
    return max(3, min(COLS_MAX, math.floor((_separacion(sep, tf) - 1.2) / _paso(tf))))


def _ks(sep, tf):
    """La escala de las estaciones: 1 desde 20 m de separación, hasta 0.6 con estaciones juntas."""
    return max(0.6, min(1.0, _separacion(sep, tf) / 20))


def _filas(n, cols=COLS_MAX):
    return max(1, math.ceil(n / cols))


def _medidas(conteos, sep, tf=1.0, est=None):
    n = len(conteos)
    sep2, cols, ks = _separacion(sep, tf), _cols(sep, tf), _ks(sep, tf)
    est = est or [TIPOS[i] if i < len(TIPOS) else "camino" for i in range(n)]
    us = [(i - (n - 1) / 2) * sep2 for i in range(n)]
    fondo = max(_filas(c, cols) for c in conteos) * _paso(tf)
    e0 = max(sep2 / 2, EXT[est[0]][0] * ks)
    e1 = max(sep2 / 2, EXT[est[-1]][1] * ks)
    return us, fondo, us[0] - e0 - 1.5, us[-1] + e1 + 1.5, V_MON - fondo - 2.5, VA + (22 - VA) * ks


def resolver(p, X, que):
    Falla = X.m3.Falla
    l = X.lugar(p["lugar"], que + " → lugar")
    con = p.get("conteos")
    try:
        con = [_entero(c) for c in con] if isinstance(con, list) else None
    except ValueError:
        con = None
    if not con or not 1 <= len(con) <= 6 or not all(0 <= c for c in con):
        raise Falla("M3D2", f"{que}: «conteos» es una lista de 1 a 6 enteros ≥ 0 como textos («105»), uno por estación")
    if sum(con) > MAX_TOTAL:
        raise Falla("M3D2", f"{que}: «conteos» suma {sum(con)} figuras; el tope es {MAX_TOTAL}")
    est = p.get("estaciones") or list(TIPOS)
    if not isinstance(est, list) or any(e not in TIPOS for e in est):
        raise Falla("M3D2", f"{que}: «estaciones» es una lista de {', '.join(TIPOS)}")
    est = [est[i] if i < len(est) else "camino" for i in range(len(con))]
    lle = p.get("llenan")
    if lle is not None:
        try:
            lle = [_numero(v) for v in lle] if isinstance(lle, list) else None
        except ValueError:
            lle = None
        if lle is None or len(lle) > len(con) or not all(v >= 0 for v in lle):
            raise Falla("M3D2", f"{que}: «llenan» es una lista de segundos como textos («2.5»), uno por montón, a lo más {len(con)}")
    ds = int(p.get("destaca", 0) or 0)
    if not 0 <= ds <= len(con):
        raise Falla("M3D2", f"{que}: «destaca» va de 0 (ninguno) a {len(con)}")
    sep = float(p.get("separacion_m") or 26.0)
    try:
        tf = _numero(p.get("tamano_figura", 1) or 1)
        arb = _numero(p.get("arboles", 1) if p.get("arboles") is not None else 1)
    except ValueError:
        tf, arb = -1, -1
    if not 1 <= tf <= 4:
        raise Falla("M3D2", f"{que}: «tamano_figura» va de 1 a 4")
    if not 0 <= arb <= 1:
        raise Falla("M3D2", f"{que}: «arboles» va de 0 a 1")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p.get("rumbo", 0) or 0),
         "tamano": float(p.get("tamano", 1) or 1), "conteos": con, "estaciones": est, "llenan": lle,
         "llenado_s": float(p.get("llenado_s", 2) or 2), "separacion_m": sep, "destaca": ds,
         "tamano_figura": tf, "arboles": arb,
         "semilla": int(p.get("semilla", 1)), "usa": ["persona"]}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    us, fondo, u0, u1, v0, v1 = _medidas(con, sep, tf, est)
    cols, ks = _cols(sep, tf), _ks(sep, tf)
    v_est = VA + (V_EST - VA) * ks
    # la huella escalonada: hacia la cámara, el piso llega solo hasta el montón de cada estación (lo mismo en demoras.js)
    vmin = [V_MON - _filas(c, cols) * _paso(tf) - 2.5 for c in con]
    bu = [u0] + [(us[i] + us[i + 1]) / 2 for i in range(len(us) - 1)] + [u1]
    tr = []
    for i, vm in enumerate(vmin):
        tr += [(bu[i], vm), (bu[i + 1], vm)]
    hu = [mundo(u, v) for u, v in tr + [(u1, v1), (u0, v1)]]
    r["_alturas"] = [RL.plano(hu, BASE * k)]
    r["_recorte"] = [{"poligono": [round(c, 2) for q in hu for c in q], "suelo": True}]
    r["_lugares"] = {}
    nombres = {"casa": "la casa", "cruce": "la encrucijada", "camino": "el camino", "hospital": "el servicio de salud"}
    elementos = []
    for i, (u, c) in enumerate(zip(us, con)):
        x, y = mundo(u, v_est)
        r["_lugares"][f"estacion-{i + 1}"] = {"nombre": f"Estación {i + 1} · {nombres[est[i]]}", "x": round(x, 2), "y": round(y, 2), "peso": 0.7}
        elementos.append([round(x, 2), round(y, 2), i])
        x, y = mundo(u, V_MON - _filas(c, cols) * _paso(tf) / 2)
        r["_lugares"][f"monton-{i + 1}"] = {"nombre": f"Montón {i + 1}", "x": round(x, 2), "y": round(y, 2), "peso": 0.6, "lev": round(1.0 * k * tf, 3)}
        elementos.append([round(x, 2), round(y, 2), i])
    r["elementos"] = elementos
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def elemento(pz, x, y):
    """La estación (0…N−1) cuyo lugar (estación o montón) queda más cerca de (x, y)."""
    mejor, d0 = 0, 1e18
    for ex, ey, i in pz.get("elementos", []):
        d = math.hypot(ex - x, ey - y)
        if d < d0:
            mejor, d0 = i, d
    return mejor


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (a lo largo de la fila)."""
    k = pz.get("tamano", 1)
    us, fondo, u0, u1, v0, v1 = _medidas([_entero(c) for c in pz.get("conteos") or [1]], pz.get("separacion_m") or 26.0,
                                         pz.get("tamano_figura") or 1.0, pz.get("estaciones"))
    return (u1 - u0) / 2 * k, (v1 - v0) / 2 * k, math.radians(pz.get("rumbo", 0))
