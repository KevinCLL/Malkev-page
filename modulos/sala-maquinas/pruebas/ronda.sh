#!/usr/bin/env bash
# Lo que mide .github/workflows/medir-sala.yml en una máquina con Windows, desde la raíz del repositorio. La nave está en nave/ (la 1.9.1) y
# temporal/nave-1.9.2.tgz trae lo que cambia en la 1.9.2 (cambios/) y las salas 1.3.0 y 1.3.1 (v130/ y v131/). Son tres máquinas iguales, porque no
# todas van igual de deprisa. Compara la carga de la nave 1.9.2 con esas dos salas y con la de esta rama.
set -eu
sala=modulos/sala-maquinas three=modulos/sala-maquinas/node_modules/three
mkdir -p medidas rama/modulos
tar xzf temporal/nave-1.9.2.tgz
(cd $sala && sh herramientas/empaquetar.sh ../../rama/modulos/sala-maquinas)
grep -q "VERSION = '1.3.0'" v130/$sala/sala-maquinas.js; grep -q "VERSION = '1.3.1'" v131/$sala/sala-maquinas.js; grep -q 'pintarEnsayo' rama/$sala/interfaz.js; test -f cambios/unificada/muestrario.js
nave=nave/web/modulos/nave-unificada
node $sala/pruebas/carga-ab.mjs "$nave+cambios+v130" v131 rama --veces 8 --fases 1 --three $three | tee medidas/reloj.txt
node $sala/pruebas/tareas.mjs $nave --encima cambios --encima rama --hilos --min 40 --de sala-maquinas --hasta sombreadores --linea 200 --three $three | tee medidas/tareas-rama.txt
node $sala/pruebas/tareas.mjs $nave --encima cambios --encima v130 --hilos --min 40 --de sala-maquinas --hasta sombreadores --linea 200 --three $three | tee medidas/tareas-v130.txt
