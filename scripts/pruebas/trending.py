#!/usr/bin/env python3
"""Pruebas de scripts/trending.py (/trending) sin web ni Chrome: todo en una carpeta temporal (< 5 s).

Cubre: la lectura de los feeds guardados (Google Trends, Google Noticias y dos medios) con un feed caído que solo avisa;
el mismo hecho en tres dominios de dos grupos cuenta 2 grupos; «última hora» con ≤ 6 h; el horóscopo no entra; la
normalización de X («4.348 publicaciones», «259K») y de TikTok («Hace 5 h», «11-20»); el reloj (la mediana de lo
medido o el estimado, «mejor antes de» y «límite» con y sin pico, la línea ✓ △ ✗ y `tiempos`); `importar` con un repetido entre
frentes, un candidato de un solo medio (TR3), uno de fuera sin ángulo (TR4), uno ya producido (TR5 → «ya lo tienes»),
uno saturado (−10), una historia sin foto y un express viejo (TR6), el deporte sin ángulo de corrupción o político (TR7),
un express sin plantilla que pasa a
express_historia, uno sin razones (TR1), uno viejo sin señal (TR2) y una señal que no casa; el orden por puntuación;
`top`, `marcar`, `excluir` y `calibrar` con n < 3; el segundo día («sigue · día 2» y lo producido no vuelve); `--check`
con un registro malo; el expediente (`expediente --trabajo`, el bloque de los digestos, «en producción») y marcar sola
(`ligar_pieza` por sesión, por tema, ambigua y repetida; el enganche de memoria.py; `calibrar` con a tiempo); el pulso
(lo nuevo con su señal, lo que subió, un boletín suelto que no entra y una alerta que sí, las opciones de la mañana al día
y vencidas, `importar --pulso`); la señal más fiel (la cobertura sobre los titulares crudos por nombres propios, el
contexto de un término de una palabra, una cita que no está en la página, «ya lo tienes» desde las señales); lo que
viene (pico obligatorio y futuro, nunca express, su sección aparte y su reloj contra el pico); la clase de cada opción
(en tendencia · noticia, aún no tendencia · tema propio: una noticia no es una tendencia); la verificación real (hechos
agrupados por nombres propios, el respaldo en titulares y sus pistas en el expediente); las señales sin opción (con el
motivo de un explorador, o repesca), un término largo de Google y la fuerza de la demanda como desempate; y que nada toca
ideas/ ni memoria/ reales. Y medir de verdad: las búsquedas de TikTok por tema, lo que hay en TikTok sobre una opción, «a
tiempo» con la publicación real y la vida observada de una tendencia.

Uso: python3 scripts/pruebas/trending.py [--demo]   (--demo imprime el reporte de la maqueta: make trending-fixture)
Salida: 0 ok · 1 falla
"""
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import trending as TR  # noqa: E402

FALLAS, N = [], 0
AHORA = "2026-12-14T09:00"


def ok(cond, que):
    global N
    N += 1
    if not cond:
        FALLAS.append(que)
        print("FALLA  " + que)


def item(titulo, fecha, link="https://ejemplo.gt/nota", fuente=None):
    src = '<source url="https://%s">%s</source>' % fuente if fuente else ""
    return "<item><title><![CDATA[%s]]></title><link>%s</link><pubDate>%s</pubDate>%s</item>" % (titulo, link, fecha, src)


def rss(*items):
    return '<?xml version="1.0"?><rss version="2.0"><channel>%s</channel></rss>' % "".join(items)


def maqueta(base):
    feeds, mem = os.path.join(base, "feeds_guardados"), os.path.join(base, "memoria")
    os.makedirs(feeds)
    os.makedirs(mem)
    hoy, ayer, viejo = "Mon, 14 Dec 2026 %s -0600", "Sun, 13 Dec 2026 %s -0600", "Thu, 10 Dec 2026 10:00:00 -0600"
    with open(os.path.join(feeds, "google-trends.xml"), "w", encoding="utf-8") as fh:
        fh.write('<?xml version="1.0"?><rss xmlns:ht="https://trends.google.com/trending/rss"><channel>'
                 "<item><title>xelajú</title><ht:approx_traffic>500+</ht:approx_traffic><pubDate>%s</pubDate>"
                 "<ht:news_item><ht:news_item_title>Xelajú a la final</ht:news_item_title><ht:news_item_source>Prensa Libre</ht:news_item_source>"
                 "<ht:news_item_url>https://www.prensalibre.com/deportes/xelaju-final</ht:news_item_url></ht:news_item></item>"
                 "<item><title>rania de jordania</title><ht:approx_traffic>100+</ht:approx_traffic><pubDate>%s</pubDate></item>"
                 "</channel></rss>" % (hoy % "08:00:00", hoy % "07:00:00"))
    with open(os.path.join(feeds, "google-noticias.xml"), "w", encoding="utf-8") as fh:
        fh.write(rss(
            item("Xelajú MC elimina a Antigua y jugará la final del Apertura 2026 - Soy502", hoy % "07:30:00", "https://news.google.com/rss/articles/AAA", ("www.soy502.com", "Soy502")),
            item("Corte confirma la condena de Portillo por lavado de dinero - Guatevisión", ayer % "16:00:00", "https://news.google.com/rss/articles/BBB", ("www.guatevision.com", "Guatevisión")),
            item("Corte confirma condena contra Portillo por lavado de dinero - La Hora", ayer % "17:00:00", "https://news.google.com/rss/articles/CCC", ("lahora.gt", "La Hora")),
            item("Una nota vieja que ya no cuenta para nada - Soy502", viejo, "https://news.google.com/rss/articles/DDD", ("www.soy502.com", "Soy502"))))
    with open(os.path.join(feeds, "prensalibre.xml"), "w", encoding="utf-8") as fh:
        fh.write(rss(
            item("Xelajú MC elimina a Antigua GFC y jugará la final del Apertura 2026", hoy % "07:00:00", "https://www.prensalibre.com/deportes/xelaju-final"),
            item("Corte confirma la condena de Portillo por lavado de dinero", ayer % "15:00:00", "https://www.prensalibre.com/guatemala/justicia/portillo-condena"),
            item("Horóscopo de hoy lunes 14 de diciembre", hoy % "05:00:00", "https://www.prensalibre.com/vida/horoscopo-de-hoy"),
            item("Insivumeh advierte caída de ceniza del volcán de Fuego en Antigua Guatemala", ayer % "20:00:00", "https://www.prensalibre.com/guatemala/fuego-ceniza")))
    with open(os.path.join(feeds, "emisorasunidas.xml"), "w", encoding="utf-8") as fh:
        fh.write(rss(item("Xelajú MC jugará la final del Apertura 2026 tras eliminar a Antigua GFC", hoy % "06:30:00", "https://emisorasunidas.com/deportes/xelaju-final")))
    # memoria: una pieza que ya cubre el volcán, tres de mercados en 7 días (tema saturado) y las vistas de la del volcán
    v3 = [{"id": "2026-12-10-volcan-de-fuego-ceniza-antigua", "slug": "volcan-de-fuego-ceniza-antigua", "tema": "volcán de Fuego: la ceniza sobre Antigua",
           "fecha": "2026-12-10", "ruta": "videos3d/2026-12-10-volcan-de-fuego-ceniza-antigua", "estado": "listo"}]
    for i, (slug, tema) in enumerate((("mercado-central-zona-1", "el mercado central bajo la catedral"), ("mercado-la-terminal", "el mercado La Terminal por dentro"),
                                      ("mercado-de-san-martin", "el mercado de San Martín Jilotepeque"))):
        v3.append({"id": "2026-12-%02d-%s" % (11 + i, slug), "slug": slug, "tema": tema, "fecha": "2026-12-%02d" % (11 + i),
                   "ruta": "videos3d/2026-12-%02d-%s" % (11 + i, slug), "estado": "listo"})
    with open(os.path.join(mem, "videos3d.json"), "w", encoding="utf-8") as fh:
        json.dump({"videos3d": v3}, fh, ensure_ascii=False)
    with open(os.path.join(mem, "metricas.json"), "w", encoding="utf-8") as fh:
        json.dump({"publicaciones": [{"id": "tiktok-1", "plataforma": "tiktok", "fecha_pub": "2026-12-10T09:00",
                                      "pieza": {"flujo": "video3d", "id": "2026-12-10-volcan-de-fuego-ceniza-antigua", "slug": "volcan-de-fuego-ceniza-antigua"},
                                      "snapshots": [{"fecha": "2026-12-13", "views": 87000}]}]}, fh)
    # el reloj: cuatro historias medidas (la primera, con dos corridas: cuenta una vez) y un solo 3D (no alcanza: estimado)
    costos = [{"pieza": "2026-11-0%d-h%d" % (i, i), "flujo": "historia", "fecha": "2026-11-0%d" % i, "minutos_pieza": m, "minutos_activos": 30, "minutos_producir": 10}
              for i, m in ((1, 60), (2, 80), (3, 100), (4, 90))]
    costos.append({"pieza": "2026-11-01-h1", "flujo": "historia", "fecha": "2026-11-01", "minutos_pieza": 70, "minutos_activos": 5})
    costos.append({"pieza": "2026-12-10-volcan-de-fuego-ceniza-antigua", "flujo": "video3d", "fecha": "2026-12-10", "minutos_pieza": 200, "minutos_activos": 120,
                   "minutos_producir": 15, "entrega": "videos3d/2026-12-10-volcan-de-fuego-ceniza-antigua", "por_rol": {"video3d-director": {"minutos": 90}, "video-critico": {"minutos": 30}}})
    with open(os.path.join(mem, "costos.json"), "w", encoding="utf-8") as fh:
        json.dump({"costos": costos}, fh)
    return feeds, mem


def feeds_de_la_tarde(feeds, destino):
    """Los mismos feeds a las 15:00, con lo que pasó después de la corrida de las 09:00."""
    shutil.copytree(feeds, destino)
    hoy = "Mon, 14 Dec 2026 %s -0600"
    mas = {
        "prensalibre.xml": [item("Gobernación anuncia la salida de Mauricio Tapia, su viceministro más antiguo", hoy % "14:00:00", "https://www.prensalibre.com/politica/tapia-sale")],
        "emisorasunidas.xml": [item("Mauricio Tapia deja de ser viceministro de Gobernación: el ministerio anuncia su salida", hoy % "14:30:00", "https://emisorasunidas.com/politica/tapia-sale")],
        "google-noticias.xml": [
            item("Corte confirma la condena de Portillo por lavado de dinero y él apelará - Publinews", hoy % "12:00:00", "https://news.google.com/rss/articles/EEE", ("www.publinews.gt", "Publinews")),
            item("Ministerio de Desarrollo entrega víveres a familias de Uspantán - Gobierno de Guatemala", hoy % "13:00:00", "https://news.google.com/rss/articles/FFF", ("mides.gob.gt", "Gobierno de Guatemala")),
            item("Xelajú MC venderá desde mañana las entradas de la final del Apertura 2026 - La Hora", hoy % "13:30:00", "https://news.google.com/rss/articles/GGG", ("lahora.gt", "La Hora"))],
    }
    for nombre, items in mas.items():
        with open(os.path.join(destino, nombre), encoding="utf-8") as fh:
            xml = fh.read()
        with open(os.path.join(destino, nombre), "w", encoding="utf-8") as fh:
            fh.write(xml.replace("</channel>", "".join(items) + "</channel>"))
    with open(os.path.join(destino, "conred.xml"), "w", encoding="utf-8") as fh:
        fh.write(rss(item("CONRED declara alerta anaranjada por lluvias en Alta Verapaz", hoy % "13:45:00", "https://conred.gob.gt/alerta-anaranjada-alta-verapaz/")))
    with open(os.path.join(destino, "google-trends.xml"), encoding="utf-8") as fh:
        xml = fh.read()
    with open(os.path.join(destino, "google-trends.xml"), "w", encoding="utf-8") as fh:
        fh.write(xml.replace("</channel>", "<item><title>mauricio tapia</title><ht:approx_traffic>200+</ht:approx_traffic><pubDate>%s</pubDate></item></channel>" % (hoy % "14:40:00")))


def capturas(d):
    with open(os.path.join(d, "captura_x.json"), "w", encoding="utf-8") as fh:
        json.dump({"plataforma": "x", "tendencias": [
            {"pos": 1, "linea": "Tendencia en Guatemala", "nombre": "Xelajú", "extra": "4.348 publicaciones"},
            {"pos": 2, "linea": "Deportes · Tendencia", "nombre": "Chivas", "extra": "259K publicaciones"},
            {"pos": 3, "linea": "Tendencia en Guatemala", "nombre": "Portillo", "extra": ""},
            {"pos": 4, "linea": "Tendencia en Guatemala", "nombre": "Antigua", "extra": "4.639 publicaciones"}]}, fh, ensure_ascii=False)
    with open(os.path.join(d, "captura_tiktok.json"), "w", encoding="utf-8") as fh:
        json.dump({"plataforma": "tiktok", "videos": [
            {"likes": "6708", "texto": "Xelajú a la final del Apertura 2026: así celebró Quetzaltenango", "autor": "deportes502", "hace": "Hace 5 h", "consulta": "guatemala hoy"},
            {"likes": "8.3K", "texto": "Tráfico por compras navideñas en la ciudad", "autor": "noticias", "hace": "11-20", "consulta": "guatemala"},
            {"likes": "32", "texto": "En Guatemala desapareció hasta el terreno del hospital", "autor": "alguien", "hace": "Hace 1 h", "consulta": "guatemala hoy"}]}, fh, ensure_ascii=False)
    with open(os.path.join(d, "captura_seguidores.json"), "w", encoding="utf-8") as fh:
        json.dump({"plataforma": "tiktok_seguidores", "videos": [{"vistas": "8M", "likes": "611K", "texto": "Se infiltraban en iglesias"},
                                                                 {"vistas": "3.9M", "likes": "532K", "texto": "Quien entra en pánico pierde dos veces"}]}, fh, ensure_ascii=False)


def cand(cid, titulo, **kw):
    c = {"id": cid, "titulo": titulo, "frente": "calle", "que_pasa": "Lo que pasó, dicho en una frase completa y con su fecha.",
         "cuando": "2026-12-14T06:30", "de_guatemala": True, "senales": [],
         "fuentes": [{"medio": "Prensa Libre", "url": "https://www.prensalibre.com/n/%s" % cid, "fecha": "2026-12-14", "cita": "una cita literal de la nota"},
                     {"medio": "Emisoras Unidas", "url": "https://emisorasunidas.com/n/%s" % cid, "fecha": "2026-12-14", "cita": "otra cita literal de la nota"}],
         "angulo": "¿Qué pregunta contesta el video?", "gancho": "Un gancho de trabajo sin cifras",
         "formato": {"flujo": "video3d", "tema": titulo, "razon": "se entiende viéndolo", "idea_visual": "la cámara baja sobre el lugar y se ve el mecanismo", "criterio": "lugar"},
         "vida_h": 72, "sensible": False,
         "puntaje": {"compartible": 3, "sujeto": 3, "encaje": 3},
         "razones": {"compartible": "toca a quien vive ahí", "sujeto": "un lugar conocido", "encaje": "se ve moverse"}}
    c.update(kw)
    return c


def candidatos(d, S):
    hx = next(h["id"] for h in S["hechos"] if "Xelaj" in h["titulo"])
    hp = next(h["id"] for h in S["hechos"] if "Portillo" in h["titulo"])
    calle = [
        cand("xelaju-final-apertura-2026", "Xelajú jugará la final del Apertura 2026", senales=["g1", "x1", hx, "t1"], angulo="¿Qué investiga el MP sobre los fondos públicos del estadio de Xelajú?", angulo_poder={"texto": "El MP investiga el uso de fondos públicos en la remodelación del estadio", "url": "https://www.prensalibre.com/n/estadio-fondos"}, que_pasa="Xelajú MC eliminó a Antigua GFC y jugará la final del Apertura 2026.",
             formato={"flujo": "historia", "tema": "Xelajú: de la crisis a la final", "razon": "un equipo con cara y arco", "protagonista": "Xelajú MC",
                      "foto_url": "https://www.prensalibre.com/foto/xelaju.jpg"},
             puntaje={"compartible": 4, "sujeto": 5, "encaje": 4}),
        cand("rania-jordania-navidad", "Rania de Jordania felicita la Navidad", de_guatemala=False, senales=["g2"]),
        cand("fuego-ceniza-antigua", "Volcán de Fuego: ceniza sobre Antigua", que_pasa="Insivumeh advirtió caída de ceniza del volcán de Fuego sobre Antigua Guatemala."),
        cand("incendio-mercado-chimaltenango", "Incendio en el mercado de Chimaltenango", que_pasa="Un incendio consumió locales del mercado municipal de Chimaltenango."),
        cand("la-historia-sin-foto", "El alcalde que renunció en Quetzaltenango", formato={"flujo": "historia", "tema": "el alcalde que renunció", "protagonista": "Un alcalde"}),
        cand("sin-razones-escritas", "Un candidato al que le faltan las razones", razones={}),
        cand("una-renuncia-de-hoy", "Renuncia el ministro de Comunicaciones", que_pasa="El ministro de Comunicaciones presentó su renuncia esta mañana.",
             formato={"flujo": "express", "tema": "renuncia el ministro de Comunicaciones", "tipo": "renuncia"}, vida_h=12),
        cand("un-express-viejo", "El apagón de la semana pasada en Escuintla", cuando="2026-12-09T10:00", senales=["x2"],
             formato={"flujo": "express_historia", "tema": "el apagón de Escuintla"}),
        cand("un-hecho-de-noviembre", "El derrumbe de noviembre en la ruta Interamericana", cuando="2026-11-20"),
        cand("alcalde-de-mixco-antecedentes", "El alcalde de Mixco anuncia su reelección", que_pasa="El alcalde de Mixco anunció hoy que buscará la reelección.",
             fuentes=[{"medio": "Prensa Libre", "url": "https://www.prensalibre.com/n/mixco-mayo", "fecha": "2026-05-04", "cita": "una nota de fondo de mayo"},
                      {"medio": "Emisoras Unidas", "url": "https://emisorasunidas.com/n/mixco-agosto", "fecha": "2026-08-15", "cita": "otra nota de fondo de agosto"}]),
        cand("fuego-alerta-de-ceniza-hoy", "Volcán de Fuego: alerta de ceniza sobre Antigua", senales=["x4"], que_pasa="Insivumeh emitió hoy una alerta por ceniza del volcán de Fuego sobre Antigua.",
             formato={"flujo": "express_historia", "tema": "la alerta de ceniza del volcán de Fuego"}, vida_h=24),
    ]
    poder = [
        cand("xelaju-a-la-final", "Xelajú a la final del Apertura 2026", frente="poder", senales=["x1"], angulo="¿Qué investiga el MP sobre los fondos públicos del estadio de Xelajú?", angulo_poder={"texto": "El MP investiga el uso de fondos públicos en la remodelación del estadio", "url": "https://www.prensalibre.com/n/estadio-fondos"}, que_pasa="Xelajú MC jugará la final del Apertura 2026.",
             fuentes=[{"medio": "Soy502", "url": "https://www.soy502.com/n/xelaju", "fecha": "2026-12-14", "cita": "una cita literal de la nota"}]),
        cand("portillo-condena-confirmada", "Portillo: la corte confirma su condena", frente="poder", senales=["x3", hp, "g2"],
             que_pasa="Una corte confirmó la condena de Alfonso Portillo por lavado de dinero.", cuando="2026-12-13T15:00",
             fuentes=[{"medio": "La Hora", "url": "https://lahora.gt/n/portillo", "fecha": "2026-12-13", "cita": "una cita literal de la nota"}],
             formato={"flujo": "explica", "tema": "qué cambia con la condena de Portillo"}, sensible=True, nota="caso judicial: nadie es culpable sin sentencia firme"),
    ]
    for frente, lote in (("calle", calle), ("poder", poder)):
        with open(os.path.join(d, "tendencias_%s.json" % frente), "w", encoding="utf-8") as fh:
            json.dump({"frente": frente, "tendencias": lote}, fh, ensure_ascii=False, indent=1)


def txt_de(d):
    with open(os.path.join(d, "senales.txt"), encoding="utf-8") as fh:
        return fh.read()


def correr(base, mem, *args, ahora=AHORA):
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "trending.py"), "--registro", os.path.join(base, "trending.json"), "--memoria", mem,
                        "--ahora", ahora, *args], capture_output=True, text=True, cwd=RAIZ, env=dict(os.environ, TRENDING_SIN_RED="1"))
    return r.returncode, r.stdout + r.stderr


def huella(p):
    if not os.path.exists(p):
        return None
    with open(p, "rb") as fh:
        return hashlib.sha1(fh.read()).hexdigest()


def main():
    demo = "--demo" in sys.argv
    reales = [os.path.join(RAIZ, "ideas", "trending.json"), os.path.join(RAIZ, "memoria", "metricas.json"), os.path.join(RAIZ, "memoria", "videos3d.json")]
    antes = [huella(p) for p in reales]
    base = tempfile.mkdtemp(prefix="trending_")
    try:
        feeds, mem = maqueta(base)
        d = os.path.join(base, "2026-12-14-090000")
        os.makedirs(d)

        # utilidades
        ok(TR.numero("4.348 publicaciones") == 4348 and TR.numero("259K publicaciones") == 259000 and TR.numero("1,2 M") == 1200000 and TR.numero("6708") == 6708,
           "numero() lee «4.348», «259K», «1,2 M» y «6708»")
        ah = TR.momento(AHORA)
        ok(TR.horas_de("Hace 19 h", ah) == 19 and TR.horas_de("Hace 2 día(s)", ah) == 48 and TR.horas_de("Hace 30 min", ah) == 0.5 and TR.horas_de("11-20", ah) > 500,
           "horas_de() lee «Hace 19 h», «Hace 2 día(s)», «Hace 30 min» y «11-20»")
        ok(TR.casa_termino("CANG", "Elecciones del CANG: quién ganó") and not TR.casa_termino("rania de jordania", "Portillo: la corte confirma su condena"),
           "casa_termino() liga una sigla corta y no liga un término ajeno")

        # el reloj
        rel = TR.relojes(mem)
        ok(rel["historia"] == {"min": 85, "p75": 100, "n": 4, "origen": "los últimos 4 medidos"}, "reloj de /historia: la mediana de 70 (dos corridas, una pieza), 80, 100 y 90: %s" % rel["historia"])
        ok(rel["video3d"]["p75"] is None and rel["video3d"]["origen"] == "estimado, 1 medido(s)" and rel["express_historia"] == {"min": 45, "p75": None, "n": 0, "origen": "estimado"},
           "con menos de 3 medidos el reloj es el estimado: %s %s" % (rel["video3d"], rel["express_historia"]))
        co = TR.momento("2026-12-14T08:29")
        ok([x.strftime("%d %H:%M") for x in TR.marcas({"vida_h": 12}, co)] == ["14 12:00", "14 20:00"], "marcas sin pico: el primer tercio y corrida + vida, a 30 min hacia abajo")
        ok([x.strftime("%d %H:%M") for x in TR.marcas({"vida_h": 168, "pico": "2026-12-17T20:00"}, co)] == ["16 16:00", "21 08:00"]
           and [x.strftime("%d %H:%M") for x in TR.marcas({"vida_h": 24, "pico": "2026-12-14T11:10"}, co)] == ["14 11:00", "15 08:00"]
           and [x.strftime("%d %H:%M") for x in TR.marcas({"vida_h": 6, "pico": "2026-12-15T10:00"}, co)] == ["14 10:00", "15 10:00"],
           "marcas con pico: no adelanta el mejor momento si cae después, lo adelanta si cae antes, y alarga el límite hasta el pico")
        t = {"formato": {"flujo": "historia"}, "reloj": {"mejor_antes": "2026-12-14T12:00", "limite": "2026-12-14T20:00", "minutos": 85, "p75": 100, "origen": "los últimos 4 medidos"}}
        l1, l2, l3, l4 = (TR.linea_reloj(t, TR.momento(h)) for h in ("2026-12-14T09:00", "2026-12-14T11:30", "2026-12-14T19:00", "2026-12-14T20:30"))
        ok(l1.startswith("listo en ≤ 3 h (mejor antes de: 12:00 · límite: 20:00)") and "te toma hoy ~1 h 25 (1 de cada 4, más de 1 h 40; los últimos 4 medidos)" in l1 and l1.endswith("sale ~10:25 ✓"),
           "línea de reloj a tiempo: %s" % l1)
        ok("△" in l2 and "✗" in l3 and "hay que bajarlo a ≤ 1 h" in l3 and l3.startswith("el mejor momento ya pasó (12:00): listo en ≤ 1 h (límite: 20:00)") and l4.startswith("venció"),
           "línea de reloj: △ pasado el mejor momento, ✗ no llega y dice a cuánto hay que bajarlo, y vencida:\n%s\n%s\n%s" % (l2, l3, l4))
        ok(TR.dur(45) == "45 min" and TR.dur(173) == "2 h 53" and TR.dur(180) == "3 h" and TR.dur(3000) == "2 d 2 h" and TR.a_las(TR.momento("2026-12-17T20:00"), co) == "jue 17, 20:00"
           and TR.a_las(TR.momento("2026-12-15T09:00"), co) == "mañana 09:00", "dur() y a_las()")

        # señales: primero sin capturas, luego fundidas
        cod, out = correr(base, mem, "senales", "--dir", d, "--feeds-dir", feeds)
        ok(cod == 0 and "AVISO feed caído: publinews" in out and "X no leída" in out, "senales sin capturas: exit 0, un feed caído solo avisa y X «no leída»:\n%s" % out)
        capturas(d)
        cod, out = correr(base, mem, "senales", "--dir", d, "--fundir")
        ok(cod == 0, "senales --fundir: exit 0:\n%s" % out)
        S = json.load(open(os.path.join(d, "senales.json"), encoding="utf-8"))
        hx = next((h for h in S["hechos"] if "Xelaj" in h["titulo"]), {})
        hp = next((h for h in S["hechos"] if "Portillo" in h["titulo"]), {})
        ok(len(hx.get("grupos", [])) == 3 and hx.get("ultima_hora") is True and hx.get("n") == 3, "el hecho de Xelajú: 3 grupos, 3 titulares y última hora (2.5 h): %s" % hx)
        ok(sorted(hp.get("dominios", [])) == ["guatevision.com", "lahora.gt", "prensalibre.com"] and hp.get("grupos") == ["la-hora", "prensa-libre"] and hp.get("ultima_hora") is False,
           "el hecho de Portillo: tres dominios de DOS grupos (Prensa Libre y Guatevisión son uno) y no es última hora: %s" % hp)
        ok(not any("scopo" in h["titulo"] or "vieja" in h["titulo"] for h in S["hechos"]), "el horóscopo y la nota de hace 4 días no entran a las señales")
        ok("g1" in hx.get("terminos", []) and "x1" in hx.get("terminos", []) and "x3" in hp.get("terminos", []), "los términos de Google y de X quedan ligados a su hecho")
        x = {t["termino"]: t for t in S["terminos"] if t["fuente"] == "x"}
        ok(x["Xelajú"]["de_guatemala"] and x["Xelajú"]["publicaciones"] == 4348 and not x["Chivas"]["de_guatemala"] and x["Chivas"]["publicaciones"] == 259000,
           "X: «Tendencia en Guatemala» frente a una categoría, con sus publicaciones")
        ok([v["likes"] for v in S["videos"]] == [6708, 32] and S["videos"][0]["horas"] == 5, "TikTok: quedan los de ≤ 72 h, ordenados por «me gusta» (el «11-20» sale)")
        ok(S["seguidores"][0]["vistas"] == 8000000 and S["fuentes_leidas"]["x"] == 4 and "publinews" in S["fuentes_leidas"]["feeds_caidos"], "seguidores y fuentes_leidas")
        ok(x["Antigua"]["contexto_n"] == 4 and "xelaju" in x["Antigua"]["contexto"] and "ceniza" not in x["Antigua"]["contexto"] and "x4 «Antigua»" in txt_de(d)
           and "en la prensa hoy va con:" in txt_de(d), "el contexto de «Antigua»: de 4 titulares que la nombran, 3 son del partido de Xelajú: %s" % x["Antigua"]["contexto"])
        txt = open(os.path.join(d, "senales.txt"), encoding="utf-8").read()
        ok("ÚLTIMA HORA" in txt and "x1 «Xelajú»" in txt and "t1 " in txt and "news.google.com/rss/articles" not in txt, "el digesto trae los ids y no los enlaces de Google Noticias")

        # importar
        candidatos(d, S)
        cod, out = correr(base, mem, "importar", d)
        ok(cod == 0, "importar: exit 0:\n%s" % out)
        if demo:
            print(out)
        reg = json.load(open(os.path.join(base, "trending.json"), encoding="utf-8"))
        c = reg["corridas"][-1]
        T = {t["id"]: t for t in c["tendencias"]}
        D = {x["id"]: x["motivo"] for x in c["descartadas"]}
        ok(len(reg["corridas"]) == 1 and c["id"] == "2026-12-14-0900", "una corrida con el id de su carpeta")
        ok([t["id"] for t in c["tendencias"]][0] == "xelaju-final-apertura-2026" and [t["viral"] for t in c["tendencias"]] == sorted((t["viral"] for t in c["tendencias"]), reverse=True),
           "ordenadas por puntuación, Xelajú primero: %s" % [(t["id"], t["viral"]) for t in c["tendencias"]])
        a = T["xelaju-final-apertura-2026"]
        ok(a["partes"] == {"tendencia": 5, "compartible": 4, "sujeto": 5, "encaje": 4, "verificable": 5, "ventana": 5} and a["viral"] == 91,
           "Xelajú: tendencia 5 (Google + X + 3 grupos + TikTok, con tope), verificable 5 y 91 puntos: %s %s" % (a["partes"], a["viral"]))
        ok(a["comando"] == "/historia Xelajú: de la crisis a la final" and "ÚLTIMA HORA" in a["avisos"], "el comando exacto y el aviso de última hora")
        ok("xelaju-a-la-final" in D and "repetida entre exploradores" in D["xelaju-a-la-final"] and any("soy502" in f["url"] for f in a["fuentes"]),
           "el repetido entre frentes se funde: queda uno con las fuentes de los dos")
        p = T["portillo-condena-confirmada"]
        ok(p["partes"]["verificable"] == 4 and not any(x.startswith("por confirmar") for x in p["avisos"]) and any(x.startswith("⚠ sensible") for x in p["avisos"])
           and "respaldo en titulares de 1 grupo(s) (sin abrir): prensalibre.com" in p["avisos"] and [r["grupo"] for r in p["respaldos"]] == ["prensa-libre"],
           "respaldo en titulares: citó un solo medio (La Hora), pero Prensa Libre titula lo mismo: verificable 4, ya no «por confirmar»; lo sensible sale avisado: %s" % p["avisos"])
        vm = T["alcalde-de-mixco-antecedentes"]
        ok(vm["partes"]["verificable"] == 1 and vm["respaldos"] == [] and any(x.startswith("por confirmar") for x in vm["avisos"]),
           "sin titulares de otros medios, un candidato sin fuentes del hecho sigue «por confirmar»: %s" % vm["avisos"])
        ok(p["partes"]["tendencia"] == 4 and any("g2" in x and "no casa" in x for x in p["avisos"]) and "g2" not in p["senales"],
           "Portillo: X en Guatemala (+2) y 2 grupos (+1) = 4; la señal de Rania que citó no casa y se quita")
        ok(D.get("rania-jordania-navidad", "").startswith("TR4"), "TR4: lo de fuera sin angulo_gt se descarta")
        ok(c["ya_lo_tienes"] and c["ya_lo_tienes"][0]["slug"] == "volcan-de-fuego-ceniza-antigua" and c["ya_lo_tienes"][0]["vistas"] == 87000 and "fuego-ceniza-antigua" not in T,
           "TR5: lo ya producido no se propone; sale en «ya lo tienes» con sus vistas: %s" % c["ya_lo_tienes"])
        m = T["incendio-mercado-chimaltenango"]
        ok(m["viral"] == TR.total(m["partes"], True) == TR.total(m["partes"], False) - 10 and any("saturado" in x for x in m["avisos"]),
           "saturado: tres piezas de mercados en 7 días restan 10: %s %s" % (m["viral"], m["avisos"]))
        v = T["alcalde-de-mixco-antecedentes"]
        ok(v["partes"]["verificable"] == 1 and v["partes"]["tendencia"] == 1 and any("2 fuente(s) son antecedentes" in x for x in v["avisos"]),
           "TR3: dos notas de mayo y agosto son antecedentes, no confirman el hecho de hoy: %s %s" % (v["partes"], v["avisos"]))
        e = T.get("fuego-alerta-de-ceniza-hoy", {})
        ok(any("x4 «Antigua» hoy habla de otra cosa en la prensa" in x for x in e.get("avisos", [])) and "x4" not in e.get("senales", ["x4"]) and e["partes"]["tendencia"] == 2,
           "una tendencia de X de UNA palabra no suma si la prensa la usa hoy para otra cosa («Antigua» es el partido, no la ceniza); quedan sus 2 grupos propios: %s" % e.get("avisos"))
        ok(e and any("en tu canal ya está volcan-de-fuego-ceniza-antigua" in x for x in e["avisos"]) and len(c["ya_lo_tienes"]) == 1,
           "TR5: un express de hoy sobre un tema ya producido se queda, con el aviso de volver a subir lo que hay: %s" % e.get("avisos"))
        ok(D.get("la-historia-sin-foto", "").startswith("TR6") and D.get("un-express-viejo", "").startswith("TR6"), "TR6: historia sin foto y express con un hecho de 5 días")
        ok(D.get("sin-razones-escritas", "").startswith("TR1") and D.get("un-hecho-de-noviembre", "").startswith("TR2"), "TR1 (sin razones) y TR2 (hecho viejo sin señal)")
        r = T["una-renuncia-de-hoy"]
        ok(r["formato"]["flujo"] == "express_historia" and r["comando"].startswith("/noticia-express-historia ") and any("sin plantilla" in x and "sin idea_visual" in x for x in r["avisos"])
           and "a_medida" not in r["formato"], "TR6: un express sin plantilla de su tipo y SIN idea_visual (no se sabe qué se ve) pasa a /noticia-express-historia: %s" % r["avisos"])
        ok(r["partes"]["ventana"] == 4, "ventana: 12 h de vida frente a 45 min de un express = 16 veces → 4: %s" % r["partes"])
        ok(r["reloj"] == {"mejor_antes": "2026-12-14T13:00", "limite": "2026-12-14T21:00", "minutos": 45, "p75": None, "n": 0, "origen": "estimado"} and a["reloj"]["minutos"] == 85
           and "   reloj: listo en ≤ 4 h (mejor antes de: 13:00 · límite: 21:00) · un /noticia-express-historia te toma hoy ~45 min (estimado) → si arrancas ya sale ~09:45 ✓" in out,
           "cada opción guarda su reloj y el reporte lo dice contra la hora en que se imprime: %s" % r["reloj"])
        ok("Descartadas:" in out and "Ya lo tienes" in out and "1. [91]" in out and "comando: /historia" in out, "el reporte trae las opciones, «ya lo tienes» y las descartadas")

        # noticia no es tendencia (usuario, 2026-12-14)
        ok(a["clase"] == "tendencia" and p["clase"] == "tendencia" and v["clase"] == "noticia" and m["clase"] == "noticia" and r["clase"] == "noticia",
           "la clase: Xelajú y Portillo tienen demanda (Google, X); el alcalde, el incendio y la renuncia son hechos de hoy sin demanda: %s" % {t["id"]: t.get("clase") for t in c["tendencias"]})
        ok("   señal: EN TENDENCIA · Google Trends «xelajú» (500+); X «Xelajú» (tendencia en Guatemala, 4,348 publicaciones)" in out
           and "noticia no es tendencia" in out and " en tendencia · " in out.split("\n")[1] and "noticia, aún no tendencia" in out.split("\n")[1],
           "el reporte dice la clase de cada opción y cuántas hay de cada una:\n%s" % "\n".join(out.split("\n")[:3]))
        ah2 = TR.momento(AHORA)
        ok(TR.clase_de({"donde": ["X «Sumpango» (tendencia en Guatemala) · palabra suelta sin contexto: +1"], "cuando": "2026-12-08"}, ah2) == "propio"
           and TR.clase_de({"donde": ["3 grupos de medios en 48 h"], "cuando": "2026-12-08"}, ah2) == "noticia"
           and TR.clase_de({"donde": [], "avisos": ["ÚLTIMA HORA"], "cuando": "2026-12-08"}, ah2) == "noticia"
           and TR.clase_de({"donde": ["TikTok: 6,708 «me gusta» en 5 h"], "cuando": "2026-12-08"}, ah2) == "tendencia"
           and TR.clase_de({"donde": [], "cuando": "2026-12-08"}, ah2) == "propio" and TR.clase_de({"donde": [], "cuando": "2026-12-13T10:00"}, ah2) == "noticia",
           "clase_de(): demanda → tendencia; solo prensa, última hora o un hecho de ≤ 48 h → noticia; nada → tema propio; una palabra suelta de X no basta")
        ok("TEMA PROPIO · sin señal hoy" in TR.linea_senal({"donde": [], "cuando": "2026-12-08"}, ah2)
           and "puede que ya lo sea" in TR.linea_senal({"donde": ["2 grupos de medios (2 dominios)"], "cuando": "2026-12-14"}, ah2, pulso=True)
           and "nadie lo busca ni lo habla todavía" in TR.linea_senal({"donde": ["2 grupos de medios (2 dominios)"], "cuando": "2026-12-14"}, ah2),
           "la línea de señal dice por qué: tema propio; noticia (en el pulso, «puede que ya lo sea»)")

        # v3 · verificación real: los hechos se agrupan por nombres propios
        def tit(i, titulo, dom, grupo, clase="medio"):
            return {"titulo": titulo, "medio": dom, "dominio": dom, "clase": clase, "grupo": grupo, "fecha": "2026-12-14T%02d:00" % (6 + i), "url": "https://%s/n%d" % (dom, i),
                    "feed": "x", "de_guatemala": True}
        Hn = TR.agrupar([
            tit(0, "Estado de sitio se extenderá a Escuintla, Ixchiguán y Tajumulco, anuncia el Ejecutivo", "prensalibre.com", "prensa-libre"),
            tit(1, "Gobierno amplía estado de Sitio a Escuintla e Ixchiguán y Tajumulco en San Marcos", "emisorasunidas.com", "emisoras-unidas"),
            tit(2, "Gobierno prorroga el estado de sitio en Zacapa e Izabal y lo lleva a Escuintla y Tajumulco", "agn.gt", "agn.gt", "oficial"),
            tit(3, "Se cumplen 30 días del estado de sitio en Zacapa e Izabal", "lahora.gt", "la-hora"),
            tit(4, "Antigua GFC anuncia la salida de Mauricio Tapia", "prensalibre.com", "prensa-libre"),
            tit(5, "Mauricio Tapia deja de ser técnico de Antigua GFC", "emisorasunidas.com", "emisoras-unidas"),
            tit(6, "Xelajú MC Elimina A Antigua GFC Y Va A La Final", "lared1061.com", "lared", None),
            tit(7, "Accidente deja un fallecido en la zona 18", "publinews.gt", "publinews"),
            tit(8, "Accidente de tránsito deja una decena de heridos en la ruta Interamericana", "prensalibre.com", "prensa-libre")], TR.momento("2026-12-14T18:00"))
        sitio = next(h for h in Hn if "sitio" in h["titulo"].lower())
        tapia = next(h for h in Hn if "Tapia" in h["titulo"])
        ok(sitio["n"] == 4 and len(sitio["grupos"]) == 4 and sitio["oficial"] and tapia["n"] == 2 and sorted(tapia["grupos"]) == ["emisoras-unidas", "prensa-libre"],
           "hechos por nombres propios: cuatro titulares distintos del estado de sitio son un hecho de 4 grupos (uno oficial), encadenados por los nombres que comparten: %s" % [(h["titulo"][:30], h["n"]) for h in Hn])
        ok(len(Hn) == 5 and sitio["enlaces"][0]["dominio"] == "agn.gt" and len({e["dominio"] for e in sitio["enlaces"]}) == 4 and sitio["enlaces"][0]["titular"].startswith("Gobierno prorroga"),
           "un titular en Title Case no aporta nombres y dos accidentes distintos no se juntan; los enlaces son de grupos distintos, el oficial primero: %s" % len(Hn))
        ok(TR.nombres("El técnico de Antigua GFC habló con la PMT") == {frozenset({"antigua", "gfc"}), frozenset({"pmt"})} and TR.nombres_titular("Xelajú MC Elimina A Antigua GFC Y Va A La Final") == set()
           and frozenset({"portillo"}) in TR.nombres_titular("Portillo busca volver al Congreso", {"portillo"}) and TR.nombres_titular("Portillo busca volver al Congreso") == set(),
           "nombres(): una sigla pegada a un nombre es parte de él; la primera palabra de un titular cuenta si en otro titular es nombre")
        ok("cita los dos en `fuentes`" in txt, "el digesto le pide al explorador citar el segundo grupo de medios cuando el hecho lo trae")

        # v3 · señales sin opción, términos largos y fuerza de la demanda
        ok(TR.casa_termino("club social y deportivo xelajú mario camposeco", "La final de ida se juega en el Mario Camposeco de Xelajú")
           and not TR.casa_termino("club social y deportivo xelajú mario camposeco", "Xelajú ganó en el estadio")
           and TR.casa_termino("club social y deportivo xelajú mario camposeco", "Xelajú ganó en su club", ["final", "apertura"]) is False
           and TR.casa_termino("club social y deportivo xelajú mario camposeco", "Xelajú ganó en su club la final", ["final", "apertura"]),
           "un término largo casa con tres claves en común, o con dos si su contexto toca el texto")
        ok(TR.fuerza_de([{"id": "x1", "de_guatemala": True, "pos": 1, "publicaciones": 4236}]) == (100, "n.º 1 en X, 4,236 publicaciones")
           and TR.fuerza_de([{"id": "x9", "de_guatemala": True, "pos": 30}])[0] == 13 and TR.fuerza_de([{"id": "g1", "trafico": "10000+"}]) == (80, "10000+ búsquedas en Google")
           and TR.fuerza_de([{"id": "x2", "de_guatemala": False, "pos": 2}]) == (0, ""), "fuerza_de(): la posición en X Guatemala y el tráfico de Google, de 0 a 100")
        ok(a["fuerza"] == 100 and "demanda: n.º 1 en X, 4,348 publicaciones" in out and p["fuerza"] == 94 and vm["fuerza"] == 0,
           "cada opción guarda la fuerza de su demanda y el reporte la dice: %s" % {t["id"]: t.get("fuerza") for t in c["tendencias"]})
        iguales = sorted([{"id": "b", "viral": 70, "fuerza": 13, "partes": {"tendencia": 5, "verificable": 5}}, {"id": "a", "viral": 70, "fuerza": 100, "partes": {"tendencia": 3, "verificable": 1}},
                          {"id": "c", "viral": 71, "fuerza": 0, "partes": {"tendencia": 1, "verificable": 1}}],
                         key=lambda t: (-t["viral"], -(t.get("fuerza") or 0), -t["partes"]["tendencia"], -t["partes"]["verificable"], t["id"]))
        ok([t["id"] for t in iguales] == ["c", "a", "b"], "la fuerza solo desempata: primero la puntuación, y entre iguales la demanda más fuerte")
        Ss = {"terminos": [{"id": "x1", "termino": "Cristian Álvarez", "de_guatemala": True, "pos": 19, "contexto": ["renunc", "creo", "diputa"], "linea": "Tendencia en Guatemala"},
                           {"id": "x2", "termino": "Portillo", "de_guatemala": True, "pos": 3, "contexto": ["firmes"], "linea": "Tendencia en Guatemala"},
                           {"id": "x3", "termino": "Licda", "de_guatemala": True, "pos": 18, "contexto": [], "linea": "Tendencia en Guatemala"},
                           {"id": "g1", "termino": "benfica - braga", "trafico": "1000+", "contexto": []}, {"id": "g2", "termino": "kick", "trafico": "100+", "contexto": []}],
              "hechos": [{"id": "h1", "titulo": "Cristian Álvarez renuncia a su nominación como candidato a diputado por CREO", "claves": ["cristi", "alvare", "renunc", "creo", "diputa"],
                          "grupos": ["a", "b", "c", "d"], "dominios": ["a", "b"], "de_guatemala": True, "terminos": ["x1"]},
                         {"id": "h2", "titulo": "Capturan a ciudadana china señalada de falsificar ropa de marca", "claves": ["captur", "ciudad", "china", "falsif", "marca"],
                          "grupos": ["a", "b", "c"], "dominios": ["a"], "de_guatemala": True, "terminos": []}]}
        ops = [{"titulo": "Portillo y Firmes: ¿puede volver al Congreso?", "que_pasa": "Alfonso Portillo busca una diputación con Firmes.", "angulo": "x", "formato": {"tema": "Portillo"}}]
        so = TR.senales_sin_opcion(Ss, ops, [], [], [{"senal": "g1", "motivo": "fútbol de Portugal: sin ángulo guatemalteco"}])
        ok([x["titulo"][:16] for x in so] == ["Cristian Álvarez", "«benfica - braga", "Capturan a ciuda"] and so[0]["senales"] == ["x1", "h1"] and so[0]["repesca"] and so[2]["repesca"]
           and so[1]["motivo"] == "fútbol de Portugal: sin ángulo guatemalteco" and not so[1]["repesca"] and "n.º 19 en X" in so[0]["fuerza"] and "4 grupo(s) de medios" in so[0]["fuerza"],
           "señales sin opción: lo fuerte que nadie cubrió (X con contexto + su hecho, un hecho de 3 grupos, Google ≥ 1,000), con el motivo del explorador; Portillo está cubierto, «Licda» y «kick» no son fuertes: %s" % so)
        so2 = TR.senales_sin_opcion(Ss, ops, [{"titulo": "Cristian Álvarez renuncia a CREO y a su candidatura de diputado", "motivo": "TR4 no es de Guatemala"}], [], [], hubo_repesca=True)
        ok(so2[0]["motivo"].startswith("un candidato sobre esto no pasó: TR4") and not any(x["repesca"] for x in so2), "un candidato que cayó en un gate da el motivo, y tras la repesca no se pide otra")
        ok(isinstance(c.get("sin_opcion"), list) and "Tendencias que nadie cubrió" not in out, "la corrida guarda sus señales sin opción (en la maqueta no hay ninguna fuerte sin cubrir)")
        ok(not TR.casa_termino("Antigua GFC", "1776: el trazo de la Nueva Guatemala tras dejar la Antigua") and TR.casa_termino("Antigua GFC", "Mauricio Tapia sale de Antigua GFC"),
           "«Antigua GFC» son dos claves (con su sigla): no casa con cualquier pieza que diga Antigua")
        Sc = {"terminos": [{"id": "x1", "termino": "San Marcos", "de_guatemala": True, "pos": 10, "contexto": ["escuin", "sitio", "amplia", "ixchig"], "linea": "Tendencia en Guatemala"}],
              "hechos": [{"id": "h9", "titulo": "Puente entre La Blanca y Ocós facilitará el transporte en San Marcos", "claves": ["puente", "blanca", "ocos", "marcos"], "grupos": ["a"], "dominios": ["a"],
                          "de_guatemala": True, "terminos": ["x1"]}]}
        opc = [{"titulo": "Estado de sitio ampliado: qué hace el Congreso", "que_pasa": "El Ejecutivo amplía el estado de sitio a Escuintla e Ixchiguán.", "angulo": "x", "formato": {"tema": "estado de sitio"}}]
        ok(TR.senales_sin_opcion(Sc, opc, [], [], []) == [] and TR.senales_sin_opcion(Sc, [], [], [], [])[0]["titulo"] == "«San Marcos»",
           "una tendencia queda cubierta si una opción cuenta la historia de su contexto aunque no la nombre, y no se le cuelga un hecho que solo comparte el nombre")

        # la señal más fiel
        TFp = TR.con_fichas([{"titulo": t, "url": "u%d" % i, "dominio": dm, "clase": cl, "grupo": gr, "fecha": "2026-12-14T0%d:00" % i} for i, (t, dm, cl, gr) in enumerate((
            ("¿Cuándo se juega la final del Apertura 2026 entre Municipal y Xelajú MC?", "agn.gt", "oficial", "agn.gt"),
            ("Xelajú y Municipal definen el título del Apertura 2026: fechas, horarios y estadios", "prensalibre.com", "medio", "prensa-libre"),
            ("¡Habrá revancha! Municipal y Xelajú vuelven a cruzarse en una final", "emisorasunidas.com", "medio", "emisoras-unidas"),
            ("El estadio El Trébol apunta a recibir la gran final del Apertura 2026", "emisorasunidas.com", "medio", "emisoras-unidas"),
            ("Xela se clasifica a la final del Apertura 2026 y enfrentará a Municipal", "lahora.gt", "medio", "la-hora"),
            ("Expresidente Alfonso Portillo busca por cuarta vez una diputación", "infobae.com", "medio", "infobae"),
            ("Municipalidad de Mixco busca cerrar por cuarta vez el relleno sanitario", "publinews.gt", "medio", "publinews"),
            ("Mujer muere en accidente en el km 18 de la ruta al Pacífico y PMT reporta tráfico", "prensalibre.com", "medio", "prensa-libre"),
            ("Accidente deja un fallecido en zona 18", "publinews.gt", "medio", "publinews")), 1)])
        final = {"id": "final-apertura-2026-municipal-xelaju", "titulo": "Final del Apertura 2026: Municipal busca su copa 34 contra Xelajú",
                 "que_pasa": "Municipal (cuarta final seguida) y Xelajú MC definen el Apertura 2026 en Quetzaltenango y en El Trébol.", "formato": {"tema": "final del Apertura 2026 entre Municipal y Xelajú"}}
        cv = TR.cobertura(final, TFp)
        ok(cv["n"] == 5 and cv["grupos"] == ["agn.gt", "emisoras-unidas", "la-hora", "prensa-libre"] and cv["ultima"] == "2026-12-14T05:00",
           "cobertura sobre titulares crudos: cinco titulares distintos de la final en 4 grupos, sin la «cuarta vez» de Portillo ni la de Mixco: %s" % cv)
        ca9 = {"id": "ca9-km18-villa-nueva", "titulo": "CA-9 en Villa Nueva: por qué el km 18 se atasca cada vez", "que_pasa": "Un accidente en el km 18 de la CA-9 dejó una mujer fallecida.",
               "formato": {"tema": "La ruta CA-9 entre la capital y Villa Nueva"}}
        ok(TR.cobertura(ca9, TFp)["n"] == 1 and TR.entidades(ca9["titulo"], ca9["que_pasa"]) == {"ca9", "km18", "villa"} and "zona18" in TR.fichas("Accidente en zona 18")
           and TR.entidades("El Palacio Nacional de la Cultura") == {"palacio"}, "«km 18» y «CA-9» son nombres propios; otro accidente en la zona 18 no casa; «Nacional» y «Cultura» no nombran nada")
        ctx, nctx = TR.contexto_de("Antigua", [{"titulo": "Antigua GFC cae ante Xelajú en la semifinal"}, {"titulo": "Xelajú elimina a Antigua GFC"}, {"titulo": "Ceniza del Fuego llegaría a Antigua"}], [])
        ok(nctx == 3 and "xelaju" in ctx and "ceniza" not in ctx and TR.una_palabra("#xelajúmc") and not TR.una_palabra("luces campero"), "contexto_de(): lo que sale en ≥ 30 %% y ≥ 2 titulares del término: %s" % ctx)
        Sx = {"terminos": [{"id": "x1", "termino": "Sumpango", "de_guatemala": True, "linea": "Tendencia en Guatemala", "contexto": [], "contexto_n": 0, "publicaciones": None},
                           {"id": "x2", "termino": "barriletes de Sumpango", "de_guatemala": True, "linea": "Tendencia en Guatemala", "contexto": [], "contexto_n": 0, "publicaciones": None}], "hechos": [], "videos": []}
        cs = cand("barriletes-de-sumpango", "Los barriletes gigantes de Sumpango", senales=["x1"])
        b1, _, pid = TR.senales_validas(cs, Sx)
        t1 = TR.tendencia(cs, b1, pid, TR.momento(AHORA))
        cs2 = cand("barriletes-de-sumpango", "Los barriletes gigantes de Sumpango", senales=["x1", "x2"])
        b2, _, pid2 = TR.senales_validas(cs2, Sx)
        ok(t1[0] == 3 and "palabra suelta sin contexto: +1" in t1[1][0] and TR.tendencia(cs2, b2, pid2, TR.momento(AHORA))[0] == 4,
           "una palabra suelta de X sin contexto en la prensa suma la mitad (+1); un término de dos palabras suma entero (+2): %s" % (t1[:2],))
        bc = os.path.join(base, "citas")
        dc, pag = os.path.join(bc, "2026-12-14-090000"), os.path.join(bc, "paginas_guardadas")
        shutil.copytree(d, dc)
        os.makedirs(pag)
        for url, cuerpo in (("https://www.prensalibre.com/n/incendio-mercado-chimaltenango", "<html><head><meta property='article:published_time' content='2026-12-14T07:00:00-06:00'></head><body><p>Aquí va Una cita literal, de la nota.</p></body></html>"),
                            ("https://emisorasunidas.com/n/incendio-mercado-chimaltenango", "<html><body><p>Esta nota habla de otra cosa distinta.</p></body></html>")):
            with open(os.path.join(pag, hashlib.sha1(url.encode()).hexdigest()[:16] + ".html"), "w", encoding="utf-8") as fh:
                fh.write(cuerpo)
        cod, out = correr(bc, mem, "importar", dc, "--paginas", pag, "--top", "10")
        Tc = {t["id"]: t for t in json.load(open(os.path.join(bc, "trending.json"), encoding="utf-8"))["corridas"][-1]["tendencias"]}
        mc = Tc["incendio-mercado-chimaltenango"]
        ok(cod == 0 and [f.get("comprobada") for f in mc["fuentes"]] == [True, False] and mc["partes"]["verificable"] == 2 and m["partes"]["verificable"] == 5
           and any("cita no encontrada en la nota de Emisoras Unidas" in x for x in mc["avisos"]) and "✓ cita comprobada" in out and "✗ cita no encontrada" in out,
           "una cita que no está en la página no cuenta: verificable baja de 5 a 2 y el reporte lo marca: %s %s" % (mc["partes"], mc["avisos"]))
        ok(any("3 fuente(s) no abrieron: sin comprobar" in x for x in Tc["xelaju-final-apertura-2026"]["avisos"]) and Tc["xelaju-final-apertura-2026"]["partes"]["verificable"] == 5
           and TR.cita_en("El Organismo Ejecutivo anunció que prorrogará por 30 días más el Estado de Sitio", "x el organismo ejecutivo anuncio que prorrogara por 30 dias mas el estado de sitio en zacapa")
           and not TR.cita_en("Accidente deja un fallecido en zona 18 (titular del digesto; sin abrir)", "accidente deja un fallecido en zona 18 publinews"),
           "una página que no abre queda «sin comprobar» y sí cuenta; cita_en() pide la cita literal, sin notas añadidas")
        yl = TR.ya_lo_tienes([], {"terminos": [{"id": "x9", "termino": "luces campero", "de_guatemala": True}]}, TFp + TR.con_fichas([
            {"titulo": "Volcán de Fuego: la ceniza cae sobre Antigua Guatemala", "url": "a", "dominio": "prensalibre.com", "clase": "medio", "grupo": "prensa-libre", "fecha": "2026-12-14T08:00"},
            {"titulo": "Ceniza del volcán de Fuego llega a Antigua Guatemala", "url": "b", "dominio": "lahora.gt", "clase": "medio", "grupo": "la-hora", "fecha": "2026-12-14T08:10"}]),
            [{"flujo": "video3d", "id": "2026-12-10-volcan-de-fuego-ceniza-antigua", "slug": "volcan-de-fuego-ceniza-antigua", "tema": "volcán de Fuego: la ceniza sobre Antigua", "fecha": "2026-12-10",
              "ruta": "videos3d/2026-12-10-volcan-de-fuego-ceniza-antigua", "estado": "listo"},
             {"flujo": "video3d", "id": "v-luces", "slug": "luces-campero-campo-de-marte", "tema": "Luces Campero y el espectáculo del Campo de Marte", "fecha": "2026-12-14", "ruta": "videos3d/x", "estado": "listo"},
             {"flujo": "historia", "id": "h-otra", "slug": "el-mercado-central", "tema": "el mercado central bajo la catedral", "fecha": "2026-11-01", "ruta": "historias/x", "estado": "listo"}],
            TR.vistas_por_pieza(mem), TR.publicado_de(mem))
        ok([y["slug"] for y in yl] == ["volcan-de-fuego-ceniza-antigua", "luces-campero-campo-de-marte"] and yl[0]["vistas"] == 87000 and yl[0]["publicado"] == "publicado en tiktok (última: 2026-12-10)"
           and "2 grupos de medios hablan de esto hoy" in yl[0]["por"] and yl[1]["por"] == "X «luces campero»" and yl[1]["publicado"] == "sin publicaciones medidas",
           "«ya lo tienes» desde las señales: una pieza de la que hoy hablan 2 grupos y otra que casa con una tendencia de dos palabras; la del mercado no: %s" % yl)

        # lo que viene
        bv = os.path.join(base, "viene")
        dv = os.path.join(bv, "2026-12-14-090000")
        shutil.copytree(d, dv)
        hist = {"flujo": "historia", "tema": "la final de ida entre Xelajú y Municipal", "razon": "dos equipos con cara y arco", "protagonista": "Xelajú MC", "foto_url": "https://www.prensalibre.com/foto/x.jpg"}
        with open(os.path.join(dv, "tendencias_viene.json"), "w", encoding="utf-8") as fh:
            json.dump({"frente": "viene", "tendencias": [
                cand("final-de-ida-quetzaltenango", "La final de ida en Quetzaltenango: lo que se juega cada uno", frente="viene", cuando="2026-11-20", pico="2026-12-17T20:00", vida_h=90, formato=hist, angulo="¿Qué investiga el MP sobre los fondos públicos del estadio de Xelajú?", angulo_poder={"texto": "El MP investiga el uso de fondos públicos en la remodelación del estadio", "url": "https://www.prensalibre.com/n/estadio-fondos"}),
                cand("viene-sin-pico", "Una sesión del Congreso sin fecha conocida", frente="viene"),
                cand("viene-muy-lejos", "El plazo del TSE que vence en enero", frente="viene", pico="2027-01-10T12:00"),
                cand("viene-como-express", "La votación del presupuesto del jueves", frente="viene", pico="2026-12-17T10:00", formato={"flujo": "express_historia", "tema": "la votación del presupuesto"})]}, fh, ensure_ascii=False)
        cod, out = correr(bv, mem, "importar", dv)
        cv_ = json.load(open(os.path.join(bv, "trending.json"), encoding="utf-8"))["corridas"][-1]
        Tv, Dv = {t["id"]: t for t in cv_["tendencias"]}, {x["id"]: x["motivo"] for x in cv_["descartadas"]}
        fv = Tv.get("final-de-ida-quetzaltenango", {})
        ok(cod == 0 and fv.get("puesto") == "V1" and fv["reloj"]["limite"] == "2026-12-17T20:00" and fv["reloj"]["mejor_antes"] == "2026-12-16T20:00" and fv["partes"]["ventana"] == 5
           and cv_["tendencias"][-1] is fv, "lo que viene: su límite es el pico y lo mejor es salir un día antes; va al final, con puesto V1: %s" % fv.get("reloj"))
        ok("5 opción(es) y 1 que viene(n)" in out and "Lo que viene (tiene fecha: prepáralo antes de su pico):" in out
           and "V1. [%d] La final de ida en Quetzaltenango: lo que se juega cada uno · pico jue 17, 20:00 (faltan 3 d 11 h)" % fv["viral"] in out
           and "reloj: listo en ≤ 2 d 11 h (mejor antes de: mié 16, 20:00 · límite: jue 17, 20:00)" in out, "lo que viene sale en su sección, con su pico y su reloj:\n%s" % out[-1500:])
        ok(Dv.get("viene-sin-pico", "").startswith("TR1") and "pico" in Dv["viene-sin-pico"] and Dv.get("viene-muy-lejos", "").startswith("TR2 lo que viene necesita un pico futuro")
           and Dv.get("viene-como-express", "").startswith("TR6 lo que viene no es un express"), "lo que viene: sin pico (TR1), con el pico a un mes (TR2) y como express (TR6) se descartan: %s" % Dv)
        ok([x.strftime("%d %H:%M") for x in TR.marcas({"frente": "viene", "vida_h": 12, "pico": "2026-12-15T09:00"}, TR.momento("2026-12-14T09:00"))] == ["14 17:00", "15 09:00"],
           "lo que viene con el pico a un día: lo mejor es el primer tercio de lo que falta")
        # /noticia-express A MEDIDA (usuario, 2026-12-14): sin plantilla de su tipo y con idea_visual, el express se queda en 3D
        bm = os.path.join(base, "medida")
        dm = os.path.join(bm, "2026-12-14-090000")
        shutil.copytree(d, dm)
        vis = "la cámara baja por la ladera y se ven las cabañas junto al cráter"
        with open(os.path.join(dm, "tendencias_enfoque.json"), "w", encoding="utf-8") as fh:
            json.dump({"frente": "enfoque", "tendencias": [
                cand("cabanas-del-volcan", "Un estudio pide retirar las cabañas del volcán", vida_h=12,
                     formato={"flujo": "express", "tema": "el estudio que pide retirar las cabañas del volcán", "tipo": "politica", "idea_visual": vis, "a_medida": False}),
                cand("temblor-de-la-manana", "El temblor de esta mañana en la costa sur", vida_h=12,
                     formato={"flujo": "express", "tema": "el temblor de esta mañana", "tipo": "sismo", "idea_visual": vis, "a_medida": True})]}, fh, ensure_ascii=False)
        cod, out = correr(bm, mem, "importar", dm)
        Tm = {t["id"]: t for t in json.load(open(os.path.join(bm, "trending.json"), encoding="utf-8"))["corridas"][-1]["tendencias"]}
        cb, tb = Tm.get("cabanas-del-volcan", {}), Tm.get("temblor-de-la-manana", {})
        ok(cod == 0 and cb.get("formato", {}).get("flujo") == "express" and cb["formato"].get("a_medida") is True and cb["comando"].startswith("/noticia-express ")
           and any("express a medida" in x and "«politica»" in x for x in cb["avisos"]),
           "TR6 a medida: un express sin plantilla de su tipo y con idea_visual se queda en /noticia-express, marcado a medida: %s · %s" % (cb.get("formato"), cb.get("avisos")))
        ok(cb["reloj"]["minutos"] == TR.EXPRESS_MEDIDA_MIN == 90 and cb["reloj"]["origen"] == "estimado" and cb["partes"]["ventana"] == 3 and tb["partes"]["ventana"] == 4
           and "un /noticia-express a medida te toma hoy ~1 h 30 (estimado)" in (TR.linea_reloj(cb, TR.momento(AHORA)) or "")
           and "un /noticia-express te toma hoy ~45 min (estimado)" in (TR.linea_reloj(tb, TR.momento(AHORA)) or ""),
           "a medida: su reloj es el de construir (90 min estimados; 12 h de vida = 8 veces → ventana 3), no los 45 de una plantilla (16 veces → 4): %s %s" % (cb.get("reloj"), cb.get("partes")))
        ok(tb.get("formato", {}).get("flujo") == "express" and "a_medida" not in tb["formato"] and tb["reloj"]["minutos"] == 45 and not any("a medida" in x for x in tb["avisos"]),
           "con plantilla admitida de su tipo, el express sigue igual (45 min) y `a_medida` no lo decide el explorador: %s" % tb.get("formato"))
        v3m = [{"id": "video3d-m%d" % i, "modo": m, "duracion_s": dur_s, "evento": ev} for i, (m, dur_s, ev) in enumerate(
            [(None, 52, None), ("pueblo", 55, None), (None, 58, None), ("express", 50, {"tipo": "sismo"}), (None, 95, None)], 1)]
        memm = os.path.join(base, "memoria_medida")
        os.makedirs(memm)
        json.dump({"videos3d": v3m}, open(os.path.join(memm, "videos3d.json"), "w", encoding="utf-8"))
        json.dump({"costos": [{"pieza": "video3d-m%d" % i, "flujo": "video3d", "fecha": "2026-12-0%d" % i, "minutos_pieza": m} for i, m in enumerate([80, 100, 90, 35, 300], 1)]},
                  open(os.path.join(memm, "costos.json"), "w", encoding="utf-8"))
        rm = TR.reloj_a_medida(memm)
        ok(rm == {"min": 90, "p75": 100, "n": 3, "origen": "los últimos 3 videos 3D de ≤ 60 s"},
           "reloj a medida: sin express a medida medidos, sale de los 3D de ≤ 60 s que se construyeron (ni el express de plantilla ni el de 95 s): %s" % rm)
        for x, m in zip(v3m[:3], (70, 75, 72)):
            x.update(modo="express", evento={"tipo": "politica", "a_medida": True})
        json.dump({"videos3d": v3m}, open(os.path.join(memm, "videos3d.json"), "w", encoding="utf-8"))
        json.dump({"costos": [{"pieza": "video3d-m%d" % i, "flujo": "video3d", "fecha": "2026-12-0%d" % i, "minutos_pieza": m} for i, m in enumerate([70, 75, 72, 35, 300], 1)]},
                  open(os.path.join(memm, "costos.json"), "w", encoding="utf-8"))
        rm = TR.reloj_a_medida(memm)
        ok(rm["min"] == 72 and rm["origen"] == "los últimos 3 a medida", "reloj a medida: con 3 express a medida medidos, manda su mediana: %s" % rm)
        dv2 = os.path.join(bv, "2026-12-16-083000")
        os.makedirs(dv2)
        with open(os.path.join(dv2, "tendencias_viene.json"), "w", encoding="utf-8") as fh:
            json.dump({"frente": "viene", "tendencias": [cand("final-de-ida-quetzaltenango", "La final de ida en Quetzaltenango: lo que se juega cada uno", frente="viene", cuando="2026-11-20",
                                                              pico="2026-12-17T20:00", vida_h=40, formato=hist, angulo="¿Qué investiga el MP sobre los fondos públicos del estadio de Xelajú?", angulo_poder={"texto": "El MP investiga el uso de fondos públicos en la remodelación del estadio", "url": "https://www.prensalibre.com/n/estadio-fondos"})]}, fh, ensure_ascii=False)
        cod, out = correr(bv, mem, "importar", dv2, ahora="2026-12-16T08:30")
        ok(cod == 0 and "V1. [" in out and "La final de ida en Quetzaltenango: lo que se juega cada uno · pico mañana 20:00 (faltan 35 h 30) · sigue · día 3" in out and "y 1 que viene(n)" in out,
           "lo que viene vuelve a salir («sigue · día N») hasta que pasa su pico:\n%s" % out[-1600:])

        # el pulso: sobre una copia del registro recién importado (a las 15:00, y otra vez a las 22:00)
        bp = os.path.join(base, "pulso")
        os.makedirs(bp)
        shutil.copy(os.path.join(base, "trending.json"), bp)
        dp = os.path.join(bp, "2026-12-14-150000")
        os.makedirs(dp)
        feeds_de_la_tarde(feeds, os.path.join(bp, "feeds"))
        ok(correr(bp, mem, "pulso", "--dir", dp)[0] == 2, "pulso sin senales.json: exit 2")
        cod, out = correr(bp, mem, "senales", "--dir", dp, "--feeds-dir", os.path.join(bp, "feeds"), ahora="2026-12-14T15:00")
        cod, out = correr(bp, mem, "pulso", "--dir", dp, ahora="2026-12-14T15:00")
        P = json.load(open(os.path.join(dp, "pulso.json"), encoding="utf-8"))
        nv = {h["titulo"][:14]: h for h in P["nuevos"]}
        ok(cod == 0 and P["base"] == "2026-12-14-0900" and "frente a la corrida de las 09:00" in out and os.path.exists(os.path.join(dp, "pulso.txt")), "pulso: exit 0 contra la corrida completa del día:\n%s" % out)
        tp = next((h for h in P["nuevos"] if "Tapia" in h["titulo"]), {})
        ok(tp.get("senal") == 34 and tp.get("tendencia") == 4 and tp.get("verificable") == 5 and P["nuevos"][0] is tp and "[34/40]" in out,
           "lo nuevo: la salida de Tapia (2 grupos + Google Trends) = tendencia 4, verificable 5, señal 34 de 40, primero: %s" % {k: tp.get(k) for k in ("senal", "tendencia", "verificable", "grupos", "terminos")})
        ok(any("CONRED" in h["titulo"] for h in P["nuevos"]) and not any("víveres" in h["titulo"] for h in P["nuevos"]) and P["sueltos"] == 1 and "1 hecho(s) más de un solo medio" in out,
           "una alerta suelta de CONRED sí entra; un boletín suelto de un ministerio no: %s" % sorted(nv))
        ok([(h["grupos_antes"], len(h["grupos"])) for h in P["subieron"] if "Portillo" in h["titulo"]] == [(2, 3)] and [t["termino"] for t in P["terminos_nuevos"]] == ["mauricio tapia"],
           "lo que subió (Portillo, de 2 a 3 grupos) y el término nuevo de Google Trends: %s" % [(h["titulo"][:30], h.get("grupos_antes")) for h in P["subieron"]])
        O = {o["id"]: o for o in P["opciones"]}
        ok(O["portillo-condena-confirmada"]["vivo"] == "sube (3 grupos de medios)" and O["portillo-condena-confirmada"]["partes"]["tendencia"] == 5
           and O["portillo-condena-confirmada"]["viral"] > O["portillo-condena-confirmada"]["viral_antes"],
           "una opción de la mañana que ganó cobertura sube: %s" % {k: O["portillo-condena-confirmada"][k] for k in ("vivo", "viral", "viral_antes")})
        ok(O["xelaju-final-apertura-2026"]["vivo"] == "sube (4 grupos de medios)" and O["xelaju-final-apertura-2026"]["viral"] == 91 and O["incendio-mercado-chimaltenango"]["vivo"] == "sin titulares nuevos"
           and O["incendio-mercado-chimaltenango"]["viral"] == O["incendio-mercado-chimaltenango"]["viral_antes"] and O["alcalde-de-mixco-antecedentes"]["vivo"] == "sin titulares nuevos",
           "sube con un cuarto grupo de medios (su tendencia ya estaba en el tope: no pasa de 5); sin titulares nuevos no resta puntos (el pulso no ve X): %s" % {k: v["vivo"] for k, v in O.items()})
        ok(O["una-renuncia-de-hoy"]["partes"]["ventana"] == 3 and O["una-renuncia-de-hoy"]["viral_antes"] - O["una-renuncia-de-hoy"]["viral"] in (2, 3) and "← " in out,
           "la ventana se recalcula con la vida que queda (6 h frente a 45 min = 8 veces → 3): %s" % O["una-renuncia-de-hoy"]["partes"])
        with open(os.path.join(dp, "tendencias_pulso.json"), "w", encoding="utf-8") as fh:
            json.dump({"frente": "pulso", "tendencias": [
                cand("tapia-sale-de-gobernacion", "Mauricio Tapia sale de Gobernación", frente="pulso", senales=[tp.get("id"), "g3"], cuando="2026-12-14T14:00",
                     que_pasa="Gobernación anunció la salida de Mauricio Tapia, su viceministro más antiguo.", vida_h=24,
                     fuentes=[{"medio": "Prensa Libre", "url": "https://www.prensalibre.com/politica/tapia-sale", "fecha": "2026-12-14", "cita": "Gobernación anuncia la salida de Mauricio Tapia"},
                              {"medio": "Emisoras Unidas", "url": "https://emisorasunidas.com/politica/tapia-sale", "fecha": "2026-12-14", "cita": "Mauricio Tapia deja de ser viceministro de Gobernación"}],
                     formato={"flujo": "express_historia", "tema": "Mauricio Tapia sale de Gobernación"}, puntaje={"compartible": 3, "sujeto": 4, "encaje": 3})]}, fh, ensure_ascii=False)
        cod, out = correr(bp, mem, "importar", dp, "--pulso", ahora="2026-12-14T15:10")
        regp2 = json.load(open(os.path.join(bp, "trending.json"), encoding="utf-8"))
        cp = regp2["corridas"][-1]
        Tp = {t["id"]: t for t in cp["tendencias"]}
        ok(cod == 0 and cp["tipo"] == "pulso" and cp["base"] == "2026-12-14-0900" and cp["id"] == "2026-12-14-1500" and regp2["corridas"][0]["tipo"] == "completa" and len(regp2["corridas"]) == 2,
           "importar --pulso: una corrida de tipo pulso con su base:\n%s" % out)
        ok(Tp["tapia-sale-de-gobernacion"]["clase"] == "tendencia" and Tp["xelaju-final-apertura-2026"]["clase"] == "tendencia" and Tp["incendio-mercado-chimaltenango"]["clase"] == "noticia"
           and "señal: EN TENDENCIA · Google Trends «mauricio tapia»" in correr(bp, mem, "top", "--n", "10", ahora="2026-12-14T15:20")[1],
           "en el pulso, lo nuevo es noticia salvo que Google Trends lo confirme (Tapia sí); lo arrastrado conserva su clase: %s" % {k: v.get("clase") for k, v in Tp.items()})
        ok(Tp["tapia-sale-de-gobernacion"]["partes"]["tendencia"] == 4 and Tp["tapia-sale-de-gobernacion"]["viral"] == 72 and "Mauricio Tapia sale de Gobernación · nuevo en el pulso" in out
           and "PULSO (sin X ni TikTok; base: 2026-12-14-0900)" in out and "NOTICIAS NUEVAS desde las 09:00" in out and "YA SE BUSCA (casa con g3)" in out,
           "lo nuevo entra con su puntuación de 0–100 en la misma escala: %s %s" % (Tp["tapia-sale-de-gobernacion"]["partes"], Tp["tapia-sale-de-gobernacion"]["viral"]))
        ok(Tp["xelaju-final-apertura-2026"]["vivo"].startswith("sube") and "portillo-condena-confirmada" in Tp and "Portillo: la corte confirma su condena · sube (3 grupos de medios) (antes " in out
           and [t["viral"] for t in cp["tendencias"]] == sorted((t["viral"] for t in cp["tendencias"]), reverse=True) and correr(bp, mem, "--check")[0] == 0,
           "las opciones de la mañana que siguen vivas van en la misma lista, ordenadas, y el registro es válido")
        cod, out = correr(bp, mem, "top", ahora="2026-12-14T15:20")
        ok(cod == 0 and "PULSO" in out and "1. [91] Xelajú jugará la final del Apertura 2026 · sube (4 grupos de medios)" in out, "top enseña el pulso como la última corrida")
        dq = os.path.join(bp, "2026-12-14-220000")
        os.makedirs(dq)
        correr(bp, mem, "senales", "--dir", dq, "--feeds-dir", os.path.join(bp, "feeds"), ahora="2026-12-14T22:00")
        cod, out = correr(bp, mem, "pulso", "--dir", dq, ahora="2026-12-14T22:00")
        Pq = json.load(open(os.path.join(dq, "pulso.json"), encoding="utf-8"))
        ok(Pq["base"] == "2026-12-14-0900" and {o["id"]: o["vivo"] for o in Pq["opciones"]}["una-renuncia-de-hoy"] == "venció" and "venció (21:00)" in out,
           "el pulso siguiente sigue comparando con la corrida completa, y lo que pasó su límite sale «venció»")
        cod, out = correr(bp, mem, "importar", dq, "--pulso", ahora="2026-12-14T22:05")
        cq = json.load(open(os.path.join(bp, "trending.json"), encoding="utf-8"))["corridas"][-1]
        ok(cod == 0 and "una-renuncia-de-hoy" not in [t["id"] for t in cq["tendencias"]] and any(x["motivo"].startswith("venció") for x in cq["descartadas"]),
           "importar --pulso sin candidatos nuevos: quedan las que siguen vivas y la vencida sale con su motivo")
        ok(correr(bp, mem, "importar", d, "--pulso")[0] == 2, "importar --pulso sin pulso.json: exit 2")

        # el registro
        cod, out = correr(base, mem, "--check")
        ok(cod == 0, "--check del registro: exit 0:\n%s" % out)
        cod, out = correr(base, mem, "importar", d)
        ok(cod == 0 and len(json.load(open(os.path.join(base, "trending.json"), encoding="utf-8"))["corridas"]) == 1, "importar dos veces la misma carpeta reemplaza la corrida")
        cod, out = correr(base, mem, "top", "--n", "2")
        ok(cod == 0 and "1. [91]" in out and "\n3. [" not in out, "top --n 2")
        cod, out = correr(base, mem, "marcar", "xelaju-final-apertura-2026", "--estado", "producida")
        ok(cod == 2, "marcar producida sin --pieza: exit 2")
        cod, out = correr(base, mem, "marcar", "xelaju-final-apertura-2026", "--estado", "producida", "--pieza", "videos3d/2026-12-10-volcan-de-fuego-ceniza-antigua")
        ok(cod == 0 and "→ producida" in out, "marcar producida con --pieza")
        cod, out = correr(base, mem, "tiempos")
        ok(cod == 0 and "/historia                  mediana 1 h 25 · 1 de cada 4, más de 1 h 40 · los últimos 4 medidos (de 4)" in out and "videos salidos de una tendencia: 1" in out
           and "reloj 3 h 20 = agentes 2 h + producir 15 min + espera 1 h 05 · lo más largo: video3d-director 1 h 30, video-critico 30 min" in out,
           "tiempos: la mediana por formato y en qué se fue el reloj del video salido de una tendencia:\n%s" % out)
        cod, out = correr(base, mem, "calibrar")
        ok(cod == 0 and "n = 1 (< 3)" in out and "hipótesis" in out and "87,000" in out, "calibrar con una sola medición lo dice como hipótesis:\n%s" % out)
        cod, out = correr(base, mem, "excluir")
        ex = json.loads(out)
        ok(cod == 0 and any(e.startswith("[video3d 2026-12-10]") for e in ex) and any(e.startswith("[saturado en el feed") and "«mercad»" in e for e in ex)
           and any(e.startswith("[producida") for e in ex), "excluir: lo producido, lo saturado y lo ya producido desde una tendencia")

        # ola 2: el expediente, «en producción» y marcar sola
        regp = os.path.join(base, "trending.json")
        trab = os.path.join(base, "sesiones", "express-renuncia-ministro")
        os.makedirs(trab)
        cod, out = correr(base, mem, "expediente", "una-renuncia-de-hoy", "--trabajo", trab)
        cod, outp = correr(base, mem, "expediente", "portillo-condena-confirmada")
        ok(cod == 0 and "Titulares de otros medios sobre lo mismo (SIN ABRIR: empieza por aquí para la segunda fuente):" in outp
           and "prensalibre.com (2026-12-13) https://www.prensalibre.com/guatemala/justicia/portillo-condena — «Corte confirma la condena de Portillo por lavado de dinero»" in outp,
           "el expediente lleva los titulares de respaldo como pistas, con su enlace directo:\n%s" % outp[-600:])
        ok(cod == 0 and "Comando: /noticia-express-historia renuncia el ministro de Comunicaciones tendencia:una-renuncia-de-hoy" in out
           and "— «una cita literal de la nota»" in out and "Reloj: listo en ≤ 4 h" in out and "queda en producción" in out, "expediente --trabajo: el comando con tendencia:<id>, las citas y el reloj:\n%s" % out)
        TJ = json.load(open(os.path.join(trab, "tendencia.json"), encoding="utf-8"))
        ok(TJ["id"] == "una-renuncia-de-hoy" and TJ["corrida"] == "2026-12-14-0900" and len(TJ["fuentes"]) == 2 and TJ["fuentes"][0]["cita"] and os.path.exists(os.path.join(trab, "tendencia.md")),
           "tendencia.json y tendencia.md quedan en la sesión del video")
        Lx = TR.lineas_expediente(trab)
        ok(any("PISTAS" in x for x in Lx) and any("prensalibre.com/n/una-renuncia-de-hoy" in x and "«una cita literal de la nota»" in x for x in Lx)
           and any("listo antes de 2026-12-14 13:00 (límite 2026-12-14 21:00)" in x for x in Lx) and TR.lineas_expediente(base) == [],
           "el bloque para el digesto del investigador trae las fuentes como pistas y el reloj; sin tendencia.json, nada: %s" % Lx)
        import historia as HI
        ok(HI.lineas_tendencia(trab) == Lx and HI.lineas_tendencia(base) == [], "historia.py (y explica.py por él) añade ese bloque a su digesto")
        cod, out = correr(base, mem, "top", "--n", "10")
        cod2, out2 = correr(base, mem, "excluir")
        ok("En producción: «Renuncia el ministro de Comunicaciones» (" in out and "] Renuncia el ministro de Comunicaciones" not in out
           and any(e.startswith("[en producción desde 2026-12-14]") for e in json.loads(out2)),
           "una tendencia con expediente sale de las opciones a su renglón «En producción», y en excluir:\n%s" % out[-500:])
        ok("Ya salieron de esta lista: «Xelajú jugará la final del Apertura 2026» → videos3d/2026-12-10-volcan-de-fuego-ceniza-antigua" in out and "] Xelajú jugará la final" not in out
           and out.startswith("[trending] 2026-12-14 09:00 · 4 opción(es)"), "lo ya producido tampoco ocupa lugar: va en «Ya salieron de esta lista»:\n%s" % out[:300])
        cod, outq = correr(base, mem, "pregunta")
        Q = json.loads(outq)
        ok(cod == 0 and Q["pregunta"]["header"] == "Producir" and len(Q["pregunta"]["options"]) == 4 and Q["pregunta"]["options"][-1]["label"] == "Ninguna por ahora"
           and Q["pregunta"]["options"][0]["label"].endswith("(Recomendado)") and all(len(o["label"]) <= 60 for o in Q["pregunta"]["options"])
           and not any("Xelajú" in o["label"] or "Renuncia" in o["label"] for o in Q["pregunta"]["options"]),
           "pregunta: 3 opciones libres + «Ninguna por ahora», la recomendada primero y sin lo producido ni lo que está en producción: %s" % [o["label"] for o in Q["pregunta"]["options"]])
        e1 = Q["arranque"]["1"]
        ok(e1["skill"] in ("video-3d", "historia", "explica", "noticia-express-historia") and e1["args"].endswith(" tendencia:" + e1["id"]) and "puntos · " in Q["pregunta"]["options"][0]["description"]
           and "listo en ≤" in Q["pregunta"]["options"][0]["description"] and "límite:" in Q["pregunta"]["options"][0]["description"],
           "pregunta: cada etiqueta dice con qué skill y qué args arrancar (tendencia:<id>) y su descripción trae puntos, clase, comando y reloj: %s" % e1)
        ok(TR.mismo_tema({"titulo": "Estado de sitio: llega a Escuintla y San Marcos", "que_pasa": "El Ejecutivo lo extiende a Escuintla, Ixchiguán y Tajumulco.", "formato": {"tema": "x"}},
                         {"titulo": "Estado de sitio ampliado: qué hace el Congreso", "que_pasa": "El decreto que lo amplía a Escuintla y a Ixchiguán va al pleno.", "formato": {"tema": "y"}})
           and not TR.mismo_tema({"titulo": "Mauricio Tapia sale de Antigua GFC", "que_pasa": "x", "formato": {}}, {"titulo": "Ricardo Falla gana el Premio Asturias", "que_pasa": "y", "formato": {}}),
           "mismo_tema(): dos opciones que comparten dos nombres propios son el mismo tema")
        ok(correr(base, mem, "expediente", "no-existe")[0] == 1 and correr(base, mem, "expediente", "una-renuncia-de-hoy", "--trabajo", os.path.join(base, "no-hay"))[0] == 2,
           "expediente: un id que no existe sale 1 y una sesión que no existe sale 2")
        lig = lambda *a, **k: TR.ligar_pieza(*a, registro=regp, memoria=mem, **k)   # noqa: E731
        r1 = lig("express_historia", "express-renuncia-ministro", "express-historia/2026-12-14-renuncia-ministro", tema="otra cosa distinta", slug="renuncia-ministro",
                 ahora=TR.momento("2026-12-14T10:00"))
        t1 = next(t for t in json.load(open(regp, encoding="utf-8"))["corridas"][0]["tendencias"] if t["id"] == "una-renuncia-de-hoy")
        ok(r1 == {"estado": "marcada", "ids": ["una-renuncia-de-hoy"], "a_tiempo": "a tiempo"} and t1["estado"] == "producida" and t1["pieza"] == "express-historia/2026-12-14-renuncia-ministro"
           and t1["entregada"] == "2026-12-14T10:00" and "en_produccion" not in t1, "ligar_pieza por la sesión del expediente (aunque el tema no case): producida, con su hora y a tiempo: %s" % r1)
        ok(lig("express_historia", "express-renuncia-ministro", "express-historia/2026-12-14-renuncia-ministro", slug="renuncia-ministro")["estado"] == "ya", "ligar la misma pieza otra vez: «ya»")
        ok(lig("sabias", "x", "datos/2026-12-14-x/video", tema="Incendio en el mercado de Chimaltenango")["estado"] == "nada", "un flujo que no sale de una tendencia no marca nada")
        with open(regp, encoding="utf-8") as fh:
            doble = json.load(fh)
        doble["corridas"][0]["tendencias"].append(dict(next(t for t in doble["corridas"][0]["tendencias"] if t["id"] == "incendio-mercado-chimaltenango"), id="incendio-mercado-otra-vez"))
        with open(os.path.join(base, "doble.json"), "w", encoding="utf-8") as fh:
            json.dump(doble, fh, ensure_ascii=False)
        ra = TR.ligar_pieza("video3d", "p", "videos3d/2026-12-15-incendio-mercado-chimaltenango", tema="Incendio en el mercado de Chimaltenango", slug="incendio-mercado-chimaltenango",
                            registro=os.path.join(base, "doble.json"), memoria=mem, ahora=TR.momento("2026-12-15T23:00"))
        ok(ra["estado"] == "ambigua" and sorted(ra["ids"]) == ["incendio-mercado-chimaltenango", "incendio-mercado-otra-vez"], "dos tendencias casan por tema: no marca ninguna: %s" % ra)
        import contextlib
        import io
        import memoria as ME
        real, buf = TR.REGISTRO, io.StringIO()
        TR.REGISTRO = regp
        try:
            with contextlib.redirect_stdout(buf):
                ME.marcar_agenda("video3d", "2026-12-15-incendio-mercado-chimaltenango", "videos3d/2026-12-15-incendio-mercado-chimaltenango",
                                 tema="Incendio en el mercado de Chimaltenango", slug="incendio-mercado-chimaltenango", fixture=True)
                ME.marcar_tendencia("video3d", "2026-12-15-incendio-mercado-chimaltenango", "videos3d/2026-12-15-incendio-mercado-chimaltenango",
                                    tema="Incendio en el mercado de Chimaltenango", slug="incendio-mercado-chimaltenango")
        finally:
            TR.REGISTRO = real
        t2 = next(t for t in json.load(open(regp, encoding="utf-8"))["corridas"][0]["tendencias"] if t["id"] == "incendio-mercado-chimaltenango")
        ok(buf.getvalue().count("trending: incendio-mercado-chimaltenango queda producida") == 1 and t2["estado"] == "producida" and t2["pieza"].startswith("videos3d/2026-12-15-incendio"),
           "memoria.py marca sola la tendencia que casa por tema (una maqueta no marca nada): %s" % buf.getvalue())
        with open(regp, encoding="utf-8") as fh:
            tarde = json.load(fh)
        next(t for t in tarde["corridas"][0]["tendencias"] if t["id"] == "xelaju-final-apertura-2026")["entregada"] = "2026-12-18T12:00"
        with open(regp, "w", encoding="utf-8") as fh:
            json.dump(tarde, fh, ensure_ascii=False, indent=1)
        cod, out = correr(base, mem, "calibrar")
        ok(cod == 0 and "entregado fuera de tiempo (27 h después del límite; sin publicación medida)" in out and "el reloj: 0 a tiempo y 1 después del mejor momento" in out and "hipótesis" in out,
           "calibrar dice si cada video salió a tiempo y, con pocos, lo deja como hipótesis:\n%s" % out)
        ok("por clase (noticia no es tendencia): en tendencia: 29,000 vistas por día de mediana (n = 1)" in out and "con menos de 3 por clase es una hipótesis" in out,
           "calibrar compara las vistas por clase y, con pocos, lo deja como hipótesis:\n%s" % out)
        ok(correr(base, mem, "--check")[0] == 0, "el registro sigue válido con expediente, en producción y entregada")

        # v3 · medir de verdad
        ok("vida de la tendencia: todavía no hay ninguna cerrada" in out and TR.primera_publicacion(mem) == {("video3d", "2026-12-10-volcan-de-fuego-ceniza-antigua"): TR.momento("2026-12-10T09:00")},
           "calibrar dice la vida observada (aún sin datos) y primera_publicacion() lee la hora de publicación de métricas")
        tt = {"vida_h": 12, "entregada": "2026-12-14T19:00"}
        cc = {"fecha": "2026-12-14", "hora": "08:00"}
        ok(TR.a_tiempo_de(tt, cc)[0] == "pasado el mejor momento" and TR.a_tiempo_de(tt, cc, TR.momento("2026-12-15T09:00"))[0] == "fuera de tiempo"
           and TR.a_tiempo_de(tt, cc, TR.momento("2026-12-14T11:00"))[0] == "a tiempo",
           "«a tiempo» se mide contra la publicación real cuando se conoce (entregado a las 19:00 pero publicado al día siguiente = fuera de tiempo)")
        regv = {"corridas": [
            {"id": "a", "fecha": "2026-12-14", "hora": "08:00", "tendencias": [{"id": "t1", "clase": "tendencia", "viral": 70, "vida_h": 72}, {"id": "t2", "clase": "tendencia", "viral": 60, "vida_h": 48}]},
            {"id": "b", "tipo": "pulso", "fecha": "2026-12-14", "hora": "14:00", "tendencias": [{"id": "t1", "clase": "tendencia", "viral": 72, "vida_h": 72}]},
            {"id": "c", "fecha": "2026-12-15", "hora": "08:00", "tendencias": [{"id": "t1", "clase": "noticia", "viral": 50, "vida_h": 72}]}]}
        ok(TR.vida_observada(regv, "t1") == (6.0, True) and TR.vida_observada(regv, "t2") == (0.0, False) and [x[1] for x in TR.trayectoria(regv, "t1")] == ["tendencia", "tendencia", "noticia"],
           "vida observada: t1 tuvo demanda 6 h y volvió a salir ya sin ella (cerrada); t2 dejó la lista sin saberse (no se cuenta): %s" % (TR.vida_observada(regv, "t1"),))
        Sq = {"terminos": [{"id": "x1", "termino": "Ixchiguán y Tajumulco", "de_guatemala": True, "pos": 1, "contexto": ["sitio", "amplia", "escuin"]},
                           {"id": "x2", "termino": "Zacapa e Izabal", "de_guatemala": True, "pos": 2, "contexto": ["sitio", "amplia", "prorro"]},
                           {"id": "x3", "termino": "Portillo", "de_guatemala": True, "pos": 3, "contexto": ["firmes"]},
                           {"id": "x4", "termino": "Licda", "de_guatemala": True, "pos": 4, "contexto": []},
                           {"id": "x5", "termino": "Chivas", "de_guatemala": False, "pos": 5, "contexto": ["bicamp"]}]}
        ok([q["consulta"] for q in TR.consultas_de_tema(Sq)] == ["Ixchiguán y Tajumulco", "Portillo guatemala"],
           "consultas de tema: las dos tendencias de X de Guatemala más altas con contexto, una por historia (Zacapa e Izabal es la misma que la primera): %s" % TR.consultas_de_tema(Sq))
        St = {"fuentes_leidas": {"tiktok": 3}, "consultas_tiktok": ["guatemala hoy", "portillo guatemala", "ixchiguán y tajumulco"],
              "videos": [{"texto": "Alfonso Portillo quiere volver al Congreso con Firmes", "likes": 19900, "horas": 20.0, "consulta": "portillo guatemala"},
                         {"texto": "Portillo y Firmes: lo que dijo Nery Ramos", "likes": 300, "horas": 3.0, "consulta": "portillo guatemala"},
                         {"texto": "Tráfico por compras navideñas", "likes": 8000, "horas": 5.0, "consulta": "guatemala hoy"}]}
        op1 = {"titulo": "Portillo y Firmes: ¿puede volver al Congreso?", "que_pasa": "Alfonso Portillo busca una diputación con Firmes y Nery Ramos.", "angulo": "x", "formato": {"tema": "Portillo"}}
        op2 = {"titulo": "Estado de sitio llega a Ixchiguán y Tajumulco", "que_pasa": "El Ejecutivo lo amplía a Escuintla, Ixchiguán y Tajumulco.", "angulo": "x", "formato": {"tema": "estado de sitio"}}
        k1, k2 = TR.tiktok_de(op1, St), TR.tiktok_de(op2, St)
        ok(k1 == {"n": 2, "likes_max": 19900, "horas_min": 3.0, "buscado": "portillo guatemala"} and k2 == {"n": 0, "likes_max": 0, "horas_min": 0, "buscado": "ixchiguán y tajumulco"}
           and "ya hay 2 video(s) de ≤ 72 h sobre esto (el mayor, 19,900 «me gusta»; el más nuevo, hace 3 h)" == TR.linea_tiktok({"tiktok": k1})
           and TR.linea_tiktok({"tiktok": k2}) == "se buscó «ixchiguán y tajumulco» y no hay videos de ≤ 72 h: nadie lo ha hecho todavía"
           and TR.tiktok_de(op1, {"fuentes_leidas": {"tiktok": "no leída"}}) is None and TR.linea_tiktok({"tiktok": {"n": 0, "likes_max": 0, "horas_min": 0, "buscado": None}}) is None,
           "TikTok por tema: cuántos videos hay ya sobre la opción, o que se buscó y nadie lo ha hecho; sin búsqueda de tema, cero videos no dice nada: %s %s" % (k1, k2))
        cod, outc = correr(base, mem, "consultas", "--dir", d)
        ok(cod == 0 and "search/video?q=guatemala%20hoy" in outc and "search/video?q=guatemala%20noticias" in outc and "· tema: «" in outc,
           "consultas --dir imprime las URL de TikTok: las dos genéricas y las de tema:\n%s" % outc)

        # TR7: sin deporte, salvo por corrupción o política (usuario, 2026-12-20)
        ok(TR.es_deporte("Xelajú MC, campeón del Apertura 2026: la octava luna") and TR.es_deporte("Matt Evans pelea el Gol del Año de Concacaf")
           and TR.es_deporte("Raphinha firma un doblete y el Barcelona cierra con una goleada") and TR.deporte_fuera("Linares", "xelaju brauli munici apertu campeo")
           and not TR.es_deporte("Llegan 120 deportados en un vuelo de la Fuerza Aérea") and not TR.es_deporte("La estadística del INE sobre empleo")
           and not TR.es_deporte("Municipalidad de Mixco cierra el relleno sanitario") and not TR.es_deporte("El Ministerio de Comunicaciones abre la licitación")
           and not TR.es_deporte("Que entren los diputados: la sesión contra el veto") and TR.es_poder("La CDAG y el Comité Olímpico ante el Congreso")
           and not TR.deporte_fuera("La CDAG pide fondos públicos para el estadio") and not TR.es_poder("Goleada contra la Real Sociedad"),
           "TR7: qué es deporte (y qué no: deportados, estadística, la municipalidad, el ministerio) y qué lo vuelve político")
        ok(TR.tr7({"titulo": "Portillo y Firmes", "que_pasa": "Busca una diputación", "angulo": "x", "formato": {"tema": "Portillo"}}) is None
           and TR.tr7({"titulo": "La CDAG y los fondos públicos del estadio", "que_pasa": "El MP investiga la remodelación del estadio Mario Camposeco", "angulo": "¿Qué investiga el MP?",
                       "formato": {"tema": "fondos del estadio"}, "angulo_poder": {"texto": "El MP investiga fondos públicos del estadio", "url": "https://lahora.gt/n/x"}}) is None
           and TR.tr7({"titulo": "La CDAG y los fondos públicos del estadio", "que_pasa": "El MP investiga", "angulo": "x", "formato": {"tema": "estadio"},
                       "angulo_poder": {"texto": "El equipo celebra su título en la plaza", "url": "https://lahora.gt/n/x"}}).startswith("TR7"),
           "TR7: lo que no es deporte pasa; el deporte por corrupción con angulo_poder pasa; un angulo_poder que no es de poder no")
        Sd = {"terminos": [{"id": "x1", "termino": "Linares", "de_guatemala": True, "pos": 1, "contexto": ["xelaju", "campeo", "apertu"], "linea": "Tendencia en Guatemala"},
                           {"id": "x2", "termino": "Mixco", "de_guatemala": True, "pos": 6, "contexto": ["allana", "cristo"], "linea": "Tendencia en Guatemala"}],
              "hechos": [{"id": "h1", "titulo": "Raphinha firma un doblete y el Barcelona despide el año con una goleada", "claves": ["raphin", "doblet", "barcel", "golead"],
                          "grupos": ["a", "b", "c", "d", "e"], "dominios": ["a"], "de_guatemala": True, "terminos": []}]}
        ok([x["titulo"] for x in TR.senales_sin_opcion(Sd, [], [], [], [])] == ["«Mixco»"] and [q["termino"] for q in TR.consultas_de_tema(Sd)] == ["Mixco"],
           "TR7: el deporte no sale en «nadie cubrió» ni pide repesca, y no se busca en TikTok")
        ok("x1 «Xelajú»" in txt_de(d) and "DEPORTE (TR7)" in txt_de(d) and "DEPORTE (TR7, usuario 2026-12-20)" in txt_de(d),
           "TR7: el digesto marca el deporte (el explorador lo ve, pero solo lo propone por corrupción o política)")

        # el segundo día
        d2 = os.path.join(base, "2026-12-15-083000")
        os.makedirs(d2)
        with open(os.path.join(d2, "tendencias_poder.json"), "w", encoding="utf-8") as fh:
            json.dump({"frente": "poder", "tendencias": [
                cand("xelaju-final-apertura-2026", "Xelajú jugará la final del Apertura 2026", frente="poder", cuando="2026-12-15T07:00", angulo="¿Qué investiga el MP sobre los fondos públicos del estadio de Xelajú?", angulo_poder={"texto": "El MP investiga el uso de fondos públicos en la remodelación del estadio", "url": "https://www.prensalibre.com/n/estadio-fondos"}),
                cand("municipal-busca-la-copa-34", "Municipal busca su copa 34 ante Xelajú", frente="poder", cuando="2026-12-15T07:00",
                     que_pasa="Municipal y Xelajú MC juegan la final del Torneo Apertura 2026 en El Trébol."),
                cand("fifa-suspende-sin-fuente", "La FIFA y la final del Apertura: ¿qué decide el Congreso?", frente="poder", cuando="2026-12-15T07:00",
                     que_pasa="Diputados del Congreso discuten la ley del deporte antes de la final del Apertura 2026."),
                cand("portillo-condena-confirmada", "Portillo: la corte confirma su condena", frente="poder", cuando="2026-12-15T07:00",
                     formato={"flujo": "explica", "tema": "qué cambia con la condena de Portillo"})]}, fh, ensure_ascii=False)
        cod, out = correr(base, mem, "importar", d2, ahora="2026-12-15T08:30")
        reg = json.load(open(os.path.join(base, "trending.json"), encoding="utf-8"))
        c2 = reg["corridas"][-1]
        T2 = {t["id"]: t for t in c2["tendencias"]}
        ok(cod == 0 and len(reg["corridas"]) == 2 and T2["portillo-condena-confirmada"]["sigue"] == 2 and "Portillo: la corte confirma su condena · sigue · día 2" in out,
           "segundo día: lo propuesto ayer y vuelto a proponer «sigue · día 2»:\n%s" % out)
        ok(sorted(T2) == ["alcalde-de-mixco-antecedentes", "fuego-alerta-de-ceniza-hoy", "portillo-condena-confirmada"] and T2["alcalde-de-mixco-antecedentes"]["sigue"] == 2
           and T2["fuego-alerta-de-ceniza-hoy"]["partes"]["ventana"] == 1 and T2["fuego-alerta-de-ceniza-hoy"]["viral"] < T2["fuego-alerta-de-ceniza-hoy"]["viral_antes"],
           "arrastre: lo propuesto ayer que nadie repitió y no ha vencido sigue en la lista con la ventana al día; lo producido y lo vencido no: %s" % sorted(T2))
        ok(any(x["motivo"].startswith("TR5 ya producida") for x in c2["descartadas"]), "segundo día: lo ya producido desde una tendencia no vuelve")
        D2 = {x["id"]: x["motivo"] for x in c2["descartadas"]}
        ok(D2.get("municipal-busca-la-copa-34", "").startswith("TR7 deporte") and "no es de corrupción ni político" in D2["municipal-busca-la-copa-34"]
           and D2.get("fifa-suspende-sin-fuente", "").startswith("TR7 deporte") and "sin angulo_poder" in D2["fifa-suspende-sin-fuente"]
           and "no es de corrupción" not in D2["fifa-suspende-sin-fuente"],
           "TR7 (usuario, 2026-12-20): un partido se descarta; con ángulo político pero sin angulo_poder con su fuente, también: %s" % {k: D2.get(k) for k in ("municipal-busca-la-copa-34", "fifa-suspende-sin-fuente")})
        cod, out = correr(base, mem, "marcar", "portillo-condena-confirmada", "--estado", "descartada", "--nota", "no me interesa")
        d3 = os.path.join(base, "2026-12-16-083000")
        os.makedirs(d3)
        shutil.copy(os.path.join(d2, "tendencias_poder.json"), d3)
        cod, out = correr(base, mem, "importar", d3, ahora="2026-12-16T08:30")
        c3 = json.load(open(os.path.join(base, "trending.json"), encoding="utf-8"))["corridas"][-1]
        ok(cod == 0 and "la descartaste el 2026-12-15: no me interesa" in out and [t["id"] for t in c3["tendencias"]] == ["alcalde-de-mixco-antecedentes"] and c3["tendencias"][0]["sigue"] == 3,
           "tercer día: lo descartado no vuelve en 14 días; queda lo que sigue vivo de antes (día 3):\n%s" % out)

        # un registro malo
        malo = json.load(open(os.path.join(base, "trending.json"), encoding="utf-8"))
        malo["corridas"][0]["tendencias"][0]["viral"] = 150
        malo["corridas"][0]["tendencias"][1]["estado"] = "publicada"
        with open(os.path.join(base, "malo.json"), "w", encoding="utf-8") as fh:
            json.dump(malo, fh, ensure_ascii=False)
        r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "trending.py"), "--registro", os.path.join(base, "malo.json"), "--check"], capture_output=True, text=True, cwd=RAIZ)
        ok(r.returncode == 1 and "viral no es un entero de 0 a 100" in r.stdout and "estado ∉" in r.stdout, "--check rechaza un viral de 150 y un estado inventado:\n%s" % r.stdout)
        ok([huella(p) for p in reales] == antes, "nada tocó ideas/trending.json ni memoria/ reales")
    finally:
        shutil.rmtree(base, ignore_errors=True)
    if FALLAS:
        print("%d de %d pruebas fallaron" % (len(FALLAS), N))
        return 1
    print("OK trending: %d pruebas" % N)
    return 0


if __name__ == "__main__":
    sys.exit(main())
