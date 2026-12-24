#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida (la 1.9) y $2, la parte que toca: cada una va en su máquina.
#
# Todo sobre la 1.9 con el montaje partido (carga/trozos) y los lienzos 2D pintados por el procesador mientras carga (carga/cpu). «vivas» deja en
# la tarjeta las pantallas que no paran de repintarse a bordo: las recreativas, el cine y los globos de la tripulación (carga/vivas). «todo»
# añade la nave quieta detrás del telón (carga/quieta) y las letras del ordenador pedidas en otro hilo (carga/letras).
# Se dibuja todo, pero recortado a un píxel (--punto): estas máquinas no tienen tarjeta gráfica, y pintar la nave por software tapa lo que
# se quiere ver. Los sombreadores se compilan con el Direct3D de verdad.
#
# Son dos máquinas iguales (arranque-1 y arranque-2): no todas van igual de deprisa, y una sola no basta para fiarse.
# «perfil» dice qué código hay detrás de cada tarea larga que queda, y cuánto espera cada orden de los lienzos: aquí, con todo puesto.
# «sombreadores» compila los mismos sin la nave: cuánto cuesta cada uno, si dos hilos se los reparten y cuántos guarda Chrome.
set -eu
c=carga/trozos+carga/cpu
medir="node carga/medir.mjs --nave $1 --angle d3d11-warp --nivel ultra --punto"
case "$2" in
  arranque-*) $medir --caso cpu=$c --caso vivas=$c+carga/vivas --caso todo=$c+carga/vivas+carga/quieta+carga/letras --veces 3 --visitas 2 ;;
  perfil) $medir --caso todo=$c+carga/vivas+carga/quieta+carga/letras --veces 2 --visitas 2 --perfil 100 --lienzos ;;
  sombreadores) node carga/sombreadores.mjs --lista carga/sombreadores-ultra.json --angle d3d11-warp --modos todos,uno,hilo,cupo ;;
esac
