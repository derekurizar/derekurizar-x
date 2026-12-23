"""Evento «carrilreversible»: el paso POR TURNOS al pie de una `laderaacceso`. Un turno por llamada:

  1. CIERRE (t … t + 1.4 s): los agentes salen de la acera o del hombro y corren los conos a una línea que atraviesa los
     carriles del sentido que espera; ese sentido frena ante los conos y su fila se forma sola (un `frenar` a 0 km/h por
     carril del `flujo`, que agrega `cerrar`: modelo de Newell de flujo.py).
  2. ACENTO (t + 1.4 + espera_s): con `sentido` = «subida», las flechas del carril prestado (`carril`, junto al muro)
     giran al sentido que pasa y ese sentido toma el carril: el módulo dibuja los carros que se pasan a él (a la mitad
     del hueco entre dos vehículos del carril vecino, así nadie atraviesa a nadie) en cuanto se cruzaron con el último
     carro del sentido detenido; vuelven a su carril antes de los conos.
  3. CAMBIO DE TURNO (t + dur − 1.2 s): los conos se corren de vuelta, las flechas vuelven a su sentido y la fila
     detenida arranca (un `acelerar` sobre el mismo tramo, que lo suelta).

`sentido` es el que PASA: «subida» = el de los carriles del lado de la ladera (los que se prestan el carril del muro);
«bajada» = el del muro (el sentido propio del carril reversible), que pasa por su carril mientras el otro espera.
Ilustrativo (visual-ladera-h09, h11): nada afirma cuántos carriles tiene la vía, cuál es el reversible, cuánto dura un
turno ni cómo dan el paso los agentes (señas, silbato); los conos y los agentes son genéricos.

Geometría en METROS locales de la pieza (u entra a la ladera, v a lo largo de la vía; laderaacceso.disp). El TRAMO con
el carril prestado va de v = −S a v = +S (S = tramo_m / 2); los conos del sentido de bajada (−v) van en v = S + 1.5 y
los del de subida (+v) en v = −S − 1.5; la fila se detiene antes de ellos (el tramo frenado, 6 m desde 6.5 m antes).

Resuelto: {pieza, flujo, sentido, cierra (signo del sentido detenido), carril, ub (u del carril prestado), ua (u del
carril vecino del sentido que pasa), cerrados [u], abiertos [u], udiv, uR0, uR1, VL, S, t_cierra, t_acento, t_suelta,
espera_s, tramo_m, agentes, personajes, semilla, tamano, cx, cy, _ci (carriles del flujo que se detienen)}."""
import math

from maqueta_tipos import _movimiento as MV
from maqueta_tipos import laderaacceso as LA

PARA = 6.5        # m: la fila se detiene desde aquí antes de los conos
TRAMO_FRENO = 6.0
CONO = 1.5        # m: la línea de conos, fuera del tramo


def _num(v, d):
    try:
        return float(v)
    except (TypeError, ValueError):
        return d


def _geo(pz):
    D = LA.disp(pz.get("alto", 30), pz.get("largo", 120), pz.get("carriles", 3), pz.get("largo_puente_m", 50))
    a = math.radians(pz.get("rumbo", 0))
    return D, math.cos(a), math.sin(a)


def _mundo(pz, fx, fy, k, u, v):
    return pz["x"] + (-u * fx - v * fy) * k, pz["y"] + (-u * fy + v * fx) * k


def resolver(e, X, que):
    pid, fid = e["pieza"], e["flujo"]
    pz = X.por_id.get(pid)
    if not pz or pz.get("tipo") != "laderaacceso":
        raise X.m3.Falla("M3D2", "%s: «%s» no es una pieza laderaacceso de mundo.piezas (el carril reversible es de esa vía)" % (que, pid))
    info = getattr(X, "flujos", {}).get(fid)
    if not info:
        raise X.m3.Falla("M3D2", "%s: `flujo` «%s» no es un flujo resuelto de esta maqueta" % (que, fid))
    if int(pz.get("vehiculos", 0) or 0) > 0:
        X.avisos.append("%s: la pieza «%s» trae su propio tránsito por turnos (vehiculos %s): ponle `vehiculos: 0`, el tránsito lo pone el flujo «%s»"
                        % (que, pid, pz.get("vehiculos"), fid))
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = 1.0 / um
    D, fx, fy = _geo(pz)
    lanes, n, nA = D["lanes"], D["n"], D["nA"]
    sentido = e.get("sentido") or "subida"
    if sentido not in ("subida", "bajada"):
        raise X.m3.Falla("M3D2", "%s: `sentido` «%s» no vale (subida | bajada)" % (que, sentido))
    cierra = -1 if sentido == "subida" else 1           # el sentido que espera: «subida» pasa (+v), el del muro (−v) espera
    # el carril prestado: «reversible» (el del muro) o «carril-N» de los del muro
    carril = str(e.get("carril") or "reversible")
    if carril == "reversible":
        ib = n - 1
    else:
        try:
            ib = int(carril.split("-")[1]) - 1 if carril.startswith("carril-") else -1
        except (ValueError, IndexError):
            ib = -1
        if not (nA <= ib < n):
            raise X.m3.Falla("M3D2", "%s: `carril` «%s» no es un carril del sentido del muro de «%s» (reversible o carril-%d…%d)"
                             % (que, carril, pid, nA + 1, n))
    # el tramo
    VL, VC = D["VL"], D["VC"]
    tramo = _num(e.get("tramo_m"), 60.0)
    S = max(10.0, min(tramo / 2.0, VL - 30.0, VC + 10.0))
    if abs(S - tramo / 2.0) > 0.01:
        X.avisos.append("%s: `tramo_m` %g no cabe en la vía de «%s»: va de %g m" % (que, tramo, pid, 2 * S))
    # el horario del turno
    t0, dur = e["t"], e["dur"]
    espera = max(0.0, min(10.0, _num(e.get("espera_s"), 0.5)))
    t_cierra, t_acento, t_suelta = t0 + 0.4, t0 + 1.4 + espera, t0 + dur - 1.2
    if t_acento + 0.8 > t_suelta - 0.4:
        raise X.m3.Falla("M3D2", "%s: con espera_s %g el turno no cabe en dur %g s: el acento va en t + %.1f s y el cambio de turno en t + dur − 1.2 s; dale dur ≥ %.1f"
                         % (que, espera, dur, 1.4 + espera, 1.4 + espera + 0.8 + 0.4 + 1.2))
    if sentido == "subida" and t_suelta - t_acento < 3.0:
        X.avisos.append("%s: entre el acento (t + %.1f) y el cambio de turno quedan %.1f s: casi ningún carro alcanza a pasar por el carril prestado; alarga `dur`"
                        % (que, 1.4 + espera, t_suelta - t_acento))
    # los carriles del flujo que se detienen (los de la pieza del sentido que espera)
    nombres = info["p"]["carriles"]
    por_nombre = {"%s.carril-%d" % (pid, i + 1): i for i in range(n)}
    por_nombre["%s.reversible" % pid] = n - 1
    ci, ua_ok = [], False
    for j, nom in enumerate(nombres):
        i = por_nombre.get(nom)
        if i is None:
            continue
        if lanes[i][1] == cierra:
            ci.append(j)
        if i == nA - 1:
            ua_ok = True
    if not ci:
        X.avisos.append("%s: el flujo «%s» no corre por ningún carril del sentido que espera (%s): nadie se detiene" % (que, fid, ", ".join(
            "%s.%s" % (pid, ("reversible" if i == n - 1 else "carril-%d" % (i + 1))) for i in range(n) if lanes[i][1] == cierra)))
    if sentido == "subida" and not ua_ok:
        X.avisos.append("%s: el flujo «%s» no corre por «%s.carril-%d» (el vecino del carril prestado): nadie se pasa al carril prestado" % (que, fid, pid, nA))
    udiv = D["uR0"] - LA.LW * nA
    cx, cy = _mundo(pz, fx, fy, k, (udiv + D["uR1"]) / 2 if cierra < 0 else (D["uR0"] + udiv) / 2, 0.0)
    return {"pieza": pid, "flujo": fid, "sentido": sentido, "cierra": cierra, "carril": carril,
            "ub": round(lanes[ib][0], 3), "ua": round(lanes[nA - 1][0], 3),
            "cerrados": [round(u, 3) for u, s in lanes if s == cierra], "abiertos": [round(u, 3) for u, s in lanes if s != cierra],
            "udiv": round(udiv, 3), "uR0": D["uR0"], "uR1": round(D["uR1"], 3), "VL": VL, "S": round(S, 2),
            "t_cierra": round(t_cierra, 3), "t_acento": round(t_acento, 3), "t_suelta": round(t_suelta, 3),
            "espera_s": espera, "tramo_m": round(2 * S, 2), "agentes": int(_num(e.get("agentes"), 2)),
            "personajes": bool(e.get("personajes", True)), "semilla": int(_num(e.get("semilla"), 1)),
            "tamano": float(info["p"].get("tamano", 1) or 1), "vel_kmh": float(info["p"]["vel_kmh"]),
            "cx": round(cx, 3), "cy": round(cy, 3), "_ci": ci}


def cerrar(lista, X):
    """Por cada turno: un `frenar` (0 km/h) por carril del flujo que espera, 6 m que empiezan 6.5 m antes de los conos, y
    un `acelerar` sobre el mismo tramo en el cambio de turno (lo suelta a la velocidad del flujo)."""
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    k = 1.0 / um
    for e in lista:
        info = X.flujos[e["flujo"]]
        pz = X.por_id[e["pieza"]]
        D, fx, fy = _geo(pz)
        VL = D["VL"]
        for j in e["_ci"]:
            cad = info["cads"][j]
            # el borde de la fila (lo más lejos del tramo) en v, del lado de donde vienen
            v_lejos = e["S"] + CONO + PARA + TRAMO_FRENO if e["cierra"] < 0 else -(e["S"] + CONO + PARA + TRAMO_FRENO)
            u = next(uu for uu, s in D["lanes"] if s == e["cierra"])
            x, y = _mundo(pz, fx, fy, k, u, v_lejos)
            s, _ = MV.proyectar(cad, x, y)
            x, y, _, _ = MV.en_cadena(cad, s)
            nom = info["p"]["carriles"][j]
            base = {"flujo": e["flujo"], "_carriles": [j], "carriles": [nom], "largo": round(TRAMO_FRENO * k, 3),
                    "x": round(x, 3), "y": round(y, 3), "_de": "carrilreversible"}
            X.eventos.append(dict(base, tipo="frenar", t=round(e["t_cierra"], 3), dur=1.2, vel_kmh=0.0))
            X.eventos.append(dict(base, tipo="acelerar", t=round(e["t_suelta"] + 0.3, 3), dur=1.5, vel_kmh=float(info["p"]["vel_kmh"])))


def _xy(e, G, u, v):
    pz = G["por_id"][e["pieza"]]
    a = math.radians(pz.get("rumbo", 0))
    k = 1.0 / float(G.get("unidad_m", 1.0) or 1.0) if isinstance(G, dict) else 1.0
    return _mundo(pz, math.cos(a), math.sin(a), k, u, v)


def puntos(e, u, G):
    """La línea de conos al principio; luego el tramo del carril prestado (sus dos extremos y el medio)."""
    S = e["S"]
    vc = (S + CONO) if e["cierra"] < 0 else -(S + CONO)
    if u < 0.2:
        return [_xy(e, G, uu, vc) for uu in e["cerrados"]]
    return [_xy(e, G, e["ub"], -S), (e["cx"], e["cy"]), _xy(e, G, e["ub"], S)]


def origen(e, G):
    return e["cx"], e["cy"]
