#!/usr/bin/env bash
# Lo que mide .github/workflows/medir-camarote.yml en cada máquina; $1 es la parte. Se lanza desde la carpeta que contiene mio/, nave/, sala/ y medidor/.
#   sola-*   la nave con el camarote que lleva, y con el de esta rama encargado cuanto antes
#   primera-* lo mismo, solo la primera visita
#   perfil   qué código hay detrás de cada parón, en los dos casos
#   marcas-* qué hace el camarote en cada momento de la carga (marcas.mjs), y lo mismo con sus papeles pintados por la tarjeta
#   variantes-* el camarote sin una de sus partes, para saber cuál deja quieta la pantalla (variantes.mjs)
#   traza-*  qué hace cada hilo de Chrome mientras la página está parada (traza.mjs), con esa variante o con «ahora»
#   ventana-* como primera-*, con un Chrome con ventana: sin ella baja a un fotograma por segundo y la «pantalla quieta» engaña
# Se dibuja todo, recortado a un píxel (--punto): estas máquinas no tienen tarjeta gráfica. Los sombreadores se compilan con el Direct3D de verdad.
set -eu
n=nave/web/modulos/nave-unificada; c=capas; W=mio/modulos/camarote/pruebas/windows; L=medidor/carga
node $W/capas.mjs $n $c
# La nave es la 1.9.1. Encima, y en todos los casos igual, lo que ya está hecho para la siguiente: los lienzos pintados por el procesador mientras
# carga, las letras del sistema pedidas en otro hilo, la nave quieta detrás del telón y la sala de máquinas 1.3.2
mkdir -p $c/base/unificada $c/base/modulos/sala-maquinas
cp $L/cpu/unificada/lienzos.js $L/letras/unificada/*.js $L/quieta/unificada/arranque.js $c/base/unificada/
cp sala/modulos/sala-maquinas/*.js $c/base/modulos/sala-maquinas/
medir="node medidor/carga/medir.mjs --nave $n --angle d3d11-warp --nivel ultra --punto --espera 1500 --salida medidas"
case "$1" in
  sola-*)  $medir --caso "ahora=$c/base" --caso "pronto=$c/base+$c/nuevo+$c/pronto" --veces 4 --visitas 2 ;;
  primera-*) $medir --caso "ahora=$c/base" --caso "pronto=$c/base+$c/nuevo+$c/pronto" --veces 4 --visitas 1 ;;
  perfil)  $medir --caso "ahora=$c/base" --caso "pronto=$c/base+$c/nuevo+$c/pronto" --veces 2 --visitas 1 --perfil 100 --lienzos ;;
  variantes-*) node $W/variantes.mjs $c/nuevo $c/variantes; casos=(); for x in google letra sinhtml nada; do casos+=(--caso "$x=$c/base+$c/nuevo+$c/variantes/$x+$c/pronto"); done
    $medir "${casos[@]}" --veces 3 --visitas 1 ;;
  traza-*) node $W/variantes.mjs $c/nuevo $c/variantes; x=${1#traza-}; case $x in *-ventana) export VENTANA=1; x=${x%-ventana} ;; esac
    if [ $x = ahora ]; then capas=$c/base; else capas=$c/base+$c/nuevo+$c/variantes/$x+$c/pronto; fi
    node --max-old-space-size=8000 $W/traza.mjs $n medidas "$1=$capas"; exit 0 ;;
  ventana-*) sed -i 's/headless: true/headless: false/' $L/medir.mjs; grep -c 'headless: false' $L/medir.mjs
    $medir --caso "ahora=$c/base" --caso "pronto=$c/base+$c/nuevo+$c/pronto" --veces 4 --visitas 1 ;;
  marcas-*) casos=(); for x in pronto tarjeta; do node $W/marcas.mjs $c/nuevo $c/marcas-$x $x; casos+=(--caso "$x=$c/base+$c/nuevo+$c/marcas-$x+$c/pronto"); done
    $medir "${casos[@]}" --veces 3 --visitas 2 ;;
esac
node $W/resumen.mjs medidas
