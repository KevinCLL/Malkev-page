#!/bin/bash
# píxeles rotos en alta y media a la vez
S=/tmp/claude-0/-home-user/7c7aa494-2287-57f4-9c60-65f56fc7648b/scratchpad; cd $S/prueba
timeout 1200 node t-hdr.mjs alta 480 270 > $S/hdr/t-alta-3.log 2>&1 & timeout 1200 node t-hdr.mjs media 480 270 > $S/hdr/t-media-3.log 2>&1 & wait
for c in alta media; do echo "== $c"; tail -n 4 $S/hdr/t-$c-3.log | cut -c1-300; done
