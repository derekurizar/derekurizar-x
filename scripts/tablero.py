#!/usr/bin/env python3
"""El tablero local (`make tablero`): el calendario, el board de videos por estado y los captions por red, en
http://127.0.0.1:4680. Lee los registros del repo; lo que cambias se guarda en memoria/publicacion.json, que escribe
SOLO este script (desde la página o desde la terminal). Solo stdlib, sin red: escucha en 127.0.0.1 y no publica nada.

Qué piezas salen: los videos y carruseles de los registros (agenda.REGISTROS), las partes entregadas de /serie, las
entregas de videos3d/ que aún no se registran, lo que está en sesiones/ sin entregar («En producción») y las órdenes de
la agenda sin terminar («Por producir»). Estas dos columnas son de solo lectura.

Estado de una pieza (derivado, nunca se guarda):
  no_publicar  el usuario la omitió                      publicado  todas sus redes están publicadas (o «no va»)
  en_parte     publicada en alguna y pendiente en otra   programado tiene fecha (la del tablero o su espacio de agenda)
  listo        entregada, sin fecha ni publicación
Una red publicada lo está por lo medido (memoria/metricas.json, que manda), por lo marcado aquí o por la agenda.

memoria/publicacion.json → piezas[] {flujo, id, estado null|omitida, fecha AAAA-MM-DD|null, hora HH:MM|null,
  redes {tiktok|instagram|facebook|youtube: {estado publicado|no_va, fecha|null, url|null}}, nota, actualizada}. Una pieza
  sin nada decidido no tiene entrada.

  servir [--puerto 4680] [--abrir]                 la página
  lista [--estado E] [--buscar TEXTO]              las piezas y su estado
  mover ID… --a listo|programado|publicado|cerrado|no_publicar [--fecha F] [--hora H] [--sin-fecha]
  red ID --red R --estado publicado|pendiente|no_va [--fecha F] [--url U]
  nota ID "<texto>"
  --check                                          M25 de validate.py: el esquema de publicacion.json
ID: el id de la pieza, o <flujo>:<id> si se repite. --raiz DIR: otro repo (pruebas).

Salida: 0 ok · 1 error · 2 uso incorrecto.
"""
import argparse
import datetime
import fcntl
import glob
import hashlib
import http.server
import json
import os
import re
import secrets
import shutil
import subprocess
import sys
import threading
import urllib.parse
import webbrowser

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import agenda as AG  # noqa: E402

PUERTO = 4680
REDES = ("tiktok", "instagram", "facebook", "youtube")
ESTADOS_RED = ("publicado", "pendiente", "no_va")
COLUMNAS = ("por_producir", "produccion", "listo", "programado", "en_parte", "publicado", "no_publicar")
# «cerrado» no es una columna: las redes pendientes pasan a «no va» y la pieza queda publicada con lo que ya tiene
DESTINOS = ("listo", "programado", "publicado", "cerrado", "no_publicar")
COMENTARIO = ("Lo que el usuario decidió sobre cada pieza en el tablero (make tablero): fecha, redes publicadas a mano, redes "
              "que no van y piezas que no se publican. Lo escribe SOLO scripts/tablero.py; lo medido en metricas.json manda.")
NOTA_MAX = 2000
RE_FECHA = re.compile(r"^\d{4}-\d{2}-\d{2}$")
RE_FECHA_HORA = re.compile(r"^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$")
RE_HORA = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
RE_MEDIO = re.compile(r"^[\w][\w.-]*\.(mp4|png|jpg|srt|md)$")
TIPOS = {".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
         ".mp4": "video/mp4", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2",
         ".srt": "text/plain; charset=utf-8", ".md": "text/plain; charset=utf-8"}
CSP = ("default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; media-src 'self'; "
       "connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
CERROJO = threading.RLock()


class Error(Exception):
    """Un cambio que no se puede hacer; el mensaje dice por qué."""


def configurar(raiz):
    """Trabaja sobre otro repo (las pruebas usan una copia): también lo que se le pide a agenda.py."""
    global RAIZ
    RAIZ = AG.RAIZ = os.path.abspath(raiz)
    _CACHE.clear()


def en(*partes):
    return os.path.join(RAIZ, *partes)


def registro():
    return en("memoria", "publicacion.json")


def ahora():
    return datetime.datetime.now()


# ---------- memoria/publicacion.json ----------
def cargar():
    P = AG.leer(registro()) or {"version": 1, "_comentario": COMENTARIO, "piezas": []}
    P.setdefault("piezas", [])
    return P


def guardar(P):
    """Escritura atómica: quien lee nunca ve el archivo a medias."""
    P["piezas"].sort(key=lambda e: (e["flujo"], e["id"]))
    tmp = registro() + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(P, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    os.replace(tmp, registro())


class editando:
    """Un solo cambio a la vez, también entre procesos (la página y la terminal): relee, deja editar y guarda."""

    def __enter__(self):
        CERROJO.acquire()
        os.makedirs(en("sesiones", "_tablero"), exist_ok=True)
        self.fh = open(en("sesiones", "_tablero", "cerrojo"), "w")
        fcntl.flock(self.fh, fcntl.LOCK_EX)
        self.P = cargar()
        return self.P

    def __exit__(self, tipo, *_):
        try:
            if tipo is None:
                guardar(self.P)
        finally:
            fcntl.flock(self.fh, fcntl.LOCK_UN)
            self.fh.close()
            CERROJO.release()


def entrada_de(P, flujo, pid, crear=False):
    e = next((x for x in P["piezas"] if x["flujo"] == flujo and x["id"] == pid), None)
    if e is None and crear:
        e = {"flujo": flujo, "id": pid, "estado": None, "fecha": None, "hora": None, "redes": {}, "nota": ""}
        P["piezas"].append(e)
    return e


def fecha_valida(t, patron=RE_FECHA):
    if not isinstance(t, str) or not patron.match(t):
        return False
    try:
        datetime.datetime.fromisoformat(t)
        return True
    except ValueError:
        return False


# ---------- captions ----------
RE_SECCION = re.compile(r"^## (.+?)\n(.*?)(?=^## |\Z)", re.S | re.M)
RE_BLOQUE = re.compile(r"```\n(.*?)\n```", re.S)


def captions(ruta):
    """caption.md de una entrega → (título, {red: texto}). El texto va tal cual, con sus renglones en blanco: es lo que se
    copia (agenda.caption_de los quita, porque solo lo enseña)."""
    p = en(ruta or "", "caption.md")
    if not ruta or not os.path.isfile(p):
        return None, {}
    texto = open(p, encoding="utf-8").read()
    corte = re.search(r"^## ", texto, re.M)
    cabeza = RE_BLOQUE.search(texto[:corte.start()] if corte else texto)
    titulo = cabeza.group(1).strip() if cabeza else None
    out, bloques = {}, {}
    for m in RE_SECCION.finditer(texto):
        nombre, cuerpo = AG.plano(m.group(1)), m.group(2)
        b = RE_BLOQUE.search(cuerpo)
        limpio = b.group(1) if b else "\n".join(l for l in cuerpo.splitlines()
                                                if not re.match(r"^(Título \(|\*\*Este video|Sígueme: |---$)", l.strip()))
        bloques[nombre] = limpio.strip()
        red = next((r for r in REDES if r in nombre), None)
        if red and red not in out:
            out[red] = limpio.strip()
    if not out and bloques.get("titulo") and bloques.get("descripcion"):   # /youtube-long: un título y una descripción
        titulo = titulo or bloques["titulo"]
        out["youtube"] = bloques["titulo"] + "\n" + bloques["descripcion"]
    return titulo, out


# ---------- piezas ----------
def _registros():
    """(flujo, id) → el registro entero (la duración, la paleta y la serie que el inventario de la agenda no trae)."""
    out = {}
    for archivo, clave, flujo, _ in AG.REGISTROS:
        for v in (AG.leer(en("memoria", archivo), {}) or {}).get(clave, []):
            out[(flujo, v.get("id"))] = v
    return out


def _series():
    for sj in sorted(glob.glob(en("series", "*", "serie.json"))):
        S = AG.leer(sj)
        if isinstance(S, dict) and S.get("slug"):
            yield S


def _piezas_base():
    """Las piezas entregadas, sin estado: [{flujo, id, slug, tema, fecha_entrega, ruta, modo, serie, plataformas, …}]."""
    reg, out = _registros(), []
    for x in AG.inventario(en("memoria")):
        if x["flujo"] in AG.RETIRADOS and not x["publicadas"]:
            continue
        v = reg.get((x["flujo"], x["id"])) or {}
        ser = x.get("serie") or {}
        out.append({"flujo": x["flujo"], "id": x["id"], "slug": x["slug"], "tema": x["tema"] or v.get("ley") or "", "entregada": x["fecha"], "ruta": x["ruta"],
                    "modo": x.get("modo"), "plataformas": list(AG.plataformas_pieza(x)), "duracion_s": v.get("duracion_s"),
                    "serie": {"slug": ser.get("slug"), "parte": ser.get("parte"), "de": ser.get("de")} if ser.get("slug") else None,
                    "corte": (x.get("evento") or {}).get("corte") if x.get("modo") in AG.EXTRAS else None, "avisos": []})
    for S in _series():
        partes = S.get("partes") or []
        for p in partes:
            if p.get("estado") != "entregada":
                continue
            v = {"flujo": "serie", "id": "%s-parte-%d" % (S["slug"], p["n"]), "slug": "%s-parte-%d" % (S["slug"], p["n"]),
                 "tema": "%s · %s" % (S.get("tema"), p.get("titulo") or ""), "entregada": S.get("fecha"), "ruta": p.get("ruta"),
                 "modo": None, "plataformas": list(AG.plataformas_de("serie", AG.serie_larga(S.get("fecha")))),
                 "duracion_s": p.get("duracion_s"), "serie": {"slug": S["slug"], "parte": p["n"], "de": len(partes)}, "corte": None, "avisos": []}
            sig = next((q for q in partes if q["n"] == p["n"] + 1), None)
            if sig and sig.get("estado") not in ("guion", "entregada"):   # = serie.publicable (AG5)
                v["avisos"].append("Espera: la parte %d todavía no tiene el guion aprobado" % sig["n"])
            out.append(v)
    rutas = {x["ruta"] for x in out}
    for g in sorted(glob.glob(en("videos3d", "*", "guion.json"))):   # entregada, pero memoria.py no la registró
        ruta = os.path.relpath(os.path.dirname(g), RAIZ)
        if ruta in rutas or not os.path.isfile(en(ruta, "caption.md")):
            continue
        G = AG.leer(g)
        out.append({"flujo": "video3d", "id": G.get("id") or "video3d-%s" % G.get("slug"), "slug": G.get("slug"), "tema": G.get("tema") or "",
                    "entregada": G.get("fecha"), "ruta": ruta, "modo": G.get("modo"), "plataformas": list(AG.PLATAFORMAS_VIDEO),
                    "duracion_s": G.get("duracion_s"), "serie": None, "corte": None,
                    "avisos": ["Entregada, pero sin registro en memoria/: /agenda no la ve"]})
    return out


def _medidas():
    """Lo publicado según metricas.json → ({(flujo, id): {red: {fecha, url, vistas, n}}}, {red: último día medido})."""
    out, hasta = {}, {}
    for p in (AG.leer(en("memoria", "metricas.json"), {}) or {}).get("publicaciones", []):
        snaps = [s for s in p.get("snapshots") or [] if isinstance(s, dict) and s.get("fecha")]
        ultimo = max(snaps, key=lambda s: s["fecha"]) if snaps else {}
        red = p["plataforma"]
        hasta[red] = max(hasta.get(red, ""), str(ultimo.get("fecha") or "")[:10])
        if not p.get("pieza"):
            continue
        redes = out.setdefault((p["pieza"]["flujo"], p["pieza"]["id"]), {})
        v = {"fecha": p.get("fecha_pub") or None, "url": p.get("url") or None, "vistas": ultimo.get("views"), "n": 1}
        previa = redes.get(red)
        if previa:   # subida dos veces: la primera fecha, las vistas sumadas
            primera = min((previa, v), key=lambda r: r["fecha"] or "9999")
            v = dict(primera, n=previa["n"] + 1, vistas=(previa["vistas"] or 0) + (v["vistas"] or 0))
        redes[red] = v
    return out, hasta


def _agendas():
    hoy = ahora().date().isoformat()
    for p in sorted(glob.glob(en("agenda", "*", "agenda.json"))):
        A = AG.leer(p) or {}
        if not A.get("memoria"):
            yield A, (A.get("hasta") or "") >= hoy


def resolver(p, e, medido, hasta, espacios):
    """Pone en la pieza sus redes, su fecha y su estado. e = su entrada de publicacion.json (o None)."""
    e = e or {}
    p["redes"] = {}
    for r in p["plataformas"] + [r for r in REDES if r in medido and r not in p["plataformas"]]:
        m, a = medido.get(r), (e.get("redes") or {}).get(r) or {}
        ag = next((s["publicado"][r] for s, _ in espacios if r in (s.get("publicado") or {})), False)
        if m:
            p["redes"][r] = dict(m, estado="publicado", fuente="medido")
            if a.get("estado") == "no_va":
                p["avisos"].append("%s: la marcaste «no va», pero está medida como publicada" % r)
            elif a.get("fecha") and m["fecha"] and a["fecha"][:10] != m["fecha"][:10]:
                p["avisos"].append("%s: anotaste el %s y la medición dice %s" % (r, a["fecha"][:10], m["fecha"][:10]))
        elif a.get("estado"):
            p["redes"][r] = {"estado": a["estado"], "fecha": a.get("fecha"), "url": a.get("url"), "fuente": "manual"}
            if a["estado"] == "publicado" and a.get("fecha") and hasta.get(r, "") > a["fecha"][:10]:
                p["avisos"].append("%s: la marcaste publicada el %s y la medición del %s no la trae" % (r, a["fecha"][:10], hasta[r]))
        elif ag is not False:
            p["redes"][r] = {"estado": "publicado", "fecha": ag, "url": None, "fuente": "agenda"}
        else:
            p["redes"][r] = {"estado": "pendiente", "fecha": None, "url": None, "fuente": None}
    vivo = next((s for s, vigente in espacios if vigente and s.get("estado") != "publicado"), None)
    p["fecha"], p["hora"], p["fecha_de"] = e.get("fecha"), e.get("hora"), "tablero" if e.get("fecha") else None
    if not p["fecha"] and vivo:
        p["fecha"], p["hora"], p["fecha_de"] = vivo["fecha"], vivo.get("hora"), "agenda"
    p["nota"] = e.get("nota") or ""
    p["omitida"] = e.get("estado") == "omitida"
    van = [v["estado"] for v in p["redes"].values() if v["estado"] != "no_va"]
    n = van.count("publicado")
    p["estado"] = ("publicado" if van and n == len(van) else "no_publicar" if p["omitida"] or not van else "en_parte" if n
                   else "programado" if p["fecha"] else "listo")
    return p


HORA_DE = {"carrusel": AG.HORA["C"]}


def piezas(P=None):
    """Todas las piezas entregadas con su estado."""
    P = P or cargar()
    ent = {(e["flujo"], e["id"]): e for e in P["piezas"]}
    medido, hasta = _medidas()
    por_pieza = {}
    for A, vigente in _agendas():
        for s in A.get("espacios") or []:
            if s.get("pieza"):
                por_pieza.setdefault((s["pieza"].get("flujo"), s["pieza"].get("id")), []).append((s, vigente))
    out = []
    for p in _piezas_base():
        k = (p["flujo"], p["id"])
        p["hora_usual"] = HORA_DE.get(p["flujo"]) or AG.HORA["B" if p["flujo"] in AG.CORTAS else "A"]
        resolver(p, ent.get(k), medido.get(k) or {}, hasta, por_pieza.get(k) or [])
        p["facebook_agenda"] = next(((s.get("facebook") or {}).get("texto") for s, _ in reversed(por_pieza.get(k) or [])
                                     if (s.get("facebook") or {}).get("texto")), None)
        out.append(p)
    return out


def _etapa(d):
    hay = lambda *n: any(glob.glob(os.path.join(d, x)) for x in n)   # noqa: E731
    return ("video montado" if hay("salida/video.mp4") else "voz grabada" if hay("audio/*.mp3", "audio/*.wav") else "guion" if hay("guion.json")
            else "verificación" if hay("verificacion_*.json") else "investigación" if hay("hallazgos_*.json") else "preparado")


def en_produccion(ps):
    """Lo que tiene carpeta de trabajo en sesiones/ y todavía no una entrega, más las partes de serie sin entregar."""
    slugs = {p["slug"] for p in ps} | {os.path.basename(p["ruta"] or "")[11:] for p in ps}
    out = []
    for S in _series():
        for q in S.get("partes") or []:
            if q.get("estado") != "entregada":
                out.append({"id": "%s-parte-%d" % (S["slug"], q["n"]), "flujo": "serie", "tema": "%s · %s" % (S.get("tema"), q.get("titulo") or ""),
                            "etapa": q.get("estado") or "plan", "ruta": S.get("carpeta"), "actividad": S.get("fecha")})
    for d in sorted(glob.glob(en("sesiones", "*", ""))):
        nombre = os.path.basename(d.rstrip("/"))
        J = next((j for j in (AG.leer(os.path.join(d, f)) for f in ("video3d.json", "historia.json", "video.json")) if isinstance(j, dict)), None)
        if nombre.startswith("_") or not J or not J.get("slug") or J["slug"] in slugs:
            continue
        flujo = "video3d" if os.path.exists(os.path.join(d, "video3d.json")) else nombre.split("-")[0]
        out.append({"id": nombre, "flujo": flujo, "tema": J.get("tema") or J["slug"].replace("-", " "), "etapa": _etapa(d),
                    "ruta": os.path.relpath(d, RAIZ), "actividad": datetime.date.fromtimestamp(os.path.getmtime(d)).isoformat()})
    return out


def por_producir():
    """Las órdenes de producción de las agendas sin terminar."""
    return [{"id": s["id"], "flujo": s["formato"], "tema": s.get("tema"), "comando": s.get("comando"), "fecha": s["fecha"], "hora": s.get("hora"),
             "producir_el": s.get("producir_el"), "minutos": s.get("minutos"), "creditos": s.get("creditos")}
            for A, vigente in _agendas() if vigente for s in A.get("espacios") or [] if AG.es_orden(s)]


def efemerides(hoy, meses=(-2, 7)):
    """Las fechas de ideas/calendario.json, mes por mes alrededor de hoy."""
    vistas, out = set(), []
    for k in range(*meses):
        y, m = divmod(hoy.year * 12 + hoy.month - 1 + k, 12)
        ini = datetime.date(y, m + 1, 1)
        fin = (ini + datetime.timedelta(days=32)).replace(day=1) - datetime.timedelta(days=1)
        for e in AG.calendario_en(ini, fin):
            if (e["id"], e["fecha"]) not in vistas:
                vistas.add((e["id"], e["fecha"]))
                out.append({k2: e.get(k2) for k2 in ("id", "fecha", "titulo", "formato", "pista")})
    return out


# ---------- cambios ----------
def buscar(ps, pid, flujo=None):
    if not flujo and ":" in pid:
        flujo, pid = pid.split(":", 1)
    c = [p for p in ps if p["id"] == pid and flujo in (None, p["flujo"])]
    if len(c) != 1:
        raise Error("no hay una pieza %r" % pid if not c else "%r está en %s: di <flujo>:<id>" % (pid, ", ".join(p["flujo"] for p in c)))
    return c[0]


def _vacia(e):
    return not (e.get("estado") or e.get("fecha") or e.get("redes") or (e.get("nota") or "").strip())


def _aplicar(P, p, antes_todas, cambio):
    """Corre `cambio(entrada)` sobre la entrada de una pieza y anota cómo estaba, para deshacer."""
    previa = entrada_de(P, p["flujo"], p["id"])
    antes_todas.append({"flujo": p["flujo"], "id": p["id"], "entrada": json.loads(json.dumps(previa)) if previa else None})
    e = entrada_de(P, p["flujo"], p["id"], crear=True)
    cambio(e)
    e["actualizada"] = ahora().strftime("%Y-%m-%dT%H:%M")
    if _vacia(e):
        P["piezas"].remove(e)


def _reflejar(claves_, soltar=False):
    """Las agendas sin terminar reflejan lo que quedó en el tablero → los espacios que se quitaron."""
    ps, quitados = {(p["flujo"], p["id"]): p for p in piezas()}, []
    for k in claves_:
        p = ps[k]
        pub = {r: v["fecha"] for r, v in p["redes"].items() if v["estado"] == "publicado" and v["fuente"] != "agenda"}
        no_va = [r for r, v in p["redes"].items() if v["estado"] == "no_va"]
        quitados += AG.sincronizar_pieza(p["flujo"], p["id"], pub, no_va, fecha_=p["fecha"] if p["fecha_de"] == "tablero" else None,
                                         soltar=soltar or p["omitida"])
    return quitados


DESHACER = {}      # token → cómo estaba lo que cambió (en memoria: se pierde al apagar el tablero)


def _recordar(antes, quitados):
    token = secrets.token_hex(8)
    DESHACER[token] = {"antes": antes, "quitados": quitados}
    while len(DESHACER) > 50:
        DESHACER.pop(next(iter(DESHACER)))
    return token


def mover(pids, a, fecha=None, hora=None, sin_fecha=False):
    """Cambia de columna una o varias piezas (pids = [(flujo, id)]) → token para deshacer. O todas o ninguna."""
    if a not in DESTINOS:
        raise Error("a esa columna no se mueve a mano: sale sola de los archivos" if a in COLUMNAS else "columna desconocida: %r" % a)
    hoy = ahora().date().isoformat()
    if a == "programado":
        if not fecha_valida(fecha):
            raise Error("para programar hace falta la fecha (AAAA-MM-DD)")
        if fecha < hoy:
            raise Error("el %s ya pasó: para anotar una publicación, márcala en su red" % fecha)
        if hora and not RE_HORA.match(hora):
            raise Error("la hora va como HH:MM")
    if a == "publicado" and fecha:
        if not fecha_valida(fecha, RE_FECHA_HORA):
            raise Error("la fecha va como AAAA-MM-DD")
        if fecha[:10] > hoy:
            raise Error("el %s no ha llegado: prográmala" % fecha[:10])
    cuando = None if sin_fecha else fecha or ahora().strftime("%Y-%m-%dT%H:%M")
    antes = []
    with editando() as P:
        ps = piezas(P)
        elegidas = [buscar(ps, pid, flujo) for flujo, pid in pids]
        for p in elegidas:
            fijas = [r for r, v in p["redes"].items() if v["estado"] == "publicado" and v["fuente"] in ("medido", "agenda")]
            if a == "listo" and fijas:
                raise Error("«%s» ya está publicada en %s: no puede volver a «Listo»" % (p["slug"], ", ".join(fijas)))
            if a == "cerrado" and not any(v["estado"] == "publicado" for v in p["redes"].values()):
                raise Error("«%s» no está publicada en ninguna red: para no publicarla, muévela a «No se publica»" % p["slug"])
            if a == "programado" and p["estado"] == "publicado":
                raise Error("«%s» ya está publicada en todas sus redes" % p["slug"])

            def cambio(e, p=p):
                e["estado"] = "omitida" if a == "no_publicar" else None
                if a == "programado":
                    e["fecha"], e["hora"] = fecha, hora or p["hora_usual"]
                elif a in ("listo", "no_publicar"):
                    e["fecha"] = e["hora"] = None
                if a == "listo":
                    e["redes"] = {}
                if a in ("publicado", "cerrado"):
                    for r, v in p["redes"].items():
                        if v["estado"] == "pendiente":
                            e["redes"][r] = {"estado": "publicado" if a == "publicado" else "no_va", "fecha": cuando if a == "publicado" else None, "url": None}
            _aplicar(P, p, antes, cambio)
    return _recordar(antes, _reflejar([(p["flujo"], p["id"]) for p in elegidas], soltar=a == "listo"))


def marcar_red(flujo, pid, red, estado, fecha=None, url=None, sin_fecha=False):
    """Una red de una pieza: publicado (con su fecha y su enlace), pendiente o no_va."""
    if estado not in ESTADOS_RED:
        raise Error("el estado de una red es %s" % "|".join(ESTADOS_RED))
    if fecha and not fecha_valida(fecha, RE_FECHA_HORA):
        raise Error("la fecha va como AAAA-MM-DD o AAAA-MM-DDTHH:MM")
    if fecha and fecha[:10] > ahora().date().isoformat():
        raise Error("el %s no ha llegado: prográmala" % fecha[:10])
    if url and not re.match(r"^https?://[^\s<>\"]+$", url):
        raise Error("el enlace empieza con https://")
    antes = []
    with editando() as P:
        p = buscar(piezas(P), pid, flujo)
        actual = p["redes"].get(red)
        if not actual:
            raise Error("«%s» no va a %s" % (p["slug"], red))
        if actual["fuente"] == "medido":
            raise Error("%s ya está medida en metricas.json: lo medido manda" % red)

        def cambio(e):
            if estado == "pendiente":
                e["redes"].pop(red, None)
            elif estado == "no_va":
                e["redes"][red] = {"estado": "no_va", "fecha": None, "url": None}
            else:
                e["redes"][red] = {"estado": "publicado", "url": url or None,
                                   "fecha": None if sin_fecha else fecha or ahora().strftime("%Y-%m-%dT%H:%M")}
        if estado == "pendiente" and actual["fuente"] == "agenda":
            raise Error("%s la marcó la agenda (agenda.py publicado): no se desmarca aquí" % red)
        _aplicar(P, p, antes, cambio)
    return _recordar(antes, _reflejar([(p["flujo"], p["id"])]))


def anotar(flujo, pid, texto):
    texto = str(texto or "").strip()
    if len(texto) > NOTA_MAX:
        raise Error("la nota va hasta %d caracteres" % NOTA_MAX)
    antes = []
    with editando() as P:
        p = buscar(piezas(P), pid, flujo)
        _aplicar(P, p, antes, lambda e: e.update(nota=texto))
    return _recordar(antes, [])


def deshacer(token):
    c = DESHACER.pop(token, None)
    if not c:
        raise Error("ese cambio ya no se puede deshacer")
    with editando() as P:
        for a in c["antes"]:
            P["piezas"] = [e for e in P["piezas"] if (e["flujo"], e["id"]) != (a["flujo"], a["id"])]
            if a["entrada"]:
                P["piezas"].append(a["entrada"])
    AG.reponer_espacios(c["quitados"])
    _reflejar([(a["flujo"], a["id"]) for a in c["antes"]])


# ---------- gate ----------
def revisar(raiz=None):
    """M25: el esquema de memoria/publicacion.json → lista de fallas."""
    ruta = os.path.join(raiz or RAIZ, "memoria", "publicacion.json")
    if not os.path.exists(ruta):
        return []
    try:
        P = AG.leer(ruta)
    except ValueError as x:
        return ["publicacion.json no es JSON: %s" % x]
    if not isinstance(P, dict) or not isinstance(P.get("piezas"), list):
        return ["publicacion.json sin piezas[]"]
    f, vistas, conocidas = [], set(), {(p["flujo"], p["id"]): p for p in _piezas_base()}
    for i, e in enumerate(P["piezas"]):
        if not isinstance(e, dict) or not e.get("flujo") or not e.get("id"):
            f.append("piezas[%d] sin flujo o sin id" % i)
            continue
        k, q = (e["flujo"], e["id"]), "%s:%s" % (e["flujo"], e["id"])
        if k in vistas:
            f.append("%s está dos veces" % q)
        vistas.add(k)
        if k not in conocidas:
            f.append("%s no es una pieza entregada (¿cambió su id?)" % q)
        if e.get("estado") not in (None, "omitida"):
            f.append("%s estado %r (null u omitida)" % (q, e.get("estado")))
        if e.get("fecha") is not None and not fecha_valida(e["fecha"]):
            f.append("%s fecha %r (AAAA-MM-DD)" % (q, e["fecha"]))
        if e.get("hora") is not None and not (isinstance(e["hora"], str) and RE_HORA.match(e["hora"])):
            f.append("%s hora %r (HH:MM)" % (q, e["hora"]))
        if not isinstance(e.get("redes"), dict):
            f.append("%s sin redes{}" % q)
            continue
        for r, v in e["redes"].items():
            if r not in REDES or not isinstance(v, dict) or v.get("estado") not in ("publicado", "no_va"):
                f.append("%s red %s: %r" % (q, r, v))
            elif k in conocidas and r not in conocidas[k]["plataformas"]:
                f.append("%s no va a %s" % (q, r))
            elif v.get("fecha") is not None and not fecha_valida(v["fecha"], RE_FECHA_HORA):
                f.append("%s %s fecha %r" % (q, r, v["fecha"]))
    return f


# ---------- lo que lee la página ----------
_CACHE = {}


def version():
    """Cambia cuando cambia cualquier archivo del que sale la página (también si lo cambió otra sesión)."""
    h = hashlib.sha1(ahora().date().isoformat().encode())
    for patron in ("memoria/*.json", "agenda/*/agenda.json", "ideas/calendario.json", "series/*/serie.json", "sesiones/*", "sesiones/*/salida",
                   "*/*/caption.md", "*/*/*/caption.md", "videos3d/*"):
        for p in sorted(glob.glob(en(patron))):
            if os.sep + "_tablero" in p or os.sep + "node_modules" in p:
                continue
            try:
                st = os.stat(p)
            except OSError:
                continue
            h.update(("%s|%d|%d\n" % (p, st.st_mtime_ns, st.st_size)).encode())
    return h.hexdigest()[:16]


def _archivos(p):
    hay = lambda n: os.path.isfile(en(p["ruta"] or "", n))   # noqa: E731
    portada = next((n for n in ("portada.png", "miniatura.png", "lamina_01.png", "contacto.png") if hay(n)), None)
    laminas = sorted(os.path.basename(x) for x in glob.glob(en(p["ruta"] or "", "lamina_*.png"))) if p["flujo"] == "carrusel" else []
    return {"video": "video.mp4" if hay("video.mp4") else None, "video_4x5": "video_4x5.mp4" if hay("video_4x5.mp4") else None,
            "portada": portada, "laminas": laminas, "fuentes": hay("fuentes.md")}


def estado():
    v = version()
    with CERROJO:
        if _CACHE.get("version") == v:
            return _CACHE["estado"]
        ps = piezas()
        for p in ps:
            titulo, caps = captions(p["ruta"])
            de_agenda = p.pop("facebook_agenda")   # la descripción que escribió `agenda.py facebook` en el estilo que tocaba
            if de_agenda:
                caps["facebook"] = de_agenda
            p.update(titulo=titulo or p["tema"] or p["slug"], captions=caps, archivos=_archivos(p))
        E = {"version": v, "hoy": ahora().date().isoformat(), "piezas": ps, "produccion": en_produccion(ps), "por_producir": por_producir(),
             "efemerides": efemerides(ahora().date()), "medido_hasta": _medidas()[1]}
        _CACHE.update(version=v, estado=E)
        return E


def miniatura(p):
    """La portada en chico (sips en macOS o ffmpeg), guardada en sesiones/_tablero/; sin ninguno, la portada entera."""
    hay = _archivos(p)
    n = hay["portada"] or hay["video"]   # sin portada, un cuadro del video
    if not n:
        return None
    origen = en(p["ruta"], n)
    destino = en("sesiones", "_tablero", hashlib.sha1(("%s|%d" % (origen, os.stat(origen).st_mtime_ns)).encode()).hexdigest()[:20] + ".jpg")
    if os.path.isfile(destino):
        return destino
    os.makedirs(os.path.dirname(destino), exist_ok=True)
    tmp = "%s.%s.jpg" % (destino[:-4], secrets.token_hex(3))
    com = ((["ffmpeg", "-v", "error", "-y", "-ss", "1", "-i", origen, "-frames:v", "1", "-vf", "scale=-2:480", tmp] if shutil.which("ffmpeg") else None)
           if not hay["portada"] else ["sips", "-Z", "480", "-s", "format", "jpeg", "-s", "formatOptions", "72", origen, "--out", tmp] if shutil.which("sips")
           else ["ffmpeg", "-v", "error", "-y", "-i", origen, "-vf", "scale=-2:480", tmp] if shutil.which("ffmpeg") else None)
    if com and subprocess.run(com, capture_output=True, timeout=30).returncode == 0 and os.path.isfile(tmp):
        os.replace(tmp, destino)
        return destino
    return origen if hay["portada"] else None


# ---------- servidor ----------
class Manejador(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version, sys_version = "tablero", ""

    def log_message(self, *a):
        pass

    def _local(self):
        """Solo la propia página: el Host evita que un dominio ajeno apunte a 127.0.0.1 y el Origin, que otra web escriba."""
        puerto = self.server.server_address[1]
        validos = {"127.0.0.1:%d" % puerto, "localhost:%d" % puerto}
        origen = self.headers.get("Origin")
        return self.headers.get("Host") in validos and (origen is None or origen in {"http://" + v for v in validos})

    def _responder(self, codigo, cuerpo, tipo, extra=None):
        self.send_response(codigo)
        self.send_header("Content-Type", tipo)
        self.send_header("Content-Length", str(len(cuerpo)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", CSP)
        self.send_header("Cache-Control", "no-store")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(cuerpo)

    def _json(self, obj, codigo=200):
        self._responder(codigo, json.dumps(obj, ensure_ascii=False).encode(), "application/json; charset=utf-8")

    def _archivo(self, ruta, cache="no-cache"):
        """Un archivo con soporte de Range: sin él, el reproductor no puede adelantar."""
        total = os.path.getsize(ruta)
        ini, fin, codigo = 0, total - 1, 200
        m = re.match(r"^bytes=(\d*)-(\d*)$", self.headers.get("Range") or "")
        if m and (m.group(1) or m.group(2)):
            if m.group(1):
                ini, fin = int(m.group(1)), min(int(m.group(2) or total - 1), total - 1)
            else:
                ini = max(0, total - int(m.group(2)))
            if ini > fin:
                return self._responder(416, b"", "text/plain", {"Content-Range": "bytes */%d" % total})
            codigo = 206
        self.send_response(codigo)
        self.send_header("Content-Type", TIPOS.get(os.path.splitext(ruta)[1], "application/octet-stream"))
        self.send_header("Content-Length", str(fin - ini + 1))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Cache-Control", cache)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", CSP)
        if codigo == 206:
            self.send_header("Content-Range", "bytes %d-%d/%d" % (ini, fin, total))
        self.end_headers()
        if self.command == "HEAD":
            return None
        with open(ruta, "rb") as fh:
            fh.seek(ini)
            falta = fin - ini + 1
            while falta > 0:
                b = fh.read(min(262144, falta))
                if not b:
                    break
                self.wfile.write(b)
                falta -= len(b)
        return None

    def do_GET(self):
        try:
            if not self._local():
                return self._json({"error": "solo desde este equipo"}, 403)
            partes = [urllib.parse.unquote(x) for x in urllib.parse.urlparse(self.path).path.split("/")[1:]]
            if partes == ["api", "version"]:
                return self._json({"version": version()})
            if partes == ["api", "estado"]:
                return self._json(estado())
            pagina = {"": "index.html", "tablero.css": "tablero.css", "tablero.js": "tablero.js"}
            if len(partes) == 1 and partes[0] in pagina:
                return self._archivo(os.path.join(PAGINA, pagina[partes[0]]))
            if len(partes) == 2 and partes[0] == "fuentes" and re.match(r"^[\w-]+\.woff2$", partes[1]):
                ruta = os.path.join(FUENTES, partes[1])
                if os.path.isfile(ruta):
                    return self._archivo(ruta, "max-age=86400")
            if partes[0] == "mini" and len(partes) == 3:
                ruta = miniatura(self._pieza(partes[1], partes[2]))
                if ruta:
                    return self._archivo(ruta, "max-age=60")
            if partes[0] == "media" and len(partes) == 4 and RE_MEDIO.match(partes[3]):
                ruta = en(self._pieza(partes[1], partes[2])["ruta"] or "", partes[3])
                if os.path.isfile(ruta) and os.path.realpath(ruta).startswith(os.path.realpath(RAIZ) + os.sep):
                    return self._archivo(ruta)
            return self._json({"error": "no existe"}, 404)
        except (BrokenPipeError, ConnectionResetError):   # el reproductor corta cada vez que adelantas
            self.close_connection = True
        except Error as x:
            self._json({"error": str(x)}, 404)
        return None

    do_HEAD = do_GET

    def _pieza(self, flujo, pid):
        return buscar(estado()["piezas"], pid, flujo)

    def do_POST(self):
        try:
            n = int(self.headers.get("Content-Length") or 0)
            if n > 200000:
                self.close_connection = True
                return self._json({"error": "demasiado grande"}, 413)
            cuerpo = self.rfile.read(n)
            if not self._local() or not (self.headers.get("Content-Type") or "").startswith("application/json"):
                return self._json({"error": "solo desde la página del tablero"}, 403)
            d = json.loads(cuerpo or b"{}")
            ruta = urllib.parse.urlparse(self.path).path
            token = None
            if ruta == "/api/mover":
                token = mover([(p["flujo"], p["id"]) for p in d["piezas"]], d["a"], d.get("fecha"), d.get("hora"), bool(d.get("sin_fecha")))
            elif ruta == "/api/red":
                token = marcar_red(d["flujo"], d["id"], d["red"], d["estado"], d.get("fecha"), d.get("url"), bool(d.get("sin_fecha")))
            elif ruta == "/api/nota":
                token = anotar(d["flujo"], d["id"], d.get("nota"))
            elif ruta == "/api/deshacer":
                deshacer(d["token"])
            elif ruta == "/api/abrir":
                p = self._pieza(d["flujo"], d["id"])
                if sys.platform != "darwin":
                    raise Error("abrir en Finder solo funciona en macOS")
                video = en(p["ruta"], "video.mp4")
                subprocess.Popen(["open", "-R", video] if os.path.isfile(video) else ["open", en(p["ruta"])])
                return self._json({"ok": True})
            else:
                return self._json({"error": "no existe"}, 404)
            return self._json({"ok": True, "deshacer": token, "estado": estado()})
        except Error as x:
            return self._json({"error": str(x)}, 400)
        except (KeyError, TypeError, ValueError, AttributeError):
            return self._json({"error": "petición mal formada"}, 400)
        except (BrokenPipeError, ConnectionResetError):
            self.close_connection = True
        return None


PAGINA = os.path.join(RAIZ, "tablero")
FUENTES = os.path.join(RAIZ, "design", "fonts")


class Servidor(http.server.ThreadingHTTPServer):
    daemon_threads = True


def cmd_servir(a):
    url = "http://127.0.0.1:%d" % a.puerto
    try:
        s = Servidor(("127.0.0.1", a.puerto), Manejador)
    except OSError:
        print("ERROR: el puerto %d está ocupado (¿ya está abierto? %s). Otro: make tablero PUERTO=4681" % (a.puerto, url), file=sys.stderr)
        return 1
    print("[tablero] %s · Ctrl+C para cerrarlo" % url, flush=True)
    if a.abrir:
        threading.Timer(0.4, webbrowser.open, [url]).start()
    try:
        s.serve_forever()
    except KeyboardInterrupt:
        print("\n[tablero] cerrado")
    return 0


def cmd_lista(a):
    ps = [p for p in piezas() if (not a.estado or p["estado"] == a.estado) and (not a.buscar or AG.plano(a.buscar) in AG.plano(p["tema"] + " " + p["slug"]))]
    for p in sorted(ps, key=lambda p: (COLUMNAS.index(p["estado"]), p["fecha"] or p["entregada"] or "")):
        print("%-12s %-10s %s:%s · %s" % (p["estado"], p["fecha"] or "", p["flujo"], p["id"],
                                         " ".join("%s%s" % (r[:2], {"publicado": "✓", "no_va": "–", "pendiente": "·"}[v["estado"]]) for r, v in p["redes"].items())))
    print("[tablero] %d piezas" % len(ps))
    return 0


def cmd_check(_):
    f = revisar()
    for x in f:
        print("FALLA M25", x)
    print("[tablero] publicacion.json · %s" % ("ok" if not f else "%d fallas" % len(f)))
    return 1 if f else 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--raiz", help=argparse.SUPPRESS)
    ap.add_argument("--check", action="store_true", help="M25: el esquema de memoria/publicacion.json")
    sub = ap.add_subparsers(dest="cmd")
    q = sub.add_parser("servir")
    q.add_argument("--puerto", type=int, default=PUERTO)
    q.add_argument("--abrir", action="store_true", help="abre el navegador")
    q = sub.add_parser("lista")
    q.add_argument("--estado", choices=COLUMNAS[2:])
    q.add_argument("--buscar")
    q = sub.add_parser("mover")
    q.add_argument("pieza", nargs="+")
    q.add_argument("--a", required=True, choices=DESTINOS)
    q.add_argument("--fecha")
    q.add_argument("--hora")
    q.add_argument("--sin-fecha", action="store_true", help="con publicado: no se sabe qué día fue")
    q = sub.add_parser("red")
    q.add_argument("pieza")
    q.add_argument("--red", required=True, choices=REDES)
    q.add_argument("--estado", required=True, choices=ESTADOS_RED)
    q.add_argument("--fecha")
    q.add_argument("--url")
    q = sub.add_parser("nota")
    q.add_argument("pieza")
    q.add_argument("texto")
    a = ap.parse_args()
    if a.raiz:
        configurar(a.raiz)
    if a.check:
        return cmd_check(a)
    try:
        if a.cmd == "servir":
            return cmd_servir(a)
        if a.cmd == "lista":
            return cmd_lista(a)
        if a.cmd == "mover":
            mover([(None, p) for p in a.pieza], a.a, a.fecha, a.hora, a.sin_fecha)
        elif a.cmd == "red":
            marcar_red(None, a.pieza, a.red, a.estado, a.fecha, a.url)
        elif a.cmd == "nota":
            anotar(None, a.pieza, a.texto)
        else:
            ap.print_usage(sys.stderr)
            return 2
    except Error as x:
        print("ERROR: %s" % x, file=sys.stderr)
        return 1
    print("[tablero] guardado en memoria/publicacion.json")
    return 0


if __name__ == "__main__":
    sys.exit(main())
