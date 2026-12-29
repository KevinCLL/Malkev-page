#!/usr/bin/env python3
# poner.py CARPETA_MOTOR [--comprobar] · Mete en el motor los cambios de cambios.json. Cada uno busca su trozo exacto: vale aunque el resto del fichero haya cambiado, y si alguno no encuentra su sitio no se escribe nada.
import json, os, sys
aqui = os.path.dirname(os.path.abspath(__file__)); d = sys.argv[1]; solo = '--comprobar' in sys.argv; txt, mal, ya, bien = {}, [], 0, 0
for c in json.load(open(f'{aqui}/cambios.json', encoding='utf8')):
    f = c['f']; s = txt.get(f) or open(f'{d}/{f}', encoding='utf8').read(); txt[f] = s
    if s.count(c['a']) >= 1 and (c['de'] not in s or c['de'] in c['a']): ya += 1; continue
    if s.count(c['de']) != 1: mal.append((f, s.count(c['de']), c['de'])); continue
    txt[f] = s.replace(c['de'], c['a']); bien += 1
print(f'{bien} por poner, {ya} ya puestos, {len(mal)} sin sitio')
for f, n, t in mal: print(f'  {f}: {n} veces: {t[:140]!r}')
if mal: sys.exit(1)
if not solo:
    for f, s in txt.items(): open(f'{d}/{f}', 'w', encoding='utf8').write(s)
    print('puestos')
