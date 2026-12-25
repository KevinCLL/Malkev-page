#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida (la 1.9.4) y $2, la parte que toca: cada una va en su máquina.
#
#   carga/195      la 1.9.5 tal como se cerró (17ecfc0). Es con lo que se compara.
#   carga/audio    la 1.9.5 con una línea más en previo.js: al abrir la página se pregunta qué altavoces hay, y así Chrome arranca su proceso de sonido
#                  antes de que haya sombreadores en cola. Si no, el primer AudioContext, que ahora se crea en la carga, deja la página parada esperándolo.
#   carga/todo     lo de este hilo, junto, para la 1.9.6, con esa línea; va encima de carga/195. Las letras de la web se piden al abrir la página; las
#                  paredes, nada más nacer la nave y con un tercio menos de trabajo; con más de cuatro núcleos, los lienzos 2D los pinta otro hilo; y en
#                  cuanto están los sombreadores se pregunta por las variables de todos.
#   carga/gemelos  encima de carga/todo: los sombreadores de la nave van escritos con ella y se piden en cuanto existe su lienzo. Se queda fuera, porque
#                  no adelanta la carga: con cuatro núcleos tarda un segundo más que sin ellos, y con veinte sale igual.
#
# Con intro=1 va además la cinemática, que es la primera visita de verdad.
# Se dibuja todo, pero recortado a un píxel (--punto): pintar la nave por software tapa lo que se quiere ver. Los sombreadores se compilan con el
# Direct3D de verdad. arranque-1 y arranque-2 son dos máquinas iguales: no todas van igual de deprisa, y una sola no basta para fiarse.
set -eu
base=carga/195
todo=$base+carga/todo
con="--angle d3d11-warp --nivel ultra --punto"
nave=$1
medir() { node carga/medir.mjs --nave "$nave" $con "$@"; }
case "$2" in
  arranque-*) medir --caso "base=$base?intro=0" --caso "audio=$base+carga/audio?intro=0" --caso "todo=$todo?intro=0" --veces 3 --visitas 2 ;;
  intro) medir --caso "base=$base?intro=1" --caso "todo=$todo?intro=1" --veces 3 --visitas 2 ;;
esac
