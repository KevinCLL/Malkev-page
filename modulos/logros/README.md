# Logros y misiones de La Malkevnia

Logros, misiones por pasos, diario de navegación con semillas, pinturas del casco y temas del HUD. Todo lo que pasa a bordo llega por los eventos `malkevnia:<nombre>` (CONTRATO.md §4), así que ningún módulo tiene que llamar a este.

- 59 logros, 7 misiones, 10 pinturas y 7 temas del HUD con la nave completa. El contenido va por paquetes: si un módulo no monta, sus logros no existen, de modo que nunca hay uno imposible.
- Se guarda en `localStorage` (`malkevnia.logros.v1`), con respaldo en memoria si el navegador no deja, exportar e importar en JSON y sincronía entre pestañas.
- Sin dependencias: ni librerías, ni imágenes, ni red. Three.js solo lo usan la vitrina y la maqueta, y se lo pasas tú.

## Ficheros

| Fichero | Qué es |
|---|---|
| `montaje.js` | Montaje en la nave unificada: `export default async function montar(M)` |
| `logros.js` | Motor, avisos, tablero, rastreador, diario y hangar. La parte de datos funciona también en Node |
| `logros-malkevnia.js` | El contenido: `contenido({ modulos, salas, planetas })` |
| `pintura.js` | Las diez pinturas del casco (SVG, textura y repintado de una nave 3D ya montada) |
| `maqueta.js` | Maqueta 3D de La Malkevnia, unos 12.000 triángulos |
| `vitrina.js` | Vitrina de pared: una medalla por logro, rango, misión en curso y maqueta |
| `index.html`, `demo.js`, `demo-escena.js` | [Demo](https://claude.ai/artifact/BtW6Fmdc3SYzPG4MjMaMJW) con simulador de eventos y hangar 3D (no entran en la build) |

## En la nave

`{ id: 'logros', nombre: 'Logros', entrada: '../modulos/logros/montaje.js' }`, al final de la lista. No hace falta para arrancar: si falla, la nave sigue igual.

- **Vitrina** en el mamparo de popa del puente, a babor de la puerta del pasillo. Se consulta con E.
- **Tecla L**: abre y cierra el tablero. En móvil se abre desde la píldora de la misión, la vitrina o el menú de pausa.
- **Píldora** con la misión en curso (`M.hud.pildora`) y bloque «Logros y misiones» en el menú de pausa (`M.pausa.seccion`).
- **Temas del HUD**: cambian las variables de color de la hoja común, y con ellas el mapa y los paneles, más el tema de la pantalla del ordenador.
- **Pinturas**: se ven en la maqueta y en la nave del viaje por el universo y del vuelo libre (se repinta en `modeready`).
- **Avisos**: esperan a que acaben la cinemática y las cabezadas, y un par de segundos al embarcar.
- Deja `M.logros` a mano para otros módulos, por ejemplo `M.logros.track('mi-evento', { id })`.

Coste de la vitrina: entre 20 y 27 llamadas de dibujo y unos 12.000 triángulos, y solo se anima a menos de 11 m.

### Eventos que usa

Escucha los del contrato (`start`, `room`, `mode`, `pause`, `use`, `teleport`, `command`, `course`, `post`, `item`, `screening`, `scan`, `land`, `landmark`, `museum`, `planet`, `jump`, `phenomenon`, `arcade`, `cat`, `crew`, `sleep`, `reactor`, `audio`) y emite `achievement {id,name,reward}`, `mission {id,step,done}` y `equip {slot,id}`.

Dos eventos de las recreativas aún no están en el contrato: `recreativas:premio {color,total}` y `recreativas:record {id,nombre,puntos,puesto}`.

Estos otros los deduce el montaje mirando dentro de cada modo, sin que nadie los emita: `sistema` y `exotico` `{seed,name,type}` (cartografía estelar y atlas), `tarea {id,name}` y `regreso {completadas,total,tiempo}` (paseo espacial), `orbita {id,name}` al llegar en un viaje del planetario y `eclipse {id,name,por}` cuando se sigue uno más despacio de lo normal, unos diez segundos: a su ritmo casi siempre hay alguna sombra cruzando.

## Usarlo suelto

```js
import { createLogros } from './logros.js';
import { contenido } from './logros-malkevnia.js';

const logros = createLogros({ ...contenido(), aplicarHud: true });   // sin `modulos`: todo el contenido
const tablero = logros.board(document.body, { tecla: 'KeyL' });   // `tecla` es la que se enseña y la que cierra
addEventListener('keydown', (e) => { if (e.code === 'KeyL' && !tablero.isOpen) tablero.open(); });
logros.tracker(document.querySelector('#hud'), { onClick: () => tablero.open('misiones') });

logros.onUnlock((logro) => console.log(logro.nombre, logro.recompensas));
logros.track('room', { id: 'biblioteca' });          // o dispatchEvent(new CustomEvent('malkevnia:room', { detail }))
```

### Opciones de `createLogros`

| Opción | Por defecto | Para qué |
|---|---|---|
| `storageKey` | `malkevnia.logros.v1` | Clave de la partida |
| `escuchar` | `true` | Escuchar los eventos de `window` |
| `eventosExtra` | | `{ 'recreativas:premio': 'premio' }`: otros eventos de `window` y su nombre interno |
| `alias` | | Nombres alternativos de un evento |
| `transformar(n, d)` | | Cambiar el detalle antes de contarlo; con `false` se descarta |
| `avisos` | `true` | `false`, o `{ contenedor, max, diario }`. `diario` puede ser una función `(entrada, texto)` |
| `sonido`, `bus`, `audio` | | Sonidos sintetizados por `audio.bus('efectos')`; emite por `bus` si existe |
| `calma()` | | `true` para quitar movimiento (además de `prefers-reduced-motion`) |
| `aplicarHud` | `false` | Poner las variables del tema equipado en `:root` |
| `infoPlaneta(d)` | | Nombre, tono o anillos de un planeta para el diario |
| `t`, `textos` | | Traducir o cambiar cadenas |
| `descarga` | `true` | Botón de descargar el JSON (en un visor sin descargas, `false`: queda copiar) |

### API

| | |
|---|---|
| `define(x)` | Añade o cambia contenido: un logro, una lista, una misión o el objeto entero de `contenido()` |
| `track(evento, detalle)` | Cuenta un evento y devuelve lo que ha cambiado |
| `onUnlock`, `onMission`, `onProgress`, `onEquip`, `onChange`, `onEvent` | Avisos; devuelven la función para dejar de escuchar |
| `board(contenedor, opciones)` | Tablero → `{ el, open(pestaña, id), close(), toggle(), isOpen, tab, dispose() }`. Pestañas: `misiones`, `logros`, `diario`, `hangar`, `registro` |
| `tracker(contenedor, { compacto, tecla, onClick })` | Misión en curso → `{ el, dispose() }` |
| `panel({ canvas, width, height })` | Resumen dibujado en un `<canvas>`, para usarlo de textura → `{ canvas, render(), dispose() }` |
| `toast(a)`, `hold(si)` | Enseñar un aviso propio; retener los avisos y soltarlos después |
| `save()`, `load()`, `exportJSON()`, `importJSON(texto, { modo })`, `reset()` | Partida. `modo`: `fusionar` (por defecto) o `reemplazar` |
| `get(id)`, `list({ categoria, hecho })`, `missions()`, `currentMission()`, `pin(id)`, `summary()`, `stats()` | Consultas |
| `unlock(id)` | Da por hecho un logro, un paso (`mision/paso`) o una misión |
| `diario.list()`, `.get(k)`, `.note(k, texto)`, `.remove(k)` | Diario de navegación |
| `hangar.list(tipo)`, `.equip(id)`, `.equipped(tipo)`, `.isUnlocked(id)` | Pinturas (`casco`) y temas (`hud`) |

### Escribir logros

```js
{ id: 'buena-lectura', categoria: 'bitacora', puntos: 15, icono: 'pluma',
  nombre: 'Buena lectura', descripcion: 'Lee cinco anotaciones distintas.', frase: 'Cinco. Ada ha apuntado cuáles.',
  evento: 'post', contar: 'distintos', objetivo: 5, recompensa: 'hud:ambar' }
```

- `evento`: uno o varios. `donde`: `{ campo: valor | [valores] | { min, max, no } }` (vale `'resultado.razon'` y `$hora`) o una función `(detalle, { evento, fecha, veces })`.
- `contar`: `'veces'` (por defecto), `'distintos'` (con `clave`), `'suma'` o `'maximo'` (con `campo`). `objetivo`: cuántos.
- `conjunto`: hay que pasar por todos los de una lista, o de un catálogo (`'@salas'`, `'@museos'`, `'@ruta'` y los que añadas con `catalog(nombre, ids)`). `requiere: '@misiones'` depende de otros logros o misiones.
- `oculto: true` con `pista`: hasta que cae solo se ve la pista.
- Una misión lleva `pasos: [{ id, texto, pista, …la misma regla }]`; con `orden: true` van uno detrás de otro.

Los pasos y los logros se comprueban de nuevo al definirlos, así que lo que ya hayas hecho cuenta aunque el logro sea nuevo.

## Trampas

- Desde el vuelo libre los planetas llegan con su id de vuelo, que coincide con el canónico de otro mundo. El montaje los traduce con `M.planetas.deVuelo(id)`.
- Con el módulo de iluminación, `material.userData.ilumIgnorar` deja la pieza sin luz. Para que la reciba sin el relieve añadido: `material.userData.ilumTipo = 'propio'`. `mesh.userData.ilumIgnorar` solo la saca de sombras y sondas.
- La partida se guarda por origen: la de la demo y la de la nave son distintas. Se pasan con exportar e importar.

## Probar

```
node pruebas/motor.test.mjs        # motor y partidas simuladas, en el repositorio
python3 -m http.server             # y abrir index.html (demo), dev/tablero.html o dev/vitrina.html
```

Código, pruebas y bancos: rama `claude/project-thread-fm9a15`, carpeta `modulos/logros/`.
