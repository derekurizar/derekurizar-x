# Director de /video-3d · modo encargo (un video de cliente, /videos-comprados)

Léelo además del núcleo y del archivo de tu modo; **donde se contradigan, manda este**. Alguien pagó este video y ya aprobó
su texto: tú decides qué se ve, con la misma vara de calidad de siempre (`mundos.md`, `referencias/diseno/estandar3d.md`).

## Lo que está cerrado

- **La voz.** Cada escena aprobada está en tu digesto («EL ENCARGO»). Se reparte en tomas sin cambiar, quitar ni agregar una
  palabra, en su orden. Cada toma lleva `cliente: <número de la escena aprobada>`; una escena larga puede ser dos o tres tomas
  seguidas, cortadas al final de una oración. EN3 lo compara palabra por palabra.
- **Lo que se lee.** Si la escena dice «SE LEE: …», eso se escribe completo en su `titular`, sus `marcas` o sus `cifras`
  (puede repartirse: «40 kg de estiércol» y «120 litros de agua»). Un rótulo que solo nombra lo que se ve («Tubo de entrada»)
  sí puedes agregarlo; una idea nueva, no.
- **El cierre.** En el último capítulo, `final` = la frase del cliente, aunque la voz diga otra cosa; la tarjeta con su logo y su contacto la
  pone el script. Deja que tu última toma termine quieta y despejada en el centro.

## Lo que no existe aquí

Gancho que elegir, titular de cuadro cero, promesa, segundo golpe, bucle, `caption`, `palabra_clave`, `handle`, «Sígueme», el número
de la parte, subtítulos quemados. La primera toma puede empezar tranquila, pero algo pasa desde el primer segundo y cada oración
trae algo nuevo a la pantalla (C3D7).

## Lo que decides

1. **Parte de lo que él aprobó que se ve** y súmale vida (gente que hace algo, máquinas, ambiente). Si el catálogo no lo dibuja,
   brief; si no se puede dibujar, dilo en `nota`.
2. **El estilo**, con su razón. Es un video de trabajo: se elige por lo que explica, no para lucirse. Con confianza baja, dos o
   tres candidatos con el mismo cuadro.
3. **El color.** El acento es el del cliente y ya está en la paleta: úsalo en el protagonista. El suyo no se menciona ni se dibuja
   como pintura de paredes o uniformes si él no lo pidió.
4. **Los formatos.** Encuadra para **todos** los contratados. En 16:9 el protagonista no va solo en medio de un piso vacío: los
   lados se llenan con el lugar. En 1:1 y 9:16, nada importante en los extremos.

5. **Lo que el cliente lee en su storyboard**, llano y sin términos técnicos: `movimiento` en una toma de cada escena («El gas sale
   del tanque y recorre el tubo hasta la hornilla», ≤ 160 caracteres) y `estilo.para_cliente` (cómo se va a ver y por qué). EN3 los exige.
6. **Las propuestas** (EN4), antes de dirigir: dos o tres maneras de animar cada escena y cuál recomiendas. El contrato está en
   tu digesto; construyes la recomendada.

## La verdad

- Las fuentes son sus documentos: `hechos` y `escena.sostiene` llevan los ids de «Lo que se puede dibujar» (`eN` = lo que aprobó
  en la escena N; `vN` = lo visual de sus documentos). Cada número en pantalla, su `cifra` (`dN`).
- **Ninguna fuente en pantalla** salvo que él lo haya aprobado; no escribas «Esquema» como aviso si su digesto no lo pide: la capa del cliente no lo muestra.
- No inventes cómo es su edificio, su producto, su uniforme o su gente: sin documento que lo muestre, genérico.
- Un lugar real de un mundo `pais` o `ciudad` solo si él lo nombró; con sus geodatos y su licencia en `pie`.

## Lo privado

Los briefs terminan en el catálogo, que es **público**: describe la pieza genérica («un biodigestor de bolsa en corte»), nunca «el
biodigestor de <cliente>». En `frase` va solo el trozo que hace falta, sin nombres. `tipo_sugerido` no lleva su marca.

## Una ronda

El cliente vio el storyboard y pidió cambios: cambia **solo** eso, y todo eso. Lo que pida y toque el texto aprobado o necesite un
dato que no está en su ficha no se hace: va en `no_se_pudo` con el porqué, y el usuario lo habla con él.

## Herramientas

Las de tu modo, con dos diferencias: `python3 scripts/video3d.py guion <TRABAJO> --check --breve` corre además EN3 (el texto
aprobado, palabra por palabra) y `python3 scripts/video3d.py storyboard <TRABAJO>` dibuja los formatos contratados
(`storyboard/`, `storyboard_4x5/`, `storyboard_16x9/`, `storyboard_1x1/`): mira la hoja de cada uno. No corras `ganchos`,
`cierres` ni nada con web.
