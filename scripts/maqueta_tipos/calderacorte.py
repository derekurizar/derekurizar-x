"""Pieza «calderacorte»: un bloque-diagrama genérico de una caldera con su lago, cortado de frente por el centro (esquema,
no a escala), centrado en `lugar` y orientado por `rumbo` (u: del sur, con los conos, al norte, por donde entran los ríos;
v: hacia el fondo del bloque; la cara del corte es v = 0). METROS de maqueta × `tamano`; z = altura sobre el nivel de hoy
del lago × exageracion_vertical / 2; el bloque baja hasta ZB y se apoya en el suelo del mundo.

La pieza PUBLICA sus lugares (con `lev` sobre el suelo del mundo): centro (el lago, sobre el agua), rio-1…n (la boca de cada
cauce), cono-1…n (la cima de cada cono del sur), piso (el piso viejo en la cara del corte), fondo (el fondo del lago de hoy
en la cara del corte) y, sobre la superficie del agua y a su altura (para que una cota o una flecha midan el agua),
orilla-norte y orilla-sur (las dos orillas en la cara del corte: la cota entre ellas va sobre la línea del agua del corte),
orilla-oeste (la orilla del fondo del bloque, en el eje) y orilla-este (la del frente, en la mitad que el corte quita: con
«abrir» queda sobre el agua; sin él, en el aire delante de la cara). Norte y sur son los del eje de la pieza (los conos al
sur, los ríos al norte); este y oeste, los de ese eje girado: ninguno afirma un rumbo geográfico. La misma cuenta vive en video/maqueta/piezas/calderacorte.js (`terrR`, `rhoEn`).
Resuelta: {x, y, rumbo, tamano, conos_sur, exageracion_vertical, relleno, rios, ceniza, semilla, columna_tono, contraste,
lanchas_escala, estela, orilla_escala}."""
import math

L, WV, RU, RV, RHO0, PW = 1150.0, 1250.0, 780.0, 720.0, 0.42, 1.6
RIM, ZFL = 300.0, -340.0
CONOS = [(146, 1.0, 430, 360), (124, 1.03, 390, 330), (103, 1.06, 340, 300)]
RIOS = [(34, 380), (62, 780), (84, 1120)]


def liso(a, b, x):
    v = min(1.0, max(0.0, (x - a) / (b - a)))
    return v * v * (3 - 2 * v)


def fase(semilla):
    return (semilla * 0.6180339887 % 1.0) * 2 * math.pi


def z_old(rel):
    return ZFL - 600 * rel


def z_b(rel):
    return z_old(rel) - 220


def rim_n(th, ph):
    return RIM * (1 + 0.07 * math.sin(3 * th + ph) + 0.04 * math.sin(7 * th + 2 * ph))


def polar(u, v):
    return math.hypot(u / RU, v / RV), math.atan2(v / RV, u / RU)


def terr_r(u, v, ph, rel):
    r, th = polar(u, v)
    zo, rm = z_old(rel), rim_n(th, ph)
    if r <= RHO0:
        return zo
    if r <= 1:
        return zo + (rm - zo) * ((r - RHO0) / (1 - RHO0)) ** PW
    f = liso(1, 1.25, r)
    return rm * (0.5 + 0.5 * math.exp(-(r - 1) * 2.6)) + f * (
        28 * math.sin(u / 170 + ph) * math.sin(v / 210 + 2 * ph) + 14 * math.sin(u / 63 - ph) * math.sin(v / 71))


def rho_en(zr, th, ph, rel):
    zo = z_old(rel)
    if zr <= zo:
        return RHO0
    return RHO0 + (1 - RHO0) * min(1.0, (zr - zo) / (rim_n(th, ph) - zo)) ** (1 / PW)


NOMBRES = {"centro": "El lago", "piso": "Piso viejo", "fondo": "Fondo del lago", "orilla-norte": "Orilla norte",
           "orilla-sur": "Orilla sur", "orilla-este": "Orilla este", "orilla-oeste": "Orilla oeste"}


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "conos_sur": int(p["conos_sur"]), "exageracion_vertical": float(p["exageracion_vertical"]),
         "relleno": float(p["relleno"]), "rios": int(p["rios"]), "ceniza": float(p["ceniza"]), "semilla": int(p["semilla"]),
         "columna_tono": "oscuro" if p.get("columna_tono") == "oscuro" else "claro",
         "contraste": min(1.0, max(0.0, float(p.get("contraste", 1.0)))),
         "lanchas_escala": min(4.0, max(1.0, float(p.get("lanchas_escala", 1.0)))),
         "estela": "larga" if p.get("estela") == "larga" else "puntos",
         "orilla_escala": min(3.0, max(1.0, float(p.get("orilla_escala", 1.0))))}
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    ph = fase(r["semilla"])
    rel = max(0.0, min(1.0, r["relleno"]))
    ex = max(1.0, min(4.0, r["exageracion_vertical"])) * 0.5
    zb = z_b(rel) * ex

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    def lugar(nombre, u, v, z_dib, peso):
        x, y = mundo(u, v)
        return {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round((z_dib - zb) * k, 2)}

    L_ = {"centro": lugar(NOMBRES["centro"], 0.0, RV * 0.45, 0.0, 0.8),
          "piso": lugar(NOMBRES["piso"], 0.0, 0.0, z_old(rel) * ex, 0.5),
          "fondo": lugar(NOMBRES["fondo"], 0.0, 0.0, ZFL * ex, 0.5)}
    # las orillas sobre el agua (a la altura de la superficie dibujada: 0.3·ex), un poco adentro de la línea de la orilla
    za = 0.5 * ex
    for nom, th, v_cara in (("orilla-norte", 0.0, True), ("orilla-sur", math.pi, True),
                            ("orilla-oeste", math.pi / 2, False), ("orilla-este", -math.pi / 2, False)):
        rw = rho_en(0.0, th, ph, rel) * 0.985
        u, v = RU * rw * math.cos(th), RV * rw * math.sin(th)
        L_[nom] = lugar(NOMBRES[nom], u, 2.0 if v_cara else v, za, 0.5)
    for i in range(max(0, min(3, r["rios"]))):
        ang, _ = RIOS[i]
        th = math.radians(ang)
        rw = rho_en(0.0, th, ph, rel) - 0.015
        L_["rio-%d" % (i + 1)] = lugar("Río %d" % (i + 1), RU * rw * math.cos(th), RV * rw * math.sin(th), 0.0, 0.5)
    for i in range(max(0, min(3, r["conos_sur"]))):
        ang, rho, h, _ = CONOS[i]
        th = math.radians(ang)
        u, v = RU * rho * math.cos(th), RV * rho * math.sin(th)
        L_["cono-%d" % (i + 1)] = lugar("Cono %d" % (i + 1), u, v, (terr_r(u, v, ph, rel) + h) * ex, 0.6)
    r["_lugares"] = L_
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, fondo (m) y el rumbo en radianes (del sur al norte)."""
    k = pz.get("tamano", 1)
    return L * k, WV * k, math.radians(pz.get("rumbo", 0))
