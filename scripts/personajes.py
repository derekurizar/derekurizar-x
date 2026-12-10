#!/usr/bin/env python3
"""La biblioteca de personajes 3D (design/personajes/): sus hojas de aprobación, sus trajes verificados y su índice.

Un personaje es un objeto de la maqueta (video/maqueta/objetos/<tipo>.js + ficha con el campo `personaje`) armado sobre
los kits de video/maqueta/kits/ (forma, tela, figura, fauna). Guía: referencias/diseno/personajes.md.

  personajes.py hoja [--plan PLAN.json | --tipos a,b,c | --grupo G] [--vistas frente,espalda,camina] [--estilo dia]
                     [--hora H] [--rostro 0|1|ambos] [--con persona,mujer] [--nombre N] [--salida X.jpg] [--por-fila 4]
      Dibuja los personajes en fila con el motor de verdad (maqueta3d.py cuadro, 16:9), una tira por vista y por
      rostro (o las tiras de un plan), y las junta en UNA imagen rotulada con las fuentes del sistema:
      sesiones/_personajes/<nombre>/hoja.jpg (o --salida). Lo que se aprueba ahí es lo que sale en los videos.
      Una figura es «tipo», «tipo@vista», «tipo@vista:pose» o «tipo#piel» (vista: frente, espalda, perfil; piel 0–5).
  personajes.py trajes [--check]
      Los trajes de design/personajes/trajes/: cada pieza con ≥ 2 evidencias de fuentes distintas (url + cita o foto con
      licencia). --check sale 1 si un personaje pide un traje que no está «verificada» (uno «parcial» pasa solo con la
      decisión del usuario escrita en `personaje.parcial_aprobado`).
  personajes.py reparto [--check]
      Escribe design/personajes/reparto.json (el índice: tipo, grupo, traje, qué lleva) desde las fichas; es el único
      que lo escribe. --check sale 1 si no está al día.

Salida: 0 ok · 1 falla · 2 uso incorrecto.
"""
import argparse
import html
import json
import math
import os
import subprocess
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3  # noqa: E402

DIR = os.path.join(RAIZ, "design", "personajes")
TRAJES = os.path.join(DIR, "trajes")
REPARTO = os.path.join(DIR, "reparto.json")
TRABAJO = os.path.join(RAIZ, "sesiones", "_personajes")
FUENTE = os.path.join(RAIZ, "design", "fonts")
GRUPOS = {"ladino_mestizo": "Ladinos y mestizos", "pueblo": "Pueblos indígenas", "maya_clasico": "Mayas del Clásico",
          "historico": "Históricos", "animal": "Animales", "base": "Las figuras de hoy"}
VISTAS = {"frente": "De frente", "espalda": "De espalda", "camina": "Caminando", "perfil": "De perfil"}


def personajes():
    """Las fichas con `personaje` del catálogo → {tipo: ficha}."""
    return {t: f for t, f in M3.vocabulario().items() if f["clase"] == "objeto" and isinstance(f.get("personaje"), dict)}


def rel(ruta):
    return os.path.relpath(ruta, RAIZ)


# ---------- la hoja ----------
# Una hoja son TIRAS. Cada tira es una fila de figuras de pie dibujada con el motor (maqueta3d.py cuadro, 16:9) y
# recortada a la franja de las figuras. Una figura se escribe «tipo», o «tipo@vista», «tipo@vista:pose», «tipo#piel»
# (vista: frente, espalda, perfil; pose: una de las suyas; piel: 0–5), para ver un mismo personaje por delante y por
# detrás, en otra pose o en otro tono dentro de la misma tira.
D_CAM, EL_CAM = 7.2, 8


def partir_figura(txt):
    """«tipo@vista:pose#piel» → (tipo, vista | None, pose | None, piel | None)."""
    piel = None
    if "#" in txt:
        txt, pl = txt.split("#", 1)
        piel = int(pl)
    vista = pose = None
    if "@" in txt:
        txt, vista = txt.split("@", 1)
        if ":" in vista:
            vista, pose = vista.split(":", 1)
            vista = vista or None
    return txt.strip(), vista, pose, piel


def maqueta_galeria(figuras, vista, estilo, hora, rostro, paso=None, cerca=None):
    """Una fila de figuras frente a la cámara → (maqueta.json, datos de la tira). La cámara mira de frente a media altura
    de la figura más alta: el punto que mira queda DETRÁS de la fila, así el cuadro se centra en el cuerpo y no en los pies."""
    V = M3.vocabulario()
    F = [partir_figura(f) for f in figuras]
    n, piezas, lugares = len(F), [], {}
    es_animal = lambda t: (V[t].get("personaje") or {}).get("grupo") == "animal"   # noqa: E731
    alto = max((V[t].get("medidas") or {}).get("alto_m", 1.75) for t, _, _, _ in F)
    if paso is None:
        paso = max([1.0] + [((V[t].get("medidas") or {}).get("largo_m", 0.5)) * 0.95 + 0.25 for t, _, _, _ in F if es_animal(t)])
    for k, (t, v1, pose, piel) in enumerate(F):
        x = (k - (n - 1) / 2) * paso
        pid, animal, v = "p%d" % k, es_animal(t), v1 or vista
        giro = ({"frente": 270 - 60, "espalda": 90 + 60, "perfil": 180, "camina": 270 - 64} if animal else {"frente": 270 - 28, "espalda": 90 + 28, "perfil": 180, "camina": 270 - 34})[v]
        if v == "camina":
            a = math.radians(giro)
            dx, dy = math.cos(a), math.sin(a)
            p = {"id": pid, "tipo": "actor", "objeto": t, "variante": k,
                 "puntos": [[round(x - dx * 1.4, 3), round(-dy * 1.4, 3)], [round(x + dx * 3, 3), round(dy * 3, 3)]],
                 "claves": [{"t": 0, "s": 0, "vel_kmh": 3.6}]}
        else:
            lugares["l%d" % k] = {"nombre": "Lugar %d" % (k + 1), "x": round(x, 3), "y": 0}
            p = {"id": pid, "tipo": "actor", "objeto": t, "variante": k, "lugar": "l%d" % k, "rumbo": giro % 360}
            if pose or not animal:
                p["pose"] = pose or "de_pie"
        if piel is not None:
            p["piel"] = piel
        piezas.append(p)
    # el encuadre: que quepa la fila a lo ancho y la figura más alta a lo alto
    ancho_m = n * paso + 0.5
    d_cam, centro = D_CAM, alto / 2
    ext = max(ancho_m / (16 / 9), alto * 1.16 + 0.12)                 # metros de alto que ve el cuadro a la distancia de la fila
    if cerca:                                                        # de cerca: {"centro": m de alto, "ext": m que se ven}: la cámara se acerca
        centro, ext = float(cerca.get("centro", alto * 0.8)), max(float(cerca.get("ext", 1.0)), ancho_m / (16 / 9))
        d_cam = max(2.6, ext / (2 * math.tan(math.radians(11))))
    fov = max(20.0, min(75.0, math.degrees(2 * math.atan(ext / (2 * d_cam)))))
    ext = 2 * d_cam * math.tan(math.radians(fov) / 2)
    b = centro / math.tan(math.radians(EL_CAM))                   # cuánto detrás de la fila mira, para centrar a esa altura
    m = {
        "version": 1, "_comentario": "Hoja de personajes (scripts/personajes.py hoja): %s" % vista,
        "estilo": estilo, "paleta": "obsidiana", "fps": 30, "duracion_s": 3.0, "oficio": 2,
        "mundo": {"escala": "esquema", "receta": "plaza", "semilla": 3, "tamano_m": 300, "suelo": "liso", "horizonte": "llano", "ambiente": False,
                  "lugares": lugares, "piezas": piezas},
        "camara": [{"t": 0.0, "mira": [0, round(b, 3)], "dist_m": round(d_cam + b, 3), "azimut": 0, "elevacion": EL_CAM, "fov": round(fov, 2)}],
        "eventos": [], "marcas": [],
        "capa": {"titulares": [], "cifras": [], "palabras": [], "pie": "", "handle": ""},
    }
    if hora:
        m["mundo"]["hora"] = hora
    if rostro is not None:
        m["personajes"] = {"rostro": int(rostro)}
    ppm = 1080 / ext                                               # píxeles por metro a la distancia de la fila
    banda = 1080 - 2 * 72 if cerca else min(1080 - 2 * 72, int((alto * 1.1 + 0.3) * ppm))   # la franja de las figuras, centrada en el cuadro (sin la barra de arriba)
    return m, {"ppm": ppm, "banda": banda, "paso": paso, "figuras": [f[0] + ("" if f[2] in (None, "de_pie") else " · " + f[2].replace("_", " ")) + ("" if f[3] is None else " · piel %d" % f[3]) for f in F]}


def cuadro(maq, carpeta, t):
    """maqueta3d.py cuadro → la ruta del PNG 16:9 de ese segundo."""
    os.makedirs(carpeta, exist_ok=True)
    ruta = os.path.join(carpeta, "maqueta.json")
    with open(ruta, "w", encoding="utf-8") as fh:
        json.dump(maq, fh, ensure_ascii=False, indent=1)
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "maqueta3d.py"), "cuadro", ruta, "--t", "%.3f" % t, "--salida", carpeta, "--formato", "16:9"],
                       capture_output=True, text=True)
    png = os.path.join(carpeta, "16x9_t%07.3f.png" % t)
    if r.returncode or not os.path.isfile(png):
        sys.stderr.write((r.stdout or "")[-1500:] + (r.stderr or "")[-1500:] + "\n")
        return None
    return png


PAGINA = """<!doctype html><html lang="es"><head><meta charset="utf-8"><style>
@font-face { font-family: Archivo; src: url("file://@F@/archivo-var.woff2") format("woff2"); font-weight: 100 900; }
@font-face { font-family: "JetBrains Mono"; src: url("file://@F@/jetbrains-mono-var.woff2") format("woff2"); font-weight: 100 800; }
@font-face { font-family: "Instrument Serif"; src: url("file://@F@/instrument-serif-400.woff2") format("woff2"); }
* { box-sizing: border-box; margin: 0; }
body { background: @FONDO@; color: @TEXTO@; font-family: Archivo, sans-serif; width: @ANCHO@px; padding: 44px 44px 30px; }
h1 { font: 400 58px/1 "Instrument Serif", Georgia, serif; }
.sub { font: 500 19px/1.4 "JetBrains Mono", monospace; opacity: .72; margin: 12px 0 30px; max-width: 1500px; }
.rejilla { column-count: @COLS@; column-gap: 22px; }
.tira { position: relative; overflow: hidden; border-radius: 10px; background: #000; break-inside: avoid; margin-bottom: 22px; }
.tira img { display: block; width: 100%; }
.tira .rot { position: absolute; left: 14px; top: 12px; font: 600 21px/1 "JetBrains Mono", monospace; background: rgba(8, 12, 18, .72); padding: 9px 12px; border-radius: 6px; }
.tira .nom { position: absolute; bottom: 12px; transform: translateX(-50%); font: 600 18px/1 Archivo, sans-serif; background: rgba(8, 12, 18, .72); padding: 7px 10px; border-radius: 5px; white-space: nowrap; }
.pie { font: 400 16px/1.4 "JetBrains Mono", monospace; opacity: .6; margin-top: 22px; }
</style></head><body><h1>@TITULO@</h1><p class="sub">@SUB@</p><div class="rejilla">@TIRAS@</div><p class="pie">@PIE@</p></body></html>"""

CAPTURA = r"""
const { chromium } = require("playwright");
(async () => {
  const [pagina, salida, ancho] = process.argv.slice(2);
  const b = await chromium.launch({ args: ["--allow-file-access-from-files"] });
  const p = await b.newPage({ viewport: { width: +ancho, height: 900 }, deviceScaleFactor: 1 });
  await p.goto("file://" + pagina);
  await p.evaluate(() => document.fonts.ready.then(() => true));
  await p.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0));
  await p.screenshot({ path: salida, fullPage: true, type: "jpeg", quality: 90 });
  await b.close();
})().catch((e) => { console.error(String(e)); process.exit(1); });
"""


def componer(tiras, titulo, sub, pie, salida, cols, base):
    """Las tiras → UNA imagen rotulada (una página con las fuentes del sistema, capturada con Playwright)."""
    try:
        noche = M3.cargar_json(os.path.join(RAIZ, "design", "tokens.json")).get("noche") or {}
    except (OSError, ValueError):
        noche = {}
    fondo, texto = noche.get("fondo") or noche.get("bg") or "#0E131B", noche.get("texto") or noche.get("ink") or "#EEF1F5"
    ancho_tira = 1920 if cols == 1 else 1400
    bloques = []
    for k, (png, rot, d) in enumerate(tiras):
        rec = os.path.join(base, "tira_%02d.png" % k)
        y0 = (1080 - d["banda"]) // 2
        r = subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", png, "-vf", "crop=1920:%d:0:%d" % (d["banda"], y0), "-frames:v", "1", rec], capture_output=True, text=True)
        if r.returncode:
            sys.stderr.write(r.stderr[-800:] + "\n"); return 1
        n = len(d["figuras"])
        noms = "".join('<span class="nom" style="left:%.2f%%">%s</span>' % (50 + (j - (n - 1) / 2) * d["paso"] * d["ppm"] / 19.2, html.escape(f)) for j, f in enumerate(d["figuras"]))
        bloques.append('<div class="tira"><img src="file://%s"><span class="rot">%s</span>%s</div>' % (rec, html.escape(rot), noms))
    ancho = cols * ancho_tira + (cols - 1) * 22 + 88
    pag = (PAGINA.replace("@F@", FUENTE).replace("@FONDO@", fondo).replace("@TEXTO@", texto).replace("@ANCHO@", str(ancho)).replace("@COLS@", str(cols))
           .replace("@TITULO@", html.escape(titulo)).replace("@SUB@", html.escape(sub)).replace("@TIRAS@", "".join(bloques)).replace("@PIE@", html.escape(pie)))
    ruta_html, ruta_js = os.path.join(base, "hoja.html"), os.path.join(base, "captura.js")
    with open(ruta_html, "w", encoding="utf-8") as fh:
        fh.write(pag)
    with open(ruta_js, "w", encoding="utf-8") as fh:
        fh.write(CAPTURA)
    os.makedirs(os.path.dirname(salida), exist_ok=True)
    r = subprocess.run(["node", ruta_js, ruta_html, salida, str(ancho)], capture_output=True, text=True, cwd=RAIZ, env=dict(os.environ, NODE_PATH=os.path.join(RAIZ, "node_modules")))
    if r.returncode:
        sys.stderr.write((r.stderr or r.stdout)[-1500:] + "\n"); return 1
    return 0


def cmd_hoja(a):
    P, V = personajes(), M3.vocabulario()
    if a.plan:
        plan = M3.cargar_json(a.plan)
    else:
        if a.tipos:
            tipos = [t.strip() for t in a.tipos.split(",") if t.strip()]
        elif a.grupo:
            tipos = sorted(t for t, f in P.items() if f["personaje"].get("grupo") == a.grupo)
        else:
            orden = list(GRUPOS)
            tipos = sorted(P, key=lambda t: (orden.index(P[t]["personaje"].get("grupo")) if P[t]["personaje"].get("grupo") in orden else 99, t))
        tipos += [t.strip() for t in (a.con or "").split(",") if t.strip()]
        vistas = [v.strip() for v in a.vistas.split(",") if v.strip()]
        rostros = [0, 1] if a.rostro == "ambos" else [None] if a.rostro is None else [int(a.rostro)]
        filas = [tipos[i:i + a.por_fila] for i in range(0, len(tipos), a.por_fila)]
        plan = {"titulo": "Personajes 3D", "sub": "%d figuras · estilo %s" % (len(tipos), a.hora or a.estilo), "columnas": a.columnas or (2 if len(rostros) > 1 else 1),
                "tiras": [{"figuras": fila, "vista": v, "rostro": ro, "estilo": a.estilo, "hora": a.hora} for fila in filas for v in vistas for ro in rostros]}
    tiras = []
    base = os.path.join(TRABAJO, a.nombre)
    for k, tr in enumerate(plan.get("tiras") or []):
        vista, estilo, hora, ro = tr.get("vista") or "frente", tr.get("estilo") or "dia", tr.get("hora"), tr.get("rostro")
        malos = [f for f in tr["figuras"] if partir_figura(f)[0] not in V or V[partir_figura(f)[0]]["clase"] != "objeto"]
        if malos or vista not in VISTAS:
            print("hoja: la tira %d pide %s" % (k + 1, "objetos que no están en el catálogo: " + ", ".join(malos) if malos else "una vista que no existe (%s)" % vista))
            return 2
        maq, d = maqueta_galeria(tr["figuras"], vista, estilo, hora, ro, tr.get("paso"), tr.get("cerca"))
        png = cuadro(maq, os.path.join(base, "tira_%02d" % k), tr.get("t", 1.4 if vista == "camina" else 0.5))
        if not png:
            print("hoja: falló el cuadro de la tira %d" % (k + 1)); return 1
        rot = tr.get("rotulo") or (VISTAS[vista] + ("" if ro is None else (" · con rostro" if ro else " · sin rostro")) + ("" if estilo == "dia" and not hora else " · %s" % (hora or estilo)))
        tiras.append((png, rot, d))
        print("  tira %d: %s" % (k + 1, rel(png)))
    if not tiras:
        print("hoja: no hay personajes que dibujar"); return 2
    salida = os.path.abspath(a.salida) if a.salida else os.path.join(base, "hoja.jpg")
    if componer(tiras, plan.get("titulo") or "Personajes 3D", plan.get("sub") or "", plan.get("pie") or "Dibujado con el motor de la maqueta (scripts/personajes.py hoja): lo que se ve aquí es lo que sale en los videos.",
                salida, int(plan.get("columnas") or 1), base):
        return 1
    print("hoja: %s (%d tiras)" % (rel(salida), len(tiras)))
    return 0


# ---------- los trajes ----------
def cargar_trajes():
    out = {}
    if os.path.isdir(TRAJES):
        for n in sorted(os.listdir(TRAJES)):
            if n.endswith(".json"):
                try:
                    out[n[:-5]] = M3.cargar_json(os.path.join(TRAJES, n))
                except (OSError, ValueError) as e:
                    out[n[:-5]] = {"_error": str(e)}
    return out


def faltas_traje(tid, t):
    """Lo que le falta a un traje para sostener lo que se dibuja: cada pieza con ≥ 2 evidencias de fuentes distintas."""
    f = []
    if "_error" in t:
        return ["trajes/%s.json: no se puede leer (%s)" % (tid, t["_error"])]
    if t.get("id") != tid:
        f.append("trajes/%s.json: `id` es «%s»" % (tid, t.get("id")))
    ev = {e.get("id"): e for e in t.get("evidencia") or [] if isinstance(e, dict)}
    for e in ev.values():
        if not (isinstance(e.get("url"), str) and e["url"].startswith("http")):
            f.append("trajes/%s.json: la evidencia %s no tiene url" % (tid, e.get("id")))
        if e.get("tipo") == "foto" and not (e.get("licencia") and e.get("se_ve")):
            f.append("trajes/%s.json: la foto %s lleva `licencia` y `se_ve` (lo que se ve en ella)" % (tid, e.get("id")))
        if e.get("tipo") != "foto" and not (isinstance(e.get("cita"), str) and len(e["cita"].strip()) >= 12):
            f.append("trajes/%s.json: la evidencia %s lleva su `cita` literal" % (tid, e.get("id")))
    if not t.get("piezas"):
        f.append("trajes/%s.json: sin `piezas`" % tid)
    for p in t.get("piezas") or []:
        ids = [i for i in p.get("evidencia") or [] if i in ev]
        fuentes = {(ev[i].get("fuente") or ev[i].get("url") or "").strip().lower() + ("|" + (ev[i].get("url") or "") if (ev[i].get("fuente") or "").lower().startswith("wikimedia") else "") for i in ids}
        if len(fuentes) < 2:
            f.append("trajes/%s.json: la pieza «%s» tiene %d fuente(s) distinta(s): van ≥ 2" % (tid, p.get("pieza"), len(fuentes)))
    return f


def cmd_trajes(a):
    T, P = cargar_trajes(), personajes()
    fallas = []
    for tid, t in T.items():
        ff = faltas_traje(tid, t)
        est = t.get("estado") if "_error" not in t else "ilegible"
        usan = sorted(k for k, f in P.items() if f["personaje"].get("traje") == tid)
        print("%-24s %-11s %2d piezas · %2d evidencias · %s%s" % (tid, est, len(t.get("piezas") or []), len(t.get("evidencia") or []),
                                                               "lo usa " + ", ".join(usan) if usan else "sin personaje", "" if not ff else " · %d faltas" % len(ff)))
        for x in ff:
            print("    - " + x)
        if usan:
            fallas += ff
            # un traje «parcial» se dibuja solo si el usuario lo aprobó para ese personaje (`personaje.parcial_aprobado`: quién,
            # cuándo y qué se dibuja genérico): la decisión queda escrita en la ficha del personaje
            sin = [k for k in usan if not (est == "parcial" and isinstance(P[k]["personaje"].get("parcial_aprobado"), str) and len(P[k]["personaje"]["parcial_aprobado"]) >= 20)]
            if est != "verificada" and sin:
                fallas.append("trajes/%s.json: está «%s» y lo usa %s: un traje se dibuja «verificada», o «parcial» con `personaje.parcial_aprobado` (la decisión del usuario, escrita)" % (tid, est, ", ".join(sin)))
    for k, f in sorted(P.items()):
        tr = f["personaje"].get("traje")
        if tr and tr not in T:
            fallas.append("objetos/%s.json: pide el traje «%s», que no está en design/personajes/trajes/" % (k, tr))
        if f["personaje"].get("grupo") in ("pueblo", "maya_clasico") and not tr:
            fallas.append("objetos/%s.json: un personaje de «%s» lleva `personaje.traje` (su ficha verificada)" % (k, f["personaje"].get("grupo")))
    if a.check:
        for x in fallas:
            print("FALLA " + x)
        print("trajes: %d fallas" % len(fallas))
        return 1 if fallas else 0
    return 0


# ---------- el índice ----------
def reparto():
    P, T = personajes(), cargar_trajes()
    orden = list(GRUPOS)
    filas = []
    for t, f in sorted(P.items(), key=lambda kv: (orden.index(kv[1]["personaje"].get("grupo")) if kv[1]["personaje"].get("grupo") in orden else 99, kv[0])):
        pj = f["personaje"]
        fila = {"tipo": t, "grupo": pj.get("grupo"), "cuando": f["cuando"], "alto_m": (f.get("medidas") or {}).get("alto_m"), "contiene": f.get("contiene") or []}
        if pj.get("traje"):
            tr = T.get(pj["traje"]) or {}
            fila["traje"] = pj["traje"]
            fila["titulo"] = tr.get("titulo")
            fila["estado"] = tr.get("estado")
        if pj.get("solo_si"):
            fila["solo_si"] = pj["solo_si"]
        if pj.get("parcial_aprobado"):
            fila["parcial_aprobado"] = pj["parcial_aprobado"]
        filas.append(fila)
    return {"version": 1, "nota": "Lo escribe SOLO `python3 scripts/personajes.py reparto` desde las fichas video/maqueta/objetos/<tipo>.json "
                                  "(campo `personaje`) y los trajes de design/personajes/trajes/. Guía: referencias/diseno/personajes.md.",
            "grupos": GRUPOS, "personajes": filas}


def cmd_reparto(a):
    texto = json.dumps(reparto(), ensure_ascii=False, indent=1) + "\n"
    if a.check:
        try:
            with open(REPARTO, encoding="utf-8") as fh:
                al_dia = fh.read() == texto
        except OSError:
            al_dia = False
        print("reparto: %s" % ("al día" if al_dia else "NO está al día: corre `python3 scripts/personajes.py reparto`"))
        return 0 if al_dia else 1
    os.makedirs(DIR, exist_ok=True)
    with open(REPARTO, "w", encoding="utf-8") as fh:
        fh.write(texto)
    print("reparto: %s (%d personajes)" % (rel(REPARTO), len(json.loads(texto)["personajes"])))
    return 0


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0], formatter_class=argparse.RawDescriptionHelpFormatter, epilog=__doc__)
    sub = ap.add_subparsers(dest="cmd")
    p = sub.add_parser("hoja", help="la hoja de aprobación: los personajes dibujados con el motor en una sola imagen")
    p.add_argument("--plan", help="un plan de tiras (JSON: {titulo, sub, columnas, tiras: [{figuras, vista, rostro, estilo, hora, rotulo}]}); sin él, una tira por vista y por rostro")
    p.add_argument("--tipos", help="las figuras, separadas por coma: «tipo», «tipo@vista:pose» o «tipo#piel» (por defecto, todos los personajes)")
    p.add_argument("--grupo", choices=list(GRUPOS), help="solo los de un grupo")
    p.add_argument("--con", help="objetos de más al final de la fila (persona,mujer: las figuras de hoy, para comparar)")
    p.add_argument("--vistas", default="frente,espalda,camina")
    p.add_argument("--estilo", default="dia")
    p.add_argument("--hora", choices=["amanecer", "dia", "atardecer", "noche"])
    p.add_argument("--rostro", choices=["0", "1", "ambos"], help="sin rostro, con rostro mínimo o las dos tiras (por defecto, lo que diga la paleta)")
    p.add_argument("--por-fila", dest="por_fila", type=int, default=4)
    p.add_argument("--columnas", type=int, help="tiras por renglón de la hoja (por defecto, una por rostro)")
    p.add_argument("--nombre", default="hoja")
    p.add_argument("--salida")
    p.set_defaults(f=cmd_hoja)
    p = sub.add_parser("trajes", help="los trajes verificados y lo que les falta")
    p.add_argument("--check", action="store_true")
    p.set_defaults(f=cmd_trajes)
    p = sub.add_parser("reparto", help="escribe el índice design/personajes/reparto.json")
    p.add_argument("--check", action="store_true")
    p.set_defaults(f=cmd_reparto)
    a = ap.parse_args()
    if not a.cmd:
        ap.print_help(); return 2
    return a.f(a)


if __name__ == "__main__":
    sys.exit(main())
