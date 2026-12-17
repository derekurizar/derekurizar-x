"""Sets de /reconstruccion: cada uno se dibuja en su origen (ox, 0) con muebles y texturas CC0 de Poly Haven.

La ficha de cada set (lugares, props con su posición, caja de la cámara) está en design/reconstruccion/sets.json: los
props se ponen donde dice la ficha, así la cámara que calcula reconstruccion.encuadre cae sobre ellos. La ficha y el
dibujo cambian juntos.

Cada constructor devuelve un dict {"props": {id: posición real (x, y, z)}, "eventos": {id: función}, "hora": función}
con las funciones (f0, f1, fps, ev) que animan lo que el guion pide en una toma.
"""
import bpy, math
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


SETS = {"calle_noche": calle_noche, "pared_reloj": pared_reloj, "sala": sala}
