// Los papeles de La Mecedora: dibujos de cera, la lista de la mudanza, las marcas de crecer y las etiquetas. Todo pintado aquí, sin fuentes ni ficheros.
import * as D from './dibujos.js';
import { manuscrito, MANOS } from './letra.js';
const { PI } = Math, TAU = PI * 2;

export function papeles(S) {
  const az = S.azar('ceras'), L = (w, h, f, px = 800, extra) => S.lamina(Math.round(w * px), Math.round(h * px), f, extra);
  /** t: letra a mano en un renglón que no se sale de `w`. `q`: altura de la mayúscula. */
  const t = (x, s, a, b, w, q, o = {}) => manuscrito(x, s, a, b, q, { ancho: w, ajusta: true, ...o }), CENTRO = { alinea: 'center' };
  const etiqueta = (a, b, c = '#4a3d66') => L(.34, .12, (x, w, h) => { x.fillStyle = '#f4eee2'; x.fillRect(0, 0, w, h); t(x, a, w * .5, h * .5, w * .9, h * .27, { ...CENTRO, color: c }); t(x, b, w * .5, h * .84, w * .84, h * .17, { ...CENTRO, color: '#8258c0' }); });
  const cinta = (s, w, color) => L(w, .035, (x, a, h) => { x.fillStyle = '#efe6d4'; x.fillRect(0, 0, a, h); t(x, s, a * .5, h * .74, a * .92, h * .5, { ...CENTRO, color, grosor: 1.2 }); }, 1000);
  return {
    familia: L(.3, .22, (x, w, h) => { D.hoja(x, w, h); D.sol(x, az, w * .14, h * .2, h * .08); D.persona(x, az, w * .42, h * .9, h * .62, '#8258c0', '#3f3a52'); D.persona(x, az, w * .64, h * .9, h * .56, '#4f9f7c', '#e08a3c'); D.persona(x, az, w * .53, h * .92, h * .24, '#d8566f', '#e2bf45'); D.nana(x, az, w * .84, h * .42, h * .11); }),
    casa: L(.3, .22, (x, w, h) => { D.hoja(x, w, h, '#efe9f6'); D.nave(x, az, w * .5, h * .52, h * .38); for (const [a, b, r] of [[.12, .2, .07], [.88, .16, .09], [.9, .8, .06], [.08, .78, .05]]) D.estrella(x, az, w * a, h * b, h * r); }),
    gato: L(.21, .21, (x, w, h) => { D.hoja(x, w, h, '#f6ecdc'); D.gato(x, az, w * .45, h * .6, h * .2); t(x, 'MIAO', w * .12, h * .25, w * .74, h * .15, { color: '#4a78c8', mano: MANOS.peque }); }),
    medio: L(.3, .22, (x, w, h) => { D.hoja(x, w, h, '#f4eee2'); D.persona(x, az, w * .3, h * .9, h * .6, '#8258c0', '#3f3a52'); D.cera(x, az, [[w * .55, h * .9], [w * .6, h * .5], [w * .72, h * .42]], '#4f9f7c', h * .03); }),
    lista: L(.17, .26, (x, w, h) => {
      D.hoja(x, w, h, '#fbf6ea'); x.strokeStyle = '#d3c6e2'; x.lineWidth = 1; for (let i = 2; i < 13; i++) { x.beginPath(); x.moveTo(0, h * i * .08 + .5); x.lineTo(w, h * i * .08 + .5); x.stroke(); }
      let i = 1.35; const q = h * .043, y = () => h * .08 * i++ + h * .045; t(x, 'SE VIENE', w * .08, y(), w * .86, q * 1.15, { color: '#8258c0' }); for (const s of ['las tres tazas', 'la manta buena', 'el cuaderno azul']) t(x, '- ' + s, w * .08, y(), w * .88, q); i += .5; t(x, 'SE QUEDA', w * .08, y(), w * .86, q * 1.15, { color: '#c8465f' }); for (const s of ['- el sillón', '  (no pasa por la', '  puerta. probado)', '- Nana, que estaba', '  antes']) t(x, s, w * .08, y(), w * .9, q);
    }),
    marcas: L(.1, .86, (x, w, h) => {
      x.fillStyle = '#d9c8ee'; x.fillRect(0, 0, w, h); const Y = c => h * (1 - (c - 36) / 86), raya = c => D.cera(x, az, [[w * .05, Y(c)], [w * .5, Y(c) + (az() - .5) * 4]], '#6b5399', 3);
      for (const [c, s] of [[52, '52'], [61, '61'], [70, '70'], [77, '77'], [82, '82']]) { raya(c); t(x, s, w * .55, Y(c) + 6, w * .42, 12, { color: '#4a3d66', grosor: 1.2 }); } t(x, 'de puntillas', w * .06, Y(77) + 17, w * .9, 8, { color: '#8258c0' }); t(x, 'ya no cabemos', w * .04, Y(86), w * .92, 9, { color: '#c8465f' });
    }),
    nota: L(.2, .27, (x, w, h) => { D.hoja(x, w, h, '#f7efdf'); let y = h * .13; for (const s of ['Me he cambiado de nave.', 'Ahora somos tres y aquí', 'cabíamos dos y medio.', 'Coged lo que queráis.', '', 'La que canta es Nana:', 'esa no es nuestra,', 'estaba antes.']) { if (s) t(x, s, w * .09, y, w * .83, h * .05); y += s ? h * .096 : h * .05; } D.persona(x, az, w * .84, h * .965, h * .12, '#d8566f', '#e2bf45'); }),
    dinamo: L(.3, .2, (x, w, h) => { D.hoja(x, w, h, '#efe9f6'); const c = '#4a3d66'; D.cera(x, az, [[w * .08, h * .56], [w * .19, h * .65], [w * .32, h * .56]], c, 4); D.cera(x, az, [[w * .14, h * .61], [w * .14, h * .4], [w * .26, h * .4], [w * .3, h * .14]], c, 4); for (const s of [-1, 1]) D.cera(x, az, [[w * .2 + s * w * .09, h * .76], [w * .2 + s * w * .15, h * .76], [w * .2 + s * w * .13, h * .7]], '#d8566f', 3); t(x, '=', w * .43, h * .5, w * .1, h * .2, { color: c }); D.sol(x, az, w * .74, h * .38, h * .13); t(x, 'seis vaivenes: una noche', w * .5, h * .92, w * .88, h * .085, { ...CENTRO, color: c }); }),
    no: cinta('NO', .09, '#b4485c'), tampoco: cinta('ESTE TAMPOCO', .13, '#b4485c'), vale: cinta('VALE, ESTE SÍ', .13, '#3c7f62'),
    copiloto: L(.26, .09, (x, w, h) => { x.fillStyle = '#5f4a8e'; x.fillRect(0, 0, w, h); x.fillStyle = '#e3d5f5'; x.font = `700 ${h * .42}px ${D.TITULO}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('COPILOTO', w * .46, h * .54, w * .8); D.estrella(x, az, w * .9, h * .34, h * .2); }),
    coged: etiqueta('COGED LO QUE QUERÁIS', 'pero de uno en uno'), juguetes: etiqueta('JUGUETES', 'caja 3 de 9'), cables: etiqueta('CABLES', 'por si acaso'), cocina: etiqueta('COCINA', 'frágil. bueno, ya no'),
    buzon: L(.2, .07, (x, w, h) => { x.fillStyle = '#f3e9dc'; x.fillRect(0, 0, w, h); t(x, 'Publicidad no.', w * .5, h * .4, w * .9, h * .24, CENTRO); t(x, 'Cuentos sí.', w * .5, h * .82, w * .9, h * .24, { ...CENTRO, color: '#8258c0' }); }),
    nombre: L(1.5, .34, (x, w, h) => { x.fillStyle = '#efe4d6'; x.fillRect(0, 0, w, h); x.strokeStyle = '#8467c4'; x.lineWidth = 6; x.strokeRect(9, 9, w - 18, h - 18); t(x, 'La Mecedora', w * .5, h * .72, w * .72, h * .5, { ...CENTRO, color: '#5a4390', grosor: 1.25 }); for (const s of [.085, .915]) D.estrella(x, az, w * s, h * .5, h * .16, '#d8864a'); }, 460),
    letras: 'NANA'.split('').map((l, i) => L(.055, .055, (x, w, h) => { const c = ['#d8566f', '#4a78c8', '#4f9f7c', '#8258c0'][i]; x.fillStyle = '#f0dfc6'; x.fillRect(0, 0, w, h); x.strokeStyle = c; x.lineWidth = w * .08; x.strokeRect(w * .08, w * .08, w * .84, h * .84); manuscrito(x, l, w * .5, h * .76, h * .5, { ...CENTRO, color: c, grosor: 1.9 }); }, 900)),
    cinco: L(.12, .17, (x, w, h) => { D.hoja(x, w, h, '#abc8ec'); D.estrella(x, az, w * .5, h * .36, h * .17, '#f4eee2'); t(x, 'Buenas noches,', w * .5, h * .74, w * .84, h * .07, CENTRO); t(x, 'nave', w * .5, h * .87, w * .84, h * .07, CENTRO); }),
    balda: L(.11, .026, (x, w, h) => { x.fillStyle = '#bd946c'; x.fillRect(0, 0, w, h); t(x, 'Este se viene', w * .5, h * .76, w * .92, h * .56, { ...CENTRO, color: '#4a2f22' }); }, 1100),
    rumbo: L(.46, .26, (x, w, h) => { x.fillStyle = '#120e22'; x.fillRect(0, 0, w, h); x.strokeStyle = '#7f6cc0'; x.lineWidth = 2; for (let i = 1; i < 5; i++) { x.beginPath(); x.arc(w / 2, h * 1.05, h * .2 * i, PI, TAU); x.stroke(); } x.fillStyle = '#ffd27a'; x.font = `600 ${h * .13}px ${D.FIJA}`; x.textAlign = 'center'; x.fillText('rumbo: ninguno', w / 2, h * .2); x.fillStyle = '#b89cf0'; x.font = `500 ${h * .095}px ${D.FIJA}`; x.fillText('y qué a gusto', w / 2, h * .34); }, 520, { brillo: 1.1, rugosidad: .25, grupo: 'proa' }),
  };
}
