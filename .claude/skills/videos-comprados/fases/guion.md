# El guion de un video

El cliente aprueba **primero el texto**; el 3D se construye después.

1. **Ficha.** Lanza al `encargo-documentalista` («PROYECTO = <id> · video N»). Cierra con
   `python3 scripts/encargo.py ficha <proyecto> --video N` en 0.
   - Contradicciones y preguntas que bloquean: enséñaselas al usuario **antes** de escribir, con la `provisional` de cada cifra.
     El cliente las contesta en el PDF («Por confirmar con usted»); su respuesta se guarda como documento y se anota en la ficha.
2. **Guion.** Lanza al `encargo-guionista`. Cierra con `python3 scripts/encargo.py guion <proyecto> --video N --check` en 0.
3. **Revisión.** Lanza al `encargo-revisor` («fase guion»). Si bloquea, relanza al guionista (su digesto ya trae esas faltas) y
   el revisor vuelve a leer (≤ 2 vueltas; si sigue, decide el usuario). Las `mejora`: `encargo.py revisado … --fase guion` las
   lista; pregunta cuáles entran (AskUserQuestion) y márcalas con `--aplicar N,N`.
4. Léelo tú entero, de corrido, como lo oiría el público.
5. **El PDF.** `python3 scripts/encargo.py guion <proyecto> --video N` arma `guion/guion-vN.pdf`. Mira **todas** las páginas de
   `guion/png/` y enséñaselo al usuario con su mensaje.
6. Cuando el usuario diga que ya lo mandó: `python3 scripts/encargo.py enviado <proyecto> --video N --que guion`.

En una **ronda**: primero `python3 scripts/comprados.py avanzar <proyecto> --video N --ronda --nota "<la lista del cliente>"` (la leen
el guionista y el revisor), después los pasos 2 a 6.

Con el **sí por escrito** y las preguntas contestadas: `comprados.py avanzar <proyecto> --video N --aprobar`. El texto queda
bloqueado por su huella y, si hay otro video, empieza su guion. Reabrirlo es `--volver guion --extra-cobrada`, y solo si el usuario lo decide.
