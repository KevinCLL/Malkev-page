#!/bin/bash
# uno.sh <carpeta> [ps|vs]: mide con el compilador de Direct3D todos los sombreadores de la carpeta (los que saca pruebas/piezas.cjs), del más lento al más rápido
A=$(cd "$(dirname "$0")" && pwd); cd "$1" || exit 1; rm -f *.hlsl *.spv *.log; "$A/conv.sh" . | grep -E '^(glslang|cross)'; n=0
for t in frag vert; do [ "$t" = vert ] && [ "$2" = ps ] && continue; P=ps_5_0; [ $t = vert ] && P=vs_5_0; ls *.$t.hlsl 2>/dev/null | xargs -r -n 12 "$A/fxc.sh" $P; done 2>&1 | grep ' ms ' | sort -rn | head -${N:-40}
