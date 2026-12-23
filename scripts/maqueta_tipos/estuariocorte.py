"""Pieza «estuariocorte»: el corte longitudinal genérico (esquema, no a escala, sin lugar real) de un lago de tierras bajas
unido al mar por un río largo. Centrado en `lugar` y orientado por `rumbo` (s: del río que entra al mar; v: de la CARA
del corte, que pasa por el eje del agua, hacia el fondo del bloque). Todo en METROS de maqueta × `tamano`; z es la altura
sobre el nivel del mar.

- EL PERFIL (s de 0 a ST): el río que entra y su DELTA bajo de humedal, el LAGO de fondo plano con la superficie apenas
  sobre el nivel del mar, la SALIDA del lago, el ESTRECHO hondo, el ENSANCHE somero, el tramo bajo, la BOCA y el MAR.
- `tramo` corta el bloque: lago (del río que entra a la salida y el arranque del estrecho), rio (del final del lago al
  mar) o todo.
- LAS DOS AGUAS: la capa dulce arriba (de grosor HF bajo la superficie) y la CUÑA de agua de mar pegada al fondo, desde
  el mar hasta su punta: con `cuna` = 1 la punta toca la salida del lago y no entra; con 0 solo queda sal en la boca. La
  crecida la empuja hacia la boca (cuña efectiva = cuna × (1 − crecida)) y sube el agua aguas arriba de la salida.
- `margen_oeste` (0–1) alarga el bloque hacia el oeste, aguas arriba del canto del tramo (hasta LO_MAX m): el río que
  entra sigue y, a sus lados, el humedal con charcas y el bosque inundable. `ribera_alta` (0–1) alarga el bloque hacia el
  fondo (hasta LB_MAX m detrás de la orilla de atrás) con la ribera que sube en lomas bajas cubiertas de selva: llena lo
  que en cuadro queda arriba del corte. Con los dos en 0, el bloque de siempre.
- PUBLICA su relieve (`_alturas`: la tapa del bloque, el agua a ras) y sus lugares (con `lev`): rio-entra, lago,
  fondo-lago, nivel-mar, salida, ensanche, boca, mar, capa-dulce, cuna, cuna-punta y haloclina (los que caen dentro del
  tramo), delta (el humedal entre los canales) y, con margen_oeste o ribera_alta, humedal-oeste y ribera. Con eventos
  `fase` de nombre «cuna» o «crecida», cuna, cuna-punta y haloclina cambian con t (tramos).
- `lev` es lo que el lugar queda SOBRE el relieve publicado en su punto (el motor pone el lugar en altura(x, y) + lev): en
  la cara del corte es negativo (bajo la tapa, a su profundidad); en el agua o la tierra, 0. Los lugares de la cara van
  0.6 m dentro del bloque, para que su relieve no caiga en el canto del polígono.
La misma cuenta vive en video/maqueta/piezas/estuariocorte.js.
Desde b2 (2026-12-18) publica también entrada (la boca del río en el lago) y orilla (la orilla de enfrente del lago).
Resuelta: {x, y, rumbo, tamano, tramo, cuna, fluir, nivel, renovar, crecida, selva, semilla, margen_oeste, ribera_alta,
aves_delta, flotantes, tono_dulce, cauce_entrada, peso_bloque}.
Desde b3 (2026-12-18): `cauce_entrada` ensancha el río que entra (el mismo `ancho` aquí y en el .js); rio-entra y entrada
quedan sobre el cauce visible y capa-dulce, en el centro de la capa dulce sobre la cuña (sigue a cuna y crecida).
Desde b4 (2026-12-18): con `cauce_entrada` el cauce es más ancho (CAU_M 60, el mismo en el .js) y se ve abierto (el .js
despeja los árboles de su orilla y pinta sus rayas de corriente); publica cauce (sobre el agua, a media distancia del
delta) y delta-boca (la boca del cauce en el lago, sobre el agua: para la marca del río)."""
import math

from maqueta_tipos import _relieve as RL

ST, WV, D, HF = 1000.0, 220.0, 100.0, 12.0
LO_MAX, LB_MAX, HB_MAX = 400.0, 650.0, 60.0
VC = 0.6
S_LAGO0, S_SALIDA, S_ENS0, S_ENS1, S_BOCA = 160.0, 440.0, 575.0, 725.0, 840.0
TRAMOS = {"lago": (0.0, 520.0), "rio": (400.0, 1000.0), "todo": (0.0, 1000.0)}
NUDOS = [(0, -7), (60, -7), (130, -5), (165, -9), (215, -42), (395, -42), (430, -38), (470, -58), (560, -58), (600, -20),
         (700, -20), (740, -30), (830, -30), (870, -38), (1000, -75)]
NOMBRES = {"rio-entra": "Río que entra", "lago": "Lago", "fondo-lago": "Fondo del lago", "nivel-mar": "Nivel del mar",
           "salida": "Salida del lago", "ensanche": "Ensanche", "boca": "Boca", "mar": "Mar", "capa-dulce": "Agua dulce",
           "cuna": "Cuña de agua de mar", "cuna-punta": "Punta de la cuña", "haloclina": "Haloclina",
           "delta": "Delta (humedal)", "entrada": "Entrada del río", "cauce": "Cauce del río", "delta-boca": "Boca del río", "orilla": "Orilla del lago", "humedal-oeste": "Humedal y bosque inundable", "ribera": "Ribera"}


def liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


def fondo(s, ph):
    """La z del lecho en el eje (la cara del corte)."""
    z = NUDOS[-1][1] if s > NUDOS[0][0] else NUDOS[0][1]
    for (a, za), (b, zb) in zip(NUDOS, NUDOS[1:]):
        if a <= s <= b:
            z = za + (zb - za) * liso(0, 1, (s - a) / (b - a))
            break
    lago = liso(S_LAGO0 + 40, S_LAGO0 + 60, s) * (1 - liso(S_SALIDA - 50, S_SALIDA - 30, s))
    return z + 0.9 * math.sin(s / 17 + ph) * (1 - lago)


def sup(s):
    """La z de la superficie del agua (sin crecida): el lago apenas sobre el mar; baja a 0 en la boca."""
    if s < S_LAGO0:
        return 3 + 1.6 * (1 - liso(0, S_LAGO0, s))
    if s <= S_SALIDA:
        return 3.0
    return 3 * (1 - liso(S_SALIDA, S_BOCA + 20, s))


def subida(s, c):
    return c * 4 * (1 - liso(S_SALIDA - 20, S_BOCA, s))


CAU_M = 60.0


def rio_extra(s, cau):
    """cauce_entrada: lo que se ensancha el río que entra hasta el lago (de la cara a su orilla)."""
    return cau * CAU_M * (1 - liso(150, 190, s)) if cau > 0 else 0.0


def rio_ancho(s, ph, cau=0.0):
    """El cauce del río que entra (sin el lago), de la cara a su orilla."""
    return 11 + 3 * math.sin(s / 37 + ph) + rio_extra(s, cau)


def ancho(s, ph, cau=0.0):
    """Del eje (la cara) a la orilla, en v."""
    a = rio_ancho(s, ph, cau)
    if 150 < s < 450:
        e = 1 - ((s - 300) / 148) ** 2
        if e > 0:
            a = max(a, 190 * e ** 0.4 + 8 * math.sin(s / 23 + ph) * e)
    if S_ENS0 < s < S_ENS1:
        f = math.sin(math.pi * (s - S_ENS0) / (S_ENS1 - S_ENS0))
        a = max(a, 12 + 100 * f ** 1.2 + 6 * math.sin(s / 29 + ph) * f)
    return max(a, (WV + 60) * liso(S_BOCA - 5, S_BOCA + 50, s))


def delta(s):
    return liso(40, 70, s) * (1 - liso(170, 200, s))


def humedal(s, ex=None):
    """El humedal: el delta y, con margen_oeste, el que sigue aguas arriba."""
    d = delta(s)
    return max(d, 1 - liso(35, 65, s)) if ex and ex.get("lo", 0) > 0 else d


def charca(s, v, ph):
    return max(0.0, math.sin(s / 27 + ph) * math.sin(v / 19 + 1.3 * ph) - 0.3)


def extension(r):
    """Lo que se alarga el bloque (metros de maqueta, sin tamano): lo (al oeste), lb (al fondo), hb (lo que suben las
    lomas del fondo)."""
    mo = max(0.0, min(1.0, float(r.get("margen_oeste", 0) or 0)))
    ra = max(0.0, min(1.0, float(r.get("ribera_alta", 0) or 0)))
    cau = max(0.0, min(1.0, float(r.get("cauce_entrada", 0) or 0)))
    return {"lo": LO_MAX * mo, "lb": LB_MAX * ra, "hb": HB_MAX * ra, "cau": cau}


def vcanal(s, k, ph):
    return (s - 60) * (0.35, 0.85, 1.5)[k] + 4 * math.sin(s / 19 + k + ph)


def suelo(s, v, ph, ex=None):
    """La z del terreno (lecho bajo el agua, tierra fuera de ella) en (s, v). `ex` (extension()): el humedal del oeste
    con sus charcas y las lomas de la ribera de atrás; sin él, el de siempre."""
    W, zs, zb = ancho(s, ph, (ex or {}).get("cau", 0.0)), sup(s), fondo(s, ph)
    if v < W:
        return zb + (zs - 1.2 - zb) * (v / W) ** 2.2
    d, dc = v - W, delta(s)
    dl = humedal(s, ex)
    zl = zs + 1.6 + 3.5 * liso(0, 45, d) + 1.2 * math.sin(s / 41 + ph) * math.sin(v / 33)
    zd = zs + 0.5 + 0.3 * math.sin(s / 13 + v / 17)
    if dl > dc:
        zd -= (dl - dc) * 2.2 * charca(s, v, ph)
    z = zl + (zd - zl) * dl
    z = (zs - 1.2) + (z - (zs - 1.2)) * liso(0, 6, d)
    if dc > 0:
        for k in range(3):
            z -= dc * 3.2 * math.exp(-((v - vcanal(s, k, ph)) / 3.2) ** 2)
    if ex and ex.get("lb", 0) > 0 and v > WV:
        z += ex["hb"] * liso(WV + 30, WV + 0.85 * ex["lb"], v) * (0.7 + 0.3 * math.sin(s / 110 + ph))
    return z


def s_punta(cuna, crecida):
    ce = max(0.0, min(1.0, cuna)) * (1 - max(0.0, min(1.0, crecida)))
    return S_BOCA - 25 - (S_BOCA - 25 - S_SALIDA) * ce


def interfaz(s, sp, ph, c):
    """La z de la haloclina (techo de la cuña) en s, o None donde no hay cuña."""
    zt = sup(s) + subida(s, c)
    if s >= S_BOCA:
        return zt - HF * (1 - 0.85 * liso(S_BOCA + 10, ST, s))
    if s <= sp:
        return None
    q = (S_BOCA - s) / (S_BOCA - sp)
    top = zt - HF
    return top - (top - fondo(s, ph)) * q ** 2.2


def _geo(r, X):
    S = X.S
    um = float(getattr(S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    sa, sb = TRAMOS[r["tramo"]]
    sc = (sa + sb) / 2

    def mundo(s, v):
        u, v = s - sc, v - WV / 2
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    def local(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        return dx * ux + dy * uy + sc, -dx * uy + dy * ux + WV / 2

    return k, sa, sb, mundo, local


def _campo(r, X):
    """El relieve de la pieza (la tapa del bloque, con el agua a ras), sobre todo lo que se dibuja."""
    k, sa, sb, mundo, local = _geo(r, X)
    ex = extension(r)
    ph, c0 = fase(r["semilla"]), r["crecida"]
    s0, vb = sa - ex["lo"], WV + ex["lb"]
    esq = [mundo(s0, 0), mundo(sb, 0), mundo(sb, vb), mundo(s0, vb)]
    xs, ys = [c[0] for c in esq], [c[1] for c in esq]
    pol = [c for e in esq for c in e]

    def f(x, y):
        s, v = local(x, y)
        if s < s0 - 1 or s > sb + 1 or v < -1 or v > vb + 1:
            return 0.0
        return (D - 0.8 + max(suelo(s, v, ph, ex), sup(s) + subida(s, c0))) * k

    nx = int(round(120 * (sb - s0) / (sb - sa))) + 1
    ny = int(round(40 * vb / WV)) + 1
    return RL.malla([min(xs), min(ys), max(xs), max(ys)], nx, ny, f, pol)


def _lev(campo, x, y, zabs):
    """Lo que el lugar queda sobre el relieve publicado (el motor lo pone en altura(x, y) + lev)."""
    return round(zabs - RL.en([campo], x, y), 2)


def _cuna_lugares(r, mundo, k, sa, sb, cuna, crecida, campo):
    ph = fase(r["semilla"])
    sp = s_punta(cuna, crecida)
    out = {}
    sh = S_BOCA - 0.35 * (S_BOCA - sp)
    sm = S_BOCA - 0.55 * (S_BOCA - sp)
    sd = sp + 0.3 * (S_BOCA - sp)
    zd = sup(sd) + subida(sd, crecida)
    zid = interfaz(sd, sp, ph, crecida)
    for i, s, z in (("capa-dulce", sd, None if zid is None else zd - 0.45 * (zd - zid)),
                    ("haloclina", sh, interfaz(sh, sp, ph, crecida)),
                    ("cuna", sm, (fondo(sm, ph) + interfaz(sm, sp, ph, crecida)) / 2),
                    ("cuna-punta", sp + 2, fondo(sp + 2, ph) + 1.0)):
        if sa <= s <= sb and z is not None:
            x, y = mundo(s, VC)
            out[i] = {"x": round(x, 2), "y": round(y, 2), "lev": _lev(campo, x, y, (D - 0.8 + z) * k)}
    return out


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "tramo": str(p["tramo"]), "cuna": float(p["cuna"]), "fluir": float(p["fluir"]), "nivel": float(p["nivel"]),
         "renovar": float(p["renovar"]), "crecida": float(p["crecida"]), "selva": float(p["selva"]),
         "semilla": int(p["semilla"]), "margen_oeste": float(p.get("margen_oeste", 0) or 0),
         "ribera_alta": float(p.get("ribera_alta", 0) or 0),
         "aves_delta": int(p.get("aves_delta", 12) if p.get("aves_delta") is not None else 12),
         "flotantes": float(p.get("flotantes", 0.6) if p.get("flotantes") is not None else 0.6),
         "tono_dulce": float(p.get("tono_dulce", 0.7) if p.get("tono_dulce") is not None else 0.7),
         "cauce_entrada": float(p.get("cauce_entrada", 0) or 0),
         "peso_bloque": float(p.get("peso_bloque", 0.5) if p.get("peso_bloque") is not None else 0.5)}
    if r["tramo"] not in TRAMOS:
        r["tramo"] = "todo"
    k, sa, sb, mundo, local = _geo(r, X)
    ph = fase(r["semilla"])
    ex = extension(r)
    campo = _campo(r, X)
    r["_alturas"] = [campo]
    # (s, v, z, peso, desde, hasta): z = la altura del lugar sobre el nivel del mar (None: sobre el terreno)
    s0 = sa - ex["lo"]
    cau = ex["cau"]
    v_rio = max(VC, 0.5 * rio_ancho(60.0, ph, cau))
    sitios = {"rio-entra": (60.0, v_rio, sup(60.0), 0.5), "lago": (300.0, 60.0, sup(300.0), 0.8),
              "fondo-lago": (300.0, VC, fondo(300.0, ph), 0.6), "nivel-mar": (300.0 if r["tramo"] != "rio" else 470.0, VC, 0.0, 0.6),
              "salida": (S_SALIDA, VC, sup(S_SALIDA), 0.7), "ensanche": (650.0, 30.0, sup(650.0), 0.7),
              "boca": (S_BOCA, VC, 0.0, 0.7), "mar": (930.0, VC, 0.0, 0.6)}
    # b2: la entrada del río al lago (la boca del cauce, sobre el agua) y la orilla de enfrente (la franja mojada)
    sitios["entrada"] = (S_LAGO0 + 6.0, max(8.0, 0.5 * rio_ancho(S_LAGO0, ph, cau)), sup(S_LAGO0 + 6.0), 0.7)
    sitios["orilla"] = (300.0, ancho(300.0, ph) + 3.0, None, 0.6)
    lim = {i: (sa, sb) for i in sitios}
    sitios["delta"] = (110.0, 30.0, None, 0.7)
    lim["delta"] = (s0, sb)
    # b4: el cauce que entra (sobre su agua, a media distancia del delta) y su boca en el lago (para la marca del río)
    s_c = 95.0
    sitios["cauce"] = (s_c, max(4.0, 0.5 * rio_ancho(s_c, ph, cau)), sup(s_c), 0.7)
    lim["cauce"] = (s0, sb)
    sitios["delta-boca"] = (S_LAGO0 - 8.0, max(4.0, 0.5 * rio_ancho(S_LAGO0 - 8.0, ph, cau)), sup(S_LAGO0 - 8.0), 0.7)
    lim["delta-boca"] = (sa, sb)
    if ex["lo"] > 0:
        sitios["humedal-oeste"] = (sa - ex["lo"] * 0.45, 48.0, None, 0.6)
        lim["humedal-oeste"] = (s0, sb)
    if ex["lb"] > 0:
        sitios["ribera"] = ((max(s0, sa) + sb) / 2, WV + 0.3 * ex["lb"], None, 0.5)
        lim["ribera"] = (s0, sb)
    r["_lugares"] = {}
    for i, (s, v, z, peso) in sitios.items():
        if not (lim[i][0] <= s <= lim[i][1]):
            continue
        x, y = mundo(s, v)
        if z is None:
            z = max(suelo(s, v, ph, ex), sup(s) + subida(s, r["crecida"]))
        r["_lugares"][i] = {"nombre": NOMBRES[i], "x": round(x, 2), "y": round(y, 2), "peso": peso,
                            "lev": _lev(campo, x, y, (D - 0.8 + z) * k)}
    for i, l2 in _cuna_lugares(r, mundo, k, sa, sb, r["cuna"], r["crecida"], campo).items():
        r["_lugares"][i] = {"nombre": NOMBRES[i], "peso": 0.6 if i == "capa-dulce" else 0.7, **l2}
    if "capa-dulce" not in r["_lugares"] and sa <= 510.0 <= sb:
        # sin cuña dentro del tramo (tramo lago): el de siempre, la columna dulce bajo la superficie
        x, y = mundo(510.0, VC)
        r["_lugares"]["capa-dulce"] = {"nombre": NOMBRES["capa-dulce"], "x": round(x, 2), "y": round(y, 2), "peso": 0.6,
                                       "lev": _lev(campo, x, y, (D - 0.8 + sup(510.0) - HF / 2) * k)}
    return r


def con_eventos(lista, eventos, X):
    """Cuna, cuna-punta y haloclina siguen a los eventos `fase` de nombre «cuna» o «crecida» de la pieza: un tramo por
    evento, desde que termina (con `a`, el valor al que llega)."""
    out = {}
    for pz in lista:
        evs = sorted((e for e in eventos if e.get("tipo") == "fase" and e.get("pieza") == pz["id"]
                      and e.get("nombre") in ("cuna", "crecida")), key=lambda e: float(e.get("t", 0)))
        if not evs:
            continue
        k, sa, sb, mundo, _ = _geo(pz, X)
        campo = (pz.get("_alturas") or [None])[0] or _campo(pz, X)
        val = {"cuna": pz["cuna"], "crecida": pz["crecida"]}
        cortes = [(0.0, dict(val))]
        for e in evs:
            val[e["nombre"]] = float(e.get("a", 1))
            cortes.append((float(e.get("t", 0)) + float(e.get("dur", 0) or 0), dict(val)))
        tramos = {}
        for t0, vv in cortes:
            for i, l2 in _cuna_lugares(pz, mundo, k, sa, sb, vv["cuna"], vv["crecida"], campo).items():
                tramos.setdefault(i, []).append({"desde_t": round(t0, 3), "x": l2["x"], "y": l2["y"], "lev": l2["lev"]})
        out[pz["id"]] = {i: {"tramos": tr, "nombre": NOMBRES[i], "peso": 0.6 if i == "capa-dulce" else 0.7, "lev": tr[0]["lev"]}
                         for i, tr in tramos.items()}
    return out


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (del río al mar)."""
    k = pz.get("tamano", 1)
    sa, sb = TRAMOS.get(pz.get("tramo", "todo"), TRAMOS["todo"])
    return (sb - sa) / 2 * k, WV / 2 * k, math.radians(pz.get("rumbo", 0))
