#!/usr/bin/env python3
"""3b · las piezas para explicar (2026-11-18): cifra `cada100`, `puntos` y `equivale`; término `sigla` y `tacha`; tipos
`etapas`, `cambio` y `trayectoria`. Sus gates (con negativos), su HTML y sus sonidos, sin render."""
import copy
import os
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
import mesa as MS        # noqa: E402
import video_hf as VH    # noqa: E402

voz = ("La CICIG, la comisión de la ONU, dijo que el caso sigue en etapa intermedia. Seis de cada diez pagan el IVA en el precio. "
       "Mil millones de quetzales, de quetzales. La ley cambió el plazo a sesenta días. Rosenberg fue abogado y luego asesor.")
pal = [{"text": w, "start": round(0.36 * k, 2), "end": round(0.36 * k + 0.3, 2)} for k, w in enumerate(voz.split())]
dur = pal[-1]["end"] + 0.6
tmp = tempfile.mkdtemp()
ley = os.path.join(tmp, "ley.txt")
open(ley, "w", encoding="utf-8").write("https://x.gt/ley\nDecreto\nArtículo 12. Quien denuncie tendrá un plazo de sesenta días hábiles para hacerlo.")
MS.notas_leidas = lambda carpetas=None: {"https://x.gt/ley": {"url": "https://x.gt/ley", "titulo": "Decreto", "archivo": ley, "_json": ley[:-4] + ".json"}}


def contexto():
    es = [{"n": 1, "clave": "e1", "tipo": "foto", "dur": dur, "fin_voz": dur - 0.3, "palabras": copy.deepcopy(pal), "acto": 1}]
    ctx = {"trabajo": tmp, "E": {"colores": {"bg": "#16181D", "fondo_acto2": "#0B0C0E", "ink": "#F6F2E8", "a1": "#F08A4B", "a2": "#91908D",
                                             "a3": "#975B38", "tinta_acento": "#1A1208"}},
           "es": es, "offs": [0.0], "total": dur, "Y": {}, "st": {}, "por_clave": {"e1": 0},
           "caps": [{"numero": 1, "idx": [0], "titulo": "", "ini": 0.0, "fin": dur}], "elenco": [], "respaldo": [2007, 2019, 12, 1000, 2008, 2009],
           "hechos": {}, "hechos_de": {}, "reglas": VH.REGLAS}
    C = ctx["C"] = VH.colores_v(ctx["E"])
    css = VH.CSS
    for k, v in sorted(C.items(), key=lambda kv: -len(kv[0])):
        css = css.replace("$" + k, v)
    ctx["css"] = css
    return ctx


A = [{"tipo": "termino", "dice": "La CICIG", "texto": "CICIG", "sigla": ["Comisión", "Internacional", "contra la", "Impunidad en", "Guatemala"],
      "sigla_sub": "Con la ONU · 2007–2019"},
     {"tipo": "etapas", "dice": "el caso sigue", "hoy": "Etapa intermedia", "hoy_dice": "etapa intermedia", "rotulo": "El caso"},
     {"tipo": "cifra", "dice": "Seis de cada", "valor": "6 de cada 10", "rotulo": "lo pagan en el precio", "cada100": 60},
     {"tipo": "termino", "dice": "pagan el IVA", "texto": "El IVA lo pagan las empresas",
      "tacha": {"es": "Lo paga quien compra: va dentro del precio.", "fuente": "IVA: 12 % · Ley del IVA", "dice": "en el precio"}}]
B = [{"tipo": "cifra", "dice": "Mil millones", "valor": "Q1,000 millones", "total": 1000000000, "rotulo": "de quetzales",
      "puntos": {"cada": 1000000, "rotulo": "cada punto, un millón"}, "equivale": {"texto": "un millón cada día durante mil días", "dice": "de quetzales,"}},
     {"tipo": "cambio", "dice": "La ley", "titulo": "Decreto · Artículo 12", "antes": "tendrá un plazo de treinta días hábiles",
      "despues": "tendrá un plazo de sesenta días hábiles", "url": "https://x.gt/ley", "cambio_dice": "cambió el plazo", "nota": "antes 30, ahora 60"},
     {"tipo": "trayectoria", "dice": "Rosenberg fue", "persona": "Rosenberg", "kicker": "Abogado",
      "cargos": [{"anio": "2008", "cargo": "Abogado", "dice": "fue abogado"}, {"anio": "2009", "cargo": "Asesor", "dice": "luego asesor"}]}]


def gates(golpes):
    ctx = contexto()
    P = {"mesas": [{"escenas": ["e1"], "titulo": "Para explicar", "golpes": copy.deepcopy(golpes)}]}
    mesas, f0 = MS.resolver(ctx, P)
    f, av, med = MS.revisar(ctx, P, mesas, f0)
    return [x for x in f if x.startswith(("YT16", "YT18", "YT14 m1 golpe"))], mesas, ctx


for G in (A, B):
    f, mesas, ctx = gates(G)
    assert not f, f
    html, sfx, L = VH.mesa_html_v(ctx, mesas[0], {}, [], set(), "9:16")
    assert "http" not in html.replace("data-composition", "").replace("https://x.gt", ""), "red en la mesa"
    if G is A:
        for frag in ('class="sigla"', 'class="etapas"', 'class="cien"', 'class="cree"', 'class="es"'):
            assert frag in html, frag
        assert {"teclas", "pulso", "tic", "marcador", "roce"} <= {i for _, i in sfx}, sorted({i for _, i in sfx})
    else:
        for frag in ('class="pts"', 'class="equi"', 'class="cambio"', 'class="q"', 'class="tray"', 'class="cg hoy"'):
            assert frag in html, frag
        assert {"teclas", "marcador", "roce", "pulso"} <= {i for _, i in sfx}, sorted({i for _, i in sfx})
assert MS.diferencia("un plazo de treinta días", "un plazo de sesenta días") == ("un plazo de", "treinta", "sesenta", "días")
assert MS.puntos_de({"valor": "Q1,000 millones", "total": 1000000000, "puntos": {"cada": 1000000}})[0] == 1000
assert MS.puntos_de({"valor": "Q5", "puntos": {"cada": 1}}) is None   # menos de 10 puntos

# negativos: cada gate muerde
for G, j, mut, que in ((A, 2, lambda g: g.update(cada100=40), "no corresponde"), (A, 0, lambda g: g["sigla"].pop(), "una palabra por letra"),
                       (A, 1, lambda g: g.update(hoy="Juicio", hoy_dice=None), "nunca se deduce"), (A, 1, lambda g: g.update(hoy="Apelación"), "es una de las etapas"),
                       (A, 3, lambda g: g["tacha"].update(es=""), "`tacha` lleva `es`"),
                       (B, 1, lambda g: g.update(despues="tendrá un plazo de noventa días hábiles"), "literal"),
                       (B, 2, lambda g: g["cargos"].pop(), "`cargos` son 2 a 6"), (B, 0, lambda g: g["puntos"].update(cada=7), "`puntos`")):
    gs = copy.deepcopy(G)
    mut(gs[j])
    f, _, _ = gates(gs)
    assert any(que in x for x in f), (que, f)
print("3b · para explicar: cada100, puntos, equivale, sigla, tacha, etapas, cambio y trayectoria con sus gates, HTML y sonidos · ok")
