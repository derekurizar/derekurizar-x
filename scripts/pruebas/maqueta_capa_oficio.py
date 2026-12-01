#!/usr/bin/env python3
"""La CAPA DE TEXTO de la maqueta 3D con oficio 2 (auditoría 2026-12-01, m604–m607; sin render).

  estilos    `capa.oficio.2` de design/sets3d/estilos.json (sub_no y cifra_respaldo en los estilos de mundo claro) rige solo
             con `maqueta.oficio` ≥ 2 (`maqueta3d.capa_de`): sin la clave, la capa de siempre.
  variables  `--subs-no` y `--cifra-respaldo` llegan a :root y a cada ventana de tinta solo con oficio 2; una maqueta
             anterior escribe el MISMO :root que antes (ni una variable nueva).
  tramos     con oficio 2 el tramo lleva sus cifras solo para medirlas (la cifra viva es zona ocupada) y capa.js deja ahí
             titulares y cifras en opacidad 0; con oficio 1 no lleva ninguna cifra, como siempre.
  M3D5       una cifra que ENTRA sobre una marca (sus primeros 0.5 s) falla con oficio 2 aunque compartan menos del 20 %
             del tiempo; con oficio 1 pasa como antes; y si la pisa después de entrar (< 20 %), pasa también con oficio 2.
  capa.js    (con node y un DOM de mentira) oficio 1 = la cuenta de siempre (medio alfa bajo el titular); oficio 2: el
             tallo se acorta, la tarjeta se corre de la cifra viva o sube encima, se apaga del todo lo que no cabe, la zona se anticipa
             0.2 s, todo es continuo (ningún salto entre cuadros ni entre píxeles) y seek puro (el orden no importa).
  capa.css   el respaldo de la cifra y `text-wrap: balance` del rótulo viven detrás de `.oficio-2`.
Exit 0 ok · 1 falla."""
import copy
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3  # noqa: E402
import maqueta_tramos as TR  # noqa: E402

F = []


def ok(cond, que):
    if not cond:
        F.append(que)


def leer(p):
    with open(p, encoding="utf-8") as fh:
        return json.load(fh)


FIX = os.path.join(RAIZ, "video", "maqueta", "fixture")
uno = leer(os.path.join(FIX, "maqueta.json"))
varios = leer(os.path.join(FIX, "tramos.json"))
E = M3.catalogo_estilos()

# ---------- estilos: capa.oficio rige solo desde su oficio ----------
claros = [k for k, e in E.items() if ((e["capa"].get("oficio") or {}).get("2") or {}).get("cifra_respaldo")]
ok(set(claros) >= {"dia", "color", "contorno"}, "estilos: día, color y contorno llevan capa.oficio.2.cifra_respaldo (hay: %s)" % claros)
ok(all(e["capa"].get("cifra_respaldo") is None for e in E.values()), "estilos: `cifra_respaldo` nunca va suelto en la capa (cambiaría los videos entregados): solo en capa.oficio")
for k in E:
    ok("oficio" not in M3.capa_de(k, 1) and "oficio" not in M3.capa_de(k, 2), "capa_de(%s): no devuelve el bloque `oficio`" % k)
    ok(M3.capa_de(k, 1) == {a: b for a, b in E[k]["capa"].items() if a != "oficio"}, "capa_de(%s, 1): la capa de siempre" % k)
for k in claros:
    ok(M3.capa_de(k, 1).get("sub_no") is None and M3.capa_de(k, 1).get("cifra_respaldo") is None, "capa_de(%s, 1): sin sub_no ni respaldo" % k)
    ok(0.5 <= M3.capa_de(k, 2).get("sub_no", 0) <= 0.7 and 0 < M3.capa_de(k, 2).get("cifra_respaldo", 0) <= 0.6, "capa_de(%s, 2): sub_no ≈ .55–.7 (m611 lo subió de .58 a .66) y respaldo" % k)
ok(M3.capa_de("noche", 2) == M3.capa_de("noche", 1), "noche (mundo oscuro) no cambia con el oficio")
ok(M3.capa_de("papel", 2).get("sub_no") == E["papel"]["capa"]["sub_no"] and M3.capa_de("papel", 2).get("cifra_respaldo") is None, "papel (tinta sobre claro): su sub_no de siempre y sin respaldo")
ok(M3.capa_de("no-existe", 2) == {}, "capa_de de un estilo que no existe: {}")


# ---------- variables CSS: :root y ventanas de tinta ----------
def raiz_de(m, formato="9:16"):
    T = tempfile.mkdtemp(prefix="capa-oficio-")
    try:
        M3.escribir_proyecto(m, formato, T)
        with open(os.path.join(T, "index.html"), encoding="utf-8") as fh:
            doc = fh.read()
        with open(os.path.join(T, "assets", "datos.js"), encoding="utf-8") as fh:
            datos = json.loads(fh.read().split("=", 1)[1].rstrip().rstrip(";"))
        return re.search(r":root \{[^}]*\}", doc).group(0), doc, datos
    finally:
        shutil.rmtree(T, ignore_errors=True)


try:
    r0, doc0, d0 = raiz_de(copy.deepcopy(uno))
    ok("--cifra-respaldo" not in r0 and "--subs-no" not in r0, "fixture (noche, sin oficio): ni --subs-no ni --cifra-respaldo en :root")
    ok(d0["oficio"] == 1, "fixture: MAQUETA.oficio = 1")
    r1, _, _ = raiz_de(dict(copy.deepcopy(uno), estilo="dia"))
    ok("--cifra-respaldo" not in r1 and "--subs-no" not in r1, "día SIN oficio: el :root de siempre (ni --subs-no ni --cifra-respaldo): %s" % r1[-120:])
    r2, _, d2 = raiz_de(dict(copy.deepcopy(uno), estilo="dia", oficio=2))
    c2 = M3.capa_de("dia", 2)
    ok("--subs-no: %s;" % c2["sub_no"] in r2 and "--cifra-respaldo: %s;" % c2["cifra_respaldo"] in r2, "día con oficio 2: --subs-no y --cifra-respaldo en :root: %s" % r2[-160:])
    ok(d2["oficio"] == 2, "día con oficio 2: MAQUETA.oficio = 2")
    r3, _, _ = raiz_de(dict(copy.deepcopy(uno), oficio=2))
    ok(r3 == r0, "noche con oficio 2: el mismo :root que sin oficio")
except Exception as e:  # noqa: BLE001
    F.append("escribir_proyecto reventó: %s: %s" % (type(e).__name__, e))

# ventanas de tinta (video con tramos de estilos distintos): la capa global
mix = copy.deepcopy(varios)
mix["mundos"]["pais"]["estilo"] = "dia"
tv1 = M3.resolver(TR.capa_global(mix), "9:16")["capa"]["tinta_ventanas"]
ok(bool(tv1) and all("subs-no" not in v["vars"] and "cifra-respaldo" not in v["vars"] for v in tv1), "tramos noche + día SIN oficio: las ventanas de tinta de siempre (sin --subs-no ni --cifra-respaldo)")
tv2 = M3.resolver(TR.capa_global(dict(mix, oficio=2)), "9:16")["capa"]["tinta_ventanas"]
ok(bool(tv2) and all(v["vars"].get("subs-no") == M3.capa_de("dia", 2)["sub_no"] and v["vars"].get("cifra-respaldo") == M3.capa_de("dia", 2)["cifra_respaldo"] for v in tv2),
   "tramos noche + día con oficio 2: la ventana del mundo de día sube --subs-no y pone --cifra-respaldo")
mix3 = copy.deepcopy(varios)
mix3["estilo"] = "dia"
mix3["mundos"]["pais"]["estilo"] = "noche"
tv3 = M3.resolver(TR.capa_global(dict(mix3, oficio=2)), "9:16")["capa"]["tinta_ventanas"]
ok(bool(tv3) and all(v["vars"].get("subs-no") == 0.38 and v["vars"].get("cifra-respaldo") == 0 for v in tv3), "tramos día + noche con oficio 2: la ventana del mundo de noche devuelve .38 y quita el respaldo")

# ---------- tramos: las cifras ocultas solo con oficio 2 ----------
try:
    for of in (1, 2):
        con = copy.deepcopy(varios) if of == 1 else dict(copy.deepcopy(varios), oficio=2)
        sub = next(s for i, s in TR.partir(con) if s["capa"]["cifras"])
        _, doc, dat = raiz_de(sub)
        clips = re.findall(r'<div id="cifra-\d+" class="clip marco"([^>]*)>', doc)
        if of == 1:
            ok(not clips and dat["capa"]["cifras"] == [], "tramo SIN oficio: ninguna cifra en el tramo (como siempre)")
        else:
            ok(bool(clips) and len(dat["capa"]["cifras"]) == len(clips) and dat["solo_mundo"] is True, "tramo con oficio 2: lleva sus cifras (capa.js las mide y no las dibuja: MAQUETA.solo_mundo): %s" % clips)
    _, doc, _ = raiz_de(dict(copy.deepcopy(uno), oficio=2))
    ok(re.search(r'<div id="cifra-0" class="clip marco" data-start', doc) is not None, "un mundo (sin tramos) con oficio 2: la cifra visible, como siempre")
except Exception as e:  # noqa: BLE001
    F.append("tramos reventó: %s: %s" % (type(e).__name__, e))

# ---------- M3D5: la cifra no entra sobre una marca (oficio 2) ----------
try:
    base = copy.deepcopy(uno)
    base["camara"] = [{"t": 0.0, "mira": "guatemala", "dist_km": 300, "azimut": 0, "elevacion": 60}]
    base["eventos"] = []
    base["capa"]["titulares"] = []
    base["capa"]["cifras"] = [{"t": 3.0, "hasta": 8.0, "valor": "210 km", "rotulo": "de falla encendida"}]
    S0 = M3.resolver(dict(base, marcas=[]), "9:16")
    l0 = S0["_set"].lugares["guatemala"]
    rejilla = [[round(l0["lon"] + dx * 0.08, 3), round(l0["lat"] + dy * 0.08, 3)] for dx in range(-16, 5) for dy in range(-16, 5)]
    R = M3.resolver(dict(base, marcas=[{"t": 1.0, "hasta": 8.0, "lugar": p, "texto": "Aquí"} for p in rejilla]), "9:16")
    Z = R["zona"]
    caja = M3.caja_cifra(R, R["capa"]["cifras"][0])
    proy = M3.proyector(M3.camara_en(R["camara"], 0), Z["W"], Z["H"], Z["H"] / 2 - Z["centro_y"])
    dentro = [(abs(p[0] - (caja[0] + caja[2]) / 2) + abs(p[1] - (caja[1] + caja[3]) / 2), rejilla[n]) for n, k in enumerate(R["marcas"])
              for p in [proy(k["x"], k["y"], k["z"])] if p and caja[0] + 20 < p[0] < caja[2] - 20 and caja[1] + 20 < p[1] < caja[3] - 20]
    ok(bool(dentro), "M3D5: no encontré un punto del país que caiga bajo la cifra con la cámara de prueba")
    if dentro:
        lugar = min(dentro)[1]
        A = {"mira": "guatemala", "dist_km": 300, "azimut": 0, "elevacion": 60}
        B = {"mira": [round(l0["lon"] - 1.6, 3), round(l0["lat"] - 1.3, 3)], "dist_km": 300, "azimut": 0, "elevacion": 60}
        marca = [{"t": 1.0, "hasta": 8.0, "lugar": lugar, "texto": "Aquí"}]
        tapa = lambda m: [x for x in M3.revisar_m(m, ["9:16"])[0] if "M3D5" in x and "tapa la marca" in x]
        # la cifra entra (3.0) con la marca debajo y la cámara se la lleva enseguida: < 20 % del tiempo que comparten
        entra = dict(base, marcas=marca, camara=[dict(A, t=0.0), dict(A, t=3.1), dict(B, t=3.6), dict(B, t=8.0)])
        f1, f2 = tapa(entra), tapa(dict(entra, oficio=2))
        ok(f1 == [], "M3D5: una cifra que entra sobre una marca < 20 %% del tiempo pasa SIN oficio (como antes): %s" % f1)
        ok(len(f2) == 1 and "mientras entra" in f2[0], "M3D5: con oficio 2 debía fallar «mientras entra»: %s" % f2)
        # la pisa un momento DESPUÉS de entrar (la cámara pasa por ahí): tolerado también con oficio 2
        luego = dict(base, marcas=marca, camara=[dict(B, t=0.0), dict(B, t=4.6), dict(A, t=5.1), dict(A, t=5.3), dict(B, t=5.8), dict(B, t=8.0)])
        g1, g2 = tapa(luego), tapa(dict(luego, oficio=2))
        ok(g1 == [] and g2 == [], "M3D5: pisarla < 20 %% después de la entrada pasa con y sin oficio: %s %s" % (g1, g2))
        # y debajo todo el tiempo falla en los dos (el gate de siempre)
        siempre = dict(base, marcas=marca, camara=[dict(A, t=0.0)])
        h1, h2 = tapa(siempre), tapa(dict(siempre, oficio=2))
        ok(len(h1) == 1 and "% del tiempo" in h1[0] and h1 == h2, "M3D5: debajo todo el tiempo falla igual con y sin oficio: %s %s" % (h1, h2))
        # en un tramo el filtro deja pasar las dos formas de «tapa la marca»
        ok("tapa la marca" in f2[0], "M3D5: el mensaje nuevo dice «tapa la marca» (lo conserva el filtro de un tramo)")
except Exception as e:  # noqa: BLE001
    F.append("M3D5 reventó: %s: %s" % (type(e).__name__, e))

# ---------- capa.css: lo nuevo, detrás de .oficio-2 ----------
with open(os.path.join(RAIZ, "video", "maqueta", "capa.css"), encoding="utf-8") as fh:
    css = fh.read()
ok(re.search(r"\.oficio-2 \.cifra \.rotulo \{[^}]*text-wrap: balance", css) is not None, "capa.css: text-wrap: balance del rótulo de la cifra detrás de .oficio-2 (m607)")
ok(re.search(r"\.oficio-2 \.cifra::before \{[^}]*var\(--cifra-respaldo, 0\)", css) is not None, "capa.css: el respaldo de la cifra detrás de .oficio-2 y de --cifra-respaldo (m604)")
ok(all(".oficio-2" in linea for linea in css.split("\n") if "cifra-respaldo" in linea and "{" in linea), "capa.css: --cifra-respaldo solo se usa en reglas .oficio-2")
ok(re.search(r"^\.cifra \.rotulo \{[^}]*balance", css, re.M) is None, "capa.css: la regla de siempre de .cifra .rotulo no cambia")
ok(re.search(r"#subs \.no \{ opacity: var\(--subs-no, \.38\)", css) is not None, "capa.css: sin --subs-no, el .38 de siempre")

# ---------- capa.js con node: un DOM de mentira ----------
ARNES = r"""
const fs = require('fs'), vm = require('vm');
const [ruta, entrada] = process.argv.slice(2);
const E = JSON.parse(entrada);
function correr(of, casos, solo, alto, ancha) {
  const Z = { W: 1080, H: 1920, izq: 85, corte: 30, banda_sin: 300, fin_marcas: 1282, iconos_y: ancha ? 1070 : 99999, iconos_x: ancha ? 900 : 1080, velo: 0.7, sup: 300 };
  const estilo = () => { const s = { _v: {} }; s.setProperty = (k, v) => { s._v[k] = v; }; s.removeProperty = (k) => { delete s._v[k]; }; return s; };
  const el = (o) => Object.assign({ style: estilo(), classList: { add() {}, toggle() {}, contains: () => false }, dataset: {}, parentNode: { dataset: {} },
    appendChild() {}, querySelector: () => null, querySelectorAll: () => [], offsetLeft: 0, offsetTop: 0, offsetWidth: 0, offsetHeight: 0 }, o || {});
  const tit = E.titulares.map((o) => el({ offsetTop: 256, offsetHeight: o.alto })), cif = E.cifras.map((o) => el({ offsetLeft: o.caja[0], offsetTop: o.caja[1], offsetWidth: o.caja[2], offsetHeight: o.caja[3] }));
  const card = el({ offsetWidth: ancha || E.card[0], offsetHeight: E.card[1] }), pin = el({ querySelector: () => card });
  const clases = [];
  const document = { documentElement: { classList: { add: (c) => clases.push(c) }, style: estilo() }, getElementById: () => null, querySelectorAll: () => [],
    createElement: () => el(), createTextNode: () => ({}), createElementNS: () => el(),
    querySelector: (s) => { let m; if ((m = /^#tit-(\d+) /.exec(s))) return tit[+m[1]]; if ((m = /^#cifra-(\d+) /.exec(s))) return cif[+m[1]]; if (/^#marca-/.test(s)) return pin; return null; } };
  const window = { MAQUETA: { oficio: of, solo_mundo: !!solo, zona: Z, dur: 30, marcas: [{ t: 0, hasta: 30, x: 0, y: 0, z: 0, alto: alto || E.alto, texto: 'x', sub: '' }], anotaciones: [],
    capa: { titulares: E.titulares, cifras: E.cifras, palabras: [], subs_hasta: 31, progreso: null } } };
  vm.runInNewContext(fs.readFileSync(ruta, 'utf8'), { window, document });
  const num = (s) => parseFloat(s);
  const uno = ([t, px, py]) => { window.__capa(t, () => [px, py]);
    const dx = /\+ (-?[\d.]+)px/.exec(card.style.transform || ''); return [num(pin.style.opacity), dx ? num(dx[1]) : null, pin.style._v['--alto'] === undefined ? null : num(pin.style._v['--alto'])]; };
  const sal = casos.map(uno);
  return { sal, clases, tit: tit.map((x) => x.style.opacity), cif: cif.map((x) => x.style.opacity) };
}
const out = {};
for (const k of Object.keys(E.corridas)) out[k] = correr(E.corridas[k].oficio, E.corridas[k].casos, E.corridas[k].solo, E.corridas[k].alto, E.corridas[k].ancha);
process.stdout.write(JSON.stringify(out));
"""

ALTO, CW, CH = 110, 300, 90
TIT = [{"t": 5.0, "hasta": 10.0, "alto": 180}]                       # su banda: 256 + 180 + 14 = 450
CIF = [{"t": 20.0, "hasta": 25.0, "caja": [85, 1020, 420, 250]}]     # x 85–505 · y 1020–1270
BANDA = 256 + 180 + 14


def node(corridas):
    ent = {"alto": ALTO, "card": [CW, CH], "titulares": TIT, "cifras": CIF, "corridas": corridas}
    T = tempfile.mkdtemp(prefix="capa-node-")
    try:
        with open(os.path.join(T, "arnes.js"), "w", encoding="utf-8") as fh:
            fh.write(ARNES)
        r = subprocess.run(["node", os.path.join(T, "arnes.js"), os.path.join(RAIZ, "video", "maqueta", "capa.js"), json.dumps(ent)], capture_output=True, text=True, timeout=120)
    finally:
        shutil.rmtree(T, ignore_errors=True)
    if r.returncode != 0:
        F.append("capa.js con node: %s" % (r.stderr.strip().splitlines() or ["?"])[-1][:300])
        return None
    return json.loads(r.stdout)


if not shutil.which("node"):
    F.append("falta node para probar capa.js")
else:
    cl = lambda x: min(1.0, max(0.0, x))
    # A · bajo el titular (t = 7, la banda en 450): el ancla baja de 760 a 480 px
    barrido_tit = [[7.0, 700.0, float(y)] for y in range(760, 479, -1)]
    # B · junto a la cifra viva (t = 22): el ancla viene de la derecha a la altura de la cifra y se mete debajo
    barrido_cif = [[22.0, float(x), 1240.0] for x in range(900, 250, -1)]
    # C · el tiempo: una pose que choca con el titular (entra en 5.0) y otra con la cifra (entra en 20.0), cuadro a cuadro
    tiempo_tit = [[round(4.5 + n / 30, 4), 700.0, 600.0] for n in range(0, 200)]      # 4.5 → 11.1 s
    tiempo_cif = [[round(19.5 + n / 30, 4), 600.0, 1240.0] for n in range(0, 200)]    # 19.5 → 26.1 s
    tiempo_bajo = [[round(19.5 + n / 30, 4), 300.0, 1150.0] for n in range(0, 200)]   # el punto bajo la cifra
    sueltos = [[7.0, 700.0, 630.0], [7.0, 700.0, 520.0], [15.0, 700.0, 1285.0], [15.0, 700.0, 1300.0], [15.0, 700.0, 1282.0], [15.0, 700.0, 800.0], [22.0, 300.0, 1150.0], [22.0, 600.0, 1240.0], [22.0, 300.0, 1017.0], [22.0, 300.0, 1027.0], [15.0, 700.0, 1288.0]]
    todo = barrido_tit + barrido_cif + tiempo_tit + tiempo_cif + tiempo_bajo + sueltos
    al_reves = list(reversed(todo))
    # una tarjeta ancha junto a la columna de iconos del 9:16 (no puede correrse): el ancla baja, pasa a la derecha de la cifra
    # y luego se acerca a ella hasta meterse debajo
    sube = [[22.0, 700.0, float(y)] for y in range(900, 1241)] + [[22.0, float(x), 1240.0] for x in range(700, 300, -1)] + [[round(19.5 + n / 30, 4), 700.0, 1240.0] for n in range(0, 200)]
    vivo = [[7.0, 700.0, 630.0], [22.0, 600.0, 1240.0], [7.0, 700.0, 800.0]]   # termina con el titular vivo (t = 7): su opacidad queda escrita
    R = node({"of1": {"oficio": 1, "casos": todo}, "of2": {"oficio": 2, "casos": todo}, "of2r": {"oficio": 2, "casos": al_reves},
              "sube": {"oficio": 2, "casos": sube, "ancha": 420},
              "corto": {"oficio": 2, "casos": [[15.0, 700.0, 800.0], [7.0, 700.0, 530.0]], "alto": 8},
              "t1": {"oficio": 1, "casos": vivo, "solo": True}, "t2": {"oficio": 2, "casos": vivo, "solo": True}, "g2": {"oficio": 2, "casos": vivo}})
    if R:
        # una marca con el tallo más corto que el mínimo (`alto: 8`) conserva el suyo: no se alarga a 18
        ok(R["corto"]["sal"] == [[1, 0, 8], [0, 0, 8]], "capa.js oficio 2: un tallo de 8 px sigue de 8 px (libre y contra el titular): %s" % R["corto"]["sal"])
        # lo que no puede correrse SUBE: la tarjeta queda encima de la cifra (su borde de abajo en el aire de la caja) con el tallo más largo
        ss = R["sube"]["sal"]
        op, dx, alto = ss[340]   # t = 22, ancla (700, 1240)
        ok(op == 1 and abs((1240 - alto) - (1020 - 28)) < 0.02 and abs(dx - (890 - 910)) < 0.02, "capa.js oficio 2: la tarjeta que no puede correrse sube encima de la cifra: %s" % ((op, dx, alto),))
        ok(ss[0] == [1, 0, ALTO], "capa.js oficio 2: lejos de la cifra, la tarjeta ancha de siempre: %s" % ss[0])
        ok(ss[341 + 399][0] == 0, "capa.js oficio 2: con el ancla bajo la cifra no hay a dónde subir: se apaga: %s" % ss[341 + 399])
        for nombre, serie in (("ancla que baja junto a la cifra", ss[:341]), ("ancla que se acerca a la cifra", ss[341:741]), ("cifra que entra y sale junto a la tarjeta", ss[741:])):
            d_op = max(abs(a[0] - b[0]) for a, b in zip(serie, serie[1:]))
            d_dx = max(abs(a[1] - b[1]) for a, b in zip(serie, serie[1:]))
            d_al = max(abs(a[2] - b[2]) for a, b in zip(serie, serie[1:]))
            # (el margen derecho se angosta 157 px en 40 px de bajada junto a los iconos: 3.9 px por px, de a poco)
            ok(d_op <= 0.2 and d_dx <= (157 / 40 + 1.05 if "baja" in nombre else 1.05) and d_al <= (2 * 138 / 22 + 1.05 if "cifra que" not in nombre else 30), "capa.js oficio 2 · %s: sin saltos (Δopacidad %.3f, Δcorrimiento %.2f, Δtallo %.2f px por paso)" % (nombre, d_op, d_dx, d_al))
        en20 = ss[741 + 15]   # t = 20.0: la cifra entra y la tarjeta ya subió
        ok(en20[0] == 1 and abs((1240 - en20[2]) - (1020 - 28)) < 0.02, "capa.js oficio 2: al entrar la cifra la tarjeta ya está arriba: %s" % en20)
        # un tramo (solo_mundo): con oficio 2 titulares y cifras se miden y no se dibujan; con oficio 1, como siempre
        ok(R["t2"]["tit"] == ["0"] and R["t2"]["cif"] == ["0"], "capa.js: en un tramo con oficio 2 los titulares y las cifras van en opacidad 0: %s %s" % (R["t2"]["tit"], R["t2"]["cif"]))
        ok(R["t1"]["tit"] == ["1.000"] and R["g2"]["tit"] == ["1.000"], "capa.js: fuera de un tramo, o con oficio 1, el titular vivo se dibuja: %s %s" % (R["t1"]["tit"], R["g2"]["tit"]))
        ok(R["t2"]["sal"] == R["g2"]["sal"], "capa.js: en un tramo las marcas esquivan igual que con la capa a la vista (los textos ocultos se miden)")
        o1, o2 = R["of1"]["sal"], R["of2"]["sal"]
        ok(R["of1"]["clases"] == [] and R["of2"]["clases"] == ["oficio-2"], "capa.js: la clase oficio-2 en <html> solo con oficio 2: %s %s" % (R["of1"]["clases"], R["of2"]["clases"]))
        # oficio 1: la cuenta de siempre (capa.js de antes: el titular pesa de golpe en su ventana; rampas de 40 y 60 px; sin --alto)
        for (t, px, py), (op, dx, alto) in zip(todo, o1):
            banda = BANDA if 5.0 <= t < 10.0 else 300
            esp = cl((py - ALTO - CH - banda) / 40 + 1) * cl((1282 - py) / 60 + 1)
            margen = min(0.0, (1080 - 30 - 3) - (px + CW / 2)) + max(0.0, (85 - 25) - (px - CW / 2))   # la tarjeta no se sale de los márgenes
            if abs(op - esp) > 0.0006 or alto is not None or abs(dx - margen) > 0.006:
                ok(False, "capa.js oficio 1 debía dar la cuenta de siempre en t=%s p=(%s, %s): %s frente a %.3f" % (t, px, py, (op, dx, alto), esp)); break
        ok(0.3 < o1[todo.index([7.0, 700.0, 630.0])][0] < 0.7, "capa.js oficio 1: bajo el titular queda a medio alfa (el defecto de siempre)")
        # oficio 2 · seek puro: el mismo cuadro pedido en otro orden da lo mismo
        ok(R["of2r"]["sal"] == list(reversed(o2)), "capa.js oficio 2: seek puro (los mismos cuadros en orden inverso dan lo mismo)")
        v = lambda caso: o2[todo.index(caso)]
        # el tallo se acorta y la tarjeta sigue entera
        op, dx, alto = v([7.0, 700.0, 630.0])
        ok(op == 1 and abs(alto - (630 - CH - BANDA)) < 0.02, "capa.js oficio 2: bajo el titular el tallo se acorta (%.0f px) y la tarjeta queda entera: %s" % (630 - CH - BANDA, (op, dx, alto)))
        op, dx, alto = v([7.0, 700.0, 520.0])
        ok(op == 0 and alto == 18, "capa.js oficio 2: si ni con el tallo mínimo cabe, se apaga del todo: %s" % ((op, dx, alto),))
        ok(v([15.0, 700.0, 800.0]) == [1, 0, ALTO], "capa.js oficio 2: sin nada que esquivar, la marca de siempre: %s" % v([15.0, 700.0, 800.0]))
        ok(v([15.0, 700.0, 1282.0])[0] == 1 and v([15.0, 700.0, 1300.0])[0] == 0 and 0 < v([15.0, 700.0, 1285.0])[0] < 1 and v([15.0, 700.0, 1288.0])[0] == 0, "capa.js oficio 2: el ancla en la banda de abajo se apaga en 6 px (no en 60)")
        # la cifra viva: la tarjeta se corre a su derecha sin soltar el tallo; el punto bajo la cifra se apaga
        op, dx, alto = v([22.0, 600.0, 1240.0])
        ok(op == 1 and abs((600 - CW / 2 + dx) - (505 + 28)) < 0.02, "capa.js oficio 2: la tarjeta se corre a la derecha de la cifra con su aire: %s" % ((op, dx, alto),))
        ok(v([22.0, 300.0, 1150.0])[0] == 0, "capa.js oficio 2: el rótulo cuyo punto queda bajo la cifra se apaga: %s" % v([22.0, 300.0, 1150.0]))
        ok(v([22.0, 300.0, 1017.0])[0] == 1 and v([22.0, 300.0, 1027.0])[0] == 0, "capa.js oficio 2: el punto en el borde de la caja de la cifra (por fuera) se ve entero; 7 px adentro, apagado: %s %s" % (v([22.0, 300.0, 1017.0]), v([22.0, 300.0, 1027.0])))
        # nunca a medio alfa en una pose quieta lejos de los bordes de la zona, y la zona se ANTICIPA: cuando el titular o
        # la cifra entran (t = 5.0, 20.0) el rótulo ya está en su sitio o apagado
        s_tit = o2[len(barrido_tit) + len(barrido_cif):][:200]
        en5 = s_tit[[c[0] for c in tiempo_tit].index(5.0)]
        ok(en5[0] == 1 and abs(en5[2] - (600 - CH - BANDA)) < 0.02, "capa.js oficio 2: al entrar el titular (t = 5.0) el tallo ya está acortado: %s" % en5)
        ok(s_tit[0] == [1, 0, ALTO] and s_tit[-1] == [1, 0, ALTO], "capa.js oficio 2: lejos de la ventana del titular, la marca de siempre: %s %s" % (s_tit[0], s_tit[-1]))
        s_cif = o2[len(barrido_tit) + len(barrido_cif) + 200:][:200]
        en20 = s_cif[[c[0] for c in tiempo_cif].index(20.0)]
        ok(en20[0] == 1 and abs((600 - CW / 2 + en20[1]) - (505 + 28)) < 0.02, "capa.js oficio 2: al entrar la cifra (t = 20.0) la tarjeta ya se corrió: %s" % en20)
        s_bajo = o2[len(barrido_tit) + len(barrido_cif) + 400:][:200]
        ops = [x[0] for x in s_bajo]
        ok(s_bajo[[c[0] for c in tiempo_bajo].index(20.0)][0] == 0 and ops[0] == 1 and ops[-1] == 1, "capa.js oficio 2: el punto bajo la cifra ya está apagado cuando la cifra entra y vuelve cuando se va")
        medio = [n for n, x in enumerate(ops) if 0 < x < 1]
        ok(0 < len(medio) <= 2 * 7, "capa.js oficio 2: apagarse y volver toma < 0.25 s cada vez (%d cuadros a medio alfa de 30 por segundo)" % len(medio))
        # continuidad: ni la opacidad, ni el corrimiento ni el tallo saltan de un píxel (o de un cuadro) al siguiente
        for nombre, serie, tope_op, tope_px in (("ancla que sube hacia el titular", o2[:len(barrido_tit)], 1 / 6 + 0.002, 1.05), ("ancla que se mete bajo la cifra", o2[len(barrido_tit):][:len(barrido_cif)], 1 / 6 + 0.002, 2 * 138 / 22 + 1.05),
                                                ("titular que entra y sale", s_tit, 0.2, 30), ("cifra que entra y sale", s_cif, 0.2, 60), ("cifra sobre el punto", s_bajo, 0.2, 60)):
            d_op = max(abs(a[0] - b[0]) for a, b in zip(serie, serie[1:]))
            d_dx = max(abs(a[1] - b[1]) for a, b in zip(serie, serie[1:]))
            d_al = max(abs(a[2] - b[2]) for a, b in zip(serie, serie[1:]))
            ok(d_op <= tope_op and d_dx <= tope_px and d_al <= tope_px, "capa.js oficio 2 · %s: sin saltos (Δopacidad %.3f ≤ %.3f, Δcorrimiento %.2f, Δtallo %.2f ≤ %s px por paso)" % (nombre, d_op, tope_op, d_dx, d_al, tope_px))
        # y en el barrido hacia el titular, mientras cabe con el tallo mínimo, nunca baja de opacidad 1
        cabe = [o for (t, px, py), o in zip(barrido_tit, o2) if py - 18 - CH >= BANDA]
        ok(all(o[0] == 1 for o in cabe), "capa.js oficio 2: mientras cabe con el tallo acortado, la tarjeta va entera (nunca a medio alfa)")

if F:
    print("maqueta_capa_oficio: %d FALLA(S)" % len(F))
    for x in F:
        print("  ✗", x)
    sys.exit(1)
print("maqueta_capa_oficio: OK (estilos por oficio, variables, tramos, M3D5 con la entrada de la cifra, capa.js y capa.css)")
