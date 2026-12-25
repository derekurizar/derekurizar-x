#!/usr/bin/env python3
"""Valida la memoria y la integridad de los hilos entregados. Solo stdlib.

Comprueba:
  M1 memoria/fuentes.json: schema de `fuentes` (nombre, url, categoria, rating 1-10)
     y de `series` (nombre, fuente, url, formato, unidad, frecuencia)
  M2 memoria/hilos.json: schema de cada hilo (id, fecha, slug, tema, tesis, paleta,
     n_tuits, ruta, estado) · ids únicos · paleta ∈ design/tokens.json · modo (opcional) ∈ ensamblar.MODOS["hilo"]
  M3 design/tokens.json: contraste WCAG ink/bg ≥ 4.5 (error) y a1/bg ≥ 3 (aviso); bloque noche: texto y acento ≥ 4.5 y
     cada color de la serie ≥ 3 sobre fondo y fondo_acto2 (error)
  H1 cada hilos/*/ tiene hilo.json, post.md, datos.json, hilo.html y los PNG que
     hilo.json declara; y está registrado en memoria/hilos.json (aviso si no)
  H4 hilos desde 2026-11-04 (o con `redes` en hilo.json): cada tarjeta en redes/4x5/ y redes/9x16/ (scripts/redes.py)
  H2 en hilo.json: T1 con texto ≤ 280 y sin enlace, ningún texto > 280, paleta única, modo conocido
  H3 el estado de hilo.json coincide con el registro: error si la entrega dice
     `borrador` o difieren en `incompleto` (ensamblar.py --solo-estado lo arregla);
     aviso en cualquier otra diferencia (`publicado` se anota a mano en memoria)
  M4 ideas/banco.json (si existe): cada idea válida (campos, área, hook, paleta, ≥1 dato
     con url y evidencia, puntajes 1–5), ids únicos, estado ∈ enum, `hecha` ⇒ hilo_id
     registrado en memoria/hilos.json; aviso si un hilo con idea_id apunta a una idea
     que no existe o que no está hecha/en curso (ideas.py --conciliar lo arregla)
  M5 memoria/datos.json (si existe; registro de /dato): schema de cada dato (id, fecha,
     slug, tema, dato, cifra_id, valor_final, unidad, fuente, plantilla, paleta, ruta,
     estado) · ids únicos · paleta, hook_tipo y modo (opcional, ∈ MODOS["dato"]) conocidos · ruta relativa y existente
  D1 cada datos/*/ tiene dato.json, dato.html, post.md, datos.json, dato.png y
     tarjeta.html; y está registrado en memoria/datos.json (aviso si no)
  D2 en dato.json: tipo "dato", sin tuits[], tuit{} con texto de 40–280 de peso X y sin
     enlace, imagen existente, alt_text 20–1000, paleta y modo conocidos
  D3 el estado de dato.json coincide con el registro (misma regla que H3)
  M6 ideas/calendario.json (si existe): cada entrada válida (id slug, fecha MM-DD|DD|YYYY-MM-DD,
     tipo, titulo, pista, formato, modo compatible, estado), ids únicos; aviso si una entrada
     `hecha` apunta a una pieza que no existe
  M7 memoria/informes.json (si existe; registro de /investigacion): schema de cada informe (id, fecha,
     slug, tema, tesis, paleta, numero, n_paginas, n_figuras, ruta_informe, ruta_hilo, hilo_id, estado,
     modo ∈ investigacion|desde) · ids y numero únicos · ruta_informe con informe.json y salida/informe.pdf ·
     ruta_hilo con hilo.json · hilo_id registrado en memoria/hilos.json
  M8 memoria/videos.json (si existe; registro de /video): schema de cada video (id, fecha, slug, hilo_id, paleta,
     duracion ∈ corto|medio|largo, duracion_s, n_escenas, musica, ruta_video, ruta_hilo, estado) · ids únicos ·
     ruta_video con guion.json (el mp4 está fuera de git: su ausencia es aviso) · musica en el catálogo
  M9 memoria/noticias.json (si existe; el histórico de /noticias, flujo retirado el 2026-11-14): campos, ids únicos, estado, paleta y música conocidas,
     ruta con guion.json, fuentes.md y caption.md (el mp4 fuera de git: aviso) · cada noticia con titular y urls
  M10 memoria/historias.json (si existe; registro de /historia): campos, ids y slugs únicos, estado, paleta y música
     conocidas, ruta con guion.json (tipo historia), fuentes.md, cronologia.md y caption.md (el mp4 fuera de git: aviso)
  M12 memoria/explicaciones.json (si existe; registro de /explica): campos, ids y slugs únicos, estado, paleta y música
     conocidas, modo explica, ruta con guion.json (tipo explica), fuentes.md, ejemplos.md y caption.md (el mp4 fuera de git: aviso)
  M13 memoria/sabias.json (si existe; registro de /sabias): campos, ids y slugs únicos, estado, paleta y música
     conocidas, ruta con guion.json (tipo sabias) y caption.md (el mp4 fuera de git: aviso)
  M14 memoria/carruseles.json (si existe; registro de /carrusel): campos, ids únicos, un carrusel por original,
     estado, paleta, origen existente, ruta con carrusel.json (tipo carrusel), caption.md, alt.md y sus n_laminas PNG
  (M15, el registro de /semana, se retiró con el flujo el 2026-11-14)
  M16 memoria/series.json (si existe; registro de /serie): campos, ids únicos, motor historia|explica, carpeta con serie.json
     que pasa serie.revisar_serie (partes 3–5 en orden, estado conocido, entregada ⇒ guion.json en su ruta)
  M19 memoria/congreso.json (si existe; /congreso): campos, estado, paleta, música, duración < 60 s, los dos lados (CG4) y
      los archivos de la entrega (guion.json, caption.md, fuentes.md, votos.csv)
  M20 memoria/youtube.json (si existe; /youtube-long): campos, ids únicos, estado, la serie existe, la entrega (guion.json,
      caption.md, capitulos.json, miniatura.png) y los capítulos (≥ 3, el primero en 0:00, cada uno ≥ 10 s)
  M21 memoria/videos3d.json (si existe; /video-3d): campos, ids únicos, estado, paleta, música, un solo estilo del
      catálogo de design/sets3d/estilos.json, el set existe y la entrega (guion.json, maqueta.json, fuentes.md)
  M18 agenda/<AAAA-Wnn>/agenda.json (si existe; /agenda): AG1–AG9 de scripts/agenda.py sobre cada semana que aún no
     terminó (las pasadas son historia: no se revisan)
  M25 memoria/publicacion.json (si existe; lo que el usuario decide en `make tablero`): cada entrada es una pieza entregada, una
     sola vez, con estado, fecha, hora y redes válidas; lo revisa scripts/tablero.py (revisar)
  M17 memoria/metricas.json (si existe; métricas de /analyze-improve): esquema de cada publicación (id = <plataforma>-<post_id>,
     plataforma, vinculo auto|manual|pendiente|ajena, pieza registrada si está vinculada, curva 0–1.5, snapshots fechados);
     lo revisa scripts/metricas.py (revisar)
  M11 memoria/mejoras.json (si existe; mejoras al framework de cada video): campos, ids únicos mNNN, flujo conocido,
     estado pendiente|hecha|descartada, archivo relativo a la raíz
  M23 memoria/express_historia.json (si existe; /noticia-express-historia): campos, ids únicos, estado, paleta, música, modo
     express, evento con tipo, qué y cuándo, duración ≤ 60 s, la entrega (guion.json de tipo express_historia, caption.md,
     fuentes.md, evento.json) y aviso si falta el mp4
  M24 ideas/trending.json (si existe; /trending): TR1 del registro (corridas con fecha y hora, cada tendencia con id,
     viral 0–100 que sale de sus seis partes, formato, comando y estado; producida con su pieza)
  M22 memoria/costos.json (si existe; lo medido por costo.py --registrar, vía memoria.py --costo): campos de cada corrida
     (pieza, flujo, run, fecha, minutos, agentes, tokens.total), run único, flujo de memoria.FLUJOS_COSTO, fecha
     AAAA-MM-DD, números válidos (también `minutos_activos` ≥ 0 y `minutos_producir` > 0 si vienen, m590), entrega relativa
     a la raíz; aviso si la pieza no está en el registro de su flujo
  K1 design/musica/catalogo.json: cada pista existe, ids únicos, paleta conocida (o null: solo por tema), temas de video.MUSICA_TEMAS (o `uso`: la de un solo flujo, sin paleta ni temas) y ≥ 2 pistas por paleta
  N1 cada investigacion/<YYYY-MM-DD>-*/ (entregable de /investigacion) tiene informe.json,
     salida/informe.pdf y salida/informe.html; aviso si no está en memoria/informes.json (corrida
     interrumpida: reanuda con resumeFromRunId o borra la carpeta); si no está registrada, tiene hilo/
     y aún no tiene informe.json (entre Producción y Cierre), los faltantes son aviso y no error
  N2 su informe.json: meta.datos[] y los `desde`/`desde_hilo` de figuras y tarjetas existen; meta.numero
     coincide con el registro
  N3 si tiene hilo/: mismas reglas que H1–H3, hilo.json con modo "investigacion", el cierre lleva el
     marcador [ENLACE AL INFORME] e informe_dir apunta al entregable; registrado en hilos.json con esa ruta

Uso: python3 scripts/validate.py [--quiet]   · salida 0 ok · 1 error
"""
import glob
import json
import os
import re
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
from ensamblar import HOOKS, MODOS, RE_LINK, MARCADOR_INFORME  # noqa: E402  (una sola lista de ganchos y de modos para todo el framework)
from contar_x import peso_x  # noqa: E402
import ideas as _ideas  # noqa: E402
import calendario as _cal  # noqa: E402
import mejoras_comun as _mc  # noqa: E402  (m767: los flujos de una mejora, una sola lista con memoria.py)
ERRORES, AVISOS = [], []


def err(m): ERRORES.append(m)
def warn(m): AVISOS.append(m)


def cargar(rel):
    ruta = os.path.join(RAIZ, rel)
    if not os.path.exists(ruta):
        err("falta %s" % rel); return None
    try:
        with open(ruta, encoding="utf-8") as fh:
            return json.load(fh)
    except json.JSONDecodeError as e:
        err("%s no es JSON válido: %s" % (rel, e)); return None


def luminancia(hexv):
    h = hexv.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    lin = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)


def contraste(a, b):
    la, lb = sorted([luminancia(a), luminancia(b)], reverse=True)
    return (la + 0.05) / (lb + 0.05)


def validar_tokens():
    tk = cargar("design/tokens.json")
    if not tk:
        return set()
    a1_bajas = []
    for k, p in tk.get("paletas", {}).items():
        for campo in ("bg", "ink", "a1", "a2", "a3"):
            if not re.fullmatch(r"#[0-9A-Fa-f]{6}", p.get(campo, "")):
                err("tokens: paleta %s sin %s válido" % (k, campo))
        try:
            c = contraste(p["bg"], p["ink"])
            if c < 4.5:
                err("tokens: paleta %s ink/bg %.2f:1 < 4.5" % (k, c))
            c1 = contraste(p["bg"], p["a1"])
            if c1 < 3:
                a1_bajas.append("%s %.2f" % (k, c1))
        except (KeyError, ValueError):
            pass
    papel = (tk.get("documento") or {}).get("papel")
    if papel:  # informes (investigacion/): la tinta del acento va en texto sobre papel
        for k, p in tk.get("paletas", {}).items():
            for campo in ("papel_tinta", "papel_barra"):
                if not re.fullmatch(r"#[0-9A-Fa-f]{6}", p.get(campo, "")):
                    err("tokens: paleta %s sin %s válido (documento)" % (k, campo))
            try:
                c = contraste(papel, p["papel_tinta"])
                if c < 4.5:
                    err("tokens: paleta %s papel_tinta/papel %.2f:1 < 4.5" % (k, c))
            except (KeyError, ValueError):
                pass
    noche = tk.get("noche") or {}
    if noche:  # estilo Noche (tarjetas y video): texto ≥ 4.5 y acento ≥ 4.5 en los dos fondos, serie ≥ 3
        texto = noche.get("texto", "")
        if not re.fullmatch(r"#[0-9A-Fa-f]{6}", texto):
            err("tokens: noche sin texto válido")
        an = noche.get("anuncio") or {}   # el amarillo del anuncio (scripts/anuncio.py): legible sobre su tinta y sobre cada fondo
        an_ok = all(re.fullmatch(r"#[0-9A-Fa-f]{6}", an.get(c, "")) for c in ("amarillo", "tinta"))
        if an and not an_ok:
            err("tokens: noche.anuncio sin amarillo y tinta válidos")
        elif an_ok and contraste(an["amarillo"], an["tinta"]) < 4.5:
            err("tokens: noche.anuncio amarillo/tinta %.2f:1 < 4.5" % contraste(an["amarillo"], an["tinta"]))
        for k in tk.get("paletas", {}):
            n = (noche.get("paletas") or {}).get(k)
            if not n:
                err("tokens: paleta %s sin bloque noche" % k)
                continue
            campos = [n.get(c, "") for c in ("fondo", "fondo_acto2", "fondo_golpe", "acento")] + list(n.get("serie") or [])
            if len(n.get("serie") or []) != 4 or not all(re.fullmatch(r"#[0-9A-Fa-f]{6}", c) for c in campos):
                err("tokens: noche %s con colores inválidos (fondo, fondo_acto2, fondo_golpe, acento, serie×4)" % k)
                continue
            for fondo in ("fondo", "fondo_acto2"):
                for nombre, color, piso in [("texto", texto, 4.5), ("acento", n["acento"], 4.5)] + \
                        [("serie[%d]" % i, c, 3) for i, c in enumerate(n["serie"])]:
                    c = contraste(n[fondo], color)
                    if c < piso:
                        err("tokens: noche %s %s/%s %.2f:1 < %s" % (k, nombre, fondo, c, piso))
                if an_ok and contraste(n[fondo], an["amarillo"]) < 4.5:
                    err("tokens: noche %s anuncio/%s %.2f:1 < 4.5" % (k, fondo, contraste(n[fondo], an["amarillo"])))
    if a1_bajas:  # esperado y documentado en referencias/diseno/sistema.md: a1 nunca va en texto pequeño
        warn("tokens: a1/bg < 3:1 en %d paleta(s) (%s): a1 solo en cifras grandes y marcas (sistema.md)" % (len(a1_bajas), ", ".join(a1_bajas)))
    return set(tk.get("paletas", {}))


def validar_fuentes():
    d = cargar("memoria/fuentes.json")
    if not d:
        return
    for i, f in enumerate(d.get("fuentes", [])):
        for campo in ("nombre", "url", "categoria", "rating"):
            if campo not in f:
                err("fuentes[%d] sin %s" % (i, campo))
        if not isinstance(f.get("rating"), int) or not 1 <= f.get("rating", 0) <= 10:
            err("fuentes[%d] rating fuera de 1-10" % i)
    formatos = {"xlsx", "csv", "html", "pdf", "json", "api", "xls"}
    for i, s in enumerate(d.get("series", [])):
        for campo in ("nombre", "fuente", "url", "formato", "unidad", "frecuencia"):
            if campo not in s:
                err("series[%d] sin %s" % (i, campo))
        if s.get("formato") not in formatos:
            err("series[%d] formato %r no está en %s" % (i, s.get("formato"), sorted(formatos)))


def validar_hilos(paletas):
    d = cargar("memoria/hilos.json")
    registrados = {}
    if d:
        ids = set()
        estados = {"borrador", "listo", "publicado", "incompleto"}
        hooks = set(HOOKS)
        for i, h in enumerate(d.get("hilos", [])):
            for campo in ("id", "fecha", "slug", "tema", "tesis", "paleta", "n_tuits", "ruta", "estado"):
                if campo not in h:
                    err("hilos[%d] sin %s" % (i, campo))
            if h.get("id") in ids:
                err("hilos: id repetido %s" % h.get("id"))
            ids.add(h.get("id"))
            if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(h.get("fecha", ""))):
                err("hilos[%d] fecha no es YYYY-MM-DD" % i)
            if paletas and h.get("paleta") not in paletas:
                err("hilos[%d] paleta %r desconocida" % (i, h.get("paleta")))
            if h.get("estado") not in estados:
                err("hilos[%d] estado %r no está en %s" % (i, h.get("estado"), sorted(estados)))
            if h.get("hook_tipo") and h["hook_tipo"] not in hooks:
                err("hilos[%d] hook_tipo %r desconocido" % (i, h.get("hook_tipo")))
            if h.get("modo") and h["modo"] not in MODOS["hilo"]:
                err("hilos[%d] modo %r no está en %s" % (i, h.get("modo"), MODOS["hilo"]))
            if os.path.isabs(str(h.get("ruta", ""))):
                err("hilos[%d] ruta debe ser relativa a la raíz del repo (%s)" % (i, h.get("ruta")))
            registrados[os.path.normpath(str(h.get("ruta", "")))] = h
        sin_modo = [h.get("id") for h in d.get("hilos", []) if not h.get("modo")]
        if sin_modo:
            warn("hilos: %d registro(s) sin modo (corre python3 scripts/memoria.py --conciliar-modos): %s" % (len(sin_modo), ", ".join(map(str, sin_modo[:4])) + (" …" if len(sin_modo) > 4 else "")))

    for carpeta in sorted(glob.glob(os.path.join(RAIZ, "hilos", "*"))):
        if os.path.isdir(carpeta):
            validar_carpeta_hilo(carpeta, os.path.relpath(carpeta, RAIZ), registrados, paletas)
    return registrados


def validar_carpeta_hilo(carpeta, rel, registrados, paletas):
    """H1–H3 de una carpeta de hilo (hilos/* o investigacion/*/hilo). Devuelve hilo.json o None."""
    if True:
        for archivo in ("hilo.json", "post.md", "datos.json", "hilo.html"):
            if not os.path.exists(os.path.join(carpeta, archivo)):
                err("%s: falta %s" % (rel, archivo))
        if rel not in registrados:
            warn("%s no está registrado en memoria/hilos.json" % rel)
        hj = os.path.join(carpeta, "hilo.json")
        if not os.path.exists(hj):
            return None
        try:
            h = json.load(open(hj, encoding="utf-8"))
        except json.JSONDecodeError as e:
            err("%s/hilo.json inválido: %s" % (rel, e)); return None
        reg = registrados.get(rel)
        if reg and reg.get("estado") != h.get("estado"):
            e_reg, e_hilo = reg.get("estado"), h.get("estado")
            if e_hilo == "borrador" or "incompleto" in (e_reg, e_hilo):
                err("%s: hilo.json dice estado %r y memoria/hilos.json %r (corre ensamblar.py <sesion> --solo-estado --estado %s)" % (rel, e_hilo, e_reg, e_reg))
            else:
                warn("%s: hilo.json dice estado %r y memoria/hilos.json %r" % (rel, e_hilo, e_reg))
        tuits = h.get("tuits", [])
        if not tuits:
            err("%s/hilo.json sin tuits" % rel); return h
        t1 = tuits[0].get("texto", "")
        if not t1.strip():
            err("%s: T1 sin texto" % rel)
        if re.search(r"https?://|www\.", t1):
            err("%s: T1 lleva enlace" % rel)
        for t in tuits:
            if len(t.get("texto", "")) > 280:
                err("%s: T%s supera 280 caracteres (%d)" % (rel, t.get("n"), len(t["texto"])))
            img = t.get("imagen")
            if img and not os.path.exists(os.path.join(carpeta, img)):
                err("%s: falta la imagen %s de T%s" % (rel, img, t.get("n")))
        if paletas and h.get("paleta") not in paletas:
            err("%s: paleta %r desconocida" % (rel, h.get("paleta")))
        if h.get("modo") and h["modo"] not in MODOS["hilo"]:
            err("%s: hilo.json modo %r no está en %s" % (rel, h.get("modo"), MODOS["hilo"]))
        # H4: desde 2026-11-04 cada tarjeta va también en 4:5 y 9:16 (redes/; scripts/redes.py)
        if h.get("redes") or str(h.get("fecha", "")) >= REDES_DESDE:
            import redes
            falta = redes.faltan(carpeta)
            if falta:
                err("H4 %s: faltan %d versiones de redes (%s…): corre python3 scripts/redes.py %s" % (rel, len(falta), falta[0], rel))
        return h


REDES_DESDE = "2026-11-04"   # H4: los hilos entregados desde aquí llevan redes/
RE_ENTREGABLE = re.compile(r"^\d{4}-\d{2}-\d{2}-[a-z0-9-]+$")


def validar_informes(paletas, hilos_registrados):
    """M7 + N1–N3: memoria/informes.json y las carpetas investigacion/<fecha>-<slug>/ (entregables de /investigacion)."""
    registrados = {}
    rel_mem = "memoria/informes.json"
    hids = {h.get("id") for h in hilos_registrados.values()}
    if os.path.exists(os.path.join(RAIZ, rel_mem)):  # ausente = ok: memoria.py lo crea con el primer informe
        d = cargar(rel_mem)
        if d:
            ids, numeros = set(), {}
            estados = {"borrador", "listo", "publicado", "incompleto"}
            for i, h in enumerate(d.get("informes", [])):
                for campo in ("id", "fecha", "slug", "tema", "tesis", "paleta", "numero", "n_paginas", "n_figuras", "ruta_informe", "ruta_hilo", "hilo_id", "estado", "modo"):
                    if campo not in h:
                        err("informes[%d] sin %s" % (i, campo))
                if h.get("id") in ids:
                    err("informes: id repetido %s" % h.get("id"))
                ids.add(h.get("id"))
                num = str(h.get("numero") or "")
                if not re.fullmatch(r"\d{2,}", num):
                    err("informes[%d] numero %r debe tener dos dígitos" % (i, h.get("numero")))
                elif num in numeros:
                    err("informes: N.º %s repetido (%s y %s)" % (num, numeros[num], h.get("id")))
                numeros[num] = h.get("id")
                if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(h.get("fecha", ""))):
                    err("informes[%d] fecha no es YYYY-MM-DD" % i)
                if paletas and h.get("paleta") not in paletas:
                    err("informes[%d] paleta %r desconocida" % (i, h.get("paleta")))
                if h.get("estado") not in estados:
                    err("informes[%d] estado %r no está en %s" % (i, h.get("estado"), sorted(estados)))
                if h.get("modo") not in ("investigacion", "desde"):
                    err("informes[%d] modo %r no es investigacion|desde" % (i, h.get("modo")))
                ri, rh = str(h.get("ruta_informe", "")), str(h.get("ruta_hilo", ""))
                if os.path.isabs(ri) or os.path.isabs(rh):
                    err("informes[%d] rutas deben ser relativas a la raíz (%s · %s)" % (i, ri, rh))
                else:
                    if not os.path.exists(os.path.join(RAIZ, ri, "informe.json")):
                        err("informes[%d] ruta_informe %s sin informe.json" % (i, ri))
                    elif not os.path.exists(os.path.join(RAIZ, ri, "salida", "informe.pdf")):
                        err("informes[%d] %s/salida/informe.pdf no existe" % (i, ri))
                    if not os.path.exists(os.path.join(RAIZ, rh, "hilo.json")):
                        err("informes[%d] ruta_hilo %s sin hilo.json" % (i, rh))
                if h.get("hilo_id") not in hids:
                    err("informes[%d] hilo_id %r no está en memoria/hilos.json" % (i, h.get("hilo_id")))
                registrados[os.path.normpath(ri)] = h

    for carpeta in sorted(glob.glob(os.path.join(RAIZ, "investigacion", "*"))):
        if not os.path.isdir(carpeta) or not RE_ENTREGABLE.match(os.path.basename(carpeta)):
            continue
        rel = os.path.relpath(carpeta, RAIZ)
        # N1 (entre Producción y Cierre de /investigacion la carpeta solo tiene hilo/ y aún no está
        # registrada: los archivos del informe faltan por diseño → aviso; registrada, son error)
        reg = registrados.get(rel)
        en_curso = not reg and os.path.isdir(os.path.join(carpeta, "hilo")) and not os.path.exists(os.path.join(carpeta, "informe.json"))
        for archivo in ("informe.json", os.path.join("salida", "informe.pdf"), os.path.join("salida", "informe.html")):
            if not os.path.exists(os.path.join(carpeta, archivo)):
                (warn if en_curso else err)("%s: falta %s%s" % (rel, archivo, " (informe pendiente: lo escribe el Cierre)" if en_curso else ""))
        if not reg:
            warn("%s no está registrado en memoria/informes.json (corrida interrumpida: reanuda con resumeFromRunId o borra la carpeta)" % rel)
        rj = os.path.join(carpeta, "informe.json")
        if os.path.exists(rj):
            try:
                R = json.load(open(rj, encoding="utf-8"))
            except json.JSONDecodeError as e:
                err("%s/informe.json inválido: %s" % (rel, e)); R = None
            if R:  # N2
                meta = R.get("meta") or {}
                for rel_d in meta.get("datos") or []:
                    if not os.path.exists(os.path.join(RAIZ, rel_d)):
                        err("%s: meta.datos %s no existe" % (rel, rel_d))
                if not meta.get("numero"):
                    warn("%s: informe.json sin meta.numero" % rel)
                elif reg and str(reg.get("numero")) != str(meta.get("numero")):
                    err("%s: meta.numero %r ≠ registro %r" % (rel, meta.get("numero"), reg.get("numero")))
                for P in R.get("paginas") or []:
                    if P.get("desde_hilo") and not os.path.exists(os.path.join(RAIZ, P["desde_hilo"], "hilo.json")):
                        err("%s: tarjetas desde_hilo %s sin hilo.json" % (rel, P["desde_hilo"]))
                    for it in P.get("items") or []:
                        if isinstance(it, dict) and it.get("desde") and not os.path.exists(os.path.join(RAIZ, it["desde"])):
                            err("%s: tarjeta desde %s no existe" % (rel, it["desde"]))
                    for B in (P.get("bloques") or []) + (P.get("lateral") or []):
                        figs = B.get("items", []) if B.get("b") == "figuras" else ([B] if B.get("b") == "figura" else [])
                        for f in figs:
                            if isinstance(f, dict) and f.get("desde") and not os.path.exists(os.path.join(RAIZ, f["desde"])):
                                err("%s: figura desde %s no existe" % (rel, f["desde"]))
        # N3
        ch = os.path.join(carpeta, "hilo")
        if os.path.isdir(ch):
            relh = os.path.relpath(ch, RAIZ)
            h = validar_carpeta_hilo(ch, relh, hilos_registrados, paletas)
            if h:
                if h.get("modo") != "investigacion":
                    err("%s: hilo.json debe llevar modo \"investigacion\" (es %r)" % (relh, h.get("modo")))
                tuits = h.get("tuits") or []
                if tuits and MARCADOR_INFORME not in (tuits[-1].get("texto") or ""):
                    err("%s: el cierre no lleva el marcador %s" % (relh, MARCADOR_INFORME))
                inv = h.get("investigacion") if isinstance(h.get("investigacion"), dict) else {}
                if inv and os.path.normpath(str(inv.get("informe_dir") or "")) != os.path.normpath(rel):
                    err("%s: investigacion.informe_dir %r ≠ %s" % (relh, inv.get("informe_dir"), rel))
        elif reg and os.path.normpath(str(reg.get("ruta_hilo") or "")) == os.path.normpath(os.path.join(rel, "hilo")):
            err("%s: el registro apunta a %s/hilo pero no existe" % (rel, rel))


def validar_datos(paletas):
    """M5 + D1–D3: registro memoria/datos.json y carpetas datos/*/ (entregables de /dato)."""
    registrados = {}
    rel_mem = "memoria/datos.json"
    if os.path.exists(os.path.join(RAIZ, rel_mem)):  # ausente = ok: memoria.py lo crea al registrar el primer dato
        d = cargar(rel_mem)
        if d:
            ids = set()
            estados = {"borrador", "listo", "publicado", "incompleto"}
            for i, h in enumerate(d.get("datos", [])):
                for campo in ("id", "fecha", "slug", "tema", "dato", "cifra_id", "valor_final", "unidad", "fuente", "plantilla", "paleta", "ruta", "estado"):
                    if campo not in h:
                        err("datos[%d] sin %s" % (i, campo))
                if h.get("id") in ids:
                    err("datos: id repetido %s" % h.get("id"))
                ids.add(h.get("id"))
                if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(h.get("fecha", ""))):
                    err("datos[%d] fecha no es YYYY-MM-DD" % i)
                if paletas and h.get("paleta") not in paletas:
                    err("datos[%d] paleta %r desconocida" % (i, h.get("paleta")))
                if h.get("estado") not in estados:
                    err("datos[%d] estado %r no está en %s" % (i, h.get("estado"), sorted(estados)))
                if h.get("hook_tipo") and h["hook_tipo"] not in HOOKS:
                    err("datos[%d] hook_tipo %r desconocido" % (i, h.get("hook_tipo")))
                if h.get("modo") and h["modo"] not in MODOS["dato"]:
                    err("datos[%d] modo %r no está en %s" % (i, h.get("modo"), MODOS["dato"]))
                ruta = str(h.get("ruta", ""))
                if os.path.isabs(ruta):
                    err("datos[%d] ruta debe ser relativa a la raíz del repo (%s)" % (i, ruta))
                elif not os.path.isdir(os.path.join(RAIZ, ruta)):
                    err("datos[%d] ruta %s no existe" % (i, ruta))
                registrados[os.path.normpath(ruta)] = h

    for carpeta in sorted(glob.glob(os.path.join(RAIZ, "datos", "*"))):
        if not os.path.isdir(carpeta):
            continue
        rel = os.path.relpath(carpeta, RAIZ)
        for archivo in ("dato.json", "dato.html", "post.md", "datos.json", "dato.png", "tarjeta.html"):
            if not os.path.exists(os.path.join(carpeta, archivo)):
                err("%s: falta %s" % (rel, archivo))
        if rel not in registrados:
            warn("%s no está registrado en memoria/datos.json" % rel)
        dj = os.path.join(carpeta, "dato.json")
        if not os.path.exists(dj):
            continue
        try:
            dd = json.load(open(dj, encoding="utf-8"))
        except json.JSONDecodeError as e:
            err("%s/dato.json inválido: %s" % (rel, e)); continue
        reg = registrados.get(rel)
        if reg and reg.get("estado") != dd.get("estado"):
            e_reg, e_d = reg.get("estado"), dd.get("estado")
            if e_d == "borrador" or "incompleto" in (e_reg, e_d):
                err("%s: dato.json dice estado %r y memoria/datos.json %r (corre ensamblar.py <sesion> --solo-estado --estado %s)" % (rel, e_d, e_reg, e_reg))
            else:
                warn("%s: dato.json dice estado %r y memoria/datos.json %r" % (rel, e_d, e_reg))
        if dd.get("tipo") != "dato":
            err("%s: dato.json debe llevar tipo \"dato\"" % rel)
        if "tuits" in dd:
            err("%s: dato.json no lleva tuits[] (es un dato, no un hilo)" % rel)
        t = dd.get("tuit")
        if not isinstance(t, dict):
            err("%s: dato.json sin tuit{}" % rel); continue
        texto = t.get("texto") or ""
        peso = peso_x(texto)
        if not 40 <= peso <= 280:
            err("%s: el texto pesa %d en X (debe ser 40–280)" % (rel, peso))
        if RE_LINK.search(texto):
            err("%s: el texto lleva enlace o dominio" % rel)
        img = t.get("imagen") or "dato.png"
        if not os.path.exists(os.path.join(carpeta, img)):
            err("%s: falta la imagen %s" % (rel, img))
        alt = (t.get("alt_text") or "").strip()
        if not 20 <= len(alt) <= 1000:
            err("%s: alt_text debe tener 20–1000 caracteres (%d)" % (rel, len(alt)))
        if paletas and dd.get("paleta") not in paletas:
            err("%s: paleta %r desconocida" % (rel, dd.get("paleta")))
        if dd.get("modo") and dd["modo"] not in MODOS["dato"]:
            err("%s: dato.json modo %r no está en %s" % (rel, dd.get("modo"), MODOS["dato"]))


def validar_ideas(paletas):
    if not os.path.exists(_ideas.BANCO):
        return
    d = cargar(os.path.relpath(_ideas.BANCO, RAIZ))
    if not d:
        return
    hilos = (cargar("memoria/hilos.json") or {}).get("hilos", [])
    hids = {h.get("id") for h in hilos}
    ids = set()
    for i, idea in enumerate(d.get("ideas", [])):
        iid = idea.get("id") or "ideas[%d]" % i
        if not re.fullmatch(r"[a-z0-9-]+", str(idea.get("id") or "")):
            err("ideas[%d] id %r no es un slug" % (i, idea.get("id")))
        if iid in ids:
            err("ideas: id repetido %s" % iid)
        ids.add(iid)
        for p in _ideas.validar_idea(idea, paletas):
            err("ideas %s: %s" % (iid, p))
        if idea.get("estado") not in _ideas.ESTADOS:
            err("ideas %s: estado %r no está en %s" % (iid, idea.get("estado"), _ideas.ESTADOS))
        if idea.get("estado") == "hecha" and idea.get("hilo_id") not in hids:
            err("ideas %s: hecha con hilo_id %r que no está en memoria/hilos.json" % (iid, idea.get("hilo_id")))
    if d.get("ideas") and not any(i.get("estado") == "pendiente" for i in d["ideas"]):
        warn("ideas: el banco no tiene ninguna idea pendiente (/hilo sin tema no tendrá de dónde elegir): corre /ideas")
    estado = {idea.get("id"): idea.get("estado") for idea in d.get("ideas", [])}
    for h in hilos:
        if h.get("idea_id") and estado.get(h["idea_id"]) not in ("hecha", "en_curso"):
            warn("hilo %s apunta a la idea %s (%s): corre python3 scripts/ideas.py --conciliar" % (
                h.get("id"), h["idea_id"], estado.get(h["idea_id"], "no existe")))


def _hoy():
    import datetime as _dt
    return _dt.date.today().isoformat()


def huerfanas(borrar=False):
    """Sesiones (sin _ al inicio) que ningún registro de memoria/ menciona por slug o ruta."""
    import shutil
    textos = " ".join(json.dumps(cargar(r) or {}, ensure_ascii=False) for r in ("memoria/hilos.json", "memoria/datos.json", "memoria/informes.json"))
    out = []
    for d in sorted(glob.glob(os.path.join(RAIZ, "sesiones", "*"))):
        n = os.path.basename(d)
        if not os.path.isdir(d) or n.startswith("_"):
            continue
        if ('"%s"' % n) in textos or ("-%s\"" % n) in textos or ("-%s/" % n) in textos:
            continue
        out.append(n)
    for n in out:
        if borrar:
            shutil.rmtree(os.path.join(RAIZ, "sesiones", n))
        print("%s sesiones/%s" % ("borrada" if borrar else "huérfana", n))
    print("[podar] %d sesión(es) huérfana(s)%s" % (len(out), "" if borrar or not out else " · make podar BORRAR=1 para borrarlas"))
    return 0


def validar_calendario():
    if not os.path.exists(_cal.CALENDARIO):
        return
    d = cargar(os.path.relpath(_cal.CALENDARIO, RAIZ))
    if not d:
        return
    ids = set()
    for i, e in enumerate(d.get("entradas", [])):
        eid = e.get("id") or "entradas[%d]" % i
        if eid in ids:
            err("calendario: id repetido %s" % eid)
        ids.add(eid)
        for p in _cal.validar_entrada(e):
            err("calendario %s: %s" % (eid, p))
        if e.get("estado") == "hecha" and e.get("pieza") and not os.path.isdir(os.path.join(RAIZ, str(e["pieza"]))):
            warn("calendario %s: hecha con pieza %s que no existe" % (eid, e["pieza"]))
        if e.get("estado") == "pendiente" and re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(e.get("fecha", ""))) and str(e["fecha"]) < _hoy():
            warn("calendario %s: fecha puntual %s ya pasó y sigue pendiente (márcala hecha o descartada con calendario.py --marcar)" % (eid, e["fecha"]))


def validar_trending():
    """M24 ideas/trending.json (si existe): TR1 del registro de /trending (lo escribe solo scripts/trending.py)."""
    import trending as _tr
    if not os.path.exists(_tr.REGISTRO):
        return
    d = cargar(os.path.relpath(_tr.REGISTRO, RAIZ))
    for p in _tr.validar(d) if d else []:
        err("M24 trending: %s" % p)


def validar_videos(paletas):
    """K1 (catálogo fijo de música de /video) y M8 (memoria/videos.json)."""
    ids_musica = set()
    rel_cat = "design/musica/catalogo.json"
    if not os.path.exists(os.path.join(RAIZ, rel_cat)):
        err("K1 falta %s (biblioteca de música de /video)" % rel_cat)
    else:
        cat = cargar(rel_cat) or {}
        por_paleta = {}
        for i, p in enumerate(cat.get("pistas", [])):
            if p.get("id") in ids_musica:
                err("K1 pista repetida %s" % p.get("id"))
            ids_musica.add(p.get("id"))
            if paletas and p.get("paleta") is not None and p.get("paleta") not in paletas:
                err("K1 pistas[%d] paleta %r desconocida" % (i, p.get("paleta")))
            try:
                import video as _vd  # noqa: E402
                malos = [t for t in (p.get("temas") or []) if t not in _vd.MUSICA_TEMAS]
                if p.get("uso"):   # de un solo flujo (la de /teatrino): no rota, así que no lleva paleta ni temas
                    if p.get("paleta") is not None or p.get("temas"):
                        err("K1 pistas[%d] %s: una pista con «uso» es de un solo flujo; quítale la paleta y los temas para que nadie más la elija" % (i, p.get("id")))
                elif not p.get("temas") or malos:
                    err("K1 pistas[%d] %s: «temas» de video.MUSICA_TEMAS (la música va por tema)%s"
                        % (i, p.get("id"), " · desconocidos: %s" % ", ".join(malos) if malos else ""))
            except ImportError:
                pass
            if not os.path.exists(os.path.join(RAIZ, "design", "musica", str(p.get("archivo", "")))):
                err("K1 pistas[%d] falta design/musica/%s" % (i, p.get("archivo")))
            por_paleta[p.get("paleta")] = por_paleta.get(p.get("paleta"), 0) + 1
        for pal in paletas or []:
            if por_paleta.get(pal, 0) < 2:
                err("K1 la paleta %s tiene %d pista(s) de música; se piden ≥ 2" % (pal, por_paleta.get(pal, 0)))
    # K2: biblioteca fija de efectos de /video (design/sfx/), comprobada por scripts/sfx.py
    try:
        import sfx as _sfx  # noqa: E402
        for x in _sfx.fallas_k2():
            err(x)
    except Exception as e:  # noqa: BLE001
        err("K2 scripts/sfx.py: %s" % e)
    # K3: biblioteca fija de iconos de /video (design/iconos/), solo si está importada (scripts/iconos.py)
    if os.path.exists(os.path.join(RAIZ, "design", "iconos", "catalogo.json")):
        try:
            import iconos as _iconos  # noqa: E402
            for x in _iconos.fallas_k3():
                err("K3 " + x)
        except Exception as e:  # noqa: BLE001
            err("K3 scripts/iconos.py: %s" % e)
    # K4: biblioteca de animaciones de la escena explica (video/animaciones/, scripts/animaciones.py)
    if os.path.isdir(os.path.join(RAIZ, "video", "animaciones")):
        try:
            import animaciones as _anim  # noqa: E402
            for x in _anim.fallas_k4():
                err("K4 " + x)
        except Exception as e:  # noqa: BLE001
            err("K4 scripts/animaciones.py: %s" % e)
    # K5: los módulos de la mesa (video/mesa/modulos/, scripts/mesa_modulo.py): el catálogo coincide con sus archivos
    if os.path.exists(os.path.join(RAIZ, "video", "mesa", "modulos", "catalogo.json")):
        try:
            import mesa_modulo as _mm  # noqa: E402
            for x in _mm.fallas_k5():
                err(x)
        except Exception as e:  # noqa: BLE001
            err("K5 scripts/mesa_modulo.py: %s" % e)
    rel_mem = "memoria/videos.json"
    if not os.path.exists(os.path.join(RAIZ, rel_mem)):  # ausente = ok: memoria.py lo crea con el primer video
        return
    d = cargar(rel_mem) or {}
    ids = set()
    for i, v in enumerate(d.get("videos", [])):
        for campo in ("id", "fecha", "slug", "hilo_id", "paleta", "duracion", "duracion_s", "n_escenas", "musica",
                      "ruta_video", "ruta_hilo", "estado"):
            if campo not in v:
                err("M8 videos[%d] sin %s" % (i, campo))
        if v.get("id") in ids:
            err("M8 videos: id repetido %s" % v.get("id"))
        ids.add(v.get("id"))
        if v.get("duracion") not in ("corto", "medio", "largo"):
            err("M8 videos[%d] duracion %r no es corto|medio|largo" % (i, v.get("duracion")))
        if v.get("estado") not in ("listo", "publicado", "incompleto"):
            err("M8 videos[%d] estado %r" % (i, v.get("estado")))
        if paletas and v.get("paleta") not in paletas:
            err("M8 videos[%d] paleta %r desconocida" % (i, v.get("paleta")))
        if ids_musica and v.get("musica") not in ids_musica:
            err("M8 videos[%d] música %r no está en el catálogo" % (i, v.get("musica")))
        rv, rh = str(v.get("ruta_video", "")), str(v.get("ruta_hilo", ""))
        if os.path.isabs(rv) or os.path.isabs(rh):
            err("M8 videos[%d] rutas deben ser relativas a la raíz" % i)
            continue
        if not os.path.exists(os.path.join(RAIZ, rv, "guion.json")):
            err("M8 videos[%d] %s sin guion.json" % (i, rv))
        elif not os.path.exists(os.path.join(RAIZ, rv, "video.mp4")):
            warn("M8 videos[%d] %s/video.mp4 no está (fuera de git: se regenera con /video)" % (i, rv))
        if not os.path.exists(os.path.join(RAIZ, rh, "hilo.json")):
            err("M8 videos[%d] ruta_hilo %s sin hilo.json" % (i, rh))


def validar_historias(paletas):
    """M10 memoria/historias.json (registro de /historia)."""
    rel_mem = "memoria/historias.json"
    if not os.path.exists(os.path.join(RAIZ, rel_mem)):  # ausente = ok: memoria.py lo crea con la primera historia
        return
    d = cargar(rel_mem) or {}
    musica = {p.get("id") for p in (cargar("design/musica/catalogo.json") or {}).get("pistas", [])}
    ids, slugs = set(), set()
    for i, v in enumerate(d.get("historias", [])):
        for campo in ("id", "slug", "fecha", "ruta", "paleta", "musica", "duracion_s", "estado", "frases"):
            if campo not in v:
                err("M10 historias[%d] sin %s" % (i, campo))
        for clave, vistos in (("id", ids), ("slug", slugs)):
            if v.get(clave) in vistos:
                err("M10 historias: %s repetido %s" % (clave, v.get(clave)))
            vistos.add(v.get(clave))
        if v.get("estado") not in ("listo", "publicado", "incompleto"):
            err("M10 historias[%d] estado %r" % (i, v.get("estado")))
        if paletas and v.get("paleta") not in paletas:
            err("M10 historias[%d] paleta %r desconocida" % (i, v.get("paleta")))
        if v.get("musica") not in musica:
            err("M10 historias[%d] música %r no está en el catálogo" % (i, v.get("musica")))
        r = str(v.get("ruta", ""))
        if os.path.isabs(r):
            err("M10 historias[%d] la ruta debe ser relativa a la raíz" % i)
            continue
        for f in ("guion.json", "fuentes.md", "cronologia.md", "caption.md"):
            if not os.path.exists(os.path.join(RAIZ, r, f)):
                err("M10 historias[%d] %s sin %s" % (i, r, f))
        g = cargar(os.path.join(r, "guion.json")) if os.path.exists(os.path.join(RAIZ, r, "guion.json")) else {}
        if g and g.get("tipo") != "historia":
            err("M10 historias[%d] %s/guion.json no es de /historia (tipo %r)" % (i, r, g.get("tipo")))
        if not os.path.exists(os.path.join(RAIZ, r, "video.mp4")):
            warn("M10 historias[%d] %s/video.mp4 no está (fuera de git: se regenera con /historia)" % (i, r))


def validar_sabias(paletas):
    """M13 memoria/sabias.json (registro de /sabias)."""
    rel_mem = "memoria/sabias.json"
    if not os.path.exists(os.path.join(RAIZ, rel_mem)):  # ausente = ok: memoria.py lo crea con el primero
        return
    d = cargar(rel_mem) or {}
    musica = {p.get("id") for p in (cargar("design/musica/catalogo.json") or {}).get("pistas", [])}
    ids, slugs = set(), set()
    for i, v in enumerate(d.get("sabias", [])):
        for campo in ("id", "slug", "fecha", "ruta", "dato", "paleta", "musica", "duracion_s", "estado", "frases"):
            if campo not in v:
                err("M13 sabias[%d] sin %s" % (i, campo))
        for clave, vistos in (("id", ids), ("slug", slugs)):
            if v.get(clave) in vistos:
                err("M13 sabias: %s repetido %s" % (clave, v.get(clave)))
            vistos.add(v.get(clave))
        if v.get("estado") not in ("listo", "publicado", "incompleto"):
            err("M13 sabias[%d] estado %r" % (i, v.get("estado")))
        if paletas and v.get("paleta") not in paletas:
            err("M13 sabias[%d] paleta %r desconocida" % (i, v.get("paleta")))
        if v.get("musica") not in musica:
            err("M13 sabias[%d] música %r no está en el catálogo" % (i, v.get("musica")))
        r = str(v.get("ruta", ""))
        if os.path.isabs(r):
            err("M13 sabias[%d] la ruta debe ser relativa a la raíz" % i)
            continue
        for f in ("guion.json", "caption.md"):
            if not os.path.exists(os.path.join(RAIZ, r, f)):
                err("M13 sabias[%d] %s sin %s" % (i, r, f))
        g = cargar(os.path.join(r, "guion.json")) if os.path.exists(os.path.join(RAIZ, r, "guion.json")) else {}
        if g and g.get("tipo") != "sabias":
            err("M13 sabias[%d] %s/guion.json no es de /sabias (tipo %r)" % (i, r, g.get("tipo")))
        if not os.path.exists(os.path.join(RAIZ, r, "video.mp4")):
            warn("M13 sabias[%d] %s/video.mp4 no está (fuera de git: se regenera con /sabias)" % (i, r))


def validar_video3d(paletas):
    """M21 memoria/videos3d.json (registro de /video-3d)."""
    rel_mem = "memoria/videos3d.json"
    if not os.path.exists(os.path.join(RAIZ, rel_mem)):  # ausente = ok: memoria.py lo crea con el primero
        return
    d = cargar(rel_mem) or {}
    musica = {p.get("id") for p in (cargar("design/musica/catalogo.json") or {}).get("pistas", [])}
    estilos = {e.get("id") for e in (cargar("design/sets3d/estilos.json") or {}).get("estilos", [])}
    ids, slugs = set(), set()
    for i, v in enumerate(d.get("videos3d", [])):
        for campo in ("id", "slug", "fecha", "ruta", "estilo", "set", "gancho", "cierre", "paleta", "musica", "duracion_s", "estado"):
            if campo not in v:
                err("M21 videos3d[%d] sin %s" % (i, campo))
        for clave, vistos in (("id", ids), ("slug", slugs)):
            if v.get(clave) in vistos:
                err("M21 videos3d: %s repetido %s" % (clave, v.get(clave)))
            vistos.add(v.get(clave))
        if v.get("estado") not in ("listo", "publicado", "incompleto"):
            err("M21 videos3d[%d] estado %r" % (i, v.get("estado")))
        if paletas and v.get("paleta") not in paletas:
            err("M21 videos3d[%d] paleta %r desconocida" % (i, v.get("paleta")))
        teatrino = v.get("motor") == "teatrino"   # /teatrino: telones 2D y un objeto 3D (scripts/teatrino.py): sin estilo ni set
        if v.get("modo") is not None and v.get("modo") not in ("pueblo", "relieve", "express", "hipotesis", "teatrino"):   # m784: video3d.js también admite la saga hipotesis
            err("M21 videos3d[%d] modo %r (pueblo, relieve o hipotesis: las sagas de /video-3d; express: /noticia-express; teatrino: /teatrino)" % (i, v.get("modo")))
        if teatrino != (v.get("modo") == "teatrino"):
            err("M21 videos3d[%d] el modo teatrino y el motor teatrino van juntos (modo %r, motor %r)" % (i, v.get("modo"), v.get("motor")))
        if teatrino and v.get("objeto") not in ((cargar("design/teatrino/catalogo.json") or {}).get("objetos") or {}):
            err("M21 videos3d[%d] objeto %r no está en design/teatrino/catalogo.json" % (i, v.get("objeto")))
        if v.get("musica") not in musica:
            err("M21 videos3d[%d] música %r no está en el catálogo" % (i, v.get("musica")))
        if teatrino:
            pass
        elif estilos and v.get("estilo") not in estilos:
            err("M21 videos3d[%d] estilo %r no está en design/sets3d/estilos.json (un solo estilo por video)" % (i, v.get("estilo")))
        if teatrino or (v.get("set") is None and v.get("mundos")):   # un video con varios mundos, todos esquema: no usa set de geodatos
            pass
        elif not os.path.isdir(os.path.join(RAIZ, "design", "sets3d", str(v.get("set")))):
            err("M21 videos3d[%d] set %r no existe en design/sets3d/" % (i, v.get("set")))
        r = str(v.get("ruta", ""))
        if os.path.isabs(r):
            err("M21 videos3d[%d] la ruta debe ser relativa a la raíz" % i)
            continue
        for f in ("guion.json", "teatro.json" if teatrino else "maqueta.json", "fuentes.md"):
            if not os.path.exists(os.path.join(RAIZ, r, f)):
                err("M21 videos3d[%d] %s sin %s" % (i, r, f))
        g = cargar(os.path.join(r, "guion.json")) if os.path.exists(os.path.join(RAIZ, r, "guion.json")) else {}
        if g and g.get("tipo") != "video3d":
            err("M21 videos3d[%d] %s/guion.json no es de /video-3d (tipo %r)" % (i, r, g.get("tipo")))
        if g and len({x.get("estilo") for x in [g.get("estilo") or {}]} | {e["estilo"] for e in g.get("escenas") or [] if isinstance(e, dict) and "estilo" in e}) > 1:
            err("M21 videos3d[%d] %s mezcla estilos: va uno solo por video" % (i, r))
        if not os.path.exists(os.path.join(RAIZ, r, "video.mp4")):
            warn("M21 videos3d[%d] %s/video.mp4 no está (fuera de git: se regenera con /video-3d)" % (i, r))


def validar_express_historia(paletas):
    """M23 memoria/express_historia.json (registro de /noticia-express-historia: la noticia express en mesa de archivo)."""
    rel_mem = "memoria/express_historia.json"
    if not os.path.exists(os.path.join(RAIZ, rel_mem)):  # ausente = ok: memoria.py --express-historia lo crea con la primera
        return
    d = cargar(rel_mem) or {}
    musica = {p.get("id") for p in (cargar("design/musica/catalogo.json") or {}).get("pistas", [])}
    ids = set()
    for i, v in enumerate(d.get("express_historia", [])):
        for campo in ("id", "slug", "fecha", "ruta", "modo", "evento", "paleta", "musica", "duracion_s", "estado", "frases"):
            if campo not in v:
                err("M23 express_historia[%d] sin %s" % (i, campo))
        if v.get("id") in ids:
            err("M23 express_historia: id repetido %s" % v.get("id"))
        ids.add(v.get("id"))
        if v.get("estado") not in ("listo", "publicado", "incompleto"):
            err("M23 express_historia[%d] estado %r" % (i, v.get("estado")))
        if v.get("modo") != "express":
            err("M23 express_historia[%d] modo %r: es «express» (un extra en /agenda)" % (i, v.get("modo")))
        ev = v.get("evento") if isinstance(v.get("evento"), dict) else {}
        for campo in ("tipo", "que", "cuando"):
            if not ev.get(campo):
                err("M23 express_historia[%d] evento sin %s" % (i, campo))
        if paletas and v.get("paleta") not in paletas:
            err("M23 express_historia[%d] paleta %r desconocida" % (i, v.get("paleta")))
        if v.get("musica") not in musica:
            err("M23 express_historia[%d] música %r no está en el catálogo" % (i, v.get("musica")))
        if isinstance(v.get("duracion_s"), (int, float)) and v["duracion_s"] > 60.5:
            err("M23 express_historia[%d] dura %.1f s: una noticia express va en ≤ 60 s (NX7)" % (i, v["duracion_s"]))
        r = str(v.get("ruta", ""))
        if os.path.isabs(r):
            err("M23 express_historia[%d] la ruta debe ser relativa a la raíz" % i)
            continue
        for f in ("guion.json", "caption.md", "fuentes.md", "evento.json"):
            if not os.path.exists(os.path.join(RAIZ, r, f)):
                err("M23 express_historia[%d] %s sin %s" % (i, r, f))
        g = cargar(os.path.join(r, "guion.json")) if os.path.exists(os.path.join(RAIZ, r, "guion.json")) else {}
        if g and g.get("tipo") != "express_historia":
            err("M23 express_historia[%d] %s/guion.json no es de /noticia-express-historia (tipo %r)" % (i, r, g.get("tipo")))
        if not os.path.exists(os.path.join(RAIZ, r, "video.mp4")):
            warn("M23 express_historia[%d] %s/video.mp4 no está (fuera de git)" % (i, r))


def validar_congreso(paletas):
    """M19 memoria/congreso.json (registro de /congreso)."""
    rel_mem = "memoria/congreso.json"
    if not os.path.exists(os.path.join(RAIZ, rel_mem)):  # ausente = ok: memoria.py --congreso lo crea con el primero
        return
    d = cargar(rel_mem) or {}
    musica = {p.get("id") for p in (cargar("design/musica/catalogo.json") or {}).get("pistas", [])}
    ids = set()
    for i, v in enumerate(d.get("congreso", [])):
        for campo in ("id", "slug", "fecha", "ruta", "iniciativa", "votacion", "nombrados", "paleta", "musica", "duracion_s", "estado", "frases"):
            if campo not in v:
                err("M19 congreso[%d] sin %s" % (i, campo))
        if v.get("id") in ids:
            err("M19 congreso: id repetido %s" % v.get("id"))
        ids.add(v.get("id"))
        if v.get("estado") not in ("listo", "publicado", "incompleto"):
            err("M19 congreso[%d] estado %r" % (i, v.get("estado")))
        if paletas and v.get("paleta") not in paletas:
            err("M19 congreso[%d] paleta %r desconocida" % (i, v.get("paleta")))
        if v.get("musica") not in musica:
            err("M19 congreso[%d] música %r no está en el catálogo" % (i, v.get("musica")))
        if isinstance(v.get("duracion_s"), (int, float)) and v["duracion_s"] >= 60:
            err("M19 congreso[%d] dura %.1f s: /congreso va por debajo del minuto" % (i, v["duracion_s"]))
        lados = {x.get("voto") for x in v.get("nombrados") or []}
        if (v.get("votacion") or {}).get("contra") and v.get("nombrados") and not {"favor", "contra"} <= lados:
            err("M19 congreso[%d] nombra a un solo lado (CG4)" % i)
        r = str(v.get("ruta", ""))
        if os.path.isabs(r):
            err("M19 congreso[%d] la ruta debe ser relativa a la raíz" % i)
            continue
        for f in ("guion.json", "caption.md", "fuentes.md", "votos.csv"):
            if not os.path.exists(os.path.join(RAIZ, r, f)):
                err("M19 congreso[%d] %s sin %s" % (i, r, f))
        if not os.path.exists(os.path.join(RAIZ, r, "video.mp4")):
            warn("M19 congreso[%d] %s/video.mp4 no está (fuera de git: se regenera con /congreso)" % (i, r))


def validar_carruseles(paletas):
    """M14 memoria/carruseles.json (registro de /carrusel)."""
    rel_mem = "memoria/carruseles.json"
    if not os.path.exists(os.path.join(RAIZ, rel_mem)):  # ausente = ok: memoria.py --carrusel lo crea con el primero
        return
    d = cargar(rel_mem) or {}
    ids, origenes = set(), set()
    for i, v in enumerate(d.get("carruseles", [])):
        for campo in ("id", "slug", "fecha", "ruta", "origen", "paleta", "palabra_clave", "portada_forma", "n_laminas", "estado"):
            if campo not in v:
                err("M14 carruseles[%d] sin %s" % (i, campo))
        if v.get("id") in ids:
            err("M14 carruseles: id repetido %s" % v.get("id"))
        ids.add(v.get("id"))
        o = (v.get("origen") or {}).get("ruta")
        if o in origenes:
            err("M14 carruseles: dos carruseles del mismo original %s (rehacerlo reemplaza)" % o)
        origenes.add(o)
        if v.get("estado") not in ("listo", "publicado", "incompleto"):
            err("M14 carruseles[%d] estado %r" % (i, v.get("estado")))
        if paletas and v.get("paleta") not in paletas:
            err("M14 carruseles[%d] paleta %r desconocida" % (i, v.get("paleta")))
        r = str(v.get("ruta", ""))
        if os.path.isabs(r) or (o and os.path.isabs(str(o))):
            err("M14 carruseles[%d] las rutas deben ser relativas a la raíz" % i)
            continue
        if o and not os.path.isdir(os.path.join(RAIZ, str(o))):
            err("M14 carruseles[%d] el original %s no existe" % (i, o))
        for f in ("carrusel.json", "caption.md", "alt.md"):
            if not os.path.exists(os.path.join(RAIZ, r, f)):
                err("M14 carruseles[%d] %s sin %s" % (i, r, f))
        for k in range(1, int(v.get("n_laminas") or 0) + 1):
            if not os.path.exists(os.path.join(RAIZ, r, "lamina_%02d.png" % k)):
                err("M14 carruseles[%d] %s sin lamina_%02d.png" % (i, r, k))
        c = cargar(os.path.join(r, "carrusel.json")) if os.path.exists(os.path.join(RAIZ, r, "carrusel.json")) else {}
        if c and c.get("tipo") != "carrusel":
            err("M14 carruseles[%d] %s/carrusel.json no es de /carrusel (tipo %r)" % (i, r, c.get("tipo")))


def validar_explicaciones(paletas):
    """M12 memoria/explicaciones.json (registro de /explica)."""
    rel_mem = "memoria/explicaciones.json"
    if not os.path.exists(os.path.join(RAIZ, rel_mem)):  # ausente = ok: memoria.py --explica lo crea con la primera
        return
    d = cargar(rel_mem) or {}
    musica = {p.get("id") for p in (cargar("design/musica/catalogo.json") or {}).get("pistas", [])}
    ids, slugs = set(), set()
    for i, v in enumerate(d.get("explicaciones", [])):
        for campo in ("id", "slug", "fecha", "ruta", "paleta", "musica", "duracion_s", "estado", "frases"):
            if campo not in v:
                err("M12 explicaciones[%d] sin %s" % (i, campo))
        for clave, vistos in (("id", ids), ("slug", slugs)):
            if v.get(clave) in vistos:
                err("M12 explicaciones: %s repetido %s" % (clave, v.get(clave)))
            vistos.add(v.get(clave))
        if v.get("estado") not in ("listo", "publicado", "incompleto"):
            err("M12 explicaciones[%d] estado %r" % (i, v.get("estado")))
        if paletas and v.get("paleta") not in paletas:
            err("M12 explicaciones[%d] paleta %r desconocida" % (i, v.get("paleta")))
        if v.get("musica") not in musica:
            err("M12 explicaciones[%d] música %r no está en el catálogo" % (i, v.get("musica")))
        r = str(v.get("ruta", ""))
        if os.path.isabs(r):
            err("M12 explicaciones[%d] la ruta debe ser relativa a la raíz" % i)
            continue
        for f in ("guion.json", "fuentes.md", "ejemplos.md", "caption.md"):
            if not os.path.exists(os.path.join(RAIZ, r, f)):
                err("M12 explicaciones[%d] %s sin %s" % (i, r, f))
        g = cargar(os.path.join(r, "guion.json")) if os.path.exists(os.path.join(RAIZ, r, "guion.json")) else {}
        if g and g.get("tipo") != "explica":
            err("M12 explicaciones[%d] %s/guion.json no es de /explica (tipo %r)" % (i, r, g.get("tipo")))
        if v.get("modo", "explica") != "explica":
            err("M12 explicaciones[%d] modo %r (solo explica)" % (i, v.get("modo")))
        if not os.path.exists(os.path.join(RAIZ, r, "video.mp4")):
            warn("M12 explicaciones[%d] %s/video.mp4 no está (fuera de git: se regenera con /explica)" % (i, r))


FLUJOS_MEJORA = _mc.FLUJOS   # m767: una sola lista (scripts/mejoras_comun.py), la misma que exige `memoria.py --mejoras` al escribir


def validar_agendas():
    """M18 agenda/<AAAA-Wnn>/agenda.json (el plan de publicación de /agenda): AG1–AG9 en las semanas que no terminaron."""
    import datetime as _dt
    sys.path.insert(0, os.path.join(RAIZ, "scripts"))
    import agenda as _ag
    hoy = _dt.date.today().isoformat()
    for p in sorted(glob.glob(os.path.join(RAIZ, "agenda", "*", "agenda.json"))):
        A = cargar(os.path.relpath(p, RAIZ)) or {}
        if (A.get("hasta") or "") < hoy:
            continue
        for x in _ag.revisar(A, os.path.join(RAIZ, A.get("memoria") or "memoria")):
            err("M18 %s: %s" % (os.path.relpath(p, RAIZ), x))


def validar_publicacion():
    """M25 memoria/publicacion.json (el tablero local; lo escribe solo scripts/tablero.py)."""
    if not os.path.exists(os.path.join(RAIZ, "memoria", "publicacion.json")):   # ausente = ok: lo crea el primer cambio
        return
    sys.path.insert(0, os.path.join(RAIZ, "scripts"))
    import tablero as _tb
    for x in _tb.revisar(RAIZ):
        err("M25 %s" % x)


def validar_series():
    """M16 memoria/series.json (registro de /serie)."""
    if not os.path.exists(os.path.join(RAIZ, "memoria", "series.json")):  # ausente = ok: memoria.py --serie lo crea
        return
    sys.path.insert(0, os.path.join(RAIZ, "scripts"))
    import serie as _serie
    ids = set()
    for i, v in enumerate((cargar("memoria/series.json") or {}).get("series", [])):
        for campo in ("id", "slug", "tema", "motor", "fecha", "carpeta", "n_partes", "estado", "partes"):
            if campo not in v:
                err("M16 series[%d] sin %s" % (i, campo))
        if v.get("id") in ids:
            err("M16 series: id repetido %s" % v.get("id"))
        ids.add(v.get("id"))
        if v.get("motor") not in _serie.MOTORES:
            err("M16 series[%d] motor %r" % (i, v.get("motor")))
        sj = os.path.join(RAIZ, v.get("carpeta") or "", "serie.json")
        if os.path.isabs(str(v.get("carpeta", ""))) or not os.path.isfile(sj):
            err("M16 series[%d] %s sin serie.json" % (i, v.get("carpeta")))
            continue
        for x in _serie.revisar_serie(cargar(os.path.relpath(sj, RAIZ))):
            err("%s (%s)" % (x, v.get("carpeta")))


def validar_youtube():
    """M20 memoria/youtube.json (registro de /youtube-long)."""
    if not os.path.exists(os.path.join(RAIZ, "memoria", "youtube.json")):  # ausente = ok: memoria.py --youtube lo crea
        return
    ids = set()
    for i, v in enumerate((cargar("memoria/youtube.json") or {}).get("videos", [])):
        for campo in ("id", "slug", "serie", "carpeta", "fecha", "duracion_s", "titulo", "capitulos", "estado"):
            if campo not in v:
                err("M20 youtube[%d] sin %s" % (i, campo))
        if v.get("id") in ids:
            err("M20 youtube: id repetido %s" % v.get("id"))
        ids.add(v.get("id"))
        if v.get("estado") not in ("publicable", "publicado"):
            err("M20 youtube[%d] estado %r" % (i, v.get("estado")))
        if not os.path.isfile(os.path.join(RAIZ, v.get("serie") or "", "")) and not os.path.isfile(os.path.join(RAIZ, str(v.get("serie")))):
            err("M20 youtube[%d] serie %s no existe" % (i, v.get("serie")))
        car = os.path.join(RAIZ, v.get("carpeta") or "")
        for req in ("guion.json", "caption.md", "capitulos.json", "miniatura.png"):
            if not os.path.isfile(os.path.join(car, req)):
                err("M20 youtube[%d] %s sin %s" % (i, v.get("carpeta"), req))
        caps = v.get("capitulos") or []
        if len(caps) < 3 or (caps and caps[0].get("t") != 0):
            err("M20 youtube[%d] capítulos: ≥ 3 y el primero en 0:00" % i)
        for a_, b_ in zip(caps, caps[1:]):
            if (b_.get("t") or 0) - (a_.get("t") or 0) < 10:
                err("M20 youtube[%d] el capítulo %s dura < 10 s" % (i, a_.get("numero")))
        if not os.path.isfile(os.path.join(car, "video.mp4")):
            print("AVISO M20 youtube[%d] %s sin video.mp4 (fuera de git)" % (i, v.get("carpeta")))


def validar_metricas():
    """M17 memoria/metricas.json (métricas reales de las piezas publicadas, /analyze-improve)."""
    if not os.path.exists(os.path.join(RAIZ, "memoria", "metricas.json")):  # ausente = ok: metricas.py importar lo crea
        return
    sys.path.insert(0, os.path.join(RAIZ, "scripts"))
    import metricas
    for x in metricas.revisar(cargar("memoria/metricas.json")):
        err(x)
    pend = [p.get("id") for p in (cargar("memoria/metricas.json") or {}).get("publicaciones", []) if p.get("vinculo") == "pendiente"]
    if pend:
        warn("M17 %d publicaciones sin vincular (metricas.py vincular --fijar PUB FLUJO:ID o --ajena PUB): %s" % (len(pend), ", ".join(pend[:5])))


def validar_mejoras():
    """M11 memoria/mejoras.json (las mejoras al framework que lista el reporte de cada video)."""
    rel_mem = "memoria/mejoras.json"
    if not os.path.exists(os.path.join(RAIZ, rel_mem)):  # ausente = ok: memoria.py --mejoras lo crea
        return
    ids = set()
    for i, m in enumerate((cargar(rel_mem) or {}).get("mejoras", [])):
        sin_arreglo = m.get("tipo_arreglo") == "nada"   # una observada va sin archivo ni propuesta
        for campo in ("id", "fecha", "flujo", "area", "archivo", "problema", "propuesta", "estado"):
            if not m.get(campo) and not (sin_arreglo and campo in ("archivo", "propuesta")):
                err("M11 mejoras[%d] sin %s" % (i, campo))
        # desde TIPO_DESDE cada mejora dice qué arreglo pide y de qué clase es (mejoras_comun.falla_tipo)
        if m.get("tipo_arreglo") is not None or str(m.get("fecha")) >= _mc.TIPO_DESDE:
            mal = _mc.falla_tipo(m)
            if mal:
                err("M11 mejoras[%d] %s: %s" % (i, m.get("id"), mal[:160]))
            if (m.get("estado") == "observada" and not sin_arreglo) or (m.get("estado") == "pendiente" and sin_arreglo):
                err("M11 mejoras[%d] %s: «observada» es el estado de una mejora de tipo «nada» (que no queda pendiente: se observa, se cierra o se descarta)" % (i, m.get("id")))
        if not re.match(r"^m\d{3,}$", str(m.get("id"))) or m.get("id") in ids:
            err("M11 mejoras[%d] id %r inválido o repetido" % (i, m.get("id")))
        ids.add(m.get("id"))
        if m.get("flujo") not in FLUJOS_MEJORA:
            err("M11 mejoras[%d] flujo %r (%s)" % (i, m.get("flujo"), "|".join(FLUJOS_MEJORA)))
        if m.get("estado") not in _mc.ESTADOS:
            err("M11 mejoras[%d] estado %r" % (i, m.get("estado")))
        if os.path.isabs(str(m.get("archivo", ""))):
            err("M11 mejoras[%d] el archivo debe ser relativo a la raíz" % i)
        # m836: los campos del cierre y de la repetición, si vienen, con su forma
        if m.get("commit") is not None and not (isinstance(m["commit"], str) and _mc.RE_COMMIT.match(m["commit"]) and m.get("estado") == "hecha"):
            err("M11 mejoras[%d] `commit` es el hash (7–40 hexadecimales) de una mejora hecha" % i)
        if m.get("veces") is not None and not (isinstance(m["veces"], int) and not isinstance(m["veces"], bool) and m["veces"] >= 2):
            err("M11 mejoras[%d] `veces` es un entero ≥ 2 (cuántas corridas la encontraron)" % i)
        if m.get("ambito") is not None and m["ambito"] != "pieza":
            err("M11 mejoras[%d] `ambito` solo se guarda cuando es «pieza»" % i)
        if m.get("fundida_en") is not None and not (m.get("estado") == "descartada" and re.match(r"^m\d{3,}$", str(m["fundida_en"])) and m["fundida_en"] != m.get("id")):
            err("M11 mejoras[%d] `fundida_en` es el id de la mejora que la absorbió, y la fundida queda descartada" % i)
        if m.get("reincide") is not None and m["reincide"] not in ids:
            err("M11 mejoras[%d] `reincide` %r no es el id de una mejora anterior" % (i, m.get("reincide")))


def validar_costos():
    """M22 memoria/costos.json (lo que midió costo.py de cada corrida de Workflow; lo escribe memoria.py --costo)."""
    rel_mem = "memoria/costos.json"
    if not os.path.exists(os.path.join(RAIZ, rel_mem)):  # ausente = ok: memoria.py --costo lo crea
        return
    import memoria as _mem
    num = lambda v: isinstance(v, (int, float)) and not isinstance(v, bool)   # noqa: E731
    runs = set()
    for i, c in enumerate((cargar(rel_mem) or {}).get("costos", [])):
        for campo in ("pieza", "flujo", "run", "fecha", "minutos", "agentes", "tokens"):
            if c.get(campo) in (None, ""):
                err("M22 costos[%d] sin %s" % (i, campo))
        if c.get("run") in runs:
            err("M22 costos: run repetido %s (registrar la misma corrida reemplaza)" % c.get("run"))
        runs.add(c.get("run"))
        if c.get("flujo") not in _mem.FLUJOS_COSTO:
            err("M22 costos[%d] flujo %r (%s)" % (i, c.get("flujo"), "|".join(_mem.FLUJOS_COSTO)))
        if not re.match(r"^\d{4}-\d{2}-\d{2}$", str(c.get("fecha"))):
            err("M22 costos[%d] fecha %r (va AAAA-MM-DD)" % (i, c.get("fecha")))
        tk = c.get("tokens") if isinstance(c.get("tokens"), dict) else {}
        if not num(c.get("minutos")) or c["minutos"] < 0 or not num(c.get("agentes")) or c["agentes"] < 1 \
                or not num(tk.get("total")) or tk["total"] < 0:
            err("M22 costos[%d] minutos (≥ 0), agentes (≥ 1) y tokens.total (≥ 0) deben ser números" % i)
        if "minutos_pieza" in c and (not num(c["minutos_pieza"]) or c["minutos_pieza"] <= 0):
            err("M22 costos[%d] minutos_pieza %r (el reloj hasta la entrega va > 0)" % (i, c["minutos_pieza"]))
        if "minutos_activos" in c and (not num(c["minutos_activos"]) or c["minutos_activos"] < 0):   # m590
            err("M22 costos[%d] minutos_activos %r (lo que trabajaron los agentes va ≥ 0)" % (i, c["minutos_activos"]))
        if "minutos_producir" in c and (not num(c["minutos_producir"]) or c["minutos_producir"] <= 0):
            err("M22 costos[%d] minutos_producir %r (los pasos de producir.log van > 0)" % (i, c["minutos_producir"]))
        if os.path.isabs(str(c.get("entrega", ""))):
            err("M22 costos[%d] la entrega debe ser relativa a la raíz" % i)
        if c.get("flujo") in _mem.FLUJOS_COSTO and c.get("pieza") and not _mem.resolver_pieza(c["flujo"], c["pieza"])[1]:
            warn("M22 costos[%d] la pieza %s no está en el registro de /%s" % (i, c["pieza"], c["flujo"]))


def validar_noticias(paletas):
    """M9 memoria/noticias.json (el histórico de /noticias: el flujo se retiró el 2026-11-14 y el registro ya no crece)."""
    rel_mem = "memoria/noticias.json"
    if not os.path.exists(os.path.join(RAIZ, rel_mem)):  # ausente = ok
        return
    d = cargar(rel_mem) or {}
    musica = {p.get("id") for p in (cargar("design/musica/catalogo.json") or {}).get("pistas", [])}
    ids = set()
    for i, v in enumerate(d.get("noticieros", [])):
        for campo in ("id", "fecha", "ruta", "paleta", "musica", "duracion_s", "estado", "noticias"):
            if campo not in v:
                err("M9 noticieros[%d] sin %s" % (i, campo))
        if v.get("id") in ids:
            err("M9 noticieros: id repetido %s" % v.get("id"))
        ids.add(v.get("id"))
        if v.get("estado") not in ("listo", "publicado", "incompleto"):
            err("M9 noticieros[%d] estado %r" % (i, v.get("estado")))
        if paletas and v.get("paleta") not in paletas:
            err("M9 noticieros[%d] paleta %r desconocida" % (i, v.get("paleta")))
        if v.get("musica") not in musica:
            err("M9 noticieros[%d] música %r no está en el catálogo" % (i, v.get("musica")))
        r = str(v.get("ruta", ""))
        if os.path.isabs(r):
            err("M9 noticieros[%d] la ruta debe ser relativa a la raíz" % i)
            continue
        for f in ("guion.json", "fuentes.md", "caption.md"):
            if not os.path.exists(os.path.join(RAIZ, r, f)):
                err("M9 noticieros[%d] %s sin %s" % (i, r, f))
        if not os.path.exists(os.path.join(RAIZ, r, "video.mp4")):
            warn("M9 noticieros[%d] %s/video.mp4 no está (fuera de git; /noticias se retiró: ya no se regenera)" % (i, r))
        for k, x in enumerate(v.get("noticias") or []):
            if not x.get("titular") or not x.get("urls"):
                err("M9 noticieros[%d].noticias[%d] sin titular o sin urls" % (i, k))


def validar_hashtags():
    """V5h (usuario, 2026-12-13): en todo caption.md entregado, los hashtags cierran el bloque de cada app."""
    import hashtags as HT
    for ruta in HT.entregados():
        for f in HT.revisar_md(ruta):
            err(f)


def main():
    if "--huerfanas" in sys.argv:
        return huerfanas("--borrar" in sys.argv)
    quiet = "--quiet" in sys.argv
    paletas = validar_tokens()
    validar_fuentes()
    hilos_registrados = validar_hilos(paletas)
    validar_informes(paletas, hilos_registrados)
    validar_datos(paletas)
    validar_ideas(paletas)
    validar_calendario()
    validar_trending()
    validar_videos(paletas)
    validar_noticias(paletas)
    validar_historias(paletas)
    validar_explicaciones(paletas)
    validar_sabias(paletas)
    validar_video3d(paletas)
    validar_congreso(paletas)
    validar_express_historia(paletas)
    validar_carruseles(paletas)
    validar_mejoras()
    validar_costos()
    validar_metricas()
    validar_series()
    validar_youtube()
    validar_agendas()
    validar_publicacion()
    validar_hashtags()
    for a in AVISOS:
        print("AVISO  " + a)
    for e in ERRORES:
        print("ERROR  " + e, file=sys.stderr)
    if not quiet or ERRORES:
        print("[validate] %d error(es) · %d aviso(s)" % (len(ERRORES), len(AVISOS)))
    return 1 if ERRORES else 0


if __name__ == "__main__":
    sys.exit(main())
