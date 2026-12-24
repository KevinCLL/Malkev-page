#!/usr/bin/env bash
# windows.sh <parte>: lo que mide .github/workflows/cartografia-windows.yml en una máquina Windows sin tarjeta gráfica, con su Chrome y su Direct3D por software (WARP).
# Allí los sombreadores tardan lo que tardan en Windows y las cuentas imposibles dan NaN, como en una tarjeta. Compara la cartografía de la nave construida con la de esta carpeta.
set -u
AQUI=$(cd "$(dirname "$0")" && pwd); NAVE=${NAVE:-nueva/web/modulos/nave-unificada/modulos}
mkdir -p t/modulos/ahora t/modulos/antes; cp -r "$AQUI"/* t/
cp -r "$NAVE/planetas-procedurales" "$NAVE/mundos-exoticos" t/modulos/
cp "$AQUI"/../*.js t/modulos/ahora/; cp "$NAVE"/sistemas-estelares/*.js t/modulos/antes/; cp -r t/modulos/ahora t/modulos/sistemas-estelares
for v in "$AQUI"/variantes/*/; do [ -d "$v" ] || continue; n=$(basename "$v"); cp -r t/modulos/ahora t/modulos/$n; cp "$v"* t/modulos/$n/; done          # copias con algún fichero cambiado, para comparar
cd t; PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install --no-save --no-package-lock --no-audit --no-fund three@0.160.0 playwright@1.63.0 > npm.log 2>&1 || cat npm.log
node servidor.cjs > servidor.log 2>&1 & sleep 2
export ANGLE=${ANGLE:-d3d11-warp} NODE_NO_WARNINGS=1
case "$1" in
  esperas) VECES=4 SEG=3 PUNTO=1 ENTRA=itaca VIAJA=gargantua,crepusculo node espera.cjs previa ahora primero ;;
  exoticos) VECES=4 SEG=4 EXO=1 PUNTO=1 ENTRA=crisol VIAJA=orion,z4 node espera.cjs previa ahora primero ;;
  perfil-*) PERFIL=1 EXO=1 PUNTO=1 ENTRA=crisol VIAJA=orion,z4 SEG=8 node espera.cjs ${1#perfil-} ;;
  traza-exo-*) EXO=1 PUNTO=1 node traza.cjs ${1#traza-exo-} crisol,orion,z4 ;;
  traza-*) PUNTO=1 node traza.cjs ${1#traza-} itaca,gargantua ;;
  negros-*) CUENTAS=blandas EXO=1 W=321 H=201 MOD=${1#negros-} node pixeles.cjs 45 crisol leteo icaro gargantua eclipse itaca despina faro orion ;;
esac
