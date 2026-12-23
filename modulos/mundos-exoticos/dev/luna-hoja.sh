#!/bin/bash
# luna-hoja.sh tipo semilla "0 1 2" salida.jpg [extra]
T=$1; S=$2; O=$4; rm -rf dev/shots/lh; mkdir -p dev/shots/lh; i=0
for k in $3; do node dev/shot.cjs --tipo $T --seeds $S --q "lunas=24&foco=$k&t=1&zoom=4.4$5" --w 360 --h 300 --out dev/shots/lh/$k 2>&1 | grep -E "ERROR|❌" ; mv dev/shots/lh/$k/*.png dev/shots/lh/$(printf %02d $i).png; i=$((i+1)); done
montage dev/shots/lh/*.png -background '#0c0a14' -geometry 360x300+3+3 -tile 4x $O
