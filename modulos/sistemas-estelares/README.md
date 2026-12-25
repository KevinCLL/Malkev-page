# Sistemas estelares · La Malkevnia

Sistemas estelares procedurales a partir de una semilla: la misma semilla da siempre el mismo sistema, con sus estrellas, órbitas, planetas, lunas, cinturones, cometas, zonas de gravedad, anomalías y civilizaciones. Se ve en Three.js con shaders propios: agujeros negros con la luz trazada rayo a rayo, agujeros de gusano por los que se ve (y se puede cruzar) a otro sistema, nebulosas con volumen, cometas, asteroides en 3D y ocho cielos distintos.

Todo depende de `three@0.160.0` por import map (el mismo que la nave) y del módulo hermano `../planetas-procedurales/planetas.js` para los cuerpos de los planetas.

| Fichero | Qué es |
|---|---|
| `generador.js` | Datos puros, sin GPU: `systemSpec(seed)`, catálogo `STAR_CLASSES`, `ENTORNOS`, `keplerPosition`, `escalaEscena`, `lagrangeOfPair`. Unos 1-2 ms por sistema. |
| `sistemas-estelares.js` | Escena: `buildSystem(seedOrSpec, opts)`. Reexporta el generador (`generateSystem`), la lente y `createBackdrop`. |
| `estrellas.js` | Cuerpos estelares (`createStar`) y la lente de pantalla de las estrellas compactas (`LensingShader`, `lensUniformsFrom`). |
| `curvatura.js` | `crearAgujeroNegro` (Schwarzschild trazado por píxel, disco con Doppler) y `crearAgujeroDeGusano` (métrica de Ellis). Doblan lo que haya pintado detrás. Opciones para que no se vea el truco: `cielo` (el cubo de `createBackdrop`, para lo que cae fuera de pantalla), `nebulosa: true` si el agujero está dentro de una nube (el cubo no la tiene) y `delante`, la lista viva `[{ position, radio }]` de planetas y lunas: los que están más cerca que el agujero no salen repetidos en la lente. `buildSystem` las pasa solo. |
| `nebulosa.js` | `crearNebulosa({ tipo: 'planetaria' \| 'wolf-rayet' \| 'remanente', radio })`: gas con volumen, a media resolución. |
| `cielo.js` | `createBackdrop(spec)`: el fondo, horneado una vez en un cubo HDR. |
| `cometas.js`, `rocas.js` | Cometa con sus dos colas; asteroides en 3D cerca de la cámara. |
| `resplandor.js` | `Resplandor`: bloom propio, más barato que `UnrealBloomPass` y sin halos cuadrados. `materiales` da los suyos, para compilarlos antes de pintar. |
| `seguro.js` | Cuentas de sombreador que no dan píxeles imposibles: `elev` y `cuad` en vez de `pow`, y `limpio` para un color. Un solo píxel NaN se convierte en un cuadrado negro al pasar por el resplandor o por la lente de un agujero negro. |
| `visor.js` | Visor a pantalla completa con su interfaz: `crearVisor(opts)`. |
| `destinos.js` | Los 20 sistemas de la hoja «Destinos», con su miniatura dentro. Se carga al abrirla. Los nombres de los títulos los pone el generador (`{}` es el sistema y `{AB-c}`, uno de sus mundos), así que siguen a los nombres del canon sin tocar nada. |
| `montaje.js` | Extensión para la nave unificada (ver CONTRATO.md): modo `sistema`, consola del puente, enlaces y orden del ordenador. |
| `index.html` | Página suelta. Semilla en el hash: `index.html#malkevnia`; sin hash abre el agujero negro (`crisol`). Hay que servir la carpeta padre (`modulos/`), porque los módulos ES no cargan desde `file://`. |
| `capturas/` | Capturas del visor. |

## Qué sale

- **20 clases de estrella**: O, B, A, F, G, K, M, enana marrón, gigante roja, supergigantes roja y azul, Wolf-Rayet (con su nebulosa de viento), enana blanca (a veces con nebulosa planetaria), estrella de neutrones, púlsar (haces que barren), magnetar (líneas de campo), agujero negro (disco con Doppler y corrimiento al rojo, anillo de fotones, el cielo y los cuerpos doblados alrededor), protoestrella (disco de polvo y chorros) y dos de fantasía: estrella violeta y estrella de quarks.
- **Ocho entornos** (`spec.entorno`): disco de la galaxia, brazo espiral, centro galáctico, halo, cúmulo globular, vivero estelar, cúmulo abierto y nube oscura. Cambian el cielo entero.
- **Arquitecturas**: estrella solitaria, binaria cercana, binaria amplia, binaria interactiva (una donante llena su lóbulo de Roche y cede masa por L1 a un acretor compacto con disco), triple jerárquica y cuádruple (dos parejas). Las órbitas de las estrellas son baricéntricas de verdad (cada una recorre su parte de la separación según las masas).
- **Planetas** por zona: la temperatura de equilibrio decide el tipo (abrasado, caliente, habitable, borde frío, más allá de la línea de hielo, confines helados). Pueden ser de tipo S (alrededor de una estrella) o circumbinarios (tipo P, más allá del límite de estabilidad). Acoplamiento por marea, excentricidades, esfera de Hill, límite de Roche.
- **Mundos raros**: un 8 % de los planetas son de un solo material (oro, diamante, ópalo, bismuto…), de modo que sale alguno en cuatro de cada diez sistemas; en la mitad hay algún planeta doble, triple, en roseta o en contacto; en uno de cada quince, un mundo ciudad, siempre habitado. Dentro de la nave, un 35 % de los planetas son además mundos exóticos.
- **Lunas**: las grandes del módulo de planetas más lunas menores instanciadas (los gigantes gaseosos llegan a decenas).
- **Cinturones**: de asteroides entre los planetas interiores y el gigante, con **huecos de Kirkwood** por resonancia (3:1, 5:2, 7:3, 2:1); helado tipo Kuiper; disco de escombros; disco protoplanetario con huecos en las órbitas; a veces, cinturón de cristal iridiscente.
- **Gravedad** (capa «Gravedad y zonas»): lóbulos de Roche en 3D (superficies equipotenciales reales) y chorro de masa balístico desde L1 (problema restringido de tres cuerpos), puntos de Lagrange del par y del planeta más masivo, troyanos en L4/L5, esferas de Hill, límites de Roche, zona habitable y línea de hielo.
- **Cometas** con cola de iones (recta, azul) y de polvo (curva), y su **corriente de meteoroides** a lo largo de la órbita.
- **Civilizaciones visibles**: luces de ciudades en la cara nocturna (solo en tierra firme, más juntas en las costas), estaciones orbitales, anillo orbital con ascensores, tráfico interplanetario entre mundos habitados, enjambre de Dyson (nivel 4), esfera de Dyson parcial (nivel 5) y casas vacías, las de quien se marchó (`extinta: true`).
- **Anomalías**: agujero de gusano (enseña el cielo de `body.destino`, el sistema del otro lado), baliza antigua, planeta que se desintegra (con cola), anillos gigantes.

## API

```html
<script type="importmap">
{ "imports": {
  "three": "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js",
  "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"
} }
</script>
```

### `generateSystem(seed)` (= `systemSpec`) → spec

Datos puros y serializables con `JSON.stringify` (las referencias internas `_root` y `_nodes` no son enumerables). `spec.version = 1`.

```js
{
  version, seed, nombre, designacion, arquitectura, arquitecturaNombre,
  estrellas: [{ id: 'A', seed, nombre, clase, claseNombre, fantasia, masaSol, radioSol, temperaturaK, luminosidadSol,
                color, actividad, rotacionPeriodo, edadGa, descripcion, radio /* escena */,
                flags: { jets, nebulosa: null|'planetaria'|'wolf-rayet'|'remanente', discoAcrecion: null|{interior, exterior, color}, manchas } }],
  jerarquia: { tipo: 'estrella', id, planetas: [ids], zonaHabitable, lineaHieloUA, nucleoEscena }
           | { tipo: 'par', id: 'AB', masaSol, orbita, transferencia: null|{donante, acretor, rocheDonante}, a, b, planetas, ... },
  planetas: [{ id: 'A-b', letra, planetSeed, planetOpts, nombre, designacion, tipo, tipoNombre, zona, zonaNombre, circumbinario,
               temperaturaK, temperaturaC, radioKm, gravedad, masaTierra, radio /* escena */, anillos, acopladoMarea, mareas,
               lunas, lunasPrincipales, lunasMenores, hillUA, limiteRocheKm, alcanceEscena,
               orbita: { alrededorDe, aUA, e, inclinacion, nodo, argPeri, fase, periodoDias, periodoVisualDias, aEscena, eEscena },
               civilizacion: null|{ nivel 0-5, nivelNombre, pueblo, descripcion, rasgos: [...], estaciones, extinta },
               anomalia: null|'desintegrandose'|'anillo-gigante', troyanos, color,
               multiple: null|{ modo: 'binario'|'triple'|'roseta'|'contacto', nombre, alcance, miembros: [{ nombre, tipo, tipoNombre }] },
               ocupa, hueco /* hasta dónde llega todo lo suyo y hasta dónde llegan sus compañeros, en radios */, meta /* de planetSpec */ }],
  cinturones: [{ id, tipo: 'asteroides'|'cristal'|'hielo'|'escombros'|'disco-protoplanetario', tipoNombre, alrededorDe,
                 interiorUA, exteriorUA, interiorEscena, exteriorEscena, huecosKirkwood?, huecosEscena, resonanteCon?, descripcion }],
  cometas: [{ id, nombre, alrededorDe, orbita: {...} }],
  anomalias: [{ id, tipo, nombre, descripcion, ... }],
  gravedad: { roche: [{ par, q, lobuloA, lobuloB, puntosL }], lagrange: [{ planeta, alrededorDe, mu, troyanos }], hill: [...] },
  zonaHabitable, lineaHieloUA, civilizacion: { nivelMax, planetaPrincipal }, totalLunas,
  entorno: { tipo, nombre, descripcion }, nebulosa /* color de fondo */, extensionEscena, notaCapitan, rarezas, etiquetas
}
```

Convenciones de órbita: `t` en días; `fase` = anomalía media en `t = 0`; Y arriba; plano orbital ≈ XZ; rotación = argumento del periastro en el plano, inclinación sobre X, nodo sobre Y. Los periodos son keplerianos reales, `P(años) = √(a³/M)`.

Escala de escena (la realidad no cabe en pantalla): radios y distancias se comprimen de forma monótona y cada órbita deja sitio a las lunas y anillos del planeta anterior. En escena se usan `aEscena` y `eEscena` (excentricidad visual = `e · 0,5`). `escalaEscena(spec, nodoId, aUA)` convierte UA a escena para un nodo. `periodoVisualDias` = `P + 3·e^(−P/3)`: igual al real salvo en órbitas de pocos días, para que no parpadeen.

Planetas: el generador elige el tipo según la zona (`TIPOS_POR_ZONA`, más una cuota fija para los de un solo material) y le pasa `planetOpts` a `planetas.js` (v3): `tipo`, `temperatura`, `acopladoMarea`, `contexto`, `civilizacion`, `alcance`, y `multiple: false` en los que están pegados a su estrella. Con la v1 busca una semilla cuyo tipo encaje.

Los tipos que registren otros módulos con `registerPlanetTypes` (en la nave, los mundos exóticos) se sortean aparte, con su propio azar: la misma semilla da las mismas estrellas, los mismos nombres y casi los mismos planetas con ellos y sin ellos. En las semillas de `SEMILLAS_FIJAS`, que son las de `destinos.js`, no entran, para que lo que cuenta el texto de cada destino sea verdad en los dos sitios. **Si se añade un destino, hay que añadir su semilla ahí**; `pruebas/nave-igual.mjs` lo comprueba. Si un tipo registrado falla con una semilla, ese planeta pasa a ser del tipo que le habría tocado sin él y el sistema se abre igual.

### `buildSystem(seedOrSpec, opts)` → handle

```js
const sys = buildSystem('malkevnia', { detail: 'media', timeScale: 2, viewportHeight: innerHeight * devicePixelRatio });
scene.add(sys.group);
renderer.setAnimationLoop(() => { sys.update(clock.getDelta(), camera); composer.render(); });
```

| `opts` | Por defecto | Notas |
|---|---|---|
| `detail` | `'media'` | `'alta' \| 'media' \| 'baja'` para las estrellas; los planetas usan `planetDetail` (por defecto igual) y `planetResolucion`, el lado máximo de sus mapas en píxeles; cada uno se afina solo según lo grande que se vea. |
| `timeScale` | `2` | Días simulados por segundo. |
| `lights` | `true` | Una `PointLight` por estrella (decay 0) y una ambiente tenue. |
| `escalaNebulosa` | `0.6` | Tamaño de nebulosas planetarias y de Wolf-Rayet. |
| `viewportHeight` | `800` | Altura del lienzo en píxeles físicos, para el tamaño de los puntos. Cámbiala con `setViewportHeight(h)`. |
| `efemerides` | — | `{ posicion(id, tDias, out) → true }`: posiciones externas (módulo de órbitas). Ids: planeta, cometa o par (`'AB'`: vector de a hacia b). Si devuelve falso, Kepler. |
| `reloj` | — | `() => tDias`: el tiempo lo manda otro (sustituye a `timeScale`). |
| `cielo` | — | Uniform `{ value: textura }` con el cubo de `createBackdrop(spec).textura`: es lo que doblan los agujeros negros fuera de pantalla. También `sys.setCielo(textura)`. |
| `crearCivilizacion` | — | `(planetSeed, meta, { star: { position, radius } }) → { attach(planetHandle, { scene }), update?, dispose? }`: usa el módulo de civilizaciones en vez de las propias. `star.position` es el mismo `Vector3` que se mueve cada frame. |

Handle: `group`, `spec`, `bodies` (estrellas, planetas, cometas, cinturones, anomalías y puntos de Lagrange, cada uno con `position` viva, `nombre`, `subtitulo`, `datos`, `radio`, `radioVista`, a veces `encuadre` (a qué distancia mirarlo) y `cerca` (hasta dónde acercarse), y `vista(out, actual)`, que da la mejor dirección para mirarlo; en los planetas, `vista(out, actual, abre, sube)` admite el ángulo con la luz y la altura, y `asa` es el objeto que devuelve `generatePlanet`), `lenses` (para `lensUniformsFrom`), `layers`, `state`, `update(dt, camera)`, `setTime(t)`, `setTimeScale(dps)`, `setPaused(b)`, `setVisible({ orbitas, zonas, civilizacion, cinturones })`, `setViewportHeight(h)`, `setCielo(textura)`, `setAtenuacion(k)` (brillo de las órbitas), `portada()` → `{ id, dist, contraluz }` (lo más llamativo del sistema), `getBody(id)`, `time`, `timeScale`, `extension`, `dispose()`.

Posprocesado (el que usa el visor): `RenderPass → Resplandor → ShaderPass(LensingShader) → OutputPass`, con `ACESFilmicToneMapping`. La lente va después del bloom; si va antes, el bloom rellena de gris la sombra del agujero negro. Cada frame: `lensUniformsFrom(sys.lenses, camera, lensPass.uniforms)`, y si `uCount` es 0 el pase se puede apagar. El destino de la escena puede llevar antialias (`samples: 4`): los agujeros negros lo tienen en cuenta.

### Por partes: `pasosDeSemilla`, `pasosDelSistema`, `pasosDelFondo` y `pasosDeEstrella`

Lo mismo que `generateSystem`, `buildSystem`, `createBackdrop` y `createStar`, con los mismos argumentos y el mismo resultado, en un generador que suelta la página después de cada pieza (casi todas, menos de 4 ms). Sirven para montar un sistema con otra cosa a la vista sin que la imagen se pare:

```js
const pasos = pasosDelSistema('malkevnia', opts);
let espera = setTimeout(function sigue() {
  const t = performance.now(); let r;
  do r = pasos.next(); while (!r.done && performance.now() - t < 5);
  if (r.done) usar(r.value); else espera = setTimeout(sigue);          // un rato por fotograma, y a seguir en el siguiente
});
// si deja de hacer falta: clearTimeout(espera); pasos.return();       // suelta lo que llevara montado
```

Las funciones de siempre corren ese mismo generador hasta el final, así que no hay dos versiones de nada. Quien añada una pieza que tarde más de unos milisegundos le pone un `yield` detrás; `pruebas/pasos.cjs` dice cuánto dura cada una y de qué línea sale. Los planetas también van por partes si `planetas.js` trae `pasosDe(seed, opts)`; si no, cada uno es una pieza entera.

### `createBackdrop(spec, { radius, stars, resolucion })` → `{ group, textura, completo, update(camera, pxScale), hornear(renderer), dispose }`

El cielo del entorno (`spec.entorno`) y sus estrellas; sigue a la cámara. Se hornea una cara del cubo por fotograma; `hornear(renderer)` lo hace de golpe.

### `crearVisor(opts)` → `{ cargar(seed, llegada?), enfocar(id, { dist, dur }), vistaGeneral(), destinos(), cruzar(), start(), stop(), dispose(), sistema, montado, renderer, scene, camera, root }`

| `opts` | Notas |
|---|---|
| `contenedor` | Por defecto, `document.body`. |
| `semilla`, `usarHash` | Semilla fija, o la del hash de la página. |
| `portada` | `{ semilla, llegada }` si no hay ninguna de las dos. |
| `calidad` | `'alta' \| 'media' \| 'baja'`. `'baja'`: sin bloom ni antialias y pixel ratio 1. |
| `alSalir`, `alCargar(spec)` | Con `alSalir` sale el botón «Volver a la nave». |
| `crearCivilizacion` | Pasa a `buildSystem`. |
| `resolucionFija` | No baja la resolución sola (para capturas). |
| `aPlazos` | Los milisegundos que lo de antes va a seguir a la vista, por ejemplo mientras baja una cortina. El primer sistema se monta a ratos, sin parar la página, y pasado ese tiempo, lo que falte, de golpe. `visor.montado` es una promesa que se cumple cuando ya está puesto (o al cerrar) y que falla si esa semilla no se deja montar. |

`llegada` es `{ id, dist, contraluz, sube }`. Con `contraluz` (por ejemplo `0.6`), el planeta queda delante y su estrella asoma por detrás, a esa fracción de media pantalla hacia la derecha (en negativo, hacia la izquierda); la cámara lo acompaña en su órbita para que siga ahí hasta que se toca la vista.

El reloj se acomoda: al mirar de cerca algo que gira muy deprisa afloja (hasta 1 hora por segundo), para que no pase del día a la noche en segundos, y al dejarlo vuelve al paso que llevaba.

La cámara gira con lo que mira: si dos estrellas dan vueltas muy juntas, las acompaña, y al llegar deja a la compañera detrás y a un lado. Así ninguna estrella se cruza por delante ni atraviesa la cámara. Se suelta al alejarse a más de tres veces la separación, o si la pareja va demasiado rápida para seguirla. `pruebas/llegadas.cjs` cuenta, en cientos de sistemas, cuántas veces algo tapa la vista al llegar.

Teclas: espacio pausa, N siguiente sistema, V vista general, Esc cierra lo que haya abierto y después sale. Los colores y letras salen de los mismos nombres que usa la nave (`--accent`, `--panel`, `--f-display`…), con valores propios si no existen.

### En la nave unificada (`montaje.js`)

```js
// unificada/extensiones.js
'../modulos/sistemas-estelares/montaje.js'
```

- Entra con `M.modos.entrar('sistema', …)`. La instancia de `modeready` trae `{ scene, camera, renderer, sistema, cargar, enfocar, start, stop }` y `rendimientoPropio: true`: el visor regula su resolución solo.
- La nave llama a `crear` con la cortina a medio bajar, así que el primer sistema se monta a ratos (`aPlazos: 240`) y `crear` espera a `visor.montado`. Si se viene por un enlace la pantalla ya está en negro, y va de golpe. Mientras tanto se puede salir, y si se pide otro sistema manda el último.
- Un enlace de la web a otro sistema (`Malkevnia.ir`) sale de la cartografía y la vuelve a pedir en el acto. La promesa de `M.modos.entrar` se cumple 0,6 s después de que el modo ya haya cambiado: `abrir` la espera y entonces entra. Sin eso no hacía caso y la pantalla se quedaba 20 s en negro.
- Se abre desde la consola delantera de estribor del puente, con el enlace `#sistema` o `#sistema-<semilla>` (escucha `destino`), con la orden `sistema <semilla>` del ordenador o con `M.sistemasEstelares.abrir(semilla?)`. Sin semilla, la primera vez llega al agujero negro (`crisol`) y después al último sistema visitado.
- Deja `M.sistemasEstelares = { abrir, cerrar, generateSystem, buildSystem, createBackdrop, abierto, visor }`.

## Rendimiento

- Construir un sistema cuesta unos 50 ms de media. El planeta al que se llega se hornea antes que los demás, para que esté nítido al aparecer.
- Los sombreadores se preparan detrás de la cortina, sin parar la página (`compila`, en `visor.js`). Hay en marcha uno por cada hilo del procesador menos uno, y ninguno esperando detrás; ya a la vista, la mitad. De lo que se va a ver, primero los que más tardan; los demás mundos, al final. En cuanto uno está, se dibuja una vez en un destino de 4×4: la tarjeta no termina de preparar un programa hasta que dibuja con él, y sin eso el tirón sale en el primer fotograma o al girar la cámara. Se conservan: a partir del segundo salto casi no hay nada que compilar.
- La primera vez, la página se pinta antes de mandar compilar nada. Así Chrome no encuentra los hilos ocupados cuando prepara lo suyo (ver las trampas).
- La llegada no espera por los mundos que no se van a ver. Algún mundo exótico lleva un sombreador que en Windows tarda segundos: pasado el primero (o segundo y medio, si lo que falta es cosa de poco), el planeta que siga compilándose se queda con `layers.mask = 0` y entra en cuanto está. Vale también para las lunas del planeta al que se llega (los grupos que se llaman `luna:…`). El cielo, las estrellas y ese planeta se esperan siempre.
- Al viajar desde los botones o el enlace, y al cruzar un agujero de gusano, el sistema nuevo se monta a trozos con el anterior todavía a la vista y moviéndose (`monta`, en `visor.js`). Cada trozo dura un tercio de lo que tarde un fotograma en ese equipo, 5 ms si van a 60 por segundo; al viajar, lo que falte cuando la imagen ya está a oscuras va de golpe. Se puede pedir otro a media espera, volver atrás o cerrar: lo que estuviera a medias se suelta. `visor.cargar(seed)` lo monta en el acto. La entrada desde la nave también va a trozos (`aPlazos`): empieza cuando la cortina aún deja ver el puente.
- Lo que se pinte fuera de la escena tiene que decir qué compila, con `userData.sombreadores = (renderer) => [[escena, camara], …]`, como hacen `cielo.js` y `nebulosa.js`. Si no, se compila la primera vez que se pinta, con la página parada.
- El sistema del otro lado de un agujero de gusano se monta, se compila y se estrena mientras se cae. Lo que no llega a tiempo, y lo que tanto cuesta dibujar por primera vez que se notaría en la caída, se estrena al salir, detrás del velo.
- En `frame` no se pinta nada desde que se carga un sistema hasta que `listo` vuelve a ser cierto.
- El movimiento sale de la marca de tiempo de cada fotograma, no de `performance.now()`: esa baila unos milisegundos y se nota como un temblor.
- Si el equipo va justo, el visor quita primero el antialias, después baja la resolución (hasta la mitad) y por último apaga el bloom. Decide por el fotograma mediano de cada 1,6 s, así que un tirón suelto no cuenta, y vuelve a subir si después va sobrado.
- Lo más caro: un agujero negro o una nebulosa a pantalla completa.
- Para comparar: en una máquina Windows de cuatro hilos y sin tarjeta gráfica (24 de diciembre de 2026), entrar tarda entre 2 y 3 s, viajar entre 1 y 2, volver a un sistema ya visto 0,4 y salir de un agujero de gusano entre 0,3 y 0,9. Al cruzarlo, la página se para 0,05 s como mucho (0,18 cuando el otro sistema se montaba de una vez). Al pulsar la consola del puente, 0,06 (entre 0,2 y 0,3 cuando la entrada iba de una vez; 25 de diciembre).

### Trampas

- **Cuadrados negros que solo salen en Windows.** `pow()` con la base negativa da NaN en Direct3D, y el navegador de pruebas lo perdona. Pasa donde menos se espera: con multimuestreo, un `varying` que va de 0 a 1 se sale por poco en los triángulos finos (era la punta de las colas de los cometas). Usar `elev` y `cuad`, de `seguro.js`, y pasar `pruebas/pixeles.cjs`, que hace fallar esas cuentas.
- **Sombreadores que en Windows tardan segundos.** El compilador de Direct3D copia cada función en cada sitio donde se llama y despliega los bucles. Los de aquí empiezan en el uniform `uCero`, que siempre vale 0, y piden todos los ruidos en un solo bucle: el cielo bajó así de 5 s a 0,5. El README de `pruebas/` explica cómo medirlo con el compilador de verdad.
- **La página entera se congela al pintar un lienzo 2D o un panel nuevo.** Para eso Chrome compila un sombreador suyo, y en Windows se pone a la cola detrás de los nuestros; hasta que le toca, el proceso de la tarjeta no atiende a nadie. Aquí era el mapa de la esquina: hasta 0,9 s justo al levantarse la cortina. Por eso lo dibuja el procesador (`willReadFrequently: true`) y no hay más programas en marcha que hilos. Un lienzo 2D nuevo, igual.
- **Un sombreador «enlazado» puede no estar compilado.** Si se usa antes de que Direct3D acabe con él, la página entera espera a que acabe, aunque se mandara compilar dos segundos antes. Solo es de fiar `p.isReady()`.
- **Dentro de la nave el orden es otro.** Allí el visor va con `usarHash: false` y `viaja` carga el sistema dentro del propio `frame`; suelto, lo hace un momento después, al cambiar la dirección. Un fallo que solo pasa en ese fotograma no se ve en la página suelta: así se escapó un parón de 0,7 s al cruzar un agujero de gusano. `pruebas/test.html?nave=1` lo hace como la nave.
- **Los nombres del canon cambian adónde lleva un agujero de gusano**: el de Ítaca da a `kintar` en la nave y a `siyaurges` en el módulo sin sus parches. Los demás sistemas son los mismos.
- Los atributos de enteros que el sombreador lee como decimales, sin normalizar, hacen que Direct3D compile otro sombreador de vértices al dibujarlos por primera vez, con la tarjeta parada 26-40 ms. Compilar antes el programa no lo evita. Aquí van todos en `Float32Array`; `pruebas/atributos.cjs` lista los que no.
- El `compileAsync` de three falla si se cierra el dibujante con algo a medias («reading 'isReady'»). `visor.js` pone el suyo, que se calla al cerrar.
- Dentro de una rama o un bucle, leer texturas con `textureLod`, no con `texture`. Con derivadas automáticas, el compilador de Windows calcula todas las ramas en todos los píxeles.
- three r160 no hace mipmaps de una textura 3D pintada en la GPU; `nebulosa.js` se los pide a WebGL.
- Al soltar el último material de una clase, three borra su programa y el siguiente igual vuelve a compilar. El visor no suelta el primero de cada clase.

## Pruebas

Los guiones están en `pruebas/`, con su propio README.
