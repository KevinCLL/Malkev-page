// libros.js · Los lomos de las estanterías: los libros del capitán, copiados a mano por los Aurorales, y los suyos propios.
// Van por colecciones: los tomos de una misma colección miden lo mismo y se colocan juntos, así que cada una es un solo bloque.
import * as THREE from 'three';
import { deListas } from '../../motor/formas.js';

// [título, autor, color, páginas]
const DEL_CAPITAN = [
  ['El nombre de la rosa', 'Eco', '#5d6340', 493], ['Fundación', 'Asimov', '#9c2a22', 244], ['Fundación e Imperio', 'Asimov', '#3f8a35', 256], ['Segunda Fundación', 'Asimov', '#a89a1c', 256], ['Los límites de la Fundación', 'Asimov', '#33277a', 450], ['Fundación y Tierra', 'Asimov', '#3c83b1', 499], ['Yo, robot', 'Asimov', '#c23a26', 224],
  ['Drácula', 'Stoker', '#4a1518', 488], ['Frankenstein', 'Shelley', '#2c3a34', 260], ['Moby Dick', 'Melville', '#2b4650', 720], ['El retrato de Dorian Gray', 'Wilde', '#66603a', 306], ['El Cuervo', 'Poe', '#3a3548', 24], ['Romeo y Julieta', 'Shakespeare', '#7d4655', 281],
  ['La comunidad del anillo', 'Tolkien', '#5a4434', 560], ['Las dos torres', 'Tolkien', '#4a5162', 464], ['El retorno del rey', 'Tolkien', '#4f5548', 603], ['El hobbit', 'Tolkien', '#c79a4c', 366], ['1984', 'Orwell', '#33393c', 368], ['La metamorfosis', 'Kafka', '#a05a4b', 201], ['Sin noticias de Gurb', 'Mendoza', '#d8d4cc', 144],
  ['Mecanoscrit del segon origen', 'Pedrolo', '#5c3a22', 156], ['Tom Sawyer', 'Twain', '#6e655b', 219], ['El perfume', 'Süskind', '#7c7450', 240], ['El color de la magia', 'Pratchett', '#5fb4b1', 228], ['La luz fantástica', 'Pratchett', '#33603f', 277], ['Ritos iguales', 'Pratchett', '#514aaa', 228], ['Mort', 'Pratchett', '#303686', 243], ['Rechicero', 'Pratchett', '#609d62', 276], ['Dioses menores', 'Pratchett', '#3b355a', 389], ['Papá Puerco', 'Pratchett', '#8a2f2f', 448],
  ['Guía del autoestopista galáctico', 'Adams', '#648586', 216], ['El restaurante del fin del mundo', 'Adams', '#b16d2f', 250], ['La vida, el universo y todo lo demás', 'Adams', '#4a4630', 224], ['Hasta luego, y gracias por el pescado', 'Adams', '#69373e', 225], ['¿Sueñan los androides?', 'Dick', '#6b555d', 258], ['Ready Player One', 'Cline', '#d02a40', 480], ['Dr. Jekyll y Mr. Hyde', 'Stevenson', '#3b3734', 139], ['La última respuesta', 'Asimov', '#4a2a28', 12], ['La última y la primera humanidad', 'Stapledon', '#b76fb1', 370], ['Invariantes', '', '#15131f', 219],
];
const DE_AQUI = [
  ['Inviernos I', '', '#b9d8ea', 400], ['Inviernos II', '', '#a9cbe2', 400], ['Inviernos III', '', '#98bdd9', 400], ['Inviernos IV', '', '#87aecf', 400], ['Catálogo de nieves', '', '#dfe9f2', 620], ['Tratado de sombras cortas', '', '#43507a', 180], ['Lo que dijo el eco', '', '#6fa7b8', 210], ['Lo que dijo el eco', '', '#6fa7b8', 210],
  ['Copia de la copia', '', '#8a7fb8', 300], ['Índice de índices', '', '#c9b98a', 700], ['Diccionario de silencios', '', '#e6e3dc', 520], ['Poemas para leer tumbado', '', '#b9799c', 120], ['Cómo doblar un mapa', '', '#7e8f5b', 90], ['Historia breve de los martes', '', '#b0653f', 260], ['Hielo que cruje: manual', '', '#4f86a8', 150], ['El mar, sin el agua', '', '#2f6f86', 340],
  ['Cartas sin sello', '', '#cfae8c', 240], ['Meteorología de interior', '', '#5b6f9e', 330], ['Recetas que salen siempre', '', '#c98b3d', 160], ['Nombres de estrellas, A', '', '#3a3f78', 480], ['Nombres de estrellas, B', '', '#3a3f78', 480], ['Nombres de estrellas, C', '', '#3a3f78', 480], ['Instrucciones de lavado', '', '#8fb3a5', 40], ['Prospectos reunidos', '', '#d9cfe6', 280],
];
export const ALTO_TIRA = 0.29, PX = 500, ANCHO_TIRA = 2.0;
/** Reparte los libros en tiras. Cada tira: { bloques: [{ u0, u1, alto, ancho }], libros: [...] }. */
export function tiras(azar) {
  const T = [], colas = []; const saca = (l, a, b) => { for (let i = 0; i < l.length;) { const n = Math.min(l.length - i, azar.entero(a, b)); colas.push(l.slice(i, i + n)); i += n; } }; saca(DEL_CAPITAN, 3, 5); saca(DE_AQUI, 2, 4); for (let i = colas.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [colas[i], colas[j]] = [colas[j], colas[i]]; }
  let t = { x: 0, bloques: [], libros: [] }; for (const c of colas) {
    const alto = azar.entre(0.19, 0.275), l = c.map(b => ({ t: b[0], a: b[1], c: b[2], w: Math.min(0.078, 0.027 + b[3] * 0.0001), alto, estilo: azar.entero(0, 3) })), w = l.reduce((s, b) => s + b.w, 0); if (t.x + w > ANCHO_TIRA - 0.02) { T.push(t); t = { x: 0, bloques: [], libros: [] }; }
    t.bloques.push({ tira: T.length, u0: t.x / ANCHO_TIRA, u1: (t.x + w) / ANCHO_TIRA, ancho: w, alto }); for (const b of l) { b.x = t.x; t.x += b.w; t.libros.push(b); }
  } T.push(t); return T;
}
/** Pinta los lomos de una tira. */
export function pintaTira(t) {
  return (g, w, h) => {
    const k = w / ANCHO_TIRA; g.fillStyle = '#14101c'; g.fillRect(-2, -2, w + 4, h + 4); g.fillStyle = '#e9dfca'; g.fillRect(w - 9, -2, 12, h + 4);
    for (const b of t.libros) {
      const x = b.x * k, a = b.w * k, y = h - b.alto * k; g.fillStyle = b.c; g.fillRect(x, y, a, h - y + 2); const claro = parseInt(b.c.slice(1, 3), 16) * 0.3 + parseInt(b.c.slice(3, 5), 16) * 0.6 + parseInt(b.c.slice(5, 7), 16) * 0.1 > 140, oro = claro ? '#4a3a5e' : ['#e3c78a', '#efe7da', '#cfe6f5', '#e3c78a'][b.estilo];
      const s = g.createLinearGradient(x, 0, x + a, 0); s.addColorStop(0, 'rgba(0,0,0,.42)'); s.addColorStop(0.22, 'rgba(255,255,255,.16)'); s.addColorStop(0.7, 'rgba(0,0,0,.05)'); s.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = oro; const H = h - y; if (b.estilo !== 1) { for (const f of [0.045, 0.075, 0.9, 0.93]) g.fillRect(x + 1, y + H * f, a - 2, 1.4); }
      g.save(); g.translate(x + a / 2, y + H * 0.10); g.rotate(Math.PI / 2); g.textBaseline = 'middle'; g.textAlign = 'left'; const letra = ['600 {}px "Exo 2", sans-serif', 'italic 500 {}px "Exo 2", serif', '700 {}px "Exo 2", sans-serif', '600 {}px "Orbitron", sans-serif'][b.estilo], chica = `500 ${Math.max(3, Math.round(Math.min(a * 0.42, 10)))}px "Exo 2", sans-serif`, todo = H * 0.78, tope = Math.min(a * 0.6, 17), mide = (f, t) => { g.font = f; return g.measureText(t).width; }, cabe = l => { const q = Math.min(tope, 16 * l / mide(letra.replace('{}', 16), b.t)); return q < 9 ? Math.floor(q * 2) / 2 : Math.floor(q); };   // a pasos de medio píxel o de uno: en Windows cada tamaño de letra nuevo cuesta tiempo
      let q = cabe(todo - (b.a ? mide(chica, b.a) + 7 : 0)), firma = b.a; if (firma && q < Math.min(8, tope * 0.7)) { firma = ''; q = cabe(todo); }   // en un título largo, el autor no cabe: mejor que se lea el título
      g.font = letra.replace('{}', q); g.fillText(b.t, 0, 1); if (firma) { g.textAlign = 'right'; g.font = chica; g.globalAlpha = 0.85; g.fillText(firma, todo, 1); g.globalAlpha = 1; } g.restore();
      g.fillStyle = s; g.fillRect(x, y, a, H + 2);
    }
  };
}
/** Las baldas llenas. huecos: [{ x0, x1, y }] en las medidas de la estantería (z hacia fuera); devuelve una geometría con uv por tira. */
export function llena(T, huecos, fondo, azar, { techo = 1.6, claros = 0.16 } = {}) {
  const B = T.flatMap(t => t.bloques), S = T.map(() => ({ P: [], N: [], U: [], I: [] })), cara = (s, a, b, c, d, n, u) => { const o = s.P.length / 3; s.P.push(...a, ...b, ...c, ...d); for (let i = 0; i < 4; i++) s.N.push(...n); s.U.push(...u); s.I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  let antes = -1; for (const { x0, x1, y } of huecos) {
    let x = x0 + azar.entre(0, 0.03), dz = 0; while (x < x1 - 0.06) {
      if (azar() < claros * 0.6) { x += azar.entre(0.06, 0.3); continue; } let b = null; for (let i = 0; i < 9 && !b; i++) { const j = Math.floor(azar() * B.length); if (j !== antes && x + B[j].ancho < x1) { b = B[j]; antes = j; } } if (!b) break;
      const s = S[b.tira], z = fondo - 0.035 - azar.entre(0, 0.045), a = x, c = x + b.ancho, t = y + b.alto, v1 = b.alto / ALTO_TIRA, um = b.u0 + 0.006, uc = 1 - 3 / (ANCHO_TIRA * PX); cara(s, [a, y, z], [c, y, z], [c, t, z], [a, t, z], [0, 0, 1], [b.u0, 0, b.u1, 0, b.u1, v1, b.u0, v1]);
      if (y < techo) cara(s, [a, t - 0.004, z - 0.004], [c, t - 0.004, z - 0.004], [c, t - 0.004, z - 0.16], [a, t - 0.004, z - 0.16], [0, 1, 0], [uc, 0.1, uc, 0.1, uc, 0.5, uc, 0.5]); cara(s, [a, y, z - 0.16], [a, y, z], [a, t, z], [a, t, z - 0.16], [-1, 0, 0], [um, 0.02, um, 0.02, um, 0.03, um, 0.03]); cara(s, [c, y, z], [c, y, z - 0.16], [c, t, z - 0.16], [c, t, z], [1, 0, 0], [b.u1 - 0.006, 0.02, b.u1 - 0.006, 0.02, b.u1 - 0.006, 0.03, b.u1 - 0.006, 0.03]); x = c + (azar() < claros * 0.5 ? azar.entre(0.03, 0.2) : 0.002);
    }
  } void 0; return S.map(s => { if (!s.I.length) return null; const g = deListas(s.P, s.N, s.I); g.setAttribute('uv', new THREE.Float32BufferAttribute(s.U, 2)); return g; });
}
