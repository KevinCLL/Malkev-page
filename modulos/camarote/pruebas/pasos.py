# Copia de camarote.js que apunta por dónde va cada `yield` y cuánto dura cada paso (window.__P), para t-pasos.mjs y n9-pasos.mjs.   python3 pasos.py <carpeta con modulos/camarote>
import re, sys, pathlib
S = '/tmp/claude-0/-home-user/7c7aa494-2287-57f4-9c60-65f56fc7648b/scratchpad'; out = []
for n in 'a-datos a2-poso b-cuadros c-sistemas d1-taller d2-materiales d3-muebles d4-piezas e1-montaje-sala e2-init'.split():
    ls = pathlib.Path(f'{S}/camarote/parts/{n}.js').read_text().split('\n')
    for i, l in enumerate(ls, 1):
        k = [0]
        def r(m): k[0] += 1; return f"yield (window.__y = '{n}:{i}.{k[0]}', {(m.group(1) or '').strip() or 'undefined'});"
        out.append(l if l.strip().startswith('//') else re.sub(r'\byield( [0-9][^;*]*)?;', r, l))
    if out[-1] == '': out.pop()
t = '\n'.join(out) + '\n'; a = 'for (;;) { const r = g.next(); if (r.done) return vivo;'; assert t.count(a) == 1
t = t.replace(a, "let __p = 'inicio'; for (;;) { const __t = performance.now(); const r = g.next(); const __d = performance.now() - __t; (window.__P ||= []).push([__p, r.done ? 'fin' : window.__y, __d, __t]); __p = window.__y; if (r.done) return vivo;")
pathlib.Path(sys.argv[1] + '/modulos/camarote/camarote.js').write_text(t)
