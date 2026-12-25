# Un turno de guardia entero, jugado solo

`guardia.mjs` va en `pruebas/fluidez/`, junto a `recorrido.mjs`, y `recorrido.patch` son las tres líneas que lo llaman:

    patch -p1 < recorrido.patch
    npm run recorrido -- guardia

Juega un turno en la sala de máquinas como una persona y al ritmo de la pantalla: anda hasta cada mando, lo mira y pulsa E. Gira válvulas,
sella fugas, rearma la bomba y fija los anillos. Al acabar deja que el núcleo se pase, salta la parada de emergencia y lo vuelve a
arrancar. Son unos cinco minutos, con el sonido encendido.

Cada cosa que hace se cuenta aparte en la tabla («guardia: una fuga»), así que se ve en cuál llega tarde un fotograma. Al final escribe
una línea con el rango, los puntos y las averías que ha arreglado. Si detrás pone «OJO», algo no se pudo hacer, con lo que la nave
ofrecía en ese momento para la E.
