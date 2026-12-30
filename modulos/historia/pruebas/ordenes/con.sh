#!/bin/bash
# con.sh ORDEN…: sirve la historia en el 8123 mientras dura la orden, y lo apaga al acabar
cd /home/user/Malkev-page || exit 1
node modulos/historia/pruebas/servir.mjs 8123 >/dev/null 2>&1 & S=$!
trap 'kill $S 2>/dev/null' EXIT
sleep 0.6; cd "${DONDE:-/home/user/Malkev-page/modulos/historia}" || exit 1
"$@"
