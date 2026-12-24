#!/usr/bin/env bash
# windows.sh <parte>: lo que mide .github/workflows/cartografia-windows.yml en una máquina Windows sin tarjeta gráfica, con su Chrome y su Direct3D por software (WARP).
# Allí los sombreadores tardan lo que tardan en Windows y las cuentas imposibles dan NaN, como en una tarjeta. Compara la cartografía de la nave construida con la de esta carpeta.
set -u
AQUI=$(cd "$(dirname "$0")" && pwd); NAVE=${NAVE:-nueva/web/modulos/nave-unificada/modulos}
mkdir -p t/modulos/ahora t/modulos/antes; cp -r "$AQUI"/* t/
cp -r "$NAVE/planetas-procedurales" "$NAVE/mundos-exoticos" t/modulos/
cp "$AQUI"/../*.js t/modulos/ahora/; cp "$NAVE"/sistemas-estelares/*.js t/modulos/antes/; cp -r t/modulos/ahora t/modulos/sistemas-estelares
cp -r t/modulos/ahora t/modulos/nave; cp "$NAVE/sistemas-estelares/generador.js" t/modulos/nave/                    # la de aquí tal como irá en la nave: con los nombres del canon, que cambian adónde lleva cada agujero de gusano
for v in "$AQUI"/variantes/*/; do [ -d "$v" ] || continue; n=$(basename "$v"); cp -r t/modulos/ahora t/modulos/$n; cp "$v"* t/modulos/$n/; done          # copias con algún fichero cambiado, para comparar
if [ "$1" = nave ] || [ "$1" = luz ]; then cp -r "$NAVE/.." t/nave-antes; cp -r t/nave-antes t/nave-ahora; cp t/modulos/nave/*.js t/nave-ahora/modulos/sistemas-estelares/; fi          # la nave entera, con su cartografía y con la de aquí
cd t; PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install --no-save --no-package-lock --no-audit --no-fund three@0.160.0 playwright@1.63.0 > npm.log 2>&1 || cat npm.log
node servidor.cjs > servidor.log 2>&1 & sleep 2
export ANGLE=${ANGLE:-d3d11-warp} NODE_NO_WARNINGS=1
case "$1" in
  esperas) VECES=4 SEG=3 PUNTO=1 ENTRA=itaca VIAJA=gargantua,crepusculo node espera.cjs antes nave ;;
  exoticos) VECES=4 SEG=4 EXO=1 PUNTO=1 ENTRA=crisol VIAJA=orion,z4 node espera.cjs antes nave ;;
  cruce) VECES=4 SEG=6 EXO=1 PUNTO=1 ENTRA=itaca VIAJA= node espera.cjs antes nave; for m in antes nave; do SEG=6 EXO=1 PUNTO=1 node traza.cjs $m itaca,cruza; done ;;
  nave) for v in antes:8941 ahora:8942; do node servidor.cjs ${v#*:} nave-${v%:*} > servidor-${v%:*}.log 2>&1 & done; sleep 2
    for vez in 1 2; do for v in antes:8941 ahora:8942; do echo "== la nave, ${v%:*}"; FOTO=0 SEG=4 PUERTO=${v#*:} node nave.cjs cruce | cut -c1-900; done; done ;;
  luz) sed -i 's/WebGL3DRenderTarget(COLS, ROWS, NY \* 6)/WebGL3DRenderTarget(COLS, ROWS, NY * 6, { depthBuffer: false })/' nave-ahora/modulos/iluminacion/sondas.js; grep -n "WebGL3DRenderTarget" nave-*/modulos/iluminacion/sondas.js
    for v in antes:8941 ahora:8942; do node servidor.cjs ${v#*:} nave-${v%:*} > servidor-${v%:*}.log 2>&1 & done; sleep 2
    for v in antes:8941 ahora:8942; do echo "== la luz, ${v%:*}"; node visita-luz.cjs http://localhost:${v#*:}/index.html --preset ultra --salas puente,biblioteca --ancho 960 --alto 540 --fotogramas 3 --limpia --sin-captura --out fotos/${v%:*} | cut -c1-400; done ;;
  perfil-*) PERFIL=1 EXO=1 PUNTO=1 ENTRA=crisol VIAJA=orion,z4 SEG=8 node espera.cjs ${1#perfil-} ;;
  traza-exo-*) EXO=1 PUNTO=1 node traza.cjs ${1#traza-exo-} crisol,orion,z4 ;;
  traza-*) PUNTO=1 node traza.cjs ${1#traza-} itaca,gargantua ;;
  negros-*) CUENTAS=blandas EXO=1 W=321 H=201 MOD=${1#negros-} node pixeles.cjs 45 crisol leteo icaro gargantua eclipse itaca despina faro orion ;;
esac
