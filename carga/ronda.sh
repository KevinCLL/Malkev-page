#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida (la 1.9.4) y $2, la parte que toca: cada una va en su máquina.
#
#   carga/195      la 1.9.5 tal como se cerró (7eb73b9). Es con lo que se compara.
#   carga/todo     lo de este hilo, junto, para la 1.9.6; va encima de carga/195. Las letras de la web se piden al abrir la página; las paredes, nada más
#                  nacer la nave y con un tercio menos de trabajo; con más de cuatro núcleos, los lienzos 2D los pinta otro hilo; y en cuanto están los
#                  sombreadores se pregunta por las variables de todos.
#   carga/cola     prueba, encima de carga/todo: en la primera visita los sombreadores no se compilan mientras se montan las salas, porque ocupan todos
#                  los núcleos y la página va a menos de la mitad. ?cola=final los suelta todos al acabar los módulos, los más largos primero; ?cola=k2
#                  adelanta los dos más largos; ?cola=mira3 los deja salir de tres en tres, vigilándolos (así Chrome no los guarda bien: es para ver cuánto da).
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
cola=$todo+carga/cola
case "$2" in
  arranque-*) medir --caso "todo=$todo?intro=0" --caso "final=$cola?intro=0&cola=final" --caso "k2=$cola?intro=0&cola=k2" --caso "mira3=$cola?intro=0&cola=mira3" --veces 3 --visitas 2 ;;
  intro) medir --caso "todo=$todo?intro=1" --caso "final=$cola?intro=1&cola=final" --caso "k2=$cola?intro=1&cola=k2" --veces 2 --visitas 2 ;;
esac
