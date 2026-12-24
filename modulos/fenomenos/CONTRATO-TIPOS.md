# Cómo escribir un fenómeno nuevo

Un fenómeno es un fichero `tipos/<id>.js`. Lo más rápido es copiar `tipos/_ejemplo.js`, que es una plantilla completa, y mirar cómo
construye `ctx` el fichero `fenomenos.js`. Para que salga en menús y en el clima automático, añádelo a `TIPOS` en `fenomenos.js`
(y un icono en `ICONOS`, en `hud.js`); mientras se prueba basta con `init(…, { tiposExtra: ['<id>'] })`.

**Tono**: calma, ciencia ficción contemplativa con fondo púrpura, y fenómenos espectaculares con base física. Todo lo que lee el
capitán va en español con sus tildes; los avisos informan, no asustan.

## Forma del módulo

```js
export default {
  id: '<id>', nombre: 'Nombre en español',
  defaults: { intensidad: 0.7, duracion: 30, aviso: 6 /* y los tuyos */ },
  * previo(semilla) { /* opcional: lo caro, por partes */ },
  crear(ctx, params) { /* se construye todo aquí */ return instancia; },
};
```

`crear` se ejecuta en mitad del vuelo, así que no puede tardar más de unos milisegundos. Lo que cueste más (una textura de ruido, una
malla tallada) se escribe como generador que hace `yield` cada poco, se pide en `crear` con `guardado(clave, hacer)` o, si es de un solo
uso, `tomar(clave, hacer)`, y se adelanta en `previo` con `yield* adelantar(clave, hacer)`; los tres están en `nucleo.js`. El núcleo sabe
de antemano la semilla del próximo fenómeno de cada tipo y va haciendo su `previo` entre fotograma y fotograma, a razón de 3 ms.

`params` = `defaults` más lo que pase quien lo lanza. Comunes: `intensidad` 0..1, `duracion` (s de fase activa), `aviso` (s hasta que
llega a la nave), `semilla` (ya usada para sembrar `ctx.rnd`), `posicion` (Vector3 opcional).

### La instancia

```js
{
  estado: { fase: 'aviso', intensidad: 0, dentro: false, distancia: null, texto: '', foco: null },
  nombre: 'nombre propio de esta instancia (opcional)',
  update(dt, t) {},         // cada fotograma, dt ≤ 0,1 s
  terminar() {},            // despedida: desvanecerse en unos 4 s y llamar a ctx.terminado()
  setCalidad(calidad) {},   // opcional: cambio de calidad en marcha
  dispose() {},             // lo que NO cuelgue de ctx.grupo (lo del grupo lo libera el núcleo)
}
```

Ciclo: `aviso` → `ctx.fase('activo')` → `ctx.fase('disipando')` → `ctx.terminado()`; en total, de 35 a 60 s. El HUD lee `estado` en cada
fotograma: `intensidad` llena la barra, `texto` es la línea corta («Contacto en 6 s»). Al cambiar `dentro`, emite `entrar` o
`salir`. `foco` es el punto del mundo que merece la pena mirar, si lo hay.

## `ctx`

| Miembro | |
|---|---|
| `THREE`, `scene`, `camera`, `renderer` (puede ser null) | Del anfitrión. No toques la cámara y cuelga tus objetos **solo de `ctx.grupo`**, que entra en escena cuando sus sombreadores están compilados. |
| `U` | Unidades del mundo por unidad canónica: **multiplica por `U` toda distancia y tamaño**. La nave mide ~10 U. |
| `nave` | `posicion`, `velocidad`, `rapidez`, `adelante`, `arriba`, `derecha`, `cuaternion`, `radios` (elipsoide del escudo), `centro`, `radio`, `objeto`, `salto` (fotograma de teletransporte), `hiperespacio` (desvanécete y no golpees). Va de 20 a ~400 U/s (vuelo libre 340, turbo 1600, demo 90). |
| `sol` | `{ direccion (hacia la estrella), color, posicion \| null, radio \| null }`. |
| `calidad` | `{ nivel 0..3, nombre, particulas 0,25 \| 0,5 \| 0,8 \| 1 }`. |
| `uniformes` | `uTiempo`, `uPixelRatio`, `uResolucion`: objetos compartidos que van directos a tus materiales. |
| `rnd` | Azar con semilla: `rnd()`, `rango`, `entero`, `signo`, `elegir`, `esfera`, `bola`, `gauss`. Úsalo en vez de `Math.random`. |
| `glsl` | `hash`, `ruido` (simplex 3D), `fbm`, `ruido3DTex` (`fx_tex3`), `logdepth.{vertPars, vert, fragPars, frag}`. Un bucle que lea `fx_tex3` empieza en `uCero` (lo declara `ruido3DTex` y vale siempre 0): si no, en Windows tarda decenas de segundos en compilar. |
| `util` | Todo `nucleo.js`: `clamp, lerp, suave, amortiguar, envolvente, puntoDelante, distanciaDeLlegada, base, enKm, unir, texturaBrillo, texturaRuido3D, texturaRuido2D`… Las texturas son compartidas: no las liberes. |
| `emitir(tipo, detalle)`, `fase(nombre)` | Evento propio; cambio de fase. |
| `avisar(texto, nivel, { clave, cuenta, duracion, titulo, sonido })`, `quitarAviso(clave)` | Aviso del HUD. `nivel`: `info`, `precaucion`, `peligro`. `{cuenta}` en el texto se sustituye por la cuenta atrás. |
| `medidor(clave, 0..1 \| null, { etiqueta, color, orden, formato })` | Barra del panel; `null` la quita. |
| `impacto({ punto, intensidad, color, material, normal, sacudida })` | Golpe a la nave: onda en el escudo, sacudida, viñeta, gasto de escudos, sonido y evento. |
| `colision(punto, radio)` | Esfera contra el escudo: `null` o `{ punto, normal, profundidad }`. |
| `escudo.impacto(punto, color, intensidad)`, `escudo.carga(color, intensidad)` | Solo la onda; brillo sostenido (llámalo cada fotograma). |
| `sacudir`, `destello`, `interferencia`, `onda`, `tinte` | Efectos de pantalla. `tinte` se mantiene hasta que lo pongas a 0. |
| `luz(posicion, color, intensidad, alcance)` | La única `PointLight` compartida, pedida en cada fotograma. **No añadas luces**: cambiar su número recompila todos los materiales del anfitrión. |
| `sonido(nombre, params)`, `pan(punto)` | Puntuales: `impacto, roce, rayo, descarga, pulso, rugido, llamarada, alarma, baliza, crujido, cometa`. Sostenidos, con `nivel` y en cada fotograma: `viento, zumbido, geiger, plasma, hielo`. No pidas un puntual en cada fotograma. |
| `luego(seg, fn)` | Ejecuta `fn` dentro de `seg` segundos de simulación. |
| `antesDeRenderizar(fn(renderer, camera))` | Justo antes de cada render, con la cámara definitiva (para renderizar a un búfer propio). Empieza cuando el fenómeno ya está preparado y a la vista. |
| `aparte(escena)` | Escena que dibujas por tu cuenta en `antesDeRenderizar`: así también se compila y se estrena antes de que el fenómeno salga. |
| `terminado()` | Has acabado: el núcleo te retira y libera. |

## Piezas listas

- `particulas.js`: `crearEstelas` (polvo que se estira con la velocidad), `crearChispas` (reserva de chispas), `crearNubes` (bruma blanda),
  `crearHalos` (brillos redondos en puntos del mundo).
- `volumen.js`: `crearVolumen(ctx, { glsl, uniforms, … })` para gas volumétrico a baja resolución y `muestreador(ctx)` para leer en
  JavaScript la misma densidad que ve la pantalla.
- `rayos.js`: `crearRayos(ctx, …)` y `pulso(t, semilla)`, los relámpagos con sus golpes de retorno.
- `roca.js` y `pecio.js`: geometría y material de roca; casco, restos y contenedores.

## Reglas de dibujo

- **Todo `ShaderMaterial` lleva los chunks de `glsl.logdepth`**, en el vértice después de `gl_Position` y en el fragmento al empezar. El
  vuelo libre usa profundidad logarítmica y el universo no.
- Salida lineal en HDR, sin tone mapping ni gamma. Por encima de ~1 entra en el bloom.
- Brillos aditivos: `transparent: true, depthWrite: false`. Volúmenes grandes con `renderOrder` bajo.
- Nada más allá de ~50 000 U de la nave. Lo cercano, en coordenadas relativas a la nave (las del mundo llegan a 1e5).
- Las cintas y colas que miran a la cámara necesitan apagarse cuando se ven de punta, cuando están muy cerca y cuando son más
  finas que un píxel; si no, salen púas y destellos.
- Todo se crea en `crear`: ni materiales ni geometrías en `update`. Sin `requestAnimationFrame`, DOM ni AudioContext propios.
- Presupuesto: 60 fps a 1080p en un portátil medio con `alta`, unas 15 llamadas de dibujo y menos de 1 ms de CPU. `baja` tiene que
  ser claramente más barata.

## Probar

```sh
node pruebas/snap.mjs --tipo <id> --t 3,8,15,25 --cam detras,lado,cabina --hoja 1 [--v 340 --calidad baja --semilla 7]
node pruebas/vida.mjs --tipos <id> --semillas 3,8 --v 90,340 --calidad baja
```

Cámaras: `detras`, `lado`, `frente`, `cabina`, `lejos`, `arriba` y `libre` (`--extra "cp=x,y,z&cm=x,y,z"`). Comprueba los momentos
importantes desde dos cámaras, a 90 y 340 U/s, en `baja` y `ultra`, sin avisos en la consola y hasta el evento `fin`.
