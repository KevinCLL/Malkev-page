#!/bin/bash
# Lanza dos partes de un guion a la vez y deja su salida en humo/<nombre><parte>.txt
n=$1; g=$2; partes=$3; shift 3; for p in $partes; do (PARTE=$p timeout ${TOPE:-560} node humo/visita.cjs http://127.0.0.1:${PUERTO:-8810}/index.html "$@" --guion humo/guiones/$g.cjs --out humo/visita-$n${p%%/*} > humo/$n${p%%/*}.txt 2>&1) & done; wait
