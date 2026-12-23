"""Pieza «atriomall»: el escenario interior de un centro comercial de varios niveles alrededor de una o dos plazas con su
vacío, abierto al frente como maqueta (corte), con tragaluces, barandas de vidrio, gradas eléctricas, vitrinas que se
encienden (fase «vitrinas») y dos anclas de doble altura (fase «anclas»). Centrada en `lugar` y orientada por `rumbo` (u:
hacia donde mira el frente abierto; v: a su izquierda). Todo en METROS × `tamano`.

- Su RELIEVE (`_alturas`): el piso de la planta baja, un plano a BASE m sobre la huella.
- `_recorte` (con `suelo: true`): la huella; las calles y los suelos de la receta no se dibujan dentro.
- Sus LUGARES (`_lugares`; siempre también «<id>.<lugar>»): atrio, vacio, vacio-2 (dos plazas), ancla-1, ancla-2 (según
  `anclas`), gradas, tragaluz (la cubierta del primer vacío) y nivel-1 … nivel-N (la galería del fondo de cada nivel, con su `lev`).
La misma traza vive en video/maqueta/piezas/atriomall.js (HN, GAL, PROF, U_*, traza)."""
import math

from maqueta_tipos import _relieve as RL

HN, GAL, PROF, BASE = 5.4, 5.5, 10.0, 0.15
U_FONDO, U_TIENDA, U_GAL, U_CORTE, U_PISO = -21.0, -11.0, -5.5, 11.0, 17.0
RUN = HN / math.tan(math.pi / 6)
# `cerrado` (defecto true): el resto del mall alrededor del corte. El porcelanato sigue EXT_FRENTE m hacia el ojo y EXT_LADO
# m a cada lado, y la cubierta sigue EXT_ATRAS m detrás y a los lados (la misma cuenta en atriomall.js): ningún suelo del
# mundo asoma en el piso ni detrás del techo con la cámara del atrio (dist 40–90).
EXT_FRENTE, EXT_LADO, EXT_ATRAS = 95.0, 65.0, 95.0


def traza(niveles, plazas, anclas):
    dos = plazas == 2
    vacios = [(-24.0, -4.0), (4.0, 24.0)] if dos else [(-13.0, 13.0)]
    vg = vacios[-1][1] + GAL
    an = ([(-23.0, -5.0), (5.0, 23.0)] if dos else [(-17.5, -1.5), (1.5, 17.5)])[:anclas]
    return vacios, vg, vg + PROF, an


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p.get("rumbo", 0) or 0),
         "tamano": float(p.get("tamano", 1) or 1), "niveles": max(3, min(6, int(p.get("niveles", 5) or 5))),
         "plazas": 2 if int(p.get("plazas", 2) or 2) == 2 else 1,
         "vitrinas": float(p.get("vitrinas", 1) if p.get("vitrinas") is not None else 1),
         "anclas": max(0, min(2, int(p.get("anclas", 2) if p.get("anclas") is not None else 2))),
         "abrir": float(p.get("abrir", 1) if p.get("abrir") is not None else 1),
         "gente": max(0, min(80, int(p.get("gente", 36) if p.get("gente") is not None else 36))),
         "personajes": bool(p.get("personajes", True)), "semilla": int(p.get("semilla", 1) or 1),
         "tragaluz": max(0.0, min(1.0, float(p.get("tragaluz", 1) if p.get("tragaluz") is not None else 1))),
         "macetas": max(0, min(20, int(p.get("macetas", 8) if p.get("macetas") is not None else 8))),
         "cerrado": bool(p.get("cerrado", True) if p.get("cerrado") is not None else True)}
    r["usa"] = (["vecina_urbana", "vecino_urbano", "joven_urbano", "universitaria", "universitario", "cliente", "nina",
                 "nino", "persona"] if r["personajes"] else ["persona"])
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    vacios, vg, vs, an = traza(r["niveles"], r["plazas"], r["anclas"])
    hu = [mundo(U_FONDO - 0.5, -vs - 0.5), mundo(U_PISO, -vs - 0.5), mundo(U_PISO, vs + 0.5), mundo(U_FONDO - 0.5, vs + 0.5)]
    if r["cerrado"]:
        # el piso propio llega hasta donde llega el porcelanato de afuera del corte y es PLANO aunque el suelo del mundo
        # suba: todo se posa sobre lo más alto de la huella (`sube`, sobre el suelo del centro) y el faldón baja hasta lo
        # más bajo (`baja`), para que ninguna loma del relieve asome verde entre el porcelanato
        w = vs + 0.4 + EXT_LADO
        hu = [mundo(U_FONDO - EXT_ATRAS, -w), mundo(U_PISO + EXT_FRENTE, -w), mundo(U_PISO + EXT_FRENTE, w),
              mundo(U_FONDO - EXT_ATRAS, w)]
        suelo = getattr(X.S, "suelo_base", X.S.suelo)
        n_u, n_v = 48, 48
        hs = [suelo(*mundo(U_FONDO - EXT_ATRAS + (U_PISO + EXT_FRENTE - U_FONDO + EXT_ATRAS) * i / (n_u - 1), -w + 2 * w * j / (n_v - 1)))
              for i in range(n_u) for j in range(n_v)]
        alto, bajo, base0 = max(hs), min(hs), suelo(r["x"], r["y"])
        r["sube"], r["baja"] = round(alto - base0, 3), round(alto - bajo, 3)
        xs, ys = [q[0] for q in hu], [q[1] for q in hu]
        r["_alturas"] = [RL.malla([min(xs), min(ys), max(xs), max(ys)], 60, 60, lambda x, y: alto - suelo(x, y) + BASE * k,
                                  [c for q in hu for c in q])]
    else:
        r["_alturas"] = [RL.plano(hu, BASE * k)]
    r["_recorte"] = [{"poligono": [round(c, 2) for q in hu for c in q], "suelo": True}]
    n = r["niveles"]
    lug = {"atrio": ("Atrio", (U_GAL + U_CORTE) / 2, 0.0, HN * n * 0.42, 0.8)}   # a media altura: el atrio entero en cuadro
    for i, (v0, v1) in enumerate(vacios):
        lug["vacio" if i == 0 else "vacio-2"] = ("Plaza" if i == 0 else "Plaza 2", (U_GAL + U_CORTE) / 2, (v0 + v1) / 2, 0.0, 0.7)
    for i, (v0, v1) in enumerate(an):
        lug["ancla-%d" % (i + 1)] = ("Ancla %d" % (i + 1), U_TIENDA + 1.5, (v0 + v1) / 2, 2.5, 0.7)
    v0, v1 = vacios[0]
    lug["gradas"] = ("Gradas eléctricas", U_GAL + 2.8, (v0 + v1) / 2, HN * (n - 1) / 2, 0.6)
    lug["tragaluz"] = ("Tragaluz", (U_GAL + U_CORTE) / 2, (v0 + v1) / 2, HN * n + 2.4, 0.5)   # la cubierta del primer vacío
    for L in range(n):
        lug["nivel-%d" % (L + 1)] = ("Nivel %d" % (L + 1), U_TIENDA + 2.75, 0.0, L * HN, 0.4)
    r["_lugares"] = {}
    for i, (nombre, u, v, lev, peso) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round((BASE + lev) * k, 2)}
    return r


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes (hacia donde mira el frente abierto)."""
    k = pz.get("tamano", 1)
    _, _, vs, _ = traza(pz.get("niveles", 5), pz.get("plazas", 2), pz.get("anclas", 2))
    return (U_PISO - U_FONDO) / 2 * k, vs * k, math.radians(pz.get("rumbo", 0))
