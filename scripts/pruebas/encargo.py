#!/usr/bin/env python3
"""Pruebas de scripts/encargo.py (la producción de un video por encargo) sobre el proyecto inventado de encargo_demo.py.

Cubre: EN1 (una cita que no está, un valor que la cita no dice, un cálculo, dos valores para lo mismo, un documento sin leer,
un documento que cambió), EN2 (un número o un año sin su dato en ESA escena, un número en letras, una contradicción sin
resolver, una pregunta que bloquea, fórmulas de redes, lo que no debe salir, la duración, los capítulos, el texto aprobado
que no cambia) y la constancia del revisor. Cada caso cambia una sola cosa y comprueba que salta esa falla y no otra.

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
    caso("un dato en contradicción", "contradicción sin resolver", lambda G: G["escenas"][1]["datos"].append("d4"))
    caso("el que el cliente descartó", "el cliente confirmó d5", lambda G: G["escenas"][1]["datos"].append("d4"), lambda F: F["contradicciones"][0].update(vale="d5", segun="Persona de Ejemplo, 2026-12-17"))
    caso("un dato que no está en la ficha", "no está en la ficha", lambda G: G["escenas"][1]["datos"].append("d99"))
    caso("una fórmula de redes", "es de redes", pega(2, "Adentro", "Sígueme. Adentro"))
    caso("lo que el cliente no quiere", "pidió que no salga", pega(2, "Adentro", "Sin precios, adentro"))
    caso("«en suma»", "está vetado", pega(2, "Adentro", "En suma, adentro"))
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
        # los digestos: el material del cliente va avisado, y el guionista no ve lo que no puede usar como si valiera
        for para in ("documentalista", "guionista", "revisor"):
            rc, out = correr(tmp, "digesto", "biodigestor", "--video", "2", "--para", para)
            ok(rc == 0 and EN.AVISO_MATERIAL in out, f"digesto para {para}")
        ok("NO SE USA (contradicción sin resolver)" in out and "BLOQUEA" in out, "el digesto marca lo que no se puede usar y lo que falta contestar")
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
