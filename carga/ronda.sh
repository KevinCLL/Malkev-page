#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida (la 1.8) y $2, la parte que toca: cada una va en su máquina.
#
# La 1.8 contra la 1.9 a medias (carga/nave-1.9, los ficheros que cambian). Se dibuja todo, pero recortado a un píxel (--punto): estas máquinas
# no tienen tarjeta gráfica, y pintar la nave por software tapa lo que se quiere ver. Los sombreadores se compilan con el Direct3D de verdad.
set -eu
medir() { node carga/medir.mjs --nave "$1" --angle d3d11-warp --nivel ultra --caso 1.8 --caso 1.9=carga/nave-1.9 "${@:2}"; }
case "$2" in
  arranque) medir "$1" --punto --veces 3 --visitas 2 ;;
  arranque-mudo) medir "$1" --mudo --veces 3 --visitas 2 ;;
  viajes-1) medir "$1" --punto --veces 2 --visitas 2 --viajes universo,vuelo,museo,sistema ;;
  viajes-2) medir "$1" --punto --veces 2 --visitas 2 --viajes orbitas,atlas,paseo,superficie ;;
esac
