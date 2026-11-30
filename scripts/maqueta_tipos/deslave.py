"""Evento «deslave»: una masa de tierra (un solo suelo, sin estratos) con trozos del revestimiento de concreto se desprende
de una berma de un corte de carretera, cae por la cara y se asienta sobre `cubre_carriles` carriles del pie; en la pared
queda la cicatriz. El flujo de los carriles cubiertos frena ANTES del material.

- Sobre una pieza `taludcorte` (`pieza`): `desde` (por defecto «berma-2») y `pie` son lugares que publica la pieza
  («<pieza>.<lugar>»); la altura de la caída sale de su `alto_m` y del número de la berma (berma-K de N: K/(N+1) del alto),
  salvo que el evento traiga `alto_m`.
- Sin pieza: `desde` y `pie` van como lugares o [x, y], y `alto_m` dice cuánto cae (si el suelo no lo trae).
- Los carriles: con `flujo`, los suyos, ordenados por su distancia al pie (el primero es el más cercano a la pared); sin
  flujo, carriles de 3.6 m desde un acotamiento de 1 m. La masa llega hasta el borde exterior del carril `cubre_carriles`.
- El freno: con `flujo` y `frena` ≠ «no», `cerrar` agrega por carril un `frenar` (vel 0) cuyo tramo empieza 6 m antes de
  donde la masa pisa ese carril: la cola se forma sola (flujo.py, modelo de Newell). Lo que quedó debajo, lo esconde el
  módulo (ctx.ocultar) a medida que la masa lo cubre.

Todo en UNIDADES DE LA ESCENA. Resuelto: {pieza, x0, y0 (desde), dx, dy (hacia el pie), tx, ty (a lo largo de la vía),
sp (de desde al pie), reach (del pie al frente), hw0 (medio ancho), alto (caída), hd (espesor del depósito), angulo,
carriles (los cubiertos), flujo, frena, zona [x0, y0, …], semilla, cubre_carriles, ancho_m}."""
import math
import re

from maqueta_tipos import _movimiento as MV

CARRIL_M = 3.6
ACOTA_M = 1.0
HUECO_M = 6.0        # el primer carro se detiene a ~6 m del material
XR = 0.36            # fracción de `dur` en que el frente llega al pie (la MISMA que deslave.js)
XF = 0.82            # fracción en que el frente se detiene


def _lugar(X, ref, pid, que):
    if pid and isinstance(ref, str) and (pid + "." + ref) in X.publicados:
        return X.lugar(pid + "." + ref, que)
    return X.lugar(ref, que)


def resolver(e, X, que):
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    pid = e.get("pieza")
    pz = X.por_id.get(pid) if pid else None
    if pid and (not pz or pz.get("tipo") != "taludcorte"):
        raise X.m3.Falla("M3D2", "%s: `pieza` tiene que ser un taludcorte (el deslave cae por su cara)" % que)
    desde_ref = e.get("desde") or "berma-2"
    pie_ref = e.get("pie") or "pie"
    l0 = _lugar(X, desde_ref, pid, que + " → desde")
    l1 = _lugar(X, pie_ref, pid, que + " → pie")
    # la caída (m): la del evento, o la de la berma en el taludcorte
    if e.get("alto_m") is not None:
        alto_m = float(e["alto_m"])
    elif pz:
        A = float(pz.get("alto_m", 70) or 70)
        nb = int(pz.get("bermas", 3) or 0)
        mb = re.search(r"berma-(\d+)", str(desde_ref))
        if mb and nb > 0:
            alto_m = A * min(nb, max(1, int(mb.group(1)))) / (nb + 1.0)
        elif str(desde_ref).endswith("cima"):
            alto_m = A
        else:
            alto_m = 0.5 * A
    else:
        alto_m = 20.0
    angulo = float((pz or {}).get("angulo", 75) or 75)
    # hacia dónde cae: del desprendimiento al pie (si caen juntos en planta, de la cima al pie o el rumbo de la pieza)
    dx, dy = l1["x"] - l0["x"], l1["y"] - l0["y"]
    L = math.hypot(dx, dy)
    if L < 0.2 / um:
        ref = None
        for nom in ("cima", "cara"):
            if pz and (pid + "." + nom) in X.publicados:
                c = X.publicados[pid + "." + nom]
                if math.hypot(l1["x"] - c["x"], l1["y"] - c["y"]) > 0.5 / um:
                    ref = c
                    break
        if ref:
            dx, dy = l1["x"] - ref["x"], l1["y"] - ref["y"]
        else:
            r = math.radians(float((pz or {}).get("rumbo", e.get("rumbo", 0)) or 0))
            dx, dy = math.cos(r), math.sin(r)
        L0 = math.hypot(dx, dy) or 1.0
        dx, dy = dx / L0, dy / L0
        run = (alto_m / um) / math.tan(math.radians(max(30.0, min(85.0, angulo))))
        x0, y0 = l1["x"] - dx * run, l1["y"] - dy * run
        sp = run
    else:
        dx, dy = dx / L, dy / L
        x0, y0, sp = l0["x"], l0["y"], L
    tx, ty = -dy, dx
    px, py = x0 + dx * sp, y0 + dy * sp
    n = int(e.get("cubre_carriles", 3))
    w_c = CARRIL_M / um
    flujo = e.get("flujo")
    cubiertos, lanes = [], []
    if flujo:
        info = getattr(X, "flujos", {}).get(flujo)
        if not info:
            raise X.m3.Falla("M3D2", "%s: `flujo` «%s» no es un flujo resuelto de esta maqueta" % (que, flujo))
        for ci, (nom, cad) in enumerate(zip(info["p"]["carriles"], info["cads"])):
            s, _ = MV.proyectar(cad, px, py)
            x, y, _, _ = MV.en_cadena(cad, s)
            o = (x - px) * dx + (y - py) * dy
            if o > -0.5 / um:
                lanes.append((o, ci, nom))
        lanes.sort()
        if len(lanes) < n:
            raise X.m3.Falla("M3D2", "%s: `cubre_carriles` %d y el flujo «%s» solo tiene %d carril(es) del lado del pie" % (que, n, flujo, len(lanes)))
        if n >= 2:   # el ancho de carril: lo que separa los dos últimos cubiertos (entre 0.7 y 1.3 de 3.6 m)
            w_c = min(w_c * 1.3, max(w_c * 0.7, lanes[n - 1][0] - lanes[n - 2][0]))
        reach = lanes[n - 1][0] + w_c / 2
        cubiertos = lanes[:n]
    else:
        med = float((pz or {}).get("mediana_m", 0) or 0) / um
        por_lado = max(1, int((pz or {}).get("carriles", 4) or 4) // 2)
        reach = ACOTA_M / um + n * w_c + (med if n > por_lado else 0.0)
    hw0 = float(e.get("ancho_m", 40)) / um / 2
    H = alto_m / um
    hd = max(2.0, min(7.0, 0.1 * alto_m + 1.5)) / um
    # la huella sobre la vía (lo que tapa): de un poco antes del pie al frente, ± el medio ancho
    a, b = -0.8 / um, reach
    zona = []
    for (s, w) in ((a, -0.98), (b * 0.6, -1.0), (b, -0.8), (b, 0.8), (b * 0.6, 1.0), (a, 0.98)):
        zona += [round(px + dx * s + tx * w * hw0 * 1.04, 3), round(py + dy * s + ty * w * hw0 * 1.04, 3)]
    return {"pieza": pid, "x0": round(x0, 3), "y0": round(y0, 3), "dx": round(dx, 5), "dy": round(dy, 5),
            "tx": round(tx, 5), "ty": round(ty, 5), "sp": round(sp, 3), "reach": round(reach, 3), "hw0": round(hw0, 3),
            "alto": round(H, 3), "hd": round(hd, 3), "angulo": angulo, "flujo": flujo, "frena": e.get("frena", "cubiertos"),
            "carriles": [c[2] for c in cubiertos], "_ci": [c[1] for c in cubiertos], "_todos": [c[1] for c in lanes],
            "zona": zona, "semilla": int(e.get("semilla", 1)), "cubre_carriles": n, "ancho_m": float(e.get("ancho_m", 40))}


def cerrar(lista, X):
    """El freno: por cada deslave con flujo, un `frenar` (vel 0) por carril, desde 6 m antes de la masa hasta su otro borde."""
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    for e in lista:
        if not e.get("flujo") or e.get("frena") == "no":
            continue
        info = X.flujos[e["flujo"]]
        cis = e["_ci"] if e.get("frena") != "todos" else list(range(len(info["cads"])))
        t0 = e["t"] + max(0.0, XR * e["dur"] - 0.5)
        for ci in cis:
            cad = info["cads"][ci]
            pts = list(zip(e["zona"][0::2], e["zona"][1::2]))
            ss = [MV.proyectar(cad, x, y)[0] for x, y in pts]
            a = max(0.0, min(ss) - HUECO_M / um)
            b = min(cad[-1][2], max(ss) + 0.5 / um)
            if b <= a:
                continue
            x, y, _, _ = MV.en_cadena(cad, a)
            X.eventos.append({"tipo": "frenar", "t": round(t0, 3), "dur": 1.2, "flujo": e["flujo"], "vel_kmh": 0.0,
                              "_carriles": [ci], "carriles": [info["p"]["carriles"][ci]], "largo": round(b - a, 3),
                              "x": round(x, 3), "y": round(y, 3), "_de": "deslave"})


def frente(x, sp, s_fin, s0):
    """Dónde va el frente (unidades, desde el desprendimiento) en la fracción x de `dur` (la MISMA cuenta en deslave.js)."""
    x = min(1.0, max(0.0, x))
    if x <= XR:
        return s0 + (sp - s0) * (x / XR) ** 2
    u = min(1.0, (x - XR) / (XF - XR))
    return sp + (s_fin - sp) * (1 - (1 - u) ** 2)


def _xy(e, s):
    return e["x0"] + e["dx"] * s, e["y0"] + e["dy"] * s


def puntos(e, u, G):
    s0 = min(0.3 * e["sp"], 6.0)
    s = frente(u, e["sp"], e["sp"] + e["reach"], s0)
    p = [_xy(e, s)]
    if s > e["sp"]:
        p.append(_xy(e, e["sp"]))
    return p


def origen(e, G):
    return _xy(e, 0.0)
