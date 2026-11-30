"""Evento «caidabus»: sobre una barrancopuente con calzada, un bus de pasajeros baja por la calzada, se va de lado, roza a
0–3 vehículos del lado de la ciudad, atraviesa la baranda metálica del lado del barranco y cae rodando por la ladera de
relleno hasta el río, donde queda boca abajo (o de lado) y medio sumergido. El puente queda aparte, río arriba: el bus
cae junto a él, nunca desde él. Sin metros ni alturas en pantalla.

- La trayectoria va en el marco de la pieza (u a lo largo del puente, v río abajo; metros de la pieza × tamano): por la
  calzada de v = 14 a v = 52 (claves KR) y la caída de la orilla (u = UE + 0.35) al cauce (u = UR) entre v = 52 y v = 59.
  La MISMA cuenta en caidabus.js (KR, T_CRUZA, T_RIO, T_FIN).
- El tiempo del movimiento es T = (t − e.t) · vel (segundos nominales): cruza la baranda en T = 4, llega al río en
  T = 7.6 y se asienta en T = 8.6. `dur` debería cubrir 9 / vel.

Resuelto: {pieza, golpea, baranda, queda, sumergido, polvo, faro, vel, semilla, x, y, rumbo, k (unidades por metro de la
pieza), ph, corte, cruce [x, y], final [x, y]}.

PUBLICA (para la cámara, las marcas y las anotaciones; en unidades de la escena): «<pieza>.bus» (con `tramos`: hasta que
llega al río, el punto donde cruza la baranda; desde e.t + T_RIO / vel, donde queda en el río), «<pieza>.bus-final» (fijo:
donde queda boca abajo en el agua) y «<pieza>.bus-baranda» (fijo: donde rompe la baranda). Un evento no tiene la vía formal
de las piezas (con_eventos): escribe en X.publicados con la misma forma que publicar_lugares."""
import math

from maqueta_tipos import barrancopuente as BP

KR = [(0.0, 14.0, 0.72, 0.0), (1.2, 24.0, 0.70, 0.0), (2.0, 32.0, 0.62, 6.0), (2.7, 39.0, 0.46, 18.0),
      (3.4, 46.0, 0.24, 30.0), (4.0, 52.0, 0.04, 36.0)]
T_CRUZA, T_RIO, T_FIN = 4.0, 7.6, 8.6
V_RIO = 59.0


def _cr(p0, p1, p2, p3, s):
    s2, s3 = s * s, s * s * s
    return 0.5 * (2 * p1 + (-p0 + p2) * s + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s2 + (-p0 + 3 * p1 - 3 * p2 + p3) * s3)


def calle(T):
    """(v, f, giro°) del bus en la calzada en el segundo nominal T ∈ [0, T_CRUZA] (Catmull-Rom por las claves)."""
    T = min(T_CRUZA, max(0.0, T))
    i = 0
    while i < len(KR) - 2 and T > KR[i + 1][0]:
        i += 1
    a, b = KR[max(0, i - 1)], KR[i]
    c, d = KR[i + 1], KR[min(len(KR) - 1, i + 2)]
    s = (T - b[0]) / max(1e-6, c[0] - b[0])
    return tuple(_cr(a[j], b[j], c[j], d[j], s) for j in (1, 2, 3))


def uv(G, T):
    """Dónde va el bus (u, v) en el marco de la pieza en el segundo nominal T."""
    if T <= T_CRUZA:
        v, f, _ = calle(T)
        return G.UE(v) + f * BP.UCW, v
    s = min(1.0, (T - T_CRUZA) / (T_RIO - T_CRUZA))
    p = s ** 1.5
    u0, u1 = G.UE(KR[-1][1]) + KR[-1][2] * BP.UCW, G.UR(V_RIO)
    v = KR[-1][1] + (V_RIO - KR[-1][1]) * (1 - (1 - s) ** 2)
    return u0 + (u1 - u0) * p, v


def _geo(e):
    return BP.Geo(e["ph"], True, e["corte"])


def _mundo(e, u, v):
    a = math.radians(e["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    return [e["x"] + (u * ux - v * uy) * e["k"], e["y"] + (u * uy + v * ux) * e["k"]]


def resolver(e, X, que):
    pid = e.get("pieza")
    if pid not in X.por_id:
        raise X.m3.Falla("M3D2", "%s: `pieza` «%s» no es una pieza de esta maqueta" % (que, pid))
    pz = X.por_id[pid]
    if pz.get("tipo") != "barrancopuente":
        raise X.m3.Falla("M3D2", "%s: `pieza` «%s» no es una barrancopuente" % (que, pid))
    if not pz.get("calzada", True):
        raise X.m3.Falla("M3D2", "%s: la barrancopuente «%s» va con `calzada: false`; el bus baja por la calzada" % (que, pid))
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    vel = float(e.get("vel", 1.0))
    r = {"pieza": pid, "camino": str(e.get("camino", "calzada")), "golpea": int(e.get("golpea", 2)),
         "baranda": bool(e.get("baranda", True)) and bool(pz.get("baranda", True)),
         "queda": str(e.get("queda", "boca_abajo")), "sumergido": float(e.get("sumergido", 0.5)),
         "polvo": bool(e.get("polvo", True)), "faro": bool(e.get("faro", False)), "vel": vel, "semilla": int(e.get("semilla", 1)),
         "x": pz["x"], "y": pz["y"], "rumbo": float(pz["rumbo"]), "k": float(pz["tamano"]) / um,
         "ph": BP.fase(int(pz["semilla"])), "corte": (pz.get("encuadre") or "corte") == "corte"}
    G = _geo(r)
    r["cruce"] = [round(c, 3) for c in _mundo(r, *uv(G, T_CRUZA))]
    r["final"] = [round(c, 3) for c in _mundo(r, *uv(G, T_RIO))]
    _publicar(r, e, X)
    if float(e.get("dur", 0)) * vel < T_FIN - 0.6 and X.avisos is not None:
        X.avisos.append("%s: dura %.1f s y el bus necesita %.1f s (9 / vel) para llegar al río y asentarse"
                        % (que, float(e.get("dur", 0)), T_FIN / vel))
    return r


def _publicar(r, e, X):
    """Los lugares del bus: «<pieza>.bus» (cambia con t: la baranda y luego el río), «<pieza>.bus-final» y «<pieza>.bus-baranda»."""
    pub = getattr(X, "publicados", None)
    if pub is None:
        return
    t0 = float(e.get("t", 0) or 0)
    (cx, cy), (fx, fy) = r["cruce"], r["final"]
    if not (X.S.dentro(cx, cy) and X.S.dentro(fx, fy)):
        return
    pid = r["pieza"]
    lugs = {
        "bus": {"x": cx, "y": cy, "nombre": "Bus", "peso": 0.7,
                "tramos": [{"desde_t": round(t0, 3), "x": cx, "y": cy},
                           {"desde_t": round(t0 + T_RIO / max(1e-6, r["vel"]), 3), "x": fx, "y": fy}]},
        "bus-final": {"x": fx, "y": fy, "nombre": "Bus en el río", "peso": 0.7},
        "bus-baranda": {"x": cx, "y": cy, "nombre": "Baranda rota", "peso": 0.5},
    }
    for i, l in lugs.items():
        pub["%s.%s" % (pid, i)] = l
        pub.setdefault(i, l)


def puntos(e, u, G=None):
    T = u * float(e.get("dur", 9.0)) * float(e.get("vel", 1.0))
    return [tuple(_mundo(e, *uv(_geo(e), T)))]


def origen(e, G=None):
    return tuple(e["cruce"])
