#!/bin/bash
# alto.sh n:id…: el robot de cada capítulo en calidad alta y 1600 × 900, con fotos en alto/
cd /home/user/Malkev-page/modulos/historia; D=/home/user/trabajo/alto; mkdir -p $D
for x in "$@"; do n=${x%%:*}; id=${x##*:}; F=$(ls pruebas/c$n-*.js 2>/dev/null | head -1); U="http://localhost:8123/modulos/historia/capitulo.html?limpio=1&prueba=1&calidad=alto&partida=nueva&cap=$id"; [ $id = prologo ] && { F=pruebas/prologo.js; U="http://localhost:8123/modulos/historia/capitulo.html?limpio=1&prueba=1&cuarto=1&calidad=alto"; }
{ s=$(date +%s); timeout ${TOPE:-560} node pruebas/foto.cjs "$U" "$D/$id-%.png" 1600 900 $F > $D/$id.txt 2>&1; echo "$id: $(grep -c '^foto ' $D/$id.txt) fotos, $(grep -cE 'FALLO|\[error\]|pageerror' $D/$id.txt) fallos, $(( $(date +%s)-s )) s"; } & done; wait
