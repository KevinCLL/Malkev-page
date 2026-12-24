#!/bin/sh
# Une las partes de src/ en superficies.js (módulo de un solo fichero para integrar).
#   ./build.sh                         construir
#   ./build.sh nave <ruta a ship.js>   volver a copiar La Malkevnia por fuera desde universo-3d/ship.js y construir
cd "$(dirname "$0")"
if [ "$1" = nave ]; then { sed -n '1,/^   -\{20,\} \*\/$/p' src/14-nave.js | sed -n '1,200p' | awk '/^function /{exit}{print}'; sed -n '/^export default function createShip/,$p' "$2" | sed 's/^export default function createShip(THREE) {/function crearNaveExterior(THREE) {/'; } > src/.nave.tmp && mv src/.nave.tmp src/14-nave.js; fi
cat src/[0-9][0-9]-*.js > superficies.js
node --check superficies.js 2>/dev/null || node -e "import('file://'+process.cwd()+'/superficies.js').catch(e=>{console.error(e.message);process.exit(1)})" 2>&1 | head -5
echo "superficies.js: $(wc -l < superficies.js) líneas, $(wc -c < superficies.js) bytes"
