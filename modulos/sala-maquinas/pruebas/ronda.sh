#!/usr/bin/env bash
# Lo que mide .github/workflows/medir-sala.yml en una máquina con Windows, desde la raíz del repositorio. La nave está en nave/ (la 1.9, con
# la sala 1.2.0) y trozos/ (lo que cambia en la 1.9.1). Son tres máquinas iguales, porque no todas van igual de deprisa. Compara la sala de
# esa nave, la 1.3.0 (anterior/), la de esta rama sin entrar antes en la nave (prioridad) y la de esta rama tal cual (entra).
set -eu
sala=modulos/sala-maquinas three=modulos/sala-maquinas/node_modules/three
mkdir -p medidas v130/modulos prioridad/modulos entra/modulos
(cd anterior/$sala && sh herramientas/empaquetar.sh ../../../v130/modulos/sala-maquinas)
(cd $sala && sh herramientas/empaquetar.sh ../../prioridad/modulos/sala-maquinas && sh herramientas/empaquetar.sh ../../entra/modulos/sala-maquinas)
cp v130/$sala/montaje.js prioridad/$sala/montaje.js
grep -q 'user-blocking' entra/$sala/comun.js; ! grep -q 'user-blocking' v130/$sala/comun.js; grep -q 'alMontar' entra/$sala/montaje.js; ! grep -q 'alMontar' prioridad/$sala/montaje.js
nave=nave/web/modulos/nave-unificada encima=trozos/carga/trozos
node $sala/pruebas/carga-ab.mjs "$nave+$encima" v130 prioridad entra --veces 5 --three $three | tee medidas/reloj.txt
for v in v130 entra; do node $sala/pruebas/tareas.mjs $nave --encima $encima --encima $v --hilos --min 40 --de sala-maquinas --hasta sombreadores --linea 200 --three $three | tee medidas/tareas-$v.txt; done
