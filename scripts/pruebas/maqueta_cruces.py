#!/usr/bin/env python3
"""m613 · lo que vive DURANTE un fundido entre dos tramos (maqueta_tramos.cruces, dentro de M3D13), sin render (≈ 5 s):

  base       video/maqueta/fixture/tramos.json no tiene nada vivo en su fundido (4.7–5.3 s): ni fallas ni avisos nuevos
  marca      una marca que SALE viva durante el fundido (hasta > límite − fundido/2) o que ENTRA a medias (t < límite +
             fundido/2): con `oficio` 2 es FALLA M3D13; sin `oficio` (una maqueta anterior), AVISO y pasa igual
  borde      justo medio fundido antes (o después) del límite ya no cuenta
  gemela     la misma marca en los DOS tramos (termina en el límite en uno y empieza ahí en el otro) no se apaga: pasa
  anotacion  una anotación viva en el fundido cuenta como una marca
  cifra      una cifra que entra o sale dentro del fundido cuenta; una que lo cruza entero, no
  corte      en un `corte` no hay cruce: nada
  oscuro     un `oscuro` antes del segundo 8 es AVISO (también con oficio 2: nunca falla); después del 8, nada
  pistas     video3d.pistas_fundido: para lo que SALE, el `aplicar … --set dura=X` listo (con --quitar hasta_dice si lo
             trae) o «no cabe» si no le alcanza el tiempo de lectura; sobre el sismo entregado, 5 marcas y 1 cifra
  entregado  el sismo entregado (sin `oficio`) sigue pasando `check`: sus 6 casos son avisos
  recorte    maqueta_tramos.recortar_cruces: lo que sale termina donde empieza el fundido y lo que entra empieza donde
             termina, si le queda su tiempo de lectura; si no (negativo), no se toca y sigue contando; la gemela no se toca
  construir  video3d.construir: un TRABAJO anterior a OFICIO_DESDE da la maqueta de siempre (con sus casos, sin `oficio`);
             el mismo guion en un TRABAJO nuevo sale con `oficio` 2 y SIN casos (salvo el que no cabe), y solo cambian
             esos `t` / `hasta`; el sismo entregado, recortado, pasa sin ningún `aplicar`

Uso: python3 scripts/pruebas/maqueta_cruces.py   · exit 0 ok · 1 falla
"""
import copy
import json
import os
import re
import shutil
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3  # noqa: E402
import maqueta_tramos as TR  # noqa: E402
import video3d as V3  # noqa: E402

F = []
BASE = M3.cargar_json(M3.FIXTURE_TRAMOS)   # campo 0–5 · país 5–11 (fundido 0.6) · costa 11–15 (corte)
SISMO = os.path.join(RAIZ, "videos3d", "2026-11-30-sismo-tiquisate")


def ok(cond, que):
    if not cond:
        F.append(que)
    return bool(cond)


def con(cambio=None, oficio=None):
    m = copy.deepcopy(BASE)
    if oficio:
        m["oficio"] = oficio
    if cambio:
        cambio(m)
    return m


def hallazgos(cambio=None):
    return TR.cruces(con(cambio))


def revisar(cambio=None, oficio=None):
    f, a = M3.revisar_m(con(cambio, oficio), ["9:16", "4:5"])
    return [x for x in f if "fundido de" in x or "`oscuro`" in x], [x for x in a if "fundido de" in x or "`oscuro`" in x], f


def prueba_recorte():
    """El recorte automático sobre el fixture (fundido de 4.7 a 5.3 s; «El pueblo · De aquí sale» se lee en 2.0 s)."""
    def caso(m):
        m["tramos"][0]["marcas"][0].update(t=1.0, hasta=5.0)                       # sale: cabe (3.7 s antes del fundido)
        m["tramos"][1]["marcas"][0].update(t=5.0, hasta=8.0)                       # entra: cabe (2.7 s después)
        m["capa"]["cifras"][0].update(t=2.0, hasta=5.1)                            # cifra que sale dentro del fundido
        m["capa"]["cifras"].append({"t": 5.2, "hasta": 8.5, "valor": "9", "rotulo": "de prueba"})   # cifra que entra dentro
    m = con(caso, oficio=2)
    ok(len(TR.cruces(m)[0]) == 4, "recorte: el caso tiene 4 cosas vivas en el fundido: %s" % len(TR.cruces(m)[0]))
    hechos = TR.recortar_cruces(m, M3)
    ok(len(hechos) == 4 and not TR.cruces(m)[0], "recorte: debía apartar las 4 y no dejar ninguna: %s · quedan %s" % (hechos, [h["texto"] for h in TR.cruces(m)[0]]))
    ok(m["tramos"][0]["marcas"][0]["hasta"] == 4.7 and m["tramos"][1]["marcas"][0]["t"] == 5.3 and m["capa"]["cifras"][0]["hasta"] == 4.7 and m["capa"]["cifras"][1]["t"] == 5.3,
       "recorte: lo que sale termina en 4.70 y lo que entra empieza en 5.30: %s" % [m["tramos"][0]["marcas"][0]["hasta"], m["tramos"][1]["marcas"][0]["t"],
                                                                                 m["capa"]["cifras"][0]["hasta"], m["capa"]["cifras"][1]["t"]])
    ok(m["tramos"][0]["marcas"][0]["t"] == 1.0 and m["tramos"][1]["marcas"][0]["hasta"] == 8.0, "recorte: el otro extremo de cada cosa no se mueve")
    ok(not [x for x in M3.revisar_m(m, ["9:16", "4:5"])[0] if x.startswith("M3D13")], "recorte: la maqueta recortada pasa M3D13 con oficio 2")
    # al cuadro y hacia fuera del cruce: un fundido de 0.5 s en 5.0 va de 4.75 a 5.25 (7.5 cuadros a cada lado)
    def medio(m_):
        caso(m_)
        m_["tramos"][1]["fundido_s"] = 0.5
    m = con(medio, oficio=2)
    TR.recortar_cruces(m, M3)
    ok(m["tramos"][0]["marcas"][0]["hasta"] == 4.7333 and m["tramos"][1]["marcas"][0]["t"] == 5.2667 and not TR.cruces(m)[0],
       "recorte: con medio fundido de 7.5 cuadros, redondea hacia fuera (4.7333 y 5.2667): %s" % [m["tramos"][0]["marcas"][0]["hasta"], m["tramos"][1]["marcas"][0]["t"]])
    # negativo: sin tiempo de lectura antes (o después) del fundido, no se toca y sigue contando
    def justa(m_):
        m_["tramos"][0]["marcas"][0].update(t=3.0, hasta=5.0)      # 1.7 s antes del fundido para 2.0 s de lectura
        m_["tramos"][1]["marcas"][0].update(t=5.0, hasta=6.5)      # 1.2 s después para «Huehuetenango · La salida» (1.4 s)
    m = con(justa, oficio=2)
    antes = copy.deepcopy(m)
    ok(TR.recortar_cruces(m, M3) == [] and m == antes and len(TR.cruces(m)[0]) == 2, "recorte (negativo): lo que no cabe no se recorta y M3D13 lo sigue contando")
    # la gemela (la misma marca en los dos tramos) no se toca
    def gemela(m_):
        a = m_["tramos"][0]["marcas"][0]
        a.update(t=1.0, hasta=5.0)
        m_["tramos"][1]["marcas"].insert(0, dict(a, t=5.0, hasta=7.5))
    m = con(gemela, oficio=2)
    antes = copy.deepcopy(m)
    ok(TR.recortar_cruces(m, M3) == [] and m == antes, "recorte (negativo): lo que está en los dos tramos no se toca")
    # una maqueta de un mundo, o sin fundidos: nada
    ok(TR.recortar_cruces(con(lambda m_: m_["tramos"][1].update(transicion="corte"), oficio=2), M3) == [], "recorte: sin fundido no hay nada que apartar")


def prueba_construir():
    """video3d.construir: el recorte entra SOLO con el oficio 2 (un TRABAJO preparado desde OFICIO_DESDE)."""
    fix = os.path.join(RAIZ, "sesiones", "_fixture_video3d")
    T = tempfile.mkdtemp(prefix="v3d-cruces-")
    try:
        os.makedirs(os.path.join(T, "base"))
        os.makedirs(os.path.join(T, "audio"))
        shutil.copyfile(os.path.join(fix, "datos.json"), os.path.join(T, "base", "datos.json"))
        st0 = M3.cargar_json(os.path.join(fix, "video3d.json"))
        # el guion de prueba en dos mundos (como scripts/pruebas/maqueta_tramos.py): el cierre pasa a un pueblo por fundido.
        # En la escena 3 la cifra «60 %» y la marca «Chimaltenango» (sin `dura`) viven hasta el final = el límite del tramo
        g = M3.cargar_json(os.path.join(fix, "guion.json"))
        pais = g.pop("mundo")
        g["mundos"] = {"pais": pais, "pueblo": {"escala": "esquema", "receta": "ciudad", "semilla": 3, "tamano_m": 1400, "protagonista": "casas",
                                                 "piezas": [{"id": "calles", "tipo": "calles"}, {"id": "casas", "tipo": "edificios"}],
                                                 "escena": {"que_pasa": "un pueblo cualquiera", "quien": "nadie", "con_que": "casas y calles", "se_mueve": "la cámara",
                                                            "sostiene": [{"que": "un pueblo genérico", "generico": True}], "ilustrativa": "caso de prueba de los cruces"}}}
        for e in g["escenas"]:
            e["mundo"] = "pais"
        g["escenas"][2]["marcas"][0].pop("dura", None)
        g["escenas"][-1].update(mundo="pueblo", transicion="fundido", eventos=[{"tipo": "resaltar", "lugar": "centro", "dur": 2.0}],
                                camara=[{"mira": "centro", "dist_m": 1300, "azimut": 0, "elevacion": 60}, {"al": "fin", "mira": "centro", "dist_m": 900, "azimut": 20, "elevacion": 50}])

        def construir(fecha):
            V3.escribir(os.path.join(T, "video3d.json"), dict(st0, fecha=fecha))
            st = V3.estado(T)
            _, _, loc = V3.revisar_guion(g, st, T)
            return V3.construir(T, g, loc, real=False)[0]
        viejo, nuevo = construir("2026-11-14"), construir(V3.OFICIO_DESDE)
        h_v, h_n = TR.cruces(viejo)[0], TR.cruces(nuevo)[0]
        ok("oficio" not in viejo and sorted(x["texto"] for x in h_v) == ["60 %", "Chimaltenango"],
           "construir (negativo): un TRABAJO anterior da la maqueta de siempre, con la cifra y la marca vivas en el fundido: %s" % [(x["clase"], x["texto"]) for x in h_v])
        ok(nuevo.get("oficio") == 2 and "60 %" not in [x["texto"] for x in h_n], "construir: en un TRABAJO nuevo la cifra «60 %%» ya no cae en el fundido: %s" % [x["texto"] for x in h_n])
        # lo que quede es solo lo que no cabe (la marca entra con la última palabra de la escena: sin sitio para leerse)
        for x in h_n:
            if not ok(x["clase"] == "marca", "construir: en el TRABAJO nuevo sigue en el fundido algo que sí cabía: %s" % x["msg"][:120]):
                continue
            o = nuevo["tramos"][x["tramo"]]["marcas"][x["indice"]]
            ok(x["clase"] == "marca" and x["desde"] - x["t"] < M3.lectura_s(o.get("texto"), o.get("sub")), "construir: lo que queda en el fundido es solo lo que no cabe antes de él: %s" % x["msg"][:120])
        # y nada más cambia: quitando `oficio` y devolviendo esos `hasta`, es la misma maqueta
        igual = copy.deepcopy(nuevo)
        igual.pop("oficio")
        igual["fecha"] = viejo.get("fecha")   # m552: la fecha del TRABAJO viaja en la maqueta (no dibuja nada)
        cambiados = 0
        for x in h_v:
            a = viejo["capa"]["cifras"][x["indice"]] if x["tramo"] is None else viejo["tramos"][x["tramo"]]["marcas"][x["indice"]]
            b = igual["capa"]["cifras"][x["indice"]] if x["tramo"] is None else igual["tramos"][x["tramo"]]["marcas"][x["indice"]]
            if b["hasta"] != a["hasta"]:
                cambiados += 1
                ok(abs(b["hasta"] - x["desde"]) <= 1.0 / 30 + 1e-6 and b["hasta"] <= x["desde"] + 1e-6, "construir: «%s» termina donde empieza el fundido (%.2f): %s" % (x["texto"], x["desde"], b["hasta"]))
                b["hasta"] = a["hasta"]
        ok(cambiados >= 1 and igual == viejo, "construir: entre el TRABAJO viejo y el nuevo solo cambian `oficio` y los `hasta` recortados (%d)" % cambiados)
        p = V3.pistas_fundido(T, g, nuevo)
        ok(len(p) == len(h_n) and all("no cabe acortarla" in x for x in p), "construir: lo que no cabe sale en las pistas con su arreglo: %s" % p)
    finally:
        shutil.rmtree(T, ignore_errors=True)
    # el sismo entregado: con oficio 2 y recortado, pasa M3D13 sin ningún `aplicar` (la maqueta entregada no se toca: es una copia)
    if os.path.exists(os.path.join(SISMO, "maqueta.json")):
        m = dict(json.load(open(os.path.join(SISMO, "maqueta.json"), encoding="utf-8")), oficio=2)
        hechos = TR.recortar_cruces(m, M3)
        ok(len(hechos) == 6 and not TR.cruces(m)[0] and not [x for x in M3.revisar_m(m, ["9:16", "4:5"])[0] if x.startswith("M3D13")],
           "construir: el sismo con oficio 2 queda sin casos tras el recorte (6 recortes): %s" % hechos)


def main():
    # ── base
    h, av = hallazgos()
    f13, a13, f = revisar(oficio=2)
    ok(not h and not av and not f, "base: el fixture de tramos no tiene nada vivo en su fundido y pasa con oficio 2: %s · %s" % (h, f[:2]))

    # ── marca que sale viva: FALLA con oficio 2, AVISO sin él
    sale = lambda m: m["tramos"][0]["marcas"][0].update(hasta=5.0)   # noqa: E731
    h, _ = hallazgos(sale)
    ok(len(h) == 1 and h[0]["clase"] == "marca" and h[0]["lado"] == "sale" and h[0]["tramo"] == 0 and h[0]["indice"] == 0 and abs(h[0]["desde"] - 4.7) < 1e-6
       and abs(h[0]["fin"] - 5.3) < 1e-6 and h[0]["msg"].startswith("M3D13 tramo 1 «campo»: la marca «El pueblo» sigue viva hasta 5.00 s"),
       "marca: la que termina en el límite debía contarse con su ventana 4.70–5.30: %s" % h)
    msg = h[0]["msg"] if h else ""
    ok("4.70 s o antes" in msg and "`dura`" in msg and "frase anterior" in msg, "marca: el mensaje dice cómo arreglarlo: %s" % msg)
    f13, a13, f = revisar(sale, oficio=2)
    ok(len(f13) == 1 and f13[0].startswith("M3D13 ") and not a13, "marca: con oficio 2 debía ser UNA falla M3D13: %s · %s" % (f13, a13))
    f13, a13, f = revisar(sale)
    ok(not f and len(a13) == 1 and a13[0].startswith("M3D13 "), "marca (negativo): sin `oficio` es un aviso y la maqueta pasa: fallas %s · avisos %s" % (f[:2], a13))
    f13, a13, f = revisar(sale, oficio=1)
    ok(not f and len(a13) == 1, "marca (negativo): con oficio 1 también es aviso: %s" % f[:2])
    entra = lambda m: m["tramos"][1]["marcas"][0].update(t=5.0)   # noqa: E731
    h, _ = hallazgos(entra)
    ok(len(h) == 1 and h[0]["lado"] == "entra" and h[0]["tramo"] == 1 and "5.30 s o después" in h[0]["msg"], "marca: la que entra en el límite también cuenta: %s" % h)
    ok(len(revisar(entra, oficio=2)[0]) == 1, "marca: la que entra a medias falla con oficio 2")

    # ── borde: medio fundido antes / después ya no cuenta
    ok(not hallazgos(lambda m: m["tramos"][0]["marcas"][0].update(hasta=4.7))[0], "borde: una marca que termina justo en 4.70 no cuenta")
    ok(len(hallazgos(lambda m: m["tramos"][0]["marcas"][0].update(hasta=4.72))[0]) == 1, "borde: una que termina en 4.72 sí")
    ok(not hallazgos(lambda m: m["tramos"][1]["marcas"][0].update(t=5.3))[0], "borde: una marca que entra justo en 5.30 no cuenta")
    ok(len(hallazgos(lambda m: m["tramos"][1]["marcas"][0].update(t=5.28))[0]) == 1, "borde: una que entra en 5.28 sí")

    # ── gemela: la misma marca en los dos tramos, sin hueco
    def gemela(m):
        a = m["tramos"][0]["marcas"][0]
        a.update(hasta=5.0)
        m["tramos"][1]["marcas"].insert(0, dict(a, t=5.0, hasta=5.6))
    ok(not hallazgos(gemela)[0], "gemela: la misma marca en los dos tramos no debía contarse: %s" % hallazgos(gemela)[0])

    def casi_gemela(m):
        gemela(m)
        m["tramos"][1]["marcas"][0]["texto"] = "Otro pueblo"
    ok(len(hallazgos(casi_gemela)[0]) == 2, "gemela (negativo): con otro texto son dos marcas distintas, las dos vivas en el fundido")

    # ── anotación
    def anota(m):
        m["tramos"][0]["anotaciones"] = [{"tipo": "pulso", "t": 2.0, "hasta": 5.0, "lugar": "pueblo"}]
    h, _ = hallazgos(anota)
    ok(len(h) == 1 and h[0]["clase"] == "anotacion" and "la anotación «pulso»" in h[0]["msg"], "anotacion: viva hasta el límite debía contarse: %s" % h)

    # ── cifra
    cifra = lambda t, hasta: (lambda m: m["capa"]["cifras"].__setitem__(0, dict(m["capa"]["cifras"][0], t=t, hasta=hasta)))   # noqa: E731
    h, _ = hallazgos(cifra(3.0, 5.0))
    ok(len(h) == 1 and h[0]["clase"] == "cifra" and h[0]["lado"] == "sale" and h[0]["tramo"] is None and "la cifra «560 km» sale a los 5.00 s" in h[0]["msg"],
       "cifra: la que sale en el límite debía contarse: %s" % h)
    h, _ = hallazgos(cifra(5.1, 8.0))
    ok(len(h) == 1 and h[0]["lado"] == "entra", "cifra: la que entra dentro del fundido debía contarse: %s" % h)
    ok(not hallazgos(cifra(3.0, 6.5))[0], "cifra (negativo): la que cruza el fundido entera no cuenta")
    ok(not hallazgos(cifra(3.0, 4.7))[0] and not hallazgos(cifra(5.3, 8.0))[0], "cifra (negativo): fuera de la ventana no cuenta")

    # ── corte: no hay cruce
    def al_corte(m):
        m["tramos"][1]["marcas"][1].update(hasta=11.0)
        m["capa"]["cifras"][0]["hasta"] = 11.0
    ok(not hallazgos(al_corte)[0], "corte (negativo): lo que termina en un corte no cuenta: %s" % hallazgos(al_corte)[0])

    # ── oscuro: aviso antes del segundo 8, siempre aviso
    oscuro = lambda m: m["tramos"][1].update(transicion="oscuro")   # noqa: E731
    h, av = hallazgos(oscuro)
    ok(not h and len(av) == 1 and av[0].startswith("M3D13 tramo 2 «ruta»: entra por `oscuro` a los 5.0 s") and "`fundido` o por `corte`" in av[0],
       "oscuro: a los 5 s debía avisar y decir el arreglo: %s" % av)
    f13, a13, f = revisar(oscuro, oficio=2)
    ok(not f and len(a13) == 1, "oscuro: es aviso también con oficio 2 (nunca falla): fallas %s · avisos %s" % (f[:2], a13))
    ok(TR.OSCURO_PRONTO_S == 8.0 and not hallazgos(lambda m: m["tramos"][2].update(transicion="oscuro"))[1], "oscuro (negativo): a los 11 s no avisa")
    ok(not hallazgos(lambda m: (oscuro(m), m["tramos"][0]["marcas"][0].update(hasta=5.0)))[0], "oscuro: lo que termina en un paso por negro no es un fundido")

    # ── pistas: el `aplicar` listo, sobre el sismo entregado (solo se lee)
    if ok(os.path.exists(os.path.join(SISMO, "maqueta.json")) and os.path.exists(os.path.join(SISMO, "guion.json")), "pistas: falta el sismo entregado (%s)" % SISMO):
        m = json.load(open(os.path.join(SISMO, "maqueta.json"), encoding="utf-8"))
        g = json.load(open(os.path.join(SISMO, "guion.json"), encoding="utf-8"))
        ok(M3.oficio(m) == 1, "entregado: el sismo entregado no lleva `oficio`")
        h, av = TR.cruces(m)
        ok(sorted((x["clase"], x["texto"]) for x in h) == sorted([("marca", "Monitoreo en todo el país"), ("marca", "Epicentro"), ("marca", "Suchitepéquez"),
           ("marca", "Placa de Cocos"), ("marca", "Fosa Mesoamericana"), ("cifra", "5.1")]) and not av,
           "entregado: el sismo tiene 5 marcas y 1 cifra vivas en sus fundidos: %s" % [(x["clase"], x["texto"]) for x in h])
        f, a = M3.revisar_m(m, ["9:16", "4:5"])
        ok(not f and sum(1 for x in a if x.startswith("M3D13 ") and "fundido de" in x) == 6, "entregado: el sismo sigue pasando y sus 6 casos son avisos: %s" % f[:2])
        f2, _ = M3.revisar_m(dict(m, oficio=2), ["9:16", "4:5"])
        ok(len(f2) == 6 and all(x.startswith("M3D13 ") for x in f2), "entregado (negativo): el mismo sismo con oficio 2 falla por sus 6 casos: %s" % [x[:60] for x in f2])
        p = V3.pistas_fundido(os.path.join(RAIZ, "sesiones", "video3d-sismo-tiquisate"), g, m)
        cmd = "python3 scripts/video3d.py aplicar sesiones/video3d-sismo-tiquisate --escena %d --elemento %s --set dura=%s"
        esperadas = [(2, "marcas:0", "3.2"), (4, "marcas:0", "6.4"), (4, "marcas:1", "5.6"), (4, "cifras:0", "3.9"), (5, "marcas:0", "5.0"), (5, "marcas:1", "2.2")]
        ok(len(p) == 6 and all(any((cmd % e) in x for x in p) for e in esperadas), "pistas: los 6 `aplicar` del sismo con su dura: %s" % [re.sub(r".*→ ", "", x) for x in p])
        ok(sum("--quitar hasta_dice" in x for x in p) == 1 and any("Placa de Cocos" in x and "--quitar hasta_dice" in x for x in p),
           "pistas: la marca con `hasta_dice` (Placa de Cocos) lo quita en el mismo ajuste")
        # sin sitio para leerse antes del fundido: no hay comando, se dice qué hacer
        m2 = copy.deepcopy(m)
        m2["tramos"][0]["marcas"][0]["t"] = 10.2   # entra 0.2 s antes del fundido (10.4)
        g2 = copy.deepcopy(g)
        p2 = [x for x in V3.pistas_fundido(SISMO, g2, m2) if "Monitoreo" in x]
        ok(len(p2) == 1 and "no cabe acortarla" in p2[0] and "aplicar" not in p2[0] and "`corte`" in p2[0], "pistas (negativo): sin tiempo de lectura no se sugiere `dura`: %s" % p2)
        # una maqueta de un solo mundo no tiene cruces
        ok(V3.pistas_fundido(SISMO, g, M3.cargar_json(M3.FIXTURE)) == [], "pistas: una maqueta de un mundo no da pistas")
    prueba_recorte()
    prueba_construir()
    # ── el gate vive en M3D13: no hay un número nuevo que actualizar en los rangos de las guías
    ok(M3.M3D_ULTIMO == 21 or "M3D%d" % M3.M3D_ULTIMO not in open(os.path.join(RAIZ, "scripts", "maqueta_tramos.py"), encoding="utf-8").read(),
       "el gate de los cruces es parte de M3D13: no debe estrenar un número de gate")
    for x in F:
        print("FALLA", x)
    print("maqueta_cruces: %s" % ("ok" if not F else "%d falla(s)" % len(F)))
    return 1 if F else 0


if __name__ == "__main__":
    sys.exit(main())
