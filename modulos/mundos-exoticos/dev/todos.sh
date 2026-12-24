#!/bin/bash
# Pasa todos los tipos por la hoja de contacto en grupos paralelos y resume los fallos.
#   dev/todos.sh nombre "a1,d4" "front,night" "hdr=1" [ancho alto grupos]
cd "$(dirname "$0")/.." || exit 1
N=$1; S=$2; V=$3; Q=$4; W=${5:-320}; H=${6:-240}; G=${7:-3}; O=dev/shots/yo/todos-$N; mkdir -p "$O"; rm -f "$O"/*
mapfile -t T < <(node -e "const c=require('./dev/tipos.json');console.log((Array.isArray(c)?c:Object.values(c).flat()).map(t=>t.id).join('\n'))")
nc=$(( $(tr ',' '\n' <<<"$S" | wc -l) * $(tr ',' '\n' <<<"$V" | wc -l) ))
for ((g=0; g<G; g++)); do L=(); for ((i=g; i<${#T[@]}; i+=G)); do L+=("${T[i]}"); done
  node dev/hoja.cjs --tipos "$(IFS=,; echo "${L[*]}")" --seeds "$S" --views "$V" --cols $((nc * 2)) --w "$W" --h "$H" --n 2 --q "$Q" --out "$O/g$g.jpg" > "$O/g$g.txt" 2>&1 &
done; wait
cat "$O"/g*.txt | grep -c '^✓' | sed 's/^/bien: /'; grep -h -A4 '^✗' "$O"/g*.txt | cut -c1-400
node -e "
const fs=require('fs');for(const f of fs.readdirSync('$O').filter(f=>f.endsWith('.txt')).sort()){let u='';for(const l of fs.readFileSync('$O/'+f,'utf8').split('\n')){if(/^[✓✗]/.test(l))u=l;const m=l.match(/hdr (\{.*\})/);if(m){const j=JSON.parse(m[1]);if(j.nan||j.inf||j.neg||j.max>9)console.log(u.slice(0,90),m[1]);}else if(/^ {6}\[/.test(l))console.log('   ',l.trim().slice(0,200));}}"
