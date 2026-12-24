#!/usr/bin/env python3
"""teatrino_gates.py — los gates del guion visual del teatrino (TRABAJO/teatro.json): TT0–TT9.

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
MUNDOS_MAX = 3                       # TT1
MOVER_MIN_S = 1.0                    # TT2: una frase más corta no mueve la cámara ni el objeto
ESPERA_GANCHO_S = 1.0                # TT3: lo que el objeto aguanta a sangre antes de que la cámara salga
DIMINUTO_PX = 160                    # TT7: por debajo de este diámetro el objeto pide aro
ALTO_TITULAR = 0.16                  # TT7: lo que baja un titular de tres renglones, en fracción del alto
ALTO_LISTA = 176                     # TT7: lo que ocupa la fila de casillas sobre el borde de abajo de la zona
OBJETIVO_S, DURO_S = (30.0, 45.0), (25.0, 60.0)   # TT8
TOMA_MAX_S, TOMAS_MIN = 9.0, 5       # TT8
CIERRE_MAX = 160                     # TT8 (F9)
TEXTO_MAX = {"titular": 60, "cifra.valor": 8, "cifra.rotulo": 28, "etiqueta.nombre": 12, "etiqueta.linea": 18,
             "aro.texto": 14, "sello.texto": 10, "sello.sub": 22, "casilla": 22, "regla.texto": 8, "aviso": 28}
RE_ANUNCIA = re.compile(r"\b(al final|vas a ver|qu[ée]date|no te vayas|en este video|te voy a contar|hasta el final|s[ií]gueme)\b", re.I)
RE_GUATEMALA = re.compile(r"\bguatemal\w*|\bchap[ií]n\w*", re.I)
CLAVES = {"": {"_comentario", "version", "motor", "fixture", "paleta", "bucle", "objeto", "tomas", "caption", "gancho", "cierre", "tema",
               "idea", "palabra_clave", "fps", "duracion_s", "aviso", "_oculta"},
          "toma": {"dice", "mundo", "acto", "camara", "accion", "papeles", "instrumentos", "titular", "cifra", "cierre", "respaldo", "nota"},
          "camara": {"de", "a", "espera", "mov"}, "objeto": {"id", "sin"},
          "titular": {"texto", "kicker", "dice"}, "cifra": {"valor", "rotulo", "fuente", "respaldo", "dice"}}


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


def canales_iniciales(T, ficha):
    """Cómo está cada canal del objeto en el cuadro 0: como empieza su primera acción (`de`) o, sin acciones, en su reposo."""
    canales = {a["canal"]: a.get("reposo", 0) for a in (ficha.get("acciones") or {}).values() if a.get("canal")}
    vistos = set()
    for o in T.get("tomas") or []:
        ac = o.get("accion") if isinstance(o.get("accion"), dict) else {}
        canal = ((ficha.get("acciones") or {}).get(ac.get("tipo")) or {}).get("canal")
        if canal and canal not in vistos:
            vistos.add(canal)
            canales[canal] = ac.get("de", 0)
    return canales


def recorrido(T, ficha):
    """El estado en que TERMINA cada toma: [{pose, giro, mundo, canales}] (None si la toma no se puede seguir)."""
    pose, giro, mundo, canales, out = None, 0.0, None, canales_iniciales(T, ficha), []
    for o in T.get("tomas") or []:
        c = o.get("camara") or {}
        if isinstance(c.get("a"), str):
            pose = c["a"]
        elif pose is None and isinstance(c.get("de"), str):
            pose = c["de"]
        ac = o.get("accion") or {}
        if ac.get("tipo") == "girar" and isinstance(ac.get("grados"), (int, float)):
            giro += ac["grados"]
        elif ac.get("tipo") in (ficha.get("acciones") or {}):
            canal = ficha["acciones"][ac["tipo"]].get("canal")
            if canal:
                canales[canal] = ac.get("a", 1)
        mundo = o.get("mundo") or mundo
        out.append({"pose": pose, "giro": giro, "mundo": mundo, "canales": dict(canales)})
    return out


def alcance(tomas, i, dura):
    """Los índices de las tomas en que sigue en pantalla lo que entró en la toma i con ese `dura`."""
    if dura == "siempre":
        return list(range(i, len(tomas)))
    if isinstance(dura, int) and not isinstance(dura, bool):
        return list(range(i, min(len(tomas), i + max(1, dura))))
    if dura == "mundo":
        out, mundo = [i], tomas[i].get("_mundo")
        for j in range(i + 1, len(tomas)):
            if tomas[j].get("_mundo") != mundo or tomas[j].get("cierre"):
                break
            out.append(j)
        return out
    return [i]


def revisar(T, trabajo, cat=None):
    """Los gates TT0–TT9 sobre teatro.json → (fallas, avisos). Cada mensaje empieza con su regla y dice el arreglo."""
    try:
        return _revisar(T, trabajo, cat)
    finally:
        for o in (T.get("tomas") if isinstance(T, dict) and isinstance(T.get("tomas"), list) else []):
            if isinstance(o, dict):
                o.pop("_mundo", None)


def _revisar(T, trabajo, cat):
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
            malas = sorted(set(obj) - CLAVES[donde] - ({"_mundo"} if donde == "toma" else set()))
            if malas:
                F.append("TT0 toma %d: %s no conoce la clave «%s» (las suyas: %s)" % (n, "la toma" if donde == "toma" else "`%s`" % donde, malas[0], ", ".join(sorted(CLAVES[donde]))))
        for k in ("papeles", "instrumentos"):
            if not isinstance(o.get(k) or [], list) or not all(isinstance(q, dict) and q.get("tipo") for q in o.get(k) or []):
                F.append("TT0 toma %d: `%s` es una lista de {tipo, …}" % (n, k))
    ob = T.get("objeto") if isinstance(T.get("objeto"), dict) else {}
    ficha = (cat.get("objetos") or {}).get(ob.get("id"))
    # ── TT1: un objeto, pocos mundos ─────────────────────────────────────────────────────────────────────────────────
    if not ficha:
        F.append("TT1 `objeto.id` «%s» no está en el catálogo (%s): un objeto que falta se le pide al constructor con un brief"
                 % (ob.get("id"), ", ".join(cat.get("objetos") or {}) or "vacío"))
        return F, A
    opcionales = {r["id"] for r in ficha.get("rasgos") or [] if r.get("opcional")}
    for r in ob.get("sin") or []:
        if r not in opcionales:
            F.append("TT1 `objeto.sin` quita «%s», que no es un rasgo opcional de «%s» (opcionales: %s)" % (r, ob["id"], ", ".join(sorted(opcionales)) or "ninguno"))
    mundo = None
    for n, o in enumerate(tomas, 1):
        mundo = o.get("mundo") or mundo or next(iter(cat.get("mundos") or {}), None)
        o["_mundo"] = mundo
        if o.get("mundo") and o["mundo"] not in (cat.get("mundos") or {}):
            F.append("TT1 toma %d: el mundo «%s» no está en el catálogo (%s)" % (n, o["mundo"], ", ".join(cat.get("mundos") or {})))
    usados = list(dict.fromkeys(o["_mundo"] for o in tomas))
    if len(usados) > MUNDOS_MAX:
        F.append("TT1 el teatro pasa por %d mundos (%s): van a lo más %d; un «¿Sabías que…?» cabe en uno o dos" % (len(usados), ", ".join(usados), MUNDOS_MAX))
    # ── TT2: todo nace en una frase ──────────────────────────────────────────────────────────────────────────────────
    poses, acciones = ficha.get("poses") or {}, ficha.get("acciones") or {}
    pose = None
    for n, o in enumerate(tomas, 1):
        dice, c, ac = str(o.get("dice") or "").strip(), o.get("camara") if isinstance(o.get("camara"), dict) else {}, o.get("accion")
        if len(fichas(dice)) < 2:
            F.append("TT2 toma %d: sin `dice` (la frase literal de la voz, de al menos dos palabras): cada toma nace en una frase" % n)
        for k in ("de", "a"):
            if c.get(k) is not None and c[k] not in poses:
                F.append("TT2 toma %d: `camara.%s` «%s» no es una pose de «%s» (%s); una pose nueva se le pide al constructor" % (n, k, c[k], ob["id"], ", ".join(poses)))
        if n == 1 and not (c.get("a") in poses or c.get("de") in poses):
            F.append("TT2 toma 1: la primera toma dice desde dónde se mira (`camara.de` o `camara.a`, una pose de «%s»)" % ob["id"])
        mueve = (c.get("a") in poses and c.get("a") != (c.get("de") if c.get("de") in poses else pose)) or bool(ac)
        dur = segundos(dice)
        esp, mov = c.get("espera") or 0, c.get("mov")
        if not isinstance(esp, (int, float)) or (mov is not None and not isinstance(mov, (int, float))) or esp < 0 or (mov is not None and mov <= 0):
            F.append("TT2 toma %d: `camara.espera` y `camara.mov` son segundos (≥ 0 y > 0)" % n)
        elif esp + (mov or 0) > dur + 0.05:
            F.append("TT2 toma %d: la cámara espera %.1f s y se mueve %.1f s, y su frase dura ≈ %.1f s: nada se mueve fuera de su frase; acorta `espera` o `mov`, o alarga la frase"
                     % (n, esp, mov or 0, dur))
        if mueve and dur - esp < MOVER_MIN_S:
            F.append("TT2 toma %d: su frase deja ≈ %.1f s para mover la cámara o el objeto (mínimo %.1f): es un salto; junta la toma con la vecina o quita el movimiento"
                     % (n, dur - esp, MOVER_MIN_S))
        if ac is not None:
            if not isinstance(ac, dict) or not (ac.get("tipo") == "girar" or ac.get("tipo") in acciones):
                F.append("TT2 toma %d: `accion.tipo` «%s» no es una acción de «%s» (girar%s)" % (n, (ac or {}).get("tipo") if isinstance(ac, dict) else ac, ob["id"],
                                                                                              "".join(", " + k for k in acciones if k != "girar")))
            elif ac["tipo"] == "girar" and not isinstance(ac.get("grados"), (int, float)):
                F.append("TT2 toma %d: `accion` girar lleva `grados` (el signo es el sentido)" % n)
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
    o1, c1 = tomas[0], tomas[0].get("camara") or {}
    abre = c1.get("de") or c1.get("a")
    evento = isinstance(o1.get("accion"), dict) and o1["accion"].get("tipo") != "girar"
    if abre not in (ficha.get("a_sangre") or []) and not evento:
        F.append("TT3 el cuadro 0 mira «%s»: abre con el objeto a sangre (`camara.de`: %s) o con una acción del objeto en la primera toma"
                 % (abre, " | ".join(ficha.get("a_sangre") or []) or "esta ficha no tiene pose a sangre"))
    if (c1.get("espera") or 0) > ESPERA_GANCHO_S:
        F.append("TT3 la primera toma espera %.1f s antes de moverse (máximo %.1f): el cuadro 0 se queda sin evento" % (c1["espera"], ESPERA_GANCHO_S))
    if not str((o1.get("titular") or {}).get("texto") or "").strip():
        F.append("TT3 la primera toma lleva `titular`: el gancho se lee en silencio desde el cuadro 0")
    if not RE_GUATEMALA.search(str(o1.get("dice") or "")):
        F.append("TT3 la primera frase no dice «Guatemala»: va en la primera oración de la voz")
    # ── TT4: la ficha verificada del objeto ──────────────────────────────────────────────────────────────────────────
    ids, cifras = respaldos(trabajo)
    FO = leer(os.path.join(trabajo, "objeto.json"))
    if not isinstance(FO, dict) or FO.get("id") != ob["id"]:
        F.append("TT4 falta la ficha verificada del objeto (%s con `id` «%s», `nombre` y, por cada rasgo dibujado, su `respaldo`): nada se dibuja sin ella"
                 % (os.path.join(os.path.relpath(trabajo, RAIZ), "objeto.json"), ob["id"]))
        FO = {"rasgos": {}, "mundos": {}}

    def sin_respaldo(lista):
        return [x for x in (lista or []) if x not in ids]

    for r in ficha.get("rasgos") or []:
        if r["id"] in (ob.get("sin") or []):
            continue
        rs = ((FO.get("rasgos") or {}).get(r["id"]) or {}).get("respaldo")
        if not rs or sin_respaldo(rs):
            F.append("TT4 el objeto dibuja «%s» (%s) y la ficha %s: verifícalo (id en `objeto.json → rasgos.%s.respaldo`)%s"
                     % (r["id"], r["que"], "no trae su respaldo" if not rs else "lo respalda con %s, que no está verificado" % ", ".join(sin_respaldo(rs)), r["id"],
                        " o no lo dibujes (`objeto.sin`)" if r.get("opcional") else " o pide al constructor un objeto sin ese rasgo"))
    for m in usados:
        if ((cat.get("mundos") or {}).get(m) or {}).get("afirma"):
            rs = ((FO.get("mundos") or {}).get(m) or {}).get("respaldo")
            if not rs or sin_respaldo(rs):
                F.append("TT4 el mundo «%s» afirma que %s: lleva su respaldo verificado en `objeto.json → mundos.%s.respaldo` o se cuenta en «estudio» (ningún lugar)"
                         % (m, cat["mundos"][m]["afirma"], m))
    nombre = M3.normal(FO.get("nombre") or "")
    for n, o in enumerate(tomas, 1):
        for q in o.get("papeles") or []:
            if q.get("tipo") == "etiqueta" and len(q.get("lineas") or []) > 1 and q["lineas"][1] and M3.normal(q["lineas"][1]) != nombre:
                F.append("TT4 toma %d: la etiqueta dice «%s» y la ficha del objeto se llama «%s»: el nombre de la etiqueta es el de la ficha" % (n, q["lineas"][1], FO.get("nombre")))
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
    estados = recorrido(T, ficha)
    con_aro, puestos = set(), []

    def titular_en(i):
        """¿Se está viendo un titular en la toma i? (dura hasta la siguiente toma con titular, cifra o cierre)"""
        for j in range(i, -1, -1):
            if (tomas[j].get("titular") or {}).get("texto"):
                return not tomas[i].get("cierre")
            if tomas[j].get("cifra") or tomas[j].get("cierre"):
                return False
        return False

    for i, o in enumerate(tomas):
        for clase, k in (("papel", "papeles"), ("instrumento", "instrumentos")):
            for q in o.get(k) or []:
                if q.get("tipo") not in (cat.get(k) or {}):
                    F.append("TT7 toma %d: «%s» no está en el catálogo de %s (%s)" % (i + 1, q.get("tipo"), k, ", ".join(cat.get(k) or {})))
                    continue
                for a in ([q.get("ancla", "centro")] if clase == "papel" else [q.get(x) for x in (cat[k][q["tipo"]].get("anclas") or [])]):
                    if a not in (ficha.get("anclas") or {}):
                        F.append("TT7 toma %d: «%s» se apoya en el ancla «%s», que «%s» no tiene (%s)" % (i + 1, q["tipo"], a, ob["id"], ", ".join(ficha.get("anclas") or {})))
                for j in alcance(tomas, i, q.get("dura", "toma")):
                    puestos.append((j, clase, k, q))
                    if q["tipo"] == "aro":
                        con_aro.add(j)
    if not [x for x in F if x.startswith("TT7")]:
        for i, (o, E0) in enumerate(zip(tomas, estados)):
            cierre = bool(o.get("cierre"))
            for formato in FORMATOS:
                zona = M3.zona_de(formato)
                E = GEO.escena(ficha, E0["pose"], E0["giro"], zona, (cat["mundos"].get(E0["mundo"]) or {}).get("referencia") or "heroe")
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
                                                                          "quita una toma o acorta frases" if total > DURO_S[1] else "le falta una toma"))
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
        fin, reposo = estados[-1], canales_iniciales(T, ficha)
        if fin["pose"] != abre:
            F.append("TT9 con `bucle`, el último cuadro es el primero: la última toma termina en «%s» y el video abre en «%s»; llévala a `camara.a`: \"%s\" o quita `bucle`" % (fin["pose"], abre, abre))
        if round(fin["giro"]) % 360:
            F.append("TT9 con `bucle`, el objeto termina girado %d° respecto al cuadro 0: compensa con una acción girar de %d° o quita `bucle`" % (fin["giro"], -fin["giro"]))
        if fin["canales"] != reposo:
            F.append("TT9 con `bucle`, el objeto termina como empezó: %s; si el objeto no vuelve a ese estado de verdad, quita `bucle`"
                     % ", ".join("«%s» queda en %s y el cuadro 0 arranca en %s" % (k, v, reposo.get(k)) for k, v in fin["canales"].items() if v != reposo.get(k)))
        if fin["mundo"] != tomas[0]["_mundo"]:
            F.append("TT9 con `bucle`, el video termina en el mundo «%s» y abre en «%s»" % (fin["mundo"], tomas[0]["_mundo"]))
    return F, A


def main():
    ap = argparse.ArgumentParser(description="Los gates TT0–TT9 del guion visual del teatrino (teatro.json).")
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
