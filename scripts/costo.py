#!/usr/bin/env python3
"""Costo de una corrida de Workflow (/hilo, /historia, /video, plano…): tokens, herramientas y duración por agente.

Localiza ~/.claude/projects/<slug del cwd>/<sesión>/subagents/workflows/<run>/ (el
slug es la ruta absoluta del proyecto con todo lo que no es letra ni dígito → «-»:
un worktree en .claude/worktrees/ también se encuentra; se buscan todas las sesiones)
y lee:
  journal.jsonl   líneas started (agentId, label, phase), failed (fallback) y result
  agent-*.jsonl   mensajes assistant con message.usage (input, output, cache_read,
                  cache_creation), bloques tool_use y timestamps
  *.meta.json     descripción/fase del agente
  ../../../workflows/<run>.json   resumen del runner (status, durationMs, totalTokens…)

Un mensaje del modelo ocupa varias líneas (una por bloque); el uso se toma como el
máximo por message.id, así output_tokens no se cuenta dos veces ni se queda corto.

Imprime tabla por agente (label, turnos, tool_use por nombre abreviado, tokens,
duración) y totales; señala failed (fallbacks) y agentes con contexto pico > 150 K.
--json vuelca el mismo resumen (con varios --run, una lista).

--registrar: lo medido se guarda (m214). Arma el resumen de cada corrida y se lo pasa a
`scripts/memoria.py --costo ARCHIVO` (el único que escribe memoria/costos.json; este script no
escribe en memoria/). Va al cerrar cada pieza, después de registrarla con memoria.py:

  python3 scripts/costo.py --registrar --pieza <id o slug> --flujo <flujo> [--run wf_a wf_b … | --ultimo]
                           [--entrega <carpeta de entrega>] [--dry-run]

  --pieza    el id o el slug de la pieza (memoria.py lo resuelve contra el registro de su flujo); la parte de una
             serie es <serie>-parte-N y la investigación compartida de la serie, el id de la serie
  --flujo    hilo | dato | investigacion | ideas | video | departamento | historia | explica | sabias | congreso |
             video3d | serie | youtube | carrusel (memoria.FLUJOS_COSTO)
  --run      una o varias corridas de la pieza (el Workflow del guion, sus reanudaciones, el «Plano»…). Sin --run (m338,
             m351, m359, m362) se registran TODAS las corridas cuyo args.trabajo es el de la pieza (sesiones/video3d-<slug>,
             sesiones/historia-<slug>, sesiones/serie-<serie>/parte-N…), nunca «la última del proyecto»: con otra sesión
             en paralelo esa es de otra pieza. Sin ninguna, o si la pieza casa con trabajos distintos, falla (exit 1) y
             pide --run o --trabajo. Con --run o --ultimo, una corrida cuyo trabajo es de otra pieza falla salvo --forzar;
             la del TRABAJO padre de una serie (sesiones/serie-x, la investigación compartida) se acepta con una parte
             (x-parte-N) como pieza (m422)
  --trabajo  la carpeta de sesión de la pieza (sesiones/<…>) cuando el slug no basta para hallarla
  --reasignar  deja que una corrida ya registrada con OTRA pieza pase a esta (sin él, memoria.py se niega: m362)
  --entrega  la carpeta entregada: con su guion.json mide `minutos_pieza`, el reloj desde que arrancó la primera
             corrida hasta la entrega SIN los huecos de más de 30 min en los que no trabajó nadie (m590: una noche de
             espera no es reloj de la pieza; se omite si la entrega es anterior a la corrida o cae más de 7 días
             después). Pásala siempre: sin ella no hay reloj de la pieza

Lo que se trabajó de verdad (m590). Además del reloj de cada corrida (`minutos`: del primer al último mensaje de sus
agentes, con las esperas dentro), cada entrada guarda `minutos_activos`: los minutos en que al menos un agente de esa
corrida estaba trabajando (agentes en paralelo no cuentan doble; un hueco de más de 30 min dentro de un agente es
espera y no cuenta). Con el TRABAJO de la pieza (--trabajo, o el de sus corridas) se suman dos cosas más:
  · los agentes que la SESIÓN lanzó sueltos para esa pieza (la investigación: historia-investigador, historia-verificador…;
    <sesión>/subagents/agent-*.jsonl cuyo trabajo más nombrado es el de la pieza) van como una entrada propia, con
    run «sesion-<sesión>-<pieza>» y workflow «sesion»;
  · los pasos de <TRABAJO>/producir.log (tiempos, escuchar, render, montar, la entrega; lo escribe scripts/producir.py)
    van en `minutos_producir`, igual en todas las entradas de la pieza.
`scripts/agenda.py` planifica con esos minutos activos (corridas + sesión + producir) cuando todas las entradas de una
pieza los traen; si no, con lo de antes (`minutos_pieza` o la suma de `minutos`).
  --dry-run  imprime lo que guardaría y no escribe nada

Cada corrida es una entrada de memoria/costos.json → costos[] (registrar la misma corrida reemplaza):
  {pieza, flujo, run, workflow, fecha, inicio, fin, minutos (reloj de la corrida), agentes, completados, fallbacks,
   tokens {input, output, cache_read, cache_create, total}, herramientas, pico_alto, gates {gate: vueltas},
   por_rol {<rol>: {agentes, tokens, salida, minutos}}, por_modelo {<modelo>: {agentes, tokens, salida}},
   minutos_activos, minutos_producir?, entrega?, minutos_pieza?, registrado}
(rol = el tipo de agente; en un agente genérico, su etiqueta sin el número: plano-3 → plano). Los créditos de voz NO
van aquí: ya están en el registro de cada pieza como `creditos_voz`. `scripts/agenda.py` lee las dos cosas para que
cada orden de producción lleve la mediana medida de su flujo (con ≥ 3 mediciones) y no el estimado fijo.

Un costo mal asignado se quita con `python3 scripts/memoria.py --quitar-costo RUN [--pieza P]` (m351).

Uso: python3 scripts/costo.py [--run wf_xxx … | --ultimo] [--json] [--proyecto DIR] [--listar]
     python3 scripts/costo.py --registrar --pieza P --flujo F [--run wf_xxx … | --ultimo] [--trabajo sesiones/…]
                              [--entrega DIR] [--reasignar] [--forzar] [--dry-run]
Salida: 0 ok · 1 no se encontró el run · 2 uso incorrecto (con --registrar, el código de memoria.py --costo: 2 si
        rechaza la entrada)
"""
import argparse
import datetime as _dt
import glob
import json
import os
import re
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PICO_AVISO = 150_000
HUECO_MAX_S = 30 * 60      # m590: más de 30 min sin que nadie trabaje es espera (el usuario, la noche), no reloj de la pieza
RELOJ_MAX_DIAS = 7         # una entrega más de 7 días después de la primera corrida no mide nada (una copia del repositorio)
AGENTES_AJENOS = ("Explore", "Plan", "claude-code-guide", "statusline-setup")   # agentes de la sesión que no son de ninguna pieza
ABREV = {"Bash": "bash", "Read": "read", "Write": "write", "Edit": "edit", "WebSearch": "search", "WebFetch": "fetch",
         "ToolSearch": "tsearch", "StructuredOutput": "out", "Agent": "agent", "Glob": "glob", "Grep": "grep"}


def slug_proyecto(ruta):
    """El nombre de la carpeta de un proyecto en ~/.claude/projects/: su ruta absoluta con todo lo que no es letra ni
    dígito cambiado por «-» (un worktree en .claude/worktrees/x queda …--claude-worktrees-x)."""
    return re.sub(r"[^A-Za-z0-9]", "-", os.path.abspath(ruta))


def raices_proyecto(proyecto):
    """Las carpetas donde pueden estar las corridas de un proyecto: el slug de hoy y el de antes (solo «/» → «-»)."""
    base = os.path.join(os.path.expanduser("~"), ".claude", "projects")
    out = []
    for slug in (slug_proyecto(proyecto), os.path.abspath(proyecto).replace("/", "-")):
        p = os.path.join(base, slug)
        if p not in out:
            out.append(p)
    return out


def raiz_proyecto(proyecto):
    cands = raices_proyecto(proyecto)
    return next((p for p in cands if os.path.isdir(p)), cands[0])


def runs_disponibles(proyecto):
    out = []
    for base in raices_proyecto(proyecto):
        for d in glob.glob(os.path.join(base, "*", "subagents", "workflows", "wf_*")):
            if os.path.isdir(d) and d not in [x[1] for x in out]:
                out.append((os.path.getmtime(d), d))
    out.sort(reverse=True)
    return out


# ---------- la pieza de cada corrida (m338, m351, m359, m362) ----------
# Prefijos de las carpetas de sesión por flujo (sesiones/<prefijo>-<slug>); `video` vive en sesiones/<slug>/video.
PREFIJOS_TRABAJO = ("video3d", "express", "historia", "serie", "explica", "sabias", "congreso", "departamento", "youtube", "carrusel",
                    "noticias", "video", "dato", "hilo", "investigacion")


def norma_pieza(s):
    """La forma comparable de una pieza o de un trabajo: sin «sesiones/», sin fecha, sin el prefijo del flujo y con «/»
    como «-». sesiones/serie-el-caso/parte-5 y 2026-11-16-el-caso-parte-5 dan las dos «el-caso-parte-5»."""
    s = str(s or "").strip().strip("/")
    s = re.sub(r"^(\./)?sesiones/", "", s)
    s = re.sub(r"/video$", "", s)          # /video: sesiones/<slug>/video
    s = s.replace("/", "-")
    for _ in range(2):
        s = re.sub(r"^\d{4}-\d{2}-\d{2}-", "", s)
        pre = next((x for x in PREFIJOS_TRABAJO if s.startswith(x + "-")), None)
        if pre:
            s = s[len(pre) + 1:]
    return s


def trabajo_de_run(run_dir):
    """El args.trabajo de una corrida: del resumen del runner (<sesión>/workflows/<run>.json) o, si la corrida no ha
    terminado y aún no lo hay, la carpeta sesiones/… que más nombra su journal. None si no se sabe (p. ej. /hilo)."""
    run_id = os.path.basename(run_dir)
    sesion_dir = os.path.dirname(os.path.dirname(os.path.dirname(run_dir)))
    rj = os.path.join(sesion_dir, "workflows", run_id + ".json")
    if os.path.exists(rj):
        try:
            args = json.load(open(rj, encoding="utf-8")).get("args")
            if isinstance(args, str):
                args = json.loads(args)
            if isinstance(args, dict) and args.get("trabajo"):
                return str(args["trabajo"]).rstrip("/")
        except (json.JSONDecodeError, ValueError, OSError):
            pass
    journal = os.path.join(run_dir, "journal.jsonl")
    if not os.path.exists(journal):
        return None
    with open(journal, encoding="utf-8", errors="replace") as fh:
        return trabajo_mas_nombrado(fh.read())


def trabajo_mas_nombrado(texto):
    """La carpeta sesiones/<trabajo> (o sesiones/serie-x/parte-N) que más nombra un texto: el journal de una corrida o el
    transcript de un agente. None si no nombra ninguna."""
    cuenta = {}
    for ruta in re.findall(r"sesiones/[A-Za-z0-9_.\-/]+", texto):
        partes = ruta.rstrip("/.").split("/")
        if "." in partes[-1]:
            partes = partes[:-1]
        # sesiones/<trabajo> o sesiones/serie-x/parte-N (la parte de una serie es su propio trabajo)
        n = 3 if len(partes) >= 3 and re.match(r"^parte-\d+$", partes[2]) else 2
        if len(partes) >= 2 and not partes[1].startswith("_"):
            t = "/".join(partes[:n])
            cuenta[t] = cuenta.get(t, 0) + 1
    return max(sorted(cuenta), key=cuenta.get) if cuenta else None


def es_de_pieza(trabajo, meta):
    """¿La corrida de ese trabajo es de la pieza (su forma `meta`, de norma_pieza)? La suya, o (m422) la del TRABAJO padre
    de una serie cuando la pieza es una parte: la investigación compartida corre en sesiones/serie-x y se registra con
    la parte que la pagó (x-parte-N)."""
    t = norma_pieza(trabajo)
    return t == meta or (bool(t) and re.fullmatch(re.escape(t) + r"-parte-\d+", meta or "") is not None)


def corridas_de_pieza(runs, pieza, trabajo=None):
    """Las corridas cuyo trabajo es el de la pieza: [(run_dir, trabajo)]. Con `trabajo`, las de ese trabajo exacto."""
    meta = norma_pieza(trabajo or pieza)
    out = []
    for _, d in runs:
        t = trabajo_de_run(d)
        if t and (t.rstrip("/") == trabajo.rstrip("/") if trabajo else norma_pieza(t) == meta):
            out.append((d, t))
    return out


def abreviar(nombre):
    if nombre in ABREV:
        return ABREV[nombre]
    m = re.match(r"mcp__(?:plugin_)?([a-z0-9]+)_.*__([a-z_]+)$", nombre)
    if m:
        return "%s:%s" % (m.group(1)[:6], m.group(2).replace("browser_", "")[:10])
    return nombre[:10].lower()


def ts(s):
    try:
        return _dt.datetime.fromisoformat(s.replace("Z", "+00:00"))
    except (ValueError, AttributeError):
        return None


def leer_jsonl(ruta):
    with open(ruta, encoding="utf-8") as fh:
        for l in fh:
            l = l.strip()
            if not l:
                continue
            try:
                yield json.loads(l)
            except json.JSONDecodeError:
                continue


# ---------- lo que se trabajó de verdad (m590) ----------
def tramos_activos(marcas, hueco=HUECO_MAX_S):
    """Las marcas de tiempo de alguien que trabaja → [(inicio, fin)…]: se parte donde pasan más de `hueco` segundos sin
    ninguna marca (esa espera no es trabajo). Una marca sola es un tramo de 0 s."""
    out = []
    for m in sorted(x for x in marcas if x):
        if out and (m - out[-1][1]).total_seconds() <= hueco:
            out[-1][1] = m
        else:
            out.append([m, m])
    return [(a, b) for a, b in out]


def unir_tramos(tramos):
    """La unión de varios tramos [(inicio, fin)…]: dos que se pisan (agentes en paralelo) cuentan una vez."""
    out = []
    for a, b in sorted(tramos):
        if out and a <= out[-1][1]:
            out[-1][1] = max(out[-1][1], b)
        else:
            out.append([a, b])
    return [(a, b) for a, b in out]


def minutos_de(tramos):
    return round(sum((b - a).total_seconds() for a, b in unir_tramos(tramos)) / 60, 1)


def reloj_sin_huecos(tramos, fin, hueco=HUECO_MAX_S):
    """El reloj de una pieza: del primer tramo de trabajo a `fin` (la entrega), contando el trabajo y las pausas de hasta
    `hueco` segundos entre un tramo y el siguiente (o la entrega); una pausa más larga no cuenta. → minutos, o None si
    `fin` es anterior al primer tramo."""
    T = [(a, min(b, fin)) for a, b in unir_tramos(tramos) if a <= fin]
    if not T:
        return None
    total = sum((b - a).total_seconds() for a, b in T)
    for (_, b), sig in zip(T, [a for a, _ in T[1:]] + [fin]):
        pausa = (sig - b).total_seconds()
        if 0 < pausa <= hueco:
            total += pausa
    return round(total / 60, 1)


# Una vuelta contra un gate: `python3 scripts/historia.py guion <TRABAJO> --check`, `node scripts/render.js … --check`.
# La clave es el script y su subcomando («historia.py guion»), sin el TRABAJO ni las opciones.
RE_GATE = re.compile(r"scripts/([\w.-]+\.(?:py|js))((?:[ \t]+[^\s|;&]+)*?)[ \t]+--check\b")


def gates_de(comando):
    """Los gates que corre un comando de Bash → ['historia.py guion', …] (uno por cada `--check` que lance)."""
    out = []
    for script, resto in RE_GATE.findall(str(comando or "")):
        sub = next((t for t in resto.split() if re.match(r"^[a-z_]+$", t)), None)
        out.append("%s %s" % (script, sub) if sub else script)
    return out


def analizar_agente(ruta):
    por_msg = {}  # message.id -> usage máximo por campo
    tools = {}
    gates = {}   # gate -> vueltas: cuántas veces lo corrió este agente (el costo de un guion son sus vueltas, no su guía)
    modelos = {}  # message.model -> mensajes
    primero = ultimo = None
    pico = 0
    marcas = []
    for d in leer_jsonl(ruta):
        t = ts(d.get("timestamp"))
        if t:
            primero = primero or t
            ultimo = t
            marcas.append(t)
        if d.get("type") != "assistant":
            continue
        m = d.get("message") or {}
        mid = m.get("id") or d.get("uuid")
        u = m.get("usage") or {}
        if mid not in por_msg and m.get("model"):
            modelos[m["model"]] = modelos.get(m["model"], 0) + 1
        acc = por_msg.setdefault(mid, {})
        for k in ("input_tokens", "output_tokens", "cache_read_input_tokens", "cache_creation_input_tokens"):
            acc[k] = max(acc.get(k, 0), u.get(k) or 0)
        ctx = (u.get("input_tokens") or 0) + (u.get("cache_read_input_tokens") or 0) + (u.get("cache_creation_input_tokens") or 0)
        pico = max(pico, ctx)
        for b in m.get("content") or []:
            if isinstance(b, dict) and b.get("type") == "tool_use":
                tools[b.get("name", "?")] = tools.get(b.get("name", "?"), 0) + 1
                if b.get("name") == "Bash":
                    for g in gates_de((b.get("input") or {}).get("command")):
                        gates[g] = gates.get(g, 0) + 1
    tot = {"input": 0, "output": 0, "cache_read": 0, "cache_create": 0}
    for u in por_msg.values():
        tot["input"] += u.get("input_tokens", 0)
        tot["output"] += u.get("output_tokens", 0)
        tot["cache_read"] += u.get("cache_read_input_tokens", 0)
        tot["cache_create"] += u.get("cache_creation_input_tokens", 0)
    return {"turnos": len(por_msg), "tools": tools, "gates": gates, "tokens": tot, "pico": pico,
            "modelo": max(modelos, key=modelos.get) if modelos else None,
            "inicio": primero.isoformat() if primero else None, "fin": ultimo.isoformat() if ultimo else None,
            "segundos": (ultimo - primero).total_seconds() if primero and ultimo else 0,
            "tramos": tramos_activos(marcas)}   # m590: cuándo trabajó de verdad (sin sus esperas de más de 30 min)


def analizar_run(run_dir):
    journal = os.path.join(run_dir, "journal.jsonl")
    agentes = {}  # agentId -> info
    fallidos = 0
    orden = []
    if os.path.exists(journal):
        for d in leer_jsonl(journal):
            t = d.get("type")
            if t == "started" and d.get("agentId"):
                agentes.setdefault(d["agentId"], {"label": d.get("label"), "phase": d.get("phase"), "estado": "iniciado"})
                orden.append(d["agentId"])
            elif t == "result" and d.get("agentId") in agentes:
                agentes[d["agentId"]]["estado"] = "completado"
            elif t == "failed":
                fallidos += 1
    for ruta in sorted(glob.glob(os.path.join(run_dir, "agent-*.jsonl"))):
        aid = re.sub(r"^agent-|\.jsonl$", "", os.path.basename(ruta))
        info = agentes.setdefault(aid, {"label": None, "phase": None, "estado": "sin journal"})
        meta = ruta[:-6] + ".meta.json"
        if os.path.exists(meta):
            try:
                mj = json.load(open(meta, encoding="utf-8"))
                info["label"] = info.get("label") or mj.get("description")
                info["phase"] = info.get("phase") or mj.get("workflowPhase")
                info["agentType"] = mj.get("agentType")
            except json.JSONDecodeError:
                pass
        info.update(analizar_agente(ruta))
        if aid not in orden:
            orden.append(aid)
    # Resumen del runner (si existe): <sesión>/workflows/<run>.json
    run_id = os.path.basename(run_dir)
    sesion_dir = os.path.dirname(os.path.dirname(os.path.dirname(run_dir)))
    runner = {}
    rj = os.path.join(sesion_dir, "workflows", run_id + ".json")
    if os.path.exists(rj):
        try:
            d = json.load(open(rj, encoding="utf-8"))
            runner = {k: d.get(k) for k in ("status", "durationMs", "agentCount", "totalTokens", "totalToolCalls", "defaultModel", "workflowName") if k in d}
        except json.JSONDecodeError:
            pass
    lista = [dict(id=aid, **agentes[aid]) for aid in orden if "tokens" in agentes[aid]]
    return dict({"run": run_id, "ruta": run_dir, "runner": runner, "fallbacks": fallidos}, **sumar_agentes(lista))


def sumar_agentes(lista):
    """Los totales de una lista de agentes analizados (los de una corrida, o los que la sesión lanzó sueltos)."""
    tot = {"input": 0, "output": 0, "cache_read": 0, "cache_create": 0}
    tools_tot = {}
    gates_tot = {}
    inicio = fin = None
    tramos = []
    for a in lista:
        for k in tot:
            tot[k] += a["tokens"][k]
        for n, c in a["tools"].items():
            tools_tot[n] = tools_tot.get(n, 0) + c
        for n, c in (a.get("gates") or {}).items():
            gates_tot[n] = gates_tot.get(n, 0) + c
        ti, tf = ts(a["inicio"]), ts(a["fin"])
        if ti and (inicio is None or ti < inicio):
            inicio = ti
        if tf and (fin is None or tf > fin):
            fin = tf
        tramos += a.get("tramos") or []
    return {
        "agentes": lista, "n_agentes": len(lista),
        "n_completados": sum(1 for a in lista if a.get("estado") == "completado"),
        "tokens": tot, "tools": tools_tot, "gates": gates_tot,
        "inicio": inicio.isoformat() if inicio else None, "fin": fin.isoformat() if fin else None,
        "minutos": round((fin - inicio).total_seconds() / 60, 1) if inicio and fin else 0,
        "tramos": unir_tramos(tramos), "minutos_activos": minutos_de(tramos),
        "pico_alto": [a["label"] or a["id"] for a in lista if a["pico"] > PICO_AVISO],
    }


def sesion_de_run(run_dir):
    """La carpeta de la sesión de una corrida: <proyecto>/<sesión> (la corrida vive en <sesión>/subagents/workflows/<run>)."""
    return os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(run_dir))))


def agentes_de_sesion(sesion_dir, pieza, trabajo=None):
    """m590 · los agentes que la SESIÓN lanzó sueltos (con Agent, fuera de un Workflow) para esa pieza: la investigación
    y la verificación de /video-3d, un constructor a mano… Son <sesión>/subagents/agent-*.jsonl cuyo trabajo más nombrado
    es el de la pieza. → la misma forma que analizar_run (sin agentes: None)."""
    meta_pieza = norma_pieza(trabajo or pieza)
    lista = []
    for ruta in sorted(glob.glob(os.path.join(sesion_dir, "subagents", "agent-*.jsonl"))):
        info = {"label": None, "phase": None, "estado": "completado"}
        mj = {}
        if os.path.exists(ruta[:-6] + ".meta.json"):
            try:
                mj = json.load(open(ruta[:-6] + ".meta.json", encoding="utf-8"))
            except json.JSONDecodeError:
                mj = {}
        if mj.get("agentType") in AGENTES_AJENOS:
            continue
        with open(ruta, encoding="utf-8", errors="replace") as fh:
            t = trabajo_mas_nombrado(fh.read())
        if not t or not (t.rstrip("/") == trabajo.rstrip("/") if trabajo else es_de_pieza(t, meta_pieza)):
            continue
        info.update(label=mj.get("description"), agentType=mj.get("agentType"), estado="completado" if mj.get("finished", True) else "iniciado")
        info.update(analizar_agente(ruta))
        lista.append(dict(id=re.sub(r"^agent-|\.jsonl$", "", os.path.basename(ruta)), **info))
    if not lista:
        return None
    sid = os.path.basename(sesion_dir.rstrip("/"))
    return dict({"run": "sesion-%s-%s" % (sid[:8], meta_pieza), "ruta": sesion_dir, "runner": {"workflowName": "sesion"}, "fallbacks": 0},
                **sumar_agentes(lista))


def marcas_de_sesion(sesion_dir, desde, hasta):
    """Las marcas de tiempo del transcript principal de la sesión (<proyecto>/<sesión>.jsonl) entre `desde` y `hasta`: lo
    que la sesión hizo por su cuenta (la voz, las descargas, las preguntas al usuario). Sin transcript: []."""
    ruta = sesion_dir.rstrip("/") + ".jsonl"
    if not os.path.exists(ruta):
        return []
    out, patron = [], re.compile(r'"timestamp"\s*:\s*"([^"]+)"')
    with open(ruta, encoding="utf-8", errors="replace") as fh:
        for linea in fh:
            m = patron.search(linea)
            t = ts(m.group(1)) if m else None
            if t and desde <= t <= hasta:
                out.append(t)
    return out


def pasos_producir(trabajo):
    """Los pasos de <TRABAJO>/producir.log (una línea JSON por paso corrido: scripts/producir.py) → [(inicio, fin, segundos)]."""
    ruta = os.path.join(trabajo, "producir.log") if trabajo else None
    if not ruta or not os.path.exists(ruta):
        return []
    out = []
    for d in leer_jsonl(ruta):
        a, b = ts(d.get("inicio")), ts(d.get("fin"))
        if isinstance(d, dict) and a and b and b >= a:
            seg = d.get("segundos")
            out.append((a, b, float(seg) if isinstance(seg, (int, float)) and not isinstance(seg, bool) and seg >= 0 else (b - a).total_seconds()))
    return out


def rol_de(a):
    """El rol de un agente: su tipo (.claude/agents/); en un agente genérico, su etiqueta sin el número (plano-3 → plano)."""
    tipo = a.get("agentType")
    if tipo and tipo != "general-purpose":
        return tipo
    return re.sub(r"[-_ ]?\d+$", "", str(a.get("label") or tipo or a.get("id") or "agente")) or "agente"


def resumen_costo(r, pieza, flujo):
    """El resumen de una corrida (lo que devuelve analizar_run) como entrada de memoria/costos.json."""
    t = dict(r["tokens"])
    t["total"] = sum(r["tokens"].values())
    por_rol, por_modelo = {}, {}
    for a in r["agentes"]:
        tot = sum(a["tokens"].values())
        x = por_rol.setdefault(rol_de(a), {"agentes": 0, "tokens": 0, "salida": 0, "minutos": 0.0})
        v = sum((a.get("gates") or {}).values())
        if v:
            x["vueltas_gate"] = x.get("vueltas_gate", 0) + v
        x["agentes"] += 1
        x["tokens"] += tot
        x["salida"] += a["tokens"]["output"]
        x["minutos"] = round(x["minutos"] + a["segundos"] / 60, 1)
        y = por_modelo.setdefault(a.get("modelo") or "?", {"agentes": 0, "tokens": 0, "salida": 0})
        y["agentes"] += 1
        y["tokens"] += tot
        y["salida"] += a["tokens"]["output"]
    ini = ts(r["inicio"])
    return {"pieza": pieza, "flujo": flujo, "run": r["run"], "workflow": (r.get("runner") or {}).get("workflowName"),
            "fecha": ini.astimezone().date().isoformat() if ini else None, "inicio": r["inicio"], "fin": r["fin"],
            "minutos": r["minutos"], "minutos_activos": r.get("minutos_activos", 0), "agentes": r["n_agentes"], "completados": r["n_completados"], "fallbacks": r["fallbacks"],
            "tokens": t, "herramientas": sum(r["tools"].values()), "pico_alto": len(r["pico_alto"]),
            "por_rol": por_rol, "por_modelo": por_modelo,
            # cuántas veces se corrió cada gate en la corrida (2026-12-23): lo que mide si una guía mejor ahorra vueltas
            "gates": dict(sorted((r.get("gates") or {}).items(), key=lambda kv: -kv[1]))}


def minutos_hasta_entrega(regs, entrega, tramos=None):
    """El reloj de la pieza: de la primera corrida al guion.json (o carrusel.json) de la entrega, SIN los huecos de más de
    30 min en los que no trabajó nadie (m590: antes una noche de espera contaba; 11 de 27 piezas pasaban de 500 min).
    `tramos` = cuándo se trabajó ([(inicio, fin)]: agentes, sesión, pasos de producir); sin ellos, el reloj de cada
    corrida (de su `inicio` a su `fin`). None si no se puede medir: sin guion.json, una entrega anterior a la corrida o
    más de RELOJ_MAX_DIAS después (una copia del repositorio no mide nada)."""
    marca = next((os.path.join(entrega, f) for f in ("guion.json", "carrusel.json") if os.path.isfile(os.path.join(entrega, f))), None)
    if tramos is None:
        tramos = [(ts(x["inicio"]), ts(x.get("fin")) or ts(x["inicio"])) for x in regs if ts(x.get("inicio"))]
    if not marca or not tramos:
        return None
    fin = _dt.datetime.fromtimestamp(os.path.getmtime(marca), _dt.timezone.utc)
    primero = min(a for a, _ in tramos)
    if not 0 < (fin - primero).total_seconds() <= RELOJ_MAX_DIAS * 86400:
        return None
    m = reloj_sin_huecos(tramos, fin)
    return m if m and m > 0 else None


def registrar(runs_dir, pieza, flujo, entrega=None, dry_run=False, memoria_py=None, reasignar=False, trabajo=None):
    """--registrar: el resumen de cada corrida → un JSON temporal → memoria.py --costo (que escribe memoria/costos.json).
    Con el TRABAJO de la pieza (`trabajo`, o el único de sus corridas) suma los agentes sueltos de la sesión y los pasos
    de producir.log (m590)."""
    regs, tramos = [], []
    for run_dir in runs_dir:
        r = analizar_run(run_dir)
        if not r["agentes"]:
            print("ERROR: %s no tiene agent-*.jsonl" % run_dir, file=sys.stderr)
            return 1
        regs.append(resumen_costo(r, pieza, flujo))
        tramos += r["tramos"]
    activos_corridas = round(sum(x["minutos_activos"] for x in regs), 1)
    # el TRABAJO de la pieza: el que se pasó o el único que nombran sus corridas (con dos distintos no se adivina)
    if not trabajo:
        nombrados = sorted({t for t in (trabajo_de_run(d) for d in runs_dir) if t})
        trabajo = nombrados[0] if len(nombrados) == 1 else None
    elif os.path.isabs(trabajo):
        trabajo = os.path.relpath(trabajo, RAIZ)   # los transcripts nombran el trabajo relativo a la raíz (sesiones/…)
    trabajo = trabajo.rstrip("/") if trabajo else None
    sesiones = list(dict.fromkeys(sesion_de_run(d) for d in runs_dir))
    activos_sesion = n_sesion = 0
    if trabajo:
        for sd in sesiones:   # la investigación y lo demás que la sesión lanzó suelto para esta pieza
            rs = agentes_de_sesion(sd, pieza, trabajo)
            if rs:
                x = resumen_costo(rs, pieza, flujo)
                x["minutos"] = x["minutos_activos"]   # entre un agente suelto y otro pasan horas: su reloj es lo que trabajaron
                regs.append(x)
                tramos += rs["tramos"]
                activos_sesion, n_sesion = round(activos_sesion + x["minutos_activos"], 1), n_sesion + rs["n_agentes"]
    pasos = pasos_producir(os.path.join(RAIZ, trabajo) if trabajo else None)
    producir = round(sum(s for _, _, s in pasos) / 60, 1)
    tramos += [(a, b) for a, b, _ in pasos]
    if producir > 0:
        for x in regs:
            x["minutos_producir"] = producir
    print("activos: corridas %s min%s%s = %s min" % (activos_corridas, " + sesión %s min (%d agente(s) sueltos)" % (activos_sesion, n_sesion) if n_sesion else "",
                                                " + producir %s min (%d paso(s))" % (producir, len(pasos)) if pasos else "",
                                                round(activos_corridas + activos_sesion + producir, 1)))
    if entrega:
        ent = os.path.abspath(entrega)
        marca = next((os.path.join(ent, f) for f in ("guion.json", "carrusel.json") if os.path.isfile(os.path.join(ent, f))), None)
        if marca and tramos:   # lo que la sesión hizo por su cuenta entre la primera corrida y la entrega también es trabajo
            fin_ent = _dt.datetime.fromtimestamp(os.path.getmtime(marca), _dt.timezone.utc)
            for sd in sesiones:
                tramos += tramos_activos(marcas_de_sesion(sd, min(a for a, _ in tramos), fin_ent))
        m = minutos_hasta_entrega(regs, ent, tramos)
        rel_ent = os.path.relpath(ent, RAIZ)
        for x in regs:
            if not rel_ent.startswith(".."):
                x["entrega"] = rel_ent
            if m is not None:
                x["minutos_pieza"] = m
        if m is None:
            print("AVISO: no mido el reloj hasta la entrega (%s sin guion.json, o la entrega es anterior a la corrida o cae más de %d días después)" % (entrega, RELOJ_MAX_DIAS))
    sys.stdout.flush()   # lo que sigue lo imprime memoria.py: que los avisos de aquí salgan antes
    fd, tmp = tempfile.mkstemp(prefix="costo_", suffix=".json")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            json.dump({"costos": regs}, fh, ensure_ascii=False)
        cmd = [sys.executable, memoria_py or os.path.join(RAIZ, "scripts", "memoria.py"), "--costo", tmp] + (["--dry-run"] if dry_run else []) \
            + (["--reasignar"] if reasignar else [])
        return subprocess.run(cmd).returncode
    finally:
        os.unlink(tmp)


def k(n):
    """1234567 → 1.23M · 45678 → 45.7K · 321 → 321"""
    if n >= 1_000_000:
        return "%.2fM" % (n / 1e6)
    if n >= 1000:
        return "%.1fK" % (n / 1e3)
    return str(n)


def dur(seg):
    seg = int(seg)
    return "%d:%02d" % (seg // 60, seg % 60)


def imprimir(r):
    print("run %s · %d agentes (%d completados) · %d fallback(s) · %s min · activos %s min · %s → %s" % (
        r["run"], r["n_agentes"], r["n_completados"], r["fallbacks"], r["minutos"], r.get("minutos_activos", r["minutos"]), (r["inicio"] or "")[11:19], (r["fin"] or "")[11:19]))
    if r["runner"]:
        rn = r["runner"]
        print("runner: status=%s · %s · %s tokens · %s tool calls · %s" % (
            rn.get("status"), ("%.1f min" % (rn["durationMs"] / 60000)) if rn.get("durationMs") else "?", k(rn.get("totalTokens") or 0), rn.get("totalToolCalls"), rn.get("defaultModel")))
    cab = "%-18s %-13s %3s  %-34s %7s %9s %9s %8s %7s %6s" % ("label", "fase", "trn", "tool_use", "input", "cache_rd", "cache_cr", "output", "pico", "dur")
    print(cab)
    print("-" * len(cab))
    for a in r["agentes"]:
        tl = " ".join("%s:%d" % (abreviar(n), c) for n, c in sorted(a["tools"].items(), key=lambda x: -x[1]))
        marca = ""
        if a["pico"] > PICO_AVISO:
            marca += " ▲ctx"
        if a.get("estado") != "completado":
            marca += " ✗%s" % a.get("estado")
        print("%-18s %-13s %3d  %-34s %7s %9s %9s %8s %7s %6s%s" % (
            (a["label"] or a["id"])[:18], (a.get("phase") or "")[:13], a["turnos"], tl[:34], k(a["tokens"]["input"]), k(a["tokens"]["cache_read"]),
            k(a["tokens"]["cache_create"]), k(a["tokens"]["output"]), k(a["pico"]), dur(a["segundos"]), marca))
    print("-" * len(cab))
    t = r["tokens"]
    print("%-18s %-13s %3d  %-34s %7s %9s %9s %8s" % ("TOTAL", "", sum(a["turnos"] for a in r["agentes"]), "%d tool_use" % sum(r["tools"].values()),
                                                      k(t["input"]), k(t["cache_read"]), k(t["cache_create"]), k(t["output"])))
    print("tool_use: " + ", ".join("%s %d" % (abreviar(n), c) for n, c in sorted(r["tools"].items(), key=lambda x: -x[1])))
    if r.get("gates"):
        print("vueltas contra los gates: " + ", ".join("%s %d" % kv for kv in sorted(r["gates"].items(), key=lambda x: -x[1])))
    if r["fallbacks"]:
        print("AVISO: %d intento(s) 'failed' en el journal (fallbacks de tipo de agente: reinicia Claude Code para registrar .claude/agents/)." % r["fallbacks"])
    if r["pico_alto"]:
        print("AVISO: contexto pico > %s en: %s" % (k(PICO_AVISO), ", ".join(r["pico_alto"])))


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--run", nargs="+", help="id del run (wf_xxx) o ruta a su carpeta; varios con --registrar o para verlos seguidos")
    p.add_argument("--ultimo", action="store_true", help="el run con mtime más reciente")
    p.add_argument("--json", action="store_true")
    p.add_argument("--proyecto", default=os.getcwd(), help="directorio del proyecto (default cwd)")
    p.add_argument("--listar", action="store_true", help="lista los runs disponibles")
    p.add_argument("--registrar", action="store_true", help="guarda lo medido en memoria/costos.json (vía memoria.py --costo); exige --pieza y --flujo")
    p.add_argument("--pieza", help="con --registrar: id o slug de la pieza")
    p.add_argument("--flujo", help="con --registrar: el flujo de la pieza (historia, explica, video, sabias…)")
    p.add_argument("--entrega", help="con --registrar: la carpeta entregada (mide el reloj hasta la entrega)")
    p.add_argument("--dry-run", action="store_true", help="con --registrar: imprime y no escribe")
    p.add_argument("--trabajo", help="con --registrar: la carpeta de sesión de la pieza (sesiones/…) si el slug no basta (m338)")
    p.add_argument("--reasignar", action="store_true", help="con --registrar: una corrida ya registrada con otra pieza pasa a esta (m362)")
    p.add_argument("--forzar", action="store_true", help="con --registrar: registra una corrida aunque su trabajo sea de otra pieza")
    a = p.parse_args()
    if a.registrar and not (a.pieza and a.flujo):
        p.error("--registrar exige --pieza <id o slug> y --flujo <flujo>")
    if not a.registrar and (a.pieza or a.flujo or a.entrega or a.dry_run or a.trabajo or a.reasignar or a.forzar):
        p.error("--pieza, --flujo, --entrega, --trabajo, --reasignar, --forzar y --dry-run van con --registrar")

    runs = runs_disponibles(a.proyecto)
    if a.listar:
        if not runs:
            print("sin runs en %s" % raiz_proyecto(a.proyecto))
            return 1
        for mt, d in runs:
            print("%s  %s  %s" % (_dt.datetime.fromtimestamp(mt).strftime("%Y-%m-%d %H:%M"), os.path.basename(d), trabajo_de_run(d) or "-"))
        return 0
    dirs = []
    for nombre in a.run or []:
        if os.path.isdir(nombre):
            dirs.append(os.path.abspath(nombre))
            continue
        cand = [d for _, d in runs if os.path.basename(d) == nombre or os.path.basename(d).startswith(nombre)]
        if not cand:
            print("ERROR: no se encontró el run %s en %s (usa --listar)" % (nombre, raiz_proyecto(a.proyecto)), file=sys.stderr)
            return 1
        dirs.append(cand[0])
    if a.registrar and not dirs and not a.ultimo:
        # m338/m351/m359/m362: sin --run, las corridas cuyo trabajo es el de la pieza (nunca la última del proyecto)
        cands = corridas_de_pieza(runs, a.pieza, a.trabajo)
        trabajos = sorted({t for _, t in cands})
        if not cands:
            print("ERROR: ninguna corrida de %s tiene el trabajo de la pieza %s%s; pásala con --run wf_xxx (o --trabajo "
                  "sesiones/…). Las últimas: %s" % (raiz_proyecto(a.proyecto), a.pieza, " (%s)" % a.trabajo if a.trabajo else "",
                  ", ".join("%s %s" % (os.path.basename(d), trabajo_de_run(d) or "-") for _, d in runs[:5]) or "ninguna"),
                  file=sys.stderr)
            return 1
        if len(trabajos) > 1:
            print("ERROR: la pieza %s casa con trabajos distintos (%s): elige con --trabajo o --run" % (a.pieza, ", ".join(trabajos)),
                  file=sys.stderr)
            return 1
        print("corridas de %s (%s): %s" % (a.pieza, trabajos[0], ", ".join(os.path.basename(d) for d, _ in cands)))
        dirs = [d for d, _ in reversed(cands)]   # de la más vieja a la más nueva
    if not dirs:
        if not (a.ultimo or runs):
            p.error("indica --run wf_xxx o --ultimo")
        if not runs:
            print("ERROR: no hay runs en %s" % raiz_proyecto(a.proyecto), file=sys.stderr)
            return 1
        dirs.append(runs[0][1])
    if a.registrar:
        # con --run o --ultimo: una corrida cuyo trabajo se sabe y es de otra pieza no se registra sin --forzar (m351)
        meta = norma_pieza(a.trabajo or a.pieza)
        ajenas = [(os.path.basename(d), t) for d in dirs for t in [trabajo_de_run(d)] if t and not es_de_pieza(t, meta)]
        if ajenas and not a.forzar:
            print("ERROR: %s es de otro trabajo, no de la pieza %s; revisa --run (o usa --forzar si de verdad es suya)"
                  % ("; ".join("%s → %s" % x for x in ajenas), a.pieza), file=sys.stderr)
            return 1
        return registrar(dirs, a.pieza, a.flujo, a.entrega, a.dry_run, reasignar=a.reasignar, trabajo=a.trabajo)
    rs = []
    for run_dir in dirs:
        r = analizar_run(run_dir)
        if not r["agentes"]:
            print("ERROR: %s no tiene agent-*.jsonl" % run_dir, file=sys.stderr)
            return 1
        rs.append(r)
    if a.json:
        json.dump(rs[0] if len(rs) == 1 else rs, sys.stdout, ensure_ascii=False, indent=1,
                  default=lambda o: o.isoformat() if hasattr(o, "isoformat") else str(o))   # los `tramos` son fechas
        print()
    else:
        for i, r in enumerate(rs):
            if i:
                print()
            imprimir(r)
    return 0


if __name__ == "__main__":
    sys.exit(main())
