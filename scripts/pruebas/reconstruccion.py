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

# los vehículos (bulevar_noche): una toma válida y sus negativos; la cámara nunca cae en el camellón
VEH = copy.deepcopy(BASE)
VEH["sets"]["bul"] = {"tipo": "bulevar_noche", "params": {}}
VEH["vehiculos"] = {"c1": {"tipo": "camioneta", "color": [0.86, 0.86, 0.84], "rol": "victima"},
                    "c2": {"tipo": "sedan", "color": [0.05, 0.05, 0.06], "rol": "asaltante"}}
VEH["tomas"].insert(1, {"id": "tv", "set": "bul", "dur": 2.4, "frase": VEH["tomas"][1]["frase"], "sub": VEH["tomas"][1].get("sub"),
                        "respaldo": VEH["tomas"][1]["respaldo"],
                        "vehiculos": [{"quien": "c1", "de": "atras", "a": "ataque", "ocupantes": {"conductor": "v"}},
                                      {"quien": "c2", "de": "izq_atras", "a": "izq_ataque"}],
                        "camara": {"plano": "espalda", "sujeto": "c1", "lado": "espalda_izq", "movimiento": "seguir"}})
fv0, _ = R.revisar(VEH)
ok(not [x for x in fv0 if not x.startswith("RC4")], "una toma con vehículos pasa RC (%s)" % "; ".join(fv0))
ficha_b = R.fichas()["bulevar_noche"]
for lado in R.LADOS:
    for plano in ("general", "conjunto", "espalda", "detalle"):
        c = R.encuadre(dict(VEH["tomas"][1], camara={"plano": plano, "sujeto": "c1", "lado": lado}), ficha_b)
        dentro = [p for p in (c["de"], c["a"]) if -3.6 < p[0] < 3.6]
        ok(not dentro, "cámara %s/%s fuera del camellón (%s)" % (plano, lado, dentro))
for nombre, mut, cod in (
        ("marca", lambda T: T["vehiculos"]["c1"].update(marca="Range Rover"), "RC2"),
        ("tipo", lambda T: T["vehiculos"]["c1"].update(tipo="tanque"), "RC0"),
        ("desconocido", lambda T: T["tomas"][1]["vehiculos"][0].update(quien="c9"), "RC0"),
        ("asiento", lambda T: T["tomas"][1]["vehiculos"][0].update(ocupantes={"techo": "v"}), "RC0"),
        ("impactos", lambda T: T["tomas"][1]["vehiculos"][0].update(impactos={"en": 9, "lado": "arriba"}), "RC0"),
        ("fuera", lambda T: T["tomas"][1]["vehiculos"][0].update(desde=2.0, hasta=1.0), "RC0")):
    T2 = copy.deepcopy(VEH)
    mut(T2)
    ok(any(x.startswith(cod) for x in R.revisar(T2)[0]), "vehículos: %s muerde (%s)" % (nombre, cod))

# los sets del hotel y del tribunal: la cámara de un prop grande lo ve entero y la de quien está en la tarima sube con él
fichas = R.fichas()
for nombre in ("hotel_noche", "tribunal"):
    f = fichas[nombre]
    ok(f.get("luz") in ("noche", "madrugada", "amanecer", "interior") and f["props"] and f["caja"], "%s: ficha completa" % nombre)
ft = fichas["tribunal"]
toma_j = {"id": "tj", "actores": [{"quien": "j", "accion": "sentado", "de": "juez", "mira": "pasillo"}],
          "camara": {"plano": "medio", "sujeto": "j", "lado": "frente"}}
cj = R.encuadre(toma_j, ft)
ok(R.piso(ft, "juez") == 0.6 and cj["mira_de"][2] > 1.8 and cj["de"][2] > 2.0,
   "el juez en la tarima: la cámara y la mirada suben 0.6 m (%s)" % cj)
ce = R.encuadre({"id": "te", "camara": {"plano": "general", "sujeto": "estrado", "lado": "frente"}}, ft)
ok(ce["mira_de"][1] - ce["de"][1] >= ft["props"]["estrado"]["tam"] * R.PROP_LEJOS - 0.01,
   "un prop grande en general se ve entero (%s)" % ce["de"])
ok(R.revisar(dict(copy.deepcopy(VEH), vehiculos={"b": {"tipo": "microbus", "color": [0.8, 0.8, 0.8], "rol": "persona"}},
                  tomas=[VEH["tomas"][0]]))[0] is not None and "microbus" in R.TIPOS_VEHICULO, "el microbús es un tipo")

# RC2, la excepción: una figura pública con sus rasgos anotados; nunca la cara ni un rasgo sin fuente
CAR = {"figura_publica": True, "edad": 74, "lentes": {"cristal": [0.5, 0.02, 0.03]},
       "fuente": {"url": "https://ejemplo.org/foto", "credito": "Agencia", "rasgos": {"edad": "74 años", "lentes": "redondos"}}}
ok(not R._caracterizacion("x", CAR), "una caracterización con fuente pasa RC2")
for nombre, mut in (("sin figura pública", lambda c: c.pop("figura_publica")),
                    ("sin fuente", lambda c: c.pop("fuente")),
                    ("rasgo sin anotar", lambda c: c.update(barba={"color": [1, 1, 1]})),
                    ("la cara", lambda c: c.update(cara="foto.jpg"))):
    c2 = copy.deepcopy(CAR)
    mut(c2)
    ok(any(x.startswith("RC2") for x in R._caracterizacion("x", c2)), "RC2 caracterización muerde: %s" % nombre)

# la voz estira o encoge una toma: sus movimientos se escalan igual, desde el guion (repetible)
tm = {"vehiculos": [{"quien": "c1", "desde": 0, "hasta": 2.0}], "eventos": [{"prop": "x", "en": 1.0}]}
R._escalar_movimientos(tm, 0.85)
R._escalar_movimientos(tm, 0.85)
ok(tm["vehiculos"][0]["hasta"] == 1.7 and tm["eventos"][0]["en"] == 0.85, "tiempos escala los movimientos con la voz, sin acumular")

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
