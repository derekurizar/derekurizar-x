#!/usr/bin/env python3
"""Pruebas del digesto por modo de /video-3d (m585): `video3d.py digesto <T> --para director --modo <modo>`, `--para critico`,
`--ficha` y `--lugares`. Sin render, sin red y sin agentes (< 10 s). Corre sobre copias de la maqueta de prueba
(sesiones/_fixture_video3d) en un directorio temporal: no toca ninguna sesión.

  entero        sin banderas el digesto sale como siempre: el catálogo completo y los lugares de todos los sets
  por modo      cada modo pesa mucho menos que el entero y trae lo suyo: DIRECCIÓN, todo el catálogo en una línea por tipo
                (sin parámetros) y cada set resumido; GUION, la ficha completa SOLO de lo que el guion usa, los lugares del
                set usado y el caption; GANCHOS, la rotación; CIERRES, sin catálogo; CORRECCIÓN, el resto por su nombre
  una salida    ninguna línea pasa de 2,000 caracteres (Read corta ahí): las listas de lugares van en renglones
  saga          el `modo` de video3d.json (pueblo) y la verificación de un escenario (hipotesis) salen como «MODO DE SAGA»
                con su archivo de guía; un trabajo recién preparado en modo pueblo solo ve la escala esquema
  sueltos       --ficha (un tipo que existe; negativo: uno que no, exit 1 con parecidos) y --lugares (con filtro, varias
                búsquedas con coma; negativos: sin resultados exit 1, set que no existe exit 2)
  uso           negativos: --para director sin --modo y --para critico con --modo salen con exit 2

Uso: python3 scripts/pruebas/video3d_digesto.py [-v]   · exit 0 ok · 1 falla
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
import video3d as V3  # noqa: E402

FIX = os.path.join(RAIZ, "sesiones", "_fixture_video3d")
FALLAS = []


def ok(cond, msg):
    if not cond:
        FALLAS.append(msg)
    return bool(cond)


def digesto(trabajo, *args):
    p = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "video3d.py"), "digesto", trabajo] + list(args), capture_output=True, text=True, cwd=RAIZ)
    return p.returncode, p.stdout, p.stderr


def copia(tmp, nombre, con_guion=True, **estado):
    t = os.path.join(tmp, nombre)
    os.makedirs(os.path.join(t, "base"))
    shutil.copyfile(os.path.join(FIX, "datos.json"), os.path.join(t, "base", "datos.json"))
    if con_guion:
        shutil.copyfile(os.path.join(FIX, "guion.json"), os.path.join(t, "guion.json"))
    with open(os.path.join(FIX, "video3d.json"), encoding="utf-8") as fh:
        st = json.load(fh)
    st.update(estado)
    with open(os.path.join(t, "video3d.json"), "w", encoding="utf-8") as fh:
        json.dump(st, fh, ensure_ascii=False)
    return t


def palabras(s):
    return len(s.split())


def fichas(texto):
    """Los tipos que salen con su ficha completa (la línea trae «Ej.:»)."""
    return set(re.findall(r"^- `([a-z0-9_]+)` \[[^\]]*\] .*Ej\.: ", texto, re.M))


def main():
    verboso = "-v" in sys.argv
    V = M3.vocabulario()
    tmp = tempfile.mkdtemp(prefix="dig3d_")
    try:
        t = copia(tmp, "video3d-prueba")
        usados, escalas, sets = V3.citados_en_sesion(t)
        ok(usados and "pais" in escalas and "guatemala" in sets and "pais" in usados, "citados_en_sesion: la maqueta de prueba usa tipos, la escala pais y el set guatemala: %s %s %s" % (sorted(usados), escalas, sets))

        # ── entero: como siempre ──
        rc, entero, _ = digesto(t)
        ok(rc == 0 and "## Set `guatemala`: " in entero and "## Set `norte`: " in entero and len(fichas(entero)) == len(V) and "Digesto para el" not in entero,
           "sin banderas el digesto sale entero (todos los sets y las %d fichas): %d fichas" % (len(V), len(fichas(entero))))

        # ── por modo ──
        D = {}
        for modo in V3.DIGESTO_MODOS:
            rc, out, err = digesto(t, "--para", "director", "--modo", modo)
            D[modo] = out
            ok(rc == 0 and ("modo %s (m585)" % modo) in out, "digesto --modo %s: rc %d %s" % (modo, rc, err[-200:]))
            ok("## Cifras verificadas" in out, "--modo %s trae las cifras verificadas" % modo)
            largo = max((len(ln) for ln in out.split("\n")), default=0)
            ok(largo <= 2000, "--modo %s: una línea de %d caracteres no se lee de una vez con Read (≤ 2,000)" % (modo, largo))
        rc, critico, _ = digesto(t, "--para", "critico")
        ok(rc == 0 and "## Rotación del gancho" in critico and "## Rendimiento real" in critico and not fichas(critico) and "lo usa este trabajo" not in critico,
           "--para critico: cifras, rotación y rendimiento, sin fichas ni lugares")
        ok(digesto(t, "--modo", "guion")[1] == D["guion"], "--modo sin --para es el del director")
        pesos = {m: palabras(D[m]) for m in D}
        if verboso:
            print("palabras · entero %d · %s · critico %d" % (palabras(entero), " · ".join("%s %d" % kv for kv in pesos.items()), palabras(critico)))
        for modo, tope in (("direccion", 0.50), ("guion", 0.30), ("ganchos", 0.25), ("correccion", 0.15), ("cierres", 0.08)):
            ok(pesos[modo] <= tope * palabras(entero), "--modo %s pesa %d palabras: más del %d %% del entero (%d)" % (modo, pesos[modo], round(tope * 100), palabras(entero)))
        ok(palabras(critico) <= 0.15 * palabras(entero), "--para critico pesa %d palabras: más del 15 %% del entero" % palabras(critico))

        # GUION: ficha completa SOLO de lo que el trabajo usa; los demás eventos, en una línea; el resto, por su nombre
        ok(fichas(D["guion"]) == usados, "--modo guion: ficha completa de lo que el guion usa y de nada más: sobran %s · faltan %s" % (sorted(fichas(D["guion"]) - usados), sorted(usados - fichas(D["guion"]))))
        ajeno = next(f["tipo"] for f in V.values() if f["clase"] == "evento" and "pais" in f["escalas"] and f["tipo"] not in usados and not V3.falta_pieza(f, usados))
        ok(re.search(r"^- `%s` \[[^\]]*\] .*…$" % ajeno, D["guion"], re.M) or re.search(r"^- `%s` \[[^\]]*\] [^.]*$" % ajeno, D["guion"], re.M),
           "--modo guion: un evento que el guion no usa (%s) sale en una línea corta, sin parámetros" % ajeno)
        ok("## Set `guatemala` (pais; lo usa este trabajo)" in D["guion"] and "`caption` (obligatorio, V5)" in D["guion"] and "## Estilos (se decide POR MUNDO" not in D["guion"],
           "--modo guion: los lugares del set usado, el caption y el estilo en una línea")
        ok("--ficha <tipo>" in D["guion"] and "--lugares <set>" in D["guion"], "--modo guion dice cómo pedir una ficha y un lugar sueltos")
        # DIRECCIÓN: todo el catálogo en una línea por tipo, los estilos enteros y cada set resumido
        nuevo = copia(tmp, "video3d-nuevo", con_guion=False)
        rc, dn, _ = digesto(nuevo, "--para", "director", "--modo", "direccion")
        en_linea = set(re.findall(r"^- `([a-z0-9_]+)` \[", dn, re.M))
        ok(rc == 0 and not fichas(dn) and en_linea >= set(V), "--modo direccion (trabajo recién preparado): los %d tipos en una línea cada uno, ninguno con parámetros: faltan %s" % (len(V), sorted(set(V) - en_linea)[:6]))
        ok("## Estilos (se decide POR MUNDO" in dn and "## Los sets" in dn and "lo usa este trabajo" not in dn and "## Rotación del gancho" in dn,
           "--modo direccion: los estilos enteros, cada set en una línea y la rotación")
        if verboso:
            print("palabras · direccion en un trabajo recién preparado %d" % palabras(dn))
        ok(palabras(dn) <= 0.45 * palabras(entero), "--modo direccion en un trabajo nuevo pesa %d palabras: más del 45 %% del entero" % palabras(dn))
        # GANCHOS, CIERRES y CORRECCIÓN
        ok("## Rotación del gancho" in D["ganchos"] and "Por familia" in D["ganchos"] and "## Rotación del gancho" not in D["guion"], "--modo ganchos trae la rotación y lo medido por familia (el de guion, no)")
        ok(not fichas(D["cierres"]) and "no hace falta el catálogo" in D["cierres"] and "Por cierre" in D["cierres"], "--modo cierres: sin catálogo, con lo medido por forma de cierre")
        ok(fichas(D["correccion"]) == usados and "#### Eventos" not in D["correccion"] and "- Eventos (eventos" in D["correccion"], "--modo correccion: lo usado completo y el resto solo por su nombre")

        # ── saga: el modo sale de video3d.json (o de la verificación), como guía ──
        ok("MODO DE SAGA" not in D["guion"], "un /video-3d suelto no anuncia saga")
        pueblo = copia(tmp, "video3d-pueblo", con_guion=False, modo="pueblo")
        rc, dp, err = digesto(pueblo, "--para", "director", "--modo", "direccion")
        ok(rc == 0 and "**MODO DE SAGA `pueblo`**" in dp and "referencias/roles/video3d-director/pueblo.md" in dp and "no del usuario" in dp,
           "modo pueblo en video3d.json → «MODO DE SAGA `pueblo`» con su archivo de guía: rc %d %s" % (rc, err[-200:]))
        ok("en tus escalas (esquema)" in dp and not re.search(r"^- `[a-z0-9_]+` \[pais[ \]]", dp, re.M), "en modo pueblo el catálogo de DIRECCIÓN es solo el de la escala esquema")
        hip = copia(tmp, "video3d-hipotesis")
        with open(os.path.join(hip, "verificacion_red.json"), "w", encoding="utf-8") as fh:
            json.dump({"eje": "red", "hechos": [{"id": "red-h01", "estado": "confirmado", "escenario": {"papel": "calculado", "condicional": "se detendrían"}}]}, fh)
        ok("**MODO DE SAGA `hipotesis`**" in digesto(hip, "--modo", "guion")[1], "una verificación con escenario.papel → «MODO DE SAGA `hipotesis`»")
        ok("MODO DE SAGA" not in digesto(hip, "--para", "critico")[1], "la guía de saga es del director: el digesto del crítico no la anuncia")

        # ── sueltos: --ficha y --lugares ──
        uno = sorted(usados)[0]
        rc, out, _ = digesto(t, "--ficha", uno, "persona")
        ok(rc == 0 and fichas(out) == {uno, "persona"} and "poses:" in out, "--ficha de dos tipos que existen: su ficha completa (con las poses de persona): rc %d" % rc)
        rc, out, _ = digesto(t, "--ficha", "cafetl")
        ok(rc == 1 and "NO está en el catálogo" in out and "`cafetal`" in out, "negativo: --ficha de un tipo que no existe sale con exit 1 y dice los parecidos: rc %d · %s" % (rc, out[:120]))
        rc, out, _ = digesto(t, "--lugares", "guatemala", "zacapa,", "puerto", "barrios")
        ok(rc == 0 and "`zacapa`" in out and "`puerto-barrios`" in out and "`mixco`" not in out, "--lugares con dos búsquedas separadas por coma: rc %d · %s" % (rc, out[:160]))
        rc, out, _ = digesto(t, "--lugares", "guatemala", "zzzzqq")
        ok(rc == 1 and "ninguno" in out, "negativo: --lugares sin resultados sale con exit 1: rc %d" % rc)
        rc, _, err = digesto(t, "--lugares", "atlantida")
        ok(rc == 2 and "no existe el set" in err, "negativo: --lugares de un set que no existe sale con exit 2: rc %d" % rc)

        # ── uso ──
        rc, _, err = digesto(t, "--para", "director")
        ok(rc == 2 and "--modo" in err, "negativo: --para director sin --modo sale con exit 2: rc %d" % rc)
        rc, _, err = digesto(t, "--para", "critico", "--modo", "guion")
        ok(rc == 2, "negativo: --para critico con --modo sale con exit 2: rc %d" % rc)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    for x in FALLAS:
        print("FALLA", x)
    print("video3d_digesto: %s" % ("ok" if not FALLAS else "%d falla(s)" % len(FALLAS)))
    return 1 if FALLAS else 0


if __name__ == "__main__":
    sys.exit(main())
