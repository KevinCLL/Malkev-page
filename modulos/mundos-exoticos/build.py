#!/usr/bin/env python3
"""Prepara los mundos exóticos para la nave, la web y el Artifact.

  python3 build.py                 regenera tipos/index.js, escaparate.js, TIPOS.md y dist/modulo/
  python3 build.py --publicar DIR  además copia dist/modulo/ a DIR (montaje.js, el último) y las fuentes a DIR/dev/fuente/

dist/modulo/ es lo que se sirve: mundos-exoticos.js en un solo archivo (núcleo + tipos), el visor, el posproceso, las
miniaturas, la galería (index.html) y el montaje de la nave. Solo depende de three@0.160.0, que llega por import map.
Las miniaturas se dibujan aparte con dev/miniaturas.cjs; las semillas de escaparate están en dev/escaparate.json.
"""
import argparse
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SALIDA = ROOT / 'dist' / 'modulo'
# en este orden: si alguien construye la nave a media copia, cada archivo encuentra ya lo que usa de los demás
COPIAR = ['postpro.js', 'escaparate.js', 'miniaturas.webp', 'visor.js', 'index.html', 'README.md', 'TIPOS.md', 'CONTRATO-TIPOS.md', 'montaje.js']
FUENTES = ['mundos-exoticos.js', 'tipos', 'build.py', '.gitignore', 'dev/direct3d', 'dev/BRIEF.md', 'dev/tipos.json', 'dev/escaparate.json', 'dev/miniaturas.json', 'dev/miniaturas-ajustes.json']


def var(tid):
    return 't_' + tid.replace('-', '_')


def terminados():
    ids = [t['id'] for t in json.loads((ROOT / 'dev' / 'tipos.json').read_text(encoding='utf-8'))]
    return [i for i in ids if (ROOT / 'tipos' / f'{i}.js').exists() and 'PROVISIONAL' not in (ROOT / 'tipos' / f'{i}.js').read_text(encoding='utf-8')]


def escribir_indice(ids):
    (ROOT / 'tipos' / 'index.js').write_text(
        '// Registro de tipos de mundos exóticos. Un archivo por tipo en esta carpeta.\n'
        '// GENERADO por build.py con los tipos terminados (los que no llevan la marca PROVISIONAL).\n'
        + ''.join(f"import {var(i)} from './{i}.js';\n" for i in ids)
        + '\nexport const TIPOS = [\n' + ''.join(f'  {var(i)},\n' for i in ids) + '];\n', encoding='utf-8')


def escribir_escaparate(ids):
    semillas = json.loads((ROOT / 'dev' / 'escaparate.json').read_text(encoding='utf-8'))
    minis = json.loads((ROOT / 'dev' / 'miniaturas.json').read_text(encoding='utf-8'))
    faltan = [i for i in ids if i not in minis['orden']]
    if faltan:
        print('aviso: sin miniatura:', ', '.join(faltan), '(node dev/miniaturas.cjs)')
    filas = ',\n'.join(f"  {json.dumps(i)}: {json.dumps(semillas.get(i, ['a1', 'b2', 'c3']))}" for i in ids)
    (ROOT / 'escaparate.js').write_text(
        '// escaparate.js · Semillas escogidas a mano para enseñar cada tipo, y dónde está cada miniatura del catálogo.\n'
        '// GENERADO por build.py a partir de dev/escaparate.json y dev/miniaturas.json.\n\n'
        f'export const ESCAPARATE = {{\n{filas},\n}};\n\nexport const MINIATURAS = {json.dumps(minis, ensure_ascii=False)};\n', encoding='utf-8')


def envolver_tipo(tid):
    src = (ROOT / 'tipos' / f'{tid}.js').read_text(encoding='utf-8')
    if re.search(r"^\s*import\s", src, re.M):
        sys.exit(f'{tid}.js tiene imports: el contrato los prohíbe')
    n = len(re.findall(r'^export default\b', src, re.M))
    if n != 1:
        sys.exit(f'{tid}.js debe tener exactamente un "export default" al inicio de línea (tiene {n})')
    if re.search(r'^export\s+(?!default)', src, re.M):
        sys.exit(f'{tid}.js tiene exports con nombre: el contrato solo admite export default')
    return f'/* ---- tipo: {tid} ---- */\nconst {var(tid)} = (() => {{\n' + re.sub(r'^export default\b', 'return', src, count=1, flags=re.M) + '\n})();\n'


def empaquetar(ids):
    core = (ROOT / 'mundos-exoticos.js').read_text(encoding='utf-8')
    for linea in ("import * as THREE from 'three';\n", "import { TIPOS } from './tipos/index.js';\n"):
        if linea not in core:
            sys.exit('el núcleo ha cambiado sus imports: revisa build.py')
        core = core.replace(linea, '', 1)
    if re.search(r'^import\s', core, re.M):
        sys.exit('el núcleo tiene imports inesperados')
    return ('// mundos-exoticos.js · Mundos exóticos de La Malkevnia en un solo módulo ES. Solo depende de three (r160).\n'
            f'// GENERADO por build.py: no editar a mano (las fuentes están en dev/fuente/). {len(ids)} tipos: {", ".join(ids)}\n'
            "import * as THREE from 'three';\n\n" + '\n'.join(envolver_tipo(i) for i in ids)
            + f'\nconst TIPOS = [{", ".join(var(i) for i in ids)}];\n\n' + core)


def node(*args):
    r = subprocess.run(['node', *args], cwd=ROOT, capture_output=True, text=True, timeout=120)
    return r.returncode, r.stdout, r.stderr


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--publicar', metavar='DIR')
    a = ap.parse_args()
    ids = terminados()
    escribir_indice(ids)
    escribir_escaparate(ids)
    cod, txt, err = node('dev/catalogo.mjs')
    if cod == 0:
        (ROOT / 'TIPOS.md').write_text(txt, encoding='utf-8')
    else:
        print('aviso: no se pudo generar TIPOS.md:', err.strip()[:400])
    shutil.rmtree(SALIDA, ignore_errors=True)
    SALIDA.mkdir(parents=True)
    (SALIDA / 'mundos-exoticos.js').write_text(empaquetar(ids), encoding='utf-8')
    for f in COPIAR:
        shutil.copyfile(ROOT / f, SALIDA / f)
    for f in SALIDA.glob('*.js'):  # que todo se pueda leer antes de mandarlo a ningún sitio
        cod, _, err = node('--check', str(f))
        if cod:
            sys.exit(f'{f.name} no se puede leer:\n{err[:800]}')
    print(f'{len(ids)} tipos · mundos-exoticos.js {(SALIDA / "mundos-exoticos.js").stat().st_size / 1024:.0f} KB · dist/modulo {sum(f.stat().st_size for f in SALIDA.iterdir()) / 1024:.0f} KB')
    if a.publicar:
        dest = Path(a.publicar)
        fuente = dest / 'dev' / 'fuente'
        fuente.mkdir(parents=True, exist_ok=True)
        for f in FUENTES + [str(p.relative_to(ROOT)) for p in (ROOT / 'dev').iterdir() if p.suffix in {'.cjs', '.mjs', '.html', '.sh', '.js'}]:
            o, d = ROOT / f, fuente / f
            d.parent.mkdir(parents=True, exist_ok=True)
            if o.is_dir():
                d.mkdir(exist_ok=True)
                for h in o.iterdir():
                    shutil.copyfile(h, d / h.name)
            else:
                shutil.copyfile(o, d)
        for f in ['mundos-exoticos.js'] + COPIAR:  # montaje.js va el último: hasta entonces la nave no ve el módulo
            shutil.copyfile(SALIDA / f, dest / f)
        print('copiado a', dest)


if __name__ == '__main__':
    main()
