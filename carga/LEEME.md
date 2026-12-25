# Medir la carga de la nave

Compara la nave construida tal cual con la misma nave y unos ficheros cambiados por encima, sin construir otra: mismos pasos, misma
máquina y perfil del navegador vacío cada vez.

    node carga/medir.mjs --nave <carpeta de la nave> --caso antes --caso despues=carga/grab

- `servidor.mjs`: sirve la nave con el parche por encima, como la sirve la web.
- `sonda.js`: se mete en la página y cronometra lo que la hace esperar a la tarjeta gráfica.
- `tareas.mjs`: con `medir.mjs --perfil 100`, qué código hay detrás de cada tarea de la carga que pase de 100 ms seguidos.
- `guardado.mjs`: cuántos sombreadores compilados tiene guardados Chrome en un perfil.
- `sombreadores.mjs`: compila los sombreadores de la nave sin la nave (la lista es `sombreadores-ultra.json`). Dice cuánto cuesta cada
  uno, si dos hilos se los reparten y cuántos guarda Chrome para la próxima visita.
- `encima.sh`: saca de una construcción solo los ficheros que no son iguales en otra, para compararlas sin subir las dos.
- `ronda.sh`: lo que mide `.github/workflows/medir-carga.yml` en una máquina Windows de GitHub cada vez que esto cambia.

- `doble.mjs`: ¿pinta el hilo de la grabadora lo mismo que la página? Compara punto por punto todos los lienzos de la carga y guarda fotos ampliadas de
  los que más cambian.

Lo que se está probando, cada cosa en una carpeta que se pone por encima de la nave (`--caso nombre=una+otra`; manda la última):

- `grab/`, sobre la 1.9.2: lo que los módulos dibujan en lienzos 2D mientras se carga se apunta y lo pinta otro hilo (`unificada/grabadora.js` y
  `pintor.js`). A la página le vuelven los píxeles tal como los quiere la tarjeta. También guarda de una visita a otra lo que mide cada texto. Solo se
  abre con más de cuatro núcleos; con `?grabadora=1` se abre siempre y con `?grabadora=0`, nunca:
  `--caso "sin=carga/grab?intro=0&grabadora=0" --caso "con=carga/grab?intro=0&grabadora=1"`. La terminal del camarote, además, deja de dibujarse
  cuando nadie la ve.

Lo que ya va en la nave, y lo que no acortaba la carga, se ha borrado de aquí: está en la historia de esta rama hasta 9e2181b.

Las visitas se abren con `?intro=0`, sin la cinemática. La primera visita de verdad la lleva: con `--caso "nombre=una+otra?intro=1"` se prepara, y la
tabla dice en «con cinemática» cuándo están listas las dos.

Con `--viajes universo,vuelo,museo,sistema,orbitas,atlas,paseo,superficie` entra además en cada uno y vuelve; un viaje se da por abierto cuando la
imagen vuelve del fundido. En un ordenador sin tarjeta gráfica, dibujar tapa todo lo demás: con `--punto` se dibuja recortado a un píxel, así que
cada sombreador se estrena de verdad y casi no cuesta, y con `--mudo` no se dibuja nada. `node carga/resumen.mjs medidas-carga/tabla.json` da la
mediana de cada caso.

En Linux el navegador trae apagada la compilación en paralelo, y sin ella la nave no pregunta por los sombreadores. `medir.mjs` la
enciende con `--enable-angle-features=enableParallelCompileAndLink`.
