"""EL TABLERO DE UN PUENTE (m503): por dónde va una vía marcada `puente` en la capa calles de un set de ciudad (la etiqueta
`bridge` de OpenStreetMap, m375: scripts/build_set3d.py).

Una vía posada sobre el suelo baja al fondo del barranco que su puente cruza. Aquí se calcula su TABLERO: entre sus dos
estribos la altura va en línea recta, en vez de seguir el suelo. Lo usan las reglas de `calles` y de `carretera`; lo dibuja
MAQ.TABLERO (video/maqueta/piezas/calles.js) con la misma cuenta.

- Un PUENTE son los tramos marcados `puente` que se siguen por sus cabos (la misma vía, partida en varios tramos de OSM) y
  sus GEMELOS (la otra calzada: paralela, a menos de GEMELOS m): todos van en UN plano, así las dos calzadas y la
  `carretera` que pasa por ellas quedan a la misma altura.
- Solo se TIENDE si el claro lo pide: bajo la recta entre los dos cabos del puente queda, en algún punto, CLARO_MIN o más.
  Un paso a desnivel sobre suelo plano (el relieve no trae su terraplén) sigue posado, igual que antes de m503.
- El ESTRIBO: el relieve (≈ 15–30 m por celda) redondea el borde del barranco, y en el cabo del puente el suelo ya va
  cuesta abajo. La recta no sale de ahí sino de donde el acceso deja de subir (el borde: hasta ESTRIBO_MAX m por la vía que
  sigue del puente; si no se allana, del cabo mismo). Entre ese punto y el cabo la vía va sobre un TERRAPLÉN (relleno con
  sus muros), no sobre tablero: el tablero, sus pilas y su barandal van solo entre los dos cabos que da OSM.
- El plano nunca queda bajo tierra: donde el suelo sube sobre él, la vía sigue el suelo (`alto`). Más allá de los dos
  puntos de estribo el plano baja con pendiente RAMPA hasta perderse en el suelo.

Un puente resuelto (viaja a motor.js en la pieza): {a, b (los dos cabos, el medio de sus calzadas), ea, eb (cuánto más allá
de cada cabo, por la recta, está el punto de estribo), za, zb (la altura absoluta del plano en esos dos puntos), margen,
rampa, lat (hasta dónde vale a los lados de la recta), claro, largo}. Todo en unidades de la escena (ciudad: metros, ya
exagerados; el suelo es el del MUNDO, sin relieve de pieza: S.suelo_base en Python, ctx.suelo en motor.js). Stdlib."""
import math

CLARO_MIN = 6.0      # con menos luz bajo la recta no se tiende tablero
PASO = 4.0           # cada cuánto se mide el suelo y se da la altura de un camino sobre el tablero
GEMELOS = 40.0       # dos puentes paralelos a menos de esto (de eje a eje) son las calzadas de uno solo
ESTRIBO_MAX = 80.0   # hasta dónde se busca, por el acceso, el borde del barranco
VENTANA, LLANO = 12.0, 0.06   # el acceso «deja de subir» donde gana menos de LLANO (6 %) en los VENTANA m que siguen
MARGEN = 40.0        # más allá del punto de estribo, la vía todavía mira el plano (por si le falta un resto por bajar)
RAMPA = 0.08         # la pendiente con que el plano se pierde más allá de los puntos de estribo
LAT = 80.0           # el plano vale hasta esta distancia a los lados de su recta
CERCA_EJE = 30.0     # un puente es del eje de una `carretera` si sus dos cabos caen a menos de esto del eje…
PARALELO = 0.5       # …y lo que cubre a lo largo del eje es al menos esta parte de su largo


def largo(pts):
    return sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(pts, pts[1:]))


def densa(pts, paso=PASO):
    """La polilínea con un punto cada ≤ paso, con su distancia desde el inicio: [(x, y, s), …]."""
    out, s = [], 0.0
    for a, b in zip(pts, pts[1:]):
        d = math.hypot(b[0] - a[0], b[1] - a[1])
        k = max(1, int(math.ceil(d / paso)))
        out += [(a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k, s + d * j / k) for j in range(k)]
        s += d
    out.append((pts[-1][0], pts[-1][1], s))
    return out


def _cabo(q):
    return (round(q[0], 1), round(q[1], 1))


def cadenas(tramos):
    """tramos: {clave: [[x, y], …]} de los tramos marcados `puente` de una vía → [[(clave, al_reves), …], …]: los que se
    siguen por un cabo que comparten dos y solo dos (una vía partida); cada tramo va en una sola cadena."""
    en = {}
    for k, pts in tramos.items():
        for e in (0, -1):
            en.setdefault(_cabo(pts[e]), []).append((k, e))

    def sigue(k, e):
        v = en[_cabo(tramos[k][e])]
        return next((o for o in v if o[0] != k), None) if len(v) == 2 else None
    vistos, out = set(), []
    # primero los que tienen un cabo libre (ahí empieza una cadena); lo que quede son anillos
    for k in sorted(tramos, key=lambda k: (sigue(k, 0) is not None and sigue(k, -1) is not None, str(k))):
        if k in vistos:
            continue
        cad, kk, r = [], k, sigue(k, 0) is not None and sigue(k, -1) is None    # se empieza por su cabo libre
        while kk is not None and kk not in vistos:
            vistos.add(kk)
            cad.append((kk, r))
            o = sigue(kk, 0 if r else -1)                           # el que sigue por el cabo de salida
            kk, r = (o[0], o[1] == -1) if o else (None, False)      # entra por su cabo o[1]: al revés si es el último
        out.append(cad)
    return out


def _acceso(calles, por_cabo, pts, fuera, propios, hasta):
    """La vía que SIGUE de un puente más allá de su cabo pts[fuera] (0 o −1), por los tramos sin marca de puente que salen de
    ese cabo más o menos en la dirección del puente (el más derecho; mejor si es de su misma vía). → [(x, y, d, i, s)]: puntos
    cada ≤ PASO con su distancia d desde el cabo, el tramo i por el que van y su distancia s dentro de él."""
    e = pts[fuera]
    ant = pts[1] if fuera == 0 else pts[-2]
    dx, dy = e[0] - ant[0], e[1] - ant[1]
    L = math.hypot(dx, dy) or 1.0
    dx, dy = dx / L, dy / L
    ref = calles[propios[0]]
    out, d, usados, nodo = [], 0.0, set(propios), e
    for _ in range(12):
        mejor = None
        for i, cabo in por_cabo.get(_cabo(nodo), ()):
            q = calles[i]
            if i in usados or q.get("puente"):
                continue
            P = q["puntos"] if cabo == 0 else q["puntos"][::-1]
            vx, vy = P[1][0] - P[0][0], P[1][1] - P[0][1]
            c = (vx * dx + vy * dy) / (math.hypot(vx, vy) or 1.0)
            if c < 0.5:
                continue
            nota = c + 0.5 * (q.get("clase") == ref.get("clase")) + 0.5 * bool(q.get("nombre") and q.get("nombre") == ref.get("nombre"))
            if mejor is None or nota > mejor[0]:
                mejor = (nota, i, cabo, P)
        if mejor is None:
            break
        _, i, cabo, P = mejor
        usados.add(i)
        Lt = largo(P)
        for x, y, s in densa(P)[(1 if out else 0):]:
            out.append((x, y, d + s, i, s if cabo == 0 else Lt - s))
            if d + s >= hasta:
                return out
        d += Lt
        nodo = P[-1]
        dx, dy = P[-1][0] - P[-2][0], P[-1][1] - P[-2][1]
        L = math.hypot(dx, dy) or 1.0
        dx, dy = dx / L, dy / L
    return out


def _estribo(acc, suelo):
    """Dónde el acceso deja de subir: (d, altura del suelo ahí). Sin acceso, o si no se allana en ESTRIBO_MAX: (0, None)."""
    if not acc or ESTRIBO_MAX <= 0:
        return 0.0, None
    g = [suelo(x, y) for x, y, *_ in acc]
    for k, (x, y, d, *_) in enumerate(acc):
        if d > ESTRIBO_MAX:
            break
        j = next((j for j in range(k, len(acc)) if acc[j][2] >= d + VENTANA), None)
        if j is None:                       # el acceso se acaba antes de la ventana: hasta aquí llegó
            return d, g[k]
        if (g[j] - g[k]) / (acc[j][2] - d) < LLANO:
            return d, g[k]
    return 0.0, None


def puentes_de(calles, suelo):
    """Los puentes TENDIDOS de la capa calles ([{puntos, clase, nombre, puente?}], en su orden): la lista de puentes
    resueltos (ver arriba), cada uno con `tramos`: [[i, s0, s1], …] (el tramo i de la capa va por el plano de s0 a s1,
    medidos desde su primer punto: los del puente, enteros; los de sus accesos, hasta donde el plano se pierde) y
    `miembros` (los tramos i que son puente)."""
    grupos = {}
    for i, q in enumerate(calles):
        if q.get("puente") and len(q["puntos"]) >= 2:
            grupos.setdefault((q.get("clase"), q.get("nombre", "")), {})[i] = q["puntos"]
    # 1. cada cadena de tramos de puente, con su recta de cabo a cabo y su claro
    cands = []
    for tramos in grupos.values():
        for cad in cadenas(tramos):
            pts, cortes = [], []
            for i, rev in cad:
                P = tramos[i][::-1] if rev else tramos[i]
                s0 = largo(pts)
                pts = pts + (P if not pts else P[1:])
                cortes.append((i, s0, largo(pts)))
            L = largo(pts)
            if L < 2:
                continue
            zA, zB = suelo(*pts[0]), suelo(*pts[-1])
            c = max(zA + (zB - zA) * s / L - suelo(x, y) for x, y, s in densa(pts))
            if c >= CLARO_MIN:
                cands.append({"pts": pts, "idx": [i for i, _, _ in cortes], "L": L})
    # 2. los gemelos (las calzadas de un mismo puente) se juntan; cada uno se orienta como el primero
    juntos = []
    for c in cands:
        a, b = c["pts"][0], c["pts"][-1]
        for G in juntos:
            r = G[0]
            ra, rb = r["pts"][0], r["pts"][-1]
            ux, uy = rb[0] - ra[0], rb[1] - ra[1]
            Lr = math.hypot(ux, uy) or 1.0
            ux, uy = ux / Lr, uy / Lr
            vx, vy = b[0] - a[0], b[1] - a[1]
            cosv = (vx * ux + vy * uy) / (math.hypot(vx, vy) or 1.0)
            mx, my = (a[0] + b[0]) / 2 - ra[0], (a[1] + b[1]) / 2 - ra[1]
            if abs(cosv) >= 0.9 and abs(-mx * uy + my * ux) <= GEMELOS and 0.25 * Lr <= mx * ux + my * uy <= 0.75 * Lr:
                if cosv < 0:
                    c["pts"] = c["pts"][::-1]
                G.append(c)
                break
        else:
            juntos.append([c])
    # 3. el plano de cada puente: de estribo a estribo
    por_cabo = {}
    for i, q in enumerate(calles):
        for e in (0, -1):
            por_cabo.setdefault(_cabo(q["puntos"][e]), []).append((i, e))
    prom = lambda v: sum(v) / len(v)
    out = []
    for G in juntos:
        a = [prom([c["pts"][0][k] for c in G]) for k in (0, 1)]
        b = [prom([c["pts"][-1][k] for c in G]) for k in (0, 1)]
        Lc = math.hypot(b[0] - a[0], b[1] - a[1]) or 1.0
        ux, uy = (b[0] - a[0]) / Lc, (b[1] - a[1]) / Lc
        lados = []          # por lado (0: el de a; 1: el de b): [(acceso, d del estribo, su altura, el suelo en el cabo)]
        for lado in (0, -1):
            v = []
            for c in G:
                acc = _acceso(calles, por_cabo, c["pts"], lado, c["idx"], ESTRIBO_MAX + MARGEN + VENTANA)
                d, z = _estribo(acc, suelo)
                v.append((acc, d, z, suelo(*c["pts"][lado])))
            lados.append(v)
        # la altura y la distancia del punto de estribo de cada lado: el promedio de sus calzadas (sin acceso, el cabo)
        e, z = [], []
        for lado, v in enumerate(lados):
            us, zs = [], []
            for acc, d, zz, _ in v:
                if zz is None:
                    continue
                x, y = next((q[0], q[1]) for q in acc if q[2] >= d)
                u = (x - a[0]) * ux + (y - a[1]) * uy          # la distancia, por la recta del puente (la vía puede torcer)
                us.append(max(0.0, -u if lado == 0 else u - Lc) if d > 0 else 0.0)
                zs.append(zz)
            e.append(prom(us) if us else 0.0)
            z.append(prom(zs) if zs else prom([g0 for *_, g0 in v]))
        pu = {"a": [round(a[0], 2), round(a[1], 2)], "b": [round(b[0], 2), round(b[1], 2)], "ea": round(e[0], 2), "eb": round(e[1], 2),
              "za": round(z[0], 2), "zb": round(z[1], 2), "margen": MARGEN, "rampa": RAMPA, "lat": LAT, "largo": round(Lc, 1)}
        # los tramos que van por el plano: los del puente, enteros; los de sus accesos, hasta donde el plano se pierde
        tramos, claro = [], 0.0
        for c in G:
            for i in c["idx"]:
                P = calles[i]["puntos"]
                tramos.append([i, 0.0, round(largo(P), 2)])
                claro = max([claro] + [altura(pu, x, y) - suelo(x, y) for x, y, _ in densa(P)])
        for lado, v in enumerate(lados):
            tope = e[lado] + MARGEN
            por_tramo = {}
            for acc, *_ in v:
                for x, y, d, i, s in acc:
                    if d <= tope:
                        r = por_tramo.setdefault(i, [s, s])
                        r[0], r[1] = min(r[0], s), max(r[1], s)
            tramos += [[i, round(s0, 2), round(s1, 2)] for i, (s0, s1) in sorted(por_tramo.items()) if s1 - s0 > 0.5]
        pu["claro"], pu["tramos"], pu["miembros"] = round(claro, 1), tramos, sorted(i for c in G for i in c["idx"])
        out.append(pu)
    return out


def altura(pu, x, y):
    """La altura (absoluta) del plano del puente en (x, y), o None fuera de su zona (más allá del margen o lejos de su recta)."""
    a, b = pu["a"], pu["b"]
    Lc = math.hypot(b[0] - a[0], b[1] - a[1]) or 1.0
    ux, uy = (b[0] - a[0]) / Lc, (b[1] - a[1]) / Lc
    u, w = (x - a[0]) * ux + (y - a[1]) * uy, -(x - a[0]) * uy + (y - a[1]) * ux
    if abs(w) > pu["lat"] or u < -pu["ea"] - pu["margen"] or u > Lc + pu["eb"] + pu["margen"]:
        return None
    if u < -pu["ea"]:
        return pu["za"] - pu["rampa"] * (-pu["ea"] - u)
    if u > Lc + pu["eb"]:
        return pu["zb"] - pu["rampa"] * (u - Lc - pu["eb"])
    return pu["za"] + (pu["zb"] - pu["za"]) * (u + pu["ea"]) / (Lc + pu["ea"] + pu["eb"])


def alto(pus, x, y, g):
    """La altura de la vía en (x, y) sobre los planos `pus`, con el suelo g bajo ese punto: nunca bajo tierra."""
    for pu in pus:
        h = altura(pu, x, y)
        if h is not None and h > g:
            g = h
    return g


def del_eje(pus, eje):
    """Los puentes de `pus` por los que pasa el EJE de una `carretera` ([[x, y], …]): sus dos cabos caen junto al eje y a lo
    largo de él (un puente que lo cruza por arriba no cuenta)."""
    eje_s, s = [], 0.0
    for i, q in enumerate(eje):
        if i:
            s += math.hypot(q[0] - eje[i - 1][0], q[1] - eje[i - 1][1])
        eje_s.append((q[0], q[1], s))

    def proy(x, y):
        mejor = (math.inf, 0.0)
        for p, q in zip(eje_s, eje_s[1:]):
            dx, dy = q[0] - p[0], q[1] - p[1]
            h = min(1.0, max(0.0, ((x - p[0]) * dx + (y - p[1]) * dy) / ((dx * dx + dy * dy) or 1e-9)))
            d = math.hypot(x - p[0] - dx * h, y - p[1] - dy * h)
            if d < mejor[0]:
                mejor = (d, p[2] + (q[2] - p[2]) * h)
        return mejor
    out = []
    for pu in pus:
        (da, sa), (db, sb) = proy(*pu["a"]), proy(*pu["b"])
        if da <= CERCA_EJE and db <= CERCA_EJE and abs(sb - sa) >= max(10.0, PARALELO * pu["largo"]):
            out.append(pu)
    return out


def cadena_z(pts, pus, suelo, paso=PASO):
    """Un camino [[x, y], …] de una carretera que pasa por los puentes `pus` → la cadena [[x, y, s, 0, z], …] con su altura
    sobre el suelo del mundo (m372): 0 donde va posado y, sobre un plano, lo que se alza sobre el suelo; con un punto cada
    ≤ paso dentro de la zona de un puente (entre dos puntos la altura va en recta: que no se despegue del tablero)."""
    out, s = [], 0.0
    z = lambda x, y: round(alto(pus, x, y, suelo(x, y)) - suelo(x, y), 2)
    zona = lambda x, y: any(altura(pu, x, y) is not None for pu in pus)
    for i, (x, y) in enumerate(pts):
        if i:
            a = pts[i - 1]
            d = math.hypot(x - a[0], y - a[1])
            k = max(1, int(math.ceil(d / paso)))
            for j in range(1, k):
                px, py = a[0] + (x - a[0]) * j / k, a[1] + (y - a[1]) * j / k
                if zona(px, py):
                    out.append([round(px, 2), round(py, 2), round(s + d * j / k, 2), 0, z(px, py)])
            s += d
        out.append([round(x, 2), round(y, 2), round(s, 2), 0, z(x, y)])
    return out


def lugares_en(pus, lugares, lugar_xy, suelo, medio, dentro=None):
    """Los lugares del mundo que caen SOBRE un puente tendido (a menos de `medio` de la recta entre sus dos cabos): la pieza
    los publica con `lev` (lo que el tablero se alza ahí sobre el suelo), y así una marca, la cámara o un «resaltar» que los
    nombran miran el tablero y no el fondo del barranco. → {id: {x, y, nombre, peso, lev}}."""
    out = {}
    for lid, l in (lugares or {}).items():
        try:
            x, y = lugar_xy(l)
        except (KeyError, TypeError):
            continue
        if dentro and not dentro(x, y):
            continue
        for pu in pus:
            a, b = pu["a"], pu["b"]
            Lc = math.hypot(b[0] - a[0], b[1] - a[1]) or 1.0
            ux, uy = (b[0] - a[0]) / Lc, (b[1] - a[1]) / Lc
            u, w = (x - a[0]) * ux + (y - a[1]) * uy, -(x - a[0]) * uy + (y - a[1]) * ux
            if 0 <= u <= Lc and abs(w) <= medio:
                lev = altura(pu, x, y) - suelo(x, y)
                if lev > 0.5:
                    out[lid] = {"x": round(x, 2), "y": round(y, 2), "nombre": l.get("nombre", lid), "peso": l.get("peso", 0.5), "lev": round(lev, 2)}
                break
    return out


def de_mundo(X, que):
    """Los puentes tendidos del mundo de la maqueta (una vez por mundo): [] si su capa calles no trae marcas de puente."""
    S = X.S
    if not hasattr(S, "_puentes"):
        from maqueta_tipos import _mundo as MU
        calles = MU.capa(X, "calles", que)["calles"]
        S._puentes = puentes_de(calles, getattr(S, "suelo_base", S.suelo)) if any(q.get("puente") for q in calles) else []
    return S._puentes
