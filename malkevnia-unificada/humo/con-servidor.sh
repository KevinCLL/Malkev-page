#!/bin/sh
# Sirve una carpeta solo mientras dura una orden:   humo/con-servidor.sh dist 8810 node humo/visita.cjs http://127.0.0.1:8810/index.html …
# Si el puerto ya responde, usa el que hay. Varias órdenes a la vez pueden compartirlo: lo apaga la que lo encendió.
carpeta=$1; puerto=$2; shift 2
if curl -s -o /dev/null "http://127.0.0.1:$puerto/"; then exec "$@"; fi
(cd "$carpeta" && exec python3 -m http.server "$puerto" >/dev/null 2>&1) & s=$!
for i in 1 2 3 4 5 6 7 8 9 10; do curl -s -o /dev/null "http://127.0.0.1:$puerto/" && break; sleep .3; done
"$@"; r=$?; kill $s 2>/dev/null; exit $r
