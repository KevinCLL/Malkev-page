#!/bin/bash
# solo «trece»: los apuntes de los trece capítulos y el final entero desde a bordo
cd /home/user/trabajo/nave2/capa; P=/home/user/Malkev-page/modulos/nave-2.0/pruebas; U=http://127.0.0.1:8126/index.html; R=/home/user/trabajo/nave2/rev; n=trece; mkdir -p $R/$n
node humo/visita.cjs $U --preset bajo --out $R/$n --antes $P/antes-trece.js --guion $P/trece.cjs > $R/$n.txt 2>&1; echo "$n: $(grep -c '✓' $R/$n.txt) bien, $(grep -cE '✗|FALLA|pageerror|^ERROR' $R/$n.txt) mal · $(tail -1 $R/$n.txt | cut -c1-160)"
