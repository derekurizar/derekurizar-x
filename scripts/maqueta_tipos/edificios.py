"""Pieza «edificios»: los edificios del mundo extruidos con su altura (de un set de ciudad o de la receta de un esquema),
en metros. Resuelta: {edificios: [[altura_m, x0, y0, x1, y1, …]], destacado: índice | −1, nombres: {índice: nombre}, fachadas: bool}
y, solo con oficio (`vestido` vernaculo|mixto, `tono_variado` > 0 o `equipos_techo`; 2026-12-04), `ofi`: una entrada por
edificio (o 0) con lo que el módulo viste sobre la MISMA huella de OSM (nunca se quita ni se inventa un edificio):
  n   1 = del núcleo (muros blanco lechoso, ventanas sueltas con marco, puertas, portales, torres o cupulines)
  r   el techo: 0 plano (con parapeto y equipos si toca) · 1 teja a dos aguas · 2 teja a cuatro aguas
  ob  la caja orientada de la huella [cx, cy, ux, uy, L/2, W/2] (u = el lado largo): de ella salen las aguas
  tv  [tono 0–1, cuánto] la variación de tono de muros y techos planos
  p   los lados (índices de la huella ya antihoraria) con portal: dan a una vía peatonal de OSM a ≤ 15 m sin otro edificio en medio
  t   la torre o el cupulín [x, y, 0 torre | 1 cupulín, lado_m, cuánto sobresale_m]
  e   los equipos del techo plano [[x, y, 0 tanque | 1 equipo | 2 caseta, giro_rad], …]
Las alturas solo cambian en el núcleo con `niveles_visuales` y solo las que OSM trae por defecto (sin rótulo ni cifra)."""
import math
import random

from maqueta_tipos import _mundo as MU


def resolver(p, X, que):
    C = MU.capa(X, "edificios", que)
    nombres = C.get("nombres") or {}
    sel = [(i, e) for i, e in enumerate(C["edificios"]) if e[0] >= p["altura_min_m"]]
    zonas = _zonas(p, X, que)
    if zonas:   # m331: los edificios que caen en una zona de `quitar` no se dibujan (otra pieza ocupa ese lugar)
        sel = [(i, e) for i, e in sel if not _en_zonas(zonas, MU.pares(e, 1))]
    if not sel:
        raise X.m3.Falla("M3D2", "%s: ningún edificio mide %g m o más (`altura_min_m`)" % (que, p["altura_min_m"]))
    r = {"edificios": [e for _, e in sel], "nombres": {str(k): nombres[str(i)] for k, (i, _) in enumerate(sel) if str(i) in nombres}, "destacado": -1,
         "fachadas": p.get("fachadas", True) is not False}
    _oficio(p, X, que, r, C)
    if p.get("destacar") is not None:
        l = X.lugar(p["destacar"], que + " → destacar")
        r["destacado"] = elemento(r, l["x"], l["y"])
    return r


# ---------------------------------------------------------------- el oficio (2026-12-04)
PISO_M = 3.2


def _area_f(pts):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1])) / 2


def _caja_orientada(pts):
    """La caja de menor área que contiene la huella: (cx, cy, ux, uy, L/2, W/2) con L ≥ W."""
    q = sorted(set(pts))
    if len(q) < 3:
        return None

    def cruz(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lo, hi = [], []
    for v in q:
        while len(lo) >= 2 and cruz(lo[-2], lo[-1], v) <= 0:
            lo.pop()
        lo.append(v)
    for v in reversed(q):
        while len(hi) >= 2 and cruz(hi[-2], hi[-1], v) <= 0:
            hi.pop()
        hi.append(v)
    casco = lo[:-1] + hi[:-1]
    mejor = None
    for a, b in zip(casco, casco[1:] + casco[:1]):
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        if L < 1e-6:
            continue
        ux, uy = (b[0] - a[0]) / L, (b[1] - a[1]) / L
        us = [x * ux + y * uy for x, y in casco]
        vs = [-x * uy + y * ux for x, y in casco]
        ar = (max(us) - min(us)) * (max(vs) - min(vs))
        if mejor is None or ar < mejor[0]:
            mejor = (ar, ux, uy, min(us), max(us), min(vs), max(vs))
    if mejor is None:
        return None
    _, ux, uy, u0, u1, v0, v1 = mejor
    cu, cv = (u0 + u1) / 2, (v0 + v1) / 2
    cx, cy = cu * ux - cv * uy, cu * uy + cv * ux
    hl, hw = (u1 - u0) / 2, (v1 - v0) / 2
    if hw > hl:
        ux, uy, hl, hw = -uy, ux, hw, hl
    return cx, cy, ux, uy, hl, hw


def _hondura(x, y, pts):
    """Cuán adentro de la huella está (x, y): la distancia al borde si está dentro; −1 si no."""
    return MU.dist_linea(x, y, pts + pts[:1]) if MU.dentro_pol(x, y, pts) else -1.0


def _oficio(p, X, que, r, C):
    est = p.get("vestido") or "bloque"   # `vestido`, no `estilo`: M3D8 reserva `estilo` al del video
    tv = float(p.get("tono_variado") or 0)
    eq = bool(p.get("equipos_techo"))
    if est == "bloque" and tv <= 0 and not eq:
        return                                     # la pieza de siempre: nada nuevo viaja al motor
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    rnd0 = int(p.get("semilla") or 1)
    nuc = None
    if est == "mixto":
        if p.get("nucleo") is None:
            raise X.m3.Falla("M3D2", "%s: `vestido: mixto` lleva `nucleo` (el lugar de cuyo radio para adentro va el estilo vernáculo)" % que)
    if p.get("nucleo") is not None and est != "bloque":
        l = X.lugar(p["nucleo"], que + " → nucleo")
        nuc = (l["x"], l["y"], float(p.get("nucleo_radio_m") or 220) / um)
    teja_max = float(p.get("techos_teja_area_max_m2") if p.get("techos_teja_area_max_m2") is not None else 400) / (um * um)
    niv = p.get("niveles_visuales")
    if niv:
        niv = sorted(int(round(float(v))) for v in niv)[:2] if len(niv) >= 2 else [int(round(float(niv[0])))] * 2
    hdef = float(C.get("altura_defecto_m") or 6.0)
    torres = float(p.get("torres") or 0)
    bajos = _zonas(p, X, que, "sin_subir") if niv else []   # donde `niveles_visuales` no sube: el primer plano de una toma de cerca
    portales = bool(p.get("portales"))

    # las vías peatonales de OSM (para los portales del núcleo)
    peat = []
    if portales and est != "bloque" and hasattr(X.S, "capa"):
        try:
            cl = MU.capa(X, "calles", que).get("calles") or []
        except Exception:
            cl = []
        for c in cl:
            if c.get("clase") == "peatonal" and len(c.get("puntos") or []) >= 2:
                pts = [tuple(q[:2]) for q in c["puntos"]]
                if nuc is None or min(math.hypot(q[0] - nuc[0], q[1] - nuc[1]) for q in pts) <= nuc[2] + 40 / um:
                    peat.append(pts)

    eds, ofi = [], []
    huellas = []
    for e in r["edificios"]:
        pts = MU.pares(e, 1)
        if len(pts) >= 3 and _area_f(pts) < 0:
            pts = pts[::-1]                         # antihoraria: sus lados miran afuera (el motor ya no la voltea)
        huellas.append(pts)
    # una rejilla de 40 m para saber qué huellas hay cerca de un punto
    celda = 40.0 / um
    rej = {}
    for i, pts in enumerate(huellas):
        if len(pts) < 3:
            continue
        xs, ys = [q[0] for q in pts], [q[1] for q in pts]
        for gx in range(int(math.floor(min(xs) / celda)), int(math.floor(max(xs) / celda)) + 1):
            for gy in range(int(math.floor(min(ys) / celda)), int(math.floor(max(ys) / celda)) + 1):
                rej.setdefault((gx, gy), []).append(i)

    def ocupado(x, y, menos):
        for j in rej.get((int(math.floor(x / celda)), int(math.floor(y / celda))), []):
            if j != menos and MU.dentro_pol(x, y, huellas[j]):
                return True
        return False

    for i, (e, pts) in enumerate(zip(r["edificios"], huellas)):
        h = float(e[0])
        if len(pts) < 3:
            eds.append(e)
            ofi.append(0)
            continue
        rnd = random.Random(rnd0 * 1000003 + i * 7919 + 17)
        area = abs(_area_f(pts))
        cx, cy = MU.centroide(pts)
        en_nuc = est == "vernaculo" or (nuc is not None and math.hypot(cx - nuc[0], cy - nuc[1]) <= nuc[2])
        ob = _caja_orientada(pts)
        if ob is None:
            eds.append(e)
            ofi.append(0)
            continue
        o = {"n": 1 if en_nuc else 0, "ob": [round(ob[0], 2), round(ob[1], 2), round(ob[2], 4), round(ob[3], 4), round(ob[4], 2), round(ob[5], 2)],
             "tv": [round(rnd.random(), 3), round(tv, 3)]}
        # el techo: teja en el núcleo y, afuera, en los chicos; a dos aguas si la huella es alargada, si no a cuatro
        if est != "bloque" and (en_nuc or area <= teja_max):
            larga = ob[4] / max(ob[5], 0.5)
            o["r"] = 1 if larga >= 1.6 or (larga >= 1.25 and rnd.random() < 0.5) else 2
        else:
            o["r"] = 0
        if en_nuc and niv and abs(h - hdef) < 0.05 and not (bajos and _en_zonas(bajos, pts)):
            h = rnd.randint(niv[0], niv[1]) * PISO_M + 0.6
        # los portales: un lado de ≥ 5 m que da a una vía peatonal a ≤ 15 m sin otro edificio en medio
        if en_nuc and peat:
            lados = []
            for k in range(len(pts)):
                a, b = pts[k], pts[(k + 1) % len(pts)]
                L = math.hypot(b[0] - a[0], b[1] - a[1])
                if L * um < 5:
                    continue
                nx, ny = (b[1] - a[1]) / L, -(b[0] - a[0]) / L
                mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
                for d in (3.0, 6.0, 9.0, 12.0, 15.0):
                    qx, qy = mx + nx * d / um, my + ny * d / um
                    if ocupado(qx, qy, i):
                        break
                    if min(MU.dist_linea(qx, qy, v) for v in peat) * um <= 3.5:
                        lados.append(k)
                        break
            if lados:
                o["p"] = lados
        # la torre o el cupulín: en lo más hondo de la huella
        if en_nuc and torres > 0 and area * um * um >= 80 and rnd.random() < torres:
            mejor, best = None, -1.0
            cands = [(cx, cy)] + [(ob[0] + ob[2] * su * ob[4] - ob[3] * sv * ob[5], ob[1] + ob[3] * su * ob[4] + ob[2] * sv * ob[5])
                                  for su in (-0.6, -0.3, 0, 0.3, 0.6) for sv in (-0.5, 0, 0.5)]
            for x, y in cands:
                hd = _hondura(x, y, pts)
                if hd > best:
                    mejor, best = (x, y), hd
            if mejor and best * um >= 2.0:
                lado = max(2.8, min(5.0, 2 * best * um - 0.6, math.sqrt(area) * um * 0.28))
                o["t"] = [round(mejor[0], 2), round(mejor[1], 2), 0 if rnd.random() < 0.55 else 1, round(lado, 2), round(3.0 + 3.5 * rnd.random(), 2)]
        # los equipos de un techo plano
        if o["r"] == 0 and eq and area * um * um >= 250:
            n = min(8, 1 + int(area * um * um / 450))
            puestos = []
            xs, ys = [q[0] for q in pts], [q[1] for q in pts]
            for _ in range(n * 12):
                if len(puestos) >= n:
                    break
                x, y = rnd.uniform(min(xs), max(xs)), rnd.uniform(min(ys), max(ys))
                if _hondura(x, y, pts) * um < 2.2 or any(math.hypot(x - q[0], y - q[1]) * um < 4.0 for q in puestos):
                    continue
                k = 2 if (not puestos and area * um * um >= 700) else (0 if rnd.random() < 0.55 else 1)
                puestos.append([round(x, 2), round(y, 2), k, round(math.atan2(ob[3], ob[2]) + (math.pi / 2 if rnd.random() < 0.3 else 0), 3)])
            if puestos:
                o["e"] = puestos
        eds.append([round(h, 1)] + [round(v, 1) for q in pts for v in q])
        ofi.append(o)
    r["edificios"] = eds
    r["ofi"] = ofi
    r["vestido"] = est


def elemento(pz, x, y):
    """El edificio en (x, y) (el que lo contiene o, si ninguno, el de centro más cercano): su índice en pz["edificios"]."""
    mejor, dmin = 0, 1e18
    for i, e in enumerate(pz["edificios"]):
        pts = MU.pares(e, 1)
        if MU.dentro_pol(x, y, pts):
            return i
        cx, cy = MU.centroide(pts)
        d = (cx - x) ** 2 + (cy - y) ** 2
        if d < dmin:
            mejor, dmin = i, d
    return mejor


def centro(pz, G):
    i = pz.get("destacado", -1)
    return MU.centroide(MU.pares(pz["edificios"][i], 1)) if i >= 0 else MU.caja_de(G["R"])


def _zonas(p, X, que, clave="quitar"):
    """`quitar` (o `evitar`) o `sin_subir`: [{lugar, radio_m} | {poligono: [lugar | [lon, lat], …]}] → [("r", x, y, r) | ("p", [(x, y)…])]."""
    lista = p.get(clave) if clave != "quitar" else (p.get("quitar") if p.get("quitar") is not None else p.get("evitar"))
    if not lista:
        return []
    if isinstance(lista, dict):
        lista = [lista]
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    out = []
    for n, z in enumerate(lista):
        q = "%s → %s[%d]" % (que, clave, n)
        if not isinstance(z, dict):
            raise X.m3.Falla("M3D2", "%s: va {lugar, radio_m} o {poligono: [lugar…]}" % q)
        if z.get("poligono"):
            pts = [X.lugar(r, q) for r in z["poligono"]]
            if len(pts) < 3:
                raise X.m3.Falla("M3D2", "%s: un polígono lleva al menos 3 puntos" % q)
            out.append(("p", [(l["x"], l["y"]) for l in pts]))
        elif z.get("lugar") is not None:
            l = X.lugar(z["lugar"], q)
            out.append(("r", l["x"], l["y"], float(z.get("radio_m", 25)) / um))
        else:
            raise X.m3.Falla("M3D2", "%s: va {lugar, radio_m} o {poligono: [lugar…]}" % q)
    return out


def _en_zonas(zonas, pts):
    """¿El edificio (su planta) cae en alguna zona? Un vértice o su centroide adentro."""
    cands = list(pts) + [MU.centroide(pts)]
    for z in zonas:
        for x, y in cands:
            if z[0] == "r" and (x - z[1]) ** 2 + (y - z[2]) ** 2 <= z[3] ** 2:
                return True
            if z[0] == "p" and MU.dentro_pol(x, y, z[1]):
                return True
    return False
