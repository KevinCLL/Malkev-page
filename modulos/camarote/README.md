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

`unificada/extensiones.js` ya trae su línea. Para que cargue antes, `unificada/capa.js` encarga lo que más tarda nada más saber la calidad,
justo detrás de definir `calidad` (por qué, en «Al cargar»):

```js
import('../modulos/camarote/camarote.js').then(m => m.adelantar?.({ calidad: calidad() }), () => {});
```

En la nave suelta basta con esto:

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
await camarote.listo;                           // se construye por tandas, sin bloquear la página (`adelantar`, más abajo, lo acorta)
// en cada fotograma, antes de pintar:
camarote.update(dt, player);                    // player: { x, z, yaw, pitch, seated?, eye? }
```

El segundo argumento también puede ser el `ctx.room` de la nave (`{ x0, x1, z0, z1, height }`). La puerta queda en +Z y el
ojo de buey en −Z. Se adapta al tamaño: por debajo de 6 m de fondo u 8 de ancho quita lo que no cabe.

### Opciones

| opción | qué hace |
|---|---|
| `shell` | `true` (por defecto) pone puerta y panel de techo propios. En la nave, `false`. |
| `camera`, `renderer` | La cámara que se mueve al dormir, sentarse o leer; el renderer sube a la tarjeta la portada de lo que estás mirando, antes de que lo cojas. |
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
| `listo`, `montado` | Promesa de que está construido, y estado. |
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
calcularse cuando se posa, la terminal no se repinta si no hay nadie cerca (`pruebas/t-mirada.mjs`) y la sala entera deja de
actualizarse cuando no se ve.

**Al cargar**

- **Reflejos sin foto previa.** El brillo de la madera, el latón y el cristal sale de luces fijas que calcula el propio sombreador
  (`cmrReflejo`, en `d1-taller.js`): diez en alta y seis en media. En baja reflejan la luz media de la sala (`AMBIENTE`), que son unas
  pocas cuentas; sin nada que reflejar, los metales salían negros. Antes todo esto salía de una foto preparada con `PMREMGenerator`, y
  eso para la página hasta que la tarjeta compila todo lo que tenga en cola. `pruebas/t-baja.mjs` compara baja con media, material a material.
- **La manta ya viene caída.** `a2-poso.js` guarda cómo queda sobre la cama. Si cambias la cama, los cojines o la manta, hay que
  generarlo otra vez con `pruebas/poso.mjs`; si no, la manta sale con la forma de antes.
- **La luz calculada se puede traer hecha.** Si existe `window.MALKEVNIA_HORNO` (`traer`, `leer` y `guardar`), se lee de ahí. En la nave
  la prepara `humo/hornear.cjs`. Si una pieza ha cambiado, se calcula aquí esa y solo esa. El rebote de la luz tarda y en calidad baja no se
  calcula al cargar, pero la guardada sí lo lleva: si cambia algo de eso, hay que pasar `hornear.cjs` aunque las piezas sean las mismas.
- **Los lienzos los pinta el procesador** (`willReadFrequently`): los de las texturas, los papeles y las portadas. Pintados por la tarjeta,
  la página espera a que ella acabe lo que tenga en cola.
- **Las texturas de la sala se pintan en otro hilo** (`OBRAS`, en fuente/d2-materiales.js) mientras la página levanta los muebles: aquí eran de
  0,3 a 0,6 s seguidos con la carga parada. Suben a la tarjeta como píxeles sueltos, ya de abajo arriba. Si el navegador no deja abrir el otro
  hilo, se pintan en la página, de una en una. Lo que use una obra tiene que estar en `PINCELES`, porque viaja como texto. `pruebas/t-hilo.mjs`
  prueba las maneras de que ese hilo falle. Se abre desde una dirección `data:`, no desde un Blob: `URL.createObjectURL` también hace esperar.
  En calidad baja se pintan igual que en las demás y se encogen a la mitad.
- **Ese hilo no se cierra al acabar.** Cerrar un hilo que ha usado lienzos para la página hasta que la tarjeta contesta: en Windows, con los
  sombreadores de la nave en cola, de 1 a 7 s en mitad de la carga. Se queda abierto y sin nada dentro, y se cierra cuando nadie mira la
  página (`aparcar`, en fuente/d2-materiales.js). Que no la mira nadie lo dice el navegador, no `document.hidden`: la web carga la nave dormida
  detrás de la página que se está leyendo, y dormida contesta siempre que sí (caso `dormida` de `pruebas/t-hilo.mjs`). Aquello se midió con la
  1.9.2, y lo enseña `pruebas/windows/hilos.py` en una traza de Chrome. Con la 1.9.4, en doce Windows de GitHub, cerrarlo ya no para nada, ni a
  la vista ni dormida, y dejarlo abierto no alarga la carga (rondas `cierre-*` y `detras-*`): se deja así porque no cuesta.
- **Lo que la sala tiene que esperar se encarga antes de que haya sala**, con `adelantar({ calidad })`: las texturas, la luz ya calculada y las
  letras. Al montarla se recoge lo que haya. Levantar la sala son unas décimas; lo que la hacía acabar la última era esto. Un fichero o un hilo
  que se piden con la tarjeta compilando sombreadores no llegan hasta que ella acaba: en Windows, la luz tardaba de 7 a 9 s. Pedida antes,
  0,1 s. `montaje.js` lo encarga en cuanto se lee; la línea de `capa.js` de más arriba, todavía antes. La luz solo se le puede pedir a la nave
  una vez (`traer` no espera a la primera si se repite): el camarote guarda esa promesa en `traerLuz`.
- **Los sombreadores se piden al acabar**, como los de los demás módulos. Pedirlos en cuanto la sala está levantada, antes de pintar los
  papeles, no acorta la carga: medido en dos máquinas Windows. `pruebas/t-programas.mjs` dice cuántos son y cuándo se piden.
- **No le pide letras al sistema.** La primera vez que se pinta con una letra del ordenador (Georgia, japonés) o con un signo que no está en
  las de la nave (→), la página se para hasta que otro proceso contesta: en Windows, con la tarjeta compilando, de 0,1 a 1 s cada vez.
  Los cuatro textos que lo hacían van dibujados como trazos (`TRAZOS`, en fuente/a-datos.js; los saca `pruebas/letras/trazos.py`).
  `document.fonts.check` pregunta en el mismo sitio, así que no se usa. `pruebas/t-letras.mjs` tiene que decir 0 al cargar.
  La letra a mano de los pósits va dentro del fichero (`LETRA_A_MANO`, que saca `pruebas/letras/letra-a-mano.py`): traída de la web eran dos
  viajes más, no llegaba a tiempo, y pedirle una parecida al sistema paraba la página hasta 3 s.
- **La terminal se crea con su letra ya cargada** (`encenderTerminal`, en fuente/e2-init.js). Al nacer mide una «M» de VT323 y con ella reparte
  las columnas. Si la letra no ha llegado, mide la de repuesto, que es más ancha: salen las letras separadas y no cabe la hora en la cabecera.
  Si VT323 llega tarde, vuelve a medir. Lo mira `pruebas/t-letra-tarde.mjs`.
- **Lo que lleva cristal y no se ve va con `visibility:hidden`.** Una capa con `backdrop-filter` y `opacity:0` Chrome la dibuja igual, en todos los
  fotogramas de la partida, y la primera vez compila programas suyos. `pruebas/t-cristales.mjs` busca capas así en la nave entera.
- **La sala se levanta a ratos cortos.** El montaje es un generador con un `yield` entre faena y faena, y suelta la página cada 8 ms para que
  la cortina de carga no se pare. Detrás de un mueble grande va su `yield`, siempre fuera de los `T.en(…)`, que recuerdan dónde va la pieza.
  `pruebas/n9-pasos.mjs` dice qué pasos duran más dentro de la nave, y `pruebas/t-igual.mjs`, si la sala sale idéntica a la de otra versión.
- **El cielo del ojo de buey** pide sus ruidos en bucles que empiezan en `uCero`, un uniform que siempre vale 0. El compilador de Windows
  copia el ruido en cada vuelta de un bucle que sabe contar, y ese sombreador tardaba casi un segundo él solo. No los escribas con un 0.

**Mientras juegas**

- La portada grande de un libro o una caja se pinta y se sube a la tarjeta en dos fotogramas distintos, mientras lo miras. Se guardan
  las cuatro últimas (dos en calidad media y baja).
- La manta no pasa de 5 ms por fotograma: si el equipo no llega, la tela va más despacio, pero no hay saltos.
- Con el sueño a pantalla completa, los párpados desaparecen y la manta se para.

## Píxeles rotos

Un solo píxel que no es un número (`NaN`) llega al resplandor y se convierte en un cuadrado negro. El navegador de pruebas no lo
enseña, porque dibuja por software y perdona cuentas que una tarjeta de verdad no. Al tocar un sombreador de esta sala:

- `pow`, `sqrt`, `log` y `normalize` nunca reciben un negativo ni un vector cero: `max(…, 0.0)` o `cmrNormal`.
- `smoothstep(a, b, x)` siempre con `a < b`. Al revés es `1.0 - smoothstep(b, a, x)`.
- Los `varying` que se leen en el borde de una pieza son `centroid`, y lo que sale por pantalla pasa por `cmrLimpio`.

`pruebas/t-hdr.mjs [calidad] [ancho] [alto]` imita las cuentas de una tarjeta, recorre 117 vistas de la sala y dice qué pieza da un
píxel roto. Tiene que acabar en `RESUMEN {}`. Con `windows` detrás del alto, perdona lo mismo que Chrome en Windows: así se sabe si un
fallo se ve en un PC o solo en otros equipos.

La fuente por piezas (datos, cuadros, taller de luz, muebles, interacción) está en la rama `claude/project-thread-b94bnb`,
carpeta `modulos/camarote/fuente/`; `montar.sh` las une en `camarote.js`.
