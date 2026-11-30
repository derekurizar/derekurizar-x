#!/usr/bin/env python3
"""m470 · Los subtítulos no parten un nombre propio de varias palabras, y la regla es la MISMA en sus tres sitios:
video/comun.js (el motor propio), video/maqueta/capa.js (la capa de /video-3d) y scripts/video_hf.py (la mesa de archivo).
Sin render: extrae `trocear` de los dos .js y lo corre con node. Exit 0 ok · 1 falla."""
import json
import os
import subprocess
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import video_hf as VH  # noqa: E402

F = []
FRASES = [
    "Los estudiantes de la San Carlos marcharon ayer.",
    "El ingeniero Juan José Arévalo Bermejo firmó la ley.",
    "Llegaron a Santa Catarina Pinula en la tarde y cenaron.",
    "Los camiones pasaron por Puerto Barrios.",
    "En 1965, la bióloga Anne LaBastille anotó lo que vio en el lago.",
    "Salió de Huehuetenango, Guatemala, el café empieza aquí.",
    "Una falla se rompió a lo largo de todo el valle del Motagua en Guatemala.",
    "El Instituto Nacional de Sismología, Vulcanología, Meteorología e Hidrología lo midió.",
    "Fue de magnitud 7.5.",
]
ESPERADO = {   # lo que m470 pide: el nombre queda junto
    FRASES[0]: "la San Carlos marcharon", FRASES[1]: "Juan José Arévalo Bermejo", FRASES[2]: "a Santa Catarina Pinula",
    FRASES[3]: "por Puerto Barrios.", FRASES[4]: "Anne LaBastille anotó",
}
JS = r"""
const fs = require('fs'), vm = require('vm');
function extraer(ruta) {
  const s = fs.readFileSync(ruta, 'utf8'), fin = "if (cur.length) out.push(cur); return out; };";
  const i = s.indexOf("const MAYUS = "), j = s.indexOf(fin, i) + fin.length;
  if (i < 0 || j < fin.length) throw new Error(ruta + ': no se encontró trocear con su regla de mayúsculas (m470)');
  const pre = "const normal = (w) => (w || '').toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').replace(/[^a-z0-9]/g, '');" +
    "const VACIAS = new Set(['a', 'al', 'con', 'de', 'del', 'e', 'el', 'en', 'es', 'la', 'las', 'lo', 'los', 'o', 'para', 'por', 'que', 'se', 'su', 'sus', 'u', 'un', 'una', 'y']);";
  return vm.runInNewContext(pre + s.slice(i, j) + "; trocear");
}
const frases = JSON.parse(process.argv[process.argv.length - 1]), out = {};
for (const ruta of ['video/comun.js', 'video/maqueta/capa.js']) {
  const tr = extraer(ruta);
  out[ruta] = frases.map((f) => tr(f.split(' ').map((text) => ({ text }))).map((c) => c.map((x) => x.text).join(' ')));
}
console.log(JSON.stringify(out));
"""
r = subprocess.run(["node", "-e", JS, json.dumps(FRASES, ensure_ascii=False)], cwd=RAIZ, capture_output=True, text=True)
if r.returncode:
    F.append("node no pudo extraer trocear de los .js: %s" % (r.stderr.strip().splitlines() or ["?"])[-1])
    js = {}
else:
    js = json.loads(r.stdout)
py = [[" ".join(x["text"] for x in c) for c in VH.trocear([{"text": w} for w in f.split()])] for f in FRASES]
for ruta, trozos in js.items():
    for f, a, b in zip(FRASES, trozos, py):
        if a != b:
            F.append("%s y video_hf.py trocean distinto «%s»: %s / %s" % (ruta, f, a, b))
for f, trozos in zip(FRASES, py):
    if any(len(t) > 26 and " " in t for t in trozos) and f != FRASES[7]:
        F.append("un trozo pasa de 26 caracteres en «%s»: %s" % (f, trozos))
    if f in ESPERADO and ESPERADO[f] not in trozos:
        F.append("m470: «%s» debía quedar junto en «%s»: %s" % (ESPERADO[f], f, trozos))
    if any(all(VH.VD._plano(w) in VH.VACIAS for w in t.split()) for t in trozos):
        F.append("un trozo de solo palabras vacías en «%s»: %s" % (f, trozos))
for x in F:
    print("FALLA", x)
print("[ola I · subtítulos sin nombres partidos] %s" % ("ok" if not F else "%d fallas" % len(F)))
sys.exit(1 if F else 0)
