"""Pieza «edificios»: los edificios del mundo extruidos con su altura (de un set de ciudad o de la receta de un esquema),
en metros. Resuelta: {edificios: [[altura_m, x0, y0, x1, y1, …]], destacado: índice | −1, nombres: {índice: nombre}, fachadas: bool}."""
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
    if p.get("destacar") is not None:
        l = X.lugar(p["destacar"], que + " → destacar")
        r["destacado"] = elemento(r, l["x"], l["y"])
    return r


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


def _zonas(p, X, que):
    """`quitar` (o `evitar`): [{lugar, radio_m} | {poligono: [lugar | [lon, lat], …]}] → [("r", x, y, r) | ("p", [(x, y)…])]."""
    lista = p.get("quitar") if p.get("quitar") is not None else p.get("evitar")
    if not lista:
        return []
    if isinstance(lista, dict):
        lista = [lista]
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    out = []
    for n, z in enumerate(lista):
        q = "%s → quitar[%d]" % (que, n)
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
