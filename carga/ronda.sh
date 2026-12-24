#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida (la 1.9) y $2, la parte que toca: cada una va en su máquina.
#
# La 1.9 contra la misma con carga/trozos: el montaje partido en trozos cortos, para que la página no se pare mientras carga.
# Se dibuja todo, pero recortado a un píxel (--punto): estas máquinas no tienen tarjeta gráfica, y pintar la nave por software tapa lo que
# se quiere ver. Los sombreadores se compilan con el Direct3D de verdad.
#
# Son dos máquinas iguales (arranque-1 y arranque-2): no todas van igual de deprisa, y una sola no basta para fiarse.
# «perfil» dice qué código hay detrás de cada tarea larga que queda.
# «sombreadores» compila los mismos sin la nave: cuánto cuesta cada uno, si dos hilos se los reparten y cuántos guarda Chrome.
set -eu
medir="node carga/medir.mjs --nave $1 --angle d3d11-warp --nivel ultra --punto"
case "$2" in
  arranque-*) $medir --caso 1.9 --caso trozos=carga/trozos --veces 3 --visitas 3 ;;
  perfil) $medir --caso trozos=carga/trozos --veces 2 --visitas 2 --perfil 100 ;;
  sombreadores) node carga/sombreadores.mjs --lista carga/sombreadores-ultra.json --angle d3d11-warp --modos todos,uno,hilo,cupo ;;
esac
