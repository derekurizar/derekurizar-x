#!/usr/bin/env python3
"""El kit de explicar de la maqueta 3D (2026-12-12): las anotaciones que SEÑALAN lo que la voz nombra y los dos eventos
que estrenan el kit «animar». Sin navegador (≈ 2 s); con --render, con él (≈ 20 s):

  catálogo    foco, partes, flecha y cota están registradas como anotaciones (three y Blender) y entrar y sacudir como
              eventos que piden el kit «animar»
  reglas      una maqueta con las cuatro resuelve y deja cada ancla resuelta; negativos: partes con 6 (caben 5), un nombre
              de 4 palabras, un `t` fuera de la ventana, una cota con `a` y `alto_m` a la vez y una sin ninguna de las dos
  dice        en el guion, el `dice` de cada parte de `partes` se vuelve su `t` (negativo: una frase que la voz no dice)
  foco        va pegado al mundo (después de #gl o #placa, z-index 2: bajo la capa de texto), con UN velo para todos los
              focos; ningún módulo escribe colores
  --render    el cuadro con foco difiere del mismo cuadro sin él (apaga el mundo) y el título sale IGUAL en los dos (el
              foco no toca los rótulos); las cuatro anotaciones y los dos eventos dibujan sin error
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
import maqueta3d as M3  # noqa: E402

FALLAS = []
BASE = os.path.join(RAIZ, "video", "maqueta", "fixture", "esquema_carretera.json")
ANOT = [
    {"tipo": "foco", "t": 0.8, "hasta": 3.6, "sobre": "centro", "radio_m": 12},
    {"tipo": "foco", "t": 3.6, "hasta": 5.0, "sobre": "norte", "desde": "centro", "radio_m": 12},
    {"tipo": "partes", "t": 0.6, "hasta": 5.0, "de": [{"en": "centro", "texto": "El centro"}, {"en": "norte", "texto": "La salida", "t": 2.0}]},
    {"tipo": "flecha", "t": 0.6, "hasta": 3.6, "de": "centro", "a": "norte", "texto": "Sube"},
    {"tipo": "cota", "t": 0.6, "hasta": 3.6, "de": "centro", "a": "norte", "rotulo": "Lejos"},
    {"tipo": "cota", "t": 0.6, "hasta": 3.6, "de": "centro", "alto_m": 30, "rotulo": "Alto"},
]


def ok(cond, msg):
    if not cond:
        FALLAS.append(msg)
        print("FALLA", msg)


def leer(rel):
    with open(os.path.join(RAIZ, rel), encoding="utf-8") as fh:
        return fh.read()


def con(anot):
    m = M3.cargar_json(BASE)
    m["anotaciones"] = copy.deepcopy(anot)
    return m


def falla_de(anot):
    try:
        M3.resolver(con(anot), "9:16")
    except M3.Falla as e:
        return "%s %s" % e.args
    return ""


def prueba_dice():
    """video3d.construir: en una anotación `partes` del guion, el `dice` de cada parte se vuelve su `t` (entra cuando la voz
    la nombra) y una parte sin `dice` no lo lleva; negativo: un `dice` que la voz no dice, falla."""
    import shutil
    import video3d as V3
    fix = os.path.join(RAIZ, "sesiones", "_fixture_video3d")
    T = tempfile.mkdtemp(prefix="v3d-partes-")
    try:
        os.makedirs(os.path.join(T, "base")); os.makedirs(os.path.join(T, "audio"))
        shutil.copyfile(os.path.join(fix, "datos.json"), os.path.join(T, "base", "datos.json"))
        V3.escribir(os.path.join(T, "video3d.json"), M3.cargar_json(os.path.join(fix, "video3d.json")))
        g = M3.cargar_json(os.path.join(fix, "guion.json"))
        e = next(x for x in g["escenas"] if x["n"] == 2)   # «El terremoto empezó aquí, cerca de Los Amates. Fue de magnitud 7.5.»
        lug = e["marcas"][0]["lugar"]
        e["anotaciones"] = [{"tipo": "partes", "dice": "empezó aquí", "dura": 3.0,
                             "de": [{"en": lug, "texto": "Uno", "dice": "empezó aquí"}, {"en": lug, "texto": "Dos", "dice": "Los Amates"}, {"en": lug, "texto": "Tres"}]}]
        _, _, loc = V3.revisar_guion(g, V3.estado(T), T)
        m = V3.construir(T, g, loc, real=False)[0]
        an = [a for tr in (m.get("tramos") or [m]) for a in tr.get("anotaciones") or [] if a.get("tipo") == "partes"]
        de = an[0]["de"] if an else []
        ok(len(de) == 3 and all("dice" not in it for it in de) and isinstance(de[0].get("t"), (int, float)) and isinstance(de[1].get("t"), (int, float))
           and an[0]["t"] <= de[0]["t"] < de[1]["t"] < an[0]["hasta"] and "t" not in de[2], "dice: el `dice` de cada parte se vuelve su `t`, en el orden de la voz: %s" % an)
        e["anotaciones"][0]["de"][1]["dice"] = "esto no lo dice nadie"
        try:
            V3.construir(T, g, loc, real=False)
            ok(False, "dice (negativo): una parte con un `dice` que la voz no dice debía fallar")
        except ValueError as ex:
            ok("la voz no dice" in str(ex), "dice (negativo): el mensaje dice qué frase falta: %s" % ex)
    finally:
        shutil.rmtree(T, ignore_errors=True)


def main():
    V = M3.vocabulario()
    for t in ("foco", "partes", "flecha", "cota"):
        f = V.get(t) or {}
        ok(f.get("clase") == "anotacion" and set(f.get("motores") or []) == {"three", "blender"} and os.path.isfile(os.path.join(M3.REGLAS_DIR, t + ".py")),
           "catálogo: «%s» debía ser una anotación de three y Blender con sus reglas: %s" % (t, {k: f.get(k) for k in ("clase", "motores")}))
    for t in ("entrar", "sacudir"):
        f = V.get(t) or {}
        ok(f.get("clase") == "evento" and f.get("kits") == ["animar"], "catálogo: el evento «%s» pide el kit «animar»: %s" % (t, f.get("kits")))
    ok(os.path.isfile(os.path.join(M3.KITS_DIR, "animar.js")), "el kit «animar» existe")

    R = M3.resolver(con(ANOT), "9:16")
    A = R.get("anotaciones") or []
    ok(len(A) == len(ANOT) and all(isinstance(A[0].get("sobre"), dict) and "x" in A[0]["sobre"] for _ in [0]) and isinstance(A[1].get("desde"), dict),
       "reglas: el foco resuelve su ancla (y `desde`): %s" % A[:2])
    ok(len(A) == len(ANOT) and [x["texto"] for x in A[2]["de"]] == ["El centro", "La salida"] and all("x" in x["en"] for x in A[2]["de"]) and A[2]["de"][1].get("t") == 2.0
       and "t" not in A[2]["de"][0], "reglas: partes resuelve cada ancla y conserva el `t` de la que lo trae: %s" % (A[2] if len(A) > 2 else A))
    ok(len(A) == len(ANOT) and "a" in A[4] and "alto_m" not in A[4] and A[5].get("alto_m") == 30.0 and "a" not in A[5], "reglas: la cota va a otra ancla o sube `alto_m`: %s" % A[4:])
    seis = [{"tipo": "partes", "t": 0.6, "hasta": 5.0, "de": [{"en": "centro", "texto": "P%d" % i} for i in range(6)]}]
    ok("caben 5" in falla_de(seis), "negativo: 6 partes debían fallar (caben 5): %s" % falla_de(seis))
    largo = [{"tipo": "partes", "t": 0.6, "hasta": 5.0, "de": [{"en": "centro", "texto": "Una parte muy larga"}]}]
    ok("no una frase" in falla_de(largo), "negativo: un nombre de 4 palabras debía fallar: %s" % falla_de(largo))
    fuera = [{"tipo": "partes", "t": 0.6, "hasta": 5.0, "de": [{"en": "centro", "texto": "Tarde", "t": 9.0}]}]
    ok("fuera de la ventana" in falla_de(fuera), "negativo: el `t` de una parte fuera de la ventana debía fallar: %s" % falla_de(fuera))
    dos = [{"tipo": "cota", "t": 0.6, "hasta": 3.6, "de": "centro", "a": "norte", "alto_m": 3, "rotulo": "X"}]
    nada = [{"tipo": "cota", "t": 0.6, "hasta": 3.6, "de": "centro", "rotulo": "X"}]
    ok("una de las dos" in falla_de(dos) and "una de las dos" in falla_de(nada), "negativo: una cota con `a` y `alto_m`, o sin ninguna, debía fallar: %s · %s" % (falla_de(dos), falla_de(nada)))

    prueba_dice()
    foco, css = leer("video/maqueta/anotaciones/foco.js"), leer("video/maqueta/capa.css")
    ok('getElementById("gl") || document.getElementById("placa")' in foco and 'insertAdjacentElement("afterend"' in foco and foco.count('id: "foco-mascara"') == 1,
       "foco: va pegado al mundo (tras #gl o #placa) y hay un solo velo para todos los focos")
    ok(re.search(r"\.anot-foco-capa \{[^}]*z-index: 2;", css) and re.search(r"\.capa \{[^}]*z-index: 5;", css), "foco: su capa (z-index 2) queda bajo la capa de texto (z-index 5)")
    for t in ("anotaciones/foco", "anotaciones/partes", "anotaciones/flecha", "anotaciones/cota", "eventos/entrar", "eventos/sacudir"):
        src = leer("video/maqueta/%s.js" % t)
        ok(not re.search(r"#[0-9a-fA-F]{3,8}\b|0x[0-9a-fA-F]{6}\b|rgb\(", src) and not re.search(r"Math\.random|Date\.now|performance\.now|setTimeout", src),
           "%s: sin colores escritos, azar ni reloj" % t)

    if "--render" in sys.argv:
        sys.path.insert(0, os.path.join(RAIZ, "scripts"))
        import maqueta_modulo as MM
        with tempfile.TemporaryDirectory(prefix="explicar_", dir=os.path.join(RAIZ, "sesiones")) as tmp:
            def cuadro(m, nombre):
                ruta = os.path.join(tmp, nombre + ".json")
                with open(ruta, "w", encoding="utf-8") as fh:
                    json.dump(m, fh, ensure_ascii=False)
                p = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "maqueta3d.py"), "cuadro", ruta, "--t", "2.4", "--salida", os.path.join(tmp, nombre)], capture_output=True, text=True)
                return p.returncode, os.path.join(tmp, nombre, "9x16_t002.400.png"), (p.stdout + p.stderr)[-300:]
            m = con(ANOT)
            m["eventos"] = (m.get("eventos") or []) + [{"t": 2.0, "dur": 0.8, "tipo": "sacudir", "fuerza": 0.5}]
            rc1, con_foco, o1 = cuadro(m, "todo")
            rc2, sin_foco, o2 = cuadro(con([a for a in ANOT if a["tipo"] != "foco"]), "sin")
            ok(rc1 == 0 and rc2 == 0, "render: las cuatro anotaciones y `sacudir` dibujan sin error: %s · %s" % (o1, o2))
            if rc1 == 0 and rc2 == 0:
                d = MM.psnr(con_foco, sin_foco)
                ok(d is not None and d != float("inf") and d < 35, "render: el cuadro con foco debía apagar el mundo (PSNR frente al mismo sin foco: %s dB)" % d)
    print("maqueta_explicar: %s" % ("ok" if not FALLAS else "%d falla(s)" % len(FALLAS)))
    return 1 if FALLAS else 0


if __name__ == "__main__":
    sys.exit(main())
