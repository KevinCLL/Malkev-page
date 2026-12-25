#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida (la 1.9.4) y $2, la parte que toca: cada una va en su máquina.
#
#   carga/195          la 1.9.5 a falta de cerrarla: la luz común, el sonido montado en la carga y las salas al día. Es con lo que se compara.
#   carga/todo         lo de este hilo, junto, para la 1.9.6; va encima de carga/195. Los sombreadores de la nave van escritos con ella y se piden en
#                      cuanto existe su lienzo; las letras de la web, al abrir la página; las paredes, nada más nacer la nave y con un tercio menos de
#                      trabajo; y con más de cuatro núcleos, los lienzos 2D los pinta otro hilo. En cuanto están los sombreadores se pregunta por las
#                      variables de todos. Para quitar cosas: gemelos=0 y grabadora=0; gemelos=todos los pide de golpe.
#   carga/sin-conocer  como carga/todo, pero preguntando por cada sombreador al dibujar con él, como hasta ahora.
#
# Con intro=1 va además la cinemática, que es la primera visita de verdad.
# Se dibuja todo, pero recortado a un píxel (--punto): pintar la nave por software tapa lo que se quiere ver. Los sombreadores se compilan con el
# Direct3D de verdad. arranque-1 y arranque-2 son dos máquinas iguales: no todas van igual de deprisa, y una sola no basta para fiarse.
set -eu
base=carga/195
todo=$base+carga/todo
con="--angle d3d11-warp --nivel ultra --punto"
nave=$1
medir() { node carga/medir.mjs --nave "$nave" $con "$@"; }
trazar() { node carga/traza.mjs --nave "$nave" $con "$@"; }
case "$2" in
  arranque-*) medir --caso "base=$base?intro=0" --caso "sin=$todo?intro=0&gemelos=0" --caso "todo=$todo?intro=0" --caso "uno=$todo+carga/sin-conocer?intro=0" --veces 3 --visitas 2 ;;
  intro) medir --caso "base=$base?intro=1" --caso "todo=$todo?intro=1" --veces 3 --visitas 2 ;;
  # la primera vez que se abre Chrome en una máquina, la página se queda parada unos 3 s montando la nave; con el perfil se ve en qué
  frio-*) medir --perfil 100 --lienzos --caso "sin=$todo?intro=0&gemelos=0" --veces 2 --visitas 2 ;;
  traza) trazar --caso "todo=$todo?intro=0" --caso "sin=$todo?intro=0&gemelos=0" --veces 2 ;;
esac
