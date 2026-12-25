#!/usr/bin/env bash
# windows.sh <parte>: lo que mide .github/workflows/superficies-windows.yml en una máquina Windows de GitHub: cuatro hilos, sin tarjeta gráfica, con su Chrome y su Direct3D por software (WARP).
# Allí los sombreadores se compilan con el compilador de Windows y le quitan el procesador a la página, que es lo que no se puede ver desde Linux. «antes» es la versión ANTES, «ahora», la de esta carpeta.
#   cortina-1, cortina-2   la misma medida en dos máquinas (no todas van igual de deprisa): cuánto se para la cortina de carga      perfil   qué código hay detrás de cada parón
#   topes-1, topes-2       lo mismo con dos sombreadores en marcha y con uno solo, para saber cuánto pesa eso
#   traza                  qué tiene parado a cada hilo del navegador mientras la cortina no se mueve
set -eu
AQUI=$(cd "$(dirname "$0")" && pwd); ANTES=${ANTES:-8e22f0b8982f3a5706df02796c0177c5184f0dd5}; cd "$AQUI/../../.."; W=${W:-w}; mkdir -p $W/test $W/cmp $W/modulos/superficies $W/modulos/planetas-procedurales $W/saco
sacar() { git fetch -q ${CI:+--depth 1} origin "$1"; git archive FETCH_HEAD "$2" | tar -x -C $W/saco; }  # fuera de GitHub, sin --depth: dejaría cortada la historia de la copia
sacar "$ANTES" modulos/superficies/superficies.js; mv $W/saco/modulos/superficies/superficies.js $W/cmp/antes.js; cp modulos/superficies/superficies.js $W/cmp/ahora.js; cp modulos/superficies/superficies.js $W/modulos/superficies/
sacar claude/project-thread-a3mem9 modulos/planetas-procedurales/planetas.js; mv $W/saco/modulos/planetas-procedurales/planetas.js $W/modulos/planetas-procedurales/; cp -r modulos/superficies/pruebas/* $W/test/
cd $W; echo '{}' > package.json; PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install --no-save --no-package-lock --no-audit --no-fund three@0.160.0 playwright@1.63.0 > npm.log 2>&1 || { cat npm.log; exit 1; }
AHI=$(pwd -W 2>/dev/null || pwd); export DEPS="$AHI/node_modules/three/" PUERTO=${PUERTO:-8795} NODE_NO_WARNINGS=1; [ -n "${ANGLE+x}" ] || export ANGLE=d3d11-warp; node test/server.mjs "$AHI" $PUERTO > servidor.log 2>&1 & S=$!; trap 'kill $S' EXIT; sleep 2
# copias de la de ahora con otro tope de sombreadores en marcha: tope 2
tope() { sed -E "s/Math\.max\(3, Math\.round\(HILOS\(\) \/ 2\)\)/$1/; s/Math\.max\(3, HILOS\(\) - 1\)/$1/" cmp/ahora.js > cmp/tope$1.js; [ "$(grep -c 'HILOS()' cmp/tope$1.js)" = 0 ] || { echo "el tope no se ha cambiado"; exit 1; }; }
A="seed=rocio&tipo=vergel&cal=alta&sonido=1"; B="seed=tizon&tipo=volcanico&cal=alta&sonido=1"
case "$1" in
  topes-*) tope 2; tope 1; CASOS=antes,ahora,tope2,tope1 VECES=${VECES:-5} node test/windows.mjs "$A" ;;
  cortina-*) VECES=${VECES:-5} node test/windows.mjs "$A" "$B" ;;
  perfil) for v in antes ahora antes ahora; do MIN=60 node test/carga.mjs "$A&mod=../../cmp/$v.js"; done ;;
  traza) mkdir -p trazas; for v in ahora antes; do echo "#### $v"; CRUDO=trazas/$v.json CAT=${CAT:-benchmark,viz.surface_lifetime,disabled-by-default-viz.surface_lifetime,disabled-by-default-cc.debug.scheduler,cc.debug.scheduler.frames,gpu.capture,ui} node test/traza.mjs "$A&mod=../../cmp/$v.js"; done; gzip -9 trazas/*.json ;;
esac
