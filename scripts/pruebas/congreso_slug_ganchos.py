#!/usr/bin/env python3
"""Pruebas de /congreso sin web, sin la base local y sin render (m065, m067).

  slug-preparar     m065: preparar sin --slug toma el slug de ley.json → nombre_corto; con --slug manda el del usuario
  slug-entregar     m065: entregar cambia el slug genérico iniciativa-N por el de la ley (y no el que dio el usuario)
  ganchos           m067: ganchos --check revisa los 5 candidatos de una vez (por candidato, con CG8 y CG10) y no pide
                    promesa_sugerida (el video de /congreso no lleva promesa)

Uso: python3 scripts/pruebas/congreso_slug_ganchos.py [prueba …] [--lista]. Exit 0 ok · 1 falla · 2 uso.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SEMILLA = os.path.join(RAIZ, "sesiones", "_fixture_congreso")
CG = [sys.executable, os.path.join(RAIZ, "scripts", "congreso.py")]
TMP = tempfile.mkdtemp(prefix="congreso_slug_")
F = []


def ok(cond, que):
    if not cond:
        F.append(que)


def correr(*args):
    return subprocess.run(CG + list(args), capture_output=True, text=True, cwd=RAIZ)


def preparar(nombre, *extra):
    t = os.path.join(TMP, nombre)
    r = correr("preparar", "6347", "--semilla", SEMILLA, "--trabajo", t, "--paleta", "obsidiana", "--fixture", *extra)
    ok(r.returncode == 0, "preparar %s: exit %d\n%s" % (nombre, r.returncode, r.stderr[-600:]))
    return t


def estado(t):
    with open(os.path.join(t, "video.json"), encoding="utf-8") as fh:
        return json.load(fh)


def t_slug_preparar():
    t = preparar("sin-slug")
    ok(estado(t).get("slug") == "ley-de-ciberseguridad" and estado(t).get("slug_de_usuario") is False,
       "preparar sin --slug: %s (va ley-de-ciberseguridad, de ley.json → nombre_corto)" % estado(t).get("slug"))
    t = preparar("con-slug", "--slug", "ciber")
    ok(estado(t).get("slug") == "ciber" and estado(t).get("slug_de_usuario") is True, "preparar --slug ciber: %s" % estado(t).get("slug"))


def t_slug_entregar():
    for nombre, de_usuario, va in (("generico", False, "ley-de-ciberseguridad"), ("del-usuario", True, "iniciativa-6347")):
        t = preparar("ent-" + nombre)
        st = estado(t)
        st.update(slug="iniciativa-6347", slug_de_usuario=de_usuario)
        with open(os.path.join(t, "video.json"), "w", encoding="utf-8") as fh:
            json.dump(st, fh, ensure_ascii=False)
        # sin video, la entrega falla después; lo que se mide es el slug que quedó en video.json antes de entregar
        correr("entregar", t, "--salida", os.path.join(TMP, "salida-" + nombre))
        ok(estado(t).get("slug") == va, "entregar (%s): slug %s (va %s)" % (nombre, estado(t).get("slug"), va))


def t_ganchos():
    t = preparar("ganchos")
    r = correr("ganchos", t, "--check")
    ok(r.returncode == 1 and "falta" in (r.stdout + r.stderr), "ganchos --check sin ganchos.json: exit %d (va 1)" % r.returncode)
    with open(os.path.join(SEMILLA, "guion.json"), encoding="utf-8") as fh:
        g1 = {k: v for k, v in json.load(fh)["escenas"][0].items() if k != "tipo"}
    cands = []
    for i, fam in enumerate(("contraste", "paradoja", "escala", "resultado", "lugar"), 1):
        c = dict(g1, id="g%d" % i, familia=fam, por_que="prueba")
        cands.append(c)
    # g4: sin el sujeto (CG8) y con un mini que no existe (CG10); los demás, el gancho del guion fijo (pasa R1–R14)
    cands[3].update(linea="la urgencia de esta ley", texto="En Guatemala, la urgencia de esta ley pasó por 2 votos.", mini="otra")
    for k, c in enumerate(cands[1:], 2):   # opciones distintas: la pantalla cambia (sin tocar lo que la voz dice)
        c["pantalla"] = ("Pasó por 2 votos", "Por 2 votos pasó", "Pasó: 2 votos", "2 votos: pasó", "Pasó con 2 votos")[k - 1]
    with open(os.path.join(t, "ganchos.json"), "w", encoding="utf-8") as fh:
        json.dump({"candidatos": cands}, fh, ensure_ascii=False)
    r = correr("ganchos", t, "--check")
    salida = r.stdout + r.stderr
    ok(r.returncode == 1, "ganchos --check con un candidato malo: exit %d (va 1)\n%s" % (r.returncode, salida))
    ok("FALLA g4: CG8" in salida and "FALLA g4: CG10" in salida, "ganchos --check no marcó CG8/CG10 en g4:\n%s" % salida)
    ok(all(("%s " % c["id"]) in salida for c in cands), "ganchos --check no listó los 5 candidatos de una vez:\n%s" % salida)
    ok("promesa_sugerida" not in salida and "forma_sugerida" not in salida, "ganchos --check pidió promesa en /congreso:\n%s" % salida)
    ok(not any(x.startswith("FALLA g1:") for x in salida.splitlines()), "ganchos --check: g1 (el gancho del guion fijo) falla:\n%s" % salida)


PRUEBAS = {"slug-preparar": t_slug_preparar, "slug-entregar": t_slug_entregar, "ganchos": t_ganchos}


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("-")]
    if "--lista" in sys.argv:
        print("\n".join(PRUEBAS))
        return 0
    if any(a not in PRUEBAS for a in args):
        print("uso: congreso_slug_ganchos.py [%s] [--lista]" % " | ".join(PRUEBAS), file=sys.stderr)
        return 2
    try:
        for n in args or list(PRUEBAS):
            PRUEBAS[n]()
    finally:
        shutil.rmtree(TMP, ignore_errors=True)
    for x in F:
        print("FALLA", x)
    print("[congreso · slug y ganchos] %s" % ("ok" if not F else "%d falla(s)" % len(F)))
    return 1 if F else 0


if __name__ == "__main__":
    sys.exit(main())
