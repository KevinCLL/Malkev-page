# Encargo común para los equipos de tipos (segunda vuelta)

Proyecto: La Malkevnia, la web personal de Malkev reimaginada como una nave espacial tranquila que cruza el espacio (estética sci-fi serena, tonos púrpura, nada de cyberpunk agresivo). Hay un generador de planetas "normales" (rocoso, oceánico, gaseoso…). Malkev ha pedido **mundos mucho más fantasiosos y creativos**: "¡Vuélvete loco! ¡Dale a tope!", con lunas, zonas gravitatorias distintas y **civilización visible**. Son 42 tipos en 7 familias; 19 ya están hechos y pulidos a medias, los otros 23 siguen siendo un archivo provisional.

## Dónde trabajas

Carpeta raíz (la llamaremos `ME`): `/home/user/Malkev-page/modulos/mundos-exoticos/`

- `ME/CONTRATO-TIPOS.md`: **léelo entero primero**. Es la interfaz exacta que debe cumplir cada tipo.
- `ME/mundos-exoticos.js`: el núcleo (semilla, nombres, lore genérico, lunas, anillos, atmósfera volumétrica, civilización orbital, registro). Léelo para ver qué hace ya por ti y qué recibe `ctx`. **No lo edites.**
- Un tipo ya hecho de otra familia como listón de calidad y de estilo de código: `ME/tipos/tormentas.js`, `ME/tipos/hueco.js` o `ME/tipos/cristalino.js`.
- `ME/tipos/<id>.js`: **solo puedes escribir los archivos de tu equipo**. No toques los de otros, ni `tipos/index.js`, ni el núcleo, ni `dev/` fuera de tu carpeta. Si echas en falta algo del núcleo, resuélvelo dentro de tu archivo y dilo en tu informe.
- Borradores, guiones y capturas tuyas: solo dentro de `ME/dev/wip-<tu-equipo>/`.
- **No uses git.** Las copias de seguridad y los commits los hace el coordinador.
- El disco puede perderse: escribe cada tipo en su archivo en cuanto funcione, no lo dejes todo para el final.

## Cómo probar (Chromium headless con WebGL por software)

```bash
cd ME
node dev/shot.cjs --tipo geoda --seeds a1,b2 --views front,night,top,side,far --out dev/wip-A/shots
node dev/shot.cjs --tipo geoda --seeds a1 --q "detail=baja&civ=4&lunas=8&lightColor=ff8855" --out dev/wip-A/shots
node dev/shot.cjs --tipo geoda --seeds a1 --q "dispose=1" --out dev/wip-A/shots
# hoja de contacto (una sola imagen con muchas capturas; lo más rápido para comparar)
node dev/hoja.cjs --tipos geoda --seeds a1,b2,c3,d4,e5,f6 --views front,night --cols 4 --w 480 --h 360 --n 2 --out dev/wip-A/geoda.jpg
node dev/specs.mjs 400 geoda     # valida textos, superficie, determinismo y coste de spec()
```

- Con `--tipo`/`--tipos` solo se cargan esos archivos: un error de otro equipo no te afecta.
- Imprime ✓/✗, errores de consola y de compilación GLSL, draw calls, triángulos y tiempo. Código de salida 1 si hay errores.
- **Mira las capturas** con la herramienta Read. Itera hasta que cada tipo sea precioso e inconfundible a primera vista de cerca (`front`), de noche (`night`) y de lejos (`far`).
- La máquina solo tiene 4 núcleos y la compartís 7 equipos: una sola tanda de capturas a la vez por equipo, `--n 2` como mucho, tamaños de 480×360 u 800×600, y nada de bucles largos. Cada orden debería terminar en un minuto.
- Otros parámetros del banco: `t=` (segundos simulados, para ver la animación en otro instante), `cam=x,y,z`, `light=x,y,z`, `dist=`, `temp=`, `lock=1`, `moons=0`, `bloom=0`.

## La imagen: HDR con brillo

El banco y la galería pintan en HDR y luego aplican brillo (bloom), compresión suave de altas luces y tramado (`ME/postpro.js`). Consecuencias:

- Lo que de verdad emite luz (lava, relámpagos, ciudades, juntas, estrellas interiores) debe pasar de 1.0 en lineal (1.2–2.5): ahí florece. Las superficies iluminadas normales deben quedarse por debajo de ~0.8; si medio planeta supera 0.8 la imagen se vela.
- Con `bloom=0` (así se verá dentro de la nave) tiene que seguir quedando bien.
- `base.col(h,s,l)`/`ctx.col` trabajan en el espacio lineal y **salen mucho más claros** que un HSL de CSS. Para paletas usa `base.hsl(h,s,l)`/`ctx.hsl`, que es el HSL de siempre (sRGB).
- `visual.atmo` acepta también `warm: 0xff8844` (color del terminador; por defecto se calcula solo).
- `ctx.UTIL_GLSL` (opcional) trae `mxRelieve(N, Pw, altura, k)` (relieve sin tangentes), `mxLinea(d, ancho)` (líneas suavizadas que no parpadean de lejos) y `mxDetalle(p, frecuencia)` (apaga el detalle más fino que un píxel). Evita el ruido de píxeles sueltos y el moiré en `far`.

## Lo que se espera de cada tipo

1. **Visual espectacular y fantasioso**, con identidad propia y reconocible incluso en `far`. Shaders procedurales (sin texturas externas) y geometría propia cuando aporte: silueta, cosas que sobresalen, capas, partículas. Animación sutil y calmada (nada frenético: es una nave chill).
2. **Variedad por semilla**: 2-5 subvariantes con nombre propio (`meta.extras.Variante`), varias paletas por variante y parámetros estructurales que cambien de verdad la silueta o la composición. Que dos semillas del mismo tipo no parezcan la misma foto. Alrededor de un 25 % de paletas en púrpuras/magentas/lavandas; el resto, variadas y ricas.
3. **Cara nocturna con interés** y **civilización visible** cuando el nivel es ≥ 2, creciente hasta el 5 y con sentido en tu mundo (no solo puntitos: puentes, torres, faroles, canales, puertos, cúpulas…). El núcleo ya pone satélites y anillo habitado en niveles 4-5 (`noOrbitalCiv: true` si dibujas tu propia versión).
4. **Textos en español** con el tono de la web: cálido, poético, con humor tranquilo y guiños a hobbies (juegos de mesa, videojuegos, cine, libros, manga), nunca grimdark. Mínimos: ≥ 6 `descripcion`, ≥ 5 `lugares`, ≥ 4 `leyendas`, ≥ 4 `civFrases`, ≥ 6 `epitetos`, 2-4 `extras` con datos propios (claves en español). Datos físicos coherentes (temperatura, gravedad, día, habitabilidad, atmósfera, radio, rango de lunas, pesos de civilización). `meta.superficie` completa.
5. **Calidad técnica**: cero errores o avisos de consola; `dispose` limpio (todo con `ctx.track`, también cada `InstancedMesh`); luz siempre desde `uLightDir`/`uLightColor` (prueba `light=` y `lightColor=` distintos); sin `Math.random`; nada de `modelMatrix` en fragment shaders; `#include <colorspace_fragment>` al final de cada fragment shader.
6. **Coste**: esto corre en portátiles y móviles. Por píxel de superficie, como mucho ~40 evaluaciones de `snoise` en `alta`, ~20 en `media`, ~10 en `baja` (un `voronoi` cuenta como 4, `fbm(p,5)` como 5). Como mucho ~8 llamadas escritas a `fbm`/`ridged`/`voronoi` por shader (en Windows cada una alarga la compilación). Triángulos: ≤ 250 k en `alta`, ≤ 80 k en `media`, ≤ 25 k en `baja`. Baja lo que haga falta con `ctx.detail` (usa `defines` para las octavas).
7. Prohibido recrear mundos, personajes o diseños con marca registrada de obras existentes. Inspírate en conceptos genéricos.

## Orden de trabajo

1. Primero los tipos que faltan (los que en tu encargo salen como **nuevos**): de uno en uno, escribe, prueba, pule y sigue con el siguiente.
2. Después repasa los **recuperados** de tu familia con ojo crítico (hoja de 6 semillas en `front` y `night`, más `far`, `civ=0`, `civ=3`, `civ=5`, `detail=baja`, `dispose=1`): arregla lo que se vea pobre, sucio, plano, confuso, velado o repetido entre semillas, y los avisos de `dev/specs.mjs`. Vienen de una versión anterior con otra atmósfera y sin brillo HDR, así que puede tocar reajustar intensidades.

## Informe final (breve)

Para cada tipo: 1-2 líneas de cómo se ve y qué subvariantes tiene. Después: problemas conocidos y sugerencias para el núcleo. Nada más.
