# Mundos exóticos · La Malkevnia

Cuarenta y dos tipos de mundos fantasiosos, en siete familias, para el universo de La Malkevnia, generados a partir de una semilla (la lista completa, en `TIPOS.md`): planetas de cristal, mundos rotos con el núcleo al aire, planetas vivos que te miran, ecumenópolis, mundos-tablero con lunas que son dados, ferrofluido que se eriza, anillos-mundo con su propio sol… La misma semilla da siempre el mismo mundo, con su nombre, su lore, sus datos, su civilización, sus lunas y sus pistas para bajar a pie.

Usa **la misma API que `modulos/planetas-procedurales/planetas.js`**, así que se puede enchufar donde ya se use aquel generador. Solo depende de `three` (probado con **three@0.160.0**, el mismo que usa toda la nave).

| Archivo | Qué es |
|---|---|
| `mundos-exoticos.js` | **El generador en un solo módulo ES**: núcleo (semilla, nombres, lore, civilización, gravedad, lunas, anillos, atmósfera) y todos los tipos. |
| `visor.js` | El atlas «Cartografía de lo imposible»: viaje entre mundos, ficha, catálogo, campo gravitatorio, visita a las lunas. |
| `postpro.js` | Render HDR con brillo y compresión de altas luces que usa el visor. |
| `escaparate.js`, `miniaturas.webp` | Semillas escogidas de cada tipo y sus miniaturas para el catálogo. |
| `index.html` | La galería suelta con el visor. |
| `montaje.js` | Extensión para La Malkevnia unificada (`export default async function montar(M)`). |
| `TIPOS.md` | Catálogo de tipos con familia, zonas, peso y descripción (generado). |
| `CONTRATO-TIPOS.md` | Cómo se escribe un tipo nuevo. |
| `dev/fuente/` | Las fuentes: núcleo sin empaquetar, un archivo por tipo, `build.py` y el banco de pruebas. No hace falta para usar el módulo. En la rama `claude/project-thread-tu2fb7` esas fuentes están en la raíz del módulo. |

Para abrir la galería en local hay que servir la carpeta (`npx serve .` o `python -m http.server`) porque los módulos ES no cargan desde `file://`. Enlaces directos: `index.html#k3x9q2` (la semilla decide el tipo), `#cristalino` o `#cristalino--k3x9q2` (tipo y semilla), y `--c4--l3` al final para imponer civilización y lunas.

## Carga

```html
<script type="importmap">
{ "imports": {
  "three": "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js",
  "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"
} }
</script>
<script type="module">
  import * as THREE from 'three';
  import { generatePlanet, planetSpec, randomSeed, EXOTIC_TYPES } from './mundos-exoticos.js';
</script>
```

`three/addons/` solo lo necesita `visor.js` (OrbitControls).

## API

### `generatePlanet(seed, opts?)`

Crea el mundo en Three.js. Devuelve el mismo handle que el generador base, más el color de la estrella:

| Campo | Qué es |
|---|---|
| `group` | `THREE.Group` raíz. Añádelo a la escena y muévelo/escálalo como quieras. Contiene inclinación axial, cuerpo, atmósfera, anillos, satélites y lunas. |
| `mesh` | Malla principal (raycasting / "aterrizar"). |
| `meta` | Datos, lore y pistas de superficie (ver abajo). También en `group.userData.meta`. |
| `update(dt)` | Llamar cada frame con los segundos transcurridos: rotación, animaciones de los shaders, lunas, sombras de anillos, orientación si está acoplado por marea. |
| `setLightDirection(vec3)` | Dirección **hacia** la estrella, en coordenadas de mundo. |
| `setSunPosition(vec3 \| null)` | Alternativa: posición de la estrella; `update()` recalcula la dirección cada frame. |
| `setLightColor(color)` | Color de la estrella (`THREE.Color`, hex o CSS). Tiñe toda la luz directa; lo emisivo (lava, ciudades, bioluminiscencia) no cambia. |
| `lightDirection`, `lightColor` | El `Vector3` y el `Color` compartidos por todos los shaders (se pueden mutar). |
| `gravedad` | Las zonas gravitatorias: `zonas` (las de `meta.zonasGravitatorias`), `mostrar(sí)` enseña la rejilla deformada con sus anillos, partículas y corredores, `posicion(i, vec3)` da el punto de una zona y `en(dirección, t)` la gravedad en g en esa dirección. |
| `moons` | Las mallas de las lunas, con sus datos en `userData.luna`. |
| `dispose()` | Lo saca de la escena y libera geometrías, materiales y texturas. |

`opts`:

| Opción | Por defecto | Notas |
|---|---|---|
| `radius` | `1` | Radio en unidades de escena (escala el grupo). |
| `detail` | `'alta'` | `'alta'` \| `'media'` \| `'baja'`: segmentos, octavas de ruido y número de instancias. `'baja'` para lejanos, `'media'` en móvil. |
| `lightDirection` | `(1, 0.3, 0.3)` | `THREE.Vector3` inicial. |
| `lightColor` | blanco | Color inicial de la estrella. |
| `moons` | `true` | `false` para no crear lunas. |
| `tipo` | según semilla | Fuerza un tipo (`'cristalino'`, `'vivo'`…; lista en `EXOTIC_TYPES`). |
| `temperatura` | del tipo | °C impuestos por un generador de sistemas (órbita y estrella). |
| `lunas` | del tipo | Número de lunas impuesto (0-24). |
| `acopladoMarea` | del tipo | Si `true`, el mundo da siempre la misma cara a la estrella. |
| `civilizacion` | según semilla | Nivel 0-5 o un objeto `{ nivel, … }` que se copia a `meta.civilizacion`. Con `{ nivel, capaExterna: true }` el núcleo no dibuja sus satélites ni el anillo habitado (los pone `modulos/civilizaciones`). |
| `contexto` | — | Cualquier dato; se copia tal cual a `meta.contexto`. |

Cuerpos no esféricos (anillo-mundo, disco, toroide, planeta fracturado…) pueden ocupar más de una unidad: `planetSpec(seed).visual.extent` da el radio visual máximo, útil para colocar la cámara. Las lunas orbitan más allá de `extent` y de los anillos.

### `generatePlanetPorPasos(seed, opts?, { ms, sigue, respiro }?)` → `Promise<handle | null>`

El mismo mundo, calculado en ratos cortos para no parar la imagen: de una vez, la geometría de algunos tipos lleva entre 50 y 300 ms; por pasos, el rato más largo sin soltar la página se queda en unos 20. Úsala siempre que haya algo en movimiento en pantalla.

| Opción | Por defecto | Notas |
|---|---|---|
| `ms` | `6` | Cuánto calcula seguido antes de soltar la página. |
| `sigue()` | siempre sí | Si devuelve `false` a medio camino, se deja y la promesa da `null`. |
| `respiro()` | `setTimeout` | Lo que se espera entre rato y rato: una función que devuelve una promesa. Para trabajar sin prisa, un `requestIdleCallback`. Si la promesa da un número, son los ms del rato siguiente. |

`pasosDe(seed, opts?)` da los pasos a secas (`next()` hasta que `done`) para quien quiera repartirlos a su manera.

### `planetSpec(seed, opts?)` → `{ meta, visual }`

Lo mismo sin tocar la GPU (≈ 0,2 ms por mundo). Sirve para mapas estelares, listados, la ficha o el terreno a pie. Acepta las mismas `opts` que afectan a los datos (`tipo`, `temperatura`, `lunas`, `acopladoMarea`, `civilizacion`, `contexto`).

### `meta`

```js
{
  seed: 'k3x9q2', nombre: 'Rurphaz', designacion: 'MKX-8337d', sector: 'Sahosk-8',
  tipo: 'cristalino', tipoNombre: 'Mundo cristalino', familia: 'mineral', exotico: true,
  radioKm: 8659, gravedad: 0.96, temperatura: 15, duracionDia: 19,   // duracionDia = null si acopladoMarea
  atmosfera: 'tenue y seca, con destellos en suspensión', habitabilidad: 5, estado: 'Observado desde órbita',
  civilizacion: { nivel: 4, nombre: 'Orbital', descripcion: '…', superficiePropia: true },  // niveles: Ninguna, Ruinas, Incipiente, Planetaria, Orbital, Ascendida
  // superficiePropia: el shader del tipo ya pinta las luces de superficie (modulos/civilizaciones se salta las suyas)
  anomaliaGravitatoria: 'Corredores gravitatorios que unen la superficie con sus lunas; algo los usa.',
  acopladoMarea: false,
  lunas: [{ nombre, tipo, tipoNombre, radioKm, periodoDias }],  // tipos: rocosa, helada, volcanica, cristal, exotica, metalica, oceano
  anillos: true,
  extras: { Variante: 'Amatista', … },   // 2-4 datos propios del tipo; Variante siempre está
  superficie: { … },                     // ver abajo
  lore: 'Texto completo…', loreFrases: ['…', '…'],
  contexto: …                            // solo si se pasó en opts
}
```

### `meta.superficie`: pistas para explorar a pie

Pensado para el módulo de superficies (`modulos/superficies/`). Todo son datos planos, coherentes con la variante y la paleta del aspecto orbital:

```js
{
  caminable: true,                // false si no hay suelo (gigantes, fantasmas…)
  plataforma: null,               // si caminable=false: dónde se pisaría ('capa de nubes densa', 'fragmento flotante'…)
  suelo: 'cristal',               // material principal en 1-3 palabras
  paleta: [0x2a1e4a, 0x6b4fa8, 0xb89cff, 0xf0e6ff], // 3-6 colores del terreno, de zonas bajas a altas
  rugosidad: 0.6,                 // 0 liso … 1 muy accidentado (detalle fino)
  relieve: 0.5,                   // 0 llano … 1 montañas o cañones gigantes
  biomas: ['bosque de agujas', 'llanura facetada'],
  liquido: { tipo: 'agua', color: 0x1b6f9a, nivel: 0.3 } | null,
  cielo: { dia: 0x8c7ae6, horizonte: 0xf2b8ff, noche: 0x0b0820, estrellasDeDia: false },
  niebla: { color: 0xc8b8ff, densidad: 0.3 },
  luzAmbiente: 0x4a3c7a,
  emisivo: { color: 0xff6a2a, intensidad: 0.7 } | null,
  flora: ['setas', 'hongos'], rocas: ['cristales', 'columnas', 'torres'], particulas: ['esporas'],
  clima: ['rayos'], fauna: ['medusas', 'voladores'], vida: 0.4,          // vida = densidad de criaturas 0..1
  sonido: ['zumbido cristalino'],
  detalle: { flora: ['setas gigantes', 'micelio luminoso'], rocas: ['prismas hexagonales', 'torres de cristal'], … },
}
```

`flora`, `rocas`, `particulas`, `clima` y `fauna` usan siempre el vocabulario que reconoce `modulos/superficies` (flora: arboles, bosque, hongos, setas, cristales, hierba, pradera, cactus, coral, helechos, juncos, tubos, globos, bulbos, arbustos, flores, manglar, coniferas, palmeras, liquenes, zarcillos, ninguna · rocas: rocas, cantos, bloques, monolitos, agujas, pinaculos, cristales, columnas, arcos, ruinas, torres, cupulas, antenas, obeliscos, estatuas, fosiles · particulas: nieve, ceniza, esporas, polen, polvo, arena, lluvia, chispas, brasas, burbujas, luciernagas, hojas · clima: viento, tormenta, rayos, niebla, auroras, calima, ventisca, lluvia · fauna: pastadores, reptantes, voladores, bandadas, flotantes, medusas, gigantes, marinos, ninguna). Cada tipo las escribe como frases libres y el núcleo las traduce; las frases originales quedan en `detalle` para textos y fichas.

La gravedad está en `meta.gravedad` (g) y la temperatura en `meta.temperatura` (°C).

### Otros exports

- `EXOTIC_TYPES` (alias `PLANET_TYPES`): `{ id: { id, nombre, familia, peso, zonas, descripcionCorta } }`. `zonas` ⊂ `['interior', 'habitable', 'exterior']`.
- `FAMILIAS`: `{ mineral, vida, clima, cosmico, artificial, ludico, extremo }` con su nombre visible.
- `CIVILIZACIONES`: los seis niveles con nombre y descripción.
- `pickExoticType(seed)`: el tipo que tocaría a esa semilla.
- `randomSeed()`, `normalizeSeed(s)`: igual que en el generador base.
- `NOISE_GLSL`, `SPHERE_VERT`, `LIGHT_GLSL`, `CITY_GLSL`: trozos de GLSL compartidos (ruido simplex, fbm, ridged, voronoi, luces de ciudad).
- `REGISTRO_EXOTICOS`, `registroExoticos(pesoTotal)`, `registrarEn(registerPlanetTypes, { pesoTotal })`: ver la sección siguiente.

## Enchufarlo al generador de planetas (planetas.js v2 y v3)

Para que cualquier semilla del universo pueda caer en un mundo exótico sin elegirlo a mano:

```js
import { registerPlanetTypes } from '../planetas-procedurales/planetas.js';
import { REGISTRO_EXOTICOS } from '../mundos-exoticos/mundos-exoticos.js';
registerPlanetTypes(REGISTRO_EXOTICOS);
// o, con otra proporción: registrarEn(registerPlanetTypes, { pesoTotal: 30 })
```

`REGISTRO_EXOTICOS = { origen, tipos: { id: { nombre, peso, zonas, familia, exotico } }, planetSpec, generatePlanet, pasosDe }`. `pasosDe` da el mismo mundo a trozos, para quien construye un sistema entero con la imagen en marcha. Los pesos suman 54 y los del núcleo 100, así que uno de cada tres mundos sale exótico. Cuando sale uno exótico, planetas.js delega en `planetSpec`/`generatePlanet` de este módulo con `opts.tipo` (y `temperatura`, `lunas`, `acopladoMarea`, `contexto`, `civilizacion` si su sistema los decide). Ninguna clave choca con las del núcleo.

## En la nave unificada

`montaje.js` sigue `/mnt/project-files/malkevnia-unificada/CONTRATO.md`:

- **Universo**: registra los tipos en `../planetas-procedurales/planetas.js`. Desde ese momento salen mundos exóticos en la cartografía estelar y en cualquier sitio que use ese generador, siempre con las mallas ligeras.
- **Atlas**: modo a pantalla completa `atlas` con `M.modos.entrar`. El visor trae su botón de volver, su Esc (primero cierra lo que haya abierto y después sale) y su resolución adaptable (`rendimientoPropio: true`). Al salir libera el contexto WebGL.
- **Puente**: la consola delantera de babor gana tres mundos holográficos y la interacción «Atlas de mundos exóticos». No añade colisiones.
- Otras entradas: órdenes `atlas`, `exoticos` y `mundos` del ordenador (admiten tipo y semilla: `atlas coralino a1`), botón en el menú de pausa y enlace directo `#atlas` o `#atlas-coralino--a1`. El enlace lo lee la capa, que avisa con `destino`; el módulo solo lo mira en una nave sin capa, porque leerlo los dos lo abría dos veces.
- Deja en `M.exoticos` toda la API de arriba, más `abrir({ clave } | { tipo, semilla })` (promesa que se cumple al volver; si el atlas se está cerrando, se abre al acabar), `cerrar()`, `abierto` y `visor`.

## El visor y la galería

```js
import { crearVisor } from './visor.js';
const visor = crearVisor(document.body, { hash: true });  // o { modo: 'nave', alCerrar, calidad, tipo, semilla, onMundo, alBajar }
visor.irA({ tipo: 'cristalino', seed: 'k3x9q2' }); visor.siguiente(1); visor.otra(1); visor.azar();
visor.campoGravitatorio(true); visor.enfocarLuna(0); visor.civilizacion(4); visor.dispose();
```

Se viaja de un mundo a otro con un salto, se cambia su civilización, sus lunas, el paso del tiempo y su estrella, se enseña el campo gravitatorio con el nombre de cada zona, se visita cada luna y se guardan mundos en «Tu atlas» (en el navegador). El catálogo tiene buscador, y cualquier palabra es una semilla. Si se pasa `alBajar(meta)`, la ficha enseña «Bajar a pie». Teclas: ← → otro tipo, ↑ ↓ otra versión, R al azar, G campo gravitatorio, C contemplar, F guardar, Z volver atrás, espacio pausa, Esc.

El visor no enseña un mundo hasta que está preparado del todo. Mientras se ve el hiperespacio lo construye por pasos, manda compilar todos sus sombreadores a la vez, dibuja cada uno una vez en un destino de 4×4 (es entonces cuando la tarjeta termina de prepararlo) y espera a que la tarjeta se ponga al día. Lo mismo hace al cambiar la civilización, las lunas o el campo gravitatorio. Y mientras se mira un mundo, va construyendo el que vendría al repetir el último paso.

- `visor.listo` se cumple en cuanto hay algo que enseñar: el hiperespacio en marcha y el primer mundo compilado, justo antes de verlo llegar.
- `visor.meta` y `visor.clave` hablan siempre del mismo mundo, el que está en la escena. En mitad del salto no hay ninguno: `meta` no está y `clave` es ya la del destino. `clave` lleva también la civilización y las lunas si se han tocado (`geoda--b2--c3--l5`); para saber solo qué mundo es, `meta.tipo` y `meta.seed`.
- `telon`, en las opciones, es lo que se espera entonces antes de llegar: milisegundos o una función que devuelve una promesa.
- La raíz puede no estar todavía en la página. `montaje.js` lo aprovecha para ir preparando el atlas mientras la nave funde a negro.
- Chrome también compila programas suyos la primera vez que pinta o funde un panel de HTML (el cristal esmerilado, un título a medio aparecer). El visor los ensaya casi transparentes con el telón echado, hasta que el navegador dice que han salido de verdad por pantalla (`elementtiming`; 1,5 s como mucho). Si lo que los tapa es opaco del todo, Chrome no los dibuja y el ensayo no sirve: `alEnsayar(si)` avisa de cuándo empieza y termina, y `montaje.js` deja entonces la cortina de la nave al 99,6 %, también cuando la tiene cerrada `html.mk-negro`.
- `depurar: true` hace que three compruebe cada sombreador. Para la página en cada estreno, así que es solo para desarrollar.

Los colores y las letras salen de las variables de la nave (`--accent`, `--glow`, `--f-display`…) y, fuera de ella, de los mismos valores por defecto.

## Rendimiento

Todo es procedural (sin texturas descargadas). Un mundo en `'alta'` tiene entre 20 000 y 300 000 triángulos; en `'baja'`, entre 1 000 y 40 000, y de lejos se ve casi igual. Para muchos a la vez usa `'baja'` (es lo que hace `REGISTRO_EXOTICOS` cuando le piden `'media'`) y `moons: false` en los lejanos. Los elementos repetidos (cristales, setas, árboles, islas, fragmentos, satélites) son `InstancedMesh` o `Points` y su número baja con `detail`.

En Windows lo que más se nota es compilar: Direct3D copia cada función en cada sitio donde se llama y despliega los bucles, y un sombreador largo puede tardar segundos. Los de este módulo están escritos para evitarlo (ver «Compilar en Windows», en `CONTRATO-TIPOS.md`): de unos 700, siete pasan de un segundo y el peor tarda tres.

## Añadir un tipo

Lee `CONTRATO-TIPOS.md`: un archivo `tipos/<id>.js` con un único `export default { id, nombre, familia, zonas, peso, spec(rng, base), build(visual, ctx) }`, sin imports. Añádelo a `dev/tipos.json`, escoge unas semillas en `dev/escaparate.json` y ejecuta `node dev/miniaturas.cjs --solo <id>` y `python3 build.py` (que regenera `tipos/index.js`).

## Pruebas

```bash
node dev/specs.mjs 500            # contrato y determinismo de 500 semillas, sin GPU
node dev/shot.cjs --tipo vivo --seeds a1,b2 --views front,night,far --out /tmp/capturas   # capturas en Chromium headless
node dev/hoja.cjs --tipos fam:vida --seeds a1,b2 --views front,night                      # hoja de contacto
node dev/visor-test.cjs --w 390 --h 844 --tactil --pasos "quieto; foto inicio"            # la galería entera
```

Para tocar un sombreador o la forma de construir un mundo sin romper nada:

| Prueba | Qué contesta |
|---|---|
| `node dev/huella.mjs --contra <otra copia>` | ¿Salen los mismos mundos? Compara geometría, matrices, texturas y ficha, sin navegador. Con `--pasos 16` dice qué ratos de cálculo pasan de 16 ms. |
| `node dev/banco.mjs igual <otra copia> todos a1 dia` | ¿Se ven igual, píxel a píxel? |
| `node dev/banco.mjs rotos singuardia todos a1 dia apura=1 w=257 h=257` | ¿Algún sombreador da píxeles rotos en una tarjeta de verdad? Es lo que acaba en un cuadrado negro. Con `conguardia`, contando con la red de seguridad. |
| `node dev/banco.mjs lejos - todos` | ¿Se amontona algo al ver el mundo de lejos? |
| `node dev/negros.mjs --parte 1/5` | Recorre el atlas entero, viajes incluidos, y mira cada fotograma: ni píxeles rotos ni cuadrados negros. |
| `node dev/saltos.mjs --via nave --pasos "abrir; sig; otra; civ 4"` | ¿Qué para la imagen al abrir y al viajar? Programas que se estrenan a la vista, esperas al compilador, subidas y cálculo. |
| `node dev/atributos.mjs` | ¿Hay algún atributo de geometría que obligue a Direct3D a compilar otro sombreador al dibujarlo? |
| `node dev/viajes-test.mjs --semilla 3` | Un mono que toca todos los mandos a destiempo. Hay que pasarlo también con `--reducido`: con movimiento reducido los viajes van por otro camino. |
| `node dev/montaje-test.mjs --raiz dist/modulo` | Abre y cierra el atlas como lo hace la nave, también con un enlace y mientras se cierra. |
| `node dev/ventana-test.mjs` | ¿Sale algún fotograma en negro al cambiar el tamaño de la ventana, girar el móvil o bajar la resolución? |
| `node dev/trazas.mjs <carpeta>[,<otra>]` | Lo que de verdad se para la imagen en cada paso, y qué la para, sacado de la traza de Chrome. Donde importa es en Windows. En Linux, `VENTANA=1 xvfb-run -a node dev/trazas.mjs dist/modulo --w 1280 --h 720` cuenta los programas que Chrome compila para los paneles ya a la vista: tienen que ser cero al abrir y al viajar. Con `CHROME_EXTRA=--enable-skia-graphite` pinta con Graphite, el motor que lleva Chrome en el PC de Malkev. |
| `xvfb-run -a -s "-screen 0 1400x900x24" node dev/paneles.mjs <nave construida> atlas` | Lo mismo dentro de la nave de verdad: qué programas compila Chrome ya a la vista al entrar en cada viaje, y qué panel acababa de aparecer. Los que vienen con `.mk-toast` y `.lg-aviso` son de los avisos de la nave. `--motor graphite`, como arriba. |
| `D3D=<carpeta> bash dev/direct3d/mide.sh vivo` | Lo que tardan sus sombreadores en el compilador de Windows, con Wine. Lo prepara `montar.sh`, en `modulos/superficies/pruebas/direct3d/`. `ver.sh` dice en qué se va el tiempo. |

El navegador de pruebas dibuja por software: perdona las cuentas que dan un píxel roto en Windows (`dev/tarjeta.js` hace que no las perdone) y no tarda en compilar lo que tarda Windows (`dev/saltos.mjs` lo imita). Para comprobarlo en un Windows de verdad, `dev/windows.sh` corre en una máquina de GitHub, sin tarjeta gráfica pero con el Direct3D y el compilador de Windows: se lanza solo al subir un cambio en ese guion (`.github/workflows/atlas-windows.yml`, en la rama de las fuentes) y compara con el atlas de la nave 1.8.

`dev/shot.cjs` y `dev/specs.mjs` necesitan `three` en `lib/three.module.js` (y `node_modules/three` apuntando a él), además de Playwright para las capturas.
