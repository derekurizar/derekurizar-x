#!/usr/bin/env python3
"""Lo que se mira, se ve (m610) y el mismo plano / el cierre casi negro (m612), sin render ni red (≈ 15 s):

  rayo        rayo_caja (el segmento ojo → punto contra una caja girada), la caja mínima de un edificio en diagonal, y
              `tapa`: no tapan la pieza propia, la cosa que contiene el punto ni un actor junto a él (positivos y negativos)
  cajas       cosas() dice de qué pieza es cada cosa (`de`), si es una parte (`parte`) y si su caja es la de la ficha de una
              pieza entera (`gruesa`: no tapa); el ambiente publica sus copas, pinos y ranchos (regla `tapan`) sin cambiar
              lo que llena el cuadro (M3D15–M3D17 miden lo mismo)
  M3D18       tapado (una casa entre la cámara y lo que mira), primer plano (esa casa llena el cuadro), tamaño (la cámara
              sigue a una persona desde 200 m: un punto) y la distancia de lectura sin margen (×1): FALLA con `oficio` 2 y
              AVISO sin él (los mismos textos); el caso base no dice nada; la persona que nunca se lee es solo aviso
  M3D20       el ancla de una marca detrás de la cadena volcánica: FALLA con `oficio` 2, AVISO sin él; con la cámara alta, nada
  capa        escribir_proyecto: con `oficio` 2 la marca viaja con `tapada` (los tramos del rayo) y sin él no; capa.js la
              apaga solo con OF2, con rampa y como función pura de t
  encuadre    `tapado` de maqueta_encuadre es el mismo rayo (no hay segunda implementación) y `medir` trae las filas nuevas
  breve       video3d_probar.arreglo arma el `encuadre … --ver <sujeto>` de una falla nueva
  entregado   en dos videos entregados lo nuevo sale como aviso, nunca como falla (el-trébol: el prisma; acuífero: el techo)
  m612        planos_quietos y pistas_plano: 6 s con la cámara casi quieta y sin nada nuevo avisan; con una marca en medio
              o un giro de verdad, no. pistas_cierre: un cierre de noche avisa «casi negro» y uno de día no
Exit 0 ok · 1 falla. Uso: python3 scripts/pruebas/maqueta_se_ve.py"""
import copy
import json
import os
import re
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3  # noqa: E402
import maqueta_encuadre as EN  # noqa: E402
import maqueta_escena as ESC  # noqa: E402
import video3d as V3  # noqa: E402
import video3d_probar as PR  # noqa: E402

F = []
VIVA = M3.cargar_json(os.path.join(M3.MOTOR, "fixture", "escena_viva.json"))
PAIS = M3.cargar_json(M3.FIXTURE)


def ok(cond, que):
    if not cond:
        F.append(que)
    return bool(cond)


def revisar(m):
    """(fallas, avisos) de M3D18 y M3D20 en los dos formatos."""
    f, a = M3.revisar_m(m, ["9:16", "4:5"])
    return [x for x in f if x.startswith(("M3D18", "M3D20"))], [x for x in a if "M3D18" in x or "M3D20" in x]


def con(cambio, oficio=2, base=VIVA):
    m = copy.deepcopy(base)
    if oficio:
        m["oficio"] = oficio
    cambio(m)
    return m


def finca(m):
    return m["mundos"]["finca"], m["tramos"][0]


# ---------- rayo ----------
caja = {"x": 0.0, "y": 0.0, "z0": 0.0, "l": 4.0, "a": 2.0, "h": 3.0, "dx": 1.0, "dy": 0.0}
ok(ESC.rayo_caja((0, -10, 1), (0, 10, 1), caja), "rayo: el segmento que cruza la caja debía dar tapado")
ok(not ESC.rayo_caja((0, -10, 5), (0, 10, 5), caja), "rayo negativo: por encima de la caja no la cruza")
ok(not ESC.rayo_caja((5, -10, 1), (5, 10, 1), caja), "rayo negativo: a un lado de la caja no la cruza")
ok(not ESC.rayo_caja((0, -10, 1), (0, -0.9, 1), caja), "rayo negativo: el punto sobre la cara de la caja (el último tramo no cuenta) no está tapado")
girada = dict(caja, dx=0.0, dy=1.0)   # la misma caja girada 90°: ahora mide 2 en x y 4 en y
ok(ESC.rayo_caja((-10, 1.5, 1), (10, 1.5, 1), girada) and not ESC.rayo_caja((-10, 1.5, 1), (10, 1.5, 1), caja), "rayo: la caja girada se cruza donde la recta no")
xs, ys = [0, 100, 110, 10], [0, 100, 90, -10]      # un edificio largo en diagonal
x, y, l, a, dx, dy = ESC._caja_minima(xs, ys)
ok(abs(l * a - 141.42 * 14.14) < 30 and l * a < 0.3 * (max(xs) - min(xs)) * (max(ys) - min(ys)), "caja mínima: un edificio en diagonal no es su caja alineada a los ejes (%.0f × %.0f)" % (l, a))
ok(ESC._en_poligono(55, 45, xs, ys) and not ESC._en_poligono(90, 10, xs, ys), "polígono: el punto de la esquina de la caja alineada no está en el edificio")
R0 = {"_set": type("S", (), {"escala": "esquema"})()}
cosa = dict(caja, de="casa-1", clave="casa", r=2.3, clase="objeto", nivel="objeto")
ok(ESC.tapa(R0, (0, -10, 1), (0, 10, 0.5), [cosa], 20.0) is cosa, "tapa: una cosa ajena en medio tapa")
ok(ESC.tapa(R0, (0, -10, 1), (0, 10, 0.5), [cosa], 20.0, propias={"casa-1"}) is None, "tapa negativo: lo de la pieza propia no tapa")
ok(ESC.tapa(R0, (0, -10, 1), (0, 0.5, 0.5), [cosa], 20.0) is None, "tapa negativo: la cosa que contiene el punto no tapa")
ok(ESC.tapa(R0, (0, -10, 1), (0, 3.0, 0.5), [cosa], 20.0, junto=3.5) is None and ESC.tapa(R0, (0, -10, 1), (0, 3.0, 0.5), [cosa], 20.0) is cosa,
   "tapa negativo: un actor junto al punto es lo que se mira, no lo que tapa")
ok(ESC.tapa(R0, (0, -10, 1), (0, 10, 0.5), [dict(cosa, gente=True)], 20.0, sin_gente=True) is None, "tapa negativo: una persona no tapa el ancla de una marca")

# ---------- cajas ----------
info, sub = EN.partes(M3, VIVA)[0]
R = M3.resolver(sub, "9:16", [])
cs = ESC.cosas(M3, R, 0.0)
ok(all("de" in c and "gruesa" in c and "parte" in c for c in cs), "cosas(): cada cosa dice de qué pieza es, si es una parte y si su caja es gruesa")
ok(next(c for c in cs if c["clave"] == "cafetal")["gruesa"] and not next(c for c in cs if c["clave"] == "cosechador")["gruesa"], "cosas(): la pieza entera es gruesa; el actor, no")
tp = ESC.tapan(M3, R, 0.0)
ok(any(k["clave"] == "un árbol" for k in tp) and any(k["clave"] == "un pino" for k in tp), "tapan: el ambiente publica sus copas y sus pinos (%s)" % sorted({k["clave"] for k in tp}))
ok(not any(k["clave"] == "cafetal" for k in tp) and any(k["clave"] == "cafetal" for k in ESC.tapan(M3, R, 0.0, gruesas=True)), "tapan: la caja de una pieza entera solo entra con gruesas=True (para estimar)")
amb = next(p for p in R["piezas"] if p["tipo"] == "ambiente")
cajas_amb = M3.reglas("ambiente").tapan(amb, 1.0)
n_arb = sum(len(amb["items"].get(k) or []) // 4 for k in ("copa", "alcorque", "pino", "rancho"))
ok(len(cajas_amb) == n_arb and all(k["h"] > 0 and k["l"] > 0 for k in cajas_amb), "ambiente.tapan: una caja por copa, alcorque, pino y rancho (%d de %d)" % (len(cajas_amb), n_arb))
ok(not any(c["clave"] in ("un árbol", "un pino", "un rancho") for c in cs), "las cajas del ambiente no entran en cosas(): M3D15–M3D17 miden lo mismo que antes")
info2, sub2 = EN.partes(M3, VIVA)[1]
R2 = M3.resolver(sub2, "9:16", [])
ok(any(k.get("pol") for k in ESC.tapan(M3, R2, 0.0)), "tapan: los edificios del set entran con su polígono")

# ---------- M3D18: base ----------
f, a = revisar(con(lambda m: None))
ok(not f and not a, "base con oficio 2: escena_viva.json no debía decir nada de M3D18 ni M3D20: %s %s" % (f[:2], a[:2]))


# ---------- M3D18: tapado y primer plano ----------
def casa_en_medio(m):
    finca(m)[0]["piezas"].append({"id": "estorbo", "tipo": "actor", "objeto": "casa", "lugar": [0, -38], "tamano": 1.6})


f, a = revisar(con(casa_en_medio))
ok(any("queda detrás de «casa»" in x and "desde el segundo" in x and "--ver ladera" in x for x in f), "tapado: una casa entre la cámara y lo que mira debía fallar M3D18 con su --ver: %s" % [x[:160] for x in f])
ok(any("«casa» llena hasta" in x and "primer plano" in x for x in f), "primer plano: esa casa llena el cuadro delante de lo que se mira: %s" % [x[:120] for x in f])
f1, a1 = revisar(con(casa_en_medio, oficio=None))
ok(not f1 and any("queda detrás de «casa»" in x and "con `oficio` 2 es falla" in x for x in a1), "fechado: sin oficio, lo mismo es un AVISO y no una falla: %s / %s" % (f1[:1], [x[:90] for x in a1][:2]))
f, a = revisar(con(lambda m: finca(m)[0]["piezas"].append({"id": "lejos", "tipo": "actor", "objeto": "casa", "lugar": [60, -26], "tamano": 1.6})))
ok(not any("casa" in x for x in f), "tapado negativo: la misma casa a un lado no tapa ni llena: %s" % [x[:120] for x in f])


# ---------- M3D18: tamaño ----------
def sigue(dist):
    def cambio(m):
        tr = finca(m)[1]
        tr["camara"] = [{"t": tr["desde"], "mira": {"actor": "cosechador-1"}, "dist_m": dist, "azimut": -10, "elevacion": 30},
                        {"t": tr["hasta"] - 0.3, "mira": {"actor": "cosechador-1"}, "dist_m": dist, "azimut": 0, "elevacion": 30}]
    return cambio


f, a = revisar(con(sigue(200)))
ok(any("«cosechador-1» (lo que la cámara sigue) mide" in x and "es un punto" in x for x in f), "tamaño: seguir a una persona desde 200 m debía fallar M3D18: %s" % [x[:140] for x in f])
f1, a1 = revisar(con(sigue(200), oficio=None))
ok(not any("mide" in x for x in f1) and any("«cosechador-1» (lo que la cámara sigue) mide" in x for x in a1), "tamaño fechado: sin oficio es aviso")
f, a = revisar(con(sigue(24)))
ok(not any("mide" in x for x in f), "tamaño negativo: seguirla desde 24 m no falla: %s" % [x[:140] for x in f])


def de_lejos(m):   # nadie la sigue: la cámara mira el cafetal (se lee a 15–130 m) desde 200 m todo el tramo
    tr = finca(m)[1]
    tr["camara"] = [{"t": tr["desde"], "mira": [0, -20], "dist_m": 200, "azimut": 0, "elevacion": 30}, {"t": tr["hasta"] - 0.3, "mira": [0, -20], "dist_m": 200, "azimut": 6, "elevacion": 30}]


f, a = revisar(con(de_lejos))
ok(any("«cosechador-1»" in x and "nunca pasa de" in x for x in a) and not any("nunca pasa de" in x for x in f), "gente: la persona que nunca se lee es un aviso (también con oficio 2): %s" % [x[:100] for x in a][:2])
ok(any("demasiado lejos" in x for x in f), "M3D18 sin margen: con oficio 2, a más de su distancia de lectura (×1) falla: %s" % [x[:100] for x in f])
f1, a1 = revisar(con(de_lejos, oficio=None))
ok(not any("demasiado lejos" in x for x in f1), "M3D18 sin oficio: 200 m no pasa del doble de la distancia de lectura del cafetal y no falla (como antes): %s" % [x[:100] for x in f1])
ok(ESC.lejos_x({"oficio": 2}) == 1.0 and ESC.lejos_x({}) == ESC.umbrales()["lejos_x"], "lejos_x: ×1 con el oficio 2 y el de la vara sin él")


# ---------- M3D20: el ancla ----------
def ancla(elev):
    def cambio(m):
        m["video"] = True
        m["camara"] = [{"t": 0.0, "mira": [-91.19, 14.45], "dist_km": 120, "azimut": 0, "elevacion": elev}, {"t": 6.0, "mira": [-91.19, 14.65], "dist_km": 120, "azimut": 0, "elevacion": elev + 22},
                       {"t": 12.0, "mira": [-91.19, 14.7], "dist_km": 108, "azimut": 0, "elevacion": elev + 34}]
        m["marcas"] = [{"t": 0.6, "hasta": 9.0, "lugar": [-91.19, 14.7], "texto": "Lago de Atitlán", "sub": "detrás de los volcanes"}]
    return cambio


f, a = revisar(con(ancla(9), base=PAIS))
ok(any(x.startswith("M3D20") and "el ancla de la marca «Lago de Atitlán» queda detrás de «el relieve»" in x for x in f), "ancla: detrás de la cadena volcánica debía fallar M3D20: %s" % [x[:140] for x in f])
f1, a1 = revisar(con(ancla(9), oficio=None, base=PAIS))
ok(not f1 and any("M3D20" in x and "queda detrás de «el relieve»" in x for x in a1), "ancla fechada: sin oficio es aviso: %s" % [x[:100] for x in a1])
f, a = revisar(con(ancla(50), base=PAIS))
ok(not any("ancla" in x for x in f + a), "ancla negativo: con la cámara alta el ancla se ve: %s" % [x[:100] for x in f + a])
f, a = revisar(con(lambda m: (ancla(9)(m), m.pop("video")), base=PAIS))
ok(not any("ancla" in x for x in f + a), "ancla: sin `video: true` (un caso de prueba de un mundo) el gate no corre")


# ---------- capa: el ancla tapada viaja y se apaga solo con oficio 2 ----------
def datos(m):
    with tempfile.TemporaryDirectory() as tmp:
        M3.escribir_proyecto(m, "9:16", tmp)
        for raiz, _, nombres in os.walk(tmp):
            if "datos.js" in nombres:
                txt = open(os.path.join(raiz, "datos.js"), encoding="utf-8").read()
                return json.loads(txt[txt.index("{"):txt.rindex("}") + 1])
    return {}


D2, D1 = datos(con(ancla(9), base=PAIS)), datos(con(ancla(9), oficio=None, base=PAIS))
tap = (D2.get("marcas") or [{}])[0].get("tapada")
ok(isinstance(tap, list) and tap and tap[0][0] <= 0.7 and 2.5 < tap[0][1] < 6.0, "capa: con oficio 2 la marca viaja con sus tramos `tapada`: %s" % tap)
ok("tapada" not in (D1.get("marcas") or [{}])[0], "capa: sin oficio la marca no lleva `tapada` (la maqueta viaja como siempre)")
ok(not [k for k in D2 if k.startswith("_") and k != "_prueba"], "capa: lo que las medidas anotan en R (_tapan, _ids…) no viaja al navegador: %s" % [k for k in D2 if k.startswith("_")])
js = open(os.path.join(M3.MOTOR, "capa.js"), encoding="utf-8").read()
ok(re.search(r"const aLaVista = \(o, t\) => \(o\.tapada \|\| \[\]\)\.reduce", js) and "* aLaVista(o, t)).toFixed(3)" in js, "capa.js: aLaVista apaga el pin en sus tramos tapados")
rama_of2 = js[js.index("if (OF2) {   // m605, m606"):js.index("const tope = p[1] - alto - ch;")]
ok("aLaVista(o, t)" in rama_of2 and js.count("aLaVista(") == 1, "capa.js: aLaVista solo se usa en la rama de oficio 2 (una maqueta anterior se dibuja igual)")
ok("Math.random" not in js and "Date.now" not in js, "capa.js sigue siendo función pura de t")

# ---------- encuadre: una sola implementación ----------
ok(not hasattr(EN, "_caja_tapa") and "M3.ESC.tapa(" in open(os.path.join(RAIZ, "scripts", "maqueta_encuadre.py"), encoding="utf-8").read(), "encuadre.tapado usa el rayo de maqueta_escena (no hay segunda implementación)")
mm = con(casa_en_medio)
info, sub = EN.partes(M3, mm)[0]
Rs, fallas, _ = EN.revisar_tramo(M3, sub)
filas = EN.medir(M3, Rs["9:16"], 0.0, 4.0, [0, 1])
fila = next((x for x in filas if x["que"] == "nada delante de lo que se mira"), None)
ok(fila and not fila["ok"] and "casa" in fila["nota"], "encuadre --medir: la fila «nada delante de lo que se mira» sale ✗ con la casa en medio: %s" % fila)
ok(any(x["que"] == "primer plano que no es el sujeto" for x in filas), "encuadre --medir trae la fila del primer plano")
cam = M3.camara_en(Rs["9:16"]["camara"], 1.0)
suj = [EN.sujeto(M3, Rs["9:16"], "ladera", 1.0)]
ok(EN.tapado(M3, Rs["9:16"], cam, suj, 1.0)[1] == "casa", "encuadre.tapado: la casa tapa el lugar que se mira: %s" % (EN.tapado(M3, Rs["9:16"], cam, suj, 1.0),))

# ---------- breve: el comando listo ----------
g = {"escenas": [{"n": 1, "camara": [{}]}]}
partes = [({"n": 0}, {"camara": [{"t": 0.0, "_enc": ["camara", 1, 0]}]})]
x = {"regla": "M3D18", "tramo": (1, "finca", 0.0), "msg": "lo que la cámara mira (ladera) queda detrás de «casa» 4.5 s seguidos, desde el segundo 0.0 (tope 2.0 s): … · pruébalo: `video3d.py encuadre <TRABAJO> --escena <N> --ver ladera`"}
cmd = PR.arreglo(V3, os.path.join(RAIZ, "sesiones", "_fixture_video3d"), g, partes, x, [])
ok(cmd and "encuadre" in cmd and "--escena 1 --clave 0 --ver ladera" in cmd, "breve: la falla nueva trae su `encuadre … --ver ladera`: %s" % cmd)

# ---------- entregado: lo nuevo es aviso, nunca falla ----------
for slug, texto in (("2026-11-17-el-trebol", "«un edificio» llena hasta"), ("2026-11-24-acuifero-capital", "«un edificio» llena hasta")):
    ruta = os.path.join(RAIZ, "videos3d", slug, "maqueta.json")
    if not os.path.exists(ruta):
        continue
    m = M3.cargar_json(ruta)
    f, a = revisar(m)
    ok(M3.oficio(m) == 1 and not any(texto in x or "ancla" in x or "mide" in x for x in f) and any(texto in x for x in a), "%s: el primer plano sale como AVISO y no como falla: %s" % (slug, [x[:80] for x in f]))


# ---------- m612: el mismo plano ----------
def quieta(extra=None, giro=0):
    m = copy.deepcopy(PAIS)
    m["duracion_s"], m["eventos"], m["marcas"] = 14.0, [dict(PAIS["eventos"][0], t=0.0, dur=2.0)], []
    m["camara"] = [{"t": 0.0, "mira": "guatemala", "dist_km": 300, "azimut": 0, "elevacion": 50}, {"t": 4.0, "mira": "guatemala", "dist_km": 290, "azimut": 3, "elevacion": 51},
                   {"t": 9.0, "mira": "guatemala", "dist_km": 310, "azimut": 5 + giro, "elevacion": 50}]
    m["capa"] = dict(m["capa"], titulares=[dict(m["capa"]["titulares"][0], t=0.0, hasta=3.0)], cifras=[], cierre=dict(m["capa"]["cierre"], t=10.5))
    m["capa"].pop("seguir", None)
    if extra:
        extra(m)
    return m


R = M3.resolver(quieta(), "9:16", [])
vs = ESC.planos_quietos(M3, R)
ok(vs and vs[0][0] == 0.0 and vs[0][1] >= 10.0, "planos_quietos: tres claves casi iguales son UN plano: %s" % vs)
p = V3.pistas_plano(quieta())
ok(len(p) == 1 and p[0].startswith("C3D7 el mismo plano: de 2.0 a 10.5 s"), "el mismo plano: 8.5 s sin nada nuevo tras el evento avisan (hasta el velo del cierre): %s" % p)
p = V3.pistas_plano(quieta(lambda m: m["marcas"].extend([{"t": 5.0, "hasta": 8.0, "lugar": "guatemala", "texto": "Ciudad de Guatemala"}, {"t": 8.5, "hasta": 10.4, "lugar": "los-amates", "texto": "Los Amates"}])))
ok(p == [], "el mismo plano negativo: con una marca que entra en medio ya no pasan 5 s sin nada nuevo: %s" % p)
p = V3.pistas_plano(quieta(giro=60))
ok(not any("a 10.5 s" in x for x in p), "el mismo plano negativo: un giro de 60° cambia el plano: %s" % p)
ok(len(ESC.planos_quietos(M3, M3.resolver(quieta(giro=60), "9:16", []))) >= 2, "planos_quietos: el giro parte la ventana")

# ---------- m612: el cierre casi negro ----------
c = V3.pistas_cierre(PAIS)
ok(len(c) == 1 and c[0].startswith("C3D10 el último cuadro queda casi negro"), "cierre: el fixture de noche avisa «casi negro»: %s" % c)
r_n = V3.luz_del_cierre(PAIS)
r_d = V3.luz_del_cierre(dict(PAIS, estilo="color"))
ok(r_n and r_d and r_n[0] < V3.CIERRE_NEGRO < r_d[0] and V3.pistas_cierre(dict(PAIS, estilo="color")) == [], "cierre negativo: el mismo mundo en un estilo claro no avisa (%.3f frente a %.3f)" % (r_d[0] if r_d else -1, r_n[0] if r_n else -1))
ok(V3.pistas_cierre({"capa": {}}) == [] and V3.pistas_plano({"capa": {}, "duracion_s": 3}) == [], "las pistas no revientan con una maqueta a medias")

for x in F:
    print("FALLA", x)
print("maqueta_se_ve: %s" % ("OK" if not F else "%d falla(s)" % len(F)))
sys.exit(1 if F else 0)
