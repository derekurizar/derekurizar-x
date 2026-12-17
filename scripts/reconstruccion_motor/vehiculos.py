"""Vehículos de /reconstruccion, hechos en el motor (Poly Haven no tiene carros): camioneta, pickup y sedán.

Cada uno mira a +Y en su origen (el centro entre los ejes, sobre el piso): carrocería con bordes biselados, vidrios
oscuros que reflejan, llantas con rin, faros encendidos (luz que alumbra el asfalto) y calaveras rojas. Sin marca ni
logo: un vehículo de la reconstrucción no se parece a uno real más allá del tipo y el color que da la fuente.

  crear(id, tipo, color) → dict {raiz, ruedas, asientos: {conductor, copiloto, atras_izq, atras_der}, costado}
  mover(v, ini, fin, p0, p1, perfil)    recorrido en el mundo, con las ruedas girando; perfil: constante | frena | arranca
  impactos(v, en, lado, n)              marcas en la carrocería de un costado desde el cuadro `en` (nunca en una persona)
"""
import bpy, math, random
from mathutils import Vector

from . import escenario as E

# perfil lateral de cada tipo: (y, z) en metros, adelante = +Y, de la defensa trasera abajo a la delantera abajo.
# baja = la línea de cintura (donde empiezan los vidrios); ejes y radio, de las llantas; vidrios: la silueta de los
# vidrios laterales (y, z) y los postes (y) que los parten; para = parabrisas y medallón (pares de puntos del perfil)
TIPOS = {
    "camioneta": dict(largo=4.85, ancho=1.95, baja=1.20, alto=1.82, ejes=2.88, radio=0.38, eje_y=0.0,
                      perfil=[(-2.42, 0.42), (-2.47, 0.62), (-2.46, 1.08), (-2.38, 1.22), (-2.24, 1.76), (-1.95, 1.82),
                              (0.50, 1.82), (0.72, 1.79), (1.42, 1.22), (2.22, 1.10), (2.43, 0.98), (2.47, 0.64), (2.42, 0.42)],
                      vidrios=[(-2.20, 1.27), (-2.09, 1.71), (0.50, 1.75), (1.30, 1.27)], postes=(-0.92, -0.06),
                      parabrisas=((0.72, 1.79), (1.42, 1.22)), medallon=((-2.38, 1.22), (-2.24, 1.76)),
                      puertas=(1.32, 0.0, -0.92)),
    "pickup": dict(largo=5.30, ancho=1.90, baja=1.13, alto=1.80, ejes=3.10, radio=0.38, eje_y=0.1,
                   perfil=[(-2.65, 0.45), (-2.68, 0.72), (-2.66, 1.13), (-0.58, 1.13), (-0.55, 1.74), (-0.42, 1.80),
                           (0.60, 1.80), (0.80, 1.76), (1.50, 1.20), (2.40, 1.08), (2.62, 0.95), (2.66, 0.66), (2.60, 0.45)],
                   vidrios=[(-0.50, 1.20), (-0.48, 1.70), (0.60, 1.73), (1.38, 1.20)], postes=(0.02,),
                   parabrisas=((0.80, 1.76), (1.50, 1.20)), medallon=((-0.58, 1.13), (-0.55, 1.74)), batea=(-2.62, -0.62),
                   puertas=(1.40, 0.02, -0.52)),
    "sedan": dict(largo=4.60, ancho=1.80, baja=0.98, alto=1.44, ejes=2.70, radio=0.32, eje_y=-0.05,
                  perfil=[(-2.28, 0.38), (-2.32, 0.60), (-2.30, 0.95), (-1.78, 1.00), (-1.12, 1.41), (0.32, 1.44),
                          (1.14, 0.99), (2.20, 0.86), (2.30, 0.62), (2.26, 0.38)],
                  vidrios=[(-1.62, 1.03), (-1.10, 1.37), (0.30, 1.40), (1.02, 1.03)], postes=(-0.40,),
                  parabrisas=((0.32, 1.44), (1.14, 0.99)), medallon=((-1.78, 1.00), (-1.12, 1.41)),
                  puertas=(1.05, -0.38, -1.30)),
}
TECHO_ESTRECHO = 0.87   # los costados se recogen hacia el techo (de la cintura al techo)
# asientos (x relativo al ancho, y en m) en el marco del vehículo
ASIENTOS = {"conductor": (-0.40, 0.35), "copiloto": (0.40, 0.35), "atras_izq": (-0.40, -0.55), "atras_der": (0.40, -0.55)}
CADERA = 0.45   # cuánto baja la cadera del maniquí sentado respecto de su origen (silla de 45 cm)
_M = {}


def _m(clave, fn):
    if clave not in _M:
        _M[clave] = fn()
    return _M[clave]


def pintura(color):
    clave = "pintura_%.2f_%.2f_%.2f" % tuple(color)
    def hacer():
        m = E.mat_liso(clave, tuple(color), 0.22, metal=0.55)
        bs = m.node_tree.nodes["Principled BSDF"]
        if "Coat Weight" in bs.inputs:     # barniz: el reflejo del farol corre por la lámina
            bs.inputs["Coat Weight"].default_value = 0.8
            bs.inputs["Coat Roughness"].default_value = 0.05
        return m
    return _m(clave, hacer)


def _bisel(o, ancho=0.06, seg=3):
    b = o.modifiers.new("bisel", "BEVEL")
    b.width, b.segments, b.limit_method = ancho, seg, "ANGLE"
    o.modifiers.new("suave", "WEIGHTED_NORMAL")
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def _ancho(d, z):
    """La mitad del ancho del costado a la altura z: recto hasta la cintura y recogido hacia el techo."""
    a = d["ancho"] / 2
    if z <= d["baja"]:
        return a
    u = min(1.0, (z - d["baja"]) / max(0.01, d["alto"] - d["baja"]))
    return a * (1 - (1 - TECHO_ESTRECHO) * u)


def _malla(nombre, verts, caras, mat):
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(verts, [], caras)
    me.update()
    o = bpy.data.objects.new(nombre, me)
    E.esc().collection.objects.link(o)
    o.data.materials.append(mat)
    return o


def _carroceria(nombre, d, mat, cortes):
    """El cascarón: el perfil lateral extruido de lado a lado (recogido hacia el techo), con los pasos de rueda
    recortados (Boolean) y los bordes redondeados (Bevel)."""
    P = d["perfil"]
    n = len(P)
    verts = [(-_ancho(d, z), y, z) for y, z in P] + [(_ancho(d, z), y, z) for y, z in P]
    caras = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))]
    for i in range(n):
        k = (i + 1) % n
        caras.append((i, k, n + k, n + i))
    o = _malla(nombre, verts, caras, mat)
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)   # todas hacia afuera: el Boolean y el bisel lo piden
    bm.to_mesh(o.data)
    bm.free()
    for c in cortes:
        b = o.modifiers.new("paso_" + c.name, "BOOLEAN")
        b.object, b.operation, b.solver = c, "DIFFERENCE", "EXACT"
    bv = o.modifiers.new("bisel", "BEVEL")
    bv.width, bv.segments, bv.limit_method, bv.angle_limit = 0.07, 4, "ANGLE", math.radians(25)
    bv.harden_normals = True
    o.modifiers.new("normales", "WEIGHTED_NORMAL")
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def _recorte(poli, y0, y1):
    """El polígono convexo (y, z) recortado a y0 ≤ y ≤ y1 (Sutherland–Hodgman)."""
    def corta(pts, dentro, cruce):
        out = []
        for i in range(len(pts)):
            a, b = pts[i - 1], pts[i]
            if dentro(b):
                if not dentro(a):
                    out.append(cruce(a, b))
                out.append(b)
            elif dentro(a):
                out.append(cruce(a, b))
        return out

    def en_y(y):
        return lambda a, b: (y, a[1] + (b[1] - a[1]) * (y - a[0]) / ((b[0] - a[0]) or 1e-9))
    pts = corta(list(poli), lambda p: p[0] >= y0, en_y(y0))
    return corta(pts, lambda p: p[0] <= y1, en_y(y1)) if pts else []


def _vidrio_lateral(nombre, d, poli, lado, mat):
    s = -1 if lado == "izq" else 1
    pts = [(s * (_ancho(d, z) + 0.012), y, z) for y, z in poli]
    if s < 0:
        pts = pts[::-1]
    return _malla(nombre, pts, [tuple(range(len(pts)))], mat)


def _plano(nombre, d, a, b, mat, sobre=0.012):
    """El parabrisas o el medallón: el tramo a→b del perfil, de lado a lado, un poco por fuera."""
    (ya, za), (yb, zb) = a, b
    ny, nz = -(zb - za), (yb - ya)
    L = math.hypot(ny, nz) or 1
    ny, nz = ny / L * sobre, nz / L * sobre
    if ny * (ya + yb) < 0:   # que salga hacia afuera del vehículo
        ny, nz = -ny, -nz
    m = 0.06
    v = [(-_ancho(d, za) + m, ya + ny, za + nz), (_ancho(d, za) - m, ya + ny, za + nz),
         (_ancho(d, zb) - m, yb + ny, zb + nz), (-_ancho(d, zb) + m, yb + ny, zb + nz)]
    return _malla(nombre, v, [(0, 1, 2, 3)], mat)


def _cilindro(nombre, loc, radio, prof, mat, verts=48, suave=True):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radio, depth=prof, location=loc, rotation=(0, math.pi / 2, 0))
    o = bpy.context.object
    o.name = nombre
    o.data.materials.append(mat)
    if suave:
        for p in o.data.polygons:
            p.use_smooth = True
    return o


def _rueda(vid, k, d, sx, hule, rin, oscuro):
    """Llanta con flancos redondeados y rin de cinco rayos, bajo un pivote que gira sobre X."""
    r = d["radio"]
    piv = bpy.data.objects.new("veh_%s_eje%d" % (vid, k), None)
    E.esc().collection.objects.link(piv)
    piv.rotation_mode = "XYZ"
    ll = _cilindro("veh_%s_llanta%d" % (vid, k), (0, 0, 0), r, 0.25, hule)
    bv = ll.modifiers.new("flanco", "BEVEL")
    bv.width, bv.segments, bv.limit_method = 0.05, 4, "ANGLE"
    ll.parent = piv
    cara = sx * 0.127
    disco = _cilindro("veh_%s_rin%d" % (vid, k), (cara - sx * 0.01, 0, 0), r * 0.64, 0.02, oscuro, verts=32)
    disco.parent = piv
    aro = _cilindro("veh_%s_aro_rin%d" % (vid, k), (cara, 0, 0), r * 0.66, 0.015, rin, verts=40)
    bv2 = aro.modifiers.new("borde", "BEVEL")
    bv2.width, bv2.segments = 0.006, 2
    aro.parent = piv
    for j in range(5):
        a = j * 2 * math.pi / 5
        rayo = E.caja("veh_%s_rayo%d_%d" % (vid, k, j), (cara + sx * 0.004, 0, 0), (0.02, 0.05, r * 1.22), rin)
        rayo.rotation_euler = (a, 0, 0)
        rayo.parent = piv
    maza = _cilindro("veh_%s_maza%d" % (vid, k), (cara + sx * 0.008, 0, 0), r * 0.16, 0.03, rin, verts=24)
    maza.parent = piv
    return piv


def crear(vid, tipo="camioneta", color=(0.8, 0.8, 0.78), luces=True):
    d = TIPOS[tipo]
    raiz = bpy.data.objects.new("veh_" + vid, None)
    E.esc().collection.objects.link(raiz)
    raiz.rotation_mode = "XYZ"
    piel = pintura(color)
    vidrio = _m("vidrio_auto", lambda: E.mat_liso("vidrio_auto", (0.006, 0.008, 0.011), 0.03, metal=0.3))
    hule = _m("hule", lambda: E.mat_liso("hule", (0.018, 0.018, 0.018), 0.8))
    plastico = _m("plastico_auto", lambda: E.mat_liso("plastico_auto", (0.025, 0.025, 0.027), 0.55))
    junta = _m("junta", lambda: E.mat_liso("junta", (0.004, 0.004, 0.004), 0.7))
    rin = _m("rin", lambda: E.mat_liso("rin", (0.62, 0.63, 0.65), 0.22, metal=1.0))
    oscuro = _m("rin_fondo", lambda: E.mat_liso("rin_fondo", (0.02, 0.02, 0.02), 0.5, metal=0.5))
    faro = _m("faro", lambda: E.mat_liso("faro", (1, 1, 1), 0.1, emision=(1.0, 0.93, 0.8), fuerza=30 if luces else 0))
    cola = _m("calavera", lambda: E.mat_liso("calavera", (0.3, 0.0, 0.0), 0.2, emision=(1.0, 0.03, 0.02), fuerza=10 if luces else 0))
    L, A, r, ey = d["largo"], d["ancho"], d["radio"], d["eje_y"]
    partes = []
    # los pasos de rueda: cilindros que recortan el cascarón (no se ven)
    cortes = []
    for k, sy in enumerate((1, -1)):
        c = _cilindro("veh_%s_corte%d" % (vid, k), (0, ey + sy * d["ejes"] / 2, r), r + 0.07, A + 0.4, plastico, verts=40)
        c.hide_render = c.hide_viewport = True
        cortes.append(c)
    cuerpo = _carroceria("veh_%s_carroceria" % vid, d, piel, cortes)
    partes += [cuerpo] + cortes
    # vidrios: laterales partidos por los postes, parabrisas y medallón
    ys = [d["vidrios"][0][0] - 0.01] + [p for y in d["postes"] for p in (y - 0.05, y + 0.05)] + [max(v[0] for v in d["vidrios"]) + 0.01]
    for lado in ("izq", "der"):
        for k in range(0, len(ys), 2):
            pz = _recorte(d["vidrios"], ys[k], ys[k + 1])
            if len(pz) >= 3:
                partes.append(_vidrio_lateral("veh_%s_vidrio_%s%d" % (vid, lado, k), d, pz, lado, vidrio))
    partes.append(_plano("veh_%s_parabrisas" % vid, d, *d["parabrisas"], vidrio))
    partes.append(_plano("veh_%s_medallon" % vid, d, *d["medallon"], vidrio))
    if d.get("batea"):
        y0, y1 = d["batea"]
        partes.append(E.caja("veh_%s_batea" % vid, (0, (y0 + y1) / 2, d["baja"] + 0.005), (A * 0.88, y1 - y0, 0.01), plastico))
    # juntas de las puertas, manijas, espejos, defensas, parrilla y luces
    zp = (d["perfil"][0][1] + 0.08, d["baja"] - 0.02)
    for s in (-1, 1):
        x = s * (A / 2 + 0.003)
        for y in d["puertas"]:
            partes.append(E.caja("veh_%s_junta_%d_%g" % (vid, s, y), (x, y, (zp[0] + zp[1]) / 2), (0.006, 0.008, zp[1] - zp[0]), junta))
        for y0, y1 in zip(d["puertas"][1:], d["puertas"][:-1]):
            partes.append(E.caja("veh_%s_manija_%d_%g" % (vid, s, y1), (x + s * 0.008, y1 - 0.22, d["baja"] - 0.12), (0.02, 0.16, 0.03), plastico))
        yv = max(v[0] for v in d["vidrios"])
        partes.append(_bisel(E.caja("veh_%s_espejo%d" % (vid, s), (s * (A / 2 + 0.1), yv - 0.12, d["baja"] + 0.1), (0.16, 0.1, 0.12), piel), 0.03))
        yf, zf = d["perfil"][-2]
        partes.append(E.caja("veh_%s_faro%d" % (vid, s), (s * A * 0.34, yf - 0.01, zf + 0.2), (A * 0.2, 0.05, 0.09), faro))
        yt, zt = d["perfil"][1]
        partes.append(E.caja("veh_%s_cola%d" % (vid, s), (s * A * 0.42, yt + 0.01, zt + 0.3), (A * 0.1, 0.05, 0.22), cola))
    yf, zf = d["perfil"][-2]
    partes.append(E.caja("veh_%s_parrilla" % vid, (0, yf + 0.005, zf + 0.12), (A * 0.42, 0.04, 0.2), plastico))
    for s, (y, z) in ((1, d["perfil"][-1]), (-1, d["perfil"][0])):
        partes.append(_bisel(E.caja("veh_%s_defensa%d" % (vid, s), (0, y + s * 0.03, z + 0.12), (A * 0.98, 0.16, 0.2), plastico), 0.05))
    for o in partes:
        o.parent = raiz
    ruedas = []
    for k, (sx, sy) in enumerate(((-1, 1), (1, 1), (-1, -1), (1, -1))):
        piv = _rueda(vid, k, d, sx, hule, rin, oscuro)
        piv.parent = raiz
        piv.location = (sx * (A / 2 - 0.16), ey + sy * d["ejes"] / 2, r)
        ruedas.append(piv)
    if luces:   # la luz de los faros sobre el asfalto
        yf, zf = d["perfil"][-2]
        for s in (-1, 1):
            # un foco mira a su -Z: girado 84° sobre X apunta hacia +Y (adelante) y un poco al piso
            sp = E.luz("SPOT", (s * A * 0.34, yf + 0.1, zf + 0.2), 900, (1.0, 0.93, 0.8),
                       rot=(math.radians(84), 0, 0), tam=0.05, nombre="veh_%s_haz%d" % (vid, s))
            sp.data.spot_size, sp.data.spot_blend = math.radians(55), 0.6
            sp.parent = raiz
    asientos = {k: (x * A / 1.95, y, d["baja"] - 0.45) for k, (x, y) in ASIENTOS.items()}
    return {"raiz": raiz, "ruedas": ruedas, "asientos": asientos, "tipo": tipo, "d": d, "id": vid,
            "costado": {"izq": -A / 2 - 0.004, "der": A / 2 + 0.004}, "piel": piel}


def _perfil(nombre, u):
    if nombre == "frena":     # llega y se detiene: velocidad que cae a cero
        return 1 - (1 - u) ** 2
    if nombre == "arranca":   # parte de cero
        return u * u
    return u


def mover(v, ini, fin, p0, p1, perfil="constante", z=0.0, mira=None):
    """El vehículo de p0 a p1 (mundo, metros) entre los cuadros ini y fin; las ruedas giran lo que avanza.
    Antes de ini queda en p0 y después de fin en p1."""
    raiz = v["raiz"]
    dx, dy = p1[0] - p0[0], p1[1] - p0[1]
    dist = math.hypot(dx, dy)
    if dist > 1e-3:
        rz = math.atan2(dy, dx) - math.pi / 2
    elif mira is not None and math.hypot(mira[0] - p0[0], mira[1] - p0[1]) > 1e-3:   # quieto, mirando hacia adonde irá
        rz = math.atan2(mira[1] - p0[1], mira[0] - p0[0]) - math.pi / 2
    else:
        rz = raiz.rotation_euler.z
    raiz.rotation_euler = (0, 0, rz)
    raiz.keyframe_insert("rotation_euler", frame=ini)
    r = v["d"]["radio"]
    n = max(1, fin - ini)
    for i in range(0, n + 1, 2 if n > 4 else 1):
        u = _perfil(perfil, i / n)
        raiz.location = (p0[0] + dx * u, p0[1] + dy * u, z)
        raiz.keyframe_insert("location", frame=ini + i)
        for w in v["ruedas"]:
            w.rotation_euler = (-(dist * u) / r, 0, 0)
            w.keyframe_insert("rotation_euler", frame=ini + i)
    for o in [raiz] + v["ruedas"]:
        for fc in E.curvas(o):
            for k in fc.keyframe_points:
                c = int(round(k.co.x))
                if ini <= c <= fin:   # solo las claves de este tramo: las de otras tomas conservan lo suyo
                    # la última del tramo se sostiene: el desenfoque (que mira hacia adelante) no arrastra el corte
                    k.interpolation = "CONSTANT" if c == fin else "LINEAR"


def impactos(v, en, lado="izq", n=14, semilla=7):
    """Marcas en la lámina de un costado (puertas delanteras), visibles desde el cuadro `en`: lo que la fuente dice que
    quedó en el vehículo. Nunca en un vidrio frente a una persona ni sobre una persona."""
    rnd = random.Random(semilla)
    d = v["d"]
    hueco = _m("impacto", lambda: E.mat_liso("impacto", (0.008, 0.008, 0.008), 0.9))
    aro = _m("impacto_aro", lambda: E.mat_liso("impacto_aro", (0.6, 0.6, 0.62), 0.35, metal=1.0))
    x = v["costado"][lado]
    s = -1 if lado == "izq" else 1
    marcas = []
    for i in range(n):
        y = rnd.uniform(-0.2, d["ejes"] * 0.42)
        z = rnd.uniform(d["radio"] * 1.5, d["baja"] - 0.08)
        for nombre, rad, mat, dx in (("aro", 0.022, aro, 0.0), ("hueco", 0.011, hueco, s * 0.002)):
            bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=rad, depth=0.004, location=(x + dx, y, z),
                                                rotation=(0, math.pi / 2, 0))
            o = bpy.context.object
            o.name = "veh_%s_%s%d" % (v["id"], nombre, i)
            o.data.materials.append(mat)
            o.parent = v["raiz"]
            o["marca"] = True   # su visibilidad es suya: desde `en`
            marcas.append(o)
    for o in marcas:
        E.solo_en(o, [(en, 10 ** 6)])
    return marcas
