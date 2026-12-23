"""Pieza «laderaacceso»: una ladera GENÉRICA junto a una vía urbana de dos sentidos, cortada en gradas (taludes) para un
acceso vehicular; al otro lado de la vía, el muro de concreto de un estacionamiento y el volumen de un templo grande sin
rótulo, cruz ni marca, con edificios genéricos al fondo. Excavadoras que cortan y cargan, volteos, obreros, agentes que
dan el paso con conos y polvo. Fases «cortar» (el frente del corte avanza a lo largo de la ladera) y «plan» (un puente
curvo, discontinuo y tenue, sale de la vía hacia el acceso). Nada afirma un sitio, una máquina, un número de gradas ni una
cota: todo es ilustrativo (Esquema).

Ejes locales (METROS): `lugar` es el PIE de la ladera al centro del corte; `rumbo` es hacia dónde MIRA la ladera (de la
ladera a la vía); u entra a la ladera (u < 0: la vía, el muro, el estacionamiento y el templo), v a lo largo de la vía (a
la izquierda de quien mira la ladera). La misma cuenta vive en video/maqueta/piezas/laderaacceso.js (`disp`, `natural`,
`grada`, `alto`).

- LA LADERA: natural = HN·(1 − (1 − u/UN)²) con HN = 1.25·alto y UN = 2·HN / tan 55°; el corte = gradas de alto
  alto/N con caras a 65°, bermas de 4 m y la plataforma del pie de P0 = 12 m; la berma 1 se ensancha a 14 m en el acceso.
  El corte vale min(natural, gradas) detrás del frente vf = VC + 8 − (2·VC + 16)·avance (VC = largo/2).
- LA VÍA: carriles de 3.4 m desde u = −1.6; los de la ladera van hacia +v, los del muro hacia −v; el último (junto al
  muro) es el «reversible». Acera de 1.8 m, el muro en uM = borde − 2.0.
- PUBLICA su relieve (`_alturas`, la ladera con el corte en `avance`), sus caminos «<id>.carril-1…n» y «<id>.reversible»
  y sus lugares: muro, estacionamiento, templo, ladera, taludes, acceso, pie, cima, puente-plan, via y obra (con su lev);
  y los de lo que trabaja: excavadora-N, volteo-N y agente-N (N desde 1). La excavadora sigue al frente del corte y el
  volteo su vuelta (ida de reversa, carga, salida): TRAMOS cada 0.25 s (la misma cuenta que `en` del .js), con la fase
  «cortar» de sus eventos `fase` si los hay (con_eventos) o con cortar_s / avance.
Resuelta: {x, y, rumbo, alto, largo, carriles, muro_m, templo, estacionamiento, excavadoras, volteos, obreros, agentes,
conos, polvo, personajes, vehiculos, avance, cortar_s, cortar_dur, plan, plan_s, plan_dur, largo_puente_m, semilla,
tamano_gente, tamano_maquinas, trabajar_al_final, carga_s, d, usa}."""
import math

from maqueta_tipos import _relieve as RL
from maqueta_tipos.esquema import cadena

LW, P0, BERMA, ACW = 3.4, 12.0, 4.0, 14.0
T_NAT, T_CARA = math.tan(math.radians(55)), math.tan(math.radians(65))
EP, TD = 48.0, 58.0


def s3(x):
    v = min(1.0, max(0.0, x))
    return v * v * (3 - 2 * v)


def disp(alto, largo, carriles, puente):
    """La disposición en metros (la misma que `disp` del .js)."""
    H = float(alto)
    N = max(2, min(6, int(round(H / 7.5))))
    hb = H / N
    rf = hb / T_CARA
    HN = 1.25 * H
    UN = 2 * HN / T_NAT
    VC = float(largo) / 2
    VL = VC + 45
    n = max(2, min(4, int(carriles)))
    nA = int(math.ceil(n / 2.0))
    uR0 = -1.6
    uR1 = uR0 - n * LW
    uM = uR1 - 2.0
    lanes = [(uR0 - LW * (i + 0.5), 1 if i < nA else -1) for i in range(n)]
    vB = 0.35 * VC
    uE = P0 + rf + ACW * 0.55
    uC = (uR0 + uR1) / 2
    Lp = float(puente)
    # el ángulo del arco: R(1 − cos θ) = uE − uC con R = Lp / θ
    lo, hi = 0.2, 1.65
    for _ in range(40):
        th = (lo + hi) / 2
        if Lp * (1 - math.cos(th)) / th < uE - uC:
            lo = th
        else:
            hi = th
    th = (lo + hi) / 2
    R = Lp / th
    vA = vB - R * math.sin(th)
    return {"H": H, "N": N, "hb": hb, "rf": rf, "HN": HN, "UN": UN, "UH": UN + 18, "VC": VC, "VL": VL, "n": n, "nA": nA,
            "uR0": uR0, "uR1": uR1, "uM": uM, "lanes": lanes, "vB": vB, "uE": uE, "uC": uC, "th": th, "R": R, "vA": vA,
            "uP1": uM - EP, "uT1": uM - EP - 4 - TD}


def natural(D, u, v, ph):
    yard = s3((v - D["VC"]) / 8.0) * (P0 + 2)
    uu = u - yard
    if uu <= 0:
        return 0.0
    x = min(1.0, uu / D["UN"])
    h = D["HN"] * (1 - (1 - x) ** 2)
    h += 0.05 * D["H"] * math.sin(v / 23.0 + ph) * s3(uu / 30.0) + 0.03 * D["H"] * math.sin(v / 9.0 + 2 * ph) * s3(uu / 40.0)
    return h


def ancho_acceso(D, v):
    return (ACW - BERMA) * s3((v - (D["vB"] - 14)) / 6.0) * s3(((D["vB"] + 14) - v) / 6.0)


def grada(D, u, v):
    if u <= P0:
        return 0.0
    x = P0
    for i in range(D["N"]):
        if u <= x + D["rf"] or i == D["N"] - 1:
            return i * D["hb"] + (u - x) * T_CARA
        x += D["rf"]
        b = BERMA + (ancho_acceso(D, v) if i == 0 else 0.0)
        if u <= x + b:
            return (i + 1) * D["hb"]
        x += b
    return 1e9


def alto(D, u, v, A, ph):
    nat = natural(D, u, v, ph)
    vf = D["VC"] + 8 - (2 * D["VC"] + 16) * A
    k = s3((v - vf) / 10.0 + 0.5) * s3((D["VC"] + 6 - abs(v)) / 12.0)
    if k <= 0:
        return nat
    return nat - k * max(0.0, nat - min(nat, grada(D, u, v)))


def ancho_frente(D, A):
    vf = D["VC"] + 8 - (2 * D["VC"] + 16) * A
    return max(-D["VC"] + 4, min(D["VC"] + 4, vf))


def nivel_u(D, j):
    return P0 - 3.0 if j == 0 else P0 + j * D["rf"] + (j - 1) * BERMA + BERMA / 2


def exc_u(D, j, TM):
    return P0 - 3.0 * TM if j == 0 else nivel_u(D, j) + max(0.0, 1.62 * TM - BERMA / 2 + 0.1)


def carril_volteo(i, TM):
    return 4.0 + (1 if i % 2 else -1) * 1.4 * TM


TI, TCG = 8.0, 7.0
PERV = 2 * (2 * TI + TCG)


def trabajo(A, sigue):
    return s3(A / 0.05) * (1.0 if sigue else 1 - s3((A - 0.97) / 0.03))


def entra_sale(u):
    u = min(1.0, max(0.0, u))
    return 4 * u ** 3 if u < 0.5 else 1 - (-2 * u + 2) ** 3 / 2


def agentes_uv(D, n):
    vg = D["VC"] + 8
    uR0, uR1 = D["uR0"], D["uR1"]
    return [(uR0 - 1.0, vg - 12), (uR1 + 1.0, vg + 12), ((uR0 + uR1) / 2 + LW * 0.5, vg), (uR0 - 1.0, vg - 40)][:max(0, min(4, n))]


def maquinas(r, D, A, t):
    """Dónde está cada máquina en t con el corte en A (metros locales u, v): la misma cuenta que `en` del .js."""
    TM = max(1.0, min(1.6, float(r.get("tamano_maquinas") or 1.0)))
    w, wP = trabajo(A, r.get("trabajar_al_final")), s3(A / 0.05)
    vfC = ancho_frente(D, A)
    vE0 = vfC + 6
    vCarga = vE0 + 9.5 * TM
    out = {}
    NE = max(1, min(4, min(int(r["excavadoras"]), D["N"])))
    for j in range(NE):
        park = (9.5 - 2.2 * j, D["VC"] + 16 + 7 * TM * j)
        uW, vW = exc_u(D, j, TM), vfC + 6 + 3.5 * j
        out["excavadora-%d" % (j + 1)] = (park[0] + (uW - park[0]) * wP, park[1] + (vW - park[1]) * wP)
    vEnd = D["VL"] + 8 * TM
    corre = (TI + TCG / 2 - r["carga_s"]) / PERV if r.get("carga_s") is not None else 0.0
    for i in range(max(0, min(4, int(r["volteos"])))):
        ph = (i >> 1) * 0.5 + (i % 2) * 0.23 + corre
        tc = ((t / PERV + ph) % 1.0) * PERV
        if tc < TI:
            v = vEnd + (vCarga - vEnd) * entra_sale(tc / TI)
        elif tc < TI + TCG:
            v = vCarga
        elif tc < 2 * TI + TCG:
            v = vCarga + (vEnd - vCarga) * entra_sale((tc - TI - TCG) / TI)
        else:
            v = vEnd + 20
        u = carril_volteo(i, TM)
        park = (u, D["VC"] + 44 + 9 * TM * (i >> 1))
        u, v = park[0] + (u - park[0]) * w, park[1] + (v - park[1]) * w
        # fuera de la escena (se encoge en el .js): el lugar espera en la boca del patio
        out["volteo-%d" % (i + 1)] = (u, min(v, D["VL"] - 4))
    return out


def _tramos(r, D, mundo, A_en, t_fin):
    """Los lugares de lo que trabaja como TRAMOS cada 0.25 s de 0 a t_fin (sin repetir los que no se mueven)."""
    TM = max(1.0, min(1.6, float(r.get("tamano_maquinas") or 1.0)))
    TG = max(1.0, min(2.0, float(r.get("tamano_gente") or 1.0)))
    k = r["escala_k"]
    res = {}
    n = int(round(t_fin / 0.25)) + 1
    for q in range(n):
        t = q * 0.25
        for nombre, (u, v) in maquinas(r, D, A_en(t), t).items():
            x, y = mundo(u, v)
            tr = res.setdefault(nombre, [])
            if not tr or abs(tr[-1]["x"] - x) > 0.05 * k or abs(tr[-1]["y"] - y) > 0.05 * k:
                tr.append({"desde_t": round(t, 2), "x": round(x, 2), "y": round(y, 2)})
    out = {}
    for nombre, tr in res.items():
        es_exc = nombre.startswith("excavadora")
        out[nombre] = {"nombre": ("Excavadora " if es_exc else "Volteo ") + nombre.split("-")[1], "peso": 0.8 if es_exc else 0.7,
                       "lev": round((2.4 if es_exc else 1.9) * TM * k, 2), "tramos": tr}
    for i, (u, v) in enumerate(agentes_uv(D, int(r["agentes"]))):
        x, y = mundo(u, v)
        out["agente-%d" % (i + 1)] = {"nombre": "Agente %d" % (i + 1), "peso": 0.7, "x": round(x, 2), "y": round(y, 2),
                                      "lev": round(1.1 * 1.25 * TG * k, 2)}
    return out


def _t_fin(X, eventos=()):
    fin = float(getattr(X, "dur", 0) or 0)
    for e in eventos or ():
        fin = max(fin, float(e.get("t", 0) or 0) + float(e.get("dur", 0) or 0) + 5)
    return min(600.0, max(60.0, fin))


def _mundo_de(r):
    k = r["escala_k"]
    a = math.radians(r["rumbo"])
    fx, fy = math.cos(a), math.sin(a)
    return lambda u, v: [r["x"] + (-u * fx - v * fy) * k, r["y"] + (-u * fy + v * fx) * k]


def _A_propio(r):
    if r["cortar_s"] is not None:
        return lambda t: max(0.0, min(1.0, (t - r["cortar_s"]) / max(0.1, r["cortar_dur"])))
    a = max(0.0, min(1.0, r["avance"]))
    return lambda t: a


def _valor_fase(evs, t):
    """El valor de una fase en t con sus eventos `fase` (el máximo del cuadro, como ctx.fase), o None si nadie escribe."""
    val = None
    for e in evs:
        t0, dur = float(e.get("t", 0)), max(0.05, float(e.get("dur", 1)))
        if t < t0:
            continue
        u = min(1.0, (t - t0) / dur)
        if u >= 1 and e.get("sostener") is False:
            continue
        w = u if e.get("curva") == "lineal" else u * u * (3 - 2 * u)
        v = float(e.get("de", 0)) + (float(e.get("a", 1)) - float(e.get("de", 0))) * w
        val = v if val is None else max(val, v)
    return val


def con_eventos(lista, eventos, X):
    """Con eventos `fase` «cortar» sobre la pieza, la excavadora y el volteo siguen al frente que ESOS eventos mueven."""
    out = {}
    for pz in lista:
        evs = [e for e in eventos if e.get("tipo") == "fase" and e.get("pieza") == pz["id"] and e.get("nombre") == "cortar"]
        if not evs:
            continue
        D = disp(pz["alto"], pz["largo"], pz["carriles"], pz["largo_puente_m"])
        propio = _A_propio(pz)

        def A_en(t, evs=evs, propio=propio):
            v = _valor_fase(evs, t)
            return max(0.0, min(1.0, v)) if v is not None else propio(t)
        out[pz["id"]] = _tramos(pz, D, _mundo_de(pz), A_en, _t_fin(X, eventos))
    return out


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    opc = lambda k, d: d if p.get(k) is None else p[k]
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(opc("rumbo", 0)), "alto": float(opc("alto_ladera_m", 30)),
         "largo": float(opc("largo_m", 120)), "carriles": int(opc("carriles", 3)), "muro_m": float(opc("muro_m", 3.5)),
         "templo": bool(opc("templo", True)), "estacionamiento": bool(opc("estacionamiento", True)),
         "excavadoras": int(opc("excavadoras", 2)), "volteos": int(opc("volteos", 2)), "obreros": int(opc("obreros", 6)),
         "agentes": int(opc("agentes", 2)), "conos": int(opc("conos", 16)), "polvo": float(opc("polvo", 0.5)),
         "personajes": bool(opc("personajes", True)), "vehiculos": int(opc("vehiculos", 10)),
         "avance": float(opc("avance", 0.5)), "cortar_s": None if p.get("cortar_s") is None else float(p["cortar_s"]),
         "cortar_dur": float(opc("cortar_dur", 8.0)), "plan": float(opc("plan", 0.0)),
         "plan_s": None if p.get("plan_s") is None else float(p["plan_s"]), "plan_dur": float(opc("plan_dur", 3.0)),
         "largo_puente_m": float(opc("largo_puente_m", 50)), "semilla": int(opc("semilla", 1)),
         "tamano_gente": float(opc("tamano_gente", 1.0)), "tamano_maquinas": float(opc("tamano_maquinas", 1.0)),
         "trabajar_al_final": bool(opc("trabajar_al_final", False)),
         "carga_s": None if p.get("carga_s") is None else float(p["carga_s"])}
    if r["cortar_s"] is not None and r["avance"] > 0:
        X.avisos.append("%s: con `cortar_s` el corte arranca de 0 (avance %.2f solo vale antes de que llegue)" % (que, r["avance"]))
    usa = ["arbol"]
    if r["vehiculos"] or r["estacionamiento"]:
        usa += ["carro", "camion"]
    if r["obreros"] or r["agentes"]:
        usa.append("persona")
        if r["personajes"]:
            usa += (["albanil"] if r["obreros"] else []) + (["policia"] if r["agentes"] else [])
    r["usa"] = usa
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = 1.0 / um
    r["escala_k"] = k
    a = math.radians(r["rumbo"])
    fx, fy = math.cos(a), math.sin(a)
    D = disp(r["alto"], r["largo"], r["carriles"], r["largo_puente_m"])
    r["d"] = {k2: v for k2, v in D.items() if k2 != "lanes"}
    ph = (r["semilla"] * 0.6180339887 % 1.0) * 2 * math.pi
    A0 = 0.0 if r["cortar_s"] is not None else max(0.0, min(1.0, r["avance"]))

    def mundo(u, v):
        return [r["x"] + (-u * fx - v * fy) * k, r["y"] + (-u * fy + v * fx) * k]

    def local(x, y):
        dx, dy = (x - r["x"]) / k, (y - r["y"]) / k
        return -(dx * fx + dy * fy), -dx * fy + dy * fx

    UH, VL = D["UH"], D["VL"]
    esq = [mundo(0, -VL), mundo(UH, -VL), mundo(UH, VL), mundo(0, VL)]
    xs, ys = [c[0] for c in esq], [c[1] for c in esq]

    def f(x, y):
        u, v = local(x, y)
        if u < -0.5 or u > UH + 1 or abs(v) > VL + 1:
            return 0.0
        return max(0.0, alto(D, u, v, A0, ph)) * k

    r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], 141, 101, f, [c for e in esq for c in e])]
    caminos = {}
    for i, (u, s) in enumerate(D["lanes"]):
        pts = [mundo(u, -VL + 2 + (2 * VL - 4) * j / 24) for j in range(25)]
        caminos["%s.carril-%d" % (p["id"], i + 1)] = cadena(pts if s > 0 else pts[::-1])
    uRev, sRev = D["lanes"][-1]
    pts = [mundo(uRev, -VL + 2 + (2 * VL - 4) * j / 24) for j in range(25)]
    caminos["%s.reversible" % p["id"]] = cadena(pts if sRev > 0 else pts[::-1])
    r["_caminos"] = caminos
    hb, N = D["hb"], D["N"]
    uCara = P0 + N * D["rf"] / 2 + (N - 1) * BERMA / 2
    crest = P0 + N * D["rf"] + (N - 1) * BERMA + 10
    phm = D["th"] / 2
    uPm = D["uC"] + D["R"] * (1 - math.cos(phm))
    vPm = D["vA"] + D["R"] * math.sin(phm)
    sitios = {
        "muro": ("Muro", D["uM"], 0.0, r["muro_m"] * 0.6, 0.6),
        "estacionamiento": ("Estacionamiento", D["uM"] - EP / 2, 0.0, 0.0, 0.5),
        "templo": ("Templo", D["uT1"] + TD / 2, 0.0, 12.0, 0.5),
        "ladera": ("Ladera", D["UN"] * 0.45, -D["VC"] - 20, natural(D, D["UN"] * 0.45, -D["VC"] - 20, ph), 0.6),
        "taludes": ("Taludes", uCara, -0.2 * D["VC"], alto(D, uCara, -0.2 * D["VC"], 1.0, ph), 0.9),
        "acceso": ("Acceso", D["uE"], D["vB"], hb, 0.8),
        "pie": ("Pie de la ladera", P0 / 2, 0.0, 0.0, 0.6),
        "cima": ("Cima", crest, 0.0, natural(D, crest, 0.0, ph), 0.5),
        "puente-plan": ("Puente (plan)", uPm, vPm, hb * 0.5 + 1, 0.7),
        "via": ("Vía", D["uC"], 0.0, 0.0, 0.7),
        "obra": ("Acceso de obra", P0 / 2, D["VC"] + 22, 0.0, 0.5),
    }
    r["_lugares"] = {}
    for i, (nombre, u, v, z, peso) in sitios.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round(max(0.0, z) * k, 2)}
    # lo que trabaja (excavadora-N, volteo-N, agente-N): con cortar_s / avance; si un evento `fase` mueve «cortar»,
    # con_eventos los vuelve a publicar con esa fase
    r["_lugares"].update(_tramos(r, D, mundo, _A_propio(r), _t_fin(X, getattr(X, "eventos", None))))
    return r


def centro(pz, G):
    D = disp(pz.get("alto", 30), pz.get("largo", 120), pz.get("carriles", 3), pz.get("largo_puente_m", 50))
    um = (D["UH"] + (D["uT1"] - 60)) / 2
    a = math.radians(pz.get("rumbo", 0))
    return pz["x"] - um * math.cos(a), pz["y"] - um * math.sin(a)


def huella_m(pz):
    """Medio largo (de la ladera al fondo), medio ancho (a lo largo de la vía) y el rumbo en radianes."""
    D = disp(pz.get("alto", 30), pz.get("largo", 120), pz.get("carriles", 3), pz.get("largo_puente_m", 50))
    return (D["UH"] - (D["uT1"] - 60)) / 2, D["VL"], math.radians(pz.get("rumbo", 0))
