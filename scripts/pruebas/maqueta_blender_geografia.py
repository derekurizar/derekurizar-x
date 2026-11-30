#!/usr/bin/env python3
"""Pruebas sin Blender ni render de lo que el motor Blender dibuja desde el 2026-11-28 (scripts/maqueta3d.py,
scripts/maqueta_tramos.py): la geografía del set (rios, lagos, carreteras, volcanes) y las anotaciones (pulso, medida,
etiqueta) pasan los gates en `papel`, `diorama` y `arquitecto`; lo que se mueve sigue fuera (M3D2); `mundo_placa` trae
la cámara de cada cuadro y el suelo bajo las anclas; y en un video con tramos de estilos distintos la tinta de la capa
sigue al estilo del mundo que se ve (`tinta_ventanas`). Salida: 0 ok · 1 falla."""
import argparse
import copy
import os
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M  # noqa: E402
import maqueta_tramos as T  # noqa: E402

FALLAS = []


def ok(cond, que):
    print(("ok    " if cond else "FALLA ") + que)
    if not cond:
        FALLAS.append(que)


def base(estilo):
    m = M.cargar_json(M.FIXTURE)
    m["estilo"] = estilo
    m["mundo"]["piezas"] += [{"id": "rios", "tipo": "rios", "hasta_orden": 2}, {"id": "lagos", "tipo": "lagos", "orilla": True},
                             {"id": "carreteras", "tipo": "carreteras", "clase": "troncal"},
                             {"id": "volcanes", "tipo": "volcanes", "lugares": [[-90.743, 14.465], [-90.88, 14.473]], "radio_km": 5}]
    m["anotaciones"] = [{"t": 7.2, "hasta": 9.4, "tipo": "pulso", "sobre": ["guatemala"], "radio_m": 6000},
                        {"t": 7.2, "hasta": 9.4, "tipo": "etiqueta", "sigue": "guatemala", "texto": "Aquí"},
                        {"t": 2.0, "hasta": 5.4, "tipo": "medida", "en": "los-amates", "radio_m": 30000, "rotulo": "30 km"}]
    return m


def main():
    argparse.ArgumentParser(description=__doc__.split("\n")[0]).parse_args()
    V = M.vocabulario()
    for t in ("rios", "lagos", "carreteras", "volcanes", "pulso", "medida", "etiqueta", "reloj"):
        ok("blender" in V[t]["motores"], "catálogo: «%s» se dibuja con el motor blender" % t)
    ok("blender" not in V["actor"]["motores"] and "blender" not in V["cumbres"]["motores"], "catálogo: lo que se mueve y los eventos a medida siguen solo en three")
    for est in ("papel", "diorama", "arquitecto"):
        fallas, _ = M.revisar_m(base(est), ["9:16", "4:5"])
        ok(not fallas, "gates: geografía y anotaciones en `%s`%s" % (est, "" if not fallas else " → %s" % fallas[:2]))
    m = base("papel")
    m["eventos"].append({"t": 8.0, "dur": 1.0, "tipo": "cumbres", "pieza": "volcanes"})
    fallas, _ = M.revisar_m(m, ["9:16"])
    ok(any(str(f).startswith("M3D2") for f in fallas), "gates: el evento `cumbres` en un estilo de Blender falla con M3D2")
    R = M.resolver(base("papel"), "9:16")
    S = R["_set"]
    P = M.mundo_placa(R, S)
    n = int(round(R["dur"] * R["fps"])) + 1
    ok(len(P["cam"]) == n and all(len(c) == 8 for c in P["cam"]), "mundo_placa: una cámara de 8 valores por cuadro (%d)" % n)
    G = P["suelo"]
    ok(bool(G) and len(G["z"]) == G["nx"] * G["ny"], "mundo_placa: rejilla del suelo bajo las anclas")
    x, y = R["anotaciones"][0]["sobre"][0]["x"], R["anotaciones"][0]["sobre"][0]["y"]
    i, j = int(round((x - G["x0"]) / G["dx"])), int(round((y - G["y0"]) / G["dy"]))
    ok(abs(G["z"][j * G["nx"] + i] - S.suelo(G["x0"] + i * G["dx"], G["y0"] + j * G["dy"])) < 1e-3, "mundo_placa: la rejilla es el suelo de las marcas")
    # la proyección de placa.js repite `proyector`: aquí, que la cámara guardada reproduce la de `camara_en`
    c = M.camara_en(R["camara"], 100 / R["fps"])
    ok(all(abs(P["cam"][100][k] - c[q]) < 1e-3 for k, q in enumerate(("dist", "azimut", "elevacion", "fov", "x", "y", "alt"))), "mundo_placa: la cámara del cuadro 100 es la de camara_en")
    # tramos de estilos distintos: la tinta de la capa sigue al estilo del mundo que se ve
    mt = M.cargar_json(os.path.join(os.path.dirname(M.FIXTURE), "tramos.json"))
    pais = [k for k, v in mt["mundos"].items() if (v.get("escala") or "pais") == "pais"]
    primero = mt["tramos"][0]["mundo"]
    otro = [k for k in pais if k != primero]
    if otro:
        m2 = copy.deepcopy(mt)
        m2["mundos"][otro[0]]["estilo"] = "papel"
        g = T.capa_global(m2)
        tv = g["capa"]["tinta_ventanas"]
        esperadas = [[tr["desde"], tr["hasta"], "papel"] for tr in m2["tramos"] if tr["mundo"] == otro[0]]
        ok(tv == esperadas and len(tv) > 0, "tramos: `tinta_ventanas` cubre los tramos del mundo en papel")
        Rg = M.resolver(g, "9:16")
        v = Rg["capa"]["tinta_ventanas"][0]["vars"]
        ok(v["ink"] != Rg["capa_col"]["ink"], "tramos: en esa ventana la tinta es la del estilo papel (%s ≠ %s)" % (v["ink"], Rg["capa_col"]["ink"]))
        ok(T.capa_global(mt)["capa"]["tinta_ventanas"] == [], "tramos: con un solo estilo no hay ventanas de tinta")
    else:
        ok(False, "tramos: el fixture de tramos no tiene un mundo `pais` que no sea el primero")
    print("\n%d falla(s)" % len(FALLAS))
    return 1 if FALLAS else 0


if __name__ == "__main__":
    sys.exit(main())
