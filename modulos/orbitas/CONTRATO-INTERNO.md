# Módulo `orbitas` · contrato interno de trabajo (borrador para repartir el trabajo)

Carpeta de desarrollo: `/home/user/Malkev-page/modulos/orbitas/`
(se copiará al final a `/mnt/project-files/modulos/orbitas/`).
Módulos hermanos disponibles en `/home/user/Malkev-page/modulos/sistemas-estelares/` y `/home/user/Malkev-page/modulos/planetas-procedurales/`
(copias de solo lectura de otros hilos: NO los modifiques).

Ficheros y dueños:

| Fichero | Dueño | Depende de |
|---|---|---|
| `orbitas.js` | hilo principal | nada (JS puro, sin Three.js) + `fenomenos.js` |
| `fenomenos.js` | trabajador A | nada (JS puro) |
| `pruebas/fenomenos.test.mjs` | trabajador A | node ≥ 18 |
| `planetario.js` | trabajador B | `three` (importmap, three@0.160.0), `three/addons/...`, `orbitas.js` |
| `index.html` (demo) | trabajador B | todo lo anterior + `../sistemas-estelares/generador.js` |
| `montaje.js` (nave unificada) | hilo principal | `planetario.js` |
| `README.md` | hilo principal | — |

Texto visible siempre en español con tildes. Nada de librerías de UI externas.
Estética: nave espacial tranquila, "solos en nuestra propia nave cruzando el espacio"; tonos púrpura
(`#9b7bff`, `#b59bff`), cian (`#7fd6ff`), verde menta (`#6affc8`) y ámbar para la nave (`#ffc27a`).
Calmado, nada de cyberpunk agresivo.

---------------------------------------------------------------------

## 1. Unidades, marco y convenciones (comunes a todo)

- Distancia: **UA**. Tiempo: **días**. Masa: **masas solares (M☉)**. Velocidad: **UA/día**.
- `G = 2.9591220828559115e-4` UA³/(M☉·día²). `UA_KM = 149597870.7`. 1 UA/día = 1731.456837 km/s.
  Velocidad de la luz `C_UA_DIA = 173.1446326846693`. `MASA_TIERRA = 3.0034896149157645e-6` M☉. `RADIO_SOL_UA = 0.004650467`.
- Vectores: arrays `[x, y, z]` o cualquier indexable (Float64Array, subarray). Las funciones que devuelven
  vectores aceptan un `out` opcional.
- Marco inercial **baricéntrico del sistema** (origen = baricentro raíz). Ejes como la escena de
  sistemas-estelares: **Y arriba** (polo del plano de referencia); las órbitas viven cerca del plano XZ;
  el movimiento prógrado va de +X hacia +Z (momento angular hacia −Y).
- Elementos orbitales (misma convención que `keplerPosition` de `sistemas-estelares/generador.js`):
  `{ a, e, inclinacion, nodo, argPeri, M0, epoca, n, periodo }`: rotación = argPeri dentro del plano
  (x→z), luego inclinación sobre X, luego nodo sobre Y. `M0` = anomalía media en `epoca` (días).

## 2. `orbitas.js` (hilo principal)

```js
import { createSystem, crearMapa, kepler, lambert, CONST } from './orbitas.js';
const sim = createSystem(spec, opts);   // spec = systemSpec(seed) de sistemas-estelares/generador.js
```

### 2.1 `sim.cuerpos: Cuerpo[]` (orden fijo; `cuerpo.indice` = posición en los arrays de estado)

```js
{
  id,          // 'A' estrella · 'AB' baricentro de un par · 'A-b' planeta · 'A-b-1' luna · 'cometa-1'
               // · 'A-c-L4-0' troyano · 'nave'
  nombre,      // para mostrar
  tipo,        // 'estrella' | 'baricentro' | 'planeta' | 'luna' | 'cometa' | 'troyano' | 'nave'
  subtipo,     // clase estelar ('G', 'agujero-negro'…), tipo de planeta ('gaseoso'…), tipo de luna…
  padre,       // id del cuerpo o baricentro alrededor del que orbita (null en la raíz)
  hijos,       // ids
  indice,
  masa, mu,    // M☉ y G·masa (0 en partículas de prueba)
  radio,       // UA (radio físico real)
  radioKm,
  color,       // 0xRRGGBB
  luminosidad, // L☉ (solo estrellas; 0 si no emite)
  temperaturaK,
  periodoRotacion, // días (o null)
  acoplado,    // true si está acoplado por marea a su padre
  soi, hill,   // UA (esfera de influencia de Laplace y radio de Hill)
  virtual,     // true en baricentros (no tienen masa propia ni se dibujan como cuerpo)
  datos,       // objeto original del spec (estrella/planeta/cometa) para las fichas, o null
}
```

### 2.2 Estado y tiempo

- `sim.t` (días), `sim.escalaTiempo` (días simulados por segundo real; puede ser negativa), `sim.pausado`,
  `sim.modo` (`'kepler'` = efemérides analíticas con perturbaciones seculares; `'n-cuerpos'` = integración real).
- `sim.estado = { t, r: Float64Array(3N), v: Float64Array(3N) }` (baricéntrico, UA y UA/día).
- `sim.pos(id, out?)`, `sim.vel(id, out?)` → del estado actual.
- `sim.step(dtRealSegundos)` → avanza `sim.t += dt * escalaTiempo` (si no está en pausa) y actualiza
  el estado. Devuelve `{ t, dtDias, limitado }` (`limitado` = el n-cuerpos no llegó y el tiempo corrió menos).
- `sim.setTime(t)`, `sim.setEscalaTiempo(diasPorSegundo)`, `sim.setPausa(bool)`, `sim.setModo(m)`.
- `sim.NIVELES_TIEMPO` → `[{ etiqueta: 'Tiempo real', dias: 1/86400 }, { etiqueta: '1 min/s', … }, … { etiqueta: '1000 años/s' }]`.
- `sim.stateAt(t)` → `{ t, r, v }` analítico (no cambia la simulación).
- `sim.elementos(id, t?)` → elementos osculadores respecto a su padre.
- `sim.orbitaRelativa(id, n = 256, out?)` → `Float64Array(3n)`: elipse osculadora actual **relativa al padre**
  (UA). Para hipérbolas, el tramo útil.

### 2.3 Nave y trayectorias

- `sim.nave`: `{ id: 'nave', r, v, dominante, maniobras: [{ t, dv: [x,y,z] }], plan, estadoViaje }`.
- `sim.colocarNave({ alrededorDe, altitud /*UA*/, fase })` → la pone en órbita circular de aparcamiento.
- `sim.predict(nave = sim.nave, horizonteDias, opts?)` → `Prediccion`:
  ```js
  { t0, t1,
    puntos: Float64Array(3K),   // posiciones baricéntricas (UA)
    tiempos: Float64Array(K),
    dominantes: Int32Array(K),  // índice (en sim.cuerpos) del cuerpo dominante en cada punto
    eventos: [{ tipo: 'maniobra'|'soi'|'periapsis'|'apoapsis'|'impacto'|'aproximacion'|'llegada',
                t, cuerpo /*id*/, distancia /*UA*/, velocidad /*UA/día*/, r: [x,y,z] }],
    final: { t, r, v, dominante, orbita } }
  ```
- `sim.planificar(destinoId, opts?)` → `Plan` (transferencia de Lambert con búsqueda de ventana):
  ```js
  { destino, tipo: 'lambert', salida, llegada, duracion /*días*/,
    dvSalida, dvLlegada /*vectores UA/día*/, dvTotalKmS, maniobras: [{ t, dv }], prediccion /*Prediccion*/,
    resumen /*texto en español*/ }
  ```
- `sim.ejecutar(plan)` / `sim.cancelarPlan()`.
- `sim.on(evento, fn) → off`. Eventos: `'eclipse'` `{ fase: 'inicio'|'fin', eclipse }`, `'soi'` `{ de, a }`,
  `'llegada'` `{ destino }`, `'maniobra'` `{ t, dv }`, `'modo'` `{ modo }`, `'limitado'` `{ factor }`.

### 2.4 Fenómenos (envuelven `fenomenos.js`)

- `sim.eclipses(t?)` → `Eclipse[]`:
  `{ tipo: 'solar'|'lunar'|'transito'|'ocultacion'|'estelar', clase: 'total'|'anular'|'parcial',
     estrella, ocultador, receptor /*ids*/, fraccion /*0..1 de luz bloqueada*/, magnitud, rs, ro, sep /*rad*/ }`
- `sim.proximosEclipses({ desde, hasta, max, receptor })` → `[{ ...Eclipse, inicio, maximo, fin, fraccionMax }]`.
- `sim.sombras(t?)` → `[{ estrella, ocultador, eje /*unitario*/, vertice, longitudUmbra, semiAnguloUmbra, semiAnguloPenumbra }]` para dibujar conos.
- `sim.iluminacion(id, t?)` → `[{ estrella, fraccion /*0..1 visible*/, flujoWm2 }]`.
- `sim.lagrange(primarioId, secundarioId, t?)` → `{ L1: { r, v }, …, L5 }` baricéntricos.
- `sim.paresLagrange()` → `[{ primario, secundario }]` interesantes (estrella–planeta gigante, planeta–luna grande, binarias).
- `sim.mareas(id)` → datos de marea de un cuerpo respecto a su padre y sus hijos (ver §3.4).

### 2.5 Mapa de visualización (lo usa el planetario)

`const mapa = crearMapa(sim, { modo: 'comprimido' | 'real' })`

- `mapa.posicion(id, out)` → posición en **unidades de pantalla** del cuerpo (con el estado actual).
- `mapa.punto(rBaricentrico, out, indiceDominante?)` → convierte un punto cualquiera (p. ej. la trayectoria de la nave).
- `mapa.radio(id)` → radio de dibujo en unidades de pantalla (con mínimo visible).
- `mapa.orbita(id, n, out)` → `Float32Array(3n)` con la órbita osculadora ya en pantalla (absoluta).
- `mapa.extension` → radio total del sistema en pantalla (para encuadrar la cámara). Sistema típico ≈ 60–250 unidades.
- `mapa.modo`, `mapa.setModo('comprimido'|'real')`.
- Compresión: radial y monótona por niveles (estrella/par → planetas; planeta → lunas). Conserva direcciones.

## 3. `fenomenos.js` (trabajador A) · JS puro, sin dependencias

Todas las funciones son puras. Vectores indexables `[x,y,z]`. Unidades del §1 salvo que se diga.

### 3.1 Eclipses geométricos
```js
export const OSCURECIMIENTO_LIMBO = 0.6;           // coeficiente lineal u por defecto
export function fraccionOcultada(rs, ro, d, u = 0.6)
// Fracción (0..1) del FLUJO de un disco estelar de radio angular rs con oscurecimiento al limbo lineal
// I(μ) = 1 − u(1 − μ) tapada por un disco opaco de radio angular ro cuyo centro está a separación angular d.
// Exacta para u = 0 (área de intersección de círculos); para u > 0, integración numérica por anillos
// (≥ 64 anillos, precisión ≥ 1e-4). Debe ser rápida (se llama miles de veces por segundo).
export function claseEclipse(rs, ro, d)   // 'ninguno' | 'parcial' | 'anular' | 'total'
export function eclipseDesde(obs, estrella, Rs, ocultador, Ro, u = 0.6)
// Desde el punto obs (UA), estrella de radio físico Rs (UA) en `estrella`, ocultador de radio Ro en `ocultador`.
// → { fraccion, clase, rs, ro, sep, magnitud }   (ángulos en rad; magnitud = fracción del diámetro estelar cubierta)
// Solo hay eclipse si el ocultador está entre obs y la estrella (más cerca que ella).
export function conoSombra(estrella, Rs, ocultador, Ro)
// → { eje /*unitario, de la estrella al ocultador*/, vertice /*punto del vértice de la umbra*/, longitudUmbra /*UA desde el centro del ocultador*/,
//     semiAnguloUmbra, semiAnguloPenumbra }
export function regionSombra(p, estrella, Rs, ocultador, Ro)
// → { region: 'umbra' | 'antumbra' | 'penumbra' | 'luz', fraccion }
```

### 3.2 Búsqueda de eclipses en el tiempo
```js
export function buscarEclipses({ posicion, candidatos, desde, hasta, maxEventos = 50, u = 0.6 })
// posicion(id, t, out) → out (baricéntrica, UA) para cualquier t (la da el sim; es analítica y barata).
// candidatos: [{ tipo, estrella, Rs, ocultador, Ro, receptor, Rr, paso /*días, ≤ duración típica del eclipse / 4*/ }]
// Detecta intervalos donde fraccion(t) > 0 (receptor visto desde su centro; para tipo 'solar' —sombra de la
// luna sobre el planeta— usa el criterio de que el cono de penumbra toca la esfera del receptor).
// Refina inicio/fin por bisección (precisión ≤ 1 min = 1/1440 días) y el máximo por búsqueda dorada.
// → [{ tipo, clase /*en el máximo*/, estrella, ocultador, receptor, inicio, maximo, fin, fraccionMax, magnitudMax }]
// ordenado por inicio. Debe aguantar ~40 candidatos × ventanas de 1–3 años en < 150 ms.
```

### 3.3 Puntos de Lagrange, Hill, SOI y Roche
```js
export function lagrangeColineales(mu)
// mu = m2/(m1+m2). Unidades de separación, origen en el baricentro, m1 en x = −mu, m2 en x = 1 − mu.
// → [xL1, xL2, xL3] resolviendo la quíntica con Newton (precisión 1e-12), válido para 0 < mu ≤ 0.5.
export function puntosLagrange(m1, r1, v1, m2, r2, v2)
// Posiciones y velocidades inerciales de L1..L5 en el instante dado, en el marco giratorio-pulsante
// definido por la separación actual (válido también para órbitas excéntricas).
// → { L1: { r, v }, L2, L3, L4, L5 }
export function radioHill(a, e, m, M)        // a(1−e)·∛(m/3M)
export function radioSOI(a, m, M)            // a·(m/M)^(2/5)
export function limiteRoche(Rp, densidadP, densidadS, fluido = true)   // 2.44 o 1.26 · Rp · ∛(ρp/ρs)
```

### 3.4 Mareas
```js
export const PARAMS_MAREA = { rocoso: { k2: 0.3, Q: 100 }, helado: { k2: 0.1, Q: 100 },
                              gaseoso: { k2: 0.4, Q: 1e5 }, estrella: { k2: 0.03, Q: 1e6 } };  // ajustables
export function mareas({ mPerturbador, mCuerpo /*M☉*/, radioKm, distanciaUA, e = 0, periodoOrbitalDias,
                         periodoRotacionDias = null, k2, Q, densidad /*g/cm³*/ })
// → { aceleracionMarea /*m/s² en superficie*/, cocienteGravedad, alturaAbultamientoM /*marea de equilibrio, m*/,
//     calentamientoW /*solo si e > 0 o no acoplado*/, flujoCalorWm2, periodoMareaHoras,
//     tiempoAcoplamientoAnios, acopladoProbable /*bool*/ }
```
Tests (Node, `node pruebas/fenomenos.test.mjs`): Tierra–Luna L1 ≈ 326 000 km de la Tierra (±1 %),
Sol–Tierra L1 ≈ 1,49·10⁶ km, L4/L5 forman triángulos equiláteros, fraccionOcultada exacta para casos de
círculos conocidos (u = 0) y monotonía con u, claseEclipse en los 4 casos, abultamiento lunar en la Tierra
≈ 0,36 m, calentamiento de Ío ≈ 10¹⁴ W (orden de magnitud con k2/Q ≈ 0,015), búsqueda de eclipses en un
sistema circular coplanario: eclipses separados exactamente por el periodo sinódico.

## 4. `planetario.js` (trabajador B)

```js
import { planetarium } from './planetario.js';
const p = planetarium(contenedor, sim, opts);
```
- Si `contenedor` es un **HTMLElement**: modo pantalla completa con renderer propio, cámara orbital, UI
  (controles de tiempo, capas, ficha del cuerpo, eclipses, plan de viaje). `opts.alSalir` muestra «⟵ Volver a la nave».
- Si `contenedor` es un **THREE.Object3D**: holograma incrustado (sin DOM, sin renderer, sin bucle): mesa
  holográfica de ~1,2 m de diámetro para el puente de la nave (unidades = metros). Se actualiza con `p.update(dt)`.
- Handle: `{ group, update(dtSegundos), dispose(), seleccionar(id), enfocar(id), setCapas({ orbitas, lagrange,
  soi, sombras, etiquetas, trayectoria, zonaHabitable }), on(evento, fn) }`. Eventos: `'seleccion'` `{ id }`,
  `'destino'` `{ id, plan }` (al fijar rumbo), `'salir'`.
- Llama a `sim.step(dt)` él mismo salvo `opts.simExterno = true`.
