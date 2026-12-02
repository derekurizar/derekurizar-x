#!/usr/bin/env python3
"""m587 · Pruebas de `maqueta_modulo.py similares` y `contrato` (y de su uso en video3d.js y en las guías). Sin render, ≈ 5 s.

  1. similares: con el `cuando` de cada tercer tipo del catálogo, el propio sale entre los 3 primeros (≥ 95 %); un brief
     de cola de carros da `frenar` entre los eventos; --clase y --escala filtran (negativos: ningún evento con --clase
     objeto, ninguno sin esa escala); la CLI deja su RETORNO y una clase rara es uso incorrecto (exit 2).
  2. contrato: para pieza, evento y objeto sale entero (`--check` en 0), entre 1,500 y 3,000 palabras, con lo común
     (el módulo, `ctx`, la ficha, cómo se prueba) y lo de su clase; negativo: sobre una copia de la guía con un trozo
     renombrado, `contrato` dice qué falta y `--check` no pasaría.
  3. video3d.js: el esquema del brief trae `similares` y `briefSinSimilares` avisa sin ellos (node: positivos y negativos);
     el encargo del constructor le pide `contrato` y `similares`; la guía del director y la del constructor los nombran.

Uso: python3 scripts/pruebas/maqueta_similares.py   · exit 0 ok · 1 falla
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
import maqueta3d as M3  # noqa: E402
import maqueta_modulo as MM  # noqa: E402

FALLAS = []


def ok(cond, msg):
    if not cond:
        FALLAS.append(msg)
    return cond


def leer(r):
    with open(os.path.join(RAIZ, r), encoding="utf-8") as fh:
        return fh.read()


def similares():
    V = M3.vocabulario()
    tipos = sorted(t for t, f in V.items() if f.get("cuando"))[::3]
    acierto = [t for t in tipos if t in [x["tipo"] for x in MM.similares(V[t]["cuando"], V[t]["clase"], V=V)]]
    ok(len(acierto) >= 0.95 * len(tipos), "similares: con su propio `cuando`, el tipo sale entre los 3 primeros solo %d de %d" % (len(acierto), len(tipos)))
    r = MM.similares("los carros de un tramo frenan uno tras otro desde un punto: la cola crece hacia atrás", "evento", "esquema")
    ok(len(r) == 3 and "frenar" in [x["tipo"] for x in r], "similares: la cola de carros debería traer `frenar`: %s" % [x["tipo"] for x in r])
    ok(all(x["clase"] == "evento" and "esquema" in x["escalas"] for x in r), "similares: --clase evento --escala esquema no filtró: %s" % r)
    r = MM.similares("los carros frenan y la cola crece", "objeto")
    ok(r and all(x["clase"] == "objeto" for x in r), "similares (negativo): con --clase objeto no puede salir un evento: %s" % [x["tipo"] for x in r])
    r = MM.similares("una falla que se rompe y la onda que se propaga", escala="pais")
    ok(r and all(not x["escalas"] or "pais" in x["escalas"] for x in r), "similares (negativo): --escala pais dejó pasar otra escala: %s" % r)
    p = subprocess.run([sys.executable, "scripts/maqueta_modulo.py", "similares", "un árbol que se mece con el viento", "--clase", "objeto"],
                       cwd=RAIZ, capture_output=True, text=True)
    ret = [l for l in p.stdout.splitlines() if l.startswith("RETORNO ")]
    ok(p.returncode == 0 and ret and len(json.loads(ret[-1][8:])["similares"]) == 3, "similares CLI: exit %d, %s" % (p.returncode, p.stdout[-300:]))
    ok("arbol" in [x["tipo"] for x in json.loads(ret[-1][8:])["similares"]] if ret else False, "similares CLI: el árbol debería traer `arbol`")
    p = subprocess.run([sys.executable, "scripts/maqueta_modulo.py", "similares", "x", "--clase", "nada"], cwd=RAIZ, capture_output=True, text=True)
    ok(p.returncode == 2, "similares (negativo): una clase rara es uso incorrecto (exit 2), dio %d" % p.returncode)


def contrato():
    piden = {"pieza": ("Lo que una pieza publica para sus eventos", "**Las reglas**", "*Fases de una pieza*"),
             "evento": ("**Eventos de lo que se mueve**", "*Fases de una pieza*", "`ctx.faseEscrita"),
             "objeto": ("**Objeto articulado**", "**Objetos**", "*La pose de una flota*")}
    comunes = ("`ctx` (lo que comparte", "**La ficha**", "**Cómo se prueba un módulo**", "Ninguna entrada nueva toca", "*Firmas que no avisan")
    for clase, propios in piden.items():
        txt, faltan = MM.contrato(clase)
        n = len(txt.split())
        ok(not faltan, "contrato %s: la guía ya no tiene %s" % (clase, faltan))
        ok(1500 <= n <= 3000, "contrato %s: %d palabras (≈ 2,000 pedidas; 1,500–3,000)" % (clase, n))
        for x in comunes + propios:
            ok(x in txt, "contrato %s: falta «%s»" % (clase, x))
        ok(txt.count("## Añadir vocabulario") == 1, "contrato %s: cada sección de la guía una sola vez" % clase)
    ok("**Eventos de lo que se mueve**" not in MM.contrato("objeto")[0], "contrato objeto (negativo): no lleva lo que es solo de eventos")
    p = subprocess.run([sys.executable, "scripts/maqueta_modulo.py", "contrato", "--clase", "evento", "--check"], cwd=RAIZ, capture_output=True, text=True)
    ok(p.returncode == 0 and "MAQ.EVENTOS" in p.stdout, "contrato CLI --check: exit %d" % p.returncode)
    tmp = tempfile.mkdtemp(prefix="contrato_")
    try:
        copia = os.path.join(tmp, "maqueta3d.md")
        shutil.copyfile(MM.GUIA, copia)
        s = open(copia, encoding="utf-8").read().replace("**Cómo se prueba un módulo**", "**Así se prueba un módulo**")
        open(copia, "w", encoding="utf-8").write(s)
        _, faltan = MM.contrato("pieza", copia)
        ok(any("Cómo se prueba" in f for f in faltan), "contrato (negativo): un trozo renombrado en la guía tiene que salir en `faltan`: %s" % faltan)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def orquestacion():
    js = leer(".claude/workflows/video3d.js")
    ok(re.search(r"similares: \{ type: 'array'", js), "video3d.js: el esquema del brief no trae `similares`")
    linea = next((l for l in js.splitlines() if l.startswith("const briefSinSimilares")), None)
    if ok(linea, "video3d.js: falta briefSinSimilares"):
        casos = [({"id": "b1"}, True), ({"id": "b1", "similares": []}, True), ({"id": "b1", "similares": [{"tipo": "frenar"}]}, True),
                 ({"id": "b1", "similares": [{"tipo": "frenar", "por_que_no": "no crece hacia atrás"}]}, False),
                 ({"id": "b1", "modificar": True}, False)]
        prog = linea + "\nconsole.log(JSON.stringify(%s.map((c) => briefSinSimilares(c))))" % json.dumps([c for c, _ in casos])
        p = subprocess.run(["node", "-e", prog], capture_output=True, text=True)
        ok(p.returncode == 0 and json.loads(p.stdout) == [e for _, e in casos], "briefSinSimilares: %s %s" % (p.stdout.strip(), p.stderr[-200:]))
    ok("sinSim = lista.filter(briefSinSimilares)" in js and "AVISO m587" in js, "video3d.js: construir no avisa de un brief sin similares")
    ok("maqueta_modulo.py contrato --clase" in js and "maqueta_modulo.py similares" in js, "video3d.js: el encargo del constructor no pide contrato y similares")
    ag = leer(".claude/agents/maqueta-constructor.md")
    gu = leer("referencias/roles/maqueta-constructor.md")
    for nombre, t in (("el agente", ag), ("la guía del constructor", gu)):
        ok("maqueta_modulo.py contrato --clase" in t and "maqueta_modulo.py similares" in t, "%s no nombra contrato y similares" % nombre)
    ok("§ «Añadir vocabulario» (el módulo" not in gu, "la guía del constructor todavía manda leer el § entero")
    ok("maqueta_modulo.py similares" in leer("referencias/roles/video3d-director.md") and
       "maqueta_modulo.py similares" in leer("referencias/roles/video3d-director/direccion.md"), "las guías del director no piden similares")


def main():
    similares()
    contrato()
    orquestacion()
    for f in FALLAS:
        print("FALLA", f)
    print("[maqueta_similares] %s" % ("ok" if not FALLAS else "%d falla(s)" % len(FALLAS)))
    return 1 if FALLAS else 0


if __name__ == "__main__":
    sys.exit(main())
