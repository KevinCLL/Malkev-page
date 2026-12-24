# Medir la carga de la nave

Compara la nave construida tal cual con la misma nave y unos ficheros cambiados por encima, sin construir otra: mismos pasos, misma
máquina y perfil del navegador vacío cada vez.

    node carga/medir.mjs --nave <carpeta de la nave> --caso antes --caso despues=carga/parche

- `viajes.patch`: los cambios para la fuente de la nave unificada (`git apply --3way carga/viajes.patch` en la rama
  `claude/project-thread-by5xvo`, sobre la 1.8).
- `parches.py`: los mismos cambios sobre la nave ya construida; escribe en `parche/` los ficheros que cambian, con la misma ruta que en ella.
- `terceros.patch`: Three y las letras salen de la propia nave, sin pedirlas a otras webs. Es para la misma fuente, sobre la 1.9, y usa la
  carpeta `malkevnia-unificada/terceros/` de esta rama.
- `servidor.mjs`: sirve la nave con el parche por encima, como la sirve la web.
- `sonda.js`: se mete en la página y cronometra lo que la hace esperar a la tarjeta gráfica.
- `guardado.mjs`: cuántos sombreadores compilados tiene guardados Chrome en un perfil.
- `sombreadores.mjs`: compila los sombreadores de la nave sin la nave. Dice cuánto cuesta cada uno, si dos hilos se los reparten y cuántos
  guarda Chrome para la próxima visita.
- `ronda.sh`: lo que mide `.github/workflows/medir-carga.yml` en una máquina Windows de GitHub cada vez que esto cambia.

Lo que se está probando, cada cosa en una carpeta que se pone por encima de la nave (`--caso nombre=una+otra`; manda la última):

- `nave-1.9/`: los ficheros de la 1.9 a medias que no son iguales en la 1.8. Los saca `encima.sh`; se borran cuando la 1.9 esté en la web.
- `suelo/`: el suelo del camarote, pintado sin preguntar nada a la tarjeta gráfica.
- `guardar/`: Chrome guarda en la primera visita todos los sombreadores compilados. Con la extensión `KHR_parallel_shader_compile` pedida
  desde el principio pierde entre un tercio y tres cuartas partes; el porqué está en `guardar/unificada/listos.js`.
- `casa/`: el resultado de `terceros.patch` (le falta `terceros/`, que lo copia `ronda.sh`).
- `precalor/`: los sombreadores se compilan en otro hilo desde que se abre la página, antes de que la nave los pida.

Con `--viajes universo,vuelo,museo,sistema,orbitas,atlas,paseo,superficie` entra además en cada uno y vuelve; un viaje se da por abierto cuando la
imagen vuelve del fundido. En un ordenador sin tarjeta gráfica, dibujar tapa todo lo demás: con `--punto` se dibuja recortado a un píxel, así que
cada sombreador se estrena de verdad y casi no cuesta, y con `--mudo` no se dibuja nada. `node carga/resumen.mjs medidas-carga/tabla.json` da la
mediana de cada caso.

En Linux el navegador trae apagada la compilación en paralelo, y sin ella la nave no pregunta por los sombreadores. `medir.mjs` la
enciende con `--enable-angle-features=enableParallelCompileAndLink`.
