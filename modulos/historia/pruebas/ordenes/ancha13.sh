#!/bin/bash
# ancha13.sh n:id…: el robot de cada capítulo en 21:9 (1720 × 720), de tres en tres, con fotos en ancha/
cd /home/user/Malkev-page/modulos/historia; D=/home/user/trabajo/ancha
uno(){ n=${1%%:*}; id=${1##*:}; F=$(ls pruebas/c$n-*.js | head -1); U="http://localhost:8123/modulos/historia/capitulo.html?limpio=1&prueba=1&calidad=${CAL:-medio}&partida=nueva&cap=$id"; s=$(date +%s); timeout 560 node pruebas/foto.cjs "$U" "$D/$id-%.png" 1720 720 $F > $D/$id.txt 2>&1; echo "$id: $(grep -c '^foto ' $D/$id.txt) fotos, $(grep -cE 'FALLO|\[error\]|pageerror' $D/$id.txt) fallos, $(( $(date +%s)-s )) s"; }
export -f uno; export D
printf '%s\n' "$@" | xargs -P 3 -I{} bash -c 'uno {}'
echo FIN
