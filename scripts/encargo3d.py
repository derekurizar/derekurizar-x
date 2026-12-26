#!/usr/bin/env python3
"""encargo3d.py — el modo ENCARGO del motor de /video-3d: lo que cambia cuando el video es de un cliente.

Lo usan video3d.py (gates y maqueta), maqueta3d.py (la capa) y encargo.py (que prepara el TRABAJO). Su único comando:

  python3 scripts/encargo3d.py propuestas TRABAJO           EN4: las 2 o 3 propuestas de animación de cada escena (exit 0 ok · 1 falla)
  python3 scripts/encargo3d.py propuestas TRABAJO --hoja    lo que lee quien las revisa ANTES de construir: cada escena aprobada con sus
                                                            propuestas, qué mirar (PR1–PR7) y las piezas nuevas que piden, con su costo

Un TRABAJO de encargo trae `modo: "encargo"` y en `encargo` lo que manda el proyecto:

  {proyecto, video, capitulo, de, ultimo, formatos, voz, subtitulos, huella, escenas: [{n, texto, en_pantalla}], cierre: {frase, contacto},
   pronunciacion: {texto: lectura}, marca: {nombre, logo, placa, acento}}

Qué cambia frente a un video de las redes del usuario:
  · No rigen las reglas de redes (NO_RIGE): el gancho de ≤ 6 s con «Guatemala», la frase final, el caption, la palabra clave,
    la rotación de ganchos, música y paletas. Lo que es calidad de la maqueta sí rige, igual que siempre.
  · La capa va sin «Sígueme», sin handle, sin redes, sin barra de progreso y sin subtítulos quemados (van en el .srt, salvo
    `subtitulos: true`); el cierre es la tarjeta del cliente (logo o nombre, frase y contacto).
  · EN3: la voz del guion 3D es, palabra por palabra, la que el cliente aprobó; lo que aprobó que se lee, se lee; y ningún
    texto lleva una cifra que no salga de su documentación.
  · EN4: antes de construir, cada escena trae en `propuestas.json` 2 o 3 formas de animarla, de tipos distintos de
    videos-comprados/animaciones.json, y una recomendada: el cliente elige en su storyboard.
"""
import os
import re
import unicodedata

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FORMATOS = ("16:9", "9:16", "4:5", "1:1")
NO_RIGE = re.compile(
    r"^(C3D6 (la voz del gancho|«Guatemala» se oye|el gancho lleva titular|el gancho es un evento|la portada )"
    r"|C3D8 (?!el cierre no nombra fuentes|el cierre: |el cierre lleva `final`|`velo_)|C3D10 (?!el cierre lleva su clave)"
    r"|C3D3 escena \d+: la voz nombra «Este»"   # «Este tanque…» no es el punto cardinal, y el texto aprobado no se reescribe
    r"|C3D24|G3D2|R17|R18|V5 |V19|V2 caption|ROTACIÓN|3C13)")
SOLO_AVISA = re.compile(r"^C3D13 ")   # el cliente aprobó el orden: volver a un lugar puede ser lo correcto

# La zona de un encargo SIN subtítulos quemados: la banda de abajo queda libre para el mundo y las cifras. Sin barra de
# progreso, el titular sube. Solo lo que cambia frente a maqueta3d.ZONAS.
# Sin subtítulos no hay nada que proteger abajo (la cifra trae su respaldo): el degradado de abajo no se pinta, y el de arriba
# solo mientras hay un titular (`sombra_titular`, lo lee video/maqueta/capa.js): el mundo se ve a plena luz de borde a borde.
ZONA = {
    "9:16": {"tit_y": 226, "banda_sin": 215, "cifra_fin": 1540, "fin_marcas": 1560, "pie_y": 1584, "centro_y": 960, "sombra_abajo": 0, "sombra_titular": True},
    "4:5": {"tit_y": 70, "banda_sin": 60, "cifra_fin": 1226, "fin_marcas": 1250, "pie_y": 1284, "centro_y": 730, "sombra_abajo": 0, "sombra_titular": True},
    "16:9": {"tit_y": 72, "banda_sin": 60, "cifra_fin": 976, "fin_marcas": 990, "pie_y": 1018, "centro_y": 580, "sombra_abajo": 0, "sombra_titular": True},
    "1:1": {"tit_y": 66, "banda_sin": 56, "cifra_fin": 976, "fin_marcas": 994, "pie_y": 1018, "centro_y": 590, "sombra_abajo": 0, "sombra_titular": True},
}


def es(st):
    return (st or {}).get("modo") == "encargo"


def de(st):
    return (st or {}).get("encargo") or {}


def formatos(st):
    return [f for f in FORMATOS if f in (de(st).get("formatos") or [])]


def formatos_m(m, pedidos=("9:16", "4:5")):
    """Los formatos de una maqueta: los de siempre («ambos» = 9:16 y 4:5), o los que contrató el cliente si es un encargo."""
    propios = ((m or {}).get("encargo") or {}).get("formatos")
    return list(propios) if propios and list(pedidos) == ["9:16", "4:5"] else list(pedidos)


def llano(t):
    return " ".join(str(t or "").split())


def norm(t):
    t = unicodedata.normalize("NFD", str(t or "").lower())
    return " ".join(re.findall(r"[a-z0-9]+", "".join(c for c in t if not unicodedata.combining(c))))


def grafias(st):
    """La pronunciación que el cliente aprobó, solo para este proceso: nunca al archivo público design/voz/grafias.json."""
    import numeros_es as NE
    NE.grafias().update(de(st).get("pronunciacion") or {})


def filtrar(fallas, avisos, st=None):
    """Lo que no rige en un encargo sale de las dos listas; C3D13 pasa a aviso. Un número dentro de un texto que el cliente aprobó
    para la pantalla ya lo revisó EN2 contra su ficha («1. Cierre · 2. Ventile» son pasos, no cifras): C3D5 no lo repite."""
    lee = {norm(x.get("en_pantalla")) for x in de(st).get("escenas") or []} - {""}

    def visto(x):
        m = re.match(r"^C3D5 .*?«(.+)» lleva un número sin respaldo", x)
        return bool(m) and norm(m.group(1)) in lee
    f = [x for x in fallas if not NO_RIGE.match(x) and not visto(x)]
    return [x for x in f if not SOLO_AVISA.match(x)], [x for x in avisos if not NO_RIGE.match(x)] + [x for x in f if SOLO_AVISA.match(x)]


def en_pantalla(escenas):
    """[(escena del cliente, clase, texto)] de todo lo que la maqueta escribe."""
    out = []
    for e in escenas:
        k = e.get("cliente")
        ti = e.get("titular") or {}
        out += [(k, "titular", ti[c]) for c in ("texto", "kicker") if ti.get(c)]
        for clase in ("marcas", "cifras", "anotaciones"):
            for o in e.get(clase) or []:
                t = llano(" ".join(str(o[c]) for c in ("valor", "rotulo", "texto", "sub") if o.get(c)))
                t = llano(" ".join([t] + [str(x.get("texto") or "") for x in o.get("de") or [] if isinstance(x, dict)]) if isinstance(o.get("de"), list) else t)
                if t:
                    out.append((k, clase[:-1], t))
    return out


def gates(g, st):
    """EN3 → (fallas, avisos). El guion 3D reparte lo aprobado en tomas; no lo reescribe."""
    f, av, E = [], [], de(st)
    esc, aprobadas = g.get("escenas") or [], E.get("escenas") or []
    nums = [x["n"] for x in aprobadas]
    sueltas = [e.get("n") for e in esc if e.get("cliente") not in nums]
    if sueltas:
        f.append("EN3 las escenas %s no dicen de qué escena del guion aprobado salen (`cliente`: %s)" % (", ".join(map(str, sueltas)), ", ".join(map(str, nums))))
        return f, av
    orden = [e["cliente"] for e in esc]
    if orden != sorted(orden):
        f.append("EN3 las escenas del cliente van en su orden (hoy: %s)" % ", ".join(map(str, orden)))
    pantalla = en_pantalla(esc)
    for x in aprobadas:
        voz = llano(" ".join(e.get("texto") or "" for e in esc if e.get("cliente") == x["n"]))
        if voz != llano(x["texto"]):
            a, b = llano(x["texto"]).split(), voz.split()
            k = next((i for i, (p, q) in enumerate(zip(a, b)) if p != q), min(len(a), len(b)))
            f.append("EN3 escena %s del cliente: la voz no es la aprobada desde la palabra %d (aprobado «…%s», guion 3D «…%s»): el texto está bloqueado"
                     % (x["n"], k + 1, " ".join(a[max(0, k - 2):k + 5]), " ".join(b[max(0, k - 2):k + 5])))
        lee = x.get("en_pantalla")
        escrito = {w for k, _c, t in pantalla if k == x["n"] for w in norm(t).split()}
        if lee and set(norm(lee).split()) - escrito:   # puede ir repartido: «40 kg de estiércol» y «120 litros de agua», dos cifras
            f.append("EN3 escena %s del cliente: aprobó que se lee «%s» y ninguna toma lo escribe completo (en su `titular`, sus marcas o sus cifras)" % (x["n"], lee))
    dichos = {x["n"]: set(norm(x["texto"] + " " + (x.get("en_pantalla") or "")).split()) for x in aprobadas}
    extra = [t for k, _c, t in pantalla if k in dichos and set(norm(t).split()) - dichos[k]]
    if extra:
        av.append("EN3 en pantalla hay textos que no están en el guion aprobado; el cliente los ve en el storyboard: %s" % " · ".join("«%s»" % t for t in dict.fromkeys(extra)))
    mudas = [str(n) for n in nums if not any(llano(e.get("movimiento")) for e in esc if e.get("cliente") == n)]
    if mudas:
        f.append("EN3 falta `movimiento` en las escenas %s del cliente: una oración llana de qué se mueve, para su storyboard" % ", ".join(mudas))
    if not (isinstance(g.get("estilo"), dict) and llano(g["estilo"].get("para_cliente"))):
        f.append("EN3 falta `estilo.para_cliente`: cómo se va a ver y por qué, en una o dos oraciones sin términos técnicos")
    c = next((e for e in esc if e.get("tipo") == "cierre"), {})
    if E.get("ultimo") and llano(c.get("final")) != llano((E.get("cierre") or {}).get("frase")):
        f.append("EN3 el cierre dice «%s» y el cliente aprobó «%s»" % (llano(c.get("final")), llano((E.get("cierre") or {}).get("frase"))))
    if g.get("handle") or (g.get("caption") or {}):
        f.append("EN3 un encargo no lleva `handle` ni `caption`: no es una pieza de las redes del usuario")
    return f, av


def digesto(st, trabajo, para):
    """Lo que el director y el crítico necesitan del encargo: lo aprobado, lo que se puede dibujar y los otros capítulos."""
    import json
    E, M = de(st), de(st).get("marca") or {}
    print("\n## EL ENCARGO: el guion que aprobó el cliente (CERRADO: ni una palabra cambia)\n")
    if E.get("de", 1) > 1:
        print("Capítulo %s de %s del mismo video%s.\n" % (E["capitulo"], E["de"], "" if E.get("ultimo") else " (no es el último: sin tarjeta final ni despedida; sigue el capítulo siguiente)"))
    for x in E.get("escenas") or []:
        print("- **escena %s** (`cliente: %s`) · voz: «%s»" % (x["n"], x["n"], llano(x["texto"])))
        print("    se ve: %s%s%s" % (x.get("se_ve") or "—", " · SE LEE: «%s»" % x["en_pantalla"] if x.get("en_pantalla") else " · no se lee nada",
                                    " · datos: %s" % ", ".join("`%s`" % d for d in x["datos"]) if x.get("datos") else ""))
    c = E.get("cierre") or {}
    if E.get("ultimo") and c:
        print("- tarjeta final (la pone el script): `final` = «%s» · contacto «%s»" % (c.get("frase", ""), c.get("contacto", "")))
    print("\nFormatos contratados: %s · color del cliente: %s · subtítulos: %s" % (
        ", ".join(formatos(st)), M.get("acento") or "no dio (rige la paleta)", "quemados" if E.get("subtitulos") else "aparte, en el .srt"))
    if E.get("pronunciacion"):
        print("Pronunciación (ya aplicada; el texto no cambia): %s" % " · ".join("%s → %s" % kv for kv in E["pronunciacion"].items()))
    r = os.path.join(trabajo, "verificacion_cliente.json")
    if os.path.isfile(r):
        with open(r, encoding="utf-8") as fh:
            hs = json.load(fh).get("hechos") or []
        print("\n## Lo que se puede dibujar (sus ids van en `escena.sostiene` y en `hechos`; lo demás, genérico o no se dibuja)\n")
        for h in hs:
            print("- `%s` · %s (%s)" % (h["id"], llano(h.get("hecho") or h.get("texto")), h.get("fuente") if isinstance(h.get("fuente"), str) else "documentos del cliente"))
    if para == "director":
        digesto_propuestas(st, trabajo)
    m = re.search(r"-c(\d+)$", os.path.basename(trabajo))
    if m and para == "director":   # el mismo video: mismo estilo y, si vuelve a un lugar, el mismo mundo
        for k in range(1, int(E.get("de") or 1) + 1):
            rg = os.path.join(os.path.dirname(trabajo), os.path.basename(trabajo)[:m.start()] + "-c%d" % k, "guion.json")
            rd = os.path.join(os.path.dirname(rg), "direccion.json")
            if k != int(m.group(1)) and not os.path.isfile(rg) and os.path.isfile(rd):   # propuesto y sin construir (`hasta: "propuestas"`)
                with open(rd, encoding="utf-8") as fh:
                    d = json.load(fh)
                pide = [b.get("tipo_sugerido") or b.get("id") for b in d.get("briefs") or [] if not b.get("modificar")]
                print("\nEl capítulo %d ya tiene dirección y aún no se construye: estilo `%s`, mundos %s%s. Es el MISMO video: mismo estilo y, si vuelves a uno de sus lugares, su mismo mundo, sin pedir otra vez sus piezas."
                      % (k, (d.get("estilo") or {}).get("id"), ", ".join("`%s` (%s)" % (x.get("id"), x.get("para") or x.get("escala")) for x in d.get("mundos") or []),
                         "; ya pidió las piezas %s" % ", ".join("`%s`" % x for x in pide) if pide else ""))
            if k != int(m.group(1)) and os.path.isfile(rg):
                with open(rg, encoding="utf-8") as fh:
                    g = json.load(fh)
                es_ = g.get("estilo")
                print("\nEl capítulo %d ya está hecho: estilo `%s`, mundos %s. Es el MISMO video: mismo estilo y, si vuelves a un lugar, copia su mundo de `%s`."
                      % (k, es_.get("id") if isinstance(es_, dict) else es_, ", ".join("`%s`" % x for x in (g.get("mundos") or {"mundo": 1})), rg))


# ---------------------------------------------------------------- EN4: las propuestas de cada escena
LARGO = {"se_ve": 180, "se_mueve": 140, "por_que": 120}   # de cada propuesta: lo lee el cliente en la página de su escena
LARGO_ESCENA = {"razon": 200, "paso": 120}
ENCUADRES = ("abierto", "medio", "de cerca", "desde arriba")
RACHA = 3   # escenas seguidas con el mismo tipo recomendado antes de avisar
PARECIDO = 0.6   # de las palabras de lo que se ve en una propuesta, las que ya están en otra de su escena: más que eso es la misma imagen
VACIAS = set("para como donde cuando desde hasta entre sobre tiene tienen esta este estos estas todo todos toda todas cada otra otro otras otros "
             "mismo misma solo junto mientras hacia tras ante segun sigue siguen queda quedan".split())
COSTO_PIEZA = (200_000, 8)   # tokens y minutos de un constructor por pieza nueva: lo medido en el primer encargo (5 piezas, 160–237 mil)
# Lo que se mira en las propuestas ANTES de construir (encargo3d.js, fase «Propuestas»): una propuesta floja cuesta una oración aquí y
# una pieza entera después. Lo imprime `propuestas --hoja`; las guías no lo repiten.
REVISAR = (
    ("PR1", "bloquea", "Fiel al texto. Ninguna propuesta afirma, niega ni insinúa algo que la voz y los datos de su escena no dicen (un objeto que "
                       "cambia el sentido: un vaso vacío donde lo que falta es una ley; un canal que solo llega a unos), ni borra una excepción o una condición."),
    ("PR2", "bloquea", "Fiel a lo aprobado. La recomendada enseña lo que el cliente aprobó que se ve; las otras lo cuentan de otra manera sin contradecirlo."),
    ("PR3", "bloquea", "Otra imagen. Una alternativa cambia lo que se ve, no la cámara ni el orden: la recomendada vista dos veces, o desde otro lado, no es otra propuesta."),
    ("PR4", "bloquea", "Se puede dibujar. Lo que se ve y lo que se mueve son objetos y personas que hacen algo visible (no «miran», «sienten» ni «entienden»), "
                       "posible con el catálogo o con una pieza."),
    ("PR5", "bloquea", "La razón compara y se cumple. Dice qué entiende mejor el público con la recomendada frente a las otras, y eso se va a ver en el cuadro en que la escena queda."),
    ("PR6", "mejora", "El capítulo respira. Los tipos recomendados varían y cada `paso` une de verdad una escena con la que sigue."),
    ("PR7", "mejora", "Lo que cuesta. Una pieza nueva por escena, solo si la imagen lo vale: si dos escenas pueden compartir mundo o pieza, o el catálogo ya tiene algo que sirve, dilo."),
)


def tipos():
    """{id: {nombre, que_es, sirve}} de videos-comprados/animaciones.json, en su orden."""
    import json
    with open(os.path.join(RAIZ, "videos-comprados", "animaciones.json"), encoding="utf-8") as fh:
        return {t["id"]: t for t in json.load(fh)["tipos"]}


def leer_propuestas(trabajo):
    import json
    r = os.path.join(trabajo, "propuestas.json")
    if not os.path.isfile(r):
        return None
    with open(r, encoding="utf-8") as fh:
        return json.load(fh)


def elegida(x):
    """La propuesta que se construye en una escena: la que eligió el cliente o, mientras no elija, la recomendada."""
    k = x.get("elegida") or x.get("recomendada")
    return next((p for p in x.get("propuestas") or [] if p.get("id") == k), None)


def palabras(t):
    """Las palabras con contenido de una descripción, por su raíz (para comparar dos propuestas)."""
    return {w[:6] for w in re.findall(r"[a-z]{4,}", norm(t)) if w not in VACIAS}


def revisar_propuestas(P, st):
    """EN4 → (fallas, avisos). Una entrada por escena aprobada del capítulo, con 2 o 3 propuestas que de verdad sean distintas."""
    f, av, T = [], [], tipos()
    aprobadas = {x["n"]: x for x in de(st).get("escenas") or []}
    esc = (P or {}).get("escenas") or []
    if [x.get("cliente") for x in esc] != list(aprobadas):
        return ["EN4 `escenas`: una entrada por escena aprobada de este capítulo y en su orden (`cliente`: %s)" % ", ".join(map(str, aprobadas))], av
    for x in esc:
        n, ps = x["cliente"], x.get("propuestas") or []
        ids = [p.get("id") for p in ps]
        if not 2 <= len(ps) <= 3 or ids != ["A", "B", "C"][:len(ps)]:
            f.append("EN4 escena %s: van 2 o 3 propuestas con `id` A, B y C (hay %d: %s)" % (n, len(ps), ", ".join(map(str, ids)) or "ninguna"))
            continue
        malos = [str(p.get("tipo")) for p in ps if p.get("tipo") not in T]
        if malos:
            f.append("EN4 escena %s: el tipo «%s» no está en videos-comprados/animaciones.json (%s)" % (n, "», «".join(malos), ", ".join(T)))
        elif len({p["tipo"] for p in ps}) < len(ps):
            f.append("EN4 escena %s: dos propuestas del mismo tipo (%s) no son dos opciones: cada una de un tipo distinto" % (n, ", ".join(p["tipo"] for p in ps)))
        dichos = set(re.findall(r"\d+", norm(aprobadas[n]["texto"] + " " + (aprobadas[n].get("en_pantalla") or ""))))
        for p in ps:
            for k, tope in LARGO.items():
                t = llano(p.get(k))
                if not t or len(t) > tope:
                    f.append("EN4 escena %s, propuesta %s: `%s` %s" % (n, p["id"], k, "falta: una oración llana, la lee el cliente" if not t else "tiene %d caracteres y caben %d en su ficha" % (len(t), tope)))
            if p.get("encuadre") not in ENCUADRES:
                f.append("EN4 escena %s, propuesta %s: `encuadre` es uno de: %s" % (n, p["id"], ", ".join(ENCUADRES)))
            nuevos = set(re.findall(r"\d+", norm(" ".join(llano(p.get(k)) for k in LARGO)))) - dichos
            if nuevos:
                f.append("EN4 escena %s, propuesta %s: trae un número que el cliente no aprobó en esa escena (%s): una propuesta no agrega cifras" % (n, p["id"], ", ".join(sorted(nuevos))))
        for i, p in enumerate(ps):
            for q in ps[i + 1:]:
                a, b = palabras(p.get("se_ve")), palabras(q.get("se_ve"))
                if a and b and len(a & b) / min(len(a), len(b)) >= PARECIDO:
                    av.append("EN4 escena %s: lo que se ve en la %s y en la %s se describe casi con las mismas palabras (%s): ¿es otra imagen o la misma con otra cámara?"
                              % (n, p["id"], q["id"], ", ".join(sorted(a & b)[:6])))
        if x.get("recomendada") not in ids:
            f.append("EN4 escena %s: `recomendada` es una de %s" % (n, ", ".join(ids)))
        for k, tope in LARGO_ESCENA.items():
            t = llano(x.get(k))
            if not t or len(t) > tope:
                f.append("EN4 escena %s: `%s` %s" % (n, k, ("falta: " + {"razon": "por qué esa y no las otras", "paso": "cómo se llega a la escena que sigue (o cómo termina)"}[k] + ", en una oración llana") if not t
                                                      else "tiene %d caracteres y caben %d" % (len(t), tope)))
        if re.search(r"\baprob", norm(x.get("razon"))):
            f.append("EN4 escena %s: `razon` dice que el cliente ya la aprobó; eso no es una razón: di qué entiende mejor quien la ve frente a las otras" % n)
        if x.get("elegida") and x["elegida"] not in ids:
            f.append("EN4 escena %s: `elegida` «%s» no es una de sus propuestas" % (n, x["elegida"]))
    if f:
        return f, av
    rec, racha = [(x["cliente"], elegida(x)["tipo"]) for x in esc], []
    for n, t in rec:
        racha = racha + [n] if racha and t == ultimo else [n]
        ultimo = t
        if len(racha) == RACHA + 1:
            av.append("EN4 las escenas %s… se cuentan todas con «%s»: mira si una de sus otras propuestas le da aire al capítulo" % (", ".join(map(str, racha)), T[t]["nombre"]))
    return f, av


def digesto_propuestas(st, trabajo):
    """Para el director: el contrato de propuestas.json mientras no existe; después, lo que se construye en cada escena."""
    donde = os.path.relpath(trabajo, RAIZ)
    P = leer_propuestas(trabajo)
    if P and not revisar_propuestas(P, st)[0]:
        print("\n## Lo que se construye en cada escena (propuestas.json: la elegida por el cliente o, si no ha elegido, la recomendada)\n")
        for x in P["escenas"]:
            p = elegida(x)
            print("- escena %s · %s (`%s`, %s) · se ve: %s · se mueve: %s · paso: %s" % (x["cliente"], p["id"], p["tipo"], p["encuadre"], llano(p["se_ve"]), llano(p["se_mueve"]), llano(x["paso"])))
        return
    print("\n## Las propuestas (EN4): ANTES de direccion.json escribe `%s/propuestas.json`\n" % donde)
    print("El cliente elige en su storyboard cómo se anima cada escena. Por cada escena aprobada, 2 o 3 formas DISTINTAS de contarla (de tipos")
    print("distintos), todas posibles con el catálogo o con un brief, todas fieles a lo que aprobó que se ve; y cuál recomiendas. Textos llanos,")
    print("sin términos técnicos ni números que la escena no diga: los lee el cliente. Una alternativa cambia la imagen, no solo la cámara: si se")
    print("describe como «la recomendada, pero…», no es otra propuesta. Ninguna borra lo que la voz dice (una excepción, una condición).\n")
    print('```json\n{"escenas": [{"cliente": <n>, "propuestas": [{"id": "A", "tipo": "<id>", "encuadre": "%s",' % " | ".join(ENCUADRES))
    print('   "se_ve": "≤ %d caracteres", "se_mueve": "≤ %d", "por_que": "qué entiende mejor quien lo ve, ≤ %d"}, {"id": "B", …}],' % (LARGO["se_ve"], LARGO["se_mueve"], LARGO["por_que"]))
    print('  "recomendada": "A", "razon": "qué entiende mejor quien la ve frente a las otras (no «es la que aprobó»), ≤ %d", "paso": "cómo se llega a la escena que sigue, ≤ %d"}]}\n```\n' % (LARGO_ESCENA["razon"], LARGO_ESCENA["paso"]))
    for t in tipos().values():
        print("- `%s` · %s: %s Sirve para: %s" % (t["id"], t["nombre"], t["que_es"], t["sirve"]))
    print("\nGate: `python3 scripts/encargo3d.py propuestas %s` en 0 fallas. La recomendada es la que cuentas en `frases[]` y la que se construye." % donde)


def briefs_de(trabajo):
    """Las piezas nuevas que el director pidió para este capítulo (direccion.json), o [] si todavía no hay dirección."""
    import json
    r = os.path.join(trabajo, "direccion.json")
    if not os.path.isfile(r):
        return []
    with open(r, encoding="utf-8") as fh:
        return [b for b in json.load(fh).get("briefs") or [] if not b.get("modificar")]


def costo_piezas(n):
    return "≈ %s tokens y %d min de constructor" % ("{:,}".format(n * COSTO_PIEZA[0]), n * COSTO_PIEZA[1])


def hoja_propuestas(st, trabajo, P, avisos):
    """Lo que lee quien revisa las propuestas antes de que se construya nada: lo aprobado, las propuestas, qué mirar y lo que cuesta."""
    E, T = de(st), tipos()
    print("# Propuestas de animación · capítulo %s de %s · %s\n" % (E.get("capitulo", 1), E.get("de", 1), os.path.relpath(trabajo, RAIZ)))
    print("Todavía no se ha construido nada. Cada falta: la escena, la propuesta (A, B, C o «razón», «paso»), la regla, su gravedad, qué pasa y el")
    print("arreglo en una oración que el director pueda aplicar. El texto aprobado está cerrado: no se propone cambiar la voz ni lo que se lee.\n")
    print("## Qué mirar\n")
    for i, g, t in REVISAR:
        print("- **%s** (%s) · %s" % (i, g, t))
    ap = {x["n"]: x for x in E.get("escenas") or []}
    for x in P["escenas"]:
        a = ap[x["cliente"]]
        print("\n## Escena %s\n" % x["cliente"])
        print("- voz aprobada: «%s»" % llano(a["texto"]))
        print("- el cliente aprobó que se ve: %s%s%s" % (a.get("se_ve") or "—", " · se lee: «%s»" % a["en_pantalla"] if a.get("en_pantalla") else " · no se lee nada",
                                                       " · datos: %s" % ", ".join("`%s`" % d for d in a["datos"]) if a.get("datos") else ""))
        for p in x["propuestas"]:
            print("- **%s**%s · %s (`%s`, %s)" % (p["id"], " · RECOMENDADA" if p["id"] == x.get("recomendada") else "", T[p["tipo"]]["nombre"], p["tipo"], p["encuadre"]))
            print("    se ve: %s\n    se mueve: %s\n    por qué: %s" % (llano(p["se_ve"]), llano(p["se_mueve"]), llano(p["por_que"])))
        print("- razón de la recomendada: %s\n- paso a la que sigue: %s" % (llano(x["razon"]), llano(x["paso"])))
    import json
    citados = list(dict.fromkeys(d for x in P["escenas"] for d in ap[x["cliente"]].get("datos") or []))
    que = {}   # solo los datos que ESTAS escenas citan: con decenas de otros al lado no se ve qué sostiene cada propuesta
    for archivo, lista, texto in (("base/datos.json", "cifras", lambda h: "%s%s" % (llano(h.get("concepto")), " · «%s»" % llano(h["cita"]) if h.get("cita") else "")),
                                  ("verificacion_cliente.json", "hechos", lambda h: llano(h.get("hecho") or h.get("texto")))):
        r = os.path.join(trabajo, archivo)
        if os.path.isfile(r):
            with open(r, encoding="utf-8") as fh:
                for h in json.load(fh).get(lista) or []:
                    que.setdefault(h.get("id"), texto(h))
    if citados:
        print("\n## Los datos del cliente que estas escenas citan (lo único que una propuesta puede dar por cierto)\n")
        for d in citados:
            print("- `%s` · %s" % (d, que.get(d) or "(no está en la ficha de este capítulo)"))
    bs = briefs_de(trabajo)
    print("\n## Lo que cuesta construir las recomendadas\n")
    if bs:
        print("%d pieza(s) nueva(s), %s. Si el cliente elige otra propuesta, esa escena se construye otra vez (≈ una pieza más cada una).\n" % (len(bs), costo_piezas(len(bs))))
        for b in bs:
            print("- `%s` (%s%s): %s" % (b.get("tipo_sugerido") or b.get("id"), b.get("clase"), ", mundo " + b["mundo"] if b.get("mundo") else "", llano(b.get("que_se_ve"))))
            cerca = ["`%s` (%s)" % (z.get("tipo"), llano(z.get("por_que_no")) or "sin razón") for z in b.get("similares") or [] if isinstance(z, dict) and z.get("tipo")]
            if cerca:
                print("    lo más parecido que ya hay en el catálogo, y por qué no sirve según el director: %s" % "; ".join(cerca))
    else:
        print("Ninguna pieza nueva (o todavía no hay direccion.json).")
    if avisos:
        print("\n## Avisos del gate EN4\n")
        for x in avisos:
            print("- " + x)


def capa(maqueta, st, cierre_x, total, velo=None):
    """Convierte la capa de redes en la del cliente (al final de video3d.construir). `velo`: el segundo que pidió el guion."""
    E, C = de(st), maqueta["capa"]
    M = E.get("marca") or {}
    for k in ("seguir", "handle", "progreso", "aviso"):
        C.pop(k, None)
    C["subs"] = bool(E.get("subtitulos"))
    fin = total
    if E.get("ultimo") and cierre_x:
        t = velo if velo is not None else max(cierre_x["off"], min(cierre_x["off"] + cierre_x["fin_voz"] - 0.2, total - 3.2))
        ci = E.get("cierre") or {}
        C["cierre"] = {"t": round(t, 3), "frase": ci.get("frase") or "", "marca": {k: v for k, v in (
            ("nombre", M.get("nombre")), ("logo", M.get("logo")), ("placa", M.get("placa")), ("contacto", ci.get("contacto"))) if v}}
        fin = t
    else:
        C.pop("cierre", None)
    for tr in maqueta.get("tramos") or [maqueta]:
        for k in ("marcas", "anotaciones"):
            for o in tr.get(k) or []:
                o["hasta"] = min(o["hasta"], round(fin, 3))
    for k in ("titulares", "cifras"):
        for o in C.get(k) or []:
            o["hasta"] = min(o["hasta"], round(fin, 3))
    maqueta["encargo"] = {"formatos": formatos(st), **({"acento": M["acento"]} if M.get("acento") else {})}
    return maqueta


# ---------------------------------------------------------------- lo que usa maqueta3d.py
def zona(Z, m, formato):
    """La zona de un encargo sin subtítulos quemados (en sitio)."""
    if m.get("encargo") and not (m.get("capa") or {}).get("subs") and formato in ZONA:
        Z.update(ZONA[formato])
    return Z


def html_cierre(ci, esc):
    """La tarjeta final: logo (o nombre), frase y contacto. Entra con el velo y se queda quieta."""
    M = ci["marca"]
    logo = '<img src="assets/logo%s" alt="">' % os.path.splitext(M["logo"])[1].lower() if M.get("logo") else ""
    cab = '<div class="mlogo%s">%s</div>' % (" placa" if M.get("placa") else "", logo) if logo else '<div class="mnombre">%s</div>' % esc(M.get("nombre") or "")
    frase = "".join("<span>%s</span>" % esc(p["text"]) for p in ci["palabras"])
    return ('<div class="col marca">%s<div class="frase">%s</div><div class="sigue">%s</div></div>'
            % (cab, frase, '<div class="mcontacto">%s</div>' % esc(M["contacto"]) if M.get("contacto") and (logo or norm(M["contacto"]) != norm(M.get("nombre"))) else ""))


CSS = """
/* ENCARGO (scripts/encargo3d.py): la tarjeta final del cliente, centrada. Solo en maquetas con `encargo` */
#cierre .col.marca { top: 0; left: 0; width: var(--w); height: var(--h); padding: 0 var(--izq); align-items: center; justify-content: center; text-align: center; gap: calc(var(--cierre-gap) * .8); }
#cierre .marca .mlogo img { display: block; max-width: calc(var(--w) * .42); max-height: calc(var(--h) * .22); }
#cierre .marca .mlogo.placa { padding: 34px 44px; background: var(--ink); border-radius: var(--radio); }
#cierre .marca .mnombre { font: 800 calc(var(--frase-px) * .62)/1.1 Archivo, sans-serif; padding-bottom: 18px; border-bottom: 5px solid var(--acento); }
#cierre .marca .frase { max-width: calc(var(--w) * .8); text-wrap: balance; }
#cierre .marca .mcontacto { font: 600 34px/1.35 Archivo, sans-serif; white-space: pre-line; }
"""


def contraste(a, b):
    def lum(h):
        h = h.lstrip("#")
        c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
        c = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    x, y = sorted((lum(a), lum(b)), reverse=True)
    return (x + 0.05) / (y + 0.05)


def acento_legible(color, fondo, minimo=4.0):
    """El color del cliente con su mismo tono, aclarado solo lo que haga falta para leerse sobre el fondo de la paleta."""
    import colorsys
    h = color.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    ho, li, sa = colorsys.rgb_to_hls(r, g, b)
    out = color
    while contraste(out, fondo) < minimo and li < 0.95:
        li += 0.01
        out = "#" + "".join("%02X" % round(255 * x) for x in colorsys.hls_to_rgb(ho, li, sa))
    return out


def paleta_cercana(color, paletas):
    """La paleta de la casa cuyo acento tiene el tono más parecido al del cliente (un gris va a la de acento menos saturado)."""
    import colorsys

    def hls(c):
        c = c.lstrip("#")
        return colorsys.rgb_to_hls(*(int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)))
    h0, _l, s0 = hls(color)

    def lejos(p):
        h, _l2, s = hls(p["acento"])
        d = abs(h - h0)
        return min(d, 1 - d) + 0.15 * abs(s - s0) if s0 > 0.12 else s
    return min(sorted(paletas), key=lambda k: lejos(paletas[k]))


def main(argv=None):
    import argparse
    import json
    import sys
    ap = argparse.ArgumentParser(description="El modo encargo de /video-3d. Un comando: el gate EN4 de las propuestas de animación y la hoja para revisarlas.")
    sub = ap.add_subparsers(dest="cmd")
    p = sub.add_parser("propuestas", help="EN4: 2 o 3 propuestas de animación por escena, de tipos distintos, y una recomendada")
    p.add_argument("trabajo")
    p.add_argument("--hoja", action="store_true", help="lo que lee quien las revisa antes de construir: lo aprobado, las propuestas, qué mirar (PR1–PR7) y las piezas que piden")
    a = ap.parse_args(argv)
    if not a.cmd:
        ap.print_help()
        return 2
    rs = os.path.join(a.trabajo, "video3d.json")
    if not os.path.isfile(rs):
        print("ERROR: %s no es un TRABAJO de encargo (lo prepara `encargo.py maqueta`)" % a.trabajo, file=sys.stderr)
        return 2
    with open(rs, encoding="utf-8") as fh:
        st = json.load(fh)
    P = leer_propuestas(a.trabajo)
    fallas, avisos = (["EN4 falta %s/propuestas.json" % a.trabajo], []) if P is None else revisar_propuestas(P, st)
    if a.hoja and not fallas:
        hoja_propuestas(st, a.trabajo, P, avisos)
        return 0
    for x in avisos:
        print("AVISO  " + x)
    for x in fallas:
        print("FALLA  " + x)
    if not fallas:
        print("OK EN4: %d escenas con sus propuestas" % len(P["escenas"]))
    return 1 if fallas else 0


if __name__ == "__main__":
    import sys
    sys.exit(main())
