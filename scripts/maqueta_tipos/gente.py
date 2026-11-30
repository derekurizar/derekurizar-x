"""Evento «gente»: lo que hace el pueblo de 100 (pieza pueblo) mientras la voz cuenta.

  marcar     `cuantos` dan un paso al frente y se encienden en `tono` (con `dentro: true`, entre las ya encendidas: «de
             esos X, Y…»); el número es el de la cifra verificada, redondeado de cada 100 por video3d.py
  repartir   el pueblo se reparte en barrios: `grupos` ["42:acento", "30:crema", …] que suman `n`
  salen      se van caminando hasta que solo `quedan` (el embudo); `hacia` este u oeste
  entran     llegan `cuantos` caminando desde un lado (nacen, regresan); `escala` < 1: más chicos
  ordenar    se acomodan en filas, de arriba abajo: `grupos` ["6:gris", "14:gris", …, "33:acento"] (la pirámide de edades)
  filas      diez filas de diez y detrás de cada fila su montón (`montones`: diez números, p. ej. el ingreso de cada décimo)
  tu         la cámara busca a una persona: «tú» se enciende en crema y las demás se apagan
  volver     todos de vuelta a la cuadrícula, sin marca

Resuelto: {pieza, accion, cuantos, tono, dentro, grupos: [[n, tono]], quedan, hacia, escala, montones}."""

TONOS = ("acento", "crema", "gris", "tenue")


def _pieza(e, X, que):
    pz = X.por_id.get(e["pieza"]) or next((p for p in X.piezas if p["id"] == e["pieza"]), None)
    if not pz or pz.get("tipo") != "pueblo":
        raise X.m3.Falla("M3D2", "%s: «%s» no es una pieza pueblo" % (que, e["pieza"]))
    return pz


def _grupos(e, X, que, total=None):
    out = []
    for g in e.get("grupos") or []:
        n, _, tono = str(g).partition(":")
        tono = tono or "gris"
        if not n.strip().isdigit() or tono not in TONOS:
            raise X.m3.Falla("M3D2", "%s: cada grupo es \"N:tono\" (tono: %s); vale «%s»" % (que, ", ".join(TONOS), g))
        out.append([int(n), tono])
    if not out:
        raise X.m3.Falla("M3D2", "%s: %s lleva `grupos` [\"N:tono\", …]" % (que, e["accion"]))
    if total is not None and sum(n for n, _ in out) != total:
        raise X.m3.Falla("M3D2", "%s: los `grupos` suman %d y el pueblo tiene %d: el reparto suma el pueblo entero" % (que, sum(n for n, _ in out), total))
    return out


def resolver(e, X, que):
    pz = _pieza(e, X, que)
    a, n = e["accion"], pz["n"]
    r = {"pieza": e["pieza"], "accion": a, "tono": e["tono"], "dentro": e["dentro"], "hacia": e["hacia"], "escala": e["escala"]}
    if a == "marcar":
        if e.get("cuantos") is None or not (0 <= e["cuantos"] <= n):
            raise X.m3.Falla("M3D2", "%s: marcar lleva `cuantos` (0–%d)" % (que, n))
        r["cuantos"] = e["cuantos"]
        r["paso"] = e["paso_m"] / (getattr(X.S, "unidad_m", 1.0) or 1.0) if e.get("paso_m") is not None else None
    elif a == "repartir":
        r["grupos"] = _grupos(e, X, que, n)
    elif a == "ordenar":
        r["grupos"] = _grupos(e, X, que, n)
    elif a == "salen":
        if e.get("quedan") is None or not (0 <= e["quedan"] <= n):
            raise X.m3.Falla("M3D2", "%s: salen lleva `quedan` (0–%d): cuántas siguen en la plaza al terminar" % (que, n))
        r["quedan"] = e["quedan"]
    elif a == "entran":
        if not e.get("cuantos") or e["cuantos"] > pz["capacidad"] - n:
            raise X.m3.Falla("M3D2", "%s: entran lleva `cuantos` (1–%d: sube `entran_max` en la pieza)" % (que, pz["capacidad"] - n))
        r["cuantos"] = e["cuantos"]
    elif a == "filas":
        if n != 100:
            raise X.m3.Falla("M3D2", "%s: filas es para un pueblo de 100 (diez filas de diez)" % que)
        m = [float(x) for x in (e.get("montones") or [])]
        if len(m) != 10 or any(x < 0 for x in m) or not sum(m):
            raise X.m3.Falla("M3D2", "%s: filas lleva `montones`: diez números ≥ 0 (lo de cada décimo, del que menos al que más)" % que)
        r["montones"] = [round(x / max(m), 4) for x in m]
    return r


def puntos(e, u, G):
    pz = G["por_id"][e["pieza"]]
    return [(pz["x"], pz["y"])]


def origen(e, G):
    pz = G["por_id"][e["pieza"]]
    return (pz["x"], pz["y"])
