---
description: Un suceso real de Guatemala ya aclarado, contado paso a paso con fichas sobre una mesa de madera — peones, carritos, tarjetas de papel, fotos con licencia y el mapa de OpenStreetMap cuando el dónde importa; subtítulo palabra por palabra (9:16 + 4:5, 45–120 s; modo de /video-3d; la placa se renderiza en minutos) (uso — /reconstruccion <suceso> [sin-voz])
---

# /reconstruccion $ARGUMENTS

**Las decisiones del usuario se preguntan con AskUserQuestion** (`referencias/fragmentos/preguntas.md`): el texto previo
da lo comprobado y la recomendación; la decisión va en la herramienta.

Es `/video-3d` en **modo reconstrucción**: lee `referencias/flujo-reconstruccion.md` antes de empezar. Lo común
(investigación, voz, regla 11, memoria) es el de `/video-3d`; lo visual no usa la maqueta ni el Workflow `video3d`.
El motor es **fichas sobre la mesa** (2026-12-17); el de Blender se retiró.

1. **¿Le toca?** Un suceso ya aclarado con versión oficial (MP, PNC, OJ, CONRED) o dos medios de grupos distintos que
   describen las acciones. Si aún no se aclara, propón `/noticia-express`; si es una vida o un proceso, `/historia`.
2. **Preparar:** `python3 scripts/reconstruccion.py preparar <slug> --tema "<suceso>" --musica-tema crimen|justicia|desastre
   --duracion 75` → `sesiones/video3d-<slug>/`.
3. **Investigación** con `historia-investigador` ⇢ `historia-verificador` (2–3 ejes: la secuencia del suceso, los
   lugares, el estado del caso), con el brief de la guía en el prompt de cada uno; corren `historia.py digesto|hechos
   --check` en el TRABAJO. Las fotos, solo con licencia libre (RC12) y en `TRABAJO/fotos/`. Lo que no se verifica no
   se dibuja ni se dice.
4. **Ganchos:** lanza `video3d-director` con la directiva «modo reconstruccion: lee
   referencias/roles/video3d-director/reconstruccion.md y tu digesto `reconstruccion.py digesto <TRABAJO>`; escribe los
   5 ganchos». El `video-critico` (modo 3D) recomienda uno; **el usuario elige** (regla 11, AskUserQuestion).
5. **Guion:** el director escribe las oraciones y las tomas con el gancho elegido hasta `reconstruccion.py guion
   <TRABAJO> --check` en 0, y los 5 cierres; **el usuario elige el cierre**; el director lo pone (`cierre: true`) y el
   gate vuelve a 0 (deja `locucion.json`).
6. **La hoja antes de la voz:** `reconstruccion.py mapa <TRABAJO>` (si hay un sitio mapa), `tiempos <TRABAJO>
   --estimado`, `hf`, `encuadre` (RC11 en 0) y `render <TRABAJO> --prueba`; mira `hoja.png` (un cuadro por toma). Lo
   que no se entienda se corrige en `tomas.json` (cámara, posiciones, tamaños) y se repite: son segundos.
7. **Voz:** `referencias/fragmentos/voz-mcp.md` con `video3d.py voz <TRABAJO> --plan` y `descargar` (flow
   «reconstruccion-<slug>»); con `sin-voz`, `video3d.py voz-falsa <TRABAJO>`.
8. **Producir:** `reconstruccion.py producir <TRABAJO>` (≈ 5 min por 85 s; un render a la vez). Si el encuadre falla
   con la voz real, se corrige el plano de esa toma y se repite `producir` (sin regrabar: la voz no cambia).
9. **Entrega:** `reconstruccion.py entregar <TRABAJO>` → `videos3d/<fecha>-<slug>/`. Cierra con `make validate`, el
   costo y «Mejoras al framework» (`referencias/fragmentos/mejoras.md`).
