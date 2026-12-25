#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida (la 1.9.1) y $2, la parte que toca: cada una va en su máquina.
#
# La 1.9.2 contra la 1.9.1, sin cinemática y con las tres primeras visitas. «todo» lleva lo que va a entrar (carga/v192): los lienzos 2D los pinta
# el procesador mientras carga, las letras del ordenador se piden en otro hilo, la nave casi no se mueve detrás del telón, el motor, la vitrina y el
# cuerpo se montan por partes, y los módulos que hay en la carpeta. «sin» es lo mismo sin el muestrario (unificada/muestrario.js), que hace que
# Chrome compile al abrirse la página los programas suyos que antes compilaba ya a bordo: para saber cuánto alarga la carga.
# Se dibuja todo, pero recortado a un píxel (--punto): estas máquinas no tienen tarjeta gráfica, y pintar la nave por software tapa lo que
# se quiere ver. Los sombreadores se compilan con el Direct3D de verdad.
#
# Son dos máquinas iguales (arranque-1 y arranque-2): no todas van igual de deprisa, y una sola no basta para fiarse.
# «perfil» dice qué código hay detrás de cada tarea larga que queda, y cuánto espera cada orden de los lienzos.
# «sombreadores» compila los mismos sin la nave: cuánto cuesta cada uno, si dos hilos se los reparten y cuántos guarda Chrome.
set -eu
medir="node carga/medir.mjs --nave $1 --angle d3d11-warp --nivel ultra --punto"
case "$2" in
  arranque-*) $medir --caso antes --caso todo=carga/v192 --caso sin=carga/v192+carga/v192-sin-muestras --veces 3 --visitas 3 ;;
  perfil) $medir --caso todo=carga/v192 --veces 2 --visitas 2 --perfil 100 --lienzos ;;
  sombreadores) node carga/sombreadores.mjs --lista carga/sombreadores-ultra.json --angle d3d11-warp --modos todos,uno,hilo,cupo ;;
esac
