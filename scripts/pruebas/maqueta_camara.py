#!/usr/bin/env python3
"""LA CÁMARA CONTINUA de la maqueta 3D (m596, oficio ≥ 2; sin render):

  paridad    `camaraEn` de video/maqueta/motor.js (con node: el bloque de la cámara tal cual, sin three.js) y
             `maqueta3d.camara_en` dan el mismo número (< 1e-6) en ≥ 200 instantes, con oficio 1 y con oficio 2, sobre
             maquetas reales (4 pilotos de sesiones/_piloto_oficio y 2 entregadas tratadas en memoria como oficio 2,
             tramo por tramo) y un caso sintético (punto de paso, `para`, pausa escrita, giro que cruza ±180°, un móvil)
  oficio 1   sin `oficio` las claves resueltas no llevan `curva` ni `para` y `camara_en` da EXACTAMENTE lo de antes: la
             muestra congelada de 5 entregadas (sha256 de 200 instantes por tramo, sacada con el código anterior a m596)
  curva      con oficio 2: pasa por cada clave; velocidad cero en la primera, la última, la de `para: true` y junto a un
             móvil; una clave intermedia que sigue en el mismo sentido NO frena; dos claves iguales = vuelo quieto;
             sin sobrepaso (cada parámetro dentro del intervalo de sus dos claves); la distancia en logaritmo (a mitad de
             un vuelo de ×4, la media geométrica); el pico de cada vuelo ≤ 1.5 veces su media (`curva_pico` acota el
             muestreado) y `velocidades_camara` nunca supera la cuenta de la curva de siempre (lo que pasaba M3D3 pasa)
  resolver   `para` que no es booleano falla M3D3; con oficio 2 cada clave lleva `curva: 2` y `para` solo si es true
  usuarios   maqueta_encuadre.velocidades es velocidades_camara; mundo_placa (la cámara por cuadro de la placa y de
             Blender) es camara_en con la curva; maqueta_blender resuelve la maqueta con maqueta3d y mueve su cámara con
             camara_en (sin interpolación propia)
Exit 0 ok · 1 falla. Uso: python3 scripts/pruebas/maqueta_camara.py"""
import copy
import hashlib
import json
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3  # noqa: E402
import maqueta_encuadre as EN  # noqa: E402

F = []
CAMPOS = ("x", "y", "alt", "dist", "azimut", "elevacion", "fov")
N = 200


def ok(cond, que):
    if not cond:
        F.append(que)


def leer(p):
    with open(p, encoding="utf-8") as fh:
        return json.load(fh)


def claves_de(m, formato="9:16"):
    """[(nombre, claves resueltas, dur)] de cada tramo de la maqueta."""
    out = []
    for info, sub in EN.partes(M3, m):
        R = M3.resolver(sub, formato)
        out.append(("%s#%s" % (info.get("id"), info["n"]), R["camara"], R["dur"]))
    return out


def instantes(dur, n=N):
    return [dur * k / (n - 1.0) for k in range(n)]


# ---------- el caso sintético ----------
def sintetico(oficio):
    def k(t, x, y, dist, az, el, fov=50, **o):
        c = {"t": t, "x": x, "y": y, "alt": 0.0, "lev": 0.0, "dist": dist, "dist_km": dist * 2.0, "cerca": 0.5,
             "azimut": az, "elevacion": el, "fov": fov}
        c.update(o)
        if oficio >= 2:
            c["curva"] = 2
        return c
    cl = [k(0, 0, 0, 100, 150, 40), k(2, 10, 5, 50, 170, 45),          # el giro sigue en el mismo sentido: punto de paso
          k(3.5, 20, 10, 25, 190, 50, 45), k(5, 20, 10, 25, 190, 50, 45),   # 190 = cruza ±180° sin normalizar; luego la PAUSA escrita
          k(5, 20, 10, 25, 190, 50, 45),                                   # una clave repetida en el mismo t (un tramo que abre)
          k(7, 30, 0, 12, 200, 60, 40), k(9, 40, -5, 6, 260, 70, 40),
          k(11, 41, -6, 6, 280, 71, 40, para=True), k(13, 50, -10, 3, 300, 75, 35),
          k(15, 55, -12, 3, 305, 76, 35, sigue={"x0": 55, "y0": -12, "vx": 1.5, "vy": 0.5, "lev": 0}),
          k(17, 60, -11, 3, 310, 77, 35), k(20, 62, -9, 1.5, 330, 80, 30)]
    if oficio < 2:
        for c in cl:
            c.pop("para", None)
    for c in cl:
        if c.get("sigue"):
            A = c["sigue"]
            c["_pos"] = (lambda A: lambda t: (A["x0"] + A["vx"] * t, A["y0"] + A["vy"] * t, 0.0))(A)
    return cl


# ---------- motor.js con node: el bloque de la cámara tal cual ----------
def bloque_camara():
    with open(os.path.join(RAIZ, "video", "maqueta", "motor.js"), encoding="utf-8") as fh:
        src = fh.read()
    a, b = src.index("const CL = M.camara;"), src.index("let CAM = null;")
    return src[a:b]


ARNES = r"""
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const altura = () => 0;
const anclaEn = (A, t) => ({ x: A.x0 + A.vx * t, y: A.y0 + A.vy * t, lev: 0 });   // el móvil del caso sintético
function hacer(M) {
%s
  return camaraEn;
}
const ent = JSON.parse(require("fs").readFileSync(process.argv[2], "utf8")), out = {};
for (const [nombre, c] of Object.entries(ent)) {
  const cam = hacer({ camara: c.claves });
  out[nombre] = c.ts.map((t) => { const r = cam(t); return [r.x, r.y, r.alt, r.dist, r.az, r.el, r.fov]; });
}
console.log(JSON.stringify(out));
"""


def node(casos):
    T = tempfile.mkdtemp(prefix="camara-node-")
    try:
        with open(os.path.join(T, "arnes.js"), "w", encoding="utf-8") as fh:
            fh.write(ARNES % bloque_camara())
        with open(os.path.join(T, "ent.json"), "w", encoding="utf-8") as fh:
            json.dump(casos, fh)
        r = subprocess.run(["node", os.path.join(T, "arnes.js"), os.path.join(T, "ent.json")], capture_output=True, text=True, timeout=180)
        if r.returncode != 0:
            F.append("motor.js con node: %s" % (r.stderr.strip().splitlines() or ["?"])[-1][:300])
            return {}
        return json.loads(r.stdout)
    finally:
        shutil.rmtree(T, ignore_errors=True)


def para_js(cl):
    return [{k: v for k, v in c.items() if k != "_pos"} for c in cl]


def toca_movil(cl, t):
    """True si en t la cámara vuela de o hacia una clave que sigue algo que se mueve (en las maquetas reales, motor.js
    lo busca con anclaEn de verdad: aquí solo se comparan los parámetros que no dependen del móvil)."""
    i = 0
    while i < len(cl) - 2 and t > cl[i + 1]["t"]:
        i += 1
    return any(cl[j].get("sigue") for j in range(max(0, i - 1), min(len(cl), i + 3)))


PILOTOS = ["el-trebol", "cocinar-lena-pueblo-100", "volcanes-en-fila", "mitch-1998"]
ENTREGADAS_2 = ["2026-11-17-avenida-reforma", "2026-11-25-chixoy-hasta-tu-casa"]   # en memoria con oficio 2 (avenida: sigue a un móvil)
casos, py = {}, {}
for oficio in (1, 2):
    cl = sintetico(oficio)
    ts = instantes(21.0, 420) + [c["t"] for c in cl] + [c["t"] + 1e-4 for c in cl]
    casos["sint-%d" % oficio] = {"claves": para_js(cl), "ts": ts}
    py["sint-%d" % oficio] = (cl, ts, False)
reales = [("piloto " + s, leer(os.path.join(RAIZ, "sesiones", "_piloto_oficio", s, "maqueta.json"))) for s in PILOTOS]
for s in ENTREGADAS_2:
    m = leer(os.path.join(RAIZ, "videos3d", s, "maqueta.json"))
    reales.append(("entregada %s (oficio 1)" % s, copy.deepcopy(m)))
    reales.append(("entregada %s (oficio 2)" % s, dict(m, oficio=2)))
for nombre, m in reales:
    for tn, cl, dur in claves_de(m):
        clave = "%s · %s" % (nombre, tn)
        ts = instantes(dur)
        casos[clave] = {"claves": para_js(cl), "ts": ts}
        py[clave] = (cl, ts, True)

if not shutil.which("node"):
    F.append("falta node para probar motor.js")
else:
    J = node(casos)
    peor, n_cmp = 0.0, 0
    for clave, (cl, ts, real) in py.items():
        filas = J.get(clave) or []
        ok(len(filas) == len(ts), "%s: node devolvió %d instantes de %d" % (clave, len(filas), len(ts)))
        for t, fj in zip(ts, filas):
            c = M3.camara_en(cl, t)
            sin_pos = real and toca_movil(cl, t)
            for q, vj in zip(CAMPOS, fj):
                if sin_pos and q in ("x", "y", "alt"):
                    continue
                d = abs(c[q] - vj)
                n_cmp += 1
                if d > peor:
                    peor = d
                if d >= 1e-6:
                    F.append("%s, t = %.3f s: %s es %.9g en Python y %.9g en motor.js" % (clave, t, q, c[q], vj))
                    break
    ok(n_cmp > 30000, "paridad: muy pocas comparaciones (%d)" % n_cmp)
    ok(sum(1 for k in py if "(oficio 2)" in k or k.startswith("piloto")) >= 20, "paridad: menos de 20 tramos de oficio 2")
    ok(any(c.get("sigue") for k, (cl, _, _) in py.items() if "(oficio 2)" in k for c in cl), "paridad: ninguna maqueta real de oficio 2 sigue a un móvil")

# ---------- oficio 1: la muestra congelada (sacada con maqueta3d.py de HEAD antes de m596) ----------
CONGELADA = {"2026-11-14-terremoto-1976": "0ea89c3c33bbd599", "2026-11-17-avenida-reforma": "b09d91ccf4b58635",
             "2026-11-17-el-trebol": "83e9a8f635141dea", "2026-11-20-cocinar-lena-pueblo-100": "9cd0d06ba6dc7fc8",
             "2026-11-29-mitch-1998": "384afb2dd70802ef"}
for s, h in CONGELADA.items():
    m = leer(os.path.join(RAIZ, "videos3d", s, "maqueta.json"))
    filas = []
    for info, sub in EN.partes(M3, m):
        R = M3.resolver(sub, "9:16")
        ok(all("curva" not in c and "para" not in c for c in R["camara"]), "%s: sin oficio, una clave resuelta lleva `curva` o `para`" % s)
        for t in instantes(R["dur"], 200):
            c = M3.camara_en(R["camara"], t)
            filas.append([round(c[q], 9) for q in ("x", "y", "alt", "dist", "dist_km", "azimut", "elevacion", "fov")])
    ok(hashlib.sha256(json.dumps(filas).encode()).hexdigest()[:16] == h, "%s: con oficio 1 la cámara cambió (muestra congelada)" % s)

# ---------- la curva con oficio 2 ----------
cl = sintetico(2)
viejo = sintetico(1)
paso = 1e-3


def vel(cl, t, q):
    a, b = M3.camara_en(cl, max(0.0, t - paso)), M3.camara_en(cl, t + paso)
    return (b[q] - a[q]) / (2 * paso) if t > paso else (b[q] - M3.camara_en(cl, t)[q]) / paso


for c in cl:
    r = M3.camara_en(cl, c["t"])
    p = c["_pos"](c["t"]) if c.get("_pos") else (c["x"], c["y"], c["alt"])
    ok(all(abs(r[q] - c[q]) < 1e-9 for q in ("dist", "azimut", "elevacion", "fov")) and abs(r["x"] - p[0]) < 1e-9 and abs(r["y"] - p[1]) < 1e-9,
       "curva: la cámara no pasa por la clave de t = %g" % c["t"])
ok(all(abs(M3.camara_en(cl, 1e-4)[q] - cl[0][q]) < 1e-6 for q in ("x", "azimut", "dist")), "curva: la primera clave no sale suave")
ok(all(abs(M3.camara_en(cl, 20 - 1e-4)[q] - cl[-1][q]) < 1e-6 for q in ("x", "azimut", "dist")), "curva: la última clave no llega suave")
ok(abs(vel(cl, 2.0, "azimut")) > 5 and abs(vel(viejo, 2.0, "azimut")) < 0.05, "curva: la clave de t = 2 (el giro sigue) frena con oficio 2 o no frenaba antes")
ok(all(abs(M3.camara_en(cl, 11 + s_)[q] - cl[7][q]) < 1e-6 for s_ in (-1e-4, 1e-4) for q in ("x", "y", "azimut", "dist", "elevacion")),
   "curva: `para: true` (t = 11) no detiene la cámara")
qa = [M3.camara_en(cl, 3.5 + 1.5 * k / 20.0) for k in range(21)]
ok(all(abs(c[q] - qa[0][q]) < 1e-12 for c in qa for q in CAMPOS), "curva: dos claves iguales (3.5 → 5 s) no dan un vuelo quieto")
# sin sobrepaso: cada parámetro dentro del intervalo de sus dos claves
for i in range(len(cl) - 1):
    a, b = cl[i], cl[i + 1]
    if b["t"] <= a["t"] or a.get("sigue") or b.get("sigue"):
        continue
    for k in range(1, 50):
        c = M3.camara_en(cl, a["t"] + (b["t"] - a["t"]) * k / 50.0)
        for q in ("x", "y", "dist", "azimut", "elevacion", "fov"):
            lo, hi = min(a[q], b[q]), max(a[q], b[q])
            if not lo - 1e-9 <= c[q] <= hi + 1e-9:
                F.append("curva: %s sale de [%g, %g] entre las claves de %g y %g s (%g)" % (q, lo, hi, a["t"], b["t"], c[q]))
                break
# la distancia en logaritmo: a mitad de un vuelo aislado de 100 → 25 (con las dos puntas quietas) la media geométrica
dos = [dict(cl[0], t=0.0, dist=100.0, para=True), dict(cl[0], t=2.0, dist=25.0, para=True)]
ok(abs(M3.camara_en(dos, 1.0)["dist"] - 50.0) < 1e-9, "curva: a mitad de un acercamiento ×4 la distancia no es la media geométrica (%g)" % M3.camara_en(dos, 1.0)["dist"])
ok(abs(M3.camara_en([dict(c, curva=None) for c in dos], 1.0)["dist"] - 62.5) < 1e-9, "oficio 1: la distancia ya no es lineal")
# el pico: ≤ 1.5 veces la media y curva_pico acota el muestreado; velocidades_camara ≤ la curva de siempre
for i in range(len(cl) - 1):
    a, b = cl[i], cl[i + 1]
    h = b["t"] - a["t"]
    if h <= 0:
        continue
    for q in ("x", "azimut", "elevacion", "ldist"):
        media = abs(M3._curva_v(b, q) - M3._curva_v(a, q)) / h
        pk = M3.curva_pico(cl, i, q)
        ok(pk <= 1.5 * media + 1e-9, "curva: pico de %s entre %g y %g s = %.3f > 1.5 × %.3f" % (q, a["t"], b["t"], pk, media))
        if not (q == "x" and (a.get("sigue") or b.get("sigue"))):
            vs = [M3._curva_v(M3.camara_en(cl, a["t"] + h * k / 400.0), q) for k in range(401)]
            mu = max(abs(v1 - v0) / (h / 400.0) for v0, v1 in zip(vs, vs[1:]))
            ok(mu <= pk * 1.01 + 1e-6, "curva: el pico muestreado de %s entre %g y %g s (%.3f) pasa curva_pico (%.3f)" % (q, a["t"], b["t"], mu, pk))
    nuevas, viejas = M3.velocidades_camara(cl, i), M3.velocidades_camara(viejo, i)
    for (nm, vn, _), (_, vv, _) in zip(nuevas, viejas):
        ok(vn <= vv + 1e-9, "M3D3: %s de la clave %d a la %d es más rápido con la curva continua (%.3f > %.3f)" % (nm, i, i + 1, vn, vv))

# ---------- resolver ----------
FIX = leer(os.path.join(RAIZ, "video", "maqueta", "fixture", "maqueta.json"))
m2 = copy.deepcopy(FIX)
m2["oficio"] = 2
if len(m2["camara"]) >= 3:
    m2["camara"][1]["para"] = True
R2 = M3.resolver(m2, "9:16")
ok(all(c.get("curva") == 2 for c in R2["camara"]), "resolver: con oficio 2 una clave sin `curva: 2`")
ok([bool(c.get("para")) for c in R2["camara"]] == [bool(c.get("para")) for c in m2["camara"]], "resolver: `para: true` no llega a la clave resuelta")
R1 = M3.resolver(copy.deepcopy(FIX), "9:16")
ok(all("curva" not in c and "para" not in c for c in R1["camara"]), "resolver: sin oficio una clave lleva `curva` o `para`")
m3 = copy.deepcopy(m2)
m3["camara"][0]["para"] = "sí"
try:
    M3.resolver(m3, "9:16")
    F.append("resolver: `para: \"sí\"` no falla")
except M3.Falla as e:
    ok(e.args[0] == "M3D3" if e.args else False, "resolver: `para` no booleano falla, pero no con M3D3 (%s)" % (e.args,))

# ---------- quienes usan la cámara ----------
for i in range(len(R2["camara"]) - 1):
    ok(EN.velocidades(M3, R2["camara"], i) == M3.velocidades_camara(R2["camara"], i), "encuadre: velocidades no es velocidades_camara (vuelo %d)" % i)
S2 = R2["_set"]
P = M3.mundo_placa(R2, S2)
for n in (0, len(P["cam"]) // 3, len(P["cam"]) - 1):
    c = M3.camara_en(R2["camara"], n / R2["fps"])
    ok(all(abs(P["cam"][n][k] - round(c[q], 4)) < 1e-9 for k, q in enumerate(("dist", "azimut", "elevacion", "fov", "x", "y", "alt"))),
       "mundo_placa: la cámara del cuadro %d no es la de camara_en con la curva" % n)
with open(os.path.join(RAIZ, "scripts", "maqueta_blender.py"), encoding="utf-8") as fh:
    bl = fh.read()
ok("M3D.resolver(" in bl and "M3D.camara_en(R[\"camara\"], t)" in bl, "maqueta_blender: ya no resuelve con maqueta3d o no mueve su cámara con camara_en")
ok(not re.search(r"cos\(math\.pi \* u\)|e = -\(math\.cos", bl), "maqueta_blender: interpola la cámara por su cuenta")
for f in ("maqueta_escena.py", "maqueta_contraste.py", "maqueta_encuadre.py", "maqueta_tramos.py"):
    with open(os.path.join(RAIZ, "scripts", f), encoding="utf-8") as fh:
        ok(not re.search(r"e = -\(math\.cos\(math\.pi", fh.read()), "%s: interpola la cámara por su cuenta (usa camara_en)" % f)

if F:
    print("maqueta_camara: %d falla(s)" % len(F))
    for f in F[:40]:
        print("  ✗", f)
    sys.exit(1)
print("maqueta_camara: OK (paridad motor.js/Python con oficio 1 y 2, oficio 1 congelado, curva continua, resolver y usuarios)")
