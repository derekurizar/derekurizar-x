---
paths:
  - "scripts/**"
  - ".claude/agents/**"
  - ".claude/workflows/**"
  - ".claude/settings.json"
  - "Makefile"
---

# Mantenimiento del framework

Vale cuando cambias el framework (scripts, workflows, agentes, guías), no al producir una pieza.

- **Tras cualquier cambio**: `make validate`, `python3 scripts/check_workflows.py`, `python3 scripts/armar_workflows.py
  --check`, `python3 scripts/check_docs.py` y `make test RAPIDO=1` (sin `RAPIDO`, también los renders). `make doctor`
  comprueba el entorno.
- **El código común de los workflows** vive en `scripts/workflow_comun.js`; `armar_workflows.py` lo copia en cada uno.
- **Los agentes y los workflows se registran al arrancar Claude Code**: tras crear o editar `.claude/agents/` o
  `.claude/workflows/`, reinicia. Si un Workflow falla con «agente no registrado», se reinicia; no se relanza con
  `permitir_fallback`, que triplica el contexto.
- **La voz** sale del MCP de ElevenLabs con un solo protocolo: `referencias/fragmentos/voz-mcp.md`.
- **`make podar-intermedios`** lista los intermedios de lo ya entregado (≈ 30 GB en `sesiones/`); solo borra con
  `CONFIRMAR=1`, y eso lo decide el usuario.
- **Las guías no crecen solas** (`check_docs.py`): `CLAUDE.md` tiene tope de palabras (D1) y cada guía, comando,
  agente y skill tiene su techo (D10): entra una línea, sale otra. Una regla que un gate comprueba se escribe una
  vez, en `scripts/reglas/<flujo>.json`, y se pide con `<flujo>.py reglas`; las fechas y los ids de mejora van a
  `referencias/historial.md`. Lo nuevo de un flujo va a su guía y a `referencias/mapa.md`; en `CLAUDE.md`, a lo más
  una línea.
- **Una mejora** dice qué arreglo pide antes de proponer texto: `referencias/fragmentos/mejoras.md`.
- **Scripts**: Python de stdlib pura con `argparse` y `--help`; exit 0 ok · 1 fallo · 2 uso incorrecto (· 3 pausa por
  el plano en `producir`).
