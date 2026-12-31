# La nave 2.0: la historia, unida a la nave

Lo que hay que cambiar en la nave unificada 1.9.9 para que la historia de las trece sondas se juegue desde a bordo. **La 1.9.9 no se toca**: la 2.0 se monta aparte, a partir de una copia.

Aquí están los siete ficheros de la capa que cambian, enteros, y `cambios.diff` con lo que cambia en cada uno. La parte de la historia vive con ella, en `modulos/historia/`:

| Fichero | Qué hace | Cuándo se baja |
|---|---|---|
| `montaje.js` | El panel del pasillo, lo que se ve y se oye alrededor, entrar y volver | con la nave (30 KB) |
| `abordo.js` | Abre la historia encima de la nave y la cierra: sonido, ratón, calidad, carga | al ir al panel |
| `cuaderno.js` | El diario, la misión, los cuatro logros y el punto de la mesa del puente | cuando ya se ha estado dentro |

## Montarla

1. Una carpeta de piezas, con esta forma (valen enlaces a otras carpetas):

       piezas/nave-3d  piezas/universo-3d  piezas/lore
       piezas/modulos/…            los de la 1.9.9
       piezas/modulos/historia     con todo lo suyo, y estos tres ficheros
       piezas/modulos/pecios  piezas/modulos/ciudades

2. Una copia de `malkevnia-unificada/` con los ficheros de esta carpeta encima: `construir.py`, `empaqueta.py` a su lado y los seis de `unificada/`.

3. Construir, sin `--publicar` ni `--artefacto`:

       MALKEVNIA_PIEZAS=/ruta/piezas python3 construir.py --dist /ruta/nave-2.0

Al acabar, la línea `historia: … ficheros, capítulos …` dice qué capítulos han entrado: **los que tengan `listo: true` en `capitulos/indice.js`**, sin tocar nada más. `construir.py` sigue los `import` desde `montaje.js` y se lleva solo lo que hace falta, también de `pecios/` y `ciudades/`. A los capítulos que no están listos les quita el camino, y la radio los da por perdidos. Hay dos ficheros que solo viajan cuando están los trece: son los de `reserva`, en `llevar_historia`, los mismos que aparta `construir.mjs`.

En `version.json` no puede haber nada en `omitidas`, y en `parches_perdidos` solo lo que ya había en la 1.9.9.

### Los módulos, juntos

Una versión de un artifact admite **512 ficheros**, y la nave con los trece capítulos sueltos son 720. Por eso, al final, `empaqueta.py` junta los módulos de `historia/`, `pecios/` y `ciudades/` en 29 ficheros: uno con el cuarto y el motor (`historia/abordo.js`), uno por capítulo, el del viaje y pocos más. Quedan 485. En las carpetas de origen no cambia nada: se sigue escribiendo cada módulo en su fichero. Las cuentas que un sitio hace en otro hilo van dos veces, en su fichero y dentro del capítulo: si se corta la red de camino, la página las hace ella y se llega igual.

- Cada módulo se hace la primera vez que alguien lo pide, una sola vez y después de los que necesita, igual que suelto.
- No se junta lo que la nave pide antes de entrar (`montaje.js`, `cuaderno.js`) ni lo que abre un hilo aparte (`new URL('./x.js', import.meta.url)`), que se lleva dentro lo que importe.
- Si un módulo usa una forma de `import` o `export` que no conoce, la construcción se para y dice en qué fichero.
- Para depurar, `--suelta` la monta sin juntar. En un artifact no cabe.

### Prepararla para publicar

    MALKEVNIA_PIEZAS=/ruta/piezas python3 construir.py --dist /ruta/nave-2.0 --artefacto /ruta/artefacto

No publica nada: deja la carpeta lista y dice cuántos ficheros van. Si no caben, se para. En `artefacto-pendiente.json` deja:

- `tandas`: los envíos para `publish_files`, ya repartidos en lo que admite cada uno (256 ficheros y 64 MiB). El primero lleva `index.html` y crea el artifact; los demás van a ese mismo, con su `slug` y la `base_version` que devuelva el anterior. **Entre el primero y el último la página está a medias.**
- `quitar`: lo que hay que quitar de la versión anterior, si la hay.

La 2.0 está en https://claude.ai/artifact/Xp2tCs9nVpdyQLKJk3ZWVR (`slug` f98346ff-0ef2-4709-99ae-759dfe61c4c4), privada y aparte de la 1.9.9. La página se llama «La Malkevnia 2.0» (`--titulo` para otro nombre), y su descripción está en `construir.py`, en `buscar`. Después de publicar, `--artefacto /ruta/artefacto --anotar VERSIÓN` apunta lo publicado en `artefacto-publicado-2.0.json`, y la vez siguiente solo salen los ficheros que cambien. Es otro fichero que el de la 1.9.9 a propósito: son dos artifacts.

## Qué cambia en la capa

- `construir.py`: `llevar_historia` (lo de arriba) y `A_PEDIDO`, las tres carpetas que no se copian enteras; al final, `empaquetar`. También escribe en `montaje.js` la lista `ALADO`: lo que se va trayendo, sin ejecutarlo, cuando el capitán lleva un par de segundos parado delante del panel.
- `extensiones.js`: la extensión `historia`, que en la portada se llama «Registros del pasillo». `enlaces.js`: `#historia` y `Malkevnia.ir('historia')`.
- `capa.js`: versión 2.0.0, al volver de un viaje no enciende el sonido si se ha quitado dentro, y suelta el viaje del todo: antes, el último se quedaba entero en memoria hasta abrir otro.
- `audio.js`: el ambiente `historia`, en silencio. El sonido de la historia sale por el bus de la nave, con un solo interruptor para las dos. Y `cuidarParametros`, antes del primer sonido: que Safari no cierre la página él solo (en «Trampas»).
- `paneles.js`: la historia, entre los viajes que preparan ellos mismos sus paneles.
- `hud.js`: `otroPulgar`. Con un pulgar en la palanca, los navegadores no dan `click` al toque del otro, y el plano, la pausa, los logros, el reloj y el sonido solo escuchan eso. Se lo da él, en toda la nave y en los viajes, con las reglas de un clic de verdad, para que nada se pulse dos veces.

## Lo que guarda en el navegador

- `malkevnia.historia.v1`: la partida. Es de `historia/partida.js`; aquí solo se lee.
- `malkevnia.historia.ajustes`: los ajustes de la pausa de la historia, menos el sonido, que es el de la nave.
- `malkevnia.historia.panel`: si ya se ha entrado, si ya ha salido el aviso del pasillo, cuándo se acabó cada capítulo y cuáles están ya en el diario. Una línea que se borra del diario no vuelve.

## Para cambiar un texto

Los de los sitios del diario, la misión y los logros están al principio de `cuaderno.js`, uno por línea. Si un capítulo cambia el nombre de su sitio o lo que se trae, se cambia ahí. Ninguno cuenta cómo acaba nada, y del capítulo que no se ha jugado no se enseña ni el nombre.

## Probarla

Con `humo/visita.cjs` de la nave, desde la carpeta de `malkevnia-unificada/`, y la 2.0 servida (`node pruebas/servidor.mjs CARPETA PUERTO`):

    P=…/modulos/nave-2.0/pruebas
    node humo/visita.cjs URL --preset bajo --antes $P/antes.js --guion $P/union.cjs          entra, juega el principio, sale a medias, vuelve y sigue
      … --movil --ancho 844 --alto 390            en un móvil        DIRECTO=1 … --hash historia     por el enlace
      HASTA=vueltas VUELTAS=10 …                  entra y sale diez veces, y dice la memoria
    PARTE=capitulo … --guion $P/aledanos.cjs      un capítulo entero y lo que deja a bordo (también adelanto, sonido, tropiezo, callados, esc, roto y tarjeta; aviso y arranque con su `--antes`; pestana, que nada suene de fondo en otra pestaña, ni en los viajes; vuelve, que el sonido vuelva tras una llamada, y con `--antes $P/antes-iphone.js` como en un iPhone; juntos, lo mismo con la historia abierta: dentro suena solo ella y al salir, la nave; cortado, que se llegue a un capítulo aunque se corte la red al salir, con `CAPS=id,id`; sinsitio, que un sitio que falla al abrirse devuelva al cuarto; suelta, que al salir a la nave no se quede en memoria el último sitio, solo en Chrome)
    … --guion $P/cuaderno.cjs                     el diario, la misión y los logros, con partidas puestas a mano
    … --movil --ancho 844 --alto 390 --antes $P/antes-partida.js --guion $P/pulgar.cjs      en un móvil, lo que se pulsa con un pulgar mientras el otro anda (QUE=viajes, los botones de los demás viajes)
    … --antes $P/antes-partida.js --guion $P/capitulos.cjs      abre cada capítulo desde a bordo (CAPS=vigia,sextante)
    … --antes $P/antes-partida.js --guion $P/salidas.cjs      en cada capítulo, volver andando hasta lo que trae de vuelta (MAPA=1 dibuja desde dónde sale su letrero)
    … --antes $P/antes-trece.js --guion $P/trece.cjs      con las trece hechas, lo que queda, entero (cuenta el final; DESDE=vuelta, como si se cerrara la página al acabar)
    … --guion $P/entera.cjs                       la partida completa, seguida y sin recargar, con los robots de modulos/historia/pruebas/: unos 13 minutos (CADA=3 sale a la nave cada tres capítulos; DESDE=, HASTA=, solo un tramo)
    MIN=12 … --antes $P/antes-cuenta.js --guion $P/uso.cjs      un rato largo de uso normal y con sonido, sin entrar en la historia: si la página sigue abierta y cuántos sonidos tiemblan en cada sitio (también para la 1.9.9)
    … --guion $P/criba.cjs                        lo que cuesta dibujar el panel desde toda la nave, y si se nota cuando se quita
    CARPETAS=dist-1.9.9,dist-2.0 node $P/arranque.cjs URL_1.9.9 URL_2.0 12      lo que tarda en dejar embarcar, lo que pide y lo que pesa (MOVIL=1 CPU=4 RED=20, como en un móvil lento)
    QUE=parejas node $P/fluidez.cjs URL_2.0       lo que cuesta el panel en cada mirada de un paseo por la nave (NIVEL=bajo MOVIL=1)
    QUE=paseo node $P/fluidez.cjs URL_1.9.9 URL_2.0      el mismo paseo en las dos: ritmo y tirones
    node $P/cortina.cjs URL CARPETA && python3 $P/cortina.py CARPETA      lo que se ve al entrar y al salir, para buscar destellos

En otros navegadores, con `node -r $P/otro-navegador.cjs humo/visita.cjs …` y `NAVEGADOR=webkit`, `firefox` o `chrome`. Lo hace `.github/workflows/nave-2-navegadores.yml`, en la rama `claude/project-thread-e9eanr`, con una nave de prueba que junta `monta-suelta.mjs`. La fluidez, en un Mac de verdad: `nave-2-fluidez.yml`. La partida entera en Safari, con la nave de los trece capítulos montada allí: `nave-2-safari.yml`. Que miles de sonidos no cierren la página, en dos Mac y en Linux: `nave-2-cierre.yml`.

Si `entera.cjs` dice que la memoria crece, `VUELCO=carpeta` guarda una foto de todo lo que hay en ella tras cada capítulo, y `node $P/vuelco.mjs ANTES DESPUÉS` dice qué hay de más y quién lo sujeta. `robots.cjs` es lo que comparten las pruebas que juegan con los robots de la historia: también con los módulos juntos, los robots usan los mismos del juego (`window.__trae`).

`trece.cjs` pide una nave con los trece capítulos en `listo: true`. Si falta alguno, vale con ponérselo en una copia y que su `carga` traiga otro cualquiera: la partida ya lo da por hecho.

Las de la propia nave valen también para la historia: `humo/destino.cjs URL historia`, `humo/esc-pronto.cjs URL historia` y `PARES='historia>modo=atlas'` con `guiones/de-viaje-a-viaje.cjs`.

## Trampas

- **El ratón.** Un viaje que lo captura tiene que haberlo soltado del todo antes de que acabe su `dispose`. Si el aviso llega después, la nave cree que se lo han quitado a ella y abre su pausa.
- **`M.preparada`** no existe cuando se montan las extensiones: se pone justo después del aviso `loaded`.
- **`diario.note`** solo escribe en una anotación que ya existe. Las nuevas se crean con `importJSON({ diario: […] }, { modo: 'fusionar' })`.
- **Los avisos de logros.** El módulo de logros los suelta con cada cambio de viaje, aunque se le haya pedido que esperen. Por eso `montaje.js` se queda con su `hold` mientras se está en la historia y se lo devuelve al volver.
- **Firefox** no vuelve a pedir un módulo que no llegó hasta que se recarga la página. Por eso, si la historia no se abre dos veces seguidas, `montaje.js` dice que se recargue.
- **Dos dedos.** `otroPulgar` da el clic con `detail` a 1, como el de un toque. Un mando que ya responda al apoyar el dedo tiene que hacer caso solo a los clics con `detail` a 0, que son los del teclado; si no, se pulsaría dos veces, y con un dedo también.
- **La memoria.** Una lista a nivel de módulo que guarda la `S` de un sitio (o algo que la lleve dentro) sujeta el sitio entero, con sus texturas, hasta recargar la página. Con un `WeakMap` cuya llave sea `S`, no.
- **Safari y los sonidos que tiemblan.** Cuando acaba lo que está conectado a un parámetro (`lfo.connect(osc.frequency)`), el hilo del sonido de Safari suelta el parámetro; si ya no lo tiene nadie más, el hilo de la página lo borra mientras el otro aún lo tiene apuntado, y la página se cierra. `cuidarParametros` no deja que se borren: guarda los últimos 4096 a los que se ha conectado algo, en todos los módulos y solo en Safari y en el iPhone. No hay que hacer nada al escribir un sonido nuevo; aun así, mejor que lo que hace temblar acabe antes que lo que tiembla, porque eso ya lo evita por sí solo. Hasta la 2.0.3 los guardaba veinte segundos: se cerró una partida de diecinueve, y si el sonido se para más que eso y vuelve, como al bloquear la pantalla, se cierra a la primera. `pruebas/temblor.mjs` lo provoca: en un Mac, sin nada que lo evite, tarda dos segundos.
- **Otra pestaña y las llamadas.** Al esconderse la página, `unificada/audio.js` calla todos los contextos de sonido, también uno que se despierte entonces: la campanita de un logro volvía a encender toda la nave. Al volver suena lo de antes. Un iPhone deja además el sonido en `interrupted`, que no es `suspended`, y a veces no vuelve con `resume()` si no se para antes, o dice que suena y su reloj no avanza: `alVolver` lo mira al verse otra vez la página y con el primer toque. Está probado con un iPhone fingido (`PARTE=vuelve`), no con uno de verdad.
- **Rehacer la 1.9.9.** Su `construir.py` copia todas las carpetas de `modulos/`, también `historia`, `pecios`, `ciudades` y `nave-2.0`. Para volver a construirla hay que apartar esas cuatro.
