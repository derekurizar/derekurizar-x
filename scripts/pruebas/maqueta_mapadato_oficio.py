#!/usr/bin/env python3
"""El mapa de /relieve con oficio 5 (usuario, 2026-12-13: «relieve bajo el color» y «se ve que tiene mucho ruido»), sin
render (≈ 2 s):

  arcos      los 22 departamentos y los municipios de tres departamentos: cada frontera interior es UN arco con dos
             lados, los dos vecinos usan exactamente los mismos puntos (sin huecos ni encimados), el área total no cambia
             (< 0.5 %) y ninguna unidad cambia más de 3 %; el suavizado quita puntos (menos zigzag) sin tocar los nudos
  resolver   con oficio 5 la pieza trae `arcos` (índices de unidad a sus lados) y anillos suavizados; con oficio 4, ni
             `arcos` ni un punto distinto de los de siempre (los videos entregados se re-renderizan igual)
  gradiente  con cada paleta de tokens.json y el fondo de cada estilo three: el extremo bajo se separa del fondo
             (ΔL de OKLab ≥ 0.14) y el gradiente sube de claridad o de croma de punta a punta (los pasos se distinguen)
  motor      mapadato.js despacha por oficio (V4 intacto, V5 desde 5) y la v5 no lleva hex ni azar
Exit 0 ok · 1 falla. Uso: python3 scripts/pruebas/maqueta_mapadato_oficio.py"""
import json
import os
import re
import subprocess
import sys
import types

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3  # noqa: E402
from maqueta_tipos import _arcos as AR  # noqa: E402
from maqueta_tipos import mapadato as MD  # noqa: E402

F = []


def ok(cond, que):
    if not cond:
        F.append(que)
        print("FALLA", que)


D = json.load(open(os.path.join(RAIZ, "design", "sets3d", "guatemala", "divisiones.json")))
S = M3.Set("guatemala") if hasattr(M3, "Set") else None


def proy(q):
    return S.xy(q[0], q[1])


def probar_arcos(U, eps, que):
    un = [[[proy(q) for q in an] for an in u["anillos"]] for u in U]
    suaves, arcos = AR.arcos(un, eps)
    a0 = sum(AR.area(an) for u in un for an in u)
    a1 = sum(AR.area(an) for u in suaves for an in u)
    ok(abs(a1 / a0 - 1) < 0.005, "%s: el área total cambia %.2f %%" % (que, 100 * (a1 / a0 - 1)))
    for i, u in enumerate(un):
        r = sum(AR.area(an) for an in suaves[i]) / sum(AR.area(an) for an in u)
        ok(abs(r - 1) < 0.03, "%s: %s cambia %.1f %% de área" % (que, U[i]["nombre"], 100 * (r - 1)))
    pts = [set(p for an in u for p in an) for u in suaves]
    interiores = [a for a in arcos if len(a["lados"]) == 2]
    ok(interiores, "%s: sin fronteras interiores" % que)
    for a in interiores:
        i, j = a["lados"]
        if "solo" in a:   # trazado distinto por cada lado: sus puntos son de su anillo y corre pegado al del vecino
            ok(all(p in pts[a["solo"]] for p in a["pts"][1:-1]), "%s: el tramo de %s junto a %s no está en su anillo" % (que, U[i]["nombre"], U[j]["nombre"]))
            continue
        ok(all(p in pts[i] and p in pts[j] for p in a["pts"]), "%s: el arco entre %s y %s no está en los dos anillos" % (que, U[i]["nombre"], U[j]["nombre"]))
    # dentro del mapa no queda «borde del país»: un arco de un lado no corre pegado a otra unidad
    sueltos = [a for a in arcos if len(a["lados"]) == 1]
    AR._vecinos_cercanos(un, sueltos)
    ok(all(len(a["lados"]) == 1 for a in sueltos), "%s: queda un tramo interior pintado como contorno" % que)
    ok(sum(len(a["pts"]) for a in arcos) < sum(len(an) for u in un for an in u) * 4, "%s: el suavizado no debe inflar el mapa" % que)
    return suaves, arcos


def main():
    if S is None:
        print("FALLA no hay maqueta3d.Set")
        return 1
    # ---- arcos ----
    probar_arcos(D["departamentos"], MD.EPS_KM["departamento"], "departamentos")
    for d in ("GT13", "GT01", "GT16"):
        probar_arcos([m for m in D["municipios"] if m["depto"] == d], MD.EPS_KM["municipio"], "municipios de %s" % d)

    # ---- resolver por oficio ----
    p = {"id": "mapa", "tipo": "mapadato", "nivel": "departamento", "sentido": "mas_es_peor", "inicio": "pintado",
         "valores": {u["id"].lower(): float(k) for k, u in enumerate(D["departamentos"])}}

    def resolver(of):
        X = types.SimpleNamespace(m3=M3, S=S, avisos=[], oficio=of)
        return MD.resolver(dict(p), X, "prueba")
    r4, r5 = resolver(4), resolver(5)
    ok("arcos" not in r4, "oficio 4: la pieza no lleva `arcos`")
    crudo = [[round(c, 2) for q in an for c in S.xy(q[0], q[1])] for an in D["departamentos"][0]["anillos"]]
    ok(r4["unidades"][0]["anillos"] == crudo, "oficio 4: los anillos son los de siempre (punto por punto)")
    ok(r5.get("arcos") and all(set(a) == {"pts", "lados"} for a in r5["arcos"]), "oficio 5: la pieza lleva `arcos` con pts y lados")
    ok(all(all(0 <= i < len(r5["unidades"]) for i in a["lados"]) for a in r5["arcos"]), "oficio 5: los lados son índices de unidad")
    ok(r5["unidades"][0]["anillos"] != crudo, "oficio 5: los anillos llegan suavizados")

    # ---- oficio 6 (usuario, 2026-12-16): lo marcado antes de pintar va a color ----
    p["inicio"] = "neutro"
    r5n, r6 = resolver(5), resolver(6)
    ok("marca_pinta" not in r5n and r6.get("marca_pinta") is True, "oficio 6: la pieza lleva `marca_pinta` (con 5, no)")
    peor = min(r6["unidades"], key=lambda u: u["puesto"])
    otro = max(r6["unidades"], key=lambda u: u["puesto"])
    xy = {u["id"]: (u["rx"], u["ry"]) for u in r6["unidades"]}
    cols = {"fondo": (0.01, 0.01, 0.02), "acento": (0.9, 0.3, 0.05), "secundario": (0.8, 0.78, 0.7)}
    en, _ = MD.gradiente5(cols["fondo"], cols["acento"])
    gris = tuple(f + (c - f) * 0.2 for f, c in zip(cols["fondo"], cols["secundario"]))
    dist = lambda a, b: sum((x - y) ** 2 for x, y in zip(a, b)) ** 0.5   # noqa: E731
    for acc in ("levantar", "encender"):
        ev = [{"tipo": "mapear", "pieza": "mapa", "accion": acc, "t": 0, "dur": 1, "km": 8, "unidades": [peor["id"]]}]
        c6 = MD.tono(dict(r6, id="mapa"), ev, 1.5, cols, *xy[peor["id"]])
        c5 = MD.tono(dict(r5n, id="mapa"), ev, 1.5, cols, *xy[peor["id"]])
        c_otro = MD.tono(dict(r6, id="mapa"), ev, 1.5, cols, *xy[otro["id"]])
        ok(c6 and dist(c6[0], en(peor["t"])) < dist(c6[0], gris) and dist(c6[0], gris) > 0.3, "oficio 6: %s del peor antes de pintar lo deja en su color: %r" % (acc, c6))
        ok(c5 and c5[0] != c6[0], "oficio 5: %s antes de pintar lo deja en gris (los entregados no cambian)" % acc)
        ok(c_otro and c_otro == MD.tono(dict(r5n, id="mapa"), ev, 1.5, cols, *xy[otro["id"]]), "oficio 6: %s no pinta a los que no nombra" % acc)
    p["inicio"] = "pintado"

    # ---- gradiente (espejo de gradiente5 en mapadato.js, evaluado con node sobre el mismo archivo) ----
    tokens = json.load(open(os.path.join(RAIZ, "design", "tokens.json")))
    est = json.load(open(os.path.join(RAIZ, "design", "sets3d", "estilos.json")))["estilos"]
    pals = tokens["noche"]["paletas"]
    casos = []
    for e in est:
        if e.get("motor") != "three":
            continue
        for pid, pal in pals.items():
            roles = {"@fondo": pal["fondo"], "@fondo2": pal["fondo_acto2"], "@fondo3": pal["fondo_golpe"], "@acento": pal["acento"]}
            f = roles.get(e["colores"]["fondo"], e["colores"]["fondo"])
            a = roles.get(e["colores"]["acento"], e["colores"]["acento"])
            if f.startswith("#") and a.startswith("#"):
                casos.append([e["id"], pid, f, a])
    js = os.path.join(RAIZ, "video", "maqueta", "piezas", "mapadato.js")
    prog = ("global.window = {}; require(%s); const G = window.MAQ.mapadatoGradiente5;"
            "const lin = (h) => { const v = [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16) / 255); return v.map((c) => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)); };"
            "const C = (h) => { const v = lin(h); return { r: v[0], g: v[1], b: v[2] }; };"
            "const out = %s.map(([e, p, f, a]) => { const g = G(C(f), C(a)); const b = g.en(0), t = g.en(1);"
            " return [e, p, Math.abs(b[0] - g.F[0]), Math.hypot(t[1], t[2]) - Math.hypot(b[1], b[2]) + Math.abs(t[0] - b[0])]; });"
            "console.log(JSON.stringify(out));") % (json.dumps(js), json.dumps(casos))
    try:
        res = json.loads(subprocess.run(["node", "-e", prog], capture_output=True, text=True, timeout=60, check=True).stdout)
    except (subprocess.SubprocessError, ValueError) as ex:
        ok(False, "gradiente: node no corrió (%s)" % ex)
        res = []
    ok(len(res) == len(casos) and casos, "gradiente: %d casos de estilo × paleta" % len(casos))
    for e, pid, sep, rango in res:
        ok(sep >= 0.14, "gradiente %s/%s: el extremo bajo queda a ΔL %.3f del fondo (≥ 0.14)" % (e, pid, sep))
        ok(rango >= 0.08, "gradiente %s/%s: de punta a punta cambia %.3f (≥ 0.08: los pasos se distinguen)" % (e, pid, rango))

    # ---- motor ----
    src = open(js, encoding="utf-8").read()
    ok("const V4 = {" in src and "const V5 = {" in src and ">= 5 ? V5.armar" in src, "mapadato.js despacha por oficio (V4 y V5)")
    v5 = src[src.index("const OK = {"):src.index("MAQ.PIEZAS.mapadato = {")]
    ok(not re.search(r"#[0-9a-fA-F]{6}\b|0x[0-9a-fA-F]{6}", v5), "la v5 no lleva colores fijos (van por variables)")
    ok("Math.random" not in v5 and "Date.now" not in v5, "la v5 es pura (sin azar ni reloj)")
    ok(M3.OFICIO_MAX >= 5, "OFICIO_MAX llega a 5")
    import video3d as V3
    ok(V3.OFICIOS_DESDE.get(5) == "2026-12-13", "video3d.OFICIOS_DESDE[5] es 2026-12-13")
    ok(M3.OFICIO_MAX >= MD.OFICIO_MARCA and V3.OFICIOS_DESDE.get(MD.OFICIO_MARCA) == "2026-12-16", "oficio 6 (lo marcado a color) desde 2026-12-16")
    ok("p.marca_pinta && !s.pint" in v5, "mapadato.js pinta lo marcado antes de pintar solo con `marca_pinta`")

    print("maqueta_mapadato_oficio: %s" % ("OK" if not F else "%d fallas" % len(F)))
    return 1 if F else 0


if __name__ == "__main__":
    sys.exit(main())
