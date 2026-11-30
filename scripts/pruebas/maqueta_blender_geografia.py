#!/usr/bin/env python3
"""Pruebas sin Blender ni render de lo que el motor Blender dibuja desde el 2026-11-28 (scripts/maqueta3d.py,
scripts/maqueta_tramos.py): la geografía del set (rios, lagos, carreteras, volcanes) y las anotaciones (pulso, medida,
etiqueta) pasan los gates en `papel`, `diorama` y `arquitecto`; lo que se mueve sigue fuera (M3D2); `mundo_placa` trae
la cámara de cada cuadro y el suelo bajo las anclas; y en un video con tramos de estilos distintos la tinta de la capa
sigue al estilo del mundo que se ve (`tinta_ventanas`). Y lo de m192, también sin Blender: la base del diorama
(`maqueta3d.base_diorama`: cámara cercana, lejana y fuera del set), la variable `--subs-no` solo en los estilos con
`capa.sub_no`, la ventana fina de `papel` (`maqueta_blender.ventana_fina`: la misma con un cuadro suelto que con todo el
tramo) y `falla.suelo` en los tres estilos de Blender. Salida: 0 ok · 1 falla."""
import argparse
import copy
import inspect
import os
import re
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M  # noqa: E402
import maqueta_tramos as T  # noqa: E402
import maqueta_blender as MB  # noqa: E402  (se importa sin bpy: Blender solo hace falta dentro de main)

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
    m192(mt, otro)
    print("\n%d falla(s)" % len(FALLAS))
    return 1 if FALLAS else 0


def cerca(estilo, mira="los-amates"):
    """El fixture con la cámara de 60 a 20 km de un lugar (un plano cercano, como el de un diorama)."""
    m = M.cargar_json(M.FIXTURE)
    m["estilo"] = estilo
    m["camara"] = [{"t": 0.0, "mira": mira, "dist_km": 60, "azimut": 0, "elevacion": 40}, {"t": 6.0, "mira": mira, "dist_km": 20, "azimut": 15, "elevacion": 34}]
    m["marcas"] = m["marcas"][:1]
    return m


def m192(mt, otro):
    E = M.catalogo_estilos()
    blender = [k for k, e in E.items() if e["motor"] == "blender"]
    # --- la base del diorama
    def base(m, formato="9:16"):
        R = M.resolver(m, formato)
        return R, M.base_diorama(R["_set"], R["camara"], R["marcas"], R["blender"], R["zona"]["W"] / R["zona"]["H"])
    R, B = base(cerca("diorama"))
    S, BL = R["_set"], R["blender"]
    x0, y0, x1, y1 = B["caja"]
    c0 = R["camara"][0]
    ok(B["origen"] == "camara" and x1 - x0 < 150 and y1 - y0 < 150, "base del diorama, cámara a 20–60 km: sale de la cámara y es chica (%d × %d km)" % (x1 - x0, y1 - y0))
    ok(x0 < c0["x"] < x1 and y0 < c0["y"] < y1 and all(x0 <= k["x"] <= x1 and y0 <= k["y"] <= y1 for k in R["marcas"]), "base del diorama: lo que mira la cámara y las marcas caen dentro")
    ok(S.x0 <= x0 and x1 <= S.x1 and S.y0 <= y0 and y1 <= S.y1, "base del diorama: recortada al set")
    i0, j0, i1, j1 = B["celdas"]
    ok(abs(x0 - (S.x0 + (i0 + 0.5) * S.cx)) < 1e-2 and abs(y1 - (S.y1 - (j0 + 0.5) * S.cy)) < 1e-2 and i1 - i0 >= 8 and j1 - j0 >= 8, "base del diorama: ajustada a celdas del relieve")
    ok(6.0 <= B["grosor_km"] <= float(BL["base_grosor_km"]) and abs(B["grosor_km"] - max(6.0, 0.1 * max(x1 - x0, y1 - y0))) < 0.01, "base del diorama: el canto es 0.1 × el lado (%.1f km), entre 6 y %g" % (B["grosor_km"], BL["base_grosor_km"]))
    ok(base(cerca("diorama"), "4:5")[1] == B, "base del diorama: la misma en 9:16 y en 4:5 (el formato más ancho)")
    m = M.cargar_json(M.FIXTURE); m["estilo"] = "diorama"
    R2, B2 = base(m)
    fr = [S.xy(p[0], p[1]) for an in S.frontera for p in an]
    F = (min(p[0] for p in fr), min(p[1] for p in fr), max(p[0] for p in fr), max(p[1] for p in fr))
    mg = float(BL["base_margen_km"])
    ok(B2["origen"] == "pais" and all(abs(a - b) <= 1.5 for a, b in zip(B2["caja"], (F[0] - mg, F[1] - mg, F[2] + mg, F[3] + mg))), "base del diorama, cámara lejana: la caja de la frontera más %g km (y no la del relieve)" % mg)
    ok(B2["caja"][2] - B2["caja"][0] < 0.6 * (S.x1 - S.x0), "base del diorama, cámara lejana: no es el set entero")
    esquina = [S.caja_geo["lon_max"] - 0.25, S.caja_geo["lat_min"] + 0.25]      # dentro del set y lejos del país
    R3, B3 = base(cerca("diorama", esquina))
    dentro_set = lambda B: S.x0 <= B["caja"][0] < B["caja"][2] <= S.x1 and S.y0 <= B["caja"][1] < B["caja"][3] <= S.y1 and B["celdas"][2] - B["celdas"][0] >= 8 and B["celdas"][3] - B["celdas"][1] >= 8
    ok(B3["origen"] == "camara" and dentro_set(B3) and B3["caja"][0] < R3["camara"][0]["x"] < B3["caja"][2], "base del diorama, cámara fuera del país (una esquina del set): sale de la cámara, recortada al set")
    fuera = [dict(k, x=S.x1 + 300.0, y=S.y0 - 200.0) for k in R["camara"]]          # ni siquiera en el set: la función pura no se cae
    B4 = M.base_diorama(S, fuera, [], BL, 0.5625)
    ok(dentro_set(B4), "base del diorama, cámara fuera del set: una base dentro del set y no vacía (%d × %d celdas)" % (B4["celdas"][2] - B4["celdas"][0], B4["celdas"][3] - B4["celdas"][1]))
    m5 = M.cargar_json(M.FIXTURE); m5["estilo"] = "diorama"
    m5["marcas"].append({"t": 9.5, "hasta": 10.5, "lugar": esquina, "texto": "Lejos"})
    av = []
    M.resolver(m5, "9:16", av)
    ok(any("base del diorama" in x and "«Lejos»" in x and "fuera de ella" in x for x in av), "base del diorama: una marca fuera de la caja del país avisa (la misma cuenta que la malla)")
    # --- la huella de la cámara es la inversa del proyector
    c = M.camara_en(R["camara"], 2.0)
    Z = R["zona"]
    sube = Z["H"] / 2 - Z["centro_y"]
    pr = M.proyector(c, Z["W"], Z["H"], sube)
    h = M.huella_camara(c, Z["W"] / Z["H"], -1 - 2 * sube / Z["H"], 1 - 2 * sube / Z["H"], 1.0, n=3)
    px = [pr(x, y, c["alt"]) for x, y in h]
    esperado = [(i * Z["W"] / 2, Z["H"] - j * Z["H"] / 2) for j in range(3) for i in range(3)]
    ok(all(q and abs(q[0] - e[0]) < 0.5 and abs(q[1] - e[1]) < 0.5 for q, e in zip(px, esperado)), "huella_camara: sus rayos vuelven a las esquinas del cuadro con `proyector`")
    # --- la ventana fina de `papel`
    V = MB.ventana_fina(M.resolver(dict(M.cargar_json(M.FIXTURE), estilo="papel"), "9:16"))
    Rp = M.resolver(dict(M.cargar_json(M.FIXTURE), estilo="papel"), "9:16")
    ok(bool(V) and V == MB.ventana_fina(Rp) and V["k"] in (2, 4, 8), "ventana fina: el fixture en papel (cámara a 170 km) la tiene, y es la misma cada vez (K %s)" % (V or {}).get("k"))
    ok(list(inspect.signature(MB.ventana_fina).parameters) == ["R"] and "ventana_fina(R)" in inspect.getsource(MB.main),
       "ventana fina: sale solo de la maqueta resuelta (todo el tramo), no de los cuadros pedidos: un cuadro suelto ve la misma malla")
    if V:
        c5 = M.camara_en(Rp["camara"], 5.0)
        ok(V["caja"][0] < c5["x"] < V["caja"][2] and V["caja"][1] < c5["y"] < V["caja"][3], "ventana fina: lo que mira la cámara de cerca cae dentro")
        Sp, F = Rp["_set"], Rp["blender"]["fino"]
        ok(abs(V["caja"][0] - (Sp.x0 + (V["celdas"][0] + 0.5) * Sp.cx)) < 1e-2 and 0 <= V["celdas"][0] < V["celdas"][2] <= Sp.relieve["ancho"] - 1, "ventana fina: sus orillas son vértices de la malla gruesa")
        ok(((V["celdas"][2] - V["celdas"][0]) * V["k"] + 1) * ((V["celdas"][3] - V["celdas"][1]) * V["k"] + 1) <= F["max_vertices"] or V["k"] == 2, "ventana fina: cabe en `max_vertices`")
        ok(V["dist_min_km"] < F["desde_km"], "ventana fina: solo si la cámara baja de `desde_km` (%g < %g)" % (V["dist_min_km"], F["desde_km"]))
    lejos = M.cargar_json(M.FIXTURE); lejos["estilo"] = "papel"
    for k in lejos["camara"]:
        k["dist_km"] = max(k["dist_km"], 260)
    ok(MB.ventana_fina(M.resolver(lejos, "9:16")) is None, "ventana fina: con la cámara siempre a 250 km o más no hay ventana (la malla de siempre)")
    ok(all(MB.ventana_fina(M.resolver(dict(M.cargar_json(M.FIXTURE), estilo=e), "9:16")) is None for e in ("diorama", "arquitecto", "noche")), "ventana fina: solo en el relieve de capas (papel)")
    ok(MB.ventana_fina(M.resolver(cerca("papel"), "4:5"))["k"] == 8, "ventana fina: a 20 km K llega a su tope (8)")
    # --- el halo de la ruptura: las variables de three.js en los estilos de Blender
    ok(all(float(E[k]["cfg"]["falla"].get("suelo", 0)) > 0 and float(E[k]["cfg"]["falla"].get("suelo_km", 0)) > 0 for k in blender), "halo de la ruptura: `falla.suelo` y `suelo_km` en los estilos de Blender (%s)" % ", ".join(blender))
    # --- subtítulos sobre fondos claros: --subs-no solo si el estilo define `capa.sub_no`
    css = open(os.path.join(M.MOTOR, "capa.css"), encoding="utf-8").read()
    ok("opacity: var(--subs-no, .38)" in css, "capa.css: las palabras no dichas usan --subs-no y, sin ella, .38")
    ok(all(E[k]["capa"].get("sub_no") is not None for k in blender) and all(e["capa"].get("sub_no") is None for e in E.values() if e["motor"] == "three"), "estilos: `capa.sub_no` en los de Blender y en ninguno de three")
    with tempfile.TemporaryDirectory() as tmp:
        def raiz(estilo):
            d = os.path.join(tmp, estilo)
            os.makedirs(d)
            M.escribir_proyecto(dict(M.cargar_json(M.FIXTURE), estilo=estilo), "9:16", d, [0] if E[estilo]["motor"] == "blender" else None)
            return re.search(r":root \{[^}]*\}", open(os.path.join(d, "index.html"), encoding="utf-8").read()).group(0)
        ok(all("--subs-no: %s;" % E[k]["capa"]["sub_no"] in raiz(k) for k in blender), "proyecto: --subs-no en :root con un estilo de Blender")
        ok("--subs-no" not in raiz("noche") and "--subs-no" not in raiz("color"), "proyecto: sin --subs-no con un estilo de three (queda el .38)")
    if otro:
        m2 = copy.deepcopy(mt)
        m2["mundos"][otro[0]]["estilo"] = "papel"
        tv = M.resolver(T.capa_global(m2), "9:16")["capa"]["tinta_ventanas"]
        ok(bool(tv) and all(v["vars"].get("subs-no") == E["papel"]["capa"]["sub_no"] for v in tv), "tramos: la ventana de un mundo en papel sube --subs-no")
        m3 = dict(M.cargar_json(M.FIXTURE), estilo="papel")     # la capa en papel y una ventana de un mundo de three
        m3["capa"] = dict(m3["capa"], tinta_ventanas=[[1.0, 2.0, "noche"]])
        tv3 = M.resolver(m3, "9:16")["capa"]["tinta_ventanas"]
        ok(len(tv3) == 1 and tv3[0]["vars"].get("subs-no") == 0.38, "tramos: con la capa en papel, la ventana de un mundo de three devuelve --subs-no a .38")
        m4 = copy.deepcopy(mt)
        m4["mundos"][otro[0]]["estilo"] = "color" if (mt["mundos"][otro[0]].get("estilo") or mt.get("estilo")) != "color" else "noche"
        ok(all("subs-no" not in v["vars"] for v in M.resolver(T.capa_global(m4), "9:16")["capa"]["tinta_ventanas"]), "tramos: entre estilos de three, las ventanas de tinta no llevan --subs-no")


if __name__ == "__main__":
    sys.exit(main())
