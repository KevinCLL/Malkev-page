#!/usr/bin/env bash
# windows.sh <parte> : lo que mide .github/workflows/paseo-windows.yml en una máquina Windows de GitHub.
#   visitas-N   la nave de la web (rama claude/astro-malkevnia-6z0vp0) tal cual y con el módulo de esta rama, con la primera visita y la segunda de cada una, tras un rato en la esclusa
#   directo-N   lo mismo saliendo nada más llegar a la esclusa, como desde el enlace del paseo
set -u
cd "$(dirname "$0")"; AQUI=$PWD; export ANGLE=${ANGLE:-d3d11-warp} NODE_NO_WARNINGS=1; T=t; mkdir -p $T/fuente   # rutas relativas: Git Bash solo traduce la primera de una lista
[ -f package.json ] || echo '{}' > package.json; npm install --no-save --no-package-lock --no-audit --no-fund playwright-core@1.63.0 > npm.log 2>&1 || cat npm.log
(cd ../../../.. && git fetch -q --depth 1 origin claude/astro-malkevnia-6z0vp0 && git archive FETCH_HEAD web/modulos/nave-unificada) | tar -x -C $T/fuente --strip-components=3
mv $T/fuente $T/como-esta; cp -r $T/como-esta $T/nueva; cp ../../*.js $T/nueva/modulos/paseo-espacial/; head -2 $T/como-esta/version.json
case "$1" in
  visitas-*) node entrada.mjs $T/nueva,$T/como-esta --tam 640x360 --espera 12 --detalle ;;
  directo-*) node entrada.mjs $T/nueva,$T/como-esta --tam 640x360 --espera 0.3 --detalle ;;
esac
