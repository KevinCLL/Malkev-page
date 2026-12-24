#!/bin/bash
# Lanza una prueba y apunta cada 3 s la memoria (MB) de los procesos del navegador: gráfica / página.   humo/ram.sh <opciones de visita.cjs>
(while sleep 3; do echo "$(date +%H:%M:%S) $(ps -eo rss,args | grep -v grep | grep 'type=gpu-process' | awk '{printf "%d ", $1/1024}') / $(ps -eo rss,args | grep -v grep | grep 'type=renderer' | awk '{printf "%d ", $1/1024}')"; done > "$(dirname "$0")/ram.txt") & W=$!
node "$(dirname "$0")/visita.cjs" "$@"; kill $W
