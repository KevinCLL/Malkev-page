#!/bin/bash
# las pruebas del camarote suelto, dos a la vez.   lote-a.sh → logs en $S/logs/a-*.log
S=/tmp/claude-0/-home-user/7c7aa494-2287-57f4-9c60-65f56fc7648b/scratchpad; cd $S/prueba; mkdir -p $S/logs
una() { local n=$1; shift; local t0=$SECONDS; timeout 600 node "$@" > $S/logs/a-$n.log 2>&1; echo "$n · salida $? · $((SECONDS - t0)) s"; }
export -f una; export S
printf '%s\n' "t-a t-a.mjs" "t-b t-b.mjs" "t-b-quieto t-b.mjs quieto" "t-c-baja t-c.mjs baja" "t-c-chica t-c.mjs chica" "t-c-movil t-c.mjs movil" "t-d t-d.mjs" "t-manta t-manta.mjs" "t-dormir t-dormir.mjs" "t-flexo t-flexo.mjs" "t-ojo t-ojo.mjs h19-ojo" "t-alto t-alto.mjs" "t-marco t-marco.mjs" "t-oab t-oab.mjs" "t-raton t-raton.mjs" "t-tela t-tela.mjs h19-tela" "t-tela2 t-tela2.mjs h19-tela2" "t-hilo-media t-hilo.mjs media" "t-hilo-baja t-hilo.mjs baja" "t-letra t-letra-tarde.mjs $S/demo-pub 0 lt-ahora" "t-letra-tarde t-letra-tarde.mjs $S/demo-pub 14000 lt-tarde" | xargs -P 2 -L 1 bash -c 'una "$@"' _
