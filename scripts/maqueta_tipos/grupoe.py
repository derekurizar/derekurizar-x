"""Pieza «grupoe»: el escenario de un GRUPO E genérico de las tierras bajas mayas (esquema, nombres genéricos; ninguna
medida afirmada salvo la plataforma de ≈ 5 m sobre la plaza). Centrada en `lugar` (el centro de la plaza) y orientada por
`rumbo` (u: hacia el ORIENTE del conjunto, de la pirámide a la plataforma; v: hacia su NORTE). Metros × `tamano` en planta;
las alturas no escalan (la plataforma queda a 5 m).

La geometría (la misma de video/maqueta/piezas/grupoe.js, constantes con el mismo nombre):
- PIRÁMIDE al poniente (u = UP): radial, NCP cuerpos escalonados de DZP m, medio lado de la base B_j = (BP0 − PASO_P·j) y de
  su tope B_j − TALUD_P; una escalinata remetida por lado.
- PLAZA: el rectángulo PLAZA_U × PLAZA_V, HPZ m sobre el suelo.
- PLATAFORMA al oriente (u = UPL): alargada de norte a sur, HPL = 5 m; tres templos encima (norte, central, sur) en
  v = +VT, 0, −VT, que suben con la fase «templos».

Publica:
- `_lugares` (también «<id>.<lugar>», con `lev` en unidades de la escena): piramide, cima, plaza, plataforma, templo-norte,
  templo-central, templo-sur, esquina-norte y esquina-sur (las esquinas exteriores del extremo norte y sur de la plataforma,
  donde terminan las líneas de solsticio de la lectura clásica), estela, y horizonte-norte, horizonte-centro y
  horizonte-sur: la prolongación de cima → esquina-norte, cima → templo-central y cima → esquina-sur hasta DH m de la
  cima, a la altura del dosel (esquemático, sin grados).
- `_alturas`: la piedra (malla de hS sobre la huella del conjunto): marcas, cámara y anclas la pisan.
Resuelta: {x, y, rumbo, tamano, selva, densidad_selva, epoca, templos, t0_fases, semilla, contraste} y `desgaste` si viene."""
import math

from maqueta_tipos import _relieve as RL

UP = -40.0          # el centro de la pirámide (m × tamano, en u)
NCP = 4             # cuerpos de la pirámide
DZP = 2.75          # alto de cada cuerpo (m): la cima a 11 m (genérico)
BP0 = 15.0          # medio lado de la base (m × tamano)
PASO_P = 2.6        # lo que se encoge el medio lado de un cuerpo al siguiente
TALUD_P = 1.4       # lo que entra el talud de cada cuerpo
UPL = 36.0          # el centro de la plataforma (u)
BWL, TWL = 11.0, 8.5     # medio ancho de la plataforma abajo / arriba (u)
BLL, TLL = 44.0, 41.5    # medio largo abajo / arriba (v)
HPL = 5.0           # la plataforma sobre la plaza (≈ 5 m, la única medida con fuente)
HPZ = 0.25          # la plaza sobre el suelo
PLAZA_U = (-62.0, 52.0)
PLAZA_V = 50.0
VT = 30.0           # los templos del norte y del sur (v = ±VT)
DH = 430.0          # el horizonte: distancia desde la cima (m × tamano)
DOSEL = 21.0        # altura media del dosel (m)


def cuerpos(T):
    """La pirámide: [(medio lado abajo, medio lado arriba, z0, z1)]."""
    out = []
    for j in range(NCP):
        b = (BP0 - PASO_P * j) * T
        out.append((b, b - TALUD_P * T, DZP * j, DZP * (j + 1)))
    return out


def hS(T, u, v):
    """La piedra (m sobre el suelo) en (u, v), sin los templos (dependen de la fase)."""
    z = 0.0
    if PLAZA_U[0] * T <= u <= PLAZA_U[1] * T and abs(v) <= PLAZA_V * T:
        z = HPZ
    for (b, t, z0, z1) in cuerpos(T):
        d = max(abs(u - UP * T), abs(v))
        if d <= t:
            z = max(z, z1)
        elif d <= b:
            z = max(z, z1 - (z1 - z0) * (d - t) / max(1e-6, b - t))
    du, dv = abs(u - UPL * T), abs(v)
    fu = max(0.0, du - TWL * T) / max(1e-6, (BWL - TWL) * T)
    fv = max(0.0, dv - TLL * T) / max(1e-6, (BLL - TLL) * T)
    f = max(fu, fv)
    if f <= 1.0:
        z = max(z, HPZ + (HPL - HPZ) * (1.0 - f) if f > 0 else HPL)
    return z


def _mundo(r, k):
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    return lambda u, v: (r["x"] + (u * ux - v * uy) * k, r["y"] + (u * uy + v * ux) * k)


def resolver(p, X, que):
    l = X.lugar(p["lugar"], que + " → lugar")
    epoca = p.get("epoca", "preclasico")
    tem = p.get("templos")
    if tem is None:
        tem = 1.0 if epoca == "clasico" else 0.0
    r = {"x": round(l["x"], 2), "y": round(l["y"], 2), "rumbo": float(p.get("rumbo", 0)), "tamano": float(p.get("tamano", 1)),
         "selva": bool(p.get("selva", True)), "densidad_selva": float(p.get("densidad_selva", 0.9)), "epoca": epoca,
         "templos": float(tem), "semilla": int(p.get("semilla", 1)), "t0_fases": {}}
    if p.get("desgaste") is not None:
        r["desgaste"] = max(0.0, min(1.0, float(p["desgaste"])))
    r["contraste"] = max(0.0, min(1.0, float(p.get("contraste", 0) or 0)))
    r["usa"] = ["guacamaya", "pavo_ocelado"] if r["selva"] else []
    S = X.S
    um = float(getattr(S, "unidad_m", 1.0) or 1.0)
    k = 1.0 / um
    T = r["tamano"]
    mundo = _mundo(r, k)
    suelo = getattr(S, "suelo_base", S.suelo)
    base0 = suelo(r["x"], r["y"])

    # el relieve: la piedra sobre la huella girada del conjunto
    u0, u1, v1 = (UP - BP0 - 3) * T, (UPL + BWL + 3) * T, (BLL + 3) * T
    u0, u1 = min(u0, PLAZA_U[0] * T), max(u1, PLAZA_U[1] * T)
    v1 = max(v1, PLAZA_V * T)
    esq = [mundo(su, sv) for su, sv in ((u0, -v1), (u1, -v1), (u1, v1), (u0, v1))]
    xs, ys = [q[0] for q in esq], [q[1] for q in esq]
    caja = [min(xs), min(ys), max(xs), max(ys)]
    paso = max(1.5, math.sqrt((caja[2] - caja[0]) * (caja[3] - caja[1]) * um * um / 16000.0)) / um
    nx, ny = int(math.ceil((caja[2] - caja[0]) / paso)) + 1, int(math.ceil((caja[3] - caja[1]) / paso)) + 1
    a = math.radians(r["rumbo"])
    ux, uy = math.cos(a), math.sin(a)

    def f(x, y):
        dx, dy = (x - r["x"]) * um, (y - r["y"]) * um
        u, v = dx * ux + dy * uy, -dx * uy + dy * ux
        return base0 - suelo(x, y) + hS(T, u, v) / um

    r["_alturas"] = [RL.malla(caja, nx, ny, f, [c for q in esq for c in q])]

    # los lugares (con lev: la altura sobre el suelo del mundo, en unidades de la escena)
    HP = NCP * DZP
    cima = (UP * T, 0.0)
    eN, eS, tC = (UPL * T + TWL * T, TLL * T), (UPL * T + TWL * T, -TLL * T), (UPL * T, 0.0)

    def lejos(q):
        du, dv = q[0] - cima[0], q[1] - cima[1]
        n = math.hypot(du, dv) or 1.0
        return (cima[0] + du / n * DH * T, cima[1] + dv / n * DH * T)

    hN, hC, hSu = lejos(eN), lejos(tC), lejos(eS)
    alto_h = DOSEL if r["selva"] else 0.5
    L = (("piramide", "Pirámide", UP * T, 0.0, HP * 0.5, 0.8),
         ("cima", "Cima", cima[0], cima[1], HP, 0.9),
         ("plaza", "Plaza", 0.0, 0.0, HPZ, 0.6),
         ("estela", "Estela", (UP + BP0 + 4.5) * T, 0.0, HPZ, 0.4),
         ("plataforma", "Plataforma", UPL * T, 0.0, HPL, 0.8),
         ("templo-norte", "Templo del norte", UPL * T, VT * T, HPL, 0.7),
         ("templo-central", "Templo central", UPL * T, 0.0, HPL, 0.7),
         ("templo-sur", "Templo del sur", UPL * T, -VT * T, HPL, 0.7),
         ("esquina-norte", "Esquina norte", eN[0], eN[1], HPL, 0.5),
         ("esquina-sur", "Esquina sur", eS[0], eS[1], HPL, 0.5),
         ("horizonte-norte", "Horizonte norte", hN[0], hN[1], alto_h, 0.5),
         ("horizonte-centro", "Horizonte centro", hC[0], hC[1], alto_h, 0.5),
         ("horizonte-sur", "Horizonte sur", hSu[0], hSu[1], alto_h, 0.5))
    r["_lugares"] = {}
    for i, nombre, u, v, lev, peso in L:
        x, y = mundo(u, v)
        r["_lugares"][i] = {"nombre": nombre, "x": round(x, 2), "y": round(y, 2), "peso": peso, "lev": round(lev / um, 3)}
    return r


def con_eventos(lista, eventos, X):
    """El reloj de la fase «templos» (el primer evento `fase` de cada nombre): antes de él, la pieza no la sube sola."""
    for pz in lista:
        t0 = {}
        for e in eventos:
            if e.get("tipo") == "fase" and e.get("pieza") == pz["id"]:
                n = e.get("nombre")
                t0[n] = min(t0.get(n, 1e9), float(e.get("t", 0)))
        pz["t0_fases"] = t0
    return {}


def centro(pz, G):
    return pz["x"], pz["y"]


def huella_m(pz):
    """Medio largo, medio ancho (m) y el rumbo en radianes."""
    T = pz.get("tamano", 1)
    return (UPL + BWL - (UP - BP0)) * T / 2 + 6, PLAZA_V * T, math.radians(pz.get("rumbo", 0))
