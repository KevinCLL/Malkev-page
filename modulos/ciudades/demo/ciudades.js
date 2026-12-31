// ciudades.js · Lo que enseña la página suelta de las tres ciudades: los textos de cada puerta y los sitios por los que se puede entrar.
//   Cada sitio: [clave, nombre, { x, y, z, yaw, pitch }]. `y` es el suelo; con `y: null` se busca desde arriba (la arena de la Caravana se mueve). Las fotos de fotos.cjs se sacan desde ahí mismo, así que la que se ve al cargar es la vista en la que se despierta.
const p = (x, y, z, yaw = 0, pitch = 0) => ({ x, y, z, yaw, pitch });
export const CIUDADES = {
  coro: {
    nombre: 'Primera Voz', mundo: 'Thalassa', color: '#94e4ea', forma: 'espuma', portada: 'plaza', alto: '78%',
    texto: 'Cúpulas de espuma de mar, amarradas con cabos de alga para que los ciclones no se las lleven muy lejos. El Coro ensaya en la grande.',
    alt: 'Una plaza redonda de espuma blanca con agua en medio, bombillas colgadas y una gran cúpula al fondo, al atardecer',
    carga: () => import('../coro.js'), luz: new URL('../coro.luz.json', import.meta.url).href,
    sitios: [
      ['entrada', 'El muelle', p(0, 0.22, 3, 0, 0.05)],
      ['plaza', 'La plaza', p(0, 0, -20.5, 0, 0.16)],
      ['sala', 'La sala de ensayo', p(4, 0, -52.5, 0.22, 0.24)],
      ['conchas', 'La casa de las conchas', p(-15, 0, -15.9, 2.26, 0.08)],
      ['taller', 'El taller de espuma', p(14.2, 0, -15.6, 4.006, 0.08)],
      ['mirador', 'El mirador', p(15.85, 4.6, -38.85, 2.5, -0.05)],
      ['despensa', 'La despensa, bajo el mar', p(-22.6, -7.2, -47.8, -0.893, 0.06)],
    ],
  },
  corona: {
    nombre: 'La Corona de Vidrio', mundo: 'Verdalia', color: '#a5dc94', forma: 'hoja', portada: 'asamblea', alto: '46%',
    texto: 'Ciento ocho metros de calle bajo cristal, en órbita. Los vecinos son árboles que caminan: si uno se inclina, espera a que te inclines tú.',
    alt: 'Una sala redonda de madera con vidrieras altas en forma de hoja, rojas, naranjas y verdes, que tiñen el suelo de colores',
    carga: () => import('../corona.js'), luz: new URL('../corona.luz.json', import.meta.url).href,
    sitios: [
      ['entrada', 'El muelle', p(0, 0, 9.3, 0, 0.16)],
      ['calle', 'La calle', p(-2.2, 0, -47, -0.18, 0.2)],
      ['merienda', 'El quiosco', p(3.6, 0.32, -42.5, -1, 0.1)],
      ['vivero', 'El vivero', p(17.5, 0, -34, -1.571, 0.13)],
      ['juegos', 'La sala de juegos', p(-16.5, 0, -58, 1.571, 0.12)],
      ['mirador', 'El mirador', p(21, 0, -79, 5.2, 0.2)],
      ['asamblea', 'La Asamblea', p(0, 0, -111.5, 0, 0.2)],
    ],
  },
  caravana: {
    nombre: 'El campamento de la Caravana', mundo: 'Duna Violeta', color: '#ffb86b', forma: 'lona', portada: 'hoguera', alto: '96%',
    texto: 'Doce casas de tela alrededor de una hoguera. Mañana el campamento estará en otro sitio y el cuento será un poco más largo.',
    alt: 'Una hoguera encendida entre alfombras, con cuatro vecinos sentados alrededor, tiendas de tela y dunas violetas bajo la luna',
    carga: () => import('../caravana.js'), luz: new URL('../caravana.luz.json', import.meta.url).href,
    // la hoguera ya está encendida y es de noche: encenderla es cosa de su capítulo
    alLlegar({ piezas }) { piezas.hoguera?.enciende?.(0); piezas.ocaso?.pon?.(1, 0); },
    sitios: [
      ['entrada', 'Al borde del campamento', p(-5, null, 22.5, -0.22, 0.06)],
      ['hoguera', 'La hoguera', p(-5, 0, 5, -0.8, 0.1)],
      ['teatro', 'El teatro de sombras', p(3, 0, -3.2, 0.42, 0.08)],
      ['fuelle', 'La cocina', p(-11.6, 0, -0.3, 1.571, 0.02)],
      ['linterna', 'La Linterna', p(0.34, 0, -14.64, 0.1, 0.34)],
      ['yurta', 'La Yurta', p(11.2, 0.05, 8.85, -0.85, 0.1)],
      ['dunas', 'Lo alto de una duna', p(-25, null, 23, -0.78, -0.06)],
    ],
  },
};
export const ORDEN = Object.keys(CIUDADES);
/** Los sitios de una ciudad por su clave: { nombre, pose }. */
export const sitio = (c, k) => { const s = CIUDADES[c].sitios.find((q) => q[0] === k) || CIUDADES[c].sitios[0]; return { clave: s[0], nombre: s[1], pose: s[2] }; };
/** La foto de un sitio: `a` de pie (3:4), `b` tumbada (16:9) y `c` en pequeño. */
export const foto = (c, k, t = 'a') => new URL(`./fotos/${c}-${k}-${t}.jpg`, import.meta.url).href;
