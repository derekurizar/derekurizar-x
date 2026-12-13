#!/usr/bin/env python3
"""video3d_tiras.py — LAS TIRAS DE MOVIMIENTO de un video 3D ya renderizado (el estándar de lo 3D, 2026-12-12).

Un cuadro suelto no dice cómo se mueve algo: en el piloto del estándar, unos rótulos que cambiaban de lado con la cámara
se veían bien en cada cuadro de la hoja y «rebotaban» en el video. Esto saca, del mp4 final, una TIRA de cuadros seguidos
(4 por segundo, 3 s) alrededor de cada señal del video (cada anotación, marca y evento, y cada cambio de mundo), para
mirar el movimiento antes de entregar: ¿algo salta de sitio, parpadea, entra de golpe o se queda quieto de más?

    python3 scripts/video3d_tiras.py VIDEO.mp4 MAQUETA.json --salida DIR     (o `video3d.py revisar <TRABAJO>`)

`plan(maqueta)` → [{desde, hasta, que: [...]}] es puro (sin ffmpeg): qué tramos de 3 s se miran y qué pasa en cada uno.
Solo biblioteca estándar y ffmpeg. Salida: 0 ok · 1 falla · 2 uso incorrecto.
"""
import argparse
import json
import os
import subprocess
import sys

DURA_S = 3.0      # lo que cubre una tira
ANTES_S = 0.25    # empieza un cuarto de segundo antes de la señal: se ve de dónde viene
FPS = 4           # cuadros por segundo de la tira (12 cuadros)
MAXIMO = 18       # tiras por video: con más señales, las que sobran se reparten en las que ya hay
ANCHO = 270       # ancho de cada cuadro en la tira


def senales(m):
    """[(t, qué)] de todo lo que entra o cambia en el video: anotaciones, marcas, eventos y cambios de mundo."""
    out = []
    partes = m.get("tramos") or [m]
    for n, tr in enumerate(partes):
        if m.get("tramos") and n > 0:
            out.append((float(tr.get("desde", 0)), "cambio de mundo → %s (%s)" % (tr.get("id") or tr.get("mundo"), tr.get("transicion") or "fundido")))
        for a in tr.get("anotaciones") or []:
            que = a.get("tipo", "anotación")
            if que == "partes":
                for it in a.get("de") or []:
                    if isinstance(it.get("t"), (int, float)):
                        out.append((float(it["t"]), "parte «%s»" % it.get("texto", "")))
            ref = a.get("sobre") or a.get("sigue") or a.get("en") or a.get("de")
            out.append((float(a.get("t", 0)), "%s%s" % (que, " (%s)" % ref if isinstance(ref, str) else "")))
        for k in tr.get("marcas") or []:
            out.append((float(k.get("t", 0)), "marca «%s»" % k.get("texto", "")))
        for e in tr.get("eventos") or []:
            out.append((float(e.get("t", 0)), "evento %s%s" % (e.get("tipo", ""), " (%s)" % e["pieza"] if isinstance(e.get("pieza"), str) else "")))
    return sorted(out)


def plan(m, dura=DURA_S, maximo=MAXIMO):
    """Las tiras: cada una cubre `dura` segundos desde un poco antes de su primera señal; una señal que cae dentro de una
    tira ya abierta va en ella. Con más de `maximo`, cada tira se alarga lo justo para que quepan todas."""
    total = float(m.get("duracion_s") or 0)
    S = senales(m)
    if not S:
        return []
    def armar(d):
        tiras = []
        for t, que in S:
            if tiras and t < tiras[-1]["desde"] + d - 0.4:
                tiras[-1]["que"].append("%.1f s %s" % (t, que))
                continue
            a = max(0.0, min(t - ANTES_S, max(0.0, total - d) if total else t))
            tiras.append({"desde": round(a, 2), "hasta": round(min(a + d, total) if total else a + d, 2), "que": ["%.1f s %s" % (t, que)]})
        return tiras
    d = dura
    tiras = armar(d)
    while len(tiras) > maximo and d < 30:
        d *= 1.35
        tiras = armar(d)
    return tiras


def sacar(video, tiras, salida, fps=FPS, ancho=ANCHO):
    """Dibuja cada tira → [ruta] (None en la que falló)."""
    os.makedirs(salida, exist_ok=True)
    rutas = []
    for i, t in enumerate(tiras):
        dur = max(0.5, t["hasta"] - t["desde"])
        n = max(2, int(round(dur * fps)))
        dst = os.path.join(salida, "tira_%02d.jpg" % (i + 1))
        p = subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", "%.3f" % t["desde"], "-t", "%.3f" % dur, "-i", video,
                            "-vf", "fps=%g,scale=%d:-2,tile=%dx1" % (n / dur, ancho, n), "-frames:v", "1", "-q:v", "3", dst], capture_output=True, text=True)
        rutas.append(dst if p.returncode == 0 and os.path.isfile(dst) else None)
    return rutas


def revisar(video, maqueta, salida, imprimir=print):
    """Las tiras de un video con su maqueta → 0 ok · 1 falla. Deja `salida/tiras.json` con lo que hay en cada una."""
    with open(maqueta, encoding="utf-8") as fh:
        m = json.load(fh)
    tiras = plan(m)
    if not tiras:
        imprimir("revisar: la maqueta no trae anotaciones, marcas ni eventos: no hay tiras que sacar")
        return 0
    rutas = sacar(video, tiras, salida)
    for t, r in zip(tiras, rutas):
        t["archivo"] = r
    with open(os.path.join(salida, "tiras.json"), "w", encoding="utf-8") as fh:
        json.dump(tiras, fh, ensure_ascii=False, indent=1)
    malas = [i + 1 for i, r in enumerate(rutas) if not r]
    for i, t in enumerate(tiras):
        imprimir("tira %02d · %.1f–%.1f s · %s%s" % (i + 1, t["desde"], t["hasta"], " · ".join(t["que"])[:200], "  → " + t["archivo"] if t["archivo"] else "  (no salió)"))
    imprimir("revisar: %d tira(s) de movimiento en %s. MÍRALAS antes de entregar: ¿algo salta de sitio de un cuadro al siguiente, parpadea, entra "
             "de golpe o todo a la vez, o un rótulo se separa de su parte?" % (len(tiras) - len(malas), salida))
    if malas:
        imprimir("FALLA revisar: no salieron las tiras %s (¿ffmpeg?, ¿el video dura menos que la maqueta?)" % malas)
    return 1 if malas else 0


def main():
    p = argparse.ArgumentParser(description="Tiras de cuadros seguidos de un video 3D ya renderizado, una por cada señal, para revisar el movimiento.")
    p.add_argument("video"); p.add_argument("maqueta"); p.add_argument("--salida", required=True, metavar="DIR")
    a = p.parse_args()
    if not os.path.isfile(a.video) or not os.path.isfile(a.maqueta):
        print("no existe %s" % (a.video if not os.path.isfile(a.video) else a.maqueta)); return 2
    return revisar(a.video, a.maqueta, a.salida)


if __name__ == "__main__":
    sys.exit(main())
