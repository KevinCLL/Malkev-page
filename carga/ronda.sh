#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida (la 1.9) y $2, la parte que toca: cada una va en su máquina.
#
# La primera visita de verdad, con la cinemática. Todo sobre la 1.9 con lo que va a entrar en la 1.9.2 (t): el montaje partido (carga/trozos), los
# lienzos 2D pintados por el procesador mientras carga (carga/cpu) menos las pantallas que no paran (carga/vivas), la nave quieta detrás del telón
# (carga/quieta) y las letras del ordenador pedidas en otro hilo (carga/letras). «sin» es sin cinemática, para saber lo que cuesta; «vieja», con la
# cinemática de la 1.9 (carga/intro-marca solo le añade el aviso de que está lista); «nueva», con la que no dibuja hasta tener los sombreadores
# hechos y construye la nave por partes (carga/intro).
# Se dibuja todo, pero recortado a un píxel (--punto): estas máquinas no tienen tarjeta gráfica, y pintar la nave por software tapa lo que
# se quiere ver. Los sombreadores se compilan con el Direct3D de verdad.
#
# Son dos máquinas iguales (arranque-1 y arranque-2): no todas van igual de deprisa, y una sola no basta para fiarse.
# «perfil» dice qué código hay detrás de cada tarea larga que queda, y cuánto espera cada orden de los lienzos: aquí, con todo puesto.
# «sombreadores» compila los mismos sin la nave: cuánto cuesta cada uno, si dos hilos se los reparten y cuántos guarda Chrome.
set -eu
t=carga/trozos+carga/cpu+carga/vivas+carga/quieta+carga/letras
medir="node carga/medir.mjs --nave $1 --angle d3d11-warp --nivel ultra --punto"
case "$2" in
  arranque-*) $medir --caso "sin=$t" --caso "vieja=$t+carga/intro-marca?intro=1" --caso "nueva=$t+carga/intro?intro=1" --veces 4 --visitas 1 ;;
  perfil) $medir --caso "vieja=$t+carga/intro-marca?intro=1" --caso "nueva=$t+carga/intro?intro=1" --veces 2 --visitas 1 --perfil 100 --lienzos ;;
  sombreadores) node carga/sombreadores.mjs --lista carga/sombreadores-ultra.json --angle d3d11-warp --modos todos,uno,hilo,cupo ;;
esac
