#!/usr/bin/env python3
"""Pruebas del esquema de captura para los videos largos de YouTube y la búsqueda de TikTok (m221; sin red ni Chrome):
formato short|largo, impresiones y CTR de la miniatura, curva_pct → curva por segundo, capítulos con su retención,
fuentes de tráfico normalizadas («Buscar» → buscar) y términos de búsqueda; una fuente desconocida rechaza la captura
y M17 marca lo que se sale de rango. Todo sobre una raíz temporal: no lee ni escribe memoria/. Exit 0 ok · 1 falla."""
import argparse
import contextlib
import io
import json
import os
import shutil
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import metricas as MT  # noqa: E402

F = []
TMP = tempfile.mkdtemp(prefix="metricas_largos_")
MT.RAIZ = TMP
MT.METRICAS = os.path.join(TMP, "memoria", "metricas.json")


def ok(cond, que):
    if not cond:
        F.append(que)


def callado(fn, *args):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
        r = fn(*args)
    return r, buf.getvalue()


def captura(nombre, datos):
    ruta = os.path.join(TMP, nombre)
    with open(ruta, "w", encoding="utf-8") as fh:
        json.dump(datos, fh, ensure_ascii=False)
    return ruta


# ---------- YouTube largo: formato, impresiones, CTR, curva_pct y capítulos ----------
yt = captura("captura_youtube.json", {"plataforma": "youtube", "fecha": "2026-11-20", "publicaciones": [
    {"post_id": "abc123", "url": "https://youtube.com/watch?v=abc123", "titulo": "El caso Rosenberg", "formato": "largo",
     "fecha_pub": "2026-11-19T09:00", "duracion_s": 600, "views": "1,2 mil", "impresiones": "15.4K", "ctr": "4.8%",
     "avg_s": 245, "viewed_pct": None, "trafico": {"Búsqueda de YouTube": "31.5%", "Videos sugeridos": 40.2, "Otros": "28.3%"},
     "curva_pct": [100, 80, 70, 64, 60, 58, 55, 52, 50, 47, 40],
     "capitulos": [{"t": 0, "titulo": "La pregunta", "retencion": "100%"}, {"t": 141.2, "titulo": "La caída", "retencion": 61.5},
                   {"t": 300, "titulo": "Lo que quedó", "retencion": 0.55}]},
    {"post_id": "sh1", "titulo": "Un Short", "formato": "Short", "duracion_s": 58, "views": 900, "viewed_pct": "71.2%",
     "trafico": {"Feed de Shorts": "92%", "Otros": "8%"}}]})
rc, salida = callado(MT.cmd_importar, argparse.Namespace(capturas=[yt], dry_run=False))
ok(rc == 0, "importar YouTube largo: rc=%s\n%s" % (rc, salida))
M = MT.cargar()
P = {x["id"]: x for x in M["publicaciones"]}
lg = P.get("youtube-abc123") or {}
s = (lg.get("snapshots") or [{}])[-1]
ok(lg.get("formato") == "largo" and P.get("youtube-sh1", {}).get("formato") == "short", "formato: %r" % lg.get("formato"))
ok(s.get("impresiones") == 15400 and s.get("ctr") == 0.048, "impresiones y ctr: %r %r" % (s.get("impresiones"), s.get("ctr")))
ok(s.get("trafico") == {"busqueda_youtube": 0.315, "sugeridos": 0.402, "otros": 0.283}, "trafico YouTube normalizado: %r" % s.get("trafico"))
c = lg.get("curva") or []
ok(len(c) == 601 and c[0] == 1.0 and c[60] == 0.8 and c[-1] == 0.4 and abs(c[30] - 0.9) < 1e-6,
   "curva_pct → curva por segundo (601 puntos, 1.0 → 0.4): %d puntos, %r" % (len(c), c[:2] + c[-1:]))
ok(s.get("hold", {}).get("60") == 0.8, "hold a 60 s desde la curva interpolada: %r" % s.get("hold"))
ok([(cp["t"], cp["titulo"], cp.get("retencion")) for cp in lg.get("capitulos") or []]
   == [(0.0, "La pregunta", 1.0), (141.2, "La caída", 0.615), (300.0, "Lo que quedó", 0.55)], "capítulos: %r" % lg.get("capitulos"))
ok(MT.revisar(M) == [], "M17 con el largo y el Short: %r" % MT.revisar(M))

# ---------- TikTok: el tráfico de «Buscar» y los términos de búsqueda ----------
tk = captura("captura_tiktok.json", {"plataforma": "tiktok", "fecha": "2026-11-20", "publicaciones": [
    {"post_id": "7400", "titulo": "Pollo Campero", "duracion_s": 150, "views": "12K", "curva": [1, 0.8, 0.7, 0.66],
     "trafico": {"Para ti": "81.4%", "Buscar": "12.1%", "Perfil personal": "4.5%", "Siguiendo": "<1%", "Sonido": "0.8%"},
     "busquedas": [{"termino": "pollo campero historia", "pct": "38.2%"}, {"termino": "  ", "pct": 5}, {"termino": "campero", "pct": 20}]}]})
rc, salida = callado(MT.cmd_importar, argparse.Namespace(capturas=[tk], dry_run=False))
ok(rc == 0, "importar TikTok con Buscar: rc=%s\n%s" % (rc, salida))
M = MT.cargar()
t = next(x for x in M["publicaciones"] if x["id"] == "tiktok-7400")["snapshots"][-1]
ok(t.get("trafico", {}).get("buscar") == 0.121 and t["trafico"].get("para_ti") == 0.814 and t["trafico"].get("perfil") == 0.045
   and t["trafico"].get("siguiendo") == 0.01, "trafico TikTok: %r" % t.get("trafico"))
ok(t.get("busquedas") == [{"termino": "pollo campero historia", "pct": 0.382}, {"termino": "campero", "pct": 0.2}],
   "busquedas (sin términos vacíos, pct en 0–1): %r" % t.get("busquedas"))
ok(MT.revisar(M) == [], "M17 con la búsqueda de TikTok: %r" % MT.revisar(M))

# ---------- negativos: la captura con una fuente desconocida no entra; M17 marca lo que se sale ----------
antes = json.dumps(MT.cargar(), sort_keys=True)
mala = captura("captura_mala.json", {"plataforma": "tiktok", "fecha": "2026-11-21", "publicaciones": [
    {"post_id": "7401", "titulo": "x", "trafico": {"Telepatía": "50%"}}]})
rc, salida = callado(MT.cmd_importar, argparse.Namespace(capturas=[mala], dry_run=False))
ok(rc == 2 and "Telepatía" in salida and json.dumps(MT.cargar(), sort_keys=True) == antes,
   "una fuente de tráfico desconocida rechaza la captura sin escribir: rc=%s\n%s" % (rc, salida))


def m17(mut):
    M2 = json.loads(antes)
    x = next(p for p in M2["publicaciones"] if p["id"] == "youtube-abc123")
    mut(x)
    return " | ".join(MT.revisar(M2))


ok("formato" in m17(lambda x: x.update(formato="reel")), "M17: formato desconocido")
ok("capitulos" in m17(lambda x: x["capitulos"].reverse()), "M17: capítulos fuera de orden")
ok("capitulos" in m17(lambda x: x["capitulos"][0].update(t=5)), "M17: el primer capítulo no empieza en 0")
ok("después del final" in m17(lambda x: x["capitulos"].append({"t": 700, "titulo": "z"})), "M17: capítulo después del final")
ok("ctr" in m17(lambda x: x["snapshots"][-1].update(ctr=4.8)), "M17: ctr fuera de 0–1")
ok("fuente desconocida" in m17(lambda x: x["snapshots"][-1]["trafico"].update(telepatia=0.1)), "M17: fuente de tráfico desconocida")
ok("suma" in m17(lambda x: x["snapshots"][-1]["trafico"].update(otros=0.9)), "M17: el tráfico suma más de 100 %")
M3 = json.loads(antes)
next(p for p in M3["publicaciones"] if p["id"] == "tiktok-7400").update(formato="largo")
ok("formato" in " | ".join(MT.revisar(M3)), "M17: formato solo en YouTube")

shutil.rmtree(TMP, ignore_errors=True)
for x in F:
    print("FALLA", x)
print("[métricas · largos de YouTube y búsqueda de TikTok] %s" % ("ok" if not F else "%d fallas" % len(F)))
sys.exit(1 if F else 0)
