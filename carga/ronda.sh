#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida (la 1.9.4) y $2, la parte que toca: cada una va en su máquina.
#
#   carga/luz      la luz común de la sala de máquinas (iluminación 2.6.0): un programa para casi todos los materiales. Va en la próxima versión.
#   carga/gemelos  los sombreadores de la nave van escritos con ella (sacados con la luz común puesta) y se piden en cuanto existe su lienzo. La cola
#                  se mantiene corta y se ajusta a lo deprisa que se vacía. Fuera el muestrario de los lienzos 2D, que paraba la página al abrirla,
#                  y las letras de la web se piden todas al principio: a mitad de la compilación no llegaban y cada sala las esperaba 2,5 s.
#   carga/paredes  las texturas de paredes y suelos se piden nada más nacer la nave, y se hacen con un tercio menos de trabajo.
#
# Con «intro» va además la cinemática, que es la primera visita de verdad.
# Se dibuja todo, pero recortado a un píxel (--punto): pintar la nave por software tapa lo que se quiere ver. Los sombreadores se compilan con el
# Direct3D de verdad. arranque-1 y arranque-2 son dos máquinas iguales: no todas van igual de deprisa, y una sola no basta para fiarse.
set -eu
todo=carga/luz+carga/gemelos+carga/paredes
medir() { node carga/medir.mjs --nave "$nave" --angle d3d11-warp --nivel ultra --punto "$@"; }
nave=$1
case "$2" in
  arranque-*) medir --caso antes --caso "luz=carga/luz?intro=0" --caso "todo=$todo?intro=0" --veces 3 --visitas 2 ;;
  intro) medir --caso "luz=carga/luz?intro=1" --caso "todo=$todo?intro=1" --veces 3 --visitas 2 ;;
  partes) medir --caso "gemelos=carga/luz+carga/gemelos?intro=0" --caso "paredes=carga/luz+carga/paredes?intro=0" --caso "todo=$todo?intro=0" --veces 3 --visitas 2 ;;
esac
