# Lo que la nave lleva y no es suyo

- **Three.js 0.160.0** (`three/`): licencia MIT, en `three/LICENSE`. Son los ficheros de npm sin tocar, y solo las piezas que usa la nave.
- **Letras** (`letras/`): SIL Open Font License 1.1, en `letras/OFL.txt`. Son los ficheros que servía Google Fonts.
  - Caveat · Copyright 2014 The Caveat Project Authors (https://github.com/googlefonts/caveat)
  - Exo 2 · Copyright 2013 The Exo 2 Project Authors (https://github.com/googlefonts/Exo-2.0)
  - JetBrains Mono · Copyright 2020 The JetBrains Mono Project Authors (https://github.com/JetBrains/JetBrainsMono)
  - Orbitron · Copyright 2018 The Orbitron Project Authors (https://github.com/theleagueof/orbitron)
  - VT323 · Copyright 2011, The VT323 Project Authors (peter.hull@oikoi.com)

Si un módulo empieza a usar otra pieza de `three/addons/`, `construir.py` avisa y la deja venir de la CDN hasta que se copie aquí.
