# Órbitas · el planetario de La Malkevnia

Simulación orbital de verdad para los sistemas de `sistemas-estelares`, con un planetario holográfico para
verla y elegir destino. JavaScript puro para la física; Three.js 0.160 (import map) solo para dibujar. Sin paso
de compilación ni librerías de interfaz.

- **Demo:** `index.html` (`?semilla=orion` cambia de sistema, `?calidad=baja|media|alta`).
- **En la nave:** `montaje.js` pone un proyector en el puente y registra el modo `orbitas`
  (enlaces `#orbitas` y `#orbitas-<cuerpo>`).

## Uso rápido

```js
import { createSystem, diasDesdeFecha } from './orbitas.js';
import { planetarium } from './planetario.js';
import { systemSpec } from '../sistemas-estelares/generador.js';

const sim = createSystem(systemSpec('malkevnia'), { t0: diasDesdeFecha(), escalaTiempo: 0.25 }); // días por segundo
sim.step(dt);                       // dt en segundos reales
sim.stateAt(sim.t + 100);           // { t, r, v } de todos los cuerpos en cualquier fecha
sim.predict(sim.nave, 30);          // trayectoria de la nave a 30 días vista

planetarium(objeto3D, sim);         // maqueta de sobremesa: llama a .update(dt) en tu bucle
planetarium(elementoHTML, sim, { alSalir }); // pantalla completa, con su propio renderer
```

## Qué calcula

| | |
|---|---|
| Órbitas | Kepler jerárquico alrededor del baricentro de cada subsistema, con precesión por los demás cuerpos, relatividad general, achatamiento (J2) y teoría de Delaunay para las lunas. Cualquier fecha al instante, adelante o atrás. |
| N-cuerpos | `setModo('n-cuerpos')`: todos tiran de todos (Hermite de 4.º orden con pasos por bloques). Hay choques, capturas y fugas. Al volver a `'kepler'` se ajustan órbitas nuevas al estado al que se ha llegado, sin saltos. |
| Estabilidad | `estabilidad()` avisa de las órbitas que no aguantarán: planetas demasiado juntos, demasiado cerca de la otra estrella o lunas fuera de su sitio, con el motivo. |
| Eclipses | Umbra, penumbra, anulares, tránsitos y binarias eclipsantes, con oscurecimiento del limbo, sitio de la superficie donde se ven y duración. |
| Mareas y Lagrange | Altura de la marea, calor, acoplamiento; L1 a L5 de cualquier par y si son estables. |
| Nave | Viajes balísticos (Lambert, con ventana de salida, escalas y correcciones) y directos con el motor encendido, que rodean estrellas y planetas. |

Unidades: UA, días y masas solares. Ejes de la escena: Y arriba, órbitas cerca del plano XZ, sentido prógrado de
+X a +Z. `t = 0` es el 1 de enero de 2000 a mediodía.

## `createSystem(meta, opciones)`

`meta` es un `systemSpec` (o el `meta` de `generateSystem`). Opciones: `t0`, `escalaTiempo` (días/s), `lunas`,
`troyanos`, `cometas`, `perturbaciones`, `relatividad`, `presupuestoMs` (tope de cálculo por fotograma en n-cuerpos).

| Miembro | |
|---|---|
| `cuerpos`, `cuerpo(id)`, `raiz`, `nave`, `t` | Cada cuerpo: `id, nombre, tipo ('estrella','planeta','luna','cometa','troyano'), padre, hijos, masa, radio, radioKm, soi, hill, datos` (la ficha original). |
| `step(dt)`, `setEscalaTiempo(d)`, `setPausa(b)`, `setTime(t)`, `setModo(m)`, `restaurar()` | `step` devuelve `{ t, dtDias, limitado }`; `limitado` es `true` si no da tiempo a ir tan rápido. |
| `pos(id)`, `vel(id)`, `stateAt(t)`, `elementos(id)`, `orbitaRelativa(id, n)` | `id` puede ser `'nave'`. |
| `orientacion(id)`, `geografia(id, dir)`, `direccionDe(id, lat, lon)` | Rotación propia y coordenadas de la superficie. |
| `planificar(destino, { modo: 'directo' \| 'balistico' \| 'auto', g })` | Devuelve un plan (`resumen, salida, llegada, duracion, dvTotalKmS, maniobras, prediccion`) o `{ error }` con el motivo en español. |
| `planificarPorPartes(destino, op)`, `proximosEclipsesPorPartes(op)` | Lo mismo, como generadores: cada `next()` calcula un par de milisegundos y el último trae el resultado en `value`. Úsalos con la imagen en marcha. Las versiones de una vez pueden tardar 0,2 s. |
| `ejecutar(plan)`, `cancelarPlan()`, `colocarNave(op)`, `predict(nave, dias)` | |
| `eclipses(t)`, `proximosEclipses({ desde, hasta, max, cuerpo, tipos, porPareja })`, `eclipseDesdeLugar(e, lat, lon)`, `cieloEclipse(e, lat, lon)` | |
| `lagrange(a, b)`, `mareas(id)`, `iluminacion(id)`, `sombras()`, `estabilidad()` | |
| `efemeridesEscena()` | Posiciones listas para mover la escena de `sistemas-estelares` con estas órbitas. |
| `on(evento, fn)` | `eclipse, soi, maniobra, rumbo, llegada, colision, modo, limitado`. Devuelve la función para dejar de escuchar. |

## `planetarium(contenedor, sim, opciones)`

**Con un `Object3D`** devuelve `{ group, update(dt), dispose() }`. Opciones: `radio` (m), `inclinacion`, `calidad`,
`rotulos`. No crea renderer, luces ni bucle, y no avanza la simulación: eso lo haces tú con `sim.step(dt)`.

**Con un elemento HTML** devuelve `{ start, stop, update, cargar(sim), seleccionar(id), proponer(id), verEclipse(e),
setCapas, on('seleccion' | 'destino' | 'llegada' | 'salir'), dispose }`. Opciones: `calidad`, `destino`,
`alSalir` (enseña «Volver a la nave» y activa Esc), `arrancar`.

Las distancias se encogen para que quepa todo (`mapa.js`): las órbitas van una detrás de otra y los cuerpos,
agrandados, pero **las direcciones son las reales**, así que las alineaciones y los eclipses se ven cuando toca.
En Capas se puede pedir la escala real.

Teclas: espacio pausa, `,` y `.` cambian el ritmo, `R` invierte el tiempo, Esc cierra o sale.

## En la nave unificada

`montaje.js` sigue `malkevnia-unificada/CONTRATO.md`. Un solo `sim` para el puente y la pantalla completa, así que el
viaje que empieza en una se ve terminar en la otra. Deja `M.orbitas = { sim, abrir(cuerpo?), cerrar(), maqueta }`.
Necesita `../sistemas-estelares/generador.js`.

## Si tocas el dibujo

- **Direct3D rompe píxeles que el navegador de pruebas perdona.** `pow` de una base negativa (basta el redondeo de
  `1.-dot(N,V)` o un `varying` en el borde de un triángulo) y `atan(0,0)` dan NaN, y el resplandor los convierte en
  cuadrados negros. Las bases van con `clamp` y cada sombreador acaba en `FIN`, que quita lo que se escape. Se
  comprueba con `/mnt/project-files/herramientas/estricto/`, en una ventana de ancho y alto impares.
- **Los bucles de ruido empiezan en `uCero`**, un uniform que siempre vale 0. Si empezaran en `0`, el compilador de
  Direct3D copiaría el ruido entero en cada vuelta: el planeta más lento tardaba cinco veces más en compilar. Las
  octavas van en otro uniform para que lunas y planetas de la misma familia compartan programa.
- **El resplandor se suma en el último paso** (`sumarAlFinal`). Sumado sobre la imagen, como hace three, obliga a
  resolver dos veces el multimuestreo. Por lo mismo el lienzo va sin `antialias`: los bordes los suaviza el compositor.
- **El tamaño del lienzo se cambia al empezar el fotograma**, no en `resize`: cambiarlo después de pintar lo deja en
  negro hasta el siguiente.
- **Lo que tarda va por partes** (`aLoLargo` en `planetario.js`): eclipses, rutas y el trazo de la ruta se calculan
  unos milisegundos en cada fotograma.

## Pruebas

```
node pruebas/fenomenos.test.mjs   # eclipses, sombras, mareas y Lagrange contra valores reales
node pruebas/orbitas.test.mjs     # órbitas, n-cuerpos, viajes y mapa (necesita sistemas-estelares al lado)
```
