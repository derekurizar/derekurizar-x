#!/usr/bin/env python3
"""El plano de /youtube-long (mejoras m447–m451, 2026-11-20), sobre una copia de la maqueta (sesiones/_fixture_youtube,
`make youtube-fixture`). Sin render, sin red, sin créditos.

  m447  YT16: una cifra que la voz no dice y solo sale de un hecho una_fuente falla; de un hecho confirmado pasa
  m448  producir: un plano_<N>.json más nuevo que plano.json se detecta (youtube.planos_nuevos) y se vuelve a unir
  m449  plano: un respaldo plano_4.antes_11.json no tumba la unión ni entra en ella
  m450  revisar: borrar_hojas quita las hojas viejas del capítulo (hf_cap-3.jpg) y no las de otro (hf_cap-31.jpg)
  m451  colocar: x/y fija solo esa pieza; las demás se acomodan alrededor y la mesa no falla YT18 por eso

Uso: python3 scripts/pruebas/youtube_plano.py   (exit 0 ok · 1 falla)
"""
import argparse
import contextlib
import copy
import io
import json
import os
import shutil
import sys
import tempfile
import time

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import youtube as YT        # noqa: E402
import youtube_hf as YH     # noqa: E402

FIX = os.path.join(YH.RAIZ, "sesiones", "_fixture_youtube", "trabajo")
if not os.path.exists(os.path.join(FIX, "plano.json")):
    print("youtube_plano: falta la maqueta (make youtube-fixture); se salta")
    sys.exit(0)

tmp = tempfile.mkdtemp(prefix="yt_plano_")
T = os.path.join(tmp, "trabajo")
shutil.copytree(FIX, T, ignore=shutil.ignore_patterns("hf", "segs_16x9", "salida", "*.mp4", "*.wav"), symlinks=False)
F = []


def prueba(nombre, cond, detalle=""):
    print("%s %s%s" % ("ok   " if cond else "FALLA", nombre, "" if cond else " · %s" % detalle))
    if not cond:
        F.append(nombre)


@contextlib.contextmanager
def silencio(fo):
    """La salida de un subproceso (fd 1) a un archivo."""
    sys.stdout.flush()
    viejo = os.dup(1)
    os.dup2(fo.fileno(), 1)
    try:
        yield
    finally:
        sys.stdout.flush()
        os.dup2(viejo, 1)
        os.close(viejo)


def plano_check(**kw):
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        r = YH.cmd_plano(argparse.Namespace(**dict({"trabajo": T, "check": True, "hoja": False, "borrador": False, "capitulo": None}, **kw)))
    return r, out.getvalue()


try:
    # ── m447: YT16 con el veredicto del hecho ──
    ctx = YH.contexto(T)
    P = YH.leer(os.path.join(T, "plano.json"))
    mesas, _ = YH.resolver(ctx, P)
    f0, _ = YH.revisar_cifras_hechos(ctx, mesas)
    prueba("m447 la maqueta pasa", not f0, f0)
    M = next(m for m in mesas if m["clase"] == "mesa" and "P1.e2" in [ctx["es"][i]["clave"] for i in m["idx"]])
    dicho = {x for S in ctx["es"] for w in S.get("palabras") or [] for x in YH.numeros(w["text"])}
    n = next(str(k) for k in range(37, 99) if str(k) not in dicho)
    H = {"inv-x1": {"id": "inv-x1", "estado": "una_fuente", "texto": "Contrataron a %s sicarios" % n, "fecha": "", "fuentes": []}}
    ctx2 = dict(ctx, hechos=H, hechos_de={"P1.e2": ["inv-x1"]})
    M["golpes"].append({"tipo": "termino", "texto": "%s sicarios" % n, "fuente": "TIME", "_t": M["golpes"][-1]["_t"] + 1.0})
    f1, _ = YH.revisar_cifras_hechos(ctx2, mesas)
    prueba("m447 negativo: cifra de un hecho una_fuente → YT16", any(x.startswith("YT16") and "«%s»" % n in x and "una_fuente" in x for x in f1), f1)
    H["inv-x1"]["estado"] = "confirmado"
    f2, _ = YH.revisar_cifras_hechos(ctx2, mesas)
    prueba("m447 positivo: la misma cifra de un hecho confirmado pasa", not f2, f2)
    M["golpes"].pop()

    # ── m449: un respaldo no tumba la unión ──
    Pc = YH.leer(os.path.join(T, "plano.json"))
    caps = {}
    for m in Pc["mesas"]:
        cl = (m.get("escenas") or [""])[0]
        caps.setdefault(1 if cl.startswith(("adelanto", "P1", "promesa")) else 2, []).append(m)
    for k, ms in caps.items():
        YH.escribir(os.path.join(T, "plano_%d.json" % k), {"version": 1, "mesas": ms})
    YH.escribir(os.path.join(T, "plano_2.antes_11.json"), {"version": 1, "mesas": [{"escenas": ["P1.e2"], "golpes": []}]})
    YH.escribir(os.path.join(T, "plano_2.antes.json"), {"version": 1, "mesas": []})
    prueba("m449 planos_capitulo ignora los respaldos", [os.path.basename(p) for p in YH.planos_capitulo(T)] == ["plano_%d.json" % k for k in sorted(caps)],
           YH.planos_capitulo(T))
    try:
        r, txt = plano_check()
        prueba("m449 plano --check con un respaldo al lado no se cae", r == 0 and len(YH.leer(os.path.join(T, "plano.json"))["mesas"]) == len(Pc["mesas"]), txt[-400:])
    except Exception as ex:   # noqa: BLE001
        prueba("m449 plano --check con un respaldo al lado no se cae", False, repr(ex))

    # ── m448: un plano_<N>.json editado después de plano.json se vuelve a unir ──
    prueba("m448 recién unido: nada más nuevo", YT.planos_nuevos(T) == [], YT.planos_nuevos(T))
    p1 = os.path.join(T, "plano_1.json")
    d1 = YH.leer(p1)
    d1["mesas"][0]["golpes"][0]["pie"] = "Pie editado a mano"
    YH.escribir(p1, d1)
    ahora = time.time()
    os.utime(os.path.join(T, "plano.json"), (ahora - 100, ahora - 100))
    for p_ in YH.planos_capitulo(T):
        os.utime(p_, (ahora - 200, ahora - 200))
    os.utime(p1, (ahora - 50, ahora - 50))
    prueba("m448 negativo: plano_1.json editado → planos_nuevos lo ve", [os.path.basename(p) for p in YT.planos_nuevos(T)] == ["plano_1.json"], YT.planos_nuevos(T))
    log = os.path.join(tmp, "replanear.log")
    with open(log, "w") as fo, silencio(fo):
        rc = YT.replanear([T])   # solo corre si hay youtube.json: la copia de la maqueta lo trae
    nuevo = YH.leer(os.path.join(T, "plano.json"))
    prueba("m448 replanear vuelve a unir plano.json antes de reanudar",
           rc == 0 and nuevo["mesas"][0]["golpes"][0].get("pie") == "Pie editado a mano" and YT.planos_nuevos(T) == [], open(log).read()[-400:])
    prueba("m448 positivo: sin cambios, replanear no corre nada", YT.replanear([T]) == 0 and YT.replanear([T, "--borrador"]) == 0)

    # ── m450: las hojas viejas del capítulo se borran, las de otro no ──
    rv = os.path.join(T, "revision")
    os.makedirs(rv, exist_ok=True)
    for f in ("hf_cap-3.jpg", "hf_cap-3_1.jpg", "hf_cap-31.jpg", "hf_cap-4.jpg", "otra.jpg"):
        open(os.path.join(rv, f), "wb").write(b"x")
    YH.borrar_hojas(T, 3)
    prueba("m450 borrar_hojas(3) deja solo las de otros capítulos", sorted(os.listdir(rv)) == ["hf_cap-31.jpg", "hf_cap-4.jpg", "otra.jpg"], os.listdir(rv))

    # ── m451: x/y fija una sola pieza ──
    g_auto = [{"tipo": "foto"} for _ in range(4)]
    fija = {"tipo": "termino", "x": 1200, "y": 640}
    piezas = [(560, 380, g_auto[0]), (560, 380, g_auto[1]), (520, 300, fija), (560, 380, g_auto[2]), (560, 380, g_auto[3])]
    pos = YH.colocar(piezas)
    prueba("m451 la pieza fija queda donde dice", pos[2] == (1200, 640), pos)

    def tapa(a, b, wa, wb):
        ox = max(0, min(a[0] + wa[0], b[0] + wb[0]) - max(a[0], b[0]))
        oy = max(0, min(a[1] + wa[1], b[1] + wb[1]) - max(a[1], b[1]))
        return ox * oy / float(wa[0] * wa[1])
    peor = max(tapa(pos[k], pos[2], piezas[k][:2], piezas[2][:2]) for k in (0, 1, 3, 4))
    prueba("m451 las demás se acomodan sin quedar bajo la fija ni taparla", peor <= YH.TAPA_MAX, (pos, peor))
    prueba("m451 las demás no quedan todas en su sitio de partida (colocar sigue activo)", len(set(pos)) == len(pos), pos)
    gs = [g for _, _, g in piezas]
    f_, _, (fr, _, _) = YH.escala_mesa(gs, [(w, h, {}) for w, h, _ in piezas])
    prueba("m451 la mesa con una pieza fija cabe (YT18)", fr <= YH.TAPA_MAX, (f_, fr))
    # negativo: dos piezas fijas una encima de otra siguen fallando YT18 (lo fijado a mano no se mueve)
    mal = [(560, 380, {"tipo": "foto", "x": 300, "y": 200}), (560, 380, {"tipo": "foto", "x": 320, "y": 220})]
    _, _, (fr2, _, _) = YH.escala_mesa([g for _, _, g in mal], [(w, h, {}) for w, h, _ in mal])
    prueba("m451 negativo: dos fijas encimadas siguen tapándose", fr2 > YH.TAPA_MAX, fr2)
finally:
    shutil.rmtree(tmp, ignore_errors=True)

print("youtube_plano: %s" % ("ok" if not F else "%d fallas: %s" % (len(F), ", ".join(F))))
sys.exit(1 if F else 0)
