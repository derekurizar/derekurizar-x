#!/usr/bin/env python3
"""Pruebas de scripts/encargo.py (la producción de un video por encargo) sobre el proyecto inventado de encargo_demo.py.

Cubre: EN1 (una cita que no está, un valor que la cita no dice, un cálculo, dos valores para lo mismo, un documento sin leer,
un documento que cambió), EN2 (un número o un año sin su dato en ESA escena, un número en letras, una contradicción sin
resolver, una pregunta que bloquea, fórmulas de redes, lo que no debe salir, la duración, los capítulos, el texto aprobado
que no cambia), la constancia del revisor y las versiones del guion (armar, enviar, ronda, lo que cambió, aprobar; con PDF sin RAPIDO=1). Cada caso cambia una sola cosa y comprueba que salta esa falla y no otra.

Uso: python3 scripts/pruebas/encargo.py [--sin-pdf]   (exit 0 ok · 1 falla)
"""
import contextlib
import copy
import io
import os
import shutil
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path[:0] = [os.path.join(RAIZ, "scripts"), os.path.join(RAIZ, "scripts", "pruebas")]
import comprados as CO  # noqa: E402
import encargo as EN  # noqa: E402
import encargo_demo as DEMO  # noqa: E402

FALLAS, N = [], 0


def ok(cond, que):
    global N
    N += 1
    if not cond:
        FALLAS.append(que)
        print("FALLA  " + que)


def correr(base, *args):
    s = io.StringIO()
    with contextlib.redirect_stdout(s), contextlib.redirect_stderr(s):
        rc = EN.main(["--dir", base, *args])
    return rc, s.getvalue()


def cambiado(x, fn):
    y = copy.deepcopy(x)
    fn(y)
    return y


def probar_ficha(E, F):
    ok(EN.revisar_ficha(E, F)[0] == [], "la ficha de la demo pasa EN1: %s" % EN.revisar_ficha(E, F)[0])

    def caso(que, trozo, fn, avisa=False):
        f, av = EN.revisar_ficha(E, cambiado(F, fn))
        r = av if avisa else f
        ok(any(trozo in x for x in r) and (avisa or len(f) == 1), f"EN1 {que}: {r}")
    d = lambda F, i: next(x for x in F["datos"] if x["id"] == i)   # noqa: E731
    caso("una cita que el documento no trae", "ahí no dice", lambda F: d(F, "d1").update(cita="recibe 90 kilogramos"))
    caso("un valor que la cita no dice", "la cita no dice 45", lambda F: d(F, "d1").update(valor=45))
    caso("un lugar que no existe", "no tiene «párrafo 99»", lambda F: d(F, "d1").update(donde="párrafo 99"))
    caso("dos valores para lo mismo sin declararlo", "valores distintos", lambda F: F.update(contradicciones=[]))
    caso("un documento sin leer", "falta leer", lambda F: F["leidos"].pop())
    caso("una contradicción sin resolver se avisa", "sin resolver", lambda F: None, avisa=True)
    caso("resolver sin decir quién", "`segun`", lambda F: F["contradicciones"][0].update(vale="d4"))
    caso("una provisional que no es de esa contradicción", "`provisional` es uno de sus datos", lambda F: F["contradicciones"][0].update(provisional="d1"))
    caso("la provisional se avisa con la contradicción", "mientras tanto, d5", lambda F: F["contradicciones"][0].update(provisional="d5"), avisa=True)
    caso("una pregunta con una sola opción", "dos o más textos", lambda F: F["preguntas"][0].update(opciones=["Una"]))
    caso("una pregunta de un tipo que no existe", "`tipo` es dato o concepto", lambda F: F["preguntas"][0].update(tipo="otra"))
    if any(x.get("calculo") for x in F["datos"]):
        caso("un cálculo que no da", "da 73, no 80", lambda F: d(F, "d11").update(valor=80))
        caso("un cálculo con algo que no es una cuenta", "solo lleva", lambda F: d(F, "d11").update(calculo="__import__('os')"))
    ok(EN.valor_en(35, "%", "el treinta y cinco por ciento") and EN.valor_en(1250, "", "1,250 hogares") and EN.valor_en(1.5, "millones de quetzales", "Q1.5 millones")
       and EN.valor_en(1500000, "quetzales", "Q1.5 millones") and not EN.valor_en(35, "%", "el 53 por ciento"), "el valor se reconoce con dígitos, en su escala y en letras")


def probar_guion(E, G, F):
    ok(EN.revisar_guion(E, G, F)[0] == [], "el guion de la demo pasa EN2: %s" % EN.revisar_guion(E, G, F)[0])

    def caso(que, trozo, fn, ficha=None, solo=True):
        f = EN.revisar_guion(E, cambiado(G, fn), cambiado(F, ficha) if ficha else F)[0]
        ok(any(trozo in x for x in f) and (not solo or len(f) == 1), f"EN2 {que}: {f}")

    def en(k, **campos):
        return lambda G: G["escenas"][k].update(campos)

    def pega(k, viejo, nuevo):
        return lambda G: G["escenas"][k].update(texto=G["escenas"][k]["texto"].replace(viejo, nuevo))
    caso("un número sin dato", "la voz dice 45", pega(1, "40", "45"))
    caso("un número respaldado, pero no en esa escena", "ninguno de sus datos", en(1, datos=["d1"]), solo=False)
    caso("un año sin dato", "2019", pega(0, "Este tanque", "Desde 2019 este tanque") if len(G["escenas"]) == 6 else pega(1, "Todo empieza", "En 2019 todo empieza"))
    caso("un número en letras", "escríbelo con dígitos", pega(1, "40", "cuarenta"))
    caso("un número en la pantalla", "la pantalla dice 7", en(1, en_pantalla="7 cubetas"))
    caso("un número chico en letras junto a su unidad", "«siete kilogramos»", pega(1, "40 kilogramos", "siete kilogramos"))
    centavos = [{"valor": 0.03, "unidad": "quetzales por metro cúbico"}, {"valor": 0.015, "unidad": "quetzales"}]
    ok(not EN.sin_sosten("tres centavos, o centavo y medio; son 3 centavos por un metro cúbico", centavos) and EN.sin_sosten("cuatro centavos", centavos) == ["«cuatro centavos»"],
       "EN2 los centavos se comprueban contra el dato en quetzales, con dígitos o con letras")
    caso("un dato en contradicción", "contradicción sin resolver", lambda G: G["escenas"][1]["datos"].append("d4"))
    caso("el que el cliente descartó", "el cliente confirmó d5", lambda G: G["escenas"][1]["datos"].append("d4"), lambda F: F["contradicciones"][0].update(vale="d5", segun="Persona de Ejemplo, 2026-12-17"))
    prov = lambda F: F["contradicciones"][0].update(provisional="d5")   # noqa: E731
    con_d5 = lambda G: G["escenas"][1]["datos"].append("d5")   # noqa: E731
    ok(EN.revisar_guion(E, cambiado(G, con_d5), cambiado(F, prov))[0] == [], "EN2 la cifra provisional de una contradicción se puede decir")
    caso("la otra cifra de una contradicción con provisional", "mientras el cliente contesta va d5", lambda G: G["escenas"][1]["datos"].append("d4"), prov)
    ok(len(EN.provisionales_abiertas(cambiado(G, con_d5), cambiado(F, prov))) == 1 and not EN.provisionales_abiertas(G, cambiado(F, prov))
       and not EN.provisionales_abiertas(cambiado(G, con_d5), cambiado(F, lambda F: F["contradicciones"][0].update(provisional="d5", vale="d5", segun="Persona de Ejemplo, 2026-12-17"))),
       "una provisional que el guion dice queda abierta hasta que el cliente contesta")
    dudas = EN.por_confirmar(E, cambiado(G, con_d5), cambiado(F, prov))
    ok(dudas[0]["clase"] == "Cifra" and dudas[0]["escenas"] == [2] and len(dudas[0]["opciones"]) == 2 and "El guion usa: El tanque es de 8" in dudas[0]["supone"]
       and [x["n"] for x in dudas] == list(range(1, len(dudas) + 1)), "por confirmar: la cifra en duda con sus dos opciones, la escena que toca y lo que el guion usa: %s" % dudas[:1])
    caso("un supuesto que nombra una escena que no existe", "una que no existe", lambda G: G.update(supuestos=(G.get("supuestos") or []) + [{"texto": "Algo", "escenas": [99]}]))
    caso("un dato que no está en la ficha", "no está en la ficha", lambda G: G["escenas"][1]["datos"].append("d99"))
    caso("la primera escena anuncia el video", "anuncia el video", lambda G: G["escenas"][0].update(texto="En este video: " + G["escenas"][0]["texto"]), solo=False)
    if len(G["escenas"]) == 6:   # la primera versión apunta a lo contratado; el margen de arriba es para las rondas del cliente
        largo = lambda G: G["escenas"][4].update(texto=G["escenas"][4]["texto"] + " Y eso, para una familia del campo, es comida y es dinero que se queda en la casa.")   # noqa: E731
        caso("una primera versión por encima de lo contratado", "el resto del margen es para los cambios del cliente", largo)
        E.V["envios"]["guion"] = [{"v": 1}]
        ok(EN.revisar_guion(E, cambiado(G, largo), F)[0] == [], "en una ronda vale el margen completo: %s" % EN.revisar_guion(E, cambiado(G, largo), F)[0])
        E.V["envios"].pop("guion")
    caso("una fórmula de redes", "es de redes", pega(2, "Adentro", "Sígueme. Adentro"))
    caso("lo que el cliente no quiere", "pidió que no salga", pega(2, "Adentro", "Sin precios, adentro"))
    caso("«en suma»", "está vetado", pega(2, "Adentro", "En suma, adentro"))
    caso("un número sin dato en la sinopsis", "la sinopsis, el mensaje o el cierre dicen 77", lambda G: G.update(sinopsis="Son 77 pasos."))
    caso("demasiado corto", "se contrataron", lambda G: G["escenas"].__setitem__(slice(2, 5 if len(G["escenas"]) == 6 else 8), []) or [e.update(n=k) for k, e in enumerate(G["escenas"], 1)], solo=False)
    caso("una sigla sin lectura", "no tiene lectura", pega(2, "Adentro", "En la XQZT, adentro"))
    ok(not EN.revisar_guion(E, cambiado(cambiado(G, pega(2, "Adentro", "En la XQZT, adentro")), lambda G: G["pronunciacion"].append({"texto": "XQZT", "lectura": "equis cu"})), F)[0], "EN2 con su lectura, la sigla pasa")
    if G.get("capitulos"):
        caso("un video largo sin capítulos", "va en capítulos", lambda G: [e.pop("capitulo") for e in G["escenas"]] and G.pop("capitulos"))
        caso("un capítulo de más de 165 s", "el capítulo 1 dura", lambda G: [e.update(capitulo=1) for e in G["escenas"][:14]], solo=False)
        caso("una pregunta que bloquea sin supuesto", "bloquea y no tiene respuesta", lambda G: G.update(supuestos=[]))
    h = EN.huella_guion(G)
    ok(h == EN.huella_guion(cambiado(G, lambda G: G["escenas"][0].update(datos=[]))) and h != EN.huella_guion(cambiado(G, pega(1, "40", "41"))), "la huella cambia con el texto y no con las citas")
    E.V["aprobado"]["guion"] = {"v": 1, "fecha": "2026-12-17", "huella": h}
    ok(EN.revisar_guion(E, G, F)[0] == [], "el guion aprobado, tal cual, pasa")
    caso("cambiar un guion aprobado", "ya está APROBADO", pega(2, "Adentro", "Allá adentro"))
    E.V["aprobado"].pop("guion")


def main():
    con_pdf = "--sin-pdf" not in sys.argv and os.environ.get("RAPIDO") != "1"
    import video3d as V3
    ok((EN.RITMO, EN.COLA_CORTE, EN.COLA_CIERRE) == (V3.RITMO_3D, V3.COLA_CORTE, V3.COLA_CIERRE), "los tiempos de encargo.py son los de video3d.py")
    tmp = tempfile.mkdtemp(prefix="encargo-")
    try:
        DEMO.armar(tmp)
        for n in (1, 2):
            v = ("biodigestor", "--video", str(n))
            ok(correr(tmp, "ficha", *v)[0] == 0 and correr(tmp, "guion", *v, "--check")[0] == 0, f"video {n}: la ficha y el guion pasan sus gates")
            E = EN.Encargo(tmp, "biodigestor", n)
            probar_ficha(E, E.ficha())
            probar_guion(E, E.guion(), E.ficha())
        ok(correr(tmp, "ficha", "biodigestor")[0] == 1, "con dos videos hay que decir cuál")
        # el revisor: vale solo para el texto que leyó
        E = EN.Encargo(tmp, "biodigestor", 1)
        rev = lambda **x: CO.escribir_json(E.ruta("revisor_guion.json"), dict({"fase": "guion", "huella": EN.huella_guion(E.guion()), "veredicto": "pasa", "faltas": []}, **x))   # noqa: E731
        r = ("revisado", "biodigestor", "--video", "1", "--fase", "guion")
        ok(correr(tmp, *r)[0] == 1, "sin la revisión no pasa")
        rev()
        ok(correr(tmp, *r)[0] == 0, "revisado y aprobado")
        rev(faltas=[{"gravedad": "bloquea"}])
        ok(correr(tmp, *r)[0] == 1, "una falta que bloquea manda sobre el veredicto")
        rev(huella="otra")
        ok(correr(tmp, *r)[0] == 1, "una revisión de otra versión no vale")
        # lo que el revisor bloquea llega solo al guionista; una mejora, cuando el usuario la marca
        dg = lambda: correr(tmp, "digesto", "biodigestor", "--video", "1", "--para", "guionista")[1]   # noqa: E731
        rev(veredicto="no pasa", faltas=[{"escena": 2, "gravedad": "bloquea", "que": "Dice más que su fuente"}, {"escena": 3, "gravedad": "mejora", "que": "Falta un respiro"}])
        ok("LO QUE PIDE EL REVISOR" in dg() and "Dice más que su fuente" in dg() and "Falta un respiro" not in dg(), "el digesto del guionista trae lo que bloqueó el revisor")
        ok(correr(tmp, *r, "--aplicar", "9")[0] == 1 and "Falta un respiro" not in dg(), "--aplicar niega un número de falta que no existe")
        rc, out = correr(tmp, *r, "--aplicar", "2")
        ok("2. E3 [mejora · APLICAR]" in out and "Falta un respiro" in dg(), "una mejora marcada con --aplicar también llega al guionista: " + out)
        rev(huella="otra", veredicto="no pasa", faltas=[{"escena": 2, "gravedad": "bloquea", "que": "Dice más que su fuente"}])
        ok("LO QUE PIDE EL REVISOR" not in dg(), "la revisión de otro texto no se le pasa al guionista")
        ok(EN.paginas_guion(E, E.guion(), E.ficha(), 1, "2026-12-17", [], alto=420).count('<section class="pagina') > EN.paginas_guion(E, E.guion(), E.ficha(), 1, "2026-12-17", []).count('<section class="pagina')
           and list(EN.ALTOS_HOJA) == sorted(EN.ALTOS_HOJA, reverse=True), "si una hoja se desborda, el guion se reparte otra vez con hojas más holgadas")
        DEMO.cli(tmp, "definir", "biodigestor", "direccion=Que abra con el problema de la leña")
        ok("DIRECCIÓN DEL GUION" in dg() and "Que abra con el problema de la leña" in dg(), "la dirección del guion que pidió quien encarga llega al guionista")
        muchas = dict(E.ficha(), preguntas=[{"id": f"p{k}", "tipo": "concepto", "pregunta": f"¿Pregunta de prueba número {k}?", "opciones": ["Sí", "No"], "bloquea": k == 11, "respuesta": None} for k in range(1, 12)])
        hm = EN.paginas_guion(E, dict(E.guion(), supuestos=[{"pregunta": "p11", "texto": "Vale en los dos casos."}]), muchas, 1, "2026-12-17", [])
        ok(hm.count('class="respuesta"') == EN.TOPE_DUDAS and hm.count('class="tabla cortas"') == 1 and hm.index("número 11?") < hm.index("número 1?") and "11 preguntas para usted" in hm,
           "con muchas preguntas van completas las prioritarias y hasta el tope; las demás, en una lista corta")
        # las versiones del guion: revisado → armado → enviado → ronda → v2 con lo que cambió → aprobado y bloqueado
        g1 = ("guion", "biodigestor", "--video", "1", "--fecha", "2026-12-17") + (() if con_pdf else ("--sin-pdf",))
        ok(correr(tmp, *g1)[0] == 1, "sin el visto bueno del revisor no se arma el guion para el cliente")
        rev()
        rc, out = correr(tmp, *g1)
        ok(rc == 0 and os.path.isfile(E.ruta("guion", "guion-v1.html")), "arma el guion v1: " + out)
        html = open(E.ruta("guion", "guion-v1.html"), encoding="utf-8").read()
        ok("manual.docx, párrafo 2" in html and "Cómo revisar este guion" in html and "D01" not in html and "https://" not in html and "contradicción" not in html, "el PDF cita los documentos por su nombre y no trae ids ni notas internas")
        ok(0 < html.index("Por confirmar con usted</h2>") < html.index(">Guion</h2>") and "¿Mostramos la cocina de una familia o una genérica?" in html
           and html.count('class="respuesta"') == 1 and "1 pregunta para usted" in html and 'class="por-confirmar"' not in html and "¿El tanque es de 6 o de 8" not in html,
           "el PDF abre con las preguntas para el cliente y dónde responder; una cifra en duda que es solo contexto no se le pregunta")
        Fp, Gp = E.ficha(), E.guion()
        Fp["contradicciones"][0]["provisional"] = "d5"
        Gp["escenas"][2]["datos"].append("d5")
        hp = EN.paginas_guion(E, Gp, Fp, 1, "2026-12-17", [])
        ok("¿El tanque es de 6 o de 8 metros cúbicos?" in hp and "manual.docx, párrafo 4" in hp and hp.count('class="caja"') == 2 and "Por confirmar · pregunta 1" in hp
           and "El guion usa: El tanque es de 8 metros cúbicos." in hp and "Prioritaria" in hp and "contradicción" not in hp, "la cifra provisional sale con sus dos opciones, su documento y la nota en su escena")
        ok(correr(tmp, "guion", "biodigestor", "--video", "2", "--sin-pdf")[0] == 1, "el video 2 todavía no va en guion")
        env = lambda *x: correr(tmp, "enviado", "biodigestor", "--video", "1", *x)   # noqa: E731
        if not con_pdf:
            open(E.ruta("guion", "guion-v1.pdf"), "w").write("x")
        ok(env("--que", "storyboard")[0] == 1 and env("--que", "guion", "--fecha", "2026-12-17")[0] == 0, "se anota el envío de lo que existe")
        av = lambda *x: DEMO.cli(tmp, "avanzar", "biodigestor", "--video", "1", "--fecha", "2026-12-18", *x)   # noqa: E731
        av("--ronda", "--nota", "Que diga corral de la casa")
        ok("Que diga corral de la casa" in correr(tmp, "digesto", "biodigestor", "--video", "1", "--para", "guionista")[1], "lo que pidió el cliente llega al guionista")
        ok("es el mismo texto" in correr(tmp, *g1)[1], "no se arma otra versión igual a la enviada")
        G = E.guion()
        G["escenas"][4]["texto"] = G["escenas"][4]["texto"].replace("Así, nada se tira.", "Así, no se tira nada.")
        CO.escribir_json(E.ruta("guion.json"), G)
        rev()
        E = EN.Encargo(tmp, "biodigestor", 1)
        rc, out = correr(tmp, *g1, "--sin-pdf")
        html = open(E.ruta("guion", "guion-v2.html"), encoding="utf-8").read()
        ok(rc == 0 and "Cambió la escena 5;" in html and html.count('class="nueva"') == 1, "la v2 marca solo lo que cambió: " + out)
        open(E.ruta("guion", "guion-v2.pdf"), "w").write("x")
        G["escenas"][0]["se_ve"] += " Es de mañana."
        CO.escribir_json(E.ruta("guion.json"), G)
        ok("cambió después de armar" in env("--que", "guion")[1], "no se anota como enviado un guion que cambió después de armarse")
        G["escenas"][0]["se_ve"] = G["escenas"][0]["se_ve"].replace(" Es de mañana.", "")
        CO.escribir_json(E.ruta("guion.json"), G)
        ok(env("--que", "guion", "--fecha", "2026-12-18")[0] == 0, "enviada la v2")
        av("--aprobar")
        E = EN.Encargo(tmp, "biodigestor", 1)
        ok(E.V["aprobado"]["guion"] == {"v": 2, "fecha": "2026-12-18", "huella": EN.huella_guion(G)}, "lo aprobado guarda la huella del texto")
        G["escenas"][4]["texto"] += " Nada."
        CO.escribir_json(E.ruta("guion.json"), G)
        ok("ya está APROBADO" in correr(tmp, "guion", "biodigestor", "--video", "1", "--check")[1], "el guion aprobado no cambia")
        CO.escribir_json(E.ruta("guion.json"), CO.leer_json(E.ruta("guion", "guion-v2.json"))["guion"])
        ok(correr(tmp, "guion", "biodigestor", "--video", "1", "--check")[0] == 0, "y se recupera de la versión aprobada")
        # los digestos: el material del cliente va avisado, y el guionista no ve lo que no puede usar como si valiera
        for para in ("documentalista", "guionista", "revisor"):
            rc, out = correr(tmp, "digesto", "biodigestor", "--video", "2", "--para", para)
            ok(rc == 0 and EN.AVISO_MATERIAL in out, f"digesto para {para}")
        ok("NO SE USA (contradicción sin resolver)" in out and "BLOQUEA" in out, "el digesto marca lo que no se puede usar y lo que falta contestar")
        # cómo se nombra un documento ante el cliente, el formato por definir y un documento que es solo de consulta
        ok(EN.nombre_doc({"archivo": "general/x_v3-final.pdf", "titulo": "Informe anual"}) == "Informe anual"
           and EN.nombre_doc({"archivo": "general/x.pdf", "titulo": "Informe anual", "propio": True}) == "Fuente pública: Informe anual" and EN.nombre_doc({"archivo": "general/x.pdf"}) == "x.pdf",
           "un documento se nombra por su título, y lo que agregamos nosotros va como fuente pública")
        _docs = {"D1": {"archivo": "general/x.pdf", "titulo": "Informe anual"}}
        ok(EN.origen_doc({"doc": "D1", "donde": "página 4"}, _docs) == "Informe anual, página 4" and EN.origen_doc({"doc": "D1", "donde": "líneas 151–175"}, _docs) == "Informe anual",
           "el lugar de una cita en una página bajada («líneas N–M») no se le enseña al cliente")
        E2 = EN.Encargo(tmp, "biodigestor", 2)
        E2.V["formatos"] = [CO.FORMATO_PENDIENTE]
        ok(any(x["pregunta"] == "¿En qué formato necesita este video?" and len(x["opciones"]) == 4 for x in EN.por_confirmar(E2, E2.guion(), E2.ficha())), "con el formato por definir, el PDF lo pregunta")
        F2 = E2.ficha()
        fuera = F2["leidos"][0]
        ok(any("falta leer " + fuera in x for x in EN.revisar_ficha(E2, dict(F2, leidos=F2["leidos"][1:]))[0]), "un documento sin leer falla EN1")
        DEMO.cli(tmp, "documentar", "biodigestor", "--consulta", fuera)
        E2 = EN.Encargo(tmp, "biodigestor", 2)
        ok(not any("falta leer" in x for x in EN.revisar_ficha(E2, dict(F2, leidos=F2["leidos"][1:]))[0])
           and "SOLO CONSULTA" in correr(tmp, "digesto", "biodigestor", "--video", "2", "--para", "documentalista")[1], "uno marcado de consulta no hay que leerlo entero")
        # un documento que cambia después de la ficha
        g = os.path.join(E.carpeta, "documentacion", "general", "notas-reunion.txt")
        open(g, "a", encoding="utf-8").write("Una línea más.\n")
        DEMO.cli(tmp, "documentar", "biodigestor")
        rc, out = correr(tmp, "ficha", "biodigestor", "--video", "1")
        ok("cambió desde la última ficha" in out, "un documento que cambió después de la ficha se avisa: " + out)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    if FALLAS:
        print(f"{len(FALLAS)} de {N} pruebas fallaron")
        return 1
    print(f"OK encargo: {N} pruebas")
    return 0


if __name__ == "__main__":
    sys.exit(main())
