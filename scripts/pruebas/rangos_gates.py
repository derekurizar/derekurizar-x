#!/usr/bin/env python3
"""Pruebas de m594: los documentos de /video-3d no se contradicen entre sí ni con el código (sin render, < 3 s).

  último-gate      video3d.C3D_ULTIMO y maqueta3d.M3D_ULTIMO son el gate más alto que el código nombra de verdad (un gate
                   nuevo sin subir la constante falla aquí); el mensaje OK de `maqueta3d.py check` sale de la constante
  rangos           check_workflows.rangos_mal: un rango completo con otro número muerde (C3D1–C3D19, M3D1–M3D19, `3C1`–`3C13`)
                   y uno parcial (M3D15–M3D19) no; los archivos reales de RANGOS_3D están al día
  reglas-crítico   el patrón de `regla` de video3d.js admite 3C1…3C<N> de la guía del crítico 3D y ni una más
  núcleo           armar_workflows: el bloque entero no lleva los marcadores, el de solo núcleo no lleva la verificación,
                   y un marcador sin cerrar en workflow_comun.js es un error (negativo)
  constructor      el tope de vueltas del constructor es el mismo número en su agente y en su guía
  digesto          la guía no dice a la vez «corre» y «no corras» historia.py digesto en la investigación
  escenas          ESCENAS[1] = 9 es el piso del tope (C3D1): 9 hasta 69 s, 12 a 90 s; con 12 escenas un video de 60 s falla
                   y uno de 90 s pasa esa regla

Uso: python3 scripts/pruebas/rangos_gates.py   · exit 0 ok · 1 falla
"""
import copy
import json
import os
import re
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import armar_workflows as AW  # noqa: E402
import check_workflows as CW  # noqa: E402
import maqueta3d as M3  # noqa: E402
import video3d as V3  # noqa: E402

F = []


def ok(cond, que):
    if not cond:
        F.append(que)
    return bool(cond)


def leer(rel):
    with open(os.path.join(RAIZ, rel), encoding="utf-8") as fh:
        return fh.read()


def mas_alto(familia, archivos):
    return max(int(n) for a in archivos for n in re.findall(r"\b%s(\d+)\b" % familia, leer(a)))


def main():
    # ── último-gate: la constante es lo que el código nombra
    c3d = mas_alto("C3D", ["scripts/video3d.py", "scripts/video3d_modos.py", "scripts/express.py"])
    m3d = mas_alto("M3D", ["scripts/maqueta3d.py", "scripts/maqueta_tramos.py", "scripts/maqueta_escena.py"])
    ok(V3.C3D_ULTIMO == c3d, "video3d.C3D_ULTIMO = %d y el gate C3D más alto del código es C3D%d" % (V3.C3D_ULTIMO, c3d))
    ok(M3.M3D_ULTIMO == m3d, "maqueta3d.M3D_ULTIMO = %d y el gate M3D más alto del código es M3D%d" % (M3.M3D_ULTIMO, m3d))
    ok('"M3D1–M3D%s OK' in leer("scripts/maqueta3d.py") and "str(M3D_ULTIMO)" in leer("scripts/maqueta3d.py") and '"19"' not in
       re.search(r"def cmd_check\(a\):.*?return 1 if fallas else 0", leer("scripts/maqueta3d.py"), re.S).group(0),
       "el mensaje OK de maqueta3d.py check sale de M3D_ULTIMO (antes llevaba «19» escrito a mano)")
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "maqueta3d.py"), "check", os.path.join(M3.MOTOR, "fixture", "maqueta.json")],
                       capture_output=True, text=True, cwd=RAIZ)
    ok(r.returncode == 0 and "M3D1–M3D12, M3D14 OK" in r.stdout, "check de un mundo solo dice los gates que le tocan: %s" % r.stdout.strip()[-120:])
    # una maqueta de video (video: true) corre hasta el último: el mensaje lo dice con la constante
    m = json.loads(leer(os.path.relpath(M3.FIXTURE_TRAMOS, RAIZ)))
    with tempfile.TemporaryDirectory() as tmp:
        ruta = os.path.join(tmp, "maqueta.json")
        json.dump(dict(m, video=True), open(ruta, "w", encoding="utf-8"))
        r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "maqueta3d.py"), "check", ruta], capture_output=True, text=True, cwd=RAIZ)
        ok(("M3D1–M3D%d OK" % M3.M3D_ULTIMO in r.stdout) if r.returncode == 0 else "falla(s)" in r.stdout,
           "check de un video con tramos nombra M3D1–M3D%d: %s" % (M3.M3D_ULTIMO, r.stdout.strip()[-160:]))

    # ── rangos: el cotejo muerde y los archivos reales están al día
    ult = {"C3D": 20, "M3D": 21, "3C": 14}
    ok(CW.rangos_mal("guion --check (C3D1–C3D20, V2–V5, M3D1–M3D21) y `3C1`–`3C14` o `C1`–`C12`", ult) == [], "un texto al día no da rangos malos")
    ok(CW.rangos_mal("gates C3D1–C3D19 del guion", ult) == [("C3D", 19, 20)], "negativo: C3D1–C3D19 con C3D20 vivo muerde")
    ok(CW.rangos_mal("imprime «M3D1–M3D19 OK»", ult) == [("M3D", 19, 21)], "negativo: M3D1–M3D19 con M3D21 vivo muerde")
    ok(CW.rangos_mal("Reglas de las faltas: `3C1`–`3C13` o `C1`–`C12`.", ult) == [("3C", 13, 14)], "negativo: `3C1`–`3C13` (con comillas invertidas) muerde")
    ok(CW.rangos_mal("la escena viva (M3D15–M3D19), M3D4–M3D6 y 3C9–3C11", ult) == [], "un rango parcial no empieza en 1: no cuenta")
    import glob
    for patron in CW.RANGOS_3D:
        for ruta in sorted(glob.glob(os.path.join(RAIZ, patron))):
            mal = CW.rangos_mal(open(ruta, encoding="utf-8").read(), {"C3D": V3.C3D_ULTIMO, "M3D": M3.M3D_ULTIMO, "3C": CW.reglas_critico_3d(leer(CW.GUIA_CRITICO_3D))})
            ok(not mal, "%s escribe un rango que no es el del código: %s" % (os.path.relpath(ruta, RAIZ), mal))
    for obligatorio in (".claude/workflows/video3d.js", "referencias/flujo-video3d.md", "referencias/roles/video-critico/3d.md"):
        ok(any(os.path.join(RAIZ, obligatorio) in glob.glob(os.path.join(RAIZ, p)) for p in CW.RANGOS_3D), "RANGOS_3D no vigila %s" % obligatorio)

    # ── reglas-crítico: el patrón admite exactamente las de la guía
    n3c = CW.reglas_critico_3d(leer(CW.GUIA_CRITICO_3D))
    pat = CW.patron_regla(leer(".claude/workflows/video3d.js"))
    ok(n3c >= 14, "la guía del crítico 3D define 3C14 («oficio», m615): llega a 3C%d" % n3c)
    ok(pat and all(re.match(pat, "3C%d" % n) for n in range(1, n3c + 1)), "el patrón de `regla` admite 3C1…3C%d: %s" % (n3c, pat))
    ok(pat and not re.match(pat, "3C%d" % (n3c + 1)) and not re.match(pat, "3C0") and not re.match(pat, "NX3"), "negativo: el patrón rechaza 3C%d, 3C0 y NX3" % (n3c + 1))
    ok(CW.reglas_critico_3d("- **3C1 Uno.** x\n- **3C2 Dos.** y\ntexto 3C9 suelto") == 2, "reglas_critico_3d cuenta viñetas, no menciones")
    ok(CW.patron_regla("regla: { type: 'string' }") is None, "negativo: sin patrón, patron_regla da None (W15 lo reporta)")

    # ── núcleo: el bloque común de los workflows que no verifican
    entero, nucleo = AW.bloque_fuente(False), AW.bloque_fuente(True)
    ok(AW.VER_INI not in entero and AW.VER_FIN not in entero and "rechequear" in entero and "conMecanico" in entero, "el bloque entero lleva la verificación y no los marcadores")
    ok(AW.VER_INI not in nucleo and not re.search(r"\b(rechequear|conMecanico|cierreVer|FORMA_ITEM)\b", nucleo) and "conReparacion" in nucleo and "agentRol" in nucleo,
       "el bloque de solo núcleo conserva agentRol y conReparacion y deja fuera la verificación")
    ok(set(AW.SOLO_NUCLEO) <= set(AW.WORKFLOWS) and "hilo.js" not in AW.SOLO_NUCLEO, "SOLO_NUCLEO son workflows de la lista, y hilo.js (que sí verifica) no está")
    original = AW.FUENTE
    with tempfile.TemporaryDirectory() as tmp:
        roto = os.path.join(tmp, "comun.js")
        open(roto, "w", encoding="utf-8").write("const a = 1\n%s\nconst b = 2\n" % AW.VER_INI)
        AW.FUENTE = roto
        try:
            try:
                AW.bloque_fuente(True)
                ok(False, "negativo: un «// <verificacion>» sin cerrar debía fallar")
            except ValueError as e:
                ok("sin cerrar" in str(e), "negativo: el error dice que el marcador quedó sin cerrar: %s" % e)
        finally:
            AW.FUENTE = original

    # ── constructor: un solo tope de vueltas
    topes = {a: sorted(set(re.findall(r"≤ (\d+) vueltas", leer(a)))) for a in (".claude/agents/maqueta-constructor.md", "referencias/roles/maqueta-constructor.md")}
    ok(all(len(v) == 1 for v in topes.values()) and len({tuple(v) for v in topes.values()}) == 1, "el tope de vueltas del constructor es uno solo en su agente y en su guía: %s" % topes)
    ok(topes[".claude/agents/maqueta-constructor.md"] == ["5"], "el tope es 5 (20 de 145 constructores usaron 4–5 vueltas): %s" % topes)

    # ── digesto: una sola instrucción
    guia = leer("referencias/flujo-video3d.md")
    brief = guia[guia.index("### El brief de la investigación"):guia.index("### Escenarios hipotéticos")]
    ok("no corras historia.py digesto" not in brief and "historia.py digesto <TRABAJO> --para investigador" in brief.replace("\n  ", " "),
       "el brief del investigador manda a correr historia.py digesto (ya no dice «no corras»)")
    ok("úsalo en la investigación, no en la referencia visual" in guia, "la guía dice en qué paso sí y en cuál no se corre el digesto")
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "historia.py"), "digesto", os.path.join(RAIZ, "sesiones", "_fixture_video3d"),
                        "--para", "investigador", "--eje", "prueba"], capture_output=True, text=True, cwd=RAIZ)
    ok(r.returncode == 0 and "Ids libres" in r.stdout, "y de verdad sirve en un TRABAJO 3D sin encuadre.json: exit %d %s" % (r.returncode, (r.stdout + r.stderr)[-200:]))

    # ── escenas: el 9 es el piso del tope, no el tope
    ok(V3.ESCENAS == (4, 9) and V3.SEG_POR_ESCENA == 7, "ESCENAS y SEG_POR_ESCENA no cambiaron (el gate C3D1 es el de siempre): %s, %s" % (V3.ESCENAS, V3.SEG_POR_ESCENA))
    import shutil
    fix = tempfile.mkdtemp(prefix="rangos_")   # un TRABAJO mínimo: revisar_guion lee base/datos.json
    os.makedirs(os.path.join(fix, "base"))
    shutil.copyfile(os.path.join(RAIZ, "sesiones", "_fixture_video3d", "datos.json"), os.path.join(fix, "base", "datos.json"))
    g0, st0 = json.loads(leer("sesiones/_fixture_video3d/guion.json")), json.loads(leer("sesiones/_fixture_video3d/video3d.json"))
    g = copy.deepcopy(g0)
    medio = [e for e in g["escenas"] if e.get("tipo") not in ("gancho", "cierre")]
    while len(g["escenas"]) < 12 and medio:   # 12 escenas: se repite una del medio con otro n
        e = copy.deepcopy(medio[0])
        g["escenas"].insert(-1, e)
    for k, e in enumerate(g["escenas"], 1):
        e["n"] = k
    c3d1 = lambda dur: [x for x in V3.revisar_guion(copy.deepcopy(g), dict(st0, duracion_s=dur), fix)[0] if x.startswith("C3D1 ") and "escenas" in x]   # noqa: E731
    ok(len(g["escenas"]) == 12 and c3d1(60), "negativo: 12 escenas en un video de 60 s pasan del tope (9) y C3D1 falla: %s" % c3d1(60))
    ok(not c3d1(90), "12 escenas en un video de 90 s caben en su tope (90 // 7 = 12): %s" % c3d1(90))
    shutil.rmtree(fix, ignore_errors=True)
    ok("PISO del tope" in leer(".claude/workflows/video3d.js") and "PISO del tope" in leer("scripts/video3d.py"), "video3d.js y video3d.py dicen que el 9 es el piso del tope")

    for x in F:
        print("FALLA", x)
    print("rangos_gates: %s" % ("ok" if not F else "%d falla(s)" % len(F)))
    return 1 if F else 0


if __name__ == "__main__":
    sys.exit(main())
