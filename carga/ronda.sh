#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida (la 1.9.3) y $2, la parte que toca: cada una va en su máquina.
#
# Los gemelos (carga/gemelos): los sombreadores de la nave van escritos con ella y se piden en cuanto existe su lienzo, en vez de esperar a que se
# monte cada sala. Pedidos todos de golpe dejaban la imagen parada de 6 a 11 s en estas máquinas, porque lo que Chrome necesita para pintar esperaba
# detrás. Ahora la cola se mantiene corta: se mira si ha desaparecido esa parada y si se sigue embarcando a la misma hora o antes.
# Las paredes (carga/paredes): las texturas de paredes y suelos se piden nada más nacer la nave, y se hacen con un tercio menos de trabajo.
# Con «intro» va además la cinemática, que es la primera visita de verdad.
# Se dibuja todo, pero recortado a un píxel (--punto): pintar la nave por software tapa lo que se quiere ver. Los sombreadores se compilan con el
# Direct3D de verdad. arranque-1 y arranque-2 son dos máquinas iguales: no todas van igual de deprisa, y una sola no basta para fiarse.
set -eu
case "$2" in
  arranque-*) node carga/medir.mjs --nave "$1" --angle d3d11-warp --nivel ultra --punto --caso antes --caso "gemelos=carga/gemelos?intro=0" --caso "todo=carga/gemelos+carga/paredes?intro=0" --veces 4 --visitas 3 ;;
  intro) node carga/medir.mjs --nave "$1" --angle d3d11-warp --nivel ultra --punto --caso "antes=?intro=1" --caso "todo=carga/gemelos+carga/paredes?intro=1" --veces 4 --visitas 2 ;;
esac
