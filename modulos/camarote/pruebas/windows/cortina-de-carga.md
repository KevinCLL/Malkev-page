# Que la barra de la pantalla de carga no se pare, y que diga la verdad

    python3 cortina-de-carga.py <carpeta con unificada/ y modulos/>

Hecho sobre la 1.9.2. Cada texto tiene que estar una sola vez: si falta alguno, se para sin escribir ese fichero. Si en la carpeta
solo está `modulos/`, cambia solo lo suyo, así que vale también para `modulos/intro/` de la carpeta del proyecto. No se puede
pasar dos veces sobre los mismos ficheros.

## Qué cambia

**`unificada/hud.js`, la barra de la pantalla de inicio (`#mk-carga`)**

- Crecía con `width`: Chrome tenía que colocarla, pintarla y subirla en cada fotograma. En un ordenador de cuatro núcleos ese pintado
  espera turno detrás de los sombreadores, y mientras no llega no sale ninguna imagen, aunque la página siga dibujando. Ahora crece con
  `transform`, que lo mueve Chrome por su cuenta, y lleva el mismo brillo que la barra de los viajes.
- Contaba mal. Se ponía en el 50 % al segundo, retrocedía hasta el 27 % y se quedaba cerca del 50 % casi toda la carga, diciendo «Todos
  los sistemas en línea» con las salas aún sin montar. Ahora la nave ocupa un 15 %, montar las salas un 55 % y prepararlas un 30 %, que
  es lo que suelen tardar, y nunca retrocede. Mientras se montan dice «Abriendo las salas…».
- Mientras la nave dibuja cada sala por primera vez (desde el 95 %), va a pasos y sin brillo: moviéndose a la vez, un ordenador sin tarjeta
  gráfica embarcaba un segundo más tarde.
- El ancho se sigue escribiendo en el estilo, aunque ya no se ve, porque `modulos/intro/apertura.js` lee ahí el avance.

**`unificada/capa.js`**: una llamada, `carga.faltan(n)`, para que la barra sepa desde el principio cuántas salas habrá.

**`modulos/intro/carga.js`, la barra de los viajes**: el brillo y el vaivén se movían con `left`; ahora, con `transform`. Se ven igual
y pasan por los mismos sitios.

## Medido

En máquinas Windows de GitHub: cuatro núcleos, sin tarjeta gráfica, Chrome con ventana. Siempre la 1.9.2 con el camarote nuevo y las
recreativas esperando, con y sin este parche.

| Mientras se montan las salas, primera visita (16 trazas) | sin el parche | con él        |
|----------------------------------------------------------|---------------|---------------|
| imágenes por segundo que salen por pantalla              | 8 a 13        | 42 a 49       |
| la espera más larga entre dos imágenes                   | 3,0 a 8,7 s   | 0,1 a 0,5 s   |

| Desde que empieza a montar hasta que se puede embarcar (cuatro máquinas, mediana de cuatro cargas) | sin → con, en segundos |
|----------------|----------------------------------------------------------|
| primera visita | 22,2→22,4 · 21,6→21,9 · 13,1→12,8 · 12,9→13,6 (media +0,2) |
| segunda visita | 9,8→10,9 · 9,5→10,3 · 6,0→6,0 · 6,2→6,4 (media +0,5)       |

Lo más probable es que ese retraso sea lo que cuesta enseñar las imágenes que antes no salían, en un ordenador donde las dibuja el
procesador. Con la barra moviéndose hasta el final era de 0,8 y 0,7 s. No está medido en un ordenador con tarjeta.

## Comprobado

- Con la página parada tres segundos a propósito, antes salían 0 imágenes y ahora 161.
- Primera visita con la cinemática, que espera leyendo esa barra: sin errores. Antes retrocedía en 29 momentos; ahora, en ninguno.
- Si al medir la tarjeta la nave baja de calidad y repite la preparación, el brillo vuelve y la barra no retrocede.
- Con «reducir movimiento» no hay ni brillo ni transición.
- Fotos antes y después, en ordenador y en móvil: en la pantalla de inicio solo cambian la barra y su texto; en la de los viajes, nada
  que se vea.

Las pruebas y las herramientas están en la rama `claude/project-thread-b94bnb`, `modulos/camarote/pruebas/`: `t-cortina.mjs`,
`t-vaiven.mjs`, `t-barra.mjs`, `t-cine.mjs`, `pintado.mjs` y, en `windows/`, `presentados.py` (cada cuánto sale una imagen de verdad).
Contar `requestAnimationFrame` no enseña esta parada: la página seguía a buen ritmo y la pantalla no.
