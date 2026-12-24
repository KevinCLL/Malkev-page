#!/bin/bash
# Pasa una lista de pruebas de dos en dos (con más, el navegador por software se queda sin memoria).
#   humo/cola.sh fichero     cada línea: nombre | VARIABLES | opciones de visita.cjs
# Deja la salida en humo/<nombre>.txt y al final resume una línea por prueba.
cd "$(dirname "$0")/.."; U=http://127.0.0.1:${PUERTO:-8810}/index.html
una() { IFS='|' read -r n v o <<< "$1"; n=$(echo $n); env $v timeout ${TOPE:-420} node humo/visita.cjs $U $o --out humo/visita-$n > humo/$n.txt 2>&1; echo "$n: $(grep -o 'RESULTADO.*' humo/$n.txt | tail -1) $(grep -c FALLO humo/$n.txt) fallos · $(sed -n '/AVISOS/,$p' humo/$n.txt | grep '×' | grep -v parallel_shader | head -3 | tr '\n' ' ' | cut -c1-300)"; }
export -f una; export U; grep -v '^\s*\(#\|$\)' "$1" | tr '\n' '\0' | xargs -0 -P ${A_LA_VEZ:-2} -I{} bash -c 'una "$@"' _ {}
