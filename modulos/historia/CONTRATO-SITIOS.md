# Contrato de los sitios que se exploran por dentro (historia de las trece sondas)

Versión 0.8 · 29 de diciembre de 2026 · la mantiene el hilo «Crear la historia de las trece sondas».
**Lo nuevo de la 0.8 está al final, en la sección 13; lo de la 0.7, en la 12.** Lo de la 0.5 y la 0.6, en `CONTRATO-CAPITULOS.md`, secciones 9 y 10. La 0.4, en la sección 11: personajes y sondas ya hechos, huecos, rayos de sol, suelos que se curvan, sin aire, luz por zonas. Lo de la 0.3 sigue valiendo tal cual; solo conviene volver a hornear.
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
- Las cuentas largas, mejor durante el viaje y en otro hilo: si el módulo del sitio exporta `adelanta({ calidad })`, la historia lo llama al salir de la nave. Ahí se encargan con `aparte()` (motor/aparte.js) y `construir` las recoge ya hechas. El ejemplo es sitios/umbra.js.

## 2. Geometría ✔

```js
S.pieza(geometria, material, { en, zona, choca = true, luzPropia })   // quieta: se funde con las demás y se le hornea la luz
S.movil(geometria | [[geometria, material], …], material, { en, choca = false, zona }) → THREE.Group   // la mueves tú
S.cristal(geometria, { color, opacidad, en, zona, choca })            // transparente
S.choque(geometria, { en })                                           // invisible: solo choca
S.rotulo({ texto, ancho, alto, en, color, fondo, letra })             // cartel o papel pintado en un lienzo
S.pantalla({ ancho, alto, en, pintar(ctx, w, h, t), cadaMs, mate })   // lienzo que se repinta; devuelve { activa, repinta }. `mate`: extras del material ({ grupo, rugosidad… })
```

- `geometria`: cualquier `THREE.BufferGeometry` (con `normal`; el `uv` sobra). `en`: `Matrix4` o `{ x, y, z, rx, ry, rz, e }` (e = escala).
- `material`: `{ tipo, color, rugosidad, metal, brillo }`, o un nombre de `S.paleta` (`'piedra-farera'`, `'metal-farero'`, `'espuma'`…).
  - `tipo` elige el dibujo fino de la superficie: `'liso' | 'piedra' | 'chapa' | 'madera' | 'tela' | 'espuma' | 'hielo' | 'papel' | 'arena' | 'vidrio' | 'planta' | 'latón' | 'tierra' | 'roca' | 'nieve' | 'cuero'`.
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
`S.sonido.campana({ hz, fuerza, en })` para lo que resuena y `S.sonido.musica({ raiz: 43.65, acordes: [[0,7,12,16], …], compas: 7.3, densidad: 0.5, brillo: 720, fuerza: 0.4 })` para un fondo tranquilo que no se repite (`null` lo calla). `brillo` son hercios, hasta dónde se abre el filtro: con 400 suena apagada, con 720 normal y con 1100 clara.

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

## 11. Lo que trae la 0.4 ✔

### Luz: vuelve a pasar el horno
Cada zona lleva ahora su propia rejilla de sondas: apretada en los interiores (cada 0,75–1 m) y suelta en las zonas con `exterior: true`. Antes había una sola para todo, y lo que se movía dentro de un sitio con mucho exterior salía a oscuras o con luz de fuera. `sondas: false` en una zona se la quita. El `.luz.json` pesa un tercio menos. Los ficheros viejos se siguen leyendo.

- `S.luzEn(p, amb, dir)`: la luz horneada en un punto, para lo que pintes con tu propio material. Llena seis `Vector3` (+x −x +y −y +z −z) y un `Vector4` (dirección y fuerza).
- `S.alumbra((p, amb, dir) => true)`: al revés, pones tú la luz de lo que se mueve y la del ojo.
- `S.movil(partes, null, { hornea: true })`: un móvil grande con la luz horneada en sus vértices, en la postura en que nace.
- Con paredes muy claras la luz rebota tanto que todo queda igual. Baja el color de la pared a 0,45–0,6 y las lámparas a la mitad: aparecen los charcos de luz.

### Dibujar solo lo que se ve
- `S.hueco({ entre: ['cocina', 'pasillo'], en, ancho = 1, alto = 2.2, abierto = null })`: una puerta o ventana entre dos zonas; `en` es su centro, mirando a ±Z. Si el sitio tiene huecos, en cada fotograma se dibujan solo las zonas que se ven a través de ellos, y `se_ve` deja de contar. `abierto()` puede decir que no mientras la puerta lo tape del todo. Pon todos los huecos o ninguno.
- `se_ve` puede ser una función, y se mira en cada fotograma.
- `S.zona(id, { …, reflejo: 'otra-zona', dentro: p => true | false })`: usar los reflejos de otra zona, y afinar la caja cuando la zona no es una caja.
- `S.movil(partes, null, { choca: true, invisible: true })`: solo choca.

### Personajes ✔ (`modulos/historia/personajes/`)
Las sondas y el gato **los pone la historia, no el sitio**: se crean en `preparar` de cada capítulo (ver `CONTRATO-CAPITULOS.md`), así que en el sitio deja libre el hueco y un punto con nombre.

```js
import { crearSonda } from '../historia/personajes/sondas.js';
const s = crearSonda(S, 'nana', { en: { x, y, z, ry }, zona: '', choca: true });
s.mirar(x, y, z) · s.mirar(null) · s.gesto('si' | 'no' | 'salto' | 'susto' | 'saludo' | 'duda') · await s.encara(punto) · await s.ve(punto) · s.en({ x, y, z, ry })
s.abierto = 0..1 (párpado) · s.luz = 0..1 (todas sus luces) · s.tapa = 0..1 (la portezuela de la espalda) · s.antena = 0..1 · s.visible · s.quien (para hablar) · s.cara (punto)
```
Mira despacio, parpadea, y las luces y la boca laten con lo que dice. Sin nada que mirar, mira hacia `ficha.ventana`: `[x, y, z]`, la dirección de la estrella que no titila (la misma que le das a `S.cielo({ ventana })`). Con el origen en el suelo y mirando a +Z.

| Sonda | Alto | Lo suyo |
|---|---|---|
| `lirio` | 1,1 m | `petalos` 0 cerrada … 1 abierta |
| `paciencia` | 1,4 | `pata` 0…1 (se estira) · `termometro` 0…1 (baja) · `grados` |
| `farolillo` | 0,9 | `bombilla` 0…1 · `nueva` 0…1 |
| `vigia` | 1,4 | `parpado` 0…1; dos ojos muy juntos |
| `marea` | 1,4 | y = 0 es la línea del agua · `helice` · `burbujas` · `luces((i, t, n) => 0…1)` |
| `cometa` | 1,4 | `gancho` 0…1 · `tobera` 0…1 |
| `grulla` | 1,2 | `pliega` 0 abierta … 1 plegada · `vuela` 0…1 |
| `errante` | 1,4 | `aguja` · `apunta(rumbo o null)` · `avanzar(metros)`, sin patinar |
| `duermevela` | 0,9 | posada baja, con manta · `antifaz` 0 puesto … 1 levantado · `tumba` 0…1 |
| `linterna` | 1,3 | `foco` 0…1: alumbra de verdad hacia donde mira la cabeza |
| `nana` | 0,6 y antena hasta 1,4 | `membrana` 0…1 · `mece` 0…1 |
| `polilla` | 1,0 | `alas` 0 plegadas … 1 abiertas · `vuela` 0…1 |
| `sextante` | 1,4 | `regla` 0…1 · `visor` 0…1 |

```js
import { ponerGato } from '../historia/personajes/gato.js';
const g = ponerGato(S, { en: { x, y, z, ry }, sigue: true });
g.sigue(true | false) · await g.ve(punto | [puntos], { corre }) · await g.salta(punto, { alto }) · g.sienta() · g.lava() · g.tumba() · g.enPie() · g.mira(punto | null) · g.gesto('saludo' | 'susto' | 'alegria' | 'duda')
g.maulla('saludo' | 'pregunta' | 'queja' | 'aviso' | 'prr') · g.interes = punto   // cuando no hace otra cosa mira hacia ahí: la pista que nadie más ve
```
Sigue tus pasos por donde has pasado, sube escaleras, flota sin gravedad, se aparta si le pasas por encima y, si te paras, se sienta, se lava y acaba dormido.

Para un personaje tuyo: `S.figura(raiz, { zona, radio, sombra, choca: { r, alto }, ojo })`. `raiz` es un `Object3D` con sus huesos colgando; lo que se ve va en `hueso.userData.partes = [[geometría, material, en], …]`. Se dibuja entero en una o dos llamadas y se mueve moviendo los huesos; `hueso.userData.brillo` y `.tono` valen 1.
`S.quienHabla()` dice quién habla ahora mismo, y `S.sueloEn(x, y, z, baja)`, qué suelo hay debajo (`{ d, nx, ny, nz }` o null). `S.saca(p, r)` saca de paredes y muebles una bola de radio `r`: mueve `p` y dice si tocaba algo.

### Rayos de sol sueltos
En la ficha, `rayos: n` (hasta 6). Sin eso, el programa es el de siempre.

```js
const r = S.rayo({ desde, dir | hacia, radio = 0.3, abre = 0.0113, largo = 80, color = '#fff0dd', fuerza = 4, corta = null, cuerpo = true, rebote = 0, alcance = 7 });
r.desde.set(…); r.dir.set(…); r.mira(punto); r.fuerza = 2; r.color = '#ffb070'; r.activo = false;   // tuyos: muévelos cuando quieras
r.toca                                   // { d, punto, normal, movil, cuerpo }: dónde da, en cada fotograma
```
Alumbra de lleno lo que toca y se corta donde choca: con las piezas, los móviles con `choca` y el capitán (`cuerpo: false` lo evita). `abre` es lo que se ensancha por metro; `rebote`, la luz viva que deja donde da. Los dibujos propios lo reciben con `rayos(pos, normal)`, que viene en `S.glsl`.

### Suelos que se curvan, sin aire y pisadas
- `S.andares((dt, o, c) => { … })` sustituye el paso del capitán: mueve `c.pos` y `c.vel`, gira `c.base` (un `Quaternion`: hacia dónde queda arriba) y dice si pisa (`c.enSuelo`, `c.rapidez`). `o` es `{ x, y, corre, salta, sube }`. `S.andares(null)` vuelve al de siempre.
- `vacio: true` en la ficha, con `polvo: 0`: pasos y golpes sordos, sin eco, y se oye respirar. La radio, la música y los avisos salen igual.
- `S.alPisar(({ quien: 'capitan' | 'gato', en, yaw, pie, fuerza, suelo }) => …)`, para dejar huellas propias.
- `S.calidad`: `'bajo' | 'medio' | 'alto' | 'ultra'`.

### Geometrías y cosas hechas
`motor/formas.js`: `plancha` (paredes con huecos que se curvan), `torno`, `tubo`, `caracol`, `terreno`, `piedra`, `risco`, `cajaRedonda`, `valla` (choque invisible por contorno), `sobre(geometría)` (altura y normal en un punto), `junta`, `lomas`.
En S: `S.libelula({ en, zona, salida })`, `S.cielo({ … })`, `S.marNiebla({ … })`, `S.musgo({ matas })`, `S.destellos(n, color)`. Los ejemplos vivos están en `sitios/telmo.js`.

### Banco
`&luz=otro.luz.json` usa la luz de otro fichero: sirve para probar un sitio con personajes puestos (`pruebas/telmo-gato.js`) sin volver a hornear.

## 12. Lo nuevo de la 0.7

Nada de esto cambia lo que ya funciona, y no hay que volver a hornear.

- **Un faro que gira** (`ficha.faro: true` y `S.faro({ … })`; ejemplo en `sitios/lumen.js`): dos haces que barren el sitio, con persianas y una silueta que se cruza. Si la ficha no lo pide, el sombreador es el de siempre.
- `S.luz({ …, lejos: true })`: la luz quieta que se tiene que ver desde muy lejos sin pasar por el horno de cerca.
- `S.linterna()`: ¿lleva el capitán la linterna encendida?
- `S.usar({ …, mantener: 1, anillo: () => 0..1 })`: el aro enseña lo que diga la función y mantener pulsado no dispara nada. El capítulo lo lee con `M._bajado` y `M.mirando?.id` (ejemplo: la mecha, en `capitulos/05-polilla.js`).
- `plancha(forma, { cantos: (p, q) => sí o no })`: qué bordes llevan canto. Un canto enterrado entre dos muros se ve de lado como una raya de puntos: mejor quitarlo.
- Dos muros en curva que se tocan de canto, con filas distintas, dejan una rendija de puntos. Se arregla solapándolos medio centésimo de radián (`sitios/faro.js`).
- Un muro redondo sale mucho más barato con `torno(…, { a0, a1 })` por sectores y una `plancha` pequeña en cada puerta que con una sola plancha: en el faro, de 43.000 triángulos a 8.000.
- `sonda.cara` es ya el punto vivo de la cara. Los avisos y la radio no se pisan en el móvil, y con los dedos hay un botón de pausa arriba a la derecha: no pongas nada ahí.
- Los triángulos de choque sin área (los polos de una esfera o de una cápsula) se descartan solos: andar de frente contra uno rompía la posición del capitán.
- El `hz` de `S.sonido.golpe` es un multiplicador (1 = el suyo), no hercios.

## 13. Lo nuevo de la 0.8

Nada de lo de antes cambia y **no hay que volver a hornear**. Para usarla basta con coger `motor/` entero.

- **Personajes más ligeros de lejos.** Las sondas, el gato y los hologramas pierden triángulos con la distancia ellos solos. No hay que hacer nada.
- **`S.zona(id, { …, con })`**: una lista de zonas, o una función que la da, que se dibujan siempre que el capitán esté en esa. Solo cuenta cuando el sitio tiene huecos (`S.hueco`). Sirve para partir en dos una zona grande: lo que solo se ve desde fuera, aparte.
- **`S.asiento({ mira })`** admite un `Vector3`, un objeto `{ x, y, z }` o una lista `[x, y, z]`. Antes, la lista dejaba la pantalla en negro.
- **Mantener pulsado con el dedo** ya no se corta al moverlo un poco (`.hs-accion` lleva `touch-action: none`).
- **`S.pantallas`**: la lista de lienzos que se repintan. Una `S.lamina` se puede repintar en marcha añadiendo `{ m: lamina.lamina, pintar, cada: 1e9, t: 0, en, activa: false, repinta: false }` y poniendo luego `repinta = true`.
- **`S.alLuz(f)`** y **`S.ruido`**: para quien haga su propio sombreador. `f({ obra, luz })` corre cuando la luz horneada ya está puesta; `S.ruido` es la textura de ruido común, de un canal.
- **`M.escribe({ titulo, texto, valor, max = 40, pista, nombre, boton, otro })`** → lo que se ha escrito, o `null` si se deja para otro día. Saca el teclado en el móvil. Dentro de un capítulo se espera con `await C.vivo(M.escribe({ … }))`.
- **`motor/letra.js`**: letra a mano con pulso. `manuscrito(ctx, texto, x, y, tam, { mano: MANOS.redonda | prisa | limpia | peque, ancho, color, alinea, interlinea, ajusta })`.

### Añadido a mediodía del 29 (sigue siendo la 0.8, y tampoco hay que volver a hornear)

- **`papel: 2048` o `papel: [ancho, alto]`** en la ficha: el tamaño de la hoja donde van las láminas. Se llenan por contorno, así que ya da igual en qué orden se pidan.
- **`S.usar({ …, margen })`**: a qué distancia del punto se queda el rayo que comprueba si hay algo delante. Sirve para lo que está medio metido en un mueble. Los asientos ya llevan 0,75.
- **`figura.tinte = [r, g, b]`**: tiñe entera una `S.figura`, sin tocar sus materiales.
- **`manuscrito(ctx, …, { minimo })`**: grosor mínimo del trazo, en unidades del dibujo. Si el lienzo va escalado, ponlo entre 0,4 y 0,6: con el 1 de siempre la letra pequeña sale gruesa y se come los huecos.
- **Escalas**: si se agarran mirando hacia abajo, la W sigue subiendo. Solo baja si se baja la vista más que al agarrarla.
- **En el móvil**: con un papel o una ficha abiertos se esconden los botones de la derecha, y los avisos van por debajo de lo que toca hacer. Con la pantalla tumbada salen dos como mucho.
- **Para que un móvil siga a la cámara** sin un fotograma de retraso, se sobrescribe su `updateWorldMatrix`: corre justo antes de dibujar, cuando la cámara ya está en su sitio.
- **Teclado y mando de consola**: con algo abierto, Tab y las flechas van de botón en botón e Intro o Espacio pulsan. En el mando, los palos andan y miran, A usa, B salta (o cierra), X deja lo que se lleve en la mano, Y enciende la linterna y Start pausa. Se prueba con `pruebas/teclas-y-mando.cjs`.

### Añadido por la tarde del 29 (la misma 0.8)

- **Los carteles esperan a la letra de la casa** antes de pintarse. Si alguno iba ajustado al milímetro con la letra del sistema, que es más estrecha, hay que mirarlo otra vez.
- **El papel de láminas se recorta solo** a lo que se ha usado al terminar de construir. `papel` en la ficha ya solo es el tope.
- **La linterna baja** mientras se tiene algo en la mano, para no quemarlo.
- **Lo suelto se suelta**: al salir de un sitio el motor libera sus texturas, también las de los materiales de `S.propio`. Lo que pinte la tarjeta en un `WebGLRenderTarget` lo suelta quien lo hizo, con `S.alAcabar`.
- **Con un pulgar en el mando**, el otro ya puede pulsar cualquier botón de la historia. Los navegadores no dan `click` a ese segundo dedo: lo da `hud.js`. Un botón que se añada fuera de `.hs` tiene que escuchar `pointerdown`. Se prueba con `pruebas/dedo.cjs`.
- **En un móvil tumbado**, los avisos salen arriba, entre lo que toca hacer y la pausa, y la radio se estrecha para no llegar a los botones. En vuelo no hay botones de andar: solo el de saltar el viaje.
- **Lo tapado ya no se pinta** (`motor/tapas.js`, del hilo de los pecios): una pasada previa de solo profundidad con los triángulos grandes de cada zona, y el cielo después de todo lo opaco. No cambia la imagen. En táctil no se hace. Quien ponga con `S.propio` algo opaco con `depthWrite: false` deja el cielo donde estaba: el motor lo ve solo. `medidas()` cuenta también esos triángulos.
- **La resolución se ajusta en tres segundos** (`motor/cuida.js`), y si bajarla no arregla nada, porque el aparato va a treinta fijos o justo de procesador, vuelve a la buena. Se prueba con `node pruebas/cuida.mjs`.
- **A la Libélula se sube por los dos lados** (`S.libelula` devuelve también `lados`). `pruebas/salidas.js` anda hasta ella desde donde se llega y mira si sale el letrero.
- **De visita**, si el capítulo no dice qué hacer, sale «Vuelve a la Libélula cuando quieras.»

### Añadido al final de la tarde del 29 (la misma 0.8)

- **Texturas finas nuevas** (`motor/detalle.js`): madera con veta y nudos, latón cepillado, tela tejida, piedra con poros… y un tipo más, `'cuero'` (`{ base: 'cuero' }` ya lo lleva). El tipo viaja en 5 bits, así que `obra.js`, `materia.js` y `detalle.js` **van siempre juntos**, lo mismo que `sitios/umbra.js` con `motor/aparte.js`.
- **Las texturas se tejen en otro hilo** (`motor/telar.js`), y un sitio con cuentas largas puede hacerlas durante el viaje: exporta `adelanta({ calidad })` y lánzalas con `motor/aparte.js`. El ejemplo es `sitios/umbra.js`.
- **Mientras un sitio se prepara no se dibuja**, porque dibujarlo detrás del telón obligaba a la página a esperar sombreador por sombreador. Si pintas algo una sola vez con un material tuyo (un mapa, un cielo), ponlo también en una malla vacía con `S.propio`, para que su programa se pida con los demás: así lo hace `modulos/ciudades/comun/pintar.js`.
- **Los pies ya no se cuelan debajo de lo que mide entre 40 y 70 cm** (bancos, mesas bajas, gradas). Antes se entraba andando, y dentro no siempre hay suelo: uno se quedaba encajado o se hundía. Ahora se para en el canto y se sigue a lo largo de él; para subir, se salta. Un escalón que haya que subir andando no puede pasar de 40 cm.
- **`valla()` es de un solo sentido**: empuja siempre hacia dentro, también a quien ya esté fuera. «Dentro» es donde `f(x, z)` sale negativa, como siempre.
- **Si algo deja al capitán metido en una pared** (lo levanta de un asiento, lo coloca un capítulo), vuelve al último sitio bueno en vez de salir por el lado malo. Aun así, mira con `S.sueloEn` antes de llamar a `coloca` en una cuesta: la altura calculada y la malla de choque difieren hasta medio metro.
- **`S.saca(p, r)`** saca una bola de paredes y muebles y dice si tocaba algo. Flotando, Sputnik la usa para no ponerse delante de la cara.
- **`pruebas/al-azar.js`**: diez minutos de juego andando sin rumbo por un sitio, de visita. Apunta dónde se cae uno del mundo, dónde lo dejan metido en algo y dónde se queda encajado, que es lo que los robots de capítulo no ven. Tarda unos veinte segundos: pásala con dos o tres semillas (`&azar=2`).
- **`S.sondeo([[x0, y0, z0], [x1, y1, z1]], { exterior })`**: una rejilla de sondas aparte para un rincón pequeño. La luz de lo que se mueve (personajes, objetos, manos) y la exposición de la cámara salen de esas sondas, y cada zona reparte unas 420 como mucho: si su caja mide 80 metros, quedan a diez unas de otras y todo lo que se mueve sale quemado o a oscuras. Pasaba en la cabina de la Libélula. Con `sondas: false` en la zona grande y un `S.sondeo` donde se está, se arregla. No cambia qué se dibuja ni en qué zona se está. Hay que volver a hornear.
- **Un cuarto elemento en las partes de un móvil**: `S.movil([[g, m, en, { fino, sombra }], …], null, { hornea: true })` manda sobre las opciones del móvil solo en esa parte.
- **Un móvil sin `hornea` se alumbra con una sola sonda, la de su origen.** Si el origen cae dentro de una pared o detrás del tablero, sale negro entero: pon el origen (`en`) donde haya luz y mueve la geometría.
- **No compartas un `S.azar` entre lo que se pinta y lo que se construye.** En el horno no se pinta, así que el azar va por otro lado, salen otros vértices y la luz guardada no casa. Dos semillas: una para la geometría y otra para las láminas.
- **`junta()` no conserva el `uv`**: lo que lleve dibujo se une a mano.
- **`S.sonido.golpe({ …, retraso })`** ya hace caso del retraso, como los demás.
- **`S.objeto({ …, inclina: 0 })`**: cuánto se tumba al cogerlo, en radianes. Con 0, una hoja se ve de frente. Si no se dice, 0,15; y lo que se hizo tumbado (una moneda, un calcetín) o de lado (un libro de la balda) se vuelve solo para verse de cara.
- **Lo que se coge** queda centrado en lo que deja libre su ficha, cabe entero también en un móvil, gira sobre su centro, se dibuja por delante de cualquier pared y le llega la luz de donde está quien lo mira. Si algo va suelto con él, como la aguja de la brújula, se le dice en `objeto.conmigo = [grupo]`. En la mano se ve a un palmo: una textura a tamaño de sala parece una mancha, y pide `grano` de 4 a 8.
- **Un `S.movil` con partes de cristal** sale en dos mallas, lo macizo y el cristal: ya no se pinta lo de atrás por encima de lo de delante. No hay que hacer nada.
- **Las láminas mate conservan el grano del papel; las que brillan (esferas, pantallas, chapas pintadas) son lisas**, para que con una luz fuerte no parezcan de piedra.
- **Pruebas nuevas**: `pasos.mjs` (bordillos, bancos, escaleras y saltos en cuatro gravedades), `solapes.mjs` (que los letreros no se pisen en 290 ventanas) y `alcance.mjs` (recorre un sitio andando y dice a qué no se llega).
- **`relieve` en un material** (1 si no se dice): cuánto bulto lleva el dibujo fino, sin cambiar el dibujo. Una madera con `grano` por debajo de 1, estirada para un mueble muy grande, ya lo baja sola: con el relieve entero, los poros parecían surcos y la pintura, derretida. No hay que hornear nada.

### Añadido la noche del 29 al 30 (la misma 0.8)

**Formas**

- **`tubo(…, { tapas: true })`** y **`torno(…, { tapas: true })`** cierran las puntas. El motor no dibuja el revés de las caras: un tubo abierto que se ve de punta parece un agujero.
- **`fino` puede ser una función** `(x, y, z) → largo` de la arista más larga. Así la malla se hace menuda solo donde la luz cambia deprisa: una bombilla pegada a una pared de caras grandes sale a cuadros, y con esto sale redonda. Ejemplo, las bombillas de `sitios/telmo.js`.
- **Darle la vuelta a una pieza con una escala negativa** le da la vuelta a las caras, no a las normales: se ve, pero alumbrada por detrás. Y la huella de la luz no nota un cambio de orientación, así que `--comprobar` dice que está al día.

**Dos caras en el mismo plano** parpadean al andar. La tarjeta distingue 0,1 mm a 10 metros, 3 mm a 50 y 12 mm a 100: con 3 o 4 mm basta para lo que se ve de cerca, y lo que se ve de lejos necesita más. `pruebas/reves/parpadean.mjs` las saca sin navegador.

**Rendijas**: detrás de unas tablas, un friso o una junta entre dos piezas va siempre algo oscuro (`{ tipo: 'liso', color: '#1a1118' }`, a 1 cm). Sin eso se ve la pared iluminada de detrás, o el cielo, y al andar chispea.

**Luz y materiales**

- **La linterna** tiene un centro suave y un borde que se apaga: ya no quema de blanco la piedra clara.
- **Lo que brilla en el borde de una cara vista de canto** (puntitos blancos sueltos) venía de extrapolar la luz fuera del triángulo. Arreglado en `materia.js` con `centroid`; quien tenga su propio sombreador y le pase por `varying` una luz fuerte, que ponga lo mismo.
- **`liso` con `rugosidad` por debajo de 0,7 pierde el bulto**: el esmalte y la loza parecían metal martillado. Si se quiere de verdad martillado, `chapa`.
- **Una madera con `grano` por debajo de 1** baja su relieve en la misma medida (antes, menos): los poros estirados parecían golpes.
- **El interior de una pantalla de lámpara** lleva la bombilla a un palmo: con un color claro sale un plato blanco. Un tono medio (`#8a6a46`) y `brillo` de 0,15 dejan ver la forma y la bombilla.
- **`S.destellos` grandes**: el resplandor se corta en círculo si su centro queda dentro de una bola. Se pone delante, hacia la cámara.

**Letreros**: el de una cosa pegada a una pared ya no sale por el otro lado. Si el pomo de una puerta entornada queda en la otra sala, a su `S.usar` o `C.usa` le hace falta `margen: 0.45`, o no sale nunca.

**Sonido**: `MEZCLA`, al principio de `motor/sonido.js`, pesa por separado música, voces, fondos, golpes, pasos… para que la historia suene a la altura de la nave (entre −20 y −27 LUFS). Con esa mezcla, una música va bien con `fuerza` de 0,2 a 0,34, un fondo de 0,3 a 0,5 y una campana suelta sobre 0,1. Lo mide `PARTES=1 HASTA=300 node pruebas/oido.cjs "<capitulo.html?…>" salida.json pruebas/c11-linterna.js`.

**Pruebas nuevas, en `pruebas/reves/`.** Sin navegador:

- `node pruebas/reves/piezas.mjs reves|normales sitios/x.js` saca las piezas cerradas que están del revés o con la luz al revés; `quien sitios/x.js 172` dice de qué línea sale una pieza y qué sitio ocupa.
- `node pruebas/reves/parpadean.mjs sitios/x.js ../ciudades/y.js` saca las caras de dos piezas que caen en el mismo plano, se pisan y se ven desde donde se puede estar. Sale con error si hay alguna.

Para `pruebas/foto.cjs`, sobre `banco.html` (ponen la cámara solos en sitios a los que se llega; `window.N` dice cuántas vistas):

- `reveses.js`: de qué piezas se ve el revés. `agujeros.js`: píxeles sueltos entre dos piezas por los que se ve lo de detrás, y cuáles brillan. `chispas.js`: puntos sueltos mucho más claros que lo de alrededor.
- `vistas.js` da la lista de sitios donde ponerse, por si alguien quiere otra prueba.
