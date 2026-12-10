#!/usr/bin/env python3
"""Pruebas de las series largas (decisión del usuario, 2026-12-05): toda serie va en 2–3 partes (de hasta 3 min desde el
2026-12-08, el tope de Instagram) y sus partes no van a YouTube; a YouTube va solo el video completo. Sin render, sin red, sin créditos; todo sobre copias en un
temporal. Lo empezado antes de video.SERIE_LARGA_DESDE conserva sus reglas.

  video      rangos_parte, es_parte_serie, plataformas_de y caption.md sin Shorts en una parte
  serie      rango de partes por fecha (SE1, M16), objetivo de 90–150 s (sin total mínimo), preparar rechaza 4 partes o un objetivo de más
  parte      la maqueta de La Espiga como parte de una serie nueva: V4/SE7 con su objetivo, sin caption.shorts ni «(N/M)»
  formatos   historia.aplicar_formato y explica.formato_de de una parte nueva (tope 180 s, escenas y hechos escalados)
  video3d    una parte de serie y un video suelto, los dos hasta 180 s; S3D4 y V5 sin Shorts en una parte
  anuncio    AD2 mide contra 180 s en una parte y en lo demás
  agenda     AG8 con las plataformas de cada espacio (parte sin YouTube, el video completo solo en YouTube)

Uso: python3 scripts/pruebas/series_largas.py [-v]. Exit 0 ok · 1 falla.
"""
import argparse
import contextlib
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import video as VD  # noqa: E402
import serie as SE  # noqa: E402

F = []
VERBOSO = "-v" in sys.argv
TMP = tempfile.mkdtemp(prefix="series_largas_")
NUEVA, VIEJA = VD.SERIE_LARGA_DESDE, "2026-11-18"


def ok(cond, que):
    if not cond:
        F.append(que)
        print("FALLA", que)
    elif VERBOSO:
        print("ok   ", que)


def callado(fn, *a, **kw):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
        rc = fn(*a, **kw)
    return rc, buf.getvalue()


def leer(p):
    return json.load(open(p, encoding="utf-8"))


def escribir(p, o):
    json.dump(o, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)


def parte_st(fecha=NUEVA, n=1, de=3, **kw):
    return dict({"fecha": fecha, "formato": "historia-serie", "objetivo_s": 120, "serie": {"parte": n, "de": de, "slug": "x"}}, **kw)


# ---------- video ----------
def prueba_video():
    r = VD.rangos_parte(120)
    ok((r["OBJETIVO_MIN_S"], r["OBJETIVO_AVISO_S"], r["OBJETIVO_DURO_S"]) == (96, 132, 144), "rangos_parte(120): %s" % r)
    ok(VD.rangos_parte(150)["OBJETIVO_DURO_S"] == VD.PARTE_SERIE_MAX_S == 180, "rangos_parte(150): el 1.2× es el tope de 180 s (Instagram)")
    ok(VD.rangos_parte(150)["PALABRAS_DURO"][1] <= round(170 * VD.PALABRAS_POR_MIN / 60), "las palabras nunca pasan de lo que cabe en 180 s")
    ok(VD.escenas_max_parte(150) > 19 and VD.escala_parte(4, 90, 150) == 7, "escenas y hechos escalan con el objetivo")
    ok(VD.es_parte_serie(parte_st()) and not VD.es_parte_serie(parte_st(VIEJA)) and not VD.es_parte_serie({"fecha": NUEVA}),
       "es_parte_serie: solo una parte de una serie desde el 2026-12-05")
    ok([k for k, _ in VD.plataformas_de(parte_st())] == ["tiktok", "instagram", "facebook"]
       and [k for k, _ in VD.plataformas_de(parte_st(VIEJA))][-1] == "shorts" and len(VD.plataformas_de({})) == 4,
       "plataformas_de: una parte nueva sin Shorts; una vieja y un video suelto, las cuatro")
    cap = {"tiktok": "Serie · Parte 1 de 3: El horno\nTexto. #Guatemala", "instagram": "Serie · Parte 1 de 3: El horno",
           "facebook": "Serie · Parte 1 de 3: El horno", "shorts": "No debe salir #Shorts"}
    ruta = os.path.join(TMP, "caption.md")
    VD.escribir_caption(ruta, cap, "TikTok @x", 250.0, plataformas=VD.plataformas_de(parte_st()))
    t = open(ruta, encoding="utf-8").read()
    ok("## YouTube Shorts" not in t and "No debe salir" not in t and "no se sube a YouTube" in t and "tres apps" in t
       and "hecho para niños" not in t, "caption.md de una parte nueva: sin la sección de Shorts ni la pregunta de audiencia")
    VD.escribir_caption(ruta, cap, "TikTok @x", 150.0)
    ok("## YouTube Shorts" in open(ruta, encoding="utf-8").read(), "caption.md de un video suelto: con su sección de Shorts")


# ---------- serie ----------
def prueba_serie():
    ok(SE.rango_partes(False, NUEVA) == SE.rango_partes(True, NUEVA) == (2, 3), "desde el 2026-12-05: 2–3 partes (también en caso)")
    ok(SE.rango_partes(False, VIEJA) == (3, 5) and SE.rango_partes(True, VIEJA) == (3, 8), "antes: 3–5 (caso 3–8)")
    ok(SE.objetivo_defecto(3, False) == SE.objetivo_defecto(3, True) == SE.objetivo_defecto(2, False) == 150,
       "objetivo por defecto: 150 s (2026-12-08)")
    ok(SE.objetivo_rango(2) == SE.objetivo_rango(3) == (90, 150), "objetivo: de 90 a 150 s, con 2 o 3 partes")
    ok(SE.rango_parte(parte_st(n=3, de=3, objetivo_s=150), True) == (120, 180), "SE7: la última parte suma su resumen sin pasar de 180 s")
    ok(SE.rango_parte(parte_st(VIEJA, formato="historia-caso"), False) == SE.DURACION_CASO, "SE7: una serie vieja conserva su formato")
    enc = leer(os.path.join(RAIZ, "sesiones", "_fixture_serie", "encuadre.json"))
    cuatro = json.loads(json.dumps(enc))
    cuatro["serie"]["partes"].append(dict(cuatro["serie"]["partes"][-1], n=4))
    f, _ = SE.revisar_plan(cuatro, "historia", fecha=NUEVA)
    ok(any(x.startswith("SE1") and "2–3" in x for x in f), "SE1: 4 partes en una serie nueva fallan (%s)" % f[:1])
    dos = json.loads(json.dumps(enc))
    dos["serie"]["partes"] = dos["serie"]["partes"][:2]
    dos["serie"]["partes"][-1]["puente"] = None
    f, _ = SE.revisar_plan(dos, "historia", fecha=NUEVA, objetivo_s=120)
    ok(not [x for x in f if "juntan" in x], "SE1: 2 partes de 120 s pasan: la serie ya no junta 600 s (%s)" % f[:2])
    f, _ = SE.revisar_plan(enc, "historia", fecha=NUEVA, objetivo_s=150)
    ok(not [x for x in f if "partes" in x and x.startswith("SE1")], "SE1: 3 partes de 150 s pasan (%s)" % f[:2])
    base = {"version": 1, "slug": "x", "tema": "t", "motor": "historia", "carpeta": "series/x", "trabajo": "sesiones/serie-x",
            "paleta": "cielo", "musica": "cielo-1", "modo": "caso"}
    f = SE.revisar_serie(dict(base, fecha="2026-11-06", partes=[{"n": i} for i in range(1, 8)]))
    ok(not [x for x in f if "partes (van" in x], "M16: una serie de caso de 7 partes de antes del 2026-12-05 sigue valiendo (%s)" % f)
    f = SE.revisar_serie(dict(base, fecha=NUEVA, objetivo_s=150, partes=[{"n": i} for i in range(1, 5)]))
    ok(any("4 partes (van 2–3)" in x for x in f), "M16: una serie nueva de 4 partes falla (%s)" % f)
    f = SE.revisar_serie(dict(base, fecha=NUEVA, objetivo_s=200, partes=[{"n": 1}, {"n": 2}]))
    ok(any("objetivo_s" in x for x in f), "M16: un objetivo de 200 s pasa de 150 (%s)" % f)
    for extra, que in ((["--partes", "4"], "4 partes"), (["--partes", "2", "--duracion", "240"], "partes de 240 s (pasan de 150)")):
        r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "serie.py"), "preparar", "Tema de prueba", "--slug", "zz-serie-larga",
                            "--trabajo", os.path.join(TMP, "s"), "--carpeta", os.path.join(TMP, "sc")] + extra, capture_output=True, text=True)
        ok(r.returncode == 2 and not os.path.exists(os.path.join(TMP, "sc", "serie.json")), "preparar rechaza %s (exit %d)" % (que, r.returncode))


# ---------- la maqueta como parte de una serie nueva ----------
def prueba_parte():
    st_, sc = os.path.join(TMP, "p"), os.path.join(TMP, "pc")
    py = lambda *a: subprocess.run([sys.executable] + list(a), capture_output=True, text=True, cwd=RAIZ)
    r = py("scripts/serie.py", "preparar", "La Espiga (serie)", "--slug", "la-espiga-serie-maqueta", "--partes", "3", "--trabajo", st_,
           "--carpeta", sc, "--fixture")
    ok(r.returncode == 0 and leer(os.path.join(sc, "serie.json"))["fecha"] == SE.FIXTURE_FECHA, "la maqueta corre con FIXTURE_FECHA: %s" % r.stderr[-200:])
    for a in (("plan", st_, "--check", "--aprobar"), ("cobertura", st_, "--check")):
        r = py("scripts/serie.py", *a)
        ok(r.returncode == 0, "serie.py %s: %s" % (a[0], (r.stdout + r.stderr)[-300:]))
    # la misma serie, fechada el día de la regla y con partes de 120 s
    S = leer(os.path.join(sc, "serie.json"))
    S.update(fecha=NUEVA, objetivo_s=120)
    escribir(os.path.join(sc, "serie.json"), S)
    st = leer(os.path.join(st_, "video.json"))
    st["fecha"] = NUEVA
    escribir(os.path.join(st_, "video.json"), st)
    r = py("scripts/serie.py", "parte", sc, "1")
    stp = leer(os.path.join(st_, "parte-1", "video.json")) if os.path.exists(os.path.join(st_, "parte-1", "video.json")) else {}
    # la maqueta tiene 4 hechos por parte: con 120 s, H1 pide 6 (4 por cada 90 s) y consolidar lo dice
    ok(stp.get("objetivo_s") == 120 and "van ≥ 6" in r.stdout + r.stderr,
       "parte 1: objetivo 120 s y H1 con los hechos escalados (%s)" % (r.stdout + r.stderr)[-300:])
    fx = os.path.join(RAIZ, "sesiones", "_fixture_serie", "parte-1")
    for n in ("ganchos.json", "seleccion.json", "guion.json"):
        shutil.copy(os.path.join(fx, n), os.path.join(st_, "parte-1", n))
    g = leer(os.path.join(st_, "parte-1", "guion.json"))
    g["caption"].pop("shorts", None)
    escribir(os.path.join(st_, "parte-1", "guion.json"), g)
    py("scripts/historia.py", "ganchos", os.path.join(st_, "parte-1"), "--usar")
    r = py("scripts/historia.py", "guion", os.path.join(st_, "parte-1"), "--check")
    out = r.stdout
    ok("V5 falta caption.shorts" not in out and "SE8 el título de Shorts" not in out and "H35 caption.shorts" not in out,
       "una parte nueva no pide caption.shorts (V5, SE8, H35)")
    ok("FALLA V4" in out and "96–" in out, "V4 mide la parte con su objetivo (desde 96 s): el guion de 90 s falla")
    ok("SE7" in out and "96–" in out, "SE7 con el rango del objetivo")


# ---------- formatos ----------
def prueba_formatos():
    import historia as HI
    import explica as EX
    t = os.path.join(TMP, "f")
    os.makedirs(t, exist_ok=True)
    escribir(os.path.join(t, "video.json"), parte_st(n=3, de=3, objetivo_s=150, formato="historia-caso"))
    HI.aplicar_formato(t)
    ok(HI.DURACION_MAX_S == 180 and HI.OBJETIVO_DURO_S == 180 and HI.OBJETIVO_S == 150 and HI.ESCENAS_MAX > 19
       and HI.HECHOS_MIN == VD.escala_parte(8, 130, 150), "historia: una parte de caso nueva de 150 s (tope 180, escenas y hechos escalados)")
    escribir(os.path.join(t, "video.json"), dict(parte_st(VIEJA, n=3, de=3, formato="historia-serie"), objetivo_s=90))
    HI.aplicar_formato(t)
    ok(HI.DURACION_MAX_S == 180 and HI.OBJETIVO_DURO_S == 140 and HI.ESCENAS_MAX == 19, "historia: una parte vieja conserva 180 s y 19 escenas")
    escribir(os.path.join(t, "video.json"), {"formato": "historia", "fecha": NUEVA})
    HI.aplicar_formato(t)
    ok(HI.DURACION_MAX_S == 180 and HI.OBJETIVO_S == 150, "historia: un video suelto sigue en 150 s con tope de 180")
    d, s_, tol, pal, pal_d = EX.formato_de(dict(parte_st(n=2), duracion="explica-serie"))
    ok(d == "serie" and s_ == 120 and pal == VD.rangos_parte(120)["PALABRAS"], "explica: una parte nueva saca sus palabras del objetivo")
    pal1 = EX.formato_de(dict(parte_st(), duracion="explica-serie"))[3]   # la parte 1 suma su temario (SE21, 2026-12-06)
    ok(pal1[0] == pal[0] and pal1[1] == pal[1] + round(VD.TEMARIO_EXTRA_S * VD.PALABRAS_POR_MIN / 60), "explica: la parte 1 suma las palabras del temario")
    d, s_, _, pal, _ = EX.formato_de(dict(parte_st(VIEJA, n=3, de=3), duracion="explica-serie"))
    ok(s_ == 90 and pal == (190, 250 + round(30 * VD.PALABRAS_POR_MIN / 60)), "explica: una parte vieja, 90 s; la última suma las palabras del resumen (SE14)")
    escribir(os.path.join(t, "video.json"), dict(parte_st(), duracion="explica-serie"))
    EX.aplicar_formato_parte(t)
    ok(EX.DURACION_MAX_S == 180 and EX.ESCENAS_MAX >= 19 and VD.DURACIONES["explica-serie"]["s"] == 120, "explica: V4 y E5 con la parte nueva")
    escribir(os.path.join(t, "video.json"), {"duracion": "explica", "fecha": NUEVA})
    EX.aplicar_formato_parte(t)
    ok(EX.DURACION_MAX_S == 180 and VD.DURACIONES["explica-serie"]["s"] == 90, "explica: lo demás vuelve a su formato")


# ---------- video3d ----------
def prueba_video3d():
    import video3d as V3
    slug = "zz-prueba-serie-larga"
    base = os.path.join(TMP, "v3")

    def preparar(s, **kw):
        a = dict(slug=s, tema="tema " + s, desde=None, paleta=None, musica_tema="movimiento", duracion=150, trabajo=os.path.join(base, s),
                 modo=None, serie=None, parte=None, de=None, titulo=None)
        a.update(kw)
        return callado(V3.cmd_preparar, argparse.Namespace(**a))[0]
    try:
        ok(preparar("suelto", duracion=200) == 2, "video3d: un video suelto no pasa de 180 s")
        ok(preparar("p1", serie=slug, parte=1, de=3) == 0, "video3d: una parte de serie llega a 150 s")
        ok(preparar("p9", serie=slug, parte=1, de=3, duracion=200) == 2, "video3d: una parte no pasa de 180 s (Instagram, 2026-12-08)")
        ok(preparar("p4", serie=slug, parte=1, de=4) == 2, "video3d: una serie 3D no pasa de 3 partes")
        st = V3.estado(os.path.join(base, "p1"))
        ok(V3.tope_duracion(st) == V3.tope_duracion({"fecha": NUEVA}) == 180, "video3d: tope_duracion (C3D9): 180 s también en una parte")
        cap = {"tiktok": "Serie · Parte 1 de 3: x", "instagram": "Parte 1 de 3: x", "facebook": "Parte 1 de 3: x"}
        ok(not [x for x in V3.revisar_caption({"caption": cap}, st) if "shorts" in x], "video3d: V5 de una parte sin caption.shorts")
        ok(any("shorts" in x for x in V3.revisar_caption({"caption": cap}, {"fecha": NUEVA})), "video3d: V5 de un video suelto pide shorts")
        ok("sin shorts" in V3.texto_caption(st) and "#Shorts" in V3.texto_caption({}), "video3d: el digesto dice adónde va el caption")
    finally:
        shutil.rmtree(os.path.dirname(V3.ruta_plan_serie(slug)), ignore_errors=True)


# ---------- anuncio ----------
def prueba_anuncio():
    import anuncio as AN
    ok(AN.techo(parte_st()) == (180.0, "una parte de serie") and AN.techo({"fecha": NUEVA}) == (180.0, "Shorts")
       and AN.techo(parte_st(VIEJA)) == (180.0, "Shorts"), "AD2: el techo de una parte nueva y de lo demás es 180 s")


# ---------- agenda ----------
def prueba_agenda():
    import agenda as AG
    ok(AG.plataformas_de("serie", True) == AG.PLATAFORMAS_PARTE and AG.plataformas_de("youtube") == ("youtube",)
       and AG.plataformas_de("historia") == AG.PLATAFORMAS_VIDEO, "agenda: plataformas_de por formato")
    ok(AG.sin_youtube_pieza({"serie": {"slug": "x"}, "fecha": NUEVA}) and not AG.sin_youtube_pieza({"serie": {"slug": "x"}, "fecha": VIEJA}),
       "agenda: una parte 3D nueva no va a YouTube")
    mem = os.path.join(RAIZ, "sesiones", "_fixture_agenda", "memoria")
    A = leer(os.path.join(RAIZ, "sesiones", "_fixture_agenda", "salida", "agenda.json"))
    s = next(x for x in A["espacios"] if x["id"] == "2026-11-06-A")
    s.update(formato="serie", sin_youtube=True, plataformas=list(AG.PLATAFORMAS_PARTE), pieza=None)
    ok(not [x for x in AG.revisar(A, mem) if x.startswith("AG8 2026-11-06-A")], "AG8: una parte sin YouTube pasa con sus tres plataformas")
    s["plataformas"] = list(AG.PLATAFORMAS_VIDEO)
    ok([x for x in AG.revisar(A, mem) if x.startswith("AG8 2026-11-06-A")], "AG8: una parte nueva con YouTube falla")
    s.update(formato="youtube", sin_youtube=None, plataformas=["youtube"])
    ok(not [x for x in AG.revisar(A, mem) if x.startswith("AG8 2026-11-06-A") or x.startswith("AG2 2026-11-06-A")],
       "AG8/AG2: el video completo de una serie va solo a YouTube, en el espacio A")


def main():
    try:
        for fn in (prueba_video, prueba_serie, prueba_parte, prueba_formatos, prueba_video3d, prueba_anuncio, prueba_agenda):
            try:
                fn()
            except Exception as ex:  # noqa: BLE001
                import traceback
                traceback.print_exc()
                F.append("%s: %s" % (fn.__name__, ex))
    finally:
        shutil.rmtree(TMP, ignore_errors=True)
    print("[series largas] %s" % ("ok" if not F else "%d falla(s)" % len(F)))
    return 1 if F else 0


if __name__ == "__main__":
    sys.exit(main())
