#!/usr/bin/env python3
"""La portada compuesta para sí misma (m599) y la transición «acercamiento» (m600), sin render ni red (≈ 5 s):

  zona      maqueta3d.zona_portada: la fila, el pie y la cifra bajan; `centro_y` cae entre el titular y la fila (más abajo
            que el del video); modo pieza: nada
  oficio    resolver aplica `portada` solo con oficio ≥ 2 (sin oficio, la zona de siempre); un valor fuera del lienzo es
            M3D1; partir y capa_global la pasan a cada tramo
  vacía     maqueta_escena.portada_vacia: 0–1; la cámara de la portada más lejos da más suelo vacío que más cerca;
            video3d.pistas_portada no dice nada en una maqueta sin oficio
  guion     C3D6 acepta `portada_encuadre: {acercar: 0.7}` y rechaza 1.4 y otras claves; C3D12 acepta `acercamiento` desde
            OFICIO_DESDE y lo rechaza antes
  acerc.    maqueta_tramos.acercamientos: el que sale sube (lugar → mapa) con una clave de paso en el límite y su última
            clave medio fundido después; el que entra empieza más cerca y llega a su primera clave; pasan M3D13 y M3D3 con
            la cámara continua (oficio 2) y con la de siempre; una clave fuera del tramo SIN acercamiento sigue fallando
Exit 0 ok · 1 falla. Uso: python3 scripts/pruebas/maqueta_portada.py"""
import copy
import os
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3  # noqa: E402
import maqueta_escena as ESC  # noqa: E402
import maqueta_tramos as TR  # noqa: E402
import video3d as V3  # noqa: E402

F = []


def ok(cond, que):
    if not cond:
        F.append(que)


# ---------- zona ----------
for f in ("9:16", "4:5"):
    z = M3.zona_portada(f, {"kicker": "LUNES", "texto": "Dos sismos en una mañana"})
    Z = M3.ZONAS[f]
    ok(z["fila_y"] > Z["fila_y"] and z["centro_y"] > Z["centro_y"], "zona %s: la fila y el centro de la portada bajan (%s)" % (f, z))
    tit = M3.CT.caja_titular(dict(Z, **z), {"kicker": "LUNES", "texto": "Dos sismos en una mañana"})[3]
    ok(tit < z["centro_y"] < z["fin_marcas"], "zona %s: centro_y entre el titular (%d) y la fila (%s)" % (f, tit, z))
ok(M3.zona_portada("950x1040") == {}, "zona: en modo pieza no hay portada")

# ---------- oficio y tramos ----------
BASE = M3.cargar_json(M3.FIXTURE_TRAMOS)
info, sub = TR.partir(BASE)[0]
P = {f: M3.zona_portada(f) for f in ("9:16", "4:5")}
R1 = M3.resolver(dict(copy.deepcopy(sub), portada=P), "9:16", [])
ok(R1["zona"]["centro_y"] == M3.ZONAS["9:16"]["centro_y"], "oficio: sin oficio la portada no cambia la zona")
R2 = M3.resolver(dict(copy.deepcopy(sub), portada=P, oficio=2), "9:16", [])
ok(R2["zona"]["centro_y"] == P["9:16"]["centro_y"] and R2["zona"]["fila_y"] == P["9:16"]["fila_y"], "oficio: con oficio 2 la zona es la de la portada")
try:
    M3.resolver(dict(copy.deepcopy(sub), portada={"9:16": {"centro_y": 5000}}, oficio=2), "9:16", [])
    ok(False, "oficio: un centro_y fuera del lienzo debía ser M3D1")
except M3.Falla as e:
    ok(e.args[0] == "M3D1", "oficio: un centro_y fuera del lienzo es M3D1 (%s)" % (e.args,))
mp = dict(copy.deepcopy(BASE), portada=P, oficio=2)
ok(all(s_.get("portada") == P for _, s_ in TR.partir(mp)) and TR.capa_global(mp).get("portada") == P, "tramos: partir y capa_global llevan `portada`")

# ---------- vacía ----------
R = M3.resolver(dict(copy.deepcopy(sub), oficio=2), "9:16", [])
v = ESC.portada_vacia(M3, R, 0.0)
ok(0.0 <= v <= 1.0, "vacía: es una fracción (%s)" % v)
VIVA = TR.partir(M3.cargar_json(os.path.join(RAIZ, "video", "maqueta", "fixture", "escena_viva.json")))[1][1]   # la tostaduría: cosas con volumen
lejos, cerca = copy.deepcopy(VIVA), copy.deepcopy(VIVA)
for m_, k in ((lejos, 3.0), (cerca, 1.0)):
    for c in m_["camara"]:
        c["dist_m"] = c["dist_m"] * k
vl = ESC.portada_vacia(M3, M3.resolver(lejos, "9:16", []), 0.0)
vc = ESC.portada_vacia(M3, M3.resolver(cerca, "9:16", []), 0.0)
ok(vl > vc, "vacía: más lejos debía dar más suelo vacío (lejos %.2f, cerca %.2f)" % (vl, vc))
ok(V3.pistas_portada(RAIZ, copy.deepcopy(BASE)) == [], "vacía: una maqueta sin oficio no avisa")
mp2 = dict(copy.deepcopy(BASE), oficio=2)
ok(V3.maqueta_portada(RAIZ, mp2, 0.0, acercar=0.5)["tramos"][0]["camara"][0]["dist_m"] == BASE["tramos"][0]["camara"][0]["dist_m"] * 0.5,
   "vacía: acercar 0.5 deja la cámara de la portada a la mitad")
ok("portada" not in V3.maqueta_portada(RAIZ, copy.deepcopy(BASE), 0.0), "vacía: la portada de un trabajo anterior sale como siempre")

# ---------- acercamiento ----------
def con_acerc(m):
    m["tramos"][1]["transicion"] = "acercamiento"
    m["tramos"][1].pop("fundido_s", None)
    return m


ma = con_acerc(copy.deepcopy(BASE))
hechos = TR.acercamientos(ma)
ok(len(hechos) == 1 and hechos[0][1] == "sale", "acercamiento: esquema → país sale (sube): %s" % hechos)
L, half = 5.0, TR.ACERCAMIENTO_S / 2
ca, cb = ma["tramos"][0]["camara"], ma["tramos"][1]["camara"]
ok(abs(ca[-1]["t"] - (L + half)) < 1e-3 and any(abs(k["t"] - L) < 1e-3 for k in ca), "acercamiento: el que sale pasa por el límite y termina medio fundido después")
ok(ca[-1]["dist_m"] > BASE["tramos"][0]["camara"][-1]["dist_m"], "acercamiento: el que sale termina más lejos")
ok(abs(cb[0]["t"] - (L - half)) < 1e-3 and cb[0]["dist_km"] < BASE["tramos"][1]["camara"][0]["dist_km"], "acercamiento: el que entra empieza antes del límite y más cerca")
ok(not TR.forma(ma), "acercamiento: M3D13 (la forma) pasa: %s" % TR.forma(ma)[:2])
for etiqueta, mm in (("continua", dict(copy.deepcopy(ma), oficio=2)), ("de siempre", copy.deepcopy(ma))):
    fm = [x for x in M3.revisar_m(mm, ["9:16", "4:5"])[0] if x[0] in ("M3D3", "M3D13")]
    ok(not fm, "acercamiento: la cámara %s pasa M3D3 y M3D13: %s" % (etiqueta, fm[:2]))
mal = copy.deepcopy(BASE)
mal["tramos"][0]["camara"].append(dict(mal["tramos"][0]["camara"][-1], t=5.2))
ok(any("fuera del tramo" in msg for _, msg in TR.forma(mal)), "acercamiento: sin él, una clave después del límite sigue fallando M3D13")
ok(TR.fundido({"transicion": "acercamiento"}) == TR.ACERCAMIENTO_S and TR.TRANSICIONES["acercamiento"] == "fade", "acercamiento: fundido corto, xfade fade")

# ---------- guion (C3D6, C3D12) ----------
FIXV = os.path.join(RAIZ, "sesiones", "_fixture_video3d")
if os.path.exists(os.path.join(FIXV, "guion.json")):
    import shutil
    import tempfile
    T = tempfile.mkdtemp(prefix="v3d-portada-")
    try:
        os.makedirs(os.path.join(T, "base"))
        os.makedirs(os.path.join(T, "audio"))
        shutil.copyfile(os.path.join(FIXV, "video3d.json"), os.path.join(T, "video3d.json"))
        shutil.copyfile(os.path.join(FIXV, "datos.json"), os.path.join(T, "base", "datos.json"))
        g = M3.cargar_json(os.path.join(FIXV, "guion.json"))
        st = V3.estado(T)
        c6 = lambda g_: [x for x in V3.revisar_guion(g_, st, T)[0] if "portada_encuadre" in x]   # noqa: E731
        ok(not c6(dict(g, portada_encuadre={"acercar": 0.7})), "C3D6: portada_encuadre acercar 0.7 debía pasar")
        ok(c6(dict(g, portada_encuadre={"acercar": 1.4})) and c6(dict(g, portada_encuadre={"zoom": 0.7})), "C3D6: acercar 1.4 u otra clave debía fallar")
        g2 = copy.deepcopy(g)
        pais = g2.pop("mundo")
        g2["mundos"] = {"pais": pais, "pueblo": {"escala": "esquema", "receta": "ciudad", "semilla": 3, "tamano_m": 1400, "protagonista": "casas",
                                                  "piezas": [{"id": "calles", "tipo": "calles"}, {"id": "casas", "tipo": "edificios"}],
                                                  "escena": {"que_pasa": "un pueblo cualquiera", "quien": "nadie", "con_que": "casas y calles", "se_mueve": "la cámara",
                                                             "sostiene": [{"que": "un pueblo genérico", "generico": True}], "ilustrativa": "caso de prueba"}}}
        for e in g2["escenas"]:
            e["mundo"] = "pais"
        g2["escenas"][-1].update(mundo="pueblo", transicion="acercamiento", camara=[{"mira": "centro", "dist_m": 1300, "azimut": 0, "elevacion": 60}])
        c12 = lambda fecha: [x for x in V3.revisar_guion(g2, dict(st, fecha=fecha), T)[0] if x.startswith("C3D12")]   # noqa: E731
        ok(not c12(V3.OFICIO_DESDE), "C3D12: acercamiento desde OFICIO_DESDE debía pasar: %s" % c12(V3.OFICIO_DESDE)[:2])
        ok(any("acercamiento" in x for x in c12("2026-11-30")), "C3D12: acercamiento en un trabajo anterior debía fallar")
    finally:
        shutil.rmtree(T, ignore_errors=True)
else:
    print("(sin sesiones/_fixture_video3d: no se prueban C3D6 ni C3D12)")

for x in F:
    print("FALLA", x)
print("maqueta_portada: %s" % ("ok" if not F else "%d falla(s)" % len(F)))
sys.exit(1 if F else 0)
