"""Evento «lahar»: un lahar de LLUVIA, sin erupción, sobre una pieza `aldeabarranca`. Llueve; lo alto de la ladera del
cono se desprende y deja una cicatriz de tierra fresca; el lodo café, espeso, baja por la barranca con la cabeza
abultada, crece en pulsos (sube por las paredes), arrastra bloques y troncos, golpea el puente de la carretera y se lo
lleva (sus tramos se van flotando río abajo; quedan los estribos); los vecinos se alejan del cauce y los carros se
detienen lejos del puente. Al pasar deja un depósito café húmedo. Sin humo ni nube. Ilustra: no mide.

Todo en METROS LOCALES de la pieza (u: hacia el volcán; v: a su izquierda); el módulo lo lleva al mundo con el mismo
`rumbo`, `tamano` y centro que la pieza (la cuenta de aldeabarranca.py → Geo).

- EL CAUCE: el eje de la barranca (Geo.va) desde lo alto de la cicatriz (u = U_TOP) hacia abajo, con su medio ancho.
- LAS FASES (fracción x de `dur`, la misma tabla que lahar.js): desprende 0–X_SUELTA (la cicatriz se abre y su masa
  entra al cauce) → baja X_SUELTA–X_PUENTE (el frente llega al puente; crece en pulsos) → puente X_PUENTE–X_ROMPE (golpea
  y se lo lleva) → sigue hasta X_PARA → depósito X_BAJA–1 (el nivel baja a la capa que queda).
Resuelto: {pieza, fx, fy, rumbo, tamano, k, ancho, ph, cauce [[u, v, s, hw]], s_cic, s_b, s_fin, lluvia, crece, puente,
desborde, bloques, troncos, carros, queda, semilla, gente [[u, v, sale, lejos]], sfx_puente, t_puente}.

SUENA: `efectos(e)` → [[t, id]] el golpe del puente (`sfx_puente`) en t + X_ROMPE·dur, además del `sfx` del evento.

PUBLICA (para la cámara, las marcas y las anotaciones; en unidades de la escena): «<pieza>.frente» (con `tramos`: dónde va
la cabeza del lodo), «<pieza>.puente» (el cruce de la carretera) y «<pieza>.cicatriz» (lo alto que se desprende). Un
evento no tiene la vía formal de las piezas (con_eventos): escribe en X.publicados con la misma forma que
publicar_lugares (como caidabus)."""
import math

from maqueta_tipos import aldeabarranca as AB

U_TOP = 800.0                 # lo alto de la cicatriz (sobre el cono, arriba de donde empieza la barranca)
U_CIC = 690.0                 # donde termina la cicatriz y el lodo ya va por el cauce
X_SUELTA, X_PUENTE, X_ROMPE, X_SIGUE, X_PARA, X_BAJA = 0.14, 0.5, 0.56, 0.6, 0.9, 0.72
SIGUE_M = 25.0                # lo que avanza el frente mientras golpea el puente


def _geo(pz):
    return AB.Geo(float(pz["ancho_barranca_m"]), AB.fase(int(pz["semilla"])))


def _cauce(G):
    cl, u = [], U_TOP
    while u > AB.UBOT:
        cl.append((u, G.va(u)))
        u -= 8
    S = [0.0]
    for i in range(1, len(cl)):
        S.append(S[-1] + math.hypot(cl[i][0] - cl[i - 1][0], cl[i][1] - cl[i - 1][1]))
    return cl, S


def _liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def frente(e, x):
    """La distancia s (m locales sobre el cauce) de la cabeza del lodo en la fracción x de `dur` (la cuenta de lahar.js)."""
    sc, sb, sf = e["s_cic"], e["s_b"], e["s_fin"]
    sale = lambda p: 1 - (1 - min(1.0, max(0.0, p))) ** 2
    if x <= 0:
        return 0.0
    if x < X_SUELTA:
        return sc * sale(x / X_SUELTA)
    if x < X_PUENTE:
        return sc + (sb - sc) * ((x - X_SUELTA) / (X_PUENTE - X_SUELTA)) ** 0.9
    if x < X_SIGUE:
        return sb + SIGUE_M * _liso(X_PUENTE, X_SIGUE, x)
    return sb + SIGUE_M + (sf - sb - SIGUE_M) * sale((x - X_SIGUE) / (X_PARA - X_SIGUE))


def resolver(e, X, que):
    pid = e["pieza"]
    pz = X.por_id.get(pid)
    if not pz or pz.get("tipo") != "aldeabarranca" or "rumbo" not in pz:
        raise X.m3.Falla("M3D2", "%s: `pieza` tiene que ser una aldeabarranca (el lahar baja por su barranca y pasa bajo su puente)" % que)
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    tam = float(pz["tamano"])
    G = _geo(pz)
    cl, S = _cauce(G)
    hw = [G.hw(min(u, AB.UTOP)) for u, _ in cl]
    vb, _, _ = G.cruce()
    ub = G.ur(vb)
    ib = min(range(len(cl)), key=lambda i: (cl[i][0] - ub) ** 2 + (cl[i][1] - vb) ** 2)
    s_b = S[ib]
    s_cic = S[min(range(len(cl)), key=lambda i: abs(cl[i][0] - U_CIC))]
    s_fin = min(S[-1] - 20, s_b + 380)

    # la gente: al final de las tres calles que bajan hacia la barranca (u = 72, −38, −142); se alejan por la calle (−v)
    n = int(e.get("gente", 6))
    D = max(0.5, float(e.get("dur", 10.0)))
    gente = []
    for i in range(n):
        uu = (72.0, -38.0, -142.0)[i % 3] + (1.3 if (i // 3) % 2 else -1.3)
        top = G.va(uu) - G.hw(uu) * 1.25 - 28
        vv = top - 6.0 * (i // 3) - 2.0 * ((i * 7) % 3)
        gente.append([round(uu, 2), round(vv, 2), round(0.18 * D + 0.35 * i, 3), round(34 + 8 * ((i * 5) % 3), 1)])

    if pz.get("personas") and n > 0:   # m680: solo si la gente quedaría repetida (los vecinos de la aldea ya huyen solos del lahar, m520)
        X.avisos.append("%s: «%s» trae personas: %d; siguen en sus calles como si nada. Ponle personas: 0 (los vecinos que "
                        "se alejan del cauce los pone este evento con `gente`)" % (que, pid, int(pz["personas"])))

    r = {"pieza": pid, "fx": pz["x"], "fy": pz["y"], "rumbo": float(pz["rumbo"]), "tamano": tam, "k": tam / um,
         "ancho": float(pz["ancho_barranca_m"]), "ph": AB.fase(int(pz["semilla"])),
         "cauce": [[round(a, 2), round(b, 2), round(s, 2), round(h, 2)] for (a, b), s, h in zip(cl, S, hw) if s <= s_fin + 60],
         "s_cic": round(s_cic, 2), "s_b": round(s_b, 2), "s_fin": round(s_fin, 2),
         "lluvia": float(e.get("lluvia", 0.7)), "crece": float(e.get("crece", 8)), "puente": e.get("puente", True) is not False,
         "desborde": float(e.get("desborde", 0.2)), "bloques": int(e.get("bloques", 18)), "troncos": int(e.get("troncos", 8)),
         "carros": int(e.get("carros", 2)), "queda": e.get("queda", True) is not False, "semilla": int(e.get("semilla", 1)),
         "gente": gente, "fases": [X_SUELTA, X_PUENTE, X_ROMPE, X_SIGUE, X_PARA, X_BAJA], "sigue_m": SIGUE_M}
    sp = e.get("sfx_puente", "derrumbe")
    r["sfx_puente"] = sp if (sp and sp != "ninguno" and r["puente"]) else None
    r["t_puente"] = t_puente(e)
    if r["sfx_puente"]:
        X.avisos.append("%s: el lodo se lleva el puente en t = %.2f s y ahí suena «%s» (`sfx_puente`, lahar.efectos). Si el "
                        "núcleo aún no lo mezcla, ancla el golpe (marca o resaltar con ese `sfx`) en ese segundo, no en la frase"
                        % (que, r["t_puente"], r["sfx_puente"]))
    _publicar(r, e, X, G)
    return r


def t_puente(e):
    """El segundo (tiempo del tramo) en que el lodo le pasa encima al puente y sus tramos se van: t + X_ROMPE·dur (la
    misma tabla de fases que lahar.js)."""
    return round(float(e.get("t", 0) or 0) + X_ROMPE * max(0.5, float(e.get("dur", 10.0))), 3)


def efectos(e):
    """m (brief b2) · los sonidos PROPIOS del evento además de su `sfx` al empezar → [[t, id]]: el golpe del puente
    (`sfx_puente`, defecto «derrumbe») en el cuadro en que el lodo se lo lleva. [] si `puente: false` o «ninguno»."""
    if e.get("puente", True) is False:
        return []
    sp = e.get("sfx_puente", "derrumbe")
    return [[t_puente(e), sp]] if sp and sp != "ninguno" else []


def _mundo(e, u, v):
    a = math.radians(e["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    return e["fx"] + (u * ux - v * uy) * e["k"], e["fy"] + (u * uy + v * ux) * e["k"]


def _en(e, s):
    C = e["cauce"]
    for i in range(1, len(C)):
        if C[i][2] >= s:
            a, b = C[i - 1], C[i]
            f = (s - a[2]) / ((b[2] - a[2]) or 1e-9)
            return _mundo(e, a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f)
    return _mundo(e, C[-1][0], C[-1][1])


def _publicar(r, e, X, G):
    pub = getattr(X, "publicados", None)
    if pub is None:
        return
    t0, D = float(e.get("t", 0) or 0), max(0.5, float(e.get("dur", 10.0)))
    tramos = []
    for x in (0.0, X_SUELTA, 0.3, X_PUENTE, X_SIGUE, 0.75, X_PARA):
        fx, fy = _en(r, frente(r, x))
        tramos.append({"desde_t": round(t0 + x * D, 3), "x": round(fx, 2), "y": round(fy, 2)})
    vb, _, _ = G.cruce()
    px, py = _mundo(r, G.ur(vb), vb)
    cx, cy = _mundo(r, (U_TOP + U_CIC) / 2, G.va((U_TOP + U_CIC) / 2))
    pid = r["pieza"]
    lugs = {"frente": {"x": tramos[0]["x"], "y": tramos[0]["y"], "nombre": "Frente del lahar", "peso": 0.8, "tramos": tramos},
            "puente": {"x": round(px, 2), "y": round(py, 2), "nombre": "Puente", "peso": 0.7},
            "cicatriz": {"x": round(cx, 2), "y": round(cy, 2), "nombre": "Cicatriz", "peso": 0.5}}
    for i, l in lugs.items():
        if not X.S.dentro(l["x"], l["y"]):
            continue
        pub["%s.%s" % (pid, i)] = l
        pub.setdefault(i, l)


def puntos(e, u, G=None):
    """La cabeza del lodo en la fracción u (M3D6)."""
    return [_en(e, frente(e, u))]


def origen(e, G=None):
    return _en(e, 0.0)
