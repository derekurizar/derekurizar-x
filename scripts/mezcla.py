#!/usr/bin/env python3
"""mezcla.py — la mezcla de audio de un video de mesa: la usan el 16:9 de /youtube-long (scripts/youtube.py, `audio`), el
vertical de la mesa de archivo (scripts/video_hf.py) y /video-3d (scripts/video3d.py). No tiene CLI.

  pistas_paleta        las pistas de música de un video: las de su tema (H8m) o, si no, las de su paleta, la suya primero
  musica_por_capitulo  una pista por capítulo, alternando, fundidas 2 s en cada rótulo → (música, [ids])
  mezclar_voz          todas las voces (y el audio original de una toma) en una pista, por lotes de 40 entradas
  pista_final          la voz nivelada, la música con ducking y los efectos del plano a −14 LUFS → (ruta, medición, n)

Solo necesita la stdlib y `video` (ffmpeg, niveles y catálogos viven ahí). Salió de youtube.py (m216), que las reexporta
con el mismo nombre: `YT.mezclar_voz`, `YT.musica_por_capitulo`, `YT.pista_final` y `YT.pistas_paleta` siguen valiendo.
La música y los efectos salen solo de los catálogos fijos (design/musica/, design/sfx/): aquí nada se genera.
"""
import json
import os
import shutil
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import video as VD   # noqa: E402


def leer(p):
    with open(p, encoding="utf-8") as fh:
        return json.load(fh)


def pistas_paleta(Y):
    cat = [p for p in leer(os.path.join(RAIZ, "design", "musica", "catalogo.json"))["pistas"] if not p.get("uso")]   # las de un solo flujo no alternan
    base = Y.get("musica")
    # la música va por TEMA (H8m): con `musica_tema`, todas las pistas de ese tema (la de la serie primero) alternan por
    # capítulo; dos pistas de la paleta repetidas siete veces cansan en 12 minutos
    if Y.get("musica_tema"):
        fam = [p for p in cat if Y["musica_tema"] in (p.get("temas") or [])]
        fam.sort(key=lambda p: (p["id"] != base, p["id"]))
        if len(fam) > 1:
            return fam
    pal = next((p["paleta"] for p in cat if p["id"] == base), Y.get("paleta"))
    ids = [base] + [p["id"] for p in cat if p.get("paleta") == pal and p["id"] != base]
    return [next(p for p in cat if p["id"] == i) for i in ids if any(p["id"] == i for p in cat)]


def musica_por_capitulo(Y, caps, total, segs):
    """La música del video: una pista por capítulo, alternando las de la paleta, fundidas 2 s en cada rótulo."""
    pistas = pistas_paleta(Y)
    trozos = []
    for j, c in enumerate(caps):
        t0 = c["t"]
        t1 = caps[j + 1]["t"] if j + 1 < len(caps) else total
        p = pistas[j % len(pistas)]
        out = os.path.join(segs, "musica_%d.wav" % (j + 1))
        VD.musica_bucle(os.path.join(RAIZ, "design", "musica", p["archivo"]), (t1 - t0) + 2.0, out)
        trozos.append(out)
    fondo = os.path.join(segs, "musica.wav")
    if len(trozos) == 1:
        shutil.copy(trozos[0], fondo)
        return fondo, [pistas[0]["id"]]
    fc, prev = "", "[0:a]"
    for i in range(1, len(trozos)):
        out = "[m%d]" % i
        fc += "%s[%d:a]acrossfade=d=2:c1=tri:c2=tri%s;" % (prev, i, out)
        prev = out
    fc += "%satrim=0:%.3f[m]" % (prev, total)
    VD.ff(*sum([["-i", x] for x in trozos], []), "-filter_complex", fc, "-map", "[m]", "-ar", "48000", fondo)
    return fondo, [pistas[j % len(pistas)]["id"] for j in range(len(caps))]


def mezclar_voz(trabajo, E, offs, D, segs):
    """Todas las voces (y el audio original de una toma) en una pista, por lotes de 40 entradas."""
    voces = [(os.path.join(trabajo, "audio", "voz_%d_r.mp3" % e["n"]), o) for e, o in zip(E["escenas"], offs)]
    for e, o in zip(E["escenas"], offs):
        if (e.get("toma") or {}).get("wav"):
            voces.append((os.path.join(trabajo, e["toma"]["wav"]), o + e["toma"]["t"]))
    lotes = []
    for k in range(0, len(voces), 40):
        grupo = voces[k:k + 40]
        fc = "".join("[%d:a]aresample=48000,aformat=channel_layouts=stereo,adelay=%s:all=1[v%d];" % (i, VD.muestras(o), i)
                     for i, (_, o) in enumerate(grupo))
        fc += "".join("[v%d]" % i for i in range(len(grupo))) + "amix=inputs=%d:duration=longest:normalize=0,apad=whole_dur=%.3f[vz]" % (len(grupo), D)
        out = os.path.join(segs, "voz_%d.wav" % (k // 40 + 1))
        VD.ff(*sum([["-i", v] for v, _ in grupo], []), "-filter_complex", fc, "-map", "[vz]", "-ar", "48000", out)
        lotes.append(out)
    voz = os.path.join(segs, "voz.wav")
    if len(lotes) == 1:
        shutil.copy(lotes[0], voz)
    else:
        VD.ff(*sum([["-i", x] for x in lotes], []), "-filter_complex",
              "".join("[%d:a]" % i for i in range(len(lotes))) + "amix=inputs=%d:duration=longest:normalize=0,atrim=0:%.3f[vz]" % (len(lotes), D),
              "-map", "[vz]", "-ar", "48000", voz)
    return voz


def pista_final(voz, fondo, efectos, D, segs, cama=None, musica_env=None, musica_vol=None):
    """La mezcla de un video de mesa: la voz nivelada, la música con ducking y los efectos del plano ([(t, id)], tres tomas de
    cada uno) a −14 LUFS → segs/mezcla_final.wav. La usan el 16:9 (cmd_audio) y el vertical (scripts/video_hf.py).
    /video-3d con oficio ≥ 2 (m608, m609; scripts/sonido3d.py) pasa además `cama` (un WAV de ambiente ya a su nivel, que
    entra sin ducking) y `musica_env` (la ganancia de la música en el tiempo: respiro y subida). Sin ellos, la mezcla es
    exactamente la de antes. `musica_vol` es la ganancia de la música antes del ducking cuando un flujo trae la suya (el
    teatrino, con su pista única más presente); sin él, video.MUSICA_VOLUMEN. → (ruta, medición, número de efectos)."""
    vol = VD.MUSICA_VOLUMEN if musica_vol is None else musica_vol
    gv = VD.VOZ_LUFS - VD.medir(voz)["input_i"]
    cat = {x["id"]: x for x in leer(os.path.join(VD.SFX_DIR, "catalogo.json"))["efectos"]}
    # «_silencio» (la mesa con oficio, 2026-11-18): la música calla 0.6 s antes de una revelación (el golpe `silencio` del plano)
    silencios = sorted(t for t, i in efectos if i == "_silencio" and 0 <= t < D - 1.0)
    calla = "".join(",volume=0:enable='between(t,%.3f,%.3f)'" % (t, t + 0.6) for t in silencios)
    efectos = sorted((t, i) for t, i in efectos if i in cat and 0 <= t < D - 0.2)
    tasas = [1.0, 0.94, 1.06]   # tres tomas del mismo efecto: el mismo papel en cada entrada delata la plantilla
    fx = os.path.join(segs, "efectos.wav")
    if efectos:
        lotes = []
        for k in range(0, len(efectos), 40):
            grupo = efectos[k:k + 40]
            fc = "".join("[%d:a]aformat=channel_layouts=stereo,asetrate=%d,aresample=48000,adelay=%s:all=1,volume=%ddB[f%d];" % (
                j, int(48000 * tasas[(k + j) % 3]), VD.muestras(t), cat[i]["ganancia_db"] + (3 if i == "papel" else 0), j) for j, (t, i) in enumerate(grupo))
            fc += "".join("[f%d]" % j for j in range(len(grupo))) + "amix=inputs=%d:duration=longest:normalize=0,apad=whole_dur=%.3f[a]" % (len(grupo), D)
            out = os.path.join(segs, "efectos_%d.wav" % (k // 40 + 1))
            VD.ff(*sum([["-i", os.path.join(VD.SFX_DIR, cat[i]["archivo"])] for _, i in grupo], []), "-filter_complex", fc, "-map", "[a]",
                  "-ar", "48000", out)
            lotes.append(out)
        if len(lotes) == 1:
            VD.ff("-i", lotes[0], "-t", "%.3f" % D, "-ar", "48000", fx)
        else:
            VD.ff(*sum([["-i", x] for x in lotes], []), "-filter_complex",
                  "".join("[%d:a]" % i for i in range(len(lotes))) + "amix=inputs=%d:duration=longest:normalize=0,atrim=0:%.3f[a]" % (len(lotes), D),
                  "-map", "[a]", "-ar", "48000", fx)
    else:
        VD.ff("-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-t", "%.3f" % D, fx)
    fc = ("[0:a]volume=%.2fdB,asplit=2[v][k];"
          "[1:a]aformat=channel_layouts=stereo,volume=%s,afade=t=in:st=0:d=1,afade=t=out:st=%.2f:d=4%s[m0];"
          "[m0][k]sidechaincompress=%s[m];[v][m][2:a]amix=inputs=3:duration=first:normalize=0[a]" % (gv, vol, D - 4, calla, VD.DUCK))
    mezcla = os.path.join(segs, "mezcla.wav")
    if cama or musica_env:
        env = ",volume='%s':eval=frame" % musica_env if musica_env else ""
        fc = ("[0:a]volume=%.2fdB,asplit=2[v][k];"
              "[1:a]aformat=channel_layouts=stereo,volume=%s,afade=t=in:st=0:d=1,afade=t=out:st=%.2f:d=4%s%s[m0];"
              "[m0][k]sidechaincompress=%s[m];[v][m][2:a]%samix=inputs=%d:duration=first:normalize=0[a]" % (
                  gv, vol, D - 4, calla, env, VD.DUCK, "[3:a]" if cama else "", 4 if cama else 3))
        VD.ff("-i", voz, "-i", fondo, "-i", fx, *(["-i", cama] if cama else []), "-filter_complex", fc, "-map", "[a]", "-ar", "48000", mezcla)
    else:
        VD.ff("-i", voz, "-i", fondo, "-i", fx, "-filter_complex", fc, "-map", "[a]", "-ar", "48000", mezcla)
    m1 = VD.medir(mezcla)
    final = os.path.join(segs, "mezcla_final.wav")
    filtro = "loudnorm=I=%s:TP=-1.5:LRA=11:measured_I=%.2f:measured_TP=%.2f:measured_LRA=%.2f:measured_thresh=%.2f:offset=%.2f:linear=true%s"
    datos = (VD.LUFS, m1["input_i"], m1["input_tp"], m1["input_lra"], m1["input_thresh"], m1["target_offset"])
    VD.ff("-i", mezcla, "-af", filtro % (datos + ("",)), "-ar", "48000", final)
    mf = VD.medir(final)
    if mf["input_tp"] > VD.TP_MAX:
        print("AVISO pico %.1f dBTP: se rehace la pista con limitador" % mf["input_tp"])
        VD.ff("-i", mezcla, "-af", filtro % (datos + (",alimiter=limit=0.79:level=false",)), "-ar", "48000", final)
        mf = VD.medir(final)
    return final, mf, len(efectos)
