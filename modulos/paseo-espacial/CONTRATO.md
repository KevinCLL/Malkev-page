# Paseo espacial · contrato interno entre piezas

Módulo: `modulos/paseo-espacial/`. Cada pieza es un fichero ES propio; `paseo-espacial.js` las orquesta.
Este documento manda: si algo no cuadra, se pregunta al orquestador antes de cambiar una firma.

| Fichero | Pieza | Dueño |
|---|---|---|
| `casco.js` | Casco exterior generado desde `layout.json` (`buildHull`, `buildHatchDoor`) | casco |
| `libelula.js` | `ponLibelula({ T, MAT, luzQ, luzL, solido, sg, baja }, { x, y, z, panza })` → `{ alas, rotulos(R, tinta), centro, focos, dispose() }`: la lanzadera; suma su chapa, luces y sólido a los del casco; solo la usa `casco.js` | casco |
| `pintura.js` | `prepararPintura({ paleta, dibujar }, calidad)`: acabados, luces, rótulos y dibujo de una pintura del hangar; solo lo usa `casco.js` | casco |
| `traje.js` | Traje: entrada, física 0 g con inercia, propulsores, asideros, cable, cámara, astronauta, linterna | traje |
| `astronauta.js` | Piezas del traje compartidas: `TRAMOS`, `piezasTraje(calidad, { celda })`, `materialVisor()`, `trajeDePie(calidad)` → `{ geo, geoVisor, alto }`, `guantesSueltos(calidad)`, `cascoSuelto(calidad)`; las usan `traje.js` y `esclusa.js` | traje |
| `esclusa.js` | Sala de la esclusa por dentro (`buildAirlockRoom`), compartida por el paseo y la nave | tareas |
| `tareas.js` | Ciclo de la esclusa (salida y regreso) y reparaciones (soldar fisuras, cambiar el módulo de sensores), con sus efectos | tareas |
| `hud.js` | HUD del casco del traje (DOM) | hud |
| `sonido.js` | Sonido procedural del traje (Web Audio) | hud |
| `entorno.js` | Cielo (universo-3d), planeta de fondo, sol, destello, IBL, postproceso | orquestador |
| `paseo-espacial.js` | `init / update / dispose`, re-exporta `buildHull` | orquestador |
| `revelado.js` | `new Revelado(bloom)` (pase final), `haloRedondo(bloom)` y `sinResolver(renderer, pintar)` | orquestador |
| `ritmo.js` | `porTandas(generador, { ms, vivo })` y `deUnaVez(generador)`, `adelanto(generador)` → `{ avanza(hasta), acaba(), hecho, valor }` (un `yield AHORA_NO` corta el adelanto), `marca(parte, viaje = 'paseo')`, `DEL_PROCESADOR` (opciones de `getContext('2d')`), `compilarSinParar(renderer, [[objeto, cámara, destino?, escena con las luces?, luces que faltan?]…], { rt, vivo })`, `densidad(calidad, ancho, alto)`, `crearRitmo(calidad, { ocupado, fijo })` y `letras(ms)`, que hay que esperar antes de dibujar un rótulo | orquestador |
| `estreno.js` | `estrenar(renderer, escena, cámara, { objetos, destino, turno, sombra, tapado, vivo })`: el primer dibujo de cada pieza, a oscuras (`tapado`: con cortina delante, en tandas mayores); `preguntar(renderer, vivo)`, justo antes, por las variables de todos los programas | orquestador |
| `montaje.js` | Montaje en la nave (sala `esclusa` y modo `paseo`) | orquestador |

Banco de pruebas: `pruebas/banco.js` + `pruebas/banco.html` (renderer, luces parecidas a las finales, cámara orbital, bucle).
Stubs para trabajar en paralelo: `pruebas/casco-stub.js` (misma API que `casco.js`), `pruebas/eva-stub.js` (misma API que `traje.js`).
Servidor local: `http://127.0.0.1:8765/` sirve la carpeta raíz del banco (three en `/node_modules/three/...`).
Capturas: `node snap.js <url> <png> [--until "window.__listo"] [--eval "..."] [--shots "codigo => a.png ;; codigo => b.png"]`.

## 1. Reglas comunes

- `import * as THREE from 'three'` (three **0.160.0**) y addons desde `three/addons/...`. Nada más externo.
- Sin `requestAnimationFrame` propios: todo se mueve en `update(dt, t)` que llama el orquestador. `dt` en segundos (≤ 0,05).
- Nada de luces globales nuevas. El entorno pone: sol (`DirectionalLight` con sombra, intensidad ≈ 3), hemisférica débil y `scene.environment` (PMREM del cielo y el planeta: reflejos y luz azulada del planeta desde abajo). Luces locales permitidas, **con `distance` limitada**: total en toda la escena ≤ 6 (linterna del casco, arco de soldadura solo mientras se suelda, 2 en la esclusa por dentro, 2 focos del casco). El resto del brillo, con materiales emisivos (el bloom hace el halo).
- Color: HDR lineal. Al final hay UnrealBloom (umbral ≈ 0,85) + ACES + sRGB (`OutputPass`). Emisivo > 1 brilla. Mapas de color en `SRGBColorSpace`, los de datos en `NoColorSpace`. Nada de tonemapping propio.
- Sombras: `castShadow/receiveShadow` en las piezas grandes del casco y en el astronauta.
- Calidad `opts.calidad`: `'alta' | 'media' | 'baja'` (baja = sin sombras, menos partículas, texturas a la mitad).
- Texto visible en **español con tildes**. Estética: ciencia ficción tranquila, púrpuras y lilas, nada de cyberpunk agresivo. Paleta: casco blanco perla `#e9e6ef`, grafito `#2e2c38`, violeta `#7a4fd0`/`#5d34a8`, lila `#b89cf0`, cian `#7fe3ff`, ámbar `#ffc27a`, rosa `#ff6ad5`.
- `dispose()` deja todo limpio: quita sus objetos de la escena, libera geometrías, materiales y texturas propias, DOM y listeners. Se puede llamar dos veces.

## 2. Sistema de coordenadas (el mismo que la nave por dentro)

- Metros. **+X proa**, **+Y dorsal (arriba)**, **+Z estribor**, −Z babor. Suelo de la cubierta `y = 0`, techo `y = layout.ship.height ?? 3`.
- Planta: `x ∈ [0, L]`, `z ∈ [0, W]` con `L = layout.ship.width` (67,5 provisional) y `W = layout.ship.depth` (24). Los muros exteriores ocupan la franja de 1,5 m del borde (una casilla, `layout.tile`): la piel exterior del casco a la altura de la cubierta está en `z = 0`, `z = W`, `x = 0`, `x = L`.
- Salas: `layout.rooms[] = { id, name, x, z, width (a lo largo de X), depth (a lo largo de Z), spawn }`.
- Ventanas: cristal de `y = 0.8` a `y = 2.65`, montantes cada 1,5 m (bordes de casilla). Si existe `layout.windowList` (`[{ room, cara: '+x'|'-x'|'+z'|'-z', x0, x1, z0, z1, y0, y1 }]`) se usa; si no, se parsea el texto `layout.windows` (`"proa x=66..67.5 z=1.5..22.5; laterales del puente z=0..1.5 y z=22.5..24 x=55.5..64.5; …"`: cada tramo separado por `;` da el producto de sus rangos `x=a..b` y `z=c..d`; la cara es la del borde que toca).
- Compuertas: `layout.hatches[] = { room: 'esclusa', x: 48, z: 22.5, facing: '+z', width: 2, height: 2.3 }`. Hueco de 2 × 2,3 m desde el suelo, centrado en `x`, que atraviesa el muro de `z = 22.5` a `z = 24`.
- La esclusa (sala `esclusa`, x 43,5–52,5, z 15–22,5) es la cámara de salida: el paseo empieza dentro, flotando junto a la compuerta.
- `layout.json` provisional en `/nave-3d/layout.json` del banco; el real lo publica el hilo de la nave. **Todo se calcula desde el layout**, nada de números de la nave a mano salvo valores por defecto.

## 3. `casco.js`

```js
export function buildHull(layout, opts = {}) → hull
// opts: { calidad = 'alta', ventanas = 'interior' | 'brillo' | 'ninguna', pintura?: { paleta, dibujar? }, sol?: Vector3 }   // paleta de un casco:* de logros y su dibujarCasco; sol: hacia dónde está (por defecto SUN_DIR), para la sombra de la panza en 'baja'
export function buildHatchDoor(hatch, opts = {}) → { object, setOpen(t), dispose() }   // la hoja de la compuerta (se ve por dentro y por fuera); el casco la usa y la nave también
```

`hull`:

| Miembro | Qué es |
|---|---|
| `object` | `THREE.Group` en el sistema de la nave (se añade tal cual a la escena) |
| `bounds` | `THREE.Box3` de todo el casco |
| `dims` | `{ L, W, H }` |
| `sdf(p)` | Distancia con signo (m) al sólido del casco: > 0 espacio libre, < 0 dentro del sólido. Barata (analítica: cajas redondeadas, cápsulas…), se llama cientos de veces por frame. Precisa (±3 cm) cerca de las superficies por las que se trepa. **El interior de la esclusa y el hueco de la compuerta abierta son espacio libre**; con la compuerta cerrada, el hueco es sólido. |
| `normal(p, out)` | Gradiente normalizado de `sdf` |
| `rails` | `[{ id, points: Vector3[] }]` asideros (línea central de la barra, ~0,12 m sobre la piel), en red conectada: desde la compuerta por el flanco de estribor, sobre el lomo hacia proa y popa, y alrededor de cada soldadura y del mástil de sensores. Extremos que se tocan (≤ 0,4 m) cuentan como cruce |
| `anchors.hatch` | `{ center (centro del hueco en la piel exterior), outward (normal hacia el espacio, +Z), up, width, height, tetherPoint (anilla del cable, en el marco exterior), inside (punto dentro de la esclusa, 1,5 m antes del hueco) }` |
| `anchors.locker` | `{ position, normal }` taquilla de repuestos en el casco junto a la compuerta (cara frontal) |
| `anchors.sensor` | `{ position, normal, up }` zócalo del módulo de sensores en el mástil dorsal; el módulo (0,5 × 0,35 × 0,35 m) apoya su cara trasera en `position` y mira hacia `normal` |
| `anchors.welds` | `[{ id, position, normal, tangent, length, zona }]` tres puntos para fisuras (`zona` en español: «Flanco de estribor, junto a la esclusa»…), en chapa lisa y a ≤ 1,5 m de un asidero |
| `anchors.libelula` | `Vector3` con el centro de la lanzadera Libélula, colgada bajo la panza a la altura del puente |
| `anchors.vistas` | `[{ id, nombre, position, target }]` miradores bonitos (popa, proa, dorsal, lejos…) |
| `setHatch(t)` | 0 cerrada … 1 abierta (anima la hoja; cambia el `sdf`) |
| `update(dt, t, camera)` | Luces de navegación (roja en babor y verde en estribor, fijas; blancas en la deriva y la quilla, con doble destello alterno; violeta en la sonda del morro), antena que sigue algo, parpadeo de ventanas |
| `dispose()` | |

## 4. `traje.js`

```js
export function createEVA({ scene, camera, dom, container, hull, opts }) → eva
// dom: canvas (pointer lock, toques). container: capa del modo (para los controles táctiles).
// opts: { tether: { max: 90, anchor: Vector3 }, oxygen: 1200 /*s*/, calidad, invertY: false, sensibilidad: 0.0022,
//         movil: 'auto' | false | controladorExistente /* M.movil */ }
```

`eva`:

| Miembro | Qué es |
|---|---|
| `state` | `{ position, velocity, quaternion, speed, oxygen (0..1), oxygenTime (s), fuel (0..1), thrust (Vector3 local −1..1), tether: { length, max, tension (0..1), anchor, points: Vector3[] }, grab: null \| { railId, point }, view: 'casco' \| 'exterior', lamp, assist, bump (0..1), braking, reeling, distHatch, inside (dentro de la esclusa) }` |
| `input` | `{ useHeld, usePressed (un frame), locked (pointer lock), touch }` — lo leen las tareas |
| `aim` | `{ origin, direction }` rayo de la mirada (desde el casco en 1.ª persona, desde la cabeza del astronauta en 3.ª) |
| `enabled`, `setEnabled(b)` | Sin control (ciclos de la esclusa, cinemáticas) |
| `setTool(nombre)` | `'soldador' \| null`: muestra la herramienta (mano derecha en 1.ª persona y en el astronauta) |
| `toolTip` | `Object3D` en la punta del soldador (posición mundial para chispas y arco) |
| `carry(obj \| null)` | Lleva un objeto (el módulo) en la mano izquierda / delante de la vista |
| `teleport(pos, mirarA)` | |
| `setTetherAnchor(v)` | |
| `refill()` | Oxígeno y propulsor al 100 % (al volver a la esclusa) |
| `on(evento, fn) → off` | `'bump' { fuerza }`, `'grab' { railId }`, `'release'`, `'limite'` (cable al máximo), `'sinPropulsor'`, `'oxigenoBajo'` |
| `update(dt)` | entrada → física → colisiones (`hull.sdf`, radio ~0,45 m) → cable → cámara |
| `dispose()` | |

Teclas (las enseña el HUD): ratón mirar (clic para capturar), botón izquierdo mantenido o **E** mantenida = usar · **W/S** adelante/atrás · **A/D** lados · **Espacio** subir · **Mayús** bajar · **Z/C** girar sobre el eje de la vista (con asistencia apagada) · **F** agarrar/soltar asidero · **X** frenar · **R** mantenida = recoger cable · **L** linterna · **V** cámara casco/exterior · **T** asistencia (estabilizador + amortiguación suave) · **H** ayuda · **Esc** volver a la nave (lo gestiona el orquestador).
Táctil (controles-moviles, `../controles-moviles/controles-moviles.js`): joystick = desplazarse, arrastrar = mirar, botones Usar (mantener), Agarrar, Subir, Bajar, Frenar, Cable. Asistencia, linterna, cámara y ayuda: píldoras del HUD, que avisan con `opts.onToggle('asistencia' | 'linterna' | 'camara')`. La raíz de los controles lleva la clase `pe-cm`, y `hud.js` la coloca y la viste.

## 5. `esclusa.js` y `tareas.js`

```js
export function buildAirlockRoom(layout, opts = {}) → room
// opts: { paredes: true /* paseo: suelo, techo y paredes con el hueco */ | false /* nave: solo mobiliario */, luces: true, calidad }
// room: { object, interactPoint (Vector3 junto a la taquilla de trajes), setState('presurizada'|'ciclo'|'vacio'), setPressure(0..1), update(dt, t), dispose() }

export function createTasks({ scene, camera, hull, room, eva, opts }) → tasks
```

`tasks`:

| Miembro | Qué es |
|---|---|
| `list` | `[{ id, tipo: 'soldar'\|'modulo'\|'esclusa', titulo, detalle, estado: 'pendiente'\|'activa'\|'hecha', progreso, objetivo: Vector3 }]` |
| `phase` | `'despresurizando' \| 'exterior' \| 'presurizando' \| 'fin'` |
| `pressure` | kPa (101,3 … 0) |
| `prompt` | `null \| { texto: 'Mantén E para soldar', progreso: 0..1 \| null }` |
| `markers` | `[{ id, position, label, kind: 'tarea'\|'esclusa'\|'taquilla', done }]` |
| `carrying` | `null \| 'modulo-nuevo' \| 'modulo-viejo'` |
| `arc` | 0..1, intensidad del arco de soldadura en este frame |
| `startExit()` | despresuriza → abre la compuerta → da el control |
| `requestReturn()` | regreso rápido (botón): cierra, presuriza y emite `regreso` |
| `on(evento, fn) → off` | `'mensaje' { texto, de }`, `'tarea' { id, titulo }`, `'fase' { phase }`, `'sonido' { nombre }`, `'regreso' { completadas, total, tiempo }` |
| `update(dt, t)` / `dispose()` | |

Las tareas leen `eva.input`, `eva.aim`, `eva.state` y llaman a `eva.setEnabled`, `eva.setTool`, `eva.carry`, `eva.refill`, `hull.setHatch`, `room.setState/setPressure`.

## 6. `hud.js` y `sonido.js`

```js
export function createHUD({ container, opts }) → hud
// hud.update(dt, { eva: eva.state, tasks, camera, markers, ubicacion: 'Órbita alta de Thalassa' })
// hud.message(texto, { de: 'Ordenador', ms }) · hud.toast(texto) · hud.toggleHelp() · hud.setHelp(b)
// hud.onExit(fn) (botón «⟵ Volver a la nave», arriba a la derecha) · hud.setLocked(b) (aviso «Haz clic para controlar el traje»)
// hud.setVisible(b) · hud.fade(0..1, ms) → Promise · hud.dispose()

// opts del HUD: { onRequestLock(), onToggle(k), touch: 'auto' | true | false, ubicacion }
// .pe-root nunca recibe el puntero (none !important); solo sus botones. Si no, taparía el joystick y el gesto de mirar.

export function createAudio({ context, destination, opts: { muted, musica } }) → audio
// audio.update(dt, { thrust, exertion, oxygen, pressure (1 aire … 0 vacío), welding, reeling, tension })
// audio.cue('radio'|'clic'|'agarre'|'golpe'|'alarma'|'completado'|'cerrojo'|'escotilla'|'error'|'ok')
// audio.resume() (tras un gesto) · audio.setMuted(b) · audio.dispose()
```

Capas (z-index dentro del contenedor del modo): lienzo 0 · HUD 5 · táctil 20 · paneles 40–50 · fundido 80.

## 7. Orquestador (`paseo-espacial.js`)

```js
import { init, update, dispose, buildHull } from './paseo-espacial.js';
const paseo = init(renderer, scene, camera, { layout, onReturn, calidad, container, planeta: 'thalassa', audio: { context, destination } });
// o, sin parar la página: const paseo = await preparar(renderer, scene, camera, { …, vivo, telon })
// cada frame: paseo.update(dt)  (simula y renderiza; opts.render === false para renderizar tú)
// al salir: paseo.dispose()
```
Montaje a trozos: cada pieza tiene su versión que se modela por partes (`tallarCasco`, `tallarEsclusa`, `tallarTraje`, `prepararEVA`, `prepararTareas`, `prepararEntorno`), un generador que hace `yield` cada pocos milisegundos y devuelve lo mismo que la de siempre (`buildHull`, `buildAirlockRoom`, `createEVA`, `createTasks`, `createEnvironment`), que es ese generador de un tirón. Entre dos `yield`, menos de diez milisegundos.
Las tres que solo son geometría (`tallarCasco`, `tallarEsclusa`, `tallarTraje`) no tocan el renderer ni la escena: así `adelantar(opciones)` las puede ir haciendo antes de salir.
Lo que se añada a la escena después de `env.compilar()` se compila y se dibuja en mitad del paseo, y se nota: mejor crearlo antes y tenerlo con `visible = false`, que así también se prepara.
Lo que se hornea (`cielo.js`, `planeta.js`) pasa por el mismo horno: `horno.pide(destino, material)` para pedir su programa cuanto antes, `horno.cocer(...)` para pintarlo por teselas y `horno.primero(trabajo)` para lo que no puede esperar por ellas. A la vista va una tesela por turno; mientras dure la promesa de `horno.deprisa(promesa)`, que es cuando hay una cortina delante, van varias, más cuanto más baratas salgan juntas: casi todo lo que tarda el cielo es la espera a la tarjeta por cada una.

Orden por frame: `eva.update` → `tasks.update` → `room.update` / `hull.update` → entorno → `hud.update` → `audio.update` → render.
