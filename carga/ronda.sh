#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida (la 1.9.3) y $2, la parte que toca: cada una va en su máquina.
#
# Los gemelos (carga/gemelos): los sombreadores de la nave van escritos con ella y se piden todos en cuanto existe su lienzo, en vez de esperar a que
# se monte cada sala. Es para la primera visita. Se mira cuánto tarda, cuántos se aprovechan («dados» de «lista») y si se siguen guardando para la
# siguiente. Con «intro» va además la cinemática, que es la primera visita de verdad.
# Se dibuja todo, pero recortado a un píxel (--punto): pintar la nave por software tapa lo que se quiere ver. Los sombreadores se compilan con el
# Direct3D de verdad. arranque-1 y arranque-2 son dos máquinas iguales: no todas van igual de deprisa, y una sola no basta para fiarse.
set -eu
case "$2" in
  arranque-*) node carga/medir.mjs --nave "$1" --angle d3d11-warp --nivel ultra --punto --caso antes --caso "gemelos=carga/gemelos?intro=0" --veces 4 --visitas 3 ;;
  intro) node carga/medir.mjs --nave "$1" --angle d3d11-warp --nivel ultra --punto --caso "antes=?intro=1" --caso "gemelos=carga/gemelos?intro=1" --veces 4 --visitas 2 ;;
esac
