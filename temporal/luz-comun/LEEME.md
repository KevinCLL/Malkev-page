# Un programa para casi todos los materiales de la nave (iluminación 2.6.0)

Baja la primera visita. En tres Windows de cuatro núcleos, con la nave 1.9.3 en ultra: 21,4 → 17,6 s, 26,2 → 22,4 y 22,1 → 17,1.

## Qué hay que poner

1. `iluminacion/`: siete ficheros para `modulos/iluminacion/`. Uno es nuevo (`comun.js`). Parten de la 2.5.5, que es la de la carpeta y la de
   las naves 1.9.3 y 1.9.4.
2. `libros.py`: parche de `modulos/libreria-3d/libreria-3d.js`, para que los tres lados de un libro compartan programa. Se para si no encaja.

       python3 libros.py modulos/libreria-3d/libreria-3d.js salida.js

Van por separado: cualquiera de los dos funciona sin el otro.

Todo ello, ya colocado para ponerlo por delante de la nave 1.9.4 sin tocar nada más, está también en GitHub: carpeta
`temporal/luz-comun/encima/` de la rama `claude/project-thread-lz7nq4`.

## Qué cambia

Three compilaba un programa por cada combinación de mapa, mapa emisivo, colores de vértice, caras planas y parches. Ahora casi todos los
materiales llevan lo mismo y un uniform dice qué usa cada uno. En ultra, con el compilador de Direct3D:

| | Antes | Ahora |
|---|---|---|
| Programas con la luz de la nave | 34 · 17,3 s | 15 · 8,9 s |
| Todos los de la nave | 178 · 24,9 s | 154 · 16,3 s |

La segunda visita baja unas décimas (9,4 → 9,0 s; 12,2 → 11,8; 8,9 → 8,8).

**Pintar cuesta algo más:** el pase de la escena sube un 2,3 % en ultra y un 3,5 % en medio, en un Windows sin tarjeta gráfica. En una tarjeta de
verdad está sin medir:

    node pruebas/luz-coste.mjs <nave>+<carpeta con los cambios> --angle d3d11 --ventana 1 --nivel ultra --salas recreativa,puente

Alterna las dos formas en el mismo fotograma y da los milisegundos de tarjeta. Sin `--three` coge Three de jsDelivr.

## Cómo se ha comprobado (Windows, Direct3D)

- **La misma imagen:** once salas desde cuatro lados, en bajo, medio, alto y ultra. No cambia nada, salvo el holograma del puente y una vista de
  la esclusa (trece píxeles), que se mueven también sin tocar nada.
- **Cambiar de nivel a bordo, y apagar y encender la luz:** igual después de cada paso, y con la luz apagada cada material tiene lo suyo.
- **Luz guardada:** `exportarHorno()` da los mismos colores medios en todas las salas. No hay que rehacer `luz.js`.
- **A bordo no se prepara nada:** cero programas nuevos al entrar en la sala de máquinas, con cada avería y en la parada.
- **Píxeles rotos:** ninguno en ocho vistas de la sala de máquinas con la herramienta estricta. En las demás salas no se ha pasado.
- **Los libros, de cerca,** en medio y en ultra: cero diferencias en los de papel. Solo cambia la estantería de hologramas, que también cambia
  entre dos cargas de la misma nave.
- **Encima de la nave 1.9.4** pasa las 32 pruebas 3D del hilo de pruebas (cada sala, cada viaje y la consola), sin diferencias con la nave sola.
- **Texturas por programa:** once como mucho.

## Si algo sale raro

`Malkevnia.extensiones.iluminacion.pipeline.motor.juntar(false)` devuelve a cada material su programa sin recargar, y `juntar(true)` los reúne.
`material.userData.ilumAparte = true` deja fuera uno concreto.
