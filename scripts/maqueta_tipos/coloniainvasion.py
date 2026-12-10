"""Pieza «coloniainvasion»: la orilla GENÉRICA de una ciudad (esquema) con un terreno de lotes trazados que se llena. Un
bloque de `tamano_m` de lado centrado en `lugar` y girado por `rumbo` (u: hacia `rumbo`; v: a su izquierda; con rumbo 0,
u = este y v = norte). Nada afirma un sitio, una colonia, un año ni un número: todo es ilustrativo (Esquema).

Disposición (metros; el motor la recibe ya hecha, no la recalcula: video/maqueta/piezas/coloniainvasion.js):
- EL BORDE DE LA CIUDAD al fondo (v alto): edificios de 1–6 plantas en dos filas y la avenida de asfalto en v = vA.
- EL CAMINO de tierra en u = uc (al oeste), de la ciudad al borde sur: por ahí llegan las familias.
- LOS LOTES de 6 × 12 m en manzanas de dos filas espalda con espalda, con calles de tierra de 7 m (las «calles de fila»
  corren a lo largo de u y salen del camino; las transversales, a lo largo de v). Se llenan por filas desde la ciudad:
  los primeros `casas_proyecto` son el PROYECTO (casas iguales de una planta, en hileras), los demás quedan BALDÍOS.
- LA LOMA vacía al este (de pasto, sin casas) y LA VEREDA que sube a ella desde la punta de una calle de fila.
Fases (0–1; las mueve un evento `fase`, o su `<fase>_s`/`<fase>_dur`, o su valor): proyecto (suben las casas, hilera por
hilera), invadir (champas lote a lote, en orden `desde_camino` o `azar`), consolidar (parte de las champas pasa a casitas de
block) y salen (unas familias suben por la vereda hacia la loma, o se van por el camino con `salen_por` «camino»).
Publica sus LUGARES («<id>.<lugar>»): camino, proyecto, baldio, vereda, loma (la cima, con `lev`), ciudad, lotes, entrada
y conjunto (entre los lotes y la loma: para encuadrar todo);
los CAMINOS «<id>.camino» (de la ciudad al sur) y «<id>.vereda» (de los lotes a la loma, con altura por punto); el relieve
de la loma (`_alturas`, malla) y su huella (`_recorte`, con `suelo`)."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

LA, LB, CALLE = 6.0, 12.0, 7.0          # el lote (frente × fondo) y el ancho de las calles de tierra
PV = 2 * LB + CALLE                      # de una calle de fila a la siguiente
FASES = (("proyecto", 5.0), ("invadir", 10.0), ("consolidar", 6.0), ("salen", 8.0))


def _h(i, k, sem):
    """Azar fijo en [0, 1) (entero, sin flotantes que cambien entre máquinas)."""
    n = (i * 73856093) ^ (k * 19349663) ^ ((sem + 7) * 83492791)
    n = (n ^ (n >> 13)) * 1274126177 & 0xFFFFFFFF
    return (n ^ (n >> 16)) % 1000003 / 1000003.0


def disposicion(L):
    """Las medidas de la escena (m) para un bloque de lado L."""
    H = L / 2.0
    cw = min(max(0.17 * L, 30.0), 70.0)
    vA = H - cw                                  # eje de la avenida (la ciudad queda de vA + 8 a H)
    RUl, RVl = 0.16 * L, 0.2 * L                 # la loma
    alto = min(max(0.07 * L, 10.0), 28.0)
    uL, vL = H - RUl - 6.0, vA - 10.0 - RVl
    uc = -H + 16.0                               # eje del camino
    uz0, uz1 = -H + 30.0, uL - RUl - 10.0
    vz1, vz0 = vA - 12.0, -H + 14.0
    W = uz1 - uz0
    nc = max(1, int(round((W + CALLE) / 67.0)))
    nl = int(max(3, min(12, ((W + CALLE) / nc - CALLE) // LA)))
    pu = nl * LA + CALLE
    nr = max(1, int((vz1 - vz0 - CALLE) // PV))
    return {"H": H, "vA": vA, "RUl": RUl, "RVl": RVl, "alto": alto, "uL": uL, "vL": vL, "uc": uc, "uz0": uz0,
            "uz1": uz1, "vz0": vz0, "vz1": vz1, "nc": nc, "nl": nl, "pu": pu, "nr": nr}


def loma_h(D, u, v):
    """La altura de la loma (m) en (u, v): una loma lisa de cima redonda (la misma cuenta en el motor)."""
    d = math.hypot((u - D["uL"]) / D["RUl"], (v - D["vL"]) / D["RVl"])
    if d >= 1.0:
        return 0.0
    c = math.cos(0.5 * math.pi * d)
    return D["alto"] * c * c


def _num(p, k):
    v = p.get(k)
    return None if v is None else float(v)


def resolver(p, X, que):
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    l = X.lugar(p["lugar"], que + " → lugar")
    L = float(p.get("tamano_m", 240))
    sem = int(p.get("semilla", 1))
    D = disposicion(L)
    H, vA, uc, uz0, nc, nl, pu, nr = D["H"], D["vA"], D["uc"], D["uz0"], D["nc"], D["nl"], D["pu"], D["nr"]
    cap = nr * 2 * nc * nl
    nlotes = int(p.get("lotes", 150))
    if nlotes > cap:
        X.avisos.append("%s: con tamano_m %g caben %d lotes (pediste %d): sube tamano_m" % (que, L, cap, nlotes))
        nlotes = cap
    nproy = int(p.get("casas_proyecto", 30))
    if nproy > nlotes - 6:
        X.avisos.append("%s: casas_proyecto %d deja menos de 6 lotes baldíos: quedan %d" % (que, nproy, max(0, nlotes - 6)))
        nproy = max(0, nlotes - 6)
    salen_por = str(p.get("salen_por") or "vereda")
    if salen_por not in ("vereda", "camino"):
        raise ValueError("%s: salen_por «%s»: vereda o camino" % (que, salen_por))
    orden = str(p.get("orden_invadir") or "desde_camino")
    if orden not in ("desde_camino", "azar"):
        raise ValueError("%s: orden_invadir «%s»: desde_camino o azar" % (que, orden))

    def vs(r):                                   # el eje de la calle de fila r (0 = la de arriba, junto a la ciudad)
        return D["vz1"] - CALLE / 2.0 - PV * r

    # ---- los lotes, en el orden en que se trazan: fila de manzanas, lado, columna, lote
    lotes = []
    for r in range(nr):
        for lado in (1, -1):
            for c in range(nc):
                for j in range(nl):
                    if len(lotes) >= nlotes:
                        break
                    u = uz0 + c * pu + LA * (j + 0.5)
                    v = vs(r) - CALLE / 2.0 - LB / 2.0 if lado == 1 else vs(r + 1) + CALLE / 2.0 + LB / 2.0
                    lotes.append({"u": round(u, 2), "v": round(v, 2), "fv": lado, "fila": r, "calle": r if lado == 1 else r + 1})
    filas_usadas = max(q["fila"] for q in lotes) + 1
    proy = list(range(nproy))
    bald = list(range(nproy, len(lotes)))
    for k, i in enumerate(proy):
        lotes[i]["s"] = round(0.85 * k / max(1, len(proy) - 1), 4)
    if orden == "azar":
        clave = {i: _h(i, 3, sem) for i in bald}
    else:
        clave = {i: (lotes[i]["u"] - uz0) + 0.6 * (D["vz1"] - lotes[i]["v"]) + 6.0 * _h(i, 3, sem) for i in bald}
    for k, i in enumerate(sorted(bald, key=lambda i: clave[i])):
        lotes[i]["s"] = round(0.88 * k / max(1, len(bald) - 1), 4)
    cons = sorted([i for i in bald if _h(i, 7, sem) < 0.55], key=lambda i: _h(i, 8, sem))
    for k, i in enumerate(cons):
        lotes[i]["c"] = round(0.85 * k / max(1, len(cons) - 1), 4)
    pv = min(0.5, max(0.18, 48.0 / max(1, len(bald))))
    for i in bald:
        lotes[i]["vec"] = 1 if _h(i, 9, sem) < pv else 0
    # ---- calles: las de fila (a lo largo de u) y las transversales (a lo largo de v)
    u_fin = uz0 + nc * pu - CALLE
    calles = [{"v": round(vs(r), 2), "u0": round(uc + 4.0, 2), "u1": round(u_fin, 2)} for r in range(filas_usadas + 1)]
    trans = [{"u": round(uz0 + c * pu - CALLE / 2.0, 2), "v0": round(vs(filas_usadas), 2), "v1": round(vs(0), 2)} for c in range(1, nc)]
    # ---- el camino: de la ciudad (detrás de la avenida) al borde sur
    camino = [[uc, H - 2.0], [uc, vA + 5.0], [uc, vA - 5.0], [uc, round(-H + 3.0, 2)]]
    # ---- la vereda: de la punta de la calle de fila más cercana al pie de la loma, sube casi a la cima
    rv = min(range(filas_usadas + 1), key=lambda r: abs(vs(r) - (D["vL"] - 0.15 * D["RVl"])))
    a0 = (u_fin + 2.0, vs(rv))
    a1 = (D["uL"] - 0.18 * D["RUl"], D["vL"] + 0.12 * D["RVl"])
    ver = []
    n = 26
    dx, dy = a1[0] - a0[0], a1[1] - a0[1]
    ln = math.hypot(dx, dy) or 1.0
    px, py = -dy / ln, dx / ln
    for k in range(n + 1):
        q = k / float(n)
        w = 0.09 * ln * math.sin(2.6 * math.pi * q) * math.sin(math.pi * q)
        ver.append([round(a0[0] + dx * q + px * w, 2), round(a0[1] + dy * q + py * w, 2)])
    r = {"x": round(l["x"], 3), "y": round(l["y"], 3), "rumbo": float(p.get("rumbo", 0) or 0), "L": L, "D": D,
         "lotes_n": len(lotes), "proyecto_n": len(proy), "familias": int(p.get("familias", 14)),
         "familias_salen": int(p.get("familias_salen", 5)), "orden_invadir": orden, "salen_por": salen_por,
         "cargan": bool(p.get("cargan", True)), "miden": bool(p.get("miden", True)), "semilla": sem,
         "lotes": [[q["u"], q["v"], q["fv"], 0 if i < nproy else 1, q["s"], q.get("c", -1), q.get("vec", 0), q["calle"]]
                   for i, q in enumerate(lotes)],
         "calles": calles, "trans": trans, "camino": camino, "vereda": ver, "u_fin": round(u_fin, 2),
         "usa": ["persona", "mujer", "carro", "arbol"]}
    for nom, dur in FASES:
        r[nom] = min(1.0, max(0.0, float(p.get(nom, 0) or 0)))
        r[nom + "_s"] = _num(p, nom + "_s")
        r[nom + "_dur"] = float(p.get(nom + "_dur", dur))
        if r[nom + "_s"] is not None and r[nom] > 0:
            X.avisos.append("%s: `%s` = %g y `%s_s`: manda `%s_s` (la fase corre de 0 a 1 desde ese segundo)" % (que, nom, r[nom], nom, nom))
    ang = math.radians(r["rumbo"])
    ux, uy = math.cos(ang), math.sin(ang)

    def W(u, v):
        return [r["x"] + (u * ux - v * uy) / um, r["y"] + (u * uy + v * ux) / um]

    # ---- el relieve de la loma
    esq = [W(D["uL"] - D["RUl"] - 2, D["vL"] - D["RVl"] - 2), W(D["uL"] + D["RUl"] + 2, D["vL"] - D["RVl"] - 2),
           W(D["uL"] + D["RUl"] + 2, D["vL"] + D["RVl"] + 2), W(D["uL"] - D["RUl"] - 2, D["vL"] + D["RVl"] + 2)]
    xs, ys = [q[0] for q in esq], [q[1] for q in esq]

    def f(x, y):
        du, dv = (x - r["x"]) * um, (y - r["y"]) * um
        return loma_h(D, du * ux + dv * uy, -du * uy + dv * ux) / um

    nx = int(min(120, max(40, (max(xs) - min(xs)) * um / 2.0)))
    ny = int(min(120, max(40, (max(ys) - min(ys)) * um / 2.0)))
    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], nx, ny, f, [round(c, 2) for q in esq for c in q])]
    blo = [W(-H, -H), W(H, -H), W(H, H), W(-H, H)]
    r["_recorte"] = [{"poligono": [round(c, 2) for q in blo for c in q], "suelo": True}]
    # ---- los caminos
    cam = cadena([W(u, v) for u, v in camino])
    vcad = cadena([W(u, v) for u, v in ver])
    for q, (u, v) in zip(vcad, ver):
        q.append(round(loma_h(D, u, v) / um, 2))
    r["_caminos"] = {p["id"] + ".camino": cam, p["id"] + ".vereda": vcad}

    # ---- los lugares
    def media(ids):
        if not ids:
            return 0.0, 0.0
        return (sum(lotes[i]["u"] for i in ids) / len(ids), sum(lotes[i]["v"] for i in ids) / len(ids))
    up, vp = media(proy)
    ub, vb = media(bald)
    ul, vl = media(list(range(len(lotes))))
    mid = ver[len(ver) // 2]
    lug = {"camino": ("Camino", uc, vs(0), 0.5, 0.0),
           "entrada": ("Entrada", uc, vA - 8.0, 0.4, 0.0),
           "proyecto": ("Proyecto", up, vp, 0.7, 0.0),
           "baldio": ("Lotes baldíos", ub, vb, 0.8, 0.0),
           "lotes": ("Lotes", ul, vl, 1.0, 0.0),
           "vereda": ("Vereda", mid[0], mid[1], 0.5, loma_h(D, mid[0], mid[1])),
           "loma": ("Loma", D["uL"], D["vL"], 0.6, D["alto"]),
           "ciudad": ("Ciudad", 0.0, vA + 8.0 + (H - vA - 8.0) / 2.0, 0.5, 0.0),
           "conjunto": ("Conjunto", (ul + D["uL"]) / 2.0, (vl + D["vL"]) / 2.0, 0.3, 0.0)}
    r["_lugares"] = {}
    for k, (nom, u, v, peso, lev) in lug.items():
        x, y = W(u, v)
        r["_lugares"][k] = {"nombre": nom, "x": round(x, 3), "y": round(y, 3), "peso": peso, "lev": round(lev / um, 3)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo y medio ancho del bloque (m) y el rumbo en radianes."""
    h = float(pz.get("L", 240)) / 2.0
    return h, h, math.radians(pz.get("rumbo", 0))
