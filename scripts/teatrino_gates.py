#!/usr/bin/env python3
"""teatrino_gates.py — los gates del guion visual del teatrino (TRABAJO/teatro.json): TT0–TT11.

Miden datos, no píxeles: el contrato de teatro.json, el catálogo (design/teatrino/catalogo.json), la ficha verificada
del objeto (TRABAJO/objeto.json), las cifras y los hechos verificados del TRABAJO y la geometría de scripts/teatrino_geo.py.
La tabla de lo que exigen es scripts/reglas/teatrino.json (`teatrino.py reglas`); cada mensaje dice el arreglo.

Lo llama `teatrino.py teatro TRABAJO --check`. Solo, revisa un teatro.json suelto:
  teatrino_gates.py TRABAJO        imprime las fallas y los avisos

Salidas: 0 bien · 1 falla · 2 uso incorrecto.
"""
import argparse, json, os, re, sys

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
sys.path.insert(0, AQUI)
import maqueta3d as M3       # noqa: E402
import teatrino_geo as GEO   # noqa: E402

CATALOGO = os.path.join(RAIZ, "design", "teatrino", "catalogo.json")
FORMATOS = ("9:16", "4:5")
CAR_S, PAUSA_S, COLA_S = 15.5, 0.42, 3.0
MUNDOS_MAX, OBJETOS_MAX = 6, 4       # TT1: los que caben en 60–90 s sin que ninguno pase de largo
MOVER_MIN_S = 1.0                    # TT2: una frase más corta no mueve la cámara ni el objeto
ESPERA_GANCHO_S = 1.0                # TT3: lo que el objeto aguanta a sangre antes de que la cámara salga
DIMINUTO_PX = 160                    # TT7: por debajo de este diámetro el objeto pide aro
ALTO_TITULAR = 0.16                  # TT7: lo que baja un titular de tres renglones, en fracción del alto
ALTO_LISTA = 176                     # TT7: lo que ocupa la fila de casillas sobre el borde de abajo de la zona
DEL_MOTOR = ("girar", "salir", "irse")   # acciones que el motor le da a cualquier objeto (las demás son de la ficha de cada uno)
LADOS = ("izq", "der", "arriba", "abajo")   # de dónde sale un objeto con `salir` y hacia dónde se va con `irse`
OBJETIVO_S, DURO_S = (60.0, 90.0), (50.0, 105.0)   # TT8: abre con «¿Sabías que…?» y EXPLICA
TOMA_MAX_S, TOMAS_MIN = 9.0, 9       # TT8
ESCENA_S = (24.0, 30.0)              # TT10: una escena (sin corte) avisa pasados 24 s y falla pasados 30
PREGUNTA_S = 15.0                    # TT11: la pregunta se abre en los primeros 15 s
RE_SABIAS = re.compile(r"^[¿«\s]*sab[ií]as\s+que\b", re.I)
CIERRE_MAX = 160                     # TT8 (F9)
TEXTO_MAX = {"titular": 60, "cifra.valor": 8, "cifra.rotulo": 28, "etiqueta.nombre": 12, "etiqueta.linea": 18,
             "aro.texto": 14, "sello.texto": 10, "sello.sub": 22, "casilla": 22, "regla.texto": 8, "aviso": 28}
RE_ANUNCIA = re.compile(r"\b(al final|vas a ver|qu[ée]date|no te vayas|en este video|te voy a contar|hasta el final|s[ií]gueme)\b", re.I)
RE_GUATEMALA = re.compile(r"\bguatemal\w*|\bchap[ií]n\w*", re.I)
CLAVES = {"": {"_comentario", "version", "motor", "fixture", "paleta", "bucle", "objeto", "tomas", "caption", "gancho", "cierre", "tema",
               "idea", "palabra_clave", "fps", "duracion_s", "aviso", "objetos", "pregunta", "pago", "_oculta"},
          "toma": {"dice", "mundo", "objeto", "acto", "camara", "accion", "papeles", "instrumentos", "titular", "cifra", "cierre", "respaldo", "nota", "pausa"},
          "camara": {"de", "a", "espera", "mov"}, "objeto": {"id", "sin"},
          "titular": {"texto", "kicker", "dice", "dura"}, "cifra": {"valor", "rotulo", "fuente", "respaldo", "dice"}}


def leer(ruta, defecto=None):
    try:
        with open(ruta, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return defecto


RE_MARCA = re.compile(r"\{([^:{}]+):[a-z]+\}")   # «{1:m}»: la marca de género de una cifra; en pantalla queda «1»


def llano(texto):
    """Una frase como se lee en pantalla: sin las marcas que solo le hablan a la voz."""
    return RE_MARCA.sub(r"\1", str(texto or ""))


def fichas(texto):
    return [w for w in (M3.normal(x) for x in llano(texto).split()) if w]


def dentro(corto, largo, desde=0):
    """¿Están las palabras de `corto`, seguidas, dentro de `largo`? → el índice donde empiezan o −1."""
    a, b = fichas(corto), fichas(largo)
    for i in range(desde, len(b) - len(a) + 1):
        if a and b[i:i + len(a)] == a:
            return i
    return -1


def segundos(dice):
    """Lo que dura una frase en la voz, estimado: 15.5 caracteres por segundo; una cifra en dígitos pesa lo que sus
    palabras (≈ 4 letras por dígito: «2020» = «dos mil veinte»)."""
    return max(0.6, len(re.sub(r"\d", "xxxx", llano(dice))) / CAR_S)


def estimado(tomas):
    return sum(segundos(o.get("dice")) + PAUSA_S for o in tomas) - PAUSA_S + COLA_S


def textos_de(o):
    """Todo lo que una toma pone en palabras: su frase y lo que se lee en pantalla."""
    out = [str(o.get("dice") or ""), str((o.get("titular") or {}).get("texto") or ""), str((o.get("cifra") or {}).get("valor") or "")]
    for q in (o.get("papeles") or []) + (o.get("instrumentos") or []):
        out += [str(x) for x in (q.get("lineas") or [])] + [str(q.get(k) or "") for k in ("texto", "sub")] + [str(it.get("texto") or "") for it in q.get("items") or []]
    return out


def numero(texto):
    m = re.search(r"-?\d[\d.,]*", str(texto or "").replace("\u202f", "").replace(" ", ""))
    if not m:
        return None
    s = m.group(0).rstrip(".,")
    s = s.replace(",", "") if re.fullmatch(r"-?\d{1,3}(,\d{3})+(\.\d+)?", s) else s.replace(",", ".")
    try:
        return float(s)
    except ValueError:
        return None


def respaldos(trabajo):
    """(ids que se pueden afirmar, cifras verificadas por id) del TRABAJO: lo de base/datos.json y los verificacion_*.json."""
    ids, cifras = set(), {}
    for c in (leer(os.path.join(trabajo, "base", "datos.json"), {}) or {}).get("cifras") or []:
        if isinstance(c, dict) and c.get("id") and c.get("veredicto") in ("verificada", "ajustada"):
            ids.add(c["id"])
            cifras[c["id"]] = c
    try:
        nombres = sorted(n for n in os.listdir(trabajo) if n.startswith("verificacion") and n.endswith(".json"))
    except OSError:
        nombres = []
    for n in nombres:
        d = leer(os.path.join(trabajo, n), {}) or {}
        for h in (d.get("hechos") or []) + (d.get("cifras") or []):
            if isinstance(h, dict) and h.get("id") and (h.get("estado") in ("confirmado", "una_fuente") or h.get("veredicto") in ("verificada", "ajustada")):
                ids.add(h["id"])
                if h.get("veredicto") in ("verificada", "ajustada"):
                    cifras.setdefault(h["id"], h)
    return ids, cifras


def objetos_de(T, cat):
    """El objeto de cada toma (se hereda, como el mundo) → [id por toma]."""
    actual, out = (T.get("objeto") or {}).get("id") if isinstance(T.get("objeto"), dict) else None, []
    for o in T.get("tomas") or []:
        actual = (o.get("objeto") if isinstance(o.get("objeto"), str) else None) or actual
        out.append(actual)
    return out


def escena_de(T, ids, cat, i):
    """Las tomas de la escena a la que pertenece la toma i (entre dos cortes) → range."""
    def mundo(j):
        return next((T["tomas"][x]["mundo"] for x in range(j, -1, -1) if T["tomas"][x].get("mundo")), next(iter(cat.get("mundos") or {}), None))
    clave, a, b = (ids[i], mundo(i)), i, i + 1
    while a > 0 and (ids[a - 1], mundo(a - 1)) == clave:
        a -= 1
    while b < len(ids) and (ids[b], mundo(b)) == clave:
        b += 1
    return range(a, b)


def canales_iniciales(T, oid, ficha, ids, escena):
    """Cómo está cada canal de un objeto al abrir `escena` (sus tomas): como empieza su primera acción (`de`) o en su
    reposo. Una acción `por_escena` solo cuenta dentro de la suya; las demás se arrastran por todo el video."""
    canales = {a["canal"]: a.get("reposo", 0) for a in (ficha.get("acciones") or {}).values() if a.get("canal")}
    vistos = set()
    for i, (o, k) in enumerate(zip(T.get("tomas") or [], ids)):
        ac = o.get("accion") if isinstance(o.get("accion"), dict) else {}
        accion = (ficha.get("acciones") or {}).get(ac.get("tipo")) or {}
        canal = accion.get("canal") if k == oid and (i in escena or not accion.get("por_escena")) else None
        if canal and canal not in vistos:
            vistos.add(canal)
            canales[canal] = ac.get("de", 0)
    return canales


def recorrido(T, cat):
    """El estado en que TERMINA cada toma: [{objeto, pose, giro, mundo, corte, canales}]. Un cambio de objeto o de mundo
    es un corte: la pose no se hereda de la escena anterior."""
    ids = objetos_de(T, cat)
    fichas_o = {k: (cat.get("objetos") or {}).get(k) or {} for k in set(ids)}
    canales = {k: canales_iniciales(T, k, f, ids, escena_de(T, ids, cat, ids.index(k))) for k, f in fichas_o.items()}
    giros, pose, mundo, previo, out = {}, None, None, None, []
    for i, (o, oid) in enumerate(zip(T.get("tomas") or [], ids)):
        m = o.get("mundo") or mundo or next(iter(cat.get("mundos") or {}), None)
        corte = bool(i) and (oid != previo or m != mundo)
        if corte:
            pose = None
            suyos = {a["canal"] for a in (fichas_o[oid].get("acciones") or {}).values() if a.get("canal") and a.get("por_escena")}
            if suyos:                                         # lo que solo valía en su escena vuelve a empezar en esta
                canales[oid].update({c: v for c, v in canales_iniciales(T, oid, fichas_o[oid], ids, escena_de(T, ids, cat, i)).items() if c in suyos})
        mundo, previo = m, oid
        c = o.get("camara") if isinstance(o.get("camara"), dict) else {}
        if isinstance(c.get("a"), str):
            pose = c["a"]
        elif pose is None and isinstance(c.get("de"), str):
            pose = c["de"]
        ac = o.get("accion") if isinstance(o.get("accion"), dict) else {}
        acciones = fichas_o[oid].get("acciones") or {}
        if ac.get("tipo") == "girar" and isinstance(ac.get("grados"), (int, float)):
            giros[oid] = giros.get(oid, 0.0) + ac["grados"]
        elif ac.get("tipo") in acciones and acciones[ac["tipo"]].get("canal"):
            canales[oid][acciones[ac["tipo"]]["canal"]] = ac.get("a", 1)
        out.append({"objeto": oid, "pose": pose, "giro": giros.get(oid, 0.0), "mundo": mundo, "corte": corte, "canales": dict(canales[oid])})
    return out


def alcance(estados, tomas, i, dura):
    """Los índices de las tomas en que sigue en pantalla lo que entró en la toma i con ese `dura` (nunca cruza un corte)."""
    fin = next((j for j in range(i + 1, len(tomas)) if estados[j]["corte"]), len(tomas))
    if dura == "siempre":
        return list(range(i, fin))
    if isinstance(dura, int) and not isinstance(dura, bool):
        return list(range(i, min(fin, i + max(1, dura))))
    if dura == "mundo":
        return list(range(i, next((j for j in range(i + 1, fin) if tomas[j].get("cierre")), fin)))
    return [i]


def ficha_objeto(FO, oid):
    """La ficha verificada de un objeto dentro de <TRABAJO>/objeto.json: {objetos: {id: {nombre, rasgos}}} o, con un solo
    objeto, la forma corta {id, nombre, rasgos}."""
    if not isinstance(FO, dict):
        return None
    if isinstance(FO.get("objetos"), dict):
        return FO["objetos"].get(oid)
    return FO if FO.get("id") == oid else None


HOLGURA_ENTRADA_S = 0.15             # TT2: cuánto le puede faltar a una pieza para terminar su entrada


def revisar_resuelto(g, motor, cat, seguir_desde, seguir_min):
    """Lo que solo se sabe con los tiempos resueltos (la voz grabada o, antes de grabarla, su estimado) → fallas.
    · TT8: desde `seguir_desde` s el video lleva «Sígueme» de mitad; si el resolvedor no le halló sitio, falla.
    · TT2: un papel o un instrumento que no es una lista tiene, entre que entra y se va, lo que tarda en terminar su
      entrada (`quieto_s` de su ficha): si no, se corta a medias o apenas se ve."""
    F, dur = [], float(g.get("duracion_s") or 0)
    if dur >= seguir_desde and not (g.get("capa") or {}).get("seguir"):
        F.append("TT8 el video dura %.0f s y el «Sígueme» de mitad no cabe: entre el 40 %% y el 65 %% no hay %.1f s en que no ENTRE un titular de más de 14 caracteres ni "
                 "esté uno a medio leer; quita el titular de una de esas tomas, acórtalo, o pásalo a la cifra" % (dur, seguir_min))
    for clase, uno in (("papeles", "el papel"), ("instrumentos", "el instrumento")):
        for q in motor.get(clase) or []:
            ficha = (cat.get(clase) or {}).get(q.get("tipo")) or {}
            pide = ficha.get("quieto_s")
            if not pide or ficha.get("lista"):
                continue
            tiene = q["hasta"] - q["t"]
            if tiene * float(q.get("prisa") or 1) < pide - HOLGURA_ENTRADA_S:   # ni apurada por el resolvedor
                F.append("TT2 toma %s: %s «%s» tarda %.1f s en terminar de entrar y solo tiene %.1f s antes de irse: que entre antes (sin `dice` entra con la frase; con "
                         "`dice`, en una palabra anterior), que dure más (`dura`: 2 tomas, «mundo») o alarga la frase. Si entra cuando llega la cámara, la frase es "
                         "demasiado corta para el viaje y la pieza: ponle `cuando: \"frase\"` o quita el viaje" % (q.get("n", "?"), uno, q["tipo"], pide, max(0.0, tiene)))
    return F


def revisar(T, trabajo, cat=None):
    """Los gates TT0–TT11 sobre teatro.json → (fallas, avisos). Cada mensaje empieza con su regla y dice el arreglo."""
    F, A = [], []
    cat = cat or leer(CATALOGO, {})
    tokens = leer(os.path.join(RAIZ, "design", "tokens.json"), {})
    # ── TT0: la forma ────────────────────────────────────────────────────────────────────────────────────────────────
    if not isinstance(T, dict) or T.get("version") != 1 or T.get("motor") != "teatrino":
        return ["TT0 teatro.json lleva `version: 1` y `motor: \"teatrino\"`"], A
    ajenas = sorted(set(T) - CLAVES[""])
    if ajenas:
        F.append("TT0 teatro.json no conoce la clave «%s» (las suyas: %s)" % (ajenas[0], ", ".join(sorted(k for k in CLAVES[""] if not k.startswith("_")))))
    if T.get("paleta") not in ((tokens.get("noche") or {}).get("paletas") or {}):
        F.append("TT0 `paleta` «%s» no es una paleta de Noche (design/tokens.json): se elige por el tinte del tema" % T.get("paleta"))
    tomas = T.get("tomas")
    if not isinstance(tomas, list) or not tomas or not all(isinstance(o, dict) for o in tomas):
        return F + ["TT0 `tomas` es una lista de tomas ({dice, camara, …}) y no va vacía"], A
    for n, o in enumerate(tomas, 1):
        for donde, obj in (("toma", o), ("camara", o.get("camara")), ("titular", o.get("titular")), ("cifra", o.get("cifra"))):
            if obj is None:
                continue
            if not isinstance(obj, dict):
                F.append("TT0 toma %d: `%s` es un objeto" % (n, donde))
                continue
            malas = sorted(set(obj) - CLAVES[donde])
            if malas:
                F.append("TT0 toma %d: %s no conoce la clave «%s» (las suyas: %s)" % (n, "la toma" if donde == "toma" else "`%s`" % donde, malas[0], ", ".join(sorted(CLAVES[donde]))))
        for k in ("papeles", "instrumentos"):
            if not isinstance(o.get(k) or [], list) or not all(isinstance(q, dict) and q.get("tipo") for q in o.get(k) or []):
                F.append("TT0 toma %d: `%s` es una lista de {tipo, …}" % (n, k))
    # ── TT1: un objeto por toma, pocos objetos y pocos mundos ────────────────────────────────────────────────────────
    C_obj, C_mun = cat.get("objetos") or {}, cat.get("mundos") or {}
    ids = objetos_de(T, cat)
    for n, (o, oid) in enumerate(zip(tomas, ids), 1):
        if oid not in C_obj:
            F.append("TT1 toma %d: el objeto «%s» no está en el catálogo (%s): un objeto que falta se le pide al constructor con un brief"
                     % (n, oid, ", ".join(C_obj) or "vacío"))
        if o.get("mundo") and o["mundo"] not in C_mun:
            F.append("TT1 toma %d: el mundo «%s» no está en el catálogo (%s)" % (n, o["mundo"], ", ".join(C_mun)))
    if [x for x in F if x.startswith("TT1")]:
        return F, A
    base = (T.get("objeto") or {}).get("id")

    def sin_de(oid):
        return ((T.get("objeto") or {}).get("sin") if oid == base else ((T.get("objetos") or {}).get(oid) or {}).get("sin")) or []

    for oid in dict.fromkeys(ids):
        opcionales = {r["id"] for r in C_obj[oid].get("rasgos") or [] if r.get("opcional")}
        for r in sin_de(oid):
            if r not in opcionales:
                F.append("TT1 `sin` quita «%s», que no es un rasgo opcional de «%s» (opcionales: %s)" % (r, oid, ", ".join(sorted(opcionales)) or "ninguno"))
    estados = recorrido(T, cat)
    usados_o, usados_m = list(dict.fromkeys(ids)), list(dict.fromkeys(e["mundo"] for e in estados))
    if len(usados_o) > OBJETOS_MAX:
        F.append("TT1 el teatro usa %d objetos (%s): van a lo más %d; cada uno necesita tiempo para reconocerse" % (len(usados_o), ", ".join(usados_o), OBJETOS_MAX))
    if len(usados_m) > MUNDOS_MAX:
        F.append("TT1 el teatro pasa por %d mundos (%s): van a lo más %d" % (len(usados_m), ", ".join(usados_m), MUNDOS_MAX))
    # ── TT2: todo nace en una frase ──────────────────────────────────────────────────────────────────────────────────
    pose = None
    for n, (o, oid, E0) in enumerate(zip(tomas, ids, estados), 1):
        ficha = C_obj[oid]
        poses, acciones = ficha.get("poses") or {}, ficha.get("acciones") or {}
        dice, c, ac = str(o.get("dice") or "").strip(), o.get("camara") if isinstance(o.get("camara"), dict) else {}, o.get("accion")
        if E0["corte"]:
            pose = None
        if len(fichas(dice)) < 2:
            F.append("TT2 toma %d: sin `dice` (la frase literal de la voz, de al menos dos palabras): cada toma nace en una frase" % n)
        for k in ("de", "a"):
            if c.get(k) is not None and c[k] not in poses:
                F.append("TT2 toma %d: `camara.%s` «%s» no es una pose de «%s» (%s); una pose nueva se le pide al constructor" % (n, k, c[k], oid, ", ".join(poses)))
        if (n == 1 or E0["corte"]) and not (c.get("a") in poses or c.get("de") in poses):
            F.append("TT2 toma %d: %s y dice desde dónde se mira (`camara.de` o `camara.a`, una pose de «%s»: %s)"
                     % (n, "abre el video" if n == 1 else "abre escena (cambia el objeto o el mundo)", oid, ", ".join(poses)))
        mueve = (c.get("a") in poses and c.get("a") != (c.get("de") if c.get("de") in poses else pose)) or bool(ac)
        dur = segundos(dice)
        esp, mov = c.get("espera") or 0, c.get("mov")
        if not isinstance(esp, (int, float)) or (mov is not None and not isinstance(mov, (int, float))) or esp < 0 or (mov is not None and mov <= 0):
            F.append("TT2 toma %d: `camara.espera` y `camara.mov` son segundos (≥ 0 y > 0)" % n)
        elif esp + (mov or 0) > dur + 0.05:
            F.append("TT2 toma %d: la cámara espera %.1f s y se mueve %.1f s, y su frase dura ≈ %.1f s: nada se mueve fuera de su frase; acorta `espera` o `mov`, o alarga la frase"
                     % (n, esp, mov or 0, dur))
        if mueve and pose is not None and dur - esp < MOVER_MIN_S:
            F.append("TT2 toma %d: su frase deja ≈ %.1f s para mover la cámara o el objeto (mínimo %.1f): es un salto; junta la toma con la vecina o quita el movimiento"
                     % (n, dur - esp, MOVER_MIN_S))
        if ac is not None:
            if not isinstance(ac, dict) or not (ac.get("tipo") in DEL_MOTOR or ac.get("tipo") in acciones):
                F.append("TT2 toma %d: `accion.tipo` «%s» no es una acción de «%s» (%s%s)" % (n, (ac or {}).get("tipo") if isinstance(ac, dict) else ac, oid, ", ".join(DEL_MOTOR),
                                                                                           "".join(", " + k for k in acciones if k not in DEL_MOTOR)))
            elif ac["tipo"] == "girar" and not isinstance(ac.get("grados"), (int, float)):
                F.append("TT2 toma %d: `accion` girar lleva `grados` (el signo es el sentido)" % n)
            elif ac.get("dice") and dentro(ac["dice"], dice) < 0:
                F.append("TT2 toma %d: la acción empieza con «%s», que no está en su frase («%s»)" % (n, ac["dice"], dice))
            elif ac.get("dur") is not None and not (isinstance(ac["dur"], (int, float)) and ac["dur"] > 0):
                F.append("TT2 toma %d: `accion.dur` son segundos (> 0)" % n)
            elif ac["tipo"] == "irse":
                a = ac.get("a", "abajo")
                if not (a in LADOS or (isinstance(a, list) and len(a) == 2 and all(isinstance(v, (int, float)) for v in a))):
                    F.append("TT2 toma %d: `accion` irse lleva `a`: %s, o [x, y] en radios del objeto" % (n, ", ".join(LADOS)))
                if ac.get("dice") and dentro(ac["dice"], dice) < 0:
                    F.append("TT2 toma %d: el objeto se va con «%s», que no está en su frase («%s»)" % (n, ac["dice"], dice))
                for j in range(n, len(tomas)):               # después de irse ya no está: nada se le cuelga en lo que queda de su escena
                    if estados[j]["corte"]:
                        break
                    if tomas[j].get("papeles") or tomas[j].get("instrumentos") or tomas[j].get("accion"):
                        F.append("TT2 toma %d: el objeto ya se fue (toma %d) y esta toma lo mueve o le cuelga algo: abre otra escena o quítalo" % (j + 1, n))
            elif ac["tipo"] == "salir":
                de = ac.get("de", "izq")
                if not (de in LADOS or (isinstance(de, list) and len(de) == 2 and all(isinstance(v, (int, float)) for v in de))):
                    F.append("TT2 toma %d: `accion` salir lleva `de`: %s, o [x, y] en radios del objeto" % (n, ", ".join(LADOS)))
                if n == 1:
                    F.append("TT2 toma 1: el cuadro 0 enseña el objeto (TT3): `salir` no abre el video; ponlo en otra escena")
                if ac.get("dice") and dentro(ac["dice"], dice) < 0:
                    F.append("TT2 toma %d: el objeto sale con «%s», que no está en su frase («%s»)" % (n, ac["dice"], dice))
                i = n - 2                                    # antes de salir no se ve: nada se le cuelga en las tomas previas de su escena
                while i >= 0 and not estados[i + 1]["corte"]:
                    i -= 1
                for j in range(i + 1, n - 1):
                    if tomas[j].get("papeles") or tomas[j].get("instrumentos"):
                        F.append("TT2 toma %d: el objeto todavía no ha salido (sale en la toma %d) y esta toma le cuelga un papel o un instrumento: pásalo a la toma %d o después"
                                 % (j + 1, n, n))
        if o.get("pausa") is not None and not (isinstance(o["pausa"], (int, float)) and 0.2 <= o["pausa"] <= 1.2):
            F.append("TT2 toma %d: `pausa` es el silencio después de su frase, de 0.2 a 1.2 s" % n)
        if isinstance(o.get("titular"), dict) and o["titular"].get("dura") not in (None, "toma"):
            F.append("TT2 toma %d: `titular.dura` solo puede ser «toma» (se va con su toma); sin él dura hasta el siguiente titular, cifra o cierre" % n)
        for clase, q in [("papel", q) for q in o.get("papeles") or []] + [("instrumento", q) for q in o.get("instrumentos") or []] + \
                        [(k, o[k]) for k in ("titular", "cifra") if isinstance(o.get(k), dict)]:
            if q.get("dice") and dentro(q["dice"], dice) < 0:
                F.append("TT2 toma %d: %s entra con «%s», que no está en su frase («%s»)" % (n, "el " + clase if clase in ("papel", "instrumento", "titular") else "la cifra", q["dice"], dice))
        if c.get("a") in poses:
            pose = c["a"]
        elif pose is None and c.get("de") in poses:
            pose = c["de"]
    if F:
        return F, A
    # ── TT3: el cuadro 0 ─────────────────────────────────────────────────────────────────────────────────────────────
    o1, c1, f1 = tomas[0], tomas[0].get("camara") or {}, C_obj[ids[0]]
    abre = c1.get("de") or c1.get("a")
    evento = isinstance(o1.get("accion"), dict) and o1["accion"].get("tipo") != "girar"
    if abre not in (f1.get("a_sangre") or []) and not evento:
        F.append("TT3 el cuadro 0 mira «%s»: abre con el objeto a sangre (`camara.de`: %s) o con una acción del objeto en la primera toma"
                 % (abre, " | ".join(f1.get("a_sangre") or []) or "esta ficha no tiene pose a sangre"))
    if (c1.get("espera") or 0) > ESPERA_GANCHO_S:
        F.append("TT3 la primera toma espera %.1f s antes de moverse (máximo %.1f): el cuadro 0 se queda sin evento" % (c1["espera"], ESPERA_GANCHO_S))
    if not str((o1.get("titular") or {}).get("texto") or "").strip():
        F.append("TT3 la primera toma lleva `titular`: el gancho se lee en silencio desde el cuadro 0")
    if not RE_SABIAS.search(llano(o1.get("dice"))):
        F.append("TT3 la voz abre con «¿Sabías que…» (llegó «%s…»): es la apertura del formato" % " ".join(str(o1.get("dice") or "").split()[:4]))
    if not RE_GUATEMALA.search(str(o1.get("dice") or "")):
        F.append("TT3 la primera frase no dice «Guatemala»: va en la primera oración de la voz")
    # ── TT4: la ficha verificada de cada objeto ──────────────────────────────────────────────────────────────────────
    ids_ok, cifras = respaldos(trabajo)
    FO = leer(os.path.join(trabajo, "objeto.json"))

    def sin_respaldo(lista):
        return [x for x in (lista or []) if x not in ids_ok]

    for oid in usados_o:
        fo = ficha_objeto(FO, oid)
        if not fo:
            F.append("TT4 falta la ficha verificada de «%s» en %s (`nombre` y, por cada rasgo dibujado, su `respaldo`; con varios objetos, bajo `objetos.<id>`): "
                     "nada se dibuja sin ella" % (oid, os.path.join(os.path.relpath(trabajo, RAIZ), "objeto.json")))
            continue
        for r in C_obj[oid].get("rasgos") or []:
            if r["id"] in sin_de(oid):
                continue
            rs = ((fo.get("rasgos") or {}).get(r["id"]) or {}).get("respaldo")
            if not rs or sin_respaldo(rs):
                F.append("TT4 «%s» dibuja «%s» (%s) y su ficha %s: verifícalo (`rasgos.%s.respaldo` en objeto.json)%s"
                         % (oid, r["id"], r["que"], "no trae su respaldo" if not rs else "lo respalda con %s, que no está verificado" % ", ".join(sin_respaldo(rs)), r["id"],
                            " o no lo dibujes (`sin`)" if r.get("opcional") else " o pide al constructor un objeto sin ese rasgo"))
    for m in usados_m:
        if (C_mun.get(m) or {}).get("afirma"):
            rs = (((FO or {}).get("mundos") or {}).get(m) or {}).get("respaldo") if isinstance(FO, dict) else None
            if not rs or sin_respaldo(rs):
                F.append("TT4 el mundo «%s» afirma que %s: lleva su respaldo verificado en `objeto.json → mundos.%s.respaldo` o se cuenta en «estudio» (ningún lugar)"
                         % (m, C_mun[m]["afirma"], m))
    for n, (o, oid) in enumerate(zip(tomas, ids), 1):
        nombre = (ficha_objeto(FO, oid) or {}).get("nombre")
        for q in o.get("papeles") or []:
            if q.get("tipo") == "etiqueta" and len(q.get("lineas") or []) > 1 and q["lineas"][1] and M3.normal(q["lineas"][1]) != M3.normal(nombre or ""):
                F.append("TT4 toma %d: la etiqueta dice «%s» y la ficha de «%s» se llama «%s»: el nombre de la etiqueta es el de la ficha" % (n, q["lineas"][1], oid, nombre))
    # ── TT5: cada frase y cada cifra, con su respaldo ────────────────────────────────────────────────────────────────
    for n, o in enumerate(tomas, 1):
        rs = o.get("respaldo")
        if not o.get("cierre") and (not isinstance(rs, list) or not rs):
            F.append("TT5 toma %d: sin `respaldo` (los ids de los hechos y las cifras verificados que sostienen su frase): lo que no está verificado no se dice" % n)
        elif isinstance(rs, list) and sin_respaldo(rs):
            F.append("TT5 toma %d: su respaldo %s no está verificado en el TRABAJO (base/datos.json o verificacion_*.json)" % (n, ", ".join(sin_respaldo(rs))))
        if re.search(r"\b(?:cero|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|veinte|treinta|cien|mil|mill[oó]n(?:es)?)\b", str(o.get("dice") or ""), re.I) \
                and not re.search(r"\d", str(o.get("dice") or "")):
            A.append("TT5 toma %d: si «%s» trae una cifra, va en dígitos (la voz la dice en palabras sola y la pantalla la enseña como es)" % (n, o.get("dice")))
        ci = o.get("cifra")
        if isinstance(ci, dict):
            c = cifras.get(ci.get("respaldo"))
            if not c:
                F.append("TT5 toma %d: la cifra «%s» lleva `respaldo` = el id de una cifra verificada (llegó %r)" % (n, ci.get("valor"), ci.get("respaldo")))
            else:
                v, vf = numero(ci.get("valor")), c.get("valor_final", c.get("valor"))
                vfs = [float(x) for x in (vf if isinstance(vf, (list, tuple)) else [vf]) if isinstance(x, (int, float)) and not isinstance(x, bool)]
                if v is None or not any(abs(v - x) < 1e-6 for x in vfs):
                    F.append("TT5 toma %d: la pantalla dice «%s» y la cifra %s vale %s: se escribe el `valor_final`, sin redondear lo que la fuente no redondea" % (n, ci.get("valor"), c["id"], vf))
            if not str(ci.get("fuente") or "").strip():
                F.append("TT5 toma %d: la cifra «%s» lleva su `fuente` (la que se lee bajo el número)" % (n, ci.get("valor")))
            if not o.get("instrumentos"):
                F.append("TT5 toma %d: la cifra «%s» va con un instrumento del catálogo (%s): un número se ve medido o señalado, no solo escrito"
                         % (n, ci.get("valor"), ", ".join(cat.get("instrumentos") or {})))
    # ── TT6: una lista son N casillas ────────────────────────────────────────────────────────────────────────────────
    for n, o in enumerate(tomas, 1):
        for q in o.get("instrumentos") or []:
            fi = (cat.get("instrumentos") or {}).get(q.get("tipo")) or {}
            if not fi.get("lista"):
                continue
            items = q.get("items") if isinstance(q.get("items"), list) else []
            if not 2 <= len(items) <= 5:
                F.append("TT6 toma %d: «%s» lleva de 2 a 5 casillas, una por cada cosa de la lista (trae %d)" % (n, q["tipo"], len(items)))
            desde = 0
            for it in items:
                i = dentro((it or {}).get("dice"), o.get("dice"), desde) if isinstance(it, dict) and it.get("dice") else -1
                if i < 0:
                    F.append("TT6 toma %d: la casilla «%s» lleva `dice` = la palabra de la frase que la marca, en el orden en que la voz las nombra" % (n, (it or {}).get("texto")))
                else:
                    desde = i + 1
            if o.get("cifra"):
                F.append("TT6 toma %d: las casillas y la cifra de la capa comparten la franja de abajo: la lista va en una toma y la cifra en otra" % n)
    # ── TT7: la zona segura y el aro ─────────────────────────────────────────────────────────────────────────────────
    for n, o in enumerate(tomas, 1):
        ti, ci = o.get("titular") or {}, o.get("cifra") or {}
        largos = [("titular", ti.get("texto"), "titular"), ("la cifra", ci.get("valor"), "cifra.valor"), ("el rótulo de la cifra", ci.get("rotulo"), "cifra.rotulo")]
        for q in (o.get("papeles") or []) + (o.get("instrumentos") or []):
            if q.get("tipo") == "etiqueta":
                ls = (list(q.get("lineas") or []) + [None] * 3)[:3]
                largos += [("el nombre de la etiqueta", ls[1], "etiqueta.nombre"), ("la etiqueta", ls[0], "etiqueta.linea"), ("la etiqueta", ls[2], "etiqueta.linea")]
            elif q.get("tipo") in ("aro", "regla"):
                largos.append(("el rótulo de «%s»" % q["tipo"], q.get("texto"), q["tipo"] + ".texto"))
            elif q.get("tipo") == "sello":
                largos += [("el sello", q.get("texto"), "sello.texto"), ("el sello", q.get("sub"), "sello.sub")]
            largos += [("la casilla", it.get("texto"), "casilla") for it in q.get("items") or [] if isinstance(it, dict)]
        for que, texto, k in largos:
            if texto and len(str(texto)) > TEXTO_MAX[k]:
                F.append("TT7 toma %d: %s «%s» tiene %d caracteres (máximo %d): no cabe en la zona segura" % (n, que, texto, len(str(texto)), TEXTO_MAX[k]))
    if len(str(T.get("aviso") or "")) > TEXTO_MAX["aviso"]:
        F.append("TT7 el `aviso` «%s» tiene %d caracteres (máximo %d): es una nota corta junto al handle («Maqueta · no a escala»)" % (T["aviso"], len(T["aviso"]), TEXTO_MAX["aviso"]))
    con_aro, puestos = set(), []

    def titular_en(i):
        """¿Se está viendo un titular en la toma i? (dura hasta la siguiente toma con titular, cifra o cierre)"""
        for j in range(i, -1, -1):
            if (tomas[j].get("titular") or {}).get("texto"):
                return not tomas[i].get("cierre")
            if tomas[j].get("cifra") or tomas[j].get("cierre"):
                return False
        return False

    for i, (o, oid) in enumerate(zip(tomas, ids)):
        for clase, k in (("papel", "papeles"), ("instrumento", "instrumentos")):
            for q in o.get(k) or []:
                if q.get("tipo") not in (cat.get(k) or {}):
                    F.append("TT7 toma %d: «%s» no está en el catálogo de %s (%s)" % (i + 1, q.get("tipo"), k, ", ".join(cat.get(k) or {})))
                    continue
                for a in ([q.get("ancla", "centro")] if clase == "papel" else [q.get(x) for x in (cat[k][q["tipo"]].get("anclas") or [])]):
                    if a not in (C_obj[oid].get("anclas") or {}):
                        F.append("TT7 toma %d: «%s» se apoya en el ancla «%s», que «%s» no tiene (%s)" % (i + 1, q["tipo"], a, oid, ", ".join(C_obj[oid].get("anclas") or {})))
                for j in alcance(estados, tomas, i, q.get("dura", "toma")):
                    puestos.append((j, clase, k, q))
                    if q["tipo"] == "aro":
                        con_aro.add(j)
    if not [x for x in F if x.startswith("TT7")]:
        for i, (o, E0) in enumerate(zip(tomas, estados)):
            ficha, cierre = C_obj[E0["objeto"]], bool(o.get("cierre"))
            for formato in FORMATOS:
                zona = M3.zona_de(formato)
                E = GEO.escena(ficha, E0["pose"], E0["giro"], zona, (C_mun.get(E0["mundo"]) or {}).get("referencia") or "heroe")
                if formato == "9:16" and not cierre and E0["pose"] not in (ficha.get("a_sangre") or []) and 2 * E["radio"] < DIMINUTO_PX and i not in con_aro:
                    F.append("TT7 toma %d: en «%s» el objeto mide ≈ %d px (menos de %d) y no lleva aro: pon el instrumento `aro` en esa toma o acerca la cámara"
                             % (i + 1, E0["pose"], 2 * E["radio"], DIMINUTO_PX))
                hay_titular = titular_en(i)
                c, r = E["centro"], 0.8 * E["radio"]
                # dónde está de verdad el objeto: la silueta que midió el banco en esa pose (catálogo → medidas), llevada
                # a este formato; sin medida, un círculo de 0.8 × su radio
                med, E9 = ((ficha.get("medidas") or {}).get("9:16") or {}).get(E0["pose"]), GEO.escena(ficha, E0["pose"], 0, M3.zona_de("9:16"))
                if med and med.get("caja") and E9["centro"]:
                    k9 = zona["H"] / float(M3.zona_de("9:16")["H"])
                    caja_o = [c[0] + (med["caja"][0] - E9["centro"][0]) * k9, c[1] + (med["caja"][1] - E9["centro"][1]) * k9,
                              c[0] + (med["caja"][2] - E9["centro"][0]) * k9, c[1] + (med["caja"][3] - E9["centro"][1]) * k9]
                else:
                    caja_o = [c[0] - r, c[1] - r, c[0] + r, c[1] + r]
                if not cierre and E0["pose"] not in (ficha.get("a_sangre") or []):
                    if any(k == "instrumentos" and (cat[k][q["tipo"]].get("lista")) for j, _, k, q in puestos if j == i) and caja_o[3] > zona["fin_marcas"] - ALTO_LISTA:
                        F.append("TT7 toma %d (%s): en «%s» el objeto baja hasta la fila de casillas: usa una pose que deje libre la franja de abajo (más lejos o más arriba)" % (i + 1, formato, E0["pose"]))
                    if o.get("cifra"):
                        x1 = zona["izq"] + 20 + 0.5 * zona["cifra_px"] * len(str(o["cifra"].get("valor") or ""))
                        y0 = zona["cifra_fin"] - zona["cifra_px"] - zona["rotulo_px"] - 50
                        if caja_o[0] < x1 and caja_o[2] > zona["izq"] and caja_o[1] < zona["cifra_fin"] and caja_o[3] > y0:
                            F.append("TT7 toma %d (%s): en «%s» el objeto queda debajo de la cifra «%s»: la toma de una cifra usa una pose con el objeto arriba o a la derecha"
                                     % (i + 1, formato, E0["pose"], o["cifra"].get("valor")))
                for j, clase, k, q in puestos:
                    if j != i:
                        continue
                    if E0["pose"] in (ficha.get("a_sangre") or []):
                        if formato == "9:16":
                            F.append("TT7 toma %d: «%s» sigue en pantalla con la cámara a sangre («%s»): ahí no cuelga ni se apoya nada; quítalo o acorta su `dura`" % (i + 1, q["tipo"], E0["pose"]))
                        continue
                    lados = GEO.fuera(GEO.caja(cat[k], q, clase, E, zona), zona, ALTO_TITULAR * zona["H"] if hay_titular else 0.0)
                    if lados:
                        F.append("TT7 toma %d (%s): «%s» se sale de la zona segura por %s en la pose «%s»: cambia su ancla o su lado, acorta su `dura` o usa otra pose%s"
                                 % (i + 1, formato, q["tipo"], " y ".join(lados), E0["pose"], " (arriba manda el titular de la toma)" if "arriba" in lados and hay_titular else ""))
    # ── TT8: duración, ritmo y lo que la voz no dice ─────────────────────────────────────────────────────────────────
    real = leer(os.path.join(trabajo, "palabras.json"), {}) or {}
    total = float(real["total_s"]) if isinstance(real, dict) and real.get("real") and real.get("total_s") else estimado(tomas)
    que = "dura %.1f s con la voz grabada" % total if isinstance(real, dict) and real.get("real") else "dura ≈ %.1f s (estimado)" % total
    if not DURO_S[0] <= total <= DURO_S[1]:
        F.append("TT8 el teatro %s: va de %d a %d s (objetivo %d–%d): %s" % (que, DURO_S[0], DURO_S[1], OBJETIVO_S[0], OBJETIVO_S[1],
                                                                          "quita una toma o acorta frases" if total > DURO_S[1] else "le falta explicar: abre la pregunta y págala por pasos"))
    elif not OBJETIVO_S[0] <= total <= OBJETIVO_S[1]:
        A.append("TT8 el teatro %s: el objetivo es %d–%d s" % (que, OBJETIVO_S[0], OBJETIVO_S[1]))
    if len(tomas) < TOMAS_MIN:
        F.append("TT8 %d tomas: van al menos %d; con menos, la imagen no cambia cuando cambia el tema" % (len(tomas), TOMAS_MIN))
    for n, o in enumerate(tomas, 1):
        if segundos(o.get("dice")) > TOMA_MAX_S:
            F.append("TT8 toma %d: su frase dura ≈ %.0f s (máximo %.0f): pártela en dos tomas, cada una con lo que la voz nombra" % (n, segundos(o.get("dice")), TOMA_MAX_S))
        m = RE_ANUNCIA.search(str(o.get("dice") or ""))
        if m:
            F.append("TT8 toma %d: la voz dice «%s»: no anuncia el video ni pide seguir (el «Sígueme en» va solo en pantalla)" % (n, m.group(0)))
    cierres = [n for n, o in enumerate(tomas, 1) if o.get("cierre")]
    if cierres != [len(tomas)]:
        F.append("TT8 el cierre es la última toma y solo ella (`cierre: true`): llegó en %s" % (cierres or "ninguna"))
    elif len(str(tomas[-1].get("dice") or "")) > CIERRE_MAX:
        F.append("TT8 el cierre tiene %d caracteres (máximo %d): dice la consecuencia en una frase" % (len(tomas[-1]["dice"]), CIERRE_MAX))
    # ── TT9: el bucle ────────────────────────────────────────────────────────────────────────────────────────────────
    if T.get("bucle"):
        fin = estados[-1]
        inicio = canales_iniciales(T, ids[0], C_obj[ids[0]], ids, escena_de(T, ids, cat, 0))
        if fin["objeto"] != ids[0] or fin["mundo"] != estados[0]["mundo"]:
            F.append("TT9 con `bucle`, el video termina en «%s» sobre «%s» y abre en «%s» sobre «%s»: el último cuadro es el primero, o quita `bucle`"
                     % (fin["objeto"], fin["mundo"], ids[0], estados[0]["mundo"]))
        else:
            if fin["pose"] != abre:
                F.append("TT9 con `bucle`, el último cuadro es el primero: la última toma termina en «%s» y el video abre en «%s»; llévala a `camara.a`: \"%s\" o quita `bucle`" % (fin["pose"], abre, abre))
            if round(fin["giro"]) % 360:
                F.append("TT9 con `bucle`, el objeto termina girado %d° respecto al cuadro 0: compensa con una acción girar de %d° o quita `bucle`" % (fin["giro"], -fin["giro"]))
            if fin["canales"] != inicio:
                F.append("TT9 con `bucle`, el objeto termina como empezó: %s; si el objeto no vuelve a ese estado de verdad, quita `bucle`"
                         % ", ".join("«%s» queda en %s y el cuadro 0 arranca en %s" % (k, v, inicio.get(k)) for k, v in fin["canales"].items() if v != inicio.get(k)))
    # ── TT10: cada toma trae algo nuevo y ninguna escena se estira ───────────────────────────────────────────────────
    pose, largo, desde = None, 0.0, 1

    def escena_larga(hasta):
        if largo > ESCENA_S[0]:
            (F if largo > ESCENA_S[1] else A).append("TT10 la escena de las tomas %d–%d dura ≈ %.0f s sin un corte (aviso a los %.0f, falla a los %.0f): cambia de mundo o de objeto "
                                                     "cuando cambia el tema" % (desde, hasta, largo, ESCENA_S[0], ESCENA_S[1]))

    for n, (o, E0) in enumerate(zip(tomas, estados), 1):
        c = o.get("camara") if isinstance(o.get("camara"), dict) else {}
        if E0["corte"]:
            escena_larga(n - 1)
            pose, largo, desde = None, 0.0, n
        nuevo = E0["corte"] or n == 1 or (c.get("a") is not None and c.get("a") != pose) or bool(o.get("accion")) or bool(o.get("papeles")) or bool(o.get("instrumentos")) \
            or bool((o.get("titular") or {}).get("texto")) or bool(o.get("cifra")) or bool(o.get("cierre"))
        if not nuevo:
            F.append("TT10 toma %d: no trae nada nuevo a la pantalla (ni otra pose, ni una acción, ni un papel, un instrumento, un titular o una cifra): "
                     "con cada frase entra lo que la voz nombra, o la frase se une a la anterior" % n)
        if E0["pose"]:
            pose = E0["pose"]
        largo += segundos(o.get("dice")) + PAUSA_S
    escena_larga(len(tomas))
    # ── TT11: abre una pregunta y la paga ────────────────────────────────────────────────────────────────────────────
    pr, pa = T.get("pregunta") if isinstance(T.get("pregunta"), dict) else {}, T.get("pago") if isinstance(T.get("pago"), dict) else {}
    np_, na = pr.get("toma"), pa.get("toma")
    if not (isinstance(np_, int) and isinstance(na, int) and 1 <= np_ < na <= len(tomas)):
        F.append("TT11 el teatro dice dónde abre su pregunta y dónde la paga: `pregunta: {toma: N}` y `pago: {toma: M}` (N < M): el video abre con «¿Sabías que…?» y después EXPLICA")
    else:
        antes = sum(segundos(o.get("dice")) + PAUSA_S for o in tomas[:np_ - 1])
        if antes > PREGUNTA_S:
            F.append("TT11 la pregunta se abre en la toma %d, a los ≈ %.0f s (máximo %.0f): ábrela antes, justo después del gancho" % (np_, antes, PREGUNTA_S))
        if "?" not in str(tomas[np_ - 1].get("dice") or ""):
            F.append("TT11 la toma %d no hace ninguna pregunta («%s»): la pregunta se dice («¿Cómo…?», «¿Por qué…?», «¿Qué…?») y sale de la historia, no anuncia el video" % (np_, tomas[np_ - 1].get("dice")))
        if na - np_ < 2:
            F.append("TT11 la pregunta se paga en la toma siguiente: entre abrirla (toma %d) y pagarla (toma %d) van al menos dos tomas que la expliquen por pasos" % (np_, na))
        if tomas[na - 1].get("cierre"):
            F.append("TT11 el pago es el cierre: la pregunta se paga antes (toma %d) y el cierre dice la consecuencia" % na)
        if not (tomas[na - 1].get("respaldo") or []):
            F.append("TT11 la toma %d paga la pregunta sin `respaldo`: la respuesta es un hecho verificado" % na)
    return F, A


def main():
    ap = argparse.ArgumentParser(description="Los gates TT0–TT11 del guion visual del teatrino (teatro.json).")
    ap.add_argument("trabajo", help="la carpeta del trabajo (con teatro.json)")
    a = ap.parse_args()
    T = leer(os.path.join(a.trabajo, "teatro.json"))
    if T is None:
        print("no hay teatro.json en %s (o no es JSON)" % a.trabajo)
        return 2
    F, A = revisar(T, os.path.abspath(a.trabajo))
    for x in A:
        print("AVISO " + x)
    for x in F:
        print("FALLA " + x)
    print("teatro: %d falla(s) · %d aviso(s)" % (len(F), len(A)))
    return 1 if F else 0


if __name__ == "__main__":
    sys.exit(main())
