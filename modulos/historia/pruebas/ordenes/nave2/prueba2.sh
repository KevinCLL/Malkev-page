#!/bin/bash
# prueba2.sh: sirve CARPETA (dist3) en PUERTO (8126) mientras dura lo que se le pida, y lo apaga
node /home/user/Malkev-page/modulos/nave-2.0/pruebas/servidor.mjs ${CARPETA:-/home/user/trabajo/nave2/dist3} ${PUERTO:-8126} >/dev/null 2>&1 & S=$!
trap 'kill $S 2>/dev/null' EXIT
for i in $(seq 1 60); do curl -s -o /dev/null http://127.0.0.1:${PUERTO:-8126}/version.json && break; sleep .25; done; "$@"
