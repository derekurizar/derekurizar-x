#!/usr/bin/env python3
"""Registra un hilo terminado en memoria/ (lo usa el productor al cerrar) y consulta series.

--registrar <sesion> --ruta <ruta relativa> [--estado listo|incompleto] [--hook <hook_tipo>] [--dry-run]
  Lee <sesion>/guion.json (slug, fecha, paleta, hook_tipo, sintesis.tesis, tuits),
  encuadre.json (tema), <ruta>/datos.json y <sesion>/hallazgos_*.json.
  Añade o actualiza en memoria/hilos.json → hilos[]
    {id: "<fecha>-<slug>", fecha, slug, tema, tesis, paleta, n_tuits, ruta, estado, hook_tipo, modo}
  (hook_tipo: el nombre del gancho de guion.json; --hook lo sobrescribe y debe ser uno
  de los ocho nombres de ensamblar.HOOKS; modo: guion.modo, hilo | explica | perfil). En memoria/fuentes.json:
  · series[]  ← cifras de datos.json con tipo "serie" y n_puntos ≥ 5 (dedup por url +
    nombre): nombre=concepto, fuente, url, formato (por la extensión de la url; "html" si
    no se sabe), unidad, desde, hasta, frecuencia inferida, nota.
  · fuentes[] ← fuentes con nivel "primaria" de hallazgos_*.json que no existan aún
    (dedup por dominio y por nombre/alias): categoria "auto", rating 8, temas del eje y
    del tema, nota "hallada en <id>: <url>".
  · ideas     ← si encuadre.json trae idea_id, el registro lo guarda y la idea de
    ideas/banco.json pasa a «hecha» (estado listo) o «en_curso» (incompleto) vía
    scripts/ideas.py. En sesiones smoke/fixture la idea no se toca.
  · nota      ← cada vacío de hallazgos_*.json que mencione el alias de una fuente
    conocida se anexa a su nota como "· [<fecha>] <vacío>" (sin duplicar).
  Rechaza rutas absolutas (exit 2). --dry-run imprime sin escribir.

  Modo DATO (guion.tipo == "dato", lo produce /dato): el registro va a memoria/datos.json → datos[]
    {id: "<fecha>-<slug>", fecha, slug, tema, pista, dato, cifra_id, valor_final, unidad, fuente,
     plantilla, paleta, hook_tipo, modo (dato | vs | mapa | antes), ruta, estado}
    (dato = titular en una línea; cifra_id = la cifra de la tarjeta; fuente = la del pie), leídos de
    <ruta>/dato.json y <ruta>/datos.json. Series y fuentes van a memoria/fuentes.json igual que en un
    hilo. El banco de ideas NO se toca (/dato no usa ideas).

  Modo INVESTIGACIÓN (guion.modo == "investigacion", lo produce /investigacion): el hilo se registra igual en
    memoria/hilos.json (modo investigacion, ruta investigacion/<fecha>-<slug>/hilo) y, con --informe <dir>, el
    informe va a memoria/informes.json → informes[]
    {id: "<fecha>-<slug>", fecha, slug, tema, tesis, paleta, numero, n_paginas, n_figuras, ruta_informe,
     ruta_hilo, hilo_id, estado, modo (investigacion | desde)}
    (numero = informe.json meta.numero; fecha y slug, del nombre de la carpeta <fecha>-<slug>; hilo_id, el id del
    hilo en hilos.json). --solo-informe registra solo el informe sobre un hilo YA registrado (flujo desde:<slug>):
    el hilo no se toca ni se funden series. Un numero ya usado por otro informe es error.

--video <hilos/<fecha>-<slug>/video> [--estado listo|incompleto] [--dry-run]
  Registra el video de /video (lee el guion.json de entrega que escribe scripts/video.py entregar) en
  memoria/videos.json → videos[] {id, fecha, slug, hilo_id, tema, paleta, duracion, duracion_s, n_escenas,
  musica, creditos_voz, ruta_video, ruta_hilo, estado, frases {promesa, gancho, aperturas[], pregunta, cierre, cierre_tipo, cierre_forma, cierre_mecanismo, familia, visual, animaciones[],
  gancho_elegido_por, gancho_recomendado, gancho_id, cierre_elegido_por, cierre_recomendado, cierre_id (quién eligió el gancho y
  el cierre: usuario | critico | propio, y qué recomendaba el crítico; solo si el guion lo guardó)}}; un id
--historia <historias/<fecha>-<slug>> [--estado listo|incompleto] [--dry-run]
  memoria/historias.json → historias[] {id (= <fecha>-<slug>), slug, tema, fecha, ruta, arco, paleta, musica,
  duracion_s, creditos_voz, estado, frases {… como en --video}}; registrar el mismo slug reemplaza. historia.py lo lee
  para avisar si la historia ya se contó, rotar la familia y el visual del gancho, el cierre, las animaciones y la
  música, y para las frases ya usadas (C11).
  repetido se actualiza (conserva su fecha). video.py lo lee para rotar
  la música de cada paleta.

--explica <explicaciones/<fecha>-<slug>> [--estado listo|incompleto] [--dry-run]
  memoria/explicaciones.json → explicaciones[] {id (= <fecha>-<slug>), slug, tema, fecha, ruta, mecanismo, duracion, modo
  (explica),
  paleta, musica, duracion_s, creditos_voz, estado, frases {… como en --video}}; registrar el mismo slug reemplaza.
  explica.py lo lee para avisar si el tema ya se explicó, rotar gancho, cierre, animaciones y música, y para las frases
  ya usadas (C11).

--congreso <congreso/<fecha>-<slug>> [--estado listo|incompleto] [--dry-run]
  memoria/congreso.json → congreso[] {id (= congreso-<slug>), slug, fecha, ruta, iniciativa, ley, votacion, nombrados,
  paleta, musica, duracion_s, creditos_voz, estado, frases}; el mismo slug reemplaza (conserva «publicado»).
--express-historia <express-historia/<fecha>-<slug>> [--estado listo|incompleto] [--dry-run]
  memoria/express_historia.json → express_historia[] {id (= express-<slug>), slug, tema, fecha, ruta, modo (= express: un
  extra en /agenda), evento {tipo, que, cuando, donde, corte, minutos, a_medida?}, paleta, musica, duracion_s, creditos_voz, estado,
  frases}; el mismo slug reemplaza (conserva «publicado»). Una maqueta (fixture) no se registra.
--video3d <videos3d/<fecha>-<slug>> [--estado listo|incompleto] [--dry-run]
  memoria/videos3d.json → videos3d[] {id (= video3d-<slug>), slug, tema, fecha, ruta, estilo, motor, set, idea_visual,
  gancho {id, familia, texto}, cierre {id, final}, paleta, musica, duracion_s, creditos_voz, desde, estado}; registrar
  el mismo video reemplaza. Un /teatrino (motor teatrino) lleva además objeto y mundos_teatro, sin estilo ni set. video3d.py lo lee para rotar la familia del gancho y mostrar los estilos ya usados (M21).

--sabias <datos/<fecha>-<slug>/video> [--estado listo|incompleto] [--dry-run]
  memoria/sabias.json → sabias[] {id (= sabias-<slug>), slug, tema, fecha, ruta, dato, paleta, musica, duracion_s,
  creditos_voz, estado, frases {gancho, cierre, cierre_tipo, cierre_forma, cierre_mecanismo, visual, apoyo}}; registrar
  el mismo dato reemplaza. sabias.py lo lee para rotar el visual del gancho y el apoyo (S3) y para las frases ya usadas.
  El cierre (F7) y la música rotan contra TODOS los registros de video (video.piezas_feed), este incluido.

--carrusel <<carpeta del original>/carrusel> [--estado listo|incompleto] [--dry-run]
  memoria/carruseles.json → carruseles[] {id (= carrusel-<slug>), slug, tema, fecha, ruta, origen {tipo, ruta}, paleta,
  palabra_clave, portada_forma, n_laminas, formatos, estado}; un carrusel por original: registrar el mismo original
  reemplaza. carrusel.py lo lee para avisar si el original ya tiene carrusel y para la rotación de la portada (CA8).
  Un carrusel de prueba (fixture) no se registra (solo --dry-run).

--serie <series/<fecha>-<slug>> [--dry-run]
  memoria/series.json → series[] {id (= <fecha>-<slug>), slug, tema, motor (historia|explica), fecha, carpeta, n_partes, paleta,
  musica, version_plan, estado, partes[] {n, titulo, estado, ruta, duracion_s; una parte entregada además musica y frases
  {… como en --video}: video.py las lee para la música y la rotación del feed (R9, F7, P3)}}; registrar la misma serie reemplaza.

--youtube <series/<fecha>-<slug>/youtube> [--dry-run]
  memoria/youtube.json → videos[] {id (= youtube-<slug>), slug, tema, serie, carpeta, fecha, duracion_s, titulo, capitulos[]
  {numero, titulo, parte, t}, paleta, musica[], creditos_voz, partes[], estado}; registrar el mismo video reemplaza. Un video
  de prueba (fixture) no se registra (solo --dry-run).

--mejoras ARCHIVO.json [--dry-run]
  Las mejoras al framework que encontró una corrida de video (/video, /historia, /explica…; las lista el reporte final) →
  memoria/mejoras.json → mejoras[] {id (mNNN), fecha, flujo, pieza, area, archivo, problema, propuesta, estado,
  tipo_arreglo, clase, gate?, criterio?, excepcion?}. ARCHIVO: {"flujo": "historia", "pieza": "historias/<fecha>-<slug>",
  "mejoras": [{"area", "tipo_arreglo", "clase", "problema", "archivo", "propuesta", …}]} (referencias/fragmentos/mejoras.md).
  tipo_arreglo dice QUÉ arreglo pide: raiz | gate | autoarreglo (código: su archivo no es un .md; el gate nombra su
  `gate`) | ejemplo | guia (texto: la guia lleva `criterio`, por qué el código no puede medirlo) | nada (queda
  «observada»: cuenta su clase y no se aplica; va sin archivo ni propuesta). clase es la falla en 2–6 palabras con
  guiones; las que ya hay salen con --clases [texto]. Una «guia» solo entra cuando su clase ya se vio en otra pieza, o
  con "excepcion": "verdad" | "decision_usuario". La misma clase (o el mismo archivo y problema) que sigue pendiente no
  se repite: suma `veces`.
--costo ARCHIVO.json [--dry-run]
  Lo que midió scripts/costo.py de una corrida de Workflow (m214; lo llama `costo.py --registrar`, no se escribe a mano) →
  memoria/costos.json → costos[] {pieza, flujo, run, workflow, fecha, inicio, fin, minutos, agentes, completados, fallbacks,
  tokens {input, output, cache_read, cache_create, total}, herramientas, pico_alto, por_rol {rol: {agentes, tokens, salida,
  minutos}}, por_modelo {modelo: {agentes, tokens, salida}}, minutos_activos?, minutos_producir?, entrega?, minutos_pieza?,
  registrado} (m590: activos = lo que trabajaron los agentes sin esperas; los agentes sueltos de la sesión son una entrada
  con run «sesion-…» y workflow «sesion»; minutos_pieza ya no cuenta los huecos de más de 30 min). ARCHIVO: una entrada o
  {"costos": [entradas]}. `pieza` (id o slug) se resuelve contra el registro de su flujo (la parte de una serie:
  <serie>-parte-N) y queda con su id; si no está registrada, se guarda como llegó, con aviso. Registrar la misma corrida
  (run) reemplaza. Los créditos de voz no van aquí: son el `creditos_voz` de cada registro. scripts/agenda.py lee los dos
  para las medianas de cada orden de producción (M22 en validate.py).
  Una corrida ya registrada con OTRA pieza no se reasigna sin --reasignar (m362: falla con exit 2 y lo dice).
--quitar-costo RUN [--pieza P] [--dry-run]
  Quita de memoria/costos.json una corrida mal asignada (m351, m359, m338): RUN es su id (wf_xxx; basta el comienzo si es
  único). Con --pieza, solo si está ligada a esa pieza (id o slug). Exit 1 si no hay tal corrida.

La agenda al registrar (m063): al registrar un video (--video, --historia, --explica, --sabias, --congreso, --video3d, una
  parte recién entregada con --serie, --youtube), si una agenda que no ha terminado (agenda/<AAAA-Wnn>/agenda.json) tiene UN
  espacio sin producir con ese tema (el mismo criterio de AG4) y de ese formato, queda `producido` con la ruta de la entrega:
  lo escribe scripts/agenda.py (agenda.ligar_pieza, el único que escribe agenda/). Si casan varios espacios no marca ninguno
  y avisa; si no casa ninguno no hace nada. Nunca con --dry-run ni con una maqueta (una entrega en sesiones/ o con
  «fixture» en su guion).

--ver-mejoras [ESTADO]   lista las mejoras (con ESTADO, solo esas; por defecto todas, las pendientes primero)
--clases [TEXTO]         las clases de falla del registro, de la más vista a la menos (con TEXTO, las que lo llevan)
--marcar-mejora ID[,ID…] [--como hecha|descartada|pendiente] [--commit H] [--clase C] [--ambito pieza|framework]
                         cambia el estado, la clase o el ámbito de una o varias mejoras («pieza» = el arreglo de UNA
                         pieza, que no es del framework: --ver-mejoras pendiente --ambito framework no la lista)
--fundir-mejoras ID[,ID…] --en ID [--clase C]   varias pendientes que dicen la misma falla quedan en la de --en

--series "tema"   mismo filtro que scripts/fuentes.py --series
--informes ["tema"] lista los informes registrados (del más reciente al más antiguo; con tema, filtrados) y
                  termina con «siguiente N.º NN» (lo usa /investigacion para numerar)
--datos ["tema"]  lista los datos registrados en memoria/datos.json, del más reciente al más antiguo
                  (con tema, filtrados por palabras clave); lo consulta el investigador de /dato para
                  no repetir un dato y para hook_evitar (el hook_tipo del primero de la lista).

Salida: 0 ok · 1 error · 2 uso incorrecto
"""
import argparse
import glob
import json
import os
import re
import sys
import time

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import fuentes as _fuentes  # noqa: E402
import ideas as _ideas  # noqa: E402  (único escritor de ideas/banco.json)
from ensamblar import HOOKS  # noqa: E402  (los ocho nombres de gancho: una sola lista)
import mejoras_comun as MC  # noqa: E402  (m767, m836, m837: flujos, áreas y parecidas del registro de mejoras)

HILOS = os.path.join(RAIZ, "memoria", "hilos.json")
DATOS = os.path.join(RAIZ, "memoria", "datos.json")
INFORMES = os.path.join(RAIZ, "memoria", "informes.json")
VACIO_INFORMES = {
    "version": 1,
    "_comentario": "Registro de informes de investigación (PDF) producidos por /investigacion. Lo escribe SOLO scripts/memoria.py (--registrar … --informe) desde el productor; `python3 scripts/memoria.py --informes` lista y da el siguiente N.º. estado: borrador | listo | publicado | incompleto · modo: investigacion (flujo completo) | desde (informe sobre un hilo previo).",
    "informes": [],
}
VIDEOS = os.path.join(RAIZ, "memoria", "videos.json")
VACIO_VIDEOS = {
    "version": 1,
    "_comentario": "Registro de videos verticales producidos por /video a partir de un hilo entregado. Lo escribe SOLO scripts/memoria.py --video <hilos/<fecha>-<slug>/video>; scripts/video.py lo lee para rotar la música de cada paleta. estado: listo | publicado | incompleto · duracion: corto | medio | largo.",
    "videos": [],
}
HISTORIAS = os.path.join(RAIZ, "memoria", "historias.json")
VACIO_HISTORIAS = {
    "version": 1,
    "_comentario": "Registro de historias narradas producidas por /historia. Lo escribe SOLO scripts/memoria.py --historia <historias/<fecha>-<slug>>; scripts/historia.py lo lee para no repetir una historia, rotar ganchos, cierres, animaciones y música, y para las frases ya usadas (C11). estado: listo | publicado | incompleto.",
    "historias": [],
}
EXPLICACIONES = os.path.join(RAIZ, "memoria", "explicaciones.json")
VACIO_EXPLICACIONES = {
    "version": 1,
    "_comentario": "Registro de videos explicativos producidos por /explica. Lo escribe SOLO scripts/memoria.py --explica <explicaciones/<fecha>-<slug>>; scripts/explica.py lo lee para no repetir un tema, rotar ganchos, cierres, animaciones y música, y para las frases ya usadas (C11). estado: listo | publicado | incompleto.",
    "explicaciones": [],
}
VIDEOS3D = os.path.join(RAIZ, "memoria", "videos3d.json")
VACIO_VIDEOS3D = {
    "version": 1,
    "_comentario": "Registro de videos 3D («la maqueta que vuela») producidos por /video-3d. Lo escribe SOLO scripts/memoria.py --video3d <videos3d/<fecha>-<slug>>; scripts/video3d.py lo lee para rotar la familia del gancho y para mostrar los estilos ya usados. estado: listo | publicado | incompleto.",
    "videos3d": [],
}
SABIAS = os.path.join(RAIZ, "memoria", "sabias.json")
VACIO_SABIAS = {
    "version": 1,
    "_comentario": "Registro de videos «¿Sabías que…?» producidos por /sabias desde un dato de datos/. Lo escribe SOLO scripts/memoria.py --sabias <datos/<fecha>-<slug>/video>; scripts/sabias.py lo lee para rotar el visual del gancho, el apoyo, el cierre y la música, y para las frases ya usadas. estado: listo | publicado | incompleto.",
    "sabias": [],
}
CONGRESO = os.path.join(RAIZ, "memoria", "congreso.json")
VACIO_CONGRESO = {
    "version": 1,
    "_comentario": "Registro de videos de /congreso (una ley del Congreso en menos de un minuto). Lo escribe SOLO scripts/memoria.py --congreso <congreso/<fecha>-<slug>>; scripts/congreso.py lo lee para rotar la familia del gancho, el cierre y la paleta. estado: listo | publicado | incompleto.",
    "congreso": [],
}
EXPRESS_HISTORIA = os.path.join(RAIZ, "memoria", "express_historia.json")
VACIO_EXPRESS_HISTORIA = {
    "version": 1,
    "_comentario": "Registro de videos de /noticia-express-historia (un hecho que acaba de pasar, en 2D sobre la mesa de archivo, ≤ 60 s). Lo escribe SOLO scripts/memoria.py --express-historia <express-historia/<fecha>-<slug>>. modo: express (en /agenda es un extra, fuera del tope de videos al día). evento.corte: hasta qué hora valen los datos preliminares. estado: listo | publicado | incompleto.",
    "express_historia": [],
}
CARRUSELES = os.path.join(RAIZ, "memoria", "carruseles.json")
VACIO_CARRUSELES = {
    "version": 1,
    "_comentario": "Registro de carruseles (láminas 4:5 y 9:16) producidos por /carrusel desde un hilo o un dato entregados. Lo escribe SOLO scripts/memoria.py --carrusel <<original>/carrusel>; scripts/carrusel.py lo lee para avisar si el original ya tiene carrusel y rotar la forma de la portada (CA8). Un carrusel por original. estado: listo | publicado | incompleto.",
    "carruseles": [],
}
MEJORAS = os.path.join(RAIZ, "memoria", "mejoras.json")
SERIES = os.path.join(RAIZ, "memoria", "series.json")
VACIO_SERIES = {
    "version": 1, "_comentario": "Series de /serie: una por tema, con sus partes. Lo escribe scripts/memoria.py --serie.",
    "series": [],
}
YOUTUBE = os.path.join(RAIZ, "memoria", "youtube.json")
VACIO_YOUTUBE = {
    "version": 1, "_comentario": "Videos largos de YouTube de /youtube-long (una serie entregada en 16:9). Lo escribe scripts/memoria.py --youtube.",
    "videos": [],
}
VACIO_MEJORAS = {
    "version": 1,
    "_comentario": "Mejoras al framework que encontró cada corrida de video (el reporte final las lista). Lo escribe SOLO scripts/memoria.py --mejoras <archivo.json>; se consultan con --ver-mejoras y --clases y se cierran con --marcar-mejora ID --como hecha|descartada. estado: pendiente | hecha | descartada | observada (tipo_arreglo «nada»).",
    "mejoras": [],
}
ESTADOS_MEJORA = MC.ESTADOS   # pendiente | hecha | descartada | observada (una de tipo «nada»)
COSTOS = os.path.join(RAIZ, "memoria", "costos.json")
VACIO_COSTOS = {
    "version": 1,
    "_comentario": "Lo que midió scripts/costo.py de cada corrida de Workflow (tokens, minutos, agentes por rol y por modelo), ligado a su pieza. Lo escribe SOLO scripts/memoria.py --costo ARCHIVO (lo llama `costo.py --registrar --pieza P --flujo F`); registrar la misma corrida reemplaza. scripts/agenda.py lo lee para los minutos de cada orden de producción (la mediana del flujo con ≥ 3 piezas medidas). Los créditos de voz están en el registro de cada pieza (creditos_voz).",
    "costos": [],
}
# los flujos de una corrida medida (los formatos de la agenda y los flujos con Workflow) → (constante del registro, clave)
REGISTRO_COSTO = {"hilo": ("HILOS", "hilos"), "dato": ("DATOS", "datos"), "investigacion": ("INFORMES", "informes"), "ideas": None,
                  "video": ("VIDEOS", "videos"), "departamento": ("VIDEOS", "videos"), "historia": ("HISTORIAS", "historias"),
                  "explica": ("EXPLICACIONES", "explicaciones"), "sabias": ("SABIAS", "sabias"), "congreso": ("CONGRESO", "congreso"),
                  "video3d": ("VIDEOS3D", "videos3d"), "serie": ("SERIES", "series"), "youtube": ("YOUTUBE", "videos"),
                  "carrusel": ("CARRUSELES", "carruseles"), "express_historia": ("EXPRESS_HISTORIA", "express_historia")}
FLUJOS_COSTO = tuple(REGISTRO_COSTO)
FUENTES = os.path.join(RAIZ, "memoria", "fuentes.json")
VACIO_DATOS = {
    "version": 1,
    "_comentario": "Registro de datos sueltos (una tarjeta) producidos por /dato. Lo escribe SOLO scripts/memoria.py desde el productor; el investigador consulta con `python3 scripts/memoria.py --datos \"tema\"` para no repetir un dato ni el último gancho. estado: borrador | listo | publicado | incompleto.",
    "datos": [],
}
MESES = "ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic|jan|apr|aug|dec"
RE_MES = re.compile(r"^(\d{4}-\d{2}(-\d{2})?|(%s)[a-z]*\.?[\s/-]*\d{2,4}|\d{1,2}/\d{4}|(%s)[a-z]*)$" % (MESES, MESES), re.I)
RE_ANIO = re.compile(r"^\d{4}$")
RE_TRIM = re.compile(r"^(\d{4}[-\s]?[TQ][1-4]|[TQ][1-4][-\s]?\d{4}|[1-4]T[-\s]?\d{4})$", re.I)


def leer(ruta, obligatorio=True):
    if not os.path.exists(ruta):
        if obligatorio:
            raise SystemExit("ERROR: falta %s" % os.path.relpath(ruta, RAIZ))
        return None
    with open(ruta, encoding="utf-8") as fh:
        return json.load(fh)


def escribir(ruta, datos):
    with open(ruta, "w", encoding="utf-8") as fh:
        json.dump(datos, fh, ensure_ascii=False, indent=2)
        fh.write("\n")


def punto_p(pt):
    """Etiqueta temporal de un punto de serie: el contrato es {p, v}, pero se tolera {periodo|anio|fecha, valor}."""
    for k in ("p", "periodo", "anio", "fecha"):
        if pt.get(k) is not None:
            return pt[k]
    return None


def frecuencia_de(serie):
    ps = [str(punto_p(p) or "").strip() for p in serie]
    if not ps:
        return "otra"
    if all(RE_ANIO.match(p) for p in ps):
        return "anual"
    if all(RE_TRIM.match(p) for p in ps):
        return "trimestral"
    if all(RE_MES.match(p) for p in ps):
        return "mensual"
    return "otra"


def formato_de(url):
    ext = os.path.splitext((url or "").split("?")[0].split("#")[0])[1].lower().lstrip(".")
    if ext in ("xlsx", "xls", "csv", "pdf", "json"):
        return ext
    if "format=json" in (url or "").lower() or "/api/" in (url or "").lower():
        return "api"
    return "html"


def series_de(datos, hilo_id, origen="hilo"):
    out = []
    for c in datos.get("cifras", []):
        if c.get("tipo") != "serie":
            continue
        serie = c.get("serie") or []
        n = c.get("n_puntos") or len(serie)
        if n < 5 or not serie:
            continue
        out.append({
            "nombre": c.get("concepto"), "fuente": c.get("fuente"), "url": c.get("url") or "",
            "formato": formato_de(c.get("url")), "unidad": c.get("unidad") or "",
            "desde": str(punto_p(serie[0])), "hasta": str(punto_p(serie[-1])),
            "frecuencia": frecuencia_de(serie), "nota": "registrada desde %s %s" % (origen, hilo_id),
        })
    return out


def dominio_de(url):
    u = re.sub(r"^https?://", "", str(url or "").strip(), flags=re.I)
    u = u.split("/")[0].split("?")[0].lower()
    return u[4:] if u.startswith("www.") else u


def hallazgos_de(sesion):
    """(fuentes primarias, vacíos) de todos los <sesion>/hallazgos_*.json."""
    primarias, vacios = [], []
    for ruta in sorted(glob.glob(os.path.join(sesion, "hallazgos_*.json"))):
        try:
            h = leer(ruta)
        except (SystemExit, ValueError):
            continue
        eje = h.get("eje") or re.sub(r"^hallazgos_|\.json$", "", os.path.basename(ruta))
        for f in h.get("fuentes") or []:
            if str(f.get("nivel") or "").strip().lower() == "primaria" and f.get("url") and f.get("nombre"):
                primarias.append({"nombre": str(f["nombre"]).strip(), "url": str(f["url"]).strip(), "eje": eje})
        vacios += [v.strip() for v in (h.get("vacios") or []) if isinstance(v, str) and v.strip()]
    return primarias, vacios


def fusionar_fuentes(mf, primarias, vacios, tema, hid, fecha):
    """Añade fuentes primarias nuevas y anexa a la nota de una fuente conocida los vacíos que la mencionan."""
    fuentes = mf.setdefault("fuentes", [])
    por_dominio = {dominio_de(f.get("url")): f for f in fuentes if dominio_de(f.get("url"))}
    por_nombre = {}
    for f in fuentes:
        for n in [f.get("nombre")] + list(f.get("alias") or []):
            n = _fuentes.normalizar(n)
            # varias fuentes comparten alias (INSIVUMEH, INE…): gana la de mayor rating y, en empate, la primera del catálogo
            if n and (n not in por_nombre or (f.get("rating") or 0) > (por_nombre[n].get("rating") or 0)):
                por_nombre[n] = f
    temas_hilo = [w for w in re.findall(r"[a-z0-9]+", _fuentes.normalizar(tema)) if len(w) >= 4 and not w.isdigit()]
    nuevas = []
    for p in primarias:
        dom = dominio_de(p["url"])
        if not dom or dom in por_dominio or _fuentes.normalizar(p["nombre"]) in por_nombre:
            continue
        f = {"nombre": p["nombre"], "url": dom, "categoria": "auto", "rating": 8, "alias": [],
             "temas": sorted(set([p["eje"]] + temas_hilo)), "nota": "hallada en %s: %s" % (hid, p["url"])}
        fuentes.append(f); nuevas.append(f)
        por_dominio[dom] = f; por_nombre[_fuentes.normalizar(p["nombre"])] = f
    notas, por_fuente = [], {}
    for v in vacios:
        t = _fuentes.normalizar(v)
        # el alias más largo que aparezca como palabra entera (evita que «INE» pesque dentro de otra palabra)
        hits = [(n, f) for n, f in por_nombre.items() if len(n) >= 3 and re.search(r"(?<![a-z0-9])%s(?![a-z0-9])" % re.escape(n), t)]
        if not hits:
            continue
        n, f = max(hits, key=lambda x: len(x[0]))
        cuerpo = re.sub(r"\s+", " ", v)[:200]
        nota = (f.get("nota") or "").strip()
        if cuerpo in nota or por_fuente.get(f["nombre"], 0) >= 3:  # ya anexado, o ya van 3 notas de esta corrida
            continue
        f["nota"] = (nota + " · " if nota else "") + "[%s] %s" % (fecha, cuerpo)
        por_fuente[f["nombre"]] = por_fuente.get(f["nombre"], 0) + 1
        notas.append((f["nombre"], cuerpo))
    return nuevas, notas


def registro_dato(a, ruta_abs, guion, encuadre, datos, hid, fecha, slug, hook):
    """Registro para memoria/datos.json a partir de <ruta>/dato.json y <ruta>/datos.json (None si algo falta)."""
    n = len(guion.get("tuits", []))
    if n != 1:
        print("ERROR: un dato tiene exactamente 1 tuit (el guion trae %d)" % n, file=sys.stderr)
        return None
    dj = leer(os.path.join(ruta_abs, "dato.json"))
    tu = dj.get("tuit") or {}
    cid = dj.get("cifra_id") or (tu.get("cifra_ids") or [None])[0]  # la cifra héroe (ensamblar la resuelve)
    cf = next((c for c in datos.get("cifras", []) if c.get("id") == cid), None)
    if not cid or cf is None:
        print("ERROR: dato.json no trae cifra_ids o la cifra %r no está en datos.json" % cid, file=sys.stderr)
        return None
    visual = guion["tuits"][0].get("visual") or {}
    return {
        "id": hid, "fecha": fecha, "slug": slug,
        "tema": encuadre.get("tema") or guion.get("tema") or dj.get("tema") or slug,
        "pista": encuadre.get("pista") or dj.get("pista") or None,
        "dato": dj.get("dato") or " ".join(l.strip() for l in (visual.get("titular") or [])),
        "cifra_id": cid, "valor_final": cf.get("valor"), "unidad": cf.get("unidad") or "",
        "fuente": tu.get("fuente") or cf.get("fuente") or "",
        "plantilla": tu.get("plantilla") or visual.get("plantilla_final") or visual.get("plantilla"),
        "paleta": guion.get("paleta"), "hook_tipo": hook,
        "modo": guion.get("modo") or encuadre.get("modo") or dj.get("modo") or "dato",
        "ruta": os.path.normpath(a.ruta), "estado": a.estado,
    }


def registro_informe(a, guion, hid_hilo, slug, tema, tesis):
    """Registro para memoria/informes.json a partir de <informe>/informe.json (None si algo falta)."""
    import informe as _informe  # noqa: E402  (figuras_de_pagina; se importa aquí para no cargar Playwright/tokens en cada uso)
    d = os.path.join(RAIZ, a.informe)
    ruta = os.path.join(d, "informe.json")
    if not os.path.exists(ruta):
        print("ERROR: --informe %s no tiene informe.json" % a.informe, file=sys.stderr)
        return None
    R = leer(ruta)
    meta = R.get("meta") or {}
    numero = str(meta.get("numero") or "").strip()
    if not numero:
        m = re.search(r"N\.º\s*(\d+)", "%s %s" % (meta.get("numero_largo") or "", meta.get("pie") or ""))
        numero = m.group(1) if m else ""
    if not re.fullmatch(r"\d{2,}", numero):
        print("ERROR: informe.json sin meta.numero (dos dígitos) ni «N.º NN» en numero_largo/pie", file=sys.stderr)
        return None
    nombre = os.path.basename(os.path.normpath(a.informe))
    m = re.match(r"(\d{4}-\d{2}-\d{2})-([a-z0-9-]+)$", nombre)
    fecha_inf, slug_inf = (m.group(1), m.group(2)) if m else (guion.get("fecha") or "", slug)
    paginas = list(R.get("paginas") or [])
    _informe.continuar_indice(paginas)  # hojas «Figuras y tablas» que informe.py inserta tras el índice
    n_fig = sum(1 for P in paginas for k, _ in _informe.figuras_de_pagina(P) if k == "figura")
    if not os.path.exists(os.path.join(d, "salida", "informe.pdf")):
        print("AVISO: %s/salida/informe.pdf no existe todavía (corre scripts/informe.py %s --check)" % (a.informe, a.informe), file=sys.stderr)
    return {
        "id": "%s-%s" % (fecha_inf, slug_inf), "fecha": fecha_inf, "slug": slug_inf, "tema": tema, "tesis": tesis,
        "paleta": meta.get("paleta") or guion.get("paleta"), "numero": numero, "n_paginas": len(paginas), "n_figuras": n_fig,
        "ruta_informe": os.path.normpath(a.informe), "ruta_hilo": os.path.normpath(a.ruta), "hilo_id": hid_hilo,
        "estado": a.estado, "modo": "desde" if a.solo_informe else "investigacion",
    }


def registrar(a):
    if os.path.isabs(a.ruta) or (a.informe and os.path.isabs(a.informe)):
        print("ERROR: --ruta debe ser relativa a la raíz del repo (p. ej. hilos/2026-09-28-remesas o datos/2026-09-28-remesas)", file=sys.stderr)
        return 2
    sesion = os.path.abspath(a.registrar)
    ruta_abs = os.path.join(RAIZ, a.ruta)
    guion = leer(os.path.join(sesion, "guion.json"))
    encuadre = leer(os.path.join(sesion, "encuadre.json"), obligatorio=False) or {}
    datos = leer(os.path.join(ruta_abs, "datos.json"))
    slug = guion.get("slug") or encuadre.get("slug") or os.path.basename(os.path.normpath(sesion))
    fecha = guion.get("fecha") or encuadre.get("fecha") or ""
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", fecha):
        print("ERROR: fecha %r del guion no es YYYY-MM-DD" % fecha, file=sys.stderr)
        return 1
    hook = a.hook or guion.get("hook_tipo")
    if hook and hook not in HOOKS:
        print("ERROR: hook_tipo %r del guion no está en %s" % (hook, ", ".join(HOOKS)), file=sys.stderr)
        return 1
    hid = "%s-%s" % (fecha, slug)
    modo_dato = (guion.get("tipo") or encuadre.get("tipo")) == "dato"
    smoke = bool(guion.get("smoke") or encuadre.get("smoke") or encuadre.get("fixture"))
    idea_id = encuadre.get("idea_id")
    if modo_dato:
        reg = registro_dato(a, ruta_abs, guion, encuadre, datos, hid, fecha, slug, hook)
        if reg is None:
            return 1
        archivo, clave, etiqueta = DATOS, "datos", "dato"
        mh = leer(archivo, obligatorio=False) or json.loads(json.dumps(VACIO_DATOS))
    else:
        reg = {
            "id": hid, "fecha": fecha, "slug": slug,
            "tema": encuadre.get("tema") or guion.get("tema") or datos.get("tema") or slug,
            "tesis": (guion.get("sintesis") or {}).get("tesis") or guion.get("tesis") or "",
            "paleta": guion.get("paleta"), "n_tuits": len(guion.get("tuits", [])),
            "ruta": os.path.normpath(a.ruta), "estado": a.estado, "hook_tipo": hook,
            "modo": guion.get("modo") or encuadre.get("modo") or "hilo",
        }
        if idea_id:
            reg["idea_id"] = idea_id
        if isinstance(guion.get("perfil"), dict) and guion["perfil"].get("sujeto"):
            reg["sujeto"] = guion["perfil"]["sujeto"]
        archivo, clave, etiqueta = HILOS, "hilos", "hilo"
        mh = leer(archivo)
    if smoke:
        print("AVISO: la sesión es smoke; en smoke el productor NO escribe memoria/ (usa --dry-run o confirma que quieres registrarla).", file=sys.stderr)

    # Informe (modo investigacion): memoria/informes.json; con --solo-informe el hilo debe estar ya registrado.
    reg_inf, mi = None, None
    if a.informe:
        if modo_dato:
            print("ERROR: --informe solo aplica a un hilo (modo investigacion), no a un dato", file=sys.stderr)
            return 2
        hid_hilo = hid
        if a.solo_informe:
            prev = next((h for h in (leer(HILOS).get("hilos") or []) if os.path.normpath(str(h.get("ruta") or "")) == os.path.normpath(a.ruta)), None)
            if not prev:
                print("ERROR: --solo-informe exige que el hilo %s ya esté en memoria/hilos.json" % a.ruta, file=sys.stderr)
                return 1
            hid_hilo = prev["id"]
        reg_inf = registro_informe(a, guion, hid_hilo, slug, reg["tema"], reg["tesis"])
        if reg_inf is None:
            return 1
        mi = leer(INFORMES, obligatorio=False) or json.loads(json.dumps(VACIO_INFORMES))
        choque = next((x for x in mi.get("informes", []) if str(x.get("numero")) == reg_inf["numero"] and x.get("id") != reg_inf["id"]), None)
        if choque:
            print("ERROR: el N.º %s ya es del informe %s; corre `memoria.py --informes` para ver el siguiente número" % (reg_inf["numero"], choque["id"]), file=sys.stderr)
            return 1

    items = mh.setdefault(clave, [])
    idx = next((i for i, h in enumerate(items) if h.get("id") == hid), None)
    accion = "actualizado" if idx is not None else "añadido"
    if a.solo_informe:
        accion = "ya registrado (--solo-informe no lo toca)"
    elif idx is not None:
        items[idx].update(reg)
    else:
        items.append(reg)

    mf = leer(FUENTES)
    series = mf.setdefault("series", [])
    # Dedup por url + nombre normalizado: un mismo xlsx (Banguat) trae varias series distintas.
    clave_serie = lambda s: (str(s.get("url") or "").strip().lower(), _fuentes.normalizar(s.get("nombre")))
    vistas = {clave_serie(s) for s in series}
    nuevas, repetidas = [], []
    for s in ([] if a.solo_informe else series_de(datos, hid, etiqueta)):
        if clave_serie(s) in vistas:
            repetidas.append(s["nombre"])
            continue
        vistas.add(clave_serie(s))
        series.append(s); nuevas.append(s)
    primarias, vacios = hallazgos_de(sesion) if not a.solo_informe else ([], [])
    fuentes_nuevas, notas = fusionar_fuentes(mf, primarias, vacios, reg["tema"], hid, fecha)
    if reg_inf:
        inf_items = mi.setdefault("informes", [])
        j = next((i for i, x in enumerate(inf_items) if x.get("id") == reg_inf["id"]), None)
        if j is not None:
            inf_items[j].update(reg_inf)
        else:
            inf_items.append(reg_inf)
        print("%sinforme %s → memoria/informes.json (%s, N.º %s, %d páginas, %d figuras, paleta %s, estado %s, modo %s, hilo %s)" % (
            "[dry-run] " if a.dry_run else "", reg_inf["id"], "actualizado" if j is not None else "añadido", reg_inf["numero"], reg_inf["n_paginas"],
            reg_inf["n_figuras"], reg_inf["paleta"], reg_inf["estado"], reg_inf["modo"], reg_inf["hilo_id"]))

    if modo_dato:
        print("%sdato %s → memoria/datos.json (%s, cifra %s = %s %s · %s, plantilla %s, paleta %s, estado %s%s%s)" % (
            "[dry-run] " if a.dry_run else "", hid, accion, reg["cifra_id"], reg["valor_final"], reg["unidad"], (reg["fuente"] or "")[:40],
            reg["plantilla"], reg["paleta"], reg["estado"], (", hook " + hook) if hook else "", (", modo " + reg["modo"]) if reg["modo"] != "dato" else ""))
        print("  tema: %s" % reg["tema"])
        if reg.get("pista"):
            print("  pista: %s" % reg["pista"])
        print("  dato: %s" % reg["dato"])
    else:
        print("%s hilo %s → memoria/hilos.json (%s, %d tuits, paleta %s, estado %s%s%s)" % (
            "[dry-run] " if a.dry_run else "", hid, accion, reg["n_tuits"], reg["paleta"], reg["estado"], (", hook " + hook) if hook else "", (", modo " + reg["modo"]) if reg["modo"] != "hilo" else ""))
        print("  tema: %s" % reg["tema"])
        print("  tesis: %s" % reg["tesis"][:160])
    for s in nuevas:
        print("  + serie: %s · %s · %s · %s · %s–%s · %s" % (s["nombre"], s["fuente"][:40], s["formato"], s["unidad"], s["desde"], s["hasta"], s["frecuencia"]))
    for n in repetidas:
        print("  = serie ya registrada (misma url y nombre): %s" % n)
    if not nuevas and not repetidas:
        print("  (sin series de ≥ 5 puntos en datos.json)")
    for f in fuentes_nuevas:
        print("  + fuente: %s · %s · temas %s" % (f["nombre"], f["url"], ", ".join(f["temas"])))
    for nombre, cuerpo in notas:
        print("  ~ nota en %s: %s" % (nombre, cuerpo[:120]))
    if primarias and not fuentes_nuevas:
        print("  (las %d fuentes primarias de los hallazgos ya estaban en memoria/fuentes.json)" % len(primarias))
    if idea_id and modo_dato:
        print("  (idea %s ignorada: /dato no usa el banco de ideas)" % idea_id)
    elif idea_id and smoke:
        print("  (idea %s: sesión smoke/fixture, el banco de ideas no se toca)" % idea_id)
    marcar_idea = bool(idea_id) and not smoke and not modo_dato and not a.solo_informe
    if a.dry_run:
        if marcar_idea:
            print("  idea %s → %s (hilo %s)" % (idea_id, "hecha" if a.estado == "listo" else "en_curso", hid))
        print("[dry-run] no se escribió nada")
        return 0
    if not a.solo_informe:
        escribir(archivo, mh)
    escribir(FUENTES, mf)
    if reg_inf:
        escribir(INFORMES, mi)
        print("escrito memoria/informes.json (%d informes)" % len(mi["informes"]))
    print("escrito memoria/%s.json (%d %s) y memoria/fuentes.json (%d series, %d nuevas; %d fuentes nuevas, %d notas)" % (
        clave, len(items), clave, len(series), len(nuevas), len(fuentes_nuevas), len(notas)))
    if marcar_idea:
        msg, rc = _ideas.marcar_idea(idea_id, "hecha" if a.estado == "listo" else "en_curso", hid, fecha)
        print(("AVISO: " if rc else "  ") + msg, file=sys.stderr if rc else sys.stdout)
    return 0


def listar_datos(tema, maximo):
    """--datos [TEMA]: una línea por dato registrado, del más reciente al más antiguo (con tema, filtrados por palabras clave)."""
    items = list((leer(DATOS, obligatorio=False) or VACIO_DATOS).get("datos", []))
    # Del más reciente al más antiguo: por fecha y, a igual fecha, el registrado más tarde primero (el último del archivo).
    items = [d for _, d in sorted(enumerate(items), key=lambda x: (str(x[1].get("fecha") or ""), x[0]), reverse=True)]
    claves = _fuentes.palabras_clave(tema) if tema else []
    if claves:
        pts = [(_fuentes.puntuar(claves, [(d.get("tema"), 3), (d.get("dato"), 3), (d.get("slug"), 2), (d.get("pista"), 1), (d.get("fuente"), 1), (d.get("modo"), 1)]), d) for d in items]
        items = [d for p, d in sorted(pts, key=lambda x: -x[0]) if p]  # estable: a igual puntaje, el más reciente primero
    print("datos registrados: %d%s" % (len(items), (" · tema: %s · claves: %s" % (tema, ", ".join(claves))) if claves else ""))
    for d in items[:maximo]:
        print("  %s · %s%s · %s %s · %s · hook %s · %s · %s" % (
            d.get("id"), ("[%s] " % d["modo"]) if d.get("modo") and d["modo"] != "dato" else "", d.get("dato"), d.get("valor_final"), d.get("unidad") or "", (d.get("fuente") or "")[:40],
            d.get("hook_tipo") or "—", d.get("estado"), d.get("ruta")))
    if not items:
        print("  (ninguno)")
    return 0


def listar_informes(tema, maximo):
    """--informes [TEMA]: una línea por informe (el más reciente primero) y el siguiente número disponible."""
    items = list((leer(INFORMES, obligatorio=False) or VACIO_INFORMES).get("informes", []))
    todos = items
    items = [d for _, d in sorted(enumerate(items), key=lambda x: (str(x[1].get("fecha") or ""), x[0]), reverse=True)]
    claves = _fuentes.palabras_clave(tema) if tema else []
    if claves:
        pts = [(_fuentes.puntuar(claves, [(d.get("tema"), 3), (d.get("tesis"), 2), (d.get("slug"), 2)]), d) for d in items]
        items = [d for p, d in sorted(pts, key=lambda x: -x[0]) if p]
    print("informes registrados: %d%s" % (len(items), (" · tema: %s · claves: %s" % (tema, ", ".join(claves))) if claves else ""))
    for d in items[:maximo]:
        print("  %s · N.º %s · %s · %s págs · %s · %s (hilo: %s)" % (
            d.get("id"), d.get("numero"), (d.get("tema") or "")[:60], d.get("n_paginas"), d.get("estado"), d.get("ruta_informe"), d.get("ruta_hilo")))
    if not items:
        print("  (ninguno)")
    usados = [int(d["numero"]) for d in todos if str(d.get("numero") or "").isdigit()]
    print("siguiente N.º %02d" % ((max(usados) + 1) if usados else 1))
    return 0


ELEGIDO_POR = ("usuario", "critico", "propio")   # espejo de video.ELEGIDO_POR


def eleccion_video(g):
    """Quién eligió el gancho y el cierre y qué recomendaba el crítico (regla 11: el usuario elige entre 5), del guion de
    entrega (gancho.elegido_por, gancho.recomendado, gancho.id y lo mismo en cierre; los escriben `ganchos --usar` y
    `cierres --usar|--propio`): {gancho_elegido_por, gancho_recomendado, gancho_id, cierre_elegido_por, cierre_recomendado,
    cierre_id}. Solo las claves que el guion trae: un video anterior a la regla queda sin ellas."""
    out = {}
    for parte in ("gancho", "cierre"):
        d = g.get(parte) if isinstance(g.get(parte), dict) else {}
        if d.get("elegido_por") in ELEGIDO_POR:
            out["%s_elegido_por" % parte] = d["elegido_por"]
            for k in ("recomendado", "id"):
                if d.get(k):
                    out["%s_%s" % (parte, k)] = d[k]
    return out


def linea_eleccion(fr):
    """El renglón «elección: …» de un registro (o que el guion no la guardó)."""
    def uno(parte):
        por = fr.get("%s_elegido_por" % parte)
        if not por:
            return "%s sin registro" % parte
        rec, eid = fr.get("%s_recomendado" % parte), fr.get("%s_id" % parte)
        return "%s %s por %s%s" % (parte, eid or "—", por, " (recomendado: %s)" % rec if rec else "")
    return "elección: %s · %s" % (uno("gancho"), uno("cierre"))


def frases_video(g):
    """Frases de la voz que el guionista tiende a repetir entre videos: la promesa, la primera oración del gancho, cómo
    abre cada escena desde la 3 y la pregunta del cierre, más la familia y el visual del gancho. video.py preparar las pone
    en el digesto («Frases ya usadas», «Ganchos recientes»)."""
    def primera(t):
        return re.split(r"(?<=[.?!])\s+", (t or "").strip())[0] if t else ""
    esc = g.get("escenas") or []
    voz = [e.get("voz") or e.get("texto") or "" for e in esc]
    re_segun = re.compile(r"\b(?:seg[uú]n|de acuerdo con)\b", re.I)
    re_apertura = re.compile(r"^[¿¡«\s]*(?:(?:pero|y|por eso|así que|entonces)[,\s]+)?(?:seg[uú]n|de acuerdo con)\b", re.I)
    return {
        "promesa": (g.get("promesa") or {}).get("texto", ""),
        # P3 (referencias/promesas.md): la forma de la promesa rota entre piezas; la bisagra re-engancha antes del giro
        "promesa_forma": (g.get("promesa") or {}).get("forma"),
        "bisagra": (g.get("bisagra") or {}).get("texto", ""),
        "bisagra_forma": (g.get("bisagra") or {}).get("forma"),
        "gancho": primera(voz[0]) if voz else "",
        "aperturas": [" ".join(v.split()[:4]) for v in voz[2:] if v.strip()],
        # /historia v3 (H19): cuántas veces la voz atribuye y cuántas escenas abren con una atribución
        "segun": sum(len(re_segun.findall(v)) for v in voz),
        "aperturas_atribuidas": sum(1 for v in voz[1:] if re_apertura.match(v.strip())),
        # el cierre: la frase final (remate o pregunta), su tipo y su forma (F7 de /video: rotan entre videos)
        "pregunta": (g.get("cierre") or {}).get("final") or (g.get("cierre") or {}).get("pregunta", ""),
        "cierre": (g.get("cierre") or {}).get("final") or (g.get("cierre") or {}).get("pregunta", ""),
        "cierre_tipo": (g.get("cierre") or {}).get("tipo") or "pregunta",
        "cierre_forma": (g.get("cierre") or {}).get("forma") or "experiencia",
        "cierre_mecanismo": ((g.get("cierre") or {}).get("consecuencia") or {}).get("mecanismo"),
        # R9 de /video: la familia y el visual del gancho no se repiten en los videos siguientes (referencias/ganchos.md)
        "familia": (g.get("gancho") or {}).get("familia"),
        "visual": (g.get("gancho") or {}).get("visual") or "cifra",
        # rotación de la escena explica: la misma animación no repite la de los últimos videos (video.py)
        "animaciones": [e["animacion"] for e in esc if e.get("tipo") == "explica" and e.get("animacion")],
        # quién eligió el gancho y el cierre, y qué recomendaba el crítico (solo si el guion lo guardó)
        **eleccion_video(g),
    }


def registrar_video(d, estado, dry_run=False):
    """--video DIR: registra en memoria/videos.json el video entregado en DIR (hilos/<fecha>-<slug>/video, con guion.json)."""
    ruta = os.path.normpath(d)
    g = leer(os.path.join(RAIZ, ruta, "guion.json"), obligatorio=False)
    if not g or not g.get("id"):
        print("ERROR: %s no tiene guion.json de entrega (scripts/video.py entregar)" % ruta, file=sys.stderr)
        return 1
    hilo = leer(os.path.join(RAIZ, g["hilo"], "hilo.json"), obligatorio=False) or {}
    reg = {
        "id": g["id"], "fecha": time.strftime("%Y-%m-%d"), "slug": g["slug"], "hilo_id": "%s-%s" % (hilo.get("fecha"), g["slug"]),
        "tema": hilo.get("tema", ""), "paleta": g["paleta"], "duracion": g["duracion"], "duracion_s": g["duracion_s"],
        "n_escenas": g["n_escenas"], "musica": g["musica"], "creditos_voz": g.get("creditos_voz"),
        "ruta_video": ruta, "ruta_hilo": g["hilo"], "estado": estado, "frases": frases_video(g),
    }
    # serie /departamento: sujeto, serie y código (del guion de entrega o, si falta, del hilo perfil de departamento)
    # prueba A/B de duración (m058): una entrega en <hilo>/video-<variante> (p. ej. video-corto, para TikTok, Reels y
    # Facebook) se registra aparte del video principal; /analyze-improve las distingue por la duración
    base = os.path.basename(ruta.rstrip("/"))
    if base.startswith("video-") and len(base) > 6:
        reg.update(id="%s-%s" % (g["id"], base[6:]), variante=base[6:], corte_de=g["id"])
    pf = hilo.get("perfil") if isinstance(hilo.get("perfil"), dict) else {}
    if g.get("serie") or (hilo.get("modo") == "perfil" and pf.get("tipo") == "departamento"):
        reg["sujeto"] = g.get("sujeto") or pf.get("sujeto")
        reg["serie"] = g.get("serie") or "departamentos"
        cod = (g.get("departamento") or {}).get("codigo") or pf.get("codigo")
        if cod:
            reg["codigo"] = cod
    mv = leer(VIDEOS, obligatorio=False) or json.loads(json.dumps(VACIO_VIDEOS))
    previos = [i for i, v in enumerate(mv["videos"]) if v.get("id") == reg["id"]]
    if previos:  # volver a registrar conserva la fecha original (y el estado «publicado» si ya lo tenía)
        viejo = mv["videos"][previos[0]]
        reg["fecha"] = viejo.get("fecha", reg["fecha"])
        if viejo.get("estado") == "publicado" and estado == "listo":
            reg["estado"] = "publicado"
        mv["videos"][previos[0]] = reg
    else:
        mv["videos"].append(reg)
    print("video %s · %s %.0f s · %d escenas · música %s · %s%s" % (reg["id"], reg["duracion"], reg["duracion_s"],
                                                                reg["n_escenas"], reg["musica"], reg["estado"],
                                                                " · serie %s: %s" % (reg["serie"], reg["sujeto"]) if reg.get("serie") else ""))
    print(linea_eleccion(reg["frases"]))
    if dry_run:
        print("[dry-run] no se escribió nada")
        return 0
    escribir(VIDEOS, mv)
    print("escrito memoria/videos.json (%d videos)" % len(mv["videos"]))
    if not reg.get("variante"):   # el corte A/B de un video no es la pieza de un espacio
        marcar_agenda("video", reg["id"], ruta, tema="%s %s" % (reg["tema"], reg.get("sujeto") or ""), slug=reg["slug"], fixture=bool(g.get("fixture")))
    return 0


def registrar_historia(d, estado, dry_run=False):
    """--historia DIR: registra en memoria/historias.json la historia entregada en DIR (historias/<fecha>-<slug>, con
    guion.json de entrega)."""
    ruta = os.path.normpath(d)
    g = leer(os.path.join(RAIZ, ruta, "guion.json"), obligatorio=False)
    if not g or g.get("tipo") != "historia" or not g.get("id"):
        print("ERROR: %s no tiene guion.json de entrega de /historia (scripts/historia.py entregar)" % ruta, file=sys.stderr)
        return 1
    reg = {"id": g["id"], "slug": g["slug"], "tema": g.get("tema", ""), "fecha": g["fecha"], "ruta": ruta,
           "arco": g.get("arco"), "paleta": g["paleta"], "musica": g["musica"], "duracion_s": g["duracion_s"],
           "creditos_voz": g.get("creditos_voz"), "estado": estado, "frases": frases_video(g)}
    mh = leer(HISTORIAS, obligatorio=False) or json.loads(json.dumps(VACIO_HISTORIAS))
    previos = [i for i, v in enumerate(mh["historias"]) if v.get("slug") == reg["slug"]]
    if previos:  # volver a registrar la misma historia reemplaza (y conserva «publicado»)
        if mh["historias"][previos[0]].get("estado") == "publicado" and estado == "listo":
            reg["estado"] = "publicado"
        mh["historias"][previos[0]] = reg
    else:
        mh["historias"].append(reg)
    mh["historias"].sort(key=lambda v: (v["fecha"], v["id"]))
    fr = reg["frases"]
    print("historia %s · %.0f s · gancho %s/%s · cierre %s · %s" % (reg["id"], reg["duracion_s"], fr.get("familia"),
                                                                   fr.get("visual"), fr.get("cierre_forma"), reg["estado"]))
    print(linea_eleccion(fr))
    if (fr.get("aperturas_atribuidas") or 0) >= 2:
        print("AVISO %d escenas abren con una atribución («Según…»): la fuente va en pantalla y la voz narra (H16, H19)" % fr["aperturas_atribuidas"])
    if dry_run:
        print("[dry-run] no se escribió nada")
        return 0
    escribir(HISTORIAS, mh)
    print("escrito memoria/historias.json (%d historias)" % len(mh["historias"]))
    marcar_agenda("historia", reg["id"], ruta, tema=reg["tema"], slug=reg["slug"], fixture=bool(g.get("fixture")))
    return 0


def registrar_explica(d, estado, dry_run=False):
    """--explica DIR: registra en memoria/explicaciones.json el video de /explica entregado en DIR
    (explicaciones/<fecha>-<slug>, con guion.json de entrega)."""
    ruta = os.path.normpath(d)
    g = leer(os.path.join(RAIZ, ruta, "guion.json"), obligatorio=False)
    if not g or g.get("tipo") != "explica" or not g.get("id"):
        print("ERROR: %s no tiene guion.json de entrega de /explica (scripts/explica.py entregar)" % ruta, file=sys.stderr)
        return 1
    if (g.get("modo") or "explica") != "explica":   # M12: un modo retirado no se registra
        print("ERROR: %s trae «modo: %s» en guion.json: memoria/explicaciones.json solo registra el modo explica" % (ruta, g.get("modo")),
              file=sys.stderr)
        return 1
    reg = {"id": g["id"], "slug": g["slug"], "tema": g.get("tema", ""), "fecha": g["fecha"], "ruta": ruta,
           "mecanismo": g.get("mecanismo"), "duracion": g.get("duracion"), "paleta": g["paleta"], "musica": g["musica"],
           "duracion_s": g["duracion_s"], "creditos_voz": g.get("creditos_voz"), "estado": estado, "frases": frases_video(g),
           "modo": g.get("modo") or "explica"}
    me = leer(EXPLICACIONES, obligatorio=False) or json.loads(json.dumps(VACIO_EXPLICACIONES))
    previos = [i for i, v in enumerate(me["explicaciones"]) if v.get("slug") == reg["slug"]]
    if previos:  # volver a registrar la misma explicación reemplaza (y conserva «publicado»)
        if me["explicaciones"][previos[0]].get("estado") == "publicado" and estado == "listo":
            reg["estado"] = "publicado"
        me["explicaciones"][previos[0]] = reg
    else:
        me["explicaciones"].append(reg)
    me["explicaciones"].sort(key=lambda v: (v["fecha"], v["id"]))
    fr = reg["frases"]
    print("explicación %s · %.0f s · gancho %s/%s · cierre %s · %s" % (reg["id"], reg["duracion_s"], fr.get("familia"),
                                                                     fr.get("visual"), fr.get("cierre_forma"), reg["estado"]))
    print(linea_eleccion(fr))
    if dry_run:
        print("[dry-run] no se escribió nada")
        return 0
    escribir(EXPLICACIONES, me)
    print("escrito memoria/explicaciones.json (%d explicaciones)" % len(me["explicaciones"]))
    marcar_agenda("explica", reg["id"], ruta, tema=reg["tema"], slug=reg["slug"], fixture=bool(g.get("fixture")))
    return 0


def registrar_sabias(d, estado, dry_run=False):
    """--sabias DIR: registra en memoria/sabias.json el «¿Sabías que…?» entregado en DIR (datos/<fecha>-<slug>/video, con
    guion.json de entrega)."""
    ruta = os.path.normpath(d)
    g = leer(os.path.join(RAIZ, ruta, "guion.json"), obligatorio=False)
    if not g or g.get("tipo") != "sabias" or not g.get("id"):
        print("ERROR: %s no tiene guion.json de entrega de /sabias (scripts/sabias.py entregar)" % ruta, file=sys.stderr)
        return 1
    fv = frases_video(g)
    frases = {k: fv.get(k) for k in ("gancho", "cierre", "cierre_tipo", "cierre_forma", "cierre_mecanismo", "visual")}
    frases["apoyo"] = g.get("apoyo")
    frases.update(eleccion_video(g))
    reg = {"id": g["id"], "slug": g["slug"], "tema": g.get("tema", ""), "fecha": g["fecha"], "ruta": ruta, "dato": g.get("dato"),
           "paleta": g["paleta"], "musica": g["musica"], "duracion_s": g["duracion_s"], "creditos_voz": g.get("creditos_voz"),
           "estado": estado, "frases": frases}
    ms = leer(SABIAS, obligatorio=False) or json.loads(json.dumps(VACIO_SABIAS))
    previos = [i for i, v in enumerate(ms["sabias"]) if v.get("slug") == reg["slug"]]
    if previos:  # volver a registrar el mismo dato reemplaza (y conserva «publicado»)
        if ms["sabias"][previos[0]].get("estado") == "publicado" and estado == "listo":
            reg["estado"] = "publicado"
        ms["sabias"][previos[0]] = reg
    else:
        ms["sabias"].append(reg)
    ms["sabias"].sort(key=lambda v: (v["fecha"], v["id"]))
    print("sabías %s · %.0f s · gancho %s · apoyo %s · cierre %s · %s" % (reg["id"], reg["duracion_s"], frases["visual"],
                                                                        frases["apoyo"] or "ninguno", frases["cierre_forma"], reg["estado"]))
    print(linea_eleccion(frases))
    if dry_run:
        print("[dry-run] no se escribió nada")
        return 0
    escribir(SABIAS, ms)
    print("escrito memoria/sabias.json (%d)" % len(ms["sabias"]))
    marcar_agenda("sabias", reg["id"], ruta, tema=reg["tema"], slug=reg["slug"], fixture=bool(g.get("fixture")))
    return 0


def registrar_video3d(d, estado, dry_run=False):
    """--video3d DIR: registra en memoria/videos3d.json el video de /video-3d entregado en DIR (videos3d/<fecha>-<slug>,
    con el guion.json de entrega de scripts/video3d.py entregar)."""
    ruta = os.path.normpath(os.path.relpath(os.path.abspath(d), RAIZ)) if os.path.isabs(d) else os.path.normpath(d)
    g = leer(os.path.join(RAIZ, ruta, "guion.json"), obligatorio=False)
    if not g or g.get("tipo") != "video3d" or not g.get("id"):
        print("ERROR: %s no tiene guion.json de entrega de /video-3d (scripts/video3d.py entregar)" % ruta, file=sys.stderr)
        return 1
    escenas = [e for e in g.get("escenas") or [] if isinstance(e, dict)]
    gancho = dict(g.get("gancho") or {}, texto=(escenas[0].get("texto") if escenas else ""))
    cierre = dict(g.get("cierre") or {}, texto=(escenas[-1].get("texto") if escenas else ""), final=(escenas[-1].get("final") if escenas else ""))
    reg = {"id": g["id"], "slug": g["slug"], "tema": g.get("tema", ""), "fecha": g["fecha"], "ruta": ruta,
           "estilo": (g.get("estilo") or {}).get("id"), "motor": g.get("motor"), "set": (g.get("mundo") or {}).get("set") or next((m.get("set") for m in (g.get("mundos") or {}).values() if m.get("set")), None),
           "mundos": sorted({"%s:%s" % (m.get("escala") or "pais", m.get("set") or m.get("receta") or "") for m in (g.get("mundos") or {}).values()}) or None,
           # con estilo y hora por mundo (m260): qué estilo y qué hora llevó cada mundo, para la rotación y el análisis
           "estilos": sorted({(g.get("estilo") or {}).get("id")} | {m.get("estilo") for m in (g.get("mundos") or {}).values()} - {None}) or None,
           "por_mundo": {k: {"estilo": m.get("estilo") or (g.get("estilo") or {}).get("id"), "hora": m.get("hora") or "dia"}
                         for k, m in (g.get("mundos") or {}).items()} or None,
           "idea_visual": g.get("idea_visual", ""), "gancho": gancho, "cierre": cierre, "paleta": g["paleta"], "musica": g["musica"],
           "duracion_s": g["duracion_s"], "creditos_voz": g.get("creditos_voz"), "desde": g.get("desde"), "estado": estado}
    if g.get("modo"):   # una saga de /video-3d (pueblo, relieve): /agenda y el digesto cuentan sus episodios
        reg["modo"] = g["modo"]
    if g.get("motor") == "teatrino":   # /teatrino: telones 2D y un objeto 3D del catálogo (sin estilo ni set de geodatos)
        reg["objeto"], reg["mundos_teatro"] = g.get("objeto"), g.get("mundos_teatro") or []
    if g.get("modo") == "express" and isinstance(g.get("evento"), dict):   # /noticia-express: qué pasó, cuándo y hasta qué hora valen los datos
        reg["evento"] = {k: g["evento"].get(k) for k in ("tipo", "que", "cuando", "donde", "corte", "minutos")}
        if g["evento"].get("a_medida"):   # sin plantilla, construido en la corrida: su reloj se mide aparte (trending.reloj_a_medida)
            reg["evento"]["a_medida"] = True
    if isinstance(g.get("serie"), dict):   # una parte de una serie 3D (2 o 3 partes): {slug, parte, de, titulo}
        reg["serie"] = {k: g["serie"].get(k) for k in ("slug", "parte", "de", "titulo")}
    ms = leer(VIDEOS3D, obligatorio=False) or json.loads(json.dumps(VACIO_VIDEOS3D))
    previos = [i for i, v in enumerate(ms["videos3d"]) if v.get("slug") == reg["slug"]]
    if previos:  # volver a registrar el mismo video reemplaza (y conserva «publicado»)
        if ms["videos3d"][previos[0]].get("estado") == "publicado" and estado == "listo":
            reg["estado"] = "publicado"
        ms["videos3d"][previos[0]] = reg
    else:
        ms["videos3d"].append(reg)
    ms["videos3d"].sort(key=lambda v: (v["fecha"], v["id"]))
    print("video 3D %s · %.0f s · estilo %s · gancho %s · %s" % (reg["id"], reg["duracion_s"], reg["estilo"], gancho.get("familia"), reg["estado"]))
    if dry_run:
        print("[dry-run] no se escribió nada")
        return 0
    escribir(VIDEOS3D, ms)
    print("escrito memoria/videos3d.json (%d)" % len(ms["videos3d"]))
    marcar_agenda("video3d", reg["id"], ruta, tema=reg["tema"], slug=reg["slug"], fixture=bool(g.get("fixture")))
    return 0


def registrar_express_historia(d, estado, dry_run=False):
    """--express-historia DIR: registra en memoria/express_historia.json la noticia express en mesa entregada en DIR
    (express-historia/<fecha>-<slug>, con el guion.json de entrega de scripts/express_historia.py entregar)."""
    ruta = os.path.normpath(os.path.relpath(os.path.abspath(d), RAIZ)) if os.path.isabs(d) else os.path.normpath(d)
    g = leer(os.path.join(RAIZ, ruta, "guion.json"), obligatorio=False)
    if not g or g.get("tipo") != "express_historia" or not g.get("id"):
        print("ERROR: %s no tiene guion.json de entrega de /noticia-express-historia (scripts/express_historia.py entregar)" % ruta, file=sys.stderr)
        return 1
    if g.get("fixture") and not dry_run:   # regla de oro 7: una maqueta nunca entra a la memoria
        print("ERROR: %s es una maqueta (fixture): no se registra" % ruta, file=sys.stderr)
        return 1
    fv = frases_video(g)
    frases = {k: fv.get(k) for k in ("gancho", "cierre", "cierre_tipo", "cierre_forma", "cierre_mecanismo", "visual", "familia", "aperturas")}
    frases.update(eleccion_video(g))
    reg = {"id": g["id"], "slug": g["slug"], "tema": g.get("tema", ""), "fecha": g["fecha"], "ruta": ruta, "modo": g.get("modo") or "express",
           "evento": g.get("evento") or {}, "paleta": g["paleta"], "musica": g["musica"], "duracion_s": g["duracion_s"],
           "creditos_voz": g.get("creditos_voz"), "estado": estado, "frases": frases}
    ms = leer(EXPRESS_HISTORIA, obligatorio=False) or json.loads(json.dumps(VACIO_EXPRESS_HISTORIA))
    previos = [i for i, v in enumerate(ms["express_historia"]) if v.get("slug") == reg["slug"]]
    if previos:
        if ms["express_historia"][previos[0]].get("estado") == "publicado" and estado == "listo":
            reg["estado"] = "publicado"
        ms["express_historia"][previos[0]] = reg
    else:
        ms["express_historia"].append(reg)
    ms["express_historia"].sort(key=lambda v: (v["fecha"], v["id"]))
    ev = reg["evento"]
    print("noticia express (mesa) %s · %s · %.0f s%s · cierre %s · %s" % (reg["id"], ev.get("tipo"), reg["duracion_s"],
                                                                        " · datos a las %s" % str(ev["corte"])[11:] if ev.get("corte") else "",
                                                                        frases["cierre_forma"], reg["estado"]))
    print(linea_eleccion(frases))
    if dry_run:
        print("[dry-run] no se escribió nada")
        return 0
    escribir(EXPRESS_HISTORIA, ms)
    print("escrito memoria/express_historia.json (%d)" % len(ms["express_historia"]))
    marcar_agenda("express_historia", reg["id"], ruta, tema=reg["tema"], slug=reg["slug"], fixture=bool(g.get("fixture")))
    return 0


def registrar_congreso(d, estado, dry_run=False):
    """--congreso DIR: registra en memoria/congreso.json el video de /congreso entregado en DIR (congreso/<fecha>-<slug>,
    con el guion.json de entrega de scripts/congreso.py entregar)."""
    ruta = os.path.normpath(os.path.relpath(os.path.abspath(d), RAIZ)) if os.path.isabs(d) else os.path.normpath(d)
    g = leer(os.path.join(RAIZ, ruta, "guion.json"), obligatorio=False)
    if not g or g.get("tipo") != "congreso" or not g.get("id"):
        print("ERROR: %s no tiene guion.json de entrega de /congreso (scripts/congreso.py entregar)" % ruta, file=sys.stderr)
        return 1
    fv = frases_video(g)
    frases = {k: fv.get(k) for k in ("gancho", "cierre", "cierre_tipo", "cierre_forma", "cierre_mecanismo", "visual", "familia", "aperturas")}
    frases.update(eleccion_video(g))
    reg = {"id": g["id"], "slug": g["slug"], "fecha": g["fecha"], "ruta": ruta, "iniciativa": g.get("iniciativa"), "ley": g.get("ley"),
           "votacion": g.get("votacion"), "nombrados": g.get("nombrados") or [], "paleta": g["paleta"], "musica": g["musica"],
           "duracion_s": g["duracion_s"], "creditos_voz": g.get("creditos_voz"), "estado": estado, "frases": frases}
    ms = leer(CONGRESO, obligatorio=False) or json.loads(json.dumps(VACIO_CONGRESO))
    previos = [i for i, v in enumerate(ms["congreso"]) if v.get("slug") == reg["slug"]]
    if previos:
        if ms["congreso"][previos[0]].get("estado") == "publicado" and estado == "listo":
            reg["estado"] = "publicado"
        ms["congreso"][previos[0]] = reg
    else:
        ms["congreso"].append(reg)
    ms["congreso"].sort(key=lambda v: (v["fecha"], v["id"]))
    print("congreso %s · iniciativa %s · %.0f s · %d nombrados · cierre %s · %s" % (reg["id"], reg["iniciativa"], reg["duracion_s"],
                                                                                 len(reg["nombrados"]), frases["cierre_forma"], reg["estado"]))
    print(linea_eleccion(frases))
    if dry_run:
        print("[dry-run] no se escribió nada")
        return 0
    escribir(CONGRESO, ms)
    print("escrito memoria/congreso.json (%d)" % len(ms["congreso"]))
    marcar_agenda("congreso", reg["id"], ruta, tema=str(reg.get("ley") or ""), slug=reg["slug"], fixture=bool(g.get("fixture")))
    return 0


def registrar_carrusel(d, estado, dry_run=False):
    """--carrusel DIR: registra en memoria/carruseles.json el carrusel entregado en DIR (<original>/carrusel, con el
    carrusel.json de entrega de scripts/carrusel.py entregar)."""
    ruta = os.path.normpath(os.path.relpath(os.path.abspath(d), RAIZ)) if os.path.isabs(d) else os.path.normpath(d)
    c = leer(os.path.join(RAIZ, ruta, "carrusel.json"), obligatorio=False)
    if not c or c.get("tipo") != "carrusel" or not c.get("id"):
        print("ERROR: %s no tiene carrusel.json de entrega (scripts/carrusel.py entregar)" % ruta, file=sys.stderr)
        return 1
    reg = {"id": c["id"], "slug": c["slug"], "tema": c.get("tema", ""), "fecha": c["fecha"], "ruta": ruta,
           "origen": c["origen"], "paleta": c["paleta"], "palabra_clave": c.get("palabra_clave"),
           "portada_forma": c.get("portada_forma"), "n_laminas": c.get("n_laminas"), "formatos": c.get("formatos") or [],
           "estado": estado}
    print("carrusel %s · %d láminas (%s) · portada %s · clave %s · %s" % (
        reg["id"], reg["n_laminas"] or 0, " + ".join(reg["formatos"]), reg["portada_forma"],
        json.dumps(reg["palabra_clave"], ensure_ascii=False), estado))
    if dry_run:
        print("[dry-run] no se escribió nada")
        return 0
    if c.get("fixture"):
        print("ERROR: %s es un carrusel de prueba (fixture): no se registra" % ruta, file=sys.stderr)
        return 1
    mc = leer(CARRUSELES, obligatorio=False) or json.loads(json.dumps(VACIO_CARRUSELES))
    previos = [i for i, v in enumerate(mc["carruseles"]) if (v.get("origen") or {}).get("ruta") == reg["origen"]["ruta"]]
    if previos:  # un carrusel por original: rehacerlo reemplaza (y conserva «publicado»)
        if mc["carruseles"][previos[0]].get("estado") == "publicado" and estado == "listo":
            reg["estado"] = "publicado"
        mc["carruseles"][previos[0]] = reg
    else:
        mc["carruseles"].append(reg)
    mc["carruseles"].sort(key=lambda v: (v["fecha"], v["id"]))
    escribir(CARRUSELES, mc)
    print("escrito memoria/carruseles.json (%d)" % len(mc["carruseles"]))
    return 0


def parte_serie(p):
    """Una parte de /serie en el registro: lo de serie.json y, si ya está entregada, su música y sus `frases` (como en
    --historia: lo que rota en el feed —familia, promesa, cierre— y quién eligió el gancho y el cierre), leídas del
    guion.json de su entrega. Una parte sin entregar, o entregada antes de guardar esto y sin guion, queda como antes."""
    reg = {k: p.get(k) for k in ("n", "titulo", "estado", "ruta", "duracion_s")}
    g = leer(os.path.join(RAIZ, p["ruta"], "guion.json"), obligatorio=False) if p.get("estado") == "entregada" and p.get("ruta") else None
    if g:
        reg.update(musica=g.get("musica"), frases=frases_video(g))
        if g.get("creditos_voz") is not None:   # lo que costó la voz de la parte (la agenda lo usa para su mediana)
            reg["creditos_voz"] = g["creditos_voz"]
    return reg


def registrar_serie(d, dry_run=False):
    """--serie DIR: registra en memoria/series.json la serie de series/<fecha>-<slug> (serie.json de scripts/serie.py)."""
    ruta = os.path.normpath(d)
    S = leer(os.path.join(RAIZ, ruta, "serie.json"), obligatorio=False)
    if not S or not S.get("slug"):
        print("ERROR: %s no tiene serie.json (scripts/serie.py preparar)" % ruta, file=sys.stderr)
        return 1
    reg = {"id": "%s-%s" % (S["fecha"], S["slug"]), "slug": S["slug"], "tema": S.get("tema"), "motor": S.get("motor"),
           "fecha": S["fecha"], "carpeta": ruta, "n_partes": len(S.get("partes") or []), "paleta": S.get("paleta"),
           "musica": S.get("musica"), "version_plan": S.get("version"), "estado": S.get("estado"),
           "partes": [parte_serie(p) for p in S.get("partes") or []]}
    ms = leer(SERIES, obligatorio=False) or json.loads(json.dumps(VACIO_SERIES))
    antes = next((x for x in ms["series"] if x.get("id") == reg["id"]), None) or {}
    ya = {p.get("n") for p in antes.get("partes") or [] if p.get("estado") == "entregada"}
    ms["series"] = [x for x in ms["series"] if x.get("id") != reg["id"]] + [reg]
    print("serie %s · %s · %d partes (%s) · %s" % (reg["id"], reg["motor"], reg["n_partes"],
                                                 ", ".join("%d %s" % (p["n"], p.get("estado") or "plan") for p in reg["partes"]), reg["estado"]))
    for p in reg["partes"]:
        fr = p.get("frases")
        if fr:
            print("  parte %d · música %s · gancho %s%s · promesa %s · cierre %s%s" % (
                p["n"], p.get("musica"), fr.get("familia"), " (eligió: %s)" % fr["gancho_elegido_por"] if fr.get("gancho_elegido_por") else "",
                fr.get("promesa_forma"), fr.get("cierre_forma"), " (eligió: %s)" % fr["cierre_elegido_por"] if fr.get("cierre_elegido_por") else ""))
    if dry_run:
        print("[dry-run] no se escribió nada")
        return 0
    escribir(SERIES, ms)
    print("escrito memoria/series.json (%d series)" % len(ms["series"]))
    for p in reg["partes"]:   # solo las partes que esta vez pasan a entregadas
        if p.get("estado") == "entregada" and p.get("ruta") and p["n"] not in ya:
            marcar_agenda("serie", "%s-parte-%d" % (S["slug"], p["n"]), p["ruta"], tema="%s %s" % (S.get("tema") or "", p.get("titulo") or ""),
                          slug=S["slug"], parte=p["n"], fixture=bool(S.get("fixture")))
    return 0


def registrar_youtube(d, estado="publicable", dry_run=False):
    """--youtube DIR: registra en memoria/youtube.json el video largo de series/<fecha>-<slug>/youtube (guion.json de
    scripts/youtube.py entregar)."""
    ruta = os.path.normpath(d)
    g = leer(os.path.join(RAIZ, ruta, "guion.json"), obligatorio=False)
    if not g or g.get("tipo") != "youtube":
        print("ERROR: %s no tiene guion.json de tipo youtube (scripts/youtube.py entregar)" % ruta, file=sys.stderr)
        return 1
    reg = {"id": g["id"], "slug": g["slug"], "tema": g.get("tema"), "serie": g.get("serie"), "carpeta": ruta, "fecha": g.get("fecha"),
           "duracion_s": g.get("duracion_s"), "titulo": g.get("titulo"),
           "capitulos": [{k: c.get(k) for k in ("numero", "titulo", "parte", "t")} for c in g.get("capitulos") or []],
           "paleta": g.get("paleta"), "musica": g.get("musica"), "creditos_voz": g.get("creditos_voz"), "partes": g.get("partes"),
           "estado": estado}
    print("youtube %s · %.1f min · %d capítulos · %s créditos" % (reg["id"], (reg["duracion_s"] or 0) / 60, len(reg["capitulos"]),
                                                               reg["creditos_voz"]))
    if dry_run or g.get("fixture"):
        print("[dry-run] no se escribió nada" if dry_run else "fixture: no se registra")
        return 0
    m = leer(YOUTUBE, obligatorio=False) or json.loads(json.dumps(VACIO_YOUTUBE))
    prev = next((x for x in m["videos"] if x.get("id") == reg["id"]), None)
    if prev and prev.get("estado") == "publicado":
        reg["estado"] = "publicado"
    m["videos"] = [x for x in m["videos"] if x.get("id") != reg["id"]] + [reg]
    escribir(YOUTUBE, m)
    print("escrito memoria/youtube.json (%d videos)" % len(m["videos"]))
    marcar_agenda("youtube", reg["id"], ruta, tema=reg.get("tema") or "", slug=reg["slug"])
    return 0


def registrar_anuncio(d, dry_run=False):
    """La pausa de anuncio de un video ya registrado (scripts/anuncio.py entregar deja <DIR>/anuncio.json): en su registro
    queda `anuncio` {marca, plantilla, dur_s, en_s, fecha} y `duracion_s` pasa a la del video con anuncio. Sin anuncio.json
    (se quitó), el registro pierde la marca."""
    d = os.path.relpath(os.path.abspath(d), RAIZ)
    fa = os.path.join(RAIZ, d, "anuncio.json")
    an = leer(fa) if os.path.exists(fa) else None
    hechos = 0
    for nombre in ("videos", "historias", "explicaciones", "congreso", "videos3d", "series", "express_historia"):   # m783: el registro de /explica es explicaciones.json
        ruta = os.path.join(RAIZ, "memoria", nombre + ".json")
        if not os.path.exists(ruta):
            continue
        M = leer(ruta)
        cambio = False
        regs = [r for v in M.values() if isinstance(v, list) for r in v if isinstance(r, dict)]
        regs += [p for r in regs for p in (r.get("partes") or []) if isinstance(p, dict)]
        for r in regs:
            if r.get("ruta") != d and not (r.get("hilo") and r["hilo"].rstrip("/") + "/video" == d):
                continue
            if an:
                r["anuncio"] = {k: an.get(k) for k in ("marca", "plantilla", "dur_s", "en_s", "fecha")}
                if an.get("duracion_s") and "duracion_s" in r:
                    r["duracion_s"] = an["duracion_s"]
            else:
                r.pop("anuncio", None)
            cambio, hechos = True, hechos + 1
        if cambio and not dry_run:
            escribir(ruta, M)
    if not hechos:
        print("ERROR: ningún registro de memoria/ apunta a %s (¿el video ya se registró con su flujo?)" % d, file=sys.stderr)
        return 1
    print("anuncio %s en %d registro(s) de %s%s" % ("anotado" if an else "quitado", hechos, d, " (dry-run)" if dry_run else ""))
    return 0


def marcar_agenda(flujo, pieza_id, ruta, tema="", slug="", parte=None, fixture=False):
    """m063: la pieza recién registrada marca `producido` el espacio de la agenda que tenía su tema. Lo escribe
    scripts/agenda.py (ligar_pieza); aquí solo se llama y se dice qué pasó. Una maqueta nunca toca la agenda."""
    ruta = str(ruta or "")
    if fixture or not ruta or os.path.isabs(ruta) or ruta.startswith("..") or ruta.replace("\\", "/").split("/")[0] == "sesiones":
        return None
    marcar_tendencia(flujo, pieza_id, ruta, tema=tema, slug=slug)
    try:
        import agenda as _agenda
        r = _agenda.ligar_pieza(flujo, pieza_id, ruta, tema=tema, slug=slug, parte=parte)
    except Exception as e:  # noqa: BLE001  (el registro ya está escrito: la agenda no lo tumba)
        print("AVISO agenda: no pude revisar la agenda (%s); si el tema estaba en un espacio: python3 scripts/agenda.py producido SLOT --ruta %s" % (e, ruta))
        return None
    if r["estado"] == "marcado":
        print("agenda %s: %s queda producido → %s" % (r["semana"], r["espacios"][0], ruta))
    elif r["estado"] == "ambiguo":
        print("AVISO agenda: %d espacios casan con esta pieza (%s): no marco ninguno; elige uno: python3 scripts/agenda.py producido SLOT --ruta %s"
              % (len(r["espacios"]), ", ".join(r["espacios"]), ruta))
    elif r["estado"] == "otro_formato":
        print("AVISO agenda: %s casa por tema pero su formato no es de /%s: no lo marco (python3 scripts/agenda.py tema SLOT --formato … o producido SLOT --ruta %s)"
              % (", ".join(r["espacios"]), flujo, ruta))
    return r


def marcar_tendencia(flujo, pieza_id, ruta, tema="", slug=""):
    """/trending v2 (usuario, 2026-12-14): la pieza recién registrada marca `producida` la tendencia de la que salió, para
    que `trending.py calibrar` compare la puntuación y el reloj con sus vistas. Lo escribe scripts/trending.py
    (ligar_pieza); aquí solo se llama y se dice qué pasó. Con las guardas de marcar_agenda: nunca una maqueta."""
    try:
        import trending as _trending
        r = _trending.ligar_pieza(flujo, pieza_id, ruta, tema=tema, slug=slug)
    except Exception as e:  # noqa: BLE001  (el registro ya está escrito: /trending no lo tumba)
        print("AVISO trending: no pude revisar ideas/trending.json (%s)" % e)
        return None
    if r["estado"] == "marcada":
        print("trending: %s queda producida → %s%s" % (r["ids"][0], ruta, " · %s" % r["a_tiempo"] if r.get("a_tiempo") else ""))
    elif r["estado"] == "ambigua":
        print("AVISO trending: %d tendencias casan con esta pieza (%s): no marco ninguna; elige una: python3 scripts/trending.py marcar ID --estado producida --pieza %s"
              % (len(r["ids"]), ", ".join(r["ids"]), ruta))
    return r


def resolver_pieza(flujo, pieza):
    """El id de registro de una pieza dada por su id o su slug → (id, encontrada). La parte de una serie es
    <serie>-parte-N (la serie, por id o slug)."""
    pieza = str(pieza or "").strip()
    ref = REGISTRO_COSTO.get(flujo)
    if not ref:
        return pieza, True   # sin registro propio (/ideas): se guarda como llega
    regs = (leer(globals()[ref[0]], obligatorio=False) or {}).get(ref[1], [])

    def buscar(nombre):
        for cond in (lambda v: v.get("id") == nombre, lambda v: v.get("slug") == nombre,
                     lambda v: str(v.get("id") or "").endswith("-" + nombre)):
            hay = [v for v in regs if cond(v)]
            if hay:
                return sorted(hay, key=lambda v: str(v.get("fecha") or ""))[-1]
        return None
    if flujo == "serie":
        m = re.match(r"^(.*)-parte-(\d+)$", pieza)
        v = buscar(m.group(1)) if m else None
        if v and any(p.get("n") == int(m.group(2)) for p in v.get("partes") or []):
            return "%s-parte-%d" % (v["id"], int(m.group(2))), True
    v = buscar(pieza)
    return (v["id"], True) if v else (pieza, False)


def registrar_costo(archivo, dry_run=False, reasignar=False):
    """--costo ARCHIVO: guarda en memoria/costos.json lo que midió costo.py de una o varias corridas (la misma corrida reemplaza)."""
    d = leer(archivo, obligatorio=False)
    entradas = d.get("costos") if isinstance(d, dict) and isinstance(d.get("costos"), list) else [d] if isinstance(d, dict) else None
    if not entradas:
        print("ERROR: %s debe ser una entrada {pieza, flujo, run, …} o {\"costos\": [entradas]} (lo arma scripts/costo.py --registrar)" % archivo, file=sys.stderr)
        return 2
    mc = leer(COSTOS, obligatorio=False) or json.loads(json.dumps(VACIO_COSTOS))
    for x in entradas:
        x = dict(x)
        tk = x.get("tokens") if isinstance(x.get("tokens"), dict) else {}
        falta = [k for k in ("pieza", "flujo", "run", "fecha") if not str(x.get(k) or "").strip()]
        num = lambda v: isinstance(v, (int, float)) and not isinstance(v, bool)   # noqa: E731
        if falta or x.get("flujo") not in FLUJOS_COSTO or not num(x.get("minutos")) or x["minutos"] < 0 \
                or not num(x.get("agentes")) or x["agentes"] < 1 or not num(tk.get("total")) or tk["total"] < 0:
            print("ERROR: costo %s: %s" % (json.dumps(x, ensure_ascii=False)[:90],
                  "sin " + ", ".join(falta) if falta else "flujo %r (va %s), o minutos, agentes o tokens.total que no son números válidos"
                  % (x.get("flujo"), "|".join(FLUJOS_COSTO))), file=sys.stderr)
            return 2
        if x.get("entrega") and (os.path.isabs(str(x["entrega"])) or str(x["entrega"]).startswith("..")):
            x.pop("entrega")
        x["pieza"], hay = resolver_pieza(x["flujo"], x["pieza"])
        if not hay:
            print("AVISO: %s no está en el registro de /%s (regístrala con memoria.py y vuelve a correr costo.py --registrar): se guarda como llegó" % (x["pieza"], x["flujo"]))
        x["registrado"] = time.strftime("%Y-%m-%d")
        previo = [i for i, v in enumerate(mc["costos"]) if v.get("run") == x["run"]]
        otra = previo and (mc["costos"][previo[0]].get("pieza"), mc["costos"][previo[0]].get("flujo")) != (x["pieza"], x["flujo"])
        if otra and not reasignar:
            # m362: registrar la misma corrida reemplaza, pero pasarla de una pieza a otra se pide a propósito
            v = mc["costos"][previo[0]]
            print("ERROR: la corrida %s ya está registrada con /%s %s; no la paso a /%s %s sin --reasignar (si estaba mal "
                  "asignada, quítala con memoria.py --quitar-costo %s)" % (x["run"], v.get("flujo"), v.get("pieza"), x["flujo"],
                  x["pieza"], x["run"]), file=sys.stderr)
            return 2
        if otra:
            print("AVISO: %s pasa de /%s %s a /%s %s (--reasignar)" % (x["run"], mc["costos"][previo[0]].get("flujo"),
                  mc["costos"][previo[0]].get("pieza"), x["flujo"], x["pieza"]))
        if previo:
            mc["costos"][previo[0]] = x
        else:
            mc["costos"].append(x)
        print("costo %s · /%s %s · %s min · %d agentes%s · %.2fM tokens (salida %.1fK)%s%s" % (
            x["run"], x["flujo"], x["pieza"], x["minutos"], x["agentes"],
            " (%d fallbacks)" % x["fallbacks"] if x.get("fallbacks") else "", tk["total"] / 1e6, (tk.get("output") or 0) / 1e3,
            " · hasta la entrega %s min" % x["minutos_pieza"] if x.get("minutos_pieza") else "", " · reemplaza" if previo else ""))
    mc["costos"].sort(key=lambda v: (str(v.get("fecha")), str(v.get("inicio") or ""), str(v.get("run"))))
    if dry_run:
        print("[dry-run] no se escribió nada")
        return 0
    escribir(COSTOS, mc)
    print("escrito memoria/costos.json (%d corridas de %d piezas)" % (len(mc["costos"]), len({(v["flujo"], v["pieza"]) for v in mc["costos"]})))
    return 0


def registrar_mejoras(archivo, dry_run=False):
    """--mejoras ARCHIVO: añade las mejoras al framework de una corrida a memoria/mejoras.json (sin repetir una pendiente).
    Cada una dice qué arreglo pide (`tipo_arreglo`) y a qué clase de falla pertenece (`clase`): mejoras_comun.falla_tipo."""
    d = leer(archivo, obligatorio=False)
    if not isinstance(d, dict) or not isinstance(d.get("mejoras"), list) or not d.get("flujo"):
        print("ERROR: %s debe ser {flujo, pieza, mejoras: [{area, tipo_arreglo, clase, problema, archivo, propuesta, gate?, criterio?, "
              "excepcion?}]} (referencias/fragmentos/mejoras.md)" % archivo, file=sys.stderr)
        return 2
    if d["flujo"] not in MC.FLUJOS:   # m767: lo que validate (M11) rechazaría no se escribe
        print("ERROR: flujo %r no es de los que lleva una mejora (%s): usa el de la corrida que la encontró" % (d["flujo"], "|".join(MC.FLUJOS)), file=sys.stderr)
        return 2
    mm = leer(MEJORAS, obligatorio=False) or json.loads(json.dumps(VACIO_MEJORAS))
    n_max = max([int(m["id"][1:]) for m in mm["mejoras"] if re.match(r"^m\d+$", str(m.get("id")))] or [0])
    nuevas = 0
    hoy = time.strftime("%Y-%m-%d")
    pieza = d.get("pieza") or ""
    for x in d["mejoras"]:
        x = dict(x)
        x["clase"] = str(x.get("clase") or d.get("clase") or "").strip()
        corto = json.dumps({k: x.get(k) for k in ("clase", "archivo", "problema")}, ensure_ascii=False)[:110]
        falta = [k for k in ("area", "problema") if not str(x.get(k) or "").strip()]
        mal = "sin " + ", ".join(falta) if falta else MC.falla_tipo(x)
        tipo = x.get("tipo_arreglo")
        # una mejora de tipo «nada» no se aplica: queda observada (cuenta su clase)
        estado = "observada" if tipo == "nada" else x.get("estado") or "pendiente"
        if not mal and (estado not in ESTADOS_MEJORA or (estado == "observada") != (tipo == "nada")):
            mal = "estado %r (una mejora de tipo «nada» queda observada; las demás, %s)" % (estado, "|".join(e for e in ESTADOS_MEJORA if e != "observada"))
        if not mal and os.path.isabs(str(x.get("archivo") or "")):
            mal = "el archivo va relativo a la raíz"
        clase = x["clase"]
        if not mal and tipo == "guia" and not x.get("excepcion"):
            # Una instrucción nueva no entra a una guía por una sola pieza: 3 de cada 4 de las que entraron así debieron
            # ser un gate, y ninguna detuvo una falla que volvía (auditoría del 2026-12-23).
            otras = MC.piezas_de_clase(mm["mejoras"], clase) - {pieza}
            if len(otras) < MC.PIEZAS_PARA_GUIA - 1:
                mal = ("una instrucción nueva entra a una guía cuando la misma clase ya se vio en otra pieza, y «%s» es de esta "
                       "sola. Regístrala con tipo_arreglo «nada» (queda contada y la próxima vez se admite); si el código puede "
                       "medirla, como «gate»; si es una decisión del usuario o una regla de verdad, con \"excepcion\": "
                       "\"decision_usuario\" o \"verdad\"" % clase)
        if mal:
            print("ERROR: mejora %s: %s" % (corto, mal), file=sys.stderr)
            return 2
        # m836: la MISMA falla no se anota otra vez. La misma (archivo y problema iguales, o la misma `clase`) que sigue
        # pendiente u observada suma una vez (`veces`, `visto`) en vez de crear un id; si su clase ya se había marcado hecha,
        # VOLVIÓ: se anota nueva con `reincide` y se dice (el arreglo no bastó). Una observada no absorbe a la que ya trae
        # un arreglo: esa entra como pendiente.
        # … ni a la que vuelve después de un arreglo ya hecho: esa se anota con `reincide`.
        antes = [m for m in mm["mejoras"] if m.get("clase") == clase and m["estado"] == "hecha"]
        mismas = [m for m in mm["mejoras"] if m["estado"] in ("pendiente", "observada") and
                  not (m["estado"] == "observada" and (tipo != "nada" or antes)) and
                  ((x.get("archivo") and m.get("archivo") == x["archivo"] and m["problema"] == x["problema"]) or m.get("clase") == clase)]
        misma = next((m for m in mismas if m["estado"] == "pendiente"), mismas[0] if mismas else None)   # la pendiente antes que la observada
        if misma is not None:
            misma["veces"] = int(misma.get("veces") or 1) + 1
            misma.setdefault("visto", []).append({"fecha": hoy, "pieza": pieza})
            print("ya %s: %s (van %d veces) · %s · %s" % (misma["estado"], misma["id"], misma["veces"], x.get("archivo") or clase, x["problema"][:60]))
            n_piezas = len(MC.piezas_de_clase(mm["mejoras"], misma.get("clase") or clase))
            if misma["estado"] == "observada" and n_piezas >= MC.PIEZAS_PARA_GUIA:
                print("  la clase «%s» ya se vio en %d piezas: la próxima mejora de esta clase puede proponer su arreglo" % (misma.get("clase") or clase, n_piezas))
            continue
        n_max += 1
        nueva = {"id": "m%03d" % n_max, "fecha": hoy, "flujo": d["flujo"],
                 "pieza": pieza, "area": MC.area_canonica(x["area"]), "archivo": x.get("archivo") or "",
                 "problema": x["problema"], "propuesta": x.get("propuesta") or "", "estado": estado,
                 "tipo_arreglo": tipo, "clase": clase}
        for k in ("gate", "criterio", "excepcion"):
            if str(x.get(k) or "").strip():
                nueva[k] = x[k]
        if antes:
            nueva["reincide"] = antes[-1]["id"]
            print("VOLVIÓ la clase «%s»: ya se había marcado hecha en %s%s; el arreglo no bastó%s" % (
                clase, ", ".join(m["id"] for m in antes[-3:]), " (commit %s)" % antes[-1]["commit"] if antes[-1].get("commit") else "",
                " (era de tipo %s: esta vez va la causa raíz o un gate)" % antes[-1]["tipo_arreglo"] if antes[-1].get("tipo_arreglo") in ("guia", "ejemplo") else ""))
        for r, m in MC.parecidas(x["problema"], [m for m in mm["mejoras"] if m["estado"] != "descartada" and m.get("clase") != clase][-400:]):
            print("  PARECIDA (%d %%) a %s [%s%s]: %s · si es la misma falla, regístrala con su clase y no se repetirá"
                  % (round(100 * r), m["id"], m["estado"], " · clase %s" % m["clase"] if m.get("clase") else "", m["problema"][:70]))
        mm["mejoras"].append(nueva)
        nuevas += 1
        print("m%03d · %s · %s · %s · %s" % (n_max, estado, tipo, x.get("archivo") or clase, x["problema"][:70]))
    if dry_run:
        print("[dry-run] no se escribió nada")
        return 0
    escribir(MEJORAS, mm)
    print("escrito memoria/mejoras.json (%d nuevas · %d pendientes en total)" % (nuevas, sum(m["estado"] == "pendiente" for m in mm["mejoras"])))
    return 0


def ver_mejoras(estado, ambito=None):
    mm = leer(MEJORAS, obligatorio=False) or VACIO_MEJORAS
    ms = [m for m in mm["mejoras"] if (not estado or m["estado"] == estado) and (not ambito or (m.get("ambito") or "framework") == ambito)]
    ms.sort(key=lambda m: (ESTADOS_MEJORA.index(m["estado"]), m["fecha"], m["id"]))
    for m in ms:
        print("%s · %s · %s · %s · %s%s\n    %s\n    → %s" % (m["id"], m["estado"], m["fecha"], m["flujo"], m.get("archivo") or "—",
              " · %s · %s" % (m["tipo_arreglo"], m.get("clase")) if m.get("tipo_arreglo") else "", m["problema"], m.get("propuesta") or "—"))
    pend = [m for m in ms if m["estado"] == "pendiente"]
    print("[mejoras] %d%s · pendientes: %d del framework y %d de una sola pieza (--ambito pieza|framework las separa)" % (
        len(ms), " %s" % estado if estado else "", sum(m.get("ambito") != "pieza" for m in pend), sum(m.get("ambito") == "pieza" for m in pend)))
    return 0


def ver_clases(texto):
    """--clases [TEXTO]: las clases de falla que ya hay en el registro (con TEXTO, las que lo llevan en su nombre o en un
    problema), de la más vista a la menos: antes de registrar una mejora se busca aquí su clase, para no inventar otra."""
    mm = leer(MEJORAS, obligatorio=False) or VACIO_MEJORAS
    t = MC.sin_tildes(texto or "").lower()
    clases = {}
    for m in mm["mejoras"]:
        if m.get("clase"):
            clases.setdefault(m["clase"], []).append(m)
    filas = []
    for c, ms in clases.items():
        if t and t not in c and not any(t in MC.sin_tildes(m["problema"]).lower() for m in ms):
            continue
        filas.append((len(MC.piezas_de_clase(mm["mejoras"], c)), c, ms))
    for n, c, ms in sorted(filas, key=lambda f: (-f[0], f[1])):
        print("%-34s %d pieza(s) · %s · %s\n    %s" % (c, n, ", ".join("%s %s" % (m["id"], m["estado"]) for m in ms[-4:]),
              "/".join(sorted({m.get("tipo_arreglo") or "sin tipo" for m in ms})), ms[-1]["problema"][:110]))
    print("[clases] %d%s" % (len(filas), " con «%s»" % texto if texto else ""))
    return 0


def marcar_mejora(mids, como, dry_run=False, commit=None, clase=None, ambito=None):
    """--marcar-mejora ID[,ID…] [--como ESTADO] [--commit HASH] [--clase C] [--ambito pieza|framework]: cambia el estado de
    una o varias mejoras. Al marcar `hecha` queda `fecha_hecha`; `--commit` anota el commit que la cierra (se puede añadir
    después repitiendo el comando: m836) y `--clase` le pone su clase (para que una reincidencia se reconozca).
    `--ambito pieza` la pasa a la lista aparte de arreglos de UNA pieza (un módulo, un objeto, un video entregado): no son
    mejoras del framework y `--ver-mejoras` las cuenta por separado. Sin --como solo cambian la clase o el ámbito."""
    mm = leer(MEJORAS, obligatorio=False) or json.loads(json.dumps(VACIO_MEJORAS))
    if commit and not MC.RE_COMMIT.match(commit):
        print("ERROR: --commit %r no es un hash de git (7 a 40 hexadecimales)" % commit, file=sys.stderr)
        return 2
    ids = [x for x in re.split(r"[,\s]+", mids) if x]
    faltan = [i for i in ids if not any(x["id"] == i for x in mm["mejoras"])]
    if faltan or not ids:
        print("ERROR: no hay mejora %s en memoria/mejoras.json" % ", ".join(faltan or [mids]), file=sys.stderr)
        return 1
    for mid in ids:
        m = next(x for x in mm["mejoras"] if x["id"] == mid)
        if como:
            m["estado"] = como
            if como == "hecha":
                m.setdefault("fecha_hecha", time.strftime("%Y-%m-%d"))
                if commit:
                    m["commit"] = commit
            else:
                m.pop("fecha_hecha", None)
                m.pop("commit", None)
        if clase:
            m["clase"] = clase
        if ambito == "pieza":
            m["ambito"] = "pieza"
        elif ambito == "framework":
            m.pop("ambito", None)
        if como == "hecha" and m.get("tipo_arreglo") in MC.TIPOS_CODIGO and not m.get("commit"):
            print("AVISO: %s es de tipo %s y se cierra sin --commit: sin el commit no se sabe qué arreglo dejó de bastar si la clase vuelve" % (mid, m["tipo_arreglo"]))
        print("%s → %s%s%s · %s" % (mid, como or m["estado"], " (%s)" % commit[:9] if commit and como == "hecha" else "",
              " · ámbito %s" % ambito if ambito else "", m["problema"][:70]))
    if not dry_run:
        escribir(MEJORAS, mm)
    return 0


def fundir_mejoras(mids, en, clase=None, dry_run=False):
    """--fundir-mejoras ID[,ID…] --en ID [--clase C]: varias pendientes que dicen la MISMA falla quedan en una. La de --en
    suma sus `veces` y sus piezas (`visto`); las demás quedan descartadas con `fundida_en`. Con --clase, todas la llevan:
    la próxima vez que esa falla aparezca se suma sola en vez de anotarse otra vez."""
    mm = leer(MEJORAS, obligatorio=False) or json.loads(json.dumps(VACIO_MEJORAS))
    por_id = {m["id"]: m for m in mm["mejoras"]}
    ids = [x for x in re.split(r"[,\s]+", mids) if x and x != en]
    faltan = [i for i in ids + [en] if i not in por_id]
    if faltan or not ids:
        print("ERROR: no hay mejora %s en memoria/mejoras.json" % ", ".join(faltan or [mids]), file=sys.stderr)
        return 1
    no_pend = [i for i in ids + [en] if por_id[i]["estado"] != "pendiente"]
    if no_pend:
        print("ERROR: solo se funden pendientes, y %s no lo está(n)" % ", ".join("%s (%s)" % (i, por_id[i]["estado"]) for i in no_pend), file=sys.stderr)
        return 2
    if clase and not MC.RE_CLASE.match(clase):
        print("ERROR: --clase %r: 2 a 6 palabras en minúsculas sin tildes unidas con guiones" % clase, file=sys.stderr)
        return 2
    destino = por_id[en]
    for i in ids:
        m = por_id[i]
        destino["veces"] = int(destino.get("veces") or 1) + int(m.get("veces") or 1)
        destino.setdefault("visto", []).extend([{"fecha": m["fecha"], "pieza": m.get("pieza") or ""}] + list(m.get("visto") or []))
        m["estado"] = "descartada"
        m["fundida_en"] = en
        destino.setdefault("fundidas", []).append(i)   # lo que la fundida decía de más se lee ahí
        m.pop("veces", None)
        if clase:
            m["clase"] = clase
        print("%s → fundida en %s · %s" % (i, en, m["problema"][:70]))
    if clase:
        destino["clase"] = clase
    print("%s queda con %d veces%s" % (en, destino["veces"], " · clase %s" % clase if clase else ""))
    if not dry_run:
        escribir(MEJORAS, mm)
    return 0


def conciliar_modos(dry_run=False):
    """Registros viejos sin «modo»: lo toma del hilo.json / dato.json de su entrega (o el del tipo)."""
    n = 0
    for archivo, clave, entrega, defecto in ((HILOS, "hilos", "hilo.json", "hilo"), (DATOS, "datos", "dato.json", "dato")):
        d = leer(archivo, obligatorio=False)
        if not d:
            continue
        cambia = False
        for r in d.get(clave, []):
            if r.get("modo"):
                continue
            j = leer(os.path.join(RAIZ, str(r.get("ruta", "")), entrega), obligatorio=False) or {}
            r["modo"] = j.get("modo") or defecto
            cambia, n = True, n + 1
            print("%s%s → modo %s" % ("[dry-run] " if dry_run else "", r.get("id"), r["modo"]))
        if cambia and not dry_run:
            escribir(archivo, d)
    print("[memoria] %d registro(s) con modo completado" % n)
    return 0


def quitar_costo(run, pieza=None, dry_run=False):
    """--quitar-costo RUN: quita de memoria/costos.json una corrida mal asignada (m351/m359/m338). Con `pieza`, solo si
    está ligada a esa pieza (por id o por slug: el id termina en «-<slug>»)."""
    mc = leer(COSTOS, obligatorio=False)
    if not mc or not isinstance(mc.get("costos"), list):
        print("ERROR: no hay memoria/costos.json", file=sys.stderr)
        return 1
    run = str(run or "").strip()
    ids = sorted({str(v.get("run")) for v in mc["costos"] if str(v.get("run") or "").startswith(run)}) if run else []
    if len(ids) > 1:
        print("ERROR: %s casa con varias corridas (%s): dalo completo" % (run, ", ".join(ids)), file=sys.stderr)
        return 2
    fuera = [v for v in mc["costos"] if ids and v.get("run") == ids[0]
             and (not pieza or v.get("pieza") == pieza or str(v.get("pieza")).endswith("-" + pieza))]
    if not fuera:
        print("ERROR: no hay en memoria/costos.json una corrida %s%s" % (run, " ligada a %s" % pieza if pieza else ""), file=sys.stderr)
        return 1
    for v in fuera:
        print("quito costo %s · /%s %s · %s min · %s agentes" % (v.get("run"), v.get("flujo"), v.get("pieza"), v.get("minutos"), v.get("agentes")))
    mc["costos"] = [v for v in mc["costos"] if not any(v is f for f in fuera)]
    if dry_run:
        print("[dry-run] no se escribió nada")
        return 0
    escribir(COSTOS, mc)
    print("escrito memoria/costos.json (%d corridas de %d piezas)" % (len(mc["costos"]), len({(v["flujo"], v["pieza"]) for v in mc["costos"]})))
    return 0


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    g = p.add_mutually_exclusive_group(required=True)
    g.add_argument("--registrar", metavar="SESION", help="carpeta sesiones/<slug> (hilo o dato según guion.tipo)")
    g.add_argument("--series", metavar="TEMA", help="busca series conocidas para un tema")
    g.add_argument("--datos", nargs="?", const="", metavar="TEMA", help="lista los datos registrados en memoria/datos.json (/dato), del más reciente al más antiguo; con TEMA filtra por palabras clave")
    g.add_argument("--conciliar-modos", action="store_true", help="completa «modo» en los registros de hilos.json y datos.json que no lo tienen, desde el hilo.json / dato.json de su entrega")
    g.add_argument("--informes", nargs="?", const="", metavar="TEMA", help="lista los informes de memoria/informes.json (/investigacion) y el siguiente N.º; con TEMA filtra")
    g.add_argument("--video", metavar="DIR", help="registra el video de /video entregado en DIR (hilos/<fecha>-<slug>/video) en memoria/videos.json")
    g.add_argument("--congreso", metavar="DIR", help="registra el video de /congreso entregado en DIR (congreso/<fecha>-<slug>) en memoria/congreso.json")
    g.add_argument("--express-historia", dest="express_historia", metavar="DIR", help="registra la noticia express en mesa entregada en DIR (express-historia/<fecha>-<slug>) en memoria/express_historia.json")
    g.add_argument("--video3d", metavar="DIR", help="registra el video de /video-3d entregado en DIR (videos3d/<fecha>-<slug>) en memoria/videos3d.json")
    g.add_argument("--sabias", metavar="DIR", help="registra el «¿Sabías que…?» de /sabias entregado en DIR (datos/<fecha>-<slug>/video) en memoria/sabias.json")
    g.add_argument("--historia", metavar="DIR", help="registra la historia de /historia entregada en DIR (historias/<fecha>-<slug>) en memoria/historias.json")
    g.add_argument("--explica", metavar="DIR", help="registra el video de /explica entregado en DIR (explicaciones/<fecha>-<slug>) en memoria/explicaciones.json")
    g.add_argument("--carrusel", metavar="DIR", help="registra el carrusel de /carrusel entregado en DIR (<original>/carrusel) en memoria/carruseles.json")
    g.add_argument("--serie", metavar="DIR", help="registra la serie de /serie (series/<fecha>-<slug>, con serie.json) en memoria/series.json")
    g.add_argument("--youtube", metavar="DIR", help="registra el video largo de /youtube-long (series/<fecha>-<slug>/youtube) en memoria/youtube.json")
    g.add_argument("--anuncio", metavar="DIR", help="anota en el registro del video entregado en DIR (con anuncio.json, de `anuncio.py entregar`) la pausa de anuncio que lleva y su duración nueva")
    g.add_argument("--mejoras", metavar="ARCHIVO", help="añade las mejoras al framework de una corrida (JSON {flujo, pieza, mejoras[]}) a memoria/mejoras.json")
    g.add_argument("--costo", metavar="ARCHIVO", help="guarda lo que midió costo.py de una corrida (JSON de costo.py --registrar) en memoria/costos.json")
    g.add_argument("--quitar-costo", metavar="RUN", help="quita de memoria/costos.json una corrida mal asignada (m351; con --pieza, solo si es de esa pieza)")
    g.add_argument("--ver-mejoras", nargs="?", const="", metavar="ESTADO", help="lista las mejoras de memoria/mejoras.json (con ESTADO: pendiente|hecha|descartada)")
    g.add_argument("--fundir-mejoras", metavar="ID[,ID…]", help="funde varias pendientes que dicen la misma falla en la de --en (suma veces y piezas; con --clase, todas la llevan)")
    g.add_argument("--clases", nargs="?", const="", metavar="TEXTO", help="lista las clases de falla del registro de mejoras (con TEXTO, las que lo llevan), de la más vista a la menos")
    g.add_argument("--marcar-mejora", metavar="ID[,ID…]", help="cambia el estado de una o varias mejoras (con --como; --commit y --clase opcionales)")
    p.add_argument("--ruta", help="carpeta de entrega, relativa a la raíz (hilos/<fecha>-<slug>, datos/<fecha>-<slug> o investigacion/<fecha>-<slug>/hilo)")
    p.add_argument("--informe", metavar="DIR", help="con --registrar: carpeta del informe (investigacion/<fecha>-<slug>, con informe.json) → memoria/informes.json")
    p.add_argument("--solo-informe", action="store_true", help="con --informe: registra solo el informe; el hilo ya está en hilos.json (flujo desde:<slug>)")
    p.add_argument("--estado", choices=["listo", "incompleto"], default="listo")
    p.add_argument("--hook", choices=HOOKS, metavar="<hook_tipo>", help="nombre del gancho (por defecto, guion.hook_tipo): " + "|".join(HOOKS))
    p.add_argument("--como", choices=ESTADOS_MEJORA, help="con --marcar-mejora: el nuevo estado")
    p.add_argument("--commit", help="con --marcar-mejora --como hecha: el commit que la cierra (m836)")
    p.add_argument("--clase", help="con --marcar-mejora: la clase de la mejora (las de la misma falla comparten clase: una que vuelve se reconoce)")
    p.add_argument("--en", metavar="ID", help="con --fundir-mejoras: la mejora que queda")
    p.add_argument("--ambito", choices=("pieza", "framework"), help="con --marcar-mejora: «pieza» = el arreglo de UNA pieza, no del framework; con --ver-mejoras: solo las de ese ámbito")
    p.add_argument("--dry-run", action="store_true")
    p.add_argument("--max", type=int, default=12)
    p.add_argument("--pieza", help="con --quitar-costo: solo si la corrida está ligada a esta pieza (id o slug)")
    p.add_argument("--reasignar", action="store_true", help="con --costo: una corrida ya registrada con otra pieza pasa a esta (m362)")
    a = p.parse_args()
    if a.anuncio:
        return registrar_anuncio(a.anuncio, a.dry_run)
    if a.mejoras:
        return registrar_mejoras(a.mejoras, a.dry_run)
    if a.costo:
        return registrar_costo(a.costo, a.dry_run, a.reasignar)
    if a.quitar_costo:
        return quitar_costo(a.quitar_costo, a.pieza, a.dry_run)
    if a.ver_mejoras is not None:
        if a.ver_mejoras and a.ver_mejoras not in ESTADOS_MEJORA:
            p.error("--ver-mejoras: %s" % "|".join(ESTADOS_MEJORA))
        return ver_mejoras(a.ver_mejoras, a.ambito)
    if a.fundir_mejoras:
        if not a.en:
            p.error("--fundir-mejoras exige --en ID (la que queda)")
        return fundir_mejoras(a.fundir_mejoras, a.en, a.clase, a.dry_run)
    if a.clases is not None:
        return ver_clases(a.clases)
    if a.marcar_mejora:
        if not (a.como or a.clase or a.ambito):
            p.error("--marcar-mejora exige --como hecha|descartada|pendiente (o --clase / --ambito para cambiar solo eso)")
        return marcar_mejora(a.marcar_mejora, a.como, a.dry_run, a.commit, a.clase, a.ambito)
    if a.conciliar_modos:
        return conciliar_modos(a.dry_run)
    if a.video:
        return registrar_video(a.video, a.estado, a.dry_run)
    if a.carrusel:
        return registrar_carrusel(a.carrusel, a.estado, a.dry_run)
    if a.serie:
        return registrar_serie(a.serie, a.dry_run)
    if a.youtube:
        return registrar_youtube(a.youtube, dry_run=a.dry_run)
    if a.video3d:
        return registrar_video3d(a.video3d, a.estado, a.dry_run)
    if a.sabias:
        return registrar_sabias(a.sabias, a.estado, a.dry_run)
    if a.congreso:
        return registrar_congreso(a.congreso, a.estado, a.dry_run)
    if a.express_historia:
        return registrar_express_historia(a.express_historia, a.estado, a.dry_run)
    if a.historia:
        return registrar_historia(a.historia, a.estado, a.dry_run)
    if a.explica:
        return registrar_explica(a.explica, a.estado, a.dry_run)
    if a.datos is not None:
        return listar_datos(a.datos, a.max)
    if a.informes is not None:
        return listar_informes(a.informes, a.max)
    if a.solo_informe and not a.informe:
        p.error("--solo-informe exige --informe <dir>")
    if a.series:
        claves = _fuentes.palabras_clave(a.series)
        if not claves:
            print("ERROR: el tema no tiene palabras de ≥ 4 letras", file=sys.stderr)
            return 2
        ss = _fuentes.buscar_series(leer(FUENTES).get("series", []), claves)
        print("tema: %s · claves: %s · series: %d" % (a.series, ", ".join(claves), len(ss)))
        for s in ss[: a.max]:
            print("  " + _fuentes.fmt_serie(s))
        return 0
    if not a.ruta:
        p.error("--registrar requiere --ruta <carpeta de entrega relativa>")
    return registrar(a)


if __name__ == "__main__":
    sys.exit(main())
