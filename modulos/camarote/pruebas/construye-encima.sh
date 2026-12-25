#!/bin/bash
# nave de prueba con mi camarote y mi terminal de ahora, con los parches y el canon de la build.   construye-encima.sh <nave de la que se copia> <destino>
S=/tmp/claude-0/-home-user/7c7aa494-2287-57f4-9c60-65f56fc7648b/scratchpad; A=$1; D=$2; F=$S/f192/malkevnia-unificada
[ -d "$D" ] || cp -r "$A" "$D"
( cd $S/camarote/parts && cat a-datos.js a2-poso.js a3-letra.js b-cuadros.js c-sistemas.js d1-taller.js d2-materiales.js d3-muebles.js d4-piezas.js e1-montaje-sala.js e2-init.js ) > $S/camarote/modulos/camarote/camarote.js
cp $S/camarote/modulos/camarote/{camarote.js,montaje.js} "$D/modulos/camarote/"; cp $S/ordenador/ordenador-abordo.js "$D/modulos/ordenador-abordo/"
parches() { python3 -I -B - "$D" "$F/construir.py" <<'PY'
import sys, importlib.util, pathlib
s=importlib.util.spec_from_file_location('c',sys.argv[2]); m=importlib.util.module_from_spec(s); s.loader.exec_module(m); d=pathlib.Path(sys.argv[1])
m.PARCHES=[p for p in m.PARCHES if 'modulos/camarote' in p[0] or 'modulos/ordenador-abordo' in p[0]]
for f,mal,bien,motivo in m.PARCHES: t=(d/f).read_text(encoding='utf8'); print('  parche', f.split('/')[-1], 'encaja' if mal in t else 'no encuentra su texto', '·', motivo[:90])
m.poner_parches(d, {})
PY
}
parches
python3 -I -B /mnt/project-files/lore/aplicar.py "$D" | grep -i "camarote\|ordenador\|aviso" | head -5
parches | grep "parche en"   # la build los pone antes y después del canon
for f in modulos/camarote/camarote.js modulos/camarote/montaje.js modulos/ordenador-abordo/ordenador-abordo.js; do cp "$D/$f" /tmp/x.mjs; node --check /tmp/x.mjs && echo "ok $f $(wc -c < "$D/$f")"; done; rm -f /tmp/x.mjs
