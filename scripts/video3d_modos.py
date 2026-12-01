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
    for m in mapas:
        if m is not principal and m["nivel"] == principal["nivel"] and m["departamento"] == principal["departamento"] \
                and set(m["valores"]) == set(principal["valores"]) and m["anio"] and principal["anio"] and m["anio"] != principal["anio"]:
            antes, ahora = sorted([m, principal], key=lambda x: x["anio"])
            escenas.append({"id": "R5", "nombre": "Mejoró o empeoró", "serie": ahora["serie"], "antes": antes["serie"]})
            break
    if any(m["nivel"] == "municipio" for m in mapas):
        mm = next(m for m in mapas if m["nivel"] == "municipio")
        escenas.append({"id": "R6", "nombre": "Un departamento por dentro", "serie": mm["serie"], "departamento": mm["departamento"]})
    for m in mapas:
        orden = sorted(m["valores"].items(), key=lambda kv: -kv[1])
        m["ranking"] = [{"id": k, "nombre": nombres.get(k, k), "valor": v} for k, v in orden]
    return {"modo": "relieve", "mapas": mapas, "escenas": escenas}, []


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


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd")
    s = sub.add_parser("forma")
    s.add_argument("trabajo")
    s.add_argument("--modo", choices=MODOS)
    s = sub.add_parser("ids")
    s.add_argument("--departamento")
    a = ap.parse_args()
    if not a.cmd:
        ap.print_help()
        return 2
    return {"forma": cmd_forma, "ids": cmd_ids}[a.cmd](a)


if __name__ == "__main__":
    sys.exit(main())
