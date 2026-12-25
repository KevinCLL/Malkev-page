#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida (la 1.9.7 de la rama de las pruebas) y $2, la parte que toca: cada una va en su máquina (en esta ronda, las tres hacen lo mismo).
#
#   carga/menos    la página trabaja menos mientras carga, y todo sale igual: la caja de cantos redondos de Three y las copias de formas, sin rehacer lo que no
#                  cambia (unificada/formas.js); qué lámpara alumbra cada casilla, mirando solo las que se pueden ver por una puerta (iluminacion/plano.js); y dónde
#                  se tumba la tripulación, recorriendo la escena una vez y no seis (tripulacion/montaje.js).
#   pista          lo mismo, y la línea que le pide a Chrome que compile en otro hilo los ficheros que más se usan al cargar (con-pista.mjs).
#
# Volver a entrar ya está medido: de una a dos décimas y media menos en las dos máquinas, casi todo por la pista. En la primera visita una máquina decía que igual, otra que
# antes y otra que después, así que aquí se mira solo esa, con muchas vueltas y en tres máquinas: si compilar de más en otros hilos, con cuatro núcleos que ya
# van llenos de sombreadores, la retrasa. Se dibuja todo, pero recortado a un píxel (--punto): pintar la nave por software tapa lo que se quiere ver.
set -eu
con="--angle d3d11-warp --nivel ultra --punto"
nave=$1
head -c 60 "$nave/version.json"; echo
node carga/con-pista.mjs "$nave" carga/menos capa-menos sin
node carga/con-pista.mjs "$nave" carga/menos capa-pista
node carga/trabajo.mjs --nave "$nave" $con --caso "a197=" --caso "menos=capa-menos" --caso "pista=capa-pista" --veces 14 --visitas 1
