# `tendencia:<id>` · un video que sale de `/trending`

Usuario, 2026-12-14: «Elegir y arrancar». Cuando `/trending` (o el usuario) lanza un flujo con `tendencia:<id>`, el
video sale de una tendencia que ya trae fuentes, ángulo y hora límite. Vale en `/video-3d`, `/relieve`, `/historia`,
`/explica`, `/noticia-express` y `/noticia-express-historia`.

1. **Tras el `preparar` del flujo** (ya existe `TRABAJO`): `python3 scripts/trending.py expediente <id> --trabajo
   <TRABAJO>`. Deja `tendencia.json` y `tendencia.md` en la sesión, anota la tendencia como «en producción» e imprime
   el expediente: qué pasa y cuándo, el ángulo propuesto, las fuentes con su cita y el reloj («listo en ≤ …»).
2. **El expediente trae dos listas:** las fuentes que el explorador abrió (con su cita) y, desde la v3, los **titulares
   de otros medios sobre lo mismo, sin abrir** (`respaldos`): suelen dar la segunda fuente, así que el investigador
   empieza por ahí.
2b. **Las fuentes entran solas al digesto de los investigadores y verificadores** (`historia.py`, `explica.py` y
   `express.py digesto --para investigador|verificador` añaden el bloque «Lo que ya encontró /trending»). No hay que
   pasarlas por los args del Workflow. En `/video-3d` y `/relieve`, donde la sesión lanza a los investigadores, basta
   con que corran su digesto como siempre.
3. **Son pistas, no hechos.** El investigador las abre con `leer` y las confirma; el verificador hace su trabajo
   completo; los gates del flujo (NX2, H17, V2…) no se relajan. Si el hecho no se sostiene, el flujo lo dice y para:
   `python3 scripts/trending.py marcar <id> --estado descartada --nota "no se verificó: …"`.
4. **El ángulo no va en `args.angulo`** (ese campo es solo lo que pidió el usuario): ya viaja en el tema del comando y
   en el expediente. Si el usuario dictó otro ángulo al elegir, ese sí es su pedido.
5. **El reloj se dice, no manda.** El expediente trae «listo en ≤ …»; no se salta ninguna parada del usuario ni se
   cambia el formato por la prisa (decisión del usuario). Dilo al empezar y en cada parada: cuánto queda.
6. **La tendencia se marca sola** cuando `memoria.py` registra la entrega (`trending.ligar_pieza`: por la sesión del
   expediente o, si no hubo, por tema), con su hora de entrega; `python3 scripts/trending.py calibrar` y `tiempos` lo
   leen. En `sin-voz`, `smoke` y `fixture` no se marca nada. Si el video se abandona: `python3 scripts/trending.py
   marcar <id> --estado propuesta` (le quita «en producción»).
