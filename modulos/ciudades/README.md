# Ciudades de los pueblos vecinos

Tres sitios que se recorren a pie, por fuera y por dentro, con el motor de `modulos/historia/`. Cada uno es un fichero con `ficha` y `construir(S)` (véase `CONTRATO-SITIOS.md`) y su luz horneada al lado.

| Sitio | Qué es | Luz |
|---|---|---|
| `coro.js` | Coro de Thalassa: plaza, cinco interiores y tres cúpulas sueltas que se acercan a torno | `coro.luz.json` |
| `corona.js` | Corona de Vidrio, sobre Verdalia: muelle, 108 m de calle bajo cristal, sala de juegos, vivero, mirador con tres visores y asamblea | `corona.luz.json` |
| `caravana.js` | Campamento de la Caravana, en Duna Violeta (en obras) | `caravana.luz.json` |

## Verlo

    node modulos/historia/pruebas/servir.mjs 8123
    http://localhost:8123/modulos/historia/banco.html?sitio=/modulos/ciudades/coro.js

## Hornear la luz

    node modulos/historia/horno/hornear.mjs modulos/ciudades/coro.js

Tarda unos dos minutos y medio. Hay que repetirlo si cambia la geometría, un color o una lámpara: el motor avisa si la luz no es de esa obra.

## Dibujos propios que valen para otros

- `mar.js`, `cielo.js`: mar con olas y cielo con nubes, lunas y una ventana (`ventana: [x, y, z]`).
- `planetas.js`: una luna que llena el suelo, un gigante gaseoso cerca y los brazos de un anillo que se pierden.
- `vidrio.js`, `plantas.js`: cristal que refleja y se ve barato, y macizos de plantas de nueve especies que solo se dibujan finos de cerca.
- `comun/pliego.js`: coloca los carteles sin desperdiciar papel, para no pasar de una textura de 2048. `comun/reparto.js`: parte un sitio largo en tramos, para no pintar lo que queda lejos.
- `criaturas.js`: cetáceos, bancos de peces y cangrejos. `arboles.js`: vecinos de la Concordia, que andan con sus raíces, miran, se inclinan y votan con una hoja.
- `telas.js`, `efectos.js`, `comun/cabos.js`: banderas, humo, haces, cáusticas y cuerdas que se tensan.

## Lo que usa la historia

**Coro.**

- Puntos: `sonda` (agua de la sala de ensayo) y `publico` (las gradas). Sucesos: `cabo {id, k}`, `mirada`, `oeste`, `silencio`, `concha`, `cupula`.
- `piezas.cabos.{norte, este, oeste}`: `k` de 0 a 1, `puesta`, `pon(k)`, `toca()`, `nombre`, `torno` y `nudo`. `piezas.conchas`, `piezas.vecinos`.
- `piezas.cantores[i]`: `canta(fuerza, hz)`, `gesto(fuerza)` (lo mismo sin sonar) y `q`, con su sitio y cuánto asoma. `piezas.organo[i]`: `{ en, hz, luz(k) }`, un tubo.
- `piezas.mar`: el del pozo y el de fuera (`altura`, `nota`, `uniformes`). `piezas.noche(k, seg)` va de día (0) a noche (1), y `piezas.calla(k)` deja la ciudad en silencio. Las lámparas de la sala de ensayo son el grupo de luz `sala`: `S.luces.poner('sala', k, seg)`.
- `piezas.silencio`: `{ grupo, luz }`, la concha de los silencios que está sin estrenar, suelta por si alguien se la lleva. `piezas.bola`: `{ grupo, luz, punto(k), va(k) }`, la que marca por dónde va la partitura.

**Corona.**

- Puntos: `sonda` (mirador), `hueco` (el sitio vacío de la carta), `vecinos` (seis puntos de la calle), `silla` (la del capitán en la Mesa Larga), `asamblea`, `nave`.
- `piezas.visores` (también por nombre: `.verdanza`, `.anillo`, `.luna`): `yaw`, `pitch`, `libre`, `usando`, `dir()`, `apunta(yaw, pitch, seg)`, `hacia(punto)` y `pivote`. `piezas.visores.suelta()` aparta el ojo. Con `libre = false`, ese visor no se puede usar.
- `piezas.trazos`: hasta cuatro rayas de luz sobre la carta del suelo. `pon(i, desde, hasta, k, ancho)` y `luz(i, k)`.
- `piezas.asamblea`: `votos`, `abre`, `vota(i)`, `cae(i, desde)`. `piezas.tablero`: la partida de la Mesa Larga. Con `asamblea.abierta = false` no se puede votar; `responde(i)` recibe el voto de quien visita y `suelo(x, z)` da la altura de las gradas.
- `piezas.vecinos.<nombre>`: `habla(seg)`, `mira(punto)`, `inclina(0…1)`, `pos`. `piezas.pausa(k, seg)` tapa los soles; `piezas.esperaPausa()` hace la merienda entera. `piezas.calla(1)` deja la ciudad en silencio y `calla(0)` la devuelve.
- `arbol.callado = true` quita su «Saludar a…» mientras un capítulo lo hace hablar, y `arbol.quedo = true` lo para donde está. `piezas.vivero` son los cinco de la escuela y el charco; `piezas.bandos`, los cuatro de la Mesa Larga. Con `piezas.sinPausa = true`, el quiosco no puede empezar una pausa por su cuenta.
- `corona/hojas.js`: montones que se apartan, hojas que vuelan hasta la mano y una lluvia de votos, en una sola malla. `corona/atrezo.js`: el guante, la pieza, el sombrero, el barquito, el taburete y el lápiz sobre la carta. Los pone el capítulo 13, no el sitio.
- Sucesos: `visor {id, yaw, pitch, abre?, fin?}`, `voto`, `jugada`, `marcador`, `silla`, `pausa {empieza}`, `saludo`, `medirse`, `riego`, `brotes`, `ducha`, `ascensor`.

## Trampas

- Todo lo que se ponga con `S.pieza` tiene que estar igual en el horno y en el navegador. Con un `if (S.horno)` de por medio, los vértices no cuadran, la luz guardada se descarta y la ciudad abre con una provisional; solo lo dice un aviso de la consola («la luz de … no casa»). Lo que solo sirve para dar luz va en una zona que no se enseña nunca, como la `gota` de la Corona.
- Un disco hecho con un anillo interior de radio casi cero deja rayas en el suelo: el centro tiene que ser un punto.
- Una cuerda que se estira escalando el móvil sale plana. Para eso está `comun/cabos.js`.
- Con la espuma blanca, la luz rebota tanto que los interiores quedan planos: paredes a 0,45 y lámparas a la mitad.
- Las funciones de color reciben coordenadas del mundo, no de la pieza.
- El `brillo` de `S.sonido.musica` va en hercios (unos 560): con 0,4 no se oye nada.
- El papel de la Corona va casi lleno. `comun/pliego.js` pinta las láminas grandes al 86 % para que quepan las de la sonda y el recuerdo de cada capítulo.
- Lo que se usa y está metido en su propia caja de choque (un tiesto, un pedestal) necesita `atraves: true`, o no hay forma de apuntarle.
- Dos piezas con el mismo contorno y distinto número de lados se cortan en dientes de sierra. Una, cinco centímetros mayor.
- Una pared donde se corta el sol va en cuadros iguales (`pasadizo({ paso: 0.13 })`): con triángulos al azar, la sombra sale a escalones.
- Lo que está lejos y no lleva luz horneada necesita `grupo: 'sol'` para apagarse de noche.
