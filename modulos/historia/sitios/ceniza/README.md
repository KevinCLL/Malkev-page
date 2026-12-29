# El polo de Ceniza (sitio del capítulo 2)

Un cráter de 60 m con el borde al sol y el fondo a oscuras, y cuatro bandejas que llevan la luz hasta abajo. Entrada: `../ceniza.js`. Capítulo: `../../capitulos/02-paciencia.js`. Robot: `../../pruebas/c2-paciencia.js`.

| Fichero | Qué lleva |
|---|---|
| `relieve.js` | La forma del cráter y hasta qué altura llega la sombra en cada punto. Solo números |
| `suelo.js`, `grano.js` | Cómo se ve el suelo, y las texturas de la grava y las huellas |
| `bandejas.js` | Plantar, girar y pasarse el sol de una bandeja a otra, con las cuentas de la luz |
| `cosas.js` | El sol, el polvo que cae recto, la escarcha, la sombra de la Libélula y el capitán en los reflejos |
| `utiles.js` | La mochila de Tuerca y la alfombra de Pulcro |

**Medidas.** Metros, con el origen en la entrada. El sol viene siempre de +Z, a 3° sobre el horizonte. `piezas.solEn` dice si da el sol en un punto, y `piezas.piedra1` cuánta luz le llega a la piedra.

**Trampas.**
- Si cambia el relieve, hay que hornear otra vez: `node modulos/historia/horno/hornear.mjs modulos/historia/sitios/ceniza.js`.
- Para retomar a medias, el capítulo espera a que se cumpla algo (`C.hasta`) y no un aviso del sitio, que al volver otro día ya no suena.
- `relieve.js` lo usa también el cometa (`dado()`).

Medido el 29 de diciembre: el programa más lento tarda 0,3 s en el compilador de Direct3D.
