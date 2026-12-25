# Sala de máquinas de La Malkevnia · contrato interno entre piezas

`sm/` es la carpeta del módulo. Las pruebas levantan su propio servidor (`pruebas/servidor.mjs`).

Dos reglas que llegaron después:

- **Uniformes con prefijo `smq`** (`smqLuz`, `smqOrigen`…). La iluminación de la nave añade los suyos (`uLuz`, `uOrigen`…) a los
  mismos materiales, y con nombres iguales el sombreador no compila. Todo material con `onBeforeCompile` lleva además su `customProgramCacheKey`.
- **`detalle.js`** reduce los triángulos de las piezas densas según la distancia. Actúa solo sobre mallas opacas con `MeshStandardMaterial`
  y 1.500 índices o más, y añade rangos de índices a la misma geometría: no cambies `drawRange` en esas mallas.

## Qué estamos construyendo

La sala de máquinas interactiva de **La Malkevnia**, la nave 3D en primera persona de la web personal de Malkev
(Three.js r160, un único renderer y bucle de la nave). Estética: **sci-fi tranquilo, solo en nuestra nave cruzando el espacio, tonos púrpura**.
Nada agresivo tipo cyberpunk: brillos suaves, alarmas amables, materiales cuidados. Texto de interfaz en **español con tildes**.

La sala: reactor de fusión en el centro con plasma y refrigerante simulados en GPU, tuberías, manómetros, válvulas,
paneles holográficos, averías aleatorias (sobrecalentamiento, fuga de refrigerante, contención desalineada) y un minijuego
de mantener estable el reactor con la tecla E. La simulación, la colocación, la interacción y la integración las hace el hilo
principal (`simulacion.js`, `sala-maquinas.js`). Cada pieza visual o sonora la hace un trabajador en su propio fichero.

## Reglas para todas las piezas

1. **ES module** en `sm/<pieza>.js`. Importa solo `three` (`import * as THREE from 'three'`, r160 por import map),
   `three/addons/...` si hace falta (p. ej. `utils/BufferGeometryUtils.js`, `geometries/RoundedBoxGeometry.js`) y `./comun.js`.
   **Nunca** importes ficheros de otros trabajadores. `comun.js` y `pruebas/banco.js` son de solo lectura: si necesitas un helper, ponlo en tu fichero.
2. Prohibido dentro de la pieza: crear renderer, `requestAnimationFrame`, luces (salvo donde se diga), tocar `scene.environment`,
   `scene.fog` o `scene.background`, escuchar eventos globales del DOM. El DOM solo para crear `<canvas>` de texturas.
3. Cada fábrica devuelve un objeto con `group` (THREE.Group con el origen que se indique), `update(dt, t, params)` si se anima
   (dt en segundos, ≤ 0,05; t en segundos) y `dispose()` que libera geometrías, materiales y texturas (usa `liberar()` de comun.js).
   **Sin reservas de memoria por frame** (reutiliza vectores) y **sin leer píxeles** de canvas o GPU.
4. Unidades: metros. Y arriba. Suelo y = 0, techo y = 3,0 m. Los objetos miran a +Z salvo que se diga otra cosa.
5. Opciones comunes: `calidad` (`'alta'` por defecto, `'media'`, `'baja'`; ver `nivelCalidad/porCalidad` en comun.js) y
   `entorno` (si la pieza refleja la sala): pásalo a `opaco()` o `transparente()`, de acabados.js, con `reflejo` de 0,5 a 1. En pruebas, `banco.entorno`.
6. **Bloom de la nave**: UnrealBloom (fuerza 0,55, radio 0,5, umbral 0,82) y tono ACES (exposición 1,05).
   Lo que deba brillar: material con `toneMapped: false` y color multiplicado por 1,2–3 (helper `glow()` de comun.js).
   Superficies grandes por debajo del umbral, para no lavar la imagen.
7. Paleta: `PALETA` de comun.js (violeta 0x9b7bff, lavanda 0xb59bff, magenta 0xff6ad5, plasma 0xffd6ff, cian 0x7fd6ff,
   turquesa 0x6affc8, ámbar 0xffc27a de aviso, crítico 0xff5c8a rosa rojizo, nunca rojo puro). Metal violáceo 0x3b3260, oscuro 0x18122b.
8. Rendimiento: InstancedMesh o geometrías fusionadas para piezas repetidas (tornillos, botones, bobinas…), ≤ 25 llamadas de dibujo por
   instancia de fábrica salvo que se diga otra cosa. Shaders baratos en `'baja'`. Bucles GLSL con cota fija
   (`for (int i = 0; i < 64; i++) { if (i >= uPasos) break; … }`). Deben compilar en SwiftShader y en móviles (WebGL2).
9. Partículas: en GPU (`THREE.Points` con ShaderMaterial que calcula la posición con `uTime` y atributos por partícula).
   Marca `points.userData.rendimiento = { particulas: true }` (el modo rendimiento de la nave ajusta su `drawRange`). Ponles una
   `boundingSphere` correcta en vez de desactivar el frustum culling. Con intensidad 0, `visible = false` (coste cero).
10. Texto en canvas: fuentes `Orbitron` (títulos), `JetBrains Mono` (datos), `Exo 2` (texto), con respaldo `system-ui`/`monospace`.
    La página anfitriona ya las carga. Español con tildes.

## Probar

- Plantilla: `sm/pruebas/_plantilla.html` (import map local a `../node_modules/three/...`, fuentes y banco). Cópiala a `sm/pruebas/<pieza>.html`.
- Banco: `sm/pruebas/banco.js` → `crearBanco({ camara, objetivo })` con el mismo render que la nave, sala de 9 × 9 × 3 m,
  cámara orbital, `deslizador(nombre, min, max, valor, fn)`, `boton(nombre, fn)`, `alFrame((t, dt) => …)`, `entorno` y `window.banco`
  (`banco.set(nombre, v)`, `banco.pulsar(nombre)`, `banco.camara([x,y,z],[tx,ty,tz])`, `banco.fijarTiempo(t)`, `banco.ocultarPanel()`, `banco.info()`).
- Captura: `node sm/herramientas/captura.mjs <url> <salida.png> --w 960 --h 540 --espera 4000 --eval "js opcional"` (ejecútalo desde `sm/`).
  Imprime errores de consola y de shader. SwiftShader es lento (unos 10 fps con bloom): no subas mucho la resolución.
- **Mira tus capturas con la herramienta Read** y repite hasta que se vea de verdad bien, desde varias distancias (de cerca a 1 m y desde 4–6 m,
  a la altura de los ojos, 1,65 m) y en varios estados. Guarda las buenas en `sm/pruebas/capturas/<pieza>-*.png`.

## Entrega de cada trabajador

El fichero de la pieza, su página de prueba, 2–5 capturas buenas y un informe final corto: API real (si cambiaste algo respecto a
este contrato, dilo), decisiones, coste aproximado (llamadas de dibujo, pasos de shader) y limitaciones conocidas.

---

## Pieza A · `reactor.js` (núcleo del reactor)

`crearReactor({ calidad, entorno, radioPozo = 1.6, profundidadPozo = 4.5 }) → reactor`. Origen: suelo, en el eje del reactor.
Ocupa del suelo (y = 0) al techo (y = 3). Huella total ≈ círculo de radio 1,9 m (barandilla incluida).

- **Pozo en el suelo**: abertura de radio 1,6 m. Disco a y = 0,003 (polygonOffset) cuyo fragment shader simula la profundidad
  (interior mapping: intersección rayo-cilindro con la posición de la cámara en espacio de objeto): paredes del pozo con juntas de
  paneles y anillos de luz que bajan, la columna del reactor que sigue hacia abajo, fondo que brilla con el color del plasma,
  oscureciendo con la profundidad. Debe ser coherente desde cualquier punto de vista. Brocal metálico r 1,6–1,7 con franjas de aviso
  suaves (ámbar y oscuro). **Barandilla circular** a r = 1,85 m (postes cada ~30°, pasamanos a 0,55 y 1,05 m, el de arriba con una tira luminosa tenue).
- **Collarín inferior** y 0–0,5 (r ≈ 1,0): base maciza mecanizada, tornillos. **Collarín superior** y 2,5–3,0 (r ≈ 1,0) que se une al techo.
- **Vasija de contención** y 0,5–2,5, radio 0,6: vidrio con borde de Fresnel (shader propio, transparente, depthWrite false) y 6 montantes verticales.
- **Plasma** dentro de la vasija: ShaderMaterial con raymarching volumétrico (entrada/salida rayo-cilindro en espacio de objeto), mezcla aditiva,
  toneMapped false. Remolinos de fbm en coordenadas cilíndricas (torsión con el tiempo y la altura), columna central brillante, filamentos.
  Color con `rampaPlasma(temperatura)` (GLSL en comun.js), intensidad ∝ densidad. Contención baja → el plasma se expande hasta el vidrio, más
  turbulencia, filamentos que tocan la pared y manchas calientes en el vidrio. Pasos según calidad: 48 / 28 / 14 (alta/media/baja).
- **3 anillos magnéticos** a y = 0,95 / 1,5 / 2,05: radio mayor 0,92, devanados de bobina (instanciados), carcasa y una marca luminosa
  («muesca») en cada anillo que gira con su `fase`. Desalineación: el anillo se inclina y bambolea (amplitud ∝ desalineacion) y su franja emisiva
  pasa de cian (alineado) a ámbar y a rosa crítico. `fijado` true → destello breve al realinearse.
- **Arcos eléctricos** entre anillos y vasija cuando `inestabilidad > 0,3` (líneas con quiebros regeneradas a ~20 Hz o cinta en shader) y chispas.
- **Conexiones** (posiciones y direcciones locales, para que el hilo principal enrute tuberías): `reactor.conexiones = {
  refrigerante: [{ pos, dir }, { pos, dir }]` (entrada y salida: dos boquillas en el collarín inferior hacia el lado −Z, a ±25° de −Z, y ≈ 0,25),
  `combustible: { pos, dir }` (boquilla hacia +Z en el collarín inferior), `conductos: [{ pos, dir }, { pos, dir }]` (salidas de plasma en el collarín
  superior, y ≈ 2,75, hacia (−1,0,−1) y (−1,0,+1) normalizados) }`. Pon bridas visibles en cada boquilla.
- Deja libre el hueco y 2,55–2,95 a r ≈ 1,15: ahí flotará una banda holográfica de estado (la hace otra pieza).
- `reactor.update(dt, t, v)` con `v = { densidad, temperatura, contencion, inestabilidad, scram, alerta, anillos: [{ fase, desalineacion, fijado } ×3], flujoRefrigerante }`
  (todo 0..1 salvo `fase` en radianes). `scram` 1 = reactor apagado: sin plasma, anillos quietos y apagados, solo luces de emergencia tenues.
  `alerta` 0..1 hace latir en ámbar/rosa las tiras de los collarines.
- `reactor.luz` → `{ color: THREE.Color, intensidad }` recomendada cada frame para la ÚNICA PointLight que pone el anfitrión en (0, 1,5, 0).
- `reactor.pickables` → mallas para raycast (vasija y anillos). `reactor.anillos` → los 3 Object3D de los anillos. `reactor.setCalidad(c)`. `reactor.dispose()`.

## Pieza B · `fluidos.js` (refrigerante, energía y partículas)

- `crearTuberia(puntos, { radio = 0.08, radioCurva = 0.25, material = 'metal' | 'oscuro', bridas = true, entorno, calidad }) → { group, longitud, dispose }`:
  tubería opaca por una polilínea (`puntos`: Vector3 locales) con esquinas redondeadas (empalmes de radio `radioCurva`) y bridas instanciadas en
  los extremos y cada ~1,5 m.
- `crearTuberiaFlujo(puntos, { radio = 0.07, radioCurva = 0.25, bridas = true, entorno, calidad }) → { group, longitud, update(dt, t, { caudal, nivel, temperatura, turbulencia }), dispose }`:
  tubo de vidrio con refrigerante animado: vidrio exterior (Fresnel) + líquido interior con shader de flujo por longitud de arco (vetas,
  burbujas, bandas de cáusticas, brillo cian/turquesa suave). Velocidad ∝ `caudal` (0 = quieto). `nivel` < 1 → llenado parcial (bolsas de gas
  arriba del tubo, menisco). `temperatura` 0..1 tiñe de cian (frío) → lavanda → ámbar caliente. `turbulencia` (cavitación cuando la bomba se atasca)
  → burbujas nerviosas.
- `crearConductoEnergia(puntos, { radio = 0.11, radioCurva = 0.3, entorno, calidad }) → { group, update(dt, t, { potencia, temperatura, scram, inestabilidad }), dispose }`:
  conducto blindado (metal oscuro segmentado) con una ranura luminosa a lo largo por la que viajan pulsos de energía (velocidad y brillo ∝ potencia,
  color con `rampaPlasma(temperatura)`); `inestabilidad` → pulsos irregulares y parpadeo; `scram` 1 → apagado.
- `crearDeposito({ radio = 0.5, altura = 2.3, entorno, calidad }) → { group, conexiones: { inferior: { pos, dir }, superior: { pos, dir } }, update(dt, t, { nivel, caudal, temperatura, agitacion }), dispose }`:
  depósito vertical de vidrio (origen en el suelo, centro): base y tapa metálicas con tornillos, cilindro de vidrio, líquido con nivel, superficie
  con olas suaves, burbujas que suben (GPU) y regleta de nivel con marcas.
- `crearFuga({ calidad }) → { group, setOrigen(pos, dir), update(dt, t, { intensidad }), dispose }`: chorro a presión de gotas cian (partículas
  GPU balísticas con gravedad que salpican al llegar a y = 0), nube de vapor (sprites suaves aditivos que crecen y suben, blanco lavanda) y charco
  en el suelo (calco con brillo que crece mientras hay fuga y se evapora despacio después). Intensidad 0 → invisible y sin coste.
- `crearChorroVapor({ calidad }) → { group, setOrigen(pos, dir), update(dt, t, { intensidad }), dispose }`: penacho de la válvula de alivio (chorro fuerte y nube).
- `crearChispas({ calidad }) → { group, emitir(pos, cantidad = 40, { color = PALETA.ambar, velocidad = 2.5 }), update(dt, t), dispose }`:
  ráfagas de chispas (soldadura, cortocircuitos) balísticas con gravedad, un rebote en el suelo y desvanecido. Búfer circular en GPU
  (al emitir se escriben unos pocos atributos y se sube solo ese tramo).

## Pieza C · `paneles.js` (hologramas, manómetros, volantes, rótulos y dibujo de UI)

- `crearHolo({ ancho, alto, pxPorMetro = 420, color = PALETA.cian, cilindro = null /* { radio, arco } */, marco = true, emisor = true }) →
  { group, mesh, canvas, ctx, w, h, redibujar(fn /* (ctx, w, h) */), update(dt, t, { alerta = 0, encendido = 1, desplazamiento = 0 }), dispose }`:
  holograma: shader aditivo con líneas de barrido que se desplazan, grano suave, bordes que se desvanecen y parpadeo leve. `alerta` desplaza el tono
  hacia ámbar/rosa y aumenta el parpadeo; `encendido` 0..1 anima el apagado/encendido (se pliega en una línea o se desvanece con fallos);
  `desplazamiento` desplaza la textura en horizontal (para la banda que gira alrededor del reactor). Con `cilindro`, el panel es una sección de cilindro
  (radio y arco en radianes; arco 2π = banda completa) que mira hacia fuera. **El texto debe leerse nítido** (mipmaps, anisotropía, sin desenfoque).
  `emisor`: pequeña base proyectora con cono de luz tenue. Origen: centro del panel (o eje del cilindro a la altura del centro).
- `crearManometro({ radio = 0.1, titulo, unidad, min = 0, max = 100, zonas = [{ desde, hasta, color }], decimales = 0, entorno }) → { group, set(valor, temblor = 0), update(dt, t), dispose }`:
  esfera oscura violeta con marcas y números luminosos lavanda, arcos de zonas de color, título y unidad en español; aguja con muelle amortiguado
  hacia el valor y temblor ∝ `temblor`; cristal con reflejo; bisel metálico; retroiluminación suave. Origen en el centro, mira a +Z. Cachea texturas por configuración.
- `crearVolante({ radio = 0.2, color = PALETA.cian, entorno }) → { group, setGiro(rad), setResaltado(0..1), dispose }`: volante de válvula (aro con
  relieves de agarre, 5 radios, cubo con tapa de color). Origen en el cubo, eje +Z (gira sobre Z). Resaltado = pulso emisivo del aro (cuando el jugador lo mira).
- `crearPalanca({ largo = 0.35, color, entorno }) → { group, set(0..1), setResaltado(0..1), dispose }`: palanca sobre placa (rearme de bomba, disyuntores); gira sobre X de arriba (0) a abajo (1).
- `crearIndicador({ radio = 0.025 }) → { group, set(estado /* 'ok'|'aviso'|'critico'|'apagado' o color hex */, parpadeo = 0), update(dt, t), dispose }`: piloto luminoso con rejilla.
- `crearRotulo(texto, { ancho = 0.6, alto = 0.15, tipo = 'placa' | 'aviso' | 'plantilla' | 'flecha', color, icono = null /* 'rayo'|'gota'|'plasma'|'calor'|'flecha' */ }) → Mesh`:
  plano que mira a +Z: placa grabada, aviso con icono, texto de plantilla (estarcido, fondo transparente) o flecha de sentido de flujo.
- `ui` (objeto exportado) con helpers de dibujo 2D para los hologramas, todos con el mismo estilo: `fondo(ctx, w, h, color)`,
  `cabecera(ctx, x, y, w, titulo, sub, color)`, `texto(ctx, s, x, y, { tam, color, peso, fuente: 'display'|'mono'|'cuerpo', alinear, base, max })`,
  `barra(ctx, x, y, w, h, valor, { color, zonas, etiqueta, valorTexto, objetivo })` (con marca de objetivo opcional), `barraVertical(...)`,
  `grafica(ctx, x, y, w, h, series /* [{ datos, color, relleno }] valores 0..1 */, { rejilla = true, etiquetas })`, `anillo(ctx, cx, cy, r, valor, { color, grosor, fondo })`,
  `dial(ctx, cx, cy, r, fase, ventana /* [a0, a1] rad */, { color, aguja })` (minijuego de alineación: pista circular, ventana objetivo y aguja),
  `alerta(ctx, x, y, w, texto, tipo /* 'info'|'aviso'|'critico'|'ok' */)`, `icono(ctx, nombre, x, y, tam, color)`.
  Texto nítido: coordenadas enteras, tamaños ≥ 16 px a 420 px/m.

## Pieza D · `maquinaria.js` (equipos y atrezo)

Cada fábrica: `{ group, update?(dt, t, params), dispose, colision: [x0, z0, x1, z1] /* huella local en XZ */, conexiones? }`. Origen en el suelo; frente a +Z.

- `crearBomba({ entorno, calidad })`: bomba de refrigerante ≈ 1,1 × 1,0 × 0,9 m: motor cilíndrico, voluta con ventana redonda que deja ver un rodete
  brillante girando, bridas de entrada (lateral) y salida (arriba) → `conexiones.entrada/salida { pos, dir }`, piloto de estado, vibración si está
  atascada y `puntoRearme` (Vector3 local donde el hilo principal pondrá una palanca). `update(dt, t, { rpm, atascada, alerta })`.
- `crearIntercambiador({ largo = 3.2, radio = 0.42, entorno })`: intercambiador de calor horizontal sobre cunas, carcasa con aletas, ranuras por las que se
  ven bandas de calor (cian → ámbar con la temperatura), `conexiones.entrada/salida` en los extremos. `update(dt, t, { temperatura, caudal })`.
- `crearEsferaCombustible({ radio = 0.55, entorno })`: depósito esférico de deuterio sobre 4 patas, blanco violáceo escarchado, con banda y rótulo «D₂»,
  `conexiones.salida`. `update(dt, t, { nivel, presion })`.
- `crearBancoCondensadores({ ancho = 1.6, alto = 2.2, fondo = 0.6, entorno })`: armario de generadores de campo contra una pared (espalda en z = −fondo/2):
  puertas de vidrio con bobinas cilíndricas que brillan y barras de carga. `update(dt, t, { carga, inestabilidad })` → arcos y parpadeo dentro si es inestable.
- `crearTobera({ radio = 1.0, entorno })`: tobera de popa montada en el mamparo (la pared queda detrás, en z = 0; sobresale ~0,35 m hacia +Z): aro grueso con
  tornillos y marcas, turbina con álabes que giran ∝ potencia y resplandor profundo azul violáceo detrás. `update(dt, t, { potencia, scram })`.
- `crearConsola({ ancho = 4.4, fondo = 1.0, entorno })`: pupitre de control principal. **Franja trasera plana** de al menos 0,55 m de fondo con la tapa a
  y = 1,05 (un gato de la tripulación duerme encima: déjala despejada en el centro, como placa térmica con rejilla) y **superficie delantera inclinada**
  de y ≈ 1,0 a 0,85 en el borde con botones instanciados que parpadean, deslizadores y huecos de pantalla. Expone
  `ranuras: [{ pos, quat, ancho, alto }]` (pantallas que pondrá el hilo principal), `camaGato: Vector3` (centro de la placa térmica, en la tapa) y
  `colision`. `update(dt, t, { alerta, actividad })`. Para pupitres pequeños: `crearConsola({ ancho: 1.2, fondo: 0.7, plana: false })` (sin franja plana).
- `crearSoporteValvula({ radio = 0.08, entorno })`: cuerpo de válvula de compuerta para insertar en una tubería que va por el eje X local; el vástago sale hacia +Z
  y expone `ejeVolante` (Object3D donde el hilo principal colgará el volante, mirando a +Z). Origen en el centro del cuerpo (no en el suelo).
- `crearBandejaCables(puntos, { ancho = 0.3 })`: bandeja por una polilínea (techo o paredes) con mazos de cables violeta y negro y algún cable de datos con pulsos luminosos.
- `crearArmario({ ancho = 0.8, alto = 2.0, fondo = 0.5, tipo = 'electrico' | 'herramientas' | 'repuestos' })`: armarios y taquillas para vestir la sala, con detalles y pilotos.
- `crearRejilla({ ancho, largo })`: placa de rejilla del suelo (alpha test o normal map) a y = 0,004, con luz tenue debajo.

## Pieza E · `audio.js` (efectos de sonido procedurales)

`crearSonidos({ contexto = null, destino = null, volumen = 0.8 })`. En la nave se le pasa el AudioContext compartido y el bus de efectos; si no,
crea el suyo **perezosamente** en `activar()` (que se llama desde un gesto del usuario). Todo sintetizado con Web Audio (osciladores, búferes de ruido,
filtros, envolventes), sin muestras ni ficheros. Sonido **cálido y suave**, nada estridente: es una nave tranquila. Compresor/limitador a la salida.

- `activar() → Promise`, `silenciar(bool)`, `volumen(v)`, `suspender()`, `reanudar()`, `estado()`, `dispose()` (desconecta todo; cierra el contexto solo si es suyo).
- `disparar(nombre, { x, y, z, intensidad = 1, … })` sonidos sueltos: `valvula-agarrar`, `valvula-giro` (trinquete; se llama repetidamente al girar, con `velocidad`),
  `valvula-soltar`, `sellado-paso` (chispazo de soldadura y chisporroteo), `sellado-ok`, `anillo-fijado` (campanada resonante, tono según `indice` 0..2),
  `anillo-fallo` (zumbido disonante suave), `bomba-rearme` (golpe de palanca y motor que arranca), `aviso` (dos tonos amables), `critico` (tres notas
  descendentes, más insistente pero suave), `averia` (aviso suave con chasquido de presión), `scram` (golpe grave, motores que se paran, apagado),
  `arranque` (zumbido que sube e ignición brillante), `turno-inicio`, `turno-fin` (con `exito: bool`), `demanda` (bip-bip del puente), `boton`, `chispa`.
- `bucle(nombre, nivel /* 0..1 */, { x, y, z, … })` bucles continuos (se crean al primer uso; nivel 0 → en silencio y sin gastar CPU si se puede):
  `fuga` (siseo a presión), `alivio` (rugido de vapor), `plasma` (chisporroteo y zumbido según `inestabilidad`), `bomba` (silbido con tono ∝ `rpm`),
  `arcos` (zumbido eléctrico), `alarma` (campanilla suave que se repite mientras hay estado crítico, nunca una sirena), `reactor` (zumbido grave del plasma con tono
  y brillo según `potencia` y `temperatura`; complementa la capa `motores` del módulo audio-nave, sin taparla).
- `oyente({ x, y, z, yaw })` cada frame: los sonidos con posición se atenúan con la distancia (referencia 1,5 m, casi nada a 12 m) y se panoramizan con
  `StereoPannerNode` según el ángulo relativo (yaw = 0 mira a −Z; adelante = (−sin yaw, 0, −cos yaw)). No uses PannerNode ni el `listener` global.
- Prueba: `pruebas/audio.html` con botones y deslizadores. Como no puedes oírlo, verifica con `OfflineAudioContext` dentro de Playwright: renderiza cada sonido,
  mide pico y RMS (pico ≤ 0,9, sin NaN, duración razonable) y pon la tabla en el informe. Exporta además cada sonido a WAV en `sm/pruebas/audio/` para que
  Malkev pueda escucharlos.

---
## Añadidos (valen para todas las piezas)

- **Guarda pronto y a menudo.** La máquina puede reiniciarse: escribe una primera versión que funcione en cuanto puedas y mejórala en el mismo fichero.
- **Máquina compartida** (4 núcleos, cinco piezas a la vez): una sola captura a la vez por trabajador, nada de procesos en segundo plano, y no repitas capturas que no vayas a mirar.
- **Orden de transparencias** (`renderOrder`, todos con `depthWrite: false`): 1 líquido dentro de tubos y depósitos · 2 plasma y energía aditiva · 3 vidrio (Fresnel) · 5 partículas y vapor · 6 hologramas. Los calcos de suelo, 0 con `polygonOffset`.
- **Presupuesto de dibujo** (llamadas por instancia): manómetro ≤ 3, volante ≤ 2, palanca ≤ 3, piloto 1, rótulo 1, holograma ≤ 3, tubería opaca ≤ 2, tubería de flujo ≤ 3, conducto ≤ 3, depósito ≤ 7, fuga ≤ 3, bomba ≤ 9, intercambiador ≤ 6, esfera ≤ 5, condensadores ≤ 8, tobera ≤ 7, consola ≤ 9, armario ≤ 4, reactor ≤ 28.
  Agrupa por material con `BufferGeometryUtils.mergeGeometries` (mismos atributos en todas las piezas) y usa colores por vértice antes que un material por color.
- **Nada de `visible` en luces ni luces nuevas**: cambiar el número de luces recompila todos los materiales de la nave.
- El código va a producción tal cual: comentarios breves en español, sin restos de depuración ni `console.log`.
- Los decimales que se vean en pantalla llevan coma (6,8 MK).
