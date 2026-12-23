"""Pieza «hojaroya»: una hoja de cafeto agrandada (esquema, no a escala) puesta por el envés sobre una platina, con su
rama; el ciclo de la roya por fases (mojar, germinar, entrar, manchar, esporular, secar) y, si `sana`, una hoja sana por
el haz al lado con su brote. Marco local en METROS × `tamano`: a a lo largo de la hoja (de la base a la punta, hacia
`rumbo`), b a su izquierda. La misma geometría vive en video/maqueta/piezas/hojaroya.js (`MAQ.HOJAROYA`).

Con `rama` (defecto, brief b7): la hoja cuelga de su bandola, a ZR sobre un suelo de tierra, con `vecinas` hojas en pares
cruzados (VEC: la primera, envés arriba, con roya vieja), un racimo de cerezas verdes en la axila de un nudo y esporas que
flotan y se posan; sin platina.

PUBLICA `_lugares` (también «<id>.<lugar>», con su lev): enves (el centro de la hoja), estoma (por donde entra), gota
(sobre el estoma), espora, lesion (las manchas que se juntan), punta y base, y hoja-sana si `sana`; con `rama`, además
bandola, cerezas (si `cerezas`) y vecina (la hoja vecina con roya vieja, si `vecinas` ≥ 1).
Resuelta: {x, y, rumbo, tamano, mojar, germinar, entrar, manchar, esporular, secar, manchas, sana, semilla, rama, vecinas,
roya_vecina, cerezas, esporas_aire}."""
import math

L, WH, HP = 12.0, 2.4, 0.3
ESTOMA, ESPORA, SANA = (-1.2, 0.88), (-0.72, 1.2), (-0.3, 5.3, 0.6)
FASES = ("mojar", "germinar", "entrar", "manchar", "esporular", "secar")
# la bandola (rama = True): a lo largo de b por a ≈ −7.15, a HB sobre la base de la hoja; todo sube ZR sobre el suelo
ZR, HB, NUDO_CEREZAS = 1.4, 0.5, -2.8
# las vecinas: [b del nudo, ángulo desde +a hacia +b (grados), escala, envés arriba, caída, giro]; la 1.ª es la de roya vieja
VEC = [(-2.8, -24, 0.72, 1, 0.05, 0.12), (2.8, 26, 0.64, 0, 0.09, -0.1), (0.0, 180, 0.7, 0, 0.07, 0.08), (-2.8, -152, 0.68, 0, 0.08, -0.1)]


def bandola_a(b):
    return -7.15 + 0.12 * math.sin(0.35 * b)


def bandola_h(b):
    return HB - 0.014 * b


def vecina_centro(i):
    bn, fi, s = VEC[i][0], math.radians(VEC[i][1]), VEC[i][2]
    d = 6.9 * s
    return bandola_a(bn) + d * math.cos(fi), bn + d * math.sin(fi), bandola_h(bn) + 0.35 * s


def _ancho(u):
    u = min(1.0, max(0.0, u))
    v = min(1.0, max(0.0, (u - 0.72) / 0.28))
    return WH * math.sin(math.pi * u) ** 0.75 * (1 - 0.3 * v * v * (3 - 2 * v))


def _alto(a, b):
    """La altura de la superficie (sin las venas), en metros locales: la misma cuenta que el JS."""
    u = a / L + 0.5
    v = max(-1.0, min(1.0, b / max(1e-3, _ancho(u))))
    return HP + 0.1 + 0.55 * math.sin(math.pi * min(1.0, max(0.0, u))) ** 0.7 * (1 - 0.75 * v * v)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "manchas": int(p["manchas"]), "sana": bool(p["sana"]), "semilla": int(p["semilla"])}
    for f in FASES:
        r[f] = max(0.0, min(1.0, float(p[f])))
    r["rama"] = bool(p.get("rama", True))
    r["vecinas"] = max(0, min(4, int(p.get("vecinas", 3))))
    r["roya_vecina"] = max(0.0, min(1.0, float(p.get("roya_vecina", 0.8))))
    r["cerezas"] = bool(p.get("cerezas", True))
    r["esporas_aire"] = max(0.0, min(1.0, float(p.get("esporas_aire", 0.5))))
    z0 = ZR if r["rama"] else 0.0
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    ang = math.radians(r["rumbo"])
    c, s = math.cos(ang), math.sin(ang)

    def lug(nombre, a, b, lev, peso):
        return {"nombre": nombre, "x": round(r["x"] + (a * c - b * s) * k, 2), "y": round(r["y"] + (a * s + b * c) * k, 2),
                "lev": round((lev + z0) * k, 2), "peso": peso}

    lu = {
        "enves": lug("Envés de la hoja", 0.0, 0.0, _alto(0, 0), 0.8),
        "estoma": lug("Estoma", ESTOMA[0], ESTOMA[1], _alto(*ESTOMA) + 0.05, 0.7),
        "gota": lug("Gota de agua", ESTOMA[0], ESTOMA[1], _alto(*ESTOMA) + 0.4, 0.5),
        "espora": lug("Espora", ESPORA[0], ESPORA[1], _alto(*ESPORA) + 0.12, 0.6),
        "lesion": lug("Manchas", -0.9, 0.75, _alto(-0.9, 0.75) + 0.05, 0.7),
        "punta": lug("Punta de la hoja", 5.2, 0.0, _alto(5.2, 0), 0.3),
        "base": lug("Pecíolo", -6.6, 0.0, HP + 0.15, 0.3),
    }
    if r["rama"]:
        lu["bandola"] = lug("Bandola", bandola_a(-2.2), -2.2, bandola_h(-2.2) + 0.1, 0.4)
        if r["cerezas"]:
            lu["cerezas"] = lug("Cerezas verdes", bandola_a(NUDO_CEREZAS), NUDO_CEREZAS, bandola_h(NUDO_CEREZAS) + 0.2, 0.4)
        if r["vecinas"] >= 1:
            a, b, h = vecina_centro(0)
            lu["vecina"] = lug("Hoja vecina con roya vieja", a, b, h, 0.6)
        if r["sana"]:
            a, b, h = vecina_centro(1)
            lu["hoja-sana"] = lug("Hoja sana", a, b, h, 0.6)
    elif r["sana"]:
        lu["hoja-sana"] = lug("Hoja sana", SANA[0], SANA[1], HP + 0.4 * SANA[2], 0.6)
    r["_lugares"] = lu
    return r


def centro(pz, G):
    return pz["x"], pz["y"]
