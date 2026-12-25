#!/usr/bin/env bash
# Lo que hace .github/workflows/medir-sala.yml en cada máquina con Windows, desde la raíz del repositorio: la nave 1.9.4 (en nave/) con el programa
# común de la luz por encima (temporal/luz-comun/encima), y sobre ella la sala 1.3.4 (en sala-antes/) contra la de esta rama. Cada máquina, una parte:
#   carga-1, -2, -3   la carga entera, dos visitas seguidas, cuatro veces y alternando; tres máquinas, porque no todas van igual de deprisa.
#                     Mide la herramienta del hilo de la carga (carga-ajena/)
#   sala-ultra…       si la sala sale igual, vista desde cuatro lados y con ocho vistas de cerca, abriendo una nave detrás de otra
#   libros-ultra…     lo mismo con la biblioteca, sin el parche de los libros (temporal/luz-comun/libros.py) y con él
set -eu
parte=${1:?falta la parte} pruebas=modulos/sala-maquinas/pruebas three=modulos/sala-maquinas/node_modules/three nave=nave/web/modulos/nave-unificada
mkdir -p medidas antes/modulos ahora/modulos sinlibros/modulos/libreria-3d
for d in antes ahora; do cp -r temporal/luz-comun/encima/modulos/. $d/modulos/; mkdir -p $d/modulos/sala-maquinas; done
cp sala-antes/modulos/sala-maquinas/*.js antes/modulos/sala-maquinas/; cp modulos/sala-maquinas/*.js ahora/modulos/sala-maquinas/
cp $nave/modulos/libreria-3d/libreria-3d.js sinlibros/modulos/libreria-3d/
grep -q "VERSION = '1.9.4'" $nave/unificada/capa.js; grep -q "VERSION = '1.3.4'" antes/modulos/sala-maquinas/sala-maquinas.js; grep -q "VERSION = '1.3.5'" ahora/modulos/sala-maquinas/sala-maquinas.js
grep -q "vestirInstancias" ahora/modulos/iluminacion/motor.js; ! cmp -s sinlibros/modulos/libreria-3d/libreria-3d.js ahora/modulos/libreria-3d/libreria-3d.js
case $parte in
  carga-*)
    node carga-ajena/carga/medir.mjs --nave $nave --angle d3d11-warp --nivel ultra --punto --caso antes=antes --caso ahora=ahora --veces 4 --visitas 2 --salida medidas/carga > medidas/carga.txt || true
    grep -E "^──|FALLO|ERROR" medidas/carga.txt | cut -c1-220; node carga-ajena/carga/resumen.mjs medidas/carga/tabla.json | tee medidas/carga-resumen.txt ;;
  sala-*)
    node $pruebas/dos-naves.mjs "$nave+antes" "$nave+ahora" --three $three --nivel ${parte#sala-} --salas maquinas --fotos medidas/fotos \
      --vistas 9.2:12:90:0,7.5:6.5:-50:0,4.4:9.2:56:-10,8:17.5:-98:0,4.5:4:48:0,3.6:13.8:42:-20,8.5:9:0:-50,4.6:19.8:131:0 | tee medidas/$parte.txt ;;
  libros-*)
    node $pruebas/dos-naves.mjs "$nave+ahora+sinlibros" "$nave+ahora" --three $three --nivel ${parte#libros-} --salas biblioteca --giros 90,180 --fotos medidas/fotos \
      --vistas 24:18.5:90:0,23.5:17.9:90:5,23.5:19.2:90:-25,23.3:16.9:155:-10 | tee medidas/$parte.txt ;;
esac
