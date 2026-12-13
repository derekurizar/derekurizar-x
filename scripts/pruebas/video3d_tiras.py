#!/usr/bin/env python3
"""Las tiras de movimiento de /video-3d (scripts/video3d_tiras.py, 2026-12-12): lo que se mira del video ya renderizado.
Sin navegador (ffmpeg con un video sintético, ≈ 2 s):

  señales     anotaciones (y cada parte de `partes` con su `t`), marcas, eventos y cambios de mundo, en orden
  plan        una tira por señal, 3 s desde un cuarto de segundo antes; una señal dentro de una tira abierta va en ella;
              nunca se sale del video; con muchas señales no pasa del máximo (las tiras se alargan); sin señales, ninguna
  tiras       sobre un video sintético salen todas, con sus 12 cuadros en fila, y `tiras.json` dice qué hay en cada una
  patron      --patron registra una entrega como referencia (≤ 6 tiras repartidas, patron.json; negativos: sin porqué, sin video)
  comando     `video3d.py revisar` existe y la guía del comando manda mirarlas antes de entregar
"""
import json
import os
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import video3d_tiras as TI  # noqa: E402

FALLAS = []


def ok(cond, msg):
    if not cond:
        FALLAS.append(msg)
        print("FALLA", msg)


M = {"duracion_s": 20.0, "tramos": [
    {"id": "uno", "mundo": "a", "desde": 0, "hasta": 9, "eventos": [{"t": 0.5, "dur": 2, "tipo": "trazar", "pieza": "ruta"}], "marcas": [{"t": 1.2, "hasta": 4, "texto": "Aquí"}],
     "anotaciones": [{"tipo": "foco", "t": 6.0, "hasta": 8.5, "sobre": "presa"},
                     {"tipo": "partes", "t": 6.1, "hasta": 9, "de": [{"en": {"x": 0, "y": 0}, "texto": "Presa", "t": 6.1}, {"en": {"x": 1, "y": 0}, "texto": "Túnel", "t": 7.4}]}]},
    {"id": "dos", "mundo": "b", "desde": 9, "hasta": 20, "transicion": "corte", "eventos": [{"t": 19.5, "dur": 0.4, "tipo": "sacudir"}]}]}


def main():
    S = TI.senales(M)
    ok([round(t, 1) for t, _ in S] == sorted(round(t, 1) for t, _ in S) and len(S) == 8, "señales: 8 y en orden: %s" % S)
    ok(any("parte «Túnel»" in q for _, q in S) and any(q.startswith("foco (presa)") for _, q in S) and any("cambio de mundo → dos (corte)" in q for _, q in S)
       and any("marca «Aquí»" in q for _, q in S), "señales: partes con su `t`, el foco con su ancla, la marca y el cambio de mundo")
    P = TI.plan(M)
    ok(len(P) == 4 and P[0]["desde"] == 0.25 and abs(P[0]["hasta"] - P[0]["desde"] - TI.DURA_S) < 1e-6 and len(P[0]["que"]) == 2,
       "plan: la primera tira empieza 0.25 s antes de la primera señal, dura 3 s y lleva las dos señales que caben: %s" % P)
    ok(P[1]["desde"] == 5.75 and len(P[1]["que"]) == 4 and all(0 <= t["desde"] < t["hasta"] <= 20.0 for t in P) and P[-1]["hasta"] == 20.0,
       "plan: el foco y sus partes van en una tira; ninguna se sale del video (la última termina con él): %s" % P)
    muchas = {"duracion_s": 120.0, "eventos": [{"t": i * 2.0 + 0.5, "dur": 1, "tipo": "resaltar"} for i in range(58)]}
    ok(0 < len(TI.plan(muchas)) <= TI.MAXIMO, "plan: 58 señales en 2 min no pasan de %d tiras: %d" % (TI.MAXIMO, len(TI.plan(muchas))))
    ok(TI.plan({"duracion_s": 10.0}) == [], "plan (negativo): sin señales no hay tiras")

    with tempfile.TemporaryDirectory(prefix="tiras_") as tmp:
        video, maq = os.path.join(tmp, "v.mp4"), os.path.join(tmp, "m.json")
        r = subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "testsrc=duration=20:size=270x480:rate=30", "-pix_fmt", "yuv420p", video], capture_output=True, text=True)
        with open(maq, "w", encoding="utf-8") as fh:
            json.dump(M, fh)
        dicho = []
        rc = TI.revisar(video, maq, os.path.join(tmp, "rev"), imprimir=dicho.append) if r.returncode == 0 else 1
        J = json.load(open(os.path.join(tmp, "rev", "tiras.json"), encoding="utf-8")) if rc == 0 else []
        ok(rc == 0 and len(J) == 4 and all(t["archivo"] and os.path.isfile(t["archivo"]) for t in J) and "MÍRALAS antes de entregar" in dicho[-1],
           "tiras: salen las 4 y `tiras.json` dice dónde: rc %s · %s · %s" % (rc, r.stderr[-200:], dicho[-2:]))
        if rc == 0:
            w = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width", "-of", "csv=p=0", J[0]["archivo"]], capture_output=True, text=True).stdout.strip()
            ok(w == str(TI.ANCHO * int(TI.DURA_S * TI.FPS)), "tiras: 12 cuadros de %d px en fila (ancho %s)" % (TI.ANCHO, w))
        # la referencia: una entrega de mentira con su video y su maqueta → seis tiras a lo más y su entrada en patron.json
        ent, dest = os.path.join(tmp, "2026-01-01-prueba"), os.path.join(tmp, "patron3d")
        os.makedirs(ent)
        if r.returncode == 0:
            os.replace(video, os.path.join(ent, "video.mp4"))
        with open(os.path.join(ent, "maqueta.json"), "w", encoding="utf-8") as fh:
            json.dump(M, fh)
        d2 = []
        rc = TI.patron(ent, "se entiende qué pasa en cada frase", destino=dest, imprimir=d2.append)
        PJ = json.load(open(os.path.join(dest, "patron.json"), encoding="utf-8")) if rc == 0 else {}
        v0 = (PJ.get("videos") or [{}])[0]
        ok(rc == 0 and v0.get("entrega") == "2026-01-01-prueba" and 0 < len(v0.get("tiras") or []) <= TI.PATRON_TIRAS and v0.get("por_que") and v0.get("escalas"),
           "patron: registra la entrega con sus tiras, su porqué y sus escalas: rc %s · %s · %s" % (rc, d2[-1:], v0))
        rc = TI.patron(ent, "otra razón", destino=dest, imprimir=d2.append)
        ok(rc == 0 and len(json.load(open(os.path.join(dest, "patron.json"), encoding="utf-8"))["videos"]) == 1, "patron: registrar de nuevo la misma entrega la reemplaza")
        ok(TI.patron(ent, "", destino=dest, imprimir=d2.append) == 2 and TI.patron(os.path.join(tmp, "no-existe"), "x", destino=dest, imprimir=d2.append) == 2,
           "patron (negativo): sin porqué o sin video es un uso incorrecto")
    ok(len(TI.repartidas(list(range(20)))) == TI.PATRON_TIRAS and TI.repartidas(list(range(20)))[0] == 0 and TI.repartidas(list(range(20)))[-1] == 19 and TI.repartidas([1, 2]) == [1, 2],
       "patron: seis tiras repartidas, con la primera y la última")
    crit = open(os.path.join(RAIZ, "referencias", "roles", "video-critico", "3d.md"), encoding="utf-8").read()
    ok("patron3d/patron.json" in crit, "la guía del crítico manda mirar la referencia antes de puntuar")
    v3 = open(os.path.join(RAIZ, "scripts", "video3d.py"), encoding="utf-8").read()
    cmd = open(os.path.join(RAIZ, ".claude", "commands", "video-3d.md"), encoding="utf-8").read()
    ok('"revisar": cmd_revisar' in v3 and 'sub.add_parser("revisar"' in v3 and "video3d.py revisar" in cmd and "tiras de movimiento" in cmd,
       "comando: `video3d.py revisar` existe y la guía del comando manda mirar las tiras de movimiento")
    print("video3d_tiras: %s" % ("ok" if not FALLAS else "%d falla(s)" % len(FALLAS)))
    return 1 if FALLAS else 0


if __name__ == "__main__":
    sys.exit(main())
