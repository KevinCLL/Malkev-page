#!/usr/bin/env bash
# windows.sh <parte>: lo que mide .github/workflows/cartografia-windows.yml en una máquina Windows sin tarjeta gráfica, con su Chrome y su Direct3D por software (WARP).
# Allí los sombreadores tardan lo que tardan en Windows y las cuentas imposibles dan NaN, como en una tarjeta. Compara la cartografía de la nave construida con la de esta carpeta.
set -u
AQUI=$(cd "$(dirname "$0")" && pwd); NAVE=${NAVE:-nueva/web/modulos/nave-unificada/modulos}
mkdir -p t/modulos/ahora t/modulos/antes; cp -r "$AQUI"/* t/
cp -r "$NAVE/planetas-procedurales" "$NAVE/mundos-exoticos" t/modulos/
cp "$AQUI"/../*.js t/modulos/ahora/; cp "$NAVE"/sistemas-estelares/*.js t/modulos/antes/; cp -r t/modulos/ahora t/modulos/sistemas-estelares
cp -r t/modulos/ahora t/modulos/nave                    # la de aquí tal como irá en la nave: con los nombres del canon, que cambian adónde lleva cada agujero de gusano
node -e "const f = require('fs'), [de, a] = process.argv.slice(1), corta = (p) => { const t = f.readFileSync(p, 'utf8'), i = t.indexOf('/*  Nombres'), j = t.indexOf('/*  Catálogo de estrellas'); return [t.slice(0, i), t.slice(i, j), t.slice(j)]; }, n = corta(de), m = corta(a); f.writeFileSync(a, m[0] + n[1] + m[2]);" "$NAVE/sistemas-estelares/generador.js" t/modulos/nave/generador.js
for v in "$AQUI"/variantes/*/; do [ -d "$v" ] || continue; n=$(basename "$v"); cp -r t/modulos/ahora t/modulos/$n; cp "$v"* t/modulos/$n/; done          # copias con algún fichero cambiado, para comparar
case "$1" in nave|mudos-nave|mudos-hlsl) cp -r "$NAVE/.." t/nave-antes; cp -r t/nave-antes t/nave-ahora; cp t/modulos/nave/*.js t/nave-ahora/modulos/sistemas-estelares/
  [ -z "${PASOS:-}" ] || { cp -r t/nave-ahora t/nave-pasos; node "$AQUI/pasos-otros.cjs" t/nave-pasos/modulos; } ;; esac          # la nave entera, con su cartografía y con la de aquí
cd t; PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install --no-save --no-package-lock --no-audit --no-fund three@0.160.0 playwright@1.63.0 > npm.log 2>&1 || cat npm.log
node servidor.cjs > servidor.log 2>&1 & sleep 2
export ANGLE=${ANGLE:-d3d11-warp} NODE_NO_WARNINGS=1
case "$1" in
  esperas) VECES=4 SEG=3 PUNTO=1 ENTRA=itaca VIAJA=gargantua,crepusculo node espera.cjs antes nave ;;
  exoticos) VECES=4 SEG=4 EXO=1 PUNTO=1 ENTRA=crisol VIAJA=orion,z4 node espera.cjs antes nave ;;
  cruce) VECES=4 SEG=6 EXO=1 PUNTO=1 ENTRA=itaca VIAJA= node espera.cjs antes nave; for m in antes nave; do SEG=6 EXO=1 PUNTO=1 node traza.cjs $m itaca,cruza; done ;;
  nave) for v in antes:8941 ahora:8942 ${PASOS:+pasos:8943}; do node servidor.cjs ${v#*:} nave-${v%:*} > servidor-${v%:*}.log 2>&1 & done; sleep 2
    for vez in 1 2; do for v in antes:8941 ahora:8942 ${PASOS:+pasos:8943}; do echo "== la nave, ${v%:*}"; FOTO=0 SEG=3 PUERTO=${v#*:} node nave.cjs cruce | grep -v "consola {" | cut -c1-900; done; done ;;
  mudos-carto) DEPURAR=1 node mudos.cjs carto ;;
  mudos-*) sed -i 's/WebGL3DRenderTarget(COLS, ROWS, NY \* 6)/WebGL3DRenderTarget(COLS, ROWS, NY * 6, { depthBuffer: false })/' nave-ahora/modulos/iluminacion/sondas.js          # hasta la 1.9.1: sus 256 avisos taparían los demás
    node servidor.cjs 8942 nave-ahora > servidor-ahora.log 2>&1 & sleep 2; if [ "$1" = mudos-nave ]; then PUERTO=8942 node mudos.cjs nave; else DEPURAR=1 SEG=3 PUERTO=8942 node mudos.cjs nave puente universo sistema-itaca; fi ;;
  perfil-*) PERFIL=1 EXO=1 PUNTO=1 ENTRA=crisol VIAJA=orion,z4 SEG=8 node espera.cjs ${1#perfil-} ;;
  traza-exo-*) EXO=1 PUNTO=1 node traza.cjs ${1#traza-exo-} crisol,orion,z4 ;;
  traza-*) PUNTO=1 node traza.cjs ${1#traza-} itaca,gargantua ;;
  negros-*) CUENTAS=blandas EXO=1 W=321 H=201 MOD=${1#negros-} node pixeles.cjs 45 crisol leteo icaro gargantua eclipse itaca despina faro orion ;;
esac
