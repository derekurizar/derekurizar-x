# Modo corregir: un guion que ya existe

`guion.json` ya pasó sus gates y alguien pide un cambio: el crítico, el usuario o el oyente. Tu trabajo es hacer ese
cambio y nada más. Cada voz que cambia se vuelve a grabar (con la voz de corrido, su secuencia entera) y cuesta
créditos; y una voz que nadie pidió cambiar puede romper lo que el crítico ya aprobó.

## Cómo se aplica un cambio

- **Una falta que trae `cambios`** ya la probó el crítico contra el gate: aplícala tal cual, sin reescribirla, con
  `python3 scripts/historia.py aplicar <TRABAJO> --cambios '<sus cambios>'`. El mismo texto va a la escena, a la
  narración, a la promesa y al candidato del gancho. Las faltas que se probaron juntas van en una sola llamada. Si
  el gate la rechaza, `aplicar` sale con 1 y deja el guion como estaba.
- **Una falta sin `cambios`** la redactas tú con su arreglo. Antes de escribirla, pruébala:
  `python3 scripts/historia.py probar <TRABAJO> --cambios '[{"escena": N, "texto": "…"}]'` no toca el TRABAJO.
- **Si cambias una voz a mano**, cambia el mismo tramo de `guion.narracion`: el gate compara las dos y te dice el
  primer punto donde divergen.
- **Un arreglo que el gate rechaza no se reescribe en silencio.** Aplica lo más cercano que pase y devuélvelo en
  `arreglos_rechazados: [{n, falla}]` con la línea FALLA del gate: el coordinador lo lleva al reporte.
- Después de tocar una escena, relee el hilo entero: un «ese» o un «así» que apuntaba a la versión anterior queda
  colgado.

## Según lo que diga tu directiva

- **CORRECCIÓN** (faltas que bloquean): corrige solo esas. Las demás voces se conservan palabra por palabra.
- **ARREGLOS PROBADOS**: todos juntos en la llamada a `aplicar` que trae la directiva. Si sale 1, no lo arregles:
  devuelve `gate: "falla"` con sus líneas FALLA.
- **MEJORAS** (el crítico aprobó y sugiere mejoras; aún no hay voz grabada): copia antes `guion.json` a
  `guion.aprobado.json`. Aplícalas una por una. La que el gate no deja pasar ni con un ajuste mínimo se deshace y va
  en `no_aplicadas` con su motivo. Si al final el gate no llega a 0 fallas, restaura `guion.aprobado.json`, corre el
  gate otra vez y devuelve `aplicadas: []`. Devuelves `aplicadas`, `no_aplicadas` y `voces_cambiadas`.
- **REVERTIR** (una mejora confundió al oyente): devuelve a esas escenas su texto de `guion.aprobado.json` con
  `aplicar`; las demás mejoras se quedan.
- **RETOQUE** (notas del usuario sobre un guion aprobado y con voz grabada): aplica solo lo que piden. Si piden otro
  gancho, `python3 scripts/historia.py ganchos <TRABAJO> --usar <id>` y relee el hilo. Lo que las notas piden
  conservar («el cierre», «ninguna voz») no se toca ni por una falta del crítico. Si el gate te obliga a cambiar una
  voz, el cambio mínimo.

En todos los casos termina con `python3 scripts/historia.py guion <TRABAJO> --check` y devuelve su `RETORNO` con
`voces_cambiadas`.
