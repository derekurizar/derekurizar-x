"""maqueta_cuadros.py — los CUADROS SUELTOS de la maqueta 3D en lote (m581): storyboard y hojas de escenas con un solo
snapshot por tramo.

Antes, `video3d.py storyboard` sacaba la hoja del storyboard (un snapshot por tramo + el de la capa) y después la hoja de
cada mundo con `maqueta3d.py escena --hoja`, que volvía a abrir, POR CADA MUNDO, el snapshot de su tramo (y el de un vecino
si un cuadro caía en un fundido) y otro de la capa: ≈ 3 snapshots por tramo y formato, de 5–7 s cada uno, en cada vuelta
de corrección. Ahora todo lo que se pide de una maqueta en un formato (`pedidos`: [(carpeta de salida, segundos, hoja)])
se junta:

1. cada tramo abre UN snapshot con todos sus segundos (los del storyboard y los de las hojas), los tramos a la vez (a lo
   más PARALELO: un snapshot no toma el candado de render de HyperFrames) y, con `cache`, cada cuadro del mundo se guarda
   por la HUELLA de su tramo (el proyecto que HyperFrames recibe, como scripts/maqueta_cache.py; en un tramo de Blender,
   también la de su placa) y su segundo: en la vuelta siguiente, el tramo que no cambió no vuelve a abrir el navegador;
2. la capa del video abre un snapshot por pedido (con SUS fotos: con todas juntas el navegador componía unos píxeles
   distinto), a la vez entre pedidos;
3. cada pedido recibe sus PNG con el nombre de siempre (`<9x16|4x5>_tNNN.NNN.png`) y su hoja.

Ningún píxel cambia: cada cuadro sale del mismo proyecto y del mismo segundo que antes (seek puro); solo se juntan los
segundos en menos aperturas del navegador. Con un solo mundo, un snapshot para todo (sin caché: ahí el mundo y la capa son
uno). Lo usan `maqueta3d.py cuadro` (también con un solo pedido) y `video3d.py storyboard` (`cuadro --escenas --cache`).
Solo biblioteca estándar.
"""
import argparse
import json
import os
import shutil
import time

import maqueta_cache as CA
import maqueta_tramos as TR

PARALELO = int(os.environ.get("MAQUETA_CUADROS_PARALELO") or 3)   # snapshots de tramos a la vez, por formato (el storyboard corre los dos formatos a la vez: ≤ 6 Chrome)
ESCENA_U = (0.04, 0.22, 0.4, 0.58, 0.76, 0.94)   # los 6 cuadros de la hoja de cada mundo (los de `maqueta3d.py escena --hoja`)


def nombre(carpeta, t):
    return "%s_t%07.3f.png" % (carpeta, t)


def pedidos_escenas(m, salida, M3, mundo=None):
    """Los pedidos de la hoja de cada mundo (lo que dibujaba `escena --hoja`): 6 cuadros de cada tramo en salida/<tramo>/."""
    partes = TR.partir(m) if TR.es_tramos(m) else [({"id": "único", "mundo": "mundo", "desde": 0.0, "hasta": float(m.get("duracion_s", 0)), "off": 0.0}, m)]
    out = []
    for info, _ in partes:
        if mundo and info["mundo"] != mundo:
            continue
        a0, a1 = info["desde"], info["hasta"]
        out.append((os.path.join(salida, "%s" % info["id"]), [round(a0 + (a1 - a0) * u, 2) for u in ESCENA_U], True))
    return out


def _repartir(M3, f, origen, pedidos, seg, tramos):
    """Copia cada cuadro del lote a la carpeta de cada pedido y arma sus hojas, con los mismos nombres e impresiones de siempre."""
    carpeta = M3.carpeta_de(f)
    for salida, ts, hoja in pedidos:
        os.makedirs(salida, exist_ok=True)
        ts = sorted(set(round(float(t), 3) for t in ts))
        salidas = []
        for t in ts:
            dst = os.path.join(salida, nombre(carpeta, t))
            shutil.copyfile(origen[t], dst)
            salidas.append(dst)
        print("cuadros %s (%s%.1f s): %s" % (f, "tramos, " if tramos else "", seg, " ".join(salidas)))
        if hoja:
            h = os.path.join(salida, "hoja_%s.jpg" % carpeta)
            M3.hoja_de(salidas, h, 360 if len(salidas) > 3 else 540)
            print("hoja %s: %s  (en orden: %s s)" % (f, h, ", ".join("%g" % t for t in ts)))


def llave_tramo(sub, f, d, M3):
    """La huella de lo que el snapshot de un tramo recibe en el formato f: su proyecto de HyperFrames (con la versión de
    HyperFrames; scripts/maqueta_cache.huella_proyecto) y, en Blender, la huella de su placa (`huella_placa`). El proyecto
    de Blender se escribe con una foto fija: la lista de fotos (los cuadros pedidos) no es parte de lo que se dibuja."""
    proy = os.path.join(d, "_llave")
    blender = M3.motor_de(sub) == "blender"
    try:
        M3.escribir_proyecto(sub, f, proy, [0] if blender else None)
        return CA.huella_proyecto(proy, f, "cuadro", M3.huella_placa(sub, f) if blender else "")
    finally:
        shutil.rmtree(proy, ignore_errors=True)


def _mundo_de_tramo(M3, info, sub, f, ts, d, cache):
    """Los cuadros del mundo (con sus marcas) de UN tramo en sus segundos del video `ts`: de la caché o con un snapshot. → (rc, {t: png})."""
    os.makedirs(d, exist_ok=True)
    carpeta = M3.carpeta_de(f)
    locales = {t: round(t - info["off"], 3) for t in ts}
    llave = llave_tramo(sub, f, d, M3) if cache else None
    guardado = (lambda tl: os.path.join(cache, "%s_%s" % (llave[:24], nombre(carpeta, tl)))) if llave else None
    faltan = [t for t in ts if not (guardado and os.path.isfile(guardado(locales[t])))]
    if faltan:
        ruta = os.path.join(d, "maqueta.json")
        with open(ruta, "w", encoding="utf-8") as fh:
            json.dump(sub, fh, ensure_ascii=False)
        ns = argparse.Namespace(maqueta=ruta, t=[locales[t] for t in faltan], salida=d, formato=f if f in M3.ZONAS else "9:16", hoja=False,
                                pieza=f not in M3.ZONAS, lienzo=None if f in M3.ZONAS else f.replace(":", "x"), cmd="cuadro")
        if M3.cmd_cuadro(ns):
            return 1, {}, llave
        if guardado:
            os.makedirs(cache, exist_ok=True)
            for t in faltan:
                shutil.copyfile(os.path.join(d, nombre(carpeta, locales[t])), guardado(locales[t]))
    else:
        print("cuadros %s del tramo «%s»: los %d ya estaban (caché, huella %s)" % (f, info["id"], len(ts), llave[:10]))
    return 0, {t: (os.path.join(d, nombre(carpeta, locales[t])) if t in faltan else guardado(locales[t])) for t in ts}, llave


def lote_tramos(m, pedidos, formatos, M3, cache=None, paralelo=PARALELO):
    """Una maqueta con tramos: todos los `pedidos` [(salida, segundos, hoja)] de cada formato con UN snapshot por tramo (a
    la vez entre tramos) y uno de la capa por pedido (a la vez). `cache` = la carpeta de la caché de cuadros del mundo (por formato: el que llama
    la separa), o None. → 0 ok · 1 falla."""
    import concurrent.futures as CF
    fps = int(m.get("fps", 30))
    tmp = os.path.join(pedidos[0][0], "_tramos")
    partes = TR.partir(m)
    todos = sorted(set(round(float(t), 3) for _, ts, _ in pedidos for t in ts))
    for f in formatos:
        carpeta = M3.carpeta_de(f)
        t0 = time.time()
        por_tramo, cruces = {}, {}
        for t in todos:
            x = TR.cruce_en(partes, t)        # en un fundido se ven los DOS mundos: se dibuja el cuadro de cada uno y se mezclan
            if x:
                cruces[t] = (x[0], x[1], x[2][0]["n"], x[3][0]["n"])
            for info, sub in ([x[2], x[3]] if x else [TR.tramo_en(m, t)]):
                por_tramo.setdefault(info["n"], (info, sub, []))[2].append(t)
        trabajos = [(info, sub, ts, os.path.join(tmp, "tramo-%02d" % (n + 1))) for n, (info, sub, ts) in sorted(por_tramo.items())]
        with CF.ThreadPoolExecutor(max_workers=max(1, min(paralelo, len(trabajos)))) as pool:
            hechos = list(pool.map(lambda x: _mundo_de_tramo(M3, x[0], x[1], f, x[2], x[3], cache), trabajos))
        if any(h[0] for h in hechos):
            return 1
        de_tramo, llaves = {}, set()
        for (info, _, _, _), (_, pngs, llave) in zip(trabajos, hechos):
            llaves.add(llave)
            for t, png in pngs.items():
                de_tramo[(info["n"], t)] = png
        fotos = {}
        for (n, t), png in de_tramo.items():
            if t not in cruces:
                fotos[int(round(t * fps))] = png
        for t, (trans, avance, na, nb) in cruces.items():
            mez = os.path.join(tmp, "cruce_%s_t%07.3f.png" % (carpeta, t))
            if TR.mezclar(trans, avance, de_tramo[(na, t)], de_tramo[(nb, t)], mez):
                print("FALLA cuadro %s (tramos): no se pudo mezclar el cruce de %.2f s" % (f, t)); return 1
            fotos[int(round(t * fps))] = mez
        # la capa global en MODO PLACA, con cada cuadro del mundo como foto de la placa: UN snapshot POR PEDIDO (el
        # storyboard, la hoja de cada mundo), con SUS fotos y nada más, a la vez. Con todas las fotos en un solo proyecto
        # de la capa, 4 de 110 cuadros salían con unos píxeles a un nivel de distancia (PSNR > 100 dB): el navegador
        # compone distinto según cuántas fotos carga. Así cada cuadro sale IDÉNTICO al de antes
        def capa_de(k):
            ts = sorted(set(round(float(t), 3) for t in pedidos[k][1]))
            proy = os.path.join(tmp, "capa", carpeta, "p%02d" % k)
            shutil.rmtree(proy, ignore_errors=True)
            os.makedirs(proy, exist_ok=True)
            mias = {int(round(t * fps)): fotos[int(round(t * fps))] for t in ts}
            M3.escribir_proyecto(TR.capa_global(m), f, proy, sorted(mias), placa_externa=True)
            for nq, png in mias.items():
                shutil.copyfile(png, os.path.join(proy, "assets", "placa", "c_%05d.png" % nq))
            rc, o = _snapshot(M3, proy, ts, os.path.join(tmp, "_lote_%s_p%02d" % (carpeta, k)), carpeta)
            if rc:
                print("FALLA cuadro %s (tramos): hyperframes snapshot de la capa no sacó sus %d cuadros (ver %s)" % (f, len(ts), os.path.join(proy, "cuadro.log")))
            return rc, o
        with CF.ThreadPoolExecutor(max_workers=max(1, min(paralelo, len(pedidos)))) as pool:
            capas = list(pool.map(capa_de, range(len(pedidos))))
        if any(rc for rc, _ in capas):
            return 1
        for k, (_, o) in enumerate(capas):
            _repartir(M3, f, o, [pedidos[k]], time.time() - t0, True)
        if cache and os.path.isdir(cache):   # lo de tramos que esta maqueta ya no tiene se borra (la caché no crece con las vueltas)
            vivas = {k[:24] for k in llaves if k}
            for x in os.listdir(cache):
                if x.endswith(".png") and "_%s_t" % carpeta in x and x.split("_", 1)[0] not in vivas:
                    try:
                        os.remove(os.path.join(cache, x))
                    except OSError:
                        pass
    return 0


def _snapshot(M3, proy, tiempos, destino, carpeta):
    """UN `hyperframes snapshot` de `proy` en todos los `tiempos` → (rc, {t: png en `destino`})."""
    import re
    snap = os.path.abspath(os.path.join(proy, "_cuadros"))
    for intento in (1, 2):   # con la máquina cargada Chrome a veces no arranca en sus 30 s («did not finish starting»): una vez más
        shutil.rmtree(snap, ignore_errors=True)
        p, _ = M3.correr(M3.HF + ["snapshot", "--at", ",".join("%g" % t for t in tiempos), "--no-end", "--keep", "--browser-gpu", "--timeout", "120000", "-o", snap],
                         proy, os.path.join(proy, "cuadro.log"))
        if p.returncode == 0 or "did not finish starting" not in (p.stdout or "") + (p.stderr or ""):
            break
    pngs = sorted((x for x in os.listdir(snap) if x.endswith(".png")), key=lambda x: float(re.sub(r"[^0-9.]", "", x.rsplit("s.", 1)[0]) or 0)) if os.path.isdir(snap) else []
    if p.returncode != 0 or len(pngs) != len(tiempos):
        return 1, {}
    os.makedirs(destino, exist_ok=True)
    out = {}
    for t, png in zip(sorted(tiempos), pngs):
        out[t] = os.path.join(destino, nombre(carpeta, t))
        shutil.move(os.path.join(snap, png), out[t])
    return 0, out


def lote_unico(ruta, m, pedidos, formatos, M3):
    """Una maqueta de un solo mundo: UN `cuadro` con todos los segundos de todos los pedidos (el mundo y la capa son un
    solo proyecto) y el reparto. En Blender, un `cuadro` por pedido (sus fotos de la placa entran al proyecto: con todas
    juntas el navegador podría componer distinto; ver lote_tramos). → 0 | 1."""
    todos = sorted(set(round(float(t), 3) for _, ts, _ in pedidos for t in ts))
    tmp = os.path.join(pedidos[0][0], "_lote")
    if M3.motor_de(m) == "blender":
        for salida, ts, hoja in pedidos:
            ns = argparse.Namespace(maqueta=ruta, t=ts, salida=salida, formato=formatos[0] if len(formatos) == 1 else "ambos", hoja=hoja, cmd="cuadro", pieza=False, lienzo=None)
            if M3.cmd_cuadro(ns):
                return 1
        return 0
    for f in formatos:
        t0 = time.time()
        shutil.rmtree(tmp, ignore_errors=True)
        ns = argparse.Namespace(maqueta=ruta, t=todos, salida=tmp, formato=f, hoja=False, cmd="cuadro", pieza=False, lienzo=None)
        if M3.cmd_cuadro(ns):
            return 1
        _repartir(M3, f, {t: os.path.join(tmp, nombre(M3.carpeta_de(f), t)) for t in todos}, pedidos, time.time() - t0, False)
    shutil.rmtree(tmp, ignore_errors=True)
    return 0
