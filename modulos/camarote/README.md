# Camarote del capitán

El sitio donde duerme el capitán de La Malkevnia: litera en su alcoba con cortinas y ojo de buey, escritorio con la
terminal de a bordo, balda con sus favoritos, cuadros, butaca, plantas y café. No se personaliza: es su cuarto y punto.

Todo es procedural (geometría, texturas de canvas y sonidos), sin ficheros externos. Three.js 0.160 por import map.

| fichero | qué es |
|---|---|
| `camarote.js` | El módulo entero, un solo fichero ES. Solo importa `three`. |
| `montaje.js` | Lo monta en la nave (extensión de la capa unificada, ver `malkevnia-unificada/CONTRATO.md`). |
| `index.html` | Demo suelta: el camarote solo, para pasearlo en ordenador o móvil. La build de la nave no la copia. |

## En la nave unificada

`unificada/extensiones.js` ya trae su línea; no hay que hacer nada más. En la nave suelta vale igual:

```html
<script>window.MALKEVNIA_EXTRA = ['./modulos/camarote/montaje.js'];</script>
```

- Construye la sala fuera de la escena y, cuando está lista, sustituye a la cama provisional (`registerModule('camarote', …, { replace: true })`).
  Si algo falla, la nave se queda como estaba. En un equipo muy lento no retiene la carga más de 12 s: entra después.
- Baja la lámpara de techo de la sala con `M.atenuar('camarote', …)` y la devuelve al desmontarse.
- Emite `sleep`, `item`, `teleport`, `command` y `course`, con el detalle del contrato.
- Usa `../ordenador-abordo/` para la terminal del escritorio. Sin ese módulo, la pantalla se queda en reposo.
- Mientras el capitán duerme, lee o escribe, `M.player.seated` es `true` y el jugador acompaña a la cámara, así que el
  plano y la visibilidad por salas saben dónde está. Si el plano o un enlace se lo llevan a otra sala, todo se suelta solo.

### Para la capa de iluminación

La luz de esta sala va **horneada en los vértices** (tiras, apliques, flexo, lámpara de pie y ojo de buey, con sombras y
rebote), cada grupo con su propio color para poder atenuarlo en vivo. Los materiales no miran las luces de la escena y
llevan `userData.luzHorneada = true` y `userData.ilumIgnorar = true`: no hay que añadirles sondas, sombras ni relieve.
Los neones son `MeshBasicMaterial` normales y sí pueden ganar fuerza en HDR.

## Uso suelto

```js
import { init } from './camarote.js';

const camarote = init(scene, { origin: { x: 0, y: 0, z: 0 }, width: 9, depth: 7.5, height: 3, rotationY: 0 }, {
  camera, renderer, calidad: 'alta',            // 'alta' | 'media' | 'baja'
});
await camarote.listo;                           // se construye por tandas, sin bloquear la página
// en cada fotograma, antes de pintar:
camarote.update(dt, player);                    // player: { x, z, yaw, pitch, seated?, eye? }
```

El segundo argumento también puede ser el `ctx.room` de la nave (`{ x0, x1, z0, z1, height }`). La puerta queda en +Z y el
ojo de buey en −Z. Se adapta al tamaño: por debajo de 6 m de fondo u 8 de ancho quita lo que no cabe.

### Opciones

| opción | qué hace |
|---|---|
| `shell` | `true` (por defecto) pone puerta y panel de techo propios. En la nave, `false`. |
| `camera`, `renderer` | La cámara que se mueve al dormir, sentarse o leer; el renderer se usa para los reflejos. |
| `ordenador` | `{ init, datos, ROOMS }` del módulo `ordenador-abordo`. |
| `layout` | `layout.json` de la nave, para dibujar el plano enmarcado. |
| `audio` | Objeto o función que devuelve `{ context, destino, musica }`. Sin esto no suena. |
| `irASala(id)`, `alRumbo(id)` | Ir a otra sala (terminal, fichas) o trazar un rumbo. |
| `suspender()`, `reanudar()` | Soltar y recuperar el ratón al abrir una ficha o la terminal. |
| `aviso(texto, { icono, ms })`, `pildora(id, nodo)` | Avisos e indicador «Descansado» del anfitrión. Sin ellos usa los suyos. |
| `alTecho(factor)` | Cuánto debe alumbrar la lámpara de techo de la sala, de 0 a 1. |
| `emitir(evento, detalle)` | Todos los eventos del módulo. |
| `tactil`, `quieto` | Textos para pantallas táctiles y movimiento reducido (se detectan solos). |
| `raiz`, `ojos`, `radio`, `alcance`, `semilla` | Nodo de la interfaz, altura de los ojos, distancia a la que se apaga, alcance de la mano y semilla. |

### Lo que devuelve

| miembro | qué es |
|---|---|
| `listo`, `montado` | Promesa y estado de la construcción. |
| `update(dt, player)` | Un paso de todo. Con `dt = 0` se queda en pausa. |
| `objetivo`, `etiqueta` | Lo que hay bajo la mirilla: `{ id, etiqueta, distancia }` o `null`. |
| `interact(id?)` | Usa lo que hay bajo la mirilla, o el `id` que se diga. Si está ocupado, vuelve a la vista normal. |
| `tecla(evento)` | Pásale las teclas mientras `ocupado` sea `true`; devuelve `true` si se la queda. |
| `dormir(sueño?)`, `despertar()`, `levantarse()` | La siesta. Sueños: `thalassa`, `cryptid`, `babel`, `abismo`, `dados`, `estrellas`. |
| `iluminar('penumbra' \| 'lectura' \| 'estrellas')` | Ambiente de luz. |
| `liberar()` | Suelta al capitán donde esté, sin mover la cámara. |
| `ocupado`, `modo`, `durmiendo`, `descansos`, `luz` | Estado. |
| `colliders` | Rectángulos `[x0, z0, x1, z1]` en coordenadas del mundo. |
| `objetivos` | Todo lo que se puede usar, con su `id`. |
| `setCalidad(c)`, `dispose()`, `on(evento, f) → off` | Calidad en caliente, desmontaje completo y eventos. |

Ids de `interact`: `cama`, `manta`, `ojo`, `terminal`, `corcho`, `taza`, `hervidor`, `flexo`, `dado`, `interruptor`,
`monstera`, `potus`, `butaca`, `gorra`, `maqueta`, `amatista`, `opalia`, `foto`, `telescopio`, `baul`, `armario`, `libro`,
`cuadro:<id>` y `fav:<id>`.

## Dormir

Se acuesta mirando al ojo de buey, pesan los párpados, sueña (unos 15 s; E, Esc, un clic o un toque lo cortan), y al abrir
los ojos el café está recién hecho. Se queda tumbado hasta que pulsa E. Eventos: `sleep { phase: 'start' | 'dream' | 'wake', dream }`.
No hay día ni noche a bordo: despertar es solo «unas horas después».

## Rendimiento

Unas 34 llamadas de dibujo y 155 000 triángulos en calidad alta, sin luces ni sombras en tiempo real. La manta deja de
calcularse cuando se posa y la sala entera deja de actualizarse cuando no se ve.

La fuente por piezas (datos, cuadros, taller de luz, muebles, interacción) está en la rama `claude/project-thread-b94bnb`,
carpeta `modulos/camarote/fuente/`; `montar.sh` las une en `camarote.js`.
