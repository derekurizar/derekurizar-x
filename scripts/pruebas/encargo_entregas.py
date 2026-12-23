#!/usr/bin/env python3
"""Pruebas de scripts/encargo_entregas.py (lo que se le manda al cliente después del guion) sobre el proyecto de encargo_demo.py.

Cubre el storyboard: los tres momentos de una escena; que no se arma sin cuadros, con cuadros viejos, sin el revisor o sin la
muestra de voz; que nada del cliente queda en el catálogo 3D público; las versiones, lo que cambió y el envío. Los cuadros son
imágenes de prueba: el dibujo real lo cubren las pruebas del motor. Sin PDF con RAPIDO=1.

Uso: python3 scripts/pruebas/encargo_entregas.py [--sin-pdf]   (exit 0 ok · 1 falla)
"""
import contextlib
import io
import os
import shutil
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path[:0] = [os.path.join(RAIZ, "scripts"), os.path.join(RAIZ, "scripts", "pruebas")]
import comprados as CO  # noqa: E402
import encargo as EN  # noqa: E402
import encargo_demo as DEMO  # noqa: E402
import encargo_entregas as EE  # noqa: E402

FALLAS, N = [], 0


def ok(cond, que):
    global N
    N += 1
    if not cond:
        FALLAS.append(que)
        print("FALLA  " + que[:900])


def correr(base, *args):
    s = io.StringIO()
    with contextlib.redirect_stdout(s), contextlib.redirect_stderr(s):
        rc = EN.main(["--dir", base, *args])
    return rc, s.getvalue()


def negado(base, *args):
    try:
        DEMO.cli(base, *args)
    except SystemExit as e:
        return "NEGADO" in str(e)
    return False


def revisor(E, fase, **mas):
    CO.escribir_json(E.ruta(f"revisor_{fase}.json"), dict({"fase": fase, "huella": EN.huella_fase(E, fase), "veredicto": "pasa", "faltas": []}, **mas))


def aprobar_guion(tmp, n):
    E = EN.Encargo(tmp, "biodigestor", n)
    revisor(E, "guion")
    v = ["biodigestor", "--video", str(n)]
    rc, out = correr(tmp, "guion", *v, "--sin-pdf")
    if rc:
        raise SystemExit("FALLA no se armó el guion: " + out)
    open(E.ruta("guion", "guion-v1.pdf"), "w").write("x")
    correr(tmp, "enviado", *v, "--que", "guion", "--fecha", "2026-12-17")
    DEMO.cli(tmp, "avanzar", "biodigestor", "--video", str(n), "--aprobar", "--fecha", "2026-12-18")


def cuadros_de_prueba(E):
    """Lo que deja `encargo.py cuadros`, con una imagen lisa en vez del 3D."""
    d = E.ruta("storyboard", "cuadros")
    os.makedirs(d, exist_ok=True)
    fmts, ns = E.V["formatos"], [e["n"] for e in E.guion()["escenas"]]
    w, h = EE.LADOS[fmts[0]]
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", f"color=c=gray:s={w * 40}x{h * 40}", "-frames:v", "1", os.path.join(d, "final.jpg")], check=True)
    J = {"formato": fmts[0], "escenas": {str(n): [f"escena-{n:02d}-{i}.jpg" for i in (1, 2, 3)] for n in ns}, "otros": {}, "final": "final.jpg", "huella": EE.huella_3d(E)}
    for xs in J["escenas"].values():
        for x in xs:
            shutil.copy(os.path.join(d, "final.jpg"), os.path.join(d, x))
    CO.escribir_json(os.path.join(d, "cuadros.json"), J)


def main():
    con_pdf = "--sin-pdf" not in sys.argv and not os.environ.get("RAPIDO")
    # los tres momentos: empieza, termina antes de irse, y el principal cuando ya se lee todo
    maq = {"duracion_s": 30, "capa": {"titulares": [{"t": 12, "hasta": 19}], "cifras": [{"t": 14, "hasta": 19}]}, "marcas": []}
    a, b, c = EE.momentos(maq, 10, 20)
    ok(10 <= a < c < b <= 19.6 and c >= 14.7, f"los tres momentos: {a}, {b}, {c}")
    a, b, c = EE.momentos({"duracion_s": 30, "capa": {}, "marcas": []}, 10, 20)
    ok(a < c < b, "sin textos, el principal es el del medio")
    a, b, c = EE.momentos(maq, 10, 10.5)
    ok(10 <= min(a, b, c) and max(a, b, c) <= 10.5, "una escena muy corta no se sale de sí misma")
    tmp = tempfile.mkdtemp(prefix="entregas-")
    publico = tempfile.mkdtemp(prefix="publico-")
    try:
        DEMO.armar(tmp)
        v = ("biodigestor", "--video", "1")
        armar = lambda *x: correr(tmp, "storyboard", *v, "--fecha", "2026-12-20", *(() if con_pdf else ("--sin-pdf",)), *x)   # noqa: E731
        ok("no en «storyboard»" in armar()[1], "sin guion aprobado no hay storyboard")
        aprobar_guion(tmp, 1)
        ok("falta preparar el 3D" in armar()[1], "sin maqueta no hay storyboard")
        ok(correr(tmp, "maqueta", *v)[0] == 0, "se prepara el TRABAJO")
        E = EN.Encargo(tmp, "biodigestor", 1)
        T = EN.trabajos(E)[0][1]
        ok("todavía no tiene guion 3D" in armar()[1], "sin guion 3D no hay storyboard")
        CO.escribir_json(os.path.join(T, "guion.json"), DEMO.guion_3d(T))
        ok("faltan los cuadros" in armar()[1], "sin cuadros no hay storyboard")
        cuadros_de_prueba(E)
        ok("falta la revisión" in armar()[1], "sin el revisor no hay storyboard")
        rc, out = correr(tmp, "digesto", *v, "--para", "revisor")
        ok(rc == 0 and EE.huella_3d(E) in out and "hoja.jpg" in out, "el revisor recibe la huella y los cuadros")
        revisor(E, "storyboard")
        ok("falta la muestra de voz" in armar()[1], "sin la muestra de voz no hay storyboard")
        rc, out = armar("--sin-muestra")
        ruta = E.ruta("storyboard", "storyboard-v1.html")
        ok(rc == 0 and os.path.isfile(ruta) and os.path.getsize(E.ruta("storyboard", "muestra-musica-v1.mp3")) > 100_000, "arma el storyboard v1: " + out)
        html = open(ruta, encoding="utf-8").read()
        G = E.guion()
        ok(all(CO.esc(x["texto"]) in html for x in G["escenas"]) and "La muestra va en un mensaje aparte" in html, "cada escena lleva su voz aprobada")
        ok("https://" not in html and "Sígueme" not in html and "@Derek" not in html and "Cambió" not in html, "nada de redes ni enlaces, y la primera versión no marca cambios")
        open(E.ruta("storyboard", "muestra-voz.mp3"), "wb").write(b"x")
        ok(armar()[0] == 0 and "muestra-voz.mp3" in CO.leer_json(E.ruta("storyboard", "storyboard-v1.json"))["archivos"], "con la muestra de voz, va entre los adjuntos")
        env = lambda dia="20": correr(tmp, "enviado", *v, "--que", "storyboard", "--fecha", "2026-12-" + dia)   # noqa: E731
        if not con_pdf:
            open(E.ruta("storyboard", "storyboard-v1.pdf"), "w").write("x")
        ok(env()[0] == 0, "se anota el envío")
        ok("se ve igual que la v1" in armar()[1], "no se arma otra versión igual a la enviada")
        # una ronda: cambia lo que se ve en una escena
        DEMO.cli(tmp, "avanzar", *v, "--fecha", "2026-12-21", "--ronda", "--nota", "La cámara más cerca del tanque")
        g = CO.leer_json(os.path.join(T, "guion.json"))
        k = next(i for i, e in enumerate(g["escenas"]) if e["cliente"] == 3)
        g["escenas"][k]["camara"][0]["dist_m"] = 21
        CO.escribir_json(os.path.join(T, "guion.json"), g)
        ok("el 3D cambió después de sacar los cuadros" in armar()[1], "con cuadros viejos no hay storyboard")
        E = EN.Encargo(tmp, "biodigestor", 1)
        cuadros_de_prueba(E)
        ok("lo revisado es otra versión" in armar()[1], "la revisión de la versión anterior no vale")
        revisor(E, "storyboard", veredicto="corregir", faltas=[{"gravedad": "bloquea"}])
        ok("no lo dio por bueno" in armar()[1], "una falta que bloquea no pasa")
        revisor(E, "storyboard")
        rc, out = correr(tmp, "storyboard", *v, "--sin-pdf", "--fecha", "2026-12-21")
        html = open(E.ruta("storyboard", "storyboard-v2.html"), encoding="utf-8").read()
        ok(rc == 0 and "Cambió la escena 3;" in html and html.count("class=nueva") == 1, "la v2 marca solo la escena que cambió: " + out)
        open(E.ruta("storyboard", "storyboard-v2.pdf"), "w").write("x")
        g["escenas"][k]["camara"][0]["dist_m"] = 22
        CO.escribir_json(os.path.join(T, "guion.json"), g)
        ok("cambió después de armar" in env("21")[1], "no se anota como enviado un storyboard que cambió después de armarse")
        g["escenas"][k]["camara"][0]["dist_m"] = 21
        CO.escribir_json(os.path.join(T, "guion.json"), g)
        ok(env("21")[0] == 0, "enviada la v2")
        # el catálogo es público: el nombre del cliente ahí detiene todo
        EE.CATALOGO, previo = (publico,), EE.CATALOGO
        with open(os.path.join(publico, "tanque.json"), "w", encoding="utf-8") as f:
            f.write('{"titulo": "El tanque de la Cooperativa El Ejemplo"}')
        ok(EE.fugas(E) and "catálogo 3D es público" in correr(tmp, "cuadros", *v)[1], "el nombre del cliente en el catálogo público detiene los cuadros")
        with open(os.path.join(publico, "tanque.json"), "w", encoding="utf-8") as f:
            f.write('{"titulo": "Un tanque de geomembrana"}')
        ok(not EE.fugas(E), "un módulo genérico no es una fuga")
        EE.CATALOGO = previo
        # aprobar exige el pago
        ok(negado(tmp, "avanzar", *v, "--aprobar", "--fecha", "2026-12-22"), "sin el pago del storyboard no se aprueba")
        DEMO.cli(tmp, "avanzar", *v, "--pago", "storyboard", "--fecha", "2026-12-22")
        DEMO.cli(tmp, "avanzar", *v, "--aprobar", "--fecha", "2026-12-22")
        E = EN.Encargo(tmp, "biodigestor", 1)
        ok(E.V["fase"] == "video" and E.V["aprobado"]["storyboard"]["v"] == 2 and E.V["aprobado"]["storyboard"]["huella"] == EE.huella_3d(E), "lo aprobado guarda la huella de lo que se ve")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
        shutil.rmtree(publico, ignore_errors=True)
    if FALLAS:
        print(f"{len(FALLAS)} de {N} pruebas fallaron")
        return 1
    print(f"OK entregas: {N} pruebas")
    return 0


if __name__ == "__main__":
    sys.exit(main())
