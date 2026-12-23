# Mundos exóticos · La Malkevnia

Cuarenta y dos tipos de mundos fantasiosos para el universo de La Malkevnia, generados a partir de una semilla: planetas de cristal, mundos rotos con el núcleo al aire, planetas vivos que te miran, ecumenópolis, mundos-tablero con lunas que son dados, ferrofluido que se eriza, anillos-mundo con su propio sol… La misma semilla da siempre el mismo mundo, con su nombre, su lore, sus datos, su civilización, sus lunas y sus pistas para bajar a pie.

Usa **la misma API que `modulos/planetas-procedurales/planetas.js`**, así que se puede enchufar donde ya se use aquel generador. Solo depende de `three` (probado con **three@0.160.0**, el mismo que usa toda la nave).

| Archivo | Qué es |
|---|---|
| `mundos-exoticos.js` | Núcleo: semilla, nombres, lore, datos, civilización, gravedad, lunas, anillos, atmósfera, satélites, registro de tipos. |
| `tipos/<id>.js` | Un archivo por tipo (shaders GLSL y geometría propia). `tipos/index.js` los registra. |
| `mundos-exoticos.bundle.js` | **Todo en un solo módulo ES** (núcleo + 42 tipos). Generado por `build.py`; misma API. |
| `visor.js` | Visor reutilizable «Cartografía de lo imposible» (ficha, navegación, catálogo, luz). |
| `galeria.html` | Galería suelta con el visor. Semilla en el hash. |
| `montaje.js` | Extensión para La Malkevnia unificada (`export default async function montar(M)`). |
| `TIPOS.md` | Catálogo de los 42 tipos con familia, zonas, peso y descripción (generado). |
| `CONTRATO-TIPOS.md` | Cómo se escribe un tipo nuevo. |
| `build.py` | Regenera el bundle, `dist/galeria-artifact.html` (galería en un único HTML) y `TIPOS.md`. |
| `dev/` | Banco de pruebas (capturas headless, comprobación de specs). No hace falta para usar el módulo. |

Para abrir la galería en local hay que servir la carpeta (`npx serve .` o `python -m http.server`) porque los módulos ES no cargan desde `file://`. Enlaces directos: `galeria.html#k3x9q2` (la semilla decide el tipo) o `galeria.html#cristalino--k3x9q2` (tipo forzado).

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
  import { generatePlanet, planetSpec, randomSeed, EXOTIC_TYPES } from './mundos-exoticos.bundle.js'; // o './mundos-exoticos.js'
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
  seed: 'k3x9q2', nombre: 'Rurphaz', designacion: 'MKX-8337Δ', sector: 'Sahosk-8',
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

## Enchufarlo al generador de planetas (planetas.js v2)

Para que cualquier semilla del universo pueda caer en un mundo exótico sin elegirlo a mano:

```js
import { registerPlanetTypes } from '../planetas-procedurales/planetas.js';
import { REGISTRO_EXOTICOS } from '../mundos-exoticos/mundos-exoticos.bundle.js';
registerPlanetTypes(REGISTRO_EXOTICOS);
// o, con otra proporción: registrarEn(registerPlanetTypes, { pesoTotal: 30 })
```

`REGISTRO_EXOTICOS = { origen, tipos: { id: { nombre, peso, zonas, familia, exotico } }, planetSpec, generatePlanet }`. Los pesos suman 54, que con los 13 tipos del núcleo sumando 100 dejan los exóticos en un ~35 % del total. Cuando sale uno exótico, planetas.js delega en `planetSpec`/`generatePlanet` de este módulo con `opts.tipo` (y `temperatura`, `lunas`, `acopladoMarea`, `contexto`, `civilizacion` si su sistema los decide). Ninguna clave choca con las del núcleo.

## En la nave unificada

`montaje.js` sigue `/mnt/project-files/malkevnia-unificada/CONTRATO.md`:

- Publica la API en `M.exoticos` (todo lo de arriba, más `abrir({ semilla, tipo })`, `cerrar()` y `abierto`).
- Registra los tipos en planetas.js v2 si encuentra `M.planetasProcedurales.registerPlanetTypes` o `globalThis.PlanetasProcedurales.registerPlanetTypes` (al montar o tras `malkevnia:modules` / `malkevnia:loaded`).
- Modo a pantalla completa **`cartografia`**: el atlas de mundos exóticos con renderer propio que se libera al salir (`dispose` + `forceContextLoss`). Al entrar: `M.suspend()`, emite `malkevnia:mode` `{ mode: 'cartografia' }` y `M.audio.ambiente('espacio')`; botón «⟵ Volver a la nave» y Esc para salir, que emite `{ mode: 'nave' }` y llama a `M.resume()`. Respeta `M.calidad()`.
- Se abre con los comandos del ordenador de a bordo `atlas`, `cartografia` o `exoticos` (admiten semilla y tipo: `atlas k3x9q2 cristalino`) y desde una entrada del menú de pausa.
- Cada mundo mostrado emite `malkevnia:scan` `{ seed, name, type, exotico: true }`.

## El visor y la galería

```js
import { crearVisor } from './visor.js';
const visor = crearVisor(document.body, { hash: true });  // o { modo: 'nave', alCerrar, calidad, semilla, tipo, onMundo }
visor.mostrar('k3x9q2', 'cristalino'); visor.siguiente(1); visor.dispose();
```

Ficha de exploración con datos, civilización, zonas gravitatorias, lunas, datos propios del tipo, pistas de superficie y bitácora; navegación anterior/siguiente (reproducible: la siguiente de una semilla es siempre la misma), semilla editable y copiable, filtro por familia o tipo, modo «recorrer todos los tipos» con la misma semilla, catálogo, hora y color de la estrella. Teclas: ← → para navegar, R al azar, Esc.

## Rendimiento

Todo es procedural (sin texturas descargadas). Un mundo a pantalla completa en `'alta'` es lo más caro; para muchos a la vez usa `'baja'` y `moons: false` en los lejanos y crea el detalle alto solo al acercarte. Los elementos repetidos (cristales, setas, árboles, islas, fragmentos, satélites) son `InstancedMesh` o `Points` y su número baja con `detail`.

## Añadir un tipo

Lee `CONTRATO-TIPOS.md`: un archivo `tipos/<id>.js` con un único `export default { id, nombre, familia, zonas, peso, spec(rng, base), build(visual, ctx) }`, sin imports. Añádelo a `tipos/index.js` y ejecuta `python3 build.py`.

## Pruebas

```bash
node dev/specs.mjs 500            # contrato y determinismo de 500 semillas, sin GPU
node dev/shot.cjs --tipo vivo --seeds a1,b2 --views front,night,far --out /tmp/capturas   # capturas en Chromium headless
```

`dev/shot.cjs` y `dev/specs.mjs` necesitan `three` en `lib/three.module.js` (y `node_modules/three` apuntando a él), además de Playwright para las capturas.
