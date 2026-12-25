#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida (la 1.9.7 de la rama de las pruebas) y $2, la máquina: las tres hacen lo mismo.
#
#   todo    carga/menos (la página trabaja menos mientras carga, y todo sale igual: la caja de cantos redondos de Three y las copias de formas, en
#           unificada/formas.js; qué lámpara alumbra cada casilla, en iluminacion/plano.js; y dónde se tumba la tripulación, en tripulacion/montaje.js) y la línea
#           que le pide a Chrome que compile en otro hilo los ficheros que más se usan al cargar (con-pista.mjs).
#
# La primera visita ya está medida: con 42 vueltas en tres máquinas, tarda lo mismo. Aquí se mira volver a entrar, la segunda vez y la tercera, que es cuando
# Chrome ya guarda el código compilado. Se dibuja todo, pero recortado a un píxel (--punto): pintar la nave por software tapa lo que se quiere ver.
set -eu
nave=$1
head -c 60 "$nave/version.json"; echo
node carga/con-pista.mjs "$nave" carga/menos capa-todo
node carga/trabajo.mjs --nave "$nave" --angle d3d11-warp --nivel ultra --punto --caso "a197=" --caso "todo=capa-todo" --veces 10 --visitas 3
