#!/usr/bin/env python3
"""El registro de reglas (scripts/reglas/<flujo>.json) y el código dicen lo mismo, sin leer ninguna guía:

  1. cada registro está sano (`reglas.py <flujo> --check`: campos, ids únicos, sin historial, cada regla corta);
  2. cada regla del registro vive en el código del flujo (su sigla aparece en un script);
  3. cada regla que el código del flujo nombra en un mensaje está en el registro: un gate nuevo trae su línea;
  4. la tabla de un rol cabe en su presupuesto (TABLA_MAX palabras): lo que no cabe va «a demanda»;
  5. `<flujo>.py reglas` imprime la misma tabla, filtra por gate y por id, y rechaza un rol o un id que no existe.

Uso: python3 scripts/pruebas/reglas_registro.py · exit 0 ok · 1 falla
"""
import glob
import os
import re
import subprocess
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import reglas as RG  # noqa: E402

# flujo → (el script cuyas reglas son suyas, el patrón de sus siglas)
FLUJOS = {"historia": ("historia.py", r"H\d+[a-z]?"), "mesa": ("video_hf.py", r"MV\d+[a-z]?"), "teatrino": ("teatrino_gates.py", r"TT\d+[a-z]?")}
TABLA_MAX = 1700
F = []


def ok(cond, que):
    if not cond:
        F.append(que)
    return bool(cond)


def correr(*args):
    p = subprocess.run([sys.executable] + list(args), cwd=RAIZ, capture_output=True, text=True)
    return p.returncode, p.stdout + p.stderr


codigo = "\n".join(open(p, encoding="utf-8").read() for p in sorted(glob.glob(os.path.join(RAIZ, "scripts", "*.py"))))
ok(set(RG.flujos()) == set(FLUJOS), "cada registro de scripts/reglas/ tiene su fila en FLUJOS de esta prueba: %s" % RG.flujos())
for flujo, (script, sigla) in FLUJOS.items():
    reg = RG.cargar(flujo)
    ok(RG.revisar(reg) == [], "%s: el registro está sano: %s" % (flujo, RG.revisar(reg)[:3]))
    ids = {r["id"] for r in reg["reglas"]}
    huerfanas = sorted(i for i in ids if not re.search(r"\b%s\b" % re.escape(i), codigo))
    ok(not huerfanas, "%s: reglas del registro que ningún script nombra: %s" % (flujo, huerfanas))
    propio = open(os.path.join(RAIZ, "scripts", script), encoding="utf-8").read()
    # las que el script nombra al empezar un mensaje: "H16 …", "AVISO H16 …", 'FALLA H7b …'
    nombradas = set(re.findall(r"[\"'](?:AVISO |FALLA |ERROR )?(%s)[ :]" % sigla, propio))
    sin_fila = sorted(nombradas - ids)
    ok(not sin_fila, "%s: %s nombra reglas que no están en scripts/reglas/%s.json: %s (añade su fila: id, nombre, grupo, donde, roles, exige)"
       % (flujo, script, flujo, sin_fila))
    roles = sorted({x for r in reg["reglas"] for x in r["roles"]})
    for rol in roles:
        n = len(RG.texto(reg, rol).split())
        ok(n <= TABLA_MAX, "%s: la tabla del %s tiene %d palabras (máximo %d): acorta un `exige` o pasa un grupo a `a_demanda`" % (flujo, rol, n, TABLA_MAX))
    rol = "guionista" if "guionista" in roles else roles[0]
    script = reg.get("script") or script   # el script que lleva el subcomando `reglas` (la mesa: video.py)
    rc, sal = correr("scripts/%s" % script, "reglas", "--para", rol)
    ok(rc == 0 and sal == RG.texto(reg, rol), "%s.py reglas --para %s imprime la tabla del registro" % (flujo, rol))
    una = sorted(ids)[0]
    rc, sal = correr("scripts/%s" % script, "reglas", una)
    ok(rc == 0 and ("**%s**" % una) in sal and sal.count("\n- **") == 1, "%s.py reglas %s imprime solo esa" % (flujo, una))
    demanda = [r for r in reg["reglas"] if r.get("a_demanda")]
    if demanda:
        t = RG.texto(reg, demanda[0]["roles"][0])
        ok(("**%s**" % demanda[0]["id"]) not in t and ("%s %s" % (demanda[0]["id"], demanda[0]["nombre"])) in t, "una regla a demanda solo se nombra en la tabla del rol")
        ok(("**%s**" % demanda[0]["id"]) in RG.texto(reg, ids={demanda[0]["id"]}), "…y sale entera cuando se pide por su id")
    gate = reg["reglas"][0]["donde"][0]
    rc, sal = correr("scripts/%s" % script, "reglas", "--gate", gate)
    ok(rc == 0 and all(gate in l for l in sal.split("\n") if l.startswith("- **")), "%s.py reglas --gate filtra por gate" % flujo)
    ok(correr("scripts/%s" % script, "reglas", "--para", "nadie")[0] == 2 and correr("scripts/%s" % script, "reglas", "Z99")[0] == 2, "%s.py reglas rechaza un rol o un id que no existe" % flujo)
    # negativos del propio registro: historial y prosa larga no entran
    mal = dict(reg, reglas=[dict(reg["reglas"][0], exige="pasó en la pieza tal (m317, 2026-11-17) y por eso se pide")])
    ok(any("historial" in x for x in RG.revisar(mal)), "negativo: un id de mejora o una fecha en una regla")
    mal = dict(reg, reglas=[dict(reg["reglas"][0], exige="palabra " * (RG.EXIGE_MAX + 1))])
    ok(any("palabras" in x for x in RG.revisar(mal)), "negativo: una regla de más de EXIGE_MAX palabras")
    mal = dict(reg, reglas=[reg["reglas"][0], reg["reglas"][0]])
    ok(any("repetida" in x for x in RG.revisar(mal)), "negativo: una regla repetida")

for x in F:
    print("FALLA " + x)
print("reglas_registro: %s" % ("ok" if not F else "%d falla(s)" % len(F)))
sys.exit(1 if F else 0)
