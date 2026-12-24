#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida (la 1.9) y $2, la parte que toca: cada una va en su máquina.
#
# La 1.9 con el montaje partido (carga/trozos), contra lo mismo con los lienzos 2D pintados por el procesador mientras carga (carga/cpu) y,
# además, con la nave quieta detrás del telón (carga/quieta). En la primera visita, lo que se le pide a la tarjeta para un lienzo espera a
# que acabe de compilar, con la página parada.
# Se dibuja todo, pero recortado a un píxel (--punto): estas máquinas no tienen tarjeta gráfica, y pintar la nave por software tapa lo que
# se quiere ver. Los sombreadores se compilan con el Direct3D de verdad.
#
# Son dos máquinas iguales (arranque-1 y arranque-2): no todas van igual de deprisa, y una sola no basta para fiarse.
# «perfil» dice qué código hay detrás de cada tarea larga que queda, y cuánto espera cada orden de los lienzos: aquí, en la primera visita, con
# las letras del sistema pedidas antes en otro hilo (carga/letras) y sin ello.
# «sombreadores» compila los mismos sin la nave: cuánto cuesta cada uno, si dos hilos se los reparten y cuántos guarda Chrome.
set -eu
medir="node carga/medir.mjs --nave $1 --angle d3d11-warp --nivel ultra --punto"
case "$2" in
  arranque-*) $medir --caso trozos=carga/trozos --caso cpu=carga/trozos+carga/cpu --caso quieta=carga/trozos+carga/cpu+carga/quieta --veces 3 --visitas 2 ;;
  perfil) $medir --caso cpu=carga/trozos+carga/cpu --caso letras=carga/trozos+carga/cpu+carga/letras --veces 2 --visitas 1 --perfil 100 --lienzos ;;
  sombreadores) node carga/sombreadores.mjs --lista carga/sombreadores-ultra.json --angle d3d11-warp --modos todos,uno,hilo,cupo ;;
esac
