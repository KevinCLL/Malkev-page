#!/usr/bin/env bash
# Lo que mide .github/workflows/medir-camarote.yml en cada máquina; $1 es la parte. Se lanza desde la carpeta que contiene mio/, nave/ y medidor/.
#   sola-*   la nave con el camarote que lleva, y con el de esta rama encargado cuanto antes
#   primera-* lo mismo, solo la primera visita
#   perfil   qué código hay detrás de cada parón, en los dos casos
#   marcas-* qué hace el camarote en cada momento de la carga (marcas.mjs), y lo mismo con sus papeles pintados por la tarjeta
#   variantes-* el camarote sin una de sus partes, para saber cuál deja quieta la pantalla (variantes.mjs)
#   traza-*  qué hace cada hilo de Chrome mientras la página está parada (traza.mjs), con esa variante o con «ahora»
#   trazas-* cuatro cargas seguidas con ventana, con el camarote nuevo y las recreativas esperando: para cazar un parón que solo sale a veces
#   espera-* ventana-* con y sin las recreativas esperando a que la nave esté lista: pintan en la tarjeta con la cola llena
#   cortina-* ventana-* con lo nuevo, sin y con la barra de la pantalla de carga movida por el compositor, dos visitas
#   trazas-cortina-* como trazas-*, alternando sin y con esa barra
#   brillo-* cuánto cuesta el brillo de esa barra en una máquina sin tarjeta: sin la barra nueva, con ella sin brillo, con un brillo que descansa y con uno seguido
#   pasos-*  sin la barra nueva, con ella moviéndose hasta el final y con ella a pasos mientras la nave dibuja cada sala (la que queda), dos visitas
#   final-*  ventana-* con las tres versiones que cuentan (la de la nave, el camarote nuevo, y además las recreativas esperando), dos visitas
#   detras-* la nave cargándose dormida detrás de otra página, como la adelanta la web, con el camarote que lleva y con el de esta rama (detras.mjs)
#   cierre-* la nave a la vista, con el hilo de las texturas del camarote abierto hasta que nadie mira y cerrado nada más acabar, dos visitas
#   ventana-* como primera-*, con un Chrome con ventana: sin ella baja a un fotograma por segundo y la «pantalla quieta» engaña
# Se dibuja todo, recortado a un píxel (--punto): estas máquinas no tienen tarjeta gráfica. Los sombreadores se compilan con el Direct3D de verdad.
set -eu
n=nave/web/modulos/nave-unificada; c=capas; W=mio/modulos/camarote/pruebas/windows; L=medidor/carga
medir="node medidor/carga/medir.mjs --nave $n --angle d3d11-warp --nivel ultra --punto --espera 1500 --salida medidas"
case "$1" in
  detras-*) mkdir -p $c/antes $c/ahora/modulos/camarote; cp mio/modulos/camarote/camarote.js $c/ahora/modulos/camarote/
    VENTANA=1 node $W/detras.mjs $n medidas 5 "antes=$c/antes" "ahora=$c/ahora"; exit 0 ;;
  cierre-*) mkdir -p $c/{aparca,cierra}/modulos/camarote; cp mio/modulos/camarote/camarote.js $c/aparca/modulos/camarote/
    sed 's/const cerrarParados = () => { if (!nadieMira()) return; /const cerrarParados = () => { /' mio/modulos/camarote/camarote.js > $c/cierra/modulos/camarote/camarote.js; ! cmp -s $c/{aparca,cierra}/modulos/camarote/camarote.js
    sed -i 's/headless: true/headless: false/' $L/medir.mjs
    $medir --caso "aparca=$c/aparca" --caso "cierra=$c/cierra" --veces 4 --visitas 2; node $W/resumen.mjs medidas; exit 0 ;;
esac
# La nave es la 1.9.2 tal como se publicó (en detras-* y cierre-*, la 1.9.4). `base` es una capa vacía: ahí iría lo que aún no lleve la nave y haya que poner en todos los casos
mkdir -p $c/base
node $W/capas.mjs $n $c $c/base
python $W/recreativas-esperan.py $c/espera/modulos/recreativas; python $W/cortina-de-carga.py $c/cortina
todo=$c/base+$c/nuevo+$c/pronto+$c/espera
case "$1" in
  sola-*)  $medir --caso "ahora=$c/base" --caso "pronto=$c/base+$c/nuevo+$c/pronto" --veces 4 --visitas 2 ;;
  primera-*) $medir --caso "ahora=$c/base" --caso "pronto=$c/base+$c/nuevo+$c/pronto" --veces 4 --visitas 1 ;;
  perfil)  $medir --caso "ahora=$c/base" --caso "pronto=$c/base+$c/nuevo+$c/pronto" --veces 2 --visitas 1 --perfil 100 --lienzos ;;
  variantes-*) node $W/variantes.mjs $c/nuevo $c/variantes; casos=(); for x in google letra sinhtml nada; do casos+=(--caso "$x=$c/base+$c/nuevo+$c/variantes/$x+$c/pronto"); done
    $medir "${casos[@]}" --veces 3 --visitas 1 ;;
  traza-*) node $W/variantes.mjs $c/nuevo $c/variantes; x=${1#traza-}; case $x in *-ventana) export VENTANA=1; x=${x%-ventana} ;; esac
    case $x in ahora) capas=$c/base ;; pronto) capas=$c/base+$c/nuevo+$c/pronto ;; espera) capas=$c/base+$c/nuevo+$c/pronto+$c/espera ;; *) capas=$c/base+$c/nuevo+$c/variantes/$x+$c/pronto ;; esac
    node --max-old-space-size=8000 $W/traza.mjs $n medidas "$1=$capas"; exit 0 ;;
  trazas-cortina-*) for i in 1 2; do for x in sin con; do k=$todo; [ $x = con ] && k=$todo+$c/cortina; VENTANA=1 node --max-old-space-size=8000 $W/traza.mjs $n medidas "$x$i=$k" || true; done; done; exit 0 ;;
  trazas-*) for i in 1 2 3 4; do VENTANA=1 node --max-old-space-size=8000 $W/traza.mjs $n medidas "carga$i=$c/base+$c/nuevo+$c/pronto+$c/espera" || true; done; exit 0 ;;
  ventana-*) sed -i 's/headless: true/headless: false/' $L/medir.mjs; grep -c 'headless: false' $L/medir.mjs
    $medir --caso "ahora=$c/base" --caso "pronto=$c/base+$c/nuevo+$c/pronto" --veces 4 --visitas 1 ;;
  final-*) sed -i 's/headless: true/headless: false/' $L/medir.mjs
    $medir --caso "ahora=$c/base" --caso "pronto=$c/base+$c/nuevo+$c/pronto" --caso "pronto-espera=$c/base+$c/nuevo+$c/pronto+$c/espera" --veces 3 --visitas 2 ;;
  espera-*) sed -i 's/headless: true/headless: false/' $L/medir.mjs
    $medir --caso "ahora=$c/base" --caso "ahora-espera=$c/base+$c/espera" --caso "pronto=$c/base+$c/nuevo+$c/pronto" --caso "pronto-espera=$c/base+$c/nuevo+$c/pronto+$c/espera" --veces 3 --visitas 1 ;;
  cortina-*) sed -i 's/headless: true/headless: false/' $L/medir.mjs
    $medir --caso "sin=$todo" --caso "con=$todo+$c/cortina" --veces 4 --visitas 2 ;;
  brillo-*) sed -i 's/headless: true/headless: false/' $L/medir.mjs; h=unificada/hud.js; for x in liso reposo; do cp -r $c/cortina $c/$x; done
    sed -i 's/animation:mk-brillo 2.4s cubic-bezier(.5,0,.5,1) infinite/animation:none/' $c/liso/$h; grep -c 'animation:none;will-change' $c/liso/$h
    sed -i 's/animation:mk-brillo 2.4s/animation:mk-brillo 3.2s/; s/@keyframes mk-brillo{to{/@keyframes mk-brillo{50%,to{/' $c/reposo/$h; grep -c 'mk-brillo 3.2s\|mk-brillo{50%,to{' $c/reposo/$h
    $medir --caso "sin=$todo" --caso "liso=$todo+$c/liso" --caso "reposo=$todo+$c/reposo" --caso "seguido=$todo+$c/cortina" --veces 3 --visitas 2 ;;
  pasos-*) sed -i 's/headless: true/headless: false/' $L/medir.mjs; cp -r $c/cortina $c/siempre; sed -i 's/const DIBUJA = .85;/const DIBUJA = 2;/' $c/siempre/unificada/hud.js; grep -c 'DIBUJA = 2;' $c/siempre/unificada/hud.js
    $medir --caso "sin=$todo" --caso "siempre=$todo+$c/siempre" --caso "pasos=$todo+$c/cortina" --veces 4 --visitas 2 ;;
  marcas-*) casos=(); for x in pronto tarjeta; do node $W/marcas.mjs $c/nuevo $c/marcas-$x $x; casos+=(--caso "$x=$c/base+$c/nuevo+$c/marcas-$x+$c/pronto"); done
    $medir "${casos[@]}" --veces 3 --visitas 2 ;;
esac
node $W/resumen.mjs medidas
