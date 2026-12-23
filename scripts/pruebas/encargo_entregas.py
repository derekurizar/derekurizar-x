#!/usr/bin/env python3
"""Pruebas de scripts/encargo_entregas.py (lo que se le manda al cliente después del guion) sobre el proyecto de encargo_demo.py.

Cubre el storyboard: los tres momentos de una escena; que no se arma sin cuadros, con cuadros viejos, sin el revisor o sin la
muestra de voz; que nada del cliente queda en el catálogo 3D público; las versiones, lo que cambió y el envío. Los cuadros son
imágenes de prueba: el dibujo real lo cubren las pruebas del motor. Sin PDF con RAPIDO=1.

Y el video, sobre un render de prueba de pocos segundos: no hay revisión con la voz de prueba, sin producir o con algo cambiado
después; la marca de agua está del primer al último cuadro; no se envía sin el revisor; no hay final sin el último pago ni si el
render ya no es el aprobado; la imagen del final es, cuadro por cuadro, la del render; dos capítulos se unen sin correrse; la garantía.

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


def render_de_prueba(E, T, s=3.0, color="testsrc2", falsa=False):
    """Lo que dejan `render` y `montar`, con una imagen de prueba y un tono a −14 LUFS; y el estado de `producir` al día."""
    import producir as PD
    import video as VD
    import video3d as V3
    os.makedirs(os.path.join(T, "segs"), exist_ok=True)
    os.makedirs(os.path.join(T, "audio"), exist_ok=True)
    wav = os.path.join(T, "segs", "mezcla_final.wav")
    crudo = wav[:-4] + "_0.wav"
    VD.ff("-f", "lavfi", "-i", f"sine=f=440:r=48000:d={s}", "-ac", "2", crudo)
    VD.ff("-i", crudo, "-af", f"volume={VD.LUFS - VD.medir(crudo)['input_i']:.2f}dB", "-ar", "48000", wav)
    for f in E.V["formatos"]:
        mudo = EE.piezas(T, f)[0]
        os.makedirs(os.path.dirname(mudo), exist_ok=True)
        w, h = V3.FORMATOS[f][2]
        VD.ff("-f", "lavfi", "-i", f"{color}=s={w}x{h}:r=30:d={s}", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", mudo)
    cred = os.path.join(T, "audio", "creditos.json")
    if falsa and os.path.isfile(cred):
        os.remove(cred)
    elif not falsa:
        CO.escribir_json(cred, {"total": 900})
    H = PD.huellas("3d", T)
    CO.escribir_json(os.path.join(T, PD.ESTADO), {"pasos": {p: {"ok": True, "huellas": H} for p in ("tiempos", "escuchar", "render", "montar", "revisar")}})


def firma(video):
    """La huella de todos los cuadros, ya decodificados."""
    return subprocess.run(["ffmpeg", "-v", "error", "-i", video, "-map", "0:v", "-f", "md5", "-"], capture_output=True, text=True).stdout.strip()


def mp4(E):
    d = E.ruta("final")
    return [x for x in os.listdir(d) if x.endswith(".mp4")] if os.path.isdir(d) else []


def distancia(a, b, t):
    """PSNR entre los dos videos en el segundo t (inf = iguales)."""
    out = subprocess.run(["ffmpeg", "-hide_banner", "-ss", str(t), "-i", a, "-ss", str(t), "-i", b, "-lavfi", "psnr", "-frames:v", "1", "-f", "null", "-"], capture_output=True, text=True).stderr
    return float(out.split("average:")[1].split()[0])


def el_video(tmp, v):
    """De la fase video al cierre, con el video 1 (16:9)."""
    E = EN.Encargo(tmp, "biodigestor", 1)
    T = EN.trabajos(E)[0][1]
    rev = lambda *x: correr(tmp, "revision", *v, "--fecha", "2026-12-23", *x)   # noqa: E731
    fin = lambda *x: correr(tmp, "final", *v, "--fecha", "2026-12-24", *x)   # noqa: E731
    env = lambda que, dia="23": correr(tmp, "enviado", *v, "--que", que, "--fecha", "2026-12-" + dia)   # noqa: E731
    av = lambda dia, *x: DEMO.cli(tmp, "avanzar", *v, "--fecha", "2026-12-" + dia, *x)   # noqa: E731
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "video3d.py"), "guion", T, "--check", "--breve"], capture_output=True, text=True)
    ok(r.returncode == 0, "el guion 3D pasa: " + r.stdout[-300:])
    render_de_prueba(E, T, falsa=True)
    ok("no tiene la voz grabada" in rev()[1], "sin la voz grabada no hay revisión")
    rc, out = rev("--sin-voz")
    ok(rc == 0 and "voz de prueba" in env("revision")[1], "con la voz de prueba se ve, pero no se envía: " + out)
    render_de_prueba(E, T)
    g = open(os.path.join(T, "guion.json"), encoding="utf-8").read()
    open(os.path.join(T, "guion.json"), "a", encoding="utf-8").write("\n")
    ok("cambió algo desde entonces" in rev()[1], "un guion 3D que cambió después del render no se manda")
    open(os.path.join(T, "guion.json"), "w", encoding="utf-8").write(g)
    rc, out = rev()
    J = CO.leer_json(E.ruta("revision", "revision-v1.json"))
    video, mudo = E.ruta("revision", J["archivos"][0]), EE.piezas(T, "16:9")[0]
    ok(rc == 0 and not J.get("prueba") and not J["distintas_del_storyboard"], "arma la revisión: " + out)
    ok("pasa del 10 %" in out, "avisa si no dura lo contratado")
    ds = [distancia(video, mudo, t) for t in (0, 1.5, 2.9)]
    ok(all(d < 30 for d in ds), f"la marca de agua está al principio, en medio y al final: {ds}")
    ok("falta la revisión" in env("revision")[1], "sin el revisor no se anota el envío")
    rc, out = correr(tmp, "digesto", *v, "--para", "revisor")
    ok(EE.huella_video(E) in out and "LADO A LADO" in out, "el revisor recibe el video y su huella")
    revisor(E, "video")
    ok(env("revision")[0] == 0, "se anota el envío de la revisión")
    ok("es el mismo video que la v1" in rev()[1], "no se arma otra revisión igual")
    ok("no en «entrega»" in fin()[1] and not mp4(E), "no hay final antes de aprobar")
    ok(negado(tmp, "avanzar", *v, "--aprobar", "--fecha", "2026-12-24"), "sin el último pago no se aprueba")
    av("24", "--pago", "final")
    av("24", "--aprobar")
    E = EN.Encargo(tmp, "biodigestor", 1)
    P = CO.leer_json(os.path.join(E.carpeta, "proyecto.json"))
    sin = CO.leer_json(os.path.join(E.carpeta, "proyecto.json"))
    sin["videos"][0]["pagos"]["final"] = None
    CO.escribir_json(os.path.join(E.carpeta, "proyecto.json"), sin)
    ok("no hay final sin el último pago" in fin()[1] and not mp4(E), "sin el último pago no hay final, aunque la fase lo permita")
    CO.escribir_json(os.path.join(E.carpeta, "proyecto.json"), P)
    render_de_prueba(E, T, color="testsrc")
    ok("ya no es el que aprobó" in fin()[1], "otro render no es el aprobado")
    render_de_prueba(E, T)
    ok("todavía no hay archivos finales" in cli_falla(tmp, "avanzar", *v, "--aprobar", "--fecha", "2026-12-24"), "no se cierra sin los archivos finales")
    rc, out = fin()
    F = CO.leer_json(E.ruta("final", "final-v1.json"))
    video = E.ruta("final", F["archivos"][0])
    ok(rc == 0 and F["archivos"] == ["como-funciona_16x9.mp4", "como-funciona.srt"], "arma el final: " + out)
    ok(firma(video) == firma(mudo) != "", "la imagen del final es, cuadro por cuadro, la del render que aprobó el cliente")
    ok("Este tanque convierte" in open(E.ruta("final", "como-funciona.srt"), encoding="utf-8").read(), "el .srt trae la voz")
    ok(env("final", "24")[0] == 0, "se anota el envío del final")
    av("24", "--aprobar")
    ok("--correccion" in fin("--correccion", "")[1] or "no en «entrega»" in fin()[1], "en la garantía, solo con una corrección")
    render_de_prueba(E, T, color="testsrc")
    rc, out = fin("--correccion", "Un corte de sonido")
    ok(rc == 0 and os.path.isfile(E.ruta("final", "como-funciona-v2_16x9.mp4")) and env("final", "24")[0] == 0, "la corrección en garantía es otra versión: " + out)


def cli_falla(base, *args):
    try:
        return DEMO.cli(base, *args)
    except SystemExit as e:
        return str(e)


def dos_capitulos(tmp):
    """El video 2 (9:16, dos capítulos): se unen en uno, cada voz en su sitio."""
    aprobar_guion(tmp, 2)
    correr(tmp, "maqueta", "biodigestor", "--video", "2")
    E = EN.Encargo(tmp, "biodigestor", 2)
    TS = EN.trabajos(E)
    ok(len(TS) == 2, "un video de 4 min son dos TRABAJOs")
    for (_k, T, _st), color, s in zip(TS, ("testsrc2", "testsrc"), (2.0, 1.5)):
        render_de_prueba(E, T, s, color)
    out = os.path.join(tmp, "unido.mp4")
    total, ini = EE.exportar(TS, "9:16", out, os.path.join(tmp, "_u"))
    ok(abs(total - 3.5) < 0.05 and abs(ini[1] - 2.0) < 0.05, f"los capítulos se suman: {total} {ini}")
    n = subprocess.run(["ffprobe", "-v", "error", "-count_packets", "-select_streams", "v", "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", out], capture_output=True, text=True).stdout.strip().strip(",")
    ok(n == "105", "no se pierde ni se repite un cuadro al unirlos: " + n)
    m = os.path.join(tmp, "marca.png")
    ok(os.path.getsize(EE.marca_de_agua(E, "9:16", 1, m)) > 5000 and not os.path.exists(m[:-4] + ".html"), "la marca de agua en vertical")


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
        el_video(tmp, v)
        dos_capitulos(tmp)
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
