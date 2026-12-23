#!/usr/bin/env python3
"""Hook PostToolUse sobre `creative_get_flow_run_status` (MCP de ElevenLabs): el estado de la voz va a un archivo, no al chat.

La respuesta que trae los audios terminados pesa 30–40 KB (cada palabra con sus tiempos, tres juegos de URL por audio)
y antes le llegaba entera a la sesión: había que copiar las URL a mano a `descargar --urls`, que además perdía los
tiempos por palabra y estimaba los créditos. Fue la falla que más volvió del registro (clase voz-estado-descarga-chat,
decenas de veces) y cada arreglo fue un párrafo más en la guía de la voz. Ahora no depende de nadie:

  · cuando la respuesta dice `all_completed`, este hook la guarda tal cual en
    sesiones/_descargas/voz_estado/<flow_id>/<hora>_<huella>.json (la misma respuesta no se guarda dos veces);
  · le deja a la sesión, en vez de la respuesta, dos líneas: cuántos audios, cuántos créditos se cobraron y el comando
    `descargar <TRABAJO> --estado <carpeta>` (que lee palabras y precios de ahí);
  · una respuesta que todavía no termina pasa sin tocar: es corta y hay que verla para seguir sondeando.

Lee de stdin el JSON del hook ({tool_name, tool_input: {flow_id}, tool_response, cwd}). Siempre sale 0; ante cualquier
duda (forma desconocida, no se pudo escribir) no toca nada y la sesión ve la respuesta de siempre.
Prueba: scripts/pruebas/hooks.py.
"""
import hashlib
import json
import os
import re
import sys
import time


def texto_de(resp):
    """La respuesta de la herramienta como texto, venga como venga (texto, bloques de contenido o un objeto)."""
    if isinstance(resp, str):
        return resp
    if isinstance(resp, dict) and isinstance(resp.get("content"), list):
        resp = resp["content"]
    if isinstance(resp, list):
        trozos = [b.get("text") if isinstance(b, dict) else b for b in resp]
        if all(isinstance(t, str) for t in trozos) and trozos:
            return "\n".join(trozos)
    try:
        return json.dumps(resp, ensure_ascii=False)
    except (TypeError, ValueError):
        return ""


def resumen(texto):
    """(audios, créditos cobrados, segundos) de un estado terminado; ceros si no se pudo leer como JSON."""
    try:
        d = json.loads(texto)
    except ValueError:
        return 0, 0.0, 0.0
    gens = [g for g in d.get("generations") or [] if isinstance(g, dict)]
    return (len(gens), round(sum(float((g.get("price") or {}).get("credits") or 0) for g in gens), 1),
            round(sum(float(g.get("duration_secs") or 0) for g in gens), 1))


def guardar(texto, flow_id, raiz):
    carpeta = os.path.join(raiz, "sesiones", "_descargas", "voz_estado", re.sub(r"[^A-Za-z0-9_-]", "", str(flow_id or "")) or "sin_flow")
    os.makedirs(carpeta, exist_ok=True)
    huella = hashlib.sha1(texto.encode("utf-8")).hexdigest()[:10]
    ya = [f for f in os.listdir(carpeta) if f.endswith("_%s.json" % huella)]
    ruta = os.path.join(carpeta, ya[0] if ya else "%s_%s.json" % (time.strftime("%H%M%S"), huella))
    if not ya:
        with open(ruta, "w", encoding="utf-8") as f:
            f.write(texto)
    return carpeta, ruta


def main():
    try:
        d = json.load(sys.stdin)
    except (ValueError, OSError):
        return 0
    texto = texto_de(d.get("tool_response"))
    if not re.search(r'"all_completed"\s*:\s*true', texto) or '"media"' not in texto:
        return 0
    raiz = os.environ.get("CLAUDE_PROJECT_DIR") or d.get("cwd") or os.getcwd()
    try:
        carpeta, ruta = guardar(texto, (d.get("tool_input") or {}).get("flow_id"), raiz)
    except OSError:
        return 0
    n, creditos, segundos = resumen(texto)
    rel = os.path.relpath(carpeta, raiz)
    aviso = ("Estado de la voz guardado en %s (%s): %d audio(s) terminados, %s créditos cobrados, %s s de voz. "
             "No copies URL: descárgalo con `python3 scripts/<script del flujo> descargar <TRABAJO> --estado %s` "
             "(lee de ahí los audios, los tiempos por palabra y lo cobrado; la carpeta junta los lotes de este flow)."
             % (rel, os.path.basename(ruta), n, creditos, segundos, rel))
    print(json.dumps({"hookSpecificOutput": {"hookEventName": "PostToolUse", "additionalContext": aviso,
                                             "updatedToolOutput": [{"type": "text", "text": aviso}],
                                             "updatedMCPToolOutput": [{"type": "text", "text": aviso}]}}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
