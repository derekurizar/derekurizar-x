"""Pieza «ciclon»: un ciclón tropical visto desde arriba (escala pais). Espiral de nubes con bandas que gira despacio en
sentido antihorario (hemisferio norte) y cuyo centro sigue sus posiciones (`claves`: [{t, en, kt}]): con 64 kt o más,
apretado y con ojo (huracán); de 34 a 63 kt, más chico y sin ojo nítido (tormenta); por debajo, bandas sueltas que se
deshilachan (depresión). Las posiciones y los vientos son datos: se verifican como una cifra (no se inventan).

Resuelta (km de la escena): {claves: [[t, x, y, kt], …] (ordenadas por t), radio (km), giro_s, lluvia, nubes,
desvanecer_desde, desvanecer_s, semilla}. Publica `_lugares` «centro» (un lugar que cambia con t: `tramos`, uno por
clave; la capa 2D lo sigue) y «inicio»/«fin»; `_caminos` «<id>.trayecto» (la cadena del centro) y `_cosas` (la nube,
una por tramo con su ventana desde/hasta)."""
import math

import maqueta_escena as ME


def _cat(kt):
    return "huracan" if kt >= 64 else ("tormenta" if kt >= 34 else "depresion")


def resolver(p, X, que):
    M3, S = X.m3, X.S
    if getattr(S, "escala", "pais") != "pais":
        raise M3.Falla("M3D2", "%s: «ciclon» es de escala pais (km sobre el relieve del set)" % que)
    cl = p.get("claves") or []
    if len(cl) < 1:
        raise M3.Falla("M3D2", "%s: un ciclón necesita al menos una clave {t, en: [lon, lat], kt}" % que)
    out, dentro = [], 0
    for i, k in enumerate(sorted(cl, key=lambda k: float(k["t"]))):
        en = k["en"]
        if isinstance(en, (list, tuple)):
            x, y = S.xy(float(en[0]), float(en[1]))
            if S.dentro(x, y):
                dentro += 1
            else:
                X.avisos.append("%s: la clave %d (%.2f, %.2f) cae fuera de la caja del set %s: el centro pasa por fuera del "
                                "relieve" % (que, i, en[0], en[1], S.id))
        else:
            l = X.lugar(en, "%s → claves[%d].en" % (que, i))
            x, y = l["x"], l["y"]
            dentro += 1
        out.append([round(float(k["t"]), 3), round(x, 3), round(y, 3), float(k["kt"])])
    if not dentro:
        raise M3.Falla("M3D2", "%s: ninguna clave cae dentro de la caja del set %s: el ciclón no se vería" % (que, S.id))
    for a, b in zip(out, out[1:]):
        if b[0] - a[0] < 0.05:
            raise M3.Falla("M3D2", "%s: dos claves con el mismo t (%.2f s): cada posición lleva su segundo" % (que, a[0]))
    um = float(getattr(S, "unidad_m", 1000.0) or 1000.0)
    radio = float(p.get("radio_km", 250)) * 1000.0 / um
    dd = p.get("desvanecer_desde")
    dd = float(dd) if dd is not None else 1e6
    if dd < out[0][0]:
        X.avisos.append("%s: se desvanece (%.2f s) antes de su primera clave (%.2f s)" % (que, dd, out[0][0]))
    # lo que publica: el centro que cambia con t, el trayecto y la nube por tramo
    tramos = [{"desde_t": c[0], "x": c[1], "y": c[2]} for c in out]
    cad, s = [], 0.0
    for i, c in enumerate(out):
        if i:
            s += math.hypot(c[1] - out[i - 1][1], c[2] - out[i - 1][2])
        cad.append([c[1], c[2], round(s, 3), 0])
    cad[-1][3] = 1
    if len(cad) == 1:
        cad = [cad[0][:3] + [0], [cad[0][0] + 0.01, cad[0][1], 0.01, 1]]
    lug = {"centro": {"tramos": tramos, "nombre": "Centro del ciclón", "peso": 0.8},
           "inicio": {"x": out[0][1], "y": out[0][2], "nombre": "Inicio", "peso": 0.4},
           "fin": {"x": out[-1][1], "y": out[-1][2], "nombre": "Fin", "peso": 0.4}}
    cosas = []
    for i, c in enumerate(out):
        fin = out[i + 1][0] if i + 1 < len(out) else min(dd + float(p.get("desvanecer_s", 3)), c[0] + 600)
        k = 1.0 if c[3] >= 64 else (0.75 if c[3] >= 34 else 0.6)
        d = 2 * radio * k * um
        if S.dentro(c[1], c[2]):
            cosas.append(ME.cosas_pieza("nube de ciclón", c[1], c[2], d, d, 12000, desde=c[0] if i else 0, hasta=fin))
    return {"claves": out, "radio": round(radio, 3), "giro_s": float(p.get("giro_s", 20)),
            "lluvia": float(p.get("lluvia", 0.4)), "nubes": float(p.get("nubes", 0.85)),
            "desvanecer_desde": dd, "desvanecer_s": float(p.get("desvanecer_s", 3)),
            "semilla": int(p.get("semilla", 1)), "categorias": [_cat(c[3]) for c in out],
            "_lugares": lug, "_caminos": {p["id"] + ".trayecto": cad}, "_cosas": cosas}


def tramos(pz):
    return [[(c[1], c[2], False) for c in pz["claves"]]]


def centro(pz, G):
    c = pz["claves"]
    return sum(q[1] for q in c) / len(c), sum(q[2] for q in c) / len(c)
