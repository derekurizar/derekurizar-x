#!/usr/bin/env python3
"""Pruebas sin red ni render de la serie 3D y del estilo dominante de /video-3d (scripts/video3d.py): `preparar --serie`
(2 o 3 partes, la parte 2 hereda de la 1), los gates S3D1–S3D5 sobre el guion de la maqueta de prueba, la invitación en
la voz del cierre, el letrero de la Parte 1 en la capa y C3D1 (un estilo que domina no se repite sin preguntar). Usa la
maqueta `sesiones/_fixture_video3d` y un registro sintético. Salida: 0 ok · 1 falla."""
import argparse
import json
import os
import shutil
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import video3d as V  # noqa: E402

FX = os.path.join(RAIZ, "sesiones", "_fixture_video3d")
BASE = os.path.join(RAIZ, "sesiones", "_prueba_serie3d")
SERIE = "zz-prueba-serie3d"
FALLAS = []


def ok(cond, que):
    print(("ok    " if cond else "FALLA ") + que)
    if not cond:
        FALLAS.append(que)


def limpiar():
    shutil.rmtree(BASE, ignore_errors=True)
    shutil.rmtree(os.path.dirname(V.ruta_plan_serie(SERIE)), ignore_errors=True)


def preparar(slug, **kw):
    a = dict(slug=slug, tema="tema " + slug, desde=None, paleta=None, musica_tema=None, duracion=27, trabajo=os.path.join(BASE, slug),
             modo=None, serie=None, parte=None, de=None, titulo=None)
    a.update(kw)
    return V.cmd_preparar(argparse.Namespace(**a))


def main():
    limpiar()
    silencio = open(os.devnull, "w")
    salida, error = sys.stdout, sys.stderr
    try:
        sys.stdout = sys.stderr = silencio
        r_sin1 = preparar("p2", serie=SERIE, parte=2, de=3, musica_tema="movimiento")
        r_cuatro = preparar("p1", serie=SERIE, parte=1, de=4, musica_tema="movimiento")
        r_modo = preparar("p1", serie=SERIE, parte=1, de=3, musica_tema="movimiento", modo="pueblo")
        r_p1 = preparar("p1", serie=SERIE, parte=1, de=3, musica_tema="movimiento", titulo="La falla")
        r_p2 = preparar("p2", serie=SERIE, parte=2, de=3)
    finally:
        sys.stdout, sys.stderr = salida, error
    ok(r_sin1 == 1, "preparar: la parte 2 no se prepara sin la parte 1")
    ok(r_cuatro == 2, "preparar: una serie 3D no pasa de 3 partes")
    ok(r_modo == 2, "preparar: --serie no va con una saga (--modo)")
    ok(r_p1 == 0 and r_p2 == 0, "preparar: partes 1 y 2 de 3")
    st1, st2 = V.estado(os.path.join(BASE, "p1")), V.estado(os.path.join(BASE, "p2"))
    ok(st2["paleta"] == st1["paleta"] and st2["musica_tema"] == "movimiento", "la parte 2 hereda la paleta y el tema de la música")
    ok((st2.get("desde") or "").endswith("p1"), "la parte 2 toma los datos de la parte 1 (--desde)")
    plan = V.plan_serie(SERIE)
    ok(plan and [x["n"] for x in plan["partes"]] == [1, 2] and plan["de"] == 3, "serie.json lleva las dos partes")

    # los gates sobre el guion de la maqueta de prueba, como parte 2 de 3
    t = os.path.join(BASE, "p2")
    shutil.copyfile(os.path.join(FX, "datos.json"), os.path.join(t, "base", "datos.json"))
    g = json.load(open(os.path.join(FX, "guion.json"), encoding="utf-8"))
    st = dict(json.load(open(os.path.join(FX, "video3d.json"), encoding="utf-8")), serie=st2["serie"], paleta=st2["paleta"], duracion_s=27)
    V.escribir(os.path.join(t, "video3d.json"), st)
    f, _, _ = V.revisar_guion(g, st, t)
    for gate in ("S3D1", "S3D2", "S3D3", "S3D4"):
        ok(any(x.startswith(gate) for x in f), "%s falla en un guion que no sabe que es la parte 2" % gate)
    g["serie"] = dict(st2["serie"])
    g["escenas"][0].setdefault("titular", {})["kicker"] = "Parte 2 de 3"
    g["escenas"][-1]["invitacion"] = "Sígueme: en la tercera parte, por qué cayeron las casas de adobe."
    for k in g["caption"]:
        # V5h: la línea de la serie va antes de los hashtags, que cierran el caption
        g["caption"][k] = V.HT.al_final(g["caption"][k].rstrip() + "\nSerie · Parte 2 de 3. Empieza por la Parte 1, fijada en mi perfil.",
                                        titulo=(k == "shorts"))
    f, _, loc = V.revisar_guion(g, st, t)
    ok(not f, "el guion de la parte 2 pasa C3D y S3D (%s)" % "; ".join(f[:3]))
    ok(isinstance(loc, dict) and loc["escenas"][-1]["voz"].endswith("casas de adobe."), "la invitación es la última oración de la voz del cierre")
    if isinstance(loc, dict):
        m, _, _ = V.construir(t, g, loc, real=False)
        ok((m["capa"]["cierre"].get("nota") or "").startswith("Empieza por la Parte 1"), "la capa del cierre lleva «Empieza por la Parte 1 · fijada en mi perfil»")
    g3 = json.loads(json.dumps(g))
    g3["escenas"][-1]["invitacion"] = "Sigue viendo más videos."
    ok(sum(x.startswith("S3D3") for x in V.revisar_guion(g3, st, t)[0]) >= 2, "S3D3: una invitación que no pide seguir ni nombra la parte falla")
    g3 = json.loads(json.dumps(g))
    g3["estilo"]["id"] = "color"
    V.escribir(os.path.join(BASE, "p1", "guion.json"), dict(g, estilo=dict(g["estilo"], id="noche")))
    ok(any(x.startswith("S3D5") for x in V.revisar_guion(g3, st, t)[0]), "S3D5: la parte 2 no cambia el estilo global de la parte 1")
    sin = dict(st)
    sin.pop("serie")
    ok(any("invitacion" in x for x in V.revisar_guion(g, sin, t)[0]), "C3D8: `invitacion` fuera de una serie falla")

    # el sello y el temario (usuario, 2026-12-06): desde VD.SERIE_TEMARIO_DESDE el sello lo pone el script en el titular del
    # gancho (S3D2: el kicker ya no dice la parte), la etiqueta «Parte N/M» sigue hasta el cierre y la parte 1 lleva el temario (S3D8)
    os.remove(os.path.join(BASE, "p1", "guion.json"))   # el de la prueba de S3D5 (el mismo gancho: S3D6)
    stn = dict(st, fecha="2026-12-06")
    V.escribir(os.path.join(t, "video3d.json"), stn)   # construir lee el video3d.json del TRABAJO
    ok(any(x.startswith("S3D2") and "no repite la parte" in x for x in V.revisar_guion(g, stn, t)[0]), "S3D2 nuevo: el kicker del gancho no repite «Parte 2 de 3»")
    gn = json.loads(json.dumps(g))
    gn["escenas"][0]["titular"].pop("kicker", None)
    f, _, loc = V.revisar_guion(gn, stn, t)
    ok(not f, "S3D2 nuevo: la parte 2 sin kicker de parte pasa (%s)" % "; ".join(f[:3]))
    if isinstance(loc, dict):
        m, _, _ = V.construir(t, gn, loc, real=False)
        ti0 = m["capa"]["titulares"][0]
        ok((ti0.get("sello") or {}).get("texto") == "Parte 2 de 3" and (ti0["sello"].get("nota") or "").startswith("Empieza por la Parte 1")
           and ti0["sello"]["hasta"] >= 3.0, "el titular del gancho lleva el sello «Parte 2 de 3» con por dónde empezar, ≥ 3 s")
        et = m["capa"].get("etiqueta") or {}
        ok(et.get("texto") == "Parte 2/3" and abs(et.get("t", 0) - ti0["sello"]["hasta"]) < 0.05 and et.get("hasta") == m["capa"]["cierre"]["t"],
           "la etiqueta «Parte 2/3» va del fin del sello a la pantalla final")
        ok(not m["capa"].get("temario"), "la parte 2 no lleva la lista del temario")
    V.escribir(os.path.join(t, "video3d.json"), st)
    m_viejo, _, _ = V.construir(t, g, V.revisar_guion(g, st, t)[2], real=False)
    V.escribir(os.path.join(t, "video3d.json"), stn)
    ok(not m_viejo["capa"]["titulares"][0].get("sello") and not m_viejo["capa"].get("etiqueta"), "una parte anterior a la regla sale sin sello ni etiqueta")
    gt = json.loads(json.dumps(gn))
    gt["escenas"].insert(1, {"tipo": "desarrollo", "acto": 1, "temario_serie": True, "texto": "Son tres partes. Hoy, la falla; en la segunda, x; en la tercera, y."})
    for i, e in enumerate(gt["escenas"], 1):
        e["n"] = i
    ok(any(x.startswith("S3D8") and "solo en la parte 1" in x for x in V.revisar_guion(gt, stn, t)[0]), "S3D8: la parte 2 no lleva temario")
    # la parte 1 (de 3): serie.json con los títulos de las tres partes
    t1 = os.path.join(BASE, "p1")
    shutil.copyfile(os.path.join(FX, "datos.json"), os.path.join(t1, "base", "datos.json"))
    plan = V.plan_serie(SERIE)
    for x in plan["partes"]:
        x["titulo"] = {1: "La falla de Motagua", 2: "Las casas de adobe"}.get(x["n"], x.get("titulo"))
    plan["partes"].append({"n": 3, "slug": "p3", "titulo": "La ciudad que se reconstruyó", "tema": "la reconstrucción"})
    V.escribir(V.ruta_plan_serie(SERIE), plan)
    st1n = dict(st, fecha="2026-12-06", serie=dict(st1["serie"]), duracion_s=40)
    V.escribir(os.path.join(t1, "video3d.json"), st1n)
    g1 = json.loads(json.dumps(gn))
    g1["serie"] = dict(st1["serie"])
    g1["escenas"][-1]["invitacion"] = "Sígueme: en la segunda parte, por qué cayeron las casas de adobe."
    g1["caption"] = {k: v.replace("Parte 2 de 3. Empieza por la Parte 1, fijada en mi perfil.", "Parte 1 de 3.") for k, v in g["caption"].items()}
    ok(any(x.startswith("S3D8") and "UNA escena" in x for x in V.revisar_guion(g1, st1n, t1)[0]), "S3D8: la parte 1 sin temario falla")
    temario = {"tipo": "desarrollo", "acto": 1, "temario_serie": True, **({"secuencia": g1["escenas"][0]["secuencia"]} if g1["escenas"][0].get("secuencia") else {}),
               "texto": "Son tres partes. Hoy, la falla de Motagua; en la segunda, las casas de adobe; en la tercera, la ciudad que se reconstruyó."}
    g1["escenas"].insert(1, temario)
    for i, e in enumerate(g1["escenas"], 1):
        e["n"] = i
    f, av, loc = V.revisar_guion(g1, st1n, t1)
    ok(not f, "S3D8: la parte 1 con su temario pasa (%s)" % "; ".join(f[:3]))
    if isinstance(loc, dict):
        m, _, _ = V.construir(t1, g1, loc, real=False)
        tm = m["capa"].get("temario") or {}
        ok([p["titulo"] for p in tm.get("partes") or []] == ["La falla de Motagua", "Las casas de adobe", "La ciudad que se reconstruyó"],
           "la lista del temario trae los títulos de serie.json")
        ok(len(tm.get("partes") or []) == 3 and tm["partes"][0]["t_on"] <= tm["partes"][1]["t_on"] <= tm["partes"][2]["t_on"] < tm["hasta"],
           "cada parte se enciende en orden, dentro de la escena del temario")
        ok(all(not (o["t"] < tm["t"] < o["hasta"]) for o in m["capa"]["titulares"] + m["marcas"]), "nada del gancho sigue vivo cuando entra la lista")
        ok(not (m["capa"]["titulares"][0].get("sello") or {}).get("nota"), "el sello de la parte 1 no manda a la Parte 1")
    for malo, que in (("Son tres partes. En la primera parte, la falla; en la segunda, las casas de adobe; en la tercera, la ciudad que se reconstruyó.", "«en la primera parte»"),
                      ("Son tres partes. Hoy, la falla de 1976; en la segunda, las casas de adobe; en la tercera, la ciudad que se reconstruyó.", "un año"),
                      ("Son tres partes. Hoy, la falla de Motagua; en la segunda, las casas de adobe. Vas a ver por qué.", "«vas a ver» y sin la tercera")):
        g1["escenas"][1]["texto"] = malo
        ok(any(x.startswith("S3D8") for x in V.revisar_guion(g1, st1n, t1)[0]), "S3D8 falla con %s" % que)

    # ganchos --check en una parte: el guion de prueba de cada candidato lleva la serie (S3D1) y su cierre de prueba no
    # pide la invitación (S3D3, del cierre real); el kicker «Parte N de M» sí se mide (S3D2). Corrida real 2026-12-05.
    tg = os.path.join(BASE, "ganchos")
    os.makedirs(os.path.join(tg, "base"), exist_ok=True)
    shutil.copyfile(os.path.join(FX, "datos.json"), os.path.join(tg, "base", "datos.json"))
    gf = json.load(open(os.path.join(FX, "guion.json"), encoding="utf-8"))
    V.escribir(os.path.join(tg, "video3d.json"), dict(json.load(open(os.path.join(FX, "video3d.json"), encoding="utf-8")),
                                                      serie={"slug": SERIE + "-g", "parte": 1, "de": 3, "titulo": "x"}, duracion_s=27))

    def ganchos(kicker):
        e0 = {k: v for k, v in gf["escenas"][0].items() if k not in ("n", "tipo", "acto")}
        e0["titular"] = dict(e0["titular"], kicker=kicker)
        G = {k: gf.get(k) for k in ("estilo", "idea_visual", "protagonista", "mundo", "pie")}
        G["candidatos"] = [{"id": "g%d" % (i + 1), "familia": fa, "porque": "x", "escena": e0}
                           for i, fa in enumerate(("contraste", "pregunta", "cifra", "escena", "secreto"))]
        V.escribir(os.path.join(tg, "ganchos.json"), G)
        ns = argparse.Namespace(trabajo=tg, check=True, cuadros=False, clips=False, usar=None, por="usuario", formato="9:16")
        try:
            sys.stdout = sys.stderr = silencio
            return V.cmd_ganchos(ns)
        finally:
            sys.stdout, sys.stderr = salida, error
    ok(ganchos("Parte 1 de 3") == 0, "ganchos --check: los candidatos de una parte pasan (sin S3D1 ni S3D3 del guion entero)")
    ok(ganchos("4 DE FEBRERO DE 1976") == 1, "ganchos --check: el kicker sin «Parte 1 de 3» falla (S3D2)")

    # C3D1: el estilo dominante (registro sintético)
    real = V.hechos_3d
    try:
        V.hechos_3d = lambda: [{"slug": "v%d" % i, "estilo": e} for i, e in enumerate(["color", "noche", "noche", "dia", "noche", "noche"])]
        nuevo = {"slug": "x", "fecha": V.ESTILO_DESDE}
        ok(V.estilo_dominante(nuevo)[:2] == ("noche", 4), "estilo_dominante: noche en 4 de los últimos 6")
        ok(V.revisar_estilo({"id": "noche", "confianza": "alta"}, nuevo), "C3D1: repetir el dominante con confianza alta falla")
        ok(not V.revisar_estilo({"id": "noche", "confianza": "alta", "elegido_por_usuario": True}, nuevo), "C3D1: pasa si lo eligió el usuario")
        ok(not V.revisar_estilo({"id": "papel", "confianza": "alta"}, nuevo), "C3D1: otro estilo pasa")
        ok(not V.revisar_estilo({"id": "noche", "confianza": "alta"}, dict(nuevo, fecha="2026-11-20")), "C3D1: no aplica a un TRABAJO anterior")
        ok(not V.revisar_estilo({"id": "noche", "confianza": "alta"}, dict(nuevo, modo="pueblo")), "C3D1: una saga tiene su canon")
        ok(not V.revisar_estilo({"id": "noche", "confianza": "alta"}, dict(nuevo, serie={"slug": "s", "parte": 2, "de": 3})), "C3D1: la parte 2 hereda el estilo")
        V.hechos_3d = lambda: [{"slug": "v%d" % i, "estilo": e} for i, e in enumerate(["color", "noche", "dia", "papel", "noche", "plano"])]
        ok(V.estilo_dominante(nuevo)[0] is None, "estilo_dominante: ninguno si nadie llega a 3 de 6")
    finally:
        V.hechos_3d = real
    cap = V.capacidad_estilos()
    ok(cap.get("blender", {}).get("escalas") == ["pais"] and cap["three"]["entradas"] > cap["blender"]["entradas"], "capacidad: Blender solo dibuja el mundo pais")
    limpiar()
    print("\n%d falla(s)" % len(FALLAS))
    return 1 if FALLAS else 0


if __name__ == "__main__":
    sys.exit(main())
