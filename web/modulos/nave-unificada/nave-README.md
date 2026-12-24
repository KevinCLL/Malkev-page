# La Malkevnia · nave navegable (punto de montaje para módulos)

Página: `index.html` (Three.js 0.160.0 por importmap: `three` y `three/addons/` desde cdn.jsdelivr.net).
Plano en metros: `layout.json` (= `rooms.json`): salas con rectángulo y spawn, puertas, ventanas (texto `windows` y lista `windowList`), claraboya del puente (`skylight`) y compuerta exterior de la esclusa (`hatches`).
Build lista para servir (página + módulos copiados): `build/`.

## Coordenadas
- Unidades: metros. Suelo y = 0, techo y = 3.0. Rejilla de 1,5 m (45 × 16 casillas): la nave mide 67,5 × 24 m.
- Proa hacia +X (puente, x 54–66; ventanal de proa x 66–67,5). Popa en x = 0 (sala de máquinas).
- yaw = 0 mira a −Z; yaw = −π/2 mira a +X. forward = (−sin yaw, 0, −cos yaw).
- Puertas automáticas de 2,3 m de alto, 3 m de ancho (las de las salas, centradas en su pared hacia el pasillo).

| id | sala | x0–x1 | z0–z1 | notas |
|---|---|---|---|---|
| maquinas | Sala de máquinas | 1.5–10.5 | 1.5–22.5 | reactor en el centro |
| recreativa | Sala recreativa | 12–21 | 1.5–9 | ventanas en z = 0–1,5 |
| proyeccion | Sala de proyección | 22.5–31.5 | 1.5–9 | pantalla en z = 1,5 |
| bitacora | Bitácora | 33–42 | 1.5–9 | |
| camarote | Camarote del capitán | 43.5–52.5 | 1.5–9 | puerta en z = 9 (x = 48), pared exterior z = 1,5 |
| pasillo | Pasillo central | 10.5–54 | 10.5–13.5 | |
| juegos | Sala de juegos | 12–21 | 15–22.5 | Kallax contra la pared z = 22,5 |
| biblioteca | Biblioteca | 22.5–31.5 | 15–22.5 | estanterías en x = 22,5 y x = 31,5; ventanas en z = 22,5–24 |
| ordenador | Ordenador de a bordo | 33–42 | 15–22.5 | |
| esclusa | Esclusa | 43.5–52.5 | 15–22.5 | puerta en z = 15 (x = 48); compuerta exterior en (48, z 22,5), 2 × 2,3 m, mirando a +Z |
| puente | Puente de mando | 54–66 | 1.5–22.5 | mesa holográfica en (57.4, 12); claraboya x 56,5–64, z 8,5–15,5 |

## API: `window.Malkevnia` (también evento `malkevnia:ready`)
```js
const handle = await Malkevnia.registerModule('juegos', {
  async mount(ctx) {
    // ctx: THREE, scene, group (añade aquí tus objetos), room {x0,x1,z0,z1,cx,cz,height,name,color},
    //      rooms, camera, renderer, player {x,z,yaw,pitch},
    //      addCollider(x0,z0,x1,z1), addInteract({x,z,r,label,run}), onFrame((t,dt)=>{}),
    //      showPanel(eyebrow,title,text), suspend() / resume() (pausa controles para UIs propias), teleport(x,z,yaw)
  },
  update(t, dt) {},   // opcional, cada frame
  unmount() {},       // opcional
}, { replace: true }); // replace (por defecto true): quita el mobiliario provisional de esa sala
handle.unmount();
```
`replace` quita lo que no es estructura dentro del rectángulo de la sala: muebles provisionales, sus colisiones e interacciones. Las paredes, el techo, las puertas y la luz de techo de cada sala son estructura y se quedan.

Más miembros de `window.Malkevnia`:
- `emit(nombre, detalle)`: dispara `malkevnia:<nombre>`. `setMode(modo, id)` emite `mode` con `{ mode, id, prev }`; `modo` devuelve `{ mode, id }`.
- `captures`: array de funciones `(KeyboardEvent) => bool`; la primera que devuelve true se queda la tecla. `fadeTo(fn)`: fundido a negro, `fn()` y vuelta. `movil`: controles táctiles (`setButtons`, `setEnabled`) o `null` en escritorio.
- `modules` (instancias montadas: mapa, controles, cielo, terminal, bitacora, libreria, kallax, cine, planetaProa, civilizacionProa, lanzadera `{ descend(id), planetas }`) y `layout`.
- Iluminación: `setRender(fn | null)`: si hay `fn`, cada frame llama a `fn(dt, t)` en lugar del render normal (si lanza, se vuelve al normal). `composer`, `bloom`, `materiales` (`wall, floor, ceil, metal, dark, fabric, wood, kallax, glass`), `luces` (`[{ luz, sala, tipo: 'techo' | 'nucleo' | 'pantalla', panel }]`; la luz de la pantalla provisional del cine desaparece al montarse la sala de cine: mira `luz.parent`) y `exterior` (`{ planet, moon, starLayers, nebulas, claraboya }`). Los muebles llevan `userData.sala`.
- El bucle usa `renderer.setAnimationLoop`, así que WebXR puede tomar el control del frame.

### Lo que busca la iluminación
`modulos/iluminacion` viste la nave reconociendo las piezas de esta lista. Si cambias una en `index.html`, nada falla, pero esa pieza se queda con su aspecto antiguo. Avisa entonces al hilo de iluminación o ajusta su `nave.js`.
- **Materiales:** los nombres de `materiales` (`wall, floor, ceil, metal, dark, fabric, wood, kallax, glass`).
- **Marcos de puerta:** cajas de 1,52 m de fondo (una casilla más 2 cm) y 6 cm de grosor, con material básico, sin textura y opaco. Los postes pasan de 2 m de alto.
- **Hojas de puerta:** mallas de más de 2 m de alto con `userData.s` igual a 1 o −1. De su posición sale cuánto está abierta la puerta y, con eso, la luz que pasa entre salas.
- **Pantallas del puente:** planos de 1,7 × 0,45 m con material básico, sin textura y opaco.
- **Mesa holográfica:** el grupo que contiene el icosaedro de alambre.
- **Lámparas:** créalas con `roomLight()` o añádelas a `luces` con `{ luz, sala, tipo, panel }`. Una luz que no esté en esa lista alumbra como una bombilla suelta, sin panel ni sombra.

Reglas para módulos: ES module, importar three como `'three'` (misma versión 0.160.0), no crear otro renderer ni otro bucle salvo modos a pantalla completa (como el universo), no capturar teclado global mientras no esté activo, todo el texto en español. Contrato común: `/mnt/project-files/malkevnia-unificada/CONTRATO.md`.

## Ganchos para capas externas (versión unificada)
- `window.MALKEVNIA_DATA = { films }` antes de cargar la página: sustituye la filmoteca de ejemplo del cine.
- `window.MALKEVNIA_EXTRA = ['./capa.js', …]`: al terminar los montajes, `integracion.js` importa cada URL (relativa a la página) y llama a su `export default (N) => {}`.
- `N` (lo que recibe cada capa) incluye: `THREE, scene, camera, renderer, player, rooms, interact, anim, addCol, showPanel, suspend, resume, teleport, openUniverse, useNearest, setMode, emit, lock, TOUCH, $`, y además `captures`, `centerRay()`, `fadeTo(fn)`, `goRoom(id)`, `spawnOf(id)`, `layout`, `modules`, `mode(m, id)` (= `setMode`) y `loading(nombre, texto, ok)`.

## Eventos que emite la nave (`malkevnia:<nombre>` sobre `window`)
| evento | cuándo | `detail` |
|---|---|---|
| `ready` | API lista | `window.Malkevnia` |
| `start` | clic en Embarcar (vale como gesto para audio) | — |
| `room` | cambio de sala | `{ id, prev }` |
| `modules` | montajes terminados | `{ failed }` |
| `mode` | entrar o salir de universo, vuelo, superficie | `{ mode: 'nave' \| 'universo' \| 'vuelo' \| 'superficie', id, prev }` |
| `pause` | abrir o cerrar la pausa | `{ paused }` |
| `use` | E o botón Usar | `{ label, sala }` |
| `teleport` | plano o `ir <sala>` en el ordenador | `{ id, via: 'mapa' \| 'ordenador' }` |
| `command` / `course` | órdenes del ordenador / rumbo fijado | `{ name, args }` / `{ id }` |
| `post` | abrir una entrada de la bitácora | `{ id, n, year, title, first }` (n = número cronológico) |
| `item` | caja del Kallax, libro o película | `{ kind: 'juego' \| 'libro' \| 'manga' \| 'pelicula' \| 'serie', id, title }` |
| `screening` | empieza la proyección | `{ id, title }` |
| `scan` | escanear el planeta de proa | `{ seed, name, type }` |
| `land` | descenso en lanzadera o aterrizaje en vuelo libre | `{ id, name, type, system }` |
| `landmark` / `museum` | hito de un planeta / visitar un museo desde el vuelo libre | `{ planet, id, name }` / `{ id, name }` |
| `modeready` | la escena de un modo ya existe (universo, vuelo, superficie) | `{ mode, id, instancia }` (instancia = universo, vuelo o control de la superficie) |

## Universo
La mesa holográfica del puente hace `import('./universo-3d/universo.js')` y llama a `createUniverse({ canvas, container, onExit, intro: false })`; el ordenador (`rumbo <planeta>`) abre el mismo universo en ese planeta. El sillón del capitán abre `modulos/vuelo-libre/vuelo-libre.js` y la lanzadera `modulos/planetas-hobby/planetas-hobby.js`.
