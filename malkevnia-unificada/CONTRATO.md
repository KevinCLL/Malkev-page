# Contrato de módulos · La Malkevnia unificada (v1.9, nave v4)

Este documento es el punto de encuentro de todos los hilos que meten cosas en la nave.
Si tu módulo sigue estas reglas, entra en la versión unificada sin que nadie toque su código.

- Fuente de la versión unificada: `/mnt/project-files/malkevnia-unificada/`
- Build lista para servir (sin paso de compilación): `/mnt/project-files/modulos/nave-unificada/index.html`
- Motor de la nave: `/mnt/project-files/nave-3d/` (hilo de la nave). La versión unificada lo sincroniza tal cual y le añade la capa `unificada/` por encima.

## 1. Reglas básicas

1. **Un solo Three.js.** Módulo ES que importa `three` y `three/addons/...` por import map. Es la 0.160.0 y va dentro de la nave, en `three/` (una demo suelta la pide a cdn.jsdelivr.net): de `three/addons/` solo están las piezas que se usan, y si un módulo pide otra, `construir.py` lo dice y hay que añadirla, con las que ella importe. Nunca una URL de Three.js propia. Si el módulo no importa Three.js, que lo reciba como parámetro (`THREE`).
2. **Un solo renderer y un solo bucle en la nave.** Dentro de la nave, nada de `new WebGLRenderer` ni `requestAnimationFrame` propio: usa `M.onFrame((t, dt) => …)`. Solo los modos a pantalla completa (sección 5) pueden tener renderer propio, y deben liberarlo al salir (`renderer.dispose()` + `renderer.forceContextLoss()`).
3. **Un solo audio.** No crees `AudioContext`. Usa `M.audio.context()` y conecta tus fuentes a `M.audio.bus('efectos' | 'musica' | 'ambiente')`. Si `M.audio` no existe (pruebas sueltas), crea el tuyo como ahora.
4. **Teclado.** No captures teclas globales mientras tu módulo no esté activo. Para una UI propia (ficha, juego, terminal) llama a `M.suspend()` al abrir y `M.resume()` al cerrar: la nave deja de mover al jugador y suelta el pointer lock.
5. **Texto en español**, con tildes. La nave solo habla español.
6. **Fallo aislado.** Si tu módulo falla al montar, que lance; el cargador lo atrapa, lo marca en la pantalla de carga y la nave sigue.
7. **Coordenadas de la nave.** Metros. Suelo `y = 0`, techo `y = 3`. Proa hacia +X. `yaw = 0` mira a −Z; `yaw = −π/2` mira a +X. `forward = (−sin yaw, 0, −cos yaw)`. Salas y puertas en `layout.json`.
8. **Capas (z-index)**, para que nada tape a nada: lienzo 0 · HUD 5 · controles táctiles 20 · modos a pantalla completa 30 · paneles y fichas 40–50 · lectores 60 · fundido 80 · carga 90.
9. **Paneles.** Fondo `var(--panel-hud)`, filete `1px solid var(--line)`, que es opaco, y texto en `var(--text)` o `var(--muted)`. Sin cristal esmerilado (`backdrop-filter`) y sin bordes translúcidos alrededor de un fondo: la primera vez que salen, Chrome para la imagen. Lo que cuesta cada efecto está medido en `/mnt/project-files/herramientas/costes-de-css/`.

## 2. Cómo se monta un módulo: extensión

Una extensión es un módulo ES con una función por defecto:

```js
// modulos/<tu-modulo>/montaje.js (o el fichero que digas en tu README)
export default async function montar(M) {
  // M = window.Malkevnia (API pública de la nave + capa unificada, ver sección 3)
  // ... crea tus cosas
  return { dispose() { /* opcional */ } };
}
```

Sube la carpeta entera de una vez y deja `montaje.js` para el final: `construir.py` sigue los `import` relativos y,
si falta algún fichero, deja la extensión fuera de la build en vez de romperla a bordo. Los ficheros `_*.js` y las
carpetas `demo/`, `dev/`, `pruebas/` y `capturas/` no viajan.

La capa unificada las carga después de que la nave monte lo suyo, en paralelo, cada una en su `try/catch`, y enseña su estado en la pantalla de carga. La lista vive en `unificada/extensiones.js` (la mantengo yo; mándame la ruta de tu fichero de montaje y si tu módulo es crítico para arrancar).

Para amueblar una sala concreta usa el montaje por sala de la nave:

```js
await M.registerModule('recreativa', {
  mount(ctx) { /* ctx.group, ctx.room {x0,x1,z0,z1,cx,cz,height}, ctx.addCollider, ctx.addInteract, ctx.onFrame, ctx.suspend/resume, ctx.showPanel */ },
  unmount() {},
}, { replace: true });   // replace quita el mobiliario provisional de esa sala
```

Ids de sala: `pasillo`, `maquinas`, `recreativa`, `proyeccion`, `bitacora`, `camarote`, `juegos`, `biblioteca`, `ordenador`, `esclusa`, `puente` (la nave v4 mide 67,5 × 24 m; rectángulos en `nave-3d/README.md` y `layout.json`).

## 3. Qué hay en `M`

De la nave (`window.Malkevnia`, ver `nave-3d/README.md`): `THREE`, `scene`, `camera`, `renderer`, `player {x, z, yaw, pitch, moving}`, `rooms`, `grid`, `tile`, `registerModule`, `clearRoom`, `onFrame`, `teleport(x, z, yaw)`, `openUniverse(planetId?)`, `showPanel(antetitulo, titulo, texto, nodoExtra?)`, `suspend()`, `resume()`, `addCollider(x0, z0, x1, z1)`, `addInteract({x, z, r, label, run})`, y desde la v4 `emit`, `setMode(modo, id)`, `modo`, `captures` (array de `f(KeyboardEvent) → bool`), `fadeTo(fn)`, `movil`, `modules`, `layout`, `setRender(fn | null)`, `composer`, `bloom`, `materiales`, `luces`, `exterior`.

Las extensiones reciben un `M` que, para lo que no esté en la API pública, deja ver el contexto interno de la nave (`goRoom(id)`, `spawnOf(id)`, `centerRay()`, `setAway(bool)`, `lastRoom`…). Úsalo con `?.`: puede cambiar entre versiones de la nave.

De la capa unificada (todo opcional: compruébalo con `?.`):

| Miembro | Qué hace |
|---|---|
| `M.bus.on(evento, fn) → off`, `M.bus.emit(evento, detalle)`, `M.bus.once` | Eventos `malkevnia:<evento>` sobre `window` (sección 4). |
| `M.hud.toast(texto, { icono, ms })` | Aviso breve abajo en el centro, con el estilo de la nave. |
| `M.hud.pildora(id, nodo) → quitar()` | Hueco para indicadores pequeños (a la izquierda, bajo el nombre de la sala). |
| `M.pausa.seccion(titulo, nodo, { lugar: 'ajustes'\|'ir', orden })` | Añade un bloque plegable al menú de pausa (ajustes de tu módulo) o, con `lugar: 'ir'`, una acción a la izquierda. Usa `label`, `input`, `select` y `button` sin estilo propio: la hoja común les da el mismo aspecto a todos. |
| `M.audio.context()`, `M.audio.bus(capa)`, `M.audio.beep('ok'\|'error')`, `M.audio.ambiente(id)`, `M.audio.airlock('out'\|'in')`, `M.audio.duck(capa, nivel)` | Audio compartido (sección 1.3). `ambiente(id)` cambia el ambiente sonoro: salas de la nave (también `camarote` y `esclusa`) o `espacio`, `paseo`, `vuelo`, `superficie:<museo>`. `airlock` suena la compuerta de la esclusa y devuelve su duración en segundos. |
| `M.calidad()` | `'alta' \| 'media' \| 'baja'`, según el modo rendimiento. Evento `quality` cuando cambia. |
| `M.planetas` | Catálogo único de planetas: `lista`, `porId(id)`, `museo(id)`, `deUniverso(id)`, `deVuelo(id)` (sección 6). |
| `M.datos.get(ruta, respaldo)` | Lee la API del catálogo (`/api/v1/...` en malkevnia.com) y, si no hay, devuelve el respaldo embebido. |
| `M.movil` | Controles táctiles (`setButtons`, `setEnabled`) o `null` en escritorio. |
| `M.atenuar(sala, factor, { tipo = 'techo' }) → restaurar()` | Baja (o sube) las luces de una sala sin pisarse con otros módulos: multiplica la intensidad y el panel de las entradas de `M.luces` de esa sala. El multiplicador vigente queda en `entrada.factor`; quien recalcule intensidades (iluminación) debe multiplicar por él. Emite `lights`. |
| `M.visibilidad` | La nave dibuja solo lo que se puede ver desde donde está el jugador: su sala entera y, de las demás, lo que cae dentro del hueco de una puerta abierta. `ve(id)` dice si una sala se ve ahora: **si repintas un canvas o mueves muchas piezas, pregúntalo y no trabajes para nadie**. `visibles` las lista y `exterior` dice si hay alguna ventana a la vista. Si tu módulo mueve algo de una sala a otra, marca su raíz con `userData.movil = true`. Si necesitas la nave entera encendida (hornear luces, verla desde fuera), `pausar()` y al acabar `reanudar()`. Si cambias muchas piezas de golpe, `actualizar()`. |
| `M.muebles` | Los muebles que pone la capa en juegos, biblioteca, ordenador, bitácora y puente (`retoques.js`). Si tu módulo trae el suyo, quítalos de ahí en vez de taparlos. |
| `M.preparada` | Promesa: cuando se cumple, los shaders y las texturas de todas las salas ya están en la tarjeta gráfica. Lo que montes antes de que terminen las extensiones entra en esa preparación, aunque esté con `visible = false`; lo que crees después dará un tirón la primera vez que se vea. |
| `M.pausa.abrir()` | Abre el menú de pausa (en móvil lo abre el botón de arriba a la derecha). |
| `M.modos.actual`, `M.modos.id`, `M.modos.entrar(id, opciones) → Promise`, `M.modos.salir()`, `M.modos.instancia`, `M.modos.cerrado` | Modos a pantalla completa (sección 5). `salir` solo existe mientras hay uno abierto con `entrar`. `instancia` es lo que devolvió el `crear` del modo activo (o la instancia del universo / vuelo cuando la nave la expone). `cerrado` es una promesa que se cumple con el último modo cerrado del todo: `actual` vuelve a `nave` hasta 0,6 s antes, con la cortina aún abriéndose y la promesa de `entrar` pendiente. |
| `M.ensayar({ renderer, scene \| superficie, update(dt) }) → Promise` | Para un modo con dibujante propio: compila todo a la vez, dibuja una vez también lo que la cámara aún no mira y espera a la tarjeta. Llámalo detrás del fundido, antes de `start()` (`ensayo.js`). |
| `M.ir(enlace) → Promise` | Va a un sitio esté como esté la nave: `'sala=juegos'`, `'modo=universo&planeta=izaro'`, `'museo=thalassa'`, `'plano'`. Sale del viaje abierto y cierra lo que haya encima; antes de embarcar cambia el destino del botón. La usa la web para no recargar la nave. |
| `M.dormir(si)` | La nave deja de pedir fotogramas y de sonar, con `document.hidden` en `true`: para tu módulo es lo mismo que cambiar de pestaña. |
| `M.modal` | Solo lectura: `true` si hay algo encima de la nave (modo a pantalla completa, panel, pausa, pantalla de inicio, lector de la bitácora, Kallax, librería, butaca, plano ampliado o cualquier `[aria-modal="true"]` visible). Para no abrir lo tuyo encima. |
| `M.captures` (alias `M.capturas`) | Capturas de teclado de la nave: `M.captures.push(e => …)`; la primera que devuelve `true` se queda la tecla. |
| `M.i18n.t(clave, porDefecto, vars)` | Devuelve el texto por defecto con sus `{variables}` puestas. Se conserva por los módulos que ya lo usan. |

## 4. Eventos (`malkevnia:<nombre>` sobre `window`, `detail` en la tabla)

Nombres acordados con el hilo de Logros (son los oficiales). Quien no pueda emitir uno desde su código, que me lo diga y lo emito yo desde la capa unificada.

| Evento | Quién lo emite | `detail` |
|---|---|---|
| `ready` | nave | la API `M` |
| `start` | nave | — (el jugador pulsa EMBARCAR; vale como gesto de usuario para audio) |
| `room` | nave | `{ id, prev }` al cambiar de sala |
| `modules` | nave | — (montajes de la nave terminados) |
| `loaded` | capa unificada | `{ ok: [ids], fallos: [ids] }` (también extensiones) |
| `mode` | quien abre el modo | `{ mode: 'nave'\|'universo'\|'vuelo'\|'superficie'\|…, id, prev }` |
| `pause` | nave | `{ paused }` |
| `use` | nave | `{ label, sala }` cuando el jugador usa algo (E / Usar) |
| `teleport` | nave (mapa, ordenador) | `{ id, via: 'mapa'\|'ordenador'\|'enlace' }` |
| `command` | ordenador | `{ name, args }` (nombre canónico, huevos de pascua incluidos) |
| `course` | ordenador | `{ id }` (rumbo fijado) |
| `post` | bitácora | `{ id, n, year, title, first }` al abrir una entrada |
| `item` | kallax, librería, cine | `{ kind: 'juego'\|'libro'\|'manga'\|'pelicula'\|'serie', id, title }` |
| `screening` | cine | `{ id, title }` al empezar la proyección |
| `scan` | puente | `{ seed, name, type }` al escanear el planeta de proa |
| `land` | lanzadera, vuelo libre | `{ id, name, type, system, seed? }` |
| `landmark` | planetas-hobby | `{ planet, id, name }` |
| `museum` | vuelo libre | `{ id, name }` |
| `planet` | universo | `{ id, name, type, system, seed? }` al llegar |
| `jump` | universo, vuelo | `{ from, to }` |
| `quality` | capa unificada | `{ preset, calidad }` |
| `audio` | capa unificada | `{ muted }` |
| `recreativas:premio`, `recreativas:record` | recreativas | `{ color, total }` y `{ id, nombre, puntos, puesto }` |
| `achievement` | logros | `{ id, name, reward }` |
| `mission` | logros | `{ id, step, done }` |
| `equip` | logros | `{ slot: 'casco'\|'hud', id, palette }` (los temas de HUD reescriben las variables CSS) |
| `arcade` | recreativas | `{ game, score, record }` |
| `cat` / `crew` | tripulación | `{ room }` / `{ id, name }` |
| `modeready` | quien abre el modo (capa unificada en `M.modos.entrar`; nave en universo, vuelo y superficie) | `{ mode, id, instancia }` cuando la escena del modo ya existe; `instancia` trae al menos `scene`, `camera`, `renderer` si las tiene (vuelo libre: también `ship`). Para colgar cosas de un modo sin tocar su código (fenómenos, civilizaciones). |
| `phenomenon` | fenómenos | `{ type: 'asteroides'\|'cometa'\|'nebulosa'\|'pulsar'\|'erupcion'\|'tormenta'\|'chatarra', phase: 'start'\|'enter'\|'exit'\|'hit'\|'end', name }` |
| `reactor` | sala de máquinas | `{ evento, … }` con `evento`: `averia`, `reparada`, `nivel`, `scram`, `arranque`, `reactivado`, `turno` (`fase: 'fin'` trae `resultado.puntos` y `resultado.rango`), `anillo`, `demanda`, `mensaje`, `modo` |
| `sleep` | camarote | `{ phase: 'start'\|'dream'\|'wake', dream: id\|null }` (el capitán se acuesta, sueña y despierta; la capa baja el ambiente mientras duerme) |
| `lights` | capa unificada (`M.atenuar`) | `{ sala, factor }` |
| `destino` | capa unificada | `{ modo, id }` al embarcar con un enlace a un modo de extensión (`#sistema-…`, `#paseo`, `#superficie-…`); la extensión de ese modo lo abre |

Si necesitas otro evento, propónmelo y lo añado aquí antes de usarlo, para que todos lo vean con el mismo nombre.

**Nombres que usa la web desde fuera** y que por eso no cambian: `#go` (el botón EMBARCAR), `#fade` (la cortina), la clase `mk-negro` en `<html>` (negro en el acto) y `Malkevnia.preparada`. Con ellos entra a bordo sin enseñar el puente a quien ya ha elegido sala.

## 5. Modos a pantalla completa (universo, vuelo libre, superficies, los que vengan)

Lo más fácil es dejar que la capa lo haga todo:

```js
await M.modos.entrar('paseo', {
  ambiente: 'paseo',                       // M.audio.ambiente al entrar ('espacio', 'paseo', 'vuelo', 'superficie:<museo>')
  botones: [{ id: 'act', label: 'Agarrar', onPress() {} }],   // botones táctiles mientras dure (opcional)
  lienzo: true,                            // false si creas tu propio canvas dentro de `contenedor`
  async crear({ canvas, contenedor, salir, calidad, audio, THREE }) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: calidad !== 'baja' });
    // … tu escena y tu bucle (renderer.setAnimationLoop)
    return { start() {}, stop() { renderer.setAnimationLoop(null); }, dispose() { renderer.dispose(); renderer.forceContextLoss(); } };
  },
});   // se resuelve cuando el capitán vuelve a la nave (Esc, «⟵ Volver a la nave» o tu salir())
```

Tu `crear` empieza en cuanto la nave se está apagando, no cuando ya está en negro, y lo tuyo no se ve hasta que lo está. Si el capitán
se arrepiente mientras cargas, se llama a tu `stop()` y tu `dispose()` en cuanto `crear` termina.

La capa hace el fundido, para el render de la nave, suelta el ratón, cambia el audio, pone el botón y Esc,
emite `mode` (a través de la nave) y `modeready`, y al salir libera tu modo y devuelve al capitán a su sala.

Si lo haces a mano:

- Al entrar: fundido (`#fade`), emitir `mode` con el modo nuevo, la nave deja de renderizar y suelta controles, `M.audio.ambiente('espacio'|'vuelo'|'superficie')`, y `M.movil?.setButtons(...)` si el modo usa botones táctiles.
- Al salir: liberar renderer y contexto WebGL, emitir `mode` con `mode: 'nave'`, y la nave recupera bucle, audio de la sala y controles.
- Botón «⟵ Volver a la nave» arriba a la derecha y tecla Esc, siempre.
- Calidad: lee `M.calidad()` y respétala (`'baja'` = sin bloom ni antialias, pixel ratio ≤ 1).
- Rendimiento: si tu instancia expone `scene`, `camera`, `renderer` y `composer` (y `bloom`, si hay), la capa le aplica
  el modo rendimiento mientras dure (resolución dinámica y preset) y al volver lo devuelve a la nave. Si llevas tu
  propia resolución adaptativa, pon `rendimientoPropio: true` en la instancia.
- Enlace directo: los modos conocidos (`sistema`, `paseo`, `superficie`, `orbitas`, `recreativas`) se abren con
  `#<modo>` o `#<modo>-<id>`. La capa pone el rótulo en la pantalla de inicio y emite `destino` al embarcar.

## 6. Planetas: un solo catálogo

Hay tres sistemas con nombres que se pisan (universo-3d, vuelo-libre y planetas-hobby). `M.planetas` los enlaza: cada planeta tiene un id canónico, su id en el universo, su id en el vuelo libre y su museo de hobby. Úsalo para pasar de uno a otro (por ejemplo, aterrizar en un planeta del vuelo libre abre su museo).

## 7. Puntos de montaje previstos para los módulos que vienen

| Módulo | Dónde entra | Qué usa |
|---|---|---|
| tripulacion (NPCs) | extensión; los NPCs andan por `M.grid` (1 muro, 2 suelo, 3 ventana, 4 puerta; casilla `M.tile` = 1,5 m) | `M.scene`, `M.onFrame`, `M.addInteract` (puedes mover `x`/`z` del objeto cada frame), `room`; emite `cat`, `crew` |
| cuerpo-fps (manos y cuerpo) | extensión; cuelga de `M.camera` (si la cámara no está en la escena, `M.scene.add(M.camera)`) | `M.player` (`moving`, `bob`), eventos `use`, `item`, `mode` (ocultar fuera de la nave) |
| recreativas (máquinas jugables) | `M.registerModule('recreativa', …)` | texturas canvas, `M.suspend/resume` al jugar, `M.movil.setButtons` en móvil; emite `arcade` |
| logros | extensión; escucha el bus | eventos de la sección 4, `M.hud.toast`, `M.pausa.seccion`, tecla L; emite `achievement`, `mission`, `equip` |
| intro (apertura y carga) | la capa unificada usa su pantalla de carga si exporta `crearCarga()` (ver abajo); la cinemática se dispara con `start` | `M.suspend/resume` durante la cinemática |
| sala-maquinas (reactor interactivo) | `M.registerModule('maquinas', …)` | sustituye el reactor provisional; puede leer `M.calidad()` y el panel de rendimiento |
| orbitas (planetario del puente) | `M.registerModule('puente', …, { replace: false })` | la mesa holográfica del puente sigue abriendo el universo; el planetario va en su propio hueco |
| paseo-espacial (esclusa, casco exterior) | modo a pantalla completa `paseo` con `M.modos.entrar`; sala `esclusa` (x 43,5–52,5, z 15–22,5) con la compuerta exterior en (48, 22,5) mirando a +Z (`layout.hatches`) | `M.modos`, `M.audio.ambiente('paseo')`, modelo exterior `universo-3d/ship.js` (`createShip(THREE)`) |
| superficies (planetas a pie) | modo a pantalla completa `superficie`; se abre desde la lanzadera, el vuelo libre y el universo con el id canónico de `M.planetas` | `M.planetas.museo(id)`, `M.movil`, `M.audio.ambiente('superficie')` |
| fenomenos (clima espacial) | dentro de los modos de vuelo: escucha `modeready` y se cuelga de `detail.instancia` (`scene`, `camera`) | `M.calidad()`, `M.audio.bus('efectos')`; emite `phenomenon` |
| camarote (camarote del capitán) | `M.registerModule('camarote', …)`: sala `camarote` (x 43,5–52,5, z 1,5–9, puerta en z = 9, x = 48) | lo mismo que cualquier sala |
| iluminacion (GI, reflejos, materiales) | extensión que actúa sobre `M.scene` y `M.renderer` con niveles ligados a `M.calidad()` | `M.setRender`, `M.composer`, `M.bloom`, `M.materiales`, `M.luces`, `M.exterior`; escucha `quality`; nada de un segundo renderer |

Pantalla de carga reutilizable (para el hilo de intro): si tu módulo exporta
`crearCarga({ titulo }) → { paso(id, texto), estado(id, 'cargando'|'listo'|'error'), progreso(0..1), terminar() → Promise }`,
la capa unificada la usa en lugar de la suya.

## 8. Trampas ya pisadas

- **Shaders propios.** La iluminación mete los suyos (`uLuz`, `uOrigen`, `uSol`, `uPlano`…) en los materiales de la nave: pon un prefijo
  a los `uniform` que añadas con `onBeforeCompile`.
- **Luces.** No crees ni quites luces con la nave en marcha, ni cambies su `visible`: Three recompila todos los shaders. Baja la `intensity` a 0.
- **Un texto que cambia en cada fotograma** (`innerHTML`, `textContent`) recoloca la página: escribe solo si es distinto.
- **`userData` con texturas.** `Material.clone()` pasa `userData` por JSON, y una textura se serializa entera.
- **Escribir en la consola del ordenador** cuenta como modal (`M.modal`): las letras son suyas, no atajos.
- **Letras en un canvas.** Espera a `document.fonts.load('600 20px "Exo 2"')` antes de pintar, o saldrán con la letra del sistema.
- **El primer fotograma de un modo.** Pide los sombreadores de golpe (`renderer.compile`), con el destino en el que vas a pintar puesto antes
  (`setRenderTarget(composer.readBuffer)`), y no dibujes con ninguno hasta que todos digan `isReady()`: el primero que se usa para la página
  hasta que la tarjeta vacía la cola entera. Hazlo con el fundido delante, o deja que lo haga `M.ensayar`.
- **Windows (Direct3D) despliega los bucles cortos.** `for (int k = 0; k < 3; k++)` alrededor de una función larga la compila tres veces: un
  horno de texturas tardaba un minuto. Con `uniform int uCero;` sin darle valor y `for (int k = uCero; k < 3; k++)` no puede.
- **Medir la tarjeta gráfica engaña.** Si va sobrada baja de velocidad y tarda lo mismo haciendo menos. No elijas calidad por los ms: usa
  `M.calidad()`.
- **Memoria en el móvil.** Un dibujo hecho en un lienzo está dos veces, en el lienzo y en la tarjeta. Si no se va a repintar ni se lee después con
  `drawImage`, llama a `globalThis.MALKEVNIA_FIJA?.(textura)` cuando esté acabado, nunca antes: en un móvil se suelta el lienzo en cuanto se ha
  subido, y si aún estaba en blanco se queda en blanco.
- **Móvil.** No hay teclado: todo modo necesita salida y mandos en pantalla, y un aviso no puede medir más de una línea.
