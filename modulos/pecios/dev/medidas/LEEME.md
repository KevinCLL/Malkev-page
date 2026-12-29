# Medir y mirar un sitio sin abrirlo a mano

Son los guiones con los que se han medido los quince sitios de la historia. Se llaman unos a otros por `/tmp`, así que primero se copian allí: `cp dev/medidas/* /tmp/`. Hace falta la copia local del motor (`sh dev/taller.sh`) y el servidor (`node /tmp/taller/modulos/historia/pruebas/servir.mjs 8123`).

| Guion | Qué dice |
|---|---|
| `sh /tmp/hu2.sh nombre sitio.js 40 alto` | Huecos: vistas al azar por donde se puede andar, como se dibujan y con todas las zonas. Lo deja en `/tmp/hu-nombre.txt`. |
| `python3 /tmp/vh2.py nombre sitio.js 10 salida.jpg alto` | Fotos por parejas de los peores huecos. |
| `python3 /tmp/quien.py sitio.js alto "[x,y,z,yaw,pitch]"` | De qué zona y de qué malla es lo que falta en esa vista. |
| `node /tmp/cerca.mjs sitio.js x0 y0 z0 x1 y1 z1` | Las piezas que tocan una caja. |
| `python3 /tmp/pixel.py [nombres]` | Lo que cuesta pintar la vista más pesada de cada sitio, por punto y fijo. |
| `python3 /tmp/tres.py alto 640 360 5 "sitio.js=[vista]"` | Si pintar en otro orden ahorra, y si cambia algún punto de la imagen. |
| `CAL=alto sh /tmp/mide.sh capitulo robot.js salida.txt` | Juega el capítulo entero contando lo que tarda cada fotograma, lo que nace a destiempo y la vista que más pesa de cada zona. |
| `sh /tmp/cap.sh capitulo prefijo guion.js calidad ancho alto` | Juega un capítulo y saca una foto por paso, en `/tmp/f/`. |
| `python3 /tmp/gato-mide.py robot.js salida.js [paso]` | Añade a un robot la medida de lo cerca que pasa Sputnik de la cámara cuando se flota; luego se juega con `cap.sh`. |
| `sh /tmp/ver.sh hoja.jpg columnas prefijo pasos…` | Junta en una hoja las fotos de `cap.sh` (usa `hoja.py`). |

Los tiempos son del navegador sin tarjeta gráfica: sirven para comparar, no para saber los fotogramas por segundo.
- `carga.cjs`: cuánto tarda en abrirse cada sitio aquí y cuánto de eso es la página. `perfil.cjs`: en qué funciones se va.
- `dif2.py`: compara dos tandas de fotos, cuadro a cuadro.
- `windows/sitios.mjs`: abre cada sitio en un Windows de GitHub (flujo `sitios-windows.yml`) y dice qué programas no enlazan y cuánto tarda en prepararse cada uno. Los registros se leen con `gh api repos/…/actions/jobs/<id>/logs`.
