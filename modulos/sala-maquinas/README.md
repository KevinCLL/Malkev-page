# Sala de máquinas · La Malkevnia

El reactor de la nave en 3D: plasma y refrigerante que se mueven en la GPU, tuberías, manómetros, hologramas y una
guardia de tres minutos en la que hay que mantenerlo estable con la tecla **E**. Three.js r160, sin dependencias, sin
imágenes ni sonidos externos: todo se genera al arrancar.

## Montarla en la nave

La nave unificada la carga sola desde `montaje.js` (contrato de módulos v1.3):

```js
{ id: 'sala-maquinas', nombre: 'Reactor', entrada: '../modulos/sala-maquinas/montaje.js' }
```

En la nave suelta: `import('./modulos/sala-maquinas/montaje.js').then(m => m.default(window.Malkevnia))`.

`montaje.js` ocupa la sala `maquinas`, sustituye el reactor provisional y pone su luz en `M.luces` con el tipo
`nucleo`. Viajan 16 ficheros; `demo.js`, `index.html` y esta guía no hacen falta en la nave.

## Usarla en otra escena

```js
import { initPorPartes } from './sala-maquinas.js';

const sala = await initPorPartes(scene, { x0: 1.5, x1: 10.5, z0: 1.5, z1: 22.5 }, { renderer, camera });
await sala.lista;                           // han llegado las texturas y el detalle que calcula el otro hilo
sala.estrenar(() => composer.render());     // la dibuja entera una vez, para que no dé tirones después
for (const [x0, z0, x1, z1] of sala.colliders) { /* cajas para no atravesar nada */ }

sala.update(dt, player);                    // cada fotograma; player = { x, z, yaw, pitch }
if (teclaE && sala.apuntado) sala.interact(sala.apuntado);
sala.getState();                            // copia en JSON del estado
sala.dispose();                             // lo libera todo
```

El segundo argumento es el rectángulo de la sala o `{ origen: { x, y, z }, rotacionY }` (giros de 90°). La distribución
está pensada para 9 × 21 × 3 m, con la puerta en el centro del lado largo de estribor. Las unidades son metros.

`initPorPartes` suelta la página cada 10 ms, para que la pantalla de carga siga moviéndose. `init`, con los mismos argumentos,
construye la sala de una vez y la devuelve en el acto: unas décimas de segundo con la página parada.

### Opciones

| Opción | Qué hace |
|---|---|
| `renderer`, `camera` | Los de la escena. Sin cámara no se puede apuntar a los controles. |
| `parent` | Grupo donde colgarla, en vez de `scene`. |
| `calidad` | `'alta'`, `'media'`, `'baja'` o una función que lo devuelva. Se puede cambiar en marcha. |
| `tactil` | Controles de móvil. Si falta, se detecta. |
| `audio` | `{ context(), bus(capa) }` del anfitrión. Sin él, llama a `activarSonido()` tras un clic. `false` para que no suene. |
| `volumen` | De 0 a 1. |
| `suspend`, `resume` | Se llaman al abrir y cerrar un panel, para que el anfitrión deje de mover al jugador. |
| `jugando` | `() => bool`: falso mientras el anfitrión sigue cargando. Hasta entonces la sala deja a la vista lo que aún no se ha dibujado nunca, y no lo esconde hasta que se dibuja. |
| `movil` | `{ setEnabled(v) }`: esconde el joystick del anfitrión mientras hay un panel abierto. |
| `visibleDesde` | `(x, z) => bool`: si devuelve falso, la sala no se dibuja. `distanciaVisible` lo decide por metros. |
| `luzReactor` | `false` para no crear la luz del núcleo. |
| `intensidadLuz`, `intensidadSala` | Multiplicadores (número o función) para apagones y cambios de ambiente. |
| `entorno` | `false` para que los metales no reflejen la sala. |
| `averias` | `false` para que no haya averías al azar. Las de `forzarAveria` siguen funcionando. |
| `duracionTurno` | Segundos de la guardia (180). |
| `semilla` | Hace que las averías se repitan igual. |
| `ui`, `contenedor`, `toast` | `ui: false` quita la interfaz HTML; `contenedor` dice dónde ponerla; `toast(texto, tipo)` recibe los avisos. |
| `eventos` | `false` para no lanzar `malkevnia:reactor` en `window`. |

### Lo que devuelve

| | |
|---|---|
| `update(dt, player)`, `getState()`, `dispose()` | Lo básico. |
| `interact(id, datos?)` | Usa un control. `datos` maneja una válvula sin abrir el panel: `{ valor: 0.6 }` o `{ delta: 0.1 }`. |
| `controles()` | Lista de controles con `id`, `tipo`, `etiqueta`, posición y si ahora se pueden usar. |
| `pick(raycaster)`, `apuntado`, `modo`, `cerrarModo()` | Selección con otro rayo (un ratón libre, por ejemplo), control al que se mira y panel abierto. |
| `interactions`, `colliders` | En el formato de la nave: `{ x, z, r, label, run }` y `[x0, z0, x1, z1]`. `x` y `z` se acercan al capitán cuando ese mando va primero (ver «Convivir»); para saber dónde está de verdad, `controles()`. |
| `forzarAveria(tipo, lugar?)` | `'fuga'` (`'junta-1'` a `'junta-3'`), `'sobrecalentamiento'` o `'contencion'`. |
| `pausar(v)`, `silenciar(v)`, `suspenderSonido(v)`, `activarSonido()` | Pausa y sonido. |
| `puntos` | Sitios útiles: `reactor`, `consola`, `camaGato`, `accesoGato`. |
| `lista` | Promesa: se cumple cuando ha llegado todo lo que se calcula en otro hilo. Conviene esperarla antes de quitar la cortina. |
| `rotulada` | Promesa: se cumple cuando están dibujados todos los rótulos, que esperan a las letras de la nave. No hace falta para meterla en la escena. |
| `estrenar(pintar)` | Llama a `pintar()` con todo a la vista, también las averías que aún no han pasado. En la nave no hace falta: ya lo hace su vuelta por las salas. |
| `estrenada` | Si el anfitrión llegó a dibujar cada pieza antes de jugar. |
| `luz`, `group`, `sim`, `detalle` | La `PointLight` del núcleo, el grupo, la simulación y el detalle por distancia. |
| `on(evento, fn)` | Escucha un evento. Devuelve la función para dejar de escuchar. |

## Cómo se juega

Con el regulador automático conectado, el reactor se cuida solo y la sala se puede pasear con calma. Las averías llegan
de vez en cuando mientras hay alguien dentro. En la consola se empieza el **turno de guardia**: tres minutos sin
regulador, con el puente pidiendo distintas potencias.

| Avería | Qué pasa | Cómo se arregla |
|---|---|---|
| Fuga de refrigerante | Sale vapor de una junta y baja el nivel | Sellar la junta (varias pulsaciones de E) y reponer con la válvula de reserva |
| Bomba atascada | Cae el caudal y sube la temperatura | Rearmar la bomba con su palanca |
| Contención desalineada | Los anillos se sueltan y el plasma se tambalea | Calibrar: pulsar E cuando la marca de cada anillo pase por la ventana |

Las cuatro válvulas son refrigerante, inyector, alivio y reserva. Mientras se sujeta una, **A** y **D**, la rueda o
arrastrar el ratón giran el volante, **Mayús** afina y **E** o **Esc** la sueltan. En el móvil salen botones.

Si el núcleo aguanta demasiado en estado crítico, se apaga solo. Se vuelve a arrancar desde la consola, que dice qué
falta si aún no se puede.

## Eventos

Con `sala.on(nombre, fn)`, y todos juntos en `window` como `malkevnia:reactor`, con el nombre en `detail.evento`:

`mensaje`, `averia`, `reparada`, `nivel`, `scram`, `arranque`, `reactivado`, `demanda`, `anillo`, `alivio-auto`, `turno`
(`fase: 'inicio' | 'fin'`, y al final `resultado` con puntos y rango) y `modo` (panel abierto o cerrado).

En la nave, además: `M.reactor` es la sala, `M.puntos` lleva sus sitios y el zumbido de los motores baja durante una
parada de emergencia.

## Convivir con otros módulos

- Solo hay una luz propia y siempre está en la escena: encender o apagar luces obligaría a recompilar toda la nave.
- La sala no se dibuja cuando no se ve. En la nave unificada lo decide `M.visibilidad.ve('maquinas')`.
- `M.atenuar('maquinas', …)` baja la luz del techo y la del núcleo, y la sala lo respeta.
- Ningún píxel suyo llega roto al resplandor: `sanear()`, en `comun.js`, pone al final de cada sombreador un filtro que
  cambia NaN e infinito por negro y recorta los negativos y el brillo por encima de 48.
- Las fugas, chispas, arcos y balizas empiezan escondidos. Mientras carga se dejan a la vista, y cada pieza se esconde
  sola en cuanto se ha dibujado una vez: así ninguna avería se prepara en mitad del paseo ni sale en las fotos de reflejo.
  La nave llama a `update` también mientras carga, y ahí enciende todas las salas un momento sin dibujarlas: por eso
  `montaje.js` dice con `jugando` cuándo se ha embarcado.
- Los paneles HTML también se ensayan durante la carga. La primera vez que Chrome pinta un cristal esmerilado o una sombra prepara sus
  propios programas, y mientras tanto no salen fotogramas: 83 ms al coger la primera válvula en el PC de Malkev. `interfaz.js` monta
  copias inertes y, cuando la nave ha dibujado cada pieza una vez, las pinta casi transparentes hasta que han salido por pantalla. Si la
  pestaña está escondida, o la nave carga dormida detrás de la web, espera a que se vea. Un panel nuevo, o una clase con otro filtro,
  otra sombra u otro redondeo, tiene que estar en ese ensayo: lo dice `pruebas/paneles.mjs`.
- El ruido de las texturas, los niveles de detalle y los ruidos del sonido se calculan en otro hilo (`fuera.js`). Se abre desde
  una dirección `data:`, porque la de un Blob hay que pedírsela al navegador y en Windows, con los sombreadores compilándose, la
  página se queda parada hasta que contesta.
- Ese hilo hay que abrirlo antes de que la nave pida el primer sombreador. En un Windows de cuatro núcleos, un hilo abierto con la
  cola ya empezada tardaba de 8 a 13 s en arrancar. Por eso la nave llama a `adelantar({ calidad })`, de `fuera.js`, nada más abrir
  la página: pide lo más largo y la sala lo recoge cuando le toca. `fuera.js` no importa nada, así que se puede traer solo.
- Si el hilo no contesta en medio segundo cuando alguien espera, o en ocho si no espera nadie, o el navegador no deja abrirlo, las
  cuentas las hace la página, en trozos de 8 ms, con el mismo código y el mismo resultado.
- Los textos solo usan signos que traen Orbitron, Exo 2 y JetBrains Mono. Cualquier otro (una flecha, un subíndice) se le
  pide al sistema, y es la misma espera. Tampoco se usa `document.fonts.check`, que antes de nada mira si el sistema tiene una letra
  con ese nombre: paraba la página unos 2 s en cada carga. `pruebas/letras.mjs` encuentra los dos casos.
- Las letras se piden en `comun.js` y nadie las espera a mitad de la construcción, para no retrasar los sombreadores. Un texto nuevo se
  dibuja con `conLetras()`, o con `texturaCanvas(…, { letras: true })`. Si no han llegado, queda apuntado y se dibuja cuando lleguen; a los
  diez segundos se dibuja con las del sistema y se repite después. Quien llame a `conLetras()` a mano tiene que limpiar antes el lienzo.
- La sala se construye en unos doscientos trozos de pocos milisegundos. Una pieza que tarde más de 10 ms se escribe como
  generador (`function*`, con un `yield` entre faena y faena); `porPartes` y `deGolpe`, en `comun.js`, lo recorren.
  `pruebas/pasos.mjs` dice qué trozos se pasan.
- La nave da la tecla E a lo que el capitán tiene más cerca, y la tripulación anda por la sala. Con Tuerca al lado de una avería, la E servía
  para hablar con él y el reactor acababa parándose. Por eso el mando que se mira se le acerca al capitán, y del todo si hay algo que
  arreglar o está de guardia (`cercania`, en `sala-maquinas.js`). A Tuerca y al gato se les sigue hablando si se los mira a la cara. Lo
  comprueba `pruebas/tripulacion.mjs`.
- Los hologramas se vuelven a dibujar solo si ha cambiado lo que enseñan, y nunca dos en el mismo fotograma.
- Los materiales llevan `userData.ilumTipo = 'propio'` para que la iluminación no les cambie la textura.
- Todo lo sólido de la sala comparte dos programas de sombreado, uno opaco y otro transparente (`acabados.js`). En Windows,
  cada programa distinto con la iluminación de la nave cuesta alrededor de medio segundo de carga: una pieza nueva pide su
  material a `opaco()` o `transparente()` en vez de crear un `MeshStandardMaterial`.
- El reflejo de la sala en los metales es una fórmula corta dentro de esos dos programas (`smqCielo`, en `acabados.js`), ajustada al
  mapa de entorno que hubo hasta la 1.3.4. Pintar aquel mapa paraba la página una décima de segundo al cargar.
- Los uniformes de los sombreadores empiezan por `smq`, porque la iluminación añade los suyos (`uLuz`, `uOrigen`…) a los
  mismos materiales.
- Las partículas llevan `userData.rendimiento = { particulas: true }`.

## Ficheros

`simulacion.js` es la física y el juego, sin nada de 3D. `distribucion.js` coloca las piezas: `reactor.js`,
`fluidos.js`, `paneles.js`, `maquinaria.js` y `luces.js`. `pantallas.js` pinta los hologramas y las consolas,
`interfaz.js` los paneles HTML, `audio.js` el sonido y `detalle.js` reduce los triángulos de lo que está lejos.
`acabados.js` tiene los materiales de todo lo sólido, `fuera.js` lleva los cálculos largos a otro hilo, `comun.js` guarda lo
que comparten todos y `sala-maquinas.js` lo une.

Las pruebas y las herramientas están en la rama `claude/project-thread-lz7nq4` del repositorio, en
`modulos/sala-maquinas/`. Las que más ayudan al tocar algo:

| Prueba | Qué dice |
|---|---|
| `pruebas/pixeles.mjs` | Si algún píxel sale NaN, infinito, negativo o disparado, y qué pieza lo pinta. |
| `pruebas/estrenos.mjs` | Qué se prepara a mitad del juego: programas que se dibujan por primera vez y lo que se sube a la gráfica. |
| `pruebas/guion-pixeles.cjs`, `pruebas/guion-estrenos.cjs` | Lo mismo, dentro de la nave. |
| `pruebas/guion-fuentes.cjs`, `pruebas/guion-programas.cjs` | Los sombreadores que prepara la nave entera, módulo a módulo, y su código para medirlos con el compilador de Direct3D. |
| `pruebas/tripulacion.mjs` | De quién es la E con un tripulante a cada lado de cada mando: en reposo, con averías y de guardia. |
| `pruebas/resplandor.mjs` | Qué hace el resplandor de la nave con un solo píxel roto. |
| `pruebas/antes-despues.mjs`, `pruebas/igualdad.mjs` | Dos versiones de la sala frente a frente: imágenes, texturas y mallas. |
| `pruebas/dos-naves.mjs` | Si la nave se ve igual con dos versiones de un módulo, descontando lo que ya cambia solo entre dos cargas. |
| `pruebas/pasos.mjs`, `pruebas/frio.mjs` | Cuánto dura cada trozo de la construcción, y dos versiones construidas en frío, una frente a otra. |
| `pruebas/carga.mjs`, `pruebas/perfil.mjs` | En qué se va el tiempo al construirla y en un momento concreto. |
| `pruebas/carga-ab.mjs`, `pruebas/tareas.mjs` | La carga de la nave entera con dos versiones de un módulo, de quién es cada parón de la página y, con `--total`, cuánto trabajo le da cada módulo. |
| `pruebas/hilos.mjs`, `pruebas/traza.mjs` | Cuándo contesta cada hilo auxiliar de la nave mientras carga, y qué tiene ocupado o parado a cada hilo de Chrome. |
| `pruebas/sombreadores-nave.mjs` | Cuánto cuesta preparar en Windows cada sombreador de la nave, y de quién es. |
| `pruebas/letras.mjs` | Qué signos y qué letras le pide la nave al sistema, módulo a módulo. |
| `pruebas/paneles.mjs` | Qué programas propios prepara Chrome al abrir cada panel de la sala dentro de la nave, y cuánto se paran los fotogramas. |
