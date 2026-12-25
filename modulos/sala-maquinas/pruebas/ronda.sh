#!/usr/bin/env bash
# Lo que mide .github/workflows/medir-sala.yml en una máquina con Windows, desde la raíz del repositorio. La nave está en nave/ (la 1.9, con
# la sala 1.2.0) y trozos/ (lo que cambia en la 1.9.1). Son tres máquinas iguales, porque no todas van igual de deprisa. Compara la sala de
# esa nave, la 1.3.0 (anterior/), que se construye en trozos cortos, y la de esta rama, que además no le pide nada a Windows con la página parada.
set -eu
sala=modulos/sala-maquinas three=modulos/sala-maquinas/node_modules/three
mkdir -p medidas v130/modulos rama/modulos
(cd anterior/$sala && sh herramientas/empaquetar.sh ../../../v130/modulos/sala-maquinas)
(cd $sala && sh herramientas/empaquetar.sh ../../rama/modulos/sala-maquinas)
grep -q "VERSION = '1.3.0'" v130/$sala/sala-maquinas.js; ! grep -q 'data:text/javascript' v130/$sala/fuera.js; grep -q 'data:text/javascript' rama/$sala/fuera.js
nave=nave/web/modulos/nave-unificada encima=trozos/carga/trozos
node $sala/pruebas/carga-ab.mjs "$nave+$encima" v130 rama --veces 8 --three $three | tee medidas/reloj.txt
node $sala/pruebas/tareas.mjs $nave --encima $encima --encima rama --hilos --min 40 --de sala-maquinas --hasta sombreadores --linea 200 --three $three | tee medidas/tareas-rama.txt
