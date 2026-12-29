#!/bin/sh
# idle.sh nombre extra
sh /tmp/cap.sh linterna i11-$1 /tmp/quieto.js bajo 320 180 "$2" 2>&1 | grep -v "^foto\|^carga" | cut -c1-1500 | sed "s/^/[$1] /" > /tmp/i-$1.txt
