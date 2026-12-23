"""Evento «esporas»: el polvo de la roya (esporas amarillo-naranja) que sale de las matas manchadas de una pieza `cafetal`
y se mueve: con la lluvia (la gota que pega en la hoja suelta una nubecita), con el viento (la ráfaga lo lleva entre las
hileras, unos metros) o con los cortadores (el polvo en su ropa y su costal mancha la mata siguiente). Ilustra un
mecanismo: ninguna cantidad de esporas es un dato.

Resuelto: {pieza, modo, mata: [x, y] (mata-1 de la pieza, donde empieza la roya), fuentes: [[x, y], …] (las matas que
pueden soltar polvo: mata-1, el tronco viejo y las más cercanas de las dos hileras de abajo), cortes: [[A, B], [A, B]] (los
dos cortadores cosechan mata-1 y pasan juntos a la mata que le sigue), sube (el rumbo de la ladera), rs (de una
hilera a la otra, en unidades de la escena), rumbo (hacia dónde sopla: por defecto a lo largo de las hileras), intensidad,
lluvia, matas, semilla}."""
import math

from maqueta_tipos import _mundo as MU
from maqueta_tipos import cafetal as CF

XP = 0.14                                                     # dónde va la hilera de cafetos dentro de su franja (cafetal.js)


def matas(pz, mata1, tronco, m1):
    """Las matas de las dos hileras de abajo del cafetal, [(x, y, fila)], con las ayudas que publica cafetal.py (`ancho`):
    la misma rejilla de cafetal.js sin el temblor de cada mata (≤ 0.3 m) y sin las que se le encimarían a mata-1 y al tronco
    viejo, que van primero. Solo para saber de dónde sale el polvo."""
    pol, rumbo, N = pz["poligono"], float(pz.get("rumbo", 0)), max(1, int(pz.get("hileras", 12)))
    r = math.radians(rumbo)
    ux, uy = math.cos(r), math.sin(r)
    vx, vy = -uy, ux
    S = [x * ux + y * uy for x, y in MU.pares(pol)]
    s0, L = min(S), (max(S) - min(S)) or 1.0
    RS, paso = L / N, 2.6 * m1
    total = sum(max(0.0, b - a) / paso for a, b in (CF.ancho(pol, rumbo, s0 + RS * (k + XP)) for k in range(N)))
    dil = max(1.0, total / 3000)
    sw = lambda x, y: (x * ux + y * uy, x * vx + y * vy)
    sm, wm = sw(*mata1)
    st, wt = sw(*tronco)
    sR = s0 + RS * XP
    out = [(mata1[0], mata1[1], 0), (tronco[0], tronco[1], 0)]
    for fila in (0, 1):
        sk = s0 + RS * (fila + XP)
        a, b = CF.ancho(pol, rumbo, sk)
        m = int(math.floor((b - a - 2 * m1) / (paso * dil)))
        for j in range(m + 1):
            w = a + m1 + (b - a - 2 * m1) * (j / m if m else 0.5)
            s = sk + (sm - sR)
            if fila == 0 and min(math.hypot(s - sm, w - wm), math.hypot(s - st, w - wt)) < 1.7 * m1:
                continue
            out.append((s * ux + w * vx, s * uy + w * vy, fila))
    return out


def resolver(e, X, que):
    pid = e["pieza"]
    pz = X.por_id.get(pid)
    if not pz or pz.get("tipo") != "cafetal":
        raise X.m3.Falla("M3D2", "%s: `pieza` tiene que ser un cafetal (el polvo sale de sus matas manchadas)" % que)
    L = X.lugar(pid + ".mata-1", que)
    T = X.lugar(pid + ".tronco-viejo", que)
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    todas = matas(pz, (L["x"], L["y"]), (T["x"], T["y"]), 1 / um)
    d = lambda q: math.hypot(q[0] - L["x"], q[1] - L["y"]) * (1.0 if q[2] == 0 else 1.25)
    orden = todas[:2] + sorted(todas[2:], key=d)
    fuentes = [[round(q[0], 2), round(q[1], 2)] for q in orden[:int(e.get("matas", 8))]]
    # los cortadores: los dos cosechan mata-1 (uno a cada lado) y pasan juntos a la mata que le sigue en la hilera de abajo,
    # hacia afuera (lejos del tronco viejo; si no hay, hacia él): mata-1 y la siguiente caben en un cuadro 9:16 a ≈ 22 m
    fila0 = [q for q in todas[2:] if q[2] == 0]
    pa, pb = (L["x"], L["y"]), (T["x"], T["y"])
    lado = lambda q: (q[0] - pa[0]) * (pb[0] - pa[0]) + (q[1] - pa[1]) * (pb[1] - pa[1])
    dist = lambda q: math.hypot(q[0] - pa[0], q[1] - pa[1])
    afuera = [q for q in fila0 if lado(q) < 0]
    hacia = [q for q in fila0 if lado(q) > 0] + [(pb[0], pb[1], 0)]
    A = [round(pa[0], 2), round(pa[1], 2)]
    q = min(afuera or hacia, key=dist)
    B = [round(q[0], 2), round(q[1], 2)]
    cortes = [[A, B], [A, B]]
    sube = float(pz.get("rumbo", 0))
    r = math.radians(sube)
    ux, uy = math.cos(r), math.sin(r)
    S = [x * ux + y * uy for x, y in MU.pares(pz["poligono"])]
    rs = ((max(S) - min(S)) or 1.0) / max(1, int(pz.get("hileras", 12)))
    modo = e.get("modo") or "lluvia"
    rumbo = e.get("rumbo")
    if rumbo is None:
        rumbo = (sube + 90.0) % 360.0
    lluvia = e.get("lluvia")
    if lluvia is None:
        lluvia = 0.8 if modo == "lluvia" else 0.0
    if modo == "cortadores" and int(pz.get("personas", 0) or 0) > 0:
        X.avisos.append("%s: modo cortadores sobre «%s», que ya tiene %d recolectores propios: los dos del evento se suman a "
                        "ellos (pon `personas: 0` en la pieza para ver solo a los del polvo)" % (que, pid, int(pz["personas"])))
    if modo == "cortadores" and float(e.get("dur", 0)) < 7.5:
        X.avisos.append("%s: modo cortadores con dur %.1f s: dale ≥ 8 s (cosechan, caminan a la mata siguiente y la manchan)"
                        % (que, float(e.get("dur", 0))))
    return {"pieza": pid, "modo": modo, "mata": [L["x"], L["y"]], "sube": sube, "rs": rs, "fuentes": fuentes, "cortes": cortes, "rumbo": float(rumbo),
            "intensidad": float(e.get("intensidad", 0.7)), "lluvia": float(lluvia), "matas": int(e.get("matas", 8)),
            "semilla": int(e.get("semilla", 1))}


def puntos(e, u, G):
    """Donde pasa: la mata donde empieza la roya y, con viento, hasta donde llega el polvo (M3D6)."""
    x, y = e["mata"]
    if e["modo"] == "viento":
        r = math.radians(e["rumbo"])
        d = 6.0 * min(1.0, u * 2)
        return [(x, y), (x + math.cos(r) * d, y + math.sin(r) * d)]
    return [(x, y)]


def origen(e, G):
    return tuple(e["mata"])
