#!/usr/bin/env python3
"""teatrino_flujo.py — la cadena de /teatrino alrededor del motor: del dato entregado al video entregado.

Un TRABAJO de teatrino es un TRABAJO de la familia /video-3d (sesiones/video3d-<slug>/, video3d.json con `modo` y `motor`
«teatrino»): comparte con ella la preparación, la voz (video3d.py voz | voz-falsa | descargar | escuchar), la mezcla, el
caption, la carpeta de entrega (videos3d/<fecha>-<slug>/) y el registro (memoria.py --video3d). Lo propio es el guion
visual (teatro.json) y su motor. Todos los subcomandos se piden por `teatrino.py`:

  preparar <dato> [--slug S] [--tema T] [--fixture]
                               el TRABAJO desde un dato entregado de /dato (sus cifras verificadas pasan a base/datos.json)
  digesto TRABAJO              lo que lee el director: cifras y hechos verificados, el catálogo, el contrato y el presupuesto
  ganchos TRABAJO --check | --usar ID [--por usuario|critico|propio] [--recomendado ID]
                               los 5 ganchos de ganchos.json (TG1–TG3) y el que eligió el usuario
  cierres TRABAJO --check | --usar ID [--por …] [--recomendado ID]
                               los 5 cierres de cierres.json (TG4) y el elegido, que pasa a la última toma de teatro.json
  tiempos TRABAJO              la voz manda: palabras.json y tiempos.json con la voz grabada (o la falsa) y los gates otra vez
  montar TRABAJO               voz + música del tema + efectos del catálogo a −14 LUFS, el .srt y la portada de cada formato
  producir TRABAJO [--sin-render]   tiempos → teatro --check → render 9:16 → render 4:5 → montar (deja producir.log)
  entregar TRABAJO [--salida DIR]   videos3d/<fecha>-<slug>/ con el guion.json de entrega que registra memoria.py --video3d

Salidas: 0 bien · 1 falla · 2 uso incorrecto.
"""
import argparse, datetime, glob, json, os, re, shutil, subprocess, sys, time

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
import teatrino as TT          # noqa: E402
import teatrino_gates as TG    # noqa: E402

GANCHO_S, GANCHO_CAR = 6.5, 100          # TG1: el gancho es UNA oración de ≤ 6.5 s
DURACION_S = int(sum(TG.OBJETIVO_S) / 2)   # con lo que nace un TRABAJO: el centro del objetivo de TT8 (75 s)
# El sonido del teatrino (decisión del usuario, 2026-12-25): la MISMA pista en todos, para que se reconozca en el primer
# segundo; no se elige por tema ni por paleta. Va más presente que el fondo de los demás flujos (video.MUSICA_VOLUMEN):
# queda unos 12–15 dB bajo la voz, como en la prueba que el usuario oyó y aprobó.
MUSICA = "teatrino"
MUSICA_VOLUMEN = 0.35
APERTURAS_MIN = 4                        # TG2: de las 5 opciones, al menos 4 entran por otro lado
RE_SABIAS = TG.RE_SABIAS                 # TG2 y TT3: el formato abre SIEMPRE con «¿Sabías que…» (usuario, 2026-12-24)
SFX_CORTE, CORTE_CADA_S = "whip", 4.0    # un corte de escena suena; nunca dos en menos de 4 s
SFX_SALIR = "whoosh"                     # el objeto que sale de su caja
SFX_CIERRE = (("voto", 1.0), ("tic", 1.5))   # el clic de «Siguiendo» y su campanita, como en toda la familia
PORTADAS = {"9:16": "portada.png", "4:5": "portada_4x5.png"}
VIDEOS = {"9:16": "video.mp4", "4:5": "video_4x5.mp4"}


def leer(ruta, defecto=None):
    try:
        with open(ruta, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return defecto


def escribir(ruta, obj):
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=2)
        f.write("\n")


def rel(p):
    return os.path.relpath(p, RAIZ)


def falla(msg):
    print("FALLA " + msg)
    return 1


def estado(trabajo):
    return leer(os.path.join(trabajo, "video3d.json"), {}) or {}


def es_trabajo(trabajo):
    return estado(trabajo).get("motor") == "teatrino"


# ── preparar y digesto ───────────────────────────────────────────────────────────────────────────────────────────────
def resolver_dato(arg):
    """La carpeta de un dato entregado: «ultimo», una carpeta con dato.json o un slug de datos/."""
    if arg == "ultimo":
        regs = [d for d in (leer(os.path.join(RAIZ, "memoria", "datos.json"), {}) or {}).get("datos", []) if d.get("estado") in ("listo", "publicado")]
        return os.path.join(RAIZ, sorted(regs, key=lambda d: (d["fecha"], d["id"]))[-1]["ruta"]) if regs else None
    for cand in (arg, os.path.join(RAIZ, arg), os.path.join(RAIZ, "datos", arg)):
        if os.path.isfile(os.path.join(cand, "dato.json")):
            return os.path.abspath(cand)
    hits = sorted(glob.glob(os.path.join(RAIZ, "datos", "*-" + arg)))
    return hits[-1] if hits and os.path.isfile(os.path.join(hits[-1], "dato.json")) else None


def cmd_preparar(a):
    dato = resolver_dato(a.dato)
    if not dato:
        return falla("no encuentro el dato «%s» (un slug de datos/, una carpeta con dato.json o «ultimo»): una pista corre /dato primero" % a.dato)
    d = leer(os.path.join(dato, "dato.json"), {})
    if d.get("estado") not in ("listo", "publicado") and not a.fixture:
        return falla("el dato está «%s»: /teatrino solo parte de datos listos o publicados" % d.get("estado"))
    slug = a.slug or d["slug"]
    orden = [sys.executable, os.path.join(AQUI, "video3d.py"), "preparar", slug, "--tema", a.tema or d.get("dato") or d.get("tema") or slug,
             "--paleta", d["paleta"], "--duracion", str(DURACION_S), "--desde", dato] + \
            (["--trabajo", a.trabajo] if a.trabajo else [])
    r = subprocess.run(orden, cwd=RAIZ, capture_output=True, text=True)
    # la familia 3D elige y rota la música por paleta: aquí no aplica (el teatrino trae la suya), así que eso no se repite
    sys.stdout.write("".join(x for x in (r.stdout + r.stderr).splitlines(True) if r.returncode or not (x.startswith("TRABAJO ") or "la música «" in x)))
    if r.returncode:
        return r.returncode
    trabajo = os.path.abspath(a.trabajo or os.path.join(RAIZ, "sesiones", "video3d-" + slug))
    st = estado(trabajo)
    st.update({"modo": "teatrino", "motor": "teatrino", "dato": rel(dato), "duracion_s": DURACION_S, "musica": MUSICA, "musica_tema": None,
               **({"fixture": True} if a.fixture else {})})
    escribir(os.path.join(trabajo, "video3d.json"), st)
    print("TRABAJO %s · modo teatrino · música %s (la de todos los teatrinos) · digesto: python3 scripts/teatrino.py digesto %s" % (rel(trabajo), MUSICA, rel(trabajo)))
    return 0


def teatrinos_hechos(slug):
    regs = (leer(os.path.join(RAIZ, "memoria", "videos3d.json"), {}) or {}).get("videos3d", [])
    return [v for v in regs if v.get("motor") == "teatrino" and v.get("slug") != slug]


def previos_de(trabajo):
    """Los teatrinos ya entregados contra los que rota este TRABAJO; una maqueta de prueba (fixture) no rota."""
    st = estado(trabajo)
    return [] if st.get("fixture") else teatrinos_hechos(st.get("slug"))


def cmd_digesto(a):
    trabajo = os.path.abspath(a.trabajo)
    st, cat = estado(trabajo), leer(TT.CATALOGO, {})
    ids, cifras = TG.respaldos(trabajo)
    d = leer(os.path.join(RAIZ, st.get("dato") or "", "dato.json"), {}) if st.get("dato") else {}
    L = ["# Digesto del teatrino · %s" % (st.get("slug") or os.path.basename(trabajo)), "",
         "- Tema: %s" % st.get("tema", ""), "- Dato de origen: %s" % (st.get("dato") or "—"), "- Tesis: %s" % d.get("tesis", ""),
         "- No afirma: %s" % "; ".join(d.get("no_afirma") or []), "- Paleta: %s · música: %s" % (st.get("paleta"), st.get("musica")),
         "", "## Cifras verificadas (las únicas que la voz y la pantalla pueden decir; su id va en `respaldo`)"]
    for cid, c in cifras.items():
        L.append("- %s: %s = %s %s (%s) · %s" % (cid, c.get("concepto", ""), c.get("valor_final", c.get("valor")), c.get("unidad", ""),
                                                c.get("periodo") or c.get("anio") or "", c.get("fuente") or c.get("url") or ""))
    hechos = []
    for f in sorted(glob.glob(os.path.join(trabajo, "verificacion*.json"))):
        hechos += [h for h in (leer(f, {}) or {}).get("hechos") or [] if isinstance(h, dict) and h.get("id") in ids]
    L += ["", "## Hechos verificados (lo que se puede afirmar y dibujar sin número; su id va en `respaldo`)"]
    L += ["- %s · %s · %s" % (h["id"], h.get("estado"), h.get("texto", "")) for h in hechos] or ["(ninguno todavía: la ficha del objeto se verifica antes del guion)"]
    FO = leer(os.path.join(trabajo, "objeto.json"))
    L += ["", "## La ficha del objeto de este video (%s)" % ("objeto.json" if FO else "FALTA objeto.json: TT4")]
    if FO:
        for k, fo in (FO.get("objetos") or {FO.get("id"): FO}).items():
            L += ["- %s («%s») · rasgos con respaldo: %s" % (k, fo.get("nombre"), ", ".join((fo.get("rasgos") or {})) or "ninguno")]
        L += ["- mundos con respaldo: %s" % (", ".join((FO.get("mundos") or {})) or "ninguno")]
    L += ["- Forma de objeto.json con varios objetos: {\"objetos\": {\"<id>\": {\"nombre\", \"rasgos\": {\"<rasgo>\": {\"respaldo\": [ids]}}}}, \"mundos\": {\"<mundo>\": {\"respaldo\": [ids]}}}"]
    L += ["", "## El catálogo (design/teatrino/catalogo.json: lo único que el motor sabe dibujar; lo que falte se pide con un brief)"]
    for oid, f in (cat.get("objetos") or {}).items():
        L += ["### Objeto `%s`: %s" % (oid, f["que"]),
              "- rasgos que dibuja (cada uno pide respaldo, TT4): " + "; ".join("`%s` %s%s" % (r["id"], r["que"], " (opcional: `objeto.sin`)" if r.get("opcional") else "") for r in f["rasgos"]),
              "- poses: " + "; ".join("`%s` %s" % (k, p.get("que", "")) for k, p in f["poses"].items()),
              "- a sangre (abre el cuadro 0): %s · diminuto (pide aro): %s" % (", ".join(f["a_sangre"]) or "—", ", ".join(f["diminuto"]) or "—"),
              "- anclas: %s" % ", ".join(f["anclas"]),
              "- acciones: " + "; ".join("`%s` %s → %s" % (k, x["que"], json.dumps(x["ejemplo"], ensure_ascii=False)) for k, x in (f.get("acciones") or {}).items())]
    L += ["### Cuándo empieza una acción (todas, las del motor y las de la ficha)",
          "- Con `\"dice\": \"<palabra de la frase>\"` empieza cuando la voz dice esa palabra, y no al abrir la frase; con `\"dur\": <segundos>` dura eso y no lo que quede de la frase. "
          "Lo que la voz nombra al final («…y se abrieron») lleva su `dice`.",
          "### Acciones del motor (valen para CUALQUIER objeto, además de las de su ficha)",
          "- `girar` {\"tipo\": \"girar\", \"grados\": 90}: gira sobre su eje mientras dura la frase.",
          "- `salir` {\"tipo\": \"salir\", \"de\": \"izq|der|arriba|abajo\", \"dice\": \"<palabra de la frase>\"}: el objeto NO se ve desde que abre su escena y sale de ese lado, "
          "con un rebote, cuando la voz dice la palabra (sale de la caja, del sobre o del cohete que el mundo dibuja ahí). Las tomas anteriores de esa escena no le cuelgan papeles ni instrumentos.",
          "- `irse` {\"tipo\": \"irse\", \"a\": \"izq|der|arriba|abajo\", \"dice\": \"<palabra de la frase>\"}: cuando la voz dice la palabra el objeto se achica hacia ese lado hasta que ya no está "
          "(se hunde, se pierde, se acaba), y no vuelve en lo que queda de su escena: no se dibuja cómo se rompe."]
    L += ["### Mundos"] + ["- `%s`: %s%s" % (k, f["que"], " · AFIRMA que %s (pide respaldo, TT4)" % f["afirma"] if f.get("afirma") else " · no afirma ningún lugar")
                           for k, f in (cat.get("mundos") or {}).items()]
    for clase in ("papeles", "instrumentos"):
        L += ["### %s" % clase.capitalize()] + ["- `%s`: %s · datos: %s · ejemplo: %s" % (k, f["que"], json.dumps(f["datos"], ensure_ascii=False), json.dumps(f["ejemplo"], ensure_ascii=False))
                                                for k, f in (cat.get(clase) or {}).items()]
    previos = teatrinos_hechos(st.get("slug"))[-6:]
    L += ["", "## Frases ya usadas en otros teatrinos (no las repitas)"] + \
         (["- %s · gancho: «%s» · cierre: «%s»" % (v["slug"], (v.get("gancho") or {}).get("texto", ""), (v.get("cierre") or {}).get("texto", "")) for v in reversed(previos)] or ["- (ninguno todavía)"])
    car = int((TG.OBJETIVO_S[0] - TG.COLA_S) * TG.CAR_S * 0.9), int((TG.OBJETIVO_S[1] - TG.COLA_S) * TG.CAR_S * 0.9)   # 0.9: las pausas entre tomas
    L += ["", "## Presupuesto y contrato",
          "- %d–%d s: ≈ %d–%d caracteres de voz (%.1f por segundo), de %d tomas en adelante, ninguna frase de más de %d s." % (*TG.OBJETIVO_S, *car, TG.CAR_S, TG.TOMAS_MIN, TG.TOMA_MAX_S),
          "- El video ABRE con «¿Sabías que…?» y después EXPLICA: abre una pregunta en los primeros %d s (`pregunta.toma`), la contesta por pasos y la paga (`pago.toma`) antes del cierre." % TG.PREGUNTA_S,
          "- ESCENAS: cuando cambia el tema cambia la escena (otro mundo, otro objeto, o los dos): es un CORTE. Ninguna escena pasa de %d s; a lo más %d mundos y %d objetos, UN objeto por toma." % (TG.ESCENA_S[1], TG.MUNDOS_MAX, TG.OBJETOS_MAX),
          "- `\"pausa\": 0.6` en una toma deja ese silencio después de su frase (0.2–1.2 s): para lo que pesa, no para todas.",
          "- Un titular dura hasta el siguiente titular, cifra o cierre; con `\"dura\": \"toma\"` se va con su toma.",
          "- Cada toma trae algo nuevo a la pantalla (otra pose, una acción, un papel, un instrumento, un titular o una cifra): TT10.",
          "- Las reglas: `python3 scripts/teatrino.py reglas --para director`. La geometría de una pose: `python3 scripts/teatrino_geo.py <objeto> --pose <pose>`.",
          "- `teatro.json` (las frases `dice`, seguidas, son la narración entera; cifras en dígitos):", "```json",
          json.dumps({"version": 1, "motor": "teatrino", "paleta": st.get("paleta") or "<paleta>", "bucle": False, "idea": "<qué se explica y con qué escenas>",
                      "pregunta": {"toma": 2}, "pago": {"toma": "<la toma que la contesta>"},
                      "aviso": "<opcional: «Maqueta · no a escala» si un color o una proporción del objeto no consta>",
                      "objeto": {"id": "<catálogo>", "sin": []},
                      "tomas": [{"dice": "<el gancho elegido: «¿Sabías que…?»>", "mundo": "<catálogo>", "acto": True, "respaldo": ["<id>"], "camara": {"de": "<pose a sangre>", "a": "<pose>", "espera": 0.6},
                                 "titular": {"texto": "<se lee en silencio>"}},
                                {"dice": "<la pregunta que el video va a explicar: «¿Cómo…?», «¿Por qué…?»>", "respaldo": ["<id>"], "camara": {"a": "<pose>"}, "titular": {"texto": "<la pregunta, corta>"}},
                                {"dice": "<frase que abre OTRA ESCENA: cambia el mundo, el objeto o los dos>", "mundo": "<otro mundo>", "objeto": "<otro objeto, o el mismo>", "acto": True,
                                 "respaldo": ["<id>"], "camara": {"a": "<pose del objeto de esta escena>"}, "accion": {"tipo": "girar", "grados": 90},
                                 "papeles": [{"tipo": "etiqueta", "ancla": "<ancla>", "lineas": ["<kicker>", "<nombre de la ficha>", "<pie>"]}],
                                 "instrumentos": [{"tipo": "<catálogo>", "dice": "<palabra de la frase>"}],
                                 "cifra": {"valor": "<como en la fuente>", "rotulo": "<qué es>", "fuente": "<fuente corta>", "respaldo": "<id de cifra>", "dice": "<palabra>"}},
                                {"dice": "<el cierre elegido>", "cierre": True, "camara": {"a": "<la pose del cuadro 0>"}}],
                      "caption": {"tiktok": "…", "instagram": "…", "facebook": "…", "shorts": "<título ≤ 60>\n… #Shorts"}}, ensure_ascii=False, indent=1), "```"]
    print("\n".join(L))
    return 0


# ── los 5 ganchos y los 5 cierres (el usuario elige) ─────────────────────────────────────────────────────────────────
def angulo(texto):
    """Por dónde entra un gancho: sus tres primeras palabras después de «¿Sabías que»."""
    ws = TG.fichas(texto)
    return " ".join((ws[2:] if ws[:2] == ["sabias", "que"] else ws)[:3])


def revisar_ganchos(G, trabajo):
    F, cat, st = [], leer(TT.CATALOGO, {}), estado(trabajo)
    ids, _ = TG.respaldos(trabajo)
    gs = (G or {}).get("ganchos")
    if not isinstance(gs, list) or len(gs) != 5 or len({g.get("id") for g in gs if isinstance(g, dict)}) != 5:
        return ["TG1 ganchos.json trae 5 candidatos ({id, familia, dice, titular, objeto, abre, respaldo}) con ids distintos: el usuario elige entre cinco"]
    for g in gs:
        gid, dice = g.get("id"), str(g.get("dice") or "").strip()
        ficha = (cat.get("objetos") or {}).get(g.get("objeto"))
        if not dice or len(re.findall(r"[.?!…]+(?:\s|$)", dice)) > 1 or len(dice) > GANCHO_CAR:
            F.append("TG1 gancho %s: `dice` es UNA oración de ≤ %d caracteres (≈ %.1f s): llegó de %d" % (gid, GANCHO_CAR, GANCHO_S, len(dice)))
        if not TG.RE_GUATEMALA.search(dice):
            F.append("TG1 gancho %s: no dice «Guatemala»" % gid)
        if not str(g.get("titular") or "").strip() or len(str(g.get("titular"))) > TG.TEXTO_MAX["titular"]:
            F.append("TG1 gancho %s: lleva `titular` (≤ %d caracteres): lo que se lee en silencio en el cuadro 0" % (gid, TG.TEXTO_MAX["titular"]))
        if not ficha and not g.get("brief"):
            F.append("TG3 gancho %s: `objeto` «%s» no está en el catálogo; si hay que construirlo, dilo en `brief` (qué objeto, qué rasgos verificados)" % (gid, g.get("objeto")))
        elif ficha and g.get("abre") not in (ficha.get("a_sangre") or []) and g.get("abre") not in [k for k in (ficha.get("acciones") or {}) if k != "girar"]:
            F.append("TG3 gancho %s: `abre` «%s» no es una pose a sangre ni una acción de «%s» (%s)" % (gid, g.get("abre"), g.get("objeto"), ", ".join(ficha.get("a_sangre") or [])))
        rs = g.get("respaldo") if isinstance(g.get("respaldo"), list) else []
        if not rs or [x for x in rs if x not in ids]:
            F.append("TG3 gancho %s: su `respaldo` son ids verificados del TRABAJO (llegó %s)" % (gid, rs or "vacío"))
    for g in gs:
        if not RE_SABIAS.search(TG.llano(g.get("dice"))):
            F.append("TG2 gancho %s: abre con «¿Sabías que…» (llegó «%s…»): es la apertura del formato; lo que cambia entre las cinco es el ángulo" % (g.get("id"), " ".join(str(g.get("dice") or "").split()[:4])))
    angulos = [angulo(g.get("dice")) for g in gs]
    if len(set(angulos)) < APERTURAS_MIN:
        F.append("TG2 tras «¿Sabías que…» las 5 opciones siguen con %d arranques distintos (mínimo %d): cada una entra por otro lado de la historia (el tamaño, quién, cuánto, cómo, qué vio): %s"
                 % (len(set(angulos)), APERTURAS_MIN, " · ".join("«…%s»" % x for x in angulos)))
    if len({g.get("familia") for g in gs}) < APERTURAS_MIN:
        F.append("TG2 las 5 opciones son de %d familias (mínimo %d): `familia` dice por dónde entra cada una" % (len({g.get("familia") for g in gs}), APERTURAS_MIN))
    usados = {angulo((v.get("gancho") or {}).get("texto")) for v in previos_de(trabajo)[-3:]}
    return F + (["AVISO TG2 el arranque «…%s» ya abrió uno de los últimos teatrinos (se avisa; el usuario decide)" % x for x in sorted(set(angulos) & usados - {""})])


def revisar_cierres(C, trabajo):
    F = []
    cs = (C or {}).get("cierres")
    if not isinstance(cs, list) or len(cs) != 5 or len({c.get("id") for c in cs if isinstance(c, dict)}) != 5:
        return ["TG4 cierres.json trae 5 candidatos ({id, dice, que_dice}) con ids distintos: el usuario elige entre cinco"]
    previos = {" ".join(TG.fichas((v.get("cierre") or {}).get("texto"))) for v in previos_de(trabajo)[-6:]}
    for c in cs:
        dice = str(c.get("dice") or "").strip()
        if not dice or len(dice) > TG.CIERRE_MAX:
            F.append("TG4 cierre %s: cabe en %d caracteres (llegó de %d): la consecuencia en una frase" % (c.get("id"), TG.CIERRE_MAX, len(dice)))
        m = TG.RE_ANUNCIA.search(dice)
        if m or re.search(r"\b(en resumen|en conclusi[oó]n|en suma|para terminar|por [uú]ltimo)\b", dice, re.I):
            F.append("TG4 cierre %s: anuncia el final o pide seguir («%s»): dice la consecuencia, no que el video termina" % (c.get("id"), m.group(0) if m else "cierre anunciado"))
        if re.search(r"\d", dice) and not c.get("respaldo"):
            F.append("TG4 cierre %s: trae una cifra y no dice su `respaldo`" % c.get("id"))
        if " ".join(TG.fichas(dice)) in previos:
            F.append("TG4 cierre %s: es el cierre de otro teatrino ya entregado" % c.get("id"))
    if len({" ".join(TG.fichas(c.get("dice"))[:3]) for c in cs}) < 4:
        F.append("TG4 los 5 cierres empiezan casi igual: son cinco consecuencias distintas, no una frase con cinco finales")
    return F


def _elegir(a, archivo, clave, revisar):
    trabajo = os.path.abspath(a.trabajo)
    X = leer(os.path.join(trabajo, archivo))
    if X is None:
        return falla("no hay %s en %s" % (archivo, rel(trabajo)))
    F = revisar(X, trabajo)
    for x in F:
        print(x if x.startswith("AVISO") else "FALLA " + x)
    F = [x for x in F if not x.startswith("AVISO")]
    if F or not a.usar:
        print("%s: %d falla(s)" % (clave, len(F)))
        return 1 if F else 0
    if a.usar == "dictado":
        if not a.texto:
            return falla("--usar dictado lleva --texto \"…\" (lo que dictó el usuario, casi literal)")
        el = {"id": "dictado", "dice": a.texto.strip(), **({"titular": a.titular} if getattr(a, "titular", None) else {})}
    else:
        el = next((x for x in X[clave] if x.get("id") == a.usar), None)
        if not el:
            return falla("«%s» no está en %s (%s)" % (a.usar, archivo, ", ".join(x["id"] for x in X[clave])))
    st = estado(trabajo)
    uno = clave[:-1]
    st[uno] = dict(el, elegido_por=a.por, recomendado=a.recomendado or X.get("recomendado"))
    escribir(os.path.join(trabajo, "video3d.json"), st)
    T = leer(os.path.join(trabajo, "teatro.json"))
    if uno == "cierre" and isinstance(T, dict) and T.get("tomas"):
        T["tomas"][-1]["dice"] = el["dice"]
        T["tomas"][-1]["cierre"] = True
        if el.get("respaldo"):                               # el cierre elegido trae el suyo; el de la toma era del borrador
            T["tomas"][-1]["respaldo"] = list(el["respaldo"])
        escribir(os.path.join(trabajo, "teatro.json"), T)
        print("cierre «%s» puesto en la última toma de teatro.json: repasa `teatrino.py teatro %s --check`" % (el["id"], rel(trabajo)))
    else:
        print("%s «%s» elegido por %s%s" % (uno, el["id"], a.por, " (recomendado: %s)" % st[uno]["recomendado"] if st[uno].get("recomendado") else ""))
    return 0


def cmd_ganchos(a):
    return _elegir(a, "ganchos.json", "ganchos", revisar_ganchos)


def cmd_cierres(a):
    return _elegir(a, "cierres.json", "cierres", revisar_cierres)


# ── la voz: locucion.json (para video3d.py voz) y los tiempos reales ─────────────────────────────────────────────────
def locucion(T, st):
    """locucion.json desde las tomas: una escena de voz por toma; el gancho solo y las demás de corrido en secuencias de
    hasta tres, para que una retoma cueste poco. → (locución, fallas)"""
    import video as VD
    import video3d as V3D
    esc, acto, sec, en_sec = [], 0, 1, 0
    for n, o in enumerate(T["tomas"], 1):
        acto += 1 if (o.get("acto") or n == 1) else 0
        if n == 2 or en_sec >= 3 or T["tomas"][n - 2 if n > 1 else 0].get("pausa"):   # tras una pausa la voz se graba aparte: el silencio es de verdad
            sec, en_sec = (sec + 1 if n > 1 else sec), 0
        en_sec += 1
        esc.append({"n": n, "tipo": "gancho" if n == 1 else ("cierre" if o.get("cierre") else "toma"), "acto": acto, "secuencia": sec, "texto": o["dice"]})
    loc, F = V3D.locucion_de({"escenas": esc})
    for e, o in zip(loc, T["tomas"]):
        if o.get("pausa"):
            e["estimado_s"] = round(e["estimado_s"] - e["cola"] + max(e["cola"], float(o["pausa"])), 2)
            e["cola"] = max(e["cola"], float(o["pausa"]))
    secs, F2 = V3D.secuencias_de(loc)
    car = sum(len(x["voz"]) for x in loc)
    return {"voz": VD.VOZ, "caracteres": car, "estimado_s": round(sum(x["estimado_s"] for x in loc), 1), "objetivo_s": st.get("duracion_s"), "n_escenas": len(loc),
            "voz_continua": True, "secuencias": secs, "escenas": loc, "modo": "teatrino"}, F + F2


def tras_gates(trabajo, T):
    """Lo que `teatro --check` añade en un TRABAJO de verdad: el gancho y el cierre son los elegidos, el caption pasa V5 y
    se escribe locucion.json (lo que la voz va a decir). → (fallas, líneas para imprimir)"""
    import video3d as V3D
    st, F, L = estado(trabajo), [], []
    g, c = st.get("gancho") or {}, st.get("cierre") or {}
    if g.get("dice") and TG.fichas(g["dice"]) != TG.fichas(T["tomas"][0].get("dice")):
        F.append("TT3 la primera toma dice «%s» y el gancho elegido (%s) es «%s»: la toma 1 lleva el gancho tal cual" % (T["tomas"][0].get("dice"), g.get("id"), g["dice"]))
    if c.get("dice") and TG.fichas(c["dice"]) != TG.fichas(T["tomas"][-1].get("dice")):
        F.append("TT8 la última toma dice «%s» y el cierre elegido (%s) es «%s»" % (T["tomas"][-1].get("dice"), c.get("id"), c["dice"]))
    F += V3D.revisar_caption(T, st)
    if F:
        return F, L
    loc, F = locucion(T, st)
    if F:
        return F, L
    previa = leer(os.path.join(trabajo, "locucion.json"), {}) or {}
    if [e["voz"] for e in previa.get("escenas", [])] == [e["voz"] for e in loc["escenas"]]:
        L.append("la voz no cambió (la grabada sigue sirviendo)")
    escribir(os.path.join(trabajo, "locucion.json"), loc)
    L.append("locución: %s · %d caracteres (≈ %d créditos) · ≈ %.0f s · %d nodos de voz" % (rel(os.path.join(trabajo, "locucion.json")), loc["caracteres"], loc["caracteres"],
                                                                                         loc["estimado_s"], len(loc["secuencias"])))
    return [], L


def cmd_tiempos(a):
    import video as VD
    import video3d as V3D
    trabajo = os.path.abspath(a.trabajo)
    loc = leer(os.path.join(trabajo, "locucion.json"))
    if not loc:
        return falla("falta locucion.json: corre `teatrino.py teatro %s --check`" % rel(trabajo))
    faltan = [e["n"] for e in loc["escenas"] if not all(os.path.exists(os.path.join(trabajo, "audio", x % e["n"])) for x in ("voz_%d.mp3", "palabras_%d.json"))]
    if faltan:
        return falla("falta la voz de la(s) toma(s) %s: graba (referencias/fragmentos/voz-mcp.md) o `teatrino.py voz-falsa %s`" % (", ".join(map(str, faltan)), rel(trabajo)))
    try:
        tl, total, avisos = V3D.linea_de_tiempo(trabajo, loc, True)
    except ValueError as ex:
        return falla("V6 %s · rehaz la voz de esa toma (teatrino.py voz %s --sueltas N)" % (ex, rel(trabajo)))
    if VD.V20_FALLAS:   # una sigla deletreada o la voz trabada: lo midió video.py al apretar cada toma
        for x in VD.V20_FALLAS:
            print("FALLA", x)
        return 1
    palabras = [{"text": w["text"], "start": round(x["off"] + w["start"], 3), "end": round(x["off"] + w["end"], 3)} for x in tl for w in x["pantalla"]]
    real = os.path.exists(os.path.join(trabajo, "audio", "creditos.json"))
    escribir(os.path.join(trabajo, "palabras.json"), {"real": True, "voz_falsa": not real, "total_s": total, "palabras": palabras})
    escribir(os.path.join(trabajo, "tiempos.json"), {"real": real, "total_s": total, "escenas": [{"n": x["n"], "off": x["off"], "dur": x["dur"], "fin_voz": round(x["fin_voz"], 3)} for x in tl]})
    for x in avisos:
        print("AVISO", x)
    print("tiempos: %.1f s con la voz %s · %d palabras" % (total, "real" if real else "falsa (no se entrega)", len(palabras)))
    return TT.cmd_teatro(argparse.Namespace(trabajo=trabajo, check=True, hoja=False))


# ── el sonido, el montaje y la entrega ───────────────────────────────────────────────────────────────────────────────
def efectos_de(trabajo):
    """[(segundo, id)] de los efectos del teatro: el de la ficha de cada papel e instrumento cuando entra (una casilla, uno
    por palabra), la salida del objeto en el gancho y el clic de «Siguiendo» en el cierre. Solo ids del catálogo de efectos."""
    g, motor, _, _ = TT.resolver(trabajo, "9:16")
    cat = leer(TT.CATALOGO, {})
    t1 = motor["tomas"][0]
    out = [(round(t1["t0"], 3), "whoosh")] if t1.get("de") in (cat["objetos"][t1["objeto"]].get("a_sangre") or []) else []
    ultimo = -99.0
    for o in motor["tomas"]:
        if o.get("corte") and o["t0"] - ultimo >= CORTE_CADA_S:
            out.append((round(o["t0"], 3), SFX_CORTE))
            ultimo = o["t0"]
    out += [(round(o["accion"]["t"], 3), SFX_SALIR) for o in motor["tomas"] if (o.get("accion") or {}).get("tipo") == "salir"]
    for clase in ("papeles", "instrumentos"):
        for q in motor[clase]:
            sfx = (cat[clase][q["tipo"]] or {}).get("sfx")
            if sfx:
                out += [(round(q["t"] + d, 3), sfx) for d in (q["datos"].get("tiempos") or [0.0])]
    ci = g["capa"].get("cierre")
    if ci:
        fin = max(w["end"] for w in g["capa"]["palabras"])
        out += [(round(fin + 0.35 + d, 3), k) for k, d in SFX_CIERRE]
    return sorted(out)


def cmd_montar(a):
    import video as VD
    import video3d as V3D
    import mezcla as MZ
    trabajo = os.path.abspath(a.trabajo)
    st, T = estado(trabajo), leer(os.path.join(trabajo, "tiempos.json"))
    P = leer(os.path.join(trabajo, "palabras.json"))
    if not T or not P:
        return falla("faltan los tiempos: corre `teatrino.py tiempos %s`" % rel(trabajo))
    sal, segs = os.path.join(trabajo, "salida"), os.path.join(trabajo, "segs")
    os.makedirs(segs, exist_ok=True)
    efectos, maestro, fallas = efectos_de(trabajo), None, []
    for f in TT.FORMATOS:
        mudo = os.path.join(sal, "teatrino_%s.mp4" % f.replace(":", "x"))
        if not os.path.exists(mudo):
            return falla("falta %s: corre `teatrino.py render %s --formato todos`" % (rel(mudo), rel(trabajo)))
        D = VD.ffprobe_dur(mudo)
        if abs(D - T["total_s"]) > 0.15:
            fallas.append("V8 %s dura %.2f s y la voz %.2f s: vuelve a renderizar tras `tiempos`" % (f, D, T["total_s"]))
        if maestro is None:
            voz = MZ.mezclar_voz(trabajo, {"escenas": [{"n": e["n"]} for e in T["escenas"]]}, [e["off"] for e in T["escenas"]], D, segs)
            if st.get("musica") != MUSICA:   # un TRABAJO anterior a la pista única: al volver a montar queda con ella
                st["musica"], st["musica_tema"] = MUSICA, None
                escribir(os.path.join(trabajo, "video3d.json"), st)
            pista = next(p for p in leer(os.path.join(RAIZ, "design", "musica", "catalogo.json"))["pistas"] if p["id"] == MUSICA)
            fondo = os.path.join(segs, "musica.wav")
            VD.musica_bucle(os.path.join(RAIZ, "design", "musica", pista["archivo"]), D, fondo)
            maestro, _, n = MZ.pista_final(voz, fondo, efectos, D, segs, musica_vol=MUSICA_VOLUMEN)
            print("audio: %d voces · música %s · %d efectos (%s)" % (len(T["escenas"]), st["musica"], n, ", ".join("%s %.1f" % (i, t) for t, i in efectos)))
        video = os.path.join(sal, VIDEOS[f])
        VD.ff("-i", mudo, "-i", maestro, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest", "-movflags", "+faststart", video)
        mf = VD.medir(video)
        if mf["input_tp"] > VD.TP_MAX:   # el AAC puede pasar el pico: se rehace con limitador, como en toda la familia
            lim = os.path.join(segs, "mezcla_final_lim.wav")
            VD.ff("-i", maestro, "-af", "alimiter=limit=0.79:level=false", "-ar", "48000", lim)
            os.replace(lim, maestro)
            VD.ff("-i", mudo, "-i", maestro, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest", "-movflags", "+faststart", video)
            mf = VD.medir(video)
        if abs(mf["input_i"] - VD.LUFS) > VD.LUFS_TOL or mf["input_tp"] > VD.TP_MAX:
            fallas.append("V8 %s sonoridad %.1f LUFS / %.1f dBTP (se espera %.0f ±%.1f, ≤ %.0f)" % (f, mf["input_i"], mf["input_tp"], VD.LUFS, VD.LUFS_TOL, VD.TP_MAX))
        _, motor, _, _ = TT.resolver(trabajo, f)
        t_portada = min(D - 0.2, motor["tomas"][0]["t0"] + motor["tomas"][0]["mov"] + 0.2)   # el objeto ya entero, con el titular del gancho
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", "%.2f" % t_portada, "-i", video, "-frames:v", "1", os.path.join(sal, PORTADAS[f])], check=False)
        print("video %s %.1f s · %.1f LUFS · %.1f dBTP → %s" % (f, VD.ffprobe_dur(video), mf["input_i"], mf["input_tp"], rel(video)))
    with open(os.path.join(sal, "subtitulos.srt"), "w", encoding="utf-8") as fh:
        fh.write(VD.texto_srt(*V3D.escenas_srt({"capa": {"palabras": P["palabras"]}}, T)))
    for x in fallas:
        print("FALLA", x)
    return 1 if fallas else 0


def cmd_producir(a):
    """De la voz al video: tiempos (con los gates otra vez) → render 9:16 → render 4:5 → montar. Se detiene en el primero
    que falla y deja una línea por paso en producir.log (de ahí mide costo.py los minutos de la pieza)."""
    trabajo = os.path.abspath(a.trabajo)
    pasos = [("tiempos", lambda: cmd_tiempos(argparse.Namespace(trabajo=trabajo)))]
    if not a.sin_render:
        pasos += [("render %s" % f, (lambda f=f: TT.cmd_render(argparse.Namespace(trabajo=trabajo, formato=f)))) for f in TT.FORMATOS]
    pasos.append(("montar", lambda: cmd_montar(argparse.Namespace(trabajo=trabajo))))
    for nombre, fn in pasos:
        print("== %s" % nombre, flush=True)
        t0 = time.time()
        rc = fn()
        with open(os.path.join(trabajo, "producir.log"), "a", encoding="utf-8") as f:
            f.write(json.dumps({"paso": nombre, "inicio": datetime.datetime.fromtimestamp(t0).isoformat(timespec="seconds"),
                                "fin": datetime.datetime.now().isoformat(timespec="seconds"), "segundos": round(time.time() - t0, 1), "codigo": rc}) + "\n")
        if rc:
            print("producir: se detuvo en «%s» (código %d)" % (nombre, rc))
            return rc
    print("producir: listo → %s" % rel(os.path.join(trabajo, "salida")))
    return 0


def cmd_entregar(a):
    import video as VD
    trabajo = os.path.abspath(a.trabajo)
    st, T, tiempos = estado(trabajo), leer(os.path.join(trabajo, "teatro.json")), leer(os.path.join(trabajo, "tiempos.json"), {})
    sal = os.path.join(trabajo, "salida")
    faltan = [f for f in list(VIDEOS.values()) + list(PORTADAS.values()) + ["subtitulos.srt"] if not os.path.exists(os.path.join(sal, f))]
    if faltan or not T:
        return falla("falta %s: corre `teatrino.py producir %s`" % (", ".join(faltan) or "teatro.json", rel(trabajo)))
    cred = leer(os.path.join(trabajo, "audio", "creditos.json"), {}) or {}
    if not (tiempos.get("real") and cred.get("total")) and not a.salida:
        return falla("la voz no salió de ElevenLabs (voz falsa): una maqueta de prueba no se entrega; para verla, --salida DIR")
    F, _ = TG.revisar(T, trabajo)
    F2, _ = tras_gates(trabajo, T) if not F else ([], [])
    F += F2
    base3d = os.path.join(RAIZ, "videos3d")
    previas = sorted(d for d in (os.listdir(base3d) if os.path.isdir(base3d) else []) if re.fullmatch(r"\d{4}-\d{2}-\d{2}-" + re.escape(st["slug"]), d))
    fecha = previas[-1][:10] if previas else datetime.date.today().isoformat()
    destino = os.path.abspath(a.salida or os.path.join(base3d, "%s-%s" % (fecha, st["slug"])))
    os.makedirs(destino, exist_ok=True)
    for f in list(VIDEOS.values()) + list(PORTADAS.values()) + ["subtitulos.srt"]:
        shutil.copyfile(os.path.join(sal, f), os.path.join(destino, f))
    for f in ("tiempos.json", "teatro.json", "objeto.json"):
        if os.path.exists(os.path.join(trabajo, f)):
            shutil.copyfile(os.path.join(trabajo, f), os.path.join(destino, f))
    ids, cifras = TG.respaldos(trabajo)
    hechos = {}
    for fv in sorted(glob.glob(os.path.join(trabajo, "verificacion*.json"))):
        hechos.update({h["id"]: h for h in (leer(fv, {}) or {}).get("hechos") or [] if isinstance(h, dict) and h.get("id")})
    FO = leer(os.path.join(trabajo, "objeto.json"), {}) or {}
    fichas_o = FO.get("objetos") or ({FO["id"]: FO} if FO.get("id") else {})
    objetos_v = list(dict.fromkeys(TG.objetos_de(T, None)))
    usados = [x for o in T["tomas"] for x in (o.get("respaldo") or []) + ([o["cifra"]["respaldo"]] if isinstance(o.get("cifra"), dict) and o["cifra"].get("respaldo") else [])]
    usados += [x for fo in fichas_o.values() for r in (fo.get("rasgos") or {}).values() for x in (r.get("respaldo") or [])]
    usados += [x for r in (FO.get("mundos") or {}).values() for x in (r.get("respaldo") or [])]
    L = ["# Fuentes · %s" % st.get("tema", ""), "", "Cada frase, cada cifra y cada rasgo del objeto dibujado tienen su respaldo verificado.", ""]
    for i in dict.fromkeys(usados):
        c, h = cifras.get(i), hechos.get(i)
        if c:
            L.append("- **%s %s** · %s · %s%s" % (c.get("valor_final", c.get("valor")), c.get("unidad", ""), c.get("concepto", ""), c.get("url", ""), "\n  > %s" % c["cita"] if c.get("cita") else ""))
        elif h:
            f0 = next((x for x in h.get("fuentes") or h.get("evidencia") or [] if isinstance(x, dict) and x.get("url")), {})
            L.append("- **%s** · %s%s" % (h.get("texto") or i, f0.get("url", h.get("url", "")), "\n  > %s" % f0["cita"] if f0.get("cita") else ""))
    L += ["", "Objetos dibujados en el motor: %s; mundos: %s." % (", ".join("«%s» (%s)" % ((fichas_o.get(k) or {}).get("nombre", k), k) for k in objetos_v),
                                                              ", ".join(dict.fromkeys(o.get("mundo") for o in T["tomas"] if o.get("mundo"))))]
    with open(os.path.join(destino, "fuentes.md"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(L) + "\n")
    redes = " · ".join("%s %s" % (r["nombre"], r["handle"]) for r in VD.REDES)
    VD.escribir_caption(os.path.join(destino, "caption.md"), T.get("caption") or {}, redes, VD.ffprobe_dur(os.path.join(sal, "video.mp4")),
                        clave=T.get("palabra_clave"), plataformas=VD.plataformas_de(st))
    g, c = st.get("gancho") or {}, st.get("cierre") or {}
    escribir(os.path.join(destino, "guion.json"), {
        "tipo": "video3d", "id": "video3d-" + st["slug"], "slug": st["slug"], "tema": st.get("tema", ""), "fecha": fecha, "paleta": st["paleta"], "musica": st["musica"],
        "desde": st.get("dato") or st.get("desde"), "modo": "teatrino", "motor": "teatrino", "objeto": T["objeto"]["id"], "objetos_teatro": objetos_v,
        "mundos_teatro": list(dict.fromkeys(o.get("mundo") for o in T["tomas"] if o.get("mundo"))), "idea_visual": T.get("idea", ""),
        "gancho": {k: g.get(k) for k in ("id", "familia", "elegido_por", "recomendado") if g.get(k)}, "cierre": {k: c.get(k) for k in ("id", "elegido_por", "recomendado") if c.get(k)},
        "escenas": [{"n": n, "tipo": "gancho" if n == 1 else ("cierre" if o.get("cierre") else "toma"), "texto": o["dice"], **({"final": o["dice"]} if o.get("cierre") else {})}
                    for n, o in enumerate(T["tomas"], 1)],
        "caption": T.get("caption"), "palabra_clave": T.get("palabra_clave"), "duracion_s": round(float(tiempos.get("total_s") or 0), 1), "creditos_voz": cred.get("total"),
        **({"fixture": True} if st.get("fixture") or T.get("fixture") else {})})
    with open(os.path.join(os.path.dirname(destino), ".gitignore"), "w") as fh:
        fh.write("*.mp4\n")
    if not a.salida:
        st["estado"], st["ruta"] = ("listo" if not F else "incompleto"), rel(destino)
        escribir(os.path.join(trabajo, "video3d.json"), st)
    for x in F:
        print("FALLA " + x)
    print("entregado: %s · %.1f s · %s" % (rel(destino), float(tiempos.get("total_s") or 0), "listo" if not F else "incompleto (%d fallas)" % len(F)))
    if not a.salida:
        print("registra: python3 scripts/memoria.py --video3d %s%s" % (rel(destino), "" if not F else " --estado incompleto"))
    return 1 if F else 0



# ── probar y aplicar los cambios del crítico ─────────────────────────────────────────────────────────────────────────
# La forma de un cambio (la que escribe el crítico en critica.json → faltas[].cambios):
#   {"toma": N, "<campo>": valor | null, …}     pone esos campos en la toma N (null lo quita)
#   {"eliminar_toma": N}                          quita la toma N
#   {"insertar_toma": N, "toma": {…}}             mete una toma que queda como la N (N = tomas + 1: al final)
#   {"pregunta.toma": N} · {"pago.toma": N}       en la numeración que QUEDA
#   {"caption": {"tiktok": "…"}} · {"aviso": "…" | null} · {"bucle": true|false} · {"idea": "…"}
# Los N de `toma`, `eliminar_toma` e `insertar_toma` son los del guion ANTES de los cambios: primero se editan las tomas
# y después se insertan y se quitan, de atrás hacia delante.
ARRIBA = ("aviso", "bucle", "idea")
NO_SE_COPIA = ("audio", "salida", "hf", "cuadros", "segs", "_tmp", "_version_corta", "_compartir", "*.mp4", "*.mp3", "*.previo.json")


def leer_cambios(arg, faltas=None, menos=None):
    """Los cambios de `--cambios`: un JSON escrito ahí mismo o la ruta de un archivo; una lista de cambios, o un
    critica.json entero (sus `faltas[].cambios`: todas, las de `--faltas 1,2` o todas `--menos 3`)."""
    texto = arg
    if not arg.lstrip().startswith(("[", "{")):
        with open(arg, encoding="utf-8") as f:
            texto = f.read()
    d = json.loads(texto)
    numeros = lambda s: {int(x) for x in str(s).split(",") if x.strip()}
    if isinstance(d, dict) and isinstance(d.get("faltas"), list):
        si, no = (numeros(faltas) if faltas else None), (numeros(menos) if menos else set())
        d = [c for f in d["faltas"] if isinstance(f, dict) and (si is None or f.get("n") in si) and f.get("n") not in no for c in (f.get("cambios") or [])]
    elif isinstance(d, dict):
        d = d["cambios"] if isinstance(d.get("cambios"), list) else [d]
    if not isinstance(d, list) or not all(isinstance(c, dict) and c for c in d):
        raise ValueError("los cambios son una lista de objetos ({\"toma\": N, …}, {\"eliminar_toma\": N}, …)")
    return d


def aplicar_cambios(T, cambios):
    """Aplica `cambios` a un teatro, en su sitio → (error | None, tomas tocadas en la numeración de antes)."""
    tomas = T.get("tomas")
    if not isinstance(tomas, list) or not tomas:
        return "teatro.json no trae tomas", []
    N, tocadas, mover = len(tomas), set(), []
    en_rango = lambda n, hasta: isinstance(n, int) and not isinstance(n, bool) and 1 <= n <= hasta
    for c in cambios:
        if "eliminar_toma" in c:
            if not en_rango(c["eliminar_toma"], N):
                return "eliminar_toma %r: no hay esa toma (son %d)" % (c["eliminar_toma"], N), []
            mover.append((c["eliminar_toma"], 0, None))
        elif "insertar_toma" in c:
            if not en_rango(c["insertar_toma"], N + 1) or not isinstance(c.get("toma"), dict) or not c["toma"].get("dice"):
                return "insertar_toma %r: lleva el lugar (1 a %d) y la toma entera en `toma` (con su `dice`)" % (c.get("insertar_toma"), N + 1), []
            mover.append((c["insertar_toma"], 1, c["toma"]))
        elif "toma" in c:
            n = c["toma"]
            if not en_rango(n, N):
                return "toma %r: no hay esa toma (son %d)" % (n, N), []
            ajenas = sorted(k for k in c if k != "toma" and k not in TG.CLAVES["toma"])
            if ajenas or len(c) < 2:
                return "toma %d: %s (campos de una toma: %s)" % (n, "«%s» no es un campo" % ajenas[0] if ajenas else "el cambio no trae ningún campo", ", ".join(sorted(TG.CLAVES["toma"]))), []
            for k, v in c.items():
                if k == "toma":
                    continue
                if v is None:
                    tomas[n - 1].pop(k, None)
                else:
                    tomas[n - 1][k] = v
            tocadas.add(n)
        else:
            for k, v in c.items():
                if k in ("pregunta.toma", "pago.toma") and isinstance(v, int):
                    T.setdefault(k.split(".")[0], {})["toma"] = v
                elif k == "caption" and isinstance(v, dict):
                    T.setdefault("caption", {}).update(v)
                elif k in ARRIBA:
                    if v is None:
                        T.pop(k, None)
                    else:
                        T[k] = v
                else:
                    return "cambio desconocido «%s» (toma, eliminar_toma, insertar_toma, pregunta.toma, pago.toma, caption, %s)" % (k, ", ".join(ARRIBA)), []
    for n, pone, nueva in sorted(mover, key=lambda x: (-x[0], x[1])):   # de atrás hacia delante; en el mismo lugar, primero se quita
        if pone:
            tomas.insert(n - 1, nueva)
        else:
            del tomas[n - 1]
        tocadas.add(n)
    return None, sorted(tocadas)


def _gate(trabajo):
    """`teatro --check` sobre una carpeta, con todo lo que imprime."""
    return TT.cmd_teatro(argparse.Namespace(trabajo=trabajo, hoja=False, check=True))


def _con_cambios(a):
    try:
        return leer_cambios(a.cambios, getattr(a, "faltas", None), getattr(a, "menos", None)), None
    except (OSError, ValueError) as ex:
        return None, "--cambios ilegible: %s" % ex


def cmd_probar(a):
    """El crítico prueba sus cambios ANTES de escribirlos: se aplican a una copia del TRABAJO y corre el gate. No toca el
    TRABAJO. Si cambian las frases, la copia se mide con la voz estimada (la grabada ya no casa). → 0 pasa · 1 no · 2 mal dado."""
    trabajo = os.path.abspath(a.trabajo)
    cambios, error = _con_cambios(a)
    if error:
        print("FALLA " + error)
        return 2
    tmp = os.path.join(os.path.dirname(trabajo), "_probar-%s-%d" % (os.path.basename(trabajo), os.getpid()))
    shutil.copytree(trabajo, tmp, ignore=shutil.ignore_patterns(*NO_SE_COPIA))
    try:
        T = leer(os.path.join(tmp, "teatro.json"))
        antes = [o.get("dice") for o in T.get("tomas") or []] if isinstance(T, dict) else []
        error, tocadas = aplicar_cambios(T, cambios) if isinstance(T, dict) else ("no hay teatro.json en %s" % rel(trabajo), [])
        if error:
            print("FALLA " + error)
            return 2
        if [o.get("dice") for o in T["tomas"]] != antes:
            for f in ("palabras.json", "tiempos.json"):
                if os.path.exists(os.path.join(tmp, f)):
                    os.remove(os.path.join(tmp, f))
        escribir(os.path.join(tmp, "teatro.json"), T)
        rc = _gate(tmp)
        print("probar: %d cambio(s) en las tomas %s · %s" % (len(cambios), ", ".join(map(str, tocadas)) or "—",
                                                            "pasa el gate" if rc == 0 else "el gate lo rechaza: ajusta el arreglo o dalo como mejora con esta falla"))
        return 1 if rc else 0
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def cmd_aplicar(a):
    """Aplica en el TRABAJO los mismos cambios que `probar`: respaldo en teatro.previo.json, el gate y, si lo rechaza,
    todo vuelve a como estaba. Si cambia una frase ya grabada, sus tiempos se apartan (palabras.previo.json) y dice qué
    voz hay que rehacer. → 0 (RETORNO {"tomas_cambiadas", "voz_cambia"}) · 1 rechazado · 2 mal dado."""
    trabajo = os.path.abspath(a.trabajo)
    cambios, error = _con_cambios(a)
    if error:
        print("FALLA " + error)
        return 2
    ruta = os.path.join(trabajo, "teatro.json")
    T = leer(ruta)
    if not isinstance(T, dict):
        return falla("no hay teatro.json en %s" % rel(trabajo))
    antes = [o.get("dice") for o in T.get("tomas") or []]
    error, tocadas = aplicar_cambios(T, cambios)
    if error:
        print("FALLA " + error)
        return 2
    voz_cambia = [o.get("dice") for o in T["tomas"]] != antes
    previo = lambda f: os.path.join(trabajo, f.replace(".json", ".previo.json"))
    shutil.copyfile(ruta, previo("teatro.json"))
    apartados = [f for f in ("palabras.json", "tiempos.json") if voz_cambia and os.path.exists(os.path.join(trabajo, f))]
    for f in apartados:
        os.replace(os.path.join(trabajo, f), previo(f))
    escribir(ruta, T)
    if _gate(trabajo):
        shutil.copyfile(previo("teatro.json"), ruta)
        for f in apartados:
            os.replace(previo(f), os.path.join(trabajo, f))
        _gate(trabajo)                                        # locucion.json vuelve a ser la del guion que queda
        print("aplicar: el gate lo rechaza; teatro.json queda como estaba")
        return 1
    print("aplicar: %d cambio(s) en el TRABAJO · gate ok" % len(cambios))
    if apartados:
        print("la voz cambia: `python3 scripts/teatrino.py voz %s --pendientes --plan` dice qué nodos rehacer; después, `tiempos`" % rel(trabajo))
    print("RETORNO %s" % json.dumps({"tomas_cambiadas": tocadas, "voz_cambia": voz_cambia}, ensure_ascii=False))
    return 0


COMANDOS = {"preparar": cmd_preparar, "digesto": cmd_digesto, "ganchos": cmd_ganchos, "cierres": cmd_cierres, "probar": cmd_probar, "aplicar": cmd_aplicar,
            "tiempos": cmd_tiempos, "montar": cmd_montar, "producir": cmd_producir, "entregar": cmd_entregar}
REENVIO = ("voz", "voz-falsa", "descargar", "escuchar")   # → video3d.py (→ video.py): la voz de toda la familia


def argumentos(sub):
    p = sub.add_parser("preparar", help="el TRABAJO desde un dato entregado de /dato")
    p.add_argument("dato", help="slug de datos/, carpeta con dato.json o «ultimo»")
    p.add_argument("--slug", help="el slug del video (por defecto, el del dato)")
    p.add_argument("--tema", help="el tema dicho como pregunta o afirmación (por defecto, el dato)")
    p.add_argument("--trabajo", help="otra carpeta de trabajo (pruebas)")
    p.add_argument("--fixture", action="store_true", help="pruebas: admite un dato en borrador y no se registra")
    for nombre, ayuda in (("digesto", "lo que lee el director"), ("tiempos", "palabras.json y tiempos.json con la voz grabada"), ("montar", "voz + música + efectos, .srt y portadas")):
        sub.add_parser(nombre, help=ayuda).add_argument("trabajo")
    for nombre in ("ganchos", "cierres"):
        p = sub.add_parser(nombre, help="los 5 %s: --check o --usar el que eligió el usuario" % nombre)
        p.add_argument("trabajo")
        p.add_argument("--check", action="store_true")
        p.add_argument("--usar", metavar="ID", help="el id elegido, o «dictado» con --texto")
        p.add_argument("--texto", help="con --usar dictado: lo que dictó el usuario")
        p.add_argument("--titular", help="con --usar dictado en ganchos: su titular")
        p.add_argument("--por", default="usuario", choices=("usuario", "critico", "propio"))
        p.add_argument("--recomendado", metavar="ID", help="el que recomendaba el crítico")
    for nombre, ayuda in (("probar", "el crítico prueba sus cambios en una copia, con el gate, sin tocar el TRABAJO"),
                          ("aplicar", "aplica en el TRABAJO cambios ya probados; si el gate los rechaza, lo deja como estaba")):
        p = sub.add_parser(nombre, help=ayuda)
        p.add_argument("trabajo")
        p.add_argument("--cambios", required=True, metavar="JSON|ARCHIVO",
                       help='[{"toma": N, "<campo>": valor|null}, {"eliminar_toma": N}, {"insertar_toma": N, "toma": {…}}, {"pago.toma": N}, {"caption": {…}}] o un critica.json. Los N de toma, eliminar_toma e insertar_toma son los del guion ANTES de los cambios')
        p.add_argument("--faltas", metavar="N[,N…]", help="con un critica.json: solo los cambios de esas faltas")
        p.add_argument("--menos", metavar="N[,N…]", help="con un critica.json: todas las faltas menos esas")
    p = sub.add_parser("producir", help="tiempos → render 9:16 y 4:5 → montar")
    p.add_argument("trabajo")
    p.add_argument("--sin-render", dest="sin_render", action="store_true", help="usa los videos mudos que ya están en salida/")
    p = sub.add_parser("entregar", help="videos3d/<fecha>-<slug>/ con el guion.json de entrega")
    p.add_argument("trabajo")
    p.add_argument("--salida", help="otra carpeta (una voz falsa solo se entrega así; no se registra)")


def reenviar(argv):
    return subprocess.run([sys.executable, os.path.join(AQUI, "video3d.py")] + argv, cwd=RAIZ).returncode


def main():
    ap = argparse.ArgumentParser(description="La cadena de /teatrino alrededor del motor (se pide por scripts/teatrino.py).", epilog=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd")
    argumentos(sub)
    a = ap.parse_args()
    if not a.cmd:
        ap.print_help()
        return 2
    return COMANDOS[a.cmd](a)


if __name__ == "__main__":
    sys.exit(main())
