#!/bin/sh
# hu2.sh nombre sitio.js vistas calidad ["window.SOLO=…;"]: huecos y pesos de cualquier sitio → /tmp/hu-<nombre>.txt
cd /home/user/Malkev-page/modulos/pecios; export NODE_PATH=$(npm root -g); (printf '// n\nwindow.N = %s; %s return 1;\n---\n' "$3" "$5"; cat dev/huecos.js) > /tmp/hu-$1.js; timeout 290 node /tmp/foto2.cjs "http://localhost:8123/modulos/historia/banco.html?prueba=1&limpio=1&calidad=$4&sitio=$2" "/tmp/f/hu-$1-%.png" 480 270 /tmp/hu-$1.js 2>&1 | grep "HUECO\|PESO\|ANDABLE\|NADA\|POCAS\|^huecos\|FALLO\|rror" | sed 's/^\[log\] //' > /tmp/hu-$1.txt
