"""Pieza «edificiosperiodo»: una franja de suelo GENÉRICA en corte con tres edificios de concreto (bajo, medio y alto)
para contar la fuerza sísmica y el periodo de cada uno (esquema: sin lugar real, sin edificios reales). Centrada en
`lugar` y orientada por `rumbo` (u: de los edificios hacia la acera y la cara del corte; v: a lo largo de la franja, a
su izquierda). METROS × `tamano`; z = altura sobre la acera de la franja (0); el bloque de tierra baja D y se apoya en
el suelo del mundo (la franja queda D más arriba).

La geometría (U0, U1, V0, V1, D, BU1, CB) vive también en video/maqueta/piezas/edificiosperiodo.js (MAQ.EDIFICIOSPERIODO).

La pieza PUBLICA:
- `_alturas`: la tapa del bloque (un plano a D) para que la gente y lo que traigan otros quede encima;
- `_lugares` (también «<id>.<lugar>»): bajo, medio, alto (la azotea de cada edificio, al frente, con su `lev`),
  base-bajo, base-medio, base-alto (el pie de cada uno, donde nace la flecha de la fuerza), acera y suelo (la cara del
  corte);
- `_recorte` (con `suelo: true`): la huella de la franja.
Resuelta: {x, y, rumbo, tamano, alturas, pisos, fachadas, personas, vaiven_desde, vaiven_dur, resuena, fuerza_desde,
flechas, semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL

U0, U1, V0, V1, D = -22.0, 9.0, -58.0, 58.0, 9.0
BU1 = -1.0                      # la fachada de los tres edificios
CB = (-36.0, 0.0, 36.0)         # el centro de cada uno, a lo largo de la franja (de izquierda a derecha visto de frente)
NOMBRES = ("bajo", "medio", "alto")
DEFECTO = {"bajo": 12.0, "medio": 30.0, "alto": 60.0}
H_MIN, H_MAX = 6.0, 120.0
ALTO_PISO = 3.0


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    al = p.get("alturas_m") or DEFECTO
    alturas = []
    for n in NOMBRES:
        v = al.get(n)
        if v is None:
            X.avisos.append("%s: alturas_m sin «%s»: va con %g m" % (que, n, DEFECTO[n]))
            v = DEFECTO[n]
        if not H_MIN <= float(v) <= H_MAX:
            raise X.m3.Falla("M3D2", "%s: `alturas_m.%s` vale %g y va de %g a %g m" % (que, n, v, H_MIN, H_MAX))
        alturas.append(float(v))
    pisos = [max(2, int(round(h / ALTO_PISO))) for h in alturas]
    res = p.get("resuena") or "ninguno"
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "alturas": alturas, "pisos": pisos, "fachadas": str(p["fachadas"]), "personas": int(p["personas"]),
         "vaiven_desde": None if p.get("vaiven_desde") is None else float(p["vaiven_desde"]),
         "vaiven_dur": float(p.get("vaiven_dur") or 0),
         "resuena": NOMBRES.index(res) if res in NOMBRES else -1,
         "fuerza_desde": None if p.get("fuerza_desde") is None else float(p["fuerza_desde"]),
         "flechas": str(p["flechas"]), "semilla": int(p["semilla"]),
         "usa": ["persona"] if int(p["personas"]) else []}
    if r["resuena"] >= 0 and r["vaiven_desde"] is None:
        X.avisos.append("%s: resuena sin vaiven_desde: el acento queda quieto hasta que un evento escriba la fase "
                        "«vaiven»" % que)
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    esq = [mundo(U0, V0), mundo(U1, V0), mundo(U1, V1), mundo(U0, V1)]
    r["_alturas"] = [RL.plano(esq, D * k)]
    r["_recorte"] = [{"poligono": [round(c, 2) for q in esq for c in q], "suelo": True}]
    lug = {}
    for i, n in enumerate(NOMBRES):
        lug[n] = ("Edificio " + n, (BU1, CB[i]), 0.9, alturas[i] + 0.5)
        lug["base-" + n] = ("Base del edificio " + n, (BU1 + 0.6, CB[i]), 0.7, 1.2)
    lug["acera"] = ("Acera", (3.0, 18.0), 0.4, 0.15)
    lug["suelo"] = ("Suelo", (U1, 0.0), 0.6, -4.5)
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso, z) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso,
                            "lev": round((D + z) * k, 2)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo (a lo largo de la franja), medio ancho (m) y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    return (V1 - V0) / 2 * k, (U1 - U0) / 2 * k, math.radians(pz.get("rumbo", 0))
