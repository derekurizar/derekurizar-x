# Mejoras al framework: el último punto de cada reporte

Cada corrida termina diciendo qué se trabó: un paso que hubo que hacer a mano, un gate que falló sin razón o dejó
pasar algo, un arreglo del crítico que el gate rechazó, algo lento o frágil. «Ninguna» es una respuesta buena: no
busques una mejora para llenar el punto.

## Qué arreglo pide cada una

El registro ya no guarda «archivo + cambio propuesto», porque esa forma llevaba a añadir una línea a una guía, y las
líneas añadidas no detuvieron ninguna falla que volvía; los gates sí. Por cada cosa que se trabó, recorre esta lista y
quédate con la primera que aplique:

1. **`raiz`** — se puede quitar la causa en el código o en el flujo, y la falla deja de poder ocurrir.
2. **`autoarreglo`** — el código puede corregirlo solo, sin pedírselo a un agente.
3. **`gate`** — un check la habría atrapado antes de gastar voz, render o créditos. Di cuál en `gate`.
4. **`ejemplo`** o **`guia`** — es cuestión de criterio y el código no puede medirlo. Prefiere `ejemplo` (un caso bueno
   y uno malo enseñan más que una regla). La `guia` lleva `criterio`: por qué no se puede medir.
5. **`nada`** — pasó una vez y todavía no hay patrón. Se anota y se cuenta.

Una `guia` solo entra cuando la misma clase ya se vio en otra pieza: `memoria.py` rechaza la primera y te dice que la
registres como `nada`. Entran a la primera las reglas de verdad (`"excepcion": "verdad"`) y lo que pidió el usuario
(`"excepcion": "decision_usuario"`). Las guías tienen techo de palabras (`check_docs.py`, D10): una línea nueva
desplaza a otra.

<ejemplo>
Mal: «Añadir a `historia-guionista.md`: "no repitas la cifra del gancho en la escena 2"» → la cifra repetida se puede
contar: es un `gate` en `historia.py guion --check`.
Bien: `{"tipo_arreglo": "gate", "gate": "historia.py guion --check", "archivo": "scripts/historia.py", …}`
</ejemplo>

## La clase

`clase` nombra la falla en 2–6 palabras con guiones (`voz-estado-chat`, `cifra-repetida-escena2`). Dos mejoras de la
misma falla llevan la misma clase aunque caigan en archivos distintos: así el registro cuenta cuántas piezas la vieron y
avisa cuando una ya arreglada vuelve. Antes de inventar una, busca: `python3 scripts/memoria.py --clases <palabra>`.

## Registrar

```json
{"flujo": "<flujo>", "pieza": "<carpeta de entrega>", "mejoras": [
  {"area": "guion", "tipo_arreglo": "gate", "clase": "cifra-repetida-escena2", "gate": "historia.py guion --check",
   "archivo": "scripts/historia.py", "problema": "qué pasó y cuánto costó", "propuesta": "qué mediría el check"},
  {"area": "voz", "tipo_arreglo": "nada", "clase": "voz-pausa-larga-siglas", "problema": "qué pasó"}
]}
```

`python3 scripts/memoria.py --mejoras <TRABAJO>/mejoras.json`. Lo que ya quedó arreglado en la corrida va con
`"estado": "hecha"`. Ninguna se aplica sin que el usuario lo pida. Con `sin-voz`, `fixture` o `smoke` se listan en el
reporte y no se registran.
