#!/usr/bin/env bash
# Lo que mide .github/workflows/medir-camarote.yml en cada máquina; $1 es la parte. Se lanza desde la carpeta que contiene mio/, nave/, trozos/ y antes/.
#   sola-*  la nave 1.9 tal cual, con el camarote de antes, con el nuevo y con el nuevo encargado cuanto antes
#   capas-* lo mismo, con lo que el hilo de la carga va a meter en la siguiente
#   marcas-* qué hace el camarote en cada momento de la carga (marcas.mjs)
#   perfil  qué hace esperar a la página, orden a orden
# Se dibuja todo, recortado a un píxel (--punto): estas máquinas no tienen tarjeta gráfica. Los sombreadores se compilan con el Direct3D de verdad.
set -eu
n=nave/web/modulos/nave-unificada; t=trozos/carga; T=$t/trozos+$t/cpu+$t/vivas+$t/quieta+$t/letras; c=capas
node mio/modulos/camarote/pruebas/windows/capas.mjs $n antes $t $c
medir="node $t/medir.mjs --nave $n --angle d3d11-warp --nivel ultra --punto --espera 1500 --salida medidas"
case "$1" in
  sola-*)  $medir --caso "ahora=$c/ahora" --caso "nuevo=$c/nuevo" --caso "pronto=$c/nuevo+$c/pronto-sola" --veces 3 --visitas 2 ;;
  capas-*) $medir --caso "ahora=$T+$c/ahora" --caso "nuevo=$T+$c/nuevo" --caso "pronto=$T+$c/nuevo+$c/pronto-capas" --veces 3 --visitas 2 ;;
  marcas-*) node mio/modulos/camarote/pruebas/windows/marcas.mjs $c/nuevo $c/marcas
    $medir --caso "nuevo=$T+$c/nuevo+$c/marcas" --caso "pronto=$T+$c/nuevo+$c/marcas+$c/pronto-capas" --veces 3 --visitas 2 ;;
  perfil)  $medir --caso "ahora=$c/ahora" --caso "nuevo=$c/nuevo" --caso "pronto=$c/nuevo+$c/pronto-sola" --veces 2 --visitas 1 --perfil 100 --lienzos ;;
esac
node mio/modulos/camarote/pruebas/windows/resumen.mjs medidas
