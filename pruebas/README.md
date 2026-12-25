# Pruebas de la nueva malkevnia.com

Lo que se comprueba en cada pull request (`.github/workflows/ci.yml` y `navegadores.yml`) y cómo lanzarlo en tu ordenador.

| Parte | Qué mira | Cómo se lanza |
| --- | --- | --- |
| Lint y tipos | Fallos probables en todo el JavaScript, TypeScript y Vue del repo | `npm run lint` y `npm run tipos` |
| Unitarias | Las pruebas de cada paquete de `packages/` | `npm test` en el paquete |
| Extremo a extremo | La web de verdad en Chromium, en Firefox y en el motor de Safari, también como un iPhone: portada, cada sala, bitácora, direcciones antiguas, consola del capitán y que lo que se edita en ella cambie en la nave | `npm run e2e` |
| Nave y módulos 3D | Al entrar por la ruta de cada sala y embarcar, la nave arranca, dibuja, no da errores, no pide nada a otros servidores y te deja en esa sala. En Linux y en Windows | `npm run modulos` |
| Otros navegadores | Lo mismo en Firefox, en el motor de Safari y como un iPhone, cuando cambia algo de la nave | `NAVEGADOR=firefox npm run modulos` |
| Lighthouse | La portada sigue siendo ligera, rápida y accesible | `npm run lighthouse` |
| Fluidez | Los fotogramas por segundo de cada sala, en un ordenador con tarjeta gráfica (en el CI no la hay) | `npm run fluidez` |
| Carga | En qué se va el tiempo hasta estar a bordo y hasta que se abre cada viaje, en la primera visita y en la segunda | `npm run carga` |
| Comparar | Cuál de dos naves carga antes en un mismo ordenador | `npm run comparar` |
| Recorrido | Anda sola por toda la nave, en una ventana de verdad, y dice qué causa cada salto | `npm run recorrido` |
| Páginas | Del clic en una sala de la portada a estar dentro, y de una página a otra con la nave ya cargada | `npm run paginas` |
| Portada | Si se nota en ella que la nave se está cargando detrás | `npm run portada` |
| Paneles | Los parones con la página libre: qué prepara Chrome la primera vez que pinta un panel, y qué panel es | `npm run paneles` |
| Cuadros negros | Baja a los planetas y busca píxeles rotos y bloques que se quedan en negro | `npm run cuadros` |
| Sombreadores | Cuáles tardan en compilarse, sala por sala | `npm run sombreadores` |
| Docker | El despliegue de `web/DESPLIEGUE.md`, con las imágenes y los docker-compose de verdad | `npm run docker` |
| Arranque | `node probar`, en Linux y en Windows, también con un Node antiguo: arranca desde cero, guarda lo escrito y se cierra bien | `npm run arranque` |
| Web actual | malkevnia.com (Jekyll) sale idéntica y no publica nada de lo nuevo | solo en el CI |

Todo se lanza desde esta carpeta (`pruebas/`), salvo las unitarias.

## Preparar

Hace falta Node 22.23.4 o posterior, y Docker para PostgreSQL y las pruebas de despliegue.

```bash
cd web && npm ci && npm run build && cd ..
cd packages/catalogo && npm ci && npm run build && cd ../..
cd pruebas && npm ci && npx playwright install chromium
```

Las pruebas usan la web ya construida: si cambias algo en `web/` o en el panel del catálogo, repite su `npm run build`.

## Extremo a extremo

Necesitan dos bases de datos **de usar y tirar**: las pruebas escriben en ellas.

```bash
docker run -d --name malkevnia-pruebas-db -p 127.0.0.1:5499:5432 -e POSTGRES_PASSWORD=pruebas postgres:17-alpine
docker exec malkevnia-pruebas-db createdb -U postgres web
docker exec malkevnia-pruebas-db createdb -U postgres catalogo

export DATABASE_URL=postgres://postgres:pruebas@127.0.0.1:5499/web
export CATALOGO_DATABASE_URL=postgres://postgres:pruebas@127.0.0.1:5499/catalogo
npm run e2e                     # la web lee de su PostgreSQL
FUENTE=catalogo npm run e2e     # la web lee del catálogo, como irá en producción

docker rm -f malkevnia-pruebas-db
```

Playwright arranca y para los servidores él solo. Delante pone `lib/proxy.mjs`, que manda al catálogo las mismas rutas
que el Caddy del servidor (`/admin`, `/api/v1` y `/uploads`). Al empezar se publica una entrada testigo: si aparece en
la bitácora, la web está leyendo de verdad de la base de datos y no de su copia de reserva.

En el CI, la web que lee del catálogo se prueba también en Firefox y en el motor de Safari, en una ventana y como un iPhone. Para hacerlo
aquí, `npx playwright install firefox webkit` una vez y, delante de la orden, `NAVEGADOR=firefox`, `webkit` o `iphone`.

`npm run informe` abre el último informe, con capturas de lo que falle.

## Nave y módulos 3D

```bash
FUENTE=json npm run modulos                    # todas las salas
FUENTE=json npm run modulos -- -g biblioteca   # solo una
```

Se entra como el visitante: por la ruta de cada sala (`/biblioteca`, `/rumbo`…), con lo que monta dentro de su iframe.
En las de la nave unificada se pulsa EMBARCAR y hay que aparecer donde dice la ruta: en esa sala, en el universo, a los
mandos o con el plano abierto. No hay que apuntar nada en ninguna lista: las salas salen de `web/src/lib/salas.ts`, y
si llega a `web/modulos/` un módulo que no monta ninguna, se prueba con su `demo.html`.

Van sin tarjeta gráfica (WebGL por software), así que esto no mide el rendimiento; solo que la escena arranca, dibuja,
no pierde el contexto, no escribe errores y no pide nada a otros servidores. El informe lleva una captura de cada una.

En Windows no es la misma prueba repetida: allí los navegadores dibujan con Direct3D, que compila los sombreadores a su
manera. Uno grande puede tener la página parada un minuto aunque en Linux o en un Mac salga al momento: con más de 25 s, falla.

`arranque.spec.ts` mira la pantalla de inicio: el clic en EMBARCAR no se pierde aunque llegue antes que la nave, y si falta una pieza o
el navegador tiene el 3D apagado, lo dice.

`cuadros-negros.spec.ts` cuida de que no vuelvan los cuadros negros. Entra en cada viaje y comprueba que ningún sombreador se
libra de la red que tiene la nave para los píxeles rotos (`unificada/sano.js`). También mueve el borde de la ventana, porque
cambiar de tamaño un lienzo lo borra: si se hace después de pintar, ese fotograma sale en negro (`unificada/lienzos.js`).

`a-bordo.spec.ts` usa todo lo que hay en las salas como quien entra: va andando hasta cada cosa, mira que el rótulo ofrezca esa
y no la de al lado, pulsa la E, prueba a andar con ello abierto y sale con Esc. También mira que ningún aviso de logro tape el
título de lo que se abre. No pinta nada, y así va a 60 fotogramas por segundo sin tarjeta gráfica.

`cine.spec.ts` se sienta en una butaca, busca una película en la cartelera, la proyecta y se levanta, con la escena pintándose. Lo
que escribe lleva letras que fuera de la cartelera hacen andar o abren la ayuda y el diario.

`nave-viva.spec.ts` comprueba que la nave se carga una sola vez por visita: al salir a leer una entrada se queda dormida, sin
pintar, y al entrar en otra sala se despierta en ella.

`rotulos.spec.ts` compara punto por punto los rótulos, pantallas y carteles que la nave pinta mientras carga. Con más de cuatro
núcleos los pinta en otro hilo (`unificada/grabadora.js`), y un fallo ahí no da ningún error: solo un letrero en blanco o con otra
letra. Las máquinas del CI tienen cuatro, así que en esta prueba, y en Linux en todas, el navegador dice tener ocho
(`lib/prueba3d.ts`). En las demás de Windows dice la verdad: se prueban los dos caminos. Con `NUCLEOS=0`, en Linux también.

`puertas.spec.ts` pinta cada puerta dos veces, la segunda con las piezas en el orden contrario. Si cambia algún punto, es que dos piezas
ocupan el mismo sitio y parpadean al pasar.

`bocadillos.spec.ts` atraviesa a los cinco tripulantes mientras hablan: su bocadillo, que es un panel oscuro, tiene que medir siempre lo mismo
en la pantalla.

`tarjeta.spec.ts` le quita el 3D a la página, como cuando se reinicia la tarjeta gráfica. En un ordenador la nave tiene que seguir donde
estaba. En un móvil, que gasta menos memoria porque suelta las imágenes ya pintadas, se vuelve a cargar en la misma sala.

`compas.spec.ts` prueba el paso que la nave se marca en pantallas de 240 Hz o más (`unificada/compas.js`). El navegador de las pruebas
va siempre a 60, así que usa uno de mentira: con él se ve que dibuja siempre igual de seguido y que nada la deja parada.

### En otros navegadores

Cuando cambia algo de la nave, `.github/workflows/navegadores.yml` la abre también en Firefox, en el motor de Safari y como un iPhone,
donde todos los navegadores son Safari por dentro.

```bash
NAVEGADOR=webkit FUENTE=json npm run modulos -- humo-webgl     # con iphone, como en uno
NAVEGADOR=firefox FUENTE=json npm run modulos -- humo-webgl    # en Windows; en Linux hace falta una ventana:
CON_VENTANA=1 NAVEGADOR=firefox FUENTE=json xvfb-run -a -s "-screen 0 1280x800x24" npm run modulos -- humo-webgl
```

Un Mac de verdad encuentra cosas que en Linux no salen: allí Safari dibuja con Metal, y si la tarjeta gráfica tarda 15 segundos en
contestar le quita el 3D a la página. Se lanza a mano, desde la pestaña Actions del repo, porque GitHub no siempre tiene uno libre.

## Fluidez

Con la web abierta (`node probar`), en un ordenador con tarjeta gráfica:

```bash
npm run fluidez                      # todas las salas, unos 5 minutos
npm run fluidez -- biblioteca        # solo una
```

Usa el Chrome o el Edge instalados, sin abrir ninguna ventana. En cada sala embarca, da una vuelta mirando alrededor y
saca una tabla: fotogramas por segundo, el peor, lo que tarda cada uno en el procesador y en la tarjeta, y la calidad que
ha elegido la nave. Para ir a 60 por segundo, ninguno de los dos puede pasar de 16,7 ms. En `superficies` baja al planeta y
corre medio minuto.

## Carga

`npm run carga` entra con un perfil vacío, vuelve a entrar con lo que guardó el navegador y abre cada viaje. De cada tramo
dice cuándo se puede embarcar, lo que se descarga, los parones de más de 100 ms y qué módulo y qué función se llevaron el
tiempo. `(program)` es el navegador por dentro: casi siempre, esperando a la tarjeta gráfica.

De los primeros segundos ya a bordo cuenta cada parón de más de 60 ms, cuándo cae y qué se hacía. Ahí Chrome termina de preparar lo
que enseña por primera vez, y eso solo se ve bien en una ventana: `npm run carga -- --ventana --a-bordo 10 --viajes ''`.

`npm run comparar -- --a http://… --b http://…` dice cuál de dos naves carga antes. Las abre por parejas, una detrás de otra, porque de
un ordenador a otro la misma nave puede tardar el doble: lo que cuenta es la diferencia dentro de cada pareja. Cada una la sirve su
web: `MODULOS_DIR=… PORT=4491 node dist/server/entry.mjs`, desde `web/`. «A bordo» es el primer fotograma de la nave ya dibujado por la
tarjeta, no cuando la página lo manda. Con `--perfil` cuenta además qué tuvo parada la página y en qué andaba la tarjeta.

## Recorrido

```bash
npm run recorrido                      # la nave entera, los menús y los viajes: unos diez minutos
npm run recorrido -- salas menus       # solo esas partes, o un viaje: universo, paseo…
npm run recorrido -- superficie --mundo vergel--rocio --viaje 40   # un minuto andando por ese planeta
npm run recorrido -- paseo --visitante carpeta   # y otra vez con la misma carpeta: quien vuelve otro día
npm run recorrido -- paseo --prisa     # sin los tres segundos en la esclusa, que es donde el paseo se va preparando
```

Lo más parecido a sentarse delante. Abre una ventana, embarca y anda sola de sala en sala: cruza las puertas, mira
alrededor, usa algo de cada sala, abre los menús y hace los viajes. No captura el ratón, así que se puede seguir con otra
cosa; lo que falsea la medida es taparla entera o minimizarla.

Apunta cada fotograma que llega tarde, también los de unas centésimas de segundo, que son los que se notan como un saltito, y
al final los agrupa por causa: la pieza que se entretuvo, una puerta, un sombreador nuevo, la tarjeta. «El paso tiembla» es
cuánto varía lo que se avanza de un fotograma al siguiente andando en línea recta; por debajo del 5 % no se nota.

De cada parón de más de 50 ms dice además qué función se llevó el tiempo y qué sombreadores se estrenaron en ese fotograma, con un
`*` en los que se compilaron ahí mismo. En los parones «libres» la página no hacía nada: la tarjeta termina de preparar un sombreador
que se dibuja por primera vez, o Chrome prepara los suyos para un panel que aún no había enseñado. Los guarda en su perfil, así que
con el mismo `--visitante` la segunda vez no deberían salir. Con `--sin-ventana`, Chrome puede frenar él solo en Windows: un parón
libre solo es de fiar si también sale con ventana.

El perfil del procesador queda en un `.cpuprofile`, que se abre en Chrome (Rendimiento), y `node fluidez/pila.mjs <perfil>
getProgramParameter` dice quién llamó a esa función cada vez. Apuntarlo frena un poco la página; con `--sin-perfil` se mide sin él.

Al final van los avisos y los errores de la consola del navegador, con el sitio donde salieron. En Windows hay cosas que la tarjeta
se niega a pintar sin que falle nada: solo se notan ahí.

Una tabla dice cuánta memoria se lleva la nave al embarcar, en cada viaje y al volver: la de la página, la de todos los procesos
del navegador y, en Windows, la de la tarjeta gráfica. En la última fila ya se ha tirado lo que no se usa: si al acabar queda
bastante más que al embarcar, algo no se suelta.

## Páginas

`npm run paginas` entra en la web por la portada y elige una sala: enseguida, con el ratón ya puesto en ella medio segundo o dos,
y con el teclado. Dice cuándo se ve la nave, cuándo se está dentro y si la portada se paró mientras tanto. Después va de una sala
a otra pasando por la portada, con la nave ya cargada.

Con `--portada 2,5` mira la portada esos segundos sin tocar nada antes de elegir. A quien ya ha embarcado alguna vez la nave se le
carga sola al abrirla, así que ahí se hace pasar por uno de ellos.

`npm run portada` dice si eso se nota: cuánto tarda la portada en atender mientras la nave se carga detrás y cuánto se para la imagen.
Son cosas distintas, porque las estrellas y los motores se mueven aunque la página esté ocupada. La visita 1, con el navegador recién
instalado, dice cómo sería cargársela también a quien entra por primera vez.

## Paneles

```bash
npm run paneles                                   # embarcar y los ocho viajes: medio minuto cada uno
npm run paneles -- paseo atlas --segunda          # solo esos, y otra vez con el mismo perfil, como quien vuelve otro día
npm run paneles -- universo --fenomenos asteroides,erupcion --detalle   # y qué compila Chrome al salir cada aviso
```

Para los parones «libres» del recorrido. Chrome compila un programa suyo la primera vez que pinta un tipo de panel (un cristal, una
esquina que recorta, algo que se funde) y mientras tanto no enseña nada nuevo. Entra en cada viaje con el perfil vacío, graba lo que
hace el proceso de la tarjeta gráfica y dice cuántos programas se compilan detrás de la cortina y cuántos ya a la vista, que son los
que se notan. De cada parón a la vista dice en qué se fue el tiempo y qué acababa de aparecer en pantalla.

En un ordenador sin tarjeta cada programa tarda unas milésimas y no para nada, pero se cuentan igual: con `--detalle` sale cada uno,
qué se estaba dibujando y qué acababa de aparecer. En Linux necesita una ventana, aunque sea de mentira:
`xvfb-run -a -s "-screen 0 1920x1080x24" npm run paneles -- atlas`.

Se arreglan enseñando antes una copia del panel, casi transparente, debajo de la cortina (`unificada/paneles.js`). Un mismo cristal
son varios programas: a medio fundir o ya quieto, moviéndose, cerca del borde de la pantalla. Lo que está a `opacity: 0` o tapado
del todo no se pinta, así que tampoco se prepara.

## Cuadros negros

```bash
npm run cuadros                               # baja a todos los planetas de la lanzadera
npm run cuadros -- vergel--rocio universo     # solo a un planeta y a un viaje
npm run cuadros -- --todo                     # también los demás viajes y las salas
```

En una tarjeta gráfica, `pow` de un número negativo, `normalize` de un vector nulo o dividir entre cero dan un valor roto
(NaN o infinito). Un solo píxel así, al pasar por el resplandor, sale como un cuadrado negro de media pantalla. Mira cada
fotograma y, si encuentra uno, guarda su imagen y la anterior, dónde estaba la cámara y qué sombreador pinta el píxel.

El navegador dibuja por software en un ordenador sin tarjeta, y ahí esas cuentas salen bien. Para buscarlos así:

```bash
npm run cuadros -- --estricto --sin-red --pantalla 401x225 --calidad alto universo vuelo
```

`--estricto` hace las cuentas como Direct3D. `--sin-red` quita la red con la que la nave cambia por nada cualquier píxel roto
antes de que se vea (`unificada/sano.js`): sin ella sale el sombreador que hay que arreglar.

Casi todos son un `varying` elevado a algo que no es un entero: `pow(1.0 - vUv.y, 1.6)`. En el borde de un triángulo, el
multimuestreo lo saca un poco de 0 o de 1. Se arregla ahí mismo: `pow(clamp(1.0 - vUv.y, 0.0, 1.0), 1.6)`.

## Sombreadores

```bash
npm run sombreadores -- superficies nave     # los de esas rutas, del más lento al más rápido
npm run sombreadores -- 'planetas#duna'      # los de un mundo concreto
```

Con la web abierta. Compila cada programa él solo y dice lo que tarda. Donde importa es en Windows; con
`--angle d3d11-warp` no hace falta tarjeta gráfica.

Direct3D copia cada función en cada sitio donde se llama y despliega los bucles si sabe cuántas vueltas dan. Con eso se
arregla casi todo lo que se atraganta:

- Muchas variantes en un sombreador, elegidas con un `uniform`: un `#define` por variante, y cada programa lleva solo la suya.
- Un bucle corto que llama a una función larga, como las tres alturas de una normal: que empiece en un `uniform` que nadie
  pone, `for (int k = uCero; k < 3; k++)`. No sabe cuántas vueltas son y la copia una sola vez.

## Lighthouse

`npm run lighthouse` usa el Chrome que tengas instalado. Los límites están en `lighthouse/lighthouserc.cjs` y el
informe queda en `informe-lighthouse/`.

## Docker

`npm run docker` construye las imágenes y levanta dos despliegues a la vez: la web con su PostgreSQL y la web con el
catálogo. Usa nombres, puertos (del 4390 al 4392) y volúmenes propios, y al acabar borra solo los suyos, así que se
puede lanzar en el servidor sin tocar lo que esté publicado.

## Si falla en un PR

Entra en el trabajo que sale en rojo. Los informes con capturas están en la página de la ejecución, abajo del todo, en
«Artifacts». Si lo que falla es «Web actual (Jekyll) sin cambios», casi siempre es una carpeta nueva en la raíz del
repo: añádela a `exclude` en `_config.yml` para que no se publique en malkevnia.com.
