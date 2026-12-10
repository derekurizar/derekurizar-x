"""Pieza «bulevar1890»: el Bulevar 30 de Junio de la década de 1890 sobre el trazo REAL de la Avenida Reforma (calles.json del
set de la ciudad: los tramos «Avenida Reforma» de OpenStreetMap, sus dos sentidos promediados en un solo eje), entre `desde`
y `hacia`, sin la ciudad moderna. Corte (de oeste a este, ancho total `ancho_*_m`, por defecto 40 m genéricos): acera de
peatones · jardín con árboles · calzada de carruajes · jardín central (estatuas y fuentes) · calzada · jardín · acera.

Publica sus CAMINOS: «<id>» y «<id>.eje» (el eje, de desde a hacia), «<id>.carruajes-1» (la calzada a la derecha del eje, en
su sentido), «<id>.carruajes-2» (la otra, en sentido contrario), «<id>.peatones-este» y «<id>.peatones-oeste» (las aceras,
de desde a hacia). Sus LUGARES: inicio (el eje junto a `desde`), jardin (el jardín central a la mitad), estatuas (entre las
dos estatuas de en medio), fuente-1..3 (las fuentes del jardín central, de desde a hacia), estanque-1..2 (los de los
jardines laterales), palacio (el centro del palacio, al extremo SUR del tramo) y plaza (la explanada frente al palacio: el
refugio del terremoto). `grupos_paseantes` y `escala_gente` pasan tal cual al módulo (grupos, escala_gente).

EL EXTREMO DEL PALACIO (2026-12-05; todo opcional, el defecto deja la pieza como estaba): `edificios_publicos` pone a los
lados del último tramo el cuartel, el hospital militar y el instituto agrícola (genéricos: lugares «cuartel», «hospital»,
«instituto»); `quintas_sur` suma hasta 4 quintas aisladas alrededor del extremo; `paseantes_explanada` y
`carruajes_explanada`, gente y carruajes que llegan a la explanada y se detienen; `estatua_ecuestre: false` quita el
monumento. Siempre publica «tramo-1…4» (el eje, de la fuente más cercana al palacio hasta la explanada: para encuadrar de
cerca sin paneos largos) y, con palacio, «palacio-ala-este», «palacio-ala-oeste» y «palacio-frente» (sus pabellones y su
cuerpo central: un terremoto que los nombra en `lugares` junto a «palacio» lo tumba entero).

Elementos para «resaltar» con `elemento`: palacio → 0 (con el monumento), jardin → 1 (los jardines), estatuas → 2 (todas,
encendidas EN ORDEN de desde a hacia a lo largo del resaltado), inicio → 3 (el primer tramo), cuartel, hospital o instituto
→ 4 (los edificios públicos); otro punto → la estatua más cercana (100 + j) o, si lejos, la parte más cercana.
Resuelta: {eje, anchos, largo_m, estatuas: [[x, y, dx, dy], …], fuentes, estanques, quintas, palacio, plaza, monumento,
carruajes, paseantes, semilla, lug, usa, publicos, explanada, coches_exp}."""
import math
import random

import maqueta_escena as ME
from maqueta_tipos import _mundo as MU
from maqueta_tipos.esquema import cadena

NOMBRE = "Avenida Reforma"
ANCHO = 40.0        # el ancho total genérico (m) si no se da `ancho_inicio_m`/`ancho_fin_m`
# el corte, en fracciones del medio ancho (22 partes): jardín central, calzada, jardín lateral, acera
F_CENTRAL, F_CALZ, F_JARDIN, F_ACERA = 4.5 / 22, 7.0 / 22, 7.0 / 22, 3.5 / 22
PAL_FONDO, PAL_ANCHO, PAL_GAP = 26.0, 50.0, 36.0


def _eje_set(X, que):
    calles = MU.capa(X, "calles", que).get("calles") or []
    segs = [s["puntos"] for s in calles if s.get("nombre") == NOMBRE and s.get("clase") in ("primaria", "secundaria", "troncal")]
    if not segs:
        raise X.m3.Falla("M3D2", "%s: el set %s no tiene la «%s» en calles.json (la pieza va sobre su trazo real)" % (que, X.S.id, NOMBRE))
    P = []
    for pts in segs:
        for a, b in zip(pts, pts[1:]):
            L = math.hypot(b[0] - a[0], b[1] - a[1])
            k = max(1, int(L // 5))
            for j in range(k):
                P.append((a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k))
        P.append(tuple(pts[-1]))
    mx, my = sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P)
    sxx = sum((p[0] - mx) ** 2 for p in P); syy = sum((p[1] - my) ** 2 for p in P); sxy = sum((p[0] - mx) * (p[1] - my) for p in P)
    ang = 0.5 * math.atan2(2 * sxy, sxx - syy)
    ax, ay = math.cos(ang), math.sin(ang)
    if ay < 0:
        ax, ay = -ax, -ay                      # de sur a norte
    B = 25.0
    bins = {}
    for x, y in P:
        k = int(math.floor(((x - mx) * ax + (y - my) * ay) / B))
        bins.setdefault(k, []).append((x, y))
    eje = [(sum(q[0] for q in v) / len(v), sum(q[1] for q in v) / len(v)) for k, v in sorted(bins.items())]
    for _ in range(3):                         # suavizado (media de 5)
        eje = [eje[0]] + [tuple(sum(eje[j][c] for j in range(max(0, i - 2), min(len(eje), i + 3))) / (min(len(eje), i + 3) - max(0, i - 2)) for c in (0, 1))
                          for i in range(1, len(eje) - 1)] + [eje[-1]]
    return eje


def _proyectar(cad, x, y):
    """(s, distancia) del punto más cercano de la cadena [[x, y, s, 0], …]."""
    mejor = (0.0, 1e18)
    for a, b in zip(cad, cad[1:]):
        dx, dy = b[0] - a[0], b[1] - a[1]
        L2 = dx * dx + dy * dy or 1e-9
        u = max(0.0, min(1.0, ((x - a[0]) * dx + (y - a[1]) * dy) / L2))
        px, py = a[0] + dx * u, a[1] + dy * u
        d = math.hypot(x - px, y - py)
        if d < mejor[1]:
            mejor = (a[2] + (b[2] - a[2]) * u, d)
    return mejor


def _en(cad, s):
    """(x, y, dx, dy) en la posición s de la cadena."""
    s = max(0.0, min(cad[-1][2], s))
    for a, b in zip(cad, cad[1:]):
        if b[2] >= s:
            L = (b[2] - a[2]) or 1e-9
            u = (s - a[2]) / L
            return a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, (b[0] - a[0]) / L, (b[1] - a[1]) / L
    a, b = cad[-2], cad[-1]
    L = (b[2] - a[2]) or 1e-9
    return b[0], b[1], (b[0] - a[0]) / L, (b[1] - a[1]) / L


def _corrida(eje, offs):
    """La polilínea corrida offs[i] metros a su izquierda en cada vértice (negativo: a la derecha)."""
    out = []
    for i, (x, y) in enumerate(eje):
        a, b = eje[max(0, i - 1)], eje[min(len(eje) - 1, i + 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dy) or 1.0
        out.append([x - dy / L * offs[i], y + dx / L * offs[i]])
    return out


def resolver(p, X, que):
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    if X.S.escala != "ciudad":
        raise X.m3.Falla("M3D2", "%s: bulevar1890 va sobre el trazo real de la %s: solo en un mundo de escala ciudad (set capital)" % (que, NOMBRE))
    base = cadena([list(q) for q in _eje_set(X, que)])
    la, lb = X.lugar(p["desde"], que + " → desde"), X.lugar(p["hacia"], que + " → hacia")
    sa, da = _proyectar(base, la["x"], la["y"])
    sb, db = _proyectar(base, lb["x"], lb["y"])
    for nom, d in (("desde", da), ("hacia", db)):
        if d * um > 150:
            X.avisos.append("%s: `%s` queda a %d m de la %s: el tramo empieza en su punto más cercano" % (que, nom, d * um, NOMBRE))
    if abs(sb - sa) * um < 150:
        raise X.m3.Falla("M3D2", "%s: entre `desde` y `hacia` hay %d m de la %s: el bulevar necesita ≥ 150 m" % (que, abs(sb - sa) * um, NOMBRE))
    paso = 8.0 / um
    n = max(2, int(abs(sb - sa) / paso))
    eje = [list(_en(base, sa + (sb - sa) * i / n)[:2]) for i in range(n + 1)]
    cad = cadena(eje)
    L = cad[-1][2]
    w0 = p.get("ancho_inicio_m") or p.get("ancho_fin_m") or ANCHO
    w1 = p.get("ancho_fin_m") or p.get("ancho_inicio_m") or ANCHO
    anchos = [round((w0 + (w1 - w0) * q[2] / (L or 1)) / um, 2) for q in cad]
    H = [w / 2 for w in anchos]
    off = lambda f: [h * f for h in H]
    c_cal = F_CENTRAL + F_CALZ / 2
    c_ace = F_CENTRAL + F_CALZ + F_JARDIN + F_ACERA / 2
    pid = p["id"]
    car1 = _corrida(eje, off(-c_cal))
    car2 = _corrida(eje, off(c_cal))[::-1]
    izq, der = _corrida(eje, off(c_ace)), _corrida(eje, off(-c_ace))
    # la acera de la izquierda del eje, ¿es la del este? (la normal izquierda del tramo medio)
    xm, ym, dxm, dym = _en(cad, L / 2)
    izq_este = -dym > 0
    caminos = {pid: cadena(eje), pid + ".eje": cadena(eje), pid + ".carruajes-1": cadena(car1), pid + ".carruajes-2": cadena(car2),
               pid + ".peatones-este": cadena(izq if izq_este else der), pid + ".peatones-oeste": cadena(der if izq_este else izq)}
    rnd = random.Random(int(p.get("semilla", 1)) * 7919 + 13)

    def punto(s, v):
        x, y, dx, dy = _en(cad, s)
        return x - dy * v, y + dx * v, dx, dy

    def hm(s):
        return H[min(len(H) - 1, int(round(s / (L or 1) * (len(H) - 1))))]

    # las fuentes del jardín central (genéricas) y los estanques de los jardines laterales (sin forma precisa)
    fuentes = []
    for f in (0.2, 0.5, 0.8):
        x, y, dx, dy = punto(f * L, 0.0)
        fuentes.append([round(x, 2), round(y, 2), round(dx, 4), round(dy, 4)])
    estanques = []
    for f, lado in ((0.36, 1), (0.64, -1)):
        s = f * L
        v = lado * hm(s) * (F_CENTRAL + F_CALZ + F_JARDIN / 2)
        x, y, dx, dy = punto(s, v)
        estanques.append([round(x, 2), round(y, 2), round(dx, 4), round(dy, 4)])
    # las estatuas: en los bordes del jardín central, alternando lados, de desde a hacia; nunca encima de una fuente
    N = int(p.get("estatuas", 30))
    estatuas = []
    if N:
        m0, m1 = 24.0 / um, L - 24.0 / um
        for j in range(N):
            s = m0 + (m1 - m0) * (j + 0.5) / N
            for f in (0.2, 0.5, 0.8):
                if abs(s - f * L) < 7.5 / um:
                    s = f * L + (7.5 / um if s >= f * L else -7.5 / um)
            lado = 1 if j % 2 == 0 else -1
            v = lado * (hm(s) * F_CENTRAL - 1.4 / um)
            x, y, dx, dy = punto(s, v)
            estatuas.append([round(x, 2), round(y, 2), round(-dy * lado, 4), round(dx * lado, 4)])
    # el palacio al extremo SUR del tramo, mirando a lo largo del paseo; el monumento ecuestre y la explanada al frente
    sur_fin = cad[-1][1] < cad[0][1]
    palacio = plaza = monumento = None
    if p.get("palacio", True):
        if sur_fin:
            ex, ey, dx, dy = _en(cad, L)
        else:
            ex, ey, dx, dy = _en(cad, 0.0)
            dx, dy = -dx, -dy
        pc = (ex + dx * (PAL_GAP + PAL_FONDO / 2) / um, ey + dy * (PAL_GAP + PAL_FONDO / 2) / um)
        palacio = [round(pc[0], 2), round(pc[1], 2), round(-dx, 4), round(-dy, 4)]
        plaza = [round(ex + dx * 13 / um, 2), round(ey + dy * 13 / um, 2)]
        if p.get("estatua_ecuestre", True) is not False:
            monumento = [round(ex + dx * 24 / um, 2), round(ey + dy * 24 / um, 2), round(-dx, 4), round(-dy, 4)]
    # ---- EL EXTREMO DEL PALACIO (2026-12-05): el marco del extremo y lo que se pone alrededor (todo opcional)
    sgn = 1 if sur_fin else -1
    sE = L if sur_fin else 0.0
    he = (anchos[-1] if sur_fin else anchos[0]) * um / 2          # el medio ancho del paseo en el extremo (m)

    def pfin(sp, w):
        """(x, y, fx, fy): a `sp` m del extremo hacia adentro del paseo (negativo: más allá, hacia el palacio) y `w` m a la
        izquierda de f, la dirección que va del paseo al palacio."""
        s_ = sE - sgn * sp / um
        x, y, dx_, dy_ = _en(cad, s_)
        if s_ < 0:
            x, y = x + dx_ * s_, y + dy_ * s_
        elif s_ > L:
            x, y = x + dx_ * (s_ - L), y + dy_ * (s_ - L)
        fx, fy = sgn * dx_, sgn * dy_
        return x - fy * w / um, y + fx * w / um, fx, fy

    def mira_eje(lado, fx, fy):
        """hacia dónde mira algo que está a un lado del eje (lado +1: a la izquierda de f): hacia el eje."""
        return (fy, -fx) if lado > 0 else (-fy, fx)

    # los edificios públicos (genéricos): [x, y, mira_x, mira_y, clase (0 cuartel · 1 hospital · 2 instituto), medio largo, medio fondo]
    publicos = []
    if p.get("edificios_publicos", False):
        for clase, sp, lado, hs, ht in ((0, 75.0, 1, 48.0, 32.0), (1, 125.0, -1, 60.0, 42.0), (2, 222.0, 1, 50.0, 36.0)):
            x, y, fx, fy = pfin(sp, lado * (he + 14.0 + ht))
            mx, my = mira_eje(lado, fx, fy)
            publicos.append([round(x, 2), round(y, 2), round(mx, 4), round(my, 4), clase, hs, ht])

    def en_publico(qx, qy, margen):
        for b in publicos:
            ddx, ddy = (qx - b[0]) * um, (qy - b[1]) * um
            if abs(ddx * b[3] - ddy * b[2]) < b[5] + margen and abs(ddx * b[2] + ddy * b[3]) < b[6] + margen:
                return True
        return False

    # las quintas aisladas del extremo (genéricas, como las demás): lejos de los edificios y del palacio
    qsur = []
    for j, (sp, w) in enumerate(((8.0, -(he + 78)), (-125.0, he + 62), (258.0, -(he + 82)), (-120.0, -(he + 70)))[:int(p.get("quintas_sur", 0))]):
        x, y, fx, fy = pfin(sp, w)
        mx, my = mira_eje(1 if w > 0 else -1, fx, fy)
        qsur.append([round(x, 2), round(y, 2), round(mx, 4), round(my, 4), (j + 1) % 3])
    # las quintas: dispersas en el campo a los dos lados, mirando al paseo, separadas entre sí y lejos del palacio
    quintas = []
    NQ = int(p.get("quintas", 6))
    intentos = 0
    while len(quintas) < NQ and intentos < 400:
        intentos += 1
        s = rnd.uniform(0.06, 0.94) * L
        lado = 1 if rnd.random() < 0.5 else -1
        v = lado * (hm(s) + rnd.uniform(38, 120) / um)
        x, y, dx, dy = punto(s, v)
        if any(math.hypot(x - q[0], y - q[1]) < 85 / um for q in quintas):
            continue
        if palacio and math.hypot(x - palacio[0], y - palacio[1]) < 95 / um:
            continue
        if publicos and en_publico(x, y, 34.0):
            continue
        if any(math.hypot(x - q[0], y - q[1]) < 85 / um for q in qsur):
            continue
        quintas.append([round(x, 2), round(y, 2), round(dy * lado, 4), round(-dx * lado, 4), rnd.randint(0, 2)])
    quintas += qsur
    # ---- LA EXPLANADA CON VIDA (con palacio): grupos de paseantes que conversan, dan la vuelta a la estatua o llegan por la
    # acera y se detienen; carruajes que llegan por su calzada, se detienen frente a la estatua y se van
    NPE = int(p.get("paseantes_explanada", 0)) if palacio else 0
    NCE = int(p.get("carruajes_explanada", 0)) if palacio else 0
    rx = random.Random(int(p.get("semilla", 1)) * 104729 + 71)
    ace = he * (F_CENTRAL + F_CALZ + F_JARDIN + F_ACERA / 2)       # el centro de la acera (m)
    explanada = []
    if NPE:
        corros = [(-3.0, 16.0), (-3.0, -16.0), (-19.0, 12.5), (-19.0, -12.5), (-28.5, 19.0), (-28.5, -19.0)]
        paradas = [(-8.0, 22.0), (-8.0, -22.0), (-14.0, 27.0), (-14.0, -27.0), (-22.0, 25.5), (-22.0, -25.5)]
        modos = ["corro", "llega", "vuelta", "corro", "llega", "corro", "llega", "vuelta", "corro", "llega", "corro", "llega"]
        mon = pfin(-24.0, 0.0)
        resto, k, kc, kl, kv = NPE, 0, 0, 0, 0
        while resto > 0 and k < len(modos):
            n = min(resto, 2 + rx.randint(0, 1))
            modo = modos[k]
            if modo == "corro":
                x, y, _, _ = pfin(*corros[kc]); kc += 1
                explanada.append({"modo": "corro", "n": n, "c": [round(x, 2), round(y, 2)], "lev": 0.38})
            elif modo == "vuelta":
                _, _, fx, fy = mon
                explanada.append({"modo": "vuelta", "n": n, "c": [round(mon[0], 2), round(mon[1], 2)], "u": [round(fx, 4), round(fy, 4)],
                                  "l": [round(-fy, 4), round(fx, 4)], "ra": round(6.5 / um, 3), "rb": round(9.5 / um, 3),
                                  "f0": round(kv * 0.5 + 0.1 * rx.random(), 3), "v": round(0.75 + 0.2 * rx.random(), 3), "lev": 0.38})
                kv += 1
            else:
                sp_, w_ = paradas[kl]; kl += 1
                lado = 1 if w_ > 0 else -1
                sp0 = 70.0 + 70.0 * rx.random()
                ru = [list(pfin(sp0, lado * ace)[:2]) + [0.0], list(pfin(6.0, lado * ace)[:2]) + [0.0], list(pfin(3.5, lado * ace)[:2]) + [0.38],
                      list(pfin(sp_, w_)[:2]) + [0.38]]
                explanada.append({"modo": "llega", "n": n, "lado": lado, "ru": [[round(q[0], 2), round(q[1], 2), q[2]] for q in ru],
                                  "mira": [round(mon[0], 2), round(mon[1], 2)], "v": round(1.0 + 0.2 * rx.random(), 3),
                                  "W": round(18 + 14 * rx.random(), 1), "f0": round(rx.random(), 3), "sp0": round(sp0, 1)})
            resto -= n
            k += 1
    coches_exp = None
    if NCE:
        cc = he * (F_CENTRAL + F_CALZ / 2) + 0.9                     # el carril (m), como los de bulevar1890.js
        lev = lambda sp: 0.22 if sp > 6 else 0.7 if sp < 3 else 0.22 + 0.48 * (6 - sp) / 3
        ru = []
        for k in range(31):                                          # llega por su calzada (a la derecha de f)
            sp = 150.0 + (-6.0 - 150.0) * k / 30
            ru.append(list(pfin(sp, -cc)[:2]) + [lev(sp)])
        for k in range(1, 16):                                       # da la media vuelta frente a la estatua
            a = -math.pi / 2 + math.pi * k / 16
            sp = -6.0 - cc * math.cos(a)
            ru.append(list(pfin(sp, cc * math.sin(a))[:2]) + [0.7])
        for k in range(31):                                          # y se va por la otra calzada
            sp = -6.0 + (150.0 + 6.0) * k / 30
            ru.append(list(pfin(sp, cc)[:2]) + [lev(sp)])
        coches_exp = {"n": NCE, "ru": [[round(q[0], 2), round(q[1], 2), round(q[2], 3)] for q in ru], "parada": 31 + 7}
    # los lugares que publica
    lug = {}
    x, y, _, _ = punto(min(L, 14 / um), 0.0)
    lug["inicio"] = ("Inicio del paseo", x, y, 0.6)
    x, y, _, _ = punto(0.5 * L + 18 / um, 0.0)
    lug["jardin"] = ("Jardín central", x, y, 0.6)
    if estatuas:
        a, b = estatuas[max(0, len(estatuas) // 2 - 1)], estatuas[len(estatuas) // 2]
        lug["estatuas"] = ("Estatuas", (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.5)
    for j, q in enumerate(fuentes):            # las fuentes del jardín central y los estanques: donde apunta la cámara con «jardines»
        lug["fuente-%d" % (j + 1)] = ("Fuente", q[0], q[1], 0.4)
    for j, q in enumerate(estanques):
        lug["estanque-%d" % (j + 1)] = ("Estanque", q[0], q[1], 0.35)
    if palacio:
        lug["palacio"] = ("Palacio", palacio[0], palacio[1], 0.9)
        lug["plaza"] = ("Explanada", plaza[0], plaza[1], 0.4)
        alas = sorted((pfin(-(PAL_GAP + PAL_FONDO / 2), sg * 19.0)[:2] for sg in (1, -1)), key=lambda q: q[0])
        lug["palacio-ala-oeste"] = ("Palacio", alas[0][0], alas[0][1], 0.5)
        lug["palacio-ala-este"] = ("Palacio", alas[1][0], alas[1][1], 0.5)
        x, y, _, _ = pfin(-(PAL_GAP + 1.5), 0.0)                    # el cuerpo central con su frontón, al frente
        lug["palacio-frente"] = ("Palacio", x, y, 0.5)
    # los puntos del eje entre la fuente más cercana al palacio y la explanada (para encuadrar de cerca sin paneos largos)
    sp_f, sp_e = 0.2 * L * um, (-13.0 if palacio else 0.0)
    for k in range(1, 5):
        x, y, _, _ = pfin(sp_f + (sp_e - sp_f) * k / 5.0, 0.0)
        lug["tramo-%d" % k] = ("Paseo", x, y, 0.3)
    for b in publicos:
        lug[("cuartel", "hospital", "instituto")[b[4]]] = (("Cuartel", "Hospital militar", "Instituto agrícola")[b[4]], b[0], b[1], 0.5)
    r = {"eje": [[round(q[0], 2), round(q[1], 2)] for q in eje], "anchos": anchos, "largo_m": round(L * um, 1),
         "estatuas": estatuas, "fuentes": fuentes, "estanques": estanques, "quintas": quintas, "palacio": palacio, "plaza": plaza,
         "monumento": monumento, "carruajes": int(p.get("carruajes", 4)), "paseantes": int(p.get("paseantes", 12)),
         "semilla": int(p.get("semilla", 1)), "izq_este": izq_este,
         "grupos": int(p.get("grupos_paseantes", 0)), "escala_gente": float(p.get("escala_gente", 1.0)),
         "lug": {k: [round(v[1], 2), round(v[2], 2)] for k, v in lug.items()},
         "publicos": publicos, "explanada": explanada, "coches_exp": coches_exp}
    r["usa"] = ["arbol"] + (["persona"] if r["paseantes"] or r["grupos"] or explanada or publicos else [])
    # LAS PARTES CON VOLUMEN (`_cosas`, las mide maqueta_escena: M3D15–M3D16), con las medidas de bulevar1890.js
    co = []
    if palacio:
        co.append(ME.cosas_pieza("palacio", palacio[0], palacio[1], 2 * 13 + 2.4, 2 * 25 + 2.4, 16.5, palacio[2], palacio[3]))
    if monumento:
        co.append(ME.cosas_pieza("monumento ecuestre", monumento[0], monumento[1], 5, 5, 7, monumento[2], monumento[3]))
    for b in publicos:                                       # los edificios públicos, con su gente (genérica) donde la hay
        nom = ("cuartel", "hospital militar", "instituto agrícola")[b[4]]
        ex_ = {"gente": True, "animado": True} if b[4] else {}
        co.append(ME.cosas_pieza(nom, b[0], b[1], 2 * b[6], 2 * b[5], (11.5, 9.6, 9.0)[b[4]], b[2], b[3], **ex_))
    if explanada:
        x, y, fx, fy = pfin(-14.0, 0.0)
        co.append(ME.cosas_pieza("paseantes en la explanada", x, y, 34, 56, 1.8, fx, fy, gente=True, animado=True))
        for lado in (1, -1):                                 # los que llegan por cada acera (van y vienen por su último tramo)
            if any(g["modo"] == "llega" and g["lado"] == lado for g in explanada):
                x2, y2, fx2, fy2 = pfin(55.0, lado * ace)
                co.append(ME.cosas_pieza("paseantes", x2, y2, 110, 4, 1.8, fx2, fy2, gente=True, animado=True))
    if coches_exp:
        x, y, fx, fy = pfin(-2.0, 0.0)
        co.append(ME.cosas_pieza("carruajes en la explanada", x, y, 24, 22, 2.4, fx, fy, animado=True))
    for q in quintas:
        co.append(ME.cosas_pieza("quinta", q[0], q[1], 36, 44, 7.2 if q[4] == 2 else 4.0, q[2], q[3]))
    for q in estatuas:
        co.append(ME.cosas_pieza("estatua", q[0], q[1], 1.9, 1.9, 2.4, q[2], q[3]))
    for q in fuentes:                                        # el agua cae siempre: la fuente tiene vida
        co.append(ME.cosas_pieza("fuente", q[0], q[1], 7, 7, 3, q[2], q[3], animado=True))
    filas = []   # la fila de árboles de cada jardín lateral (la misma regla que bulevar1890.js), en arboledas de ≈ 56 m
    for sg in (1, -1):
        s = 6 / um
        while s < L - 4 / um:
            filas.append(punto(s, sg * hm(s) * (F_CENTRAL + F_CALZ + F_JARDIN * 0.5))[:2])
            s += 14 / um
    co += ME.agrupar(filas, 56 / um, lambda q: "arboleda", 7.0, 4.4, um)
    r["_cosas"] = co
    r["_caminos"] = caminos
    r["_lugares"] = {k: {"nombre": v[0], "x": round(v[1], 2), "y": round(v[2], 2), "peso": v[3]} for k, v in lug.items()}
    return r


def tramos(pz):
    return [[(x, y, False) for x, y in pz["eje"]]]


def centro(pz, G):
    e = pz["eje"]
    return e[len(e) // 2][0], e[len(e) // 2][1]


def huella_m(pz):
    e = pz["eje"]
    (x0, y0), (x1, y1) = e[0], e[-1]
    return math.hypot(x1 - x0, y1 - y0) / 2 + 170, max(pz["anchos"]) / 2 + 130, math.atan2(y1 - y0, x1 - x0)


def elemento(pz, x, y):
    lug = pz.get("lug") or {}
    codigos = {"palacio": 0, "plaza": 0, "palacio-ala-este": 0, "palacio-ala-oeste": 0, "palacio-frente": 0, "jardin": 1, "estatuas": 2, "inicio": 3,
               "cuartel": 4, "hospital": 4, "instituto": 4}
    codigos.update({k: 1 for k in lug if k.startswith(("fuente-", "estanque-"))})   # una fuente o un estanque: los jardines
    for k, (lx, ly) in lug.items():
        if math.hypot(x - lx, y - ly) < 0.6 and k in codigos:
            return codigos[k]
    est = pz.get("estatuas") or []
    if est:
        j, d = min(((j, math.hypot(x - q[0], y - q[1])) for j, q in enumerate(est)), key=lambda t: t[1])
        if d < 6:
            return 100 + j
    cand = [(codigos[k], math.hypot(x - lx, y - ly)) for k, (lx, ly) in lug.items() if k in codigos]
    return min(cand, key=lambda t: t[1])[0] if cand else 1
