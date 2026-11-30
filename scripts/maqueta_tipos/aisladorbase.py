"""Pieza «aisladorbase»: un edificio GENÉRICO de varios pisos cortado de frente hasta el sótano, sobre una fila de
aisladores de caucho laminado (esquema: sin lugar real, sin edificio real; la NSE 3 permite estructuras aisladas, no
se afirma que existan en Guatemala). Centrada en `lugar` (el pie del corte, al centro de la fachada cortada) y
orientada por `rumbo` (u: del fondo del edificio hacia el CORTE; v: a lo largo de la fachada, a su izquierda).
METROS × `tamano`; z = altura sobre la rasante (0); el bloque de tierra baja D y se apoya en el suelo del mundo.

La geometría (S, ME, GAP, MW, BU0, U0, D, MARGEN y los niveles) vive también en video/maqueta/piezas/aisladorbase.js.

La pieza PUBLICA:
- `_alturas`: la tapa del bloque (un plano a D) para que la gente y lo que traigan otros quede encima;
- `_lugares` (también «<id>.<lugar>»): aisladores (la fila del corte), cimiento, edificio (la azotea, al frente), foso
  (la junta perimetral a un costado), sotano y acera;
- `_recorte` (con `suelo: true`): la huella del bloque.
Resuelta: {x, y, rumbo, tamano, pisos, aisladores, corte, plomo, personas, sismo_desde, sismo_s, semilla, usa}."""
import math

from maqueta_tipos import _relieve as RL

S, ME, GAP, MW = 4.6, 1.4, 0.9, 0.4     # paso entre aisladores, voladizo de la losa, la junta (foso) y el muro
BU0, U0, D, MARGEN = -14.2, -32.0, 8.0, 9.0
Z_LOSA, Z_ISO0, Z_ISO1, Z_MAT0, Z_MAT1 = 0.3, -2.75, -1.0, -4.0, -3.0
ALTO_PISO = 3.2


def medidas(n):
    """El ancho del edificio, el medio ancho del foso por fuera del muro y el medio ancho del bloque (m)."""
    wb = (n - 1) * S + 2 * ME
    vp = wb / 2 + GAP + MW
    return wb, vp, vp + MARGEN


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    n = int(p["aisladores"])
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p["rumbo"]), "tamano": float(p["tamano"]),
         "pisos": int(p["pisos"]), "aisladores": n, "corte": bool(p["corte"]), "plomo": bool(p["plomo"]),
         "personas": int(p["personas"]),
         "sismo_desde": None if p.get("sismo_desde") is None else float(p["sismo_desde"]),
         "sismo_s": float(p.get("sismo_s") or 6), "semilla": int(p["semilla"])}
    r["usa"] = (["persona"] if r["personas"] else []) + ["arbol", "carro"]
    wb, vp, vh = medidas(n)
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = r["tamano"] / um
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def mundo(u, v):
        return [r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k]

    esq = [mundo(U0, -vh), mundo(0, -vh), mundo(0, vh), mundo(U0, vh)]
    r["_alturas"] = [RL.plano(esq, D * k)]
    r["_recorte"] = [{"poligono": [round(c, 2) for q in esq for c in q], "suelo": True}]
    alto = Z_LOSA + r["pisos"] * ALTO_PISO
    lug = {
        # el ancla de «aisladores» va al pie de la fila (la placa de abajo): la tarjeta de una marca, que sube `alto` px
        # sobre el ancla, queda bajo la banda del titular con la cámara de frente al sótano (3C11, M3D4)
        "aisladores": ("Aisladores", (-0.3, 0.0), 0.9, Z_ISO0 + 0.1),
        "cimiento": ("Cimiento", (-0.3, 0.0), 0.7, (Z_MAT0 + Z_MAT1) / 2),
        "edificio": ("Edificio", (-0.3, 0.0), 0.8, alto + 0.5),
        "foso": ("Foso perimetral", (-0.3, wb / 2 + GAP / 2), 0.7, -1.5),
        "sotano": ("Sótano", (-1.5, -S), 0.5, Z_MAT1 + 1.0),
        "acera": ("Acera", (-2.0, vp + 3.0), 0.4, 0.15),
    }
    # `lev` va sobre el suelo que ya incluye la tapa del bloque (`_alturas`: D sobre el mundo), así que es z (la altura
    # sobre la rasante, negativa en el sótano); antes sumaba D otra vez y todo quedaba 8 m arriba (3C11)
    r["_lugares"] = {}
    for i, (nombre, (u, v), peso, z) in lug.items():
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso,
                            "lev": round(z * k, 2)}
    return r


def centro(pz, G):
    """El centro del bloque (el corte queda en u = 0; el bloque va de U0 a 0)."""
    a = math.radians(pz.get("rumbo", 0))
    um = float(getattr(getattr(G, "S", None), "unidad_m", 1.0) or 1.0) if G is not None else 1.0
    d = U0 / 2 * pz.get("tamano", 1) / um
    return pz["x"] + d * math.cos(a), pz["y"] + d * math.sin(a)


def huella_m(pz):
    """Medio largo (a lo largo de la fachada), medio ancho (m) y el rumbo en radianes."""
    k = pz.get("tamano", 1)
    _, _, vh = medidas(int(pz.get("aisladores", 6)))
    return vh * k, -U0 / 2 * k, math.radians(pz.get("rumbo", 0))
