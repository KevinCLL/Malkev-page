#!/usr/bin/env python3
"""Empaqueta los mundos exóticos.

Genera, a partir de mundos-exoticos.js + tipos/*.js + visor.js:
  - mundos-exoticos.bundle.js   un solo módulo ES (misma API que mundos-exoticos.js; solo importa 'three')
  - dist/galeria-artifact.html  la galería en un único HTML (para publicarla como Artifact)

Uso: python3 build.py   (desde esta carpeta)
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
CDN = 'https://cdn.jsdelivr.net/npm/three@0.160.0'


def tipos_en_orden():
    idx = (ROOT / 'tipos' / 'index.js').read_text(encoding='utf-8')
    ids = re.findall(r"^import\s+\w+\s+from\s+'\./([a-z0-9-]+)\.js';", idx, re.M)
    if not ids:
        sys.exit('tipos/index.js sin imports')
    return ids


def envolver_tipo(tid):
    src = (ROOT / 'tipos' / f'{tid}.js').read_text(encoding='utf-8')
    if re.search(r"^\s*import\s", src, re.M):
        sys.exit(f'{tid}.js tiene imports: el contrato los prohíbe')
    n = len(re.findall(r'^export default\b', src, re.M))
    if n != 1:
        sys.exit(f'{tid}.js debe tener exactamente un "export default" al inicio de línea (tiene {n})')
    if re.search(r'^export\s+(?!default)', src, re.M):
        sys.exit(f'{tid}.js tiene exports con nombre: el contrato solo admite export default')
    cuerpo = re.sub(r'^export default\b', 'return', src, count=1, flags=re.M)
    var = 't_' + tid.replace('-', '_')
    return var, f'/* ---- tipo: {tid} ---- */\nconst {var} = (() => {{\n{cuerpo}\n}})();\n'


def nucleo():
    src = (ROOT / 'mundos-exoticos.js').read_text(encoding='utf-8')
    src2 = src.replace("import * as THREE from 'three';\n", '', 1)
    src2 = src2.replace("import { TIPOS } from './tipos/index.js';\n", '', 1)
    if src2.count('import ') and re.search(r"^import\s", src2, re.M):
        sys.exit('el núcleo tiene imports inesperados')
    exports = re.findall(r'^export\s+(?:async\s+)?(?:function|const|let|class)\s+([A-Za-z_$][\w$]*)', src2, re.M)
    return src2, exports


def visor():
    src = (ROOT / 'visor.js').read_text(encoding='utf-8')
    src = re.sub(r"^import .*?;\n", '', src, flags=re.M)
    src = src.replace('export function crearVisor', 'function crearVisor', 1)
    return src


def main():
    ids = tipos_en_orden()
    partes, vars_ = [], []
    for tid in ids:
        v, code = envolver_tipo(tid)
        vars_.append(v)
        partes.append(code)
    tipos_js = '\n'.join(partes) + f'\nconst TIPOS = [{", ".join(vars_)}];\n'
    core, exports = nucleo()

    cabecera = ('// mundos-exoticos.bundle.js · GENERADO por build.py: no editar a mano.\n'
                '// Mundos exóticos de La Malkevnia en un solo módulo ES. Solo depende de \'three\' (r160).\n'
                f'// {len(ids)} tipos: {", ".join(ids)}\n')
    bundle = cabecera + "import * as THREE from 'three';\n\n" + tipos_js + '\n' + core
    (ROOT / 'mundos-exoticos.bundle.js').write_text(bundle, encoding='utf-8')

    # Artifact: todo en un único <script type="module"> sin exports
    core_sin_export = re.sub(r'^export\s+(?=(?:async\s+)?(?:function|const|let|class)\s)', '', core, flags=re.M)
    api = 'const API = { ' + ', '.join(exports) + ' };\n'
    modulo = ("import * as THREE from 'three';\n"
              "import { OrbitControls } from 'three/addons/controls/OrbitControls.js';\n"
              + tipos_js + '\n' + core_sin_export + '\n' + api
              + 'const crearVisor = (() => {\n' + visor() + '\nreturn crearVisor;\n})();\n'
              + 'globalThis.MundosExoticos = API;\n'
              + "crearVisor(document.body, { hash: true });\n")
    if '</script' in modulo:
        sys.exit('el código contiene "</script": no se puede incrustar')
    pagina = f'''<title>Cartografía de lo imposible</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Sora:wght@300;400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap" data-mx-fuentes="1">
<style>:root {{ color-scheme: dark; }} html, body {{ height: 100%; background: #07060d; color: #ece8ff; }} body {{ overflow: hidden; }}</style>
<script type="importmap">
{json.dumps({"imports": {"three": f"{CDN}/build/three.module.js", "three/addons/": f"{CDN}/examples/jsm/"}}, indent=1)}
</script>
<noscript><p style="padding:24px">La cartografía necesita JavaScript y WebGL para dibujar los mundos.</p></noscript>
<script type="module">
{modulo}
</script>
'''
    (ROOT / 'dist').mkdir(exist_ok=True)
    (ROOT / 'dist' / 'galeria-artifact.html').write_text(pagina, encoding='utf-8')
    # Variante local para pruebas (three desde lib/)
    local = ('<!doctype html><html lang="es"><head><meta charset="utf-8">'
             '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">'
             + pagina.replace(f'{CDN}/build/three.module.js', '../lib/three.module.js').replace(f'{CDN}/examples/jsm/', '../lib/addons/')
             + '</html>')
    (ROOT / 'dist' / 'galeria-local.html').write_text(local, encoding='utf-8')
    # Catálogo de tipos (necesita node y node_modules/three -> lib/three.module.js)
    import subprocess
    try:
        cat = subprocess.run(['node', str(ROOT / 'dev' / 'catalogo.mjs')], cwd=ROOT, capture_output=True, text=True, timeout=120)
        if cat.returncode == 0:
            (ROOT / 'TIPOS.md').write_text(cat.stdout, encoding='utf-8')
        else:
            print('aviso: no se pudo generar TIPOS.md:', cat.stderr.strip()[:400])
    except (OSError, subprocess.TimeoutExpired) as e:
        print('aviso: no se pudo generar TIPOS.md:', e)
    kb = lambda p: f'{(ROOT / p).stat().st_size / 1024:.0f} KB'
    print(f'{len(ids)} tipos · bundle {kb("mundos-exoticos.bundle.js")} · artifact {kb("dist/galeria-artifact.html")}')
    print('exports:', ', '.join(exports))


if __name__ == '__main__':
    main()
