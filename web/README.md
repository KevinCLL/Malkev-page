# La Malkevnia · nueva malkevnia.com

La web de Malkev como una nave espacial: cada sección es una sala. Astro en modo
servidor (Node) + PostgreSQL, empaquetado en Docker para su servidor Hetzner.

> Estado: **en preparación**. La web en vivo sigue siendo la de Jekyll (raíz del repo,
> GitHub Pages). Esta carpeta está excluida de Jekyll en `_config.yml`.

## Arrancar en local

```bash
cd web
npm install
npm run dev          # http://localhost:4321
```

Sin base de datos ya funciona: la bitácora sale del módulo `modulos/bitacora/posts.json`.
Para probar con PostgreSQL:

```bash
cp .env.example .env               # cambia POSTGRES_PASSWORD
docker compose up -d --build       # web en 127.0.0.1:4321 + PostgreSQL
docker compose exec web node scripts/seed.mjs   # carga la bitácora en la BDD
```

## Salas y rutas

Casi todas las salas son sitios de la **nave unificada** (`modulos/nave-unificada/`): su página
la abre a pantalla completa, directamente en esa sala. Lo que aún no está dentro de la nave se
monta como **módulo suelto**. Si falta lo que toca montar, la página enseña "Sala en obras".

| Ruta | Sala | Qué se monta |
| --- | --- | --- |
| `/` | Puente de mando (portada) | página Astro, con el plano de la nave para entrar en cada estancia |
| `/nave` | Paseo por la nave en 3D | nave, desde el puente |
| `/bitacora`, `/bitacora/<slug>` | Bitácora del capitán | páginas Astro (API del catálogo, PostgreSQL o `bitacora/posts.json`) |
| `/sala-de-juegos` | Las Kallax con los juegos de mesa | nave `#sala=juegos` |
| `/sala-recreativa` | Máquinas recreativas | nave `#sala=recreativa` |
| `/sala-de-proyeccion` | Filmoteca | nave `#sala=proyeccion` |
| `/biblioteca` | Libros y manga | nave `#sala=biblioteca` |
| `/ordenador` | Ordenador de a bordo | nave `#sala=ordenador` (sin nave, una terminal Vue mínima) |
| `/camarote` | Camarote del capitán | nave `#sala=camarote` |
| `/plano` | Plano de la nave | nave `#plano` |
| `/rumbo` | El universo de Malkevnia | nave `#modo=universo` |
| `/vuelo-libre` | Pilotar la nave | nave `#modo=vuelo` |
| `/cartografia` | Otros sistemas estelares | nave `#modo=sistema` |
| `/planetario` | El sistema de la nave, en órbita | nave `#modo=orbitas` |
| `/atlas` | Mundos exóticos, uno a uno | nave `#modo=atlas` |
| `/superficies` | Otros mundos, a pie | nave `#modo=superficie` |
| `/paseo-espacial` | Fuera de la nave, con el traje | nave `#modo=paseo` |
| `/planetas` | Planetas procedurales | módulo `planetas-procedurales` · `demo.html` |
| `/museos` | Museos de las aficiones | módulo `planetas-hobby` · `index.html` |
| `/sala-de-maquinas` | Reactor y soporte vital | nave `#sala=maquinas` |
| `/esclusa` | Compuerta al exterior | nave `#sala=esclusa` |
| `/consola` | Panel de administración (`/admin` del catálogo) | — |

Un fragmento en la URL de la web pasa tal cual a lo que monta la sala: `/nave#museo=thalassa` aterriza
en ese museo, `/sala-recreativa#recreativas-flipper` sienta al visitante en esa máquina y
`/planetas#duna` abre ese planeta. La nave avisa por `postMessage` de por dónde va el visitante
(`{ fuente: 'malkevnia', evento, detalle }`, con los eventos `room` y `mode`) y la URL y el título de
la web le siguen: al recargar o compartir la dirección se abre en el mismo sitio. En los modos a
pantalla completa, `detalle.enlace` es el fragmento que vuelve a ese mundo
(`/superficies#superficie-brasa`). Los sitios sin ruta propia quedan como `/nave#sala=pasillo` o
`/nave#museo=thalassa`. Los módulos sueltos no avisan: la web copia el fragmento de su dirección
(`/planetas#duna`, `/museos#thalassa`). Si un módulo navega a una página de la web, esa página sale
del iframe; para incrustarla a propósito, añade `?embebido` a su URL.

El registro está en [`src/lib/salas.ts`](src/lib/salas.ts) (sin dependencias, se puede
importar desde las pruebas). Cada ruta tiene su página en `src/pages/<ruta>.astro`.
Rutas extra: `/feed.xml` (RSS), `/sitemap.xml`, `/api/salud` (salud para Docker:
`{ estado, baseDeDatos, catalogo }`) y redirecciones 301 desde las URL antiguas
(Jekyll `/blog/AAAA/MM/DD/slug/`, `/blog.html`, `/archivo.html`; WordPress `/?p=…`).

### La nave se carga una vez

Cargar la nave cuesta unos segundos, así que se hace una vez por visita. La web cambia de página sin
tirar el documento (`<ClientRouter />` de Astro) y solo sustituye `#pagina`. El iframe de la nave va
fuera, en `#nave-viva`: en la portada o leyendo una entrada se queda dormida, sin dibujar ni sonar, y
al volver a una sala se despierta y va allí. De eso se ocupa
[`src/scripts/nave-viva.ts`](src/scripts/nave-viva.ts), con dos funciones que ofrece la nave:
`Malkevnia.ir('sala=juegos')` y `Malkevnia.dormir(true)`. Con una build que no las traiga, cada
página carga la nave de nuevo.

Además se adelanta: en cuanto el ratón se posa en un enlace a la nave, o lo pulsa, empieza a cargarse
dormida. No antes, porque comparte hilo con la página que se está viendo y mientras carga la para a
ratos. En las visitas siguientes eso no se nota, así que a quien ya ha embarcado se le carga nada más
abrir la portada; si abre tres seguidas sin embarcar, se vuelve a esperar al ratón. Con el dedo, en
un equipo justo o si el navegador pide ahorrar datos, se carga al entrar.

A quien ya ha embarcado alguna vez también se le ahorra pulsar EMBARCAR: le vale el clic con el que
elige la sala. El navegador lo recuerda unos segundos, y sin él no dejaría capturar el ratón, así que
si la nave no está lista a tiempo queda el botón. También queda al abrir la página por su dirección o
al volver a ella con «atrás».

Dormida ocupa memoria, así que a los 20 minutos se suelta. En pantallas táctiles, a los 3, y también al
entrar en `/planetas` o en `/museos`, que son otra escena 3D.

Como el documento no cambia, los `<script>` de una página se ejecutan solo la primera vez que se entra
en ella: lo que haya que hacer en cada visita va en el evento `astro:page-load`.

## Módulos

Los demás hilos del proyecto construyen cada pieza en 3D como un **módulo**: una carpeta
`/mnt/project-files/modulos/<nombre>/` con su página y sus ficheros, sin build. El hilo "Unificar
todos los módulos en la nave" los junta en `nave-unificada`. Para traer la última versión:

```bash
npm run modulos:sync     # /mnt/project-files/modulos → web/modulos
```

Copia solo lo que piden las salas del registro (la nave unificada y los módulos sueltos) y las
entradas de `bitacora/posts.json`, que leen las páginas Astro. Quita lo que ya no usa ninguna sala
y deja fuera capturas, pruebas y scripts de generación. A los módulos sueltos les pone los nombres y
los textos de la biblia de lore (`/mnt/project-files/lore/`); a la nave se los pone su construcción.

Las salas los piden con la versión en la dirección, `/modulos/~<versión>/<nombre>/…`, y el navegador los
guarda para siempre: en la segunda visita no pregunta por ninguno de los casi doscientos ficheros de la
nave. La versión sale del contenido de `web/modulos/` y cambia sola con cualquier fichero. Sin ella, en
`/modulos/<nombre>/…`, pregunta cada vez y recibe un 304 si no han cambiado.

Lo que se edita en la consola cambia también a bordo, sin construir otra nave. Con el catálogo detrás, la web contesta a
los ficheros de datos de la nave con lo que hay en él; sin catálogo, o si no contesta, valen los de su build.

| Fichero de `nave-unificada/` | Qué lleva | Quién lo contesta |
| --- | --- | --- |
| `modulos/bitacora/posts.json` | Las entradas de la bitácora 3D y del ordenador de a bordo | `src/lib/bitacora.ts` |
| `datos/filmoteca.js` | Las películas del cine | `src/lib/coleccion.ts` |
| `modulos/libreria-3d/libreria-datos.js` | Los libros y mangas de la biblioteca | `src/lib/coleccion.ts` |
| `modulos/kallax-3d/kallax-data.js` | Las cajas de las dos Kallax, cada una en su hueco | `src/lib/coleccion.ts` |
| `modulos/ordenador-abordo/datos-base.js` | Dónde está cada juego, para el ordenador | `src/lib/coleccion.ts` |

Lo que ya traía la build conserva sus portadas, que van empaquetadas en ella, hasta que el capitán ponga otra en la ficha.
De momento las portadas del catálogo solo se ven en el cine: en la biblioteca y las Kallax, lo nuevo sale con una dibujada.

> **Ojo con el tamaño del repo.** La nave son unos 38 MB, casi todo láminas de portadas, y cada
> versión nueva de una lámina se queda en el historial de git. Sincroniza cuando haya algo que
> enseñar, no en cada cambio, y fusiona este trabajo en `master` con **squash** para que solo quede
> la última copia.

## Seguridad

`src/middleware/` añade a todas las respuestas `Content-Security-Policy: frame-ancestors 'self'`
(solo nuestras salas pueden meter la web en un iframe), `X-Content-Type-Options: nosniff` y
`Referrer-Policy`. Los secretos (`DATABASE_URL`, `CATALOGO_API_URL`) se leen al arrancar con
`astro:env` y nunca quedan dentro de `dist/`.

## Base de datos

La fuente de verdad será la **API del catálogo** (hilo de base de datos y panel, PR #4,
`packages/catalogo`): define `CATALOGO_API_URL` y de ahí salen la bitácora y la colección de la nave. El esquema
propio de `db/migrations/` es provisional y se retirará cuando el catálogo entre en
el `docker-compose.yml`.

Migraciones SQL en `db/migrations/`, aplicadas en orden por `npm run db:migrate`
(el contenedor lo hace solo al arrancar). Tablas: `entradas` (bitácora),
`comentarios` y `piezas` (juegos de mesa, videojuegos, películas, series, libros, manga).

## Despliegue

Ver [DESPLIEGUE.md](DESPLIEGUE.md).
