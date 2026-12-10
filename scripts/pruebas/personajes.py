#!/usr/bin/env python3
"""La biblioteca de personajes 3D (design/personajes/; referencias/diseno/personajes.md), con node y three.js de
design/vendor, sin render. Comprueba, para cada objeto del catálogo con `personaje`:
  · sus kits existen, pasan el lint (sin colores escritos, sin red, sin azar) y el módulo no escribe ningún color;
  · las partes son deterministas (dos llamadas dan lo mismo), sin NaN, bajo el tope de triángulos, en grupos declarados
    y dentro de sus `medidas` (lo que leen los gates M3D18 y la sombra de contacto);
  · la piel va por instancia (`variantes3` con ≥ 3 tonos en una figura; alguna parte con `tinte3`) y sin paleta
    (un arnés sin `CFG.personajes`) el objeto sigue armándose;
  · cada pose de su ficha es pura (el mismo segundo dos veces da lo mismo) y devuelve todos sus grupos; una figura
    responde a las poses de `persona`;
  · un personaje de pueblo o maya clásico lleva su traje «verificada» (`personajes.py trajes --check` en 0) y el índice
    está al día (`personajes.py reparto --check`).
Exit 0 ok · 1 falla."""
import json
import os
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3  # noqa: E402

F = []
TOPE_TRIS = 120000


def ok(cond, que):
    if not cond:
        F.append(que)


ARNES = r"""
import * as THREE from "%(three)s";
import fs from "fs";
const hash = (i, k = 0) => { let h = Math.imul((i | 0) + 0x9e3779b9, 0x85ebca6b) ^ Math.imul((k | 0) + 0x7f4a7c15, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; };
globalThis.window = {}; window.MAQ = { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} };
for (const f of %(archivos)s) (0, eval)(fs.readFileSync(f, "utf8"));
const MAQ = window.MAQ, C = (r, g, b) => new THREE.Color(r, g, b), TIPOS = %(tipos)s, PAL = %(paleta)s;
const tonos = { linea: C(0.1, 0.1, 0.12), techo: C(0.7, 0.6, 0.5), muro: C(0.8, 0.8, 0.8), secundario: C(0.5, 0.6, 0.7), mal: C(0.8, 0.2, 0.1),
  verde: C(0.2, 0.5, 0.2), arena: C(0.8, 0.7, 0.5), asfalto: C(0.3, 0.3, 0.3), vehiculos: [C(0.9, 0.1, 0.1), C(0.1, 0.9, 0.1)] };
const COL = { luces: "#ffffff", mar: "#ffffff", costa: "#ffffff", tierra_media: "#ffffff", tierra_alta: "#ffffff", tierra_baja: "#ffffff" };
const ctxDe = (pal, modo) => ({ THREE, MAQ, hash, tonos, COL, lin: (h) => new THREE.Color(h), ES: { modo: modo || 0, dia: !modo, noche: modo === 1 }, M: { oficio: 2 }, CFG: pal ? { personajes: PAL } : {} });
const firma = (ps) => ps.map((p) => { const g = p.geo.index ? p.geo.toNonIndexed() : p.geo, a = g.attributes.position.array;
  let s = 0; for (let k = 0; k < a.length; k += 13) s += a[k] * ((k %% 7) + 1); return [p.grupo || "", +s.toFixed(3), a.length, +p.color.r.toFixed(3), !!p.tinte, !!p.tinte2, !!p.tinte3]; });
const R = {};
for (const tipo of TIPOS) {
  const O = MAQ.OBJETOS[tipo], r = (R[tipo] = {});
  try {
    const ctx = ctxDe(true), p1 = O.partes(ctx), p2 = O.partes(ctxDe(true));
    r.igual = JSON.stringify(firma(p1)) === JSON.stringify(firma(p2));
    r.nan = 0; r.tris = 0; r.sin_grupo = []; const b = new THREE.Box3();
    // la caja: lo que es del cuerpo (los accesorios de una pose —banco, saco, bicicleta— salen de su sitio en reposo)
    const propio = (g) => !MAQ.OBJETOS.persona.grupos[g] || /^(cuerpo|torso|cabeza|brazo_|antebrazo_|pierna_|espinilla_)/.test(g) || (g === "sombrero" && O.receta && (O.receta.siempre || []).indexOf("sombrero") >= 0);
    for (const p of p1) { const g = p.geo.index ? p.geo.toNonIndexed() : p.geo, a = g.attributes.position.array;
      for (let k = 0; k < a.length; k++) if (!Number.isFinite(a[k])) r.nan++;
      r.tris += a.length / 9; if (!O.grupos[p.grupo]) r.sin_grupo.push(p.grupo || "(ninguno)");
      if (propio(p.grupo || "") && !/^ala_/.test(p.grupo || "")) { g.computeBoundingBox(); b.union(g.boundingBox); } }   // las alas de un ave van plegadas: su caja es la del cuerpo
    r.caja = [b.min.toArray(), b.max.toArray()]; r.medidas = O.medidas;
    r.tinte3 = p1.filter((p) => p.tinte3).length; r.pieles = O.variantes3 ? O.variantes3(ctx).length : 0;
    r.sin_paleta = O.partes(ctxDe(false)).length > 0;   // sin paleta (y sin su `rostro`) se arma igual, en los tonos del estilo
    r.estilos = [1, 2, 4].every((m) => O.partes(ctxDe(true, m)).length === p1.length);
    r.poses = {}; r.escala = O.receta ? O.pose(1, 3, ctxDe(true), { vel: 0, pose: "sentado" }).cuerpo[6] : 1;
    for (const nom of %(poses)s[tipo]) { const est = { vel: nom === "caminar" || nom === "trotar" ? 1.2 : 0, pose: nom, dist: 2.3 };
      const a = O.pose(2.5, 7, ctx, est), b2 = O.pose(2.5, 7, ctx, est), c = O.pose(0.4, 7, ctx, est);
      const faltan = Object.keys(O.grupos).filter((g) => p1.some((p) => p.grupo === g) && !a[g]);
      const malos = Object.values(a).some((v) => v.some((x) => x !== undefined && x !== null && !Number.isFinite(x)));
      r.poses[nom] = { pura: JSON.stringify(a) === JSON.stringify(b2), faltan, malos, se_mueve: JSON.stringify(a) !== JSON.stringify(c) }; }
  } catch (e) { r.error = String(e && e.stack || e).slice(0, 400); }
}
console.log(JSON.stringify(R));
"""

P = {t: f for t, f in M3.vocabulario().items() if f["clase"] == "objeto" and isinstance(f.get("personaje"), dict)}
ok(len(P) >= 6, "hay %d personajes en el catálogo (el piloto trae 6)" % len(P))
kits = []
for t, f in sorted(P.items()):
    ok(f.get("kits"), "objetos/%s.json: un personaje declara sus `kits`" % t)
    for x in M3.revisar_kits(f, "objetos/%s" % t):
        ok(False, x)
    kits += [k for k in f.get("kits") or [] if k not in kits]
    ok(f["personaje"].get("grupo") in ("ladino_mestizo", "pueblo", "maya_clasico", "historico", "animal"), "objetos/%s.json: `personaje.grupo` desconocido" % t)
    ok("fauna" in (f.get("kits") or []) or set(f.get("usa") or []) >= {"persona", "bicicleta"}, "objetos/%s.json: una figura `usa` persona y bicicleta (sus poses y accesorios)" % t)
orden = [k for k in ("forma", "tela", "figura", "fauna") if k in kits] + [k for k in kits if k not in ("forma", "tela", "figura", "fauna")]
T = tempfile.mkdtemp(prefix="personajes-")
mq = os.path.join(RAIZ, "video", "maqueta")
archivos = [os.path.join(mq, "kits", k + ".js") for k in orden] + [os.path.join(mq, "objetos", x + ".js") for x in ["bicicleta", "persona"] + sorted(P)]
try:
    paleta = M3.paleta_personajes()
except Exception as e:   # noqa: BLE001
    paleta = {}
    ok(False, "design/personajes/paleta.json: %s" % e)
ok(len(paleta.get("piel") or {}) >= 5 and paleta.get("tela") and paleta.get("pelo"), "paleta.json: trae piel (≥ 5 tonos), pelo y tela")
src = ARNES % {"three": os.path.join(RAIZ, "design", "vendor", "three-0.187.0", "three.module.js"), "archivos": json.dumps(archivos), "tipos": json.dumps(sorted(P)),
               "paleta": json.dumps(paleta), "poses": json.dumps({t: f.get("poses") or [] for t, f in P.items()})}
with open(os.path.join(T, "arnes.mjs"), "w", encoding="utf-8") as fh:
    fh.write(src)
r = subprocess.run(["node", os.path.join(T, "arnes.mjs")], capture_output=True, text=True, timeout=300)
R = {}
if r.returncode:
    F.append("node: " + (r.stderr or r.stdout)[-800:])
else:
    R = json.loads(r.stdout.strip().splitlines()[-1])
for t, d in sorted(R.items()):
    if d.get("error"):
        F.append("%s: %s" % (t, d["error"])); continue
    figura = "fauna" not in (P[t].get("kits") or [])
    ok(d["igual"], "%s: las partes no son deterministas" % t)
    ok(d["nan"] == 0, "%s: %d coordenadas no finitas" % (t, d["nan"]))
    ok(d["tris"] <= TOPE_TRIS, "%s: %d triángulos (tope %d)" % (t, d["tris"], TOPE_TRIS))
    ok(not d["sin_grupo"], "%s: partes en grupos sin declarar: %s" % (t, sorted(set(d["sin_grupo"]))))
    lo, hi, md = d["caja"][0], d["caja"][1], d["medidas"]
    esc = d["escala"] if figura else 1          # una figura se dibuja a la escala de su complexión: la caja se mide ya escalada
    ok(hi[1] * esc <= md["alto_m"] * 1.03 and lo[1] >= -0.02, "%s: alto %.2f (× %.2f) fuera de 0–%s" % (t, hi[1], esc, md["alto_m"]))
    ok(hi[1] * esc >= md["alto_m"] * 0.8, "%s: mide %.2f m y su ficha dice %s" % (t, hi[1] * esc, md["alto_m"]))
    if not figura:
        ok(max(-lo[0], hi[0]) <= md["largo_m"] / 2 * 1.08 and max(-lo[2], hi[2]) <= md["ancho_m"] / 2 * 1.05, "%s: se sale de su largo o su ancho (%s, %s)" % (t, lo, hi))
    else:
        ok(d["tinte3"] > 0 and d["pieles"] >= 3, "%s: la piel va por instancia (partes con tinte3 y ≥ 3 tonos; hay %d y %d)" % (t, d["tinte3"], d["pieles"]))
    ok(d["sin_paleta"], "%s: sin paleta no se arma" % t)
    ok(d["estilos"], "%s: no se arma igual en noche, contorno y plano" % t)
    ok(d["poses"], "%s: la ficha no trae `poses`" % t)
    for nom, q in d["poses"].items():
        ok(q["pura"], "%s/%s: la pose no es pura" % (t, nom))
        ok(not q["faltan"], "%s/%s: la pose no devuelve %s" % (t, nom, q["faltan"]))
        ok(not q["malos"], "%s/%s: la pose devuelve valores no finitos" % (t, nom))
    ok(any(q["se_mueve"] for q in d["poses"].values()), "%s: ninguna pose se mueve con t" % t)
# ningún módulo de personaje escribe un color (el catálogo ya lo revisa: aquí, también los kits y 0x…)
import re  # noqa: E402
for ruta in archivos[:len(orden)] + [os.path.join(mq, "objetos", x + ".js") for x in sorted(P)]:
    js = re.sub(r"//[^\n]*", "", open(ruta, encoding="utf-8").read())
    ok(not re.search(r"#[0-9a-fA-F]{6}\b|\brgb\(|\bhsl\(", js), "%s: un color escrito a mano" % os.path.relpath(ruta, RAIZ))
for cmd in (["trajes", "--check"], ["reparto", "--check"]):
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "personajes.py")] + cmd, capture_output=True, text=True)
    ok(r.returncode == 0, "personajes.py %s: %s" % (" ".join(cmd), (r.stdout or r.stderr).strip().splitlines()[-1] if (r.stdout or r.stderr).strip() else "rc %d" % r.returncode))
if F:
    print("[personajes 3D] %d fallas" % len(F))
    for x in F:
        print("  - " + x)
    sys.exit(1)
print("[personajes 3D] ok (%d personajes, %d kits)" % (len(P), len(orden)))
