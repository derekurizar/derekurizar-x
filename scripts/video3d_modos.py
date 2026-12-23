#!/usr/bin/env python3
"""Los modos de /video-3d que son sagas: /pueblo-100 («Si Guatemala fuera un pueblo de 100») y /relieve (el mapa de un
dato). Guía: referencias/flujo-video3d.md § «Modos pueblo y relieve». Usuario, 2026-11-19: el TEMA no elige la escena;
la elige la FORMA del dato verificado (cuántos valores, si suman 100, si hay dos grupos, dos años o etapas, en qué
unidad). Este script la lee y la escribe; el director solo cuenta.

Las cifras de un modo llevan en base/datos.json (las pone el verificador, y `video3d.py datos --sumar` las conserva):
  serie   el id de la serie a la que pertenece («pobreza-2023»): las cifras de una misma serie son de la misma fuente y año
  clave   qué unidad o grupo es: «nacional», un departamento (GT13 o su nombre), un municipio («GT13-soloma» o
          «Soloma, Huehuetenango»), un grupo («urbano», «k'iche'»), una etapa («1. primero primaria»), una edad («0-14»)
          o un décimo («d1»…«d10»)
  orden   (opcional) el lugar de la etapa o del grupo cuando importa (embudo, pirámide, deciles)
  flujo   (opcional) «entran» o «salen» (pueblo, P7: nacen, mueren, se van, regresan)
  dentro_de (opcional) el id de la cifra que la contiene («de esos X, Y…», P6)

Uso:
  python3 scripts/video3d_modos.py forma <TRABAJO>            → TRABAJO/forma.json y su resumen (las escenas posibles y
                                                                 los números exactos que el guion usa); 1 si no hay ninguna
  python3 scripts/video3d_modos.py ids [--departamento GTxx]  → los ids de las unidades del mapa (gt01…, gt13-soloma…)
  (video3d.py preparar --modo, video3d.py forma y video3d.py guion --check lo llaman; los gates PB y RL viven aquí)
Salida: 0 ok · 1 falla · 2 uso incorrecto
"""
import argparse
import json
import math
import os
import re
import sys
import unicodedata

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import departamentos as DEP  # noqa: E402

MODOS = ("pueblo", "relieve", "express")   # las sagas (.claude/commands/pueblo-100.md y relieve.md) y la noticia de última
#                                            hora (/noticia-express: sus gates NX viven en scripts/express.py); validate.py M21 acepta los mismos
DIVISIONES = os.path.join(RAIZ, "design", "sets3d", "guatemala", "divisiones.json")
TOL_SUMA = 1.5        # partes que «suman 100»: entre 98.5 y 101.5 (redondeos de la fuente)
TOL_VALOR = 1e-6
# RL5–RL7 (usuario, 2026-12-07): el relieve no solo da el dato; dice POR QUÉ los primeros son los primeros y los últimos
# los últimos. La voz nombra los EXTREMOS_K de arriba y los EXTREMOS_K de abajo (por municipio, la mitad si hay menos de
# 2×EXTREMOS_K); el guion lleva ≥ RAZONES_MIN hecho verificado con `razon: "arriba"` y otro con `razon: "abajo"` (una
# razón por lado basta: el video no se alarga); y los VALOR_K de cada punta llevan su valor en la voz y en `cifras` (RL7),
# los demás del extremo en la etiqueta del mapa (`sub` de su marca) cuando se pueda (aviso).
# Falla en los TRABAJOS de EXTREMOS_DESDE en adelante; antes, aviso.
EXTREMOS_K = 8
RAZONES_MIN = 1
VALOR_K = 3
EXTREMOS_DESDE = "2026-12-06"
# RL8 (usuario, 2026-12-16: «en los caption de relieve, agreguemos siempre la lista con todos los departamentos»): cada caption
# lleva la lista completa del mapa principal, una unidad por línea con su valor verificado (`lista_caption` la arma; el
# digesto y `video3d_modos.py lista` la dan lista para pegar). RL9 (mismo día: «me encantó que agregó una escena 3D de algo
# que no era el mapa para ejemplificar una situación; mientras se pueda, sigamos con eso»): un relieve sin un mundo de cerca
# (`ciudad` o `esquema`) avisa. Los dos, desde los TRABAJOS de LISTA_DESDE (RL8 falla, RL9 avisa); antes, nada.
LISTA_DESDE = "2026-12-16"
PCT = re.compile(r"%|por ?ciento|porcentaje|de cada 100", re.I)


def leer(ruta, defecto=None):
    try:
        with open(ruta, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return defecto


def slug(s):
    s = unicodedata.normalize("NFD", str(s or "").lower())
    return re.sub(r"[^a-z0-9]+", "-", "".join(c for c in s if unicodedata.category(c) != "Mn")).strip("-")


def divisiones():
    D = leer(DIVISIONES)
    if not D:
        raise SystemExit("falta %s (python3 scripts/build_set3d.py guatemala --capa divisiones)" % os.path.relpath(DIVISIONES, RAIZ))
    return D


# ---------- claves → ids del mapa ----------
def id_unidad(clave, D):
    """«GT13», «Huehuetenango», «gt13-soloma», «Soloma, Huehuetenango» → id del mapa (gt13, gt13-soloma) o None."""
    s = str(clave or "").strip()
    if not s:
        return None
    if re.fullmatch(r"(?i)gt\d\d-[a-z0-9-]+", s):
        mid = s.lower()
        return mid if any(m["id"].lower() == mid for m in D["municipios"]) else None
    cod = DEP.resolver(s)
    if cod:
        return cod.lower()
    nom, _, dep = s.partition(",")
    cdep = DEP.resolver(dep.strip()) if dep.strip() else None
    cand = [m for m in D["municipios"] if slug(m["nombre"]) == slug(nom) and (not cdep or m["depto"] == cdep)]
    return cand[0]["id"].lower() if len(cand) == 1 else None


def valor(c):
    v = c.get("valor_final", c.get("valor"))
    return float(v) if isinstance(v, (int, float)) and not isinstance(v, bool) else None


def cifras(trabajo):
    datos = leer(os.path.join(trabajo, "base", "datos.json"), {}) or {}
    return [c for c in datos.get("cifras") or [] if c.get("veredicto") in ("verificada", "ajustada") and valor(c) is not None]


def series(trabajo):
    out = {}
    for c in cifras(trabajo):
        if c.get("serie") and c.get("clave") is not None:
            out.setdefault(c["serie"], []).append(c)
    return out


def es_pct(c):
    """Una cifra que se cuenta de cada 100: su unidad es un porcentaje («%», «por ciento», «de cada 100»)."""
    return bool(PCT.search(str(c.get("unidad") or "")))


def objeto_de(cs):
    """Lo que se dibuja: casas si el dato es de hogares («% de hogares»), personas si no (la pieza pueblo: `objeto`)."""
    return "casa" if any("hogar" in (str(c.get("unidad")) + " " + str(c.get("concepto"))).lower() for c in cs) else "persona"


def de_cada_100(partes):
    """[(clave, %)] que suman ≈ 100 → [(clave, entero)] que suman 100 EXACTO (resto mayor: el que más perdió al
    redondear se lleva la unidad que falta). Es la única forma de que el pueblo tenga 100 y cada barrio su cifra."""
    total = sum(v for _, v in partes) or 1.0
    esc = [(k, v * 100.0 / total) for k, v in partes]
    base = [(k, int(math.floor(v))) for k, v in esc]
    falta = 100 - sum(n for _, n in base)
    orden = sorted(range(len(esc)), key=lambda i: -(esc[i][1] - base[i][1]))
    base = [list(x) for x in base]
    for i in orden[:falta]:
        base[i][1] += 1
    return [(k, n) for k, n in base]


# ---------- forma: el dato decide la escena ----------
def forma_relieve(trabajo):
    D = divisiones()
    nombres = {d["id"].lower(): d["nombre"] for d in D["departamentos"]}
    nombres.update({m["id"].lower(): m["nombre"] for m in D["municipios"]})
    mapas, nacional = [], {}
    for sid, cs in series(trabajo).items():
        vals, fuera = {}, []
        for c in cs:
            if str(c["clave"]).strip().lower() in ("nacional", "pais", "país", "guatemala (país)"):
                nacional[sid] = c
                continue
            u = id_unidad(c["clave"], D)
            (vals.__setitem__(u, c) if u else fuera.append(str(c["clave"])))
        deptos = {k for k in vals if re.fullmatch(r"gt\d\d", k)}
        munis = {k for k in vals if "-" in k}
        if len(deptos) == 22:
            nivel, dep = "departamento", None
        elif munis and len({k.split("-")[0] for k in munis}) == 1:
            dep = next(iter(munis)).split("-")[0].upper()
            todos = {m["id"].lower() for m in D["municipios"] if m["depto"] == dep}
            if munis != todos:
                continue
            nivel = "municipio"
        else:
            continue
        ids = sorted(deptos if nivel == "departamento" else munis)
        cs0 = [vals[k] for k in ids]
        anios = {c.get("anio") for c in cs0}
        mapas.append({"serie": sid, "nivel": nivel, "departamento": dep, "anio": anios.pop() if len(anios) == 1 else None,
                      "valores": {k: valor(vals[k]) for k in ids}, "cifras": {k: vals[k]["id"] for k in ids},
                      "unidad": cs0[0].get("unidad"), "concepto": cs0[0].get("concepto"), "fuera": fuera,
                      "comparable_con": sorted({str(c["comparable_con"]) for c in cs0 if c.get("comparable_con")}),
                      "nacional": {"cifra": nacional[sid]["id"], "valor": valor(nacional[sid])} if sid in nacional else None})
    if not mapas:
        return None, ["ninguna serie trae las 22 unidades (o todos los municipios de UN departamento) con `serie` y `clave`"]
    escenas = []
    principal = sorted(mapas, key=lambda m: (m["nivel"] != "departamento", -(m["anio"] or 0)))[0]
    escenas.append({"id": "R1", "nombre": "El mapa se pinta", "serie": principal["serie"]})
    if principal.get("nacional"):
        escenas.append({"id": "R2", "nombre": "Peor que el país", "serie": principal["serie"], "umbral": principal["nacional"]["valor"]})
    escenas.append({"id": "R3", "nombre": "Se encienden uno por uno", "serie": principal["serie"]})
    escenas.append({"id": "R4", "nombre": "Gancho: el peor se levanta", "serie": principal["serie"]})
    sin_r5 = None
    for m in mapas:
        if m is not principal and m["nivel"] == principal["nivel"] and m["departamento"] == principal["departamento"] \
                and set(m["valores"]) == set(principal["valores"]) and m["anio"] and principal["anio"] and m["anio"] != principal["anio"]:
            # m695: dos años de la misma tabla no siempre se pueden comparar (ENCOVI 2014, una línea nacional, frente a
            # 2023, líneas urbana y rural). En un TRABAJO desde COMPARABLE_DESDE, R5 solo se propone si una de las dos
            # series lo declara en sus cifras (`comparable_con`: la otra serie, con la cita de la fuente)
            if _fecha_trabajo(trabajo) >= COMPARABLE_DESDE and not (m["serie"] in principal.get("comparable_con", []) or principal["serie"] in m.get("comparable_con", [])):
                sin_r5 = "R5 (mejoró o empeoró) no se propone: las series «%s» y «%s» no declaran `comparable_con` (la fuente tiene que decir que se pueden comparar)" % (principal["serie"], m["serie"])
                continue
            antes, ahora = sorted([m, principal], key=lambda x: x["anio"])
            escenas.append({"id": "R5", "nombre": "Mejoró o empeoró", "serie": ahora["serie"], "antes": antes["serie"]})
            break
    if any(m["nivel"] == "municipio" for m in mapas):
        mm = next(m for m in mapas if m["nivel"] == "municipio")
        escenas.append({"id": "R6", "nombre": "Un departamento por dentro", "serie": mm["serie"], "departamento": mm["departamento"]})
    for m in mapas:
        orden = sorted(m["valores"].items(), key=lambda kv: -kv[1])
        m["ranking"] = [{"id": k, "nombre": nombres.get(k, k), "valor": v} for k, v in orden]
        m["extremos"] = extremos(m)
    escenas.append({"id": "R7", "nombre": "Los extremos y sus razones", "serie": principal["serie"],
                    "arriba": [r["nombre"] for r in principal["extremos"]["arriba"]],
                    "abajo": [r["nombre"] for r in principal["extremos"]["abajo"]], "razones_min": RAZONES_MIN})
    return {"modo": "relieve", "mapas": mapas, "escenas": escenas, **({"avisos": [sin_r5]} if sin_r5 and not any(e["id"] == "R5" for e in escenas) else {})}, []


COMPARABLE_DESDE = "2026-12-10"   # m695
SEPARAR_DESDE = "2026-12-13"      # PB5–PB6 (usuario, 2026-12-13): grupos separados y sin foco


def _fecha_trabajo(trabajo):
    try:
        with open(os.path.join(trabajo, "video3d.json"), encoding="utf-8") as fh:
            return str(json.load(fh).get("fecha") or "")
    except (OSError, ValueError):
        return ""


def extremos(m):
    """Los K de arriba y los K de abajo del ranking de un mapa (RL5): K = EXTREMOS_K, o la mitad de las unidades si hay
    menos de 2×K. Un empate en la frontera entra (el que vale lo mismo que el K-ésimo también es de ese extremo)."""
    r = m["ranking"]
    k = min(EXTREMOS_K, len(r) // 2)
    if not k:
        return {"k": 0, "arriba": [], "abajo": []}
    techo, piso = r[k - 1]["valor"], r[-k]["valor"]
    return {"k": k, "arriba": [x for x in r if x["valor"] >= techo], "abajo": [x for x in r if x["valor"] <= piso]}


def forma_pueblo(trabajo):
    cs = cifras(trabajo)
    por_id = {c["id"]: c for c in cs}
    escenas, permitidos = [], {}
    def permitir(n, cid, porque):
        permitidos.setdefault(str(n), []).append({"cifra": cid, "por": porque})
    for c in cs:
        v = valor(c)
        if not es_pct(c):
            continue
        hogar = "hogar" in (str(c.get("unidad")) + " " + str(c.get("concepto"))).lower()
        if 0.5 <= v <= 100:
            n = int(round(v))
            permitir(n, c["id"], "%s %% → %d de cada 100" % (v, n))
            if c.get("dentro_de") in por_id:
                madre = valor(por_id[c["dentro_de"]])
                k = int(round(madre * v / 100.0))
                permitir(k, c["id"], "%s %% de los %d → %d" % (v, int(round(madre)), k))
                escenas.append({"id": "P6", "nombre": "Dentro de los que…", "cifra": c["id"], "fuera": int(round(madre)), "dentro": k})
            elif str(c.get("clave") or "nacional").lower() == "nacional":
                escenas.append({"id": "P5" if hogar else "P1", "nombre": "100 casas" if hogar else "Una proporción", "cifra": c["id"],
                                "cuantos": n, "objeto": "casa" if hogar else "persona"})
        suelta = not c.get("serie") or str(c.get("clave") or "nacional").lower() == "nacional"
        if v < 1 and suelta:   # de cada 1,000 solo para un dato suelto, no para la parte chica de un desglose
            n = int(round(v * 10))
            permitir(n, c["id"], "%s %% → %d de cada 1,000" % (v, n))
            escenas.append({"id": "P5", "nombre": "Un pueblo de 1,000", "cifra": c["id"], "n": 1000, "cuantos": n})
    for sid, grupo in series(trabajo).items():
        grupo = [c for c in grupo if str(c["clave"]).lower() != "nacional"]
        pct = [c for c in grupo if es_pct(c)]
        claves = [str(c["clave"]) for c in grupo]
        if len(pct) == 10 and all(re.fullmatch(r"(?i)d(10|[1-9])", k) for k in claves):
            dec = sorted(grupo, key=lambda c: int(str(c["clave"])[1:]))
            escenas.append({"id": "P9", "nombre": "La fila del dinero", "serie": sid, "montones": [valor(c) for c in dec]})
            continue
        if pct and abs(sum(valor(c) for c in pct) - 100) <= TOL_SUMA and len(pct) >= 2:
            orden = sorted(pct, key=lambda c: (c.get("orden") if c.get("orden") is not None else 1e9, -valor(c)))
            reparto = de_cada_100([(str(c["clave"]), valor(c)) for c in orden])
            for (k, n), c in zip(reparto, orden):
                permitir(n, c["id"], "%s: %s %% → %d (resto mayor: suman 100)" % (k, valor(c), n))
            edades = all(re.match(r"^\d+\s*(-|–|a|\+|y más)", k) for k in claves)
            escenas.append({"id": "P8" if edades else "P2", "nombre": "Se forman por edad" if edades else "Partes que suman 100",
                            "serie": sid, "grupos": [[k, n] for k, n in reparto], "objeto": objeto_de(pct)})
            continue
        if len(pct) == 2 and all(0 <= valor(c) <= 100 for c in pct):
            escenas.append({"id": "P3", "nombre": "La brecha: dos pueblos", "serie": sid, "objeto": objeto_de(pct),
                            "pueblos": [[str(c["clave"]), int(round(valor(c)))] for c in pct]})
            continue
        etapas = [c for c in grupo if c.get("orden") is not None]
        if len(etapas) >= 2:
            et = sorted(etapas, key=lambda c: c["orden"])
            v0 = valor(et[0]) or 1.0
            quedan = [int(round(valor(c) * 100.0 / v0)) for c in et]
            if all(a >= b for a, b in zip(quedan, quedan[1:])):
                for q, c in zip(quedan, et):
                    permitir(q, c["id"], "%s: de 100 que empiezan quedan %d" % (c["clave"], q))
                escenas.append({"id": "P4", "nombre": "El embudo", "serie": sid, "etapas": [[str(c["clave"]), q] for c, q in zip(et, quedan)]})
    flujos = [c for c in cs if c.get("flujo") in ("entran", "salen")]
    if flujos:
        escenas.append({"id": "P7", "nombre": "Un año en el pueblo", "flujos": [[c["flujo"], c["id"], valor(c), c.get("unidad")] for c in flujos]})
        for c in flujos:
            # por cada 1,000 habitantes al año → por cada 100: una décima; el pueblo de 100 solo ve enteros
            v = valor(c)
            n = int(round(v / 10.0)) if "1,000" in str(c.get("unidad")) or "mil" in str(c.get("unidad")) else int(round(v))
            permitir(n, c["id"], "%s %s → %d en un pueblo de 100" % (v, c.get("unidad"), n))
    if any(e["id"] in ("P1", "P3") for e in escenas):
        escenas.append({"id": "P10", "nombre": "Uno de ellos eres tú", "nota": "gancho en segunda persona sobre la escena P1 o P3"})
    if not escenas:
        return None, ["ninguna cifra verificada se puede contar de cada 100: hace falta un porcentaje nacional, partes que sumen 100, "
                      "dos grupos, etapas, flujos de un año o deciles (con `serie` y `clave`)"]
    return {"modo": "pueblo", "escenas": escenas, "permitidos": permitidos}, []


def forma(trabajo, modo):
    if modo == "express":   # no hay «forma del dato»: hay un hecho y lo que se puede decir de él (scripts/express.py)
        import express as NX
        return NX.forma(trabajo)
    return (forma_pueblo if modo == "pueblo" else forma_relieve)(trabajo)


# ---------- gates PB (pueblo) y RL (relieve), los llama video3d.py guion --check ----------
def _piezas(g):
    mundos = g.get("mundos") if isinstance(g.get("mundos"), dict) else {"_": g.get("mundo") or {}}
    return [p for m in mundos.values() for p in (m or {}).get("piezas") or []]


def _eventos(g):
    return [(e.get("n"), ev) for e in g.get("escenas") or [] for ev in e.get("eventos") or []]


def gates(g, trabajo, modo):
    if modo == "express":   # NX3–NX9; video3d.py los llama con los textos del guion y la duración (express.gates)
        import express as NX
        return NX.gates(g, trabajo)
    F, A = forma(trabajo, modo)
    fallas, avisos = [], []
    if not F:
        return ["%s0 %s (video3d_modos.py forma)" % ("PB" if modo == "pueblo" else "RL", "; ".join(A))], []
    if modo == "pueblo":
        pz = [p for p in _piezas(g) if p.get("tipo") == "pueblo"]
        if not pz:
            return ["PB1 el modo pueblo lleva una pieza `pueblo` en el mundo (el escenario de toda la saga)"], []
        ok = F["permitidos"]
        n1000 = any(e.get("n") == 1000 for e in F["escenas"])
        for p in pz:
            if p.get("n") == 1000 and not n1000:
                fallas.append("PB2 la pieza «%s» es de 1,000 y ninguna cifra baja de 1 de cada 100: el pueblo es de 100" % p.get("id"))
        # PB5–PB6 (usuario, 2026-12-13): los grupos se SEPARAN (el color solo no dice la magnitud) y el pueblo no lleva foco
        # (se entiende sin él: la marca o la cifra sobre cada bloque basta). Fallan en los TRABAJOS desde SEPARAR_DESDE.
        nuevas = []
        for p in pz:
            if p.get("separar") is not True:
                nuevas.append("PB5 la pieza «%s» no lleva `separar: true`: los marcados se apartan en su bloque y el ancho de cada "
                              "bloque dice cuántos son (solo el color no deja ver la diferencia)" % p.get("id"))
        for n, ev in [(e.get("n"), a) for e in g.get("escenas") or [] for a in e.get("anotaciones") or []]:
            if isinstance(ev, dict) and ev.get("tipo") == "foco":
                nuevas.append("PB6 escena %s: el pueblo no lleva `foco` (se entiende sin él): una `marca` o la cifra sobre el bloque "
                              "(«<pieza>.marcados», «<pieza>.resto») lo nombra" % n)
        if _fecha_trabajo(trabajo) >= SEPARAR_DESDE:
            fallas += nuevas
        else:
            avisos += [x + " [aviso: TRABAJO anterior al %s]" % SEPARAR_DESDE for x in nuevas]
        for n, ev in _eventos(g):
            if ev.get("tipo") != "gente":
                continue
            nums = []
            if ev.get("accion") in ("marcar", "entran"):
                nums = [ev.get("cuantos")]
            elif ev.get("accion") == "salen":
                nums = [ev.get("quedan")]
            elif ev.get("accion") in ("repartir", "ordenar"):
                nums = [int(str(x).partition(":")[0]) for x in ev.get("grupos") or [] if str(x).partition(":")[0].isdigit()]
            for x in nums:
                if x is not None and str(x) not in ok and x != 0:
                    fallas.append("PB3 escena %s: `gente` %s con %s, que no sale de ninguna cifra verificada (los números que el pueblo puede "
                                  "mostrar: %s; video3d.py forma)" % (n, ev.get("accion"), x, ", ".join(sorted(ok, key=int))))
            if ev.get("accion") == "filas":
                p9 = next((e for e in F["escenas"] if e["id"] == "P9"), None)
                m = [float(x) for x in ev.get("montones") or []]
                if not p9 or len(m) != 10 or any(abs(a / max(m) - b / max(p9["montones"])) > 0.01 for a, b in zip(m, p9["montones"])):
                    fallas.append("PB4 escena %s: `montones` no son los de la serie de deciles verificada (%s)" % (n, p9 and p9["montones"]))
        return fallas, avisos
    # relieve
    pz = [p for p in _piezas(g) if p.get("tipo") == "mapadato"]
    if not pz:
        return ["RL1 el modo relieve lleva una pieza `mapadato` en el mundo"], []
    for p in pz:
        if p.get("nivel") == "municipio" and not p.get("departamento"):
            fallas.append("RL1 «%s»: por municipio el mapa entra a UN departamento (`departamento`), nunca a los 340" % p.get("id"))
        vals = {str(k).lower(): float(v) for k, v in (p.get("valores") or {}).items()}
        cand = [m for m in F["mapas"] if set(m["valores"]) == set(vals)]
        if not cand:
            fallas.append("RL2 «%s»: `valores` no son las unidades de ninguna serie verificada (video3d_modos.py forma)" % p.get("id"))
            continue
        if not any(all(abs(m["valores"][k] - vals[k]) <= TOL_VALOR for k in vals) for m in cand):
            malos = [k for k in vals if not any(abs(m["valores"][k] - vals[k]) <= TOL_VALOR for m in cand)]
            fallas.append("RL2 «%s»: %s no son los valores verificados (crudos, sin redondear: los de forma.json)" % (p.get("id"), ", ".join(malos[:6])))
        if p.get("antes"):
            av = {str(k).lower(): float(v) for k, v in p["antes"].items()}
            if not any(set(m["valores"]) == set(av) and all(abs(m["valores"][k] - av[k]) <= TOL_VALOR for k in av) for m in F["mapas"]):
                fallas.append("RL3 «%s»: `antes` no es una serie verificada de las mismas unidades" % p.get("id"))
    # RL4: un nombre de departamento o municipio en una etiqueta va pegado a ESA unidad
    D = divisiones()
    for e in g.get("escenas") or []:
        for an in e.get("anotaciones") or []:
            if an.get("tipo") != "etiqueta" or not isinstance(an.get("sigue"), str) or "." not in an["sigue"]:
                continue
            uid = an["sigue"].split(".", 1)[1].lower()
            u = id_unidad(an.get("texto"), D)
            if u and u != uid:
                fallas.append("RL4 escena %s: la etiqueta «%s» va pegada a %s, que es otra unidad" % (e.get("n"), an.get("texto"), an["sigue"]))
    f5, a5 = gates_extremos(g, trabajo, F)
    st = leer(os.path.join(trabajo, "video3d.json"), {}) or {}
    avisos += a5
    f8, a8 = gates_lista(g, trabajo, F)   # RL8–RL9 (usuario, 2026-12-16)
    fallas += f8
    avisos += a8
    if str(st.get("fecha") or "") >= EXTREMOS_DESDE:
        fallas += f5
    else:
        avisos += ["(aviso: el TRABAJO es anterior a %s) %s" % (EXTREMOS_DESDE, x) for x in f5]
    return fallas, avisos


def _norm(s):
    return " %s " % " ".join(slug(s).split("-"))


def nombrada(u, escenas):
    """¿La voz nombra la unidad u ({id, nombre})? El departamento de Guatemala (gt01) se confunde con el país: cuenta con
    «departamento de Guatemala», «la capital» o «Guatemala» en una escena que pega una etiqueta a esa unidad."""
    n = _norm(u["nombre"])
    for e in escenas:
        t = _norm(e.get("texto") or "")
        if u["id"] != "gt01":
            if n in t:
                return True
            continue
        if " departamento de guatemala " in t or " la capital " in t:
            return True
        pega = any(str(an.get("sigue") or "").lower().endswith("." + u["id"]) for an in e.get("anotaciones") or [])
        if pega and n in t:
            return True
    return False


def razones(trabajo):
    """{id: hecho} de los verificacion_*.json con `razon` (arriba | abajo) y estado que se puede afirmar."""
    out = {}
    for n in sorted(os.listdir(trabajo)) if os.path.isdir(trabajo) else []:
        if not (n.startswith("verificacion") and n.endswith(".json")):
            continue
        for h in (leer(os.path.join(trabajo, n), {}) or {}).get("hechos") or []:
            if isinstance(h, dict) and h.get("razon") in ("arriba", "abajo") and h.get("estado") in ("confirmado", "una_fuente"):
                out.setdefault(h["id"], h)
    return out


def gates_extremos(g, trabajo, F):
    """RL5 los extremos nombrados · RL6 sus razones (usuario, 2026-12-07)."""
    fallas, avisos = [], []
    escenas = g.get("escenas") or []
    principal = next((m for m in F["mapas"] if m["serie"] == next((e["serie"] for e in F["escenas"] if e["id"] == "R7"), None)), None)
    if not principal or not principal.get("extremos", {}).get("k"):
        return fallas, avisos
    ex = principal["extremos"]
    for lado in ("arriba", "abajo"):
        faltan = [u["nombre"] for u in ex[lado] if not nombrada(u, escenas)]
        dichos = len(ex[lado]) - len(faltan)
        if dichos < ex["k"]:
            fallas.append("RL5 la voz nombra %d de los %d de %s (%s): faltan %s. El relieve dice quiénes están en cada extremo, "
                          "no solo el primero y el último" % (dichos, ex["k"], "arriba" if lado == "arriba" else "abajo",
                                                             "los más altos" if lado == "arriba" else "los más bajos", ", ".join(faltan)))
    R = razones(trabajo)
    usados = {i for e in escenas for i in (e.get("hechos") if isinstance(e.get("hechos"), list) else [])} | set(g.get("hechos_voz") or [])
    for lado in ("arriba", "abajo"):
        dados = sorted(i for i in usados if (R.get(i) or {}).get("razon") == lado)
        if len(dados) < RAZONES_MIN:
            disp = sorted(i for i, h in R.items() if h["razon"] == lado and i not in dados)
            fallas.append("RL6 el guion explica %d razón(es) de por qué los de %s están %s (hechos con `razon: \"%s\"` en `hechos` de una "
                          "escena); pide ≥ %d%s" % (len(dados), lado, "arriba" if lado == "arriba" else "abajo", lado, RAZONES_MIN,
                                                    "; verificadas y sin usar: " + ", ".join(disp) if disp else
                                                    "; los verificacion_*.json no traen ninguna: falta investigarlas"))
    # RL7: el valor de las 3 puntas de cada lado, dicho y en pantalla; el de los demás del extremo, en su etiqueta
    for lado in ("arriba", "abajo"):
        orden = ex[lado] if lado == "arriba" else list(reversed(ex[lado]))
        for i, u in enumerate(orden):
            vs = {("%g" % u["valor"]), ("%.1f" % u["valor"])}
            vs |= {v.replace(".", ",") for v in vs}
            if i < VALOR_K:
                dicho = any(nombrada(u, [e]) and any(re.search(r"(?<![\d.,])%s(?![\d])" % re.escape(v), e.get("texto") or "") for v in vs) for e in escenas)
                cifra = any(str(c.get("cifra")) == principal["cifras"].get(u["id"]) or
                            (str(c.get("valor")) in vs and u["nombre"].lower() in str(c.get("rotulo") or "").lower())
                            for e in escenas for c in e.get("cifras") or [])
                if not (dicho and cifra):
                    fallas.append("RL7 %s (%s, puesto %d %s): su valor va %s; las %d puntas de cada lado llevan su valor en la voz, en la "
                                  "misma frase que su nombre, y en `cifras` (con su `cifra` %s)" % (
                                      u["nombre"], u["valor"], i + 1, "de arriba" if lado == "arriba" else "de abajo",
                                      " y ".join(x for x, ok in (("en la voz", dicho), ("en pantalla", cifra)) if not ok) and
                                      "sin decir " + " ni ".join(x for x, ok in (("en la voz", dicho), ("en pantalla", cifra)) if not ok),
                                      VALOR_K, principal["cifras"].get(u["id"])))
            else:
                en_mapa = any((str(k.get("lugar") or k.get("sigue") or "").lower().endswith("." + u["id"]))
                              and any(v in "%s %s" % (k.get("texto") or "", k.get("sub") or "") for v in vs)
                              for e in escenas for k in (e.get("marcas") or []) + (e.get("anotaciones") or []))
                if not en_mapa:
                    avisos.append("RL7 %s (%s): su valor puede ir en la etiqueta del mapa (`sub: \"%s\"` en su marca), sin decirlo"
                                  % (u["nombre"], u["valor"], u["valor"]))
    return fallas, avisos


def principal(F):
    """El mapa principal de un relieve: el de la escena R7 (los extremos), o el de R1."""
    sid = next((e["serie"] for e in F["escenas"] if e["id"] == "R7"), None) or next((e["serie"] for e in F["escenas"] if e["id"] == "R1"), None)
    return next((m for m in F["mapas"] if m["serie"] == sid), None)


def _num(v):
    """El valor crudo como va en el texto para publicar: miles con coma, decimales los de la fuente (sin redondear)."""
    if float(v) == int(v) and abs(v) >= 1000:
        return "{:,}".format(int(v))
    return ("%r" % float(v)).rstrip("0").rstrip(".") if float(v) != int(v) else str(int(v))


def lista_caption(m):
    """RL8: las líneas «Nombre: valor» de TODAS las unidades del mapa, de mayor a menor valor (las del ranking)."""
    suf = " %" if "%" in str(m.get("unidad") or "") or "porcentaje" in str(m.get("unidad") or "").lower() else ""
    return ["%s: %s%s" % (r["nombre"], _num(r["valor"]), suf) for r in m["ranking"]]


def gates_lista(g, trabajo, F):
    """RL8 la lista completa en cada caption · RL9 una escena de cerca (avisos). → (fallas, avisos)."""
    fallas, avisos = [], []
    if _fecha_trabajo(trabajo) < LISTA_DESDE:
        return fallas, avisos
    m = principal(F)
    cap = g.get("caption") if isinstance(g.get("caption"), dict) else {}
    if m:
        for k, v in cap.items():
            if not isinstance(v, str) or not v.strip():
                continue
            lineas = [_norm(re.sub(r"(?<=\d),(?=\d{3})", "", x)) for x in v.splitlines()]
            faltan = []
            for r in m["ranking"]:
                n = _norm(r["nombre"])
                vs = {_norm(x) for x in ("%g" % r["valor"], "%.1f" % r["valor"], "%.2f" % r["valor"], _num(r["valor"]).replace(",", ""))}
                if not any(n in ln and any(x in ln for x in vs) for ln in lineas):
                    faltan.append(r["nombre"])
            if faltan:
                fallas.append("RL8 caption.%s: falta la lista con todas las unidades del mapa (%d de %d sin su línea «nombre: valor»: %s). "
                              "Va antes de los hashtags; la da `video3d_modos.py lista <TRABAJO>`" % (
                                  k, len(faltan), len(m["ranking"]), ", ".join(faltan[:6]) + ("…" if len(faltan) > 6 else "")))
    escalas = {str((mu or {}).get("escala")) for mu in (g.get("mundos") or {}).values() if isinstance(mu, dict)}
    if g.get("mundos") and not escalas & {"ciudad", "esquema"}:
        avisos.append("RL9 el relieve no lleva un mundo de cerca: si una razón o una situación se puede mostrar (la aldea sin red, el "
                      "instituto en la cabecera), un tramo `esquema` o `ciudad` de 2–4 escenas la ejemplifica (usuario, 2026-12-16)")
    return fallas, avisos


def resumen(F):
    if F["modo"] == "express":
        import express as NX
        return NX.resumen(F)
    L = []
    if F["modo"] == "relieve":
        for m in F["mapas"]:
            L.append("serie %s · %s%s · %s · %s %s" % (m["serie"], m["nivel"], " " + m["departamento"] if m["departamento"] else "", m["anio"],
                                                     m.get("unidad") or "", "· país %s" % m["nacional"]["valor"] if m.get("nacional") else ""))
            L.append("  peores: " + ", ".join("%s %s" % (r["nombre"], r["valor"]) for r in m["ranking"][:5]))
            if m.get("extremos", {}).get("k"):
                L.append("  RL5 · los %d de arriba: %s" % (m["extremos"]["k"], ", ".join("%s %s" % (r["nombre"], r["valor"]) for r in m["extremos"]["arriba"])))
                L.append("  RL5 · los %d de abajo: %s" % (m["extremos"]["k"], ", ".join("%s %s" % (r["nombre"], r["valor"]) for r in m["extremos"]["abajo"])))
            L.append("  valores: " + json.dumps(m["valores"], ensure_ascii=False))
    else:
        L.append("números que el pueblo puede mostrar: " + ", ".join(sorted(F["permitidos"], key=int)))
    for e in F["escenas"]:
        L.append("%s · %s · %s" % (e["id"], e["nombre"], json.dumps({k: v for k, v in e.items() if k not in ("id", "nombre")}, ensure_ascii=False)))
    return "\n".join(L)


def cmd_forma(a):
    trabajo = os.path.abspath(a.trabajo)
    st = leer(os.path.join(trabajo, "video3d.json"), {}) or {}
    modo = a.modo or st.get("modo")
    if modo not in MODOS:
        print("uso: el TRABAJO no tiene modo (video3d.py preparar --modo pueblo|relieve|express) y no pasaste --modo")
        return 2
    F, A = forma(trabajo, modo)
    if not F:
        for x in A:
            print("FALLA", x)
        return 1
    with open(os.path.join(trabajo, "forma.json"), "w", encoding="utf-8") as f:
        json.dump(F, f, ensure_ascii=False, indent=1)
    print(resumen(F))
    for x in F.get("avisos") or []:
        print("AVISO", x)
    print("→ %s" % os.path.relpath(os.path.join(trabajo, "forma.json"), RAIZ))
    return 0


def cmd_ids(a):
    D = divisiones()
    if a.departamento:
        cod = DEP.resolver(a.departamento)
        if not cod:
            print("no reconozco el departamento «%s»" % a.departamento)
            return 2
        for m in D["municipios"]:
            if m["depto"] == cod:
                print("%s\t%s" % (m["id"].lower(), m["nombre"]))
    else:
        for d in D["departamentos"]:
            print("%s\t%s\t(%d municipios)" % (d["id"].lower(), d["nombre"], d["municipios"]))
    return 0


def cmd_lista(a):
    """RL8: la lista de todas las unidades del mapa principal, lista para pegar en cada caption (antes de los hashtags)."""
    F, A = forma(os.path.abspath(a.trabajo), "relieve")
    m = principal(F) if F else None
    if not m:
        print("no hay mapa: %s" % "; ".join(A or ["sin forma"]))
        return 1
    print("\n".join(lista_caption(m)))
    return 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd")
    s = sub.add_parser("forma")
    s.add_argument("trabajo")
    s.add_argument("--modo", choices=MODOS)
    s = sub.add_parser("lista", help="RL8: «Nombre: valor» de todas las unidades del mapa, para el caption")
    s.add_argument("trabajo")
    s = sub.add_parser("ids")
    s.add_argument("--departamento")
    a = ap.parse_args()
    if not a.cmd:
        ap.print_help()
        return 2
    return {"forma": cmd_forma, "ids": cmd_ids, "lista": cmd_lista}[a.cmd](a)


if __name__ == "__main__":
    sys.exit(main())
