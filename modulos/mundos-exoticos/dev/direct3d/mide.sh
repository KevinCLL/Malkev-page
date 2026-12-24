#!/bin/bash
# mide.sh tipo[,tipo…] [semillas] [filas] : lo que tardan en Direct3D los sombreadores de unos pocos tipos. D3D = carpeta del compilador
A=$(cd "$(dirname "$0")" && pwd); T=$(mktemp -d); node "$A/volcar.mjs" "$T" "$1" "${2:-a1,b2,c3,d4,e5,f6}" > /dev/null && node "$A/medir_todo.mjs" "$T" "${3:-12}" | cut -c1-190; rm -rf "$T"
