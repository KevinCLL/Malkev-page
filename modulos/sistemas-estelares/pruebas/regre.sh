#!/bin/bash
# todas las pruebas, una detrás de otra; el resumen queda en regre.txt
cd "$(dirname "$0")"; : > regre.txt
uno(){ echo "== $*" >> regre.txt; timeout ${T:-170} "$@" 2>&1 | grep -v -i 'warning\|reparsing\|eliminate\|trace-warn' | tail -${L:-8} | cut -c1-400 >> regre.txt; }
L=4 uno node hechos.mjs
L=4 uno node nave-igual.mjs
L=5 uno node monta.mjs s 600
T=240 L=25 uno node llegadas.cjs 1280 720
uno node lista.cjs 1280x760 1 L1
uno node giro.cjs crisol B
uno node mano.cjs
uno node movil.cjs 390 780 mo gargantua
L=3 uno node fichas.cjs crisol
uno node barra.cjs crisol
uno node construye.cjs c 60
EXO=1 uno node construye.cjs c 60
uno node delante.cjs d 120
uno node adapta.cjs
echo FIN >> regre.txt
