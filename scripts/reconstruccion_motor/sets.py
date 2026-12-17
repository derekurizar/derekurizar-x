"""Sets de /reconstruccion: cada uno se dibuja en su origen (ox, 0) con muebles y texturas CC0 de Poly Haven.

La ficha de cada set (lugares, props con su posición, caja de la cámara) está en design/reconstruccion/sets.json: los
props se ponen donde dice la ficha, así la cámara que calcula reconstruccion.encuadre cae sobre ellos. La ficha y el
dibujo cambian juntos.

Cada constructor devuelve un dict {"props": {id: posición real (x, y, z)}, "eventos": {id: función}, "hora": función}
con las funciones (f0, f1, fps, ev) que animan lo que el guion pide en una toma.
"""
import bpy, math, os
from mathutils import Vector

from . import escenario as E

_MATS = {}


def _mat(clave, fn):
    if clave not in _MATS:
        _MATS[clave] = fn()
    return _MATS[clave]


def asfalto():
    return _mat("asfalto", lambda: E.mat_pbr("asfalto", "asphalt_02", 6))


def madera():
    return _mat("madera", lambda: E.mat_pbr("madera", "wood_floor", 3))


def yeso():
    return _mat("yeso", lambda: E.mat_pbr("yeso", "grey_plaster", 2, tinte=(0.85, 0.8, 0.72)))


def concreto():
    return _mat("concreto", lambda: E.mat_liso("concreto", (0.18, 0.17, 0.17), 0.9))


def _p(ficha, pid, ox):
    x, y, z = ficha["props"][pid]["pos"]
    return Vector((ox + x, y, z))


# ------------------------------------------------------------------ calle de colonia de noche
def calle_noche(ox, params, ficha):
    ventana = _mat("ventana", lambda: E.mat_liso("ventana", (0.05, 0.04, 0.02), 0.3, emision=(1.0, 0.62, 0.28), fuerza=6))
    apagada = _mat("ventana_off", lambda: E.mat_liso("ventana_off", (0.02, 0.025, 0.035), 0.1))
    E.caja("calle", (ox, 0, -0.05), (30, 60, 0.1), asfalto())
    E.caja("acera", (ox - 5.5, 0, 0.08), (3, 60, 0.16), concreto())
    for i, y in enumerate(range(-24, 25, 8)):
        E.caja(f"edificio{i}", (ox - 11, y, 6), (8, 7.6, 12), concreto())
        for piso in range(1, 4):
            for col in range(3):
                prendida = (piso * 3 + col + i) % 3 != 0
                E.caja(f"v{i}_{piso}_{col}", (ox - 6.95, y - 2.4 + col * 2.4, 1.2 + piso * 2.8), (0.1, 1.4, 1.6),
                       ventana if prendida else apagada)
    pz = ficha["props"]["persiana"]["pos"]
    E.modelo("rollershutter_door", (ox + pz[0], pz[1], 0.0), rot_z=math.pi / 2)
    E.modelo("rollershutter_door", (ox + pz[0], pz[1] - 8.0, 0.0), rot_z=math.pi / 2)
    for y in (-6, 6, 18):
        E.modelo("street_lamp_01", (ox - 4.4, y, 0.16))
        E.luz("POINT", (ox - 4.0, y, 4.6), 500, (1.0, 0.7, 0.4), tam=0.3, nombre=f"farol{y}")
    E.modelo("trashbag", (ox - 5.0, 4.0, 0.16), rot_z=0.4)
    E.modelo("trashbag", (ox - 4.6, 4.4, 0.16), rot_z=1.9)
    c = ficha["lugares"]["carro"]
    E.modelo("covered_car", (ox + c[0], c[1], 0.0))
    E.luz("SUN", (ox, 0, 20), 0.6, (0.55, 0.65, 1.0), rot=(math.radians(55), 0, math.radians(-40)), nombre="luna")
    luces = []
    if params.get("patrulla"):
        pp = _p(ficha, "patrulla", ox)
        for k, col in enumerate(((1, 0.05, 0.05), (0.1, 0.25, 1))):
            luces.append(E.luz("POINT", (pp.x - 0.4 + k * 0.8, pp.y, pp.z + 0.2), 0, col, tam=0.15, nombre=f"patrulla{k}"))

    def encender(f0, f1, fps, ev):
        ini = f0 + int(round(float(ev.get("en", 0)) * fps))
        for k, L in enumerate(luces):
            L.data.energy = 0
            L.data.keyframe_insert("energy", frame=max(1, ini - 1))
            for f in range(ini, f1 + 1, 6):
                L.data.energy = 900 if ((f - ini) // 6 + k) % 2 == 0 else 0
                L.data.keyframe_insert("energy", frame=f)
            for fc in E.curvas(L.data):
                for kp in fc.keyframe_points:
                    kp.interpolation = "CONSTANT"
    return {"props": {p: _p(ficha, p, ox) for p in ficha["props"]}, "eventos": {"patrulla": encender}}


# ------------------------------------------------------------------ reloj de pared
def pared_reloj(ox, params, ficha):
    r = _p(ficha, "reloj", ox)
    E.caja("muro_reloj", (r.x, 0, 2), (6, 0.2, 4), yeso())
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=0.32, depth=0.06, location=(r.x, r.y + 0.04, r.z),
                                        rotation=(math.pi / 2, 0, 0))
    bpy.context.object.data.materials.append(E.mat_liso("aro", (0.02, 0.02, 0.02), 0.25, metal=0.6))
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=0.29, depth=0.02, location=(r.x, r.y + 0.005, r.z),
                                        rotation=(math.pi / 2, 0, 0))
    bpy.context.object.data.materials.append(E.mat_liso("esfera", (0.92, 0.9, 0.85), 0.4))
    negro = _mat("negro", lambda: E.mat_liso("negro", (0.01, 0.01, 0.01), 0.4))
    for h in range(12):
        a = math.radians(h * 30)
        m = E.caja(f"marca{h}", (r.x + math.sin(a) * 0.25, r.y - 0.01, r.z + math.cos(a) * 0.25),
                   (0.012, 0.005, 0.05 if h % 3 == 0 else 0.03), negro)
        m.rotation_euler = (0, a, 0)
    manecillas = {}
    for nombre, largo, ancho in (("horaria", 0.15, 0.018), ("minutero", 0.23, 0.012), ("segundero", 0.25, 0.004)):
        p = bpy.data.objects.new(nombre, None)
        E.esc().collection.objects.link(p)
        p.location = (r.x, r.y - 0.015, r.z)
        E.caja(nombre + "_m", (0, 0, largo / 2 - 0.02), (ancho, 0.004, largo), negro).parent = p
        manecillas[nombre] = p
    E.luz("AREA", (r.x + 1.2, -1.5, 3.2), 80, (1.0, 0.78, 0.55), rot=(math.radians(60), 0, math.radians(35)), tam=1.0)

    def hora(f0, f1, fps, hhmm):
        h, m = (int(x) for x in str(hhmm).split(":")[:2])
        seg = (f1 - f0) / fps
        ang = {"horaria": ((h % 12) + m / 60) * 30, "minutero": m * 6, "segundero": 0.0}
        paso = {"horaria": seg / 120, "minutero": seg / 10, "segundero": seg * 6}
        for n, p in manecillas.items():
            for f, a in ((f0, ang[n]), (f1, ang[n] + paso[n])):
                p.rotation_euler = (0, math.radians(a), 0)
                p.keyframe_insert("rotation_euler", frame=f)
            for fc in E.curvas(p):
                for kp in fc.keyframe_points:
                    kp.interpolation = "LINEAR"
    if params.get("hora"):
        hora(1, 2, 30, params["hora"])
    return {"props": {"reloj": r}, "eventos": {}, "hora": hora}


# ------------------------------------------------------------------ sala de una casa
def sala(ox, params, ficha):
    noche = _mat("vidrio_noche", lambda: E.mat_liso("vidrio_noche", (0.01, 0.015, 0.03), 0.04, emision=(0.06, 0.1, 0.24), fuerza=1.2))
    E.caja("piso_sala", (ox, 0, -0.05), (14, 10, 0.1), madera())
    E.caja("fondo_sala", (ox, 4, 2), (14, 0.2, 4), yeso())
    E.caja("izq_sala", (ox - 7, 0, 2), (0.2, 10, 4), yeso())
    E.caja("techo_sala", (ox, 0, 3.05), (14, 10, 0.1), concreto())
    for i, x in enumerate((-3.5, 0.0, 3.5)):
        E.caja(f"ventanal{i}", (ox + x, 3.88, 1.6), (2.2, 0.05, 1.8), noche)
        E.luz("AREA", (ox + x, 3.5, 1.6), 30, (0.5, 0.6, 1.0), rot=(math.radians(-90), 0, 0), tam=2.0)
    pu = _p(ficha, "puerta", ox)
    E.caja("puerta", tuple(pu), (0.05, 1.0, 2.1), E.mat_liso("puerta", (0.25, 0.16, 0.1), 0.6))
    tel = ficha["props"]["telefono"]["pos"]
    E.modelo("sofa_02", (ox - 1.4, 3.0, 0), rot_z=math.pi)
    mesa = E.modelo("modern_coffee_table_01", (ox + tel[0], tel[1], 0))
    E.modelo("drawer_cabinet", (ox + 4.6, 3.6, 0), rot_z=math.pi)
    E.modelo("potted_plant_02", (ox + 5.2, 3.3, 0))
    E.modelo("plastic_monobloc_chair_01", (ox + 4.4, 0.6, 0), rot_z=2.4)
    E.modelo("modern_ceiling_lamp_01", (ox + 1.0, 0.8, 3.0))
    E.luz("POINT", (ox + 1.0, 0.8, 2.5), 250, (1.0, 0.78, 0.52), tam=0.4, nombre="foco_sala")
    E.luz("AREA", (ox - 2, -3, 2.9), 120, (1.0, 0.85, 0.7), tam=3.0)
    # el teléfono sobre la mesa: su altura sale del modelo
    bpy.context.view_layer.update()
    tope = max((o.matrix_world @ Vector(c)).z for o in mesa.children_recursive if o.type == "MESH" for c in o.bound_box)
    centro = Vector((ox + tel[0], tel[1], tope))
    t = E.caja("telefono", centro + Vector((0, 0, 0.0045)), (0.075, 0.155, 0.009),
               E.mat_liso("carcasa", (0.06, 0.06, 0.07), 0.25, metal=0.8), rot_z=math.radians(-12))
    pant = E.mat_liso("pantalla", (0, 0, 0), 0.1, emision=(0.02, 0.03, 0.06), fuerza=0.0)
    E.caja("pantalla", (0, 0, 0.0046), (0.069, 0.148, 0.001), pant).parent = t

    def marcar(f0, f1, fps, ev):
        en = f0 + int(round(float(ev.get("en", 0)) * fps))
        bs = pant.node_tree.nodes["Principled BSDF"]
        for f, fz in ((1, 0.0), (en, 0.0), (en + 3, 3.0), (f1 + 1, 0.0)):
            bs.inputs["Emission Strength"].default_value = fz
            bs.inputs["Emission Strength"].keyframe_insert("default_value", frame=f)
        for txt, tam, dy, f_on in ((str(ev.get("numero", "")), 0.03, 0.02, en + 3), ("llamando...", 0.008, -0.01, en + 11)):
            if not txt:
                continue
            bpy.ops.object.text_add(location=(0, dy, 0.0055))
            o = bpy.context.object
            o.data.body, o.data.size, o.data.align_x = txt, tam, "CENTER"
            o.parent = t
            o.data.materials.append(_mat("digito", lambda: E.mat_liso("dig", (1, 1, 1), emision=(1, 1, 1), fuerza=4)))
            E.solo_en(o, [(f_on, f1)])
    return {"props": {"telefono": centro, "puerta": pu}, "eventos": {"telefono": marcar}}


# ------------------------------------------------------------------ bulevar de noche (dos sentidos, camellón, bomberos)
_GRUPOS = {}


LOD = {"jacaranda_tree": 0.03}   # el jacarandá trae 3.9 millones de triángulos: a 3 % sigue leyéndose de noche


def _modelo_lod(nombre):
    """El modelo de Poly Haven reducido una vez (Decimate) y guardado en su carpeta como <nombre>_lod.blend: las
    corridas siguientes lo anexan ya reducido."""
    ratio = LOD.get(nombre)
    if not ratio:
        return E.modelo(nombre, (0, 0, -500))
    cache = os.path.join(E.PH, "modelos", nombre, "%s_lod%d.blend" % (nombre, int(ratio * 1000)))
    if os.path.exists(cache):
        with bpy.data.libraries.load(cache) as (src, dst):
            dst.objects = list(src.objects)
        raiz = None
        for o in dst.objects:
            E.esc().collection.objects.link(o)
            if o.parent is None:
                raiz = o
        raiz.location = (0, 0, -500)
        return raiz
    g = E.modelo(nombre, (0, 0, -500))
    for o in g.children_recursive:
        if o.type == "MESH" and len(o.data.polygons) > 2000:
            m = o.modifiers.new("lod", "DECIMATE")
            m.ratio = ratio
            dg = bpy.context.evaluated_depsgraph_get()
            nueva = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
            o.modifiers.remove(m)
            o.data = nueva
    bpy.data.libraries.write(cache, {g, *g.children_recursive}, fake_user=True)
    return g


def _instancia(nombre, loc, rot_z=0.0, escala=1.0):
    """Un modelo de Poly Haven importado UNA vez y repetido con su malla compartida (reducido si pesa: LOD)."""
    if nombre not in _GRUPOS:
        g = _modelo_lod(nombre)
        _GRUPOS[nombre] = g
    g = _GRUPOS[nombre]
    raiz = bpy.data.objects.new(nombre + "_inst", None)
    E.esc().collection.objects.link(raiz)

    def copiar(o, padre):
        c = o.copy()   # comparte la malla (copia ligera)
        E.esc().collection.objects.link(c)
        c.parent = padre
        for h in o.children:
            copiar(h, c)
    for h in g.children:
        copiar(h, raiz)
    raiz.location, raiz.rotation_euler, raiz.scale = loc, (0, 0, rot_z), (escala,) * 3
    return raiz


def bulevar_noche(ox, params, ficha):
    """Un bulevar de dos sentidos con tres carriles cada uno, camellón con jacarandás, postes altos de luz de sodio y
    una estación de bomberos a la derecha del sentido de la marcha (+Y). De madrugada: todavía de noche."""
    sodio = (1.0, 0.6, 0.28)
    linea = _mat("linea", lambda: E.mat_liso("linea", (0.75, 0.74, 0.7), 0.6))
    pasto = _mat("pasto", lambda: E.mat_liso("pasto", (0.035, 0.06, 0.025), 0.95))
    rojo = _mat("rojo_bomberos", lambda: E.mat_liso("rojo_bomberos", (0.42, 0.02, 0.02), 0.45))
    muro = _mat("muro_claro", lambda: E.mat_liso("muro_claro", (0.42, 0.4, 0.36), 0.85))
    poste_m = _mat("poste", lambda: E.mat_liso("poste", (0.25, 0.26, 0.27), 0.5, metal=0.7))
    lampara = _mat("lampara_sodio", lambda: E.mat_liso("lampara_sodio", (1, 0.7, 0.4), 0.3, emision=sodio, fuerza=40))
    ventana = _mat("ventana", lambda: E.mat_liso("ventana", (0.05, 0.04, 0.02), 0.3, emision=(1.0, 0.62, 0.28), fuerza=6))
    apagada = _mat("ventana_off", lambda: E.mat_liso("ventana_off", (0.02, 0.025, 0.035), 0.1))
    E.caja("bulevar", (ox, 0, -0.05), (26, 200, 0.1), asfalto())
    E.caja("camellon", (ox, 0, 0.1), (4, 200, 0.2), concreto())
    E.caja("camellon_pasto", (ox, 0, 0.205), (3.6, 200, 0.02), pasto)
    for s in (-1, 1):
        E.caja("acera%d" % s, (ox + s * 14.25, 0, 0.08), (3.5, 200, 0.16), concreto())
        E.caja("orilla%d" % s, (ox + s * 12.35, 0, 0.005), (0.12, 200, 0.01), linea)
        E.caja("borde%d" % s, (ox + s * 2.15, 0, 0.005), (0.12, 200, 0.01), linea)
        for xl in (5.5, 9.0):   # las líneas entre carriles, de trazos
            for y in range(-95, 96, 10):
                E.caja("trazo_%d_%g_%d" % (s, xl, y), (ox + s * xl, y, 0.005), (0.12, 3.0, 0.01), linea)
    # los postes de luz en el camellón, con dos brazos
    for y in range(-90, 91, 30):
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.12, depth=10, location=(ox, y, 5.1))
        bpy.context.object.data.materials.append(poste_m)
        for s in (-1, 1):
            E.caja("brazo_%d_%d" % (y, s), (ox + s * 1.6, y, 10.0), (3.2, 0.12, 0.12), poste_m)
            E.caja("lampara_%d_%d" % (y, s), (ox + s * 3.1, y, 9.9), (0.7, 0.3, 0.12), lampara)
            E.luz("POINT", (ox + s * 3.1, y, 9.6), 9000, sodio, tam=0.4, nombre="sodio_%d_%d" % (y, s))
    for y in range(-81, 82, 18):   # jacarandás entre los postes
        _instancia("jacaranda_tree", (ox, y, 0.2), rot_z=(y * 0.37) % 6.28, escala=0.55)
    # la estación de bomberos, a la derecha (x > 0), con tres portones rojos hacia el bulevar
    est = ficha["props"]["estacion"]["pos"]
    E.caja("estacion", (ox + 23, est[1], 3.6), (14, 20, 7.2), muro)
    for k, dy in enumerate((-6.0, 0.0, 6.0)):
        E.caja("porton%d" % k, (ox + 15.95, est[1] + dy, 2.3), (0.1, 4.6, 4.6), rojo)
        E.luz("AREA", (ox + 15.2, est[1] + dy, 5.2), 150, (1.0, 0.85, 0.6), rot=(0, math.radians(90), 0), tam=1.0,
              nombre="foco_porton%d" % k)
    E.caja("franja_estacion", (ox + 15.95, est[1], 5.6), (0.12, 20, 1.1), rojo)
    bpy.ops.object.text_add(location=(ox + 15.88, est[1], 5.25), rotation=(math.pi / 2, 0, -math.pi / 2))
    rot = bpy.context.object
    rot.data.body, rot.data.size, rot.data.align_x = "BOMBEROS", 0.8, "CENTER"
    rot.data.extrude = 0.02
    rot.data.materials.append(_mat("letrero", lambda: E.mat_liso("letrero", (1, 1, 1), 0.4, emision=(1, 0.97, 0.9), fuerza=3)))
    _instancia("fire_hydrant", (ox + 13.2, est[1] - 11.5, 0.16), rot_z=1.2)
    # cuadras de dos y tres pisos a los dos lados, con ventanas encendidas aquí y allá
    for s in (-1, 1):
        for i, y in enumerate(range(-90, 91, 14)):
            if s > 0 and est[1] - 12 < y < est[1] + 12:
                continue
            alto = 6.5 if (i + (s > 0)) % 3 else 9.5
            E.caja("cuadra_%d_%d" % (s, y), (ox + s * 22, y, alto / 2), (11.6, 12.6, alto), concreto() if i % 2 else muro)
            for piso in range(int(alto // 3.2)):
                for col in range(3):
                    prendida = (piso * 5 + col * 3 + i + (s > 0)) % 4 == 0
                    E.caja("vb_%d_%d_%d_%d" % (s, y, piso, col), (ox + s * 16.15, y - 4 + col * 4, 1.8 + piso * 3.2), (0.1, 1.6, 1.3),
                           ventana if prendida else apagada)
    E.luz("SUN", (ox, 0, 30), 0.35, (0.5, 0.6, 1.0), rot=(math.radians(60), 0, math.radians(30)), nombre="luna_bulevar")
    return {"props": {p: _p(ficha, p, ox) for p in ficha["props"]}, "eventos": {}}


def _vidrio_claro():
    """Vidrio de fachada: deja ver lo que hay detrás y refleja un poco."""
    def hacer():
        m = E.mat_liso("vidrio_claro", (0.08, 0.1, 0.11), 0.03)
        bs = m.node_tree.nodes["Principled BSDF"]
        bs.inputs["Alpha"].default_value = 0.14
        for attr, val in (("surface_render_method", "BLENDED"), ("blend_method", "BLEND")):
            try:
                setattr(m, attr, val)
                break
            except (AttributeError, TypeError):
                pass
        return m
    return _mat("vidrio_claro", hacer)


def _texto(nombre, cuerpo, loc, rot, tam, mat, extruir=0.02):
    bpy.ops.object.text_add(location=loc, rotation=rot)
    o = bpy.context.object
    o.name = nombre
    o.data.body, o.data.size, o.data.align_x = cuerpo, tam, "CENTER"
    o.data.extrude = extruir
    o.data.materials.append(mat)
    return o


def _ventanas_fachada(pref, x0, x1, y, z0, z1, paso_x, paso_z, cara, semilla=0):
    """Una cuadrícula de ventanas en una fachada que mira a `cara` (+1 = +y, -1 = -y), unas prendidas y otras no."""
    ventana = _mat("ventana", lambda: E.mat_liso("ventana", (0.05, 0.04, 0.02), 0.3, emision=(1.0, 0.62, 0.28), fuerza=6))
    apagada = _mat("ventana_off", lambda: E.mat_liso("ventana_off", (0.02, 0.025, 0.035), 0.1))
    i = 0
    z = z0
    while z <= z1:
        x = x0
        while x <= x1:
            prendida = (i * 7 + semilla) % 5 in (0, 3)
            E.caja("%s_%d" % (pref, i), (x, y + cara * 0.06, z), (paso_x * 0.62, 0.1, paso_z * 0.5), ventana if prendida else apagada)
            i += 1
            x += paso_x
        z += paso_z


# ------------------------------------------------------------------ la entrada de un hotel de la ciudad, de noche
def hotel_noche(ox, params, ficha):
    """La entrada de un hotel de la ciudad de noche: la torre con sus ventanas, el lobby iluminado detrás del vidrio,
    la marquesina con focos sobre la entrada de carros, jardineras, y enfrente la calle con su acera (donde alguien
    puede esperar). Sin nombre ni marca: el letrero dice solo HOTEL. La fachada mira a -Y."""
    calida = (1.0, 0.78, 0.5)
    sodio = (1.0, 0.6, 0.28)
    muro = _mat("muro_claro", lambda: E.mat_liso("muro_claro", (0.42, 0.4, 0.36), 0.85))
    marmol = _mat("marmol", lambda: E.mat_liso("marmol", (0.62, 0.58, 0.52), 0.18))
    metal = _mat("metal_oscuro", lambda: E.mat_liso("metal_oscuro", (0.05, 0.05, 0.055), 0.35, metal=0.8))
    blanco = _mat("losa_blanca", lambda: E.mat_liso("losa_blanca", (0.7, 0.68, 0.64), 0.6))
    linea = _mat("linea", lambda: E.mat_liso("linea", (0.75, 0.74, 0.7), 0.6))
    foco = _mat("foco", lambda: E.mat_liso("foco", (1, 0.9, 0.7), 0.3, emision=calida, fuerza=25))
    lampara = _mat("lampara_sodio", lambda: E.mat_liso("lampara_sodio", (1, 0.7, 0.4), 0.3, emision=sodio, fuerza=40))
    madera_osc = _mat("madera_oscura", lambda: E.mat_pbr("madera_oscura", "wood_floor", 2, tinte=(0.35, 0.22, 0.14)))
    # el piso: la calle de enfrente (y < -10), la acera y la entrada de carros hasta la fachada
    E.caja("calle_hotel", (ox, -17, -0.05), (64, 14, 0.1), asfalto())
    for x in range(-30, 31, 8):
        E.caja("trazo_hotel_%d" % x, (ox + x, -17, 0.005), (3.0, 0.12, 0.01), linea)
    E.caja("acera_hotel", (ox, -8.5, 0.08), (64, 3, 0.16), concreto())
    E.caja("acera_enfrente", (ox, -25.5, 0.08), (64, 3, 0.16), concreto())
    E.caja("entrada_carros", (ox, 2.5, -0.04), (34, 19, 0.1), asfalto())
    E.caja("banqueta_puerta", (ox, 10.9, 0.06), (20, 2.2, 0.12), marmol)
    # la torre sobre el podio: el podio (z < 5) es el lobby con su vidrio; la torre, de 5 a 34 m
    E.caja("torre", (ox, 22, 19.5), (30, 20, 29), muro)
    _ventanas_fachada("vh", ox - 13.5, ox + 13.5, 12.0, 7.0, 32.0, 2.7, 3.2, -1, semilla=1)
    for s in (-1, 1):
        E.caja("podio%d" % s, (ox + s * 12.5, 17, 2.5), (5, 10, 5), muro)
    # el lobby: piso de mármol, pared del fondo cálida, mostrador, sillones, plantas y luz de techo
    E.caja("piso_lobby", (ox, 16, 0.01), (20, 8, 0.02), marmol)
    E.caja("fondo_lobby", (ox, 20, 2.5), (20, 0.2, 5), yeso())
    E.caja("techo_lobby", (ox, 16, 4.95), (20, 8, 0.1), blanco)
    E.caja("mostrador", (ox + 5.5, 18.3, 0.55), (4.5, 0.8, 1.1), madera_osc)
    for k, x in enumerate((-6.0, 0.0, 6.0)):
        E.luz("AREA", (ox + x, 16, 4.8), 260, calida, tam=2.5, nombre="luz_lobby%d" % k)
        E.caja("panel_lobby%d" % k, (ox + x, 16, 4.89), (2.2, 2.2, 0.02), foco)
    for k, (x, r) in enumerate(((-6.5, 0.4), (-4.5, -0.3), (-2.5, 0.1))):
        _instancia("modern_arm_chair_01", (ox + x, 17.2, 0.02), rot_z=math.pi + r)
    for x in (-9.0, 9.0):
        _instancia("potted_plant_04", (ox + x, 19.2, 0.02))
    # la fachada de vidrio con sus parteluces; la puerta al centro
    E.caja("vidrio_lobby", (ox, 12, 2.45), (20, 0.04, 4.9), _vidrio_claro())
    x = -10.0
    while x <= 10.01:
        E.caja("parteluz_%g" % x, (ox + x, 12, 2.45), (0.09, 0.14, 4.9), metal)
        x += 2.5
    E.caja("dintel_lobby", (ox, 12, 4.95), (20.2, 0.3, 0.12), metal)
    # la marquesina sobre la entrada de carros, con sus columnas, focos y el letrero
    E.caja("marquesina", (ox, 7.5, 4.6), (16, 9, 0.4), blanco)
    for sx in (-7.2, 7.2):
        for sy in (3.6,):
            bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.22, depth=4.4, location=(ox + sx, sy, 2.2))
            bpy.context.object.data.materials.append(blanco)
    for k, (fx, fy) in enumerate((x_, y_) for x_ in (-5.0, 0.0, 5.0) for y_ in (5.0, 9.5)):
        E.caja("foco_marq%d" % k, (ox + fx, fy, 4.39), (0.5, 0.5, 0.02), foco)
        E.luz("SPOT", (ox + fx, fy, 4.3), 700, calida, tam=0.2, nombre="foco_marquesina%d" % k)
    _texto("letrero_hotel", "HOTEL", (ox, 2.98, 4.45), (math.pi / 2, 0, 0), 0.75,
           _mat("letrero", lambda: E.mat_liso("letrero", (1, 1, 1), 0.4, emision=(1, 0.97, 0.9), fuerza=3)))
    # jardineras a los lados de la entrada
    for x in (-12.5, -10.0, 10.0, 12.5):
        _instancia("planter_box_01", (ox + x, -5.6, 0.0), rot_z=0.0)
    # postes de la calle (en las dos aceras) y edificios de enfrente
    for k, x in enumerate((-20, 20)):   # ninguno en x = 0: la cámara de frente al hotel queda libre
        for s, y in ((1, -9.6), (-1, -24.6)):
            bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.1, depth=7.5, location=(ox + x, y, 3.75))
            bpy.context.object.data.materials.append(metal)
            E.caja("lamp_h_%d_%d" % (k, s), (ox + x, y - s * 1.0, 7.4), (0.35, 2.0, 0.12), lampara)
            E.luz("POINT", (ox + x, y - s * 1.6, 7.1), 4500, sodio, tam=0.4, nombre="sodio_h_%d_%d" % (k, s))
    for i, x in enumerate(range(-28, 29, 14)):
        alto = 9.0 if i % 2 else 13.0
        E.caja("enfrente_%d" % i, (ox + x, -33, alto / 2), (13.4, 12, alto), concreto() if i % 2 else muro)
        _ventanas_fachada("ve%d" % i, ox + x - 4.5, ox + x + 4.5, -27.0, 2.0, alto - 1.5, 3.0, 3.2, -1 * -1, semilla=i)
    E.luz("SUN", (ox, 0, 30), 0.3, (0.5, 0.6, 1.0), rot=(math.radians(55), 0, math.radians(-25)), nombre="luna_hotel")
    return {"props": {p: _p(ficha, p, ox) for p in ficha["props"]}, "eventos": {}}


# ------------------------------------------------------------------ una sala de audiencias
def tribunal(ox, params, ficha):
    """Una sala de audiencias de día: piso de madera, paredes con lambrín, ventanas altas, el estrado elevado con la
    mesa de los jueces y su mazo, las mesas de las partes, el banquillo con cinco sillas, la baranda y las bancas del
    público. Sin escudo, bandera ni nombre. Los jueces miran a -Y, hacia la sala."""
    madera_osc = _mat("madera_oscura", lambda: E.mat_pbr("madera_oscura", "wood_floor", 2, tinte=(0.35, 0.22, 0.14)))
    blanco = _mat("losa_blanca", lambda: E.mat_liso("losa_blanca", (0.7, 0.68, 0.64), 0.6))
    dia = _mat("ventana_dia", lambda: E.mat_liso("ventana_dia", (0.7, 0.8, 0.9), 0.2, emision=(0.75, 0.85, 1.0), fuerza=4))
    metal = _mat("metal_dorado", lambda: E.mat_liso("metal_dorado", (0.55, 0.42, 0.2), 0.3, metal=0.9))
    neutra = (1.0, 0.95, 0.86)
    E.caja("piso_tribunal", (ox, 0, -0.05), (18, 17, 0.1), madera())
    E.caja("techo_tribunal", (ox, 0, 5.25), (18, 17, 0.1), blanco)
    for nombre, loc, dim in (("fondo", (0, 8.4, 2.6), (18, 0.2, 5.2)), ("entrada", (0, -8.4, 2.6), (18, 0.2, 5.2)),
                             ("izq", (-9, 0, 2.6), (0.2, 17, 5.2)), ("der", (9, 0, 2.6), (0.2, 17, 5.2))):
        E.caja("muro_trib_" + nombre, (ox + loc[0], loc[1], loc[2]), dim, yeso())
    # el lambrín de madera hasta 1.3 m en las paredes, y el panel alto detrás del estrado
    for nombre, loc, dim in (("izq", (-8.85, 0, 0.65), (0.1, 16.6, 1.3)), ("der", (8.85, 0, 0.65), (0.1, 16.6, 1.3)),
                             ("entrada", (0, -8.25, 0.65), (17.6, 0.1, 1.3))):
        E.caja("lambrin_" + nombre, (ox + loc[0], loc[1], loc[2]), dim, madera_osc)
    E.caja("panel_estrado", (ox, 8.25, 2.6), (11, 0.1, 5.2), madera_osc)
    # ventanas altas a la izquierda: la luz del día
    for k, y in enumerate((-5.0, -1.0, 3.0)):
        E.caja("ventana_alta%d" % k, (ox - 8.88, y, 3.7), (0.05, 2.2, 1.6), dia)
        E.luz("AREA", (ox - 8.4, y, 3.7), 220, (0.8, 0.88, 1.0), rot=(0, math.radians(-90), 0), tam=2.0, nombre="dia%d" % k)
    for k, (x, y) in enumerate((x_, y_) for x_ in (-4.5, 0.0, 4.5) for y_ in (-4.0, 2.0)):
        E.luz("AREA", (ox + x, y, 5.1), 330, neutra, tam=2.2, nombre="techo_trib%d" % k)
        E.caja("lampara_trib%d" % k, (ox + x, y, 5.18), (2.0, 0.6, 0.04),
               _mat("panel_luz", lambda: E.mat_liso("panel_luz", (1, 1, 1), 0.3, emision=neutra, fuerza=8)))
    # el estrado: tarima, frente de madera, mesa y tres sillas de jueces de cara a la sala
    E.caja("tarima", (ox, 6.4, 0.3), (11, 3.8, 0.6), madera_osc)
    E.caja("frente_estrado", (ox, 4.65, 0.68), (9, 0.2, 1.36), madera_osc)   # la mesa a 0.75 m sobre la tarima
    E.caja("mesa_jueces", (ox, 5.15, 1.36), (9, 1.2, 0.05), madera_osc)
    for x in (-2.6, 0.0, 2.6):
        _instancia("dining_chair_02", (ox + x, 6.2, 0.6), rot_z=math.pi)
    # el mazo sobre la mesa de los jueces
    mz = ficha["props"]["mazo"]["pos"]
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.075, depth=0.03, location=(ox + mz[0], mz[1], mz[2] - 0.045))
    bpy.context.object.data.materials.append(madera_osc)
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.032, depth=0.13,
                                        location=(ox + mz[0] - 0.02, mz[1], mz[2] + 0.005), rotation=(0, math.pi / 2, 0))
    bpy.context.object.data.materials.append(madera_osc)
    for dx in (-0.075, 0.035):
        bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.034, depth=0.012,
                                            location=(ox + mz[0] - 0.02 + dx + 0.02, mz[1], mz[2] + 0.005), rotation=(0, math.pi / 2, 0))
        bpy.context.object.data.materials.append(metal)
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.011, depth=0.24,
                                        location=(ox + mz[0] - 0.02, mz[1] - 0.12, mz[2] + 0.005), rotation=(math.pi / 2, 0, 0))
    bpy.context.object.data.materials.append(madera_osc)
    # las mesas de las partes y el banquillo de cinco sillas, de cara al estrado
    for s in (-1, 1):
        _instancia("wooden_table_02", (ox + s * 4.0, 1.8, 0.0), rot_z=0.0)
        for dx in (-0.6, 0.6):
            _instancia("dining_chair_02", (ox + s * 4.0 + dx, 1.0, 0.0), rot_z=0.0)
    for x in (-3.0, -1.5, 0.0, 1.5, 3.0):
        _instancia("dining_chair_02", (ox + x, -0.6, 0.0), rot_z=0.0)
    # la baranda que separa al público, con paso al centro, y las bancas
    for s in (-1, 1):
        E.caja("baranda%d" % s, (ox + s * 5.0, -2.8, 0.95), (7.6, 0.1, 0.08), madera_osc)
        E.caja("zocalo%d" % s, (ox + s * 5.0, -2.8, 0.06), (7.6, 0.1, 0.12), madera_osc)
        x = 1.3
        while x <= 8.75:
            E.caja("balaustre_%d_%g" % (s, x), (ox + s * x, -2.8, 0.5), (0.05, 0.05, 0.9), madera_osc)
            x += 0.45
        for y in (-4.6, -6.6):
            _instancia("painted_wooden_bench", (ox + s * 4.6, y, 0.0), rot_z=0.0)
    return {"props": {p: _p(ficha, p, ox) for p in ficha["props"]}, "eventos": {}}


SETS = {"calle_noche": calle_noche, "pared_reloj": pared_reloj, "sala": sala, "bulevar_noche": bulevar_noche,
        "hotel_noche": hotel_noche, "tribunal": tribunal}
