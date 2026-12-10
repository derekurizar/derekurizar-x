#!/usr/bin/env python3
"""/video-3d · lo que el usuario VE antes de la voz (m591) → `video3d.py ver TRABAJO`.

Los retoques visuales costaron el 16 % de los tokens de 10 corridas, y la mitad salió de lo que el usuario vio en el video
ya producido. La parada del cierre (y la parada única de m584) le enseñan, sin créditos, lo que ya está dibujado:

  · la hoja del storyboard en 9:16 y en 4:5;
  · UNA hoja por mundo (la del primer tramo de ese mundo que la tenga), en 9:16 y en 4:5;
  · la línea C3D20 (cuánto del video va sobre el mapa del país) y sus avisos, con la misma medida de `guion --check`;
  · si conviene una PREVIA con voz falsa (0 créditos, ≈ 7 min de render en 9:16): en un tema nuevo (una pieza, un evento o un
    estilo que ningún video entregado ha usado) o cuando el usuario la pide (`--previa`); con los comandos listos, sobre una
    COPIA del TRABAJO (sesiones/_previa_<slug>/), para que la voz falsa nunca toque audio/ ni los tiempos del TRABAJO.

No escribe nada en el TRABAJO, salvo con `--generar`: si falta una hoja, corre `storyboard` (dibuja; no cobra).
La última línea es «RETORNO {json}» (lo que copia el director en la parada).

Uso: python3 scripts/video3d.py ver TRABAJO [--generar] [--previa]  · exit 0 ok · 1 falta maqueta.json o el storyboard falló
"""
import glob
import json
import os

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PREVIA_MIN = 7   # minutos que tarda la previa en 9:16 (voz falsa + tiempos + render + montar; medido en los pilotos): el piso
# m708: la previa de un video con un mundo de Blender (diorama, papel, arquitecto) tarda mucho más que «≈ 7 min» (el 4:5
# de una parte tardó 731 s y la placa de Blender 637 s): three.js ≈ 2× la duración; Blender ≈ 20 min por cada 45 s
PREVIA_THREE_X, PREVIA_BLENDER_MIN_POR_45S = 2.0, 20.0


def minutos_previa(total_s, estilos):
    """Los minutos de la previa 9:16 según la duración y los estilos de sus mundos (m708)."""
    try:
        raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        with open(os.path.join(raiz, "design", "sets3d", "estilos.json"), encoding="utf-8") as fh:
            cat = {e["id"]: e for e in json.load(fh).get("estilos") or []}
    except (OSError, ValueError, KeyError, TypeError):
        cat = {}
    blender = any((cat.get(e) or {}).get("motor") == "blender" for e in estilos)
    base = PREVIA_THREE_X * float(total_s or 0) / 60.0 + 2.0
    if blender:
        base += PREVIA_BLENDER_MIN_POR_45S * float(total_s or 0) / 45.0 / max(1, len(estilos))
    return max(PREVIA_MIN, int(round(base)))


def _leer(p):
    with open(p, encoding="utf-8") as fh:
        return json.load(fh)


def tramos_de(V3, m):
    """[(id, mundo, escala, estilo)] en orden; una maqueta de un solo mundo es el tramo «único» (como `maqueta3d.py escena`)."""
    if m.get("tramos") and m.get("mundos"):
        out = []
        for tr in m["tramos"]:
            mu = m["mundos"].get(tr.get("mundo")) or {}
            out.append((tr.get("id"), tr.get("mundo"), mu.get("escala") or "pais", mu.get("estilo") or m.get("estilo")))
        return out
    mu = m.get("mundo") or {}
    return [("único", "mundo", mu.get("escala") or "pais", m.get("estilo"))]


def tipos_de(m):
    """Los tipos del catálogo que dibuja una maqueta (piezas de cada mundo y eventos de cada tramo) y sus estilos."""
    tipos, estilos = set(), set()
    mundos = list((m.get("mundos") or {}).values()) or [m.get("mundo") or {}]
    for mu in mundos:
        tipos.update(p.get("tipo") for p in (mu or {}).get("piezas") or [] if p.get("tipo"))
        if (mu or {}).get("estilo"):
            estilos.add(mu["estilo"])
    for x in (m.get("tramos") or []) + [m]:
        tipos.update(e.get("tipo") for e in x.get("eventos") or [] if isinstance(e, dict) and e.get("tipo"))
    if m.get("estilo"):
        estilos.add(m["estilo"])
    return tipos, estilos


def entregados():
    """Lo que ya dibujaron los videos entregados (videos3d/*/maqueta.json): {tipos}, {estilos}, cuántos."""
    tipos, estilos, n = set(), set(), 0
    for p in glob.glob(os.path.join(RAIZ, "videos3d", "*", "maqueta.json")):
        try:
            t, e = tipos_de(_leer(p))
        except (OSError, ValueError):
            continue
        tipos |= t
        estilos |= e
        n += 1
    return tipos, estilos, n


def medir(V3, trabajo, pide_previa=False):
    """→ dict con storyboard, hojas por mundo, mapa (C3D20), previa y lo que falta dibujar. No escribe nada."""
    m = _leer(os.path.join(trabajo, "maqueta.json"))
    rt = os.path.join(trabajo, "tiempos.json")
    T = _leer(rt) if os.path.exists(rt) else {}
    total = float(T.get("total_s") or m.get("duracion_s") or 0)
    real = bool(T.get("real"))
    r = lambda p: V3.rel(p)  # noqa: E731
    sb = {"9:16": os.path.join(trabajo, "storyboard", "hoja_9x16.jpg"), "4:5": os.path.join(trabajo, "storyboard_4x5", "hoja_4x5.jpg")}
    faltan = [r(p) for p in sb.values() if not os.path.exists(p)]
    hojas, vistos = [], {}
    for tid, mundo, escala, estilo in tramos_de(V3, m):
        h9 = os.path.join(trabajo, "escenas", str(tid), "hoja_9x16.jpg")
        h4 = os.path.join(trabajo, "escenas_4x5", str(tid), "hoja_4x5.jpg")
        if mundo in vistos:   # una hoja por mundo: la del primer tramo que la tenga
            x = vistos[mundo]
            x["tramos"].append(tid)
            if not x["existe"] and os.path.exists(h9):
                x.update(hoja_9x16=r(h9), hoja_4x5=r(h4), existe=True)
            continue
        vistos[mundo] = {"mundo": mundo, "escala": escala, "estilo": estilo, "tramos": [tid], "hoja_9x16": r(h9), "hoja_4x5": r(h4), "existe": os.path.exists(h9)}
        hojas.append(vistos[mundo])
    faltan += [x["hoja_9x16"] for x in hojas if not x["existe"]]
    f_mapa, av_mapa, linea = V3.revisar_mapa(V3.estado(trabajo), m, total, real=real)
    tipos, estilos = tipos_de(m)
    t_ent, e_ent, n_ent = entregados()
    nuevos_t = sorted(tipos - t_ent) if n_ent else []
    nuevos_e = sorted(estilos - e_ent) if n_ent else []
    por_que = []
    if pide_previa:
        por_que.append("la pidió el usuario")
    if nuevos_t:
        por_que.append("tema nuevo: %s nunca se ha visto en un video entregado" % ", ".join(nuevos_t[:6]))
    if nuevos_e:
        por_que.append("estilo nuevo: %s" % ", ".join(nuevos_e))
    slug = os.path.basename(os.path.normpath(trabajo)).replace("video3d-", "", 1)
    copia = "sesiones/_previa_%s" % slug
    t_rel = r(trabajo)
    previa = {
        "recomendada": bool(por_que), "por_que": "; ".join(por_que) or "nada nuevo: todo lo que dibuja ya salió en un video entregado",
        "minutos": minutos_previa(total, {x["estilo"] for x in hojas if x.get("estilo")}), "creditos": 0, "copia": copia, "video": copia + "/salida/",
        # sobre una COPIA: la voz falsa y sus tiempos nunca tocan audio/, tiempos.json ni render3d/ del TRABAJO
        "comandos": ["rm -rf %s && cp -R %s %s" % (copia, t_rel, copia),
                     "python3 scripts/video3d.py voz-falsa %s" % copia,
                     "python3 scripts/video3d.py tiempos %s" % copia,
                     "python3 scripts/video3d.py render %s --formato 9:16" % copia,
                     "python3 scripts/video3d.py montar %s --formato 9:16" % copia],
        "despues": "rm -rf %s (la previa no se entrega ni se registra)" % copia,
    }
    return {"trabajo": t_rel, "storyboard": {k: r(p) for k, p in sb.items()}, "hojas": hojas,
            "mapa": {"linea": linea, "avisos": av_mapa, "fallas": f_mapa}, "previa": previa, "faltan": faltan}


def cmd_ver(V3, a):
    trabajo = os.path.abspath(a.trabajo)
    if not os.path.exists(os.path.join(trabajo, "maqueta.json")):
        return V3.falla("falta maqueta.json: corre guion --check primero")
    R = medir(V3, trabajo, getattr(a, "previa", False))
    if R["faltan"] and getattr(a, "generar", False):
        print("faltan %d hoja(s): storyboard (sin créditos)" % len(R["faltan"]))
        import argparse
        rc = V3.cmd_storyboard(argparse.Namespace(trabajo=a.trabajo, formato="ambos", sin_escenas=False))
        if rc:
            return rc
        R = medir(V3, trabajo, getattr(a, "previa", False))
    print("storyboard: %s · %s" % (R["storyboard"]["9:16"], R["storyboard"]["4:5"]))
    for x in R["hojas"]:
        print("mundo %-14s (%s%s): %s%s" % (x["mundo"], x["escala"], ", " + x["estilo"] if x["estilo"] else "", x["hoja_9x16"], "" if x["existe"] else "  ← FALTA (ver --generar)"))
    print(R["mapa"]["linea"] or "mapa del país: 0 s (el video no pasa por el mapa)")
    for x in R["mapa"]["fallas"]:
        print("FALLA " + x)
    for x in R["mapa"]["avisos"]:
        print("AVISO " + x)
    p = R["previa"]
    print("previa con voz falsa: %s (%s)" % ("RECOMENDADA" if p["recomendada"] else "opcional", p["por_que"]))
    if p["recomendada"]:
        for c in p["comandos"]:
            print("  " + c)
    print("RETORNO " + json.dumps(R, ensure_ascii=False))
    return 0
