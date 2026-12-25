# Recreativas de La Malkevnia

Seis máquinas originales que se juegan de verdad en la sala recreativa de la nave: cada juego pinta en su
canvas y ese canvas es la pantalla CRT de su mueble. Módulos ES sin compilar, texto en español, sin
imágenes ni sonidos externos (todo se dibuja y se sintetiza).

| id | Máquina | De qué va | Mandos |
|---|---|---|---|
| `cinturon` | Cinturón de Izaro | romper asteroides con el láser y encadenar cristales | palanca · A láser · B escudo |
| `kallax` | Orden en la Kallax | guardar cajas por colores antes de que se atasque la cinta | palanca elige cubo · A guarda · B cambia la caja |
| `flipper` | Horizonte de Sucesos | pinball vertical con un agujero negro que curva la bola | ◀ ▶ palas · A lanza · B empuja la mesa |
| `pulsar` | Púlsar | juego de ritmo, con la música generada al vuelo | ▲ ▶ ▼ ◀ capturan los pulsos · A elige |
| `carrera` | Anillo de Opalia | vuelo rasante sobre los anillos de un planeta, contra la energía | ◀ ▶ gira · A acelera · B frena |
| `atraque` | Maniobra de Atraque | acoplar la lanzadera a estaciones que giran | ◀ ▶ gira · A propulsor · B estabiliza |

Teclado: flechas o WASD, A = Espacio o Z, B = X, START = Intro o P. En el móvil sale un mando en pantalla.

## Qué hay

| Archivo | Para qué |
|---|---|
| `recreativas.js` | registro de juegos y API pública (sin Three.js) |
| `nucleo.js` | pantalla CRT, mando, estados de recreativa, récords y sonido |
| `juegos/*.js` | un archivo por juego; `_ejemplo.js` es la plantilla comentada |
| `sala-recreativa.js` | la sala 3D: muebles, pantallas, cámara para jugar |
| `decorado.js` | carteles de viaje, máquina de refrescos y pinza de peluches |
| `piezas.js` | texturas y fusión de geometría (la sala entera son unas 66 llamadas de dibujo) |
| `mando-tactil.js` | cruceta, A, B, START y Salir para el móvil |
| `montaje.js` | **lo que carga la nave unificada** (`export default async function montar(M)`) |
| `index.html` | demo suelta: entras en la sala, te acercas y juegas |
| `banco.html`, `pruebas/` | banco 2D y pruebas automáticas (no van a la web) |

## En la nave unificada

`montaje.js` cumple el contrato de `malkevnia-unificada/CONTRATO.md` y no es crítico para arrancar: si falla,
la nave se queda con la sala provisional.

- Amuebla `recreativa` con `M.registerModule(…, { replace: true })`. La nave pone paredes, ventanal y luces.
- Al usar una máquina: `M.suspend()`, `player.seated = true` y la cámara se acerca con `player.x/z/eye/yaw/pitch`.
  Las teclas van a la máquina hasta que te levantas con Esc; entonces `M.resume()`.
- Si la nave cambia de modo o te teletransporta, te levanta en el acto.
- En el móvil apaga `M.movil` mientras juegas y saca su propio mando.
- Un toque o un clic en la pantalla empieza la partida, o la sigue si está en pausa. Jugando no hace nada.
- Mientras juegas, los avisos y los logros de la nave salen junto a la pantalla y no encima. Lo hace `AVISOS`, en `montaje.js`, con
  los nombres de la nave (`#mk-toasts`, `.mk-toast`, `.lg-avisos`, `.lg-aviso`): si cambian, los avisos vuelven a salir en el centro.
- El audio sale por `M.audio` (bus `efectos`). Mientras juegas, la nave baja la voz con `M.audio.duck`, y en Púlsar su
  música calla del todo. El botón «Sonido» de la nave también calla las máquinas (vía `M.audio.onChange`: el bus
  compartido cuelga detrás del volumen general de audio-nave y `setMuted` no lo alcanza).
- La sala queda a media luz con `M.atenuar('recreativa', 0.55)`.
- Enlaces directos: `#recreativas` lleva a la sala y `#recreativas-kallax` te sienta en esa máquina.
- Devuelve `{ sala, jugar(id), salir(), dispose() }`, accesible en `M.extensiones.recreativas`. `jugar(id)` vale desde
  cualquier punto de la nave: si estás lejos, te lleva con un fundido.

Eventos que emite en `window`:

| Evento | Detalle | Cuándo |
|---|---|---|
| `malkevnia:arcade` | `{ game, name, score, record }` | al acabar cada partida real, nunca en la demo |
| `recreativas:record` | `{ id, nombre, puntos, puesto }` | al firmar en el top 5 de una máquina (`puesto` de 0 a 4) |
| `recreativas:premio` | `{ color, total }` | al sacar un peluche de la pinza |

En `localStorage`: `malkevnia:recreativas:<id>` (cinco mejores de cada máquina) y
`malkevnia:recreativas:peluches` (los que hay en el sofá).

## Usar los juegos sueltos

```js
import { listGames, createGame } from './recreativas.js';

listGames();                                  // [{ id, titulo, subtitulo, color, ancho, alto, mando, instrucciones… }]
const juego = createGame('kallax', canvas);   // también crearJuego()
juego.setActive(true);                        // alguien se pone a los mandos (dentro de un gesto, para el sonido)
addEventListener('keydown', e => juego.input(e));
addEventListener('keyup', e => juego.input(e));
juego.input({ type: 'down', button: 'a' });   // left, right, up, down, a, b, start
juego.input({ type: 'toque' });               // un toque en la pantalla: START si la máquina espera por ti; jugando, nada
juego.update(dt);                             // simula y pinta; llámalo en cada fotograma
juego.pause();                                // suelta los botones y pausa (al perder el foco, por ejemplo)
juego.dispose();
```

Opciones del tercer argumento: `escala` (2), `crt` (true: barrido y viñeta en 2D; la sala lo apaga porque lo hace
el shader), `sonido`, `semilla`, `onEstado(estado, anterior)`, `onFin({ id, titulo, puntos, record })`,
`onRecord({ id, nombre, puntos, puesto })`. Estados: `atraccion`, `titulo`, `jugando`, `pausa`, `fin`, `iniciales`,
`salon`. Sin nadie a los mandos la máquina enseña título, récords y una partida jugada por el piloto.

Con `aplazar: true` la máquina nace apagada y el juego se crea a ratos: `juego.preparar(ms)` adelanta trabajo durante unos
milisegundos y devuelve `true` al acabar (`juego.preparada` lo dice sin hacer nada). Si alguien se sienta antes, se termina de
golpe. `juego.update(dt, false)` simula sin pintar, para dar varios pasos en un fotograma.

`configurarSonido({ contexto, destino, volumen, silencio })` hace que suene por un AudioContext ajeno. Si la ficha trae
`musica: true` (Púlsar), el juego pone su propia canción: calla la tuya mientras se juega.

## Usar la sala 3D

```js
import { crearSala } from './sala-recreativa.js';   // Three.js 0.160 por import map: "three" y "three/addons/"
import { JUEGOS } from './recreativas.js';

const sala = crearSala({ juegos: JUEGOS, origen: { x: 0, z: 0 }, casco: true, alUsar: m => jugar(m) });
scene.add(sala.grupo);
sala.actualizar(dt, camera);                         // cada fotograma
```

- `sala.colisiones` (cajas `[x0, z0, x1, z1]`), `sala.interacciones` (máquinas) y `sala.extras` (refrescos y pinza)
  con `{ x, z, r, label, run }`.
- `sala.jugar(id)`, `sala.input(evento)`, `sala.soltar()`.
- `sala.vista(id, camera, { tactil })` → `{ posicion, objetivo }` para poner la cámara delante de la pantalla. Con `tactil` cuenta los
  píxeles de la ventana y deja sitio al mando: si cambian las medidas de `mando-tactil.js`, cambian también aquí.
- `sala.enRayo(ray)` → `{ maquina } | { extra } | null`, para clics.
- `sala.setCalidad('alta' | 'media' | 'baja')`: ritmo de las pantallas en reposo (20, 15 o 10 por segundo).
- Opciones: `casco` (paredes, ventanal y puerta propios), `luces`, `giro`, `ancho`, `fondo`, `alto`, `sonido`,
  `tactil` (muebles sin los rótulos de los botones, que ya lleva el mando), `calidad`, `alAviso(texto, { icono, titulo })`,
  `aplazar` (crea los juegos en los ratos libres del navegador; la promesa `sala.preparada` avisa cuando están los seis),
  `cuando` (otra promesa: con `aplazar`, no se empieza ninguno hasta que se cumpla).

## Escribir un juego nuevo

Copia `juegos/_ejemplo.js`. Un juego solo describe su partida; del título, la pausa, los récords, las iniciales y
la pantalla se encarga el núcleo.

```js
export default {
  id: 'nuevo', titulo: 'Título', subtitulo: 'Dos o tres palabras', descripcion: 'Una frase',
  color: '#7fd6ff', colores: ['#7fd6ff', '#b59bff'],      // el mueble, el neón y la marquesina salen de aquí
  ancho: 320, alto: 240,                                  // 240 × 320 para una pantalla vertical
  mando: { direcciones: 'cuatro', botones: { a: 'Disparar', b: 'Escudo' } },   // cuatro | horizontal | vertical | ninguna
  instrucciones: ['◀ ▶ ▲ ▼ mueve', 'A dispara · B escudo'],
  records: [9000, 7000, 5000, 3000, 1000],                // opcional: las cinco marcas de fábrica
  musica: false,                                          // true si el juego trae su propia canción
  crear(api) {
    return {
      iniciar() {},                 // empieza una partida (también las de demostración)
      actualizar(dt) {},            // dt en segundos; lee api.entrada, suma con api.sumar(n), acaba con api.fin()
      dibujar(g) {},                // contexto 2D en unidades lógicas (320 × 240)
      piloto(dt) { return {}; },    // opcional: { left, right, up, down, a, b } para la demo
      fondo(g, t) {},               // opcional: fondo de la pantalla de título
      pausar() {}, reanudar() {}, terminar() {}, destruir() {},   // opcionales
    };
  },
};
```

Si preparar el juego cuesta más de unos milisegundos (fondos, hojas de imágenes), `crear` puede ser un generador, `*crear(api)`,
con un `yield` entre faena y faena, y la sala lo reparte sin parar la nave. Cada `yield` devuelve `true` si hay prisa: entonces
deja lo que no haga falta para empezar. `cinturon.js`, `flipper.js` y `carrera.js` lo hacen así.

`api` trae `entrada` (`left`, `a`…, `x`, `y`, `pulsa(b)` solo en el fotograma en que se aprieta, `suelta(b)`),
`puntos`, `sonido` (`tono`, `ruido`, `arpegio`), `azar` con semilla, `texto`, `brillo`, `halo`, `crearParticulas`,
`crearEstrellas`, `temblor`, `destello`, `PALETA`, `demo` (true si juega el piloto) y `sentado` (true si hay alguien a los mandos).
Para los textos que saltan al sumar puntos, `relevar(nuevo, vivos)`: si uno sale encima de otro, el que va a durar más se queda.
Usa siempre `api.azar`: con la misma semilla la partida se repite y se puede probar. Después añade el juego a
`JUEGOS` en `recreativas.js` (la sala tiene seis huecos).

La letra de las pantallas es VT323, que viene de Google y puede no llegar. `api.texto` y `api.medir` cuentan con ello: la de repuesto
sale igual de ancha y a la misma altura. Quien escriba con `fillText`, que use `api.letra(tam)` y la línea base `alphabetic`: con las
demás, cada letra se coloca según sus propias medidas. VT323 tampoco trae ◀ ▶ ▲ ▼ ♥ ✕; `api.texto` los dibuja a puntos (`SIGNOS`, en
`nucleo.js`). Otro signo que no traiga saldría con la letra de cada sistema: antes de usarlo, dibújalo ahí.

## Rendimiento

- **Una pantalla por fotograma.** Las máquinas en reposo se turnan: en cada fotograma se pinta y se sube a la gráfica como mucho
  una, la que más tiempo lleva esperando.
- **Creación a ratos.** Los seis juegos y los carteles son 0,35 s de trabajo. En la nave se hace en trozos de unos milisegundos
  mientras el navegador no tiene otra cosa (`aplazar`), y no antes de que la nave esté lista (`cuando`, en `montaje.js`). Crearlos estrena
  lienzos de la tarjeta: si está compilando sombreadores, la primera vez Chrome pone detrás un programa suyo y ni ella ni el resto del
  navegador contestan hasta que se vacía la cola. En dos trazas de Windows fueron 1,5 y 7,2 s. De viaje tampoco se sigue: se espera a
  la vuelta, para no darle tirones.
- **La sala, por tandas.** `montaje.js` la crea con `await crearSalaPorTandas(opciones, ms = 8)`: los mismos objetos que `crearSala`,
  hechos en más de doscientos pasos que sueltan la página cada pocos milisegundos. Lo más largo seguido son unos 30 ms, el primer
  rótulo de neón (`crearSala`, de una vez, son unos 160). Quien añada algo a la sala, que lo escriba en su generador (`hacerSala`,
  `crearDecorado`) con un `yield` entre pieza y pieza.
- **Pocos sombreadores.** Cada material distinto cuesta en Windows entre 0,4 y 1 s la primera vez, y Three reutiliza el sombreador si
  dos materiales tienen las mismas opciones (mapas, transparente, caras, instancias…). El cristal de la pinza va por una cara, con
  cada hoja puesta dos veces, porque un transparente de dos caras son dos sombreadores y dos dibujos. Los peluches del sofá son
  mallas sueltas con el color en una textura, para usar el sombreador de los muebles. Un material repartido entre mallas sueltas y
  mallas con instancias obliga a Three a cambiar de sombreador en cada fotograma: mejor una copia para cada caso.
- **Nada caro a media partida.** Lo que un juego vaya a necesitar después se calcula antes, a ratos. En `carrera.js` el cielo y
  el planeta del sector siguiente se montan mientras se corre el actual; hacerlo al llegar costaba 35-50 ms de golpe.
- **Trampa: colores por vértice y suavizado de bordes.** En un triángulo muy fino, la gráfica saca el color de fuera de su
  intervalo y un neón pinta un píxel de brillo disparado, que el resplandor convierte en mancha o en cuadro negro.
  `colorSeguro(material)`, en `piezas.js`, lo evita (`centroid varying` y `clamp`). Úsalo en cualquier material con
  `vertexColors` que brille.
- **Trampa: `getImageData`** sobre un lienzo que dibuja la gráfica la obliga a terminar todo lo pendiente. Aquí no se usa.
- **Trampa: `putImageData`** sobre un lienzo de la gráfica con transparencia. Con el primero, Chrome comprueba cómo convierte los
  colores: prepara tres programas, lee de la tarjeta y espera a todo lo pendiente (0,37 s de imagen parada, medidos en un PC con
  tarjeta). El disco del planeta de `carrera.js`, que solo se rellena así, lo lleva el procesador. En uno opaco, como el cielo de
  `cinturon.js`, no pasa.
- **Lienzos que se repintan sin parar** (la pantalla del juego y los intermedios de `carrera.js` y `pulsar.js`): piden su contexto con
  `{ willReadFrequently: false }`. La nave pinta los lienzos 2D con el procesador mientras carga, y así estos se quedan en la gráfica.
- **Lienzos que se pintan una vez** (las imágenes que cada juego prepara al crearse): piden su contexto con
  `{ willReadFrequently: true }` y los pinta el procesador. Con la gráfica, Chrome preparaba un programa suyo por cada clase de
  dibujo, con la imagen parada: 24 en los primeros 40 s a bordo de la primera visita. Jugar cuesta lo mismo, porque la gráfica recibe
  cada imagen una sola vez. Los que se vuelven a pintar a media partida van con `false`, como los de arriba.
- **Ensayo de las pantallas.** Las pantallas sí las lleva la gráfica, y entre los seis juegos piden 42 programas de Chrome. Si cada
  máquina estrena los suyos a bordo, la imagen se para una décima en la primera visita. `ensayar()`, en `ensayo.js`, los pide todos a la
  vez: pinta un dibujo de cada clase y devuelve los lienzos. La nave los enseña al final de su carga, casi transparentes, junto con las
  muestras de sus paneles (`unificada/paneles.js`). Si un juego estrena una clase de dibujo (otra mezcla, un degradado en un trazo…),
  `pruebas/programas.mjs` dice cuál falta en el ensayo.
- **Un fotograma por tarea.** Si se pintan dos seguidos en la misma, Chrome puede partirlos por la mitad, y para el trozo que no empieza
  tapando la pantalla usa otros programas. Por eso `preparar()` pinta la demostración y el título en ratos distintos.
- **Pantallas partidas.** También las parte cualquier otro dibujo de la página que le llegue a Chrome con una pantalla a medias: un
  aviso, el plano. Entre los seis juegos son otros 36 programas. Pasa pocas veces (una de cada ocho, al preparar la carrera a bordo),
  pero puede tocar en mitad de una partida. `ensayarMitades()` los pide igual que `ensayar()`, y es para cuando nadie espera: la
  pantalla de inicio, detrás de todo lo demás. `pruebas/programas.mjs` parte aposta cada fotograma, siempre por otro sitio.

## Pruebas

Necesitan Playwright. `RECREATIVAS_TRABAJO` es una carpeta con `tools/node_modules/three` (0.160.0) y `fonts/`;
ahí dejan también las capturas.

```sh
node pruebas/probar.mjs kallax            # un juego: título, partida, piloto, pausa, récords, coste por fotograma
node pruebas/resistencia.mjs kallax       # ocho minutos con el piloto, al azar y sin tocar nada
node pruebas/sala.mjs [--movil [--apaisado]] [--solo paseo,jugar,extras,directo]
node pruebas/nave.mjs --nave /ruta/a/nave-unificada [--movil] [--juego pulsar] [--enlace]
node pruebas/ritmo.mjs carrera             # tirones: en cuántos trozos se crea y qué fotogramas de una partida se salen
node pruebas/textos.mjs [--sin-letras]     # textos que se escriben encima de otro o se salen de la pantalla: ninguno, ni sin VT323
node pruebas/espera.mjs                    # cuándo se crean los juegos: tras `cuando`, nunca de viaje, y al sentarse
node pruebas/iguales.mjs kallax --antes DIR   # la misma partida en dos copias del módulo: dice qué momentos cambian
xvfb-run -a -s "-screen 0 1400x900x24" node pruebas/programas.mjs   # los programas de Chrome que pide cada juego detrás del ensayo: ninguno
```

`nave.mjs` monta el módulo encima de una copia de la nave sin modificarla.

## Actualizar la demo

La demo suelta es un artifact privado: https://claude.ai/artifact/3gnLByXuuqKKGtDdDB5QYd. Se sirve con los ficheros de esta
carpeta que usa `index.html` (`recreativas.js`, `nucleo.js`, `mando-tactil.js`, `sala-recreativa.js`, `piezas.js`, `decorado.js`
y los seis de `juegos/`) y dos copias que aquí no hacen falta porque son módulos vecinos: `vendor/controles-moviles.js` y
`vendor/audio-nave.js`. La página busca primero al vecino (`../audio-nave/…`) y, si no está, la copia de `vendor/`.
