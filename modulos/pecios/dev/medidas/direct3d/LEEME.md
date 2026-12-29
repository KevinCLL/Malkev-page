# Lo que tarda Windows en preparar los sombreadores de un sitio

Chrome en Windows traduce cada sombreador a Direct3D antes de usarlo. En Linux no se nota, pero se puede medir aquí con el compilador de verdad.

1. El equipo de medir vive en `/mnt/project-files/modulos/superficies/pruebas/direct3d/`. Se copia a `/tmp/d3dkit`, se hacen ejecutables los `.sh`, y `bash /tmp/d3dkit/montar.sh` lo prepara en un minuto (antes, `apt-get update`).
2. Con el servidor de pruebas en marcha (`taller.sh`), `node saca.cjs alto ../pecios/trastero.js sitios/telmo.js …` guarda en `/tmp/sh/<sitio>/` los sombreadores finales de cada sitio.
3. `node /tmp/d3dkit/medir.mjs /tmp/sh/*` los compila, y `python3 tabla.py` suma por sitio. `python3 cuales.py 6 trastero corona` dice cuáles pesan más y de quién son.

Cada programa se prepara en un núcleo, así que cuentan dos cosas: el más lento, que no se reparte, y la suma entre los núcleos que haya.
