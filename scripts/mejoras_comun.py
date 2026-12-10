#!/usr/bin/env python3
"""Lo común del registro de mejoras (memoria/mejoras.json): el vocabulario que comparten `memoria.py` (que lo escribe) y
`validate.py` (que lo revisa, M11). Antes cada uno tenía su lista y `memoria.py --mejoras` aceptaba un flujo que después
hacía fallar `make validate` (m767, 2026-12-07: «anuncio» dejó `producir --entregar` en rojo en videos ajenos).

  FLUJOS            los flujos que puede llevar una mejora (el de la corrida que la encontró).
  area_canonica(a)  el área sin tildes, en minúsculas y con una sola forma (gate → gates, núcleo → nucleo): en el
                    registro había ≈ 250 áreas distintas y varias eran la misma escrita de dos maneras (m837).
  parecidas(...)    las mejoras ya registradas que dicen casi lo mismo, para no anotar diez veces la misma falla (m836).

Sin dependencias: stdlib. No tiene CLI propio (lo usan memoria.py y validate.py); `--help` lo dice.
"""
import difflib
import re
import sys
import unicodedata

# «noticias»: mejoras históricas (flujo retirado el 2026-11-14) · «anuncio»: /inyectar-anuncio (2026-12-07)
FLUJOS = ("video", "noticias", "historia", "explica", "sabias", "carrusel", "analisis", "serie", "congreso", "youtube", "video3d",
          "anuncio", "express_historia")
ESTADOS = ("pendiente", "hecha", "descartada")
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
