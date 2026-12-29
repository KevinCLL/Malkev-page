#!/bin/sh
# taller.sh · Copia local del motor (la carpeta común va por red) con esta rama enlazada dentro. No viaja a la nave.
#   sh dev/taller.sh            pone al día la copia
#   node /tmp/taller/modulos/historia/pruebas/servir.mjs 8123
set -e; C=/mnt/project-files; T=/tmp/taller; mkdir -p $T/modulos $T/malkevnia-unificada
cp -ru $C/modulos/historia $T/modulos/
[ -d $T/malkevnia-unificada/three ] || cp -r $C/malkevnia-unificada/three $T/malkevnia-unificada/
[ -d $T/malkevnia-unificada/letras ] || cp -r $C/malkevnia-unificada/letras $T/malkevnia-unificada/
[ -e $T/modulos/pecios ] || ln -s "$(cd "$(dirname "$0")/.." && pwd)" $T/modulos/pecios
