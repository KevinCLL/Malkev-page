#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida (la 1.9.4) y $2, la parte que toca: cada una va en su máquina.
#
#   carga/195      la 1.9.5 tal como se cerró (7eb73b9). Es con lo que se compara.
#   carga/todo     lo de este hilo, junto, para la 1.9.6; va encima de carga/195. Las letras de la web se piden al abrir la página; las paredes, nada más
#                  nacer la nave y con un tercio menos de trabajo; con más de cuatro núcleos, los lienzos 2D los pinta otro hilo; y en cuanto están los
#                  sombreadores se pregunta por las variables de todos.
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
  arranque-*) medir --caso "base=$base?intro=0" --caso "todo=$todo?intro=0" --veces 4 --visitas 2 ;;
  viajes) medir --caso "base=$base?intro=0" --caso "todo=$todo?intro=0" --veces 1 --visitas 1 --viajes universo,vuelo,museo,sistema,orbitas,atlas,paseo,superficie ;;
  intro) medir --caso "base=$base?intro=1" --caso "todo=$todo?intro=1" --veces 3 --visitas 2 ;;
esac
