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
- `trabajo.mjs`: cuánto trabaja la página hasta que la nave está lista, en milisegundos de procesador. Para cambios pequeños, que a reloj no se ven.
- `uso.mjs`: qué parte del código de cada fichero se usa mientras carga. De ahí sale la lista de `con-pista.mjs`, que hace una capa con esos ficheros
  marcados para que Chrome los compile enteros en otro hilo.
- `en-casa.mjs`: hace una capa con Three o con las letras dentro de la nave, para ver si dejar de pedirlos a otro servidor adelanta o retrasa la carga.
- `formas.mjs`: ¿salen las cajas redondas y las copias de `unificada/formas.js` idénticas a las de Three? Las compara bit a bit.
- `signos.cjs`: qué signos raros (★, −, japonés) dibuja la nave mientras carga, con qué letra y con qué grueso. Son los que tiene que pedir por
  adelantado `unificada/letras.js`.
- `parches-perdidos.py`: qué parches de `construir.py` dejan de encontrar su texto cuando cambia un módulo. La construcción los salta sin avisar.
- `ronda.sh`: lo que mide `.github/workflows/medir-carga.yml` en una máquina Windows de GitHub cada vez que esto cambia.

- `doble.mjs`: ¿pinta el hilo de la grabadora lo mismo que la página? Compara punto por punto todos los lienzos de la carga y guarda fotos ampliadas de
  los que más cambian.

Lo que se está probando, cada cosa en una carpeta que se pone por encima de la nave (`--caso nombre=una+otra`; manda la última):

- `menos/`, sobre la 1.9.7: la página trabaja menos y todo sale igual. Qué es cada cosa, en la cabecera de `ronda.sh`. Lleva además un arreglo: la tripulación
  encuentra dónde tumbarse también en las dos salas que su módulo esconde mientras el capitán está lejos.
- `cola/`, una prueba. En la primera visita los sombreadores no salen todos a la vez mientras se montan las salas, porque ocupan todos los núcleos y la página
  va a menos de la mitad. Con cuatro no gana nada claro; falta verlo con veinte. Los modos, en la cabecera de su `listos.js`.

Lo que ya va en la nave, y lo que no acortaba la carga, se ha borrado de aquí: está en la historia de esta rama hasta 9e2181b; lo de la 1.9.5 y la 1.9.6
(`195/` y `todo/`), hasta 2d5ad73, y los seis sombreadores de la 1.9.7 (`seis/`), hasta 0d2091c. En 4b53eb2
están los gemelos, que eran los sombreadores ya escritos y pedidos en cuanto existe el lienzo de la nave. Ni con cuatro núcleos ni con veinte la
adelantan: el procesador va lleno igual, y pedirlos antes le quita el sitio a la página.

Las visitas se abren con `?intro=0`, sin la cinemática. La primera visita de verdad la lleva: con `--caso "nombre=una+otra?intro=1"` se prepara, y la
tabla dice en «con cinemática» cuándo están listas las dos.

Con `--viajes universo,vuelo,museo,sistema,orbitas,atlas,paseo,superficie` entra además en cada uno y vuelve; un viaje se da por abierto cuando la
imagen vuelve del fundido. En un ordenador sin tarjeta gráfica, dibujar tapa todo lo demás: con `--punto` se dibuja recortado a un píxel, así que
cada sombreador se estrena de verdad y casi no cuesta, y con `--mudo` no se dibuja nada. `node carga/resumen.mjs medidas-carga/tabla.json` da la
mediana de cada caso.

Con `--three <carpeta>` three sale de esa carpeta, sin salir a la red. Lo sirve el mismo servidor: con una ruta de Playwright, Chrome apaga su caché y la
segunda visita vuelve a bajarlo y a compilarlo todo, como si fuera la primera.

En Linux el navegador trae apagada la compilación en paralelo, y sin ella la nave no pregunta por los sombreadores. `medir.mjs` la
enciende con `--enable-angle-features=enableParallelCompileAndLink`.
