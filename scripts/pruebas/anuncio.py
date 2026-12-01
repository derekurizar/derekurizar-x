#!/usr/bin/env python3
"""Pruebas de scripts/anuncio.py (la pausa de anuncio y el mensaje del cierre), sin render.

Cubre: dónde cae (45–55 %, nunca tras el gancho, junto al pago ni antes del cierre; --tras), quién puede llevarlo (≥ 60 s;
nunca /sabias ni /noticia-express), la ficha de marca (AD5–AD6, con negativos), las plantillas (campos, entradas, cuenta),
inyectar y quitar sobre un trabajo de mesa (guarda la versión sin anuncio, un solo anuncio, AD1–AD8, el techo de Shorts),
el pedido del usuario (AD7), la barra y los tiempos de /video-3d, el caption con publicidad, que `producir` no rehaga
`tiempos` por la voz del anuncio, y que el cierre de la mesa y el de la maqueta 3D lleven el mensaje.

Uso: python3 scripts/pruebas/anuncio.py   (exit 0 ok · 1 falla)
"""
import json
import os
import shutil
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import anuncio as AN  # noqa: E402
import producir as PR  # noqa: E402

FALLAS, N = [], 0


def ok(cond, que):
    global N
    N += 1
    if not cond:
        FALLAS.append(que)
        print("FALLA  " + que)


def escenas(durs, pago=None):
    es = [{"n": k + 1, "tipo": "gancho" if k == 0 else "cierre" if k == len(durs) - 1 else "foto", "dur": d, "acto": 1 + k // 4, "palabras": []}
          for k, d in enumerate(durs)]
    return {"transicion_s": 0.3, "pago": {"n": pago}, "escenas": es, "total_s": 0}


def trabajo(base, nombre, durs, st=None, pago=None):
    t = os.path.join(base, nombre)
    os.makedirs(os.path.join(t, "audio"))
    os.makedirs(os.path.join(t, "salida"))
    open(os.path.join(t, "salida", "video.mp4"), "w").write("limpio")
    json.dump(escenas(durs, pago), open(os.path.join(t, "escenas.json"), "w"))
    json.dump(dict({"realizacion": "mesa", "tipo": "historia", "slug": nombre, "paleta": "atitlan"}, **(st or {})), open(os.path.join(t, "video.json"), "w"))
    return t


def main():
    base = tempfile.mkdtemp(prefix="anuncio_")
    marcas0 = AN.MARCAS_DIR
    try:
        # --- dónde cae
        E = escenas([5, 15, 15, 15, 15, 15, 15, 15, 12])
        i, fr = AN.colocar(E)
        ok(i is not None and 0.45 <= fr <= 0.55, "colocar: cae entre el 45 y el 55 %% (cayó en %s)" % fr)
        i2, _ = AN.colocar(escenas([5, 15, 15, 15, 15, 15, 15, 15, 12], pago=E["escenas"][i]["n"]))
        ok(i2 != i, "colocar: nunca junto al pago")
        ok(AN.colocar(E, "e1")[0] is None, "colocar --tras: nunca tras el gancho")
        ok(AN.colocar(E, "e8")[0] is None, "colocar --tras: nunca antes del cierre")
        ok(AN.colocar(E, "e3")[0] == 2, "colocar --tras: la escena que pide el usuario")
        ok(AN.colocar(escenas([5, 100, 20, 10]))[0] is None, "colocar: sin corte a la mitad, pide --tras")
        # --- quién puede
        ok(AN.elegible({"tipo": "historia"}, 59) is not None, "AD8: nunca en un video de menos de 60 s")
        ok(AN.elegible({"tipo": "historia"}, 120) is None, "AD8: un video de 2 min sí")
        ok(AN.elegible({"tipo": "sabias"}, 120) is not None, "AD8: /sabias nunca")
        ok(AN.elegible({"tipo": "video3d", "modo": "express"}, 120) is not None, "AD8: /noticia-express nunca")
        # --- la ficha de marca
        ok(AN.revisar_marca("ejemplo") == [], "la marca de ejemplo pasa AD5–AD6: %s" % AN.revisar_marca("ejemplo"))
        ok(AN.revisar_marca("no-existe") != [], "AD5: una marca sin ficha no pasa")
        AN.MARCAS_DIR = os.path.join(base, "marcas")
        for mid, cambio, cod in (("larga", {"frase": " ".join(["palabra"] * 13)}, "AD5"), ("enlace", {"donde": "https://ejemplo.com"}, "AD6"),
                                 ("largo", {"duracion_s": 14}, "AD2"), ("logo", {"logo": "no-esta.png"}, "AD6"), ("voz", {"voz": {"texto": "Llama al 5555"}}, "AD5")):
            os.makedirs(os.path.join(AN.MARCAS_DIR, mid))
            json.dump(dict({"id": mid, "nombre": "Marca", "frase": "Una frase corta.", "donde": "Zona uno", "plantilla": "mesa"}, **cambio),
                      open(os.path.join(AN.MARCAS_DIR, mid, "marca.json"), "w"))
            ok(any(x.startswith(cod) for x in AN.revisar_marca(mid)), "%s: la ficha «%s» falla" % (cod, mid))
        AN.MARCAS_DIR = marcas0
        # --- las plantillas
        P = AN.plantillas()
        ok(AN.plantilla_defecto() == "mesa" and AN.plantilla_defecto(True) == "libre", "la plantilla por defecto es «mesa» (y «libre» sin anunciante)")
        for pid in P:
            A = AN.anuncio_de("libre" if P[pid]["para"] == "libre" else "ejemplo", pid)
            h, n, seg = AN.html_de(A, "x", "assets/logo.svg")
            ok("{{" not in h and n >= 2 and seg == round(A["dur"]) and h.count('id="x-s') == seg, "plantilla %s: campos, entradas y cuenta" % pid)
            ok(A["rotulo"] in h and (A["libre"] or "Espacio pagado por" in h), "AD4 plantilla %s: rótulo y pagador a la vista" % pid)
            ok(not AN.PROHIBIDO.search(h), "plantilla %s: sin enlaces, colores sueltos ni azar" % pid)
        ok(not AN.PROHIBIDO.search(AN.css()), "anuncio.css: colores solo por variables")
        try:
            AN.anuncio_de("ejemplo", "libre")
            ok(False, "una marca no usa la plantilla «libre»")
        except ValueError:
            ok(True, "")
        ok(AN.MENSAJE == "Si quieres anunciarte con nosotros, mándanos mensaje.", "el mensaje del cierre es el que pidió el usuario")
        # --- inyectar y quitar (mesa)
        t = trabajo(base, "mesa", [5, 15, 15, 15, 15, 15, 15, 15, 12])
        c, m = AN.inyectar(t, "ejemplo")
        ok(c == 1 and "AD5" in m, "AD5: una marca sin aprobar no entra")
        c, m = AN.inyectar(t, "ejemplo", sin_aprobar=True)
        E2 = json.load(open(os.path.join(t, "escenas.json")))
        ans = [S for S in E2["escenas"] if S["tipo"] == AN.TIPO]
        ok(c == 0 and len(ans) == 1 and ans[0]["n"] == AN.N_ESCENA and AN.DUR_MIN <= ans[0]["dur"] <= AN.DUR_MAX, "inyectar: una escena anuncio de 6–10 s (%s)" % m)
        ok(os.path.exists(os.path.join(t, "salida", "sin_anuncio", "video.mp4")) and os.path.exists(os.path.join(t, "escenas.sin_anuncio.json")),
           "inyectar: guarda la versión sin anuncio")
        ok(os.path.exists(os.path.join(t, "audio", "voz_900_r.mp3")) and os.path.exists(os.path.join(t, "anuncio", "logo.svg")), "inyectar: deja el audio de la pausa y el logo")
        ok(json.load(open(os.path.join(t, "video.json")))["anuncio"]["pedido"] == "usuario", "inyectar: anota que lo pidió el usuario")
        ok(AN.revisar(t) == [], "check: AD1–AD8 en 0 tras inyectar (%s)" % AN.revisar(t))
        AN.inyectar(t, "libre")
        E3 = json.load(open(os.path.join(t, "escenas.json")))
        ans = [S for S in E3["escenas"] if S["tipo"] == AN.TIPO]
        ok(len(ans) == 1 and ans[0]["anuncio"]["libre"] and ans[0]["dur"] == AN.DUR_LIBRE, "AD1: inyectar otra vez reemplaza (un solo anuncio); el libre dura 6 s")
        ok(open(os.path.join(t, "salida", "sin_anuncio", "video.mp4")).read() == "limpio", "la versión sin anuncio se guarda una sola vez")
        st = json.load(open(os.path.join(t, "video.json")))
        st["anuncio"]["pedido"] = "agente"
        json.dump(st, open(os.path.join(t, "video.json"), "w"))
        ok(any(x.startswith("AD7") for x in AN.revisar(t)), "AD7: un anuncio que no pidió el usuario falla")
        st.pop("anuncio")
        json.dump(st, open(os.path.join(t, "video.json"), "w"))
        ok(any(x.startswith("AD7") for x in AN.revisar(t)), "AD7: una escena anuncio sin pedido en video.json falla")
        c, _ = AN.quitar(t)
        ok(c == 0 and not [S for S in json.load(open(os.path.join(t, "escenas.json")))["escenas"] if S["tipo"] == AN.TIPO] and AN.revisar(t) == [], "quitar: vuelve al video sin anuncio")
        ok(AN.inyectar(trabajo(base, "corto", [5, 10, 10, 10, 10]), "libre")[0] == 1, "AD8: inyectar se niega en un video corto")
        ok(AN.inyectar(trabajo(base, "sabias", [5, 20, 20, 20, 10], {"tipo": "sabias"}), "libre")[0] == 1, "AD8: inyectar se niega en /sabias")
        c, m = AN.inyectar(trabajo(base, "largo", [5, 42, 42, 42, 42, 8]), "libre")
        ok(c == 1 and "AD2" in m, "AD2: con el anuncio no se pasa de los 180 s de Shorts (%s)" % m)
        ok(AN.inyectar(trabajo(base, "propio", [5, 15, 15, 15, 15, 15, 15, 15, 12], {"realizacion": None}), "libre")[0] == 1, "solo la mesa y /video-3d lo dibujan")
        # --- producir no rehace `tiempos` por la voz del anuncio
        t2 = trabajo(base, "huella", [5, 15, 15, 15, 15, 15, 15, 15, 12])
        open(os.path.join(t2, "audio", "voz_1_r.mp3"), "w").write("a")
        h0 = PR.huellas("mesa", t2)["voz"]
        open(os.path.join(t2, "audio", "voz_900_r.mp3"), "w").write("anuncio")
        ok(PR.huellas("mesa", t2)["voz"] == h0, "producir: la voz del anuncio no cambia la huella de la voz")
        # --- /video-3d
        tr = AN.tramos_barra3d([0.0, 30.0, 60.0], 100.0, 45.0)
        ok([bool(x.get("an")) for x in tr] == [False, False, True, False, False] and abs(tr[1]["flex"] + tr[3]["flex"] - 1) < 1e-6, "3D: el acto donde cae se parte en dos con el amarillo en medio")
        ok([bool(x.get("an")) for x in AN.tramos_barra3d([0.0, 30.0, 60.0], 100.0, 60.0)] == [False, False, True, False], "3D: en un cambio de acto, el amarillo va entre los dos")
        x, w = AN.barra3d_px(tr, 791)
        ok(w == AN.BARRA3D_PX and 0 < x < 791 - w, "3D: el tramo amarillo cae dentro de la barra (%s)" % x)
        st3 = {"anuncio": {"marca": "libre", "tras": "e2", "dur": 6.0}}
        tl = [{"n": 1, "off": 0.0}, {"n": 2, "off": 30.0}, {"n": 3, "off": 50.0}, {"n": 4, "off": 90.0}]
        ok(AN.t_3d(st3, tl) == 50.0 and AN.t_3d({}, tl) is None, "3D: el anuncio cae donde empieza la escena que sigue a `tras`")
        maq = {"duracion_s": 100.0, "capa": {"palabras": [{"text": "a", "start": 49.0, "end": 49.5}, {"text": "b", "start": 50.0, "end": 50.4}],
                                              "progreso": {"actos": [0.0, 30.0], "anuncio": {"t": 50.0, "dur": 6.0}}}}
        an = AN.de_3d(st3, maq)
        T2, m2, ef = AN.correr_3d({"total_s": 100.0, "escenas": [dict(x, dur=10, fin_voz=1) for x in tl]}, maq, [(10.0, "papel"), (70.0, "papel")], an)
        ok(T2["total_s"] == 106.0 and [e["off"] for e in T2["escenas"]] == [0.0, 30.0, 50.0, 56.0, 96.0] and T2["escenas"][2]["n"] == AN.N_ESCENA, "3D: las escenas que siguen se corren lo que dura el anuncio")
        ok([w["start"] for w in m2["capa"]["palabras"]] == [49.0, 56.0] and maq["capa"]["palabras"][1]["start"] == 50.0, "3D: los subtítulos se corren en una copia")
        ok((10.0, "papel") in ef and (76.0, "papel") in ef and any(i == "campanilla" for _, i in ef), "3D: los efectos se corren y el anuncio suena al entrar")
        # --- el caption
        cap = AN.caption_con_publicidad("# Texto\n\n## TikTok\n```\nHola\n```\n\n## Instagram\n```\nHola\n```\n", "Café La Maqueta")
        ok(cap.count("Publicidad: Café La Maqueta") == 2 and "contenido de marca" in cap, "caption: «Publicidad» en el bloque de cada app")
        ok(AN.caption_con_publicidad(cap, "Café La Maqueta") == cap, "caption: no se duplica")
        # --- el mensaje del cierre en los dos motores
        ok("AN.MENSAJE" in open(os.path.join(RAIZ, "scripts", "video_hf.py"), encoding="utf-8").read(), "la mesa pone el mensaje en su cierre")
        ok("AN_.MENSAJE" in open(os.path.join(RAIZ, "scripts", "maqueta3d.py"), encoding="utf-8").read(), "la maqueta 3D pone el mensaje en su cierre")
        tk = json.load(open(os.path.join(RAIZ, "design", "tokens.json")))["noche"]
        ok(not any(tk["anuncio"]["amarillo"].lower() in json.dumps(q).lower() for q in tk["paletas"].values()), "el amarillo del anuncio no es de ninguna paleta")
    finally:
        AN.MARCAS_DIR = marcas0
        shutil.rmtree(base, ignore_errors=True)
    print("[anuncio] %d pruebas · %s" % (N, "ok" if not FALLAS else "%d falla(s)" % len(FALLAS)))
    return 1 if FALLAS else 0


if __name__ == "__main__":
    sys.exit(main())
