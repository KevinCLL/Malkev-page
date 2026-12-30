#!/bin/bash
# pasa.sh sitios/telmo.js ../ciudades/coro.js … : desde donde se puede estar, ¿se ve alguna vez el revés de una cara? Sirve la historia él solo.
# Delante: N=48 (vistas por zona), SOLO=proa (una zona), MS=60000, SAL=carpeta de las fotos y los registros, PUERTO=8131
A=$(cd "$(dirname "$0")" && pwd); H=$(cd "$A/../.." && pwd); D=${SAL:-/tmp/reves}; Q=${PUERTO:-8131}; mkdir -p "$D"
node "$H/pruebas/servir.mjs" $Q >/dev/null 2>&1 & S=$!; trap 'kill $S 2>/dev/null' EXIT; sleep 0.7
{ echo "// prepara"; echo "window.N = ${N:-24}; window.MS = ${MS:-40000}; window.SOLO = '${SOLO:-}';"; echo "---"; cat "$A/reveses.js"; } > "$D/guion.js"
pids=(); for s in "$@"; do b=$(basename $s .js); timeout ${TOPE:-170} node "$H/pruebas/foto.cjs" "http://localhost:$Q/modulos/historia/banco.html?limpio=1&prueba=1&calidad=bajo&sitio=$s" "$D/$b-%.png" 640 360 "$D/guion.js" > "$D/$b.log" 2>&1 & pids+=($!); done; wait "${pids[@]}"
for s in "$@"; do b=$(basename $s .js); echo "== $b"; grep -h 'REVESES\|RPEOR\|RPIEZAS\|FALLO\|error' "$D/$b.log" | cut -c1-1500; done
