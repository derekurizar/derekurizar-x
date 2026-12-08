#!/usr/bin/env python3
"""/noticia-express-historia · el Workflow express_historia.js con agentes simulados (sin agentes, red ni créditos; < 10 s).

La Verificación (dos investigadores y el verificador, con la foto del cuadro 0), el guion y, EN PARALELO, ganchos, cierres
y crítico → la única parada → al reanudar, «Antes de la voz». Negativos: el hecho central sin el mínimo (NX2) o sin foto
para el cuadro 0 (XH2) → no_verificado sin guion; ningún investigador → no_verificado; lo verificado no alcanza →
sin_material; un guion que no pasa su gate se repara y falla con su `reanudar`; ganchos o cierres que no salen no tumban
la corrida; un marcador «<…>» sin llenar se rechaza; el bloque <reanudar> y el bloque común son los de express.js.

Uso: python3 scripts/pruebas/express_historia_workflow.py   · exit 0 ok · 1 falla
"""
import importlib.util
import os
import re
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def _modulo(nombre, ruta):
    sp = importlib.util.spec_from_file_location(nombre, os.path.join(RAIZ, ruta))
    m = importlib.util.module_from_spec(sp)
    sp.loader.exec_module(m)
    return m


VW = _modulo("vw", "scripts/pruebas/video3d_workflow.py")
FALLAS = []
WF = "express_historia.js"
T = "sesiones/express-prueba-wf"


def ok(cond, msg):
    print(("ok    " if cond else "FALLA ") + msg)
    if not cond:
        FALLAS.append(msg)
    return bool(cond)


HALL = {"investigador-oficial": {"archivo": T + "/hallazgos_oficial.json", "hechos": 2, "cifras": 1, "fotos": 1},
        "investigador-prensa": {"archivo": T + "/hallazgos_prensa.json", "hechos": 3, "cifras": 1, "fotos": 2}}
VERIF = {"archivo": T + "/verificacion_nx.json", "gate": "ok", "fallas": [], "central": "nx-h01", "foto": "nx-f01", "publicables": 6,
         "preliminares": ["nx-c02"], "corte": "2026-03-10T15:00"}
GUION = {"archivo": T + "/guion.json", "gate": "ok", "fallas": [], "escenas": 5, "estimado_s": 48.0, "alcanza": True, "gancho_del_guion": "g1"}
GANCHOS = {"archivo": T + "/ganchos.json", "gate": "ok", "fallas": [], "recomendado": "g2",
           "ganchos": [{"id": "g%d" % k, "familia": f, "pantalla": "Pantalla %d" % k, "linea": "línea", "voz": "Voz %d." % k}
                       for k, f in enumerate(("resultado", "paradoja", "contraste", "escala", "lugar"), 1)]}
CIERRES = {"archivo": T + "/cierres.json", "elegibles": ["c1", "c2", "c3", "c4", "c5"], "rechazadas": [],
           "cierres": [{"id": "c%d" % k, "forma": "consecuencia", "texto": "Final %d." % k, "final": "Final %d." % k} for k in range(1, 6)]}
PUNTAJES = {k: 4 for k in ("gancho", "precision", "flujo", "tono", "cierre")}
CRITICA = {"archivo": T + "/critica.json", "veredicto": "pasa", "puntajes": PUNTAJES, "gancho_recomendado": "g3", "faltas": []}
FALTA = {"escena": 3, "regla": "XC3", "gravedad": "bloquea", "problema": "la cifra preliminar no dice su hora", "arreglo": "escena 3, texto: …",
         "cambios": [{"escena": 3, "texto": "Hasta las tres de la tarde, …"}], "probado": True}
R0 = dict(HALL, verificador=VERIF, **{"guion-express": GUION, "ganchos-express": GANCHOS, "cierres-express": CIERRES, "critica-express": CRITICA,
                                    "correccion-express": GUION, "antes-de-la-voz": GUION})
A0 = {"trabajo": T, "tema": "El Congreso eligió a su Junta Directiva"}
labels = lambda x: [c["label"] for c in x["llamadas"]]  # noqa: E731
prompt = lambda x, l: next((c["prompt"] for c in x["llamadas"] if c["label"] == l), "")  # noqa: E731
tipo = lambda x, l: next((c["agentType"] for c in x["llamadas"] if c["label"] == l), "")  # noqa: E731


def main():
    caso = lambda nombre, args=None, **cambios: {"nombre": nombre, "archivo": WF, "args": dict(A0, **(args or {})), "respuestas": dict(R0, **cambios)}  # noqa: E731
    R = VW.correr([
        caso("parada"),
        caso("nx2", verificador=dict(VERIF, gate="falla", fallas=["NX2 el hecho central nx-h01 tiene una sola fuente y no es oficial"])),
        caso("sin-foto", verificador=dict(VERIF, gate="falla", foto=None, fallas=["XH2 ninguna foto puede abrir el cuadro 0"])),
        caso("nadie", **{"investigador-oficial": None, "investigador-prensa": None}),
        caso("uno", **{"investigador-oficial": None}),
        caso("no-alcanza", **{"guion-express": dict(GUION, gate="falla", alcanza=False, nota="solo hay un hecho confirmado")}),
        caso("guion-mal", **{"guion-express": dict(GUION, gate="falla", fallas=["XH3 escena 2 no ancla nada"])}),
        caso("sin-ganchos", **{"ganchos-express": dict(GANCHOS, gate="falla", fallas=["g2: R1 pantalla de 1–4 palabras"])}),
        caso("sin-cierres", **{"cierres-express": None}),
        caso("bloquea", **{"critica-express": dict(CRITICA, veredicto="corregir", faltas=[FALTA])}),
        caso("mismos", {"gancho": "g1", "cierre": "c1"}),
        caso("otros", {"gancho": "g4", "cierre": "c3"}),
        caso("dictado", {"gancho": "g1", "cierre": "Los vecinos ya saben a quién reclamarle."}),
        caso("marcador", {"gancho": "<el id del gancho que elija el usuario, o el texto que dicte>", "cierre": "c1"}),
        caso("auto", {"auto": True}),
        caso("sin-verificar", {"sin_verificar": True}),
        {"nombre": "trabajo-3d", "archivo": WF, "args": dict(A0, trabajo="sesiones/video3d-prueba"), "respuestas": R0},
    ])
    p = R["parada"]
    rp = p.get("retorno") or {}
    ok(rp.get("veredicto") == "elegir_gancho_y_cierre" and labels(p) == ["investigador-oficial", "investigador-prensa", "verificador", "guion-express",
                                                                        "ganchos-express", "cierres-express", "critica-express"],
       "la corrida: Verificación, guion y luego ganchos, cierres y crítico → la única parada: %s · %s" % (rp.get("veredicto") or p.get("error"), labels(p)))
    ok(rp.get("verificacion") == {"central": "nx-h01", "foto": "nx-f01", "preliminares": ["nx-c02"], "corte": "2026-03-10T15:00"},
       "la parada trae lo verificado: central, foto, preliminares y corte: %s" % rp.get("verificacion"))
    ok(len(rp.get("ganchos") or []) == 5 and len(rp.get("cierres") or []) == 5 and rp.get("recomendado") == "g3" and rp.get("gancho_del_guion") == "g1",
       "la parada trae 5 ganchos, 5 cierres y el recomendado del crítico")
    rean = rp.get("reanudar") or {}
    ok(rean.get("trabajo") == T and VW.marcador(rean.get("gancho")) and VW.marcador(rean.get("cierre")), "`reanudar`: los args de la corrida con un marcador en gancho y en cierre")
    for eje in ("oficial", "prensa"):
        q = prompt(p, "investigador-" + eje)
        ok("express.py digesto %s --para investigador --eje %s" % (T, eje) in q and "express.py leer <url> --trabajo " + T in q and "og:image" in q
           and tipo(p, "investigador-" + eje) == "historia-investigador", "el investigador %s recibe su digesto, `express.py leer` y anota la foto candidata" % eje)
    pv = prompt(p, "verificador")
    ok(all(x in pv for x in ("hallazgos_oficial.json", "hallazgos_prensa.json", "historia.py hechos %s --check --eje nx --sin-fotos" % T, "express.py evento %s --check" % T,
                             "express_historia.py fotos %s --check" % T, "express_historia.py datos %s --sumar %s/verificacion_nx.json" % (T, T), "NO lo fuerces", "XH2"))
       and "video3d.py" not in pv, "el verificador cierra con hechos, evento y fotos --check y suma con express_historia.py datos (nada de video3d.py)")
    pg = prompt(p, "guion-express")
    ok(tipo(p, "guion-express") == "historia-guionista" and "SOLO referencias/roles/historia-guionista/express.md" in pg and "express_historia.py digesto " + T in pg
       and "express_historia.py guion %s --check" % T in pg and "NO escribas ganchos.json ni cierres.json" in pg,
       "el guionista lee solo su modo express, pide el digesto y deja guion --check en 0 sin escribir ganchos ni cierres")
    ok("NO toques guion.json" in prompt(p, "ganchos-express") and "ganchos %s --check" % T in prompt(p, "ganchos-express") and "MISMO cuadro 0" in prompt(p, "ganchos-express")
       and "NO toques guion.json" in prompt(p, "cierres-express") and "cierres %s --opciones" % T in prompt(p, "cierres-express"),
       "ganchos y cierres, en paralelo, no tocan guion.json y cada uno pasa su gate")
    pc = prompt(p, "critica-express")
    ok(tipo(p, "critica-express") == "video-critico" and "SOLO express-historia.md" in pc and "express_historia.py probar %s --cambios" % T in pc,
       "el crítico lee su modo express-historia y prueba cada arreglo antes de escribirlo")
    ok(not any("video3d" in c["prompt"] or "plantilla" in c["prompt"] for c in p["llamadas"]), "ninguna directiva habla de video3d ni de plantillas (no hay mundo 3D)")

    for n, cod in (("nx2", "NX2"), ("sin-foto", "XH2")):
        r = R[n].get("retorno") or {}
        ok(r.get("veredicto") == "no_verificado" and cod in " ".join(r.get("fallas") or []) and labels(R[n]) == labels(p)[:3],
           "negativo: %s → no_verificado, sin reparar ni guion: %s" % (cod, r.get("veredicto") or R[n].get("error")))
    ok((R["nadie"].get("retorno") or {}).get("veredicto") == "no_verificado" and "verificador" not in labels(R["nadie"]), "negativo: sin investigadores, no_verificado")
    ok((R["uno"].get("retorno") or {}).get("veredicto") == "elegir_gancho_y_cierre" and "hallazgos_oficial.json" not in prompt(R["uno"], "verificador"),
       "con un solo investigador el verificador trabaja con ese")
    na = R["no-alcanza"].get("retorno") or {}
    ok(na.get("veredicto") == "sin_material" and labels(R["no-alcanza"])[-1] == "guion-express" and "un hecho" in (na.get("nota") or ""),
       "negativo: lo verificado no alcanza → sin_material, sin estirar el guion: %s" % (na.get("veredicto") or R["no-alcanza"].get("error")))
    gm = R["guion-mal"]
    ar = VW.args_del_error(gm.get("error"))
    ok(labels(gm).count("guion-express") == 3 and ar and ar.get("reintento") == {"guion-express": 1},
       "negativo: un guion que no pasa su gate se repara 2 veces y falla con su `reanudar`: %s" % (ar or (gm.get("error") or "")[:160]))
    sg = R["sin-ganchos"].get("retorno") or {}
    ok(sg.get("veredicto") == "elegir_gancho_y_cierre" and sg.get("ganchos") == [] and any("ganchos no salieron" in a for a in sg.get("avisos") or []),
       "negativo: si los ganchos no salen, la parada ofrece g1 y que el usuario dicte el suyo")
    sc = R["sin-cierres"].get("retorno") or {}
    ok(sc.get("veredicto") == "elegir_gancho_y_cierre" and sc.get("cierres") == [] and any("cierres no salieron" in a for a in sc.get("avisos") or []),
       "negativo: si los cierres no salen, la parada ofrece c1")
    b = R["bloquea"]
    ok(labels(b)[-1] == "correccion-express" and "express_historia.py aplicar %s --cambios" % T in prompt(b, "correccion-express")
       and (b.get("retorno") or {}).get("faltas_pendientes") == [], "una falta que bloquea vuelve al guionista una vez (aplicar) y la parada llega sin pendientes")

    m = R["mismos"]
    ok((m.get("retorno") or {}).get("veredicto") == "listo_para_voz" and "antes-de-la-voz" not in labels(m) and VW.prefijo_igual(m["llamadas"], p["llamadas"], 7),
       "con el gancho y el cierre del guion (g1, c1) no hay «Antes de la voz» y las directivas no cambian (caché)")
    o = R["otros"]
    po = prompt(o, "antes-de-la-voz")
    ok((o.get("retorno") or {}).get("veredicto") == "listo_para_voz" and "ganchos %s --usar g4" % T in po and "cierres %s --usar c3" % T in po
       and (o["retorno"].get("gancho"), o["retorno"].get("cierre"), o["retorno"].get("elegido_por")) == ("g4", "c3", "usuario")
       and VW.prefijo_igual(o["llamadas"], p["llamadas"], 7), "con otro gancho y otro cierre: «Antes de la voz» los pone con --usar; lo anterior sale de la caché")
    ok("cierres --propio" in prompt(R["dictado"], "antes-de-la-voz") and "Los vecinos ya saben" in prompt(R["dictado"], "antes-de-la-voz"),
       "un cierre dictado por el usuario llega literal y va con cierres --propio")
    ok("marcador" in (R["marcador"].get("error") or "") and not R["marcador"]["llamadas"], "negativo: un marcador «<…>» sin llenar se rechaza antes de llamar a nadie")
    au = R["auto"].get("retorno") or {}
    ok(au.get("veredicto") == "listo_para_voz" and au.get("elegido_por") == "critico", "con auto (solo si el usuario lo pide) no hay parada: queda el del guion")
    ok(labels(R["sin-verificar"])[0] == "guion-express", "con sin_verificar (maquetas) se salta la Verificación")
    ok("sesiones/express-<slug>" in (R["trabajo-3d"].get("error") or ""), "negativo: un TRABAJO de /video-3d no entra a este Workflow")

    # los bloques copiados son los de express.js y los espejos, los de express.py
    mio, suyo = VW.leer(WF), VW.leer("express.js")
    bloque = lambda s, a, z: s[s.index(a):s.index(z)]  # noqa: E731
    ok(bloque(mio, "// <reanudar>", "// </reanudar>") == bloque(suyo, "// <reanudar>", "// </reanudar>"), "el bloque <reanudar> es idéntico al de express.js")
    ok(bloque(mio, "// <comun>", "// </comun>") == bloque(suyo, "// <comun>", "// </comun>"), "el bloque común es el de solo núcleo, como en express.js")
    sys.path.insert(0, os.path.join(RAIZ, "scripts"))
    import express as NX
    import express_historia as XH
    esp = {k: float(re.search(r"\b%s = ([\d.]+)" % k, mio).group(1)) for k in ("DURACION_MIN_S", "DURACION_MAX_S", "TECHO_REAL_S", "ESCENAS_MIN", "ESCENAS_MAX")}
    ok((esp["DURACION_MIN_S"], esp["DURACION_MAX_S"]) == NX.DURACION_S and esp["TECHO_REAL_S"] == NX.TECHO_REAL_S and (esp["ESCENAS_MIN"], esp["ESCENAS_MAX"]) == XH.ESCENAS,
       "los espejos del Workflow son los de express.py y express_historia.py: %s" % esp)
    print("\nexpress_historia_workflow: %s" % ("ok" if not FALLAS else "%d falla(s)" % len(FALLAS)))
    return 1 if FALLAS else 0


if __name__ == "__main__":
    sys.exit(main())
