#!/usr/bin/env python3
"""Pruebas de /reconstruccion (scripts/reconstruccion.py, motor fichas desde el 2026-12-17): el gate RC0–RC13 sobre la
maqueta (sesiones/_fixture_reconstruccion/tomas.json) con un negativo por regla, las fotos (RC12), las anclas en la voz,
los tiempos estimados, la escena que resuelve el motor, la capa y el caption; sin RAPIDO, la cadena entera sin voz ni
web en un temporal: tiempos --estimado → hf → encuadre (RC11 en el navegador) → render --prueba → capas.

Cada negativo parte de la maqueta que PASA y aplica una mutación que tiene que AÑADIR una falla de su código.

Uso: python3 scripts/pruebas/reconstruccion.py [-v]   (RAPIDO=1: sin navegador ni render). Exit 0 ok · 1 falla.
"""
import copy, os, re, shutil, subprocess, sys, tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import reconstruccion as R  # noqa: E402

FIXD = os.path.join(RAIZ, "sesiones", "_fixture_reconstruccion")
FIX = os.path.join(FIXD, "tomas.json")
F = []
VERBOSO = "-v" in sys.argv


def ok(cond, msg):
    if not cond:
        F.append(msg)
    elif VERBOSO:
        print("  ok", msg)


def con(codigo, mutar, d=None):
    T = copy.deepcopy(BASE)
    mutar(T)
    f, _ = R.revisar(T, None, d)
    return any(x.startswith(codigo) for x in f), f


BASE = R.leer(FIX)
f0, a0 = R.revisar(BASE, None, FIXD)
ok(not f0, "la maqueta pasa RC (%s)" % "; ".join(f0))
ok(not [x for x in R.revisar_fotos(BASE, FIXD)[0]], "la foto de la maqueta pasa RC12")

NEG = {
    "RC0": lambda T: T["tomas"][0]["piezas"].append("bus_c"),                       # una pieza de otro sitio
    "RC1": lambda T: T["tomas"][2].pop("respaldo"),
    "RC2": lambda T: T["piezas"]["piloto"].update(cara="piloto.jpg"),
    "RC3": lambda T: T["tomas"][2]["pasos"].append({"pieza": "patrulla", "hace": "dispara", "en": 0.5}),
    "RC6": lambda T: T["piezas"]["hora"].update(lineas=[{"t": "MADRUGADA", "estilo": "nota"}]),
    "RC7": lambda T: T["tomas"][0].update(titulo="Un bus detenido de madrugada"),
    "RC8": lambda T: T["tomas"][1].update(clip="camara_seguridad.mp4"),
    "RC13": lambda T: T["tomas"][1]["pasos"].pop(),                                  # sin `cierra` antes del ataque
}
for cod, mut in NEG.items():
    sale, f = con(cod, mut)
    ok(sale, "%s muerde (%s)" % (cod, "; ".join(f) or "sin fallas"))

# las anclas: un paso dice una palabra que la voz no dice; una toma que empieza en una palabra que no está
ok(con("RC0", lambda T: T["tomas"][0]["pasos"][1].update(dice="cinco"))[0], "RC0 muerde: el paso ancla en una palabra que no se dice")
ok(con("RC0", lambda T: T["tomas"][1].update(desde="o3:avión"))[0], "RC0 muerde: la toma empieza en una palabra que no está")
ok(con("RC0", lambda T: T["tomas"][2].update(desde="o1"))[0], "RC0 muerde: una toma empieza antes que la anterior")
ok(con("RC0", lambda T: T["tomas"][0]["camara"]["mira"].append("nadie"))[0], "RC0 muerde: la cámara mira una pieza que no está")
ok(con("RC0", lambda T: T.update(version=1))[0], "RC0 muerde: el formato de Blender (version 1) ya no se acepta")
ok(con("RC13", lambda T: T["tomas"][3]["pasos"].append({"pieza": "bus_c", "hace": "entra", "en": 0}) or
       T["tomas"][3]["piezas"].append("piloto_c"))[0], "RC13 muerde: un ocupante a la vista después del ataque")

# RC12: las fotos con licencia libre, crédito y tamaño; nunca víctimas
for nombre, mut in (("licencia NC", lambda f: f.update(licencia="CC BY-NC 4.0")),
                    ("sin crédito", lambda f: f.pop("credito")),
                    ("crédito sin «Foto:»", lambda f: f.update(credito="Maqueta · CC0")),
                    ("EE. UU.", lambda f: f.update(eeuu_protegida=True)),
                    ("víctima", lambda f: f.update(que_muestra="la víctima en el lugar")),
                    ("referencia sin decirlo", lambda f: f.update(referencia=True))):
    T2 = copy.deepcopy(BASE)
    mut(T2["fotos"]["lugar"])
    ok(any(x.startswith("RC12") for x in R.revisar_fotos(T2, FIXD)[0]), "RC12 muerde: %s" % nombre)
tmp = tempfile.mkdtemp(prefix="reconstruccion_")
os.makedirs(os.path.join(tmp, "fotos"))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "color=c=gray:s=320x240", "-frames:v", "1",
                os.path.join(tmp, "fotos", "maqueta.jpg")], check=True)
ok(any("RC12" in x and "lado corto" in x for x in R.revisar_fotos(BASE, tmp)[0]), "RC12 muerde: una foto de 320×240")
shutil.rmtree(tmp, ignore_errors=True)

# RC9: la voz (antes de gastar)
fv, _ = R.revisar_voz(BASE)
ok(not fv, "la maqueta pasa RC9 (%s)" % "; ".join(fv))
for nombre, mut in (("cifras", lambda T: T["oraciones"][1].update(voz="Eran las 4:30 cuando el piloto salió.")),
                    ("anuncia", lambda T: T["oraciones"][2].update(voz="Quédate, que al final vas a ver qué pasó.")),
                    ("sin Guatemala", lambda T: T["oraciones"][0].update(voz="¿Por qué detuvieron un bus?")),
                    ("sin cierre", lambda T: T["oraciones"][-1].pop("cierre"))):
    T2 = copy.deepcopy(BASE)
    mut(T2)
    ok(any(x.startswith("RC9") for x in R.revisar_voz(T2)[0]), "RC9 muerde: %s" % nombre)
loc = R.locucion(BASE, {"duracion_s": 20})
ok(loc["n_escenas"] == 5 and loc["escenas"][0]["tipo"] == "gancho" and loc["escenas"][-1]["tipo"] == "cierre"
   and loc["escenas"][2]["tomas"] == ["t2"], "locucion: una escena por oración, con sus tomas")

# los titulares: por tiempo (≥ 5 s entre uno y otro) y anclados a una palabra
vt = R.ventanas_titulo(BASE)
ok([x[0] for x in vt] == ["t1", "t2"] and vt[1][2] > R.tiempos_oraciones(BASE)["o3"][0], "titulares: el de t2 entra en «terminal»")
ok(con("RC7", lambda T: T["tomas"][2].update(titulo="A la *par*"))[0], "RC7 muerde: dos titulares a menos de 5 s")
ok(len(R._palabras("8:30 *p. m.*")) == 2, "«8:30 p. m.» cuenta 2 palabras")
ok(bool(R.RE_HORA.search("Son las ocho y media de la noche.")), "RE_HORA ve «las ocho y media»")
ok(bool(R.RE_HORA.search("A las 8:30 entraron.")), "RE_HORA ve «8:30»")
ok(R.nombre_via("Boulevard Liberación") == R.nombre_via("Bulevar Liberación"), "una vía de OSM se reconoce con «Boulevard» o «Bulevar»")

# el caption: los créditos antes de los hashtags y nada después de ellos (V5h)
cap, fc = R.caption_md(BASE, 18.7)
ok(not fc and "Foto: Maqueta · CC0" in cap, "caption con el crédito de la foto (%s)" % fc)
for bloque in (cap or "").split("```")[3::2]:
    ultima = bloque.strip().splitlines()[-1]
    ok(ultima.startswith("#") and bloque.index("Foto: Maqueta") < bloque.index(ultima), "caption: los hashtags al final, el crédito antes")
ok(R.caption_md(dict(BASE, caption={}), 1)[1], "caption sin campos: falta")

# los tiempos estimados, la escena del motor, la capa (sin voz ni web)
tmp = tempfile.mkdtemp(prefix="reconstruccion_")
shutil.copy(FIX, os.path.join(tmp, "tomas.json"))
shutil.copytree(os.path.join(FIXD, "fotos"), os.path.join(tmp, "fotos"))
PY = [sys.executable, os.path.join(RAIZ, "scripts", "reconstruccion.py")]
r = subprocess.run(PY + ["guion", tmp, "--check"], capture_output=True, text=True)
ok(r.returncode == 0, "guion --check sobre la maqueta (%s)" % (r.stdout + r.stderr)[-300:])
r = subprocess.run(PY + ["tiempos", tmp, "--estimado"], capture_output=True, text=True)
ok(r.returncode == 0, "tiempos --estimado (%s)" % (r.stdout + r.stderr)[-300:])
T = R.leer(os.path.join(tmp, "tomas.json"))
ti = R.leer(os.path.join(tmp, "tiempos.json"))
ok(ti.get("estimado") and all("ini" in t and t["dur"] >= R.DUR_MIN for t in T["tomas"]), "cada toma con su inicio y su duración")
E, fr = R.resolver(T, ti, tmp)
ok(not fr, "resolver sin fallas (%s)" % fr)
if not fr:
    pas = {(p["pieza"], p["hace"]): p for p in E["pasos"]}
    hora = pas[("hora", "entra")]["t"]
    w = [x for x in ti["palabras"] if R._norm(x["text"]) == "cuatro"][0]["start"]
    ok(abs(hora - w) < 0.2, "un paso con `dice` cae en su palabra (%.2f / %.2f)" % (hora, w))
    ok(E["ataque"] == T["tomas"][2]["ini"], "el ataque es el inicio de su toma")
    va = pas[("patrulla", "va")]
    ok(va["a"].get("pieza") == "bus_c" and va["t1"] > va["t"], "un `va` hacia otra pieza la sigue en vivo y termina en `hasta`")
    ok(E["piezas"]["nota_c"].get("junto", {}).get("pieza") == "bus_c", "`junto` se pega a la otra pieza cuando entra")
C, html, css = R.capa_datos(T, ti)
ok(C["cierre"]["palabras"] and C["seguir"]["t"] > 0 and "Sígueme en" in html and "anunciarte" in html and not re.findall(r"(?<!--)[\w-]+:\s*#[0-9a-fA-F]{3,8}\b", re.sub(r"--[\w-]+:\s*#[0-9a-fA-F]{3,8};", "", css)),
   "la capa trae el «Sígueme», el cierre con las redes y el mensaje del anuncio, sin colores sueltos")
pz, _ = R.piezas_capa(T, ti)
cierre = ti["escenas"][-1]["ini"]
ok(all(p["fin"] <= cierre + 1e-6 for p in pz if p["tipo"] == "titulo"), "ningún titular pasa del inicio del cierre")
r = subprocess.run(PY + ["entregar", tmp], capture_output=True, text=True)
ok(r.returncode != 0 and "estimados" in (r.stdout + r.stderr), "no se entrega con tiempos estimados")

if not os.environ.get("RAPIDO"):
    for js in ("reconstruccion_capas.js", "reconstruccion_encuadre.js"):
        r = subprocess.run(["node", "--check", os.path.join(RAIZ, "scripts", js)], capture_output=True)
        ok(r.returncode == 0, "%s compila" % js)
    for paso in (["hf"], ["encuadre"], ["render", "--prueba"], ["capas"]):
        r = subprocess.run(PY + [paso[0], tmp] + paso[1:], capture_output=True, text=True)
        ok(r.returncode == 0, "%s sobre la maqueta (%s)" % (" ".join(paso), (r.stdout + r.stderr)[-400:]))
        if r.returncode:
            break
    enc = R.leer(os.path.join(tmp, "encuadre.json")) or {}
    ok(enc.get("muestras") and not enc.get("fallas"), "RC11: el encuadre mide y no falla (%s)" % enc.get("fallas"))
    ok(os.path.exists(os.path.join(tmp, "hoja.png")), "la hoja de prueba")
    ok(os.path.exists(os.path.join(tmp, "capas", "subs_9x16.mov")), "la capa de texto")
shutil.rmtree(tmp, ignore_errors=True)

for x in F:
    print("FALLA " + x)
print("reconstruccion: %s" % ("ok" if not F else "%d fallas" % len(F)))
sys.exit(1 if F else 0)
