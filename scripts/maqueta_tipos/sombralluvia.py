"""Pieza «sombralluvia»: la sombra de lluvia sobre el relieve real. Aire húmedo que entra desde el mar por un rumbo (de
dónde viene el viento), sube por las crestas que se le cruzan (nubes y lluvia del lado del viento) y baja del otro lado,
más cálido y sin nube, a un valle que se tiñe pardo.

Entrada: `entrada` (el punto del mar donde arranca el aire), `rumbo_grados` (DE DÓNDE viene el viento, brújula: 0 = norte,
90 = este, 45 = del nordeste), `cresta_1`…`cresta_4` (polilíneas [[lon, lat], …] de las crestas, en el orden en que se
nombran), `nombres` (sus nombres, mismo orden), `valle` (polígono [[lon, lat], …]), `ancho_km` (el ancho de la corriente).

Resuelta (km de la escena): {dir: [dx, dy] (hacia donde va el aire), entrada: [x, y], carriles: [{cadena, cruce, llega}],
s_fin, crestas: [{cadena, largo_km, nombre}], valle: [x0, y0, x1, y1, …], valle_s: [s0, s1], nubes: [[x, y, s, r, lluvia,
cresta]], bandas: [{cresta, ancho_km}], y los números de estilo}. `s` = distancia a lo largo del viento desde la entrada:
el frente del aire avanza en s y todo (nube, lluvia, tinte del valle) aparece cuando el frente lo alcanza.

Publica SUS LUGARES (`_lugares`): «mar» (la entrada), «cumbre-<n>» (el medio de cada cresta, n desde 1) y «valle» (el
centroide del polígono); sus partes con volumen en `_cosas` (las crestas, las nubes y el valle). `elemento` da la cresta
más cercana a un lugar (resaltar con `elemento: "<id>.cumbre-2"` enciende esa cresta)."""
import math

import maqueta_escena as ME

PASO_CARRIL = 1.5   # km entre puntos de un carril de aire
PASO_CRESTA = 0.8   # km de la curva suave de una cresta


def _h(i, k, sem):
    v = math.sin(i * 127.1 + k * 311.7 + sem * 74.7) * 43758.5453
    return v - math.floor(v)


def _cruza(a, b, c, d):
    """¿El segmento ab cruza el segmento cd? → u en ab (0–1) o None."""
    rx, ry, sx, sy = b[0] - a[0], b[1] - a[1], d[0] - c[0], d[1] - c[1]
    den = rx * sy - ry * sx
    if abs(den) < 1e-12:
        return None
    u = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / den
    v = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / den
    return u if 0 <= u <= 1 and 0 <= v <= 1 else None


def _dentro(x, y, pol):
    c, n = False, len(pol)
    for i in range(n):
        (x1, y1), (x2, y2) = pol[i], pol[(i + 1) % n]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


def _crestas(p):
    return [(k, p["cresta_%d" % k]) for k in range(1, 5) if p.get("cresta_%d" % k)]


def resolver(p, X, que):
    M3, S = X.m3, X.S
    if getattr(S, "escala", "pais") != "pais":
        raise M3.Falla("M3D2", "%s: «sombralluvia» es de escala pais (km sobre el relieve del set)" % que)
    e = X.lugar(p["entrada"], "%s → entrada" % que)
    ex, ey = e["x"], e["y"]
    b = math.radians(float(p.get("rumbo_grados", 45)))
    dx, dy = -math.sin(b), -math.cos(b)                 # el aire VA hacia el lado opuesto de donde viene
    px, py = -dy, dx
    proj = lambda x, y: (x - ex) * dx + (y - ey) * dy
    nombres = p.get("nombres") or []
    crs = _crestas(p)
    if not crs:
        raise M3.Falla("M3D2", "%s: una sombra de lluvia necesita al menos una cresta (`cresta_1`: [[lon, lat], …])" % que)
    crestas = []
    for j, (k, pts) in enumerate(crs):
        ln = [S.xy(q[0], q[1]) for q in pts]
        if not all(S.dentro(x, y) for x, y in ln):
            raise M3.Falla("M3D2", "%s: `cresta_%d` tiene puntos fuera de la caja del set %s" % (que, k, S.id))
        if len(ln) >= 3:
            ln = M3.suavizar(ln, PASO_CRESTA)
        cad, s = [], 0.0
        for i, (x, y) in enumerate(ln):
            if i:
                s += math.hypot(x - ln[i - 1][0], y - ln[i - 1][1])
            cad.append([round(x, 3), round(y, 3), round(s, 3), 0])
        cad[-1][3] = 1
        crestas.append({"cadena": cad, "largo_km": round(s, 3),
                        "nombre": nombres[j] if j < len(nombres) and nombres[j] else "Cresta %d" % (j + 1)})
    valle = [S.xy(q[0], q[1]) for q in p["valle"]]
    if not all(S.dentro(x, y) for x, y in valle):
        raise M3.Falla("M3D2", "%s: el `valle` tiene puntos fuera de la caja del set %s" % (que, S.id))
    vs = [proj(x, y) for x, y in valle]
    if min(vs) < 0:
        raise M3.Falla("M3D2", "%s: el valle queda antes de la entrada del aire (contra el viento): revisa `rumbo_grados` "
                       "(de dónde VIENE el viento; 45 = del nordeste)" % que)
    s_fin = max(vs) + 12.0
    W = float(p.get("ancho_km", 80))
    dens = float(p.get("densidad", 0.6))
    n = max(3, int(round(3 + 8 * dens)))
    sem = int(p.get("semilla", 1))
    s_med = sorted(proj(q[0], q[1]) for c in crestas for q in c["cadena"])
    s_med = s_med[len(s_med) // 2]
    carriles = []
    for i in range(n):
        off = (i / (n - 1) - 0.5) * W + (_h(i, 1, sem) - 0.5) * 0.25 * W / (n - 1)
        x0, y0 = ex + px * off, ey + py * off
        k = int(math.ceil(s_fin / PASO_CARRIL))
        cad = []
        for j in range(k + 1):
            s = s_fin * j / k
            x, y = x0 + dx * s, y0 + dy * s
            if S.dentro(x, y):
                cad.append([round(x, 3), round(y, 3), round(s, 3), 0])
        if len(cad) < 4:
            continue
        cad[-1][3] = 1
        cruce = None
        for a, bq in zip(cad, cad[1:]):
            for c in crestas:
                for c0, c1 in zip(c["cadena"], c["cadena"][1:]):
                    u = _cruza(a, bq, c0, c1)
                    if u is not None:
                        sc = a[2] + (bq[2] - a[2]) * u
                        cruce = sc if cruce is None else min(cruce, sc)
            if cruce is not None:
                break
        llega = next((q[2] for q in cad if _dentro(q[0], q[1], valle)), None)
        carriles.append({"cadena": cad, "cruce": round(cruce if cruce is not None else s_med, 2),
                         "llega": round(llega if llega is not None else min(vs), 2)})
    if len(carriles) < 2:
        raise M3.Falla("M3D2", "%s: la corriente de aire cae fuera de la caja del set %s" % (que, S.id))
    # las nubes: grupos del lado del viento de cada cresta (cuántos: `nubes`; cuáles llueven: `lluvia`, nunca parejo)
    fn, fl = float(p.get("nubes", 0.8)), float(p.get("lluvia", 0.7))
    nubes, ci = [], 0
    for j, c in enumerate(crestas):
        paso = max(3.5, c["largo_km"] / 16)
        m = max(2, int(c["largo_km"] / paso))
        for q in range(m + 1):
            ci += 1
            if _h(ci, 2, sem) > 0.3 + 0.7 * fn:
                continue
            x, y = M3.punto_en_s([r[:3] for r in c["cadena"]], c["largo_km"] * (q + 0.5 * (_h(ci, 3, sem) - 0.5)) / m)[:2]
            atras = 1.5 + 5.0 * _h(ci, 4, sem)
            x, y = x - dx * atras + px * 2 * (_h(ci, 5, sem) - 0.5), y - dy * atras + py * 2 * (_h(ci, 5, sem) - 0.5)
            if not S.dentro(x, y):
                continue
            r = 2.2 + 2.2 * _h(ci, 6, sem)
            llueve = 1 if _h(ci, 7, sem) < 0.2 + 0.7 * fl else 0
            nubes.append([round(x, 3), round(y, 3), round(proj(x, y), 2), round(r, 2), llueve, j])
    cx = sum(x for x, _ in valle) / len(valle)
    cy = sum(y for _, y in valle) / len(valle)
    lug = {"mar": {"x": round(ex, 3), "y": round(ey, 3), "nombre": "El mar", "peso": 0.5},
           "valle": {"x": round(cx, 3), "y": round(cy, 3), "nombre": "Valle", "peso": 0.6}}
    cosas = [ME.cosas_pieza("valle seco", cx, cy, (max(x for x, _ in valle) - min(x for x, _ in valle)) * 1000,
                            (max(y for _, y in valle) - min(y for _, y in valle)) * 1000, 200)]
    for j, c in enumerate(crestas):
        mx, my = M3.punto_en_s([r[:3] for r in c["cadena"]], c["largo_km"] / 2)[:2]
        lug["cumbre-%d" % (j + 1)] = {"x": round(mx, 3), "y": round(my, 3), "nombre": c["nombre"], "peso": 0.7}
        a, z = c["cadena"][0], c["cadena"][-1]
        L = math.hypot(z[0] - a[0], z[1] - a[1]) or 1
        cosas.append(ME.cosas_pieza("cresta", mx, my, c["largo_km"] * 1000, 6000, 1500, (z[0] - a[0]) / L, (z[1] - a[1]) / L))
    for nb in nubes:
        cosas.append(ME.cosas_pieza("nube", nb[0], nb[1], nb[3] * 2000, nb[3] * 2000, 1500))
    flat = []
    for x, y in valle:
        flat += [round(x, 3), round(y, 3)]
    return {"dir": [round(dx, 5), round(dy, 5)], "entrada": [round(ex, 3), round(ey, 3)], "carriles": carriles,
            "s_fin": round(s_fin, 2), "crestas": crestas, "valle": flat, "valle_s": [round(min(vs), 2), round(max(vs), 2)],
            "nubes": nubes, "ancho_km": W, "densidad": dens, "nubes_k": fn, "lluvia_k": fl,
            "tono_valle": p.get("tono_valle", "pardo"), "estado_inicial": p.get("estado_inicial", "vacio"),
            "corre_desde": p.get("corre_desde"), "corre_hasta": p.get("corre_hasta"), "semilla": sem,
            "_lugares": lug, "_cosas": cosas}


def elemento(pz, x, y):
    """La cresta más cercana a (x, y): su índice en pz["crestas"] (la enciende `resaltar` con `elemento`)."""
    return min(range(len(pz["crestas"])),
               key=lambda i: min(math.hypot(q[0] - x, q[1] - y) for q in pz["crestas"][i]["cadena"]))


def tramos(pz):
    return [[(q[0], q[1], bool(q[3])) for q in c["cadena"]] for c in pz["crestas"]]


def centro(pz, G):
    pts = [G["m3"].punto_en_s([r[:3] for r in c["cadena"]], c["largo_km"] / 2)[:2] for c in pz["crestas"]]
    v = pz["valle"]
    pts.append((sum(v[0::2]) / (len(v) // 2), sum(v[1::2]) / (len(v) // 2)))
    return (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))
