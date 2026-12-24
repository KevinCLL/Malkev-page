#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida (la 1.8) y $2, la parte que toca: cada una va en su máquina.
#
# La 1.8 contra la 1.9 a medias (carga/nave-1.9, los ficheros que cambian) y la 1.9 con el suelo del camarote pintado sin preguntar a la
# tarjeta (carga/suelo). Se dibuja todo, pero recortado a un píxel (--punto): estas máquinas no tienen tarjeta gráfica, y pintar la nave
# por software tapa lo que se quiere ver. Los sombreadores se compilan con el Direct3D de verdad.
#
# «memoria» mira qué se guarda Chrome de una visita a otra, sin salir de la nave y entrando en los ocho viajes entre medias.
set -eu
nueva=carga/nave-1.9 viajes=universo,vuelo,museo,sistema,orbitas,atlas,paseo,superficie
medir() { node carga/medir.mjs --nave "$1" --angle d3d11-warp --nivel ultra --punto "${@:2}"; }
case "$2" in
  arranque) medir "$1" --caso 1.8 --caso 1.9=$nueva --caso suelo=$nueva+carga/suelo --veces 3 --visitas 2 ;;
  memoria)
    medir "$1" --caso 1.9=$nueva --veces 2 --visitas 3 --salida medidas-carga/sin-viajes
    medir "$1" --caso 1.9=$nueva --veces 2 --visitas 3 --viajes $viajes --salida medidas-carga/con-viajes ;;
  viajes-1) medir "$1" --caso 1.8 --caso 1.9=$nueva --veces 2 --visitas 2 --viajes universo,vuelo,museo,sistema ;;
  viajes-2) medir "$1" --caso 1.8 --caso 1.9=$nueva --veces 2 --visitas 2 --viajes orbitas,atlas,paseo,superficie ;;
esac
