#!/usr/bin/env python3
"""Mejoras de la mesa aplicadas el 2026-11-20 (memoria/mejoras.json), una prueba por mejora. Sin render de HyperFrames; las
miniaturas se prueban en node con un three.js de mentira (solo registra lo que el módulo y el runtime le piden).

  m425/m452  una cita con sello se dibuja (el bucle de palabras de la cita ya no pisa el ancho `w` que usa sello_sobre)
  m435       el sello va marcado data-layout-allow-occlusion (tapa a propósito el filo de su tarjeta)
  m391       el retrato de una ficha persona cuenta como la misma imagen que su foto: aviso YT15/MV3 si sale > 2 veces
  m437       MV13 no propone `limpia` cuando replegaría una pieza antes de su tiempo de lectura (MV8)
  m393       un sonido de módulo con `por` suena una vez por elemento de sus datos (y la ficha lo valida)
  m395       `ejemplos` en la ficha: una fila de la hoja por variante (y sus requeridos se validan)
  m398       minitiendas: losa del tamaño de la rejilla que crece con la primera tienda, tiendas altas
  m399       MESA_3D `foco`: la cámara mira a la zona y el giro único pivota en ella

Uso: python3 scripts/pruebas/mesa_mejoras.py   · exit 0 ok · 1 falla
"""
import copy
import json
import os
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import mesa as MS          # noqa: E402
import mesa_modulo as MM   # noqa: E402
import video_hf as VH      # noqa: E402

F = []


def ok(cond, que):
    if not cond:
        F.append(que)


voz = ("Rodrigo Rosenberg grabó un video en su oficina. Ese video lo vio todo el país, dijo el periodista. "
       "Después Rosenberg habló de su miedo y lo dejó escrito. Al final Rosenberg ya no estaba.")
pal = [{"text": w, "start": round(0.38 * k, 2), "end": round(0.38 * k + 0.32, 2)} for k, w in enumerate(voz.split())]
dur = pal[-1]["end"] + 0.6
tmp = tempfile.mkdtemp(prefix="mesa_mejoras_")
os.makedirs(os.path.join(tmp, "fotos"))
open(os.path.join(tmp, "fotos", "rosen.jpg"), "wb").write(b"x")
json.dump({"id": "rosen", "archivo": "fotos/rosen.jpg", "credito": "Archivo", "retrato_de": "Rodrigo Rosenberg", "tamano": [800, 800]},
          open(os.path.join(tmp, "fotos", "rosen.json"), "w"))
ELENCO = [{"nombre": "Rodrigo Rosenberg", "claves": ["Rosenberg"], "foto": "fotos/rosen.jpg"}]


def contexto():
    es = [{"n": 1, "clave": "e1", "tipo": "foto", "dur": dur, "fin_voz": dur - 0.3, "palabras": copy.deepcopy(pal), "acto": 2}]
    ctx = {"trabajo": tmp, "E": {"colores": {"bg": "#16181D", "fondo_acto2": "#0B0C0E", "ink": "#F6F2E8", "a1": "#F08A4B", "a2": "#91908D",
                                             "a3": "#975B38", "tinta_acento": "#1A1208"}},
           "es": es, "offs": [0.0], "total": dur, "Y": {}, "st": {}, "por_clave": {"e1": 0},
           "caps": [{"numero": 1, "idx": [0], "titulo": "", "ini": 0.0, "fin": dur}], "elenco": copy.deepcopy(ELENCO), "respaldo": [],
           "hechos": {}, "hechos_de": {}, "reglas": VH.REGLAS}
    C = ctx["C"] = VH.colores_v(ctx["E"])
    css = VH.CSS
    for k, v in sorted(C.items(), key=lambda kv: -len(kv[0])):
        css = css.replace("$" + k, v)
    ctx["css"] = css
    return ctx


def mesa(golpes):
    ctx = contexto()
    P = {"mesas": [{"escenas": ["e1"], "titulo": "El video", "golpes": copy.deepcopy(golpes)}]}
    mesas, f0 = MS.resolver(ctx, P)
    return ctx, P, mesas, f0


# ---------- m425/m452 + m435: cita con sello ----------
CITA = {"tipo": "cita", "dice": "Ese video", "texto": "Ese video lo vio todo el país", "autor": "El periodista",
        "sello": "Según su video", "sello_dice": "Después Rosenberg"}
ctx, P, mesas, f0 = mesa([CITA])
try:
    html, sfx, _ = VH.mesa_html_v(ctx, mesas[0], MS.fichas(tmp), ctx["elenco"], set(), "9:16")
except TypeError as ex:
    html, sfx = "", []
    ok(False, "m425: una cita con sello revienta al dibujarse (%s)" % ex)
ok('class="sello cond"' in html, "m425: la cita con sello lleva su sello")
ok(any(s == "sello" for _, s in sfx), "m425: el sello de la cita suena")
ok(all('data-layout-allow-occlusion' in d for d in html.split('class="sello cond"')[1:2]) and
   'data-layout-allow-occlusion>Según su video' in html.replace("SEGÚN SU VIDEO", "Según su video"),
   "m435: el sello lleva data-layout-allow-occlusion (tapa a propósito el filo de su tarjeta)")
# y en una nota (`termino`) con sello, el caso de Odebrecht
ctx, P, mesas, f0 = mesa([{"tipo": "termino", "dice": "Ese video", "texto": "Un nombre", "sello": "Sin nombre", "sello_dice": "Después Rosenberg"}])
html, _, _ = VH.mesa_html_v(ctx, mesas[0], MS.fichas(tmp), ctx["elenco"], set(), "9:16")
ok('style="left:' in html and 'data-layout-allow-occlusion>Sin nombre' in html, "m435: el sello de una nota va marcado")

# ---------- m391: la misma cara en foto y en fichas ----------
GOLPES = [{"tipo": "foto", "foto": "rosen", "dice": "Rodrigo Rosenberg grabó", "pie": "Rodrigo Rosenberg"},
          {"tipo": "persona", "persona": "Rodrigo Rosenberg", "dice": "habló de"},
          {"tipo": "persona", "persona": "Rodrigo Rosenberg", "dice": "Al final"}]
ctx, P, mesas, f0 = mesa(GOLPES)
f, av, _ = MS.revisar(ctx, P, mesas, f0)
img = [x for x in av if x.startswith("YT15 la imagen fotos/rosen.jpg sale 3 veces")]
ok(len(img) == 1 and "retrato de la ficha persona" in img[0], "m391: foto + 2 fichas con el mismo retrato = aviso YT15 de 3 veces: %s" % av)
ok(not [x for x in f if "rosen" in x and x.startswith("YT15")], "m391: es aviso, no falla: %s" % f)
ctx, P, mesas, f0 = mesa(GOLPES[:2])
f, av, _ = MS.revisar(ctx, P, mesas, f0)
ok(not [x for x in av if x.startswith("YT15 la imagen")], "m391: foto + 1 ficha (2 veces) no avisa: %s" % av)
ok(MS.imagenes_de({}, ELENCO, {"tipo": "trayectoria", "persona": "Rosenberg"}) == [("fotos/rosen.jpg", "retrato de la ficha trayectoria")],
   "m391: la trayectoria también pone el retrato")

# ---------- m437: MV13 y `limpia` frente a MV8 ----------
doc = {"g": {"tipo": "documento", "titulo": "Informe largo con muchas palabras"}, "t": 1.0, "hasta": None, "k": 0}
nota = {"g": {"tipo": "termino", "texto": "Un fuego"}, "t": 1.2, "hasta": None, "k": 1}
cif = {"g": {"tipo": "cifra", "valor": "4,500", "rotulo": "casas"}, "t": 1.6, "hasta": None, "k": 2}
pide = lambda g, a, h: 2.0 if g["tipo"] == "documento" else 0.0   # noqa: E731
rompe = MS.limpia_rompe_lectura([doc, nota, cif], cif, pide)
ok([p["k"] for p in rompe] == [0], "m437: `limpia` en la cifra replegaría el documento a los 0.3 s (pide 2 s): %s" % rompe)
ok("limpia\": true` en la que entra" not in MS.arreglo_mv13(True, rompe) and "`limpia` no" in MS.arreglo_mv13(True, rompe)
   and '"crema": true' in MS.arreglo_mv13(True, rompe), "m437: con MV8 en riesgo MV13 propone crema y dice por qué no limpia")
ok(MS.limpia_rompe_lectura([doc, nota, cif], cif, lambda g, a, h: 0.1) == [] and '"limpia": true` en la que entra' in MS.arreglo_mv13(True, []),
   "m437: si nadie queda corto, `limpia` se sigue proponiendo")
ok(MS.limpia_rompe_lectura([dict(doc, hasta=0.9), nota, cif], cif, pide) == [], "m437: lo que ya se replegó no cuenta")
ok("MS.limpia_rompe_lectura(" in open(os.path.join(RAIZ, "scripts", "video_hf.py"), encoding="utf-8").read(), "m437: video_hf.py usa el arreglo de mesa.py")

# ---------- m393: sonidos que dependen de los datos ----------
ok(MS.pasos_sonido({"id": "tic"}, {}) == [0.0], "m393: sin `por`, un sonido")
ok(MS.pasos_sonido({"id": "tic", "por": "veces", "paso": 0.25}, {"veces": 3}) == [0.0, 0.25, 0.5], "m393: `por` numero + paso")
ok(MS.pasos_sonido({"id": "tic", "por": "tramos", "paso": 0.5}, {"tramos": ["a", "b"]}) == [0.0, 0.5], "m393: `por` lista")
ok(MS.pasos_sonido({"id": "tic", "por": "veces", "reparte": 1.8, "paso_min": 0.16, "paso_max": 0.32, "max": 12}, {"veces": 12}) ==
   [round(0.16 * j, 3) for j in range(12)], "m393: reparte acotado (como cuantasveces: paso = max(.16, min(.32, 1.8/n)))")
ok(MS.pasos_sonido({"id": "tic", "por": "veces"}, {}) == [], "m393: sin el dato, no suena")
fi = MS.modulos()["cuantasveces"]
ctx, P, mesas, f0 = mesa([{"tipo": "modulo", "modulo": "cuantasveces", "dice": "Ese video",
                           "datos": dict(fi["ejemplo"]["datos"], veces=6)}])
_, sfx, _ = VH.mesa_html_v(ctx, mesas[0], MS.fichas(tmp), ctx["elenco"], set(), "9:16")
tics = sorted(t for t, s in sfx if s == "tic")
ok(len(tics) == 6 and abs((tics[1] - tics[0]) - 0.3) < 0.01, "m393: cuantasveces con veces=6 da 6 tics cada 0.3 s: %s" % tics)
base = {"id": "x", "clase": "objeto", "descripcion": "d", "cuando": "c", "parametros": {"n": {"tipo": "numero", "requerido": True, "descripcion": "n"},
        "t": {"tipo": "texto", "requerido": False, "descripcion": "t"}}, "ejemplo": {"datos": {"n": 2}}, "tamano": [600, 320], "fondo": "papel", "sonido": "papel"}
mal = lambda **s: [x for x in MM.fallas_ficha("x", dict(base, sonidos=[dict({"id": "tic", "en": 0.2}, **s)])) if "sonido" in x]  # noqa: E731
ok(mal(por="n", paso=0.2) == [], "m393: `por` numero vale")
ok(mal(por="t") and mal(por="n", paso=-1) and mal(paso=0.2), "m393: `por` de texto, paso negativo o paso sin `por` fallan: %s" % (mal(por="t"),))

# ---------- m395: ejemplos ----------
ok(len(MM.ejemplos_de(fi)) == 3 and {e["forma"] for e in MM.ejemplos_de(fi)} == {"atitlan", "estadio", "cuadra"},
   "m395: cuantasveces muestra sus tres formas")
ok([x for x in MM.fallas_ficha("x", dict(base, ejemplos=[{"datos": {"t": "sin n"}}])) if "ejemplo 1" in x], "m395: a un ejemplo le falta un requerido")
ok([x for x in MM.fallas_ficha("x", dict(base, ejemplos={"datos": {}})) if "`ejemplos`" in x], "m395: `ejemplos` es una lista")
ok(not MM.fallas_ficha("cuantasveces", fi), "m395: la ficha de cuantasveces pasa: %s" % MM.fallas_ficha("cuantasveces", fi))

# ---------- m398 y m399: las miniaturas en node con un three.js de mentira ----------
ARNES = r"""
const fs = require("fs");
const reg = {grupos: [], cams: [], cajas: []};
function V(){ return {x:0,y:0,z:0,set(a,b,c){this.x=a;this.y=b;this.z=c;return this;}}; }
class G { constructor(){ this.position=V(); this.rotation={x:0,y:0,z:0}; this.scale=V(); this.scale.set(1,1,1); this.children=[]; this.userData={}; this.visible=true; reg.grupos.push(this); }
  add(o){ this.children.push(o); o.parent=this; return this; } updateMatrixWorld(){} }
class Geo { constructor(...a){ this.args=a; } translate(){return this;} rotateY(){return this;} }
class Col { clone(){return new Col();} copy(){return this;} lerp(){return this;} }
class Mat { constructor(p){ Object.assign(this,p||{}); this.color=new Col(); this.emissive=new Col(); this.userData={}; } }
class Mesh extends G { constructor(g,m){ super(); this.geometry=g; this.material=m; if (g && g.kind==="caja") reg.cajas.push(this); } }
class Box extends Geo { constructor(...a){ super(...a); this.kind="caja"; } }
class Cam extends G { constructor(l,r,t,b){ super(); this.f={l,r,t,b}; reg.cams.push(this); } lookAt(x,y,z){ this.mira=[x,y,z]; } updateProjectionMatrix(){} }
class Luz extends G { constructor(){ super(); this.shadow={mapSize:{set(){}},camera:{}}; } }
const THREE = {Group:G, Scene:G, Mesh, BoxGeometry:Box, CylinderGeometry:Geo, ConeGeometry:Geo, SphereGeometry:Geo, PlaneGeometry:Geo,
  MeshStandardMaterial:Mat, MeshBasicMaterial:Mat, ShadowMaterial:Mat, CanvasTexture:function(){}, Color:Col,
  HemisphereLight:Luz, DirectionalLight:Luz, OrthographicCamera:Cam, PCFSoftShadowMap:1, SRGBColorSpace:1,
  Vector3:function(){ return {applyMatrix4(){return this;}, project(){return this;}, x:0, y:0}; },
  WebGLRenderer:function(){ return {setPixelRatio(){}, setSize(){}, shadowMap:{}, setClearColor(){}, render(){}}; }};
function el(){ return {style:{}, dataset:{}, children:[], appendChild(c){this.children.push(c);}, insertBefore(c){this.children.push(c);},
  getContext(){ return {createRadialGradient(){return {addColorStop(){}};}, fillRect(){}}; }}; }
global.window = global; global.THREE = THREE;
global.document = {createElement: el}; global.getComputedStyle = () => ({getPropertyValue: () => ""});
eval(fs.readFileSync(process.argv[2], "utf8"));
let upd = null;
const tl = {fromTo(px, a, b){ upd = (t) => { px.v = t; b.onUpdate(); }; }};
const caso = JSON.parse(process.argv[3]);
if (caso.modulo) {
  eval(fs.readFileSync(caso.modulo, "utf8"));
  MESA_MODULOS[caso.id](el(), caso.datos, {tl, t0: 0.3, t: {}, w: 640, h: 560, ya: false, dur: 4});
} else {
  MESA_3D(el(), {tl, t0: 0.3, t: {}, w: 600, h: 400, ya: false, dur: 4}, {encuadre: 12, giro: 10, foco: caso.foco,
    armar(u){ u.add(u.caja(1,1,1,"pared"), 0, 0, 0); return function(){}; }});
}
const out = {};
for (const [i, t] of caso.ts.entries()) {
  upd(t);
  const eje = reg.grupos.find((g) => g.children.length && g.parent && !g.parent.parent && g.children[0] && g.children[0].children !== undefined && !(g instanceof Mesh) && !(g instanceof Luz));
  const losa = reg.cajas.find((c) => Math.abs(c.geometry.args[1] - 0.35) < 1e-9);
  const cuerpo = reg.cajas.find((c) => Math.abs(c.geometry.args[1] - 0.56) < 1e-9);
  out[i] = {cam: reg.cams[0] && {f: reg.cams[0].f, mira: reg.cams[0].mira, pos: [reg.cams[0].position.x, reg.cams[0].position.z]},
            eje: eje && {pos: [eje.position.x, eje.position.z], giro: eje.rotation.y, hijo: [eje.children[0].position.x, eje.children[0].position.z]},
            losa: losa && {w: losa.geometry.args[0], d: losa.geometry.args[2], sy: losa.parent.scale.y},
            alto: cuerpo && cuerpo.parent.scale.y};
}
console.log(JSON.stringify(out));
"""
arnes = os.path.join(tmp, "arnes.js")
open(arnes, "w").write(ARNES)
mini = os.path.join(RAIZ, "video", "mesa", "miniatura.js")


def correr(caso):
    r = subprocess.run(["node", arnes, mini, json.dumps(caso)], capture_output=True, text=True, timeout=60)
    if r.returncode:
        ok(False, "arnés de node: %s" % r.stderr[-400:])
        return {}
    return json.loads(r.stdout.strip().splitlines()[-1])


# m399: con foco la cámara mira a la zona, el encuadre es su ancho y el giro pivota en el foco; sin foco, como antes
o = correr({"foco": {"x": 4, "z": -2, "ancho": 3}, "ts": [5.0]}).get("0") or {}
ok(o.get("cam") and o["cam"]["mira"][0] == 4 and o["cam"]["mira"][2] == -2 and abs(o["cam"]["f"]["t"] - 1.5) < 1e-9,
   "m399: con foco la cámara mira a (4, -2) y encuadra 3 unidades: %s" % o.get("cam"))
ok(o.get("eje") and o["eje"]["pos"] == [4, -2] and o["eje"]["hijo"] == [-4, 2], "m399: el giro pivota en el foco: %s" % o.get("eje"))
o = correr({"ts": [5.0]}).get("0") or {}
ok(o.get("cam") and o["cam"]["mira"][0] == 0 and abs(o["cam"]["f"]["t"] - 6) < 1e-9 and o["eje"]["pos"] == [0, 0],
   "m399: sin foco, la cámara de siempre: %s" % o)
# m398: minitiendas con 40 tiendas (8 × 5): la losa es la rejilla, sube con la primera tienda; las tiendas son altas
o = correr({"modulo": os.path.join(RAIZ, "video", "mesa", "modulos", "minitiendas.js"), "id": "minitiendas",
            "datos": {"cantidad": 40, "rotulo": "tiendas"}, "ts": [0.0, 3.0]})
a, b = o.get("0") or {}, o.get("1") or {}
ok(b.get("losa") and abs(b["losa"]["w"] - (8 * 0.92 + 0.08)) < 1e-6 and abs(b["losa"]["d"] - (5 * 0.9 + 0.08)) < 1e-6,
   "m398: la losa ocupa solo la rejilla: %s" % b.get("losa"))
ok(a.get("losa") and a["losa"]["sy"] < 0.01 and b["losa"]["sy"] > 0.99, "m398: la losa no está antes de la primera tienda y luego sí: %s %s" % (a.get("losa"), b.get("losa")))
ok((b.get("alto") or 0) >= 1.4, "m398: las tiendas son más altas (escala ≥ 1.4): %s" % b.get("alto"))

for x in F:
    print("FALLA", x)
print("[mesa_mejoras] %d falla(s)" % len(F))
sys.exit(1 if F else 0)
