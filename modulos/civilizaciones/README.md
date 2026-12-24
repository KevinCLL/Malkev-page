# Civilizaciones visibles · La Malkevnia

Civilizaciones procedurales que se **ven** desde órbita, de "nadie" a Kardashev III. A partir de una semilla (normalmente la del planeta) salen una especie, una cultura, un nombre, un color de luces y un lore en español; y en Three.js, todo lo que esa civilización ha construido según su nivel: hogueras, campos, ciudades que se encienden de noche, autopistas de ciudad a ciudad, bruma industrial, satélites, tráfico orbital, estaciones, colonias en las lunas, ascensores espaciales, anillo orbital, ecumenópolis, enjambre de Dyson, megaestructuras, puerta estelar y haces que cruzan la galaxia. Si la civilización está extinta, quedan ruinas: cicatrices, cráteres vitrificados, brasas, chatarra en órbita y estaciones vacías dando tumbos.

- `civilizaciones.js`: módulo ES autocontenido. Solo depende de `three` (probado con **three@0.160.0** por import map, como el resto de la nave). Sin texturas: todo son shaders, puntos animados en GPU y geometría procedural.
- `montaje.js`: extensión para la nave unificada (contrato en `/mnt/project-files/malkevnia-unificada/CONTRATO.md`).
- **Con `planetas.js` v3** (2026-12-24) la capa lee el relieve ya horneado del planeta (`uRelieve`, `uNiveles`, `uListo`): las luces caen siempre en tierra firme, evitan las laderas empinadas y siguen la forma de los mundos irregulares. Con la v2 funciona como antes. Los mundos ciudad (`meta.civilizacion.superficiePropia`) conservan sus propias luces. La versión anterior queda en `_civilizaciones-v1.js`.
- `demo.html`: visor con un deslizador de nivel. Importa `../planetas-procedurales/planetas.js`. Para abrirlo en local hay que servir la carpeta `modulos/` (`python -m http.server`), porque los módulos ES no cargan desde `file://`. La semilla va en el hash (`demo.html#hogar`, `#hogar-c2` para otra civilización en el mismo planeta).

## Uso con planetas.js (lo normal)

```js
import { generatePlanet } from '../planetas-procedurales/planetas.js';
import { createCivilization } from '../civilizaciones/civilizaciones.js';

const planet = generatePlanet(seed, { radius: 3 });
scene.add(planet.group);
planet.setSunPosition(sol.position);

const civ = createCivilization(seed, planet.meta, { star: { position: sol.position, radius: 5 } });
civ.attach(planet, { scene });                 // la superficie cuelga de planet.mesh y lo orbital de su inclinación axial
civ.setResolution(renderer.getDrawingBufferSize(new THREE.Vector2()).y);   // y en cada resize

renderer.setAnimationLoop(() => {
  const dt = clock.getDelta();
  planet.update(dt);
  civ.update(dt);                              // después de planet.update
  renderer.render(scene, camera);
});

// Al salir: civ.dispose(); planet.dispose();
```

`civ.meta.existe` dice si la semilla trae civilización. Si no la trae y aun así llamas a `setNivel(n > 0)`, aparece una (útil para el deslizador). Para no pintar nada en planetas vacíos, comprueba `meta.existe` antes de `attach`.

## API

### `civilizationSpec(seed, planetMeta?, { nivel?, estado? })` → `meta`

Datos puros, sin GPU. Barato (se pueden calcular miles para un mapa estelar).

```js
{
  seed: 'hogar', version: 1,
  planeta: 'Vodrydith', tipoPlaneta: 'archipielago',
  existe: true, nivelNatural: 0.13, extintaNatural: false,   // lo que dicta la semilla
  nivel: 1.6, estado: 'viva',                                // lo que se está mostrando ('viva' | 'extinta' | 'ninguna')
  kardashev: 'K 1,60', tipoKardashev: 'I',                   // '—' | '0' | 'I' | 'II' | 'III'
  nivelEscala5: 4,                                           // equivalencia en la escala 0-5 de mundos exóticos
  era: 'ecumenopolis', eraNombre: 'Era de la Ecumenópolis', eraResumen: '…',
  nombre: 'Hegemonía Tranquila de Nadra',
  especie: 'Nadreos', especiePlural: 'máquinas herederas',
  forma: { id: 'maquinas', txt: 'máquinas que heredaron el planeta…', … },
  origen: 'maquinas', origenNombre: 'Sintética',              // 'nativa' | 'colonia' | 'maquinas'
  cultura: { id: 'colmena', nombre: 'colectiva', txt: '…', … },
  superficie: 'terrestre',                                   // 'flotante' en gigantes gaseosos (ciudades que flotan)
  paleta: { id: 'cian', nombre: 'cian', luz: 0x5ff1ff, luz2: 0xa8fff4, acento: 0x3fb8ff },
  poblacion: '2 billones', potencia: '1·10²² W',             // potencia por la fórmula de Sagan
  antiguedad: 4850, mega: ['celosia', 'faros'],
  rasgos: { hogueras, campos, ciudades, carreteras, contaminacion, satelites, trafico, estaciones,
            colonias, ascensores, anillo, ecumenopolis, dyson, mega, puerta, haces, ruinas },  // 0..1
  rasgosVisibles: ['ciudades', 'carreteras', …],
  lore: 'Texto completo…', loreFrases: ['…', '…'],
  cantidades: { satelites, naves, estaciones, ascensores, dyson, flotantes, haces },
}
```

La probabilidad de que haya alguien depende de `planetMeta.habitabilidad` (y los gigantes gaseosos tienen sus propias especies flotantes). Sin `planetMeta` funciona igual, solo con la semilla.

### `createCivilization(seed | meta, planetMeta?, opts?)` → `civ`

Alias: `generateCivilization`.

| `opts` | Por defecto | Notas |
|---|---|---|
| `nivel` | el de la semilla | 0..3 con decimales. |
| `estado` | el de la semilla | `'viva'` \| `'extinta'`. |
| `star` | automático | `{ position: Vector3, radius }` de la estrella para el enjambre de Dyson; `false` para no crearlo. Sin estrella, el enjambre se coloca lejos en la dirección de la luz. |
| `detalle` | `'alta'` | `'alta'` \| `'media'` \| `'baja'`: cantidad de satélites, naves y paneles, y octavas del ruido de la superficie. En la nave, usa `M.calidad()`. |
| `superficie` | `true` | `false` para no pintar la capa de luces/ruinas de la superficie (cuando el planeta ya pinta las suyas). |

| `civ.` | Qué hace |
|---|---|
| `attach(planet, { scene?, star?, porPartes? })` | Lo cuelga de un planeta de `generatePlanet` (o de cualquier `{ group, mesh, lightDirection? }` con superficie de radio 1 en local). Usa `planet.uniforms` (o `planet.mesh.material.uniforms`) para poner las ciudades solo en tierra; si no los hay, inventa continentes propios. Apaga las luces de ciudad del propio shader del planeta (`uCity`) para no duplicar. `scene` es donde va el enjambre de Dyson (por defecto, la raíz del planeta). Con `porPartes: true`, lo que hay en órbita queda pendiente de `anticipar`. |
| `setNivel(n)` | Cambia el nivel al vuelo y devuelve el `meta` actualizado (era, población, lore…). Lo que ese nivel enseña por primera vez (satélites, estaciones, anillo…) se construye en ese momento; después solo se revela. |
| `anticipar(n = 3)` | Construye ya, escondido, todo lo que se verá al subir hasta ese nivel, para compilarlo sin parar la imagen: `civ.anticipar(2); await renderer.compileAsync(planet.group, camera, scene);`. Es opcional. Devuelve la propia civilización. Con un segundo argumento, `anticipar(n, pausa)`, construye una pieza, espera a `pausa()` y sigue con la siguiente, para repartirlo entre fotogramas; entonces devuelve una promesa. |
| `setEstado('viva' \| 'extinta')` | Ruinas o vida. |
| `setResolution(alturaPx)` | Alto del lienzo en píxeles reales (para el tamaño de satélites y naves). |
| `update(dt)` | Cada frame, después de `planet.update(dt)`. |
| `detach()` / `dispose()` | Lo quita / lo quita y libera GPU. |
| `meta`, `nivel`, `estado`, `parts` | Datos y piezas (por si quieres tocar algo a mano). |

### Otros exports

- `eraPara(nivel)`, `ERAS`: las 12 eras, de "Silencio" a "Tipo III · Civilización galáctica".
- `rasgosPara(nivel, estado, meta?)`: intensidad 0..1 de cada rasgo (para leyendas).
- `FEATURES`: lista de rasgos con nombre en español (para chips).
- `ESCALA_EXOTICA`, `kardashevDesdeExotico(n)`, `exoticoDesdeKardashev(k, estado)`: equivalencias con la escala 0-5 de los mundos exóticos.

## Qué aparece en cada nivel

| Nivel | Era | Lo que se ve |
|---|---|---|
| 0 | Silencio | Nada. |
| 0,05 | Edad de las Hogueras | Brasas que parpadean en las costas, de noche. |
| 0,25 | Era Agraria | Mosaico de campos de cultivo de día; aldeas tenues. |
| 0,45 | Ciudades-Estado | Las primeras ciudades se encienden en la cara nocturna. |
| 0,6 | Era Industrial | Bruma ocre (también en el limbo) y autopistas de luz de ciudad a ciudad. |
| 0,8 | Era de la Red | Redes continentales y primeros satélites (destellan al sol, baliza roja en la sombra). |
| 1 | Tipo I | Cielo lleno de satélites; tráfico orbital con estelas y carriles. |
| 1,3 | Era Orbital | Estaciones (rueda, aguja, doble anillo, esfera, colmena, cristal), colonias en las lunas, ascensores espaciales con escaladores. |
| 1,6 | Ecumenópolis | Anillo orbital que se construye alrededor del ecuador (con frente de soldadura); la ciudad cubre los continentes y aparecen arcologías en el mar. |
| 2 | Tipo II | Enjambre de Dyson alrededor de la estrella (paneles hexagonales que destellan). |
| 2,35 | Megaestructuras | Dos de: celosía geodésica, mundo-anillo con paisaje en su cara interior, cilindros de O'Neill, faros polares. |
| 2,8 | Tipo III | Puerta estelar con vórtice (el tráfico entra en ella) y haces de luz que se pierden en la galaxia. |

**Ruinas** (`estado: 'extinta'`): las ciudades se apagan y quedan cicatrices oscuras y algún cráter vitrificado; brasas sueltas de noche; los satélites se vuelven chatarra gris; las estaciones dan tumbos sin luces; el anillo y la celosía se rompen a trozos; la puerta se apaga.

## Con los mundos exóticos

Los mundos exóticos usan `meta.civilizacion = { nivel: 0-5, nombre }` (Ninguna, Ruinas, Incipiente, Planetaria, Orbital, Ascendida). Si `planetMeta.civilizacion` viene así, `civilizationSpec` lo respeta (mismo nombre, nivel equivalente en Kardashev) para que los dos módulos cuenten lo mismo. Si ese mundo ya pinta sus propias luces en la superficie, pon `superficiePropia: true` en `meta.civilizacion` (o `{ superficie: false }` en `createCivilization`) y este módulo solo añade lo orbital y las megaestructuras.

## En la nave unificada (`montaje.js`)

`export default async function montar(M)` deja la API en `M.civilizaciones`:

```js
const civ = M.civilizaciones.paraPlaneta(planet, { scene, star: { position, radius } });  // usa M.calidad() y M.renderer
// en tu bucle: civ.update(dt);   al salir: civ.dispose();
M.civilizaciones.ficha(seed)      // meta o null si allí no hay nadie (para el ordenador de a bordo, el escáner…)
```

Además escucha `scan`, `planet` y `land` y, si en ese planeta hay (o hubo) alguien, avisa con `M.hud.toast`. No crea renderer, bucle ni audio.

## Rendimiento

- Superficie: una esfera con un shader (ruido + Worley sobre la esfera, sin texturas). Se salta los píxeles de mar abierto y las partes que el nivel no necesita. Es más o menos igual de caro que el shader de superficie del propio planeta: para planetas lejanos usa `detalle: 'baja'`.
- Satélites, naves, escaladores, ciudades flotantes y el enjambre de Dyson son `THREE.Points` animados en el vertex shader: una llamada de dibujo cada uno, sin trabajo en CPU por frame.
- Cilindros de O'Neill con `InstancedMesh`. Estaciones con geometría fusionada (una llamada por estación).
- Nivel 0: ninguna llamada de dibujo extra. Nivel 3 con todo: unas 30 (medido con `renderer.info`).
- Cada civilización construye solo lo que enseña su nivel. Montar el resto escondido era lo que más tardaba, y obligaba a compilar sombreadores que nadie iba a ver.
- Las piezas de forma fija (estaciones, esferas, anillos, la puerta) se calculan una vez y las demás civilizaciones usan copias.
- `setNivel` se puede animar cada frame. Solo cuesta algo el fotograma en que aparece una pieza nueva, y `anticipar` lo evita.
- `dispose()` no suelta el último material de cada sombreador: three borra el programa con él, y la siguiente civilización tendría que compilarlo otra vez, entre 6 y 12 de golpe. Lo que queda es el programa; las texturas y la geometría se liberan siempre.
