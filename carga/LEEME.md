# Medir la carga de la nave

Compara la nave construida tal cual con la misma nave y unos ficheros cambiados por encima, sin construir otra: mismos pasos, misma
máquina y perfil del navegador vacío cada vez.

    node carga/medir.mjs --nave <carpeta de la nave> --caso antes --caso despues=carga/parche

- `viajes.patch`: los cambios para la fuente de la nave unificada (`git apply --3way carga/viajes.patch` en la rama
  `claude/project-thread-by5xvo`, sobre la 1.8).
- `parches.py`: los mismos cambios sobre la nave ya construida; escribe en `parche/` los ficheros que cambian, con la misma ruta que en ella.
- `servidor.mjs`: sirve la nave con el parche por encima, como la sirve la web.
- `sonda.js`: se mete en la página y cronometra lo que la hace esperar a la tarjeta gráfica.
- `ronda.sh`: lo que mide `.github/workflows/medir-carga.yml` en una máquina Windows de GitHub cada vez que esto cambia.

Con `--viajes universo,vuelo,museo,sistema,orbitas,atlas,paseo,superficie` entra además en cada uno y vuelve. Con `--mudo` la tarjeta gráfica no
dibuja, solo compila y recibe datos: en un ordenador sin tarjeta, dibujar tapa todo lo demás. `node carga/resumen.mjs medidas-carga/tabla.json` da
la mediana de cada caso.

En Linux el navegador trae apagada la compilación en paralelo, y sin ella la nave no pregunta por los sombreadores. `medir.mjs` la
enciende con `--enable-angle-features=enableParallelCompileAndLink`.
