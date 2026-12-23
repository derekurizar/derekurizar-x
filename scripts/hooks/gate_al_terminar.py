#!/usr/bin/env python3
"""Hook Stop de un agente (SubagentStop): no termina con su gate en falla.

Un guionista corre su gate muchas veces y a veces devuelve el RETORNO de una vuelta anterior a su último cambio. Este
hook busca en la transcripción del agente el ÚLTIMO gate que corrió (`python3 scripts/<flujo>.py <sub> <TRABAJO>
--check`), lo vuelve a correr y, si no sale 0, le devuelve las líneas FALLA para que siga. Es un piloto: hoy lo lleva
solo `.claude/agents/historia-guionista.md` (frontmatter `hooks: Stop`).

No insiste dos veces (si `stop_hook_active` ya es true, deja terminar: hay directivas que piden devolver la falla tal
cual) y deja terminar si no encuentra un gate, la transcripción o el script. Solo vuelve a correr scripts de la
lista GATES, que no escriben nada fuera del TRABAJO.

Lee de stdin el JSON del hook ({agent_transcript_path, stop_hook_active, cwd}). Para seguir trabajando imprime
{"decision": "block", "reason": …}; siempre sale 0. Prueba: scripts/pruebas/hooks.py.
"""
import json
import os
import re
import shlex
import subprocess
import sys

# script → subcomandos cuyo --check se puede repetir sin efectos fuera del TRABAJO
GATES = {"historia.py": ("guion", "narracion", "cierres")}
RE_GATE = re.compile(r"scripts/([\w.-]+\.py)((?:[ \t]+[^\s|;&]+)*?)[ \t]+--check\b")
LINEAS_MAX = 14


def ultimo_gate(transcripcion):
    """(script, [argumentos]) del último gate que el agente corrió, o None."""
    ultimo = None
    try:
        with open(os.path.expanduser(transcripcion), encoding="utf-8") as f:
            for linea in f:
                try:
                    d = json.loads(linea)
                except ValueError:
                    continue
                if d.get("type") != "assistant":
                    continue
                for b in (d.get("message") or {}).get("content") or []:
                    if isinstance(b, dict) and b.get("type") == "tool_use" and b.get("name") == "Bash":
                        for script, resto in RE_GATE.findall(str((b.get("input") or {}).get("command") or "")):
                            try:
                                args = shlex.split(resto)
                            except ValueError:
                                continue
                            if script in GATES and args and args[0] in GATES[script] and not any("$" in a or "`" in a for a in args):
                                ultimo = (script, args)
    except OSError:
        return None
    return ultimo


def main():
    try:
        d = json.load(sys.stdin)
    except (ValueError, OSError):
        return 0
    if d.get("stop_hook_active"):
        return 0
    raiz = os.environ.get("CLAUDE_PROJECT_DIR") or d.get("cwd") or os.getcwd()
    g = ultimo_gate(d.get("agent_transcript_path") or d.get("transcript_path") or "")
    if not g or not os.path.isfile(os.path.join(raiz, "scripts", g[0])):
        return 0
    cmd = [sys.executable, os.path.join("scripts", g[0])] + g[1] + ["--check"]
    try:
        p = subprocess.run(cmd, cwd=raiz, capture_output=True, text=True, timeout=150)
    except (OSError, subprocess.TimeoutExpired):
        return 0
    if p.returncode == 0:
        return 0
    lineas = [l for l in (p.stdout + p.stderr).split("\n") if "FALLA" in l][:LINEAS_MAX] or (p.stdout + p.stderr).strip().split("\n")[-6:]
    print(json.dumps({"decision": "block", "reason": (
        "Tu último gate (`python3 scripts/%s %s --check`) no está en 0 fallas ahora mismo:\n%s\nArregla lo que dicen esas líneas y "
        "vuelve a correrlo antes de terminar. Si tu directiva pide devolver la falla tal cual, devuélvela: este aviso no se repite."
        % (g[0], " ".join(g[1]), "\n".join(lineas)))}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
