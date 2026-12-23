#!/usr/bin/env python3
"""Hook PreToolUse (Edit | Write | NotebookEdit): cada registro tiene un solo escritor, y eso ya no depende de que
el agente recuerde la regla.

CLAUDE.md, reglas 3 y 7: `memoria/` lo escribe scripts/memoria.py, `memoria/metricas.json` scripts/metricas.py,
`memoria/publicacion.json` scripts/tablero.py,
`ideas/banco.json` scripts/ideas.py, `ideas/calendario.json` scripts/calendario.py, `agenda/` scripts/agenda.py, y
ninguna tarjeta `tuit_N.html` se edita a mano (se regenera con scripts/materializar.py). Antes era prosa que cada agente
leía; ahora la herramienta se niega y dice por dónde va el cambio.

Lee de stdin el JSON del hook ({tool_name, tool_input: {file_path}, cwd}). Sale 2 con el motivo en stderr si la
edición va contra un registro (Claude Code la bloquea y le pasa el motivo al agente); 0 en cualquier otro caso.
Las maquetas (`sesiones/_fixture*/memoria/`) no son registros: quedan fuera porque su ruta no empieza en la raíz.

Prueba: scripts/pruebas/hooks.py · exit 0 deja pasar · 2 niega.
"""
import json
import os
import re
import sys

# (ruta relativa a la raíz, quién la escribe, cómo se hace el cambio)
ESCRITORES = [
    (r"^memoria/metricas\.json$", "scripts/metricas.py", "python3 scripts/metricas.py importar|vincular …"),
    (r"^memoria/publicacion\.json$", "scripts/tablero.py", "make tablero, o python3 scripts/tablero.py mover|red|nota …"),
    (r"^memoria/[^/]+\.json$", "scripts/memoria.py", "python3 scripts/memoria.py --help (un registro por flujo; --mejoras, --marcar-mejora, --costo…)"),
    (r"^ideas/banco\.json$", "scripts/ideas.py", "python3 scripts/ideas.py --help"),
    (r"^ideas/calendario\.json$", "scripts/calendario.py", "python3 scripts/calendario.py --help"),
    (r"^ideas/trending\.json$", "scripts/trending.py", "python3 scripts/trending.py --help"),
    (r"^agenda/", "scripts/agenda.py", "python3 scripts/agenda.py --help"),
    (r"(^|/)tuit_\d+\.html$", "scripts/materializar.py", "cambia guion.json (o escribe tuit_N.ajuste.json) y regenera con python3 scripts/materializar.py"),
]


def relativa(ruta, raiz):
    try:
        r = os.path.relpath(os.path.realpath(ruta), os.path.realpath(raiz))
    except ValueError:
        return None
    return None if r.startswith("..") else r.replace(os.sep, "/")


def motivo(ruta, raiz):
    """El mensaje con que se niega la edición de `ruta`, o None si se puede editar."""
    rel = relativa(ruta, raiz)
    if not rel:
        return None
    for patron, escritor, como in ESCRITORES:
        if re.search(patron, rel):
            return ("%s no se edita a mano: lo escribe solo %s, que valida lo que entra y mantiene el registro coherente. "
                    "Haz el cambio por ahí: %s. Si el script no sabe hacer lo que necesitas, dilo en tu reporte en vez de "
                    "editar el archivo." % (rel, escritor, como))
    return None


def main():
    try:
        d = json.load(sys.stdin)
    except (ValueError, OSError):
        return 0
    ruta = ((d.get("tool_input") or {}).get("file_path") or (d.get("tool_input") or {}).get("notebook_path") or "")
    raiz = os.environ.get("CLAUDE_PROJECT_DIR") or d.get("cwd") or os.getcwd()
    if not ruta:
        return 0
    if not os.path.isabs(ruta):
        ruta = os.path.join(d.get("cwd") or raiz, ruta)
    m = motivo(ruta, raiz)
    if m:
        print(m, file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
