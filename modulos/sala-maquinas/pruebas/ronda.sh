#!/usr/bin/env bash
# Lo que mide .github/workflows/medir-sala.yml en una máquina con Windows, desde la raíz del repositorio. La nave está en nave/ (la 1.9.1) y
# temporal/nave-1.9.2.tgz trae lo que cambia en la 1.9.2 (cambios/) y las salas 1.3.0 y 1.3.1 (v130/ y v131/). Son tres máquinas iguales, porque no
# todas van igual de deprisa. Mira a quién deja sin procesador la compilación de sombreadores mientras carga la nave 1.9.2.
set -eu
sala=modulos/sala-maquinas three=modulos/sala-maquinas/node_modules/three
mkdir -p medidas rama/modulos
tar xzf temporal/nave-1.9.2.tgz
(cd $sala && sh herramientas/empaquetar.sh ../../rama/modulos/sala-maquinas)
grep -q 'pintarEnsayo' rama/$sala/interfaz.js; test -f cambios/unificada/muestrario.js
nave=nave/web/modulos/nave-unificada
node $sala/pruebas/hilos.mjs "$nave+cambios+rama" --veces 2 --three $three | tee medidas/hilos.txt
for i in 1 2; do node $sala/pruebas/traza.mjs "$nave+cambios+rama" --three $three | tee medidas/traza-$i.txt | cut -c1-300 | head -60; done
