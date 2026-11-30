#!/usr/bin/env python3
"""Pruebas de las mejoras de /serie del 2026-11-20 (sin render, sin red, sin créditos; todo sobre copias en un temporal).

Cada gate nuevo con su positivo (lo bueno pasa) y su negativo (la mutación añade la falla de su código):

  se20        m382 · SE20: un id de serie.fuera en una escena, o uno de sus `terminos` en la voz o un caption, falla
  plan-h8     m420 · plan --check corre H8 sobre el encuadre de cada parte (un título de acto de 5 palabras falla)
  espina      m430 · parte reparte la espina por los actos (punto_medio en el acto 1 → 2) y H8 deja de fallar por eso
  completa-h36  m429 · completa --check falla con H36 en un tablero de una parte en la mesa
  cambios     m434 · completa --cambios prueba el arreglo de un puente sobre copias (pasa) y no toca el TRABAJO
  parte-trabajo m432 · parte escribe `trabajo` en serie.json aunque consolidar falle (maqueta de La Espiga en un temporal)
  eje         m433 · eje agrega el eje al encuadre, pide su verificación y, con ella, consolida y propone el reparto

(m422, la corrida del TRABAJO padre de una serie en costo.py --registrar, va en scripts/pruebas/resto_costos.py.)

Uso: python3 scripts/pruebas/serie_mejoras.py [prueba …] [--lista] [-v]. Exit 0 ok · 1 falla · 2 uso.
"""
import contextlib
import copy
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
from collections import Counter

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import serie as SE  # noqa: E402

F = []
VERBOSO = "-v" in sys.argv
TMP = tempfile.mkdtemp(prefix="serie_mejoras_")
FIX = os.path.join(RAIZ, "sesiones", "_fixture_serie")


def ok(cond, que):
    if not cond:
        F.append(que)
    return bool(cond)


def leer(p):
    with open(p, encoding="utf-8") as fh:
        return json.load(fh)


def escribir(p, obj):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w", encoding="utf-8") as fh:
        json.dump(obj, fh, ensure_ascii=False)


@contextlib.contextmanager
def callado():
    out = io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(io.StringIO()):
        yield out


def anade(nombre, codigo, antes, despues, contiene=None):
    mas = list((Counter(despues) - Counter(antes)).elements())
    suyas = [x for x in mas if (x.startswith(codigo + " ") or (" · %s " % codigo) in x) and (contiene is None or contiene in x)]
    if VERBOSO:
        for x in mas:
            print("      %s %s" % ("+" if x in suyas else "·", x[:200]))
    return ok(suyas, "%s: la mutación no añadió %s%s. Añadió: %s" % (nombre, codigo, " con «%s»" % contiene if contiene else "",
                                                                     "; ".join(x[:120] for x in mas[:4]) or "nada"))


def serie_cmd(*args):
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "serie.py")] + [str(x) for x in args], cwd=RAIZ,
                       capture_output=True, text=True)
    return r.returncode, r.stdout + r.stderr


def toy(nombre, guiones, fuera=None, mesa=False):
    """Una serie de juguete en TMP/<nombre> (encuadre base con serie.fuera, parte-N/guion.json) → (S, base)."""
    base = os.path.join(TMP, nombre)
    escribir(os.path.join(base, "encuadre.json"), {"serie": {"fuera": fuera or {}}})
    partes = []
    for n, g in enumerate(guiones, 1):
        d = os.path.join(base, "parte-%d" % n)
        os.makedirs(d, exist_ok=True)
        escribir(os.path.join(d, "guion.json"), g)
        escribir(os.path.join(d, "video.json"), {"realizacion": "mesa" if mesa else "propio"})
        partes.append({"n": n, "titulo": "Parte %d" % n, "trabajo": d})
    return {"tema": "juguete", "trabajo": base, "partes": partes}, base


def guion(textos, final="", cap=None, hechos=None):
    es = [{"tipo": "foto", "texto": t} for t in textos]
    if hechos:
        es[0]["hechos"] = hechos
    return {"escenas": es, "cierre": {"texto": final, "final": final}, "caption": cap or {}}


# ---------- SE20 ----------
def p_se20():
    fuera = {"inv-h22": {"motivo": "decisión del usuario", "terminos": ["fosas", "testamento"]}, "inv-h29": "otro caso",
             "vid-h01": "duplica inv-h18 (mismo hecho, se cuenta con ese id)"}
    g = guion(["Rosenberg grabó un video días antes.", "Lo vieron en el funeral."], "¿Quién lo mató?",
              {"tiktok": "Serie · Parte 4 de 5: el video"}, hechos=["vid-h01"])
    base = SE.revisar_fuera(g, SE.fuera_serie(os.path.join(toy("se20", [g], fuera)[1], "parte-1")))
    ok(base == [], "SE20: un guion sin nada de serie.fuera falla: %s" % base)
    fu = SE.fuera_serie(os.path.join(TMP, "se20", "parte-1"))
    ok(fu.get("inv-h22") == ["fosas", "testamento"] and fu.get("inv-h29") == [] and "vid-h01" not in fu,
       "SE20: fuera_serie leyó %s (un duplicado no es contenido fuera: la escena 1 lo cita)" % fu)
    g2 = copy.deepcopy(g)
    g2["escenas"][1]["hechos"] = ["inv-h29"]
    anade("SE20-id-en-escena", "SE20", base, SE.revisar_fuera(g2, fu), "inv-h29")
    g3 = copy.deepcopy(g)
    g3["escenas"][1]["texto"] = "Había preparado su testamento."
    anade("SE20-termino-en-la-voz", "SE20", base, SE.revisar_fuera(g3, fu), "testamento")
    g4 = copy.deepcopy(g)
    g4["caption"]["instagram"] = "Las fosas que mandó cavar."
    anade("SE20-termino-en-caption", "SE20", base, SE.revisar_fuera(g4, fu), "caption.instagram")
    # en el guion --check de la parte (revisar_parte): falla desde SE20_DESDE; en una serie anterior, aviso
    t1 = os.path.join(TMP, "se20", "parte-1")
    st = {"paleta": "p", "musica": "m", "fecha": SE.SE20_DESDE, "serie": {"parte": 1, "de": 3, "paleta": "p", "musica": "m"}}
    with callado():
        b = SE.revisar_parte(g, st, t1)
        m = SE.revisar_parte(g3, st, t1)
    anade("SE20-en-revisar_parte", "SE20", b, m, "testamento")
    with callado() as out:
        m = SE.revisar_parte(g3, dict(st, fecha="2026-11-17"), t1)
    ok(not [x for x in m if x.startswith("SE20")] and "AVISO SE20" in out.getvalue(), "SE20: en una serie anterior al gate no sale como aviso")
    # en la revisión de la serie completa, también
    S, _ = toy("se20-completa", [g, g3], fuera)
    with callado():
        f = SE.revisar_completa(S)[0]
    anade("SE20-en-completa", "SE20", [], f, "testamento")


# ---------- m420 y m430: H8 de cada parte en el plan; la espina repartida ----------
def p_plan_h8():
    enc = leer(os.path.join(FIX, "encuadre.json"))
    with callado():
        base = SE.h8_partes(enc)
    ok(base == [], "plan-h8: el plan de la maqueta de La Espiga falla H8 por parte: %s" % base)
    mal = copy.deepcopy(enc)
    mal["serie"]["partes"][1]["actos"][1]["titulo"] = "Un título de cinco palabras"
    anade("plan-h8-titulo-de-acto", "H8", base, SE.h8_partes(mal), "acto 2: titulo de 1–4 palabras")
    ok(any(x.startswith("SE1 parte 2 · H8") for x in SE.h8_partes(mal)), "plan-h8: la falla no dice de qué parte es")
    # por la línea de comandos: plan --check falla en una copia del TRABAJO de la maqueta
    t = os.path.join(TMP, "plan-h8")
    rc, sal = serie_cmd("preparar", "La Espiga (prueba m420)", "--slug", "la-espiga-m420", "--partes", "3", "--trabajo", t,
                        "--carpeta", os.path.join(TMP, "plan-h8-salida"), "--fixture")
    if ok(rc == 0, "plan-h8: preparar de la maqueta falló: %s" % sal[-300:]):
        rc0, sal0 = serie_cmd("plan", t, "--check")
        ok(rc0 == 0, "plan-h8: plan --check de la maqueta falla: %s" % sal0[-300:])
        escribir(os.path.join(t, "encuadre.json"), mal)
        rc1, sal1 = serie_cmd("plan", t, "--check")
        ok(rc1 == 1 and "SE1 parte 2 · H8" in sal1, "plan-h8: plan --check con un título de acto de 5 palabras: exit %s\n%s" % (rc1, sal1[-300:]))


def p_espina():
    esp = {"detonante": {"frase": "a", "acto": 1}, "punto_medio": {"frase": "b", "acto": 1},
           "climax": {"frase": "c", "acto": 1}, "resolucion": {"frase": "d", "acto": 2}}
    nueva, cambios = SE.repartir_espina(esp)
    ok([nueva[k]["acto"] for k in ("detonante", "punto_medio", "climax", "resolucion")] == [1, 2, 2, 3],
       "espina: quedó %s" % {k: v["acto"] for k, v in nueva.items()})
    ok(len(cambios) == 3 and esp["punto_medio"]["acto"] == 1, "espina: cambios %s (y no toca el original)" % cambios)
    ok(SE.repartir_espina({"climax": {"frase": "c", "acto": 3}})[1] == [], "espina: un clímax en el acto 3 ya cabe")
    enc = leer(os.path.join(FIX, "encuadre.json"))
    enc["serie"]["partes"][0]["espina"]["punto_medio"]["acto"] = 1
    import historia as HI
    enc_p = {k: v for k, v in enc.items() if k != "serie"}
    enc_p.update(espina=enc["serie"]["partes"][0]["espina"])
    ok(any("espina.punto_medio va en el acto 2" in x for x in HI.revisar_encuadre(enc_p)),
       "espina: sin repartir, H8 no rechaza el punto medio en el acto 1 (la prueba ya no mide nada)")
    ok(not [x for x in SE.h8_partes(enc) if "espina" in x], "espina: con la espina repartida H8 sigue fallando: %s" % SE.h8_partes(enc))


# ---------- m429: H36 en completa ----------
def p_completa_h36():
    largo = ("Uno. La tasa sube cada año y el banco cobra más por cada quetzal que presta a las familias que piden un crédito "
             "para la casa, para el carro o para pagar la escuela de sus hijos durante muchos meses seguidos sin parar nunca.")
    tablero = {"escenas": [{"tipo": "explica", "texto": largo, "pasos": ["Uno"]}], "cierre": {"texto": "", "final": ""}}
    corto = {"escenas": [{"tipo": "explica", "texto": "Uno. La tasa sube.", "pasos": ["Uno", "La tasa sube"]}], "cierre": {"texto": "", "final": ""}}
    S, _ = toy("h36-bien", [corto], mesa=True)
    with callado():
        base = SE.revisar_completa(S)[0]
    ok(not [x for x in base if "H36" in x], "completa-h36: un tablero sin hueco falla H36: %s" % base)
    S, _ = toy("h36-mal", [tablero], mesa=True)
    with callado():
        f = SE.revisar_completa(S)[0]
    anade("completa-H36-hueco", "H36", base, f, "escena 1")
    S, _ = toy("h36-propio", [tablero], mesa=False)
    with callado():
        f = SE.revisar_completa(S)[0]
    ok(not [x for x in f if "H36" in x], "completa-h36: una parte que no dibuja la mesa falla H36")


# ---------- m434: completa --cambios ----------
def p_cambios():
    uno = guion(["El horno de Marta abrió en Xela.", "Vendía pan en la puerta."], "¿Qué pasó cuando llegó el terremoto?")
    dos = guion(["La harina subió de precio.", "Nadie compraba."], "La Espiga siguió abierta.")
    S, base = toy("cambios", [uno, dos])
    with callado():
        f0 = SE.revisar_completa(S)[0]
    ok(any("el puente de la parte 1" in x for x in f0), "cambios: la serie de prueba no falla el puente (la prueba no mide): %s" % f0)
    antes = open(os.path.join(base, "parte-2", "guion.json"), encoding="utf-8").read()
    with callado():
        rc, f, _ = SE.completa_con_cambios(S, {"2": [{"escena": 1, "texto": "El terremoto llegó de madrugada y la harina subió."}]})
    ok(rc == 0 and not f, "cambios: con el arreglo del puente sigue fallando (rc %s): %s" % (rc, f))
    ok(open(os.path.join(base, "parte-2", "guion.json"), encoding="utf-8").read() == antes, "cambios: tocó el guion real")
    with callado():
        rc, f, _ = SE.completa_con_cambios(S, {"2": [{"escena": 1, "texto": "La harina subió de precio otra vez."}]})
    ok(rc == 1 and any("el puente de la parte 1" in x for x in f), "cambios: un arreglo que no arregla pasó (rc %s)" % rc)
    with callado():
        rc, f, _ = SE.completa_con_cambios(S, {"5": [{"escena": 1, "texto": "x"}]})
    ok(rc == 2, "cambios: una parte sin guion no da exit 2 (rc %s)" % rc)
    ok(SE.leer_cambios_serie('{"2": [{"escena": 1, "texto": "x"}]}') == {"2": [{"escena": 1, "texto": "x"}]}, "cambios: leer_cambios_serie")
    try:
        SE.leer_cambios_serie('[{"escena": 1}]')
        ok(False, "cambios: una lista sin parte se aceptó")
    except ValueError:
        pass


# ---------- m432 y m433 sobre la maqueta de La Espiga en un temporal ----------
_ESP = {}


def espiga():
    """La maqueta de /serie preparada, con el plan aprobado y la cobertura hecha, en TMP → (trabajo, salida) o None."""
    if "t" not in _ESP:
        t, s = os.path.join(TMP, "espiga", "trabajo"), os.path.join(TMP, "espiga", "salida")
        pasos = [("preparar", "La Espiga (prueba)", "--slug", "la-espiga-prueba", "--partes", "3", "--trabajo", t, "--carpeta", s, "--fixture"),
                 ("plan", t, "--check", "--aprobar"), ("cobertura", t, "--check")]
        for p in pasos:
            rc, sal = serie_cmd(*p)
            if not ok(rc == 0, "maqueta: serie.py %s falló: %s" % (p[0], sal[-400:])):
                _ESP["t"] = None
                return None
        _ESP["t"] = (t, s)
    return _ESP["t"]


def p_parte_trabajo():
    e = espiga()
    if not e:
        return
    t, s = e
    enc_r = os.path.join(t, "encuadre.json")
    bueno = leer(enc_r)
    mal = copy.deepcopy(bueno)
    mal["serie"]["partes"][1]["actos"][0]["que_cuenta"] = ""   # H8 en el consolidar de la parte 2
    escribir(enc_r, mal)
    try:
        rc, sal = serie_cmd("parte", s, "2")
    finally:
        escribir(enc_r, bueno)
    S = leer(os.path.join(s, "serie.json"))
    p2 = next(p for p in S["partes"] if p["n"] == 2)
    ok(rc == 1, "parte-trabajo: consolidar de la parte 2 debía fallar (exit %s)" % rc)
    ok(p2.get("trabajo", "").endswith("parte-2") and p2.get("estado") == "plan",
       "parte-trabajo: serie.json quedó con trabajo %r y estado %r (va el TRABAJO de la parte y estado plan)" % (p2.get("trabajo"), p2.get("estado")))
    rc, sal = serie_cmd("parte", s, "2")
    S = leer(os.path.join(s, "serie.json"))
    p2 = next(p for p in S["partes"] if p["n"] == 2)
    ok(rc == 0 and p2.get("estado") == "lista", "parte-trabajo: el reintento no dejó la parte lista (exit %s): %s" % (rc, sal[-300:]))


def p_eje():
    e = espiga()
    if not e:
        return
    t, _ = e
    rc, sal = serie_cmd("eje", t, "act")
    ok(rc == 1 and "--nombre" in sal, "eje: sin --nombre debía pedirlo (exit %s)" % rc)
    rc, sal = serie_cmd("eje", t, "act", "--nombre", "La actualidad", "--pregunta", "¿Qué queda hoy de La Espiga?")
    ejes = [x.get("id") for x in leer(os.path.join(t, "encuadre.json")).get("ejes") or []]
    ok(rc == 0 and "act" in ejes, "eje: no agregó el eje (exit %s, ejes %s): %s" % (rc, ejes, sal[-300:]))
    rc, sal = serie_cmd("eje", t, "act")
    ok(rc == 1 and "verificacion_act.json" in sal, "eje: sin su verificación debía fallar pidiéndola (exit %s)" % rc)
    rc, sal = serie_cmd("eje", t, "cas")   # un eje ya investigado: consolida y propone el reparto
    ok(rc == 0 and "[serie eje] cas:" in sal and "plan" in sal, "eje: con su verificación no consolidó ni propuso (exit %s): %s" % (rc, sal[-400:]))
    # el reparto propuesto en modo caso
    partes = [{"n": 1, "periodo": {"desde": "1950", "hasta": "1970"}, "hechos": ["cas-h01"]},
              {"n": 2, "periodo": {"desde": "1971", "hasta": "1990"}, "hechos": []}]
    rep = SE.proponer_reparto(partes, "historia", "cas", [("cas-h01", "1960"), ("cas-h02", "1975-03"), ("cas-h03", None), ("cas-h04", "1980")],
                              {"cas-h04": "no cabe"})
    ok(rep == {"cas-h02": 2, "cas-h03": None}, "eje: proponer_reparto dio %s" % rep)


PRUEBAS = {"se20": p_se20, "plan-h8": p_plan_h8, "espina": p_espina, "completa-h36": p_completa_h36, "cambios": p_cambios,
           "parte-trabajo": p_parte_trabajo, "eje": p_eje}


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("-")]
    if "--lista" in sys.argv:
        print("\n".join(PRUEBAS))
        return 0
    if [a for a in args if a not in PRUEBAS] or any(a not in ("--lista", "-v") for a in sys.argv[1:] if a.startswith("-")):
        print("uso: serie_mejoras.py [%s] [--lista] [-v]" % " | ".join(PRUEBAS), file=sys.stderr)
        return 2
    try:
        for nombre in args or list(PRUEBAS):
            n = len(F)
            try:
                PRUEBAS[nombre]()
            except Exception as e:  # noqa: BLE001
                F.append("%s reventó: %s: %s" % (nombre, type(e).__name__, e))
            print("  %s %s" % ("ok  " if len(F) == n else "FALLA", nombre))
    finally:
        shutil.rmtree(TMP, ignore_errors=True)
    for x in F:
        print("FALLA", x)
    print("[serie_mejoras] %s" % ("ok" if not F else "%d falla(s)" % len(F)))
    return 1 if F else 0


if __name__ == "__main__":
    sys.exit(main())
