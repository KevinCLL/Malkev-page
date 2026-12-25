// planetas.js · Generador de planetas procedurales de La Malkevnia (v3)
// Módulo ES autocontenido. Depende solo de 'three' (three@0.160.0 vía importmap).
// ARCHIVO GENERADO: se construye con `node construir.mjs` a partir de src/. No lo edites a mano.
//
// Determinista: la misma semilla (y las mismas opciones) da siempre el mismo planeta: nombre, lore, datos,
// relieve, biomas, nubes, anillos, lunas y anomalías.
//
// Cómo funciona: el relieve, el color y las nubes de cada planeta se calculan una sola vez en la GPU (se
// «hornean» en mapas cúbicos) y cada fotograma solo los ilumina. Por eso hay mucho más detalle que en la v2
// y a la vez va más ligero, también en el móvil y con muchos planetas a la vista.
//
// API pública (ver README.md):
//   planetSpec(seed, opts?)       -> { meta, visual }   datos puros, sin GPU
//   generatePlanet(seed, opts?)   -> { group, mesh, meta, visual, uniforms, companions, moons, listo, update, preparar, leerAlturas, encuadre,
//                                      setLightDirection, setSunPosition, setLightColor, lightDirection, lightColor, dispose }
//   pasosDe(seed, opts?)          -> generador que hace lo mismo cuerpo a cuerpo y al acabar devuelve ese handle
//   registerPlanetTypes(mod), listPlanetTypes(), randomSeed(), normalizeSeed(s), PLANET_TYPES
//   Utilidades: makeRng, makeWord, hashString, NOISE_GLSL, HEIGHT_GLSL
