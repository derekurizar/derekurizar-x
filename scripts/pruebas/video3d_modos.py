#!/usr/bin/env python3
"""Pruebas sin red ni render de los modos pueblo y relieve de /video-3d (scripts/video3d_modos.py): la forma del dato
elige la escena, el reparto de cada 100 suma 100 exacto, y los gates PB y RL detienen un número que no sale de una
cifra verificada. Datos sintéticos (no son cifras reales). Salida: 0 ok · 1 falla."""
import json
import os
import shutil
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import video3d_modos as M  # noqa: E402

BASE = os.path.join(RAIZ, "sesiones", "_prueba_modos")
FALLAS = []


def ok(cond, que):
    print(("ok    " if cond else "FALLA ") + que)
    if not cond:
        FALLAS.append(que)


def cifra(i, v, unidad, **kw):
    c = {"id": "c%02d" % i, "valor": v, "valor_final": v, "unidad": unidad, "veredicto": "verificada", "url": "https://ejemplo.gt", "cita": str(v), "anio": 2023}
    c.update(kw)
    return c


def trabajo(nombre, cifras):
    t = os.path.join(BASE, nombre)
    os.makedirs(os.path.join(t, "base"), exist_ok=True)
    with open(os.path.join(t, "base", "datos.json"), "w", encoding="utf-8") as f:
        json.dump({"cifras": cifras}, f)
    return t


def main():
    shutil.rmtree(BASE, ignore_errors=True)
    D = M.divisiones()
    # ---- relieve: 22 departamentos (por nombre y por código), el país, y la misma serie de otro año
    deps = D["departamentos"]
    cs = [cifra(i, 10.0 + i, "%", serie="s-2023", clave=(d["nombre"] if i % 2 else d["id"])) for i, d in enumerate(deps)]
    cs.append(cifra(50, 20.5, "%", serie="s-2023", clave="nacional"))
    cs += [cifra(60 + i, 12.0 + i * 0.5, "%", serie="s-2014", clave=d["id"], anio=2014) for i, d in enumerate(deps)]
    t = trabajo("relieve", cs)
    F, A = M.forma(t, "relieve")
    ok(F is not None and {e["id"] for e in F["escenas"]} >= {"R1", "R2", "R3", "R4", "R5"}, "relieve: 22 + país + otro año → R1–R5")
    m = next(x for x in F["mapas"] if x["serie"] == "s-2023")
    ok(m["nivel"] == "departamento" and len(m["valores"]) == 22, "relieve: los 22 por nombre o por código")
    g = {"mundo": {"piezas": [{"id": "mapa", "tipo": "mapadato", "valores": m["valores"]}]}, "escenas": []}
    ok(M.gates(g, t, "relieve")[0] == [], "RL2: los valores verificados pasan")
    malo = dict(m["valores"], gt16=99.9)
    g2 = {"mundo": {"piezas": [{"id": "mapa", "tipo": "mapadato", "valores": malo}]}, "escenas": []}
    ok(any(f.startswith("RL2") for f in M.gates(g2, t, "relieve")[0]), "RL2: un valor cambiado falla")
    g3 = {"mundo": {"piezas": [{"id": "mapa", "tipo": "mapadato", "valores": m["valores"]}]},
          "escenas": [{"n": 2, "anotaciones": [{"tipo": "etiqueta", "sigue": "mapa.gt13", "texto": "Alta Verapaz"}]}]}
    ok(any(f.startswith("RL4") for f in M.gates(g3, t, "relieve")[0]), "RL4: «Alta Verapaz» pegado a Huehuetenango falla")
    # ---- RL5–RL6 (2026-12-07): los 8 de cada extremo nombrados y ≥ 2 razones verificadas por lado
    ex = m["extremos"]
    ok(ex["k"] == 8 and len(ex["arriba"]) == 8 and len(ex["abajo"]) == 8, "RL5: los 8 de arriba y los 8 de abajo")
    ok(any("RL5" in f for f in M.gates(g, t, "relieve")[1]), "RL5: en un TRABAJO sin fecha (viejo) es aviso")
    with open(os.path.join(t, "video3d.json"), "w", encoding="utf-8") as f:
        json.dump({"fecha": "2026-12-07", "modo": "relieve"}, f)
    fa = M.gates(g, t, "relieve")[0]
    ok(any(f.startswith("RL5") for f in fa) and any(f.startswith("RL6") for f in fa), "RL5–RL6: sin extremos ni razones falla")
    hs = [{"id": "r%d" % i, "estado": "una_fuente", "razon": lado} for i, lado in enumerate(["arriba", "arriba", "abajo", "abajo"])]
    with open(os.path.join(t, "verificacion_r.json"), "w", encoding="utf-8") as f:
        json.dump({"hechos": hs}, f)
    voz = lambda us: " ".join(("el departamento de Guatemala" if u["id"] == "gt01" else u["nombre"]) for u in us)
    g4 = dict(g, escenas=[{"n": 3, "texto": voz(ex["arriba"]), "hechos": ["r0", "r1"]},
                          {"n": 4, "texto": voz(ex["abajo"]), "hechos": ["r2", "r3"]}])
    ok(not [f for f in M.gates(g4, t, "relieve")[0] if f[:3] in ("RL5", "RL6")], "RL5–RL6: 8 + 8 nombrados y 2 + 2 razones pasan")
    g4["escenas"][1]["hechos"] = ["r2"]
    ok(not [f for f in M.gates(g4, t, "relieve")[0] if f.startswith("RL6")], "RL6: una razón por lado basta")
    g4["escenas"][1]["hechos"] = []
    ok(any(f.startswith("RL6") for f in M.gates(g4, t, "relieve")[0]), "RL6: sin razón de abajo falla")
    # RL7: los 3 de cada punta con su valor en la voz y en `cifras`; los demás, aviso si su etiqueta no lo lleva
    fa, av = M.gates(g4, t, "relieve")
    ok(len([f for f in fa if f.startswith("RL7")]) == 6 and len([x for x in av if x.startswith("RL7")]) == 10, "RL7: 6 puntas fallan, 10 avisos")
    top = ex["arriba"][:3] + list(reversed(ex["abajo"]))[:3]
    g4["escenas"].append({"n": 5, "texto": " ".join("%s, %g." % (u["nombre"] if u["id"] != "gt01" else "el departamento de Guatemala", u["valor"]) for u in top),
                          "cifras": [{"valor": "%g" % u["valor"], "cifra": m["cifras"][u["id"]]} for u in top]})
    ok(not [f for f in M.gates(g4, t, "relieve")[0] if f.startswith("RL7")], "RL7: las 6 puntas dichas y en pantalla pasan")
    # ---- RL8–RL9 (usuario, 2026-12-16): la lista completa en cada caption · una escena de cerca (aviso)
    g4["caption"] = {"tiktok": "Solo el peor. #Guatemala"}
    g4["mundos"] = {"mapa": dict(g4.pop("mundo"), escala="pais")}
    fa, av = M.gates(g4, t, "relieve")
    ok(not [f for f in fa if f.startswith("RL8")] and not [x for x in av if x.startswith("RL9")], "RL8–RL9: en un TRABAJO anterior a LISTA_DESDE, nada")
    with open(os.path.join(t, "video3d.json"), "w", encoding="utf-8") as f:
        json.dump({"fecha": M.LISTA_DESDE, "modo": "relieve"}, f)
    fa, av = M.gates(g4, t, "relieve")
    ok(any(f.startswith("RL8 caption.tiktok") for f in fa), "RL8: un caption sin la lista falla")
    ok(any(x.startswith("RL9") for x in av), "RL9: un relieve solo de mapa avisa")
    lista = M.lista_caption(m)
    ok(len(lista) == 22 and lista[0].endswith(" %") and lista[0].startswith(m["ranking"][0]["nombre"] + ":"), "RL8: lista_caption da las 22 líneas, de mayor a menor")
    g4["caption"] = {"tiktok": "El dato.\n\n" + "\n".join(lista) + "\n\n#Guatemala", "instagram": "\n".join(lista[:21])}
    g4["mundos"]["aldea"] = {"escala": "esquema"}
    fa, av = M.gates(g4, t, "relieve")
    ok(not [f for f in fa if f.startswith("RL8 caption.tiktok")] and any(f.startswith("RL8 caption.instagram") and "1 de 22" in f for f in fa),
       "RL8: con las 22 pasa; con 21, falla la que falta")
    ok(not [x for x in av if x.startswith("RL9")], "RL9: con un mundo esquema, sin aviso")
    # ---- relieve por municipio: los 33 de Huehuetenango
    mus = [x for x in D["municipios"] if x["depto"] == "GT13"]
    t = trabajo("municipios", [cifra(i, 30.0 + i, "%", serie="m", clave=x["id"]) for i, x in enumerate(mus)])
    F, _ = M.forma(t, "relieve")
    ok(F and any(e["id"] == "R6" and e["departamento"] == "GT13" for e in F["escenas"]), "relieve: los 33 municipios de GT13 → R6")
    t = trabajo("municipios-incompleto", [cifra(i, 30.0 + i, "%", serie="m", clave=x["id"]) for i, x in enumerate(mus[:20])])
    ok(M.forma(t, "relieve")[0] is None, "relieve: municipios incompletos no hacen mapa")
    # ---- pueblo
    cs = [cifra(1, 56.0, "%", clave="nacional"),
          cifra(2, 41.6, "%", serie="idioma", clave="español"), cifra(3, 33.3, "%", serie="idioma", clave="k'iche'"),
          cifra(4, 25.1, "%", serie="idioma", clave="otros"),
          cifra(5, 22.0, "%", serie="area", clave="urbano"), cifra(6, 61.0, "%", serie="area", clave="rural"),
          cifra(7, 0.3, "%", clave="nacional"),
          cifra(8, 40.0, "%", dentro_de="c01")]
    t = trabajo("pueblo", cs)
    F, _ = M.forma(t, "pueblo")
    ids = {e["id"] for e in F["escenas"]}
    ok({"P1", "P2", "P3", "P5", "P6", "P10"} <= ids, "pueblo: proporción, partes, brecha, 1,000, dentro y tú (%s)" % sorted(ids))
    p2 = next(e for e in F["escenas"] if e["id"] == "P2")
    ok(sum(n for _, n in p2["grupos"]) == 100, "pueblo: el reparto suma 100 exacto (%s)" % p2["grupos"])
    ok(M.de_cada_100([("a", 33.3), ("b", 33.3), ("c", 33.4)]) == [("a", 33), ("b", 33), ("c", 34)], "resto mayor")
    g = {"mundo": {"piezas": [{"id": "pueblo", "tipo": "pueblo"}]},
         "escenas": [{"n": 1, "eventos": [{"tipo": "gente", "pieza": "pueblo", "accion": "marcar", "cuantos": 56}]},
                     {"n": 2, "eventos": [{"tipo": "gente", "pieza": "pueblo", "accion": "repartir", "grupos": ["%d:acento" % p2["grupos"][0][1], "%d:crema" % p2["grupos"][1][1], "%d:gris" % p2["grupos"][2][1]]}]}]}
    ok(M.gates(g, t, "pueblo")[0] == [], "PB3: 56 y el reparto verificado pasan")
    g["escenas"][0]["eventos"][0]["cuantos"] = 57
    ok(any(f.startswith("PB3") for f in M.gates(g, t, "pueblo")[0]), "PB3: 57 (no sale de una cifra) falla")
    ok(any(f.startswith("PB1") for f in M.gates({"mundo": {"piezas": []}, "escenas": []}, t, "pueblo")[0]), "PB1: sin pieza pueblo falla")
    # ---- PB5–PB6 (usuario, 2026-12-13): los grupos se separan y el pueblo no lleva foco; aviso en un TRABAJO viejo
    g["escenas"][0]["eventos"][0]["cuantos"] = 56
    ok(not [f for f in M.gates(g, t, "pueblo")[0] if f[:3] in ("PB5", "PB6")] and any("PB5" in a for a in M.gates(g, t, "pueblo")[1]),
       "PB5: sin separar, en un TRABAJO sin fecha (viejo) es aviso")
    with open(os.path.join(t, "video3d.json"), "w", encoding="utf-8") as f:
        json.dump({"fecha": M.SEPARAR_DESDE}, f)
    ok(any(f.startswith("PB5") for f in M.gates(g, t, "pueblo")[0]), "PB5: sin `separar: true` falla desde %s" % M.SEPARAR_DESDE)
    g["mundo"]["piezas"][0]["separar"] = True
    ok(M.gates(g, t, "pueblo")[0] == [], "PB5: con `separar: true` pasa")
    g["escenas"][0]["anotaciones"] = [{"tipo": "foco", "sobre": "pueblo.marcados"}]
    ok(any(f.startswith("PB6") for f in M.gates(g, t, "pueblo")[0]), "PB6: un `foco` en el pueblo falla")
    # la cuenta de los bloques (scripts/maqueta_tipos/pueblo.py, espejo de pueblo.js): el ancho de cada bloque es su cantidad
    sys.path.insert(0, os.path.join(RAIZ, "scripts", "maqueta_tipos"))
    import pueblo as PU
    pz = {"x": 0.0, "y": 0.0, "n": 100, "cols": 10, "filas": 10, "sep": 1.5, "capacidad": 100, "separar": True, "objeto": "persona"}
    P, base = PU._estado(pz)
    PU._aplicar(pz, P, base, PU.permutacion(pz, 0), {"accion": "marcar", "cuantos": 66, "tono": "acento"})
    xs = lambda m: sorted({round(q["x"], 2) for q in P if q["marca"] == m})
    ok(len(xs(1)) == 7 and len(xs(0)) == 4 and max(xs(1)) < min(xs(0)) - 2.5 * 1.5,
       "separar: 66 en 7 columnas a la izquierda, 34 en 4 a la derecha, con la calle en medio")
    ok(len({(round(q["x"], 2), round(q["y"], 2)) for q in P}) == 100, "separar: nadie queda encima de otro")
    shutil.rmtree(BASE, ignore_errors=True)
    print("%d falla(s)" % len(FALLAS))
    return 1 if FALLAS else 0


if __name__ == "__main__":
    sys.exit(main())
