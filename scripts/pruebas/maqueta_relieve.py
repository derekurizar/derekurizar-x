#!/usr/bin/env python3
"""El relieve de pieza, los lugares que publica una pieza, el flujo que se ve y el rótulo que no tapa (m250, m253, m270,
m273, m275, m277; 2026-11-16), sin render ni red (≈ 3 s):

  campos    perfil, plano y malla de maqueta_tipos/_relieve.py: lo que valen dentro y fuera; manda el más alto
  hundir    fijo (resta y se pisa) y animado (hundir(c, fase): solo visual, `en` y S.suelo no lo cuentan; lleva su pieza;
            falla el que sube, el que no es malla ni plano, el de otra escala y el quinto del mundo); el caso
            fixture/pais_corte.json (una fosavalle con el frente hundido) mide lo mismo que con frente «ventana» (m472)
  camino    un caminomontana publica su calzada: S.suelo sube a lo largo del eje (5 m al pie, 5 + pendiente_m arriba) y
            fuera del camino sigue en 0; un actor en «<id>.carril-1» y la cámara que lo sigue van a esa altura
  cafetal   publica su ladera: 0 fuera del polígono, ≈ pendiente_m en su borde alto; la caja con que se mide la escena
            (M3D15) sigue naciendo en el suelo del mundo
  lugares   `_lugares`: «curva» y «<id>.curva» existen como lugares del mundo; uno del mismo id en mundo.lugares manda;
            con_eventos publica lo que devuelve (m442) y un lugar con `tramos` sigue el t de quien lo nombra (m443)
  flujo     solo viajan los vehículos que alguna vez están en su carril: `n: 0` se ve en t = 0
  M3D20     una marca cuya tarjeta cae sobre el actor junto a su ancla avisa (no falla); con más `alto`, ya no
  modulo    la maqueta mínima de maqueta_modulo.py se arma sobre una base donde el ejemplo se resuelve (piezas/carretera),
            encuadra el ejemplo a su distancia de lectura (m279), trae lo que `necesita` (m280), respeta la pieza del
            ejemplo (m380) y su otra hora es de verdad otra (m279)
  M3D4      el contador de correranios es una tarjeta: tapa una marca → falla (m354)
  vigía     correr_vigilado detiene un render sin cuadros nuevos en el navegador y deja seguir al que avanza (m370); la
            captura a un cuadro del final ya terminó y lo que sigue no lo cuenta (m402, m408, m417)
Exit 0 ok · 1 falla. Uso: python3 scripts/pruebas/maqueta_relieve.py"""
import copy
import os
import shutil
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3  # noqa: E402
import maqueta_escena as ESC  # noqa: E402
import maqueta_modulo as MM  # noqa: E402
from maqueta_tipos import _relieve as RL  # noqa: E402

F = []


def ok(cond, que):
    if not cond:
        F.append(que)


# ---------- campos ----------
pf = RL.perfil([[0, 0, 0], [100, 0, 10]], 4)
ok(abs(RL.campo_en(pf, 50, 2) - 5) < 1e-6 and RL.campo_en(pf, 50, 5) is None and RL.campo_en(pf, 200, 0) is None, "perfil: 5 a media línea, nada a más de su ancho")
pl = RL.plano([0, 0, 10, 0, 10, 10, 0, 10], 2)
ok(RL.campo_en(pl, 5, 5) == 2 and RL.campo_en(pl, 11, 5) is None, "plano: su altura dentro, nada fuera")
ml = RL.malla([0, 0, 10, 10], 3, 3, lambda x, y: x + y)
ok(abs(RL.campo_en(ml, 2.5, 7.5) - 10) < 1e-6 and RL.campo_en(ml, -1, 0) is None, "malla: bilineal dentro de su caja")
ok(RL.en([pl, RL.plano([0, 0, 10, 0, 10, 10, 0, 10], 7)], 5, 5) == 7 and RL.en([pl], 50, 50) == 0, "relieve: manda el campo más alto; 0 donde no hay")
try:
    RL.revisar([{"tipo": "rampa"}], "prueba", M3.Falla)
    ok(False, "un campo de tipo desconocido debía fallar")
except M3.Falla:
    pass

# ---------- hundir: el fijo y el corte animado (m472) ----------
CUA = [0, 0, 10, 0, 10, 10, 0, 10]
hf = RL.hundir(RL.plano(CUA, -3))
ok(hf.get("hundir") is True and "fase" not in hf and RL.en([hf], 5, 5) == -3 and RL.en([pl, hf], 5, 5) == -1, "hundir fijo: resta y se suma al más alto de los demás")
ha = RL.hundir(RL.plano(CUA, -3), fase="abrir")
ok(ha.get("fase") == "abrir" and ha.get("hundir") is True, "hundir con fase: un corte animado")
ok(RL.en([ha], 5, 5) == 0 and RL.en([pl, ha], 5, 5) == 2 and RL.en([hf, ha], 5, 5) == -3, "corte animado: solo visual (el relieve que se pisa no lo cuenta)")
import types as _types  # noqa: E402
_PAIS, _ESQ = _types.SimpleNamespace(escala="pais"), _types.SimpleNamespace(escala="esquema")
c1 = RL.hundir(RL.malla([0, 0, 10, 10], 3, 3, lambda x, y: -x), fase="abrir")
RL.revisar([c1], "prueba", M3.Falla, [], "fosa", _PAIS)
ok(c1.get("pieza") == "fosa", "revisar: el corte animado lleva el id de su pieza (su fase es ctx.fase(pieza, fase))")
RL.revisar([RL.hundir(RL.plano(CUA, -3))], "prueba", M3.Falla, [], "x", _ESQ)       # el fijo vale en cualquier escala


def _falla_corte(campos, previos=(), S=_PAIS):
    try:
        RL.revisar(campos, "prueba", M3.Falla, list(previos), "x", S)
    except M3.Falla as e:
        return e.args[1]
    return ""


ok("z > 0" in _falla_corte([RL.hundir(RL.plano(CUA, 2), fase="abrir")]), "corte animado: un campo que sube (z > 0) debía fallar")
ok("malla o plano" in _falla_corte([RL.hundir(RL.perfil([[0, 0, -1], [9, 0, -2]], 2), fase="abrir")]), "corte animado: un perfil debía fallar")
ok("pais" in _falla_corte([RL.hundir(RL.plano(CUA, -3), fase="abrir")], S=_ESQ), "corte animado: en un esquema debía fallar (solo lo dibuja pais)")
_cuatro = [RL.hundir(RL.plano(CUA, -1), fase="abrir") for _ in range(RL.ANIMADOS_MAX)]
ok(not _falla_corte([RL.hundir(RL.plano(CUA, -1), fase="abrir")], _cuatro[:-1]) and "n.º 5" in _falla_corte([RL.hundir(RL.plano(CUA, -1), fase="abrir")], _cuatro),
   "corte animado: el cuarto pasa y el quinto del mundo debía fallar")
ok("hundir(campo, fase)" in _falla_corte([dict(RL.plano(CUA, -1), fase="abrir")]), "un campo con fase y sin hundir debía fallar")
ok(RL.en_huella(ha, [{"id": "a", "tipo": "luces", "puntos": [[5, 5, 1.0, "x"], [50, 5, 1.0, "y"]]}, {"id": "b", "tipo": "rios", "lineas": [[2, 1, 1, 2, 2, 30, 30]]}]) == [("a", "luces", 1), ("b", "rios", 2)],
   "en_huella: cuenta los puntos de otras piezas dentro del polígono del corte")
# el caso de prueba: la fosavalle con el frente hundido publica UN corte animado y nada medido cambia frente a «ventana»
CORTE = M3.cargar_json(os.path.join(M3.MOTOR, "fixture", "pais_corte.json"))
Rh = M3.resolver(copy.deepcopy(CORTE), "9:16")
mv = copy.deepcopy(CORTE)
next(p for p in mv["mundo"]["piezas"] if p["tipo"] == "fosavalle")["frente"] = "ventana"
Rv = M3.resolver(mv, "9:16")
an = [c for c in Rh["mundo"]["alturas"] if c.get("fase")]
ok(len(an) == 1 and an[0]["pieza"] == "fosa" and an[0]["fase"] == "abrir" and an[0]["hundir"] is True and min(an[0]["z"]) < -1 and max(an[0]["z"]) <= 0,
   "pais_corte: la fosavalle hundida publica un corte animado (malla ≤ 0, fase «abrir», pieza «fosa»): %s" % [(c.get("fase"), c.get("pieza")) for c in Rh["mundo"]["alturas"]])
ok(not Rv["mundo"]["alturas"], "pais_corte: con frente «ventana» la fosavalle no publica relieve")
ok([k["alt"] for k in Rh["camara"]] == [k["alt"] for k in Rv["camara"]] and Rh["mundo"]["lugares"] == Rv["mundo"]["lugares"],
   "pais_corte: el suelo que se mide (la altura de la cámara, los lugares) es el mismo con y sin el corte animado")
pzh = next(p for p in Rh["piezas"] if p["tipo"] == "fosavalle")
ok(pzh["frente"] == "hundido" and 2 < pzh["frente_km"] < 30, "pais_corte: la cuña sale de la elevación de la cámara (frente_km = %s)" % pzh.get("frente_km"))
ok(not M3.revisar_m(copy.deepcopy(CORTE), ["9:16", "4:5"])[0], "pais_corte: el caso de prueba debía pasar sus gates")

# ---------- una maqueta con camino de montaña, cafetal, un actor y un flujo ----------
BASE = M3.cargar_json(os.path.join(M3.MOTOR, "fixture", "esquema_carretera.json"))


def maqueta(piezas, camara=None, marcas=(), lugares=None):
    m = copy.deepcopy(BASE)
    m["estilo"], m["duracion_s"] = "dia", 12.0
    m["mundo"] = {"escala": "esquema", "receta": "campo", "semilla": 4, "tamano_m": 1200, "lugares": lugares or {}, "piezas": piezas}
    m["protagonista"] = piezas[0]["id"]
    m["camara"] = camara or [{"t": 0.0, "mira": [0, 0], "dist_m": 200, "azimut": 0, "elevacion": 30}]
    m["eventos"], m["marcas"] = [{"t": 0.0, "dur": 2.0, "tipo": "resaltar", "pieza": piezas[0]["id"]}], list(marcas)
    C = m["capa"]
    C["titulares"], C["cifras"], C["palabras"] = [{"t": 0.0, "hasta": 3.0, "kicker": "Prueba", "texto": "Relieve"}], [], []
    C["progreso"], C["seguir"] = {"actos": [0.0]}, {"t": 4.0, "dur": 2.0}
    C["cierre"]["t"] = 10.0
    return m


CAMINO = {"id": "camino", "tipo": "caminomontana", "lugar": [0, 0], "rumbo": 0, "curvas": 2, "pendiente_m": 30, "vehiculos": 0, "camion": False, "semilla": 2}
CAMION = {"id": "camion", "tipo": "actor", "objeto": "camionsacos", "camino": "camino.carril-1", "claves": [{"t": 0, "s": "30%", "vel_kmh": 30}]}
BAJAN = {"id": "bajan", "tipo": "flujo", "carriles": ["camino.carril-2"], "tipos": {"carro": 2, "moto": 1}, "densidad": 20, "vel_kmh": 38, "semilla": 3}
CAFETAL = {"id": "cafetal", "tipo": "cafetal", "puntos": [[-200, -330], [-110, -330], [-110, -250], [-200, -250]], "hileras": 10, "pendiente_m": 14, "rumbo": 90, "personas": 2, "semilla": 3}
QUIETA = {"id": "quieta", "tipo": "actor", "objeto": "persona", "lugar": [-140, -290], "rumbo": 200, "pose": "cosechar", "tamano": 1.3}

m = maqueta([CAMINO, CAMION, BAJAN, CAFETAL, QUIETA],
            camara=[{"t": 0.0, "mira": {"actor": "camion"}, "dist_m": 40, "azimut": 250, "elevacion": 14, "mira_lev_m": 1.5},
                    {"t": 12.0, "mira": {"actor": "camion"}, "dist_m": 34, "azimut": 280, "elevacion": 12, "mira_lev_m": 1.5}])
R = M3.resolver(m, "9:16", [])
S, cam = R["_set"], R["mundo"]["caminos"]["camino"]
ok(len(R["mundo"]["alturas"]) == 2 and all(p.get("relieve") for p in R["piezas"] if p["tipo"] in ("caminomontana", "cafetal")), "el camino y el cafetal publican su relieve (mundo.alturas)")
ok(not any(k.startswith("_") for p in R["piezas"] for k in p), "`_caminos`, `_alturas` y `_lugares` no viajan al motor con la pieza")
a, b = S.suelo(cam[0][0], cam[0][1]), S.suelo(cam[-1][0], cam[-1][1])
ok(abs(a - 5.06) < 0.05 and abs(b - 35.06) < 0.05, "camino: 5 m al pie y 35 m arriba (hay %.2f y %.2f)" % (a, b))
ok(S.suelo(0, 400) == 0 and S.suelo_base(cam[0][0], cam[0][1]) == 0, "fuera del camino el suelo sigue en 0; suelo_base no lleva relieve")
x, y = R["_moviles"]["camion"].en(3.0, 0)[:2]
alt = M3.camara_en(R["camara"], 3.0)["alt"]
ok(S.suelo(x, y) > 10 and abs(alt - (S.suelo(x, y) + 1.5)) < 0.6, "la cámara que sigue al camión mira a la altura del camino (%.1f frente a %.1f)" % (alt, S.suelo(x, y) + 1.5))
ok(abs(S.suelo(-150, -251) - 14) < 1.2 and 0 < S.suelo(-150, -329) < 1.0 and S.suelo(-150, -340) == 0 and S.suelo(-100, -290) == 0,
   "cafetal: ≈ pendiente_m en su borde alto, casi 0 en el bajo y 0 fuera (%.2f, %.2f)" % (S.suelo(-150, -251), S.suelo(-150, -329)))
caf = next(c for c in ESC.cosas(M3, R, 0.0) if c["clave"] == "cafetal")
ok(caf["base"] is True, "la pieza con relieve propio se mide desde el suelo del mundo (cosa.base)")

# ---------- lugares publicados ----------
L = R["mundo"]["lugares"]
ok("curva" in L and "camino.curva" in L and L["curva"] == L["camino.curva"], "`_lugares`: «curva» y «camino.curva» son lugares del mundo")
R2 = M3.resolver(maqueta([CAMINO], lugares={"curva": {"x": 50, "y": -60, "nombre": "Otra curva"}}), "9:16", [])
L2 = R2["mundo"]["lugares"]
ok(L2["curva"]["x"] == 50 and L2["camino.curva"]["x"] != 50, "un lugar del mismo id en mundo.lugares manda; el de la pieza queda con su prefijo")

# m442 y m443: con_eventos publica por la vía formal (lo que devuelve) y un lugar con tramos cambia con el t de quien lo nombra
import types  # noqa: E402
_rg = M3.reglas("caminomontana")
M3._REGLAS["caminomontana"] = types.SimpleNamespace(**{k: getattr(_rg, k) for k in dir(_rg) if not k.startswith("__") and k != "con_eventos"},
                                                     con_eventos=lambda lista, ev, X: {"camino": {"paso": {"nombre": "Paso", "peso": 0.5, "tramos": [
                                                         {"desde_t": 5.0, "x": 120, "y": 40}, {"desde_t": 0.0, "x": -80, "y": 10}]}}})
try:
    R3 = M3.resolver(maqueta([CAMINO], marcas=[{"t": 1.0, "hasta": 3.0, "lugar": "camino.paso", "texto": "Antes"},
                                               {"t": 6.0, "hasta": 8.0, "lugar": "paso", "texto": "Después"}],
                             camara=[{"t": 0.0, "mira": "camino.paso", "dist_m": 200, "azimut": 0, "elevacion": 30},
                                     {"t": 7.0, "mira": "camino.paso", "dist_m": 200, "azimut": 0, "elevacion": 30}]), "9:16", [])
    mk, ck = R3["marcas"], R3["camara"]
    ok(mk[0]["x"] == -80 and mk[1]["x"] == 120 and ck[0]["x"] == -80 and ck[1]["x"] == 120,
       "m443: el lugar con tramos debía resolverse con el t de la marca y de la clave (hay %s · %s)" % ([k["x"] for k in mk], [k["x"] for k in ck]))
    ok(R3["mundo"]["lugares"]["camino.paso"]["x"] == -80 and len(R3["mundo"]["lugares"]["camino.paso"].get("tramos") or []) == 2,
       "m442: lo que devuelve con_eventos queda publicado (x, y = el primer tramo; ctx.lugares lleva los tramos)")
finally:
    M3._REGLAS["caminomontana"] = _rg

# Las notas de los constructores (2026-12-26): un tramo con su `lev` (solo si el lugar lo pide), el nombre corto que sigue a su
# pieza cuando con_eventos lo vuelve a publicar, el evento `fase` que dice dónde se ve y la caja que sube con el relieve ajeno
def _con(lugs):
    return types.SimpleNamespace(**{k: getattr(_rg, k) for k in dir(_rg) if not k.startswith("__") and k != "con_eventos"}, con_eventos=lambda lista, ev, X: {"camino": lugs})


_tr = [{"desde_t": 0.0, "x": -80, "y": 10, "lev": 2.0}, {"desde_t": 5.0, "x": -80, "y": 10, "lev": 9.0}]
_mk = [{"t": 1.0, "hasta": 3.0, "lugar": "camino.nivel", "texto": "Antes"}, {"t": 6.0, "hasta": 8.0, "lugar": "camino.nivel", "texto": "Después"},
       {"t": 6.0, "hasta": 8.0, "lugar": "curva", "texto": "La curva"}]
try:
    M3._REGLAS["caminomontana"] = _con({"nivel": {"nombre": "Nivel", "peso": 0.5, "lev_tramos": True, "tramos": _tr},
                                        "curva": {"nombre": "Curva", "peso": 0.5, "tramos": [{"desde_t": 0.0, "x": -80, "y": 10}, {"desde_t": 5.0, "x": 120, "y": 40}]}})
    R4 = M3.resolver(maqueta([CAMINO], marcas=_mk), "9:16", [])
    z = [k["z"] for k in R4["marcas"]]
    ok(abs((z[1] - z[0]) - 7.0) < 0.01 and R4["mundo"]["lugares"]["camino.nivel"]["tramos"][1].get("lev") == 9.0,
       "`lev_tramos`: la marca que nombra el lugar después del cambio va a la altura de ese tramo (sube %.2f)" % (z[1] - z[0]))
    ok(R4["marcas"][2]["x"] == 120, "el nombre corto de un lugar que su misma pieza vuelve a publicar con tramos también los sigue (x = %s)" % R4["marcas"][2]["x"])
    M3._REGLAS["caminomontana"] = _con({"nivel": {"nombre": "Nivel", "peso": 0.5, "tramos": _tr}})
    R5 = M3.resolver(maqueta([CAMINO], marcas=_mk[:2]), "9:16", [])
    ok(abs(R5["marcas"][1]["z"] - R5["marcas"][0]["z"]) < 0.01 and "lev" not in R5["mundo"]["lugares"]["camino.nivel"]["tramos"][1],
       "sin `lev_tramos` el `lev` de un tramo se ignora, como siempre (las piezas entregadas no cambian)")
finally:
    M3._REGLAS["caminomontana"] = _rg
_m6 = maqueta([CAMINO])
_m6["eventos"] += [{"t": 1.0, "dur": 2.0, "tipo": "fase", "pieza": "camino", "nombre": "abrir", "lugar": "camino.curva"}, {"t": 4.0, "dur": 2.0, "tipo": "fase", "pieza": "camino", "nombre": "abrir"}]
R6 = M3.resolver(_m6, "9:16", [])
_f = [e for e in R6["eventos"] if e["tipo"] == "fase"]
ok(_f[0].get("x") == R6["mundo"]["lugares"]["camino.curva"]["x"] and "x" not in _f[1] and M3.reglas("fase").puntos(_f[0], 0.5, {"por_id": {}}) == [(_f[0]["x"], _f[0]["y"])],
   "el evento `fase` con `lugar` se mide ahí (M3D6); sin él, en el centro de su pieza, como siempre")
ok(all(c.get("de") for c in R["mundo"]["alturas"]), "cada campo de relieve dice de qué pieza es (ctx.sueloBajo y la medida de la caja)")
_S = types.SimpleNamespace(suelo=lambda x, y: 9.0, suelo_base=lambda x, y: 1.0, alturas=[{"de": "loma", "tipo": "plano", "poligono": [-5, -5, 5, -5, 5, 5, -5, 5], "caja": [-5, -5, 5, 5], "z": 2.2},
                                                                                       {"de": "casa", "tipo": "plano", "poligono": [-5, -5, 5, -5, 5, 5, -5, 5], "caja": [-5, -5, 5, 5], "z": 6.0}])
ok(abs(ESC._suelo_de(_S, {"base": True, "de": "casa"})(0, 0) - 3.2) < 1e-9 and ESC._suelo_de(_S, {"base": False, "de": "casa"})(0, 0) == 9.0
   and ESC._suelo_de(_S, {"base": True, "de": "loma"})(20, 20) == 1.0, "la caja de una pieza con relieve propio se mide sobre el relieve de las DEMÁS, no en el suelo del mundo")

# ---------- el flujo que se ve ----------
M = R["_moviles"]["bajan"]
ok(len(M) > 0 and M.en(0.0, 0)[5], "flujo: `n: 0` está en su carril en t = 0")
largo = R["mundo"]["caminos"]["camino.carril-2"][-1][2]
ok(all(M.s_en(0.0, n)[0] <= largo + 1e-6 and M.s_en(12.0, n)[0] >= -1e-6 for n in range(len(M))), "flujo: ningún vehículo viaja si nunca entra a su carril")

# ---------- M3D20: el rótulo que tapa ----------
ver = [{"t": 0.0, "mira": [-140, -290], "dist_m": 70, "azimut": 20, "elevacion": 20}, {"t": 12.0, "mira": [-140, -290], "dist_m": 60, "azimut": 30, "elevacion": 20}]
mt = maqueta([CAFETAL, QUIETA], camara=ver, marcas=[{"t": 3.2, "hasta": 6.0, "lugar": [-140, -290], "texto": "Cosecha", "alto": 0}])
fa, av = M3.revisar_m(mt, ["9:16"])
ok(any(x.startswith("M3D20 ") and "quieta" in x for x in av), "M3D20: la marca sobre la persona debía avisar: %s" % [x[:60] for x in av])
ok(not any(x.startswith("M3D20") for x in fa), "M3D20 es un aviso, no una falla")
mt["marcas"][0]["alto"] = 220
ok(not any(x.startswith("M3D20 ") for x in M3.revisar_m(mt, ["9:16"])[1]), "M3D20: con la tarjeta arriba (`alto` 220) ya no avisa")

# ---------- la maqueta mínima del banco de pruebas ----------
V = M3.vocabulario()
mm = MM.maqueta_minima("pieza", "carretera", V["carretera"])
try:
    M3.resolver(mm[0], "9:16", [])
    ok("esquema" in mm[3], "maqueta mínima de carretera: debía armarse sobre un esquema (%s)" % mm[3])
except Exception as e:
    ok(False, "maqueta mínima de piezas/carretera no se resuelve: %s" % str(e)[:120])

# m279 / m280 / m380: la cámara mira el ejemplo a su distancia de lectura; `necesita` trae las luces; la pieza del ejemplo
# se respeta (transformar sobre «trebol» arma un trébol, no un actor); la otra hora es de verdad otra
mm = MM.maqueta_minima("pieza", "beneficioseco", V["beneficioseco"])
k0 = mm[0]["camara"][0]
d = V["beneficioseco"]["distancia_m"]
ok(k0.get("dist_m") == (d[0] + d[1]) / 2.0, "m279: la cámara de la mínima debía ir a media distancia de lectura (%s): %s" % (d, k0))
for t in ("encender", "parpadear", "transformar", "terremoto"):
    r = MM.maqueta_minima("evento", t, V[t])
    try:
        M3.resolver(copy.deepcopy(r[0]), "9:16", [])
    except Exception as e:
        ok(False, "maqueta mínima de eventos/%s no se resuelve: %s" % (t, str(e)[:140]))
ok(any(p["tipo"] == "luces" for p in MM.maqueta_minima("evento", "encender", V["encender"])[0]["mundo"]["piezas"]), "m280: `necesita` debía traer las luces")
ok([p["tipo"] for p in MM.maqueta_minima("evento", "transformar", V["transformar"])[0]["mundo"]["piezas"]] == ["trebol"], "m380: la pieza «trebol» del ejemplo debía ser un trebol")
o, nombre = MM.otra_hora({"estilo": "noche", "mundo": {"escala": "esquema"}})
ok(o and o["mundo"]["hora"] == "noche" and o["estilo"] != "noche", "m279: la otra hora de un estilo sin horas es el estilo con horas DE NOCHE: %s" % nombre)
o, nombre = MM.otra_hora({"estilo": MM.estilo_con_horas(), "mundo": {"escala": "esquema", "hora": "noche"}})
ok(o and o["mundo"]["hora"] == "dia", "m279: de noche, la otra hora es de día: %s" % nombre)

# ---------- m354: el texto 2D de un evento (el contador de correranios) cuenta como tarjeta en M3D4 ----------
mc = MM.maqueta_minima("evento", "correranios", V["correranios"])[0]
mc["marcas"] = [{"t": 0.6, "hasta": 3.6, "lugar": mc["camara"][0]["mira"], "texto": "Laguna del Tigre y alrededores", "alto": 300}]
ok(any(x.startswith("M3D4 ") and "correranios" in x for x in M3.revisar_m(copy.deepcopy(mc), ["9:16"])[0]),
   "m354: el contador de correranios sobre la tarjeta de una marca debía fallar M3D4")
mc["marcas"][0]["alto"] = 110
ok(not any(x.startswith("M3D4 ") and "correranios" in x for x in M3.revisar_m(copy.deepcopy(mc), ["9:16"])[0]),
   "m354: con la marca debajo del contador, M3D4 no debía fallar")

# m411: a escala pais, check dibuja también la hoja en estilo claro cuando el estilo de la maqueta es oscuro
ok(MM.estilo_oscuro("noche") and not MM.estilo_oscuro(MM.ESTILO_CLARO) and MM.ESTILO_CLARO in M3.catalogo_estilos(),
   "m411: noche es oscuro y %s es el estilo claro del catálogo" % MM.ESTILO_CLARO)

# ---------- m370: el vigía del render (un render colgado al arrancar el navegador se detiene, uno que avanza no) ----------
_cuelga = [sys.executable, "-c", "import time; print('@hf-progress ' + '{\"code\": \"start_browsers\"}', flush=True); time.sleep(20)"]
_anda = [sys.executable, "-c", "import time\nfor i in range(4):\n print('@hf-progress {\"code\": \"capture\", \"done\": %d}' % i, flush=True); time.sleep(0.6)"]
ok(M3.correr_vigilado(_cuelga, RAIZ, None, 60, 1.5)[0].returncode == M3.VIGIA_RC, "m370: un render sin cuadros en el navegador debía detenerlo el vigía")
ok(M3.correr_vigilado(_anda, RAIZ, None, 60, 1.5)[0].returncode == 0, "m370: un render que saca cuadros no debía detenerlo el vigía")
# m402, m408, m417: la captura que llegó a uno del final y se queda codificando no la cuenta el vigía
_fin = [sys.executable, "-c", "import time; print('@hf-progress ' + '{\"code\": \"capture\", \"done\": 9, \"total\": 10}', flush=True); time.sleep(3)"]
_medio = [sys.executable, "-c", "import time; print('@hf-progress ' + '{\"code\": \"capture\", \"done\": 5, \"total\": 10}', flush=True); time.sleep(20)"]
ok(M3.correr_vigilado(_fin, RAIZ, None, 60, 1.5)[0].returncode == 0, "m408: a un cuadro del final la captura ya terminó; el vigía no debía detenerla")
ok(M3.correr_vigilado(_medio, RAIZ, None, 60, 1.5)[0].returncode == M3.VIGIA_RC, "m408: una captura a la mitad sin cuadros nuevos sí la detiene el vigía")
# m541: (1) los cuadros de otra fase (extract_video: la placa) no dan la captura por terminada: una captura a la mitad tras
# extraer 10 de 10 se detiene; (2) HyperFrames reintentando por dentro (vuelve a start_browsers y a capture sin pasar del
# cuadro en que se quedó) no renueva el reloj; (3) en macOS el render corre bajo caffeinate
_placa = [sys.executable, "-c", "import time\nprint('@hf-progress ' + '{\"code\": \"extract_video\", \"done\": 10, \"total\": 10}', flush=True)\n"
          "print('@hf-progress ' + '{\"code\": \"capture\", \"done\": 4, \"total\": 10}', flush=True); time.sleep(20)"]
_reintenta = [sys.executable, "-c", "import time\nprint('@hf-progress ' + '{\"code\": \"capture\", \"done\": 6, \"total\": 20}', flush=True)\n"
              "for i in range(40):\n print('@hf-progress ' + '{\"code\": \"%s\", \"done\": %d, \"total\": 20}' % (('start_browsers', 0) if i % 2 else ('capture', 3)), flush=True); time.sleep(0.5)"]
ok(M3.correr_vigilado(_placa, RAIZ, None, 60, 1.5)[0].returncode == M3.VIGIA_RC, "m541: con la placa ya extraída, una captura a la mitad sin cuadros nuevos sí la detiene el vigía")
ok(M3.correr_vigilado(_reintenta, RAIZ, None, 60, 1.5)[0].returncode == M3.VIGIA_RC, "m541: los reintentos internos sin un cuadro nuevo no renuevan el reloj del vigía")
ok(M3.despierto(["x"]) == (["caffeinate", "-dimsu", "x"] if sys.platform == "darwin" and shutil.which("caffeinate") else ["x"]), "m541: en macOS el render corre bajo caffeinate")

for x in F:
    print("FALLA", x)
print("maqueta_relieve: %s" % ("OK" if not F else "%d falla(s)" % len(F)))
sys.exit(1 if F else 0)
