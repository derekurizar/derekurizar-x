"""Evento «focos»: focos de sismo dentro del corte de una pieza (`cortecorteza` o `subduccion`): puntos que se encienden
con un destello corto y quedan brillando, por tandas, dentro de una zona (la `placa` que baja o la `corteza` de arriba).
La CANTIDAD es el dato: n = round(valor / cada). La POSICIÓN es al azar dentro de la zona, con semilla: no es la posición
real de ningún sismo. Con `accion: atenuar`, la llamada no dibuja puntos: apaga a medias los focos que un `encender`
anterior de la misma pieza y zona dejó brillando.

La geometría del corte es la de `subduccion` (maqueta_tipos/subduccion.py: u del mar a la tierra, v a lo largo de la fosa,
la cara del corte en v = −WV); una `cortecorteza` que publique en JS `MAQ.CORTECORTEZA.piezas[id].zona(nombre, a, b)` manda
sobre esa cuenta (ver video/maqueta/eventos/focos.js).
En una `cortecorteza` sin esa función, la cuenta es la de SU bloque (maqueta_tipos/cortecorteza.py: otras medidas que
subduccion): corteza = la roca bajo la tierra, del suelo hasta la placa o TC (más ancha bajo el valle y el pueblo); placa =
dentro de la losa que se hunde, de la fosa hasta donde sale por el fondo.

DÓNDE PASA (M3D6): el gate proyecta (x, y) a la altura del suelo que ve (S.suelo, con el relieve de las piezas). El
centro de la zona está DENTRO del bloque, a media altura; como `puntos` solo da (x, y), se mide en el borde de la tapa
justo encima de ese centro (un pelo dentro de la cara del corte: ahí S.suelo es la tapa del bloque), que queda a ≈ un
tercio de la altura del bloque del centro real, en vez del suelo delante de la cara (que con la cámara cerca cae fuera
del cuadro). `centro` lleva también `lev` (unidades sobre el suelo del mundo) para quien lo sepa leer.
Resuelto: {pieza, tipo_pieza, x, y, rumbo, tamano, ta, graben, semilla, semilla_pieza, zona, accion, n, tandas,
titilar_pueblo, centro [x, y, lev], borde [x, y]}."""
import math

from maqueta_tipos import cortecorteza as CC
from maqueta_tipos import subduccion as SB

TOPE = 300      # puntos por llamada (más no se leen: subir `cada`)
PIEZAS = ("cortecorteza", "subduccion")


def _u_zona(zona, ta):
    """El tramo de u (m de maqueta, del bloque) donde cae la zona en la cara del corte."""
    if zona == "corteza":
        return SB.UCOSTA + 40.0, SB.L2 - 40.0
    u1 = 40.0
    while u1 < SB.L2 - 30.0 and SB.techo(u1 + 5.0, ta) + SB.TP < SB.D - 25.0:
        u1 += 5.0
    return 40.0, u1


def _zona_cc(zona, ta, graben):
    """En una cortecorteza: el tramo de u y la z del medio (m del bloque) de la zona (la cuenta de focos.js)."""
    pend = lambda u: CC.techo(u + 0.5, ta) - CC.techo(u - 0.5, ta)
    grosor = lambda u: CC.TP * math.hypot(1.0, pend(u))
    if zona == "corteza":
        u0 = max(CC.UCOSTA + 12.0, CC.UG0 - 80.0) if graben else CC.UCOSTA + 12.0
        u1 = CC.L2 - 14.0
        um = (u0 + u1) / 2.0
        zt = CC.tierra(um, -CC.WV, 0.0, graben) - 8.0
        zb = min(zt - 12.0, -min(CC.techo(um, ta), CC.TC) + 9.0)
        return u0, u1, um, (zt + zb) / 2.0
    u1 = 0.0
    while u1 < CC.L2 - 20.0 and CC.techo(u1 + 4.0, ta) + grosor(u1 + 4.0) < CC.D - 14.0:
        u1 += 4.0
    um = (-60.0 + u1) / 2.0
    return -60.0, u1, um, -(CC.techo(um, ta) + 0.5 * grosor(um))


def resolver(e, X, que):
    pid = e["pieza"]
    pz = X.por_id.get(pid)
    tp = (pz or {}).get("tipo")
    if not pz or tp not in PIEZAS:
        raise X.m3.Falla("M3D2", "%s: `pieza` tiene que ser una cortecorteza o una subduccion (los focos van en su corte)" % que)
    zona = e.get("zona")
    if zona not in ("placa", "corteza"):
        raise X.m3.Falla("M3D2", "%s: `zona` es placa o corteza" % que)
    accion = e.get("accion", "encender")
    if accion not in ("encender", "atenuar"):
        raise X.m3.Falla("M3D2", "%s: `accion` es encender o atenuar" % que)
    valor = float(e["valor"])
    cada = float(e.get("cada", 100))
    n = int(round(valor / cada))
    if accion == "encender" and n < 1:
        raise X.m3.Falla("M3D2", "%s: valor / cada da 0 focos (bajar `cada`)" % que)
    if n > TOPE:
        raise X.m3.Falla("M3D2", "%s: %d focos no se leen (tope %d): subir `cada`" % (que, n, TOPE))
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    tam = float(pz.get("tamano", 1.0))
    k = tam / um
    if pz.get("ta") is not None:
        ta = float(pz["ta"])
    else:
        ta = math.tan(math.radians(float(pz.get("angulo_grados", pz.get("angulo", 35)))))
    a = math.radians(float(pz.get("rumbo", 0.0)))
    ux, uy = math.cos(a), math.sin(a)
    graben = bool(pz.get("graben", False))
    if tp == "cortecorteza":
        _, _, um, zm = _zona_cc(zona, ta, graben)
        UCb, WVb, Db = CC.UC, CC.WV, CC.D
    else:
        u0, u1 = _u_zona(zona, ta)
        um, zm = (u0 + u1) / 2.0, None
        UCb, WVb, Db = SB.UC, SB.WV, SB.D
    w = lambda uu, v: (pz["x"] + ((uu - UCb) * ux - v * uy) * k, pz["y"] + ((uu - UCb) * uy + v * ux) * k)
    cx, cy = w(um, -WVb - 2.0)                         # el centro de la zona, delante de la cara del corte
    bx, by = w(um, -WVb + 2.0)                         # el borde de la tapa encima de él (dentro del bloque)
    lev = round(max(0.0, Db - 0.8 + zm) * k, 3) if zm is not None else 0.0
    sem = e.get("semilla")
    return {"pieza": pid, "tipo_pieza": tp, "x": pz["x"], "y": pz["y"], "rumbo": float(pz.get("rumbo", 0.0)),
            "tamano": tam, "ta": ta, "graben": graben, "semilla": int(sem if sem is not None else pz.get("semilla", 1)),
            "semilla_pieza": int(pz.get("semilla", 1)),
            "zona": zona, "accion": accion, "n": max(0, n), "tandas": int(e.get("tandas", 4)),
            "titilar_pueblo": bool(e.get("titilar_pueblo", True)), "centro": [round(cx, 2), round(cy, 2), lev],
            "borde": [round(bx, 2), round(by, 2)]}


def puntos(e, u, G):
    """Dónde pasa: el borde de la tapa encima del centro de la zona (M3D6 mide (x, y) a la altura de S.suelo; ver arriba)."""
    return [tuple(e.get("borde") or e["centro"][:2])]


def origen(e, G):
    return tuple(e["centro"][:2])
