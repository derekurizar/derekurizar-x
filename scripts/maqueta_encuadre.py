"""EL ENCUADRE de la maqueta 3D (m586): calcula una clave de cámara en vez de probarla a ciegas contra el gate, y dice
por cuánto pasa o falla cada gate que depende de la cámara. Lo llama `video3d.py encuadre` (no es un comando ni un gate).

    partes(M3, m)                    los tramos de una maqueta (o ella sola) como maquetas de un mundo
    revisar_tramo(M3, sub)           los gates DE VERDAD del tramo en 9:16 y 4:5 (resolver + gates_formato)
    medir(M3, R, a, b, idx)          las medidas de la ventana [a, b] del tramo, una fila por cosa que mide un gate
    sujetos(M3, R, refs, t)          a qué hay que mirar: lugares, piezas, actores o [x, y] → puntos del mundo
    proponer(M3, m, marca, …)        candidatas de la clave marcada, cada una revisada con los gates de verdad

Una sola verdad: la cámara y la proyección son `camara_en`, `ojo_de`, `proyector` y `velocidades_camara` (M3D3) de
maqueta3d.py —con `oficio` ≥ 2 (m596) la cámara continua: la clave propuesta es un PUNTO DE PASO por el que la cámara
pasa sin detenerse y su vuelo se mide con las vecinas—; las cajas de la capa,
`caja_tarjeta`, `banda_titular`, `caja_cifra` y `se_pisan`; lo que hay en el mundo, `cosas`, `_rect`, `muestra`,
`zona_libre` y `fuera_del_mundo` de maqueta_escena.py. El VEREDICTO de una candidata lo dan los gates de verdad sobre el
tramo ya resuelto con ella; las medidas de aquí repiten la cuenta de cada gate solo para decir POR CUÁNTO (y
scripts/pruebas/encuadre.py comprueba que no se separan del gate). `tapado` (cuánto del sujeto queda detrás de otra cosa o
del relieve) usa el MISMO rayo que M3D18 y M3D20 (m610: maqueta_escena.tapan, tapa): una sola implementación.

Las claves del guion llevan `_enc: ["camara", escena, índice]` cuando las marca `video3d.py encuadre`
(video3d_probar.marcar): así se sabe qué clave de la maqueta (o cuáles: un tramo repite su primera clave al abrir) nació
de cada clave del guion. Python stdlib.
"""
import math
import re

import encargo3d as EN3

FORMATOS = ("9:16", "4:5")   # un encargo mide en los suyos: EN3.formatos_m(maqueta)
ENCUADRE = ("mira", "azimut", "elevacion", "dist_km", "dist_m", "mira_lev_m", "mira_lev_km", "fov", "cenital")
LLENOS = (0.78, 0.55)          # cuánto de la zona libre ocupa lo que se mira: «lleno» y «con aire»
GIROS = (0, 15, -15, 30, -30, 45, -45, 60, -60, 90, -90, 135, -135, 180)
GIROS_LIBRE = (0, 15, -15, 30, -30, 45, -45, 60, -60)   # sin --ver ni --desde: solo arreglar
CABECEOS = (0, 6, -6, 12, -12, 20)
ZOOMS = (1.0, 1.15, 1.33, 1.55, 1.8, 0.87, 0.75)        # … la distancia de hoy y unas cuantas alrededor
LADOS = {"sur": 0.0, "este": 90.0, "norte": 180.0, "oeste": -90.0, "sureste": 45.0, "suroeste": -45.0, "noreste": 135.0, "noroeste": -135.0}
A_VERIFICAR = 8                # cuántas candidatas pasan por los gates de verdad
DEFECTO_DIST = {"pais": 160.0, "ciudad": 600.0, "esquema": 70.0}
TALLAS = {"de cerca": 0, "llena el cuadro": 0, "a media distancia": 1, "con aire": 1, "con lo que la escena nombra en cuadro": 2, "a la distancia de hoy": 3}
SUELTO = ("M3D9", "M3D16", "M3D17", "M3D19")   # un mundo suelto (sin guion: ni gancho, ni eventos, ni voz) no se mide por lo que aún no tiene


class Error(Exception):
    pass


# ---------- la maqueta por tramos ----------
def partes(M3, m):
    """[(info, sub)]: cada tramo como maqueta de un mundo con tiempos locales (TR.partir), o la maqueta sola."""
    if M3.TR.es_tramos(m):
        return M3.TR.partir(m)
    d = float(m.get("duracion_s", 0) or 0)
    return [({"n": 0, "id": "único", "mundo": "mundo", "desde": 0.0, "hasta": d, "off": 0.0, "dur": d}, m)]


def listas_camara(m):
    return [tr.get("camara") or [] for tr in m["tramos"]] if isinstance(m.get("tramos"), list) else [m.get("camara") or []]


def con_clave(m, marca, campos):
    """Copia de la maqueta con el encuadre `campos` en cada clave que nació de la clave `marca` del guion (solo se copian
    las listas de cámara: los mundos se comparten)."""
    m2 = dict(m)
    cambia = lambda l: [dict({k: v for k, v in c.items() if k not in ENCUADRE}, **campos) if c.get("_enc") == marca else c for c in l]   # noqa: E731
    if isinstance(m.get("tramos"), list):
        m2["tramos"] = [dict(tr, camara=cambia(tr.get("camara") or [])) for tr in m["tramos"]]
    else:
        m2["camara"] = cambia(m.get("camara") or [])
    return m2


def donde(M3, m, marca):
    """(n del tramo, info, sub, índices de la clave marcada en sub["camara"]) del PRIMER tramo que la tiene."""
    for info, sub in partes(M3, m):
        idx = [j for j, c in enumerate(sub.get("camara") or []) if c.get("_enc") == marca]
        if idx:
            return info, sub, idx
    raise Error("la clave %s no llegó a la maqueta" % ":".join(map(str, marca)))


def revisar_tramo(M3, sub, sin=()):
    """Los gates de verdad del tramo en los dos formatos → ({formato: R}, [(gate, formato, mensaje)], [(gate, formato, aviso)]).
    Lo que no se puede resolver o medir sale como una falla más (nunca lanza). `sin`: gates que no cuentan (SUELTO)."""
    Rs, fallas, avisos = {}, [], []
    for f in EN3.formatos_m(sub):
        try:
            R = M3.resolver(sub, f, [])
            fallas += [(g, f, msg) for g, msg in M3.gates_formato(sub, R) if g not in sin]
        except M3.Falla as e:
            fallas.append((e.args[0], f, e.args[1]))
            continue
        except (KeyError, TypeError, ValueError, ZeroDivisionError) as e:
            fallas.append(("M3D1", f, "no se puede medir: %s (%s)" % (e, type(e).__name__)))
            continue
        R["_m"] = sub      # la maqueta del tramo como se escribió (de qué pieza es cada `mira`: lo usan las medidas de m610)
        Rs[f] = R
        avisos += [(x.split(" ", 1)[0], f, x.split(" ", 1)[1]) for x in (R.get("_avisos_escena") or []) + (R.get("_avisos_formato") or [])]
    return Rs, fallas, avisos


RE_FIJO = re.compile(r"«[^»]*»|\b(?:claves?|evento|anotación|escena|tramo) \d+(?: (?:a la|y la|y) \d+)?", re.I)


def sin_medidas(msg):
    """Un mensaje de gate sin sus MEDIDAS (porcentajes, segundos, px) pero con lo que dice de quién habla (lo citado entre
    «», «de la clave 4 a la 5», «evento 3»): la misma cosa medida en 9:16 y en 4:5, o antes y después, es el mismo texto; dos
    vuelos distintos, no."""
    fijos = []
    msg = RE_FIJO.sub(lambda mo: (fijos.append(mo.group(0)), "\x00%d\x00" % (len(fijos) - 1))[1], msg)
    msg = re.sub(r"-?\d[\d.,]*", "#", msg)
    return re.sub(r"\x00#\x00", lambda mo: fijos.pop(0), msg)


def firma(x):
    """Una falla o un aviso sin sus medidas ni su formato: la misma cosa medida dos veces es la misma firma."""
    return (x[0], sin_medidas(x[2])[:90])


# ---------- las medidas: la cuenta de cada gate, para decir por cuánto ----------
def _fila(gate, que, valor, texto, ok, umbral, nota=""):
    return {"gate": gate, "que": que, "valor": valor, "texto": texto, "ok": ok, "umbral": umbral, "nota": nota}


def _proy(M3, R, t):
    Z = R["zona"]
    return M3.proyector(M3.camara_en(R["camara"], t), Z["W"], Z["H"], Z["H"] / 2 - Z["centro_y"])


def velocidades(M3, cam, j):
    """M3D3 del vuelo de la clave resuelta j a la j + 1 → [(nombre, valor, tope)]: la cuenta de gates_formato
    (`M3.velocidades_camara`: con la curva de siempre el pico es π/2 veces la media; con la cámara continua de oficio ≥ 2,
    m596, el pico de su curva, que depende también de las claves vecinas: la clave del medio es un punto de paso)."""
    return M3.velocidades_camara(cam, j)


def marca_vista(M3, R, k):
    """M3D4 de una marca → (parte de su ventana en que se ve bien, el motivo que más la saca)."""
    Z = R["zona"]
    W, H = Z["W"], Z["H"]
    ok = tot = 0
    motivo = {}
    t = k["t"]
    while t < k["hasta"]:
        tot += 1
        p = _proy(M3, R, t)(k["x"], k["y"], k["z"])
        if p is None or not (Z["corte"] + 20 <= p[0] <= W - Z["corte"] - 20 and 0 <= p[1] <= H):
            motivo["el ancla sale del cuadro"] = motivo.get("el ancla sale del cuadro", 0) + 1
        elif M3.caja_tarjeta(R, k, p[0], p[1])[1] < M3.banda_titular(R, t):
            motivo["la tarjeta pisa el titular"] = motivo.get("la tarjeta pisa el titular", 0) + 1
        elif p[1] > Z["fin_marcas"]:
            motivo["el ancla cae en la banda del pie"] = motivo.get("el ancla cae en la banda del pie", 0) + 1
        else:
            ok += 1
        t += 0.1
    return (ok / float(tot) if tot else 1.0), (max(motivo, key=motivo.get) if motivo else "")


def marcas_pisan(M3, R, ka, kb):
    """M3D4 de dos marcas → parte del tiempo que comparten en que sus tarjetas se pisan (None si casi no coinciden)."""
    t0, t1 = max(ka["t"], kb["t"]), min(ka["hasta"], kb["hasta"])
    if t1 - t0 <= 0.3:
        return None
    pisa = tot = 0
    t = t0
    while t < t1:
        tot += 1
        pr = _proy(M3, R, t)
        pa, pb = pr(ka["x"], ka["y"], ka["z"]), pr(kb["x"], kb["y"], kb["z"])
        pisa += bool(pa and pb and M3.se_pisan(M3.caja_tarjeta(R, ka, *pa), M3.caja_tarjeta(R, kb, *pb)))
        t += 0.1
    return pisa / float(tot) if tot else 0.0


def cifra_tapa(M3, R, o, k):
    """M3D5 de una cifra y una marca → parte del tiempo que comparten en que la cifra tapa la marca (None si no coinciden)."""
    t0, t1 = max(k["t"], o.get("t", 0)), min(k["hasta"], o.get("hasta", 0))
    if t1 - t0 <= 0.2:
        return None
    caja = M3.caja_cifra(R, o)
    pisa = tot = 0
    t = t0
    while t < t1:
        tot += 1
        p = _proy(M3, R, t)(k["x"], k["y"], k["z"])
        pisa += bool(p and (M3.se_pisan(caja, M3.caja_tarjeta(R, k, *p)) or (caja[0] <= p[0] <= caja[2] and caja[1] <= p[1] <= caja[3])))
        t += 0.1
    return pisa / float(tot) if tot else 0.0


def _en_cuadro(R, p):
    Z = R["zona"]
    return p is not None and 0 <= p[0] <= Z["W"] and Z["sup"] <= p[1] <= (Z["H"] if R["pieza"] else Z["subs_y"])


def evento_visto(M3, R, e):
    """M3D6 de un evento → parte de sus 9 muestras en que al menos la mitad de sus puntos está en cámara (None: no se mide)."""
    rg = M3.reglas(e["tipo"])
    if not (rg and hasattr(rg, "puntos")):
        return None
    S, G, N, ok, hubo = R["_set"], {"R": R, "por_id": {p["id"]: p for p in R["piezas"]}, "m3": M3}, 9, 0, False
    for i in range(N):
        u = i / float(N - 1)
        pts = rg.puntos(e, u, G)
        if not pts:
            ok += 1
            continue
        hubo = True
        pr = _proy(M3, R, e["t"] + e["dur"] * u)
        ok += sum(1 for (x, y) in pts if _en_cuadro(R, pr(x, y, S.suelo(x, y) + 0.3))) >= max(1, math.ceil(len(pts) / 2.0))
    return ok / float(N) if hubo else None


def anotacion_vista(M3, R, o):
    """M3D4 de una anotación atada al 3D → parte de su ventana en que al menos la mitad de sus anclas está en cuadro."""
    rg = M3.reglas(o["tipo"])
    anc = rg.anclas(o) if rg and hasattr(rg, "anclas") else []
    if not anc:
        return None
    S, ok, tot, t = R["_set"], 0, 0, o["t"]
    while t < o["hasta"]:
        tot += 1
        pr, vistas = _proy(M3, R, t), 0
        for A in anc:
            x, y, _, _, vis = M3.MV.ancla_en(A, t, R["_moviles"])
            vistas += 1 if vis and _en_cuadro(R, pr(x, y, S.suelo(x, y) + (A.get("lev") or 0) + 0.3)) else 0
        ok += vistas >= max(1, math.ceil(len(anc) / 2.0))
        t += 0.1
    return ok / float(tot) if tot else 1.0


def despeje(M3, R, a, b):
    """M3D3: lo que le sobra al ojo sobre el suelo (unidades de la escena; negativo = se mete) en [a, b], y cuándo."""
    S, CF, peor = R["_set"], R["_set"].ficha["camara"], (float("inf"), a)
    for i in range(int(round((b - a) / 0.1)) + 1):
        t = a + i * 0.1
        ex, ey, ez = M3.ojo_de(M3.camara_en(R["camara"], t))
        if S.dentro(ex, ey):
            peor = min(peor, (ez - S.suelo(ex, ey) - CF["despeje"], t))
    return peor


def lectura(M3, R, ts):
    """M3D18 en esas muestras → {clave: (rango de lectura en m, muestras lejos, muestras fuera, de cuántas, distancia mín y máx
    de la cámara en m)}: la cosa con volumen más cercana a lo que la cámara mira (la misma elección del gate)."""
    U, um, out = M3.ESC.umbrales(), R["mundo"]["unidad_m"], {}
    for t in ts:
        cam = M3.camara_en(R["camara"], t)
        cs = [c for c in M3.ESC.cosas(M3, R, t) if c["h"] > 0 and c["dist"]]
        if not cs:
            continue
        c = min(cs, key=lambda c: math.hypot(c["x"] - cam["x"], c["y"] - cam["y"]) - max(c["l"], c["a"]) / 2)
        if math.hypot(c["x"] - cam["x"], c["y"] - cam["y"]) > max(c["l"], c["a"]):
            continue
        d = cam["dist"] * um
        r = out.setdefault(c["clave"], [tuple(c["dist"]), 0, 0, 0, d, d])
        r[3] += 1
        r[4], r[5] = min(r[4], d), max(r[5], d)
        if d > c["dist"][1] * M3.ESC.lejos_x(R, U):
            r[1] += 1
        elif d > c["dist"][1] or d < c["dist"][0]:
            r[2] += 1
    return out


def medir(M3, R, a, b, idx=()):
    """Las medidas de la ventana [a, b] (segundos del tramo) en el formato de R → filas {gate, que, valor, texto, ok, umbral}.
    `idx`: los índices de las claves de la escena en R["camara"] (los vuelos que las tocan entran en M3D3)."""
    S, cam, dur = R["_set"], R["camara"], R["dur"]
    um, unidad = R["mundo"]["unidad_m"], ("km" if R["mundo"]["escala"] == "pais" else "m")
    a, b = max(0.0, a), min(dur, b)
    out = []
    vivo = lambda o: o.get("hasta", 0) > a + 1e-6 and o.get("t", 0) < b - 1e-6   # noqa: E731
    pares = sorted({j for i in idx for j in (i - 1, i) if 0 <= j < len(cam) - 1})
    for j in pares:
        if cam[j + 1]["t"] <= cam[j]["t"] or all(cam[j][k] == cam[j + 1][k] for k in ("x", "y", "dist", "azimut", "elevacion")):
            continue   # la misma clave repetida (un tramo abre en su primera clave): no hay vuelo
        nombre, val, tope = max(velocidades(M3, cam, j), key=lambda x: x[1] / x[2])
        out.append(_fila("M3D3", "vuelo clave %d→%d (%.1f s)" % (j, j + 1, cam[j + 1]["t"] - cam[j]["t"]), val / tope, "%s %.2f" % (nombre, val), val <= tope * 1.001, "≤ %g" % tope))
    sobra, t_s = despeje(M3, R, a, b)
    if sobra != float("inf"):
        out.append(_fila("M3D3", "ojo sobre el suelo", sobra, "%+.1f %s" % (sobra * (1.0 if unidad == "km" else um), unidad), sobra >= 0, "≥ 0", "" if sobra >= 0 else "t = %.1f s" % t_s))
    marcas = [k for k in R["marcas"] if 0 <= k["t"] < k["hasta"] <= dur + 1e-6 and vivo(k)]
    for k in marcas:
        v, motivo = marca_vista(M3, R, k)
        out.append(_fila("M3D4", "marca «%s»" % k["texto"], v, "%d %%" % round(100 * v), v >= 0.8, "≥ 80 %", motivo if v < 0.8 else ""))
    for i, ka in enumerate(marcas):
        for kb in marcas[i + 1:]:
            v = marcas_pisan(M3, R, ka, kb)
            if v:
                out.append(_fila("M3D4", "«%s» pisa «%s»" % (ka["texto"], kb["texto"]), v, "%d %%" % round(100 * v), v <= 0.25, "≤ 25 %"))
    for n, o in enumerate(R.get("anotaciones") or []):
        if 0 <= o["t"] < o["hasta"] <= dur + 1e-6 and vivo(o):
            v = anotacion_vista(M3, R, o)
            if v is not None:
                out.append(_fila("M3D4", "anotación %d (%s)" % (n, o["tipo"]), v, "%d %%" % round(100 * v), v >= 0.8, "≥ 80 %"))
    for o in R["capa"]["cifras"]:
        if not (0 <= o.get("t", -1) < o.get("hasta", -1) <= dur + 1e-6 and vivo(o)):
            continue
        for k in marcas:
            v = cifra_tapa(M3, R, o, k)
            if v:
                out.append(_fila("M3D5", "cifra «%s» tapa «%s»" % (o.get("valor"), k["texto"]), v, "%d %%" % round(100 * v), v <= 0.2, "≤ 20 %"))
    for n, e in enumerate(R["eventos"]):
        if e["t"] >= 0 and e["dur"] > 0 and e["t"] + e["dur"] <= dur + 1e-6 and e["t"] < b - 1e-6 and e["t"] + e["dur"] > a + 1e-6:
            v = evento_visto(M3, R, e)
            if v is not None:
                out.append(_fila("M3D6", "evento %d (%s)" % (n, e["tipo"]), v, "%d %%" % round(100 * v), v >= 0.6, "≥ 60 %"))
    if R["mundo"]["escala"] in M3.ESC.ESCALAS_CERCA and not R["pieza"]:
        U = M3.ESC.umbrales()
        ts = [t for t in (min(dur, M3.ESC.PASO_S * k) for k in range(int(dur / M3.ESC.PASO_S) + 1)) if a - 1e-6 <= t <= b + 1e-6] or [a]
        for clave, (rango, lejos, fuera, tot, d0, d1) in lectura(M3, R, ts).items():
            out.append(_fila("M3D18", "«%s» se lee a %g–%g m" % ((clave,) + rango), (lejos + fuera) / float(tot),
                             "%s m" % ("%d" % round(d0) if round(d0) == round(d1) else "%d–%d" % (round(d0), round(d1))),
                             lejos / float(tot) <= 0.5 and not fuera if lejos else not fuera, "en su rango",
                             "demasiado lejos en %d de %d muestras" % (lejos, tot) if lejos else ("fuera del rango en %d de %d (aviso)" % (fuera, tot) if fuera else "")))
        peor = max((M3.ESC.fuera_del_mundo(M3, R, t)[0], t) for t in ts)
        out.append(_fila("M3D21", "cuadro fuera del mundo", peor[0], "%d %%" % round(100 * peor[0]), peor[0] <= U["borde"], "≤ %d %%" % round(100 * U["borde"]),
                         "" if peor[0] <= U["borde"] else "t = %.1f s%s" % (peor[1], "" if peor[0] > U["borde_falla"] else " (aviso; falla desde %d %%)" % round(100 * U["borde_falla"]))))
        M = [M3.ESC.muestra(M3, R, t) for t in ts]
        oc = sorted(x["ocupacion"] for x in M)[len(M) // 2]
        out.append(_fila("M3D15", "cuadro lleno (esta escena)", oc, "%d %%" % round(100 * oc), oc >= U["ocupacion"], "≥ %d %%" % round(100 * U["ocupacion"]), "el gate mide el tramo entero"))
        vida = sum(x["mueve"] for x in M) / float(len(M))
        out.append(_fila("M3D17", "algo se mueve (esta escena)", vida, "%d %%" % round(100 * vida), vida >= U["muestras_ok"], "≥ %d %%" % round(100 * U["muestras_ok"]), "el gate mide el tramo entero"))
        # m610 · lo que se mira, se ve (la misma cuenta de maqueta_escena.gates_ver, en esta ventana)
        E, V = M3.ESC, M3.ESC.VER
        v = E.se_ve(M3, R.get("_m"), R, ts)
        seg, t0, q = E._racha([(t, bool(k), k) for t, k, _ in v["mira"]])
        out.append(_fila("M3D18", "nada delante de lo que se mira", seg, "%.1f s" % seg, seg <= V["tapa_s"] + 1e-6, "≤ %g s seguidos" % V["tapa_s"], "detrás de «%s» desde t = %.1f s" % (q, t0) if seg else ""))
        seg, t0, q = E._racha([(t, c >= V["plano"], k) for t, c, k, _ in v["plano"]])
        peor = max(v["plano"], key=lambda x: x[1])
        out.append(_fila("M3D18", "primer plano que no es el sujeto", peor[1], "%d %%" % round(100 * peor[1]), seg <= V["plano_s"] + 1e-6,
                         "< %d %% (o ≤ %g s)" % (round(100 * V["plano"]), V["plano_s"]), "«%s», %.1f s desde t = %.1f s" % (q, seg, t0) if seg else ("«%s»" % peor[2] if peor[2] else "")))
        for pid, serie in v["sigue"].items():
            minimo = (V["tam_gente"] if serie[0][2] else V["tam_sigue"]) * R["zona"]["H"] / 1920.0
            seg, t0, _ = E._racha([(t, px < minimo, None) for t, px, _, _ in serie])
            chico = min(px for _, px, _, _ in serie)
            out.append(_fila("M3D18", "tamaño de «%s»" % pid, chico, "%d px" % round(chico), seg <= V["tam_s"] + 1e-6, "≥ %d px (o ≤ %g s)" % (round(minimo), V["tam_s"]),
                             "%.1f s por debajo desde t = %.1f s" % (seg, t0) if seg else ""))
    if not R["pieza"] and marcas:
        for x in M3.ESC.anclas(M3, R.get("_m"), R):
            k = R["marcas"][x["n"]]
            if vivo(k) and x["tapada"] > 0:
                out.append(_fila("M3D20", "ancla de «%s» a la vista" % x["texto"], x["tapada"], "%d %% tapada" % round(100 * x["tapada"]), x["tapada"] <= M3.ESC.VER["ancla"] + 1e-9,
                                 "≤ %d %%" % round(100 * M3.ESC.VER["ancla"]), "detrás de «%s» desde t = %.1f s" % (x["quien"], x["tramos"][0][0])))
    return out


# ---------- a qué hay que mirar ----------
def coords_de(S, x, y):
    """(x, y) de la escena → como se escribe en `mira`: [lon, lat] en pais y ciudad, [x, y] en metros en un esquema."""
    P = getattr(S, "P", None)
    if S.escala == "esquema" or not P:
        return [round(x, 1), round(y, 1)]
    kx, ky = P.get("km_lon") or P.get("m_lon"), P.get("km_lat") or P.get("m_lat")
    return [round(x / kx + P["lon0"], 3 if S.escala == "pais" else 5), round(y / ky + P["lat0"], 3 if S.escala == "pais" else 5)]


def _lugar(R, ref):
    """Un lugar con nombre del mundo resuelto → {x, y, lev} o None (los del mundo y los que publican las piezas; en pais, los del set)."""
    S = R["_set"]
    l = (R["mundo"].get("lugares") or {}).get(ref)
    if l:
        return {"x": l["x"], "y": l["y"], "lev": float(l.get("lev", 0) or 0)}
    if ref in S.lugares:
        try:
            x, y = S.lugar_xy(S.lugares[ref])
        except (KeyError, TypeError):
            return None
        return {"x": x, "y": y, "lev": 0.0}
    return None


def _caja_puntos(x, y, z0, l, a, h, dx=1.0, dy=0.0):
    """Las 8 esquinas de una caja y el centro de su techo."""
    hx, hy = l / 2.0, a / 2.0
    pts = [(x + dx * hx * sx - dy * hy * sy, y + dy * hx * sx + dx * hy * sy, z) for sx in (-1, 1) for sy in (-1, 1) for z in (z0, z0 + h)]
    return pts + [(x, y, z0 + h)]


def sujeto(M3, R, ref, t):
    """Una cosa a la que mirar en el segundo t del tramo → {nombre, que, pts [(x, y, z)], centro (x, y), lev, mira, pieza}.
    `ref`: [a, b] (como en `mira`), «pieza:<id>» o el id de una pieza o de un actor, «lugar:<id>» o el id de un lugar."""
    S, um = R["_set"], 1.0 / R["mundo"]["unidad_m"]
    if isinstance(ref, (list, tuple)) and len(ref) == 2:
        x, y = S.punto(ref[0], ref[1])
        return {"nombre": "[%g, %g]" % tuple(ref), "que": "punto", "pts": [(x, y, S.suelo(x, y))], "centro": (x, y), "lev": 0.0, "mira": list(ref), "pieza": None}
    clase, _, nombre = str(ref).partition(":") if str(ref).split(":")[0] in ("pieza", "lugar") else ("", "", str(ref))
    pz = next((p for p in R["piezas"] if p["id"] == nombre), None) if clase != "lugar" else None
    if pz is None:
        l = _lugar(R, nombre) if clase != "pieza" else None
        if not l:
            raise Error("«%s» no es una pieza ni un lugar de este mundo (piezas: %s · lugares: %s)"
                        % (nombre, ", ".join(p["id"] for p in R["piezas"] if not str(p["id"]).startswith("_")) or "ninguna",
                           ", ".join(list(R["mundo"].get("lugares") or {})[:40]) or "los del set"))
        z = S.suelo(l["x"], l["y"]) + l["lev"]
        # `lev_auto`: la altura que el lugar ya trae (un tablero, el fondo de un hueco): el resolver la suma solo cuando `mira` es su nombre
        return {"nombre": nombre, "que": "lugar", "pts": [(l["x"], l["y"], z)], "centro": (l["x"], l["y"]), "lev": l["lev"], "lev_auto": l["lev"], "mira": nombre, "pieza": None}
    fi, mov = M3.ficha(pz["tipo"], "pieza") or {}, (R.get("_moviles") or {}).get(pz["id"])
    if pz["tipo"] == "actor" and mov:
        x, y, dx, dy, _, _ = mov.en(t, 0)
        l, a, h = (c * um for c in M3.ESC._caja_de(M3.ficha(pz["objeto"], "objeto") or {}, float(pz.get("tamano", 1))))
        lev = float(pz.get("lev", 0)) * um
        return {"nombre": nombre, "que": "actor", "pts": _caja_puntos(x, y, S.suelo(x, y) + lev, l, a, h, dx, dy), "centro": (x, y), "lev": lev + h / 2.0,
                "mira": {"actor": nombre}, "pieza": pz["id"]}
    partes_ = [k for k in pz.get("_cosas") or [] if (k.get("desde") is None or t >= float(k["desde"])) and (k.get("hasta") is None or t < float(k["hasta"]))]
    if partes_:
        pts = [q for k in partes_ for q in _caja_puntos(k["x"], k["y"], S.suelo(k["x"], k["y"]), k["l_m"] * um, k["a_m"] * um, k["h_m"] * um, k.get("dx", 1.0), k.get("dy", 0.0))]
    elif pz.get("poligono"):
        pol = pz["poligono"]
        xs, ys = ([q[0] for q in pol], [q[1] for q in pol]) if isinstance(pol[0], (list, tuple)) else (pol[0::2], pol[1::2])
        h = M3.ESC._caja_de(fi)[2] * um
        pts = _caja_puntos((min(xs) + max(xs)) / 2.0, (min(ys) + max(ys)) / 2.0, S.suelo((min(xs) + max(xs)) / 2.0, (min(ys) + max(ys)) / 2.0), max(xs) - min(xs), max(ys) - min(ys), h)
    elif "x" in pz and "y" in pz and pz["tipo"] not in M3.ESC.PLANAS:
        l, a, h = (c * um for c in M3.ESC._caja_de(fi, float(pz.get("tamano", 1))))
        r = math.radians(float(pz.get("rumbo", 0)))
        pts = _caja_puntos(pz["x"], pz["y"], S.suelo(pz["x"], pz["y"]), l, a, h, math.cos(r), math.sin(r))
    else:
        suyos = [k for k in (R["mundo"].get("lugares") or {}) if k.startswith(nombre + ".")]
        raise Error("la pieza «%s» (%s) no dice dónde está su cuerpo: mira uno de sus lugares (%s)" % (nombre, pz["tipo"], ", ".join(suyos[:30]) or "no publica ninguno"))
    xs, ys, zs = [p[0] for p in pts], [p[1] for p in pts], [p[2] for p in pts]
    cx, cy = (min(xs) + max(xs)) / 2.0, (min(ys) + max(ys)) / 2.0
    return {"nombre": nombre, "que": "pieza %s" % pz["tipo"], "pts": pts, "centro": (cx, cy), "lev": max(0.0, (min(zs) + max(zs)) / 2.0 - S.suelo(cx, cy)),
            "mira": coords_de(S, cx, cy), "pieza": pz["id"]}


def contexto(M3, R, a, b):
    """Lo que la ventana [a, b] obliga a tener en cuadro (lo que miden M3D4 y M3D6): las anclas de sus marcas y anotaciones
    y los puntos de sus eventos → [(x, y, z, px que necesita encima: su tarjeta, desde, hasta)]."""
    S, out = R["_set"], []
    vivo = lambda o: o.get("hasta", 0) > a + 1e-6 and o.get("t", 0) < b - 1e-6   # noqa: E731
    for k in R["marcas"]:
        if vivo(k):
            out.append((k["x"], k["y"], k["z"], k["alto"] + 26 + R["zona"]["marca_px"] + (30 if k["sub"] else 0), k["t"], k["hasta"]))
    G = {"R": R, "por_id": {p["id"]: p for p in R["piezas"]}, "m3": M3}
    for e in R["eventos"]:
        rg = M3.reglas(e["tipo"])
        if rg and hasattr(rg, "puntos") and e["t"] < b - 1e-6 and e["t"] + e["dur"] > a + 1e-6:
            for u in (0.0, 0.5, 1.0):
                out += [(x, y, S.suelo(x, y) + 0.3, 0, e["t"], e["t"] + e["dur"]) for (x, y) in rg.puntos(e, u, G) or []]
    for o in R.get("anotaciones") or []:
        rg = M3.reglas(o["tipo"])
        if rg and hasattr(rg, "anclas") and vivo(o):
            for A in rg.anclas(o):
                x, y, _, _, vis = M3.MV.ancla_en(A, max(a, o["t"]), R["_moviles"])
                if vis:
                    out.append((x, y, S.suelo(x, y) + (A.get("lev") or 0) + 0.3, 0, o["t"], o["hasta"]))
    return out


def _camara(R, x, y, lev, dist, az, el, fov):
    S = R["_set"]
    return {"x": x, "y": y, "alt": S.suelo(x, y) + lev, "dist": dist, "dist_km": dist * S.km, "azimut": az, "elevacion": el, "fov": fov, "cerca": S.ficha["camara"]["cerca"]}


def llenado(M3, R, c, pts, t, ctx=()):
    """Cuánto de la zona libre ocupan esos puntos con la cámara `c` (1 = tocan el borde de la zona; > 1 = se salen; inf =
    alguno queda detrás de la cámara). La zona: entre el titular vivo y la banda de abajo, alrededor de lo que mira la cámara.
    `ctx`: puntos con lo que necesitan encima (la tarjeta de una marca), que solo tienen que CABER."""
    Z = R["zona"]
    x0, y0, x1, y1 = M3.ESC.zona_libre(Z)
    y0 = max(y0, M3.banda_titular(R, t) + 12)
    cx, cy = Z["W"] / 2.0, float(Z["centro_y"])
    pr = M3.proyector(c, Z["W"], Z["H"], Z["H"] / 2 - Z["centro_y"])
    peor = 0.0
    for q in list(pts) + list(ctx):
        p = pr(q[0], q[1], q[2])
        if p is None:
            return float("inf")
        arriba = (q[3] if len(q) > 3 else 0)
        rx = (p[0] - cx) / (x1 - 20 - cx) if p[0] >= cx else (cx - p[0]) / (cx - x0 - 20)
        ry = (p[1] - cy) / (y1 - cy) if p[1] >= cy else (cy - p[1] + arriba) / max(1.0, cy - y0)
        peor = max(peor, rx, ry)
    return peor


def distancia_para(M3, Rs, x, y, lev, az, el, fov, pts, t, lleno, ctx):
    """La distancia (unidades de la escena) a la que los puntos ocupan `lleno` de la zona libre en el formato que más
    aprieta, y el contexto cabe (≤ 0.97). Por bisección entre los topes de la escala. None si no hay nada que medir."""
    R0 = next(iter(Rs.values()))
    lo, hi = (float(v) for v in R0["_set"].ficha["camara"]["rango"])

    def exceso(d):
        v = -1.0
        for f, R in Rs.items():
            c = _camara(R, x, y, lev, d, az, el, fov)
            v = max(v, llenado(M3, R, c, pts, t) - lleno, llenado(M3, R, c, (), t, ctx[f]) - 0.97 if ctx[f] else -1.0)
        return v
    if exceso(hi) > 0:
        return None          # ni desde lo más lejos cabe
    if exceso(lo) <= 0:      # ni desde lo más cerca llena: un punto solo no tiene tamaño (lo decide su distancia de lectura)
        return None if len(pts) < 2 else lo
    for _ in range(40):
        mid = math.sqrt(lo * hi)
        if exceso(mid) > 0:
            lo = mid
        else:
            hi = mid
    return hi


def tapado(M3, R, c, suj, t):
    """Parte de los puntos de los sujetos que queda detrás de OTRA cosa o del relieve, vista desde la cámara `c` en t.
    El mismo rayo de los gates (m610: maqueta_escena.tapan y tapa: actores y flotas, partes de las piezas, edificios del
    set, las copas del ambiente y el relieve), más —solo para estimar aquí— la caja de la ficha de las piezas enteras
    (`gruesas`). Lo de la pieza del propio sujeto y la cosa que contiene el punto no cuentan. → (fracción, la cosa que más tapa)."""
    ojo, cajas = M3.ojo_de(c), M3.ESC.tapan(M3, R, t, gruesas=True)
    propias = {s["pieza"] for s in suj if s.get("pieza")}
    tot, tapa, quien = 0, 0, {}
    for s in suj:
        for p in s["pts"]:
            tot += 1
            o = M3.ESC.tapa(R, ojo, p, cajas, c["dist"], propias)
            if o:
                tapa += 1
                quien[o["clave"]] = quien.get(o["clave"], 0) + 1
    return (tapa / float(tot) if tot else 0.0), (max(quien, key=quien.get) if quien else "")


# ---------- proponer ----------
def _redondo(d, escala):
    if escala == "pais":
        return float(int(round(d / 5.0)) * 5) if d >= 60 else float(round(d))
    return float(int(round(d / 5.0)) * 5) if d >= 120 else (float(round(d)) if d >= 20 else round(d, 1))


def _ang(a):
    return (a + 180.0) % 360.0 - 180.0


def campos_de(R, cand):
    """Una candidata → los campos de la clave como van en guion.json (`mira`, la distancia en el campo de su escala…)."""
    CF, um = R["_set"].ficha["camara"], R["mundo"]["unidad_m"]
    out = {"mira": cand["mira"], CF["campo"]: cand["dist"], "azimut": cand["azimut"], "elevacion": cand["elevacion"]}
    if cand.get("lev_m") is not None and abs(cand["lev_m"]) >= (5.0 if um >= 1000 else 0.05):
        out["mira_lev_m"] = round(cand["lev_m"], 1)
    if abs(cand.get("fov", 50.0) - 50.0) > 1e-6:
        out["fov"] = cand["fov"]
    return out


def proponer(M3, m, marca, ventana, ver=None, desde=None, tam=None, fija=(), maximo=3, sin=()):
    """Candidatas para la clave `marca` ([escena, índice]) de la maqueta marcada `m`.
    ventana: (a, b) de la escena en segundos del VIDEO · ver: refs de sujeto() (None = lo que la clave ya mira y lo que la
    escena obliga a tener en cuadro) · desde: un lado («este») o grados · tam: «lleno» | «aire» | una distancia · fija:
    campos que no se tocan («azimut», «elevacion», «dist»).
    → {base: {…}, candidatas: [{campos, fallas, avisos, nuevas, arregla, medidas {formato: filas}, sujeto {formato: lleno},
    tapado, por}], sujetos, notas}. Las candidatas van ordenadas: primero las que pasan los gates de verdad."""
    info, sub, idx = donde(M3, m, marca)
    Rs, fallas0, avisos0 = revisar_tramo(M3, sub, sin)
    Rs_hoy = Rs
    fmts = EN3.formatos_m(m)
    if len(Rs) < len(fmts):
        # la clave de hoy no deja resolver el tramo (sin distancia, un lugar que no existe): se mide con una provisional
        prov = con_clave(m, marca, {"mira": (sub["camara"][idx[-1]].get("mira")), "azimut": 0, "elevacion": 40,
                                    ("dist_km" if (sub.get("mundo") or {}).get("escala", "pais") == "pais" else "dist_m"): DEFECTO_DIST[(sub.get("mundo") or {}).get("escala", "pais")]})
        Rs = revisar_tramo(M3, donde(M3, prov, marca)[1], sin)[0]
        if len(Rs) < len(fmts):
            raise Error("el tramo «%s» no se puede resolver: %s" % (info["id"], "; ".join("%s %s" % (g, msg) for g, _, msg in fallas0[:3])))
    R0 = Rs[fmts[0]]
    S, escala, CF, um = R0["_set"], R0["mundo"]["escala"], R0["_set"].ficha["camara"], R0["mundo"]["unidad_m"]
    off = info["off"]
    a, b = max(0.0, ventana[0] - off), min(R0["dur"], ventana[1] - off)
    j = idx[-1]
    hoy_g, hoy = sub["camara"][j], R0["camara"][j]
    t = hoy["t"]
    # la clave manda desde la anterior hasta la siguiente: ahí se mide lo que obliga (marcas, eventos)
    t_a = R0["camara"][idx[0] - 1]["t"] if idx[0] > 0 else 0.0
    t_b = R0["camara"][j + 1]["t"] if j + 1 < len(R0["camara"]) else R0["dur"]
    w0, w1 = max(a, (t_a + t) / 2.0), min(b, (t + t_b) / 2.0) if t_b > t else b
    if w1 <= w0:
        w0, w1 = a, b
    notas = []
    movil = M3.MV.es_ref_movil(hoy_g.get("mira"))
    if ver:
        suj = [sujeto(M3, R0, r, t) for r in ver]
    elif movil:
        x, y, _ = hoy["_pos"](t)
        suj = [{"nombre": "lo que sigue la cámara", "que": "móvil", "pts": [(x, y, hoy["alt"])], "centro": (x, y), "lev": hoy.get("lev", 0.0), "mira": hoy_g["mira"], "pieza": None}]
    else:
        suj = [{"nombre": "lo que ya mira", "que": "mira", "pts": [(hoy["x"], hoy["y"], hoy["alt"])], "centro": (hoy["x"], hoy["y"]), "lev": hoy.get("lev", 0.0),
                "mira": hoy_g.get("mira"), "pieza": None}]
    pts = [p for s in suj for p in s["pts"]]
    ctx = {f: contexto(M3, R, w0, w1) for f, R in Rs.items()}
    # dónde mira: un sujeto solo, su `mira`; varios (o con contexto que no cabe), el centro de la caja de todos
    lev_auto = 0.0       # la parte de `lev` que el resolver pone solo (no va en `mira_lev_m`)
    if len(suj) == 1:
        x, y, lev, mira = suj[0]["centro"][0], suj[0]["centro"][1], suj[0]["lev"], suj[0]["mira"]
        lev_auto = suj[0].get("lev_auto", 0.0)
        if not ver:
            lev = hoy.get("lev", 0.0)
            lev_auto = lev - float(hoy_g.get("mira_lev_m", 0) or 0) / um
    else:
        xs, ys = [p[0] for p in pts], [p[1] for p in pts]
        x, y = (min(xs) + max(xs)) / 2.0, (min(ys) + max(ys)) / 2.0
        zs = [p[2] for p in pts]
        lev, mira = max(0.0, (min(zs) + max(zs)) / 2.0 - S.suelo(x, y)), coords_de(S, x, y)
    centros = [(x, y, lev, mira, lev_auto)]
    if ctx[fmts[0]] and not movil:
        # … y, por si lo que la escena obliga no cabe alrededor del sujeto, el centro entre el sujeto y eso
        todo = pts + [(q[0], q[1], q[2]) for q in ctx[fmts[0]]]
        xs, ys = [p[0] for p in todo], [p[1] for p in todo]
        x2, y2 = (min(xs) + max(xs)) / 2.0, (min(ys) + max(ys)) / 2.0
        if math.hypot(x2 - x, y2 - y) > 0.04 * max(1e-9, hoy["dist"]):
            centros.append((x2, y2, lev, coords_de(S, x2, y2), 0.0))
    # el rango de lectura (M3D18) de la cosa en la que está lo que se mira
    rango_m = None
    if escala in M3.ESC.ESCALAS_CERCA:
        cs = [c for c in M3.ESC.cosas(M3, R0, t) if c["h"] > 0 and c["dist"]]
        if cs:
            c = min(cs, key=lambda c: math.hypot(c["x"] - x, c["y"] - y) - max(c["l"], c["a"]) / 2)
            if math.hypot(c["x"] - x, c["y"] - y) <= max(c["l"], c["a"]):
                rango_m = (float(c["dist"][0]), float(c["dist"][1]), c["clave"])
    # el azimut no se normaliza: M3D3 mide el giro como la resta de los azimuts de dos claves (235 → 290 son 55°, no 305°);
    # un lado pedido se toma en la vuelta más cercana a la clave de hoy
    az0 = float(desde) if isinstance(desde, (int, float)) else (LADOS[desde] if desde else hoy["azimut"])
    az0 += 360.0 * round((hoy["azimut"] - az0) / 360.0)
    el0, fov = hoy["elevacion"], hoy["fov"]
    libre = not ver and desde is None and not tam      # solo arreglar: se cambia lo menos posible (a lo más dos cosas a la vez)
    giros = (0,) if "azimut" in fija else ((0, 15, -15, 30, -30) if desde is not None else (GIROS_LIBRE if libre else GIROS))
    cabeceos = (0,) if "elevacion" in fija else CABECEOS
    vivas = {f: [q for q in ctx[f] if q[4] <= t < q[5]] for f in Rs}      # lo que ya está en pantalla en el instante de la clave
    crudo = []
    for n_c, (cx_, cy_, lev_, mira_, auto_) in enumerate(centros):
        for dg in giros:
            az = az0 + dg
            for de in cabeceos:
                el = min(89.0, max(8.0, el0 + de))
                dists = []
                if "dist" in fija:
                    dists = [(hoy["dist"], "")]
                elif isinstance(tam, (int, float)):
                    dists = [(float(tam), "a la distancia pedida")]
                else:
                    for lleno, nombre in zip(LLENOS, ("lleno", "aire")):
                        if (tam and nombre != tam) or (libre and nombre == "aire"):
                            continue
                        d = distancia_para(M3, Rs, cx_, cy_, lev_, az, el, fov, pts, t, lleno, vivas)
                        if d:
                            dists.append((d, {"lleno": "llena el cuadro", "aire": "con aire"}[nombre] if len(pts) > 1 else "con lo que la escena nombra en cuadro"))
                    if libre and hoy["dist"] > 0:
                        dists += [(hoy["dist"] * k, "" if k == 1 else ("más lejos" if k > 1 else "más cerca")) for k in ZOOMS]
                    elif hoy["dist"] > 0 and not tam:     # con --ver, también a la distancia de hoy: una clave apretada entre dos vecinas no admite otra (M3D3)
                        dists.append((hoy["dist"], "a la distancia de hoy"))
                    if len(pts) == 1 and rango_m and not tam and not libre:   # un punto solo no llena nada: las distancias de su rango de lectura
                        dists += [(rango_m[0] * 1.25 / um, "de cerca"), (math.sqrt(rango_m[0] * rango_m[1]) / um, "a media distancia")]
                    if not dists:
                        dists = [(hoy["dist"], "")] if hoy["dist"] > 0 else [(DEFECTO_DIST[escala], "a la distancia de partida")]
                for d, por in dists:
                    if rango_m and por != "a la distancia pedida":
                        d = min(max(d, rango_m[0] / um), rango_m[1] / um)
                    d = min(max(_redondo(d, escala), CF["rango"][0]), CF["rango"][1])
                    cambia = tuple(k for k, v in (("centro", n_c > 0), ("giro", dg != 0), ("cabeceo", de != 0), ("dist", hoy["dist"] <= 0 or abs(math.log(d / hoy["dist"])) > 0.02)) if v)
                    if libre and len(cambia) > 2:
                        continue
                    que = ([por] if por else []) + (["mira al centro de lo que la escena nombra"] if n_c > 0 else []) + (["gira %+d°" % dg] if dg and desde is None else []) + (["%s %d°" % ("sube" if de > 0 else "baja", abs(de))] if de else [])
                    crudo.append({"x": cx_, "y": cy_, "lev": lev_, "lev_m": (lev_ - auto_) * um, "mira": mira_, "dist": d, "azimut": round(az), "elevacion": round(el), "fov": fov,
                                  "por": ", ".join(que) or "la clave de hoy", "giro": abs(dg), "cabeceo": abs(de), "cambia": cambia, "aire": por == "con aire", "talla": por})
    # filtro barato (sin resolver): el ojo sobre el suelo, lo que se mira dentro de la zona y, con la clave puesta en la
    # cámara ya resuelta, lo que miden M3D3, M3D4 y M3D6 en lo que esa clave manda
    k_a, k_b = max(0.0, t_a), min(R0["dur"], t_b if t_b > t else R0["dur"])
    vistos, pre = set(), []
    for c in crudo:
        llave = (round(c["x"], 2), round(c["y"], 2), c["dist"], c["azimut"], c["elevacion"])
        if llave in vistos:
            continue
        vistos.add(llave)
        cam = _camara(R0, c["x"], c["y"], c["lev"], c["dist"], c["azimut"], c["elevacion"], c["fov"])
        ex, ey, ez = M3.ojo_de(cam)
        if S.dentro(ex, ey) and ez < S.suelo(ex, ey) + CF["despeje"]:
            continue
        c["sujeto"] = {f: llenado(M3, R, _camara(R, c["x"], c["y"], c["lev"], c["dist"], c["azimut"], c["elevacion"], c["fov"]), pts, t) for f, R in Rs.items()}
        c["tapado"], c["tapa"] = tapado(M3, R0, cam, suj, t) if ver or len(pts) > 1 else (0.0, "")
        borde = M3.ESC.fuera_del_mundo(M3, dict(R0, camara=[dict(cam, t=0.0)]), 0.0)[0] if escala in M3.ESC.ESCALAS_CERCA else 0.0
        falta = 0.0
        for f, R in Rs.items():
            R2 = dict(R, camara=[_clave_R(R, q, c) if n_ in idx and not (movil and not ver) else
                                 (dict(q, dist=c["dist"], dist_km=c["dist"] * S.km, azimut=c["azimut"], elevacion=c["elevacion"]) if n_ in idx else q) for n_, q in enumerate(R["camara"])])
            for k in R2["marcas"]:
                if 0 <= k["t"] < k["hasta"] <= R2["dur"] + 1e-6 and k["hasta"] > k_a and k["t"] < k_b:
                    falta += max(0.0, 0.86 - marca_vista(M3, R2, k)[0])
            for e in R2["eventos"]:
                if e["dur"] > 0 and e["t"] < k_b and e["t"] + e["dur"] > k_a and e["t"] + e["dur"] <= R2["dur"] + 1e-6:
                    falta += max(0.0, 0.7 - (evento_visto(M3, R2, e) if evento_visto(M3, R2, e) is not None else 1.0))
            for j in sorted({q for i_ in idx for q in (i_ - 1, i_) if 0 <= q < len(R2["camara"]) - 1}):
                if R2["camara"][j + 1]["t"] > R2["camara"][j]["t"]:
                    falta += max(0.0, max(v / tope for _, v, tope in velocidades(M3, R2["camara"], j)) - 0.97)
        # en un mapa (pais) el norte va arriba: girarlo cuesta más que mover lo que mira; de cerca, girar es lo natural
        c["costo"] = (20.0 * max(0.0, max(c["sujeto"].values()) - 1.0) + 12.0 * falta + 6.0 * c["tapado"] + 4.0 * max(0.0, borde - 0.3)
                      + c["giro"] / (10.0 if escala == "pais" else 30.0) + c["cabeceo"] / 12.0
                      + (0.0 if not libre or hoy["dist"] <= 0 else 1.2 * abs(math.log(c["dist"] / hoy["dist"])))
                      + (0.2 if "centro" in c["cambia"] else 0.0) + (0.15 if c["aire"] else 0.0))
        pre.append(c)
    pre.sort(key=lambda c: c["costo"])
    # variedad antes de gastar gates: primero la mejor de cada MANERA de cambiar la clave (alejar, girar, subir, mover lo
    # que mira…), luego las que siguen, sin dos casi iguales
    distinta = lambda c, o: (abs(_ang(c["azimut"] - o["azimut"])) >= 12 or abs(c["elevacion"] - o["elevacion"]) >= 5   # noqa: E731
                             or abs(math.log(c["dist"] / o["dist"])) >= 0.18 or (c["x"], c["y"]) != (o["x"], o["y"]))
    elegidas, maneras = [], set()
    for c in pre:
        manera = c["cambia"] if libre else c["talla"]
        if manera not in maneras and len(elegidas) < A_VERIFICAR - 2:
            maneras.add(manera)
            elegidas.append(c)
    for c in pre:
        if len(elegidas) >= A_VERIFICAR:
            break
        if c not in elegidas and all(distinta(c, o) for o in elegidas):
            elegidas.append(c)
    if libre:
        elegidas.sort(key=lambda c: c["costo"])     # con --ver se queda el orden: la mejor de cada tamaño va primero
    base_f, base_a = {firma(x) for x in fallas0}, {firma(x) for x in avisos0}
    out = []
    for c in elegidas:
        campos = campos_de(R0, c)
        if movil and not ver:
            campos["mira"] = hoy_g["mira"]
            campos.pop("mira_lev_m", None)
            for k in ("mira_lev_m", "desfase_m"):
                if hoy_g.get(k) is not None:
                    campos[k] = hoy_g[k]
        sub2 = donde(M3, con_clave(m, marca, campos), marca)[1]
        Rs2, fallas, avisos = revisar_tramo(M3, sub2, sin)
        f_, a_ = {firma(x) for x in fallas}, {firma(x) for x in avisos}
        out.append({"campos": campos, "fallas": fallas, "avisos": avisos, "nuevas": sorted(f_ - base_f), "arregla": sorted(base_f - f_),
                    "avisos_nuevos": sorted(a_ - base_a), "medidas": {f: medir(M3, R, a, b, idx) for f, R in Rs2.items()},
                    "sujeto": c["sujeto"] if len(pts) > 1 else {}, "tapado": c["tapado"], "tapa": c["tapa"], "por": c["por"], "costo": c["costo"], "talla": c["talla"]})
        pasan = [o for o in out if not o["fallas"]]
        if (len(pasan) >= maximo) if libre else (len({o["talla"] for o in pasan}) >= min(maximo, len({o["talla"] for o in elegidas}))):
            break       # ya hay las que se pidieron (van en orden de costo; con --ver, una de cada tamaño)
    out.sort(key=lambda c: (len({firma(x) for x in c["fallas"]}), len(c["nuevas"]), len(c["avisos_nuevos"]), c["costo"]))
    if not libre:   # con --ver, una de cada tamaño antes de repetir tamaño, y la más cercana que se lee, primero (quien
        # pide mirar algo lo quiere legible; la distancia de hoy queda de última: es la que ya tenía)
        vistas, primero, luego = set(), [], []
        for c in out:
            (luego if c["talla"] in vistas or c["fallas"] else primero).append(c)
            vistas.add(c["talla"])
        primero.sort(key=lambda c: (TALLAS.get(c["talla"], 2), c["costo"]))
        out = primero + luego
    if rango_m:
        notas.append("lo que se mira está en «%s», que se lee a %g–%g m (M3D18)" % (rango_m[2], rango_m[0], rango_m[1]))
    if not out:
        notas.append("ninguna candidata deja el ojo sobre el suelo y lo que se mira en cuadro: prueba otro `--desde` o menos sujetos en `--ver`")
    return {"info": info, "idx": idx, "t": t + off, "ventana": (a, b), "hoy": {k: hoy_g.get(k) for k in ENCUADRE if hoy_g.get(k) is not None},
            "base": {"fallas": fallas0, "avisos": avisos0, "medidas": {f: medir(M3, R, a, b, idx) for f, R in Rs_hoy.items()} if len(Rs_hoy) == len(FORMATOS) else {}},
            "candidatas": out[:maximo], "sujetos": suj, "notas": notas, "campo": CF["campo"]}


def _clave_R(R, vieja, c):
    """La clave ya resuelta `vieja` con el encuadre de la candidata `c` (como la dejaría `resolver`), mirando un punto fijo."""
    S = R["_set"]
    k = {kk: v for kk, v in vieja.items() if kk not in ("sigue", "_pos")}
    k.update(x=c["x"], y=c["y"], alt=round(S.suelo(c["x"], c["y"]) + c["lev"], 3), lev=c["lev"], dist=c["dist"], dist_km=c["dist"] * S.km,
             azimut=float(c["azimut"]), elevacion=float(c["elevacion"]), fov=float(c["fov"]))
    return k



# ---------- el texto: corto, para un agente ----------
def tabla(medidas, ancho=44):
    """{formato: filas} → líneas «gate  qué  9:16  4:5  umbral  nota» (un renglón por cosa medida; ✓ pasa · ✗ falla)."""
    por, fmts = {}, list(medidas or {}) or list(FORMATOS)
    for f in fmts:
        for x in (medidas or {}).get(f) or []:
            por.setdefault((x["gate"], x["que"]), {})[f] = x
    if not por:
        return ["  (nada que medir en esta ventana)"]
    out = ["  %-6s %-*s %s %s" % ("gate", ancho, "qué", " ".join("%-14s" % f for f in fmts), "umbral")]
    for (gate, que), d in por.items():
        celda = lambda x: "—" if x is None else "%s %s" % (x["texto"], "✓" if x["ok"] else "✗")   # noqa: E731
        algun = next(iter(d.values()))
        nota = "; ".join(dict.fromkeys(x["nota"] for x in d.values() if x.get("nota")))
        out.append("  %-6s %-*s %s %s%s" % (gate, ancho, que[:ancho], " ".join("%-14s" % celda(d.get(f)) for f in fmts), algun["umbral"], " · " + nota if nota else ""))
    return out


def resumen_fallas(fallas, tope=4, ancho=150):
    """Las fallas de los gates de verdad, una por cosa (los dos formatos juntos) → líneas."""
    por = {}
    for g, f, msg in fallas:
        por.setdefault((g, sin_medidas(msg)[:90]), (msg, []))[1].append(f)
    out = ["  FALLA %s [%s]%s %s" % (g, ", ".join(dict.fromkeys(fs)), " ×%d" % (len(fs) // len(set(fs))) if len(fs) > len(set(fs)) else "", msg[:ancho] + ("…" if len(msg) > ancho else ""))
           for (g, _), (msg, fs) in list(por.items())[:tope]]
    if len(por) > tope:
        out.append("  … y %d más" % (len(por) - tope))
    return out
