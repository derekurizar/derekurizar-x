#!/usr/bin/env python3
"""video3d_tiras.py — LAS TIRAS DE MOVIMIENTO de un video 3D ya renderizado (el estándar de lo 3D, 2026-12-12).

Un cuadro suelto no dice cómo se mueve algo: en el piloto del estándar, unos rótulos que cambiaban de lado con la cámara
se veían bien en cada cuadro de la hoja y «rebotaban» en el video. Esto saca, del mp4 final, una TIRA de cuadros seguidos
(4 por segundo, 3 s) alrededor de cada señal del video (cada anotación, marca y evento, y cada cambio de mundo), para
mirar el movimiento antes de entregar: ¿algo salta de sitio, parpadea, entra de golpe o se queda quieto de más?

    python3 scripts/video3d_tiras.py VIDEO.mp4 MAQUETA.json --salida DIR     (o `video3d.py revisar <TRABAJO>`)
    python3 scripts/video3d_tiras.py --patron videos3d/<entrega> --por "<por qué es la vara>"

`--patron` (LOS VIDEOS DE REFERENCIA): el usuario elige un video entregado como vara de calidad; se guardan hasta
PATRON_TIRAS tiras suyas, repartidas por el video, en referencias/diseno/patron3d/<entrega>/ y se anota en
referencias/diseno/patron3d/patron.json (este script es su único escritor). El crítico mira una antes de puntuar el
detalle y la vida de un mundo: el 5 es ese nivel (referencias/roles/video-critico/3d.md).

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
PATRON_TIRAS = 6  # tiras que se guardan de un video de referencia
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PATRON_DIR = os.path.join(RAIZ, "referencias", "diseno", "patron3d")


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


def repartidas(tiras, n=PATRON_TIRAS):
    """n tiras repartidas por el video (la primera, la última y las de en medio a pasos iguales); todas si hay menos."""
    if len(tiras) <= n:
        return list(tiras)
    return [tiras[int(round(i * (len(tiras) - 1) / float(n - 1)))] for i in range(n)]


def patron(entrega, por, destino=None, imprimir=print):
    """Registra un video entregado como referencia de calidad → 0 ok · 1 falla · 2 uso incorrecto."""
    destino = destino or PATRON_DIR
    entrega = os.path.abspath(entrega)
    video, maqueta = os.path.join(entrega, "video.mp4"), os.path.join(entrega, "maqueta.json")
    if not os.path.isfile(video) or not os.path.isfile(maqueta):
        imprimir("FALLA patron: faltan video.mp4 o maqueta.json en %s (los mp4 quedan fuera de git: tiene que estar en esta máquina)" % entrega)
        return 2
    if not (por or "").strip():
        imprimir("FALLA patron: di por qué este video es la vara (--por): lo lee el crítico")
        return 2
    with open(maqueta, encoding="utf-8") as fh:
        m = json.load(fh)
    tiras = repartidas(plan(m))
    if not tiras:
        imprimir("FALLA patron: la maqueta no trae señales: no hay qué mirar")
        return 1
    slug = os.path.basename(entrega.rstrip(os.sep))
    carpeta = os.path.join(destino, slug)
    for viejo in (os.listdir(carpeta) if os.path.isdir(carpeta) else []):
        if viejo.startswith("tira_"):
            os.remove(os.path.join(carpeta, viejo))
    rutas = sacar(video, tiras, carpeta)
    if not all(rutas):
        imprimir("FALLA patron: no salieron todas las tiras (¿ffmpeg?)")
        return 1
    indice = os.path.join(destino, "patron.json")
    try:
        with open(indice, encoding="utf-8") as fh:
            P = json.load(fh)
    except (OSError, ValueError):
        P = {"version": 1, "_comentario": "Los videos 3D que el usuario eligió como vara de calidad. Lo escribe solo scripts/video3d_tiras.py --patron.", "videos": []}
    mundos = sorted({str((m.get("mundos") or {}).get(tr.get("mundo"), {}).get("escala") or "pais") for tr in m.get("tramos") or []} or {str((m.get("mundo") or {}).get("escala") or "pais")})
    entrada = {"entrega": slug, "por_que": por.strip(), "escalas": mundos, "duracion_s": m.get("duracion_s"),
               "tiras": [{"archivo": os.path.relpath(r, RAIZ) if r.startswith(RAIZ) else r, "desde": t["desde"], "hasta": t["hasta"], "que": t["que"][:4]} for t, r in zip(tiras, rutas)]}
    P["videos"] = [v for v in P.get("videos") or [] if v.get("entrega") != slug] + [entrada]
    with open(indice, "w", encoding="utf-8") as fh:
        json.dump(P, fh, ensure_ascii=False, indent=1)
    imprimir("patron: %s registrado como referencia con %d tiras en %s (%d video(s) en patron.json)" % (slug, len(rutas), carpeta, len(P["videos"])))
    return 0


def main():
    p = argparse.ArgumentParser(description="Tiras de cuadros seguidos de un video 3D ya renderizado, una por cada señal, para revisar el movimiento.")
    p.add_argument("video", nargs="?"); p.add_argument("maqueta", nargs="?"); p.add_argument("--salida", metavar="DIR")
    p.add_argument("--patron", metavar="ENTREGA", help="registra un video entregado (videos3d/<fecha>-<slug>) como referencia de calidad")
    p.add_argument("--por", help="con --patron: por qué ese video es la vara (lo lee el crítico)")
    a = p.parse_args()
    if a.patron:
        return patron(a.patron, a.por)
    if not (a.video and a.maqueta and a.salida):
        print("uso: video3d_tiras.py VIDEO.mp4 MAQUETA.json --salida DIR  ·  o --patron ENTREGA --por \"…\""); return 2
    if not os.path.isfile(a.video) or not os.path.isfile(a.maqueta):
        print("no existe %s" % (a.video if not os.path.isfile(a.video) else a.maqueta)); return 2
    return revisar(a.video, a.maqueta, a.salida)


if __name__ == "__main__":
    sys.exit(main())
