#!/usr/bin/env python3
# Pone en una copia de la nave construida los arreglos que le pondría construir.py (PARCHES, canon, PARCHES).   parches-nave.py <construir.py> <nave>
import re, subprocess, sys
from pathlib import Path
t = Path(sys.argv[1]).read_text(encoding='utf-8'); i = t.index('PARCHES = ['); j = t.index('\n]\n', i) + 2; e = {}; exec(t[i:j], e); dist = Path(sys.argv[2])
def pon(vez):
    for f, mal, bien, motivo in e['PARCHES']:
        p = dist / f
        if p.exists() and mal in (x := p.read_text(encoding='utf-8')) and bien not in x: p.write_text(x.replace(mal, bien), encoding='utf-8'); print(vez, 'parche en', f, '·', motivo)
pon(1); r = subprocess.run([sys.executable, '/mnt/project-files/lore/aplicar.py', str(dist)], capture_output=True, text=True); print(r.stdout[:1500], r.stderr[-300:]); pon(2)
