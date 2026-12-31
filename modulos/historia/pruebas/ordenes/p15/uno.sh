#!/bin/bash
cd /home/user/trabajo/pub15 && exec python3 -m http.server 8134 >/dev/null 2>&1 & S=$!; trap 'kill $S 2>/dev/null' EXIT; sleep 1
T=/home/user/Malkev-page/modulos/historia/pruebas; O=/home/user/trabajo/p15
SOLO=farolillo,paciencia,marea,cometa timeout 170 node $T/pagina-capitulos.cjs http://localhost:8134/index.html $O/c-%.png > $O/a.txt 2>&1 & a=$!
SOLO=polilla,lirio,errante,duermevela,nana timeout 170 node $T/pagina-capitulos.cjs http://localhost:8134/index.html $O/c-%.png 844 390 1 > $O/b.txt 2>&1 & b=$!
SOLO=grulla,linterna,vigia,sextante timeout 170 node $T/pagina-capitulos.cjs http://localhost:8134/index.html $O/c-%.png > $O/c.txt 2>&1 & c=$!
timeout 170 node $O/final.cjs > $O/d.txt 2>&1 & d=$!
wait $a $b $c $d; for x in a b c d; do echo "== $x"; cut -c1-420 $O/$x.txt; done
