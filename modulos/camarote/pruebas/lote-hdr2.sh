#!/bin/bash
# píxeles rotos con la versión de ahora: cuatro pasadas, dos a la vez.   lote-hdr2.sh
S=/tmp/claude-0/-home-user/7c7aa494-2287-57f4-9c60-65f56fc7648b/scratchpad; cd $S/prueba
una() { local n=$1; shift; local t0=$SECONDS; timeout 1500 node t-hdr.mjs "$@" > $S/hdr/v19-$n.log 2>&1; echo "$n · salida $? · $((SECONDS - t0)) s · $(tail -n 1 $S/hdr/v19-$n.log | cut -c1-200)"; }
export -f una; export S
printf '%s\n' "alta alta 480 270" "media media 480 270" "alta-win alta 481 271 windows" "media-impar media 481 271" | xargs -P 2 -L 1 bash -c 'una "$@"' _
