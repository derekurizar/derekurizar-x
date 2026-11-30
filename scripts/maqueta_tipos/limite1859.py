"""Pieza «limite1859»: la línea Guatemala–Belice del tratado de 1859, TOMADA DEL CONTORNO DEL SET (Natural Earth 1:50m,
el arco del anillo de Guatemala entre la boca del Sarstún y el límite con México), en tres tramos con nombre que se trazan
en orden: «sarstun» (de la boca río arriba hasta el raudal Gracias a Dios), «recta» (hasta Garbutt's Falls) y «norte»
(hasta México). Las posiciones de referencia de abajo son APROXIMADAS: solo sirven para elegir el vértice del contorno
más cercano; la pieza no afirma coordenadas (los lugares que publica llevan `aproximado: true`).

Tiene dos estados en el tiempo: el trazo continuo (color de `color`) y, desde `rayada_desde`, rayado (la línea
cuestionada). El trazo corre solo (sin `trazar`): de `traza_desde` a `traza_hasta`, repartido por largo, o con el
segundo de inicio de cada tramo (`t_sarstun`, `t_recta`, `t_norte`) para atarlo a la voz.

Resuelta: {puntos: [[x, y, s], …] (km; s desde la boca), largo, cortes: {tramo: [s0, s1]}, tramos (los que se dibujan),
vertices: [[x, y, s], …], ventanas: {tramo: [t0, t1]} (o null: ya dibujada), color, ancho, raya, rayada_desde, brillo}.
Publica `_lugares`: boca-sarstun, gracias-a-dios, garbutts-falls, mexico."""
import math

COLORES = ("acento", "frontera", "ruta", "secundario", "linea")
TRAMOS = ("sarstun", "recta", "norte")
# referencias APROXIMADAS (lon, lat) para elegir el vértice del contorno del set; no se publican como dato
REF = {"boca-sarstun": (-88.90, 15.89), "gracias-a-dios": (-89.23, 15.89),
       "garbutts-falls": (-89.19, 17.07), "mexico": (-89.16, 17.82)}
NOMBRES = {"boca-sarstun": "Boca del Sarstún", "gracias-a-dios": "Raudal Gracias a Dios",
           "garbutts-falls": "Garbutt's Falls", "mexico": "Límite con México"}
ORDEN_V = ("boca-sarstun", "gracias-a-dios", "garbutts-falls", "mexico")


def _cerca(an, lon, lat):
    return min(range(len(an)), key=lambda i: (an[i][0] - lon) ** 2 + (an[i][1] - lat) ** 2)


def _arco(an, i0, i1, ipor):
    """Los índices del anillo de i0 a i1 por el lado que pasa por ipor."""
    n = len(an)
    for paso in (1, -1):
        out, i = [i0], i0
        while i != i1 and len(out) <= n:
            i = (i + paso) % n
            out.append(i)
        if ipor in out:
            return out
    return None


def resolver(p, X, que):
    an = None
    for a in X.S.frontera:
        if a and min((q[0] - REF["boca-sarstun"][0]) ** 2 + (q[1] - REF["boca-sarstun"][1]) ** 2 for q in a) < 0.05:
            an = a
            break
    if an is None:
        raise X.m3.Falla("M3D2", "%s: el contorno del set «%s» no trae el límite con Belice" % (que, X.S.id))
    iv = {k: _cerca(an, *REF[k]) for k in ORDEN_V}
    idx = _arco(an, iv["boca-sarstun"], iv["mexico"], iv["gracias-a-dios"])
    if not idx or iv["garbutts-falls"] not in idx:
        raise X.m3.Falla("M3D2", "%s: no se pudo seguir el contorno de la boca del Sarstún a México" % que)
    pts, acc = [], 0.0
    for j, i in enumerate(idx):
        x, y = X.S.xy(an[i][0], an[i][1])
        if j:
            acc += math.hypot(x - pts[-1][0], y - pts[-1][1])
        pts.append([round(x, 3), round(y, 3), round(acc, 3)])
    sv = {k: pts[idx.index(iv[k])] for k in ORDEN_V}
    if not (sv["boca-sarstun"][2] < sv["gracias-a-dios"][2] < sv["garbutts-falls"][2] < sv["mexico"][2]):
        raise X.m3.Falla("M3D2", "%s: los vértices del límite no quedan en orden sobre el contorno" % que)
    cortes = {"sarstun": [0.0, sv["gracias-a-dios"][2]], "recta": [sv["gracias-a-dios"][2], sv["garbutts-falls"][2]],
              "norte": [sv["garbutts-falls"][2], acc]}
    tramos = list(p.get("tramos") or TRAMOS)
    for t in tramos:
        if t not in TRAMOS:
            raise X.m3.Falla("M3D2", "%s → tramos: «%s» no es un tramo (sarstun, recta, norte)" % (que, t))
    tramos = [t for t in TRAMOS if t in tramos]
    color = p.get("color", "acento")
    if color not in COLORES:
        raise X.m3.Falla("M3D2", "%s → color: «%s» no es un color (%s)" % (que, color, ", ".join(COLORES)))
    # cuándo se dibuja cada tramo
    ventanas = None
    if p.get("traza_desde") is not None or any(p.get("t_" + t) is not None for t in tramos):
        t0 = float(p.get("traza_desde", p.get("t_" + tramos[0], 0.5)) or 0.0)
        t1 = float(p.get("traza_hasta", t0 + 4.5))
        L = [cortes[t][1] - cortes[t][0] for t in tramos]
        ini, a = [], t0
        for k, t in enumerate(tramos):
            ini.append(float(p["t_" + t]) if p.get("t_" + t) is not None else a)
            a = ini[-1] + (t1 - t0) * L[k] / max(1e-6, sum(L))
        ventanas = {}
        for k, t in enumerate(tramos):
            fin = ini[k + 1] if k + 1 < len(tramos) else max(t1, ini[k] + 0.4)
            if fin <= ini[k]:
                raise X.m3.Falla("M3D2", "%s: el tramo «%s» empieza después del siguiente (t_%s)" % (que, t, t))
            ventanas[t] = [round(ini[k], 3), round(fin, 3)]
    raya_km = float(p.get("raya_km", 14))
    out = {"puntos": pts, "largo": round(acc, 3), "cortes": {k: [round(v, 3) for v in c] for k, c in cortes.items()},
           "tramos": tramos, "vertices": [sv[k] for k in ORDEN_V], "ventanas": ventanas, "color": color,
           "ancho": float(p.get("ancho_px", 2.6)), "raya": round(raya_km, 3),
           "rayada_desde": (None if p.get("rayada_desde") is None else float(p["rayada_desde"])),
           "brillo": p.get("brillo", True) is not False}
    out["_lugares"] = {k: {"x": sv[k][0], "y": sv[k][1], "nombre": NOMBRES[k], "peso": 0.8, "aproximado": True}
                       for k in ORDEN_V}
    return out


def tramos(pz):
    return [[(q[0], q[1], False) for q in pz["puntos"]]]


def centro(pz, G):
    P = pz["puntos"]
    return P[len(P) // 2][0], P[len(P) // 2][1]
