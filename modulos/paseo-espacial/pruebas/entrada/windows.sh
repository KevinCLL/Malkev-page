#!/usr/bin/env bash
# windows.sh <parte> : lo que mide .github/workflows/paseo-windows.yml en una máquina Windows de GitHub.
#   visitas-N   la última nave construida (la de la rama claude/ci-tests-oiy0tm) tal cual y con el módulo de esta rama, con la primera visita y la segunda de cada una, tras un rato en la esclusa
#   directo-N   lo mismo saliendo nada más llegar a la esclusa, como desde el enlace del paseo
#   vuelo-N     lo mismo al tomar los mandos en el puente, para el vuelo libre
#   quieto-N    sin salir: qué se para en los primeros 40 s a bordo, en la esclusa
# La nave con el módulo de esta rama lleva además los parches de parches/, si los hay: arreglos de otros módulos que afectan a los viajes y aún no están en la nave.
# Con ANTES=<commit de esa rama> se comparan dos naves ya construidas y sin tocar: la de ese commit y la última.
# En los viajes se mide también la vuelta.
# En las pares va antes la que está puesta: lo primero que se mide en una máquina recién encendida sale peor. Las trazas quedan en t/trazas.
set -u
cd "$(dirname "$0")"; AQUI=$PWD; export ANGLE=${ANGLE:-d3d11-warp} NODE_NO_WARNINGS=1; T=t; mkdir -p $T/fuente   # rutas relativas: Git Bash solo traduce la primera de una lista
[ -f package.json ] || echo '{}' > package.json; npm install --no-save --no-package-lock --no-audit --no-fund playwright-core@1.63.0 > npm.log 2>&1 || cat npm.log
trae() { (cd ../../../.. && git fetch -q --depth 1 origin "$1" && git -c core.autocrlf=false archive FETCH_HEAD web/modulos/nave-unificada) | tar -x -C $T/fuente --strip-components=3 && mv $T/fuente "$2" && mkdir -p $T/fuente; }
if [ -n "${ANTES:-}" ]; then trae "$ANTES" $T/como-esta; trae claude/ci-tests-oiy0tm $T/nueva
else
  trae claude/ci-tests-oiy0tm $T/como-esta; cp -r $T/como-esta $T/nueva; for m in paseo-espacial vuelo-libre fenomenos; do cp ../../../$m/*.js $T/nueva/modulos/$m/; done
  for p in parches/*.patch; do [ -f "$p" ] && tr -d '\r' < "$p" | patch -p1 -d $T/nueva; done
fi
head -2 $T/como-esta/version.json $T/nueva/version.json
case "$1" in *[02468]) NAVES=$T/como-esta,$T/nueva ;; *) NAVES=$T/nueva,$T/como-esta ;; esac
case "$1" in
  visitas-*) node entrada.mjs $NAVES --tam 640x360 --espera 8 --ligera --adelanto --volver --detalle --traza $T/trazas ;;
  directo-*) node entrada.mjs $NAVES --tam 640x360 --espera 0.3 --ligera --volver --detalle --traza $T/trazas ;;
  vuelo-*) node entrada.mjs $NAVES --viaje vuelo --tam 640x360 --espera 4 --ligera --volver --detalle --traza $T/trazas ;;
  quieto-*) node entrada.mjs $NAVES --viaje nada --tam 640x360 --espera 0.3 --mira 40 --ligera --detalle --traza $T/trazas ;;
esac
