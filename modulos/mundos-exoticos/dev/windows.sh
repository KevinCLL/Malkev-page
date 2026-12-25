#!/usr/bin/env bash
# windows.sh <parte> : lo que mide .github/workflows/atlas-windows.yml en una máquina Windows de GitHub, sin tarjeta gráfica pero con su Chrome y su Direct3D por software (WARP):
# los sombreadores tardan lo que tardan en Windows y las cuentas imposibles dan NaN, como en una tarjeta. «antes» es el atlas de la nave 1.8.
#   saltos          tres vueltas alternando antes y ahora: cuánto se para la imagen al abrir y al viajar     detalle-ahora, detalle-antes   una vuelta, con la causa de cada parón
#   bloques         los mundos de bloques, que en la 1.8 hacían compilar otro sombreador en cada malla         ventana                        fotogramas en negro al cambiar el tamaño
#   aviso           los siete segundos siguientes a llegar: ahí sale el primer aviso y se prepara el mundo siguiente
#   paneles         en una ventana de 1280: lo que compila Chrome para los paneles, y cuánto para la imagen. «sin-ensayo» es el atlas nuevo antes de ensayarlos detrás de la cortina,
#                   y «contando», el que daba el ensayo por hecho a los tres fotogramas en vez de esperar a verlos en pantalla
#   negros-1…3      recorre los 42 tipos, un tercio cada una, y busca cuadrados negros y píxeles rotos        rotos-1…3                      lo mismo, mundo a mundo y sin la red de seguridad
set -u
cd "$(dirname "$0")/.."; T=t; ANTES=${ANTES:-413c72e31110f90e116837c6780f795f1abd7a9c}; export ANGLE=${ANGLE:-d3d11-warp} NODE_NO_WARNINGS=1
[ -f package.json ] || echo '{}' > package.json; npm install --no-save --no-package-lock --no-audit --no-fund playwright-core@1.63.0 > npm.log 2>&1 || cat npm.log
bash dev/preparar.sh || true
mkdir -p $T/ahora $T/antes; cp -r ./*.js tipos miniaturas.webp $T/ahora/
case "$1" in *antes*|saltos|bloques|aviso) (cd ../.. && git fetch -q --depth 1 origin "$ANTES" && git archive "$ANTES" modulos/mundos-exoticos) | tar -x -C $T/antes --strip-components=2 ;; esac
if [ "$1" = paneles ]; then for x in "contando 05bff61181da41e4b224d1008e214e725dc5c6ea" "sin-ensayo 7c36726dd7d70ec4bbd892ff8b80e6fada70f71c"; do set -- "$1" $x; mkdir -p $T/$2; (cd ../.. && git fetch -q --depth 1 origin "$3" && git archive "$3" modulos/mundos-exoticos) | tar -x -C $T/$2 --strip-components=2; done; fi
case "$1" in
  saltos) node dev/trazas.mjs $T/antes,$T/ahora --veces 3 ;;
  bloques) node dev/trazas.mjs $T/antes,$T/ahora --veces 2 --min 20 --pasos "abrir; ir pixelado--b2; ir pixelado--a1; ir geoda--a1; ir pixelado--c3" ;;
  ventana) node dev/ventana-test.mjs ;;
  aviso) node dev/trazas.mjs $T/antes,$T/ahora --veces 3 --mira 7 --min 20 --pasos "abrir" ;;
  detalle-*) node dev/trazas.mjs $T/${1#detalle-} --detalle --pasos "abrir; sig; sig; mirar; otra; civ 4; campo; lunas 5; atras; ir geoda--d4; ir grieta--b2" ;;
  paneles) node dev/trazas.mjs $T/sin-ensayo,$T/contando,$T/ahora --veces 3 --w 1280 --h 720 --mira 4 --pasos "abrir; sig" ;;
  negros-*) node dev/negros.mjs --parte ${1#negros-}/3 ;;
  rotos-*) P=2 node dev/banco.mjs rotos singuardia todos a1,d4 dia,cerca parte=${1#rotos-}/3 w=257 h=257 ;;
esac
