# Contrato de los sitios que se exploran por dentro (historia de las trece sondas)

Versión 0.3 · 29 de diciembre de 2026 · la mantiene el hilo «Crear la historia de las trece sondas».
**Ya hay motor y banco**: sección 10. La 0.3 añade `S.lamina`, `S.limite`, `S.haz`, `S.capitan`, `flota`, asientos que mecen, animaciones, música, el horno de luz y cuánto hay que iluminar.
Lo marcado con ✔ no va a cambiar. Lo marcado con ~ puede ganar opciones, pero lo que pone aquí seguirá valiendo.

Un **sitio** es un faro, una ciudad, un pecio o cualquier lugar en el que se entra andando. Lo construye un módulo pequeño y lo
pone en marcha el **motor de la historia** (`modulos/historia/motor/`), que ya trae cámara, paso, choques, luz, sonido, HUD, diálogos y
guardado. Tu módulo no crea renderer, ni bucle, ni teclas, ni AudioContext, ni luces de Three.js.

El motor (`motor/`), el horno de luz (`horno/`) y el banco de pruebas (`banco.html`) están en esta misma carpeta. `motor/prueba-sitio.js` es un cuarto pequeño con un poco de todo: sirve de ejemplo.

## 1. El fichero ✔

```js
// modulos/ciudades/coro.js     (o modulos/pecios/mecedora.js)
export const ficha = {
  id: 'coro',                      // único, minúsculas y guiones
  nombre: 'Primera Voz',           // lo que se lee al entrar
  clase: 'ciudad',                 // 'faro' | 'ciudad' | 'pecio' | 'sitio'
  mundo: 'thalassa',               // id canónico de lore.json, o null si va suelto en el espacio
  gravedad: 0.94,                  // en g
  entorno: 'propio',               // qué hay fuera: 'espacio' (estrellas y nebulosa del motor) | 'propio' (lo pones tú con S.propio) | 'nada'
  entrada: { x: 0, y: 0, z: 3, yaw: 0 },   // dónde aparece el capitán. yaw 0 mira a −Z
};
export async function construir(S) {
  // … S.pieza, S.luz, S.usar …
  return {
    actualizar(dt, t) {},          // cada fotograma, solo si hace falta
    puntos: { /* id: Vector3 */ }, // sitios con nombre que la historia necesita (sección 7)
    piezas: { /* id: lo que sea */ }, // cosas que la historia mueve o enciende (sección 7)
  };
}
```

- **Coordenadas**: metros, Y hacia arriba. El origen es el umbral de la entrada principal, a ras de suelo; **se entra andando hacia −Z**.
- El capitán mide 1,80 m, los ojos a 1,65 m y tiene 0,34 m de radio. Puertas de 1 m de ancho y 2,1 m de alto como poco; escalones de
  hasta 0,3 m; pendientes de hasta 45°. Techo libre de 2,1 m.
- Todo lo que salga al azar, con `S.azar('semilla')`: el mismo sitio, siempre igual.
- `construir` puede ser `async` y soltar la página: `await S.respiro()` cada unos 8 ms de trabajo.

## 2. Geometría ✔

```js
S.pieza(geometria, material, { en, zona, choca = true, luzPropia })   // quieta: se funde con las demás y se le hornea la luz
S.movil(geometria | [[geometria, material], …], material, { en, choca = false, zona }) → THREE.Group   // la mueves tú
S.cristal(geometria, { color, opacidad, en, zona, choca })            // transparente
S.choque(geometria, { en })                                           // invisible: solo choca
S.rotulo({ texto, ancho, alto, en, color, fondo, letra })             // cartel o papel pintado en un lienzo
S.pantalla({ ancho, alto, en, pintar(ctx, w, h), cadaMs })            // lienzo que se repinta
```

- `geometria`: cualquier `THREE.BufferGeometry` (con `normal`; el `uv` sobra). `en`: `Matrix4` o `{ x, y, z, rx, ry, rz, e }` (e = escala).
- `material`: `{ tipo, color, rugosidad, metal, brillo }`, o un nombre de `S.paleta` (`'piedra-farera'`, `'metal-farero'`, `'espuma'`…).
  - `tipo` elige el dibujo fino de la superficie: `'liso' | 'piedra' | 'chapa' | 'madera' | 'tela' | 'espuma' | 'hielo' | 'papel' | 'arena' | 'vidrio' | 'planta' | 'latón' | 'tierra' | 'roca' | 'nieve'`.
  - Nombres de `S.paleta`: piedra-farera, metal-farero, cristal-apagado, cristal-encendido, eter, espuma, alga, casco, casco-oscuro, mamparo, acero, latón, cobre, goma, madera, madera-clara, madera-oscura, tela, lana, cuero, papel, roca, tierra, arena, hielo, nieve. Para cambiar algo de uno: `{ base: 'tela', color: '#4a7bff' }`.
  - `color`: `'#rrggbb'` en sRGB. `brillo`: 0 a 4, luz propia (con más de 1 hace halo). También vale una función `(x, y, z) => color`.
- **Un solo sombreador para todo**: no crees materiales de Three.js ni sombreadores tuyos. Si algo no se puede hacer con esto, dímelo y lo añado
  para todos.
- `translucido`: de 0 a 1 en el material, para la luz que atraviesa la espuma, las telas y las hojas.
- Un móvil con `choca: true` empuja y **lleva encima al capitán**: si se apoya en él, se mueve y gira con él. `movil.choca = false` lo apaga en marcha (puertas).
- Las caras grandes las trocea el motor para que la luz horneada quede suave: no hace falta subdividir a mano.
- `veta: 'x' | 'y' | 'z'` en el material tuerce la veta de la madera o el cepillado de la chapa (si no, va a lo largo de la pieza). `grano`: 1 es su tamaño; 2, el dibujo el doble de menudo. `dosCaras: true` para telas y papeles.
- `fino` en `S.pieza` (0,5 m si no se dice): el lado mayor de los trozos en los que se hornea la luz. Bájalo a 0,15–0,25 donde una sombra tenga que verse nítida y súbelo a 1–2 en lo lejano. `sombra: false`: no tapa la luz de las lámparas (pantallas de lámpara, bombillas, papeles pegados).
- `zona`: nombre de una habitación. Lo de una zona solo se dibuja si se ve (sección 4).
- Lo que choca es la propia geometría. Si una pieza tiene mucho detalle, ponle `choca: false` y un `S.choque` sencillo.

**Con dibujo**: `const m = S.lamina(ancho, alto, (ctx, w, h) => { … }, { brillo, rugosidad })` da un material con lo que pintes, para usarlo en `S.pieza` o `S.movil` con el `uv` de tu geometría. Todas las láminas, rótulos y
pantallas de un sitio van a una sola textura de 2048 × 2048, así que pinta a unos 200 píxeles por metro (`papel: 4096` en la ficha si de verdad no cabe).

**Lo que flota**: `S.movil(…, { flota: true, radio: 0.2 })` se aparta con suavidad al tocarlo, y se posa solo cuando vuelve la gravedad. Hasta 48 móviles por sitio; lo que se mueva siempre junto, en uno.

**Presupuesto por sitio**: 250.000 triángulos en total y 90.000 a la vista, 2000 piezas, 48 móviles y nada de red.

## 3. Luz ✔

```js
S.luz({ x, y, z, color, fuerza, alcance, grupo = 'base' })      // quieta: se hornea en los vértices, con sus sombras. Pon las que quieras
S.luces.poner('grupo', 0..1, segundos)                          // apaga o enciende un grupo entero. Hasta 4 grupos por sitio
const v = S.luzViva({ x, y, z, color, fuerza, alcance })        // se mueve o parpadea. Solo cuentan las 6 más cercanas
S.ambiente({ cielo, suelo, fuerza })                            // la luz que llega de todas partes
S.sol({ dir, color, fuerza, grosor = 1, grupo = 'base' })       // luz lejana, horneada con sombras. dir: hacia el sol. grosor: grados del disco
S.niebla({ color, desde, hasta })                               // opcional
```

Así un faro apagado y encendido son dos grupos, y pasar de uno a otro no cuesta nada. **`fuerza` 1 alumbra de lleno (1) a un metro y cae con el cuadrado**: una lámpara de mesa, 0,8–1,5; la del techo de una
habitación de 3 m, 6–10; un foco de plaza, 40. `radio` es el tamaño de la bombilla (0,1): cuanto mayor, más suave la sombra. `cono: [dentro, fuera]` en radianes y `hacia: [x, y, z]` la hacen foco.
Separa la bombilla al menos 25 cm del techo o de la pared, o quemará una mancha blanca. La cámara abre o cierra ella sola, como un ojo: `S.exposicion(min, max)` le pone tope (0,62 y 2,1 si no se dice).
La linterna del capitán la pone el motor. `S.haz({ largo, radio0, radio1, color, fuerza }, { en })` dibuja un haz de luz en el aire a lo largo de −Z; `S.sombra(radio)`, una sombra redonda para algo que se mueve.

**El horno**: `node modulos/historia/horno/hornear.mjs modulos/ciudades/coro.js` hace los rebotes y las sombras suaves en unos segundos y deja `coro.luz.json` al lado. Sin ese fichero, el motor hornea una versión rápida al cargar
(más tosca y más lenta de abrir). Vuelve a pasarlo cada vez que muevas piezas o lámparas; con `--comprobar` dice si hace falta. Ahí `S.horno` es `true` y no hay página: `document` es de mentira.

## 4. Zonas ~

```js
S.zona('cocina', { nombre: 'La cocina', caja: [[x0, y0, z0], [x1, y1, z1]], eco: 0.3, se_ve: ['pasillo'], exterior: false })
```

El motor avisa a la historia al entrar en cada una, cambia el eco y dibuja solo la zona en la que se está y las de `se_ve`. Sin `se_ve`, se dibuja todo.

## 5. Usar cosas ✔

```js
const u = S.usar({ id: 'cajon', en: vector | objeto, radio: 1.6, texto: 'Abrir el cajón', mantener: 0, cuando: () => true, hacer(u) {} });
u.activo = false; u.texto = 'Cerrar el cajón';
S.nota({ id: 'nota-puerta', en, titulo, texto, firma })    // un papel que se lee: panel, apunte en el diario y evento
S.salida({ en, radio, texto })                             // por aquí se vuelve a la Libélula (o a la nave)
```

Y piezas ya hechas, para que todas se manejen igual:

```js
const p = S.puerta({ id, en, ancho = 1, alto = 2.1, tipo: 'corredera' | 'doble' | 'batiente', material, cerrada: 'El porqué', sola = false })
p.abrir(); p.cerrar(); p.abierta; p.cerrada = null        // con `cerrada` no se abre y al intentarlo se lee el porqué. sola: se abre al acercarse
S.objeto({ id, partes: [[geometria, material], …], en, texto, titulo, nota, llevar = false, alSoltar(o) {}, alLlevar(o) {} })
                                                          // se coge, se gira en la mano con el ratón o el dedo, se lee su nota y se devuelve o se guarda
S.asiento({ id, en, mira, texto = 'Sentarse' })           // `en`: donde quedan las caderas. Con cualquier paso se levanta
S.escala({ abajo, arriba, texto = 'Trepar' })             // escalera de mano: se sube y se baja mirando arriba o abajo
S.limite({ centro, radio, blando = 6 })                   // tope suave de distancia; S.limite(null) lo quita
```

- Sentado se puede usar todo lo que quede a mano. Si `en` del asiento es un móvil, la cámara se mece con él.
- `S.capitan`: `{ pos, vel, mira, sentado, modo }`, siempre al día. `S.camara`: la cámara, para leer, no para mover.

- Es la E del teclado, el clic y el botón «Usar» del móvil: `texto` en infinitivo y de 34 letras como mucho.
- Nada mata, nada caduca y nada se puede estropear para siempre. Todo lo que se mueve se puede volver a mover.

## 5 bis. Sin gravedad ✔

`gravedad: 0` en la ficha, o `S.gravedad(g, segundos)` en marcha. Flotando se vuela hacia donde se mira, Espacio sube, Ctrl o C baja y todo va con inercia y sin mareo: el horizonte no gira.
Al volver a haber gravedad, el capitán cae de pie, despacio.

## 6. Hablar con la historia ✔

```js
S.emitir('cabo', { id: 'norte', tenso: true })   // sale como evento 'sitio' { sitio, evento, …detalle } hacia el capítulo
S.oir('luz', (d) => {})                          // lo que manda el capítulo al sitio
S.estado                                         // objeto que se guarda con la partida (solo JSON); S.guardar() después de tocarlo
S.aviso('Cabo tensado.')                         // aviso breve
```

Al volver a entrar, `construir` tiene que dejarlo todo como diga `S.estado`.
El motor ya emite por su cuenta: `entrar`, `zona`, `usar`, `nota` y `salir`.

`construir` puede contar cómo va con `S.progreso(0..1, 'Tensando los cabos')`.

Tiempo: `S.cada((dt) => …)` cada fotograma (devuelve cómo pararlo); `await S.anima(segundos, k => …)` lleva `k` de 0 a 1 con suavidad; `await S.espera(segundos)`; `S.alAcabar(fn)` al salir del sitio.
Todo va con el reloj del motor, así que se para en la pausa: no uses `setTimeout`.

Sonido: `S.sonido.tono({ hz, dura, forma, fuerza, en })`, `S.sonido.golpe({ tipo: 'metal' | 'madera' | 'agua' | 'tela' | 'piedra', en })` y
`S.sonido.fondo({ tipo: 'mar' | 'viento' | 'maquina' | 'fuego' | 'hielo' | 'voces', fuerza, en, alcance })`. Todo sintetizado, sin ficheros.
`S.sonido.campana({ hz, fuerza, en })` para lo que resuena y `S.sonido.musica({ raiz: 43.65, acordes: [[0,7,12,16], …], compas: 7.3, densidad: 0.5, brillo: 0.4, fuerza: 0.5 })` para un fondo tranquilo que no se repite (`null` lo calla).

## 6 bis. Dibujos propios ✔

```js
S.propio(objeto3D, { zona, cubre = false })     // tal cual: lo dibuja Three con tus materiales. cubre: true si es el cielo o el mar (se pinta detrás de todo)
S.uniformes                                     // { uTiempo, uCam, uNieblaColor, uNieblaDist, uSolDir, uSolColor, uAmbCielo, uAmbSuelo, uGrupos, uVivasPos[6], uVivasColor[6], uLinternaPos, uLinternaDir, uLinternaColor }
S.glsl                                          // texto GLSL con esos uniform declarados y tres ayudas: luzViva(pos, normal), linterna(pos, normal) y niebla(color, pos)
```

- Solo para lo que el sombreador común no puede: mar, cielo, criaturas que ondulan, planetas. **Un programa por cosa** y sin luces de Three.
- El color sale lineal y sin techo (HDR). El motor pone la exposición, el halo y el tono al final: no uses `toneMapped` ni conviertas a sRGB.
- En Windows compila Direct3D: nada de bucles largos ni ruidos encadenados; ver las notas `trampas-direct3d` y `ruido-barato-direct3d` de la memoria.

## 7. Lo que la historia necesita de cada sitio

La historia pone los personajes, los diálogos, el rompecabezas y la sonda. El sitio pone el lugar, vivido y con detalles que cuenten algo, y estos asideros.
Si algo no encaja con tu idea del sitio, cámbialo y dímelo: manda que el lugar sea bueno.

### Ciudades (`modulos/ciudades/`)

1. **`coro.js` · la ciudad flotante del Coro, en Thalassa** (capítulo de Marea Lenta). Cúpulas blancas de espuma #d9e6ea sobre el mar, pasarelas, cabos de alga.
   Una plaza y cinco interiores: la sala de ensayo (la cúpula grande, con el mar abierto en medio, por donde asoman los cetáceos), la casa de las conchas, un taller donde se
   cuece la espuma, una despensa y un sitio para mirar el cielo. Los vecinos son cetáceos de 14 a 22 m: la ciudad está hecha para que ellos la vean desde el agua.
   - `piezas.cabos`: tres tornos (`norte`, `este`, `oeste`), cada uno con su cúpula suelta a unos 30 m. Al girar el torno (`S.emitir('cabo', { id, k: 0..1 })`) la cúpula se acerca hasta tocar la plaza.
   - `piezas.conchas`: una concha grande en cada cúpula, donde se arrima la oreja. `puntos.sonda`: el agua de la sala de ensayo. `puntos.publico`: donde sentarse a oír.
2. **`corona.js` · la Corona de Vidrio, sobre Verdalia** (capítulo de Sextante). Un tramo de unos 160 m del anillo: calle con jardín, vidrio arriba y abajo, Verdalia a los pies y Verdanza de lado.
   Viven árboles que andan, de 4 a 11 m: puertas altísimas, regaderas, bancos para raíces. Interiores: la asamblea (se vota dejando caer hojas), la sala del tablero, un vivero de brotes y el mirador de los instrumentos.
   - `puntos.sonda` (en el mirador), `piezas.visores`: tres visores que giran con la mano (`S.emitir('visor', { id, yaw, pitch })`), `piezas.tablero` y `puntos.vecinos` (seis sitios donde plantar un árbol que habla).
3. **`caravana.js` · el campamento de la Caravana, en Duna Violeta** (capítulo de Errante). Doce casas plegadas alrededor de una hoguera, entre dunas malvas de 20 m. Se entra en cuatro.
   - `puntos.hoguera`, `puntos.cuentos` (tres sitios donde sentarse), `piezas.faroles` (quince, sueltos: la historia los pone en fila por las dunas).

### Pecios (`modulos/pecios/`)

Naves pequeñas, de un solo capitán, que se quedaron a la deriva con **una nota en la puerta** porque su dueño cambió de nave. Nadie ha muerto ni ha pasado nada malo: están recogidas, y se nota
quién vivía allí. Por dentro, de 60 a 120 m² en cuatro o cinco habitaciones pequeñas. No hay dos paneles del mismo color.

1. **`mecedora.js` · La Mecedora** (capítulo de Nana). Su capitán cruzaba la galaxia solo y un día fueron tres. Hay una cuna hecha con un asiento de copiloto, dibujos a la altura de una rodilla y luces de noche.
   - Nota: «Me he cambiado de nave. Ahora somos tres y aquí cabíamos dos y medio. Coged lo que queráis. La que canta es Nana: esa no es nuestra, estaba antes.»
   - `puntos.sonda` (Nana, redonda, de 60 cm, colgada del techo sobre la cuna), `piezas.movil` (el móvil de la cuna, con cinco figuras que se pueden tocar), `piezas.radio` (con dos diales) y `piezas.luzNoche`.
2. **`rodeo.js` · El Rodeo** (capítulo de Linterna). Nave de quien nunca iba por el camino recto, amarrada a la boca de un agujero de gusano. Mapas de atajos por las paredes, casi todos tachados.
   - Nota: «Me he cambiado de nave. Si vuelve la sonda del foco, las pilas están en el segundo cajón.»
   - `piezas.cajon` (con tres pilas gastadas y un hueco), `piezas.proa` (la compuerta que da al agujero: se abre) y `piezas.cable` (un carrete con cable de luces).
3. **`trastero.js` · El Trastero** (capítulo de Vigía-3). Está en la última órbita tranquila de El Abismo, lleno de cosas a medias: un barco en una botella sin barco, media partida, un jersey con una manga.
   - Nota: «Me he cambiado de nave. Todo lo de aquí lo pensaba acabar. Si acabas algo, déjalo donde se vea.»
   - `puntos.sonda` (en el ventanal, mirando fuera), `piezas.catalejo` (dos oculares que se ajustan por separado) y `piezas.medias` (tres cosas que se pueden terminar con un gesto).

## 8. El tono ✔

La biblia de lore manda: `/mnt/project-files/lore/` (04 para los pueblos, 08 para los textos). Lo que más se nota:

- Nadie se extingue, nadie muere, nada persigue al capitán y nada mete prisa.
- Los **Fareros** no dejaron casas ni ruinas: solo faros y plataformas, redondos, de piedra clara #f7f2ff y metal violeta #3d3358, con tres puertas de 0,6, 2,3 y 9 m.
- Un dato pesa más que un adjetivo; el chiste, al final y sin explicarlo. Textos en español, sin emojis.

## 9. Entregar ✔

Deja el sitio en `/mnt/project-files/modulos/ciudades/` o `/mnt/project-files/modulos/pecios/`, con un README corto y sin ficheros de prueba por medio (los `_*` y las carpetas `demo/`, `dev/` y `pruebas/` no viajan a la nave).
Los `import` entre ficheros, relativos. Avísame cuando se pueda entrar, aunque falte detalle: prefiero montarlo pronto y verlo crecer.

## 10. Pruebas ✔

```bash
node modulos/historia/pruebas/servir.mjs 8123        # sirve tu rama y, lo que no tenga, de /mnt/project-files
# http://localhost:8123/modulos/historia/banco.html?sitio=../ciudades/coro.js      (&prueba=1 · &calidad=bajo|medio|alto|ultra · &sinluz=1 · &limpio=1)
node modulos/historia/pruebas/foto.cjs "http://localhost:8123/modulos/historia/banco.html?prueba=1&limpio=1&sitio=../ciudades/coro.js" "/tmp/coro-%.png" 960 540 guion.js
```

Con `?prueba=1` el bucle no corre solo y queda en `window.sitio`: `poner(x, y, z, yaw, pitch)`, `tecla('KeyE', 'pulsar' | 'bajar' | 'subir')`, `await avanzar(segundos)` (adelanta el tiempo a pasos de 1/60 s sin
esperar), `usables()` (qué hay a mano y con qué texto), `usar(id)`, `estado()`, `pintar()` y `medidas()` (triángulos, llamadas, programas…). Sin tarjeta gráfica el navegador pinta despacio: las pruebas van con `avanzar`, no con esperas.
`foto.cjs` entra, hace lo que diga el guion (trozos de JS separados por `---`; el primer comentario da nombre a la foto) y saca una foto de cada paso: es la forma rápida de ver cómo va quedando.
