# Medir la carga de la nave

Compara la nave construida tal cual con la misma nave y unos ficheros cambiados por encima, sin construir otra: mismos pasos, misma
máquina y perfil del navegador vacío cada vez.

    node carga/medir.mjs --nave <carpeta de la nave> --caso antes --caso despues=carga/grab

- `servidor.mjs`: sirve la nave con el parche por encima, como la sirve la web.
- `sonda.js`: se mete en la página y cronometra lo que la hace esperar a la tarjeta gráfica.
- `traza.mjs`: por qué no hay imagen. Graba todo Chrome durante la primera visita y, para cada hueco sin fotogramas, dice qué tarea larga había en cada
  hilo, qué órdenes tenían parada a la tarjeta y cuántos sombreadores se compilaban a la vez. Los casos se escriben como en `medir.mjs`.
- `tareas.mjs`: con `medir.mjs --perfil 100`, qué código hay detrás de cada tarea de la carga que pase de 100 ms seguidos, y en qué módulos se le
  va el tiempo a la página en cada tramo.
- `guardado.mjs`: cuántos sombreadores compilados tiene guardados Chrome en un perfil.
- `sombreadores.mjs`: compila los sombreadores de la nave sin la nave (la lista es `sombreadores-ultra.json`). Dice cuánto cuesta cada
  uno, si dos hilos se los reparten y cuántos guarda Chrome para la próxima visita.
- `encima.sh`: saca de una construcción solo los ficheros que no son iguales en otra, para compararlas sin subir las dos.
- `ronda.sh`: lo que mide `.github/workflows/medir-carga.yml` en una máquina Windows de GitHub cada vez que esto cambia.

- `doble.mjs`: ¿pinta el hilo de la grabadora lo mismo que la página? Compara punto por punto todos los lienzos de la carga y guarda fotos ampliadas de
  los que más cambian.

Lo que se está probando, cada cosa en una carpeta que se pone por encima de la nave (`--caso nombre=una+otra`; manda la última):

- `195/`, sobre la 1.9.4: la 1.9.5 tal como se cerró (17ecfc0), que es con lo que se compara. Lleva la iluminación con un programa común para casi
  todos los materiales, el sonido montado durante la carga, la pantalla del cine en reposo pintada por el procesador y la barra de carga sin nada que
  Chrome tenga que preparar al moverla: esos programas suyos esperaban detrás de los de la nave con la imagen parada. La línea «programas de Chrome
  para pintar» de `traza.mjs` dice si queda alguno. Aquí solo salen con `--ventana`.
- `audio/`, encima de `195/`: una línea en `previo.js` que arranca por detrás el proceso de sonido de Chrome. Sin ella, el primer `AudioContext`, que
  desde la 1.9.5 se crea en la carga, deja la página parada de 1 a 4 s en la primera visita con cuatro núcleos.
- `todo/`, encima de `195/`: lo de este hilo, junto, para la 1.9.6. Lleva también esa línea.
  - `unificada/letras.js`: las letras de la web se piden al abrir la página. A mitad de la compilación no llegaban, y cada sala las esperaba 2,5 s.
  - `unificada/arranque.js` y la iluminación: las paredes y los suelos se piden nada más nacer la nave, y se hacen con un tercio menos de trabajo.
    Y en cuanto están los sombreadores se pregunta por las variables de todos (`conocer`), en vez de uno a uno entre dibujo y dibujo.
  - `unificada/grabadora.js` y `pintor.js`: lo que los módulos dibujan en lienzos 2D mientras se carga se apunta y lo pinta otro hilo. Solo se
    abre con más de cuatro núcleos; con `?grabadora=1` se abre siempre y con `?grabadora=0`, nunca. `&pintores=2` dice cuántos hilos.
- `gemelos/`, encima de las dos: los sombreadores de la nave van escritos con ella y se piden en cuanto existe su lienzo (`gemelos.js` y
  `horno/gemelos.json`). **No acorta la carga, así que no va en la nave.** Con cuatro núcleos tarda un segundo más que sin ellos, y con veinte sale
  igual: el procesador ya va lleno, y pedirlos antes solo le quita el sitio a la página. Con `?gemelos=todos` se piden de golpe.

Lo que ya va en la nave, y lo que no acortaba la carga, se ha borrado de aquí: está en la historia de esta rama hasta 9e2181b.

Las visitas se abren con `?intro=0`, sin la cinemática. La primera visita de verdad la lleva: con `--caso "nombre=una+otra?intro=1"` se prepara, y la
tabla dice en «con cinemática» cuándo están listas las dos.

Con `--viajes universo,vuelo,museo,sistema,orbitas,atlas,paseo,superficie` entra además en cada uno y vuelve; un viaje se da por abierto cuando la
imagen vuelve del fundido. En un ordenador sin tarjeta gráfica, dibujar tapa todo lo demás: con `--punto` se dibuja recortado a un píxel, así que
cada sombreador se estrena de verdad y casi no cuesta, y con `--mudo` no se dibuja nada. `node carga/resumen.mjs medidas-carga/tabla.json` da la
mediana de cada caso.

En Linux el navegador trae apagada la compilación en paralelo, y sin ella la nave no pregunta por los sombreadores. `medir.mjs` la
enciende con `--enable-angle-features=enableParallelCompileAndLink`.
