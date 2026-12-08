#!/usr/bin/env python3
"""Pruebas sin red, voz ni render de /noticia-express-historia (scripts/express_historia.py): la maqueta pasa el gate y
cada regla propia (XH1–XH5) y cada NX del texto (NX3, NX4, NX6, NX9) tiene su negativo; los tipos de la mesa no entran al
3D; las horas tienen respaldo; la mesa ve los hechos de la noticia y NX6 corre sobre el plano. El hecho de la maqueta
(sesiones/_fixture_express_historia) es SINTÉTICO. Salida: 0 ok · 1 falla."""
import copy
import json
import os
import shutil
import subprocess
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
os.environ["EXPRESS_AHORA"] = "2026-03-10T15:30"
import express as NX  # noqa: E402
import mesa_nucleo as NU  # noqa: E402

SEMILLA = os.path.join(RAIZ, "sesiones", "_fixture_express_historia")
BASE = os.path.join(RAIZ, "sesiones", "_prueba_express_historia")
T = os.path.join(BASE, "trabajo")
XH = os.path.join(RAIZ, "scripts", "express_historia.py")
FALLAS = []


def ok(cond, que):
    print(("ok    " if cond else "FALLA ") + que)
    if not cond:
        FALLAS.append(que)


def correr(*args):
    r = subprocess.run([sys.executable, XH] + list(args), capture_output=True, text=True, cwd=RAIZ)
    return r.returncode, r.stdout + r.stderr


def leer(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def escribir(p, obj):
    with open(p, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)


def gate(g):
    """guion --check sobre un guion dado → (código, [las FALLA])."""
    escribir(os.path.join(T, "guion.json"), g)
    rc, out = correr("guion", T, "--check")
    return rc, [x[6:] for x in out.splitlines() if x.startswith("FALLA ")]


def negativo(G, cambio, codigo, trozo, que):
    g = copy.deepcopy(G)
    cambio(g)
    rc, f = gate(g)
    ok(rc == 1 and any(x.startswith(codigo) and trozo in x for x in f), "%s: %s" % (codigo, que) + ("" if rc == 1 else " (pasó)") +
       ("" if any(x.startswith(codigo) for x in f) else " · fallas: %s" % f[:3]))


def main():
    shutil.rmtree(BASE, ignore_errors=True)
    os.makedirs(BASE)
    rc, out = correr("preparar", "junta-directiva-congreso", "--tema", "El Congreso de Guatemala eligió a su Junta Directiva",
                     "--musica-tema", "politica", "--semilla", SEMILLA, "--trabajo", T, "--fixture")
    st = leer(os.path.join(T, "video.json")) if rc == 0 else {}
    ok(rc == 0 and st.get("tipo") == "express_historia" and st.get("modo") == "express" and st.get("realizacion") == "mesa"
       and st.get("duracion") == "express_historia", "preparar: video.json de la mesa (tipo, modo express, realizacion mesa): %s" % out[-200:])
    rc, out = correr("preparar", "Con Mayúsculas", "--tema", "x", "--musica-tema", "politica", "--trabajo", T)
    ok(rc == 2, "preparar: un slug con mayúsculas o espacios es uso incorrecto (2)")

    # ---------- los datos: los tipos de la mesa, las horas, los hechos ----------
    f, _, _ = NX.revisar_evento(T)
    ok(not f, "la maqueta (tipo «politica») pasa NX1–NX6 en la mesa: %s" % f[:2])
    t3 = os.path.join(BASE, "tresd")
    shutil.copytree(T, t3, ignore=shutil.ignore_patterns("video.json", "audio", "salida", "clips*", "segs*", "revision"))
    escribir(os.path.join(t3, "video3d.json"), {"modo": "express"})
    f, _, _ = NX.revisar_evento(t3)
    ok(any(x.startswith("NX1 evento.tipo") for x in f), "NX1: «politica» no es un tipo del 3D (sin plantilla no hay mundo)")
    datos = {c["id"]: c for c in leer(os.path.join(T, "base", "datos.json"))["cifras"]}
    ok({"nx-c01", "nx-c02", "hora-1500-h", "hora-1120-h", "hora-1120-m"} <= set(datos) and datos["hora-1500-h"]["valor"] == 15,
       "datos --sumar: las cifras verificadas y las horas (el hecho y el corte) quedan con respaldo: %s" % sorted(datos))
    V = leer(os.path.join(T, "verificacion_nx.json"))
    V2 = copy.deepcopy(V)
    V2["cifras"].append(dict(V["cifras"][0], id="nx-c09", estado="en_disputa", valor=95))
    escribir(os.path.join(BASE, "v2.json"), V2)
    rc, out = correr("datos", T, "--sumar", os.path.join(BASE, "v2.json"), "--refrescar")
    ok(rc == 0 and "nx-c09" not in {c["id"] for c in leer(os.path.join(T, "base", "datos.json"))["cifras"]},
       "datos --sumar: una cifra en disputa no entra (lo que no se sostiene no se dice)")
    rc, out = correr("fotos", T, "--check")
    ok(rc == 0 and "CUADRO 0" in out, "fotos --check: la foto de referencia con su crédito puede abrir el cuadro 0")
    H = NU.hechos_serie({"base": os.path.relpath(T, RAIZ)})
    ok({"nx-h01", "nx-c02"} <= set(H) and H["nx-h01"].get("fuentes"), "la mesa ve los hechos y las cifras de la noticia (mesa_nucleo.hechos_express)")
    ok(NU.hechos_serie({"base": os.path.relpath(BASE, RAIZ)}) == {}, "sin evento.json, un TRABAJO sin cronología no tiene hechos")

    # ---------- el guion: pasa y cada regla tiene su negativo ----------
    G = leer(os.path.join(SEMILLA, "guion.json"))
    rc, f = gate(G)
    ok(rc == 0, "el guion de la maqueta pasa guion --check (V, R, F, XH, NX): %s" % f[:3])

    negativo(G, lambda g: g.update(escenas=g["escenas"][:3]), "XH1", "escenas", "menos de 4 escenas")
    negativo(G, lambda g: g.update(promesa={"texto": "Y el dato cambia todo", "en": 1, "pago": 5}), "XH1", "promesa", "una noticia no promete")
    negativo(G, lambda g: g["escenas"][0].update(hechos=["nx-h02"]), "XH1", "hecho central", "el gancho ancla qué pasó")
    negativo(G, lambda g: g["cierre"].update(resumen=["uno", "dos"]), "XH1", "resumen", "el cierre es una sola pantalla")
    negativo(G, lambda g: g["escenas"][0].update(visual="cifra", visual_datos={}), "XH2", "abre con una foto", "el cuadro 0 sin foto")
    negativo(G, lambda g: g["escenas"][0]["visual_datos"].update(foto="nx-f09"), "XH2", "no está", "una foto que no está en el TRABAJO")
    negativo(G, lambda g: g["escenas"][1].pop("hechos"), "XH3", "no ancla nada", "una escena sin anclas")
    negativo(G, lambda g: g["escenas"][1].update(hechos=["nx-h77"]), "XH3", "nx-h77", "un id que nadie verificó")
    negativo(G, lambda g: g.update(aviso="Preliminar · datos a las 15:00 del martes 10 de marzo de 2026"), "XH4", "rótulo", "un rótulo que no cabe")
    negativo(G, lambda g: g.update(anuncio={"marca": "ejemplo"}), "XH5", "anuncio", "una noticia express con anuncio")
    negativo(G, lambda g: g.pop("aviso"), "NX3", "aviso", "un dato preliminar sin su rótulo")
    negativo(G, lambda g: g.update(corte_dice="hasta hace un rato"), "NX3", "corte_dice", "la voz no dice la hora de corte")
    negativo(G, lambda g: g["escenas"][2]["cifra"].update(fuente="AGN"), "NX3", "preliminar", "la fuente de la cifra preliminar sin su hora")
    negativo(G, lambda g: g["escenas"][3].update(texto="Pero el cambio no es inmediato: la nueva directiva asume en enero, con el siguiente periodo de sesiones."),
             "NX4", "nx-h03", "una sola fuente no oficial sin atribuir")
    negativo(G, lambda g: g["escenas"][4].update(texto="Por eso, hasta la toma de posesión, la directiva actual, esos corruptos, fija todavía la agenda del pleno."),
             "NX6", "corruptos", "califica de culpable sin sentencia")
    negativo(G, lambda g: g["caption"].update(tiktok="El Congreso de Guatemala eligió a su nueva Junta Directiva con 92 votos. #Guatemala #Congreso"),
             "NX9", "tiktok", "un caption sin la hora de corte")
    negativo(G, lambda g: g.update(escenas=g["escenas"][:4]), "V4", "duración", "menos de 42 s estimados (NX7 lo mide V4)")

    # una foto sin marca de qué es (ni del hecho ni de referencia) no abre el video
    fi = os.path.join(T, "fotos", "nx-f01.json")
    ficha = leer(fi)
    escribir(fi, dict(ficha, referencia=False, muestra=None))
    rc, f = gate(G)
    ok(rc == 1 and any(x.startswith("XH2") and "no puede abrir" in x for x in f), "XH2: una foto que no dice qué es no abre el cuadro 0")
    rc, out = correr("fotos", T, "--check")
    ok(rc == 1 and "XH2" in out, "fotos --check falla sin una foto para el cuadro 0")
    escribir(fi, ficha)

    # ---------- la parada: 5 ganchos sobre el mismo cuadro 0 y 5 cierres ----------
    gate(G)
    rc, out = correr("ganchos", T, "--check")
    ok(rc == 0, "ganchos --check: los 5 candidatos de la maqueta pasan (sin promesa sugerida): %s" % [x for x in out.splitlines() if x.startswith("FALLA")][:2])
    Gn = leer(os.path.join(T, "ganchos.json"))
    Gn2 = copy.deepcopy(Gn)
    Gn2["candidatos"][1].update(visual="cifra", visual_datos={})
    escribir(os.path.join(T, "ganchos.json"), Gn2)
    rc, out = correr("ganchos", T, "--check")
    ok(rc == 1 and "XH2" in out, "ganchos --check: un candidato que no abre con la foto falla (XH2)")
    escribir(os.path.join(T, "ganchos.json"), Gn)
    rc, out = correr("ganchos", T, "--usar", "g4")
    g = leer(os.path.join(T, "guion.json"))
    ok(rc == 0 and g["escenas"][0]["texto"] == Gn["candidatos"][3]["texto"] and g["gancho"]["id"] == "g4" and g["escenas"][0]["hechos"] == ["nx-h01"],
       "ganchos --usar: el elegido pasa a la escena 1 con sus anclas")
    rc, out = correr("guion", T, "--check")
    ok(rc == 0, "con otro gancho de la lista el guion sigue pasando: %s" % out[-200:])
    rc, out = correr("cierres", T, "--check")
    ok(rc == 0, "cierres --check: los 5 cierres de la maqueta pasan F1–F9: %s" % [x for x in out.splitlines() if x.startswith("FALLA")][:2])

    # ---------- el crítico prueba un arreglo antes de escribirlo (en una copia) y `aplicar` lo deshace si el gate lo rechaza ----------
    escribir(os.path.join(T, "ganchos.json"), Gn)   # sin elegido: el guion vuelve a ser el de la maqueta (g1)
    rc, f = gate(G)
    ok(rc == 0, "de vuelta al guion de la maqueta: %s" % f[:2])
    bueno = '[{"escena": 2, "texto": "La sesión del pleno terminó antes del mediodía, y solo la planilla ganadora alcanzó los votos que hacían falta ese día."}]'
    malo = '[{"escena": 4, "texto": "Pero el cambio no es inmediato: la nueva directiva asume en enero, con el siguiente periodo de sesiones del Congreso."}]'
    rc, out = correr("probar", T, "--cambios", bueno)
    ok(rc == 0 and leer(os.path.join(T, "guion.json")) == G, "probar: un arreglo que pasa el gate se prueba en una copia (el TRABAJO no cambia)")
    rc, out = correr("probar", T, "--cambios", malo)
    ok(rc == 1 and "NX4" in out, "probar: quitar la atribución de una sola fuente lo rechaza el gate del flujo (NX4)")
    rc, out = correr("aplicar", T, "--cambios", malo)
    ok(rc == 1 and leer(os.path.join(T, "guion.json")) == G, "aplicar: si el gate lo rechaza, el guion queda como estaba")
    rc, out = correr("aplicar", T, "--cambios", bueno)
    ok(rc == 0 and "RETORNO" in out and leer(os.path.join(T, "guion.json"))["escenas"][1]["texto"].endswith("ese día."), "aplicar: el arreglo que pasa queda en el guion")

    # ---------- NX6 sobre lo que la mesa escribe en pantalla ----------
    ok(any("NX6" in x for x in NX.sensibles(T, [("mesa 1 golpe 1 (recorte)", "Capturan a los asesinos del caso", None)])),
       "express.sensibles: un texto del plano que llama culpable a alguien falla NX6")
    ok(not NX.sensibles(T, [("mesa 1 golpe 1 (cifra)", "92 votos", None)]), "express.sensibles: un texto neutro pasa")

    shutil.rmtree(BASE, ignore_errors=True)
    print("\n%d falla(s)" % len(FALLAS))
    return 1 if FALLAS else 0


if __name__ == "__main__":
    sys.exit(main())
