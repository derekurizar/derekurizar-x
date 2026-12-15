#!/usr/bin/env python3
"""express.py — /noticia-express: UN hecho que acaba de pasar, validado, en un video 3D de ≤ 60 s.

Es el modo `express` de /video-3d (scripts/video3d.py preparar --modo express): mismo motor, misma entrega. Aquí vive
lo propio de una noticia de última hora: el hecho (`evento.json`), la frescura, el mínimo para publicar, los datos
PRELIMINARES con su hora de corte, la atribución, lo sensible y las plantillas de escenario. Guía:
referencias/flujo-express.md. La misma verdad sirve a /noticia-express-historia (scripts/express_historia.py: el hecho
en 2D, sobre la mesa de archivo, sin plantilla): usa `evento`, `leer`, `reloj`, los digestos y `gates_texto` (NX1–NX7 y
NX9); NX8 y NX10 son del 3D. En la mesa el hecho puede ser de cualquier tipo de TIPOS_MESA (usuario, 2026-12-08). Decisiones del usuario (2026-11-30): siempre 3D y bien detallado; el hecho central con
1 fuente oficial o 2 medios de grupos distintos; lo de una sola fuente, atribuido y «Preliminar» con su hora de corte;
lo que nadie sostiene no se dice; una sola parada (gancho y cierre juntos); extra en la agenda. Desde el 2026-12-14 la
plantilla es un atajo y no un requisito: sin plantilla del tipo, el express se construye A MEDIDA (`evento --a-medida`:
a lo más MUNDOS_A_MEDIDA mundos, la vara de un /video-3d normal, cualquier tipo de TIPOS_MESA).

Archivos del TRABAJO (sesiones/video3d-<slug>/; en la mesa, sesiones/express-<slug>/):
  evento.json            {tipo, que, donde {nombre, depto, lon, lat}, cuando «AAAA-MM-DDTHH:MM», central (id del hecho),
                          personas [{nombre, papel victima|senalado|detenido|autoridad|otro, menor, identidad [ids],
                          sentencia_firme}], inicio (cuándo arrancó la corrida)}
  verificacion_*.json    la forma del historia-verificador (hechos[], cifras[] con estado y fuentes[]); un dato que puede
                          cambiar lleva además `preliminar: true` y `corte: «AAAA-MM-DDTHH:MM»` (hasta cuándo vale)
  fuentes/               una copia fechada de cada página leída (la caché común se pisa al volver a leer)

Gates (NX): los de los datos los corre `evento --check`; los del guion, `video3d.py guion --check` (gates()).
  NX1 frescura      el hecho tiene tipo, qué, dónde y cuándo (con hora); pasó hace ≤ 48 h; ≥ 1 fuente publicada hoy o ayer
  NX2 hecho central confirmado (2 grupos) o de una fuente OFICIAL
  NX3 preliminar    lo que puede cambiar lleva `preliminar` y `corte`; en pantalla el chip «Preliminar · HH:MM» (el
                    `aviso` del guion) y la fuente de la cifra; la voz dice la hora de corte una vez (`corte_dice`)
  NX4 atribución    lo de una sola fuente no oficial se atribuye en la voz de su escena
  NX5 magnitud      (sismo) la oficial es la de INSIVUMEH; otra, o dos distintas, van atribuidas, nunca promediadas
  NX6 sensibles     nadie es culpable sin sentencia firme; la víctima se nombra solo si es adulta y su identidad la dio
                    la autoridad o 2 medios; nunca un menor; sin detalle morboso
  NX7 duración      42–57 s estimados; ≤ 60 s con la voz real (video3d.py)
  NX8 plantilla     el guion sale de una plantilla admitida (design/sets3d/express/<tipo>.json) y usa solo sus piezas; o
                    el hecho es A MEDIDA (`evento.a_medida`): sin plantilla y con ≤ 3 mundos construidos en la corrida
  NX9 caption       cada plataforma dice la hora de corte («Datos a las HH:MM»)
  NX10 lo dibujado  el 3D no dibuja daños que nadie reportó: una sacudida con `danos` > 0 va en una escena que ancla el
                    hecho o la cifra que los sostiene (lo dibujado también se afirma)

Subcomandos:
  evento TRABAJO --tipo T --que "…" --cuando AAAA-MM-DDTHH:MM --donde "…" [--depto D] [--lon X --lat Y] [--en-obra|--a-medida]   crea evento.json
                                    (--en-obra: el TRABAJO con el que se HACE una plantilla; NX8 solo avisa hasta `admitir`.
                                    --a-medida: no hay plantilla del tipo; el mundo se construye en la corrida y se entrega)
  evento TRABAJO --check            NX1–NX6 sobre evento.json y los verificacion_*.json
  leer URL --trabajo TRABAJO        baja la página OTRA VEZ, guarda una copia fechada en TRABAJO/fuentes/ y dice qué
                                    `archivo` citar (historia.py leer sirve la versión guardada: no vale para algo que cambia)
  fuentes [TIPO]                    dónde mirar primero según el tipo de hecho
  sismo [--horas 24] [--min 3.5]    los sismos recientes en Guatemala y alrededor según el USGS (apoyo: la magnitud
                                    oficial es la de INSIVUMEH)
  plantillas [TIPO]                 las plantillas de escenario y si están admitidas
  plantilla TRABAJO NOMBRE          trae una plantilla al TRABAJO: TRABAJO/plantilla.json (el guion modelo que el director
                                    rellena) y su referencia visual ya verificada (verificacion_visual_<mundo>.json)
  admitir NOMBRE --desde TRABAJO [--tipos T…] [--para "…"] [--aprobada]
                                    congela el guion de un TRABAJO como plantilla: exige `guion --check` en 0 y el crítico
                                    ≥ 4 en cada mundo de cerca (critica.json); solo --aprobada (el usuario vio la hoja) la admite
  digesto TRABAJO --para investigador|verificador|director|guionista   el encargo de cada agente (guionista: la mesa)
  reloj TRABAJO [--fin]             minutos desde que arrancó la corrida; --fin lo deja escrito al entregar
Salida: 0 ok · 1 falla · 2 uso incorrecto
"""
import argparse
import datetime
import json
import os
import re
import shutil
import subprocess
import sys
import unicodedata

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import fuentes_web as FW  # noqa: E402

TIPOS = ("sismo", "ley", "crimen", "desastre")
# /noticia-express-historia (la mesa de archivo, 2D) no depende de una plantilla de escenario: cuenta cualquier hecho
# verificable (usuario, 2026-12-08). En el 3D, TIPOS son los que pueden tener plantilla; A MEDIDA (usuario, 2026-12-14:
# «¿por qué ese framework limita a plantillas cuando debería ser un video 3D que aunque se construya es express y dura
# menos de 1 minuto?») el mundo se construye en la corrida y el hecho puede ser cualquiera de TIPOS_MESA.
TIPOS_MESA = TIPOS + ("justicia", "politica", "accidente", "servicio", "otro")
MUNDOS_A_MEDIDA = 3            # NX8 a medida: «lo que pida la historia, pero máximo 3 mundos» (usuario, 2026-12-14)
A_MEDIDA_MIN = 90              # el reloj de referencia de un express a medida (los 3D de ≤ 60 s: mediana 86 min, 7 medidos)
TIPO_MESA = "express_historia"   # video.json → tipo de un TRABAJO de la mesa (scripts/express_historia.py)
PLANTILLAS = os.path.join(RAIZ, "design", "sets3d", "express")
ZONA = datetime.timezone(datetime.timedelta(hours=-6))   # la hora de Guatemala (sin horario de verano)
VENTANA_H = 48                 # NX1: el hecho pasó hace a lo más esto
VENTANA_DIAS = 1               # NX1: ≥ 1 fuente publicada hoy o ayer (respecto de `cuando`)
DURACION_S = (42, 57)          # NX7: estimado; el objetivo de preparar es 50
TECHO_REAL_S = 60.0            # NX7: con la voz real
RE_ISO = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$")
PAPELES = ("victima", "senalado", "detenido", "autoridad", "otro")
# NX4 · una atribución hablada (las de /noticias, 361fd75^:scripts/noticias.py, más las de historia.py)
SEGUN = re.compile(r"\bseg[uú]n\b|\bde acuerdo con\b|\binform[oó]\b|\bindic[oó]\b|\bconfirm[oó]\b|\breport[oó]\b|\breporta\b|\bafirm[oó]\b|"
                   r"\bdijo\b|\bdice\b|\bseñal[oó]\b|\bregistr[oó]\b|\bcalcul[oó]\b|\bestim[oó]\b|\bmidi[oó]\b|\bubic[oó]\b|\blocaliz[oó]\b|"
                   r"\bpara (?:el|la) [A-ZÁÉÍÓÚ]", re.I)   # «para el Servicio Geológico de Estados Unidos fue de…»
# NX6 · nadie es culpable sin sentencia firme (la lista de historia.VETADAS, ampliada para una nota roja)
VETADAS = re.compile(r"\b(?:culpables?|asesin[oa]s?|homicidas?|sicari[oa]s?|delincuentes?|criminal(?:es)?|ladr[oó]n(?:es)?|ladronas?|"
                     r"corrupt[oa]s?|pandiller[oa]s?|marer[oa]s?|extorsionistas?|violador(?:es)?|secuestrador(?:es|as?)?|"
                     r"narcotraficantes?|narcos?|femicidas?)\b", re.I)
# NX6 · sin detalle morboso: cómo quedó un cuerpo no es información
MORBO = re.compile(r"\b(?:descuartiz\w+|desmembr\w+|decapit\w+|degoll\w+|mutil\w+|calcin\w+|ensangrentad\w+|charco de sangre|"
                   r"cad[aá]ver(?:es)? (?:tirad|abandonad|envuelt|embolsad)\w*|restos humanos|v[ií]sceras|tiro de gracia)\b", re.I)
RE_PRELIMINAR = re.compile(r"\bpreliminar(?:es)?\b", re.I)
# NX10 · eventos que dibujan daño, con el `danos` que traen si el guion no lo dice (sus fichas en video/maqueta/eventos/)
DANOS_TIPOS = {"sacudircasas": 0.7, "terremoto": 0.6}
PUNTAJE_PLANTILLA = 4          # admitir: el crítico da ≥ 4 en detalle, vida, realismo y claridad a cada mundo de cerca (el mínimo de un video es 3)
HORAS_PALABRA = {1: "una", 2: "dos", 3: "tres", 4: "cuatro", 5: "cinco", 6: "seis", 7: "siete", 8: "ocho", 9: "nueve", 10: "diez",
                 11: "once", 12: "doce"}
# Dónde mirar primero (sale en `fuentes` y en el digesto). La clase de cada dominio la da historia.clasificar: cualquier
# .gob.gt es oficial; usgs.gov también. Las redes no se leen con `leer`: se capturan con Claude in Chrome (solo lectura)
# y solo cuentan las cuentas oficiales de la institución (ver referencias/flujo-express.md § Redes).
FUENTES_TIPO = {
    "sismo": ["INSIVUMEH (insivumeh.gob.gt): boletín sismológico; SU magnitud es la oficial",
              "USGS (earthquake.usgs.gov): python3 scripts/express.py sismo  →  hora, magnitud, profundidad y epicentro",
              "CONRED (conred.gob.gt): daños, personas afectadas y recomendaciones, siempre con su hora de corte",
              "prensa (≥ 2 grupos de scripts/fuentes_web.py MEDIOS) para lo que las instituciones aún no publican"],
    "ley": ["Congreso (congreso.gob.gt): nota oficial de la sesión, número de decreto o de iniciativa, votos",
            "Diario de Centro América (dca.gob.gt): la publicación; hasta entonces la ley NO está vigente",
            "AGN (agn.gt) y prensa (≥ 2 grupos) para qué cambia y desde cuándo",
            "si hubo votación nominal: la base de /congreso (referencias/congreso/captura.md)"],
    "crimen": ["PNC (pnc.gob.gt) y Ministerio Público (mp.gob.gt): qué pasó, dónde, capturas; nadie es culpable",
               "INACIF (inacif.gob.gt): identificación, solo si ya es pública",
               "prensa (≥ 2 grupos) para lo demás; un solo medio = atribuido y preliminar",
               "bomberos (CBM, CVB) por medio de la prensa que los cita: la cita literal lleva su nombre"],
    "desastre": ["CONRED (conred.gob.gt): boletín informativo con evacuados, albergados, daños y su hora de corte",
                 "INSIVUMEH (insivumeh.gob.gt): lluvia, ríos, actividad volcánica",
                 "prensa (≥ 2 grupos) para el lugar y lo que se ve; nunca un video o una foto de redes como fuente"],
    "justicia": ["Ministerio Público (mp.gob.gt), Organismo Judicial (oj.gob.gt) y Corte de Constitucionalidad (cc.gob.gt): la "
                 "resolución, la captura o la audiencia, con su fecha; el estado del caso, a la fecha",
                 "AGN (agn.gt) y prensa (≥ 2 grupos) para lo que resolvió el juez y lo que sigue; nadie es culpable sin sentencia firme",
                 "la defensa y el señalado: lo que digan va atribuido y como cita"],
    "politica": ["Presidencia y ministerios (*.gob.gt), Congreso (congreso.gob.gt), TSE (tse.org.gt): el comunicado, el acuerdo o el "
                 "resultado, con su hora",
                 "Diario de Centro América (dca.gob.gt) si es un nombramiento, una destitución o un acuerdo: hasta que se publica no rige",
                 "AGN (agn.gt) y prensa (≥ 2 grupos); una renuncia o un anuncio sin documento oficial = atribuido y preliminar"],
    "accidente": ["PNC y su Departamento de Tránsito (pnc.gob.gt), CONRED (conred.gob.gt), PROVIAL / CIV (civ.gob.gt): qué pasó, dónde "
                  "(ruta y kilómetro) y el paso; heridos y fallecidos siempre con su hora de corte",
                  "bomberos (CBM, CVB) por medio de la prensa que los cita: la cita literal lleva su nombre",
                  "prensa (≥ 2 grupos); nunca la causa ni un culpable que la autoridad no haya dicho"],
    "servicio": ["la institución o la empresa que da el servicio (INDE, EEGSA, Energuate, EMPAGUA, la municipalidad, la SAT, el IGSS): "
                 "qué falla, dónde, desde cuándo y cuándo vuelve, con su hora",
                 "el regulador (CNEE, SIT, CONRED si hay emergencia) y AGN (agn.gt)",
                 "prensa (≥ 2 grupos) para el alcance; el comunicado de una empresa privada cuenta como una sola fuente no oficial: atribuido"],
    "otro": ["la institución oficial del tema (*.gob.gt) y AGN (agn.gt): el hecho central con 1 fuente oficial",
             "prensa: ≥ 2 medios de grupos distintos (scripts/fuentes_web.py MEDIOS) si la oficial aún no publica",
             "lo que puede cambiar en las próximas horas, siempre con su hora de corte"],
}

# La mesa abre con una foto (Portada A; usuario, 2026-12-08: foto siempre, en cascada). Lo que cambia en los encargos:
FOTOS_INVESTIGADOR = ("Fotos: en `fotos[]`, la candidata del cuadro 0 (qué muestra y de qué nota es: `express.py leer` dice "
                      "«og:image: sí» cuando la nota trae una) y, si la hay, una oficial; nunca una de redes, de víctimas ni de menores.")
FOTO_VERIFICADOR = (
    "- La foto del cuadro 0 es OBLIGATORIA y la bajas tú, en cascada (≤ 3 descargas): 1) la oficial del hecho (`python3 "
    "scripts/historia.py foto %(t)s --id nx-f01 --de-fuente <url de la nota oficial ya leída> --descripcion \"…\" --protagonista`); "
    "2) la de un medio de la lista, con su crédito (el mismo comando con la nota del medio); 3) una de referencia del lugar o de "
    "la institución (`--commons \"File:…\" --referencia --lugar \"…\"`, o `--de-fuente … --referencia`). Nunca un icono, un "
    "mapa, una captura de redes, un cuerpo, una víctima ni un menor. `python3 scripts/historia.py foto --help` trae las banderas.")


def leer(ruta, defecto=None):
    try:
        with open(ruta, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return defecto


def escribir(ruta, obj):
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)
        f.write("\n")


def rel(ruta):
    return os.path.relpath(ruta, RAIZ)


def plano(s):
    s = unicodedata.normalize("NFD", str(s or "").lower())
    return re.sub(r"\s+", " ", "".join(c for c in s if unicodedata.category(c) != "Mn")).strip()


def ahora():
    """La hora de Guatemala. EXPRESS_AHORA=AAAA-MM-DDTHH:MM la fija (pruebas y maquetas)."""
    fijo = os.environ.get("EXPRESS_AHORA")
    if fijo:
        return hora(fijo)
    return datetime.datetime.now(ZONA).replace(second=0, microsecond=0, tzinfo=None)


def hora(s):
    """«AAAA-MM-DDTHH:MM» → datetime (hora de Guatemala), o None."""
    if not isinstance(s, str) or not RE_ISO.match(s):
        return None
    try:
        return datetime.datetime.strptime(s, "%Y-%m-%dT%H:%M")
    except ValueError:
        return None


def hhmm(s):
    d = hora(s)
    return d.strftime("%H:%M") if d else None


def formas_de_hora(s):
    """Cómo puede decir la voz una hora de corte: «las tres», «la una», «mediodía», «medianoche» (cifras en palabras)."""
    d = hora(s)
    if not d:
        return []
    h12 = d.hour % 12 or 12
    out = ["la una" if h12 == 1 else "las %s" % HORAS_PALABRA[h12], "%d:%02d" % (d.hour, d.minute), d.strftime("%H:%M")]
    if d.hour == 12:
        out.append("mediodia")
    if d.hour == 0:
        out.append("medianoche")
    return out


def evento(trabajo):
    return leer(os.path.join(trabajo, "evento.json"), {}) or {}


def es_mesa(trabajo):
    """¿El TRABAJO es de /noticia-express-historia (la mesa de archivo, video.json → tipo express_historia)?"""
    return bool(trabajo) and (leer(os.path.join(trabajo, "video.json"), {}) or {}).get("tipo") == TIPO_MESA


def tipos_de(trabajo):
    """Los tipos de hecho que admite ese TRABAJO: en la mesa y en un 3D a medida (`evento.a_medida`), cualquiera de
    TIPOS_MESA; en un 3D de plantilla, los que pueden tenerla."""
    return TIPOS_MESA if es_mesa(trabajo) or evento(trabajo).get("a_medida") else TIPOS


def verificaciones(trabajo):
    """[(archivo, json)] de los verificacion_*.json del TRABAJO (sin los de referencia visual)."""
    try:
        nombres = sorted(n for n in os.listdir(trabajo) if n.startswith("verificacion") and n.endswith(".json") and "_visual_" not in n)
    except OSError:
        nombres = []
    return [(n, leer(os.path.join(trabajo, n), {}) or {}) for n in nombres]


def items(trabajo):
    """{id: hecho o cifra} de las verificaciones, con `_clase` (hechos | cifras)."""
    out = {}
    for _, d in verificaciones(trabajo):
        for clase in ("hechos", "cifras"):
            for h in d.get(clase) or []:
                if isinstance(h, dict) and h.get("id"):
                    out.setdefault(h["id"], dict(h, _clase=clase))
    return out


def respaldo(item, trabajo=None):
    """Lo que sostiene un ítem: {clases, grupos, oficial, dominios, fallas} con las fuentes que CUENTAN (archivo local,
    cita literal dentro y dominio de la lista: historia.revisar_fuentes)."""
    import historia as HI   # aquí: historia importa video (pesado) y express se importa desde video3d
    fallas, avisos = [], []
    propios = (leer(os.path.join(trabajo, "video3d.json"), {}) or {}).get("dominios_propios") or [] if trabajo else []
    validas, _ = HI.revisar_fuentes(item, propios, fallas, avisos, item.get("id") or "?")
    return {"clases": [c for c, _, _ in validas], "grupos": sorted({g for _, g, _ in validas}),
            "oficial": any(c == "oficial" for c, _, _ in validas),
            "dominios": [FW.dominio(f.get("url")) for _, _, f in validas], "fechas": [f.get("fecha") for _, _, f in validas],
            "fallas": fallas, "avisos": avisos}


def es_magnitud(item):
    return bool(re.search(r"\bmagnitud\b", plano("%s %s %s" % (item.get("texto"), item.get("concepto"), item.get("unidad")))))


def de_insivumeh(r):
    return any(d == "insivumeh.gob.gt" or d.endswith(".insivumeh.gob.gt") for d in r["dominios"])


# ---------- NX1–NX6 sobre los datos (evento --check) ----------
def revisar_evento(trabajo):
    """→ (fallas, avisos, resumen{id: respaldo})."""
    E, fallas, avisos = evento(trabajo), [], []
    if not E:
        return ["NX1 falta evento.json: python3 scripts/express.py evento %s --tipo … --que … --cuando … --donde …" % rel(trabajo)], [], {}
    # NX1 · el hecho y su frescura
    if E.get("tipo") not in tipos_de(trabajo):
        fallas.append("NX1 evento.tipo «%s» (hay: %s)" % (E.get("tipo"), ", ".join(tipos_de(trabajo))))
    if len((E.get("que") or "").strip()) < 12:
        fallas.append("NX1 evento.que: qué pasó, en una frase")
    if not ((E.get("donde") or {}).get("nombre") or "").strip():
        fallas.append("NX1 evento.donde.nombre: dónde pasó (el lugar; `depto`, `lon` y `lat` si se saben)")
    cuando, hoy = hora(E.get("cuando")), ahora()
    if not cuando:
        fallas.append("NX1 evento.cuando es «AAAA-MM-DDTHH:MM» (hora de Guatemala): una noticia tiene hora")
    else:
        horas = (hoy - cuando).total_seconds() / 3600
        if horas < -0.25:
            fallas.append("NX1 evento.cuando (%s) está en el futuro" % E["cuando"])
        elif horas > VENTANA_H:
            fallas.append("NX1 el hecho pasó hace %.0f h (tope %d h): ya no es express; es de /video-3d o /historia" % (horas, VENTANA_H))
    its = items(trabajo)
    R = {i: respaldo(x, trabajo) for i, x in its.items()}
    for i, r in R.items():
        fallas += r["fallas"]
    publicables = {i: x for i, x in its.items() if x.get("estado") in ("confirmado", "una_fuente")}
    for i, x in publicables.items():
        r = R[i]
        if not r["clases"]:
            fallas.append("NX2 %s está «%s» y ninguna de sus fuentes cuenta (archivo local, cita literal y dominio de la lista)" % (i, x["estado"]))
        elif x["estado"] == "confirmado" and len(r["grupos"]) < 2:
            fallas.append("NX2 %s está «confirmado» con un solo grupo (%s): es `una_fuente`" % (i, ", ".join(r["grupos"])))
    if cuando and publicables:
        desde = (cuando - datetime.timedelta(days=VENTANA_DIAS)).date().isoformat()
        if not any((f or "") >= desde for r in (R[i] for i in publicables) for f in r["fechas"]):
            fallas.append("NX1 ninguna fuente está fechada desde el %s: hace falta al menos una publicada el día del hecho o el anterior "
                          "(`fecha` de cada fuente)" % desde)
    # NX2 · el hecho central
    c = E.get("central")
    if not c or c not in its:
        fallas.append("NX2 evento.central: el id del hecho que dice QUÉ PASÓ (de los verificacion_*.json)")
    elif its[c].get("estado") not in ("confirmado", "una_fuente"):
        fallas.append("NX2 el hecho central %s está «%s»: sin él no hay video" % (c, its[c].get("estado")))
    elif its[c]["estado"] == "una_fuente" and not R[c]["oficial"]:
        fallas.append("NX2 el hecho central %s tiene una sola fuente y no es oficial (%s): hace falta 1 fuente oficial o 2 medios de "
                      "grupos distintos (usuario, 2026-11-30)" % (c, ", ".join(R[c]["dominios"]) or "ninguna"))
    # NX3 · lo preliminar lleva su hora de corte
    for i, x in publicables.items():
        if x.get("preliminar"):
            k = hora(x.get("corte"))
            if not k:
                fallas.append("NX3 %s es preliminar: lleva `corte` «AAAA-MM-DDTHH:MM» (hasta cuándo vale lo que dice su fuente)" % i)
            elif k > hoy + datetime.timedelta(minutes=15):
                fallas.append("NX3 %s: su `corte` (%s) está en el futuro" % (i, x["corte"]))
            elif cuando and k < cuando - datetime.timedelta(minutes=1):
                fallas.append("NX3 %s: su `corte` (%s) es anterior al hecho (%s)" % (i, x["corte"], E.get("cuando")))
        elif x.get("corte") is not None:
            avisos.append("NX3 %s trae `corte` y no es `preliminar`: si puede cambiar, márcalo" % i)
        elif x["_clase"] == "cifras" and not es_magnitud(x) and x.get("estado") == "una_fuente" and cuando \
                and any((f or "") >= (cuando - datetime.timedelta(days=VENTANA_DIAS)).date().isoformat() for f in R[i]["fechas"]):   # una fuente vieja es contexto estable
            avisos.append("NX3 %s es una cifra de una sola fuente a horas del hecho: ¿puede cambiar? Entonces `preliminar` y `corte`" % i)
    # NX5 · la magnitud
    if E.get("tipo") == "sismo":
        mags = {i: x for i, x in publicables.items() if x["_clase"] == "cifras" and es_magnitud(x)}
        if not mags:
            avisos.append("NX5 un sismo sin cifra de magnitud verificada: el video no puede decir ninguna")
        elif not any(de_insivumeh(R[i]) for i in mags):
            avisos.append("NX5 ninguna magnitud viene DIRECTO de insivumeh.gob.gt (la oficial): la que haya (también la de INSIVUMEH que cita otro "
                          "medio) va `preliminar` y la voz dice de quién es")
        for i, x in mags.items():
            if not de_insivumeh(R[i]) and not x.get("preliminar"):
                fallas.append("NX5 %s: una magnitud que no viene directo de insivumeh.gob.gt va `preliminar` (con `corte`) y atribuida a quien la "
                              "midió" % i)
    # NX6 · las personas
    for p in E.get("personas") or []:
        n = (p.get("nombre") or "").strip()
        if p.get("papel") not in PAPELES:
            fallas.append("NX6 persona «%s»: `papel` es %s" % (n, " | ".join(PAPELES)))
        if p.get("papel") == "victima" and not p.get("menor") and n:
            ids = [i for i in p.get("identidad") or [] if i in publicables]
            if not any(R[i]["oficial"] or len(R[i]["grupos"]) >= 2 for i in ids):
                fallas.append("NX6 «%s»: el nombre de una víctima solo sale si lo dio la autoridad o 2 medios de grupos distintos "
                              "(`identidad`: los ids que lo sostienen); si no, no se nombra" % n)
    return fallas, avisos, R


# ---------- NX3–NX10 sobre el guion (video3d.py guion --check; en la mesa, express_historia.py guion --check) ----------
def plantilla(tipo):
    return leer(os.path.join(PLANTILLAS, "%s.json" % tipo))


def _tipos_del_guion(g):
    mundos = g.get("mundos") if isinstance(g.get("mundos"), dict) else {"_": g.get("mundo") or {}}
    piezas = {p.get("tipo") for m in mundos.values() for p in (m or {}).get("piezas") or []}
    eventos = {ev.get("tipo") for e in g.get("escenas") or [] for ev in e.get("eventos") or []}
    return {t for t in piezas | eventos if t}


def usados_en(g):
    """{id: [n de las escenas que lo dicen]} por `hechos` o por una cifra; los de `hechos_voz`, sin escena."""
    usados = {}
    for e in g.get("escenas") or []:
        for i in list(e.get("hechos") or []) + [c.get("cifra") for c in e.get("cifras") or []]:
            if i:
                usados.setdefault(i, []).append(e.get("n"))
    for i in g.get("hechos_voz") or []:
        usados.setdefault(i, [])
    return usados


def sensibles(trabajo, textos, E=None, its=None, R=None):
    """NX6 sobre textos sueltos [(dónde, texto, _)] → [fallas]: nadie es culpable sin sentencia firme, sin detalle morboso
    y sin el nombre de un menor ni el de una víctima cuya identidad no dio la autoridad ni 2 medios. Lo usan el guion
    (`gates_texto`) y el plano de la mesa (video_hf.py: lo que una pieza escribe en pantalla también se afirma)."""
    E = evento(trabajo) if E is None else E
    its = items(trabajo) if its is None else its
    if R is None:
        R = {i: respaldo(its[i], trabajo) for p in E.get("personas") or [] for i in p.get("identidad") or [] if i in its}
    fallas = []
    personas = E.get("personas") or []
    con_sentencia = any(p.get("sentencia_firme") for p in personas)
    callar = [(p.get("nombre") or "").strip() for p in personas if p.get("menor") and (p.get("nombre") or "").strip()]
    callar += [(p.get("nombre") or "").strip() for p in personas if p.get("papel") == "victima" and not p.get("menor")
               and (p.get("nombre") or "").strip() and not any(i in its and (R.get(i, {}).get("oficial") or len(R.get(i, {}).get("grupos", [])) >= 2)
                                                             for i in p.get("identidad") or [])]
    for donde, texto, _n in textos:
        t = texto or ""
        m = VETADAS.search(t)
        if m and not con_sentencia:
            fallas.append("NX6 %s: «%s» califica de culpable a alguien sin sentencia firme: di lo que hizo la autoridad (capturó, señala, "
                          "investiga)" % (donde, m.group()))
        m = MORBO.search(t)
        if m:
            fallas.append("NX6 %s: «%s» es detalle morboso: no es información" % (donde, m.group()))
        for nombre in callar:
            if nombre and plano(nombre) in plano(t):
                fallas.append("NX6 %s: nombra a «%s» (un menor, o una víctima cuya identidad no dio la autoridad ni 2 medios): no se nombra"
                              % (donde, nombre))
    return fallas


def gates_texto(g, trabajo, textos=(), estimado=None):
    """Lo que NO depende del motor (NX1–NX7 y NX9): los datos del hecho, lo preliminar con su corte, la atribución, la
    magnitud, lo sensible, la duración y los captions → (fallas, avisos). Lo usan el 3D (dentro de `gates`) y la mesa
    (/noticia-express-historia). `g`: {escenas [{n, texto, hechos, cifras [{cifra, valor, fuente}]}], aviso, corte_dice,
    hechos_voz, caption}; `textos`: [(dónde, texto, n de escena | None)] con la voz, la pantalla, el final y los captions;
    `estimado`: los segundos estimados (NX7)."""
    fallas, avisos = [], []
    E, its = evento(trabajo), items(trabajo)
    f0, a0, R = revisar_evento(trabajo)
    fallas += f0
    avisos += a0
    escenas = g.get("escenas") or []
    voz_de = {e.get("n"): e.get("texto") or "" for e in escenas}
    usados = usados_en(g)
    # NX3 · preliminar en pantalla y en la voz
    prelim = {i: its[i] for i in usados if i in its and its[i].get("preliminar")}
    if prelim:
        cortes = sorted({x.get("corte") for x in prelim.values() if hora(x.get("corte"))})
        ultimo = cortes[-1] if cortes else None
        av = g.get("aviso") or ""
        if not RE_PRELIMINAR.search(av) or (ultimo and hhmm(ultimo) not in av):
            fallas.append("NX3 el guion dice datos preliminares (%s): `aviso` lleva «Preliminar» y la hora de corte %s en pantalla todo "
                          "el video (p. ej. «Esquema · datos preliminares %s»)" % (", ".join(sorted(prelim)), hhmm(ultimo) or "HH:MM", hhmm(ultimo) or "HH:MM"))
        frase = (g.get("corte_dice") or "").strip()
        toda = plano(" ".join(voz_de.values()))
        if not frase or plano(frase) not in toda:
            fallas.append("NX3 `corte_dice`: la frase de la voz que dice hasta qué hora valen los datos («hasta las tres de la tarde»), "
                          "tal como está en una escena")
        elif ultimo and not any(plano(x) in plano(frase) for x in formas_de_hora(ultimo)):
            fallas.append("NX3 `corte_dice` («%s») no dice la hora de corte %s (%s)" % (frase, hhmm(ultimo), " / ".join(formas_de_hora(ultimo)[:2])))
        for e in escenas:
            for c in e.get("cifras") or []:
                x = prelim.get(c.get("cifra"))
                if x and (not RE_PRELIMINAR.search(c.get("fuente") or "") or (hhmm(x.get("corte")) or "·") not in (c.get("fuente") or "")):
                    fallas.append("NX3 escena %s: la cifra «%s» es preliminar: su `fuente` en pantalla dice de quién es y hasta cuándo "
                                  "(«CONRED · preliminar %s»)" % (e.get("n"), c.get("valor"), hhmm(x.get("corte")) or "HH:MM"))
    # NX4 · atribución de lo que tiene una sola fuente no oficial
    for i, ns in usados.items():
        x = its.get(i)
        if not x or x.get("estado") != "una_fuente" or R.get(i, {}).get("oficial"):
            continue
        for n in ns:
            if not SEGUN.search(voz_de.get(n) or ""):
                fallas.append("NX4 escena %s: %s tiene una sola fuente y no es oficial: la voz lo atribuye («según …», «informó …», "
                              "«reportó …»)" % (n, i))
    # NX5 · la magnitud, atribuida si no es la de INSIVUMEH o si hay dos distintas
    if E.get("tipo") == "sismo":
        mags = [i for i in usados if i in its and its[i]["_clase"] == "cifras" and es_magnitud(its[i])]
        valores = {str(its[i].get("valor_final", its[i].get("valor"))) for i in mags}
        for i in mags:
            if (len(valores) > 1 or not de_insivumeh(R.get(i) or {"dominios": []})) and usados[i]:
                for n in usados[i]:
                    if not SEGUN.search(voz_de.get(n) or ""):
                        fallas.append("NX5 escena %s: la magnitud %s %s: la voz dice de quién es" % (
                            n, i, "no es la única (hay %s)" % " y ".join(sorted(valores)) if len(valores) > 1 else "no viene directo de INSIVUMEH"))
    # NX6 · lo sensible en la voz, la pantalla y los captions
    fallas += sensibles(trabajo, textos, E, its, R)
    # NX7 · la duración
    if estimado is not None and not DURACION_S[0] <= estimado <= DURACION_S[1]:
        fallas.append("NX7 duración estimada %.0f s: una noticia express dura %d–%d s (≤ %d con la voz real)"
                      % (estimado, DURACION_S[0], DURACION_S[1], TECHO_REAL_S))
    # NX9 · los captions dicen la hora de corte
    corte_g = None
    cortes = sorted({x.get("corte") for x in its.values() if x.get("id") in usados and hora(x.get("corte"))})
    if cortes:
        corte_g = hhmm(cortes[-1])
    cap = g.get("caption") or {}
    if corte_g and isinstance(cap, dict):
        for k, v in cap.items():
            if isinstance(v, str) and corte_g not in v:
                fallas.append("NX9 caption.%s: dice hasta cuándo valen los datos («Datos a las %s»)" % (k, corte_g))
    return fallas, avisos


def gates(g, trabajo, textos=(), estimado=None):
    """Los gates del guion de una noticia express en 3D → (fallas, avisos): los del texto (`gates_texto`) más los del
    mundo, NX8 (la plantilla) y NX10 (lo dibujado). `textos`: los de video3d.textos_guion."""
    fallas, avisos = gates_texto(g, trabajo, textos, estimado)
    E = evento(trabajo)
    escenas = g.get("escenas") or []
    # NX8 · la plantilla (con `evento.en_obra`, el TRABAJO con el que se está HACIENDO una plantilla, solo avisa)
    P = plantilla(g.get("plantilla")) if g.get("plantilla") else None
    if E.get("en_obra"):
        avisos.append("NX8 este TRABAJO está haciendo una plantilla (`evento.en_obra`): su guion no se entrega hasta congelarla y admitirla "
                      "(python3 scripts/express.py admitir <nombre> --desde %s --tipos %s)" % (rel(trabajo), E.get("tipo")))
    elif not P and E.get("a_medida"):
        # a medida (usuario, 2026-12-14): sin plantilla, el mundo se construye en la corrida con la vara de un 3D normal;
        # el único tope propio es el de mundos (el de duración es NX7; el de calidad, C3D21–C3D25 y el crítico)
        n = len(g.get("mundos")) if isinstance(g.get("mundos"), dict) else 1
        if n > MUNDOS_A_MEDIDA:
            fallas.append("NX8 a medida: %d mundos (%s); un express construido en la corrida lleva a lo más %d (usuario, 2026-12-14): "
                          "junta o quita mundos" % (n, ", ".join(g["mundos"]), MUNDOS_A_MEDIDA))
    elif not P:
        fallas.append("NX8 `plantilla`: el guion sale de una plantilla de design/sets3d/express/ (%s; python3 scripts/express.py "
                      "plantillas) o el hecho se anota a medida (express.py evento … --a-medida)" % ", ".join(sorted(n[:-5] for n in os.listdir(PLANTILLAS) if n.endswith(".json")) if os.path.isdir(PLANTILLAS) else "—"))
    else:
        if not P.get("admitida"):
            fallas.append("NX8 la plantilla «%s» no está admitida (pasa la vara, el crítico ≥ 4 y la aprobación del usuario: "
                          "referencias/flujo-express.md § Plantillas)" % g["plantilla"])
        if E.get("tipo") and E["tipo"] not in (P.get("tipos") or [P.get("tipo")]):
            fallas.append("NX8 la plantilla «%s» es de %s y el hecho es «%s»" % (g["plantilla"], "/".join(P.get("tipos") or [str(P.get("tipo"))]), E["tipo"]))
        fuera = sorted(_tipos_del_guion(g) - set(P.get("vocabulario") or []))
        if fuera:
            fallas.append("NX8 el guion usa %s, que la plantilla «%s» no trae: en express no se construye ni se improvisa el mundo"
                          % (", ".join("`%s`" % t for t in fuera), g["plantilla"]))
    # NX10 · lo dibujado también se afirma: una sacudida con daños va donde un hecho o una cifra los sostiene
    for e in escenas:
        for ev in e.get("eventos") or []:
            if ev.get("tipo") in DANOS_TIPOS and float(ev.get("danos", DANOS_TIPOS[ev["tipo"]]) or 0) > 0.05 \
                    and not (e.get("hechos") or [c for c in e.get("cifras") or [] if c.get("cifra")]):
                fallas.append("NX10 escena %s: `%s` dibuja daños (`danos` %s) y la escena no ancla ningún hecho ni cifra que los sostenga: "
                              "pon `danos: 0` (solo se mece) o el id del daño reportado en `hechos`" % (e.get("n"), ev["tipo"], ev.get("danos", DANOS_TIPOS[ev["tipo"]])))
    return fallas, avisos


def forma(trabajo):
    """El «forma» del modo express (video3d_modos.forma): el hecho y lo que se puede decir. → (F, avisos) | (None, [por qué])."""
    f, a, R = revisar_evento(trabajo)
    if f:
        return None, f
    E, its = evento(trabajo), items(trabajo)
    return {"modo": "express", "evento": {k: v for k, v in E.items() if k != "personas"},
            "se_puede_decir": [{"id": i, "estado": x.get("estado"), "oficial": R[i]["oficial"], "grupos": R[i]["grupos"],
                                "preliminar": bool(x.get("preliminar")), "corte": x.get("corte"), "texto": x.get("texto") or x.get("concepto"),
                                "nota": " ".join(str(x.get("nota") or "").split())[:140]}
                               for i, x in its.items() if x.get("estado") in ("confirmado", "una_fuente")],
            "escenas": []}, a


def resumen(F):
    L = ["%s · %s · %s · %s" % (F["evento"].get("tipo"), F["evento"].get("cuando"), (F["evento"].get("donde") or {}).get("nombre"), F["evento"].get("que"))]
    for x in F["se_puede_decir"]:
        L.append("- `%s` · %s%s%s · %s" % (x["id"], "oficial" if x["oficial"] else "%d grupo(s)" % len(x["grupos"]),
                                           " · PRELIMINAR hasta %s" % hhmm(x["corte"]) if x["preliminar"] else "",
                                           "" if x["oficial"] or len(x["grupos"]) >= 2 else " · ATRIBUIR en la voz",
                                           x["texto"] + (" — %s" % x["nota"] if x.get("nota") else "")))
    return "\n".join(L)


# ---------- subcomandos ----------
def falla(msg):
    print("FALLA", msg)
    return 1


def cmd_evento(a):
    trabajo = os.path.abspath(a.trabajo)
    a_medida = bool(getattr(a, "a_medida", False))   # quien llama con un Namespace de antes no lo trae
    ruta = os.path.join(trabajo, "evento.json")
    if a.check:
        f, av, R = revisar_evento(trabajo)
        for x in av:
            print("AVISO", x)
        for x in f:
            print("FALLA", x)
        if not f:
            F, _ = forma(trabajo)
            print(resumen(F))
            print("→ %s · NX1–NX6 ok" % rel(ruta))
        return 1 if f else 0
    if not os.path.isdir(trabajo):
        print("ERROR: no existe %s (python3 scripts/video3d.py preparar <slug> --modo express …; en la mesa, python3 "
              "scripts/express_historia.py preparar <slug> --tema …)" % a.trabajo, file=sys.stderr)
        return 2
    # con el evento ya escrito, --a-medida sola pasa ese TRABAJO al camino sin plantilla (tras un `sin_plantilla`: el hecho
    # ya está verificado y no cupo en la plantilla de su tipo); lo demás queda como estaba
    if os.path.exists(ruta) and a_medida and not (a.tipo or a.que or a.donde or a.cuando):
        if es_mesa(trabajo):
            print("ERROR: --a-medida es del 3D (/noticia-express): la mesa no usa plantillas", file=sys.stderr)
            return 2
        E = evento(trabajo)
        E["a_medida"] = True
        escribir(ruta, E)
        st_ruta = os.path.join(trabajo, "video3d.json")
        if os.path.exists(st_ruta):
            st = leer(st_ruta)
            st["a_medida"] = True
            escribir(st_ruta, st)
        print("→ %s · a medida: sin plantilla, a lo más %d mundos construidos en la corrida (lo demás, como estaba)" % (rel(ruta), MUNDOS_A_MEDIDA))
        return 0
    # m572: con el evento ya escrito, --cuando solo cambia la hora (al ampliar el hecho a dos sismos, `cuando` es la del
    # PRIMERO: si no, un dato del primero no puede llevar `corte` y NX3 lo ve anterior al hecho)
    if os.path.exists(ruta) and a.cuando and not (a.tipo or a.que or a.donde):
        if not hora(a.cuando):
            print("ERROR: --cuando es AAAA-MM-DDTHH:MM (hora de Guatemala)", file=sys.stderr)
            return 2
        E = evento(trabajo)
        antes = E.get("cuando")
        E["cuando"] = a.cuando
        escribir(ruta, E)
        print("→ %s · cuando: %s → %s (lo demás, como estaba)" % (rel(ruta), antes, a.cuando))
        return 0
    faltan = [k for k in ("tipo", "que", "cuando", "donde") if not getattr(a, k)]
    if faltan:
        print("ERROR: evento: faltan --%s" % ", --".join(faltan), file=sys.stderr)
        return 2
    if a.tipo not in (TIPOS_MESA if es_mesa(trabajo) or a_medida else TIPOS):
        print("ERROR: --tipo %s: en el 3D con plantilla el hecho es de %s; cualquier otro hecho va a medida (--a-medida: el mundo "
              "se construye en la corrida) o en 2D con /noticia-express-historia" % (a.tipo, ", ".join(TIPOS)), file=sys.stderr)
        return 2
    if a_medida and es_mesa(trabajo):
        print("ERROR: --a-medida es del 3D (/noticia-express): la mesa no usa plantillas", file=sys.stderr)
        return 2
    if not hora(a.cuando):
        print("ERROR: --cuando es AAAA-MM-DDTHH:MM (hora de Guatemala)", file=sys.stderr)
        return 2
    E = evento(trabajo)
    E.update(tipo=a.tipo, que=a.que.strip(), cuando=a.cuando,
             donde={k: v for k, v in (("nombre", a.donde.strip()), ("depto", a.depto), ("lon", a.lon), ("lat", a.lat)) if v is not None})
    E.setdefault("central", None)
    E.setdefault("personas", [])
    E.setdefault("inicio", ahora().strftime("%Y-%m-%dT%H:%M"))
    if a.en_obra:
        E["en_obra"] = True
    if a_medida:   # sin plantilla: el mundo se construye en la corrida (≤ MUNDOS_A_MEDIDA mundos, la vara de un 3D normal)
        E["a_medida"] = True
        st_ruta = os.path.join(trabajo, "video3d.json")   # video3d.py lo lee de su estado: los gates de un 3D normal vuelven a exigirse
        if os.path.exists(st_ruta):
            st = leer(st_ruta)
            st["a_medida"] = True
            escribir(st_ruta, st)
    escribir(ruta, E)
    print("→ %s · %s · %s · %s" % (rel(ruta), E["tipo"], E["cuando"], E["donde"]["nombre"]))
    for x in FUENTES_TIPO[a.tipo]:
        print("  mirar: " + x)
    return 0


def cmd_leer(a):
    import historia as HI
    trabajo = os.path.abspath(a.trabajo)
    if not os.path.isdir(trabajo):
        print("ERROR: leer --trabajo: no existe %s" % a.trabajo, file=sys.stderr)
        return 2
    try:
        meta = HI.leer_url(a.url, True)   # siempre otra vez: una nota de última hora cambia
    except RuntimeError as ex:
        return falla("%s: usa otra fuente" % ex)
    leida = ahora()
    base = os.path.basename(HI.ruta_fuente(a.url))
    copia = os.path.join(trabajo, "fuentes", "%s-%s.txt" % (base, leida.strftime("%Y%m%d-%H%M")))
    os.makedirs(os.path.dirname(copia), exist_ok=True)
    shutil.copyfile(os.path.join(RAIZ, meta["archivo"]), copia)
    clase = HI.clasificar(a.url, (), meta.get("archivo"))[0]
    escribir(copia[:-4] + ".json", dict(meta, archivo=rel(copia), leida=leida.strftime("%Y-%m-%dT%H:%M"), clase=clase))
    print("%s · %s · publicada %s · leída %s · %d caracteres" % (meta.get("dominio"), clase or "NO CUENTA", meta.get("fecha") or "s. f.",
                                                                leida.strftime("%H:%M"), meta.get("caracteres") or 0))
    print("título: %s" % (meta.get("titulo") or ""))
    if meta.get("og_image"):   # la mesa abre con una foto: la de la nota ya leída se baja con historia.py foto --de-fuente
        print("og:image: sí · foto candidata (python3 scripts/historia.py foto %s --id nx-f01 --de-fuente \"%s\" --descripcion \"…\")" % (rel(trabajo), a.url))
    print("archivo (el que va en la fuente; esta copia no cambia aunque la nota se actualice): %s" % rel(copia))
    if clase is None:
        print("NO CUENTA para confirmar: no es oficial ni un medio de la lista (scripts/fuentes_web.py, scripts/historia.py)")
    if (meta.get("caracteres") or 0) < 400:
        print("AVISO: el texto es muy corto (¿página armada con JavaScript?): si es una red social, captúrala con Claude in Chrome")
    if a.buscar:
        t = HI.texto_de(rel(copia)) or ""
        print("cita: %s" % ("SÍ está" if HI.plano(a.buscar) in t else "NO está: cópiala tal cual del texto guardado"))
    return 0


def cmd_fuentes(a):
    for t in ([a.tipo] if a.tipo else TIPOS_MESA):
        print("## %s%s" % (t, "" if t in TIPOS else " (solo en la mesa: /noticia-express-historia)"))
        for x in FUENTES_TIPO[t]:
            print("- " + x)
    return 0


def cmd_sismo(a):
    desde = (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=a.horas)).strftime("%Y-%m-%dT%H:%M:%S")
    url = ("https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=%s&minlatitude=11.5&maxlatitude=19.0"
           "&minlongitude=-95.5&maxlongitude=-86.5&minmagnitude=%s&orderby=time" % (desde, a.min))   # Guatemala y sus vecinos: uno de Chiapas o de El Salvador también se siente aquí
    destino = os.path.join(RAIZ, "sesiones", "_descargas", "api", "usgs-sismos.json")
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "fetch_api.py"), url, "--refrescar", "--out", destino, "--lineas", "0"],
                       capture_output=True, text=True)
    if r.returncode:
        return falla("el USGS no respondió (%s): mira el boletín de INSIVUMEH" % (r.stderr.strip() or r.stdout.strip())[:200])
    d = leer(destino, {}) or {}
    feats = d.get("features") or []
    print("USGS · últimas %d h · magnitud ≥ %s · %d sismo(s) entre 11.5–19° N y 86.5–95.5° O, Guatemala y sus vecinos (%s)" % (a.horas, a.min, len(feats), rel(destino)))
    for f in feats:
        p, (lon, lat, prof) = f.get("properties") or {}, ((f.get("geometry") or {}).get("coordinates") or [None, None, None])[:3]
        t = datetime.datetime.fromtimestamp((p.get("time") or 0) / 1000, ZONA)
        print("- %s (hora de Guatemala) · M %s %s · %s km de profundidad · %.3f, %.3f · %s\n    %s" % (
            t.strftime("%Y-%m-%dT%H:%M"), p.get("mag"), p.get("magType") or "", prof, lon or 0, lat or 0, p.get("place"), p.get("url")))
    print("La magnitud OFICIAL es la de INSIVUMEH (NX5): esta va atribuida al Servicio Geológico de Estados Unidos y `preliminar`. "
          "Para citarla: python3 scripts/express.py leer <url del evento> --trabajo <TRABAJO>")
    return 0


def cmd_plantillas(a):
    nombres = sorted(n[:-5] for n in os.listdir(PLANTILLAS) if n.endswith(".json")) if os.path.isdir(PLANTILLAS) else []
    if a.tipo:
        nombres = [n for n in nombres if a.tipo in ((plantilla(n) or {}).get("tipos") or [(plantilla(n) or {}).get("tipo")])]
    if not nombres:
        print("no hay plantillas%s en %s: /noticia-express lo construye A MEDIDA (express.py evento … --a-medida; ≤ %d mundos, "
              "≈ %d min en vez de 45)" % (" de «%s»" % a.tipo if a.tipo else "", rel(PLANTILLAS), MUNDOS_A_MEDIDA, A_MEDIDA_MIN))
        return 1
    for n in nombres:
        P = plantilla(n) or {}
        print("- `%s` · %s · %s · mundos: %s · %s" % (n, "/".join(P.get("tipos") or [str(P.get("tipo"))]), "ADMITIDA" if P.get("admitida") else "sin admitir",
                                                     ", ".join((P.get("guion") or {}).get("mundos") or {}), P.get("para") or ""))
    return 0


def cmd_plantilla(a):
    trabajo = os.path.abspath(a.trabajo)
    P = plantilla(a.nombre)
    if not P:
        return falla("no existe la plantilla «%s» (python3 scripts/express.py plantillas)" % a.nombre)
    if not os.path.isdir(trabajo):
        print("ERROR: no existe %s" % a.trabajo, file=sys.stderr)
        return 2
    escribir(os.path.join(trabajo, "plantilla.json"), P)
    for mundo, ruta in (P.get("referencia") or {}).items():
        origen = os.path.join(RAIZ, ruta)
        if os.path.isfile(origen):
            shutil.copyfile(origen, os.path.join(trabajo, "verificacion_visual_%s.json" % mundo))
    print("→ %s (%s%s) · mundos: %s" % (rel(os.path.join(trabajo, "plantilla.json")), "/".join(P.get("tipos") or []),
                                        "" if P.get("admitida") else " · SIN ADMITIR", ", ".join((P.get("guion") or {}).get("mundos") or {})))
    for x in P.get("rellenar") or []:
        print("  rellenar: " + x)
    for x in P.get("no_afirmar") or []:
        print("  no afirmar: " + x)
    return 0


def cmd_admitir(a):
    trabajo = os.path.abspath(a.desde)
    g = leer(os.path.join(trabajo, "guion.json"))
    if not g:
        return falla("no hay guion.json en %s" % a.desde)
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "video3d.py"), "guion", trabajo, "--check"], capture_output=True, text=True)
    # la propia plantilla aún no existe o no está admitida: NX8 es lo único que puede faltar al congelarla
    fallas = [x for x in r.stdout.splitlines() if x.startswith("FALLA") and "NX8" not in x]
    if fallas:
        for x in fallas[:12]:
            print(x)
        return falla("el guion no pasa `video3d.py guion --check`: una plantilla se congela en 0 fallas")
    mundos = g.get("mundos") if isinstance(g.get("mundos"), dict) else {}
    cerca = [k for k, m in mundos.items() if (m or {}).get("escala") in ("esquema", "ciudad")]
    crit = leer(os.path.join(trabajo, "critica.json"), {}) or {}
    puntajes = {e.get("mundo"): {k: e.get(k) for k in ("detalle", "vida", "realismo", "claridad")} for e in crit.get("escenas") or [] if e.get("mundo")}
    flojos = ["%s (%s)" % (m, ", ".join("%s %s" % (k, v) for k, v in (puntajes.get(m) or {}).items()) or "sin puntaje del crítico")
              for m in cerca if not puntajes.get(m) or any(not isinstance(v, (int, float)) or v < PUNTAJE_PLANTILLA for v in puntajes[m].values())]
    if flojos:
        return falla("una plantilla se admite con el crítico ≥ %d en cada mundo de cerca (critica.json → escenas): %s" % (PUNTAJE_PLANTILLA, "; ".join(flojos)))
    previa = plantilla(a.nombre) or {}
    tipos = a.tipos or previa.get("tipos") or [evento(trabajo).get("tipo")]
    if not tipos or any(t not in TIPOS for t in tipos):
        return falla("--tipos: de qué tipo de hecho es la plantilla (%s)" % ", ".join(TIPOS))
    ref = {}
    for m in cerca:
        origen = os.path.join(trabajo, "verificacion_visual_%s.json" % m)
        if os.path.isfile(origen):
            destino = os.path.join(PLANTILLAS, "referencia", "%s_%s.json" % (a.nombre, m))
            os.makedirs(os.path.dirname(destino), exist_ok=True)
            shutil.copyfile(origen, destino)
            ref[m] = rel(destino)
    limpio = {k: v for k, v in g.items() if k not in ("ajustes", "caption", "palabra_clave", "hechos_voz", "narracion", "gancho", "promesa", "corte_dice")}
    P = {"nombre": a.nombre, "tipos": tipos, "para": a.para or previa.get("para") or "", "admitida": bool(a.aprobada),
         "admision": {"fecha": ahora().strftime("%Y-%m-%d"), "desde": rel(trabajo), "puntajes": {m: puntajes[m] for m in cerca},
                      "aprobada_por": "usuario" if a.aprobada else None},
         "vocabulario": sorted(_tipos_del_guion(g)), "referencia": ref, "no_afirmar": list(g.get("no_afirmar") or []),
         "rellenar": previa.get("rellenar") or ["la voz de cada escena (sin cambiar de mundo ni de toma) y sus `dice`", "titular, marcas y cifras con sus ids verificados",
                                              "los lugares reales (lon, lat) del hecho en el mundo `pais`", "`aviso`, `corte_dice` y los captions con la hora de corte"],
         "guion": dict(limpio, plantilla=a.nombre)}
    escribir(os.path.join(PLANTILLAS, "%s.json" % a.nombre), P)
    if a.aprobada:   # el TRABAJO con el que se hizo ya no está «en obra»: su guion sale de la plantilla que acaba de nacer
        E = evento(trabajo)
        if E.pop("en_obra", None):
            escribir(os.path.join(trabajo, "evento.json"), E)
        if g.get("plantilla") != a.nombre:
            escribir(os.path.join(trabajo, "guion.json"), dict(g, plantilla=a.nombre))
    print("→ %s · %s · vocabulario: %s · %s" % (rel(os.path.join(PLANTILLAS, "%s.json" % a.nombre)), "/".join(tipos), ", ".join(P["vocabulario"]),
                                              "ADMITIDA" if a.aprobada else "sin admitir: falta que el usuario vea la hoja (--aprobada)"))
    return 0


def cmd_digesto(a):
    trabajo = os.path.abspath(a.trabajo)
    E = evento(trabajo)
    if not E:
        return falla("falta evento.json")
    mesa = es_mesa(trabajo)
    print("# %s · %s\n" % ("/noticia-express-historia" if mesa else "/noticia-express", os.path.basename(trabajo)))
    print("HECHO (%s): %s\nDónde: %s%s · Cuándo: %s (hora de Guatemala) · ahora: %s\n" % (
        E.get("tipo"), E.get("que"), (E.get("donde") or {}).get("nombre"), " (%s)" % E["donde"]["depto"] if (E.get("donde") or {}).get("depto") else "",
        E.get("cuando"), ahora().strftime("%Y-%m-%dT%H:%M")))
    print("## Dónde mirar primero\n")
    for x in FUENTES_TIPO.get(E.get("tipo"), []):
        print("- " + x)
    if a.para in ("investigador", "verificador") and os.path.exists(os.path.join(trabajo, "tendencia.json")):
        import trending as _trending   # lo que /trending ya encontró: pistas que se abren con `leer` y se confirman igual
        print("\n".join(_trending.lineas_expediente(trabajo)))
    print("\n## Reglas de una noticia de última hora (NX; usuario, 2026-11-30)\n")
    print("- Lee SIEMPRE con `python3 scripts/express.py leer <url> --trabajo %s` (baja otra vez y guarda una copia fechada); el `archivo` "
          "de cada fuente es esa copia y su `fecha` la de publicación." % rel(trabajo))
    print("- El hecho central (qué pasó): 1 fuente OFICIAL o 2 medios de grupos distintos. Sin eso no hay video: dilo y para.")
    print("- Todo lo que puede cambiar en las próximas horas (magnitud, víctimas, heridos, evacuados, daños, capturados, vigencia) lleva "
          "`preliminar: true` y `corte: \"AAAA-MM-DDTHH:MM\"`: la hora hasta la que vale lo que dice su fuente (la del boletín o la nota).")
    print("- Lo que tiene una sola fuente no oficial entra como `una_fuente`: saldrá atribuido en la voz. Lo que nadie sostiene, a `descartados`.")
    print("- Nunca una red social, un video viral ni «usuarios reportan» como fuente. Una cuenta OFICIAL en redes se captura con Claude in "
          "Chrome (referencias/flujo-express.md § Redes), no con `leer`.")
    print("- Personas: nadie es culpable sin sentencia firme (capturado, señalado por el MP, investigado). El nombre de una víctima solo "
          "si lo dio la autoridad o 2 medios y es adulta; un menor nunca se nombra ni se describe. Sin detalle morboso.")
    if E.get("tipo") == "sismo":
        print("- Sismo: la magnitud OFICIAL es la de INSIVUMEH. La del USGS (`express.py sismo`) es otra cifra, atribuida; no se promedian. "
              "Epicentro con lon y lat (se dibuja), profundidad, hora local, y de CONRED lo que haya con su hora de corte.")
    if a.para == "investigador":
        print("\n## Tu encargo (investigador, eje `%s`)\n" % (a.eje or "oficial"))
        print("≤ 6 búsquedas y ≤ 8 lecturas, ≤ 8 min. Escribe %s/hallazgos_%s.json con la forma de referencias/roles/historia-investigador.md "
              "(hechos[] y cifras[] con evidencia [{medio, url, archivo, cita, fecha}]), ids `%s-hNN` y `%s-cNN`. %s Lo primero: el "
              "hecho central y su hora; después lo que se sabe (con su corte) y lo que la autoridad pide hacer."
              % (rel(trabajo), a.eje or "oficial", a.eje or "oficial", a.eje or "oficial", FOTOS_INVESTIGADOR if mesa else "Sin fotos."))
    elif a.para == "verificador":
        print("\n## Tu encargo (verificador)\n")
        print("≤ 6 búsquedas y ≤ 8 lecturas, ≤ 8 min. Con los hallazgos_*.json, escribe %s/verificacion_nx.json (eje `nx`, ids `nx-hNN` y "
              "`nx-cNN`; la forma de referencias/roles/historia-verificador.md, sin fotos), con `preliminar` y `corte` donde toque, y pon en "
              "evento.json `central` (el id del hecho que dice qué pasó) y `personas`. Cierra con `python3 scripts/historia.py hechos %s "
              "--check --eje nx --sin-fotos` y `python3 scripts/express.py evento %s --check` en 0." % (rel(trabajo), rel(trabajo), rel(trabajo)))
        if mesa:
            print(FOTO_VERIFICADOR % {"t": rel(trabajo)})
        for n, d in verificaciones(trabajo):
            print("  ya existe %s: %d hechos, %d cifras" % (n, len(d.get("hechos") or []), len(d.get("cifras") or [])))
    else:
        f, av, _ = revisar_evento(trabajo)
        if f:
            for x in f:
                print("FALLA", x)
            return 1
        F, _ = forma(trabajo)
        print("\n## Lo que se puede decir (solo esto)\n\n" + resumen(F))
        if a.para == "guionista":   # la mesa: no hay plantilla ni mundo; el guion es texto con sus anclas
            print("\n## El guion (la mesa de archivo)\n")
            print("Cada escena ancla lo que dice en `hechos` (ids de arriba) y su cifra en `cifra` {id, texto, etiqueta, fuente}; lo que no "
                  "está en esa lista no se dice (H37). Con un dato PRELIMINAR: `aviso` («Preliminar · datos a las HH:MM», el rótulo fijo "
                  "de la pantalla), `corte_dice` (la frase de la voz que dice la hora, una vez), la `fuente` de esa cifra («CONRED · "
                  "preliminar HH:MM») y «Datos a las HH:MM» en cada caption. Lo marcado ATRIBUIR lleva «según…», «informó…» o "
                  "«reportó…» en la voz de su escena.")
        elif E.get("a_medida"):   # sin plantilla: el director diseña y el constructor construye, como en cualquier /video-3d
            print("\n## A MEDIDA: no hay plantilla, el mundo se construye en esta corrida (usuario, 2026-12-14)\n")
            print("- A lo más %d mundos (NX8); los que la historia pida, no más: cada mundo de más son minutos y la noticia envejece." % MUNDOS_A_MEDIDA)
            print("- El catálogo ENTERO está a tu alcance y puedes pedir piezas al constructor con un brief, como en un /video-3d normal. "
                  "Reutiliza primero: una pieza nueva solo si la historia no se entiende sin ella.")
            print("- La vara es la de cualquier /video-3d (C3D21–C3D25 exigen; el crítico pide ≥ 3 en cada mundo de cerca): de cerca, con "
                  "personajes y algo pasando en cada oración.")
            print("- La verdad no cambia: NX1–NX7, NX9 y NX10 son los de siempre (42–57 s, ≤ 60 s con la voz real; el chip «Preliminar · "
                  "HH:MM», la atribución, lo sensible). No declares `plantilla` en el guion.")
            print("- Lo dibujado también se afirma (NX10): ningún daño, humo, lava ni víctima que una fuente no sostenga; un mundo es un "
                  "esquema del lugar, no una foto.")
        else:
            print("\n## Plantillas de «%s»\n" % E.get("tipo"))
            cmd_plantillas(argparse.Namespace(tipo=E.get("tipo")))
    return 0


def cmd_reloj(a):
    trabajo = os.path.abspath(a.trabajo)
    E = evento(trabajo)
    ini = hora(E.get("inicio"))
    if not ini:
        return falla("evento.json no tiene `inicio`")
    fin = hora(E.get("fin")) or ahora()
    if a.fin and not E.get("fin"):
        E["fin"] = ahora().strftime("%Y-%m-%dT%H:%M")
        E["minutos"] = round((hora(E["fin"]) - ini).total_seconds() / 60)
        escribir(os.path.join(trabajo, "evento.json"), E)
        fin = hora(E["fin"])
    print("reloj: %d min desde el comando%s (%s)" % (round((fin - ini).total_seconds() / 60), " hasta la entrega" if E.get("fin") else "",
                                                 "a medida: referencia ≈ %d min; con plantilla la meta es ≤ 45" % A_MEDIDA_MIN if E.get("a_medida") else "meta ≤ 45"))
    return 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd")
    p = sub.add_parser("evento", help="crea evento.json o lo revisa (NX1–NX6)")
    p.add_argument("trabajo")
    p.add_argument("--check", action="store_true")
    p.add_argument("--tipo", choices=TIPOS_MESA, help="en el 3D, solo %s; en la mesa (/noticia-express-historia), cualquiera" % ", ".join(TIPOS))
    p.add_argument("--que")
    p.add_argument("--cuando")
    p.add_argument("--donde")
    p.add_argument("--depto")
    p.add_argument("--lon", type=float)
    p.add_argument("--lat", type=float)
    p.add_argument("--en-obra", action="store_true", help="este TRABAJO se usa para HACER una plantilla: NX8 solo avisa")
    p.add_argument("--a-medida", action="store_true", help="3D sin plantilla: el mundo se construye en la corrida (≤ %d mundos, la vara de "
                   "un /video-3d normal, cualquier tipo); se entrega como cualquier express" % MUNDOS_A_MEDIDA)
    p.set_defaults(fn=cmd_evento)
    p = sub.add_parser("leer", help="baja una página otra vez y guarda una copia fechada en el TRABAJO")
    p.add_argument("url")
    p.add_argument("--trabajo", required=True)
    p.add_argument("--buscar", help="una cita: dice si está en el texto guardado")
    p.set_defaults(fn=cmd_leer)
    p = sub.add_parser("fuentes", help="dónde mirar primero según el tipo de hecho")
    p.add_argument("tipo", nargs="?", choices=TIPOS_MESA)
    p.set_defaults(fn=cmd_fuentes)
    p = sub.add_parser("sismo", help="los sismos recientes según el USGS")
    p.add_argument("--horas", type=int, default=24)
    p.add_argument("--min", type=float, default=3.5)
    p.set_defaults(fn=cmd_sismo)
    p = sub.add_parser("plantillas", help="las plantillas de escenario")
    p.add_argument("tipo", nargs="?", choices=TIPOS)
    p.set_defaults(fn=cmd_plantillas)
    p = sub.add_parser("plantilla", help="trae una plantilla al TRABAJO")
    p.add_argument("trabajo")
    p.add_argument("nombre")
    p.set_defaults(fn=cmd_plantilla)
    p = sub.add_parser("admitir", help="congela el guion de un TRABAJO como plantilla")
    p.add_argument("nombre")
    p.add_argument("--desde", required=True)
    p.add_argument("--tipos", nargs="+", choices=TIPOS)
    p.add_argument("--para")
    p.add_argument("--aprobada", action="store_true", help="el usuario vio la hoja y la aprobó")
    p.set_defaults(fn=cmd_admitir)
    p = sub.add_parser("digesto", help="el encargo de cada agente")
    p.add_argument("trabajo")
    p.add_argument("--para", choices=("investigador", "verificador", "director", "guionista"), required=True)
    p.add_argument("--eje", choices=("oficial", "prensa"))
    p.set_defaults(fn=cmd_digesto)
    p = sub.add_parser("reloj", help="minutos desde que arrancó la corrida")
    p.add_argument("trabajo")
    p.add_argument("--fin", action="store_true")
    p.set_defaults(fn=cmd_reloj)
    a = ap.parse_args()
    if not a.cmd:
        ap.print_help()
        return 2
    return a.fn(a)


if __name__ == "__main__":
    sys.exit(main())
