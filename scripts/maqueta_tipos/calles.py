"""Pieza «calles»: las calles del mundo por clase (de un set de ciudad o de la receta de un esquema), en metros.
Resuelta: {clases: [...], anchos: [m por clase], calles: [[i_clase, x0, y0, x1, y1, …]], nombres: [...]}.

m503 · PUENTES: los tramos que la capa marca `puente` (bridge de OpenStreetMap) y cruzan un barranco no bajan al fondo: van
por su tablero (maqueta_tipos/_tablero.py). Resuelta, además: `puentes`: [{a, b, ea, eb, za, zb, margen, rampa, lat, claro,
largo, tramos: [[i, s0, s1], …]}] (i: el índice en `calles` de esta pieza). Publica en `_lugares` los lugares del mundo que
caen sobre un tablero, con su `lev` (una marca o la cámara que los nombran miran el tablero, no el fondo del barranco)."""
from maqueta_tipos import _mundo as MU
from maqueta_tipos import _tablero as TB

CLASES = ("autopista", "primaria", "secundaria", "terciaria", "residencial", "peatonal")
ANCHOS = {"autopista": 20.0, "primaria": 14.0, "secundaria": 11.0, "terciaria": 9.0, "residencial": 7.0, "peatonal": 4.0}


def resolver(p, X, que):
    malas = [c for c in p["clases"] if c not in CLASES]
    if malas:
        raise X.m3.Falla("M3D2", "%s: `clases` lleva %s, y van: %s" % (que, ", ".join("«%s»" % c for c in malas), ", ".join(CLASES)))
    usa = [c for c in CLASES if c in p["clases"]]
    calles = [q for q in MU.capa(X, "calles", que)["calles"] if q["clase"] in usa]
    if not calles:
        raise X.m3.Falla("M3D2", "%s: el mundo no tiene calles de las clases %s" % (que, ", ".join(usa)))
    r = {"clases": usa, "anchos": [round(ANCHOS[c] * p["grosor"], 2) for c in usa],
         "calles": [[usa.index(q["clase"])] + MU.plano(q["puntos"]) for q in calles], "nombres": [q.get("nombre", "") for q in calles]}
    pus = TB.de_mundo(X, que)
    if pus:
        # los índices de la capa → los de esta pieza (que solo trae sus clases); un puente sin tramos aquí no se dibuja
        todas = MU.capa(X, "calles", que)["calles"]
        aqui = {id(q): k for k, q in enumerate(calles)}
        mios = []
        for pu in pus:
            tr = [[aqui[id(todas[i])], s0, s1] for i, s0, s1 in pu["tramos"] if id(todas[i]) in aqui]
            if any(id(todas[i]) in aqui for i in pu["miembros"]):
                mios.append(dict({k: v for k, v in pu.items() if k != "miembros"}, tramos=tr))
        if mios:
            r["puentes"] = mios
            S = X.S
            lg = TB.lugares_en(mios, S.lugares, S.lugar_xy, getattr(S, "suelo_base", S.suelo), max(r["anchos"]) / 2 + TB.GEMELOS / 2, S.dentro)
            if lg:
                r["_lugares"] = lg
    return r


def elemento(pz, x, y):
    """La calle más cercana a (x, y): su índice en pz["calles"] (la resalta `resaltar` con `elemento`)."""
    return min(range(len(pz["calles"])), key=lambda i: MU.dist_linea(x, y, MU.pares(pz["calles"][i], 1)))


def centro(pz, G):
    return MU.caja_de(G["R"])
