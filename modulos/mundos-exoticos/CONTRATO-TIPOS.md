# Contrato de un tipo de mundo exótico

Cada tipo vive en `tipos/<id>.js` y es **un único `export default { … }` sin imports** (ni de `three`: todo llega por `ctx`). Así el núcleo (`mundos-exoticos.js`) los registra en `tipos/index.js` y `build.py` los empaqueta en un solo archivo.

```js
export default {
  id: 'cristalino',                 // ascii, minúsculas y guiones; único
  nombre: 'Mundo cristalino',       // nombre visible en español
  familia: 'mineral',               // mineral | vida | clima | cosmico | artificial | ludico | extremo
  zonas: ['interior', 'habitable', 'exterior'], // dónde puede aparecer en un sistema (planetas.js v2)
  peso: 10,                         // probabilidad relativa (4 = raro … 14 = frecuente)
  descripcionCorta: 'Facetas de cuarzo que cantan con el viento solar.', // una línea para catálogos
  epitetos: ['de Cuarzo', 'Resonante', 'Facetado'], // sufijos opcionales para el nombre propio (≥ 6)
  radioKm: [2000, 9000],            // opcional
  lunas: [0, 5],                    // rango de número de lunas (el núcleo las crea)
  lunaPesos: { cristal: 5, rocosa: 2 }, // opcional: rocosa | helada | volcanica | cristal | exotica | metalica | oceano
  civilizacion: [40, 25, 15, 10, 6, 4], // pesos de los niveles 0..5 (ninguna, ruinas, incipiente, planetaria, orbital, ascendida)
  acopladoMarea: false,             // opcional: true si el tipo siempre da la misma cara al sol
  zonasGravedad: ['invertida', 'remolino'], // opcional: qué zonas gravitatorias tiene SIEMPRE (si falta, 0-7 al azar)
                                    // clases: densa | ligera | invertida | oscilante | remolino | corredor (columna hasta una luna)

  spec(rng, base) {
    // PURO y barato: sin Three.js, sin GPU, solo rng (determinista). Se puede llamar miles de veces.
    // base = { seed, nombre, tipo, makeWord(minSil, maxSil), temperatura (pista °C o null),
    //          hsl(h, s, l) -> hex   HSL como en CSS (sRGB): el recomendado para paletas
    //          col(h, s, l) -> hex   HSL en espacio lineal (sale bastante más claro) }
    return {
      meta: {
        temperatura: 40, gravedad: 0.9, duracionDia: 31, habitabilidad: 12,   // opcionales (si faltan, el núcleo inventa)
        radioKm: 5000,                                                       // opcional
        atmosfera: 'de neón y polvo de cuarzo',
        descripcion: ['…', '…'],  // ≥ 6 frases; se elige una. Admiten {lugar} y {nombre}
        lugares: ['…'],           // ≥ 5 lugares concretos del planeta (para las leyendas)
        leyendas: ['…'],          // ≥ 4 leyendas propias del tipo (se mezclan con las genéricas)
        civFrases: ['…'],         // ≥ 4 frases sobre su civilización si la hay
        extras: { 'Variante': 'Amatista', 'Altura de los cristales': '3 km' }, // 2-4 datos propios, claves en español
      },
      visual: {
        // Lo que necesite build(), SOLO datos planos (números, strings, arrays, objetos simples, colores hex).
        // Atmósfera volumétrica del núcleo. warm (opcional): color del terminador; si falta se calcula.
        atmo: { color: 0xaa88ff, strength: 0.7, shell: 1.12, nightGlow: 0, warm: 0xff8a5c } /* o null si no hay atmósfera */,
        rings: 0.15,       // probabilidad de anillos (o true/false). El núcleo los dibuja.
        ringHue: 0.8,      // opcional
        extent: 1,         // radio visual máximo (fragmentos, discos, anillos-mundo…); aleja cámara y lunas
        spin: 0.06,        // rad/s de rotación diaria (0 = quieto)
        tilt: 0.2,         // opcional (rad)
        civColor: 0xffcc66,// opcional: color de las luces de civilización
        noOrbitalCiv: false,// true si el tipo dibuja su propia civilización orbital
        lockAngle: 0,      // opcional, solo si acopladoMarea
        radioGravedad: 1.4,// opcional: radio de la rejilla del campo gravitatorio (si falta: 1,045 en cuerpos redondos, 0,98·extent si no)
        sombras: true,     // opcional: fuerza/quita la sombra de lunas y anillos sobre el planeta (por defecto, cuerpos redondos con atmósfera)
        radioSombras: 1.014,// opcional: radio de esa capa de sombra (súbelo si el relieve la atraviesa)
      },
    };
  },

  build(visual, ctx) {              // o *build(visual, ctx), con un `yield` cada pocos milisegundos si calcula mucho (ver «Construir sin parar la imagen»)
    // visual = lo que devolvió spec + campos del núcleo: visual.civ (0..5), visual.civColor, visual.acopladoMarea
    // ctx = {
    //   THREE (el de siempre, con esfera, toro y corona más rápidos y con los mismos números),
    //   NOISE_GLSL, SPHERE_VERT, LIGHT_GLSL, CITY_GLSL, UTIL_GLSL, CERO_GLSL, ruidosGLSL(lista), celdasGLSL(lista),
    //   icoesfera(r, d), normales(geo)   por pasos: `const g = yield* ctx.icoesfera(1, 48)`
    //   lightDir (THREE.Vector3, MUNDO, hacia el sol; mutable cada frame), lightColor (THREE.Color),
    //   uTime, uLightDir, uLightColor  -> objetos uniform COMPARTIDOS: ponlos tal cual en tus uniforms
    //   detail: { seg, oct, nivel: 'alta'|'media'|'baja' },
    //   track(obj) -> obj   registra geometrías/materiales/texturas para dispose()
    //   rng (determinista), hsl(h,s,l), col(h,s,l), meta, radius
    // }
    return {
      root,        // THREE.Object3D: gira con el día del planeta
      mesh,        // malla principal (raycasting / "aterrizar")
      fixed,       // opcional: Object3D que NO gira con el día (marco inclinado del planeta)
      update(dt, t) {}, // opcional, cada frame
      dispose() {},     // opcional (lo registrado con track se libera solo)
    };
  },
};
```

## Reglas

- **Determinismo**: nada de `Math.random()`. Usa el `rng` de `spec` o `ctx.rng` en `build`.
- **Luz**: nunca la hornees. En cada shader iluminado declara `uniform vec3 uLightDir; uniform vec3 uLightColor;` y pasa `ctx.uLightDir` / `ctx.uLightColor`. La luz directa (difusa y especular) se multiplica por `uLightColor`. Lo emisivo (lava, ciudades, bioluminiscencia) no.
- **Cara nocturna**: debe verse algo interesante de noche cuando tenga sentido (emisivos, luces de civilización con `CITY_GLSL`).
- **Color**: termina cada fragment shader con `#include <colorspace_fragment>`. Colores desde JS con `new THREE.Color(hex)`.
- **Transparencias**: `transparent: true, depthWrite: false` y `renderOrder` razonable.
- **Rendimiento**: respeta `ctx.detail` (segmentos, octavas y número de instancias). Usa `InstancedMesh` para elementos repetidos. `'baja'` debe ser barato de verdad.
- **Acoplado por marea**: si `visual.acopladoMarea`, el núcleo orienta el cuerpo para que el **+X local de `root`** mire al sol.
- **Atmósfera**: para cuerpos no esféricos pon `atmo: null` y dibuja tu propio brillo si hace falta.
- **Píxeles rotos**: un solo NaN o infinito se convierte en un cuadrado negro al pasar por el resplandor. `pow`, `sqrt` y `log`, siempre con la base recortada (`max(x, 0.0)`, `abs(x)`); `atan(y, x)`, con `x + 1e-7`, porque `atan(0, 0)` es NaN en Direct3D; y un `clamp` a los `varying` que tengan que ir de 0 a 1, porque en el borde de un triángulo se salen. El núcleo pone además una red de seguridad en cada material (`asegura()`), pero deja un píxel negro donde actúa.
- **Nubes de puntos**: `mxPunto(tamaño, mínimo, máximo);` en vez de `gl_PointSize = …`. Un punto no puede medir menos de un píxel, así que vistos de lejos se amontonan en una mancha blanca; con `mxPunto` pierden de brillo lo que no pueden perder de tamaño. El núcleo la pone sola en el material que la usa.
- **GLSL compartido** (no redefinir estos nombres): `NOISE_GLSL` → `snoise, fbm(p, oct), ridged(p, oct), mxRuido(p, oct, cresta), voronoi(p) (x=d1, y=d2, z=id), hash33, hash13, hsv2rgb, mod289, permute, taylorInvSqrt`; `LIGHT_GLSL` → `lambertTerm(Nw, Lw), nightTerm(Nw, Lw), fresnelTerm(Nw, Vw, pow)`; `CITY_GLSL` (necesita NOISE antes) → `civLights(n, nivel, seed)`; `UTIL_GLSL` → `mxRelieve(N, Pw, h, k)` (relieve sin tangentes), `mxLinea(d, ancho)` (línea suavizada), `mxDetalle(p, f)` (apaga el detalle más fino que un píxel).
- **HDR**: lo que emite luz de verdad puede pasar de 1.0 (hasta ~2.5): el visor le añade brillo. Las superficies iluminadas, por debajo de ~0.8.
- `SPHERE_VERT` declara los varyings `vObj` (posición en objeto), `vNormalV`, `vViewPos`, `vWorldPos`, `vWorldN`. En el fragment están disponibles `cameraPosition` y `viewMatrix`, pero **no `modelMatrix`**.
- Sin DOM, sin texturas externas, sin `CanvasTexture` (puede correr sin `document`); `DataTexture` sí.

## Compilar en Windows

Chrome en Windows traduce cada sombreador a Direct3D, y ese compilador copia cada función en cada sitio donde se llama y despliega los bucles cuyas vueltas conoce. Cada copia de `snoise` cuesta unos 100 ms, así que quince ruidos sueltos son segundo y medio de espera la primera vez que se ve el mundo. En el navegador de pruebas no se nota: se mide con `dev/direct3d/mide.sh <tipo>`. Lo que funciona:

- **Un bucle que empieza en `uMxCero`** (un uniform que siempre vale 0; lo declaran `NOISE_GLSL` y `CERO_GLSL`) se queda en una sola copia: `for (int i = uMxCero; i < 3; i++)` en vez de tres llamadas seguidas.
- **`ruidosGLSL([[nombre, punto, octavas, 'cresta', condición], …])`** escribe un solo bucle que hace todos los ruidos y deja cada uno en su variable. Un punto puede usar los ruidos de más arriba. `celdasGLSL` hace lo mismo con `voronoi`.
- **`mxRuido(p, oct, cresta)`** vale por `fbm` y por `ridged` con una sola copia, para pedir los dos desde el mismo bucle.
- Las variantes de un tipo, con `#define` y no con un `uniform`: así cada programa lleva solo lo suyo.
- Dentro de un bucle, `textureLod` y no `texture2D`: Direct3D no admite derivadas ahí y despliega el bucle entero.
- Los atributos de geometría, en `Float32Array` o, si van en bytes, normalizados y de cuatro en cuatro (`new BufferAttribute(bytes, 4, true)`, y en el sombreador `floor(aDato * 255.0 + 0.5)`). Con bytes sin normalizar, Direct3D compila otro sombreador la primera vez que dibuja cada malla. Lo vigila `node dev/atributos.mjs`.

## Construir sin parar la imagen

El atlas construye cada mundo mientras se ve el hiperespacio, así que `build` no puede calcular más de unos 20 ms seguidos. Si un tipo hace mallas grandes, su `build` es una función generadora (`*build`) con un `yield` cada pocos miles de vértices, y usa `yield* ctx.icoesfera(r, d)` y `yield* ctx.normales(geo)` en vez de `IcosahedronGeometry` y `computeVertexNormals`. `generatePlanet` la recorre de un tirón y `generatePlanetPorPasos`, a ratos; el mundo que sale es el mismo. `node dev/huella.mjs --pasos 16 <tipo>` dice qué ratos se pasan.

## Zonas gravitatorias y sombras (las pone el núcleo)

El núcleo crea `meta.zonasGravitatorias` (con nombre, clase, dirección local, tamaño, gravedad y una frase) y una capa opcional que las dibuja: rejilla deformada, anillos por zona, partículas y corredores hasta las lunas. No hay que hacer nada, salvo elegir `zonasGravedad` si el tipo pide unas concretas (p. ej. un mundo hueco: `['invertida', 'ligera', 'corredor']`) y `visual.radioGravedad` si el cuerpo no es una esfera de radio 1. Para verla en el banco: `--q "grav=1"`.

`mxRelieve(N, Pw, h, k)` usa derivadas: `Pw` tiene que ser una posición **sin dividir por nada que cambie de un píxel a otro** (dividir por `length(vObj)` produce moteado). Si el detalle de `h` es más fino que un píxel, apágalo con `mxDetalle`.

## `meta.superficie`: pistas para explorar el mundo a pie (obligatorio)

Otro módulo (`modulos/superficies/`) genera terreno caminable a partir del meta de cada planeta. Devuelve en `spec().meta.superficie` (datos planos, deterministas, coherentes con la variante y la paleta elegidas para el aspecto orbital):

```js
superficie: {
  caminable: true,          // false si no hay suelo (gigantes gaseosos, fantasmas…): entonces describe la "plataforma" donde se pisaría
  plataforma: null,         // si caminable=false: 'capa de nubes densa', 'fragmento flotante', 'pasarela de la jaula'…
  suelo: 'cristal',         // material principal en 1-3 palabras: roca, arena, hielo, cristal, metal, carne suave, micelio, coral, seda, nube, lava, caramelo…
  paleta: [0x2a1e4a, 0x6b4fa8, 0xb89cff, 0xf0e6ff], // 3-6 colores hex del terreno, de zonas bajas a altas
  rugosidad: 0.6,           // 0 liso … 1 muy accidentado (detalle a pequeña escala)
  relieve: 0.5,             // 0 llano … 1 montañas/cañones gigantes (amplitud a gran escala)
  biomas: ['bosque de agujas', 'llanura facetada'], // 2-5 palabras clave de paisajes
  liquido: { tipo: 'agua', color: 0x1b6f9a, nivel: 0.3 } /* o null */, // nivel 0..1 respecto al relieve
  cielo: { dia: 0x8c7ae6, horizonte: 0xf2b8ff, noche: 0x0b0820, estrellasDeDia: false },
  niebla: { color: 0xc8b8ff, densidad: 0.3 }, // 0..1
  luzAmbiente: 0x4a3c7a,    // color del rebote/ambiente
  emisivo: { color: 0xff6a2a, intensidad: 0.7 } /* o null */, // lava, bioluminiscencia, grietas…
  flora: ['setas gigantes'],      // 0-5 elementos que esparcir (vacío si no hay)
  rocas: ['prismas hexagonales'], // 0-5 formas geológicas o estructuras
  particulas: ['esporas'],        // 0-3: nieve, ceniza, esporas, destellos, polen, chispas…
  clima: ['relámpagos'],          // 0-3 fenómenos: auroras, lluvia de diamantes, tormentas de arena…
  sonido: ['zumbido cristalino'], // 0-3 pistas de ambiente sonoro
  fauna: ['medusas', 'voladores'],  // 0-4 tipos de criaturas (['ninguna'] si no hay)
  vida: 0.4,                      // 0..1 densidad de criaturas
}
```

Las listas `flora`, `rocas`, `particulas`, `clima` y `fauna` pueden llevar frases libres ('setas gigantes'): el núcleo las traduce al vocabulario del módulo de superficies y guarda las frases originales en `superficie.detalle`. Aun así, ayuda incluir en cada frase una de estas palabras: flora: arboles, bosque, hongos, setas, cristales, hierba, pradera, cactus, coral, helechos, juncos, tubos, globos, bulbos, arbustos, flores, manglar, coniferas, palmeras, liquenes, zarcillos · rocas: rocas, cantos, bloques, monolitos, agujas, pinaculos, cristales, columnas, arcos, ruinas, torres, cupulas, antenas, obeliscos, estatuas, fosiles · particulas: nieve, ceniza, esporas, polen, polvo, arena, lluvia, chispas, brasas, burbujas, luciernagas, hojas · clima: viento, tormenta, rayos, niebla, auroras, calima, ventisca, lluvia · fauna: pastadores, reptantes, voladores, bandadas, flotantes, medusas, gigantes, marinos, ninguna.

La gravedad ya está en `meta.gravedad` y la temperatura en `meta.temperatura`; la civilización en `meta.civilizacion` (si el nivel es ≥ 2, nombra estructuras en `rocas`, p. ej. 'faroles de seta', 'torres de cristal').
