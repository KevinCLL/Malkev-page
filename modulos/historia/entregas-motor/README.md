# Añadidos al motor de la historia (contra la 0.3)

Del hilo de Paciencia y Cometa Azul. Todo va apagado si no se pide: el cuarto de pruebas sale igual, salvo el punto 6, que es un fallo arreglado.

```bash
python3 poner.py /ruta/a/modulos/historia/motor --comprobar   # dice si cada cambio encuentra su sitio
python3 poner.py /ruta/a/modulos/historia/motor               # los pone (y si ya están, no hace nada)
```

Cada cambio busca su trozo exacto y no el número de línea, así que vale aunque hayas tocado el resto del fichero. Si alguno no encuentra su sitio, no se escribe nada y dice cuál es.
`sacar.py` es el que ha hecho `cambios.json`. `prueba/sitio-rayos.js` es un cuarto a oscuras con todo encendido: `banco.html?prueba=1&sitio=…`.

## Para el contrato

**1 · Rayos de sol sueltos.** En la ficha, `rayos: n` (hasta 6). Sin eso, el programa es el de siempre.

```js
const r = S.rayo({ desde, dir | hacia, radio = 0.3, abre = 0.0113, largo = 80, color = '#fff0dd', fuerza = 4, corta = null, cuerpo = true, rebote = 0, alcance = 7 });
r.desde.set(…); r.dir.set(…); r.mira(punto); r.fuerza = 2; r.color = '#ffb070'; r.activo = false;   // tuyos: muévelos cuando quieras
r.toca                                   // { d, punto, normal, movil, cuerpo }: dónde da, en cada fotograma
```

- Alumbra de lleno lo que toca y se corta donde choca: con las piezas, los móviles con `choca` y el capitán (`cuerpo: false` lo evita). `corta(r)` puede devolver la distancia si el sitio tiene un suelo que el motor no conoce.
- `radio` es el del espejo o la rendija, y `abre`, lo que se ensancha por metro: 0,0113 es un sol de 1,3°. La mancha sale nítida cerca y blanda lejos, y pierde fuerza como la de verdad.
- `rebote` (0 a 1) le pone una luz viva donde da, para que alumbre un poco lo de alrededor. Cuenta como una de las seis.
- Los dibujos propios lo reciben con `rayos(pos, normal)`, que viene en `S.glsl` si la ficha lleva `rayos`.
- No hay más bucle que el de los rayos, y empieza en `uCero`, como el de las luces vivas.

**2 · Suelo que se curva.** `S.andares((dt, o, c) => { … })` sustituye el paso del capitán: mueve `c.pos` y `c.vel`, gira `c.base` (un `Quaternion`: hacia dónde queda arriba) y dice si pisa (`c.enSuelo`, `c.rapidez`). `o` es `{ x, y, corre, salta, sube }`. La cámara, lo que se lleva en la mano, `mirarPunto`, los asientos y el lado por el que se oye ya cuentan con `base`. `S.andares(null)` vuelve al de siempre, y también al salir.
`M.rumbo(x, y, z)` da el yaw y el pitch para mirar en una dirección, con `base` o sin ella.

**3 · Luz propia para lo que se mueve.** `S.alumbra((p, amb, dir) => true)`: llena los seis colores (+x −x +y −y +z −z) y la dirección. Lo usan los móviles y el ojo. Si devuelve otra cosa, manda el horno.

**4 · Sin aire.** `vacio: true` en la ficha: los pasos y los golpes llegan sordos, lo que está a más de 2,4 m no se oye, no hay eco y se oye respirar, más deprisa si se corre. La radio, la música y los avisos (lo que suena sin `en`) salen igual. Hay que poner también `polvo: 0`: sin aire no flota.

**5 · Pisadas.** `S.alPisar(({ quien, en, yaw, pie, fuerza, suelo }) => …)`: el motor avisa de cada paso del capitán. Si el gato quiere dejar huellas en un suelo que pinta el sitio, basta con que llame a `sitio.R.alPisar?.({ quien: 'gato', en, yaw, pie, fuerza })`.

`S.calidad` dice en qué nivel se ha entrado: `'bajo' | 'medio' | 'alto' | 'ultra'`.

**6 · Un fallo de la 0.3.** `uFaroPos` nacía como `new THREE.Vector4()`, que trae `w = 1`: en el primer sitio que se abre había un haz de faro encendido en el origen. Se ve en el cuarto de pruebas, en la mancha blanca del techo. Ahora nace a cero.
