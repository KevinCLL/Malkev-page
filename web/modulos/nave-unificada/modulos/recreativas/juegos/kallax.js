/**
 * «Orden en la Kallax» · recreativa de la Sala recreativa de La Malkevnia.
 *
 * Un puzle tranquilo de ordenar (aquí no cae nada ni se borran líneas): por la cinta de
 * arriba llegan cajas de juegos de mesa y hay que guardarlas en la estantería de 4 × 4
 * cubos del capitán. Tres cajas de la misma categoría (color) en un cubo lo dejan
 * «¡Ordenado!» y se archivan. Si llegan a esperar seis cajas en la cinta, se atasca.
 *
 *   ◀ ▶ ▲ ▼  elige cubo
 *   A        deja la caja de la mano en el cubo (con la mano vacía, pide otra caja)
 *   B        cambia la caja de la mano por la de arriba del cubo (con la mano vacía, la coge)
 *
 * Cajas especiales: el comodín (dado arcoíris, vale por cualquier color) y la caja de
 * mudanza (se lleva al trastero todo lo que haya en el cubo donde la sueltes).
 */

/* ------------------------------------------------------------------ datos */

const CATEGORIAS = [
  { nombre: 'Estrategia', color: '#b59bff', pictos: ['meeple', 'torre'] },
  { nombre: 'Cooperativo', color: '#7fd6ff', pictos: ['cohete', 'corazon'] },
  { nombre: 'Party', color: '#ff6ad5', pictos: ['carta', 'estrella'] },
  { nombre: 'Rol', color: '#ffc27a', pictos: ['dragon', 'espada'] },
  { nombre: 'Clásicos', color: '#8affc1', pictos: ['dado', 'peon'] },
];
const COMODIN = 5, MUDANZA = 6;
const SPR_COMODIN = 30, SPR_MUDANZA = 31;

// pictogramas de 7 × 7 que lleva cada caja en el canto
const PICTOS = {
  meeple: ['..###..', '..###..', '#######', '#######', '..###..', '.##.##.', '##...##'],
  torre: ['#.#.#.#', '#######', '.#####.', '.##.##.', '.##.##.', '.#####.', '#######'],
  cohete: ['...#...', '..###..', '..#.#..', '..###..', '.#####.', '##.#.##', '...#...'],
  corazon: ['.##.##.', '#######', '#######', '#######', '.#####.', '..###..', '...#...'],
  carta: ['.#####.', '.#...#.', '.#.#.#.', '.##.##.', '.#.#.#.', '.#...#.', '.#####.'],
  estrella: ['...#...', '...#...', '#######', '.#####.', '..###..', '.##.##.', '##...##'],
  dragon: ['#.....#', '##...##', '###.###', '.#####.', '..###..', '..#.#..', '.#...#.'],
  espada: ['......#', '.....#.', '....#..', '#..#...', '.##....', '.##....', '#..#...'],
  dado: ['#######', '#.....#', '#.#.#.#', '#.....#', '#.#.#.#', '#.....#', '#######'],
  peon: ['..###..', '..###..', '...#...', '..###..', '..###..', '.#####.', '#######'],
  flechas: ['.#...#.', '###.###', '.#...#.', '.#...#.', '.#...#.', '.......', '#######'],
};

/* ------------------------------------------------------------------ geometría (px lógicos) */

const CW = 34, CH = 32, T = 3;                   // hueco de cada cubo y grosor de los tableros
const SX = 84, SY = 44;                          // esquina de la estantería
const SW = 4 * CW + 5 * T, SH = 4 * CH + 5 * T;  // 151 × 143
const BW = 30, BH = 9;                           // caja tumbada, vista de frente
const CINTA_Y = 22, RAIL_Y = 31;                 // cajas sobre la cinta · superficie de la cinta
const HUECO_X0 = 8, HUECO_DX = 46, MAX_ESPERA = 5;
const BOCA_X = 286;                              // por aquí salen las cajas
const ATASCO_X = HUECO_X0 + MAX_ESPERA * HUECO_DX;
const SUELO_Y = 181;
const PANEL_X = 4, PANEL_Y = 44, PANEL_W = 76, PANEL_H = 132;
const OJO_X = 282, OJO_Y = 96, OJO_R = 22;       // ojo de buey
const GATO_X = 290, GATO_Y = 187;
const BANNER_Y = 91, BANNER_H = 48;              // franja de «¡NIVEL 2!» y compañía
const CONT_X = PANEL_X + PANEL_W / 2, CONT_Y = PANEL_Y + 26; // contador de ordenados
const VENTANA_COMBO = 5;
const CX = [], CY = [];
for (let i = 0; i < 16; i++) { CX.push(SX + T + (i & 3) * (CW + T)); CY.push(SY + T + (i >> 2) * (CH + T)); }
const huecoY = (i, k) => CY[i] + CH - BH * (k + 1);

export default {
  id: 'kallax',
  titulo: 'Orden en la Kallax',
  subtitulo: 'Cada juego en su cubo',
  descripcion: 'Por la cinta llegan cajas de juegos de mesa. Guárdalas en la estantería del capitán: tres del mismo color en un cubo y queda ordenado. Que no se atasque la cinta.',
  color: '#ffc27a',
  colores: ['#ffc27a', '#b59bff'],
  ancho: 320,
  alto: 240,
  mando: { direcciones: 'cuatro', botones: { a: 'Guardar', b: 'Cambiar' } },
  instrucciones: [
    '◀ ▶ ▲ ▼ elige cubo · A guarda la caja',
    'B cambia tu caja por la de arriba',
    'Tres del mismo color: ¡ordenado!',
  ],
  records: [60000, 36000, 20000, 9000, 3000],

  crear(api) {
    const { PALETA, azar, limitar } = api;
    const S = Math.max(1, Math.round((api.pantalla && api.pantalla.escala) || 2));
    const PI2 = Math.PI * 2;
    const son = api.sonido;

    /* ============================================================ lienzos precalculados */

    function lienzo(w, h) {
      const c = document.createElement('canvas');
      c.width = Math.ceil(w * S); c.height = Math.ceil(h * S);
      const x = c.getContext('2d', { willReadFrequently: true });   // se pinta una vez: con el procesador, Chrome no prepara programas para ello
      x.setTransform(S, 0, 0, S, 0, 0);
      x.imageSmoothingEnabled = false;
      return [c, x];
    }

    // aclara (k > 1, hacia blanco) u oscurece (k < 1, hacia el violeta de la noche)
    function tono(hex, k) {
      const n = parseInt(hex.slice(1), 16);
      let r = (n >> 16) & 255, v = (n >> 8) & 255, b = n & 255;
      if (k >= 1) { const u = Math.min(1, k - 1); r += (255 - r) * u; v += (255 - v) * u; b += (255 - b) * u; }
      else { r = 17 + (r - 17) * k; v = 11 + (v - 11) * k; b = 34 + (b - 34) * k; }
      return `rgb(${r | 0},${v | 0},${b | 0})`;
    }

    function picto(c, nombre, x, y, color) {
      const p = PICTOS[nombre];
      c.fillStyle = color;
      for (let r = 0; r < 7; r++) for (let q = 0; q < 7; q++) if (p[r][q] === '#') c.fillRect(x + q, y + r, 1, 1);
    }

    /* ---------- atlas de cajas: 5 categorías × 2 pictogramas × 3 franjas + comodín + mudanza */
    const [lAtlas, at] = lienzo(8 * 32, 4 * 11);
    const SPX = new Float32Array(32), SPY = new Float32Array(32);

    function pintarCaja(c, x, y, base, pic, raya, n) {
      const luz = tono(base, 1.45), sombra = tono(base, 0.62), tinta = tono(base, 0.3);
      c.fillStyle = base; c.fillRect(x, y, BW, BH);
      c.fillStyle = luz; c.fillRect(x, y, BW, 1);
      c.fillStyle = sombra; c.fillRect(x, y + BH - 2, BW, 1); c.fillRect(x + BW - 1, y + 1, 1, BH - 2);
      c.fillStyle = tinta; c.fillRect(x, y + BH - 1, BW, 1);
      const largo = 6 + ((n * 5) % 7);
      if (raya === 0) {
        c.fillStyle = luz; c.fillRect(x + 22, y + 1, 3, BH - 3);
        c.fillStyle = tinta; c.fillRect(x + 11, y + 3, Math.min(9, largo), 2);
      } else if (raya === 1) {
        c.fillStyle = sombra; c.fillRect(x + 10, y + 5, BW - 12, 2);
        c.fillStyle = luz; c.fillRect(x + 11, y + 2, largo + 3, 1);
      } else {
        c.fillStyle = tinta; c.fillRect(x + BW - 7, y + 1, 1, BH - 3); c.fillRect(x + BW - 5, y + 1, 1, BH - 3);
        c.fillStyle = luz; c.fillRect(x + 11, y + 3, Math.min(10, largo), 2);
      }
      picto(c, pic, x + 2, y + 1, tinta);
    }

    function pintarComodin(c, x, y) {
      for (let k = 0; k < 5; k++) { c.fillStyle = CATEGORIAS[k].color; c.fillRect(x + k * 6, y, 6, BH); }
      c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(x, y, BW, 1);
      c.fillStyle = 'rgba(17,11,34,0.5)'; c.fillRect(x, y + BH - 1, BW, 1);
      c.fillStyle = '#ffffff'; c.fillRect(x + 11, y + 1, 7, 7);
      c.fillStyle = '#1c1436';
      c.fillRect(x + 12, y + 2, 1, 1); c.fillRect(x + 16, y + 2, 1, 1); c.fillRect(x + 14, y + 4, 1, 1);
      c.fillRect(x + 12, y + 6, 1, 1); c.fillRect(x + 16, y + 6, 1, 1);
    }

    function pintarMudanza(c, x, y) {
      c.fillStyle = '#b48a58'; c.fillRect(x, y, BW, BH);
      c.fillStyle = '#dcbb88'; c.fillRect(x, y, BW, 1);
      c.fillStyle = '#d2ae78'; c.fillRect(x + 12, y + 1, 6, BH - 2);
      c.fillStyle = '#8a643c'; c.fillRect(x, y + BH - 2, BW, 1);
      c.fillStyle = '#4f3520'; c.fillRect(x, y + BH - 1, BW, 1);
      picto(c, 'flechas', x + 2, y + 1, '#4f3520');
      c.fillStyle = '#ff6b81'; c.fillRect(x + 21, y + 3, 6, 1); c.fillRect(x + 21, y + 5, 4, 1);
    }

    for (let s = 0; s < 32; s++) {
      const x = (s % 8) * 32, y = Math.floor(s / 8) * 11;
      SPX[s] = x * S; SPY[s] = y * S;
      if (s < 30) {
        const cat = Math.floor(s / 6), pic = Math.floor((s % 6) / 3), raya = s % 3;
        pintarCaja(at, x, y, CATEGORIAS[cat].color, CATEGORIAS[cat].pictos[pic], raya, s);
      } else if (s === SPR_COMODIN) pintarComodin(at, x, y);
      else pintarMudanza(at, x, y);
    }

    function caja(g, spr, x, y) {
      g.drawImage(lAtlas, SPX[spr], SPY[spr], BW * S, BH * S, Math.round(x), Math.round(y), BW, BH);
    }
    function cajaEscalada(g, spr, cx, cy, e) {
      const w = BW * e, h = BH * e;
      g.drawImage(lAtlas, SPX[spr], SPY[spr], BW * S, BH * S, cx - w / 2, cy - h / 2, w, h);
    }

    /* ---------- banda de rodadura de la cinta (se desplaza con drawImage) */
    const [lBanda, bd] = lienzo(300, 2);
    bd.fillStyle = '#3b2f6c'; bd.fillRect(0, 0, 300, 2);
    bd.fillStyle = '#6253a8'; for (let x = 0; x < 300; x += 6) bd.fillRect(x, 0, 2, 1);
    bd.fillStyle = '#1d1638'; for (let x = 3; x < 300; x += 6) bd.fillRect(x, 1, 1, 1);

    /* ---------- espacio que se ve por el ojo de buey */
    const [lEspacio, es] = lienzo(96, 48);
    {
      es.fillStyle = '#07050f'; es.fillRect(0, 0, 96, 48);
      const nebula = (x, y, r, color) => {
        const gr = es.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, api.rgba(color, 0.32)); gr.addColorStop(1, api.rgba(color, 0));
        es.fillStyle = gr; es.fillRect(0, 0, 96, 48);
      };
      nebula(24, 18, 26, PALETA.rosa); nebula(70, 32, 30, PALETA.violeta); nebula(96, 20, 18, PALETA.cian); nebula(0, 20, 18, PALETA.cian);
      const colores = [PALETA.blanco, PALETA.lila, PALETA.cian, PALETA.ambar];
      for (let k = 0; k < 46; k++) {
        es.globalAlpha = 0.4 + azar() * 0.6;
        es.fillStyle = colores[Math.floor(azar() * colores.length)];
        const t2 = azar() < 0.15 ? 1 : 0.5;
        es.fillRect(Math.floor(azar() * 96), Math.floor(azar() * 48), t2, t2);
      }
      es.globalAlpha = 1;
    }

    /* ---------- la sala: pared, suelo, estantería, cinta, panel y ojo de buey */
    const [lFondo, f] = lienzo(320, 240);
    {
      // pared
      let gr = f.createLinearGradient(0, 0, 0, SUELO_Y);
      gr.addColorStop(0, '#0d081e'); gr.addColorStop(1, '#1d1539');
      f.fillStyle = gr; f.fillRect(0, 0, 320, SUELO_Y);
      gr = f.createRadialGradient(160, 18, 8, 160, 70, 180);
      gr.addColorStop(0, 'rgba(255,194,122,0.10)'); gr.addColorStop(1, 'rgba(255,194,122,0)');
      f.fillStyle = gr; f.fillRect(0, 0, 320, SUELO_Y);
      for (let x = 30; x < 320; x += 58) {
        f.fillStyle = 'rgba(0,0,0,0.3)'; f.fillRect(x, 16, 1, SUELO_Y - 16);
        f.fillStyle = 'rgba(181,155,255,0.07)'; f.fillRect(x + 1, 16, 1, SUELO_Y - 16);
        f.fillStyle = 'rgba(181,155,255,0.16)';
        for (let y = 52; y < SUELO_Y - 4; y += 44) { f.fillRect(x - 3, y, 1, 1); f.fillRect(x + 4, y, 1, 1); }
      }
      f.fillStyle = 'rgba(0,0,0,0.28)'; f.fillRect(0, 148, 320, 1);
      f.fillStyle = 'rgba(181,155,255,0.06)'; f.fillRect(0, 149, 320, 1);
      // zócalo y suelo
      gr = f.createLinearGradient(0, SUELO_Y, 0, 240);
      gr.addColorStop(0, '#130d28'); gr.addColorStop(1, '#06040c');
      f.fillStyle = gr; f.fillRect(0, SUELO_Y, 320, 240 - SUELO_Y);
      f.fillStyle = '#31275a'; f.fillRect(0, SUELO_Y, 320, 1);
      f.fillStyle = 'rgba(0,0,0,0.35)'; f.fillRect(0, SUELO_Y + 1, 320, 2);
      f.strokeStyle = 'rgba(181,155,255,0.07)'; f.lineWidth = 1;
      for (let k = -7; k <= 7; k++) { f.beginPath(); f.moveTo(160 + k * 26, SUELO_Y + 1); f.lineTo(160 + k * 64, 240); f.stroke(); }
      for (const y of [196, 214, 236]) { f.fillStyle = 'rgba(181,155,255,0.05)'; f.fillRect(0, y, 320, 1); }
      // alfombra bajo la estantería
      f.fillStyle = 'rgba(120,90,200,0.16)';
      f.beginPath(); f.ellipse(160, SY + SH + 6, 104, 9, 0, 0, PI2); f.fill();
      f.strokeStyle = 'rgba(220,208,255,0.12)';
      f.beginPath(); f.ellipse(160, SY + SH + 6, 98, 7, 0, 0, PI2); f.stroke();

      // franja del marcador
      f.fillStyle = 'rgba(7,5,15,0.7)'; f.fillRect(0, 0, 320, 16);
      f.fillStyle = 'rgba(181,155,255,0.2)'; f.fillRect(0, 16, 320, 1);

      // estantería: sombra, tableros y huecos con algo de profundidad
      f.fillStyle = 'rgba(0,0,0,0.4)'; f.fillRect(SX + 4, SY + 3, SW, SH);
      f.fillStyle = 'rgba(0,0,0,0.5)';
      f.beginPath(); f.ellipse(160, SY + SH + 1, 84, 3, 0, 0, PI2); f.fill();
      f.fillStyle = '#cfc6ec'; f.fillRect(SX, SY, SW, SH);
      for (let r = 0; r <= 4; r++) {
        const y = SY + r * (CH + T);
        f.fillStyle = '#f0ecff'; f.fillRect(SX, y, SW, 1);
        f.fillStyle = '#9d93c6'; f.fillRect(SX, y + T - 1, SW, 1);
      }
      for (let c = 0; c <= 4; c++) {
        const x = SX + c * (CW + T);
        f.fillStyle = '#e4defa'; f.fillRect(x, SY + 1, 1, SH - 1);
        f.fillStyle = '#a99fd0'; f.fillRect(x + T - 1, SY + 1, 1, SH - 1);
      }
      f.fillStyle = '#8b81b8'; f.fillRect(SX, SY + SH - 1, SW, 1);
      for (let i = 0; i < 16; i++) {
        const x = CX[i], y = CY[i];
        gr = f.createLinearGradient(0, y, 0, y + CH);
        gr.addColorStop(0, '#0b0719'); gr.addColorStop(1, '#1f1742');
        f.fillStyle = gr; f.fillRect(x, y, CW, CH);
        f.fillStyle = 'rgba(181,155,255,0.07)'; f.fillRect(x, y, 3, CH); f.fillRect(x + CW - 3, y, 3, CH);
        f.fillStyle = 'rgba(0,0,0,0.4)'; f.fillRect(x, y, CW, 3);
        f.strokeStyle = 'rgba(0,0,0,0.3)'; f.strokeRect(x + 3.5, y + 3.5, CW - 7, CH - 4);
        f.fillStyle = 'rgba(220,208,255,0.18)'; f.fillRect(x, y + CH - 1, CW, 1);
      }

      // panel de registro (pantalla de pared)
      f.fillStyle = 'rgba(0,0,0,0.4)'; f.fillRect(PANEL_X + 2, PANEL_Y + 2, PANEL_W, PANEL_H);
      f.fillStyle = '#3a2d66'; f.fillRect(PANEL_X, PANEL_Y, PANEL_W, PANEL_H);
      gr = f.createLinearGradient(0, PANEL_Y, 0, PANEL_Y + PANEL_H);
      gr.addColorStop(0, '#0f0a22'); gr.addColorStop(1, '#090614');
      f.fillStyle = gr; f.fillRect(PANEL_X + 2, PANEL_Y + 2, PANEL_W - 4, PANEL_H - 4);
      f.fillStyle = 'rgba(181,155,255,0.1)'; f.fillRect(PANEL_X + 2, PANEL_Y + 2, PANEL_W - 4, 1);
      f.fillStyle = '#5b4c94';
      for (const [x, y] of [[PANEL_X + 1, PANEL_Y + 1], [PANEL_X + PANEL_W - 3, PANEL_Y + 1], [PANEL_X + 1, PANEL_Y + PANEL_H - 3], [PANEL_X + PANEL_W - 3, PANEL_Y + PANEL_H - 3]]) f.fillRect(x, y, 2, 2);
      f.fillStyle = 'rgba(181,155,255,0.2)'; f.fillRect(PANEL_X + 6, PANEL_Y + 70, PANEL_W - 12, 1);

      // ojo de buey (el cristal se pinta en cada fotograma)
      f.fillStyle = 'rgba(0,0,0,0.4)'; f.beginPath(); f.arc(OJO_X + 2, OJO_Y + 2, OJO_R + 7, 0, PI2); f.fill();
      f.fillStyle = '#2a2050'; f.beginPath(); f.arc(OJO_X, OJO_Y, OJO_R + 7, 0, PI2); f.fill();
      f.fillStyle = '#4b3e84'; f.beginPath(); f.arc(OJO_X, OJO_Y, OJO_R + 5, 0, PI2); f.fill();
      f.fillStyle = '#1a1336'; f.beginPath(); f.arc(OJO_X, OJO_Y, OJO_R + 1, 0, PI2); f.fill();
      f.fillStyle = '#9f92d6';
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * PI2;
        f.fillRect(Math.round(OJO_X + Math.cos(a) * (OJO_R + 3.5)) - 1, Math.round(OJO_Y + Math.sin(a) * (OJO_R + 3.5)) - 1, 2, 2);
      }
      f.strokeStyle = 'rgba(220,208,255,0.25)'; f.beginPath(); f.arc(OJO_X, OJO_Y, OJO_R + 6.5, 3.4, 4.6); f.stroke();

      // planta en una maceta
      const px = 246, py = SUELO_Y + 3;
      f.fillStyle = '#3d7a63';
      for (const [a, l] of [[-2.0, 15], [-1.6, 19], [-1.2, 16], [-2.4, 12], [-0.8, 12]]) {
        f.beginPath(); f.ellipse(px + Math.cos(a) * l * 0.5, py - 10 + Math.sin(a) * l * 0.5, l * 0.5, 2.4, a, 0, PI2); f.fill();
      }
      f.fillStyle = '#8affc1'; f.globalAlpha = 0.35;
      f.beginPath(); f.ellipse(px - 2, py - 18, 6, 1.6, -1.6, 0, PI2); f.fill(); f.globalAlpha = 1;
      f.fillStyle = '#b06a5a'; f.fillRect(px - 6, py - 10, 12, 9);
      f.fillStyle = '#d08a72'; f.fillRect(px - 7, py - 11, 14, 2);
      f.fillStyle = 'rgba(0,0,0,0.3)'; f.fillRect(px + 3, py - 9, 3, 8);

      // cojín del gato
      f.fillStyle = 'rgba(0,0,0,0.45)'; f.beginPath(); f.ellipse(GATO_X, GATO_Y + 6, 20, 3.5, 0, 0, PI2); f.fill();
      f.fillStyle = '#4a3a86'; f.beginPath(); f.ellipse(GATO_X, GATO_Y + 4, 19, 4.5, 0, 0, PI2); f.fill();
      f.fillStyle = '#6a58b0'; f.beginPath(); f.ellipse(GATO_X, GATO_Y + 3, 17, 3, 0, 0, PI2); f.fill();

      // cinta: soportes, cuerpo, rodillos, zona de atasco y pilotos
      f.fillStyle = '#20183c';
      for (let x = 20; x < 290; x += 54) f.fillRect(x, RAIL_Y + 6, 2, 6);
      f.fillStyle = '#2b2250'; f.fillRect(4, RAIL_Y, 286, 6);
      f.fillStyle = '#4c3f80'; f.fillRect(4, RAIL_Y + 2, 286, 1);
      f.fillStyle = '#140e2a'; f.fillRect(4, RAIL_Y + 5, 286, 1);
      for (const x of [6, 288]) { f.fillStyle = '#5b4c94'; f.beginPath(); f.arc(x, RAIL_Y + 3, 3, 0, PI2); f.fill(); f.fillStyle = '#1a1336'; f.fillRect(x - 0.5, RAIL_Y + 2.5, 1, 1); }
      f.fillStyle = '#5b4c94'; f.fillRect(2, RAIL_Y - 7, 2, 10);
      for (let x = ATASCO_X - 6; x < 282; x += 6) {
        f.fillStyle = '#ffc27a'; f.globalAlpha = 0.55;
        f.beginPath(); f.moveTo(x, RAIL_Y + 5); f.lineTo(x + 3, RAIL_Y + 2); f.lineTo(x + 6, RAIL_Y + 2); f.lineTo(x + 3, RAIL_Y + 5); f.closePath(); f.fill();
      }
      f.globalAlpha = 1;
      for (let j = 0; j < MAX_ESPERA; j++) { f.fillStyle = '#120c24'; f.fillRect(HUECO_X0 + j * HUECO_DX + 12, RAIL_Y + 7, 6, 3); }

      // boca de la cinta en la pared
      f.fillStyle = '#3a2d66'; f.fillRect(284, 16, 34, 25);
      f.fillStyle = '#05030b'; f.fillRect(286, 18, 30, 19);
      f.fillStyle = 'rgba(181,155,255,0.25)'; f.fillRect(284, 16, 34, 1);
      f.fillStyle = '#120c24'; f.fillRect(286, 38, 30, 2);
      f.fillStyle = '#2a2050'; f.beginPath(); f.arc(278, 21, 4, 0, PI2); f.fill();
    }

    /* ---------- decorado del título (fijo; solo se anima con t) */
    const deco = [];
    for (let i = 0; i < 16; i++) {
      const n = [0, 1, 2, 2, 3, 3, 3][Math.floor(azar() * 7)];
      const cat = Math.floor(azar() * 5), pila = [];
      for (let k = 0; k < n; k++) pila.push(cat * 6 + Math.floor(azar() * 6));
      deco.push(pila);
    }
    const decoOrden = [];
    for (let i = 0; i < 16; i++) decoOrden.push(i);
    for (let i = 15; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); const x = decoOrden[i]; decoOrden[i] = decoOrden[j]; decoOrden[j] = x; }
    const decoCinta = [];
    for (let k = 0; k < 9; k++) decoCinta.push(k === 4 ? SPR_COMODIN : Math.floor(azar() * 30));

    /* ============================================================ estado de la partida */

    const cubos = [];
    for (let i = 0; i < 16; i++) cubos.push([]);
    const destello = new Float32Array(16), sacudida = new Float32Array(16);
    const colorDestello = new Array(16).fill(PALETA.blanco);
    const rep = new Float32Array(4);
    const cuenta = new Int8Array(5);
    const parts = api.crearParticulas(240);
    const flotantes = [];
    for (let k = 0; k < 12; k++) flotantes.push({ v: false, s: '', x: 0, y: 0, t: 0, d: 1, color: '#fff', tam: 14 });
    const banner = { s: '', s2: '', t: 0, d: 0, w: 0, color: PALETA.ambar };
    // dos franjas en penumbra detrás de las letras del título, que se perdían entre las cajas de colores
    const velos = [[32, 74], [108, 64]].map(([y, h]) => {
      const v = api.g.createLinearGradient(0, y, 0, y + h);
      for (const [k, a] of [[0, 0], [0.18, 0.62], [0.82, 0.62], [1, 0]]) v.addColorStop(k, `rgba(7,5,15,${a})`);
      return { v, y, h };
    });
    const consejo = { s: '', t: 0, d: 0, prio: 0, color: PALETA.lila };
    const vistos = { comodin: false, mudanza: false, pedir: false, cambio: false, lleno: false, consejoB: false };

    let cinta = [], mano = null, cursor = 9, curX = CX[9], curY = CY[9];
    let nivel = 1, ordenados = 0, ordenNivel = 0, combo = 0, tCombo = 0;
    let tSig = 4, intervaloAct = 4, fase = 0, tJuego = 0, tVacio = 0, avisado = 0;
    let terminando = 0, acabada = false, atascada = null;
    let archivadas = [];
    let bump = 0, alertaGato = 0, solapa = 0, paquetes = 0;
    let _mx = 0, _my = 0;

    // textos del marcador, recalculados solo cuando cambian
    let cPuntos = -1, tPuntos = '', cRecord = -1, tRecord = '', cNivel = -1, tNivel = '', cOrden = -1, tOrden = '';

    // 4 s al empezar, ~1 s en el nivel 10 y sigue apretando un poco hasta que no haya quien pueda
    const intervalo = () => (nivel <= 10 ? 4 * Math.pow(0.86, nivel - 1) : Math.max(0.6, 1.03 - 0.03 * (nivel - 10)));
    const velCinta = () => 150 + 7 * Math.min(12, nivel - 1);
    const panDe = x => Math.max(-0.6, Math.min(0.6, (x - 160) / 200));
    const colorDe = cat => (cat < 5 ? CATEGORIAS[cat].color : cat === COMODIN ? PALETA.blanco : '#d2ae78');

    /* ---------- reglas */

    // categoría común de las m primeras cajas: -2 vacío o solo comodines, -1 revuelto
    function categoriaDe(cubo, m = cubo.length) {
      let c = -2;
      for (let k = 0; k < m; k++) {
        const q = cubo[k].cat;
        if (q === COMODIN) continue;
        if (c === -2) c = q; else if (q !== c) return -1;
      }
      return c;
    }
    // categoría que quedaría al cambiar la de arriba por una caja de categoría h
    function categoriaTrasCambio(cubo, h) {
      const c = categoriaDe(cubo, cubo.length - 1);
      if (c === -1) return -1;
      if (h === COMODIN) return c;
      if (c === -2) return h;
      return c === h ? c : -1;
    }
    function intrusos(cubo) {
      const n = cubo.length;
      if (!n) return 0;
      let w = 0, m = 0;
      cuenta.fill(0);
      for (let k = 0; k < n; k++) { const q = cubo[k].cat; if (q === COMODIN) w++; else cuenta[q]++; }
      for (let k = 0; k < 5; k++) if (cuenta[k] > m) m = cuenta[k];
      return n - m - w;
    }
    // la de arriba sobra: sin ella el cubo queda limpio
    const sobraArriba = cubo => cubo.length >= 2 && categoriaDe(cubo) === -1 && categoriaDe(cubo, cubo.length - 1) !== -1;
    function revueltos() { let n = 0; for (const c of cubos) if (categoriaDe(c) === -1) n++; return n; }
    function cajasEnEstanteria() { let n = 0; for (const c of cubos) n += c.length; return n; }

    function nuevaCaja() {
      const r = azar();
      const pMud = nivel >= 3 && cajasEnEstanteria() > 2 ? Math.min(0.1, 0.025 + 0.02 * revueltos()) : 0;
      const pCom = nivel >= 2 ? 0.055 : 0;
      let cat;
      if (r < pMud) cat = MUDANZA;
      else if (r < pMud + pCom) cat = COMODIN;
      else cat = Math.floor(azar() * (nivel >= 4 ? 5 : 4));
      const spr = cat === MUDANZA ? SPR_MUDANZA : cat === COMODIN ? SPR_COMODIN : cat * 6 + Math.floor(azar() * 6);
      return { cat, spr, x: BOCA_X, y: CINTA_Y, fx: BOCA_X, fy: CINTA_Y, t: 1, d: 1, arco: 0, ox: Math.floor(azar() * 3) - 1 };
    }

    function lanzar(b, d, arco = 0) { b.fx = b.x; b.fy = b.y; b.t = 0; b.d = d; b.arco = arco; }

    function decir(s, d, prio = 1, color = PALETA.lila) {
      if (consejo.t < consejo.d && consejo.prio > prio) return;
      if (consejo.s !== s || consejo.t >= consejo.d) consejo.t = 0;
      consejo.s = s; consejo.d = Math.max(d, consejo.t + 0.05); consejo.prio = prio; consejo.color = color;
    }
    function mostrarBanner(s, s2, color, d) { banner.s = s; banner.s2 = s2; banner.color = color; banner.t = 0; banner.d = d; banner.w = Math.max(SW, api.medir(s, 28), api.medir(s2, 14)) + 28; }
    function flotante(s, x, y, color, tam = 14, d = 1.1) {
      let q = flotantes[0];
      for (const p of flotantes) { if (!p.v) { q = p; break; } if (p.t > q.t) q = p; }
      const w = s.length * tam * 0.2 + 3;   // medio ancho: ni encima del panel ni fuera de la pantalla
      q.s = s; q.x = limitar(x, PANEL_X + PANEL_W + w, 320 - w); q.y = y; q.t = 0; q.d = d; q.color = color; q.tam = tam;
      q.v = api.relevar(q, flotantes.filter(p => p.v));
    }

    function mover(dx, dy) {
      const c = (cursor & 3) + dx, fi = (cursor >> 2) + dy;
      if (c < 0 || c > 3 || fi < 0 || fi > 3) { son.tono({ f: 260, dur: 0.03, tipo: 'triangle', vol: 0.02 }); return; }
      cursor = fi * 4 + c;
      son.tono({ f: 620 + fi * 30, dur: 0.03, tipo: 'triangle', vol: 0.025, pan: panDe(CX[cursor]) });
    }

    function tomarDeCinta() {
      const b = cinta.shift();
      mano = b;
      lanzar(b, 0.26, 14);
      if (b.cat === COMODIN && !vistos.comodin) { vistos.comodin = true; decir('Comodín: vale por cualquier color', 3.6, 2, PALETA.blanco); }
      if (b.cat === MUDANZA && !vistos.mudanza) { vistos.mudanza = true; decir('Mudanza: vacía el cubo que elijas', 3.6, 2, PALETA.ambar); }
    }

    function llegaCaja() {
      if (cinta.length >= MAX_ESPERA) { atasco(); return; }
      cinta.push(nuevaCaja());
      intervaloAct = intervalo() * (0.88 + azar() * 0.24);
      if (nivel >= 5 && azar() < Math.min(0.24, 0.08 + 0.02 * (nivel - 5))) intervaloAct = 0.5; // racha: llegan dos seguidas
      tSig = intervaloAct;
      solapa = 0.35;
      son.ruido({ dur: 0.1, vol: 0.035, filtro: 1500, tipo: 'bandpass', q: 1.4, pan: 0.7 });
      son.tono({ f: 170, dur: 0.05, tipo: 'sine', vol: 0.04, pan: 0.7 });
      const n = cinta.length + (mano ? 0 : -1);
      if (n >= 4 && avisado <= 0) {
        avisado = 2.5;
        son.tono({ f: 988, dur: 0.06, tipo: 'sine', vol: 0.045, pan: 0.6 });
        son.tono({ f: 988, dur: 0.06, tipo: 'sine', vol: 0.045, retardo: 0.12, pan: 0.6 });
        if (n >= 5) decir('¡Cinta llena! Guarda cajas ya', 2.4, 4, PALETA.rojo);
        else decir('¡Que se llena la cinta!', 2.2, 3, PALETA.rosa);
      }
    }

    function colocar(i) {
      const cubo = cubos[i], b = mano, n = cubo.length;
      mano = null;
      const c = categoriaDe(cubo);
      const encaja = n > 0 && c !== -1 && (c === -2 || b.cat === COMODIN || c === b.cat);
      lanzar(b, 0.09);
      cubo.push(b);
      const x = CX[i] + CW / 2, p = panDe(x);
      son.tono({ f: 210, f2: 140, dur: 0.08, tipo: 'sine', vol: 0.1, pan: p });
      if (encaja) son.tono({ f: [523, 659, 784][Math.min(2, n)], dur: 0.1, tipo: 'triangle', vol: 0.05, retardo: 0.03, pan: p });
      if (b.cat === COMODIN) son.arpegio([88, 91, 96], { paso: 0.04, dur: 0.08, tipo: 'sine', vol: 0.045 });
      parts.emitir(x, huecoY(i, n) + BH, { n: 5, vel: 26, angulo: -Math.PI / 2, apertura: 2.6, vida: 0.3, color: PALETA.lila, tam: 1.5, gravedad: 50, azar });
      comprobar(i);
    }

    function comprobar(i) {
      const cubo = cubos[i];
      if (cubo.length === 3 && categoriaDe(cubo) !== -1) ordenar(i);
    }

    function ordenar(i) {
      const cubo = cubos[i];
      const cat = categoriaDe(cubo);
      const color = cat >= 0 ? CATEGORIAS[cat].color : PALETA.blanco;
      combo = tCombo > 0 ? Math.min(5, combo + 1) : 1;
      tCombo = VENTANA_COMBO;
      const pts = 100 * nivel * combo;
      api.sumar(pts);
      ordenados++; ordenNivel++;
      for (let k = 0; k < cubo.length; k++) archivar(cubo[k], 0, i, 0.05 * k);
      cubo.length = 0;
      destello[i] = 0.5; colorDestello[i] = color;
      const x = CX[i] + CW / 2, y = CY[i] + CH / 2;
      parts.emitir(x, y, { n: 26, vel: 90, velMin: 20, colores: [color, PALETA.blanco, PALETA.ambar], vida: 0.75, tam: 2, gravedad: 70, friccion: 1.6, azar });
      flotante('¡ORDENADO!', x, CY[i] - 1, color, 16, 1.15);
      flotante('+' + pts, x, CY[i] + 13, PALETA.blanco, 14, 1.15);
      if (combo > 1) { flotante('COMBO ×' + combo, x, CY[i] + 25, PALETA.rosa, 14, 1.25); alertaGato = 1.6; }
      const base = 72 + 2 * (combo - 1);
      son.arpegio([base, base + 4, base + 7, base + 12], { paso: 0.055, dur: 0.12, tipo: 'triangle', vol: 0.07 });
      if (ordenNivel >= 8) subirNivel();
    }

    function subirNivel() {
      nivel++; ordenNivel = 0;
      const sub = nivel === 2 ? 'Llegan los comodines' : nivel === 3 ? 'Ojo a las cajas de mudanza'
        : nivel === 4 ? 'Nueva categoría: Clásicos' : 'La cinta va un poco más rápida';
      mostrarBanner('¡NIVEL ' + nivel + '!', sub, PALETA.ambar, 2.3);
      son.arpegio([67, 71, 74, 79, 83, 86], { paso: 0.07, dur: 0.14, tipo: 'triangle', vol: 0.07, retardo: 0.3 });
      for (let k = 0; k < 5; k++) parts.emitir(SX + 15 + k * 30, SY - 2, { n: 6, vel: 50, angulo: -Math.PI / 2, apertura: 1.6, colores: [PALETA.ambar, PALETA.lila, PALETA.rosa], vida: 0.9, tam: 2, gravedad: 60, azar });
      if (nivel === 4) alertaGato = 2;
    }

    function usarMudanza(i) {
      const cubo = cubos[i], b = mano, n = cubo.length;
      mano = null;
      archivar(b, 2, i, 0);
      const x = CX[i] + CW / 2;
      if (n) {
        const pts = 15 * n * nivel;
        api.sumar(pts);
        for (let k = 0; k < n; k++) archivar(cubo[k], 1, i, 0.12 + 0.04 * k);
        cubo.length = 0;
        flotante('¡AL TRASTERO!', x, CY[i] - 1, PALETA.ambar, 14, 1.2);
        flotante('+' + pts, x, CY[i] + 12, PALETA.blanco, 14, 1.2);
        son.ruido({ dur: 0.35, vol: 0.06, filtro: 500, filtro2: 2600, tipo: 'bandpass', q: 0.9 });
        son.arpegio([60, 64, 67], { paso: 0.06, dur: 0.1, tipo: 'triangle', vol: 0.06, retardo: 0.12 });
      } else {
        flotante('Nada que guardar', x, CY[i] + 4, PALETA.lila, 14, 1);
        son.tono({ f: 330, f2: 220, dur: 0.12, tipo: 'sine', vol: 0.05 });
      }
    }

    function archivar(b, modo, i, retraso) {
      archivadas.push({ b, modo, i, x0: b.x, y0: b.y, t: -retraso, x: b.x, y: b.y, e: 1, a: 1, luz: 0 });
    }

    function lleno(i) {
      sacudida[i] = 0.3;
      son.tono({ f: 125, dur: 0.1, tipo: 'square', vol: 0.03 });
      son.tono({ f: 118, dur: 0.1, tipo: 'square', vol: 0.03, retardo: 0.09 });
      if (!vistos.lleno) { vistos.lleno = true; decir('Cubo lleno: con B cambias la de arriba', 3.2, 2); }
    }

    function accionA() {
      if (!mano) {
        if (cinta.length === 0) {
          vistos.pedir = true;
          llegaCaja();
          son.tono({ f: 520, f2: 880, dur: 0.09, tipo: 'triangle', vol: 0.05 });
        }
        return;
      }
      if (mano.cat === MUDANZA) { usarMudanza(cursor); return; }
      if (cubos[cursor].length >= 3) { lleno(cursor); return; }
      colocar(cursor);
    }

    function accionB() {
      const cubo = cubos[cursor];
      if (!mano) {
        if (cubo.length) {
          mano = cubo.pop();
          lanzar(mano, 0.14);
          vistos.cambio = true;
          son.tono({ f: 300, f2: 520, dur: 0.08, tipo: 'sine', vol: 0.06, pan: panDe(CX[cursor]) });
        } else son.tono({ f: 260, dur: 0.04, tipo: 'triangle', vol: 0.02 });
        return;
      }
      if (mano.cat === MUDANZA) { usarMudanza(cursor); return; }
      if (!cubo.length) { colocar(cursor); return; }
      vistos.cambio = true;
      const arriba = cubo.pop();
      cubo.push(mano);
      lanzar(mano, 0.14);
      mano = arriba;
      lanzar(mano, 0.14, 4);
      const p = panDe(CX[cursor]);
      son.tono({ f: 420, f2: 620, dur: 0.07, tipo: 'sine', vol: 0.06, pan: p });
      son.tono({ f: 620, f2: 420, dur: 0.07, tipo: 'sine', vol: 0.05, retardo: 0.07, pan: p });
      comprobar(cursor);
    }

    function atasco() {
      terminando = 1.5;
      atascada = nuevaCaja();
      mostrarBanner('¡SE ATASCA LA CINTA!', 'Demasiadas cajas esperando', PALETA.rosa, 9);
      consejo.d = 0;
      api.temblor(3, 0.45);
      api.destello(PALETA.rojo, 0.22);
      son.ruido({ dur: 0.7, vol: 0.12, filtro: 900, filtro2: 80 });
      son.tono({ f: 330, f2: 98, dur: 0.8, tipo: 'triangle', vol: 0.08 });
      son.tono({ f: 220, dur: 0.12, tipo: 'square', vol: 0.03, retardo: 0.35 });
    }

    /* ---------- animación */

    function moverCaja(b, tx, ty, dt) {
      if (b.t < b.d) {
        b.t = Math.min(b.d, b.t + dt);
        const u = b.t / b.d, e = 1 - (1 - u) * (1 - u) * (1 - u);
        b.x = b.fx + (tx - b.fx) * e;
        b.y = b.fy + (ty - b.fy) * e - b.arco * Math.sin(Math.PI * u);
      } else { b.x = tx; b.y = ty; }
    }

    function posMano() {
      const n = cubos[cursor].length;
      _mx = curX + 2;
      _my = (n < 3 ? curY + CH - BH * (n + 1) - 3 : curY - BH + 1) + Math.sin(tJuego * 5) * 0.8;
    }

    function animar(dt) {
      const k = 1 - Math.exp(-dt * 26);
      curX += (CX[cursor] - curX) * k;
      curY += (CY[cursor] - curY) * k;
      if (!terminando) {
        const v = velCinta();
        for (let j = 0; j < cinta.length; j++) {
          const b = cinta[j], tx = HUECO_X0 + j * HUECO_DX;
          if (b.x > tx) b.x = Math.max(tx, b.x - v * dt);
          b.y = CINTA_Y;
        }
      }
      for (let i = 0; i < 16; i++) {
        const cubo = cubos[i];
        for (let q = 0; q < cubo.length; q++) { const b = cubo[q]; moverCaja(b, CX[i] + 2 + b.ox, huecoY(i, q), dt); }
        if (destello[i] > 0) destello[i] = Math.max(0, destello[i] - dt);
        if (sacudida[i] > 0) sacudida[i] = Math.max(0, sacudida[i] - dt);
      }
      if (mano) {
        posMano();
        if (mano.t < mano.d) moverCaja(mano, _mx, _my, dt);
        else { mano.x = _mx; mano.y += (_my - mano.y) * k; }
      }
      for (let q = archivadas.length - 1; q >= 0; q--) {
        const a = archivadas[q];
        a.t += dt;
        if (a.t < 0) continue;
        const cx = CX[a.i] + CW / 2, cy = CY[a.i] + CH / 2;
        if (a.modo === 0) {                 // ordenada: brilla y vuela al contador
          if (a.t < 0.18) { a.x = a.x0; a.y = a.y0 - a.t * 12; a.luz = 1 - a.t / 0.18; continue; }
          const u = Math.min(1, (a.t - 0.18) / 0.55), e = u * u * (3 - 2 * u), m = 1 - e;
          const sx = a.x0 + BW / 2, sy = a.y0 - 2 + BH / 2;
          const kx = (sx + CONT_X) / 2, ky = Math.min(sy, CONT_Y) - 46;
          a.x = m * m * sx + 2 * m * e * kx + e * e * CONT_X - BW / 2;
          a.y = m * m * sy + 2 * m * e * ky + e * e * CONT_Y - BH / 2;
          a.e = 1 - 0.55 * e; a.a = u < 0.8 ? 1 : (1 - u) / 0.2; a.luz = 0;
          if (u >= 1) {
            archivadas.splice(q, 1);
            if (bump < 0.15) parts.emitir(CONT_X, CONT_Y, { n: 8, vel: 40, colores: [PALETA.ambar, PALETA.blanco], vida: 0.4, tam: 1.5, azar });
            bump = 0.25;
          }
        } else if (a.modo === 1) {          // empaquetada por la mudanza
          const u = Math.min(1, a.t / 0.3), e = u * u;
          a.x = a.x0 + (cx - BW / 2 - a.x0) * e; a.y = a.y0 + (cy - BH / 2 - a.y0) * e;
          a.e = 1 - 0.9 * e; a.a = 1 - 0.5 * e;
          if (u >= 1) archivadas.splice(q, 1);
        } else {                            // la caja de mudanza: entra en el cubo y se va al trastero
          if (a.t < 0.45) {
            const u = Math.min(1, a.t / 0.2), e = 1 - (1 - u) * (1 - u);
            a.x = a.x0 + (cx - BW / 2 - a.x0) * e; a.y = a.y0 + (cy - BH / 2 - a.y0) * e; a.e = 1 + 0.15 * Math.sin(Math.min(1, a.t / 0.45) * Math.PI);
          } else {
            const u = Math.min(1, (a.t - 0.45) / 0.6), e = u * u;
            a.x = cx - BW / 2 + (340 - cx) * e; a.y = cy - BH / 2 - Math.sin(u * Math.PI) * 24 + 40 * e * e; a.e = 1;
            if (u >= 1) archivadas.splice(q, 1);
          }
        }
      }
      for (const p of flotantes) if (p.v) { p.t += dt; p.y -= 13 * dt; if (p.t >= p.d) p.v = false; }
      parts.actualizar(dt);
      if (banner.t < banner.d) banner.t += dt;
      if (consejo.t < consejo.d) consejo.t += dt;
      bump = Math.max(0, bump - dt);
      alertaGato = Math.max(0, alertaGato - dt);
      solapa = Math.max(0, solapa - dt);
      avisado = Math.max(0, avisado - dt);
    }

    /* ============================================================ dibujo */

    function dibujarOjo(g, t) {
      g.save();
      g.beginPath(); g.arc(OJO_X, OJO_Y, OJO_R, 0, PI2); g.clip();
      const x0 = OJO_X - OJO_R - ((t * 2.5) % 96);
      g.drawImage(lEspacio, x0, OJO_Y - 24, 96, 48);
      g.drawImage(lEspacio, x0 + 96, OJO_Y - 24, 96, 48);
      const px = OJO_X + 36 - ((t * 1.3) % 120), py = OJO_Y + 7;
      if (px > OJO_X - 36 && px < OJO_X + 36) {
        g.fillStyle = '#ffb38a'; g.beginPath(); g.arc(px, py, 5, 0, PI2); g.fill();
        g.fillStyle = 'rgba(60,20,70,0.55)'; g.beginPath(); g.arc(px + 2, py + 1, 4.5, 0, PI2); g.fill();
        g.strokeStyle = 'rgba(220,208,255,0.75)'; g.lineWidth = 1;
        g.beginPath(); g.ellipse(px, py, 9, 2.2, -0.25, 0, PI2); g.stroke();
      }
      g.restore();
      g.strokeStyle = 'rgba(246,242,255,0.16)'; g.lineWidth = 1.5;
      g.beginPath(); g.arc(OJO_X, OJO_Y, OJO_R - 4, 3.7, 4.5); g.stroke();
      g.fillStyle = 'rgba(246,242,255,0.3)'; g.fillRect(OJO_X - 12, OJO_Y - 13, 2, 2);
    }

    function dibujarGato(g, t, alerta) {
      const x = GATO_X, y = GATO_Y, r = Math.sin(t * 1.7);
      g.fillStyle = '#5c5286';
      g.beginPath(); g.ellipse(x + 1, y, 12 + r * 0.4, 5.5 + r * 0.45, 0, 0, PI2); g.fill();
      g.fillStyle = '#7a6fa6';
      g.beginPath(); g.ellipse(x + 1, y - 1.6, 9.5, 3.4 + r * 0.3, 0, 0, PI2); g.fill();
      g.strokeStyle = '#5c5286'; g.lineWidth = 2.4; g.lineCap = 'round';
      g.beginPath(); g.arc(x, y + 1.2, 10.5, 0.2, 1.9 + Math.sin(t * 0.7) * 0.12); g.stroke();
      g.lineCap = 'butt';
      const hx = x - 10, hy = y - 2.5 - (alerta ? 2.5 : 0);
      g.fillStyle = '#7a6fa6';
      g.beginPath(); g.arc(hx, hy, 4.6, 0, PI2); g.fill();
      g.beginPath(); g.moveTo(hx - 4.6, hy - 1); g.lineTo(hx - 3.6, hy - 7); g.lineTo(hx - 0.6, hy - 3.6); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(hx + 0.6, hy - 3.6); g.lineTo(hx + 3.6, hy - 7); g.lineTo(hx + 4.6, hy - 1); g.closePath(); g.fill();
      if (alerta) { g.fillStyle = PALETA.ambar; g.fillRect(hx - 3, hy - 1, 2, 2); g.fillRect(hx + 1, hy - 1, 2, 2); }
      else {
        g.fillStyle = '#2a2148'; g.fillRect(hx - 3, hy, 2, 1); g.fillRect(hx + 1, hy, 2, 1);
        const u = (t * 0.4) % 1;
        api.texto('z', hx + 3 + u * 6, hy - 9 - u * 10, { tam: 12, color: PALETA.lila, alfa: Math.sin(u * Math.PI) * 0.75 });
      }
    }

    function dibujarBanda(g, desplaza) {
      const off = ((desplaza % 6) + 6) % 6;
      g.drawImage(lBanda, off * S, 0, 282 * S, 2 * S, 6, RAIL_Y, 282, 2);
    }

    function dibujarSolapas(g, abierta) {
      g.fillStyle = 'rgba(120,100,190,0.35)';
      const h = Math.round(13 * (1 - 0.75 * abierta));
      for (let k = 0; k < 5; k++) g.fillRect(287 + k * 6, 18, 5, h);
    }

    function luz(g, x, y, color, r, alfa) {
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = alfa;
      g.drawImage(api.halo(color, r), x - r, y - r, 2 * r, 2 * r);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }

    function dibujarCinta(g) {
      dibujarBanda(g, fase);
      dibujarSolapas(g, solapa > 0 ? solapa / 0.35 : 0);
      const n = cinta.length;
      const parpadeo = Math.sin(tJuego * 14) > 0;
      for (let j = 0; j < MAX_ESPERA; j++) {
        const x = HUECO_X0 + j * HUECO_DX + 12, y = RAIL_Y + 7;
        let color = null;
        if (terminando || n >= MAX_ESPERA) color = parpadeo ? PALETA.rojo : null;
        else if (j < n) color = n >= 4 ? PALETA.rosa : PALETA.ambar;
        if (color) { g.fillStyle = color; g.fillRect(x + 1, y + 1, 4, 1); luz(g, x + 3, y + 1, color, 5, 0.7); }
      }
      // piloto de la boca y barra de la próxima caja
      const c = terminando || n >= MAX_ESPERA ? (parpadeo ? PALETA.rojo : '#5a1f33') : n >= 3 ? PALETA.ambar : PALETA.verde;
      g.fillStyle = c; g.fillRect(276, 19, 4, 4);
      luz(g, 278, 21, c, 7, 0.6);
      if (!terminando) {
        const p = Math.max(0, Math.min(1, 1 - tSig / intervaloAct));
        g.fillStyle = n >= 4 ? PALETA.rosa : PALETA.ambar;
        g.fillRect(286, 38, Math.round(30 * p), 2);
      }
    }

    function dibujarCursor(g) {
      const x = Math.round(curX), y = Math.round(curY);
      const pul = 0.5 + 0.5 * Math.sin(tJuego * 6);
      g.globalAlpha = 0.07 + 0.06 * pul;
      g.fillStyle = PALETA.ambar; g.fillRect(x, y, CW, CH);
      g.globalAlpha = 1;
      // marco ámbar sobre los tableros, con un filo oscuro para que se lea sobre el blanco
      g.fillStyle = '#1a1030';
      g.fillRect(x - 4, y - 4, CW + 8, 1); g.fillRect(x - 4, y + CH + 3, CW + 8, 1);
      g.fillRect(x - 4, y - 4, 1, CH + 8); g.fillRect(x + CW + 3, y - 4, 1, CH + 8);
      g.fillStyle = PALETA.ambar;
      g.fillRect(x - 3, y - 3, CW + 6, 2); g.fillRect(x - 3, y + CH + 1, CW + 6, 2);
      g.fillRect(x - 3, y - 3, 2, CH + 6); g.fillRect(x + CW + 1, y - 3, 2, CH + 6);
      g.fillStyle = PALETA.blanco;
      g.fillRect(x - 3, y - 3, 4, 1); g.fillRect(x - 3, y - 3, 1, 4);
      g.fillRect(x + CW - 1, y + CH + 2, 4, 1); g.fillRect(x + CW + 2, y + CH - 1, 1, 4);
      const a = 0.35 + 0.25 * pul;
      luz(g, x - 2, y - 2, PALETA.ambar, 8, a);
      luz(g, x + CW + 2, y - 2, PALETA.ambar, 8, a);
      luz(g, x - 2, y + CH + 2, PALETA.ambar, 8, a);
      luz(g, x + CW + 2, y + CH + 2, PALETA.ambar, 8, a);
    }

    function dibujarMano(g) {
      const b = mano, x = Math.round(b.x), y = Math.round(b.y);
      const sinSitio = cubos[cursor].length >= 3 && b.cat !== MUDANZA && b.t >= b.d;
      luz(g, x + BW / 2, y + BH / 2, colorDe(b.cat), 16, 0.4);
      g.fillStyle = sinSitio ? PALETA.rosa : PALETA.blanco;
      g.globalAlpha = 0.9;
      g.fillRect(x - 1, y - 1, BW + 2, 1); g.fillRect(x - 1, y + BH, BW + 2, 1);
      g.fillRect(x - 1, y, 1, BH); g.fillRect(x + BW, y, 1, BH);
      g.globalAlpha = 1;
      caja(g, b.spr, x, y);
      if (b.cat === COMODIN) {
        const u = (tJuego * 0.8) % 1.6;
        if (u < 1) { g.globalAlpha = 0.55; g.fillStyle = PALETA.blanco; g.fillRect(x + Math.round(u * (BW - 3)), y + 1, 2, BH - 2); g.globalAlpha = 1; }
      }
      // pinzas que sujetan la caja
      g.fillStyle = '#e8e2ff';
      g.fillRect(x + 3, y - 3, 1, 3); g.fillRect(x + 3, y - 3, 3, 1);
      g.fillRect(x + BW - 4, y - 3, 1, 3); g.fillRect(x + BW - 6, y - 3, 3, 1);
    }

    function dibujarArchivadas(g) {
      for (const a of archivadas) {
        if (a.t < 0 && a.modo !== 0) { caja(g, a.b.spr, a.x0, a.y0); continue; }
        g.globalAlpha = Math.max(0, Math.min(1, a.a));
        if (a.e === 1) caja(g, a.b.spr, a.x, a.y);
        else cajaEscalada(g, a.b.spr, a.x + BW / 2, a.y + BH / 2, a.e);
        if (a.luz > 0) {
          g.globalCompositeOperation = 'lighter';
          g.globalAlpha = a.luz * 0.7; g.fillStyle = PALETA.blanco;
          g.fillRect(Math.round(a.x), Math.round(a.y), BW, BH);
          g.globalCompositeOperation = 'source-over';
        }
        g.globalAlpha = 1;
      }
    }

    function textosMarcador() {
      if (api.puntos !== cPuntos) { cPuntos = api.puntos; tPuntos = api.formato(cPuntos); }
      const r = Math.max(api.record, api.puntos);
      if (r !== cRecord) { cRecord = r; tRecord = 'RÉCORD ' + api.formato(r); }
      if (nivel !== cNivel) { cNivel = nivel; tNivel = 'NIVEL ' + nivel; }
      if (ordenados !== cOrden) { cOrden = ordenados; tOrden = String(ordenados).padStart(3, '0'); }
    }

    function dibujarPanel(g) {
      const x = PANEL_X, cx = PANEL_X + PANEL_W / 2, y = PANEL_Y;
      api.texto('ORDENADOS', cx, y + 5, { tam: 12, color: PALETA.gris, alinear: 'center' });
      const b = bump / 0.25;
      api.texto(tOrden, cx, y + 13 - Math.round(b * 2), { tam: 26, color: b > 0.3 ? PALETA.blanco : PALETA.ambar, alinear: 'center' });
      if (b > 0) luz(g, cx, y + 26, PALETA.ambar, 18, 0.5 * b);
      for (let k = 0; k < 8; k++) {
        g.fillStyle = k < ordenNivel ? PALETA.ambar : '#2b2150';
        g.fillRect(x + 4 + k * 9, y + 41, 7, 4);
      }
      api.texto('COMBO', x + 5, y + 50, { tam: 12, color: PALETA.gris });
      if (tCombo > 0) {
        api.texto('×' + combo, x + PANEL_W - 5, y + 47, { tam: 16, color: combo > 1 ? PALETA.rosa : PALETA.lila, alinear: 'right' });
        const w = Math.round((PANEL_W - 10) * (tCombo / VENTANA_COMBO));
        g.fillStyle = '#2b2150'; g.fillRect(x + 5, y + 63, PANEL_W - 10, 2);
        g.fillStyle = combo > 1 ? PALETA.rosa : PALETA.lila; g.fillRect(x + 5, y + 63, w, 2);
      } else {
        api.texto('—', x + PANEL_W - 5, y + 48, { tam: 14, color: PALETA.borde, alinear: 'right' });
        g.fillStyle = '#2b2150'; g.fillRect(x + 5, y + 63, PANEL_W - 10, 2);
      }
      const nc = nivel >= 4 ? 5 : 4;
      for (let c = 0; c < 5; c++) {
        const yy = y + 72 + c * 11, activa = c < nc;
        const col = CATEGORIAS[c].color;
        if (activa) { g.fillStyle = col; g.fillRect(x + 6, yy + 3, 7, 6); g.fillStyle = tono(col, 1.4); g.fillRect(x + 6, yy + 3, 7, 1); }
        else { g.fillStyle = '#2b2150'; g.fillRect(x + 6, yy + 3, 7, 6); }
        api.texto(activa ? CATEGORIAS[c].nombre : '(nivel 4)', x + 17, yy + 1, { tam: 12, color: activa ? PALETA.lila : '#6b5e9a', max: PANEL_W - 21 });
      }
    }

    function dibujarCubos(g) {
      for (let i = 0; i < 16; i++) {
        const cubo = cubos[i];
        const dx = sacudida[i] > 0 ? Math.round(Math.sin(sacudida[i] * 70) * 1.6) : 0;
        for (let k = 0; k < cubo.length; k++) caja(g, cubo[k].spr, cubo[k].x + dx, cubo[k].y);
        if (destello[i] > 0) {
          const u = destello[i] / 0.5;
          g.globalCompositeOperation = 'lighter';
          g.globalAlpha = 0.35 * u; g.fillStyle = colorDestello[i]; g.fillRect(CX[i], CY[i], CW, CH);
          g.globalAlpha = 0.6 * u;
          g.drawImage(api.halo(colorDestello[i], 26), CX[i] + CW / 2 - 26, CY[i] + CH / 2 - 26, 52, 52);
          g.globalAlpha = 1;
          g.globalCompositeOperation = 'source-over';
        }
      }
    }

    function dibujarTextos(g) {
      const cartel = banner.s ? limitar(Math.min(banner.t / 0.15, (banner.d - banner.t) / 0.3), 0, 1) : 0;
      for (const p of flotantes) {
        if (!p.v) continue;
        const u = p.t / p.d, tapado = p.y > BANNER_Y - p.tam && p.y < BANNER_Y + BANNER_H ? cartel : 0;
        if (tapado < 1) api.texto(p.s, p.x, Math.round(p.y), { tam: p.tam, color: p.color, alinear: 'center', alfa: (1 - tapado) * (u < 0.7 ? 1 : (1 - u) / 0.3), sombra: true });
      }
      if (consejo.t < consejo.d && consejo.s) {
        const a = Math.min(1, consejo.t / 0.2, (consejo.d - consejo.t) / 0.35);
        g.globalAlpha = 0.55 * a; g.fillStyle = PALETA.negro; g.fillRect(40, 195, 240, 16); g.globalAlpha = 1;
        api.texto(consejo.s, 160, 197, { tam: 14, color: consejo.color, alinear: 'center', alfa: a, max: 236 });
      }
      if (cartel > 0) {
        const s = Math.min(1, 0.8 + 0.2 * (banner.t / 0.15)), w = banner.w * s;
        g.globalAlpha = 0.84 * cartel; g.fillStyle = PALETA.negro; g.fillRect(-8, BANNER_Y, 336, BANNER_H);
        g.globalAlpha = cartel; g.fillStyle = banner.color; g.fillRect(160 - w / 2, BANNER_Y, w, 1); g.fillRect(160 - w / 2, BANNER_Y + BANNER_H - 1, w, 1); g.globalAlpha = 1;
        api.texto(banner.s, 160, BANNER_Y + 4, { tam: Math.round(28 * s), color: banner.color, alinear: 'center', alfa: cartel, brillo: 0.7, max: 300 });
        if (banner.s2) api.texto(banner.s2, 160, BANNER_Y + 31, { tam: 14, color: PALETA.lila, alinear: 'center', alfa: cartel, max: 300 });
      }
    }

    /* ============================================================ piloto automático */

    const P = { boton: null, hold: 0, gap: 0, pensar: -1, plan: -1, accion: 'a', mano: undefined, ejeX: true };
    const salida = { left: false, right: false, up: false, down: false, a: false, b: false };
    let _vA = 0, _vB = 0;

    const distancia = i => Math.abs((i & 3) - (cursor & 3)) + Math.abs((i >> 2) - (cursor >> 2));

    function valorar(i) {
      const cubo = cubos[i], n = cubo.length, h = mano.cat;
      _vA = -1e9; _vB = -1e9;
      if (h === MUDANZA) {
        if (n === 0) _vA = -10;
        else { const k = intrusos(cubo); _vA = k > 0 ? 60 + 50 * k + 5 * n : -40 - 25 * n; }
        return;
      }
      const c = categoriaDe(cubo);
      if (n < 3) {
        if (n === 0) _vA = h === COMODIN ? 15 : 50;
        else if (c !== -1 && (c === -2 || h === COMODIN || c === h)) _vA = n === 2 ? 280 : 160;
        else _vA = c === -1 ? -60 - 10 * n : -130 - 20 * n;
      }
      if (n > 0 && cubo[n - 1].cat !== h && categoriaTrasCambio(cubo, h) !== -1) {
        if (n === 3) _vB = 320;
        else if (c === -1) _vB = 120;
      }
    }

    // ¿hay un buen sitio (pila a juego con hueco o cubo vacío) para una caja de categoría h, fuera del cubo i?
    function buenSitio(h, i) {
      for (let j = 0; j < 16; j++) {
        if (j === i) continue;
        const cubo = cubos[j], n = cubo.length;
        if (n === 0) return true;
        if (n < 3) { const c = categoriaDe(cubo); if (c !== -1 && (c === -2 || h === COMODIN || c === h)) return true; }
      }
      return false;
    }

    function planificar(torpeza) {
      P.mano = mano; P.plan = -1; P.ejeX = azar() < 0.6;
      if (!mano) {
        let mejor = -1, mv = -1e9;
        for (let i = 0; i < 16; i++) {
          const cubo = cubos[i];
          if (sobraArriba(cubo) && buenSitio(cubo[cubo.length - 1].cat, i) && -distancia(i) > mv) { mv = -distancia(i); mejor = i; }
        }
        if (mejor >= 0 && tSig > 1) { P.plan = mejor; P.accion = 'b'; }
        else { P.plan = cursor; P.accion = 'a'; }
        return;
      }
      if (torpeza && azar() < torpeza) {
        const i = Math.floor(azar() * 16);
        if (cubos[i].length < 3) { P.plan = i; P.accion = 'a'; return; }
      }
      let mejor = cursor, mv = -1e9, acc = 'a';
      for (let i = 0; i < 16; i++) {
        valorar(i);
        const d = distancia(i) * 7;
        if (_vA - d > mv) { mv = _vA - d; mejor = i; acc = 'a'; }
        if (_vB - d > mv) { mv = _vB - d; mejor = i; acc = 'b'; }
      }
      P.plan = mejor; P.accion = acc;
    }

    function piloto(dt, _api, opc) {
      const o = salida;
      o.left = o.right = o.up = o.down = o.a = o.b = false;
      if (terminando) return o;
      const lento = (opc && opc.lentitud) || 1;
      if (P.boton) {
        P.hold -= dt;
        if (P.hold > 0) { o[P.boton] = true; return o; }
        P.boton = null;
        P.gap = (0.05 + azar() * 0.04) * lento;
        return o;
      }
      if (P.gap > 0) { P.gap -= dt; return o; }
      if (P.plan < 0 || P.mano !== mano) {
        if (!mano && cinta.length) return o;          // la mano está a punto de coger la siguiente
        if (P.pensar < 0) P.pensar = (mano ? 0.1 + azar() * 0.22 : 0.25 + azar() * 0.35) * lento;
        P.pensar -= dt;
        if (P.pensar > 0) return o;
        P.pensar = -1;
        planificar((opc && opc.torpeza) || 0);
        if (P.plan < 0) return o;
      }
      const c = cursor & 3, fi = cursor >> 2, tc = P.plan & 3, tf = P.plan >> 2;
      let dir = null;
      if (P.ejeX && tc !== c) dir = tc < c ? 'left' : 'right';
      else if (tf !== fi) dir = tf < fi ? 'up' : 'down';
      else if (tc !== c) dir = tc < c ? 'left' : 'right';
      const boton = dir || P.accion;
      P.boton = boton;
      P.hold = (dir ? 0.05 : 0.06) * lento;
      o[boton] = true;
      if (!dir) P.plan = -1;
      return o;
    }

    /* ============================================================ ganchos */

    return {
      iniciar() {
        for (const c of cubos) c.length = 0;
        destello.fill(0); sacudida.fill(0); rep.fill(0);
        cinta = []; archivadas = []; atascada = null;
        cursor = 9; curX = CX[cursor]; curY = CY[cursor];
        nivel = 1; ordenados = 0; ordenNivel = 0; combo = 0; tCombo = 0;
        fase = 0; tJuego = 0; tVacio = 0; avisado = 0;
        terminando = 0; acabada = false;
        bump = 0; alertaGato = 0; solapa = 0; paquetes = 0;
        for (const p of flotantes) p.v = false;
        parts.vaciar();
        for (const k in vistos) vistos[k] = false;
        banner.t = banner.d = 0; consejo.t = consejo.d = 0; consejo.prio = 0;
        mano = nuevaCaja();
        mano.x = BOCA_X; mano.y = CINTA_Y;
        posMano(); lanzar(mano, 0.5, 18);
        const b = nuevaCaja(); b.x = BOCA_X + 30; cinta.push(b);
        intervaloAct = intervalo(); tSig = intervaloAct;
        mostrarBanner('¡A ORDENAR!', 'Tres del mismo color en un cubo', PALETA.ambar, 1.9);
        decir('Junta tres cajas del mismo color en un cubo', 5.5, 1);
        P.boton = null; P.hold = 0; P.gap = 0.4; P.pensar = -1; P.plan = -1; P.mano = undefined;
      },

      actualizar(dt) {
        tJuego += dt;
        animar(dt);
        if (terminando) {
          terminando -= dt;
          if (atascada) {
            atascada.x = Math.max(ATASCO_X + 4, atascada.x - 260 * dt);
            if (Math.floor(tJuego * 9) !== Math.floor((tJuego - dt) * 9)) {
              parts.emitir(ATASCO_X + 18, CINTA_Y + 2, { n: 3, vel: 22, angulo: -Math.PI / 2, apertura: 1.4, colores: [PALETA.gris, PALETA.lila], vida: 0.9, tam: 3, gravedad: -18, azar });
            }
          }
          if (terminando <= 0 && !acabada) { acabada = true; api.fin(); }
          return;
        }
        fase += dt * velCinta();

        // cursor, con repetición si se mantiene la dirección
        const e = api.entrada;
        if (e.pulsa('left')) { mover(-1, 0); rep[0] = 0.24; } else if (e.left) { rep[0] -= dt; if (rep[0] <= 0) { mover(-1, 0); rep[0] = 0.1; } }
        if (e.pulsa('right')) { mover(1, 0); rep[1] = 0.24; } else if (e.right) { rep[1] -= dt; if (rep[1] <= 0) { mover(1, 0); rep[1] = 0.1; } }
        if (e.pulsa('up')) { mover(0, -1); rep[2] = 0.24; } else if (e.up) { rep[2] -= dt; if (rep[2] <= 0) { mover(0, -1); rep[2] = 0.1; } }
        if (e.pulsa('down')) { mover(0, 1); rep[3] = 0.24; } else if (e.down) { rep[3] -= dt; if (rep[3] <= 0) { mover(0, 1); rep[3] = 0.1; } }
        if (e.pulsa('a')) accionA();
        else if (e.pulsa('b')) accionB();

        // la cinta: si no tienes nada que hacer, la siguiente caja llega antes
        const ocioso = !mano && cinta.length === 0;
        tSig -= dt * (ocioso ? 2 : 1);
        if (tSig <= 0) llegaCaja();
        if (terminando) return;
        if (!mano && cinta.length) tomarDeCinta();

        if (tCombo > 0) { tCombo -= dt; if (tCombo <= 0) { tCombo = 0; combo = 0; } }

        // consejos para quien empieza
        if (ocioso && !vistos.pedir) { tVacio += dt; if (tVacio > 1.2) decir('Mano vacía: pulsa A para pedir otra caja', 0.6, 2, PALETA.cian); }
        else tVacio = 0;
        if (!vistos.consejoB && tJuego > 7) { vistos.consejoB = true; if (!vistos.cambio) decir('B cambia tu caja por la de arriba del cubo', 4.5, 1); }
      },

      dibujar(g) {
        textosMarcador();
        g.drawImage(lFondo, 0, 0, 320, 240);
        dibujarOjo(g, tJuego);
        dibujarGato(g, tJuego, alertaGato > 0);
        dibujarCinta(g);
        dibujarCubos(g);
        dibujarCursor(g);
        for (const b of cinta) caja(g, b.spr, b.x, b.y);
        if (atascada) {
          const u = Math.min(1, (1.5 - terminando) / 0.4);
          g.save();
          g.translate(Math.round(atascada.x) + BW / 2, CINTA_Y + BH);
          g.rotate(-0.22 * u);
          caja(g, atascada.spr, -BW / 2, -BH - 2 * u);
          g.restore();
        }
        dibujarArchivadas(g);
        if (mano) dibujarMano(g);
        parts.dibujar(g);
        dibujarPanel(g);
        api.texto(tPuntos, 4, 1, { tam: 16, color: PALETA.blanco });
        api.texto(tRecord, 160, 2, { tam: 14, color: PALETA.ambar, alinear: 'center' });
        api.texto(tNivel, 316, 1, { tam: 16, color: PALETA.lila, alinear: 'right' });
        dibujarTextos(g);
      },

      piloto,

      fondo(g, t) {
        g.drawImage(lFondo, 0, 0, 320, 240);
        dibujarOjo(g, t);
        dibujarGato(g, t, false);
        dibujarBanda(g, t * 40);
        dibujarSolapas(g, 0);
        for (let j = 0; j < 4; j++) {
          const d = t * 40 + j * 75, x = BOCA_X - (d % 300);
          if (x < 6) continue;
          caja(g, decoCinta[(Math.floor(d / 300) * 4 + j) % decoCinta.length], x, CINTA_Y);
        }
        const periodo = 1.3, k = Math.floor(t / periodo), u = (t % periodo) / periodo, activo = decoOrden[k % 16];
        for (let i = 0; i < 16; i++) {
          const pila = deco[i];
          let dy = 0, alfa = 1, brilla = 0;
          if (i === activo) {
            if (u < 0.25) brilla = u / 0.25;
            else if (u < 0.5) { dy = -((u - 0.25) / 0.25) * 6; alfa = 1 - (u - 0.25) / 0.25; brilla = 1 - (u - 0.25) / 0.25; }
            else if (u < 0.72) alfa = 0;
            else { dy = -(1 - (u - 0.72) / 0.28) * 8; alfa = (u - 0.72) / 0.28; }
          }
          if (alfa <= 0) continue;
          g.globalAlpha = alfa;
          for (let s = 0; s < pila.length; s++) caja(g, pila[s], CX[i] + 2, huecoY(i, s) + dy);
          g.globalAlpha = 1;
          if (brilla > 0 && pila.length) luz(g, CX[i] + CW / 2, CY[i] + CH / 2, CATEGORIAS[Math.floor(pila[0] / 6)].color, 24, 0.55 * brilla);
        }
        g.fillStyle = 'rgba(7,5,15,0.56)'; g.fillRect(0, 0, 320, 240);
        for (const q of velos) { g.fillStyle = q.v; g.fillRect(0, q.y, 320, q.h); }
      },

      pausar() {},
      reanudar() {},
      terminar() {},
      destruir() {},

      // solo para pruebas: foto del estado
      _estado() {
        return { nivel, ordenados, ordenNivel, combo, cinta: cinta.length, mano: mano ? mano.cat : null, cursor, terminando, cubos: cubos.map(c => c.map(b => b.cat)) };
      },
    };
  },
};
