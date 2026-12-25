#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida (la 1.9.4) y $2, la parte que toca: cada una va en su máquina.
#
#   carga/195      la 1.9.5 tal como se cerró (a144575). Es con lo que se compara. Monta el sonido durante la carga, en cuanto Chrome dice qué altavoces hay.
#   carga/tarde    la 1.9.5 con un cambio en arranque.js: el sonido no se monta hasta que están todos los sombreadores. El primer AudioContext deja la
#                  página parada mientras la tarjeta compila, y preguntar antes por los altavoces no lo evita: seguían siendo de 3,4 a 3,9 s.
#   carga/todo     lo de este hilo, junto, para la 1.9.6, también con ese cambio; va encima de carga/195. Las letras de la web se piden al abrir la
#                  página; las paredes, nada más nacer la nave y con un tercio menos de trabajo; con más de cuatro núcleos, los lienzos 2D los pinta otro
#                  hilo; y en cuanto están los sombreadores se pregunta por las variables de todos.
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
  arranque-*) medir --caso "base=$base?intro=0" --caso "tarde=$base+carga/tarde?intro=0" --caso "todo=$todo?intro=0" --veces 3 --visitas 2 ;;
  traza) node carga/traza.mjs --nave "$nave" $con --caso "base=$base?intro=0" --veces 2 --salida medidas-carga ;;
  intro) medir --caso "base=$base?intro=1" --caso "todo=$todo?intro=1" --veces 3 --visitas 2 ;;
esac
