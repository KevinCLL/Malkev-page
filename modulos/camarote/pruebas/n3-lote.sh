#!/bin/bash
# siesta y vistas dentro de la nave, dos navegadores a la vez.   n3-lote.sh <pc|movil>
S=/tmp/claude-0/-home-user/7c7aa494-2287-57f4-9c60-65f56fc7648b/scratchpad; cd $S/prueba; mkdir -p $S/logs
timeout 840 node n3.mjs ${2:-medio} n3-$1 $1 vistas > $S/logs/n3-$1-vistas.log 2>&1 &
timeout 840 node n3.mjs ${2:-medio} n3-$1 $1 siesta > $S/logs/n3-$1-siesta.log 2>&1 &
wait; echo "== vistas"; cat $S/logs/n3-$1-vistas.log; echo "== siesta"; cat $S/logs/n3-$1-siesta.log
