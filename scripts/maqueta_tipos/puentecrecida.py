"""Pieza «puentecrecida»: de cerca, un río ancho y pedregoso de varios cauces, un puente de carretera de concreto que lo
cruza y un barrio de casas sencillas en la vega de una orilla; el río crece, se lleva casas de la orilla, el tramo central
del puente cae y los vecinos se alejan. Centrada en `lugar` (el medio del puente) y orientada por `rumbo` (u: la carretera,
de la orilla alta —oeste local— a la vega; v: a su izquierda, aguas abajo hacia +v). METROS × `tamano`.

Franjas (u): la tierra alta (u < −W2 − SL, a HB m), su talud, el lecho (|u| ≤ W2: grava, barras y tres cauces), el talud de
la vega y la vega (que sube de HE0 a HE1 tierra adentro), con el barrio en u ≈ W2 + SE + 5 … + 45 y v < −15.
La pieza PUBLICA:
- `_alturas`: el suelo entero (malla: tierra, taludes, lecho y vega) y la carretera con sus terraplenes y el tablero del
  puente (perfil que vale solo para «<id>.carretera»);
- `_lugares` (también «<id>.<lugar>»): puente, hueco, rio, barrio, casa (la primera que se lleva el agua, donde está antes),
  casa_arrastrada (m545: esa casa donde VA mientras el agua se la lleva: un lugar con tramos por tiempo), orilla (el borde
  del agua frente al barrio, a la altura final del agua), alto
  (adonde se alejan los vecinos), freno (donde para el carro);
- `_caminos`: «<id>.carretera» (de la tierra alta a la vega por el puente);
- `_recorte` (con `suelo: true`): la huella.
La misma geometría vive en video/maqueta/piezas/puentecrecida.js (constantes con el mismo nombre)."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

W2, SL, SE, LV, UT, UE = 45.0, 9.0, 6.0, 300.0, 200.0, 200.0
HB, HE0, HE1, HD = 6.0, 3.6, 6.5, 8.4
UB = W2 + SL + 3
SPAN = 2 * UB / 5
UC = SPAN / 2
UW0, UR0 = -(UB + 30), UB + 60
UMIN, UMAX = -(W2 + SL + UT), W2 + SE + UE
CH = [(-0.55, 7, 0.0, 1.3), (0.05, 9, 2.1, 0.4), (0.6, 6, 4.2, 2.7)]
FILA_U = [W2 + SE + 5, W2 + SE + 21, W2 + SE + 37]
ESC_U = W2 + SE + 82


def _sm(x):
    f = max(0.0, min(1.0, x))
    return f * f * (3 - 2 * f)


def h_e(d):
    return HE0 + (HE1 - HE0) * _sm((d - 25) / 70)


def h_bed(u, v):
    d = min(abs(u - (W2 * a + 6 * math.sin(v / 47 + f1) + 3 * math.sin(v / 19 + f2))) / w for a, w, f1, f2 in CH)
    bar = 2.3 + 0.7 * math.sin(u / 9 + v / 23) + 0.5 * math.sin(v / 11 - u / 17)
    return 0.35 + (bar - 0.35) * _sm((d - 0.35) / 1.1)


def h_g(u, v):
    if u < -W2 - SL:
        return HB
    if u < -W2:
        b = h_bed(-W2, v)
        return b + (HB - b) * _sm((-W2 - u) / SL)
    if u <= W2:
        return h_bed(u, v)
    if u < W2 + SE:
        b = h_bed(W2, v)
        return b + (HE0 - b) * _sm((u - W2) / SE)
    return h_e(u - W2 - SE)


def h_road(u):
    if u <= UW0:
        return HB
    if u < -UB:
        return HB + (HD - HB) * _sm((u - UW0) / (-UB - UW0))
    if u <= UB:
        return HD
    if u < UR0:
        return HD + (h_e(UR0 - W2 - SE) - HD) * _sm((u - UB) / (UR0 - UB))
    return h_e(u - W2 - SE)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2)}
    for c in ("rumbo", "tamano", "nivel", "nivel_final", "crece_desde", "crece_s", "arrastra_s", "cae_puente_s", "salen_s",
              "ventanas_s", "gente_tamano", "vecinos_min"):
        if p.get(c) is not None:
            r[c] = float(p[c])
    for c in ("casas", "arrastra_casas", "vecinos", "carros", "semilla"):
        if p.get(c) is not None:
            r[c] = int(p[c])
    r["linternas"] = bool(p.get("linternas", True))
    if p.get("ventanas") is not None:
        r["ventanas"] = bool(p["ventanas"])
    r["usa"] = ["persona", "carro", "camion"]
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    def local(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        return dx * ux + dy * uy, -dx * uy + dy * ux

    esq = [mundo(UMIN, -LV), mundo(UMAX, -LV), mundo(UMAX, LV), mundo(UMIN, LV)]
    pol = [round(c, 2) for q in esq for c in q]
    xs, ys = [q[0] for q in esq], [q[1] for q in esq]

    def f(x, y):
        u, v = local(x, y)
        if u < UMIN or u > UMAX or abs(v) > LV:
            return 0.0
        return h_g(u, v) * k

    campos = [RL.malla([min(xs), min(ys), max(xs), max(ys)], 90, 90, f, pol)]
    ru = [UMIN + (UMAX - UMIN) * i / 60 for i in range(61)]
    campos.append(RL.solo_caminos(RL.perfil([mundo(u, 0) + [h_road(u) * k] for u in ru], 5.0 * k), [p["id"] + ".carretera"]))
    for a0, b0 in ((UW0, -UB), (UB, UR0)):      # los terraplenes (fuera del puente valen para todos)
        uu = [a0 + (b0 - a0) * i / 10 for i in range(11)]
        campos.append(RL.perfil([mundo(u, 0) + [h_road(u) * k] for u in uu], 5.4 * k))
    r["_alturas"] = campos

    vb = -26 - 15 * (max(1, (int(r.get("casas", 14)) - 1) // 3) / 2)
    # la casa que el agua se lleva primero: la de la orilla (fila 0, columna ≥ 1) más cerca de 7 m aguas arriba del centro
    # del barrio (el mismo cálculo que `arr` en puentecrecida.js)
    nc = max(4, min(30, int(r.get("casas", 14))))
    cols = [c for c in range(1, 11) if c * 3 < nc]
    c_arr = min(cols, key=lambda c: (abs(-26 - 15 * c - (vb - 7)), c)) if cols else 1
    # la orilla: el borde del agua frente al barrio (al nivel final del agua, o el talud si queda más alto), no los techos
    nf = r.get("nivel_final", r.get("nivel", 0.85))
    orilla_lev = max(h_g(W2 + 1.5, vb), 0.3 + (HB - 0.6) * nf)
    lug = {"puente": ("Puente", (0.0, 0.0), 0.8, HD), "hueco": ("Hueco", (0.0, 0.0), 0.7, HD),
           "rio": ("Río", (-15.0, -40.0), 0.6, 2.0), "barrio": ("Barrio", (FILA_U[1], vb), 0.7, 0.0),
           "casa": ("Casa", (FILA_U[0], -26.0 - 15 * c_arr), 0.6, 0.0), "orilla": ("Orilla", (W2 + 1.5, vb), 0.5, orilla_lev),
           "alto": ("Lo alto", (ESC_U, vb), 0.5, 0.0), "freno": ("Freno", (-UC - 7, -1.8), 0.5, HD)}
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso, lev) in lug.items():
        x, y = mundo(u, v)
        d = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
        if lev:
            d["lev"] = round(lev * k, 2)
        r["_lugares"][i] = d
    # m545: `casa_arrastrada` = la casa que el agua se lleva, DONDE VA en cada momento (un lugar con tramos por tiempo, m443:
    # vale el del t de quien lo nombra): una clave de cámara o una marca la encuadran al centro mientras deriva. La misma
    # cuenta que puentecrecida.js (las casas que el agua se lleva, con arr = 0). Sin `arrastra_s`, la casa quieta.
    u0, v0 = FILA_U[0], -26.0 - 15 * c_arr
    tramos = [{"desde_t": 0.0, "u": u0, "v": v0}]
    arr_s = r.get("arrastra_s")
    if arr_s is not None and int(r.get("arrastra_casas", 1) or 0) > 0:
        n = 16
        for j in range(1, n + 1):
            a = 6.4 * j / n                         # a = t − arrastra_s + 0.8: de 0 (se ladea) a 6.4 (se hunde)
            f1, g2 = _sm(a / 1.0), _sm((a - 0.6) / 5.8)
            tramos.append({"desde_t": max(0.0, float(arr_s) - 0.8 + a), "u": u0 - 2.4 * f1 - (u0 - (W2 - 10)) * g2,
                           "v": v0 + (max(-15.0, v0 + 26) - v0) * g2})
    tr = []
    for z in tramos:
        x, y = mundo(z["u"], z["v"])
        if not tr or z["desde_t"] > tr[-1]["desde_t"] + 1e-6:
            tr.append({"desde_t": round(z["desde_t"], 3), "x": round(x, 2), "y": round(y, 2)})
        else:
            tr[-1].update(x=round(x, 2), y=round(y, 2))
    r["_lugares"]["casa_arrastrada"] = {"nombre": "Casa que se lleva el agua", "peso": 0.6, "x": tr[0]["x"], "y": tr[0]["y"], "tramos": tr}
    r["_caminos"] = {p["id"] + ".carretera": cadena([mundo(u, 0) for u in ru])}
    r["_recorte"] = [{"poligono": pol, "suelo": True}]
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (a lo largo de u) y medio ancho (m), y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    return (UMAX - UMIN) / 2 * k, LV * k, math.radians(pz.get("rumbo", 0))
