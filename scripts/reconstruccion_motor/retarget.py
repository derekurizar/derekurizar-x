"""Pasa la animación del maniquí UAL (huesos DEF-*, pose de reposo en T) al esqueleto estándar de MakeHuman (reposo en A).

Por cuadro: cada hueso destino apunta hacia donde apunta su hueso fuente (espacio de la armadura), corrigiendo la
diferencia de reposo: R_t = R_s · A⁻¹ · C · D, con C la rotación que lleva el eje del reposo destino al del fuente. La cadena se recalcula a mano (sin
view_layer.update por hueso) y se graban claves de rotation_quaternion; la cadera también traslada.
"""
import bpy
from mathutils import Matrix, Vector

MAPA = {
    "DEF-hips": "root",
    "DEF-spine.001": "spine05", "DEF-spine.002": "spine03", "DEF-spine.003": "spine01",
    "DEF-neck": "neck01", "DEF-head": "head",
    "DEF-shoulder.L": "clavicle.L", "DEF-upper_arm.L": "upperarm01.L", "DEF-forearm.L": "lowerarm01.L",
    "DEF-hand.L": "wrist.L",
    "DEF-shoulder.R": "clavicle.R", "DEF-upper_arm.R": "upperarm01.R", "DEF-forearm.R": "lowerarm01.R",
    "DEF-hand.R": "wrist.R",
    "DEF-thigh.L": "upperleg01.L", "DEF-shin.L": "lowerleg01.L", "DEF-foot.L": "foot.L", "DEF-toe.L": "toe1-1.L",
    "DEF-thigh.R": "upperleg01.R", "DEF-shin.R": "lowerleg01.R", "DEF-foot.R": "foot.R", "DEF-toe.R": "toe1-1.R",
}


def _orden(arm):
    """Huesos de padre a hijo."""
    out = []

    def rec(b):
        out.append(b)
        for c in b.children:
            rec(c)
    for b in arm.data.bones:
        if b.parent is None:
            rec(b)
    return out


def hornear(fuente, destino, inicio, fin):
    """Graba en `destino` la animación de `fuente` entre inicio y fin (incluidos)."""
    esc = bpy.context.scene
    inv = {v: k for k, v in MAPA.items()}
    huesos = _orden(destino)
    rest_t = {b.name: b.matrix_local.copy() for b in destino.data.bones}
    rest_s = {b.name: b.matrix_local.copy() for b in fuente.data.bones}
    # proporción de alturas de cadera, para la traslación
    hs = fuente.data.bones["DEF-hips"].head_local.z or 1.0
    ht = destino.data.bones["root"].head_local.z or 1.0
    k = ht / hs
    # corrección de reposo (T contra A): lleva la dirección de reposo del destino a la de la fuente, para que
    # R_t = R_s · A⁻¹ · C · D apunte el hueso destino exactamente hacia donde apunta el fuente
    eje = Vector((0, 1, 0))
    corr = {}
    for s_n, t_n in MAPA.items():
        A = rest_s[s_n].to_quaternion()
        D = rest_t[t_n].to_quaternion()
        corr[t_n] = (D @ eje).rotation_difference(A @ eje)
    for pb in destino.pose.bones:
        pb.rotation_mode = "QUATERNION"
    # el objeto destino va donde va el objeto fuente (con claves: un mismo personaje puede actuar en varias tomas)
    destino.rotation_mode = "QUATERNION"
    for f in range(inicio, fin + 1):
        esc.frame_set(f)
        loc_o, rot_o, _ = fuente.matrix_world.decompose()
        destino.location, destino.rotation_quaternion = loc_o, rot_o
        destino.keyframe_insert("location", frame=f)
        destino.keyframe_insert("rotation_quaternion", frame=f)
        pose_s = {pb.name: pb.matrix.copy() for pb in fuente.pose.bones}
        pose_t = {}
        for b in huesos:
            n = b.name
            pb = destino.pose.bones[n]
            if b.parent:
                p = b.parent.name
                cadena = pose_t[p] @ rest_t[p].inverted() @ rest_t[n]
            else:
                cadena = rest_t[n].copy()
            s = inv.get(n)
            if s is None:
                pose_t[n] = cadena
                continue
            r = (pose_s[s].to_quaternion() @ rest_s[s].to_quaternion().inverted() @ corr[n]
                 @ rest_t[n].to_quaternion())
            cabeza = cadena.translation.copy()
            if b.parent is None:  # la cadera: su desplazamiento respecto del reposo, escalado
                d = pose_s[s].translation - rest_s[s].translation
                cabeza = rest_t[n].translation + d * k
            deseada = Matrix.LocRotScale(cabeza, r, None)
            base = cadena.inverted() @ deseada
            loc, rot, _ = base.decompose()
            pb.rotation_quaternion = rot
            pb.keyframe_insert("rotation_quaternion", frame=f)
            if b.parent is None:
                pb.location = loc
                pb.keyframe_insert("location", frame=f)
            pose_t[n] = cadena @ base
