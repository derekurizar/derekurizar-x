#!/usr/bin/env python3
"""El kit «animar» (video/maqueta/kits/animar.js, 2026-12-12): el oficio del movimiento en un solo sitio. Sin navegador
(node, ≈ 1 s):

  curvas      todas van de 0 a 1 y se recortan fuera; suave, entra, sale y entraSale no se pasan; sobrepaso y resorte SÍ se
              pasan de 1 y vuelven; rebote nunca pasa de 1 y toca el suelo n + 1 veces; anticipa retrocede antes de ir
  entrar      crecer: lo ligero se pasa, lo pesado no; caer: baja desde `alto`, el golpe vale 1 al tocar y se apaga (negativo:
              antes de tocar vale 0), lo pesado se aplasta conservando el volumen; brotar sube desde abajo; antes de empezar, nada
  salir       se prepara (crece un pelo) y termina en 0
  escalonar   nunca todos a la vez (retrasos distintos), el último no pasa de `tope`, «centro» sale del medio
  temblor     cero fuera de su ventana, se apaga, y da lo mismo dos veces (puro)
  eventos     aparecer y desaparecer: con oficio < 4 la curva de siempre, número por número; con oficio 4, el peso del kit
  módulo      lint del kit (sin colores, sin azar ni reloj) y pureza: ninguna función guarda nada entre llamadas
"""
import json
import os
import subprocess
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
KIT = os.path.join(RAIZ, "video", "maqueta", "kits", "animar.js")
FALLAS = []


def ok(cond, msg):
    if not cond:
        FALLAS.append(msg)
        print("FALLA", msg)


JS = r"""
globalThis.window = globalThis;
require(process.argv[1]);
const A = window.MAQ.ANIMAR, N = 400, R = {};
const serie = (f) => Array.from({ length: N + 1 }, (_, i) => f(i / N));
for (const k of ["suave", "entra", "sale", "entraSale", "sobrepaso", "resorte", "rebote", "anticipa"]) {
  const v = serie((u) => A[k](u));
  R[k] = { ini: v[0], fin: v[N], min: Math.min(...v), max: Math.max(...v), fuera: [A[k](-1), A[k](2)],
           toques: v.filter((x, i) => i > 0 && i < N && x > 0.97 && x > v[i - 1] && x >= v[i + 1]).length };
}
const ent = (op) => Array.from({ length: 300 }, (_, i) => A.entrar(i / 100, op));
const pico = (xs, k) => Math.max(...xs.map((x) => x[k]));
R.crecer = { ligero: pico(ent({ peso: "ligero" }), "escala"), pesado: pico(ent({ peso: "pesado" }), "escala"), fin: A.entrar(5, {}).escala, antes: A.entrar(-1, {}) };
const caer = ent({ modo: "caer", peso: "pesado", alto: 10 }), toca = caer.findIndex((x, i) => i > 0 && i < 299 && x.dy < caer[i - 1].dy && x.dy <= caer[i + 1].dy);
R.caer = { dy0: A.entrar(0.0001, { modo: "caer", alto: 10 }).dy, toca, golpe_antes: Math.max(...caer.slice(0, Math.max(1, toca - 1)).map((x) => x.golpe)),
           golpe_al: Math.max(caer[toca].golpe, caer[toca + 1].golpe), golpe_fin: caer[299].golpe, dy_fin: caer[299].dy, vol: caer.map((x) => x.sx * x.sx * x.sy), sy_min: Math.min(...caer.map((x) => x.sy)),
           sube: caer.slice(toca + 1).some((x) => x.dy > 0.05), ligero_sy: Math.min(...ent({ modo: "caer", peso: "ligero", alto: 10 }).map((x) => x.sy)) };
R.brotar = { dy0: A.entrar(0.0001, { modo: "brotar", alto: 4 }).dy, fin: A.entrar(5, { modo: "brotar", alto: 4 }).dy };
const sal = Array.from({ length: 100 }, (_, i) => A.salir(i / 100 * 0.5, {}));
R.salir = { pico: pico(sal, "escala"), fin: A.salir(1, {}).escala, op_fin: A.salir(1, {}).op };
const h = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
R.escalonar = { fila: [0, 1, 2, 3].map((i) => A.escalonar(i, 4)), cien: A.escalonar(99, 100), centro: [0, 2, 4].map((i) => A.escalonar(i, 5, { orden: "centro" })),
                azar: [0, 1, 2].map((i) => A.escalonar(i, 3, { orden: "azar", hash: h })) };
const tb = (t) => A.temblor(t, { amp: 2, dur: 0.5, semilla: 3 }, h);
R.temblor = { antes: tb(-0.1), tras: tb(0.6), a: tb(0.1), b: tb(0.1), ini: Math.hypot(...tb(0.03)), fin: Math.hypot(...tb(0.47)) };
R.arco = [A.arco(0, 3), A.arco(0.5, 3), A.arco(1, 3)]; R.aplastar = A.aplastar(1, 0.22); R.latir = [A.latir(0), A.latir(0.4)];
R.seguir = A.seguir((t) => t * 2, 1, 0.25);
console.log(JSON.stringify(R));
"""


JS_EVENTOS = r"""
globalThis.window = globalThis; window.MAQ = { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} };
const dir = process.argv[1];
require(dir + "/kits/animar.js"); require(dir + "/eventos/aparecer.js"); require(dir + "/eventos/desaparecer.js");
const clamp = (x) => Math.min(1, Math.max(0, x)), suave = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const corre = (ev, of, e) => { const out = []; for (let i = 0; i <= 60; i++) { const ctx = { M: of ? { oficio: of } : {}, cuadro: {}, clamp, suave }; MAQ.EVENTOS[ev].aplicar(1 + i / 60, e, ctx); out.push(ctx.cuadro.vis.x); } return out; };
const viejo = (u) => 1 - Math.pow(1 - u, 3) * (1 - 1.4 * u * (1 - u));
const R = {};
for (const of of [0, 3]) { const v = corre("aparecer", of, { t: 1, dur: 0.6, pieza: "x", peso: "ligero" }); R["ap" + of] = v.every((x, i) => Math.abs(x - viejo(clamp(i / 60 / 0.6))) < 1e-12); }
const lig = corre("aparecer", 4, { t: 1, dur: 0.6, pieza: "x", peso: "ligero" }), pes = corre("aparecer", 4, { t: 1, dur: 0.6, pieza: "x", peso: "pesado" });
R.ligero = [Math.max(...lig), lig[60]]; R.pesado = [Math.max(...pes), pes[60]];
const d3 = corre("desaparecer", 3, { t: 1, dur: 0.5, pieza: "x" }), d4 = corre("desaparecer", 4, { t: 1, dur: 0.5, pieza: "x" });
R.des3 = [Math.max(...d3), d3[60], d3.every((x, i) => Math.abs(x - (1 - suave(1, 1.5, 1 + i / 60))) < 1e-12)]; R.des4 = [Math.max(...d4), d4[60]];
console.log(JSON.stringify(R));
"""


def prueba_eventos():
    """`aparecer` y `desaparecer`: con oficio < 4 (y sin oficio) dan la curva de siempre, número por número; con oficio 4
    entran con el peso del kit (lo ligero se pasa, lo pesado no) y salen preparándose."""
    p = subprocess.run(["node", "-e", JS_EVENTOS, os.path.join(RAIZ, "video", "maqueta")], capture_output=True, text=True)
    if p.returncode != 0:
        ok(False, "node no pudo correr aparecer y desaparecer: %s" % p.stderr.strip()[-300:])
        return
    R = json.loads(p.stdout.strip().splitlines()[-1])
    ok(R["ap0"] and R["ap3"] and R["des3"][2] and R["des3"][0] <= 1 + 1e-12, "oficio < 4: aparecer y desaparecer dan la curva de siempre (un entregado no cambia): %s" % R)
    ok(R["ligero"][0] > 1.08 and abs(R["ligero"][1] - 1) < 1e-9 and R["pesado"][0] <= 1 + 1e-9 and abs(R["pesado"][1] - 1) < 1e-9,
       "oficio 4: aparecer entra con su peso (lo ligero se pasa y se asienta, lo pesado no): %s · %s" % (R["ligero"], R["pesado"]))
    ok(R["des4"][0] > 1.03 and abs(R["des4"][1]) < 1e-9, "oficio 4: desaparecer se prepara y termina en 0: %s" % R["des4"])
    sys.path.insert(0, os.path.join(RAIZ, "scripts"))
    import maqueta3d as M3
    import video3d as V3
    V = M3.vocabulario()
    ok(V["aparecer"].get("kits") == ["animar"] and V["desaparecer"].get("kits") == ["animar"] and "peso" in V["aparecer"]["parametros"],
       "las fichas de aparecer y desaparecer piden el kit «animar» y aparecer trae `peso`")
    ok(M3.OFICIO_MAX == 4 and V3.OFICIOS_DESDE.get(4) == "2026-12-12", "el oficio 4 existe desde su fecha: %s · %s" % (M3.OFICIO_MAX, V3.OFICIOS_DESDE))


def main():
    prueba_eventos()
    src = open(KIT, encoding="utf-8").read()
    p = subprocess.run(["node", "-e", JS, KIT], capture_output=True, text=True)
    if p.returncode != 0:
        ok(False, "node no pudo cargar el kit: %s" % (p.stderr.strip()[-300:]))
        print("maqueta_animar: %d falla(s)" % len(FALLAS))
        return 1
    R = json.loads(p.stdout.strip().splitlines()[-1])
    cerca = lambda a, b, e=1e-6: abs(a - b) <= e
    for k in ("suave", "entra", "sale", "entraSale", "sobrepaso", "resorte", "rebote", "anticipa"):
        c = R[k]
        ok(cerca(c["ini"], 0) and cerca(c["fin"], 1) and cerca(c["fuera"][0], 0) and cerca(c["fuera"][1], 1), "curva %s: va de 0 a 1 y se recorta fuera: %s" % (k, c))
    for k in ("suave", "entra", "sale", "entraSale"):
        ok(R[k]["min"] >= -1e-9 and R[k]["max"] <= 1 + 1e-9, "curva %s: no se pasa de 0–1: %s" % (k, R[k]))
    ok(R["sobrepaso"]["max"] > 1.05 and R["resorte"]["max"] > 1.02, "sobrepaso y resorte se pasan de 1 y vuelven: %s · %s" % (R["sobrepaso"]["max"], R["resorte"]["max"]))
    ok(R["rebote"]["max"] <= 1 + 1e-9 and R["rebote"]["min"] >= -1e-9 and R["rebote"]["toques"] >= 3, "rebote: nunca pasa del suelo y lo toca varias veces (n = 3: la caída y tres rebotes): %s" % R["rebote"])
    ok(R["anticipa"]["min"] < -0.05, "anticipa: retrocede antes de ir: %s" % R["anticipa"])
    C = R["crecer"]
    ok(C["ligero"] > 1.08 and C["pesado"] <= 1 + 1e-6 and cerca(C["fin"], 1) and C["antes"]["escala"] == 0 and C["antes"]["op"] == 0,
       "entrar crecer: lo ligero se pasa, lo pesado no, termina en 1 y antes de empezar no hay nada: %s" % C)
    K = R["caer"]
    ok(cerca(K["dy0"], 10, 0.01) and K["toca"] > 5 and K["golpe_antes"] == 0 and K["golpe_al"] > 0.6 and K["golpe_fin"] < 0.01 and cerca(K["dy_fin"], 0, 1e-3),
       "entrar caer: baja desde `alto`, el golpe es 0 antes de tocar, alto al tocar y se apaga: %s" % {k: v for k, v in K.items() if k != "vol"})
    ok(K["sy_min"] < 0.9 and all(cerca(v, 1, 1e-6) for v in K["vol"]) and K["sube"] and cerca(K["ligero_sy"], 1), "entrar caer: lo pesado se aplasta conservando el volumen y rebota; lo ligero no se aplasta")
    ok(cerca(R["brotar"]["dy0"], -4, 0.05) and cerca(R["brotar"]["fin"], 0), "entrar brotar: sube desde abajo y se asienta: %s" % R["brotar"])
    ok(R["salir"]["pico"] > 1.03 and cerca(R["salir"]["fin"], 0) and cerca(R["salir"]["op_fin"], 0), "salir: se prepara y termina en 0: %s" % R["salir"])
    E = R["escalonar"]
    ok(E["fila"][0] == 0 and len(set(E["fila"])) == 4 and E["fila"] == sorted(E["fila"]) and E["cien"] <= 1.2 + 1e-9, "escalonar: retrasos distintos y el último no pasa del tope: %s" % E)
    ok(E["centro"][1] == 0 and E["centro"][0] == E["centro"][2] > 0 and len(set(E["azar"])) == 3, "escalonar: «centro» sale del medio y «azar» los separa: %s" % E)
    T = R["temblor"]
    ok(T["antes"] == [0, 0, 0] and T["tras"] == [0, 0, 0] and T["a"] == T["b"] and T["ini"] > T["fin"] > 0, "temblor: cero fuera de su ventana, puro y se apaga: %s" % T)
    ok(R["arco"] == [0, 3, 0] and cerca(R["aplastar"][0] ** 2 * R["aplastar"][1], 1) and cerca(R["latir"][0], 1) and cerca(R["seguir"], 1.5), "arco, aplastar, latir y seguir")
    import re
    ok(not re.search(r"#[0-9a-fA-F]{3,8}\b|0x[0-9a-fA-F]{6}\b|rgb\(", src) and not re.search(r"Math\.random|Date\.now|performance\.now|setTimeout|setInterval", src),
       "el kit no escribe colores ni usa azar o reloj")
    ok("let " not in src.split("(function (MAQ) {", 1)[1].split("function entrar", 1)[0].replace("let total", "").replace("let x", "").replace("let h", "").replace("let i", ""),
       "el kit no guarda estado entre llamadas (ninguna variable del módulo que cambie)")
    print("maqueta_animar: %s" % ("ok" if not FALLAS else "%d falla(s)" % len(FALLAS)))
    return 1 if FALLAS else 0


if __name__ == "__main__":
    sys.exit(main())
