# python3 destinos.py: rehace destinos.js con las miniaturas m-<semilla>.png recién hechas (y conserva las que no se han repetido)
import re, base64, io, json, os, sys
from PIL import Image
RUTA = sys.argv[1]; NUEVAS = set(sys.argv[2].split(',')) if len(sys.argv) > 2 else set()
viejo = open(RUTA, encoding='utf-8').read()
minis = dict(re.findall(r'semilla: "([^"]+)".*?mini: \'(data:image/webp;base64,[^\']+)\'', viejo, re.S))
def mini(sem):
    im = Image.open(f'm-{sem}.png').convert('RGB').resize((304, 190), Image.LANCZOS); b = io.BytesIO(); im.save(b, 'WEBP', quality=62, method=6)
    return 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
D = json.load(open('destinos.json', encoding='utf-8'))
INI, FIN = 'const LISTA = [\n', '\n];\n'; a = viejo.index(INI) + len(INI); b = viejo.index(FIN, a)   # solo se cambia la lista
fil = []
for d in D:
    m = mini(d['semilla']) if d['semilla'] in NUEVAS or d['semilla'] not in minis else minis[d['semilla']]
    ll = ', llegada: ' + re.sub(r'"(\w+)":', r'\1:', json.dumps(d['llegada'], ensure_ascii=False)).replace('{', '{ ').replace('}', ' }') if d.get('llegada') else ''
    fil.append(f"  {{ semilla: {json.dumps(d['semilla'])}, titulo: {json.dumps(d['titulo'], ensure_ascii=False)}, texto: {json.dumps(d['texto'], ensure_ascii=False)}{ll},\n    mini: '{m}' }},")
open(RUTA, 'w', encoding='utf-8').write(viejo[:a] + '\n'.join(fil) + viejo[b:])
print(len(fil), os.path.getsize(RUTA))
