#!/bin/bash
# todos.sh grupo…: cada argumento es una lista de «cap:robot» separada por comas, y va en su navegador
cd /home/user/Malkev-page/modulos/historia; S=${SALE:-/home/user/trabajo/medias}; mkdir -p $S; i=0
for g in "$@"; do i=$((i+1)); timeout ${TOPE:-560} node pruebas/a-medias.cjs http://localhost:8123 $S ${g//,/ } > $S/sale-$i.txt 2>&1 & done; wait
