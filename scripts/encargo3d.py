#!/usr/bin/env python3
"""encargo3d.py — el modo ENCARGO del motor de /video-3d: lo que cambia cuando el video es de un cliente.

Lo usan video3d.py (gates y maqueta), maqueta3d.py (la capa) y encargo.py (que prepara el TRABAJO). No es un comando.
Un TRABAJO de encargo trae `modo: "encargo"` y en `encargo` lo que manda el proyecto:

  {proyecto, video, capitulo, de, ultimo, formatos, voz, subtitulos, huella, escenas: [{n, texto, en_pantalla}], cierre: {frase, contacto},
   pronunciacion: {texto: lectura}, marca: {nombre, logo, placa, acento}}

Qué cambia frente a un video de las redes del usuario:
  · No rigen las reglas de redes (NO_RIGE): el gancho de ≤ 6 s con «Guatemala», la frase final, el caption, la palabra clave,
    la rotación de ganchos, música y paletas. Lo que es calidad de la maqueta sí rige, igual que siempre.
  · La capa va sin «Sígueme», sin handle, sin redes, sin barra de progreso y sin subtítulos quemados (van en el .srt, salvo
    `subtitulos: true`); el cierre es la tarjeta del cliente (logo o nombre, frase y contacto).
  · EN3: la voz del guion 3D es, palabra por palabra, la que el cliente aprobó; lo que aprobó que se lee, se lee; y ningún
    texto lleva una cifra que no salga de su documentación.
"""
import os
import re
import unicodedata

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FORMATOS = ("16:9", "9:16", "4:5", "1:1")
NO_RIGE = re.compile(
    r"^(C3D6 (la voz del gancho|«Guatemala» se oye|el gancho lleva titular|el gancho es un evento|la portada )"
    r"|C3D8 (?!el cierre no nombra fuentes|el cierre: |el cierre lleva `final`|`velo_)|C3D10 (?!el cierre lleva su clave)"
    r"|C3D3 escena \d+: la voz nombra «Este»"   # «Este tanque…» no es el punto cardinal, y el texto aprobado no se reescribe
    r"|C3D24|G3D2|R17|R18|V5 |V19|V2 caption|ROTACIÓN|3C13)")
SOLO_AVISA = re.compile(r"^C3D13 ")   # el cliente aprobó el orden: volver a un lugar puede ser lo correcto

# La zona de un encargo SIN subtítulos quemados: la banda de abajo queda libre para el mundo y las cifras. Sin barra de
# progreso, el titular sube. Solo lo que cambia frente a maqueta3d.ZONAS.
ZONA = {
    "9:16": {"tit_y": 226, "banda_sin": 215, "cifra_fin": 1540, "fin_marcas": 1560, "pie_y": 1584, "centro_y": 960, "sombra_abajo": 360},
    "4:5": {"tit_y": 70, "banda_sin": 60, "cifra_fin": 1226, "fin_marcas": 1250, "pie_y": 1284, "centro_y": 730, "sombra_abajo": 240},
    "16:9": {"tit_y": 72, "banda_sin": 60, "cifra_fin": 976, "fin_marcas": 990, "pie_y": 1018, "centro_y": 580, "sombra_abajo": 180},
    "1:1": {"tit_y": 66, "banda_sin": 56, "cifra_fin": 976, "fin_marcas": 994, "pie_y": 1018, "centro_y": 590, "sombra_abajo": 180},
}


def es(st):
    return (st or {}).get("modo") == "encargo"


def de(st):
    return (st or {}).get("encargo") or {}


def formatos(st):
    return [f for f in FORMATOS if f in (de(st).get("formatos") or [])]


def formatos_m(m, pedidos=("9:16", "4:5")):
    """Los formatos de una maqueta: los de siempre («ambos» = 9:16 y 4:5), o los que contrató el cliente si es un encargo."""
    propios = ((m or {}).get("encargo") or {}).get("formatos")
    return list(propios) if propios and list(pedidos) == ["9:16", "4:5"] else list(pedidos)


def llano(t):
    return " ".join(str(t or "").split())


def norm(t):
    t = unicodedata.normalize("NFD", str(t or "").lower())
    return " ".join(re.findall(r"[a-z0-9]+", "".join(c for c in t if not unicodedata.combining(c))))


def grafias(st):
    """La pronunciación que el cliente aprobó, solo para este proceso: nunca al archivo público design/voz/grafias.json."""
    import numeros_es as NE
    NE.grafias().update(de(st).get("pronunciacion") or {})


def filtrar(fallas, avisos, st=None):
    """Lo que no rige en un encargo sale de las dos listas; C3D13 pasa a aviso. Un número dentro de un texto que el cliente aprobó
    para la pantalla ya lo revisó EN2 contra su ficha («1. Cierre · 2. Ventile» son pasos, no cifras): C3D5 no lo repite."""
    lee = {norm(x.get("en_pantalla")) for x in de(st).get("escenas") or []} - {""}

    def visto(x):
        m = re.match(r"^C3D5 .*?«(.+)» lleva un número sin respaldo", x)
        return bool(m) and norm(m.group(1)) in lee
    f = [x for x in fallas if not NO_RIGE.match(x) and not visto(x)]
    return [x for x in f if not SOLO_AVISA.match(x)], [x for x in avisos if not NO_RIGE.match(x)] + [x for x in f if SOLO_AVISA.match(x)]


def en_pantalla(escenas):
    """[(escena del cliente, clase, texto)] de todo lo que la maqueta escribe."""
    out = []
    for e in escenas:
        k = e.get("cliente")
        ti = e.get("titular") or {}
        out += [(k, "titular", ti[c]) for c in ("texto", "kicker") if ti.get(c)]
        for clase in ("marcas", "cifras", "anotaciones"):
            for o in e.get(clase) or []:
                t = llano(" ".join(str(o[c]) for c in ("valor", "rotulo", "texto", "sub") if o.get(c)))
                t = llano(" ".join([t] + [str(x.get("texto") or "") for x in o.get("de") or [] if isinstance(x, dict)]) if isinstance(o.get("de"), list) else t)
                if t:
                    out.append((k, clase[:-1], t))
    return out


def gates(g, st):
    """EN3 → (fallas, avisos). El guion 3D reparte lo aprobado en tomas; no lo reescribe."""
    f, av, E = [], [], de(st)
    esc, aprobadas = g.get("escenas") or [], E.get("escenas") or []
    nums = [x["n"] for x in aprobadas]
    sueltas = [e.get("n") for e in esc if e.get("cliente") not in nums]
    if sueltas:
        f.append("EN3 las escenas %s no dicen de qué escena del guion aprobado salen (`cliente`: %s)" % (", ".join(map(str, sueltas)), ", ".join(map(str, nums))))
        return f, av
    orden = [e["cliente"] for e in esc]
    if orden != sorted(orden):
        f.append("EN3 las escenas del cliente van en su orden (hoy: %s)" % ", ".join(map(str, orden)))
    pantalla = en_pantalla(esc)
    for x in aprobadas:
        voz = llano(" ".join(e.get("texto") or "" for e in esc if e.get("cliente") == x["n"]))
        if voz != llano(x["texto"]):
            a, b = llano(x["texto"]).split(), voz.split()
            k = next((i for i, (p, q) in enumerate(zip(a, b)) if p != q), min(len(a), len(b)))
            f.append("EN3 escena %s del cliente: la voz no es la aprobada desde la palabra %d (aprobado «…%s», guion 3D «…%s»): el texto está bloqueado"
                     % (x["n"], k + 1, " ".join(a[max(0, k - 2):k + 5]), " ".join(b[max(0, k - 2):k + 5])))
        lee = x.get("en_pantalla")
        escrito = {w for k, _c, t in pantalla if k == x["n"] for w in norm(t).split()}
        if lee and set(norm(lee).split()) - escrito:   # puede ir repartido: «40 kg de estiércol» y «120 litros de agua», dos cifras
            f.append("EN3 escena %s del cliente: aprobó que se lee «%s» y ninguna toma lo escribe completo (en su `titular`, sus marcas o sus cifras)" % (x["n"], lee))
    dichos = {x["n"]: set(norm(x["texto"] + " " + (x.get("en_pantalla") or "")).split()) for x in aprobadas}
    extra = [t for k, _c, t in pantalla if k in dichos and set(norm(t).split()) - dichos[k]]
    if extra:
        av.append("EN3 en pantalla hay textos que no están en el guion aprobado; el cliente los ve en el storyboard: %s" % " · ".join("«%s»" % t for t in dict.fromkeys(extra)))
    mudas = [str(n) for n in nums if not any(llano(e.get("movimiento")) for e in esc if e.get("cliente") == n)]
    if mudas:
        f.append("EN3 falta `movimiento` en las escenas %s del cliente: una oración llana de qué se mueve, para su storyboard" % ", ".join(mudas))
    if not (isinstance(g.get("estilo"), dict) and llano(g["estilo"].get("para_cliente"))):
        f.append("EN3 falta `estilo.para_cliente`: cómo se va a ver y por qué, en una o dos oraciones sin términos técnicos")
    c = next((e for e in esc if e.get("tipo") == "cierre"), {})
    if E.get("ultimo") and llano(c.get("final")) != llano((E.get("cierre") or {}).get("frase")):
        f.append("EN3 el cierre dice «%s» y el cliente aprobó «%s»" % (llano(c.get("final")), llano((E.get("cierre") or {}).get("frase"))))
    if g.get("handle") or (g.get("caption") or {}):
        f.append("EN3 un encargo no lleva `handle` ni `caption`: no es una pieza de las redes del usuario")
    return f, av


def digesto(st, trabajo, para):
    """Lo que el director y el crítico necesitan del encargo: lo aprobado, lo que se puede dibujar y los otros capítulos."""
    import json
    E, M = de(st), de(st).get("marca") or {}
    print("\n## EL ENCARGO: el guion que aprobó el cliente (CERRADO: ni una palabra cambia)\n")
    if E.get("de", 1) > 1:
        print("Capítulo %s de %s del mismo video%s.\n" % (E["capitulo"], E["de"], "" if E.get("ultimo") else " (no es el último: sin tarjeta final ni despedida; sigue el capítulo siguiente)"))
    for x in E.get("escenas") or []:
        print("- **escena %s** (`cliente: %s`) · voz: «%s»" % (x["n"], x["n"], llano(x["texto"])))
        print("    se ve: %s%s%s" % (x.get("se_ve") or "—", " · SE LEE: «%s»" % x["en_pantalla"] if x.get("en_pantalla") else " · no se lee nada",
                                    " · datos: %s" % ", ".join("`%s`" % d for d in x["datos"]) if x.get("datos") else ""))
    c = E.get("cierre") or {}
    if E.get("ultimo") and c:
        print("- tarjeta final (la pone el script): `final` = «%s» · contacto «%s»" % (c.get("frase", ""), c.get("contacto", "")))
    print("\nFormatos contratados: %s · color del cliente: %s · subtítulos: %s" % (
        ", ".join(formatos(st)), M.get("acento") or "no dio (rige la paleta)", "quemados" if E.get("subtitulos") else "aparte, en el .srt"))
    if E.get("pronunciacion"):
        print("Pronunciación (ya aplicada; el texto no cambia): %s" % " · ".join("%s → %s" % kv for kv in E["pronunciacion"].items()))
    r = os.path.join(trabajo, "verificacion_cliente.json")
    if os.path.isfile(r):
        with open(r, encoding="utf-8") as fh:
            hs = json.load(fh).get("hechos") or []
        print("\n## Lo que se puede dibujar (sus ids van en `escena.sostiene` y en `hechos`; lo demás, genérico o no se dibuja)\n")
        for h in hs:
            print("- `%s` · %s (%s)" % (h["id"], llano(h.get("hecho") or h.get("texto")), h.get("fuente") if isinstance(h.get("fuente"), str) else "documentos del cliente"))
    m = re.search(r"-c(\d+)$", os.path.basename(trabajo))
    if m and para == "director":   # el mismo video: mismo estilo y, si vuelve a un lugar, el mismo mundo
        for k in range(1, int(E.get("de") or 1) + 1):
            rg = os.path.join(os.path.dirname(trabajo), os.path.basename(trabajo)[:m.start()] + "-c%d" % k, "guion.json")
            if k != int(m.group(1)) and os.path.isfile(rg):
                with open(rg, encoding="utf-8") as fh:
                    g = json.load(fh)
                es_ = g.get("estilo")
                print("\nEl capítulo %d ya está hecho: estilo `%s`, mundos %s. Es el MISMO video: mismo estilo y, si vuelves a un lugar, copia su mundo de `%s`."
                      % (k, es_.get("id") if isinstance(es_, dict) else es_, ", ".join("`%s`" % x for x in (g.get("mundos") or {"mundo": 1})), rg))


def capa(maqueta, st, cierre_x, total, velo=None):
    """Convierte la capa de redes en la del cliente (al final de video3d.construir). `velo`: el segundo que pidió el guion."""
    E, C = de(st), maqueta["capa"]
    M = E.get("marca") or {}
    for k in ("seguir", "handle", "progreso", "aviso"):
        C.pop(k, None)
    C["subs"] = bool(E.get("subtitulos"))
    fin = total
    if E.get("ultimo") and cierre_x:
        t = velo if velo is not None else max(cierre_x["off"], min(cierre_x["off"] + cierre_x["fin_voz"] - 0.2, total - 3.2))
        ci = E.get("cierre") or {}
        C["cierre"] = {"t": round(t, 3), "frase": ci.get("frase") or "", "marca": {k: v for k, v in (
            ("nombre", M.get("nombre")), ("logo", M.get("logo")), ("placa", M.get("placa")), ("contacto", ci.get("contacto"))) if v}}
        fin = t
    else:
        C.pop("cierre", None)
    for tr in maqueta.get("tramos") or [maqueta]:
        for k in ("marcas", "anotaciones"):
            for o in tr.get(k) or []:
                o["hasta"] = min(o["hasta"], round(fin, 3))
    for k in ("titulares", "cifras"):
        for o in C.get(k) or []:
            o["hasta"] = min(o["hasta"], round(fin, 3))
    maqueta["encargo"] = {"formatos": formatos(st), **({"acento": M["acento"]} if M.get("acento") else {})}
    return maqueta


# ---------------------------------------------------------------- lo que usa maqueta3d.py
def zona(Z, m, formato):
    """La zona de un encargo sin subtítulos quemados (en sitio)."""
    if m.get("encargo") and not (m.get("capa") or {}).get("subs") and formato in ZONA:
        Z.update(ZONA[formato])
    return Z


def html_cierre(ci, esc):
    """La tarjeta final: logo (o nombre), frase y contacto. Entra con el velo y se queda quieta."""
    M = ci["marca"]
    logo = '<img src="assets/logo%s" alt="">' % os.path.splitext(M["logo"])[1].lower() if M.get("logo") else ""
    cab = '<div class="mlogo%s">%s</div>' % (" placa" if M.get("placa") else "", logo) if logo else '<div class="mnombre">%s</div>' % esc(M.get("nombre") or "")
    frase = "".join("<span>%s</span>" % esc(p["text"]) for p in ci["palabras"])
    return ('<div class="col marca">%s<div class="frase">%s</div><div class="sigue">%s</div></div>'
            % (cab, frase, '<div class="mcontacto">%s</div>' % esc(M["contacto"]) if M.get("contacto") and (logo or norm(M["contacto"]) != norm(M.get("nombre"))) else ""))


CSS = """
/* ENCARGO (scripts/encargo3d.py): la tarjeta final del cliente, centrada. Solo en maquetas con `encargo` */
#cierre .col.marca { top: 0; left: 0; width: var(--w); height: var(--h); padding: 0 var(--izq); align-items: center; justify-content: center; text-align: center; gap: calc(var(--cierre-gap) * .8); }
#cierre .marca .mlogo img { display: block; max-width: calc(var(--w) * .42); max-height: calc(var(--h) * .22); }
#cierre .marca .mlogo.placa { padding: 34px 44px; background: var(--ink); border-radius: var(--radio); }
#cierre .marca .mnombre { font: 800 calc(var(--frase-px) * .62)/1.1 Archivo, sans-serif; padding-bottom: 18px; border-bottom: 5px solid var(--acento); }
#cierre .marca .frase { max-width: calc(var(--w) * .8); text-wrap: balance; }
#cierre .marca .mcontacto { font: 600 34px/1.35 Archivo, sans-serif; white-space: pre-line; }
"""


def contraste(a, b):
    def lum(h):
        h = h.lstrip("#")
        c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
        c = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    x, y = sorted((lum(a), lum(b)), reverse=True)
    return (x + 0.05) / (y + 0.05)


def acento_legible(color, fondo, minimo=4.0):
    """El color del cliente con su mismo tono, aclarado solo lo que haga falta para leerse sobre el fondo de la paleta."""
    import colorsys
    h = color.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    ho, li, sa = colorsys.rgb_to_hls(r, g, b)
    out = color
    while contraste(out, fondo) < minimo and li < 0.95:
        li += 0.01
        out = "#" + "".join("%02X" % round(255 * x) for x in colorsys.hls_to_rgb(ho, li, sa))
    return out


def paleta_cercana(color, paletas):
    """La paleta de la casa cuyo acento tiene el tono más parecido al del cliente (un gris va a la de acento menos saturado)."""
    import colorsys

    def hls(c):
        c = c.lstrip("#")
        return colorsys.rgb_to_hls(*(int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)))
    h0, _l, s0 = hls(color)

    def lejos(p):
        h, _l2, s = hls(p["acento"])
        d = abs(h - h0)
        return min(d, 1 - d) + 0.15 * abs(s - s0) if s0 > 0.12 else s
    return min(sorted(paletas), key=lambda k: lejos(paletas[k]))
