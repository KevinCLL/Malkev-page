# Unir la historia a la nave · versión 2.0

29 de diciembre de 2026. Lo que hay que hacer para que las trece sondas se jueguen desde dentro de La Malkevnia, y lo que no se puede tocar mientras tanto.

> Esto destripa la historia, igual que `GUION.md` y `GUION-FINAL.md`. A Malkev no se le cuenta nada de lo que pasa: ni en el chat, ni en la lista de tareas, ni en la descripción de nada.

## Lo que no se toca

- La 1.9.9 se queda como está: su enlace, `/mnt/project-files/modulos/nave-unificada/`, `/mnt/project-files/malkevnia-unificada/`, `/mnt/project-files/nave-3d/` y los módulos que lleva dentro. Se trabaja en una copia propia, se construye con `MALKEVNIA_PIEZAS=<la copia>` y nunca con `--publicar` ni `--artefacto`.
- No se crea ni se actualiza ningún artifact. Cuando esté, lo monto yo en uno aparte.
- Nada de pruebas en el ordenador de Malkev: ha dicho que ya avisará.
- `motor/`, `historia/`, `personajes/` y los capítulos son de otros hilos. Lo que falte ahí se pide, o se manda el parche.

## La puerta

Por dentro ya está hecha: es el cuarto de escucha (`sitios/cuarto.js`), un compartimento que nadie recordaba detrás de un panel del pasillo. Falta el panel, por fuera.

- **Dónde.** En la pared del pasillo de la nave, en un tramo sin puertas, sin cuadros y sin nada que usar cerca. `layout.json` y `nave-3d/README.md` tienen las medidas. Que quepa en la pared sin moverle nada a nadie.
- **Cómo es.** Un panel como los de al lado, con un tornillo de menos y un dedo mal encajado. Por la rendija sale luz ámbar que late cada 7,3 s (el compás del reactor). En la moqueta, unos pelos morados: Sputnik duerme dentro desde hace meses. Cuando ya se ha entrado una vez, se queda entornado.
- **Cómo se descubre.** Se puede encontrar solo, desde el primer minuto. Si no, un rato después de embarcar y con el capitán libre (`!M.modal`), un aviso corto, una sola vez: «Se oye rascar en el pasillo.» Que no salga en mitad de un viaje, un juego o una lectura.
- **Al usarlo.** `M.addInteract`: «Mirar detrás del panel» la primera vez, «Entrar al cuarto de escucha» después. Con una partida a medias, «Seguir con la historia».

## Cómo se abre

Un fichero nuevo, `modulos/historia/montaje.js`, según el contrato de la nave (`/mnt/project-files/malkevnia-unificada/CONTRATO.md`, apartados 2, 3 y 5), y su línea en la copia de `unificada/extensiones.js`. El ejemplo de cómo se arranca la historia es `pagina.js`; lo que devuelve `crearHistoria` ya trae `start`, `stop`, `dispose`, `scene`, `camera` y `renderer`.

- `M.modos.entrar('historia', { lienzo: true, crear })`. Calidad: `alta`→`alto`, `media`→`medio`, `baja`→`bajo`. El motor ajusta solo su resolución: `rendimientoPropio: true`.
- El sonido sale por `M.audio.context()` y `M.audio.bus()`. La historia pone todo el suyo, también el fondo: el ambiente de la nave se calla mientras dura.
- Un solo menú de pausa, el de la historia, y un solo sitio por donde salir. Mira qué hacen a la vez Esc, el «⟵ Volver a la nave» de la capa y el botón de pausa del móvil; que no salgan dos.
- En el móvil manda el control táctil del motor. El de la nave se aparta y vuelve al salir.
- Al salir, el capitán aparece delante del panel, mirando al pasillo, con todo como lo dejó.
- Enlace directo: `#historia`.

## Que no pese

- Mientras no se vaya al panel, la nave no pide **ni un fichero** de la historia, y el arranque no tarda ni un milisegundo más que el de la 1.9.9. Compruébalo contando peticiones y comparando las dos.
- Todo entra con `import()` al abrir. Cuando el capitán se queda cerca del panel se pueden ir trayendo los ficheros, sin compilar nada (nota de memoria `adelantar-un-viaje`).
- Entrar y salir diez veces seguidas no deja memoria sin soltar ni contextos 3D abiertos.
- `construir.py` tiene que llevarse todo lo que la historia va pidiendo: los `import()` de los capítulos y los `new URL('….luz.json', import.meta.url)`. `construir.mjs`, en esta carpeta, ya lo hace para la página suelta: aprovéchalo. Solo cuentan los capítulos con `listo: true`.

## Lo que se queda a bordo

- **Diario.** Una línea al acabar cada capítulo, con la voz del capitán, en `M.logros.diario.note`. `H.M.on('historia', e => …)` avisa con `{ evento: 'capitulo', id }`. Corta, sin contar el final de nada y según `/mnt/project-files/lore/08-estilo.md`. Que no se repita si se vuelve de visita.
- **Logros y misión.** Una misión para la historia entera y pocos logros: uno al entrar al cuarto por primera vez, uno al volver con la primera, uno a la mitad y uno al acabar. Lo que aún no se ha visto no enseña ni el nombre.
- **Al acabar del todo** (`P.d.final`): en la mesa holográfica del puente hay un punto más, sin nombre. Lo demás de ese capítulo lo llevo yo en el cuarto.
- La partida la guarda `historia/partida.js` con su clave. No hagas otra.

## Cómo sé que está

1. Con un robot, en ordenador y en móvil: embarcar, encontrar el panel, entrar, el prólogo, sintonizar a Farolillo, salir a la nave a medias, volver a entrar y seguir.
2. Lo mismo entrando con `#historia`.
3. Las pruebas de humo de la nave (`humo/` y `qa/`) pasan igual que en la 1.9.9.
4. Sin avisos en la consola, y sin un fotograma en negro al entrar ni al salir.

Déjalo en tu rama y copia `montaje.js` a `/mnt/project-files/modulos/historia/` y lo que cambies de la capa a `/mnt/project-files/modulos/nave-2.0/`, con un README corto de cómo se construye. No esperes a tener los trece capítulos: con los que ya hay se puede hacer todo.
