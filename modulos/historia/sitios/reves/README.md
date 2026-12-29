# El reverso (sitio del capítulo 10)

Una hoja del Atlas por detrás: un suelo de papel de 238 × 105 m que se dobla con el capitán encima. Entrada: `../reves.js`. Capítulo: `../../capitulos/10-grulla.js`. Robot: `../../pruebas/c10-grulla.js`.

| Fichero | Qué lleva |
|---|---|
| `hoja.js` | Las cuentas: contorno, pliegues, trozos y dónde queda cada punto según los ángulos. Sin página ni dibujo |
| `juego.js` | Lo que se hace: tirar de una esquina, dar la vuelta por el borde, resbalar, caídas, cerrar y abrir la hoja |
| `suelo.js` | Las mallas de la hoja y sus formas de choque |
| `vista.js` | Cómo se ve el papel: luz, sombra, cielo de tinta y la hoja que cruza la vista |
| `trazos.js`, `dibujos.js`, `lapiz.js` | Los dibujos a lápiz y los del mapa, y cómo se hacen solos al pasar |
| `decorado.js`, `cosas.js` | Árboles, colinas, vallas, mundos en abanico, paraguas y pájaros, en una sola malla |
| `lejos.js`, `oido.js` | Las otras hojas a lo lejos y los sonidos |
| `compania.js` | Grulla y el gato, que van pegados a su trozo de papel, y el lápiz |

**Medidas.** Todo se dice en llano: `x` a la derecha y `s` hacia delante, en metros desde la esquina de llegada. `piezas.juego.punto(trozo, x, s, y)` lo pasa al mundo, esté la hoja como esté. `PANEL` da nombre a los trozos.

**Trampas.**
- La hoja se mueve: no guardes un punto del mundo, vuelve a pedirlo. Lo que deba ir con ella cuelga de `piezas.mundo` o se pone cada fotograma.
- `juego.deja({ barranco, ladera, loma, cerrada })` pone los dobleces de golpe: es lo que usa el capítulo al retomar.
- Los dibujos que se cruzan con otros van con `aparte: true`: no ocupan su sitio en la textura hasta que se empiezan.
- La luz horneada es casi nada (el papel se alumbra solo), pero `reves.luz.json` tiene que estar: `node modulos/historia/horno/hornear.mjs modulos/historia/sitios/reves.js`.

Medido el 29 de diciembre: 82.000 a 97.000 triángulos por fotograma, 25 llamadas, 15 programas (el más lento tarda 0,18 s en el compilador de Direct3D) y nada se compila con el capítulo empezado.
