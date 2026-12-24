#!/usr/bin/env bash
# Lo que mide .github/workflows/medir-sala.yml en una máquina con Windows, desde la raíz del repositorio. La nave está en nave/ (la 1.9, con
# la sala 1.2.0) y trozos/ (lo que cambia en la 1.9.1). Son tres máquinas iguales, porque no todas van igual de deprisa. Compara la sala de
# esa nave, la 1.3.0 (anterior/), la de esta rama con los turnos y la entrada de la 1.3.0 (letras) y esa misma entrando en la nave antes de
# que lleguen sus texturas (letras-entra).
set -eu
sala=modulos/sala-maquinas three=modulos/sala-maquinas/node_modules/three
mkdir -p medidas v130/modulos letras/modulos letras-entra/modulos
(cd anterior/$sala && sh herramientas/empaquetar.sh ../../../v130/modulos/sala-maquinas)
(cd $sala && sh herramientas/empaquetar.sh ../../letras/modulos/sala-maquinas && sh herramientas/empaquetar.sh ../../letras-entra/modulos/sala-maquinas)
for v in letras letras-entra; do cp v130/$sala/comun.js $v/$sala/comun.js; done; cp v130/$sala/montaje.js letras/$sala/montaje.js
grep -q 'alMontar' letras-entra/$sala/montaje.js; ! grep -q 'alMontar' letras/$sala/montaje.js; ! grep -q 'user-blocking' letras-entra/$sala/comun.js; grep -q "VERSION = '1.3.1'" letras/$sala/sala-maquinas.js
nave=nave/web/modulos/nave-unificada encima=trozos/carga/trozos
node $sala/pruebas/carga-ab.mjs "$nave+$encima" v130 letras letras-entra --veces 6 --three $three | tee medidas/reloj.txt
node $sala/pruebas/tareas.mjs $nave --encima $encima --encima letras --hilos --min 40 --de sala-maquinas --hasta sombreadores --linea 200 --three $three | tee medidas/tareas-letras.txt
