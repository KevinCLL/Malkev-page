# Los sitios en un Windows de verdad

Medido el 29-12-2026 en las máquinas Windows de GitHub (Chrome 159, Direct3D 11 sin tarjeta gráfica), con el motor de las 13:20 y las ciudades de su rama a las 13:33. El guion es `modulos/pecios/dev/medidas/windows/sitios.mjs`, en la rama `claude/project-thread-2v67t9`, y lo lanza el flujo `sitios-windows.yml`.

**Enlazan todos los programas de los 17 sitios.** La arena y la hoguera de La Caravana, que el compilador de Linux no acepta, en Windows van bien y se ven igual, de día, de noche y con la hoguera encendida.

## Cuánto cuesta preparar los programas de cada sitio

De uno en uno, esperando a cada uno. En la partida se preparan varios a la vez, así que lo que se nota es bastante menos.

| Sitio | Programas | En total | El que más tarda |
|---|---|---|---|
| Corona | 47 | 3,8 s | 0,63 s |
| Caravana | 23 | 1,9 s | 0,54 s (la arena) |
| Ceniza | 16 | 1,6 s | 0,31 s |
| Umbra | 25 | 1,5 s | 0,24 s |
| Revés | 15 | 1,3 s | 0,22 s |
| Coro | 18 | 1,2 s | 0,24 s |
| Cometa | 13 | 0,9 s | 0,23 s |
| Lumen | 17 | 0,8 s | 0,18 s |
| Trastero | 12 | 0,7 s | 0,20 s |
| Gélida | 18 | 0,7 s | 0,11 s |
| Los otros siete | entre 10 y 16 | entre 0,3 y 0,7 s | 0,13 s |

El primer programa de cada visita tarda además entre 0,1 y 0,4 s, sea el que sea: es lo que le cuesta a Chrome poner en marcha el compilador. No está en la última columna.

## Lo que hacía esperar

**1. El sitio se dibujaba detrás del telón mientras se preparaba (`telon.diff`).** `M.ir` pone `M.sitio` antes de `compilar`, y el bucle sigue corriendo. En cada fotograma se dibujaba el sitio entero, sin que nadie lo viera, y dibujar obliga a la página a esperar por cada programa. El parche no dibuja hasta que el sitio está listo.

Segundos que tarda en abrirse cada capítulo viniendo del cuarto de escucha, dos veces con cada motor, en la misma máquina y por turnos:

| Capítulo | Antes | Con el parche |
|---|---|---|
| El sextante (13) | 15,8 y 16,4 | 8,8 y 8,2 |
| Duermevela (8) | 8,6 y 8,6 | 5,9 y 5,9 |
| Vigía-3 (12) | 7,1 y 6,8 | 2,2 y 3,1 |
| El cuarto de escucha | 6,1 y 5,1 | 2,1 y 2,1 |
| Nana (9) | 2,7 y 1,9 | 1,6 y 1,8 |
| Linterna (11) | 2,3 y 2,9 | 2,2 y 1,8 |
| Marea Lenta (3) | 6,7 y 7,1 | 5,4 y 4,9 |
| Lirio (6) | 6,8 y 6,3 | 5,9 y 3,7 |
| El viaje entre medias | 2,5 y 2,7 | 2,1 y 1,6 |
| Grulla (10) | 2,6 y 3,7 | 2,8 y 2,7 |
| Polilla (5) | 3,6 y 3,2 | 4,6 y 3,4 |
| Farolillo (1) | 1,8 y 1,8 | 1,6 y 2,0 |

Con una tarjeta gráfica de verdad se ganará menos, porque dibujar le cuesta poco; lo que se quita en todas partes es la página parada esperando programa por programa. El telón se ve igual con los dos motores, sin destellos.

**2. Los planetas de Corona se preparaban de golpe (`pinturas.diff`, en `ciudades/comun/pintar.js`).** Son sus tres programas más lentos, 0,6 s cada uno. Pintan un mapa una sola vez, así que no estaban en la escena y no se pedían con los demás: se compilaban uno detrás de otro al pintar, con la página parada. El parche los pide con el resto. Los programas son los mismos 47 y la imagen, idéntica.

Medido después en Windows, dos veces cada uno y por turnos: el paso de pintar los planetas baja de 2,2 a 0,5 segundos, pero el total no cambia (8,9 y 9,3 s sin el parche; 9,4 y 9,1 con él). En una máquina sin tarjeta gráfica, los programas y el dibujo se reparten los mismos procesadores, así que el tiempo que se quita ahí aparece en los reflejos. Con una tarjeta de verdad debería notarse, porque los programas los prepara el procesador mientras ella dibuja; eso no está medido. Lo que sí se gana en todas partes es cumplir el contrato: todos los programas se piden antes de que se vea nada.

**3. Los letreros probaban muchos tamaños de letra (`letras.diff`, en los tres sitios de los pecios).** En Windows, cada tamaño nuevo de una letra cuesta. Para encajar un texto, los letreros de El Trastero probaban 98 tamaños, los de El Rodeo 148 y los del agujero de gusano 189. Ahora calculan el tamaño de una vez y se quedan en 19, 39 y 46, con el mismo aspecto. Construir el sitio baja unos 0,3 segundos.

## Corona: juntar programas no compensa

Nueve de los 47 son del motor y los tienen todos los sitios. De los demás, hay cuatro parejas casi iguales: los árboles, las hojas y las plantas, con y sin el sol de la calle, y los cabos, con una cuerda o con dos. Juntarlas quitaría cuatro programas de unos 0,1 s, que se preparan a la vez que otros: menos de 0,2 s en total. Si algún día se quiere, basta con un `uniform` que encienda o apague el sol (`plantas.js:16` y `arboles.js:40`).
