#!/usr/bin/env python3
"""El paso «Plano» · las directivas del realizador en plano.js, con agentes simulados (sin agentes, red ni créditos).

El realizador lee su núcleo y SOLO los archivos de su modo; la directiva dice el modo y lo que se le pide:

  · plano nuevo → MODO plano, con plano.md y piezas.md
  · una nota del usuario (args.notas) → MODO corregir · RETOQUE, con corregir.md; nunca plano.md
  · lo que bloquea el juez → MODO corregir, con las filas del juez
  · ninguna directiva manda a leer referencias/flujo-mesa.md entero, y cada archivo de modo que nombran existe

Uso: python3 scripts/pruebas/plano_workflow.py · exit 0 ok · 1 falla
"""
import importlib.util
import os
import re
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
spec = importlib.util.spec_from_file_location("vw", os.path.join(RAIZ, "scripts", "pruebas", "video3d_workflow.py"))
VW = importlib.util.module_from_spec(spec)
spec.loader.exec_module(VW)

T = "sesiones/historia-prueba-plano"
P = {"archivo": T + "/plano.json", "gate": "ok", "fallas": [], "piezas": 40, "archivo_real": 20, "recursos": [], "nota": "", "briefs": []}
JUEZ_OK = {"archivo": T + "/juez_plano.json", "entendi": "se entiende", "desajustes": []}
JUEZ_MAL = dict(JUEZ_OK, desajustes=[{"tiempo": "0:30", "dice": "La municipalidad ya usaba", "pieza": "recorte: elimina los marbetes", "clase": "adelanta",
                                      "gravedad": "bloquea", "problema": "el titular cuenta lo que la voz dice en la fila siguiente"}])
F = []


def ok(cond, que):
    if not cond:
        F.append(que)
    return bool(cond)


def caso(nombre, args=None, **resp):
    return {"nombre": nombre, "archivo": "plano.js", "args": dict({"trabajo": T}, **(args or {})), "respuestas": dict({"plano": P, "juez-plano": JUEZ_OK}, **resp)}


R = VW.correr([caso("plano"), caso("retoque", {"notas": "quita el recorte de la mesa 3"}), caso("juez", **{"juez-plano": JUEZ_MAL, "plano-corrige": P})])
R = R if isinstance(R, dict) else {c: x for c, x in zip(("plano", "retoque", "juez"), R)}
prompt = lambda n, l: next((c["prompt"] for c in (R.get(n) or {}).get("llamadas", []) if c["label"] == l), "")  # noqa: E731
pp, pr, pj = prompt("plano", "plano"), prompt("retoque", "plano"), prompt("juez", "plano-corrige")
ok("MODO plano" in pp and "SOLO plano.md y piezas.md" in pp and "plano %s --digesto" % T in pp and "plano %s --check --hoja" % T in pp,
   "plano nuevo: modo plano con sus dos archivos, el digesto y el gate: %s" % pp[:300])
ok("MODO corregir · RETOQUE" in pr and "corregir.md" in pr and "«" not in pr[:0] and "quita el recorte de la mesa 3" in pr and "MODO plano" not in pr and "plano.md" not in pr.replace("juez_plano.md", ""),
   "retoque: modo corregir con la nota del usuario, sin mandar a leer cómo se escribe un plano: %s" % pr[:300])
ok("MODO corregir" in pj and "JUEZ DEL PLANO" in pj and "corregir.md" in pj and "adelanta" in pj and "MODO plano" not in pj,
   "lo que bloquea el juez vuelve en modo corregir con sus filas: %s" % pj[:300])
# el juez mira también las mesas ya dibujadas: su directiva nombra el comando, y la clase `pantalla` existe en el esquema,
# en su guía y en la del realizador que la corrige
pz = prompt("juez", "juez-plano")
ok("plano.md" in pz and "--mirar" in pz and "pantalla" in pz, "el juez lee la hoja y mira las mesas con `plano --mirar`: %s" % pz[:300])
guia_juez = open(os.path.join(RAIZ, "referencias", "roles", "historia-oyente", "plano.md"), encoding="utf-8").read()
guia_corr = open(os.path.join(RAIZ, "referencias", "roles", "video-realizador", "corregir.md"), encoding="utf-8").read()
js_ = open(os.path.join(RAIZ, ".claude", "workflows", "plano.js"), encoding="utf-8").read()
clases = set(re.findall(r"'([a-z]+)'", re.search(r"clase: \{ type: 'string', enum: \[([^\]]+)\]", js_).group(1)))
ok("pantalla" in clases and all("`%s`" % c in guia_juez for c in clases), "cada clase del juez en plano.js está en su guía: %s" % sorted(clases))
ok("`pantalla`" in guia_corr and "--mirar" in guia_juez, "la guía del juez nombra `--mirar` y la de corregir sabe qué es `pantalla`")
ayuda = __import__("subprocess").run([sys.executable, os.path.join(RAIZ, "scripts", "video.py"), "plano", "--help"], capture_output=True, text=True).stdout
ok("--mirar" in ayuda, "`video.py plano --mirar` existe")
for nombre, p in (("plano", pp), ("retoque", pr), ("juez", pj)):
    ok("flujo-mesa.md" not in p, "%s: la directiva ya no manda a leer referencias/flujo-mesa.md entero" % nombre)
js = open(os.path.join(RAIZ, ".claude", "workflows", "plano.js"), encoding="utf-8").read()
modos = {m for lista in re.findall(r"guia\('video-realizador'((?:,\s*'[a-z0-9-]+')+)\)", js) for m in re.findall(r"'([a-z0-9-]+)'", lista)}
ok(modos >= {"plano", "piezas", "corregir"} and all(os.path.isfile(os.path.join(RAIZ, "referencias", "roles", "video-realizador", m + ".md")) for m in modos),
   "cada modo que plano.js nombra tiene su archivo: %s" % sorted(modos))

for x in F:
    print("FALLA " + x)
print("plano_workflow: %s" % ("ok" if not F else "%d falla(s)" % len(F)))
sys.exit(1 if F else 0)
