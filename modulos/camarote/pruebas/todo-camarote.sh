#!/bin/bash
# todas las pruebas del camarote seguidas.   todo-camarote.sh <nave de prueba: se reescribe su luz>
S=/tmp/claude-0/-home-user/7c7aa494-2287-57f4-9c60-65f56fc7648b/scratchpad; cd $S/prueba; N=${1:?falta la nave}
bash lote-n.sh $N $N > $S/logs/lote-n.txt 2>&1; bash lote-d.sh $N > $S/logs/lote-d.txt 2>&1; bash lote-a.sh > $S/logs/lote-a.txt 2>&1; echo fin
cat $S/logs/lote-{n,d,a}.txt | cut -c1-230; echo "$(cat $S/logs/lote-{n,d,a}.txt | grep -c 'salida 0 ') con salida 0 de $(cat $S/logs/lote-{n,d,a}.txt | grep -c 'salida')"
