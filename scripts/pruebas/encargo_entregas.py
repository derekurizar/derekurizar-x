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
import encargo3d as EN3  # noqa: E402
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


def el_ensayo():
    """El ensayo: una copia donde el guion ya revisado cuenta como aprobado. El proyecto del cliente no cambia y en la copia no se
    anotan pagos, aprobaciones ni envíos. De paso, las hojas nuevas del storyboard: propuestas, vistazo, muestrario y `elegir`."""
    tmp = tempfile.mkdtemp(prefix="ensayo-")
    try:
        DEMO.armar(tmp)
        ok("no entra" in cli_falla(tmp, "ensayo", "biodigestor"), "sin un guion revisado no hay qué ensayar")
        E = EN.Encargo(tmp, "biodigestor", 1)
        revisor(E, "guion")
        antes = open(os.path.join(E.carpeta, "proyecto.json"), encoding="utf-8").read()
        out = cli_falla(tmp, "ensayo", "biodigestor", "--fecha", "2026-12-19")
        v = ("biodigestor-ensayo", "--video", "1")
        X = EN.Encargo(tmp, "biodigestor-ensayo", 1)
        ok("video 1" in out and X.V["fase"] == "storyboard" and X.V["aprobado"]["guion"]["huella"] == EN.huella_guion(E.guion()) and X.P["ensayo"]["de"] == E.P["id"],
           "en el ensayo el guion revisado cuenta como aprobado: " + out)
        ok(EN.Encargo(tmp, "biodigestor-ensayo", 2).V["fase"] != "storyboard" and "no entra · video 2" in out, "el video sin guion revisado no entra al ensayo")
        ok(open(os.path.join(E.carpeta, "proyecto.json"), encoding="utf-8").read() == antes, "el proyecto del cliente no cambia")
        ok(all(negado(tmp, "avanzar", *v, *x) for x in (("--pago", "storyboard"), ("--aprobar",))) and "NEGADO" in cli_falla(tmp, "ensayo", "biodigestor-ensayo"),
           "en un ensayo no se anotan pagos ni aprobaciones, y no se ensaya un ensayo")
        ok("ENSAYO" in DEMO.cli(tmp, "estado", "biodigestor-ensayo") and "ENSAYO" not in DEMO.cli(tmp, "estado", "biodigestor"), "el tablero dice cuál es el ensayo")
        ok("--musica-alt" in correr(tmp, "maqueta", *v, "--musica-alt", "no-existe")[1], "una alternativa de música que no está en el catálogo se niega")
        ok(correr(tmp, "maqueta", *v, "--musica-alt", "cacao-1,cielo-1")[0] == 0 and EN.trabajos(X)[0][1] == EN.carpeta_trabajo(E, 1, 1) and "ensayo" not in os.path.basename(EN.trabajos(X)[0][1]),
           "el ensayo trabaja sobre los TRABAJOs del proyecto: lo construido sirve después")
        T = EN.trabajos(X)[0][1]
        CO.escribir_json(os.path.join(T, "guion.json"), DEMO.guion_3d(T))
        os.remove(os.path.join(T, "propuestas.json"))
        ok("propuestas de animación" in correr(tmp, "cuadros", *v)[1], "sin propuestas no hay cuadros ni storyboard")
        PR = DEMO.propuestas(T, tres=(2,))
        cuadros_de_prueba(X)
        revisor(X, "storyboard")
        rc, out = correr(tmp, "digesto", *v, "--para", "revisor")
        ok(rc == 0 and "propuesta A (Recorrido por la maqueta" in out and "las otras: B Vista por dentro" in out, "el revisor lee la propuesta de cada escena")
        rc, out = correr(tmp, "storyboard", *v, "--sin-muestra", "--sin-pdf", "--fecha", "2026-12-20")
        html = open(X.ruta("storyboard", "storyboard-v1.html"), encoding="utf-8").read() if rc == 0 else ""
        G = X.guion()
        ok(rc == 0 and html.count(CO.SELLO_ENSAYO) > len(G["escenas"]) and "todavía sin aprobar" in html, "el storyboard de un ensayo va sellado en cada hoja: " + out)
        ok(html.count('class="escena-hoja"') == len(G["escenas"]) == html.count('class="prop rec"') and html.count('class="prop"') == len(G["escenas"]) + 1
           and html.count('class="caja"') == 2 * len(G["escenas"]) + 1 + 3 and html.count("Comentarios de esta escena") == len(G["escenas"]),
           "una hoja por escena, con sus propuestas, una casilla por propuesta y dónde comentar")
        ok("El video de un vistazo" in html and html.count('class="mini"') == len(G["escenas"]) and "Recorrido por la maqueta (%d)" % len(G["escenas"]) in html, "el vistazo trae todas las escenas con su tipo")
        ok("Los tipos de animación" in html and html.count('class="tipo-m"') == 3 and "muestrario/corte.jpg" in html, "el muestrario trae solo los tipos que se proponen")
        ok(("Dato por confirmar" in html) == bool(EE.abiertas_por_escena(X, G)), "la escena que depende de una pregunta abierta va marcada")
        ok("muestra-musica-v1-C.mp3" in html and "(recomendada)" in html and os.path.isfile(X.ruta("storyboard", "muestra-musica-v1-B.mp3"))
           and len(CO.leer_json(X.ruta("storyboard", "storyboard-v1.json"))["archivos"]) == 4, "con alternativas de música, el cliente oye las tres y marca una")
        ok("colores de su marca" not in html and "colores de su marca" in EE.PROVISIONAL_COLOR, "con el color del cliente no se pregunta por los colores")
        ok(EE.tambien_se_lee(EN.trabajos(X)).get(1, ([], []))[0] and "rótulos: " in html and "Tanque" in html.split("rótulos: ")[1][:80], "la hoja lista también los rótulos que el 3D escribe y el cliente no aprobó como texto")
        RO = EE.tambien_se_lee(EN.trabajos(X))
        ok(all(len(ve + fu) == len(set(ve + fu)) for ve, fu in RO.values()) and not any(EN3.norm(t) == EN3.norm(e.get("en_pantalla")) for e in G["escenas"] for t in RO.get(e["n"], ([], []))[0]),
           "cada rótulo extra va una vez por escena y sin repetir lo que el cliente ya aprobó que se lee")
        nums = __import__("re").findall(r'<h2 class="h1"><span class="num">(\d+)</span>', html)
        ok(nums == [str(k) for k in range(1, len(nums) + 1)] and len(nums) >= 4, "los títulos numerados del storyboard no saltan (las hojas de escena no gastan número): %s" % nums)
        ab = EE.abiertas_por_escena(X, G)
        ok(all(f"pregunta {q} del guion" in html for qs in ab.values() for q, _t in qs), "la nota de una escena dice cuál pregunta sigue abierta")
        # el mismo cuadro en dos o tres estilos: entra a la primera hoja con su casilla, y solo si es de esta versión del 3D
        ok("uno o dos" in correr(tmp, "estilos", *v, "--estilos", "acuarela")[1] and "ya es el estilo" in correr(tmp, "estilos", *v, "--estilos", "dia")[1]
           and "no está entre las escenas" in correr(tmp, "estilos", *v, "--estilos", "plano", "--escena", "99")[1], "`estilos` pide estilos que existan, distintos del que ya lleva la escena")
        de = X.ruta("storyboard", "estilos")
        os.makedirs(de, exist_ok=True)
        for k in ("dia", "contorno"):
            shutil.copy(X.ruta("storyboard", "cuadros", "final.jpg"), os.path.join(de, k + ".jpg"))
        hu = CO.leer_json(X.ruta("storyboard", "cuadros", "cuadros.json"))["huella"]
        CO.escribir_json(os.path.join(de, "estilos.json"), {"escena": 1, "t": 3.0, "actual": "dia", "estilos": ["dia", "contorno"], "formato": X.V["formatos"][0], "huella": hu})
        rc, out = correr(tmp, "storyboard", *v, "--sin-muestra", "--sin-pdf", "--fecha", "2026-12-20")
        h3 = open(X.ruta("storyboard", "storyboard-v1.html"), encoding="utf-8").read()
        ok(rc == 0 and 'class="decide estilos"' in h3 and h3.count('class="estilo-m"') == 2 and "Ilustración a tinta" in h3 and "(el de este storyboard)" in h3 and "en dos estilos" in h3
           and h3.index("El estilo") < h3.index("Los colores") < h3.index("La voz y la música") < h3.index("Cómo revisar"), "la comparación de estilos va en la primera hoja, con una casilla por estilo: " + out)
        CO.escribir_json(os.path.join(de, "estilos.json"), {"escena": 1, "t": 3.0, "actual": "dia", "estilos": ["dia", "contorno"], "formato": X.V["formatos"][0], "huella": "otra"})
        rc, out = correr(tmp, "storyboard", *v, "--sin-muestra", "--sin-pdf", "--fecha", "2026-12-20")
        ok(rc == 0 and "AVISO la comparación de estilos es de otra versión" in out and 'class="decide estilos"' not in open(X.ruta("storyboard", "storyboard-v1.html"), encoding="utf-8").read(),
           "una comparación de estilos de otra versión del 3D no entra y se avisa")
        shutil.rmtree(de)
        # sin color del cliente, la paleta elegida se conserva al repetir `maqueta`
        P0 = CO.leer_json(os.path.join(X.carpeta, "proyecto.json"))
        CO.escribir_json(os.path.join(X.carpeta, "proyecto.json"), dict(P0, marca=dict(P0.get("marca") or {}, primario="")))
        correr(tmp, "maqueta", *v, "--paleta", "cielo")
        correr(tmp, "maqueta", *v)
        ok(EN.trabajos(EN.Encargo(tmp, "biodigestor-ensayo", 1))[0][2]["paleta"] == "cielo", "repetir `maqueta` no devuelve la paleta de la casa")
        CO.escribir_json(os.path.join(X.carpeta, "proyecto.json"), P0)
        correr(tmp, "maqueta", *v)
        # un avance: solo algunos capítulos, para mirarlo por dentro; no es una versión ni se puede enviar
        J = CO.leer_json(X.ruta("storyboard", "cuadros", "cuadros.json"))
        CO.escribir_json(X.ruta("storyboard", "cuadros", "cuadros.json"), dict(J, capitulos=[1]))
        rc, out = correr(tmp, "storyboard", *v, "--sin-pdf")
        av = X.ruta("storyboard", "avance", "avance-c1.html")
        ok(rc == 0 and os.path.isfile(av) and EE.SELLO_AVANCE in open(av, encoding="utf-8").read() and "../cuadros/escena-01-3.jpg" in open(av, encoding="utf-8").read()
           and not os.path.isfile(X.ruta("storyboard", "storyboard-v2.html")), "con cuadros de solo algunos capítulos sale un avance sellado, no una versión: " + out)
        ok("este video tiene los capítulos" in correr(tmp, "cuadros", *v, "--capitulo", "7")[1], "un avance pide capítulos que existan")
        CO.escribir_json(X.ruta("storyboard", "cuadros", "cuadros.json"), J)
        # el cliente marca otra propuesta
        ok(correr(tmp, "elegir", *v, "9=B")[0] != 0 and correr(tmp, "elegir", *v, "2=D")[0] != 0 and correr(tmp, "elegir", *v, "1=C")[0] != 0
           and CO.leer_json(os.path.join(T, "propuestas.json"))["escenas"] == PR, "una elección que no existe no toca nada")
        rc, out = correr(tmp, "elegir", *v, "1=A", "2=C")
        P2 = CO.leer_json(os.path.join(T, "propuestas.json"))["escenas"]
        ok(rc == 0 and [x.get("elegida") for x in P2[:3]] == ["A", "C", None] and '"desde": "ronda"' in out and "Escena 2: el cliente eligió la propuesta C (Esquema con piezas" in out
           and "Escena 1" not in out, "`elegir` anota la propuesta del cliente y pide rehacer solo lo que cambia: " + out)
        ok("el 3D cambió después de sacar los cuadros" in correr(tmp, "storyboard", *v, "--sin-muestra", "--sin-pdf")[1], "con otra propuesta elegida, los cuadros y la revisión son de otra versión")
        # repetir el ensayo trae el guion de hoy y conserva lo ensayado
        out = cli_falla(tmp, "ensayo", "biodigestor", "--fecha", "2026-12-21")
        ok("se actualizó" in str(EN.Encargo(tmp, "biodigestor-ensayo", 1).P["historial"][-1]) and os.path.isfile(X.ruta("storyboard", "storyboard-v1.html")), "repetir el ensayo conserva lo ya ensayado: " + out)
        # una ronda ensayada: el envío es simulado, la ronda se anota en la copia y la versión que sigue marca lo que cambió
        X = EN.Encargo(tmp, "biodigestor-ensayo", 1)
        cuadros_de_prueba(X)
        revisor(X, "storyboard")
        correr(tmp, "storyboard", *v, "--sin-muestra", "--sin-pdf", "--fecha", "2026-12-21")
        open(X.ruta("storyboard", "storyboard-v1.pdf"), "wb").close()   # --sin-pdf: el archivo que `enviado` comprueba
        rc, out = correr(tmp, "enviado", *v, "--que", "storyboard", "--fecha", "2026-12-21")
        X = EN.Encargo(tmp, "biodigestor-ensayo", 1)
        ok(rc == 0 and "simulado" in out and X.V["envios"]["storyboard"][-1].get("ensayo") is True and "simulado" in str(X.P["historial"][-1])
           and not (EN.Encargo(tmp, "biodigestor", 1).V.get("envios") or {}).get("storyboard"), "en un ensayo `enviado` es simulado y no toca el proyecto del cliente: " + out)
        ok("ronda 1" in cli_falla(tmp, "avanzar", *v, "--ronda", "--nota", "que el tanque sea verde", "--fecha", "2026-12-22")
           and all(negado(tmp, "avanzar", *v, *x) for x in (("--pago", "storyboard"), ("--aprobar",))), "con el envío simulado se ensaya una ronda; pagar y aprobar siguen negados")
        correr(tmp, "elegir", *v, "3=B")
        g3 = CO.leer_json(os.path.join(T, "guion.json"))   # lo que haría la ronda del Workflow: la escena 3 se reconstruye
        next(e for e in g3["escenas"] if e["cliente"] == 3)["camara"] = [{"t": 0, "mira": "tanque", "dist_m": 31}]
        CO.escribir_json(os.path.join(T, "guion.json"), g3)
        X = EN.Encargo(tmp, "biodigestor-ensayo", 1)
        cuadros_de_prueba(X)
        revisor(X, "storyboard")
        rc, out = correr(tmp, "storyboard", *v, "--sin-muestra", "--sin-pdf", "--fecha", "2026-12-22")
        h2 = open(X.ruta("storyboard", "storyboard-v2.html"), encoding="utf-8").read() if rc == 0 else ""
        ok(rc == 0 and "Qué cambió desde la versión 1" in h2 and h2.count('class="nueva"') >= 1 and CO.SELLO_ENSAYO in h2, "la versión 2 del ensayo marca lo que cambió con la ronda: " + out)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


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
    # los tres momentos: empieza, a la mitad, y cómo queda (lo último en que se lee todo)
    maq = {"duracion_s": 30, "capa": {"titulares": [{"t": 12, "hasta": 19}], "cifras": [{"t": 14, "hasta": 19}]}, "marcas": []}
    a, b, c = EE.momentos(maq, 10, 20)
    ok(10 <= a < b < c <= 18.7 and c >= 18 and b < 14.7, f"los tres momentos: empieza, a la mitad y cómo queda, con todo lo que se lee todavía a la vista: {a}, {b}, {c}")
    a, b, c = EE.momentos({"duracion_s": 30, "capa": {}, "marcas": []}, 10, 20)
    ok(a < b < c == 19.5, "sin textos, la escena queda como termina")
    a, b, c = EE.momentos({"duracion_s": 30, "capa": {"titulares": [{"t": 10, "hasta": 13}]}, "marcas": []}, 10, 20)
    ok(c <= 12.7 and b == 19.5, "si lo que se lee se va pronto, el cuadro grande lo conserva y el otro es el final")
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
        ok(rc == 0 and "Cambió la escena 3;" in html and html.count('class="nueva"') == 1, "la v2 marca solo la escena que cambió: " + out)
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
        el_ensayo()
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
