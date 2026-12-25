#!/usr/bin/env bash
# Lo que mide .github/workflows/medir-sala.yml en una máquina con Windows, desde la raíz del repositorio. La nave está en nave/ (la 1.9.1) y
# temporal/nave-1.9.2.tgz trae lo que cambia en la 1.9.2 (cambios/, con la sala 1.3.3 en v133/), el camarote nuevo (camarote/) y la nave que pide al
# abrirse lo que la sala y el cuerpo piden tarde (adelanto/). Son tres máquinas iguales, porque no todas van igual de deprisa.
set -eu
sala=modulos/sala-maquinas three=modulos/sala-maquinas/node_modules/three
mkdir -p medidas rama/modulos
tar xzf temporal/nave-1.9.2.tgz
(cd $sala && sh herramientas/empaquetar.sh ../../rama/modulos/sala-maquinas)
grep -q 'export function adelantar' rama/$sala/fuera.js; grep -q "adelanto-sala" adelanto/unificada/capa.js; test -f v133/$sala/fuera.js
nave=nave/web/modulos/nave-unificada+cambios+v133
node $sala/pruebas/traza.mjs "$nave" --three $three | tee medidas/traza-antes.txt | cut -c1-300 | head -30
node $sala/pruebas/carga-ab.mjs "$nave" camarote camarote+rama+adelanto --veces 6 --fases 1 --three $three | tee medidas/carga.txt
node $sala/pruebas/traza.mjs "$nave+camarote+rama+adelanto" --three $three | tee medidas/traza-despues.txt | cut -c1-300 | head -30
