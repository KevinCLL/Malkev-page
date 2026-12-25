#!/usr/bin/env bash
# Lo que mide .github/workflows/medir-sala.yml en una máquina con Windows, desde la raíz del repositorio. La nave está en nave/ (la 1.9) y
# trozos/ (lo que cambia en la 1.9.1). Son tres máquinas iguales, porque no todas van igual de deprisa. Compara la sala 1.3.0 (anterior/),
# que es la que lleva la nave 1.9.1, con la de esta rama: lo que tarda en cargar la nave entera y lo que se para al enseñar cada panel.
set -eu
sala=modulos/sala-maquinas three=modulos/sala-maquinas/node_modules/three
mkdir -p medidas v130/modulos rama/modulos
(cd anterior/$sala && sh herramientas/empaquetar.sh ../../../v130/modulos/sala-maquinas)
(cd $sala && sh herramientas/empaquetar.sh ../../rama/modulos/sala-maquinas)
grep -q "VERSION = '1.3.0'" v130/$sala/sala-maquinas.js; ! grep -rq 'fonts.check(\|esperaLetras' rama/$sala; grep -q 'pintarEnsayo' rama/$sala/interfaz.js
nave=nave/web/modulos/nave-unificada encima=trozos/carga/trozos
node $sala/pruebas/carga-ab.mjs "$nave+$encima+v130" rama --veces 10 --three $three | tee medidas/reloj.txt
for v in v130 rama; do
  rm -rf junta; cp -r $nave junta; cp -r $encima/. junta; cp -r $v/. junta
  echo "== $v"; node $sala/pruebas/paneles.mjs junta --veces 3 --quieto 1 --quien 1 || echo "no ha acabado"
done | tee medidas/paneles.txt
node $sala/pruebas/tareas.mjs $nave --encima $encima --encima rama --hilos --min 40 --de sala-maquinas --hasta sombreadores --linea 200 --three $three | tee medidas/tareas-rama.txt
