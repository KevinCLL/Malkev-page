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
#
#   carga/letras   prueba, encima de carga/todo: letras.js pide por adelantado también los gruesos de las letras de la casa, Arial, la del camarote y la que va
#                  al final de cada lista de letras de máquina. En una traza (fc94dcc), una letra pedida en plena compilación paró la página 0,7 s, y con el
#                  equipo recién encendido (9742994), de 1 a 3 s. Primero se piden los nombres y después los signos, que son los que tardan.
#
# Cada máquina está recién encendida: las dos primeras visitas van con traza (--ligera, que las completas perdían trozos), para ver si la página sigue esperando
# por alguna letra cuando Windows aún no tiene ninguna a mano. Después, los tiempos.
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
pocos=$todo+carga/letras+carga/pocos
case "$2" in
  arranque-*)
    trazar --ligera --caso "pocos=$pocos?intro=0" --veces 2 --hueco 500
    medir --caso "todo=$todo?intro=0" --caso "pocos=$pocos?intro=0" --veces 4 --visitas 2 ;;
  intro)
    trazar --ligera --caso "pocos=$pocos?intro=1" --veces 2 --hueco 500
    medir --caso "todo=$todo?intro=1" --caso "pocos=$pocos?intro=1" --veces 4 --visitas 1 ;;
esac
