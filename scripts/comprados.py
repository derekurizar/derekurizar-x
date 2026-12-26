#!/usr/bin/env python3
"""Videos 3D por encargo (videos-comprados/): proyectos con N videos, cotización en PDF, documentación del cliente, y control
de rondas, aprobaciones y pagos.

Un cliente compra uno o varios videos 3D; no van a las redes de @DerekUrizar. Cada proyecto vive en
videos-comprados/proyectos/<AAAA-MM-DD>-<cliente>-<slug>/ (FUERA de git: el repo es público) con su proyecto.json, su
documentacion/ y una carpeta por video. Los precios, las rondas, los plazos, los pagos (50/30/20) y los términos salen SOLO
de videos-comprados/tarifas.json; los datos del emisor, de videos-comprados/emisor.json (fuera de git; sin él, los documentos
salen como BORRADOR). Guía: videos-comprados/README.md. Se maneja con la skill /videos-comprados.

El proyecto: descubrimiento → propuesta (50 % del total) → insumos (la documentación) → producción → cerrado.
Cada video: pendiente → guion → storyboard (30 % de su precio) → video con marca de agua → entrega (20 %) → garantía → cerrado.
Los videos van escalonados: al aprobar el guion de uno empieza el guion del siguiente.

Subcomandos (PROYECTO = carpeta, id o un sufijo único; --video N solo hace falta si el proyecto tiene varios):
  nuevo CLIENTE SLUG [--nombre …] [--definicion …] [--objetivo …] [--publico …] [--uso …] [--contacto …] [--aprueba …]
        [--duracion S --formato 16:9[,9:16] [--titulo …] [--tema …]]      crea la carpeta y, si se da, su primer video
  video PROYECTO SLUG --duracion S --formato F [--titulo …] [--tema …] [--voz …] | --quitar
        agrega (o corrige) un video del proyecto; solo antes de aceptar la propuesta
  definir PROYECTO CLAVE=VALOR …     corrige la definición: nombre, definicion, objetivo, publico, uso, no_debe_salir,
        cliente.contacto, cliente.aprueba, direccion (cómo debe sonar y qué debe pasar en el guion), marca.primario, marca.secundario, marca.logo, marca.cierre, marca.contacto
  cotizar PROYECTO [--extra ID[:N][@VIDEO] …] [--urgente] [--descuento Q] [--sin-pdf]
        calcula el precio (cada video paga su tramo), numera (COT-AAAA-NNN) y exporta
        01-propuesta/cotizacion-con-empresa-vN.pdf (+ png/) con scripts/render_informe.js --check
  general [--fecha AAAA-MM-DD] [--sin-pdf]
        la propuesta de servicios, sin cliente → videos-comprados/propuesta-de-servicios/propuesta-de-servicios.pdf
  documentar PROYECTO [--bajar-enlaces] [--titulo ID=TÍTULO …] [--propio ID,ID] [--consulta ID,ID]
        saca el texto de documentacion/, arma indice.json y dice qué no se pudo leer, qué cambió y qué escenas toca
        (scripts/encargo_docs.py)
  estado [PROYECTO]
        la fase de cada video, rondas usadas/incluidas, días hábiles corridos/plazo, pagos y lo que sigue; sin PROYECTO, el tablero
  avanzar PROYECTO [--video N] (--aprobar | --ronda [--extra-cobrada] | --pago anticipo|storyboard|final | --empezar |
        --volver guion|storyboard|video --extra-cobrada | --pausa | --reanudar) [--fecha AAAA-MM-DD] [--nota …]
        anota el paso con su fecha. Niega (exit 1): una ronda de más sin --extra-cobrada, aceptar la propuesta sin el
        anticipo, cerrar los insumos sin documentación completa, aprobar lo que no se ha enviado, el storyboard sin su 30 %
        y la entrega final sin su 20 %. Aprobar el guion CONGELA su texto; --volver reabre una fase ya aprobada
  costo PROYECTO [--video N] [--capitulo K] --fase F --tokens N --minutos M [--nota …]
        apunta lo que costó producir un paso (tokens y minutos de agentes); `estado` lo suma por fase y, con capítulos, dice
        cuánto cuesta cada uno. Queda en proyecto.json
  ensayo PROYECTO [--formato F]
        copia el proyecto a <id>-ensayo, donde el guion ya revisado cuenta como aprobado, para ensayar el storyboard. Ahí todo
        sale sellado «ENSAYO · NO ENVIAR», `encargo.py enviado` solo simula el envío (para ensayar una ronda) y no se anotan
        pagos ni aprobaciones; el proyecto del cliente no cambia
  check [PROYECTO]
        valida tarifas.json (pagos = 100 %, tramos en orden, fases y extras), los proyecto.json y la privacidad (nada de un
        cliente en archivos que git publicaría)

Opciones comunes: --dir DIR (otra carpeta videos-comprados, para pruebas).
Salida: 0 ok · 1 fallo o paso negado · 2 uso incorrecto.
Los días hábiles cuentan de lunes a viernes (sin feriados).
"""
import argparse
import datetime as dt
import glob
import html
import json
import math
import os
import re
import shutil
import subprocess
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIR_DEF = os.path.join(RAIZ, "videos-comprados")
CARPETAS = {"propuesta": "01-propuesta", "insumos": "documentacion"}
SUBCARPETAS_VIDEO = ("guion", "storyboard", "revision", "final")   # en videos/<NN>-<slug>/: lo que se le manda al cliente, por versión
FASES_PROYECTO = ("descubrimiento", "propuesta", "insumos")        # las demás de tarifas.json corren por video
CLAVES_DEFINIR = ("nombre", "definicion", "objetivo", "publico", "uso", "direccion", "no_debe_salir", "cliente.nombre", "cliente.empresa", "cliente.contacto",
                  "cliente.aprueba", "marca.primario", "marca.secundario", "marca.logo", "marca.cierre", "marca.contacto")
PALETA = "cielo"   # el acento de la cotización (design/tokens.json → paletas)
FORMATO_PENDIENTE = "por definir"   # se cotiza sin saber el formato (uno va incluido); se define antes de aprobar el guion
RE_SLUG = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")


class Negado(Exception):
    pass


# ---------------------------------------------------------------- utilidades
def leer_json(ruta):
    with open(ruta, encoding="utf-8") as f:
        return json.load(f)


def escribir_json(ruta, obj):
    tmp = ruta + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=2)
        f.write("\n")
    os.replace(tmp, ruta)


def hoy(fecha=None):
    return dt.date.fromisoformat(fecha) if fecha else dt.date.today()


def dias_habiles(desde, hasta):
    """Días hábiles (lun–vie) transcurridos desde `desde` (exclusivo) hasta `hasta` (inclusive)."""
    if not desde:
        return 0
    d, h = dt.date.fromisoformat(desde), dt.date.fromisoformat(hasta)
    n = 0
    while d < h:
        d += dt.timedelta(days=1)
        if d.weekday() < 5:
            n += 1
    return n


def sumar_habiles(desde, n):
    d = dt.date.fromisoformat(desde)
    while n > 0:
        d += dt.timedelta(days=1)
        if d.weekday() < 5:
            n -= 1
    return d.isoformat()


def q(monto):
    """Q3,500.00"""
    return ("−" if monto < 0 else "") + "Q" + format(round(abs(monto) + 1e-9, 2), ",.2f")


def esc(s):
    return html.escape(str(s if s is not None else ""))


def slugify(s):
    import unicodedata
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def duracion_texto(s):
    m, r = divmod(int(s), 60)
    if m and r:
        return f"{m} min {r} s"
    return f"{m} min" if m else f"{r} s"


# ---------------------------------------------------------------- tarifas y precio
def cargar_tarifas(base):
    return leer_json(os.path.join(base, "tarifas.json"))


def fase_def(T, fid):
    for f in T["fases"]:
        if f["id"] == fid:
            return f
    raise KeyError(fid)


def orden_fases(T):
    """Las fases del PROYECTO: las comunes, «produccion» (los videos avanzan cada uno por su cuenta) y «cerrado»."""
    return list(FASES_PROYECTO) + ["produccion", "cerrado"]


def orden_video(T):
    """Las fases de UN video."""
    return ["pendiente"] + [f["id"] for f in T["fases"] if f["id"] not in FASES_PROYECTO] + ["cerrado"]


def plazo_fase(T, fid, duracion_s, urgente=False):
    f = fase_def(T, fid)
    dias = f.get("plazo_dias")
    if dias and urgente:
        dias = max(1, math.ceil(dias / 2))
    return dias


def lineas_video(T, duracion_s, formatos):
    """Lo que cuesta un video: su tramo, los minutos después del último tramo y los formatos de más."""
    lineas = []
    tramo = next((t for t in T["tramos"] if duracion_s <= t["hasta_s"]), None)
    if tramo:
        lineas.append({"concepto": tramo["etiqueta"], "detalle": duracion_texto(duracion_s), "cantidad": 1, "monto": float(tramo["precio"])})
    else:
        ultimo = T["tramos"][-1]
        extra_min = math.ceil((duracion_s - ultimo["hasta_s"]) / 60)
        lineas.append({"concepto": ultimo["etiqueta"], "detalle": "", "cantidad": 1, "monto": float(ultimo["precio"])})
        lineas.append({"concepto": "Minuto adicional", "detalle": f"{extra_min} × {q(T['minuto_adicional'])}", "cantidad": extra_min,
                       "monto": float(extra_min * T["minuto_adicional"])})
    n_form = len(formatos) - T["formatos_incluidos"]
    if n_form > 0:
        e = T["extras"]["formato_extra"]
        lineas.append({"concepto": e["descripcion"], "detalle": ", ".join(formatos[T["formatos_incluidos"]:]), "cantidad": n_form,
                       "monto": float(n_form * e["precio"])})
    return lineas


def precio_proyecto(T, videos, extras=None, urgente=False, descuento=0.0):
    """El desglose de N videos: cada uno paga su tramo y se suman (decisión del usuario, 2026-12-23; el descuento por paquete
    lo pone él a mano). `extras`: [(id, cantidad, video|None)]. Pagos: el anticipo sobre el total; el del storyboard y el
    final, por video, sobre su parte. Los pagos suman el subtotal (y el total con impuesto) al centavo."""
    if not videos:
        raise ValueError("el proyecto no tiene videos: agrégalos con `comprados.py video`")
    ns = [v["n"] for v in videos]
    lineas = [dict(l, video=v["n"]) for v in videos for l in lineas_video(T, v["duracion_s"], v["formatos"])]
    for ident, cant, nv in (extras or []):
        if ident == "formato_extra":
            raise ValueError("formato_extra se cobra solo con --formato; no se pide con --extra")
        if ident not in T["extras"]:
            raise ValueError(f"extra desconocido: {ident} (válidos: {', '.join(sorted(T['extras']))})")
        if nv is None and len(ns) == 1:
            nv = ns[0]
        if nv is None and ident != "hora_adicional":
            raise ValueError(f"--extra {ident}: el proyecto tiene {len(ns)} videos, di de cuál es ({ident}:{cant}@N)")
        if nv is not None and nv not in ns:
            raise ValueError(f"--extra {ident}@{nv}: el proyecto no tiene video {nv}")
        e = T["extras"][ident]
        if e["precio"] is None:
            raise ValueError(f"{ident} no tiene precio fijo ({e['unidad']}): cotízalo aparte")
        lineas.append({"concepto": e["descripcion"], "detalle": e["unidad"], "cantidad": cant, "monto": float(cant * e["precio"]), "video": nv})
    bases = {n: sum(l["monto"] for l in lineas if l["video"] == n) for n in ns}
    base = sum(l["monto"] for l in lineas)
    if urgente:
        r = T["urgencia"]["recargo"]
        lineas.append({"concepto": T["urgencia"]["descripcion"], "detalle": f"+{round(r * 100)} %", "cantidad": 1, "monto": round(base * r, 2), "video": None})
    if descuento:
        lineas.append({"concepto": "Descuento", "detalle": "", "cantidad": 1, "monto": -float(descuento), "video": None})
    subtotal = round(sum(l["monto"] for l in lineas), 2)
    if subtotal <= 0:
        raise ValueError("el subtotal quedó en cero o negativo")
    impuesto = round(subtotal * T["impuesto"]["tasa"], 2)
    total = round(subtotal + impuesto, 2)
    # la parte de cada video: lo común (urgencia, descuento, horas) se reparte según su precio; el último cuadra los centavos
    partes, acum = [], 0.0
    for k, n in enumerate(ns):
        m = round(subtotal * bases[n] / sum(bases.values()), 2) if k < len(ns) - 1 else round(subtotal - acum, 2)
        acum += m
        partes.append({"n": n, "subtotal": m})
    plan = []
    for p in T["pagos"]:
        if p["id"] == "anticipo":
            plan.append((p, None, subtotal, total))
        else:
            plan += [(p, x["n"], x["subtotal"], x["subtotal"] * (1 + T["impuesto"]["tasa"])) for x in partes]
    plan.sort(key=lambda x: (x[1] or 0))
    pagos, acum, acum_t = [], 0.0, 0.0
    for k, (p, n, b, bt) in enumerate(plan):
        if k < len(plan) - 1:
            m, mt = round(b * p["porcentaje"] / 100, 2), round(bt * p["porcentaje"] / 100, 2)
        else:   # el último cuadra los centavos
            m, mt = round(subtotal - acum, 2), round(total - acum_t, 2)
        acum += m
        acum_t += mt
        pagos.append({"id": p["id"], "video": n, "porcentaje": p["porcentaje"], "cuando": p["cuando"], "monto": m, "con_impuesto": mt})
    return {"lineas": lineas, "videos": partes, "subtotal": subtotal, "impuesto": impuesto, "total": total, "pagos": pagos}


def precio(T, duracion_s, formatos, extras=None, urgente=False, descuento=0.0):
    """El desglose de UN video (lo de siempre): `precio_proyecto` con un solo video."""
    return precio_proyecto(T, [{"n": 1, "duracion_s": duracion_s, "formatos": formatos}],
                           [tuple(e) + (None,) if len(e) == 2 else tuple(e) for e in extras or []], urgente, descuento)


# ---------------------------------------------------------------- proyectos
def dir_proyectos(base):
    return os.path.join(base, "proyectos")


def resolver_proyecto(base, ref):
    """Acepta una carpeta, un id completo o un sufijo único (cliente-slug o slug)."""
    if os.path.isfile(os.path.join(ref, "proyecto.json")):
        return os.path.abspath(ref)
    cands = [d for d in sorted(glob.glob(os.path.join(dir_proyectos(base), "*"))) if os.path.isfile(os.path.join(d, "proyecto.json"))]
    exactos = [d for d in cands if os.path.basename(d) == ref]
    if exactos:
        return exactos[0]
    sufijo = [d for d in cands if os.path.basename(d).endswith("-" + ref)]
    if len(sufijo) == 1:
        return sufijo[0]
    if len(sufijo) > 1:
        raise SystemExit(f"ERROR: «{ref}» es ambiguo: {', '.join(os.path.basename(d) for d in sufijo)}")
    raise SystemExit(f"ERROR: no encuentro el proyecto «{ref}» en {os.path.relpath(dir_proyectos(base), RAIZ)}")


def todos(base):
    return [d for d in sorted(glob.glob(os.path.join(dir_proyectos(base), "*"))) if os.path.isfile(os.path.join(d, "proyecto.json"))]


def anotar(P, fecha, evento, nota=None):
    h = {"fecha": fecha, "evento": evento}
    if nota:
        h["nota"] = nota
    P.setdefault("historial", []).append(h)


def carpeta_video(P, V):
    return os.path.join("videos", f"{V['n']:02d}-{V['slug']}")


SELLO_ENSAYO = "ENSAYO · NO ENVIAR"


def id_real(P):
    """El id del proyecto del cliente: un ensayo (`comprados.py ensayo`) es copia de uno y trabaja sobre sus mismos TRABAJOs."""
    return (P.get("ensayo") or {}).get("de") or P["id"]


def sello(P, borrador):
    """Lo que un documento lleva estampado: el sello de ensayo, BORRADOR (falta emisor.json) o nada."""
    return SELLO_ENSAYO if P.get("ensayo") else borrador


def no_en_ensayo(P, que):
    if P.get("ensayo"):
        raise Negado(f"{P['id']} es un ensayo de {P['ensayo']['de']}: {que} se anota en el proyecto del cliente, no aquí")


def nuevo_video(T, n, slug, duracion, formato, titulo=None, tema=None, voz=None):
    if not RE_SLUG.match(slug or ""):
        raise SystemExit("ERROR: el slug del video va en minúsculas, sin tildes, con guiones y sin fecha")
    formatos = list(dict.fromkeys(f.strip().replace("por-definir", FORMATO_PENDIENTE) for f in (formato or "").split(",") if f.strip()))
    malos = [f for f in formatos if f not in T["formatos_validos"]]
    if formatos != [FORMATO_PENDIENTE] and (not formatos or malos):
        raise SystemExit(f"ERROR: formato inválido {malos or ''} (válidos: {', '.join(T['formatos_validos'])}, o «por-definir» si aún no se sabe)")
    if not duracion or duracion < 15:
        raise SystemExit("ERROR: --duracion va en segundos (≥ 15)")
    return {"n": n, "slug": slug, "titulo": titulo or tema or slug.replace("-", " ").capitalize(), "tema": tema or "", "duracion_s": duracion,
            "formatos": formatos, "voz": voz or "El Faraon 4", "fase": "pendiente",
            "fases": {f: {"inicio": None, "aprobada": None, "rondas": 0, "rondas_extra": 0} for f in orden_video(T)[1:-1]},
            "pagos": {p["id"]: None for p in T["pagos"] if p["id"] != "anticipo"}, "envios": {}, "aprobado": {}}


def crear_carpetas_video(carpeta, P, V):
    for sub in SUBCARPETAS_VIDEO:
        os.makedirs(os.path.join(carpeta, carpeta_video(P, V), sub), exist_ok=True)
    os.makedirs(os.path.join(carpeta, CARPETAS["insumos"], f"{V['n']:02d}-{V['slug']}"), exist_ok=True)


def cmd_nuevo(a, base):
    T = cargar_tarifas(base)
    cliente, slug = slugify(a.cliente), a.slug
    if not RE_SLUG.match(slug):
        raise SystemExit("ERROR: el slug va en minúsculas, sin tildes, con guiones y sin fecha")
    if bool(a.duracion) != bool(a.formato):
        raise SystemExit("ERROR: el primer video lleva --duracion y --formato (o ninguno: se agrega después con `video`)")
    videos = [nuevo_video(T, 1, slug, a.duracion, a.formato, a.titulo, a.tema, a.voz)] if a.duracion else []
    fecha = hoy(a.fecha).isoformat()
    pid = f"{fecha}-{cliente}-{slug}"
    carpeta = os.path.join(dir_proyectos(base), pid)
    if os.path.exists(carpeta):
        raise SystemExit(f"ERROR: ya existe {os.path.relpath(carpeta, RAIZ)}")
    P = {
        "version": 2, "id": pid, "nombre": a.nombre or a.tema or slug.replace("-", " ").capitalize(), "definicion": a.definicion or "",
        "cliente": {"nombre": a.cliente, "contacto": a.contacto or "", "empresa": a.empresa or "", "aprueba": a.aprueba or ""},
        "objetivo": a.objetivo or "", "publico": a.publico or "", "uso": a.uso or "", "idioma": "español", "no_debe_salir": [],
        "marca": {"logo": "", "primario": "", "secundario": "", "cierre": "", "contacto": ""},
        "fase": "descubrimiento",
        "fases": {f: {"inicio": None, "aprobada": None, "rondas": 0, "rondas_extra": 0} for f in FASES_PROYECTO},
        "insumos_completos": None, "pagos": {"anticipo": None}, "pausa": None, "cotizacion": None, "videos": videos, "historial": [],
    }
    P["fases"]["descubrimiento"]["inicio"] = fecha
    anotar(P, fecha, "nuevo")
    docs = os.path.join(carpeta, CARPETAS["insumos"])
    for d in (os.path.join(carpeta, CARPETAS["propuesta"]), os.path.join(docs, "general"), os.path.join(docs, "marca")):
        os.makedirs(d)
    for V in videos:
        crear_carpetas_video(carpeta, P, V)
    escribir_json(os.path.join(carpeta, "proyecto.json"), P)
    shutil.copy(os.path.join(base, "plantillas", "brief.md"), os.path.join(carpeta, "brief.md"))
    shutil.copy(os.path.join(base, "plantillas", "solicitud.md"), os.path.join(docs, "solicitud.md"))
    print(f"OK -> {os.path.relpath(carpeta, RAIZ)} · " + (texto_video(videos[0]) if videos else "sin videos todavía"))
    print("Siguiente: " + siguiente_paso(P))
    return 0


def texto_video(V):
    return f"{V['n']}. {V['titulo']} · {duracion_texto(V['duracion_s'])} · {', '.join(V['formatos'])}"


def abrir(base, ref):
    carpeta = resolver_proyecto(base, ref)
    P = leer_json(os.path.join(carpeta, "proyecto.json"))
    if P.get("version") != 2:
        raise SystemExit(f"ERROR: {P.get('id')} es de la versión de un solo video: créalo de nuevo con `nuevo` y `video`")
    return carpeta, P


def guardar(carpeta, P):
    escribir_json(os.path.join(carpeta, "proyecto.json"), P)


def elegir_video(P, n):
    """El video N (o el único del proyecto)."""
    if n is None:
        if len(P["videos"]) == 1:
            return P["videos"][0]
        raise Negado("el proyecto tiene %d videos: di cuál con --video N (%s)" % (len(P["videos"]), " · ".join(f"{v['n']} {v['slug']}" for v in P["videos"]) or "ninguno"))
    V = next((v for v in P["videos"] if v["n"] == n), None)
    if not V:
        raise Negado(f"no hay video {n} (hay: {', '.join(str(v['n']) for v in P['videos']) or 'ninguno'})")
    return V


def cmd_video(a, base):
    T = cargar_tarifas(base)
    carpeta, P = abrir(base, a.proyecto)
    previo = next((v for v in P["videos"] if v["slug"] == a.slug), None)
    if P["fase"] not in ("descubrimiento", "propuesta"):
        return cambiar_formato(T, carpeta, P, previo, a)
    if a.quitar:
        if not previo or len(P["videos"]) == 1:
            raise SystemExit("ERROR: no hay un video «%s» que quitar (o es el único)" % a.slug)
        previas = {v["slug"]: carpeta_video(P, v) for v in P["videos"]}
        P["videos"].remove(previo)
        mover_numeros(carpeta, P, previas, previo)
        msg = f"video «{a.slug}» fuera (sus carpetas quedan en _retirados/)"
    else:
        dur, fmt = a.duracion or (previo or {}).get("duracion_s"), a.formato or ",".join((previo or {}).get("formatos") or [])
        V = nuevo_video(T, previo["n"] if previo else len(P["videos"]) + 1, a.slug, dur, fmt, a.titulo or (previo or {}).get("titulo"),
                        a.tema or (previo or {}).get("tema"), a.voz or (previo or {}).get("voz"))
        if previo:
            P["videos"][P["videos"].index(previo)] = V
        else:
            P["videos"].append(V)
        crear_carpetas_video(carpeta, P, V)
        msg = ("corregido: " if previo else "agregado: ") + texto_video(V)
    anotar(P, hoy(a.fecha).isoformat(), "video", msg)
    guardar(carpeta, P)
    print("OK " + msg)
    if P.get("cotizacion"):
        print("AVISO: la cotización ya no coincide: vuelve a correr `cotizar`")
    return 0


def cambiar_formato(T, carpeta, P, V, a):
    """Con la propuesta aceptada solo cambia CUÁL formato (no cuántos: el precio es el mismo), y antes del storyboard."""
    formatos = list(dict.fromkeys(f.strip() for f in (a.formato or "").split(",") if f.strip()))
    if not V or a.quitar or a.duracion or a.titulo or a.tema or a.voz or not formatos:
        raise SystemExit(f"ERROR: la propuesta ya se aceptó (fase «{P['fase']}»): un video más u otra duración es otra cotización; "
                         "lo único que cambia aquí es cuál formato (`video <proyecto> <slug> --formato F`)")
    malos = [f for f in formatos if f not in T["formatos_validos"]]
    if malos or len(formatos) != len(V["formatos"]):
        raise SystemExit(f"ERROR: se cotizaron {len(V['formatos'])} formato(s) ({', '.join(V['formatos'])}): cambia cuál, no cuántos "
                         f"(válidos: {', '.join(T['formatos_validos'])}); uno más es un extra y otra cotización")
    if V["fase"] not in ("pendiente", "guion"):
        raise SystemExit(f"ERROR: el video {V['n']} ya va en «{V['fase']}»: el formato se define antes del storyboard")
    antes, V["formatos"] = V["formatos"], formatos
    anotar(P, hoy(a.fecha).isoformat(), "video", f"video {V['n']}: formato {', '.join(antes)} → {', '.join(formatos)} (mismo precio)")
    guardar(carpeta, P)
    print(f"OK corregido: {texto_video(V)}")
    return 0


def mover_numeros(carpeta, P, previas, quitado):
    """Tras quitar un video: los de después bajan de número; lo del que salió se guarda en _retirados/ (no se borra)."""
    def mover(a_, b_):
        if os.path.isdir(a_):
            os.makedirs(os.path.dirname(b_), exist_ok=True)
            os.rename(a_, b_)
    nombre = os.path.basename(previas[quitado["slug"]])
    mover(os.path.join(carpeta, previas[quitado["slug"]]), os.path.join(carpeta, "_retirados", "videos-" + nombre))
    mover(os.path.join(carpeta, CARPETAS["insumos"], nombre), os.path.join(carpeta, "_retirados", "documentacion-" + nombre))
    for k, v in enumerate(P["videos"], 1):
        v["n"] = k
        viejo, nuevo = previas[v["slug"]], carpeta_video(P, v)
        if viejo != nuevo:
            mover(os.path.join(carpeta, viejo), os.path.join(carpeta, nuevo))
            mover(os.path.join(carpeta, CARPETAS["insumos"], os.path.basename(viejo)), os.path.join(carpeta, CARPETAS["insumos"], os.path.basename(nuevo)))


def cmd_definir(a, base):
    carpeta, P = abrir(base, a.proyecto)
    for par in a.pares:
        k, sep, v = par.partition("=")
        if not sep or k not in CLAVES_DEFINIR:
            print(f"ERROR: «{par}»: va CLAVE=VALOR con una de: {', '.join(CLAVES_DEFINIR)}", file=sys.stderr)
            return 2
        if k in ("marca.primario", "marca.secundario") and v and not re.fullmatch(r"#[0-9A-Fa-f]{6}", v):
            print(f"ERROR: {k} es un color #RRGGBB", file=sys.stderr)
            return 2
        if k == "marca.logo" and v and not os.path.isfile(os.path.join(carpeta, v)):
            print(f"ERROR: {k}: no existe «{v}» en la carpeta del proyecto (ponlo en documentacion/marca/)", file=sys.stderr)
            return 2
        if k == "no_debe_salir":
            v = [x.strip() for x in v.split(";") if x.strip()]
        d, *resto = k.split(".")
        if resto:
            P[d][resto[0]] = v
        else:
            P[d] = v
    guardar(carpeta, P)
    print("OK " + " · ".join(x.partition("=")[0] for x in a.pares))
    return 0


# ---------------------------------------------------------------- cotización
def siguiente_numero(base, anio, propio=None):
    n = 0
    for d in todos(base):
        c = leer_json(os.path.join(d, "proyecto.json")).get("cotizacion") or {}
        m = re.match(r"COT-(\d{4})-(\d{3})$", c.get("numero") or "")
        if m and int(m.group(1)) == anio and os.path.basename(d) != propio:
            n = max(n, int(m.group(2)))
    return f"COT-{anio}-{n + 1:03d}"


def emisor(base):
    ruta = os.path.join(base, "emisor.json")
    if os.path.isfile(ruta):
        return leer_json(ruta), False
    return leer_json(os.path.join(base, "emisor.ejemplo.json")), True


def css_raiz():
    tk = leer_json(os.path.join(RAIZ, "design", "tokens.json"))
    doc, pal = tk["documento"], tk["paletas"][PALETA]

    def rgb(h):
        h = h.lstrip("#")
        return ",".join(str(int(h[i:i + 2], 16)) for i in (0, 2, 4))
    t = rgb(doc["tinta"])
    ac = rgb(pal["papel_tinta"])
    # papel casi blanco (el del informe, aclarado): un documento técnico, no un cartel
    return (":root { --papel: color-mix(in srgb, %s 30%%, white); --tinta: %s; --acento: %s; --acento-medio: rgba(%s,.55); "
            "--acento-suave: rgba(%s,.12); --acento-tenue: rgba(%s,.05); --gris: rgba(%s,.68); --tinta-suave: rgba(%s,.86); "
            "--regla: rgba(%s,.18); --regla-fuerte: rgba(%s,.55); --fondo-pantalla: rgba(%s,.16); --sombra: rgba(0,0,0,.18); }"
            % (doc["papel"], doc["tinta"], pal["papel_tinta"], ac, ac, ac, t, t, t, t, t))


def variables(T):
    """Las variables que pueden usar los términos y la lista «a favor» de tarifas.json."""
    vals = dict(T["plazos"])
    vals["validez_dias"] = T["validez_dias"]
    for f in T["fases"]:
        vals[f"rondas_{f['id']}"] = f["rondas"]
    for pg in T["pagos"]:
        vals[f"pago_{pg['id']}"] = pg["porcentaje"]
    for k, e in T["extras"].items():
        if e["precio"] is not None:
            vals[k] = q(e["precio"]).replace(".00", "")
    vals["total_ejemplo"] = cronograma(T, 180)[2]
    return vals


def texto_termino(T, s):
    return s.format(**variables(T))


# ---------------------------------------------------------------- el documento (propuesta técnica)
# Dos documentos con la misma base: la propuesta general (sin cliente) y la propuesta con empresa. Cada hoja es una
# <section class="pagina"> Letter; las secciones se numeran (1, 1.1…) y el índice se llena al final con su página.

def plazo_texto(T, fid, duracion_s=None, urgente=False):
    """Texto del plazo de una fase; sin duración (propuesta general), el del video va como rango."""
    if fid == "insumos":
        return "Inicia el cronograma"
    if fid == "garantia":
        return f'{T["plazos"]["garantia_dias_naturales"]} días naturales'
    if fid == "descubrimiento":
        return "Antes de cotizar"
    plazo = plazo_fase(T, fid, duracion_s or 60, urgente)
    if not plazo:
        return "—"
    return f'{plazo} día{"s" if plazo > 1 else ""} hábil{"es" if plazo > 1 else ""}'


def nombre_pago(T, pid):
    return {"anticipo": "Anticipo", "storyboard": "Segundo desembolso", "final": "Desembolso final"}.get(pid, pid)


def cronograma(T, duracion_s, urgente=False):
    """Ejemplo: el cliente devuelve sus correcciones el mismo día (plazos.ejemplo_revision_dias) y un ajuste de la mitad del plazo.
    Devuelve las filas (fase, [(desde, hasta, tipo)]), los hitos (día, texto, pago) y el total en días hábiles."""
    resp = T["plazos"].get("ejemplo_revision_dias", 0)
    filas, hitos, d = [], [(0, "Información completa", None)], 0
    aprob = {"guion": "Guion aprobado", "storyboard": "Storyboard aprobado", "video": "Video aprobado"}
    for fid in ("guion", "storyboard", "video"):
        p = plazo_fase(T, fid, duracion_s, urgente)
        aj = max(1, (p + 1) // 2)
        tramos = [(d, d + p, "elab")] + ([(d + p, d + p + resp, "rev")] if resp else []) + [(d + p + resp, d + p + resp + aj, "aj")]
        filas.append((fid, tramos))
        d += p + resp + aj
        hitos.append((d, aprob[fid], fase_def(T, fid).get("pago")))
    p = plazo_fase(T, "entrega", duracion_s, urgente)
    filas.append(("entrega", [(d, d + p, "elab")]))
    d += p
    hitos.append((d, "Entrega final", "final"))
    filas.append(("garantia", [(d, d + 5, "gar")]))
    return filas, hitos, d


def svg_gantt(T, duracion_s, urgente=False):
    filas, hitos, total = cronograma(T, duracion_s, urgente)
    span = total + 5
    semanas = -(-span // 5)
    span = semanas * 5
    W, L, top, alto = 672, 150, 30, 34
    ancho = W - L - 4
    x = lambda dia: L + dia * ancho / span
    H = top + alto * len(filas) + 8
    s = [f'<svg class="gantt" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-label="Cronograma">',
         '<defs><pattern id="rayas" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">'
         '<rect class="g-rev" width="6" height="6"/><line class="g-raya" x1="0" y1="0" x2="0" y2="6"/></pattern></defs>']
    for k in range(semanas):
        x0, x1 = x(k * 5), x(k * 5 + 5)
        if k % 2 == 0:
            s.append(f'<rect class="g-banda" x="{x0:.1f}" y="{top - 4}" width="{x1 - x0:.1f}" height="{H - top}"/>')
        s.append(f'<text class="g-eje" x="{(x0 + x1) / 2:.1f}" y="16" text-anchor="middle">Semana {k + 1}</text>')
    s.append(f'<line class="g-base" x1="{L}" y1="{top - 4}" x2="{W - 4}" y2="{top - 4}"/>')
    for i, (fid, tramos) in enumerate(filas):
        y = top + i * alto
        s.append(f'<text class="g-fila" x="0" y="{y + 21}">{esc(fase_def(T, fid)["nombre_largo"])}</text>')
        s.append(f'<line class="g-guia" x1="{L}" y1="{y + alto}" x2="{W - 4}" y2="{y + alto}"/>')
        for a, b, tipo in tramos:
            clase = {"elab": "g-elab", "aj": "g-aj", "gar": "g-gar"}.get(tipo)
            fill = ' fill="url(#rayas)"' if tipo == "rev" else ""
            s.append(f'<rect class="{clase or "g-rev-borde"}"{fill} x="{x(a):.1f}" y="{y + 9}" width="{x(b) - x(a):.1f}" height="16"/>')
    for dia, _txt, _pago in hitos:
        cx = x(dia)
        s.append(f'<line class="g-hito-linea" x1="{cx:.1f}" y1="{top - 4}" x2="{cx:.1f}" y2="{H - 8}"/>')
        s.append(f'<path class="g-hito" d="M{cx:.1f},{top - 10} l6,6 l-6,6 l-6,-6 z"/>')
    s.append("</svg>")
    leyenda = ('<div class="leyenda"><span><i class="l-elab"></i>Elaboración</span>'
               + ('<span><i class="l-rev"></i>Revisión del cliente</span>' if T["plazos"].get("ejemplo_revision_dias", 0) else '')
               + '<span><i class="l-aj"></i>Ajustes</span><span><i class="l-gar"></i>Garantía</span><span><i class="l-hito"></i>Hito</span></div>')
    return "".join(s) + leyenda, hitos, total


def escalon(T, urgente=False):
    """Cada cuántos días hábiles arranca el video siguiente: lo que dura la fase más larga (así hay un video por fase a la vez)."""
    resp = T["plazos"].get("ejemplo_revision_dias", 0)
    return max(p + resp + max(1, (p + 1) // 2) for p in (plazo_fase(T, f, 60, urgente) for f in ("guion", "storyboard", "video")))


def cronograma_videos(T, videos, urgente=False):
    """El ejemplo de `cronograma` para N videos escalonados: [(video, desde, filas, hitos, entrega)] y el total."""
    out, paso = [], escalon(T, urgente)
    for k, V in enumerate(videos):
        filas, hitos, total = cronograma(T, V["duracion_s"], urgente)
        out.append((V, k * paso, filas, [(d + k * paso, t, p) for d, t, p in hitos[1:]], total + k * paso))
    return out, out[-1][4]


def svg_gantt_videos(T, videos, urgente=False):
    """Una fila por video; dentro, sus fases (G guion · S storyboard · V video · E entrega) y la garantía."""
    plan, total = cronograma_videos(T, videos, urgente)
    semanas = -(-(total + 5) // 5)
    span, W, L, top, alto = semanas * 5, 672, 168, 30, 34
    x = lambda dia: L + dia * (W - L - 4) / span
    H = top + alto * len(plan) + 8
    s = [f'<svg class="gantt" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" aria-label="Cronograma por video">']
    cada = max(1, math.ceil(semanas / 9))
    for k in range(semanas):
        x0, x1 = x(k * 5), x(k * 5 + 5)
        if k % 2 == 0:
            s.append(f'<rect class="g-banda" x="{x0:.1f}" y="{top - 4}" width="{x1 - x0:.1f}" height="{H - top}"/>')
        if k % cada == 0:
            s.append(f'<text class="g-eje" x="{(x0 + x1) / 2:.1f}" y="16" text-anchor="middle">{"Semana " if semanas <= 7 else "S"}{k + 1}</text>')
    s.append(f'<line class="g-base" x1="{L}" y1="{top - 4}" x2="{W - 4}" y2="{top - 4}"/>')
    for i, (V, d0, filas, _h, entrega) in enumerate(plan):
        y = top + i * alto
        titulo = V["titulo"] if len(V["titulo"]) <= 21 else V["titulo"][:20].rstrip() + "…"
        s.append(f'<text class="g-fila" x="0" y="{y + 21}">{V["n"]}. {esc(titulo)}</text>')
        s.append(f'<line class="g-guia" x1="{L}" y1="{y + alto}" x2="{W - 4}" y2="{y + alto}"/>')
        for fid, tramos in filas:
            for a, b, tipo in tramos:
                clase = {"elab": "g-elab", "aj": "g-aj", "gar": "g-gar"}.get(tipo, "g-rev-borde")
                ancho = x(d0 + b) - x(d0 + a)
                s.append(f'<rect class="{clase}" x="{x(d0 + a):.1f}" y="{y + 7}" width="{ancho:.1f}" height="20"/>')
                if tipo == "elab" and ancho >= 13:
                    s.append(f'<text class="g-letra" x="{x(d0 + a) + ancho / 2:.1f}" y="{y + 21}" text-anchor="middle">{fid[0].upper()}</text>')
        s.append(f'<path class="g-hito" d="M{x(entrega):.1f},{y + 11} l6,6 l-6,6 l-6,-6 z"/>')
    s.append("</svg>")
    return "".join(s) + ('<div class="leyenda"><span><i class="l-elab"></i>G guion · S storyboard · V video · E entrega</span><span><i class="l-aj"></i>Ajustes</span>'
                         '<span><i class="l-gar"></i>Garantía</span><span><i class="l-hito"></i>Entrega final</span></div>'), plan, total


def svg_flujo(T):
    fases = T["fases"]
    W, w, h, gap, fila2 = 672, 150, 64, 24, 104
    s = [f'<svg class="flujo" viewBox="0 0 {W} {fila2 + h + 2}" width="{W}" height="{fila2 + h + 2}" role="img" aria-label="Fases del proyecto">']
    pos = []
    for i, f in enumerate(fases):
        col, row = i % 4, i // 4
        x0, y0 = col * (w + gap), 1 + row * fila2
        pos.append((x0, y0))
        clase = "f-caja f-cliente" if f["id"] in ("insumos",) else "f-caja"
        s.append(f'<rect class="{clase}" x="{x0 + .5}" y="{y0}" width="{w - 1}" height="{h}"/>')
        s.append(f'<text class="f-num" x="{x0 + 12}" y="{y0 + 22}">{i + 1}</text>')
        s.append(f'<text class="f-nom" x="{x0 + 30}" y="{y0 + 22}">{esc(f["nombre_corto"])}</text>')
        pago = next((p for p in T["pagos"] if p["id"] == f.get("pago")), None)
        if pago:
            sub = f'Pago {pago["porcentaje"]} %'
        elif f["id"] == "insumos":
            sub = "Inicia el cronograma"
        elif f["id"] == "garantia":
            sub = plazo_texto(T, "garantia")
        elif f["rondas"]:
            sub = f'{f["rondas"]} rondas incluidas'
        else:
            sub = "Resumen del proyecto"
        if sub:
            s.append(f'<text class="f-sub" x="{x0 + 12}" y="{y0 + 48}">{esc(sub)}</text>')
    for i in range(len(fases) - 1):
        (xa, ya), (xb, yb) = pos[i], pos[i + 1]
        if ya == yb:
            s.append(f'<path class="f-flecha" d="M{xa + w + 3},{ya + h / 2} H{xb - 5}"/><path class="f-punta" d="M{xb - 2},{ya + h / 2} l-7,-4 v8 z"/>')
        else:
            ym = ya + h + (fila2 - h) / 2
            s.append(f'<path class="f-flecha" d="M{xa + w / 2},{ya + h + 1} V{ym} H{xb + w / 2} V{yb - 5}"/>'
                     f'<path class="f-punta" d="M{xb + w / 2},{yb - 1} l-4,-7 h8 z"/>')
    s.append("</svg>")
    return "".join(s)


class Doc:
    """Arma las hojas y lleva la numeración de secciones para el índice."""

    def __init__(self, T, E, codigo, titulo_corto, borrador):
        self.T, self.E, self.codigo, self.corto, self.borrador = T, E, codigo, titulo_corto, borrador
        self.paginas, self.secciones, self.n1, self.n2, self.tablas, self.figuras = [], [], 0, 0, 0, 0

    def h1(self, titulo):
        self.n1 += 1
        self.n2 = 0
        self.secciones.append((str(self.n1), titulo, len(self.paginas) + 1))
        return f'<h2 class="h1"><span class="num">{self.n1}</span>{esc(titulo)}</h2>'

    def h2(self, titulo, derecha="", indice=True):
        self.n2 += 1
        num = f"{self.n1}.{self.n2}"
        if indice:
            self.secciones.append((num, titulo, len(self.paginas) + 1))
        d = f'<span class="h2-meta">{derecha}</span>' if derecha else ""
        return f'<h3 class="h2"><span class="num">{num}</span><span class="t">{esc(titulo)}</span>{d}</h3>'

    def num(self, titulo):
        return next(n for n, t, _p in self.secciones if t == titulo)

    def tabla(self, titulo):
        self.tablas += 1
        return f'<p class="leyenda-t">Tabla {self.tablas}. {esc(titulo)}</p>'

    def figura(self, titulo):
        self.figuras += 1
        return f'<p class="leyenda-t">Figura {self.figuras}. {esc(titulo)}</p>'

    def hoja(self, cuerpo, portada=False):
        if portada:
            self.paginas.append(f'<section class="pagina portada">{cuerpo}' + "{PIE}</section>")
        else:
            marca = f" · {self.borrador}" if isinstance(self.borrador, str) else ""
            cab = (f'<header class="cabeza"><span>{esc(self.corto)}</span><span>{esc(self.codigo + marca)}</span></header>')
            self.paginas.append(f'<section class="pagina">{cab}<div class="cuerpo">{cuerpo}</div>' + "{PIE}</section>")

    def html(self):
        n = len(self.paginas)
        indice = "".join(
            f'<div class="ind {"ind1" if "." not in num else "ind2"}"><span class="num">{num}</span><span class="t">{esc(t)}</span>'
            f'<span class="puntos"></span><span class="pag">{pag}</span></div>' for num, t, pag in self.secciones)
        out = []
        for k, p in enumerate(self.paginas, 1):
            pie = (f'<footer class="pie"><span>{esc(self.E["nombre"])}</span><span>Página {k} de {n}</span></footer>')
            out.append(p.replace("{PIE}", "" if k == 1 else pie).replace("{INDICE}", indice))
        return "\n".join(out)


def bloque_contacto(E):
    filas = [("Nombre", E["nombre"]), ("NIT", E.get("nit")), ("Correo", E.get("correo")), ("Teléfono y WhatsApp", E.get("telefono")),
             ("Ciudad", E.get("ciudad"))]
    return "".join(f'<tr><th>{esc(k)}</th><td>{esc(v)}</td></tr>' for k, v in filas if v)


def portada(D, sobre, titulo, subtitulo, meta, para=None):
    E = D.E
    b = f'<div class="borrador">{esc(D.borrador if isinstance(D.borrador, str) else "BORRADOR")}</div>' if D.borrador else ""
    meta_h = "".join(f'<tr><th>{esc(k)}</th><td>{esc(v)}</td></tr>' for k, v in meta)
    para_h = (f'<div class="para"><p class="rotulo">Preparado para</p><p class="quien">{esc(para[0])}</p>'
              + (f'<p class="det">{esc(para[1])}</p>' if para[1] else "") + "</div>") if para else ""
    D.hoja(f'{b}<div class="port-arriba"><span class="port-nombre">{esc(E["nombre"])}</span><span>{esc(E.get("oficio", ""))}</span></div>'
           f'<div class="port-centro"><p class="rotulo">{esc(sobre)}</p><h1 class="port-titulo">{esc(titulo)}</h1>'
           f'<p class="port-sub">{esc(subtitulo)}</p>{para_h}</div>'
           f'<div class="port-abajo"><div class="port-doc"><p class="rotulo">Documento</p><table class="meta-doc">{meta_h}</table></div>'
           f'<div class="port-de"><p class="rotulo">Preparado por</p><table class="meta-doc">{bloque_contacto(E)}</table></div></div>',
           portada=True)


def hoja_indice(D):
    D.hoja('<h2 class="h1 sin-num">Contenido</h2><div class="indice">{INDICE}</div>')


def sec_alcance(D, intro):
    T = D.T
    v = variables(T)
    incl = "".join(f"<li>{esc(x)}</li>" for x in T["incluye"])
    fuera = "".join(f"<li>{esc(x)}</li>" for x in T["fuera_alcance"])
    sup = "".join(f"<li>{esc(x.format(**v))}</li>" for x in T["supuestos"])
    return (intro + D.h2("Alcance", "Lo que incluye el servicio y lo que queda fuera, salvo que se cotice aparte")
            + f'<div class="dos alcance"><div><p class="rotulo">Incluido</p><ul class="vineta">{incl}</ul></div>'
            + f'<div><p class="rotulo">Fuera del alcance</p><ul class="vineta">{fuera}</ul></div></div>'
            + D.h2("Supuestos") + '<p>Los plazos y precios de este documento parten de estos supuestos:</p>' + f'<ol class="numerada">{sup}</ol>')


def sec_metodologia(D):
    T = D.T
    filas = ""
    for i, f in enumerate(T["fases"], 1):
        pago = next((p for p in T["pagos"] if p["id"] == f.get("pago")), None)
        filas += (f'<tr><td class="c">{i}</td><td>{esc(f["nombre_largo"])}</td><td>{esc(f["entregable"])}</td>'
                  f'<td class="c">{f["rondas"] or "—"}</td><td class="c">{str(pago["porcentaje"]) + " %" if pago else "—"}</td></tr>')
    return (D.h1("Metodología")
            + '<p>El proyecto avanza en ocho fases. Cada una termina con un entregable que usted revisa y aprueba por escrito antes de '
              'pasar a la siguiente, de modo que el trabajo siempre se construye sobre decisiones ya tomadas. Los pagos están '
              'ligados a esos hitos y no a fechas.</p>'
            + D.h2("Flujo del proyecto") + svg_flujo(T) + D.figura("Fases del proyecto y pagos asociados.")
            + D.h2("Resumen de fases")
            + '<table class="tabla"><thead><tr><th class="c">#</th><th>Fase</th><th>Entregable</th><th class="c">Rondas incluidas</th>'
              f'<th class="c">Pago</th></tr></thead><tbody>{filas}</tbody></table>'
            + D.tabla("Entregable, rondas de revisión y pago de cada fase."))


def bloque_fase(D, i, f, duracion_s=None, urgente=False):
    T = D.T
    pago = next((p for p in T["pagos"] if p["id"] == f.get("pago")), None)
    meta = [("Plazo", plazo_texto(T, f["id"], duracion_s, urgente)), ("Rondas", str(f["rondas"]) if f["rondas"] else "—"),
            ("Pago", f'{pago["porcentaje"]} %' if pago else "—")]
    meta_h = "".join(f'<div><span class="k">{k}</span><span>{esc(v)}</span></div>' for k, v in meta)
    act = "".join(f"<li>{esc(x)}</li>" for x in f["actividades"])
    filas = [("Objetivo", esc(f["objetivo"])), ("Por qué importa", esc(f["por_que"])), ("Actividades", f'<ul class="vineta">{act}</ul>'),
             ("Usted aporta", esc(f["cliente"])), ("Entregable", esc(f["entregable"])), ("Criterio de aceptación", esc(f["aceptacion"]))]
    det = "".join(f'<tr><th>{k}</th><td>{v}</td></tr>' for k, v in filas)
    return (f'<div class="fase">' + D.h2(f["nombre_largo"], f"Fase {i} de {len(T['fases'])}", indice=False)
            + f'<div class="fase-meta">{meta_h}</div><table class="det">{det}</table></div>')


def hojas_fases(D, duracion_s=None, urgente=False):
    fases = D.T["fases"]
    grupos = [fases[0:2], fases[2:4], fases[4:6], fases[6:8]]
    k = 1
    for g, grupo in enumerate(grupos):
        cuerpo = D.h1("Descripción de las fases") if g == 0 else ""
        if g == 0:
            cuerpo += '<p>Para cada fase: qué busca, por qué es importante, qué se hace, qué se necesita de usted y cuándo se da por terminada.</p>'
        for f in grupo:
            cuerpo += bloque_fase(D, k, f, duracion_s, urgente)
            k += 1
        D.hoja(cuerpo)
    D.hoja(sec_compromisos(D))


def sec_compromisos(D):
    """Lo que el cliente tiene asegurado (tarifas.json → a_favor), dicho con claridad y sin letra chica."""
    v = variables(D.T)
    filas = "".join(f'<tr><th>{esc(x["titulo"].format(**v))}</th><td>{esc(x["texto"].format(**v))}</td></tr>' for x in D.T["a_favor"])
    T = D.T
    sin = ["Las rondas incluidas en guion, storyboard y video", "Los ajustes al video con marca de agua, antes de la entrega final",
           f'La corrección de errores técnicos durante {T["plazos"]["garantia_dias_naturales"]} días después de la entrega']
    con = ["Una ronda adicional a las incluidas", "Volver a una fase ya aprobada", "Cambios de texto después del storyboard (requieren grabar la voz)",
           f'Cambios pedidos después de la entrega final ({v["ronda_video"]} por ronda)']
    li = lambda xs: "".join(f"<li>{esc(x)}</li>" for x in xs)
    return (D.h1("Compromisos con el cliente")
            + '<p>Lo que usted tiene asegurado durante todo el proyecto:</p>' + f'<table class="det compromisos">{filas}</table>'
            + D.h2("Qué no tiene costo y qué sí")
            + f'<div class="dos"><div><p class="rotulo">Sin costo</p><ul class="vineta">{li(sin)}</ul></div>'
              f'<div><p class="rotulo">Con costo, siempre avisado antes</p><ul class="vineta">{li(con)}</ul></div></div>')


def sec_cronograma(D, duracion_s, urgente, general):
    T = D.T
    gantt, hitos, total = svg_gantt(T, duracion_s, urgente)
    resp = T["plazos"]["respuesta_cliente_dias"]
    hit = "".join(f'<tr><td>{esc(t)}</td><td class="n">{d}</td><td>{esc(nombre_pago(T, p) + " " + str(fase_def_pago(T, p)) + " %") if p else "—"}</td></tr>'
                  for d, t, p in hitos)
    cuerpo = (D.h1("Cronograma")
              + f'<p>El cronograma cuenta días hábiles desde que la información del proyecto está completa (día 0). La propuesta, '
                f'la aprobación y el anticipo ocurren antes. Es un ejemplo: en cada fase el productor entrega en su plazo, usted '
                f'envía todas sus correcciones el mismo día y el productor las aplica en una ronda de ajustes. Usted tiene hasta '
                f'{resp} días hábiles para responder; cada día que use, y cada ronda adicional, corre el calendario.</p>'
              + D.h2("Cronograma de referencia" if general else "Cronograma del proyecto") + gantt
              + D.figura(f"Diagrama de Gantt, ejemplo con correcciones el mismo día: {total} días hábiles hasta la entrega final"
                         + (", con entrega urgente." if urgente else (", para cualquier duración del video." if general else ".")))
              + D.h2("Hitos") + '<table class="tabla"><thead><tr><th>Hito</th><th class="n">Día hábil</th><th>Pago</th></tr></thead>'
              + f'<tbody>{hit}</tbody></table>' + D.tabla("Hitos del proyecto y pagos asociados."))
    D.hoja(cuerpo)


def sec_cronograma_videos(D, videos, urgente):
    """El cronograma de un proyecto con varios videos: escalonados, un video por fase a la vez."""
    T = D.T
    gantt, plan, total = svg_gantt_videos(T, videos, urgente)
    resp, paso = T["plazos"]["respuesta_cliente_dias"], escalon(T, urgente)
    filas = "".join(f'<tr><td>{V["n"]}. {esc(V["titulo"])}</td>' + "".join(f'<td class="n">{d}</td>' for d, _t, _p in hitos) + "</tr>" for V, _d, _f, hitos, _e in plan)
    diagrama = (D.h1("Cronograma")
           + f'<p>El cronograma cuenta días hábiles desde que la información del proyecto está completa (día 0). Los {len(videos)} videos '
             f'van escalonados, en el orden de la tabla: cuando se aprueba el guion de uno empieza el guion del siguiente, cada {paso} días '
             f'hábiles. Es un ejemplo con sus correcciones enviadas el mismo día; usted tiene hasta {resp} días hábiles para responder, y '
             f'cada día que use, o cada ronda adicional, corre el calendario de ese video y de los que siguen.</p>'
           + D.h2("Cronograma del proyecto") + gantt
           + D.figura(f"Diagrama de Gantt, ejemplo con correcciones el mismo día: {total} días hábiles hasta la última entrega" + (", con entrega urgente." if urgente else ".")))
    cab = '<table class="tabla"><thead><tr><th>Video</th><th class="n">Guion aprobado</th><th class="n">Storyboard aprobado</th><th class="n">Video aprobado</th><th class="n">Entrega final</th></tr></thead>'
    cuerpo = (D.h2("Hitos por video") + '<p>Día hábil de cada hito. Al aprobar cada storyboard se paga el segundo desembolso de ese video y, contra su entrega, el final.</p>')
    if len(videos) <= 8:
        D.hoja(diagrama + cuerpo + cab + f"<tbody>{filas}</tbody></table>" + D.tabla("Hitos de cada video, en días hábiles desde el día 0."))
        return
    D.hoja(diagrama)
    for k, trozo in enumerate(trozos(filas, 20)):
        D.hoja((cuerpo if not k else "") + cab + f"<tbody>{trozo}</tbody></table>" + (D.tabla("Hitos de cada video, en días hábiles desde el día 0.") if not k else ""))


def trozos(filas, n):
    """Parte un texto de <tr>…</tr> en grupos de n filas (una tabla larga pasa a la hoja siguiente)."""
    trs = re.findall(r"<tr.*?</tr>", filas, re.S)
    return ["".join(trs[i:i + n]) for i in range(0, len(trs), n)] or [""]


def fase_def_pago(T, pid):
    return next(p["porcentaje"] for p in T["pagos"] if p["id"] == pid)


def sec_pagos(D, montos=None):
    T = D.T
    tasa = round(T["impuesto"]["tasa"] * 100)
    filas = ""
    for p in (montos or T["pagos"]):
        m = (f'<td class="n">{q(p["monto"])}</td><td class="n">{q(p["con_impuesto"])}</td>' if montos else "")
        de = f' · video {p["video"]}' if montos and p.get("video") and sum(1 for x in montos if x["id"] == p["id"]) > 1 else ""
        filas += f'<tr><td>{esc(nombre_pago(T, p["id"]) + de)}</td><td>{esc(p["cuando"])}</td><td class="n">{p["porcentaje"]} %</td>{m}</tr>'
    if montos and len(montos) > 16:   # muchos videos: la tabla sigue en otra hoja
        cab_l = f'<table class="tabla"><thead><tr><th>Desembolso</th><th>Momento</th><th class="n">%</th><th class="n">Monto</th><th class="n">Con {tasa} %</th></tr></thead><tbody>'
        partes = trozos(filas, 24)
        for k, x in enumerate(partes[:-1]):
            D.hoja((D.h2("Forma de pago") if not k else "") + cab_l + x + "</tbody></table>")
        return cab_l + partes[-1] + "</tbody></table>" + D.tabla("Desembolsos y el hito que los activa.")
    cab = f'<th class="n">Monto</th><th class="n">Con {tasa} %</th>' if montos else ""
    return (D.h2("Forma de pago") + ("" if montos else '<p>El pago se divide en tres desembolsos ligados a hitos del proyecto. Con varios videos, el anticipo se calcula sobre el total y los otros dos se pagan por video.</p>')
            + f'<table class="tabla"><thead><tr><th>Desembolso</th><th>Momento</th><th class="n">%</th>{cab}</tr></thead><tbody>{filas}</tbody></table>'
            + D.tabla("Desembolsos y el hito que los activa."))


def sec_extras(D):
    T = D.T
    filas = "".join(f'<tr><td>{esc(e["descripcion"])}</td><td class="n">{q(e["precio"]) if e["precio"] is not None else "A cotizar"}</td>'
                    f'<td>{esc(e["unidad"])}</td></tr>' for e in T["extras"].values())
    filas += (f'<tr><td>{esc(T["urgencia"]["descripcion"])}</td><td class="n">+{round(T["urgencia"]["recargo"] * 100)} %</td><td>sobre el subtotal</td></tr>')
    return (D.h2("Servicios adicionales") + '<table class="tabla"><thead><tr><th>Concepto</th><th class="n">Precio</th><th>Unidad</th></tr></thead>'
            + f'<tbody>{filas}</tbody></table>' + D.tabla("Servicios adicionales, a solicitud del cliente."))


def sec_cambios(D):
    T = D.T
    v = variables(T)
    filas = "".join(f'<tr><td>{esc(f["nombre_largo"])}</td><td class="c">{f["rondas"]}</td><td class="n">{v.get("ronda_" + f["id"], "—")}</td></tr>'
                    for f in T["fases"] if f["rondas"] and f["id"] != "propuesta")
    return (D.h1("Gestión de cambios")
            + '<p>Las revisiones son parte del proceso y están incluidas en el precio. Esta sección explica cómo se administran para '
              'que cada cambio se atienda completo y el calendario se mantenga.</p>'
            + D.h2("Rondas incluidas")
            + '<table class="tabla"><thead><tr><th>Fase</th><th class="c">Rondas incluidas</th><th class="n">Ronda adicional</th></tr></thead>'
            + f'<tbody>{filas}</tbody></table>' + D.tabla("Rondas de revisión por fase.")
            + D.h2("Qué es una ronda")
            + '<p>Una ronda es una lista con todos los comentarios de una revisión, enviada de una sola vez. Reunirlos en un mismo '
              'envío permite atenderlos juntos, sin contradicciones, y que el plazo de la fase se mantenga. Si un cambio modifica '
              'el tema, la estructura o la duración del video, se trata como un nuevo alcance y se prepara una cotización para él.</p>'
            )


def paginar(D, bloques, alto=900):
    """Reparte bloques (fn, alto estimado en px) en hojas. fn se llama justo al colocar el bloque, así los h1/h2
    quedan en el índice con la página correcta."""
    cuerpo, usado = "", 0
    for fn, h in bloques:
        if cuerpo and usado + h > alto:
            D.hoja(cuerpo)
            cuerpo, usado = "", 0
        cuerpo += fn()
        usado += h
    if cuerpo:
        D.hoja(cuerpo)


def _lineas(texto, por_linea):
    return max(1, math.ceil(len(texto) / por_linea))


def hoja_terminos(D):
    """Los términos, agrupados (tarifas.json → terminos[*].grupo) y numerados N.1…N.k, en las hojas que hagan falta."""
    T = D.T
    bloques = [(lambda: D.h1("Términos y condiciones")
                + '<p>Estas condiciones buscan que el proyecto avance claro para las dos partes: qué se incluye, cómo se decide y '
                  'qué pasa si algo cambia.</p>', 110)]
    n1 = D.n1 + 1
    grupo = None
    for k, t in enumerate(T["terminos"], 1):
        g = t.get("grupo")
        if g != grupo:
            grupo = g
            bloques.append((lambda g=g: f'<p class="grupo-t">{esc(g)}</p>', 40))
        texto = texto_termino(T, t["texto"])
        h = max(_lineas(t["titulo"], 24), _lineas(texto, 78)) * 18 + 16
        bloques.append((lambda k=k, t=t, texto=texto:
                        f'<div class="termino"><h4><span class="num">{n1}.{k}</span>{esc(t["titulo"])}</h4><p>{esc(texto)}</p></div>', h))
    paginar(D, bloques)
    D.n2 = len(T["terminos"])


def hojas_preguntas(D, total=None):
    T = D.T
    v = dict(variables(T), **({"total_ejemplo": total} if total else {}))   # con varios videos, hasta la última entrega
    bloques = [(lambda: D.h1("Preguntas frecuentes")
                + '<p>Las dudas más comunes antes de empezar un proyecto. El detalle de cada respuesta está en los términos y condiciones.</p>', 90)]
    for x in T["preguntas"]:
        r = x["r"].format(**v)
        h = _lineas(x["p"], 90) * 20 + _lineas(r, 118) * 19 + 24
        bloques.append((lambda x=x, r=r: f'<div class="pregunta"><h4>{esc(x["p"])}</h4><p>{esc(r)}</p></div>', h))
    paginar(D, bloques)


def svg_formatos(T):
    """El mismo cuadro en los cuatro formatos, a la misma altura: se ve cómo cambia el encuadre."""
    H, gap, top = 116, 22, 2
    medidas = [(f, H * a / b) for f in T["formatos"] for a, b in [tuple(int(n) for n in f["id"].split(":"))]]
    total = sum(w for _f, w in medidas) + gap * (len(medidas) - 1)
    W = 672
    x = (W - total) / 2
    s = [f'<svg class="formatos" viewBox="0 0 {W} {H + 62}" width="{W}" height="{H + 62}" role="img" aria-label="Formatos de entrega">']
    for f, w in medidas:
        vert = w < H
        y = top
        s.append(f'<rect class="fx-cielo" x="{x:.1f}" y="{y}" width="{w:.1f}" height="{H}"/>')
        s.append(f'<circle class="fx-sol" cx="{x + w * .78:.1f}" cy="{y + H * .22:.1f}" r="{min(w, H) * .07:.1f}"/>')
        g = y + H * .72
        bw = min(w * .78, H * .9)
        cx = x + w / 2
        pk = g - bw * .5
        s.append(f'<polygon class="fx-volcan" points="{cx - bw / 2:.1f},{g:.1f} {cx - bw * .07:.1f},{pk:.1f} {cx + bw * .07:.1f},{pk:.1f} {cx + bw / 2:.1f},{g:.1f}"/>')
        s.append(f'<rect class="fx-suelo" x="{x:.1f}" y="{g:.1f}" width="{w:.1f}" height="{y + H - g:.1f}"/>')
        tw = w * (.8 if vert else .42)
        s.append(f'<rect class="fx-titulo" x="{x + w * .08:.1f}" y="{y + H * (.14 if f["id"] == "9:16" else .08):.1f}" width="{tw:.1f}" height="{max(5, H * .04):.1f}" rx="1"/>')
        sy = y + H * (.8 if f["id"] == "9:16" else .86)
        s.append(f'<rect class="fx-sub" x="{x + w * .2:.1f}" y="{sy:.1f}" width="{w * .6:.1f}" height="{max(4, H * .03):.1f}" rx="1"/>')
        if f["id"] == "9:16":
            s.append(f'<rect class="fx-segura" x="{x + w * .05:.1f}" y="{y + H * .1:.1f}" width="{w * .78:.1f}" height="{H * .76:.1f}"/>')
            for j in range(3):
                s.append(f'<circle class="fx-ui" cx="{x + w * .91:.1f}" cy="{y + H * (.5 + j * .1):.1f}" r="{w * .045:.1f}"/>')
        s.append(f'<rect class="fx-marco" x="{x:.1f}" y="{y}" width="{w:.1f}" height="{H}"/>')
        c = x + w / 2
        s.append(f'<text class="fx-id" x="{c:.1f}" y="{H + 22}" text-anchor="middle">{esc(f["id"])}</text>')
        s.append(f'<text class="fx-px" x="{c:.1f}" y="{H + 40}" text-anchor="middle">{esc(f["nombre"])}</text>')
        s.append(f'<text class="fx-px" x="{c:.1f}" y="{H + 56}" text-anchor="middle">{esc(f["pixeles"])}</text>')
        x += w + gap
    s.append("</svg>")
    return "".join(s)


def hoja_formatos(D):
    T = D.T
    v = variables(T)
    filas = "".join(f'<tr><td class="nw"><b>{esc(f["id"])}</b><br><span class="gris">{esc(f["nombre"])}</span></td><td>{esc(f["donde"])}</td>'
                    f'<td>{esc(f["mejor"])}</td><td>{esc(f["ojo"])}</td></tr>' for f in T["formatos"])
    rec = "".join(f"<li>{esc(x)}</li>" for x in T["formatos_recomendacion"])
    D.hoja(D.h1("Formatos de entrega")
           + f'<p>El formato es la proporción entre el ancho y el alto del video, y conviene elegirlo según dónde se verá. El precio incluye '
             f'uno; cada formato adicional cuesta {v["formato_extra"]}. No es un recorte: cada escena se vuelve a encuadrar y los textos '
             f'se acomodan al nuevo espacio.</p>'
           + D.h2("Cómo se ve cada formato") + svg_formatos(T)
           + D.figura("La misma escena en los cuatro formatos. En 9:16, la línea punteada marca la zona segura que no tapan los botones de las aplicaciones.")
           + D.h2("Dónde funciona mejor cada uno")
           + '<table class="tabla formatos-t"><thead><tr><th>Formato</th><th>Dónde se usa</th><th>Funciona mejor para</th><th>A tomar en cuenta</th></tr></thead>'
           + f'<tbody>{filas}</tbody></table>' + D.tabla("Formatos y su uso recomendado. Entrega: " + T["especificaciones"])
           + D.h2("Recomendación", indice=False) + f'<ul class="vineta">{rec}</ul>')


def sec_productor(D):
    E = D.E
    return (D.h2("Sobre el productor") + f'<p>{esc(E.get("perfil", ""))}</p>'
            + D.h2("Datos de contacto") + f'<table class="meta-doc ancha">{bloque_contacto(E)}</table>')


def paginas_general(T, E, fecha, borrador):
    """La propuesta general: servicio, metodología, fases, cronograma, inversión y condiciones, sin cliente."""
    codigo = f"PS-{fecha.replace('-', '')}"
    D = Doc(T, E, codigo, "Propuesta de servicios · Video 3D narrado", borrador)
    portada(D, "Propuesta de servicios", "Producción de video 3D narrado",
            "Alcance, metodología, cronograma, inversión y condiciones del servicio.",
            [("Código", codigo), ("Versión", "1.0"), ("Fecha", fecha), ("Vigencia", f'{T["validez_dias"]} días')])
    hoja_indice(D)
    D.hoja(sec_alcance(D, D.h1("Introducción")
                       + '<p>Este documento describe el servicio de producción de video 3D narrado: qué incluye, cómo se trabaja, '
                         'cuánto tarda y cuánto cuesta. Es la base de cada cotización: la propuesta para un proyecto concreto '
                         'conserva estas condiciones y agrega el video descrito, el monto exacto y su calendario.</p>'
                       + D.h2("El servicio")
                       + '<p>Un video en 3D con narración que explica un lugar, un proceso, un producto o una historia mostrándolo '
                         'en movimiento. Se usa para presentar un proyecto, explicar cómo funciona algo, capacitar o comunicar '
                         'resultados. Cada video se escribe y se diseña a partir de la información que usted entrega.</p>'))
    D.hoja(sec_metodologia(D))
    hojas_fases(D)
    hoja_formatos(D)
    sec_cronograma(D, 180, False, True)
    tasa = round(T["impuesto"]["tasa"] * 100)
    precios = "".join(f'<tr><td>{esc(t["etiqueta"])}</td><td class="n">{q(t["precio"] / (t["hasta_s"] / 60))}</td><td class="n"><b>{q(t["precio"])}</b></td></tr>'
                      for t in T["tramos"])
    precios += (f'<tr><td>Minuto adicional, después de {round(T["tramos"][-1]["hasta_s"] / 60)} minutos</td><td class="n">—</td>'
                f'<td class="n"><b>{q(T["minuto_adicional"])}</b></td></tr>')
    D.hoja(D.h1("Inversión")
           + f'<p>El precio depende de la duración del video e incluye todo lo descrito en la sección {D.num("Alcance")}, en un formato de entrega. '
             f'{esc(T["impuesto"]["nota"])} Una duración intermedia toma el precio del tramo siguiente.</p>'
           + D.h2("Precios por duración") + '<table class="tabla"><thead><tr><th>Duración</th><th class="n">Equivale por minuto</th>'
           + f'<th class="n">Precio</th></tr></thead><tbody>{precios}</tbody></table>'
           + D.tabla(f"Precios por duración, en quetzales, sin el {tasa} % del {T['impuesto']['nombre']}.") + sec_pagos(D))
    D.hoja(sec_extras(D) + sec_cambios(D).replace('class="h1"', 'class="h1 aparte"', 1))
    hoja_terminos(D)
    hojas_preguntas(D)
    pasos = ["Una reunión de 20 a 30 minutos para conocer el tema, el objetivo, la duración y el formato.",
             "Una propuesta con su nombre, el video descrito, el monto exacto y el calendario.",
             f'Con su aprobación por escrito y el anticipo del {T["pagos"][0]["porcentaje"]} %, el proyecto inicia.']
    D.hoja(D.h1("Información del productor") + sec_productor(D)
           + D.h2("Próximos pasos") + '<ol class="numerada">' + "".join(f"<li>{esc(x)}</li>" for x in pasos) + "</ol>")
    return D.html()


def paginas_html(T, P, C, E, borrador):
    """La propuesta con empresa: la misma base, dirigida a un cliente, con sus videos, su monto y su calendario."""
    cli, videos = P["cliente"], P["videos"]
    varios = len(videos) > 1
    Dg = C["desglose"]
    urg = C.get("urgente")
    titulo = P.get("nombre") or videos[0]["titulo"]
    D = Doc(T, E, f'{C["numero"]} · v{C["version"]}', f'Propuesta técnica y económica · {cli.get("empresa") or cli["nombre"]}', borrador)
    portada(D, "Propuesta técnica y económica", titulo,
            ("Producción de %d videos 3D narrados" % len(videos) if varios else "Producción de video 3D narrado") + ": alcance, metodología, cronograma, inversión y condiciones.",
            [("Cotización", C["numero"]), ("Versión", f'{C["version"]}.0'), ("Fecha", C["fecha"]), ("Válida hasta", C["valida_hasta"])],
            para=(cli.get("empresa") or cli["nombre"], cli["nombre"] if cli.get("empresa") else cli.get("contacto")))
    hoja_indice(D)
    V = videos[0]
    total_s = sum(v["duracion_s"] for v in videos)
    ficha = [("Cliente", cli["nombre"] + (f' · {cli["empresa"]}' if cli.get("empresa") else "")), ("Contacto", cli.get("contacto")), ("Aprueba", cli.get("aprueba")),
             ("Definición", P.get("definicion")), ("Tema", None if varios else V.get("tema")), ("Objetivo", P.get("objetivo")), ("Público", P.get("publico")), ("Uso previsto", P.get("uso")),
             ("Videos", f"{len(videos)}, {duracion_texto(total_s)} en total" if varios else None),
             ("Duración", None if varios else f'hasta {duracion_texto(V["duracion_s"])}'), ("Formato", None if varios else ", ".join(V["formatos"])),
             ("Narración", "Voz sintética (IA) en " + P.get("idioma", "español")), ("Entrega", "Urgente" if urg else None)]
    en_renglon = ("Definición", "Tema", "Objetivo", "Público", "Uso previsto")
    largos = [(k, v) for k, v in ficha if v and k in en_renglon]
    cortos = [(k, v) for k, v in ficha if v and k not in en_renglon]
    ficha_h = "".join(f'<tr><th>{esc(k)}</th><td colspan="3">{esc(v)}</td></tr>' for k, v in largos)
    for j in range(0, len(cortos), 2):
        par = cortos[j:j + 2]
        ficha_h += "<tr>" + "".join(f'<th>{esc(k)}</th><td>{esc(v)}</td>' for k, v in par) + ("<th></th><td></td>" if len(par) == 1 else "") + "</tr>"
    resumen_h = D.h1("Resumen del proyecto") + D.h2("Datos del proyecto") + f'<table class="det ficha">{ficha_h}</table>'
    if varios:
        filas = "".join(f'<tr><td class="c">{v["n"]}</td><td><b>{esc(v["titulo"])}</b>' + (f'<br><span class="gris">{esc(v["tema"])}</span>' if v.get("tema") and v["tema"] != v["titulo"] else "")
                        + f'</td><td class="nw">hasta {duracion_texto(v["duracion_s"])}</td><td>{", ".join(v["formatos"])}</td></tr>' for v in videos)
        cab = '<table class="tabla"><thead><tr><th class="c">#</th><th>Video</th><th>Duración</th><th>Formato</th></tr></thead><tbody>'
        for k, x in enumerate(trozos(filas, 9)):
            D.hoja((resumen_h + D.h2("Los videos") if not k else "") + cab + x + "</tbody></table>" + (D.tabla("Videos del proyecto, en orden de producción.") if not k else ""))
        D.hoja(sec_alcance(D, ""))
    else:
        partes = sec_alcance(D, resumen_h) if len(largos) <= 3 and sum(len(str(v)) for _k, v in largos) <= 330 else None
        if partes:
            D.hoja(partes)
        else:   # una definición larga: el alcance pasa a su hoja
            D.hoja(resumen_h)
            D.hoja(sec_alcance(D, ""))
    D.hoja(sec_metodologia(D))
    hojas_fases(D, V["duracion_s"], urg)
    hoja_formatos(D)
    if varios:
        sec_cronograma_videos(D, videos, urg)
    else:
        sec_cronograma(D, V["duracion_s"], urg, False)
    tasa = round(T["impuesto"]["tasa"] * 100)

    def fila(l):
        det = f' <span class="gris">({esc(l["detalle"])})</span>' if l["detalle"] else ""
        return f'<tr><td>{esc(l["concepto"])}{det}</td><td class="n">{q(l["monto"])}</td></tr>'
    filas = ""
    if varios:
        for v in videos:
            suyas = [l for l in Dg["lineas"] if l["video"] == v["n"]]
            filas += f'<tr class="grupo"><td>{v["n"]}. {esc(v["titulo"])}</td><td class="n">{q(sum(l["monto"] for l in suyas))}</td></tr>' + "".join(fila(l) for l in suyas)
        filas += "".join(fila(l) for l in Dg["lineas"] if l["video"] is None)
    else:
        filas = "".join(fila(l) for l in Dg["lineas"])
    filas += (f'<tr class="sub"><td>Subtotal</td><td class="n">{q(Dg["subtotal"])}</td></tr>'
              f'<tr><td>{tasa} % {esc(T["impuesto"]["nombre"])}</td><td class="n">{q(Dg["impuesto"])}</td></tr>'
              f'<tr class="tot"><td>Total</td><td class="n">{q(Dg["total"])}</td></tr>')
    cab = '<table class="tabla"><thead><tr><th>Concepto</th><th class="n">Monto</th></tr></thead><tbody>'
    trs = trozos(filas, 22)
    cuerpo = D.h1("Inversión") + D.h2("Detalle")
    for x in trs[:-1]:
        D.hoja(cuerpo + cab + x + "</tbody></table>")
        cuerpo = ""
    cuerpo += cab + trs[-1] + "</tbody></table>" + D.tabla("Inversión del proyecto, en quetzales; el impuesto se suma al facturar.")
    if varios:
        D.hoja(cuerpo)
        if len(Dg["pagos"]) <= 7:
            D.hoja(sec_pagos(D, Dg["pagos"]) + sec_extras(D))
        else:
            D.hoja(sec_pagos(D, Dg["pagos"]))
            D.hoja(sec_extras(D))
    else:
        D.hoja(cuerpo + sec_pagos(D, Dg["pagos"]) + sec_extras(D))
    D.hoja(sec_cambios(D))
    hoja_terminos(D)
    hojas_preguntas(D, cronograma_videos(T, videos, urg)[1])
    D.hoja(D.h1("Aceptación")
           + '<p>Con su firma, o con su aprobación por escrito y el pago del anticipo, el cliente acepta esta propuesta, su alcance '
             'y sus términos. El cronograma inicia cuando la información del proyecto está completa.</p>'
           + firmas(cli, E)
           + D.h1("Información del productor").replace('class="h1"', 'class="h1 aparte"', 1) + sec_productor(D))
    return D.html()


def firmas(cli, E):
    return (f'<div class="firmas"><div class="firma"><span class="quien">{esc(cli.get("aprueba") or cli["nombre"])}</span><span>Cliente</span><span>Firma y fecha</span></div>'
            f'<div class="firma"><span class="quien">{esc(E["nombre"])}</span><span>Productor · NIT {esc(E.get("nit", ""))}</span><span>Firma y fecha</span></div></div>')


def armar_documento(base, titulo, paginas, plantilla="cotizacion.html"):
    """Llena una plantilla. guion.html y storyboard.html traen {{ESTILO_BASE}}: la hoja de estilos de cotizacion.html (la única
    fuente del estilo de los tres documentos) y solo suman lo suyo."""
    base_css = open(os.path.join(base, "plantillas", "cotizacion.html"), encoding="utf-8").read()
    plantilla = open(os.path.join(base, "plantillas", plantilla), encoding="utf-8").read()
    if "{{ESTILO_BASE}}" in plantilla:
        plantilla = plantilla.replace("{{ESTILO_BASE}}", base_css.split("<style>", 1)[1].split("</style>", 1)[0])
    doc = (plantilla.replace("{{TITULO}}", esc(titulo)).replace("{{RAIZ_CSS}}", css_raiz()).replace("{{PAGINAS}}", paginas))
    if re.search(r"#[0-9A-Fa-f]{3,8}\b", re.sub(r":root \{[^}]*\}", "", doc).split("<body", 1)[0].split("<style>", 1)[-1]):
        raise SystemExit("ERROR: hay un color hex fuera de :root en la plantilla (regla 4: colores solo por variables)")
    return doc


def exportar_pdf(html_ruta, pdf, png, callado=False):
    """render_informe.js --check (P1–P5); devuelve True si pasa. `callado`: un intento que se va a repetir no imprime sus fallas."""
    for x in os.listdir(png) if os.path.isdir(png) else []:   # las páginas de la versión anterior no se mezclan con estas
        if re.fullmatch(r"pagina_\d+\.png", x):
            os.remove(os.path.join(png, x))
    r = subprocess.run(["node", os.path.join(RAIZ, "scripts", "render_informe.js"), html_ruta, "--pdf", pdf, "--png", png, "--check"],
                       cwd=RAIZ, capture_output=True, text=True)
    if callado and r.returncode != 0:
        return False
    sys.stdout.write(r.stdout)
    sys.stderr.write(r.stderr)
    if r.returncode != 0:
        print("FALLO: el PDF no pasó render_informe.js --check (P1–P5)", file=sys.stderr)
    return r.returncode == 0


def cmd_general(a, base):
    T = cargar_tarifas(base)
    E, borrador = emisor(base)
    if borrador:
        print("AVISO: falta videos-comprados/emisor.json: la propuesta de servicios sale como BORRADOR")
    fecha = hoy(a.fecha).isoformat()
    doc = armar_documento(base, f"Propuesta de servicios · videos 3D · {E['nombre']}", paginas_general(T, E, fecha, borrador))
    salida = os.path.join(base, "propuesta-de-servicios")
    os.makedirs(salida, exist_ok=True)
    html_ruta = os.path.join(salida, "propuesta-de-servicios.html")
    with open(html_ruta, "w", encoding="utf-8") as fh:
        fh.write(doc)
    if a.sin_pdf:
        print(f"OK -> {os.path.relpath(html_ruta, RAIZ)} (sin PDF)")
        return 0
    if os.path.isdir(os.path.join(salida, "png")):
        shutil.rmtree(os.path.join(salida, "png"))
    return 0 if exportar_pdf(html_ruta, os.path.join(salida, "propuesta-de-servicios.pdf"), os.path.join(salida, "png")) else 1


def parse_extras(lista):
    out = []
    for x in lista or []:
        x0, _, de = x.partition("@")
        ident, _, n = x0.partition(":")
        try:
            cant, nv = int(n) if n else 1, int(de) if de else None
        except ValueError:
            raise SystemExit(f"ERROR: --extra {x}: va como ID[:cantidad][@video]")
        if cant < 1:
            raise SystemExit(f"ERROR: --extra {x}: cantidad ≥ 1")
        out.append((ident, cant, nv))
    return out


def cmd_cotizar(a, base):
    T = cargar_tarifas(base)
    carpeta, P = abrir(base, a.proyecto)
    if P["fase"] not in ("descubrimiento", "propuesta"):
        raise SystemExit(f"ERROR: el proyecto ya está en «{P['fase']}»: la cotización quedó aceptada")
    extras = parse_extras(a.extra)
    try:
        D = precio_proyecto(T, P["videos"], extras, a.urgente, a.descuento or 0)
    except ValueError as e:
        raise SystemExit(f"ERROR: {e}")
    f = hoy(a.fecha)
    previa = P.get("cotizacion") or {}
    numero = previa.get("numero") or siguiente_numero(base, f.year, os.path.basename(carpeta))
    version = (previa.get("version") or 0) + 1
    if version > 1:
        rondas = P["fases"]["propuesta"]["rondas"] + 1
        P["fases"]["propuesta"]["rondas"] = rondas
        if rondas > fase_def(T, "propuesta")["rondas"]:
            print(f"AVISO: es el ajuste {rondas} a la cotización (incluido: {fase_def(T, 'propuesta')['rondas']})")
    C = {"numero": numero, "version": version, "fecha": f.isoformat(),
         "valida_hasta": (f + dt.timedelta(days=T["validez_dias"])).isoformat(),
         "extras": [list(e) for e in extras], "urgente": bool(a.urgente), "descuento": a.descuento or 0, "desglose": D}
    E, borrador = emisor(base)
    if borrador:
        print("AVISO: falta videos-comprados/emisor.json (copia emisor.ejemplo.json y llénalo): la cotización sale como BORRADOR")
    doc = armar_documento(base, f"Cotización {numero} · {E['nombre']}", paginas_html(T, P, C, E, borrador))
    dprop = os.path.join(carpeta, CARPETAS["propuesta"])
    os.makedirs(dprop, exist_ok=True)
    html_ruta = os.path.join(dprop, f"cotizacion-con-empresa-v{version}.html")
    with open(html_ruta, "w", encoding="utf-8") as fh:
        fh.write(doc)
    C["html"] = os.path.relpath(html_ruta, RAIZ)
    if not a.sin_pdf:
        pdf = os.path.join(dprop, f"cotizacion-con-empresa-v{version}.pdf")
        png = os.path.join(dprop, "png", f"v{version}")
        if not exportar_pdf(html_ruta, pdf, png):
            return 1
        C["pdf"] = os.path.relpath(pdf, RAIZ)
        C["png"] = os.path.relpath(png, RAIZ)
    P["cotizacion"] = C
    if P["fase"] == "descubrimiento":
        P["fases"]["descubrimiento"]["aprobada"] = f.isoformat()
        P["fase"] = "propuesta"
        P["fases"]["propuesta"]["inicio"] = f.isoformat()
    anotar(P, f.isoformat(), f"cotizacion v{version}", f"{numero} · subtotal {q(D['subtotal'])}")
    guardar(carpeta, P)
    print(f"OK {numero} v{version} · subtotal {q(D['subtotal'])} + {round(T['impuesto']['tasa'] * 100)} % {q(D['impuesto'])} = {q(D['total'])}")
    print("   pagos: " + " · ".join((f"video {p['video']} " if p["video"] and len(P["videos"]) > 1 else "") + f"{p['porcentaje']} % {q(p['monto'])}" for p in D["pagos"]))
    return 0


# ---------------------------------------------------------------- avanzar
ANTES_DE_APROBAR = {"guion": "guion", "storyboard": "storyboard", "video": "revision"}   # fase → el envío que se aprueba


def envios(V, fid):
    """Lo que ya se le mandó al cliente en esa fase: [{v, fecha, archivos, huella}] (lo anota scripts/encargo.py)."""
    return (V.get("envios") or {}).get(ANTES_DE_APROBAR.get(fid, fid)) or []


def anotar_envio(P, V, clase, fecha, archivos, huella=None):
    """Anota una versión enviada al cliente. `clase`: guion | storyboard | revision | final. → el número de versión."""
    fase = {"revision": "video", "final": "entrega"}.get(clase, clase)
    sim = bool(P.get("ensayo"))   # en un ensayo el envío es simulado: sirve para ensayar una ronda y la versión que marca lo que cambió
    if sim and clase == "final":
        no_en_ensayo(P, "una entrega final")
    if P.get("pausa"):
        raise Negado("el proyecto está en pausa: usa --reanudar")
    if V["fase"] != fase and not (clase == "final" and V["fase"] == "garantia"):   # en la garantía se repone un final corregido
        raise Negado(f"video {V['n']}: está en «{V['fase']}», no en «{fase}»")
    if clase == "final" and not V["pagos"].get("final"):
        raise Negado(f"video {V['n']}: no hay final sin el último pago anotado (--pago final)")
    E = V["envios"].setdefault(clase, [])
    E.append({"v": len(E) + 1, "fecha": fecha, "archivos": archivos, "huella": huella, **({"ensayo": True} if sim else {})})
    anotar(P, fecha, f"video {V['n']}: {clase} v{len(E)}" + (" (envío simulado: nada salió de aquí)" if sim else ""))
    return len(E)


def empezar(T, P, V, fecha):
    V["fase"] = "guion"
    V["fases"]["guion"]["inicio"] = fecha


def siguiente_pendiente(P):
    return next((v for v in P["videos"] if v["fase"] == "pendiente"), None)


def avanzar(T, P, accion, fecha, nota=None, valor=None, extra_cobrada=False, video=None):
    """Aplica un paso sobre P (en memoria). Levanta Negado si no se permite. En «produccion» el paso es de UN video."""
    if accion in ("aprobar", "pago", "volver"):
        no_en_ensayo(P, {"aprobar": "una aprobación", "pago": "un pago", "volver": "reabrir una fase"}[accion])
    if P.get("pausa") and accion not in ("reanudar", "pago"):
        raise Negado(f"el proyecto está en pausa desde {P['pausa']}: usa --reanudar")
    if accion == "pausa":
        if P.get("pausa"):
            raise Negado("ya está en pausa")
        P["pausa"] = fecha
        anotar(P, fecha, "pausa", nota)
        return "proyecto en pausa"
    if accion == "reanudar":
        if not P.get("pausa"):
            raise Negado("el proyecto no está en pausa")
        anotar(P, fecha, "reanudar", f"pausa desde {P['pausa']}")
        P["pausa"] = None
        return "proyecto reanudado"
    if accion == "pago":
        validos = [p["id"] for p in T["pagos"]]
        if valor not in validos:
            raise Negado(f"pago desconocido: {valor} (válidos: {', '.join(validos)})")
        V = None if valor == "anticipo" else elegir_video(P, video)
        d, de = (P["pagos"], "") if V is None else (V["pagos"], f" del video {V['n']}")
        if not P.get("cotizacion"):
            raise Negado("no hay cotización: corre `cotizar` primero")
        if d.get(valor):
            raise Negado(f"el pago «{valor}»{de} ya está anotado ({d[valor]})")
        d[valor] = fecha
        anotar(P, fecha, f"pago {valor}{de}", nota)
        return f"pago «{valor}»{de} anotado"
    if P["fase"] == "cerrado":
        raise Negado("el proyecto ya está cerrado")
    if P["fase"] == "produccion":
        return avanzar_video(T, P, elegir_video(P, video), accion, fecha, nota, valor, extra_cobrada)
    if accion in ("empezar", "volver"):
        raise Negado(f"el proyecto está en «{P['fase']}»: --{accion} es de un video en producción")
    fase, F = P["fase"], P["fases"][P["fase"]]
    if accion == "ronda":
        incl = fase_def(T, fase)["rondas"]
        if fase != "propuesta":
            raise Negado(f"la fase «{fase}» no lleva rondas de cambios")
        if F["rondas"] + 1 > incl and not extra_cobrada:
            raise Negado(f"«{fase}» ya usó sus {incl} ajuste(s); repite con --extra-cobrada si lo aceptas")
        F["rondas"] += 1
        F["ultima_ronda"] = fecha
        anotar(P, fecha, f"ronda {fase} {F['rondas']}", nota)
        return f"ronda {F['rondas']} de «{fase}» (incluidas: {incl})"
    if accion == "aprobar":
        if fase == "descubrimiento":
            raise Negado("el descubrimiento se cierra con `cotizar`")
        if fase == "propuesta":
            if not P.get("cotizacion"):
                raise Negado("no hay cotización: corre `cotizar` primero")
            if P["cotizacion"]["desglose"] != precio_actual(T, P):
                raise Negado("los videos cambiaron después de la última cotización: corre `cotizar` otra vez")
            if not P["pagos"].get("anticipo"):
                raise Negado("la propuesta se acepta con el anticipo: anota --pago anticipo")
        orden = orden_fases(T)
        F["aprobada"] = fecha
        P["fase"] = siguiente = orden[orden.index(fase) + 1]
        if fase == "insumos":
            P["insumos_completos"] = fecha
            empezar(T, P, P["videos"][0], fecha)
        else:
            P["fases"][siguiente]["inicio"] = fecha
        anotar(P, fecha, f"aprobada {fase} → {siguiente}", nota)
        return f"«{fase}» aprobada → «{siguiente}»" + (f" · empieza el guion del video 1 ({P['videos'][0]['slug']})" if fase == "insumos" else "")
    raise Negado(f"acción desconocida: {accion}")


def precio_actual(T, P):
    C = P["cotizacion"]
    return precio_proyecto(T, P["videos"], [tuple(e) for e in C["extras"]], C["urgente"], C["descuento"])


def avanzar_video(T, P, V, accion, fecha, nota, valor, extra_cobrada):
    orden, fase, de = orden_video(T), V["fase"], f"video {V['n']}: "
    if accion == "empezar":
        if fase != "pendiente":
            raise Negado(f"{de}ya empezó (fase «{fase}»)")
        empezar(T, P, V, fecha)
        anotar(P, fecha, f"{de}empieza el guion", nota)
        return f"{de}empieza el guion"
    if accion == "volver":
        if valor not in ANTES_DE_APROBAR or orden.index(valor) >= orden.index(fase):
            raise Negado(f"{de}--volver va a una fase ya aprobada ({', '.join(f for f in ANTES_DE_APROBAR if orden.index(f) < orden.index(fase)) or 'ninguna todavía'})")
        if not extra_cobrada:
            raise Negado(f"{de}volver a «{valor}» es una ronda adicional (ronda_{valor}, {q(T['extras']['ronda_' + valor]['precio'])}); repite con --extra-cobrada "
                         "cuando el cliente la acepte")
        for f in orden[orden.index(valor):-1]:
            V["fases"][f]["aprobada"] = None
            if f != valor:
                V["fases"][f]["inicio"] = None
            if f in V["aprobado"]:
                V.setdefault("aprobado_antes", []).append(dict(V["aprobado"].pop(f), fase=f, reabierta=fecha))
        F = V["fases"][valor]
        F["rondas"] += 1
        F["rondas_extra"] += 1
        F["ultima_ronda"] = fecha
        V["fase"] = valor
        anotar(P, fecha, f"{de}vuelve a {valor} (ronda extra cobrada)", nota)
        return f"{de}de «{fase}» vuelve a «{valor}»: lo que se apruebe otra vez reemplaza a lo anterior"
    if fase == "pendiente":
        raise Negado(f"{de}todavía no empieza: usa --empezar (o aprueba el guion del video anterior)")
    if fase == "cerrado":
        raise Negado(f"{de}ya está cerrado (un cambio ahora: --volver video --extra-cobrada, o una cotización nueva)")
    F = V["fases"][fase]
    if accion == "ronda":
        incl = fase_def(T, fase)["rondas"]
        if not incl:
            raise Negado(f"{de}la fase «{fase}» no lleva rondas de cambios (un cambio tras la entrega: --volver video --extra-cobrada)")
        if not envios(V, fase):
            raise Negado(f"{de}no se ha enviado nada en «{fase}»: no hay sobre qué pedir cambios")
        if F["rondas"] + 1 > incl + F["rondas_extra"] and not extra_cobrada:
            raise Negado(f"{de}«{fase}» ya usó sus {incl} ronda(s) incluidas: una más se cobra (ronda_{fase} en tarifas.json); "
                         "repite con --extra-cobrada cuando el cliente la acepte")
        if F["rondas"] + 1 > incl + F["rondas_extra"]:
            F["rondas_extra"] += 1
        F["rondas"] += 1
        F["ultima_ronda"] = fecha   # el plazo vuelve a correr desde cada lista de cambios consolidada
        anotar(P, fecha, f"{de}ronda {fase} {F['rondas']}" + (" (extra cobrada)" if F["rondas"] > incl else ""), nota)
        return f"{de}ronda {F['rondas']} de «{fase}» (incluidas: {incl})"
    if accion != "aprobar":
        raise Negado(f"acción desconocida: {accion}")
    if fase in ANTES_DE_APROBAR:
        E = envios(V, fase)
        if not E:
            raise Negado(f"{de}no se le ha enviado al cliente nada de «{fase}»: no hay qué aprobar")
        if F.get("ultima_ronda") and F["ultima_ronda"] > E[-1]["fecha"]:
            raise Negado(f"{de}hay una lista de cambios del {F['ultima_ronda']} y lo último enviado es la v{E[-1]['v']} del {E[-1]['fecha']}: envía la versión corregida primero")
    if fase == "storyboard" and not V["pagos"].get("storyboard"):
        raise Negado(f"{de}el storyboard aprobado lleva el segundo pago: anota --pago storyboard")
    if fase == "video" and not V["pagos"].get("final"):
        raise Negado(f"{de}la entrega final va contra el último pago: anota --pago final")
    if fase == "entrega" and not (V.get("envios") or {}).get("final"):
        raise Negado(f"{de}todavía no hay archivos finales: corre `final` primero")
    if fase in ANTES_DE_APROBAR:
        V["aprobado"][fase] = {"v": E[-1]["v"], "fecha": fecha, "huella": E[-1].get("huella")}   # lo aprobado queda congelado
    F["aprobada"] = fecha
    V["fase"] = siguiente = orden[orden.index(fase) + 1]
    if siguiente in V["fases"]:
        V["fases"][siguiente]["inicio"] = fecha
    anotar(P, fecha, f"{de}aprobada {fase} → {siguiente}", nota)
    msg = f"{de}«{fase}» aprobada → «{siguiente}»"
    otro = siguiente_pendiente(P)
    if fase == "guion" and otro and not any(v["fase"] == "guion" for v in P["videos"]):   # escalonados: un video por fase a la vez
        empezar(T, P, otro, fecha)
        anotar(P, fecha, f"video {otro['n']}: empieza el guion")
        msg += f" · empieza el guion del video {otro['n']} ({otro['slug']})"
    if all(v["fase"] == "cerrado" for v in P["videos"]):
        P["fase"] = "cerrado"
        anotar(P, fecha, "proyecto cerrado")
        msg += " · proyecto cerrado"
    return msg


def cmd_avanzar(a, base):
    T = cargar_tarifas(base)
    carpeta, P = abrir(base, a.proyecto)
    acciones = [x for x in ("aprobar", "ronda", "pausa", "reanudar", "empezar") if getattr(a, x)] + [x for x in ("pago", "volver") if getattr(a, x)]
    if len(acciones) != 1:
        print("ERROR: una sola acción: --aprobar | --ronda | --pago X | --empezar | --volver FASE | --pausa | --reanudar", file=sys.stderr)
        return 2
    try:
        if acciones[0] == "aprobar" and P["fase"] == "insumos":
            import encargo_docs as ED
            faltan = ED.faltan_insumos(carpeta, P)
            if faltan:
                raise Negado("la documentación no está completa:\n  - " + "\n  - ".join(faltan))
        if acciones[0] == "aprobar" and P["fase"] == "produccion" and elegir_video(P, a.video)["fase"] == "guion":
            faltan = sin_respuesta_del_guion(carpeta, P, elegir_video(P, a.video))
            if faltan:
                raise Negado("el guion se aprueba con sus preguntas contestadas:\n  - " + "\n  - ".join(faltan))
        msg = avanzar(T, P, acciones[0], hoy(a.fecha).isoformat(), a.nota, a.pago or a.volver, a.extra_cobrada, a.video)
    except Negado as e:
        print(f"NEGADO: {e}", file=sys.stderr)
        return 1
    guardar(carpeta, P)
    print(f"OK {P['id']}: {msg}")
    return 0


def sin_respuesta_del_guion(carpeta, P, V):
    """Lo que se le preguntó al cliente dentro del guion y sigue sin anotarse: no se aprueba un texto con una duda abierta."""
    import encargo as EN
    import encargo_docs as ED
    f = [f"solicitud.md: «{x['que']}» sigue en [~]: márcalo [x] cuando el cliente conteste" for x in ED.pendientes_con_guion(carpeta, P, obligatorios=True)]
    if V["formatos"] == [FORMATO_PENDIENTE]:
        f.append(f"el formato del video {V['n']} sigue por definir: `comprados.py video {P['id']} {V['slug']} --formato F`")
    fj, gj = (os.path.join(carpeta, carpeta_video(P, V), x) for x in ("ficha.json", "guion.json"))
    if os.path.isfile(fj) and os.path.isfile(gj):
        f += EN.provisionales_abiertas(leer_json(gj), leer_json(fj))
    return f


# ---------------------------------------------------------------- estado
def linea_plazo(T, fid, F, duracion_s, urgente, fecha, sangria="  "):
    plazo = plazo_fase(T, fid, duracion_s, urgente)
    if not F.get("inicio") or not plazo:
        return None
    desde = max(x for x in (F.get("inicio"), F.get("ultima_ronda")) if x)
    corridos = dias_habiles(desde, fecha)
    return f"{sangria}plazo: {corridos} de {plazo} días hábiles desde {desde} (vence {sumar_habiles(desde, plazo)})" + ("  ← VENCIDO" if corridos > plazo else "")


def resumen_video(T, P, V, fecha):
    C, fase = P.get("cotizacion") or {}, V["fase"]
    out = [f"  video {texto_video(V)}", f"    fase: {fase}"]
    if fase in V["fases"]:
        F, incl = V["fases"][fase], fase_def(T, fase)["rondas"]
        if incl:
            out[-1] += f" · rondas: {F['rondas']} de {incl} incluidas" + (f" ({F['rondas_extra']} extra cobradas)" if F["rondas_extra"] else "")
        E = envios(V, fase)
        # el plazo es del productor: corre hasta que envía; después el que tiene la pelota es el cliente
        if E and E[-1]["fecha"] >= max(F.get("inicio") or "", F.get("ultima_ronda") or ""):
            out.append(f"    enviado: v{E[-1]['v']} el {E[-1]['fecha']}; espera al cliente hace {dias_habiles(E[-1]['fecha'], fecha)} días hábiles")
        else:
            l = linea_plazo(T, fase, F, V["duracion_s"], C.get("urgente"), fecha, "    ")
            if l:
                out.append(l)
    if V["aprobado"]:
        out.append("    aprobado: " + " · ".join(f"{f} v{x['v']} ({x['fecha']})" for f, x in V["aprobado"].items()))
    out.append("    pagos: " + " · ".join(f"{p['id']} {p['porcentaje']} %: {'✓ ' + V['pagos'][p['id']] if V['pagos'].get(p['id']) else 'pendiente'}" for p in T["pagos"] if p["id"] in V["pagos"]))
    s = siguiente_video(P, V)
    if s and P.get("ensayo"):
        s = s.split(" → mandarlo")[0] + " (ensayo: no se manda; `enviado` solo lo simula, para ensayar una ronda)"
    if s:
        out.append("    siguiente: " + s)
    return out


def resumen(T, P, fecha):
    fase = P["fase"]
    lineas = [f"{P['id']} · {P['cliente']['nombre']} · {P['nombre']} · {len(P['videos'])} video(s)"]
    if P.get("ensayo"):
        lineas.append(f"  {SELLO_ENSAYO}: copia de {P['ensayo']['de']} del {P['ensayo']['fecha']}; aquí los envíos son simulados (para ensayar una ronda) y no se anotan pagos ni aprobaciones")
    lineas.append(f"  fase: {fase}" + (f" (EN PAUSA desde {P['pausa']})" if P.get("pausa") else ""))
    C = P.get("cotizacion")
    if C:
        lineas.append(f"  cotización: {C['numero']} v{C['version']} · subtotal {q(C['desglose']['subtotal'])} · total {q(C['desglose']['total'])}")
    if fase == "propuesta":
        l = linea_plazo(T, fase, P["fases"][fase], 60, (C or {}).get("urgente"), fecha)
        if l and not C:
            lineas.append(l)
    if fase == "insumos" and P["fases"]["insumos"].get("inicio"):
        espera = dias_habiles(P["fases"]["insumos"]["inicio"], fecha)
        lineas.append(f"  esperando la documentación hace {espera} días hábiles (el reloj de producción no corre)")
        if espera >= T["plazos"]["pausa_dias"]:
            lineas.append("  ← pasa el umbral de pausa: considera --pausa")
    lineas.append(f"  anticipo: {'✓ ' + P['pagos']['anticipo'] if P['pagos'].get('anticipo') else 'pendiente'}")
    if fase in ("produccion", "cerrado"):
        for V in P["videos"]:
            lineas += resumen_video(T, P, V, fecha)
    else:
        lineas += [f"  video {texto_video(V)}" for V in P["videos"]]
    falta = siguiente_paso(P)
    if falta:
        lineas.append(f"  siguiente: {falta}")
    return "\n".join(lineas)


def siguiente_paso(P):
    """Lo que toca en el proyecto (en producción, cada video dice lo suyo)."""
    if P.get("pausa"):
        return "--reanudar cuando el cliente responda"
    if P["fase"] == "descubrimiento":
        return "llenar brief.md con la llamada" + ("" if P["videos"] else ", agregar los videos con `video`") + " y `cotizar`"
    return {"propuesta": "que el cliente acepte: --pago anticipo y --aprobar",
            "insumos": "poner lo del cliente en documentacion/, correr `documentar`, completar solicitud.md y --aprobar (arranca el reloj)"}.get(P["fase"], "")


def siguiente_video(P, V):
    f = V["fase"]
    if P.get("pausa"):
        return ""
    if f in ANTES_DE_APROBAR:
        F, E = V["fases"][f], envios(V, f)
        if E and E[-1]["fecha"] >= (F.get("ultima_ronda") or ""):
            return "--ronda por cada lista de cambios; al aprobarlo, " + {"guion": "--aprobar (el texto queda congelado)", "storyboard": "--pago storyboard y --aprobar",
                                                                       "video": "--pago final y --aprobar"}[f]
        return {"guion": "ficha → guion.json → revisor → `encargo.py guion` (el PDF) → mandarlo y `encargo.py enviado --que guion`",
                "storyboard": "`encargo.py maqueta`, el Workflow encargo3d, `cuadros` → revisor → `storyboard` (el PDF) → mandarlo y `encargo.py enviado --que storyboard`",
                "video": "la voz, `producir`, `encargo.py revision` (con marca de agua) → revisor → mandarlo y `encargo.py enviado --que revision`"}[f]
    return {"pendiente": "espera el guion del video anterior (o --empezar)",
            "entrega": "--aprobar cuando confirme que los recibió (abre la garantía)" if (V.get("envios") or {}).get("final") else "`encargo.py final` (sin marca de agua), mandar el enlace y `encargo.py enviado --que final`",
            "garantia": "--aprobar al vencer la garantía para cerrar"}.get(f, "")


def cmd_estado(a, base):
    T = cargar_tarifas(base)
    fecha = hoy(a.fecha).isoformat()
    carpetas = [resolver_proyecto(base, a.proyecto)] if a.proyecto else todos(base)
    if not carpetas:
        print("Sin proyectos en videos-comprados/proyectos/ (empieza con `comprados.py nuevo`).")
        return 0
    for d in carpetas:
        carpeta, P = abrir(base, d)
        print(resumen(T, P, fecha))
        for l in lineas_abiertas(carpeta, P):
            print(l)
    return 0


def lineas_abiertas(carpeta, P):
    """Lo que el cliente todavía no contesta (preguntas de cada ficha y lo que la solicitud dejó en [~]) y lo que ha costado producir."""
    import encargo_docs as ED
    out, partes = [], []
    for V in P["videos"]:
        fj = os.path.join(carpeta, carpeta_video(P, V), "ficha.json")
        if os.path.isfile(fj):
            n = sum(1 for x in leer_json(fj).get("preguntas") or [] if not x.get("respuesta"))
            partes += [f"video {V['n']}: {n} pregunta(s)"] * bool(n)
    n = len(ED.pendientes_con_guion(carpeta, P))
    partes += [f"proyecto: {n} en [~]"] * bool(n)
    if partes:
        out.append("  por contestar el cliente: " + " · ".join(partes))
    C = P.get("costos") or []
    if C:
        out.append(f"  producción hasta hoy: {sum(c.get('tokens') or 0 for c in C):,} tokens · {sum(c.get('minutos') or 0 for c in C):g} min de agentes ({len(C)} apunte(s))")
        por = {}
        for c in C:
            por.setdefault(c.get("fase") or "—", []).append(c)

        def fase_txt(f, cs):   # con capítulos apuntados, lo que cuesta cada uno: de ahí sale cuánto falta
            caps = [c for c in cs if c.get("capitulo")]
            cada = f"; {len(caps)} capítulo(s), ≈ {sum(c['tokens'] for c in caps) / len(caps):,.0f} tokens y {sum(c['minutos'] for c in caps) / len(caps):.0f} min cada uno" if caps else ""
            return f"{f} {sum(c.get('tokens') or 0 for c in cs):,} tokens y {sum(c.get('minutos') or 0 for c in cs):g} min{cada}"
        if len(por) > 1 or any(c.get("capitulo") for c in C):
            out.append("    por fase: " + " · ".join(fase_txt(f, cs) for f, cs in por.items()))
    return out


def cmd_costo(a, base):
    """Apunta lo que costó un paso (tokens y minutos de agentes). Vive en proyecto.json, fuera de git: no va a memoria/."""
    carpeta, P = abrir(base, a.proyecto)
    if a.tokens < 0 or a.minutos < 0:
        print("ERROR: --tokens y --minutos no son negativos", file=sys.stderr)
        return 2
    P.setdefault("costos", []).append({"fecha": hoy(a.fecha).isoformat(), "video": a.video, "fase": a.fase, "tokens": a.tokens, "minutos": a.minutos,
                                       **({"capitulo": a.capitulo} if a.capitulo else {}), **({"nota": a.nota} if a.nota else {})})
    guardar(carpeta, P)
    print(f"OK {P['id']}: {a.fase}" + (f" del video {a.video}" if a.video else "") + (f", capítulo {a.capitulo}" if a.capitulo else "") + f" · {a.tokens:,} tokens · {a.minutos:g} min")
    return 0


# ---------------------------------------------------------------- check
def revisar_tarifas(T):
    f = []
    if sum(p["porcentaje"] for p in T["pagos"]) != 100:
        f.append("los pagos no suman 100 %")
    hs = [t["hasta_s"] for t in T["tramos"]]
    ps = [t["precio"] for t in T["tramos"]]
    if hs != sorted(hs) or len(set(hs)) != len(hs):
        f.append("los tramos no van en orden de duración")
    if ps != sorted(ps):
        f.append("un tramo más largo cuesta menos que uno más corto")
    ids = [x["id"] for x in T["fases"]]
    for need in ("propuesta", "insumos", "guion", "storyboard", "video", "entrega"):
        if need not in ids:
            f.append(f"falta la fase {need}")
    pagos_ids = {p["id"] for p in T["pagos"]}
    for x in T["fases"]:
        if x.get("pago") and x["pago"] not in pagos_ids:
            f.append(f"la fase {x['id']} cobra un pago que no existe ({x['pago']})")
    for need in ("ronda_guion", "ronda_storyboard", "ronda_video", "formato_extra"):
        if need not in T["extras"]:
            f.append(f"falta el extra {need}")
    if not 0 < T["impuesto"]["tasa"] < 1:
        f.append("tasa de impuesto inválida")
    for t in T["terminos"]:
        try:
            texto_termino(T, t["texto"])
        except KeyError as e:
            f.append(f"el término «{t['titulo']}» usa una variable que no existe: {e}")
    for x in T.get("a_favor", []):
        try:
            (x["titulo"] + x["texto"]).format(**variables(T))
        except KeyError as e:
            f.append(f"«{x['titulo']}» (a_favor) usa una variable que no existe: {e}")
    for x in T.get("preguntas", []):
        try:
            x["r"].format(**variables(T))
        except (KeyError, IndexError) as e:
            f.append(f"la pregunta «{x['p']}» usa una variable que no existe: {e}")
    if {x["id"] for x in T.get("formatos", [])} != set(T.get("formatos_validos", [])):
        f.append("formatos (la sección del documento) no coincide con formatos_validos")
    if not T.get("a_favor"):
        f.append("falta la lista a_favor (con qué cuenta el cliente)")
    return f


def revisar_proyecto(T, P):
    f = []
    if P.get("version") != 2:
        return ["es de la versión de un solo video"]
    orden, ov = orden_fases(T), orden_video(T)
    if P.get("fase") not in orden:
        return [f"fase desconocida: {P.get('fase')}"]
    k = orden.index(P["fase"])
    if k > orden.index("propuesta") and not P["pagos"].get("anticipo"):
        f.append("pasó la propuesta sin anticipo")
    if k > orden.index("propuesta") and not P["videos"]:
        f.append("pasó la propuesta sin videos")
    if [v.get("n") for v in P["videos"]] != list(range(1, len(P["videos"]) + 1)):
        f.append("los videos no van numerados 1…N")
    if len({v["slug"] for v in P["videos"]}) != len(P["videos"]):
        f.append("dos videos con el mismo slug")
    for V in P["videos"]:
        de = f"video {V['n']}: "
        f += [f"{de}formato inválido: {x}" for x in V["formatos"] if x not in T["formatos_validos"] and V["formatos"] != [FORMATO_PENDIENTE]]
        if V["fase"] not in ov:
            f.append(f"{de}fase desconocida: {V['fase']}")
            continue
        i = ov.index(V["fase"])
        if i and k < orden.index("produccion"):
            f.append(f"{de}en «{V['fase']}» y el proyecto todavía está en «{P['fase']}»")
        for fid, pago, msg in (("storyboard", "storyboard", "pasó el storyboard sin su segundo pago"), ("video", "final", "llegó a la entrega final sin su último pago")):
            if i > ov.index(fid) and not V["pagos"].get(pago):
                f.append(de + msg)
        for fid in ANTES_DE_APROBAR:
            if i > ov.index(fid) and fid not in V["aprobado"]:
                f.append(f"{de}pasó «{fid}» sin una versión aprobada")
        for fid, F in V["fases"].items():
            incl = fase_def(T, fid)["rondas"]
            if F["rondas"] - F["rondas_extra"] > incl:
                f.append(f"{de}«{fid}» tiene más rondas sin cobrar ({F['rondas'] - F['rondas_extra']}) que las incluidas ({incl})")
    return f


def revisar_privacidad(P):
    """Nada de un cliente en archivos que git publicaría (el repo es público): su nombre, su empresa o el id del proyecto.
    Por palabra completa: el nombre de un cliente puede ser parte de una palabra de una pieza ya publicada."""
    nombres = {x.strip() for x in (P["cliente"].get("nombre"), P["cliente"].get("empresa"), P["id"], P["id"][11:]) if x and len(x.strip()) >= 5}
    f = []
    for x in sorted(nombres):
        r = subprocess.run(["git", "grep", "-l", "-i", "-w", "-F", "--untracked", "-e", x], cwd=RAIZ, capture_output=True, text=True)
        for a_ in r.stdout.split("\n")[:5]:
            if a_:
                f.append(f"privacidad: «{x}» aparece en {a_}, que git publica (el repo es público)")
    return f


def cmd_check(a, base):
    T = cargar_tarifas(base)
    fallas = ["tarifas.json: " + x for x in revisar_tarifas(T)]
    carpetas = [resolver_proyecto(base, a.proyecto)] if a.proyecto else todos(base)
    fx = os.path.join(base, "_fixture", "proyecto.json")
    rutas = [os.path.join(d, "proyecto.json") for d in carpetas] + ([fx] if not a.proyecto and os.path.isfile(fx) else [])
    for r in rutas:
        P = leer_json(r)
        fallas += [f"{os.path.relpath(r, RAIZ)}: {x}" for x in revisar_proyecto(T, P)]
        if r != fx and P.get("version") == 2 and os.path.abspath(base) == DIR_DEF:
            fallas += [f"{P['id']}: {x}" for x in revisar_privacidad(P)]
    if os.path.abspath(base) == DIR_DEF:
        r = subprocess.run(["git", "ls-files", "videos-comprados/proyectos"], cwd=RAIZ, capture_output=True, text=True)
        fallas += [f"privacidad: git sigue {x}" for x in r.stdout.split() if not x.endswith("/.gitkeep")]
    for x in fallas:
        print("FALLA  " + x, file=sys.stderr)
    if fallas:
        return 1
    print(f"OK tarifas.json + {len(rutas)} proyecto(s)")
    return 0


# ---------------------------------------------------------------- ensayo
def cmd_ensayo(a, base):
    """Copia el proyecto a <id>-ensayo para ensayar el storyboard antes de que el cliente apruebe el guion: en la copia, el guion que
    ya pasó al revisor cuenta como aprobado. Repetirlo trae los guiones y las fichas de hoy sin tocar lo ya ensayado."""
    import encargo as EN
    T = cargar_tarifas(base)
    carpeta, P = abrir(base, a.proyecto)
    try:
        no_en_ensayo(P, "un ensayo nuevo")
        if P["fase"] != "produccion":
            raise Negado(f"{P['id']} está en «{P['fase']}»: se ensaya un proyecto en producción, con al menos un guion revisado")
        if a.formato and a.formato not in T["formatos_validos"]:
            raise Negado(f"formato inválido: {a.formato} ({', '.join(T['formatos_validos'])})")
    except Negado as e:
        print(f"NEGADO: {e}", file=sys.stderr)
        return 1
    fecha, dest = hoy(a.fecha).isoformat(), carpeta + "-ensayo"
    ya = os.path.isfile(os.path.join(dest, "proyecto.json"))

    def fuera(d, nombres):   # lo ensayado (storyboard, video) es de la copia; su proyecto.json, también
        en_video = os.path.basename(os.path.dirname(d)) == "videos"
        return [n for n in nombres if (en_video and n in ("storyboard", "revision", "final")) or (ya and d == carpeta and n == "proyecto.json")]
    shutil.copytree(carpeta, dest, dirs_exist_ok=True, ignore=fuera)
    Q = leer_json(os.path.join(dest, "proyecto.json"))
    Q.update(id=os.path.basename(dest), ensayo={"de": P["id"], "fecha": fecha})
    entran, fuera_ = [], []
    for V in P["videos"]:
        W = next((w for w in Q["videos"] if w["n"] == V["n"]), None)
        E, de = EN.Encargo(base, P["id"], V["n"]), f"video {V['n']}"
        if W is None or not E.tiene("guion.json"):
            fuera_.append(f"{de}: todavía no tiene guion")
            continue
        crear_carpetas_video(dest, Q, W)
        falta = EN.falta_revisor(E, "guion")
        if falta:
            fuera_.append(f"{de}: {falta}")
            continue
        if W["formatos"] == [FORMATO_PENDIENTE]:
            if not a.formato:
                fuera_.append(f"{de}: su formato sigue por definir; el ensayo lo fija con --formato F")
                continue
            W["formatos"] = [a.formato]
        huella, previa = EN.huella_guion(E.guion()), (W["aprobado"].get("guion") or {}).get("huella")
        if W["fase"] in ("pendiente", "guion"):
            W["fase"] = "storyboard"
            W["fases"]["guion"]["aprobada"] = W["fases"]["storyboard"]["inicio"] = fecha
        W["aprobado"]["guion"] = {"v": max(1, len(envios(V, "guion"))), "fecha": fecha, "huella": huella, "ensayo": True}
        entran.append(de + (" (el guion cambió desde el ensayo anterior: repite `encargo.py maqueta`)" if previa and previa != huella else ""))
    anotar(Q, fecha, "ensayo" + (" (se actualizó)" if ya else ""), f"copia de {P['id']}: " + (", ".join(entran) or "ningún video"))
    guardar(dest, Q)
    print(f"OK {Q['id']}: {SELLO_ENSAYO.lower()}; con el guion como aprobado: {', '.join(entran) or 'ningún video'}")
    for x in fuera_:
        print("  no entra · " + x)
    print(f"Sigue con `encargo.py maqueta {Q['id']} --video N`; el proyecto del cliente ({P['id']}) no cambió.")
    return 0 if entran else 1


# ---------------------------------------------------------------- documentar
def cmd_documentar(a, base):
    import encargo_docs as ED
    carpeta, P = abrir(base, a.proyecto)
    try:
        marcas = ED.marcar(carpeta, a.titulo or [], a.propio, a.consulta)
    except ValueError as e:
        print(f"ERROR: {e}", file=sys.stderr)
        return 2
    return ED.documentar(carpeta, P, a.bajar_enlaces, marcas)


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0], formatter_class=argparse.RawDescriptionHelpFormatter, epilog=__doc__)
    ap.add_argument("--dir", default=DIR_DEF, help="carpeta videos-comprados (por defecto la del repo)")
    sub = ap.add_subparsers(dest="cmd")

    n = sub.add_parser("nuevo", help="crea un proyecto")
    n.add_argument("cliente")
    n.add_argument("slug")
    for x in ("nombre", "definicion", "objetivo", "publico", "uso", "contacto", "empresa", "aprueba", "fecha"):
        n.add_argument("--" + x)
    n.set_defaults(fn=cmd_nuevo)
    w = sub.add_parser("video", help="agrega, corrige o quita un video del proyecto (antes de aceptar la propuesta)")
    w.add_argument("proyecto")
    w.add_argument("slug")
    w.add_argument("--quitar", action="store_true")
    w.add_argument("--fecha")
    w.set_defaults(fn=cmd_video)
    for x in (n, w):
        x.add_argument("--duracion", type=int, help="segundos")
        x.add_argument("--formato", help="16:9, 9:16, 4:5 o 1:1; varios separados por coma (el primero va incluido)")
        x.add_argument("--titulo")
        x.add_argument("--tema")
        x.add_argument("--voz", help="por defecto, El Faraon 4")
    y = sub.add_parser("definir", help="corrige la definición del proyecto: CLAVE=VALOR …")
    y.add_argument("proyecto")
    y.add_argument("pares", nargs="+", metavar="CLAVE=VALOR")
    y.set_defaults(fn=cmd_definir)
    o = sub.add_parser("documentar", help="lee documentacion/ y arma su índice")
    o.add_argument("proyecto")
    o.add_argument("--bajar-enlaces", dest="bajar_enlaces", action="store_true", help="descarga las páginas de los enlaces.md")
    o.add_argument("--titulo", action="append", metavar="ID=TÍTULO", help="cómo se nombra ese documento ante el cliente (en vez del nombre del archivo)")
    o.add_argument("--propio", metavar="ID,ID", help="documentos que agregamos nosotros (salen como «Fuente pública»)")
    o.add_argument("--consulta", metavar="ID,ID", help="documentos largos que no hay que leer enteros: se consultan cuando un dato los necesita")
    o.set_defaults(fn=cmd_documentar)
    c = sub.add_parser("cotizar", help="cotización en PDF")
    c.add_argument("proyecto")
    c.add_argument("--extra", action="append", help="ID[:N][@VIDEO] de tarifas.json → extras (repetible)")
    c.add_argument("--urgente", action="store_true")
    c.add_argument("--descuento", type=float, default=0)
    c.add_argument("--sin-pdf", action="store_true", help="solo el HTML (pruebas)")
    c.add_argument("--fecha")
    c.set_defaults(fn=cmd_cotizar)

    g = sub.add_parser("general", help="la propuesta de servicios (sin cliente): tarifas, proceso y reglas")
    g.add_argument("--sin-pdf", action="store_true")
    g.add_argument("--fecha")
    g.set_defaults(fn=cmd_general)

    e = sub.add_parser("estado", help="tablero o estado de un proyecto")
    e.add_argument("proyecto", nargs="?")
    e.add_argument("--fecha")
    e.set_defaults(fn=cmd_estado)

    v = sub.add_parser("avanzar", help="anota un paso del proyecto o de un video")
    v.add_argument("proyecto")
    v.add_argument("--video", type=int, help="el número del video (si el proyecto tiene varios)")
    v.add_argument("--empezar", action="store_true", help="arranca el guion de un video pendiente sin esperar al anterior")
    v.add_argument("--volver", choices=["guion", "storyboard", "video"], help="reabre una fase ya aprobada (ronda adicional: pide --extra-cobrada)")
    v.add_argument("--aprobar", action="store_true")
    v.add_argument("--ronda", action="store_true")
    v.add_argument("--extra-cobrada", action="store_true")
    v.add_argument("--pago", choices=["anticipo", "storyboard", "final"])
    v.add_argument("--pausa", action="store_true")
    v.add_argument("--reanudar", action="store_true")
    v.add_argument("--nota")
    v.add_argument("--fecha")
    v.set_defaults(fn=cmd_avanzar)

    co = sub.add_parser("costo", help="apunta los tokens y minutos de agentes de un paso (queda en proyecto.json)")
    co.add_argument("proyecto")
    co.add_argument("--video", type=int)
    co.add_argument("--fase", required=True, help="documentacion, guion, storyboard, video…")
    co.add_argument("--capitulo", type=int, help="el capítulo, si el apunte es de uno solo (el 3D se hace por capítulo)")
    co.add_argument("--tokens", type=int, required=True)
    co.add_argument("--minutos", type=float, required=True)
    co.add_argument("--nota")
    co.add_argument("--fecha")
    co.set_defaults(fn=cmd_costo)

    en = sub.add_parser("ensayo", help="copia el proyecto a <id>-ensayo para ensayar el storyboard con el guion revisado como aprobado (no se manda ni se cobra)")
    en.add_argument("proyecto")
    en.add_argument("--formato", help="el formato del ensayo, si el del video sigue por definir")
    en.add_argument("--fecha")
    en.set_defaults(fn=cmd_ensayo)

    k = sub.add_parser("check", help="valida tarifas y proyectos")
    k.add_argument("proyecto", nargs="?")
    k.set_defaults(fn=cmd_check)

    a = ap.parse_args(argv)
    if not a.cmd:
        ap.print_help()
        return 2
    return a.fn(a, os.path.abspath(a.dir))


if __name__ == "__main__":
    sys.exit(main())
