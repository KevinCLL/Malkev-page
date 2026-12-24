#!/usr/bin/env bash
# Deja en <destino> los ficheros de <nueva> que no son iguales en <vieja>, para medir una versión de la nave contra otra sin subir las dos.
#   carga/encima.sh <vieja> <nueva> <destino>
set -eu
vieja=$1 nueva=$2 destino=$3
rm -rf "$destino"
(cd "$nueva" && find . -type f) | while read -r f; do
  cmp -s "$vieja/$f" "$nueva/$f" || { mkdir -p "$destino/$(dirname "$f")"; cp "$nueva/$f" "$destino/$f"; }
done
