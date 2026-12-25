#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida (la 1.9.7 de la rama de las pruebas) y $2, la parte que toca: cada una va en su máquina.
#
#   carga/menos    la página trabaja menos mientras carga, y todo sale igual: la caja de cantos redondos de Three y las copias de formas, sin rehacer lo que no
#                  cambia (unificada/formas.js); qué lámpara alumbra cada casilla, mirando solo las que se pueden ver por una puerta (iluminacion/plano.js); y dónde
#                  se tumba la tripulación, recorriendo la escena una vez y no seis (tripulacion/montaje.js).
#   pista          lo mismo, y la línea que le pide a Chrome que compile en otro hilo los ficheros que más se usan al cargar (con-pista.mjs).
#
# Son décimas, y a reloj no se distinguen de lo que cambia una máquina de una vuelta a otra. En arranque-1 y arranque-2 se cuenta el procesador que gasta el hilo
# de la página (trabajo.mjs), con tres visitas: a partir de la tercera, Chrome ya guarda el código compilado. En la otra, los tiempos por fases (medir.mjs).
# Se dibuja todo, pero recortado a un píxel (--punto): pintar la nave por software tapa lo que se quiere ver.
set -eu
con="--angle d3d11-warp --nivel ultra --punto"
nave=$1
head -c 60 "$nave/version.json"; echo
node carga/con-pista.mjs "$nave" carga/menos capa-menos sin
node carga/con-pista.mjs "$nave" carga/menos capa-pista
case "$2" in
  arranque-*) node carga/trabajo.mjs --nave "$nave" $con --caso "a197=" --caso "menos=capa-menos" --caso "pista=capa-pista" --veces 6 --visitas 3 ;;
  intro) node carga/medir.mjs --nave "$nave" $con --caso "a197=?intro=0" --caso "pista=capa-pista?intro=0" --veces 5 --visitas 2 ;;
esac
