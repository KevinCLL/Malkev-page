#!/bin/bash
# las pruebas dentro de la nave, dos a la vez.   lote-n.sh <nave> [nave para escribir la luz] → logs en $S/logs/n-*.log
S=/tmp/claude-0/-home-user/7c7aa494-2287-57f4-9c60-65f56fc7648b/scratchpad; cd $S/prueba; export NAVE=${1:-$S/n19} S; H=${2:-$S/n19h}; mkdir -p $S/logs
una() { local n=$1; shift; local t0=$SECONDS; timeout 900 node "$@" > $S/logs/n-$n.log 2>&1; echo "$n · salida $? · $((SECONDS - t0)) s · $(grep -A6 '^AVISOS' $S/logs/n-$n.log | tr '\n' ' ' | cut -c1-240)"; }
export -f una
printf '%s\n' "n2 n2.mjs" "n4 n4.mjs" "pc-vistas n3.mjs medio n19-pc pc vistas" "pc-siesta n3.mjs medio n19-pc pc siesta" "mo-vistas n3.mjs medio n19-mo movil vistas" "mo-siesta n3.mjs medio n19-mo movil siesta" "alto-vistas n3.mjs alto n19-al pc vistas" "bajo-vistas n3.mjs bajo n19-ba pc vistas" "horno-alto n8-horno.mjs alto $H" "horno-medio n8-horno.mjs medio $H" "horno-bajo n8-horno.mjs bajo $H" | xargs -P 2 -L 1 bash -c 'una "$@"' _
