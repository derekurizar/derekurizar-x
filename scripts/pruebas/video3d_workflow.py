#!/usr/bin/env python3
"""Pruebas de los workflows de /video-3d (video3d.js, express.js) con AGENTES SIMULADOS: el script del Workflow corre de
verdad en node, con `agent()` sustituido por respuestas fijas por etiqueta. Sin agentes, sin red y sin créditos (< 5 s).

Un Workflow editado no se registra hasta reiniciar Claude Code, así que esto es lo más cerca de una corrida que se puede
probar aquí: el recorrido de sus paradas, lo que devuelve y, sobre todo, QUÉ DIRECTIVA recibe cada agente, que es de lo
que depende la caché al reanudar (posicional por directiva y opciones).

  reanudar (m589)   cada parada trae `reanudar` = los args de la corrida + un marcador «<…>» en lo que decide el usuario;
                    copiarlo sin llenar el marcador falla; al reanudar con él, las directivas anteriores no cambian
                    (saldrían de la caché) y solo corre lo nuevo; «Antes de la voz» → listo_para_voz
  reintento (m589)  una fase que agota sus reparaciones falla con «REANUDAR» y los args ya armados; con ellos solo cambia
                    la directiva de esa fase (lo anterior, igual); negativos: reintento sin etiqueta, etiqueta que no toca
                    nada (aviso); faltan_datos fuera del primer guion se reanuda con un reintento, no con otro args.datos
  3C14 (m615)       el esquema de la crítica admite 3C14 y rechaza 3C15; el crítico recibe `video3d.py efectos` y la hoja 4:5
  capas (m594)      con el estilo plano, elegir_gancho trae `capas_plano` y el marcador en reanudar.pistas
  núcleo (m594)     video3d.js y express.js llevan el bloque común sin la verificación mecánica ni el rechequeo, y sin el
                    esquema S.rechequeo de relleno; los demás workflows lo llevan entero; el bloque <reanudar> es idéntico
                    en los dos

Uso: python3 scripts/pruebas/video3d_workflow.py [-v]   · exit 0 ok · 1 falla
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import armar_workflows as AW  # noqa: E402

WF = os.path.join(RAIZ, ".claude", "workflows")
FALLAS = []
T = "sesiones/video3d-prueba-wf"

ARNES = r"""
const fs = require('fs')
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor
const tipoDe = (v) => v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v
function validar(esq, v, ruta) {   // lo mínimo de JSON Schema que usan los workflows: type, required, properties, items, pattern, enum
  if (!esq) return []
  const f = []
  const tipos = esq.type ? [].concat(esq.type) : null
  const t = tipoDe(v)
  if (tipos && !tipos.includes(t) && !(t === 'integer' && tipos.includes('number'))) return [`${ruta}: es ${t}, va ${tipos.join('|')}`]
  if (esq.enum && !esq.enum.includes(v)) f.push(`${ruta}: «${v}» no está en ${esq.enum.join('|')}`)
  if (esq.pattern && typeof v === 'string' && !new RegExp(esq.pattern).test(v)) f.push(`${ruta}: «${v}» no casa con ${esq.pattern}`)
  if (t === 'object') {
    for (const k of esq.required || []) if (v[k] === undefined) f.push(`${ruta}: falta ${k}`)
    for (const [k, e] of Object.entries(esq.properties || {})) if (v[k] !== undefined) f.push(...validar(e, v[k], `${ruta}.${k}`))
  }
  if (t === 'array' && esq.items) v.forEach((x, i) => f.push(...validar(esq.items, x, `${ruta}[${i}]`)))
  return f
}
async function correr(archivo, args, respuestas) {
  const src = fs.readFileSync(archivo, 'utf8').replace(/^export const meta/m, 'const meta')
  const llamadas = [], cuenta = {}
  const agent = async (prompt, opts) => {
    const label = (opts && opts.label) || ''
    llamadas.push({ label, prompt, phase: (opts && opts.phase) || '', agentType: (opts && opts.agentType) || '' })
    cuenta[label] = (cuenta[label] || 0) + 1
    let r = respuestas[label]
    if (r === undefined) throw new Error(`SIN RESPUESTA SIMULADA para «${label}»`)
    if (Array.isArray(r)) r = r[Math.min(cuenta[label] - 1, r.length - 1)]
    if (r === null) return null
    const f = validar(opts && opts.schema, r, label)
    if (f.length) throw new Error(`ESQUEMA ${f.join('; ')}`)
    return JSON.parse(JSON.stringify(r))
  }
  const fn = new AsyncFunction('args', 'agent', 'log', 'phase', src)
  try {
    return { retorno: await fn(args, agent, () => {}, () => {}), llamadas }
  } catch (e) {
    return { error: String(e && e.message), llamadas }
  }
}
;(async () => {
  const casos = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))
  const out = {}
  for (const c of casos) out[c.nombre] = await correr(c.archivo, c.args, c.respuestas)
  fs.writeFileSync(process.argv[3], JSON.stringify(out))
})()
"""


def ok(cond, msg):
    if not cond:
        FALLAS.append(msg)
    return bool(cond)


def leer(nombre):
    with open(os.path.join(WF, nombre), encoding="utf-8") as fh:
        return fh.read()


def correr(casos):
    """[{nombre, archivo, args, respuestas}] → {nombre: {retorno | error, llamadas[{label, prompt}]}} (una sola pasada de node)."""
    tmp = tempfile.mkdtemp(prefix="wf3d_")
    try:
        with open(os.path.join(tmp, "arnes.js"), "w", encoding="utf-8") as fh:
            fh.write(ARNES)
        with open(os.path.join(tmp, "casos.json"), "w", encoding="utf-8") as fh:
            json.dump([dict(c, archivo=os.path.join(WF, c["archivo"])) for c in casos], fh, ensure_ascii=False)
        r = subprocess.run(["node", os.path.join(tmp, "arnes.js"), os.path.join(tmp, "casos.json"), os.path.join(tmp, "salida.json")],
                           capture_output=True, text=True)
        if r.returncode:
            raise RuntimeError("el arnés de node falló: %s" % (r.stderr or r.stdout)[-800:])
        with open(os.path.join(tmp, "salida.json"), encoding="utf-8") as fh:
            return json.load(fh)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


# ---------- respuestas simuladas ----------
GUION = {"archivo": T + "/guion.json", "gate": "ok", "fallas": [], "escenas": 8, "estimado_s": 50.0, "briefs": [], "tipos_usados": [],
         "storyboard": T + "/storyboard/hoja_9x16.jpg", "aplicadas": []}
GUION_MAL = dict(GUION, gate="falla", fallas=["C3D7 escena 3: 9.4 s sin nada nuevo en pantalla"])
FALTA_3C14 = {"escena": 2, "regla": "3C14", "gravedad": "mejora", "que": "el evento de la escena 2 no suena", "arreglo": "aplicar --escena 2 --elemento eventos:0 --set sfx=grave", "probado": False}
PUNTAJES = {k: 4 for k in ("gancho", "claridad", "concordancia", "ritmo", "promesa", "cierre")}


def direccion(estilo="noche"):
    return {"archivo": T + "/direccion.json", "idea_visual": "una grieta cruza el país", "criterio": "lugar", "mundos": [{"id": "pais", "escala": "pais"}],
            "estilo": {"id": estilo, "razon": "lo que se enciende", "confianza": "alta"}, "protagonista": "falla",
            "frases": [{"frase": "Guatemala tembló.", "verbo": "romper"}], "briefs": []}


def critica(regla="3C14"):
    return {"archivo": T + "/critica.json", "vuelta": 1, "veredicto": "pasa", "puntajes": PUNTAJES, "faltas": [dict(FALTA_3C14, regla=regla)]}


R3D = {
    "direccion": direccion(),
    "ganchos": {"archivo": T + "/ganchos.json", "gate": "ok", "fallas": [],
                "candidatos": [{"id": "g%d" % i, "familia": f, "titular": "Titular %d" % i, "voz": "Guatemala tembló %d." % i}
                               for i, f in enumerate(("ruptura", "caida", "revelacion", "escala", "contraste"), 1)]},
    "seleccion-1": {"archivo": T + "/seleccion.json", "ganador": "g1", "segundo": "g2", "puntajes": {}, "por_que": "frena el dedo", "faltas": []},
    "guion": GUION,
    "critica-1": critica(),
    "cierres": {"archivo": T + "/cierres.json", "candidatos": [{"id": "c%d" % i, "forma": "consecuencia", "final": "Final %d." % i} for i in range(1, 6)],
                "elegibles": ["c%d" % i for i in range(1, 6)]},
    "antes-de-la-voz": GUION,
}
A3D = {"trabajo": T, "tema": "Prueba del Workflow", "sin_referencia": True}

TX = "sesiones/video3d-prueba-nx"
GUION_NX = {"archivo": TX + "/guion.json", "gate": "ok", "fallas": [], "escenas": 6, "estimado_s": 50.0, "storyboard": TX + "/storyboard/hoja_9x16.jpg",
            "briefs": [], "cabe": True, "ganchos": [{"id": "g%d" % i, "familia": "f%d" % i, "titular": "T%d" % i, "voz": "V%d." % i} for i in range(1, 6)],
            "recomendado": "g1", "gancho_del_guion": "g1", "cierres": [{"id": "c%d" % i, "forma": "consecuencia", "final": "F%d." % i} for i in range(1, 6)]}
RNX = {"guion-express": GUION_NX,
       "critica-express": {"archivo": TX + "/critica.json", "veredicto": "pasa", "puntajes": PUNTAJES, "faltas": [], "gancho_recomendado": "g2"},
       "antes-de-la-voz": GUION_NX}
ANX = {"trabajo": TX, "tema": "Sismo de prueba", "plantilla": "sismo", "sin_verificar": True}


def marcador(v):
    return isinstance(v, str) and re.fullmatch(r"<[^<>]+>", v) is not None


def args_del_error(error):
    """Los args que el error de una fase rechazada deja listos para copiar («… args = {…} (lo anterior sale de la caché…»)."""
    m = re.search(r"REANUDAR \(m589\).*?args = (\{.*\}) \(lo anterior", error or "", re.S)
    return json.loads(m.group(1)) if m else None


def prefijo_igual(a, b, n):
    """¿Las primeras n llamadas de dos corridas llevan la misma etiqueta y la MISMA directiva? (lo que saldría de la caché)"""
    return len(a) >= n and len(b) >= n and all(a[i]["label"] == b[i]["label"] and a[i]["prompt"] == b[i]["prompt"] for i in range(n))


def main():
    verboso = "-v" in sys.argv
    # ── primera pasada: lo que no depende de otra corrida ──
    R = correr([
        {"nombre": "gancho", "archivo": "video3d.js", "args": A3D, "respuestas": R3D},
        {"nombre": "cierre", "archivo": "video3d.js", "args": dict(A3D, gancho="g2"), "respuestas": R3D},
        {"nombre": "guion-rechazado", "archivo": "video3d.js", "args": dict(A3D, gancho="g2"), "respuestas": dict(R3D, guion=GUION_MAL)},
        {"nombre": "reintento-sin-etiqueta", "archivo": "video3d.js", "args": dict(A3D, reintento=1), "respuestas": R3D},
        {"nombre": "reintento-que-no-toca", "archivo": "video3d.js", "args": dict(A3D, gancho="g2", reintento=2, reintento_en="no-existe"), "respuestas": R3D},
        {"nombre": "reintento-por-fase", "archivo": "video3d.js", "args": dict(A3D, gancho="g2", reintento=1, reintento_en="Crítica"), "respuestas": R3D},
        {"nombre": "3c15", "archivo": "video3d.js", "args": dict(A3D, gancho="g2"), "respuestas": dict(R3D, **{"critica-1": critica("3C15")})},
        {"nombre": "faltan-guion", "archivo": "video3d.js", "args": dict(A3D, gancho="g2"),
         "respuestas": dict(R3D, guion=dict(GUION_MAL, faltan_datos=["1541 · escena 2"]))},
        {"nombre": "faltan-antes-voz", "archivo": "video3d.js", "args": dict(A3D, gancho="g2", cierre="c3"),
         "respuestas": dict(R3D, **{"antes-de-la-voz": dict(GUION_MAL, faltan_datos=["1541 · escena 2"])})},
        {"nombre": "plano", "archivo": "video3d.js", "args": A3D, "respuestas": dict(R3D, direccion=direccion("plano"))},
        {"nombre": "nx-parada", "archivo": "express.js", "args": ANX, "respuestas": RNX},
        {"nombre": "nx-rechazado", "archivo": "express.js", "args": ANX, "respuestas": dict(RNX, **{"guion-express": dict(GUION_NX, gate="falla", fallas=["NX7 62 s"])})},
    ])
    if verboso:
        for k, v in R.items():
            print(k, "→", (v.get("retorno") or {}).get("veredicto") or (v.get("error") or "")[:160], "·", [c["label"] for c in v["llamadas"]])

    # reanudar · elegir_gancho
    g = R["gancho"]
    rg = (g.get("retorno") or {})
    ok(rg.get("veredicto") == "elegir_gancho" and [c["label"] for c in g["llamadas"]] == ["direccion", "ganchos", "seleccion-1"],
       "video3d.js para en elegir_gancho tras dirección, ganchos y selección: %s" % (rg.get("veredicto") or g.get("error")))
    rea = rg.get("reanudar") or {}
    ok({k: rea.get(k) for k in A3D} == A3D and marcador(rea.get("gancho")), "elegir_gancho trae `reanudar` con los args de la corrida y el marcador en gancho: %s" % rea)
    ok("capas_plano" not in rg and "pistas" not in rea, "sin el estilo plano no se pregunta por las capas: %s" % rg.get("capas_plano"))

    # reanudar · elegir_cierre (y la caché: las directivas anteriores no cambian al sumar el gancho)
    c = R["cierre"]
    rc = c.get("retorno") or {}
    ok(rc.get("veredicto") == "elegir_cierre" and len(rc.get("cierres") or []) == 5, "con el gancho elegido llega a elegir_cierre con 5 cierres: %s" % (rc.get("veredicto") or c.get("error")))
    ok(prefijo_igual(g["llamadas"], c["llamadas"], 3), "al reanudar con args.gancho, las directivas de dirección, ganchos y selección son las mismas (caché)")
    reac = rc.get("reanudar") or {}
    ok(reac.get("gancho") == "g2" and marcador(reac.get("cierre")) and all(reac.get(k) == v for k, v in A3D.items()),
       "elegir_cierre trae `reanudar` con todo lo ya dado (gancho incluido) y el marcador en cierre: %s" % reac)
    ok(set(rc.get("reanudar_opcional") or {}) == {"mejoras_aprobadas", "correcciones_texto"} and "mejoras_aprobadas" not in reac,
       "lo opcional (mejoras_aprobadas, correcciones_texto) va aparte, en reanudar_opcional: %s" % rc.get("reanudar_opcional"))
    ok([m.get("regla") for m in rc.get("mejoras") or []] == ["3C14"], "la falta 3C14 del crítico pasa el esquema y vuelve en `mejoras`: %s" % rc.get("mejoras"))
    crit = next((x["prompt"] for x in c["llamadas"] if x["label"] == "critica-1"), "")
    ok("video3d.py efectos " + T in crit and "3C14" in crit and T + "/storyboard_4x5/hoja_4x5.jpg" in crit, "m615: la directiva del crítico pide `video3d.py efectos`, la hoja 4:5 y la regla 3C14")
    ok("REINTENTO" not in "".join(x["prompt"] for x in c["llamadas"]), "sin args.reintento ninguna directiva lleva «REINTENTO»")

    # 3C15 no existe: el esquema lo rechaza
    ok("ESQUEMA" in (R["3c15"].get("error") or "") and "3C15" in R["3c15"]["error"], "el esquema de la crítica rechaza la regla 3C15: %s" % (R["3c15"].get("error") or R["3c15"].get("retorno", {}).get("veredicto")))

    # reintento · la fase rechazada dice cómo forzarla
    f = R["guion-rechazado"]
    ok("Guion rechazado tras 2 reparaciones" in (f.get("error") or "") and [x["label"] for x in f["llamadas"]][-3:] == ["guion"] * 3,
       "un guion que no pasa agota 2 reparaciones y falla: %s" % (f.get("error") or "")[:200])
    args_r = args_del_error(f.get("error"))
    ok(args_r and args_r.get("reintento") == {"guion": 1} and args_r.get("gancho") == "g2" and all(args_r.get(k) == v for k, v in A3D.items()),
       "el error trae los args listos para reanudar con reintento {guion: 1}: %s" % args_r)
    ok("reintento_en" in (R["reintento-sin-etiqueta"].get("error") or ""), "negativo: args.reintento sin etiqueta falla y lo dice: %s" % R["reintento-sin-etiqueta"].get("error"))
    nt = R["reintento-que-no-toca"].get("retorno") or {}
    ok(any("no tocó ninguna llamada" in a and "no-existe" in a for a in nt.get("avisos") or []), "negativo: un reintento cuya etiqueta no existe sale en avisos: %s" % nt.get("avisos"))
    ok((nt.get("reanudar") or {}).get("reintento") == {"no-existe": 2} and "reintento_en" not in (nt.get("reanudar") or {}), "los reintentos viajan en `reanudar` (como {etiqueta: N}): %s" % nt.get("reanudar"))
    pf = R["reintento-por-fase"]
    con = [x["label"] for x in pf["llamadas"] if "REINTENTO 1" in x["prompt"]]
    ok(con == ["critica-1"], "reintento_en: «Crítica» (la fase, con tilde) toca solo la llamada del crítico: %s" % con)
    ok(prefijo_igual(c["llamadas"], pf["llamadas"], 4), "con el reintento del crítico, las cuatro llamadas anteriores no cambian (caché)")

    # faltan_datos: en el primer guion pide args.datos; antes de la voz, un reintento de esa fase (otro args.datos rehacía el guion)
    fg = R["faltan-guion"].get("retorno") or {}
    ok(fg.get("veredicto") == "faltan_datos" and marcador((fg.get("reanudar") or {}).get("datos")) and "reintento" not in (fg.get("reanudar") or {}),
       "faltan_datos en el primer guion: reanudar pide args.datos: %s" % fg.get("reanudar"))
    fv = R["faltan-antes-voz"].get("retorno") or {}
    ok(fv.get("veredicto") == "faltan_datos" and (fv.get("reanudar") or {}).get("reintento") == {"antes-de-la-voz": 1} and "datos" not in (fv.get("reanudar") or {}),
       "faltan_datos antes de la voz: reanudar trae el reintento de esa fase y no args.datos: %s" % fv.get("reanudar"))

    # capas del estilo plano (m594)
    pl = R["plano"].get("retorno") or {}
    ok(pl.get("veredicto") == "elegir_gancho" and "plano" in str(pl.get("capas_plano")) and marcador((pl.get("reanudar") or {}).get("pistas")),
       "con el estilo plano, elegir_gancho trae capas_plano y el marcador en reanudar.pistas: %s" % pl.get("reanudar"))

    # express
    nx = R["nx-parada"]
    rn = nx.get("retorno") or {}
    ok(rn.get("veredicto") == "elegir_gancho_y_cierre" and marcador((rn.get("reanudar") or {}).get("gancho")) and marcador((rn.get("reanudar") or {}).get("cierre"))
       and all((rn.get("reanudar") or {}).get(k) == v for k, v in ANX.items()), "express.js: la parada trae `reanudar` con los dos marcadores: %s" % (rn.get("reanudar") or nx.get("error")))
    critnx = next((x["prompt"] for x in nx["llamadas"] if x["label"] == "critica-express"), "")
    ok("video3d.py efectos " + TX in critnx and "3C14" in critnx, "express.js: el crítico recibe `video3d.py efectos` y la regla 3C14")
    args_nx = args_del_error(R["nx-rechazado"].get("error"))
    ok(args_nx and args_nx.get("reintento") == {"guion-express": 1}, "express.js: el guion rechazado deja los args con su reintento: %s" % (args_nx or R["nx-rechazado"].get("error")))

    # ── segunda pasada: reanudar con lo que devolvió la primera ──
    sin_llenar = dict(reac)
    con_cierre = dict(reac, cierre="c3", mejoras_aprobadas=True)
    nx_elegido = dict(rn.get("reanudar") or ANX, gancho="g3", cierre="c2")
    R2 = correr([
        {"nombre": "sin-llenar", "archivo": "video3d.js", "args": sin_llenar, "respuestas": R3D},
        {"nombre": "antes-de-la-voz", "archivo": "video3d.js", "args": con_cierre, "respuestas": R3D},
        {"nombre": "guion-forzado", "archivo": "video3d.js", "args": args_r or {}, "respuestas": R3D},
        {"nombre": "nx-voz", "archivo": "express.js", "args": nx_elegido, "respuestas": RNX},
        {"nombre": "nx-sin-llenar", "archivo": "express.js", "args": rn.get("reanudar") or {}, "respuestas": RNX},
    ])
    ok("marcador" in (R2["sin-llenar"].get("error") or "") and "args.cierre" in R2["sin-llenar"]["error"] and not R2["sin-llenar"]["llamadas"],
       "negativo: copiar `reanudar` sin llenar el marcador falla antes de lanzar un agente: %s" % (R2["sin-llenar"].get("error") or R2["sin-llenar"].get("retorno", {}).get("veredicto")))
    ok("marcador" in (R2["nx-sin-llenar"].get("error") or ""), "express.js: negativo, `reanudar` sin llenar falla: %s" % R2["nx-sin-llenar"].get("error"))
    v = R2["antes-de-la-voz"]
    rv = v.get("retorno") or {}
    ok(rv.get("veredicto") == "listo_para_voz" and rv.get("cierre") == "c3" and rv.get("mejoras_aplicadas") == 1,
       "con el cierre y las mejoras, la fase «Antes de la voz» devuelve listo_para_voz: %s" % (rv or v.get("error")))
    n = len(c["llamadas"])
    ok(prefijo_igual(c["llamadas"], v["llamadas"], n) and [x["label"] for x in v["llamadas"]][n:] == ["antes-de-la-voz"],
       "al reanudar con `reanudar` + cierre, las %d directivas anteriores no cambian y solo corre «antes-de-la-voz»: %s" % (n, [x["label"] for x in v["llamadas"]]))
    pv = v["llamadas"][-1]["prompt"] if v["llamadas"] else ""
    ok("candidato c3" in pv and '"regla":"3C14"' in pv, "la directiva de antes de la voz lleva el cierre elegido y la mejora aprobada")
    gf = R2["guion-forzado"]
    ok((gf.get("retorno") or {}).get("veredicto") == "elegir_cierre", "con el reintento, el guion corre de nuevo y la corrida sigue: %s" % ((gf.get("retorno") or {}).get("veredicto") or gf.get("error")))
    con = [x["label"] for x in gf["llamadas"] if "REINTENTO 1" in x["prompt"]]
    ok(con == ["guion"] and prefijo_igual(f["llamadas"], gf["llamadas"], 3), "el reintento cambia SOLO la directiva del guion; dirección, ganchos y selección quedan igual (caché): %s" % con)
    ok(((gf.get("retorno") or {}).get("reanudar") or {}).get("reintento") == {"guion": 1}, "el reintento sigue en el `reanudar` de la parada siguiente (quitarlo rehacía el guion)")
    nv = R2["nx-voz"]
    ok((nv.get("retorno") or {}).get("veredicto") == "listo_para_voz" and prefijo_igual(nx["llamadas"], nv["llamadas"], 2)
       and [x["label"] for x in nv["llamadas"]][2:] == ["antes-de-la-voz"], "express.js: con gancho y cierre elegidos solo corre «antes-de-la-voz» → listo_para_voz: %s"
       % ((nv.get("retorno") or {}).get("veredicto") or nv.get("error")))

    # ── el bloque común de solo núcleo y el bloque <reanudar> (estáticos) ──
    bloques = {}
    for nombre in ("video3d.js", "express.js"):
        src = leer(nombre)
        p = AW.partes(src)
        ok(p and p[1] == AW.bloque_fuente(True), "%s: el bloque común es el de solo núcleo (armar_workflows.SOLO_NUCLEO)" % nombre)
        ok(p and not re.search(r"\b(conMecanico|rechequear|cierreVer|FORMA_ITEM)\b", p[1]), "%s: el bloque común ya no copia la verificación mecánica ni el rechequeo" % nombre)
        ok(not re.search(r"^\s*rechequeo:", src, re.M), "%s: sin el esquema S.rechequeo de relleno" % nombre)
        m = re.search(r"^// <reanudar>.*?^// </reanudar>$", src, re.M | re.S)
        bloques[nombre] = m.group(0) if m else None
        ok(m, "%s: falta el bloque <reanudar>" % nombre)
        cuerpo = src[src.index(AW.FIN):].replace(bloques[nombre] or "", "")
        ok("agentRol(" not in cuerpo and "conReparacion(" not in cuerpo, "%s: fuera de los bloques, cada agente va por rol() y cada bucle por conRep() (si no, su reintento no existe)" % nombre)
        ok(len(re.findall(r"\breturn \{", cuerpo)) <= 2, "%s: todo retorno del Workflow pasa por cerrar()" % nombre)
    ok(bloques["video3d.js"] and bloques["video3d.js"] == bloques["express.js"], "el bloque <reanudar> es idéntico en video3d.js y express.js")
    p = AW.partes(leer("hilo.js"))
    ok(p and p[1] == AW.bloque_fuente(False) and "rechequear" in p[1], "hilo.js conserva el bloque común entero (con la verificación y el rechequeo)")
    ok(AW.bloque_de("video3d.js") != AW.bloque_de("hilo.js") and AW.bloque_de("historia.js") == AW.bloque_fuente(False), "bloque_de: núcleo solo para los de SOLO_NUCLEO")

    for x in FALLAS:
        print("FALLA", x)
    print("video3d_workflow: %s" % ("ok" if not FALLAS else "%d falla(s)" % len(FALLAS)))
    return 1 if FALLAS else 0


if __name__ == "__main__":
    sys.exit(main())
