"""Evento «mapear»: lo que le pasa al mapa de un dato (pieza mapadato) o al de una ubicación (pieza ubicacion: solo encender). Resuelto: {pieza, accion, unidades: [ids en el
orden en que entran], orden, km}. `peores: N` / `mejores: N` se vuelven la lista de esas unidades por puesto."""
from maqueta_tipos import mapadato as MD


def _pieza(e, X, que):
    pz = X.por_id.get(e["pieza"]) or next((p for p in X.piezas if p["id"] == e["pieza"]), None)
    if not pz or pz.get("tipo") not in ("mapadato", "ubicacion"):
        raise X.m3.Falla("M3D2", "%s: «%s» no es una pieza mapadato ni ubicacion" % (que, e["pieza"]))
    if pz["tipo"] == "ubicacion" and e.get("accion") not in ("encender", "restaurar"):
        raise X.m3.Falla("M3D2", "%s: en una pieza ubicacion, mapear solo enciende su departamento (accion encender) o restaura" % que)
    return pz


def resolver(e, X, que):
    pz = _pieza(e, X, que)
    U = pz["unidades"]
    if sum(1 for k in ("unidades", "peores", "mejores") if e.get(k) is not None) > 1:
        raise X.m3.Falla("M3D2", "%s: lleva `unidades`, `peores` o `mejores`, uno solo" % que)
    if e.get("peores") is not None:
        ids = [u["id"] for u in sorted(U, key=lambda u: (u["puesto"], u["id"]))[:e["peores"]]]
    elif e.get("mejores") is not None:
        ids = [u["id"] for u in sorted(U, key=lambda u: (-u["puesto"], u["id"]))[:e["mejores"]]]
    elif e.get("unidades"):
        ids = []
        for k in e["unidades"]:
            u = MD.unidad(pz, k)
            if not u:
                raise X.m3.Falla("M3D2", "%s: «%s» no es una unidad de «%s» (ids: %s…)" % (que, k, pz["id"], ", ".join(x["id"] for x in U[:6])))
            ids.append(u["id"])
    else:
        ids = [u["id"] for u in U]
    if e["accion"] == "cambio" and any(u.get("cambio") is None for u in U):
        raise X.m3.Falla("M3D2", "%s: accion cambio necesita `antes` en la pieza «%s» (el año anterior de la misma serie)" % (que, pz["id"]))
    orden = e["orden"]
    por = {u["id"]: u for u in U}
    if orden == "peor-al-final":
        ids.sort(key=lambda i: (-por[i]["puesto"], i))
    elif orden == "peor-primero":
        ids.sort(key=lambda i: (por[i]["puesto"], i))
    elif orden == "oeste-este":
        ids.sort(key=lambda i: por[i]["rx"])
    elif orden == "norte-sur":
        ids.sort(key=lambda i: -por[i]["ry"])
    return {"pieza": e["pieza"], "accion": e["accion"], "unidades": ids, "orden": orden, "km": e["km"]}


def _puntos(e, G):
    pz = G["por_id"][e["pieza"]]
    por = {u["id"]: u for u in pz["unidades"]}
    return [(por[i]["rx"], por[i]["ry"]) for i in e["unidades"] if i in por]


def puntos(e, u, G):
    P = _puntos(e, G)
    if not P:
        return []
    if e["accion"] in ("pintar", "cambio", "mostrar") and len(P) > 1 and e.get("orden") != "juntos":
        return [P[min(len(P) - 1, int(u * len(P)))]]
    return P


def origen(e, G):
    P = _puntos(e, G)
    return P[0] if P else None
