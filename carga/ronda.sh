#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida (la 1.9.6 de la rama de las pruebas) y $2, la parte que toca: cada una va en su máquina.
#
#   carga/seis     de los quince sombreadores con luz se quedan seis. Los transparentes comparten el programa común con los opacos (iluminacion/comun.js), y
#                  pasan también a él el pósit de la Kallax y las toberas de la maqueta (DoubleSide), el cristal de un carrete de la esclusa (era físico sin
#                  nada de físico), el visor de los trajes colgados, las butacas del cine, las lunas de las ventanas y los libros. El suelo que refleja y los
#                  cuadros de mando van juntos en otro, y los dos de la sala de máquinas son uno. Contra la 1.9.5 con el paquete de la 1.9.6 (6b38693,
#                  efdde26 y 02a7b94, nueve máquinas), la primera visita baja entre 1 y 2,7 s y volver a entrar tarda lo mismo.
#                  Y letras.js pide las del sistema en el orden en que las usan las salas: con el equipo recién encendido la página esperaba de 1 a 3 s por
#                  alguna (9742994), y ya por ninguna (5f11ff6).
#   carga/cola     prueba, encima de carga/seis: en la primera visita los sombreadores no salen todos a la vez mientras se montan las salas, porque ocupan
#                  todos los núcleos y la página va a menos de la mitad. En la segunda visita no hace nada. Lo que se puede poner en ?cola=:
#                    final   ninguno hasta que están las salas, y entonces todos, los más largos primero
#                    k2      los dos más largos ya, y el resto cuando estén las salas
#                    g3      por goteo, a ojo: como si hubiese tres obreros y cada uno tardase lo que suele tardar uno de su largo
#                    mira3   de tres en tres, vigilándolos. Chrome no guarda bien los que se vigilan: es solo para ver cuánto da
#                  Con cuatro núcleos (3f56f13), final y k2 no ganan nada, y mira3 baja la primera visita un segundo y sube la segunda tres y medio.
#
# En esta ronda, carga/seis puesta encima de la 1.9.6 tal como se entregó, contra la 1.9.6: alternando, cuatro vueltas.
# Con intro=1 va además la cinemática, que es la primera visita de verdad.
# Se dibuja todo, pero recortado a un píxel (--punto): pintar la nave por software tapa lo que se quiere ver. Los sombreadores se compilan con el
# Direct3D de verdad. arranque-1 y arranque-2 son dos máquinas iguales: no todas van igual de deprisa, y una sola no basta para fiarse.
set -eu
con="--angle d3d11-warp --nivel ultra --punto"
nave=$1
medir() { node carga/medir.mjs --nave "$nave" $con "$@"; }
trazar() { node carga/traza.mjs --nave "$nave" $con "$@"; }
head -c 60 "$nave/version.json"; echo
case "$2" in
  arranque-*) medir --caso "a196=?intro=0" --caso "seis=carga/seis?intro=0" --veces 4 --visitas 2 ;;
  intro) medir --caso "a196=?intro=1" --caso "seis=carga/seis?intro=1" --veces 4 --visitas 1 ;;
esac
