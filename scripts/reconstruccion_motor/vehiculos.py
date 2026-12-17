"""Vehículos de /reconstruccion, hechos en el motor (Poly Haven no tiene carros): camioneta, pickup, sedán y microbús.

Cada uno mira a +Y en su origen (el centro entre los ejes, sobre el piso): carrocería con bordes biselados, vidrios
oscuros que reflejan, llantas con rin, faros encendidos (luz que alumbra el asfalto) y calaveras rojas. Sin marca ni
logo: un vehículo de la reconstrucción no se parece a uno real más allá del tipo y el color que da la fuente.

  crear(id, tipo, color) → dict {raiz, ruedas, asientos: {conductor, copiloto, atras_izq, atras_der}, costado}
  mover(v, ini, fin, p0, p1, perfil)    recorrido en el mundo, con las ruedas girando; perfil: constante | frena | arranca
  impactos(v, en, lado, n)              marcas en la carrocería de un costado desde el cuadro `en` (nunca en una persona)
"""
import bpy, math, os, random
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
    # el bus de un hotel: microbús de caja alta, frente casi recto
    "microbus": dict(largo=6.60, ancho=2.15, baja=1.38, alto=2.62, ejes=3.90, radio=0.40, eje_y=0.15,
                     perfil=[(-3.28, 0.42), (-3.32, 0.66), (-3.31, 2.48), (-3.18, 2.60), (2.55, 2.62), (2.86, 2.48),
                             (3.18, 1.42), (3.28, 1.22), (3.32, 0.68), (3.26, 0.42)],
                     vidrios=[(-3.05, 1.46), (-3.05, 2.36), (2.55, 2.40), (2.92, 1.46)], postes=(-1.55, 0.05, 1.45),
                     parabrisas=((2.86, 2.48), (3.18, 1.42)), medallon=((-3.31, 1.50), (-3.31, 2.40)),
                     puertas=(2.85, 1.45, 0.05)),
}
TECHO_ESTRECHO = 0.87   # los costados se recogen hacia el techo (de la cintura al techo)
# asientos (x relativo al ancho, y en m) en el marco del vehículo
ASIENTOS = {"conductor": (-0.40, 0.35), "copiloto": (0.40, 0.35), "atras_izq": (-0.40, -0.55), "atras_der": (0.40, -0.55)}
VIDRIO_ALFA = 0.16   # el vidrio deja ver adentro (con la cabina alumbrada por el tablero)
BAJA_SENTADO = 0.1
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
        for attr, val in (("material_mode", "TRANSFER"), ("use_self", True), ("use_hole_tolerant", True)):
            try:   # el cortador de ventanas son prismas que se cruzan: EXACT con autointersección
                setattr(b, attr, val)
            except (AttributeError, TypeError):
                pass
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


def _prisma_x(poli, x0, x1):
    """Un prisma cerrado: el polígono (y, z) extruido de x0 a x1. → (verts, caras)."""
    n = len(poli)
    v = [(x0, y, z) for y, z in poli] + [(x1, y, z) for y, z in poli]
    c = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    return v, c


def _cortador_ventanas(nombre, d, paneles, mat):
    """Una sola malla con un prisma por vidrio lateral y uno por parabrisas y medallón: el Boolean los abre en el
    cascarón para que se vea adentro."""
    V, C = [], []

    def suma(v, c):
        base = len(V)
        V.extend(v)
        C.extend(tuple(base + i for i in f) for f in c)
    A = d["ancho"] / 2
    for poli in paneles:
        for s in (-1, 1):
            suma(*_prisma_x(poli, s * (A - 0.28), s * (A + 0.3)))
    m = 0.09   # los postes A y C: el vidrio de adelante y el de atrás no llegan al borde
    for (ya, za), (yb, zb) in (d["parabrisas"], d["medallon"]):
        ny, nz = -(zb - za), (yb - ya)
        L = math.hypot(ny, nz) or 1
        ny, nz = ny / L, nz / L
        if ny * (ya + yb) < 0:
            ny, nz = -ny, -nz
        dy, dz = (yb - ya), (zb - za)
        k = 0.06   # dejar un marco arriba y abajo
        pa = (ya + dy * k, za + dz * k)
        pb = (yb - dy * k, zb - dz * k)
        poli = [(pa[0] - ny * 0.35, pa[1] - nz * 0.35), (pb[0] - ny * 0.35, pb[1] - nz * 0.35),
                (pb[0] + ny * 0.3, pb[1] + nz * 0.3), (pa[0] + ny * 0.3, pa[1] + nz * 0.3)]
        suma(*_prisma_x(poli, -(_ancho(d, max(za, zb)) - m), _ancho(d, max(za, zb)) - m))
    # la cabina por dentro: un hueco de pared delgada, del piso al techo, entre el medallón y el parabrisas
    piso = min(z for _, z in d["perfil"]) + 0.06
    yr = d["medallon"][1][0] + 0.1 if d["medallon"][1][0] > d["medallon"][0][0] else d["medallon"][0][0] + 0.1
    yr = max(yr, d["vidrios"][0][0] + 0.02)
    (y_top, z_top), (y_base, z_base) = d["parabrisas"]
    techo = d["alto"] - 0.07
    interior = [(yr, piso), (y_base - 0.12, piso), (y_base - 0.12, z_base - 0.02), (y_top - 0.07, techo), (yr, techo)]
    w = _ancho(d, techo) - 0.07
    suma(*_prisma_x(interior, -w, w))
    o = _malla(nombre, V, C, mat)
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    o.hide_render = o.hide_viewport = True
    return o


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
    def hacer_vidrio():   # tintado pero transparente: de cerca se ve quién va adentro
        m = E.mat_liso("vidrio_auto", (0.12, 0.14, 0.16), 0.03, metal=0.0)
        bs = m.node_tree.nodes["Principled BSDF"]
        bs.inputs["Alpha"].default_value = float(os.environ.get("RC_VIDRIO_ALFA", VIDRIO_ALFA))
        if "Specular IOR Level" in bs.inputs:
            bs.inputs["Specular IOR Level"].default_value = 0.9
        for attr, val in (("surface_render_method", "BLENDED"), ("blend_method", "BLEND")):
            try:
                setattr(m, attr, val)
                break
            except (AttributeError, TypeError):
                pass
        return m
    vidrio = _m("vidrio_auto", hacer_vidrio)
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
    # vidrios: laterales partidos por los postes, parabrisas y medallón; sus huecos se abren en el cascarón
    ys = [d["vidrios"][0][0] - 0.01] + [p for y in d["postes"] for p in (y - 0.05, y + 0.05)] + [max(v[0] for v in d["vidrios"]) + 0.01]
    paneles = [pz for k in range(0, len(ys), 2) for pz in [_recorte(d["vidrios"], ys[k], ys[k + 1])] if len(pz) >= 3]
    tapiz = _m("tapiz", lambda: E.mat_liso("tapiz", (0.03, 0.028, 0.026), 0.9))
    ventanas = _cortador_ventanas("veh_%s_corte_ventanas" % vid, d, paneles, tapiz)
    cortes.append(ventanas)
    cuerpo = _carroceria("veh_%s_carroceria" % vid, d, piel, cortes)
    partes += [cuerpo] + cortes
    for lado in ("izq", "der"):
        for k, pz in enumerate(paneles):
            partes.append(_vidrio_lateral("veh_%s_vidrio_%s%d" % (vid, lado, k), d, pz, lado, vidrio))
    # el interior: piso, asientos y tablero oscuros, y la luz tenue del tablero que deja ver a quien va adentro
    piso_z = min(z for _, z in d["perfil"]) + 0.06
    yv = max(v[0] for v in d["vidrios"])
    partes.append(E.caja("veh_%s_piso" % vid, (0, ey, piso_z), (A * 0.9, L * 0.8, 0.03), tapiz))
    for k, (ax, ay) in ASIENTOS.items():
        x, y = ax * A / 1.95, ey + ay
        if y < d["vidrios"][0][0] + 0.2:
            continue
        partes.append(E.caja("veh_%s_asiento_%s" % (vid, k), (x, y - 0.05, piso_z + 0.33), (0.5, 0.5, 0.12), tapiz))
        partes.append(E.caja("veh_%s_respaldo_%s" % (vid, k), (x, y - 0.32, piso_z + 0.7), (0.5, 0.1, 0.65), tapiz))
    partes.append(E.caja("veh_%s_tablero" % vid, (0, yv - 0.15, d["baja"] - 0.05), (A * 0.9, 0.35, 0.2), tapiz))
    tab = E.luz("POINT", (0, yv - 0.45, d["baja"] + 0.12), 30, (1.0, 0.78, 0.55), tam=0.4, nombre="veh_%s_tablero_luz" % vid)
    partes.append(tab)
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
    # el origen del sentado queda en el piso de la cabina (la cadera, CADERA más arriba): nada asoma bajo la carrocería
    # el maniquí sentado ocupa de su origen +0.57 a +1.41 m: con el origen BAJA_SENTADO bajo el piso de la cabina,
    # la cabeza queda bajo el techo y hombros y cabeza se ven por los vidrios
    piso = min(z for _, z in d["perfil"]) + 0.06
    asientos = {k: (x * A / 1.95, ey + y, piso + CADERA - BAJA_SENTADO * d["alto"] / 1.82) for k, (x, y) in ASIENTOS.items()}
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
