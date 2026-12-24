#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida.
#
# Los viajes, con y sin el parche. Sin dibujar (--mudo): esta máquina no tiene tarjeta gráfica, y pintar la nave por software tapa lo que
# se quiere ver. Los sombreadores sí se compilan, con el Direct3D de verdad.
set -eu
node carga/medir.mjs --nave "$1" --angle d3d11-warp --mudo --nivel ultra --veces 2 --visitas 2 \
  --caso antes --caso despues=carga/parche --viajes universo,vuelo,museo,sistema,orbitas,atlas,paseo,superficie
