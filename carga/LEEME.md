# Medir la carga de la nave

Compara la nave construida tal cual con la misma nave y unos ficheros cambiados por encima, sin construir otra: mismos pasos, misma
máquina y perfil del navegador vacío cada vez.

    node carga/medir.mjs --nave <carpeta de la nave> --caso antes --caso despues=carga/trozos

- `servidor.mjs`: sirve la nave con el parche por encima, como la sirve la web.
- `sonda.js`: se mete en la página y cronometra lo que la hace esperar a la tarjeta gráfica.
- `tareas.mjs`: con `medir.mjs --perfil 100`, qué código hay detrás de cada tarea de la carga que pase de 100 ms seguidos.
- `guardado.mjs`: cuántos sombreadores compilados tiene guardados Chrome en un perfil.
- `sombreadores.mjs`: compila los sombreadores de la nave sin la nave (la lista es `sombreadores-ultra.json`). Dice cuánto cuesta cada
  uno, si dos hilos se los reparten y cuántos guarda Chrome para la próxima visita.
- `encima.sh`: saca de una construcción solo los ficheros que no son iguales en otra, para compararlas sin subir las dos.
- `ronda.sh`: lo que mide `.github/workflows/medir-carga.yml` en una máquina Windows de GitHub cada vez que esto cambia.

Lo que se está probando, cada cosa en una carpeta que se pone por encima de la nave (`--caso nombre=una+otra`; manda la última):

- `trozos/`: la carga partida en trozos cortos, sobre la 1.9. La página no se para más de unos milisegundos seguidos mientras se monta la
  nave, y así la web puede cargarla detrás de lo que se esté leyendo. Lo de `modulos/` ya está en la carpeta de los módulos;
  `trozos.patch` es lo que falta, para la fuente de la nave unificada (`git apply --3way carga/trozos.patch` en la rama
  `claude/project-thread-by5xvo`, sobre 3c119ac), más dos `await respiro()` en `integracion.js` y `capa.js`.
- `cpu/`: mientras se carga, los lienzos 2D los pinta el procesador y no la tarjeta, que en Windows está compilando sombreadores y hace esperar
  a cada cartel. Un lienzo que pida su contexto con una opción escrita se queda como lo pida.
- `vivas/`: las pantallas que se repintan sin parar a bordo (recreativas, cine y globos de la tripulación), pidiendo quedarse en la tarjeta.
  Ya está en la carpeta de los módulos.
- `quieta/`: con el telón echado, la nave no dibuja más de cinco fotogramas por segundo.
- `letras/`: las letras y los signos que no están en nuestras fuentes se le piden al ordenador en otro hilo, nada más abrir la página.
- `intro/`: la cinemática que no dibuja nada hasta tener hechos sus sombreadores, se prepara también con la nave dormida y construye La
  Malkevnia por partes. `intro-marca/` es la de la 1.9 con el aviso de que está lista, para compararlas.
- `casa/`: Three y las letras salen de la propia nave, sin pedirlas a otras webs. Es el resultado de `terceros.patch` (le falta
  `terceros/`, que está en `malkevnia-unificada/` de esta rama y hay que copiar al lado).

Lo que ya va en la nave se ha borrado de aquí: está en la historia de esta rama hasta bd92e57.

Las visitas se abren con `?intro=0`, sin la cinemática. La primera visita de verdad la lleva: con `--caso "nombre=una+otra?intro=1"` se prepara, y la
tabla dice en «con cinemática» cuándo están listas las dos.

Con `--viajes universo,vuelo,museo,sistema,orbitas,atlas,paseo,superficie` entra además en cada uno y vuelve; un viaje se da por abierto cuando la
imagen vuelve del fundido. En un ordenador sin tarjeta gráfica, dibujar tapa todo lo demás: con `--punto` se dibuja recortado a un píxel, así que
cada sombreador se estrena de verdad y casi no cuesta, y con `--mudo` no se dibuja nada. `node carga/resumen.mjs medidas-carga/tabla.json` da la
mediana de cada caso.

En Linux el navegador trae apagada la compilación en paralelo, y sin ella la nave no pregunta por los sombreadores. `medir.mjs` la
enciende con `--enable-angle-features=enableParallelCompileAndLink`.
