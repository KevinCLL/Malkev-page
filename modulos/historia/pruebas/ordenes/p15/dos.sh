#!/bin/bash
cd /home/user/trabajo/pub15 && exec python3 -m http.server 8134 >/dev/null 2>&1 & S=$!; trap 'kill $S 2>/dev/null' EXIT; sleep 1
T=/home/user/Malkev-page/modulos/historia/pruebas; O=/home/user/trabajo/p15
timeout 150 node $T/pagina-apuros.cjs http://localhost:8134/index.html > $O/ap1.txt 2>&1 & a=$!
timeout 150 node $T/pagina-apuros.cjs http://localhost:8134/index.html 844 390 1 cambio > $O/ap2.txt 2>&1 & b=$!
timeout 100 node /home/user/trabajo/p15/portada.cjs > $O/portada.txt 2>&1 & c=$!
wait $a $b $c; for x in ap1 ap2 portada; do echo "== $x"; cut -c1-260 $O/$x.txt; done
