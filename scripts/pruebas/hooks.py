#!/usr/bin/env python3
"""Los hooks del proyecto (scripts/hooks/, conectados en .claude/settings.json y en el frontmatter de un agente), sin
Claude Code: a cada uno se le pasa por stdin el JSON que recibiría y se mira qué contesta.

  escritores.py       (PreToolUse) niega editar a mano memoria/, ideas/banco.json, ideas/calendario.json, agenda/ y
                      tuit_N.html, dice qué script lo escribe y deja pasar todo lo demás (también las maquetas)
  tras_escribir.py    (PostToolUse) avisa de una guía sobre su techo, de CLAUDE.md sobre su máximo y de un JSON roto
  gate_al_terminar.py (Stop de un agente) vuelve a correr el último gate del agente y lo retiene si no está en 0
  estado_voz.py       (PostToolUse sobre creative_get_flow_run_status) guarda el estado terminado de la voz en un
                      archivo y deja en su lugar dos líneas; uno sin terminar pasa sin tocar
  y la conexión: cada comando de .claude/settings.json y del frontmatter apunta a un script que existe

Uso: python3 scripts/pruebas/hooks.py · exit 0 ok · 1 falla
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
H = os.path.join(RAIZ, "scripts", "hooks")
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
sys.path.insert(0, H)
import check_docs as C  # noqa: E402
import gate_al_terminar as GT  # noqa: E402

F = []
TMP = tempfile.mkdtemp(prefix="hooks_")


def ok(cond, que):
    if not cond:
        F.append(que)
    return bool(cond)


def correr(script, entrada, raiz=RAIZ):
    env = dict(os.environ, CLAUDE_PROJECT_DIR=raiz)
    p = subprocess.run([sys.executable, os.path.join(H, script)], input=entrada if isinstance(entrada, str) else json.dumps(entrada),
                       capture_output=True, text=True, env=env, cwd=raiz)
    return p.returncode, p.stdout, p.stderr


def editar(ruta, raiz=RAIZ, herramienta="Edit"):
    return {"hook_event_name": "PreToolUse", "tool_name": herramienta, "tool_input": {"file_path": ruta}, "cwd": raiz}


try:
    # --- escritores.py
    for ruta, escritor in (("memoria/mejoras.json", "scripts/memoria.py"), ("memoria/metricas.json", "scripts/metricas.py"),
                           ("ideas/banco.json", "scripts/ideas.py"), ("ideas/calendario.json", "scripts/calendario.py"),
                           ("agenda/2026-W50/agenda.json", "scripts/agenda.py"), ("sesiones/algo/visuales/tuit_3.html", "scripts/materializar.py")):
        rc, out, err = correr("escritores.py", editar(os.path.join(RAIZ, ruta)))
        ok(rc == 2 and escritor in err and ruta in err, "escritores: %s se niega y nombra %s: rc %s · %s" % (ruta, escritor, rc, err[:120]))
    rc, out, err = correr("escritores.py", editar("memoria/hilos.json", herramienta="Write"))
    ok(rc == 2, "escritores: una ruta relativa al cwd también se niega")
    for ruta in ("sesiones/_fixture_agenda/memoria/costos.json", "referencias/flujo-historia.md", "scripts/memoria.py",
                 "sesiones/historia-x/guion.json", "sesiones/historia-x/base/tuit_1.ajuste.json", "/tmp/fuera/memoria/mejoras.json"):
        rc, out, err = correr("escritores.py", editar(ruta if ruta.startswith("/") else os.path.join(RAIZ, ruta)))
        ok(rc == 0 and not err, "escritores: %s se deja pasar: rc %s · %s" % (ruta, rc, err[:100]))
    ok(correr("escritores.py", "esto no es json")[0] == 0 and correr("escritores.py", {"tool_input": {}})[0] == 0, "escritores: una entrada rara no bloquea nada")

    # --- tras_escribir.py, sobre una raíz fabricada con su techo
    r = os.path.join(TMP, "raiz")
    os.makedirs(os.path.join(r, "referencias", "roles"))
    os.makedirs(os.path.join(r, "scripts", "pruebas"))
    os.makedirs(os.path.join(r, "sesiones", "x"))
    guia = os.path.join(r, "referencias", "roles", "rol.md")
    open(guia, "w", encoding="utf-8").write("# rol\n\nuna guía de diez palabras justas, ni una más\n")
    C.escribir_techos(r, C.con_techo(r))
    post = lambda ruta: {"hook_event_name": "PostToolUse", "tool_name": "Edit", "tool_input": {"file_path": ruta}, "cwd": r}  # noqa: E731
    rc, out, err = correr("tras_escribir.py", post(guia), r)
    ok(rc == 0 and not out.strip(), "tras_escribir: una guía dentro de su techo no dice nada: %s" % out[:100])
    open(guia, "a", encoding="utf-8").write("y una regla más, por si acaso, que nadie pidió nunca\n")
    rc, out, err = correr("tras_escribir.py", post(guia), r)
    ctx = (json.loads(out).get("hookSpecificOutput") or {}) if out.strip() else {}
    ok(rc == 0 and ctx.get("hookEventName") == "PostToolUse" and "techo" in ctx.get("additionalContext", "") and "referencias/roles/rol.md" in ctx["additionalContext"]
       and "--techo" in ctx["additionalContext"], "tras_escribir: una guía sobre su techo avisa con cuánto sobra y cómo subirlo a propósito: %s" % out[:200])
    nueva = os.path.join(r, "referencias", "nueva.md")
    open(nueva, "w", encoding="utf-8").write("palabra " * (C.TECHO_NUEVO + 5))
    ok("guía nueva" in correr("tras_escribir.py", post(nueva), r)[1], "tras_escribir: una guía nueva de más de TECHO_NUEVO palabras avisa")
    claude = os.path.join(r, "CLAUDE.md")
    open(claude, "w", encoding="utf-8").write("palabra " * (C.PALABRAS_MAX + 3))
    ok("CLAUDE.md" in correr("tras_escribir.py", post(claude), r)[1], "tras_escribir: CLAUDE.md sobre su máximo avisa")
    roto = os.path.join(r, "sesiones", "x", "guion.json")
    open(roto, "w", encoding="utf-8").write('{"escenas": [1, 2,}')
    ok("JSON inválido" in correr("tras_escribir.py", post(roto), r)[1], "tras_escribir: un JSON roto avisa")
    open(roto, "w", encoding="utf-8").write('{"escenas": [1, 2]}')
    ok(not correr("tras_escribir.py", post(roto), r)[1].strip(), "tras_escribir: un JSON sano no dice nada")
    ok(not correr("tras_escribir.py", post(os.path.join(r, "scripts", "uno.py")), r)[1].strip() and correr("tras_escribir.py", "x", r)[0] == 0,
       "tras_escribir: lo que no es guía ni JSON, o una entrada rara, no dice nada")

    # --- gate_al_terminar.py
    def transcripcion(nombre, comandos):
        p = os.path.join(TMP, nombre)
        with open(p, "w", encoding="utf-8") as f:
            for c in comandos:
                f.write(json.dumps({"type": "assistant", "message": {"content": [{"type": "tool_use", "name": "Bash", "input": {"command": c}}]}}) + "\n")
        return p
    t = transcripcion("t1.jsonl", ["python3 scripts/historia.py digesto sesiones/x --para guionista",
                                   "cd /repo && python3 scripts/historia.py narracion sesiones/x --check | tail -3",
                                   "python3 scripts/historia.py guion sesiones/no-existe-este-trabajo --check 2>&1 | tail -5",
                                   "python3 scripts/video.py revisar sesiones/x --check"])
    ok(GT.ultimo_gate(t) == ("historia.py", ["guion", "sesiones/no-existe-este-trabajo"]), "gate_al_terminar: el último gate de la lista (no un script ajeno): %s" % (GT.ultimo_gate(t),))
    ok(GT.ultimo_gate(transcripcion("t2.jsonl", ["python3 scripts/historia.py guion $T --check", "ls"])) is None, "gate_al_terminar: un TRABAJO sin resolver ($T) no se vuelve a correr")
    ok(GT.ultimo_gate(os.path.join(TMP, "no-hay.jsonl")) is None, "gate_al_terminar: sin transcripción no hay gate")
    rc, out, err = correr("gate_al_terminar.py", {"hook_event_name": "SubagentStop", "stop_hook_active": False, "agent_transcript_path": t, "cwd": RAIZ})
    d = json.loads(out) if out.strip() else {}
    ok(rc == 0 and d.get("decision") == "block" and "historia.py guion sesiones/no-existe-este-trabajo --check" in d.get("reason", ""), "gate_al_terminar: con el gate en falla retiene al agente y dice cuál: %s" % out[:200])
    rc, out, err = correr("gate_al_terminar.py", {"stop_hook_active": True, "agent_transcript_path": t, "cwd": RAIZ})
    ok(rc == 0 and not out.strip(), "gate_al_terminar: no insiste dos veces (stop_hook_active)")
    rc, out, err = correr("gate_al_terminar.py", {"stop_hook_active": False, "agent_transcript_path": transcripcion("t3.jsonl", ["ls", "cat x"]), "cwd": RAIZ})
    ok(rc == 0 and not out.strip(), "gate_al_terminar: sin gate en la transcripción deja terminar")

    # --- estado_voz.py
    estado = {"all_completed": True, "generations": [{"id": "g1", "price": {"credits": 45.5}, "duration_secs": 6.9}, {"id": "g2", "price": {"credits": 169.0}, "duration_secs": 23.3}],
              "media": [{"generation_id": "g1", "url": "https://x/a.mp3", "words": [{"text": "En", "start": 0, "end": 0.1}]}]}
    voz = lambda resp, flow="FlowDePrueba": {"hook_event_name": "PostToolUse", "tool_name": "mcp__claude_ai_ElevenLabs__creative_get_flow_run_status",  # noqa: E731
                                              "tool_input": {"flow_id": flow, "session_ids": ["s1"]}, "tool_response": resp, "cwd": r}
    for nombre, resp in (("bloques de contenido", [{"type": "text", "text": json.dumps(estado)}]), ("texto", json.dumps(estado)), ("objeto", estado),
                         ("objeto con content", {"content": [{"type": "text", "text": json.dumps(estado)}]})):
        rc, out, err = correr("estado_voz.py", voz(resp), r)
        h = (json.loads(out).get("hookSpecificOutput") or {}) if out.strip() else {}
        carpeta = os.path.join(r, "sesiones", "_descargas", "voz_estado", "FlowDePrueba")
        guardados = os.listdir(carpeta) if os.path.isdir(carpeta) else []
        ok(rc == 0 and h.get("hookEventName") == "PostToolUse" and "214.5 créditos" in h.get("additionalContext", "") and "2 audio(s)" in h["additionalContext"]
           and "--estado sesiones/_descargas/voz_estado/FlowDePrueba" in h["additionalContext"] and h.get("updatedToolOutput") == h.get("updatedMCPToolOutput")
           and h["updatedToolOutput"][0]["text"] == h["additionalContext"] and len(guardados) == 1
           and json.load(open(os.path.join(carpeta, guardados[0]), encoding="utf-8"))["media"][0]["words"],
           "estado_voz (%s): guarda el estado entero una sola vez y deja el resumen con el comando: %s · %s" % (nombre, out[:160], guardados))
    rc, out, err = correr("estado_voz.py", voz([{"type": "text", "text": json.dumps(dict(estado, all_completed=False))}], "OtroFlow"), r)
    ok(rc == 0 and not out.strip() and not os.path.isdir(os.path.join(r, "sesiones", "_descargas", "voz_estado", "OtroFlow")), "estado_voz: un estado sin terminar pasa sin tocar")
    rc, out, err = correr("estado_voz.py", voz([{"type": "text", "text": '{"all_completed": true, "generations": []}'}], "SinMedia"), r)
    ok(rc == 0 and not out.strip(), "estado_voz: una respuesta sin audios no se toca")
    ok(correr("estado_voz.py", "no es json", r)[0] == 0 and correr("estado_voz.py", {"tool_response": None}, r)[0] == 0, "estado_voz: una entrada rara no rompe nada")
    rc, out, err = correr("estado_voz.py", voz(json.dumps(estado), "../../fuera"), r)
    ok(rc == 0 and os.path.isdir(os.path.join(r, "sesiones", "_descargas", "voz_estado", "fuera")) and not os.path.exists(os.path.join(os.path.dirname(r), "fuera")),
       "estado_voz: un flow_id raro no escribe fuera de su carpeta")

    # --- la conexión
    S = json.load(open(os.path.join(RAIZ, ".claude", "settings.json"), encoding="utf-8"))
    cmds = [h["command"] for ev in ("PreToolUse", "PostToolUse") for m in S.get("hooks", {}).get(ev, []) for h in m["hooks"]]
    ok(any("estado_voz.py" in h["command"] for m in S["hooks"]["PostToolUse"] if re.search(m["matcher"], "mcp__claude_ai_ElevenLabs__creative_get_flow_run_status")
           and re.search(m["matcher"], "mcp__elevenlabs__creative_get_flow_run_status") and not re.search(m["matcher"], "Write") for h in m["hooks"]),
       "estado_voz está conectado al estado de la voz de los dos conectores de ElevenLabs, y solo a eso")
    agente = open(os.path.join(RAIZ, ".claude", "agents", "historia-guionista.md"), encoding="utf-8").read().split("---")[1]
    cmds += re.findall(r'command: "(.+)"', agente)
    scripts = [re.search(r"scripts/hooks/([\w]+\.py)", c.replace('\\"', '"')) for c in cmds]
    ok(len(cmds) == 4 and all(scripts) and all(os.path.isfile(os.path.join(H, m.group(1))) for m in scripts if m), "los 4 hooks conectados apuntan a scripts que existen: %s" % cmds)
    ok([m["matcher"] for m in S["hooks"]["PreToolUse"]] == ["Edit|Write|NotebookEdit"] and [m["matcher"] for m in S["hooks"]["PostToolUse"]][0] == "Edit|Write", "los matchers de settings.json")
    ok(re.search(r"hooks:\n  Stop:\n", agente), "el piloto de Stop está en el frontmatter de historia-guionista")
finally:
    shutil.rmtree(TMP, ignore_errors=True)

for x in F:
    print("FALLA " + x)
print("hooks: %s" % ("ok" if not F else "%d falla(s)" % len(F)))
sys.exit(1 if F else 0)
