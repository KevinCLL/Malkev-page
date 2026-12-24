#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida.
set -eu
node carga/medir.mjs --nave "$1" --angle d3d11-warp --veces 2 --visitas 2 \
  --caso antes --caso despues=carga/parche
