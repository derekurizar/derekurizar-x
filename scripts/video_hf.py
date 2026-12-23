#!/usr/bin/env python3
"""video_hf.py — el video vertical (9:16 y 4:5) como «mesa de archivo», dibujado y renderizado con HyperFrames.

Es el mismo lenguaje del 16:9 de /youtube-long (scripts/youtube_hf.py, núcleo en scripts/mesa.py) llevado al cuadro
vertical (usuario, 2026-11-14): con cada oración de la voz ENTRA en pantalla lo que la voz nombra y, una vez puesto, se
queda quieto. La cámara no se mueve ni se escala nada para aparentar ritmo.

Lo propio del vertical:
  · el cuadro: golpe de arriba y barra de progreso, mesa dentro de la zona segura de TikTok, Reels y Shorts, subtítulos
    palabra por palabra debajo, «Sígueme» a mitad, cierre en dos pantallas con «Sígueme en», logos y usuarios;
  · el repliegue: en 1080×1920 caben pocas piezas; cuando la siguiente no cabe, las de al frente pasan DE UN CORTE a su
    versión compacta arriba (nunca se anima la escala, nunca para dar ritmo: solo cuando entra otra pieza);
  · el tiempo de lectura (MV8): un texto queda al frente ≥ 0.5 s + 0.3 s por palabra antes de replegarse o barrerse; la
    cita y el documento que la voz lee no cuentan (se entintan o se subrayan con la voz).

El guion visual es TRABAJO/plano.json, con el mismo esquema del 16:9 (mesas → golpes con `dice`), sin `x` ni `y`: el
motor coloca por regla. Gates MV1–MV25 sobre los datos (nunca sobre píxeles): `plano --check`. Con la foto del gancho (la del
protagonista), el cuadro 0 la muestra a sangre y un corte la deja en la mesa (m225, MV22).

Uso:
  video_hf.py piloto ORIGEN --trabajo DESTINO        copia un TRABAJO ya producido (misma voz) para rehacerlo en mesa
  video_hf.py importar-plano TRABAJO --de SESION_YT --parte N   trae del plano del 16:9 los golpes de esa parte
  video_hf.py borrador TRABAJO                        plano.borrador.json desde lo que ya traen las escenas
  video_hf.py plano TRABAJO [--check] [--hoja] [--borrador]
  video_hf.py tableros TRABAJO [--fps 30]             las escenas que son tablero, grabadas limpias con el motor propio (y las maquetas)
  video_hf.py maquetas TRABAJO [--fps 30] [--todo]    las mesas con maqueta 3D → clips_maqueta/<mesa>.mp4 (maqueta3d.py en modo pieza)
  video_hf.py proyecto TRABAJO [--formato 9:16|4:5]   TRABAJO/hf/<9x16|4x5>/ (un proyecto de HyperFrames)
  video_hf.py revisar TRABAJO [--formato F]           hyperframes check + hoja de contacto por mesa
  video_hf.py audio TRABAJO                           voz + música + efectos del plano a −14 LUFS; .srt
  video_hf.py render TRABAJO [--formato F] [--calidad looks]    SIEMPRE --workers 1
                     [--por-tramos]                              piloto: por tramos con caché (scripts/mesa_tramos.py; o MESA_TRAMOS=1)
  video_hf.py montar TRABAJO [--formato F]            salida/video.mp4 (9:16) o salida/video_4x5.mp4

Exit 0 ok · 1 falla · 2 uso.
"""
import argparse
import glob
import json
import os
import re
import shutil
import subprocess
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import video as VD   # noqa: E402
import mesa as MS    # noqa: E402
from mesa import (LEAD, FPS, HF_VERSION, leer, escribir, rel, falla, esc, cuadro, fichas, buscar, segmentos, eventos_de, lectura,   # noqa: E402
                  retrato_de, renglones, tam_nombre, atlas, doc_de, Mesa, dibujar, colores, enlazar, hf, resumen_golpe, VD_mmss, numeros,
                  CSS_OFICIO, colores_mesa, mezcla, MINI, usa_miniaturas, tres_js, SUPERFICIE_ACTO, ENTRADA_TIPO, entrada_de)

# ---------- el cuadro ----------
# arriba = y de la cabecera · x0–x1 = columna de la mesa (x1b bajo yb: ahí empiezan los iconos de la app) · y1 = fin de la mesa
FORMATOS = {
    "9:16": {"id": "9x16", "w": 1080, "h": 1920, "arriba": 226, "x0": 85, "x1": 1023, "x1b": 876, "yb": 1070, "y1": 1370, "subs": 1400, "subs_cierre": 1500,
             "salida": "video.mp4", "segs": "segs_mesa"},
    "4:5": {"id": "4x5", "w": 1080, "h": 1350, "arriba": 70, "x0": 85, "x1": 995, "x1b": 995, "yb": 10 ** 6, "y1": 1090, "subs": 1120, "subs_cierre": 1150,
            "salida": "video_4x5.mp4", "segs": "segs_mesa_4x5", "escala": 0.87},   # la mesa del 4:5 es más baja: todo a escala, mismo reparto
}
TABLEROS_V = ("explica", "tarjeta", "cuenta", "hemiciclo", "vias", "deptos", "ranking", "mapa", "escala", "tiempo", "lupa", "cortina", "adivina")
# /congreso en HyperFrames (2026-11-18): con la miniatura 3D del pleno en la biblioteca, la escena `hemiciclo` deja de ser un
# tablero del motor propio y es una mesa de piezas: el minihemiciclo con los votos oficiales y las fichas de los nombrados
HEMICICLO_3D = "minihemiciclo"
if MS.modulos().get(HEMICICLO_3D):
    TABLEROS_V = tuple(t for t in TABLEROS_V if t != "hemiciclo")
TABLERO_FUERA_V = ("arriba", "chip", "ejemplo")         # lo que la mesa vertical pone por su cuenta (además de youtube.TABLERO_FUERA)
TABLERO_RECORTE_V = "crop=950:1040:65:60"   # la columna segura de la página 4:5 (x 85–995, hasta donde irían los subtítulos)
TABLERO_LADOS = (950, 1040)
# las reglas de los gates que cambian frente al 16:9 (mesa.regla)
PIEZAS_V = ("red", "barra")   # las piezas compuestas propias del vertical (dibujar_red, dibujar_barra); las demás las dibuja mesa.dibujar
BARRAS_MIN, BARRAS_MAX = 2, 5   # la pieza `barra`: la comparación de 2 a 5 valores (la cifra con su medida)
BARRA_FILA = 128
PIEZAS_NUEVAS_V = MS.PIEZAS_OFICIO   # la mesa con oficio (2026-11-18): regla de años, módulo del constructor
                                                                         # (video/mesa/modulos/) y las piezas para explicar (3b)
import anuncio as AN   # la pausa de anuncio y el mensaje del cierre (referencias/flujo-anuncio.md)

REGLAS = {"MESA_S": (3.0, 24.0), "MESA_PIEZAS": 6, "HUECO_MAX_S": 4.0, "ENTRE_GOLPES_S": 0.4, "FOTO_USOS_MAX": 1, "FOTO_SEPARACION_S": 0,
          "PROPIAS": ("cierre", AN.TIPO, "temario"), "TABLERO": TABLEROS_V, "TIPOS": MS.TIPOS + PIEZAS_V + PIEZAS_NUEVAS_V + MS.MARCAS_MESA, "ARCHIVO": MS.ARCHIVO + ("red", "cambio"),
          "TABLERO_PIEZAS": ("tarjeta",),   # m320: la tarjeta puede contarse con piezas (`"tablero": false` en la mesa: una `barra`)
          "TABLERO_SOLO": True, "HUECO_TABLERO_S": 6.0,
          # la maqueta 3D (mesa.py): un clip del lienzo del tablero para los dos formatos; en un vertical caben pocas
          "MAQUETA_LIENZO": TABLERO_LADOS, "MAQUETA_CARPETA": "clips_maqueta", "MAQUETAS_MAX": 2, "MAQUETAS_CAP_MAX": None,
          # los pasos propios de cada tablero del vertical (los eventos que `tiempos` escribe en la escena)
          "EVENTOS_TABLERO": MS.EVENTOS_TABLERO + ("renglon", "resultado", "resalta", "item", "ventana", "punto", "pildora", "figuras", "destacadas", "anio",
                                                    "conteo_fin", "llenar", "umbral", "barras", "plano", "capa", "arista", "persona", "valor", "linea")}   # el tablero conserva el ritmo con que se aprobó su animación (V10: ≤ 6 s)
ATRIBUYE = re.compile(r"\b(segun|para la acusacion|para la fiscalia|dijo|dijeron|afirmo|afirmaron|senalo|senalaron|acuso|acusaron|sostuvo|sostuvieron|a juicio de)\b")
RED_NIVELES, RED_POR_NIVEL, RED_ACUSADORES = 3, 2, 2
RED_CARTA, RED_ALTO, RED_PASO = 380, 164, 226   # una carta de la jerarquía: ancho, alto y paso entre niveles
CODIGOS = {"YT13": "MV1", "YT14": "MV2", "YT15": "MV3", "YT16": "MV4", "YT17": "MV5", "YT18": "MV6", "YT19": "MV7",
           "YT20": "MV15", "YT21": "MV16", "YT22": "MV17", "YT23": "MV18", "YT24": "MV19"}   # la maqueta 3D (mesa.revisar_maqueta)
MAQUETA_MARGEN = 26        # px del marco de la maqueta a la pieza que cae encima (a la escala del formato)
MAQUETA_PIE_PX = 22        # el pie del marco (la atribución de los geodatos y el `aviso` si lo hay): letra de crédito
MAQUETA_GOLPE_ALTO = 0.35  # una pieza sobre la maqueta no tapa más de esta fracción de su alto
LECT_BASE, LECT_PALABRA, LECT_MIN = 0.5, 0.3, 1.0   # MV8: segundos al frente = 0.5 + 0.3 × palabras que la voz no dice (nunca menos de 1 s)
PILA_LEGIBLES, PILA_COMPACTAS = 3, 2   # MV9 (no es un gate): 3 piezas en fila al frente, más una chica al lado de la tercera (4), y 2 compactas arriba
ESCALA_MIN = 0.72                      # MV11: una pieza no se dibuja a menos de esto de su tamaño
CIFRA_PX_MIN = 84                      # MV10: el valor de una cifra no se achica a menos de esto para caber en su renglón
COMPACTA_ANCHO = 388                   # dos compactas caben lado a lado en la columna
ANCHO_PIEZA = 791                      # el ancho de la columna segura completa (x 85–876)
SEGUIR_S = 3.4
GIROS_V = [-1.5, 2, -1, 1.5, -2, 1]   # en vertical las hojas van casi derechas: un giro mayor pisa el texto de la vecina
BUCLE_S = VD.BUCLE_S   # el cierre en bucle: el cuadro 0 del gancho vuelve al final (TikTok repite el video)
MESES = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split()
DOC_V = {"pagina": 938, "portada": 600, "portada_h": 620, "tab": (48, 640)}

CSS = """
@font-face{font-family:'Archivo';font-weight:100 900;font-stretch:62% 125%;src:url('assets/fonts/archivo-wdth.woff2') format('woff2')}
@font-face{font-family:'JetBrains Mono';font-weight:100 800;src:url('assets/fonts/jetbrains-mono-var.woff2') format('woff2')}
@font-face{font-family:'Instrument Serif';font-style:italic;font-weight:400;src:url('assets/fonts/instrument-serif-400i.woff2') format('woff2')}
#root{position:absolute;inset:0;font-family:'Archivo',sans-serif;color:$tinta;--papel:$papel;--papel2:$papel2;--tinta:$tinta;--acento:$acento;--gris:$gris;--cafe:$cafe;--mesa:$mesa;--mesa2:$mesa2;--sepia:$sepia;--sepia2:$sepia2;--filo:$filo;--filo2:$filo2;--kraft:$kraft;$minivars}
""" + CSS_OFICIO + """
.pz{position:absolute}
.mov{position:relative}
.pila{position:relative;box-shadow:0 30px 60px rgba(0,0,0,.6),0 5px 12px rgba(0,0,0,.45)}
.velo{position:absolute;inset:0;background:$sombra;opacity:0;pointer-events:none}
.cond{font-family:'Archivo',sans-serif;font-stretch:62%;font-weight:800;text-transform:uppercase;line-height:.94;letter-spacing:.005em}
.mono{font-family:'JetBrains Mono',monospace;text-transform:uppercase;letter-spacing:.1em}
.foto{background:$papel;padding:14px 14px 0}
.foto .im{position:relative;overflow:hidden}
.foto .im img{display:block;position:absolute;object-fit:cover}
.foto .pie{padding:12px 6px 14px}
.foto .pie b{display:block;font-weight:650;font-size:36px;line-height:1.12}
.foto .pie span{display:block;margin-top:6px;font-family:'JetBrains Mono',monospace;font-size:22px;color:$sepia;white-space:nowrap;overflow:hidden}
.ficha{background:$papel;padding:26px 32px 28px;border-top:12px solid $cafe}
.ficha.per{display:flex;gap:26px;align-items:flex-start}
.ficha .ret{flex:none;width:210px;height:250px;position:relative;overflow:hidden;background:$papel2}
.ficha .ret img{position:absolute;display:block}
.ficha .k{font-size:28px;line-height:1.2;color:$sepia;font-weight:600}
.ficha .n{margin-top:10px}
.ficha .r{margin-top:12px;font-size:42px;font-weight:500;line-height:1.18;color:$sepia2}
.ficha .f,.cifra .f,.recorte .f,.cita .f{margin-top:14px;font-family:'JetBrains Mono',monospace;font-size:22px;color:$sepia}
.fecha{background:$papel;padding:10px}
.fecha .in{border:5px solid $tinta;padding:14px 26px 8px;text-align:center}
.fecha .s{font-size:28px;font-weight:700}
.fecha .b{font-size:170px;white-space:nowrap}
.cal{background:$papel;text-align:center;position:relative}
.cal .hoja{position:absolute;left:0;top:0;right:0;bottom:0;background:$papel;border-bottom:2px solid $papel2}
.cal .top{background:$cafe;color:$papel;font-size:44px;padding:10px 0 8px}
.cal .mes{font-size:160px;padding:18px 0 0}
.cal .sub{font-size:28px;font-weight:700;padding:0 0 18px;color:$sepia2}
.cifra{background:$mesa2;border:1px solid $filo;padding:22px 34px 26px;color:$papel}
.cifra .v{color:$acento;white-space:nowrap}
.cifra .l{font-size:56px;margin-top:2px}
.cifra .f{color:$gris}
.cifra.cr .v{color:$papel}
.cifra.cr .cuad i{background:$papel}
.recorte{background:$papel2;padding:26px 30px 28px}
.recorte .cab{display:flex;justify-content:space-between;align-items:baseline;border-bottom:4px solid $tinta;padding-bottom:10px}
.recorte .cab .m{font-size:46px}
.recorte .cab .d{font-family:'JetBrains Mono',monospace;font-size:22px;color:$sepia2}
.recorte .t{font-size:60px;margin-top:18px;text-transform:none;line-height:1}
.recorte .x{font-size:44px;line-height:1.25;margin-top:16px;font-weight:450;color:$sepia2}
.doc-txt .cab{display:block}
.doc-txt .cab .d{margin-top:6px}
.hl{background-image:linear-gradient($acento,$acento);background-repeat:no-repeat;background-size:0% 100%;-webkit-box-decoration-break:clone;box-decoration-break:clone;padding:2px 0}
.nota{background:$acento;padding:22px 30px 20px}
.nota .cond{font-size:96px}
.nota.cr{background:$papel}
.cita{background:$papel;padding:34px 40px 34px;border-left:14px solid $cafe}
.cita .q{font-size:56px;line-height:1.22;font-weight:600;color:#a89a80}
.cita .a{margin-top:22px;font-size:50px}
.cita .c{margin-top:6px;font-size:34px;color:$sepia2;font-weight:500}
.doc{background:$hoja;position:relative;overflow:hidden}
.doc img{display:block;position:absolute}
.doc .marca{position:absolute;background:$acento;mix-blend-mode:multiply;opacity:.85}
.docf{background:$papel;padding:22px 26px 24px;display:flex;gap:24px;align-items:flex-start;border-top:12px solid $cafe}
.docf .mini{flex:none;position:relative;overflow:hidden;background:$hoja;box-shadow:0 6px 14px rgba(0,0,0,.35)}
.docf .mini img{position:absolute;display:block}
.docf .mini .marca{position:absolute;background:$acento;mix-blend-mode:multiply;opacity:.85}
.docf .k{font-family:'JetBrains Mono',monospace;text-transform:uppercase;letter-spacing:.08em;font-size:22px;color:$sepia;white-space:nowrap;overflow:hidden}
.docf .t{font-size:40px;margin-top:6px}
.docf .x{line-height:1.2;font-weight:600;margin-top:14px}
.tab{position:absolute;background:$tinta;color:$papel;padding:12px 22px 10px;max-width:700px}
.tab .cond{font-size:48px}
.tab .mono{font-size:22px;color:$acento;margin-bottom:4px}
.barras{background:$mesa2;border:1px solid $filo;padding:24px 34px 22px;color:$papel}
.barras .h{font-size:44px;margin-bottom:14px}
.barras .fi{height:114px;position:relative}
.barras .et{font-size:44px;display:flex;justify-content:space-between;align-items:baseline;gap:20px}
.barras .et .v{font-size:52px;white-space:nowrap}
.barras .pi{position:relative;height:30px;margin-top:10px;background:$filo}
.barras .pi b{position:absolute;left:0;top:0;bottom:0;background:$papel;transform-origin:0 50%}
.barras .ac .pi b{background:$acento}.barras .ac .v{color:$acento}
.barras .f{margin-top:12px;font-family:'JetBrains Mono',monospace;font-size:22px;color:$gris}
.mapa{background:$papel2;padding:16px}
.mapa svg{display:block;background:$mar}
.mapa .tierra{fill:$tierra;stroke:$costa;stroke-width:.8}
.mapa .gt{fill:$cafe;stroke:$tinta;stroke-width:1.2}
.mapa text{font-family:'Archivo',sans-serif;font-stretch:62%;font-weight:800;fill:$tinta;text-transform:uppercase}
.pizarra{background:$mesa2;border:3px solid $filo2;overflow:hidden}
.maqueta{overflow:hidden}
.mq-pie{position:absolute;font-family:'JetBrains Mono',monospace;font-size:22px;line-height:1.3;color:$gris}
.chip{display:inline-block;background:$papel;padding:16px 26px 12px;box-shadow:0 18px 36px rgba(0,0,0,.55);white-space:nowrap}
.chip .cond{font-size:52px}
.chip.ac{background:$acento}
.acto{display:inline-block;background:$tinta;color:$papel;padding:16px 28px 14px;border-left:12px solid $cafe}
.acto .k{font-family:'JetBrains Mono',monospace;text-transform:uppercase;letter-spacing:.1em;font-size:22px;color:$gris;margin-bottom:8px;white-space:nowrap}
.cuad{display:grid;grid-template-columns:repeat(6,40px);gap:9px;margin-top:14px}
.cuad i{display:block;width:40px;height:40px;background:$acento;opacity:0}
.cm{background:$papel;padding:14px 18px 12px;border-top:8px solid $cafe}
.cm .k{font-family:'JetBrains Mono',monospace;text-transform:uppercase;letter-spacing:.08em;font-size:20px;color:$sepia;font-weight:600;white-space:nowrap;overflow:hidden}
.cm .n{font-size:50px;margin-top:4px}
.cm.osc{background:$mesa2;border:1px solid $filo;color:$papel}
.cm.osc .n{color:$acento;font-size:96px;white-space:nowrap}
.cm.osc.cr .n{color:$papel}
.cm.osc .l{font-size:34px}
.cm.ac{background:$acento;border-top:0;padding-top:16px}
.cmf{background:$papel;padding:10px 10px 0}
.cmf .im{position:relative;overflow:hidden}
.cmf .im img{position:absolute;display:block}
.cmf b{display:block;font-weight:650;font-size:28px;line-height:1.1;padding:10px 4px 10px;max-height:82px;overflow:hidden}
.nd{position:relative;background:$papel;padding:12px 14px 12px 12px;border-top:8px solid $cafe;display:flex;gap:14px;align-items:flex-start;height:164px;overflow:hidden}
.nd.inv{border-top-color:$gris}
.nd .rt{flex:none;width:118px;height:140px;position:relative;overflow:hidden;background:$papel2}
.nd .rt img{position:absolute;display:block}
.nd .nm{font-size:40px}
.nd .cg{font-size:28px;line-height:1.12;margin-top:6px;color:$sepia2;font-weight:500}
.nd .cl{position:absolute;left:0;right:0;top:0;bottom:0;background:$tinta;color:$acento;display:flex;align-items:center;justify-content:center;font-size:84px}
.etq{display:inline-block;background:$acento;padding:10px 18px 6px;font-size:38px;white-space:nowrap}
.est{display:inline-block;border:3px solid $papel;color:$papel;padding:8px 16px 4px;font-size:30px;white-space:nowrap}
.qa{color:$gris;font-size:28px;white-space:nowrap}
.rel{position:absolute;background:$mesa;color:$papel;font-size:28px;padding:3px 10px 1px;white-space:nowrap}
.cie{position:absolute;color:$papel}
.cie .li{font-size:74px;text-transform:none;line-height:1}
.cie .fin{font-size:58px;line-height:1.14;font-weight:700}
.cie .sg{font-size:120px;color:$acento}
.cie .anm{display:flex;align-items:center;gap:22px;border-top:5px solid;padding-top:18px;font-size:36px;line-height:1.2;font-weight:700}
.cie .anm svg{flex:none;width:52px;height:43px;fill:none;stroke-width:2;stroke-linejoin:round}
.cie .p1{font-size:28px;font-weight:600;color:$acento;white-space:nowrap}
.cie .rd{display:flex;align-items:center;gap:26px;font-size:58px;font-weight:700;white-space:nowrap}
.cie .rd svg{flex:none;box-sizing:content-box;width:50px;height:50px;padding:16px;background:$papel;fill:$tinta;stroke:$tinta}
"""


def colores_v(E):
    """Los colores de la mesa vertical: los comunes de la mesa (mesa.colores_mesa, también los del 16:9)."""
    return dict(colores_mesa(E), **AN.colores())   # más el amarillo del anuncio (solo suyo)


def votacion_de(trabajo, clave):
    """/congreso: la votación «decisiva» o «urgencia» de TRABAJO/votacion.json → dict o None."""
    f = os.path.join(trabajo, "votacion.json")
    if not os.path.exists(f):
        return None
    V = leer(f)
    return V.get(clave or "decisiva") if isinstance(V.get(clave or "decisiva"), dict) else None


def hemiciclo_datos(v):
    """Los datos del minihemiciclo desde la votación oficial (el listado nominal): ningún número escrito a mano."""
    return {"total": 160, "a_favor": v["favor"], "en_contra": v["contra"], "ausentes": v["ausente"], "umbral": v["umbral"],
            "resultado": "Aprobada" if v["favor"] >= v["umbral"] else "No alcanzó"}


def hemiciclo_golpes(trabajo, S, Gi, mostrados):
    """/congreso, escena `hemiciclo` en la mesa: la primera de cada votación lleva el pleno en 3D (minihemiciclo, ≤ 2 por
    video: la urgencia y la decisiva) con los votos oficiales y sus `_dice` en las palabras de la voz; los `focos` (los
    diputados que la voz nombra) entran como fichas con su retrato y el sello de su voto."""
    pal = S.get("palabras") or []
    texto = [VD._plano(w["text"]) for w in pal]
    vclave = Gi.get("votacion") or S.get("votacion") or "decisiva"
    v = votacion_de(trabajo, vclave)
    gs = []

    def dice_de(n, desde=0):
        for k in range(desde, len(texto)):
            if re.sub(r"[^\d]", "", texto[k]) == str(n):
                return " ".join(w["text"] for w in pal[max(0, k - 1):k + 1]).strip(" ,.;:")
        return None
    if v and vclave not in mostrados:
        mostrados.add(vclave)
        d = hemiciclo_datos(v)
        for c, n in (("umbral", d["umbral"]), ("a_favor", d["a_favor"]), ("en_contra", d["en_contra"])):
            x = dice_de(n)
            if x:
                d[c + "_dice"] = x
        gs.append({"tipo": "modulo", "modulo": HEMICICLO_3D, "dice": " ".join(w["text"] for w in pal[:2]).strip(" ,.;:"), "datos": d,
                   "pie": "Votación nominal · Congreso de la República"})
    votos = {VD._plano(x.get("nombre") or ""): x.get("voto") for x in (v or {}).get("diputados") or [] if isinstance(x, dict)}
    for fo in Gi.get("focos") or S.get("focos") or []:
        nom = (fo or {}).get("diputado")
        if not nom:
            continue
        ap = [w for w in VD._plano(nom).split() if len(w) > 3]
        k = next((j for j, t_ in enumerate(texto) if t_ in ap), None)
        voto = votos.get(VD._plano(nom)) or (fo or {}).get("voto")
        g = {"tipo": "persona", "persona": nom, "dice": pal[k]["text"].strip(" ,.;:") if k is not None else None}
        if voto in ("favor", "contra"):
            g.update(sello="A FAVOR" if voto == "favor" else "EN CONTRA", sello_dice=g["dice"])
        gs.append(g)
    return [g for g in gs if g.get("dice")]


def codigo(x):
    """Un mensaje de los gates del núcleo (YT13–YT19) con el código del vertical (MV1–MV7)."""
    x = re.sub(r"\bYT(1[3-9]|2[0-4])\b", lambda m: CODIGOS[m.group(0)], x)
    return x.replace("capítulo 1:", "el video:").replace("en el 16:9 la cámara", "en la mesa la cámara")


# ---------- contexto ----------
def contexto_v(trabajo):
    import youtube as YT
    E = leer(os.path.join(trabajo, "escenas.json"))
    es = E["escenas"]
    for S in es:
        S["clave"] = "e%d" % S["n"]
    TR = E.get("transicion_s", VD.TRANSICION)
    offs, off = [], 0.0
    for k, S in enumerate(es):
        offs.append(cuadro(off))
        off += S["dur"] - (TR if k < len(es) - 1 else 0.0)
    total = cuadro(off)
    st = leer(os.path.join(trabajo, "video.json")) if os.path.exists(os.path.join(trabajo, "video.json")) else {}
    Y = {"partes": [{"trabajo": rel(trabajo)}], "base": rel(trabajo), "slug": st.get("slug") or os.path.basename(trabajo), "musica": st.get("musica"),
         "paleta": st.get("paleta"), "fixture": bool(st.get("fixture")) or "/_fixture" in "/" + rel(trabajo)}   # una maqueta: los gates avisan
    # Lo que un gate necesita y no se pudo leer NO se calla (MS.aviso_datos): queda en ctx["avisos"], `revisar` lo suma a los
    # suyos (sale en `plano --check`) y sale por stderr. Solo se atrapa lo que pasa al leer datos (MS.DATOS_ILEGIBLES).
    avisos, hechos_de = [], {}
    try:
        temario = set()
        for k, e in enumerate(leer(os.path.join(trabajo, "guion.json")).get("escenas") or []):
            hechos_de["e%d" % (k + 1)] = e.get("hechos") or []
            ci = e.get("cifra") if isinstance(e.get("cifra"), dict) else {}   # /noticia-express-historia: la cifra de la escena lleva su id verificado
            hechos_de["e%d" % (k + 1)] = hechos_de["e%d" % (k + 1)] + [i for i in [ci.get("id")] + list(ci.get("otras") or []) if i]
            if e.get("temario_serie") and VD.serie_temario(st):   # SE21: la lista de las partes la dibuja el script, no el plano
                temario.add(k + 1)
        for S in es:
            if S["n"] in temario:
                S["_propia"] = "temario"
    except MS.DATOS_ILEGIBLES as ex:
        hechos_de = {}
        MS.aviso_datos(avisos, "MV4", "no se pudo leer %s, que dice qué hechos verificados cuenta cada escena; un número o un nombre en "
                                      "pantalla solo pasa si la voz lo dice" % rel(os.path.join(trabajo, "guion.json")), ex)
    try:
        elenco = YT.elenco_serie(Y)
    except MS.DATOS_ILEGIBLES as ex:
        elenco = []
        MS.aviso_datos(avisos, "MV4", "no se pudo leer el elenco (los `personajes` de %s y sus retratos); las fichas de persona salen sin "
                                      "retrato y a cada una se le pide `cargo` y el nombre como lo dice la voz, como a alguien de fuera del elenco"
                       % rel(os.path.join(trabajo, "encuadre.json")), ex)
    prot = None
    try:
        pr = leer(os.path.join(trabajo, "encuadre.json")).get("protagonista")
        prot = pr if isinstance(pr, str) else (pr[0] if isinstance(pr, list) and pr and isinstance(pr[0], str) else (pr[0].get("nombre") if isinstance(pr, list) and pr else None))
    except (OSError, ValueError, AttributeError):
        pass
    ctx = {"trabajo": trabajo, "E": E, "es": es, "offs": offs, "total": total, "Y": Y, "st": st, "por_clave": {S["clave"]: i for i, S in enumerate(es)},
           "caps": [{"numero": 1, "idx": list(range(len(es))), "titulo": "", "ini": 0.0, "fin": total}],
           "reglas": REGLAS, "hechos_de": hechos_de, "elenco": elenco, "doc": DOC_V, "protagonista": prot}
    try:   # el respaldo de los números en pantalla: las cifras de los datos del video, también como las redondea una tarjeta
        ctx["respaldo"] = MS.numeros_respaldo(VD.valores_respaldo(st["hilo"])[0])   # [(valor, factor de la unidad)] → números sueltos
    except MS.DATOS_ILEGIBLES as ex:
        ctx["respaldo"] = []
        donde = "datos.json e hilo.json de %s" % st["hilo"] if st.get("hilo") else "video.json no dice su `hilo`"
        MS.aviso_datos(avisos, "MV4", "no se pudo leer el respaldo de las cifras (%s); un número en pantalla solo pasa si la voz lo dice o "
                                      "está en los hechos de la mesa" % donde, ex)
    ctx["avisos"] = avisos
    ctx["seguir"] = seguir_de(ctx)
    return ctx


def seguir_de(ctx):
    """El «Sígueme» de la mitad del video (V25): el que trae la escena o, si no, hacia el 50 % (videos de ≥ 45 s). → segundo global o None."""
    for i, S in enumerate(ctx["es"]):
        if isinstance(S.get("seguir"), dict) and S["tipo"] != "cierre" and not tramo_anuncio(ctx):
            return round(ctx["offs"][i] + float(S["seguir"].get("desde", 1.0)), 3)
    if ctx["total"] < 45:
        return None
    mitad = ctx["total"] * 0.5
    an = tramo_anuncio(ctx)
    lejos = lambda t: an is None or t + SEGUIR_S < an[0] - SEGUIR_ANUNCIO_S or t > an[1] + SEGUIR_ANUNCIO_S   # noqa: E731
    cand = [(abs(o + 1.0 - mitad), o + 1.0) for o, S in zip(ctx["offs"], ctx["es"]) if S["tipo"] not in TABLEROS_V + ("cierre", AN.TIPO) and 0.4 <= (o + 1.0) / ctx["total"] <= 0.65
            and lejos(o + 1.0)]
    if not cand and an is not None:   # con anuncio y sin sitio en la ventana: el «Sígueme» se corre hasta el 75 %
        cand = [(abs(o + 1.0 - mitad), o + 1.0) for o, S in zip(ctx["offs"], ctx["es"]) if S["tipo"] not in TABLEROS_V + ("cierre", AN.TIPO)
                and 0.3 <= (o + 1.0) / ctx["total"] <= 0.75 and lejos(o + 1.0)]
    return round(min(cand)[1], 3) if cand else None


SEGUIR_ANUNCIO_S = 6.0   # el «Sígueme» de la mitad no se pega al anuncio: al menos estos segundos antes o después


def tramo_anuncio(ctx):
    """(inicio, fin) de la escena `anuncio` en el video, o None."""
    for i, S in enumerate(ctx["es"]):
        if S["tipo"] == AN.TIPO:
            return ctx["offs"][i], ctx["offs"][i] + S["dur"]
    return None


ACTO_VACIAS = set("a al ante con de del desde e el en entre es hasta la las lo los mas o para por que se sin su sus u un una uno y".split())
ACTO_ADELANTO_S = 4.0   # MV21: lo que el chip de acto puede adelantarse a la voz que dice lo que nombra (los casos marcados: 8, 11 y 13 s)


def _sig(t):
    """Una ficha del título que pesa (no es una palabra vacía ni una sílaba suelta)."""
    return len(t) >= 4 and t not in ACTO_VACIAS


def _raiz(t):
    return t[:5] if len(t) >= 6 else t


def acto_de(ctx, M):
    """El rótulo de acto que trae la primera escena de una mesa (S.R del guion) → {titulo, lugar, cuando} o None."""
    i0 = M["idx"][0]
    R = ctx["es"][i0].get("R") if isinstance(ctx["es"][i0].get("R"), dict) else None
    if not R or M["clase"] not in ("mesa", "maqueta"):
        return None
    tit = " ".join(w["text"] for w in R.get("titulo") or [] if isinstance(w, dict)).strip()
    if not tit:
        return None
    return {"titulo": tit, "lugar": R.get("lugar") or "", "cuando": str(R.get("hasta") or R.get("desde") or "")}


def acto_repetido(ctx, M, tit):
    """m244/m311: lo que ya dice el rótulo de acto en la mesa → "" (nada) o qué lo dice: el golpe de arriba de la mesa o una
    pieza del plano que ya escribe todas sus palabras de peso («Un video viral» bajo «El video viral»; «La masa madre» junto a
    la nota «Masa madre»)."""
    # todas las palabras del título que dicen algo (también las cortas: «Año», «San», «hoy»), y al menos una de peso
    toks = {_raiz(t) for t in VD._plano(tit).split() if len(t) >= 3 and t not in ACTO_VACIAS}
    if not any(_sig(t) for t in VD._plano(tit).split()):
        return ""
    for _, t in titulos_de(ctx, M):
        if toks <= {_raiz(x) for x in VD._plano(t).split()}:
            return "el golpe de arriba «%s»" % t
    for g in M["golpes"]:
        if not g.get("_acto") and toks <= {_raiz(x) for x in VD._plano(MS.textos_de(g)).split()}:
            return "la pieza %s «%s»" % (g.get("tipo"), resumen_golpe(g)[:40])
    return ""


ACTO_VOZ_DESDE = "2026-11-20"   # m386: desde aquí el chip sin `acto_dice` entra con la primera palabra de su título que dice la voz


def acto_por_voz(ctx, M, tit):
    """m386: la primera palabra de peso del título del acto que dice la voz de su mesa → (segundo global, índice de la escena,
    la palabra tal como suena) o None (la voz de la mesa no dice ninguna: el chip queda genérico, al abrir la mesa).
    Compara por raíz: «Los discos» entra con «disco»; «Cinco locales», con «cinco»."""
    raices = {_raiz(t) for t in VD._plano(tit).split() if _sig(t)}
    if not raices:
        return None
    for i in M["idx"]:
        for w in ctx["es"][i].get("palabras") or []:
            x = VD._plano(w["text"]).strip()
            if x and _sig(x) and _raiz(x) in raices:
                return round(ctx["offs"][i] + w["start"], 3), i, w["text"].strip(",.;:¿?¡!«»\"")
    return None


def resolver_v(ctx, P):
    """El plano resuelto (mesa.resolver) más lo que el vertical pone solo: el rótulo de acto de una escena abre su mesa como
    chip de acto (m244/m283/m311/m321/m346). El plano lo controla por mesa: `"rotulo": false` lo apaga, `"acto_dice"` lo hace
    entrar con esas palabras de la voz (y no al abrir la mesa), `"rotulo": true` lo deja aunque repita algo (y al abrir la mesa).
    Sin nada de eso, entra con la primera palabra de su título que dice la voz de la mesa, o queda genérico al abrirla (m386,
    trabajos desde ACTO_VOZ_DESDE); el motor no lo pone si la mesa ya lo dice (el golpe de arriba o una pieza del plano con sus mismas palabras de peso) y le
    quita la fecha si una pieza `fecha` de la mesa ya la muestra. Nunca «Acto N de M» (usuario, 2026-11-15)."""
    mesas, f = MS.resolver(ctx, P)
    es, offs = ctx["es"], ctx["offs"]
    for M in mesas:
        M["golpes"] = [g for g in M["golpes"] if not g.get("_acto")]
        R = acto_de(ctx, M) if M["clase"] != "temario" else None
        if not R:
            continue
        i0 = M["idx"][0]
        o = offs[i0]
        op = M.get("rotulo")
        if op is False:   # el plano lo apaga (antes el motor ignoraba `rotulo: false`: m311)
            M["_acto_fuera"] = "apagado por el plano"
            continue
        dice = (M.get("acto_dice") or "").strip()
        t_ = None
        if dice:
            for i in M["idx"]:
                r = buscar(es[i], dice, 0)
                if r:
                    t_, i0 = round(offs[i] + es[i]["palabras"][r[1]]["start"], 3), i
                    break
            if t_ is None:
                f.append("MV21 %s: `acto_dice` «%s»: la voz de la mesa no dice esas palabras" % (M.get("id") or "mesa", dice))
                continue
        elif op is not True:
            rep = acto_repetido(ctx, M, R["titulo"])
            if rep:   # m244/m311: no se duplica como ficha lo que la mesa ya muestra
                M["_acto_fuera"] = "ya lo dice %s" % rep
                continue
            if trabajo_nuevo(ctx, ACTO_VOZ_DESDE):   # m386: sin `acto_dice`, entra con la primera palabra suya que dice la voz
                pv = acto_por_voz(ctx, M, R["titulo"])
                if pv:
                    t_, i0, dice = pv
        cuando = R["cuando"]
        if cuando and any(g.get("tipo") == "fecha" and numeros(cuando) <= numeros(MS.textos_de(g)) for g in M["golpes"]):
            cuando = ""   # la fecha ya la muestra una pieza del plano: el chip no la repite (m244)
        g = {"tipo": "institucion", "nombre": R["titulo"], "kicker": R["lugar"], "rol": cuando, "_i": i0, "_acto": True,
             "_t": round(o + 0.05, 3) if t_ is None else t_, "_fin": round((o + 0.05 if t_ is None else t_) + 1.0, 3)}
        if dice:
            g["_acto_dice"] = dice
        M["golpes"] = sorted([g] + M["golpes"], key=lambda x: x["_t"])
        # la mesa abre cuando cae su primera pieza; el chip al abrir la mesa la abre con la escena (como antes)
        M["ini"] = cuadro(min(M["ini"], max(offs[M["idx"][0]], g["_t"] - LEAD - 0.15)))
    for k, M in enumerate(mesas):
        M["fin"] = mesas[k + 1]["ini"] if k + 1 < len(mesas) else ctx["total"]
    previo = ""
    for M in mesas:   # el golpe de arriba que sigue en pantalla cuando una mesa no trae el suyo
        if M["clase"] in ("cierre", AN.TIPO, "temario"):
            continue
        M.pop("_hereda", None)
        propio = titulos_de(ctx, M)
        if propio:
            previo = propio[-1][1]
        else:
            M["_hereda"] = previo
    # el «Sígueme» de la mitad: entero dentro de una mesa de piezas (si cae al final de una, pasa al inicio de la siguiente)
    ctx["seguir_en"] = None
    sg = ctx.get("seguir")
    if sg is not None:
        cand = [M for M in mesas if M["clase"] == "mesa" and M["fin"] - M["ini"] >= SEGUIR_S + 1.2]
        dentro = [M for M in cand if M["ini"] + 0.4 <= sg <= M["fin"] - SEGUIR_S - 0.6]
        M = dentro[0] if dentro else min(cand, key=lambda M: abs(M["ini"] + 0.6 - sg), default=None)
        if M is not None:
            ctx["seguir_en"] = (M["id"], round(sg if dentro else M["ini"] + 0.6, 3))
            an = tramo_anuncio(ctx)
            if an is not None and an[0] - SEGUIR_ANUNCIO_S < ctx["seguir_en"][1] + SEGUIR_S and ctx["seguir_en"][1] < an[1] + SEGUIR_ANUNCIO_S:
                ctx["seguir_en"] = None   # quedó pegado al anuncio: mejor sin «Sígueme» de la mitad que encima de él
    return mesas, [codigo(x) for x in f]


# ---------- la cabecera: barra, golpe de arriba ----------
def titulos_de(ctx, M):
    """Los golpes de arriba de una mesa: [(segundo global, texto)]. El del plano (`titulo`) o el que la escena ya trae."""
    es, E = ctx["es"], ctx["E"]
    S = es[M["idx"][0]]
    if M["clase"] in (AN.TIPO, "temario"):
        return []
    if M["clase"] == "cierre":
        ci, T = E.get("cierre") or {}, S.get("T") or {}
        sig = (E.get("serie") or {}).get("siguiente") or {}
        out = [(M["ini"], ci.get("rotulo") or "Lo que dejó")]
        if sig.get("titulo"):
            out.append((round(M["ini"] + float(T.get("preg", 5.5)) - 0.15, 3), "Parte %s · %s" % (sig.get("n"), sig["titulo"])))
        return out
    t = (M.get("titulo") or "").strip()
    if not t:
        N, T, P_ = S.get("N") or {}, S.get("T") or {}, S.get("P") or {}
        if S["tipo"] == "gancho" and (T.get("pant") or {}).get("texto"):
            t = T["pant"]["texto"]
        elif S.get("arriba"):
            t = " ".join(w["text"] for w in S["arriba"] if isinstance(w, dict))
        elif N.get("titular"):
            t = " ".join(w["text"] for w in N["titular"] if isinstance(w, dict))
        elif (T.get("pant") or {}).get("texto") and S["tipo"] not in ("golpe", "definicion"):   # el golpe y la definición la ponen como pieza
            t = T["pant"]["texto"]
        elif P_.get("titulo"):
            t = P_["titulo"]
        else:   # las escenas con archivo propio (vias, lupa, deptos, cortina, red, archivo, bandos, pagina) traen su título
            t = next((str(S[k]["titulo"]) for k in ("M", "L", "D", "CO", "G", "A", "B", "PG") if isinstance(S.get(k), dict) and isinstance(S[k].get("titulo"), str) and S[k]["titulo"].strip()), "")
        t = " ".join(str(t).split()[:8]) or M.get("_hereda") or ""
    return [(M["ini"], t)] if t else []


def seguir_sitio(ctx, Fz, M, tits):
    """El «Sígueme» de la mitad en la mesa M: (píxeles que baja la mesa, y del botón) o (0, None) si no cae en ella. Si el
    golpe de arriba es corto, el botón va a su derecha y la mesa no pierde nada."""
    se = ctx.get("seguir_en")
    if not se or se[0] != M["id"]:
        return 0, None
    cabs = [cabeza(ctx, Fz, t) for _, t in tits] or [cabeza(ctx, Fz, "")]
    cab = max(cabs, key=lambda c: c["y0"])
    ancho = max([len(r) * c["px"] * 0.445 for c in cabs for r in c["renglones"]] or [0])
    if ancho <= (Fz["x1b"] - Fz["x0"]) - 310 and cab["lineas"] <= 1:
        return 0, cab["titulo"] - 2
    return 104, cab["y0"]


AVISO_ALTO = 40   # el renglón que el rótulo fijo «Preliminar · datos a las HH:MM» le pide a la cabecera (XH4)


def cabeza(ctx, Fz, texto):
    """La geometría de la cabecera con un golpe de arriba dado: {kicker, barra, titulo, px, renglones, y0} (y0 = donde empieza
    la mesa). El golpe va en uno o dos renglones que NO se parten solos (el ancho de la condensada se estima; si un renglón
    sale algo más largo, sigue dentro de la zona segura: a esa altura llega hasta x 1023)."""
    # el renglón del kicker: lo ocupa el de la serie o el rótulo fijo de una noticia express (`aviso`); la barra baja
    serie = 36 if ctx["E"].get("serie") else (AVISO_ALTO if (ctx["E"].get("aviso") or "").strip() else 0)
    barra = Fz["arriba"] + serie
    col = Fz["x1b"] - Fz["x0"]
    texto = " ".join((texto or "").split())
    rs = [texto] if texto else []
    if len(texto) > 21:   # dos renglones parejos
        pal = texto.split()
        k = min(range(1, len(pal)), key=lambda i: abs(len(" ".join(pal[:i])) - len(" ".join(pal[i:])))) if len(pal) > 1 else 1
        rs = [" ".join(pal[:k]), " ".join(pal[k:])] if len(pal) > 1 else [texto]
    largo = max([len(r) for r in rs] or [1])
    px = max(56, min(92, int(col / (largo * 0.445))))
    alto = int(px * 0.94)
    return {"kicker": Fz["arriba"] - 4, "barra": barra, "titulo": barra + 7 + 20, "px": px, "renglones": rs, "lineas": len(rs),
            "y0": barra + 7 + 20 + len(rs) * alto + (30 if rs else 4)}


# ---------- tamaños ----------
def texto_lectura(g):
    """El texto que una pieza pide LEER (MV8). La cita y el documento que la voz lee no cuentan: la voz los subraya."""
    t = g.get("tipo")
    if t == "cita" or (t == "documento" and g.get("lee")):
        return ""
    if t == "foto":
        txt = g.get("pie")
    elif t == "recorte":
        txt = "%s %s" % (g.get("titular") or "", (g.get("extracto") or "").replace(g.get("resalta") or "\0", " ") if g.get("resalta_dice") else g.get("extracto") or "")
    elif t in ("persona", "institucion"):
        txt = " ".join(str(g.get(c) or "") for c in ("kicker", "persona", "nombre", "cargo", "rol"))
    elif t == "cifra":
        txt = "%s %s %s" % (g.get("valor") or "", g.get("rotulo") or "", (g.get("equivale") or {}).get("texto") or "" if isinstance(g.get("equivale"), dict) else "")
    elif t == "termino":
        txt = "%s %s" % (g.get("texto") or "", g.get("definicion") or "")
        if isinstance(g.get("sigla"), list):
            txt = "%s %s %s" % (txt, " ".join(str(x) for x in g["sigla"]), g.get("sigla_sub") or "")
        if isinstance(g.get("tacha"), dict):
            txt = "%s %s %s" % (txt, g["tacha"].get("es") or "", g["tacha"].get("fuente") or "")
    elif t == "fecha":
        txt = "%s %s" % (g.get("chico") or "", g.get("grande") or "")
    elif t == "lugar":
        txt = g.get("rotulo") or " ".join(p.get("nombre", "") for p in g.get("puntos") or [] if isinstance(p, dict))
    elif t == "lista":
        txt = " ".join((it or {}).get("texto") or "" for it in g.get("items") or [])
    elif t == "documento":
        txt = "%s %s" % (g.get("titulo") or "", g.get("subtitulo") or "")
    elif t == "barra":
        txt = "%s %s" % (g.get("titulo") or "", " ".join("%s %s" % (b.get("etiqueta") or "", b.get("texto") or b.get("valor") or "") for b in g.get("barras") or [] if isinstance(b, dict)))
    elif t == "red":
        txt = " ".join(str(x.get(c) or "") for grupo in ("nodos", "acusadores") for x in g.get(grupo) or [] if isinstance(x, dict) for c in ("nombre", "cargo"))
        txt = "%s %s %s" % (g.get("etiqueta") or "", txt, g.get("estado") or "")
    elif t == "regla":
        txt = " ".join("%s %s" % (q.get("anio") or "", q.get("texto") or "") for q in g.get("marcas") or [] if isinstance(q, dict))
    elif t == "modulo":
        txt = " ".join(str(v) for c, v in (g.get("datos") or {}).items() if isinstance(v, str) and not c.endswith("_dice") and not c.startswith("_"))
    elif t == "hilo":
        txt = g.get("texto") or ""
    elif t == "etapas":   # solo la de hoy y la ficha: las demás son el mapa, se ven sin leerse
        txt = "%s %s" % (g.get("hoy") or "", g.get("rotulo") or "")
    elif t == "cambio":
        d_ = MS.diferencia(g.get("antes"), g.get("despues"))
        txt = "%s %s %s %s" % (g.get("titulo") or "", d_[1], d_[2], g.get("nota") or "")
    elif t == "trayectoria":
        txt = "%s %s" % (g.get("persona") or "", " ".join("%s %s" % (c.get("anio") or "", c.get("cargo") or "") for c in g.get("cargos") or [] if isinstance(c, dict)))
    else:
        txt = ""
    if g.get("sello"):
        txt = "%s %s" % (txt or "", g["sello"])
    return (txt or "").strip()


def palabras_de(g):
    return len(texto_lectura(g).split())


def lectura_de(ctx, g, desde, hasta):
    """Los segundos que una pieza pide al frente (MV8) y las palabras que hay que leer: las que la voz dice mientras la pieza
    está en pantalla se oyen a la vez que se ven y no cuentan (como la cita que la voz lee). → (segundos, palabras)."""
    toks = VD._plano(texto_lectura(g)).split()
    if not toks:
        return 0.0, 0
    dichas = set()
    for S, o in zip(ctx["es"], ctx["offs"]):
        if o > hasta or o + S["dur"] < desde - 0.8:
            continue
        for w in S.get("palabras") or []:
            if desde - 0.8 <= o + w["start"] <= hasta:
                for t in VD._plano(w["text"]).split():
                    dichas.add(t)
                    dichas.add(MS.EN_PALABRAS.get(t, t))
    n = sum(1 for t in toks if t not in dichas)
    return max(LECT_MIN, LECT_BASE + LECT_PALABRA * n), n


def medida_v(ctx, g, F, ancho_max, elenco):
    """(ancho, alto, extras) de una pieza en el cuadro vertical; extras["f"] = escala propia de la pieza (zoom)."""
    t = g["tipo"]
    W = min(ancho_max, int(g["w"])) if g.get("w") else ancho_max
    if g.get("_acto"):   # el chip de acto (m311): no es una ficha de institución
        n, kk = g.get("nombre") or "", acto_kicker(g)
        px = 64 if len(n) <= 18 else 54
        w = min(W, max(300, int(len(n) * px * 0.47) + 84, int(len(kk) * 22 * 0.66) + 84))
        return w, 16 + (38 if kk else 0) + int(px * 0.96) * renglones(n, px, w - 84) + 18, {"px": px}
    if t == "foto":
        r = F.get(g.get("foto")) or {}
        tw, th = (r.get("tamano") or [1600, 1000])[:2]
        rc = g.get("recorte") if isinstance(g.get("recorte"), list) and len(g["recorte"]) == 4 else [0, 0, 1, 1]
        a = (tw * rc[2]) / max(1.0, th * rc[3])
        w = min(W, 791 if a >= 1.25 else 640 if a >= 0.9 else 500)
        hi = int(min((w - 28) / a, 470 if a >= 0.9 else 560))
        hi = max(hi, int((w - 28) / 2.4))
        return w, hi + 74 + 40 * renglones(g.get("pie"), 36, w - 40, False), {"hi": hi, "a": a, "rc": rc}
    if t == "recorte":
        w = min(W, 791)
        h = 26 + 62 + (18 + 60 * renglones(g.get("titular"), 60, w - 60) if g.get("titular") else 0) + \
            (16 + 55 * renglones("«%s»" % g.get("extracto"), 44, w - 60, False) if g.get("extracto") else 0) + 28
        return w, h, {}
    if t in ("persona", "institucion") or (t == "termino" and g.get("definicion")):
        nombre = g.get("persona") or g.get("nombre") or g.get("texto") or ""
        ret = retrato_de(elenco, g) if t == "persona" else None
        w = min(W, 791 if (len(nombre) > 14 or ret) else 640)
        dentro = w - 64 - (236 if ret else 0)
        px = tam_nombre(nombre, dentro, 110, 60)
        rol = g.get("cargo") if t == "persona" else g.get("rol") if t == "institucion" else g.get("definicion")
        kicker = g.get("kicker") or ("Para entender" if t == "termino" else "")
        h = 12 + 26 + (34 * max(1, -(-len(kicker) // max(8, dentro // 20))) + 10 if kicker else 0) + int(px * 0.94) * renglones(nombre, px, dentro) + \
            (12 + 50 * renglones(rol, 42, dentro, False) if rol else 0) + (42 if g.get("fuente") else 0) + 28
        return w, max(h, 316 if ret else 0), {"px": px, "ret": ret}
    if t == "lugar":
        if g.get("mapa") == "guatemala":
            return 432, 450 + 60 + 32, {"f": 1.3}
        A = atlas(g.get("puntos") or [], min(W - 32, 759))
        return A["w"] + 32, A["h"] + 32, {"A": A}
    if t == "fecha":
        if g.get("estilo") == "calendario":
            return 380, 360, {}
        w = max(400, int(len(str(g.get("grande") or "")) * 170 * 0.43) + 92)
        return min(w, W), 280, {}
    if t == "cifra":
        v = str(g.get("valor") or "")
        px = 300 if len(v) <= 3 else 240 if len(v) <= 5 else 180 if len(v) <= 8 else 140 if len(v) <= 11 else 110
        # el valor va en un solo renglón (`.cifra .v` no parte): si a su tamaño pide más ancho del que hay, se achica hasta
        # caber y, si ni en CIFRA_PX_MIN cabe, MV10 falla. Antes el ancho se topaba en W y el texto se salía del cuadro.
        cabe = None
        if int(len(v) * px * 0.44) + 72 > W:
            px = max(CIFRA_PX_MIN, int((W - 72) / (len(v) * 0.44)))
            if int(len(v) * px * 0.44) + 72 > W:
                cabe = max(1, int((W - 72) / (CIFRA_PX_MIN * 0.44)))
        w = min(W, max(440, int(len(v) * px * 0.44) + 72))
        cu = int(g.get("cuadros") or 0)
        w = MS.ancho_cifra_oficio(g, w, W)
        h = 22 + int(px * 0.94) + 4 + 53 * renglones(g.get("rotulo"), 56, w - 70) + (14 + 49 * -(-cu // 6) if cu else 0) + (42 if g.get("fuente") else 0) + 26
        return w, h + MS.alto_cifra_oficio(g, w), dict({"px": px}, **({"valor_cabe": cabe} if cabe else {}))
    of = MS.medida_oficio(g, W, elenco, ANCHO_PIEZA)   # sigla, tacha, etapas, cambio, trayectoria, regla, módulo (comunes con el 16:9)
    if of:
        return of
    if t == "termino":
        w = min(W, max(360, int(len(g.get("texto") or "") * 96 * 0.47) + 64))
        return w, 42 + 91 * renglones(g.get("texto"), 96, w - 60), {}
    if t == "cita":
        w = min(W, 791)
        return w, 68 + 69 * renglones("«%s»" % g.get("texto"), 56, w - 94, False) + 22 + 50 + (40 if g.get("cargo") else 0), {}
    if t == "documento":
        D = doc_de(ctx, g)
        fr = (D.get("frase") or "").split()
        if g.get("pagina") and fr and g.get("vista") != "pagina" and (g.get("vista") == "frase" or len(fr) <= DOC_FRASE_MAX):
            return medida_doc_frase(g, D, W)
        w = min(W, D["w"])
        return w, int(D["h"] * w / D["w"]), {"D": D, "k": w / D["w"]}
    if t == "red":
        niveles = sorted({int(n.get("nivel") or 0) for n in g.get("nodos") or [] if isinstance(n, dict)})
        h = (64 if g.get("etiqueta") else 0) + max(1, len(niveles)) * RED_PASO - (RED_PASO - RED_ALTO) + (44 + RED_ALTO if g.get("acusadores") else 0) + \
            (62 if g.get("estado") else 0)
        return 791, h, {"niveles": niveles}
    if t == "barra":
        bs = [b for b in g.get("barras") or [] if isinstance(b, dict)]
        return 791, 24 + (62 if g.get("titulo") else 0) + BARRA_FILA * max(1, len(bs)) + (40 if g.get("fuente") else 0) + 10, {}
    if t == "lista":
        largo = max([len((it or {}).get("texto") or "") for it in g.get("items") or []] or [6])
        ficha_w = int(largo * 52 * 0.455) + 56
        corr = max(0, min(160, W - ficha_w - 40))
        # el contador (`cuenta`) va debajo de la lista: la pieza crece lo que él mide
        return min(W, ficha_w + corr + 40), 104 * len(g.get("items") or []) + (70 if g.get("lazo") else 20) + (200 if g.get("cuenta") else 0), {"ficha_w": ficha_w, "corr": corr}
    return 400, 200, {}


def compacta(ctx, g, F, elenco):
    """La versión compacta de una pieza (lo que queda arriba tras el repliegue): (ancho, alto, HTML, activos) o None si no deja nada."""
    t = g.get("tipo")
    if t == "lista" or g.get("_acto"):
        return None
    if t == "foto":
        r = F.get(g.get("foto")) or {}
        if not r.get("archivo"):
            return None
        tw, th = (r.get("tamano") or [1600, 1000])[:2]
        rc = g.get("recorte") if isinstance(g.get("recorte"), list) and len(g["recorte"]) == 4 else [0, 0, 1, 1]
        wi, hi = 280, 170
        pie = " ".join((g.get("pie") or "").split()[:5])
        cw, ch = tw * rc[2], th * rc[3]
        s = max(wi / cw, hi / ch)
        fx, fy = (g.get("pos") or [0.5, 0.4])[:2]
        ix = -(rc[0] * tw * s) - max(0, cw * s - wi) * fx
        iy = -(rc[1] * th * s) - max(0, ch * s - hi) * fy
        return 300, 10 + hi + 12 + 31 * min(2, renglones(pie, 28, 270, False)) + 10, ('<div class="cmf"><div class="im" style="width:%dpx;height:%dpx"><img src="assets/%s" style="left:%.0fpx;top:%.0fpx;width:%.0fpx;height:%.0fpx" alt=""></div>'
                                   '<b>%s</b></div>' % (wi, hi, r["archivo"], ix, iy, tw * s, th * s, esc(pie))), [r["archivo"]]
    if t == "barra":
        bs = [b for b in g.get("barras") or [] if isinstance(b, dict)]
        b = next((b for b in bs if b.get("acento")), bs[-1] if bs else None)
        if not b:
            return None
        g = {"tipo": "cifra", "valor": b.get("texto") or b.get("valor"), "rotulo": b.get("etiqueta") or "", "crema": g.get("crema")}
        t = "cifra"
    if t == "cifra":
        v = str(g.get("valor") or "")
        w = min(COMPACTA_ANCHO, max(240, int(len(v) * 96 * 0.44) + 40))
        rot = " ".join((g.get("rotulo") or "").split()[:5])
        return w, 14 + 92 + 34 * renglones(rot, 34, w - 38) + 16, ('<div class="cm osc%s"><div class="n cond">%s</div><div class="l cond">%s</div></div>'
                                                                 % (" cr" if g.get("crema") else "", esc(v), esc(rot))), []
    if t == "termino" and not g.get("definicion"):
        txt = g.get("texto") or ""
        w = min(COMPACTA_ANCHO, max(200, int(len(txt) * 50 * 0.47) + 40))
        return w, 30 + 48 * renglones(txt, 50, w - 36), '<div class="cm%s"><div class="n cond" style="margin-top:0">%s</div></div>' % ("" if g.get("crema") else " ac", esc(txt)), []
    if t == "persona":
        n = g.get("persona") or ""
    elif t == "institucion":
        n = g.get("nombre") or ""
    elif t == "termino":
        n = g.get("texto") or ""
    elif t == "recorte":
        n = g.get("medio") or "Prensa"
    elif t == "documento":
        n = g.get("titulo") or "Documento"
    elif t == "cita":
        n = g.get("autor") or ""
    elif t == "lugar":
        n = g.get("rotulo") or g.get("depto") or next((p.get("nombre") for p in reversed(g.get("puntos") or []) if isinstance(p, dict)), "")
    elif t == "fecha":
        n = " ".join(str(x) for x in (g.get("grande"), g.get("arriba")) if x)
    else:
        return None
    if not n:
        return None
    px = 50 if len(n) <= 22 else 42
    w = min(COMPACTA_ANCHO, max(200, int(len(n) * px * 0.5) + 60))   # holgada: si el nombre se parte, la compacta pisa lo de abajo
    return w, 8 + 16 + int(px * 0.96) * renglones(n, px, w - 36) + 14, '<div class="cm"><div class="n cond" style="font-size:%dpx;margin-top:0">%s</div></div>' % (px, esc(n)), []


# ---------- la mesa vertical: colocación por regla, con repliegue ----------
def componer(ctx, M, fmt, F, elenco):
    """Dónde va cada pieza de una mesa en un formato y cuándo se repliega → {cab, piezas, compactas, fallas}.
    Las piezas bajan en fila (una a la izquierda, la siguiente a la derecha); cuando la que entra no cabe debajo, o ya hay
    PILA_LEGIBLES al frente, las de al frente pasan de un corte a su versión compacta, arriba, y la mesa sigue debajo."""
    if M["clase"] == "maqueta":
        return componer_maqueta(ctx, M, fmt, F, elenco)
    Fz = FORMATOS[fmt]
    tits = titulos_de(ctx, M)
    cab = max((cabeza(ctx, Fz, t) for _, t in tits), key=lambda c: c["y0"]) if tits else cabeza(ctx, Fz, "")
    y0, Y1, x0 = cab["y0"], Fz["y1"], Fz["x0"]
    y0 += seguir_sitio(ctx, Fz, M, tits)[0]   # la esquina del «Sígueme», si el golpe de arriba no le deja sitio a su lado
    nom = "%s E%s" % (M["id"], "–".join(str(ctx["es"][i]["n"]) for i in dict.fromkeys((M["idx"][0], M["idx"][-1]))))
    out, comp, fallas = [], [], []
    frente, tira, base, cur = [], [], y0, y0
    fila = None   # la última pieza chica puesta: otra chica cabe a su lado
    grandes = 0
    fin_mesa = M["fin"] - (0.46 if M.get("_barre", True) else 0.0)

    def lim(yb):
        return Fz["x1"] if yb <= Fz["yb"] else Fz["x1b"]

    def replegar(t_rep):
        nonlocal frente, tira, base, cur, fila
        for c in tira:
            c["hasta"] = t_rep
        nuevas = []
        for p in frente:
            p["hasta"] = t_rep
            c = compacta(ctx, p["g"], F, elenco)
            if c:
                e_ = Fz.get("escala", 1.0)
                nuevas.append({"g": p["g"], "w": int(c[0] * e_), "h": int(c[1] * e_), "desde": t_rep, "hasta": None, "activos": c[3],
                               "html": c[2] if e_ == 1 else '<div style="zoom:%.3f;width:%dpx">%s</div>' % (e_, c[0], c[2])})
        tira = nuevas[-PILA_COMPACTAS:]
        x, alto = x0, 0
        for j, c in enumerate(tira):
            if j and x + c["w"] > Fz["x1b"]:
                c["x"], c["y"] = Fz["x1b"] - c["w"], y0 + 26
            else:
                c["x"], c["y"] = x, y0
            x = c["x"] + c["w"] + 14
            alto = max(alto, c["y"] - y0 + c["h"])
            c["giro"] = (-1.5, 1.2)[j % 2]
        comp.extend(tira)
        base = y0 + alto + (18 if tira else 0)
        cur, frente, fila = base, [], None

    for k, g in enumerate(M["golpes"]):
        t = g["_t"]
        if g.get("tipo") in MS.MARCAS_MESA:   # un hilo o una luz no ocupan lugar: los dibuja mesa_html_v sobre lo ya puesto
            continue
        g.setdefault("giro", GIROS_V[k % len(GIROS_V)])
        ancho = (Fz["x1"] if fmt == "4:5" else Fz["x1b"]) - x0
        w, h, ex = medida_v(ctx, g, F, min(ancho, 860), elenco)
        f = float(ex.get("f", 1.0)) * Fz.get("escala", 1.0)
        wv, hv = int(w * f), int(h * f)
        if g["tipo"] == "documento" and g.get("pagina") and not g.get("w"):
            # la página de un documento usa todo el ancho que la zona deja sobre los iconos: su letra es la más chica de la mesa
            w2, h2, ex2 = medida_v(ctx, g, F, Fz["x1"] - x0, elenco)
            if (cur if (not frente or cur + int(h2 * f) <= Y1) else y0) + int(h2 * f) <= Fz["yb"]:
                w, h, ex = w2, h2, ex2
                wv, hv = int(w * f), int(h * f)
        junto = None
        if fila and wv <= 470 and len(frente) < PILA_LEGIBLES + 1:
            yj = fila["y"] + 22
            if fila["x_fin"] + 14 + wv <= lim(max(yj + hv, fila["y"] + fila["h"])) and yj + hv <= Y1:
                junto = (lim(max(yj + hv, fila["y"] + fila["h"])) - wv, yj)
        if junto:
            p = {"g": g, "x": junto[0], "y": junto[1], "w": w, "h": h, "ex": ex, "f": round(f, 3), "wv": wv, "hv": hv, "t": t, "hasta": None, "k": k}
            frente.append(p)
            out.append(p)
            cur = max(cur, junto[1] + hv + 14)
            fila = None
            continue
        if frente and g.get("limpia"):   # el plano pide el corte aquí: lo anterior se repliega antes de que entre esta pieza
            replegar(round(t - LEAD, 3))
        if frente and (cur + hv > Y1 or len(frente) >= PILA_LEGIBLES):
            # antes de replegar a una pieza que aún se está leyendo: si la nueva cabe algo más chica, entra chica
            pend = [p for p in frente if not p["g"].get("_ya") and (t - LEAD) - p["t"] < lectura_de(ctx, p["g"], p["t"], t - LEAD)[0] - 0.05]
            f2 = (Y1 - cur) / float(hv) if hv else 1.0
            if pend and len(frente) < PILA_LEGIBLES and f2 >= 0.8:
                f *= f2
                wv, hv = int(w * f), int(h * f)
            else:
                replegar(round(t - LEAD, 3))
        if cur + hv > Y1:   # sola en la mesa y aún no cabe: a escala
            f *= max(0.4, (Y1 - cur) / float(hv))
            wv, hv = int(w * f), int(h * f)
        tope = lim(cur + hv) - x0
        if wv > tope:
            f *= tope / float(wv)
            wv, hv = int(w * f), int(h * f)
        tope = lim(cur + hv) - x0
        if wv >= tope - 50:
            x = x0 + (tope - wv) // 2
        elif wv > 470:   # las hojas grandes alternan de lado
            x = x0 if grandes % 2 == 0 else x0 + tope - wv
            grandes += 1
        else:            # una chica va a la izquierda tras una grande (otra chica cabe a su lado); dos chicas seguidas alternan
            x = x0 if (not frente or frente[-1]["wv"] > 470 or frente[-1]["x"] > x0 + 20) else x0 + tope - wv
        p = {"g": g, "x": x, "y": cur, "w": w, "h": h, "ex": ex, "f": round(f, 3), "wv": wv, "hv": hv, "t": t, "hasta": None, "k": k}
        frente.append(p)
        out.append(p)
        fila = {"y": cur, "x_fin": x + wv, "h": hv} if wv <= 470 and x == x0 else None
        cur += hv + 14
        if f < ESCALA_MIN - 0.001:
            fallas.append("MV11 %s golpe %d (%s, %s): no cabe en la mesa (se dibujaría al %d %%): acorta su texto, o parte la mesa"
                          % (nom, k + 1, g["tipo"], fmt, round(100 * f)))
        if p["y"] + hv > Y1 + 4 or x < x0 - 2 or x + wv > lim(p["y"] + hv) + 2:
            fallas.append("MV10 %s golpe %d (%s, %s): sale de la zona segura" % (nom, k + 1, g["tipo"], fmt))
        if ex.get("valor_cabe"):
            fallas.append("MV10 %s golpe %d (cifra, %s): el `valor` «%s» (%d caracteres) no cabe en un renglón y se saldría del cuadro: "
                          "deja en `valor` solo el número con su unidad (≤ %d caracteres) y pasa lo demás al `rotulo`"
                          % (nom, k + 1, fmt, g.get("valor"), len(str(g.get("valor") or "")), ex["valor_cabe"]))
    # MV8: cada texto, su tiempo al frente
    for p in out:
        if p["g"].get("_ya") or not palabras_de(p["g"]):
            continue
        hasta = p["hasta"] if p["hasta"] is not None else fin_mesa
        pide, n = lectura_de(ctx, p["g"], p["t"], hasta)
        if hasta - p["t"] < pide - 0.05:
            fallas.append("MV8 %s golpe %d (%s «%s»): queda %.1f s al frente y pide %.1f s (%d palabras que la voz no dice): acorta el texto, quita la "
                          "pieza que la desplaza, o parte la mesa" % (nom, p["k"] + 1, p["g"]["tipo"], resumen_golpe(p["g"])[:40], hasta - p["t"], pide, n))
    # MV23 (usuario 2026-11-18): lo que una pieza hace con la voz (encender la pantalla, voltear, sellar, marcar el piso,
    # cada paso de un módulo) pasa ANTES de que la pieza se vaya, con REMATE_S de margen: si no, la pieza sale sin haberlo hecho
    for p in out:
        if p["g"].get("_ya"):
            continue
        sale = p["hasta"] if p["hasta"] is not None else fin_mesa   # se repliega, o se la lleva el fin de la mesa
        for t_, que in partes_golpe(ctx, p["g"]):
            if t_ is not None and t_ > sale - MS.REMATE_S + 0.05:
                fallas.append("MV23 %s golpe %d (%s «%s»): %s a los %.1f s, pero la pieza %s a los %.1f s: que entre antes, dale la mesa sola "
                              "(menos piezas después o `limpia` en ella), mueve más tarde la pieza que la desplaza, o parte la mesa"
                              % (nom, p["k"] + 1, p["g"]["tipo"], resumen_golpe(p["g"])[:40], que, t_,
                                 "se repliega" if p["hasta"] is not None else "se va con el fin de su mesa", sale))
                break
    # MV13: un solo acento al frente a la vez (la que ya se replegó va atenuada, arriba, y no cuenta). Falla si un dato (cifra,
    # barra) comparte el acento con otro dato o con un bloque; lo demás se avisa (MS.acento_compite dice por qué)
    avisos = []
    for b, antes in MS.acentos_a_la_vez(out, fin_mesa):
        cuales = lambda ps: " y ".join("%s (golpe %d)" % (MS.en_acento(a_["g"]), a_["k"] + 1) for a_ in ps)
        graves = [a_ for a_ in antes if MS.acento_compite(a_["g"], b["g"])]
        leves = [a_ for a_ in antes if a_ not in graves]
        cabeza_ = "MV13 %s golpe %d (%s, %s): %s entra a los %.1f s y " % (nom, b["k"] + 1, b["g"]["tipo"], fmt, MS.en_acento(b["g"]), b["t"])
        rompe = MS.limpia_rompe_lectura(out, b, lambda g_, a_, h_: lectura_de(ctx, g_, a_, h_)[0])   # m437: `limpia` no se propone si rompe MV8
        if graves:
            fallas.append(cabeza_ + "%s sigue%s al frente en acento: un solo acento a la vez, y con una cifra en pantalla el acento es solo suyo. %s"
                          % (cuales(graves), "n" if len(graves) > 1 else "", MS.arreglo_mv13(True, rompe)))
        if leves:
            avisos.append(cabeza_ + "%s sigue%s al frente en acento: dos acentos a la vez. %s" % (cuales(leves), "n" if len(leves) > 1 else "", MS.arreglo_mv13(False, rompe)))
    return {"cab": cab, "tits": tits, "piezas": out, "compactas": comp, "fallas": fallas, "avisos": avisos, "y0": y0}


def marco_clip(ctx, M, fmt):
    """El marco del clip de la maqueta de una mesa: como el de un tablero (centrado en la columna segura, con la proporción
    del lienzo y hasta donde deja la cabecera) → {x, y, w, h, cab, tits}."""
    Fz = FORMATOS[fmt]
    tits = titulos_de(ctx, M)
    cab = max((cabeza(ctx, Fz, t) for _, t in tits), key=lambda c: c["y0"]) if tits else cabeza(ctx, Fz, "")
    ancho = Fz["x1b"] - Fz["x0"]
    alto = int(ancho * TABLERO_LADOS[1] / float(TABLERO_LADOS[0]))
    if cab["y0"] + alto > Fz["y1"]:
        alto = Fz["y1"] - cab["y0"]
        ancho = int(alto * TABLERO_LADOS[0] / float(TABLERO_LADOS[1]))
    margen = int(MAQUETA_MARGEN * ancho / float(TABLERO_LADOS[0]))
    return {"x": Fz["x0"] + (Fz["x1b"] - Fz["x0"] - ancho) // 2, "y": cab["y0"] + max(0, (Fz["y1"] - cab["y0"] - alto) // 3), "w": ancho, "h": alto,
            "cab": cab, "tits": tits, "margen": margen, "pie": MS.credito_maqueta_alto(M["maqueta"], ancho - 2 * margen, MAQUETA_PIE_PX)[1]}


def componer_maqueta(ctx, M, fmt, F, elenco):
    """Las piezas que caen SOBRE la maqueta de una mesa: una a la vez, abajo a la izquierda del marco (donde la maqueta suelta
    pone su cifra), sin taparle más de MAQUETA_GOLPE_ALTO; cada una se va de un corte cuando entra la siguiente (o se barre con
    la mesa). No hay repliegue: la maqueta es lo que se mira. → lo mismo que `componer`."""
    Fz = FORMATOS[fmt]
    K = marco_clip(ctx, M, fmt)
    margen, pie = K["margen"], K["pie"] + 22   # la pieza (girada) no tapa el pie del marco
    nom = "%s E%s" % (M["id"], "–".join(str(ctx["es"][i]["n"]) for i in dict.fromkeys((M["idx"][0], M["idx"][-1]))))
    out, fallas = [], []
    fin_mesa = M["fin"] - (0.46 if M.get("_barre", True) else 0.0)
    gs = M["golpes"]
    for k, g in enumerate(gs):
        g.setdefault("giro", GIROS_V[k % len(GIROS_V)])
        w, h, ex = medida_v(ctx, g, F, min(K["w"] - 2 * margen, 860), elenco)
        f = float(ex.get("f", 1.0)) * Fz.get("escala", 1.0)
        f = min(f, K["h"] * MAQUETA_GOLPE_ALTO / float(max(1, h)), (K["w"] - 2 * margen) / float(max(1, w)))
        wv, hv = int(w * f), int(h * f)
        p = {"g": g, "x": K["x"] + margen, "y": K["y"] + K["h"] - pie - hv, "w": w, "h": h, "ex": ex, "f": round(f, 3), "wv": wv, "hv": hv, "t": g["_t"],
             "hasta": round(gs[k + 1]["_t"] - LEAD, 3) if k + 1 < len(gs) else None, "k": k}
        out.append(p)
        if f < ESCALA_MIN * Fz.get("escala", 1.0) - 0.001:
            fallas.append("MV11 %s golpe %d (%s, %s): sobre la maqueta se dibujaría al %d %% (no puede taparle más del %d %% del alto): ahí va una cifra, una fecha "
                          "o una nota corta; lo demás, en otra mesa" % (nom, k + 1, g["tipo"], fmt, round(100 * f / Fz.get("escala", 1.0)), round(100 * MAQUETA_GOLPE_ALTO)))
    for p in out:   # MV8: cada texto, su tiempo al frente
        if p["g"].get("_ya") or not palabras_de(p["g"]):
            continue
        hasta = p["hasta"] if p["hasta"] is not None else fin_mesa
        pide, n = lectura_de(ctx, p["g"], p["t"], hasta)
        if hasta - p["t"] < pide - 0.05:
            fallas.append("MV8 %s golpe %d (%s «%s»): queda %.1f s sobre la maqueta y pide %.1f s (%d palabras que la voz no dice): acorta el texto, o quita la "
                          "pieza que la reemplaza" % (nom, p["k"] + 1, p["g"]["tipo"], resumen_golpe(p["g"])[:40], hasta - p["t"], pide, n))
    return {"cab": K["cab"], "tits": K["tits"], "piezas": out, "compactas": [], "fallas": fallas, "y0": K["cab"]["y0"], "marco": K}


def retrato_nodo(ctx, n, F):
    """El retrato de un nodo de la jerarquía: (archivo, ancho, alto, foco) o None. Sale de su `foto` (id o ruta, con `foco`) o del elenco (`persona`)."""
    arch, foco = None, n.get("foco") if isinstance(n.get("foco"), dict) else None
    if n.get("foto"):
        r = F.get(n["foto"]) or next((r for r in F.values() if r.get("archivo") == n["foto"]), None)
        arch = (r or {}).get("archivo")
    if not arch and (n.get("persona") or n.get("nombre")):
        p = retrato_de(ctx["elenco"], {"persona": n.get("persona") or n.get("nombre")})
        if p:
            arch, foco = p["foto"], foco or p.get("foco")
    if not arch:
        return None
    r = next((r for r in F.values() if r.get("archivo") == arch), {})
    tw, th = (r.get("tamano") or [800, 800])[:2]
    return arch, tw, th, foco if foco and "x" in foco else None


def dibujar_red(ctx, m, g, x, y, w, h, ex, k, F, usados):
    """La jerarquía de personas: cartas por nivel (retrato, nombre, cargo), hilos entre ellas (sólido = hecho; punteado =
    alegato, con la etiqueta «Según…» arriba, que entra ANTES que las caras), quien acusa aparte y sin hilos, y el estado del
    caso abajo. Cada carta entra cuando la voz la nombra; una carta con `clave` entra como clave («El Uno») y se voltea a la
    cara cuando la voz dice el nombre."""
    C, T, f = ctx["C"], g["_t"], m.f
    S, o = ctx["es"][g["_i"]], ctx["offs"][g["_i"]]

    def t_de(frase, por):
        r = buscar(S, frase or "", 0) if frase else None
        return round(o + S["palabras"][r[1]]["start"], 3) if r else por
    nodos = [n for n in g.get("nodos") or [] if isinstance(n, dict)]
    acus = [n for n in g.get("acusadores") or [] if isinstance(n, dict)][:RED_ACUSADORES]
    niveles = ex.get("niveles") or [0]
    y0 = 64 if g.get("etiqueta") else 0
    if g.get("etiqueta"):
        m.pieza(T, x, y, 10, -1.5, '<div class="etq cond">%s</div>' % esc(g["etiqueta"]), sfx="papel", sombra=True)
    pos, ult = {}, T + 0.3

    def carta(n, cx, cy, clase, j):
        nonlocal ult
        nid = "%s-n%d" % (m.id, m.k + 1)
        rt = retrato_nodo(ctx, n, F)
        img = ""
        if rt:
            arch, tw, th, fo = rt
            usados.add(arch)
            if fo:
                s = 118 / max(1.0, fo["w"] * tw * 1.9)
                ix, iy = 59 - (fo["x"] + fo["w"] / 2) * tw * s, 62 - (fo["y"] + fo["h"] / 2) * th * s
            else:
                s = max(118 / tw, 140 / th)
                ix, iy = (118 - tw * s) / 2, (140 - th * s) / 2
            img = '<div class="rt"><img src="assets/%s" style="left:%.0fpx;top:%.0fpx;width:%.0fpx" alt=""></div>' % (arch, ix, iy, tw * s)
        tn = max(T + 0.35 + 0.12 * j, t_de(n.get("dice"), ult + 0.5))
        tc = t_de(n.get("clave_dice"), None) if n.get("clave") else None
        entra = max(T + 0.35 + 0.12 * j, min(tn, tc)) if tc is not None else tn
        ult = max(ult, entra)
        dentro = ('<div class="nd%s">%s<div><div class="nm cond">%s</div>%s</div>%s</div>'
                  % (clase, img, esc(n.get("nombre")), '<div class="cg">%s</div>' % esc(n["cargo"]) if n.get("cargo") else "",
                     '<div id="%s-cl" class="cl cond">%s</div>' % (nid, esc(n["clave"])) if tc is not None and tc < tn - 0.2 else ""))
        m.pieza(entra, x + int(cx * f), y + int(cy * f), RED_CARTA, (-1.2, 1.2, -0.8, 1)[j % 4], dentro, sfx="roce" if j % 2 == 0 else "obturador" if rt else None)
        if tc is not None and tc < tn - 0.2:   # la clave se voltea a la cara
            m.tl.append('tl.fromTo("#%s-cl",{scaleX:1,opacity:1},{scaleX:0,opacity:1,duration:.16,ease:"power2.in"},%.3f);' % (nid, m.loc(tn - 0.16)))
            m.tl.append('tl.set("#%s-cl",{opacity:0},%.3f);' % (nid, m.loc(tn)))
            m.sfx.append((tn, "impacto"))
            ult = max(ult, tn)
        if n.get("id"):
            pos[n["id"]] = (cx, cy, max(entra, tn))

    j = 0
    for li, niv in enumerate(niveles):
        fila = [n for n in nodos if int(n.get("nivel") or 0) == niv][:RED_POR_NIVEL]
        for q, n in enumerate(fila):
            cx = (791 - RED_CARTA) // 2 if len(fila) == 1 else (0 if q == 0 else 791 - RED_CARTA)
            carta(n, cx, y0 + li * RED_PASO, "", j)
            j += 1
    # los hilos: de la carta de abajo a la de arriba; punteado = alegato
    lineas, anim = "", []
    for q, a in enumerate(g.get("aristas") or []):
        if not isinstance(a, dict) or a.get("de") not in pos or a.get("a") not in pos:
            continue
        (x1, y1, t1), (x2, y2, t2) = pos[a["de"]], pos[a["a"]]
        if y1 < y2:
            (x1, y1), (x2, y2) = (x2, y2), (x1, y1)
        ax, ay, bx, by = (x1 + RED_CARTA / 2) * f, (y1 + 4) * f, (x2 + RED_CARTA / 2) * f, (y2 + RED_ALTO + 4) * f
        ta = max(t1, t2) + 0.25
        ta = max(ta, t_de(a.get("dice"), ta))
        lid = "%s-h%d-%d" % (m.id, m.k, q)
        lineas += ('<clipPath id="%s-c"><rect id="%s-r" x="0" y="%.0f" width="%d" height="0"/></clipPath><line clip-path="url(#%s-c)" x1="%.0f" y1="%.0f" x2="%.0f" y2="%.0f" '
                   'stroke="%s" stroke-width="%d" stroke-linecap="round"%s/>' % (lid, lid, ay, int(w * f) + 40, lid, ax, ay, bx, by, C["papel"], 8 if a.get("atribuida") else 10,
                                                                             ' stroke-dasharray="4 20"' if a.get("atribuida") else ""))
        anim.append('tl.fromTo("#%s-r",{attr:{y:%.0f,height:0}},{attr:{y:%.0f,height:%.0f},duration:.5,ease:"power1.inOut"},%.3f);' % (lid, ay, by, max(1.0, ay - by), m.loc(ta)))
        m.sfx.append((ta, "cuerda"))
        ult = max(ult, ta)
    if lineas:
        sid = "%s-hs%d" % (m.id, m.k)
        m.html.append('<svg id="%s" class="pz" style="left:%dpx;top:%dpx;z-index:8" width="%d" height="%d" data-layout-ignore>%s</svg>' % (sid, x, y, int(w * f) + 40, int(h * f) + 20, lineas))
        m.tl += anim
        m.extra.append("#" + sid)
    ya = y0 + len(niveles) * RED_PASO - (RED_PASO - RED_ALTO)
    if acus:
        ta0 = max(T + 0.5, min([t_de(n.get("dice"), 10 ** 6) for n in acus] + [ult + 0.6]) - 0.3)
        m.pieza(ta0, x, y + int((ya + 8) * f), 10, 0, '<div class="qa mono">%s</div>' % esc(g.get("acusa") or "Quién acusa"), sfx=None, sombra=False)
        for q, n in enumerate(acus):
            carta(n, 0 if q == 0 else 791 - RED_CARTA, ya + 44, " inv", j)
            j += 1
        ya += 44 + RED_ALTO
    if g.get("estado"):
        m.pieza(max(ult + 0.4, t_de(g.get("estado_dice"), ult + 0.6)), x, y + int((ya + 14) * f), 10, 0, '<div class="est mono">%s</div>' % esc(g["estado"]), sfx="sello", sombra=False)


# m179: la página de un documento en el cuadro vertical queda con letra de ≈ 24 px (se entiende por el subrayado, pero no se lee
# sola). Con una frase subrayada corta, la pieza la escribe en grande junto a una miniatura de la página real con su marcador;
# `"vista": "pagina"` en el golpe deja la página entera, `"vista": "frase"` fuerza la frase aunque sea larga.
DOC_FRASE_MAX = 24        # palabras de la frase subrayada hasta las que la pieza va en grande
DOC_MINI_ANCHO = 250      # la miniatura de la página
DOC_MINI_ALTO_MAX = 420


def medida_doc_frase(g, D, W):
    w = min(W, ANCHO_PIEZA)
    tw = DOC_MINI_ANCHO
    dentro = w - 52 - tw - 24
    L = D.get("lineas") or []
    y1 = min(1.0, max(l[1] + l[3] for l in L) + 0.08) if L else 0.45
    kt = tw / ((1 - 2 * D["x0"]) * D["pw"])
    th = min(DOC_MINI_ALTO_MAX, max(120, int((y1 - D["y0"]) * D["ph"] * kt)))
    n = len(D["frase"].split())
    px = 50 if n <= 12 else 44 if n <= 18 else 40
    tit = g.get("titulo") or D["tab"][1] or "Documento"
    alto_txt = 30 + 40 * renglones(tit, 40, dentro) + 14 + int(px * 1.2) * renglones("«%s»" % D["frase"], px, int(dentro * 0.88), False)   # semibold: más ancha que 0.52 em
    return w, 22 + max(th, alto_txt) + 24 + 12, {"D": D, "frase_v": True, "tw": tw, "th": th, "kt": kt, "px": px, "tit": tit, "dentro": dentro}


def dibujar_doc_frase(ctx, m, g, x, y, w, h, ex, k, F, usados):
    """m179: el documento con su frase en grande (con el marcador que la subraya mientras la voz la lee) y, al lado, la
    miniatura de la página real con sus renglones marcados: la prueba de que la frase está ahí."""
    D, T = ex["D"], g["_t"]
    S, o = ctx["es"][g["_i"]], ctx["offs"][g["_i"]]
    pid = "%s-d%d" % (m.id, m.k + 1)
    kt = ex["kt"]
    marcas = "".join('<div id="%s-l%d" class="marca" style="left:%.0fpx;top:%.0fpx;width:%.0fpx;height:%.0fpx"></div>'
                     % (pid, j, (lx - D["x0"]) * D["pw"] * kt - 2, (ly - D["y0"]) * D["ph"] * kt - 2, lw * D["pw"] * kt + 4, lh * D["ph"] * kt + 4)
                     for j, (lx, ly, lw, lh) in enumerate(D.get("lineas") or []))
    img = ""
    if D.get("img"):
        usados.add(D["img"])
        img = '<img src="assets/%s" style="left:%.0fpx;top:%.0fpx;width:%.0fpx" alt="">' % (D["img"], -D["x0"] * D["pw"] * kt, -D["y0"] * D["ph"] * kt, D["pw"] * kt)
    dentro = ('<div class="docf"><div class="mini" style="width:%dpx;height:%dpx">%s%s</div><div style="width:%dpx;min-width:0"><div class="k" data-layout-ignore>%s</div>'
              '<div class="t cond">%s</div><div class="x" style="font-size:%dpx">«<span id="%s-hl" class="hl">%s</span>»</div></div></div>'
              % (ex["tw"], ex["th"], img, marcas, ex["dentro"], esc((D["tab"][0] or "Documento")[:30]), esc(ex["tit"]), ex["px"], pid, esc(D["frase"])))
    m.pieza(T, x, y, w, max(-1.5, min(1.5, GIROS_V[k % len(GIROS_V)])), dentro, ya=g.get("_ya", False))

    def t_de(frase, fin=False):
        r = buscar(S, frase or "", 0) if frase else None
        return round(o + S["palabras"][r[2 if fin else 1]]["end" if fin else "start"], 3) if r else None
    pal = D["frase"].split()
    t0 = max(T + 0.4, t_de(g.get("lee")) or t_de(" ".join(pal[:3])) or T + 0.6)
    if not g.get("_ya") and g.get("escanea", True) is not False:   # la luz del escáner pasa una vez y deja el marcador (2026-11-18)
        t0 = max(t0, T + 1.0)
        MS.escaner_sobre(m, x, y, w, h, t0)
    t1 = max(t0 + 1.0, t_de(g.get("lee_hasta") or " ".join(pal[-3:]), fin=True) or t0 + 0.3 * len(pal))
    d_hl = MS.ventana_anim(m, t0, t1 - t0) if not g.get("_ya") else t1 - t0
    if not d_hl:   # usuario 2026-11-18: sin tiempo para terminar de marcar la frase, no se empieza a marcar
        return
    t1 = t0 + d_hl
    m.tl.append('tl.fromTo("#%s-hl",{backgroundSize:"0%% 100%%"},{backgroundSize:"100%% 100%%",duration:%.2f,ease:"none"},%.3f);' % (pid, t1 - t0, m.loc(t0)))
    for j in range(len(D.get("lineas") or [])):
        m.tl.append('tl.fromTo("#%s-l%d",{scaleX:0,transformOrigin:"0%% 50%%"},{scaleX:1,duration:%.2f,ease:"none"},%.3f);'
                    % (pid, j, (t1 - t0) / max(1, len(D["lineas"])), m.loc(t0 + j * (t1 - t0) / max(1, len(D["lineas"])))))
    m.sfx.append((t0, "marcador"))


def acto_kicker(g):
    return " · ".join(str(x) for x in (g.get("kicker"), g.get("rol")) if x)


def dibujar_acto(ctx, m, g, x, y, w, h, ex, k, F, usados):
    """El chip de acto (m311): el título del acto del guion, en tinta con el filo café, y debajo de su línea el lugar y la
    fecha en letra de máquina. Nunca «Acto N de M» (usuario, 2026-11-15). Se distingue de la ficha de institución (papel con
    la franja arriba): no es alguien ni algo que la voz nombra, es el rótulo del tramo."""
    kk = acto_kicker(g)
    dentro = '<div class="acto">%s<div class="cond" style="font-size:%dpx">%s</div></div>' % (
        '<div class="k" data-layout-ignore>%s</div>' % esc(kk) if kk else "", ex.get("px", 60), esc(g.get("nombre")))
    m.pieza(g["_t"], x, y, w, max(-1.0, min(1.0, GIROS_V[k % len(GIROS_V)])), dentro, sfx="papel", ya=g.get("_ya", False))


def valor_num(v):
    """«Q45,259», «1.8 veces», 46.1 → 45259.0, 1.8, 46.1 (None si no hay número)."""
    if isinstance(v, (int, float)):
        return float(v)
    m_ = re.search(r"-?\d[\d,]*(?:\.\d+)?", str(v or ""))
    return float(m_.group(0).replace(",", "")) if m_ else None


def dibujar_barra(ctx, m, g, x, y, w, h, ex, k, F, usados):
    """La cifra con su medida: 2–5 barras (etiqueta, valor) a la misma escala. La pieza entra con su rótulo y cada barra
    crece cuando la voz dice su valor (o su `dice`); la que lleva `acento` (o la última) va en el color de acento."""
    C, T = ctx["C"], g["_t"]
    S, o = ctx["es"][g["_i"]], ctx["offs"][g["_i"]]
    bs = [b for b in g.get("barras") or [] if isinstance(b, dict)][:BARRAS_MAX]
    vals = [valor_num(b.get("valor")) or 0.0 for b in bs]
    tope = max(vals + [1e-9])
    ac = -1 if g.get("crema") else next((j for j, b in enumerate(bs) if b.get("acento")), len(bs) - 1)   # en crema ninguna destaca (MV13)
    pid = "%s-b%d" % (m.id, m.k + 1)
    filas = "".join('<div class="fi%s"><div class="et cond"><span>%s</span><span class="v">%s</span></div><div class="pi"><b id="%s-%d" style="width:%.1f%%"></b></div></div>'
                    % (" ac" if j == ac else "", esc(b.get("etiqueta")), esc(str(b.get("texto") or (num_txt(b["valor"]) if valor_num(b.get("valor")) is not None else ""))), pid, j, 100.0 * max(0.0, v) / tope)
                    for j, (b, v) in enumerate(zip(bs, vals)))
    dentro = '<div class="barras">%s%s%s</div>' % ('<div class="h cond">%s</div>' % esc(g["titulo"]) if g.get("titulo") else "", filas,
                                                  '<div class="f">%s</div>' % esc(g["fuente"]) if g.get("fuente") else "")
    m.pieza(T, x, y, w, max(-1.5, min(1.5, GIROS_V[k % len(GIROS_V)])), dentro, sfx="papel", ya=g.get("_ya", False))

    def t_de(frase, por):
        r = buscar(S, frase or "", 0) if frase else None
        return round(o + S["palabras"][r[1]]["start"], 3) if r else por
    t_prev = T + 0.15
    for j, b in enumerate(bs):
        td = t_de(b.get("dice"), None)
        if T > o + S["dur"] or (td is not None and td < T - 0.5):   # la vuelta del bucle (el cuadro 0 otra vez): las barras ya están llenas
            m.tl.append('tl.set("#%s-%d",{scaleX:1},0);' % (pid, j))
            continue
        tj = max(t_prev, td if td is not None else t_prev + (0.35 if j else 0.15))
        m.tl.append('tl.fromTo("#%s-%d",{scaleX:0},{scaleX:1,duration:.55,ease:"power3.out"},%.3f);' % (pid, j, m.loc(tj)))
        m.sfx.append((tj + 0.1, "impacto" if j == ac else "tic"))
        t_prev = tj + 0.2


class MesaV(Mesa):
    """Una mesa del cuadro vertical: piezas que pueden terminar antes del barrido (repliegue) y compactas sin entrada."""

    def __init__(self, mid, ini, fin, barrer, css, Fz):
        super().__init__(mid, ini, fin, barrer, css, ancho=Fz["w"], alto=Fz["h"], centro=(400, 680), medio_y=(Fz["y1"] + 420) // 2, barrido=-1500)
        self.hasta = None
        self.y1 = Fz.get("y1")   # el borde de abajo de la zona de piezas (debajo van los subtítulos)

    def pieza(self, g, x, y, w, giro, dentro, sfx="papel", ya=False, sombra=True, velo=True):
        pid = super().pieza(g, x, y, w, giro, dentro, sfx=sfx, ya=ya, sombra=sombra, velo=False)
        if self.hasta is not None:
            p = self.piezas[-1]
            p["fin"] = self.loc(self.hasta)
            self.html[-1] = re.sub(r'data-duration="[\d.]+"', 'data-duration="%.3f"' % max(0.1, round(p["fin"] - p["t0"], 3)), self.html[-1], count=1)
        return pid

    def estatica(self, x, y, w, giro, dentro, desde, hasta=None):
        self.k += 1
        pid = "%s-c%d" % (self.id, self.k)
        t0 = self.loc(desde)
        fin = self.loc(hasta) if hasta is not None else round(self.fin - self.ini, 3)
        self.html.append('<div id="%s" class="clip pz" data-start="%.3f" data-duration="%.3f" data-track-index="%d" data-layout-allow-overlap '
                         'data-layout-allow-occlusion style="left:%dpx;top:%dpx;width:%dpx;z-index:%d"><div id="%s-mov" class="mov"><div class="pila">%s'
                         '<i class="velo" style="opacity:.5"></i></div></div></div>' % (pid, t0, max(0.1, round(fin - t0, 3)), 1 + self.k % 6, x, y, w, 4 + self.k % 4, pid, dentro))
        self.tl.append('tl.fromTo("#%s-mov",{rotation:%s,opacity:0},{rotation:%s,opacity:1,duration:.14,ease:"none"},%.3f);' % (pid, giro, giro, t0))
        self.piezas.append(dict({"id": pid, "t0": t0, "giro": giro, "velo": False}, **({"fin": fin} if hasta is not None else {})))
        return pid

    def cerrar(self):
        todas = self.piezas
        self.piezas = [p for p in todas if "fin" not in p]   # el barrido se lleva solo lo que sigue en la mesa
        try:
            return super().cerrar()
        finally:
            self.piezas = todas


def iconos_redes():
    """Los logos de las redes del cierre (los de video/cierre.html: una sola fuente)."""
    if not hasattr(iconos_redes, "c"):
        s = open(os.path.join(RAIZ, "video", "cierre.html"), encoding="utf-8").read()
        blo = s[s.index("const ICONOS = {"):]
        blo = blo[:blo.index("};")]
        iconos_redes.c = {m.group(1): m.group(2) for m in re.finditer(r"^\s*(\w+):\s*'(.*)',\s*$", blo, re.M)}
    return iconos_redes.c


# ---------- la mesa con oficio (2026-11-18, propuesta «Mesa dinámica» aprobada por el usuario) ----------
# lo común (CSS_OFICIO, colores_mesa, entrada_de, SUPERFICIE_ACTO, MINI, tres_js) vive en mesa.py desde el 2026-11-20
def rgba(hexa, a):
    return "rgba(%d,%d,%d,%.2f)" % (tuple(int(hexa.lstrip("#")[i:i + 2], 16) for i in (0, 2, 4)) + (a,))


def marcas_mesa(ctx, m, M, dibujadas, compactas=()):
    """Lo que obra sobre piezas ya puestas: el hilo que se tiende de una a otra (con su etiqueta) y la luz que deja encendida
    una y apaga las demás hasta que entra la siguiente pieza. Los dos entran con su `dice`. Si la pieza ya se replegó, van a
    su versión compacta (arriba)."""
    import math
    C = ctx["C"]
    por_g = {id(d["g"]): d for d in dibujadas}

    def donde(d, T):
        if d is None:
            return None
        if d["hasta"] is None or d["hasta"] > T:
            return d
        c = next((c for c in compactas if c["g"] is d["g"] and c["desde"] <= T + 0.05 and (c["hasta"] is None or c["hasta"] > T)), None)
        return dict(d, pid=None, x=c["x"], y=c["y"], wv=c["w"], hv=c["h"], hasta=c["hasta"]) if c else None
    for g in M["golpes"]:
        if g.get("tipo") not in MS.MARCAS_MESA:
            continue
        T = g["_t"]
        if g["tipo"] == "hilo":
            A, B = [donde(por_g.get(id(MS.ref_golpe(M, g.get(c)))), T) for c in ("de", "a")]
            if not A or not B or A["g"] is B["g"]:
                continue
            ax, ay, bx, by = A["x"] + A["wv"] / 2.0, A["y"] + 14, B["x"] + B["wv"] / 2.0, B["y"] + 14
            x0_, y0_ = min(ax, bx) - 40, min(ay, by) - 40
            largo = math.hypot(ax - bx, ay - by)
            hid = "%s-hilo%d" % (m.id, g.get("_j", 0))
            m.html.append('<svg id="%s" class="pz" style="left:%dpx;top:%dpx;z-index:55;overflow:visible;opacity:0" width="%d" height="%d" data-layout-ignore>'
                          '<line id="%s-l" x1="%.0f" y1="%.0f" x2="%.0f" y2="%.0f" stroke="%s" stroke-width="7" stroke-linecap="round" stroke-dasharray="%.0f" stroke-dashoffset="%.0f"/>'
                          '<circle cx="%.0f" cy="%.0f" r="13" fill="%s" stroke="%s" stroke-width="4"/>'
                          '<circle id="%s-b" cx="%.0f" cy="%.0f" r="13" fill="%s" stroke="%s" stroke-width="4" opacity="0"/></svg>'
                          % (hid, x0_, y0_, abs(ax - bx) + 80, abs(ay - by) + 80, hid, ax - x0_, ay - y0_, bx - x0_, by - y0_, C["acento"], largo + 2, largo + 2,
                             ax - x0_, ay - y0_, C["acento"], C["tinta"], hid, bx - x0_, by - y0_, C["acento"], C["tinta"]))
            m.tl.append('tl.fromTo("#%s",{opacity:0},{opacity:1,duration:.12},%.3f);' % (hid, m.loc(T - 0.12)))
            m.tl.append('tl.fromTo("#%s-l",{attr:{"stroke-dashoffset":%.0f}},{attr:{"stroke-dashoffset":0},duration:.6,ease:"power2.out"},%.3f);' % (hid, largo + 2, m.loc(T)))
            m.tl.append('tl.fromTo("#%s-b",{opacity:0},{opacity:1,duration:.1},%.3f);' % (hid, m.loc(T + 0.56)))
            m.sfx.append((round(T, 3), "cuerda"))
            sels = ["#" + hid]
            if g.get("texto"):
                tid = hid + "-t"
                m.html.append('<div id="%s" class="pz hilo-tag cond" style="left:%dpx;top:%dpx;z-index:56;transform:rotate(-3deg)" data-layout-ignore>%s</div>'
                              % (tid, (ax + bx) / 2 - 60, (ay + by) / 2 - 22, esc(g["texto"])))
                m.tl.append('tl.fromTo("#%s",{opacity:0,y:10},{opacity:1,y:0,duration:.25},%.3f);' % (tid, m.loc(T + 0.5)))
                sels.append("#" + tid)
            hasta = min([d["hasta"] for d in (A, B) if d["hasta"] is not None] or [None]) if any(d["hasta"] is not None for d in (A, B)) else None
            for s_ in sels:
                if hasta is not None:
                    m.tl.append('tl.set("%s",{opacity:0},%.3f);' % (s_, m.loc(hasta)))
                else:
                    m.extra.append(s_)
        else:   # la luz sobre lo nombrado: nada se mueve; las demás bajan su luz
            A0 = por_g.get(id(MS.ref_golpe(M, g.get("a"))))
            A = donde(A0, T)
            if not A:
                continue
            fin = next((d["t"] - LEAD for d in sorted(dibujadas, key=lambda d: d["t"]) if d["t"] > T + 0.05 and not d["g"].get("_acto")), None)
            lid = "%s-luz%d" % (m.id, g.get("_j", 0))
            cx, cy, r_ = A["x"] + A["wv"] / 2.0, A["y"] + A["hv"] / 2.0, max(A["wv"], A["hv"]) * 0.95
            m.html.append('<div id="%s" class="pz luz" style="left:%dpx;top:%dpx;width:%dpx;height:%dpx;z-index:3;background:radial-gradient(closest-side,%s,%s)" data-layout-ignore></div>'
                          % (lid, cx - r_, cy - r_, 2 * r_, 2 * r_, rgba(C["papel"], 0.20), rgba(C["papel"], 0.0)))
            m.html.append('<div id="%s-m" class="pz luz" style="left:%dpx;top:%dpx;width:%dpx;height:%dpx;z-index:60;border:7px solid %s;box-shadow:0 0 90px 18px %s" data-layout-ignore></div>'
                          % (lid, A["x"] - 12, A["y"] - 12, A["wv"] + 24, A["hv"] + 24, C["acento"], rgba(C["acento"], 0.35)))
            m.tl.append('tl.fromTo("#%s,#%s-m",{opacity:0},{opacity:1,duration:.35},%.3f);' % (lid, lid, m.loc(T)))
            for d in dibujadas:
                if d is A0 or d["t"] > T + 0.05 or (d["hasta"] is not None and d["hasta"] <= T):
                    continue
                m.tl.append('tl.to("#%s-mov",{opacity:.28,filter:"grayscale(1)",duration:.35},%.3f);' % (d["pid"], m.loc(T)))
                if fin is not None:
                    m.tl.append('tl.to("#%s-mov",{opacity:1,filter:"grayscale(0)",duration:.3},%.3f);' % (d["pid"], m.loc(fin)))
            if fin is not None:
                m.tl.append('tl.to("#%s,#%s-m",{opacity:0,duration:.3},%.3f);' % (lid, lid, m.loc(fin)))
            else:
                m.extra += ["#" + lid, "#%s-m" % lid]
            m.sfx.append((round(T, 3), "lampara"))


def mesa_html_v(ctx, M, F, elenco, usados, fmt, primera=False, ultima=False):
    """Una mesa del video vertical → (HTML de su composición, efectos [(t, id)], lo compuesto)."""
    es, C = ctx["es"], ctx["C"]
    Fz = FORMATOS[fmt]
    m = MesaV(M["id"], M["ini"], M["fin"], barrer=not ultima, css=ctx["css"], Fz=Fz)
    S = es[M["idx"][0]]
    d = M["fin"] - M["ini"]
    M["_barre"] = not ultima
    if M["clase"] == AN.TIPO:
        # la pausa de anuncio: la plantilla de la marca en la columna de la mesa, con su rótulo y su cuenta; nada más en pantalla
        A = S.get("anuncio") or {}
        cab = cabeza(ctx, Fz, "")
        z = Fz.get("escala", 1)
        x0, col, y0 = Fz["x0"], Fz["x1b" if fmt == "9:16" else "x1"] - Fz["x0"], cab["barra"] + 48
        alto = Fz["y1"] - y0
        if A.get("logo"):
            usados.add(A["logo"])
        cuerpo, n, seg = AN.html_de(A, m.id + "-an", "assets/" + A["logo"] if A.get("logo") else None)
        m.css = m.css + "\n" + AN.css()
        marco = '<div class="an-marco" style="--an:%s"></div>' % C["anuncio"] if AN.plantillas()[A["plantilla"]].get("marco") else ""
        m.html.append('<div id="%s-an" class="clip an-zona" data-start="0" data-duration="%.3f" data-track-index="1" data-layout-allow-overlap style="left:%dpx;top:%dpx;'
                      'width:%dpx;height:%dpx;--an:%s;--an-tinta:%s;--an-filo:%s;--an-papel:%s;--an-oscuro:%s;--an-mesa:%s;--an-gris:%s">'
                      '<div style="zoom:%s;width:%dpx;height:%dpx">%s</div></div>%s'
                      % (m.id, d, x0, y0, col, alto, C["anuncio"], C["anunciotinta"], C["anunciofilo"], C["papel"], C["tinta"], C["mesa"], C["gris"],
                         z, int(col / z), int(alto / z), cuerpo, marco))
        m.tl += AN.tweens(A, m.id + "-an", n, seg)
        m.tl.append('tl.fromTo("#%s-an",{opacity:1},{opacity:0,duration:.25,ease:"none",immediateRender:false},%.3f);' % (m.id, max(0.3, d - 0.28)))
        m.sfx += [(M["ini"] + 0.25, "campanilla"), (M["fin"] - 0.3, "whoosh")]
        m.barrer = False
        return m.cerrar(), m.sfx, {"cab": cab, "tits": [(M["ini"], "")], "piezas": [], "compactas": [], "fallas": []}
    if M["clase"] == "temario":
        # SE21 (2026-12-06): la parte 1 de una serie dice qué cuenta cada parte; en pantalla, la lista de las partes (la de hoy
        # encendida) y cada una se enciende cuando la voz dice su ordinal («en la segunda…»). Nada más en pantalla
        import serie as SR   # noqa: E402
        cab = cabeza(ctx, Fz, "")
        x0, col = Fz["x0"], Fz["x1b" if fmt == "9:16" else "x1"] - Fz["x0"]
        y = cab["barra"] + (90 if fmt == "9:16" else 56)
        partes = SR.partes_de(ctx["st"]) or [{"n": k, "titulo": "Parte %d" % k} for k in range(1, int((ctx["E"].get("serie") or {}).get("de") or 1) + 1)]
        pal = S.get("palabras") or []
        px = 74 if fmt == "9:16" else 62
        m.html.append('<div id="%s-k" class="cie clip" data-start="0" data-duration="%.3f" data-track-index="1" style="left:%dpx;top:%dpx;width:%dpx">'
                      '<div id="%s-k-in" class="mono" style="font-size:26px;font-weight:600;color:%s">%s</div></div>'
                      % (m.id, d, x0, y - 54, col, m.id, C["acento"], esc("En %s partes" % SR.CARDINAL.get(len(partes), len(partes)))))
        m.tl.append('tl.fromTo("#%s-k-in",{opacity:0},{opacity:1,duration:.3,ease:"none"},0.05);' % m.id)
        for j, p in enumerate(partes):
            n_ = int(p.get("n") or j + 1)
            w = next((w for w in pal if VD._plano(w.get("text") or "").strip(".,;:") == VD._plano(SR.ORDINAL.get(n_, "@"))), None) if n_ > 1 else None
            t_on = 0.1 if n_ == 1 else (w["start"] if w else d * (n_ - 1) / max(1, len(partes)))
            tit = str(p.get("titulo") or "")
            m.html.append('<div id="%s-t%d" class="cie clip" data-start="0" data-duration="%.3f" data-track-index="%d" style="left:%dpx;top:%dpx;width:%dpx">'
                          '<div id="%s-t%d-in" class="li cond" style="display:flex;gap:26px;font-size:%dpx"><span style="color:%s;flex:none">%d</span><span>%s</span></div></div>'
                          % (m.id, j, d, 2 + j, x0, y, col, m.id, j, px, C["acento"], n_, esc(tit)))
            y += int(px * 0.96) * renglones(tit, px, col - 70) + 46
            m.tl.append('tl.fromTo("#%s-t%d-in",{x:-50,opacity:0},{x:0,opacity:.3,duration:.35,ease:"power3.out"},%.3f);' % (m.id, j, 0.05 + 0.08 * j))
            m.tl.append('tl.fromTo("#%s-t%d-in",{opacity:.3},{opacity:1,duration:.25,ease:"none",immediateRender:false},%.3f);' % (m.id, j, max(0.45, t_on)))
            m.sfx.append((M["ini"] + max(0.45, t_on), "papel"))
        m.tl.append('tl.to("#%s-k-in, %s",{opacity:0,duration:.25,ease:"none"},%.3f);'
                    % (m.id, ", ".join("#%s-t%d-in" % (m.id, j) for j in range(len(partes))), max(0.5, d - 0.3)))
        m.barrer = False
        return m.cerrar(), m.sfx, {"cab": cab, "tits": [(M["ini"], "")], "piezas": [], "compactas": [], "fallas": []}
    if M["clase"] == "cierre":
        E = ctx["E"]
        ci, T = E.get("cierre") or {}, S.get("T") or {}
        tits = titulos_de(ctx, M)
        cab = max((cabeza(ctx, Fz, t) for _, t in tits), key=lambda c: c["y0"])
        y0, x0, col = cab["y0"] + 16, Fz["x0"], Fz["x1b"] - Fz["x0"]
        rs = (ci.get("resumen") or [])[:3]
        ts = list(T.get("r") or [0.1, 1.6, 3.5])[:len(rs)]
        t_b = float(T.get("preg", 5.5))
        t_s = float(T.get("sigue", t_b + 4.0))
        y = y0 + 40
        for j, r in enumerate(rs):
            m.html.append('<div id="%s-r%d" class="cie clip" data-start="0" data-duration="%.3f" data-track-index="%d" style="left:%dpx;top:%dpx;width:%dpx">'
                          '<div id="%s-r%d-in" class="li cond"%s>%s</div></div>' % (m.id, j, max(0.3, t_b - 0.05), 1 + j, x0, y, col, m.id, j,
                                                                                   ' style="color:%s"' % C["acento"] if j == len(rs) - 1 else "", esc(r)))
            y += 74 * renglones(r, 74, col) + 96
            m.tl.append('tl.fromTo("#%s-r%d-in",{x:-60,opacity:0},{x:0,opacity:1,duration:.45,ease:"power3.out"},%.3f);' % (m.id, j, max(0.0, ts[j] - 0.1)))
            m.tl.append('tl.fromTo("#%s-r%d-in",{x:0,opacity:1},{x:-1500,opacity:1,duration:.4,ease:"power2.in",immediateRender:false},%.3f);' % (m.id, j, max(0.2, t_b - 0.5)))
            m.sfx.append((M["ini"] + ts[j], "papel"))
        m.sfx.append((M["ini"] + t_b - 0.45, "whoosh"))
        fin_txt = ci.get("final") or ""
        redes = [r for r in E.get("redes") or [] if r.get("red") in iconos_redes()]
        parte = int((E.get("serie") or {}).get("parte") or 0)
        if parte >= 2:   # una parte suelta de la serie: por dónde empezar (flujo-serie.md)
            m.html.append('<div id="%s-p1" class="cie clip" data-start="%.3f" data-duration="%.3f" data-track-index="6" style="left:%dpx;top:%dpx;width:%dpx">'
                          '<div id="%s-p1-in" class="p1 mono">Empieza por la Parte 1 · fijada en mi perfil</div></div>' % (m.id, t_b, d - t_b, x0, y0, col, m.id))
            m.tl.append('tl.fromTo("#%s-p1-in",{opacity:0},{opacity:1,duration:.4,ease:"none"},%.3f);' % (m.id, t_b))
            y0 += 52
        h_fin = 66 * renglones(fin_txt, 58, col, False)
        y_sg = y0 + h_fin + 34
        dos = fmt == "4:5"
        filas = -(-len(redes) // 2) if dos else len(redes)
        msj = 104   # el alto del mensaje fijo «Si quieres anunciarte…» (AN.MENSAJE), bajo las redes
        paso = int(min(108, max(80, (Fz["y1"] - msj - (y_sg + 136)) / float(max(1, filas)))))
        m.html.append('<div id="%s-fin" class="cie clip" data-start="%.3f" data-duration="%.3f" data-track-index="4" style="left:%dpx;top:%dpx;width:%dpx">'
                      '<div id="%s-fin-in" class="fin">%s</div></div>' % (m.id, t_b, d - t_b, x0, y0, col, m.id, esc(fin_txt)))
        m.tl.append('tl.fromTo("#%s-fin-in",{y:30,opacity:0},{y:0,opacity:1,duration:.5,ease:"power3.out"},%.3f);' % (m.id, t_b))
        m.html.append('<div id="%s-sg" class="cie clip" data-start="%.3f" data-duration="%.3f" data-track-index="5" style="left:%dpx;top:%dpx;width:%dpx">'
                      '<div id="%s-sg-in" class="sg cond">Sígueme en</div></div>' % (m.id, t_s, d - t_s, x0, y_sg, col, m.id))
        m.tl.append('tl.fromTo("#%s-sg-in",{y:30,opacity:0},{y:0,opacity:1,duration:.4,ease:"power3.out"},%.3f);' % (m.id, t_s))
        m.sfx.append((M["ini"] + t_s + 0.1, "impacto"))
        for j, r in enumerate(redes):
            cx = x0 + (col // 2 if dos and j % 2 else 0)
            cy = y_sg + 136 + paso * (j // 2 if dos else j)
            tj = t_s + 0.3 + 0.12 * j
            m.html.append('<div id="%s-rd%d" class="cie clip" data-start="%.3f" data-duration="%.3f" data-track-index="%d" style="left:%dpx;top:%dpx">'
                          '<div id="%s-rd%d-in" class="rd"%s><svg viewBox="0 0 24 24">%s</svg><span>%s</span></div></div>'
                          % (m.id, j, tj, max(0.2, d - tj), 1 + j % 3, cx, cy, m.id, j, ' style="font-size:44px"' if dos else "", iconos_redes()[r["red"]], esc(r.get("handle"))))
            m.tl.append('tl.fromTo("#%s-rd%d-in",{x:-40,opacity:0},{x:0,opacity:1,duration:.35,ease:"power3.out"},%.3f);' % (m.id, j, tj))
        # el mensaje fijo del cierre (usuario, 2026-11-30): entra con «Sígueme en» para que alcance a leerse en la cola
        y_m = min(Fz["y1"] - msj + 14, y_sg + 136 + paso * filas + 10)
        m.html.append('<div id="%s-an" class="cie clip" data-start="%.3f" data-duration="%.3f" data-track-index="7" style="left:%dpx;top:%dpx;width:%dpx">'
                      '<div id="%s-an-in" class="anm" style="border-top-color:%s"><svg viewBox="0 0 22 18" style="stroke:%s"><path d="M1 1H21V13H9L4 17V13H1Z"/></svg>'
                      '<span>%s</span></div></div>' % (m.id, t_s, d - t_s, x0, y_m, col, m.id, C["anuncio"], C["anuncio"], esc(AN.MENSAJE)))
        m.tl.append('tl.fromTo("#%s-an-in",{opacity:0},{opacity:1,duration:.35,ease:"none"},%.3f);' % (m.id, t_s + 0.15))
        m.barrer = False
        return m.cerrar(), m.sfx, {"cab": cab, "tits": tits, "piezas": [], "compactas": [], "fallas": []}
    # la mesa con oficio (2026-11-18): una superficie por tramo (noche, corcho, expediente: del tema) y, al cambiar de tramo,
    # una carpeta con su nombre en la pestaña barre la mesa (nunca el número del acto)
    acto = ctx["es"][M["idx"][0]].get("acto")
    sup = M.get("superficie") or SUPERFICIE_ACTO.get(acto if isinstance(acto, int) else 0, "noche")
    if sup in ("corcho", "expediente"):
        m.html.append('<div class="superficie sup-%s" data-layout-ignore></div>' % sup)
    ac = next((g for g in M["golpes"] if g.get("_acto")), None)
    if ac and not primera and M["clase"] in ("mesa", "maqueta"):
        top = Fz["arriba"] + 300
        cid = "%s-carpeta" % m.id
        rol = " · ".join(str(x) for x in (ac.get("kicker"), ac.get("rol")) if x)
        m.html.append('<div id="%s" class="carpeta" style="left:%dpx;top:%dpx;width:%dpx;height:%dpx" data-layout-ignore><div class="pest cond">%s</div>%s</div>'
                      % (cid, Fz["x0"] - 30, top, Fz["x1b"] - Fz["x0"] + 60, max(300, Fz["y1"] - top - 30), esc(ac.get("nombre")),
                         '<div class="etq"><div class="mono">%s</div></div>' % esc(rol) if rol else ""))
        m.tl.append('tl.fromTo("#%s",{x:0,y:%d},{x:0,y:0,duration:.34,ease:"power3.out"},0);' % (cid, Fz["h"]))
        m.tl.append('tl.to("#%s",{x:-%d,duration:.32,ease:"power2.in"},.66);' % (cid, Fz["w"] + 200))
        m.sfx.append((round(M["ini"] + 0.05, 3), "carpeta"))
    tablero = M["clase"] == "tablero"
    if tablero:
        tits = titulos_de(ctx, M)
        cab = cabeza(ctx, Fz, tits[0][1] if tits else "")
        clip = "clips/e%d.mp4" % S["n"]
        usados.add(clip)
        ancho = Fz["x1b"] - Fz["x0"]
        alto = int(ancho * TABLERO_LADOS[1] / float(TABLERO_LADOS[0]))
        if cab["y0"] + alto > Fz["y1"]:
            alto = Fz["y1"] - cab["y0"]
            ancho = int(alto * TABLERO_LADOS[0] / float(TABLERO_LADOS[1]))
        # el marco llega hasta donde llega lo dibujado (tableros → *.alto.json): una tarjeta corta no deja medio marco vacío
        fa = os.path.join(ctx["trabajo"], "clips_tablero", "e%d.alto.json" % S["n"])
        marco = alto
        try:
            h_ = leer(fa)["alto"] if os.path.exists(fa) else None
            if h_:
                marco = min(alto, int((h_ + 36) * alto / float(TABLERO_LADOS[1])))
        except (OSError, ValueError, KeyError, TypeError):
            pass
        x = Fz["x0"] + (Fz["x1b"] - Fz["x0"] - ancho) // 2
        y = cab["y0"] + max(0, (Fz["y1"] - cab["y0"] - marco) // 3)
        m.html.append('<div id="%s-marco" class="pz pizarra" style="left:%dpx;top:%dpx;width:%dpx;height:%dpx;z-index:5" data-layout-allow-overlap>'
                      '<video id="%s-anim" class="clip" data-start="0" data-duration="%.3f" data-track-index="0" muted playsinline src="assets/%s" '
                      'style="position:absolute;left:0;top:0;width:%dpx;height:%dpx;object-fit:cover"></video></div>' % (m.id, x, y, ancho, marco, m.id, d, clip, ancho, alto))
        m.tl.append('tl.fromTo("#%s-marco",{y:60,opacity:0},{y:0,opacity:1,duration:.4,ease:"power3.out"},0);' % m.id)
        m.sfx.append((M["ini"] + 0.2, "whoosh"))
        if not M["golpes"]:
            m.extra.append("#%s-marco" % m.id)
            return m.cerrar(), m.sfx, {"cab": cab, "tits": tits, "piezas": [], "compactas": [], "fallas": []}
        corte = m.loc(M["golpes"][0]["_t"] - LEAD)
        m.html[-1] = m.html[-1].replace('data-duration="%.3f"' % d, 'data-duration="%.3f"' % max(0.2, corte), 1)
        m.tl.append('tl.set("#%s-marco",{opacity:0},%.3f);' % (m.id, corte))
    if M["clase"] == "maqueta":   # la maqueta 3D: su clip (clips_maqueta/<mesa>.mp4) ocupa el marco toda la mesa; los golpes caen encima
        K = marco_clip(ctx, M, fmt)
        clip = "maquetas/%s.mp4" % M["id"]
        usados.add(clip)
        m.html.append('<div id="%s-marco" class="pz maqueta" style="left:%dpx;top:%dpx;width:%dpx;height:%dpx;z-index:5" data-layout-allow-overlap>'
                      '<video id="%s-anim" class="clip" data-start="0" data-duration="%.3f" data-track-index="0" muted playsinline src="assets/%s" '
                      'style="position:absolute;left:0;top:0;width:%dpx;height:%dpx;object-fit:cover"></video>'
                      '<div class="mq-pie" data-layout-ignore style="left:%dpx;right:%dpx;bottom:10px">%s</div></div>'
                      % (m.id, K["x"], K["y"], K["w"], K["h"], m.id, d, clip, K["w"], K["h"], K["margen"], K["margen"], esc(MS.credito_maqueta(M["maqueta"]))))
        m.tl.append('tl.fromTo("#%s-marco",{y:60,opacity:0},{y:0,opacity:1,duration:.4,ease:"power3.out"},0);' % m.id)
        m.sfx.append((M["ini"] + 0.2, "whoosh"))
        m.sfx += MS.efectos_maqueta(ctx, M)
        m.extra.append("#%s-marco" % m.id)
    for k, g in enumerate(M["golpes"]):
        if primera and g["_t"] - LEAD <= M["ini"] + 0.05:
            g["_ya"] = True
    L = componer(ctx, M, fmt, F, elenco)
    dibujadas, previa = [], None
    sangre = ctx.get("_sangre") if primera and not M.get("_bucle") else None   # (foto, corte): la portada se vuelve esta pieza
    for p in L["piezas"]:
        g = p["g"]
        m.f, m.hasta = p["f"], p["hasta"]
        n0 = len(m.extra)
        if not g.get("_ya") and not g.get("_acto"):   # dos entradas iguales seguidas nunca (el motor alterna)
            m.entrada = entrada_de(g, previa)
            previa = (g["tipo"], m.entrada)
        pid0 = "%s-p%d" % (m.id, m.k + 1)
        (dibujar_acto if g.get("_acto") else dibujar_doc_frase if p["ex"].get("frase_v") else
         {"red": dibujar_red, "barra": dibujar_barra}.get(g["tipo"], dibujar))(
            ctx, m, g, p["x"], p["y"], p["w"], p["h"], p["ex"], p["k"], F, usados)
        m.entrada = None
        dibujadas.append({"g": g, "pid": pid0, "x": p["x"], "y": p["y"], "wv": p["wv"], "hv": p["hv"], "t": p["t"], "hasta": p["hasta"]})
        if sangre and g.get("tipo") == "foto" and g.get("foto") == sangre[0] and g.get("_ya"):
            # la portada se encoge hasta esta pieza: la pieza aparece cuando la portada llega (el corte)
            m.tl.append('tl.set("#%s-mov",{opacity:0},0);tl.set("#%s-mov",{opacity:1},%.3f);' % (pid0, pid0, m.loc(sangre[1])))
        if g.get("silencio") and not g.get("_ya"):   # medio segundo de silencio en la música antes de la revelación, y el golpe grave
            m.sfx += [(round(g["_t"] - 0.6, 3), "_silencio"), (round(g["_t"], 3), "grave")]
        if p["hasta"] is not None:
            for sel in m.extra[n0:]:   # el lazo de una lista se va con ella
                m.tl.append('tl.set("%s",{opacity:0},%.3f);' % (sel, m.loc(p["hasta"])))
            del m.extra[n0:]
    m.f, m.hasta = 1.0, None
    marcas_mesa(ctx, m, M, dibujadas, L["compactas"])
    for c in L["compactas"]:
        if (c["hasta"] if c["hasta"] is not None else M["fin"]) - c["desde"] < 0.6:
            continue
        m.estatica(c["x"], c["y"], c["w"], c["giro"], c["html"], c["desde"], c["hasta"])
        usados.update(c["activos"])
    return m.cerrar(), m.sfx, L


# ---------- subtítulos ----------
VACIAS = set("a al con de del e el en es la las lo los o para por que se su sus u un una y".split())


RE_MAYUS = re.compile(r"^[A-ZÁÉÍÓÚÑÜ]")


def trocear(ps):
    """Los subtítulos en trozos de ≤ 26 caracteres (como video/comun.js): corta tras puntuación fuerte y no deja una palabra
    vacía al final. m470: un nombre propio de varias palabras no se parte («…la San | Carlos.»): si el corte cae entre dos
    palabras con mayúscula y la primera no cierra una oración, la racha con mayúscula del final pasa entera al trozo
    siguiente (con la palabra vacía que la precede), salvo que no quepa en un renglón. La misma regla vive en
    video/comun.js y video/maqueta/capa.js."""
    out, cur = [], []
    for p in ps:
        largo = len(" ".join(x["text"] for x in cur)) + len(p["text"]) + 1
        if cur and largo > 26:
            k = len(cur)
            if RE_MAYUS.match(p["text"]):
                while k > 1 and RE_MAYUS.match(cur[k - 1]["text"]) and not re.search(r"[.,?!:;…]$", cur[k - 1]["text"]):
                    k -= 1
            if len(" ".join(x["text"] for x in cur[k:])) + len(p["text"]) + 1 > 26:   # el nombre no cabe en un renglón: se corta como antes
                k = len(cur)
            if k > 1 and VD._plano(cur[k - 1]["text"]) in VACIAS:
                k -= 1
            if all(VD._plano(x["text"]) in VACIAS for x in cur[:k]):   # no deja atrás un trozo de solo «de», «la»
                k = len(cur)
            lleva = cur[k:]
            del cur[k:]
            out.append(cur)
            cur = lleva
        cur.append(p)
        if re.search(r"[.?:;…]$", p["text"]):
            out.append(cur)
            cur = []
    if cur:
        out.append(cur)
    return out


def subtitulos(ctx, mesas, Fz, C):
    """Los subtítulos del video: un clip por trozo, la palabra activa en caja de acento y las que faltan al 38 %. Callan
    mientras la voz lee una cita que ya está en pantalla (sin subtítulo doble). → (HTML, tweens)."""
    es, offs = ctx["es"], ctx["offs"]
    calla = []
    for M in mesas:
        for g in M["golpes"]:
            if g.get("tipo") == "cita":
                a, b = lectura(ctx, g)
                if a is not None:
                    calla.append((a - 0.05, b + 0.05))
    trozos = []
    for i, S in enumerate(es):
        y = Fz["subs_cierre"] if S["tipo"] == "cierre" else Fz["subs"]
        for tr in trocear([w for w in S.get("palabras") or [] if (w.get("text") or "").strip()]):
            ts = [offs[i] + w["start"] for w in tr]
            if sum(1 for t in ts if any(a <= t <= b for a, b in calla)) >= 0.6 * len(tr):
                continue
            trozos.append({"y": y, "pal": tr, "ts": ts, "fin": offs[i] + tr[-1].get("end", tr[-1]["start"] + 0.3)})
    html, tl = [], []
    for k, tz in enumerate(trozos):
        ini = max(0.0, tz["ts"][0] - 0.05)
        sig = trozos[k + 1]["ts"][0] - 0.05 if k + 1 < len(trozos) else ctx["total"]
        fin = sig if sig - tz["fin"] < 0.7 else tz["fin"] + 0.4
        fin = min(fin, ctx["total"])
        if fin - ini < 0.12:
            continue
        html.append('      <div id="sb%d" class="clip sbt" data-start="%.3f" data-duration="%.3f" data-track-index="9" data-layout-ignore style="top:%dpx">%s</div>'
                    % (k, ini, fin - ini, tz["y"], " ".join('<span id="sb%d-%d">%s</span>' % (k, j, esc(w["text"])) for j, w in enumerate(tz["pal"]))))
        for j, t in enumerate(tz["ts"]):
            tl.append('tl.set("#sb%d-%d",{opacity:1,backgroundColor:"%s",color:"%s"},%.3f);' % (k, j, C["acento"], C["tinta"], max(ini, t)))
            if j + 1 < len(tz["ts"]):
                tl.append('tl.set("#sb%d-%d",{backgroundColor:"rgba(0,0,0,0)",color:"%s"},%.3f);' % (k, j, C["papel"], max(ini, tz["ts"][j + 1])))
    return "\n".join(html), "\n".join("      " + x for x in tl)


# ---------- proyecto ----------
def tramos_barra(ctx):
    """Los tramos de la barra de progreso: uno por acto (y el cierre) → [(ini, fin)]."""
    es, offs, out = ctx["es"], ctx["offs"], []
    act = object()
    for i, S in enumerate(es):
        k = ("cierre",) if S["tipo"] == "cierre" else (AN.TIPO, i) if S["tipo"] == AN.TIPO else S.get("acto")
        if k != act or k is None:
            out.append([offs[i], None])
            act = k
    for k, t in enumerate(out):
        t[1] = out[k + 1][0] if k + 1 < len(out) else ctx["total"]
    return [(a, b) for a, b in out if b - a > 0.05]


def cmd_proyecto(a):
    return armar(os.path.abspath(a.trabajo), a.formato)


def armar(trabajo, fmt, portada=False):
    """El proyecto de HyperFrames de un formato (TRABAJO/hf/<9x16|4x5>/). Con `portada`, uno mínimo (hf/portada): solo la
    primera mesa con su golpe de arriba, sin subtítulos ni barra, para sacar la portada limpia."""
    ctx = contexto_v(trabajo)
    fp = os.path.join(trabajo, "plano.json")
    if not os.path.exists(fp):
        return falla("falta plano.json: video_hf.py plano %s" % rel(trabajo))
    Fz = FORMATOS[fmt]
    mesas, f0 = resolver_v(ctx, leer(fp))
    if portada:
        mesas = mesas[:1]
        ctx["seguir_en"] = None
        ctx["total"] = mesas[0]["fin"]
    C = ctx["C"] = colores_v(ctx["E"])
    css = CSS
    for k, v in sorted(C.items(), key=lambda kv: -len(kv[0])):
        css = css.replace("$" + k, v)
    ctx["css"] = css
    F, elenco = fichas(trabajo), ctx["elenco"]
    P = os.path.join(trabajo, "hf", "portada" if portada else Fz["id"])
    for d_ in ("compositions", "assets"):
        shutil.rmtree(os.path.join(P, d_), ignore_errors=True)
    os.makedirs(os.path.join(P, "compositions"))
    usados, hosts, efectos, titulos, info = set(), [], [], [], []
    W, H, D = Fz["w"], Fz["h"], ctx["total"]
    bucle = 0.0 if portada else BUCLE_S
    if bucle and mesas[0]["clase"] == "mesa" and any(g.get("_ya") or not (g.get("dice") or "").strip() for g in mesas[0]["golpes"]):
        # el cierre en bucle: el cuadro 0 del gancho (sus piezas ya puestas) vuelve al final, con la barra en cero
        mesas = mesas + [dict(mesas[0], id="mb", ini=D, fin=D + bucle, _bucle=True,
                              golpes=[dict(g, _t=D, _fin=D + 0.3, _ya=True) for g in mesas[0]["golpes"] if g.get("_ya") or not (g.get("dice") or "").strip()])]
    else:
        bucle = 0.0
    # m225 + Portada A (2026-11-18): el cuadro 0 es la foto del protagonista a sangre, en duotono, con el número de la parte; al
    # corte se encoge hasta ser la primera pieza de la mesa (la transición «del cuadro 0 a la mesa», aprobada por el usuario)
    fs = foto_sangre(ctx, F)
    g0 = next((g for g in mesas[0]["golpes"] if g.get("tipo") == "foto" and g.get("foto") == fs), None) if fs and mesas[0]["clase"] == "mesa" else None
    corte = corte_sangre(mesas[0]) if fs and mesas[0]["clase"] == "mesa" else None
    ctx["_sangre"] = (fs, corte) if g0 is not None and (g0.get("_t") or 0) <= mesas[0]["ini"] + 0.05 else None
    L0 = None
    for k, M in enumerate(mesas):
        html, sfx, L = mesa_html_v(ctx, M, F, elenco, usados, fmt, primera=(k == 0 or M.get("_bucle")), ultima=(k == len(mesas) - 1 or bool(bucle) and k == len(mesas) - 2))
        if k == 0:
            L0 = L
        if M.get("_bucle"):
            sfx = []
        efectos += sfx
        open(os.path.join(P, "compositions", M["id"] + ".html"), "w", encoding="utf-8").write(html)
        hosts.append('      <div id="%s" data-composition-id="%s" data-composition-src="compositions/%s.html" data-start="%.4f" data-duration="%.4f" '
                     'data-track-index="%d" data-track-kind="graphics" data-width="%d" data-height="%d"></div>'
                     % (M["id"], M["id"], M["id"], M["ini"], M["fin"] - M["ini"], 1 + k % 2, W, H))
        for t, txt in L["tits"]:
            titulos.append([t, txt, cabeza(ctx, Fz, txt)])
        info.append({"id": M["id"], "ini": round(M["ini"], 3), "fin": round(M["fin"], 3), "clase": M["clase"], "piezas": len(L["piezas"]),
                     "repliegues": sorted({round(c["desde"], 3) for c in L["compactas"]}), "fallas": L["fallas"]})
    # m225: el cuadro 0 a sangre (la foto del protagonista) hasta el corte a la mesa; y otra vez en el bucle del final
    sangres, trans = [], None
    portada_p = (leer(fp).get("portada") if isinstance(leer(fp).get("portada"), (dict, bool)) else {})
    if fs and mesas[0]["clase"] == "mesa":
        sangres.append(sangre_html(ctx, Fz, fs, g0, 0.0, corte, "sangre", portada_p, fmt))
        if bucle:
            sangres.append(sangre_html(ctx, Fz, fs, g0, D, bucle, "sangre-b", portada_p, fmt))
        usados.add(F[fs]["archivo"])
        p0 = next((p for p in (L0 or {}).get("piezas") or [] if p["g"] is g0), None) if ctx.get("_sangre") else None
        if p0 is not None and "hi" in p0["ex"]:   # el rectángulo de la foto en la pieza: ahí aterriza la portada
            f_ = p0["f"]
            tA = round(max(corte - TRANS_S, min(0.9, corte - 0.3)), 3)
            trans = {"tA": tA, "dur": round(corte - tA, 3), "x": p0["x"] + 14 * f_, "y": p0["y"] + 14 * f_, "w": (p0["w"] - 28) * f_, "h": p0["ex"]["hi"] * f_,
                     "giro": p0["g"].get("giro", 0), "borde": 14 * f_}
    for u in sorted(usados):
        src = os.path.join(trabajo, "clips_tablero", os.path.basename(u)) if u.startswith("clips/") else \
            os.path.join(trabajo, REGLAS["MAQUETA_CARPETA"], os.path.basename(u)) if u.startswith("maquetas/") else os.path.join(trabajo, u)
        if os.path.exists(src):
            enlazar(src, os.path.join(P, "assets", u))
        else:
            print("AVISO falta %s%s" % (rel(src), " (video_hf.py tableros)" if u.startswith("clips/") else " (video_hf.py maquetas)" if u.startswith("maquetas/") else ""))
    for M in mesas:
        if M["clase"] == "maqueta" and not M.get("_bucle") and not MS.clip_maqueta(ctx, M)[1]:
            print("AVISO la maqueta de %s cambió desde su render (o no se ha renderizado): video_hf.py maquetas %s" % (M["id"], rel(trabajo)))
    for fnt in ("archivo-wdth.woff2", "jetbrains-mono-var.woff2", "instrument-serif-400i.woff2"):   # la letra a mano (el dorso de una ficha)
        enlazar(os.path.join(RAIZ, "design", "fonts", fnt), os.path.join(P, "assets", "fonts", fnt))
    enlazar(os.path.join(RAIZ, "design", "grano-mesa.png"), os.path.join(P, "assets", "grano.png"))
    MS.gsap_local(P)   # GSAP del repositorio (scripts/versiones.py): assets/vendor/gsap.min.js; el render no llama a la red
    # la cabecera: la barra por actos, el kicker de la serie y el golpe de arriba (cambia de un corte con su mesa)
    x0, col = Fz["x0"], Fz["x1b"] - Fz["x0"]
    cab0 = cabeza(ctx, Fz, "")
    sobre, tl = [], []
    DT = D + bucle   # la duración del video: con el bucle del final
    tr = [] if portada else tramos_barra(ctx)
    an_t = tramo_anuncio(ctx)   # la pausa de anuncio: su tramo de la barra va en amarillo y nada del video sigue encima
    if tr:
        sobre.append('      <div id="barra" class="clip" data-start="0" data-duration="%.4f" data-track-index="5" data-layout-ignore style="left:%dpx;top:%dpx;width:%dpx">%s</div>'
                     % (DT, x0, cab0["barra"], col, "".join(
                         ('<i style="flex:%.2f;background:%s"><b id="bp%d" style="background:%s"></b></i>' % (b - a_, C["anunciofilo"], j, C["anuncio"]))
                         if an_t is not None and abs(a_ - an_t[0]) < 0.05 else '<i style="flex:%.2f"><b id="bp%d"></b></i>' % (b - a_, j) for j, (a_, b) in enumerate(tr))))
    for j, (a_, b) in enumerate(tr):
        tl.append('tl.fromTo("#bp%d",{scaleX:0,transformOrigin:"0%% 50%%"},{scaleX:1,duration:%.3f,ease:"none"},%.3f);' % (j, b - a_, a_))
        if bucle:
            tl.append('tl.set("#bp%d",{scaleX:0},%.3f);' % (j, D))
    if bucle:
        tl.append('tl.fromTo("#mb",{opacity:0},{opacity:1,duration:%.2f,ease:"none"},%.3f);' % (VD.BUCLE_FUNDIDO, D))
        if len(sangres) > 1:   # m225: el bucle vuelve al cuadro 0, que es la foto a sangre
            tl.append('tl.fromTo("#sangre-b",{opacity:0},{opacity:1,duration:%.2f,ease:"none"},%.3f);' % (VD.BUCLE_FUNDIDO, D))
    if trans:   # del cuadro 0 a la mesa: la portada se apaga y la foto se encoge, gira y gana su borde de papel hasta su sitio en la mesa
        d_ = trans["dur"]
        tl += ['tl.to("#sangre-port",{opacity:0,duration:%.2f,ease:"power1.out"},%.3f);' % (min(0.3, d_ * 0.5), trans["tA"]),
               # posición con transformaciones (x, y: sin saltos de píxel); el tamaño, con width/height (la foto se recorta como en la mesa)
               'tl.fromTo("#sangre-foto",{x:0,y:0,width:%d,height:%d,rotation:0,boxShadow:"0 0 0 0px %s"},{x:%.1f,y:%.1f,width:%.1f,height:%.1f,rotation:%s,'
               'boxShadow:"0 0 0 %.0fpx %s",duration:%.2f,ease:"power3.inOut"},%.3f);' % (W, H, C["papel"], trans["x"], trans["y"], trans["w"], trans["h"], trans["giro"],
                                                                                     trans["borde"], C["papel"], d_, trans["tA"]),
               'tl.to("#sangre-fondo",{opacity:0,duration:%.2f,ease:"power1.in"},%.3f);' % (d_ * 0.85, trans["tA"])]
        if portada_p is not False:   # el duotono vuelve al color de la foto mientras baja a la mesa
            tl.append('tl.fromTo("#sangre-img",{filter:"grayscale(1) contrast(1.2) brightness(0.84)"},{filter:"grayscale(0) contrast(1) brightness(1)",duration:%.2f},%.3f);' % (d_, trans["tA"]))
        efectos.append((trans["tA"], "obturador"))
    sobre = sangres + sobre
    serie = ctx["E"].get("serie") or {}
    # SE22 (usuario, 2026-12-06): el sello «PARTE N DE M» grande (desde la parte 2, con por dónde empezar) en el cuadro 0 y
    # SELLO_S s, donde va el kicker; luego el kicker chico de siempre es la etiqueta. La barra entra cuando se va el sello
    sello = VD.sello_de(ctx.get("st") or {})
    t_k = VD.SELLO_S if sello else 0.0
    if serie.get("parte"):
        sobre.append('      <div id="kick" class="clip mono" data-start="%.3f" data-duration="%.4f" data-track-index="6" data-layout-ignore style="left:%dpx;top:%dpx;width:%dpx">'
                     'Parte %s de %s%s</div>' % (t_k, DT - t_k, x0, cab0["kicker"], col, serie["parte"], serie.get("de"), " · " + esc(serie["titulo"]) if serie.get("titulo") else ""))
    if sello:
        nota = '<span class="mono" style="font-size:%dpx">%s</span>' % (20 if fmt == "9:16" else 18, "<br>".join(esc(x.strip()) for x in sello["nota"].split("·"))) if sello["nota"] else ""
        sobre.append('      <div id="sello" class="clip" data-start="0" data-duration="%.3f" data-track-index="6" data-layout-ignore style="left:%dpx;top:%dpx;width:%dpx">'
                     '<b class="cond" style="font-size:%dpx">%s</b>%s</div>' % (VD.SELLO_S, x0, cab0["kicker"] - 18, col, 52 if fmt == "9:16" else 46, esc(sello["texto"]), nota))
        if tr:
            tl += ['tl.set("#barra",{opacity:0},0);', 'tl.to("#barra",{opacity:1,duration:.25,ease:"none"},%.3f);' % VD.SELLO_S]
        if t_k:
            tl.append('tl.fromTo("#kick",{opacity:0},{opacity:1,duration:.25,ease:"none"},%.3f);' % t_k)
    # el chip «Ejemplo» (/explica: números ilustrativos que calculó el script, E3–E4): arriba a la derecha, en la línea del
    # kicker, mientras está la mesa de una escena con `ejemplo` (en un tablero también: su clip se graba sin chip)
    tramos = []
    for M in mesas:
        if M["clase"] != "cierre" and not M.get("_bucle") and any(ctx["es"][i].get("ejemplo") for i in M["idx"]):
            if tramos and abs(tramos[-1][1] - M["ini"]) < 0.05:
                tramos[-1][1] = M["fin"]
            else:
                tramos.append([M["ini"], M["fin"]])
    for j, (a_, b) in enumerate(tramos):
        sobre.append('      <div id="ejm%d" class="clip mono ejm" data-start="%.3f" data-duration="%.3f" data-track-index="9" data-layout-ignore style="right:%dpx;top:%dpx">Ejemplo</div>'
                     % (j, a_, b - a_, W - (Fz["x1b"] if fmt == "9:16" else Fz["x1"]), cab0["kicker"] - 10))
    # el rótulo fijo de una noticia express en mesa (/noticia-express-historia; XH4, NX3): «Preliminar · datos a las HH:MM»
    # desde el cuadro 0 hasta el cierre, a la izquierda en la línea del kicker (una noticia no es parte de serie: está libre).
    # El texto llega en escenas.json → aviso (express_historia.py tiempos lo copia del guion)
    rotulo = (ctx["E"].get("aviso") or "").strip()
    if rotulo and not serie.get("parte"):
        fin_r = min([M["ini"] for M in mesas if M["clase"] == "cierre"] + [DT])
        sobre.append('      <div id="aviso" class="clip mono avs" data-start="0" data-duration="%.3f" data-track-index="9" data-layout-ignore style="left:%dpx;top:%dpx">%s</div>'
                     % (max(0.1, fin_r), x0, cab0["kicker"] - 2, esc(rotulo)))
    titulos.sort(key=lambda x: x[0])
    if an_t is not None and not portada:
        antes = [x for x in titulos if x[0] < an_t[0] - 0.01]
        if antes and not any(abs(x[0] - an_t[1]) < 0.3 for x in titulos if x[1]):
            titulos.append([round(an_t[1], 3), antes[-1][1], antes[-1][2]])   # la mesa que sigue heredaba el golpe: vuelve con ella
        titulos.sort(key=lambda x: x[0])
    runs = []
    for t, txt, cab in titulos:
        if runs and runs[-1][1] == txt:
            continue
        runs.append([t, txt, cab])
    for k, (t, txt, cab) in enumerate(runs):
        fin = runs[k + 1][0] if k + 1 < len(runs) else DT
        sobre.append('      <div id="tit%d" class="clip tit" data-start="%.3f" data-duration="%.3f" data-track-index="7" data-layout-ignore style="left:%dpx;top:%dpx;width:%dpx">'
                     '<div id="tit%d-in" class="cond" style="font-size:%dpx;white-space:nowrap">%s</div></div>' % (k, t, max(0.2, fin - t), x0, cab["titulo"], col, k, cab["px"],
                        "<br>".join(esc(r) for r in cabeza(ctx, Fz, txt)["renglones"])))
        if t > 0.05:
            tl.append('tl.fromTo("#tit%d-in",{y:16,opacity:0},{y:0,opacity:1,duration:.3,ease:"power3.out"},%.3f);' % (k, t))
    # «Sígueme» a mitad del video (V25): arriba a la derecha, sin cuenta, sin cortar la escena
    if ctx.get("seguir_en"):
        M = next(M for M in mesas if M["id"] == ctx["seguir_en"][0])
        t = ctx["seguir_en"][1]
        y = seguir_sitio(ctx, Fz, M, titulos_de(ctx, M))[1]
        sobre.append('      <div id="seguir" class="clip" data-start="%.3f" data-duration="%.3f" data-track-index="8" data-layout-allow-overlap data-layout-allow-occlusion '
                     'style="right:%dpx;top:%dpx"><div id="seguir-in"><span>Sígueme</span><svg id="seguir-c" viewBox="0 0 24 24" width="44" height="44"><path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7 2.5 7h-17S6 15 6 9Z'
                     'M10 20a2 2 0 0 0 4 0" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></div></div>'
                     % (t, SEGUIR_S, W - Fz["x1b"] if fmt == "9:16" else W - Fz["x1"], y))
        tl += ['tl.fromTo("#seguir-in",{y:-40,opacity:0},{y:0,opacity:1,duration:.35,ease:"power3.out"},%.3f);' % t,
               'tl.fromTo("#seguir-in",{scale:1},{scale:.92,duration:.09,yoyo:true,repeat:1,ease:"power1.inOut",immediateRender:false},%.3f);' % (t + 1.2),
               'tl.fromTo("#seguir-c",{rotation:0,transformOrigin:"50%% 10%%"},{rotation:16,duration:.09,yoyo:true,repeat:5,ease:"sine.inOut"},%.3f);' % (t + 1.5),
               'tl.fromTo("#seguir-in",{y:0,opacity:1},{y:-40,opacity:0,duration:.3,ease:"power2.in",immediateRender:false},%.3f);' % (t + SEGUIR_S - 0.32)]
        efectos.append((round(t + 1.2, 3), "tic"))
    sub_html, sub_tl = ("", "") if portada else subtitulos(ctx, mesas, Fz, C)
    audio = ""
    mezcla_f = os.path.join(trabajo, "segs_mesa", "mezcla_final.wav")
    if os.path.exists(mezcla_f) and not portada and abs(VD.ffprobe_dur(mezcla_f) - DT) < 0.2:   # la guía de la vista previa
        enlazar(mezcla_f, os.path.join(P, "assets", "audio.wav"))
        audio = '      <audio id="guia" class="clip" data-start="0" data-duration="%.4f" data-track-index="10" data-volume="1" src="assets/audio.wav"></audio>\n' % DT
    open(os.path.join(P, "index.html"), "w", encoding="utf-8").write("""<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=%(W)d, height=%(H)d" />
    <script src="assets/vendor/gsap.min.js"></script>%(tres)s
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { margin: 0; width: %(W)dpx; height: %(H)dpx; overflow: hidden; background: %(mesa2)s; }
      #root { position: relative; width: %(W)dpx; height: %(H)dpx; }
      #mesa { position: absolute; inset: 0; background: radial-gradient(900px 1200px at 46%% 38%%, %(luz)s 0%%, %(mesa)s 55%%, %(fondo)s 100%%); }
      #grano { position: absolute; inset: 0; background: url('assets/grano.png'); background-size: 480px 270px; opacity: .16; mix-blend-mode: overlay; }
      @font-face { font-family: 'Archivo'; font-weight: 100 900; font-stretch: 62%% 125%%; src: url('assets/fonts/archivo-wdth.woff2') format('woff2'); }
      @font-face { font-family: 'JetBrains Mono'; font-weight: 100 800; src: url('assets/fonts/jetbrains-mono-var.woff2') format('woff2'); }
      .cond { font-family: 'Archivo', sans-serif; font-stretch: 62%%; font-weight: 800; text-transform: uppercase; line-height: .94; letter-spacing: .005em; }
      .mono { font-family: 'JetBrains Mono', monospace; text-transform: uppercase; letter-spacing: .1em; }
      #barra { position: absolute; z-index: 800; display: flex; gap: 10px; height: 7px; }
      #barra i { position: relative; display: block; height: 7px; border-radius: 4px; background: %(filo)s; overflow: hidden; }
      #barra b { position: absolute; inset: 0; display: block; background: %(papel)s; }
      #kick { position: absolute; z-index: 800; font-size: 22px; font-weight: 600; color: %(acento)s; white-space: nowrap; overflow: hidden; }
      #sello { position: absolute; z-index: 805; display: flex; align-items: center; gap: 22px; width: auto !important; padding: 8px 18px 6px 16px;
        background: color-mix(in srgb, %(fondo)s 80%%, transparent); border-left: 7px solid %(acento)s; border-radius: 4px; }
      #sello b { color: %(acento)s; line-height: .92; white-space: nowrap; font-weight: 900; text-shadow: 0 2px 18px %(fondo)s; }
      #sello span { color: %(papel)s; line-height: 1.28; font-weight: 600; letter-spacing: .1em; text-shadow: 0 1px 10px %(fondo)s; }
      .tit { position: absolute; z-index: 800; color: %(papel)s; }
      .sangre { position: absolute; inset: 0; z-index: 700; overflow: hidden; }
      .sangre-fondo { position: absolute; inset: 0; background: %(fondo)s; }
      .sangre-foto { position: absolute; left: 0; top: 0; width: %(W)dpx; height: %(H)dpx; overflow: hidden; }
      .sangre-foto img { display: block; width: 100%%; height: 100%%; object-fit: cover; }
      .sangre-port { position: absolute; inset: 0; }
      .sangre-tinte { position: absolute; inset: 0; background: %(acento)s; mix-blend-mode: multiply; opacity: .5; }
      .sangre-velo { position: absolute; inset: 0; background: linear-gradient(to bottom, %(fondo)s 0%%, transparent 30%%, transparent 55%%, %(fondo)s 100%%); opacity: .9; }
      .sangre-cred { position: absolute; font-size: 22px; color: %(papel)s; opacity: .85; white-space: nowrap; }
      .sg-num { position: absolute; color: %(acento)s; line-height: .8; letter-spacing: -.02em; font-weight: 900; white-space: nowrap; }
      .sg-num span { font-size: .27em; color: %(papel)s; opacity: .62; margin-left: .06em; }
      .sg-sello { position: absolute; border: 8px solid %(papel)s; color: %(papel)s; padding: 18px 28px 12px; transform: rotate(-9deg); letter-spacing: .08em; white-space: nowrap; }
      .sg-sello .mono { font-size: .4em; letter-spacing: .2em; margin-top: 8px; }
      .ejm { position: absolute; z-index: 820; background: %(papel)s; color: %(tinta)s; font-size: 24px; font-weight: 700; padding: 8px 14px 6px; white-space: nowrap; }
      .avs { position: absolute; z-index: 820; background: %(papel)s; color: %(tinta)s; font-size: 20px; font-weight: 700; padding: 5px 10px 4px; white-space: nowrap; }
      .sbt { position: absolute; z-index: 850; left: %(x0)dpx; width: %(col)dpx; text-align: center; font: 800 60px/1.24 'Archivo', sans-serif; color: %(papel)s; }
      .sbt span { opacity: .38; border-radius: 12px; padding: 0 .14em; }
      #seguir { position: absolute; z-index: 900; }
      #seguir-in { display: flex; align-items: center; gap: 14px; background: %(acento)s; color: %(tinta)s; padding: 16px 26px 12px 30px; font: 800 56px/1 'Archivo', sans-serif;
        font-stretch: 62%%; text-transform: uppercase; box-shadow: 0 18px 40px rgba(0,0,0,.55); }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="%(D).4f" data-width="%(W)d" data-height="%(H)d">
      <div id="mesa" data-layout-ignore></div>
      <div id="grano" data-layout-ignore></div>
%(hosts)s
%(sobre)s
%(subs)s
%(audio)s    </div>
    <script>
      window.__timelines = window.__timelines || {};
      const tl = gsap.timeline({ paused: true });
%(tl)s
%(subtl)s
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
""" % dict(C, W=W, H=H, D=DT, tres=tres_js(P, mesas), x0=x0, col=col, hosts="\n".join(hosts), sobre="\n".join(sobre), subs=sub_html, audio=audio,
           tl="\n".join("      " + x for x in tl), subtl=sub_tl))
    escribir(os.path.join(P, "hyperframes.json"), {"$schema": "https://hyperframes.heygen.com/schema/hyperframes.json",
                                                    "registry": "https://raw.githubusercontent.com/heygen-com/hyperframes/main/registry",
                                                    "paths": {"blocks": "compositions", "components": "compositions/components", "assets": "assets"},
                                                    "media": {"autoProxy": True}, "authoringSkill": "hyperframes"})
    escribir(os.path.join(P, "meta.json"), {"id": "%s-%s" % (ctx["Y"]["slug"], Fz["id"]), "name": "%s (%s)" % (ctx["Y"]["slug"], fmt)})
    escribir(os.path.join(P, "mesas.json"), info)
    escribir(os.path.join(P, "sangre.json"), {"foto": fs if sangres else None, "corte": corte if sangres else None, "transicion": trans})
    if portada:
        return 0
    escribir(os.path.join(P, "duracion.json"), {"plano_s": D, "bucle_s": bucle, "total_s": round(DT, 4)})
    if fmt == "9:16":
        escribir(os.path.join(trabajo, "hf", "efectos.json"), sorted([round(t, 3), i] for t, i in efectos if 0 <= t < D - 0.2))
    print("proyecto %s: %d mesas · %d piezas · %d repliegues · %s → %s" % (fmt, len(mesas), sum(x["piezas"] for x in info), sum(len(x["repliegues"]) for x in info), VD_mmss(D), rel(P)))
    for x in f0:
        print("AVISO", x)
    return 0


# ---------- m225: el cuadro 0 a sangre ----------
# La foto del protagonista a sangre en el cuadro 0 es el visual con menos abandono en el primer segundo (11–17 % contra
# 39–45 %; referencias/analisis/benchmarks.md) y la mesa la apagaba (la ponía sobre papel). Decisión del usuario
# (2026-11-18, m225; la del 2026-11-17 iba solo en las notas del plano): cuando el gancho trae su foto (escena 1 con `N.foto`:
# /historia, /serie y el gancho con foto de /video), el cuadro 0 es esa foto A SANGRE (pantalla completa, con su crédito) y,
# cuando entra la primera pieza con `dice` de la primera mesa, UN CORTE la deja en la mesa, donde ya está como pieza (su
# golpe `foto` sin `dice`) junto al nombre. Nada se escala ni se mueve: es un corte, como el repliegue. El bucle del final
# vuelve al mismo cuadro 0. Solo en trabajos con fecha desde SANGRE_DESDE (sin fecha: un /video anterior a m218, salvo una
# maqueta); los anteriores siguen como se aprobaron. Gate MV22 en `plano --check`.
SANGRE_DESDE = "2026-11-18"
SANGRE_MIN_S = 1.0   # MV22: la foto a sangre se ve al menos este tiempo antes del corte a la mesa
PORTADA_ATERRIZA_S = 1.2   # MV22 (m390): la pieza donde aterriza la portada sigue al frente al menos esto tras el corte (aviso)


def trabajo_nuevo(ctx, desde=SANGRE_DESDE):
    """m225: ¿el TRABAJO es de `desde` en adelante? Sin `fecha` en video.json (un /video anterior a m218), no; una maqueta, sí."""
    fe = str((ctx.get("st") or {}).get("fecha") or "")
    return fe >= desde if fe else bool(ctx["Y"].get("fixture"))


def foto_sangre(ctx, F=None):
    """m225: el id de la foto del gancho (la del protagonista: escena 1 con `N.foto` y su ficha) que abre a sangre el cuadro 0,
    o None (un gancho de texto cinético, una foto sin ficha o un TRABAJO anterior a SANGRE_DESDE)."""
    import youtube as YT
    es = ctx["es"]
    try:   # Portada A (2026-11-18): un plano que la pide (`"portada"`) la lleva aunque el TRABAJO sea anterior a SANGRE_DESDE
        pide = leer(os.path.join(ctx["trabajo"], "plano.json")).get("portada") not in (None, False)
    except (OSError, ValueError, AttributeError):
        pide = False
    if not es or es[0].get("tipo") != "gancho" or not (trabajo_nuevo(ctx) or pide):
        return None
    fo = (es[0].get("N") or {}).get("foto")
    fid = YT.foto_id(fo) if fo else None
    F = fichas(ctx["trabajo"]) if F is None else F
    return fid if fid and fid in F and (F[fid].get("archivo") or "") else None


def corte_sangre(M):
    """m225: el segundo en que la foto a sangre se corta a la mesa: cuando empieza a caer la primera pieza que no está en el
    cuadro 0 (la primera con `dice`), o el fin de la primera mesa."""
    return round(min([g["_t"] - LEAD for g in M["golpes"] if g["_t"] - LEAD > M["ini"] + 0.05] + [M["fin"]]), 3)


TRANS_S = 0.62   # del cuadro 0 a la mesa: lo que tarda la portada en volverse la primera pieza (termina en el corte)
# Portada A (usuario, 2026-11-18): la foto a sangre en duotono (gris con el acento), el número de la parte en grande y, si el
# plano lo pide (`"portada": {"sello": "EXPEDIENTE", "sello_sub": "MAYO · 2009"}`), un sello. `"portada": false` la deja lisa.
PORTADA_GEO = {"9:16": {"num": (860, 460), "sello": (560, 690, 54)}, "4:5": {"num": (548, 340), "sello": (560, 420, 44)}}


def sangre_html(ctx, Fz, fid, golpe, ini, dur, sid, portada=None, fmt="9:16"):
    """La foto a sangre (pantalla completa, con su crédito abajo a la izquierda) como clip del index → HTML. Con la Portada A:
    en duotono, con el número de la parte (serie) y el sello del plano; la foto va en su propia capa (`<sid>-foto`) para que
    la transición la encoja hasta la mesa."""
    r = fichas(ctx["trabajo"])[fid]
    fx, fy = ((golpe or {}).get("pos") or [0.5, 0.4])[:2]
    cred = r.get("credito") or ""
    P = portada if isinstance(portada, dict) else {}
    lisa = portada is False
    geo = PORTADA_GEO.get(fmt) or PORTADA_GEO["9:16"]
    serie = ctx["E"].get("serie") or {}
    extra = ""
    if not lisa and serie.get("parte") and P.get("numero", True) is not False:
        extra += '<div class="sg-num cond" style="left:%dpx;top:%dpx;font-size:%dpx">%02d<span>/%02d</span></div>' % (
            Fz["x0"] - 8, geo["num"][0], geo["num"][1], int(serie["parte"]), int(serie.get("de") or serie["parte"]))
    if not lisa and P.get("sello"):
        extra += '<div class="sg-sello cond" style="left:%dpx;top:%dpx;font-size:%dpx">%s%s</div>' % (
            geo["sello"][0], geo["sello"][1], geo["sello"][2], esc(P["sello"]), '<div class="mono">%s</div>' % esc(P["sello_sub"]) if P.get("sello_sub") else "")
    return ('      <div id="%s" class="clip sangre" data-start="%.3f" data-duration="%.3f" data-track-index="3" data-layout-ignore>'
            '<i id="%s-fondo" class="sangre-fondo"></i><div id="%s-foto" class="sangre-foto"><img id="%s-img" src="assets/%s" style="object-position:%.0f%% %.0f%%%s" alt=""></div>'
            '<div id="%s-port" class="sangre-port">%s<i class="sangre-velo"></i>%s<span class="sangre-cred mono" style="left:%dpx;top:%dpx">%s</span></div></div>'
            % (sid, ini, max(0.1, dur), sid, sid, sid, r["archivo"], 100 * fx, 100 * fy, "" if lisa else ";filter:grayscale(1) contrast(1.2) brightness(0.84)",
               sid, "" if lisa else '<i class="sangre-tinte"></i>', extra, Fz["x0"], Fz["y1"] - 40, esc(cred)))


# ---------- gates ----------
# m319: la marca de una falla MV2/MV8 que cae dentro de una mesa de tablero (su animación ya aprobada): el realizador no la
# arregla; el Workflow «plano» la lee y devuelve plano_pendiente con requiere: "retoque_guion" sin gastar reparaciones
TABLERO_GUION = " [tablero E%d: requiere retoque_guion]"


def en_pantalla(compuestas, M, g, t):
    """m233: ¿la pieza `g` de la mesa `M` está en pantalla (al frente o compacta) en el segundo `t`, en todos los formatos ya
    compuestos? Cuenta desde 1 s antes de que entre (la regla de siempre de MV1: la pieza puede llegar con la palabra). Una mesa
    que no se pudo componer no se mide (vale lo de antes: basta con que haya entrado)."""
    for fmt in FORMATOS:
        L = compuestas.get((M["id"], fmt))
        if L is None or isinstance(L, Exception):
            continue
        tramos = [(p["t"] - 1.0, p["hasta"] if p["hasta"] is not None else M["fin"]) for p in L["piezas"] if p["g"] is g]
        tramos += [(c["desde"], c["hasta"] if c["hasta"] is not None else M["fin"]) for c in L.get("compactas") or []
                   if c["g"] is g and (c["hasta"] if c["hasta"] is not None else M["fin"]) - c["desde"] >= 0.6]   # una compacta de < 0.6 s no se dibuja
        if not any(a <= t <= b + 0.05 for a, b in tramos):
            return False
    return True


def voz_global(ctx):
    """[(ficha normalizada, segundo global, palabra tal cual)] de toda la voz del video, en orden."""
    out = []
    for S, o in zip(ctx["es"], ctx["offs"]):
        for w in S.get("palabras") or []:
            for t in VD._plano(w["text"]).split():
                out.append((t, round(o + w["start"], 3), w["text"]))
    return out


def revisar_actos(ctx, mesas):
    """MV21 (m283/m311/m321/m346): el chip de acto no adelanta lo que la voz va a contar ni repite el golpe de arriba.
    Falla si nombra algo (un trozo de su título de ≥ 2 palabras con una de peso, o un nombre propio) que la voz dice por primera
    vez más de ACTO_ADELANTO_S después de que el chip entra; avisa si comparte palabras de peso con el golpe de arriba de su
    mesa. El arreglo es del plano: `acto_dice` (el chip entra con esas palabras) o `"rotulo": false`. → (fallas, avisos)."""
    f, av = [], []
    voz = voz_global(ctx)
    fichas_voz = [t for t, _, _ in voz]
    for M in mesas:
        g = next((x for x in M["golpes"] if x.get("_acto")), None)
        if not g:
            continue
        palabras = (g.get("nombre") or "").split()
        toks = [(VD._plano(w), w) for w in palabras]
        unidades = []
        for a in range(len(toks)):
            for b in range(a + 2, len(toks) + 1):
                q = " ".join(x for x, _ in toks[a:b]).split()
                if q and any(_sig(x) for x in q):
                    unidades.append(q)
        for j, (x, w) in enumerate(toks):
            if x and _sig(x) and ((j and w[:1].isupper()) or any(c.isupper() for c in w[1:])):
                unidades.append(x.split())   # un nombre propio («PepsiCo», «Banpaís»)
        unidades.sort(key=len, reverse=True)
        for q in unidades:
            pos = next((i for i in range(len(fichas_voz) - len(q) + 1) if fichas_voz[i:i + len(q)] == q), None)
            if pos is None:
                continue
            t_voz = voz[pos][1]
            if t_voz >= g["_t"] + ACTO_ADELANTO_S:
                dicho_ = " ".join(dict.fromkeys(voz[k][2] for k in range(pos, pos + len(q))))
                que = ("MV21 %s: el rótulo de acto «%s» entra a los %.1f s y nombra «%s», que la voz dice hasta los %.1f s (%.0f s después)"
                       % (M["id"], g.get("nombre"), g["_t"], " ".join(q), t_voz, t_voz - g["_t"]))
                if t_voz < M["fin"]:   # en su misma mesa: el chip adelanta el hecho (lo que el juez marcó en Tortrix, Los Cebollines, BI)
                    f.append(que + ": adelanta lo que la voz va a contar. Ponle a la mesa `\"acto_dice\": \"%s\"` (el chip entra con esas "
                                   "palabras) o `\"rotulo\": false`" % dicho_.strip(",.;:"))
                else:                  # en otra mesa más adelante: el título del acto resume el acto; se avisa
                    av.append(que + ", en otra mesa: el título resume el acto; si se lee como un adelanto, `\"rotulo\": false`")
            break   # la unidad más larga que la voz dice decide
        arriba = {_raiz(x) for _, t in titulos_de(ctx, M) for x in VD._plano(t).split() if _sig(x)}
        comun = sorted({x for x, _ in toks if _sig(x) and _raiz(x) in arriba and x not in MS.EN_PALABRAS})   # un número no es repetir
        if comun:
            av.append("MV21 %s: el rótulo de acto «%s» repite «%s» del golpe de arriba («%s»): dos líneas que dicen lo mismo; si sobra, "
                      "`\"rotulo\": false` en la mesa" % (M["id"], g.get("nombre"), ", ".join(comun), "; ".join(t for _, t in titulos_de(ctx, M))))
    return f, av


def revisar_v(ctx, P, mesas=None, f0=None):
    """MV1–MV14, MV22 (m225: el cuadro 0 a sangre; m390: dónde aterriza), MV24 (m389: la luz) y MV25 (m388: el recorte
    retrospectivo) sobre el plano → (fallas, avisos, medidas). MV1–MV7 son los del núcleo con las reglas del vertical; MV8–MV11
    y MV13 salen de componer la mesa en los dos formatos (geometría y tiempos calculados, nunca píxeles): MV13 = dos piezas
    que el plano manda dibujar en el color de acento (mesa.en_acento) no coinciden al frente; falla si una es un dato (cifra o
    barra) y la otra otro dato o un bloque, y lo demás se avisa (mesa.acento_compite)."""
    if mesas is None:
        mesas, f0 = resolver_v(ctx, P)
    F, elenco = fichas(ctx["trabajo"]), ctx["elenco"]
    # componer primero (m233): MV1 pregunta si la pieza que muestra un número SIGUE en pantalla cuando la voz lo dice
    compuestas = {}
    for k, M in enumerate(mesas):
        if M["clase"] not in ("mesa", "tablero", "maqueta") or not M["golpes"]:
            continue
        M["_barre"] = k < len(mesas) - 1
        if k == 0:
            for g in M["golpes"]:
                if g["_t"] - LEAD <= M["ini"] + 0.05:
                    g["_ya"] = True
        for fmt in FORMATOS:
            try:
                compuestas[(M["id"], fmt)] = componer(ctx, M, fmt, F, elenco)
            except (OSError, KeyError) as e:
                compuestas[(M["id"], fmt)] = e
    ctx["visible"] = lambda M, g, t: en_pantalla(compuestas, M, g, t)
    try:
        f, av, med = MS.revisar(ctx, P, mesas, f0)
    finally:
        ctx.pop("visible", None)
    f, av = [codigo(x) for x in f], [codigo(x) for x in av]
    # m319: un hueco (MV2) dentro de un tablero está entre dos pasos de su animación: lo arregla el guion
    tab = {M["id"]: ctx["es"][M["idx"][0]]["n"] for M in mesas if M["clase"] == "tablero"}
    f = [x + TABLERO_GUION % tab[m_.group(1)] if (m_ := re.match(r"MV2 (m\d+)\b", x)) and m_.group(1) in tab else x for x in f]
    fa, aa = revisar_actos(ctx, mesas)
    f, av = f + fa, av + aa
    vistos = set()
    for k, M in enumerate(mesas):
        if M["clase"] == "tablero" and M["golpes"]:
            i = M["idx"][0]
            pasos = [ctx["offs"][i] + x["t"] for x in ctx["es"][i].get("eventos") or [] if x.get("tipo") in MS.EVENTOS_TABLERO]
            if pasos and M["golpes"][0]["_t"] - LEAD < max(pasos) + 1.0:
                f.append("MV6 %s: el primer golpe de un tablero entra a los %.1f s y la animación da su último paso a los %.1f s: la pieza la retira; "
                         "va al menos 1 s después" % (M["id"], M["golpes"][0]["_t"], max(pasos)))
        if M["clase"] not in ("mesa", "tablero", "maqueta") or not M["golpes"]:
            continue
        for fmt in FORMATOS:
            L = compuestas.get((M["id"], fmt))
            if not isinstance(L, Exception):
                fallas_fmt, avisos_fmt = L["fallas"], L.get("avisos") or []
            else:
                # un documento cuya página no está en paginas.json: mesa.revisar ya dio su MV4; aquí no se puede medir la
                # mesa, y antes el gate reventaba con FileNotFoundError / KeyError en vez de decirlo
                fallas_fmt, avisos_fmt = ["MV4 %s: no se puede componer la mesa (%s: %s): revisa las páginas de sus documentos (historia.py pagina)"
                                          % (M["id"], type(L).__name__, L)], []
            if M["clase"] == "tablero":   # m319: lo que falla dentro de un tablero lo arregla el guion, no el plano
                fallas_fmt = [x + TABLERO_GUION % ctx["es"][M["idx"][0]]["n"] if x.startswith("MV8 ") else x for x in fallas_fmt]
            for lista, destino in ((fallas_fmt, f), (avisos_fmt, av)):
                for x in lista:
                    clave = re.sub(r", (9:16|4:5)\)", ")", x)
                    if clave not in vistos:
                        vistos.add(clave)
                        destino.append(x)
    # MV4 y MV12: la jerarquía de personas (red)
    voz_video = " ".join(VD._plano(w["text"]) for S in ctx["es"] for w in S.get("palabras") or [])
    for M in mesas:
        voz_mesa = " ".join(VD._plano(w["text"]) for i in M["idx"] for w in ctx["es"][i].get("palabras") or [])
        for j, g in enumerate(M["golpes"]):
            if g.get("crema") and g.get("tipo") not in MS.CREMA_TIPOS:   # MV13: `crema` solo donde el motor sabe dibujarla sin acento
                f.append("MV13 %s golpe %d (%s): `crema` solo vale en %s (la pieza se dibuja sin acento); en esta no cambia nada: quítalo"
                         % (M["id"], j + 1, g.get("tipo"), ", ".join(MS.CREMA_TIPOS)))
            if g.get("tipo") == "barra":   # MV4: la comparación, a la misma escala y con algo que medir
                q = "%s golpe %d (barra)" % (M["id"], j + 1)
                bs = [b for b in g.get("barras") or [] if isinstance(b, dict)]
                if not BARRAS_MIN <= len(bs) <= BARRAS_MAX:
                    f.append("MV4 %s: de %d a %d barras {etiqueta, valor, texto?, dice?, acento?}" % (q, BARRAS_MIN, BARRAS_MAX))
                for b in bs:
                    if not (b.get("etiqueta") or "").strip() or valor_num(b.get("valor")) is None or valor_num(b.get("valor")) < 0:
                        f.append("MV4 %s: la barra «%s» lleva `etiqueta` y un `valor` numérico ≥ 0" % (q, b.get("etiqueta")))
                    elif b.get("texto") and valor_num(b["texto"]) is not None and abs(valor_num(b["texto"]) - valor_num(b["valor"])) > 0.01 * max(1.0, abs(valor_num(b["valor"]))) \
                            and not re.search(r"\b(mil|millones?|%)", b["texto"], re.I):
                        f.append("MV4 %s: la barra «%s» dice «%s» y mide %s: el largo no corresponde a lo escrito" % (q, b.get("etiqueta"), b["texto"], b["valor"]))
                continue
            if g.get("tipo") != "red":
                continue
            q = "%s golpe %d (red)" % (M["id"], j + 1)
            nodos = [n for n in g.get("nodos") or [] if isinstance(n, dict)]
            acus = [n for n in g.get("acusadores") or [] if isinstance(n, dict)]
            ids = {n.get("id") for n in nodos}
            niveles = {}
            for n in nodos:
                niveles.setdefault(int(n.get("nivel") or 0), []).append(n)
            if not 2 <= len(nodos) or len(niveles) > RED_NIVELES or any(len(v) > RED_POR_NIVEL for v in niveles.values()) or len(acus) > RED_ACUSADORES:
                f.append("MV4 %s: de 2 nodos en adelante, ≤ %d niveles, ≤ %d por nivel y ≤ %d acusadores (lo demás, en otra mesa)" % (q, RED_NIVELES, RED_POR_NIVEL, RED_ACUSADORES))
            for n in nodos + acus:
                nom = VD._plano(n.get("persona") or n.get("nombre") or "")
                if not nom or not (n.get("dice") and buscar(ctx["es"][g["_i"]], n["dice"], 0)):
                    f.append("MV2 %s: el nodo «%s» lleva `dice` con palabras de la voz de su escena" % (q, n.get("nombre")))
                if nom and not any(t in voz_video for t in nom.split() if len(t) > 3) and not (n.get("clave") and VD._plano(n["clave"]) in voz_video):
                    f.append("MV4 %s: la voz del video nunca nombra a «%s»" % (q, n.get("nombre")))
            ar = [a_ for a_ in g.get("aristas") or [] if isinstance(a_, dict)]
            for a_ in ar:
                if a_.get("de") not in ids or a_.get("a") not in ids:
                    f.append("MV12 %s: un hilo une dos nodos de la jerarquía (quien acusa va aparte, sin hilos): %s → %s" % (q, a_.get("de"), a_.get("a")))
            if any(a_.get("atribuida") for a_ in ar) or g.get("atribuida"):
                if not (g.get("etiqueta") or "").strip():
                    f.append("MV12 %s: sus hilos son un alegato: lleva `etiqueta` («Según la acusación», «Según la fiscalía»…), que entra antes que las caras" % q)
                if not ATRIBUYE.search(voz_mesa):
                    f.append("MV12 %s: la voz de la mesa no atribuye el alegato (según…, para la acusación…, dijo…)" % q)
    # MV14: el primer cuadro ya tiene sujeto
    if mesas and mesas[0]["clase"] == "maqueta":
        f.append("MV14 %s: el gancho no lleva maqueta: el cuadro 0 abre con el sujeto (≥ 2 piezas ya puestas: su foto y su nombre) y vuelve en el bucle; "
                 "la maqueta va en una mesa de más adelante" % mesas[0]["id"])
    if mesas and mesas[0]["clase"] == "mesa":
        ya = [g for g in mesas[0]["golpes"] if g.get("_ya")]
        if len(ya) < 2:
            f.append("MV14 el cuadro 0 tiene %d pieza(s): el gancho abre con al menos 2 ya puestas (golpes sin `dice` al inicio de la primera mesa: "
                     "la foto del protagonista y su nombre)" % len(ya))
    # MV22 (m225): con la foto del gancho, el cuadro 0 es esa foto a sangre y la mesa la recibe como pieza (trabajos nuevos)
    fs = foto_sangre(ctx, F)
    if fs and mesas:
        M0 = mesas[0]
        if M0["clase"] != "mesa":
            f.append("MV22 %s: el cuadro 0 abre con la foto del protagonista «%s» a sangre y la primera mesa la recibe como pieza: el gancho va "
                     "en una mesa de piezas (no %s)" % (M0["id"], fs, M0["clase"]))
        elif not any(g.get("tipo") == "foto" and g.get("foto") == fs and g["_t"] - LEAD <= M0["ini"] + 0.05 for g in M0["golpes"]):
            f.append("MV22 el cuadro 0 abre con la foto del protagonista «%s» a sangre (la del gancho) y, al corte, la mesa ya la tiene: su golpe "
                     "{\"tipo\": \"foto\", \"foto\": \"%s\"} va primero y sin `dice` en la primera mesa (hoy no está%s)"
                     % (fs, fs, " en el cuadro 0" if any(g.get("foto") == fs for g in M0["golpes"]) else ""))
        else:
            c = corte_sangre(M0) - M0["ini"]
            if c < SANGRE_MIN_S:
                f.append("MV22 la foto a sangre del cuadro 0 dura %.1f s (mínimo %.1f): la primera pieza con `dice` de la primera mesa entra demasiado "
                         "pronto; que caiga con una palabra más tarde de la voz del gancho" % (c, SANGRE_MIN_S))
            # m390: la portada aterriza en la pieza de la foto; si un repliegue (`limpia` o la pila) se la lleva enseguida, el
            # aterrizaje se ve y salta a la compacta
            corte = corte_sangre(M0)
            for fmt in FORMATOS:
                L = compuestas.get((M0["id"], fmt))
                p0 = None if isinstance(L, Exception) or not L else next(
                    (p for p in L["piezas"] if p["g"].get("tipo") == "foto" and p["g"].get("foto") == fs and p["g"].get("_ya")), None)
                if p0 is not None and p0["hasta"] is not None and p0["hasta"] - corte < PORTADA_ATERRIZA_S:
                    av.append("MV22 la portada aterriza en la foto «%s» a los %.1f s y la mesa la repliega a los %.1f s (%s): el aterrizaje se ve y salta "
                              "a la compacta; deja ≥ %.1f s de mesa antes del primer repliegue: quita el `limpia` de la pieza que entra, que la primera pieza "
                              "con `dice` quepa junto a la foto (más chica) o que la que no cabe caiga con una palabra más tarde"
                              % (fs, corte, p0["hasta"], fmt, PORTADA_ATERRIZA_S))
                    break
    fa, aa = revisar_luces(mesas)
    f, av = f + fa, av + aa
    aa = revisar_recortes(ctx, mesas)
    av = av + aa
    f = f + revisar_grabadas(ctx, mesas)
    return f, av, med


LUCES_MAX = 2   # m389 (MV24): la `luz` vuelve a una pieza; más de estas por video deja de sorprender


def revisar_luces(mesas):
    """MV24 (m389): la `luz` es para volver a una pieza ya puesta cuando la voz vuelve a ella, no para tapar un hueco (MV2).
    Avisa si el video la usa más de LUCES_MAX veces o si dos luces seguidas caen sobre la misma pieza. → (fallas, avisos)."""
    av = []
    luces = sorted(((M, g) for M in mesas for g in M["golpes"] if g.get("tipo") == "luz"), key=lambda x: x[1]["_t"])
    if len(luces) > LUCES_MAX:
        av.append("MV24 el video usa la `luz` %d veces (a los %s s; máximo %d): deja de sorprender. La luz es para volver a una pieza que la voz "
                  "retoma, no para tapar un hueco: llena el hueco con una pieza nueva (o una marca, un paso)"
                  % (len(luces), ", ".join("%.1f" % g["_t"] for _, g in luces), LUCES_MAX))
    for (Ma, a), (Mb, b) in zip(luces, luces[1:]):
        ra, rb = MS.ref_golpe(Ma, a.get("a")), MS.ref_golpe(Mb, b.get("a"))
        if ra is not None and ra is rb:
            av.append("MV24 %s: dos `luz` seguidas sobre la misma pieza (%s «%s», a los %.1f y %.1f s): la segunda no dice nada nuevo; quítala o "
                      "pon ahí una pieza" % (Ma["id"], ra.get("tipo"), resumen_golpe(ra)[:40], a["_t"], b["_t"]))
    return [], av


RECORTE_ANIOS = 2   # m388 (MV25): un recorte fechado más de estos años después del año que dice la voz es una nota retrospectiva
ANIO_RE = re.compile(r"\b(1[5-9]\d\d|20\d\d)\b")


def revisar_grabadas(ctx, mesas):
    """MV26 (m421): una escena `cita` con audio de archivo real (`grabada` en escenas.json, lo escribe `historia.py tiempos`) se ve
    como grabación: su pieza `cita` lleva `grabada` (la tarjeta con la onda y el crédito). Sin ella, el audio real sonaría bajo una
    cita leída. → fallas."""
    f = []
    for i, e in enumerate(ctx["es"]):
        cred = e.get("grabada")
        if not cred:
            continue
        citas = [(M, j, g) for M in mesas for j, g in enumerate(M["golpes"]) if g.get("_i") == i and g.get("tipo") == "cita"]
        if not citas:
            f.append("MV26 E%d lleva audio de archivo real («%s») y ninguna pieza `cita` en el plano: pon la cita con `grabada`" % (i + 1, cred))
        for M, j, g in citas:
            if not g.get("grabada"):
                f.append("MV26 %s golpe %d (cita de E%d): la escena suena con audio de archivo real; la pieza lleva `\"grabada\": \"%s\"`"
                         % (M["id"], j + 1, i + 1, cred))
    return f


def revisar_recortes(ctx, mesas):
    """MV25 (m388): un recorte de prensa fechado > RECORTE_ANIOS después del año que dice la voz (en su escena, o en su mesa)
    se lee como una contradicción (una nota de 2018 para un hecho de 2009). Aviso: el realizador prefiere la nota del año del
    hecho y deja la retrospectiva solo si su fecha no contradice la voz. → avisos."""
    av = []
    for M in mesas:
        voz_mesa = " ".join(w["text"] for i in M["idx"] for w in ctx["es"][i].get("palabras") or [])
        for j, g in enumerate(M["golpes"]):
            if g.get("tipo") != "recorte":
                continue
            ar = [int(x) for x in ANIO_RE.findall(str(g.get("fecha") or ""))]
            if not ar:
                continue
            voz = " ".join(w["text"] for w in ctx["es"][g["_i"]].get("palabras") or []) if g.get("_i") is not None else ""
            av_ = [int(x) for x in ANIO_RE.findall(voz)] or [int(x) for x in ANIO_RE.findall(voz_mesa)]
            if av_ and max(ar) > max(av_) + RECORTE_ANIOS:
                av.append("MV25 %s golpe %d (recorte «%s», %s): la nota es de %d y la voz habla de %d: se lee como una contradicción. Prefiere una nota "
                          "fechada en el año del hecho; una retrospectiva solo si su fecha no contradice la voz"
                          % (M["id"], j + 1, (g.get("medio") or "")[:30], g.get("fecha"), max(ar), max(av_)))
    return av


def fecha_legible(f):
    m = re.match(r"(\d{4})-(\d{2})-(\d{2})", str(f or ""))
    return "%d de %s de %s" % (int(m.group(3)), MESES[int(m.group(2)) - 1], m.group(1)) if m and 1 <= int(m.group(2)) <= 12 else str(f or "")


def num_txt(v):
    """46.1 → «46.1»; 45259.26 → «45,259»; 17449.4 → «17,449»; 109 → «109» (como lo escriben las tarjetas)."""
    v = float(v)
    if abs(v) >= 1000 or abs(v - round(v)) < 1e-9:
        return "{:,}".format(int(round(v)))
    return ("%.1f" % v).rstrip("0").rstrip(".")


def texto_pantalla(S, i, frase, F):
    """Las piezas de una escena de texto cinético del motor propio (gancho, golpe, definición: /video, /sabias, /explica,
    /departamento, /congreso) en la mesa: la línea de pantalla como nota o cifra, la definición como ficha y, en el gancho,
    su visual (pareja → barra, llenado o figuras → cifra, lugar → mapa, el hemiciclo → la barra de votos frente al umbral).
    El gancho abre con dos piezas ya puestas (MV14). → lista de golpes."""
    T, V, tipo = S.get("T") or {}, S.get("V") or {}, S["tipo"]
    pal = S.get("palabras") or []
    pant = ((T.get("pant") or {}).get("texto") or T.get("pantalla") or "").strip()
    linea = " ".join(w.get("text", "") for w in T.get("linea") or [] if isinstance(w, dict)).strip()

    def dice_de(txt, por=None):
        """La palabra de la voz que lleva el primer número de `txt` (o la frase `txt` si la voz la dice)."""
        ns = numeros(txt or "")
        for k, w in enumerate(pal):
            if ns & numeros(w["text"]):
                return w["text"]
        r = buscar(S, " ".join((txt or "").split()[:2]), 0) if txt else None
        return " ".join(w["text"] for w in pal[r[1]:r[1] + 2]) if r else por
    gs = []
    if tipo == "definicion" and pant:
        return [{"tipo": "termino", "dice": frase(0), "texto": " ".join(pant.split()[:6]), "definicion": linea}]
    if tipo == "golpe" and pant:   # sin golpe de arriba propio (titulos_de): sigue el de la mesa anterior; la línea es la pieza
        if (T.get("pant") or {}).get("v") is not None:
            return [{"tipo": "cifra", "dice": dice_de(pant, frase(0)), "valor": pant, "rotulo": " ".join(linea.split()[:6])}]
        gs.append({"tipo": "termino", "dice": frase(0), "texto": " ".join(pant.split()[:6])})
        if linea and len(linea.split()) <= 6 and VD._plano(linea) != VD._plano(pant):
            r = buscar(S, " ".join(linea.split()[:2]), 0)
            if r and r[1] > 2:
                # la línea bajo el golpe va en crema: el acento es del golpe (MV13: un solo acento al frente)
                gs.append({"tipo": "termino", "dice": " ".join(w["text"] for w in pal[r[1]:r[1] + 2]), "texto": linea, "crema": True})
        return gs
    if tipo != "gancho":
        return gs
    # el gancho: la línea de pantalla y su visual, ya puestos en el cuadro 0. Con una línea corta, la pantalla es el golpe de
    # arriba y la línea una nota; con una larga, la línea es el golpe de arriba y la pantalla la nota (nunca las dos lo mismo)
    corta = linea and len(linea.split()) <= 6 and VD._plano(linea) != VD._plano(pant)
    S["_titulo_v"] = pant if (corta or not linea) else " ".join(linea.split()[:8])
    if pant and not corta and linea:
        gs.append({"tipo": "termino", "texto": " ".join(pant.split()[:6])})
    vt = V.get("tipo")
    if T.get("modo") == "gancho" and isinstance(T.get("cuentas"), dict) and (T.get("umbral") or {}).get("n"):   # /congreso: el mini-hemiciclo
        c = T["cuentas"]
        gs.append({"tipo": "barra", "barras": [{"etiqueta": "A favor", "valor": c.get("favor", 0), "texto": str(c.get("favor", 0)), "dice": dice_de(str(c.get("favor")))},
                                                {"etiqueta": "Hacían falta", "valor": T["umbral"]["n"], "texto": str(T["umbral"]["n"]), "dice": dice_de(str(T["umbral"]["n"]))},
                                                {"etiqueta": "En contra", "valor": c.get("contra", 0), "texto": str(c.get("contra", 0)), "dice": dice_de(str(c.get("contra")))}],
                   "titulo": T.get("etiqueta") or ""})
        gs[-1]["barras"][0]["acento"] = True
        fid = os.path.basename(T.get("foto") or "")[:-4] if T.get("foto") else None
        if fid and fid in F:
            gs.insert(0, {"tipo": "foto", "foto": fid, "pie": " ".join((T.get("etiqueta") or F[fid].get("descripcion") or "").split()[:6])})
    elif vt == "pareja" and isinstance(V.get("a"), dict) and isinstance(V.get("b"), dict):
        bs = []
        for lado in ("a", "b"):
            x = V[lado]
            if valor_num(x.get("valor")) is None:
                continue
            txt = num_txt(x["valor"])
            bs.append({"etiqueta": x.get("etiqueta") or lado.upper(), "valor": x["valor"], "texto": txt, "dice": dice_de(txt)})
        if len(bs) == 2:
            bs[-1]["acento"] = True
            gs.append({"tipo": "barra", "barras": bs})
    elif vt in ("llenado", "figuras") and valor_num(V.get("total")) is not None:
        v = num_txt(V["total"])
        gs.append({"tipo": "cifra", "dice": dice_de(v, frase(0)), "valor": v, "rotulo": " ".join((V.get("unidad") or linea).split()[:5]) or "en total"})
    elif vt == "lugar" and (V.get("nombre") or V.get("depto")):
        gs.append({"tipo": "lugar", "dice": dice_de(V.get("nombre"), frase(0)), "mapa": "guatemala", "depto": V.get("nombre") or V.get("depto"),
                   "rotulo": V.get("etiqueta") or V.get("nombre")})
    elif vt == "cifra" or (T.get("pant") or {}).get("v") is not None:
        n = next((w["text"].strip(" ,.;:") for w in pal if numeros(w["text"])), None)
        if n and not (pant and numeros(pant) & numeros(n)):
            gs.append({"tipo": "cifra", "dice": n, "valor": n, "rotulo": " ".join(linea.split()[:5]) or "cifra"})
    # el cuadro 0 lleva dos piezas (MV14): la línea corta como nota; si no hay, el visual ya puesto
    if corta:
        gs.insert(0, {"tipo": "termino", "texto": linea})
    if sum(1 for g in gs if not g.get("dice")) < 2:
        for g in gs:
            if g.get("dice"):
                g.pop("dice")
                break
    if any(g["tipo"] in ("cifra", "barra") for g in gs):   # MV13: el acento es del dato (la cifra, la barra); la nota que lo acompaña, en crema
        for g in gs:
            if g["tipo"] == "termino":
                g["crema"] = True
    return gs


def borrador_v(ctx):
    """El plano de partida del vertical: una mesa por escena, con lo que la escena ya trae y lo ya verificado de sus hechos.
    El realizador lo mejora; la maqueta lo usa tal cual. Sobre el borrador del 16:9 (foto, cita, término, años y cifras
    dichas, personas nombradas) añade lo propio del cuadro vertical: los tableros solos, la red como jerarquía, la página de
    documento, el rótulo de capítulo, un recorte con el titular real de la nota del hecho, y el cuadro 0 del gancho."""
    import youtube as YT
    import youtube_hf as YH
    trabajo, es = ctx["trabajo"], ctx["es"]
    por = {}
    for m in YH.borrador(dict(ctx))["mesas"]:
        for g in m["golpes"]:
            por.setdefault(g.pop("escena", None) or m["escenas"][0], []).append(g)
    F, notas, H = fichas(trabajo), MS.notas_leidas(), YT.hechos_serie(ctx["Y"])
    try:
        G = leer(os.path.join(trabajo, "guion.json")).get("escenas") or []
    except (OSError, ValueError):
        G = []
    fpg = os.path.join(trabajo, "paginas.json")
    PG = leer(fpg) if os.path.exists(fpg) else {}
    nombres = {VD._plano(c) for p in ctx["elenco"] for c in p["claves"]}
    mesas, notas_usadas = [], set()
    mostrados = set()   # /congreso: las votaciones que ya tuvieron su hemiciclo 3D
    for i, S in enumerate(es):
        cl, tipo, pal = S["clave"], S["tipo"], S.get("palabras") or []
        if tipo in ("cierre", AN.TIPO):
            continue
        if tipo in TABLEROS_V:
            mesas.append({"escenas": [cl], "golpes": []})
            continue
        if tipo == "hemiciclo":   # /congreso: el pleno en 3D con los votos oficiales y las fichas de quienes la voz nombra
            mesas.append({"escenas": [cl], "golpes": hemiciclo_golpes(trabajo, S, G[i] if i < len(G) else {}, mostrados)})
            continue
        if tipo == "red" and isinstance(S.get("G"), dict):
            r = red_de(S)
            r.pop("escena", None)
            mesas.append({"escenas": [cl], "golpes": [r]})
            continue

        def frase(k0, n=2):
            return " ".join(w["text"] for w in pal[k0:k0 + n]).strip(" ,.;:")
        voz = VD._plano(" ".join(w["text"] for w in pal))
        gs = []
        cinetico = (tipo in ("golpe", "definicion") or tipo == "gancho" and not (S.get("N") or {}).get("foto")) and isinstance(S.get("T"), dict) and ((S["T"].get("pant") or {}).get("texto") or S["T"].get("pantalla"))
        if cinetico:   # el texto cinético del motor propio: lo traduce texto_pantalla (y no las cifras sueltas del borrador del 16:9)
            gs = texto_pantalla(S, i, frase, F)
            por[cl] = [g for g in por.get(cl, []) if g["tipo"] in ("foto", "persona", "cita")]
        for g in por.get(cl, []):
            if g["tipo"] == "foto":
                r = F.get(g.get("foto")) or {}
                if (MS.JUDICIAL.search(r.get("descripcion") or "") or r.get("retrato_de")) and not any(n and n in voz for n in nombres):
                    continue   # personas en un proceso, sobre una voz que no nombra a nadie: fuera
                pie = (g.get("pie") or "").split()[:5]
                while len(pie) > 1 and VD._plano(pie[-1]) in VACIAS:   # un pie no termina en «el», «de», «tras»…
                    pie.pop()
                g["pie"] = " ".join(pie).rstrip(",;:")
            if g["tipo"] == "persona" and g.get("cargo"):
                g["cargo"] = " ".join(g["cargo"].split()[:5])
            gs.append(g)
        e = G[i] if i < len(G) and isinstance(G[i], dict) else {}
        if tipo == "pagina" and e.get("pagina") in PG and pal:
            fr = (PG[e["pagina"]].get("frase") or "").split()
            gs.insert(0, {"tipo": "documento", "dice": frase(0), "pagina": e["pagina"], "titulo": ((S.get("PG") or {}).get("titulo") or PG[e["pagina"]].get("fuente") or "")[:40],
                          "lee": " ".join(fr[:3]), "lee_hasta": " ".join(fr[-3:])})
        if tipo == "capitulo" and pal:
            Hh = S.get("H") or {}
            tit = " ".join(w["text"] for w in Hh.get("titulo") or [] if isinstance(w, dict))
            gs = [{"tipo": "institucion", "dice": frase(0), "kicker": "Capítulo %s de %s" % (Hh.get("numero"), Hh.get("total")), "nombre": tit or "Capítulo %s" % Hh.get("numero"),
                   "rol": " – ".join(str(x) for x in dict.fromkeys(x for x in (Hh.get("desde"), Hh.get("hasta")) if x))}]
        segs = [sg for sg in segmentos(S) if (sg.get("texto") or "").strip()]
        if len(segs) >= 2 and not any(g["tipo"] in ("recorte", "documento", "cita") for g in gs):   # el titular real de la nota de un hecho de la escena
            for hid in ctx["hechos_de"].get(cl) or []:
                fu = next((fu for fu in (H.get(hid) or {}).get("fuentes") or [] if fu.get("url") not in notas_usadas and (notas.get(fu.get("url")) or {}).get("titulo")
                           and 3 <= len(notas[fu["url"]]["titulo"].split()) <= 12 and not re.search(r"\b(the|of|and|how|what)\b", notas[fu["url"]]["titulo"], re.I)), None)
                if fu:
                    n = notas[fu["url"]]
                    notas_usadas.add(fu["url"])
                    gs.append({"tipo": "recorte", "dice": frase(next((k for k, w in enumerate(pal) if w["start"] >= segs[1]["t"]), 0)), "medio": fu.get("medio") or n.get("medio") or "", "fecha": fecha_legible(fu.get("fecha") or n.get("fecha")),
                               "url": fu["url"], "titular": n["titulo"]})
                    break
        gs.sort(key=lambda g: (buscar(S, g.get("dice") or "", 0) or (-1,))[0])
        if i == 0 and cinetico:   # el gancho de texto cinético: sus piezas sin `dice` ya están en el cuadro 0
            gs = [g for g in gs if not g.get("dice")] + [g for g in gs if g.get("dice")]
        elif i == 0:   # el cuadro 0: el sujeto ya puesto (MV14)
            fs = foto_sangre(ctx, F)
            if fs:   # m225 (MV22): la foto del gancho abre a sangre y queda como la primera pieza de la mesa
                g0 = next((g for g in gs if g.get("tipo") == "foto" and g.get("foto") == fs), None) or {"tipo": "foto", "foto": fs, "pie": " ".join(
                    (F[fs].get("descripcion") or "").split()[:5]).rstrip(",;:")}
                gs = [g0] + [g for g in gs if g is not g0]
            if ctx.get("protagonista") and not any(g["tipo"] == "termino" for g in gs[:2]):
                gs.insert(1 if gs and gs[0]["tipo"] in ("foto", "recorte") else 0, {"tipo": "termino", "texto": ctx["protagonista"]})
            for g in gs[:2]:
                g.pop("dice", None)
        mesas.append(dict({"escenas": [cl], "golpes": gs[:REGLAS["MESA_PIEZAS"]]}, **({"titulo": S.pop("_titulo_v")} if S.get("_titulo_v") else {})))
    return {"version": 1, "mesas": mesas}


def cmd_borrador(a):
    trabajo = os.path.abspath(a.trabajo)
    B = borrador_v(contexto_v(trabajo))
    escribir(os.path.join(trabajo, "plano.borrador.json"), B)
    print("borrador: %d mesas · %d golpes → %s" % (len(B["mesas"]), sum(len(m["golpes"]) for m in B["mesas"]), rel(os.path.join(trabajo, "plano.borrador.json"))))
    return 0


def cmd_digesto(a):
    """Lo que hace falta para escribir el plano de un video vertical: las oraciones con su segundo, lo que el borrador ya
    propone, los hechos de cada escena con sus fuentes (el titular real de cada nota leída), las fotos, las páginas y el elenco."""
    import youtube as YT
    import youtube_hf as YH
    trabajo = os.path.abspath(a.trabajo)
    ctx = contexto_v(trabajo)
    es, offs = ctx["es"], ctx["offs"]
    F, elenco = fichas(trabajo), ctx["elenco"]
    H = YT.hechos_serie(ctx["Y"])
    bor = {m["escenas"][0]: m["golpes"] for m in borrador_v(ctx)["mesas"]}
    usados = {}
    fp = os.path.join(trabajo, "plano.json")
    if os.path.exists(fp):
        for m in leer(fp).get("mesas") or []:
            for g in m.get("golpes") or []:
                if g.get("tipo") == "foto":
                    usados[g.get("foto")] = usados.get(g.get("foto"), 0) + 1
    print("# Plano vertical de %s · %s · escribe %s" % (ctx["Y"]["slug"], VD_mmss(ctx["total"]), rel(fp)))
    print("\nReglas: una pieza por oración; texto corto (lo que la voz ya dice no hace falta repetirlo); cada texto queda al frente 0.5 s + 0.3 s por "
          "palabra que la voz no dice; ≤ %d piezas por mesa; una foto, una sola vez; mesas de una o dos escenas con `titulo` de ≤ 6 palabras; un solo acento "
          "al frente (cifra, nota, barra, subrayado: a la que no es el dato, `\"crema\": true`)." % REGLAS["MESA_PIEZAS"])
    print("\n## Escenas (clave · tipo · segundo). Cada «·» es una oración: ahí tiene que entrar algo.")
    notas = MS.notas_leidas()
    for i, S in enumerate(es):
        if S["tipo"] == "cierre":
            print("\n%s  %s · cierre (lo arma el script; no va en el plano)" % (VD_mmss(offs[i]), S["clave"]))
            continue
        if S["tipo"] == AN.TIPO:
            print("\n%s  %s · anuncio de %.0f s (lo arma el script; no va en el plano)" % (VD_mmss(offs[i]), S["clave"], S["dur"]))
            continue
        if S.get("_propia") == "temario":
            print("\n%s  %s · el temario de la serie (lo arma el script: la lista de las partes; no va en el plano)" % (VD_mmss(offs[i]), S["clave"]))
            continue
        tab = S["tipo"] in TABLEROS_V
        print("\n%s  %s · %s%s · %.1f s%s" % (VD_mmss(offs[i]), S["clave"], S["tipo"], " (TABLERO: va sola; un golpe tuyo entra ≥ 1 s después de su último paso y la retira)" if tab else "",
                                               S["dur"], " · abre el acto: el motor pone su rótulo como ficha" if isinstance(S.get("R"), dict) else ""))
        pasos = sorted(offs[i] + x["t"] for x in S.get("eventos") or [] if x.get("tipo") in MS.EVENTOS_TABLERO) if tab else []
        for sg in segmentos(S):
            if (sg.get("texto") or "").strip():
                sin = tab and not any(offs[i] + sg["t"] - 0.6 <= t_ < offs[i] + sg["hasta"] for t_ in pasos)
                print("   · %5.1f s  %s%s" % (offs[i] + sg["t"], sg["texto"], "   ← sin paso de la animación: necesita un golpe" if sin else ""))
        N = S.get("N") or {}
        if N.get("foto"):
            print("   foto de la escena: %s" % YT.foto_id(N["foto"]))
        for g in bor.get(S["clave"]) or []:
            print("   borrador: %s" % json.dumps({k: v for k, v in g.items() if k != "escena"}, ensure_ascii=False)[:1400 if g.get("tipo") == "red" else 230])
        for hid in ctx["hechos_de"].get(S["clave"]) or []:
            h = H.get(hid) or {}
            print("   hecho %s (%s%s): %s" % (hid, h.get("fecha"), ", " + h.get("estado") if h.get("estado") else "", (h.get("texto") or "")[:170]))
            for fu in (h.get("fuentes") or [])[:3]:
                n = notas.get(fu.get("url")) or {}
                print("      fuente: %s · %s · titular: «%s»%s\n        url: %s\n        cita: «%s»" % (
                    fu.get("medio"), fu.get("fecha") or n.get("fecha"), (n.get("titulo") or "(nota sin leer: historia.py leer)")[:100],
                    " · PDF (historia.py pagina)" if MS.pdf_de(fu.get("url")) else "", fu.get("url"), (fu.get("cita") or "")[:260]))
    print("\n## Personas (pieza `persona`; el retrato entra solo si lo hay)")
    for p in elenco:
        print("  %s · %s · %s · la voz la nombra como: %s" % (p["nombre"], p["cargo"], "con retrato" if p.get("foto") else "SIN retrato", " / ".join(p["claves"][:4])))
    print("\n## Fotos (id · tamaño · usos · crédito · qué se ve)")
    for fid, r in sorted(F.items()):
        if fid.startswith("_") or not r.get("archivo"):
            continue
        print("  %s · %s · %d usos · %s · %s%s" % (fid, "×".join(str(x) for x in r.get("tamano") or []), usados.get(fid, 0), r.get("credito"), (r.get("descripcion") or "")[:110],
                                                 " · PERSONAS EN PROCESO O RETRATO: solo donde la voz las nombra" if MS.JUDICIAL.search(r.get("descripcion") or "") or r.get("retrato_de") else ""))
    pg = os.path.join(trabajo, "paginas.json")
    if os.path.exists(pg):
        print("\n## Páginas de documento (pieza `documento` con `pagina`)")
        for k, v in leer(pg).items():
            print("  %s · pág. %s · «%s» · %s" % (k, v.get("pagina"), (v.get("frase") or "")[:90], v.get("fuente")))
    print("\n## Lugares con coordenadas (mapa «mundo»): %s" % ", ".join(sorted(MS.LUGARES)))
    for ln in MS.digesto_maqueta(ctx):
        print(ln)
    # la mesa con oficio (2026-11-18): lo que cada pieza puede hacer al entrar y los módulos del constructor (común con el 16:9)
    for ln in MS.lineas_oficio("referencias/roles/video-realizador/piezas.md"):
        print(ln)
    return 0


def red_de(S):
    """La pieza `red` que una escena `red` ya trae en `S.G` (nodos con nivel, hilos, alegato): quien investiga o acusa va aparte."""
    G = S.get("G") or {}
    pal = S.get("palabras") or []

    def dice_en(t):
        k = min(range(len(pal)), key=lambda i: abs(pal[i]["start"] - t)) if pal else 0
        return " ".join(w["text"] for w in pal[k:k + 2]).strip(" ,.;:")
    nodos, acus = [], []
    for n in G.get("nodos") or []:
        d = {"id": n.get("id"), "nombre": n.get("corto") or n.get("nombre"), "persona": n.get("nombre"), "cargo": n.get("cargo") or "", "dice": dice_en(n.get("start") or 0)}
        if n.get("foto"):
            d["foto"] = n["foto"]
            if isinstance(n.get("foco"), dict):
                d["foco"] = {k: n["foco"][k] for k in ("x", "y", "w", "h") if k in n["foco"]}
        if (n.get("bando") or "") in ("investigador", "acusador", "fiscal"):
            acus.append(d)
        else:
            nodos.append(dict(d, nivel=int(n.get("nivel") or 0)))
    ids = {n["id"] for n in nodos}
    ar = [{"de": a_["de"], "a": a_["a"], "rel": a_.get("rel") or "", "atribuida": bool(a_.get("atribuida") or G.get("atribuida")), "dice": dice_en(a_.get("start") or 0)}
          for a_ in G.get("aristas") or [] if a_.get("de") in ids and a_.get("a") in ids]
    out = {"tipo": "red", "escena": S["clave"], "dice": dice_en(min([n.get("start") or 0 for n in G.get("nodos") or []] or [0]) - 1.0), "nodos": nodos, "aristas": ar, "acusadores": acus[:RED_ACUSADORES]}
    if G.get("atribuida") or any(a_["atribuida"] for a_ in ar):
        out["etiqueta"] = "Según la acusación"
    if G.get("fuente"):
        out["fuente"] = G["fuente"]
    return out


def partes_golpe(ctx, g):
    """m323: lo que una pieza compuesta pone después de entrar, cada parte con su `dice` → [(segundo global, texto para la hoja)]."""
    S, o = ctx["es"][g["_i"]], ctx["offs"][g["_i"]]
    out = []

    def t_de(frase):
        r = buscar(S, frase or "", 0) if frase else None
        return round(o + S["palabras"][r[1]]["start"], 3) if r else None
    for b in g.get("barras") or []:
        if isinstance(b, dict) and t_de(b.get("dice")) is not None:
            out.append((t_de(b["dice"]), "crece la barra «%s» (%s)" % (b.get("etiqueta"), b.get("texto") or b.get("valor"))))
    for grupo, que in (("nodos", "entra «%s»"), ("acusadores", "acusa «%s»")):
        for n in g.get(grupo) or []:
            if isinstance(n, dict) and t_de(n.get("dice")) is not None:
                out.append((t_de(n["dice"]), que % (n.get("nombre") or n.get("persona"))))
    for it in (g.get("items") or [])[1:]:
        if isinstance(it, dict) and t_de(it.get("dice")) is not None:
            out.append((t_de(it["dice"]), "se suma «%s»" % it.get("texto")))
    # la mesa con oficio: lo que la pieza hace después de entrar, en la fila de su palabra (el juez del plano lo lee)
    if g.get("voltea") and t_de(g.get("voltea_dice") or g.get("persona")) is not None:
        out.append((t_de(g.get("voltea_dice") or g.get("persona")), "la ficha se voltea a la cara de %s" % g.get("persona")))
    if g.get("sello") and t_de(g.get("sello_dice")) is not None:
        out.append((t_de(g["sello_dice"]), "golpea el sello «%s»" % g["sello"]))
    if isinstance(g.get("lupa"), dict) and t_de(g["lupa"].get("dice")) is not None:
        out.append((t_de(g["lupa"]["dice"]), "la lupa sobre la foto"))
    for q in g.get("marcas") or []:
        if isinstance(q, dict) and t_de(q.get("dice")) is not None:
            out.append((t_de(q["dice"]), "la regla llega a %s (%s)" % (q.get("anio"), q.get("texto") or "")))
    for c, v in (g.get("datos") or {}).items() if isinstance(g.get("datos"), dict) else []:
        if c.endswith("_dice") and isinstance(v, str) and t_de(v) is not None:
            d_, k_ = g.get("datos") or {}, c[:-5]
            que = d_.get(k_)
            if que is None:   # «izq1», «tramo2», «hora3»: la parte N-ésima de una lista del módulo
                import re as _re
                mm = _re.match(r"([a-z]+?)(\d+)$", k_)
                if mm:
                    n_ = int(mm.group(2)) - 1
                    for v_ in d_.values():
                        cand = v_.get("argumentos") if isinstance(v_, dict) and mm.group(1)[:3] in ("izq", "der") and v_ is d_.get({"izq": "izquierda", "der": "derecha"}[mm.group(1)[:3]]) else v_ if isinstance(v_, list) else None
                        if isinstance(cand, list) and n_ < len(cand):
                            que = cand[n_]
                            break
            out.append((t_de(v), "el módulo muestra %s%s" % (k_, ": %s" % (que if not isinstance(que, dict) else (que.get("texto") or que.get("nombre") or que.get("hora") or que)) if que is not None else "")))
    for c, que in (("hoy_dice", "la ficha llega a «%s»" % g.get("hoy")), ("cambio_dice", "se tacha lo que se quitó y se escribe lo nuevo")):
        if g.get(c) and t_de(g[c]) is not None:
            out.append((t_de(g[c]), que))
    for k, que in (("equivale", "aterriza la equivalencia"), ("tacha", "se tacha la idea y se escribe la que es")):
        if isinstance(g.get(k), dict) and t_de(g[k].get("dice")) is not None:
            out.append((t_de(g[k]["dice"]), que))
    for c in g.get("cargos") or []:
        if isinstance(c, dict) and t_de(c.get("dice")) is not None:
            out.append((t_de(c["dice"]), "entra el cargo %s %s" % (c.get("anio") or "", c.get("cargo") or "")))
    if g.get("tipo") == "cita" and (g.get("tapa") or g.get("grabada")):   # la cita aparece tapada o en espera: se lee cuando la voz la dice
        a_, _ = lectura(ctx, g)
        if a_ is not None and a_ > g["_t"] + 0.2:
            out.append((a_, "la cita se %s mientras la voz la lee" % ("destapa" if g.get("tapa") else "enciende")))
    return out


def pasos_tablero(ctx, M):
    """m334: [(segundo global, rótulo)] de cada paso de la animación de un tablero: los de T.pasos (texto y segundo) o, si no
    los trae, los de P.pasos en el orden de sus eventos `paso`."""
    i = M["idx"][0]
    S, o = ctx["es"][i], ctx["offs"][i]
    T, P_ = S.get("T") if isinstance(S.get("T"), dict) else {}, S.get("P") if isinstance(S.get("P"), dict) else {}
    tp = [p for p in T.get("pasos") or [] if isinstance(p, dict) and p.get("texto") and isinstance(p.get("start"), (int, float))]
    if tp:
        return [(round(o + p["start"], 3), str(p["texto"])) for p in tp]
    ev = [x["t"] for x in S.get("eventos") or [] if x.get("tipo") == "paso" and isinstance(x.get("t"), (int, float))]
    return [(round(o + t, 3), str(p.get("texto") if isinstance(p, dict) else p)) for t, p in zip(ev, P_.get("pasos") or []) if p]


def hoja_v(ctx, mesas):
    es, offs = ctx["es"], ctx["offs"]
    L = ["# Hoja de golpes\n", "Cada fila es una oración de la voz y lo que entra en pantalla con ella.\n",
         "| Tiempo | Arriba | La voz dice | Entra en pantalla |", "|---|---|---|---|"]
    fs = foto_sangre(ctx)
    if fs and mesas and mesas[0]["clase"] == "mesa":   # m225: el cuadro 0 a sangre
        L.append("| %s | | (cuadro 0) | **Portada A** (foto a sangre) %s hasta %s; se encoge hasta su sitio en la mesa |" % (VD_mmss(0), fs, VD_mmss(corte_sangre(mesas[0]))))
    for M in mesas:
        tit = "; ".join(t for _, t in titulos_de(ctx, M))
        if M["clase"] == "cierre":
            L.append("| %s | %s | (cierre) | Conclusiones, frase final, «Sígueme en» y el mensaje para anunciarse |" % (VD_mmss(M["ini"]), tit))
            continue
        if M["clase"] == AN.TIPO:
            A_ = ctx["es"][M["idx"][0]].get("anuncio") or {}
            L.append("| %s | | (anuncio) | Pausa de anuncio de %.0f s: %s, plantilla %s |" % (VD_mmss(M["ini"]), M["fin"] - M["ini"], A_.get("nombre") or "sin anunciante", A_.get("plantilla")))
            continue
        ev = eventos_de(ctx, M)
        pasos = pasos_tablero(ctx, M) if M["clase"] == "tablero" else []
        for i in M["idx"]:
            for sg in segmentos(es[i]):
                if not (sg.get("texto") or "").strip():
                    continue
                a_, b = offs[i] + sg["t"], offs[i] + sg["hasta"]
                gs = [g for g in M["golpes"] if a_ - 0.6 <= g["_t"] < b]
                txt = "; ".join("**%s**: %s" % ("chip de acto" if g.get("_acto") else g["tipo"], resumen_golpe(g)) for g in gs)
                # m323: lo que una pieza compuesta hace después de entrar, con su `dice` (cada barra que crece, cada nodo, cada elemento)
                subs = [x for g in M["golpes"] for x in partes_golpe(ctx, g) if a_ - 0.6 <= x[0] < b and x[0] > g["_t"] + 0.2]
                txt = "; ".join(x for x in [txt] + [y for _, y in subs] if x)
                # m334: el rótulo de cada paso del tablero en la fila de su palabra (antes: «un paso de la animación ya hecha»)
                ps = [y for t_, y in pasos if a_ - 0.6 <= t_ < b]
                if ps:
                    txt = "; ".join(x for x in [txt, "la animación (%s): %s" % (es[i]["tipo"], " · ".join(ps))] if x)
                if not txt:
                    dentro = [e for e in ev if a_ - 0.6 <= e[0] < b]
                    txt = "un paso de la animación ya hecha (%s)" % es[i]["tipo"] if any(e[1] == "tablero" for e in dentro) else \
                        "" if any(e[1] == "maqueta" for e in dentro) else "sigue el subrayado o la lista de la pieza anterior" if dentro else ""
                txt = "; ".join(x for x in (txt, MS.resumen_maqueta(ctx, M, a_ - 0.6, b)) if x) or "—"
                L.append("| %s | %s | %s | %s |" % (VD_mmss(a_), tit, sg["texto"].replace("|", "/"), txt))
                tit = ""
    return "\n".join(L) + "\n"


MV20_SIN_TEXTO = ("foto", "id", "url", "archivo", "mapa", "depto", "tipo", "retrato", "pagina", "maqueta")


def vetados_plano(trabajo, P):
    """MV20 (2026-11-16, Pinulito): ninguna pieza del plano escribe en pantalla un nombre que la verificación descartó
    (historia.nombres_vetados: el pin «Santa Catarina Pinula» entró así). El pie de una foto de Commons u oficial que
    repite lo que la foto muestra no cuenta. Solo corre si el TRABAJO tiene historia.json (/historia, /serie)."""
    ruta = os.path.join(trabajo, "historia.json")
    if not os.path.exists(ruta):
        return []
    import historia as HI   # noqa: E402  (historia importa video: aquí, no arriba)
    H = leer(ruta)
    vet = HI.nombres_vetados(H)
    if not vet:
        return []
    fotos = H.get("fotos") or {}
    f = []
    for k, M in enumerate(P.get("mesas") or [], 1):
        for j, g in enumerate(M.get("golpes") or [], 1):
            fo = fotos.get(g.get("foto")) or {}
            libre = VD._plano("%s %s" % (fo.get("lugar") or "", fo.get("descripcion") or "")) if fo.get("origen") in ("commons", "oficial") else ""

            def textos(x):
                if isinstance(x, str):
                    yield x
                elif isinstance(x, dict):
                    for kk, v in x.items():
                        if kk not in MV20_SIN_TEXTO:
                            yield from textos(v)
                elif isinstance(x, list):
                    for v in x:
                        yield from textos(v)
            p = VD._plano(" ".join(textos(g)))
            for n, motivo in vet.items():
                if HI._contiene(p, n) and not (libre and HI._contiene(libre, n) and not HI._contiene(VD._plano(str(g.get("rotulo") or "")), n)):
                    f.append("MV20 mesa %d golpe %d (%s): escribe «%s», que la verificación descartó (%s): quítalo de la pieza"
                             % (k, j, g.get("tipo"), n, motivo))
    return f


def sensibles_plano(trabajo, P):
    """NX6 sobre el plano de una noticia express (el TRABAJO tiene evento.json): lo que una pieza escribe en pantalla también
    se afirma: nadie es culpable sin sentencia firme, sin detalle morboso y sin el nombre de un menor ni de una víctima sin
    identidad dada por la autoridad (express.sensibles). El titular real de un recorte no se reescribe: si falla, va otra pieza."""
    if not os.path.exists(os.path.join(trabajo, "evento.json")):
        return []
    import express as NX   # noqa: E402

    def textos(x):
        if isinstance(x, str):
            yield x
        elif isinstance(x, dict):
            for kk, v in x.items():
                if kk not in MV20_SIN_TEXTO:
                    yield from textos(v)
        elif isinstance(x, list):
            for v in x:
                yield from textos(v)
    ts = [("mesa %d golpe %d (%s)" % (k, j, g.get("tipo")), " ".join(textos(g)), None)
          for k, M in enumerate(P.get("mesas") or [], 1) for j, g in enumerate(M.get("golpes") or [], 1)]
    ts += [("mesa %d · título" % k, M.get("titulo"), None) for k, M in enumerate(P.get("mesas") or [], 1) if M.get("titulo")]
    return NX.sensibles(trabajo, ts)


def cmd_plano(a):
    trabajo = os.path.abspath(a.trabajo)
    ctx = contexto_v(trabajo)
    fp = os.path.join(trabajo, "plano.json")
    if getattr(a, "auto", False) and (a.borrador or not os.path.exists(fp)):   # el borrador de partida, siempre al día
        escribir(os.path.join(trabajo, "plano.borrador.json"), borrador_v(ctx))
        if not a.borrador and not ctx["Y"].get("fixture"):
            return falla("falta la fase Plano: %s no tiene plano.json. Lanza el Workflow «plano» (video-realizador) o escríbelo desde el borrador "
                         "(%s; `video.py plano %s --digesto`): el borrador solo no se publica" % (rel(trabajo), rel(os.path.join(trabajo, "plano.borrador.json")), rel(trabajo)))
    if a.borrador or (getattr(a, "auto", False) and not os.path.exists(fp)):
        shutil.copy(os.path.join(trabajo, "plano.borrador.json"), fp)
    if not os.path.exists(fp):
        return falla("no hay plano.json en %s (video_hf.py borrador, o importar-plano)" % rel(trabajo))
    P = leer(fp)
    if getattr(a, "con", None):   # las mesas de un archivo reemplazan a las del plano que cubren sus escenas (la maqueta de prueba: una mesa con maqueta 3D)
        nuevas = leer(a.con)
        nuevas = nuevas.get("mesas") or [nuevas] if isinstance(nuevas, dict) else nuevas
        claves = {c for m in nuevas for c in m.get("escenas") or []}
        P["mesas"] = [m for m in P.get("mesas") or [] if not claves & set(m.get("escenas") or [])] + nuevas
        P["mesas"].sort(key=lambda m: min([ctx["por_clave"].get(c, 10 ** 6) for c in m.get("escenas") or []] or [10 ** 6]))
        escribir(fp, P)
    mesas, f0 = resolver_v(ctx, P)
    f, av, med = revisar_v(ctx, P, mesas, f0)
    f += vetados_plano(trabajo, P)
    f += sensibles_plano(trabajo, P)
    if a.hoja:
        open(os.path.join(trabajo, "plano.md"), "w", encoding="utf-8").write(hoja_v(ctx, mesas))
        print("hoja de golpes → %s" % rel(os.path.join(trabajo, "plano.md")))
    n = sum(len(M["golpes"]) for M in mesas)
    m = (med["capitulos"] or {}).get(1) or {"piezas": 0, "archivo_real": 0, "tipos": []}
    print("plano: %d mesas · %d piezas en %s (una cada %.1f s) · %d de %d oraciones con pieza nueva · %d de archivo real (%.0f %%) · %s" % (
        len(mesas), n, VD_mmss(ctx["total"]), ctx["total"] / max(1, n), med["con_pieza_nueva"], med["oraciones"], m["archivo_real"],
        100 * m["archivo_real"] / max(1, m["piezas"]), ", ".join(m["tipos"])))
    if med.get("maquetas"):
        print("  maquetas 3D: %s" % ", ".join("%s (%s, %.1f s)" % (M["id"], M["maqueta"].get("estilo"), M["fin"] - M["ini"]) for M in mesas if M["clase"] == "maqueta"))
    for x in av:
        print("AVISO", x)
    fix = bool(ctx["Y"].get("fixture"))
    for x in f:
        print("AVISO (maqueta)" if fix else "FALLA", x)
    ok = not f or fix
    print("RETORNO " + json.dumps({"archivo": rel(fp), "gate": "ok" if ok else "falla", "fallas": f[:40], "piezas": n, "archivo_real": m["archivo_real"]}, ensure_ascii=False))
    return 0 if ok or not a.check else 1


# ---------- piloto: rehacer en mesa una pieza ya producida, con su misma voz ----------
def cmd_piloto(a):
    src, dst = os.path.abspath(a.origen), os.path.abspath(a.trabajo)
    if not os.path.exists(os.path.join(src, "escenas.json")):
        return falla("%s no es un TRABAJO con escenas.json" % rel(src))
    prohibidas = [os.path.join(RAIZ, d) for d in ("series", "historias", "hilos", "datos", "explicaciones", "congreso", "noticias", "semanas")]
    if dst == src or any(dst.startswith(p + os.sep) for p in prohibidas) or dst.startswith(src + os.sep):
        return falla("el piloto va en una carpeta aparte de sesiones/ (nunca sobre el original ni dentro de un entregable)")
    os.makedirs(dst, exist_ok=True)
    for f in ("escenas.json", "guion.json", "locucion.json", "encuadre.json", "historia.json", "video.json", "paginas.json"):
        if os.path.exists(os.path.join(src, f)):
            shutil.copy2(os.path.join(src, f), os.path.join(dst, f))
    for d_ in ("fotos", "base"):
        if os.path.isdir(os.path.join(src, d_)):
            shutil.copytree(os.path.join(src, d_), os.path.join(dst, d_), dirs_exist_ok=True)
    os.makedirs(os.path.join(dst, "audio"), exist_ok=True)
    for f in glob.glob(os.path.join(src, "audio", "voz_*_r.mp3")):
        enlazar(f, os.path.join(dst, "audio", os.path.basename(f)))
    st = leer(os.path.join(dst, "video.json"))
    st.update(realizacion="mesa", piloto_de=rel(src), hilo=rel(os.path.join(dst, "base")))
    if a.fixture:
        st["fixture"] = True   # la maqueta: los gates avisan en vez de fallar (su plano es el borrador)
    escribir(os.path.join(dst, "video.json"), st)
    print("piloto: %s → %s (misma voz; el original no se toca)" % (rel(src), rel(dst)))
    return 0


def cmd_importar(a):
    """Trae del plano del 16:9 (sesión de /youtube-long) los golpes de una parte: «Pk.eN» → «eN», sin `x`, `y` ni `w`;
    las fotos y las páginas que esos golpes usan se copian al TRABAJO."""
    trabajo, yt = os.path.abspath(a.trabajo), os.path.abspath(a.de)
    ctx = contexto_v(trabajo)
    P = leer(os.path.join(yt, "plano.json"))
    pre = "P%d." % a.parte
    PGy = leer(os.path.join(yt, "paginas.json")) if os.path.exists(os.path.join(yt, "paginas.json")) else {}
    fpg = os.path.join(trabajo, "paginas.json")
    PG = leer(fpg) if os.path.exists(fpg) else {}
    mesas, fotos = [], 0
    for M in P.get("mesas") or []:
        claves = [c[len(pre):] for c in M.get("escenas") or [] if c.startswith(pre)]
        claves = [c for c in claves if c in ctx["por_clave"]]
        if not claves:
            continue
        if any(ctx["es"][ctx["por_clave"][c]]["tipo"] in TABLEROS_V for c in claves):
            mesas += [{"escenas": [c], "golpes": []} for c in claves if ctx["es"][ctx["por_clave"][c]]["tipo"] in TABLEROS_V]
            continue
        gs = []
        for g in M.get("golpes") or []:
            esc_ = g.get("escena") or (M["escenas"][0] if M.get("escenas") else "")
            if not esc_.startswith(pre) or esc_[len(pre):] not in claves:
                continue
            g = {k: v for k, v in g.items() if k not in ("x", "y", "w", "giro")}
            g["escena"] = esc_[len(pre):]
            if g.get("foto"):
                for ext in (".json", ".jpg", ".png", ".jpeg", ".webp"):
                    s = os.path.join(yt, "fotos", g["foto"] + ext)
                    if os.path.exists(s) and not os.path.exists(os.path.join(trabajo, "fotos", g["foto"] + ext)):
                        shutil.copy2(s, os.path.join(trabajo, "fotos", g["foto"] + ext))
                        fotos += ext != ".json"
            if g.get("pagina") and g["pagina"] in PGy and g["pagina"] not in PG:
                PG[g["pagina"]] = PGy[g["pagina"]]
                arch = PGy[g["pagina"]].get("archivo")
                if arch and os.path.exists(os.path.join(yt, arch)):
                    os.makedirs(os.path.dirname(os.path.join(trabajo, arch)), exist_ok=True)
                    shutil.copy2(os.path.join(yt, arch), os.path.join(trabajo, arch))
            gs.append(g)
        mesa = {"escenas": claves, "golpes": gs}
        if isinstance(M.get("maqueta"), dict) and len(claves) == len(M.get("escenas") or []):   # la maqueta 3D de la mesa viaja entera (el clip se rehace en el lienzo vertical)
            mesa["maqueta"] = json.loads(json.dumps(M["maqueta"]))
            for grupo in ("camara", "eventos", "marcas"):
                for x in mesa["maqueta"].get(grupo) or []:
                    if isinstance(x, dict) and str(x.get("escena") or "").startswith(pre):
                        x["escena"] = x["escena"][len(pre):]
        mesas.append(mesa)
    if PG:
        escribir(fpg, PG)
    escribir(os.path.join(trabajo, "plano.json"), {"version": 1, "mesas": mesas})
    print("importar-plano: %d mesas · %d golpes · %d fotos copiadas → %s" % (len(mesas), sum(len(m["golpes"]) for m in mesas), fotos, rel(os.path.join(trabajo, "plano.json"))))
    return 0


# ---------- tableros, revisión, audio, render, montaje ----------
def alto_contenido(clip):
    """Hasta dónde llega lo dibujado en un clip de tablero (px de su alto, 1040): la última fila que se aparta del fondo en
    tres cuadros (30 %, 60 % y el final). Sirve para el marco, no es un gate: una tarjeta corta no deja medio marco vacío."""
    W, H = 190, 208
    try:
        dur = VD.ffprobe_dur(clip)
    except Exception:
        return None
    hasta = 0
    for f in (0.3, 0.6, 0.97):
        b = subprocess.run(["ffmpeg", "-loglevel", "error", "-ss", "%.2f" % (dur * f), "-i", clip, "-frames:v", "1", "-vf", "scale=%d:%d,format=gray" % (W, H),
                            "-f", "rawvideo", "-"], capture_output=True).stdout
        if len(b) < W * H:
            continue
        fondo = sorted(b)[len(b) // 2]
        filas = [r for r in range(H) if sum(1 for c in range(W) if abs(b[r * W + c] - fondo) > 22) > 3]
        if filas:
            hasta = max(hasta, filas[-1] + 1)
    return int(round(hasta * TABLERO_LADOS[1] / float(H))) if hasta else None


def cmd_tableros(a):
    import youtube as YT
    trabajo = os.path.abspath(a.trabajo)
    st = VD.estado(trabajo)
    ns = argparse.Namespace(trabajo=trabajo, fps=a.fps, paralelo=None, solo=None, todo=a.todo, fuera=TABLERO_FUERA_V, tipos=TABLEROS_V, recorte=TABLERO_RECORTE_V,
                            formato_grabar=("tablero", "clips_limpios"), hilo_dir=VD.tarjetas_dir(trabajo, st) or os.path.join(trabajo, "base"), huella="v2|" + TABLERO_RECORTE_V + "|")
    rc = YT.cmd_grabar(ns)
    if rc:
        return rc
    for c in sorted(glob.glob(os.path.join(trabajo, "clips_tablero", "e*.mp4"))):
        fa = c[:-4] + ".alto.json"
        if not os.path.exists(fa) or os.path.getmtime(fa) < os.path.getmtime(c):
            h = alto_contenido(c)
            if h:
                escribir(fa, {"alto": h, "de": TABLERO_LADOS[1]})
    # y los otros clips que la mesa aloja: las maquetas 3D (`tableros --todo` rehace los tableros, no las maquetas: `maquetas --todo`)
    return cmd_maquetas(argparse.Namespace(trabajo=trabajo, fps=a.fps, todo=False))


def cmd_maquetas(a):
    """Las mesas con maqueta 3D del plano → clips_maqueta/<mesa>.mp4 (950×1040, un clip para 9:16 y 4:5), con caché por huella.
    MESA_RENDER=0: dobles sin render."""
    trabajo = os.path.abspath(a.trabajo)
    fp = os.path.join(trabajo, "plano.json")
    if not os.path.exists(fp):
        return 0   # sin plano no hay maquetas (el paso «plano» ya avisa)
    ctx = contexto_v(trabajo)
    mesas, _ = resolver_v(ctx, leer(fp))
    return MS.grabar_maquetas(ctx, mesas, fps=a.fps, todo=getattr(a, "todo", False))


def total_de(trabajo, fmt):
    """La duración del video de un formato ya proyectado (el plano más el bucle del final), o None."""
    f = os.path.join(trabajo, "hf", FORMATOS[fmt]["id"], "duracion.json")
    return leer(f)["total_s"] if os.path.exists(f) else None


def cmd_revisar(a):
    """hyperframes check y una hoja de contacto: cada mesa justo antes de cada repliegue y antes de barrerse (cuando más tiene)."""
    trabajo = os.path.abspath(a.trabajo)
    Fz = FORMATOS[a.formato]
    P = os.path.join(trabajo, "hf", Fz["id"])
    if not os.path.exists(os.path.join(P, "index.html")):
        return falla("falta el proyecto: video_hf.py proyecto %s --formato %s" % (rel(trabajo), a.formato))
    r = hf(P, "check", "--json")
    try:
        d = json.loads(r.stdout[r.stdout.index("{"):])
    except ValueError:
        return falla("hyperframes check no respondió: %s" % (r.stderr or r.stdout)[-300:])
    err = [x for k in ("lint", "runtime", "layout", "motion", "contrast", "craft", "audio") for x in (d.get(k) or {}).get("findings") or [] if x.get("severity") == "error"]
    adv = [x for k in ("lint", "runtime", "layout", "motion", "contrast", "craft") for x in (d.get(k) or {}).get("findings") or [] if x.get("severity") == "warning"]
    for x in err:
        print("FALLA %s %s" % (x.get("code"), (x.get("message") or "")[:200]))
    cuenta = {}
    for x in adv:
        cuenta[x.get("code")] = cuenta.get(x.get("code"), 0) + 1
    ts = []
    for m in leer(os.path.join(P, "mesas.json")):
        ts += [t - 0.12 for t in m["repliegues"] if t - 0.12 > m["ini"] + 0.3] + [max(m["ini"] + 0.2, m["fin"] - 0.6)]
    ts = sorted(set(round(t, 2) for t in ts))
    os.makedirs(os.path.join(trabajo, "revision"), exist_ok=True)
    hojas = []
    for k in range(0, len(ts), 18):
        s = hf(P, "snapshot", "--at", ",".join("%.2f" % t for t in ts[k:k + 18]))
        for h in re.findall(r"(\S+contact-sheet[^\s]*\.jpg)", s.stdout):
            dst = os.path.join(trabajo, "revision", "mesa_%s_%d.jpg" % (Fz["id"], len(hojas) + 1))
            shutil.copy(h, dst)
            hojas.append(dst)
    print("revisar %s: check %s · avisos %s · %d cuadros en %d hoja(s): %s" % (a.formato, "ok" if d.get("ok") and not err else "CON ERRORES", cuenta or "ninguno",
                                                                             len(ts), len(hojas), ", ".join(rel(h) for h in hojas)))
    return 1 if err or not d.get("ok") else 0


def cmd_portada(a):
    """La portada limpia (salida/portada.png): el cuadro del gancho con su golpe de arriba, sin subtítulos ni barra, justo
    antes del primer repliegue (cuando la primera mesa tiene más piezas)."""
    trabajo = os.path.abspath(a.trabajo)
    if armar(trabajo, "9:16", portada=True):
        return 1
    P = os.path.join(trabajo, "hf", "portada")
    m = leer(os.path.join(P, "mesas.json"))[0]
    t = round(min([x - 0.15 for x in m["repliegues"] if x - 0.15 > 0.3] + [m["fin"] - 0.6]), 2)
    sg = leer(os.path.join(P, "sangre.json")) if os.path.exists(os.path.join(P, "sangre.json")) else {}
    if sg.get("corte"):   # Portada A: la portada es el cuadro 0 a sangre, antes de que baje a la mesa
        t = round(max(0.3, min(t, ((sg.get("transicion") or {}).get("tA") or sg["corte"]) - 0.2)), 2)
    tmp = os.path.join(P, "cuadros")
    shutil.rmtree(tmp, ignore_errors=True)
    r = hf(P, "snapshot", "--at", "%.2f" % t, "--no-end", "--keep", "-o", "cuadros")
    pngs = sorted(glob.glob(os.path.join(tmp, "*.png")))
    if not pngs:
        return falla("la portada no se dibujó: %s" % (r.stderr or r.stdout)[-300:])
    os.makedirs(os.path.join(trabajo, "salida"), exist_ok=True)
    shutil.copy(pngs[0], os.path.join(trabajo, "salida", "portada.png"))
    print("portada: el cuadro del gancho a los %.2f s → %s" % (t, rel(os.path.join(trabajo, "salida", "portada.png"))))
    return 0


def cmd_contacto(a):
    """La hoja de contacto del video ya montado (revision/contacto[_4x5].png): cada mesa cuando más piezas tiene."""
    trabajo = os.path.abspath(a.trabajo)
    Fz = FORMATOS[a.formato]
    video = os.path.join(trabajo, "salida", Fz["salida"])
    fm = os.path.join(trabajo, "hf", Fz["id"], "mesas.json")
    if not os.path.exists(video) or not os.path.exists(fm):
        return falla("falta %s o su proyecto: graba y monta --formato %s primero" % (rel(video), a.formato))
    ts = []
    for m in leer(fm):
        if m["id"] != "mb":
            ts += [t - 0.12 for t in m["repliegues"] if t - 0.12 > m["ini"] + 0.3] + [max(m["ini"] + 0.2, m["fin"] - 0.6)]
    ts = sorted(set(round(t, 2) for t in ts))
    paso = max(1, -(-len(ts) // 30))
    ts = ts[::paso]
    rev = os.path.join(trabajo, "revision")
    tmp = os.path.join(rev, "_contacto")
    shutil.rmtree(tmp, ignore_errors=True)
    os.makedirs(tmp)
    alto = 480 if a.formato == "9:16" else 338
    for k, t in enumerate(ts):
        VD.ff("-ss", "%.2f" % t, "-i", video, "-frames:v", "1", "-vf", "scale=-2:%d" % alto, os.path.join(tmp, "%03d.png" % k))
    cols = 6
    out = os.path.join(rev, "contacto%s.png" % ("" if a.formato == "9:16" else "_4x5"))
    VD.ff("-framerate", "1", "-i", os.path.join(tmp, "%03d.png"), "-vf", "tile=%dx%d:margin=6:padding=6" % (cols, -(-len(ts) // cols)), "-frames:v", "1", out)
    shutil.rmtree(tmp, ignore_errors=True)
    print("contacto %s: %d cuadros → %s" % (a.formato, len(ts), rel(out)))
    return 0


def cmd_audio(a):
    import youtube as YT
    trabajo = os.path.abspath(a.trabajo)
    ctx = contexto_v(trabajo)
    fe = os.path.join(trabajo, "hf", "efectos.json")
    if not os.path.exists(fe):
        return falla("falta hf/efectos.json: video_hf.py proyecto primero")
    E, offs = ctx["E"], ctx["offs"]
    D = total_de(trabajo, "9:16") or ctx["total"]   # con el bucle del final
    segs = os.path.join(trabajo, "segs_mesa")
    os.makedirs(segs, exist_ok=True)
    os.makedirs(os.path.join(trabajo, "salida"), exist_ok=True)
    voz = YT.mezclar_voz(trabajo, E, offs, D, segs)
    fondo, pistas = YT.musica_por_capitulo(ctx["Y"], [{"t": 0.0}], D, segs)
    final, mf, n = YT.pista_final(voz, fondo, leer(fe), D, segs)
    YT.srt(E, offs, os.path.join(trabajo, "salida", "subtitulos.srt"))
    print("audio %s · %.1f LUFS · %.1f dBTP · %d efectos · música %s → %s" % (VD_mmss(D), mf["input_i"], mf["input_tp"], n, pistas[0], rel(final)))
    return 0


# ---------- el doble sin render (MESA_RENDER=0), por formato ----------
# Una maqueta no renderiza con HyperFrames: su «render» es un doble en negro de la duración exacta. Eso se anota POR FORMATO
# (un 4:5 de doble no queda limpio porque el 9:16 se haya vuelto a grabar de verdad):
#   hf/<formato>/render/.doble           el sello viaja con el render: lo pone el doble y lo quita un render de verdad
#   salida/.maqueta_sin_render.<formato> el video montado de ese formato viene de un doble: la pone el doble y la pone o la
#                                        quita `montar`, según el sello del render que monta
#   salida/.maqueta_sin_render           la general (VD.MESA_SIN_RENDER), la que leen los `entregar`: existe mientras
#                                        ALGÚN formato esté marcado
def sello_doble(trabajo, fid):
    return os.path.join(trabajo, "hf", fid, "render", ".doble")


def marca_doble(trabajo, fid=None):
    """La marca de salida/: la de un formato («9x16», «4x5») o, sin `fid`, la general que leen los `entregar`."""
    return os.path.join(trabajo, "salida", VD.MESA_SIN_RENDER + ("." + fid if fid else ""))


def dobles_sin_render(trabajo):
    """Los formatos cuyo video montado viene de un doble → ["9x16", "4x5"] (vacío: se puede entregar)."""
    return [Fz["id"] for Fz in FORMATOS.values() if os.path.exists(marca_doble(trabajo, Fz["id"]))]


def repartir_marca_vieja(trabajo):
    """Una marca general sin marcas por formato es de antes de que existieran y no dice de qué formato era: vale para todo
    formato que ya tenga render o video montado (cada uno queda con su sello y su marca hasta que se grabe de verdad)."""
    if dobles_sin_render(trabajo) or not os.path.exists(marca_doble(trabajo)):
        return
    for Fz in FORMATOS.values():
        r = os.path.join(trabajo, "hf", Fz["id"], "render")
        if os.path.exists(os.path.join(r, "video.mp4")) or os.path.exists(os.path.join(trabajo, "salida", Fz["salida"])):
            if os.path.isdir(r):
                open(sello_doble(trabajo, Fz["id"]), "w").write("MESA_RENDER=0 (marca general anterior a las marcas por formato)\n")
            open(marca_doble(trabajo, Fz["id"]), "w").write("MESA_RENDER=0 (marca general anterior a las marcas por formato)\n")


def marcar_doble(trabajo, fid, doble):
    """Anota si el video del formato `fid` viene de un doble (o ya no) y deja al día la marca general, que existe mientras
    algún formato siga marcado. → los formatos marcados."""
    os.makedirs(os.path.join(trabajo, "salida"), exist_ok=True)
    repartir_marca_vieja(trabajo)
    m = marca_doble(trabajo, fid)
    if doble:
        open(m, "w").write("MESA_RENDER=0\n")
    elif os.path.exists(m):
        os.remove(m)
    quedan, general = dobles_sin_render(trabajo), marca_doble(trabajo)
    if quedan:
        open(general, "w").write("MESA_RENDER=0\n%s\n" % " ".join(quedan))
    elif os.path.exists(general):
        os.remove(general)
    return quedan


def cmd_render(a):
    trabajo = os.path.abspath(a.trabajo)
    Fz = FORMATOS[a.formato]
    P = os.path.join(trabajo, "hf", Fz["id"])
    if not os.path.exists(os.path.join(P, "index.html")):
        return falla("falta el proyecto: video_hf.py proyecto %s --formato %s" % (rel(trabajo), a.formato))
    os.makedirs(os.path.join(P, "render"), exist_ok=True)
    out = os.path.join(P, "render", "video.mp4")
    D = total_de(trabajo, a.formato) or contexto_v(trabajo)["total"]
    sello = sello_doble(trabajo, Fz["id"])
    if os.environ.get("MESA_RENDER") == "0":   # las maquetas: un doble de la duración exacta, sin HyperFrames (el proyecto ya pasó su check)
        VD.ff("-f", "lavfi", "-i", "color=c=0x14100d:s=%dx%d:r=%d:d=%.4f" % (Fz["w"], Fz["h"], FPS, D), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-an", out)
        open(sello, "w").write("MESA_RENDER=0\n")
        marcar_doble(trabajo, Fz["id"], True)
        print("render %s: doble sin render de %.2f s (MESA_RENDER=0; no se puede entregar) → %s" % (a.formato, D, rel(out)))
        return 0
    registro = os.path.join(P, "render", "render.log")
    limite = MS.limite_render(D)   # SIEMPRE un proceso (con varios el video tiembla) y con un límite proporcional a la duración
    por_tramos = getattr(a, "por_tramos", False) or os.environ.get("MESA_TRAMOS") == "1"
    if por_tramos:
        # piloto (m216, parte A): el mismo proyecto por tramos con caché (scripts/mesa_tramos.py); cada tramo, con el render de
        # siempre, un proceso y en fila. Deja el mismo render/video.mp4. Sin la bandera, el camino es el de abajo, sin cambios
        import mesa_tramos as MT
        rc = MT.render_proyecto(P, a.calidad)
        if rc == MT.NO_SE_PARTE:
            por_tramos = False   # un proyecto que no se sabe partir: el render de siempre, entero
        elif rc or not os.path.exists(out):
            return falla("el render por tramos falló (hyperframes %s; %s)" % (HF_VERSION, rel(os.path.join(P, "render", "tramos"))))
    if not por_tramos:
        rc, vencido = MS.render_hf(P, ["--quality", a.calidad, "--workers", "1", "-o", "render/video.mp4"], limite, registro)
        if vencido:
            return falla(MS.texto_limite("el render %s" % a.formato, limite, D, registro))
        if rc or not os.path.exists(out):
            return falla("el render falló (hyperframes %s; %s)" % (HF_VERSION, rel(registro)))
    repartir_marca_vieja(trabajo)   # una marca general de antes de las marcas por formato: se reparte ANTES de quitar el sello de este
    if os.path.exists(sello):
        os.remove(sello)             # este render ya es de verdad; la marca de salida/ la quita `montar` cuando lo monte
    d = VD.ffprobe_dur(out)
    print("render %s: %s (%.2f s; el plano dice %.2f s) → %s" % (a.formato, VD_mmss(d), d, D, rel(out)))
    if abs(d - D) > 2.0 / FPS + 0.05:
        return falla("la duración del video (%.2f s) no es la del plano (%.2f s)" % (d, D))
    return 0


def cmd_montar(a):
    trabajo = os.path.abspath(a.trabajo)
    Fz = FORMATOS[a.formato]
    video_solo = os.path.join(trabajo, "hf", Fz["id"], "render", "video.mp4")
    final = os.path.join(trabajo, "segs_mesa", "mezcla_final.wav")
    for f, como in ((video_solo, "render"), (final, "audio")):
        if not os.path.exists(f):
            return falla("falta %s: video_hf.py %s" % (rel(f), como))
    dv, da = VD.ffprobe_dur(video_solo), VD.ffprobe_dur(final)
    if abs(dv - da) > 0.35:
        return falla("el video dura %.2f s y el audio %.2f s: vuelve a correr proyecto, render y audio sobre el mismo plano" % (dv, da))
    os.makedirs(os.path.join(trabajo, "salida"), exist_ok=True)
    video = os.path.join(trabajo, "salida", Fz["salida"])
    VD.ff("-i", video_solo, "-i", final, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest", "-movflags", "+faststart", video)
    mf = VD.medir(video)
    pr = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,width,height", "-of", "json", video], capture_output=True, text=True).stdout)["streams"]
    v = next((s_ for s_ in pr if s_["codec_type"] == "video"), {})
    fallas = []
    if (v.get("width"), v.get("height")) != (Fz["w"], Fz["h"]):
        fallas.append("V8 tamaño %sx%s (se espera %d×%d)" % (v.get("width"), v.get("height"), Fz["w"], Fz["h"]))
    if abs(mf["input_i"] - VD.LUFS) > VD.LUFS_TOL or mf["input_tp"] > VD.TP_MAX:
        fallas.append("V8 sonoridad %.1f LUFS / %.1f dBTP (se espera %.0f ±%.1f, ≤ %.0f)" % (mf["input_i"], mf["input_tp"], VD.LUFS, VD.LUFS_TOL, VD.TP_MAX))
    print("video %s %s · %.1f LUFS · %.1f dBTP → %s" % (a.formato, VD_mmss(VD.ffprobe_dur(video)), mf["input_i"], mf["input_tp"], rel(video)))
    # el video montado es de verdad solo si su render lo es: la marca del formato sigue al sello del render (la general, a todas)
    dobles = marcar_doble(trabajo, Fz["id"], os.path.exists(sello_doble(trabajo, Fz["id"])))
    if dobles:
        print("  doble sin render (MESA_RENDER=0) en %s: no se puede entregar hasta grabar y montar de verdad %s"
              % (", ".join(dobles), "ese formato" if len(dobles) == 1 else "esos formatos"))
    for x in fallas:
        print("FALLA", x)
    return 1 if fallas else 0


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    sub = ap.add_subparsers(dest="cmd")
    q = sub.add_parser("piloto")
    q.add_argument("origen")
    q.add_argument("--trabajo", required=True)
    q.add_argument("--fixture", action="store_true", help="marca la copia como maqueta")
    q.set_defaults(fn=cmd_piloto)
    q = sub.add_parser("importar-plano")
    q.add_argument("trabajo")
    q.add_argument("--de", required=True, help="la sesión de /youtube-long con plano.json")
    q.add_argument("--parte", type=int, required=True)
    q.set_defaults(fn=cmd_importar)
    q = sub.add_parser("borrador")
    q.add_argument("trabajo")
    q.set_defaults(fn=cmd_borrador)
    q = sub.add_parser("plano")
    q.add_argument("trabajo")
    q.add_argument("--check", action="store_true")
    q.add_argument("--hoja", action="store_true")
    q.add_argument("--borrador", action="store_true", help="usa plano.borrador.json tal cual (la maqueta)")
    q.add_argument("--auto", action="store_true", help="arma el borrador; en una maqueta lo usa si falta plano.json, y en un trabajo real se detiene")
    q.add_argument("--con", metavar="MESAS.json", help="reemplaza en plano.json las mesas de esas escenas por las del archivo (las maquetas de prueba)")
    q.set_defaults(fn=cmd_plano)
    for nombre, fn in (("tableros", cmd_tableros), ("maquetas", cmd_maquetas)):
        q = sub.add_parser(nombre)
        q.add_argument("trabajo")
        q.add_argument("--fps", type=int, default=30)
        q.add_argument("--todo", action="store_true")
        q.set_defaults(fn=fn)
    q = sub.add_parser("portada")
    q.add_argument("trabajo")
    q.set_defaults(fn=cmd_portada)
    for nombre, fn in (("proyecto", cmd_proyecto), ("revisar", cmd_revisar), ("render", cmd_render), ("montar", cmd_montar), ("contacto", cmd_contacto)):
        q = sub.add_parser(nombre)
        q.add_argument("trabajo")
        q.add_argument("--formato", default="9:16", choices=tuple(FORMATOS))
        if nombre == "render":
            q.add_argument("--calidad", default=os.environ.get("MESA_CALIDAD", "looks"), choices=("draft", "looks", "delivery"))
            q.add_argument("--por-tramos", action="store_true", help="piloto (m216): render por tramos con caché, scripts/mesa_tramos.py (o MESA_TRAMOS=1)")
        q.set_defaults(fn=fn)
    q = sub.add_parser("audio")
    q.add_argument("trabajo")
    q.set_defaults(fn=cmd_audio)
    q = sub.add_parser("digesto")
    q.add_argument("trabajo")
    q.set_defaults(fn=cmd_digesto)
    a = ap.parse_args()
    if not a.cmd:
        ap.print_help()
        return 2
    return a.fn(a)


if __name__ == "__main__":
    sys.exit(main())
