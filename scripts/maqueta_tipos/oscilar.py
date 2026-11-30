"""Evento «oscilar»: sobre una pieza `edificiosperiodo`, cuatro acciones que siguen la voz.

- «peso»: las losas de cada edificio (o de uno) bajan como pesos, de arriba abajo, y en su base crece una flecha
  horizontal en el acento de largo proporcional a sus pisos (fuerza = coeficiente × peso; sin número en el 3D).
- «sumar»: a UN edificio le caen pisos nuevos encima (losa en acento y columnas) y su flecha de la base se alarga.
- «periodo»: los tres se mecen en primer modo, cada uno a su ritmo (el de la pieza: h^0.75, la forma de la NSE 3 para
  muros, desacelerado), con una marca en la azotea que destella en cada extremo del vaivén: el bajo rápido, el alto lento.
- «resonancia»: el suelo (bandas en la cara del corte y en la plaza) vibra al ritmo de UN edificio y ese edificio crece
  hasta su vaivén máximo, teñido del acento. Genérico: sin periodo del suelo ni cifra.

El vaivén lo dibuja la pieza (su fase «vaiven», que este evento escribe); lo que el evento agrega (pesos, pisos, marcas,
tinte) repite el mismo desplazamiento con las constantes de video/maqueta/piezas/edificiosperiodo.js.
Resuelto: {pieza, accion, edificio (0–2 | -1 = los tres), amplitud, losas, queda, x, y, rumbo, tamano, k, alturas,
pisos, resuena, vd, vdur, np}."""
import math

from maqueta_tipos import edificiosperiodo as EP

ACCIONES = ("peso", "sumar", "periodo", "resonancia")
UNO = ("sumar", "resonancia")      # acciones que necesitan UN edificio


def _num(v, d):
    try:
        return float(v)
    except (TypeError, ValueError):
        return d


def resolver(e, X, que):
    pid = e.get("pieza")
    pz = X.por_id.get(pid)
    if not pz:
        raise X.m3.Falla("M3D2", "%s: la pieza «%s» no está en mundo.piezas (oscilar mueve esa edificiosperiodo)" % (que, pid))
    if pz.get("tipo") not in (None, "edificiosperiodo"):
        raise X.m3.Falla("M3D2", "%s: «%s» es %s; oscilar necesita una edificiosperiodo" % (que, pid, pz.get("tipo")))
    acc = str(e.get("accion") or "").strip().lower()
    if acc not in ACCIONES:
        raise X.m3.Falla("M3D2", "%s: accion = «%s»: va peso, sumar, periodo o resonancia" % (que, acc))
    ed = e.get("edificio")
    if ed in (None, ""):
        ed = "alto" if acc in UNO else None
    if ed is not None and ed not in EP.NOMBRES:
        raise X.m3.Falla("M3D2", "%s: edificio = «%s»: va bajo, medio o alto" % (que, ed))
    bi = EP.NOMBRES.index(ed) if ed else -1
    np_ = 0
    for p in getattr(X, "piezas", []) or []:
        if p.get("id") == pid:
            break
        if p.get("tipo") == "edificiosperiodo":
            np_ += 1
    res = pz.get("resuena", -1)
    if isinstance(res, str):
        res = EP.NOMBRES.index(res) if res in EP.NOMBRES else -1
    res = int(res if res is not None else -1)
    if acc == "resonancia" and res >= 0 and res != bi:
        X.avisos.append("%s: la pieza «%s» resuena con otro edificio: el vaivén grande queda en ese; pon resuena = «%s»"
                        % (que, pid, ed))
    if acc == "peso" and pz.get("fuerza_desde") is not None:
        X.avisos.append("%s: «%s» ya cuenta la fuerza sola (fuerza_desde): las flechas saldrían dos veces" % (que, pid))
    if acc in ("periodo", "resonancia") and pz.get("vaiven_desde") is not None:
        X.avisos.append("%s: «%s» ya se mece sola (vaiven_desde): quítaselo y deja que el evento ponga el vaivén" % (que, pid))
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    tam = _num(pz.get("tamano"), 1.0)
    alturas = pz.get("alturas") or [EP.DEFECTO[n] for n in EP.NOMBRES]
    pisos = pz.get("pisos") or [max(2, int(round(h / EP.ALTO_PISO))) for h in alturas]
    queda = e.get("queda")
    if queda is None:
        queda = acc in ("peso", "sumar")
    return {"pieza": pid, "accion": acc, "edificio": bi,
            "amplitud": max(0.0, min(1.0, _num(e.get("amplitud"), 0.6))),
            "losas": max(1, min(8, int(_num(e.get("losas"), 3)))), "queda": bool(queda),
            "x": float(pz["x"]), "y": float(pz["y"]), "rumbo": float(pz.get("rumbo", 0) or 0),
            "tamano": tam, "k": tam / um, "alturas": [float(h) for h in alturas], "pisos": [int(n) for n in pisos],
            "resuena": res, "vd": None if pz.get("vaiven_desde") is None else float(pz["vaiven_desde"]),
            "vdur": float(pz.get("vaiven_dur") or 0), "np": np_}


def _mundo(e, u, v):
    r = math.radians(e["rumbo"])
    ux, uy, k = math.cos(r), math.sin(r), e["k"]
    return (e["x"] + (u * ux - v * uy) * k, e["y"] + (u * uy + v * ux) * k)


def puntos(e, u, G):
    """Dónde pasa: el pie de cada edificio que actúa (y su azotea) y, en resonancia, la cara del corte bajo él."""
    bs = [e["edificio"]] if e.get("edificio", -1) >= 0 else [0, 1, 2]
    out = []
    for b in bs:
        out.append(_mundo(e, EP.BU1, EP.CB[b]))
        if e.get("accion") == "resonancia":
            out.append(_mundo(e, EP.U1, EP.CB[b]))
    return out


def origen(e, G):
    b = e["edificio"] if e.get("edificio", -1) >= 0 else 1
    return _mundo(e, EP.BU1, EP.CB[b])
