#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida (la 1.9.2) y $2, la parte que toca: cada una va en su máquina.
#
# La grabadora (carga/grab): lo que se dibuja en lienzos 2D mientras se carga lo pinta otro hilo. «sin» es la misma nave con ella apagada. Estas
# máquinas tienen cuatro núcleos y ninguna tarjeta, así que aquí es donde menos puede ayudar: se mide para saber cuánto estorba, y por eso solo se abre
# sola con más de cuatro. «igual» mira que en Windows también pinte lo mismo que la página, y con «perfil» se ve qué queda en ella.
# Se dibuja todo, pero recortado a un píxel (--punto): pintar la nave por software tapa lo que se quiere ver. Los sombreadores se compilan con el
# Direct3D de verdad. Son dos máquinas iguales (arranque-1 y arranque-2): no todas van igual de deprisa, y una sola no basta para fiarse.
set -eu
medir="node carga/medir.mjs --nave $1 --angle d3d11-warp --nivel ultra --punto"
case "$2" in
  arranque-*) $medir --caso antes --caso "sin=carga/grab?intro=0&grabadora=0" --caso "con=carga/grab?intro=0&grabadora=1" --veces 3 --visitas 3 ;;
  igual) node carga/doble.mjs --nave "$1" --encima carga/grab --angle d3d11-warp; $medir --caso "con=carga/grab?intro=0&grabadora=1" --veces 1 --visitas 2 --perfil 100 --lienzos ;;
esac
