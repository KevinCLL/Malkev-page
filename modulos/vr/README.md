# Modo realidad virtual (archivado)

Descartado por Malkev el 24-12-2026. El código se guarda aquí sin terminar. No está montado en la nave.

| Archivo | Para qué |
|---|---|
| `vr.js` | núcleo WebXR: rayos, salto y stick, confort, manos, paneles dentro del casco, visor de cartón |
| `montaje.js` | extensión para la nave unificada (`export default async function montar(M)`) |
| `piezas.js` | sonidos y formulario de ajustes |
| `emulador.js` | casco simulado (IWER 2.6.0, desde cdn.jsdelivr.net) para probar con ratón y teclado |
| `demo.src.html`, `build.sh`, `index.html` | sala de pruebas; `controles-moviles.js` es copia del módulo del mismo nombre |
| `pruebas/t`, `pruebas/n` | pruebas con Playwright de la sala (`t`) y de la nave (`n`) |

Las pruebas esperan esta carpeta servida en `127.0.0.1:8765` y una build de la nave con `modulos/vr/` en `127.0.0.1:8766`.

## Estado

- Todo se ha probado solo en el emulador, con dibujo por software. Nunca en un casco ni en un móvil de verdad.
- Primer commit: la versión que funcionaba dentro de la nave construida el 24-12 a las 03:36 (andar, puertas, Kallax,
  biblioteca, bitácora, cine, consola, tripulación, manos, visor de cartón, salir al universo).
- Segundo commit: cambios a medias para la build de las 04:04. Falta volver a pasar las demás pruebas con ellos.
  - Recreativas (`n10`): te sientas, el stick llega a la máquina y te levantas. No se llegó a comprobar que empiece la
    partida, y después de levantarse la prueba no consiguió volver a andar.
  - Sin probar: la nitidez propia y el mando Bluetooth del visor de cartón, y la bajada de calidad si el casco no llega.
- La sala de pruebas no se publicó.
