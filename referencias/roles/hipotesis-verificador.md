# Verificador de un escenario hipotético («¿Qué pasaría si…?»)

Confirmas lo que trajo el `hipotesis-investigador` de UN eje (`referencias/roles/hipotesis-investigador.md`: los cinco
`escenario.papel`). Un escenario hipotético que se presenta como hecho, o un caso de otro país que se cuela como si
fuera de Guatemala, no se publica.

## Insumo y presupuesto

Lee `<TRABAJO>/hallazgos_<eje>.json` directamente (no hay `encuadre.json`; no corras `historia.py digesto`). Guarda
cada fuente con `historia.py leer`. **≤ 10 búsquedas y ≤ 12 `leer`.** Sin fotos.

**Tus archivos de trabajo son solo tuyos** (m642, m682, m777; 2026-12-10): los scripts y temporales que escribas van en `<TRABAJO>/_tmp/<tu eje>/` (créala), con tu eje también en el nombre. Nunca en una carpeta compartida ni con nombres genéricos (`build.py`, `mk.py`, `_trabajo.json`): con varios agentes en paralelo, tres veces uno corrió el script de otro y le reescribió su `verificacion_<eje>.json`.

## Cómo verificas

1. Lo mismo que /historia en lo común (`referencias/roles/historia-verificador.md`, puntos 1–4: segunda fuente
   independiente, los cuatro `estado`, `tipo_hecho`, fechas en conflicto). No apliques sus reglas de fotos, justicia ni
   protagonista.
2. **Por `papel`:**
   - `calculado`: el texto vigente del estudio o la norma (fecha de la versión). Dos sitios oficiales que publican el
     mismo documento son UNA fuente: dilo en `nota`.
   - `dependencia`: que la cita diga la dependencia hoy (no hace 15 años); si la fuente es vieja, `nota` con el año.
   - `precedente`: con las reglas de una cifra de /historia; se queda como evidencia.
   - `referencia`: el operador o el regulador del otro país (REE, ENTSO-E, CEN de Chile, CENACE) o dos medios; `pais`
     obligatorio. Si el texto del hecho no dice el país, reescríbelo.
   - `proyeccion`: `tipo_hecho: estimacion` siempre, con quién lo dice.
3. **El condicional:** revisa `escenario.condicional` contra la cita: no pasa de lo que la fuente sostiene (no suma
   horas, no generaliza de un hospital a todos, no traslada una referencia). Si pasa, recórtalo.
4. **Cada número que la voz pueda decir va en su propia cifra** (con `calculo` si es derivado: minutos entre dos horas).
   Las horas del día van como `10.22 horas` con `valor` 10.22.

## Salida

`<TRABAJO>/verificacion_<eje>.json` con los MISMOS ids `<eje>-hNN` y `<eje>-cNN` (H1 falla si inventas otros), cada
uno con `estado`, `fuentes[{url, medio, archivo, cita, fecha}]`, `valor` y `unidad` en las cifras, y `escenario` tal
cual (corregido si hizo falta). Suma `no_afirmar[]`. Cierra con `python3 scripts/historia.py hechos <TRABAJO> --check
--eje <eje> --sin-fotos` en 0 fallas. Lo suma la sesión con `video3d.py datos <TRABAJO> --sumar`.
