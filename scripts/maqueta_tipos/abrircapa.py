"""Evento «abrircapa»: el corte de una `callecorte` se abre por CAPAS con la voz. Delante de la cara del corte van dos
láminas de tierra (agua, bajo el asfalto; colector, más honda); al abrir, la lámina de la capa se despega y se corre a lo
largo de la calle hasta salir del bloque, y la capa queda en el acento un momento (el `elemento` de la pieza). Los cables
van arriba, sin tierra: se abren solo en el acento. `todo` abre las dos láminas y aviva las tres capas. Con modo cerrar,
la lámina vuelve. Esquema: el orden y la hondura de las capas son convención de la pieza, no dato.

La geometría es la de la pieza (scripts/maqueta_tipos/callecorte.py: VC, D, geo); el módulo
(video/maqueta/eventos/abrircapa.js) la lleva al mundo con el mismo centro, `rumbo` y `tamano`.
Resuelto: {pieza, x, y, rumbo, tamano, largo_m, postes, casas, abierto, semilla, capa, modo, acento, queda, foco [x, y]}.
"""

from maqueta_tipos import callecorte as CC

CAPAS = ("cables", "agua", "colector", "todo")
MODOS = ("abrir", "cerrar")
# el lugar de la pieza donde pasa cada capa (para los gates de dónde pasa)
LUGAR = {"cables": "cables", "agua": "tubo-agua", "colector": "colector", "todo": "calle"}


def resolver(e, X, que):
    pid = e["pieza"]
    pz = X.por_id.get(pid)
    if not pz:
        raise X.m3.Falla("M3D2", "%s: la pieza «%s» no está en mundo.piezas (abrircapa abre el corte de esa callecorte)" % (que, pid))
    if pz.get("tipo") not in (None, "callecorte"):
        raise X.m3.Falla("M3D2", "%s: «%s» es %s; abrircapa necesita una callecorte" % (que, pid, pz.get("tipo")))
    capa = str(e.get("capa", ""))
    if capa not in CAPAS:
        raise X.m3.Falla("M3D2", "%s: `capa` es una de %s" % (que, ", ".join(CAPAS)))
    modo = str(e.get("modo", "abrir"))
    if modo not in MODOS:
        raise X.m3.Falla("M3D2", "%s: `modo` es abrir o cerrar" % que)
    if capa == "cables" and modo == "cerrar":
        X.avisos.append("%s: los cables no llevan lámina (van arriba): cerrar cables no mueve nada" % que)
    abierto = float(pz.get("abierto", 0) or 0)
    if abierto > 0.001 and capa != "cables":
        X.avisos.append("%s: «%s» tiene abierto = %.2f: con abrircapa mandan las láminas (la capa que se abre empieza tapada)" % (que, pid, abierto))
    lug = (pz.get("_lugares") or {}).get(LUGAR[capa]) or {}
    foco = [lug.get("x", pz["x"]), lug.get("y", pz["y"])]
    return {"pieza": pid, "x": pz["x"], "y": pz["y"], "rumbo": float(pz.get("rumbo", 0)), "tamano": float(pz.get("tamano", 1)),
            "largo_m": float(pz.get("largo_m", 120)), "postes": int(pz.get("postes", 4)), "casas": int(pz.get("casas", 8)),
            "abierto": abierto, "semilla": int(pz.get("semilla", 1)), "capa": capa, "modo": modo,
            "acento": bool(e.get("acento", True)), "queda": bool(e.get("queda", True)),
            "foco": [round(foco[0], 2), round(foco[1], 2)]}


def puntos(e, u, G):
    """Donde pasa: la capa que se abre."""
    return [tuple(e["foco"])]


def origen(e, G):
    return tuple(e["foco"])
