#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida (la 1.9.3) y $2, la parte que toca: cada una va en su máquina.
#
# La grabadora (carga/grab): lo que se dibuja en lienzos 2D mientras se carga lo pintan otros hilos, y ahora pueden ser varios. Estas máquinas tienen
# cuatro núcleos y ninguna tarjeta, así que aquí es donde menos puede ayudar: se mide para saber cuánto estorba, y por eso solo se abre sola con más de
# cuatro. «igual» mira que en Windows pinten lo mismo que la página, con un hilo y con tres, y qué hace cada uno.
# Se dibuja todo, pero recortado a un píxel (--punto): pintar la nave por software tapa lo que se quiere ver. Los sombreadores se compilan con el
# Direct3D de verdad. Son dos máquinas iguales (arranque-1 y arranque-2): no todas van igual de deprisa, y una sola no basta para fiarse. De paso se
# guardan los textos de los sombreadores (--textos), para ver si en Windows son los mismos que en Linux.
set -eu
case "$2" in
  arranque-*) node carga/medir.mjs --nave "$1" --angle d3d11-warp --nivel ultra --punto --textos --caso antes --caso "uno=carga/grab?intro=0&grabadora=1&pintores=1" --caso "tres=carga/grab?intro=0&grabadora=1&pintores=3" --veces 3 --visitas 3 ;;
  igual) for n in 1 3; do node carga/doble.mjs --nave "$1" --encima carga/grab --angle d3d11-warp --hilos $n --salida medidas-carga/doble-$n; done; node carga/pintores.mjs --nave "$1" --encima carga/grab --angle d3d11-warp --hilos 1,3 --visitas 2 ;;
esac
