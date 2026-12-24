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

`REGISTRO_EXOTICOS = { origen, tipos: { id: { nombre, peso, zonas, familia, exotico } }, planetSpec, generatePlanet }`. Los pesos suman 54 y los del núcleo 100, así que uno de cada tres mundos sale exótico. Cuando sale uno exótico, planetas.js delega en `planetSpec`/`generatePlanet` de este módulo con `opts.tipo` (y `temperatura`, `lunas`, `acopladoMarea`, `contexto`, `civilizacion` si su sistema los decide). Ninguna clave choca con las del núcleo.

## En la nave unificada

`montaje.js` sigue `/mnt/project-files/malkevnia-unificada/CONTRATO.md`:

- **Universo**: registra los tipos en `../planetas-procedurales/planetas.js`. Desde ese momento salen mundos exóticos en la cartografía estelar y en cualquier sitio que use ese generador, siempre con las mallas ligeras.
- **Atlas**: modo a pantalla completa `atlas` con `M.modos.entrar`. El visor trae su botón de volver, su Esc (primero cierra lo que haya abierto y después sale) y su resolución adaptable (`rendimientoPropio: true`). Al salir libera el contexto WebGL.
- **Puente**: la consola delantera de babor gana tres mundos holográficos y la interacción «Atlas de mundos exóticos». No añade colisiones.
- Otras entradas: órdenes `atlas`, `exoticos` y `mundos` del ordenador (admiten tipo y semilla: `atlas coralino a1`), botón en el menú de pausa y enlace directo `#atlas` o `#atlas-coralino--a1`.
- Deja en `M.exoticos` toda la API de arriba, más `abrir({ clave } | { tipo, semilla })` (promesa que se cumple al volver), `cerrar()`, `abierto` y `visor`.

## El visor y la galería

```js
import { crearVisor } from './visor.js';
const visor = crearVisor(document.body, { hash: true });  // o { modo: 'nave', alCerrar, calidad, tipo, semilla, onMundo, alBajar }
visor.irA({ tipo: 'cristalino', seed: 'k3x9q2' }); visor.siguiente(1); visor.otra(1); visor.azar();
visor.campoGravitatorio(true); visor.enfocarLuna(0); visor.civilizacion(4); visor.dispose();
```

Se viaja de un mundo a otro con un salto, se cambia su civilización, sus lunas, el paso del tiempo y su estrella, se enseña el campo gravitatorio con el nombre de cada zona, se visita cada luna y se guardan mundos en «Tu atlas» (en el navegador). El catálogo tiene buscador, y cualquier palabra es una semilla. Si se pasa `alBajar(meta)`, la ficha enseña «Bajar a pie». Teclas: ← → otro tipo, ↑ ↓ otra versión, R al azar, G campo gravitatorio, C contemplar, F guardar, Z volver atrás, espacio pausa, Esc.

Los colores y las letras salen de las variables de la nave (`--accent`, `--glow`, `--f-display`…) y, fuera de ella, de los mismos valores por defecto.

## Rendimiento

Todo es procedural (sin texturas descargadas). Un mundo en `'alta'` tiene entre 20 000 y 300 000 triángulos; en `'baja'`, entre 1 000 y 40 000, y de lejos se ve casi igual. Para muchos a la vez usa `'baja'` (es lo que hace `REGISTRO_EXOTICOS` cuando le piden `'media'`) y `moons: false` en los lejanos. Los elementos repetidos (cristales, setas, árboles, islas, fragmentos, satélites) son `InstancedMesh` o `Points` y su número baja con `detail`.

## Añadir un tipo

Lee `CONTRATO-TIPOS.md`: un archivo `tipos/<id>.js` con un único `export default { id, nombre, familia, zonas, peso, spec(rng, base), build(visual, ctx) }`, sin imports. Añádelo a `dev/tipos.json`, escoge unas semillas en `dev/escaparate.json` y ejecuta `node dev/miniaturas.cjs --solo <id>` y `python3 build.py` (que regenera `tipos/index.js`).

## Pruebas

```bash
node dev/specs.mjs 500            # contrato y determinismo de 500 semillas, sin GPU
node dev/shot.cjs --tipo vivo --seeds a1,b2 --views front,night,far --out /tmp/capturas   # capturas en Chromium headless
node dev/hoja.cjs --tipos fam:vida --seeds a1,b2 --views front,night                      # hoja de contacto
node dev/visor-test.cjs --w 390 --h 844 --tactil --pasos "quieto; foto inicio"            # la galería entera
```

`dev/shot.cjs` y `dev/specs.mjs` necesitan `three` en `lib/three.module.js` (y `node_modules/three` apuntando a él), además de Playwright para las capturas.
