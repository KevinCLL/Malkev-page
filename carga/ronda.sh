#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida (la 1.8) y $2, la parte que toca: cada una va en su máquina.
#
# La 1.9 a medias (carga/nave-1.9, los ficheros que cambian desde la 1.8) contra tres cambios que se suman:
#   casa      Three y las letras salen de la propia nave (malkevnia-unificada/terceros) y el suelo del camarote se pinta sin preguntar a
#             la tarjeta (carga/suelo)
#   precalor  además, los sombreadores se compilan en otro hilo desde que se abre la página (carga/precalor)
# Se dibuja todo, pero recortado a un píxel (--punto): estas máquinas no tienen tarjeta gráfica, y pintar la nave por software tapa lo que
# se quiere ver. Los sombreadores se compilan con el Direct3D de verdad.
#
# «sombreadores» compila los mismos sin la nave: cuánto cuesta cada uno, si dos hilos se los reparten y cuántos guarda Chrome.
set -eu
nueva=carga/nave-1.9 casa=$nueva+carga/suelo+carga/casa
cp -r malkevnia-unificada/terceros carga/casa/
case "$2" in
  arranque) node carga/medir.mjs --nave "$1" --angle d3d11-warp --nivel ultra --punto --textos --caso 1.9=$nueva --caso casa="$casa" --caso precalor="$casa+carga/precalor" --veces 3 --visitas 2 ;;
  sombreadores) node carga/sombreadores.mjs --lista carga/precalor/unificada/horno/sombreadores-ultra.json --angle d3d11-warp --modos todos,uno,hilo,cupo ;;
esac
