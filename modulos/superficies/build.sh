#!/bin/sh
# Une las partes de src/ en superficies.js (módulo de un solo fichero para integrar).
cd "$(dirname "$0")"
cat src/[0-9][0-9]-*.js > superficies.js
node --check superficies.js 2>/dev/null || node -e "import('file://'+process.cwd()+'/superficies.js').catch(e=>{console.error(e.message);process.exit(1)})" 2>&1 | head -5
echo "superficies.js: $(wc -l < superficies.js) líneas, $(wc -c < superficies.js) bytes"
