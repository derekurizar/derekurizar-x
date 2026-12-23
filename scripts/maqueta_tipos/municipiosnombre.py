"""Pieza «municipiosnombre»: los 340 municipios del país como puntos de luz, uno por cabecera, agrupados por su NOMBRE
(los de santo, por prefijo San / Santa / Santo / Santiago, y los nombres que se repiten en dos departamentos).

De dónde sale cada cosa:
- La lista y los códigos: `lista` (la del INE, [{codigo, nombre}]: el departamento son los dos primeros dígitos del
  código, 01–22 = GT01–GT22). Con ella, los grupos y los pares salen de esos nombres y cada municipio se publica como
  «<pieza>.<codigo>». Sin ella (la maqueta mínima), de los nombres de la capa de divisiones (geoBoundaries) y se publica
  «<pieza>.<id geoBoundaries>» con un aviso: las cuentas de geoBoundaries NO son las del INE.
- El punto: la cabecera de la capa de lugares del set (OSM) si hay un lugar con su nombre a ≤ 25 km del municipio; si no,
  el punto interior del municipio (`rotulo` de divisiones). `lon`/`lat` en la lista mandan sobre ambos.
- `cuentas` (opcional): lo que la voz dice ({santo: 133, San: 98, Santa: 29, repetidos: 7, repetidos_santo: 4}); si lo
  que la lista da no coincide, FALLA (lo encendido es lo de la lista, nunca al azar).

Resuelta: {grupo, puntos: [[x, y, clase, par, miembro, id]], pares: [[i, j, santo(, elegido)]], pares_solo, cuentas, encender, separar_prefijo,
pares_k, tamano_punto, _lugares}. clase: 0 sin santo · 1 San · 2 Santa · 3 Santo · 4 Santiago."""
import difflib
import math
import os
import unicodedata

PREFIJOS = {"san": 1, "santa": 2, "santo": 3, "santiago": 4}
NOMBRE_PREF = {1: "San", 2: "Santa", 3: "Santo", 4: "Santiago"}
_CACHE = {}


def norm(s):
    s = unicodedata.normalize("NFD", str(s)).encode("ascii", "ignore").decode().lower()
    return " ".join(s.replace("-", " ").replace(".", " ").split())


def clase_de(nombre):
    w = norm(nombre).split()
    return PREFIJOS.get(w[0], 0) if w else 0


def capa(X, que):
    ruta = os.path.join(getattr(X.S, "dir", ""), "divisiones.json")
    if not os.path.isfile(ruta):
        raise X.m3.Falla("M3D2", "%s: el set «%s» no trae la capa de divisiones (python3 scripts/build_set3d.py %s --capa divisiones)" % (que, X.S.id, X.S.id))
    k = (ruta, os.path.getmtime(ruta))
    if k not in _CACHE:
        _CACHE.clear()
        _CACHE[k] = X.m3.cargar_json(ruta)
    return _CACHE[k]


def _cabecera(X, nombre, rx, ry):
    """El lugar del set con el nombre del municipio, a ≤ 25 km de su punto interior (o None)."""
    n, mejor = norm(nombre), None
    for l in (X.S.lugares or {}).values():
        if norm(l.get("nombre", "")) != n:
            continue
        x, y = X.S.xy(l["lon"], l["lat"])
        d = math.hypot(x - rx, y - ry)
        if d <= 25 and (mejor is None or d < mejor[2]):
            mejor = (x, y, d)
    return mejor


def _en_divisiones(D, depto, nombre, geo):
    ms = D["municipios"]
    if geo:
        return next((m for m in ms if m["id"].lower() == str(geo).lower()), None)
    cand = [m for m in ms if m["depto"] == depto]
    n = norm(nombre)
    for m in cand:
        if norm(m["nombre"]) == n:
            return m
    cerca = difflib.get_close_matches(n, [norm(m["nombre"]) for m in cand], n=1, cutoff=0.82)
    return next((m for m in cand if norm(m["nombre"]) == cerca[0]), None) if cerca else None


def miembro(grupo, clase, par, par_santo):
    if grupo == "santo":
        return clase > 0
    if grupo.startswith("prefijo:"):
        return NOMBRE_PREF.get(clase) == grupo.split(":", 1)[1]
    if grupo == "repetidos":
        return par >= 0
    if grupo == "repetidos_santo":
        return par >= 0 and par_santo
    return False


def resolver(p, X, que):
    D = capa(X, que)
    lista = p.get("lista") or []
    filas = []   # (id publicado, nombre, depto, geo-municipio, lon, lat)
    if lista:
        faltan = []
        for o in lista:
            cod = str(o["codigo"]).strip()
            dep = "GT%s" % cod[:2] if cod[:2].isdigit() else str(o.get("departamento") or "").upper()
            m = _en_divisiones(D, dep, o["nombre"], o.get("geo"))
            if m is None and not (o.get("lon") is not None and o.get("lat") is not None):
                faltan.append("%s %s" % (cod, o["nombre"]))
            filas.append((cod, o["nombre"], dep, m, o.get("lon"), o.get("lat")))
        if faltan:
            raise X.m3.Falla("M3D2", "%s: %d municipios de `lista` no están en la capa de divisiones (%s%s): dales `geo` (id de geoBoundaries) o `lon`/`lat`"
                             % (que, len(faltan), ", ".join(faltan[:6]), "…" if len(faltan) > 6 else ""))
        ids = [f[0] for f in filas]
        if len(set(ids)) != len(ids):
            raise X.m3.Falla("M3D2", "%s: `lista` repite códigos" % que)
    else:
        for m in D["municipios"]:
            filas.append((m["id"].lower(), m["nombre"], m["depto"], m, None, None))
        X.avisos.append("%s: sin `lista` del INE los grupos salen de los nombres de geoBoundaries (no son las cuentas del INE)" % que)
    # los pares: un mismo nombre en dos (o más) departamentos
    por_nombre = {}
    for i, f in enumerate(filas):
        por_nombre.setdefault(norm(f[1]), []).append(i)
    pares, par_de = [], [-1] * len(filas)
    for n, idx in sorted(por_nombre.items()):
        deps = {filas[i][2] for i in idx}
        if len(idx) < 2 or len(deps) < 2:
            continue
        k = len(pares)
        santo = clase_de(filas[idx[0]][1]) > 0
        for a, b in zip(idx, idx[1:]):
            pares.append([a, b, 1 if santo else 0, k])
        for i in idx:
            par_de[i] = k
    n_pares = len({q[3] for q in pares})
    n_pares_santo = len({q[3] for q in pares if q[2]})
    grupo = p.get("grupo", "santo")
    puntos, lug = [], {}
    sinc = 0
    cuentas = {"municipios": len(filas), "santo": 0, "San": 0, "Santa": 0, "Santo": 0, "Santiago": 0,
               "repetidos": n_pares, "repetidos_santo": n_pares_santo}
    santo_par = {q[3]: q[2] for q in pares}
    for i, (pid, nombre, dep, m, lon, lat) in enumerate(filas):
        c = clase_de(nombre)
        if c:
            cuentas["santo"] += 1
            cuentas[NOMBRE_PREF[c]] += 1
        if lon is not None and lat is not None:
            x, y = X.S.xy(float(lon), float(lat))
        else:
            rx, ry = X.S.xy(m["rotulo"][0], m["rotulo"][1])
            cab = _cabecera(X, nombre, rx, ry)
            if cab:
                x, y = cab[0], cab[1]
            else:
                x, y = rx, ry
                sinc += 1
        par = par_de[i]
        mb = miembro(grupo, c, par, bool(santo_par.get(par, 0)))
        puntos.append([round(x, 2), round(y, 2), c, par, 1 if mb else 0, pid])
        lug[pid] = {"x": round(x, 2), "y": round(y, 2), "nombre": nombre, "peso": 1}
    if sinc:
        X.avisos.append("%s: %d de %d municipios sin cabecera en la capa de lugares: van en su punto interior" % (que, sinc, len(filas)))
    esperado = p.get("cuentas") or {}
    mal = ["%s: la lista da %s y se esperaba %s" % (k, cuentas.get(k), int(v)) for k, v in esperado.items() if cuentas.get(k) != int(v)]
    if mal:
        raise X.m3.Falla("M3D2", "%s: las cuentas no coinciden con lo que dice la voz (%s)" % (que, "; ".join(mal)))
    # pares_solo: solo los pares de esos nombres se dibujan (los demás ni arco ni acento)
    solo = p.get("pares_solo")
    elegidos = None
    if solo is not None:
        if isinstance(solo, str):
            solo = [solo]
        nombre_par = {q[3]: norm(filas[q[0]][1]) for q in pares}
        quiere = [norm(s) for s in solo]
        faltan = [s for s, n in zip(solo, quiere) if n not in nombre_par.values()]
        if faltan or not quiere:
            raise X.m3.Falla("M3D2", "%s: `pares_solo` nombra %s, que no es un nombre repetido en dos departamentos (los pares: %s)"
                             % (que, ", ".join(faltan) or "nada", ", ".join(sorted({filas[q[0]][1] for q in pares}))))
        elegidos = sorted(k for k, n in nombre_par.items() if n in quiere)
    return {"grupo": grupo, "puntos": puntos,
            "pares": [q[:3] + ([1 if q[3] in elegidos else 0] if elegidos is not None else []) for q in pares],
            "pares_solo": elegidos, "cuentas": cuentas,
            "encender": p.get("encender", 0), "separar_prefijo": p.get("separar_prefijo", 0), "pares_k": p.get("pares", 0),
            "tamano_punto": p.get("tamano_punto", 1), "_lugares": lug}


def centro(pz, G):
    P = [q for q in pz["puntos"] if q[4]] or pz["puntos"]
    return (sum(q[0] for q in P) / len(P), sum(q[1] for q in P) / len(P))
