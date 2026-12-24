#!/bin/sh
# Copia el módulo de trabajo a la rama del hilo (sin dependencias, capturas ni audio): herramientas/a-la-rama.sh
set -e
AQUI="$(cd "$(dirname "$0")/.." && pwd)"; DEST=/home/user/Malkev-page/modulos/sala-maquinas
mkdir -p "$DEST" && cd "$DEST" && find . -mindepth 1 -delete
cd "$AQUI" && tar cf - --exclude=node_modules --exclude=capturas --exclude='*.png' --exclude='*.wav' --exclude=package-lock.json --exclude=./pruebas/audio . | tar xf - -C "$DEST"
