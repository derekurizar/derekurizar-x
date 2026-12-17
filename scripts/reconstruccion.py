#!/usr/bin/env python3
"""/reconstruccion · un suceso real ya aclarado, reconstruido en 3D realista (modo `reconstruccion` de /video-3d).

Tomas cortas de 1.5–4 s con corte seco, personas MakeHuman (MPFB, CC0) con ropa y pelo, animadas con el maniquí de
Quaternius (UAL, CC0), en sets de Blender con muebles y texturas de Poly Haven (CC0). La fuente de verdad visual es
TRABAJO/tomas.json (contrato en referencias/flujo-reconstruccion.md); la placa la dibuja Blender
(scripts/reconstruccion_blender.py) y el texto va encima en una capa transparente (scripts/reconstruccion_capas.js).

Subcomandos:
  activos [--bajar] [--instalar]     lo que el motor necesita (Blender, MPFB y sus paquetes, UAL, Poly Haven); --bajar
                                     trae lo que falte a sesiones/_descargas/ (caché); --instalar pone MPFB en Blender
  tomas TRABAJO --check [--camaras]  gates RC0–RC8 sobre tomas.json; --camaras imprime la cámara que sale de cada toma
  render TRABAJO [--prueba] [--escala N] [--solo t1,t3]
                                     la placa 9:16 en Blender: --prueba, un cuadro por toma y la hoja (hoja.png);
                                     sin él, todos los cuadros en TRABAJO/render/
  capas TRABAJO                      la capa de texto de cada toma (titular + subtítulo), 9:16 y 4:5
  montar TRABAJO                     placa + capas (+ voz.mp3 si está) → TRABAJO/salida/video_9x16.mp4 y video_4x5.mp4

Salida: 0 ok · 1 fallo · 2 uso incorrecto. Python stdlib; el render corre dentro de Blender.
"""
import argparse, json, math, os, re, shutil, subprocess, sys, time

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
DESC = os.path.join(RAIZ, "sesiones", "_descargas")
SETS_JSON = os.path.join(RAIZ, "design", "reconstruccion", "sets.json")
MOTOR_PY = os.path.join(AQUI, "reconstruccion_blender.py")
CAPAS_JS = os.path.join(AQUI, "reconstruccion_capas.js")

FPS = 30
DUR_MIN, DUR_MAX = 1.5, 4.0          # RC4: una toma dura 1.5–4 s
TOTAL_MAX = 180.0                    # 3 min, como toda pieza de /video-3d
TITULO_MAX = 3                       # RC7: un titular de ≤ 3 palabras…
TITULO_CADA = 3                      # … y a lo más uno en cada 3 tomas seguidas
DETALLE_TAM = 0.8                    # RC5: lo que mide ≤ 0.8 m sale en plano detalle si la voz lo nombra

# el verbo del guion → la acción del maniquí UAL (sesiones/_descargas/ual); lo que no está aquí no se dibuja
ACCIONES = {
    "caminar": "Walk_Loop", "caminar_formal": "Walk_Formal_Loop", "trotar": "Jog_Fwd_Loop", "correr": "Sprint_Loop",
    "esperar": "Idle_Loop", "hablar": "Idle_Talking_Loop", "caer": "Death01", "agacharse": "Crouch_Idle_Loop",
    "avanzar_agachado": "Crouch_Fwd_Loop", "empujar": "Push_Loop", "recoger": "PickUp_Table", "manipular": "Interact",
    "arrodillarse": "Fixing_Kneeling", "sentarse": "Sitting_Enter", "sentado": "Sitting_Idle_Loop",
    "sentado_hablando": "Sitting_Talking_Loop", "levantarse": "Sitting_Exit", "manejar": "Driving_Loop",
    "apuntar": "Pistol_Aim_Neutral", "saltar": "Jump_Start", "rodar": "Roll",
}
# RC3: violencia que la reconstrucción nunca muestra (ni disparos, ni golpes, ni el impacto)
PROHIBIDAS = {"disparar": "Pistol_Shoot", "golpear": "Punch_Cross", "golpe": "Punch_Jab", "recibir_golpe": "Hit_Head",
              "herido": "Hit_Chest", "espada": "Sword_Attack"}
TIPOS_ELENCO = {"encapuchado", "civil", "pnc"}
ROLES = {"asaltante", "victima", "agente", "testigo", "persona"}

# plano → distancia (m), altura de la cámara (m), altura que mira (m), lente (mm), f/
PLANOS = {
    "general": (7.0, 1.7, 1.0, 26, 2.8), "conjunto": (4.5, 1.55, 1.0, 30, 2.8), "medio": (2.6, 1.5, 1.25, 40, 2.0),
    "contrapicado": (3.2, 0.32, 0.95, 28, 2.0), "picado": (3.0, 3.3, 0.5, 32, 2.8), "espalda": (2.2, 1.45, 1.3, 35, 2.4),
    "detalle": (None, None, None, 55, 2.4),
}
LADOS = {"frente": 0, "frente_izq": 35, "frente_der": -35, "izq": 90, "der": -90, "espalda": 180,
         "espalda_izq": 145, "espalda_der": -145}
MOVIMIENTOS = ("quieta", "acercar", "alejar", "lateral", "seguir")
CLAVES_PROHIBIDAS = ("foto", "retrato", "cara", "parecido", "clip", "video")   # RC2 (nadie se parece a nadie) y RC8 (TM0)

RE_HORA = re.compile(r"\b\d{1,2}:\d{2}\b|\b\d{1,2}\s*(a\.?\s?m\.?|p\.?\s?m\.?)|\ba las (una|dos|tres|cuatro|cinco|seis|"
                     r"siete|ocho|nueve|diez|once|doce)\b|\b(la|las) (una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|"
                     r"diez|once|doce) (de la|y)\b", re.I)


def falla(msg):
    print("ERROR: " + msg, file=sys.stderr)
    return 1


def leer(ruta, defecto=None):
    try:
        with open(ruta, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return defecto


def fichas():
    return leer(SETS_JSON)["sets"]


def rel(p):
    return os.path.relpath(p, RAIZ)


def ruta_tomas(trabajo):
    return trabajo if trabajo.endswith(".json") else os.path.join(trabajo, "tomas.json")


# ------------------------------------------------------------------ geometría (la comparten el gate y el motor)
def punto(ficha, v):
    """Un lugar con nombre del set o [x, y] → (x, y); None si no existe."""
    if isinstance(v, str):
        p = ficha["lugares"].get(v)
        return (float(p[0]), float(p[1])) if p else None
    if isinstance(v, (list, tuple)) and len(v) >= 2 and all(isinstance(c, (int, float)) for c in v[:2]):
        return (float(v[0]), float(v[1]))
    return None


def recorrido(ficha, actor):
    """(p0, p1, ángulo hacia donde mira en grados) de un actor en su toma."""
    p0 = punto(ficha, actor.get("de"))
    p1 = punto(ficha, actor.get("a", actor.get("de"))) or p0
    dx, dy = p1[0] - p0[0], p1[1] - p0[1]
    if math.hypot(dx, dy) > 0.05:
        return p0, p1, math.degrees(math.atan2(dy, dx))
    m = punto(ficha, actor.get("mira")) if actor.get("mira") is not None else None
    if m and math.hypot(m[0] - p0[0], m[1] - p0[1]) > 0.05:
        return p0, p1, math.degrees(math.atan2(m[1] - p0[1], m[0] - p0[0]))
    return p0, p1, -90.0


def _caja(ficha, x, y):
    c = ficha.get("caja")
    if not c:
        return x, y
    return min(max(x, c[0]), c[1]), min(max(y, c[2]), c[3])


def encuadre(toma, ficha, prop_pos=None):
    """La cámara de una toma (coordenadas locales del set): {de, a, mira_de, mira_a, lente, f}.

    La toma trae `camara` con `plano` (PLANOS), `sujeto` (un actor de la toma o un prop del set), `lado` (LADOS,
    relativo a hacia donde mira el sujeto) y `movimiento` (MOVIMIENTOS); `de`/`a`/`mira_de`/`mira_a` explícitos mandan.
    `prop_pos` deja al motor pasar la posición real de un prop (la altura de una mesa sale del modelo)."""
    cam = toma.get("camara") or {}
    plano = cam.get("plano", "general")
    actores = {a["quien"]: a for a in toma.get("actores") or []}
    suj = cam.get("sujeto") or (next(iter(actores)) if actores else None)
    d, alto, mz, lente, fst = PLANOS[plano]
    lente = cam.get("lente", lente)
    fst = cam.get("f", fst)
    off = LADOS.get(cam.get("lado", "espalda" if plano == "espalda" else ("frente_der" if plano != "detalle" else "frente")), 0)
    mov = cam.get("movimiento")
    vfov = 2 * math.atan(18.0 / lente)  # sensor de 36 mm sobre el lado largo (vertical en 9:16)
    if suj in actores:
        p0, p1, ang = recorrido(ficha, actores[suj])
        cae = actores[suj].get("accion") == "caer"
        mira_de = [p0[0], p0[1], mz]
        mira_a = [p1[0], p1[1], 0.45 if cae else mz]
        mov = mov or ("seguir" if plano == "espalda" or (plano == "medio" and p0 != p1) else "quieta")
        base0 = p0 if mov == "seguir" else p1
        base1 = p1
        el = None
    else:
        pr = (ficha.get("props") or {}).get(suj)
        pos = prop_pos or pr["pos"]
        ang = pr.get("frente", -90)
        mira_de = mira_a = [pos[0], pos[1], pos[2]]
        base0 = base1 = (pos[0], pos[1])
        if plano == "detalle":
            ancho = pr["tam"] * 1.5
            d = (ancho * 16 / 9) / 2 / math.tan(vfov / 2)
            el = math.radians(pr.get("elev", 10))
            off = off / 2
        else:
            el = None
            alto = max(alto, pos[2] * 0.8)
        mov = mov or "quieta"

    def lugar(base, dist, o, z_mira):
        a = math.radians(ang + o)
        if el is not None:
            x = base[0] + dist * math.cos(el) * math.cos(a)
            y = base[1] + dist * math.cos(el) * math.sin(a)
            z = z_mira + dist * math.sin(el)
        else:
            x, y, z = base[0] + dist * math.cos(a), base[1] + dist * math.sin(a), alto
        x, y = _caja(ficha, x, y)
        return [round(x, 3), round(y, 3), round(z, 3)]

    k0, k1, o0, o1 = 1.0, 0.97, off, off
    if mov == "acercar":
        k0, k1 = 1.18, 0.92
    elif mov == "alejar":
        k0, k1 = 0.92, 1.18
    elif mov == "lateral":
        o0, o1 = off - 9, off + 9
    elif mov == "seguir":
        k0 = k1 = 1.0
    out = {"de": lugar(base0, d * k0, o0, mira_de[2]), "a": lugar(base1, d * k1, o1, mira_a[2]),
           "mira_de": [round(c, 3) for c in mira_de], "mira_a": [round(c, 3) for c in mira_a],
           "lente": lente, "f": fst, "plano": plano, "sujeto": suj, "movimiento": mov}
    for k in ("de", "a", "mira_de", "mira_a"):   # lo explícito manda
        if isinstance(cam.get(k), list) and len(cam[k]) == 3:
            out[k] = cam[k]
    return out


# ------------------------------------------------------------------ gates
def _palabras(titulo):
    """Las palabras de un titular: «8:30 p. m.» son dos (la hora y su «p. m.»)."""
    t = re.sub(r"\b([ap])\.\s?m\.", r"\1m", titulo.replace("*", ""), flags=re.I)
    return [w for w in re.sub(r"[«»“”\"¿?¡!.,;]", " ", t).split() if w]


def _menciona(texto, palabras):
    t = " " + re.sub(r"[^\wáéíóúñü0-9:-]+", " ", (texto or "").lower()) + " "
    return [p for p in palabras if (" " + p.lower() + " ") in t]


def grupos(tomas):
    """Las tomas en grupos de frase: tomas seguidas con la misma `frase` son una oración de la voz."""
    out = []
    for i, t in enumerate(tomas):
        if out and t.get("frase") and t.get("frase") == tomas[out[-1][-1]].get("frase"):
            out[-1].append(i)
        else:
            out.append([i])
    return out


def revisar(T, hechos=None):
    """RC0–RC8 sobre un tomas.json → (fallas, avisos). `hechos`: los ids del expediente verificado (RC1)."""
    F, A = [], []
    S = fichas()
    if T.get("version") != 1:
        F.append("RC0 version: 1")
    sets = T.get("sets") or {}
    elenco = T.get("elenco") or {}
    tomas = T.get("tomas") or []
    if not tomas:
        return ["RC0 sin tomas"], A
    for sid, s in sets.items():
        if s.get("tipo") not in S:
            F.append("RC0 set %s: tipo %r no está en design/reconstruccion/sets.json (%s)" % (sid, s.get("tipo"), ", ".join(S)))
    for eid, e in elenco.items():
        if e.get("tipo") not in TIPOS_ELENCO:
            F.append("RC0 elenco %s: tipo %r (%s)" % (eid, e.get("tipo"), ", ".join(sorted(TIPOS_ELENCO))))
        if e.get("rol") and e["rol"] not in ROLES:
            F.append("RC0 elenco %s: rol %r (%s)" % (eid, e.get("rol"), ", ".join(sorted(ROLES))))
        for k in CLAVES_PROHIBIDAS:
            if k in e:
                F.append("RC2 elenco %s: «%s» — nadie se parece a nadie: el elenco sale del tipo, nunca de una foto o un rostro" % (eid, k))
    total = 0.0
    previo = None
    vistos_titulo = []
    for i, t in enumerate(tomas):
        tid = t.get("id") or "t%d" % (i + 1)
        dur = t.get("dur")
        if not isinstance(dur, (int, float)):
            F.append("RC0 %s: sin dur (s)" % tid)
            continue
        total += dur
        if not DUR_MIN <= dur <= DUR_MAX:
            F.append("RC4 %s: %.2f s (una toma dura %.1f–%.1f s)" % (tid, dur, DUR_MIN, DUR_MAX))
        for k in CLAVES_PROHIBIDAS[3:]:
            if k in t:
                F.append("RC8 %s: «%s» — TM0: sin tomas de video reales" % (tid, k))
        if not t.get("respaldo"):
            F.append("RC1 %s: sin respaldo (los hechos verificados que dibuja esta toma)" % tid)
        elif hechos is not None:
            for h in t["respaldo"]:
                if h not in hechos:
                    F.append("RC1 %s: respaldo %r no está en el expediente verificado" % (tid, h))
        s = sets.get(t.get("set"))
        if not s or s.get("tipo") not in S:
            F.append("RC0 %s: set %r" % (tid, t.get("set")))
            continue
        ficha = S[s["tipo"]]
        for a in t.get("actores") or []:
            q = a.get("quien")
            if q not in elenco:
                F.append("RC0 %s: actor %r no está en el elenco" % (tid, q))
            acc = a.get("accion")
            if acc in PROHIBIDAS:
                F.append("RC3 %s: «%s» — sin disparos ni golpes ni el impacto" % (tid, acc))
            elif acc not in ACCIONES:
                F.append("RC0 %s: acción %r (%s)" % (tid, acc, ", ".join(sorted(ACCIONES))))
            for k in ("de", "a", "mira"):
                if k in a and punto(ficha, a[k]) is None:
                    F.append("RC0 %s: %s.%s = %r no es un lugar de %s (%s) ni [x, y]" % (tid, q, k, a[k], s["tipo"], ", ".join(ficha["lugares"])))
            if "de" not in a:
                F.append("RC0 %s: %s sin `de`" % (tid, q))
        cam = t.get("camara") or {}
        plano = cam.get("plano", "general")
        if plano not in PLANOS:
            F.append("RC0 %s: plano %r (%s)" % (tid, plano, ", ".join(PLANOS)))
            continue
        if cam.get("lado") and cam["lado"] not in LADOS:
            F.append("RC0 %s: lado %r (%s)" % (tid, cam["lado"], ", ".join(LADOS)))
        if cam.get("movimiento") and cam["movimiento"] not in MOVIMIENTOS:
            F.append("RC0 %s: movimiento %r (%s)" % (tid, cam["movimiento"], ", ".join(MOVIMIENTOS)))
        actores = {a.get("quien") for a in t.get("actores") or []}
        suj = cam.get("sujeto") or (next(iter(actores)) if actores else None)
        props = ficha.get("props") or {}
        if suj is None:
            F.append("RC0 %s: la cámara no tiene sujeto (ni actores en la toma)" % tid)
            continue
        if suj not in actores and suj not in props:
            F.append("RC0 %s: sujeto %r no es un actor de la toma ni un prop de %s (%s)" % (tid, suj, s["tipo"], ", ".join(props)))
            continue
        if plano == "detalle" and suj in actores:
            F.append("RC2 %s: plano detalle de una persona — el detalle es de un objeto, nunca de un rostro" % tid)
        for ev in t.get("eventos") or []:
            if ev.get("prop") not in props:
                F.append("RC0 %s: evento sobre %r, que no es un prop de %s" % (tid, ev.get("prop"), s["tipo"]))
            if not 0 <= float(ev.get("en", 0)) < dur:
                F.append("RC0 %s: evento %s en %.2f s, fuera de la toma" % (tid, ev.get("prop"), float(ev.get("en", 0))))
        clave = (t.get("set"), plano, suj, cam.get("lado"))
        if previo == clave:
            F.append("RC4 %s: repite el encuadre de la toma anterior (%s · %s · %s)" % (tid, t.get("set"), plano, suj))
        previo = clave
        if t.get("titulo"):
            n = len(_palabras(t["titulo"]))
            if n > TITULO_MAX:
                F.append("RC7 %s: titular de %d palabras (≤ %d)" % (tid, n, TITULO_MAX))
            if vistos_titulo and i - vistos_titulo[-1] < TITULO_CADA:
                F.append("RC7 %s: otro titular a %d tomas del anterior (a lo más uno cada %d)" % (tid, i - vistos_titulo[-1], TITULO_CADA))
            vistos_titulo.append(i)
        if not t.get("frase"):
            A.append("%s: sin frase (la oración de la voz que la toma ilustra)" % tid)
    if total > TOTAL_MAX:
        F.append("RC0 %.1f s en total (≤ %d s)" % (total, TOTAL_MAX))
    for i in range(len(tomas) - 2):   # RC4: tres tomas seguidas del mismo plano no alternan general y detalle
        pl = [(tomas[k].get("camara") or {}).get("plano", "general") for k in (i, i + 1, i + 2)]
        if len(set(pl)) == 1:
            F.append("RC4 %s–%s: tres tomas seguidas en plano %s (alterna general, medio y detalle)" % (
                tomas[i].get("id"), tomas[i + 2].get("id"), pl[0]))
    # RC5 y RC6 por oración
    for g in grupos(tomas):
        frase = tomas[g[0]].get("frase") or ""
        ts = [tomas[k] for k in g]
        tipos = {sets.get(t.get("set"), {}).get("tipo") for t in ts}
        detalles = {(sets.get(t.get("set"), {}).get("tipo"), (t.get("camara") or {}).get("sujeto")) for t in ts
                    if (t.get("camara") or {}).get("plano") == "detalle"}
        for sid, s in sets.items():
            for pid, pr in (S.get(s.get("tipo")) or {}).get("props", {}).items():
                if not _menciona(frase, pr.get("palabras", [])) or pid == "reloj":
                    continue
                if pr["tam"] <= DETALLE_TAM and (s["tipo"], pid) not in detalles:
                    F.append("RC5 «%s»: la voz nombra %s y ninguna toma de la frase lo muestra en plano detalle" % (frase[:60], pid))
                elif pr["tam"] > DETALLE_TAM and s["tipo"] not in tipos:
                    A.append("RC5 «%s»: la voz nombra %s y la frase no pasa por %s" % (frase[:60], pid, s["tipo"]))
        if RE_HORA.search(frase):
            ok = "pared_reloj" in tipos or any(re.search(r"\d", t.get("titulo") or "") for t in ts)
            if not ok:
                F.append("RC6 «%s»: la voz da una hora y no sale el reloj ni un titular con la hora" % frase[:60])
    return F, A


# ------------------------------------------------------------------ activos
UA = "hilos-reconstruccion/1.0"
UAL_GIT = "https://raw.githubusercontent.com/J-Ponzo/gltf-universal-animation-library/HEAD/"
UAL_ARCHIVOS = ("AnimationLibrary_Godot_Standard.gltf", "AnimationLibrary_Godot_Standard.bin", "LICENSE")
MH_PAQUETES = ("makehuman_system_assets_cc0", "shirts01_cc0", "shirts02_ccby", "pants01_cc0", "hats01_cc0", "masks01_cc0")
MH_URL = "https://files.makehumancommunity.org/asset_packs/%s/%s.zip"
PH_TEXTURAS = ("asphalt_02", "wood_floor", "grey_plaster")
PH_HDRI = ("modern_buildings_night",)
PH_MODELOS = ("sofa_02", "modern_coffee_table_01", "plastic_monobloc_chair_01", "wall_clock", "rollershutter_door",
              "street_lamp_01", "trashbag", "potted_plant_02", "drawer_cabinet", "modern_ceiling_lamp_01", "covered_car")
# la ropa y el pelo que usa el elenco (humanos.py): si falta, el paquete de MakeHuman no está cargado en MPFB
MH_PRENDAS = ("elvs_hooded_sweat_jacket1", "cortu_cargo_pants", "shoes01", "shoes02", "shoes03",
              "elvs_crude_t-shirt_male", "namuhekam_male_polo_shirt")
MH_PELO = ("short02", "ponytail01")
CREDITOS = {"elvs_hooded_sweat_jacket1": "Sudadera con capucha: Elvaerwyn (CC-BY 4.0, MakeHuman Community)"}


def blender_bin():
    for c in (os.environ.get("BLENDER"), "/Applications/Blender.app/Contents/MacOS/Blender", shutil.which("blender"), shutil.which("Blender")):
        if c and os.path.exists(c):
            return c
    return None


def mpfb_datos():
    """La carpeta de datos de MPFB (ropa, pelo, pieles) en el perfil de Blender del usuario."""
    base = os.path.expanduser("~/Library/Application Support/Blender") if sys.platform == "darwin" else os.path.expanduser("~/.config/blender")
    if not os.path.isdir(base):
        return None
    for v in sorted(os.listdir(base), reverse=True):
        d = os.path.join(base, v, "extensions", ".user", "user_default", "mpfb", "data")
        if os.path.isdir(d):
            return d
    return None


def _curl(url, destino):
    os.makedirs(os.path.dirname(destino), exist_ok=True)
    r = subprocess.run(["curl", "-sSfL", "-A", UA, "-o", destino + ".part", url], capture_output=True, text=True)
    if r.returncode:
        return r.stderr.strip() or "curl %d" % r.returncode
    os.replace(destino + ".part", destino)
    return None


def _ph_json(i):
    tmp = os.path.join(DESC, "polyhaven", ".api", i + ".json")
    if not os.path.exists(tmp) and _curl("https://api.polyhaven.com/files/" + i, tmp):
        return None
    return leer(tmp)


def faltantes():
    """[(qué, ruta, cómo bajarlo o None)] de lo que no está."""
    out = []
    ual = os.path.join(DESC, "ual")
    for f in UAL_ARCHIVOS:
        p = os.path.join(ual, f)
        if not os.path.exists(p):
            out.append(("UAL " + f, p, ("url", UAL_GIT + f)))
    ph = os.path.join(DESC, "polyhaven")
    for t in PH_TEXTURAS:
        for suf in ("Diffuse", "Rough", "nor_gl"):
            p = os.path.join(ph, "%s_%s.jpg" % (t, suf))
            if not os.path.exists(p):
                out.append(("Poly Haven " + t, p, ("textura", t, suf)))
    for h in PH_HDRI:
        p = os.path.join(ph, h + "_2k.hdr")
        if not os.path.exists(p):
            out.append(("Poly Haven " + h, p, ("hdri", h)))
    for m in PH_MODELOS:
        p = os.path.join(ph, "modelos", m, m + ".gltf")
        if not os.path.exists(p):
            out.append(("Poly Haven " + m, p, ("modelo", m)))
    for z in MH_PAQUETES + ("mpfb",):
        p = os.path.join(DESC, "mpfb", z + ".zip")
        if not os.path.exists(p):
            out.append(("MakeHuman " + z, p, ("url", MH_URL % (z.rsplit("_", 1)[0], z)) if z != "mpfb" else None))
    return out


def bajar(item):
    _, p, como = item
    if not como:
        return "a mano (referencias/flujo-reconstruccion.md § Activos)"
    if como[0] == "url":
        return _curl(como[1], p)
    j = _ph_json(como[1])
    if not j:
        return "api.polyhaven.com no respondió"
    try:
        if como[0] == "textura":
            return _curl(j[como[2]]["1k"]["jpg"]["url"], p)
        if como[0] == "hdri":
            return _curl(j["hdri"]["2k"]["hdr"]["url"], p)
        g = j["gltf"]["1k"]["gltf"]
        err = _curl(g["url"], p)
        for sub, v in (g.get("include") or {}).items():
            err = err or _curl(v["url"], os.path.join(os.path.dirname(p), sub))
        return err
    except (KeyError, TypeError) as e:
        return "formato inesperado de Poly Haven (%s)" % e


def cmd_activos(a):
    bl = blender_bin()
    print("Blender:", bl or "FALTA ($BLENDER o /Applications/Blender.app)")
    datos = mpfb_datos()
    print("MPFB:", datos or "FALTA (python3 scripts/reconstruccion.py activos --instalar)")
    falta = faltantes()
    if a.bajar and falta:
        for it in falta:
            err = bajar(it)
            print(("  bajado  " if not err else "  FALLA   ") + it[0] + ("" if not err else " · " + err))
        falta = faltantes()
    if a.instalar and bl:
        zipf = os.path.join(DESC, "mpfb", "mpfb.zip")
        if not datos and os.path.exists(zipf):
            subprocess.run([bl, "--command", "extension", "install-file", "-r", "user_default", "-e", zipf], check=False)
            datos = mpfb_datos()
        if datos:
            paquetes = [os.path.join(DESC, "mpfb", z + ".zip") for z in MH_PAQUETES if os.path.exists(os.path.join(DESC, "mpfb", z + ".zip"))]
            code = ("import bpy, addon_utils\naddon_utils.enable('bl_ext.user_default.mpfb', default_set=True, persistent=True)\n"
                    "for z in %r:\n    bpy.ops.mpfb.load_pack(filepath=z)\nprint('PAQUETES', len(%r))\n" % (paquetes, paquetes))
            subprocess.run([bl, "-b", "--factory-startup", "--python-expr", code], check=False, capture_output=True)
    sin = []
    if datos:
        for p in MH_PRENDAS:
            if not os.path.exists(os.path.join(datos, "clothes", p, p + ".mhclo")):
                sin.append("prenda " + p)
        for p in MH_PELO:
            if not os.path.exists(os.path.join(datos, "hair", p, p + ".mhclo")):
                sin.append("pelo " + p)
    for it in falta:
        print("FALTA", it[0], "·", rel(it[1]))
    for s in sin:
        print("FALTA en MPFB:", s, "(--instalar carga los paquetes de MakeHuman)")
    ok = bl and datos and not falta and not sin
    print("activos: " + ("listos" if ok else "incompletos"))
    return 0 if ok else 1


# ------------------------------------------------------------------ comandos
def cargar(trabajo):
    p = ruta_tomas(os.path.abspath(trabajo))
    T = leer(p)
    if T is None:
        raise SystemExit(falla("no existe %s" % rel(p)))
    return T, os.path.dirname(p)


def ids_hechos(dirt):
    """Los ids del expediente verificado del TRABAJO, si hay (base/hechos.json o hechos.json)."""
    for n in ("hechos.json", os.path.join("base", "hechos.json")):
        H = leer(os.path.join(dirt, n))
        if H is not None:
            lista = H.get("hechos", H) if isinstance(H, dict) else H
            return {h["id"] if isinstance(h, dict) else h for h in lista}
    return None


def cmd_tomas(a):
    T, d = cargar(a.trabajo)
    F, A = revisar(T, ids_hechos(d))
    if a.camaras:
        S = fichas()
        for t in T["tomas"]:
            s = T["sets"].get(t.get("set"))
            if s and s.get("tipo") in S:
                try:
                    c = encuadre(t, S[s["tipo"]])
                    print("%-4s %-12s %-12s %-8s de %s → %s · mira %s · %d mm" % (t.get("id"), s["tipo"], c["plano"], c["movimiento"],
                                                                         c["de"], c["a"], c["mira_a"], c["lente"]))
                except (KeyError, TypeError) as e:
                    print("%-4s sin cámara (%s)" % (t.get("id"), e))
    for x in A:
        print("AVISO " + x)
    for x in F:
        print("FALLA " + x)
    dur = sum(t.get("dur", 0) for t in T["tomas"])
    print("tomas: %d · %.1f s · %s" % (len(T["tomas"]), dur, "0 fallas" if not F else "%d fallas" % len(F)))
    return 1 if F else 0


def cuadros(T):
    """[(id, cuadro inicial, cuadro final)] con cuadros desde 1."""
    out, f = [], 1
    for i, t in enumerate(T["tomas"]):
        n = int(round(t["dur"] * T.get("fps", FPS)))
        out.append((t.get("id") or "t%d" % (i + 1), f, f + n - 1))
        f += n
    return out


def cmd_render(a):
    T, d = cargar(a.trabajo)
    F, _ = revisar(T, ids_hechos(d))
    if F:
        return falla("tomas.json no pasa RC (reconstruccion.py tomas %s --check)" % rel(d))
    bl = blender_bin()
    if not bl or not mpfb_datos():
        return falla("falta Blender o MPFB (reconstruccion.py activos)")
    salida = os.path.join(d, "prueba" if a.prueba else "render")
    os.makedirs(salida, exist_ok=True)
    cmd = [bl, "-b", "--factory-startup", "--python", MOTOR_PY, "--", "--tomas", ruta_tomas(d), "--salida", salida,
           "--escala", str(a.escala)]
    if a.prueba:
        cmd.append("--prueba")
    if a.solo:
        cmd += ["--solo", a.solo]
    if a.blend:
        cmd += ["--blend", os.path.join(d, "escena.blend")]
    t0 = time.time()
    log = os.path.join(d, "blender.log")
    with open(log, "w") as f:
        r = subprocess.run(cmd, stdout=f, stderr=subprocess.STDOUT)
    if r.returncode:
        return falla("Blender salió con %d (ver %s)" % (r.returncode, rel(log)))
    seg = time.time() - t0
    if a.prueba:
        pngs = sorted(x for x in os.listdir(salida) if x.startswith("p_") and x.endswith(".png"))
        if pngs:
            cols = min(len(pngs), 6)
            filas = (len(pngs) + cols - 1) // cols
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-pattern_type", "glob", "-i", os.path.join(salida, "p_*.png"),
                            "-vf", "scale=300:-1,tile=%dx%d" % (cols, filas), os.path.join(d, "hoja.png")], check=False)
        print("prueba: %d cuadros en %.0f s → %s" % (len(pngs), seg, rel(os.path.join(d, "hoja.png"))))
    else:
        n = len([x for x in os.listdir(salida) if x.startswith("f_")])
        print("render: %d cuadros en %.0f s (%.2f s/cuadro) → %s" % (n, seg, seg / max(n, 1), rel(salida)))
    return 0


def cmd_capas(a):
    T, d = cargar(a.trabajo)
    r = subprocess.run(["node", CAPAS_JS, ruta_tomas(d), os.path.join(d, "capas")])
    return r.returncode


def cmd_montar(a):
    T, d = cargar(a.trabajo)
    rend = os.path.join(d, "render")
    if not os.path.exists(os.path.join(rend, "f_0001.png")):
        return falla("falta la placa (reconstruccion.py render %s)" % rel(d))
    capas = os.path.join(d, "capas")
    out = os.path.join(d, "salida")
    os.makedirs(out, exist_ok=True)
    fps = T.get("fps", FPS)
    voz = os.path.join(d, "voz.mp3")
    for fmt, recorte in (("9x16", None), ("4x5", "crop=1080:1350:0:285")):
        ins = ["-framerate", str(fps), "-i", os.path.join(rend, "f_%04d.png")]
        fil, ult, k = [], "[0:v]" if not recorte else "[base]", 1
        if recorte:
            fil.append("[0:v]%s[base]" % recorte)
        for tid, f0, f1 in cuadros(T):
            capa = os.path.join(capas, "%s_%s.png" % (tid, fmt))
            if not os.path.exists(capa):
                continue
            ins += ["-i", capa]
            fil.append("%s[%d:v]overlay=enable='between(n,%d,%d)'[v%d]" % (ult, k, f0 - 1, f1 - 1, k))
            ult, k = "[v%d]" % k, k + 1
        audio = []
        if os.path.exists(voz):
            ins += ["-i", voz]
            audio = ["-map", "%d:a" % k, "-c:a", "aac", "-b:a", "192k", "-shortest"]
        fil.append("%sformat=yuv420p[out]" % ult)
        dest = os.path.join(out, "video_%s.mp4" % fmt)
        r = subprocess.run(["ffmpeg", "-v", "error", "-y"] + ins + ["-filter_complex", ";".join(fil), "-map", "[out]"] + audio +
                           ["-c:v", "libx264", "-crf", "18", "-preset", "slow", "-r", str(fps), dest])
        if r.returncode:
            return falla("ffmpeg (%s)" % fmt)
        print("montado:", rel(dest))
    return 0


def main():
    ap = argparse.ArgumentParser(prog="reconstruccion.py", description=__doc__.split("\n\n")[0],
                                 formatter_class=argparse.RawDescriptionHelpFormatter, epilog="Guía: referencias/flujo-reconstruccion.md")
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("activos", help="lo que el motor necesita; --bajar trae lo que falte; --instalar pone MPFB")
    s.add_argument("--bajar", action="store_true")
    s.add_argument("--instalar", action="store_true")
    s = sub.add_parser("tomas", help="gates RC0–RC8 sobre TRABAJO/tomas.json")
    s.add_argument("trabajo")
    s.add_argument("--check", action="store_true")
    s.add_argument("--camaras", action="store_true", help="imprime la cámara que sale de cada toma")
    s = sub.add_parser("render", help="la placa en Blender")
    s.add_argument("trabajo")
    s.add_argument("--prueba", action="store_true", help="un cuadro por toma y la hoja")
    s.add_argument("--escala", type=int, default=100)
    s.add_argument("--solo", help="ids de toma separados por coma (con --prueba)")
    s.add_argument("--blend", action="store_true", help="guarda TRABAJO/escena.blend")
    s = sub.add_parser("capas", help="la capa de texto por toma (9:16 y 4:5)")
    s.add_argument("trabajo")
    s = sub.add_parser("montar", help="placa + capas (+ voz) → TRABAJO/salida/")
    s.add_argument("trabajo")
    a = ap.parse_args()
    return {"activos": cmd_activos, "tomas": cmd_tomas, "render": cmd_render, "capas": cmd_capas, "montar": cmd_montar}[a.cmd](a)


if __name__ == "__main__":
    sys.exit(main())
