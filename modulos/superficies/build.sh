#!/bin/sh
# Une las partes de src/ en superficies.js (módulo de un solo fichero para integrar).
#   ./build.sh                         construir
cd "$(dirname "$0")"
cat src/[0-9][0-9]-*.js > superficies.js
cp superficies.js "${TMPDIR:-/tmp}/_superficies.mjs" && node --check "${TMPDIR:-/tmp}/_superficies.mjs" || echo "¡superficies.js no se puede leer!"; rm -f "${TMPDIR:-/tmp}/_superficies.mjs"
echo "superficies.js: $(wc -l < superficies.js) líneas, $(wc -c < superficies.js) bytes"
