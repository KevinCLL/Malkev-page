#!/bin/bash
# empaquetar.sh <carpeta de salida> [carpeta de módulos]: junta la demo tal y como se publica (página, fotos y los cuatro módulos)
set -e
D="$(cd "$(dirname "$0")" && pwd)"; O="${1:?falta la carpeta de salida}"; M="${2:-/mnt/project-files/modulos}"
mkdir -p "$O/superficies" "$O/planetas-procedurales" "$O/mundos-exoticos" "$O/controles-moviles" "$O/fotos"
cp "$D/index.html" "$O/"; cp "$D"/fotos/*.webp "$O/fotos/"; cp "$D/../superficies.js" "$O/superficies/"
for f in planetas-procedurales/planetas.js mundos-exoticos/mundos-exoticos.js controles-moviles/controles-moviles.js; do cp "$M/$f" "$O/$f"; done
du -sh "$O"; find "$O" -type f | wc -l
