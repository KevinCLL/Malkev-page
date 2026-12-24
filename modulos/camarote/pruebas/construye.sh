#!/bin/bash
# nave de prueba con mi camarote de ahora: copia de la build de la carpeta (S/n18base) + mis ficheros + los parches y el canon de la build.   construye.sh [destino]
S=/tmp/claude-0/-home-user/7c7aa494-2287-57f4-9c60-65f56fc7648b/scratchpad; D=${1:-$S/n18}; U=/mnt/project-files/malkevnia-unificada
[ -d $D ] || cp -r $S/n18base $D
cp $S/camarote/modulos/camarote/{camarote.js,montaje.js} $D/modulos/camarote/
python3 -I -B - "$D" <<'PY'
import sys, importlib.util, pathlib
s=importlib.util.spec_from_file_location('c','/mnt/project-files/malkevnia-unificada/construir.py'); m=importlib.util.module_from_spec(s); s.loader.exec_module(m)
d=pathlib.Path(sys.argv[1]); antes={f:(d/f).read_text(encoding='utf8') for f in ('modulos/camarote/camarote.js','modulos/camarote/montaje.js')}
for f,mal,bien,motivo in m.PARCHES:
    if 'camarote' in f: t=antes[f]; print('  parche', f, 'encaja' if mal in t else 'no encaja (bien)', 'ya puesto' if bien in t else '')
m.poner_parches(d, {})
PY
python3 -I -B /mnt/project-files/lore/aplicar.py $D | grep -i "camarote\|canon\|aviso" | head; node --check <(cat $D/modulos/camarote/camarote.js) 2>&1 | head -3; echo "nave en $D"
