#!/usr/bin/env python3
"""La mesa con oficio (2026-11-18): las piezas que hacen algo al entrar, sus sonidos, las entradas que no se repiten, los
tipos nuevos (regla, hilo, luz, modulo) con sus gates y la Portada A. Sin render: arma el HTML de una mesa y revisa los
datos (los gates viven en código, nunca en píxeles)."""
import copy
import os
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
import mesa as MS        # noqa: E402
import video_hf as VH    # noqa: E402

voz = ("Su amigo Luis Mendizábal le recomendó al periodista García. Las copias eran discos, ciento cincuenta discos. "
       "En dos mil nueve grabó el video y en dos mil diez habló la CICIG. Ocho meses después la comisión dijo: fue el propio "
       "Rosenberg. Señaló a cuatro personas: el presidente, su esposa, el secretario y un empresario.")
pal = [{"text": w, "start": round(0.38 * k, 2), "end": round(0.38 * k + 0.32, 2)} for k, w in enumerate(voz.split())]
dur = pal[-1]["end"] + 0.6
S = {"n": 1, "clave": "e1", "tipo": "foto", "dur": dur, "fin_voz": dur - 0.3, "palabras": pal, "acto": 2}
tmp = tempfile.mkdtemp()


def contexto():
    es = [copy.deepcopy(S)]
    ctx = {"trabajo": tmp, "E": {"colores": {"bg": "#16181D", "fondo_acto2": "#0B0C0E", "ink": "#F6F2E8", "a1": "#F08A4B", "a2": "#91908D",
                                             "a3": "#975B38", "tinta_acento": "#1A1208"}},
           "es": es, "offs": [0.0], "total": dur, "Y": {}, "st": {}, "por_clave": {"e1": 0},
           "caps": [{"numero": 1, "idx": [0], "titulo": "", "ini": 0.0, "fin": dur}], "elenco": [], "respaldo": [150, 4],
           "hechos": {}, "hechos_de": {}, "reglas": VH.REGLAS}
    C = ctx["C"] = VH.colores_v(ctx["E"])
    css = VH.CSS
    for k, v in sorted(C.items(), key=lambda kv: -len(kv[0])):
        css = css.replace("$" + k, v)
    ctx["css"] = css
    return ctx


GOLPES = [
    {"tipo": "persona", "dice": "Su amigo", "persona": "Luis Mendizábal", "cargo": "Amigo de Rosenberg", "voltea": True, "voltea_dice": "Luis Mendizábal"},
    {"tipo": "termino", "dice": "periodista García", "texto": "García", "sello": "Según su video", "sello_dice": "Las copias"},
    {"tipo": "hilo", "dice": "eran discos", "de": "Luis Mendizábal", "a": 2, "texto": "Le recomendó"},
    {"tipo": "modulo", "dice": "ciento cincuenta", "modulo": "disco", "datos": {"cantidad": 150, "texto": "copias del video"}},
    {"tipo": "luz", "dice": "En dos", "a": "García"},
]


def gates(golpes, mesa_extra=None):
    ctx = contexto()
    P = {"mesas": [dict({"escenas": ["e1"], "titulo": "La idea fue de otro", "golpes": copy.deepcopy(golpes)}, **(mesa_extra or {}))]}
    mesas, f0 = MS.resolver(ctx, P)
    f, av, med = MS.revisar(ctx, P, mesas, f0)
    return [x for x in f if x.startswith(("YT16", "YT18"))], mesas, ctx


# 1. los tipos nuevos pasan su gate y fallan cuando deben
f, mesas, ctx = gates(GOLPES)
assert not f, f
assert MS.ref_golpe(mesas[0], 2)["texto"] == "García" and MS.ref_golpe(mesas[0], "Luis Mendizábal")["tipo"] == "persona", "ref_golpe"
for mut, que in ((lambda g: g[2].update(a="Sandra Torres"), "no apunta"), (lambda g: g[2].update(a="Luis Mendizábal"), "a OTRA"),
                 (lambda g: g[4].update(a=9), "no apunta"), (lambda g: g[3].update(modulo="helicoptero"), "no está en el catálogo"),
                 (lambda g: g[1].update(sello="Según el video que grabó él"), "1 a 4 palabras")):
    gs = copy.deepcopy(GOLPES)
    mut(gs)
    f, _, _ = gates(gs)
    assert any(que in x for x in f), (que, f)
REGLA = {"tipo": "regla", "dice": "En dos mil nueve", "desde": 2009, "hasta": 2010, "marcas": [{"anio": 2009, "texto": "el video"}, {"anio": 2010, "texto": "la CICIG", "dice": "habló la CICIG"}]}
f, _, _ = gates([REGLA])
assert not f, f
for mut in (lambda r: r.update(hasta=2008), lambda r: r["marcas"].append({"anio": 1990, "texto": "x"}), lambda r: r.update(marcas=[])):
    r = copy.deepcopy(REGLA)
    mut(r)
    f, _, _ = gates([r])
    assert any("regla" in x for x in f), f
f, _, _ = gates([{"tipo": "fecha", "dice": "Ocho meses", "estilo": "calendario", "arriba": "enero 2010", "grande": "12", "desde": "2009-05-10"}])
assert any("calendario" in x for x in f), f
# un hilo y una luz no cuentan entre las piezas de la mesa (≤ 6)
f, _, _ = gates(GOLPES[:2] + [dict(tipo="termino", dice=d, texto="x") for d in ("eran discos", "ciento cincuenta", "En dos", "habló la")] + [GOLPES[4]])
assert not any("piezas en una mesa" in x for x in f), f

# 2. lo que hace el motor: el HTML de la mesa, sus sonidos y sus entradas
assert [len(x) for x in [MS.odometro("p", "150")[1]]] == [3] and MS.odometro("p", "150")[1][2][1] == 21, MS.odometro("p", "150")[1]
assert MS.odometro_cabe("Q1,250") and not MS.odometro_cabe("1.8 veces más") and not MS.odometro_cabe("12345678")
h = MS.paginas_calendario("2009-05-10", "2010-01-12")
assert h[0] == ("mayo 2009", "10", "domingo") and len(h) == 8 and h[-1][1] == "dic", h
assert VH.entrada_de({"tipo": "recorte"}, None) == "reparte" and VH.entrada_de({"tipo": "recorte"}, ("recorte", "reparte")) == "asienta"
assert VH.entrada_de({"tipo": "foto", "entrada": "desliza"}, ("x", "desliza")) == "desliza"
_, mesas, ctx = gates(GOLPES + [REGLA, {"tipo": "cita", "dice": "la comisión dijo", "texto": "fue el propio Rosenberg", "autor": "CICIG", "tapa": True, "silencio": True},
                                 {"tipo": "lista", "dice": "el presidente", "cuenta": "señalados", "items": [{"texto": "El presidente", "dice": "el presidente"}, {"texto": "Su esposa", "dice": "su esposa"}]}])
M = mesas[0]
M["golpes"] = [g for g in M["golpes"]]
html, sfx, L = VH.mesa_html_v(ctx, M, {}, [], set(), "9:16")
ids = {i for _, i in sfx}
for s in ("roce", "papel", "sello", "cuerda", "disco", "lampara", "tic", "pulso", "teclas", "_silencio", "grave"):
    assert s in ids, (s, sorted(ids))
for frag in ('class="flip"', 'class="dorso"', "MESA_MODULOS[\"disco\"]", 'class="sello cond"', "-hilo", 'class="pz luz"', 'class="regla"', "w tapa", 'class="pz contador"',
             'class="superficie sup-corcho"'):
    assert frag in html, frag
assert "http" not in html.replace("data-composition", "")
# 3. la Portada A: el duotono, el número de la parte y el sello; lisa con `"portada": false`
ctx["E"]["serie"] = {"parte": 2, "de": 5}
os.makedirs(os.path.join(tmp, "fotos"), exist_ok=True)
MS.fichas = VH.fichas = lambda t: {"f1": {"archivo": "fotos/f1.jpg", "credito": "Foto: X"}}
a = VH.sangre_html(ctx, VH.FORMATOS["9:16"], "f1", None, 0.0, 2.0, "sangre", {"sello": "EXPEDIENTE", "sello_sub": "MAYO · 2009"}, "9:16")
assert "02<span>/05</span>" in a and "EXPEDIENTE" in a and "sangre-tinte" in a and "grayscale(1)" in a, a
b = VH.sangre_html(ctx, VH.FORMATOS["4:5"], "f1", None, 0.0, 2.0, "sangre", False, "4:5")
assert "sg-num" not in b and "sangre-tinte" not in b and "grayscale" not in b, b
# una cita grabada Y tapada: barras y letra claras sobre la tarjeta oscura (P1 de Rosenberg, 2026-11-18: salía tinta sobre tinta)
assert ".cita.grab .w.tapa{color:$papel" in VH.CSS
print("mesa con oficio: gates de regla, hilo, luz, módulo, calendario y sello · sonidos y entradas · Portada A · ok")
