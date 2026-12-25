# La entrega de la luz común, lista para ponerla encima de la nave

Es lo mismo que hay en `/mnt/project-files/entregas/luz-comun/` (allí está la explicación entera), puesto como lo quiere un servidor de pruebas:

- `encima/` se sirve por delante de la nave: `modulos/iluminacion/` (los seis `.js` que cambian de la 2.5.5 a la 2.6.0) y
  `modulos/libreria-3d/libreria-3d.js`, que es el de las naves 1.9.3 y 1.9.4 (es el mismo) ya pasado por `libros.py`.
- `pruebas/` son los guiones. Necesitan Playwright; sin `--three` cogen Three de jsDelivr.

Lo que cuesta pintar, en una tarjeta de verdad:

    node temporal/luz-comun/pruebas/luz-coste.mjs <nave>+temporal/luz-comun/encima --angle d3d11 --ventana 1 --nivel ultra --salas recreativa,puente,maquinas --ancho 1920 --alto 1080

Los libros, antes y después (se abren una nave detrás de otra):

    node temporal/luz-comun/pruebas/dos-naves.mjs <nave> <nave>+temporal/luz-comun/encima --nivel ultra --salas biblioteca --fotos fotos
