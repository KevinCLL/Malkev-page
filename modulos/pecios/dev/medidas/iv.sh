#!/bin/sh
# iv.sh capitulo prefijo [calidad] : ida y vuelta entera
export NODE_PATH=$(npm root -g); P=$(node -e 'const o=["farolillo","paciencia","marea","cometa","polilla","lirio","errante","duermevela","nana","grulla","linterna","vigia","sextante"],q=process.argv[1],l=o.slice(0,o.indexOf(q)).concat(q==="vigia"?["linterna"]:[]),caps={};for(const c of new Set(l))caps[c]={fin:true,vuelta:1};process.stdout.write(encodeURIComponent(JSON.stringify({v:1,empezada:true,prologo:1,caps})))' $1)
timeout 175 node /tmp/taller/modulos/historia/pruebas/foto.cjs "http://localhost:8123/modulos/historia/capitulo.html?limpio=1&prueba=1&calidad=${3:-medio}&cuarto=1&quien=$1&partida=$P" "/tmp/f/$2-%.png" 960 540 /tmp/taller/modulos/historia/pruebas/ida-y-vuelta.js 2>&1 | grep -v "\[sitio\]" | cut -c1-1800
