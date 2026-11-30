"""Pieza «islasred»: una red regional GENÉRICA a oscuras, en esquema, para contar el arranque en negro por islas. METROS ×
`tamano`, centrada en `lugar` y girada por `rumbo` (u: hacia rumbo; v: a su izquierda).

El plano (u, v) en metros antes de `tamano` (el mismo de video/maqueta/piezas/islasred.js: si allá cambia, cambia aquí):
- la central grande al centro abajo (0, −310), con su línea hacia la central a;
- isla a: central (−430, −70) y su pueblo (−640, −320); isla b: central (0, 190) y pueblo (250, 340); isla c: central
  (430, −70) y pueblo (640, −320). Con `islas` = 2, solo a y b.
- enlaces entre islas vecinas: a–b y b–c (de patio a patio, en torres).
Nada afirma una red real: ni dónde están las centrales, ni cuántas islas, ni su forma.

La pieza PUBLICA `_lugares` (también «<id>.<lugar>»): central-a/b/c, pueblo-a/b/c, salud-a/b/c (el centro de salud de cada
pueblo), linea-a/b/c (a media línea de cada central a su pueblo), enlace-ab, enlace-bc (a medio enlace) y, con
`central_grande`, central-grande y linea-grande.
Resuelta: {x, y, rumbo, tamano, islas, casas_por_pueblo, central_grande, apagado, encendidos, semilla, usa}."""
import math

CENTRAL = {"a": (-430.0, -70.0), "b": (0.0, 190.0), "c": (430.0, -70.0)}
PUEBLO = {"a": (-640.0, -320.0), "b": (250.0, 340.0), "c": (640.0, -320.0)}
GRANDE = (0.0, -310.0)
# el centro de salud (su manzana) desde el centro del pueblo: en el cuadrante OPUESTO a la línea que llega de su central,
# para que su marca y la línea iluminada no se crucen en pantalla
SALUD = {"a": (-42.0, -42.0), "b": (42.0, 42.0), "c": (42.0, -42.0)}
CLAVES = ("central-a", "central-b", "central-c", "pueblo-a", "pueblo-b", "pueblo-c", "linea-a", "linea-b", "linea-c",
          "enlace-ab", "enlace-bc", "central-grande", "linea-grande")


def plano(islas, grande):
    """{lugar: (nombre, u, v, peso)} de lo que existe con estos parámetros."""
    ids = "abc"[:islas]
    lug = {}
    for i in ids:
        cu, cv = CENTRAL[i]
        pu, pv = PUEBLO[i]
        lug["central-" + i] = ("Central %s" % i.upper(), cu, cv, 0.8)
        lug["pueblo-" + i] = ("Pueblo %s" % i.upper(), pu, pv, 0.7)
        lug["salud-" + i] = ("Centro de salud %s" % i.upper(), pu + SALUD[i][0], pv + SALUD[i][1], 0.5)
        lug["linea-" + i] = ("Línea %s" % i.upper(), (cu + pu) / 2, (cv + pv) / 2, 0.4)
    for a, b in (("a", "b"), ("b", "c")):
        if a in ids and b in ids:
            (au, av), (bu, bv) = CENTRAL[a], CENTRAL[b]
            lug["enlace-" + a + b] = ("Enlace %s–%s" % (a.upper(), b.upper()), (au + bu) / 2, (av + bv) / 2, 0.5)
    if grande:
        lug["central-grande"] = ("Central grande", GRANDE[0], GRANDE[1], 0.9)
        au, av = CENTRAL["a"]
        lug["linea-grande"] = ("Línea a la central grande", (au + GRANDE[0]) / 2, (av + GRANDE[1]) / 2, 0.4)
    return lug


def resolver(p, X, que):
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "islas": int(p["islas"]), "casas_por_pueblo": int(p["casas_por_pueblo"]),
         "central_grande": bool(p["central_grande"]), "apagado": bool(p["apagado"]), "semilla": int(p["semilla"])}
    lug = plano(r["islas"], r["central_grande"])
    enc = []
    for k in p.get("encendidos") or []:
        if k not in CLAVES:
            X.avisos.append("%s: encendidos: «%s» no es una parte de la red (%s)" % (que, k, ", ".join(CLAVES)))
        elif k not in lug:
            X.avisos.append("%s: encendidos: «%s» no existe con islas = %d%s" % (que, k, r["islas"], "" if r["central_grande"] else " y sin central grande"))
        else:
            enc.append(k)
    r["encendidos"] = enc
    r["usa"] = ["arbol"]
    a = math.radians(r["rumbo"])
    ux, uy, K = math.cos(a), math.sin(a), r["tamano"] / um
    r["_lugares"] = {}
    for k, (nom, u, v, peso) in lug.items():
        r["_lugares"][k] = {"nombre": nom, "x": round(l["x"] + (u * ux - v * uy) * K, 3),
                            "y": round(l["y"] + (u * uy + v * ux) * K, 3), "peso": peso}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (a lo largo de `rumbo`), medio ancho (m) y el rumbo en radianes: de pueblo a pueblo y de la central
    grande al pueblo b."""
    k = pz.get("tamano", 1)
    return 720 * k, 400 * k, math.radians(pz.get("rumbo", 0))
