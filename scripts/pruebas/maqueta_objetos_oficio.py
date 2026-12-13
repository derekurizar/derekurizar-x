#!/usr/bin/env python3
"""Los objetos más usados con oficio (m601, solo con `maqueta.oficio` ≥ 2): carro, bus, moto, arbol, persona y mujer
evaluados con node y three.js de design/vendor (sin render). Comprueba:
  · oficio 1 = sin `oficio`: las mismas partes (posiciones, colores, grupos) y la misma pose, para cada objeto y pose;
    ninguna parte de oficio 1 usa un grupo de oficio 2;
  · oficio 2: las formas por instancia son deterministas, salen todas (la palma solo si se pide), y cada forma cabe en
    las `medidas` del objeto (lo que leen los gates M3D18), con el mismo origen y el eje de avance en +x;
  · persona/mujer: estatura de 0.92 a 1.08 solo en las poses libres (sentado: 1), tres siluetas y tres peinados, la gorra
    se aparta con el sombrero y la ropa ancha con el delantal; la mujer no dibuja la ropa de persona; la ropa nueva lleva
    tinte (el color del evento manda);
  · eventos/transformar dibuja una sola carrocería; maqueta_modulo check acepta --oficio 1|2 y rechaza otro valor.
Exit 0 ok · 1 falla."""
import json
import os
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
F = []


def ok(cond, que):
    if not cond:
        F.append(que)


ARNES = r"""
import * as THREE from "%(three)s";
import fs from "fs";
const hash = (i, k = 0) => { let h = Math.imul((i | 0) + 0x9e3779b9, 0x85ebca6b) ^ Math.imul((k | 0) + 0x7f4a7c15, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; };
globalThis.window = {}; window.MAQ = { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} };
for (const f of %(archivos)s) (0, eval)(fs.readFileSync(f, "utf8"));
const MAQ = window.MAQ, C = (r, g, b) => new THREE.Color(r, g, b);
const tonos = { linea: C(0.1, 0.1, 0.12), techo: C(0.7, 0.6, 0.5), muro: C(0.8, 0.8, 0.8), secundario: C(0.5, 0.6, 0.7), mal: C(0.8, 0.2, 0.1),
  verde: C(0.2, 0.5, 0.2), arena: C(0.8, 0.7, 0.5), asfalto: C(0.3, 0.3, 0.3), vehiculos: [C(0.9, 0.1, 0.1), C(0.1, 0.9, 0.1)] };
const COL = { luces: "a", mar: "b", costa: "c", tierra_media: "d", tierra_alta: "e", tierra_baja: "f" };
const ctxDe = (of, ES) => ({ THREE, MAQ, hash, tonos, COL, lin: () => C(0.6, 0.6, 0.6), ES: ES || { modo: 2, dia: true, noche: false },
  M: of === null ? {} : { oficio: of } });
const firma = (ps) => ps.map((p) => { const g = p.geo.index ? p.geo.toNonIndexed() : p.geo, a = g.attributes.position.array;
  let s = 0; for (let k = 0; k < a.length; k++) s += a[k] * ((k %% 7) + 1); return [p.grupo || "", +s.toFixed(4), a.length, p.color.r.toFixed(4), !!p.tinte, !!p.tinte2, p.luz || 0]; });
const caja = (ps) => { const b = new THREE.Box3(); for (const p of ps) { p.geo.computeBoundingBox(); b.union(p.geo.boundingBox); } return [b.min.toArray(), b.max.toArray()]; };
const R = {};
for (const tipo of ["carro", "bus", "moto", "arbol", "persona", "mujer"]) {
  const O = MAQ.OBJETOS[tipo], r = (R[tipo] = {});
  const p0 = O.partes(ctxDe(null)), p1 = O.partes(ctxDe(1)), p2 = O.partes(ctxDe(2));
  r.igual01 = JSON.stringify(firma(p0)) === JSON.stringify(firma(p1));
  r.grupos1 = [...new Set(p1.map((p) => p.grupo || ""))];
  r.distinto2 = JSON.stringify(firma(p1)) !== JSON.stringify(firma(p2));
  r.grupos2 = [...new Set(p2.map((p) => p.grupo || ""))];
  r.medidas = O.medidas; r.formas = O.formas || null;
  if (O.formas) {
    r.cajas = {}; const comun = p2.filter((p) => !p.grupo);
    for (const f of O.formas) { const q = comun.concat(p2.filter((p) => p.grupo === f)); if (q.length) r.cajas[f] = caja(q); }
    r.cuenta = {}; r.estable = true;
    for (let i = 0; i < 400; i++) {
      const G = O.pose(0, i, ctxDe(2), {}), G2 = O.pose(7.3, i, ctxDe(2), {});
      const vis = O.formas.filter((f) => !G[f] || G[f][6] !== 0); const k = vis.join("+"); r.cuenta[k] = (r.cuenta[k] || 0) + 1;
      if (JSON.stringify(G) !== JSON.stringify(G2)) r.estable = false;
    }
    if (tipo === "arbol") { const G = O.pose(0, 5, ctxDe(2), { pose: "palma" }); r.palma = O.formas.filter((f) => G[f][6] !== 0);
      r.escalas = []; for (let i = 0; i < 200; i++) { const G = O.pose(0, i, ctxDe(2), {}); for (const f of O.formas) if (G[f][6] !== 0) r.escalas.push(G[f][6]); } }
  }
  if (tipo === "persona" || tipo === "mujer") {
    r.poses_iguales = true; r.cuerpo = {}; r.sil = {}; r.reglas = [];
    for (const nom of O.poses) for (const i of [0, 3, 11, 42]) {
      const est = { vel: nom === "caminar" ? 1.2 : 0, pose: nom };
      const a = O.pose(2.5, i, ctxDe(null), est), b = O.pose(2.5, i, ctxDe(1), est);
      if (JSON.stringify(a) !== JSON.stringify(b)) r.poses_iguales = false;
    }
    for (let i = 0; i < 300; i++) for (const nom of ["de_pie", "caminar", "sentado"]) {
      const G = O.pose(1, i, ctxDe(2), { vel: nom === "caminar" ? 1.2 : 0, pose: nom });
      (r.cuerpo[nom] = r.cuerpo[nom] || []).push(G.cuerpo[6]);
      if (nom === "de_pie") { const k = Object.keys(G).filter((g) => /^v_|^vm_/.test(g) && G[g][6] !== 0 && (tipo === "persona" ? /^v_/.test(g) : /^vm_/.test(g))).sort().join("+"); r.sil[k] = (r.sil[k] || 0) + 1; }
    }
    for (let i = 0; i < 60; i++) {
      const Gc = O.pose(1, i, ctxDe(2), { vel: 0, pose: "cosechar" }), Ga = O.pose(1, i, ctxDe(2), { vel: 0, pose: "atender" });
      if (tipo === "persona" && Gc.sombrero[6] && Gc.v_gorra[6]) r.reglas.push("gorra con sombrero " + i);
      if (tipo === "persona" && Ga.delantal[6] && (Ga.v_ancho[6] || Ga.v_chumpa[6])) r.reglas.push("ropa ancha con delantal " + i);
      if (tipo === "mujer" && Ga.delantal[6] && Ga.vm_ancha[6]) r.reglas.push("blusa ancha con gabacha " + i);
    }
    r.ropa_sin_tinte = p2.filter((p) => /^v_(gorra|ancho|chumpa|manga)|^vm_ancha/.test(p.grupo || "") && !p.tinte && !p.tinte2 && p.color.r < 0.2).length;
    r.alto_nominal = O.medidas.alto_m;
  }
}
console.log(JSON.stringify(R));
"""


def node():
    T = tempfile.mkdtemp(prefix="objetos-oficio-")
    obj = os.path.join(RAIZ, "video", "maqueta", "objetos")
    archivos = [os.path.join(obj, f + ".js") for f in ("bicicleta", "carro", "bus", "moto", "arbol", "persona", "mujer")]
    src = ARNES % {"three": os.path.join(RAIZ, "design", "vendor", "three-0.187.0", "three.module.js"), "archivos": json.dumps(archivos)}
    with open(os.path.join(T, "arnes.mjs"), "w", encoding="utf-8") as fh:
        fh.write(src)
    r = subprocess.run(["node", os.path.join(T, "arnes.mjs")], capture_output=True, text=True, timeout=120)
    if r.returncode:
        F.append("node: " + (r.stderr or r.stdout)[-600:])
        return {}
    return json.loads(r.stdout.strip().splitlines()[-1])


R = node()
V2 = {"carro": ["sedan", "camioneta", "pickup"], "bus": ["urbano", "camioneta"], "moto": ["calle", "reparto", "pasajero"],
      "arbol": ["redonda", "extendida", "conifera", "palma"]}
for tipo, r in R.items():
    ok(r["igual01"], "%s: con oficio 1 las partes no son las de sin `oficio`" % tipo)
    ok(not [g for g in r["grupos1"] if g in V2.get(tipo, []) or g.startswith("v_") or g.startswith("vm_")],
       "%s: oficio 1 usa grupos de oficio 2: %s" % (tipo, r["grupos1"]))
    ok(r["distinto2"], "%s: con oficio 2 las partes deben cambiar" % tipo)
    if tipo in V2:
        ok(r["formas"] == V2[tipo], "%s: formas %s" % (tipo, r["formas"]))
        ok(r["estable"], "%s: la forma de una instancia cambia con t (debe ser fija)" % tipo)
        md = r["medidas"]
        for f, (lo, hi) in r["cajas"].items():
            tol = 1.03
            ok(-lo[0] <= md["largo_m"] / 2 * tol and hi[0] <= md["largo_m"] / 2 * tol, "%s/%s: largo %.2f–%.2f fuera de %s" % (tipo, f, lo[0], hi[0], md["largo_m"]))
            ok(-lo[2] <= md["ancho_m"] / 2 * tol and hi[2] <= md["ancho_m"] / 2 * tol, "%s/%s: ancho %.2f–%.2f fuera de %s" % (tipo, f, lo[2], hi[2], md["ancho_m"]))
            ok(hi[1] <= md["alto_m"] * tol and lo[1] >= -0.05, "%s/%s: alto %.2f–%.2f fuera de 0–%s" % (tipo, f, lo[1], hi[1], md["alto_m"]))
        salen = {k for k in r["cuenta"]}
        esperadas = [f for f in V2[tipo] if f != "palma"]
        for f in esperadas:
            ok(any(f in k.split("+") for k in salen), "%s: la forma «%s» no sale en 400 instancias (%s)" % (tipo, f, r["cuenta"]))
        if tipo == "arbol":
            ok(not any("palma" in k.split("+") for k in salen), "arbol: la palma sale sin pedirla")
            ok(r["palma"] == ["palma"], "arbol: pedida, la palma debía ser la única forma (%s)" % r["palma"])
            ok(min(r["escalas"]) >= 0.9 - 1e-9 and max(r["escalas"]) <= 1.04 + 1e-9, "arbol: tamaño fuera de 0.9–1.04")
        else:
            ok(all(len([x for x in k.split("+") if x]) <= len(V2[tipo]) for k in salen), "%s: cuenta rara %s" % (tipo, r["cuenta"]))
            # «calle» no añade partes: la forma visible es la elegida y las otras quedan en 0
            ok(all(len(k.split("+")) == 1 for k in salen), "%s: más de una carrocería a la vez (%s)" % (tipo, r["cuenta"]))
    if tipo in ("persona", "mujer"):
        ok(r["poses_iguales"], "%s: con oficio 1 alguna pose cambia" % tipo)
        for nom in ("de_pie", "caminar"):
            c = r["cuerpo"][nom]
            ok(min(c) >= 0.92 - 1e-9 and max(c) <= 1.08 + 1e-9 and max(c) - min(c) > 0.1, "%s: estatura en %s fuera de 0.92–1.08 o sin variar" % (tipo, nom))
            ok(abs(sum(c) / len(c) - 1) < 0.02, "%s: la estatura media se aleja de la nominal" % tipo)
        ok(set(r["cuerpo"]["sentado"]) == {1}, "%s: sentado no debe cambiar la escala del cuerpo" % tipo)
        ok(len(r["sil"]) >= 3, "%s: debían salir al menos tres siluetas (%s)" % (tipo, r["sil"]))
        ok(not r["reglas"], "%s: %s" % (tipo, r["reglas"][:3]))
        ok(r["ropa_sin_tinte"] == 0, "%s: ropa de oficio 2 sin tinte (el color del evento no mandaría)" % tipo)
    if tipo == "mujer":
        ok(not [g for g in r["grupos2"] if g.startswith("v_")], "mujer: dibuja la ropa de persona (%s)" % r["grupos2"])
        ok({"vm_monio", "vm_suelto", "vm_cola"} <= set(r["grupos2"]), "mujer: faltan peinados (%s)" % r["grupos2"])
ok(set(R) == {"carro", "bus", "moto", "arbol", "persona", "mujer"} or F, "faltan objetos en el arnés")

# transformar dibuja una sola carrocería del carro
with open(os.path.join(RAIZ, "video", "maqueta", "eventos", "transformar.js"), encoding="utf-8") as fh:
    ok("q.grupo === (O.formas || [])[0]" in fh.read(), "eventos/transformar.js: debe filtrar una sola carrocería del carro (m601)")

# maqueta_modulo check --oficio: acepta de 1 a OFICIO_MAX (lint, sin render; 2026-12-13: mapadato cambia con 5) y
# rechaza el que no existe
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as _M3  # noqa: E402
MM = [sys.executable, os.path.join(RAIZ, "scripts", "maqueta_modulo.py"), "check", "objetos/carro", "--sin-render"]
r = subprocess.run(MM + ["--oficio", "2"], capture_output=True, text=True)
ok(r.returncode == 0, "maqueta_modulo check --oficio 2 --sin-render debía pasar: %s" % r.stdout[-300:])
r = subprocess.run(MM + ["--oficio", str(_M3.OFICIO_MAX + 1)], capture_output=True, text=True)
ok(r.returncode == 2, "maqueta_modulo check --oficio %d debía rechazarse (rc %d)" % (_M3.OFICIO_MAX + 1, r.returncode))

for x in F:
    print("FALLA", x)
print("objetos con oficio (m601): %s" % ("ok" if not F else "%d fallas" % len(F)))
sys.exit(1 if F else 0)
