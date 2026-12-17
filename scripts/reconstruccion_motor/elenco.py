"""Elenco de /reconstruccion: humanos MakeHuman (MPFB, CC0) con ropa y pelo de la biblioteca, animados con el maniquí
UAL (retarget.py). Se importa desde Blender con MPFB habilitado.

Ropa: CC0 salvo `elvs_hooded_sweat_jacket1` (CC-BY, Elvaerwyn: va en los créditos del caption; reconstruccion.CREDITOS).
Nadie se parece a nadie (RC2): el cuerpo sale de las macros de MakeHuman (género, musculatura) y una piel de la
biblioteca, nunca de una foto. La excepción es una figura pública con `caracterizacion`: rasgos (edad, pelo, barba,
lentes, ropa) anotados con su fuente; la cara sigue siendo la genérica.
"""
import bpy, math, os, sys
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import reconstruccion as R  # noqa: E402

DATA = R.mpfb_datos() or ""


def _mpfb():
    from bl_ext.user_default.mpfb.entities.objectproperties import HumanObjectProperties
    from bl_ext.user_default.mpfb.services import TargetService, HumanService
    return HumanObjectProperties, TargetService, HumanService


def _tela(nombre, color, rug=0.85):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rug
    if "Sheen Weight" in b.inputs:
        b.inputs["Sheen Weight"].default_value = 0.5
    ruido = n.new("ShaderNodeTexNoise")
    ruido.inputs["Scale"].default_value = 400
    bump = n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.2
    l.new(ruido.outputs["Fac"], bump.inputs["Height"])
    l.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m


def teñir(obj, color, mezcla=0.85):
    """Lleva el color de una prenda hacia `color` sin perder su textura (pliegues, costuras)."""
    for slot in obj.material_slots:
        m = slot.material
        if not m or not m.use_nodes:
            continue
        m = m.copy()
        slot.material = m
        n, l = m.node_tree.nodes, m.node_tree.links
        b = next((x for x in n if x.type == "BSDF_PRINCIPLED"), None)
        if not b:
            continue
        entrada = b.inputs["Base Color"]
        mix = n.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MIX"  # COLOR conserva la luminancia y una tela clara no se oscurece
        mix.inputs["Factor"].default_value = mezcla
        if entrada.links:
            l.new(entrada.links[0].from_socket, mix.inputs["A"])
        else:
            mix.inputs["A"].default_value = entrada.default_value
        mix.inputs["B"].default_value = (*color, 1)
        l.new(mix.outputs["Result"], entrada)


def _coords(obj):
    """Coordenadas de reposo con las formas (género, musculatura) ya mezcladas."""
    me = obj.data
    co = [v.co.copy() for v in me.vertices]
    if me.shape_keys:
        base = me.shape_keys.reference_key
        for kb in me.shape_keys.key_blocks:
            if kb == base or kb.value == 0.0 or kb.mute:
                continue
            for k, (a, b) in enumerate(zip(kb.data, base.data)):
                co[k] += (a.co - b.co) * kb.value
    return co


def _dominantes(obj, rig):
    """El hueso que más pesa en cada vértice (solo grupos que son huesos: el cuerpo trae también «body», etc.)."""
    huesos = set(rig.data.bones.keys())
    nombres = {g.index: g.name for g in obj.vertex_groups if g.name in huesos}
    out = []
    for v in obj.data.vertices:
        gs = [g for g in v.groups if g.group in nombres]
        out.append(nombres[max(gs, key=lambda g: g.weight).group] if gs else None)
    return out


def _rama(rig, raiz):
    s = set()

    def rec(b):
        s.add(b.name)
        for c in b.children:
            rec(c)
    rec(rig.data.bones[raiz])
    return s


def pasamontañas(cuerpo, rig):
    """Todo lo que se mueve con la cabeza o la cara se viste de tela negra: quedan solo los ojos."""
    cara = _rama(rig, "neck01")  # cabeza, cara y cuello
    dom = _dominantes(cuerpo, rig)
    m = _tela("pasamontanas", (0.012, 0.012, 0.014))
    cuerpo.data.materials.append(m)
    idx = len(cuerpo.data.materials) - 1
    for p in cuerpo.data.polygons:
        if all(dom[i] in cara for i in p.vertices):
            p.material_index = idx


def tapar_bajo_ropa(cuerpo, rig, prendas, umbral=0.045):
    """Esconde la piel que queda debajo de una prenda (vecino más cercano a < umbral, del lado de afuera)."""
    from mathutils.bvhtree import BVHTree
    verts, polys = [], []
    for o in prendas:  # la SUPERFICIE de la tela (la ropa es de pocos vértices: se subdivide al render)
        mw_o = o.matrix_world
        base = len(verts)
        verts += [mw_o @ v.co for v in o.data.vertices]
        polys += [[base + i for i in p.vertices] for p in o.data.polygons]
    if not polys:
        return
    bvh = BVHTree.FromPolygons(verts, polys)
    co = _coords(cuerpo)
    mw = cuerpo.matrix_world
    g = cuerpo.vertex_groups.get("bajo_ropa") or cuerpo.vertex_groups.new(name="bajo_ropa")
    nunca = _rama(rig, "neck01") | _rama(rig, "wrist.L") | _rama(rig, "wrist.R")
    dom = _dominantes(cuerpo, rig)
    tapados = []
    for k, v in enumerate(cuerpo.data.vertices):
        if dom[k] in nunca:
            continue
        w = mw @ co[k]
        p, _, _, d = bvh.find_nearest(w, umbral)
        if p is None:
            continue
        haz = p - w
        if d < 0.006 or (d < umbral and haz.normalized().dot((mw.to_3x3() @ v.normal).normalized()) > 0.5):
            # la tela está encima de esta piel (dentro de un cono de 60° alrededor de su normal)
            tapados.append(k)
    g.add(tapados, 1.0, "REPLACE")
    m = cuerpo.modifiers.new("bajo_ropa", "MASK")
    m.vertex_group = "bajo_ropa"
    m.invert_vertex_group = True
    # antes del esqueleto no importa: la máscara trabaja sobre los vértices originales


def _edad_macro(anios):
    """La edad en años → la macro «age» de MakeHuman (0.5 = 25 años, 1.0 = 90)."""
    a = float(anios)
    return 0.5 * a / 25.0 if a <= 25 else min(1.0, 0.5 + 0.5 * (a - 25.0) / 65.0)


def _pelo_mat(nombre, color):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n["Principled BSDF"]
    b.inputs["Roughness"].default_value = 0.7
    if "Sheen Weight" in b.inputs:
        b.inputs["Sheen Weight"].default_value = 0.6
    ruido = n.new("ShaderNodeTexNoise")   # mechones: el color varía y la superficie no es lisa
    ruido.inputs["Scale"].default_value = 180
    ruido.inputs["Detail"].default_value = 8
    rampa = n.new("ShaderNodeMix")
    rampa.data_type = "RGBA"
    rampa.inputs["A"].default_value = (*[c * 0.55 for c in color], 1)
    rampa.inputs["B"].default_value = (*color, 1)
    l.new(ruido.outputs["Fac"], rampa.inputs["Factor"])
    l.new(rampa.outputs["Result"], b.inputs["Base Color"])
    bump = n.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.6
    l.new(ruido.outputs["Fac"], bump.inputs["Height"])
    l.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m


def _zonas(cuerpo, rig):
    """Las referencias de la cabeza en reposo: coordenadas, hueso dominante, alto, frente y la altura de la boca."""
    co = _coords(cuerpo)
    dom = _dominantes(cuerpo, rig)
    cabeza = _rama(rig, "head")
    hv = [co[i] for i in range(len(co)) if dom[i] in cabeza]
    z0, z1 = min(v.z for v in hv), max(v.z for v in hv)
    y0, y1 = min(v.y for v in hv), max(v.y for v in hv)
    boca = [co[i] for i in range(len(co)) if dom[i] in cabeza and abs(co[i].x) < 0.012 and co[i].y < y0 + 0.08 * (y1 - y0)]
    zb = sorted(v.z for v in boca)[len(boca) // 2] if boca else z0 + 0.22 * (z1 - z0)
    return dict(co=co, dom=dom, cabeza=cabeza, cuello=_rama(rig, "neck01") - cabeza, z0=z0, z1=z1, y0=y0, y1=y1, zb=zb)


def _hebras(cuerpo, nombre, dentro, color, largo, cantidad, rizo=0.0, grosor=0.0012, peinado=(0.0, 0.0, -1.0), volumen=0.25):
    """Pelo de verdad (partículas de pelo) sobre las caras del cuerpo cuyos vértices están en `dentro`: una copia del
    cuerpo que solo conserva esas caras, se deforma con el esqueleto y no se ve; se ven sus hebras."""
    import bmesh
    b = cuerpo.copy()
    b.data = cuerpo.data.copy()
    b.name = cuerpo.name + "_" + nombre
    for c in cuerpo.users_collection:
        c.objects.link(b)
    for mod in list(b.modifiers):
        if mod.type in ("MASK", "SUBSURF"):
            b.modifiers.remove(mod)
    bm = bmesh.new()
    bm.from_mesh(b.data)
    fuera = [f for f in bm.faces if not all(v.index in dentro for v in f.verts)]
    bmesh.ops.delete(bm, geom=fuera, context="FACES")
    bm.to_mesh(b.data)
    bm.free()
    b.data.materials.clear()
    m = bpy.data.materials.new("hebras_" + nombre)
    m.use_nodes = True
    n = m.node_tree.nodes
    pb = n["Principled BSDF"]
    pb.inputs["Base Color"].default_value = (*color, 1)
    pb.inputs["Roughness"].default_value = 0.55
    b.data.materials.append(m)
    ps = b.modifiers.new(nombre, "PARTICLE_SYSTEM").particle_system
    st = ps.settings
    st.type = "HAIR"
    st.count = cantidad
    st.use_advanced_hair = True
    # peinadas: el pelo no sale derecho de la piel (eso se ve como cepillo de perfil); cae hacia `peinado` y solo
    # `volumen` de su dirección sigue la normal
    # el largo de una hebra es 4 veces la velocidad inicial (Blender: hair_length = 4 · |v|): la dirección se reparte
    # entre la normal y el peinado y su suma mide `largo`
    pz = Vector(peinado).normalized()
    v = pz * (1.0 - volumen)
    k = largo / 4.0 / max(1e-6, (v + Vector((0, 0, volumen))).length)   # la normal varía; se toma la de arriba como medida
    st.normal_factor = volumen * k
    st.object_align_factor = tuple(c * k for c in v)
    st.factor_random = 0.05 * k
    st.child_type = "INTERPOLATED"
    st.child_percent = 6
    st.rendered_child_count = 6
    st.child_length = 1.0
    st.clump_factor = 0.15
    st.roughness_1 = 0.004 + rizo * 0.01
    st.roughness_endpoint = 0.004
    st.kink = "CURL" if rizo else "NO"
    if rizo:
        st.kink_amplitude = 0.004 * rizo
        st.kink_frequency = 6.0
    st.root_radius = grosor
    st.tip_radius = 0.0
    st.radius_scale = 1.0
    st.material_slot = m.name
    st.display_step = 3
    st.render_step = 4
    b.show_instancer_for_render = False
    b.show_instancer_for_viewport = False
    return b


def barba(cuerpo, rig, color, alto=0.5, largo=0.022):
    """Barba tupida con bigote: hebras sobre la quijada, el mentón, las mejillas y debajo del mentón; los labios libres."""
    Z = _zonas(cuerpo, rig)
    co, dom = Z["co"], Z["dom"]
    H = Z["z1"] - Z["z0"]
    frente = Z["y0"] + 0.62 * (Z["y1"] - Z["y0"])

    def en(i):
        v = co[i]
        if dom[i] in Z["cabeza"]:
            if v.y > frente or abs(v.x) > 0.068:
                return False
            if abs(v.x) < 0.021 and abs(v.z - Z["zb"]) < 0.006:
                return False
            if v.z < Z["zb"] + 0.016:
                return True
            return v.z < Z["z0"] + alto * H and abs(v.x) > 0.045
        return False   # el cuello no: sus hebras colgarían hasta el pecho
    return _hebras(cuerpo, "barba", {i for i in range(len(co)) if en(i)}, color, largo, 3200, rizo=0.3, grosor=0.0008,
                   peinado=(0.0, -0.15, -1.0), volumen=0.35)


def melena(cuerpo, rig, color, largo=0.06, rizo=1.0):
    """El pelo de la cabeza en hebras: el cuero cabelludo (arriba de la frente y hasta la nuca), ondulado."""
    Z = _zonas(cuerpo, rig)
    co, dom = Z["co"], Z["dom"]
    H = Z["z1"] - Z["z0"]
    frente = Z["y0"] + 0.12 * (Z["y1"] - Z["y0"])

    def en(i):
        v = co[i]
        if dom[i] not in Z["cabeza"]:
            return False
        if v.z > Z["z0"] + 0.78 * H:
            return v.y > frente or v.z > Z["z0"] + 0.86 * H
        return v.z > Z["z0"] + 0.40 * H and v.y > Z["y0"] + 0.58 * (Z["y1"] - Z["y0"])   # los lados de atrás y la nuca
    return _hebras(cuerpo, "melena", {i for i in range(len(co)) if en(i)}, color, largo, 5200, rizo=rizo, grosor=0.001,
                   peinado=(0.0, 0.75, -0.65), volumen=0.3)   # hacia atrás y abajo (MakeHuman mira a -Y)


def lentes(cuerpo, rig, objetos, cristal=(0.5, 0.02, 0.03), armazon=(0.01, 0.01, 0.012), radio=0.024):
    """Lentes redondos: dos aros, puente, patas y cristales tintados, pegados al hueso de la cabeza."""
    # los ojos: los vértices del cuerpo que mueve el hueso de cada ojo (MPFB no los separa en otro objeto)
    co = _coords(cuerpo)
    dom = _dominantes(cuerpo, rig)
    mw = cuerpo.matrix_world
    centros = []
    for hueso in ("eye.R", "eye.L"):
        lv = [mw @ co[i] for i in range(len(co)) if dom[i] == hueso]
        if not lv:
            return []
        centros.append(Vector((sum(v.x for v in lv) / len(lv), min(v.y for v in lv) - 0.014, sum(v.z for v in lv) / len(lv))))
    centros.sort(key=lambda c: c.x)
    m_arm = bpy.data.materials.new("armazon")
    m_arm.use_nodes = True
    ba = m_arm.node_tree.nodes["Principled BSDF"]
    ba.inputs["Base Color"].default_value = (*armazon, 1)
    ba.inputs["Roughness"].default_value = 0.25
    m_cri = bpy.data.materials.new("cristal")
    m_cri.use_nodes = True
    bc = m_cri.node_tree.nodes["Principled BSDF"]
    bc.inputs["Base Color"].default_value = (*cristal, 1)
    bc.inputs["Roughness"].default_value = 0.04
    bc.inputs["Alpha"].default_value = 0.75
    for attr, val in (("surface_render_method", "BLENDED"), ("blend_method", "BLEND")):
        try:
            setattr(m_cri, attr, val)
            break
        except (AttributeError, TypeError):
            pass
    piezas = []
    for c in centros:
        bpy.ops.mesh.primitive_torus_add(major_radius=radio, minor_radius=0.0022, major_segments=40, minor_segments=8,
                                         location=c, rotation=(math.pi / 2, 0, 0))
        bpy.context.object.data.materials.append(m_arm)
        piezas.append(bpy.context.object)
        bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=radio - 0.001, depth=0.0015, location=c,
                                            rotation=(math.pi / 2, 0, 0))
        bpy.context.object.data.materials.append(m_cri)
        piezas.append(bpy.context.object)
    a, b = centros
    medio = (a + b) / 2
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.0018, depth=max(0.004, (b - a).length - 2 * radio),
                                        location=medio + Vector((0, 0, 0.006)), rotation=(0, math.pi / 2, 0))
    bpy.context.object.data.materials.append(m_arm)
    piezas.append(bpy.context.object)
    for c, s in ((a, -1), (b, 1)):   # las patas, hasta las orejas
        bpy.ops.mesh.primitive_cube_add(location=(c.x + s * radio, c.y + 0.055, c.z + 0.004))
        o = bpy.context.object
        o.scale = (0.0012, 0.055, 0.0018)
        o.data.materials.append(m_arm)
        piezas.append(o)
    bpy.context.view_layer.update()
    for o in piezas:
        o.name = "lentes_" + o.name
        mw_o = o.matrix_world.copy()
        o.parent, o.parent_type, o.parent_bone = rig, "BONE", "head"
        bpy.context.view_layer.update()
        o.matrix_world = mw_o
    return piezas


def crear(tipo, genero=1.0, piel="young_caucasian_male", prendas=None, colores=None, pelo=None, caracterizacion=None):
    """tipo: encapuchado | civil | pnc. Devuelve (rig, cuerpo, objetos).

    `caracterizacion` (solo una figura pública, con la fuente de cada rasgo: RC2): {edad, piel, prendas, pelo: {estilo,
    color}, barba: {color}, lentes: {cristal, armazon}}. La cara sigue siendo la genérica de MakeHuman."""
    car = caracterizacion or {}
    if car.get("piel"):
        piel = car["piel"]
    if car.get("prendas"):
        prendas = car["prendas"]
    if car.get("pelo"):
        pelo = (car["pelo"] or {}).get("estilo") or ""   # sin estilo: el pelo va en hebras (melena)
    HOP, TS, HS = _mpfb()
    antes = set(bpy.data.objects)
    bpy.ops.mpfb.create_human()
    cuerpo = bpy.context.active_object
    HOP.set_value("gender", genero, entity_reference=cuerpo)
    if car.get("edad"):
        HOP.set_value("age", _edad_macro(car["edad"]), entity_reference=cuerpo)
    HOP.set_value("muscle", 0.55, entity_reference=cuerpo)
    TS.reapply_macro_details(cuerpo, remove_zero_weight_targets=True)
    bpy.ops.mpfb.add_standard_rig()
    bpy.context.view_layer.objects.active = cuerpo
    bpy.ops.mpfb.load_library_skin(filepath=os.path.join(DATA, "skins", piel, piel + ".mhmat"))
    if prendas is None:
        prendas = {
            "encapuchado": ["elvs_hooded_sweat_jacket1", "cortu_cargo_pants", "shoes02"],
            "civil": ["elvs_crude_t-shirt_male", "cortu_cargo_pants", "shoes03"],
            "pnc": ["namuhekam_male_polo_shirt", "cortu_cargo_pants", "shoes01"],
        }[tipo]
    for p in prendas:
        bpy.context.view_layer.objects.active = cuerpo
        bpy.ops.mpfb.load_library_clothes(filepath=os.path.join(DATA, "clothes", p, p + ".mhclo"))
    if pelo is None and tipo != "encapuchado":
        pelo = "short02" if genero > 0.5 else "ponytail01"
    if pelo:   # "" = sin pelo de la biblioteca
        bpy.context.view_layer.objects.active = cuerpo
        bpy.ops.mpfb.load_library_clothes(filepath=os.path.join(DATA, "hair", pelo, pelo + ".mhclo"), object_type="Hair")
    HS.refit(cuerpo)  # el esqueleto y la ropa al cuerpo ya con su género y su musculatura
    nuevos = set(bpy.data.objects) - antes
    rig = next(o for o in nuevos if o.type == "ARMATURE")
    colores = colores or {}
    if tipo == "encapuchado":
        pasamontañas(cuerpo, rig)
    tapar_bajo_ropa(cuerpo, rig, [o for o in nuevos if o.type == "MESH" and o is not cuerpo and "shoes" not in o.name
                                  and (not pelo or pelo not in o.name)
                             and o.parent and o.parent.type == "ARMATURE"])
    if tipo == "pnc":
        colores = {"polo": (0.02, 0.03, 0.07), "pants": (0.02, 0.03, 0.07), "cap": (0.02, 0.03, 0.07), **colores}
    for o in nuevos:
        for clave, col in colores.items():
            if clave in o.name.lower():
                teñir(o, col)
    P = car.get("pelo") or {}
    if P.get("color"):   # el pelo y las cejas, del color de la fuente
        canas = _pelo_mat("canas", tuple(P["color"]))
        for o in nuevos:
            if o.type == "MESH" and ((pelo and pelo in o.name) or "eyebrow" in o.name.lower()):
                o.data.materials.clear()
                o.data.materials.append(canas)
        if not pelo:
            nuevos.add(melena(cuerpo, rig, tuple(P["color"]), largo=P.get("largo", 0.06), rizo=P.get("rizo", 1.0)))
    if car.get("barba"):
        B = car["barba"]
        nuevos.add(barba(cuerpo, rig, tuple(B.get("color", (0.8, 0.8, 0.78))), alto=B.get("alto", 0.5), largo=B.get("largo", 0.022)))
    if car.get("lentes"):
        L = car["lentes"]
        nuevos.update(lentes(cuerpo, rig, nuevos, cristal=tuple(L.get("cristal", (0.5, 0.02, 0.03))),
                             armazon=tuple(L.get("armazon", (0.01, 0.01, 0.012)))))
    return rig, cuerpo, nuevos


def rotulo(rig, texto, hueso="spine02", color=(0.85, 0.85, 0.82), tam=0.075, alto=0.0, atras=True):
    """Letras en la espalda (PNC): un texto pegado a un hueso del tronco."""
    bpy.ops.object.text_add()
    t = bpy.context.object
    t.data.body = texto
    t.data.size = tam
    t.data.align_x = "CENTER"
    m = bpy.data.materials.new("rotulo")
    m.use_nodes = True
    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*color, 1)
    t.data.materials.append(m)
    b = rig.data.bones[hueso]
    # en reposo, la espalda mira a +Y (MakeHuman mira a -Y)
    t.location = rig.matrix_world @ Vector((0, b.head_local.y + 0.16, b.head_local.z + alto))
    t.rotation_euler = (1.5708, 0, 3.14159)
    bpy.context.view_layer.update()
    mw = t.matrix_world.copy()
    t.parent = rig
    t.parent_type = "BONE"
    t.parent_bone = hueso
    bpy.context.view_layer.update()
    t.matrix_world = mw
    return t
