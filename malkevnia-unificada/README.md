# La Malkevnia unificada

Una sola nave en primera persona que reúne todo lo que han hecho los distintos hilos: cada sala aloja un
módulo (bitácora, Kallax, biblioteca, cine, ordenador de a bordo…), el universo se abre desde la mesa
holográfica del puente, el vuelo libre desde el sillón del capitán y los museos de cada afición desde la
lanzadera. Todo comparte un Three.js, un bucle de render, un interruptor de sonido, un HUD y una pantalla
de carga.

- Build lista para servir: `/mnt/project-files/modulos/nave-unificada/` (entrada `index.html`).
- Fuente: rama `claude/project-thread-by5xvo` de `KevinCLL/Malkev-page`, carpeta `malkevnia-unificada/`, con copia en
  `/mnt/project-files/malkevnia-unificada/` (este README, `CONTRATO.md`, `construir.py`, `unificada/`, `datos/`, `qa/`, `humo/`).
- Contrato para los módulos: [`CONTRATO.md`](CONTRATO.md).

## Capas

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ index.html de la nave (nave-3d v4) · importmap three@0.160.0 (cdn.jsdelivr)  │
│   ├─ unificada/estilo.css ............ estilo común (insertado por la build) │
│   ├─ unificada/previo.js ............. antes de la nave: registro de audio,  │
│   │                                    filmoteca real, destino del enlace,   │
│   │                                    MALKEVNIA_EXTRA = ['unificada/capa.js']│
│   └─ script de la nave: escena, jugador, bucle (renderer.setAnimationLoop)   │
│        └─ integracion.js: monta los 12 sistemas (audio, mapa, controles      │
│           móviles, ordenador, bitácora, biblioteca, Kallax, cine, planeta    │
│           de proa, universo, lanzadera, vuelo libre) y luego los extras      │
│             └─ unificada/capa.js (recibe N, el contexto interno de la nave)  │
│                  ├─ amplía window.Malkevnia (bus, hud, pausa, audio,         │
│                  │   calidad, planetas, datos, i18n, modos, modal…)          │
│                  ├─ audio único, enlaces profundos, puente con la web        │
│                  ├─ universo → museos («Descender a …»)                      │
│                  └─ extensiones.js: módulos de otros hilos, en paralelo,     │
│                     cada uno en su try/catch y con su línea en la carga      │
└──────────────────────────────────────────────────────────────────────────────┘
```

La capa no modifica ningún fichero de la nave ni de los módulos: `construir.py` copia cada pieza tal cual
y solo añade, en `index.html`, la hoja de estilo y `previo.js` justo después del importmap. Así la nave y
cada módulo siguen evolucionando en su hilo y la versión unificada se rehace con un comando.

## Ficheros de `unificada/`

| fichero | qué hace |
|---|---|
| `previo.js` | Se carga antes que la nave. Instala el registro de `AudioContext`, pasa la filmoteca real (`datos/filmoteca.js`) a `MALKEVNIA_DATA.films`, registra `capa.js` en `MALKEVNIA_EXTRA` y lee el destino del enlace. |
| `capa.js` | La capa en sí: API pública ampliada, HUD, pausa, carga, audio, calidad, modos a pantalla completa (`M.modos.entrar`), enlaces, puente con la web y cargador de extensiones. Con la nave v4 no imita eventos: la nave ya emite todos los del contrato. |
| `audio.js` | Un solo interruptor de sonido para todo: el botón «Sonido» de la nave suspende o reanuda cada `AudioContext` de la página (universo, vuelo, cine…). Añade a audio-nave los ambientes `espacio`, `paseo`, `vuelo` y `sup-<museo>`, y vuelve al ambiente de la sala al regresar a la nave. |
| `hud.js` | Avisos (`M.hud.toast`), píldoras de estado, sección propia en la pausa (`M.pausa.seccion`), la barra de carga con la lista de sistemas y, en pantallas táctiles, los botones de plano y pausa (sin teclado no hay M ni Esc). |
| `enlaces.js` | Enlaces profundos (`#sala=`, `#modo=universo&planeta=`, `#modo=vuelo`, `#museo=`, `#plano`) y puente `postMessage` con la web cuando la nave va en un iframe del mismo origen. |
| `planetas.js` | Catálogo único de planetas: enlaza los ids del universo, del vuelo libre y de los museos de aficiones. |
| `universo-extra.js` | En el universo emite `planet` y `jump` y pone en la ficha del planeta el botón «Descender a …», que lleva a su museo. |
| `extensiones.js` | Lista de módulos de otros hilos que se montan encima (civilizaciones, cartografía estelar, biblioteca, tripulación y los que vienen). `construir.py` sigue los `import` de cada uno: si falta algún fichero (módulo a medio subir), la build lo deja fuera y lo apunta en `version.json` (`omitidas`). |
| `preparar.js` | Mientras se lee la pantalla de inicio compila los shaders de todas las salas y sube sus texturas, para que ninguna dé un tirón la primera vez que se entra. No bloquea: EMBARCAR funciona siempre. |
| `visibilidad.js` | No dibuja lo que queda detrás de una puerta cerrada (en el pasillo, de unas 350 piezas por fotograma a unas 100). Usa `layers`, así que no pisa el `visible` de nadie ni cambia el número de luces. |
| `estilo.css` | Tokens y componentes comunes (púrpura, calma, sci-fi) para que todos los paneles se vean de la misma familia. |

La nave se vive en solitario y en la pantalla: Malkev descartó el multijugador y la realidad virtual el 24 de diciembre
de 2026, así que no viajan en la build ni tienen interruptor.

## Construir y publicar

```sh
python3 construir.py              # monta dist/ desde /mnt/project-files (nave-3d, universo-3d, modulos/*)
python3 construir.py --publicar   # y además la copia a modulos/nave-unificada/ y la fuente a malkevnia-unificada/
python3 construir.py --artefacto artefacto/   # y además la copia preparada para publicarla como Artifact
cd dist && python3 -m http.server 8810   # probar en http://localhost:8810/
```

La build trae solo lo que se ejecuta (sin demos, capturas ni generadores) y escribe `version.json` con la
huella de la nave y la fecha de cada módulo. Pesa unos 39 MB, casi todo pósters y fotogramas de la
filmoteca y portadas de los libros, que se cargan perezosamente al acercarse.

## Dentro de la web (malkevnia.com/nave)

- Copiar la carpeta `modulos/nave-unificada/` tal cual a `web/public/nave/` (todas las rutas son relativas; entrada `index.html`).
- Servirla en un `<iframe src="/nave/" allow="fullscreen; autoplay">` del mismo origen o como página propia.
- Desde el mismo origen, la nave avisa al padre con `postMessage({ fuente: 'malkevnia', evento, detalle })` (`room`, `mode`, `loaded`, `start`, `achievement`) y acepta `{ fuente: 'malkevnia-web', orden: 'sala', id }` para llevar al capitán a una sala. En la pausa aparece «Volver a malkevnia.com».
- Con `?api=/api/v1` (o automáticamente dentro de la web) `M.datos.get()` lee del catálogo en PostgreSQL; sin API usa los datos embebidos.

## Añadir un módulo

1. Escribe `modulos/<nombre>/montaje.js` con `export default async function montar(M) { … }` siguiendo `CONTRATO.md`.
2. Añade su línea a `unificada/extensiones.js` (las de los módulos previstos ya están).
3. `python3 construir.py --publicar`.

Si el módulo trae su propia escena a pantalla completa, usa `M.modos.entrar(id, { crear, ambiente, botones })`:
la capa hace el fundido, para la nave, cambia el audio, pone «⟵ Volver a la nave» y Esc, y lo deja todo como
estaba al salir.

## Pruebas

- `node humo/humo.cjs http://localhost:8810/index.html`: carga, sistemas en línea, eventos, recorrido por todas las salas, universo ida y vuelta, contextos WebGL.
- `node humo/visita.cjs http://localhost:8810/index.html --preset alto`: visita guiada con capturas de cada sala a la calidad que se pida. Avanza los fotogramas a mano, así que en una máquina sin GPU las capturas salen con la calidad de un equipo real. Con `--guion humo/guiones/<x>.cjs` comprueba una interacción concreta (descenso a un museo, tripulación, móvil).
- `node qa/qa.mjs http://localhost:8810/index.html`: QA completa en escritorio y en móvil (Pixel 7, iPhone 14), con capturas y un informe.

Se prueban con Chromium sin GPU (SwiftShader), así que los tiempos y los FPS son peores que en un equipo real.
