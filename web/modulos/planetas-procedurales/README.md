# Planetas procedurales · La Malkevnia (v3)

Generador de planetas infinitos a partir de una semilla. La misma semilla (con las mismas opciones) da siempre el mismo planeta: nombre, designación, lore, tamaño, relieve, biomas, nubes, anillos, lunas y anomalías.

- `planetas.js`: módulo ES autocontenido. Solo depende de `three` (**three@0.160.0**, el mismo que usa la nave).
- `demo.html`: la página «Planetas sin fin», con viaje de un planeta a otro, ficha, catálogo, civilizaciones y paseo a pie. Para abrirla en local hay que servir la carpeta (`npx serve .` o `python -m http.server`), porque los módulos ES no cargan desde `file://`. Se puede enlazar un planeta con `demo.html#semilla`.
- `demo/`: lo que solo usa esa página (miniaturas del catálogo y copias de los módulos hermanos). La nave no necesita esta carpeta.
- `src/`, `construir.mjs` y `dev/` (en la rama `claude/project-thread-a3mem9`): las fuentes y las hojas de prueba. `planetas.js` se genera con `node construir.mjs`; no se edita a mano.

## Qué trae la v3

- **32 tipos y 88 variantes**, con colores propios por semilla: varios biomas en el mismo mundo, planetas ciudad, 14 mundos de un solo material (oro, diamante, bismuto, ópalo, mercurio líquido…), océanos de magma, mundos invernadero, de metano…
- **Tamaños de verdad**: de asteroides sin forma de esfera a supergigantes. `meta.radioTierras`, `meta.claseTamano` y `meta.escalaVisual` ayudan a compararlos en escena.
- **Sistemas múltiples y anomalías**: planetas dobles y triples que se orbitan, rosetas, mundos en contacto que comparten el cielo, puentes de gas, colas de evaporación, anillos polares o cruzados, mundos ojo, hexágonos polares, impactos gigantes y giro retrógrado.
- **Atmósfera**: bancos de nubes con sombra y huracanes, brumas en capas, géiseres, penachos volcánicos, polvo, auroras con volumen y **rayos ramificados** que nacen dentro de la nube y la iluminan.
- **Fichas que no se repiten**: unas 400 frases, entre ellas 28 que se calculan con los datos de cada planeta, y el orden cambia de una ficha a otra.
- **Más detalle y más barato**: el relieve, el color y las nubes se calculan una sola vez en la GPU y se guardan en mapas cúbicos; cada fotograma solo los ilumina. La resolución sube y baja sola según el tamaño con el que se ve el planeta.

La API de la v2 sigue funcionando sin tocar nada. **Las mismas semillas dan otros planetas**, porque el catálogo ha cambiado.

## Carga

```html
<script type="importmap">
{ "imports": { "three": "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js" } }
</script>
<script type="module">
  import * as THREE from 'three';
  import { generatePlanet, planetSpec, randomSeed, registerPlanetTypes } from './planetas.js';
</script>
```

## `generatePlanet(seed, opts?)` → handle

| Campo | Qué es |
|---|---|
| `group` | `THREE.Group` raíz. Añádelo a la escena y muévelo o escálalo. Contiene todo: inclinación axial, superficie, nubes, atmósfera, anillos, lunas y compañeros. |
| `mesh` | Malla de la superficie (radio 1 en local; para raycasting o colgar cosas que giren con el suelo). |
| `meta` | Datos y lore (ver abajo). También en `group.userData.meta`. |
| `visual` | Parámetros visuales usados. Solo lectura. |
| `uniforms` | Uniforms de la superficie. Siguen los de la v2 (`uCity`, `uCityThr`, `uCityColor`, `uSea`, `uSeedOffset`…) y se añaden `uRelieve` (mapa cúbico: normal en `rgb`, altura en `a`), `uNiveles` (percentiles 3, 50 y 97 de altura, y nivel del mar o −9) y `uListo`. |
| `companions` | `[{ meta, mesh, group }]` de los planetas compañeros. Vacío si está solo. |
| `moons` | `[{ meta, mesh, group, radio }]` de las lunas, para seguirlas con la cámara o detectar que se pulsan. |
| `update(dt)` | Llamar cada frame con los segundos transcurridos. |
| `encuadre(o?)` | `{ centro, radio }` en coordenadas de la escena: la esfera que abarca el planeta **y sus compañeros**. Úsala para colocar la cámara o para no chocar. Acepta un objeto para reutilizar. |
| `preparar(renderer, o?)` | Hornea ya los mapas (miniaturas, capturas, pantallas de carga). Con `{ sincrono: false }` no bloquea y devuelve una promesa que se cumple cuando hay algo nítido que enseñar. `cara` fija la resolución. No es obligatorio llamarla. |
| `listo` | `true` cuando todos los cuerpos tienen mapas. Hasta entonces se ve el planeta con su color medio. |
| `leerAlturas(renderer)` | Copia el relieve a la CPU: `{ altura(dir), tierra(dir), nivelMar, resolucion }`, con `dir` en el espacio local de `mesh`. `null` si aún no está horneado. |
| `setLightDirection(v)` | Dirección **hacia** el sol, en mundo. |
| `setSunPosition(v \| null)` | Posición del sol en mundo; `update()` recalcula la dirección cada frame. |
| `setLightColor(c)` | Tiñe toda la luz, p. ej. rojiza para una enana roja. |
| `lightDirection`, `lightColor` | `Vector3` y `Color` compartidos por todos los shaders. |
| `dispose()` | Lo saca de la escena y libera la GPU. |

### Opciones

| Opción | Por defecto | Notas |
|---|---|---|
| `radius` | `1` | Radio en unidades de escena (escala el grupo; lo demás escala con él). |
| `detail` | `'alta'` | `'alta'` (mapas de hasta 1024 por cara) \| `'media'` (512) \| `'baja'` (256). Usa `'media'` en móvil y `'baja'` en vistas con muchos planetas. |
| `resolucion` | según `detail` | Tope de resolución de los mapas, de 64 a 2048. |
| `moons` | `true` | `false` para no crear lunas (siguen en `meta.lunas`). |
| `alcance` | `4.4` | Hasta dónde pueden llegar lunas y compañeros, en radios del planeta. Súbelo si hay sitio libre alrededor. |
| `lightDirection`, `lightColor` | `(1,0.3,0.3)`, blanco | Valores iniciales. |
| `tipo`, `variante` | por semilla | Fuerza el tipo (del núcleo o registrado) y la variante de la tabla. |
| `multiple` | por semilla | `false` para que nunca tenga compañeros; `true`, `'binario'`, `'triple'`, `'roseta'` o `'contacto'` para forzarlos. |
| `anomalias` | `true` | `false` para un planeta sin rarezas ni compañeros. |
| `zona` | — | `'interior'` \| `'habitable'` \| `'exterior'`: si no hay `tipo`, se elige entre los que encajan en esa zona. |
| `temperatura` | por tipo | °C. Afecta a la habitabilidad. |
| `radioKm` | por tipo | Fuerza el tamaño real (cambia gravedad, masa y clase). |
| `lunas` | por tipo | Número forzado, 0 a 8. |
| `acopladoMarea` | `false` | Sin rotación propia; el día dura un año orbital. |
| `contexto` | `null` | `{ estrella, aUA, periodoDias, zona, sistema }`. Se copia a `meta.contexto` y el lore lo menciona. |
| `civilizacion` | `null` | Se copia a `meta.civilizacion`. Las luces y estructuras las pone `modulos/civilizaciones/`. Los mundos ciudad traen la suya: `{ nivel: 4, superficiePropia: true }`. |

### Por partes: `pasosDe(seed, opts?)`

Un generador que hace lo mismo que `generatePlanet` y suelta la mano entre un cuerpo y otro: el planeta, cada compañero, cada luna, el puente de materia y la cola. Sirve para montarlo con algo a la vista sin que la imagen dé un salto.

```js
const pasos = pasosDe('malkevnia', { detail: 'media' });
let r; do { r = pasos.next(); await respiro(); } while (!r.done);   // respiro(): como quieras soltar la página
const planet = r.value;                                              // el mismo handle de generatePlanet
```

`generatePlanet` corre ese mismo generador hasta el final, así que no hay dos versiones de nada. Si se deja a medias no hay nada que liberar.

## `planetSpec(seed, opts?)` → `{ meta, visual }`

Lo mismo sin crear nada en la GPU. Tarda unas décimas de milisegundo: sirve para mapas, listados o fichas.

### `meta`

```js
{
  seed, nombre, designacion, sector, tipo, tipoNombre, familia /* natural | gas | mineral | ciudad */, origen: 'nucleo',
  variante, varianteNombre, descripcionTipo /* 'Mundo continental de sabanas doradas' */, composicion,
  radioKm, radioTierras, claseTamano /* 'Supertierra' */, escalaVisual /* tamaño sugerido en escena, 0.28-3.4 */,
  densidad /* g/cm³ */, masaTierras, gravedad /* g */, gravedadDesc, velocidadEscape /* km/s */,
  temperatura /* °C */, duracionDia /* h */, duracionDiaTexto, acopladoMarea, rotacionRetrograda,
  atmosfera, habitabilidad /* 0-99 */, estado,
  lunas: [{ nombre, tipo, tipoNombre, descripcionTipo, radioKm, periodoDias, distanciaRadios }],
  anillos, auroras, tormentasElectricas,
  anomalias: [{ clave /* 'binario', 'cola', 'ojo'… */, nombre, descripcion }], sistemaMultiple /* null o { modo, companeros… } */,
  etiquetas, lore, loreFrases, contexto, civilizacion,
  superficie /* pistas para bajar a pie (modulos/superficies) en los tipos que aquel módulo no conoce; null en los demás */
}
```

## Tipos del núcleo

`PLANET_TYPES` (cada uno con `nombre`, `peso`, `zonas`, `gas`, `familia`). En los mundos de un solo material la variante sale siempre de la semilla.

| Clave | Nombre | Zonas | Variantes |
|---|---|---|---|
| `rocoso` | Mundo rocoso | todas | `erosionado` de valles secos · `lunar` lunar, con mares de basalto · `montanoso` de cordilleras · `bicolor` de dos caras · `mercurio` acribillado de cráteres · `placas` partido en placas |
| `desertico` | Mundo desértico | interior, habitable | `negro` de arena volcánica negra · `dunas` de dunas infinitas · `mesas` de mesetas y estratos · `oasis` con oasis y mares pequeños · `palido` pálido, casi blanco · `marciano` de óxido, con volcanes y un gran cañón |
| `oceanico` | Mundo oceánico | habitable | `plancton` teñido de plancton · `global` sin continentes · `tormentoso` de huracanes permanentes · `banquisa` medio helado |
| `archipielago` | Mundo archipiélago | habitable | `volcanico` de islas volcánicas · `atolones` de atolones y lagunas · `laberinto` de canales y estrechos |
| `continental` | Mundo continental | habitable | `tectonico` de cordilleras en los bordes · `pangea` con un supercontinente · `sabana` de sabanas doradas · `templado` con selvas, desiertos y hielos |
| `vergel` | Vergel templado | habitable | `lagos` de mil lagos · `selva` de selva casi total · `floral` cubierto de flores |
| `tundra` | Mundo de tundra | habitable, exterior | `estepa` con estepas frías · `lagos` con lagos helados · `glaciar` con glaciares en marcha |
| `pantanoso` | Mundo pantanoso | habitable | `manglar` de manglares y ríos lentos · `cienaga` de ciénagas · `niebla` bajo niebla perpetua |
| `volcanico` | Mundo volcánico | interior | `grietas` abierto por grietas ardientes · `ceniza` cubierto de ceniza · `calderas` de calderas y volcanes escudo · `coladas` surcado de ríos de lava |
| `magma` | Océano de magma | interior | `oceano` casi todo fundido · `hemisferio` con un hemisferio fundido · `placas` con placas flotantes |
| `invernadero` | Mundo invernadero | interior, habitable | `verdoso` de nubes de cloro · `acido` de nubes de ácido · `coral` de nubes coral · `violeta` de nubes violetas |
| `metano` | Mundo de metano | exterior | `lagos` con lagos de metano · `dunas` con dunas de hollín · `bruma` escondido en bruma naranja |
| `helado` | Mundo helado | exterior | `ganimedes` de terreno surcado y cráteres claros · `triton` de casquete rosado · `encelado` con géiseres en el polo sur · `glaciar` de glaciares azules · `pluton` con una llanura clara y brumas azules · `europa` de hielo agrietado |
| `gaseoso` | Gigante gaseoso | exterior | `tormenta` de tormentas oscuras · `purpura` púrpura · `saturnal` pálido y sereno · `esmeralda` verde y dorado · `joviano` de bandas y gran mancha · `carbon` casi negro, con vetas de brasa · `pastel` en tonos pastel |
| `jupiter_caliente` | Júpiter caliente | interior | `brasa` incandescente en su cara oculta · `hinchado` hinchado y poco denso · `zafiro` azul, con lluvia de vidrio |
| `gigante_helado` | Gigante de hielo | exterior | `marino` verde mar, con remolinos · `uraniano` turquesa liso, tumbado · `neptuniano` azul profundo, con cirros blancos · `lavanda` lavanda |
| `mini_neptuno` | Mini-Neptuno | habitable, exterior | `crema` de bruma crema · `celeste` de bruma celeste · `agua` oceánico bajo vapor · `malva` de bruma malva |
| `hierro` | Mundo de hierro | interior, habitable | con placas de metal / acribillado / con terrazas de metal |
| `oro` | Mundo de oro | interior | con cráteres / en pepita / con pliegues suaves |
| `cobre` | Mundo de cobre | interior, habitable | con cauces verdes / con cráteres con pátina / con crestas rojas |
| `diamante` | Mundo de diamante | interior, exterior | incoloro / rosa / azul / ámbar |
| `obsidiana` | Mundo de obsidiana | interior | vidrio negro |
| `sal` | Mundo de sal | interior, habitable | con salares y lagunas de colores |
| `azufre` | Mundo de azufre | interior, exterior | con volcanes de azufre |
| `malaquita` | Mundo de malaquita | habitable, exterior | con bandas concéntricas |
| `ambar` | Mundo de ámbar | habitable | resina fósil |
| `amatista` | Mundo de amatista | habitable, exterior | con geodas abiertas |
| `opalo` | Mundo de ópalo | habitable, exterior | lechoso / negro |
| `bismuto` | Mundo de bismuto | interior, habitable | con cristales en escalera |
| `marmol` | Mundo de mármol | interior, habitable | veteado |
| `mercurio` | Mundo de mercurio | habitable | metal líquido |
| `ciudad` | Mundo ciudad | todas | `neon` de neón · `dorada` de luces doradas · `jardin` entre reservas naturales · `industrial` industrial, bajo la bruma |

## Tipos registrados (mundos exóticos)

```js
import { REGISTRO_EXOTICOS } from '../mundos-exoticos/mundos-exoticos.js';
registerPlanetTypes(REGISTRO_EXOTICOS);
```

Después, `planetSpec(seed)` y `generatePlanet(seed)` mandan un 35 % de las semillas a tipos registrados y delegan en ese módulo (con `opts.tipo`). `listPlanetTypes()` devuelve el catálogo completo con `origen: 'nucleo' | 'registrado'`. Para que una semilla sea reproducible, registra siempre los mismos módulos y antes de generar. Los handles de tipos registrados no traen `encuadre`, `companions` ni `preparar`: llama con `?.`. Si el módulo registrado trae también `pasosDe(seed, opts)`, sus mundos se montan por partes; si no, van de una vez.

## Nombres y textos

- Los nombres de planetas, lunas y sectores siguen `lore/07-nombres.md`, y `src/12-nombres.js` es una copia de `lore/nombres.js`. Cada semilla se llama igual aquí que en la nave.
- Los textos están en `src/14-textos.js`. Salen de un azar propio (`makeRng(seed, 'lore')`), así que se pueden añadir, quitar o cambiar frases sin que cambie ningún planeta.
- `meta.loreFrases` trae las frases por separado. Si el planeta tiene anomalías, una de ellas es la `descripcion` de la primera: quien ya la enseñe aparte puede quitarla de ahí.

## Utilidades exportadas

- `randomSeed()`, `normalizeSeed(s)` (`a-z0-9-`; "Mi Planeta" y "mi-planeta" son el mismo mundo).
- `makeRng(seed, salt)`, `makeWord(rng, min, max)`, `hashString(s)`.
- `NOISE_GLSL` y `HEIGHT_GLSL`: el ruido y la altura de la v2, que siguen por compatibilidad. **La superficie de la v3 ya no usa esa altura**: para saber qué es tierra, lee `uniforms.uRelieve` y `uniforms.uNiveles` en el shader o usa `leerAlturas` en la CPU.

## Ejemplo

```js
const planet = generatePlanet('malkevnia', { radius: 3, detail: 'media', zona: 'habitable' });
planet.group.position.set(40, 0, -60);
planet.setSunPosition(new THREE.Vector3(0, 0, 0));
planet.setLightColor(0xffd2b0);
scene.add(planet.group);

renderer.setAnimationLoop(() => {
  planet.update(clock.getDelta());
  renderer.render(scene, camera);
});
```

## Rendimiento

- El horno trabaja a ratos, entre fotogramas, y nunca manda más trabajo antes de que la GPU acabe el anterior. En cada paso estrena un sombreador como mucho. Hay un horno por `renderer`, compartido por todos los planetas.
- Leer algo de la tarjeta para la página hasta que Chrome despacha todo lo que tiene en cola, aunque el dato lleve rato listo. Preguntar por las variables de un programa nuevo, también. El horno hace las dos cosas en `atiende` (`src/80-horno.js`): entre fotogramas, de una en una y cuando la tarjeta contesta enseguida, o a los tres segundos si no hay manera. Cualquier otra pregunta a la tarjeta (`get…`, `read…`) tiene que ir por ahí.
- Un planeta sale igual se pinte de una vez o entre fotogramas. Sus alturas de referencia (`uNiveles`: las del 3, 50 y 97 % de la superficie y el nivel del mar) se miden siempre en la misma muestra, seis caras de 64 píxeles, sea cual sea el tamaño de los mapas.
- Un planeta recién creado se ve primero con su color medio, a los pocos fotogramas con mapas de 128 y después se afina. Para que no se note, créalo un poco antes de enseñarlo o espera a `planet.preparar(renderer, { sincrono: false })`.
- Los mapas se piden cuando el planeta se dibuja: uno que no está en cámara no gasta nada.
- Si un planeta pasa mucho rato viéndose pequeño, libera los mapas grandes él solo.
- `renderer.compileAsync(escena, camara)` antes de enseñarlo evita el tirón de compilar los shaders la primera vez. Aun así, la tarjeta termina de preparar cada uno cuando lo dibuja por primera vez. Si son muchos, conviene estrenarlos antes de enseñar el planeta, de uno en uno, como hace `ensaya` en `demo.html`.
- `generatePlanet` tarda unos 2 ms en la página, sin contar los mapas, así que se puede llamar con la imagen en marcha. Los primeros tardan más, sobre todo los dobles y triples: para esos está `pasosDe`. Las esferas salen de `src/88-geometria.js`, que calcula cada tamaño una sola vez: hacer una con `THREE.SphereGeometry` a 160×80 cuesta 5 ms.
- Los planetas comparten sombreadores. Para pintar los mapas de trescientos planetas al azar bastan 31, y cuando ya están compilados, un planeta nuevo solo tiene que pintarse.
- `dispose()` no suelta el último material de cada sombreador. three borra el programa con él, y el siguiente planeta tendría que compilarlo otra vez. Las texturas y la geometría se liberan siempre.

## Si tocas los sombreadores

Las fuentes están en `src/7*.js` y `src/8*.js`. Chrome en Windows las traduce a Direct3D, y dos fallos solo salen allí:

- **Cuadrados negros.** `pow()` de un número negativo, aunque sea −0,0000001 por un redondeo, no da un número; `log(0)`, `atan(0,0)` y `normalize(vec3(0))` tampoco. Un solo píxel así, al pasar por el resplandor, se ve como un cuadrado negro. La base de un `pow` va siempre con `max(…,0.0)`, los cosenos con `sat(dot(…))` y los cuadrados con `cuad(…)`. Una capa que suma luz tampoco puede bajar de cero.
- **Planetas que tardan en aparecer.** Compilar un sombreador lleva allí unas décimas, y hay dos maneras de multiplicarlas:
  - **Llamar al ruido en varios sitios.** Direct3D lo copia entero en cada uno. Cada sombreador del horno llama a `snG` una sola vez, dentro de `OCTAVAS` (`src/70-glsl-ruido.js`), y pide sus ruidos en una tabla, con `RUIDO(…)`. Los del relieve y los de la roca se apuntan también en `RUIDOS_RELIEVE` y `RUIDOS_ROCA` (`src/90-cuerpo.js`).
  - **Hacer uno para cada combinación.** Un sombreador sabe hacer una familia de ingredientes (`FAMILIAS_RELIEVE` y `FAMILIAS_ROCA`) y `uHay` le dice cuáles usa el planeta. Un ingrediente nuevo se añade a `INGREDIENTES` y a las familias donde haga falta, y su código va entre `#ifdef I_X` e `if(HAY(I_X))`. Cuántos volcanes, cráteres o ciclones hay va en un uniform, nunca en un `#define`.

Lo primero se prueba sin Windows con `node dev/rotos.cjs planetas` y `node dev/rotos.cjs civ` (en la rama), que imitan sus cuentas y dicen qué pieza falla. Lo segundo se mide con el compilador de Direct3D que hay en `modulos/superficies/pruebas/direct3d/`.

## Pruebas

Están en `dev/`, en la rama. Necesitan Playwright y una carpeta con three@0.160.0, que se les dice con `NM=/ruta/node_modules`. Todas dibujan por software: sus tiempos solo sirven para comparar dos versiones entre sí.

| Prueba | Qué contesta |
| --- | --- |
| `node dev/comparar.cjs variantes HEAD` | ¿Se ve igual que en otra versión, píxel a píxel? Con `planetas`, los mundos enteros, con lunas y compañeros; con `civ`, las civilizaciones. En vez de `HEAD` vale cualquier versión de git o un fichero. |
| `node dev/comparar.cjs ratos` | ¿Sale igual un planeta pintado entre fotogramas y a la vez que otros dos que solo y de una vez? |
| `node dev/cola.cjs HEAD` | ¿Se para la página al pintar un planeta con la tarjeta ocupada, como al cargar la nave? |
| `node dev/saltos.cjs` | ¿Cuánto se para la demo al viajar y mientras se mira un planeta? |
| `node dev/rotos.cjs planetas` | ¿Hay píxeles que en Windows, Mac o móviles saldrían como cuadrados negros? |
| `node dev/hoja.cjs salida.png lista.json` | Una hoja con muchos planetas, para mirarlos de un vistazo. |
