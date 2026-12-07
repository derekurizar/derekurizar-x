#!/usr/bin/env python3
"""Pruebas sin red ni render del temario y el sello de una serie (decisión del usuario, 2026-12-06): el gate común del
temario (serie.revisar_temario: SE21 en /serie, S3D8 en la serie 3D), SE21 dentro de serie.revisar_parte, el sello y los
chips de la parte (video.sello_de, video.chips_parte), los topes de la parte 1 (una escena y 10 s más), la escena del
temario como mesa propia en la mesa de archivo (video_hf.contexto_v → mesa.resolver) y su corte fijo en /youtube-long
(youtube.construir_indice). Lo anterior a VD.SERIE_TEMARIO_DESDE no cambia. Salida: 0 ok · 1 falla."""
import json
import os
import shutil
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import serie as SR  # noqa: E402
import video as VD  # noqa: E402

FALLAS = []
NUEVA, VIEJA = "2026-12-06", "2026-12-01"
PARTES = [{"n": 1, "titulo": "El primer horno", "pregunta": "¿Cómo nació La Espiga?"},
          {"n": 2, "titulo": "El terremoto", "pregunta": "¿Cómo sobrevivió La Espiga cuando la tierra tembló?"},
          {"n": 3, "titulo": "La última hornada", "pregunta": "¿Por qué cerró la panadería?"}]
BUENO = "Son tres partes. Hoy, el primer horno; en la segunda, el terremoto; en la tercera, la última hornada."
TMP = os.path.join(RAIZ, "sesiones", "_prueba_serie_temario")


def ok(cond, que):
    print(("ok    " if cond else "FALLA ") + que)
    if not cond:
        FALLAS.append(que)


def escenas(texto, en=3, n=6):
    E = [{"n": i, "texto": "Una oración de la escena %d." % i} for i in range(1, n + 1)]
    if texto is not None:
        E[en - 1] = dict(E[en - 1], texto=texto, temario_serie=True)
    return E


def st_de(n, fecha=NUEVA, M=3):
    return {"fecha": fecha, "formato": "historia-serie", "objetivo_s": 240,
            "serie": {"parte": n, "de": M, "slug": "zz-espiga", "titulo": PARTES[n - 1]["titulo"], "partes": PARTES[:M]}}


def main():
    # el gate común
    f, av = SR.revisar_temario(escenas(BUENO), PARTES, 1, 3, (3,))
    ok(not f, "el temario bueno pasa (%s)" % "; ".join(f))
    casos = [(None, "UNA escena", "sin temario"),
             ("Son tres partes. En la primera parte, el horno; en la segunda, el terremoto; en la tercera, la última hornada.", "primera parte", "«en la primera parte» (SE4)"),
             ("Son tres partes. Hoy, el horno de 1952; en la segunda, el terremoto; en la tercera, la última hornada.", "cifras", "un año"),
             ("Son tres partes. Hoy, el horno; en la segunda, el terremoto; en la tercera, cuatro mil panes.", "cifras", "un número en palabras"),
             ("Son tres partes. Hoy, el horno; en la segunda, el terremoto. Al final vas a ver por qué cerró.", "tercera", "sin la tercera parte"),
             ("Son tres partes. Hoy, el horno; en la segunda, el terremoto; en la tercera, vas a ver por qué cerró.", "vas a ver", "«vas a ver»"),
             ("Hoy, el primer horno; en la segunda, el terremoto; en la tercera, la última hornada.", "tres partes", "sin decir cuántas partes son"),
             ("Son tres partes. Hoy, el primer horno; en la segunda, una sorpresa; en la tercera, la última hornada.", "parte 2", "sin el tema de la parte 2"),
             (BUENO + " Y después, todo lo demás que pasó en la ciudad durante muchos años de trabajo y de pan.", "palabras", "largo")]
    for texto, clave, que in casos:
        f, _ = SR.revisar_temario(escenas(texto), PARTES, 1, 3, (3,))
        ok(any(clave in x for x in f), "SE21 falla %s" % que)
    f, _ = SR.revisar_temario(escenas(BUENO, en=2), PARTES, 1, 3, (3,))
    ok(any("escena 3" in x for x in f), "SE21: en la mesa el temario va en la escena 3 (la 2 es de la promesa)")
    ok(not SR.revisar_temario(escenas(BUENO, en=2), PARTES, 1, 3, (2, 3), "S3D8")[0], "S3D8: en 3D puede ir en la 2")
    f, _ = SR.revisar_temario(escenas(BUENO), PARTES, 2, 3, (3,))
    ok(any("solo en la parte 1" in x for x in f), "SE21: la parte 2 no lleva temario")
    ok(not SR.revisar_temario(escenas(None), PARTES, 2, 3, (3,))[0], "SE21: la parte 2 sin temario pasa")
    dos = "Son dos partes. Hoy, el primer horno; en la segunda, el terremoto."
    ok(not SR.revisar_temario(escenas(dos), PARTES[:2], 1, 2, (3,))[0], "SE21: una serie de dos partes")
    ok(not SR.revisar_temario(escenas(BUENO), PARTES, 1, 3, (3,), seg_real=10.2)[0], "SE21 con la voz real: 10.2 s avisa, no falla")
    ok(any("dura" in x for x in SR.revisar_temario(escenas(BUENO), PARTES, 1, 3, (3,), seg_real=11.6)[0]), "SE21 con la voz real: 11.6 s falla")

    # SE21 dentro de revisar_parte (la mesa): por fecha
    g = {"escenas": [dict(e, tipo="desarrollo") for e in escenas(None)], "cierre": {}, "caption": {}}
    ok(any(x.startswith("SE21") for x in SR.revisar_parte(g, st_de(1), None)), "revisar_parte: SE21 pide el temario en la parte 1 de una serie nueva")
    ok(not any(x.startswith("SE21") for x in SR.revisar_parte(g, st_de(1, VIEJA), None)), "revisar_parte: una serie anterior no lo pide")
    g["escenas"] = [dict(e, tipo="desarrollo") for e in escenas(BUENO)]
    ok(not any(x.startswith("SE21") for x in SR.revisar_parte(g, st_de(1), None)), "revisar_parte: con su temario pasa SE21")
    ok(any(x.startswith("SE21") for x in SR.revisar_parte(g, st_de(1, VIEJA), None)), "revisar_parte: una serie anterior no lleva `temario_serie`")
    ok(SR.rango_parte(st_de(1), False)[1] == SR.rango_parte(st_de(2), False)[1] + VD.TEMARIO_EXTRA_S, "SE7: la parte 1 suma los 10 s del temario")
    ok(SR.rango_parte(st_de(1, VIEJA), False) == SR.rango_parte(st_de(2, VIEJA), False), "SE7: una serie anterior no suma nada")
    ok(SR.partes_de(st_de(1)) == PARTES, "partes_de: las partes de video.json → serie.partes")

    # el sello y los chips
    ok(VD.sello_de(st_de(1, VIEJA)) is None, "sello_de: nada en una serie anterior")
    s1, s2 = VD.sello_de(st_de(1)), VD.sello_de(st_de(2))
    ok(s1["texto"] == "Parte 1 de 3" and not s1["nota"] and s1["etiqueta"] == "Parte 1/3", "sello de la parte 1: sin «Empieza por la Parte 1»")
    ok(s2["nota"] == VD.SELLO_RECORDATORIO and SR.RE_PARTE1_PERFIL.search(s2["nota"]), "sello de la parte 2: manda a la Parte 1, fijada en el perfil")
    ch = VD.chips_parte(st_de(2), "gancho", {})
    ok(len(ch) == 2 and ch[0].get("sello") and ch[0]["hasta"] == VD.SELLO_S and ch[1]["desde"] == VD.SELLO_S, "motor propio: el gancho lleva el sello y luego el chip")
    ok(VD.chips_parte(st_de(2), "desarrollo", {})[0]["texto"] == "Parte 2/3", "motor propio: las demás escenas, el chip chico")
    ok(not VD.chips_parte(st_de(2), "cierre", {}) and not VD.chips_parte(st_de(2), "desarrollo", {"seguir": {}}), "motor propio: ni el cierre ni la escena del «Sígueme»")
    viejo = VD.chips_parte(st_de(2, VIEJA), "gancho", {})
    ok(viejo == [{"texto": "Parte 2 de 3", "tono": "acento", "pos": "arriba", "desde": 0}] and not VD.chips_parte(st_de(2, VIEJA), "desarrollo", {}),
       "motor propio: una serie anterior, el chip de siempre solo en el gancho")

    # los topes de la parte 1 en /historia (una escena y 10 s más)
    import historia as HI  # noqa: E402
    shutil.rmtree(TMP, ignore_errors=True)
    os.makedirs(TMP)
    try:
        tops = {}
        for k, st in (("p1", st_de(1)), ("p2", st_de(2)), ("p1v", st_de(1, VIEJA))):
            VD.escribir(os.path.join(TMP, "video.json"), st)
            HI.aplicar_formato(TMP)
            tops[k] = (HI.ESCENAS_MAX, HI.OBJETIVO_DURO_S)
        ok(tops["p1"] == (tops["p2"][0] + 1, tops["p2"][1] + VD.TEMARIO_EXTRA_S), "historia: la parte 1 suma una escena y 10 s (H8, H5)")
        ok(tops["p1v"][0] == HI.ESCENAS_MAX_BASE or tops["p1v"][0] < tops["p1"][0], "historia: una serie anterior no suma")
    finally:
        shutil.rmtree(TMP, ignore_errors=True)
        HI.aplicar_formato(None)

    # /youtube-long: la escena del temario sale fija del montaje
    import youtube as YT  # noqa: E402
    P = {"n": 1, "E": {"escenas": [{"n": 1, "tipo": "gancho", "dur": 3.0, "palabras": []}, {"n": 2, "tipo": "desarrollo", "dur": 4.0, "palabras": []},
                                   {"n": 3, "tipo": "desarrollo", "dur": 8.0, "palabras": []}]},
         "guion": {"escenas": [{}, {}, {"temario_serie": True}]}}
    idx = YT.construir_indice([P, dict(P, n=2, guion={"escenas": [{}, {}, {}]})])
    ok("temario" in (idx[2]["marca"] or "") and not idx[1]["marca"], "/youtube-long: el temario de la parte 1 se quita fijo")

    # la mesa de archivo: la escena del temario es una mesa propia (la dibuja el script; el plano no la cubre)
    import video_hf as VH  # noqa: E402
    fx = os.path.join(RAIZ, "sesiones", "_fixture_mesa", "trabajo")
    shutil.copytree(fx, TMP, ignore=shutil.ignore_patterns("hf", "salida", "segs_mesa", "revision", "clips_tablero"))
    try:
        st = json.load(open(os.path.join(TMP, "video.json"), encoding="utf-8"))
        g = json.load(open(os.path.join(TMP, "guion.json"), encoding="utf-8"))
        g["escenas"][2]["temario_serie"] = True
        VD.escribir(os.path.join(TMP, "guion.json"), g)
        VD.escribir(os.path.join(TMP, "video.json"), dict(st, fecha=NUEVA, serie=dict(st["serie"], partes=PARTES)))
        ctx = VH.contexto_v(TMP)
        ok(ctx["es"][2].get("_propia") == "temario", "mesa: la escena del temario se marca como propia")
        P_ = json.load(open(os.path.join(TMP, "plano.json"), encoding="utf-8"))
        mesas, f = VH.resolver_v(ctx, P_)
        ok(any(M["clase"] == "temario" and M["idx"] == [2] for M in mesas), "mesa: el temario va en su propia mesa")
        ok(any("temario de la serie" in x for x in f), "mesa: un plano que cubre la escena del temario falla (YT18)")
        VD.escribir(os.path.join(TMP, "video.json"), dict(st, fecha=VIEJA))
        ok(not VH.contexto_v(TMP)["es"][2].get("_propia"), "mesa: una serie anterior no la marca")
    finally:
        shutil.rmtree(TMP, ignore_errors=True)

    print("\n%d falla(s)" % len(FALLAS))
    return 1 if FALLAS else 0


if __name__ == "__main__":
    sys.exit(main())
