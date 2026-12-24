#!/bin/bash
# hoja.sh <salida.jpg> <w> <h> "nombre|query|vistas json" ... : varias pruebas a la vez y una hoja de contacto
sal=$1; w=$2; h=$3; shift 3; dir=$(dirname "$0"); tmp=$(mktemp -d); lista=()
for t in "$@"; do IFS='|' read -r n q v <<< "$t"; timeout 100 node "$dir/foto.mjs" "$tmp/$n" "$q" "$v" "$w" "$h" > "$tmp/$n.log" 2>&1 & done
wait
for t in "$@"; do IFS='|' read -r n q v <<< "$t"; echo "== $n"; grep -v "^\[log\] \[sp\] ev" "$tmp/$n.log" | cut -c1-420; for f in $(ls -tr "$tmp/$n"-*.png 2>/dev/null); do lista+=("$f"); done; done
[ ${#lista[@]} -gt 0 ] && montage "${lista[@]}" -tile ${COLS:-3}x -geometry +4+4 -background '#111' "$sal" && echo "$sal"
rm -rf "$tmp"
