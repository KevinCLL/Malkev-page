#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida y $2, la parte que toca: cada una va en su máquina.
#
# Los gemelos (carga/gemelos): los sombreadores de la nave van escritos con ella y se piden en cuanto existe su lienzo, en vez de esperar a que se
# monte cada sala. Con la cola corta ya no se para la imagen, pero las salas empiezan a montarse a los 12-14 s en vez de a los 4: algo de lo
# que va antes espera a la tarjeta sin parar la página. Esta ronda es para ver qué: la pantalla de carga dice por dónde va el montaje, y la sonda, qué
# letras, imágenes y descargas tardan en contestar.
# Se dibuja todo, pero recortado a un píxel (--punto): pintar la nave por software tapa lo que se quiere ver. Los sombreadores se compilan con el
# Direct3D de verdad.
set -eu
case "$2" in
  espera-1) node carga/medir.mjs --nave "$1" --angle d3d11-warp --nivel ultra --punto --caso antes --caso "gemelos=carga/gemelos?intro=0" --caso "todo=carga/gemelos+carga/paredes?intro=0" --veces 1 --visitas 1 ;;
  espera-2) node carga/medir.mjs --nave "$1" --angle d3d11-warp --nivel ultra --punto --caso "gemelos=carga/gemelos?intro=0" --caso "gemelos-intro=carga/gemelos?intro=1" --caso "antes-intro=?intro=1" --veces 1 --visitas 1 ;;
esac
