# El guion de un video

El cliente aprueba **primero el texto**; el 3D se construye después. Así las rondas de guion no rehacen mundos.

1. **Ficha.** Lanza al `encargo-documentalista` («PROYECTO = <id> · video N»). Cierra con
   `python3 scripts/encargo.py ficha <proyecto> --video N` en 0.
   - Contradicciones y preguntas que bloquean: enséñaselas al usuario **antes** de escribir. Si el cliente contesta pronto, se
     guarda su respuesta como documento y se actualiza la ficha; si no, el guion sigue con el supuesto escrito.
2. **Guion.** Lanza al `encargo-guionista`. Cierra con `python3 scripts/encargo.py guion <proyecto> --video N --check` en 0.
3. **Revisión.** Lanza al `encargo-revisor` («fase guion»). Si bloquea, el guionista aplica **solo** esas faltas y el revisor vuelve
   a leer (≤ 2 vueltas; si sigue, enséñale al usuario las faltas y que decida).
4. Léelo tú entero, de corrido, como lo oiría el público.

En una **ronda**: primero `python3 scripts/comprados.py avanzar <proyecto> --video N --ronda --nota "<la lista del cliente>"` (la nota es lo que
leen el guionista y el revisor), después los pasos 2 y 3.
