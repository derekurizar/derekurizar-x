#!/usr/bin/env python3
"""reglas.py — la tabla de las reglas con código de un flujo, sacada del registro y no de una guía.

Cada gate (`<flujo>.py guion --check`, `narracion --check`, `hechos --check`…) hace cumplir reglas con sigla (H16, H37).
Antes cada guía de rol las volvía a contar en prosa: entre la mitad y tres cuartos de una guía era la narración de
reglas que el código ya comprobaba, y cada mejora añadía un párrafo. Ahora la regla se escribe UNA vez, en
scripts/reglas/<flujo>.json (id, nombre, qué exige, qué gate la comprueba, a qué rol le toca), y quien la necesita la
pide:

  python3 scripts/reglas.py historia --para guionista     la tabla de un rol (lo que su gate le va a medir)
  python3 scripts/reglas.py historia H16 H19              una o varias reglas
  python3 scripts/reglas.py historia --gate "guion --check"   las de un gate
  python3 scripts/reglas.py historia --check              el registro está sano (también lo corre la batería)
  python3 scripts/historia.py reglas …                    lo mismo, desde el script del flujo

El registro no lleva fechas ni ids de mejora (eso es historial: referencias/historial.md) y cada `exige` cabe en
EXIGE_MAX palabras: dice el límite y el arreglo, no la anécdota. scripts/pruebas/reglas_registro.py comprueba que cada
regla del registro viva en el código y que cada regla que el código nombra esté en el registro.

Sin dependencias: stdlib. Exit 0 ok · 1 falla · 2 uso incorrecto.
"""
import argparse
import glob
import json
import os
import re
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIR = os.path.join(RAIZ, "scripts", "reglas")
EXIGE_MAX = 75          # palabras por regla
RE_HISTORIAL = re.compile(r"\bm\d{3,4}\b|\b20\d\d-\d\d-\d\d\b|\busuario,|\bdesde el \d")


def flujos():
    return sorted(os.path.basename(p)[:-5] for p in glob.glob(os.path.join(DIR, "*.json")))


def cargar(flujo):
    with open(os.path.join(DIR, flujo + ".json"), encoding="utf-8") as f:
        return json.load(f)


def elegir(reg, para=None, gate=None, ids=None):
    """Las reglas del registro que pide el filtro, en el orden de sus grupos."""
    orden = {g[0]: i for i, g in enumerate(reg.get("grupos") or [])}
    out = [r for r in reg["reglas"]
           if (not para or para in r["roles"]) and (not gate or gate in r["donde"]) and (not ids or r["id"] in ids)]
    return sorted(out, key=lambda r: (orden.get(r.get("grupo"), 99), reg["reglas"].index(r)))


def texto(reg, para=None, gate=None, ids=None):
    """La tabla en Markdown llano: un bloque por grupo, una línea por regla (`id nombre — exige · gate`)."""
    rs = elegir(reg, para, gate, ids)
    titulos = dict(reg.get("grupos") or [])
    lineas, grupo = [], None
    demanda = {}   # grupo → reglas que solo se nombran (se piden por su id cuando hacen falta)
    for r in rs:
        if r.get("a_demanda") and not ids and not gate:
            demanda.setdefault(r.get("grupo"), []).append(r)
            continue
        if r.get("grupo") != grupo:
            grupo = r.get("grupo")
            lineas.append("\n## %s" % titulos.get(grupo, grupo or "Reglas"))
        donde = " · ".join(d for d in r["donde"] if not gate or d == gate)
        lineas.append("- **%s** %s — %s [%s]" % (r["id"], r["nombre"], r["exige"], donde))
    for g, lista in demanda.items():
        lineas.append("\n## %s (se piden cuando el guion las usa)" % titulos.get(g, g))
        lineas.append("%s → `python3 scripts/%s reglas %s`" % (" · ".join("%s %s" % (r["id"], r["nombre"]) for r in lista), reg.get("script") or reg["flujo"] + ".py", lista[0]["id"]))
    cab = "# Reglas con código de %s%s%s (%d)" % (reg.get("titulo") or "/" + reg["flujo"], " para el %s" % para if para else "", " en `%s`" % gate if gate else "", len(rs))
    pie = (reg.get("ademas") or {}).get(para or "")
    return "\n".join([cab, "El gate las comprueba todas y su mensaje de FALLA dice el arreglo: esta tabla es para escribir bien a la primera."]
                     + lineas + (["", pie] if pie and not ids else [])) + "\n"


def revisar(reg):
    """Lo que hace sano a un registro: ids únicos, campos completos, grupos y roles que existen, sin historial, corto."""
    f, vistos = [], set()
    grupos = {g[0] for g in reg.get("grupos") or []}
    for r in reg.get("reglas") or []:
        i = r.get("id")
        for campo in ("id", "nombre", "grupo", "donde", "roles", "exige"):
            if not r.get(campo):
                f.append("%s sin %s" % (i, campo))
        if i in vistos:
            f.append("%s repetida" % i)
        vistos.add(i)
        if r.get("grupo") not in grupos:
            f.append("%s: grupo %r no está en `grupos`" % (i, r.get("grupo")))
        n = len(str(r.get("exige") or "").split())
        if n > EXIGE_MAX:
            f.append("%s: `exige` tiene %d palabras (máximo %d): el límite y el arreglo, no la anécdota" % (i, n, EXIGE_MAX))
        m = RE_HISTORIAL.search(" ".join(str(r.get(k) or "") for k in ("nombre", "exige")))
        if m:
            f.append("%s: «%s» es historial (va a referencias/historial.md), no parte de la regla" % (i, m.group(0)))
    return f


def cmd(flujo, a):
    """El subcomando `reglas` de un flujo: lo llaman este script y `<flujo>.py reglas`."""
    try:
        reg = cargar(flujo)
    except OSError:
        print("ERROR: no hay registro de reglas de «%s» (hay: %s)" % (flujo, ", ".join(flujos()) or "ninguno"), file=sys.stderr)
        return 2
    if a.check:
        f = revisar(reg)
        for x in f:
            print("FALLA  " + x)
        print("[reglas %s] %d reglas · %d falla(s)" % (flujo, len(reg["reglas"]), len(f)))
        return 1 if f else 0
    roles = sorted({x for r in reg["reglas"] for x in r["roles"]})
    if a.para and a.para not in roles:
        print("ERROR: --para %s: los roles con reglas en /%s son %s" % (a.para, flujo, ", ".join(roles)), file=sys.stderr)
        return 2
    ids = set(a.ids or [])
    faltan = ids - {r["id"] for r in reg["reglas"]}
    if faltan:
        print("ERROR: %s no está(n) en el registro de /%s" % (", ".join(sorted(faltan)), flujo), file=sys.stderr)
        return 2
    if a.json:
        print(json.dumps(elegir(reg, a.para, a.gate, ids), ensure_ascii=False, indent=1))
    else:
        sys.stdout.write(texto(reg, a.para, a.gate, ids))
    return 0


def argumentos(p):
    p.add_argument("ids", nargs="*", metavar="ID", help="una o varias reglas (H16 H19); sin ids, todas las del filtro")
    p.add_argument("--para", metavar="ROL", help="solo las que le tocan a un rol (guionista, gancho, verificador, editor…)")
    p.add_argument("--gate", metavar="GATE", help="solo las que comprueba un gate («guion --check»)")
    p.add_argument("--json", action="store_true")
    p.add_argument("--check", action="store_true", help="revisa el registro (ids, campos, sin historial, cada regla corta)")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("flujo", help="el flujo del registro: " + ", ".join(flujos()))
    argumentos(ap)
    a = ap.parse_args()
    return cmd(a.flujo, a)


if __name__ == "__main__":
    sys.exit(main())
