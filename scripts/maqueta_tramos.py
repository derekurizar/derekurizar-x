"""TRAMOS de la maqueta 3D: un video con varios mundos (usuario, 2026-11-15: «cuantos mundos sean necesarios»).

Un maqueta.json con `tramos` y `mundos` (en vez de un solo `mundo`) se parte en sub-maquetas de UN mundo, que el motor de
siempre sabe revisar y grabar (three.js o Blender). Cada tramo es una ventana de tiempo [desde, hasta) del video con su
mundo, su cámara, sus eventos, sus marcas y sus anotaciones (tiempos absolutos). Un mundo se puede repetir en varios
tramos (finca → mapa → puerto → mapa). La capa 2D (titulares, cifras, subtítulos, progreso, «Sígueme», cierre) es una
sola, continua, encima de todo: se graba en MODO PLACA sobre los tramos ya encadenados o, con `oficio` ≥ 2, dentro de
cada tramo (abajo, «El RENDER»).

    {"version": 1, "estilo": "noche", "paleta": "cacao", "fps": 30, "duracion_s": 15,
     "mundos": {"finca": {"escala": "esquema", "receta": "campo", "piezas": […], "protagonista": "cosecha"},
                "pais":  {"escala": "pais", "set": "guatemala", "piezas": […]}},
     "tramos": [{"id": "finca", "mundo": "finca", "desde": 0, "hasta": 5, "camara": […], "eventos": […], "marcas": […]},
                {"mundo": "pais", "desde": 5, "hasta": 15, "transicion": "fundido", "fundido_s": 0.6, "camara": […]}],
     "capa": {…la de siempre…}}

- `transicion` (en el tramo que entra): `corte` (seco), `fundido` (las dos imágenes se cruzan) u `oscuro` (baja al
  oscuro y sube); `fundido_s` 0.3–0.8 s (0.5 por defecto). Para cruzar, cada tramo se graba con medio fundido de más a
  cada lado: el cruce queda centrado en el límite y el video dura exactamente `duracion_s`.
- `protagonista` por mundo (lo único en el acento EN ESE MUNDO); si un mundo no trae, vale el global si es una de sus piezas.
- `estilo` por mundo (usuario, 2026-11-16: «si hay cambios de escena deberíamos aceptar también cambios de tipo de estilo
  3D, mientras todo haga sentido»): sin él, el global. El estilo cambia solo con el mundo; la capa 2D es una sola (la
  del estilo del primer tramo) y su tinta sigue al estilo del mundo que se ve (`capa.tinta_ventanas`, lo pone capa_global).
- Los gates: M3D13 (la forma de los tramos) aquí; los M3D de siempre en cada sub-maqueta (M3D9, el gancho en el cuadro 0,
  solo en el primer tramo); M3D5 y M3D7 de la capa, una vez, sobre la capa global.
- M3D13 también mira los CRUCES (m613, `cruces`): ninguna marca, anotación ni cifra viva a medias durante un `fundido`
  (FALLA con `oficio` ≥ 2, AVISO en las maquetas anteriores) y aviso por un `oscuro` en los primeros 8 s. Con
  `oficio` ≥ 2, video3d.construir ya las aparta solo (`recortar_cruces`) si les queda su tiempo de lectura.

- El RENDER (`renderizar`) tiene dos caminos. De siempre, DOS PASADAS: cada tramo sin capa → la placa encadenada → la capa
  2D en MODO PLACA encima. Con `oficio` ≥ 2 (m575), UNA PASADA: cada tramo dibuja también la capa del video con el segundo
  del video de cada cuadro (`con_capa`, `plan_union`) y los tramos se unen con la única codificación con pérdida; un
  `oscuro` lo pinta cada tramo bajo su capa (`velos_oscuro`). MAQUETA_CAPA_APARTE=1 fuerza las dos pasadas. En los dos
  caminos cada tramo se guarda por su huella y no se vuelve a grabar si nada de lo suyo cambió (m576,
  scripts/maqueta_cache.py). Contrato: referencias/diseno/maqueta3d.md «El render de los tramos».

Lo usa scripts/maqueta3d.py (revisar_m, renderizar, cuadro, efectos_de) cuando el maqueta.json trae `tramos`.
"""
import collections
import copy
import json
import math
import os
import re
import shutil
import subprocess
import time

import maqueta_cache as CA

TRANSICIONES = {"corte": None, "fundido": "fade", "oscuro": "fadeblack", "acercamiento": "fade"}   # → la transición de xfade de ffmpeg
FUNDIDO_DEF, FUNDIDO_MIN, FUNDIDO_MAX = 0.5, 0.3, 0.8
# m600 · ACERCAMIENTO (del lugar al mapa y vuelta): el tramo que sale termina moviendo la cámara (se aleja del lugar o baja
# sobre el punto del mapa) y el que entra empieza a otra escala y sigue el MISMO movimiento hasta su primera clave; se cruzan
# con un fundido corto (ACERCAMIENTO_S) en el momento en que la cámara más se mueve. Las claves las pone `acercamientos`
# (lo llama video3d.construir con oficio ≥ 2); el render es el de un fundido (xfade «fade»).
ACERCAMIENTO_S = 0.4         # el fundido de un acercamiento (fundido_s por defecto)
ACERCAMIENTO_VUELO = 1.2     # s: lo que dura el movimiento de cada lado antes (el que sale) o después (el que entra) del límite
ACERCAMIENTO_MIN = 0.6       # s: el vuelo del que sale empieza al menos esto antes del límite (si su última clave cae después, llega a ella antes)
ACERCAMIENTO_ZOOM = 0.63     # log(distancia) por segundo de vuelo: el pico de la curva (π/2 · media con la de siempre, ≤ 1.5 · media con la continua) queda ≤ 1.0, bajo el tope de M3D3 (1.1)
ORDEN_ESCALA = {"esquema": 0, "ciudad": 1, "pais": 2}
TRAMO_MIN = 2.5        # s: un tramo más corto no deja ver su mundo
PRESET_UNION = "ultrafast"   # m579: el preset de x264 al unir los tramos en la placa (un intermedio a crf 8)
OSCURO_PRONTO_S = 8.0  # m613: un paso por negro antes de este segundo parece el final del video (aviso)
# m575 (oficio ≥ 2) · UNA PASADA: cada tramo dibuja también la capa del video y se unen con una sola codificación final
CRF_TRAMO = 10               # el crf de un tramo que lleva la capa: un intermedio casi sin pérdida (lo que se entrega sale de la unión)
ENV_DOS_PASADAS = "MAQUETA_CAPA_APARTE"   # =1 fuerza el camino de dos pasadas (placa encadenada + capa encima) también con oficio 2
# la codificación final de la unión: la de HyperFrames en `--quality delivery --crf 18` (su chunkEncoder), para que el video
# entregado salga con lo mismo que siempre (x264 fast, sin cuadros B, BT.709)
SALIDA_FINAL = ["-an", "-c:v", "libx264", "-preset", "fast", "-crf", "18", "-bf", "0", "-x264-params",
                "aq-mode=3:aq-strength=0.8:deblock=1,1:colorprim=bt709:transfer=bt709:colormatrix=bt709", "-colorspace", "bt709", "-color_primaries", "bt709",
                "-color_trc", "bt709", "-color_range", "tv", "-pix_fmt", "yuv420p", "-movflags", "+faststart"]
CAMPOS_TRAMO = ("id", "mundo", "desde", "hasta", "transicion", "fundido_s", "camara", "eventos", "marcas", "anotaciones")


def es_tramos(m):
    return isinstance(m, dict) and "tramos" in m


def fundido(tr):
    tt = tr.get("transicion", "fundido")
    return 0.0 if tt == "corte" else float(tr.get("fundido_s", ACERCAMIENTO_S if tt == "acercamiento" else FUNDIDO_DEF))


def acercamientos(m):
    """m600 · las claves de cámara de cada `transicion: "acercamiento"` (lo llama video3d.construir con oficio ≥ 2; muta m).
    Hacia la escala MENOR (mapa → lugar) la cámara entra: el que sale baja sobre lo que mira y el que entra empieza más
    lejos y baja hasta su primera clave; hacia la mayor o la misma (lugar → mapa) sale: el que sale sube y el que entra
    empieza más cerca de lo que mira y sube. El punto de unión es lo que mira cada lado en su clave del límite (solo cambia
    la distancia: ni el punto, ni el giro, ni la elevación).
    El que sale se queda en su última clave hasta ACERCAMIENTO_VUELO antes del límite y vuela hasta medio fundido después
    (el final de lo que se graba de él); el que entra parte medio fundido antes (su cuadro 0) y llega a su primera clave
    ACERCAMIENTO_VUELO después. La distancia cambia a ritmo parejo (ACERCAMIENTO_ZOOM en log por segundo) y cada lado
    lleva una clave de PASO justo en el límite: con la cámara continua (m596) la cámara cruza el fundido a esa velocidad,
    la mayor de su vuelo salvo el pico de 4/3; con la curva de siempre se detiene un instante en el límite. Con las dos el
    pico queda bajo el tope de zoom de M3D3 (1.1). → [(n, sentido, factor sale, factor entra)]."""
    T, mundos, hechos = m.get("tramos") or [], m.get("mundos") or {}, []
    v = ACERCAMIENTO_ZOOM
    for n in range(1, len(T)):
        B, A = T[n], T[n - 1]
        if B.get("transicion") != "acercamiento" or not A.get("camara") or not B.get("camara"):
            continue
        L, half = float(B["desde"]), fundido(B) / 2
        ea, eb = ((mundos.get(x["mundo"]) or {}).get("escala") or "pais" for x in (A, B))
        entra = ORDEN_ESCALA.get(ea, 2) > ORDEN_ESCALA.get(eb, 2)
        sg = -1.0 if entra else 1.0            # + aleja (log de la distancia sube), − acerca
        ca, cb = sorted(A["camara"], key=lambda k: k["t"]), sorted(B["camara"], key=lambda k: k["t"])

        def clave(k, t, logf):
            o = {c: w for c, w in k.items() if c not in ("_enc", "para")}
            o["t"] = round(t, 4)
            for campo in ("dist_km", "dist_m"):
                if isinstance(k.get(campo), (int, float)):
                    o[campo] = round(k[campo] * math.exp(logf), 4)
            return o
        # el que sale: quieto en su última clave hasta t0; de ahí, a ritmo parejo, por el límite hasta el final de lo grabado
        ult = ca[-1]
        if L - float(ult["t"]) < ACERCAMIENTO_MIN:
            # su última clave cae casi en el límite: llega a ella ACERCAMIENTO_MIN antes (su vuelo anterior se acorta; M3D3 lo mide)
            nt = L - ACERCAMIENTO_MIN
            if len(ca) > 1 and nt - float(ca[-2]["t"]) < 0.3:
                continue   # no hay sitio: queda un fundido corto sin vuelo (la cámara del guion manda)
            ca[-1] = ult = dict(ult, t=round(max(nt, float(A["desde"])), 4))
        t0 = max(float(ult["t"]), L - ACERCAMIENTO_VUELO)
        if t0 > float(ult["t"]) + 1e-3:
            ca.append(clave(ult, t0, 0.0))
        ca += [clave(ult, L, sg * v * (L - t0)), clave(ult, L + half, sg * v * (L + half - t0))]
        # el que entra: desde medio fundido antes del límite, por el límite, hasta su primera clave en t1
        pri = cb[0]
        t1 = L + ACERCAMIENTO_VUELO
        if len(cb) > 1:
            t1 = min(t1, (L + float(cb[1]["t"])) / 2)
        t1 = max(t1, L + half + 0.1)
        nuevas = [clave(pri, L - half, -sg * v * (t1 - (L - half))), clave(pri, L, -sg * v * (t1 - L)), dict(pri, t=round(t1, 4))]
        A["camara"], B["camara"] = ca, nuevas + cb[1:]
        hechos.append((n, "entra" if entra else "sale", round(math.exp(v * (L + half - t0)), 3), round(math.exp(v * (t1 - (L - half))), 3)))
    return hechos


def forma(m):
    """M3D13 · la forma de los tramos. → lista de (gate, mensaje)."""
    out = []
    F = lambda msg: out.append(("M3D13", msg))
    mundos, T = m.get("mundos"), m.get("tramos")
    if "mundo" in m:
        F("con `tramos` los mundos van en `mundos` ({id: mundo}), no en `mundo`")
    if not isinstance(mundos, dict) or not mundos:
        F("`mundos` es un objeto {id: mundo} con al menos un mundo"); return out
    if not isinstance(T, list) or not T:
        F("`tramos` es una lista con al menos un tramo"); return out
    try:
        dur = float(m.get("duracion_s", 0))
    except (TypeError, ValueError):
        dur = 0.0
    usados = set()
    try:
        import maqueta3d as M3
        cat = M3.catalogo_estilos()
    except Exception:   # noqa: BLE001
        cat = {}
    for k, mu in mundos.items():
        if isinstance(mu, dict) and mu.get("estilo") is not None and cat and mu["estilo"] not in cat:
            F("el mundo «%s» pide el estilo «%s», que no está en design/sets3d/estilos.json (hay: %s)" % (k, mu["estilo"], ", ".join(cat)))
    for n, tr in enumerate(T):
        que = "tramo %d%s" % (n, " «%s»" % tr.get("id") if isinstance(tr, dict) and tr.get("id") else "")
        if not isinstance(tr, dict):
            F("%s: es un objeto {mundo, desde, hasta, camara, eventos, …}" % que); continue
        extra = [k for k in tr if k not in CAMPOS_TRAMO and not str(k).startswith("_")]
        if extra:
            F("%s: %s no %s campo de un tramo (hay: %s)" % (que, ", ".join("`%s`" % k for k in extra), "es" if len(extra) == 1 else "son", ", ".join(CAMPOS_TRAMO)))
        if tr.get("mundo") not in mundos:
            F("%s: el mundo «%s» no está en `mundos` (hay: %s)" % (que, tr.get("mundo"), ", ".join(mundos)))
        usados.add(tr.get("mundo"))
        tt = tr.get("transicion", "fundido")
        if tt not in TRANSICIONES:
            F("%s: `transicion` «%s» no existe (hay: %s)" % (que, tt, ", ".join(TRANSICIONES)))
        if tt != "corte" and not FUNDIDO_MIN <= float(tr.get("fundido_s", FUNDIDO_DEF)) <= FUNDIDO_MAX:
            F("%s: `fundido_s` va de %g a %g s" % (que, FUNDIDO_MIN, FUNDIDO_MAX))
        try:
            a, b = float(tr["desde"]), float(tr["hasta"])
        except (KeyError, TypeError, ValueError):
            F("%s: necesita `desde` y `hasta` (segundos del video)" % que); continue
        if n == 0 and abs(a) > 1e-6:
            F("%s: el primer tramo empieza en 0 (empieza en %.2f)" % (que, a))
        if n > 0 and isinstance(T[n - 1], dict) and abs(float(T[n - 1].get("hasta", -1)) - a) > 1e-3:
            F("%s: empieza en %.2f y el anterior termina en %.2f: los tramos van seguidos, sin hueco ni encime" % (que, a, float(T[n - 1].get("hasta", -1))))
        if b - a < TRAMO_MIN:
            F("%s: dura %.2f s y un tramo dura al menos %.1f s (que se vea su mundo): júntalo con el de al lado" % (que, b - a, TRAMO_MIN))
        if n == len(T) - 1 and abs(b - dur) > 1e-3:
            F("%s: el último tramo termina en %.2f y el video dura %.2f: los tramos cubren todo el video" % (que, b, dur))
        if n > 0 and fundido(tr) / 2 > min(b - a, float(T[n - 1].get("hasta", 0)) - float(T[n - 1].get("desde", 0))) / 2:
            F("%s: el fundido (%.1f s) es más largo que la mitad de uno de los dos tramos" % (que, fundido(tr)))
        # lo que vive en el tramo: dentro de su ventana
        for k in ("eventos", "marcas", "anotaciones"):
            for i, o in enumerate(tr.get(k) or []):
                t0 = float(o.get("t", -1))
                fin = t0 + float(o.get("dur", 0)) if k == "eventos" else float(o.get("hasta", t0))
                if not (a - 1e-6 <= t0 and fin <= b + 1e-6):
                    F("%s: %s %d (%s) va de %.2f a %.2f y el tramo de %.2f a %.2f: cada cosa vive dentro de su tramo"
                      % (que, k[:-1] if k != "anotaciones" else "anotación", i, o.get("tipo") or o.get("texto") or "", t0, fin, a, b))
        # m600: junto a un `acercamiento`, la cámara llega hasta lo que se graba del tramo (medio fundido más allá del límite)
        ca = a - (fundido(tr) / 2 if n > 0 and tt == "acercamiento" else 0.0)
        cb = b + (fundido(T[n + 1]) / 2 if n + 1 < len(T) and isinstance(T[n + 1], dict) and T[n + 1].get("transicion") == "acercamiento" else 0.0)
        for i, k in enumerate(tr.get("camara") or []):
            if not ca - 1e-6 <= float(k.get("t", -1)) <= cb + 1e-6:
                F("%s: la clave de cámara %d (t = %.2f) cae fuera del tramo (%.2f–%.2f)" % (que, i, float(k.get("t", -1)), ca, cb))
        if not tr.get("camara"):
            F("%s: sin cámara (al menos una clave en `desde`)" % que)
    sobran = [k for k in mundos if k not in usados]
    if sobran:
        F("los mundos %s no se usan en ningún tramo: quítalos" % ", ".join("«%s»" % k for k in sobran))
    for k in ("camara", "eventos", "marcas", "anotaciones"):
        if m.get(k):
            F("con `tramos`, `%s` va dentro de cada tramo (no en el primer nivel)" % k)
    return out


def _gemela(o, lista):
    """m613: ¿la misma marca o anotación (mismo texto, tipo y ancla) está en `lista`? → ella o None."""
    quien = lambda x: tuple(json.dumps(x.get(k), ensure_ascii=False, sort_keys=True) for k in ("tipo", "texto", "lugar", "pieza", "en"))   # noqa: E731
    return next((x for x in lista or [] if isinstance(x, dict) and quien(x) == quien(o)), None)


def cruces(m):
    """m613 · lo que vive DURANTE un fundido. Mientras dos tramos se cruzan (`fundido`: medio fundido a cada lado del
    límite) se ven los dos mundos a la vez: una marca o una anotación viva en ese rato queda a medio apagar sobre el otro
    mundo, y una cifra que entra o sale justo ahí parpadea con el cruce. Pasa salvo que la misma marca esté en los DOS
    tramos (termina en el límite en uno y empieza ahí en el otro: no se apaga) o que la cifra cruce el fundido entera.
    Y un `oscuro` (paso por negro) en los primeros OSCURO_PRONTO_S segundos parece el final del video.
    → (hallazgos, avisos): hallazgos = [{clase: marca|anotacion|cifra, lado: sale|entra, tramo (n desde 0 del que la
    lleva; None en una cifra), indice (en su lista), texto, t, hasta, limite, desde, fin (la ventana del cruce), msg}]:
    FALLA con `oficio` ≥ 2 y AVISO en las maquetas anteriores (revisar_m); avisos = los del `oscuro`, siempre aviso."""
    T = m.get("tramos") or []
    hall, avisos = [], []
    nombre = lambda n: "tramo %d «%s»" % (n + 1, T[n].get("id") or T[n].get("mundo"))   # noqa: E731
    for n in range(1, len(T)):
        tr, ant = T[n], T[n - 1]
        L, tt = float(tr["desde"]), tr.get("transicion", "fundido")
        if tt == "oscuro" and L < OSCURO_PRONTO_S:
            avisos.append("M3D13 %s: entra por `oscuro` a los %.1f s: un paso por negro en los primeros %g s parece el final del video y "
                          "corta el gancho; entra por `fundido` o por `corte`" % (nombre(n), L, OSCURO_PRONTO_S))
        if tt not in ("fundido", "acercamiento"):   # m600: un acercamiento también cruza los dos mundos (un fundido corto)
            continue
        d = fundido(tr)
        a, b = L - d / 2, L + d / 2
        cruce = "fundido de %.2f a %.2f s (%s → %s)" % (a, b, nombre(n - 1), nombre(n))
        for lado, n_t, otro in (("sale", n - 1, tr), ("entra", n, ant)):
            for k, clase in (("marcas", "marca"), ("anotaciones", "anotacion")):
                for i, o in enumerate(T[n_t].get(k) or []):
                    t0, t1 = float(o.get("t", 0)), float(o.get("hasta", o.get("t", 0)))
                    if not (t1 > a + 1e-6 and t0 < b - 1e-6):
                        continue
                    g = _gemela(o, otro.get(k))
                    if g is not None and (float(g.get("t", 0)) <= L + 1e-3 if lado == "sale" else float(g.get("hasta", 0)) >= L - 1e-3) \
                            and (t1 >= L - 1e-3 if lado == "sale" else t0 <= L + 1e-3):
                        continue   # la misma en los dos tramos, sin hueco en el límite: no se apaga durante el cruce
                    que = "la %s «%s»" % ("marca" if clase == "marca" else "anotación", o.get("texto") or o.get("tipo") or "")
                    if lado == "sale":
                        msg = ("%s: %s sigue viva hasta %.2f s y el %s empieza antes: se ve a medio apagar sobre el otro mundo. Que termine en "
                               "%.2f s o antes (acorta su `hasta`: en el guion, `dura` o `hasta_dice`) o muévela a una frase anterior"
                               % (nombre(n_t), que, t1, cruce, a))
                    else:
                        msg = ("%s: %s entra a los %.2f s y el %s termina después: aparece a medias, con su mundo aún cruzándose. Que entre en "
                               "%.2f s o después (ánclala a una frase posterior: `dice`)" % (nombre(n_t), que, t0, cruce, b))
                    hall.append({"clase": clase, "lado": lado, "tramo": n_t, "indice": i, "texto": o.get("texto") or o.get("tipo") or "", "t": t0,
                                 "hasta": t1, "limite": L, "desde": a, "fin": b, "msg": "M3D13 " + msg})
        for i, o in enumerate((m.get("capa") or {}).get("cifras") or []):
            t0, t1 = float(o.get("t", 0)), float(o.get("hasta", o.get("t", 0)))
            sale, entra = a + 1e-6 < t1 < b - 1e-6, a + 1e-6 < t0 < b - 1e-6
            if not (sale or entra):
                continue
            que = "la cifra «%s»" % (o.get("valor") or "")
            if sale:
                msg = ("%s sale a los %.2f s, dentro del %s: se apaga a la vez que se cruzan los dos mundos. Que termine en %.2f s o antes "
                       "(acorta su `hasta`: en el guion, `dura`) o que cruce el fundido entera (hasta ≥ %.2f s)" % (que, t1, cruce, a, b))
            else:
                msg = ("%s entra a los %.2f s, dentro del %s: aparece a la vez que se cruzan los dos mundos. Que entre en %.2f s o después "
                       "(ánclala a una frase posterior: `dice`) o antes de %.2f s" % (que, t0, cruce, b, a))
            hall.append({"clase": "cifra", "lado": "sale" if sale else "entra", "tramo": None, "indice": i, "texto": str(o.get("valor") or ""), "t": t0,
                         "hasta": t1, "limite": L, "desde": a, "fin": b, "msg": "M3D13 " + msg})
    return hall, avisos


def recortar_cruces(m, M3):
    """m613 · el recorte automático (lo llama video3d.construir SOLO con `oficio` ≥ 2: una maqueta anterior se construye
    como siempre). Lo que `cruces` encuentra vivo durante un fundido se aparta medio fundido del límite: lo que SALE
    termina donde el fundido empieza y lo que ENTRA empieza donde termina (al cuadro: hacia fuera del cruce). Solo si
    le queda su tiempo de lectura (M3D4 y M3D5: maqueta3d.lectura_s); si no, se deja como está y M3D13 lo dice con su
    arreglo (video3d.pistas_fundido). Lo que está en los dos tramos no sale en `cruces` y no se toca.
    → [(clase, texto, lado, antes, ahora)] de lo recortado."""
    fps = int(m.get("fps", 30))
    hechos = []
    for h in cruces(m)[0]:
        if h["clase"] == "cifra":
            o = m["capa"]["cifras"][h["indice"]]
            nec = M3.lectura_s(o.get("valor"), o.get("rotulo"))
        else:
            tr = m["tramos"][h["tramo"]]
            o = tr["marcas" if h["clase"] == "marca" else "anotaciones"][h["indice"]]
            if h["clase"] == "marca":
                nec = M3.lectura_s(o.get("texto"), o.get("sub"))
            else:
                txt = M3.textos_anotacion(o, ((m.get("mundos") or {}).get(tr.get("mundo")) or {}).get("escala"))
                nec = M3.lectura_s(*txt) if txt else 0.0
        t0, t1 = float(o["t"]), float(o["hasta"])
        if h["lado"] == "sale":
            fin = round(math.floor(h["desde"] * fps + 1e-6) / fps, 4)
            if fin - t0 >= max(nec, 1.0 / fps) - 1e-6:
                o["hasta"] = fin
                hechos.append((h["clase"], h["texto"], "sale", t1, fin))
        else:
            ini = round(math.ceil(h["fin"] * fps - 1e-6) / fps, 4)
            if t1 - ini >= max(nec, 1.0 / fps) - 1e-6:
                o["t"] = ini
                hechos.append((h["clase"], h["texto"], "entra", t0, ini))
    return hechos


def _corre(lista, off, campos=("t", "hasta")):
    out = []
    for o in lista or []:
        o = copy.deepcopy(o)
        for c in campos:
            if isinstance(o.get(c), (int, float)) and not isinstance(o.get(c), bool):
                o[c] = round(float(o[c]) - off, 4)
        if isinstance(o.get("mira"), dict) and isinstance(o["mira"].get("t"), (int, float)):
            o["mira"]["t"] = round(float(o["mira"]["t"]) - off, 4)
        out.append(o)
    return out


def _ventana(lista, a, b, off):
    """Lo de la capa que se cruza con [a, b), con sus tiempos locales y recortado a la ventana (para los gates del tramo)."""
    out = []
    for o in lista or []:
        t0, t1 = float(o.get("t", 0)), float(o.get("hasta", 0))
        if t1 > a and t0 < b:
            o = dict(o, t=round(max(t0, a) - off, 4), hasta=round(min(t1, b) - off, 4))
            out.append(o)
    return out


def partir(m):
    """→ [(info, sub)]: cada tramo como una maqueta de UN mundo, con tiempos locales (0 = inicio de lo que se graba del
    tramo: `desde` menos medio fundido de entrada). info: {n, id, mundo, desde, hasta, off, pre, post, dur, transicion, fundido}."""
    T, mundos, C = m["tramos"], m["mundos"], m.get("capa") or {}
    out = []
    for n, tr in enumerate(T):
        a, b = float(tr["desde"]), float(tr["hasta"])
        pre = fundido(tr) / 2 if n > 0 else 0.0
        post = fundido(T[n + 1]) / 2 if n + 1 < len(T) else 0.0
        off, dur = a - pre, (b - a) + pre + post
        mundo = copy.deepcopy(mundos[tr["mundo"]])
        prota = mundo.pop("protagonista", None)
        estilo = mundo.pop("estilo", None) or m.get("estilo")   # ESTILO POR MUNDO (usuario, 2026-11-16): cambia solo con el mundo
        ids = {p.get("id") for p in mundo.get("piezas") or []}
        if prota is None and m.get("protagonista") in ids:
            prota = m["protagonista"]
        for p in mundo.get("piezas") or []:            # lo que se mueve por claves (actor): sus `t` también son del video
            if isinstance(p.get("claves"), list):
                p["claves"] = _corre(p["claves"], off, ("t",))
        camara = _corre(tr.get("camara"), off, ("t",))
        if camara and camara[0].get("t", 0) > 1e-6:        # el tramo se graba desde `off`: la cámara ya está en su primera clave
            camara.insert(0, dict(camara[0], t=0.0))
        if camara and camara[0].get("t", 0) < 0:
            camara[0]["t"] = 0.0
        capa = {"titulares": _ventana(C.get("titulares"), off, off + dur, off), "cifras": _ventana(C.get("cifras"), off, off + dur, off)}
        for k in ("pie", "aviso", "handle"):
            if k == "pie" and (mundo.get("escala") or "pais") == "esquema":
                continue   # el pie nombra las fuentes de los geodatos: un esquema no usa ninguno, así que su tramo no lo lleva
            if C.get(k):
                capa[k] = C[k]
        sub = {"version": m.get("version", 1), "estilo": estilo, "paleta": m.get("paleta"), "fps": m.get("fps", 30),
               "duracion_s": round(dur, 4), "mundo": mundo, "camara": camara, "eventos": _corre(tr.get("eventos"), off, ("t",)),
               "marcas": _corre(tr.get("marcas"), off), "anotaciones": _corre(tr.get("anotaciones"), off), "capa": capa,
               "_tramo": {"n": n, "de": len(T), "id": tr.get("id") or tr["mundo"], "off": round(off, 4)}}
        if "oficio" in m:
            sub["oficio"] = m["oficio"]   # el oficio visual es del video entero
        if "portada" in m:
            sub["portada"] = m["portada"]   # m599: la zona propia de la portada (la copia que dibuja video3d.portada)
        if m.get("video"):
            sub["video"] = True   # un video de /video-3d: sus tramos de cerca pasan los gates de la escena viva (M3D15–M3D19)
        if prota:
            sub["protagonista"] = prota
        info = {"n": n, "id": tr.get("id") or "%s-%d" % (tr["mundo"], n + 1), "mundo": tr["mundo"], "desde": a, "hasta": b, "off": off,
                "pre": pre, "post": post, "dur": dur, "transicion": tr.get("transicion", "fundido") if n > 0 else None, "fundido": fundido(tr) if n > 0 else 0.0}
        out.append((info, sub))
    return out


def capa_global(m):
    """La maqueta de la capa: el mundo del primer tramo, quieto (una clave), sin eventos ni marcas, con la capa entera y la
    duración del video. Sirve para los gates de la capa (M3D5, M3D7) y para grabar la capa en MODO PLACA."""
    info, sub = partir(m)[0]
    cam = [dict(sub["camara"][0], t=0.0)] if sub["camara"] else []
    g = {"version": m.get("version", 1), "estilo": sub["estilo"], "paleta": m.get("paleta"), "fps": m.get("fps", 30),
         "duracion_s": m.get("duracion_s"), "mundo": sub["mundo"], "camara": cam, "eventos": [], "marcas": [], "anotaciones": [],
         "capa": copy.deepcopy(m.get("capa") or {}), "_capa_global": True}
    if "oficio" in m:
        g["oficio"] = m["oficio"]
    if "portada" in m:
        g["portada"] = m["portada"]
    # el aviso «Esquema · no es un lugar real» solo mientras se ve un mundo esquema (no sobre el mapa real)
    g["capa"]["aviso_ventanas"] = [[tr["desde"], tr["hasta"]] for tr in m["tramos"] if (m["mundos"][tr["mundo"]] or {}).get("escala") == "esquema"]
    # y el pie (las fuentes de los geodatos) solo mientras se ve un mapa: un esquema no usa ninguno
    g["capa"]["pie_ventanas"] = [[tr["desde"], tr["hasta"]] for tr in m["tramos"] if ((m["mundos"][tr["mundo"]] or {}).get("escala") or "pais") != "esquema"]
    # la tinta de la capa sigue al estilo del mundo que se ve: sobre un mundo de otro estilo (un mapa de papel entre escenas
    # de noche) los titulares, las cifras y los subtítulos toman la capa de ESE estilo (si no, texto claro sobre papel claro)
    est_de = lambda tr: (m["mundos"][tr["mundo"]] or {}).get("estilo") or m.get("estilo")
    g["capa"]["tinta_ventanas"] = [[tr["desde"], tr["hasta"], est_de(tr)] for tr in m["tramos"] if est_de(tr) != sub["estilo"]]
    if sub.get("protagonista"):
        g["protagonista"] = sub["protagonista"]
    return g


def revisar_m(m, formatos, M3):
    """→ (fallas, avisos), como maqueta3d.revisar_m: M3D13, los gates de cada tramo y los de la capa global."""
    fallas = ["%s %s" % x for x in forma(m)]
    if fallas:
        return fallas, []
    avisos = []
    # m613: lo que vive durante un fundido. Gate nuevo y fechado: FALLA con el oficio 2 (los TRABAJOS preparados desde
    # video3d.OFICIO_DESDE); en una maqueta anterior, AVISO (un video ya entregado sigue pasando como pasaba)
    hall, av_oscuro = cruces(m)
    (fallas if M3.oficio(m) >= 2 else avisos).extend(h["msg"] for h in hall)
    avisos += av_oscuro
    for info, sub in partir(m):
        f, a = M3.revisar_m(sub, formatos)
        pre = "[tramo %d «%s», %.1f–%.1f s del video; tiempos del tramo +%.2f] " % (info["n"] + 1, info["id"], info["desde"], info["hasta"], info["off"])
        fallas += [x.split(" ", 1)[0] + " " + pre + x.split(" ", 1)[1] if " " in x else x for x in f]
        avisos += [pre + x for x in a if not x.startswith("M3D10 pide") and not (info["n"] > 0 and "portada" in x)]
    f, a = M3.revisar_m(capa_global(m), formatos)
    fallas += [x.split(" ", 1)[0] + " [capa] " + x.split(" ", 1)[1] if " " in x else x for x in f]
    avisos += ["[capa] " + x for x in a if "sin `protagonista`" not in x]
    return fallas, list(dict.fromkeys(avisos))


def efectos(m, M3=None):
    """[[t, sfx], …] de todos los tramos (tiempos del video) y de la capa."""
    if M3 is None:
        import maqueta3d as M3
    C = m.get("capa") or {}
    lista = []
    if M3.oficio(m) >= 2:   # m608: los eventos sin `sfx` suenan con el de su ficha; «ninguno» calla (M3.sfx_de)
        for tr in m.get("tramos") or []:
            lista += [[e["t"], M3.sfx_de(e, 2)] for e in tr.get("eventos") or [] if M3.sfx_de(e, 2)]
            lista += [[o["t"], M3.sfx_de(o, 2, k)] for k in ("marcas", "anotaciones") for o in tr.get(k) or [] if M3.sfx_de(o, 2, k)]
        lista += [[o["t"], M3.sfx_de(o, 2, k)] for k in ("titulares", "cifras") for o in C.get(k) or [] if M3.sfx_de(o, 2, k)]
        lista += [[C[k]["t"], M3.sfx_de(C[k], 2, k)] for k in ("seguir", "cierre") if M3.sfx_de(C.get(k), 2, k)]
        return sorted([round(float(t), 3), s] for t, s in lista)
    for tr in m.get("tramos") or []:
        lista += [[e["t"], e["sfx"]] for e in tr.get("eventos") or [] if e.get("sfx")]
        lista += [[o["t"], o["sfx"]] for k in ("marcas", "anotaciones") for o in tr.get(k) or [] if o.get("sfx")]
    lista += [[o["t"], o["sfx"]] for k in ("titulares", "cifras") for o in C.get(k) or [] if o.get("sfx")]
    lista += [[C[k]["t"], C[k]["sfx"]] for k in ("seguir", "cierre") if (C.get(k) or {}).get("sfx")]
    return sorted([round(float(t), 3), s] for t, s in lista)


def _cuadros(ruta):
    """Los cuadros de un mp4, contados por paquetes (m577: `-count_frames` decodificaba la placa entera, ≈ 30 s; un paquete
    de video es un cuadro en lo que escribe x264). → -1 si no se pudo leer."""
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-count_packets", "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", ruta],
                       capture_output=True, text=True)
    try:
        return int(r.stdout.strip().split(",")[0])
    except ValueError:
        return -1


def grafo_union(infos, oscuro="fadeblack"):
    """El grafo de filtros que une los tramos (sin la cola): → ([filtros], etiqueta de salida); [] y "[s0]" con un solo
    tramo. `oscuro`: la transición de xfade de un `oscuro` (fadeblack; con la capa dentro de cada tramo, m575, es `fade`: el
    paso por negro ya lo pintó cada tramo bajo su capa)."""
    # todas las entradas a la misma base de tiempo (AVTB): concat la cambia a 1/1000000 y xfade exige que sus dos
    # entradas coincidan, así que un corte seguido de un fundido fallaba con «Invalid argument» (-22)
    fc = ["[%d:v]settb=AVTB[s%d]" % (i, i) for i in range(len(infos))] if len(infos) > 1 else []
    cur, largo = "[s0]", infos[0]["dur"]
    for i in range(1, len(infos)):
        info = infos[i]
        sal = "[v%d]" % i
        tr = TRANSICIONES.get(info["transicion"])
        if tr:
            d = info["fundido"]
            fc.append("%s[s%d]xfade=transition=%s:duration=%.4f:offset=%.4f%s" % (cur, i, oscuro if tr == "fadeblack" else tr, d, largo - d, sal))
            largo += info["dur"] - d
        else:
            fc.append("%s[s%d]concat=n=2:v=1:a=0%s" % (cur, i, sal))
            largo += info["dur"]
        cur = sal
    return fc, cur


def encadenar(partes, fps, destino, final=None):
    """partes: [(mp4, info)] en orden → `destino` (H.264 casi sin pérdida, yuv420p): corte = uno tras otro; fundido u
    oscuro = xfade centrado en el límite (cada tramo trae medio fundido de más a cada lado).
    `final` (m575: los tramos ya traen la capa) = los cuadros que debe tener el video: `destino` es entonces lo que se
    entrega (SALIDA_FINAL, la única codificación con pérdida), el `oscuro` es un fundido simple y el croma no se remuestrea
    al pasar por xfade (vecino más cercano: 4:2:0 → 4:4:4 → 4:2:0 devuelve lo que entró)."""
    cmd = ["ffmpeg", "-v", "error", "-y"]
    for p, _ in partes:
        cmd += ["-i", p]
    fc, cur = grafo_union([x for _, x in partes], "fade" if final else "fadeblack")
    if final:
        cola = "fps=%s,tpad=stop_mode=clone:stop=2,format=yuv420p" % fps   # dos cuadros de holgura al final; -frames:v deja los justos
        cmd += ["-filter_complex", "sws_flags=neighbor;" + ";".join(fc + ["%s%s[out]" % (cur if fc else "[0:v]", cola)]), "-map", "[out]", "-frames:v", str(int(final))]
        r = subprocess.run(cmd + SALIDA_FINAL + [destino], capture_output=True, text=True)
        return r.returncode, " ".join(r.stderr.split())[-300:]
    if fc:
        cmd += ["-filter_complex", ";".join(fc) + ";%sfps=%s,format=yuv420p[out]" % (cur, fps), "-map", "[out]"]
    else:
        cmd += ["-vf", "fps=%s,format=yuv420p" % fps]
    # m579: la placa es un INTERMEDIO casi sin pérdida (crf 8) que HyperFrames vuelve a leer cuadro a cuadro: con el preset
    # `ultrafast` la unión tarda 3.5 s en vez de 15.3 (1,936 cuadros 1080×1920) y queda igual de fiel al original (PSNR
    # 57.0 dB frente a 55.4 con `medium`); pesa más (423 MB frente a 229), pero ya no se copia (maqueta3d.enlazar) y se
    # borra al entregar (video3d.py entregar)
    cmd += ["-an", "-c:v", "libx264", "-preset", PRESET_UNION, "-crf", "8", "-g", "10", "-colorspace", "bt709", "-color_primaries", "bt709",
            "-color_trc", "bt709", "-color_range", "tv", "-movflags", "+faststart", destino]
    r = subprocess.run(cmd, capture_output=True, text=True)
    return r.returncode, " ".join(r.stderr.split())[-300:]


PASO_PLAN = 60000   # el plan de la unión marca cada tramo con un gris de 16 bits; entre uno y otro caben los pesos del cruce


def plan_union(infos, cuentas, fps):
    """m575 · dónde cae cada tramo en el video ya unido, medido con el MISMO grafo que une los tramos de verdad
    (`grafo_union`: los mismos xfade y concat con los mismos offsets) sobre entradas de 2×2 px con los cuadros de cada
    tramo (`cuentas`). No se calcula a mano: los offsets van con 4 decimales y xfade arranca en el primer cuadro cuyo
    tiempo llega al offset, así que un tramo puede entrar un cuadro después de lo que dice la cuenta redonda.
    → {"n0": [el cuadro del video en que cae el cuadro 0 de cada tramo], "total": cuadros del video unido,
       "cruce": [None | [peso del tramo que SALE en cada cuadro del cruce, desde n0 del que entra] por tramo]}.
    El peso (el `progress` de xfade: 1 = solo el que sale, 0 = solo el que entra) sirve para pintar el velo de un `oscuro`."""
    n = len(infos)
    if n == 1:
        return {"n0": [0], "total": int(cuentas[0]), "cruce": [None]}
    paso = PASO_PLAN // n
    cmd = ["ffmpeg", "-v", "error"]
    for i, c in enumerate(cuentas):   # cada cuadro lleva en el píxel 0 su número dentro del tramo y en el 1 la marca de su tramo
        cmd += ["-f", "lavfi", "-i", "nullsrc=s=2x2:r=%s,format=gray16le,geq=lum='if(eq(X\\,0)\\,N\\,%d)',trim=end_frame=%d" % (fps, (i + 1) * paso, int(c))]
    fc, cur = grafo_union(infos, "fade")
    r = subprocess.run(cmd + ["-filter_complex", ";".join(fc) + ";%sfps=%s,format=gray16le[out]" % (cur, fps), "-map", "[out]", "-f", "rawvideo", "-"], capture_output=True)
    if r.returncode != 0 or not r.stdout or len(r.stdout) % 8:
        raise RuntimeError("no se pudo medir la unión de los tramos (ffmpeg %d: %s)" % (r.returncode, " ".join(r.stderr.decode("utf-8", "replace").split())[-200:]))
    px = [(int.from_bytes(r.stdout[k:k + 2], "little"), int.from_bytes(r.stdout[k + 2:k + 4], "little")) for k in range(0, len(r.stdout), 8)]
    n0, cruce = [0], [None]
    for i in range(1, n):
        # los cuadros en que el tramo se ve solo dicen dónde cayó su cuadro 0 (k − j). El primer cuadro de un cruce puede
        # parecer puro sin serlo (xfade trunca: un avance de 0.99995 deja la marca intacta y el número un cuadro corto),
        # así que manda el valor que más se repite; y un tramo se ve solo durante segundos
        puros = collections.Counter(k - j for k, (j, marca) in enumerate(px) if marca == (i + 1) * paso).most_common(2)
        if not puros or puros[0][1] < 2 or (len(puros) > 1 and puros[1][1] * 4 > puros[0][1]):
            raise RuntimeError("la unión no deja el tramo %d en un solo sitio (%s)" % (i + 1, puros))
        n0.append(puros[0][0])
        if TRANSICIONES.get(infos[i]["transicion"]):
            pesos = []
            for k in range(n0[i], len(px)):
                if px[k][1] >= (i + 1) * paso:
                    break
                pesos.append(round(((i + 1) * paso - px[k][1]) / float(paso), 4))
            cruce.append(pesos)
        else:
            cruce.append(None)
    return {"n0": n0, "total": len(px), "cruce": cruce}


def _suave(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3.0 - 2.0 * t)


NEGRO_BAJO = 16 * 255.0 / 219.0   # el negro de xfade es Y = 0, 16 niveles BAJO el negro de video (Y = 16): 18.63 niveles de RGB
CARGA_SALE = 0.8                  # mientras el avance pasa de aquí (el primer quinto del cruce) aún se ve el tramo que sale


def velo_de(p):
    """El velo de un `oscuro` en un cuadro de avance p (el `progress` de xfade: 1 → 0) → ((g, c) del que sale, (g, c) del que
    entra): cada tramo deja su mundo en g·RGB − c (recortado en 0) BAJO la capa del video, y un fundido simple de los dos
    (sale·p + entra·(1 − p)) da lo que daba fadeblack sobre los mundos solos:
        sale·p·s1 + entra·(1 − p)·(1 − s2) − NEGRO_BAJO·negro,   s1 = suave(0.8, 1, p) · s2 = suave(0.2, 1, p) · negro = lo que falta hasta 1
    El término del negro (fadeblack funde hacia Y = 0, no hacia el negro de video: la imagen se apaga antes de lo que
    haría un velo negro) lo carga UNO de los dos tramos, el que todavía tiene imagen: el que sale en el primer quinto
    del cruce y el que entra después (ahí el que sale ya es negro del todo)."""
    s1, s2 = _suave(0.8, 1.0, p), _suave(0.2, 1.0, p)
    negro = max(0.0, 1.0 - p * s1 - (1.0 - p) * (1.0 - s2))
    sale = p >= CARGA_SALE
    return ((round(s1, 5), round(NEGRO_BAJO * negro / p, 3) if sale else 0.0),
            (round(1.0 - s2, 5), round(NEGRO_BAJO * negro / (1.0 - p), 3) if not sale else 0.0))


def velos_oscuro(infos, plan):
    """m575 · el paso por negro de cada `oscuro`, como velo que cada tramo pinta SOBRE su mundo (y sus marcas) y BAJO la
    capa del video: así la capa, que va encima y es la misma en los dos tramos, queda entera al unirlos con un fundido
    simple, como quedaba sobre la placa. → por tramo, [{k0: cuadro local en que empieza, g: [ganancia por cuadro], c:
    [lo que se resta, en niveles de 0 a 255]}] (`velo_de`; capa.js lo pinta con un backdrop-filter)."""
    out = [[] for _ in infos]
    for i in range(1, len(infos)):
        if infos[i]["transicion"] != "oscuro" or not plan["cruce"][i]:
            continue
        pares = [velo_de(p) for p in plan["cruce"][i]]
        out[i - 1].append({"k0": plan["n0"][i] - plan["n0"][i - 1], "g": [s[0] for s, _ in pares], "c": [s[1] for s, _ in pares]})
        out[i].append({"k0": 0, "g": [e[0] for _, e in pares], "c": [e[1] for _, e in pares]})
    return out


def una_pasada(m, f, M3):
    """m575 · ¿cada tramo dibuja también la capa del video (sin la segunda pasada sobre la placa)? Con `oficio` ≥ 2, en un
    formato de video (no en un lienzo de pieza) y salvo que MAQUETA_CAPA_APARTE=1 pida el camino de dos pasadas."""
    return M3.oficio(m) >= 2 and not M3.es_pieza(f) and os.environ.get(ENV_DOS_PASADAS, "") in ("", "0")


def con_capa(m, partes, plan):
    """m575 · cada sub-maqueta de `partir` con la capa del VIDEO para dibujarla en su propio render: `_capa_video` =
    {maqueta: la de `capa_global`, n0: el cuadro del video de su cuadro 0, oscuro: sus velos}."""
    g, velos = capa_global(m), velos_oscuro([i for i, _ in partes], plan)
    return [(info, dict(sub, _capa_video={"maqueta": g, "n0": plan["n0"][k], "oscuro": velos[k]})) for k, (info, sub) in enumerate(partes)]


def huella_tramo(sub, f, proy, crf, M3):
    """m576 · escribe el proyecto de un tramo en `proy` y da su huella (scripts/maqueta_cache.py) → (huella, huella de su
    placa de Blender o None)."""
    R = M3.escribir_proyecto(sub, f, proy)
    hp = M3.huella_placa(sub, f) if R["motor"] == "blender" else None
    return CA.huella_proyecto(proy, f, R["fps"], crf, hp or ""), hp


def renderizar(m, f, proy, final, registro, M3, cache=None):
    """Un formato (o lienzo de pieza) de una maqueta con tramos → `final`. → 0 ok · 1 falla.
    De siempre (DOS PASADAS): cada tramo con su motor → la placa encadenada → la capa 2D en MODO PLACA encima.
    Con `oficio` ≥ 2 (m575, UNA PASADA): cada tramo dibuja también la capa del video, con el segundo del video de cada
    cuadro, y los tramos se unen con una sola codificación final (`una_pasada`).
    En los dos (m576): cada tramo se guarda por su huella en `cache` (scripts/maqueta_cache.py) y no se vuelve a grabar si
    nada de lo suyo cambió; y si `final` ya se hizo con las mismas huellas, no se toca."""
    os.makedirs(proy, exist_ok=True)
    cache = cache or CA.carpeta(proy)
    fps = int(m.get("fps", 30))
    partes_m = partir(m)
    infos = [i for i, _ in partes_m]
    espera = M3.cuadros_hf(m["duracion_s"], fps)
    junto = una_pasada(m, f, M3)
    crf = (M3.CRF_FINAL if len(partes_m) == 1 else CRF_TRAMO) if junto else M3.CRF_FINAL
    carpetas = ["tramo-%02d-%s" % (i["n"] + 1, i["id"]) for i in infos]
    for x in os.listdir(proy):   # lo que dejó un render anterior con otros tramos (o con el otro camino) ya no es de este
        viejo = os.path.join(proy, x)
        if (x.startswith("tramo-") and x not in carpetas) or (junto and x in ("capa", "placa.mp4")):
            shutil.rmtree(viejo, ignore_errors=True) if os.path.isdir(viejo) else os.remove(viejo)
    cuentas = [M3.cuadros_hf(sub["duracion_s"], fps) for _, sub in partes_m]
    t0, lineas = time.time(), []
    for intento in (1, 2):
        # 1. el plan: el proyecto y la huella de cada tramo (sin grabar nada)
        try:
            plan = plan_union(infos, cuentas, fps) if junto else None
        except RuntimeError as ex:
            print("FALLA tramos (%s): %s" % (f, ex)); return 1
        partes_r = con_capa(m, partes_m, plan) if junto else partes_m
        huellas = []
        for (info, sub), nombre in zip(partes_r, carpetas):
            d = os.path.join(proy, nombre)
            os.makedirs(d, exist_ok=True)
            if os.path.isfile(os.path.join(d, "video.mp4")):   # el tramo de un render de antes de la caché
                os.remove(os.path.join(d, "video.mp4"))
            huellas.append(huella_tramo(sub, f, os.path.join(d, "proyecto"), crf, M3))
        if junto:
            h_final = CA.sha_de("una-pasada", [h for h, _ in huellas], [[i["transicion"], i["fundido"], round(i["dur"], 4)] for i in infos], fps, espera, SALIDA_FINAL)
        else:
            M3.escribir_proyecto(capa_global(m), f, os.path.join(proy, "capa"), placa_externa=True)
            h_final = CA.sha_de("dos-pasadas", [h for h, _ in huellas], [[i["transicion"], i["fundido"], round(i["dur"], 4)] for i in infos], fps, PRESET_UNION,
                                CA.huella_proyecto(os.path.join(proy, "capa"), f, fps, M3.CRF_FINAL, "placa"))
        if CA.final_vigente(cache, h_final, final):
            print("render %s: %s ya está hecho con estos mismos %d tramos y esta misma capa (caché, huella %s): no se vuelve a grabar"
                  % (f, final, len(infos), h_final[:10]))
            return 0
        CA.olvidar_final(cache)
        # 2. los tramos que falten
        partes, reales = [], []
        for (info, sub), nombre, (h, hp) in zip(partes_r, carpetas, huellas):
            d, mp4 = os.path.join(proy, nombre), CA.ruta(cache, h)
            que = "tramo %d/%d «%s» (%s, %.1f s)" % (info["n"] + 1, len(infos), info["id"], info["mundo"], info["dur"])
            e = CA.vigente(cache, h)
            if e:
                print("%s: ya grabado con esto mismo (caché, huella %s)" % (que, h[:10]))
                lineas.append("%s · caché %s" % (que, h[:10]))
            else:
                print(que + "…")
                os.makedirs(cache, exist_ok=True)
                t1 = time.time()
                if M3.renderizar(sub, f, os.path.join(d, "proyecto"), mp4, os.path.join(d, "render.log"), crf=crf, cache=cache, anota_final=False):
                    return 1
                e = CA.anotar(cache, h, id=info["id"], n=info["n"] + 1, segundos=round(time.time() - t1, 1), crf=crf, capa=bool(junto))
                lineas.append("%s · %.1f s · %s" % (que, time.time() - t1, h[:10]))
            partes.append((mp4, info))
            reales.append(int(e["cuadros"]))
        if not junto or reales == cuentas:
            break
        # HyperFrames sacó otros cuadros que los previstos: si eso mueve dónde cae algún tramo, la capa que llevan no vale
        try:
            otro = plan_union(infos, reales, fps)
        except RuntimeError as ex:
            print("FALLA tramos (%s): %s" % (f, ex)); return 1
        if (otro["n0"], otro["cruce"]) == (plan["n0"], plan["cruce"]):
            break
        if intento == 2:
            print("FALLA tramos (%s): los tramos no salen con los cuadros previstos (%s en vez de %s) y la capa no cae en su segundo: "
                  "renderiza con %s=1 (el camino de dos pasadas)" % (f, reales, cuentas, ENV_DOS_PASADAS)); return 1
        print("AVISO tramos (%s): HyperFrames sacó %s cuadros por tramo y se preveían %s: se rehace el plan de la unión" % (f, reales, cuentas))
        cuentas = reales
    vivas = {"tramos": {h for h, _ in huellas}, "placas": {hp for _, hp in huellas if hp}}
    if junto:
        # 3. una pasada: la unión ES el video (la única codificación con pérdida)
        tmp = final + "._union.mp4"
        t1 = time.time()
        if len(partes) == 1:   # un solo tramo: ya se grabó como se entrega; nada que unir ni que volver a codificar
            M3.enlazar(partes[0][0], tmp)
            rc, err = 0, ""
        else:
            rc, err = encadenar(partes, fps, tmp, final=espera)
        n = _cuadros(tmp) if rc == 0 else -1
        if rc or n != espera:
            print("FALLA tramos (%s): el video unido tiene %d cuadros y se esperaban %d (ffmpeg %d: %s)" % (f, n, espera, rc, err)); return 1
        os.replace(tmp, final)
        seg = time.time() - t0
        lineas.append("unión de %d tramos · %d cuadros · %.1f s" % (len(partes), n, time.time() - t1))
        with open(registro, "w", encoding="utf-8") as fh:
            fh.write("una pasada (m575): cada tramo con la capa del video, unidos con una sola codificación\n" + "\n".join(lineas) + "\n")
        print("render %s: %s · %d tramos con su capa, unidos · %d cuadros (%.2f s a %d fps) · %.1f s (%.2f s por segundo de video)"
              % (f, final, len(partes), n, n / float(fps), fps, seg, seg / float(m["duracion_s"])))
    else:
        # 3. dos pasadas: la placa encadenada y la capa 2D encima
        placa = os.path.join(proy, "placa.mp4")
        rc, err = encadenar(partes, fps, placa)
        espera = int(round(float(m["duracion_s"]) * fps))
        n = _cuadros(placa) if rc == 0 else -1
        if rc or abs(n - espera) > 1:
            print("FALLA tramos (%s): la placa encadenada tiene %d cuadros y se esperaban %d (ffmpeg %d: %s)" % (f, n, espera, rc, err)); return 1
        print("placa %s: %d tramos encadenados · %d cuadros" % (f, len(partes), n))
        if M3.renderizar(capa_global(m), f, os.path.join(proy, "capa"), final, registro, placa=placa):
            return 1
    CA.anotar_final(cache, h_final, final)
    CA.podar(cache, vivas)
    return 0


def tramo_en(m, t):
    """(info, sub) del tramo que se ve en el segundo t del video (el último incluye el final)."""
    partes = partir(m)
    for info, sub in partes:
        if info["desde"] - 1e-6 <= t < info["hasta"]:
            return info, sub
    return partes[-1]


def cruce_en(partes, t):
    """Si en el segundo t se cruzan dos tramos (fundido u oscuro) → (transición, avance 0–1, tramo que sale, tramo que entra);
    si no, None. El cruce va centrado en el límite, como en `encadenar`."""
    for k in range(1, len(partes)):
        info = partes[k][0]
        d = info["fundido"]
        if TRANSICIONES.get(info["transicion"]) and d > 0 and abs(t - info["desde"]) < d / 2 - 1e-6:
            return info["transicion"], (t - (info["desde"] - d / 2)) / d, partes[k - 1], partes[k]
    return None


def mezclar(trans, p, a, b, destino):
    """El cuadro de un cruce, como lo deja xfade: fundido = mezcla de los dos; oscuro = el que sale se apaga y el que entra
    se enciende. → código de ffmpeg."""
    if trans == "oscuro":
        k, src = (1 - 2 * p, a) if p < 0.5 else (2 * p - 1, b)
        cmd = ["ffmpeg", "-v", "error", "-y", "-i", src, "-vf", "format=rgb24,lutrgb=r='val*%.4f':g='val*%.4f':b='val*%.4f'" % (k, k, k), destino]
    else:
        cmd = ["ffmpeg", "-v", "error", "-y", "-i", a, "-i", b, "-filter_complex",
               "[0]format=rgb24[a];[1]format=rgb24[b];[a][b]blend=all_expr='A*%.4f+B*%.4f'" % (1 - p, p), "-frames:v", "1", destino]
    return subprocess.run(cmd, capture_output=True, text=True).returncode


def cuadro(m, tiempos, formatos, salida, hoja, M3):
    """Cuadros sueltos de una maqueta con tramos: para cada t, el cuadro del mundo de su tramo (con sus marcas) y la capa
    global encima. → 0 ok · 1 falla."""
    import argparse
    fps = int(m.get("fps", 30))
    os.makedirs(salida, exist_ok=True)
    tmp = os.path.join(salida, "_tramos")
    partes = partir(m)
    for f in formatos:
        carpeta = M3.carpeta_de(f)
        por_tramo, cruces = {}, {}
        for t in tiempos:
            x = cruce_en(partes, t)        # en un fundido se ven los DOS mundos: se dibuja el cuadro de cada uno y se mezclan
            if x:
                cruces[t] = (x[0], x[1], x[2][0]["n"], x[3][0]["n"])
            for info, sub in ([x[2], x[3]] if x else [tramo_en(m, t)]):
                por_tramo.setdefault(info["n"], (info, sub, []))[2].append(t)
        fotos, de_tramo = {}, {}
        for n, (info, sub, ts) in sorted(por_tramo.items()):
            d = os.path.join(tmp, "tramo-%02d" % (n + 1))
            os.makedirs(d, exist_ok=True)
            ruta = os.path.join(d, "maqueta.json")
            with open(ruta, "w", encoding="utf-8") as fh:
                json.dump(sub, fh, ensure_ascii=False)
            locales = [round(t - info["off"], 3) for t in ts]
            ns = argparse.Namespace(maqueta=ruta, t=locales, salida=d, formato=f if f in M3.ZONAS else "9:16", hoja=False,
                                    pieza=not f in M3.ZONAS, lienzo=None if f in M3.ZONAS else f.replace(":", "x"), cmd="cuadro")
            if M3.cmd_cuadro(ns):
                return 1
            for t, tl in zip(ts, locales):
                de_tramo[(n, t)] = os.path.join(d, "%s_t%07.3f.png" % (carpeta, tl))
                if t not in cruces:
                    fotos[int(round(t * fps))] = de_tramo[(n, t)]
        for t, (trans, avance, na, nb) in cruces.items():
            mez = os.path.join(tmp, "cruce_%s_t%07.3f.png" % (carpeta, t))
            if mezclar(trans, avance, de_tramo[(na, t)], de_tramo[(nb, t)], mez):
                print("FALLA cuadro %s (tramos): no se pudo mezclar el cruce de %.2f s" % (f, t)); return 1
            fotos[int(round(t * fps))] = mez
        # la capa global en MODO PLACA, con cada cuadro del mundo como foto de la placa
        proy = os.path.join(tmp, "capa", carpeta)
        os.makedirs(proy, exist_ok=True)
        M3.escribir_proyecto(capa_global(m), f, proy, sorted(fotos), placa_externa=True)
        for nq, png in fotos.items():
            shutil.copyfile(png, os.path.join(proy, "assets", "placa", "c_%05d.png" % nq))
        snap = os.path.abspath(os.path.join(proy, "_cuadros"))
        shutil.rmtree(snap, ignore_errors=True)
        p, seg = M3.correr(M3.HF + ["snapshot", "--at", ",".join("%g" % t for t in tiempos), "--no-end", "--keep", "--browser-gpu", "--timeout", "120000", "-o", snap],
                           proy, os.path.join(proy, "cuadro.log"))
        pngs = sorted((x for x in os.listdir(snap) if x.endswith(".png")), key=lambda x: float(re.sub(r"[^0-9.]", "", x.rsplit("s.", 1)[0]) or 0)) if os.path.isdir(snap) else []
        if p.returncode != 0 or len(pngs) != len(tiempos):
            print("FALLA cuadro %s (tramos): hyperframes snapshot devolvió %d y %d de %d cuadros (ver %s)" % (f, p.returncode, len(pngs), len(tiempos), os.path.join(proy, "cuadro.log")))
            return 1
        salidas = []
        for t, png in zip(sorted(tiempos), pngs):
            dst = os.path.join(salida, "%s_t%07.3f.png" % (carpeta, t))
            shutil.move(os.path.join(snap, png), dst); salidas.append(dst)
        print("cuadros %s (tramos, %.1f s): %s" % (f, seg, " ".join(salidas)))
        if hoja:
            h = os.path.join(salida, "hoja_%s.jpg" % carpeta)
            M3.hoja_de(salidas, h, 360 if len(salidas) > 3 else 540)
            print("hoja %s: %s  (en orden: %s s)" % (f, h, ", ".join("%g" % t for t in sorted(tiempos))))
    return 0
