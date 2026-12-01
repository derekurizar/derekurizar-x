#!/usr/bin/env python3
"""EL CONTRASTE DE LA CAPA de la maqueta 3D (m611; sin render, < 20 s): scripts/maqueta_contraste.py y su gate dentro de M3D5.

  color      la razón de WCAG (blanco/negro = 21, un color contra sí mismo = 1), la composición en sRGB y el gris de una
             luminancia
  espejos    lo que la medida copia de otro sitio sigue igual allá: los modos de ESTILOS y el bloque TONOS de motor.js
             (TONOS_HUELLA), los degradados `.sombra` y la opacidad del pie de capa.css, el `sub_no` por defecto; y cada
             estilo de mundo claro declara su `capa.cosas_luz`
  estilos    la palabra que suena (tinta sobre la píldora del color de la tinta de la capa) llega a 4.5:1 en todos los estilos
  sombra_op  `capa.oficio.2.sombra_op` (color, contorno) rige solo con oficio 2: el maqueta resuelto y la tinta de la capa
             lo toman de capa_de; con oficio 1, el degradado de siempre
  cajas      las cajas de la cifra, su rótulo, el titular, el subtítulo y el pie caen dentro del lienzo, en 9:16 y 4:5
  subtítulo  los trozos son los de capa.js (ninguno pasa de 26 caracteres salvo una palabra sola) y el estado dice cuántas
             palabras van dichas y cuántas faltan
  positivo   el fixture de noche (mundo oscuro, tinta crema) con oficio 2 no trae ninguna falla de contraste
  negativo   la misma plaza de día: SIN la placa `cifra_respaldo` la cifra sobre las casas FALLA con oficio 2 (M3D5, con el
             texto, los segundos, sobre qué, cuánto mide y qué hacer); CON la placa del estilo pasa
  fechado    con oficio 1 esa cifra no falla: `check` conserva sus fallas y deja UN aviso de contraste por formato
  conocidos  (si están los entregados) cocinar-leña: las cifras 54 y 66 no llegan al mínimo con oficio 1 y sí con oficio 2;
             debajo-de-la-calle: las palabras aún no dichas del subtítulo mejoran con el `sub_no` del oficio 2
  tramos     en un video con tramos cada texto se mide sobre el mundo de su tramo, con la tinta del estilo de ese mundo, y
             una vez (ni por tramo ni en la capa global); en modo pieza no se mide
  cli        `maqueta_contraste.py medir` imprime la tabla y sale 0 / 1; `--json` da las muestras
Exit 0 ok · 1 falla."""
import copy
import json
import os
import re
import subprocess
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3  # noqa: E402
import maqueta_contraste as CT  # noqa: E402
import maqueta_tramos as TR  # noqa: E402

F = []


def ok(cond, que):
    if not cond:
        F.append(que)
    return bool(cond)


def leer(rel):
    with open(os.path.join(RAIZ, rel), encoding="utf-8") as fh:
        return fh.read()


def plaza(of=None, estilo="dia"):
    """Un mundo de día con un pueblo de casas bajo la cifra y el subtítulo: lo que la capa crema no aguanta sin respaldo."""
    m = {"version": 1, "estilo": estilo, "paleta": "jade", "fps": 30, "duracion_s": 14.0, "protagonista": "pueblo",
         "mundo": {"escala": "esquema", "receta": "plaza", "suelo": "liso", "semilla": 1, "hora": "dia",
                   "piezas": [{"id": "pueblo", "tipo": "pueblo", "lugar": "centro", "objeto": "casa"}]},
         "camara": [{"t": 0, "mira": "centro", "dist_m": 150, "azimut": 0, "elevacion": 32}, {"t": 14.0, "mira": "centro", "dist_m": 140, "azimut": 6, "elevacion": 30}],
         "eventos": [{"tipo": "gente", "pieza": "pueblo", "accion": "marcar", "cuantos": 54, "tono": "acento", "dur": 2.4, "t": 0.0}], "marcas": [],
         "capa": {"titulares": [], "cifras": [{"valor": "54", "rotulo": "de cada 100 hogares", "t": 2.0, "hasta": 6.0}],
                  "palabras": [{"text": w, "start": 1.0 + 0.4 * i, "end": 1.3 + 0.4 * i} for i, w in enumerate("de cada cien hogares del país cincuenta y cuatro cocinan con leña".split())],
                  "aviso": "Esquema", "pie": "Esquema", "handle": "@x", "seguir": {"t": 7.0, "dur": 2.5},
                  "cierre": {"t": 10.5, "frase": "Se sigue cocinando con leña", "redes": [{"nombre": "tiktok", "handle": "@x"}]}}}
    if of:
        m["oficio"] = of
    return m


def contraste(fallas):
    return [x for x in fallas if "contraste" in x]


def main():
    # ── color
    ok(abs(CT.razon((1, 1, 1), (0, 0, 0)) - 21.0) < 1e-6 and abs(CT.razon((0.3, 0.5, 0.7), (0.3, 0.5, 0.7)) - 1.0) < 1e-9, "razón de WCAG: blanco/negro = 21 y un color contra sí mismo = 1")
    ok(abs(CT.lum(CT.gris(0.18)) - 0.18) < 1e-6, "gris(l) tiene luminancia l")
    ok(CT.sobre((0, 0, 0), (1, 1, 1), 0.25) == (0.75, 0.75, 0.75), "sobre(): la composición es lineal en sRGB, como el navegador")
    ok(abs(CT.en_degradado(CT.DEGRADADO_ABAJO, 0.36) - 0.55) < 1e-6, "en_degradado interpola entre paradas (0.36 → 55 %%; da %.3f)" % CT.en_degradado(CT.DEGRADADO_ABAJO, 0.36))

    # ── espejos: lo que se copia de motor.js y de capa.css sigue igual allá
    motor, css = leer("video/maqueta/motor.js"), leer("video/maqueta/capa.css")
    modos = {n: (int(k), bool(d)) for n, k, d in re.findall(r"(\w+):\s*\{ modo: (\d)[^}]*?(dia: true)?\s*\}", motor)}
    ok(modos == CT.MODOS, "maqueta_contraste.MODOS es el espejo de ESTILOS de motor.js (%r)" % modos)
    ok(CT.huella_tonos(motor) == CT.TONOS_HUELLA, "el bloque TONOS de motor.js cambió (huella %s): actualiza el espejo maqueta_contraste.tonos() y TONOS_HUELLA"
       % CT.huella_tonos(motor))
    for clase, paradas in (("arriba", CT.DEGRADADO_ARRIBA), ("abajo", CT.DEGRADADO_ABAJO)):
        mo = re.search(r"\.sombra\.%s \{[^}]*linear-gradient\(([^;]*)\); \}" % clase, css)
        css_p = tuple((int(p) / 100.0, int(a or 0) / 100.0) for a, _, p in re.findall(r"(?:var\(--sombra\) (\d+)%, transparent\)|(transparent)) (\d+)%", mo.group(1) if mo else ""))
        ok(css_p == paradas, "el degradado .sombra.%s de capa.css es el de maqueta_contraste (%r)" % (clase, css_p))
    mo = re.search(r"#pie \{[^}]*var\(--ink\) (\d+)%", css)
    ok(mo and int(mo.group(1)) / 100.0 == CT.PIE_OPACIDAD, "la opacidad del pie de capa.css es PIE_OPACIDAD")
    ok(M3.CAPA_OPCIONALES["sub_no"][1] == CT.SUB_NO, "SUB_NO es el valor por defecto de `sub_no` (maqueta3d.CAPA_OPCIONALES)")
    est = M3.catalogo_estilos()
    tokens = M3.cargar_json(os.path.join(RAIZ, "design", "tokens.json"))["noche"]
    rol = {"@texto": tokens["texto"], "@tinta": tokens["tinta_sobre_acento"]}
    for eid, e in est.items():
        ink, tinta = (CT.rgb(rol.get(e["capa"][k], e["capa"][k])) for k in ("ink", "tinta"))
        ok(CT.razon(ink, tinta) >= 4.5, "estilo %s: la palabra que suena (tinta sobre la píldora de `ink`) mide %.1f:1 (mínimo 4.5)" % (eid, CT.razon(ink, tinta)))
        if e["motor"] == "three":
            ok(isinstance(e["capa"].get("cosas_luz"), (int, float)) and 0 < e["capa"]["cosas_luz"] < 1,
               "estilo %s: falta `capa.cosas_luz` (la luminancia adversa de lo que una pieza pone bajo un texto; calibrada con cuadros)" % eid)

    # ── `sombra_op` por oficio (color y contorno): el maqueta resuelto y la tinta de la capa lo toman de capa_de
    for eid in ("color", "contorno"):
        m1 = dict(copy.deepcopy(M3.cargar_json(M3.FIXTURE)), estilo=eid)
        R1, R2 = M3.resolver(m1, "9:16"), M3.resolver(dict(m1, oficio=2), "9:16")
        ok(R1["capa_num"]["sombra_op"] == est[eid]["capa"]["sombra_op"] and M3.vars_tinta(R1)["sombra-op"] == est[eid]["capa"]["sombra_op"],
           "%s con oficio 1: el degradado de siempre (%r)" % (eid, R1["capa_num"]))
        ok(R2["capa_num"]["sombra_op"] == est[eid]["capa"]["oficio"]["2"]["sombra_op"] > est[eid]["capa"]["sombra_op"] and M3.vars_tinta(R2)["sombra-op"] == R2["capa_num"]["sombra_op"],
           "%s con oficio 2: `capa.oficio.2.sombra_op` rige en capa_num y en la tinta (%r)" % (eid, R2["capa_num"]))

    # ── cajas dentro del lienzo
    for f in ("9:16", "4:5"):
        Z = M3.zona_de(f)
        cj = dict(CT.cajas_cifra(Z, {"valor": "84.82 %", "rotulo": "de las conexiones nuevas, aéreas, según la empresa", "fuente": "x"}))
        cj.update(titular=CT.caja_titular(Z, {"texto": "El agua que se va antes de llegar a casa", "kicker": "x"}), subs=CT.caja_subs(Z), pie=CT.caja_pie(Z))
        for k, (x0, y0, x1, y1) in cj.items():
            ok(0 <= x0 < x1 <= Z["W"] and 0 <= y0 < y1 <= Z["H"], "%s: la caja de «%s» cae fuera del lienzo (%r)" % (f, k, (x0, y0, x1, y1)))
        ok(cj["cifra"][3] <= cj["rotulo"][1] + 1 and cj["rotulo"][3] <= Z["cifra_fin"], "%s: el valor va encima de su rótulo y todo cuelga de cifra_fin" % f)

    # ── subtítulo: los trozos de capa.js y su estado
    frase = "En la Universidad de San Carlos. Hay 54 de cada 100 hogares que cocinan con leña todos los días del año"
    pal = [{"text": w, "start": 0.5 * i, "end": 0.5 * i + 0.4} for i, w in enumerate(frase.split())]
    tz = CT.trocear(pal, M3.normal)
    ok([w["text"] for t in tz for w in t] == frase.split(), "trocear no pierde ni cambia de orden ninguna palabra")
    ok(all(len(" ".join(w["text"] for w in t)) <= 26 or len(t) == 1 for t in tz), "ningún trozo pasa de 26 caracteres")
    ok(all(not w["text"].endswith(".") for t in tz for w in t[:-1]) and any(t[-1]["text"] == "Carlos." for t in tz), "un trozo se corta tras el punto (%r)" % [[w["text"] for w in t] for t in tz[:3]])
    e0 = CT.estado_subs(tz, tz[0][0]["start"], 99)
    e1 = CT.estado_subs(tz, tz[0][-1]["start"] + 0.01, 99)
    ok(e0 == (0, len(tz[0]) - 1) and e1 == (len(tz[0]) - 1, 0), "estado_subs: al empezar el trozo nada va dicho; en su última palabra no falta ninguna (%r, %r)" % (e0, e1))
    ok(CT.estado_subs(tz, pal[-1]["end"] + 0.6, 99) is None and CT.estado_subs(tz, 1.0, 0.5) is None, "estado_subs: sin subtítulo medio segundo después de la última palabra, ni tras el cierre")

    # ── positivo: el fixture de noche con oficio 2 no trae fallas de contraste (mundo oscuro, tinta crema)
    fx = M3.cargar_json(M3.FIXTURE)
    base, _ = M3.revisar_m(copy.deepcopy(fx), ["9:16", "4:5"])
    f2, a2 = M3.revisar_m(dict(copy.deepcopy(fx), oficio=2), ["9:16", "4:5"])
    ok(not contraste(f2), "el fixture (noche) con oficio 2 no debe fallar por contraste: %r" % contraste(f2)[:1])
    # (sin M3D4/M3D6: con oficio 2 la cámara es continua, m596, y lo que se ve a lo largo del vuelo cambia)
    sin_vuelo = lambda fs: sorted(x for x in fs if not re.match(r"M3D[46]\b", x))   # noqa: E731
    ok(sin_vuelo(f2) == sin_vuelo(base), "el fixture con oficio 2 conserva las fallas del de oficio 1")

    # ── negativo: la plaza de día sin la placa de la cifra; con la placa pasa
    f_plaza, _ = M3.revisar_m(plaza(2), ["9:16", "4:5"])
    ok(not [x for x in f_plaza if not x.startswith("M3D5") or "contraste" not in x], "la plaza de prueba solo puede fallar por contraste: %r" % [x for x in f_plaza if "contraste" not in x][:2])
    ok(not [x for x in contraste(f_plaza) if "la cifra" in x or "el rótulo" in x], "con la placa del estilo (`cifra_respaldo`), la cifra de la plaza pasa con oficio 2: %r"
       % [x[:160] for x in contraste(f_plaza) if "cifra" in x][:1])
    cat0 = M3.catalogo_estilos

    def sin_placa():
        c = cat0()
        c["dia"] = copy.deepcopy(c["dia"])
        c["dia"]["capa"]["oficio"] = {"2": {k: v for k, v in c["dia"]["capa"]["oficio"]["2"].items() if k != "cifra_respaldo"}}
        return c
    M3.catalogo_estilos = sin_placa
    try:
        f_neg, a_neg = M3.revisar_m(plaza(2), ["9:16", "4:5"])
        f_v, a_v = M3.revisar_m(plaza(None), ["9:16", "4:5"])
        filas = CT.resumir(CT.medir(M3, plaza(2), "9:16"))
    finally:
        M3.catalogo_estilos = cat0
    malas = [x for x in f_neg if x.startswith("M3D5 [9:16] contraste: la cifra «54»")]
    ok(malas, "sin `cifra_respaldo`, la cifra crema sobre las casas claras debe FALLAR con oficio 2 (M3D5 [9:16] contraste: la cifra «54»…): %r" % [x[:120] for x in f_neg][:3])
    if malas:
        msg = malas[0]
        ok(re.search(r"no se lee sobre «[^»]+»", msg) and re.search(r"mide \d+\.\d:1 en \d+\.\d–\d+\.\d s", msg) and "mínimo" in msg and "maqueta3d.py cuadro" in msg
           and "cifra_respaldo" in msg, "la falla dice qué texto, sobre qué, cuánto mide, en qué segundos y qué hacer: %s" % msg)
    ok(any(x.startswith("M3D5 [4:5] contraste: la cifra «54»") for x in f_neg), "… y también en 4:5")
    fila = next((x for x in filas if x["clase"] == "cifra"), None)
    ok(fila and fila["falla"] and fila["minimo"] < CT.TEXTOS["cifra"]["umbral"] and fila["que"].startswith("«"), "resumir: la cifra queda bajo el umbral sobre una cosa con nombre (%r)" % (fila,))

    # ── fechado: con oficio 1 nada de eso falla; un solo aviso por formato
    ok(not contraste(f_v), "con oficio 1 el contraste no falla (gate fechado): %r" % contraste(f_v)[:1])
    av = [x for x in a_v if x.startswith("M3D5 [") and "contraste" in x]
    ok(len(av) == 2 and all("oficio 1" in x and "la cifra «54»" in x for x in av), "con oficio 1 queda UN aviso de contraste por formato, que nombra la cifra: %r" % [x[:140] for x in av])

    # ── los dos casos conocidos (si los entregados están en el árbol)
    lena = os.path.join(RAIZ, "videos3d", "2026-11-20-cocinar-lena-pueblo-100", "maqueta.json")
    if os.path.exists(lena):
        m = M3.cargar_json(lena)
        r1 = {x["texto"]: x for x in CT.resumir(CT.medir(M3, m, "9:16")) if x["clase"] == "cifra"}
        r2 = {x["texto"]: x for x in CT.resumir(CT.medir(M3, dict(m, oficio=2), "9:16")) if x["clase"] == "cifra"}
        for v in ("54", "66"):
            ok(r1[v]["falla"] and not r2[v]["falla"], "cocinar-leña: la cifra «%s» no se lee con oficio 1 (%.1f:1) y sí con oficio 2 (%.1f:1)" % (v, r1[v]["minimo"], r2[v]["minimo"]))
        f_e, a_e = M3.revisar_m(m, ["9:16", "4:5"])
        ok(not f_e and sum("contraste" in x for x in a_e) == 2, "cocinar-leña entregado: sigue sin fallas y lleva un aviso de contraste por formato")
    calle = os.path.join(RAIZ, "videos3d", "2026-11-29-debajo-de-la-calle", "maqueta.json")
    if os.path.exists(calle):
        m = M3.cargar_json(calle)
        nd = lambda mm: min(x["razon"] for x in CT.medir(M3, mm, "9:16") if x["clase"] == "no_dicha" and x["tramo"].startswith("tramo 3") and 58.0 <= x["t"] <= 61.0)   # noqa: E731
        n1, n2 = nd(m), nd(dict(m, oficio=2))
        U = CT.TEXTOS["no_dicha"]["umbral"]
        ok(n1 < U <= n2, "debajo-de-la-calle («30 metros de hondo y 20»): las palabras no dichas quedan bajo %.1f:1 con oficio 1 (%.2f) y llegan con oficio 2 (%.2f)" % (U, n1, n2))

    # ── tramos: cada texto sobre el mundo de su tramo y con su tinta; una sola vez; en modo pieza, nada
    mt = M3.cargar_json(M3.FIXTURE_TRAMOS)
    ms = CT.medir(M3, mt, "9:16")
    por = {x["tramo"]: x["estilo"] for x in ms}
    esperado = {"tramo %d «%s»" % (i["n"] + 1, i["id"]): sub["estilo"] for i, sub in TR.partir(mt)}
    ok(ms and all(por[k] == esperado[k] for k in por) and all(i["desde"] - 1e-6 <= x["t"] <= i["hasta"] + 1e-6 for x in ms for i, _ in TR.partir(mt)
                                                              if x["tramo"] == "tramo %d «%s»" % (i["n"] + 1, i["id"])),
       "tramos: cada muestra cae en la ventana de su tramo y lleva el estilo de su mundo (%r)" % por)
    orig = CT.gates
    llamadas = []
    CT.gates = lambda M, m, fs: (llamadas.append(bool(m.get("_tramo") or m.get("_capa_global"))), [])[1]
    try:
        M3.revisar_m(copy.deepcopy(mt), ["9:16", "4:5"])
    finally:
        CT.gates = orig
    ok(llamadas == [False], "tramos: el contraste se mide UNA vez, sobre el video entero (llamadas: %r)" % llamadas)
    ok(CT.medir(M3, fx, "950x1040") == [] and not CT.gates(M3, fx, ["950x1040"]), "en modo pieza la capa es del anfitrión: no se mide")

    # ── cli
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "maqueta_contraste.py"), "medir", M3.FIXTURE, "--formato", "9:16"], capture_output=True, text=True)
    ok(r.returncode == 0 and "9:16 · oficio 1" in r.stdout and " ok " in r.stdout, "cli: medir el fixture sale 0 con su tabla: rc %d %s" % (r.returncode, r.stdout[:200]))
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "maqueta_contraste.py"), "medir", M3.FIXTURE, "--json"], capture_output=True, text=True)
    try:
        d = json.loads(r.stdout)
    except ValueError:
        d = {}
    ok(set(d) == {"9:16", "4:5"} and d["9:16"] and {"clase", "t", "razon", "que", "caja"} <= set(d["9:16"][0]), "cli: --json da las muestras de cada formato")
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "maqueta_contraste.py"), "medir", os.path.join(RAIZ, "no", "existe.json")], capture_output=True, text=True)
    ok(r.returncode == 2, "cli: una maqueta que no se puede leer sale 2")

    for x in F:
        print("FALLA " + x)
    print("maqueta_contraste: %s" % ("OK" if not F else "%d falla(s)" % len(F)))
    return 1 if F else 0


if __name__ == "__main__":
    sys.exit(main())
