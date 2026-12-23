#!/usr/bin/env python3
"""El tablero local (scripts/tablero.py) sobre una COPIA de los registros: los estados derivados, cada cambio en
memoria/publicacion.json, deshacer, la agenda que lo refleja (y el plan que respeta las fechas), el gate M25 y el servidor
(solo local, Range, nada fuera de las entregas). Los registros reales no se tocan.

Uso: python3 scripts/pruebas/tablero.py · exit 0 ok · 1 falla
"""
import datetime
import http.client
import json
import os
import shutil
import sys
import tempfile
import threading

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
sys.path.insert(0, os.path.join(RAIZ, "scripts", "hooks"))
import agenda as AG  # noqa: E402
import escritores  # noqa: E402
import tablero as T  # noqa: E402

F = []
TMP = tempfile.mkdtemp(prefix="tablero_")
HOY = datetime.date.today()
dia = lambda n: (HOY + datetime.timedelta(days=n)).isoformat()   # noqa: E731


def ok(cond, que):
    if not cond:
        F.append(que)


def falla(f, que, *a, **k):
    try:
        f(*a, **k)
        F.append("no falló: " + que)
    except T.Error:
        pass


def escribir(ruta, obj):
    os.makedirs(os.path.dirname(os.path.join(TMP, ruta)), exist_ok=True)
    with open(os.path.join(TMP, ruta), "w", encoding="utf-8") as fh:
        json.dump(obj, fh, ensure_ascii=False)


def entrega(ruta, redes=("TikTok", "Instagram Reels", "Facebook Reels", "YouTube Shorts")):
    os.makedirs(os.path.join(TMP, ruta), exist_ok=True)
    with open(os.path.join(TMP, ruta, "caption.md"), "w", encoding="utf-8") as fh:
        fh.write("# Texto\n\n**Si lo tecleas**:\n```\nTítulo de %s\n```\n" % os.path.basename(ruta)
                 + "".join("\n## %s\n```\nUno para %s\n\nDos\n```\n" % (r, r) for r in redes))
    with open(os.path.join(TMP, ruta, "video.mp4"), "wb") as fh:
        fh.write(bytes(range(256)) * 4)


def pz(pid):
    return next(p for p in T.piezas() if p["id"] == pid)


def guardado(pid):
    return next((e for e in T.cargar()["piezas"] if e["id"] == pid), None)


try:
    H = [{"id": "h%d" % n, "slug": "h%d" % n, "tema": "Tema número %s" % w, "fecha": dia(-3), "ruta": "historias/2026-01-0%d-h%d" % (n, n), "estado": "listo",
          "duracion_s": 90} for n, w in ((1, "volcanes"), (2, "ferrocarril"), (3, "azucareros"), (4, "bibliotecas"))]
    for x in H:
        entrega(x["ruta"])
    escribir("memoria/historias.json", {"historias": H})
    escribir("memoria/videos3d.json", {"videos3d": [{"id": "video3d-a", "slug": "a", "tema": "Pirámides", "fecha": dia(-2), "ruta": "videos3d/2026-01-01-a", "estado": "listo"}]})
    entrega("videos3d/2026-01-01-a")
    escribir("memoria/metricas.json", {"publicaciones": [
        {"id": "tiktok-1", "plataforma": "tiktok", "url": "https://x.test/1", "fecha_pub": dia(-2) + "T10:00", "pieza": {"flujo": "historia", "id": "h1"},
         "snapshots": [{"fecha": dia(-1), "views": 50}]}]})
    escribir("series/2026-12-08-s/serie.json", {"slug": "s", "tema": "Serie", "fecha": "2026-12-08", "carpeta": "series/2026-12-08-s", "partes": [
        {"n": 1, "titulo": "Uno", "estado": "entregada", "ruta": "series/2026-12-08-s/parte-1"}, {"n": 2, "titulo": "Dos", "estado": "plan"}]})
    entrega("series/2026-12-08-s/parte-1", ("TikTok", "Instagram Reels", "Facebook Reels"))
    escribir("sesiones/historia-nueva/historia.json", {"slug": "nueva", "tema": "Nueva"})
    escribir("sesiones/historia-h2/historia.json", {"slug": "h2", "tema": "ya entregada"})
    T.configurar(TMP)

    # --- estados y captions
    ok(pz("h1")["estado"] == "en_parte" and pz("h1")["redes"]["tiktok"]["fuente"] == "medido", "h1 medida en TikTok: en_parte")
    ok(pz("h2")["estado"] == "listo", "h2 listo")
    ok(list(pz("s-parte-1")["redes"]) == ["tiktok", "instagram", "facebook"], "una parte de serie nueva no ofrece YouTube")
    ok(any("Espera" in a for a in pz("s-parte-1")["avisos"]), "la parte 1 avisa que la 2 no tiene guion (AG5)")
    E = T.estado()
    ok({x["id"] for x in E["produccion"]} == {"historia-nueva", "s-parte-2"}, "en producción: %s" % E["produccion"])
    p = next(x for x in E["piezas"] if x["id"] == "h2")
    ok(p["titulo"] == "Título de 2026-01-02-h2" and p["captions"]["tiktok"] == "Uno para TikTok\n\nDos", "título y caption con su renglón en blanco: %r" % p["captions"])

    # --- cambios, uno por uno, mirando el archivo
    t = T.mover([("historia", "h2")], "programado", dia(1), "18:30")
    ok(guardado("h2")["fecha"] == dia(1) and guardado("h2")["hora"] == "18:30" and pz("h2")["estado"] == "programado", "programar")
    T.deshacer(t)
    ok(guardado("h2") is None and pz("h2")["estado"] == "listo", "deshacer deja el archivo sin la entrada")
    falla(T.deshacer, "deshacer dos veces", t)
    T.mover([("historia", "h2"), ("historia", "h3")], "publicado", sin_fecha=True)
    ok(pz("h3")["estado"] == "publicado" and guardado("h3")["redes"]["tiktok"] == {"estado": "publicado", "fecha": None, "url": None}, "publicado en lote, sin fecha")
    T.mover([("historia", "h3")], "listo")
    ok(guardado("h3") is None, "volver a listo limpia")
    T.mover([("historia", "h1")], "cerrado")
    ok(pz("h1")["estado"] == "publicado" and guardado("h1")["redes"]["youtube"]["estado"] == "no_va", "cerrar: lo que falta no va")
    T.marcar_red("historia", "h1", "youtube", "publicado", dia(-1), "https://youtu.be/x")
    ok(guardado("h1")["redes"]["youtube"]["url"] == "https://youtu.be/x", "red con enlace")
    T.mover([("video3d", "video3d-a")], "no_publicar")
    ok(pz("video3d-a")["estado"] == "no_publicar", "no se publica")
    T.anotar("historia", "h4", "ojo")
    ok(guardado("h4")["nota"] == "ojo" and pz("h4")["estado"] == "listo", "la nota no cambia el estado")

    # --- lo que no se puede
    antes = open(T.registro(), encoding="utf-8").read()
    falla(T.mover, "listo con una red medida", [("historia", "h1")], "listo")
    falla(T.mover, "programar en el pasado", [("historia", "h4")], "programado", dia(-1))
    falla(T.mover, "programar sin fecha", [("historia", "h4")], "programado")
    falla(T.mover, "fecha imposible", [("historia", "h4")], "programado", "2027-02-31")
    falla(T.mover, "publicado mañana", [("historia", "h4")], "publicado", dia(1))
    falla(T.mover, "columna derivada", [("historia", "h4")], "en_parte")
    falla(T.mover, "un lote con una pieza que no existe", [("historia", "h4"), ("historia", "zz")], "no_publicar")
    falla(T.marcar_red, "desmarcar lo medido", "historia", "h1", "tiktok", "pendiente")
    falla(T.marcar_red, "YouTube en una parte de serie", "serie", "s-parte-1", "youtube", "publicado")
    falla(T.marcar_red, "enlace javascript:", "historia", "h4", "tiktok", "publicado", None, "javascript:alert(1)")
    ok(open(T.registro(), encoding="utf-8").read() == antes, "un cambio rechazado no toca el archivo")

    # --- M25
    ok(T.revisar() == [], "M25 en 0: %s" % T.revisar())
    P = T.cargar()
    P["piezas"] += [dict(P["piezas"][0]), {"flujo": "historia", "id": "zz", "estado": "listo", "fecha": "ayer", "hora": "25:00", "redes": {"myspace": {}}}]
    escribir("memoria/publicacion.json", P)
    malas = " | ".join(T.revisar())
    ok(all(x in malas for x in ("dos veces", "no es una pieza", "estado 'listo'", "fecha 'ayer'", "hora '25:00'", "myspace")), "M25 negativos: %s" % malas)
    escribir("memoria/publicacion.json", json.loads(antes))

    # --- la agenda lo refleja y su plan lo respeta
    lunes = HOY - datetime.timedelta(days=HOY.weekday())
    esp = lambda d, x: dict(AG.con_pieza(AG.espacio(d, "A", "historia"), {"flujo": "historia", "id": x, "ruta": "historias/" + x, "tema": x}))   # noqa: E731
    dom = lunes + datetime.timedelta(days=6)
    ruta_ag = "agenda/%s/agenda.json" % AG.semana_iso(HOY)
    escribir(ruta_ag, {"version": 2, "semana": AG.semana_iso(HOY), "desde": HOY.isoformat(), "hasta": dom.isoformat(), "generado": HOY.isoformat(), "espacios": [esp(dom, "h4")]})
    leer_ag = lambda: json.load(open(os.path.join(TMP, ruta_ag), encoding="utf-8"))   # noqa: E731
    ok(pz("h4")["estado"] == "programado" and pz("h4")["fecha_de"] == "agenda", "un espacio de la agenda cuenta como fecha")
    t = T.mover([("historia", "h4")], "listo")
    ok(leer_ag()["espacios"] == [] and pz("h4")["estado"] == "listo", "volver a listo suelta su espacio")
    T.deshacer(t)
    ok(len(leer_ag()["espacios"]) == 1 and pz("h4")["fecha_de"] == "agenda", "deshacer repone el espacio")
    T.marcar_red("historia", "h4", "tiktok", "publicado")
    ok(list(leer_ag()["espacios"][0]["publicado"]) == ["tiktok"] and leer_ag()["espacios"][0]["estado"] == "producido", "una red publicada llega a la agenda")
    T.mover([("historia", "h4")], "publicado")
    ok(leer_ag()["espacios"][0]["estado"] == "publicado", "todas publicadas: espacio publicado")
    os.remove(os.path.join(TMP, ruta_ag))
    desde = lunes + datetime.timedelta(days=7)
    jueves = (desde + datetime.timedelta(days=3)).isoformat()
    T.mover([("historia", "h3")], "programado", jueves, "11:15")
    A = AG.armar(desde, os.path.join(TMP, "memoria"))
    s = next((x for x in A["espacios"] if (x.get("pieza") or {}).get("id") == "h3"), {})
    ok((s.get("fecha"), s.get("hora"), s.get("programado")) == (jueves, "11:15", True), "el plan pone h3 el día elegido: %s" % s)
    ids = [x["pieza"]["id"] for x in A["espacios"] if x.get("pieza")]
    ok(ids.count("h3") == 1 and not {"h1", "h2", "h4", "video3d-a"} & set(ids), "el plan no repite lo publicado ni lo omitido: %s" % ids)
    T.mover([("historia", "h2")], "listo")
    T.mover([("historia", "h2")], "programado", jueves, "20:00")
    A = AG.armar(desde, os.path.join(TMP, "memoria"), A)
    ok([x["id"] for x in A.get("programadas_fuera") or []] == ["h2"], "dos en el mismo espacio: la segunda se avisa: %s" % A.get("programadas_fuera"))

    # --- el servidor
    srv = T.Servidor(("127.0.0.1", 0), T.Manejador)
    puerto = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()

    def pedir(metodo, ruta, cuerpo=None, **cab):
        c = http.client.HTTPConnection("127.0.0.1", puerto, timeout=10)
        c.request(metodo, ruta, json.dumps(cuerpo) if cuerpo is not None else None, {k.replace("_", "-"): v for k, v in cab.items()})
        r = c.getresponse()
        return r.status, r.read(), dict(r.getheaders())
    J = {"Content_Type": "application/json"}
    ok(all(pedir("GET", r)[0] == 200 for r in ("/", "/tablero.css", "/tablero.js", "/api/estado", "/api/version", "/fuentes/archivo-var.woff2")), "la página y la API responden")
    s, b, h = pedir("GET", "/media/historia/h2/video.mp4", Range="bytes=10-19")
    ok(s == 206 and b == bytes(range(10, 20)) and h["Content-Range"] == "bytes 10-19/1024", "Range: %s %s" % (s, h))
    ok(pedir("GET", "/media/historia/h2/video.mp4", Range="bytes=-4")[1] == bytes(range(252, 256)), "Range del final")
    ok(pedir("GET", "/media/historia/h2/video.mp4", Range="bytes=5000-")[0] == 416, "Range fuera del archivo")
    ok(all(pedir("GET", r)[0] == 404 for r in ("/media/historia/h2/..%2F..%2Fmemoria%2Fhistorias.json", "/media/historia/h2/guion.json", "/media/historia/zz/video.mp4",
                                               "/fuentes/..%2Ftokens.json", "/memoria/historias.json")), "nada fuera de las entregas")
    ok(pedir("GET", "/api/estado", Host="malo.test")[0] == 403, "un Host ajeno no entra")
    m = {"piezas": [{"flujo": "historia", "id": "h2"}], "a": "no_publicar"}
    ok(pedir("POST", "/api/mover", m, Origin="https://malo.test", **J)[0] == 403 and pedir("POST", "/api/mover", m, Content_Type="text/plain")[0] == 403, "otra web no escribe")
    s, b, _ = pedir("POST", "/api/mover", m, Origin="http://127.0.0.1:%d" % puerto, **J)
    ok(s == 200 and guardado("h2")["estado"] == "omitida", "la página sí")
    ok(pedir("POST", "/api/deshacer", {"token": json.loads(b)["deshacer"]}, **J)[0] == 200 and guardado("h2")["fecha"] == jueves, "deshacer desde la página")
    ok(pedir("POST", "/api/mover", {"a": "listo"}, **J)[0] == 400 and pedir("POST", "/api/mover", [], **J)[0] == 400, "petición mal formada: 400")
    srv.shutdown()

    m = escritores.motivo(os.path.join(RAIZ, "memoria", "publicacion.json"), RAIZ) or ""
    ok("scripts/tablero.py" in m, "el hook nombra a tablero.py: %s" % m[:90])
finally:
    shutil.rmtree(TMP, ignore_errors=True)

for x in F:
    print("FALLA", x)
print("[pruebas/tablero] %s" % ("ok" if not F else "%d fallas" % len(F)))
sys.exit(1 if F else 0)
