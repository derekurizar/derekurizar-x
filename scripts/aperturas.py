#!/usr/bin/env python3
"""aperturas.py — cómo abre la voz del gancho (referencias/ganchos.md §2b; R16–R18). Solo stdlib.

La APERTURA es la forma de la primera frase que se oye: «En Guatemala, …», «¿Por qué…?», el sujeto primero, «Así…»,
«Si…», la segunda persona, el lugar. Es otra cosa que la `familia` (el mecanismo que frena el scroll, o el evento del
segundo cero en /video-3d): dos videos de familias distintas pueden sonar igual si abren con las mismas dos palabras.
El 2026-12-15, 20 de los últimos 30 videos 3D abrían con «En Guatemala, …» porque la rotación R9 solo miraba la familia.

La apertura NO la declara el agente: la deriva este módulo del texto. Así vale hacia atrás para todo el feed (las piezas
ya entregadas no guardaron ninguna «apertura») y no se puede declarar una cosa y escribir otra.

  apertura_de(texto)            → una de APERTURAS, o None si no hay texto
  pregunta_abierta(texto)       → True si la primera oración es una pregunta que empieza con un interrogativo (R18)
  repite(apertura, recientes)   → por qué repetiría (R17: «sería la 3.ª seguida», «la 4.ª de las últimas 6») o None
  racha(aperturas)              → cuántas iguales seguidas cierran la lista

Lo usan scripts/video.py (y por él historia, serie, explica, congreso y express_historia), scripts/video3d.py y
scripts/metricas.py (`rendimiento --por apertura`). Este módulo no importa nada del framework.

Uso:
  python3 scripts/aperturas.py TEXTO [TEXTO…]   imprime «apertura<TAB>texto» por cada uno
  python3 scripts/aperturas.py --catalogo       el catálogo con su rótulo y su ejemplo
Exit 0 ok · 2 uso incorrecto.
"""
import argparse
import re
import sys

# el orden es el del catálogo de referencias/ganchos.md §2b (no el de la clasificación, que va de lo más específico a
# lo más general: ver apertura_de)
APERTURAS = ("en_guatemala", "por_que", "pregunta", "sujeto", "deictico", "condicional", "tu", "lugar")
PREGUNTAS = ("por_que", "pregunta")
ROTULO = {
    "en_guatemala": "«En Guatemala, …»",
    "por_que": "«¿Por qué…?»",
    "pregunta": "otra pregunta («¿Quién…?», «¿Cuánto…?»)",
    "sujeto": "el sujeto primero",
    "deictico": "«Así… / Este… / Mira…»",
    "condicional": "«Si …»",
    "tu": "segunda persona («Tu…», «Si vives…»)",
    "lugar": "el lugar primero",
}
EJEMPLO = {
    "en_guatemala": "En Guatemala, dos ríos entran al lago de Atitlán y ninguno sale al mar.",
    "por_que": "¿Por qué la zona 20 de Guatemala no existe?",
    "pregunta": "¿Quién decide cuánto cuesta el gas en Guatemala?",
    "sujeto": "La Cajita Feliz tiene dos creadores.",
    "deictico": "Así bajó el volcán de Fuego por esta barranca de Guatemala.",
    "condicional": "Si el Volcán de Agua soltara su ladera, Guatemala vería bajar un río de lodo.",
    "tu": "Si vives en la capital de Guatemala, tu agua sube de un pozo.",
    "lugar": "Bajo una ladera de Zunil, en Guatemala, hay agua a 290 grados.",
}
# R17 (solo aviso, usuario 2026-12-15): la ventana que se mira y desde cuándo «repite»
VENTANA = 6            # las últimas piezas del feed que cuentan
SEGUIDAS = 2           # con 2 iguales seguidas, la siguiente sería la 3.ª
EN_VENTANA = 3         # con 3 de las 5 anteriores, la siguiente sería la 4.ª de las últimas 6

_INI = r"^[\s«\"“”'¡(\[]*"
RE_POR_QUE = re.compile(_INI + r"¿\s*por\s+qu[eé]\b", re.I)
RE_PREGUNTA = re.compile(_INI + r"¿")
RE_EN_GUATEMALA = re.compile(_INI + r"en\s+guatemala\b", re.I)
# segunda persona: «Tu recibo…», «A ti…», «Imagina…» y «Si vives / Si pagas…» (un verbo en tú tras «si»)
_NO_VERBO_TU = ("los las unos unas dos tres seis mis tus sus esos esas estos estas mas menos es les nos tras antes despues "
                "entonces apenas quizas todos todas muchos muchas algunos algunas otros otras ambos ambas varios varias "
                "demas pocos pocas tantos tantas cuantos cuantas pues").split()
RE_TU = re.compile(_INI + r"(?:t[uú]s?\b|a\s+ti\b|te\s+\w|imagina(?:te)?\b|sup[oó]n\b|piensa\b|si\s+t[uú]\b)", re.I)
RE_SI_VERBO = re.compile(_INI + r"[Ss]i\s+(?:no\s+|ya\s+|hoy\s+)?([a-záéíóúñ]+[ae]s)\b")   # el verbo en minúscula: no es un nombre propio
RE_CONDICIONAL = re.compile(_INI + r"si\b", re.I)
RE_DEICTICO = re.compile(_INI + r"(?:as[ií]|est[eao]s?|esto|mira|miren|aqu[ií]|ac[aá]|ah[ií])\b", re.I)
# el lugar primero: una preposición de lugar… que no abre una fecha ni un conector («En 1976», «En mayo», «Por eso»)
RE_LUGAR = re.compile(_INI + r"(?:en|bajo|sobre|por|desde|donde|arriba|abajo|debajo|encima|frente|junto|entre|dentro|"
                      r"detr[aá]s|cerca|a\s+orillas|al\s+(?:pie|fondo|lado|borde|norte|sur|oriente|occidente|este|oeste))\b"
                      r"(?!\s+(?:\d|el\s+a[ñn]o|los\s+a[ñn]os|a[ñn]os?\b|enero|febrero|marzo|abril|mayo|junio|julio|agosto|"
                      r"septiembre|octubre|noviembre|diciembre|eso\b|esto\b|ello\b|ese\s+entonces|aquel\s+entonces|"
                      r"plena\b|medio\s+de\s+la\s+(?:pandemia|guerra|noche)|cuanto\b|total\b|promedio\b|solo\b|apenas\b|"
                      r"mil\b|dos\s+mil\b|menos\s+de\b|m[aá]s\s+de\b|que\b|fin\b|primer\s+lugar\b|"
                      r"(?:un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|pocos|pocas|varios|varias)\s+"
                      r"(?:a[ñn]os?|mes(?:es)?|d[ií]as?|semanas?|horas?|minutos?|segundos?|d[eé]cadas?|siglos?)\b))", re.I)
# R18: una pregunta abierta empieza con un interrogativo (con su preposición si la lleva): ni sí/no ni «¿Sabías…?»
RE_INTERROGATIVO = re.compile(
    _INI + r"¿\s*(?:(?:a|de|en|con|para|por|desde|hasta|hacia|sobre)\s+)?"
    r"(?:por\s+qu[eé]|qu[eé]|qui[eé]n(?:es)?|c[oó]mo|cu[aá]nt[oa]s?|cu[aá]l(?:es)?|d[oó]nde|ad[oó]nde|cu[aá]ndo)\b", re.I)
RE_ORACION = re.compile(r"(?<=[.?!…])\s+")


def primera_oracion(texto):
    """La primera oración de `texto` (hasta el primer punto, «?», «!» o «…» seguido de espacio)."""
    return RE_ORACION.split((texto or "").strip(), 1)[0] if (texto or "").strip() else ""


def apertura_de(texto):
    """La apertura de la voz de un gancho, por cómo EMPIEZA (una pregunta al final de un gancho que abre con una
    afirmación no la vuelve pregunta). De lo más específico a lo más general; lo que no es ninguna otra es `sujeto`."""
    t = (texto or "").strip()
    if not t:
        return None
    if RE_POR_QUE.match(t):
        return "por_que"
    if RE_PREGUNTA.match(t):
        return "pregunta"
    if RE_EN_GUATEMALA.match(t):
        return "en_guatemala"
    m = RE_SI_VERBO.match(t)
    if RE_TU.match(t) or (m and m.group(1).lower() not in _NO_VERBO_TU):
        return "tu"
    if RE_CONDICIONAL.match(t):
        return "condicional"
    if RE_DEICTICO.match(t):
        return "deictico"
    if RE_LUGAR.match(t):
        return "lugar"
    return "sujeto"


def pregunta_abierta(texto):
    """R18: la voz abre con una pregunta que empieza con un interrogativo («¿Por qué…?», «¿Quién…?», «¿De dónde…?»)."""
    return bool(RE_INTERROGATIVO.match((texto or "").strip()))


def racha(aperturas):
    """Cuántas aperturas iguales seguidas cierran la lista (0 si está vacía)."""
    aps = [a for a in aperturas or [] if a]
    n = 0
    for a in reversed(aps):
        if a != aps[-1]:
            break
        n += 1
    return n


def repite(apertura, recientes):
    """R17: por qué `apertura` repetiría tras `recientes` (las aperturas de las últimas piezas del feed, de la más vieja
    a la más nueva, sin los formatos de apertura fija), o None. Es un AVISO: el usuario elige y nada se bloquea."""
    aps = [a for a in recientes or [] if a][-VENTANA:]
    if not apertura or not aps:
        return None
    if len(aps) >= SEGUIDAS and all(a == apertura for a in aps[-SEGUIDAS:]):
        return "sería la %d.ª seguida" % (racha(aps) + 1)
    if aps[-(VENTANA - 1):].count(apertura) >= EN_VENTANA:
        return "sería la %d.ª de las últimas %d" % (aps[-(VENTANA - 1):].count(apertura) + 1, VENTANA)
    return None


def main():
    p = argparse.ArgumentParser(description="Cómo abre la voz del gancho: clasifica un texto en su apertura (R16–R18).")
    p.add_argument("texto", nargs="*", help="la voz de un gancho (una por argumento)")
    p.add_argument("--catalogo", action="store_true", help="imprime el catálogo de aperturas")
    a = p.parse_args()
    if a.catalogo:
        for k in APERTURAS:
            print("%-13s %-44s %s" % (k, ROTULO[k], EJEMPLO[k]))
        return 0
    if not a.texto:
        p.print_usage(sys.stderr)
        return 2
    for t in a.texto:
        print("%s\t%s" % (apertura_de(t), t))
    return 0


if __name__ == "__main__":
    sys.exit(main())
