#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida (la 1.8) y $2, la parte que toca: cada una va en su máquina.
#
# La 1.9 a medias (carga/nave-1.9, los ficheros que cambian desde la 1.8, con el suelo del camarote de carga/suelo) contra la misma con
# carga/guardar: Chrome guarda todos los sombreadores en la primera visita, y no solo los que le da tiempo a apuntar.
# Se dibuja todo, pero recortado a un píxel (--punto): estas máquinas no tienen tarjeta gráfica, y pintar la nave por software tapa lo que
# se quiere ver. Los sombreadores se compilan con el Direct3D de verdad.
#
# Son dos máquinas iguales (arranque-1 y arranque-2): no todas van igual de deprisa, y una sola no basta para fiarse.
# «sombreadores» compila los mismos sin la nave: cuánto cuesta cada uno, si dos hilos se los reparten y cuántos guarda Chrome.
set -eu
nueva=carga/nave-1.9+carga/suelo
case "$2" in
  arranque-*) node carga/medir.mjs --nave "$1" --angle d3d11-warp --nivel ultra --punto --caso 1.9=$nueva --caso guardar=$nueva+carga/guardar --veces 3 --visitas 3 ;;
  sombreadores) node carga/sombreadores.mjs --lista carga/precalor/unificada/horno/sombreadores-ultra.json --angle d3d11-warp --modos todos,uno,hilo,cupo ;;
esac
