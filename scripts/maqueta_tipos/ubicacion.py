"""Pieza «ubicacion»: dónde queda un lugar (usuario, 2026-12-09). El país entero con sus 22 departamentos en gris, cada uno
con su borde, y el departamento del lugar listo para encenderse en el acento cuando la voz lo nombra (evento `mapear`
`encender` con `unidades: [gt14]`). Es el mapa de `mapadato` sin dato: la misma geometría (design/sets3d/<set>/divisiones.json,
geoBoundaries) y el mismo dibujo en el motor, con un solo departamento en el extremo del gradiente.

Resuelta como mapadato ({nivel, sentido, inicio, unidades, _lugares}) más `departamento` (la lista de ids en minúsculas: el
del lugar y los de `tambien`, cuando la voz nombra lugares de departamentos distintos). Publica cada
departamento como lugar (gt01…gt22) en su punto de rótulo: la marca con el nombre del departamento lo nombra así."""
from maqueta_tipos import mapadato as MD


def resolver(p, X, que):
    D = MD.capa(X, que)
    ids = [d["id"] for d in D["departamentos"]]
    deptos = [str(d).strip().upper() for d in [p.get("departamento")] + list(p.get("tambien") or [])]
    if len(deptos) > 3 or any(d not in ids for d in deptos):
        raise X.m3.Falla("M3D2", "%s: `departamento` es el id del departamento del lugar y `tambien` hasta 2 más (GT01–GT22; p. ej. GT14 = %s)" % (
            que, next((d["nombre"] for d in D["departamentos"] if d["id"] == "GT14"), "Quiché")))
    q = {"nivel": "departamento", "sentido": "mas_es_peor", "inicio": "neutro",
         "valores": {i.lower(): (1.0 if i in deptos else 0.0) for i in ids}}
    r = MD.resolver(q, X, que)
    r["departamento"] = [d.lower() for d in deptos]
    return r


unidad = MD.unidad
tramos = MD.tramos
centro = MD.centro
