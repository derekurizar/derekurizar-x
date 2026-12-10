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
    shutil.rmtree(BASE, ignore_errors=True)
    print("%d falla(s)" % len(FALLAS))
    return 1 if FALLAS else 0


if __name__ == "__main__":
    sys.exit(main())
