#!/usr/bin/env python3
"""/teatrino (2026-12-24): el modo de telones 2D y un objeto 3D, sin render ni créditos (corre en RAPIDO).

Parte del fixture (sesiones/_fixture_teatrino, que PASA) y aplica mutaciones: cada una tiene que AÑADIR una falla de su
regla; no basta con que la sigla salga en la salida.

  TT0–TT11  scripts/teatrino_gates.py: al menos un negativo por regla sobre teatro.json, objeto.json y los datos
  TG1–TG4   scripts/teatrino_flujo.py: los 5 ganchos y los 5 cierres
  la geometría de scripts/teatrino_geo.py coincide con lo que el banco midió en cada pose (catálogo → medidas)
  el banco de módulos (scripts/teatrino_objeto.py): su lint muerde (color escrito, azar, clase sin «tt-», red) y el
  catálogo está al día con lo que hay en disco
  el motor de tiempos (teatrino.resolver): cada toma en su frase, las casillas en su palabra, lo que entra se va con su
  toma, el cierre y el «Sígueme» de mitad solo desde 45 s
  la locución (cifras en palabras para la voz), el registro de reglas y M21 de validate.py con un registro de teatrino

Sin RAPIDO=1 corre además `make teatrino-fixture` (≈ 2 min: voz falsa → tiempos → render 9:16 y 4:5 → montaje → entrega).

Uso: python3 scripts/pruebas/teatrino.py [-v]. Exit 0 ok · 1 falla.
"""
import copy, json, os, shutil, subprocess, sys, tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3          # noqa: E402
import teatrino as TT           # noqa: E402
import teatrino_flujo as FL     # noqa: E402
import teatrino_gates as TG     # noqa: E402
import teatrino_geo as GEO      # noqa: E402
import teatrino_objeto as TO    # noqa: E402

FIX = os.path.join(RAIZ, "sesiones", "_fixture_teatrino")
VERBOSO = "-v" in sys.argv
F, N = [], [0]
TMP = tempfile.mkdtemp(prefix="teatrino_prueba_")


def ok(cond, que):
    N[0] += 1
    if not cond:
        F.append(que)
    elif VERBOSO:
        print("ok     " + que)
    return bool(cond)


def leer(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def trabajo_de(nombre, teatro=None, objeto=None, datos=None, extra=None):
    """Una copia del fixture con lo que la mutación cambia."""
    d = os.path.join(TMP, nombre)
    shutil.rmtree(d, ignore_errors=True)
    os.makedirs(os.path.join(d, "base"))
    for f, obj in (("teatro.json", teatro), ("objeto.json", objeto), ("video3d.json", None), ("ganchos.json", None), ("cierres.json", None)):
        with open(os.path.join(d, f), "w", encoding="utf-8") as fh:
            json.dump(obj if obj is not None else leer(os.path.join(FIX, f)), fh, ensure_ascii=False)
    with open(os.path.join(d, "base", "datos.json"), "w", encoding="utf-8") as fh:
        json.dump(datos if datos is not None else leer(os.path.join(FIX, "base", "datos.json")), fh, ensure_ascii=False)
    for f, obj in (extra or {}).items():
        with open(os.path.join(d, f), "w", encoding="utf-8") as fh:
            json.dump(obj, fh, ensure_ascii=False)
    return d


T0, O0 = leer(os.path.join(FIX, "teatro.json")), leer(os.path.join(FIX, "objeto.json"))
base_f, base_a = TG.revisar(copy.deepcopy(T0), trabajo_de("base"))
ok(base_f == [], "el fixture pasa TT0–TT11 (llegó: %s)" % base_f[:3])
ok("_mundo" not in json.dumps(T0) and all("_mundo" not in o for o in T0["tomas"]), "revisar no deja marcas en el teatro que recibe")


def negativo(regla, que, mut_t=None, mut_o=None, espera=None):
    """Una mutación del fixture tiene que dar una falla de `regla` (y, con `espera`, que la nombre)."""
    T, O = copy.deepcopy(T0), copy.deepcopy(O0)
    if mut_t:
        mut_t(T)
    if mut_o:
        mut_o(O)
    fallas, _ = TG.revisar(T, trabajo_de("neg", T, O))
    hit = [x for x in fallas if x.startswith(regla + " ") and (not espera or espera in x)]
    ok(hit, "negativo %s: %s (fallas: %s)" % (regla, que, [x[:90] for x in fallas][:3]))


def tomas(fn):
    return lambda T: fn(T["tomas"])


negativo("TT0", "una clave que el contrato no conoce", tomas(lambda t: t[0].update(camra={"a": "heroe"})), espera="camra")
negativo("TT0", "otra versión", lambda T: T.update(version=2))
negativo("TT0", "una paleta que no es de Noche", lambda T: T.update(paleta="fucsia"))
negativo("TT1", "un objeto que no está en el catálogo", lambda T: T["objeto"].update(id="quetzalito"))
negativo("TT1", "una escena pide un objeto que no existe", tomas(lambda t: t[3].update(objeto="cohete-inventado")), espera="cohete-inventado")
negativo("TT1", "un mundo que no está en el catálogo", tomas(lambda t: t[2].update(mundo="luna")))
negativo("TT1", "quitar un rasgo que no es opcional", lambda T: T["objeto"].update(sin=["paneles"]))
negativo("TT2", "una pose que el objeto de esa escena no tiene", tomas(lambda t: t[6]["camara"].update(a="cenital")), espera="cenital")
negativo("TT2", "una pose que es de otro objeto", tomas(lambda t: t[9]["camara"].update(a="abajo")), espera="abajo")
negativo("TT2", "una escena que abre sin decir su pose", tomas(lambda t: t[3].pop("camara")), espera="abre escena")
negativo("TT2", "la cámara espera más de lo que dura su frase", tomas(lambda t: t[0]["camara"].update(espera=30)))
negativo("TT2", "una frase demasiado corta para mover la cámara", tomas(lambda t: t[6].update(dice="Por abajo.")))
negativo("TT2", "una acción que el objeto no tiene", tomas(lambda t: t[7].update(accion={"tipo": "explotar"})))
negativo("TT2", "un objeto que sale de un lado que no existe", tomas(lambda t: t[4].update(accion={"tipo": "salir", "de": "atras"})), espera="salir lleva")
negativo("TT2", "una acción atada a una palabra que su frase no dice", tomas(lambda t: t[7]["accion"].update(dice="satélite")), espera="no está en su frase")
negativo("TT2", "un objeto que se va hacia un lado que no existe", tomas(lambda t: t[7].update(accion={"tipo": "irse", "a": "lejos"})), espera="irse lleva")
negativo("TT2", "algo colgado de un objeto que ya se fue", tomas(lambda t: t[4].update(accion={"tipo": "irse", "a": "abajo"})), espera="ya se fue")
negativo("TT2", "un objeto que sale en el cuadro 0", tomas(lambda t: t[0].update(accion={"tipo": "salir", "de": "izq"})), espera="no abre el video")
negativo("TT2", "un papel colgado de un objeto que todavía no ha salido",
         tomas(lambda t: (t[4].update(accion={"tipo": "salir", "de": "izq"}), t[3].update(papeles=[{"tipo": "etiqueta", "ancla": "centro", "lineas": ["A", "B", "C"]}]))), espera="no ha salido")
negativo("TT2", "un instrumento anclado a una palabra que su frase no dice", tomas(lambda t: t[9]["instrumentos"][0].update(dice="kilómetros")))
negativo("TT3", "el cuadro 0 no abre a sangre", tomas(lambda t: t[0]["camara"].update(de="heroe")))
negativo("TT3", "el gancho sin titular", tomas(lambda t: t[0].pop("titular")))
negativo("TT3", "la primera frase no dice Guatemala", tomas(lambda t: t[0].update(dice="¿Sabías que hubo un satélite propio dando vueltas en el espacio?")))
negativo("TT3", "no abre con «¿Sabías que»", tomas(lambda t: t[0].update(dice="En Guatemala hubo un satélite propio dando vueltas en el espacio.")), espera="Sabías")
negativo("TT4", "un rasgo dibujado sin respaldo", mut_o=lambda O: O["objetos"]["cubesat"]["rasgos"].pop("antena"), espera="antena")
negativo("TT4", "el objeto de la segunda escena sin ficha", mut_o=lambda O: O["objetos"].pop("quetzal1"), espera="quetzal1")
negativo("TT4", "un respaldo que no está verificado", mut_o=lambda O: O["objetos"]["cubesat"]["rasgos"]["cubo"].update(respaldo=["inventado-1"]))
negativo("TT4", "el mundo afirma un lugar sin respaldo", mut_o=lambda O: O.update(mundos={}), espera="orbita")
negativo("TT4", "la etiqueta dice otro nombre", tomas(lambda t: t[3]["papeles"][0].update(lineas=["SATÉLITE", "TIKAL-1", "UVG"])))
negativo("TT5", "una toma sin respaldo", tomas(lambda t: t[5].pop("respaldo")))
negativo("TT5", "la pantalla redondea la cifra", tomas(lambda t: t[4]["cifra"].update(valor="11 cm")))
negativo("TT5", "la cifra sin instrumento", tomas(lambda t: t[4].pop("instrumentos")))
negativo("TT5", "la cifra respaldada por algo que no es una cifra verificada", tomas(lambda t: t[4]["cifra"].update(respaldo="nada")))
negativo("TT6", "una lista de una sola casilla", tomas(lambda t: t[5]["instrumentos"][0].update(items=[{"texto": "Estudiantes", "dice": "estudiantes"}])))
negativo("TT6", "las casillas en otro orden que la voz", tomas(lambda t: t[5]["instrumentos"][0]["items"].reverse()))
negativo("TT7", "la etiqueta cuelga fuera de la zona segura", tomas(lambda t: t[3]["papeles"][0].update(hilo=520)), espera="etiqueta")
negativo("TT7", "el objeto diminuto sin aro", tomas(lambda t: t[8].update(instrumentos=[{"tipo": "sello", "texto": "2020"}])), espera="aro")
negativo("TT7", "un titular que no cabe", tomas(lambda t: t[0]["titular"].update(texto="Guatemala tuvo un satélite propio en el espacio y casi nadie se enteró de eso")))
negativo("TT7", "un papel que sigue con la cámara a sangre", tomas(lambda t: t[10].update(papeles=[{"tipo": "etiqueta", "ancla": "centro", "lineas": ["A", "QUETZAL-1", "B"], "dura": "siempre"}])), espera="a sangre")
negativo("TT7", "un ancla que el objeto no tiene", tomas(lambda t: t[3]["papeles"][0].update(ancla="la-luna")))
negativo("TT7", "el objeto tapa la fila de casillas", tomas(lambda t: t[5]["camara"].update(a="heroe")), espera="casillas")
negativo("TT8", "menos de nueve tomas", lambda T: T.update(tomas=T["tomas"][:4] + T["tomas"][8:]), espera="tomas")
negativo("TT8", "dura menos de 50 s", lambda T: T.update(tomas=T["tomas"][:3] + T["tomas"][8:]), espera="50")
negativo("TT8", "la voz anuncia el video", tomas(lambda t: t[2].update(dice="En este video te cuento por qué parecía imposible para un país así.")))
negativo("TT8", "el cierre no es la última toma", tomas(lambda t: (t[-1].pop("cierre"), t[1].update(cierre=True))))
negativo("TT8", "una frase de más de 9 segundos", tomas(lambda t: t[9].update(dice=t[9]["dice"][:-1] + ", una vuelta tras otra, sin parar, de día y de noche, por encima de casi todos los países del mundo, hasta quedarse sin batería.")))
negativo("TT9", "el bucle no vuelve a su pose", tomas(lambda t: t[-1]["camara"].update(a="heroe")))
negativo("TT9", "el bucle termina girado", tomas(lambda t: t[-1].update(accion={"tipo": "girar", "grados": -45})))
negativo("TT9", "una acción que no vuelve a su reposo", tomas(lambda t: t[9].update(accion={"tipo": "antena", "de": 1, "a": 0})))
negativo("TT9", "abre plegado, se despliega y no vuelve: el último cuadro no es el primero", tomas(lambda t: t[9].update(accion={"tipo": "antena", "de": 0, "a": 1})))
negativo("TT9", "termina en otra escena que la del cuadro 0", tomas(lambda t: t[8].update(mundo="estudio")), espera="termina")
negativo("TT10", "una toma que no trae nada nuevo", tomas(lambda t: (t[2].pop("titular"), t[2].pop("camara"))), espera="nada nuevo")
negativo("TT10", "una escena de más de 30 s sin corte", tomas(lambda t: (t[8].pop("mundo"), t[8].pop("objeto"), t[8].pop("accion"), t[10]["camara"].update(a="perfil"))), espera="sin un corte")
negativo("TT11", "sin pregunta ni pago", lambda T: (T.pop("pregunta"), T.pop("pago")))
negativo("TT11", "la pregunta llega tarde", lambda T: T.update(pregunta={"toma": 6}), espera="antes")
negativo("TT11", "la toma de la pregunta no pregunta", lambda T: T.update(pregunta={"toma": 3}), espera="ninguna pregunta")
negativo("TT11", "se paga en la toma siguiente", lambda T: T.update(pago={"toma": 3}), espera="siguiente")
negativo("TT11", "el pago es el cierre", lambda T: T.update(pago={"toma": 12}), espera="cierre")

# sin bucle, lo de TT9 no se exige; y un rasgo opcional sin respaldo se resuelve quitándolo
T = copy.deepcopy(T0)
T["bucle"] = False
T["tomas"][-1]["camara"]["a"] = "heroe"
ok(not [x for x in TG.revisar(T, trabajo_de("sinbucle", T))[0] if x.startswith("TT9")], "sin `bucle`, TT9 no exige nada")
T, O = copy.deepcopy(T0), copy.deepcopy(O0)
O["objetos"]["cubesat"]["rasgos"].pop("antena")
T["objeto"]["sin"] = ["antena"]
ok(TG.revisar(T, trabajo_de("sinantena", T, O))[0] == [], "un rasgo opcional sin respaldo se quita con `objeto.sin` y pasa")

# ── los 5 ganchos y los 5 cierres ────────────────────────────────────────────────────────────────────────────────────
G0, C0 = leer(os.path.join(FIX, "ganchos.json")), leer(os.path.join(FIX, "cierres.json"))
d = trabajo_de("gc")
ok(FL.revisar_ganchos(G0, d) == [] and FL.revisar_cierres(C0, d) == [], "los ganchos y los cierres del fixture pasan (TG1–TG4)")


def neg_g(regla, que, mut, revisar=FL.revisar_ganchos, base=G0, clave="ganchos"):
    X = copy.deepcopy(base)
    mut(X[clave])
    ok([x for x in revisar(X, d) if x.startswith(regla + " ")], "negativo %s: %s" % (regla, que))


neg_g("TG1", "cuatro ganchos", lambda g: g.pop())
neg_g("TG1", "un gancho de dos oraciones", lambda g: g[1].update(dice="¿Sabías que en Guatemala se armó un satélite? Cabía en una mano."))
neg_g("TG1", "un gancho que no dice Guatemala", lambda g: g[3].update(dice="¿Sabías que un cubo de 10 centímetros llegó al espacio?"))
neg_g("TG2", "todos entran por el mismo lado", lambda g: [x.update(dice="¿Sabías que Guatemala tuvo satélite número %d?" % i) for i, x in enumerate(g)])
neg_g("TG2", "uno no abre con «¿Sabías que»", lambda g: g[1].update(dice="En Guatemala se armó un satélite que cabía en una mano."))
neg_g("TG2", "las cinco de la misma familia", lambda g: [x.update(familia="hecho") for x in g])
neg_g("TG3", "abre con una pose que no es a sangre", lambda g: g[0].update(abre="heroe"))
neg_g("TG3", "un respaldo sin verificar", lambda g: g[2].update(respaldo=["inventado"]))
neg_g("TG4", "un cierre que anuncia el final", lambda c: c[1].update(dice="En resumen, hoy otros estudiantes ya diseñan el siguiente."), FL.revisar_cierres, C0, "cierres")
neg_g("TG4", "un cierre de más de 160 caracteres", lambda c: c[2].update(dice="Lo que antes se compraba afuera, " * 6), FL.revisar_cierres, C0, "cierres")
neg_g("TG4", "cinco cierres que empiezan igual", lambda c: [x.update(dice="Su misión terminó y quedó la prueba número %d." % i) for i, x in enumerate(c)], FL.revisar_cierres, C0, "cierres")

# el gancho y el cierre elegidos son los de la primera y la última toma
T = copy.deepcopy(T0)
T["tomas"][0]["dice"] = "¿Sabías que Guatemala mandó un satélite propio a dar vueltas al espacio?"
f, _ = FL.tras_gates(trabajo_de("elegido", T), T)
ok([x for x in f if x.startswith("TT3")], "negativo TT3: la primera toma no dice el gancho elegido")
T = copy.deepcopy(T0)
T["caption"].pop("facebook")
f, _ = FL.tras_gates(trabajo_de("caption", T), T)
ok([x for x in f if x.startswith("V5")], "negativo V5: falta el caption de una plataforma")

# ── la locución: una escena de voz por toma, las cifras en palabras, el gancho en su propio nodo ─────────────────────
loc, f = FL.locucion(T0, leer(os.path.join(FIX, "video3d.json")))
ok(f == [] and loc["n_escenas"] == len(T0["tomas"]) and loc["escenas"][0]["tipo"] == "gancho" and loc["escenas"][-1]["tipo"] == "cierre", "la locución trae una escena por toma")
ok("diez centímetros" in loc["escenas"][4]["voz"] and "dos mil veinte" in loc["escenas"][8]["voz"] and "10" in loc["escenas"][4]["pantalla"], "la voz dice las cifras en palabras y la pantalla las deja en dígitos")
ok("{" not in loc["escenas"][3]["pantalla"] and "uno" in loc["escenas"][3]["voz"].lower(), "una marca de género ({1:m}) no llega a la pantalla")
ok(loc["secuencias"][0]["escenas"] == [1] and all(len(s["escenas"]) <= 3 for s in loc["secuencias"]), "el gancho se graba solo y las demás tomas en secuencias de hasta tres")

# ── el motor de tiempos ──────────────────────────────────────────────────────────────────────────────────────────────
g, motor, usados, colores = TT.resolver(trabajo_de("tiempos"), "9:16")
tm = motor["tomas"]
ok(all(a["t1"] <= b["t0"] for a, b in zip(tm, tm[1:])) and all(o["t0"] + o["mov"] <= o["t1"] + 1e-6 for o in tm), "cada toma cae en su frase y su movimiento termina con ella")
cas = next(q for q in motor["instrumentos"] if q["tipo"] == "casillas")
ok(len(cas["datos"]["tiempos"]) == 2 and 0 <= cas["datos"]["tiempos"][0] < cas["datos"]["tiempos"][1] and cas["hasta"] <= tm[6]["t0"] + 1e-6,
   "cada casilla entra en su palabra y la lista se va con su toma")
sello = next(q for q in motor["instrumentos"] if q["tipo"] == "sello")
ok(tm[9]["t0"] < sello["t"] < tm[9]["t1"], "el sello entra cuando la voz dice su palabra, no al empezar la toma")
ok(g["capa"]["cierre"]["frase"] == T0["tomas"][-1]["dice"], "la capa lleva el cierre")
# lo que solo se sabe con los tiempos resueltos: el «Sígueme» de mitad tiene sitio y cada pieza termina de entrar
CAT, SG = leer(TT.CATALOGO), (TT.SEGUIR_DESDE_S, TT.SEGUIR_MIN_S)
ok(TG.revisar_resuelto(g, motor, CAT, *SG) == [], "el fixture resuelto pasa: lleva su «Sígueme» y cada pieza termina de entrar")
sin_seguir = dict(g, capa=dict(g["capa"], seguir=None))
ok(any(x.startswith("TT8 ") and "Sígueme" in x for x in TG.revisar_resuelto(sin_seguir, motor, CAT, *SG)), "negativo TT8: 60 s sin «Sígueme» de mitad")
ok(TG.revisar_resuelto(dict(sin_seguir, duracion_s=40.0), motor, CAT, *SG) == [], "en menos de 45 s nadie pide el «Sígueme» de mitad")
fugaz = dict(motor, instrumentos=[dict(q, hasta=q["t"] + 0.3) if q["tipo"] == "sello" else q for q in motor["instrumentos"]])
ok(any(x.startswith("TT2 toma 10") and "sello" in x and "terminar de entrar" in x for x in TG.revisar_resuelto(g, fugaz, CAT, *SG)),
   "negativo TT2: un sello que se va antes de terminar de entrar, con su toma")
aro = next(q for q in motor["instrumentos"] if q["tipo"] == "aro")
ok(aro["hasta"] - aro["t"] >= CAT["instrumentos"]["aro"]["quieto_s"] - 1e-6 and tm[8]["mov"] < tm[8]["t1"] - tm[8]["t0"] - 0.2,
   "autoarreglo: la cámara llega antes y el aro que entra con ella tiene su tiempo en pantalla")
justo = copy.deepcopy(T0)                                    # el sello de la toma 10 pasa a ser el carrusel, que pide 2.9 s
justo["tomas"][9]["instrumentos"] = [{"tipo": "filtros", "ancla": "centro", "n": 4}]
justo["tomas"][9]["dice"] = "Desde entonces dio vueltas a la Tierra."
_, m4, _, _ = TT.resolver(trabajo_de("prisa", justo), "9:16")
fil = next(q for q in m4["instrumentos"] if q["tipo"] == "filtros")
cabe = fil["hasta"] - fil["t"]
ok(("prisa" in fil) == (cabe - 0.1 < 2.9) and fil.get("prisa", 1) <= TT.PRISA_MAX and all("prisa" not in q for q in motor["instrumentos"] + motor["papeles"]),
   "autoarreglo: solo se apura la pieza que no alcanza a terminar de entrar (%.2f s, prisa %s)" % (cabe, fil.get("prisa")))
una = lambda s, **k: dict(motor, papeles=[], instrumentos=[dict({"tipo": "filtros", "n": 3, "t": 10.0, "hasta": 10.0 + s, "datos": {}}, **k)])
ok(TG.revisar_resuelto(g, una(2.48, prisa=1.2185), CAT, *SG) == [] and TG.revisar_resuelto(g, una(2.48), CAT, *SG) and TG.revisar_resuelto(g, una(1.6, prisa=TT.PRISA_MAX), CAT, *SG),
   "TT2 cuenta la prisa: 2.5 s apurados bastan para 2.9; sin prisa o con 1.6 s, falla")
# una acción `por_escena` (la moneda que se pega al imán) no se arrastra tras el corte; las demás sí (las antenas abiertas)
mon = {"tomas": [{"mundo": "estudio", "objeto": "moneda1q"}, {"accion": {"tipo": "pegar", "de": 0, "a": 1}}, {"mundo": "tienda"}, {"mundo": "taller", "accion": {"tipo": "acunar", "de": 0, "a": 1}}]}
rec = TG.recorrido(mon, CAT)
ok([e["canales"]["tira"] for e in rec] == [0, 1, 0, 0] and [e["canales"]["relieve"] for e in rec] == [1, 1, 1, 1] and [e["corte"] for e in rec] == [False, False, True, True],
   "lo que hace una acción `por_escena` se va con su escena, y no se adelanta a las de antes (%s)" % [e["canales"] for e in rec])
ant = {"tomas": [{"mundo": "orbita", "objeto": "quetzal1"}, {"accion": {"tipo": "antenas", "de": 0, "a": 1}}, {"mundo": "estudio"}]}
ok([e["canales"]["antenas"] for e in TG.recorrido(ant, CAT)] == [0, 1, 1], "las demás acciones se arrastran por todo el video")
tarde = copy.deepcopy(T0)                                    # una escena que abre con `espera` ya es suya desde su frase
tarde["tomas"][3]["camara"]["espera"] = 0.8
tarde["tomas"][3]["titular"] = {"texto": "Solo en esta toma", "dura": "toma"}
gt, mt, _, _ = TT.resolver(trabajo_de("espera", tarde), "9:16")
ok(abs(mt["tomas"][3]["t0"] - mt["tomas"][3]["desde"] - 0.8) < 1e-6 and mt["mundos"][1]["desde"] == mt["tomas"][3]["desde"],
   "con `camara.espera`, el objeto de una escena nueva entra con su mundo; solo espera la cámara")
tt4 = next(x for x in gt["capa"]["titulares"] if x["texto"] == "Solo en esta toma")
ok(abs(tt4["hasta"] - mt["tomas"][4]["desde"]) < 1e-6, "un titular con `dura: toma` se va con su toma")
negativo("TT2", "una pausa demasiado larga", tomas(lambda t: t[3].update(pausa=4)), espera="pausa")
calla = copy.deepcopy(T0)
calla["tomas"][2]["pausa"] = 0.6
l0, _ = FL.locucion(T0, {})
l1, fl1 = FL.locucion(calla, {})
ok(fl1 == [] and l1["escenas"][2]["cola"] == 0.6 and l1["escenas"][3]["secuencia"] == l1["escenas"][2]["secuencia"] + 1 and l0["escenas"][2]["cola"] == 0
   and [e["voz"] for e in l0["escenas"]] == [e["voz"] for e in l1["escenas"]], "una `pausa` deja su silencio y corta la secuencia de voz ahí, sin tocar las frases")
negativo("TT2", "un titular con una duración que no existe", tomas(lambda t: t[3].update(titular={"texto": "Hola", "dura": "siempre"})), espera="titular.dura")
con_mov = copy.deepcopy(T0)
con_mov["tomas"][8]["camara"]["mov"] = 9
_, m3, _, _ = TT.resolver(trabajo_de("mov-dicho", con_mov), "9:16")
ok(abs(m3["tomas"][8]["mov"] - (m3["tomas"][8]["t1"] - m3["tomas"][8]["t0"])) < 1e-3, "un `mov` que dio el director no se toca")
ok(g["duracion_s"] >= 45 and g["capa"]["seguir"] and 0.35 * g["duracion_s"] < g["capa"]["seguir"]["t"] < 0.7 * g["duracion_s"], "desde 45 s, el «Sígueme» de mitad cae cerca del 50 %")
ok(set(motor["objetos"]) == {"cubesat", "quetzal1"} and [o["n"] for o in tm if o["corte"]] == [4, 9] and tm[3]["objeto"] == "quetzal1" and tm[8]["objeto"] == "cubesat",
   "el motor recibe un objeto por escena y sabe dónde hay corte")
ok(tm[8]["accion"]["tipo"] == "salir" and "dice" not in tm[8]["accion"] and tm[8]["t0"] <= tm[8]["accion"]["t"] <= tm[8]["t1"],
   "`salir` le llega al motor con el segundo en que la voz dice su palabra")
ok((round(tm[8]["accion"]["t"], 3), FL.SFX_SALIR) in FL.efectos_de(trabajo_de("sfx-salir")), "el objeto que sale suena cuando sale")
ok({"obj-cubesat-aluminio", "obj-quetzal1-aluminio"} <= set(colores) and all(k.startswith(("tt-", "obj-")) for k in colores), "los materiales de cada objeto viajan en variables propias")
ok([w["id"] for w in motor["mundos"]] == ["orbita", "estudio", "orbita"], "los mundos, un tramo por escena")
T = copy.deepcopy(T0)
T["tomas"][3]["papeles"][0]["dura"] = "siempre"
_, m2, _, _ = TT.resolver(trabajo_de("corte", T), "9:16")
ok(abs(m2["papeles"][0]["hasta"] - m2["tomas"][8]["t0"]) < 1e-6, "lo que cuelga de un objeto se va en el corte, aunque pida durar siempre")
T = copy.deepcopy(T0)
T["tomas"] = T["tomas"][:3] + T["tomas"][-1:]
g2, _, _, _ = TT.resolver(trabajo_de("corto", T), "9:16")
ok(g2["duracion_s"] < 45 and g2["capa"]["seguir"] is None, "en menos de 45 s no hay «Sígueme» a mitad")
try:
    T = copy.deepcopy(T0)
    T["tomas"][5]["instrumentos"][0]["items"][0]["dice"] = "astronautas"
    TT.resolver(trabajo_de("ancla", T), "9:16")
    ok(False, "negativo: una casilla con una palabra que la voz no dice detiene al motor")
except TT.Falla:
    ok(True, "negativo: una casilla con una palabra que la voz no dice detiene al motor")

# ── la geometría de los gates coincide con lo que el banco midió ─────────────────────────────────────────────────────
cat = leer(TT.CATALOGO)
zona = M3.zona_de("9:16")
for oid, ficha in cat["objetos"].items():
    med = (ficha.get("medidas") or {}).get("9:16") or {}
    ok(set(med) == set(ficha["poses"]), "el catálogo trae la medida de cada pose de «%s»" % oid)
    for pose, m in med.items():
        if pose in ficha["a_sangre"]:
            ok(m["cubre"] >= TO.CUBRE_SANGRE, "«%s» a sangre en %s cubre el cuadro (%.0f %%)" % (oid, pose, m["cubre"] * 100))
            continue
        E, c = GEO.escena(ficha, pose, 0, zona), m["caja"]
        lado = max(c[2] - c[0], c[3] - c[1])
        lejos = max(abs((c[0] + c[2]) / 2 - E["centro"][0]), abs((c[1] + c[3]) / 2 - E["centro"][1]))
        ok(lejos <= max(24, 0.2 * lado) and 0.45 <= lado / 2 / E["radio"] <= 1.35, "la geometría de «%s» en %s coincide con lo medido" % (oid, pose))
        ok((lado <= TO.DIMINUTO_PX) == (pose in ficha["diminuto"]) and ((2 * E["radio"] < TG.DIMINUTO_PX) == (pose in ficha["diminuto"])), "«%s» en %s: diminuto según la ficha y según los gates" % (oid, pose))
E = GEO.escena(cat["objetos"]["cubesat"], "heroe", 0, zona)
E90 = GEO.escena(cat["objetos"]["cubesat"], "heroe", 90, zona)
ok(E["anclas"]["esquina-abajo-izq"] != E90["anclas"]["esquina-abajo-izq"] and max(abs(a - b) for a, b in zip(E["centro"], E90["centro"])) < 1, "girar mueve las anclas y no el centro")

# ── probar y aplicar: los cambios del crítico ────────────────────────────────────────────────────────────────────────
import argparse, contextlib, io   # noqa: E402


def manda(fn, **k):
    """Un comando del flujo, callado → (código, lo que imprimió)."""
    with contextlib.redirect_stdout(io.StringIO()) as sal:
        rc = fn(argparse.Namespace(faltas=None, menos=None, **k))
    return rc, sal.getvalue()


T = copy.deepcopy(T0)
err, tocadas = FL.aplicar_cambios(T, [{"toma": 5, "nota": "medida"}, {"toma": 2, "nota": None}, {"eliminar_toma": 3}, {"pago.toma": 9}, {"caption": {"tiktok": "otro"}}])
ok(err is None and len(T["tomas"]) == len(T0["tomas"]) - 1 and T["tomas"][3].get("nota") == "medida" and T["pago"]["toma"] == 9 and T["caption"]["tiktok"] == "otro"
   and tocadas == [2, 3, 5], "aplicar_cambios edita con la numeración de antes y después quita (llegó: %s, %s)" % (err, tocadas))
ok(all(FL.aplicar_cambios(copy.deepcopy(T0), [c])[0] for c in ({"toma": 99, "dice": "x"}, {"toma": 2, "camra": {}}, {"toma": 2}, {"borrar": 2}, {"insertar_toma": 3})),
   "aplicar_cambios rechaza una toma que no existe, un campo ajeno, un cambio vacío y uno desconocido")
T = copy.deepcopy(T0)
FL.aplicar_cambios(T, [{"insertar_toma": 2, "toma": {"dice": "Una toma nueva."}}, {"eliminar_toma": 2}])
ok(T["tomas"][1]["dice"] == "Una toma nueva." and len(T["tomas"]) == len(T0["tomas"]), "insertar y quitar en el mismo lugar reemplaza la toma")
CRIT = json.dumps({"faltas": [{"n": 1, "cambios": [{"toma": 1, "nota": "a"}]}, {"n": 2, "cambios": [{"toma": 2, "nota": "b"}]}, {"n": 3, "cambios": None}]})
ok(len(FL.leer_cambios(CRIT)) == 2 and FL.leer_cambios(CRIT, faltas="2") == [{"toma": 2, "nota": "b"}] and FL.leer_cambios(CRIT, menos="2") == [{"toma": 1, "nota": "a"}],
   "leer_cambios entiende un critica.json entero, con --faltas y con --menos")
tr = trabajo_de("probar")
ruta_t = os.path.join(tr, "teatro.json")
texto = lambda: open(ruta_t, encoding="utf-8").read()
antes = texto()
BUENO = json.dumps([{"toma": 7, "titular": {"texto": "La cámara miraba hacia abajo"}}], ensure_ascii=False)
MALO = json.dumps([{"toma": 1, "dice": "Guatemala tuvo su propio satélite dando vueltas a la Tierra."}], ensure_ascii=False)
rc, sal = manda(FL.cmd_probar, trabajo=tr, cambios=BUENO)
ok(rc == 0 and texto() == antes and not [d for d in os.listdir(TMP) if d.startswith("_probar-")], "probar: un cambio bueno pasa el gate, no toca el TRABAJO y no deja su copia (%s)" % sal[-300:])
rc, sal = manda(FL.cmd_probar, trabajo=tr, cambios=MALO)
ok(rc == 1 and "FALLA" in sal and texto() == antes, "probar: un gancho sin «¿Sabías que…» lo rechaza el gate")
ok(manda(FL.cmd_probar, trabajo=tr, cambios='[{"toma": 99, "dice": "x"}]')[0] == 2 and manda(FL.cmd_probar, trabajo=tr, cambios="{esto no es json")[0] == 2, "probar: un cambio mal dado sale 2")
rc, sal = manda(FL.cmd_aplicar, trabajo=tr, cambios=MALO)
ok(rc == 1 and texto() == antes, "aplicar: lo que el gate rechaza deja teatro.json como estaba")
rc, sal = manda(FL.cmd_aplicar, trabajo=tr, cambios=BUENO)
ok(rc == 0 and leer(ruta_t)["tomas"][6]["titular"]["texto"].startswith("La cámara") and os.path.exists(os.path.join(tr, "teatro.previo.json")) and '"voz_cambia": false' in sal,
   "aplicar: un cambio bueno queda en el TRABAJO con su respaldo (%s)" % sal[-300:])
pal = TT.voz_falsa(T0["tomas"])
tr = trabajo_de("aplicar-voz", extra={"palabras.json": {"real": True, "total_s": pal[-1]["end"] + 3.2, "palabras": pal}})
rc, sal = manda(FL.cmd_aplicar, trabajo=tr, cambios=json.dumps([{"toma": 3, "dice": "Parecía imposible para un país sin una agencia espacial propia."}], ensure_ascii=False))
ok(rc == 0 and '"voz_cambia": true' in sal and os.path.exists(os.path.join(tr, "palabras.previo.json")) and not os.path.exists(os.path.join(tr, "palabras.json")),
   "aplicar: si cambia una frase ya grabada, sus tiempos se apartan y avisa que la voz cambia (%s)" % sal[-300:])

# ── el banco de módulos: su lint muerde y el catálogo está al día ────────────────────────────────────────────────────
r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "teatrino_objeto.py"), "lista"], capture_output=True, text=True)
ok(r.returncode == 0, "cada módulo de video/teatrino/ está registrado y al día (teatrino_objeto.py lista: %s)" % r.stdout.strip().splitlines()[-3:])
real = TO.MOTOR
bueno = open(os.path.join(real, "instrumentos", "sello.js"), encoding="utf-8").read()
TO.MOTOR = os.path.join(TMP, "motor")
os.makedirs(os.path.join(TO.MOTOR, "instrumentos"))
for que, mal in (("un color escrito", bueno.replace('class="tt-marco"', 'fill="#B9A3DB" class="tt-marco"')),
                 ("azar", bueno.replace("const k = sale(", "const k = Math.random() * sale(")),
                 ("una clase sin «tt-»", bueno.replace('class="tt-marco"', 'class="marco"')),
                 ("una dirección de red", bueno.replace("const NS =", 'const fuente = "https://ejemplo.gt/x.png";\nconst NS =')),
                 ("otro id", bueno.replace('id: "sello"', 'id: "timbre"'))):
    with open(os.path.join(TO.MOTOR, "instrumentos", "sello.js"), "w", encoding="utf-8") as fh:
        fh.write(mal)
    ok(TO.lint("instrumentos", "sello")[0], "negativo del lint: %s" % que)
with open(os.path.join(TO.MOTOR, "instrumentos", "sello.js"), "w", encoding="utf-8") as fh:
    fh.write(bueno)
ok(TO.lint("instrumentos", "sello")[0] == [], "el módulo sin tocar pasa el lint")
TO.MOTOR = real
fi = leer(os.path.join(real, "objetos", "cubesat.json"))
js = TO.sin_comentarios(open(os.path.join(real, "objetos", "cubesat.js"), encoding="utf-8").read())
ok(TO.revisar_ficha("objetos", "cubesat", fi, js) == [], "la ficha del cubesat está completa")
# el banco lee los telones EJECUTANDO el mundo (no buscándolos en el texto): uno que los arma con una función vale
if shutil.which("node"):
    def mundo_tmp(nombre, cuerpo):
        ruta = os.path.join(TMP, nombre + ".js")
        with open(ruta, "w", encoding="utf-8") as fh:
            fh.write('export default { id: "%s", referencia: "heroe", telones(W, H, kit) { %s } };\n' % (nombre, cuerpo))
        return ruta
    por, err = TO.telones_del_modulo(mundo_tmp("con-funcion", 'const capa = (id, fondo) => ({ id, fondo, svg: `<rect class="tt-telon" width="${W}" height="${kit.zona.centro_y}"/>` }); '
                                                              'return [capa("cielo", 0.05), { ...capa("suelo", 0.4), sombra: true }];'))
    ok(err is None and [t["id"] for t in por["9:16"]] == ["cielo", "suelo"] == [t["id"] for t in por["4:5"]] and all(t["svg"] for t in por["9:16"]),
       "el banco ve los telones que un mundo arma con una función, en los dos formatos (%s)" % err)
    ok(TO.telones_del_modulo(mundo_tmp("roto", "return kit.no_existe.algo;"))[1], "un mundo que revienta al armar sus telones sale con su error")
    fi_m, js_m = leer(TO.rutas("mundos", "orbita")[1]), TO.lint("mundos", "orbita")[1]
    ok(TO.revisar_ficha("mundos", "orbita", fi_m, js_m) == [], "la ficha de un mundo registrado casa con lo que su módulo arma")
    ok(any("no son los que arma" in x for x in TO.revisar_ficha("mundos", "orbita", dict(fi_m, telones=fi_m["telones"][:-1] + ["otro"]), js_m)),
       "negativo de la ficha: nombra un telón que el módulo no arma")
for que, mut in (("una pose a sangre que no existe", lambda x: x.update(a_sangre=["nadir"])), ("sin rasgos", lambda x: x.update(rasgos=[])),
                 ("un material que no es #RRGGBB", lambda x: x["materiales"].update(oro="dorado")), ("sin el ancla centro", lambda x: x["anclas"].pop("centro")),
                 ("un material que el módulo usa y la ficha no trae", lambda x: x["materiales"].pop("celda"))):
    mala = copy.deepcopy(fi)
    mut(mala)
    ok(TO.revisar_ficha("objetos", "cubesat", mala, js), "negativo de la ficha: %s" % que)
ok(any("no existe" in x for x in TO.revisar_ficha("objetos", "cubesat", dict(fi, fuentes=["gotica"]), js)) and TO.revisar_ficha("objetos", "cubesat", dict(fi, fuentes=["cursiva"]), js) == [],
   "un objeto puede pedir una fuente de la lista, y solo de la lista")
ok(TT.fuentes_de({"objetos": {"x": {"fuentes": ["cursiva"]}, "y": {}}}, {"x": 1, "y": 1}) == ['italic 400 80px "Instrument Serif"'] and "fuentes" not in motor,
   "la fuente que pide un objeto llega al motor; sin pedirla, el proyecto no cambia")

# ── M21: un registro de teatrino (sin estilo ni set) y el modo y el motor van juntos ─────────────────────────────────
import validate as VA   # noqa: E402


def m21(reg, ruta_rel):
    """Corre M21 sobre memoria/videos3d.json con ese registro añadido, sin escribirlo → [errores de M21 de ese registro]."""
    real_cargar = VA.cargar
    datos = real_cargar("memoria/videos3d.json") or {"videos3d": []}
    n = len(datos.get("videos3d", []))
    errores = []
    VA.cargar = lambda p: dict(datos, videos3d=datos.get("videos3d", []) + [reg]) if p == "memoria/videos3d.json" else real_cargar(p)
    real_err, real_warn = VA.err, VA.warn
    VA.err, VA.warn = (lambda m: errores.append(m)), (lambda m: None)
    try:
        VA.validar_video3d(set(leer(os.path.join(RAIZ, "design", "tokens.json"))["noche"]["paletas"]))
    finally:
        VA.cargar, VA.err, VA.warn = real_cargar, real_err, real_warn
    return [e for e in errores if "videos3d[%d]" % n in e]


entrega = os.path.join(RAIZ, "sesiones", "_teatrino", "_prueba_entrega")
shutil.rmtree(entrega, ignore_errors=True)
os.makedirs(entrega)
for f in ("guion.json", "teatro.json", "fuentes.md"):
    with open(os.path.join(entrega, f), "w", encoding="utf-8") as fh:
        fh.write(json.dumps({"tipo": "video3d"}) if f.endswith(".json") else "# Fuentes\n")
reg = {"id": "video3d-prueba-teatrino", "slug": "prueba-teatrino", "fecha": "2026-12-24", "ruta": os.path.relpath(entrega, RAIZ), "estilo": None, "set": None, "motor": "teatrino",
       "modo": "teatrino", "objeto": "cubesat", "mundos_teatro": ["orbita"], "gancho": {}, "cierre": {}, "paleta": "jacaranda", "musica": leer(os.path.join(FIX, "video3d.json"))["musica"],
       "duracion_s": 30.0, "estado": "listo"}
if hasattr(VA, "validar_video3d"):
    ok(m21(reg, entrega) == [], "M21 acepta un registro de teatrino (sin estilo ni set, con su objeto): %s" % m21(reg, entrega)[:2])
    ok(m21(dict(reg, objeto="platillo"), entrega), "negativo M21: un objeto que no está en el catálogo del teatrino")
    ok(m21(dict(reg, modo=None), entrega), "negativo M21: motor teatrino sin modo teatrino")
else:
    ok(False, "validate.py ya no tiene validar_video3d: revisa cómo prueba M21 esta batería")
shutil.rmtree(entrega, ignore_errors=True)

# ── el sonido del teatrino: una sola pista, la suya, que ningún otro flujo elige (decisión del usuario, 2026-12-25) ──
import inspect         # noqa: E402
import mezcla as MZ    # noqa: E402
import video as VD     # noqa: E402
cat_m = leer(os.path.join(RAIZ, "design", "musica", "catalogo.json"))["pistas"]
propia = next((p for p in cat_m if p["id"] == FL.MUSICA), None)
ok(propia and propia.get("uso") == "teatrino" and propia.get("paleta") is None and not propia.get("temas")
   and os.path.exists(os.path.join(RAIZ, "design", "musica", propia["archivo"])), "la pista «%s» está en el catálogo como de un solo flujo (uso, sin paleta ni temas)" % FL.MUSICA)
ok(leer(os.path.join(FIX, "video3d.json"))["musica"] == FL.MUSICA, "el fixture nace con la pista del teatrino")
ok(all((VD.elegir_musica_tema(t) or {}).get("id") != FL.MUSICA for t in VD.MUSICA_TEMAS), "ningún tema de música lleva a la pista del teatrino")
ok(all(p["id"] != FL.MUSICA for base in ("corrupcion-poder", "cielo-1") for p in MZ.pistas_paleta({"musica": base})), "las pistas que alternan por capítulo no incluyen la del teatrino")
ok(FL.MUSICA_VOLUMEN > VD.MUSICA_VOLUMEN and "musica_vol" in inspect.signature(MZ.pista_final).parameters, "la música del teatrino va más presente que el fondo de los demás flujos, y la mezcla acepta su volumen")
dato_p = os.path.join(TMP, "dato_musica")
os.makedirs(dato_p)
for nombre, cuerpo in (("dato.json", {"slug": "_prueba_musica", "estado": "borrador", "paleta": "jacaranda", "dato": "Un dato de prueba"}), ("datos.json", {"slug": "_prueba_musica", "cifras": []})):
    with open(os.path.join(dato_p, nombre), "w", encoding="utf-8") as fh:
        json.dump(cuerpo, fh)
r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "teatrino.py"), "preparar", dato_p, "--fixture", "--trabajo", os.path.join(TMP, "prep_musica")], cwd=RAIZ, capture_output=True, text=True)
st_p = leer(os.path.join(TMP, "prep_musica", "video3d.json")) if r.returncode == 0 else {}
ok(st_p.get("musica") == FL.MUSICA and st_p.get("musica_tema") is None and "música %s" % FL.MUSICA in r.stdout and "la música «" not in r.stdout,
   "preparar deja la pista del teatrino (no la de la paleta ni la del tema) y no habla de rotar la música: %s" % (r.stdout + r.stderr)[-300:])
r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "teatrino.py"), "preparar", dato_p, "--fixture", "--musica-tema", "sociedad", "--trabajo", os.path.join(TMP, "prep_musica_2")], cwd=RAIZ, capture_output=True, text=True)
ok(r.returncode == 2, "negativo: `preparar --musica-tema` ya no existe en el teatrino (salió %d)" % r.returncode)

# ── el registro de reglas y la tabla ─────────────────────────────────────────────────────────────────────────────────
r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "teatrino.py"), "reglas", "--para", "director"], capture_output=True, text=True)
ok(r.returncode == 0 and all(("**TT%d**" % i) in r.stdout for i in range(12)), "teatrino.py reglas --para director imprime TT0–TT11")
r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "teatrino.py"), "teatro", os.path.join(TMP, "base"), "--check"], capture_output=True, text=True)
ok(r.returncode == 0 and "0 fallas" in r.stdout and os.path.exists(os.path.join(TMP, "base", "locucion.json")), "teatro --check pasa sobre el fixture y deja locucion.json: %s" % r.stdout[-200:])

# ── la cadena entera (sin RAPIDO): voz falsa → tiempos → render 9:16 y 4:5 → montaje → entrega de prueba ─────────────
if os.environ.get("RAPIDO") == "1":
    print("SKIP   make teatrino-fixture (RAPIDO=1)")
else:
    r = subprocess.run(["make", "teatrino-fixture"], cwd=RAIZ, capture_output=True, text=True)
    ent = os.path.join(FIX, "trabajo", "entrega")
    ok(r.returncode == 0 and all(os.path.exists(os.path.join(ent, f)) for f in ("video.mp4", "video_4x5.mp4", "portada.png", "portada_4x5.png", "subtitulos.srt", "caption.md", "fuentes.md", "guion.json", "teatro.json")),
       "make teatrino-fixture deja la entrega completa: %s" % (r.stdout + r.stderr)[-400:])
    if r.returncode == 0:
        gj = leer(os.path.join(ent, "guion.json"))
        ok(gj["tipo"] == "video3d" and gj["id"] == "video3d-_fixture_teatrino" and gj["motor"] == "teatrino" and gj["objeto"] == "cubesat" and gj["objetos_teatro"] == ["cubesat", "quetzal1"] and gj["fixture"] is True and gj["creditos_voz"] is None and gj["musica"] == FL.MUSICA,
           "el guion.json de entrega es de la familia /video-3d, con su id, su motor y su objeto")
        r2 = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "teatrino.py"), "entregar", os.path.join(FIX, "trabajo")], cwd=RAIZ, capture_output=True, text=True)
        ok(r2.returncode == 1 and "voz falsa" in r2.stdout, "negativo: una voz falsa no se entrega a videos3d/ (solo con --salida)")

shutil.rmtree(TMP, ignore_errors=True)
for x in F:
    print("FALLA " + x)
print("teatrino: %d comprobaciones · %s" % (N[0], "ok" if not F else "%d falla(s)" % len(F)))
sys.exit(1 if F else 0)
