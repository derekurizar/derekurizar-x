#!/usr/bin/env python3
"""Pruebas del modo encargo del motor 3D (scripts/encargo3d.py, `encargo.py maqueta`) sobre el proyecto inventado de encargo_demo.py.

Cubre: la maqueta solo empieza con el guion aprobado y sin cambios; un TRABAJO por capítulo; EN3 (la voz aprobada, palabra por
palabra; lo que se lee; la frase de cierre; una escena sin `cliente`); la capa sin nada de redes y con la tarjeta del cliente;
un capítulo que no es el último no cierra; los formatos contratados; que un encargo nunca se entrega a videos3d/ ni a memoria/; y
que una maqueta sin `encargo` conserva sus reglas de siempre. Sin renders.

Uso: python3 scripts/pruebas/encargo3d.py   (exit 0 ok · 1 falla)
"""
import argparse
import contextlib
import copy
import io
import json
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
import maqueta3d as M3  # noqa: E402
import producir as PD  # noqa: E402
import video3d as V3  # noqa: E402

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


def aprobar(tmp, n):
    """El revisor en verde, la versión armada y enviada, y el sí del cliente."""
    E = EN.Encargo(tmp, "biodigestor", n)
    CO.escribir_json(E.ruta("revisor_guion.json"), {"huella": EN.huella_guion(E.guion()), "veredicto": "pasa", "faltas": []})
    v = ["biodigestor", "--video", str(n)]
    rc, out = correr(tmp, "guion", *v, "--sin-pdf")
    if rc:
        raise SystemExit("FALLA no se armó el guion: " + out)
    open(E.ruta("guion", "guion-v1.pdf"), "w").write("x")
    J = E.ruta("guion", "guion-v1.json")
    CO.escribir_json(J, dict(CO.leer_json(J), archivos=["guion-v1.pdf"]))
    correr(tmp, "enviado", *v, "--que", "guion", "--fecha", "2026-12-17")
    DEMO.cli(tmp, "avanzar", "biodigestor", "--video", str(n), "--aprobar", "--fecha", "2026-12-18")


def main():
    tmp = tempfile.mkdtemp(prefix="encargo3d-")
    try:
        DEMO.armar(tmp)
        v1 = ("maqueta", "biodigestor", "--video", "1")
        ok(correr(tmp, *v1)[0] == 1, "sin guion aprobado no hay maqueta")
        aprobar(tmp, 1)
        rc, out = correr(tmp, *v1)
        E = EN.Encargo(tmp, "biodigestor", 1)
        TS = EN.trabajos(E)
        ok(rc == 0 and len(TS) == 1, "un video de 60 s es un solo TRABAJO: " + out)
        T, st = TS[0][1], TS[0][2]
        ok(EN3.es(st) and st["encargo"]["ultimo"] and st["encargo"]["formatos"] == ["16:9"], "el TRABAJO nace en modo encargo")
        ok(EN3.contraste(st["encargo"]["marca"]["acento"], json.load(open(os.path.join(RAIZ, "design", "tokens.json")))["noche"]["paletas"][st["paleta"]]["fondo"]) >= 4, "el color del cliente se lee sobre el fondo")
        # EN4: dos o tres propuestas de animación por escena, de tipos distintos, sin cifras nuevas y con una recomendada
        PR = {"escenas": DEMO.propuestas(T, tres=(2,))}

        def en4(cambio):
            P = json.loads(json.dumps(PR))
            cambio(P["escenas"])
            return " ".join(EN3.revisar_propuestas(P, st)[0])
        fallas, avisos = EN3.revisar_propuestas(PR, st)
        ok(not fallas and len(avisos) == 1 and "Recorrido por la maqueta" in avisos[0], "EN4 pasa y avisa cuando muchas escenas seguidas usan el mismo tipo: %s %s" % (fallas, avisos))
        P2 = json.loads(json.dumps(PR))
        P2["escenas"][0]["propuestas"][1]["se_ve"] = "El patio en miniatura visto desde el otro lado, con lo que nombra la voz en primer plano."
        f2, a2 = EN3.revisar_propuestas(P2, st)
        ok(not f2 and any("casi con las mismas palabras" in x and "escena %s" % P2["escenas"][0]["cliente"] in x for x in a2), "EN4 avisa cuando dos propuestas de una escena son la misma imagen: %s" % a2)
        import contextlib, io
        s_ = io.StringIO()
        with contextlib.redirect_stdout(s_):
            EN3.hoja_propuestas(st, T, PR, avisos)
        hoja = s_.getvalue()
        ok(all(k in hoja for k in ("PR1", "PR7", "voz aprobada", "RECOMENDADA", "Lo que cuesta construir")) and hoja.count("## Escena") == len(PR["escenas"]),
           "la hoja de las propuestas trae lo aprobado, cada propuesta, qué mirar y lo que cuesta")
        ok("van 2 o 3 propuestas" in en4(lambda e: e[0]["propuestas"].pop()), "EN4: una sola propuesta no es una elección")
        ok("del mismo tipo" in en4(lambda e: e[0]["propuestas"][1].update(tipo="recorrido")), "EN4: dos propuestas del mismo tipo no son dos opciones")
        ok("no está en videos-comprados/animaciones.json" in en4(lambda e: e[0]["propuestas"][1].update(tipo="holograma")), "EN4: el tipo sale de la lista cerrada")
        ok("no agrega cifras" in en4(lambda e: e[1]["propuestas"][0].update(se_ve="Un tanque de 300 litros.")) and not en4(lambda e: e[1]["propuestas"][0].update(se_ve="Los 40 kilogramos caen a la pila.")),
           "EN4: una propuesta no trae un número que la escena no dice")
        ok("`recomendada` es una de" in en4(lambda e: e[0].update(recomendada="D")) and "`elegida`" in en4(lambda e: e[0].update(elegida="C")), "EN4: la recomendada y la elegida son propuestas de esa escena")
        ok("caben" in en4(lambda e: e[0]["propuestas"][0].update(se_mueve="x" * 200)) and "`paso` falta" in en4(lambda e: e[0].update(paso="")) and "`encuadre`" in en4(lambda e: e[0]["propuestas"][0].update(encuadre="cenital")),
           "EN4: cada texto cabe en su ficha, y la escena dice su encuadre y su paso a la siguiente")
        ok("una entrada por escena aprobada" in en4(lambda e: e.pop()), "EN4: ninguna escena aprobada se queda sin propuestas")
        ok(EN3.elegida(dict(PR["escenas"][1], elegida="C"))["tipo"] == "esquema" and EN3.elegida(PR["escenas"][1])["id"] == "A", "se construye la que eligió el cliente y, si no ha elegido, la recomendada")
        r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "encargo3d.py"), "propuestas", T], capture_output=True, text=True)
        ok(r.returncode == 0 and "OK EN4" in r.stdout, "el gate EN4 es un comando: " + r.stdout + r.stderr)
        with contextlib.redirect_stdout(io.StringIO()) as buf:
            EN3.digesto_propuestas(st, T)
        ok("Lo que se construye en cada escena" in buf.getvalue() and "escena 2 · A (`recorrido`" in buf.getvalue(), "con propuestas, el director lee qué se construye")
        os.remove(os.path.join(T, "propuestas.json"))
        with contextlib.redirect_stdout(io.StringIO()) as buf:
            EN3.digesto_propuestas(st, T)
        ok("ANTES de direccion.json" in buf.getvalue() and "`mapa` · Mapa que se enciende" in buf.getvalue(), "sin propuestas, el director lee su contrato y los tipos")
        # EN3 y las reglas que no rigen
        g = DEMO.guion_3d(T)

        def rev(cambio=None, st2=None):
            h = copy.deepcopy(g)
            if cambio:
                cambio(h)
            return V3.revisar_guion(h, st2 or st, T)
        f, av, loc = rev()
        ok(not f, "el guion de prueba pasa: " + " | ".join(f))
        ok(not any(x.startswith(("G3D2", "R17", "V5 ", "V19", "ROTACI")) for x in f + av), "las reglas de redes no aparecen")
        ok(V3.revisar_guion(copy.deepcopy(g), dict(st, modo=None), T)[0], "el MISMO guion, sin modo encargo, sí choca con las reglas de redes")

        def caso(cambio, texto, que):
            f = rev(cambio)[0]
            ok(any(texto in x for x in f), que + ": " + " | ".join(f))
        caso(lambda h: h["escenas"][2].update(texto=h["escenas"][2]["texto"].replace("bien mezclados", "muy mezclados")), "la voz no es la aprobada", "cambiar una palabra aprobada falla")
        caso(lambda h: h["escenas"].pop(5), "escena 5 del cliente", "quitar una escena aprobada falla")
        caso(lambda h: h["escenas"][3].pop("titular"), "aprobó que se lee «30 días sin aire»", "lo que el cliente aprobó que se lee, se lee")
        caso(lambda h: h["escenas"][1].pop("cliente"), "no dicen de qué escena", "una toma sin su escena del cliente falla")
        caso(lambda h: h["escenas"][-1].update(final="Otra frase"), "el cierre dice", "la frase final es la aprobada")
        caso(lambda h: h.update(handle="@alguien"), "no lleva `handle`", "sin handle")
        caso(lambda h: h["escenas"][4]["titular"].update(texto="9 horas de cocina al día"), "9", "una cifra que no está en su documentación falla")
        # la capa
        m = V3.construir(T, g, loc, real=False)[0]
        C = m["capa"]
        ok(not any(C.get(k) for k in ("seguir", "handle", "progreso")) and C["subs"] is False, "la capa no trae «Sígueme», handle, barra ni subtítulos quemados")
        ok(C["cierre"]["marca"]["nombre"] == "Cooperativa El Ejemplo" and "redes" not in C["cierre"], "el cierre es la tarjeta del cliente")
        ok(m["duracion_s"] - C["cierre"]["t"] >= 3, "la tarjeta final dura 3 s o más")
        ok(EN3.formatos_m(m) == ["16:9"] and EN3.formatos_m({}) == ["9:16", "4:5"], "«ambos» son los formatos del cliente, y los de siempre sin encargo")
        ff = M3.revisar_m(copy.deepcopy(m), EN3.formatos_m(m))[0]
        ok(not ff, "la maqueta pasa los gates M3D en 16:9: " + " | ".join(ff))
        for fmt in EN3.FORMATOS:
            x = copy.deepcopy(m)
            x["encargo"]["formatos"] = [fmt]
            ok(not [y for y in M3.revisar_m(x, [fmt])[0] if y.startswith("M3D7")], "la capa del cliente vale en " + fmt)
        x = copy.deepcopy(m)
        x["capa"]["handle"] = "@alguien"
        ok(any("un encargo no lleva" in y for y in M3.revisar_m(x, ["16:9"])[0]), "M3D7 rechaza un handle en un encargo")
        x = copy.deepcopy(m)
        x.pop("encargo")
        ok(any("M3D7" in y for y in M3.revisar_m(x, ["9:16", "4:5"])[0]), "sin `encargo`, M3D7 exige lo de siempre")
        # nunca a las redes
        CO.escribir_json(os.path.join(T, "guion.json"), g)
        s = io.StringIO()
        with contextlib.redirect_stdout(s), contextlib.redirect_stderr(s):
            rc = V3.cmd_entregar(argparse.Namespace(trabajo=T, salida=None, sin_4x5=False, conservar_intermedios=False))
        ok(rc == 1 and "video de cliente" in s.getvalue() and "encargo.py" in (PD.no_se_entrega("3d", st, T) or ""), "un encargo no se entrega a videos3d/ ni a memoria/")
        # el texto aprobado manda también aquí
        G = E.guion()
        G["escenas"][0]["texto"] += " Nada."
        CO.escribir_json(E.ruta("guion.json"), G)
        ok("ya no es el que aprobó" in correr(tmp, *v1)[1], "con el guion cambiado no se vuelve a preparar")
        # dos capítulos
        aprobar(tmp, 2)
        rc, out = correr(tmp, "maqueta", "biodigestor", "--video", "2")
        TS = EN.trabajos(EN.Encargo(tmp, "biodigestor", 2))
        ok(rc == 0 and [t[2]["encargo"]["ultimo"] for t in TS] == [False, True], "4 min son dos TRABAJOS y solo el último cierra: " + out)
        maq = {"capa": {"cierre": {"t": 5}, "titulares": []}, "duracion_s": 10}
        ok("cierre" not in EN3.capa(maq, TS[0][2], {"off": 4, "fin_voz": 3}, 10)["capa"], "el primer capítulo no lleva tarjeta final")
        ok(out.count('"trabajo"') == 2 and '"formatos": ["9:16"]' in out, "maqueta imprime los args del Workflow, uno por capítulo: " + out)
        # el digesto: lo aprobado, sin lo de redes; el capítulo 2 sabe qué estilo y mundos usó el 1
        CO.escribir_json(os.path.join(TS[0][1], "guion.json"), {"estilo": {"id": "plano"}, "mundos": {"finca": {}}, "escenas": []})
        for para in (["director", "--modo", "guion"], ["critico"]):
            d = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "video3d.py"), "digesto", TS[1][1], "--para", *para], capture_output=True, text=True)
            ok(d.returncode == 0 and all(x["texto"] in d.stdout for x in TS[1][2]["encargo"]["escenas"]), "el digesto trae la voz aprobada (%s): %s" % (para[0], d.stderr[-300:]))
            ok(not any(x in d.stdout for x in ("Rotación del gancho", "Rendimiento real", "caption.tiktok")), "y nada de redes (%s)" % para[0])
            ok(("El capítulo 1 ya está hecho: estilo `plano`, mundos `finca`" in d.stdout) == (para[0] == "director"), "el director del capítulo 2 sigue al 1 (%s)" % para[0])
        ok(sum(len(t[2]["encargo"]["escenas"]) for t in TS) == len(EN.Encargo(tmp, "biodigestor", 2).guion()["escenas"]), "los capítulos reparten todas las escenas")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    if FALLAS:
        print(f"{len(FALLAS)} de {N} pruebas fallaron")
        return 1
    print(f"OK encargo3d: {N} pruebas")
    return 0


if __name__ == "__main__":
    sys.exit(main())
