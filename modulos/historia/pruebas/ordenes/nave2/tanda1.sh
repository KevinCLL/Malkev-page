#!/bin/bash
# unión en ordenador, unión en móvil y los trece abiertos desde a bordo
cd /home/user/trabajo/nave2/capa; P=/home/user/Malkev-page/modulos/nave-2.0/pruebas; U=http://127.0.0.1:8126/index.html; R=/home/user/trabajo/nave2/rev
v(){ n=$1; shift; mkdir -p $R/$n; node humo/visita.cjs $U --preset bajo --out $R/$n "$@" > $R/$n.txt 2>&1; echo "$n: $(grep -c '✓' $R/$n.txt) bien, $(grep -cE '✗|FALLA|pageerror' $R/$n.txt) mal · $(tail -1 $R/$n.txt | cut -c1-160)"; }
v union --antes $P/antes.js --guion $P/union.cjs &
v union-movil --movil --ancho 844 --alto 390 --antes $P/antes.js --guion $P/union.cjs &
CAPS=${CAPS:-farolillo,paciencia,marea,cometa,polilla,lirio,errante} v capitulos --antes $P/antes-partida.js --guion $P/capitulos.cjs &
wait
