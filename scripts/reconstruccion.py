#!/usr/bin/env python3
"""/reconstruccion · un suceso real ya aclarado, reconstruido en 3D realista (modo `reconstruccion` de /video-3d).

Tomas cortas de 1.5–4 s con corte seco, personas MakeHuman (MPFB, CC0) con ropa y pelo, animadas con el maniquí de
Quaternius (UAL, CC0), en sets de Blender con muebles y texturas de Poly Haven (CC0). La fuente de verdad visual es
TRABAJO/tomas.json (contrato en referencias/flujo-reconstruccion.md); la placa la dibuja Blender
(scripts/reconstruccion_blender.py) y el texto va encima en una capa transparente (scripts/reconstruccion_capas.js).

Subcomandos (la cadena, en orden):
  activos [--bajar] [--instalar]     lo que el motor necesita (Blender, MPFB y sus paquetes, UAL, Poly Haven); --bajar
                                     trae lo que falte a sesiones/_descargas/ (caché); --instalar pone MPFB en Blender
  preparar SLUG --tema T --musica-tema M [--duracion 75]
                                     el TRABAJO sesiones/video3d-SLUG/ (video3d.py preparar) en modo reconstruccion
  digesto TRABAJO                    lo que lee el director: hechos publicables, sets, elenco, acciones, cámara, reglas
  tomas TRABAJO --check [--camaras]  gates RC0–RC8 sobre tomas.json; --camaras imprime la cámara de cada toma
  guion TRABAJO --check              RC0–RC9 (también la voz) y, si pasa, locucion.json para video3d.py voz|descargar
  render TRABAJO [--prueba] [--escala N] [--solo t1,t3] [--blend]
                                     la placa 9:16 en Blender: --prueba, un cuadro por toma y la hoja (hoja.png);
                                     sin él, todos los cuadros en TRABAJO/render/
  tiempos TRABAJO                    la voz manda: la dur de cada toma, voz.wav de corrido y tiempos.json (palabras)
  capas TRABAJO                      titulares, subtítulo palabra por palabra, «Sígueme» a la mitad y la tarjeta final
  montar TRABAJO                     placa + capas + barra de progreso + voz y música → TRABAJO/salida/ (9:16 y 4:5)
  producir TRABAJO [--escala N] [--sin-render]
                                     tiempos → render → capas → montar
  entregar TRABAJO                   videos3d/<fecha>-<slug>/: video.mp4, video_4x5.mp4, portadas, caption.md (crédito
                                     CC-BY antes de los hashtags), subtitulos.srt, fuentes.md, guion.json de entrega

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
# vehículos hechos en el motor (reconstruccion_motor/vehiculos.py): sin marca ni logo, solo tipo y color de la fuente
TIPOS_VEHICULO = {"camioneta", "pickup", "sedan", "microbus"}
ASIENTOS = ("conductor", "copiloto", "atras_izq", "atras_der")
PERFILES = ("constante", "frena", "arranca")
PROP_LEJOS = 0.9   # a un prop que no es detalle, la cámara se pone a 0.9 veces lo que mide (si es más que el plano)
VEH_LEJOS = 1.6    # a un vehículo la cámara se pone 1.6 veces más lejos que a una persona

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


def piso(ficha, v):
    """La altura del piso de un lugar: un lugar [x, y, z] está sobre una tarima o un escalón; los demás, en 0."""
    p = ficha["lugares"].get(v) if isinstance(v, str) else v
    if isinstance(p, (list, tuple)) and len(p) >= 3 and isinstance(p[2], (int, float)):
        return float(p[2])
    return 0.0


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
    """La cámara dentro de la caja del set y fuera de sus zonas `evitar` (un camellón con árboles): si cae dentro de
    una, sale por el borde más cercano en X."""
    c = ficha.get("caja")
    if c:
        x, y = min(max(x, c[0]), c[1]), min(max(y, c[2]), c[3])
    for x0, x1, y0, y1 in ficha.get("evitar") or []:
        if x0 < x < x1 and y0 < y < y1:
            x = x0 if x - x0 < x1 - x else x1
    return x, y


def encuadre(toma, ficha, prop_pos=None):
    """La cámara de una toma (coordenadas locales del set): {de, a, mira_de, mira_a, lente, f}.

    La toma trae `camara` con `plano` (PLANOS), `sujeto` (un actor de la toma o un prop del set), `lado` (LADOS,
    relativo a hacia donde mira el sujeto) y `movimiento` (MOVIMIENTOS); `de`/`a`/`mira_de`/`mira_a` explícitos mandan.
    `prop_pos` deja al motor pasar la posición real de un prop (la altura de una mesa sale del modelo)."""
    cam = toma.get("camara") or {}
    plano = cam.get("plano", "general")
    actores = {a["quien"]: a for a in toma.get("actores") or []}
    vehs = {v["quien"]: v for v in toma.get("vehiculos") or []}
    suj = cam.get("sujeto") or (next(iter(actores)) if actores else (next(iter(vehs)) if vehs else None))
    d, alto, mz, lente, fst = PLANOS[plano]
    lente = cam.get("lente", lente)
    fst = cam.get("f", fst)
    off = LADOS.get(cam.get("lado", "espalda" if plano == "espalda" else ("frente_der" if plano != "detalle" else "frente")), 0)
    mov = cam.get("movimiento")
    vfov = 2 * math.atan(18.0 / lente)  # sensor de 36 mm sobre el lado largo (vertical en 9:16)
    if suj in vehs and plano == "detalle":   # el costado de un vehículo: la lámina de las puertas delanteras
        p0, p1, ang = recorrido(ficha, vehs[suj])
        mira_de = [p0[0], p0[1], 0.85]
        mira_a = [p1[0], p1[1], 0.85]
        ancho = 3.2   # las dos puertas de un costado, con aire
        d = (ancho * 9 / 16) / 2 / math.tan(math.atan(18.0 / lente * 9 / 16)) + 1.0
        el = math.radians(8)
        mov = mov or ("seguir" if p0 != p1 else "quieta")
        base0, base1 = (p0 if mov == "seguir" else p1), p1
    elif suj in vehs:
        p0, p1, ang = recorrido(ficha, vehs[suj])
        d = d * VEH_LEJOS + 2.4   # desde el centro: la mitad del vehículo no cuenta como distancia
        mira_de = [p0[0], p0[1], 1.0]
        mira_a = [p1[0], p1[1], 1.0]
        mov = mov or ("seguir" if plano in ("espalda", "medio") and p0 != p1 else "quieta")
        base0 = p0 if mov == "seguir" else p1
        base1 = p1
        el = None
    elif suj in actores:
        p0, p1, ang = recorrido(ficha, actores[suj])
        cae = actores[suj].get("accion") == "caer"
        zp = piso(ficha, actores[suj].get("de"))   # sobre una tarima, todo sube con ella
        alto += zp
        mira_de = [p0[0], p0[1], mz + zp]
        mira_a = [p1[0], p1[1], (0.45 if cae else mz) + zp]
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
        else:   # un prop grande (un hotel, un estrado) se ve entero: la distancia crece con lo que mide
            el = None
            d = max(d, pr["tam"] * PROP_LEJOS)
            alto = max(alto, pos[2] + 0.9)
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
RASGOS = ("edad", "piel", "pelo", "barba", "lentes", "prendas")   # lo que una caracterización puede traer


def _caracterizacion(eid, c):
    """RC2, la excepción (2026-12-17): una figura pública puede llevar sus rasgos (edad, pelo, barba, lentes, ropa),
    cada uno anotado en `fuente.rasgos` con la foto de prensa que lo muestra; nunca la cara (sigue la genérica)."""
    if c is None:
        return []
    F = []
    if not isinstance(c, dict):
        return ["RC2 elenco %s: caracterizacion debe ser un objeto" % eid]
    if c.get("figura_publica") is not True:
        F.append("RC2 elenco %s: caracterización solo de una figura pública (figura_publica: true)" % eid)
    fu = c.get("fuente") or {}
    if not (str(fu.get("url", "")).startswith("http") and fu.get("credito") and isinstance(fu.get("rasgos"), dict)):
        F.append("RC2 elenco %s: la caracterización lleva fuente {url, credito, rasgos: {rasgo: lo que la foto muestra}}" % eid)
    usados = [k for k in RASGOS if k in c]
    for k in c:
        if k not in RASGOS + ("figura_publica", "fuente"):
            F.append("RC2 elenco %s: caracterización con «%s» (solo %s: nunca la cara)" % (eid, k, ", ".join(RASGOS)))
    for k in usados:
        if k not in (fu.get("rasgos") or {}):
            F.append("RC2 elenco %s: el rasgo «%s» no está anotado en fuente.rasgos" % (eid, k))
    return F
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
        F += _caracterizacion(eid, e.get("caracterizacion"))
    vehiculos = T.get("vehiculos") or {}
    for vid, v in vehiculos.items():
        if v.get("tipo") not in TIPOS_VEHICULO:
            F.append("RC0 vehículo %s: tipo %r (%s)" % (vid, v.get("tipo"), ", ".join(sorted(TIPOS_VEHICULO))))
        c = v.get("color")
        if c is not None and not (isinstance(c, list) and len(c) == 3 and all(isinstance(x, (int, float)) and 0 <= x <= 1 for x in c)):
            F.append("RC0 vehículo %s: color %r ([r, g, b] de 0 a 1)" % (vid, c))
        if v.get("rol") and v["rol"] not in ROLES:
            F.append("RC0 vehículo %s: rol %r (%s)" % (vid, v.get("rol"), ", ".join(sorted(ROLES))))
        for k in ("marca", "modelo", "placa", "logo"):
            if k in v:
                F.append("RC2 vehículo %s: «%s» — sin marca, modelo, placa ni logo: el tipo y el color de la fuente bastan" % (vid, k))
        if vid in elenco:
            F.append("RC0 vehículo %s: el id ya es de una persona del elenco" % vid)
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
        if i == len(tomas) - 1:
            dur -= T.get("cola") or 0   # la cola del «Sígueme en» no es toma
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
                    F.append("RC1 %s: respaldo %r no está en el expediente verificado (confirmado, una_fuente o en_disputa)" % (tid, h))
                elif hechos[h] != "confirmado" and not RE_ATRIBUYE.search(t.get("voz") or t.get("frase") or ""):
                    A.append("RC1 %s: %s es %s y la oración no lo atribuye («según el MP…»)" % (tid, h, hechos[h]))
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
        for v in t.get("vehiculos") or []:
            q = v.get("quien")
            if q not in vehiculos:
                F.append("RC0 %s: vehículo %r no está en `vehiculos`" % (tid, q))
            for k in ("de", "a"):
                if k in v and punto(ficha, v[k]) is None:
                    F.append("RC0 %s: %s.%s = %r no es un lugar de %s ni [x, y]" % (tid, q, k, v[k], s["tipo"]))
            if "de" not in v:
                F.append("RC0 %s: %s sin `de`" % (tid, q))
            if v.get("perfil", "constante") not in PERFILES:
                F.append("RC0 %s: %s.perfil %r (%s)" % (tid, q, v.get("perfil"), ", ".join(PERFILES)))
            if not 0 <= float(v.get("desde", 0)) < float(v.get("hasta", dur)) <= dur + 1e-6:
                F.append("RC0 %s: %s se mueve de %.2f a %.2f s, fuera de la toma" % (tid, q, float(v.get("desde", 0)), float(v.get("hasta", dur))))
            for asiento, quien in (v.get("ocupantes") or {}).items():
                if asiento not in ASIENTOS:
                    F.append("RC0 %s: %s.ocupantes: asiento %r (%s)" % (tid, q, asiento, ", ".join(ASIENTOS)))
                if quien not in elenco:
                    F.append("RC0 %s: %s.ocupantes.%s = %r no está en el elenco" % (tid, q, asiento, quien))
            imp = v.get("impactos")
            if imp is not None:
                if not isinstance(imp, dict) or imp.get("lado", "izq") not in ("izq", "der") or not 0 <= float(imp.get("en", 0)) < dur:
                    F.append("RC0 %s: %s.impactos = {en: s dentro de la toma, lado: izq|der}" % (tid, q))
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
        vehs_t = {v.get("quien") for v in t.get("vehiculos") or []}
        suj = cam.get("sujeto") or (next(iter(actores)) if actores else (next(iter(vehs_t)) if vehs_t else None))
        props = ficha.get("props") or {}
        if suj is None:
            F.append("RC0 %s: la cámara no tiene sujeto (ni actores en la toma)" % tid)
            continue
        if suj not in actores and suj not in props and suj not in vehs_t:
            F.append("RC0 %s: sujeto %r no es un actor ni un vehículo de la toma ni un prop de %s (%s)" % (tid, suj, s["tipo"], ", ".join(props)))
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
              "street_lamp_01", "trashbag", "potted_plant_02", "drawer_cabinet", "modern_ceiling_lamp_01", "covered_car",
              "jacaranda_tree", "fire_hydrant", "concrete_road_barrier", "wooden_table_02", "dining_chair_02",
              "painted_wooden_bench", "potted_plant_04", "planter_box_01", "modern_arm_chair_01")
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


# ------------------------------------------------------------------ el digesto del director (regla 2: no lee JSON enteros)
def cmd_digesto(a):
    """Lo que el director necesita para escribir tomas.json: los hechos publicables (id, estado, fecha, lugar, texto),
    los sets con sus lugares y props, el elenco, las acciones, los planos y las reglas RC en una línea cada una."""
    d = os.path.abspath(a.trabajo)
    import glob
    print("# Digesto de /reconstruccion · %s\n" % rel(d))
    st = leer(os.path.join(d, "video3d.json"), {})
    print("Tema: %s · paleta %s · objetivo %s s\n" % (st.get("tema"), st.get("paleta"), st.get("duracion_s")))
    print("## Hechos publicables (el `respaldo` de cada toma; una_fuente y en_disputa van atribuidos en la voz)\n")
    n = 0
    for f in sorted(glob.glob(os.path.join(d, "verificacion_*.json"))):
        for h in (leer(f) or {}).get("hechos") or []:
            if h.get("estado") in PUBLICABLES:
                n += 1
                print("- %s · %s · %s · %s · %s" % (h["id"], h["estado"], h.get("fecha") or "s/f", h.get("lugar") or "", h.get("texto", "")))
    if not n:
        print("(sin expediente: la investigación no ha cerrado; nada se dibuja sin respaldo)")
    S = fichas()
    print("\n## Sets (design/reconstruccion/sets.json)\n")
    for k, f in S.items():
        props = ", ".join("%s (%.2f m%s)" % (p, v["tam"], ", detalle" if v["tam"] <= DETALLE_TAM else "") for p, v in f.get("props", {}).items())
        print("- **%s** · %s\n  lugares: %s\n  props: %s%s" % (k, f["describe"], ", ".join(f["lugares"]), props,
              ("\n  params: " + "; ".join("%s = %s" % x for x in f["params"].items())) if f.get("params") else ""))
    print("\n## Elenco · tipos %s · roles %s (genero 0–1, piel de MakeHuman, colores {prenda: [r, g, b]}, rotulo)" % (
        ", ".join(sorted(TIPOS_ELENCO)), ", ".join(sorted(ROLES))))
    print("\n## Vehículos · tipos %s, sin marca ni modelo (RC2); en la toma: {quien, de, a, desde, hasta, perfil: %s, "
          "ocupantes: {%s: id del elenco}, impactos: {en, lado: izq|der}} — las marcas van en la lámina, nunca en una persona; "
          "la cámara encuadra un vehículo como a un actor (más lejos) y el detalle de un vehículo es su costado" % (
              ", ".join(sorted(TIPOS_VEHICULO)), " | ".join(PERFILES), " | ".join(ASIENTOS)))
    print("\n## Acciones\n" + ", ".join(sorted(ACCIONES)) + "\nNunca (RC3): " + ", ".join(sorted(PROHIBIDAS)))
    print("\n## Cámara\nplanos: %s\nlados: %s\nmovimientos: %s" % (", ".join(PLANOS), ", ".join(LADOS), ", ".join(MOVIMIENTOS)))
    print("\n## Reglas (gate: reconstruccion.py guion TRABAJO --check)\n"
          "RC1 respaldo verificado por toma · RC2 nadie se parece a nadie; detalle solo de objetos · RC3 sin disparos ni golpes · "
          "RC4 toma de %.1f–%.1f s, sin repetir encuadre, sin 3 planos iguales seguidos · RC5 objeto chico nombrado → detalle · "
          "RC6 hora dicha → reloj o titular · RC7 titular ≤ %d palabras, uno cada %d tomas · RC8 sin video real (TM0) · "
          "RC9 voz: cifras en palabras, «Guatemala» en la 1.ª oración, nada que anuncie el video, cierre ≤ %d caracteres · "
          "RC10 subtítulo palabra por palabra (lo hace `capas`)" % (DUR_MIN, DUR_MAX, TITULO_MAX, TITULO_CADA, CIERRE_MAX))
    return 0


# ------------------------------------------------------------------ comandos
def cargar(trabajo):
    p = ruta_tomas(os.path.abspath(trabajo))
    T = leer(p)
    if T is None:
        raise SystemExit(falla("no existe %s" % rel(p)))
    return T, os.path.dirname(p)


PUBLICABLES = ("confirmado", "una_fuente", "en_disputa")   # como historia.PUBLICABLES
RE_ATRIBUYE = re.compile(r"\b(según|segun|de acuerdo con|dijo|dijeron|informó|informo|afirmó|afirma|señaló|denunció|reportó)\b", re.I)


def ids_hechos(dirt):
    """{id: estado} del expediente verificado del TRABAJO: los hechos publicables de los verificacion_<eje>.json de los
    agentes de /historia (o un hechos.json); None si el TRABAJO no trae expediente (la maqueta)."""
    import glob
    out = {}
    for f in sorted(glob.glob(os.path.join(dirt, "verificacion_*.json"))):
        for h in (leer(f) or {}).get("hechos") or []:
            if h.get("estado") in PUBLICABLES:
                out[h["id"]] = h["estado"]
    for n in ("hechos.json", os.path.join("base", "hechos.json")):
        H = leer(os.path.join(dirt, n))
        if H is not None:
            for h in (H.get("hechos", H) if isinstance(H, dict) else H):
                out[h["id"] if isinstance(h, dict) else h] = h.get("estado", "confirmado") if isinstance(h, dict) else "confirmado"
    return out or None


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
    if a.prueba and not a.solo:   # la hoja es de esta corrida: nada de cuadros de un guion anterior
        for x in os.listdir(salida):
            if x.startswith("p_") and x.endswith(".png"):
                os.remove(os.path.join(salida, x))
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
        T = leer(ruta_tomas(d))
        pngs = [os.path.join(salida, "p_%s.png" % t["id"]) for t in T["tomas"]
                if os.path.exists(os.path.join(salida, "p_%s.png" % t["id"]))]   # en el orden del guion
        if pngs:
            cols = min(len(pngs), 6)
            filas = (len(pngs) + cols - 1) // cols
            lista = os.path.join(salida, "hoja.txt")
            with open(lista, "w") as f:
                f.write("".join("file '%s'\n" % x for x in pngs))
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lista,
                            "-vf", "scale=300:-1,tile=%dx%d" % (cols, filas), "-frames:v", "1", os.path.join(d, "hoja.png")], check=False)
        print("prueba: %d cuadros en %.0f s → %s" % (len(pngs), seg, rel(os.path.join(d, "hoja.png"))))
    else:
        n = len([x for x in os.listdir(salida) if x.startswith("f_")])
        print("render: %d cuadros en %.0f s (%.2f s/cuadro) → %s" % (n, seg, seg / max(n, 1), rel(salida)))
    return 0


# ------------------------------------------------------------------ la voz (el protocolo común: video.py voz / descargar)
VELOCIDAD = 1.1          # como video.VELOCIDAD: la voz se acelera con atempo sin cambiar el tono
HUECO = 0.25             # aire entre oraciones
COLA_CIERRE = 2.8        # como video.COLA_CIERRE: «Sígueme en» se queda tras la última palabra
SUB_MAX = 6              # RC10: a lo más 6 palabras a la vez en el subtítulo
CIERRE_MAX = 160         # F9: el cierre dice la consecuencia en ≤ 160 caracteres
RE_ANUNCIA = re.compile(r"\b(al final|vas a ver|qu[ée]date|no te vayas|en este video|te voy a contar|hasta el final)\b", re.I)
ANUNCIATE = "Si quieres anunciarte con nosotros, mándanos mensaje."
ESTADO = "reconstruccion.json"


def voz_de(t):
    return t.get("voz") or t.get("frase") or ""


def revisar_voz(T):
    """RC9 sobre la voz, antes de gastar: cifras en palabras, «Guatemala» en la primera oración, nada que anuncie el
    video y un cierre de ≤ 160 caracteres en la última toma."""
    F, A = [], []
    tomas = T.get("tomas") or []
    gs = grupos(tomas)
    if not gs:
        return F, A
    for g in gs:
        v = voz_de(tomas[g[0]])
        if re.search(r"\d", v):
            F.append("RC9 «%s»: la voz lleva cifras; van en palabras (`voz` de la toma, «ocho y media»)" % v[:60])
        if RE_ANUNCIA.search(v):
            F.append("RC9 «%s»: anuncia el video («%s»); la promesa abre una pregunta de la historia" % (v[:60], RE_ANUNCIA.search(v).group(0)))
    v1 = voz_de(tomas[gs[0][0]])
    if "guatemala" not in v1.lower():
        F.append("RC9 la primera oración no dice «Guatemala» (R3: en ≤ 6 s)")
    elif len(v1) / 15.5 / VELOCIDAD > 6.5:
        A.append("RC9 la primera oración dura ≈ %.1f s (≤ 6 s con «Guatemala» y un verbo)" % (len(v1) / 15.5 / VELOCIDAD))
    ult = tomas[-1]
    if not ult.get("cierre"):
        F.append("RC9 la última toma no es el cierre (`cierre: true`)")
    else:
        g = gs[-1]
        texto = voz_de(tomas[g[0]])
        if len(texto) > CIERRE_MAX:
            F.append("RC9 el cierre tiene %d caracteres (F9: ≤ %d)" % (len(texto), CIERRE_MAX))
    return F, A


def locucion(T, st=None):
    """locucion.json desde tomas.json: una escena de voz por oración (tomas seguidas con la misma `frase`), de corrido en
    secuencias de ≤ 4 oraciones; así `video3d.py voz|descargar|voz-falsa` (→ video.py) la graban como cualquier 3D."""
    import video as VD  # la voz y su modelo, una sola fuente
    tomas = T["tomas"]
    gs = grupos(tomas)
    escenas = []
    for n, g in enumerate(gs, 1):
        t = tomas[g[0]]
        tipo = "gancho" if n == 1 else ("cierre" if t.get("cierre") else "tarjeta")
        acto = 1 if n <= max(1, len(gs) // 4) else (3 if n > len(gs) * 2 // 3 else 2)
        v = voz_de(t)
        escenas.append({"n": n, "tipo": tipo, "acto": acto, "secuencia": None, "plantilla": "reconstruccion", "tuit": None,
                        "pantalla": t.get("frase") or v, "voz": v, "prompt": v, "tomas": [tomas[k].get("id") for k in g],
                        "segmentos": [{"p": t.get("frase") or v, "v": v, "num": False}]})
    secuencias = []
    for k, i in enumerate(range(0, len(escenas), 4), 1):
        bloque = escenas[i:i + 4]
        prompt = " ".join(e["voz"] for e in bloque)
        for e in bloque:
            e["secuencia"] = k
        secuencias.append({"k": k, "escenas": [e["n"] for e in bloque], "prompt": prompt, "caracteres": len(prompt)})
    car = sum(len(e["voz"]) for e in escenas)
    return {"voz": VD.VOZ, "caracteres": car, "estimado_s": round(car / 15.5 / VELOCIDAD, 1),
            "objetivo_s": (st or {}).get("duracion_s"), "n_escenas": len(escenas), "voz_continua": True,
            "secuencias": secuencias, "escenas": escenas, "modo": "reconstruccion"}


def escribir(ruta, obj):
    with open(ruta + ".tmp", "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)
        f.write("\n")
    os.replace(ruta + ".tmp", ruta)


def cmd_preparar(a):
    r = subprocess.run([sys.executable, os.path.join(AQUI, "video3d.py"), "preparar", a.slug, "--tema", a.tema,
                        "--musica-tema", a.musica_tema, "--duracion", str(a.duracion)] + (["--de-cero"] if a.de_cero else []))
    if r.returncode:
        return r.returncode
    d = os.path.join(RAIZ, "sesiones", "video3d-" + a.slug)
    st = leer(os.path.join(d, ESTADO), {})
    st.update({"modo": "reconstruccion", "slug": a.slug, "tema": a.tema})
    escribir(os.path.join(d, ESTADO), st)
    print("TRABAJO %s · modo reconstruccion (tomas.json: referencias/flujo-reconstruccion.md)" % rel(d))
    return 0


def cmd_guion(a):
    """RC0–RC9 sobre tomas.json y, si pasa, locucion.json (lo que la voz va a decir)."""
    T, d = cargar(a.trabajo)
    F, A = revisar(T, ids_hechos(d))
    F2, A2 = revisar_voz(T)
    F, A = F + F2, A + A2
    for x in A:
        print("AVISO " + x)
    for x in F:
        print("FALLA " + x)
    if F:
        print("guion: %d fallas" % len(F))
        return 1
    st = leer(os.path.join(d, "video3d.json"), {})
    loc = locucion(T, st)
    escribir(os.path.join(d, "locucion.json"), loc)
    print("guion: 0 fallas → %s · %d oraciones · %d caracteres (≈ %d créditos) · ≈ %.0f s de voz" % (
        rel(os.path.join(d, "locucion.json")), loc["n_escenas"], loc["caracteres"], loc["caracteres"], loc["estimado_s"]))
    return 0


def _dur(ruta):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", ruta], capture_output=True, text=True)
    return float(r.stdout.strip())


def _escalar_movimientos(t, f):
    """Los tiempos de los movimientos y eventos de una toma (desde, hasta, en) se escriben contra la duración del
    guion; cuando la voz la estira o la encoge, se escalan igual (desde el valor del guion: se puede repetir)."""
    for lista, claves in (("actores", ("desde", "hasta")), ("vehiculos", ("desde", "hasta")), ("eventos", ("en",))):
        for x in t.get(lista) or []:
            for k in claves:
                if k in x:
                    g = x.setdefault(k + "_guion", x[k])
                    x[k] = round(g * f, 4)


def cmd_tiempos(a):
    """La voz manda: cada oración dura lo que su voz (atempo 1.1) más el aire, y sus tomas se reparten ese tiempo en la
    proporción que traían; escribe la `dur` de cada toma, voz.wav (de corrido) y tiempos.json (las palabras)."""
    T, d = cargar(a.trabajo)
    loc = leer(os.path.join(d, "locucion.json"))
    if not loc:
        return falla("falta locucion.json (reconstruccion.py guion %s --check)" % rel(d))
    audio = os.path.join(d, "audio")
    fps = T.get("fps", FPS)
    tomas = {t["id"]: t for t in T["tomas"]}
    piezas, palabras, escenas, t = [], [], [], 0.0
    for e in loc["escenas"]:
        mp3, pal = os.path.join(audio, "voz_%d.mp3" % e["n"]), os.path.join(audio, "palabras_%d.json" % e["n"])
        if not (os.path.exists(mp3) and os.path.exists(pal)):
            return falla("falta la voz de la oración %d (video3d.py descargar|voz-falsa %s)" % (e["n"], rel(d)))
        wav = os.path.join(audio, "rc_%d.wav" % e["n"])
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", mp3, "-filter:a", "atempo=%s" % VELOCIDAD, "-ar", "48000", "-ac", "1", wav], check=True)
        dur = _dur(wav)
        ultima = e is loc["escenas"][-1]
        largo = dur + (COLA_CIERRE if ultima else HUECO)
        for w in leer(pal):
            palabras.append({"text": w["text"], "start": round(t + w["start"] / VELOCIDAD, 3), "end": round(t + w["end"] / VELOCIDAD, 3), "n": e["n"]})
        piezas.append((wav, largo))
        escenas.append({"n": e["n"], "ini": round(t, 3), "voz_fin": round(t + dur, 3), "fin": round(t + largo, 3)})
        # las tomas de la oración: en cuadros enteros, en la proporción del guion
        ids = e["tomas"]
        pesos = [tomas[i].setdefault("dur_guion", tomas[i].get("dur", 2.5)) for i in ids]
        total_c = int(round((t + largo) * fps)) - int(round(t * fps))
        # la cola del cierre es de la última toma y no se reparte: el reparto es sobre la voz
        cola_c = int(round(COLA_CIERRE * fps)) if ultima else 0
        resto = total_c - cola_c
        for k, i in enumerate(ids):
            c = resto if k == len(ids) - 1 else int(round((total_c - cola_c) * pesos[k] / sum(pesos)))
            tomas[i]["dur"] = round((c + (cola_c if k == len(ids) - 1 else 0)) / fps, 4)
            resto -= c
            _escalar_movimientos(tomas[i], (c / fps) / pesos[k])
        t += largo
    T["cola"] = COLA_CIERRE
    # voz de corrido: cada oración seguida de su silencio
    lista = os.path.join(audio, "rc_lista.txt")
    with open(lista, "w") as f:
        for k, (wav, largo) in enumerate(piezas):
            sil = os.path.join(audio, "rc_sil_%d.wav" % k)
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono", "-t",
                            "%.3f" % max(0.01, largo - _dur(wav)), sil], check=True)
            f.write("file '%s'\nfile '%s'\n" % (wav, sil))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lista, "-c", "pcm_s16le", os.path.join(d, "voz.wav")], check=True)
    escribir(ruta_tomas(d), T)
    escribir(os.path.join(d, "tiempos.json"), {"total": round(t, 3), "escenas": escenas, "palabras": palabras})
    F, _ = revisar(T, ids_hechos(d))
    for x in F:
        print("FALLA " + x)
    print("tiempos: %.1f s · %d palabras · %d tomas%s" % (t, len(palabras), len(T["tomas"]), "" if not F else
          " · %d fallas (una toma fuera de 1.5–4 s: parte la oración en más tomas o júntalas)" % len(F)))
    return 1 if F else 0


# ------------------------------------------------------------------ la capa de texto
FORMATOS = {"9x16": (1080, 1920), "4x5": (1080, 1350)}
RECORTE_45 = (1920 - 1350) // 2      # el 4:5 es el centro del 9:16 (la placa se dibuja una vez)
BARRA = {"9x16": (85, 200, 910, 8), "4x5": (85, 60, 910, 8)}


def _norm(w):
    return re.sub(r"[^\wáéíóúñü0-9]", "", w.lower())


def piezas_capa(T, tiempos):
    """Lo que dibuja la capa: titulares por toma, los estados del subtítulo palabra por palabra (RC10, clave en acento),
    el «Sígueme» a la mitad (V25) y la tarjeta final. → (piezas, ventanas) en segundos."""
    tomas, t0 = T["tomas"], 0.0
    vent = []
    for t in tomas:
        vent.append((t0, t0 + t["dur"]))
        t0 += t["dur"]
    total = t0
    piezas = []
    for t, (ini, fin) in zip(tomas, vent):
        if t.get("titulo"):
            piezas.append({"tipo": "titulo", "texto": t["titulo"], "ini": ini, "fin": fin, "id": "tit_" + t["id"]})
    claves = {}
    for t in tomas:
        claves[t["id"]] = {_norm(w) for m in re.findall(r"\*(.+?)\*", t.get("sub") or "") for w in m.split()}
    subs = []
    if tiempos:
        ws = tiempos["palabras"]
        for t, (ini, fin) in zip(tomas, vent):
            mias = [w for w in ws if ini - 1e-3 <= w["start"] < fin - 1e-3]
            for c in range(0, len(mias), SUB_MAX):
                trozo = mias[c:c + SUB_MAX]
                fin_trozo = mias[c + SUB_MAX]["start"] if c + SUB_MAX < len(mias) else (fin if t is not tomas[-1] else trozo[-1]["end"] + 0.4)
                for j, w in enumerate(trozo):
                    hasta = trozo[j + 1]["start"] if j + 1 < len(trozo) else fin_trozo
                    subs.append({"ini": w["start"], "fin": hasta, "palabras": [
                        {"t": x["text"], "dicha": k <= j, "clave": _norm(x["text"]) in claves[t["id"]]} for k, x in enumerate(trozo)]})
    else:
        for t, (ini, fin) in zip(tomas, vent):
            if t.get("sub"):
                texto = re.sub(r"\*", "", t["sub"])
                subs.append({"ini": ini, "fin": fin, "palabras": [{"t": w, "dicha": True, "clave": _norm(w) in claves[t["id"]]} for w in texto.split()]})
    for k, s in enumerate(subs):
        s.update(tipo="sub", id="sub_%04d" % k)
        piezas.append(s)
    medio = total * 0.5
    piezas.append({"tipo": "chip", "id": "chip", "ini": medio, "fin": min(total, medio + 2.5)})
    cola = T.get("cola") or 0
    piezas.append({"tipo": "cierre", "id": "cierre", "ini": max(0, total - (cola or 2.0)), "fin": total})
    return piezas, total


def cmd_capas(a):
    T, d = cargar(a.trabajo)
    tiempos = leer(os.path.join(d, "tiempos.json"))
    st = leer(os.path.join(d, "video3d.json"), {})
    piezas, total = piezas_capa(T, tiempos)
    capas = os.path.join(d, "capas")
    os.makedirs(capas, exist_ok=True)
    tok = leer(os.path.join(RAIZ, "design", "tokens.json"))
    pal = T.get("paleta") or st.get("paleta") or "maiz"
    lote = {"paleta": pal, "handle": tok.get("handle"), "anunciate": ANUNCIATE, "formatos": FORMATOS, "piezas": piezas}
    escribir(os.path.join(capas, "lote.json"), lote)
    r = subprocess.run(["node", CAPAS_JS, os.path.join(capas, "lote.json"), capas])
    if r.returncode:
        return falla("reconstruccion_capas.js")
    # el subtítulo de corrido: un video con transparencia por formato (cada estado, su duración)
    for fmt in FORMATOS:
        lista = os.path.join(capas, "subs_%s.txt" % fmt)
        vacio = os.path.join(capas, "vacio_%s.png" % fmt)
        with open(lista, "w") as f:
            t = 0.0
            for p in [p for p in piezas if p["tipo"] == "sub"] + [{"ini": total, "fin": total, "id": None}]:
                if p["ini"] > t + 1e-3:
                    f.write("file '%s'\nduration %.3f\n" % (vacio, p["ini"] - t))
                if p["id"]:
                    f.write("file '%s'\nduration %.3f\n" % (os.path.join(capas, "%s_%s.png" % (p["id"], fmt)), p["fin"] - p["ini"]))
                t = max(t, p["fin"])
            f.write("file '%s'\n" % vacio)
        r = subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lista, "-vf",
                            "fps=%d,format=rgba" % T.get("fps", FPS), "-c:v", "qtrle", os.path.join(capas, "subs_%s.mov" % fmt)])
        if r.returncode:
            return falla("ffmpeg (subtítulos %s)" % fmt)
    print("capas: %d piezas · %.1f s → %s" % (len(piezas), total, rel(capas)))
    return 0


def cmd_montar(a):
    T, d = cargar(a.trabajo)
    rend = os.path.join(d, "render")
    if not os.path.exists(os.path.join(rend, "f_0001.png")):
        return falla("falta la placa (reconstruccion.py render %s)" % rel(d))
    capas = os.path.join(d, "capas")
    lote = leer(os.path.join(capas, "lote.json"))
    if not lote:
        return falla("faltan las capas (reconstruccion.py capas %s)" % rel(d))
    out = os.path.join(d, "salida")
    os.makedirs(out, exist_ok=True)
    fps = T.get("fps", FPS)
    total = sum(t["dur"] for t in T["tomas"])
    st = leer(os.path.join(d, "video3d.json"), {})
    tok = leer(os.path.join(RAIZ, "design", "tokens.json"))
    acento = tok["noche"]["paletas"][lote["paleta"]]["acento"].lstrip("#")
    texto = tok["noche"]["texto"].lstrip("#")
    voz = os.path.join(d, "voz.wav")
    musica = None
    if st.get("musica"):
        cat = leer(os.path.join(RAIZ, "design", "musica", "catalogo.json"))
        m = next((x for x in cat["pistas"] if x["id"] == st["musica"]), None)
        musica = os.path.join(RAIZ, "design", "musica", m["archivo"]) if m else None
    import video as VD
    for fmt in FORMATOS:
        ins = ["-framerate", str(fps), "-i", os.path.join(rend, "f_%04d.png"), "-i", os.path.join(capas, "subs_%s.mov" % fmt)]
        fil = ["[0:v]scale=1080:1920:flags=lanczos%s[b0]" % ("" if fmt == "9x16" else ",crop=1080:1350:0:%d" % RECORTE_45),
               "[b0][1:v]overlay=0:0[b1]"]   # la placa de prueba (--escala) sube a 1080×1920
        ult, k = "[b1]", 2
        for p in lote["piezas"]:
            if p["tipo"] in ("titulo", "chip", "cierre"):
                ins += ["-i", os.path.join(capas, "%s_%s.png" % (p["id"], fmt))]
                fil.append("%s[%d:v]overlay=0:0:enable='between(t,%.3f,%.3f)'[b%d]" % (ult, k, p["ini"], p["fin"] - 1e-3, k))
                ult, k = "[b%d]" % k, k + 1
        bx, by, bw, bh = BARRA[fmt]
        fil.append("color=c=0x%s@0.25:s=%dx%d:d=%.3f:r=%d[pista];color=c=0x%s:s=%dx%d:d=%.3f:r=%d[barra];"
                   "[pista][barra]overlay=x='-%d+%d*t/%.3f':y=0[prog];%s[prog]overlay=%d:%d,format=yuv420p[out]"
                   % (texto, bw, bh, total, fps, acento, bw, bh, total, fps, bw, bw, total, ult, bx, by))
        audio = []
        if os.path.exists(voz):
            ins += ["-i", voz]
            kv = k
            k += 1
            if musica and os.path.exists(musica):
                ins += ["-stream_loop", "-1", "-i", musica]
                fil.append("[%d:a]asplit=2[v][key];[%d:a]atrim=0:%.3f,volume=%s,afade=t=out:st=%.3f:d=3[m0];"
                           "[m0][key]sidechaincompress=%s[m];[v][m]amix=inputs=2:duration=first:normalize=0[a]"
                           % (kv, k, total, VD.MUSICA_VOLUMEN, max(0, total - 3), VD.DUCK))
                audio = ["-map", "[a]"]
            else:
                audio = ["-map", "%d:a" % kv]
            audio += ["-c:a", "aac", "-b:a", "192k"]
        dest = os.path.join(out, "video_%s.mp4" % fmt)
        r = subprocess.run(["ffmpeg", "-v", "error", "-y"] + ins + ["-filter_complex", ";".join(fil), "-map", "[out]"] + audio +
                           ["-t", "%.3f" % total, "-c:v", "libx264", "-crf", "18", "-preset", "slow", "-r", str(fps), dest])
        if r.returncode:
            return falla("ffmpeg (%s)" % fmt)
        print("montado: %s (%.1f s)" % (rel(dest), total))
    return 0


def cmd_producir(a):
    """De la voz al video: tiempos (si hay voz) → render → capas → montar; se detiene en el primero que falla."""
    d = os.path.dirname(ruta_tomas(os.path.abspath(a.trabajo)))
    pasos = []
    if os.path.exists(os.path.join(d, "audio", "voz_1.mp3")) and not a.sin_tiempos:
        pasos.append(("tiempos", cmd_tiempos, argparse.Namespace(trabajo=d)))
    if not a.sin_render:
        pasos.append(("render", cmd_render, argparse.Namespace(trabajo=d, prueba=False, escala=a.escala, solo=None, blend=False)))
    pasos += [("capas", cmd_capas, argparse.Namespace(trabajo=d)), ("montar", cmd_montar, argparse.Namespace(trabajo=d))]
    for nombre, fn, ns in pasos:
        print("== %s" % nombre)
        rc = fn(ns)
        if rc:
            return rc
    return 0


# ------------------------------------------------------------------ la entrega
PLATAFORMAS = (("tiktok", "TikTok"), ("instagram", "Instagram Reels (y feed con video_4x5.mp4)"), ("facebook", "Facebook"),
               ("youtube", "YouTube Shorts"))


def _srt_t(x):
    h, r = divmod(max(0.0, x), 3600)
    m, s_ = divmod(r, 60)
    return "%02d:%02d:%02d,%03d" % (h, m, int(s_), int(round((s_ - int(s_)) * 1000)) % 1000)


def caption_md(T, st, dur):
    """caption.md: el título, la palabra clave y un bloque por app; el crédito CC-BY antes de los hashtags y nada
    después de ellos (V5h). → (texto, faltas)."""
    c = T.get("caption") or {}
    faltas = [k for k in ("titulo", "tiktok", "instagram", "facebook", "hashtags") if not c.get(k)]
    if faltas:
        return None, ["caption sin %s (tomas.json → caption)" % ", ".join(faltas)]
    creditos = sorted({CREDITOS[p] for e in (T.get("elenco") or {}).values() if e.get("tipo") == "encapuchado"
                       for p in ("elvs_hooded_sweat_jacket1",)})
    tags = " ".join(c["hashtags"])
    L = ["# Texto para publicar", "", "Título (máximo 60 caracteres, en YouTube con #Shorts):", "```", c["titulo"], "```"]
    if c.get("clave"):
        L += ["Palabra clave (que no falte al teclear): **%s**" % c["clave"]]
    L += ["", "Un video para las cuatro apps: **video.mp4** (9:16, %.0f s). Para el feed: **video_4x5.mp4**. Miniatura: "
          "portada.png. Reconstrucción en 3D: las personas no se parecen a nadie real." % dur, ""]
    for k, nombre in PLATAFORMAS:
        texto = c.get(k) or c["tiktok"]
        cuerpo = texto.strip() + ("\n\n" + "\n".join(creditos) if creditos else "")
        L += ["## " + nombre, "```", cuerpo, "", tags + (" #Shorts" if k == "youtube" else ""), "```", ""]
    return "\n".join(L), []


def cmd_entregar(a):
    T, d = cargar(a.trabajo)
    st = leer(os.path.join(d, "video3d.json"), {})
    sal = os.path.join(d, "salida")
    tiempos = leer(os.path.join(d, "tiempos.json"))
    faltas = [f for f in ("video_9x16.mp4", "video_4x5.mp4") if not os.path.exists(os.path.join(sal, f))]
    if faltas or not tiempos:
        return falla("faltan %s (reconstruccion.py producir %s)" % (", ".join(faltas + ([] if tiempos else ["tiempos.json"])), rel(d)))
    F, _ = revisar(T, ids_hechos(d))
    F2, _ = revisar_voz(T)
    dur = sum(t["dur"] for t in T["tomas"])
    cap, F3 = caption_md(T, st, dur)
    F += F2 + F3
    slug = st.get("slug") or os.path.basename(d).replace("video3d-", "")
    destino = os.path.join(RAIZ, "videos3d", "%s-%s" % (st.get("fecha") or time.strftime("%Y-%m-%d"), slug))
    os.makedirs(destino, exist_ok=True)
    shutil.copyfile(os.path.join(sal, "video_9x16.mp4"), os.path.join(destino, "video.mp4"))
    shutil.copyfile(os.path.join(sal, "video_4x5.mp4"), os.path.join(destino, "video_4x5.mp4"))
    medio = T["tomas"][0]["dur"] * 0.6
    for fmt, f in (("video_9x16.mp4", "portada.png"), ("video_4x5.mp4", "portada_4x5.png")):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", "%.2f" % medio, "-i", os.path.join(sal, fmt), "-frames:v", "1",
                        os.path.join(destino, f)], check=False)
    piezas, _ = piezas_capa(T, tiempos)
    trozos, vistos = [], set()
    for p in piezas:   # un bloque de subtítulo por trozo (el último estado de cada trozo tiene todas sus palabras)
        if p["tipo"] == "sub":
            clave = tuple(w["t"] for w in p["palabras"])
            if trozos and trozos[-1][2] == clave:
                trozos[-1][1] = p["fin"]
            else:
                trozos.append([p["ini"], p["fin"], clave])
    with open(os.path.join(destino, "subtitulos.srt"), "w", encoding="utf-8") as f:
        for k, (i, fi, ws) in enumerate(trozos, 1):
            f.write("%d\n%s --> %s\n%s\n\n" % (k, _srt_t(i), _srt_t(fi), " ".join(ws)))
    if cap:
        with open(os.path.join(destino, "caption.md"), "w", encoding="utf-8") as f:
            f.write(cap + "\n")
    # las fuentes: cada hecho que respalda una toma, con su medio y su enlace
    import glob
    hechos = {}
    for fv in sorted(glob.glob(os.path.join(d, "verificacion_*.json"))):
        for h in (leer(fv) or {}).get("hechos") or []:
            hechos[h["id"]] = h
    usados = []
    for t in T["tomas"]:
        for h in t.get("respaldo") or []:
            if h not in usados:
                usados.append(h)
    with open(os.path.join(destino, "fuentes.md"), "w", encoding="utf-8") as f:
        f.write("# Fuentes de la reconstrucción\n\nCada toma dibuja solo hechos publicables del expediente verificado.\n\n")
        for h in usados:
            x = hechos.get(h) or {}
            fu = "; ".join("%s %s" % (y.get("medio", ""), y.get("url", "")) for y in x.get("fuentes") or [])
            f.write("- **%s** (%s) %s — %s\n" % (h, x.get("estado", "s/e"), x.get("texto", ""), fu or "sin fuente en el TRABAJO"))
        f.write("\nActivos 3D: personas MakeHuman (CC0, MPFB), animaciones de Quaternius (CC0), muebles y texturas de Poly Haven (CC0)%s.\n"
                % ("; " + "; ".join(sorted({CREDITOS["elvs_hooded_sweat_jacket1"]})) if any(e.get("tipo") == "encapuchado" for e in T["elenco"].values()) else ""))
    gs = grupos(T["tomas"])
    escribir(os.path.join(destino, "guion.json"), {
        "tipo": "reconstruccion", "modo": "reconstruccion", "slug": slug, "tema": st.get("tema"), "fecha": st.get("fecha"),
        "paleta": T.get("paleta") or st.get("paleta"), "musica": st.get("musica"), "duracion_s": round(dur, 2),
        "gancho": dict(T.get("gancho") or {}, texto=voz_de(T["tomas"][gs[0][0]])),
        "cierre": dict(texto=voz_de(T["tomas"][gs[-1][0]])), "tomas": len(T["tomas"]), "oraciones": len(gs),
        "creditos_voz": (leer(os.path.join(d, "audio", "creditos.json")) or {}).get("total")})
    shutil.copyfile(ruta_tomas(d), os.path.join(destino, "tomas.json"))
    shutil.copyfile(os.path.join(d, "tiempos.json"), os.path.join(destino, "tiempos.json"))
    for x in F:
        print("FALLA " + x)
    print("entregado: %s · %.1f s · %s" % (rel(destino), dur, "listo" if not F else "incompleto (%d fallas)" % len(F)))
    return 1 if F else 0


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
    s = sub.add_parser("preparar", help="el TRABAJO (sesiones/video3d-<slug>/, como /video-3d) en modo reconstruccion")
    s.add_argument("slug")
    s.add_argument("--tema", required=True)
    s.add_argument("--musica-tema", dest="musica_tema", required=True, help="el tema de la música (crimen, justicia, desastre…)")
    s.add_argument("--duracion", type=int, default=75)
    s.add_argument("--de-cero", dest="de_cero", action="store_true")
    s = sub.add_parser("digesto", help="lo que el director necesita: hechos publicables, sets, elenco, acciones, cámara y reglas")
    s.add_argument("trabajo")
    s = sub.add_parser("guion", help="RC0–RC9 sobre tomas.json y, si pasa, locucion.json para la voz")
    s.add_argument("trabajo")
    s.add_argument("--check", action="store_true")
    s = sub.add_parser("tiempos", help="la voz manda: dur de cada toma, voz.wav y tiempos.json")
    s.add_argument("trabajo")
    s = sub.add_parser("capas", help="titulares, subtítulo palabra por palabra, «Sígueme» y la tarjeta final (9:16 y 4:5)")
    s.add_argument("trabajo")
    s = sub.add_parser("montar", help="placa + capas + barra + voz y música → TRABAJO/salida/")
    s.add_argument("trabajo")
    s = sub.add_parser("entregar", help="videos3d/<fecha>-<slug>/: video, 4:5, portada, caption, subtítulos, fuentes, guion de entrega")
    s.add_argument("trabajo")
    s = sub.add_parser("producir", help="tiempos → render → capas → montar")
    s.add_argument("trabajo")
    s.add_argument("--escala", type=int, default=100)
    s.add_argument("--sin-render", dest="sin_render", action="store_true", help="usa la placa que ya está en render/")
    s.add_argument("--sin-tiempos", dest="sin_tiempos", action="store_true")
    a = ap.parse_args()
    return {"activos": cmd_activos, "tomas": cmd_tomas, "render": cmd_render, "capas": cmd_capas, "montar": cmd_montar,
            "preparar": cmd_preparar, "guion": cmd_guion, "digesto": cmd_digesto, "entregar": cmd_entregar, "tiempos": cmd_tiempos, "producir": cmd_producir}[a.cmd](a)


if __name__ == "__main__":
    sys.exit(main())
