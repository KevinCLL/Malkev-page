#!/bin/bash
cd /home/user/Malkev-page/modulos/historia; timeout 170 node pruebas/foto.cjs "http://localhost:8123/modulos/historia/banco.html?prueba=1&limpio=1&calidad=medio&sitio=/modulos/ciudades/corona.js" "/home/user/trabajo/reflejo/$1-%.png" 1080 1080 /home/user/trabajo/reflejo/$2 2>&1 | grep -v "\[info\]" | cut -c1-900
