#!/usr/bin/env python3
"""Métricas reales de las piezas publicadas (/analyze-improve): registro, vínculo, alineación y diagnóstico. Solo stdlib.

La captura la hace la sesión con Claude in Chrome (referencias/analisis/captura.md) y deja un JSON por plataforma:
  {plataforma: tiktok|youtube|instagram|facebook, fecha: AAAA-MM-DD, publicaciones: [{post_id, url, titulo, fecha_pub
   (AAAA-MM-DD[THH:MM]), duracion_s, views, likes, comments, shares, saves, follows, avg_s, completion (0–1),
   viewed_pct (0–1, YouTube «se quedaron viendo»), views_3s, views_1m, distribucion (Facebook, ×), trafico {fuente: 0–1},
   curva [retención por segundo 0–1, curva[0] = 1]}]}
  y, para los videos largos de YouTube y la búsqueda de TikTok (m221): formato short|largo (YouTube), impresiones y ctr
  (0–1, CTR de la miniatura), curva_pct [retención relativa en puntos parejos de 0 a 100 % de la duración; con duracion_s
  y sin curva se vuelve curva por segundo], capitulos [{t (s), titulo, retencion? 0–1.5}] (t creciente y el primero en 0),
  busquedas [{termino, pct 0–1}] (TikTok «Términos de búsqueda»). Las fuentes de trafico se normalizan («Para ti» →
  para_ti, «Buscar» → buscar) y deben estar en FUENTES_TRAFICO; una desconocida rechaza la captura (exit 2).

Subcomandos:
  importar CAPTURA… [--dry-run]   normaliza y funde en memoria/metricas.json → publicaciones[] {id (= <plataforma>-<post_id>),
                                  plataforma, post_id, url, titulo, fecha_pub, duracion_s, pieza {flujo, id, slug} | null,
                                  vinculo auto|manual|pendiente|ajena, curva (la última), snapshots[] {fecha, views, likes,
                                  comments, shares, saves, follows, avg_s, completion, viewed_pct, views_3s, views_1m,
                                  distribucion, trafico, hold {1,2,3,5,10,15,30,60}}}; la misma fecha reemplaza su snapshot.
                                  Solo este script escribe memoria/metricas.json.
  vincular [--fijar PUB FLUJO:ID]… [--ajena PUB] [--dry-run]
                                  liga cada publicación a una pieza de los registros (videos, historias, sabias,
                                  explicaciones, congreso, videos3d y el histórico de noticias) por fecha (−1…+14 días), duración (±6 s),
                                  palabras del título y el caption.md de la entrega: un título que es el comienzo de un bloque
                                  de ese caption decide la pieza y alarga la ventana a 45 días (una subida tardía o repetida).
                                  Nunca liga solo por duración y fecha: sin una palabra en común ni caption queda «pendiente»
                                  (m863). Lo anterior al primer registro queda «ajena»; lo dudoso, «pendiente» (la sesión lo
                                  fija; --fijar se puede repetir y, si un par está mal, no escribe ninguno). Cada PARTE entregada de una serie (memoria/series.json) es una pieza
                                  «serie:<serie>-parte-N» y cada largo de memoria/youtube.json, «youtube:youtube-<serie>»:
                                  ventana de −1…+45 días; «Parte N» en el título decide la parte (otra parte queda
                                  descartada) y, sin eso, la duración; dos publicaciones de una plataforma que casan con la
                                  misma parte sin nombrarla quedan «pendiente»; un largo solo casa con su duración (±12 s).
  alinear PIEZA [--plataforma P] [--json]
                                  cruza la curva con las escenas (inicio = Σ(dur − transición) de escenas.json de la sesión o
                                  del guion.json entregado): retención al entrar y salir de cada escena y puntos perdidos por
                                  segundo. PIEZA = slug, id o «flujo:id». /video-3d: escenas de su guion.json con los cortes
                                  de tiempos.json (entrega o TRABAJO) o de las palabras de maqueta.json, y los eventos y
                                  claves de cámara de cada una (`tramos[]`); un largo de YouTube, por capítulos. Si lo publicado
                                  dura distinto de lo entregado (> 6 s), usa la versión que se subió
                                  (sesiones/video3d-<slug>/_version_larga/) o lo avisa: las escenas no son las de ese video.
  diagnostico [--desde F] [--mejoras SALIDA] [--json]
                                  detectores AN1–AN12 (abajo) sobre las piezas vinculadas; --mejoras escribe el borrador
                                  {flujo: analisis, pieza, mejoras[]} para memoria.py --mejoras (la sesión lo edita antes).
  rendimiento [--por familia|visual|cierre|animacion|flujo|duracion|promesa|plataforma|parte|estilo_fb|escena2|cola|modo3d|estilo3d|formato3d] [--md]
                                  mediana del hold a 3 s y del tiempo medio (TikTok, y YouTube «visto») por categoría, con
                                  las vistas acumuladas y las vistas por día de vida (vistas ÷ días entre la publicación y
                                  la captura, mínimo 1: lo que compara una pieza de 2 días con una de 10); duracion = tramos
                                  < 35 s · 35–70 · 70–120 · > 120; promesa = la `forma` de la promesa; plataforma = cada
                                  publicación en la suya; parte = el paso de una parte de serie a la siguiente; escena2 =
                                  lo que dura la escena que sigue al gancho (< 6 · 6–8 · 8–10 · > 10 s; m860); cola = la
                                  prueba A/B de la cola del cierre (corta | larga; completado y seguidores por 1,000; m861); modo3d,
                                  estilo3d y formato3d = solo /video-3d (la saga, el estilo dominante y el formato leído
                                  de su tema: por qué · debajo de · antes y ahora · recorrido…);
                                  video.py, historia.py, explica.py y video3d.py leen lineas_rendimiento() para el digesto.
  --check                         M17: el esquema de memoria/metricas.json (también lo corre validate.py).

Detectores (cada uno nombra el archivo del framework que implica):
  AN1 hold a 3 s bajo la línea base del canal (gancho)           AN7 título publicado con palabras que no están en
  AN2 más de 25 % se va en el primer segundo (cuadro 0)              caption.md ni en el guion (erratas, caption a mano)
      (el título se compara con el bloque de SU plataforma; también un título que es una fecha y dos
      publicaciones de una plataforma ligadas a la misma parte de serie)
  AN3 la escena de la promesa pierde > 1.5× la mediana           AN8 familia de gancho con hold < 0.8× la mediana
  AN4 una escena pierde > 2× la mediana del video (ritmo,        AN9 cuántos llegan al cierre y seguidores por 1,000 vistas
      animación o tarjeta)                                        AN10 tiempo medio / duración muy distinto entre plataformas
  AN5 completado bajo para su duración (largo)                   AN11 tipo de tema (historia con protagonista vs. datos)
  AN6 plataforma con < 5 % de las vistas de la mediana de la     AN12 hora de publicación (solo con ≥ 10 por franja)
  AN13 compartidos por 1,000 vistas bajo la mitad de la mediana  AN14 Shorts: «se quedaron viendo» bajo 60 %
  AN15 retención a 10 s bajo el tercio inferior del canal (y nunca sobre 35 %): la escena 2
      pieza (restricción, reclamo o subida fallida)
Las referencias de la web viven en referencias/analisis/benchmarks.md; aquí solo la línea base del propio canal.

Exit: 0 ok · 1 falla (gate o pieza sin datos) · 2 uso incorrecto.
"""
import argparse
import datetime
import difflib
import glob
import json
import os
import re
import statistics
import sys
import unicodedata

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import aperturas as AP  # noqa: E402  (rendimiento --por apertura: cómo abrió la voz del gancho, R16–R18)

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
METRICAS = os.path.join(RAIZ, "memoria", "metricas.json")
VACIO = {"version": 1, "_comentario": "Métricas de las piezas publicadas; lo escribe solo scripts/metricas.py (/analyze-improve).",
         "publicaciones": []}
PLATAFORMAS = ("tiktok", "youtube", "instagram", "facebook")
VINCULOS = ("auto", "manual", "pendiente", "ajena")
CAMPOS_NUM = ("views", "likes", "comments", "shares", "saves", "follows", "avg_s", "completion", "viewed_pct",
              "views_3s", "views_1m", "distribucion", "impresiones", "ctr")
HOLD_S = (1, 2, 3, 5, 10, 15, 30, 60)
CAMPOS_FRACCION = ("completion", "viewed_pct", "ctr")   # aceptan 7.9 (porcentaje) o 0.079
FORMATOS = ("short", "largo")   # YouTube: Shorts o video largo (m221)
# fuentes de tráfico admitidas (claves normalizadas): TikTok Studio «Fuentes de tráfico» y YouTube Studio «Fuentes de tráfico»
FUENTES_TRAFICO = ("para_ti", "buscar", "perfil", "siguiendo", "sonido", "personal", "otros",       # TikTok
                   "busqueda_youtube", "sugeridos", "navegacion", "externas", "shorts", "listas", "canal",
                   "notificaciones", "directo", "pantallas_finales", "tarjetas")                   # YouTube
ALIAS_TRAFICO = {"para_ti": "para_ti", "for_you": "para_ti", "buscar": "buscar", "busqueda": "buscar", "search": "buscar",
                 "perfil_personal": "perfil", "perfil": "perfil", "siguiendo": "siguiendo", "following": "siguiendo",
                 "sonido": "sonido", "sonidos": "sonido", "mensajes_directos": "personal", "otro": "otros",
                 "busqueda_de_youtube": "busqueda_youtube", "videos_sugeridos": "sugeridos",
                 "funciones_de_navegacion": "navegacion", "fuentes_externas": "externas", "feed_de_shorts": "shorts",
                 "listas_de_reproduccion": "listas", "paginas_del_canal": "canal", "acceso_directo_o_desconocido": "directo",
                 "pantallas_finales": "pantallas_finales", "tarjetas_y_anotaciones": "tarjetas",
                 # los nombres de YouTube Studio desde su analítica nueva (hub_reach, 2026-12-11; m863)
                 "funciones_de_exploracion": "navegacion", "paginas_de_canal": "canal", "directa_o_desconocida": "directo",
                 "sitios_o_aplicaciones_externos": "externas", "externa": "externas", "notificaciones": "notificaciones"}
TRANSICION = 0.3   # = video.TRANSICION (sin importar video.py: este script no depende del motor de video)
# registro → (archivo, clave de la lista, flujo, campo de la ruta)
REGISTROS = (("videos.json", "videos", "video", "ruta_video"), ("historias.json", "historias", "historia", "ruta"),
             ("noticias.json", "noticieros", "noticias", "ruta"),   # histórico: /noticias se retiró el 2026-11-14 (12 publicaciones medidas)
             ("sabias.json", "sabias", "sabias", "ruta"), ("explicaciones.json", "explicaciones", "explica", "ruta"),
             ("congreso.json", "congreso", "congreso", "ruta"), ("videos3d.json", "videos3d", "video3d", "ruta"),
             ("express_historia.json", "express_historia", "express_historia", "ruta"))
# publicada entre un día antes y dos semanas después del registro. Eran 6 días (2026-11-03) y el 2026-12-11 las historias
# publicadas 7–11 días después de entregadas quedaron sin su pieza de candidata y se ligaron solas, por duración, a una
# parte de serie (m863). Cada día de distancia resta 0.4, como antes, hasta el piso de los 6 días: de ahí a los 14 la
# fecha ya no resta más (la pieza sigue siendo candidata y deciden la duración, las palabras y el caption)
VENTANA_DIAS, PESO_DIA, PISO_DIAS = (-1, 14), 0.4, 6
# Las partes de /serie (memoria/series.json → una pieza por parte entregada, flujo «serie», id <serie>-parte-N: el mismo
# que usa /agenda) y los largos de /youtube-long (memoria/youtube.json, flujo «youtube») se publican días o semanas
# después de su registro (la parte N sale cuando la N+1 tiene el guion aprobado), y series.json no guarda la fecha de
# cada parte: su ventana es más ancha y dentro de ella los días no restan
VENTANA_SERIE = (-1, 45)
SUELTAS = ("serie", "youtube")
TOLERANCIA_DUR = 6.0         # s entre la duración publicada y la del registro
TOLERANCIA_LARGO = 12.0      # un largo de YouTube solo casa con una publicación de su duración (nunca con un corto)
# rendimiento --por duracion; 2026-12-05: las partes de serie llegan a 6 min (no van a YouTube) y el largo pasa de 8
TRAMOS_DURACION = ("< 35 s", "35–70 s", "70–120 s", "120–180 s", "180–360 s", "> 360 s")
UMBRAL_AUTO, MARGEN_AUTO = 2.0, 1.0   # puntaje mínimo para vincular solo y ventaja sobre el segundo candidato
# El título publicado es el comienzo del bloque de su plataforma en el caption.md de la entrega (TikTok y Facebook muestran el
# caption entero; Instagram, su primera línea; YouTube, el título): si sus primeros CAPTION_PREFIJO caracteres llanos están
# en caption.md, la pieza es esa (m863). Con menos de CAPTION_MIN caracteres no dice nada
CAPTION_MIN, CAPTION_PREFIJO, CAPTION_PUNTOS = 15, 40, 4.0
RE_TITULO_FECHA = re.compile(r"^\s*(\d{1,2}\s+\w+\.?\s+\d{4}|\d{4}-\d{2}-\d{2}|\d{1,2}/\d{1,2}/\d{2,4})\s*$")   # «13 November 2026»
DIM_3D = ("modo3d", "estilo3d", "formato3d")   # rendimiento: las dimensiones propias de /video-3d (m863)
# rendimiento --por escena2 (m860): lo que dura la escena 2 de lo publicado. El 2026-12-11, en la mesa, las de menos de 6 s
# dejaron 41 % a los 10 s y las de 8 s o más, 34–36 % (correlación −0.22); en /video-3d no hubo relación (−0.02). P5 solo
# avisa: esta tabla es la que dirá si el tope tiene que bajar
TRAMOS_ESCENA2 = ("< 6 s", "6–8 s", "8–10 s", "> 10 s")
# rendimiento --por cola (m861): la prueba A/B de la cola del cierre (scripts/cierre_ab.py). La variante va anotada en el
# guion entregado (mesa: cierre.cola; /video-3d: cierre_elegido.cola); lo que no la trae no entra a la comparación
COLAS = ("corta", "larga")
STOP = set("de del la el los las en y a o que un una al lo se es su sus por para con como mas hoy datos dato video "
           "guatemala guatemalteco guatemalteca gt shorts fue era".split())
# archivos del framework por área (lo que cada detector implica)
ARCHIVO = {"gancho": "referencias/ganchos.md", "cuadro0": "referencias/ganchos.md", "promesa": "referencias/promesas.md",
           "ritmo": "referencias/flujo-video.md", "duracion": "referencias/flujo-video.md",
           "publicacion": "referencias/analisis/publicacion.md", "caption": "referencias/flujo-video.md",
           "cierre": "referencias/cierres.md", "tema": "referencias/roles/explorador.md",
           "horario": "referencias/analisis/publicacion.md", "envios": "referencias/cierres.md"}
ARCHIVO_ESCENA = {"tarjeta": "video/escena.html", "foto": "video/noticia.html", "cita": "video/historia.html",
                  "capitulo": "video/historia.html", "golpe": "video/golpe.html", "definicion": "video/golpe.html",
                  "adivina": "video/golpe.html", "mapa": "video/mapa.html", "ranking": "video/ranking.html",
                  "escala": "video/escala.html", "tiempo": "video/tiempo.html", "cuenta": "video/cuenta.html",
                  "noticia": "video/noticia.html", "cierre": "video/cierre.html", "gancho": "video/gancho.html"}
ENVIOS_MIN_VISTAS, ENVIOS_MIN_PIEZAS = 300, 4   # AN13: una pieza con pocas vistas no dice nada; hace falta una base
VISTO_MIN = 0.60                              # AN14
# AN15 (m860, medición del 2026-12-11 sobre 67 piezas): la retención a los 10 s acompaña a las vistas mejor que la de 3 s
# (correlación de rangos 0.64 frente a 0.43; en /video-3d, 0.76 frente a 0.51). Por tercios: bajo 35 % → 4,173 vistas
# medianas; 35–42 % → 17,000; sobre 42 % → 39,000. Avisa bajo el tercio inferior del canal, sin pasar de HOLD10_BAJO
HOLD10_BAJO, HOLD10_MIN_PIEZAS = 0.35, 6
TASA_MINIMA = 0.3   # %/s: piso de la mediana de pérdida por escena (con curvas planas, la mediana ≈ 0 inflaba las razones)
FALLAS = []


def falla(m):
    FALLAS.append(m)


def leer(ruta, defecto=None):
    if not os.path.exists(ruta):
        return defecto
    with open(ruta, encoding="utf-8") as fh:
        return json.load(fh)


def escribir(ruta, datos):
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    with open(ruta, "w", encoding="utf-8") as fh:
        json.dump(datos, fh, ensure_ascii=False, indent=2)
        fh.write("\n")


def rel(p):
    return os.path.relpath(p, RAIZ)


def plano(t):
    t = unicodedata.normalize("NFD", str(t or "").lower())
    return "".join(c for c in t if unicodedata.category(c) != "Mn")


def palabras(t):
    return {w for w in re.findall(r"[a-z0-9ñ]+", plano(t)) if len(w) >= 3 and w not in STOP}


def llano(t):
    """Sin tildes, sin etiquetas y solo letras y cifras separadas por un espacio: lo que se compara entre un título
    publicado y un caption (los saltos de línea, las comillas y los signos cambian de una plataforma a otra)."""
    return " ".join(re.findall(r"[a-z0-9ñ]+", plano(re.sub(r"#\S+", " ", str(t or "")))))


def fecha_de(t):
    m = re.match(r"(\d{4}-\d{2}-\d{2})", str(t or ""))
    return datetime.date.fromisoformat(m.group(1)) if m else None


def hora_de(t):
    m = re.search(r"T(\d{2}):(\d{2})", str(t or ""))
    return int(m.group(1)) if m else None


def num(v):
    """«3,184» · «39K» · «1.3 mil» · «28.282» (miles con punto) · 0.079 → float o None."""
    if v is None or v == "" or v == "--":
        return None
    if isinstance(v, (int, float)):
        return float(v)
    s = str(v).strip().lower().replace(" ", "").replace(" ", "")
    mult = 1.0
    for suf, m in (("mil", 1e3), ("k", 1e3), ("m", 1e6)):
        if s.endswith(suf):
            s, mult = s[:-len(suf)], m
            break
    if s.endswith("%"):
        s, mult = s[:-1], mult / 100
    if re.fullmatch(r"\d{1,3}([.,]\d{3})+", s):
        s = re.sub(r"[.,]", "", s)
    else:
        s = s.replace(",", ".")
    try:
        return float(s) * mult
    except ValueError:
        return None


def hold_de(curva):
    return {str(s): round(curva[s], 4) for s in HOLD_S if curva and s < len(curva)}


# ---------- registro ----------
def cargar():
    return leer(METRICAS) or json.loads(json.dumps(VACIO))


def fraccion(v):
    """«5.6%» · 5.6 · 0.056 · «<1%» (TikTok) → 0.056 (lo que pasa de 1 se lee como porcentaje; «<1%» cuenta como 1 %)."""
    x = num(v.strip().lstrip("<>") if isinstance(v, str) else v)
    return None if x is None else round(x / 100 if x > 1 else x, 4)


def clave_trafico(k):
    """«Para ti» · «Buscar» · «Búsqueda de YouTube» → para_ti · buscar · busqueda_youtube (o None si no se conoce)."""
    c = re.sub(r"[^a-z0-9]+", "_", plano(k)).strip("_")
    c = ALIAS_TRAFICO.get(c, c)
    return c if c in FUENTES_TRAFICO else None


def curva_de_pct(pts, dur):
    """Retención en N puntos parejos de 0 a 100 % de la duración (YouTube largo) → curva por segundo (interpolada)."""
    pts = [float(x) for x in pts if x is not None]
    if len(pts) < 2 or not dur or dur <= 0:
        return []
    if max(pts) > 2:   # vino en porcentaje (85.3)
        pts = [x / 100 for x in pts]
    out = []
    for s in range(int(dur) + 1):
        u = s / dur * (len(pts) - 1)
        i = min(int(u), len(pts) - 2)
        out.append(round(pts[i] + (pts[i + 1] - pts[i]) * (u - i), 4))
    return out


def normalizar(p, plataforma):
    """Una publicación de la captura → (campos fijos, snapshot, curva). ValueError si trae una fuente de tráfico desconocida."""
    curva = [round(float(x), 4) for x in (p.get("curva") or []) if x is not None]
    if not curva and p.get("curva_pct"):
        curva = curva_de_pct(p["curva_pct"], num(p.get("duracion_s")))
    snap = {k: num(p.get(k)) for k in CAMPOS_NUM if p.get(k) not in (None, "")}
    for k in CAMPOS_FRACCION:
        if p.get(k) not in (None, ""):
            snap[k] = fraccion(p[k])
    if p.get("trafico"):
        snap["trafico"] = {}
        for k, v in p["trafico"].items():
            c = clave_trafico(k)
            if not c:
                raise ValueError("fuente de tráfico desconocida %r (admitidas: %s)" % (k, ", ".join(FUENTES_TRAFICO)))
            snap["trafico"][c] = fraccion(v)
    if p.get("busquedas"):
        snap["busquedas"] = [{"termino": str(b.get("termino") or "").strip(), "pct": fraccion(b.get("pct"))}
                             for b in p["busquedas"] if isinstance(b, dict) and str(b.get("termino") or "").strip()]
    if curva:
        snap["hold"] = hold_de(curva)
    fijos = {"plataforma": plataforma, "post_id": str(p.get("post_id") or "").strip(), "url": p.get("url") or "",
             "titulo": (p.get("titulo") or "").strip(), "fecha_pub": p.get("fecha_pub") or "",
             "duracion_s": num(p.get("duracion_s"))}
    if p.get("formato"):
        fijos["formato"] = str(p["formato"]).strip().lower()
    if p.get("capitulos"):
        fijos["capitulos"] = []
        for c in p["capitulos"]:
            if not isinstance(c, dict):
                continue
            cp = {"t": num(c.get("t")), "titulo": str(c.get("titulo") or "").strip()}
            r = num(c.get("retencion"))
            if r is not None:   # retención relativa al entrar al capítulo: 0.62 o «62 %» (puede pasar de 1 si se repite)
                cp["retencion"] = round(r / 100 if r > 2 else r, 4)
            fijos["capitulos"].append(cp)
    return fijos, snap, curva


def cmd_importar(a):
    M = cargar()
    por_id = {x["id"]: x for x in M["publicaciones"]}
    n_new = n_upd = 0
    for ruta in a.capturas:
        cap = leer(ruta)
        if not isinstance(cap, dict) or cap.get("plataforma") not in PLATAFORMAS or not isinstance(cap.get("publicaciones"), list):
            print("ERROR: %s no es una captura {plataforma: %s, fecha, publicaciones[]}" % (ruta, "|".join(PLATAFORMAS)), file=sys.stderr)
            return 2
        fecha = cap.get("fecha") or datetime.date.today().isoformat()
        for p in cap["publicaciones"]:
            try:
                fijos, snap, curva = normalizar(p, cap["plataforma"])
            except ValueError as e:
                print("ERROR: %s · %s: %s" % (ruta, p.get("post_id") or p.get("titulo"), e), file=sys.stderr)
                return 2
            if not fijos["post_id"]:
                print("AVISO: publicación sin post_id en %s: %s" % (ruta, fijos["titulo"][:50]))
                continue
            pid = "%s-%s" % (cap["plataforma"], fijos["post_id"])
            snap = {"fecha": fecha, **snap}
            if pid in por_id:
                x = por_id[pid]
                for k, v in fijos.items():
                    if v not in (None, ""):
                        x[k] = v
                x["snapshots"] = [s for s in x["snapshots"] if s.get("fecha") != fecha] + [snap]
                x["snapshots"].sort(key=lambda s: s["fecha"])
                if curva:
                    x["curva"] = curva
                n_upd += 1
            else:
                x = {"id": pid, **fijos, "pieza": None, "vinculo": "pendiente", "curva": curva, "snapshots": [snap]}
                M["publicaciones"].append(x)
                por_id[pid] = x
                n_new += 1
    M["publicaciones"].sort(key=lambda x: (x["plataforma"], x.get("fecha_pub") or "", x["id"]))
    print("[importar] %d nuevas · %d actualizadas · %d en total" % (n_new, n_upd, len(M["publicaciones"])))
    if a.dry_run:
        print("[dry-run] no se escribió nada")
        return 0
    escribir(METRICAS, M)
    print("escrito %s" % rel(METRICAS))
    return 0


# ---------- piezas de los registros ----------
def piezas():
    """Todas las piezas de video registradas → [{flujo, id, slug, fecha, tema, duracion_s, ruta, frases, reg}]."""
    out = []
    for archivo, clave, flujo, campo in REGISTROS:
        d = leer(os.path.join(RAIZ, "memoria", archivo)) or {}
        for v in d.get(clave, []):
            out.append({"flujo": flujo, "id": v.get("id"), "slug": v.get("slug") or v.get("id"), "fecha": v.get("fecha"),
                        "tema": v.get("tema") or "", "duracion_s": v.get("duracion_s"), "ruta": v.get(campo),
                        "frases": v.get("frases") or frases_de_registro(v), "reg": v})
    return out + piezas_de_series() + piezas_largos()


def frases_de_guion(g):
    """Las categorías de `rendimiento` leídas de un guion entregado: lo que memoria.py guarda en `frases` para los demás
    flujos (las partes de serie y los largos no lo tienen en su registro)."""
    gan, cie, pro = [g.get(k) if isinstance(g.get(k), dict) else {} for k in ("gancho", "cierre", "promesa")]
    e1 = next((e for e in g.get("escenas") or [] if isinstance(e, dict)), {})
    fr = {"familia": gan.get("familia"), "visual": gan.get("visual"), "cierre_forma": cie.get("forma"),
          "promesa_forma": pro.get("forma"), "gancho": gan.get("texto") or e1.get("voz") or e1.get("texto"),
          "animaciones": [e["animacion"] for e in g.get("escenas") or [] if isinstance(e, dict) and e.get("animacion")]}
    return {k: v for k, v in fr.items() if v}


def frases_de_registro(v):
    """Un registro sin `frases` (videos3d.json guarda `gancho` y `cierre` como objetos) → las mismas categorías."""
    return frases_de_guion({"gancho": v.get("gancho"), "cierre": v.get("cierre"), "promesa": v.get("promesa")})


def piezas_de_series():
    """Cada PARTE entregada de una serie (memoria/series.json) es una pieza: flujo «serie», id y slug <serie>-parte-N."""
    out = []
    for s in (leer(os.path.join(RAIZ, "memoria", "series.json")) or {}).get("series", []):
        partes = [pt for pt in s.get("partes") or [] if isinstance(pt, dict)]
        for pt in partes:
            if pt.get("estado") != "entregada" or not pt.get("ruta") or not isinstance(pt.get("n"), int):
                continue
            g = leer(os.path.join(RAIZ, pt["ruta"], "guion.json")) or {}
            pid = "%s-parte-%d" % (s.get("slug"), pt["n"])
            out.append({"flujo": "serie", "id": pid, "slug": pid, "fecha": pt.get("fecha") or s.get("fecha"),
                        "tema": "%s · %s" % (s.get("tema") or "", pt.get("titulo") or ""),
                        "duracion_s": pt.get("duracion_s") or g.get("duracion_s"), "ruta": pt["ruta"],
                        "frases": frases_de_guion(g), "serie": s.get("slug"), "parte": pt["n"], "de": len(partes),
                        "claves": palabras(s.get("slug")) | palabras(s.get("tema")) | palabras(pt.get("titulo")),
                        "reg": dict(pt, serie=s.get("slug"), motor=s.get("motor"), carpeta=s.get("carpeta"))})
    return out


def piezas_largos():
    """Cada video largo de /youtube-long (memoria/youtube.json): flujo «youtube», id youtube-<serie>."""
    out = []
    for v in (leer(os.path.join(RAIZ, "memoria", "youtube.json")) or {}).get("videos", []):
        g = leer(os.path.join(RAIZ, v.get("carpeta") or "", "guion.json")) or {}
        out.append({"flujo": "youtube", "id": v.get("id"), "slug": v.get("slug") or v.get("id"), "fecha": v.get("fecha"),
                    "tema": "%s · %s" % (v.get("tema") or "", v.get("titulo") or ""), "duracion_s": v.get("duracion_s"),
                    "ruta": v.get("carpeta"), "frases": frases_de_guion(g),
                    "claves": palabras(v.get("slug")) | palabras(v.get("tema")) | palabras(v.get("titulo")), "reg": v})
    return out


ORDINAL = {"uno": 1, "una": 1, "primera": 1, "dos": 2, "segunda": 2, "tres": 3, "tercera": 3, "cuatro": 4, "cuarta": 4,
           "cinco": 5, "quinta": 5, "seis": 6, "sexta": 6, "siete": 7, "septima": 7, "ocho": 8, "octava": 8}
RE_PARTE = re.compile(r"\b(?:parte|pt\.?)\s*(\d{1,2}|%s)\b" % "|".join(ORDINAL))
RE_PARTE_DE = re.compile(r"(?<![\d.,/])(\d)\s*(?:/|de)\s*(\d)(?![\d.,/])")
# la frase fija del caption de toda parte desde la 2 («¿Llegaste por aquí? La Parte 1 está fijada en mi perfil», «Empieza
# por la Parte 1, fijada en mi perfil»): no dice qué parte es (TikTok y Facebook traen el caption entero como título; m863)
RE_PARTE_FIJADA = re.compile(r"(?:empieza por |llegaste por aqui\W+)?(?:la )?parte (?:1|uno)\W+(?:esta )?fijada[^.]*")


def parte_del_titulo(t, de=None):
    """El número de parte que nombra un título publicado: «Parte 3», «parte tres», «cuarta parte» o, solo si coincide con
    el total de partes `de` de la serie, «3/7» y «3 de 7» (así «1 de 3 niños» no cuenta). → int o None."""
    t = RE_PARTE_FIJADA.sub(" ", plano(t))
    m = RE_PARTE.search(t)
    if m:
        return int(m.group(1)) if m.group(1).isdigit() else ORDINAL[m.group(1)]
    m = re.search(r"\b(%s)\s+parte\b" % "|".join(k for k in ORDINAL if k.endswith("a") and k != "una"), t)
    if m:
        return ORDINAL[m.group(1)]
    if de:
        for m in RE_PARTE_DE.finditer(t):
            if int(m.group(2)) == de and 1 <= int(m.group(1)) <= de:
                return int(m.group(1))
    return None


def caption_llano(p):
    """El caption.md de la entrega, llano (una vez por pieza)."""
    if "_cap" not in p:
        p["_cap"] = llano(caption_de(p))
    return p["_cap"]


def titulo_en_caption(pub, p, texto=None):
    """¿El título publicado es el comienzo de un bloque del caption.md de la pieza (o de `texto`, ya llano)?"""
    t = llano(pub.get("titulo"))
    return len(t) >= CAPTION_MIN and t[:CAPTION_PREFIJO] in (caption_llano(p) if texto is None else texto)


def claves_de(p):
    return p.get("claves") or (palabras(p["slug"]) | palabras(p["tema"]))


def evidencia(pub, p):
    """Lo que permite vincular SIN preguntar: el título sale del caption.md de la pieza o comparte con ella al menos una
    palabra de contenido. La duración y la fecha solas no bastan: dos piezas de casi la misma duración se confunden
    (Banco Industrial → una parte de Árbenz 1954; «Sismos en Guatemala» → debajo-del-puente-belice; m863)."""
    if p["flujo"] == "noticias":   # histórico: un noticiero es el de su día y su título lo dice («Noticias sábado 24…»)
        return bool(re.search(r"noticia", plano(pub.get("titulo")))) and fecha_de(pub.get("fecha_pub")) == fecha_de(p.get("fecha"))
    return bool(titulo_en_caption(pub, p) or (palabras(pub.get("titulo")) & claves_de(p)))


def pieza_por(clave, ps=None):
    ps = ps if ps is not None else piezas()
    if ":" in clave:
        fl, i = clave.split(":", 1)
        return next((p for p in ps if p["flujo"] == fl and p["id"] == i), None)
    return next((p for p in ps if clave in (p["id"], p["slug"])), None)


def puntaje(pub, p):
    fp, fr = fecha_de(pub.get("fecha_pub")), fecha_de(p.get("fecha"))
    if not fp or not fr:
        return -1
    dias = (fp - fr).days
    suelta = p["flujo"] in SUELTAS
    cap = titulo_en_caption(pub, p)   # una segunda subida o una subida tardía (Facebook, tres semanas después) trae el mismo caption
    ventana = VENTANA_SERIE if (suelta or cap) else VENTANA_DIAS
    if not ventana[0] <= dias <= ventana[1]:
        return -1
    s = 0.5 if suelta else 1.0 - PESO_DIA * min(abs(dias), PISO_DIAS)
    s += CAPTION_PUNTOS if cap else 0.0
    if pub.get("duracion_s") and p.get("duracion_s"):
        dd = abs(pub["duracion_s"] - p["duracion_s"])
        if p["flujo"] == "youtube" and dd > TOLERANCIA_LARGO:   # un corto (una parte, un teaser) nunca es el largo
            return -1
        s += 2.0 if dd <= 2.5 else 1.0 if dd <= TOLERANCIA_DUR else -2.0
    comunes = palabras(pub.get("titulo")) & claves_de(p)
    s += 1.5 * len(comunes)
    # el número de parte del título: dos partes de la misma serie duran casi lo mismo y pueden salir el mismo día; lo
    # único que las distingue es «Parte N» (y, si el título no lo dice, la duración: un empate queda «pendiente»)
    if p["flujo"] == "serie":
        n = parte_del_titulo(pub.get("titulo"), p.get("de"))
        if n is not None and n != p.get("parte"):
            return -1
        s += 3.0 if n is not None else 0.0
    elif parte_del_titulo(pub.get("titulo")) is not None:
        s -= 2.0   # «Parte 3» en el título: es una parte de serie, no una pieza suelta ni el largo
    if p["flujo"] == "noticias":   # un noticiero se publica el mismo día que su fecha (su id)
        es_noticia = bool(re.search(r"noticia", plano(pub.get("titulo"))))
        s += (3.0 if dias == 0 else -3.0) if es_noticia else -2.0
    return s


def cmd_vincular(a):
    M = cargar()
    ps = piezas()
    por_id = {x["id"]: x for x in M["publicaciones"]}
    if a.fijar:
        pares = [a.fijar] if isinstance(a.fijar[0], str) else a.fijar   # --fijar PUB FLUJO:ID, una o varias veces (m863)
        for pub, clave in pares:   # primero todos se comprueban: un par malo no deja la mitad escrita
            if pub not in por_id or not pieza_por(clave, ps):
                print("ERROR: --fijar: publicación %r o pieza %r desconocida" % (pub, clave), file=sys.stderr)
                return 2
        for pub, clave in pares:
            p = pieza_por(clave, ps)
            por_id[pub].update(pieza={"flujo": p["flujo"], "id": p["id"], "slug": p["slug"]}, vinculo="manual")
            print("%s → %s:%s (manual)" % (pub, p["flujo"], p["id"]))
    elif a.ajena:
        if a.ajena not in por_id:
            print("ERROR: --ajena: publicación %r desconocida" % a.ajena, file=sys.stderr)
            return 2
        por_id[a.ajena].update(pieza=None, vinculo="ajena")
        print("%s → ajena" % a.ajena)
    else:
        primera = min((fecha_de(p["fecha"]) for p in ps if fecha_de(p["fecha"])), default=None)
        for x in M["publicaciones"]:
            if x.get("vinculo") in ("manual", "ajena"):
                continue
            fp = fecha_de(x.get("fecha_pub"))
            if primera and fp and fp < primera - datetime.timedelta(days=1):
                x.update(pieza=None, vinculo="ajena")
                continue
            orden = sorted(((puntaje(x, p), p) for p in ps), key=lambda t: -t[0])
            mejor = orden[0] if orden else (-1, None)
            seg = orden[1][0] if len(orden) > 1 else -1
            # el caption decide: si el título sale del caption.md de UNA sola pieza candidata, es esa, aunque otra de la
            # misma duración y del mismo día le pise los talones en puntaje
            con_caption = [p for s, p in orden if s >= 0 and titulo_en_caption(x, p)]
            if len(con_caption) == 1 and mejor[1] is con_caption[0] and mejor[0] >= UMBRAL_AUTO:
                seg = mejor[0] - MARGEN_AUTO
            if mejor[0] >= UMBRAL_AUTO and mejor[0] - seg >= MARGEN_AUTO and evidencia(x, mejor[1]):
                p = mejor[1]
                x.update(pieza={"flujo": p["flujo"], "id": p["id"], "slug": p["slug"]}, vinculo="auto")
            else:
                cand = ["%s:%s (%.1f%s)" % (p["flujo"], p["id"], s, "" if evidencia(x, p) else ", solo por duración y fecha")
                        for s, p in orden[:3] if s >= 0]
                x.update(pieza=None, vinculo="pendiente", candidatos=cand)
        # una parte de serie tiene UNA publicación por plataforma: si dos casan solas con la misma parte y su título no
        # dice «Parte N», lo más probable es que una sea la parte vecina (duran casi lo mismo): las dos quedan pendientes
        dobles, de = {}, {p["id"]: p.get("de") for p in ps if p["flujo"] == "serie"}
        for x in M["publicaciones"]:
            pz = x.get("pieza") or {}
            if (x.get("vinculo") == "auto" and pz.get("flujo") == "serie"
                    and parte_del_titulo(x.get("titulo"), de.get(pz.get("id"))) is None):
                dobles.setdefault((x["plataforma"], pz["id"]), []).append(x)
        for (_, pid), xs in dobles.items():
            for x in xs if len(xs) > 1 else []:
                x.update(pieza=None, vinculo="pendiente", candidatos=["serie:%s (dos publicaciones sin «Parte N» casan con esta parte)" % pid])
    n = {v: sum(1 for x in M["publicaciones"] if x.get("vinculo") == v) for v in VINCULOS}
    for x in M["publicaciones"]:
        if x.get("vinculo") == "pendiente":
            print("PENDIENTE %s · %s · %s · %s → %s" % (x["id"], (x.get("fecha_pub") or "")[:10], x.get("duracion_s"),
                                                       x["titulo"][:50], ", ".join(x.get("candidatos") or []) or "sin candidatos"))
        else:
            x.pop("candidatos", None)
    print("[vincular] " + " · ".join("%s %d" % kv for kv in n.items()))
    if a.dry_run:
        print("[dry-run] no se escribió nada")
        return 0
    escribir(METRICAS, M)
    return 0


# ---------- alineación ----------
def version_publicada(p, dur_pub):
    """Si lo publicado dura distinto de lo entregado (más de TOLERANCIA_DUR) y el TRABAJO guarda la otra versión
    (`sesiones/video3d-<slug>/_version_larga/`: lo que había antes de recortar con `aplicar --eliminar`) con esa duración,
    su carpeta: las escenas y los segundos de lo que de verdad se subió. Si no, None."""
    if p.get("flujo") != "video3d" or not dur_pub or not p.get("duracion_s") or abs(dur_pub - p["duracion_s"]) <= TOLERANCIA_DUR:
        return None
    c = "sesiones/video3d-%s/_version_larga" % p["slug"]
    maq = leer(os.path.join(RAIZ, c, "maqueta.json")) or {}
    return c if maq.get("duracion_s") and abs(float(maq["duracion_s"]) - dur_pub) <= TOLERANCIA_DUR else None


def escenas_3d(p, ruta=None):
    """/video-3d (m194): las escenas del guion entregado (o de `ruta`, otra versión) con sus segundos reales. Los cortes salen de `tiempos.json` (el
    de la entrega o el del TRABAJO, si es de la voz real y dura lo que la maqueta) o, si no hay, de las palabras de
    `maqueta.json` (`capa.palabras`, repartidas por escena con las palabras de su `texto`); sin eso, por caracteres
    (estimado). `en_3d` dice qué pasa en la escena: los eventos y cuántas claves de cámara caen en ella."""
    otra = bool(ruta)
    ruta = ruta or p["ruta"] or ""
    guion = leer(os.path.join(RAIZ, ruta, "guion.json")) or {}
    maq = leer(os.path.join(RAIZ, ruta, "maqueta.json")) or {}
    esc = [e for e in guion.get("escenas") or [] if isinstance(e, dict)]
    total = float(maq.get("duracion_s") or guion.get("duracion_s") or p.get("duracion_s") or 0)
    cortes, fuente = None, None
    for c in (os.path.join(ruta, "tiempos.json"),) + (() if otra else ("sesiones/video3d-%s/tiempos.json" % p["slug"],)):
        T = leer(os.path.join(RAIZ, c)) or {}
        if T.get("real") and len(T.get("escenas") or []) == len(esc) and abs(float(T.get("total_s") or 0) - total) < 0.5:
            cortes, fuente = [(float(x["off"]), float(x["off"]) + float(x["dur"])) for x in T["escenas"]], c
            break
    if cortes is None and esc:
        ws = (maq.get("capa") or {}).get("palabras") or []
        ns = [len(str(e.get("texto") or "").split()) for e in esc]
        if ws and sum(ns) == len(ws):   # la capa lleva una ficha por palabra del texto: la escena empieza en su primera palabra
            ini, k = [], 0
            for n in ns:
                ini.append(float(ws[k]["start"]) if k else 0.0)
                k += n
            fuente = os.path.join(ruta, "maqueta.json") + " (capa.palabras)"
        else:
            car, ac, ini = [max(1, len(str(e.get("texto") or ""))) for e in esc], 0, []
            for c in car:
                ini.append(total * ac / sum(car))
                ac += c
            fuente = os.path.join(ruta, "guion.json") + " (estimado por caracteres)"
        cortes = list(zip(ini, ini[1:] + [total]))
    out = []
    # la cámara y los eventos viven en cada tramo de la maqueta (`tramos[].camara`, con `t` en segundos del video); las
    # maquetas de un solo mundo los traían arriba
    tramos = [t for t in maq.get("tramos") or [] if isinstance(t, dict)]
    evs = [v for src in [maq] + tramos for v in src.get("eventos") or [] if isinstance(v, dict)]
    cam = [c for src in [maq] + tramos for c in src.get("camara") or [] if isinstance(c, dict)]
    for k, (e, (t0, t1)) in enumerate(zip(esc, cortes or []), 1):
        tit = e.get("titular") if isinstance(e.get("titular"), dict) else {}
        cif = next((c for c in e.get("cifras") or [] if isinstance(c, dict)), {})
        tipos = [str(v.get("tipo")) for v in sorted(evs, key=lambda v: float(v.get("t") or 0)) if t0 <= float(v.get("t") or 0) < t1]
        eventos = ["%s ×%d" % (t, tipos.count(t)) if tipos.count(t) > 1 else t for t in dict.fromkeys(tipos)]   # «resaltar ×3»
        claves = sum(1 for c in cam if t0 <= float(c.get("t") or 0) < t1)
        out.append({"n": int(e.get("n") or k), "tipo": e.get("tipo") or "toma", "t0": round(t0, 2), "t1": round(t1, 2),
                    "pantalla": str(tit.get("texto") or " ".join(filter(None, (cif.get("valor"), cif.get("rotulo")))))[:60],
                    "voz": re.sub(r"\s+", " ", str(e.get("texto") or ""))[:90], "animacion": None, "mecanismo": None,
                    "en_3d": " · ".join(eventos + ["%d clave%s de cámara" % (claves, "" if claves == 1 else "s")])})
    return out, fuente, guion


def escenas_de(p, dur_pub=None):
    """[{n, tipo, t0, t1, pantalla, voz, animacion, mecanismo}] de la pieza: escenas.json de la sesión si existe (tiempos
    medidos), si no el guion.json entregado (dur estimada). Con `dur_pub` (lo que dura la publicación), /video-3d usa la
    versión que de verdad se subió si no es la entregada (`version_publicada`)."""
    reg = p["reg"]
    cand = []
    if p["flujo"] == "video3d":
        return escenas_3d(p, version_publicada(p, dur_pub))
    if p["flujo"] == "serie":   # el TRABAJO de la parte lo guarda el serie.json de la entrega
        S = leer(os.path.join(RAIZ, reg.get("carpeta") or os.path.dirname(p["ruta"] or ""), "serie.json")) or {}
        t_ = next((x.get("trabajo") for x in S.get("partes") or [] if x.get("n") == p.get("parte")), None)
        cand += [t_ + "/escenas.json"] if t_ else []
    elif p["flujo"] == "youtube":   # un largo se alinea por capítulos: sus segundos reales están en el registro
        caps = [c for c in reg.get("capitulos") or [] if isinstance(c, dict) and isinstance(c.get("t"), (int, float))]
        fin = [c["t"] for c in caps[1:]] + [float(p.get("duracion_s") or (caps[-1]["t"] if caps else 0))]
        return ([{"n": c.get("numero") or k, "tipo": "capitulo", "t0": round(c["t"], 2), "t1": round(t1, 2),
                  "pantalla": str(c.get("titulo") or "")[:60], "voz": "", "animacion": None, "mecanismo": None}
                 for k, (c, t1) in enumerate(zip(caps, fin), 1)],
                "memoria/youtube.json (capitulos)", leer(os.path.join(RAIZ, p["ruta"] or "", "guion.json")) or {})
    elif p["flujo"] == "video":
        cand.append("sesiones/%s/video/escenas.json" % p["slug"])
    elif p["flujo"] == "historia":
        cand.append("sesiones/historia-%s/escenas.json" % p["slug"])
    elif p["flujo"] == "noticias":
        cand.append("sesiones/noticias-%s/escenas.json" % p["id"])
    elif p["flujo"] == "sabias":
        cand.append("sesiones/%s/sabias/escenas.json" % p["slug"])
    elif p["flujo"] == "congreso":
        cand.append("sesiones/congreso-%s/escenas.json" % p["slug"])
    elif p["flujo"] == "explica":
        cand.append("sesiones/explica-%s/escenas.json" % p["slug"])
    elif p["flujo"] == "express_historia":
        cand.append("sesiones/express-%s/escenas.json" % p["slug"])
    guion = leer(os.path.join(RAIZ, p["ruta"] or "", "guion.json")) or {}
    por_n = {int(e.get("n") or k): e for k, e in enumerate(guion.get("escenas") or [], 1)}
    fuente = next((c for c in cand if os.path.exists(os.path.join(RAIZ, c))), None)
    base = (leer(os.path.join(RAIZ, fuente)) or {}).get("escenas") if fuente else None
    trans = TRANSICION
    if fuente:
        trans = (leer(os.path.join(RAIZ, fuente)) or {}).get("transicion_s") or TRANSICION
    filas = base or guion.get("escenas") or []
    out, t = [], 0.0
    for k, e in enumerate(filas, 1):
        n = int(e.get("n") or k)
        g = por_n.get(n, {})
        dur = float(e.get("dur") or g.get("dur") or 0)
        out.append({"n": n, "tipo": e.get("tipo") or g.get("tipo"), "t0": round(t, 2), "t1": round(t + dur, 2),
                    "pantalla": str(g.get("pantalla") or (g.get("titular") if isinstance(g.get("titular"), str) else "") or "")[:60],
                    "voz": re.sub(r"\s+", " ", str(g.get("voz") or g.get("texto") or ""))[:90],
                    "animacion": g.get("animacion"), "mecanismo": g.get("mecanismo")})
        t += max(dur - trans, 0)
    return out, (fuente or (p["ruta"] + "/guion.json" if p["ruta"] else None)), guion


def ret(curva, t):
    if not curva:
        return None
    if t <= 0:
        return curva[0]
    i = int(t)
    if i + 1 >= len(curva):
        return curva[-1] if t < len(curva) + 1 else None
    return curva[i] + (curva[i + 1] - curva[i]) * (t - i)


def aviso_duracion(p, pub):
    """Lo publicado no dura lo que la entrega: las escenas alineadas no son las de ese video (None si casan o si
    /video-3d guarda la versión publicada)."""
    dp, de = (pub or {}).get("duracion_s"), p.get("duracion_s")
    if not dp or not de or abs(dp - de) <= TOLERANCIA_DUR or version_publicada(p, dp):
        return None
    return ("la publicación dura %.0f s y la entrega %.0f s: se subió otra versión y los segundos de las escenas no son "
            "los de ese video" % (dp, de))


def alinear(p, curva, dur_pub=None):
    esc, fuente, guion = escenas_de(p, dur_pub)
    filas = []
    for e in esc:
        r0, r1 = ret(curva, e["t0"]), ret(curva, e["t1"])
        if r0 is None or r1 is None:
            break
        d = max(e["t1"] - e["t0"], 0.5)
        # tasa = % de quienes seguían viendo al entrar que se van por segundo (la curva siempre cae más al principio:
        # en puntos absolutos todas las escenas tempranas parecen malas)
        filas.append(dict(e, r0=round(r0, 3), r1=round(r1, 3), perdida=round((r0 - r1) * 100, 1),
                          tasa=round((r0 - r1) / max(r0, 0.01) * 100 / d, 2)))
    return filas, fuente, guion


def pubs_de(M, p, plataforma=None):
    return [x for x in M["publicaciones"] if (x.get("pieza") or {}).get("id") == p["id"]
            and (x.get("pieza") or {}).get("flujo") == p["flujo"] and (not plataforma or x["plataforma"] == plataforma)]


def ultimo(x):
    return (x.get("snapshots") or [{}])[-1]


def dias_de_vida(x):
    """Días entre la publicación y su última captura (mínimo 1), o None si falta una de las dos fechas."""
    fp, fc = fecha_de((x or {}).get("fecha_pub")), fecha_de(ultimo(x or {}).get("fecha"))
    return max(1, (fc - fp).days) if fp and fc else None


def vistas_dia(x):
    """Vistas por día de vida: vistas de la última captura ÷ días desde la publicación (mínimo 1). Una pieza de 2 días
    y una de 10 no se comparan por sus vistas acumuladas; por día sí (sigue favoreciendo a la reciente: el primer día
    concentra las vistas, así que es una corrección, no una igualdad)."""
    v, d = ultimo(x or {}).get("views"), dias_de_vida(x)
    return v / d if v is not None and d else None


def por_dia(v):
    return "%d/día" % round(v) if v is not None else "—/día"


def cmd_alinear(a):
    M = cargar()
    p = pieza_por(a.pieza)
    if not p:
        print("ERROR: pieza %r no está en los registros de memoria/" % a.pieza, file=sys.stderr)
        return 2
    pubs = [x for x in pubs_de(M, p, a.plataforma) if x.get("curva")]
    if not pubs:
        print("ERROR: %s:%s no tiene una publicación vinculada con curva de retención%s" % (
            p["flujo"], p["id"], " en %s" % a.plataforma if a.plataforma else ""), file=sys.stderr)
        return 1
    pub = max(pubs, key=lambda x: ultimo(x).get("views") or 0)
    filas, fuente, _ = alinear(p, pub["curva"], pub.get("duracion_s"))
    aviso = aviso_duracion(p, pub)
    if a.json:
        print(json.dumps(dict({"pieza": p["id"], "publicacion": pub["id"], "fuente": fuente, "escenas": filas}, **({"aviso": aviso} if aviso else {})),
                         ensure_ascii=False, indent=2))
        return 0
    print("%s:%s · %s · %s vistas · escenas de %s" % (p["flujo"], p["id"], pub["id"], int(ultimo(pub).get("views") or 0), fuente))
    if aviso:
        print("AVISO " + aviso)
    tasas = [f["tasa"] for f in filas[1:]] or [0]
    med = statistics.median(tasas)
    for f in filas:
        marca = "  ◀ %.1f× la mediana" % (f["tasa"] / med) if med > 0 and f["n"] > 1 and f["tasa"] > 2 * med else ""
        print("%2d %-9s %6.1f–%6.1f s  %3.0f%% → %3.0f%%  −%4.1f pts (se va %4.2f%%/s)  «%s»%s" % (
            f["n"], f["tipo"], f["t0"], f["t1"], f["r0"] * 100, f["r1"] * 100, f["perdida"], f["tasa"],
            (f["pantalla"] or f["voz"][:40]) + (" [%s]" % f["en_3d"] if f.get("en_3d") else ""), marca))
    return 0


# ---------- diagnóstico ----------
def mediana(xs):
    xs = [x for x in xs if x is not None]
    return statistics.median(xs) if xs else None


def caption_de(p):
    ruta = os.path.join(RAIZ, p["ruta"] or "", "caption.md")
    return open(ruta, encoding="utf-8").read() if p["ruta"] and os.path.exists(ruta) else ""


def bloques_caption(cap):
    """caption.md → {plataforma: el texto de su bloque} («## TikTok», «## Instagram Reels (…)», «## Facebook Reels (…)»,
    «## YouTube Shorts»). Un caption sin bloques (los de octubre) → {}: se compara con el archivo entero."""
    out, actual = {}, None
    for l in (cap or "").splitlines():
        m = re.match(r"^##\s+(.*)", l)
        if m:
            actual = next((pl for pl in PLATAFORMAS if pl in plano(m.group(1))), None)
        elif actual and not l.startswith("```"):
            out[actual] = out.get(actual, "") + l + "\n"
    return out


def textos_guion(guion):
    return " ".join(str(e.get(k) or "") for e in (guion.get("escenas") or []) for k in ("voz", "texto", "pantalla", "linea"))


def resumen_piezas(M, desde=None):
    """{(flujo, id): {p, pubs {plataforma: pub}, tk (snapshot TikTok), ...}} de las piezas vinculadas."""
    out = {}
    ps = {(p["flujo"], p["id"]): p for p in piezas()}
    for x in M["publicaciones"]:
        pz = x.get("pieza")
        if not pz or (pz["flujo"], pz["id"]) not in ps:
            continue
        if desde and (x.get("fecha_pub") or "") < desde:
            continue
        r = out.setdefault((pz["flujo"], pz["id"]), {"p": ps[(pz["flujo"], pz["id"])], "pubs": {}})
        prev = r["pubs"].get(x["plataforma"])
        if not prev or (ultimo(x).get("views") or 0) > (ultimo(prev).get("views") or 0):
            r["pubs"][x["plataforma"]] = x
    return out


def hallazgo(codigo, area, pieza, evidencia, archivo=None, propuesta=""):
    return {"codigo": codigo, "area": area, "pieza": pieza, "evidencia": evidencia,
            "archivo": archivo or ARCHIVO.get(area, "referencias/analisis/publicacion.md"), "propuesta": propuesta}


def diagnosticar(M, desde=None):
    R = resumen_piezas(M, desde)
    H = []
    tk = {k: r["pubs"]["tiktok"] for k, r in R.items() if "tiktok" in r["pubs"]}
    holds = {k: (ultimo(x).get("hold") or {}) for k, x in tk.items()}
    base3 = mediana([h.get("3") for h in holds.values()])
    base1 = mediana([h.get("1") for h in holds.values()])
    h10s = sorted(h["10"] for h in holds.values() if h.get("10") is not None)
    base10 = mediana(h10s)
    tercio10 = h10s[len(h10s) // 3] if len(h10s) >= HOLD10_MIN_PIEZAS else None   # el corte del tercio inferior
    n_plat = {pl: sum(1 for r in R.values() if pl in r["pubs"]) for pl in PLATAFORMAS}
    med_plat = {pl: mediana([ultimo(r["pubs"][pl]).get("views") for r in R.values() if pl in r["pubs"]]) for pl in PLATAFORMAS}
    # vistas por día de vida: solo se AÑADEN a la evidencia de AN6, AN11 y AN12 (los umbrales siguen sobre las acumuladas)
    med_plat_dia = {pl: mediana([vistas_dia(r["pubs"][pl]) for r in R.values() if pl in r["pubs"]]) for pl in PLATAFORMAS}
    for k, r in sorted(R.items(), key=lambda kv: kv[1]["p"].get("fecha") or ""):
        p, pid = r["p"], "%s:%s" % k
        x = r["pubs"].get("tiktok")
        h = holds.get(k) or {}
        s = ultimo(x) if x else {}
        gan = (p["frases"].get("gancho") or "")[:70]
        # AN1 gancho
        if base3 and h.get("3") is not None and h["3"] < min(0.6, base3):
            H.append(hallazgo("AN1", "gancho", pid, "hold 3 s %.0f%% (mediana del canal %.0f%%) · gancho «%s» · familia %s" % (
                h["3"] * 100, base3 * 100, gan, p["frases"].get("familia") or "—"),
                propuesta="Gancho con sujeto reconocible + vacío de curiosidad; nunca solo la cifra ni una fórmula genérica (R14)."))
        # AN2 cuadro 0
        if h.get("1") is not None and h["1"] < 0.75:
            H.append(hallazgo("AN2", "cuadro0", pid, "se va el %.0f%% en el primer segundo (mediana del canal %.0f%%)" % (
                (1 - h["1"]) * 100, (1 - (base1 or 0)) * 100),
                propuesta="Cuadro 0 con imagen reconocible (foto u objeto) y movimiento; la cifra sola sobre fondo oscuro no frena."))
        # AN15 del gancho al segundo 10: lo que se pierde entre los 3 y los 10 s (la escena 2)
        if tercio10 is not None and h.get("10") is not None and h["10"] < min(HOLD10_BAJO, tercio10):
            H.append(hallazgo("AN15", "promesa", pid, "retención a 10 s %.0f%% (tercio inferior del canal: bajo %.0f%%; mediana %.0f%%)%s" % (
                h["10"] * 100, tercio10 * 100, base10 * 100,
                " · entre los 3 y los 10 s pierde %.0f pts" % ((h["3"] - h["10"]) * 100) if h.get("3") is not None else ""),
                propuesta="Escena 2 de ≤ 8 s con algo nuevo en pantalla (en /video-3d, un segundo evento antes del segundo 8); la "
                          "pregunta de la promesa no se contesta antes de los 10 s (P5, P7)."))
        filas, fuente, guion = alinear(p, x["curva"], x.get("duracion_s")) if x and x.get("curva") else ([], None, {})
        if x and aviso_duracion(p, x):   # las escenas son de otra versión: AN3 y AN4 señalarían la escena equivocada
            filas = []
        if len(filas) >= 3:
            tasas = [f["tasa"] for f in filas[1:] if f["r0"] >= 0.05]   # el final plano (casi nadie) no cuenta
            med = max(statistics.median(tasas) if tasas else 0, TASA_MINIMA)
            prom_n = ((guion.get("promesa") or {}).get("en"))
            prom_n = prom_n if isinstance(prom_n, int) else 2
            for f in filas[1:]:
                if f["n"] == prom_n and f["tasa"] > 1.5 * med and f["perdida"] >= 5:
                    H.append(hallazgo("AN3", "promesa", pid, "la escena %d (promesa, %s) pierde %.1f pts en %.1f s: se va el %.1f%%/s de quien seguía (%.1f× la mediana)" % (
                        f["n"], f["tipo"], f["perdida"], f["t1"] - f["t0"], f["tasa"], f["tasa"] / med),
                        propuesta="Pagar una micro-respuesta antes de 8 s; la promesa no puede ser una escena quieta."))
                elif f["n"] > 2 and f["tasa"] > 2 * med and f["perdida"] >= 2 and f["r0"] >= 0.03:
                    arch = ("video/animaciones/%s.js" % f["animacion"]) if f.get("animacion") else ARCHIVO_ESCENA.get(f["tipo"], ARCHIVO["ritmo"])
                    if p["flujo"] == "video3d":   # sus escenas no salen de una página de video/: son tomas de la maqueta
                        arch = "referencias/flujo-video3d.md"
                    if f["tipo"] == "cierre":
                        arch = ARCHIVO["cierre"]
                    H.append(hallazgo("AN4", "cierre" if f["tipo"] == "cierre" else "ritmo", pid, "escena %d (%s%s) %.1f–%.1f s: se va el %.2f%%/s de quien seguía (%.1f× la mediana) · «%s»" % (
                        f["n"], f["tipo"], ", " + f["animacion"] if f.get("animacion") else "", f["t0"], f["t1"], f["tasa"],
                        f["tasa"] / med, f["pantalla"] or f["voz"][:50]), archivo=arch,
                        propuesta=("El cierre se nota: la gente se va al reconocer el final. Que la última escena abra o pague "
                                   "algo (no resuma) y vuelva al gancho en bucle." if f["tipo"] == "cierre" else
                                   "Revisar la escena: duración, movimiento, si repite lo anterior o si su texto se lee.")))
            # AN9 cierre
            cie = next((f for f in filas if f["tipo"] == "cierre"), None)
            if cie and s.get("views"):
                H.append(hallazgo("AN9", "cierre", pid, "llega al cierre el %.0f%% · %.1f seguidores por 1,000 vistas" % (
                    cie["r0"] * 100, 1000 * (s.get("follows") or 0) / s["views"]), propuesta=""))
        # AN5 completado
        dur = (x or {}).get("duracion_s") or p.get("duracion_s")
        if s.get("completion") is not None and dur and dur > 90 and s["completion"] < 0.1:
            H.append(hallazgo("AN5", "duracion", pid, "completado %.1f%% en %.0f s (tiempo medio %.0f s)" % (
                s["completion"] * 100, dur, s.get("avg_s") or 0),
                propuesta="Probar un corte de 60–90 s para TikTok/Facebook/Reels y dejar el largo en YouTube." if p.get("flujo") != "serie"
                else "Una parte de serie no va a YouTube (2026-12-05): probar una parte más corta (su objetivo, serie.py preparar --duracion) "
                     "o más tensión por tercio (H25) antes de partir la serie en más partes."))
        # AN6 restricción: la pieza casi no se vio en una plataforma donde las demás piezas sí se ven
        for pl, pb in r["pubs"].items():
            v = ultimo(pb).get("views")
            med_pl = med_plat.get(pl)
            edad = (datetime.date.today() - (fecha_de(pb.get("fecha_pub")) or datetime.date.today())).days
            otras = mediana([ultimo(o).get("views") for q, o in r["pubs"].items() if q != pl])
            # con pocas piezas la mediana de la plataforma engaña: además, la pieza sí se vio en sus otras plataformas
            if (v is not None and med_pl and med_pl >= 100 and v < 0.05 * med_pl and edad >= 2
                    and (n_plat.get(pl, 0) >= 5 or (otras and v < 0.05 * otras))):
                H.append(hallazgo("AN6", "publicacion", pid, "%s: %d vistas frente a una mediana de %d de las piezas en %s "
                                  "(por día de vida: %s en %s días frente a %s)" % (
                    pl, v, med_pl, pl, por_dia(vistas_dia(pb)), dias_de_vida(pb) or "—", por_dia(med_plat_dia.get(pl))), propuesta="Revisar en %s si está restringido (edad, alcohol, reclamo de música), si falta "
                                                   "una pregunta obligatoria (YouTube: «hecho para niños») o si la subida falló." % pl))
        # AN7 caption: ¿se usó el caption de ESA plataforma? ¿hay erratas? Cada plataforma lleva su propio bloque en
        # caption.md (m863): comparar los títulos entre plataformas dio 14 avisos falsos de 14 el 2026-12-11
        cap = caption_de(p)
        if cap or p["flujo"] == "youtube":
            g_ = guion or (leer(os.path.join(RAIZ, p["ruta"] or "", "guion.json")) or {})
            bloques = bloques_caption(cap)
            todo = llano(cap)
            conocido = palabras(cap) | palabras(textos_guion(g_)) | palabras(p["tema"]) | palabras(p["slug"])
            lineas_cap = [l.strip() for l in cap.splitlines() if len(l.strip()) > 20] + ([p["reg"]["titulo"]] if p["reg"].get("titulo") else [])
            a_mano, erratas, fechas = [], [], []
            for pl, pb in sorted(r["pubs"].items()):
                crudo = re.sub(r"#\S+", " ", pb.get("titulo") or "").strip()
                tit = llano(crudo)
                if not tit:
                    continue
                if RE_TITULO_FECHA.match(crudo):   # «13 November 2026»: el nombre que la plataforma le puso al archivo
                    fechas.append("%s «%s»" % (pl, crudo))
                    continue
                propio = llano(bloques.get(pl)) or todo
                # YouTube muestra el título entero (una línea): tiene que estar completo; las demás, el comienzo del caption
                entero = pl == "youtube" and len(tit) <= 110
                if (tit in propio or tit in todo) if entero else (len(tit) >= CAPTION_MIN and (tit[:CAPTION_PREFIJO] in propio or tit[:CAPTION_PREFIJO] in todo)):
                    continue   # copiado tal cual (de su bloque o del de otra plataforma): ni a mano ni con erratas
                mejor = max(lineas_cap, key=lambda l: difflib.SequenceMatcher(None, plano(crudo), plano(l)).ratio(), default="")
                parecido = difflib.SequenceMatcher(None, plano(crudo), plano(mejor)).ratio() if mejor else 0
                if parecido < 0.6:
                    a_mano.append(pl)
                else:   # casi el del caption: las palabras que cambian («dinerovideo» por «dinero»)
                    w1, w2 = tit.split(), llano(mejor).split()
                    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, w1, w2).get_opcodes():
                        if op == "replace" and i2 - i1 <= 2 and j2 - j1 <= 2 and any(w not in conocido for w in w1[i1:i2]):
                            erratas.append("%s «%s» (debía decir «%s»)" % (pl, " ".join(w1[i1:i2]), " ".join(w2[j1:j2])))
                for w in sorted(palabras(crudo) - conocido):
                    cerca = difflib.get_close_matches(w, conocido, n=1, cutoff=0.88)
                    if cerca and not w.isdigit():
                        erratas.append("%s «%s» (¿«%s»?)" % (pl, w, cerca[0]))
            erratas = sorted(set(erratas))
            ruta_cap = (p["ruta"] or "") + "/caption.md"
            if fechas:
                H.append(hallazgo("AN7", "caption", pid, "el título publicado es una fecha, no el de caption.md: " + ", ".join(fechas), archivo=ruta_cap,
                                  propuesta="Cambiar el título en la plataforma por el del bloque de caption.md (quedó el nombre del archivo)."))
            if erratas:
                H.append(hallazgo("AN7", "caption", pid, "posibles erratas en el título publicado: " + ", ".join(erratas),
                                  archivo=ruta_cap,
                                  propuesta="Corregir el título en la plataforma (el autocorrector cambió una palabra)."))
            if a_mano:
                H.append(hallazgo("AN7", "caption", pid, "título escrito a mano, no el de caption.md, en: %s" % ", ".join(a_mano),
                                  archivo=ruta_cap,
                                  propuesta="Publicar con el caption de caption.md (lleva las palabras que la gente busca y la "
                                            "pregunta que abre el video)."))
        # AN10 tiempo medio por plataforma
        rel_ = {}
        for pl, pb in r["pubs"].items():
            sp = ultimo(pb)
            d_ = pb.get("duracion_s") or p.get("duracion_s")
            if sp.get("avg_s") and d_:
                rel_[pl] = sp["avg_s"] / d_
        if len(rel_) >= 2 and min(rel_.values()) > 0 and max(rel_.values()) / min(rel_.values()) >= 2.5:
            H.append(hallazgo("AN10", "duracion", pid, "tiempo medio / duración: " + ", ".join("%s %.0f%%" % (k, v * 100) for k, v in sorted(rel_.items())),
                              propuesta="El mismo corte no sirve en todas: duración por plataforma."))
    # AN7 dos publicaciones de una plataforma ligadas a la MISMA parte de una serie: o una es otra parte con el número
    # mal puesto, o la parte se subió dos veces (m863: dos Shorts con «(5/6)»)
    dobles = {}
    for x in M["publicaciones"]:
        pz = x.get("pieza") or {}
        if pz.get("flujo") == "serie" and x.get("vinculo") in ("auto", "manual") and not (desde and (x.get("fecha_pub") or "") < desde):
            dobles.setdefault((pz["id"], x["plataforma"]), []).append(x)
    for (sid, pl), xs in sorted(dobles.items()):
        if len(xs) > 1:
            H.append(hallazgo("AN7", "caption", "serie:%s" % sid, "%s: %d publicaciones ligadas a esta parte (%s)" % (
                pl, len(xs), " · ".join("%s «%s»" % ((x.get("fecha_pub") or "")[:10], (x.get("titulo") or "")[:40]) for x in xs)),
                archivo="referencias/analisis/publicacion.md",
                propuesta="Revisar en la plataforma: si una es otra parte, corregir su número; si es la misma dos veces, dejar una."))
    # AN13 nadie lo envía: compartidos por 1,000 vistas frente a la mediana del canal en esa plataforma (Instagram dice
    # que los envíos por alcance son una de sus tres señales de Reels; referencias/analisis/investigacion.md §4)
    for pl in ("instagram", "tiktok", "facebook"):
        tasas = {}
        for k, r in R.items():
            sp = ultimo(r["pubs"][pl]) if pl in r["pubs"] else {}
            if sp.get("views") and sp["views"] >= ENVIOS_MIN_VISTAS and sp.get("shares") is not None:
                tasas[k] = 1000.0 * sp["shares"] / sp["views"]
        if len(tasas) >= ENVIOS_MIN_PIEZAS:
            med = mediana(list(tasas.values()))
            for k, v in sorted(tasas.items()):
                if med and v < 0.5 * med:
                    H.append(hallazgo("AN13", "envios", "%s:%s" % k, "%s: %.1f compartidos por 1,000 vistas (mediana del canal %.1f, n=%d)"
                                      % (pl, v, med, len(tasas)),
                                      propuesta="Un cierre que uno le mandaría a alguien concreto (la consecuencia para una persona, no "
                                                "el dato); sin pedir que lo envíen (F4)."))
    # AN14 lo deslizan en el primer cuadro (Shorts): «se quedaron viendo» bajo 60 % casi nunca despega (Galloway 2023,
    # preliminar; nivel C)
    for k, r in sorted(R.items()):
        sp = ultimo(r["pubs"]["youtube"]) if "youtube" in r["pubs"] else {}
        if sp.get("viewed_pct") is not None and sp["viewed_pct"] < VISTO_MIN and (sp.get("views") or 0) >= ENVIOS_MIN_VISTAS:
            H.append(hallazgo("AN14", "cuadro0", "%s:%s" % k, "YouTube Shorts: se quedó viendo el %.0f%% (los demás deslizaron); bajo %.0f%% "
                              "casi ninguno despega" % (sp["viewed_pct"] * 100, VISTO_MIN * 100),
                              propuesta="El primer cuadro es la miniatura: sujeto reconocible y texto que se lee sin sonido desde "
                                        "el cuadro 0 (R12, R14)."))
    # AN8 familias
    fams = {}
    for k, h in holds.items():
        f = R[k]["p"]["frases"].get("familia") or ("noticia" if k[0] == "noticias" else None)
        if f and h.get("3") is not None:
            fams.setdefault(f, []).append(h["3"])
    for f, xs in sorted(fams.items()):
        if len(xs) >= 2 and base3 and mediana(xs) < 0.8 * base3:
            H.append(hallazgo("AN8", "gancho", "familia:%s" % f, "familia «%s»: hold 3 s mediano %.0f%% (n=%d) frente a %.0f%% del canal" % (
                f, mediana(xs) * 100, len(xs), base3 * 100), propuesta="Bajar la prioridad de la familia o exigir un sujeto reconocible."))
    # AN11 tipo de pieza
    por_flujo = {}
    for k, h in holds.items():
        if h.get("3") is not None:
            por_flujo.setdefault(k[0], []).append((h["3"], ultimo(tk[k]).get("views") or 0, vistas_dia(tk[k])))
    if len(por_flujo) >= 2:
        H.append(hallazgo("AN11", "tema", "canal", "TikTok por flujo: " + " · ".join(
            "%s hold3 %.0f%% vistas med. %d (%s) (n=%d)" % (f, mediana([a for a, _, _ in xs]) * 100, mediana([b for _, b, _ in xs]),
                                                           por_dia(mediana([c for _, _, c in xs])), len(xs))
            for f, xs in sorted(por_flujo.items())), propuesta=""))
    # AN12 horario
    franjas = {}
    for k, x in tk.items():
        hh = hora_de(x.get("fecha_pub"))
        if hh is not None:
            franjas.setdefault("mañana" if hh < 12 else "tarde" if hh < 18 else "noche", []).append((ultimo(x).get("views") or 0, vistas_dia(x)))
    if franjas and min(len(v) for v in franjas.values()) >= 10:
        H.append(hallazgo("AN12", "horario", "canal", "vistas medianas por franja (acumuladas y por día de vida): " + ", ".join(
            "%s %d · %s (n=%d)" % (f, mediana([a for a, _ in v]), por_dia(mediana([b for _, b in v])), len(v)) for f, v in franjas.items())))
    return H, {"hold3": base3, "hold1": base1, "hold10": base10, "tercio10": tercio10, "piezas": len(R)}


def cmd_diagnostico(a):
    M = cargar()
    H, base = diagnosticar(M, a.desde)
    if a.json:
        print(json.dumps({"base": base, "hallazgos": H}, ensure_ascii=False, indent=2))
    else:
        print("[diagnóstico] %d piezas vinculadas · hold 3 s mediano %s · hold 1 s %s · hold 10 s %s (tercio inferior: bajo %s)" % (
            base["piezas"], pct(base["hold3"]) if base["hold3"] else "—", pct(base["hold1"]) if base["hold1"] else "—",
            pct(base.get("hold10")), pct(base.get("tercio10"))))
        for h in H:
            print("%-4s %-11s %-48s %s" % (h["codigo"], h["area"], h["pieza"][:48], h["evidencia"]))
    if a.mejoras:
        agrupar = {}
        for h in H:
            if not h["propuesta"]:
                continue
            clave = (h["codigo"], h["archivo"]) if h["codigo"] not in ("AN6", "AN7") else (h["codigo"], h["pieza"], h["archivo"])
            agrupar.setdefault(clave, []).append(h)
        mejoras = [{"area": hs[0]["area"], "archivo": hs[0]["archivo"],
                    "problema": "%s (%d): %s" % (hs[0]["codigo"], len(hs), " | ".join("%s: %s" % (x["pieza"], x["evidencia"]) for x in hs[:4]))[:900],
                    "propuesta": hs[0]["propuesta"],
                    # el borrador llega como «nada» (queda observado y cuenta su clase): quien lo edita decide si el
                    # arreglo es la causa raíz, un gate, un ejemplo o una instrucción (referencias/fragmentos/mejoras.md)
                    "tipo_arreglo": "nada", "clase": "metricas-%s" % hs[0]["codigo"].lower()} for hs in agrupar.values()]
        escribir(os.path.abspath(a.mejoras), {"flujo": "analisis", "pieza": "analisis-%s" % datetime.date.today().isoformat(), "mejoras": mejoras})
        print("borrador de %d mejoras → %s (edítalo y regístralo con memoria.py --mejoras)" % (len(mejoras), rel(os.path.abspath(a.mejoras))),
              file=sys.stderr if a.json else sys.stdout)
    return 0


# ---------- rendimiento (lo leen los digestos) ----------
def formato_3d(reg):
    """El formato de un /video-3d, leído de su modo y de cómo está dicho su tema (es una etiqueta para comparar, no un
    campo del guion): pueblo de 100 · mapa de un dato · noticia · qué pasaría si · por qué · debajo de · antes y ahora ·
    el día que · recorrido (de un lugar a otro, o un mecanismo por dentro) · otro."""
    modo = {"pueblo": "pueblo de 100", "relieve": "mapa de un dato", "express": "noticia", "hipotesis": "qué pasaría si", "teatrino": "teatrino"}.get(reg.get("modo"))
    if modo:
        return modo
    t = plano(reg.get("tema"))
    for pista, nombre in (("que pasaria", "qué pasaría si"), ("el dia que", "el día que"), ("debajo de", "debajo de"), ("por que", "por qué"),
                          ("antes y", "antes y ahora"), ("antes de", "antes y ahora"), ("de finca a", "antes y ahora"),
                          ("ano por ano", "antes y ahora"), ("hasta", "recorrido"), ("por dentro", "recorrido"), ("como funciona", "recorrido"),
                          ("la ruta", "recorrido")):
        if pista in t:
            return nombre
    return "otro"


def categoria(p, por):
    fr = p["frases"]
    if por in DIM_3D:   # solo /video-3d: su registro guarda el modo (la saga) y el estilo dominante
        if p["flujo"] != "video3d":
            return []
        reg = p.get("reg") or {}
        return [{"modo3d": reg.get("modo") or "maqueta", "estilo3d": reg.get("estilo"), "formato3d": formato_3d(reg)}[por]]
    if por == "familia":
        return [fr.get("familia") or ("noticia" if p["flujo"] == "noticias" else None)]
    if por == "visual":
        return [fr.get("visual")]
    if por == "apertura":   # cómo abrió la voz (scripts/aperturas.py la deriva del texto del gancho; aquí /sabias sí cuenta: se mide lo que se oyó)
        voz = fr.get("gancho") if isinstance(fr.get("gancho"), str) else None
        if not voz and p.get("ruta"):
            voz = frases_de_guion(leer(os.path.join(RAIZ, p["ruta"], "guion.json")) or {}).get("gancho")
        return [AP.apertura_de(voz)]
    if por == "cierre":
        return [fr.get("cierre_forma")]
    if por == "animacion":
        return fr.get("animaciones") or []
    if por == "duracion":
        return [tramo_duracion(p.get("duracion_s"))]
    if por == "promesa":   # la `forma` de la promesa: la del registro o, si no la guardó, la del guion entregado
        return [fr.get("promesa_forma") or frases_de_guion(leer(os.path.join(RAIZ, p.get("ruta") or "", "guion.json")) or {}).get("promesa_forma")]
    return [p["flujo"]]


def cola_cierre(p):
    """La variante de la cola del cierre anotada en el guion entregado de la pieza → corta | larga | None."""
    g = leer(os.path.join(RAIZ, p.get("ruta") or "", "guion.json")) or {} if p.get("ruta") else {}
    for k in ("cierre", "cierre_elegido"):
        v = g.get(k).get("cola") if isinstance(g.get(k), dict) else None
        if v in COLAS:
            return v
    return None


def tramo_escena2(p, dur_pub=None):
    """El tramo de TRAMOS_ESCENA2 de la escena 2 de la pieza (la que sigue al gancho), con sus segundos medidos si los
    hay; None si la pieza no tiene tres escenas o la segunda ya es el cierre."""
    esc = escenas_de(p, dur_pub)[0]
    if len(esc) < 3 or esc[1].get("tipo") == "cierre":
        return None
    d = esc[1]["t1"] - esc[1]["t0"]
    return TRAMOS_ESCENA2[0 if d < 6 else 1 if d < 8 else 2 if d <= 10 else 3]


def tramo_duracion(d):
    """El tramo de TRAMOS_DURACION de una duración en segundos: < 35 · 35–70 (35 ≤ d < 70) · 70–120 (70 ≤ d ≤ 120) ·
    120–180 (≤ 180) · 180–360 (≤ 360: una parte de serie larga) · > 360 (el video completo de YouTube)."""
    if not isinstance(d, (int, float)) or d <= 0:
        return None
    return TRAMOS_DURACION[0 if d < 35 else 1 if d < 70 else 2 if d <= 120 else 3 if d <= 180 else 4 if d <= 360 else 5]


def rendimiento(por="familia", M=None):
    M = M if M is not None else cargar()
    R = resumen_piezas(M)
    tabla = {}
    for k, r in R.items():
        tk, yt = r["pubs"].get("tiktok"), r["pubs"].get("youtube")
        h3 = (ultimo(tk).get("hold") or {}).get("3") if tk else None
        h10 = (ultimo(tk).get("hold") or {}).get("10") if tk else None
        avg = ultimo(tk).get("avg_s") if tk else None
        vis = ultimo(tk).get("views") if tk else None
        vy = ultimo(yt).get("viewed_pct") if yt else None
        comp = ultimo(tk).get("completion") if tk else None
        f1000 = 1000.0 * (ultimo(tk).get("follows") or 0) / vis if tk and vis else None
        for c in ([tramo_escena2(r["p"], (tk or {}).get("duracion_s"))] if por == "escena2" else [cola_cierre(r["p"])] if por == "cola"
                  else categoria(r["p"], por)):
            if c:
                tabla.setdefault(c, []).append({"h3": h3, "h10": h10, "avg": avg, "views": vis, "vpd": vistas_dia(tk) if tk else None,
                                                "comp": comp, "f1000": f1000,
                                                "dias": dias_de_vida(tk) if tk else None, "yt": vy, "pieza": r["p"]["slug"]})
    return {c: {"n": len(xs), "hold3": mediana([x["h3"] for x in xs]), "hold10": mediana([x["h10"] for x in xs]), "avg_s": mediana([x["avg"] for x in xs]),
                "completion": mediana([x["comp"] for x in xs]), "follows_1000": mediana([x["f1000"] for x in xs]),
                "views": mediana([x["views"] for x in xs]), "views_dia": mediana([x["vpd"] for x in xs]),
                "dias": mediana([x["dias"] for x in xs]), "yt_visto": mediana([x["yt"] for x in xs]),
                "piezas": [x["pieza"] for x in xs]} for c, xs in tabla.items()}


def rendimiento_plataforma(M=None):
    """Por plataforma (cada publicación vinculada cuenta en la suya): vistas acumuladas y por día de vida, tiempo medio,
    tiempo medio ÷ duración, completado y retención a 3 s (solo donde hay curva: TikTok), medianas."""
    M = M if M is not None else cargar()
    tabla = {}
    for r in resumen_piezas(M).values():
        for pl, x in r["pubs"].items():
            s = ultimo(x)
            dur = x.get("duracion_s") or r["p"].get("duracion_s")
            tabla.setdefault(pl, []).append({"views": s.get("views"), "vpd": vistas_dia(x), "dias": dias_de_vida(x), "avg": s.get("avg_s"),
                                             "rel": s["avg_s"] / dur if s.get("avg_s") and dur else None,
                                             "comp": s.get("completion"), "h3": (s.get("hold") or {}).get("3"),
                                             "h10": (s.get("hold") or {}).get("10"), "pieza": r["p"]["slug"]})
    return {pl: {"n": len(xs), "views": mediana([x["views"] for x in xs]), "views_dia": mediana([x["vpd"] for x in xs]),
                 "dias": mediana([x["dias"] for x in xs]), "avg_s": mediana([x["avg"] for x in xs]),
                 "avg_rel": mediana([x["rel"] for x in xs]), "completion": mediana([x["comp"] for x in xs]),
                 "hold3": mediana([x["h3"] for x in xs]), "hold10": mediana([x["h10"] for x in xs]),
                 "piezas": [x["pieza"] for x in xs]} for pl, xs in tabla.items()}


def estilos_facebook():
    """{(flujo, id): estilo} del estilo de descripción de Facebook con que /agenda programó cada pieza (agenda/*/agenda.json)."""
    out = {}
    for p in sorted(glob.glob(os.path.join(RAIZ, "agenda", "*", "agenda.json"))):
        try:
            A = leer(p) or {}
        except (OSError, ValueError):
            continue
        for s in A.get("espacios") or []:
            pz, est = s.get("pieza") or {}, (s.get("facebook") or {}).get("estilo")
            if pz.get("id") and est:
                out[(pz.get("flujo"), pz["id"])] = est
    return out


def rendimiento_facebook(M=None):
    """Por estilo de descripción: vistas, tiempo medio y distribución medianos en Facebook (lo que /agenda prueba)."""
    M = M if M is not None else cargar()
    est = estilos_facebook()
    tabla = {}
    for k, r in resumen_piezas(M).items():
        fb = r["pubs"].get("facebook")
        e = est.get(k) or est.get((FLUJO_AGENDA.get(k[0], k[0]), k[1]))
        if fb and e:
            sn = ultimo(fb)
            tabla.setdefault(e, []).append({"views": sn.get("views"), "avg": sn.get("avg_s"), "dist": sn.get("distribucion"), "pieza": r["p"]["slug"]})
    return {e: {"n": len(xs), "views": mediana([x["views"] for x in xs]), "avg_s": mediana([x["avg"] for x in xs]),
                "distribucion": mediana([x["dist"] for x in xs]), "piezas": [x["pieza"] for x in xs]} for e, xs in tabla.items()}


FLUJO_AGENDA = {"explica": "explica", "historia": "historia", "video": "video", "sabias": "sabias", "congreso": "congreso", "video3d": "video3d", "express_historia": "express_historia"}


def pct(v):
    return "%.0f%%" % (v * 100) if v is not None else "—"


def lineas_rendimiento(pors=("familia", "visual")):
    """Sección «Rendimiento real» para los digestos de gancho y guion; vacía si aún no hay métricas."""
    if not os.path.exists(METRICAS):
        return ["- (sin métricas: corre /analyze-improve)"]
    M = cargar()
    out = []
    for por in pors:
        t = rendimiento(por, M)
        if not t:
            continue
        base = mediana([v["hold3"] for v in t.values()])
        filas = sorted(t.items(), key=lambda kv: -(kv[1]["hold3"] or 0))
        out.append("- Por %s (TikTok: retención a 3 s → a 10 s · tiempo medio · vistas medianas acumuladas y, entre paréntesis, por día "
                   "de vida; YouTube: «visto»): %s" % (por, " · ".join(
            "%s %s → %s · %.0f s · %s (%s) · YT %s (n=%d)%s" % (c, pct(v["hold3"]), pct(v.get("hold10")), v["avg_s"] or 0, int(v["views"] or 0),
                                                              por_dia(v.get("views_dia")), pct(v["yt_visto"]), v["n"],
                                                         " ▼" if base and v["hold3"] is not None and v["hold3"] < 0.8 * base and v["n"] >= 2 else "")
            for c, v in filas)))
    if out:
        out.append("- ▼ = por debajo de 0.8× la mediana con n ≥ 2: si eliges esa categoría, el `por_que` explica qué la hace distinta "
                   "esta vez. Lo que más retiene en esta cuenta: un sujeto que se reconoce (marca, persona, lugar, objeto) y "
                   "un vacío que abre una pregunta (R14).")
        out.append("- La retención a 10 s es la que mejor acompaña a las vistas (2026-12-11, 67 piezas: bajo 35 % → 4,173 vistas "
                   "medianas; sobre 42 % → 39,000): entre los 3 y los 10 s se pierden 21 puntos. La escena 2 dura ≤ 8 s, trae algo "
                   "nuevo a la pantalla y no contesta todavía la pregunta de la promesa (P5, P7).")
    return out or ["- (métricas sin piezas vinculadas todavía)"]


def rendimiento_por_parte():
    """El paso de una parte a la siguiente en cada serie: vistas de N+1 entre vistas de N, por plataforma. Es la única
    medida de si el puente y la promesa de la serie funcionan (referencias/analisis/investigacion.md §2)."""
    M = cargar()
    por = {}
    for x in M.get("publicaciones") or []:
        pz = x.get("pieza") or {}
        m = re.match(r"^(.*)-parte-(\d+)$", str(pz.get("slug") or pz.get("id") or ""))
        if not m or x.get("vinculo") not in ("auto", "manual"):
            continue
        v = ultimo(x).get("views")
        if v:
            d = por.setdefault(m.group(1), {}).setdefault(x["plataforma"], {})
            if v > d.get(int(m.group(2)), (0, None))[0]:
                d[int(m.group(2))] = (v, vistas_dia(x))
    if not por:
        print("(ninguna parte de serie publicada y medida todavía: vincula las publicaciones con metricas.py vincular)")
        return 0
    print("Por parte: vistas acumuladas [por día de vida]; entre paréntesis, las de la parte N+1 entre las de la N (el paso). "
          "Las partes se publican en días distintos: compara también las de por día.")
    for serie, pls in sorted(por.items()):
        print(serie)
        for pl, d in sorted(pls.items()):
            ns = sorted(d)
            pasos = ["P%d %d [%s]" % (ns[0], d[ns[0]][0], por_dia(d[ns[0]][1]))]
            pasos += ["→ P%d %d [%s] (%.0f%%)" % (b, d[b][0], por_dia(d[b][1]), 100.0 * d[b][0] / d[a_][0]) for a_, b in zip(ns, ns[1:])]
            print("  %-10s %s" % (pl, " ".join(pasos)))
    return 0


def cmd_rendimiento(a):
    if a.por == "estilo_fb":
        t = rendimiento_facebook()
        if not t:
            print("(sin piezas de /agenda con estilo de Facebook publicadas y medidas todavía)")
        for e, v in sorted(t.items(), key=lambda kv: -(kv[1]["views"] or 0)):
            print("%-10s n=%-2d vistas FB %6d  tiempo medio %5.1f s  distribución %s  %s" % (
                e, v["n"], int(v["views"] or 0), v["avg_s"] or 0, "%+.1f×" % v["distribucion"] if v["distribucion"] is not None else "—",
                ", ".join(v["piezas"])[:80]))
        return 0
    if a.por == "parte":
        return rendimiento_por_parte()
    if a.por == "plataforma":
        t = rendimiento_plataforma()
        if not t:
            print("(sin publicaciones vinculadas todavía)")
            return 0
        print("Columnas (medianas de las publicaciones vinculadas de cada plataforma): vistas = acumuladas a la captura · "
              "vistas/día = vistas ÷ días entre la publicación y la captura (mínimo 1) · edad = esos días · avg = tiempo medio · "
              "avg/dur = tiempo medio ÷ duración · completado · hold3 y hold10 = retención a 3 y a 10 s (solo con curva: TikTok)")
        for pl, v in sorted(t.items(), key=lambda kv: -(kv[1]["views_dia"] or 0)):
            print("%-10s n=%-2d vistas %7d  vistas/día %6s  edad %4s d  avg %7s  avg/dur %-5s completado %-5s hold3 %-5s hold10 %-5s" % (
                pl, v["n"], int(v["views"] or 0), "%d" % round(v["views_dia"]) if v["views_dia"] is not None else "—",
                "%d" % v["dias"] if v["dias"] is not None else "—", "%.1f s" % v["avg_s"] if v["avg_s"] is not None else "—",
                pct(v["avg_rel"]), pct(v["completion"]), pct(v["hold3"]), pct(v.get("hold10"))))
        return 0
    if a.md:
        print("\n".join(lineas_rendimiento((a.por,))))
        return 0
    if a.por == "cola":   # la prueba A/B de la cola del cierre (m861): lo que la cola cambia es quién llega al último segundo
        t = rendimiento("cola")
        if not t:
            print("(ninguna pieza entregada con la variante de la cola anotada y medida todavía: python3 scripts/cierre_ab.py estado)")
            return 0
        print("Prueba A/B de la cola del cierre (medianas en TikTok): completado = vieron el video completo · seg/1000 = seguidores "
              "nuevos por 1,000 vistas · avg = tiempo medio. Con menos de 3 piezas por variante, es una hipótesis.")
        for c in COLAS:
            v = t.get(c)
            if v:
                print("%-6s n=%-2d completado %-6s seg/1000 %-5s avg %5.1f s  hold3 %-5s vistas %7d  %s" % (
                    c, v["n"], "%.1f%%" % (v["completion"] * 100) if v["completion"] is not None else "—",
                    "%.1f" % v["follows_1000"] if v["follows_1000"] is not None else "—", v["avg_s"] or 0, pct(v["hold3"]),
                    int(v["views"] or 0), ", ".join(v["piezas"])[:80]))
        return 0
    t = rendimiento(a.por)
    if t:
        print("Columnas (medianas por categoría; TikTok salvo la última): hold3 y hold10 = retención a 3 y a 10 s · avg = tiempo medio · "
              "vistas = acumuladas a la captura · vistas/día = vistas ÷ días entre la publicación y la captura (mínimo 1; lo "
              "que compara piezas de distinta edad) · edad = esos días · YT visto = «se quedaron viendo» en YouTube")
    orden = ((lambda kv: TRAMOS_DURACION.index(kv[0])) if a.por == "duracion" else (lambda kv: TRAMOS_ESCENA2.index(kv[0])) if a.por == "escena2"
             else (lambda kv: -(kv[1]["hold3"] or 0)))
    for c, v in sorted(t.items(), key=orden):
        print("%-14s n=%-2d hold3 %-5s hold10 %-5s avg %5.1f s  vistas %7d  vistas/día %6s  edad %4s d  YT visto %-5s  %s" % (
            c, v["n"], pct(v["hold3"]), pct(v.get("hold10")), v["avg_s"] or 0, int(v["views"] or 0),
            "%d" % round(v["views_dia"]) if v["views_dia"] is not None else "—", "%d" % v["dias"] if v["dias"] is not None else "—",
            pct(v["yt_visto"]), ", ".join(v["piezas"])[:80]))
    return 0


# ---------- M17 ----------
def revisar(M):
    """M17: esquema de memoria/metricas.json → lista de fallas."""
    f = []
    if not isinstance(M, dict) or not isinstance(M.get("publicaciones"), list):
        return ["M17 metricas.json sin publicaciones[]"]
    ids = set()
    claves = {(p["flujo"], p["id"]) for p in piezas()}
    for i, x in enumerate(M["publicaciones"]):
        for campo in ("id", "plataforma", "post_id", "titulo", "vinculo", "snapshots"):
            if campo not in x:
                f.append("M17 publicaciones[%d] sin %s" % (i, campo))
        if x.get("id") in ids:
            f.append("M17 publicaciones: id repetido %s" % x.get("id"))
        ids.add(x.get("id"))
        if x.get("plataforma") not in PLATAFORMAS:
            f.append("M17 publicaciones[%d] plataforma %r" % (i, x.get("plataforma")))
        if x.get("id") != "%s-%s" % (x.get("plataforma"), x.get("post_id")):
            f.append("M17 publicaciones[%d] id %r ≠ <plataforma>-<post_id>" % (i, x.get("id")))
        if x.get("vinculo") not in VINCULOS:
            f.append("M17 publicaciones[%d] vinculo %r" % (i, x.get("vinculo")))
        pz = x.get("pieza")
        if x.get("vinculo") in ("auto", "manual") and (not pz or (pz.get("flujo"), pz.get("id")) not in claves):
            f.append("M17 publicaciones[%d] vinculada a una pieza que no está en los registros: %r" % (i, pz))
        c = x.get("curva") or []
        if c and (any(not isinstance(v, (int, float)) or v < 0 or v > 1.5 for v in c)):
            f.append("M17 publicaciones[%d] curva con valores fuera de 0–1.5" % i)
        if "formato" in x and (x["formato"] not in FORMATOS or x.get("plataforma") != "youtube"):
            f.append("M17 publicaciones[%d] formato %r (solo YouTube: %s)" % (i, x["formato"], "|".join(FORMATOS)))
        caps = x.get("capitulos")
        if caps is not None:
            ts = [cp.get("t") if isinstance(cp, dict) else None for cp in caps] if isinstance(caps, list) else [None]
            if not ts or any(not isinstance(t, (int, float)) for t in ts) or ts[0] != 0 or any(b <= a for a, b in zip(ts, ts[1:])):
                f.append("M17 publicaciones[%d] capitulos: t numérico, creciente y el primero en 0" % i)
            elif x.get("duracion_s") and ts[-1] >= x["duracion_s"]:
                f.append("M17 publicaciones[%d] capitulos: el último empieza después del final (%s ≥ %s s)" % (i, ts[-1], x["duracion_s"]))
            elif any("retencion" in cp and not (isinstance(cp["retencion"], (int, float)) and 0 <= cp["retencion"] <= 1.5) for cp in caps):
                f.append("M17 publicaciones[%d] capitulos: retencion fuera de 0–1.5" % i)
        for s in x.get("snapshots") or []:
            if not re.match(r"^\d{4}-\d{2}-\d{2}$", str(s.get("fecha"))):
                f.append("M17 publicaciones[%d] snapshot sin fecha AAAA-MM-DD" % i)
            for k in CAMPOS_FRACCION:
                if s.get(k) is not None and not 0 <= s[k] <= 1:
                    f.append("M17 publicaciones[%d] %s=%r fuera de 0–1" % (i, k, s[k]))
            for k, v in (s.get("trafico") or {}).items():
                if k not in FUENTES_TRAFICO:
                    f.append("M17 publicaciones[%d] trafico: fuente desconocida %r" % (i, k))
                elif v is not None and not 0 <= v <= 1:
                    f.append("M17 publicaciones[%d] trafico.%s=%r fuera de 0–1" % (i, k, v))
            if sum(v or 0 for v in (s.get("trafico") or {}).values()) > 1.02:
                f.append("M17 publicaciones[%d] trafico suma más de 100 %%" % i)
            for b in s.get("busquedas") or []:
                if not b.get("termino") or (b.get("pct") is not None and not 0 <= b["pct"] <= 1):
                    f.append("M17 publicaciones[%d] busquedas: termino vacío o pct fuera de 0–1" % i)
    return f


def cmd_check(_a):
    if not os.path.exists(METRICAS):
        print("[M17] memoria/metricas.json no existe (ok: /analyze-improve lo crea)")
        return 0
    f = revisar(leer(METRICAS))
    for x in f:
        print("FALLA", x)
    print("[M17] %s" % ("ok" if not f else "%d fallas" % len(f)))
    return 1 if f else 0


def main():
    global METRICAS
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0], formatter_class=argparse.RawDescriptionHelpFormatter, epilog=__doc__)
    ap.add_argument("--check", action="store_true", help="M17: esquema de memoria/metricas.json")
    ap.add_argument("--metricas", help="otro metricas.json (pruebas y fixture); por defecto memoria/metricas.json")
    sub = ap.add_subparsers(dest="cmd")
    s = sub.add_parser("importar")
    s.add_argument("capturas", nargs="+")
    s.add_argument("--dry-run", action="store_true")
    s = sub.add_parser("vincular")
    s.add_argument("--fijar", nargs=2, action="append", metavar=("PUB", "FLUJO:ID"), help="se puede repetir")
    s.add_argument("--ajena", metavar="PUB")
    s.add_argument("--dry-run", action="store_true")
    s = sub.add_parser("alinear")
    s.add_argument("pieza")
    s.add_argument("--plataforma", choices=PLATAFORMAS, default="tiktok")
    s.add_argument("--json", action="store_true")
    s = sub.add_parser("diagnostico")
    s.add_argument("--desde")
    s.add_argument("--mejoras", metavar="SALIDA")
    s.add_argument("--json", action="store_true")
    s = sub.add_parser("rendimiento")
    s.add_argument("--por", choices=("familia", "visual", "cierre", "animacion", "flujo", "estilo_fb", "parte", "duracion", "promesa",
                                     "plataforma", "escena2", "cola", "apertura") + DIM_3D, default="familia")
    s.add_argument("--md", action="store_true")
    a = ap.parse_args()
    if a.metricas:
        METRICAS = os.path.abspath(a.metricas)
    if a.check:
        return cmd_check(a)
    fn = {"importar": cmd_importar, "vincular": cmd_vincular, "alinear": cmd_alinear, "diagnostico": cmd_diagnostico,
          "rendimiento": cmd_rendimiento}.get(a.cmd)
    if not fn:
        ap.print_help()
        return 2
    return fn(a)


if __name__ == "__main__":
    sys.exit(main())
