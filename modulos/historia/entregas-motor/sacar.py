#!/usr/bin/env python3
# sacar.py BASE MIO SALIDA.json · Compara dos carpetas `motor/` y saca cada cambio como «este trozo → este otro», con el contexto justo para que sea único aunque el resto de la línea cambie.
import difflib, json, re, sys
base, mio, sal = sys.argv[1:4]; fuera = []
def trozos(s): return re.findall(r'\w+|\s+|[^\w\s]', s)
for f in ['materia.js', 'capitan.js', 'sonido.js', 'sitio.js', 'motor.js']:
    A = open(f'{base}/{f}', encoding='utf8').read(); B = open(f'{mio}/{f}', encoding='utf8').read(); la, lb = A.split('\n'), B.split('\n')
    pos = [0]
    for l in la: pos.append(pos[-1] + len(l) + 1)
    for t, i1, i2, j1, j2 in difflib.SequenceMatcher(None, la, lb, autojunk=False).get_opcodes():
        if t == 'equal': continue
        a, b = '\n'.join(la[i1:i2]), '\n'.join(lb[j1:j2]); cambios = []
        if t == 'insert': cambios = [(pos[i1], pos[i1], b + '\n')]
        else:
            x, y = trozos(a), trozos(b); ops = difflib.SequenceMatcher(None, x, y, autojunk=False).get_opcodes(); px = [0]
            for q in x: px.append(px[-1] + len(q))
            for o, a1, a2, b1, b2 in ops:
                if o == 'equal': continue
                p, q, n = pos[i1] + px[a1], pos[i1] + px[a2], ''.join(y[b1:b2])
                if cambios and p - cambios[-1][1] < 40: c = cambios[-1]; cambios[-1] = (c[0], q, c[2] + A[c[1]:p] + n)
                else: cambios.append((p, q, n))
        for p, q, n in cambios:
            i, j = p, q
            while A.count(A[i:j]) != 1 or j - i < 24: i = max(0, i - 6); j = min(len(A), j + 6)
            fuera.append({'f': f, 'de': A[i:j], 'a': A[i:p] + n + A[q:j]})
json.dump(fuera, open(sal, 'w', encoding='utf8'), ensure_ascii=False, indent=1); print(len(fuera), 'cambios')
