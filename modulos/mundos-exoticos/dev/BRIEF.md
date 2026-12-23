# Encargo común para los equipos de tipos

Proyecto: La Malkevnia, la web personal de Malkev reimaginada como una nave espacial tranquila que cruza el espacio (estética sci-fi serena, tonos púrpura, nada de cyberpunk agresivo). Hay un generador de planetas "normales" (rocoso, oceánico, gaseoso…). Malkev ha pedido **mundos mucho más fantasiosos y creativos**: "¡Vuélvete loco! ¡Dale a tope!". Nosotros hacemos 30 tipos de mundos exóticos, 6 por equipo.

## Dónde trabajas

Carpeta raíz (la llamaremos `ME`): `/home/user/Malkev-page/modulos/mundos-exoticos/`

- `ME/CONTRATO-TIPOS.md`: **léelo entero primero**. Es la interfaz exacta que debe cumplir cada tipo.
- `ME/mundos-exoticos.js`: el núcleo (semilla, nombres, lore genérico, lunas, anillos, atmósfera, civilización orbital, registro). Léelo para ver qué hace ya el núcleo por ti y qué recibe `ctx`. **No lo edites.**
- `ME/tipos/<id>.js`: hay un archivo provisional por tipo. **Solo puedes sobrescribir tus 6 archivos.** No toques los de otros equipos, ni `tipos/index.js`, ni el núcleo, ni `dev/`. Si necesitas algo del núcleo, resuélvelo dentro de tu archivo y menciónalo en tu informe final.
- Borradores y capturas tuyas: solo dentro de `ME/dev/wip-<tu-equipo>/`.

## Cómo probar (Chromium headless con WebGL por software)

```bash
cd ME
node dev/shot.cjs --tipo cristalino --seeds a1,b2,c3,d4,e5,f6 --out dev/wip-A/shots
node dev/shot.cjs --tipo cristalino --seeds a1 --views front,night,top,side,far --out dev/wip-A/shots
node dev/shot.cjs --tipo cristalino --seeds a1 --q "detail=baja&civ=4&lunas=8&lightColor=ff8855" --out dev/wip-A/shots
node dev/shot.cjs --tipo cristalino --seeds a1 --q "dispose=1" --out dev/wip-A/shots
```

- Con `--tipo` solo se carga tu archivo (un error de otro equipo no te afecta).
- Imprime ✅/❌, errores de consola y de compilación GLSL, draw calls, triángulos y tiempo. Código de salida 1 si hay errores.
- **Mira las capturas** con la herramienta Read (son PNG). Itera hasta que cada tipo sea precioso e inconfundible a primera vista, tanto de cerca (`front`), de noche (`night`) como de lejos (`far`). La galería final usa la vista `front` (cámara a 3,3·extent + 0,6, sol por la izquierda-delante).
- Otros parámetros del banco: `t=` (segundos simulados, para ver animaciones en otro instante), `cam=x,y,z`, `light=x,y,z`, `dist=`, `w=`/`h=`, `temp=`, `lock=1`, `moons=0`.
- Las capturas de 800×600 bastan; no abuses de tamaños grandes.

## Lo que se espera de cada tipo

1. **Visual espectacular y fantasioso**, con identidad propia y reconocible incluso en `far`. Shaders GLSL procedurales (sin texturas externas) y geometría propia cuando aporte (InstancedMesh para elementos repetidos, geometría construida en JS de forma determinista, desplazamiento en vértice…). Animación sutil y calmada en `update` (nada frenético: es una nave chill).
2. **Variedad por semilla**: 2-5 subvariantes con nombre propio (va en `meta.extras.Variante`), varias paletas por variante, parámetros estructurales que cambien de verdad la silueta/composición. Que dos semillas del mismo tipo no parezcan la misma foto. Alrededor de un 25 % de paletas en púrpuras/magentas/lavandas para encajar con la estética de la nave, pero no todo morado.
3. **Cara nocturna con interés** (emisivos, bioluminiscencia, luces de civilización con `CITY_GLSL` según `visual.civ`). La civilización debe ser **visible** cuando el nivel es ≥ 2 y tener sentido en tu mundo (ciudades de cristal, faroles en setas, puentes entre fragmentos…). El núcleo ya pone satélites y un anillo habitado para niveles 4-5 (desactívalo con `noOrbitalCiv: true` si dibujas tu propia versión).
4. **Textos en español** con el tono de la web: cálido, poético, con humor tranquilo y guiños a hobbies (juegos de mesa, videojuegos, cine, libros, manga), nunca grimdark. Mínimos del contrato: ≥ 6 `descripcion`, ≥ 5 `lugares`, ≥ 4 `leyendas`, ≥ 4 `civFrases`, ≥ 6 `epitetos`, 2-4 `extras` con datos propios del tipo (claves en español). Datos físicos coherentes con el tipo (temperatura, gravedad, día, habitabilidad, atmósfera, radio, rango de lunas, pesos de civilización).
5. **Calidad técnica**: cero errores/avisos de consola, respeta `ctx.detail` (en `baja` debe ser barato de verdad: pocos segmentos, pocas instancias), `dispose` limpio (todo con `ctx.track`), luz siempre desde `uLightDir`/`uLightColor` (prueba con `light=` distintos y `lightColor=`), sin `Math.random`, nada de `modelMatrix` en fragment shaders, `#include <colorspace_fragment>` al final.
6. Prohibido recrear mundos, personajes o diseños con marca registrada de obras existentes (nada de Mundodisco con tortuga y elefantes, ni la Estrella de la Muerte, etc.). Inspírate en conceptos genéricos.

## Informe final (breve)

Para cada tipo: 1-2 líneas de cómo se ve y qué subvariantes tiene, y una ruta a una captura `front` representativa. Después: problemas conocidos y cualquier sugerencia para el núcleo. Nada más.
