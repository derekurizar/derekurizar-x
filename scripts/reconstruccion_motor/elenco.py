"""Elenco de /reconstruccion: humanos MakeHuman (MPFB, CC0) con ropa y pelo de la biblioteca, animados con el maniquí
UAL (retarget.py). Se importa desde Blender con MPFB habilitado.

Ropa: CC0 salvo `elvs_hooded_sweat_jacket1` (CC-BY, Elvaerwyn: va en los créditos del caption; reconstruccion.CREDITOS).
Nadie se parece a nadie (RC2): el cuerpo sale de las macros de MakeHuman (género, musculatura) y una piel de la
biblioteca, nunca de una foto.
"""
import bpy, os, sys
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


def crear(tipo, genero=1.0, piel="young_caucasian_male", prendas=None, colores=None, pelo=None):
    """tipo: encapuchado | civil | pnc. Devuelve (rig, cuerpo, objetos)."""
    HOP, TS, HS = _mpfb()
    antes = set(bpy.data.objects)
    bpy.ops.mpfb.create_human()
    cuerpo = bpy.context.active_object
    HOP.set_value("gender", genero, entity_reference=cuerpo)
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
    if pelo:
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
