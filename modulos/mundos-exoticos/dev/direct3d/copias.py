#!/usr/bin/env python3
"""copias.py <carpeta de volcar.mjs> <huella|tipo/malla>… : cuántas copias de cada función acaba habiendo en un sombreador.

Direct3D copia cada función en cada sitio donde se llama, así que tardar mucho en compilar es casi siempre llamar muchas veces a una función larga.
Dice cuántas copias hay de cada una y qué llamadas de main() y de las funciones largas las multiplican.
"""
import json, re, sys
from collections import Counter
from pathlib import Path


def funciones(src):
    src = re.sub(r'//[^\n]*|/\*.*?\*/', '', src, flags=re.S)
    # directivas #if sencillas ya vienen resueltas por three salvo las de los tipos; se dejan tal cual
    out, i = {}, 0
    for m in re.finditer(r'\b(?:void|float|int|bool|vec[234]|mat[234]|ivec[234])\s+(\w+)\s*\(([^()]*(?:\([^()]*\)[^()]*)*)\)\s*\{', src):
        if m.start() < i:
            continue
        p, n = m.end(), 1
        while n and p < len(src):
            n += (src[p] == '{') - (src[p] == '}')
            p += 1
        out.setdefault(m.group(1), []).append(src[m.end():p - 1])
        i = p
    return {k: '\n'.join(v) if len(v) == 1 else v[-1] for k, v in out.items()}


def cuenta(F):
    memo = {}

    def rec(f):
        if f in memo:
            return memo[f]
        memo[f] = Counter()
        c = Counter()
        for g, n in Counter(re.findall(r'\b(\w+)\s*\(', F[f])).items():
            if g in F and g != f:
                c[g] += n
                for h, k in rec(g).items():
                    c[h] += k * n
        memo[f] = c
        return c
    return rec


def main():
    d = Path(sys.argv[1]); I = json.loads((d / 'indice.json').read_text())
    for q in sys.argv[2:]:
        hs = [q] if (d / f'{q}.frag').exists() else [h for h, u in I.items() if any(k == q or k.startswith(q + '/') for k in u) and (d / f'{h}.frag').exists()]
        for h in hs:
            F = funciones((d / f'{h}.frag').read_text()); rec = cuenta(F)
            if 'main' not in F:
                continue
            T = rec('main'); base = ('snoise', 'voronoi', 'hash33', 'hash13')
            print(f"{h} {'/'.join(list(I.get(h, {'?': 0}))[:1])}: " + ' · '.join(f'{k}×{n}' for k, n in T.most_common(14)))
            for f in ['main'] + [k for k, n in T.items() if sum(rec(k)[b] for b in base) >= 3]:
                L = Counter(re.findall(r'\b(\w+)\s*\(', F[f])); print('   ', f, '→', ', '.join(f'{g}×{n}' + (f' ({"+".join(f"{rec(g)[b]} {b}" for b in base if rec(g)[b])})' if any(rec(g)[b] for b in base) else '') for g, n in L.items() if g in F))


main()
