#!/usr/bin/env python3
"""Lo común del registro de mejoras (memoria/mejoras.json): el vocabulario que comparten `memoria.py` (que lo escribe) y
`validate.py` (que lo revisa, M11). Antes cada uno tenía su lista y `memoria.py --mejoras` aceptaba un flujo que después
hacía fallar `make validate` (m767, 2026-12-07: «anuncio» dejó `producir --entregar` en rojo en videos ajenos).

  FLUJOS            los flujos que puede llevar una mejora (el de la corrida que la encontró).
  area_canonica(a)  el área sin tildes, en minúsculas y con una sola forma (gate → gates, núcleo → nucleo): en el
                    registro había ≈ 250 áreas distintas y varias eran la misma escrita de dos maneras (m837).
  parecidas(...)    las mejoras ya registradas que dicen casi lo mismo, para no anotar diez veces la misma falla (m836).
  TIPOS_ARREGLO     qué clase de arreglo pide una mejora (desde TIPO_DESDE es obligatorio, con su `clase`): el registro
                    solo sabía decir «archivo + propuesta» y eso empujaba a añadir una línea a una guía. Ahora cada
                    mejora dice si es la causa raíz, un gate, un autoarreglo, un ejemplo, una instrucción o nada.
  falla_tipo(x)     lo que le falta a una mejora nueva para decir su tipo (o None): lo usan memoria.py y validate.py.

Sin dependencias: stdlib. No tiene CLI propio (lo usan memoria.py y validate.py); `--help` lo dice.
"""
import difflib
import re
import sys
import unicodedata

# «noticias»: mejoras históricas (flujo retirado el 2026-11-14) · «anuncio»: /inyectar-anuncio (2026-12-07)
FLUJOS = ("video", "noticias", "historia", "explica", "sabias", "carrusel", "analisis", "serie", "congreso", "youtube", "video3d",
          "anuncio", "express_historia")
# «observada»: una mejora de tipo «nada» (se cuenta su clase, no se aplica nada)
ESTADOS = ("pendiente", "hecha", "descartada", "observada")
# Desde esta fecha cada mejora nueva lleva `tipo_arreglo` y `clase` (las anteriores quedan como están).
TIPO_DESDE = "2026-12-23"
TIPOS_ARREGLO = {
    "raiz": "se quita la causa en el código o en el flujo: la falla deja de poder ocurrir",
    "gate": "un check la atrapa antes de gastar (voz, render, créditos) y su mensaje dice el arreglo",
    "autoarreglo": "el código la corrige solo, sin pedírselo al agente",
    "ejemplo": "un ejemplo bueno/malo o una plantilla en la guía del rol, dentro de su techo de palabras",
    "guia": "una instrucción de criterio en una guía: solo lo que el código no puede medir",
    "nada": "se anota la clase y no se cambia nada: un caso único o todavía sin patrón",
}
TIPOS_CODIGO = ("raiz", "gate", "autoarreglo")   # su `archivo` es código, nunca un .md
# Una instrucción nueva entra a una guía cuando la misma clase ya se vio en PIEZAS_PARA_GUIA piezas; estas dos razones
# entran a la primera (CLAUDE.md, regla 1 y «Decisiones del usuario»).
EXCEPCIONES_GUIA = ("verdad", "decision_usuario")
PIEZAS_PARA_GUIA = 2
RE_CLASE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+){1,5}$")
# una sola forma para las áreas que ya aparecen de dos maneras (la forma más usada en el registro manda)
AREAS_ALIAS = {"gate": "gates", "pieza": "piezas", "fuente": "fuentes", "prueba": "pruebas", "cierre": "cierres", "dato": "datos",
               "foto": "fotos", "animacion": "animaciones", "tiempo": "tiempos", "geodato": "geodatos", "gancho": "gancho",
               "ganchos": "gancho", "costos": "costo", "objeto": "objetos", "set": "sets"}
RE_COMMIT = re.compile(r"^[0-9a-f]{7,40}$")
PARECIDO = 0.72   # desde aquí dos problemas se dan por «parecidos» (se dice; no se funden solos)


def sin_tildes(s):
    return "".join(c for c in unicodedata.normalize("NFKD", str(s or "")) if not unicodedata.combining(c))


def area_canonica(a):
    """«Núcleo» → «nucleo», «gate» → «gates», «  Verificación » → «verificacion». Lo demás, tal cual (en minúsculas)."""
    x = re.sub(r"\s+", " ", sin_tildes(a).lower()).strip()
    return AREAS_ALIAS.get(x, x)


def falla_tipo(x):
    """Lo que le falta a una mejora para decir qué arreglo pide → el mensaje (con cómo arreglarlo) o None."""
    tipo, clase = x.get("tipo_arreglo"), str(x.get("clase") or "")
    if tipo not in TIPOS_ARREGLO:
        return ("`tipo_arreglo` %r: va uno de %s. %s" % (tipo, "|".join(TIPOS_ARREGLO),
                " · ".join("%s = %s" % kv for kv in TIPOS_ARREGLO.items())))
    if not RE_CLASE.match(clase):
        return ("`clase` %r: la clase de la falla, de 2 a 6 palabras en minúsculas sin tildes unidas con guiones (p. ej. "
                "voz-estado-chat). Dos mejoras de la misma falla llevan la misma: mira las que hay con "
                "`memoria.py --clases [texto]`" % (clase or None))
    if tipo != "nada":
        falta = [k for k in ("archivo", "propuesta") if not str(x.get(k) or "").strip()]
        if falta:
            return "tipo %s sin %s (solo el tipo «nada» va sin archivo ni propuesta)" % (tipo, ", ".join(falta))
    if tipo in TIPOS_CODIGO and str(x.get("archivo") or "").endswith(".md"):
        return ("tipo %s con `archivo` %s: un arreglo de código nombra el script, el workflow o el módulo donde vive; si lo "
                "que propones es texto, el tipo es «ejemplo» o «guia»" % (tipo, x.get("archivo")))
    if tipo == "gate" and not str(x.get("gate") or "").strip():
        return "tipo gate sin `gate`: el comando o la regla que la atraparía antes de gastar (p. ej. «historia.py guion --check»)"
    if tipo == "guia" and not str(x.get("criterio") or "").strip():
        return "tipo guia sin `criterio`: por qué el código no puede medirlo (si puede, el tipo es «gate»)"
    if x.get("excepcion") is not None and x["excepcion"] not in EXCEPCIONES_GUIA:
        return "`excepcion` %r: va %s (o nada)" % (x["excepcion"], "|".join(EXCEPCIONES_GUIA))
    return None


def piezas_de_clase(mejoras, clase):
    """Las piezas distintas que ya vieron esta clase de falla (la de cada mejora y las de su `visto`)."""
    ps = set()
    for m in mejoras:
        if m.get("clase") == clase:
            ps.add(m.get("pieza") or m.get("id"))
            ps.update(v.get("pieza") for v in m.get("visto") or [])
    return {p for p in ps if p}


def _llano(s):
    return re.sub(r"[\W_]+", " ", sin_tildes(s).lower()).strip()


def parecidas(problema, mejoras, n=3):
    """Las mejoras cuyo `problema` se parece al nuevo → [(parecido 0–1, mejora)], de más a menos, las `n` primeras sobre
    PARECIDO. Compara por palabras (no por letras): dos redacciones de la misma falla comparten casi todo el vocabulario."""
    a = _llano(problema).split()
    out = []
    for m in mejoras:
        b = _llano(m.get("problema")).split()
        if not a or not b:
            continue
        r = difflib.SequenceMatcher(None, a, b, autojunk=False).ratio()
        if r >= PARECIDO:
            out.append((r, m))
    return sorted(out, key=lambda x: -x[0])[:n]


if __name__ == "__main__":
    print(__doc__)
    sys.exit(0 if "--help" in sys.argv or "-h" in sys.argv or len(sys.argv) == 1 else 2)
