#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida (la 1.9.4) y $2, la parte que toca: cada una va en su máquina.
#
#   carga/luz    la luz común de la sala de máquinas (iluminación 2.6.0): un programa para casi todos los materiales. Va en la próxima versión.
#   carga/todo   lo de este hilo, junto; va encima de carga/luz. Los sombreadores de la nave van escritos con ella y se piden en cuanto existe su
#                lienzo; las letras de la web, al abrir la página; las paredes, nada más nacer la nave y con un tercio menos de trabajo. Fuera el
#                muestrario de los lienzos 2D. Con más de cuatro núcleos, además, los lienzos 2D los pintan otros hilos. Para quitar cosas:
#                gemelos=0 y grabadora=0; gemelos=todos los pide de golpe.
#   carga/gemelos + carga/paredes   lo mismo antes del último arreglo: borraba programas durante la carga. En una traza se vio que borrar uno deja
#                parada a la tarjeta, y con ella la imagen, hasta que lo tiene acabado.
#
# Con intro=1 va además la cinemática, que es la primera visita de verdad.
# Se dibuja todo, pero recortado a un píxel (--punto): pintar la nave por software tapa lo que se quiere ver. Los sombreadores se compilan con el
# Direct3D de verdad. arranque-1 y arranque-2 son dos máquinas iguales: no todas van igual de deprisa, y una sola no basta para fiarse.
set -eu
todo=carga/luz+carga/todo viejo=carga/luz+carga/gemelos+carga/paredes
con="--angle d3d11-warp --nivel ultra --punto"
nave=$1
medir() { node carga/medir.mjs --nave "$nave" $con "$@"; }
trazar() { node carga/traza.mjs --nave "$nave" $con "$@"; }
case "$2" in
  arranque-*) medir --caso "luz=carga/luz?intro=0" --caso "todo=$todo?intro=0" --veces 3 --visitas 2 ;;
  intro) medir --caso "luz=carga/luz?intro=1" --caso "todo=$todo?intro=1" --veces 3 --visitas 2 ;;
  traza-1) trazar --caso "viejo=$viejo?intro=0" --caso "todo=$todo?intro=0" --veces 2 ;;
  traza-2) trazar --caso "viejo=$viejo?intro=1" --caso "todo=$todo?intro=1" --caso "golpe=$todo?intro=0&gemelos=todos" --veces 2 ;;
esac
