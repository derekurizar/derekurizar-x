#!/usr/bin/env python3
"""/historia · las directivas del guionista en historia.js, con agentes simulados (sin agentes, red ni créditos).

El guionista lee su núcleo y SOLO el archivo de su modo: la directiva dice el modo y los parámetros de la corrida, no
vuelve a contar la guía. Se comprueba sobre el Workflow corriendo de verdad (el arnés de video3d_workflow.py):

  · guion nuevo → MODO escribir, con escribir.md y escenas.md y los límites de la pieza
  · retoque     → MODO corregir, con corregir.md y las notas del usuario; nunca la orden de escribir
  · una parte de serie → además serie.md y los límites de una parte
  · cada archivo de modo que una directiva nombra existe

Uso: python3 scripts/pruebas/historia_workflow.py · exit 0 ok · 1 falla
"""
import importlib.util
import os
import re
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
spec = importlib.util.spec_from_file_location("vw", os.path.join(RAIZ, "scripts", "pruebas", "video3d_workflow.py"))
VW = importlib.util.module_from_spec(spec)
spec.loader.exec_module(VW)

T = "sesiones/historia-prueba-wf"
G = {"archivo": T + "/guion.json", "gate": "ok", "fallas": [], "escenas": 11, "tipos": ["gancho"] + ["foto"] * 10, "actos": 3, "palabras": 350,
     "segun": 1, "rotulos": 2, "hilos_pagados": 2, "hilos_fuera": 0, "estimado_s": 150, "explica_sin_animacion": [], "secuencias": 4}
F = []


def ok(cond, que):
    if not cond:
        F.append(que)
    return bool(cond)


def caso(nombre, args, guion=G):
    return {"nombre": nombre, "archivo": "historia.js", "args": dict({"trabajo": T, "tema": "Prueba"}, **args), "respuestas": {"guionista": guion}}


R = VW.correr([
    caso("guion", {"desde": "guion", "gancho": "g1"}),
    caso("retoque", {"desde": "retoque", "notas": "cambia la escena 4"}, dict(G, voces_cambiadas=[4], cierre_elegido_por="usuario")),
    caso("serie", {"desde": "guion", "gancho": "g1", "serie": {"parte": 1, "de": 3, "titulo": "Uno", "siguiente": {"titulo": "Dos"}}}, dict(G, palabras=220, estimado_s=90)),
])
R = R if isinstance(R, dict) else {c: x for c, x in zip(("guion", "retoque", "serie"), R)}
prompt = lambda n: next((c["prompt"] for c in (R.get(n) or {}).get("llamadas", []) if c["label"] == "guionista"), "")  # noqa: E731
tipo = lambda n: next((c.get("agentType") for c in (R.get(n) or {}).get("llamadas", []) if c["label"] == "guionista"), "")  # noqa: E731
pg, pr, ps = prompt("guion"), prompt("retoque"), prompt("serie")
ok(tipo("guion") == "historia-guionista" and "MODO escribir" in pg and "SOLO escribir.md y escenas.md" in pg and "320–400 palabras" in pg
   and "narracion " + T + " --check" in pg and "guion " + T + " --check" in pg, "guion nuevo: modo escribir con sus dos archivos, los límites y los dos gates: %s" % pg[:300])
ok("MODO corregir · RETOQUE" in pr and "SOLO corregir.md" in pr and "«cambia la escena 4»" in pr and "MODO escribir" not in pr and "escribir.md" not in pr
   and "cierre_elegido_por" in pr, "retoque: modo corregir con las notas, sin la orden de escribir: %s" % pr[:300])
ok("serie.md" in ps and "escribir.md" in ps and "190–250 palabras" in ps and "MODO SERIE" in ps, "parte de serie: suma serie.md y los límites de una parte: %s" % ps[:300])
ok(len(pg.split()) < 170, "la directiva de un guion nuevo dice el modo y los parámetros, no la guía (%d palabras)" % len(pg.split()))
js = open(os.path.join(RAIZ, ".claude", "workflows", "historia.js"), encoding="utf-8").read()
modos = {m for lista in re.findall(r"guia\('historia-guionista'((?:,\s*'[a-z0-9-]+')+)\)", js) for m in re.findall(r"'([a-z0-9-]+)'", lista)}
ok(modos >= {"escribir", "escenas", "corregir", "cinco-cierres", "serie"} and all(os.path.isfile(os.path.join(RAIZ, "referencias", "roles", "historia-guionista", m + ".md")) for m in modos),
   "cada modo que historia.js nombra tiene su archivo: %s" % sorted(modos))
ok(js.count("agentRol(directivaCorregir +") == 4 and "agentRol(directivaGuion +\n    ` CORRECCIÓN" not in js, "las cuatro correcciones parten de la directiva de corregir, no de la de escribir")

for x in F:
    print("FALLA " + x)
print("historia_workflow: %s" % ("ok" if not F else "%d falla(s)" % len(F)))
sys.exit(1 if F else 0)
