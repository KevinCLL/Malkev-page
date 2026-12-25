#!/bin/bash
# lo de dentro de la nave que no está en lote-n, y lo suelto que faltaba, dos a la vez.   lote-d.sh <nave> → logs en $S/logs/d-*.log
S=/tmp/claude-0/-home-user/7c7aa494-2287-57f4-9c60-65f56fc7648b/scratchpad; cd $S/prueba; NAVE=${1:?falta la nave}; export S NAVE; mkdir -p $S/logs
una() { local n=$1; shift; local t0=$SECONDS; timeout 900 node "$@" > $S/logs/d-$n.log 2>&1; echo "$n · salida $? · $((SECONDS - t0)) s · $(tail -1 $S/logs/d-$n.log | cut -c1-200)"; }
export -f una
printf '%s\n' "n6-ultra n6.mjs ultra $NAVE" "n7 n7.mjs alto $NAVE" "n10 n10-cortes.mjs $NAVE" "n5 n5.mjs alto $S/hdr/prog-191 $NAVE" "programas t-programas.mjs $NAVE alto" \
  "a t-a.mjs" "hilo-alta t-hilo.mjs alta $S/camarote normal,dormida,antes,antes-otra,csp,cierre,cambio" "demo-pc t-demo.mjs pc dm" "demo-movil t-demo.mjs movil dmm" "tiempos t-tiempos.mjs $S/camarote alta" "perfil-siesta t-perfil-siesta.mjs $S/camarote alta" "perfil t-perfil.mjs alta" | xargs -P 2 -L 1 bash -c 'una "$@"' _
