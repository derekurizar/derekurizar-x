"""Piezas comunes del motor de /reconstruccion (corre dentro de Blender): materiales, cajas, luces, cámaras por toma
(corte seco con marcadores), visibilidad por toma, modelos de Poly Haven y fuentes de animación UAL."""
import bpy, math, os

RAIZ = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
DESC = os.path.join(RAIZ, "sesiones", "_descargas")
PH = os.path.join(DESC, "polyhaven")
UAL = os.path.join(DESC, "ual", "AnimationLibrary_Godot_Standard.gltf")


def esc():
    return bpy.context.scene


def render(fps=30, escala=100, muestras=48):
    e = esc()
    e.render.engine = "BLENDER_EEVEE"
    for attr, val in (("taa_render_samples", muestras), ("use_raytracing", True), ("use_shadows", True)):
        try:
            setattr(e.eevee, attr, val)
        except Exception:
            pass
    e.render.use_motion_blur = True
    e.render.motion_blur_shutter = 0.5
    try:   # el obturador abre en el cuadro y mira hacia adelante: el corte seco no se arrastra de la toma anterior
        e.render.motion_blur_position = "START"
    except (AttributeError, TypeError):
        pass
    e.render.resolution_x, e.render.resolution_y = 1080, 1920
    e.render.resolution_percentage = escala
    e.render.fps = fps
    e.render.image_settings.file_format = "PNG"
    e.view_settings.view_transform = "AgX"
    for look in ("AgX - Medium High Contrast", "Medium High Contrast"):
        try:
            e.view_settings.look = look
            break
        except TypeError:
            pass


# la luz de cada set: lo que ve la cámara de cielo (horizonte, cenit) y cuánto alumbra el HDRI (los reflejos)
LUCES = {
    "noche": dict(horizonte=(0.018, 0.016, 0.022), cenit=(0.0015, 0.0022, 0.007), hdri=0.10),
    "madrugada": dict(horizonte=(0.05, 0.035, 0.04), cenit=(0.004, 0.006, 0.018), hdri=0.14),
    "amanecer": dict(horizonte=(0.55, 0.30, 0.16), cenit=(0.05, 0.09, 0.22), hdri=0.55),
    "interior": dict(horizonte=(0.01, 0.01, 0.01), cenit=(0.01, 0.01, 0.01), hdri=0.18),
}
_CIELO = {}


def cielo(hdr="modern_buildings_night_2k.hdr", fuerza=0.35):
    """El mundo: el HDRI alumbra y se refleja, pero la cámara ve un cielo propio (degradado de horizonte a cenit), así
    no aparecen las torres del HDRI. luz(f0, f1, preset) lo cambia por toma."""
    w = bpy.data.worlds.new("noche")
    esc().world = w
    w.use_nodes = True
    nt = w.node_tree
    N, Lk = nt.nodes, nt.links
    fondo = N["Background"]
    env = N.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(os.path.join(PH, hdr))
    Lk.new(env.outputs["Color"], fondo.inputs["Color"])
    fondo.inputs["Strength"].default_value = fuerza
    coord = N.new("ShaderNodeTexCoord")
    sep = N.new("ShaderNodeSeparateXYZ")
    Lk.new(coord.outputs["Generated"], sep.inputs[0])
    rampa = N.new("ShaderNodeMapRange")
    rampa.inputs["From Min"].default_value, rampa.inputs["From Max"].default_value = 0.0, 0.45
    Lk.new(sep.outputs["Z"], rampa.inputs["Value"])
    mezcla = N.new("ShaderNodeMix")
    mezcla.data_type = "RGBA"
    Lk.new(rampa.outputs["Result"], mezcla.inputs["Factor"])
    cam_bg = N.new("ShaderNodeBackground")
    Lk.new(mezcla.outputs["Result"], cam_bg.inputs["Color"])
    camino = N.new("ShaderNodeLightPath")
    elige = N.new("ShaderNodeMixShader")
    Lk.new(camino.outputs["Is Camera Ray"], elige.inputs["Fac"])
    Lk.new(fondo.outputs["Background"], elige.inputs[1])
    Lk.new(cam_bg.outputs["Background"], elige.inputs[2])
    Lk.new(elige.outputs["Shader"], N["World Output"].inputs["Surface"])
    _CIELO.update(fondo=fondo, mezcla=mezcla)
    luz_cielo(1, 1, "noche")


def luz_cielo(f0, f1, preset):
    """El cielo y la fuerza del HDRI de una toma (claves constantes en su primer cuadro)."""
    L = LUCES.get(preset or "noche", LUCES["noche"])
    m, fondo = _CIELO["mezcla"], _CIELO["fondo"]
    ent_a = m.inputs[6] if m.inputs[6].type == "RGBA" else m.inputs["A"]
    ent_b = m.inputs[7] if m.inputs[7].type == "RGBA" else m.inputs["B"]
    for entrada, color in ((ent_a, L["horizonte"]), (ent_b, L["cenit"])):
        entrada.default_value = (*color, 1)
        entrada.keyframe_insert("default_value", frame=f0)
    fondo.inputs["Strength"].default_value = L["hdri"]
    fondo.inputs["Strength"].keyframe_insert("default_value", frame=f0)
    w = esc().world
    ad = w.node_tree.animation_data
    if ad and ad.action:
        for fc in curvas(w.node_tree):
            for k in fc.keyframe_points:
                k.interpolation = "CONSTANT"


def mat_pbr(nombre, tex, escala_uv=4.0, tinte=None):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    bsdf = n["Principled BSDF"]
    coord = n.new("ShaderNodeTexCoord")
    mapa = n.new("ShaderNodeMapping")
    mapa.inputs["Scale"].default_value = (escala_uv,) * 3
    l.new(coord.outputs["UV"], mapa.inputs["Vector"])

    def img(suf, no_color):
        t = n.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(os.path.join(PH, f"{tex}_{suf}.jpg"), check_existing=True)
        if no_color:
            t.image.colorspace_settings.name = "Non-Color"
        l.new(mapa.outputs["Vector"], t.inputs["Vector"])
        return t
    dif = img("Diffuse", False)
    if tinte:
        mix = n.new("ShaderNodeMix")
        mix.data_type, mix.blend_type = "RGBA", "MULTIPLY"
        mix.inputs["Factor"].default_value = 1.0
        l.new(dif.outputs["Color"], mix.inputs["A"])
        mix.inputs["B"].default_value = (*tinte, 1)
        l.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    else:
        l.new(dif.outputs["Color"], bsdf.inputs["Base Color"])
    l.new(img("Rough", True).outputs["Color"], bsdf.inputs["Roughness"])
    nm = n.new("ShaderNodeNormalMap")
    l.new(img("nor_gl", True).outputs["Color"], nm.inputs["Color"])
    l.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def mat_liso(nombre, color, rough=0.5, metal=0.0, emision=None, fuerza=0.0):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emision:
        b.inputs["Emission Color"].default_value = (*emision, 1)
        b.inputs["Emission Strength"].default_value = fuerza
    return m


def caja(nombre, loc, dim, mat, rot_z=0.0):
    bpy.ops.mesh.primitive_cube_add(location=(0, 0, 0))
    o = bpy.context.object
    o.name = nombre
    for v in o.data.vertices:  # la medida va en la malla (Blender 5.3 hornea la posición con transform_apply)
        v.co.x *= dim[0] / 2
        v.co.y *= dim[1] / 2
        v.co.z *= dim[2] / 2
    o.data.materials.append(mat)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.uv.cube_project(cube_size=2.0)
    bpy.ops.object.mode_set(mode="OBJECT")
    o.location = loc
    o.rotation_euler.z = rot_z
    return o


def luz(tipo, loc, energia, color=(1, 1, 1), rot=(0, 0, 0), tam=0.5, nombre="luz"):
    d = bpy.data.lights.new(nombre, tipo)
    d.energy = energia
    d.color = color
    if hasattr(d, "shadow_soft_size"):
        d.shadow_soft_size = tam
    if tipo == "AREA":
        d.size = tam
    o = bpy.data.objects.new(nombre, d)
    o.location, o.rotation_euler = loc, rot
    esc().collection.objects.link(o)
    return o


def apuntar(obj, blanco):
    d = blanco - obj.location
    obj.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


def curvas(obj):
    ad = obj.animation_data
    if not ad or not ad.action:
        return []
    act = ad.action
    if hasattr(act, "fcurves") and not hasattr(act, "layers"):
        return list(act.fcurves)
    out = []
    for capa in getattr(act, "layers", []):
        for tira in capa.strips:
            for bolsa in tira.channelbags:
                out.extend(bolsa.fcurves)
    return out


def solo_en(obj, tramos):
    """Visible al render solo dentro de los tramos [(ini, fin), …]."""
    marcas = {1: True}
    for ini, fin in tramos:
        marcas[ini] = False
        marcas.setdefault(fin + 1, True)
    for ini, fin in tramos:  # un tramo que empieza justo donde acaba otro manda
        marcas[ini] = False
    for f, oculto in sorted(marcas.items()):
        obj.hide_render = oculto
        obj.keyframe_insert("hide_render", frame=f)
        obj.hide_viewport = oculto
        obj.keyframe_insert("hide_viewport", frame=f)
    for fc in curvas(obj):
        if fc.data_path in ("hide_render", "hide_viewport"):
            for k in fc.keyframe_points:
                k.interpolation = "CONSTANT"


def camara(nombre, ini, fin, loc0, loc1, mira0, mira1, lente=35, apertura=2.0):
    d = bpy.data.cameras.new(nombre)
    d.lens, d.sensor_width = lente, 36
    c = bpy.data.objects.new(nombre, d)
    esc().collection.objects.link(c)
    b = bpy.data.objects.new(nombre + "_mira", None)
    esc().collection.objects.link(b)
    tr = c.constraints.new("TRACK_TO")
    tr.target, tr.track_axis, tr.up_axis = b, "TRACK_NEGATIVE_Z", "UP_Y"
    for f, lc, mr in ((ini, loc0, mira0), (fin, loc1, mira1)):
        c.location = lc
        c.keyframe_insert("location", frame=f)
        b.location = mr
        b.keyframe_insert("location", frame=f)
    d.dof.use_dof, d.dof.aperture_fstop, d.dof.focus_object = True, apertura, b
    esc().timeline_markers.new(nombre, frame=ini).camera = c
    return c


def modelo(nombre, loc, rot_z=0.0, escala=1.0):
    """Un modelo CC0 de Poly Haven (sesiones/_descargas/polyhaven/modelos/<nombre>/) bajo un vacío para moverlo."""
    antes = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(PH, "modelos", nombre, nombre + ".gltf"))
    nuevos = set(bpy.data.objects) - antes
    raiz = bpy.data.objects.new(nombre + "_grupo", None)
    esc().collection.objects.link(raiz)
    for o in nuevos:
        if o.parent is None:
            o.parent = raiz
    raiz.location, raiz.rotation_euler, raiz.scale = loc, (0, 0, rot_z), (escala,) * 3
    return raiz


# ------------------------------------------------------------------ fuentes de animación (maniquí UAL, oculto)
_UAL = {}


def ual():
    if not _UAL:
        bpy.ops.import_scene.gltf(filepath=UAL)
        for o in list(bpy.data.objects):
            if o.name.startswith("Icosphere"):
                bpy.data.objects.remove(o)
        rig, man = bpy.data.objects["Rig"], bpy.data.objects["Mannequin"]
        rig.animation_data_clear()
        rig.hide_render = man.hide_render = True
        _UAL.update(rig=rig, acc={a.name: a for a in bpy.data.actions})
    return _UAL


def fuente(accion, ini, fin, loc0, loc1, velocidad=1.0, mira=None):
    """Un esqueleto UAL que hace `accion` entre ini y fin, desplazándose de loc0 a loc1 y mirando hacia donde va
    (o hacia `mira` si no se mueve). El maniquí UAL y MakeHuman miran a -Y."""
    u = ual()
    rig = u["rig"].copy()
    esc().collection.objects.link(rig)
    rig.hide_render = True
    rig.rotation_mode = "XYZ"
    act = u["acc"][accion]
    ad = rig.animation_data_create()
    tr = ad.nla_tracks.new()
    largo = act.frame_range[1] - act.frame_range[0]
    st = tr.strips.new(accion, int(ini), act)
    st.scale = 1.0 / velocidad
    st.repeat = max(1.0, (fin - ini) / max(1.0, largo / velocidad)) if "Loop" in accion else 1.0
    if hasattr(st, "action_slot") and act.slots:
        st.action_slot = act.slots[0]
    st.extrapolation = "HOLD"
    dx, dy = loc1[0] - loc0[0], loc1[1] - loc0[1]
    if abs(dx) + abs(dy) < 1e-3 and mira is not None:
        dx, dy = mira[0] - loc0[0], mira[1] - loc0[1]
    rz = math.atan2(dy, dx) + math.pi / 2 if abs(dx) + abs(dy) > 1e-3 else 0.0
    rig.rotation_euler = (0, 0, rz)
    for f, lc in ((ini, loc0), (fin, loc1)):
        rig.location = lc
        rig.keyframe_insert("location", frame=f)
    for fc in curvas(rig):
        for k in fc.keyframe_points:
            k.interpolation = "LINEAR"
    return rig
