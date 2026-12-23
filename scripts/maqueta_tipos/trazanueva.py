"""Pieza «trazanueva»: una ciudad colonial NUEVA en su fundación, sobre un valle abierto de pasto y potreros, con una barranca
en un borde. Genérica: sin lugar real. Centrada en `lugar` (el centro de la plaza mayor) y orientada por `rumbo` (u: hacia
el ORIENTE de la traza; v: hacia su NORTE). Todo en METROS locales (u, v) × `tamano`.

- La TRAZA: `calles` calles de norte a sur y otras tantas de oriente a poniente (calles − 1 manzanas por lado, de
  `manzana_m` y calles de 12 m); la plaza mayor es la manzana del centro (con un número impar de calles, la traza tiene una
  manzana más hacia el poniente y el sur). Cuatro frentes: palacio (poniente), ayuntamiento (norte), catedral con el
  palacio arzobispal (oriente) y portal de comercio (sur). Las plazas de barrio, en molinete (una por cuadrante, a la misma
  distancia del centro): norte, oriente, sur y poniente.
- Sus LUGARES (`_lugares`; siempre también «<id>.<lugar>»): plaza, palacio, ayuntamiento, catedral, portal, plaza-norte,
  plaza-oriente, plaza-sur, plaza-poniente (las que haya), borde (el medio del borde de la traza por donde entra el primer
  camino), manzana (una manzana común, para la medida), entrada (donde el primer camino toca la traza) y, con `barranca`,
  barranca.
- Sus CAMINOS «<id>.camino-1» y «<id>.camino-2»: de la orilla del valle hasta la traza (por donde entra la gente) y
  «<id>.ronda»: la vuelta a la plaza mayor por las cuatro calles que la rodean.
- Su RELIEVE (`_alturas`): el piso del valle, un plano a 0.12 m (sin la franja de la barranca).
La misma cuenta de la traza vive en video/maqueta/piezas/trazanueva.js (la recibe resuelta: `caminos_uv`, `barranca_uv`).
Resuelta: {x, y, rumbo, tamano, calles, manzana_m, plazas_barrio, barranca, lado_barranca, personas, medidores, mulas,
carretas, trazado, plazas_marcadas, edificado, poblado, semilla, tamano_gente, caminos_uv, barranca_uv, usa, variante, secundarias,
llegan, frailes, acento}.

VARIANTE «pueblo_indios» (2026-12-11): un pueblo de indios del siglo XVI. Las dos calles en CRUZ (ejes u = 0 y v = 0) se
cortan en el centro de la plaza (las 2 × 2 manzanas del centro), con 0–6 `secundarias` paralelas cada PASO (+1, −1, +2…) y
una fila de manzanas más allá de la última. Frente a la plaza: la iglesia con su atrio y el convento pegado (la manzana
(1, 0), al oriente) y el cabildo (la manzana (−1, 1), al norte). Sin medidores, mulas, carretas, estacas ni plazas de
barrio. Lugares: plaza, cruz, iglesia, atrio, convento, cabildo, manzana, entrada, borde (y barranca). La misma cuenta vive
en trazanueva.js (iglesia_bm, cabildo)."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

CW = 12.0                 # ancho de calle (m; genérico)
MG = 300.0                # el valle se extiende esto más allá del borde de la traza
DB, WB = 95.0, 34.0       # la barranca: su eje a DB m del borde de la traza y su medio ancho
BASE = 0.12
LADOS = ("oriente", "norte", "poniente", "sur")
ORDEN_PLAZAS = ("norte", "sur", "oriente", "poniente")


def _r(x):
    return int(math.floor(x + 0.5))


def malla_traza(calles, mz):
    """→ (B, c, PASO, lo, hi, o, a): manzanas por lado, índice de la central, paso, extremos de la traza (m) y el molinete."""
    B = int(calles) - 1
    c = B // 2
    paso = mz + CW
    lo = (-c - 0.5) * paso - CW / 2
    hi = (B - c - 0.5) * paso + CW / 2
    o = max(1, _r(B / 4.0))
    a = max(1, _r(o / 2.0))
    return B, c, paso, lo, hi, o, a


def malla_pueblo(sec, mz):
    """Pueblo de indios → (mNeg, mPos, paso, lo, hi): las secundarias de cada lado del eje y los extremos de la traza (m)."""
    sec = max(0, min(6, int(sec)))
    m_pos, m_neg = (sec + 1) // 2, sec // 2
    paso = mz + CW
    lo = -(max(m_neg, 1) + 1) * paso + CW / 2
    hi = (max(m_pos, 1) + 1) * paso - CW / 2
    return m_neg, m_pos, paso, lo, hi


def iglesia_bm(mz):
    """El conjunto de la iglesia en el marco de su manzana (s: al norte; t: hacia la plaza) → (e, wN, sC, tF, tB, sV0, sV1, tV0)."""
    e = mz / 2 - 1.5
    wN = 6.5
    sC = -e + 11.5
    tF = e - max(14.0, min(30.0, 0.45 * e))
    tB = max(-e + 2, tF - 50)
    sV0 = sC + wN + 0.4
    sV1 = min(e - 1, sV0 + 42)
    tV0 = max(-e + 1, tF - 40)
    return e, wN, sC, tF, tB, sV0, sV1, tV0


def plazas_barrio(n, o, a):
    """Las plazas de barrio (nombre, di, dj en manzanas desde la plaza mayor), en molinete; las primeras `n` del orden."""
    todas = {"norte": (a, o), "oriente": (o, -a), "sur": (-a, -o), "poniente": (-o, a)}
    return [(k, todas[k][0], todas[k][1]) for k in ORDEN_PLAZAS[:max(0, min(4, int(n)))]]


def _borde(lado, coord, lo, hi):
    """El punto del borde de la traza del lado `lado` (índice de LADOS) en la coordenada `coord` a lo largo de ese borde."""
    if lado == 0:
        return (hi, coord)
    if lado == 1:
        return (coord, hi)
    if lado == 2:
        return (lo, coord)
    return (coord, lo)


def _afuera(lado):
    return ((1, 0), (0, 1), (-1, 0), (0, -1))[lado]


def caminos(lado_b, c, paso, lo, hi, semilla, ks=(0.5, -0.5)):
    """Los dos caminos de afuera (local u, v): del lado opuesto a la barranca y del siguiente, de la orilla del valle al borde
    (en `ks` × paso a lo largo del borde: en un pueblo de indios, 0 = por las calles de la cruz)."""
    out = []
    for n, (lado, k) in enumerate((((lado_b + 2) % 4, ks[0]), ((lado_b + 1) % 4, ks[1]))):
        coord = k * paso
        ox, oy = _afuera(lado)
        tx, ty = (0, 1) if lado in (0, 2) else (1, 0)        # a lo largo del borde
        h = lambda i: ((semilla * 7919 + n * 104729 + i * 37) % 1000) / 1000.0 - 0.5
        pts = []
        for d, w in ((MG - 6, 70 * h(1) + 40), (MG * 0.62, 34 * h(2) + 18), (MG * 0.3, 14 * h(3) + 6), (22.0, 2.0), (0.0, 0.0)):
            bx, by = _borde(lado, coord, lo, hi)
            pts.append((round(bx + ox * d + tx * w, 2), round(by + oy * d + ty * w, 2)))
        out.append(pts)
    return out


def barranca(lado_b, lo, hi, semilla):
    """El eje de la barranca (local u, v): a DB m del borde del lado `lado_b`, a lo largo de todo el valle, serpenteando."""
    ox, oy = _afuera(lado_b)
    f1 = (semilla * 0.61) % (2 * math.pi)
    f2 = (semilla * 1.37) % (2 * math.pi)
    pts = []
    n = int((hi - lo + 2 * MG) / 20.0)
    for i in range(n + 1):
        x = lo - MG + (hi - lo + 2 * MG) * i / n
        off = 18 * math.sin(2 * math.pi * x / 520 + f1) + 9 * math.sin(2 * math.pi * x / 190 + f2)
        bx, by = _borde(lado_b, x, lo, hi)
        pts.append((round(bx + ox * (DB + off), 2), round(by + oy * (DB + off), 2)))
    return pts


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    lado_b = LADOS.index(p.get("lado_barranca") or "norte")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "calles": int(p["calles"]), "manzana_m": float(p["manzana_m"]), "plazas_barrio": int(p["plazas_barrio"]),
         "barranca": bool(p["barranca"]), "lado_barranca": LADOS[lado_b], "personas": int(p["personas"]),
         "medidores": int(p["medidores"]), "mulas": int(p["mulas"]), "carretas": int(p["carretas"]),
         "trazado": float(p["trazado"]), "plazas_marcadas": float(p["plazas_marcadas"]), "edificado": float(p["edificado"]),
         "poblado": float(p["poblado"]), "semilla": int(p["semilla"]),
         "tamano_gente": float(p.get("tamano_gente", 1) or 1)}
    pi = (p.get("variante") or "ciudad") == "pueblo_indios"
    r["variante"] = "pueblo_indios" if pi else "ciudad"
    r["secundarias"] = int(p.get("secundarias", 4) if p.get("secundarias") is not None else 4)
    r["llegan"] = float(p.get("llegan", 0.65) if p.get("llegan") is not None else 0.65)
    r["frailes"] = int(p.get("frailes", 2) if p.get("frailes") is not None else 2)
    r["acento"] = float(p.get("acento", 0) or 0)
    r["familias"] = max(0, min(20, int(p.get("familias", 0) or 0))) if pi else 0
    r["asiento"] = max(0.0, min(1.0, float(p.get("asiento", 0) or 0))) if pi else 0.0
    if pi:                                   # ninguna fuente sostiene medidores, mulas ni carretas en un pueblo de indios
        r["medidores"] = r["mulas"] = r["carretas"] = 0
        r["plazas_barrio"] = 0
    r["usa"] = ["persona"] if (r["personas"] or r["medidores"] or r["mulas"] or r["carretas"] or (pi and r["frailes"])) else []
    if pi and r["usa"]:
        r["usa"] = ["persona", "mujer"]
    if pi:
        m_neg, m_pos, paso, lo, hi = malla_pueblo(r["secundarias"], r["manzana_m"])
        c = 0
        cam = caminos(lado_b, c, paso, lo, hi, r["semilla"], (0.0, 0.0))
    else:
        B, c, paso, lo, hi, o, a = malla_traza(r["calles"], r["manzana_m"])
        cam = caminos(lado_b, c, paso, lo, hi, r["semilla"])
    bar = barranca(lado_b, lo, hi, r["semilla"]) if r["barranca"] else []
    r["caminos_uv"] = [[list(q) for q in cm] for cm in cam]
    r["barranca_uv"] = [list(q) for q in bar]

    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    ang = math.radians(r["rumbo"])
    ux, uy = math.cos(ang), math.sin(ang)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    # el piso del valle (sin la franja de la barranca)
    v0, v1 = lo - MG, hi + MG
    caja = {"u0": v0, "u1": v1, "v0": v0, "v1": v1}
    if r["barranca"]:
        corte = DB - WB - 30.0
        if lado_b == 0:
            caja["u1"] = hi + corte
        elif lado_b == 1:
            caja["v1"] = hi + corte
        elif lado_b == 2:
            caja["u0"] = lo - corte
        else:
            caja["v0"] = lo - corte
    pol = [mundo(caja["u0"], caja["v0"]), mundo(caja["u1"], caja["v0"]), mundo(caja["u1"], caja["v1"]), mundo(caja["u0"], caja["v1"])]
    r["_alturas"] = [RL.plano(pol, BASE * k)]

    h2 = r["manzana_m"] / 2
    ron = (paso if pi else h2 + CW / 2)
    r["_caminos"] = {p["id"] + ".camino-1": cadena([mundo(u, v) for u, v in cam[0]]),
                     p["id"] + ".camino-2": cadena([mundo(u, v) for u, v in cam[1]]),
                     p["id"] + ".ronda": cadena([mundo(u, v) for u, v in ((ron, -ron), (ron, ron), (-ron, ron), (-ron, -ron), (ron, -ron))])}
    if pi:
        e, wN, sC, tF, tB, sV0, sV1, tV0 = iglesia_bm(r["manzana_m"])
        cu, cv = 1.5 * paso, 0.5 * paso                     # la manzana de la iglesia: s → norte (+v), t → la plaza (−u)
        lug = {"plaza": ("Plaza", (0.0, 0.0), 0.8),
               "cruz": ("Cruz de la plaza", (0.0, 0.0), 0.5),
               "iglesia": ("Iglesia", (cu - (tF + tB) / 2, cv + sC), 0.8),
               "atrio": ("Atrio", (cu - (tF + e) / 2, cv + sC), 0.6),
               "convento": ("Convento", (cu - (tV0 + tF) / 2, cv + (sV0 + sV1) / 2), 0.6),
               "cabildo": ("Cabildo", (-0.5 * paso, 1.5 * paso - (e - 9.0)), 0.7),
               "manzana": ("Manzana", (-1.5 * paso, -1.5 * paso), 0.5),
               "entrada": ("Entrada", cam[0][-1], 0.5),
               "borde": ("Borde del pueblo", _borde((lado_b + 2) % 4, 0.0, lo, hi), 0.5)}
        if r["barranca"]:
            lug["barranca"] = ("Barranca", bar[len(bar) // 2], 0.5)
        r["_lugares"] = {}
        for i, (nombre, (u, v), peso) in lug.items():
            x, y = mundo(u, v)
            r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
        return r
    lug = {"plaza": ("Plaza mayor", (0.0, 0.0), 0.8),
           "palacio": ("Palacio", (-paso + h2 - 16.0, 0.0), 0.6),
           "ayuntamiento": ("Ayuntamiento", (0.0, paso - h2 + 10.0), 0.6),
           "catedral": ("Catedral", (paso - h2 + 34.0, -12.0), 0.7),
           "portal": ("Portal", (0.0, -paso + h2 - 8.0), 0.6)}
    usadas = {(0, 0), (-1, 0), (1, 0), (0, 1), (0, -1)}
    for nombre, di, dj in plazas_barrio(r["plazas_barrio"], o, a):
        lug["plaza-" + nombre] = ("Plaza de barrio", (di * paso, dj * paso), 0.5)
        usadas.add((di, dj))
    lim = (-c, B - 1 - c)
    cand = [(-1, -1), (1, 1), (-1, 1), (1, -1), (-2, -1), (2, 1), (-1, -2), (1, 2)]
    mz = next((q for q in cand if q not in usadas and lim[0] <= q[0] <= lim[1] and lim[0] <= q[1] <= lim[1]), (-1, -1))
    lug["manzana"] = ("Manzana", (mz[0] * paso, mz[1] * paso), 0.5)
    e0 = cam[0][-1]
    lug["entrada"] = ("Entrada", e0, 0.5)
    lado_e = (lado_b + 2) % 4
    lug["borde"] = ("Borde de la traza", _borde(lado_e, 0.0, lo, hi), 0.5)
    if r["barranca"]:
        m = bar[len(bar) // 2]
        lug["barranca"] = ("Barranca", m, 0.5)
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes: el valle entero (la traza y su margen)."""
    if pz.get("variante") == "pueblo_indios":
        _, _, paso, lo, hi = malla_pueblo(pz.get("secundarias", 4), pz.get("manzana_m", 84))
    else:
        B, c, paso, lo, hi, o, a = malla_traza(pz.get("calles", 12), pz.get("manzana_m", 84))
    k = pz.get("tamano", 1)
    h = (hi - lo) / 2 + MG
    return h * k, h * k, math.radians(pz.get("rumbo", 0))


# ---------- pueblo_indios · las familias y lo que se mide (2026-12-11) ----------
# La misma cuenta que trazanueva.js: los solares del pueblo (con el azar fijo del motor), los que brotan en «poblar» y las
# familias que se quedan (`familias`). Con familias > 0 cada familia es una parte con `gente` (para que la medida de la
# escena cuente la gente que se ve a 200–450 m); con 0, nada cambia.
GP, WP = 120, 6


def _hz(sem):
    from maqueta_tipos.pueblo import hash_js
    return lambda i, k: hash_js(int(i) + sem, k)


def _suave_inv(w):
    """u tal que smoothstep(u) = w (0–1), por bisección."""
    a, b = 0.0, 1.0
    for _ in range(40):
        m = (a + b) / 2
        if m * m * (3 - 2 * m) < w:
            a = m
        else:
            b = m
    return (a + b) / 2


def t_fase(pid, eventos, nombre, umbral, param):
    """El segundo en que la fase `nombre` de la pieza llega a `umbral` (la cuenta de eventos/fase.js: el evento vigente es el
    último que ya empezó; antes del primero, 0). Sin eventos: None si el parámetro ya lo alcanza (desde siempre), False si
    nunca."""
    evs = sorted((e for e in eventos if e.get("tipo") == "fase" and e.get("pieza") == pid and e.get("nombre") == nombre),
                 key=lambda e: float(e.get("t", 0)))
    if not evs:
        return None if float(param) >= umbral else False
    for n, e in enumerate(evs):
        t0, dur = float(e.get("t", 0)), max(0.05, float(e.get("dur", 1)))
        de, a = float(e.get("de", 0)), float(e.get("a", 1))
        fin = float(evs[n + 1].get("t", 0)) if n + 1 < len(evs) else 1e9
        if de >= umbral:
            return round(t0, 2)
        if a < umbral or a == de:
            continue
        w = (umbral - de) / (a - de)
        u = w if e.get("curva") == "lineal" else _suave_inv(w)
        t = t0 + u * dur
        if t < fin:
            return round(t, 2)
    return False


def solares_pueblo(pz, np_=0):
    """Los solares del pueblo de indios, en el orden en que brotan → [{k, su, sv, sgu, sgv, tipo, g, aP, i, j}] (trazanueva.js)."""
    mz = float(pz.get("manzana_m", 84))
    m_neg, m_pos, paso, lo, hi = malla_pueblo(pz.get("secundarias", 4), mz)
    sem = int(pz.get("semilla", 1)) * 7919 + np_ * 104729
    hz = _hz(sem)
    sw = mz / 2
    i_min, i_max = -(max(m_neg, 1) + 1), max(m_pos, 1) + 1
    ext = max(-i_min - 0.5, i_max - 0.5)
    out = []
    for i in range(i_min, i_max):
        for j in range(i_min, i_max):
            if i in (-1, 0) and j in (-1, 0):
                continue
            if (i, j) in ((1, 0), (-1, 1)):
                continue
            cu, cv = (i + 0.5) * paso, (j + 0.5) * paso
            dB = min(1.0, max(0.0, (max(abs(i + 0.5), abs(j + 0.5)) - 1.5) / max(1.0, ext - 1.5)))
            for q in range(4):
                qi, qj = q % 2, q // 2
                k = 2000 + ((i + 10) * 17 + (j + 10)) * 4 + q
                su, sv = cu + (1 if qi else -1) * sw / 2, cv + (1 if qj else -1) * sw / 2
                x, p_occ, p_lib = hz(k, 80), 0.78 - 0.4 * dB, 0.3 * dB * dB
                tipo = "rancho" if x < p_occ else "vacio" if x < p_occ + 0.1 else "milpa" if x < 1 - p_lib else "libre"
                if tipo == "libre":
                    continue
                out.append({"k": k, "su": su, "sv": sv, "sgu": 1 if qi else -1, "sgv": 1 if qj else -1, "tipo": tipo,
                            "d": math.hypot(su, sv) + 160 * hz(k, 82), "i": i, "j": j})
    out.sort(key=lambda s: s["d"])
    for n, s in enumerate(out):
        s["g"] = 1 + min(GP - 1, int(n * GP / len(out)))
        s["aP"] = (s["g"] - 1 + WP * 0.8) / (GP + WP)
    return out, hz, paso


def familias_pueblo(pz, np_=0):
    """Las familias → [{f, u, v, n, act, aP, plaza}] (metros locales u, v; la cuenta de trazanueva.js)."""
    nf = max(0, min(20, int(pz.get("familias", 0) or 0)))
    if pz.get("variante") != "pueblo_indios" or not nf:
        return []
    n_p = min(4, max(1, int(math.floor(nf / 4.0 + 0.5)))) if nf >= 2 else 0
    n_s = nf - n_p
    sol, hz, paso = solares_pueblo(pz, np_)
    mz = float(pz.get("manzana_m", 84))
    e = mz / 4 - 0.6
    hp = paso - CW / 2

    def act(f, plaza):
        x = hz(f, 171)
        return ("hablar" if x < 0.6 else "pie") if plaza else ("fogon" if x < 0.42 else "hablar" if x < 0.76 else "pie")

    out = []
    if n_s > 0:
        ranchos = [s for s in sol if s["tipo"] == "rancho"]
        pool = ranchos[:min(len(ranchos), max(3 * n_s, 12))]
        m = min(n_s, len(pool))
        for f in range(m):
            s = pool[int(f * len(pool) / m)]
            k = s["k"]
            por_u = hz(k, 83) < 0.5
            ang = (-math.pi / 2 if s["sgu"] > 0 else math.pi / 2) if por_u else (0.0 if s["sgv"] > 0 else math.pi)
            s_calle = 1 if ((math.sin(ang) * s["sgv"]) if por_u else (math.cos(ang) * s["sgu"])) > 0 else -1
            fs, ft = s_calle * 0.55 * e, 0.35 * e
            u = s["su"] + math.cos(ang) * fs - math.sin(ang) * ft
            v = s["sv"] + math.sin(ang) * fs + math.cos(ang) * ft
            out.append({"f": f, "u": u, "v": v, "act": act(f, False), "aP": s["aP"] + 0.02, "plaza": False})
    ang_p = (225, 135, 315, 52)
    for i in range(n_p):
        a = math.radians(ang_p[i] + 14 * (hz(i, 177) - 0.5))
        r = hp * (0.46 + 0.1 * hz(i, 178))
        out.append({"f": n_s + i, "u": r * math.cos(a), "v": r * math.sin(a), "act": act(n_s + i, True), "aP": 0.01 + 0.025 * i + 0.015, "plaza": True})
    for F in out:
        F["n"] = 3 + int(3 * hz(F["f"], 172))
    return sorted(out, key=lambda F: F["f"])


def cosas_familias(pz, eventos, um, np_=0):
    """Las familias del pueblo de indios como partes con gente (cosas_pieza: m/escena) con su ventana `desde` (s): el segundo
    en que «poblar» las saca (None: desde siempre; las que nunca salen no van)."""
    from maqueta_escena import cosas_pieza
    k = float(pz.get("tamano", 1))
    ang = math.radians(float(pz.get("rumbo", 0)))
    ux, uy = math.cos(ang), math.sin(ang)
    uf = 1.1 * max(1.0, min(12.0, float(pz.get("tamano_gente", 1) or 1)))
    pob = float(pz.get("poblado", 1))
    out = []
    for F in familias_pueblo(pz, np_):
        # con `asiento`, las familias ya están desde el cuadro 0 (trazanueva.js)
        desde = None if float(pz.get("asiento", 0) or 0) > 0 else t_fase(pz["id"], eventos, "poblar", F["aP"], pob)
        if desde is False:
            continue
        fila = F["act"] == "pie"
        largo = ((F["n"] - 1) * 0.95 + 0.8) if fila else 3.3
        x = pz["x"] + (F["u"] * ux - F["v"] * uy) * k / um
        y = pz["y"] + (F["u"] * uy + F["v"] * ux) * k / um
        d = {"gente": True, "nivel": "objeto", "animado": True, "distancia_m": [20, 500],
             "contiene": ["familia en la plaza" if F["plaza"] else "familia en su solar"]}
        if desde is not None:
            d["desde"] = desde
        out.append(cosas_pieza("familia", x, y, largo * uf * k, (1.6 if fila else 3.3) * uf * k, 1.8 * uf * k, ux, uy, **d))
    return out


def con_eventos(lista, eventos, X):
    """El reloj de cada fase (el primer evento `fase` de cada nombre: `t0_fases`, que lee el .js en vez de buscar sus eventos)
    y, en un pueblo de indios con `familias`, las familias como `_cosas` de su primer evento `fase` (gente en la medida)."""
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    for np_, pz in enumerate(lista):
        t0 = {}
        for e in eventos:
            if e.get("tipo") == "fase" and e.get("pieza") == pz["id"]:
                n = e.get("nombre")
                t0[n] = min(t0.get(n, 1e9), float(e.get("t", 0)))
        pz["t0_fases"] = t0
        # las familias cuentan como gente en la medida de la escena. Una pieza con `_cosas` pierde su caja entera (la que
        # llena el cuadro, maqueta_escena.cosas), así que van como partes del PRIMER evento `fase` de la pieza (cada una con su
        # `desde`): la caja de siempre se queda y se suman las familias
        if pz.get("variante") == "pueblo_indios" and pz.get("familias"):
            fases = sorted((e for e in eventos if e.get("tipo") == "fase" and e.get("pieza") == pz["id"]), key=lambda e: float(e.get("t", 0)))
            if fases:
                fam = cosas_familias(pz, eventos, um, np_)
                for F in fam:
                    F.setdefault("desde", 0.0)
                fases[0]["_cosas"] = [c for c in (fases[0].get("_cosas") or []) if c.get("clave") != "familia"] + fam
    return {}
