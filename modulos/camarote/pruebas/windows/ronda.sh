#!/usr/bin/env bash
# Lo que mide .github/workflows/medir-camarote.yml en cada máquina; $1 es la parte. Se lanza desde la carpeta que contiene mio/, nave/ y medidor/.
#   sola-*   la nave tal cual, con el camarote que lleva, y con el de esta rama encargado cuanto antes
#   marcas-* qué hace el camarote en cada momento de la carga (marcas.mjs), y cuánto pone cada una de sus dos últimas mejoras
#   perfil   qué hace esperar a la página, orden a orden
# Se dibuja todo, recortado a un píxel (--punto): estas máquinas no tienen tarjeta gráfica. Los sombreadores se compilan con el Direct3D de verdad.
set -eu
n=nave/web/modulos/nave-unificada; c=capas; W=mio/modulos/camarote/pruebas/windows
node $W/capas.mjs $n $c
medir="node medidor/carga/medir.mjs --nave $n --angle d3d11-warp --nivel ultra --punto --espera 1500 --salida medidas"
case "$1" in
  sola-*)  $medir --caso ahora --caso "pronto=$c/nuevo+$c/pronto" --veces 4 --visitas 2 ;;
  marcas-*) casos=(); for x in pronto tarjeta tarde; do node $W/marcas.mjs $c/nuevo $c/marcas-$x $x; casos+=(--caso "$x=$c/nuevo+$c/marcas-$x+$c/pronto"); done
    $medir "${casos[@]}" --veces 3 --visitas 2 ;;
  perfil)  $medir --caso ahora --caso "pronto=$c/nuevo+$c/pronto" --veces 2 --visitas 1 --perfil 100 --lienzos ;;
esac
node $W/resumen.mjs medidas
