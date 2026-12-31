#!/bin/bash
cd /home/user/trabajo/pub20 && exec python3 -m http.server 8134 >/dev/null 2>&1 & S=$!; trap 'kill $S 2>/dev/null' EXIT; sleep 1
T=/home/user/Malkev-page/modulos/historia/pruebas; O=/home/user/trabajo/p20; mkdir -p $O
SOLO=polilla,lirio,marea timeout 165 node $T/pagina-capitulos.cjs http://localhost:8134/index.html $O/c-%.png > $O/a.txt 2>&1 & a=$!
SOLO=nana,linterna,vigia timeout 165 node $T/pagina-capitulos.cjs http://localhost:8134/index.html $O/c-%.png > $O/b.txt 2>&1 & b=$!
SOLO=errante,sextante,polilla,lirio timeout 165 node $T/pagina-capitulos.cjs http://localhost:8134/index.html $O/m-%.png 844 390 1 > $O/c.txt 2>&1 & c=$!
wait $a $b $c; for x in a b c; do echo "== $x"; cut -c1-420 $O/$x.txt; done
