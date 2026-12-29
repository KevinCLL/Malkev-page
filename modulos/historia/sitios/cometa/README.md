# El núcleo del cometa (sitio del capítulo 4)

Cuatrocientos metros de hielo con dos centésimas de gravedad: se salta, se trepa y se vuela en géiser. Entrada: `../cometa.js`. Capítulo: `../../capitulos/04-cometa.js`. Robot: `../../pruebas/c4-cometa.js`.

| Fichero | Qué lleva |
|---|---|
| `forma.js` | La forma del núcleo, las horas de sol de cada punto y la malla del suelo. Solo números |
| `andares.js` | Andar, saltar, trepar, volar, y el aro que dice dónde se cae |
| `suelo.js`, `piel.js`, `rocas.js` | Cómo se ve el suelo, sus texturas, y los pedruscos y cuchillas de hielo que tiene encima |
| `cielo.js`, `vistas.js` | El sol y las dos colas; la hora del cometa y las cinco vistas |
| `geiseres.js` | Los chorros: cómo se ven, cuándo se encienden y adónde llevan |
| `espejo.js` | La charca que refleja |
| `cuerpos.js`, `malkevnia.js`, `piernas.js` | La Libélula y las sombras de quien anda, la Malkevnia por fuera y el traje al mirar hacia abajo |
| `azul.js`, `cordel.js` | Cómo se mueve Cometa Azul, y lo que va atado con un cordel |
| `sonidos.js` | Lo que se oye sin aire: lo que se toca |

**Medidas.** Metros, con el origen en la entrada. No hay un solo «arriba»: `andares.verticalEn(p)` da el de cada sitio, `andares.altura(p)` lo que falta hasta el suelo y `andares.posa(p)` baja un punto hasta él. La hora es `giro.fase`, en radianes. `giro.tope` es hasta dónde puede correr.

**Trampas.**
- No lleva luz horneada, y es a propósito: el sol da la vuelta entera. No hay `cometa.luz.json`, y en el índice no hace falta ponerla.
- Lo que está de pie va sobre `piso()`, el triángulo que se dibuja, y no sobre `radio()`, la forma exacta. No coinciden.
- Los géiseres se apuntan solos al cargar, pero la inclinación de cada uno está en `RUTAS`, en `geiseres.js`. Si se mueve un pozo o cambia la forma, hay que volar todos otra vez: un vuelo bajo da contra un farallón y cae a decenas de metros de su sitio.
- `andares.pon()` no mueve al capitán. Devuelve la postura, y se le da a `C.coloca()` o al `en` de un paso.
- `piel.js` y `rocas.js` usan `dado()`, de `../ceniza/relieve.js`: los dos sitios van juntos.

Medido el 29 de diciembre: 240.000 triángulos en total y de 30.000 a 100.000 por fotograma, 14 programas (el más lento tarda 0,2 s en el compilador de Direct3D) y nada se compila ni se sube con el capítulo empezado.
