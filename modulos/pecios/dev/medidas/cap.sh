#!/bin/sh
# cap.sh capitulo prefijo guion [calidad] [ancho] [alto] [extra]
export NODE_PATH=$(npm root -g); timeout 175 node /tmp/foto2.cjs "http://localhost:8123/modulos/historia/capitulo.html?cap=$1&limpio=1&prueba=1&calidad=${4:-medio}$7" "/tmp/f/$2-%.png" ${5:-960} ${6:-540} $3 2>&1 | grep -v "\[sitio\]" | cut -c1-2600
