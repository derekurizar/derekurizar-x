#!/usr/bin/env python3
"""m820 · LOS ENTREGADOS NO CAMBIAN: la prueba de regresión de los videos de /video-3d ya entregados.

El usuario (2026-12-01): «no hay que cambiar ningún video existente». Un cambio del motor, de un módulo, de un estilo o de
`video3d.construir` no debe alterar cómo se ve un video entregado si se vuelve a renderizar. Esta prueba lo comprueba de
cuatro maneras, de la más barata a la más cara:

  git     todo lo que nombra un maqueta.json entregado está en git: sus tipos (módulo .js + ficha .json + regla .py), sus
          sets y sus archivos; nada apunta a sesiones/ (fuera de git: tras podar intermedios ya no se puede renderizar).
          Sin render. Va en `make test RAPIDO=1`.
  datos   por cada TRABAJO entregado que conserva su sesión, `video3d.construir` con la voz real da HOY la misma maqueta
          que se entregó (clave por clave; la clave `fecha` de m552 no cuenta). Si la sesión se tocó después de entregar
          (un anuncio inyectado), se compara con la maqueta de la sesión. Sin render.
  check   la IMAGEN contra la base propia: 3–5 cuadros por video a 270×480 guardados en sesiones/_regresion/ (los hace
          `base`). Solo vuelve a dibujar los videos cuya huella (maqueta_huella, con lo común de m821) cambió desde la base;
          el mismo navegador da el mismo cuadro, así que la vara es alta (PSNR ≥ 45 dB). Si la huella cambió y la imagen no,
          la base toma la huella nueva.
  mp4     la IMAGEN contra el video entregado (la referencia de verdad, que no depende de ningún código): los mismos
          segundos sacados de video.mp4 con ffmpeg. La compresión y un cuadro de desfase dejan 29–40 dB en un video sano,
          así que solo sirve para ver cambios gruesos (un color, un sombreado, una pieza que falta): lista los videos por
          su peor cuadro (medido en grueso, 54×96) y marca los que bajan de 27 dB. Informa; no falla.

Uso:
  entregados_estables.py git
  entregados_estables.py datos [--solo ID …]
  entregados_estables.py base  [--solo ID …] [--rehacer] [--blender]
  entregados_estables.py check [--solo ID …] [--todos] [--blender]
  entregados_estables.py mp4   [--solo ID …] [--blender] [--pares DIR]
`make regresion-3d` corre git + datos + check. ID = el nombre de la carpeta de videos3d/ (2026-12-09-petroleo-xan).
Los estilos de Blender (diorama, papel, arquitecto) se saltan salvo --blender (su placa tarda minutos).
Exit: 0 ok · 1 algo cambió · 2 uso incorrecto.
"""
import argparse
import contextlib
import glob
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3  # noqa: E402
import maqueta_huella as HU  # noqa: E402

ENTREGAS = os.path.join(RAIZ, "videos3d")
# REGRESION_BASE: otra carpeta para la base (p. ej. para dibujarla desde una copia limpia del repo, `git worktree`, cuando
# otra sesión está editando el motor en este mismo árbol)
BASE = os.environ.get("REGRESION_BASE") or os.path.join(RAIZ, "sesiones", "_regresion")
ANCHO, ALTO = 270, 480
PSNR_BASE = 45.0     # contra la base propia: el mismo navegador da casi el mismo cuadro
PSNR_MP4 = 27.0      # contra el mp4 entregado, a 54×96: por debajo ya no es compresión ni un cuadro de desfase
GRUESO = (54, 96)    # el mp4 se compara en grueso: con la cámara en movimiento un cuadro de desfase mueve cada árbol, y a
                     # 270×480 eso baja a 25 dB un video que se ve igual; en grueso quedan el color, la luz y el encuadre
CUADROS_MAX = 5
# Entregados que ya no se pueden volver a dibujar tal como se entregaron (se dice una vez, no falla): su maqueta nombra
# archivos de una sesión que se podó antes de que `entregar` los copiara (m823).
SIN_ARCHIVOS = {"2026-11-17-biosfera-maya-satelite": "su maqueta nombra archivos de una sesión que ya no existe"}


def leer(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def rel(p):
    return os.path.relpath(p, RAIZ)


def entregas(solo=None):
    out = []
    for f in sorted(glob.glob(os.path.join(ENTREGAS, "*", "maqueta.json"))):
        vid = os.path.basename(os.path.dirname(f))
        if vid.startswith("_") or (solo and vid not in solo):
            continue
        out.append((vid, f))
    return out


def estilos_de(m):
    ids = {m.get("estilo")}
    for x in (m.get("mundos") or {}).values() if isinstance(m.get("mundos"), dict) else []:
        if isinstance(x, dict):
            ids.add(x.get("estilo"))
    return {e for e in ids if e}


_ESTILOS = None


def es_blender(m):
    global _ESTILOS
    if _ESTILOS is None:
        _ESTILOS = {e["id"]: e for e in leer(os.path.join(RAIZ, "design", "sets3d", "estilos.json")).get("estilos") or []}
    return any((_ESTILOS.get(e) or {}).get("motor") == "blender" for e in estilos_de(m))


def tiempos_de(m):
    """Los segundos que se miran: el centro de cada tramo (hasta CUADROS_MAX, repartidos) o 20/50/80 % del video."""
    dur = float(m.get("duracion_s") or 0)
    tr = [t for t in m.get("tramos") or [] if isinstance(t, dict) and "desde" in t and "hasta" in t]
    if len(tr) >= 2:
        if len(tr) > CUADROS_MAX:
            tr = [tr[round(i * (len(tr) - 1) / (CUADROS_MAX - 1))] for i in range(CUADROS_MAX)]
        ts = [(float(t["desde"]) + float(t["hasta"])) / 2 for t in tr]
    else:
        ts = [dur * k for k in (0.2, 0.5, 0.8)]
    fps = int(m.get("fps") or 30)
    return sorted({round(round(t * fps) / fps, 3) for t in ts if 0 <= t < dur})


def dibujar(maqueta, ts, destino):
    """Los cuadros 9:16 de hoy a 270×480 → {t: ruta} (o None y el error)."""
    tmp = tempfile.mkdtemp(prefix="v3d-regresion-")
    try:
        cmd = [sys.executable, os.path.join(RAIZ, "scripts", "maqueta3d.py"), "cuadro", maqueta, "--salida", tmp, "--formato", "9:16"]
        for t in ts:
            cmd += ["--t", "%.3f" % t]
        r = subprocess.run(cmd, cwd=RAIZ, capture_output=True, text=True)
        if r.returncode:
            return None, (r.stdout + r.stderr).strip().splitlines()[-1:] or ["maqueta3d.py cuadro salió con %d" % r.returncode]
        os.makedirs(destino, exist_ok=True)
        out = {}
        for t in ts:
            png = os.path.join(tmp, "9x16_t%07.3f.png" % t)
            if not os.path.exists(png):
                return None, ["no salió el cuadro de %.3f s" % t]
            chico = os.path.join(destino, "t%07.3f.png" % t)
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", png, "-vf", "scale=%d:%d" % (ANCHO, ALTO), chico], check=True)
            out[t] = chico
        return out, []
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def psnr(a, b, ancho=ANCHO, alto=ALTO):
    r = subprocess.run(["ffmpeg", "-v", "info", "-i", a, "-i", b, "-lavfi",
                        "[0]scale=%d:%d:flags=area[x];[1]scale=%d:%d:flags=area[y];[x][y]psnr" % (ancho, alto, ancho, alto), "-f", "null", "-"],
                       capture_output=True, text=True)
    m = re.search(r"average:(inf|[\d.]+)", r.stderr)
    if not m:
        return 0.0
    return 99.0 if m.group(1) == "inf" else float(m.group(1))


def par(a, b, salida):
    os.makedirs(os.path.dirname(salida), exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", a, "-i", b, "-filter_complex",
                    "[0]scale=540:960[x];[1]scale=540:960[y];[x][y]hstack", salida])


def huella_corta(m):
    h = HU.huella(m)
    return {k: h[k] for k in ("nucleo", "tipos", "comunes")}


# ---------- git: lo que nombra un entregado está guardado ----------
def cmd_git(a):
    seguidos = set(subprocess.run(["git", "ls-files"], cwd=RAIZ, capture_output=True, text=True).stdout.splitlines())
    V = M3.vocabulario()
    fallas, dichos = [], set()

    def rutas_en(o, vid):
        if isinstance(o, dict):
            for v in o.values():
                rutas_en(v, vid)
        elif isinstance(o, list):
            for v in o:
                rutas_en(v, vid)
        elif isinstance(o, str) and re.match(r"^(sesiones|design|video|videos3d|series|historias)/[\w./ áéíóúñ-]+\.\w{2,5}$", o):
            if o.startswith("sesiones/") and not o.startswith("sesiones/_fixture"):
                if vid in SIN_ARCHIVOS:
                    dichos.add(vid)
                else:
                    fallas.append("%s: nombra «%s», que vive en sesiones/ (fuera de git): cópialo a la entrega (`video3d.py entregar` lo hace desde m823)" % (vid, o))
            elif o not in seguidos and not os.path.exists(os.path.join(RAIZ, o)):
                fallas.append("%s: nombra «%s», que no existe" % (vid, o))
            elif o not in seguidos and not o.endswith(".mp4"):
                fallas.append("%s: nombra «%s», que no está en git" % (vid, o))

    n = 0
    for vid, f in entregas(a.solo):
        m = leer(f)
        n += 1
        rutas_en(m, vid)
        for t in sorted(HU.tipos_de(m, V)):
            for arch in HU.archivos_de(t, V):
                if rel(arch) not in seguidos:
                    fallas.append("%s: el tipo «%s» usa %s, que no está en git" % (vid, t, rel(arch)))
        for s in HU.sets_de(m):
            d = os.path.join(RAIZ, "design", "sets3d", s)
            if not os.path.isdir(d):
                fallas.append("%s: el set «%s» no existe en design/sets3d/" % (vid, s))
            for x in sorted(os.listdir(d)) if os.path.isdir(d) else []:
                if "design/sets3d/%s/%s" % (s, x) not in seguidos and os.path.isfile(os.path.join(d, x)):
                    fallas.append("%s: design/sets3d/%s/%s no está en git" % (vid, s, x))
    for vid in sorted(dichos):
        print("AVISO %s: %s (no se puede volver a renderizar tal cual)" % (vid, SIN_ARCHIVOS[vid]))
    for x in sorted(set(fallas)):
        print("FALLA", x)
    print("entregados_estables git: %s (%d entregados)" % ("%d falla(s)" % len(set(fallas)) if fallas else "OK", n))
    return 1 if fallas else 0


# ---------- datos: construir da la misma maqueta ----------
def difs(a, b, ruta=""):
    """Diferencias de `a` (hoy) frente a `b` (lo entregado), por ruta de clave."""
    if isinstance(a, bool) != isinstance(b, bool) or (type(a) is not type(b) and not (isinstance(a, (int, float)) and isinstance(b, (int, float)))):
        return ["%s: cambió de tipo" % (ruta or "/")]
    if isinstance(a, dict):
        out = []
        for k in sorted(set(a) | set(b)):
            if k not in a:
                out.append("%s/%s: ya no sale" % (ruta, k))
            elif k not in b:
                out.append("%s/%s: es nueva" % (ruta, k))
            else:
                out += difs(a[k], b[k], "%s/%s" % (ruta, k))
        return out
    if isinstance(a, list):
        if len(a) != len(b):
            return ["%s: %d elemento(s), eran %d" % (ruta, len(a), len(b))]
        return [d for i, (x, y) in enumerate(zip(a, b)) for d in difs(x, y, "%s[%d]" % (ruta, i))]
    if a != b and not (isinstance(a, (int, float)) and isinstance(b, (int, float)) and abs(a - b) < 1e-3):
        return ["%s: %s → %s" % (ruta, json.dumps(b, ensure_ascii=False)[:40], json.dumps(a, ensure_ascii=False)[:40])]
    return []


def cmd_datos(a):
    import video3d as V3
    fallas, n, sin = [], 0, 0
    for f in sorted(glob.glob(os.path.join(RAIZ, "sesiones", "video3d-*", "video3d.json"))):
        trabajo = os.path.dirname(f)
        st = leer(f)
        if st.get("estado") != "listo" or not st.get("ruta"):
            continue
        vid = os.path.basename(st["ruta"])
        if a.solo and vid not in a.solo:
            continue
        ent = os.path.join(RAIZ, st["ruta"], "maqueta.json")
        faltan = [x for x in ("guion.json", "locucion.json", "tiempos.json", "maqueta.json") if not os.path.exists(os.path.join(trabajo, x))]
        if not os.path.exists(ent) or faltan:
            sin += 1
            continue
        try:
            with contextlib.redirect_stdout(io.StringIO()):
                hoy, _, _ = V3.construir(trabajo, leer(os.path.join(trabajo, "guion.json")), leer(os.path.join(trabajo, "locucion.json")), real=True)
        except Exception as ex:   # noqa: BLE001 (una sesión a medias no es un cambio del código: se dice y sigue)
            print("AVISO %s: no se pudo reconstruir (%s: %s)" % (vid, type(ex).__name__, str(ex)[:120]))
            sin += 1
            continue
        hoy = json.loads(json.dumps(hoy))
        hoy.pop("fecha", None)   # m552: la clave nueva no dibuja nada

        def a_entrega(o):   # m823: la entrega lleva en archivos/ lo que la sesión nombra en sesiones/
            if isinstance(o, dict):
                return {k: a_entrega(v) for k, v in o.items()}
            if isinstance(o, list):
                return [a_entrega(v) for v in o]
            if isinstance(o, str) and V3.RE_RUTA_SESION.match(o):
                en = "%s/archivos/%s" % (st["ruta"], V3.nombre_en_entrega(o))
                return en if os.path.isfile(os.path.join(RAIZ, en)) else o
            return o
        hoy = a_entrega(hoy)
        n += 1
        d = difs(hoy, leer(ent))
        if d:   # ¿la sesión se tocó después de entregar (un anuncio)? entonces vale la maqueta de la sesión
            ses = leer(os.path.join(trabajo, "maqueta.json"))
            ses.pop("fecha", None)
            d2 = difs(hoy, ses)
            if not d2:
                print("ok    %s (la sesión cambió tras la entrega: %d clave(s); hoy da la de la sesión)" % (vid, len(d)))
                continue
            d = d2
        if d:
            fallas.append(vid)
            print("FALLA %s: `construir` ya no da la maqueta entregada (%d clave(s)): %s%s" % (vid, len(d), "; ".join(d[:4]), " …" if len(d) > 4 else ""))
    print("entregados_estables datos: %s (%d reconstruidos, %d sin sesión completa)" % ("%d cambiaron" % len(fallas) if fallas else "OK", n, sin))
    return 1 if fallas else 0


# ---------- base y check: la imagen contra la base propia ----------
def ruta_base(vid):
    return os.path.join(BASE, vid)


def cmd_base(a):
    hechos = saltados = 0
    for vid, f in entregas(a.solo):
        m = leer(f)
        d = ruta_base(vid)
        if vid in SIN_ARCHIVOS or (es_blender(m) and not a.blender):
            saltados += 1
            continue
        if os.path.exists(os.path.join(d, "base.json")) and not a.rehacer:
            continue
        ts = tiempos_de(m)
        cuadros, err = dibujar(f, ts, d)
        if cuadros is None:
            print("AVISO %s: no se pudo dibujar (%s)" % (vid, "; ".join(err)[:200]))
            saltados += 1
            continue
        with open(os.path.join(d, "base.json"), "w", encoding="utf-8") as fh:
            json.dump({"video": vid, "tiempos": ts, "huella": huella_corta(m)}, fh, ensure_ascii=False, indent=1)
        hechos += 1
        print("base  %s · %d cuadros" % (vid, len(ts)))
    print("entregados_estables base: %d video(s) nuevos en %s · %d saltados (Blender sin --blender, o sin sus archivos)" % (hechos, rel(BASE), saltados))
    return 0


def cmd_check(a):
    fallas, iguales, vistos, sin_base = [], 0, 0, 0
    for vid, f in entregas(a.solo):
        m = leer(f)
        d = ruta_base(vid)
        if vid in SIN_ARCHIVOS or (es_blender(m) and not a.blender):
            continue
        if not os.path.exists(os.path.join(d, "base.json")):
            sin_base += 1
            continue
        b = leer(os.path.join(d, "base.json"))
        h = huella_corta(m)
        if h == b.get("huella") and not a.todos:
            iguales += 1
            continue
        tmp = tempfile.mkdtemp(prefix="v3d-regresion-hoy-")
        try:
            cuadros, err = dibujar(f, b["tiempos"], tmp)
            if cuadros is None:
                fallas.append(vid)
                print("FALLA %s: ya no se puede dibujar (%s)" % (vid, "; ".join(err)[:200]))
                continue
            vistos += 1
            peor = min(((psnr(cuadros[t], os.path.join(d, "t%07.3f.png" % t)), t) for t in b["tiempos"]), default=(99.0, 0))
            if peor[0] < PSNR_BASE:
                fallas.append(vid)
                dif = os.path.join(BASE, "_diferencias", "%s_t%07.3f.jpg" % (vid, peor[1]))
                par(os.path.join(d, "t%07.3f.png" % peor[1]), cuadros[peor[1]], dif)
                print("FALLA %s: la imagen cambió (%.1f dB en el segundo %.1f; mínimo %.0f) · antes | hoy: %s" % (vid, peor[0], peor[1], PSNR_BASE, rel(dif)))
            else:
                b["huella"] = h   # cambió un archivo y la imagen no: la base toma la huella nueva
                with open(os.path.join(d, "base.json"), "w", encoding="utf-8") as fh:
                    json.dump(b, fh, ensure_ascii=False, indent=1)
                print("ok    %s (%.1f dB): lo que cambió no se ve en este video" % (vid, peor[0]))
        finally:
            shutil.rmtree(tmp, ignore_errors=True)
    if sin_base:
        print("AVISO %d entregado(s) sin base: corre `entregados_estables.py base` ANTES de tocar el motor o los módulos" % sin_base)
    print("entregados_estables check: %s (%d con la misma huella, %d vueltos a dibujar)" % ("%d cambiaron" % len(fallas) if fallas else "OK", iguales, vistos))
    return 1 if fallas else 0


# ---------- mp4: la imagen contra el video entregado ----------
def cmd_mp4(a):
    filas = []
    for vid, f in entregas(a.solo):
        m = leer(f)
        mp4 = os.path.join(os.path.dirname(f), "video.mp4")
        if vid in SIN_ARCHIVOS or (es_blender(m) and not a.blender) or not os.path.exists(mp4):
            continue
        ts, fps = tiempos_de(m), int(m.get("fps") or 30)
        tmp = tempfile.mkdtemp(prefix="v3d-regresion-mp4-")
        try:
            cuadros, err = dibujar(f, ts, tmp)
            if cuadros is None:
                print("AVISO %s: no se pudo dibujar (%s)" % (vid, "; ".join(err)[:200]))
                continue
            peor = (99.0, 0, None)
            for t in ts:
                mejor = (0.0, None)
                for k in (-2, -1, 0, 1, 2):   # el corte de ffmpeg puede caer un par de cuadros antes o después
                    tt = max(0.0, t + k / fps)
                    ref = os.path.join(tmp, "ref_%07.3f_%d.png" % (t, k))
                    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", "%.3f" % tt, "-i", mp4, "-frames:v", "1",
                                    "-vf", "scale=%d:%d" % (ANCHO, ALTO), ref])
                    if os.path.exists(ref):
                        p = psnr(cuadros[t], ref, *GRUESO)
                        if p > mejor[0]:
                            mejor = (p, ref)
                if mejor[0] < peor[0]:
                    peor = (mejor[0], t, mejor[1])
            if a.pares and peor[2]:
                par(peor[2], cuadros[peor[1]], os.path.join(os.path.abspath(a.pares), "%s_t%07.3f.jpg" % (vid, peor[1])))
            filas.append((peor[0], vid, peor[1], M3.oficio(m)))
            print("%5.1f dB  %s (segundo %.1f, oficio %d)" % (peor[0], vid, peor[1], M3.oficio(m)), flush=True)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)
    bajos = sorted(x for x in filas if x[0] < PSNR_MP4)
    print("entregados_estables mp4: %d video(s) medidos · %d por debajo de %.0f dB%s" % (
        len(filas), len(bajos), PSNR_MP4, (": " + ", ".join("%s (%.1f)" % (v, p) for p, v, _, _ in bajos)) if bajos else ""))
    if a.pares:
        print("pares entregado | hoy: %s" % rel(os.path.abspath(a.pares)) if os.path.abspath(a.pares).startswith(RAIZ) else "pares entregado | hoy: %s" % a.pares)
    return 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd")
    for nombre in ("git", "datos", "base", "check", "mp4"):
        s = sub.add_parser(nombre)
        s.add_argument("--solo", nargs="+", metavar="ID")
        if nombre in ("base", "check", "mp4"):
            s.add_argument("--blender", action="store_true", help="también los estilos de Blender (lento)")
        if nombre == "base":
            s.add_argument("--rehacer", action="store_true", help="vuelve a dibujar la base aunque ya exista")
        if nombre == "check":
            s.add_argument("--todos", action="store_true", help="vuelve a dibujar todos, no solo los de huella distinta")
        if nombre == "mp4":
            s.add_argument("--pares", metavar="DIR", help="guarda el peor cuadro de cada video, entregado | hoy")
    a = ap.parse_args()
    if not a.cmd:
        ap.print_help()
        return 2
    return {"git": cmd_git, "datos": cmd_datos, "base": cmd_base, "check": cmd_check, "mp4": cmd_mp4}[a.cmd](a)


if __name__ == "__main__":
    sys.exit(main())
