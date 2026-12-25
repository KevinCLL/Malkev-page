#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida (la 1.9.4) y $2, la parte que toca: cada una va en su máquina.
#
#   carga/195      la 1.9.5 tal como se cerró (7eb73b9). Es con lo que se compara.
#   carga/todo     lo de este hilo, junto, para la 1.9.6; va encima de carga/195. Las letras de la web se piden al abrir la página; las paredes, nada más
#                  nacer la nave y con un tercio menos de trabajo; con más de cuatro núcleos, los lienzos 2D los pinta otro hilo; y en cuanto están los
#                  sombreadores se pregunta por las variables de todos.
#                  Desde 6350340 va también sin la pregunta por los altavoces de previo.js, como la 1.9.6: no servía de nada, y en un Windows lento Chrome
#                  repasa además las cámaras, que son diez segundos de disco y de procesador en mitad de la carga.
#   carga/cola     prueba, encima de carga/todo: en la primera visita los sombreadores no salen todos a la vez mientras se montan las salas, porque ocupan
#                  todos los núcleos y la página va a menos de la mitad. En la segunda visita no hace nada. Lo que se puede poner en ?cola=:
#                    final   ninguno hasta que están las salas, y entonces todos, los más largos primero
#                    k2      los dos más largos ya, y el resto cuando estén las salas
#                    g3      por goteo, a ojo: como si hubiese tres obreros y cada uno tardase lo que suele tardar uno de su largo
#                    mira3   de tres en tres, vigilándolos. Chrome no guarda bien los que se vigilan: es solo para ver cuánto da
#                  Con cuatro núcleos (3f56f13), final y k2 no ganan nada, y mira3 baja la primera visita un segundo y sube la segunda tres y medio.
#
#   carga/pocos    prueba, encima de carga/todo: de los quince sombreadores con luz se quedan seis. Los transparentes comparten el programa común con los
#                  opacos (iluminacion/comun.js), y pasan también a él el pósit de la Kallax y las toberas de la maqueta (DoubleSide), el cristal de un
#                  carrete de la esclusa (era físico sin nada de físico), el visor del traje, las butacas del cine, las lunas de las ventanas y los libros.
#                  El suelo que refleja y los cuadros de mando van juntos en otro, y los dos de la sala de máquinas son uno.
#                  Con diez (d7d81ee), la primera visita baja entre 1,2 y 1,7 s y volver a entrar tarda lo mismo. Con seis (6b38693), baja entre 1,5 y 2,7.
#   carga/valla    prueba, encima de carga/pocos: la geometría no se manda a la tarjeta hasta que ha contestado a lo último que se le pidió. No cambia nada
#                  (6b38693): los parones en ese envío salen de vez en cuando, con ella o sin ella.
#
#   carga/letras   prueba, encima de carga/todo: letras.js pide por adelantado también los gruesos de las letras de la casa, Arial y la del camarote. En una
#                  traza (fc94dcc), una letra pedida en plena compilación paró la página 0,7 s.
#
# Lo que se busca ahora: en una de cada cuatro primeras visitas, con cualquier versión, la imagen se queda parada de 1 a 4 s mientras se compilan los
# sombreadores, aunque la página siga trabajando. Por eso esta ronda graba trazas de Chrome, y no tiempos. Van ligeras (--ligera): las completas perdían trozos.
# Con intro=1 va además la cinemática, que es la primera visita de verdad.
# Se dibuja todo, pero recortado a un píxel (--punto): pintar la nave por software tapa lo que se quiere ver. Los sombreadores se compilan con el
# Direct3D de verdad. arranque-1 y arranque-2 son dos máquinas iguales: no todas van igual de deprisa, y una sola no basta para fiarse.
set -eu
base=carga/195
todo=$base+carga/todo
con="--angle d3d11-warp --nivel ultra --punto"
nave=$1
medir() { node carga/medir.mjs --nave "$nave" $con "$@"; }
trazar() { node carga/traza.mjs --nave "$nave" $con "$@"; }
case "$2" in
  arranque-1) trazar --ligera --caso "todo=$todo?intro=0" --veces 9 --hueco 700 ;;
  arranque-2) trazar --ligera --caso "letras=$todo+carga/letras?intro=0" --veces 9 --hueco 700 ;;
  intro) trazar --ligera --caso "pocos=$todo+carga/letras+carga/pocos?intro=0" --veces 9 --hueco 700 ;;
esac
