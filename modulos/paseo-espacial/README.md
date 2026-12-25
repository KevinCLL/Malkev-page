# Paseo espacial · exterior de La Malkevnia

Sales de la nave por la esclusa con el traje puesto, flotas en gravedad cero con un propulsor de mochila (con inercia de verdad), un cable de seguridad y los asideros del casco, reparas lo que ha dejado un enjambre de micrometeoritos y vuelves a bordo.

- **Casco exterior completo y coherente con el interior**: se genera entero desde `nave-3d/layout.json` (ventanas con la sala real detrás, claraboya del puente, compuerta de la esclusa, motores alineados con la sala de máquinas, nombre y matrícula). Por fuera es la misma nave que la de la cinemática y el viaje (morro largo y afilado con sonda, aro de salto, deriva de popa, aletas) y lleva la pintura equipada en el hangar. Bajo la panza, a la altura del puente, cuelga la lanzadera Libélula, y los flancos llevan filas de luces de trabajo. Nombres, balizas y rótulos siguen la biblia de la nave (`/mnt/project-files/lore/`).
- **Traje**: propulsores con inercia y combustible, freno, asistencia (estabilizador), cable de 90 m con física que se apoya en el casco, asideros para trepar a mano, linterna del casco, vista desde el casco o desde fuera.
- **Tareas**: soldar tres fisuras y cambiar el módulo de sensores MS-4 del mástil dorsal; ciclo completo de la esclusa (despresurizar, salir, volver, presurizar).
- **HUD del casco** en español: oxígeno, propulsor, cable, velocidad, distancia a la esclusa, tareas, avisos y radio del ordenador.
- **Entorno**: cielo casi negro con la Vía Láctea y cinco nebulosas, Thalassa ocupando medio cielo bajo la nave con nubes, islas y tormentas de noche, sol con destello que el casco tapa, reflejos del cielo en el casco y un ojo que se adapta a la luz.

Demo: `index.html` (vale en la raíz de un sitio o abierta desde `modulos/paseo-espacial/`); el enlace del Artifact está en el hilo «Exterior de la nave y paseo espacial».

## Ficheros

| Fichero | Qué es |
|---|---|
| `paseo-espacial.js` | Punto de entrada: `preparar` (sin parar la página), `init / update / dispose`, `crearMirador`, re-exporta `buildHull` y compañía |
| `casco.js` | `buildHull(layout)` y `buildHatchDoor(hatch)`: el exterior de la nave |
| `libelula.js` | `ponLibelula(...)`: la lanzadera colgada bajo la panza; la llama `casco.js` y suma su chapa a la misma malla |
| `pintura.js` | `prepararPintura(...)`: pone en ese casco una pintura del hangar (colores, luces, rótulos y dibujo) |
| `traje.js` | `createEVA(...)`: entrada, física 0 g, propulsores, asideros, cable, cámara, astronauta |
| `astronauta.js` | Las piezas del traje: `piezasTraje`, `trajeDePie` (los de la taquilla), `cascoSuelto`, `guantesSueltos` |
| `esclusa.js` | `buildAirlockRoom(layout)`: la esclusa por dentro (para el paseo y para la nave) |
| `tareas.js` | `createTasks(...)`: ciclo de la esclusa y reparaciones |
| `hud.js` | `createHUD(...)`: HUD del casco |
| `sonido.js` | `createAudio(...)`: sonido procedural del traje |
| `guante.js` | Los guantes, modelados de una pieza (superficie implícita) en dos posturas: `puno` y `suelta` |
| `entorno.js` | `createEnvironment(...)`: sol, destello, reflejos, adaptación del ojo y postproceso |
| `cielo.js` | Vía Láctea, nebulosas, estrellas y la luna Ápside: se hornean una vez en un cubemap |
| `planeta.js` | Thalassa vista desde la órbita: nubes, islas, mar y atmósfera, horneadas una vez en texturas |
| `revelado.js` | Último paso de la imagen (`Revelado`): suma el resplandor, pasa a color de pantalla y suaviza los bordes del casco sin tocar las estrellas; `sinResolver` pinta varias escenas con un solo resuelto de MSAA |
| `ritmo.js` | Fluidez: trabajo a trozos entre fotograma y fotograma (`porTandas`) o adelantado en ratos libres (`adelanto`), compilar sombreadores sin congelar la página (`compilarSinParar`), densidad de píxeles según la pantalla (`densidad`), resolución interna que se adapta (`crearRitmo`) y espera a las letras antes de dibujar rótulos (`letras`). `DEL_PROCESADOR` es para los lienzos que se pintan mientras se compila |
| `estreno.js` | `estrenar(...)`: dibuja a oscuras y por tandas todo lo que va a salir, también lo escondido, para que la primera vez de cada programa no pare la imagen; `preguntar(...)`, antes, por las variables de todos. Lo usan también el vuelo libre y los fenómenos |
| `montaje.js` | Montaje en la nave unificada (`export default montar(M)`) |
| `CONTRATO.md` | Contrato interno entre las piezas (firmas exactas) |

Dependencias: three **0.160.0** por importmap (`three` y `three/addons/`, como el resto de la nave). Opcionales, con alternativa propia si no cargan: `../controles-moviles/controles-moviles.js` (táctil), `../logros/pintura.js` (el dibujo de la pintura, solo en la nave) y, solo si se pide otro planeta con `planeta`, `../../universo-3d/planets/<id>.js`. Es la misma estructura de carpetas que la build de la nave (`modulos/…` y `universo-3d/…` en la raíz).

```html
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"}}</script>
```

## API

```js
import { init, update, dispose, buildHull, crearMirador } from './modulos/paseo-espacial/paseo-espacial.js';

const paseo = init(renderer, scene, camera, {
  layout,                 // nave-3d/layout.json (si falta, usa LAYOUT_POR_DEFECTO, copia del de 67,5 m)
  onReturn: r => {},      // al presurizar la esclusa de vuelta (o con «⟵ Volver a la nave» / Esc):
                          //   r = { completadas, total, tiempo, x, z, yaw }  (x, z, yaw: dónde dejar al capitán en la nave)
  container,              // dónde va el HUD (por defecto el padre del canvas)
  calidad: 'alta',        // 'alta' | 'media' | 'baja' (por defecto 'media' en táctil)
  planeta: 'thalassa',    // id de universo-3d para el planeta de fondo (null = sin planeta)
  audio: { context, destination,     // audio compartido de la nave (si no, crea el suyo tras un gesto)
           muted, musica },          // en silencio · música de fondo propia (por defecto solo si el audio es suyo)
  render: true,           // false: update() simula pero no pinta (pintas tú)
  cable: 90, oxigeno: 1200, // metros de cable y segundos de oxígeno
  resolucion: { cielo: 1024, planeta: 4096 },   // tamaño de lo horneado (por defecto, según la calidad)
  adaptar: true,          // false: resolución interna fija (capturas y pruebas)
  pintura: { paleta, dibujar },   // pintura del casco (si falta, la de fábrica); ver «Pinturas»
});
await paseo.compilado;    // opcional: todo compilado, dibujado una vez a oscuras y con el primer fotograma hecho (hasta entonces update() no pinta y el visor está en negro con «Preparando el traje…»)
await paseo.ready;        // opcional: además, cielo y planeta horneados (la compuerta no se abre antes; paseo.env.avance va de 0 a 1)
// cada frame:
update(dt);               // o paseo.update(dt)
// al terminar:
dispose();                // o paseo.dispose(); devuelve renderer, escena y cámara como estaban
```

`init` lo modela todo de una vez y para la página cerca de un segundo. Para que no se note, `preparar`, que hace lo mismo a trozos de pocos milisegundos y se resuelve cuando ya se puede enseñar:

```js
import { preparar } from './modulos/paseo-espacial/paseo-espacial.js';
const paseo = await preparar(renderer, scene, camera, {
  ...lo_mismo_que_en_init,
  telon: false,           // sin su propia pantalla negra: quien llama ya tapa la espera (con un fundido, por ejemplo)
  vivo: () => abierto,    // si deja de ser cierto a medio montar, lo suelta todo y se resuelve con null
  previo,                 // opcional: lo que ya esté adelantado (abajo)
});
```

La mitad de esa espera es modelar el casco, la esclusa y el traje, que no necesitan a la tarjeta. Si se sabe que el paseo está al caer, se puede ir haciendo antes en ratos libres, y sale lo mismo:

```js
import { adelantar } from './modulos/paseo-espacial/paseo-espacial.js';
const previo = adelantar({ calidad, layout, pintura });   // las mismas opciones que llevará `preparar`
const rato = d => { if (!previo.avanza(performance.now() + Math.min(6, d.timeRemaining() - 3))) requestIdleCallback(rato, { timeout: 60 }); };
requestIdleCallback(rato, { timeout: 60 });               // sin `timeout`, con la página cargada no llega nunca
// después, acabado o a medias: await preparar(renderer, scene, camera, { …, previo })   · vale para una sola salida
```

`init` y `preparar` usan el renderer, la escena y la cámara que les das: pone ACES + sRGB, sombras y la cámara a 70° (near 0,05, far 6000), y lo restaura todo en `dispose`. La escena puede ser nueva (lo normal en un modo a pantalla completa).

Otros exports: `paseo.estado` (fase, tareas, oxígeno), `paseo.salir()` (vuelta rápida), `LAYOUT_POR_DEFECTO`, `puntoDeRegreso(layout)`, `SUN_DIR`, `buildHatchDoor`, `buildAirlockRoom`.

### El casco para otros módulos: `buildHull(layout, opts)`

```js
import { buildHull } from './modulos/paseo-espacial/casco.js';
const casco = buildHull(layout, { calidad: 'media', ventanas: 'interior' });   // 'interior' | 'brillo' | 'ninguna'
scene.add(casco.object);          // en coordenadas de la nave: metros, +X proa, +Y arriba, +Z estribor, cubierta en y = 0
// cada frame (luces de navegación, antena, motores): casco.update(dt, t, camera)
// casco.bounds (Box3), casco.dims, casco.sdf(p) (distancia al casco), casco.anchors (compuerta, sensores, Libélula…), casco.dispose()
```

#### Pinturas

`buildHull`, `init` y `crearMirador` aceptan `pintura: { paleta, dibujar }`: `paleta` es la de un desbloqueable `casco:*` del módulo de logros y `dibujar`, la función `dibujarCasco` de `modulos/logros/pintura.js`. Sin `dibujar` cambian los colores y las luces, pero no hay dibujo.

```js
import { dibujarCasco } from './modulos/logros/pintura.js';
const { paleta } = M.logros.hangar.equipped('casco');
const casco = buildHull(layout, { pintura: { paleta, dibujar: dibujarCasco } });
```

El dibujo se proyecta de proa a popa y del lomo a la quilla solo sobre la chapa clara, y se aclara detrás de «LA MALKEVNIA» para que el nombre se lea. Para verlas: `pruebas/paseo.html?pintura=nebulosa` (o `astrolabio`, `bigotes`, `neon`, `cobre`, `aurora`, `faro`, `leyenda`, `eclipse`).

Para usarlo como nave pequeña en otra escena (por ejemplo con la proa hacia −Z y 12,4 unidades de largo, como `universo-3d/ship.js`):

```js
const nave = new THREE.Group(), c = casco.bounds.getCenter(new THREE.Vector3());
casco.object.position.copy(c).negate();            // centrada en el origen
nave.add(casco.object);
nave.rotation.y = Math.PI / 2;                     // +X (proa) pasa a −Z
nave.scale.setScalar(12.4 / casco.bounds.getSize(new THREE.Vector3()).x);
```

Necesita luz (un sol direccional) y, para que el casco brille como aquí, `scene.environment` (un PMREM del cielo).

### Mirador: la nave vista desde fuera, sin traje

```js
const m = crearMirador(renderer, scene, camera, { layout, calidad, interactivo: false, encuadre: [.3, 0] });
// cada frame: m.update(dt)   ·   m.setInteractivo(true) para girarla con el ratón o el dedo   ·   m.dispose()
// encuadre / m.setEncuadre(x, y): deja la nave a un lado para que quepa texto (fracción de media pantalla)
// angulo: desde dónde empieza la cámara, en radianes desde la proa (por defecto, tres cuartos de frente)   ·   pintura: como en buildHull
```

Lo que se hornea (cielo y planeta) y las texturas de chapa se comparten por renderer: el mirador y el paseo sobre el mismo renderer no lo repiten. Si vas a tirar ese renderer, llama antes a `liberarCompartido(renderer)`: para el horneado y suelta las texturas.

Lo que dibuja una pantalla nueva por primera vez también se puede preparar desde fuera: `estreno.js` y `compilarSinParar` no dependen del paseo.

## En la nave (versión unificada)

`montaje.js` (en la lista de extensiones de la capa unificada):

- `M.registerModule('esclusa', …, { replace: true })`: trajes EVA, banco, panel de presión, carrete del cable y la hoja de la compuerta en la sala `esclusa` del hilo de la nave. Interacciones «Ponerse el traje · paseo espacial» y «Compuerta exterior · salir al espacio».
- Mientras el capitán está en la esclusa adelanta el paseo en los ratos libres (evento `malkevnia:room`), y así se abre antes. Si se va, a los veinte segundos lo suelta. Con el enlace `#paseo` lo adelanta mientras carga la nave.
- Abre el modo `'paseo'` con `M.modos.entrar('paseo', { ambiente: 'paseo', lienzo: false, crear, botonSalir: false, salirConEsc: false })`. `crear` es asíncrona: devuelve el modo cuando ya está todo dibujado una vez, y se empieza a montar con el fundido aún en marcha. Si te vas a medio cargar, se suelta solo: la capa hace el fundido, para la nave y la devuelve al salir; el botón «⟵ Volver a la nave» y Esc los pone el HUD del traje, que vuelve por la esclusa. Sin capa unificada hace lo mismo a mano (como el universo).
- `montar(M)` devuelve `{ entrar(), dispose() }`: `entrar()` abre el paseo desde cualquier sitio (por ejemplo un comando del ordenador). También entra con el evento `malkevnia:destino` (`{ modo: 'paseo' }`) y con el enlace `#paseo`.
- El modo usa su propio renderer mientras dura y lo suelta entero al volver. `crearModo({ container, calidad, audio, layout, pintura, previo, onReturn, vivo, telon })` lo da hecho a quien quiera abrirlo por su cuenta: se resuelve con `{ paseo, renderer, start, stop, dispose }`.
- La pintura del casco se lee de `M.logros.hangar.equipped('casco')` al salir: si se cambia en el hangar, la siguiente salida ya la lleva. Sin el módulo de logros, o con la de fábrica, no se carga nada más.

## Controles

| Teclado y ratón | Acción |
|---|---|
| Ratón (clic para capturarlo; si el navegador o el visor no lo permiten, se mira arrastrando) | Mirar |
| W / S · A / D | Propulsores: adelante, atrás, lados |
| Espacio · Mayús | Subir · bajar |
| Z / C | Girar sobre el eje de la vista (con la asistencia apagada) |
| F | Agarrar o soltar el asidero más cercano (con W/S te mueves por él; Espacio te impulsa) |
| X | Frenar |
| R (mantener) | Recoger cable: te lleva de vuelta a la esclusa |
| E o clic (mantener) | Usar: soldar, coger, desmontar, montar, cerrar la compuerta |
| L · V · T | Linterna · cámara casco/exterior · asistencia |
| H | Ayuda |
| Esc | Volver a la nave |

Táctil: pulgar izquierdo para desplazarte, arrastrar a la derecha para mirar y un racimo de botones junto al pulgar derecho (Usar, Agarrar, Subir, Bajar, Frenar y Cable; «Usar» se ilumina cuando hay algo que hacer). Asistencia, linterna, cámara y ayuda son píldoras arriba. Colocado para vertical, apaisado y tableta.

## Notas

- Todo es procedural: sin texturas ni sonidos externos.
- Luces: el sol (con sombra) y pocas luces locales (linterna, arco de soldadura, esclusa y dos focos). El resto del brillo es emisivo con bloom.
- `'baja'` = sin sombras, sin bloom y menos partículas; `'media'` = sombras de 2048 y MSAA ×2; `'alta'` = sombras de 4096 y MSAA ×4.
- Fluidez: si los fotogramas bajan de unos 48 por segundo, la resolución interna baja por peldaños (hasta el 54 %) y vuelve a subir cuando hay margen; el HUD siempre va a resolución completa. La sombra del sol se rehace un fotograma sí y otro no. `node pruebas/ritmo.test.mjs` prueba esa lógica con equipos de mentira.
- Paneles del casco: la primera vez que Chrome pinta cada mezcla de sombra, desenfoque, degradado o recorte redondeado compila un programa suyo, y mientras tanto no salen fotogramas. Por eso los brillos y los biseles son imágenes pequeñas metidas en el CSS (`DIB`; las del casco, las del vuelo libre y las de los avisos de fenómenos las hace `python3 pruebas/dibujos/dibujos.py`) y el resto, colores lisos: 7 programas al abrirse, de los 38 de antes. Al añadir algo al HUD, mejor lo que ya se usa. Tres cosas cuestan aunque no lo parezca: un filete translúcido con `border` alrededor de un fondo (por eso van con `outline`), un trazo de SVG que no esté en una capa suya (`will-change: transform` en el `<svg>`) y un `overflow: hidden` dentro de un panel inclinado, que obliga a componer la pantalla entera con cuatro muestras por píxel en cada fotograma (la lista de tareas solo recorta mientras se pliega). Cómo contarlos, en la cabecera de `hud.js`.
- Esos paneles nacen sin pintar (`createHUD({ sinPintar: true })`; solo se ve el velo negro con su texto) y se enseñan cuando la tarjeta ha acabado con los sombreadores del paseo (`alCompilar`, en `entorno.js`). Van inclinados, y Chrome compone lo inclinado aunque lo tape una cortina opaca: si no, sus programas se ponen al final de la cola de la tarjeta, con todo parado, y en un equipo lento el paseo se abre entre 0,1 y 1,8 s más tarde. Esconderlos justo después de crearlos no sirve: las transiciones los dejan ver unas décimas.
- Medir la entrada: `node pruebas/entrada/entrada.mjs <nave construida>` dice cuándo acaba cada parte (las marcas `paseo:…` de `performance`), cuántos programas suyos compila Chrome y cuánto se para la imagen al abrirse. Con `--viaje vuelo` mide el vuelo libre, que deja las suyas como `vuelo:…`; con `--viaje sistema`, la cartografía y cuándo se ve de verdad el sistema; con `--viaje superficie`, la bajada a un planeta. En un Windows de GitHub lo hace `.github/workflows/paseo-windows.yml`.
- Letras y colores: los de la nave (`--f-display`, `--f-body`, `--f-mono`, `--accent`, `--glow`); si la página no los define, usa los mismos valores de respaldo.
- Los uniformes de los materiales parcheados llevan prefijo propio (`uSolOjo`…) para no chocar con los que añade el módulo de iluminación.
