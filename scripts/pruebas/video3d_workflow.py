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
  3C14 (m615)       el esquema de la crítica admite 3C14 (y 3C15, m922) y rechaza 3C16; el crítico recibe `video3d.py efectos` y la hoja 4:5
  capas (m594)      con el estilo plano, elegir_gancho trae `capas_plano` y el marcador en reanudar.pistas
  por modo (m585)   cada directiva del director nombra SOLO los archivos de su modo y pide el digesto de ese modo; ninguna manda
                    leer flujo-video3d.md; la saga llega por args.modo como guía (no como pedido del usuario); el crítico pide
                    `digesto --para critico`; negativo: args.modo que no es una saga
  dentro (m583)     tres paradas que no son del usuario se resuelven dentro, cada una con (a) el camino que se resuelve, (b) el
                    tope agotado, que devuelve la parada de siempre, y (c) al reanudar, las directivas anteriores no cambian:
                    faltan_datos (un verificador suma lo que falta y el guion se repite; sin web no hay verificador),
                    construir (una vuelta más del constructor) y corregir con arreglos ya probados (se aplican; lo que el
                    guion no acepta va a `mejoras`)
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
       # m588: ganchos y cierres, cada uno de su director, en paralelo con el crítico
       "ganchos-express": {"archivo": TX + "/ganchos.json", "gate": "ok", "fallas": [], "ganchos": GUION_NX["ganchos"], "recomendado": "g1"},
       "cierres-express": {"archivo": TX + "/cierres.json", "cierres": GUION_NX["cierres"], "elegibles": ["c%d" % i for i in range(1, 6)]},
       "critica-express": {"archivo": TX + "/critica.json", "veredicto": "pasa", "puntajes": PUNTAJES, "faltas": [], "gancho_recomendado": "g2"},
       "antes-de-la-voz": GUION_NX}
ANX = {"trabajo": TX, "tema": "Sismo de prueba", "plantilla": "sismo", "sin_verificar": True}


# m583: lo que devuelven los agentes en los tres caminos que ahora se resuelven dentro del Workflow
GUION_FALTA = dict(GUION_MAL, faltan_datos=["1541 · escena 2"], archivo_datos=T + "/faltan.json")
VERIF_OK = {"archivo": T + "/verificacion_faltantes.json", "sumadas": ["1541 · anio-1541"], "sin_verificar": []}
VERIF_PARCIAL = {"archivo": T + "/verificacion_faltantes.json", "sumadas": [], "sin_verificar": ["1541 · ninguna fuente trae el año"]}
BRIEF = {"id": "b1", "mundo": "finca", "clase": "pieza", "escala": "esquema", "que_se_ve": "una ladera", "frase": "La ladera cedió."}
GUION_M3D = dict(GUION, gate="falla", fallas=["M3D16 tramo finca: el cuadro va vacío (18 %)"], briefs=[BRIEF])
MOD_OK = {"tipo": "laderax", "clase": "pieza", "check": "ok", "registrado": True, "reutilizado": False, "ejemplo": {"id": "ladera", "tipo": "laderax"}}
MOD_MAL = {"tipo": "laderax", "clase": "pieza", "check": "falla", "registrado": False, "reutilizado": False, "fallas": ["la hoja sale vacía"]}


def falta_bloquea(n, probado=True):
    f = {"escena": n, "regla": "3C2", "gravedad": "bloquea", "que": "la escena %d no muestra lo que dice" % n, "arreglo": "aplicar --escena %d --elemento camara:0 --set azimut=20" % n}
    if probado is not None:
        f["probado"] = probado
    return f


def critica_corregir(vuelta, faltas):
    return {"archivo": T + "/critica.json", "vuelta": vuelta, "veredicto": "corregir", "puntajes": PUNTAJES, "faltas": faltas}


def critica_escenas(detalle, vida):
    """Una crítica que APRUEBA y puntúa un mundo de cerca (con lo que le falta): lo que dispara, o no, la fase Enriquecer."""
    return dict(critica(), escenas=[{"mundo": "finca", "detalle": detalle, "vida": vida, "realismo": 4, "claridad": 4, "que_falta": "más gente trabajando y que la despulpadora se mueva"}])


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
        {"nombre": "3c16", "archivo": "video3d.js", "args": dict(A3D, gancho="g2"), "respuestas": dict(R3D, **{"critica-1": critica("3C16")})},
        {"nombre": "faltan-guion", "archivo": "video3d.js", "args": dict(A3D, gancho="g2"),
         "respuestas": dict(R3D, guion=dict(GUION_MAL, faltan_datos=["1541 · escena 2"]))},
        {"nombre": "faltan-antes-voz", "archivo": "video3d.js", "args": dict(A3D, gancho="g2", cierre="c3"),
         "respuestas": dict(R3D, **{"antes-de-la-voz": dict(GUION_MAL, faltan_datos=["1541 · escena 2"])})},
        {"nombre": "plano", "archivo": "video3d.js", "args": A3D, "respuestas": dict(R3D, direccion=direccion("plano"))},
        # m585: la saga llega por args.modo (o por un angulo antiguo «MODO relieve…»); negativo: un modo que no es una saga
        {"nombre": "saga", "archivo": "video3d.js", "args": dict(A3D, gancho="g2", modo="pueblo"), "respuestas": R3D},
        {"nombre": "saga-angulo", "archivo": "video3d.js", "args": dict(A3D, angulo="MODO relieve: lee la guía y forma.json"), "respuestas": R3D},
        {"nombre": "saga-mala", "archivo": "video3d.js", "args": dict(A3D, modo="noticiero"), "respuestas": R3D},
        # /noticia-express A MEDIDA (usuario, 2026-12-14): video3d.js acepta modo express: ≤ 3 mundos, una sola parada, sin promesa
        {"nombre": "nx-medida", "archivo": "video3d.js", "args": dict(A3D, modo="express"), "respuestas": R3D},
        {"nombre": "nx-medida-promesa", "archivo": "video3d.js", "args": dict(A3D, modo="express"),
         "respuestas": dict(R3D, **{"critica-1": dict(critica(), puntajes=dict(PUNTAJES, promesa=1), faltas=[])})},
        {"nombre": "normal-promesa", "archivo": "video3d.js", "args": dict(A3D, gancho="g2"),
         "respuestas": dict(R3D, **{"critica-1": dict(critica(), puntajes=dict(PUNTAJES, promesa=1), faltas=[])})},
        {"nombre": "nx-medida-serie", "archivo": "video3d.js", "args": dict(A3D, modo="express", serie={"slug": "s", "parte": 1, "de": 2}), "respuestas": R3D},
        # m583 · faltan_datos: se resuelve dentro · lo no verificado no entra · tope agotado · sin web no hay verificador
        {"nombre": "datos-dentro", "archivo": "video3d.js", "args": dict(A3D, gancho="g2"),
         "respuestas": dict(R3D, guion=GUION_FALTA, **{"verificador-faltantes": VERIF_OK, "guion-datos": GUION})},
        {"nombre": "datos-parcial", "archivo": "video3d.js", "args": dict(A3D, gancho="g2"),
         "respuestas": dict(R3D, guion=GUION_FALTA, **{"verificador-faltantes": VERIF_PARCIAL, "guion-datos": GUION})},
        {"nombre": "datos-agotado", "archivo": "video3d.js", "args": dict(A3D, gancho="g2"),
         "respuestas": dict(R3D, guion=GUION_FALTA, **{"verificador-faltantes": VERIF_OK, "guion-datos": GUION_FALTA})},
        {"nombre": "datos-sin-web", "archivo": "video3d.js", "args": dict(A3D, gancho="g2", sin_web=True),
         "respuestas": dict(R3D, guion=GUION_FALTA, **{"verificador-faltantes": VERIF_OK, "guion-datos": GUION})},
        {"nombre": "datos-antes-voz", "archivo": "video3d.js", "args": dict(A3D, gancho="g2", cierre="c3"),
         "respuestas": dict(R3D, **{"antes-de-la-voz": GUION_FALTA, "verificador-faltantes-antes-de-la-voz": VERIF_OK, "antes-de-la-voz-datos": GUION})},
        # m583 · construir: una vuelta más del constructor dentro · el constructor no entrega a la primera · tope agotado
        {"nombre": "construir-dentro", "archivo": "video3d.js", "args": dict(A3D, gancho="g2"),
         "respuestas": dict(R3D, guion=GUION_M3D, **{"constructor-b1": MOD_OK, "guion-construido": GUION_M3D, "guion-construido-2": GUION})},
        {"nombre": "construir-reintenta", "archivo": "video3d.js", "args": dict(A3D, gancho="g2"),
         "respuestas": dict(R3D, guion=GUION_M3D, **{"constructor-b1": [MOD_MAL, MOD_OK], "guion-construido-2": GUION})},
        {"nombre": "construir-agotado", "archivo": "video3d.js", "args": dict(A3D, gancho="g2"),
         "respuestas": dict(R3D, guion=GUION_M3D, **{"constructor-b1": MOD_OK, "guion-construido": GUION_M3D, "guion-construido-2": GUION_M3D})},
        # m583 · corregir: la última crítica solo bloquea con arreglos probados · uno no entra · uno sin probar · el gate los rechaza
        {"nombre": "probados-dentro", "archivo": "video3d.js", "args": dict(A3D, gancho="g2"),
         "respuestas": dict(R3D, **{"critica-1": critica_corregir(1, [falta_bloquea(2)]), "correccion-1": GUION, "critica-2": critica_corregir(2, [falta_bloquea(3), falta_bloquea(5)]),
                                    "arreglos-probados": dict(GUION, aplicadas=[3, 5], sin_aplicar=[])})},
        {"nombre": "probados-parcial", "archivo": "video3d.js", "args": dict(A3D, gancho="g2"),
         "respuestas": dict(R3D, **{"critica-1": critica_corregir(1, [falta_bloquea(2)]), "correccion-1": GUION, "critica-2": critica_corregir(2, [falta_bloquea(3), falta_bloquea(5)]),
                                    "arreglos-probados": dict(GUION, aplicadas=[3], sin_aplicar=[2], fallas=["SIN APLICAR: el arreglo de la escena 5 rompe M3D4"])})},
        {"nombre": "probados-sin-probar", "archivo": "video3d.js", "args": dict(A3D, gancho="g2"),
         "respuestas": dict(R3D, **{"critica-1": critica_corregir(1, [falta_bloquea(2)]), "correccion-1": GUION, "critica-2": critica_corregir(2, [falta_bloquea(3), falta_bloquea(5, None)]),
                                    "arreglos-probados": GUION})},
        {"nombre": "probados-rechazados", "archivo": "video3d.js", "args": dict(A3D, gancho="g2"),
         "respuestas": dict(R3D, **{"critica-1": critica_corregir(1, [falta_bloquea(2)]), "correccion-1": GUION, "critica-2": critica_corregir(2, [falta_bloquea(3)]),
                                    "arreglos-probados": GUION_MAL})},
        # Enriquecer (el estándar de lo 3D, 2026-12-12): aprobado con margen → una pasada más · sin margen, no · saltada · si falla, sigue
        {"nombre": "enriquecer", "archivo": "video3d.js", "args": dict(A3D, gancho="g2"),
         "respuestas": dict(R3D, **{"critica-1": critica_escenas(4, 4), "enriquecer": dict(GUION, aplicadas=[3])})},
        {"nombre": "enriquecer-construye", "archivo": "video3d.js", "args": dict(A3D, gancho="g2"),
         "respuestas": dict(R3D, **{"critica-1": critica_escenas(4, 5), "enriquecer": dict(GUION, briefs=[BRIEF]), "constructor-b1": MOD_OK, "enriquecer-construido": dict(GUION, aplicadas=[2, 3])})},
        {"nombre": "enriquecer-sin-margen", "archivo": "video3d.js", "args": dict(A3D, gancho="g2"), "respuestas": dict(R3D, **{"critica-1": critica_escenas(5, 5)})},
        {"nombre": "enriquecer-saltado", "archivo": "video3d.js", "args": dict(A3D, gancho="g2", sin_enriquecer=True), "respuestas": dict(R3D, **{"critica-1": critica_escenas(4, 4)})},
        {"nombre": "enriquecer-falla", "archivo": "video3d.js", "args": dict(A3D, gancho="g2"),
         "respuestas": dict(R3D, **{"critica-1": critica_escenas(4, 4), "enriquecer": GUION_MAL})},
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
    ok(set(rc.get("reanudar_opcional") or {}) == {"mejoras_aprobadas", "correcciones_texto", "previa"} and "mejoras_aprobadas" not in reac,
       "lo opcional (mejoras_aprobadas, correcciones_texto) va aparte, en reanudar_opcional: %s" % rc.get("reanudar_opcional"))
    ok([m.get("regla") for m in rc.get("mejoras") or []] == ["3C14"], "la falta 3C14 del crítico pasa el esquema y vuelve en `mejoras`: %s" % rc.get("mejoras"))
    crit = next((x["prompt"] for x in c["llamadas"] if x["label"] == "critica-1"), "")
    ok("video3d.py efectos " + T in crit and "3C14" in crit and T + "/storyboard_4x5/hoja_4x5.jpg" in crit, "m615: la directiva del crítico pide `video3d.py efectos`, la hoja 4:5 y la regla 3C14")
    ok("REINTENTO" not in "".join(x["prompt"] for x in c["llamadas"]), "sin args.reintento ninguna directiva lleva «REINTENTO»")

    # Enriquecer: aprobado con margen → el director lo sube (y el constructor, si pide briefs); sin margen o saltado, no;
    # si el gate no queda en 0, el video sigue con el guion aprobado
    lab = lambda n: [x["label"] for x in R[n]["llamadas"]]
    ver = lambda n: (R[n].get("retorno") or {}).get("veredicto") or (R[n].get("error") or "")[:200]
    e = R["enriquecer"]
    ok(ver("enriquecer") == "elegir_cierre" and lab("enriquecer").count("enriquecer") == 1 and lab("enriquecer").index("enriquecer") == lab("enriquecer").index("critica-1") + 1,
       "Enriquecer: tras una crítica que aprueba con margen, una pasada del director antes de los cierres: %s · %s" % (ver("enriquecer"), lab("enriquecer")))
    pe = next((x["prompt"] for x in e["llamadas"] if x["label"] == "enriquecer"), "")
    ok("MODO ENRIQUECER" in pe and "guion.antes_de_enriquecer.json" in pe and "más gente trabajando" in pe and "C3D25" in pe and "SIN cambiar una palabra de la voz" in pe,
       "Enriquecer: la directiva guarda la copia, trae lo que el crítico dijo que falta y no toca la voz")
    ok(ver("enriquecer-construye") == "elegir_cierre" and lab("enriquecer-construye")[lab("enriquecer-construye").index("enriquecer"):][:3] == ["enriquecer", "constructor-b1", "enriquecer-construido"],
       "Enriquecer: con briefs, el constructor construye y el director lo usa: %s · %s" % (ver("enriquecer-construye"), lab("enriquecer-construye")))
    ok(ver("enriquecer-sin-margen") == "elegir_cierre" and "enriquecer" not in lab("enriquecer-sin-margen") and ver("enriquecer-saltado") == "elegir_cierre" and "enriquecer" not in lab("enriquecer-saltado"),
       "Enriquecer (negativo): con 5 en detalle y vida, o con args.sin_enriquecer, no corre: %s · %s" % (lab("enriquecer-sin-margen"), lab("enriquecer-saltado")))
    ok(ver("enriquecer-falla") == "elegir_cierre" and lab("enriquecer-falla").count("enriquecer") == 2 and "cierres" in lab("enriquecer-falla"),
       "Enriquecer (negativo): si el gate no queda en 0 tras una reparación, el video sigue con el guion aprobado: %s · %s" % (ver("enriquecer-falla"), lab("enriquecer-falla")))

    # 3C16 no existe: el esquema lo rechaza (3C15, el segundo golpe de la voz, sí: m922)
    ok("ESQUEMA" in (R["3c16"].get("error") or "") and "3C16" in R["3c16"]["error"], "el esquema de la crítica rechaza la regla 3C16: %s" % (R["3c16"].get("error") or R["3c16"].get("retorno", {}).get("veredicto")))
    ok("EL SEGUNDO GOLPE DE LA VOZ (3C15" in crit, "m922: la directiva del crítico pide la regla 3C15 (el segundo golpe de la voz)")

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

    # ── m585 · el director por modo ──
    de = {x["label"]: x for x in c["llamadas"]}
    for etiqueta, archivos, modo in (("direccion", "SOLO direccion.md y mundos.md", "direccion"), ("ganchos", "SOLO ganchos.md", "ganchos"),
                                     ("guion", "SOLO guion.md y mundos.md", "guion"), ("cierres", "SOLO cierres.md", "cierres")):
        pr = de.get(etiqueta, {}).get("prompt", "")
        ok("referencias/roles/video3d-director.md (el núcleo)" in pr and archivos in pr and ("--para director --modo %s " % modo) in pr,
           "m585: la directiva «%s» nombra el núcleo, %s y el digesto --modo %s: %s" % (etiqueta, archivos, modo, pr[:260]))
    todas = [x for k in R for x in R[k]["llamadas"] if x["agentType"] == "video3d-director"]
    ok(todas and all("--para director --modo " in x["prompt"] and "SOLO " in x["prompt"] for x in todas), "m585: TODA directiva del director pide el digesto de su modo y nombra solo sus archivos")
    ok(not any(re.search(r"\blee [^.]{0,120}referencias/flujo-video3d\.md", x["prompt"]) for k in R for x in R[k]["llamadas"]),
       "m585: ninguna directiva manda leer referencias/flujo-video3d.md")
    ok(not any(re.search(r"video3d\.py digesto \S+(?! --(para|ficha|lugares))\s*[(:]", x["prompt"]) for k in R for x in R[k]["llamadas"]),
       "m585: nadie pide ya el digesto entero (siempre --para, --ficha o --lugares)")
    ok("--para critico" in de.get("seleccion-1", {}).get("prompt", ""), "m585: la selección lee el digesto del crítico (--para critico)")
    ok("GUÍA DE SAGA" not in de["guion"]["prompt"] and "«MODO DE SAGA»" in de["guion"]["prompt"], "m585: sin args.modo, la directiva manda a mirar la primera línea del digesto («MODO DE SAGA»)")
    sg = {x["label"]: x["prompt"] for x in R["saga"]["llamadas"]}
    ok(all("pueblo.md" in sg.get(k, "") and "GUÍA DE SAGA «pueblo»" in sg.get(k, "") and "no un pedido del usuario" in sg.get(k, "") and "PEDIDOS DEL USUARIO" not in sg.get(k, "")
           for k in ("direccion", "ganchos", "guion", "cierres")), "m585: con args.modo = pueblo cada directiva del director nombra pueblo.md como guía de saga, no como pedido del usuario")
    ok("relieve.md" in (R["saga-angulo"]["llamadas"] or [{}])[0].get("prompt", ""), "m585: un angulo antiguo «MODO relieve…» se sigue entendiendo como la saga")
    ok("args.modo" in (R["saga-mala"].get("error") or "") and not R["saga-mala"]["llamadas"], "m585 negativo: un args.modo que no existe falla antes de lanzar un agente: %s" % (R["saga-mala"].get("error") or R["saga-mala"].get("retorno")))
    # ── /noticia-express a medida ──
    nm = R["nx-medida"]
    rm = nm.get("retorno") or {}
    pm = {x["label"]: x["prompt"] for x in nm["llamadas"]}
    ok(rm.get("veredicto") == "elegir_gancho_y_cierre" and rm.get("una_parada") is True and len(rm.get("ganchos") or rm.get("candidatos") or []) >= 0,
       "express a medida: video3d.js acepta modo express y para UNA sola vez (elegir_gancho_y_cierre): %s" % (rm.get("veredicto") or nm.get("error")))
    ok("A LO MÁS 3" in pm.get("direccion", "") and "TANTOS COMO LA HISTORIA NECESITE" not in pm.get("direccion", ""),
       "express a medida: la Dirección pide a lo más 3 mundos (NX8), no «tantos como la historia necesite»")
    ok(all("express.md" in pm.get(k, "") and "NOTICIA EXPRESS A MEDIDA" in pm.get(k, "") and "SIN promesa" in pm.get(k, "") for k in ("direccion", "ganchos", "guion", "cierres")),
       "express a medida: cada directiva del director nombra express.md y las reglas de la noticia (42–57 s, sin promesa, NX)")
    ok("ES UNA NOTICIA EXPRESS A MEDIDA" in pm.get("critica-1", "") and "SÍ puedes pedir piezas" in pm.get("critica-1", ""),
       "express a medida: el crítico revisa lo de «Modo express» y puede pedir piezas (la vara de un 3D normal)")
    ok("TANTOS COMO LA HISTORIA NECESITE" in de.get("direccion", {}).get("prompt", "") and "NOTICIA EXPRESS" not in de.get("guion", {}).get("prompt", ""),
       "un /video-3d normal no cambia: tantos mundos como la historia necesite y sin reglas de noticia")
    ok((R["nx-medida-promesa"].get("retorno") or {}).get("veredicto") == "elegir_gancho_y_cierre" and [x["label"] for x in R["nx-medida-promesa"]["llamadas"]].count("critica-1") == 1,
       "express a medida: sin promesa, su puntaje no bloquea ni repite la crítica: %s" % ((R["nx-medida-promesa"].get("retorno") or {}).get("veredicto") or R["nx-medida-promesa"].get("error")))
    ok(any(x["label"].startswith("correccion") or x["label"] == "critica-2" for x in R["normal-promesa"]["llamadas"]) or R["normal-promesa"].get("error"),
       "negativo: en un /video-3d normal una promesa en 1 sí bloquea: %s" % [x["label"] for x in R["normal-promesa"]["llamadas"]])
    ok("serie" in (R["nx-medida-serie"].get("error") or "") and not R["nx-medida-serie"]["llamadas"], "negativo: modo express con serie falla antes de lanzar un agente")

    # ── m583 · faltan_datos se resuelve dentro ──
    dd = R["datos-dentro"]
    rd = dd.get("retorno") or {}
    ok(rd.get("veredicto") == "elegir_cierre" and [x["label"] for x in dd["llamadas"]] == ["direccion", "ganchos", "seleccion-1", "guion", "verificador-faltantes", "guion-datos", "critica-1", "cierres"],
       "m583: al guion le falta un dato → verificador → guion con los datos → sigue hasta elegir_cierre: %s · %s" % (rd.get("veredicto") or dd.get("error"), [x["label"] for x in dd["llamadas"]]))
    ver = next((x for x in dd["llamadas"] if x["label"] == "verificador-faltantes"), {})
    ok(ver.get("agentType") == "historia-verificador" and "1541 · escena 2" in ver.get("prompt", "") and ("datos %s --sumar %s/verificacion_faltantes.json" % (T, T)) in ver.get("prompt", "")
       and "LO QUE NO SE VERIFICA NO ENTRA" in ver.get("prompt", "") and (T + "/faltan.json") in ver.get("prompt", ""),
       "m583: el verificador recibe lo que falta, el archivo del director, la regla y el `datos --sumar`")
    gd = next((x["prompt"] for x in dd["llamadas"] if x["label"] == "guion-datos"), "")
    ok("DATOS VERIFICADOS DENTRO DEL WORKFLOW" in gd and "1541 · anio-1541" in gd and "NO ENTRAN" not in gd, "m583: el guion se repite con lo que el verificador sumó")
    ok((rd.get("verificado_dentro") or {}).get("guion", {}).get("sumadas") == ["1541 · anio-1541"], "m583: el retorno dice qué se verificó dentro: %s" % rd.get("verificado_dentro"))
    ok(prefijo_igual(c["llamadas"], dd["llamadas"], 4), "m583: el camino que se resuelve dentro no cambia las directivas anteriores (dirección, ganchos, selección y el primer guion)")
    gp = next((x["prompt"] for x in R["datos-parcial"]["llamadas"] if x["label"] == "guion-datos"), "")
    ok("NO ENTRAN: 1541 · ninguna fuente trae el año" in gp and "H37" in gp and (R["datos-parcial"].get("retorno") or {}).get("veredicto") == "elegir_cierre",
       "m583: lo que no se verifica NO entra: el director reescribe la frase sin eso")
    da = R["datos-agotado"].get("retorno") or {}
    ok(da.get("veredicto") == "faltan_datos" and (da.get("reanudar") or {}).get("reintento") == {"guion-datos": 1} and "datos" not in (da.get("reanudar") or {})
       and [x["label"] for x in R["datos-agotado"]["llamadas"]].count("verificador-faltantes") == 1 and da.get("verificado_dentro"),
       "m583 tope: si tras UNA vuelta aún falta el dato, vuelve faltan_datos con el reintento de «guion-datos» (un solo verificador): %s" % (da.get("reanudar") or R["datos-agotado"].get("error")))
    dw = R["datos-sin-web"]
    ok((dw.get("retorno") or {}).get("veredicto") == "faltan_datos" and marcador(((dw.get("retorno") or {}).get("reanudar") or {}).get("datos"))
       and not any(x["label"].startswith("verificador") for x in dw["llamadas"]), "m583 negativo: sin web (args.sin_web) no se lanza el verificador y vuelve la parada de siempre")
    dv = R["datos-antes-voz"]
    ok((dv.get("retorno") or {}).get("veredicto") == "listo_para_voz" and [x["label"] for x in dv["llamadas"]][-3:] == ["antes-de-la-voz", "verificador-faltantes-antes-de-la-voz", "antes-de-la-voz-datos"],
       "m583: antes de la voz también se verifica dentro: %s" % ((dv.get("retorno") or {}).get("veredicto") or dv.get("error")))

    # ── m583 · construir: una vuelta más dentro ──
    cd = R["construir-dentro"]
    ok((cd.get("retorno") or {}).get("veredicto") == "elegir_cierre" and [x["label"] for x in cd["llamadas"]][3:8] == ["guion", "constructor-b1", "guion-construido", "constructor-b1", "guion-construido-2"],
       "m583: el guion sigue fallando solo por M3D → una vuelta más del constructor → pasa: %s · %s" % ((cd.get("retorno") or {}).get("veredicto") or cd.get("error"), [x["label"] for x in cd["llamadas"]]))
    cons = [x["prompt"] for x in cd["llamadas"] if x["label"] == "constructor-b1"]
    ok(len(cons) == 2 and cons[0] != cons[1] and "vuelta 2" in cons[1] and "M3D16" in cons[1], "m583: el segundo encargo al constructor es otro (dice la vuelta y las fallas M3D)")
    cr = R["construir-reintenta"]
    ok((cr.get("retorno") or {}).get("veredicto") == "elegir_cierre" and [x["label"] for x in cr["llamadas"]][3:7] == ["guion", "constructor-b1", "constructor-b1", "guion-construido-2"],
       "m583: si el constructor no entrega a la primera, tiene una vuelta más: %s" % [x["label"] for x in cr["llamadas"]])
    ca = R["construir-agotado"].get("retorno") or {}
    ok(ca.get("veredicto") == "construir" and marcador((ca.get("reanudar") or {}).get("pistas")) and len(ca.get("briefs") or []) == 1
       and [x["label"] for x in R["construir-agotado"]["llamadas"]].count("constructor-b1") == 2,
       "m583 tope: tras dos vueltas del constructor vuelve la parada `construir` de siempre: %s" % (ca.get("veredicto") or R["construir-agotado"].get("error")))
    ok(prefijo_igual(c["llamadas"], cd["llamadas"], 3), "m583: construir dentro no cambia las directivas anteriores")

    # ── m583 · corregir con arreglos ya probados ──
    pd = R["probados-dentro"]
    rp = pd.get("retorno") or {}
    ok(rp.get("veredicto") == "elegir_cierre" and rp.get("aprobado_por") == "arreglos_probados" and rp.get("correcciones_aprobadas") is False
       and [x["label"] for x in pd["llamadas"]][4:] == ["critica-1", "correccion-1", "critica-2", "arreglos-probados", "cierres"],
       "m583: la última crítica solo bloquea con arreglos probados → se aplican y sigue a los cierres: %s · %s" % (rp.get("veredicto") or pd.get("error"), [x["label"] for x in pd["llamadas"]]))
    ap = next((x["prompt"] for x in pd["llamadas"] if x["label"] == "arreglos-probados"), "")
    ok("TAL CUAL" in ap and '"escena":5' in ap and "sin_aplicar" in ap and "SOLO correccion.md" in ap, "m583: el director recibe los arreglos probados para aplicarlos tal cual")
    pp = R["probados-parcial"].get("retorno") or {}
    ok(pp.get("veredicto") == "elegir_cierre" and pp.get("arreglos_sin_aplicar") == 1 and [m.get("escena") for m in pp.get("mejoras") or []] == [5]
       and (pp.get("mejoras") or [{}])[0].get("gravedad") == "bloquea", "m583: el arreglo que el guion real no aceptó llega a la parada del cierre en `mejoras`: %s" % pp.get("mejoras"))
    ps = R["probados-sin-probar"]
    ok((ps.get("retorno") or {}).get("veredicto") == "corregir" and marcador(((ps.get("retorno") or {}).get("reanudar") or {}).get("correcciones_aprobadas"))
       and not any(x["label"] == "arreglos-probados" for x in ps["llamadas"]), "m583 negativo: con una falta que bloquea SIN probar, la parada `corregir` de siempre (no se aplica nada solo)")
    pr = R["probados-rechazados"]
    ok((pr.get("retorno") or {}).get("veredicto") == "corregir" and len((pr.get("retorno") or {}).get("faltas_pendientes") or []) == 1
       and any("queda «corregir»" in a for a in (pr.get("retorno") or {}).get("avisos") or []), "m583 tope: si el gate rechaza los arreglos probados en el guion real, vuelve `corregir`: %s" % ((pr.get("retorno") or {}).get("veredicto") or pr.get("error")))

    # express
    nx = R["nx-parada"]
    rn = nx.get("retorno") or {}
    ok(rn.get("veredicto") == "elegir_gancho_y_cierre" and marcador((rn.get("reanudar") or {}).get("gancho")) and marcador((rn.get("reanudar") or {}).get("cierre"))
       and all((rn.get("reanudar") or {}).get(k) == v for k, v in ANX.items()), "express.js: la parada trae `reanudar` con los dos marcadores: %s" % (rn.get("reanudar") or nx.get("error")))
    critnx = next((x["prompt"] for x in nx["llamadas"] if x["label"] == "critica-express"), "")
    ok("video3d.py efectos " + TX in critnx and "3C14" in critnx, "express.js: el crítico recibe `video3d.py efectos` y la regla 3C14")
    gnx = next((x["prompt"] for x in nx["llamadas"] if x["label"] == "guion-express"), "")
    ok("SOLO express.md" in gnx and "--para director --modo guion " in gnx and "--para critico" in critnx,
       "m585: express.js: el director lee solo express.md y pide el digesto --modo guion; el crítico, --para critico")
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
        # m583: al reanudar, lo resuelto dentro sale igual (mismas directivas) y solo corre lo nuevo
        {"nombre": "datos-dentro-cierre", "archivo": "video3d.js", "args": dict(rd.get("reanudar") or {}, cierre="c3"),
         "respuestas": dict(R3D, guion=GUION_FALTA, **{"verificador-faltantes": VERIF_OK, "guion-datos": GUION})},
        {"nombre": "datos-agotado-reanuda", "archivo": "video3d.js", "args": da.get("reanudar") or {},
         "respuestas": dict(R3D, guion=GUION_FALTA, **{"verificador-faltantes": VERIF_OK, "guion-datos": GUION})},
        {"nombre": "construir-dentro-cierre", "archivo": "video3d.js", "args": dict(((cd.get("retorno") or {}).get("reanudar") or {}), cierre="c2"),
         "respuestas": dict(R3D, guion=GUION_M3D, **{"constructor-b1": MOD_OK, "guion-construido": GUION_M3D, "guion-construido-2": GUION})},
        {"nombre": "probados-dentro-cierre", "archivo": "video3d.js", "args": dict(rp.get("reanudar") or {}, cierre="c4"),
         "respuestas": dict(R3D, **{"critica-1": critica_corregir(1, [falta_bloquea(2)]), "correccion-1": GUION, "critica-2": critica_corregir(2, [falta_bloquea(3), falta_bloquea(5)]),
                                    "arreglos-probados": dict(GUION, aplicadas=[3, 5], sin_aplicar=[])})},
        {"nombre": "probados-aprobadas", "archivo": "video3d.js", "args": dict(((ps.get("retorno") or {}).get("reanudar") or {}), correcciones_aprobadas=True),
         "respuestas": dict(R3D, **{"critica-1": critica_corregir(1, [falta_bloquea(2)]), "correccion-1": GUION, "critica-2": critica_corregir(2, [falta_bloquea(3), falta_bloquea(5, None)]),
                                    "correcciones-aprobadas": GUION})},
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
    # m583 · al reanudar, las directivas anteriores no cambian
    for nombre, antes, nuevas in (("datos-dentro-cierre", dd, ["antes-de-la-voz"]), ("construir-dentro-cierre", cd, ["antes-de-la-voz"]),
                                  ("probados-dentro-cierre", pd, ["antes-de-la-voz"]), ("probados-aprobadas", ps, ["correcciones-aprobadas", "cierres"])):
        x, n0 = R2[nombre], len(antes["llamadas"])
        ok(prefijo_igual(antes["llamadas"], x["llamadas"], n0) and [y["label"] for y in x["llamadas"]][n0:] == nuevas,
           "m583 · %s: al reanudar, las %d directivas anteriores no cambian (caché) y solo corre %s: %s" % (nombre, n0, nuevas, (x.get("error") or [y["label"] for y in x["llamadas"]][n0:])))
    ok((R2["datos-dentro-cierre"].get("retorno") or {}).get("veredicto") == "listo_para_voz", "m583: con lo verificado dentro y el cierre elegido → listo_para_voz")
    ok((R2["probados-aprobadas"].get("retorno") or {}).get("aprobado_por") == "usuario", "m583: en la parada `corregir` de siempre, quien aprueba es el usuario")
    ar = R2["datos-agotado-reanuda"]
    con = [x["label"] for x in ar["llamadas"] if "REINTENTO 1" in x["prompt"]]
    ok((ar.get("retorno") or {}).get("veredicto") == "elegir_cierre" and con == ["guion-datos"] and prefijo_igual(R["datos-agotado"]["llamadas"], ar["llamadas"], 5),
       "m583: tras el tope, el `reanudar` fuerza solo «guion-datos»; el primer guion y el verificador salen de la caché: %s" % (con or ar.get("error")))

    nv = R2["nx-voz"]
    ok((nv.get("retorno") or {}).get("veredicto") == "listo_para_voz" and prefijo_igual(nx["llamadas"], nv["llamadas"], 4)
       and [x["label"] for x in nv["llamadas"]][4:] == ["antes-de-la-voz"], "express.js: con gancho y cierre elegidos solo corre «antes-de-la-voz» → listo_para_voz: %s"
       % ((nv.get("retorno") or {}).get("veredicto") or nv.get("error")))

    # ── el bloque común de solo núcleo y el bloque <reanudar> (estáticos) ──
    bloques = {}
    for nombre in ("video3d.js", "express.js", "encargo3d.js"):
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
    ok(bloques["video3d.js"] and bloques["video3d.js"] == bloques["express.js"] == bloques["encargo3d.js"], "el bloque <reanudar> es idéntico en video3d.js, express.js y encargo3d.js")
    cons = [re.search(r"^// <constructor>.*?^// </constructor>$", leer(n), re.M | re.S) for n in ("video3d.js", "encargo3d.js")]
    ok(all(cons) and cons[0].group(0) == cons[1].group(0), "el bloque <constructor> es idéntico en video3d.js y encargo3d.js")
    p = AW.partes(leer("hilo.js"))
    ok(p and p[1] == AW.bloque_fuente(False) and "rechequear" in p[1], "hilo.js conserva el bloque común entero (con la verificación y el rechequeo)")
    ok(AW.bloque_de("video3d.js") != AW.bloque_de("hilo.js") and AW.bloque_de("historia.js") == AW.bloque_fuente(False), "bloque_de: núcleo solo para los de SOLO_NUCLEO")

    for x in FALLAS:
        print("FALLA", x)
    print("video3d_workflow: %s" % ("ok" if not FALLAS else "%d falla(s)" % len(FALLAS)))
    return 1 if FALLAS else 0


if __name__ == "__main__":
    sys.exit(main())
