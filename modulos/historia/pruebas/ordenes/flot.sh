#!/bin/bash
# flot.sh: puntos por donde se anda en el último sitio, lista de lo que flota a la vista y una foto de cada cosa
cd /home/user/Malkev-page/modulos/historia; mkdir -p /home/user/trabajo/flot
[ -f /tmp/puntos-casa.json ] || timeout 300 node pruebas/alcance.mjs http://127.0.0.1:8123 /modulos/historia/sitios/casa.js puntos=/tmp/puntos-%.json 2>&1 | tail -6 | cut -c1-300
PUNTOS=/tmp/puntos-%.json GUION=/tmp/flotan-%.js node pruebas/reves/flotan.mjs sitios/casa.js 2>&1 | cut -c1-230 > /home/user/trabajo/flot/lista${1}.txt
timeout 400 node pruebas/foto.cjs "http://localhost:8123/modulos/historia/banco.html?prueba=1&limpio=1&calidad=medio&sitio=sitios/casa.js" "/home/user/trabajo/flot/f${1}-%.png" 960 540 /tmp/flotan-casa.js 2>&1 | grep -v "\[info\]" | tail -3 | cut -c1-200
