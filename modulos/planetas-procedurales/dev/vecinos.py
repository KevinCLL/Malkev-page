#!/usr/bin/env python3
"""Refresca demo/*.js: copias de los módulos hermanos con los textos y los nombres de la biblia de lore ya puestos.

  python3 dev/vecinos.py            (necesita /mnt/project-files)

En la nave, esos textos los pone lore/aplicar.py al construirla. Aquí se hace lo mismo sobre las copias, sin tocar los originales.
El módulo que tenga su fuente en esta rama (civilizaciones) se coge de aquí; los demás, de la carpeta común.
"""
import shutil, subprocess, sys, tempfile
from pathlib import Path

COMUN, DEMO = Path('/mnt/project-files'), Path(__file__).resolve().parent.parent / 'demo'
RAMA = DEMO.parent.parent
COPIAS = ['civilizaciones/civilizaciones.js', 'superficies/superficies.js', 'controles-moviles/controles-moviles.js']
# Hacen falta para que entren enteros los grupos de parches que tocan a las copias
APOYO = ['civilizaciones/montaje.js', 'superficies/montaje.js', 'sistemas-estelares/generador.js']

with tempfile.TemporaryDirectory() as t:
    mod = Path(t) / 'modulos'
    (mod / 'planetas-procedurales').mkdir(parents=True)
    for f in COPIAS + APOYO:
        (mod / f).parent.mkdir(exist_ok=True)
        shutil.copyfile(RAMA / f if (RAMA / f).exists() else COMUN / 'modulos' / f, mod / f)
    subprocess.run([sys.executable, str(COMUN / 'lore/aplicar.py'), t, '--solo', 'civilizaciones,superficies,sistemas-estelares'], check=True)
    for f in COPIAS:
        s = (mod / f).read_text(encoding='utf-8').replace("'../planetas-procedurales/nombres.js'", "'./nombres.js'")
        if "from '../" in s:
            sys.exit(f'{f} importa algo que esta carpeta no tiene')
        (DEMO / Path(f).name).write_text(s, encoding='utf-8')
        print(f'{Path(f).name}: {len(s.encode()) // 1024} KB')
    shutil.copyfile(COMUN / 'lore/nombres.js', DEMO / 'nombres.js')
