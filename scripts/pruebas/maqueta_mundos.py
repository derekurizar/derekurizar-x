#!/usr/bin/env python3
"""Los mundos de la maqueta 3D (Fase 1: pais · ciudad · esquema), sin render ni red (≈ 2 s):

  escalas   un tipo cuya ficha no incluye la escala del mundo falla M3D2 (falla en un esquema, calles en un país, onda en una
            ciudad); un set de otra escala falla M3D1; el mundo pais resuelve igual que antes (dist = dist_km)
  esquema   cada receta se arma; la misma semilla da exactamente los mismos datos y otra semilla otros; la receta carretera
            publica eje y carril-1…N en el sentido de la marcha; los lugares genéricos (centro, norte, sur, este, oeste)
  M3D12     el caso esquema pasa; sin «Esquema» en el aviso, con un lugar o una marca que se llaman como un lugar real: falla
  cámara    la distancia va en la unidad de la escala (dist_km en pais, dist_m en ciudad y esquema) y en su rango
  ciudad    cada set de escala ciudad completo (capital, capital-norte…: capas, fuente.json con escala y pie, < 5 MB); el
            pie sin OpenStreetMap falla M3D7; `resaltar` con `elemento` resuelve un índice; la carretera publica sus caminos
            con nombre
  tablero   m503: un tramo `puente` que cruza un barranco va por su tablero (el plano de estribo a estribo: gemelos en un
            plano, vía partida en una cadena, nunca bajo tierra) y sobre suelo plano nada cambia; en el set capital-norte el
            puente Belice sale de sus vías de OSM, las calles y la carretera `atlantico` lo cruzan por el tablero (caminos
            con altura por punto, lugar con `lev`); la carretera de la capital sigue igual
  trébol    m454: en un cruce va arriba la vía que la fuente marca más alta (`nivel`, `puente`); sin marcas, la deducción
Exit 0 ok · 1 falla. Uso: python3 scripts/pruebas/maqueta_mundos.py"""
import contextlib
import copy
import io
import json
import os
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3  # noqa: E402
import build_set3d as B  # noqa: E402
from maqueta_tipos import esquema as ESQ  # noqa: E402
from maqueta_tipos import _tablero as TB  # noqa: E402
from maqueta_tipos import trebol as TRE  # noqa: E402

F = []
FIX = os.path.join(M3.MOTOR, "fixture")
PAIS = M3.cargar_json(M3.FIXTURE)
ESQUEMA = M3.cargar_json(os.path.join(FIX, "esquema_carretera.json"))
CIUDAD = M3.cargar_json(os.path.join(FIX, "ciudad_capital.json"))


def ok(cond, que):
    if not cond:
        F.append(que)


def fallas_de(base, cambio=None, formatos=("9:16",)):
    m = copy.deepcopy(base)
    if cambio:
        cambio(m)
    return M3.revisar_m(m, list(formatos))[0]


def salta(gate, fallas):
    return any(x.startswith(gate + " ") for x in fallas)


# ---------- los casos de prueba pasan ----------
CORTE = M3.cargar_json(os.path.join(FIX, "pais_corte.json"))        # el corte animado del relieve (m472)
for nombre, base in (("pais", PAIS), ("esquema", ESQUEMA), ("ciudad", CIUDAD), ("pais_corte", CORTE)):
    f = fallas_de(base, formatos=("9:16", "4:5"))
    ok(not f, "caso %s: debía pasar y falla: %s" % (nombre, f[:3]))

# ---------- escalas ----------
f = fallas_de(ESQUEMA, lambda m: m["mundo"]["piezas"].append({"id": "x", "tipo": "falla", "trazos": ["Motagua Fault"]}))
ok(salta("M3D2", f) and "escala esquema" in " ".join(f), "escalas: una falla en un esquema debía fallar M3D2: %s" % f[:2])
f = fallas_de(PAIS, lambda m: m["mundo"]["piezas"].append({"id": "c", "tipo": "calles"}))
ok(salta("M3D2", f) and "escala pais" in " ".join(f), "escalas: calles en un país debía fallar M3D2: %s" % f[:2])
f = fallas_de(CIUDAD, lambda m: m["eventos"].append({"t": 5.0, "dur": 1.0, "tipo": "onda", "centro": "capital", "radio_km": 2}))
ok(salta("M3D2", f), "escalas: una onda en una ciudad debía fallar M3D2: %s" % f[:2])
f = fallas_de(CIUDAD, lambda m: m["mundo"].update(set="guatemala"))
ok(salta("M3D1", f) and "escala pais" in f[0], "escalas: un mundo ciudad con un set de país debía fallar M3D1: %s" % f[:2])
f = fallas_de(PAIS, lambda m: m["mundo"].update(set="capital"))
ok(salta("M3D1", f), "escalas: un mundo pais con un set de ciudad debía fallar M3D1: %s" % f[:2])
f = fallas_de(PAIS, lambda m: m["mundo"].update(escala="luna"))
ok(salta("M3D2", f), "escalas: una escala que no está en el catálogo debía fallar M3D2: %s" % f[:2])
R = M3.resolver(copy.deepcopy(PAIS), "9:16")
ok(R["mundo"]["escala"] == "pais" and R["mundo"]["unidad_m"] == 1000 and all(k["dist"] == k["dist_km"] for k in R["camara"]),
   "pais: el mundo pais debía resolver con unidad 1000 m y dist = dist_km")
ok("relieve" in R and "frontera" in R, "pais: el resuelto debía conservar relieve y frontera en su primer nivel (motor.js pais y Blender)")
for t, f_ in M3.vocabulario().items():
    ok(set(f_["escalas"]) <= set(M3.ESCALAS) and f_["escalas"], "escalas: la ficha de «%s» no declara escalas válidas" % t)

# ---------- el esquema: determinista y con sus caminos ----------
for receta in ESQ.RECETAS:
    a, b = ESQ.Esquema(receta, 7), ESQ.Esquema(receta, 7)
    ok(json.dumps(a.datos(), sort_keys=True) == json.dumps(b.datos(), sort_keys=True), "esquema %s: la misma semilla no da los mismos datos" % receta)
    ok(all(k in a.lugares for k in ("centro", "norte", "sur", "este", "oeste")), "esquema %s: faltan los lugares genéricos" % receta)
    ok(a.calles and a.caminos, "esquema %s: sin calles o sin caminos con nombre" % receta)
    ok(all(c[0][2] == 0 and all(q[2] >= p[2] for p, q in zip(c, c[1:])) for c in a.caminos.values()), "esquema %s: un camino sin s creciente" % receta)
    m = copy.deepcopy(ESQUEMA)
    m["mundo"].update(receta=receta, piezas=[{"id": "calles", "tipo": "calles"}])
    m["camara"] = [{"t": 0.0, "mira": "centro", "dist_m": 1500, "azimut": 0, "elevacion": 60}, {"t": 11.0, "mira": "centro", "dist_m": 1200, "azimut": 10, "elevacion": 55}]
    m["eventos"], m["marcas"], m["protagonista"] = [{"t": 0.0, "dur": 2.0, "tipo": "resaltar", "lugar": "centro"}], [], "calles"
    f = M3.revisar_m(m, ["9:16"])[0]
    ok(not f, "esquema %s: una maqueta mínima debía pasar: %s" % (receta, f[:2]))
c1, c2 = ESQ.Esquema("ciudad", 7), ESQ.Esquema("ciudad", 8)
ok([e[0] for e in c1.edificios] != [e[0] for e in c2.edificios], "esquema: otra semilla debía dar otras alturas")
car = ESQ.Esquema("carretera", 7, carriles=4)
ok(set(car.caminos) >= {"eje", "carril-1", "carril-2", "carril-3", "carril-4"}, "esquema carretera: faltan eje o carril-k: %s" % sorted(car.caminos)[:8])
ok(car.caminos["carril-1"][-1][0] > car.caminos["carril-1"][0][0] and car.caminos["carril-3"][-1][0] < car.caminos["carril-3"][0][0],
   "esquema carretera: carril-1 va al este y carril-3 al oeste (en el sentido de la marcha)")
ok(car.caminos["carril-1"][0][1] < 0 < car.caminos["carril-3"][0][1], "esquema carretera: se circula por la derecha (carril-1 al sur del eje)")

# ---------- M3D12 ----------
f = fallas_de(ESQUEMA, lambda m: m["capa"].update(aviso="Maqueta"))
ok(salta("M3D12", f), "M3D12: un esquema sin «Esquema» en el aviso debía fallar: %s" % f[:2])
f = fallas_de(ESQUEMA, lambda m: m["capa"].pop("aviso"))
ok(salta("M3D12", f), "M3D12: un esquema sin aviso debía fallar")
f = fallas_de(ESQUEMA, lambda m: m["mundo"]["lugares"].update(mixco={"x": 100, "y": 200, "nombre": "Mixco"}))
ok(salta("M3D12", f), "M3D12: un lugar del esquema llamado como un lugar real debía fallar: %s" % f[:2])
f = fallas_de(ESQUEMA, lambda m: m["marcas"][0].update(texto="Antigua Guatemala"))
ok(salta("M3D12", f), "M3D12: una marca con el nombre de un lugar real sobre un esquema debía fallar: %s" % f[:2])
f = fallas_de(CIUDAD, lambda m: m["marcas"][0].update(texto="Antigua Guatemala"))
ok(not salta("M3D12", f), "M3D12: en una ciudad real los nombres reales valen")
with contextlib.redirect_stdout(io.StringIO()):
    f = fallas_de(ESQUEMA, lambda m: m.pop("capa"), formatos=("950x1040",))
ok(not salta("M3D12", f), "M3D12: en modo pieza sin capa el aviso lo pone el anfitrión: %s" % f[:2])

# ---------- la cámara: unidad y rango por escala ----------
f = fallas_de(CIUDAD, lambda m: m["camara"][0].update(dist_m=20))
ok(salta("M3D3", f) and "dist_m" in " ".join(f), "cámara: dist_m = 20 en una ciudad (tope 40 m) debía fallar M3D3: %s" % f[:2])
f = fallas_de(ESQUEMA, lambda m: m["camara"][0].update(dist_m=8000))
ok(salta("M3D3", f), "cámara: dist_m = 8000 en un esquema (tope 5000 m) debía fallar M3D3")
f = fallas_de(PAIS, lambda m: [k.update(dist_m=k.pop("dist_km") * 1000) for k in m["camara"]])
ok(salta("M3D3", f) and "dist_km" in " ".join(f), "cámara: dist_m en un país debía fallar M3D3 (va en dist_km): %s" % f[:2])
f = fallas_de(CIUDAD, lambda m: [k.update(dist_km=k.pop("dist_m") / 1000) for k in m["camara"]])
ok(salta("M3D3", f) and "dist_m" in " ".join(f), "cámara: dist_km en una ciudad debía fallar M3D3 (va en dist_m): %s" % f[:2])
for esc in M3.ESCALAS:
    cam = M3.ficha(esc, "mundo")["camara"]
    ok(cam["campo"] == ("dist_km" if esc == "pais" else "dist_m"), "cámara: la escala %s debía medir en %s" % (esc, cam["campo"]))

# ---------- la ciudad: el set, el pie, los elementos y los caminos ----------
# todos los sets de escala ciudad que build_set3d.py sabe armar (capital, capital-norte…)
SETS_CIUDAD = [k for k, v in B.SETS.items() if v.get("escala") == "ciudad"]
ok({"capital", "capital-norte"} <= set(SETS_CIUDAD), "sets de ciudad: faltan capital o capital-norte en build_set3d.SETS (%s)" % SETS_CIUDAD)
for sid in SETS_CIUDAD:
    with contextlib.redirect_stdout(io.StringIO()) as sal:
        rc = B.revisar(sid)
    ok(rc == 0, "set %s: build_set3d.py %s --check falla: %s" % (sid, sid, sal.getvalue()[-300:]))
    d = os.path.join(M3.SETS, sid)
    fu = M3.cargar_json(os.path.join(d, "fuente.json"))
    ok(fu.get("escala") == "ciudad" and set(fu["capas"]) == {"relieve", "calles", "edificios", "agua", "zonas", "lugares"},
       "set %s: fuente.json sin escala ciudad o sin sus seis capas" % sid)
    ok("OpenStreetMap" in fu["pie"] and "Mapzen" in fu["pie"], "set %s: el pie no nombra OpenStreetMap y Mapzen" % sid)
    peso = sum(os.path.getsize(os.path.join(d, x)) for x in os.listdir(d))
    ok(peso < 5e6, "set %s: pesa %.1f MB (tope 5)" % (sid, peso / 1e6))
    ok(M3.escala_set(sid) == "ciudad" and sid in M3.lista_sets("ciudad") and sid not in M3.lista_sets("pais"), "set %s: lista_sets no lo da como ciudad" % sid)
    for ex in B.SETS[sid].get("lugares_extra") or []:      # un lugar que es una vía: con sus ids de OSM y su fuente
        l = M3.cargar_json(os.path.join(d, "lugares.json"))["lugares"].get(ex["id"]) or {}
        ok(l.get("osm") == ["way/%d" % w for w in ex["osm_vias"]] and l.get("fuente") and len(l.get("extremos") or []) == 2,
           "set %s: el lugar extra «%s» no trae sus vías de OSM, su fuente y sus extremos" % (sid, ex["id"]))
d = os.path.join(M3.SETS, "capital")
f = fallas_de(CIUDAD, lambda m: m["capa"].update(pie="Relieve: Mapzen Terrain Tiles"))
ok(salta("M3D7", f) and "OpenStreetMap" in " ".join(f), "ciudad: el pie sin OpenStreetMap debía fallar M3D7: %s" % f[:2])
R = M3.resolver(copy.deepcopy(CIUDAD), "9:16")
ev = [e for e in R["eventos"] if e.get("pieza") == "edificios"][0]
ok(isinstance(ev.get("indice"), int) and ev["indice"] >= 0, "ciudad: resaltar con `elemento` no resolvió el índice del edificio")
nombres = M3.cargar_json(os.path.join(d, "edificios.json"))["nombres"]
pz = [p for p in R["piezas"] if p["id"] == "edificios"][0]
ok(pz["nombres"].get(str(ev["indice"])) == "Dubai Center", "ciudad: el elemento debía ser el Dubai Center (es %r)" % pz["nombres"].get(str(ev["indice"])))
ok({"bolivar", "bolivar.carril-1", "bolivar.carril-4"} <= set(R["mundo"]["caminos"]), "ciudad: la carretera no publicó sus caminos: %s" % sorted(R["mundo"]["caminos"])[:6])
ok(R["mundo"]["escala"] == "ciudad" and R["mundo"]["unidad_m"] == 1 and "relieve" in R["mundo"], "ciudad: el mundo resuelto no trae escala, unidad o relieve")
f = fallas_de(CIUDAD, lambda m: m["eventos"][1].update(pieza="parques"))
ok(salta("M3D2", f), "resaltar: `elemento` con una pieza sin elementos (zona) debía fallar M3D2: %s" % f[:2])
Re = M3.resolver(copy.deepcopy(ESQUEMA), "9:16")
ok({"eje", "carril-1", "autopista", "autopista.carril-2"} <= set(Re["mundo"]["caminos"]) and "centro" in Re["mundo"]["lugares"],
   "esquema: el mundo resuelto debía traer los caminos de la receta y de la carretera, y sus lugares")

# ---------- el tablero de un puente (m503): la cuenta, sin set ----------
llano = lambda x, y: 100.0
barranco = lambda x, y: 100.0 - 40.0 * max(0.0, 1 - abs(x) / 60.0)      # una V de 40 m de hondo y 120 m de boca, de norte a sur
calle = lambda pts, **k: dict({"clase": "primaria", "nombre": "Vía", "puntos": pts}, **k)
ok(TB.puentes_de([calle([[-100, 0], [100, 0]], puente=1)], llano) == [], "tablero: un `puente` sobre suelo plano no debía tenderse (queda posado, como antes)")
ok(TB.puentes_de([calle([[-100, 0], [100, 0]])], barranco) == [], "tablero: una calle sin marca `puente` no debía tenderse aunque cruce un barranco")
C1 = [calle([[-300, 0], [-80, 0]]), calle([[-80, 0], [80, 0]], puente=1), calle([[80, 0], [300, 0]])]
pus = TB.puentes_de(C1, barranco)
ok(len(pus) == 1 and pus[0]["miembros"] == [1] and abs(pus[0]["claro"] - 40) < 0.5 and pus[0]["za"] == pus[0]["zb"] == 100,
   "tablero: el puente sobre la V debía tenderse a 100 m con 40 de claro: %s" % [{k: v for k, v in q.items() if k != "tramos"} for q in pus])
ok(abs(TB.altura(pus[0], 0, 0) - 100) < 1e-6 and TB.alto(pus, 0, 0, barranco(0, 0)) == 100 and TB.alto(pus, 0, 500, barranco(0, 500)) == barranco(0, 500),
   "tablero: sobre el vano la vía va a la altura de sus estribos, y lejos del puente sigue el suelo")
ok(TB.alto(pus, 0, 0, 130.0) == 130.0, "tablero: donde el suelo sube sobre el plano, la vía sigue el suelo (nunca bajo tierra)")
# el estribo: los cabos del puente caen cuesta abajo (el relieve redondea el borde) y el plano sale de donde el acceso se allana
C2 = [calle([[-300, 0], [-30, 0]]), calle([[-30, 0], [30, 0]], puente=1), calle([[30, 0], [300, 0]])]
pus2 = TB.puentes_de(C2, barranco)
ok(len(pus2) == 1 and pus2[0]["za"] == pus2[0]["zb"] == 100 and 24 <= pus2[0]["ea"] <= 36 and 24 <= pus2[0]["eb"] <= 36,
   "tablero: con los cabos a media ladera el plano debía salir del borde (≈ 30 m más allá, a 100 m): %s" % [{k: v for k, v in q.items() if k != "tramos"} for q in pus2])
ok({i for i, _, _ in pus2[0]["tramos"]} == {0, 1, 2}, "tablero: los accesos del puente debían ir sobre el plano (terraplén): %s" % pus2[0]["tramos"])
# gemelos (las dos calzadas) en UN plano; una vía partida en dos tramos, UNA recta
C3 = [calle([[-80, 8], [80, 8]], puente=1), calle([[80, -8], [-80, -8]], puente=1)]
C4 = [calle([[-80, 0], [0, 0]], puente=1), calle([[0, 0], [80, 0]], puente=1)]
p3, p4 = TB.puentes_de(C3, barranco), TB.puentes_de(C4, barranco)
ok(len(p3) == 1 and p3[0]["miembros"] == [0, 1] and p3[0]["a"][1] == 0, "tablero: dos calzadas paralelas debían ser un solo puente con su recta al medio: %s" % [q["miembros"] for q in p3])
ok(len(p4) == 1 and p4[0]["miembros"] == [0, 1] and abs(p4[0]["largo"] - 160) < 0.1 and abs(TB.altura(p4[0], 0, 0) - 100) < 1e-6,
   "tablero: una vía partida en dos tramos de puente debía ser una sola recta (no baja al suelo en la unión)")
ok(TB.del_eje(pus, [[-300, 2], [300, 2]]) == pus and TB.del_eje(pus, [[0, -300], [0, 300]]) == [], "tablero: el eje que corre por el puente lo toma; el que lo cruza, no")
cz = TB.cadena_z([[-300, 0], [300, 0]], pus, barranco)
ok(all(len(q) == 5 for q in cz) and max(q[4] for q in cz) == 40 and cz[0][4] == 0 and cz[-1][4] == 0 and max(b[2] - a[2] for a, b in zip(cz, cz[1:]) if abs(a[0]) < 80 and abs(b[0]) < 80) <= TB.PASO + 1e-6,
   "tablero: el camino debía llevar su altura por punto (40 m sobre el fondo, 0 fuera) con puntos cada ≤ %g m sobre el vano" % TB.PASO)

# ---------- el puente Belice (set capital-norte) y la capital, que no cambia ----------
NORTE = M3.cargar_json(os.path.join(FIX, "ciudad_norte.json"))
ok(fallas_de(NORTE) == [], "ciudad_norte: el caso del puente Belice debía pasar los gates: %s" % fallas_de(NORTE)[:2])
Rn = M3.resolver(copy.deepcopy(NORTE), "9:16")
pn = {q["id"]: q for q in Rn["piezas"]}
belice = [q for q in pn["calles"].get("puentes") or [] if abs(q["largo"] - 248) < 3]
ok(len(belice) == 1 and belice[0]["claro"] >= 40 and len(belice[0]["tramos"]) >= 2, "ciudad_norte: las calles debían tender el puente Belice (248 m): %s"
   % [(q["largo"], q["claro"]) for q in pn["calles"].get("puentes") or []])
ok(pn["atlantico"].get("usa") == ["calles"] and len(pn["atlantico"].get("puentes") or []) == 1 and pn["atlantico"]["puentes"][0]["a"] == belice[0]["a"],
   "ciudad_norte: la carretera `atlantico` debía pasar por el mismo plano que las calles")
cam = Rn["mundo"]["caminos"]["atlantico.carril-1"]
ok(all(len(q) == 5 for q in cam) and max(q[4] for q in cam if q[2] < 260) > 40 and all(q[4] == 0 for q in cam if q[2] > 500),
   "ciudad_norte: el carril debía cruzar por el tablero (altura por punto) y volver al suelo después")
lb = Rn["mundo"]["lugares"].get("puente-belice") or {}
ok(lb.get("lev", 0) > 40, "ciudad_norte: el lugar puente-belice debía publicarse sobre el tablero (`lev`), no en el fondo del barranco: %s" % lb)
ok(abs(Rn["marcas"][0]["z"] - TB.altura(belice[0], lb["x"], lb["y"])) < 1.0, "ciudad_norte: la marca del puente debía ir a la altura del tablero")
ok(Rn["eventos"][0].get("lugar") == "puente-belice" and Rn["eventos"][0].get("lev") == lb["lev"] and "lev" not in R["eventos"][0],
   "ciudad_norte: el halo de `resaltar` debía ir a la altura del lugar publicado (y en la capital, al suelo como siempre)")
pb = [q for q in R["piezas"] if q["id"] == "bolivar"][0]
ok("puentes" not in pb and "usa" not in pb and all(len(q) == 4 for q in R["mundo"]["caminos"]["bolivar"]),
   "ciudad: la carretera `bolivar` (sin puente tendido) debía resolver igual que antes de m503")
ok(all(q["claro"] >= TB.CLARO_MIN for q in [p for p in R["piezas"] if p["id"] == "calles"][0].get("puentes") or []), "ciudad: un puente tendido con menos claro que el mínimo")

# ---------- el trébol lee los niveles de la fuente (m454) ----------
mk = [([[-50, 0], [50, 0]], 1), ([[0, -50], [0, 50]], -1)]
ok(TRE._nivel_fuente(mk, 0, 0, 1, 0) == 1 and TRE._nivel_fuente(mk, 0, 0, 0, 1) == -1 and TRE._nivel_fuente(mk, 200, 200, 1, 0) == 0 and TRE._nivel_fuente([], 0, 0, 1, 0) == 0,
   "trébol: el nivel de la fuente en un cruce sale de la marca del tramo que corre a lo largo de la vía (0 sin marca)")
cruz = [("autopista", [[-200.0, 0.0], [200.0, 0.0]]), ("autopista", [[0.0, -120.0], [0.0, 120.0]])]
_, _, _, _, cr0 = TRE._nudo(cruz, 0, 0)
_, _, _, _, cr1 = TRE._nudo(cruz, 0, 0, [([[0, -120], [0, 120]], 1)])
_, _, _, _, cr2 = TRE._nudo(cruz, 0, 0, [([[-200, 0], [200, 0]], 1)])
ok(len(cr0) == 1 and not cr0[0].get("fuente") and cr0[0]["arriba"] == 1, "trébol: sin marcas debía deducir (sube la que no es la más larga): %s" % cr0)
ok(len(cr1) == 1 and cr1[0].get("fuente") and cr1[0]["arriba"] == 1 and len(cr2) == 1 and cr2[0].get("fuente") and cr2[0]["arriba"] == 0,
   "trébol: con marcas debía subir la vía que la fuente pone arriba, sea cual sea: %s %s" % (cr1, cr2))

for x in F:
    print("FALLA", x)
print("[maqueta · mundos] %s" % ("ok" if not F else "%d fallas" % len(F)))
sys.exit(1 if F else 0)
