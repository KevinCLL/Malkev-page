#!/bin/bash
# Une las piezas de la fuente en ../camarote.js (el orden importa) y comprueba la sintaxis.
set -e
cd "$(dirname "$0")"
cat a-datos.js a2-poso.js a3-letra.js b-cuadros.js c-sistemas.js d1-taller.js d2-materiales.js d3-muebles.js d4-piezas.js e1-montaje-sala.js e2-init.js > ../camarote.js
t=$(mktemp --suffix=.mjs); cp ../camarote.js "$t"; node --check "$t"; rm -f "$t"; echo "camarote.js listo"
