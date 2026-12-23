#!/usr/bin/env python3
"""Hook PostToolUse (Edit | Write): lo que se acaba de escribir se comprueba en el momento, no al final de la corrida.

  · Una guía, un comando, un agente, una skill o CLAUDE.md que pasó de su techo de palabras (check_docs.py D1 y D10):
    se le dice al agente ahí mismo, con cuántas palabras sobran. Antes una línea de más en una guía no fallaba nunca
    (las guías pasaron de 50 mil a 237 mil palabras en dos meses) y se descubría, si acaso, en `make test`.
  · Un .json del proyecto que ya no se puede leer: se dice con la línea del error, antes de que un script falle lejos
    de la causa.

Lee de stdin el JSON del hook ({tool_input: {file_path}, cwd}). Si hay algo que decir, lo imprime como
`hookSpecificOutput.additionalContext` (Claude Code lo pone junto al resultado de la herramienta: la escritura ya
ocurrió y la arregla el agente). Siempre sale 0.

Prueba: scripts/pruebas/hooks.py.
"""
import json
import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(AQUI))


def revisar(ruta, raiz):
    """Lo que hay que decirle al agente sobre el archivo que acaba de escribir, o None."""
    try:
        rel = os.path.relpath(os.path.realpath(ruta), os.path.realpath(raiz)).replace(os.sep, "/")
    except ValueError:
        return None
    if rel.startswith("..") or not os.path.isfile(ruta):
        return None
    if rel.endswith(".json") and "node_modules/" not in rel:
        try:
            with open(ruta, encoding="utf-8") as f:
                json.load(f)
        except ValueError as e:
            return "%s quedó como JSON inválido (%s): corrígelo antes de seguir." % (rel, e)
        except (OSError, UnicodeDecodeError):
            return None
        return None
    if not rel.endswith(".md"):
        return None
    import check_docs as C
    with open(ruta, encoding="utf-8") as f:
        n = len(f.read().split())
    if rel == "CLAUDE.md":
        return ("CLAUDE.md quedó en %d palabras y su máximo es %d (lo recibe entero cada agente de cada corrida): quita %d. "
                "Lo nuevo va a la guía de su flujo; aquí, a lo más una línea." % (n, C.PALABRAS_MAX, n - C.PALABRAS_MAX)) if n > C.PALABRAS_MAX else None
    if rel not in C.con_techo(raiz):
        return None
    techos = C.techos(raiz)
    tope = techos.get(rel, C.TECHO_NUEVO)
    if n <= tope + (C.HOLGURA if rel in techos else 0):
        return None
    return ("%s quedó en %d palabras y su techo es %d%s: quita o funde %d. Entra una línea, sale otra. Lo que un gate ya "
            "comprueba no necesita su prosa (se pide con `<flujo>.py reglas`), y las fechas y los ids de mejora van a "
            "referencias/historial.md. Si de verdad debe crecer, es una decisión aparte: python3 scripts/check_docs.py "
            "--techo %s %d" % (rel, n, tope, "" if rel in techos else " (el de una guía nueva)", n - tope, rel, n))


def main():
    try:
        d = json.load(sys.stdin)
    except (ValueError, OSError):
        return 0
    ruta = (d.get("tool_input") or {}).get("file_path") or ""
    raiz = os.environ.get("CLAUDE_PROJECT_DIR") or d.get("cwd") or os.getcwd()
    if not ruta:
        return 0
    if not os.path.isabs(ruta):
        ruta = os.path.join(d.get("cwd") or raiz, ruta)
    try:
        m = revisar(ruta, raiz)
    except Exception:   # noqa: BLE001  un hook no tumba la escritura por un error propio
        return 0
    if m:
        print(json.dumps({"hookSpecificOutput": {"hookEventName": "PostToolUse", "additionalContext": m}}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
