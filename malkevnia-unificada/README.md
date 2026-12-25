# La Malkevnia unificada

Una sola nave en primera persona que reúne todo lo que han hecho los distintos hilos: cada sala aloja un
módulo (bitácora, Kallax, biblioteca, cine, ordenador de a bordo…), el universo se abre desde la mesa
holográfica del puente, el vuelo libre desde el sillón del capitán y los museos de cada afición desde la
lanzadera. Todo comparte un Three.js, un bucle de render, un interruptor de sonido, un HUD y una pantalla
de carga.

- Build lista para servir: `/mnt/project-files/modulos/nave-unificada/` (entrada `index.html`).
- Fuente: rama `claude/project-thread-by5xvo` de `KevinCLL/Malkev-page`, carpeta `malkevnia-unificada/`, con copia en
  `/mnt/project-files/malkevnia-unificada/` (este README, `CONTRATO.md`, `construir.py`, `unificada/`, `letras/`, `three/`, `datos/`, `qa/`, `humo/`).
- Contrato para los módulos: [`CONTRATO.md`](CONTRATO.md).
- En claude.ai: https://claude.ai/artifact/3vdhvDrH3BPtYg8g9Gxgx7 (qué versión hay y con qué ficheros, en `artefacto-publicado.json`).

## Capas

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ index.html de la nave (nave-3d v4) · importmap: three 0.160.0, en three/     │
│   ├─ unificada/estilo.css ............ estilo común (insertado por la build) │
│   ├─ unificada/previo.js ............. antes de la nave: registro de audio,  │
│   │                                    filmoteca real, destino del enlace,   │
│   │                                    MALKEVNIA_EXTRA = ['unificada/capa.js']│
│   └─ script de la nave: escena, jugador, bucle (renderer.setAnimationLoop)   │
│        └─ integracion.js: monta los 12 sistemas (audio, mapa, controles      │
│           móviles, ordenador, bitácora, biblioteca, Kallax, cine, planeta    │
│           de proa, universo, lanzadera, vuelo libre) y luego los extras      │
│             └─ unificada/capa.js (recibe N, el contexto interno de la nave)  │
│                  ├─ amplía window.Malkevnia (bus, hud, pausa, audio,         │
│                  │   calidad, planetas, datos, i18n, modos, modal…)          │
│                  ├─ audio único, enlaces profundos, puente con la web        │
│                  ├─ universo → museos («Descender a …»)                      │
│                  └─ extensiones.js: módulos de otros hilos, en paralelo,     │
│                     cada uno en su try/catch y con su línea en la carga      │
└──────────────────────────────────────────────────────────────────────────────┘
```

La capa no modifica ningún fichero de la nave ni de los módulos en su sitio. Los cambios se hacen solo en la copia construida,
y son de tres clases: la hoja de estilo y `previo.js` detrás del importmap de `index.html`; los arreglos cortos de la lista
`PARCHES` de `construir.py`, cada uno con su motivo; y los nombres y textos del canon (`/mnt/project-files/lore/aplicar.py`).
Así la nave y cada módulo siguen evolucionando en su hilo y la versión unificada se rehace con un comando. Al construir hay que
mirar tres líneas: «canon: … saltados» (si no es 0, un módulo ha reescrito un texto del canon), «extensión omitida» y «AVISO, parche
sin sitio» (el módulo ha cambiado justo donde se le ponía un arreglo, y ese arreglo falta).

## Ficheros de `unificada/`

| fichero | qué hace |
|---|---|
| `previo.js` | Se carga antes que la nave. Instala el registro de `AudioContext`, pasa la filmoteca real (`datos/filmoteca.js`) a `MALKEVNIA_DATA.films`, registra `capa.js` en `MALKEVNIA_EXTRA`, y lee el destino del enlace. |
| `letras.js` | Pide en otro hilo las letras del sistema y los signos que las nuestras no traen: en Windows la página esperaba parada de 0,5 a 2,5 s cada vez. Y pide las nuestras nada más abrirse la página: a mitad de la carga, con los sombreadores compilándose, no llegaban, y cada sala las esperaba hasta 2,5 s. |
| `lienzos.js` | Un lienzo 3D que cambia de tamaño no sale vacío ni un fotograma. Y mientras se carga, los lienzos 2D los pinta el procesador, porque la tarjeta está compilando y los haría esperar; el que se repinta sin parar a bordo pide `willReadFrequently: false`. |
| `grabadora.js`, `pintor.js`, `trazos.js` | Lo que los módulos dibujan en lienzos 2D mientras se carga se apunta y lo pinta otro hilo, que devuelve los píxeles tal como los quiere la tarjeta. Los módulos no se enteran: quien necesite el dibujo en el momento lo tiene, y al acabar la carga cada lienzo vuelve a ser uno normal. Solo con más de cuatro núcleos y en navegadores hechos con Chromium. Con `?grabadora=0` no se usa y con `?grabadora=1`, siempre. Si el hilo falla, pinta la página. |
| `capa.js` | La capa en sí: API pública ampliada, HUD, pausa, carga, audio, calidad, modos a pantalla completa (`M.modos.entrar`), enlaces, puente con la web y cargador de extensiones. Con la nave v4 no imita eventos: la nave ya emite todos los del contrato. Durante un viaje pone la clase `mk-fuera` en `<html>`, para que la hoja de estilo pare lo que nadie ve. |
| `audio.js` | Un solo interruptor de sonido para todo: el botón «Sonido» de la nave suspende o reanuda cada `AudioContext` de la página (universo, vuelo, cine…). Añade a audio-nave los ambientes `espacio`, `paseo`, `vuelo` y `sup-<museo>`, y vuelve al ambiente de la sala al regresar a la nave. |
| `hud.js` | Avisos (`M.hud.toast`), píldoras de estado, la barra de carga con la lista de sistemas (la mueve el compositor, así que sigue aunque la página esté ocupada, y no retrocede nunca: `faltan(n)` le dice cuántos módulos quedan por montar), los botones de plano y pausa de las pantallas táctiles (sin teclado no hay M ni Esc) y el «⟵ Volver a la nave» del universo y del vuelo libre. |
| `enlaces.js` | Enlaces profundos (`#sala=`, `#modo=universo&planeta=`, `#modo=vuelo`, `#museo=`, `#plano`) y puente `postMessage` con la web cuando la nave va en un iframe del mismo origen. |
| `planetas.js` | Catálogo único de planetas: enlaza los ids del universo, del vuelo libre y de los museos de aficiones. |
| `universo-extra.js` | En el universo emite `planet` y `jump` y pone en la ficha del planeta el botón «Descender a …», que lleva a su museo. |
| `extensiones.js` | Lista de módulos de otros hilos que se montan encima (civilizaciones, cartografía estelar, biblioteca, tripulación y los que vienen). `construir.py` sigue los `import` de cada uno: si falta algún fichero (módulo a medio subir), la build lo deja fuera y lo apunta en `version.json` (`omitidas`). |
| `arranque.js` | El telón y el orden del arranque: no se dibuja nada hasta que están todos los módulos y todos los sombreadores; mientras, se calcula la luz rebotada, se manda la geometría y, con la cola de la tarjeta ya vacía, se monta el sonido, callado hasta que se embarca. Las texturas de paredes y suelos se piden nada más nacer la nave, para que nadie las espere al final. En cuanto están los sombreadores se pregunta por las variables de todos: hacerlo entre dibujo y dibujo esperaba cada vez a la tarjeta. Después se estrena cada pieza y se hacen las fotos de los reflejos. Quien pulsa EMBARCAR antes de tiempo ve lo que falta y entra solo (30 s como mucho). |
| `adelanto.js` | Pide los sombreadores de cada módulo en cuanto se monta, para que la tarjeta trabaje a la vez que el procesador, y aplaza lo que necesitaría estrenar alguno (reflejos PMREM, nebulosa del cielo). Regla de oro del arranque: nadie usa un programa hasta que la cola está vacía, porque el primero que lo hace para la página hasta que acaban todos. Va en tandas, y antes de cada una mira si otro módulo ha colgado una lámpara: con una luz de más, lo que se pida sale para tirarlo. |
| `ritmo.js` | Trabajo por partes: lo largo se escribe como generador y se hace en tandas de unos 8 ms que sueltan la página entre una y otra. Así la cortina no se para, y la web puede cargar la nave dormida detrás de la página que se lee. |
| `estreno.js` | Cada pieza dibujada una vez en un papel de 64×36, con su material y con los de los pases de profundidad, y las fotos de los reflejos sin pintar la nave alrededor. Quita los tirones de la primera visita a cada sala. |
| `listos.js` | Preguntar si un sombreador está listo nunca para la página (Chrome solo lleva la cuenta de los 128 últimos programas, y por los demás espera a la tarjeta), y todos quedan guardados en el disco para la próxima visita. Es solo para Chrome: Safari no compila en paralelo hasta que se le pide la extensión, y con esto se quedaba parado 15 s y perdía el 3D. |
| `despedida.js` | Al cerrar un viaje, la tarjeta gráfica no se suelta en el acto: esa orden espera a que acabe todo lo que tenga en cola (0,2 s o más). Se apunta y se hace cuando la cola está vacía y el capitán quieto, hay un panel abierto o la página no se ve. |
| `apagon.js` | Si la tarjeta gráfica se reinicia, o el móvil le quita el 3D a la página mientras se está en otra aplicación, la nave vuelve sola, pero antes se veía una pantalla negra sin explicación mientras se compilaba todo otra vez. Ahora la tapa la pantalla de carga de siempre. Si el navegador no devuelve el 3D, ofrece encender la nave desde cero en el mismo sitio. |
| `memoria.js` | En un móvil la nave entera no siempre cabe en la memoria, y el navegador cierra la página sin decir nada. Lo que se dibuja una sola vez se suelta en cuanto está en la tarjeta (`MALKEVNIA_FIJA(textura)`): unos 180 MB. Si una visita se corta estando a la vista, las de la semana siguiente van ligeras: nivel «bajo» y ninguna imagen de más de 1024 puntos. En un ordenador no hace nada. |
| `entradas.js` | Las entradas del blog (`posts.json`), que al arrancar piden la bitácora y el ordenador de a bordo: se bajan una vez. |
| `formas.js` | La caja de cantos redondos de Three.js y las copias de formas, que la nave repite miles de veces al cargar, con menos cuentas. Salen iguales bit a bit. Quien importa la de Three recibe esta por el mapa de módulos (`MAPA`, en `construir.py`). |
| `ir.js` | `M.ir(enlace)`: ir a cualquier sitio desde fuera, esté como esté la nave. La web lo usa para cambiar de página sin volver a cargarla, y EMBARCAR cuando la dirección trae un destino. |
| `siesta.js` | `M.dormir(si)`: la nave se queda cargada, sin pedir fotogramas ni sonar, mientras se lee otra página de la web. |
| `compas.js` | En una pantalla de 240 Hz o más se dibuja uno de cada dos o tres pasos, unos 120 fotogramas por segundo y todos igual de largos. Sin él la tarjeta dibuja lo que da de sí, que casi nunca son 360, y el movimiento tiembla. Mide la pantalla en marcha, por si la ventana pasa de una a otra, y por debajo de unos 225 Hz no toca nada. `?tope=0` lo quita, para comparar. |
| `ensayo.js` | `M.ensayar(viaje)`: lo mismo para un viaje con escena y dibujante propios, detrás del fundido. Lo usan los museos. |
| `fundido.js` | El viaje se prepara mientras la nave se oscurece, y no después; se destapa cuando ya está todo negro. Cinco segundos después de embarcar descarga, en ratos libres, los ficheros que solo usan los viajes. |
| `paneles.js` | Lo que Chrome tiene que preparar para pintar los paneles de un viaje (esquinas, sombras, fundidos) se ensaya con la cortina casi cerrada, y no a la vista: era lo que congelaba la imagen con la página libre al abrir el paseo. `abrirSobre(caja, viaje)`, en `fundido.js`, ensaya y abre. Desde la 1.9.6 no le hace falta a ninguno de los ocho viajes (`SOLOS`): sin cristal esmerilado, sus paneles ya no piden programas, y el ensayo alargaba la primera visita entre 0,6 y 0,9 s. Lo comprueba, viaje por viaje, `sobra-el-ensayo.cjs`, en `/mnt/project-files/herramientas/costes-de-css/` (con `?intro=0` en la dirección). Lo de a bordo no tiene cortina y se ensaya con muestras, con la nave ya lista y la pantalla de inicio delante: lo que sale al embarcar, que la carga espera 0,6 s como mucho y lleva también un dibujo de cada clase de los que pintan las recreativas (`ensayo.js`, de ese módulo), y luego, sin que lo espere nadie, la vitrina, la bitácora y el plano grande. A quien ya ha pulsado EMBARCAR se le ensayan esos tres antes de abrir, con otros 0,6 s de tope y solo si lo primero ha salido a tiempo. Si va a salir la cinemática, la carga no espera a nada de eso: lo que falte se ensaya en su primer segundo, que es negro. Cada cosa, solo en la primera visita (Chrome guarda esos programas), y otra vez si cambia la versión de la nave o la de Chrome, o a la semana. |
| `muestras.js` | Esas muestras: los paneles de a bordo y los avisos, con sus clases y poco texto. Si un panel estrena un efecto y vuelve a dar un tirón la primera vez que se abre, se añade aquí. |
| `tarjeta.js` | Recuerda qué tarjeta gráfica hay de una visita a otra: preguntarlo al arrancar para la página hasta que la tarjeta acaba lo que tenga en cola. En la primera visita se pregunta una sola vez, nada más abrir. Lo comprueba al final, y si ha cambiado vuelve a elegir la calidad. |
| `calidad.js` | Qué nivel de calidad le toca a cada equipo. Si se reconoce la tarjeta, empieza en el suyo y no mide; si no, mide una vez, con la tarjeta caliente. A bordo solo se mueve la resolución: el nivel cambia en la visita siguiente, salvo que no llegue ni a 26 fotogramas por segundo. Lo recuerda por tarjeta y por pantalla (`localStorage`, `malkevnia.equipo.v2`). |
| `diagnostico.js` | `M.diagnostico`: cuánto duró cada parte del arranque (`arranque`) y cada fotograma de más de 100 ms, con la sala, lo que se compiló o subió en él y la función que lo causó (`tirones`). `Malkevnia.diagnostico.resumen()` en la consola lo escribe todo. |
| `horno.js`, `horno/` | La luz del camarote ya calculada, por calidad. Cada pieza se reconoce por sus vértices: si el módulo cambia una, solo esa se vuelve a calcular a bordo. Se regenera con `node humo/hornear.cjs http://localhost:8810/index.html` y después hay que reconstruir. |
| `pausa.js` | El menú de pausa: acciones a la izquierda y bloques plegables a la derecha. Los módulos meten sus ajustes con `M.pausa.seccion`. |
| `retoques.js` | Los muebles de juegos, biblioteca, ordenador, bitácora y puente (`M.muebles`), y `fundirEstructura`, que junta en una las piezas sueltas de la nave con el mismo material. |
| `visibilidad.js` | Qué se dibuja: de la sala en la que estás, todo; de las demás, solo lo que cae dentro del hueco de una puerta abierta visto desde la cámara; el exterior, solo si hay una ventana a la vista. De unas 300 piezas por mirada a unas 110. Usa `layers`, así que no pisa el `visible` de nadie ni cambia el número de luces. |
| `estilo.css` | Tokens y componentes comunes (púrpura, calma, sci-fi) para que todos los paneles se vean de la misma familia. Ninguno lleva cristal esmerilado ni filetes translúcidos, que paran la imagen la primera vez que salen (apartado 0b). |

La nave se vive en solitario y en la pantalla: Malkev descartó el multijugador y la realidad virtual el 24 de diciembre
de 2026, así que no viajan en la build ni tienen interruptor.

## De qué depende

De ningún otro servidor: Three.js va en `three/` (la 0.160.0, tal como la sirve jsDelivr) y las letras en `letras/` (Fontsource 6.0.0),
cada una con su licencia. De `three/addons/` solo están las piezas que se usan: si un módulo pide otra, `construir.py` lo deja fuera y dice cuál
falta. Se copia de `examples/jsm/` del paquete `three@0.160.0`, con lo que importe ella. En claude.ai solo se garantizan las letras de unos pocos sitios, así que en el artefacto `construir.py` las
cambia por esos mismos ficheros en jsDelivr. Si aun así falta una pieza sin la que la nave no arranca, o el navegador no puede con el 3D,
la portada lo dice y deja reintentar (el guion está en `PARCHES`, no en un módulo, porque lo que falla es que los módulos no llegan).

## Construir y publicar

```sh
python3 construir.py              # monta dist/ desde /mnt/project-files (nave-3d, universo-3d, modulos/*)
python3 construir.py --publicar   # y además la copia a modulos/nave-unificada/ y la fuente a malkevnia-unificada/
python3 construir.py --artefacto artefacto/   # y además la copia preparada para publicarla como Artifact
python3 construir.py --anotar <versión>       # al acabar de publicarla: apunta en artefacto-publicado.json lo que se ha mandado
cd dist && python3 -m http.server 8810   # probar en http://localhost:8810/
```

La build trae solo lo que se ejecuta (sin demos, capturas ni generadores) y escribe `version.json` con la hora de construcción,
la huella de la nave, la fecha de cada módulo y el resultado del canon. El `index.html` lleva una línea `modulepreload` por cada
fichero del arranque, para que se pidan de golpe. Pesa unos 46 MB, casi todo pósters y fotogramas de la
filmoteca y portadas de los libros, que se cargan perezosamente al acercarse.

## Dentro de la web (malkevnia.com/nave)

- Copiar la carpeta `modulos/nave-unificada/` tal cual a `web/public/nave/` (todas las rutas son relativas; entrada `index.html`).
- Servirla en un `<iframe src="/nave/" allow="fullscreen; autoplay">` del mismo origen o como página propia.
- Desde el mismo origen, la nave avisa al padre con `postMessage({ fuente: 'malkevnia', evento, detalle })` (`room`, `mode`, `loaded`, `start`, `achievement`) y acepta `{ fuente: 'malkevnia-web', orden: 'sala', id }` para llevar al capitán a una sala. En la pausa aparece «Volver a malkevnia.com».
- Con `?api=/api/v1` (o automáticamente dentro de la web) `M.datos.get()` lee del catálogo en PostgreSQL; sin API usa los datos embebidos.

## Añadir un módulo

1. Escribe `modulos/<nombre>/montaje.js` con `export default async function montar(M) { … }` siguiendo `CONTRATO.md`.
2. Añade su línea a `unificada/extensiones.js` (las de los módulos previstos ya están).
3. `python3 construir.py --publicar`.

Si el módulo trae su propia escena a pantalla completa, usa `M.modos.entrar(id, { crear, ambiente, botones })`:
la capa hace el fundido, para la nave, cambia el audio, pone «⟵ Volver a la nave» y Esc, y lo deja todo como
estaba al salir.

## Pruebas

Chromium sin tarjeta gráfica (SwiftShader): los milisegundos solo sirven para comparar entre sí. En una tarjeta de verdad mide el
hilo de pruebas (`npm run fluidez` en su rama); sus resultados están en `/mnt/project-files/mediciones/`.

- `node humo/visita.cjs http://localhost:8810/index.html --preset medio`: recorre las salas con una foto de cada una. Avanza los
  fotogramas a mano y espera a que cada uno termine de dibujarse (sin esperar, el navegador guarda en cola todo lo que sube y se
  cierra al llegar a unos 7 GB). Opciones: `--movil` (con `--ancho 750 --alto 340`, en horizontal), `--salas`, `--giros`,
  `--hash modo=vuelo` (enlace directo), `--medir` (hace también el paseo a escondidas y la medida de antes de embarcar, que por
  software se saltan: así la encuentra quien tiene tarjeta gráfica), `--con-intro` y `--pila "texto"` (de dónde sale un aviso de
  consola), `--antes humo/sondas/gl-arranque.js` (apunta cada shader que se compila) y `--preset auto --gpu "NVIDIA GeForce RTX 4080"`
  (como si hubiera esa tarjeta). La cinemática se quita con `?intro=0`, que ya va puesto.
- `--guion humo/guiones/<x>.cjs` comprueba una cosa concreta e imprime «ok» o «FALLO»: `funcional` (pausa, Esc, ajustes), `modos`
  (`MODO=superficie|atlas|paseo|universo|sistema|orbitas|vuelo`), `museos`, `intro`, `avisos` (móvil), `camarote`, `biblioteca`,
  `ordenador`, `recreativas`, `entradas`, `calidad` (cambio de nivel a bordo), `usarlo-todo` (`SALAS=maquinas,…`: usa todo lo que hay en una
  sala, con una foto de cada cosa, y mira que se cierre bien) y `paneles-de-viaje` (abre todos los paneles de un viaje, a cualquier tamaño).
- `node humo/pronto.cjs URL`: pulsa EMBARCAR en cuanto se ve, con cinco conexiones distintas y con las letras sin contestar. El clic no se
  puede perder.
- `node humo/sin-red.cjs URL`: que arranque, embarque y abra los ocho viajes aunque no conteste ningún otro servidor.
- `node humo/averia.cjs URL carpeta-de-fotos`: lo que dice la portada si falta una pieza, si el navegador no tiene 3D o es demasiado antiguo, o si la conexión
  va muy despacio, y que REINTENTAR arranca la nave cuando la pieza vuelve.
- `node humo/memoria.cjs URL carpeta-de-fotos`: en un móvil, que se suelte lo que ya está en la tarjeta sin que nada salga vacío, que tras una visita cortada la siguiente
  vaya ligera (recargar o cambiar de aplicación no es un corte) y qué pasa si la tarjeta se reinicia o el navegador no da más lienzos.
- `node --test humo/calidad.test.mjs`: qué nivel se recuerda para cada equipo, sin navegador.
- `node humo/compas.mjs`: a qué paso se dibuja en pantallas de 60 a 540 Hz, con la hora que baila, fotogramas que tardan y la ventana pasando de una a otra. También sin navegador.
- Rendimiento: `dibujos` (quién dibuja en una sala), `estreno` (qué ve la tarjeta gráfica por primera vez al entrar en cada sala: con
  `--medir` debe salir 0), `horneados` (si la luz se rehace durante el paseo), `visibilidad` (compara píxel a píxel la criba con la
  nave entera, `PARTE=0/4`), `visibilidad-detalle` (qué pieza falta en una mirada), `memoria`, `memoria-dentro`, `subidas`, `ram`,
  `diario` (lo que ha apuntado `M.diagnostico`).
- Qué para la página al arrancar (esperas a la tarjeta, texturas, estrenos): `node humo/esperas.cjs URL --nivel ultra`. Para preguntar algo
  suelto a la nave ya abierta: `node humo/pregunta.cjs URL fichero.js`.
- El arranque: `node humo/perfil-arranque.cjs URL --nivel ultra` dice en qué se va el procesador hasta poder embarcar,
  `node humo/quien-llama.cjs <función>` quién pide lo que tarda, y `node humo/traza-arranque.cjs URL [--tarjeta]` lo mismo con lo del navegador.
- Pulsar dos veces seguidas lo que abre o cierra un viaje: `node humo/doble.cjs URL [caso…]`. Con las teclas y el ratón de verdad, mira que se abra uno
  solo, que al volver no quede ninguno detrás y que la pantalla no esté en negro.
- De un viaje a otro con los enlaces de la web (`Malkevnia.ir`): `node humo/visita.cjs URL --preset bajo --guion humo/guiones/de-viaje-a-viaje.cjs`. Mira que se abra, que la
  pantalla no se quede en negro y que el ratón no lo tenga la nave. También al mismo viaje y nada más salir de él, que es cuando fallaba.
- Esc nada más pedir un viaje con `Malkevnia.ir`: `node humo/esc-pronto.cjs URL [enlace] [ms…]`. La pantalla no se puede quedar en negro.
- De un museo a otro nada más aterrizar en el primero: `node humo/museo-a-museo.cjs URL [ms…]`.
- La pantalla de carga de un viaje, que no salga un momento entre dos negros: `node humo/carga-de-viaje.cjs URL [enlace] [ms…]`. Cuánto espera a salir depende de lo que tardó ese viaje la última vez.
- El sonido con las reglas de un navegador de verdad: `node humo/sonido.cjs URL` mira que no suene nada antes de embarcar, que sí después (con calma, con
  prisa y con Intro) y cuánto ocupa el clic. Y `node humo/primer-sonido.cjs URL`, que el primer `AudioContext` no se cree con la tarjeta
  compilando: en Windows deja la página parada hasta que se vacía la cola.
- A pie por un planeta: `node humo/visita.cjs URL --preset bajo --movil --ancho 390 --alto 844 --guion humo/guiones/a-pie.cjs`. Sigue 24 segundos el aterrizaje y dice
  qué cajas se pisan, qué se sale de la pantalla y qué botón táctil está tapado. Sin `--movil`, lo mismo en un ordenador.
- Un aviso de logro que ya está puesto al sentarse a la terminal del camarote: `node humo/visita.cjs URL --preset bajo --guion humo/guiones/avisos-terminal.cjs`
  mira que no tape la pista de arriba, con su botón SALIR. También en la butaca y en el ojo de buey, y con `--movil` en un teléfono.
- Y dentro de cada viaje, en seis tamaños de ventana: `VIAJES=atlas,sistema,orbitas,superficie,universo,museo node humo/visita.cjs URL --preset bajo --guion humo/guiones/avisos-todos.cjs`
  dice dónde se queda el aviso y qué textos pisa.
- Los avisos con un móvil pequeño tumbado, que es donde menos sitio hay: `node humo/visita.cjs URL --preset bajo --movil --ancho 640 --alto 360 --guion humo/guiones/avisos-tumbado.cjs`. Mira que no tapen
  la ficha de un libro, de una caja o del corcho, ni el tablero de logros, la pausa o el reloj, y que el volante de una válvula deje libres los botones de arriba.
- Textos que se pisan, se salen o se cortan en una pantalla dada: el mismo `visita.cjs`, con `--guion humo/guiones/apretado.cjs`. Abre todos los paneles, usa todo lo de cada sala y entra en los ocho viajes,
  con foto de cada cosa; `QUE=abordo,salas,viajes`, `PANELES=`, `SALAS=` y `VIAJES=` lo acortan. Los que nombran `#room` dentro de un viaje no cuentan: el letrero de la sala sigue ahí, pero debajo.
- Embarcar con un destino en la dirección (`#camarote`, `#universo-izaro`…): `node humo/destino.cjs URL [enlace…]` mira que la pantalla se ponga en negro en el
  acto, que no se vea antes el puente y que se abra ya en su sitio. Con `CINE=1`, lo mismo con la cinemática por delante.
- Que la portada no se mueva mientras carga: `node humo/portada.cjs URL` apunta dónde está EMBARCAR en cada fotograma. Lo que se quiera añadir a la
  pantalla de inicio viene ya puesto en `index.html` (`poner_portada`, en `construir.py`), con su estilo entre las marcas «portada» de `estilo.css`.
- `humo/cola.sh lista.txt` pasa una lista de pruebas de dos en dos. Con tres navegadores a la vez se acaba la memoria.
- `node qa/qa.mjs http://localhost:8810/index.html`: QA completa en escritorio y en móvil (Pixel 7, iPhone 14), con capturas e informe.

## Lo que pesa y lo que desentona

- La sala de máquinas es la más pesada: unos 720.000 triángulos en media y otros tantos en baja. Las demás no llegan a la mitad.
- En baja, las texturas ocupan unos 350 MB de memoria gráfica; las mayores son los lomos de la Kallax (43 MB) y de los libros (60 MB).
- Las letras de imprenta de los museos (Georgia) y los lomos de libros y cajas son a propósito: imitan papel. Todo lo demás va en
  Orbitron, Exo 2 y JetBrains Mono, con los colores de `estilo.css`.
