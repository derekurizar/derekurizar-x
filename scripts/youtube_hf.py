#!/usr/bin/env python3
"""youtube_hf.py — el 16:9 de /youtube-long como «mesa de archivo», dibujado y renderizado con HyperFrames.

Por qué existe (usuario, 2026-11-13): el 16:9 del motor propio era una foto por escena; el «arreglo» movía la cámara para
cumplir un gate de píxeles («pésimo»). Dinamismo es que ENTRE en pantalla lo que la voz nombra: fotos, recortes de
prensa, documentos, retratos, lugares en un mapa, fechas, cifras con su rótulo. Aquí cada pieza cae sobre una mesa
cuando la voz la dice y, una vez puesta, se queda quieta. La cámara no se mueve.

El guion visual es TRABAJO/plano.json (lo escribe el agente youtube-realizador, un capítulo cada uno, sobre el borrador
que arma este script) y lo valida `plano --check` (YT13–YT19 y YT25, un solo acento al frente; sobre los datos: nunca sobre píxeles).

  plano.json = {"mesas": [{"escenas": ["P1.e1", "promesa"], "golpes": [{"tipo", "escena", "dice", …}]}]}
    mesa   = un tema (6–45 s): sus piezas se apilan; al cambiar de mesa, todo se barre
    golpe  = una pieza que entra cuando la voz dice `dice` (palabras literales de la voz de `escena`, en orden)
    tipos  = foto · recorte · documento · persona · institucion · lugar · fecha · cifra · termino · cita · lista
    una escena `explica` o `tarjeta` es un TABLERO: su animación ya hecha va entera y quieta a la izquierda (clip del
    motor propio) y sus golpes caen a la derecha; va sola en su mesa
    los rótulos de capítulo y el cierre los arma este script (no van en el plano)
    una mesa puede llevar `maqueta`: un render 3D de la situación (cuando el lugar es la información); entra como un tablero
    (clips_maqueta_16x9/<mesa>.mp4, scripts/maqueta3d.py en modo pieza) con sus golpes a la derecha; gates YT20–YT24 en mesa.py

Uso (lo llama scripts/youtube.py; también directo):
  youtube_hf.py borrador TRABAJO            plano.borrador.json desde lo que ya traen las escenas
  youtube_hf.py digesto TRABAJO --capitulo N   lo que el realizador necesita para escribir plano_<N>.json
  youtube_hf.py plano TRABAJO [--check] [--hoja] [--capitulo N]   une plano_<N>.json → plano.json; gates; hoja de golpes
  youtube_hf.py maquetas TRABAJO [--fps 30] [--todo]   las mesas con maqueta 3D → clips_maqueta_16x9/<mesa>.mp4 (lo llama `youtube.py grabar`)
  youtube_hf.py proyecto TRABAJO [--capitulo N]   TRABAJO/hf/cap-N/ (un proyecto HyperFrames por capítulo) + hf/efectos.json
  youtube_hf.py revisar TRABAJO [--capitulo N]    hyperframes check + hoja de contacto (revision/hf_cap-N.jpg)
  youtube_hf.py render TRABAJO [--capitulo N] [--calidad looks]   render por capítulo (--workers 1) → segs_16x9/video_solo.mp4

Render SIEMPRE con --workers 1: con varios procesos de Chrome el video tiembla (medido 2026-11-13).
Exit 0 ok · 1 falla · 2 uso.
"""
import argparse
import glob
import hashlib
import json
import math
import os
import re
import shutil
import subprocess
import sys
import time

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import video as VD   # noqa: E402
import mesa as MS   # noqa: E402
from mesa import *   # noqa: E402,F401,F403  (el núcleo común: plano, gates, Mesa, mapas, documentos)

CSS = """
@font-face{font-family:'Archivo';font-weight:100 900;font-stretch:62% 125%;src:url('assets/fonts/archivo-wdth.woff2') format('woff2')}
@font-face{font-family:'JetBrains Mono';font-weight:100 800;src:url('assets/fonts/jetbrains-mono-var.woff2') format('woff2')}
#root{position:absolute;inset:0;font-family:'Archivo',sans-serif;color:$tinta;--papel:$papel;--papel2:$papel2;--tinta:$tinta;--acento:$acento;--gris:$gris;--cafe:$cafe;--mesa:$mesa;--mesa2:$mesa2;--sepia:$sepia;--sepia2:$sepia2;--filo:$filo;--filo2:$filo2;--kraft:$kraft;$minivars}
.pz{position:absolute}
.mov{position:relative}
.pila{position:relative;box-shadow:0 34px 70px rgba(0,0,0,.6),0 5px 12px rgba(0,0,0,.45)}
.velo{position:absolute;inset:0;background:#0b0705;opacity:0;pointer-events:none}
.cond{font-family:'Archivo',sans-serif;font-stretch:62%;font-weight:800;text-transform:uppercase;line-height:.94;letter-spacing:.005em}
.mono{font-family:'JetBrains Mono',monospace;text-transform:uppercase;letter-spacing:.1em}
.foto{background:$papel;padding:14px 14px 0}
.foto .im{position:relative;overflow:hidden}
.foto .im img{display:block;position:absolute;object-fit:cover}
.foto .pie{padding:12px 6px 14px}
.foto .pie b{display:block;font-weight:650;font-size:28px;line-height:1.12}
.foto .pie span{display:block;margin-top:5px;font-family:'JetBrains Mono',monospace;font-size:17px;color:#6b5a45;white-space:nowrap;overflow:hidden}
.ficha{background:$papel;padding:30px 36px 30px;border-top:12px solid $cafe}
.ficha.per{display:flex;gap:28px;align-items:flex-start}
.ficha .ret{flex:none;width:210px;height:250px;position:relative;overflow:hidden;background:$papel2}
.ficha .ret img{position:absolute;display:block}
.ficha .k{font-size:28px;color:#6b5a45;font-weight:600}
.ficha .n{margin-top:12px}
.ficha .r{margin-top:14px;font-size:32px;font-weight:500;line-height:1.18;color:#3a2c1f}
.ficha .f,.cifra .f,.recorte .f,.cita .f{margin-top:16px;font-family:'JetBrains Mono',monospace;font-size:18px;color:#7a6850}
.fecha{background:$papel;padding:10px}
.fecha .in{border:5px solid $tinta;padding:14px 26px 8px;text-align:center}
.fecha .s{font-size:29px;font-weight:700}
.fecha .b{font-size:168px;white-space:nowrap}
.cal{background:$papel;text-align:center}
.cal .top{background:$cafe;color:$papel;font-size:40px;padding:10px 0 8px}
.cal .mes{font-size:150px;padding:18px 0 0}
.cal .sub{font-size:29px;font-weight:700;padding:0 0 18px;color:#3a2c1f}
.cifra{background:$mesa2;border:1px solid rgba(246,242,232,.22);padding:22px 36px 26px;color:$papel}
.cifra .v{color:$acento;white-space:nowrap}
.cifra .l{font-size:44px;margin-top:2px}
.cifra .f{color:$gris}
.recorte{background:$papel2;padding:26px 32px 28px}
.recorte .cab{display:flex;justify-content:space-between;align-items:baseline;border-bottom:4px solid $tinta;padding-bottom:10px}
.recorte .cab .m{font-size:40px}
.recorte .cab .d{font-family:'JetBrains Mono',monospace;font-size:20px;color:#4e3f2f}
.recorte .t{font-size:56px;margin-top:18px;text-transform:none;line-height:1}
.recorte .x{font-size:38px;line-height:1.3;margin-top:16px;font-weight:450;color:#2b2016}
.doc-txt .cab{display:block}
.doc-txt .cab .d{margin-top:6px}
.hl{background-image:linear-gradient($acento,$acento);background-repeat:no-repeat;background-size:0% 100%;-webkit-box-decoration-break:clone;box-decoration-break:clone;padding:2px 0}
.nota{background:$acento;padding:26px 34px 24px}
.nota .cond{font-size:66px}
.nota.cr{background:$papel}
.cifra.cr .v{color:$papel}
.cifra.cr .cuad i{background:$papel}
.cita{background:$papel;padding:34px 44px 34px;border-left:14px solid $cafe}
.cita .q{font-size:44px;line-height:1.24;font-weight:500;color:#a89a80}
.cita .a{margin-top:20px;font-size:40px}
.cita .c{margin-top:6px;font-size:28px;color:#4e3f2f;font-weight:500}
.doc{background:#FBF9F3;position:relative;overflow:hidden}
.doc img{display:block;position:absolute}
.doc .marca{position:absolute;background:$acento;mix-blend-mode:multiply;opacity:.85}
.tab{position:absolute;background:$tinta;color:$papel;padding:12px 22px 10px;max-width:760px}
.tab .cond{font-size:44px}
.tab .mono{font-size:19px;color:$acento;margin-bottom:4px}
.mapa{background:$papel2;padding:16px}
.mapa svg{display:block;background:#DCD2BC}
.mapa .tierra{fill:#C3B391;stroke:#8d7b5c;stroke-width:.8}
.mapa .gt{fill:$cafe;stroke:$tinta;stroke-width:1.2}
.mapa text{font-family:'Archivo',sans-serif;font-stretch:62%;font-weight:800;fill:$tinta;text-transform:uppercase}
.pizarra{background:#231c18;border:3px solid rgba(246,242,232,.85);overflow:hidden}
.maqueta{overflow:hidden}
.mq-pie{position:absolute;left:26px;right:26px;bottom:10px;font-family:'JetBrains Mono',monospace;font-size:18px;line-height:1.3;color:$gris}
.chip{display:inline-block;background:$papel;padding:16px 26px 12px;box-shadow:0 18px 36px rgba(0,0,0,.55);white-space:nowrap}
.chip .cond{font-size:52px}
.chip.ac{background:$acento}
.cuad{display:grid;grid-template-columns:repeat(6,34px);gap:8px;margin-top:14px}
.cuad i{display:block;width:34px;height:34px;background:$acento;opacity:0}
.rot{position:absolute;left:0;right:0;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;padding:0 150px;color:$papel}
.rot .k{font-size:34px;color:$acento}
.rot .t{font-size:190px;margin-top:18px;line-height:.9}
.rot .a{font-size:74px;margin-top:26px;color:$gris}
.cie{position:absolute;left:110px;top:90px;width:900px;color:$papel}
.cie .k{font-size:30px;color:$acento}
.cie .li{font-size:64px;margin-top:22px;text-transform:none;line-height:1}
.cie .fin{font-size:46px;line-height:1.2;font-weight:500;margin-top:44px;color:$papel}
.cie .sus{margin-top:50px;display:inline-block;background:$acento;color:$tinta;padding:18px 34px 14px}
.cie .sus .cond{font-size:60px}
.cie .han{margin-top:18px;font-size:30px;color:$gris}
@font-face{font-family:'Instrument Serif';font-style:italic;font-weight:400;src:url('assets/fonts/instrument-serif-400i.woff2') format('woff2')}
""" + CSS_OFICIO + """
.cal{position:relative}
.cal .hoja{position:absolute;left:0;top:0;right:0;bottom:0;background:$papel;border-bottom:2px solid $papel2}
.sup-corcho{background:radial-gradient(rgba(0,0,0,.30) 1.6px,transparent 2.2px) 0 0/15px 15px,radial-gradient(1500px 900px at 46% 40%,$corcho2 0%,$corcho 55%,$fondo 100%)}
.sup-expediente{background:repeating-linear-gradient(0deg,rgba(0,0,0,.07) 0 2px,transparent 2px 7px),radial-gradient(1500px 900px at 46% 40%,$exped2 0%,$exped 58%,$fondo 100%)}
"""


# ---------- contexto: escenas, tiempos, capítulos ----------
from anuncio import MENSAJE as AN_MENSAJE   # el mensaje fijo del cierre (referencias/flujo-anuncio.md)

def contexto(trabajo):
    import youtube as YT
    E = leer(os.path.join(trabajo, "escenas.json"))
    es = YT.claves_visuales(E["escenas"])
    TR = E.get("transicion_s", VD.TRANSICION)
    offs, off = [], 0.0
    for k, S in enumerate(es):
        offs.append(cuadro(off))
        off += S["dur"] - (TR if k < len(es) - 1 else 0.0)
    total = cuadro(off)
    caps, act = [], None
    for i, S in enumerate(es):
        if S["tipo"] == "capitulo" or act is None:
            num = (S.get("H") or {}).get("numero") if S["tipo"] == "capitulo" else 1
            act = {"numero": num or len(caps) + 1, "idx": [], "titulo": " ".join(w["text"] for w in (S.get("H") or {}).get("titulo") or [])}
            caps.append(act)
        act["idx"].append(i)
    for k, c in enumerate(caps):
        c["ini"] = offs[c["idx"][0]]
        c["fin"] = offs[caps[k + 1]["idx"][0]] if k + 1 < len(caps) else total
    ctx = {"trabajo": trabajo, "E": E, "es": es, "offs": offs, "total": total, "caps": caps, "Y": YT.estado_y(trabajo),
           "por_clave": {S["clave"]: i for i, S in enumerate(es)}}
    ctx["visible"] = visible_16x9(ctx)   # m233: YT13 mide si la pieza del número sigue al frente cuando la voz lo dice
    # la mesa con oficio en el 16:9 (2026-11-20): los tipos nuevos (regla, módulo, piezas para explicar) y los que no ocupan
    # lugar (hilo, luz) pasan YT16; el `cambio` cita una nota leída: es archivo real (como en el vertical)
    ctx["reglas"] = {"TIPOS": TIPOS + PIEZAS_OFICIO + MARCAS_MESA, "ARCHIVO": ARCHIVO + ("cambio",)}
    return ctx


TAPADA_MAX = 0.5   # m233: una pieza tapada en más de esto por las que entraron después ya no muestra su número


def visible_16x9(ctx):
    """m233 (YT13 en el 16:9, como MV1 en el vertical): → visible(M, g, t), ¿la pieza `g` de la mesa `M` sigue al frente en el
    segundo `t`? Usa la misma colocación que el dibujo (`medida` + `escala_mesa` → `colocar`): cuenta desde 1 s antes de que
    entre; deja de contar cuando la atenúa el velo (VISIBLES piezas nuevas encima, Mesa.cerrar) o cuando las que entraron
    después la tapan en más de la mitad. Una mesa que no se puede medir no se mide (vale lo de antes: basta con que entre)."""
    cache = {}

    def lugar(M):
        k = (M.get("id"), M["idx"][0])
        if k not in cache:
            import youtube as YT
            gs = [g for g in M["golpes"] if not g.get("_acto")]
            try:
                F = fichas(ctx["trabajo"])
                elenco = ctx.get("elenco") or YT.elenco_serie(ctx["Y"])
                tablero = M["clase"] in ("tablero", "maqueta")
                med = [medida(ctx, g, F, 660 if tablero else 1150, elenco) for g in gs]
                f_, pos, _ = escala_mesa(gs, med, tablero)
                cache[k] = (gs, [(x, y, int(w * f_), int(h * f_)) for (x, y), (w, h, _) in zip(pos, med)])
            except DATOS_ILEGIBLES:
                cache[k] = None
        return cache[k]

    def visible(M, g, t):
        L = lugar(M)
        if not L or not any(x is g for x in L[0]):
            return True
        gs, cajas = L
        k = next(j for j, x in enumerate(gs) if x is g)
        if not (g["_t"] - 1.0 <= t <= M["fin"] + 0.05):
            return False
        if k + VISIBLES < len(gs) and gs[k + VISIBLES]["_t"] - LEAD + 0.1 <= t:   # el velo de Mesa.cerrar
            return False
        x, y, w, h = cajas[k]
        tapa = 0.0
        for j in range(k + 1, len(gs)):
            if gs[j]["_t"] - LEAD > t:
                break
            px, py, pw, ph = cajas[j]
            tapa += max(0, min(x + w, px + pw) - max(x, px)) * max(0, min(y + h, py + ph) - max(y, py))
        return tapa / float(max(1, w * h)) <= TAPADA_MAX
    return visible


# ---------- el plano: carga, tiempos y mesas ----------


# ---------- gates YT13–YT19 ----------


# ---------- borrador: lo que las escenas ya traen ----------
def borrador(ctx):
    """Un plano de partida con lo que cada escena ya trae (su foto, su cifra, los años y las cifras que dice la voz, las personas
    que nombra, la cita, la definición). El realizador lo mejora; la maqueta lo usa tal cual."""
    import youtube as YT
    es = ctx["es"]
    elenco = YT.elenco_serie(ctx["Y"])
    F = fichas(ctx["trabajo"])
    mesas, act, dur = [], None, 0.0
    usos_foto = {}   # m175: la foto de la escena respeta YT15 (≤ FOTO_USOS_MAX veces, a ≥ FOTO_SEPARACION_S s)
    for i, S in enumerate(es):
        if S["tipo"] in PROPIAS:
            act = None
            continue
        gs = []
        pal = S.get("palabras") or []

        def frase(k0, n=2):
            return " ".join(w["text"] for w in pal[k0:k0 + n])
        N, H, T = S.get("N") or {}, S.get("H") or {}, S.get("T") or {}
        fid = YT.foto_id(N.get("foto")) if N.get("foto") else None
        ts_foto = usos_foto.get(fid) or []
        if fid and fid in F and pal and len(ts_foto) < FOTO_USOS_MAX and all(abs(ctx["offs"][i] - t_) >= FOTO_SEPARACION_S for t_ in ts_foto):
            usos_foto.setdefault(fid, []).append(ctx["offs"][i])
            tit = " ".join(w["text"] for w in N.get("titular") or [] if isinstance(w, dict))
            gs.append((0, {"tipo": "foto", "escena": S["clave"], "dice": frase(0), "foto": fid, "pie": " ".join((tit or F[fid].get("descripcion") or "").split()[:8])}))
        if S["tipo"] == "cita" and H.get("texto"):
            txt = " ".join(w["text"] for w in H["texto"])
            r = buscar(S, " ".join(txt.split()[:3]), 0)
            gs.append((r[1] if r else 0, {"tipo": "cita", "escena": S["clave"], "dice": frase(r[1] if r else 0, 3), "texto": txt, "autor": H.get("autor") or "",
                                          "cargo": H.get("cargo") or ""}))
        if S["tipo"] in ("definicion", "golpe") and (T.get("pant") or {}).get("texto"):
            linea = " ".join(w["text"] for w in T.get("linea") or [])
            gs.append((0, {"tipo": "termino", "escena": S["clave"], "dice": frase(0), "texto": T["pant"]["texto"], "definicion": linea if S["tipo"] == "definicion" else ""}))
        if S["tipo"] not in TABLERO:
            for k, w in enumerate(pal):
                if not w.get("num"):
                    continue
                txt = w["text"].strip(" ,.;:")
                if re.fullmatch(r"(1[89]|20)\d\d", txt):
                    gs.append((k, {"tipo": "fecha", "escena": S["clave"], "dice": w["text"], "grande": txt, "chico": pal[k - 1]["text"] if k and pal[k - 1]["text"].lower() in ("en", "desde", "hasta") else "año"}))
                else:
                    cif = N.get("cifra") or {}
                    rot = cif.get("etiqueta") if cif and numeros(cif.get("texto")) & numeros(txt) else " ".join(x["text"] for x in pal[k + 1:k + 3]).strip(" ,.;:")
                    gs.append((k, {"tipo": "cifra", "escena": S["clave"], "dice": w["text"], "valor": (cif.get("texto") if cif and numeros(cif.get("texto")) & numeros(txt) else txt),
                                   "rotulo": rot or "cifra"}))
            for j, ts in YT.nombradas(S, elenco).items():
                k = next((k for k, w in enumerate(pal) if abs(w["start"] - ts[0]) < 0.01), 0)
                gs.append((k, {"tipo": "persona", "escena": S["clave"], "dice": frase(k, 2), "persona": elenco[j]["nombre"], "cargo": elenco[j]["cargo"]}))
        gs = [g for _, g in sorted(gs, key=lambda x: x[0])]
        nueva = (act is None or S["tipo"] in TABLERO or act.get("_tab") or dur + S["dur"] > 26 or len(act["escenas"]) >= 3)
        if nueva:
            act = {"escenas": [], "golpes": [], "_tab": S["tipo"] in TABLERO}
            mesas.append(act)
            dur = 0.0
        act["escenas"].append(S["clave"])
        # m175: un año que la voz repite en la mesa entra una vez (la pieza ya puesta lo muestra: YT13 queda cubierto)
        anios = {g.get("grande") for g in act["golpes"] if g["tipo"] == "fecha"}
        for g in gs:
            if g["tipo"] == "fecha":
                if g.get("grande") in anios:
                    continue
                anios.add(g.get("grande"))
            act["golpes"].append(g)
        dur += S["dur"]
    for m in mesas:
        m.pop("_tab", None)
    return {"version": 1, "mesas": mesas}


# ---------- tamaños y colocación ----------


ANCHO_PIEZA_16X9 = 900   # el ancho de una pieza completa de la mesa con oficio en el 16:9 (el vertical: 791)


def medida(ctx, g, F, ancho_max, elenco):
    """(ancho, alto, extras) de una pieza. `ancho_max` es lo que deja la mesa (con un tablero, la columna derecha)."""
    t = g["tipo"]
    if g.get("w"):
        ancho_max = min(ancho_max, int(g["w"]))
    if t == "foto":
        r = F.get(g.get("foto")) or {}
        tw, th = (r.get("tamano") or [1600, 1000])[:2]
        rc = g.get("recorte") if isinstance(g.get("recorte"), list) and len(g["recorte"]) == 4 else [0, 0, 1, 1]
        a = (tw * rc[2]) / max(1.0, th * rc[3])
        w = min(ancho_max, int(g.get("w") or (840 if a >= 1.25 else 620 if a >= 0.9 else 460)))
        hi = int(min((w - 28) / a, 540 if a >= 0.9 else 600))
        hi = max(hi, int((w - 28) / 2.4))
        return w, hi + 14 + 46 + 34 * renglones(g.get("pie"), 28, w - 40, False), {"hi": hi, "a": a, "rc": rc}
    if t == "recorte":
        w = min(ancho_max, 900)
        h = 26 + 62 + (18 + 58 * renglones(g.get("titular"), 56, w - 64) if g.get("titular") else 0) + \
            (16 + 50 * renglones("«%s»" % g.get("extracto"), 38, w - 64, False) if g.get("extracto") else 0) + 30
        return w, h, {}
    if t in ("persona", "institucion"):
        nombre = g.get("persona") or g.get("nombre") or ""
        ret = retrato_de(elenco, g) if t == "persona" else None
        w = min(ancho_max, 1100 if len(nombre) > 22 else 780)
        dentro = w - 72 - (238 if ret else 0)
        px = tam_nombre(nombre, dentro)
        rol = g.get("cargo") if t == "persona" else g.get("rol")
        h = 12 + 30 + 34 + 12 + int(px * 0.94) * renglones(nombre, px, dentro) + (14 + 38 * renglones(rol, 32, dentro, False) if rol else 0) + \
            (34 if g.get("fuente") else 0) + 30
        return w, max(h, 322 if ret else 0), {"px": px, "ret": ret}
    if t == "lugar":
        if g.get("mapa") == "guatemala":
            return 432, 450 + 60 + 32, {}
        A = atlas(g.get("puntos") or [], min(ancho_max - 32, 1150))
        return A["w"] + 32, A["h"] + 32, {"A": A}
    if t == "fecha":
        if g.get("estilo") == "calendario":
            return 360, 340, {}
        w = max(400, int(len(str(g.get("grande") or "")) * 168 * 0.43) + 92)
        return min(w, ancho_max), 276, {}
    if t == "cifra":
        v = str(g.get("valor") or "")
        px = 236 if len(v) <= 4 else 170 if len(v) <= 7 else 124 if len(v) <= 11 else 96
        w = min(ancho_max, max(400, int(len(v) * px * 0.44) + 76))
        cu = int(g.get("cuadros") or 0)
        w = ancho_cifra_oficio(g, w, ancho_max)   # 3b: cada100, puntos y equivale (comunes con el vertical)
        h = 22 + int(px * 0.94) + 4 + 44 * renglones(g.get("rotulo"), 44, w - 72) + (14 + 42 * math.ceil(cu / 6) if cu else 0) + (34 if g.get("fuente") else 0) + 26
        return w, h + alto_cifra_oficio(g, w), {"px": px}
    of = medida_oficio(g, ancho_max, elenco, ANCHO_PIEZA_16X9)   # sigla, tacha, etapas, cambio, trayectoria, regla, módulo
    if of:
        return of
    if t == "termino":
        if g.get("definicion"):
            w = min(ancho_max, 860)
            px = tam_nombre(g["texto"], w - 72, 96)
            return w, 12 + 30 + 34 + 12 + int(px * 0.94) * renglones(g["texto"], px, w - 72) + 14 + 38 * renglones(g["definicion"], 32, w - 72, False) + 30, {"px": px}
        w = min(ancho_max, max(380, int(len(g.get("texto") or "") * 66 * 0.47) + 84))
        return w, 50 + 62 * renglones(g.get("texto"), 66, w - 68), {}
    if t == "cita":
        w = min(ancho_max, 1020)
        return w, 68 + 55 * renglones("«%s»" % g.get("texto"), 44, w - 102, False) + 20 + 40 + (34 if g.get("cargo") else 0), {}
    if t == "documento":
        D = doc_de(ctx, g)
        if ancho_max < 900 and D.get("frase"):
            w = ancho_max
            return w, 34 + 30 + 52 * renglones(g.get("titulo") or D["tab"][0], 50, w - 76) + 16 + 46 * renglones("«%s»" % D["frase"], 34, w - 76, False) + 34, {"D": D, "texto": True}
        w = min(ancho_max, D["w"])
        return w, int(D["h"] * w / D["w"]), {"D": D, "k": w / D["w"]}
    if t == "lista":
        largo = max([len((it or {}).get("texto") or "") for it in g.get("items") or []] or [6])
        ficha_w = int(largo * 52 * 0.455) + 56
        corr = max(0, min(200, ancho_max - ficha_w - 40))
        # el contador (`cuenta`, la mesa con oficio) va debajo de la lista: la pieza crece lo que él mide
        return min(ancho_max, ficha_w + corr + 40), 104 * len(g.get("items") or []) + (70 if g.get("lazo") else 20) + (200 if g.get("cuenta") else 0), \
            {"ficha_w": ficha_w, "corr": corr}
    return 400, 200, {}


def colocar(piezas, tablero=False):
    """Coloca las piezas de una mesa en el orden en que entran: cada una busca el sitio que menos tapa a las tres últimas y
    queda cerca de la anterior (la vista no salta). → [(x, y)]. Un golpe con `x`,`y` fija solo esa pieza (m451): las demás
    se siguen acomodando alrededor, sin taparla ni quedar debajo de ella cuando entra después."""
    X0, X1, Y0, Y1 = (1160 if tablero else 100), 1824, 58, 1012

    def fija(w, h, g):
        if g.get("x") is not None and g.get("y") is not None:   # a mano, pero nunca fuera del cuadro
            return (max(40, min(int(g["x"]), 1880 - w)), max(30, min(int(g["y"]), 1050 - h)))
        return None
    fijas = [fija(w, h, g) for w, h, g in piezas]
    puestos, out = [], []
    for k, (w, h, g) in enumerate(piezas):
        if fijas[k]:
            pos = fijas[k]
        else:
            # las fijas que entran después: quedar debajo de una también tapa (la pieza automática deja de leerse)
            luego = [(fijas[j][0], fijas[j][1], piezas[j][0], piezas[j][1]) for j in range(k + 1, len(piezas)) if fijas[j]]
            mejor, pos = None, (X0, Y0)
            for y in range(Y0, max(Y0, Y1 - h) + 1, 24):
                for x in range(X0, max(X0, X1 - w) + 1, 24):
                    s = 0.0
                    for edad, (px, py, pw, ph) in enumerate(reversed(puestos)):
                        ox = max(0, min(x + w, px + pw) - max(x, px))
                        oy = max(0, min(y + h, py + ph) - max(y, py))
                        tapa = ox * oy / float(pw * ph)
                        # tapar a una de las tres últimas es lo peor; tapar a una vieja (ya atenuada) también cuesta: primero la mesa vacía
                        s += tapa * (16.0 if edad == 0 else 10.0 if edad == 1 else 5.0 if edad == 2 else 1.6) * 1000
                    for px, py, pw, ph in luego:
                        ox = max(0, min(x + w, px + pw) - max(x, px))
                        oy = max(0, min(y + h, py + ph) - max(y, py))
                        s += ox * oy / float(max(1, w * h)) * 16000
                    if puestos:
                        px, py, pw, ph = puestos[-1]
                        d = math.hypot((x + w / 2) - (px + pw / 2), (y + h / 2) - (py + ph / 2))
                        s += max(0.0, d - 1000) * 0.25
                    else:
                        s += (x - X0) * 0.4 + (y - Y0) * 0.6
                    s += (y - Y0) * 0.05 + (x - X0) * 0.01
                    if mejor is None or s < mejor:
                        mejor, pos = s, (x, y)
        puestos.append((pos[0], pos[1], w, h))
        out.append(pos)
    libres = [k for k in range(len(piezas)) if not fijas[k]]
    if libres:   # el conjunto, centrado en su zona (no arrinconado arriba a la izquierda); las fijas no se mueven
        P_ = [puestos[k] for k in libres]
        dx = max(0, int(((X0 + X1) - (min(p[0] for p in P_) + max(p[0] + p[2] for p in P_))) / 2))
        dy = max(0, int(((Y0 + Y1) - (min(p[1] for p in P_) + max(p[1] + p[3] for p in P_))) / 2))

        def choque(ddx, ddy):   # cuánto de las piezas libres cae sobre las fijas (o bajo ellas)
            return sum(max(0, min(puestos[k][0] + ddx + puestos[k][2], f[0] + f[2]) - max(puestos[k][0] + ddx, f[0])) *
                       max(0, min(puestos[k][1] + ddy + puestos[k][3], f[1] + f[3]) - max(puestos[k][1] + ddy, f[1]))
                       for k in libres for f in (puestos[j] for j in range(len(piezas)) if fijas[j]))
        if len(libres) == len(piezas) or choque(dx, dy) <= choque(0, 0):
            out = [(x + dx, y + dy) if not fijas[k] else (x, y) for k, (x, y) in enumerate(out)]
    return out


ESCALA_MIN = 0.8        # m172: más chica, la mesa se ve vacía mientras se llena y la letra de los documentos no se lee
TAPA_MAX = 0.15         # ninguna pieza tapa más de esto de una de las tres anteriores
DOC_GRANDE_MESA = 1     # m172: un documento grande (página o portada a lo ancho) por mesa; con tres, la letra quedaba a 0.68


def escala_mesa(gs, med, tablero=False):
    """La mesa a escala: se achica hasta que ninguna pieza tape más del 15 % de una de las tres anteriores, pero no bajo 0.8
    (mejor que la vieja quede debajo). → (escala, posiciones, (peor fracción tapada, pieza k, pieza j)). Si a 0.8 todavía
    tapa, el gate (m172, YT18) pide partir la mesa en dos."""
    pos, peor = [], (0.0, None, None)
    for f_ in (1.0, 0.93, 0.86, ESCALA_MIN):   # m451: una pieza fija (x, y) conserva su sitio; la escala vale para todas
        dims = [(int(w * f_), int(h * f_)) for w, h, _ in med]
        pos = colocar([(w, h, g) for (w, h), g in zip(dims, gs)], tablero)
        peor = (0.0, None, None)
        for k in range(len(pos)):
            for j in range(max(0, k - 3), k):
                ox = max(0, min(pos[k][0] + dims[k][0], pos[j][0] + dims[j][0]) - max(pos[k][0], pos[j][0]))
                oy = max(0, min(pos[k][1] + dims[k][1], pos[j][1] + dims[j][1]) - max(pos[k][1], pos[j][1]))
                fr = ox * oy / float(max(1, dims[j][0] * dims[j][1]))
                if fr > peor[0]:
                    peor = (fr, k, j)
        if peor[0] <= TAPA_MAX:
            return f_, pos, peor
    return f_, pos, peor


def es_doc_grande(g, ex):
    """Un documento que va como página o portada (no la ficha de texto que cabe en la columna de un tablero)."""
    return g.get("tipo") == "documento" and not ex.get("texto")


def revisar_colocacion(ctx, mesas):
    """m172 (YT18, sobre los datos: la medida estimada de cada pieza, sin navegador): ≤ 1 documento grande por mesa, y la
    mesa cabe a escala ≥ 0.8 sin que una pieza tape más del 15 % de una de las tres anteriores. → (fallas, avisos)."""
    import youtube as YT
    f, av = [], []
    F = fichas(ctx["trabajo"])
    elenco = ctx.get("elenco") or YT.elenco_serie(ctx["Y"])
    es = ctx["es"]
    for M in mesas:
        gs = [g for g in M["golpes"] if not g.get("_acto")]
        if M["clase"] in PROPIAS or not gs:
            continue
        nom = "%s E%s" % (M["id"], "–".join(str(es[i]["n"]) for i in (M["idx"][0], M["idx"][-1])) if len(M["idx"]) > 1 else es[M["idx"][0]]["n"])
        tablero = M["clase"] in ("tablero", "maqueta")
        try:
            med = [medida(ctx, g, F, 660 if tablero else 1150, elenco) for g in gs]
        except DATOS_ILEGIBLES as ex:
            av.append("YT18 %s: no se pudo medir la mesa (%s: %s): la colocación no se revisó" % (nom, type(ex).__name__, ex))
            continue
        docs = [k for k, (g, (_, _, ex)) in enumerate(zip(gs, med)) if es_doc_grande(g, ex)]
        if len(docs) > DOC_GRANDE_MESA:
            f.append("YT18 %s: %d documentos grandes en una mesa (máximo %d; la letra no se lee): lleva el segundo a otra mesa, "
                     "o muéstralo como recorte" % (nom, len(docs), DOC_GRANDE_MESA))
        f_, _, (fr, k, j) = escala_mesa(gs, med, tablero)
        if fr > TAPA_MAX:
            f.append("YT18 %s: las piezas no caben a escala ≥ %.1f (la %d.ª, %s, tapa el %.0f %% de la %d.ª, %s): parte la mesa en dos"
                     % (nom, ESCALA_MIN, k + 1, gs[k]["tipo"], 100 * fr, j + 1, gs[j]["tipo"]))
    return f, av


# ---------- YT16: una cifra que la voz no dice sale de un hecho confirmado (m447) ----------
HECHO_RESPALDA = ("confirmado",)   # el veredicto de un hecho que equivale a una cifra verificada|ajustada (regla de oro 1)


def numeros_en_pantalla(g):
    """Los números que una pieza pone en pantalla, con los mismos campos que coteja YT16 en mesa.revisar."""
    t = g.get("tipo")
    if t in ("recorte", "documento", "cita"):   # texto literal de una nota o un documento ya leído: su respaldo es la fuente
        return set()
    return numeros(" ".join(str(g.get(c) or "") for c in ("valor", "grande", "chico", "arriba", "rotulo", "texto", "definicion", "rol"))
                   + " " + " ".join("%s %s" % (b.get("etiqueta") or "", b.get("texto") or b.get("valor") or "") for b in g.get("barras") or [] if isinstance(b, dict))
                   + " " + " ".join("%s %s" % (c.get("anio") or "", c.get("cargo") or "") for c in g.get("cargos") or [] if isinstance(c, dict))
                   + " " + " ".join(str((g.get(k) or {}).get(c) or "") for k, c in (("equivale", "texto"), ("tacha", "es"), ("tacha", "fuente")) if isinstance(g.get(k), dict))
                   + " " + str(g.get("sigla_sub") or "") + " " + str((g.get("puntos") or {}).get("rotulo") or "" if isinstance(g.get("puntos"), dict) else ""))


def revisar_cifras_hechos(ctx, mesas):
    """m447 (YT16): un número en pantalla que la voz no dice y que no está en los datos (cifras verificada|ajustada) solo
    puede salir de un hecho `confirmado` de la mesa; si sale de uno `una_fuente` o `en_disputa` (p. ej. «11 sicarios» de una
    sola nota de TIME), falla. Lo que no sale de ningún hecho ya lo reporta mesa.revisar. → (fallas, avisos)."""
    import youtube as YT
    f, av = [], []
    es = ctx["es"]
    try:
        H = ctx["hechos"] if "hechos" in ctx else YT.hechos_serie(ctx["Y"])
        hechos_de = ctx["hechos_de"] if "hechos_de" in ctx else {
            e.get("id"): e.get("hechos") or [] for e in leer(os.path.join(ctx["trabajo"], "indice.json")).get("escenas") or []}
    except DATOS_ILEGIBLES:
        return f, av   # mesa.revisar ya avisa que no pudo leer los hechos
    if not H:
        return f, av
    try:
        vals = ctx["respaldo"] if "respaldo" in ctx else numeros_respaldo(YT.valores_de(ctx["Y"], []))
    except DATOS_ILEGIBLES:
        vals = []
    respaldo = {re.sub(r"\.0+$", "", ("%f" % v).rstrip("0").rstrip(".")) for v in vals if isinstance(v, (int, float)) and not isinstance(v, bool)}
    todo_dicho = {x for S in es for w in S.get("palabras") or [] for x in numeros(w["text"])} | {EN_PALABRAS[t] for S in es for t, _ in toks_de(S) if t in EN_PALABRAS}

    def nums_hecho(h):
        return numeros(" ".join(str(x) for x in (h.get("texto"), h.get("fecha"))) + " " + " ".join(fu.get("cita") or "" for fu in h.get("fuentes") or []))
    for M in mesas:
        if M["clase"] in PROPIAS:
            continue
        nom = "%s E%s" % (M["id"], "–".join(str(es[i]["n"]) for i in (M["idx"][0], M["idx"][-1])) if len(M["idx"]) > 1 else es[M["idx"][0]]["n"])
        hs = [(h, H[h]) for i in M["idx"] for h in hechos_de.get(es[i]["clave"]) or [] if h in H]
        conf = set().union(*[nums_hecho(h) for _, h in hs if h.get("estado") in HECHO_RESPALDA] or [set()])
        dichos = {x for i in M["idx"] for w in es[i]["palabras"] for x in numeros(w["text"])}
        for j, g in enumerate(M["golpes"]):
            for x in sorted(numeros_en_pantalla(g)):
                if x in dichos or x in todo_dicho or x in respaldo or x in conf or (g.get("tipo") == "fecha" and len(x) <= 2):
                    continue
                de = ["%s (%s)" % (hid, h.get("estado") or "sin veredicto") for hid, h in hs if x in nums_hecho(h)]
                if de:
                    f.append("YT16 %s golpe %d (%s, %.1f s): «%s» no lo dice la voz ni está en los datos, y solo sale de %s: un número en pantalla "
                             "viene de un hecho confirmado o de una cifra verificada|ajustada (regla de oro 1); dilo en la voz o quítalo"
                             % (nom, j + 1, g.get("tipo"), g.get("_t") or 0.0, x, ", ".join(de)))
    return f, av


# ---------- YT25: un solo acento al frente (m237: MV13 del vertical llevado al 16:9) ----------
def revisar_acento(ctx, mesas):
    """YT25 (m237): MV13 del vertical en el 16:9, con sus mismos dos niveles (mesa.acentos_a_la_vez y mesa.acento_compite):
    dos piezas que el plano manda dibujar en el color de acento (mesa.en_acento) no coinciden al frente. Falla si una es un
    dato (cifra) y la otra otro dato o un bloque (una nota, el chip de una lista, la etiqueta de una red); lo demás se avisa.
    En el 16:9 una pieza deja el frente cuando la atenúa el velo (VISIBLES piezas nuevas encima, Mesa.cerrar) o se barre la
    mesa. `"crema": true` (solo en cifra y nota: mesa.CREMA_TIPOS) la dibuja sin acento. → (fallas, avisos)."""
    f, av = [], []
    es = ctx["es"]
    for M in mesas:
        gs = [g for g in M["golpes"] if not g.get("_acto")]
        if M["clase"] in PROPIAS or not gs:
            continue
        nom = "%s E%s" % (M["id"], "–".join(str(es[i]["n"]) for i in (M["idx"][0], M["idx"][-1])) if len(M["idx"]) > 1 else es[M["idx"][0]]["n"])
        for k, g in enumerate(gs):
            if g.get("crema") and g.get("tipo") not in MS.CREMA_TIPOS:
                f.append("YT25 %s golpe %d (%s): `crema` solo vale en %s (la pieza se dibuja sin acento); en esta no cambia nada: quítalo"
                         % (nom, k + 1, g.get("tipo"), ", ".join(MS.CREMA_TIPOS)))
        piezas = [{"g": g, "t": g["_t"], "k": k, "hasta": (gs[k + VISIBLES]["_t"] - LEAD + 0.1) if k + VISIBLES < len(gs) else None} for k, g in enumerate(gs)]
        for b, antes in MS.acentos_a_la_vez(piezas, M["fin"]):
            cuales = " y ".join("%s (golpe %d)" % (MS.en_acento(a_["g"]), a_["k"] + 1) for a_ in antes)
            graves = [a_ for a_ in antes if MS.acento_compite(a_["g"], b["g"])]
            cab = "YT25 %s golpe %d (%s): %s entra a los %.1f s y " % (nom, b["k"] + 1, b["g"]["tipo"], MS.en_acento(b["g"]), b["t"])
            if graves:
                f.append(cab + "%s sigue%s al frente en acento: un solo acento a la vez, y con una cifra en pantalla el acento es solo suyo. Pon "
                         "`\"crema\": true` en la que no es el dato que la voz está diciendo (cifra o nota), quita el `acento` de la lista, o llévala a "
                         "otra mesa" % (" y ".join("%s (golpe %d)" % (MS.en_acento(a_["g"]), a_["k"] + 1) for a_ in graves), "n" if len(graves) > 1 else ""))
            else:
                av.append(cab + "%s sigue%s al frente en acento: dos acentos a la vez. Si compiten, deja uno: `\"crema\": true` (cifra o nota), o "
                          "quita el subrayado o el lazo que sobra" % (cuales, "n" if len(antes) > 1 else ""))
    return f, av


# ---------- mapas ----------


# ---------- documentos ----------


# ---------- una mesa → HTML + línea de tiempo ----------


def mesa_html(ctx, M, F, elenco, usados, primera=False, ultima=False):
    """Una mesa del video → (HTML de su composición, efectos [(t, id)])."""
    es, offs, C = ctx["es"], ctx["offs"], ctx["C"]
    m = Mesa(M["id"], M["ini"], M["fin"], barrer=not ultima, css=ctx["css"])
    i0 = M["idx"][0]
    S = es[i0]
    if M["clase"] == "capitulo":
        H = S.get("H") or {}
        tit = " ".join(w["text"] for w in H.get("titulo") or [])
        anios = " – ".join(str(x) for x in (H.get("desde"), H.get("hasta")) if x) if H.get("desde") != H.get("hasta") else str(H.get("desde") or "")
        m.html.append('<div id="%s-rot" class="rot clip" data-start="0" data-duration="%.3f" data-track-index="1"><div id="%s-in"><div class="k mono">Capítulo %s de %s</div>'
                      '<div class="t cond" style="font-size:%dpx">%s</div><div class="a cond">%s</div></div></div>'
                      % (m.id, M["fin"] - M["ini"], m.id, H.get("numero"), H.get("total"), 190 if len(tit) <= 22 else 150 if len(tit) <= 32 else 120, esc(tit), esc(anios)))
        m.tl.append('tl.fromTo("#%s-in",{y:60,opacity:0},{y:0,opacity:1,duration:.5,ease:"power3.out"},0.1);' % m.id)
        m.tl.append('tl.fromTo("#%s-in",{x:0},{x:-2400,duration:.42,ease:"power2.in",immediateRender:false},%.3f);' % (m.id, max(0.7, M["fin"] - M["ini"] - 0.46)))
        m.sfx += [(M["ini"] + 0.25, "impacto"), (M["fin"] - 0.34, "whoosh")]
        m.barrer = False
        return m.cerrar(), m.sfx
    if M["clase"] == "cierre":
        ci, T = ctx["E"].get("cierre") or {}, S.get("T") or {}
        rs = (ci.get("resumen") or [])[:3]
        ts = (T.get("r") or [0.1, 1.6, 3.5]) + [T.get("preg", 5.5), T.get("sigue", 9.7)]
        yt = next((r["handle"] for r in ctx["E"].get("redes") or [] if r.get("red") == "youtube"), "")
        cuerpo = '<div class="k mono">%s</div>' % esc(ci.get("rotulo") or "Lo que dejó")
        for j, r in enumerate(rs):
            cuerpo += '<div id="%s-r%d" class="li cond">%s</div>' % (m.id, j, esc(r))
        cuerpo += '<div id="%s-fin" class="fin">%s</div>' % (m.id, esc(ci.get("final") or ""))
        cuerpo += '<div id="%s-sus"><div class="sus"><div class="cond">Suscríbete</div></div><div class="han mono">%s</div><div class="han mono" style="margin-top:18px;text-transform:none;letter-spacing:.02em">%s</div></div>' % (m.id, esc(yt), esc(AN_MENSAJE))
        m.html.append('<div id="%s-cie" class="cie clip" data-start="0" data-duration="%.3f" data-track-index="1">%s</div>' % (m.id, M["fin"] - M["ini"], cuerpo))
        for j in range(len(rs)):
            m.tl.append('tl.fromTo("#%s-r%d",{x:-60,opacity:0},{x:0,opacity:1,duration:.45,ease:"power3.out"},%.3f);' % (m.id, j, max(0.0, ts[j] - 0.1)))
            m.sfx.append((M["ini"] + ts[j], "papel"))
        m.tl.append('tl.fromTo("#%s-fin",{y:30,opacity:0},{y:0,opacity:1,duration:.5,ease:"power3.out"},%.3f);' % (m.id, ts[-2]))
        m.tl.append('tl.fromTo("#%s-sus",{y:30,opacity:0},{y:0,opacity:1,duration:.5,ease:"power3.out"},%.3f);' % (m.id, ts[-1]))
        m.barrer = False
        return m.cerrar(), m.sfx
    # la mesa con oficio (como el vertical): una superficie por acto (noche, corcho, expediente: del tema) y, al cambiar de acto
    # dentro del capítulo (el rótulo de acto de la escena), una carpeta con su título en la pestaña barre la mesa; nunca el número
    acto = S.get("acto")
    sup = M.get("superficie") or SUPERFICIE_ACTO.get(acto if isinstance(acto, int) else 0, "noche")
    if sup in ("corcho", "expediente"):
        m.html.append('<div class="superficie sup-%s" data-layout-ignore></div>' % sup)
    R0 = S.get("R") if isinstance(S.get("R"), dict) else None
    tit0 = " ".join(w["text"] for w in (R0 or {}).get("titulo") or [] if isinstance(w, dict))
    if tit0 and not primera and M["clase"] in ("mesa", "maqueta"):
        cid = "%s-carpeta" % m.id
        rol = " · ".join(str(x) for x in dict.fromkeys(x for x in (R0.get("lugar"), R0.get("desde"), R0.get("hasta")) if x))
        m.html.append('<div id="%s" class="carpeta" style="left:70px;top:96px;width:1780px;height:950px" data-layout-ignore><div class="pest cond">%s</div>%s</div>'
                      % (cid, esc(tit0), '<div class="etq"><div class="mono">%s</div></div>' % esc(rol) if rol else ""))
        m.tl.append('tl.fromTo("#%s",{x:0,y:1080},{x:0,y:0,duration:.34,ease:"power3.out"},0);' % cid)
        m.tl.append('tl.to("#%s",{x:-2100,duration:.32,ease:"power2.in"},.66);' % cid)
        m.sfx.append((round(M["ini"] + 0.05, 3), "carpeta"))
    maqueta = M["clase"] == "maqueta"   # la maqueta 3D entra como un tablero: su clip a la izquierda, los golpes de la mesa a la derecha
    tablero = M["clase"] == "tablero" or maqueta
    if tablero:
        d = M["fin"] - M["ini"]
        clip = "maquetas/%s.mp4" % M["id"] if maqueta else "clips/e%d.mp4" % S["n"]
        usados.add(clip)
        m.html.append('<div id="%s-marco" class="pz %s" style="left:110px;top:54px;width:1008px;height:972px;z-index:5" data-layout-allow-overlap>'
                      '<video id="%s-anim" class="clip" data-start="0" data-duration="%.3f" data-track-index="0" muted playsinline src="assets/%s" '
                      'style="position:absolute;left:0;top:0;width:1008px;height:972px;object-fit:cover"></video>%s</div>'
                      % (m.id, "maqueta" if maqueta else "pizarra", m.id, d, clip,
                         '<div class="mq-pie" data-layout-ignore>%s</div>' % esc(credito_maqueta(M["maqueta"])) if maqueta else ""))
        if maqueta:
            m.sfx += efectos_maqueta(ctx, M)
        # el rótulo de acto de la escena (año, título, lugar) abre la mesa como ficha; el tablero entra cuando el rótulo acabaría
        R = S.get("R") if isinstance(S.get("R"), dict) else None
        t_marco = max(0.0, float(R.get("fin") or 2.3) - 0.4) if R else 0.0
        m.tl.append('tl.fromTo("#%s-marco",{x:-80,opacity:0},{x:0,opacity:1,duration:.4,ease:"power3.out"},%.3f);' % (m.id, t_marco))
        m.extra.append("#%s-marco" % m.id)
        m.sfx.append((M["ini"] + t_marco + 0.2, "whoosh"))
        if R:
            tit = " ".join(w["text"] for w in R.get("titulo") or [] if isinstance(w, dict))
            cuando = " – ".join(str(x) for x in dict.fromkeys(x for x in (R.get("desde"), R.get("hasta")) if x))
            if tit:
                M["golpes"] = [{"tipo": "institucion", "nombre": tit, "kicker": R.get("lugar") or "", "rol": cuando, "_t": round(M["ini"] + 0.35, 3),
                                "_fin": round(M["ini"] + 1.2, 3), "_i": i0}] + [g for g in M["golpes"] if not g.get("_acto")]
                M["golpes"][0]["_acto"] = True
    gs = M["golpes"]
    med = [medida(ctx, g, F, 660 if tablero else 1150, elenco) for g in gs]
    m.f, pos, _ = escala_mesa(gs, med, tablero)
    previa = None
    for k, (g, (w, h, ex), (x, y)) in enumerate(zip(gs, med, pos)):
        if primera and k == 0 and g["_t"] - LEAD <= M["ini"] + 0.05:
            g["_ya"] = True
        if not g.get("_ya") and not g.get("_acto"):   # la mesa con oficio: dos entradas iguales seguidas nunca (mesa.entrada_de)
            m.entrada = entrada_de(g, previa)
            previa = (g["tipo"], m.entrada)
        if primera and k == 0 and ctx.get("_portada") and g is ctx["_portada"][1] and "hi" in ex:   # ahí aterriza la Portada A
            ctx["_rect0"] = {"x": x + 14 * m.f, "y": y + 14 * m.f, "w": (w - 28) * m.f, "h": ex["hi"] * m.f, "borde": 14 * m.f,
                             "giro": g.get("giro", GIROS[k % len(GIROS)])}
        dibujar(ctx, m, g, x, y, w, h, ex, k, F, usados)
        m.entrada = None
    return m.cerrar(), m.sfx


# ---------- Portada A en el 16:9 (usuario, 2026-11-20) ----------
# Como en el vertical (video_hf.py, Portada A del 2026-11-18): el cuadro 0 del video es la foto de la primera escena a sangre,
# en duotono, con el título del video (en lugar del número de la parte) y, si el plano lo pide, un sello; al corte se encoge hasta
# ser la primera pieza de la primera mesa (la única escala animada). Solo en el capítulo 1. `"portada": false` en plano.json la
# quita; un TRABAJO anterior a PORTADA_DESDE la lleva solo si el plano la pide (`"portada": {…}`).
PORTADA_DESDE = "2026-11-20"
PORTADA_TRANS_S = 0.62   # lo que tarda la portada en volverse la primera pieza (termina en el corte)
PORTADA_MIN_S = 1.0      # la foto a sangre se ve al menos esto antes del corte (si no, aviso en la hoja y en el gate)


def foto_portada(ctx, F, plano):
    """El id de la foto de la primera escena (adelanto o gancho) que abre a sangre el cuadro 0, o None."""
    import youtube as YT
    po = (plano or {}).get("portada")
    if po is False:
        return None
    fe = str(ctx["Y"].get("fecha") or "")
    if po is None and not (fe >= PORTADA_DESDE if fe else bool(ctx["Y"].get("fixture"))):
        return None
    es = ctx["es"]
    fo = (es[0].get("N") or {}).get("foto") if es else None
    fid = YT.foto_id(fo) if fo else None
    return fid if fid and fid in F and (F[fid].get("archivo") or "") else None


def portada_de(ctx, mesas, F, plano):
    """(foto, golpe, corte) de la Portada A si la primera mesa abre con esa foto en el cuadro 0, o None."""
    fs = foto_portada(ctx, F, plano)
    M = mesas[0] if mesas else None
    if not fs or M is None or M["clase"] != "mesa" or not M["golpes"]:
        return None
    g0 = M["golpes"][0]
    if g0.get("tipo") != "foto" or g0.get("foto") != fs or (g0.get("_t") or 0) - LEAD > M["ini"] + 0.05:
        return None
    corte = round(min([g["_t"] - LEAD for g in M["golpes"] if g["_t"] - LEAD > M["ini"] + 0.05] + [M["fin"]]), 3)
    return fs, g0, corte


def titulo_video(ctx):
    try:
        t = (leer(os.path.join(ctx["trabajo"], "montaje.json")).get("titulo") or "").strip()
    except (OSError, ValueError, AttributeError):
        t = ""
    return t or (ctx["Y"].get("tema") or "")


CSS_PORTADA = """
      .sangre { position: absolute; inset: 0; z-index: 700; overflow: hidden; }
      .sangre-fondo { position: absolute; inset: 0; background: %(fondo)s; }
      .sangre-foto { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; overflow: hidden; }
      .sangre-foto img { display: block; width: 100%%; height: 100%%; object-fit: cover; }
      .sangre-port { position: absolute; inset: 0; }
      .sangre-tinte { position: absolute; inset: 0; background: %(acento)s; mix-blend-mode: multiply; opacity: .5; }
      .sangre-velo { position: absolute; inset: 0; background: linear-gradient(to right, %(fondo)s 0%%, transparent 55%%), linear-gradient(to bottom, transparent 55%%, %(fondo)s 100%%); opacity: .9; }
      .sangre-cred { position: absolute; left: 96px; bottom: 34px; font: 500 18px/1 'JetBrains Mono', monospace; letter-spacing: .1em; text-transform: uppercase; color: %(papel)s; opacity: .85; white-space: nowrap; }
      .sg-tit { position: absolute; left: 96px; bottom: 120px; max-width: 1180px; color: %(papel)s; font-family: 'Archivo', sans-serif; font-stretch: 62%%; font-weight: 800; text-transform: uppercase; line-height: .92; letter-spacing: .005em; }
      .sg-tit b { color: %(acento)s; font-weight: inherit; }
      .sg-sello { position: absolute; right: 150px; top: 120px; font-family: 'Archivo', sans-serif; font-stretch: 62%%; font-weight: 800; text-transform: uppercase; border: 8px solid %(papel)s; color: %(papel)s; padding: 18px 28px 12px; transform: rotate(-9deg); letter-spacing: .08em; white-space: nowrap; font-size: 54px; }
      .sg-sello .mono { font-family: 'JetBrains Mono', monospace; font-size: .4em; letter-spacing: .2em; margin-top: 8px; }
"""


def sangre_html_16x9(ctx, F, fid, golpe, corte, portada):
    """La Portada A del 16:9 como clip del index del capítulo 1 → HTML (la foto en su propia capa, `sangre-foto`, para que la
    transición la encoja hasta la mesa)."""
    r = F[fid]
    fx, fy = ((golpe or {}).get("pos") or [0.5, 0.4])[:2]
    P = portada if isinstance(portada, dict) else {}
    tit = titulo_video(ctx)
    px = 132 if len(tit) <= 28 else 108 if len(tit) <= 44 else 88
    extra = '<div class="sg-tit cond" style="font-size:%dpx">%s</div>' % (px, esc(tit)) if tit and P.get("titulo", True) is not False else ""
    if P.get("sello"):
        extra += '<div class="sg-sello cond">%s%s</div>' % (esc(P["sello"]), '<div class="mono">%s</div>' % esc(P["sello_sub"]) if P.get("sello_sub") else "")
    return ('      <div id="sangre" class="clip sangre" data-start="0" data-duration="%.3f" data-track-index="3" data-layout-ignore>'
            '<i id="sangre-fondo" class="sangre-fondo"></i><div id="sangre-foto" class="sangre-foto"><img id="sangre-img" src="assets/%s" '
            'style="object-position:%.0f%% %.0f%%;filter:grayscale(1) contrast(1.2) brightness(0.84)" alt=""></div>'
            '<div id="sangre-port" class="sangre-port"><i class="sangre-tinte"></i><i class="sangre-velo"></i>%s<span class="sangre-cred mono">%s</span></div></div>\n'
            % (max(0.1, corte), r["archivo"], 100 * fx, 100 * fy, extra, esc(r.get("credito") or "")))


def cmd_proyecto(a):
    import youtube as YT
    trabajo = os.path.abspath(a.trabajo)
    ctx = contexto(trabajo)
    fp = os.path.join(trabajo, "plano.json")
    if not os.path.exists(fp):
        return falla("falta plano.json: youtube.py plano %s (o --borrador en la maqueta)" % rel(trabajo))
    plano = leer(fp)
    mesas, f0 = resolver(ctx, plano)
    ctx["_portada"] = portada_de(ctx, mesas, fichas(trabajo), plano)   # Portada A (2026-11-20): (foto, golpe, corte) o None
    ctx["_rect0"] = None
    ctx["C"] = colores_mesa(ctx["E"])   # los del tema + los derivados y los de la mesa con oficio (mesa.colores_mesa, como el vertical)
    css = CSS
    for k, v in sorted(ctx["C"].items(), key=lambda kv: -len(kv[0])):   # «$papel2» antes que «$papel»
        css = css.replace("$" + k, v)
    ctx["css"] = css
    F = fichas(trabajo)
    elenco = YT.elenco_serie(ctx["Y"])
    efectos = []
    mezcla = os.path.join(trabajo, "segs_16x9", "mezcla_final.wav")
    for c in ctx["caps"]:
        if a.capitulo and c["numero"] != a.capitulo:
            continue
        P = os.path.join(trabajo, "hf", "cap-%d" % c["numero"])
        shutil.rmtree(os.path.join(P, "compositions"), ignore_errors=True)
        shutil.rmtree(os.path.join(P, "assets"), ignore_errors=True)
        os.makedirs(os.path.join(P, "compositions"))
        usados, hosts = set(), []
        ms = [M for M in mesas if M["cap"] == c["numero"]]
        for k, M in enumerate(ms):
            html, sfx = mesa_html(ctx, M, F, elenco, usados, primera=(M is mesas[0]), ultima=(M is mesas[-1]))
            efectos += sfx
            open(os.path.join(P, "compositions", M["id"] + ".html"), "w", encoding="utf-8").write(html)
            hosts.append('      <div id="%s" data-composition-id="%s" data-composition-src="compositions/%s.html" data-start="%.4f" data-duration="%.4f" '
                         'data-track-index="%d" data-track-kind="graphics" data-width="1920" data-height="1080"></div>'
                         % (M["id"], M["id"], M["id"], M["ini"] - c["ini"], M["fin"] - M["ini"], 1 + k % 2))
        # Portada A (solo el capítulo 1, sobre su primera mesa): la foto a sangre hasta el corte; luego se encoge hasta su sitio
        portada_html, portada_tl = "", ""
        if ctx.get("_portada") and ms and ms[0] is mesas[0]:
            fs, g0, corte = ctx["_portada"]
            usados.add(F[fs]["archivo"])
            portada_html = sangre_html_16x9(ctx, F, fs, g0, corte, plano.get("portada"))
            R0 = ctx.get("_rect0")
            if R0:
                tA = round(max(corte - PORTADA_TRANS_S, min(0.9, corte - 0.3)), 3)
                d_ = round(corte - tA, 3)
                portada_tl = ('      tl.to("#sangre-port",{opacity:0,duration:%.2f,ease:"power1.out"},%.3f);\n' % (min(0.3, d_ * 0.5), tA) +
                              '      tl.fromTo("#sangre-foto",{x:0,y:0,width:1920,height:1080,rotation:0,boxShadow:"0 0 0 0px %s"},{x:%.1f,y:%.1f,width:%.1f,height:%.1f,'
                              'rotation:%s,boxShadow:"0 0 0 %.0fpx %s",duration:%.2f,ease:"power3.inOut"},%.3f);\n'
                              % (ctx["C"]["papel"], R0["x"], R0["y"], R0["w"], R0["h"], R0["giro"], R0["borde"], ctx["C"]["papel"], d_, tA) +
                              '      tl.to("#sangre-fondo",{opacity:0,duration:%.2f,ease:"power1.in"},%.3f);\n' % (d_ * 0.85, tA) +
                              '      tl.fromTo("#sangre-img",{filter:"grayscale(1) contrast(1.2) brightness(0.84)"},{filter:"grayscale(0) contrast(1) brightness(1)",duration:%.2f},%.3f);\n'
                              % (d_, tA))
                efectos.append((tA, "obturador"))
        for u in sorted(usados):
            src = os.path.join(trabajo, "clips_tablero", os.path.basename(u)) if u.startswith("clips/") else \
                os.path.join(trabajo, regla(ctx, "MAQUETA_CARPETA"), os.path.basename(u)) if u.startswith("maquetas/") else os.path.join(trabajo, u)
            if os.path.exists(src):
                enlazar(src, os.path.join(P, "assets", u))
            else:
                print("AVISO falta %s (youtube.py grabar)" % rel(src))
        for M in ms:
            if M["clase"] == "maqueta" and not clip_maqueta(ctx, M)[1]:
                print("AVISO la maqueta de %s cambió desde su render (o no se ha renderizado): youtube.py grabar %s" % (M["id"], rel(trabajo)))
        for fnt in ("archivo-wdth.woff2", "jetbrains-mono-var.woff2", "instrument-serif-400i.woff2"):
            enlazar(os.path.join(RAIZ, "design", "fonts", fnt), os.path.join(P, "assets", "fonts", fnt))
        enlazar(os.path.join(RAIZ, "design", "grano-mesa.png"), os.path.join(P, "assets", "grano.png"))
        gsap = gsap_local(P)   # GSAP del repositorio (scripts/versiones.py), como el vertical: el render no llama a la red
        dur = c["fin"] - c["ini"]
        # lo que va encima de la mesa sin ser pieza: el «Suscríbete» de la mitad del video (V25) y la pregunta en su pago (P6)
        sobre, sobre_tl = "", ""
        for i in c["idx"]:
            S = ctx["es"][i]
            if isinstance(S.get("seguir"), dict) and S["tipo"] not in PROPIAS:
                t = round(max(0.5, min(ctx["offs"][i] + S["seguir"].get("desde", 1.0) - c["ini"], c["fin"] - c["ini"] - 3.8)), 3)   # entero dentro del capítulo
                sobre += ('      <div id="seguir" class="clip" data-start="%.3f" data-duration="3.600" data-track-index="8" data-layout-allow-overlap data-layout-allow-occlusion>'
                          '<div id="seguir-in"><span id="seguir-t">Suscríbete</span><svg id="seguir-c" viewBox="0 0 24 24" width="40" height="40"><path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7 2.5 7h-17S6 15 6 9Z'
                          'M10 20a2 2 0 0 0 4 0" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></div></div>\n' % t)
                sobre_tl += ('      tl.fromTo("#seguir-in",{y:-50,opacity:0},{y:0,opacity:1,duration:.35,ease:"power3.out"},%.3f);\n'
                             '      tl.fromTo("#seguir-in",{scale:1},{scale:.92,duration:.09,yoyo:true,repeat:1,ease:"power1.inOut",immediateRender:false},%.3f);\n'
                             '      tl.fromTo("#seguir-c",{rotation:0,transformOrigin:"50%% 10%%"},{rotation:16,duration:.09,yoyo:true,repeat:5,ease:"sine.inOut"},%.3f);\n'
                             '      tl.fromTo("#seguir-in",{y:0,opacity:1},{y:-50,opacity:0,duration:.3,ease:"power2.in",immediateRender:false},%.3f);\n' % (t, t + 1.2, t + 1.5, t + 3.2))
                efectos.append((round(ctx["offs"][i] + S["seguir"].get("desde", 1.0) + 1.2, 3), "tic"))
            q = S.get("pregunta")
            if isinstance(q, dict) and (q.get("texto") or "").strip() and S["tipo"] not in PROPIAS:
                t = round(ctx["offs"][i] + q.get("desde", 0.9) - c["ini"], 3)
                d = max(2.5, float(q.get("dur") or 4.0))
                sobre += ('      <div id="pregunta" class="clip" data-start="%.3f" data-duration="%.3f" data-track-index="8" data-layout-allow-overlap data-layout-allow-occlusion>'
                          '<div id="pregunta-in"><i>La pregunta</i><b>%s</b><svg viewBox="0 0 24 24" width="46" height="46"><path id="pregunta-ok" d="M4 12.5l5 5L20 6.5" fill="none" stroke="%s" '
                          'stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" pathLength="100" stroke-dasharray="100 120" stroke-dashoffset="110"/></svg></div></div>\n'
                          % (t, d, esc(q["texto"].strip()), ctx["C"]["acento"]))
                sobre_tl += ('      tl.fromTo("#pregunta-in",{y:-50,opacity:0},{y:0,opacity:1,duration:.4,ease:"power3.out"},%.3f);\n'
                             '      tl.fromTo("#pregunta-ok",{strokeDashoffset:110},{strokeDashoffset:0,duration:.45,ease:"power1.inOut"},%.3f);\n'
                             '      tl.fromTo("#pregunta-in",{y:0,opacity:1},{y:-50,opacity:0,duration:.3,ease:"power2.in",immediateRender:false},%.3f);\n' % (t, t + 0.9, t + d - 0.35))
        audio = ""
        if os.path.exists(mezcla):   # la guía de la vista previa: el tramo del capítulo de la mezcla ya hecha (youtube.py audio)
            VD.ff("-ss", "%.4f" % c["ini"], "-t", "%.4f" % dur, "-i", mezcla, "-ar", "48000", os.path.join(P, "assets", "audio.wav"))
            audio = '      <audio id="guia" class="clip" data-start="0" data-duration="%.4f" data-track-index="9" data-volume="1" src="assets/audio.wav"></audio>\n' % dur
        C = ctx["C"]
        open(os.path.join(P, "index.html"), "w", encoding="utf-8").write("""<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    %s%s
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { margin: 0; width: 1920px; height: 1080px; overflow: hidden; background: %s; }
      #root { position: relative; width: 1920px; height: 1080px; }
      #mesa { position: absolute; inset: 0; background: radial-gradient(1500px 900px at 46%% 40%%, #2a1b13 0%%, %s 55%%, #120b08 100%%); }
      #grano { position: absolute; inset: 0; background: url('assets/grano.png'); background-size: 480px 270px; opacity: .16; mix-blend-mode: overlay; }
      @font-face { font-family: 'Archivo'; font-weight: 100 900; font-stretch: 62%% 125%%; src: url('assets/fonts/archivo-wdth.woff2') format('woff2'); }
      @font-face { font-family: 'JetBrains Mono'; font-weight: 100 800; src: url('assets/fonts/jetbrains-mono-var.woff2') format('woff2'); }
      #seguir, #pregunta { position: absolute; z-index: 900; }
      #seguir { right: 96px; top: 64px; }
      #seguir-in { display: flex; align-items: center; gap: 14px; background: %s; color: %s; padding: 14px 26px 12px 30px; font: 800 46px/1 'Archivo', sans-serif; font-stretch: 62%%;
        text-transform: uppercase; box-shadow: 0 18px 40px rgba(0,0,0,.55); }
      #pregunta { left: 96px; top: 56px; max-width: 1180px; }
      #pregunta-in { display: grid; grid-template-columns: 1fr auto; column-gap: 22px; align-items: center; background: %s; border-left: 10px solid %s; padding: 16px 26px 16px 24px;
        box-shadow: 0 18px 40px rgba(0,0,0,.55); color: %s; }
      #pregunta-in i { grid-column: 1 / 3; font: 600 22px/1 'JetBrains Mono', monospace; letter-spacing: .1em; text-transform: uppercase; color: %s; font-style: normal; margin-bottom: 8px; }
      #pregunta-in b { font: 700 40px/1.12 'Archivo', sans-serif; }
%s    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="%.4f" data-width="1920" data-height="1080">
      <div id="mesa" data-layout-ignore></div>
      <div id="grano" data-layout-ignore></div>
%s
%s%s%s    </div>
    <script>
      window.__timelines = window.__timelines || {};
      const tl = gsap.timeline({ paused: true });
%s%s      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
""" % (gsap, tres_js(P, ms), C["mesa2"], C["mesa"], C["acento"], C["tinta"], C["mesa2"], C["acento"], C["papel"], C["acento"],
       (CSS_PORTADA % {"fondo": C["fondo"], "acento": C["acento"], "papel": C["papel"]}) if portada_html else "",
       dur, "\n".join(hosts), portada_html, sobre, audio, portada_tl, sobre_tl))
        escribir(os.path.join(P, "hyperframes.json"), {"$schema": "https://hyperframes.heygen.com/schema/hyperframes.json",
                                                        "registry": "https://raw.githubusercontent.com/heygen-com/hyperframes/main/registry",
                                                        "paths": {"blocks": "compositions", "components": "compositions/components", "assets": "assets"},
                                                        "media": {"autoProxy": True}, "authoringSkill": "hyperframes"})
        escribir(os.path.join(P, "meta.json"), {"id": "%s-cap-%d" % (ctx["Y"].get("slug") or "youtube", c["numero"]), "name": "Capítulo %d" % c["numero"]})
        escribir(os.path.join(P, "mesas.json"), [{"id": M["id"], "ini": round(M["ini"] - c["ini"], 3), "fin": round(M["fin"] - c["ini"], 3), "clase": M["clase"],
                                                  "piezas": len(M["golpes"])} for M in ms])
        print("proyecto: capítulo %d · %d mesas · %d piezas · %s → %s" % (c["numero"], len(ms), sum(len(M["golpes"]) for M in ms), VD_mmss(dur), rel(P)))
    if not a.capitulo:
        escribir(os.path.join(trabajo, "hf", "efectos.json"), sorted([t, i] for t, i in efectos if 0 <= t < ctx["total"] - 0.2))
    for x in f0:
        print("AVISO", x)
    return 0


def borrar_hojas(trabajo, n):
    """m450: borra revision/hf_cap-<n>.jpg y hf_cap-<n>_<k>.jpg (no las de otro capítulo: hf_cap-1 no toca hf_cap-12)."""
    d = os.path.join(trabajo, "revision")
    for f in os.listdir(d) if os.path.isdir(d) else []:
        if re.fullmatch(r"hf_cap-%d(_\d+)?\.jpg" % n, f):
            os.remove(os.path.join(d, f))


def cmd_revisar(a):
    """hyperframes check por capítulo y una hoja de contacto: cada mesa justo antes de barrerse (cuando tiene todas sus piezas)."""
    trabajo = os.path.abspath(a.trabajo)
    malas = 0
    for P in sorted(glob.glob(os.path.join(trabajo, "hf", "cap-*"))):
        n = int(P.rsplit("-", 1)[1])
        if a.capitulo and n != a.capitulo:
            continue
        r = hf(P, "check", "--json")
        try:
            d = json.loads(r.stdout[r.stdout.index("{"):])
        except ValueError:
            print("FALLA capítulo %d: hyperframes check no respondió: %s" % (n, (r.stderr or r.stdout)[-300:]))
            malas += 1
            continue
        err = [x for k in ("lint", "runtime", "layout", "motion", "contrast", "craft", "audio") for x in (d.get(k) or {}).get("findings") or [] if x.get("severity") == "error"]
        adv = [x for k in ("lint", "runtime", "layout", "motion", "contrast", "craft") for x in (d.get(k) or {}).get("findings") or [] if x.get("severity") == "warning"]
        for x in err:
            print("FALLA capítulo %d: %s %s" % (n, x.get("code"), (x.get("message") or "")[:160]))
        cuenta = {}
        for x in adv:
            cuenta[x.get("code")] = cuenta.get(x.get("code"), 0) + 1
        ms = leer(os.path.join(P, "mesas.json"))
        ts = ",".join("%.2f" % max(m["ini"] + 0.2, m["fin"] - 0.6) for m in ms)
        s = hf(P, "snapshot", "--at", ts)
        hojas = re.findall(r"(\S+contact-sheet[^\s]*\.jpg)", s.stdout)
        os.makedirs(os.path.join(trabajo, "revision"), exist_ok=True)
        borrar_hojas(trabajo, n)   # m450: una hoja vieja (hf_cap-3.jpg cuando ahora son _1/_2) no se queda a parecer nueva
        for j, h in enumerate(hojas):
            shutil.copy(h, os.path.join(trabajo, "revision", "hf_cap-%d%s.jpg" % (n, "" if len(hojas) == 1 else "_%d" % (j + 1))))
        print("capítulo %d: check %s · avisos %s · %d hoja(s) en revision/hf_cap-%d*.jpg" % (n, "ok" if d.get("ok") and not err else "CON ERRORES", cuenta or "ninguno", len(hojas), n))
        malas += bool(err) or not d.get("ok")
    return 1 if malas else 0


def cmd_render(a):
    """Render por capítulo, cada uno con UN proceso (--workers 1: con varios el video tiembla); une los capítulos sin
    recodificar → segs_16x9/video_solo.mp4. HyperFrames renderiza de uno en uno (candado global ~/.cache/hyperframes/locks):
    lanzar varios a la vez solo los pone en fila (medido: 2:15 de video en 3 min 40 s)."""
    trabajo = os.path.abspath(a.trabajo)
    Ps = sorted(glob.glob(os.path.join(trabajo, "hf", "cap-*")), key=lambda p: int(p.rsplit("-", 1)[1]))
    if a.capitulo:
        Ps = [p for p in Ps if int(p.rsplit("-", 1)[1]) == a.capitulo]
    if not Ps:
        return falla("no hay proyectos en hf/: youtube.py proyecto")
    ctx = contexto(trabajo)
    dur_de = {c["numero"]: c["fin"] - c["ini"] for c in ctx["caps"]}
    procs, cola, malas = [], list(Ps), 0
    try:
        while cola or procs:
            while cola and len(procs) < a.paralelo:
                P = cola.pop(0)
                os.makedirs(os.path.join(P, "render"), exist_ok=True)
                log = open(os.path.join(P, "render", "render.log"), "w")
                # el límite de tiempo, proporcional a lo que dura el capítulo; con varios a la vez HyperFrames los pone en fila,
                # así que también cuenta lo que este tiene delante
                dur = dur_de.get(int(P.rsplit("-", 1)[1]), ctx["total"])
                limite = limite_render(dur + sum(x[5] for x in procs))
                pr = lanzar_render(P, ["--quality", a.calidad, "--workers", "1", "-o", "render/capitulo.mp4"], log)
                procs.append((P, pr, log, time.monotonic() + limite, limite, dur))
            for item in list(procs):
                P, pr, log, vence, limite, dur = item
                vencido = pr.poll() is None and time.monotonic() > vence
                if vencido:
                    detener_render(pr)
                if pr.poll() is not None:
                    log.close()
                    procs.remove(item)
                    ok = not vencido and pr.returncode == 0 and os.path.exists(os.path.join(P, "render", "capitulo.mp4"))
                    if vencido:
                        print("render %s: FALLÓ: %s" % (os.path.basename(P), texto_limite("el render del capítulo", limite, dur, os.path.join(P, "render", "render.log"))))
                    else:
                        print("render %s: %s" % (os.path.basename(P), "ok" if ok else "FALLÓ (render/render.log)"))
                    malas += not ok
            if procs:
                try:   # hasta que termine el primero, o hasta el límite más cercano (para verlo vencer a tiempo)
                    procs[0][1].wait(timeout=max(0.2, min(5.0, min(x[3] for x in procs) - time.monotonic())))
                except subprocess.TimeoutExpired:
                    pass
    finally:
        for item in procs:   # una interrupción a mano: ningún render queda huérfano sosteniendo el candado de HyperFrames
            detener_render(item[1])
            item[2].close()
    if malas:
        return 1
    if a.capitulo:
        return 0
    segs = os.path.join(trabajo, "segs_16x9")
    os.makedirs(segs, exist_ok=True)
    lista = os.path.join(segs, "capitulos.txt")
    open(lista, "w").write("".join("file '%s'\n" % os.path.join(P, "render", "capitulo.mp4") for P in Ps))
    out = os.path.join(segs, "video_solo.mp4")
    VD.ff("-f", "concat", "-safe", "0", "-i", lista, "-map", "0:v", "-c:v", "copy", "-an", "-movflags", "+faststart", out)
    d = VD.ffprobe_dur(out)
    print("video: %s (%s; el plano dice %s) → %s" % (VD_mmss(d), "%.2f s" % d, "%.2f s" % ctx["total"], rel(out)))
    if abs(d - ctx["total"]) > 2.0 / FPS * len(Ps) + 0.05:
        return falla("la duración del video (%.2f s) no es la del plano (%.2f s)" % (d, ctx["total"]))
    return 0


def cmd_maquetas(a):
    """Las mesas con maqueta 3D del plano → clips_maqueta_16x9/<mesa>.mp4 (1120×1080, el lienzo del tablero), con caché por
    huella. MESA_RENDER=0: dobles sin render."""
    trabajo = os.path.abspath(a.trabajo)
    fp = os.path.join(trabajo, "plano.json")
    if not os.path.exists(fp):
        return 0   # sin plano no hay maquetas
    ctx = contexto(trabajo)
    mesas, _ = resolver(ctx, leer(fp))
    return grabar_maquetas(ctx, mesas, fps=getattr(a, "fps", FPS) or FPS, todo=getattr(a, "todo", False))


# ---------- plano: unir, gates, hoja, digesto ----------
def revisar_portada(ctx, mesas, P):
    """YT26 (aviso; Portada A en el 16:9, 2026-11-20): si el video lleva portada (la foto de la primera escena tiene ficha), la
    primera mesa abre con esa foto en el cuadro 0 y se ve ≥ PORTADA_MIN_S antes del corte. → [avisos]"""
    fs = foto_portada(ctx, fichas(ctx["trabajo"]), P)
    if not fs:
        return []
    po = portada_de(ctx, mesas, fichas(ctx["trabajo"]), P)
    if not po:
        return ["YT26 capítulo 1: sin Portada A: el primer golpe de la primera mesa debe ser la foto «%s» (la de la primera escena) y "
                "entrar en el cuadro 0 (su `dice` en las primeras palabras); o `\"portada\": false` en el plano" % fs]
    if po[2] < PORTADA_MIN_S:
        return ["YT26 capítulo 1: la Portada A se ve %.1f s antes del corte a la mesa (mínimo %.1f s): que la segunda pieza entre más tarde"
                % (po[2], PORTADA_MIN_S)]
    return []


def hoja_de(ctx, mesas, portada=None):
    """La hoja de golpes del 16:9 (la de mesa.py, con un cambio, m175): cada pieza va en UNA sola oración, la que contiene su
    palabra; antes, una pieza que caía en el borde (en los 0.6 s antes de una oración) salía en las dos filas."""
    es, offs = ctx["es"], ctx["offs"]
    L = ["# Hoja de golpes\n", "Cada fila es una oración de la voz y lo que entra en pantalla con ella.\n"]
    cap = None
    for M in mesas:
        if M["cap"] != cap:
            cap = M["cap"]
            c = next(c for c in ctx["caps"] if c["numero"] == cap)
            L.append("\n## Capítulo %d%s\n\n| Tiempo | La voz dice | Entra en pantalla |\n|---|---|---|" % (cap, " · " + c["titulo"] if c["titulo"] else ""))
            if portada and M is mesas[0]:
                L.append("| %s | (cuadro 0) | **Portada A** (foto a sangre, título del video) %s hasta %s; se encoge hasta su sitio en la mesa |"
                         % (VD_mmss(0), portada[0], VD_mmss(portada[2])))
        if M["clase"] in PROPIAS:
            L.append("| %s | (sin voz) | %s |" % (VD_mmss(M["ini"]), "Rótulo del capítulo" if M["clase"] == "capitulo" else "Cierre y «Suscríbete»"))
            continue
        ev = eventos_de(ctx, M)
        filas = [(i, sg, offs[i] + sg["t"], offs[i] + sg["hasta"]) for i in M["idx"] for sg in segmentos(es[i]) if (sg.get("texto") or "").strip()]
        # la fila de cada golpe: la oración que contiene su segundo; antes de la primera, la primera
        dueno = {}
        for k, g in enumerate(M["golpes"]):
            fila = next((n for n, (_, _, a, b) in enumerate(filas) if a <= g["_t"] < b), None)
            if fila is None:
                fila = next((n for n, (_, _, a, b) in enumerate(filas) if a - 0.6 <= g["_t"] < b), None)
            if fila is not None:
                dueno.setdefault(fila, []).append(g)
        for n, (i, sg, a, b) in enumerate(filas):
            gs = dueno.get(n) or []
            txt = "; ".join("**%s**: %s" % (g["tipo"], resumen_golpe(g)) for g in gs)
            if not txt:
                dentro = [e for e in ev if a - 0.6 <= e[0] < b]
                if any(e[1] == "tablero" for e in dentro):
                    txt = "un paso de la animación ya hecha (%s)" % es[i]["tipo"]
                elif any(e[1] == "maqueta" for e in dentro):
                    txt = ""
                elif dentro:
                    txt = "sigue el subrayado o la lista de la pieza anterior"
            txt = "; ".join(x for x in (txt, resumen_maqueta(ctx, M, a - 0.6, b)) if x)
            L.append("| %s | %s | %s |" % (VD_mmss(a), sg["texto"].replace("|", "/"), txt or "—"))
    return "\n".join(L) + "\n"


def cmd_borrador(a):
    trabajo = os.path.abspath(a.trabajo)
    ctx = contexto(trabajo)
    B = borrador(ctx)
    escribir(os.path.join(trabajo, "plano.borrador.json"), B)
    print("borrador: %d mesas · %d golpes → %s" % (len(B["mesas"]), sum(len(m["golpes"]) for m in B["mesas"]), rel(os.path.join(trabajo, "plano.borrador.json"))))
    return 0


def planos_capitulo(trabajo):
    """m449: los plano_<N>.json del TRABAJO, por capítulo; un respaldo (plano_4.antes.json, plano_4.antes_11.json) no cuenta."""
    ps = [(int(m_.group(1)), p) for p in glob.glob(os.path.join(trabajo, "plano_*.json"))
          for m_ in [re.fullmatch(r"plano_(\d+)\.json", os.path.basename(p))] if m_]
    return [p for _, p in sorted(ps)]


def cmd_plano(a):
    trabajo = os.path.abspath(a.trabajo)
    ctx = contexto(trabajo)
    fp = os.path.join(trabajo, "plano.json")
    partes = planos_capitulo(trabajo)
    if a.borrador:
        shutil.copy(os.path.join(trabajo, "plano.borrador.json"), fp)
    elif partes:
        mesas = []
        for p in partes:
            try:
                d = leer(p)
            except ValueError as ex:
                return falla("%s no es JSON: %s" % (rel(p), ex))
            mesas += [m for m in d.get("mesas") or [] if isinstance(m, dict)]
        mesas.sort(key=lambda m: min([ctx["por_clave"].get(c, 10 ** 6) for c in m.get("escenas") or []] or [10 ** 6]))
        escribir(fp, {"version": 1, "mesas": mesas})
    if not os.path.exists(fp):
        return falla("no hay plano_<N>.json ni plano.json en %s" % rel(trabajo))
    P = leer(fp)
    mesas, f0 = resolver(ctx, P)
    f, av, med = revisar(ctx, P, mesas, f0)
    fc, ac = revisar_colocacion(ctx, mesas)   # m172
    fa, aa = revisar_acento(ctx, mesas)       # m237: YT25 (MV13 del vertical)
    fh, ah = revisar_cifras_hechos(ctx, mesas)   # m447: YT16, una cifra que la voz no dice solo sale de un hecho confirmado
    f, av = f + fc + fa + fh, av + ac + aa + ah + revisar_portada(ctx, mesas, P)   # YT26 (Portada A, 2026-11-20): aviso
    if a.capitulo:
        claves = {ctx["es"][i]["clave"] for c in ctx["caps"] if c["numero"] == a.capitulo for i in c["idx"]}
        ids = {M["id"] for M in mesas if M["cap"] == a.capitulo}
        f = [x for x in f if any((" %s " % k) in x or (" %s:" % k) in x or ("(%s" % k) in x for k in claves) or any(x.split(" ")[1] == i for i in ids)
             or ("capítulo %d:" % a.capitulo) in x]
        av = [x for x in av if ("capítulo %d:" % a.capitulo) in x or " sin datos: " in x]   # un gate sin datos (aviso_datos) vale para todo capítulo
    if a.hoja:
        hoja = hoja_de(ctx, mesas, portada_de(ctx, mesas, fichas(trabajo), P))
        open(os.path.join(trabajo, "plano.md"), "w", encoding="utf-8").write(hoja)
        print("hoja de golpes → %s" % rel(os.path.join(trabajo, "plano.md")))
    n = sum(len(M["golpes"]) for M in mesas)
    print("plano: %d mesas · %d piezas en %s (una cada %.1f s) · %d de %d oraciones con pieza nueva" % (
        len(mesas), n, VD_mmss(ctx["total"]), ctx["total"] / max(1, n), med["con_pieza_nueva"], med["oraciones"]))
    for cap, m in sorted(med["capitulos"].items()):
        print("  capítulo %d: %d piezas · %d de archivo real (%.0f %%) · %s" % (cap, m["piezas"], m["archivo_real"], 100 * m["archivo_real"] / max(1, m["piezas"]), ", ".join(m["tipos"])))
    if med.get("maquetas"):
        print("  maquetas 3D: %s" % ", ".join("%s (capítulo %d, %s, %.1f s)" % (M["id"], M["cap"], M["maqueta"].get("estilo"), M["fin"] - M["ini"]) for M in mesas if M["clase"] == "maqueta"))
    for x in av:
        print("AVISO", x)
    fix = bool(ctx["Y"].get("fixture"))
    for x in f:
        print("AVISO (maqueta)" if fix else "FALLA", x)
    ok = not f or fix
    # m175: con --capitulo, el RETORNO cuenta solo las piezas de ese capítulo (antes, las de todo el video)
    caps_r = {k: v for k, v in med["capitulos"].items() if not a.capitulo or k == a.capitulo}
    print("RETORNO " + json.dumps({"archivo": rel(fp), "gate": "ok" if ok else "falla", "fallas": f[:40],
                                   "piezas": sum(m["piezas"] for m in caps_r.values()) if a.capitulo else n,
                                   "archivo_real": sum(m["archivo_real"] for m in caps_r.values())}, ensure_ascii=False))
    return 0 if ok or not a.check else 1


EXTRACTO_MAX = 22   # palabras de un extracto (el rol del realizador)


def candidatos_hecho(S, h, notas, PG):
    """m176: los recortes y documentos que un hecho ya trae, listos para pegar en el plano (el realizador solo elige y
    ajusta `dice`): un `recorte` por nota leída (titular de la nota, extracto = la cita del hecho si está literal y es
    corta), una `portada` por PDF leído y las páginas de paginas.json de esas fuentes. `dice` = el arranque de la oración
    de la escena que más palabras comparte con el hecho. Pasan YT16 tal cual (mismos datos que revisa el gate)."""
    segs = [sg for sg in segmentos(S) if (sg.get("texto") or "").strip()]
    if not segs:
        return []
    claves = set(VD._plano(" ".join([h.get("texto") or ""] + [fu.get("cita") or "" for fu in h.get("fuentes") or []])).split())
    mejor = max(segs, key=lambda sg: len({t for t in VD._plano(sg["texto"]).split() if len(t) > 3} & claves))
    dice = " ".join(mejor["texto"].split()[:2]).strip(" ,.;:¿?¡!«»\"")
    out, vistas = [], set()
    for fu in h.get("fuentes") or []:
        u = (fu.get("url") or "").strip()
        n = notas.get(u)
        if not u or u in vistas or not n:
            continue
        vistas.add(u)
        if pdf_de(u):
            pags = [k for k, v in PG.items() if (v.get("url") or "") == u]
            for k in pags:
                out.append({"tipo": "documento", "escena": S["clave"], "dice": dice, "pagina": k, "titulo": (PG[k].get("fuente") or "")[:60]})
            if not pags:
                out.append({"tipo": "documento", "escena": S["clave"], "dice": dice, "portada": {"url": u, "pagina": 1},
                            "kicker": fu.get("medio") or "", "titulo": (n.get("titulo") or fu.get("medio") or "")[:70]})
            continue
        g = {"tipo": "recorte", "escena": S["clave"], "dice": dice, "medio": fu.get("medio") or n.get("medio") or "",
             "fecha": fu.get("fecha") or n.get("fecha") or "", "url": u}
        if (n.get("titulo") or "").strip():
            g["titular"] = n["titulo"].strip()
        cita = " ".join((fu.get("cita") or "").split())
        if cita and len(cita.split()) <= EXTRACTO_MAX and VD._plano(cita) in VD._plano(texto_nota(n)):
            g["extracto"] = cita
        if g["medio"] and g["fecha"] and (g.get("titular") or g.get("extracto")):
            out.append(g)
    return out


def retratos_elenco(Y):
    """m173: por cada persona del elenco, si tiene un retrato NEUTRAL (no de un proceso: audiencia, captura) con evidencia
    (pie, categoría, descripción) que dice su apellido (H21). → [{nombre, estado, foto, evidencia}]; estado: «ok»,
    «sin_evidencia» (hay retrato pero nada lo nombra), «solo_proceso» (solo fotos de audiencias), «sin_retrato»."""
    import youtube as YT
    import historia as HI
    fotos = YT.fotos_serie(Y)
    out, vistos = [], set()
    for p_ in Y["partes"]:
        f = os.path.join(RAIZ, p_["trabajo"], "encuadre.json") if p_.get("trabajo") else None
        try:
            pers = (leer(f).get("personajes") or []) if f and os.path.exists(f) else []
        except DATOS_ILEGIBLES:
            pers = []
        for p in pers:
            if not isinstance(p, dict) or not (p.get("nombre") or "").strip() or not HI.es_persona(p) or VD._plano(p["nombre"]) in vistos:
                continue
            vistos.add(VD._plano(p["nombre"]))
            apellido = VD._plano(p["nombre"]).split()[-1]
            r = HI.retrato_de_personaje(p, fotos)
            if r and apellido in VD._plano(r[3] or ""):
                estado, foto, ev = "ok", r[2], (r[3] or "")[:90]
            elif r:
                estado, foto, ev = "sin_evidencia", r[2], ""
            else:
                proc = [fid for fid, rec in fotos.items() if (rec.get("proceso") or JUDICIAL.search(rec.get("descripcion") or ""))
                        and apellido in VD._plano(" ".join(str(rec.get(k) or "") for k in ("descripcion", "retrato_de", "retrato_evidencia")))]
                estado, foto, ev = ("solo_proceso", proc[0], "") if proc else ("sin_retrato", None, "")
            out.append({"nombre": p["nombre"], "estado": estado, "foto": foto, "evidencia": ev})
    return out


def cmd_digesto(a):
    """Lo que el realizador de un capítulo necesita: las oraciones con su segundo, lo que el código ya detecta, las fuentes de
    cada hecho, las fotos y los documentos que hay, y el borrador de partida."""
    import youtube as YT
    trabajo = os.path.abspath(a.trabajo)
    ctx = contexto(trabajo)
    es, offs = ctx["es"], ctx["offs"]
    c = next((c for c in ctx["caps"] if c["numero"] == a.capitulo), None)
    if not c:
        return falla("no hay capítulo %s (hay %s)" % (a.capitulo, [x["numero"] for x in ctx["caps"]]))
    F = fichas(trabajo)
    elenco = YT.elenco_serie(ctx["Y"])
    H = YT.hechos_serie(ctx["Y"])
    idx = leer(os.path.join(trabajo, "indice.json")) if os.path.exists(os.path.join(trabajo, "indice.json")) else {"escenas": []}
    hechos_de = {e.get("id"): e.get("hechos") or [] for e in idx.get("escenas") or []}
    B = borrador(ctx)
    bor = {cl: [g for g in m["golpes"] if (g.get("escena") or m["escenas"][0]) == cl] for m in B["mesas"] for cl in m["escenas"]}
    usados = {}
    fp = os.path.join(trabajo, "plano.json")
    if os.path.exists(fp):
        for m in leer(fp).get("mesas") or []:
            for g in m.get("golpes") or []:
                if g.get("tipo") == "foto":
                    usados[g.get("foto")] = usados.get(g.get("foto"), 0) + 1
    print("# Capítulo %d%s · %s a %s · escribe sesiones/…/plano_%d.json" % (c["numero"], " · " + c["titulo"] if c["titulo"] else "", VD_mmss(c["ini"]), VD_mmss(c["fin"]), c["numero"]))
    print("\n## Escenas (clave · tipo · segundo del video). Cada «·» es una oración: ahí tiene que entrar algo.")
    notas, vistos = notas_leidas(), set()
    PG = leer(os.path.join(trabajo, "paginas.json")) if os.path.exists(os.path.join(trabajo, "paginas.json")) else {}
    for i in c["idx"]:
        S = es[i]
        if S["tipo"] in PROPIAS:
            print("\n%s  E%d %s (lo arma el script; no va en el plano)" % (VD_mmss(offs[i]), S["n"], S["tipo"]))
            continue
        print("\n%s  %s · %s%s · %.1f s" % (VD_mmss(offs[i]), S["clave"], S["tipo"], " (TABLERO: va sola en su mesa; su animación ya trae sus pasos)" if S["tipo"] in TABLERO else "", S["dur"]))
        for sg in segmentos(S):
            if (sg.get("texto") or "").strip():
                print("   · %5.1f s  %s" % (offs[i] + sg["t"], sg["texto"]))
        N = S.get("N") or {}
        if S["tipo"] in TABLERO:
            Pp, Tt = S.get("P") or {}, S.get("T") or {}
            ya = [" ".join(w["text"] for w in S.get("arriba") or []), Pp.get("titulo")] + [x.get("texto") for x in Tt.get("pasos") or []] + \
                 [k for k in (Tt.get("valores") or {}) if len(k) <= 8] + [(S.get("R") or {}).get("hasta"), (S.get("R") or {}).get("lugar")]
            print("   el tablero ya muestra: %s" % " · ".join(dict.fromkeys(str(x) for x in ya if x)))
            pasos = sorted(offs[i] + x["t"] for x in S.get("eventos") or [] if x.get("tipo") in EVENTOS_TABLERO)
            for sg in segmentos(S):
                if (sg.get("texto") or "").strip() and not any(offs[i] + sg["t"] - 0.6 <= t_ < offs[i] + sg["hasta"] for t_ in pasos):
                    print("   sin paso propio (necesita un golpe tuyo): «%s»" % sg["texto"][:80])
        if N.get("foto"):
            print("   foto de la escena: %s" % YT.foto_id(N["foto"]))
        for g in bor.get(S["clave"]) or []:
            print("   borrador: %s" % json.dumps({k: v for k, v in g.items() if k != "escena"}, ensure_ascii=False)[:230])
        cands = []
        for hid in hechos_de.get(S["clave"]) or []:
            h = H.get(hid) or {}
            cands += [c_ for c_ in candidatos_hecho(S, h, notas, PG) if c_ not in cands]
            print("   hecho %s (%s, %s%s): %s" % (hid, h.get("fecha"), h.get("lugar") or "sin lugar", ", " + h.get("estado") if h.get("estado") else "", (h.get("texto") or "")[:170]))
            for fu in (h.get("fuentes") or [])[:3]:
                n = notas.get(fu.get("url")) or {}
                pdf = bool(pdf_de(fu.get("url")))
                print("      fuente: %s · %s · «%s»%s%s\n        url: %s\n        cita: «%s»" % (
                    fu.get("medio"), fu.get("fecha") or n.get("fecha"), (n.get("titulo") or "")[:90], " · PDF" if pdf else "", " · con og:image" if n.get("og_image") else "",
                    fu.get("url"), (fu.get("cita") or "")[:260]))
                vistos.add(fu.get("url"))
        # m176: el archivo de los hechos ya armado como golpe: elige, ajusta `dice` a la palabra que nombra la pieza y pega
        for c_ in cands:
            print("   candidato: %s" % json.dumps({k: v for k, v in c_.items() if k != "escena"}, ensure_ascii=False)[:420])
    print("\n## Personas (ficha `persona`; el retrato entra solo si lo hay)")
    ret = {r["nombre"]: r for r in retratos_elenco(ctx["Y"])}
    for p in elenco:
        r = ret.get(p["nombre"]) or {}
        marca = {"ok": "retrato neutral con pie que la nombra (%s)" % r.get("foto"),
                 "sin_evidencia": "retrato SIN pie que la nombre (%s): búscale evidencia o no lo uses" % r.get("foto"),
                 "solo_proceso": "SOLO fotos de un proceso (%s): busca un retrato neutral" % r.get("foto"),
                 "sin_retrato": "SIN retrato: búscalo (paso de retratos)"}.get(r.get("estado"), "con retrato" if p.get("foto") else "SIN retrato")
        print("  %s · %s · %s · la voz la nombra como: %s" % (p["nombre"], p["cargo"], marca, " / ".join(p["claves"][:4])))
    import historia as HI
    try:
        pj = leer(os.path.join(RAIZ, ctx["Y"]["base"], "historia.json")).get("personajes") or []
    except (OSError, ValueError, KeyError):
        pj = []
    inst = [p for p in pj if isinstance(p, dict) and not HI.es_persona(p)]
    if inst:
        print("\n## Instituciones (ficha `institucion`)")
        for p in inst:
            print("  %s · %s" % (p.get("nombre"), p.get("cargo") or p.get("presentacion") or ""))
    print("\n## Fotos que ya hay (id · tamaño · usos en el plano · crédito · qué se ve). Una foto ≤ %d veces y a ≥ %d s." % (FOTO_USOS_MAX, FOTO_SEPARACION_S))
    for fid, r in sorted(F.items()):
        if fid.startswith("_") or not r.get("archivo"):
            continue
        print("  %s · %s · %d usos · %s · %s%s" % (fid, "×".join(str(x) for x in r.get("tamano") or []), usados.get(fid, 0), r.get("credito"), (r.get("descripcion") or "")[:110],
                                                 " · PERSONAS EN PROCESO: solo donde la voz las nombra" if JUDICIAL.search(r.get("descripcion") or "") else ""))
    pg = os.path.join(trabajo, "paginas.json")
    if os.path.exists(pg):
        print("\n## Páginas de documento ya sacadas (documento con `pagina`)")
        for k, v in leer(pg).items():
            print("  %s · pág. %s · «%s» · %s · %s" % (k, v.get("pagina"), (v.get("frase") or "")[:90], v.get("fuente"), v.get("url") or ""))
    print("\n## Lugares con coordenadas (mapa «mundo»): %s" % ", ".join(sorted(LUGARES)))
    for ln in digesto_maqueta(dict(ctx, es=[es[i] for i in c["idx"]], offs=[offs[i] for i in c["idx"]])):
        print(ln)
    # la mesa con oficio (2026-11-20 en el 16:9): lo mismo que el vertical, con lo propio del 16:9
    for ln in lineas_oficio("referencias/roles/youtube-realizador.md"):
        print(ln)
    print("  en el 16:9: la superficie cambia por acto y la carpeta barre al empezar un acto (el motor solo; `superficie` en la mesa la fuerza)")
    if c["numero"] == 1:
        fs = foto_portada(ctx, F, leer(os.path.join(trabajo, "plano.json")) if os.path.exists(os.path.join(trabajo, "plano.json")) else {})
        if fs:
            print("  Portada A (solo el capítulo 1, YT26): el primer golpe de la primera mesa es la foto «%s» y entra en el cuadro 0; se ve ≥ %.0f s "
                  "antes de la segunda pieza. `\"portada\": {\"titulo\": false}` quita el título; `false`, toda la portada" % (fs, PORTADA_MIN_S))
    return 0


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    sub = ap.add_subparsers(dest="cmd")
    for nombre, fn in (("borrador", cmd_borrador), ("proyecto", cmd_proyecto), ("revisar", cmd_revisar)):
        q = sub.add_parser(nombre)
        q.add_argument("trabajo")
        q.add_argument("--capitulo", type=int)
        q.set_defaults(fn=fn)
    q = sub.add_parser("maquetas")
    q.add_argument("trabajo")
    q.add_argument("--fps", type=int, default=FPS)
    q.add_argument("--todo", action="store_true")
    q.set_defaults(fn=cmd_maquetas)
    q = sub.add_parser("plano")
    q.add_argument("trabajo")
    q.add_argument("--check", action="store_true")
    q.add_argument("--hoja", action="store_true")
    q.add_argument("--borrador", action="store_true", help="usa plano.borrador.json tal cual (la maqueta)")
    q.add_argument("--capitulo", type=int)
    q.set_defaults(fn=cmd_plano)
    q = sub.add_parser("digesto")
    q.add_argument("trabajo")
    q.add_argument("--capitulo", type=int, required=True)
    q.set_defaults(fn=cmd_digesto)
    q = sub.add_parser("render")
    q.add_argument("trabajo")
    q.add_argument("--capitulo", type=int)
    q.add_argument("--calidad", default="looks", choices=("draft", "looks", "delivery"))
    q.add_argument("--paralelo", type=int, default=1, help=argparse.SUPPRESS)
    q.set_defaults(fn=cmd_render)
    a = ap.parse_args()
    if not a.cmd:
        ap.print_help()
        return 2
    return a.fn(a)


if __name__ == "__main__":
    sys.exit(main())
