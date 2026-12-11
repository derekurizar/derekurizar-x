#!/usr/bin/env python3
"""Pruebas de m863 (/analyze-improve, 2026-12-11; sin red ni Chrome, sobre una raíz temporal): `vincular` no liga solo por
duración y fecha, el caption.md de la entrega decide y alarga la ventana, `--fijar` admite varios pares, «La Parte 1
está fijada en mi perfil» no es el número de la parte; AN7 compara cada título con el bloque de SU plataforma y avisa de
un título que es una fecha, de una palabra cambiada y de dos publicaciones de la misma parte; `rendimiento --por
modo3d|estilo3d|formato3d`; `alinear` lee la cámara de los tramos y usa la versión publicada (`_version_larga/`); los
nombres de tráfico de YouTube Studio de diciembre de 2026. Exit 0 ok · 1 falla."""
import argparse
import contextlib
import io
import os
import shutil
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import metricas as MT  # noqa: E402

F = []
TMP = tempfile.mkdtemp(prefix="metricas_vinculo_")
MT.RAIZ = TMP
MT.METRICAS = os.path.join(TMP, "memoria", "metricas.json")


def ok(cond, que):
    if not cond:
        F.append(que)


def poner(ruta, datos):
    MT.escribir(os.path.join(TMP, ruta), datos)


def texto(ruta, t):
    os.makedirs(os.path.dirname(os.path.join(TMP, ruta)), exist_ok=True)
    with open(os.path.join(TMP, ruta), "w", encoding="utf-8") as fh:
        fh.write(t)


def callado(fn, *args):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
        r = fn(*args)
    return r, buf.getvalue()


def caption(tiktok, instagram, facebook, youtube):
    return ("# Texto para publicar\n\n## TikTok\n```\n%s\n```\n\n## Instagram Reels (y feed con video_4x5.mp4)\n```\n%s\n```\n\n"
            "## Facebook Reels (y feed con video_4x5.mp4)\n```\n%s\n```\n\n## YouTube Shorts\nTítulo y descripción.\n```\n%s\n```\n"
            % (tiktok, instagram, facebook, youtube))


def pub(post_id, titulo, fecha_pub, dur, views=1000, **kw):
    return dict({"post_id": post_id, "titulo": titulo, "fecha_pub": fecha_pub, "duracion_s": dur, "views": views}, **kw)


# ---------- registros: una historia, una serie de 6 partes (2 entregadas) y tres /video-3d ----------
H = "historias/2026-11-17-el-banco"
poner("memoria/historias.json", {"historias": [
    {"id": "2026-11-17-el-banco", "slug": "el-banco", "tema": "Banco Industrial", "fecha": "2026-11-17", "ruta": H, "duracion_s": 153.9,
     "frases": {"familia": "misterio", "visual": "foto"}}]})
texto(H + "/caption.md", caption("Banco Industrial abrió en 1968 para darle crédito a la industria. Hoy es otra cosa.",
                                 "La historia de un banco de industriales.\n\nEmpezó en 1968.",
                                 "Quezalteca no: esta es la historia de un banco que nació para las fábricas.",
                                 "Banco Industrial: de los industriales a Centroamérica #Shorts\n\nDescripción."))
poner(H + "/guion.json", {"escenas": [{"n": 1, "tipo": "gancho", "dur": 6, "voz": "Un banco hizo lo que ninguno hacía."}]})
poner("memoria/series.json", {"series": [
    {"id": "2026-11-18-el-golpe", "slug": "el-golpe", "tema": "el golpe de 1954", "motor": "historia", "fecha": "2026-11-18",
     "carpeta": "series/2026-11-18-el-golpe", "n_partes": 6, "estado": "en curso", "partes": [
         {"n": k, "titulo": t, "estado": "entregada", "ruta": "series/2026-11-18-el-golpe/parte-%d" % k, "duracion_s": d}
         for k, t, d in ((5, "El tren que volvió", 145.9), (6, "La renuncia", 155.7))] + [{"n": k, "titulo": "x", "estado": "guion"} for k in (1, 2, 3, 4)]}]})
for k in (5, 6):
    poner("series/2026-11-18-el-golpe/parte-%d/guion.json" % k, {"escenas": [{"n": 1, "tipo": "gancho", "dur": 6, "voz": "La voz."}]})
    texto("series/2026-11-18-el-golpe/parte-%d/caption.md" % k, caption(
        "Serie · Parte %d de 6: el golpe\n¿Llegaste por aquí? La Parte 1 está fijada en mi perfil." % k, "Serie · Parte %d de 6: el golpe" % k,
        "Serie · Parte %d de 6: el golpe" % k, "El golpe de 1954 en Guatemala (%d/6) #Shorts" % k))
V = "videos3d/2026-11-29-puente"
poner("memoria/videos3d.json", {"videos3d": [
    {"id": "video3d-puente", "slug": "puente", "tema": "Debajo del Puente Belice: el asentamiento", "fecha": "2026-11-29", "ruta": V,
     "duracion_s": 99.8, "estilo": "noche", "gancho": {"familia": "contraste"}},
    {"id": "video3d-tiembla", "slug": "tiembla", "tema": "¿Por qué tiembla tanto en Guatemala?", "fecha": "2026-11-24",
     "ruta": "videos3d/2026-11-24-tiembla", "duracion_s": 98.8, "estilo": "noche", "gancho": {"familia": "caida"}},
    {"id": "video3d-pueblo", "slug": "pueblo", "tema": "Si Guatemala fuera un pueblo de 100: la pobreza", "fecha": "2026-11-20", "modo": "pueblo",
     "ruta": "videos3d/2026-11-20-pueblo", "duracion_s": 50.7, "estilo": "dia", "gancho": {"familia": "escala"}},
    {"id": "video3d-capital", "slug": "capital", "tema": "1776: el trazo de la Nueva Guatemala", "fecha": "2026-12-06",
     "ruta": "videos3d/2026-12-06-capital", "duracion_s": 177.2, "estilo": "contorno", "gancho": {"familia": "caida"}}]})
texto(V + "/caption.md", caption("Puente Belice, zona 6: arriba el tráfico, abajo un barrio.", "Arriba pasan los carros; abajo vive un barrio.",
                                 "Debajo del Puente Belice vive un barrio.", "El barrio bajo el Puente Belice #shorts"))
texto("videos3d/2026-11-24-tiembla/caption.md", caption("Sismos en Guatemala: en 2025 el INSIVUMEH registró 11,811, unos 32 al día.",
                                                        "¿Por qué tiembla tanto en Guatemala?", "Tres placas se juntan aquí.", "¿Por qué tiembla tanto? #shorts"))
poner("videos3d/2026-12-06-capital/guion.json", {"escenas": [{"n": 1, "tipo": "gancho", "texto": "Corta uno."}, {"n": 2, "tipo": "cierre", "texto": "Corta dos."}]})
poner("videos3d/2026-12-06-capital/maqueta.json", {"duracion_s": 177.2, "tramos": [
    {"id": "a", "desde": 0, "hasta": 177.2, "camara": [{"t": 0.0}, {"t": 2.0}, {"t": 100.0}],
     "eventos": [{"t": 1.0, "tipo": "resaltar"}, {"t": 2.5, "tipo": "resaltar"}, {"t": 120.0, "tipo": "trazo"}]}]})
poner("videos3d/2026-12-06-capital/tiempos.json", {"real": True, "total_s": 177.2, "escenas": [{"n": 1, "off": 0.0, "dur": 5.0}, {"n": 2, "off": 5.0, "dur": 172.2}]})
LARGA = "sesiones/video3d-capital/_version_larga"
poner(LARGA + "/guion.json", {"escenas": [{"n": 1, "tipo": "gancho", "texto": "Larga uno."}, {"n": 2, "tipo": "toma", "texto": "Larga dos."},
                                          {"n": 3, "tipo": "cierre", "texto": "Larga tres."}]})
poner(LARGA + "/maqueta.json", {"duracion_s": 236.5, "tramos": [{"id": "a", "desde": 0, "hasta": 236.5, "camara": [{"t": 0.0}], "eventos": []}]})
poner(LARGA + "/tiempos.json", {"real": True, "total_s": 236.5, "escenas": [{"n": 1, "off": 0.0, "dur": 4.0}, {"n": 2, "off": 4.0, "dur": 200.0},
                                                                         {"n": 3, "off": 204.0, "dur": 32.5}]})
poner("memoria/youtube.json", {"videos": [
    {"id": "youtube-el-golpe", "slug": "el-golpe", "tema": "el golpe de 1954", "carpeta": "series/2026-11-18-el-golpe/youtube", "fecha": "2026-11-20",
     "duracion_s": 558.2, "titulo": "El golpe de 1954: cómo cayó un gobierno y quién perdió su dinero", "capitulos": [{"numero": 1, "titulo": "Uno", "t": 0.0}]}]})

# ---------- el número de parte: la frase fija del caption no cuenta ----------
for t, de, n in (("El golpe (5/6) #Shorts La historia. ¿Llegaste por aquí? La Parte 1 está fijada en mi perfil.", 6, 5),
                 ("Alfombras · Parte 2 de 3 Empieza por la Parte 1, fijada en mi perfil. El boceto", 3, 2),
                 ("¿Llegaste por aquí? La Parte 1 está fijada en mi perfil.", 6, None), ("Serie · Parte 1 de 6: el golpe", 6, 1)):
    ok(MT.parte_del_titulo(t, de) == n, "parte_del_titulo(%r) = %r (se esperaba %r)" % (t[:40], MT.parte_del_titulo(t, de), n))

# ---------- importar y vincular ----------
CURVA = [1.0, 0.8, 0.7, 0.6, 0.55, 0.5, 0.48, 0.45, 0.42, 0.4, 0.38, 0.36]
poner("capturas/tiktok.json", {"plataforma": "tiktok", "fecha": "2026-12-11", "publicaciones": [
    # una historia publicada 7 días después de entregada: antes caía, por duración, en la parte 6 de la serie (155.7 s)
    pub("t1", "Banco Industrial abrió en 1968 para darle crédito a la industria. Hoy es otra cosa. #Guatemala", "2026-11-24T16:00", 153, curva=CURVA),
    # mismo día y duración que el puente, sin una palabra en común: la pieza es la de los sismos (su caption), 5 días antes
    pub("t2", "Sismos en Guatemala: en 2025 el INSIVUMEH registró 11,811, unos 32 al día. #sismos", "2026-11-29T09:00", 98, curva=CURVA),
    pub("t3", "Puente Belice, zona 6: arriba el tráfico, abajo un barrio.", "2026-11-30T09:00", 99, curva=CURVA),
    # nada en común con ninguna pieza: aunque la duración y la fecha casen con el pueblo, queda pendiente
    pub("t4", "Un video cualquiera de otra cosa", "2026-11-20T09:00", 50.7),
    pub("t5", "Serie · Parte 5 de 6: el golpe ¿Llegaste por aquí? La Parte 1 está fijada en mi perfil.", "2026-11-25T09:00", 146, curva=CURVA),
    pub("t6", "Ciudad de Guatemala: la nueva capital empezó bajo un rancho de paja (el trazo de 1776)", "2026-12-08T09:00", 236, curva=[1.0] + [0.5] * 236)]})
poner("capturas/facebook.json", {"plataforma": "facebook", "fecha": "2026-12-11", "publicaciones": [
    # Facebook, tres semanas después y sin duración: solo el caption dice de qué pieza es
    pub("202612081000", "Quezalteca no: esta es la historia de un banco que nació para las fábricas. Más texto.", "2026-12-08T10:00", None)]})
poner("capturas/youtube.json", {"plataforma": "youtube", "fecha": "2026-12-11", "publicaciones": [
    pub("y1", "13 November 2026", "2026-11-25", 146, formato="short"),
    pub("y2", "El golpe de 1954 en Guatemala (5/6) #Shorts", "2026-11-25", 146, formato="short"),
    pub("y3", "El golpe de 1954 en Guatemala (5/6) #Shorts", "2026-11-26", 147, formato="short"),
    pub("y4", "El golpe de 1954: cómo cayó un gobierno y quién perdió su dinerovideo", "2026-11-21", 558, formato="largo",
        trafico={"Funciones de exploración": "70,3 %", "Vídeos sugeridos": "26.2%", "Páginas de canal": "1%", "Directa o desconocida": "1,0 %",
                 "Sitios o aplicaciones externos": "0.2%", "Otros": "0.8%"})]})
a = argparse.Namespace(capturas=[os.path.join(TMP, "capturas", x + ".json") for x in ("tiktok", "facebook", "youtube")], dry_run=False)
rc, sal = callado(MT.cmd_importar, a)
ok(rc == 0 and len(MT.cargar()["publicaciones"]) == 11, "importar: no entraron las 11 publicaciones (%s) %s" % (rc, sal[-200:]))
y4 = next(x for x in MT.cargar()["publicaciones"] if x["id"] == "youtube-y4")
ok(y4["snapshots"][-1].get("trafico") == {"navegacion": 0.703, "sugeridos": 0.262, "canal": 0.01, "directo": 0.01, "externas": 0.002, "otros": 0.008},
   "tráfico: los nombres de YouTube Studio de 2026-12 no se normalizan: %s" % y4["snapshots"][-1].get("trafico"))
rc, sal = callado(MT.cmd_vincular, argparse.Namespace(fijar=None, ajena=None, dry_run=False))
M = MT.cargar()
Vn = {x["id"]: (x["vinculo"], (x.get("pieza") or {}).get("id")) for x in M["publicaciones"]}
for pid, esp in (("tiktok-t1", ("auto", "2026-11-17-el-banco")), ("tiktok-t2", ("auto", "video3d-tiembla")), ("tiktok-t3", ("auto", "video3d-puente")),
                 ("tiktok-t4", ("pendiente", None)), ("tiktok-t5", ("auto", "el-golpe-parte-5")), ("tiktok-t6", ("auto", "video3d-capital")),
                 ("facebook-202612081000", ("auto", "2026-11-17-el-banco")), ("youtube-y1", ("pendiente", None)),
                 ("youtube-y2", ("auto", "el-golpe-parte-5")), ("youtube-y3", ("auto", "el-golpe-parte-5")), ("youtube-y4", ("auto", "youtube-el-golpe"))):
    ok(Vn[pid] == esp, "vincular %s: %s (se esperaba %s)" % (pid, Vn[pid], esp))
t4 = next(x for x in M["publicaciones"] if x["id"] == "tiktok-t4")
ok(any("solo por duración y fecha" in c for c in t4.get("candidatos") or []), "vincular: la pendiente no dice que su candidata solo casa por duración y fecha: %s" % t4.get("candidatos"))
ps = MT.piezas()
banco = MT.pieza_por("historia:2026-11-17-el-banco", ps)
ok(MT.evidencia({"titulo": "Un video cualquiera"}, banco) is False and MT.evidencia({"titulo": "El banco de los industriales"}, banco) is True,
   "evidencia: una palabra de contenido en común basta; ninguna, no")
ok(MT.puntaje({"titulo": "Otra cosa distinta por completo", "fecha_pub": "2026-12-08", "duracion_s": 153.9}, banco) == -1,
   "puntaje: sin caption, tres semanas después queda fuera de la ventana de %d días" % MT.VENTANA_DIAS[1])
ok(MT.puntaje({"titulo": "Banco de otra cosa", "fecha_pub": "2026-11-28", "duracion_s": 153.9}, banco)
   == MT.puntaje({"titulo": "Banco de otra cosa", "fecha_pub": "2026-11-23", "duracion_s": 153.9}, banco), "puntaje: pasado el piso de 6 días la fecha ya no resta")

# --fijar con varios pares; un par malo no escribe ninguno
rc, _ = callado(MT.cmd_vincular, argparse.Namespace(fijar=[["tiktok-t4", "video3d:video3d-pueblo"], ["youtube-y1", "serie:no-existe"]], ajena=None, dry_run=False))
ok(rc == 2 and next(x for x in MT.cargar()["publicaciones"] if x["id"] == "tiktok-t4")["vinculo"] == "pendiente", "--fijar: un par malo dejó escrito el otro")
rc, _ = callado(MT.cmd_vincular, argparse.Namespace(fijar=[["tiktok-t4", "video3d:video3d-pueblo"], ["youtube-y1", "serie:el-golpe-parte-6"]], ajena=None, dry_run=False))
M = MT.cargar()
Vn = {x["id"]: (x["vinculo"], (x.get("pieza") or {}).get("id")) for x in M["publicaciones"]}
ok(rc == 0 and Vn["tiktok-t4"] == ("manual", "video3d-pueblo") and Vn["youtube-y1"] == ("manual", "el-golpe-parte-6"), "--fijar con dos pares: %s" % rc)
rc, _ = callado(MT.cmd_vincular, argparse.Namespace(fijar=["tiktok-t4", "video3d:video3d-pueblo"], ajena=None, dry_run=False))
ok(rc == 0, "--fijar con un solo par (la forma de antes)")

# ---------- AN7 ----------
Hs, _ = MT.diagnosticar(M)
an7 = [h for h in Hs if h["codigo"] == "AN7"]
ev = " | ".join("%s: %s" % (h["pieza"], h["evidencia"]) for h in an7)
ok(any(h["pieza"] == "serie:el-golpe-parte-6" and "es una fecha" in h["evidencia"] and "13 November 2026" in h["evidencia"] for h in an7), "AN7: no avisa del título que es una fecha: %s" % ev)
ok(any(h["pieza"] == "youtube:youtube-el-golpe" and "dinerovideo" in h["evidencia"] and "«dinero»" in h["evidencia"] for h in an7), "AN7: no ve «dinerovideo» en el largo: %s" % ev)
ok(any(h["pieza"] == "serie:el-golpe-parte-5" and "2 publicaciones ligadas a esta parte" in h["evidencia"] and "youtube" in h["evidencia"] for h in an7),
   "AN7: no avisa de dos Shorts ligados a la misma parte: %s" % ev)
ok(not any(h["pieza"] in ("historia:2026-11-17-el-banco", "video3d:video3d-puente", "video3d:video3d-tiembla") for h in an7),
   "AN7: un título copiado del bloque de su plataforma (distinto del de las otras) no es una errata ni «a mano»: %s" % ev)
B = MT.bloques_caption(caption("uno", "dos", "tres", "cuatro"))
ok({k: v.strip() for k, v in B.items()} == {"tiktok": "uno", "instagram": "dos", "facebook": "tres", "youtube": "Título y descripción.\ncuatro"}
   and MT.bloques_caption("Un caption viejo sin bloques") == {}, "bloques_caption: %s" % B)

# ---------- rendimiento por las dimensiones de /video-3d ----------
R = MT.rendimiento("modo3d", M)
ok(set(R) == {"maqueta", "pueblo"} and R["maqueta"]["n"] == 3, "rendimiento --por modo3d: %s" % {k: v["n"] for k, v in R.items()})
ok(set(MT.rendimiento("estilo3d", M)) == {"noche", "dia", "contorno"}, "rendimiento --por estilo3d: %s" % sorted(MT.rendimiento("estilo3d", M)))
R = MT.rendimiento("formato3d", M)
ok(set(R) == {"debajo de", "por qué", "pueblo de 100", "otro"}, "rendimiento --por formato3d: %s" % sorted(R))
for tema, modo, esp in (("¿Qué pasaría si el Volcán de Agua soltara una avalancha?", None, "qué pasaría si"), ("El Trébol, antes y ahora", None, "antes y ahora"),
                        ("La electricidad de Chixoy hasta tu casa", None, "recorrido"), ("Pobreza por departamento", "relieve", "mapa de un dato"),
                        ("Sismo de esta mañana", "express", "noticia"), ("El día que: Mitch, octubre de 1998", None, "el día que")):
    ok(MT.formato_3d({"tema": tema, "modo": modo}) == esp, "formato_3d(%r) = %r (se esperaba %r)" % (tema, MT.formato_3d({"tema": tema, "modo": modo}), esp))
rc, sal = callado(MT.cmd_rendimiento, argparse.Namespace(por="formato3d", md=False))
ok(rc == 0 and "debajo de" in sal and "el-banco" not in sal, "rendimiento --por formato3d por la línea de comandos (solo /video-3d):\n%s" % sal)

# ---------- alinear: la cámara de los tramos y la versión publicada ----------
cap = MT.pieza_por("video3d:video3d-capital")
esc, fuente, _ = MT.escenas_de(cap)
ok(len(esc) == 2 and esc[0]["en_3d"] == "resaltar ×2 · 2 claves de cámara" and esc[1]["en_3d"] == "trazo · 1 clave de cámara" and fuente.endswith("capital/tiempos.json"),
   "alinear 3D: la cámara y los eventos de `tramos[]`: %s · %s" % ([e["en_3d"] for e in esc], fuente))
ok(MT.version_publicada(cap, 236) == LARGA and MT.version_publicada(cap, 177) is None and MT.version_publicada(cap, 300) is None,
   "version_publicada: la larga solo cuando lo publicado dura lo que ella")
esc, fuente, _ = MT.escenas_de(cap, 236)
ok(len(esc) == 3 and esc[1]["t1"] == 204.0 and "_version_larga" in fuente, "alinear 3D: lo publicado es la versión larga: %s" % fuente)
t6 = next(x for x in M["publicaciones"] if x["id"] == "tiktok-t6")
ok(MT.aviso_duracion(cap, t6) is None, "aviso_duracion: con la versión publicada a mano no hay nada que avisar")
shutil.rmtree(os.path.join(TMP, LARGA))
av = MT.aviso_duracion(cap, t6)
ok(av and "236" in av and "177" in av, "aviso_duracion: sin la versión publicada, alinear lo dice: %s" % av)
rc, sal = callado(MT.cmd_alinear, argparse.Namespace(pieza="video3d:video3d-capital", plataforma="tiktok", json=False))
ok(rc == 0 and "AVISO la publicación dura 236 s y la entrega 177 s" in sal, "alinear no imprime el aviso de duración:\n%s" % sal[:300])
Hs, _ = MT.diagnosticar(M)
ok(not any(h["pieza"] == "video3d:video3d-capital" and h["codigo"] in ("AN3", "AN4") for h in Hs), "diagnóstico: AN3/AN4 sobre las escenas de otra versión")

shutil.rmtree(TMP, ignore_errors=True)
for x in F:
    print("FALLA", x)
print("[métricas · vínculo, caption y /video-3d (m863)] %s" % ("ok" if not F else "%d fallas" % len(F)))
sys.exit(1 if F else 0)
