#!/usr/bin/env bash
# windows.sh <parte> : lo que mide .github/workflows/paseo-windows.yml en una máquina Windows de GitHub.
#   visitas-N   la última nave construida (la de la rama claude/ci-tests-oiy0tm) tal cual y con el módulo de esta rama, con la primera visita y la segunda de cada una, tras un rato en la esclusa
#   directo-N   lo mismo saliendo nada más llegar a la esclusa, como desde el enlace del paseo
#   vuelo-N     lo mismo al tomar los mandos en el puente, para el vuelo libre
#   sistema-N   lo mismo al abrir la cartografía, y cuándo se ve de verdad el sistema
#   bajada-N    lo mismo al bajar a un planeta
#   quieto-N    sin salir: qué se para en los primeros 40 s a bordo, en la esclusa
# La nave con el módulo de esta rama lleva además los parches de parches/, si los hay: arreglos de otros módulos que afectan a los viajes y aún no están en la nave.
# Con ANTES=<commit de esa rama> se comparan dos naves ya construidas y sin tocar: la de ese commit y la última.
# Con NAVE=<commit de esa rama> la última nave es la de ese commit: hace falta cuando los parches son de una nave concreta y puede salir otra mientras tanto.
# Con MIOS=<commit de la rama de trabajo>, en vez de la nave tal cual se compara con los módulos y los parches que había en ese commit. Con SIN=<parche>, además, con todo lo nuevo menos ese parche.
# En los viajes se mide también la vuelta.
# En las pares va antes la que está puesta: lo primero que se mide en una máquina recién encendida sale peor. Las trazas quedan en t/trazas.
set -u
cd "$(dirname "$0")"; AQUI=$PWD; export ANGLE=${ANGLE:-d3d11-warp} NODE_NO_WARNINGS=1; T=t; mkdir -p $T/fuente   # rutas relativas: Git Bash solo traduce la primera de una lista
[ -f package.json ] || echo '{}' > package.json; npm install --no-save --no-package-lock --no-audit --no-fund playwright-core@1.63.0 > npm.log 2>&1 || cat npm.log
trae() { (cd ../../../.. && git fetch -q --depth 1 origin "$1" && git -c core.autocrlf=false archive FETCH_HEAD web/modulos/nave-unificada) | tar -x -C $T/fuente --strip-components=3 && mv $T/fuente "$2" && mkdir -p $T/fuente; }
if [ -n "${ANTES:-}" ]; then trae "$ANTES" $T/como-esta; trae "${NAVE:-claude/ci-tests-oiy0tm}" $T/nueva
else
  trae "${NAVE:-claude/ci-tests-oiy0tm}" $T/como-esta
  # monta <carpeta modulos> <nave nueva> [parche que no se pone]
  monta() { cp -r $T/como-esta "$2"; for m in paseo-espacial vuelo-libre fenomenos; do cp "$1"/$m/*.js "$2"/modulos/$m/; done
    for p in "$1"/paseo-espacial/pruebas/entrada/parches/*.patch; do [ -f "$p" ] && [ "$(basename "$p" .patch)" != "${3:-}" ] && tr -d '\r' < "$p" | patch -p1 -d "$2"; done; }
  monta ../../.. $T/nueva; [ -n "${SIN:-}" ] && monta ../../.. "$T/sin-$SIN" "$SIN"
  if [ -n "${MIOS:-}" ]; then mkdir -p $T/mios; (cd ../../../.. && git fetch -q --depth 1 origin "$MIOS" && git -c core.autocrlf=false archive FETCH_HEAD modulos/paseo-espacial modulos/vuelo-libre modulos/fenomenos) | tar -x -C $T/mios; monta $T/mios/modulos $T/antes; rm -rf $T/como-esta; mv $T/antes $T/como-esta; fi
fi
head -2 $T/como-esta/version.json $T/nueva/version.json
MEDIO=""; [ -d "$T/sin-${SIN:-}" ] && MEDIO=",$T/sin-$SIN"
case "$1" in *[02468]) NAVES=$T/como-esta$MEDIO,$T/nueva ;; *) NAVES=$T/nueva$MEDIO,$T/como-esta ;; esac
case "$1" in
  visitas-*) node entrada.mjs $NAVES --tam 640x360 --espera 8 --ligera --adelanto --volver --detalle --traza $T/trazas ;;
  directo-*) node entrada.mjs $NAVES --tam 640x360 --espera 0.3 --ligera --volver --detalle --traza $T/trazas ;;
  vuelo-*) node entrada.mjs $NAVES --viaje vuelo --tam 640x360 --espera 4 --ligera --volver --detalle --traza $T/trazas ;;
  sistema-*) node entrada.mjs $NAVES --viaje sistema --tam 640x360 --espera 8 --ligera --volver --detalle --traza $T/trazas ;;
  bajada-*) node entrada.mjs $NAVES --viaje superficie --tam 640x360 --espera 4 --ligera --volver --detalle --traza $T/trazas ;;
  quieto-*) node entrada.mjs $NAVES --viaje nada --tam 640x360 --espera 0.3 --mira 40 --ligera --detalle --traza $T/trazas ;;
esac
