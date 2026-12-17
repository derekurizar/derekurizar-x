#!/usr/bin/env python3
"""Pruebas de /reconstruccion (scripts/reconstruccion.py): el gate RC0–RC8 sobre la maqueta del piloto 2
(sesiones/_fixture_reconstruccion/tomas.json) y un negativo por regla, las cámaras que salen de cada toma y, sin
RAPIDO y con Blender + MPFB, un cuadro de prueba del motor y la capa de texto.

Cada negativo parte de la maqueta que PASA y aplica una mutación que tiene que AÑADIR una falla de su código.

Uso: python3 scripts/pruebas/reconstruccion.py [-v]   (RAPIDO=1: sin Blender ni Playwright). Exit 0 ok · 1 falla.
"""
import copy, json, math, os, shutil, subprocess, sys, tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import reconstruccion as R  # noqa: E402

FIX = os.path.join(RAIZ, "sesiones", "_fixture_reconstruccion", "tomas.json")
F = []
VERBOSO = "-v" in sys.argv


def ok(cond, msg):
    if not cond:
        F.append(msg)
    elif VERBOSO:
        print("  ok", msg)


def con(codigo, mutar):
    T = copy.deepcopy(BASE)
    mutar(T)
    f, _ = R.revisar(T)
    return any(x.startswith(codigo) for x in f), f


BASE = R.leer(FIX)
f0, a0 = R.revisar(BASE)
ok(not f0, "la maqueta pasa RC (%s)" % "; ".join(f0))

NEG = {
    "RC0": lambda T: T["tomas"][0]["actores"][0].update(de="cocina"),
    "RC1": lambda T: T["tomas"][2].pop("respaldo"),
    "RC2": lambda T: T["tomas"][4]["camara"].update(plano="detalle", sujeto="v"),
    "RC3": lambda T: T["tomas"][4]["actores"][1].update(accion="disparar"),
    "RC4": lambda T: T["tomas"][0].update(dur=5.0),
    "RC5": lambda T: T["tomas"][5]["camara"].update(plano="medio"),
    "RC6": lambda T: T["tomas"][0].update(frase="A las 8:30 llegan dos hombres."),
    "RC7": lambda T: T["tomas"][2].update(titulo="Entran los dos *asaltantes*"),
    "RC8": lambda T: T["tomas"][1].update(clip="camara_seguridad.mp4"),
}
for cod, mut in NEG.items():
    sale, f = con(cod, mut)
    ok(sale, "%s muerde (%s)" % (cod, "; ".join(f) or "sin fallas"))

# RC9: la voz (antes de gastar)
fv, _ = R.revisar_voz(BASE)
ok(not fv, "la maqueta pasa RC9 (%s)" % "; ".join(fv))
for nombre, mut in (("cifras", lambda T: T["tomas"][2].update(frase="A las 8:30 de la noche.")),
                    ("anuncia", lambda T: T["tomas"][3].update(frase="Quédate, que al final vas a ver qué pasó.")),
                    ("sin Guatemala", lambda T: [T["tomas"][k].update(frase="Dos hombres caminan.") for k in (0, 1)]),
                    ("sin cierre", lambda T: T["tomas"][-1].pop("cierre"))):
    T2 = copy.deepcopy(BASE)
    mut(T2)
    ok(any(x.startswith("RC9") for x in R.revisar_voz(T2)[0]), "RC9 muerde: %s" % nombre)
loc = R.locucion(BASE, {"duracion_s": 20})
ok(loc["n_escenas"] == 6 and loc["escenas"][0]["tipo"] == "gancho" and loc["escenas"][-1]["tipo"] == "cierre"
   and loc["escenas"][0]["tomas"] == ["t1", "t1b"], "locucion: una escena por oración (t1 y t1b son una)")

# el caption: el crédito CC-BY de la sudadera antes de los hashtags y nada después de ellos (V5h)
cap, fc = R.caption_md(BASE, {}, 16.8)
ok(not fc and "Elvaerwyn" in cap, "caption con el crédito de la sudadera (%s)" % fc)
for bloque in (cap or "").split("```")[3::2]:
    ultima = bloque.strip().splitlines()[-1]
    ok(ultima.startswith("#") and bloque.index("Elvaerwyn") < bloque.index(ultima), "caption: los hashtags al final, el crédito antes")
ok(R.caption_md(dict(BASE, caption={}), {}, 1)[1], "caption sin campos: falta")

# RC2 también en el elenco, RC4 también con el encuadre repetido y tres planos iguales
ok(con("RC2", lambda T: T["elenco"]["v"].update(foto="victima.jpg"))[0], "RC2 muerde con una foto en el elenco")
ok(con("RC4", lambda T: T["tomas"].insert(1, copy.deepcopy(T["tomas"][0])))[0], "RC4 muerde con el encuadre repetido")


def tres_detalles(T):
    for k in (0, 1, 2):
        T["tomas"][k]["camara"] = {"plano": "detalle", "sujeto": "reloj"}
        T["tomas"][k]["set"] = "reloj"
        T["tomas"][k].pop("actores", None)
    T["tomas"][1]["camara"]["lado"] = "frente_izq"


ok(con("RC4", tres_detalles)[0], "RC4 muerde con tres tomas seguidas en detalle")
# «p. m.» es una palabra: «8:30 p. m.» son dos
ok(len(R._palabras("8:30 *p. m.*")) == 2, "«8:30 p. m.» cuenta 2 palabras")
ok(bool(R.RE_HORA.search("Son las ocho y media de la noche.")), "RE_HORA ve «las ocho y media»")
ok(bool(R.RE_HORA.search("A las 8:30 entraron.")), "RE_HORA ve «8:30»")

# las cámaras: dentro de la caja del set, a distancia del sujeto y mirando hacia él
S = R.fichas()
for t in BASE["tomas"]:
    ficha = S[BASE["sets"][t["set"]]["tipo"]]
    c = R.encuadre(t, ficha)
    caja = ficha["caja"]
    for k in ("de", "a"):
        x, y, z = c[k]
        ok(caja[0] - 1e-6 <= x <= caja[1] + 1e-6 and caja[2] - 1e-6 <= y <= caja[3] + 1e-6, "%s: cámara %s dentro de la caja" % (t["id"], k))
        d = math.dist(c[k], c["mira_a"])
        ok(d > 0.25, "%s: la cámara %s está a %.2f m del sujeto" % (t["id"], k, d))
ok(R.cuadros(BASE)[-1][2] == 504, "6 tomas de 2.5 s y una de 1.8 s = 504 cuadros")

# el motor y la capa (sin RAPIDO)
if not os.environ.get("RAPIDO"):
    r = subprocess.run(["node", "--check", os.path.join(RAIZ, "scripts", "reconstruccion_capas.js")], capture_output=True)
    ok(r.returncode == 0, "reconstruccion_capas.js compila")
    if R.blender_bin() and R.mpfb_datos():
        tmp = tempfile.mkdtemp(prefix="reconstruccion_")
        shutil.copy(FIX, os.path.join(tmp, "tomas.json"))
        r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "reconstruccion.py"), "render", tmp, "--prueba",
                            "--escala", "25", "--solo", "t2,t5"], capture_output=True, text=True)
        ok(r.returncode == 0 and os.path.exists(os.path.join(tmp, "prueba", "p_t5.png")), "el motor saca un cuadro de prueba (%s)" % r.stderr[-300:])
        r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "reconstruccion.py"), "capas", tmp], capture_output=True, text=True)
        ok(r.returncode == 0 and os.path.exists(os.path.join(tmp, "capas", "tit_t2_4x5.png")) and os.path.exists(os.path.join(tmp, "capas", "subs_9x16.mov")),
           "la capa de texto sale en los dos formatos (%s)" % (r.stderr or r.stdout)[-300:])
        shutil.rmtree(tmp, ignore_errors=True)
    else:
        print("AVISO reconstruccion: sin Blender o MPFB se salta el motor (reconstruccion.py activos)")

for x in F:
    print("FALLA " + x)
print("reconstruccion: %s" % ("ok" if not F else "%d fallas" % len(F)))
sys.exit(1 if F else 0)
