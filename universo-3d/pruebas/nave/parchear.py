# Pone la versión de ahora del universo en una copia de la nave ya construida, con los parches de textos del lore, como hace su construir.py.
#   python3 parchear.py <universo-3d de origen> <copia de la nave>      (la copia: cp -r /mnt/project-files/modulos/nave-unificada/ …)
# Después, el viaje entero dentro de ella: humo/visita.cjs de malkevnia-unificada (rama claude/project-thread-by5xvo) con el guion viaje.cjs de esta carpeta.
import json, os, shutil, sys
origen, nave = sys.argv[1], sys.argv[2]
for f in ['universo.js', 'ship.js'] + ['planets/' + x for x in os.listdir(os.path.join(origen, 'planets')) if x.endswith('.js')]:
    shutil.copy(os.path.join(origen, f), os.path.join(nave, 'universo-3d', f))
n = ok = 0
for p in json.load(open('/mnt/project-files/lore/parches.json', encoding='utf-8'))['parches']:
    if not p['fichero'].startswith('universo-3d/'): continue
    f = os.path.join(nave, p['fichero']); s = open(f, encoding='utf-8').read()
    for c in p['cambios']:
        n += 1; k = s.count(c['de'])
        if k == 1: s = s.replace(c['de'], c['a']); ok += 1
        else: print('NO ENCAJA', p['id'], k, c['de'][:90])
    open(f, 'w', encoding='utf-8').write(s)
print(ok, 'de', n, 'parches encajan'); sys.exit(ok != n)
