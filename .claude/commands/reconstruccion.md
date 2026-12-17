---
description: Un suceso real de Guatemala ya aclarado, reconstruido en 3D realista minuto a minuto — personas MakeHuman con ropa, sets con muebles reales, tomas de 1.5–4 s con corte seco, plano detalle por cada objeto que la voz nombra y subtítulo palabra por palabra (9:16 + 4:5, 45–90 s; modo de /video-3d) (uso — /reconstruccion <suceso> [sin-voz])
---

# /reconstruccion $ARGUMENTS

**Las decisiones del usuario se preguntan con AskUserQuestion** (`referencias/fragmentos/preguntas.md`): el texto previo
da lo comprobado y la recomendación; la decisión va en la herramienta.

Es `/video-3d` en **modo reconstrucción**: lee `referencias/flujo-reconstruccion.md` antes de empezar. Lo común
(investigación, voz, regla 11, memoria) es el de `/video-3d`; lo visual no usa la maqueta ni el Workflow `video3d`.

1. **¿Le toca?** Un suceso ya aclarado con versión oficial (MP, PNC, OJ, CONRED) o dos medios de grupos distintos que
   describen las acciones. Si aún no se aclara, propón `/noticia-express`; si es una vida o un proceso, `/historia`.
2. **Activos:** `python3 scripts/reconstruccion.py activos` en «listos» (si no, `--bajar` y `--instalar`).
3. **Preparar:** `python3 scripts/reconstruccion.py preparar <slug> --tema "<suceso>" --musica-tema crimen|justicia|desastre
   --duracion 75` → `sesiones/video3d-<slug>/`.
4. **Investigación** con `historia-investigador` ⇢ `historia-verificador` (2–3 ejes: la secuencia del suceso, los
   lugares y objetos, el estado del caso), con el brief de la guía en el prompt de cada uno; corren `historia.py
   digesto|hechos --check` en el TRABAJO (sin fotos). Lo que no se verifica no se dibuja ni se dice.
5. **Ganchos:** lanza `video3d-director` con la directiva «modo reconstruccion: lee
   referencias/roles/video3d-director/reconstruccion.md y tu digesto `reconstruccion.py digesto <TRABAJO>`; escribe los
   5 ganchos». El `video-critico` (modo 3D) recomienda uno; **el usuario elige** (regla 11, AskUserQuestion).
6. **Guion:** el director escribe la narración y `tomas.json` con el gancho elegido hasta `reconstruccion.py guion
   <TRABAJO> --check` en 0, y los 5 cierres; **el usuario elige el cierre**; el director lo pone (`cierre: true`) y el
   gate vuelve a 0 (deja `locucion.json`).
7. **Prueba de imagen:** `reconstruccion.py render <TRABAJO> --prueba` y mira `hoja.png` (un cuadro por toma). Lo que
   no se entienda se corrige en `tomas.json` (cámara, lado, lugar) antes de gastar voz.
8. **Voz:** `referencias/fragmentos/voz-mcp.md` con `video3d.py voz <TRABAJO> --plan` y `descargar` (flow
   «reconstruccion-<slug>»); con `sin-voz`, `video3d.py voz-falsa <TRABAJO>`.
9. **Producir:** `reconstruccion.py producir <TRABAJO>` (≈ 1 h de placa por 75 s; un render a la vez). Si `tiempos`
   saca una toma de 1.5–4 s, el director reparte esa oración y se repite desde `guion --check` (sin regrabar: la voz
   no cambia).
10. **Entrega:** `TRABAJO/salida/video_9x16.mp4` y `video_4x5.mp4`; el caption lleva el crédito de la sudadera si sale
    un encapuchado. Cierra con `make validate`, el costo y «Mejoras al framework».
