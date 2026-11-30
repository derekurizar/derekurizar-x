"""Evento «cortarcarga»: sobre una pieza `circuitosciudad`, la protección abre circuitos por ETAPAS (en cada una, un
chispazo en su interruptor del patio y su sector se apaga: ventanas, farolas y semáforos); los esenciales quedan
encendidos. Con `todo`, el colapso: la subestación y todo lo que queda se apaga (los esenciales, según `esenciales`). Con
`modo: reconectar`, el inverso: la subestación, los esenciales y después los circuitos, de a uno o por `etapas`.

Un esquema GENÉRICO (licencia gráfica, sin afirmar la estructura real de ningún esquema de desconexión): qué circuito cae
en qué etapa sale de los que la pieza marcó `en` (repartidos), en un orden que salta lo más lejos posible. El plan entero
se calcula aquí, una vez, y viaja resuelto (cortarcarga.js no repite la cuenta):
  grupos de la pieza: 0 = subestación, 1…N = circuitos, N+1… = esenciales (los de ctx.circuitos[id].apagar(g, k)).
  base:  los grupos ya apagados al empezar (etapas anteriores a `desde_etapa`; en reconectar, lo que dejó a oscuras el
         cortarcarga anterior sobre la misma pieza, o todo/los del esquema si no hubo).
  pasos: [{f, g: [grupos], k: abre|cierra|colapso}] (f: fracción de `dur` en que empieza el paso).
  hasta: el segundo en que un `reconectar` posterior toma el mando (el corte deja de pintarse); null = nunca.
Resuelto: {pieza, x, y, rumbo, tamano, k, n, nint, sect, ess, modo, todo, esenciales, base, pasos, hasta, semilla}."""
import math

GOLD = 0.6180339887
DUR_PASO = 0.85          # s: chispazo + parpadeo hasta quedar apagado (lo mismo que cortarcarga.js)


def _orden(idx, sem):
    """Los circuitos del esquema en el orden en que caen: saltando lo más lejos posible (secuencia áurea) y girada por semilla."""
    m = len(idx)
    if m <= 1:
        return list(idx)
    gir = int(sem) % m
    clave = sorted(range(m), key=lambda j: ((j * GOLD) % 1.0, j))
    return [idx[(j + gir) % m] for j in clave]


def resolver(e, X, que):
    pid = e["pieza"]
    pz = X.por_id.get(pid)
    if not pz or pz.get("tipo", "circuitosciudad") != "circuitosciudad" or "sectores" not in pz:
        raise X.m3.Falla("M3D2", "%s: `pieza` tiene que ser una circuitosciudad (el corte abre sus circuitos)" % que)
    um = float(getattr(X.S, "unidad_m", 1.0) or 1.0)
    n = int(pz["circuitos"])
    sect = pz["sectores"]
    ess = pz.get("esenciales_pos") or []
    modo = e.get("modo", "cortar")
    todo = bool(e.get("todo", False))
    esen = e.get("esenciales", "quedan")
    etapas, desde = int(e.get("etapas", 1)), int(e.get("desde_etapa", 1))
    sem = int(e.get("semilla", pz.get("semilla", 1)))
    en = [i for i, s in enumerate(sect) if s.get("en")]
    orden = _orden(en, sem)
    total = int(e.get("de") or (desde + etapas - 1))
    if total < desde + etapas - 1:
        X.avisos.append("%s: `de` (%d) es menor que la última etapa (%d): se usa %d" % (que, total, desde + etapas - 1, desde + etapas - 1))
        total = desde + etapas - 1
    m = len(orden)
    etapa = {orden[j] + 1: (j * total) // m + 1 for j in range(m)} if m else {}
    pasos, base = [], []
    ess_g = [n + 1 + k for k in range(len(ess))]
    if modo == "cortar":
        base = sorted(g for g, s in etapa.items() if s < desde)
        if todo:
            resto = [0] + [g for g in range(1, n + 1) if g not in base] + (ess_g if esen == "apagan" else [])
            pasos.append({"f": 0.0, "g": resto, "k": "colapso"})
        else:
            if not m:
                X.avisos.append("%s: la pieza «%s» no tiene circuitos en el esquema (`en_esquema` 0): no se apaga nada" % (que, pid))
            elif m < total:
                X.avisos.append("%s: %d circuitos en el esquema para %d etapas: hay etapas que no apagan ningún sector "
                                "(sube `circuitos` o `en_esquema` de la pieza)" % (que, m, total))
            if esen == "apagan":
                X.avisos.append("%s: `esenciales: apagan` solo vale con `todo` o al reconectar: en las etapas los esenciales quedan fuera" % que)
            for s in range(desde, desde + etapas):
                gs = sorted(g for g, k in etapa.items() if k == s)
                pasos.append({"f": round((s - desde) / etapas, 4), "g": gs, "k": "abre"})
    else:
        # lo oscuro al empezar lo pone cerrar() (el corte anterior); sin corte anterior, esto
        base = ([0] + list(range(1, n + 1)) + (ess_g if esen == "apagan" else [])) if todo else [g for g in etapa]
    r = {"pieza": pid, "x": pz["x"], "y": pz["y"], "rumbo": float(pz["rumbo"]), "tamano": float(pz["tamano"]),
         "k": float(pz["tamano"]) / um, "n": n, "nint": n + len(ess),
         "sect": [[s["u"], s["v"], s["a"], s["d"]] for s in sect], "ess": [[q["u"], q["v"]] for q in ess],
         "modo": modo, "todo": todo, "esenciales": esen, "etapas": etapas, "desde_etapa": desde, "de": total,
         "orden": [g + 1 for g in orden], "base": sorted(set(base)), "pasos": pasos, "hasta": None, "semilla": sem}
    if modo == "reconectar":
        r["pasos"] = _reconectar(r)
    return r


def _reconectar(e):
    """Los pasos del regreso sobre lo que está a oscuras (`base`): la subestación, los esenciales y luego los circuitos."""
    n, D, pasos = e["n"], set(e["base"]), []
    if 0 in D:
        pasos.append({"f": 0.02, "g": [0], "k": "cierra"})
    es = sorted(g for g in D if g > n)
    if es:
        pasos.append({"f": 0.14 if pasos else 0.02, "g": es, "k": "cierra"})
    cs = [g for g in reversed(e["orden"]) if g in D] + sorted(g for g in D if 1 <= g <= n and g not in e["orden"])
    if cs:
        f0 = 0.3 if pasos else 0.02
        k = len(cs) if e["etapas"] <= 1 else min(e["etapas"], len(cs))
        for j in range(k):
            gs = cs[(j * len(cs)) // k:((j + 1) * len(cs)) // k]
            f = f0 + (0.9 - f0) * j / (k - 1) if k > 1 else f0
            pasos.append({"f": round(f, 4), "g": gs, "k": "cierra"})
    return pasos


def _oscuro(e, t):
    """Los grupos apagados por un corte en el segundo t (binario, al final de cada paso)."""
    D = set(e["base"])
    for p in e["pasos"]:
        if t >= float(e["t"]) + p["f"] * float(e["dur"]) + DUR_PASO * 0.5:
            D |= set(p["g"])
    return D


def cerrar(lista, X):
    """Por pieza y en orden de t: un `reconectar` parte de lo que dejó a oscuras el corte anterior y lo releva."""
    por = {}
    for e in sorted(lista, key=lambda e: float(e["t"])):
        por.setdefault(e["pieza"], []).append(e)
    for pid, evs in por.items():
        cortes = []
        for e in evs:
            if e["modo"] == "cortar":
                cortes.append(e)
                continue
            if cortes:
                D = set()
                for c in cortes:
                    if c["hasta"] is None:
                        D |= _oscuro(c, float(e["t"]))
                        c["hasta"] = float(e["t"])
                if D:
                    e["base"] = sorted(D)
                    e["pasos"] = _reconectar(e)
                else:
                    X.avisos.append("cortarcarga en t=%.2f sobre «%s»: reconectar, pero el corte anterior aún no apagó nada" % (float(e["t"]), pid))


def _mundo(e, u, v):
    a = math.radians(e["rumbo"])
    ux, uy = math.cos(a), math.sin(a)
    return e["x"] + (u * ux - v * uy) * e["k"], e["y"] + (u * uy + v * ux) * e["k"]


def _donde(e, g):
    n = e["n"]
    if g == 0:
        return _mundo(e, 0, 0)
    if g <= n:
        s = e["sect"][g - 1]
        return _mundo(e, s[0], s[1])
    q = e["ess"][g - n - 1] if g - n - 1 < len(e["ess"]) else [0, 0]
    return _mundo(e, q[0], q[1])


def puntos(e, u, G):
    """Dónde pasa: el patio (los interruptores) y los sectores del paso en curso."""
    act = None
    for p in e["pasos"]:
        if p["f"] <= u + 1e-9:
            act = p
    pts = [_mundo(e, 14, 0)]
    if act:
        pts += [_donde(e, g) for g in act["g"] if g != 0]
    return pts


def origen(e, G):
    return _mundo(e, 14, 0)
