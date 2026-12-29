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

2. Una copia de `malkevnia-unificada/` con los ficheros de esta carpeta encima: `construir.py` y los seis de `unificada/`.

3. Construir, sin `--publicar` ni `--artefacto`:

       MALKEVNIA_PIEZAS=/ruta/piezas python3 construir.py --dist /ruta/nave-2.0

Al acabar, la línea `historia: … ficheros, capítulos …` dice qué capítulos han entrado: **los que tengan `listo: true` en `capitulos/indice.js`**, sin tocar nada más. `construir.py` sigue los `import` desde `montaje.js` y se lleva solo lo que hace falta, también de `pecios/` y `ciudades/`. A los capítulos que no están listos les quita el camino, y la radio los da por perdidos. Hay dos ficheros que solo viajan cuando están los trece: son los de `reserva`, en `llevar_historia`, los mismos que aparta `construir.mjs`.

En `version.json` no puede haber nada en `omitidas`, y en `parches_perdidos` solo lo que ya había en la 1.9.9.

## Qué cambia en la capa

- `construir.py`: `llevar_historia` (lo de arriba) y `A_PEDIDO`, las tres carpetas que no se copian enteras. También escribe en `montaje.js` la lista `ALADO`: lo que se va trayendo, sin ejecutarlo, cuando el capitán lleva un par de segundos parado delante del panel.
- `extensiones.js`: la extensión `historia`, que en la portada se llama «Registros del pasillo». `enlaces.js`: `#historia` y `Malkevnia.ir('historia')`.
- `capa.js`: versión 2.0.0, y al volver de un viaje no enciende el sonido si se ha quitado dentro.
- `audio.js`: el ambiente `historia`, en silencio. El sonido de la historia sale por el bus de la nave, con un solo interruptor para las dos.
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
    PARTE=capitulo … --guion $P/aledanos.cjs      un capítulo entero y lo que deja a bordo (también adelanto, sonido, tropiezo, callados, esc, roto y tarjeta; aviso y arranque con su `--antes`)
    … --guion $P/cuaderno.cjs                     el diario, la misión y los logros, con partidas puestas a mano
    … --movil --ancho 844 --alto 390 --antes $P/antes-partida.js --guion $P/pulgar.cjs      en un móvil, lo que se pulsa con un pulgar mientras el otro anda (QUE=viajes, los botones de los demás viajes)
    … --antes $P/antes-partida.js --guion $P/capitulos.cjs      abre cada capítulo desde a bordo (CAPS=vigia,sextante)
    … --antes $P/antes-partida.js --guion $P/salidas.cjs      en cada capítulo, volver andando hasta lo que trae de vuelta (MAPA=1 dibuja desde dónde sale su letrero)
    … --antes $P/antes-trece.js --guion $P/trece.cjs      con las trece hechas, lo que queda, entero (cuenta el final; DESDE=vuelta, como si se cerrara la página al acabar)
    … --guion $P/criba.cjs                        lo que cuesta dibujar el panel desde toda la nave, y si se nota cuando se quita
    CARPETAS=dist-1.9.9,dist-2.0 node $P/arranque.cjs URL_1.9.9 URL_2.0 12      lo que tarda en dejar embarcar, lo que pide y lo que pesa (MOVIL=1 CPU=4 RED=20, como en un móvil lento)
    QUE=parejas node $P/fluidez.cjs URL_2.0       lo que cuesta el panel en cada mirada de un paseo por la nave (NIVEL=bajo MOVIL=1)
    QUE=paseo node $P/fluidez.cjs URL_1.9.9 URL_2.0      el mismo paseo en las dos: ritmo y tirones
    node $P/cortina.cjs URL CARPETA && python3 $P/cortina.py CARPETA      lo que se ve al entrar y al salir, para buscar destellos

En otros navegadores, con `node -r $P/otro-navegador.cjs humo/visita.cjs …` y `NAVEGADOR=webkit`, `firefox` o `chrome`. Lo hace `.github/workflows/nave-2-navegadores.yml`, en la rama `claude/project-thread-e9eanr`, con una nave de prueba que junta `monta-suelta.mjs`. La fluidez, en un Mac de verdad: `nave-2-fluidez.yml`.

`trece.cjs` pide una nave con los trece capítulos en `listo: true`. Si falta alguno, vale con ponérselo en una copia y que su `carga` traiga otro cualquiera: la partida ya lo da por hecho.

Las de la propia nave valen también para la historia: `humo/destino.cjs URL historia`, `humo/esc-pronto.cjs URL historia` y `PARES='historia>modo=atlas'` con `guiones/de-viaje-a-viaje.cjs`.

## Trampas

- **El ratón.** Un viaje que lo captura tiene que haberlo soltado del todo antes de que acabe su `dispose`. Si el aviso llega después, la nave cree que se lo han quitado a ella y abre su pausa.
- **`M.preparada`** no existe cuando se montan las extensiones: se pone justo después del aviso `loaded`.
- **`diario.note`** solo escribe en una anotación que ya existe. Las nuevas se crean con `importJSON({ diario: […] }, { modo: 'fusionar' })`.
- **Los avisos de logros.** El módulo de logros los suelta con cada cambio de viaje, aunque se le haya pedido que esperen. Por eso `montaje.js` se queda con su `hold` mientras se está en la historia y se lo devuelve al volver.
- **Firefox** no vuelve a pedir un módulo que no llegó hasta que se recarga la página. Por eso, si la historia no se abre dos veces seguidas, `montaje.js` dice que se recargue.
- **Dos dedos.** `otroPulgar` da el clic con `detail` a 1, como el de un toque. Un mando que ya responda al apoyar el dedo tiene que hacer caso solo a los clics con `detail` a 0, que son los del teclado; si no, se pulsaría dos veces, y con un dedo también.
- **Rehacer la 1.9.9.** Su `construir.py` copia todas las carpetas de `modulos/`, también `historia`, `pecios`, `ciudades` y `nave-2.0`. Para volver a construirla hay que apartar esas cuatro.
