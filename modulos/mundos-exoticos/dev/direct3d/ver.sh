#!/bin/bash
# ver.sh tipo/malla [semilla] : dónde se va el tamaño de un sombreador ya compilado por Direct3D: sus bucles, y las instrucciones de cada tramo. D3D = carpeta del compilador
A=$(cd "$(dirname "$0")" && pwd); T=$(mktemp -d); node "$A/volcar.mjs" "$T" "${1%%/*}" "${2:-a1}" > /dev/null; python3 "$A/copias.py" "$T" "$1" | cut -c1-600; W=$(command -v wine64 || echo /usr/lib/wine/wine64); cd "$T"
for h in $(python3 -c "import json;[print(h) for h,u in json.load(open('indice.json')).items() if '$1' in u]"); do f=$h.${3:-frag}; [ -f $f ] || continue; e=${f##*.}; sed -e '1s/^#version 300 es/#version 450/' -e 's/^#extension .*//' $f > t.$e; glslangValidator -G --aml --amb -S $e -o t.spv t.$e > t.log 2>&1 || { grep ERROR t.log | head -5; continue; }
spirv-cross t.spv --hlsl --shader-model 50 --output t.hlsl && sed -i -E "s/ : register\([a-z0-9]+\)//" t.hlsl; env -i HOME="$HOME" PATH=/usr/bin:/bin WINEPREFIX="$D3D/pref" WINEDEBUG=-all VER=1 "$W" "$D3D/bin/fxc_mx.exe" $([ $e = frag ] && echo ps_5_0 || echo vs_5_0) t.hlsl > t.asm; [ -n "$ASM" ] && cp t.asm "$ASM"; tail -1 t.asm
python3 - <<'PY'
import re
L=open('t.asm',errors='ignore').read().split('\n'); i=next(k for k,l in enumerate(L) if re.match(r'[pv]s_5_0',l)); n=ult=0; pila=[]
for l in L[i+1:]:
    t=l.strip()
    if not t or t.startswith(('dcl_','//')): continue
    if not re.match(r'[a-z]',t): break
    n+=1; op=re.split(r'[ \[]',t)[0]
    if op in('loop','endloop'):
        if op=='endloop': a=pila.pop()
        if n-ult>25: print('  '*(len(pila)+(op=='endloop')),n-ult,'instrucciones')
        if op=='loop': print('  '*len(pila),'bucle en la',n); pila.append(n)
        else: print('  '*len(pila),f'fin ({n-a})')
        ult=n
print('  ',n-ult,'al final · total',n)
PY
done; rm -rf "$T"
