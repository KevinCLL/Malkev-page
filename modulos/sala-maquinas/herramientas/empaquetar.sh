#!/bin/sh
# copia solo lo que viaja del módulo a una carpeta: herramientas/empaquetar.sh <destino>
set -e
mkdir -p "$1"
for f in comun acabados fuera simulacion sala-maquinas distribucion luces reactor fluidos paneles maquinaria audio interfaz pantallas detalle montaje; do cp "$f.js" "$1/"; done
