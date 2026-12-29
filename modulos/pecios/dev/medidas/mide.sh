#!/bin/sh
# mide.sh cap robot.js salida [extra] : juega el capítulo contando lo que tarda cada fotograma y lo que se crea a medias
export NODE_PATH=$(npm root -g); (cat /tmp/mide.pre; printf '%s\n' '---'; cat $2; printf '\n%s\n' '---'; cat /tmp/mide.post) > /tmp/mide-$1.js
timeout 175 node /tmp/foto2.cjs "http://localhost:8123/modulos/historia/capitulo.html?cap=$1&limpio=1&prueba=1&calidad=${CAL:-medio}$4" "/tmp/f/mide-$1-%.png" 240 136 /tmp/mide-$1.js 2>&1 | grep "MEDIA\|PESO\|LENTO\|NUEVO\|FALLO\|rror" | sed 's/^\[log\] //' > $3; head -${5:-60} $3 | cut -c1-200
