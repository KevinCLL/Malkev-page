#!/usr/bin/env bash
# Lo que hace .github/workflows/medir-sala.yml en cada máquina con Windows, desde la raíz del repositorio: la nave 1.9.3 (en nave/) contra la misma con
# el programa común de la luz (temporal/luz-comun, que se deja en luz/). Cada máquina se lleva una parte:
#   carga-1, -2, -3   la carga entera, tres visitas seguidas, tres veces y alternando; tres máquinas, porque no todas van igual de deprisa.
#                     Mide la herramienta del hilo de la carga (carga-ajena/)
#   coste             lo que cuesta pintar cada sala con los materiales juntos y sueltos, en el mismo fotograma
#   ultra-1, alto-2…  si las salas salen iguales, vistas desde cuatro lados
#   cambios-ultra…    lo mismo después de cambiar de nivel a bordo y de apagar y encender la luz
set -eu
parte=${1:?falta la parte} pruebas=modulos/sala-maquinas/pruebas three=modulos/sala-maquinas/node_modules/three nave=nave/web/modulos/nave-unificada
mkdir -p medidas luz/modulos/iluminacion luz/modulos/libreria-3d
cp temporal/luz-comun/*.js luz/modulos/iluminacion/
python temporal/luz-comun/libros.py $nave/modulos/libreria-3d/libreria-3d.js luz/modulos/libreria-3d/libreria-3d.js
grep -q "vestirInstancias" luz/modulos/iluminacion/motor.js; grep -q "VERSION = '1.9.3'" $nave/unificada/capa.js; test -f $nave/modulos/iluminacion/glsl.js
unas=puente,recreativa,biblioteca,maquinas,pasillo otras=proyeccion,juegos,camarote,esclusa,bitacora,ordenador
iguales() { node $pruebas/luz-iguales.mjs "$nave+luz" --three $three --nivel $1 --salas $2 --fotos medidas/fotos | tee medidas/iguales-$parte.txt; }
case $parte in
  carga-*)
    node carga-ajena/carga/medir.mjs --nave $nave --angle d3d11-warp --nivel ultra --punto --caso antes --caso comun=luz --veces 3 --visitas 3 --salida medidas/carga > medidas/carga.txt || true
    grep -E "^──|FALLO|ERROR" medidas/carga.txt | cut -c1-220; node carga-ajena/carga/resumen.mjs medidas/carga/tabla.json | tee medidas/carga-resumen.txt ;;
  coste) for n in ultra medio; do node $pruebas/luz-coste.mjs "$nave+luz" --three $three --nivel $n --salas recreativa,puente,maquinas --ancho 640 --alto 360 --vueltas 4 | tee medidas/coste-$n.txt; done ;;
  cambios-*) for s in puente recreativa; do node $pruebas/luz-cambios.mjs "$nave+luz" --three $three --nivel ${parte#cambios-} --salas $s --salida medidas/huella-$s.json | tee medidas/$parte-$s.txt; done ;;
  medio | bajo) iguales $parte $unas,$otras ;;
  *-1) iguales ${parte%-1} $unas ;;
  *-2) iguales ${parte%-2} $otras ;;
esac
