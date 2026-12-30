#!/bin/bash
# ancha.sh: el prólogo, el capítulo 1 y el viaje en una pantalla de 21:9, como la de 3440 × 1440, a la mitad de puntos
cd /home/user/Malkev-page/modulos/historia; D=/home/user/trabajo/ancha
B="http://localhost:8123/modulos/historia/capitulo.html?limpio=1&prueba=1&calidad=${CAL:-medio}"
( timeout 170 node pruebas/foto.cjs "$B&cuarto=1" "$D/pro-%.png" 1720 720 pruebas/prologo.js > $D/pro.txt 2>&1 ) &
( timeout 170 node pruebas/foto.cjs "$B&partida=nueva&cap=farolillo" "$D/far-%.png" 1720 720 pruebas/c1-farolillo.js > $D/far.txt 2>&1 ) &
( head -5 pruebas/vuelo.js | cut -c1-400 ) &
wait; for x in pro far; do echo "$x: $(grep -c '^foto ' $D/$x.txt) fotos, $(grep -cE 'FALLO|\[error\]|pageerror' $D/$x.txt) fallos"; done
