#!/usr/bin/env bash
# La ronda de medidas en curso. $1 es la carpeta de la nave construida (la 1.9.7 de la rama de las pruebas) y $2, la máquina: las tres hacen lo mismo.
#
#   casa    la misma nave con Three dentro (en-casa.mjs), en vez de pedirlo a cdn.jsdelivr.net. Si ese servidor no contesta, la nave no arranca. Lo que se mira es
#           que llevarlo dentro no retrase nada: ni la primera visita ni las siguientes, que hoy lo sacan de la caché sin preguntar.
#
# Se dibuja todo, pero recortado a un píxel (--punto): pintar la nave por software tapa lo que se quiere ver.
set -eu
nave=$1
head -c 60 "$nave/version.json"; echo
npm install --silent --no-save --no-package-lock --prefix fuera three@0.160.0
node carga/en-casa.mjs "$nave" three fuera/node_modules/three capa-three
node carga/trabajo.mjs --nave "$nave" --angle d3d11-warp --nivel ultra --punto --caso "a197=" --caso "casa=capa-three" --veces 10 --visitas 3
