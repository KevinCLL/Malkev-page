#!/bin/bash
# lo que toca la terminal, dentro de la nave, dos a la vez.   lote-r.sh <nave> → logs en $S/logs/r-*.log
S=/tmp/claude-0/-home-user/7c7aa494-2287-57f4-9c60-65f56fc7648b/scratchpad; cd $S/prueba; export NAVE=${1:?falta la nave} S; mkdir -p $S/logs
una() { local n=$1; shift; local t0=$SECONDS; timeout 600 node "$@" > $S/logs/r-$n.log 2>&1; echo "$n · salida $? · $((SECONDS - t0)) s · $(tail -1 $S/logs/r-$n.log | cut -c1-260)"; }
export -f una
printf '%s\n' "n2 n2.mjs" "letra t-letra-tarde.mjs $S/demo-pub 0 lt-ahora" "letra-tarde t-letra-tarde.mjs $S/demo-pub 14000 lt-tarde" "cristal-ultra t-cristal.mjs $NAVE ultra cr-fin-ultra" "cristal-medio t-cristal.mjs $NAVE medio cr-fin-medio" "programas t-programas.mjs $NAVE alto" "demo-pc t-demo.mjs pc dm" "cristal-bajo t-cristal.mjs $NAVE bajo cr-fin-bajo" "demo-movil t-demo.mjs movil dmm" | xargs -P 2 -L 1 bash -c 'una "$@"' _
