#!/usr/bin/env bash
# Lo que mide .github/workflows/medir-sala.yml en una máquina con Windows, desde la raíz del repositorio. La nave está en nave/ (la 1.8) y
# nave19/ (lo que cambia en la 1.9). Son dos máquinas iguales, porque no todas van igual de deprisa. Compara la sala de antes con la de
# esta rama, y esta con trozos de 10 y de 32 ms.
set -eu
sala=modulos/sala-maquinas three=modulos/sala-maquinas/node_modules/three
mkdir -p medidas nueva/modulos nueva-32/modulos
(cd $sala && sh herramientas/empaquetar.sh ../../nueva/modulos/sala-maquinas && sh herramientas/empaquetar.sh ../../nueva-32/modulos/sala-maquinas)
sed -i 's/porPartes(g, rato = 10)/porPartes(g, rato = 32)/' nueva-32/modulos/sala-maquinas/comun.js
grep -q 'rato = 32' nueva-32/modulos/sala-maquinas/comun.js
nave=nave/web/modulos/nave-unificada encima=nave19/carga/nave-1.9
node $sala/pruebas/carga-ab.mjs "$nave+$encima" nueva nueva-32 --veces 5 --three $three | tee medidas/reloj.txt
node $sala/pruebas/tareas.mjs $nave --encima $encima --min 40 --de sala-maquinas --hasta sombreadores --linea 200 --three $three | tee medidas/tareas-antes.txt
node $sala/pruebas/tareas.mjs $nave --encima $encima --encima nueva --min 40 --de sala-maquinas --hasta sombreadores --linea 200 --three $three | tee medidas/tareas-nueva.txt
