# Banco de ideas · /relieve («El mapa de»)

La saga de `/video-3d` en modo relieve (`.claude/commands/relieve.md`, `referencias/flujo-video3d.md` § «Modos pueblo y
relieve»): los 22 departamentos vistos desde arriba en un gradiente, cada uno con su nombre, el que tiene el problema
que se levanta, los 8 de arriba y los 8 de abajo con una razón verificada por lado, y la lista completa en el caption.
Por municipio, el mapa entra a UN departamento en grande (nunca los 340). Antes estaba en el § 8 de `ideas/video-3d.md`.

**Por qué engancha:** cada quien busca su departamento y lo comenta. El mapa no se explica: se encuentra uno en él.

**Gancho:** el país apagado y un departamento que se levanta con su nombre enorme: «[Departamento] es el que más…».

**Lo que pide la saga antes de prometer una idea:**
- Una cifra para **los 22** (o para todos los municipios de uno) de la **misma tabla, edición y año**, ideal en tasa o
  porcentaje y con el valor del país. Un absoluto solo si la voz lo pide; la tasa lleva su denominador INE del mismo año.
- **R5** (antes y ahora) solo si la fuente declara que las dos ediciones se comparan (`comparable_con`).
- **R7**: una razón publicada por lado (geografía, rutas, economía, población, cómo se registra el dato), nunca una
  deducida del mapa.
- **RL9**: una escena de cerca que no sea el mapa (la aldea, la escuela, la cocina, la carretera) que muestre la situación.
- **No entran tal cual:** lo que se publica por área de salud (29 DDRISS), por región (8) o por distribuidora. Tampoco
  una encuesta sin representatividad por departamento. O se agrega por departamento con su `calculo` y su fuente lo
  permite, o la idea se descarta.

Escenas (`scripts/video3d_modos.py`, las elige la forma del dato): **R1** gradiente · **R2** peor que el país · **R3**
uno por uno · **R4** el peor se levanta · **R5** mejoró o empeoró · **R6** un departamento por dentro · **R7** los
extremos y sus razones (siempre).

Las frases son ganchos de trabajo, no guion. **Ninguna está verificada todavía**, salvo las ★, que traen sus 22 cifras
ya verificadas en un hilo o dato entregado (`video3d.py preparar … --desde <carpeta>` las copia y ahorra la
investigación). Las fuentes de las
demás son **pistas**: la investigación confirma que la tabla existe para los 22 y en qué año, y si no, la idea se
descarta.

Convención: `[ ]` pendiente · `[~]` empezada (sesión sin entrega) · `[x]` hecha (con la ruta de la entrega).
★ = cifras ya verificadas (`--desde <carpeta>`) · ⚠ = tema sensible (víctimas, salud mental, niñez): sin morbo, cifras con su
fuente · ⏰ = tiene fecha en la que rinde más (abajo, «Calendario»).

## Estado al 2026-12-18

| Entrega | Escenas | TikTok (vistas a la captura del 2026-12-13) |
|---|---|---|
| `videos3d/2026-12-06-pobreza-por-departamento` | R1, R5 | 282,000 · 531 comentarios · 1,070 compartidos |
| `videos3d/2026-12-06-homicidios-por-departamento` | R3 | 8,747 |
| `videos3d/2026-12-13-analfabetismo-por-departamento` | R1 | 2,190 (el mismo día de publicado) |
| `videos3d/2026-12-15-cobertura-secundaria-por-departamento` | R2 | sin medir |
| `videos3d/2026-12-15-electricidad-por-departamento` | R1, R5 | sin medir |

**Lo que se ve hasta ahora:** son tres videos medidos y no alcanzan para concluir. Pobreza duró 54 s; homicidios y
analfabetismo, 93 s. La pobreza habla de **quién eres según dónde naciste**, y la gente se encontró en el mapa. Los
homicidios hablan de otros. Mientras no haya más mediciones, conviene priorizar lo que toca el bolsillo, la casa y la
vida diaria (§ 2 y § 3) y probar la duración más corta.

---

## 1. Listas con `--desde` ★ (cifras de los 22 ya verificadas)

La investigación ya está hecha; falta solo el eje `razones` (R7). Antes de arrancar, revisar si la cifra es de los 22
departamentos (y no de la Ciudad Capital aparte, ni por DDRISS).

- [ ] **¿En qué departamento hay más hambre?** Población en fase 3 o más del IPC, julio–septiembre 2026 (R2, R4) · ★
  `hilos/2026-09-29-sequia-guatemala-2026` (`ham-c02`, en %) · con El Niño ⏰
- [x] **El mapa de las extorsiones**: denuncias por cada 100,000 en los últimos 12 meses a enero de 2026 (R3, R4) · ★
  `hilos/2026-10-02-violencia-guatemala-decada` (`cri-c06`) · → `videos3d/2026-12-18-extorsiones-por-departamento`
- [x] **Dónde matan más mujeres**: homicidios de mujeres por cada 100,000 mujeres, 2025 (R3) · ★
  `hilos/2026-10-19-crimen-organizado-respuesta-estado` (`vul-c05`) · ⚠ ⏰ 25 nov · → `videos3d/2026-12-18-homicidios-mujeres-por-departamento`
- [ ] **Niñas que son madres**: nacimientos de madres de 10 a 14 años por cada 1,000 niñas de esa edad, 2025 (R4) · ★
  `hilos/2026-10-06-madres-ninas-adolescentes-2026` (`dep-c06`; 10–19 años en 2024 y 2025 para R5: `dep-c04`, `dep-c03`)
  · ⚠ ⏰ 10 may
- [ ] **Desnutrición aguda en 2026**: casos por cada 10,000 niños menores de 5 (R1) y cómo cambió frente a 2025 a la
  misma semana (R5) · ★ `hilos/2026-10-03-desnutricion-aguda-2026` (`dep-c02`, `dep-c04`) · ⚠
- [ ] **¿Dónde dejan la escuela?** Deserción en el ciclo básico, 2025 frente a 2024 (R5) · ★
  `hilos/2026-10-11-matricula-desercion-basico-diversificado` (`dep-c03`, `dep-c07`; diversificado `dep-c04`, `dep-c08`).
  No repite la cobertura de secundaria: aquí se cuenta a quien entró y se fue.
- [ ] **El mapa del logro en matemáticas**: graduandos que alcanzan el logro, 2025 (R1) · ★
  `hilos/2026-10-11-graduandos-lectura-matematica-logro` (`bre-c05`; lectura `bre-c06`) · el dato
  `datos/2026-10-05-graduandos-matematicas-2025` separa la Ciudad Capital: usar el del hilo
- [x] **Carreteras de tierra**: el porcentaje de la red vial de cada departamento que está pavimentada (R1) · ★
  `hilos/2026-10-21-trafico-guatemala-2026` (`via-c06`) · RL9: el camino de terracería en invierno · → `videos3d/2026-12-21-carreteras-pavimentadas-por-departamento`
- [ ] **Dónde se muere más en la carretera**: muertos en hechos de tránsito por cada 100,000, 2025 (R3) · ★
  `hilos/2026-10-21-trafico-guatemala-2026` (`sev-c06` + denominador INE; también por cada 10,000 vehículos, `sev-c07`)
- [ ] **De dónde son los deportados**: retornados de enero a septiembre de 2026 por cada 100,000 habitantes, según el
  departamento donde viven (R3) · ★ `hilos/2026-10-11-remesas-deportaciones-2026` (`ret-c10` + denominador INE)
- [ ] **El mapa del empleo formal**: afiliados que cotizan al IGSS por cada 100 personas en edad de trabajar, 2024 (R1) · ★
  `hilos/2026-10-25-igss-record-afiliados-informalidad` (`afi-c09` + denominador INE)
- [ ] **¿Cuánto le tocó a tu departamento?** El aporte extraordinario a los CODEDE por habitante, 2026 frente a 2025
  (R1, R5) · ★ `hilos/2026-11-17-presupuesto-2027-partidas-sospechosas` (`cod-c06`, `cod-c07`) · ⏰ presupuesto
- [ ] **El precio de la luz según dónde vives** (R1) · ★ `hilos/2026-10-06-tarifa-electrica-brecha-regional` · la tarifa
  es por distribuidora, no por departamento: el mapa pinta qué distribuidora atiende a cada uno (`bre-c11`). Solo si la
  fuente lo permite sin ambigüedad.

## 2. El bolsillo y el trabajo

- [x] Pobreza por departamento y su cambio entre dos ENCOVI (R1, R5) (`videos3d/2026-12-06-pobreza-por-departamento`)
- [ ] **¿Dónde se gana más?** Ingreso o consumo por persona (ENCOVI 2023) (R1, R7)
- [ ] **Hogares que reciben remesas** (R1, R4) · Banguat no las publica por departamento: la pista es la encuesta de
  remesas de la OIM (verificar la edición y si trae los 22)
- [ ] **Recaudación de la SAT por habitante**: cuánto paga en impuestos cada departamento (R1) · pista: estadísticas
  de la SAT por departamento
- [ ] **Agencias bancarias por cada 10,000 adultos**: dónde no hay un banco cerca (R1, R6) · pista: SIB · RL9: la fila
  en el único banco del pueblo
- [ ] **Vehículos por cada 1,000 habitantes** (R1) y **dónde hay más motos que carros** (R4) · pista: parque vehicular
  de la SAT (★ parcial en `datos/2026-10-06-motos-nuevas-guatemala-2025`: solo 16 departamentos, no alcanza)
- [ ] **El salario de los que cotizan**: salario promedio declarado al IGSS por departamento (R1) · pista: IGSS
- [ ] **El impuesto de tu casa**: IUSI cobrado por habitante (R6 en el departamento de Guatemala: los 17 municipios) ·
  pista: MINFIN, Portal de Gobiernos Locales
- [ ] **¿Dónde se siembra el maíz que comes?** Superficie de maíz por departamento (R1) · pista: Encuesta Nacional
  Agropecuaria (INE) · RL9: la milpa

## 3. La casa y los servicios (Censo 2018; casi todos con R5 frente al Censo 2002)

- [ ] **Cocinar con leña**: hogares que cocinan con leña (R1, R5) · RL9: la cocina de humo · el mismo dato por municipio
  en Totonicapán o Sololá (R6)
- [ ] **Piso de tierra** (R1, R5)
- [ ] **Hogares sin agua entubada** (R1, y por municipio en el peor: R6)
- [ ] **Sin inodoro ni drenaje** (R2)
- [ ] **Hogares con internet** (R1, R5): el Censo 2002 no lo midió, así que R5 solo si hay otra fuente comparable
- [ ] **Una computadora en casa** (R2)
- [ ] **Hacinamiento**: hogares con más de tres personas por cuarto (R1) · verificar la definición del INE
- [x] Hogares con electricidad (R1, R5) (`videos3d/2026-12-15-electricidad-por-departamento`)

## 4. Salud

- [ ] **Desnutrición crónica** en niños menores de 5 (R2; R5 entre dos ENSMI comparables) · ⚠
- [ ] **El censo de talla escolar**: niños de primer grado con retardo en talla, por municipio, dentro de Totonicapán o
  Huehuetenango (R6) · pista: Censo Nacional de Talla en Escolares (MINEDUC/SESAN) · ⚠
- [ ] **¿Quién te recibió al nacer?** Partos atendidos por comadrona frente a médico (R1, R4) · pista: estadísticas
  vitales del INE · RL9: la casa de la comadrona
- [ ] **Mortalidad materna**: razón por cada 100,000 nacidos vivos (R3) · pista: MSPAS · ⚠
- [ ] **Muertes por diabetes** por cada 100,000 (R1) · pista: defunciones del INE por causa
- [ ] **Médicos por habitante** (R3) · el MSPAS publica por DDRISS: solo si hay una fuente por departamento
- [ ] **Suicidios por cada 100,000** (R3) · pista: INACIF · ⚠ en el cierre, una línea de ayuda y ningún método
- [ ] **Casos de dengue de 2026** (R3) · ★ `hilos/2026-10-06-dengue-2026-caida-serotipos`, pero es por DDRISS (29 áreas):
  hay que agregar por departamento y que la fuente lo permita · ⏰ lluvias

## 5. La escuela

- [ ] **Años de escuela**: escolaridad promedio de los adultos (Censo 2018) (R1, R5)
- [ ] **Universitarios**: personas de 25 años o más con algún año de universidad (Censo 2018) (R4)
- [ ] **Alumnos por maestro** en primaria pública (R1) · pista: anuario estadístico del MINEDUC · ⏰ 25 jun
- [ ] **Analfabetismo por municipio** dentro de Quiché, Alta Verapaz o Huehuetenango (R6) · Conalfa · ⏰ 8 sep
- [x] Analfabetismo por departamento (R1) (`videos3d/2026-12-13-analfabetismo-por-departamento`)
- [x] Cobertura de secundaria (R2) (`videos3d/2026-12-15-cobertura-secundaria-por-departamento`)

## 6. La gente

- [ ] **Personas por kilómetro cuadrado** (R1): el contraste del departamento de Guatemala y Petén
- [ ] **¿Qué departamento creció más?** Población 2002 frente a 2018 (R5)
- [ ] **El más joven y el más viejo**: edad mediana (R4)
- [ ] **Hablantes de un idioma maya** (R1) y **los idiomas de Huehuetenango, municipio por municipio** (R6) · Censo 2018
- [ ] **Los que viven lejos de donde nacieron**: personas nacidas en otro departamento (R3) · Censo 2018
- [ ] **Hijos por mujer**: promedio de hijos nacidos vivos por mujer (Censo 2018) (R1)
- [ ] **Hogares que encabeza una mujer** (R1) · Censo 2018
- [ ] **Personas con alguna discapacidad** (R1) · Censo 2018
- [ ] **Divorcios por cada 100 matrimonios** (R1) · pista: estadísticas vitales del INE
- [ ] **Uniones antes de los 18** (R4) · pista: el Censo 2018 o la ENSMI · ⚠

## 7. La seguridad

- [x] Homicidios por cada 100,000 (R3) (`videos3d/2026-12-06-homicidios-por-departamento`)
- [ ] **Homicidios, diez años después**: 2015 frente a 2025 (R5) · pista: la serie de `hilos/2026-10-02-violencia-guatemala-decada`
- [ ] **Robo de vehículos** por cada 10,000 vehículos (R3) · pista: PNC + parque de la SAT
- [ ] **Armas registradas** por cada 1,000 habitantes (R1) · pista: DIGECAM
- [ ] **Denuncias por violencia contra la mujer** por cada 100,000 mujeres (R3) · pista: MP · ⚠ ⏰ 25 nov
- [ ] **Homicidios por municipio dentro de Escuintla** (R6) · pista: PNC o INACIF por municipio

## 8. El territorio, el clima y el riesgo

- [ ] **¿Cuánto bosque queda?** Cobertura forestal (R1) y su pérdida entre dos mapas (R5) · pista: INAB, CONAP, UVG
- [ ] **Áreas protegidas**: la parte de cada departamento que es área protegida (R1) · pista: CONAP (SIGAP)
- [ ] **Hectáreas quemadas** en la temporada de incendios (R3) · pista: SIPECIF/CONRED · ⏰ feb–may
- [ ] **Lluvia de un año** (R1) · INSIVUMEH mide por estación, no por departamento: solo si hay una capa oficial que se
  pueda agregar
- [ ] **Eventos de la temporada de lluvias**: deslizamientos e inundaciones registrados por CONRED (R3) · ⏰ may–oct
- [ ] **Municipios en alerta roja por la sequía de 2026**, dentro del departamento más golpeado (R6) · ⏰ El Niño

## 9. El voto y el Estado

- [ ] **Participación en 2023** y votos nulos y blancos (R2) · TSE · ⏰ campaña 2027
- [ ] **El voto de 2023**: el partido que ganó en cada departamento (R1) · TSE · ⏰ campaña 2027
- [ ] **¿Cuántos votos cuesta un diputado?** Empadronados por cada diputado distrital (R1, R4): un distrito pide muchos
  más que otro · TSE · ⏰ campaña 2027
- [ ] **Empadronados para 2027** frente a los mayores de 18 (R2) · TSE + INE · ⏰ cierre del padrón
- [ ] **Alcaldesas**: municipios con alcaldesa electa en 2023 (R1, si hay suficientes para un gradiente; si no, R3)
- [ ] **Participación por municipio** dentro del departamento de Guatemala (R6) · TSE

## 10. Por dentro de un departamento (R6)

Por municipio, el mapa entra a UN departamento en grande. Conviene el departamento que fue extremo en una entrega:
quien lo vio arriba quiere saber dónde, dentro.

- [ ] Analfabetismo por municipio en Quiché (§ 5)
- [ ] Agua entubada por municipio en Alta Verapaz (§ 3)
- [ ] Leña por municipio en Totonicapán (§ 3)
- [ ] Retardo en talla por municipio en Huehuetenango (§ 4)
- [ ] Idiomas por municipio en Huehuetenango (§ 6)
- [ ] Homicidios por municipio en Escuintla (§ 7)
- [ ] IUSI por habitante en los 17 municipios del departamento de Guatemala (§ 2)
- [ ] Pobreza por municipio dentro de Huehuetenango · la ENCOVI no llega a municipio: solo con un mapa de pobreza
  oficial por municipio y su año

## 11. Pares para la misma semana

La prioridad es publicar dos `/relieve` a la semana. Un par hace que el segundo mapa le conteste al primero.
Cada video se entiende solo; el segundo no se anuncia en el primero.

- **El hambre y el campo:** fase 3 del IPC (§ 1) · superficie de maíz (§ 2)
- **La casa:** leña (§ 3) · piso de tierra (§ 3)
- **Nacer:** comadrona frente a médico (§ 4) · niñas madres (§ 1)
- **La escuela que se deja:** deserción en el básico (§ 1) · años de escuela (§ 5)
- **La calle:** extorsiones (§ 1) · robo de vehículos (§ 7)
- **El dinero que llega:** remesas (§ 2) · deportados (§ 1)
- **La carretera:** red pavimentada (§ 1) · muertos en tránsito (§ 1)

## 12. Calendario ⏰

| Cuándo | Qué mapa |
|---|---|
| feb–may (época seca) | hectáreas quemadas |
| 22 de marzo (Día Mundial del Agua) | agua entubada · agua por municipio |
| 10 de mayo (Día de la Madre) | niñas madres · partos con comadrona |
| may–oct (lluvias) | eventos de CONRED · dengue |
| 25 de junio (Día del Maestro) | alumnos por maestro |
| 8 de septiembre (Día de la Alfabetización) | analfabetismo por municipio |
| 16 de octubre (Día Mundial de la Alimentación) | fase 3 del IPC · desnutrición crónica |
| 25 de noviembre (eliminación de la violencia contra la mujer) | homicidios de mujeres · denuncias |
| discusión del presupuesto (oct–nov) | aporte a los CODEDE |
| campaña 2027 | participación · el voto de 2023 · votos por diputado · padrón |

---

## Cómo usar este banco

1. Con una idea ★: `/relieve <tema>` y, en el paso 2 del comando, `preparar … --desde <carpeta de la pieza>`: las cifras
   llegan verificadas y solo falta el eje `razones`.
2. Sin ★: `/relieve <tema>`; la investigación confirma la tabla de los 22. Si no existe, marcar la idea con `~~tachada~~`
   y una línea con el porqué, para que no se vuelva a intentar.
3. `/relieve` sin tema lanza su explorador (paso 1 del comando); lo que proponga y no esté aquí se agrega a su sección.
4. Marcar la idea con `[x]` y la ruta de la entrega (`videos3d/<fecha>-<slug>`); `[~]` mientras la sesión no entrega.
5. Antes de agregar una idea, buscar si ya hay una que responda lo mismo (el mismo indicador con otro nombre) y fundirlas.
