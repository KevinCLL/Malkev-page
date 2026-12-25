/**
 * «Púlsar» · recreativa de la Sala recreativa de La Malkevnia.
 *
 * Juego de ritmo radial. El púlsar del centro emite pulsos que viajan por cuatro haces hasta el
 * anillo de captura: pulsa la dirección del haz justo cuando el pulso toca el anillo. Los haces
 * largos se mantienen hasta que pasa la cola, y las diagonales son dos direcciones a la vez.
 *
 * Ventanas: ±45 ms PERFECTO · ±90 ms BIEN · ±140 ms JUSTO. Cada diez aciertos seguidos sube el
 * multiplicador (×1 → ×4). Los fallos gastan la estabilidad del púlsar; a cero, se apaga. Al
 * superar una canción empieza la siguiente, un poco más rápida, sin perder los puntos.
 *
 * La música se sintetiza aquí mismo (Web Audio, programada con adelanto) y lo que toca el jugador
 * es la melodía: cada dirección es una nota del acorde, de grave (abajo) a aguda (arriba). Con
 * sonido manda el reloj del audio; sin él (demo, silencio), la suma de los dt.
 */

const TAU = Math.PI * 2;

// Direcciones en el sentido del reloj: 0 arriba, 1 derecha, 2 abajo, 3 izquierda
const DIRS = ['up', 'right', 'down', 'left'];
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
const ANG = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];

// Geometría (px lógicos)
const CX = 160, CY = 127, R = 78, R0 = 13, HUD = 32;
const W_ARCO = 0.285;          // semiancho angular de un pulso (rad)

// Ventanas de acierto (s)
const V_PERF = 0.045, V_BIEN = 0.09, V_JUSTO = 0.14;
const ADELANTO = 0.2;          // s de música programada por delante
const VOL_MUSICA = 1.05;       // la canción va por delante de los efectos y del ambiente de la nave
const SALTO = 0.35;            // s: si el audio se adelanta más, hubo un parón y toca resincronizar

// Estabilidad del púlsar (0-100)
const EST_INICIAL = 100;
const EST_PREMIO = 20;         // al superar una canción
const EST_FALLO = 3.8;         // lo que gasta un fallo suelto…
const EST_RACHA = 2.7;         // …y s que tarda en volver a costar eso: una mala racha no te hunde de golpe
const EST_VACIO = 0.08;        // pulsar sin ningún pulso cerca
const ESPERA = 25;             // s sin tocar nada en la selección antes de empezar por su cuenta

const JUICIOS = [
  { txt: 'PERFECTO', pts: 100, est: 0.55, peso: 1, color: '#8affc1' },
  { txt: 'BIEN', pts: 60, est: 0.3, peso: 0.75, color: '#7fd6ff' },
  { txt: 'JUSTO', pts: 25, est: 0.1, peso: 0.4, color: '#ffc27a' },
  { txt: 'FALLO', pts: 0, est: 0, peso: 0, color: '#ff6b81' },
];
const NOTAS_FINALES = [
  { letra: 'S', min: 0.95, extra: 5000, color: '#ffc27a' },
  { letra: 'A', min: 0.88, extra: 3000, color: '#8affc1' },
  { letra: 'B', min: 0.78, extra: 2000, color: '#7fd6ff' },
  { letra: 'C', min: 0.65, extra: 1000, color: '#b59bff' },
  { letra: 'D', min: 0, extra: 500, color: '#ff6ad5' },
];

/* ------------------------------------------------------------------ acordes */

// bajo: raíz (MIDI) · pad: acorde de fondo · guia: melodía [abajo, izquierda, derecha, arriba]
const ACORDES = {
  // Órbita lenta (fa mayor)
  Fmaj9: { bajo: 41, pad: [57, 60, 64, 67], guia: [69, 72, 76, 79] },
  Am7: { bajo: 45, pad: [55, 60, 64, 69], guia: [67, 72, 76, 81] },
  Dm9: { bajo: 38, pad: [53, 57, 60, 62], guia: [69, 74, 77, 81] },
  Bbmaj7: { bajo: 46, pad: [53, 58, 62, 65], guia: [70, 74, 77, 81] },
  Gm9: { bajo: 43, pad: [53, 58, 62, 67], guia: [70, 74, 77, 79] },
  C9: { bajo: 36, pad: [55, 58, 62, 65], guia: [67, 72, 74, 79] },
  // Marea de Thalassa (mi menor)
  Em9: { bajo: 40, pad: [52, 55, 59, 62], guia: [71, 74, 76, 79] },
  Cmaj7: { bajo: 36, pad: [52, 55, 59, 64], guia: [67, 71, 76, 79] },
  G: { bajo: 43, pad: [55, 59, 62, 67], guia: [67, 71, 74, 79] },
  D: { bajo: 38, pad: [54, 57, 62, 66], guia: [66, 69, 74, 78] },
  Am9: { bajo: 45, pad: [57, 60, 64, 67], guia: [69, 72, 76, 79] },
  Bm7: { bajo: 47, pad: [54, 57, 62, 66], guia: [69, 71, 74, 78] },
  // Viento solar (si menor)
  Bm: { bajo: 35, pad: [54, 57, 62, 66], guia: [71, 74, 78, 81] },
  Gmaj7: { bajo: 43, pad: [55, 59, 62, 66], guia: [71, 74, 78, 83] },
  Dadd: { bajo: 38, pad: [57, 62, 66, 69], guia: [69, 74, 78, 81] },
  A: { bajo: 45, pad: [52, 57, 61, 64], guia: [69, 73, 76, 81] },
  Em7: { bajo: 40, pad: [55, 59, 62, 67], guia: [71, 74, 76, 79] },
  Fsm7: { bajo: 42, pad: [52, 57, 61, 66], guia: [69, 73, 76, 78] },
};
const GRADO = [3, 2, 0, 1];    // dirección → posición en `guia` (arriba la más aguda)

/* ------------------------------------------------------------------ canciones */

/*
 * Partituras: un compás son 16 pasos (semicorcheas) y cada dirección es su tecla en un teclado
 * numérico: 8 arriba, 6 derecha, 2 abajo, 4 izquierda; 7 9 1 3 son las diagonales (dos a la vez).
 * «=» alarga la nota (haz largo) y «|» separa dos voces que suenan juntas. Durante un haz solo se
 * piden direcciones contiguas, para que se pueda tocar también con una cruceta o una palanca.
 * Batería, bajo y arpegio usan la misma rejilla: en la batería la cifra es la fuerza; en el bajo,
 * 1 raíz, 5 quinta y 8 octava; en el arpegio, la nota del acorde.
 */
const CANCIONES = [
  {
    nombre: 'Órbita lenta', bpm: 90, estrellas: 1, nivel: 'Fácil', lema: 'Para entrar en calor, sin prisa',
    color: '#b59bff', nebulosa: ['#5b3fc0', '#b59bff', '#3a2d66', '#ffc27a'], viaje: 1.5, swing: 0.16,
    timbre: {
      bombo: { f0: 116, f1: 51, dur: 0.42, v: 0.17 }, bombeo: 0.3,
      caja: { f: 1500, q: 0.6, dur: 0.28, v: 0.105, tono: 185 }, hat: { f: 6500, v: 0.055 },
      bajo: { tipo: 'triangle', corte: 420, sube: 260, v: 0.078 },
      pad: { tipo: 'triangle', corte: 1200, v: 0.0115, det: 6 },
      arpa: { tipo: 'sine', corte: 3400, v: 0.05, dur: 0.36 },
      guia: { a: 'sine', b: 'sine', rel: 2, vb: 0.32, v: 0.08, dec: 1.0, corte: 4500 },
      eco: { pasos: 3, re: 0.34, v: 0.3 },
    },
    baterias: {
      intro: { h: '3...3...3...3...' },
      base: { k: '9.....6...8.....', s: '....7.......7...', h: '5.3.5.3.5.3.5.3.' },
      llena: { k: '9..5..6...8.....', s: '....8.......8..3', h: '5.325.3.5.325.3.', o: '..............4.' },
      calma: { k: '8...............', h: '3...3...3...3...' },
    },
    bajos: { intro: '1===============', base: '1===..1=..5=1==.', llena: '1==.1=5=..8=5=1=', calma: '1=======5=======' },
    arpas: { intro: '0...2...3...2...', base: '..2...3...2...1.', llena: '0.2.3.2.4.3.2.1.', calma: '0.1.2.3.4.3.2.1.' },
    secciones: [
      { acordes: 'Fmaj9 Am7 Dm9 Bbmaj7', bat: 'intro', bajo: 'intro', arpa: 'intro', energia: 0.35, notas: [
        '8.......2.......', '4.......6.......', '8.......2.......', '4...6...8.......'] },
      { demo: true, acordes: 'Fmaj9 Am7 Dm9 Bbmaj7 Fmaj9 Am7 Gm9 C9', bat: 'base', bajo: 'base', arpa: 'base', energia: 0.6, notas: [
        '2...4...6...8...', '8...6...4.......', '2...4...6...8...', '8======.4.......',
        '6...4...6...4...', '8...2...8.......', '6...4...2...4...', '6======.8...8...'] },
      { previa: true, acordes: 'Dm9 Bbmaj7 Fmaj9 C9 Dm9 Bbmaj7 Gm9 C9', bat: 'llena', bajo: 'llena', arpa: 'llena', energia: 0.85, notas: [
        '2...2...4...6...', '8======.6.......', '4...4...6...8...', '2======.4.......',
        '2...4...6...4...', '8...6.4.2.......', '4...6...8...6...', '8=========......'] },
      { acordes: 'Bbmaj7 Am7 Gm9 C9', bat: 'calma', bajo: 'calma', arpa: 'calma', energia: 0.4, notas: [
        '4======.6======.', '8======.2======.', '4===....6===....', '8...8...8.......'] },
      { acordes: 'Fmaj9 Am7 Dm9 Bbmaj7 Fmaj9 Am7 Gm9 C9', bat: 'base', bajo: 'base', arpa: 'base', energia: 0.7, notas: [
        '2...4...6.8.6...', '8...6...4.2.4...', '2...4...6.8.6...', '8======.4...6...',
        '6.4.6...4.6.4...', '8...2...8...2...', '6...4.2.4...6...', '8======.6...4...'] },
      { acordes: 'Dm9 Bbmaj7 Fmaj9 C9 Dm9 Bbmaj7 Gm9 C9', bat: 'llena', bajo: 'llena', arpa: 'llena', energia: 1, notas: [
        '2.2.4...6...8...', '8======.6.4.2...', '4.4.6...8...6...', '2======.4.6.8...',
        '2...4...6.4.6...', '8...6.4.2...4...', '6...8...6...4...', '8======.8.......'] },
      { acordes: 'Fmaj9 Fmaj9', bat: '', bajo: 'intro', arpa: 'intro', energia: 0.35, notas: [
        '2=============..', '................'] },
    ],
  },
  {
    nombre: 'Marea de Thalassa', bpm: 105, estrellas: 2, nivel: 'Media', lema: 'Olas a contratiempo y haces largos',
    color: '#7fd6ff', nebulosa: ['#2a5fb8', '#7fd6ff', '#5b3fc0', '#8affc1'], viaje: 1.3, swing: 0,
    timbre: {
      bombo: { f0: 128, f1: 50, dur: 0.42, v: 0.15 }, bombeo: 0.42,
      caja: { f: 1900, q: 0.5, dur: 0.36, v: 0.095, tono: 180 }, hat: { f: 7500, v: 0.05 },
      bajo: { tipo: 'sawtooth', corte: 300, sube: 700, v: 0.068 },
      pad: { tipo: 'sawtooth', corte: 850, v: 0.0125, det: 8 },
      arpa: { tipo: 'square', corte: 1700, v: 0.027, dur: 0.17 },
      guia: { a: 'triangle', b: 'sine', rel: 2, vb: 0.3, v: 0.078, dec: 0.75, corte: 5000 },
      eco: { pasos: 3, re: 0.4, v: 0.34 },
    },
    baterias: {
      intro: { h: '..3...3...3...3.' },
      base: { k: '9.......9.6.....', s: '....8.......8...', h: '5.3.5.3.5.3.5.3.' },
      llena: { k: '9...7...9...7.5.', s: '....9.......9...', h: '5.3.5.3.5.3.5.3.', o: '..4...4...4...4.' },
      calma: { k: '8.......6.......', h: '..3...3...3...3.' },
    },
    bajos: { intro: '1=======1=======', base: '1=1=1=1=1=1=1=5=', llena: '1=1=8=1=1=5=8=5=', calma: '1=======1====5==' },
    arpas: { intro: '0.1.2.3.3.2.1.0.', base: '0123321001233210', llena: '0123432101234321', calma: '0.1.2.3.4.3.2.1.' },
    secciones: [
      { acordes: 'Em9 Cmaj7 Em9 D', bat: 'intro', bajo: 'intro', arpa: 'intro', energia: 0.35, notas: [
        '4.......6.......', '4...6...4...6...', '2.......8.......', '4...6...8...2...'] },
      { demo: true, acordes: 'Em9 Cmaj7 G D Em9 Cmaj7 Am9 Bm7', bat: 'base', bajo: 'base', arpa: 'base', energia: 0.65, notas: [
        '4..6..4.6..4..6.', '8.....2.....8...', '4..6..4.6..4..6.', '8======.2...2...',
        '6..4..6.4..6..4.', '2.....8.....2...', '4..2..6.8..6..4.', '9.......1.......'] },
      { previa: true, acordes: 'Cmaj7 D Em9 G Cmaj7 D Bm7 Em9', bat: 'llena', bajo: 'llena', arpa: 'llena', energia: 0.9, notas: [
        '8...6.4.2...4.6.', '8======.6.4.2...', '2...4.6.8...6.4.', '2======.4.6.8...',
        '8==============.|....4...6...4...', '2...4...6...8...', '2==============.|....6...4...6...', '8...6.4.9.......'] },
      { acordes: 'Am9 Bm7 Cmaj7 D', bat: 'calma', bajo: 'calma', arpa: 'calma', energia: 0.4, notas: [
        '4======.6======.', '8======.2======.', '4===....6===....', '8.8.8.8.9.......'] },
      { acordes: 'Em9 Cmaj7 G D Em9 Cmaj7 Am9 Bm7', bat: 'base', bajo: 'llena', arpa: 'base', energia: 0.75, notas: [
        '4..6..4.6..4..6.', '8...2...8.2.8...', '4..6..4.6..4..6.', '8======.2.4.6...',
        '6..4..6.4..6..4.', '2...8...2.8.2...', '4..2..6.8..6..4.', '9...1...9.......'] },
      { acordes: 'Cmaj7 D Em9 G Cmaj7 D Bm7 Em9', bat: 'llena', bajo: 'llena', arpa: 'llena', energia: 1, notas: [
        '8.6.4.2.4.6.8...', '8======.6.4.2...', '2.4.6.8.6.4.2...', '2======.4.6.9...',
        '8==============.|..4...6...4...6.', '2...4.6.8...6.4.', '2==============.|..6...4...6...4.', '8.6.4.2.9.......'] },
      { acordes: 'Em9 Cmaj7 D Em9', bat: 'base', bajo: 'intro', arpa: 'intro', energia: 0.5, notas: [
        '4..6..4.6..4..6.', '8...2...8...2...', '7...3...9...1...', '8============...'] },
    ],
  },
  {
    nombre: 'Viento solar', bpm: 124, estrellas: 3, nivel: 'Difícil', lema: 'Remolinos rápidos y diagonales',
    color: '#ffc27a', nebulosa: ['#b83f8f', '#ffc27a', '#5b3fc0', '#ff6ad5'], viaje: 1.15, swing: 0,
    timbre: {
      bombo: { f0: 144, f1: 52, dur: 0.34, v: 0.15 }, bombeo: 0.5,
      caja: { f: 2100, q: 0.6, dur: 0.3, v: 0.1, tono: 0 }, hat: { f: 8000, v: 0.046 },
      bajo: { tipo: 'sawtooth', corte: 340, sube: 1000, v: 0.066 },
      pad: { tipo: 'sawtooth', corte: 1000, v: 0.0125, det: 9 },
      arpa: { tipo: 'sawtooth', corte: 2200, v: 0.032, dur: 0.17 },
      guia: { a: 'sawtooth', b: 'square', rel: 1.004, vb: 0.6, v: 0.056, dec: 0.45, corte: 3000 },
      eco: { pasos: 3, re: 0.38, v: 0.32 },
    },
    baterias: {
      intro: { k: '9.......9.......', h: '..4...4...4...4.' },
      base: { k: '9...9...9...9...', p: '....8.......8...', h: '..6...6...6...6.' },
      llena: { k: '9...9...9...9.6.', p: '....9.......9..4', h: '3.5.3.5.3.5.3.5.', o: '..5...5...5...5.' },
      calma: { h: '3.3.3.3.3.3.3.3.' },
      sube: { k: '9...9...9.9.9.9.', s: '3...4...4.5.6677', h: '3.3.3.3.3.3.3.3.' },
    },
    bajos: { intro: '1===============', base: '..1=..1=..1=..1=', llena: '.111.111.111.118', calma: '1=======5=======' },
    arpas: { intro: '0...1...2...3...', base: '0.2.1.3.0.2.1.3.', llena: '0213021402130214', calma: '0...1...2...3...' },
    secciones: [
      { acordes: 'Bm Gmaj7 Dadd A', bat: 'intro', bajo: 'intro', arpa: 'base', energia: 0.45, notas: [
        '8...6...2...4...', '8...4...2...6...', '8.6.2.4.8.......', '8.4.2.6.8...8...'] },
      { demo: true, acordes: 'Bm Gmaj7 Dadd A Bm Gmaj7 Dadd A', bat: 'base', bajo: 'base', arpa: 'base', energia: 0.7, notas: [
        '8.6.2.4.8.6.2.4.', '8...2...4.6.4.6.', '8.4.2.6.8.4.2.6.', '9...1...8======.',
        '2.4.8.6.2.4.8.6.', '4...6...8.2.8.2.', '8.6.2.4.2.6.8.4.', '7...3...2======.'] },
      { previa: true, acordes: 'Em7 Gmaj7 Bm A Em7 Gmaj7 Bm A', bat: 'llena', bajo: 'llena', arpa: 'llena', energia: 0.9, notas: [
        '6..6..4.4..2..8.', '8.6.4.2.9...9...', '4..4..6.6..8..2.', '2.4.6.8.1...1...',
        '8==============.|..4.6...4.6.4...', '2.4.2.6.8.6.8.4.', '2==============.|..6.4...6.4.6...', '8.6.2.4.9...1...'] },
      { acordes: 'Gmaj7 A Bm Fsm7', bat: 'calma', bajo: 'calma', arpa: 'calma', energia: 0.4, notas: [
        '8======.6======.', '2======.4======.', '8===6===2===4===', '8.8.6.6.2.2.4.4.'] },
      { acordes: 'Bm Gmaj7 Dadd A Bm Gmaj7 Dadd A', bat: 'base', bajo: 'llena', arpa: 'llena', energia: 0.8, notas: [
        '8.6.2.4.8.6.2.4.', '8.2.8.2.4.6.4.6.', '8.4.2.6.8.4.2.6.', '9...1...9...1...',
        '2.4.8.6.2.4.8.6.', '4.6.4.6.8.2.8.2.', '8.6.2.4.2.6.8.4.', '7...3...7.3.7...'] },
      { acordes: 'Em7 Gmaj7 Bm A Em7 Gmaj7 Bm A', bat: 'llena', bajo: 'llena', arpa: 'llena', energia: 1, notas: [
        '6..6..4.4..2..8.', '8624....8426....', '4..4..6.6..8..2.', '8624....8426....',
        '8==============.|..4.6.4.6.4.6...', '2.4.2.6.8.6.8.4.', '2==============.|..6.4.6.4.6.4...', '8624....9...1...'] },
      { acordes: 'Gmaj7 A Bm Fsm7', bat: 'sube', bajo: 'calma', arpa: 'base', energia: 0.6, notas: [
        '9.......3.......', '1.......7.......', '9...3...1...7...', '9.9.3.3.1.1.7.7.'] },
      { acordes: 'Em7 Gmaj7 Bm A Gmaj7 A Bm Bm', bat: 'llena', bajo: 'llena', arpa: 'llena', energia: 1, notas: [
        '8.6.2.4.8.6.2.4.', '8624....8426....', '6..6..4.4..2..8.', '9...1...9.1.9...',
        '8.4.2.6.8.4.2.6.', '8426....8624....', '4..4..6.6..8..2.', '8.6.4.2.9.......'] },
      { acordes: 'Bm Bm', bat: '', bajo: 'intro', arpa: 'intro', energia: 0.4, notas: [
        '8============...', '................'] },
    ],
  },
].map(compilar);

/** De la notación a listas: un objeto por compás y las notas del jugador ordenadas por paso. */
function compilar(def) {
  const TECLAS = { 8: [0], 6: [1], 2: [2], 4: [3], 9: [0, 1], 3: [1, 2], 1: [2, 3], 7: [3, 0] };
  const compases = [], notas = [];
  let demo = 0, previa = [0, 8];
  def.secciones.forEach((sec, s) => {
    const acs = sec.acordes.split(' '), sig = def.secciones[s + 1];
    if (sec.demo) demo = compases.length;
    if (sec.previa) previa = [compases.length, compases.length + sec.notas.length];
    sec.notas.forEach((txt, b) => {
      const ac = ACORDES[acs[b % acs.length]], bar = compases.length;
      compases.push({
        ac, bat: def.baterias[sec.bat] || null, bajo: def.bajos[sec.bajo] || '', arpa: def.arpas[sec.arpa] || '',
        energia: sec.energia, entra: b === 0 && s > 0, sube: b === sec.notas.length - 1 && !!sig && sig.energia > sec.energia + 0.05,
      });
      for (const voz of txt.split('|')) {
        for (let i = 0; i < 16; i++) {
          const dirs = TECLAS[voz[i]];
          if (!dirs) continue;
          let largo = 0;
          while (voz[i + 1 + largo] === '=') largo++;
          for (const d of dirs) notas.push({ paso: bar * 16 + i, d, largo, tono: ac.guia[GRADO[d]], suena: largo || 4, doble: dirs.length > 1 });
        }
      }
    });
  });
  notas.sort((a, b) => a.paso - b.paso || a.d - b.d);
  const pasos = compases.length * 16;
  const primera = new Int32Array(pasos + 1);
  const carril = [[], [], [], []];
  let k = 0;
  for (let n = 0; n <= pasos; n++) { while (k < notas.length && notas[k].paso < n) k++; primera[n] = k; }
  notas.forEach((n, i) => {
    carril[n.d].push(i);
    if (!n.largo) { // la nota de la melodía suena hasta la siguiente (como mucho, una negra y media)
      let j = i + 1;
      while (j < notas.length && notas[j].paso === n.paso) j++;
      n.suena = Math.min(6, j < notas.length ? notas[j].paso - n.paso : 6);
    }
  });
  return { ...def, compases, notas, pasos, primera, carril, demo, previa, segundos: pasos * 15 / def.bpm };
}

const MAX_NOTAS = Math.max(...CANCIONES.map(c => c.notas.length));
const velocidad = n => Math.min(1.9, 1 + 0.07 * n);   // cada canción superada acelera la siguiente
const nivelDe = (s, i) => { if (!s) return 0; const v = s.charCodeAt(i) - 48; return v > 0 && v < 10 ? v / 9 : 0; };

/** Ruido determinista para adornos (no gasta el azar de la partida). */
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/* ------------------------------------------------------------------ sintetizador */

const RUIDOS = new WeakMap();
function bufferRuido(ctx) {
  let b = RUIDOS.get(ctx);
  if (!b) {
    const n = Math.floor(ctx.sampleRate);
    b = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = b.getChannelData(0);
    let x = 20261106;
    for (let i = 0; i < n; i++) { x = (Math.imul(x, 1103515245) + 12345) & 0x7fffffff; d[i] = x / 0x3fffffff - 1; }
    RUIDOS.set(ctx, b);
  }
  return b;
}

/**
 * Instrumentos de una reproducción (canción o previa). Todo pasa por un GainNode propio que se
 * puede cortar y soltar de golpe con cerrar(), así que nunca queda música sonando por ahí.
 */
function crearSinte(ctx, destino, hz, can, d16, volumen) {
  const T = can.timbre, vivas = new Set(), fijos = [], ruido = bufferRuido(ctx);
  let cerrado = false, tirada = 0;
  const G = v => { const n = ctx.createGain(); n.gain.value = v; fijos.push(n); return n; };
  const F = (tipo, f, q) => { const n = ctx.createBiquadFilter(); n.type = tipo; n.frequency.value = f; n.Q.value = q; fijos.push(n); return n; };

  const bus = G(0), tapa = F('lowpass', 15000, 0.4);
  bus.gain.setValueAtTime(0, ctx.currentTime);
  bus.gain.linearRampToValueAtTime(volumen, ctx.currentTime + 0.04);
  tapa.connect(bus); bus.connect(destino);
  const ritmo = G(1), bombeo = G(1), melodia = G(1);
  ritmo.connect(tapa); bombeo.connect(tapa); melodia.connect(tapa);
  const fHat = F('highpass', T.hat.f, 0.6), fCaja = F('bandpass', T.caja.f, T.caja.q);
  fHat.connect(ritmo); fCaja.connect(ritmo);
  const fBajo = F('lowpass', T.bajo.corte, 1.1), fPad = F('lowpass', T.pad.corte, 0.5), fArpa = F('lowpass', T.arpa.corte, 0.7), fGuia = F('lowpass', T.guia.corte, 0.5);
  fBajo.connect(bombeo); fPad.connect(bombeo); fArpa.connect(bombeo); fGuia.connect(melodia);
  // eco a corchea con puntillo para el arpegio y la melodía
  const eco = ctx.createDelay(1.5), fEco = F('lowpass', 2300, 0.4), realim = G(T.eco.re), vuelta = G(T.eco.v), envio = G(0.55);
  fijos.push(eco);
  eco.delayTime.value = Math.min(1.4, d16 * T.eco.pasos);
  fArpa.connect(eco); melodia.connect(envio); envio.connect(eco);
  eco.connect(fEco); fEco.connect(realim); realim.connect(eco); fEco.connect(vuelta); vuelta.connect(bombeo);
  // el filtro del fondo respira muy despacio; el vibrato es para las notas largas
  const lfo = ctx.createOscillator(), lfoG = G(T.pad.corte * 0.3);
  lfo.frequency.value = 0.09; lfo.connect(lfoG); lfoG.connect(fPad.frequency); lfo.start();
  const vib = ctx.createOscillator(), vibG = G(6);
  vib.frequency.value = 5.2; vib.connect(vibG); vib.start();

  function lanzar(src, t0, t1, salida, desde) {
    vivas.add(src);
    src.onended = () => { vivas.delete(src); if (salida) { try { salida.disconnect(); } catch { /* ya suelto */ } } };
    if (desde != null) src.start(t0, desde); else src.start(t0);
    src.stop(t1);
  }
  /** Ganancia de una voz, muda desde que nace: si no, su primera muestra podría sonar a 1 (un «clic»). */
  function callada() { const g = ctx.createGain(); g.gain.value = 0; return g; }
  function osc(tipo, f, det = 0) {
    const o = ctx.createOscillator();
    o.type = tipo; o.frequency.value = f; if (det) o.detune.value = det;
    return o;
  }
  /** Envolvente percusiva: sube en `ataque` y cae en `dur`. */
  function golpe(t, pico, dur, dest, ataque = 0.003) {
    const g = callada();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, pico), t + ataque);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ataque + dur);
    g.connect(dest);
    return g;
  }
  function siseo(t, pico, dur, dest, ataque) {
    const s = ctx.createBufferSource(), g = golpe(t, pico, dur, dest, ataque);
    s.buffer = ruido; s.loop = true; s.connect(g);
    tirada = (tirada + 0.137) % 0.9;
    lanzar(s, t, t + dur + 0.04, g, tirada);
    return g;
  }

  return {
    get activas() { return vivas.size; },
    bombo(t, v) {
      const B = T.bombo, o = osc('sine', B.f0), g = golpe(t, B.v * v, B.dur, ritmo);
      o.frequency.setValueAtTime(B.f0, t); o.frequency.exponentialRampToValueAtTime(B.f1, t + 0.08);
      o.connect(g); lanzar(o, t, t + B.dur + 0.04, g);
      bombeo.gain.setTargetAtTime(1 - T.bombeo * v, t, 0.007);
      bombeo.gain.setTargetAtTime(1, t + 0.06, 0.09);
    },
    caja(t, v) {
      const K = T.caja;
      siseo(t, K.v * 2.2 * v, K.dur, fCaja);
      if (K.tono) { const o = osc('triangle', K.tono), g = golpe(t, K.v * v, 0.09, ritmo); o.frequency.setValueAtTime(K.tono * 1.2, t); o.frequency.exponentialRampToValueAtTime(K.tono * 0.8, t + 0.08); o.connect(g); lanzar(o, t, t + 0.14, g); }
    },
    palmada(t, v) {
      const K = T.caja;
      siseo(t, K.v * 1.5 * v, 0.02, fCaja, 0.001); siseo(t + 0.014, K.v * 1.5 * v, 0.02, fCaja, 0.001); siseo(t + 0.028, K.v * 2.3 * v, K.dur, fCaja, 0.001);
    },
    hat(t, v, abierto) { siseo(t, T.hat.v * v * (abierto ? 1.2 : 1), abierto ? 0.26 : 0.07, fHat, 0.001); },
    bajo(t, nota, dur, v) {
      const B = T.bajo, o = osc(B.tipo, hz(nota)), g = callada();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(B.v * v, t + 0.01);
      g.gain.setTargetAtTime(B.v * v * 0.6, t + 0.02, 0.12);
      g.gain.setTargetAtTime(0.0001, t + dur * 0.92, 0.018);
      fBajo.frequency.setValueAtTime(B.corte + B.sube * v, t);
      fBajo.frequency.setTargetAtTime(B.corte, t + 0.01, 0.09);
      g.connect(fBajo); o.connect(g); lanzar(o, t, t + dur + 0.12, g);
    },
    acorde(t, notas, dur, v) {
      const g = callada(), P = T.pad;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(P.v * v, t + Math.min(0.35, dur * 0.3));
      g.gain.setTargetAtTime(0.0001, t + dur - 0.05, 0.16);
      g.connect(fPad);
      for (let i = 0; i < notas.length; i++) for (let s = -1; s <= 1; s += 2) {
        const o = osc(P.tipo, hz(notas[i]), s * P.det); o.connect(g);
        lanzar(o, t, t + dur + 0.75, i === notas.length - 1 && s === 1 ? g : null);
      }
    },
    arpa(t, nota, v) { const A = T.arpa, o = osc(A.tipo, hz(nota)), g = golpe(t, A.v * v, A.dur, fArpa, 0.004); o.connect(g); lanzar(o, t, t + A.dur + 0.05, g); },
    guia(t, nota, dur, v, larga) {
      const A = T.guia, f = hz(nota), pico = A.v * v;
      const o1 = osc(A.a, f), o2 = osc(A.b, f * A.rel), g2 = ctx.createGain(), g = callada();
      g2.gain.value = A.vb;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(pico, t + 0.008);
      let fin;
      if (larga) {
        g.gain.setTargetAtTime(pico * 0.62, t + 0.03, 0.2);
        g.gain.setTargetAtTime(0.0001, t + dur, 0.08);
        vibG.connect(o1.detune);
        fin = t + dur + 0.55;
      } else {
        const d = Math.max(0.16, Math.min(dur, A.dec));
        g.gain.setTargetAtTime(0.0001, t + 0.01, A.dec * 0.3);
        g.gain.setTargetAtTime(0.0001, t + d, 0.05);
        fin = t + d + 0.35;
      }
      o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(fGuia);
      lanzar(o2, t, fin, g2); lanzar(o1, t, fin, g);
    },
    tic(t, fuerte) { const o = osc('sine', fuerte ? 1480 : 990), g = golpe(t, 0.05, 0.06, tapa); o.connect(g); lanzar(o, t, t + 0.1, g); },
    /** Ruido que sube y anuncia la sección siguiente. */
    barrido(t, dur) {
      const f = ctx.createBiquadFilter(), g = callada(), s = ctx.createBufferSource();
      f.type = 'bandpass'; f.Q.value = 1.4;
      f.frequency.setValueAtTime(350, t); f.frequency.exponentialRampToValueAtTime(5200, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.026, t + dur * 0.95); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.05);
      s.buffer = ruido; s.loop = true; s.connect(f); f.connect(g); g.connect(tapa);
      lanzar(s, t, t + dur + 0.08, g, 0.2);
    },
    ola(t) { siseo(t, 0.03, 1.1, fHat, 0.01); },
    /** Al fallar, la melodía se aparta; al acertar, vuelve. */
    seguir(bien) { melodia.gain.setTargetAtTime(bien ? 1 : 0.22, ctx.currentTime, bien ? 0.015 : 0.03); },
    /** k 0..1: con el púlsar inestable la música suena como detrás de un cristal. */
    ahogar(k) { tapa.frequency.setTargetAtTime(15000 * Math.pow(0.06, k), ctx.currentTime, 0.2); },
    frenar(dur) {
      const t = ctx.currentTime;
      tapa.frequency.cancelScheduledValues(t); tapa.frequency.setTargetAtTime(160, t, dur * 0.3);
    },
    cerrar(fundido = 0.06) {
      if (cerrado) return;
      cerrado = true;
      const t = ctx.currentTime, fin = t + fundido;
      try {
        bus.gain.cancelScheduledValues(t);
        bus.gain.setValueAtTime(bus.gain.value, t);
        bus.gain.linearRampToValueAtTime(0, fin);
      } catch { /* contexto cerrado */ }
      for (const s of vivas) { try { s.stop(fin + 0.02); } catch { /* ya parada */ } }
      try { lfo.stop(fin + 0.02); vib.stop(fin + 0.05); } catch { /* ya paradas */ }
      vib.onended = () => { for (const n of fijos) { try { n.disconnect(); } catch { /* ya suelto */ } } vivas.clear(); };
    },
  };
}

const BAJO_ST = { 1: 0, 5: 7, 8: 12 };

/** Toca todo lo que cae en el paso `n` de la canción, en el instante `t` del AudioContext. */
function tocarPaso(can, n, t, si, d16) {
  const c = can.compases[n >> 4];
  if (!c) return;
  const i = n & 15, B = c.bat, e = 0.75 + 0.25 * c.energia;
  if (B) {
    let v = nivelDe(B.k, i); if (v) si.bombo(t, v);
    v = nivelDe(B.s, i); if (v) si.caja(t, v);
    v = nivelDe(B.p, i); if (v) si.palmada(t, v);
    v = nivelDe(B.h, i); if (v) si.hat(t, v, false);
    v = nivelDe(B.o, i); if (v) si.hat(t, v, true);
  }
  if (i === 0) {
    si.acorde(t, c.ac.pad, d16 * 16, 1);
    if (c.entra && c.energia > 0.5) si.ola(t);
    if (c.sube) si.barrido(t, d16 * 16);
  }
  const st = BAJO_ST[c.bajo[i]];
  if (st !== undefined) {
    let largo = 1;
    while (c.bajo[i + largo] === '=') largo++;
    si.bajo(t, c.ac.bajo + st, largo * d16, e);
  }
  const a = c.arpa.charCodeAt(i) - 48;
  if (a >= 0 && a < 8) si.arpa(t, c.ac.pad[a & 3] + 12 + (a > 3 ? 12 : 0), e);
  for (let k = can.primera[n]; k < can.primera[n + 1]; k++) {
    const x = can.notas[k];
    si.guia(t, x.tono, x.suena * d16, x.doble ? 0.72 : 1, x.largo > 0);
  }
}

/* ------------------------------------------------------------------ juego */

export default {
  id: 'pulsar',
  titulo: 'Púlsar',
  subtitulo: 'Ritmo alrededor de una estrella',
  descripcion: 'Un juego de ritmo en torno a un púlsar: captura cada pulso cuando toque el anillo, mantén los haces largos y no dejes que la estrella se apague.',
  color: '#b59bff',
  colores: ['#b59bff', '#7fd6ff'],
  ancho: 320,
  alto: 240,
  mando: { direcciones: 'cuatro', botones: { a: 'Elegir' } },
  musica: true,   // la canción la pone el juego: la nave calla la suya mientras juegas
  instrucciones: [
    'Pulsa ▲ ▶ ▼ ◀ cuando el pulso',
    'toque el anillo de su dirección',
    'Mantén los haces largos hasta el final',
  ],
  records: [300000, 180000, 100000, 50000, 20000],

  crear(api) {
    const { ancho, alto } = api;
    const C = api.PALETA, az = api.azar, S = api.sonido, hz = api.frecuencia;
    const rgba = api.rgba, limitar = api.limitar;
    const E = Math.max(1, Math.round((api.pantalla && api.pantalla.escala) || 2));
    const parts = api.crearParticulas(240);
    const COL = [C.cian, C.rosa, C.ambar, C.verde];          // un color por haz
    const COLM = [C.lila, C.cian, C.rosa, C.ambar];          // un color por multiplicador

    /* ============================================================ sprites (una sola vez) */

    function lienzo(w, h) { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; }
    /** Lienzo a resolución física con el origen en (ax, ay). */
    function sprite(w, h, ax, ay, pintar) {
      const c = lienzo(w * E, h * E), g = c.getContext('2d', { willReadFrequently: true });   // se pinta una vez: con el procesador, Chrome no prepara programas para ello
      g.setTransform(E, 0, 0, E, 0, 0);
      g.translate(ax, ay);
      pintar(g);
      return { c, w: c.width / E, h: c.height / E, ax, ay };
    }
    const poner = (g, s, x, y) => g.drawImage(s.c, x - s.ax, y - s.ay, s.w, s.h);

    // ---------- pulsos: un arco por dirección y radio, con su halo ya pintado
    const NK = 24, PK = 4, RK0 = 12;
    const atlas = [];
    for (let d = 0; d < 4; d++) {
      const vert = d % 2 === 0, cw = vert ? 78 : 28, ch = vert ? 28 : 78, cols = vert ? 4 : 12;
      const ax = d === 1 ? 17 : d === 3 ? 11 : 39, ay = d === 0 ? 11 : d === 2 ? 17 : 39;
      const c = lienzo(cols * cw * E, NK / cols * ch * E), g = c.getContext('2d', { willReadFrequently: true });
      for (let k = 0; k < NK; k++) {
        const r = RK0 + k * PK;
        g.setTransform(E, 0, 0, E, ((k % cols) * cw + ax) * E, (Math.floor(k / cols) * ch + ay) * E);
        g.rotate(ANG[d]);
        g.lineCap = 'round';
        g.shadowColor = COL[d]; g.shadowBlur = 5 * E;
        g.strokeStyle = COL[d]; g.lineWidth = 4.4;
        g.beginPath(); g.arc(-r, 0, r, -W_ARCO, W_ARCO); g.stroke();
        g.shadowBlur = 0;
        g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 1.7;
        g.beginPath(); g.arc(-r, 0, r, -W_ARCO * 0.92, W_ARCO * 0.92); g.stroke();
      }
      atlas.push({ c, cw, ch, cols, ax, ay });
    }
    function pintarPulso(g, d, r) {
      const a = atlas[d], k = limitar(Math.round((r - RK0) / PK), 0, NK - 1);
      g.drawImage(a.c, (k % a.cols) * a.cw * E, Math.floor(k / a.cols) * a.ch * E, a.cw * E, a.ch * E, CX + DX[d] * r - a.ax, CY + DY[d] * r - a.ay, a.cw, a.ch);
    }

    // ---------- haces: la cuña de cada dirección, apagada y encendida
    function cuna(d, a0, a1, nucleo) {
      const vert = d % 2 === 0, w = vert ? 60 : 92, h = vert ? 92 : 60;
      return sprite(w, h, d === 1 ? 4 : d === 3 ? 88 : 30, d === 2 ? 4 : d === 0 ? 88 : 30, g => {
        g.rotate(ANG[d]);
        const w0 = 0.3, r1 = R - 3;
        const gr = g.createLinearGradient(8, 0, r1, 0);
        gr.addColorStop(0, rgba(COL[d], a0)); gr.addColorStop(1, rgba(COL[d], a1));
        g.beginPath(); g.moveTo(9, -3); g.lineTo(Math.cos(w0) * r1, -Math.sin(w0) * r1); g.arc(0, 0, r1, -w0, w0); g.lineTo(9, 3); g.closePath();
        g.fillStyle = gr; g.fill();
        if (nucleo) {
          const gn = g.createLinearGradient(8, 0, r1, 0);
          gn.addColorStop(0, 'rgba(255,255,255,0.55)'); gn.addColorStop(1, 'rgba(255,255,255,0.1)');
          g.fillStyle = gn; g.beginPath(); g.moveTo(9, -1.5); g.lineTo(r1, -7); g.lineTo(r1, 7); g.lineTo(9, 1.5); g.closePath(); g.fill();
        }
        g.strokeStyle = rgba(COL[d], nucleo ? 0.8 : 0.3); g.lineWidth = 1;
        g.beginPath(); g.moveTo(9, -3); g.lineTo(Math.cos(w0) * r1, -Math.sin(w0) * r1); g.moveTo(9, 3); g.lineTo(Math.cos(w0) * r1, Math.sin(w0) * r1); g.stroke();
      });
    }
    const hazOff = [0, 1, 2, 3].map(d => cuna(d, 0, 0.17, false));
    const hazOn = [0, 1, 2, 3].map(d => cuna(d, 0.12, 0.5, true));

    // ---------- anillo de captura con sus cuatro receptores
    const TAM_AN = 2 * (R + 17);
    const anillo = sprite(TAM_AN, TAM_AN, TAM_AN / 2, TAM_AN / 2, g => {
      g.strokeStyle = 'rgba(181,155,255,0.16)'; g.lineWidth = 1;
      g.beginPath(); g.arc(0, 0, R - 22, 0, TAU); g.stroke();
      g.beginPath(); g.arc(0, 0, R - 44, 0, TAU); g.stroke();
      g.shadowColor = C.violeta; g.shadowBlur = 5 * E;
      g.strokeStyle = 'rgba(200,180,255,0.75)'; g.lineWidth = 1.4;
      g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke();
      g.shadowBlur = 0;
      g.strokeStyle = 'rgba(181,155,255,0.45)'; g.lineWidth = 1;
      g.beginPath();
      for (let k = 0; k < 48; k++) {
        const a = k * TAU / 48, q = Math.abs(((a / (Math.PI / 2)) % 1 + 1) % 1 - 0.5);
        if (q > 0.24) continue; // hueco de los receptores
        const l = k % 6 === 0 ? 4 : 2;
        g.moveTo(Math.cos(a) * (R + 3), Math.sin(a) * (R + 3)); g.lineTo(Math.cos(a) * (R + 3 + l), Math.sin(a) * (R + 3 + l));
      }
      g.stroke();
      for (let d = 0; d < 4; d++) {
        g.save(); g.rotate(ANG[d]);
        g.lineCap = 'butt';
        g.strokeStyle = C.noche; g.lineWidth = 8; g.beginPath(); g.arc(0, 0, R, -0.33, 0.33); g.stroke();
        g.strokeStyle = rgba(COL[d], 0.3); g.lineWidth = 6; g.beginPath(); g.arc(0, 0, R, -0.32, 0.32); g.stroke();
        g.strokeStyle = rgba(COL[d], 0.95); g.lineWidth = 1.1;
        g.beginPath(); g.arc(0, 0, R + 3.4, -0.32, 0.32); g.arc(0, 0, R - 3.4, 0.32, -0.32, true); g.closePath(); g.stroke();
        g.fillStyle = rgba(COL[d], 0.9);
        g.beginPath(); g.moveTo(R + 12, 0); g.lineTo(R + 7.5, -4); g.lineTo(R + 7.5, 4); g.closePath(); g.fill();
        g.restore();
      }
    });
    function receptor(d, color, ancho_, blur, w) {
      const vert = d % 2 === 0, cw = vert ? 88 : 36, ch = vert ? 36 : 88;
      return sprite(cw, ch, d === 1 ? 22 : d === 3 ? 14 : 44, d === 0 ? 14 : d === 2 ? 22 : 44, g => {
        g.rotate(ANG[d]);
        g.shadowColor = color; g.shadowBlur = blur * E;
        g.strokeStyle = color; g.lineWidth = ancho_;
        g.beginPath(); g.arc(-R, 0, R, -w, w); g.stroke();
        g.shadowBlur = 0;
        g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = ancho_ * 0.35;
        g.beginPath(); g.arc(-R, 0, R, -w, w); g.stroke();
      });
    }
    const recOn = [0, 1, 2, 3].map(d => receptor(d, COL[d], 6, 5, 0.32));
    const recGolpe = [0, 1, 2, 3].map(d => receptor(d, '#ffffff', 7, 9, 0.36));

    // ---------- el púlsar, a ocho tamaños para que lata sin escalar nada
    function estrella(esc, c1, c2, c3) {
      const r = 42 * esc;
      return sprite(2 * r + 2, 2 * r + 2, r + 1, r + 1, g => {
        const co = g.createRadialGradient(0, 0, 0, 0, 0, r);
        co.addColorStop(0, rgba(c2, 0.95)); co.addColorStop(0.3, rgba(c2, 0.5)); co.addColorStop(0.55, rgba(c1, 0.17)); co.addColorStop(1, rgba(c1, 0));
        g.fillStyle = co; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
        for (let k = 0; k < 4; k++) { // destellos en diagonal: los ejes son de los haces
          g.save(); g.rotate(Math.PI / 4 + k * Math.PI / 2);
          const ge = g.createLinearGradient(0, 0, r * 0.92, 0);
          ge.addColorStop(0, rgba(c3, 0.9)); ge.addColorStop(1, rgba(c3, 0));
          g.fillStyle = ge; g.beginPath(); g.moveTo(0, -2.2 * esc); g.lineTo(r * 0.92, 0); g.lineTo(0, 2.2 * esc); g.closePath(); g.fill();
          g.restore();
        }
        const nu = g.createRadialGradient(0, 0, 0, 0, 0, 13 * esc);
        nu.addColorStop(0, '#ffffff'); nu.addColorStop(0.62, c3); nu.addColorStop(0.9, c2); nu.addColorStop(1, rgba(c2, 0));
        g.fillStyle = nu; g.beginPath(); g.arc(0, 0, 13 * esc, 0, TAU); g.fill();
      });
    }
    const NE8 = 8, ESC0 = 0.88, DESC = 0.05;
    const sEstrella = [], sRoja = [];
    for (let k = 0; k < NE8; k++) {
      sEstrella.push(estrella(ESC0 + k * DESC, '#7f5bff', C.violeta, '#efe8ff'));
      sRoja.push(estrella(ESC0 + k * DESC, '#c02f5a', C.rojo, '#ffe3e8'));
    }
    // líneas del campo magnético (dipolo)
    const campo = sprite(100, 100, 50, 50, g => {
      g.strokeStyle = C.violeta; g.lineWidth = 1;
      [20, 32, 47].forEach((L, i) => {
        g.globalAlpha = 0.6 - i * 0.16;
        for (const lado of [-1, 1]) {
          g.beginPath();
          for (let k = 0; k <= 30; k++) { const a = 0.16 + (Math.PI - 0.32) * k / 30, r = L * Math.sin(a) ** 2; const x = lado * r * Math.sin(a), y = -r * Math.cos(a); if (k) g.lineTo(x, y); else g.moveTo(x, y); }
          g.stroke();
        }
      });
    });

    // ---------- nebulosas en espiral, una por canción
    const nebulosas = CANCIONES.map((c, q) => {
      const n = 256, l = lienzo(n, n), g = l.getContext('2d', { willReadFrequently: true });
      g.translate(n / 2, n / 2);
      for (let b = 0; b < 2; b++) for (let k = 0; k < 42; k++) {
        const u = k / 41, a = b * Math.PI + u * 4.6 + (hash(k * 3.1 + b * 17 + q) - 0.5) * 0.6;
        const r = 20 + u * 104 + (hash(k * 7.7 + b + q * 3) - 0.5) * 18, s = 16 + u * 30;
        const x = Math.cos(a) * r, y = Math.sin(a) * r, col = c.nebulosa[Math.floor(hash(k * 1.9 + b * 5 + q) * c.nebulosa.length)];
        const gr = g.createRadialGradient(x, y, 0, x, y, s);
        gr.addColorStop(0, rgba(col, 0.15)); gr.addColorStop(0.5, rgba(col, 0.06)); gr.addColorStop(1, rgba(col, 0));
        g.fillStyle = gr; g.fillRect(x - s, y - s, 2 * s, 2 * s);
      }
      for (let k = 0; k < 220; k++) {
        const u = hash(k * 2.3 + q), a = (k & 1) * Math.PI + u * 4.6 + (hash(k * 5.9) - 0.5) * 0.9, r = 16 + u * 110;
        g.fillStyle = rgba(k % 3 ? '#dcd0ff' : c.nebulosa[1], 0.08 + hash(k * 9.7) * 0.22);
        g.fillRect(Math.cos(a) * r, Math.sin(a) * r, 0.8, 0.8);
      }
      return l;
    });

    // ---------- emblemas de las canciones
    function esfera(g, r, c1, c2, c3) {
      const gr = g.createRadialGradient(-r * 0.4, -r * 0.45, r * 0.1, 0, 0, r);
      gr.addColorStop(0, c1); gr.addColorStop(0.55, c2); gr.addColorStop(1, c3);
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
    }
    function resplandor(g, r, col, a) {
      const gr = g.createRadialGradient(0, 0, r * 0.3, 0, 0, r);
      gr.addColorStop(0, rgba(col, a)); gr.addColorStop(1, rgba(col, 0));
      g.fillStyle = gr; g.fillRect(-r, -r, 2 * r, 2 * r);
    }
    const emblemas = [
      sprite(84, 84, 42, 42, g => {
        resplandor(g, 41, C.violeta, 0.35);
        const orb = (rx, ry, rot, a0, a1, col) => { g.strokeStyle = col; g.lineWidth = 1.2; g.beginPath(); g.ellipse(0, 0, rx, ry, rot, a0, a1); g.stroke(); };
        orb(33, 10, -0.35, Math.PI, TAU, 'rgba(220,208,255,0.45)'); orb(25, 7, 0.5, Math.PI, TAU, 'rgba(255,194,122,0.4)');
        esfera(g, 14, '#efe6ff', '#9a7cf0', '#3a2470');
        g.save(); g.beginPath(); g.arc(0, 0, 14, 0, TAU); g.clip();
        g.fillStyle = 'rgba(58,36,112,0.35)'; g.fillRect(-14, -5, 28, 2.4); g.fillRect(-14, 2, 28, 3.4); g.fillStyle = 'rgba(255,240,255,0.18)'; g.fillRect(-14, -1, 28, 1.4);
        g.restore();
        orb(33, 10, -0.35, 0, Math.PI, 'rgba(220,208,255,0.95)'); orb(25, 7, 0.5, 0, Math.PI, 'rgba(255,194,122,0.9)');
        g.fillStyle = C.ambar; g.beginPath(); g.arc(23.5, -4.2, 2.6, 0, TAU); g.fill();
        g.fillStyle = C.lila; g.beginPath(); g.arc(-28, 13.5, 2.2, 0, TAU); g.fill();
      }),
      sprite(84, 84, 42, 42, g => {
        resplandor(g, 41, C.cian, 0.35);
        for (let k = 0; k < 3; k++) { g.strokeStyle = rgba(C.cian, 0.5 - k * 0.14); g.lineWidth = 1; g.beginPath(); g.arc(0, 0, 25 + k * 5, 0.35 + k * 0.1, 2.8 - k * 0.1); g.stroke(); }
        esfera(g, 20, '#d6f4ff', '#4a9fe0', '#1c2c78');
        g.save(); g.beginPath(); g.arc(0, 0, 20, 0, TAU); g.clip();
        for (let f = 0; f < 5; f++) {
          g.beginPath();
          for (let x = -22; x <= 22; x += 1) { const y = -9 + f * 7 + Math.sin(x * 0.34 + f * 1.7) * 2.6; if (x === -22) g.moveTo(x, y); else g.lineTo(x, y); }
          g.strokeStyle = f % 2 ? 'rgba(138,255,193,0.5)' : 'rgba(230,248,255,0.65)'; g.lineWidth = 1.3; g.stroke();
          g.lineTo(22, 24); g.lineTo(-22, 24); g.closePath(); g.fillStyle = 'rgba(24,40,120,0.2)'; g.fill();
        }
        g.restore();
      }),
      sprite(84, 84, 42, 42, g => {
        resplandor(g, 41, C.ambar, 0.4); resplandor(g, 34, C.rosa, 0.3);
        for (let k = 0; k < 7; k++) {
          g.save(); g.rotate(k * TAU / 7);
          const gr = g.createLinearGradient(13, 0, 38, 0);
          gr.addColorStop(0, rgba(k % 2 ? C.rosa : C.ambar, 0.95)); gr.addColorStop(1, rgba(C.rosa, 0));
          g.strokeStyle = gr; g.lineWidth = 2; g.lineCap = 'round';
          g.beginPath(); g.moveTo(14, 0); g.quadraticCurveTo(24, 1, 34, 13); g.stroke();
          g.restore();
        }
        esfera(g, 13, '#fff6e6', '#ffb765', '#c23f86');
      }),
    ];

    // campo de estrellas que nace del púlsar: la nave se acerca despacio
    const NEST = 78, COL_EST = ['#ffffff', '#dcd0ff', '#b59bff', '#7fd6ff', '#ffc27a'];
    const eA = new Float32Array(NEST), eR = new Float32Array(NEST), eV = new Float32Array(NEST);
    for (let i = 0; i < NEST; i++) { eA[i] = hash(i * 3.3) * TAU; eR[i] = 14 + hash(i * 7.1 + 2) * 200; eV[i] = 0.35 + hash(i * 5.7 + 4) * 0.65; }
    function moverEstrellas(dt, vel) {
      for (let i = 0; i < NEST; i++) {
        eR[i] += dt * vel * eV[i] * (0.25 + eR[i] / 110);
        if (eR[i] > 212) { eR[i] = 15 + hash(i + eA[i] * 9) * 24; eA[i] = (eA[i] + 2.39996) % TAU; }
      }
    }
    function dibujarEstrellas(g, cx, cy, t, k, alfa) {
      const porColor = Math.ceil(NEST / 5);
      for (let i = 0; i < NEST; i++) {
        if (i % porColor === 0) g.fillStyle = COL_EST[(i / porColor) | 0];
        const r = eR[i] * k, x = cx + Math.cos(eA[i]) * r, y = cy + Math.sin(eA[i]) * r;
        if (x < 0 || y < 0 || x >= ancho || y >= alto) continue;
        g.globalAlpha = alfa * Math.min(1, (eR[i] - 14) / 40) * (0.35 + 0.65 * eV[i]) * (0.75 + 0.25 * Math.sin(t * 2.1 + i));
        const s = eV[i] > 0.8 && eR[i] > 70 ? 1.5 : 1;
        g.fillRect(x, y, s, s);
      }
      g.globalAlpha = 1;
    }

    // la nebulosa se gira a media resolución y solo de vez en cuando: así casi no cuesta
    const medio = lienzo(ancho, alto), mg = medio.getContext('2d', { willReadFrequently: false });
    let nebTurno = 0, nebDe = 0, nebA = 0, nebK = 1, nebClave = '';
    function dibujarNebulosa(g, t, tema, cx, cy, tam, fuerza) {
      if (tema !== nebA) { nebDe = nebA; nebA = tema; nebK = 0; }
      const clave = cx + '|' + tam;
      if (nebTurno-- <= 0 || clave !== nebClave) {
        nebTurno = 3; nebClave = clave;
        nebK = Math.min(1, nebK + 0.09);
        mg.setTransform(1, 0, 0, 1, 0, 0);
        mg.globalAlpha = 1; mg.fillStyle = C.negro; mg.fillRect(0, 0, ancho, alto);
        mg.translate(cx, cy); mg.rotate(t * 0.03);
        if (nebK < 1) { mg.globalAlpha = fuerza * (1 - nebK); mg.drawImage(nebulosas[nebDe], -tam / 2, -tam / 2, tam, tam); }
        mg.globalAlpha = fuerza * nebK; mg.drawImage(nebulosas[nebA], -tam / 2, -tam / 2, tam, tam);
      }
      g.drawImage(medio, 0, 0, ancho, alto);
    }

    const gradFaro = api.g.createRadialGradient(0, 0, 10, 0, 0, 330), gradLente = api.g.createRadialGradient(0, 0, 10, 0, 0, 215);
    gradFaro.addColorStop(0, 'rgba(220,208,255,0.55)'); gradFaro.addColorStop(0.35, 'rgba(181,155,255,0.22)'); gradFaro.addColorStop(1, 'rgba(181,155,255,0)');
    // en la partida, dentro del anillo casi no se ve (no hay que confundirlo con un haz pulsado): el anillo hace de lente
    const uR = (R - 10) / 205;
    gradLente.addColorStop(0, 'rgba(200,180,255,0.14)'); gradLente.addColorStop(uR, 'rgba(200,180,255,0.08)');
    gradLente.addColorStop(uR + 0.01, 'rgba(210,195,255,0.5)'); gradLente.addColorStop(1, 'rgba(181,155,255,0.05)');
    /** Los dos haces opuestos del faro, que barren el espacio como en un púlsar de verdad. */
    function dibujarFaro(g, x, y, a, l, semi, alfa, lente) {
      g.save();
      g.translate(x, y);
      g.globalAlpha = alfa; g.fillStyle = lente ? gradLente : gradFaro;
      g.beginPath();
      for (let k = 0; k < 2; k++) {
        const b = a + k * Math.PI;
        g.moveTo(0, 0); g.lineTo(Math.cos(b - semi) * l, Math.sin(b - semi) * l); g.lineTo(Math.cos(b + semi) * l, Math.sin(b + semi) * l); g.closePath();
        g.moveTo(0, 0); g.lineTo(Math.cos(b - semi * 0.4) * l, Math.sin(b - semi * 0.4) * l); g.lineTo(Math.cos(b + semi * 0.4) * l, Math.sin(b + semi * 0.4) * l); g.closePath();
      }
      g.fill();
      g.restore();
    }
    function dibujarPulsar(g, x, y, esc, inestable, giro, alfaCampo) {
      if (alfaCampo > 0) {
        g.save(); g.translate(x, y); g.rotate(giro); g.globalAlpha = alfaCampo; g.drawImage(campo.c, -campo.ax, -campo.ay, campo.w, campo.h); g.restore();
      }
      const k = limitar(Math.round((esc - ESC0) / DESC), 0, NE8 - 1);
      if (inestable < 1) poner(g, sEstrella[k], x, y);
      if (inestable > 0) { g.globalAlpha = inestable; poner(g, sRoja[k], x, y); g.globalAlpha = 1; }
    }

    /* ============================================================ estado */

    let fase = 'elegir', tFase = 0;      // elegir → cancion → resultado → cancion … → colapso
    let can = CANCIONES[0], sel = 0, selSuave = 0, tSel = 0, superadas = 0, factor = 1, viaje = 1.5;
    let estab = EST_INICIAL, estabVis = EST_INICIAL, combo = 0, mult = 1, comboCancion = 0, puntosVis = 0;
    let popCombo = 0, popMult = 0, destelloEst = 0, energia = 0.5, tGolpeBarra = 0, giro = 0;
    let hazBien = 0, hazMal = 0, tReanuda = -1e9, finEnviado = false, estallado = false, demos = 0, iVis = 0;
    let avisoHaz = false, avisoDiag = false, ahogo = 0, filas = 0, tFondo = 0, tFallo = -1e9, enPausa = false;
    const cuenta = [0, 0, 0, 0];
    const est = new Uint8Array(MAX_NOTAS), nt = new Float64Array(MAX_NOTAS), nf = new Float64Array(MAX_NOTAS), pErr = new Float32Array(MAX_NOTAS);
    const PEND = 0, SOST = 1, HECHA = 2, PERDIDA = 3;
    const sig = [0, 0, 0, 0], enHaz = [-1, -1, -1, -1], proxTic = [0, 0, 0, 0], brillo = [0, 0, 0, 0], golpe = [0, 0, 0, 0];
    const res = { precision: 0, nota: NOTAS_FINALES[4], extra: 0, sinFallos: false, siguiente: 0, factor: 1, dado: false };
    const aviso = { txt: '', color: C.blanco, t: 9, dur: 1 };
    const textos = [];
    for (let i = 0; i < 14; i++) textos.push({ t: 9, dur: 1, x: 0, y: 0, vx: 0, vy: 0, s: '', color: '#fff', tam: 14, al: 'left' });
    const ondas = [];
    for (let i = 0; i < 16; i++) ondas.push({ t: 9, dur: 1, arco: false, d: 0, r0: 0, r1: 0, color: '#fff', ancho: 1 });
    let iTexto = 0, iOnda = 0;

    const OP_ACIERTO = { n: 12, vel: 95, velMin: 25, angulo: 0, apertura: 1.7, vida: 0.42, colores: [C.blanco, C.blanco], tam: 2, friccion: 2.4, azar: az };
    const OP_CHISPA = { n: 1, vel: 70, velMin: 25, angulo: 0, apertura: 1.3, vida: 0.32, colores: [C.blanco, C.blanco], tam: 1.6, friccion: 1.5, azar: az };
    const OP_DENTRO = { n: 1, vel: 130, velMin: 80, angulo: 0, apertura: 0.2, vida: 0.5, colores: [C.lila, C.violeta, C.rosa], tam: 1.8, friccion: 0, azar: az };
    const OP_BOOM = { n: 90, vel: 170, velMin: 20, angulo: 0, apertura: TAU, vida: 1, colores: [C.blanco, C.lila, C.violeta, C.rosa], tam: 2.4, friccion: 1.4, azar: az };
    const OP_FIESTA = { n: 26, vel: 80, velMin: 20, angulo: 0, apertura: TAU, vida: 0.8, colores: [C.ambar, C.blanco, C.verde], tam: 2, friccion: 1.4, azar: az };

    function texto(s, x, y, vx, vy, color, tam, al, dur) {
      const o = textos[iTexto]; iTexto = (iTexto + 1) % textos.length;
      o.s = s; o.x = x; o.y = y; o.vx = vx; o.vy = vy; o.color = color; o.tam = tam; o.al = al; o.dur = dur; o.t = 0;
    }
    function onda(arco, d, r0, r1, color, ancho_, dur) {
      const o = ondas[iOnda]; iOnda = (iOnda + 1) % ondas.length;
      o.arco = arco; o.d = d; o.r0 = r0; o.r1 = r1; o.color = color; o.ancho = ancho_; o.dur = dur; o.t = 0;
    }
    function avisar(s, color, dur = 2) { aviso.txt = s; aviso.color = color; aviso.dur = dur; aviso.t = 0; }

    /* ============================================================ transporte: reloj y música */

    // pos: segundo de la canción que se está OYENDO. Con audio, currentTime − latencia − origen.
    const tr = { can: CANCIONES[0], d16: 0.166, pos: 0, audio: false, origen: 0, lat: 0, paso: 0, si: null, quieto: 0, ultimo: -1, a: 0, b: 0, reinicios: 0 };
    const tiempoDe = n => (n + ((n & 1) ? tr.can.swing : 0)) * tr.d16;

    function latencia(ctx) {
      const l = ctx.outputLatency > 0 ? ctx.outputLatency : (ctx.baseLatency || 0);
      return Number.isFinite(l) ? limitar(l, 0, 0.3) : 0;
    }
    function parar(fundido) {
      if (tr.si) { tr.si.cerrar(fundido); tr.si = null; }
      tr.audio = false;
    }
    /** Pone la canción en marcha desde el segundo `desde`. bucle = [compás inicial, final) o nada. */
    function arrancar(c, f, desde, volumen, bucle) {
      parar(0.05);
      tr.can = c; tr.d16 = 15 / (c.bpm * f); tr.pos = desde; tr.quieto = 0; tr.ultimo = -1;
      tr.a = bucle ? bucle[0] * 16 : 0; tr.b = bucle ? bucle[1] * 16 : 0;
      if (api.demo || !S.activo) return;
      try {
        const ctx = S.ctx, sal = S.salida;
        if (!ctx || !sal) return;
        tr.lat = latencia(ctx);
        tr.origen = ctx.currentTime - tr.lat - desde;
        tr.si = crearSinte(ctx, sal, hz, c, tr.d16, volumen * VOL_MUSICA);
        tr.audio = true;
        const primero = desde + tr.lat + 0.04;
        tr.paso = Math.ceil(primero / tr.d16);
        // si se entra a mitad de compás, el acorde que ya debería estar sonando
        const n = indice(tr.paso), resto = 16 - (n & 15);
        if (n > 0 && resto < 16 && n < c.pasos) tr.si.acorde(tr.origen + primero, c.compases[n >> 4].ac.pad, resto * tr.d16, 1);
      } catch (e) { parar(0.02); }
    }
    const indice = m => (tr.b > tr.a && m >= tr.a ? tr.a + (m - tr.a) % (tr.b - tr.a) : m);

    function programar() {
      const si = tr.si;
      if (!si) return;
      const ahora = S.ctx.currentTime, hasta = ahora + ADELANTO;
      for (let k = 0; k < 96; k++) {
        const en = tr.origen + tiempoDe(tr.paso);
        if (en > hasta) break;
        if (en > ahora - 0.03) {
          const cu = Math.max(en, ahora + 0.002);
          if (tr.paso >= 0) tocarPaso(tr.can, indice(tr.paso), cu, si, tr.d16);
          else if (tr.paso >= -12 && tr.paso % 4 === 0) si.tic(cu, tr.paso === -4);
        }
        tr.paso++;
      }
    }

    /** Avanza el reloj. Devuelve false si hubo un parón largo y hay que volver a entrar. */
    function avanzar(dt) {
      tr.pos += dt;
      if (!tr.audio) return true;
      const ctx = S.ctx, ya = ctx.currentTime;
      if (ya === tr.ultimo) {
        // currentTime avanza a saltos en algunos navegadores; si se queda quieto, seguimos con dt
        tr.quieto += dt;
        if (tr.quieto > 0.5) parar(0.02);
        return true;
      }
      tr.ultimo = ya; tr.quieto = 0;
      tr.lat += (latencia(ctx) - tr.lat) * 0.03;
      const d = ya - tr.lat - tr.origen - tr.pos;
      if (d > SALTO) return false;
      if (Math.abs(d) > 0.07) tr.pos += d; else tr.pos += d * Math.min(1, dt * 6);
      return true;
    }

    const negra = () => tr.d16 * 4;

    /** Vuelve a entrar en la canción tres negras antes de donde se dejó. */
    function reentrar() {
      const p = Math.max(tr.pos, tReanuda), n = 60 / (can.bpm * factor);
      tReanuda = p;
      tr.reinicios++;
      arrancar(can, factor, Math.max(p - 3 * n, -6 * n), 1);
      if (tr.si) tr.si.ahogar(ahogo);
    }

    function previa() {
      const c = CANCIONES[sel], d = 15 / c.bpm;
      arrancar(c, 1, c.previa[0] * 16 * d - 0.15, 0.75, c.previa);
      tSel = 0;
    }

    /* ============================================================ partida */

    function estabilidad(v) {
      if (fase !== 'cancion') return;
      estab = limitar(estab + v, 0, 100);
      if (v < -1) tGolpeBarra = 0.3;
      if (estab <= 0) colapsar();
    }

    /** Un fallo: cuesta menos si el anterior acaba de ocurrir y algo más con cada canción superada. */
    function gastar(k) {
      const hueco = tr.pos - tFallo;
      tFallo = tr.pos;
      estabilidad(-EST_FALLO * k * (1 + 0.15 * superadas) * limitar(hueco / EST_RACHA, 0.15, 1));
    }

    function empezarCancion(i) {
      sel = i; can = CANCIONES[i];
      factor = velocidad(superadas);
      viaje = can.viaje / factor;
      const d16 = 15 / (can.bpm * factor), N = can.notas.length;
      for (let k = 0; k < N; k++) {
        const x = can.notas[k];
        nt[k] = (x.paso + ((x.paso & 1) ? can.swing : 0)) * d16;
        nf[k] = x.largo ? (x.paso + x.largo) * d16 : 0;
        est[k] = PEND;
        // error humano del piloto: casi siempre PERFECTO y a veces BIEN
        const g = (az() + az() + az() - 1.5) / 1.5;
        pErr[k] = az() < pil.falla ? 9 : az() < pil.bien ? az.signo() * az.entre(0.054, 0.078) : g * pil.sigma;
      }
      for (let d = 0; d < 4; d++) { sig[d] = 0; enHaz[d] = -1; pil.hasta[d] = -9; }
      cuenta.fill(0); hazBien = hazMal = 0; comboCancion = 0; iVis = 0; tReanuda = tFallo = -1e9;
      let desde = -6 * 4 * d16;
      if (api.demo) { // la demo entra directa donde ya hay ritmo
        const p0 = can.demo * 16;
        for (let k = 0; k < N && can.notas[k].paso < p0; k++) { est[k] = HECHA; sig[can.notas[k].d]++; }
        desde = (p0 - 14) * d16;
      }
      fase = 'cancion'; tFase = 0;
      arrancar(can, factor, desde, 1);
    }

    function acertar(i, d, j, err) {
      const J = JUICIOS[j], x = can.notas[i];
      cuenta[j]++;
      sumarCombo();
      const pts = J.pts * mult;
      api.sumar(pts);
      estabilidad(J.est);
      golpe[d] = 1 - j * 0.25; destelloEst = Math.max(destelloEst, j === 0 ? 0.8 : 0.4);
      if (nf[i] > 0) { est[i] = SOST; enHaz[d] = i; proxTic[d] = nt[i] + negra() / 2; } else est[i] = HECHA;
      OP_ACIERTO.n = 14 - j * 4; OP_ACIERTO.angulo = ANG[d]; OP_ACIERTO.colores[1] = COL[d];
      parts.emitir(CX + DX[d] * R, CY + DY[d] * R, OP_ACIERTO);
      onda(true, d, R, R + 15 - j * 3, j ? COL[d] : C.blanco, 3 - j * 0.6, 0.3);
      juicio(d, J.txt, J.color, '+' + pts + (j ? (err < 0 ? ' pronto' : ' tarde') : ''));
      if (tr.si) tr.si.seguir(true);
      S.ruido({ dur: 0.03, vol: 0.025, filtro: 5200, tipo: 'highpass' });
      if (j < 2) S.tono({ f: hz(x.tono + 12), dur: 0.1, tipo: 'sine', vol: j ? 0.016 : 0.03 });
    }

    function sumarCombo() {
      combo++; comboCancion = Math.max(comboCancion, combo);
      popCombo = 1;
      const m = Math.min(4, 1 + Math.floor(combo / 10));
      if (m > mult) {
        mult = m; popMult = 1;
        onda(false, 0, 16, 150, COLM[m - 1], 2.5, 0.7);
        avisar('¡Multiplicador ×' + m + '!', COLM[m - 1], 1.6);
        S.arpegio([72, 76, 79].map(n => n + (m - 2) * 2), { paso: 0.05, dur: 0.12, tipo: 'sine', vol: 0.035 });
      } else if (combo === 50 || combo % 100 === 0) {
        avisar('¡' + combo + ' seguidos!', C.ambar, 2);
        parts.emitir(CX, CY, OP_FIESTA);
        onda(false, 0, 16, 160, C.ambar, 2, 0.8);
      }
    }

    /** Palabra del juicio junto al receptor, con los puntos debajo. */
    function juicio(d, s, color, pts) {
      if (d === 0) { texto(s, CX + 46, CY - R - 12, 0, -5, color, 14, 'left', 0.55); if (pts) texto(pts, CX + 46, CY - R + 1, 0, -5, C.lila, 12, 'left', 0.55); }
      else if (d === 1) { texto(s, CX + R + 16, CY - 13, 5, 0, color, 14, 'left', 0.55); if (pts) texto(pts, CX + R + 16, CY + 1, 5, 0, C.lila, 12, 'left', 0.55); }
      else if (d === 2) { texto(s, CX - 46, CY + R - 15, 0, 3, color, 14, 'right', 0.55); if (pts) texto(pts, CX - 46, CY + R - 2, 0, 3, C.lila, 12, 'right', 0.55); }
      else { texto(s, CX - R - 16, CY - 13, -5, 0, color, 14, 'right', 0.55); if (pts) texto(pts, CX - R - 16, CY + 1, -5, 0, C.lila, 12, 'right', 0.55); }
    }

    function romper() {
      if (combo >= 20) avisar('Racha perdida: ' + combo, C.gris, 1.6);
      combo = 0; mult = 1;
      if (tr.si) tr.si.seguir(false);
    }

    function fallar(i, d) {
      est[i] = PERDIDA; cuenta[3]++;
      romper();
      juicio(d, 'FALLO', C.rojo, '');
      S.tono({ f: 150, f2: 92, dur: 0.14, tipo: 'triangle', vol: 0.045 });
      api.temblor(1.2, 0.12);
      gastar(1);
    }

    function pulsar(d, p) {
      const col = can.carril[d];
      let i = sig[d] < col.length ? col[sig[d]] : -1;
      // con dos pulsos muy seguidos cuenta el más cercano; el anterior se da por perdido
      while (i >= 0 && sig[d] + 1 < col.length && Math.abs(p - nt[col[sig[d] + 1]]) < Math.abs(p - nt[i])) {
        fallar(i, d); sig[d]++; i = col[sig[d]];
        if (fase !== 'cancion') return;
      }
      if (i < 0 || p - nt[i] < -V_JUSTO) { if (p > Math.max(0, tReanuda)) estabilidad(-EST_VACIO); return; }
      sig[d]++;
      const err = p - nt[i], a = Math.abs(err);
      acertar(i, d, a <= V_PERF ? 0 : a <= V_BIEN ? 1 : 2, err);
    }

    function completarHaz(i, d) {
      est[i] = HECHA; enHaz[d] = -1; hazBien++;
      sumarCombo();
      const pts = 50 * mult;
      api.sumar(pts); estabilidad(0.6);
      golpe[d] = 0.9;
      OP_ACIERTO.n = 12; OP_ACIERTO.angulo = ANG[d]; OP_ACIERTO.colores[1] = COL[d];
      parts.emitir(CX + DX[d] * R, CY + DY[d] * R, OP_ACIERTO);
      onda(true, d, R, R + 16, COL[d], 3, 0.35);
      juicio(d, '¡COMPLETO!', C.verde, '+' + pts);
      S.tono({ f: hz(can.notas[i].tono + 19), dur: 0.14, tipo: 'sine', vol: 0.026 });
    }
    function soltarHaz(i, d) {
      est[i] = PERDIDA; enHaz[d] = -1; hazMal++;
      romper();
      juicio(d, 'SOLTADO', C.rojo, '');
      S.tono({ f: 196, f2: 120, dur: 0.16, tipo: 'triangle', vol: 0.04 });
      gastar(0.7);
    }

    function tocar(dt) {
      if (!avanzar(dt)) { reentrar(); return; }
      programar();
      const e = api.entrada, p = tr.pos, pj = p - dt / 2; // la pulsación ocurrió, de media, a medio fotograma
      for (let d = 0; d < 4 && fase === 'cancion'; d++) {
        const baja = e.pulsa(DIRS[d]), dentro = e[DIRS[d]], col = can.carril[d];
        if (baja) { brillo[d] = 1; pulsar(d, pj); }
        else if (dentro) brillo[d] = Math.max(brillo[d] - dt * 4, 0.6);
        const h = enHaz[d];
        if (h >= 0) {
          if (p >= nf[h]) completarHaz(h, d);
          else if (!dentro && p > tReanuda + 0.25) { if (nf[h] - p <= V_JUSTO) completarHaz(h, d); else soltarHaz(h, d); }
          else {
            brillo[d] = 1; golpe[d] = Math.max(golpe[d], 0.35);
            if (az() < dt * 40) { OP_CHISPA.angulo = ANG[d]; OP_CHISPA.colores[1] = COL[d]; const l = (az() - 0.5) * 24; parts.emitir(CX + DX[d] * R - DY[d] * l, CY + DY[d] * R + DX[d] * l, OP_CHISPA); }
            if (p >= proxTic[d]) { proxTic[d] += negra() / 2; api.sumar(10 * mult); }
          }
        }
        while (fase === 'cancion' && sig[d] < col.length && p - nt[col[sig[d]]] > V_JUSTO) { fallar(col[sig[d]], d); sig[d]++; }
      }
      if (fase !== 'cancion') return;
      // avisos la primera vez que asoma un haz largo o una diagonal
      if ((!avisoHaz || !avisoDiag) && !api.demo) {
        for (let k = iVis; k < can.notas.length && nt[k] - p < viaje; k++) {
          if (est[k] !== PEND) continue;
          if (!avisoHaz && nf[k] > 0) { avisoHaz = true; avisar('Haz largo: mantén', COL[can.notas[k].d], 2.6); }
          else if (!avisoDiag && can.notas[k].doble) { avisoDiag = true; avisar('Diagonal: dos a la vez', C.lila, 2.6); }
        }
      }
      const compas = can.compases[limitar(Math.floor(p / (tr.d16 * 16)), 0, can.compases.length - 1)];
      energia += (compas.energia - energia) * Math.min(1, dt * 2);
      const a = estab < 30 ? 1 - estab / 30 : 0;
      if (Math.abs(a - ahogo) > 0.04) { ahogo = a; if (tr.si) tr.si.ahogar(a); }
      if (p > can.pasos * tr.d16 + 0.15) superar();
    }

    function superar() {
      let suma = 0, n = hazBien + hazMal;
      for (let j = 0; j < 4; j++) { suma += cuenta[j] * JUICIOS[j].peso; n += cuenta[j]; }
      res.precision = n ? (suma + hazBien) / n : 0;
      res.nota = NOTAS_FINALES.find(x => res.precision >= x.min);
      res.sinFallos = cuenta[3] + hazMal === 0;
      res.extra = res.nota.extra + (res.sinFallos ? 3000 : 0);
      res.dado = false;
      superadas++;
      res.siguiente = (sel + 1) % CANCIONES.length;
      res.factor = velocidad(superadas);
      estab = Math.min(100, estab + EST_PREMIO);
      fase = 'resultado'; tFase = 0; filas = 0; ahogo = 0;
      for (let d = 0; d < 4; d++) enHaz[d] = -1;
      parar(1.2);
      S.arpegio([60, 64, 67, 72], { paso: 0.1, dur: 0.4, tipo: 'sine', vol: 0.05 });
    }

    function colapsar() {
      if (fase === 'colapso') return;
      fase = 'colapso'; tFase = 0; estallado = false; finEnviado = false;
      combo = 0; mult = 1;
      for (let d = 0; d < 4; d++) enHaz[d] = -1;
      if (tr.si) { tr.si.frenar(0.9); parar(1); }
      S.tono({ f: 330, f2: 55, dur: 0.85, tipo: 'triangle', vol: 0.07 });
      api.temblor(2, 0.7);
    }

    /* ============================================================ piloto automático */

    const Q = { left: false, right: false, up: false, down: false, a: false, b: false };
    const pil = { quiere: 1, hasta: [-9, -9, -9, -9], sigma: 0.034, bien: 0.1, falla: 0 };
    function piloto(dt) {
      Q.left = Q.right = Q.up = Q.down = Q.a = Q.b = false;
      if (fase === 'elegir') {
        if (tFase > 0.5 && sel !== pil.quiere) Q.right = tFase % 0.5 < 0.12;
        else if (sel === pil.quiere && tFase > 1.5) Q.a = tFase % 0.4 < 0.12;
      } else if (fase === 'resultado') {
        if (tFase > 5) Q.a = tFase % 0.5 < 0.12;
      } else if (fase === 'cancion') {
        const p = tr.pos + dt;
        for (let d = 0; d < 4; d++) {
          if (p < pil.hasta[d]) { Q[DIRS[d]] = true; continue; }
          const col = can.carril[d], k = sig[d];
          if (k >= col.length || enHaz[d] >= 0) continue;
          const i = col[k];
          if (pErr[i] < 5 && p >= nt[i] + pErr[i] && p < nt[i] + V_JUSTO) {
            Q[DIRS[d]] = true;
            const hueco = k + 1 < col.length ? nt[col[k + 1]] - nt[i] : 1;
            pil.hasta[d] = nf[i] > 0 ? nf[i] + 0.05 : p + Math.min(0.1, hueco * 0.45);
          }
        }
      }
      return Q;
    }

    /* ============================================================ dibujo */

    const OT = { tam: 16, color: '#fff', alinear: 'left', base: 'top', brillo: 0, alfa: 1, sombra: false };
    function tx(s, x, y, tam, color, alinear = 'left', alfa = 1, brillo_ = 0, sombra = false, base = 'top') {
      OT.tam = tam; OT.color = color; OT.alinear = alinear; OT.alfa = alfa; OT.brillo = brillo_; OT.sombra = sombra; OT.base = base;
      api.texto(s, x, y, OT);
    }
    const coma = (n, d) => n.toFixed(d).replace('.', ',');

    function estrellita(g, x, y, r) {
      g.beginPath();
      for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? r * 0.45 : r; if (k) g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); else g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
      g.closePath();
    }

    /** Tramo de haz largo entre los radios r1 (cola) y r2 (cabeza). */
    function sector(g, d, r1, r2, w) {
      g.beginPath();
      g.arc(CX, CY, r2, ANG[d] - w, ANG[d] + w);
      g.arc(CX, CY, Math.max(1, r1), ANG[d] + w, ANG[d] - w, true);
      g.closePath();
    }

    function dibujarNotas(g, p, alfa) {
      const N = can.notas.length, v = (R - R0) / viaje;
      while (iVis < N && (est[iVis] === HECHA || (est[iVis] === PERDIDA && Math.max(nf[iVis], nt[iVis]) + 0.5 < p))) iVis++;
      // primero los haces largos, debajo
      for (let i = iVis; i < N; i++) {
        if (nt[i] - p > viaje) break;
        if (!nf[i] || est[i] === HECHA) continue;
        const d = can.notas[i].d, perdida = est[i] === PERDIDA;
        const cabeza = est[i] === SOST ? R : Math.min(R + 22, R - (nt[i] - p) * v), cola = Math.max(R0 - 4, R - (nf[i] - p) * v);
        if (cola >= cabeza - 0.5) continue;
        g.globalAlpha = alfa * (perdida ? 0.25 : est[i] === SOST ? 0.6 + 0.12 * Math.sin(p * 30) : 0.4);
        g.fillStyle = perdida ? C.gris : COL[d];
        sector(g, d, cola, cabeza, 0.17); g.fill();
        g.globalAlpha = alfa * (perdida ? 0.3 : 0.95);
        g.strokeStyle = perdida ? C.gris : COL[d]; g.lineWidth = 1.2;
        g.stroke();
      }
      for (let i = iVis; i < N; i++) {
        const q = nt[i] - p;
        if (q > viaje) break;
        const e = est[i], d = can.notas[i].d;
        if (e === HECHA || e === SOST) continue;
        const r = R - q * v;
        if (e === PERDIDA) {
          const a = 1 - (p - nt[i] - 0.1) / 0.4;
          if (a <= 0) continue;
          g.globalAlpha = alfa * 0.6 * Math.min(1, a); g.strokeStyle = C.gris; g.lineWidth = 3;
          g.beginPath(); g.arc(CX, CY, r, ANG[d] - W_ARCO, ANG[d] + W_ARCO); g.stroke();
          continue;
        }
        g.globalAlpha = alfa * Math.min(1, (r - R0 + 4) / 8);
        if (can.notas[i].doble && i + 1 < N && can.notas[i + 1].paso === can.notas[i].paso) { // lazo que une las dos de una diagonal
          const o = can.notas[i + 1].d, a0 = ANG[d], a1 = ANG[o], dif = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0));
          g.strokeStyle = C.blanco; g.lineWidth = 1.4;
          g.beginPath(); if (dif > 0) g.arc(CX, CY, r, a0 + W_ARCO, a1 - W_ARCO); else g.arc(CX, CY, r, a1 + W_ARCO, a0 - W_ARCO); g.stroke();
        }
        pintarPulso(g, d, r);
        if (nf[i] > 0) { g.fillStyle = C.blanco; g.fillRect(CX + DX[d] * (r - 5) - 1.5, CY + DY[d] * (r - 5) - 1.5, 3, 3); }
      }
      g.globalAlpha = 1;
    }

    function dibujarOndas(g) {
      for (const o of ondas) {
        if (o.t >= o.dur) continue;
        const u = o.t / o.dur, k = 1 - (1 - u) * (1 - u), r = o.r0 + (o.r1 - o.r0) * k;
        g.globalAlpha = (1 - u) * 0.9; g.strokeStyle = o.color; g.lineWidth = o.ancho * (1 - u * 0.5);
        g.beginPath();
        if (o.arco) g.arc(CX, CY, r, ANG[o.d] - 0.32 - u * 0.1, ANG[o.d] + 0.32 + u * 0.1); else g.arc(CX, CY, r, 0, TAU);
        g.stroke();
      }
      g.globalAlpha = 1;
    }

    /** 1 justo en cada negra y cae enseguida. */
    function latido() {
      const f = tr.pos / negra();
      return Math.exp(-(f - Math.floor(f)) * 4.5);
    }

    function dibujarEscena(g, t) {
      const p = tr.pos, colapso = fase === 'colapso', enResultado = fase === 'resultado';
      const lat = colapso ? 0 : enResultado ? 0.4 + 0.4 * Math.sin(t * 2) : latido();
      const vida = colapso ? Math.max(0, 1 - tFase / 0.7) : 1;
      const colorM = COLM[mult - 1];
      dibujarNebulosa(g, t, sel, CX, CY, 430, (0.55 + 0.45 * energia) * (colapso ? 0.4 + 0.6 * vida : 1));
      dibujarEstrellas(g, CX, CY, t, 1, 0.9);
      if (vida > 0) dibujarFaro(g, CX, CY, giro, 215, 0.12, (0.3 + 0.4 * energia) * vida, true);

      // cada negra es una onda finísima que llega al anillo justo a tiempo
      if (fase === 'cancion') {
        const n = negra(), v = (R - R0) / viaje;
        g.strokeStyle = colorM; g.lineWidth = 1;
        for (let par = 0; par < 2; par++) {
          g.globalAlpha = par ? 0.34 : 0.15;
          g.beginPath();
          for (let k = Math.ceil(p / n); k * n < p + viaje; k++) {
            if ((((k % 4) + 4) % 4 === 0 ? 1 : 0) !== par) continue;
            const r = R - (k * n - p) * v;
            g.moveTo(CX + r, CY); g.arc(CX, CY, r, 0, TAU);
          }
          g.stroke();
        }
        g.globalAlpha = 1;
      }

      const aAnillo = enResultado ? 0.35 : 0.35 + 0.65 * vida;
      for (let d = 0; d < 4; d++) {
        g.globalAlpha = aAnillo; poner(g, hazOff[d], CX, CY);
        if (brillo[d] > 0.02) { g.globalAlpha = brillo[d] * aAnillo; poner(g, hazOn[d], CX, CY); }
      }
      g.globalAlpha = colapso && Math.sin(t * 60) > 0 ? aAnillo * 0.5 : aAnillo;
      poner(g, anillo, CX, CY);
      g.globalAlpha = (0.2 + 0.55 * lat) * aAnillo; g.strokeStyle = colorM; g.lineWidth = 1.6;
      g.beginPath(); g.arc(CX, CY, R, 0, TAU); g.stroke();
      g.globalAlpha = 1;

      if (vida > 0 && !enResultado) dibujarNotas(g, p, vida);
      for (let d = 0; d < 4; d++) {
        const x = CX + DX[d] * R, y = CY + DY[d] * R;
        if (brillo[d] > 0.05) { g.globalAlpha = brillo[d] * 0.75; poner(g, recOn[d], x, y); }
        if (golpe[d] > 0.03) { g.globalAlpha = golpe[d]; poner(g, recGolpe[d], x, y); }
      }
      g.globalAlpha = 1;
      dibujarOndas(g);

      // el púlsar
      const inestable = estabVis < 35 && !enResultado ? limitar((35 - estabVis) / 30, 0, 1) * (0.65 + 0.35 * Math.sin(t * 13)) : 0;
      if (!colapso) dibujarPulsar(g, CX, CY, ESC0 + 0.24 * lat + 0.1 * destelloEst, inestable, giro, 0.55 + 0.35 * energia);
      else if (tFase < 0.75) {
        const u = tFase / 0.75, k = u < 0.25 ? 1 + u : 1.25 * (1 - (u - 0.25) / 0.75) + 0.05, r = sRoja[3].w / 2 * k;
        g.drawImage(sRoja[3].c, CX - r, CY - r, 2 * r, 2 * r);
      } else {
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.55 + 0.25 * Math.sin(t * 5);
        g.drawImage(api.halo(C.violeta, 9), CX - 9, CY - 9, 18, 18);
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      }
      // dentro de la estrella: la cuenta atrás o el multiplicador
      if (fase === 'cancion' && !enPausa) {
        const n = negra(), falta = p < 0 ? -p / n : p < tReanuda ? (tReanuda - p) / n : 0;
        if (falta > 0 && falta <= 3) tx(String(Math.ceil(falta)), CX, CY + 0.5, 24, '#2a1650', 'center', 1, 0, false, 'middle');
        else if (falta <= 0 && mult > 1) tx('×' + mult, CX, CY + 0.5, 18, '#2a1650', 'center', 1, 0, false, 'middle');
      }
      parts.dibujar(g);
      for (const o of textos) {
        if (o.t >= o.dur) continue;
        const u = o.t / o.dur;
        tx(o.s, o.x + o.vx * u, o.y + o.vy * u, o.tam, o.color, o.al, u < 0.55 ? 1 : (1 - u) / 0.45, 0, true);
      }
    }

    function dibujarHUD(g, t) {
      const progreso = fase === 'cancion' ? limitar(tr.pos / (can.pasos * tr.d16), 0, 1) : fase === 'resultado' ? 1 : limitar(tr.pos / (can.pasos * tr.d16), 0, 1);
      g.fillStyle = 'rgba(7,5,15,0.8)'; g.fillRect(0, 0, ancho, HUD);
      g.fillStyle = 'rgba(181,155,255,0.25)'; g.fillRect(0, HUD, ancho, 1);
      g.fillStyle = can.color; g.fillRect(0, HUD - 0.5, ancho * progreso, 2);
      tx(api.formato(puntosVis), 6, 0, 16, C.blanco);
      tx('RÉCORD ' + api.formato(Math.max(api.record, api.puntos)), ancho / 2, 0, 16, C.ambar, 'center');
      tx(factor > 1 ? 'VEL ×' + coma(factor, 2) : can.nivel.toUpperCase(), ancho - 6, 0, 16, C.lila, 'right');
      // estabilidad
      const bajo = estabVis < 30, golpeado = tGolpeBarra > 0 && Math.sin(t * 50) > 0;
      tx('ESTABILIDAD', 6, 16, 14, bajo && Math.sin(t * 9) > 0 ? C.rojo : C.gris);
      g.fillStyle = 'rgba(58,45,102,0.8)'; g.fillRect(73, 20, 80, 6);
      g.fillStyle = golpeado ? C.blanco : estabVis > 55 ? C.verde : estabVis > 30 ? C.ambar : C.rojo;
      g.fillRect(73, 20, Math.max(0, 80 * estabVis / 100), 6);
      g.strokeStyle = 'rgba(220,208,255,0.35)'; g.lineWidth = 1; g.strokeRect(72.5, 19.5, 81, 7);
      tx(can.nombre, ancho - 6, 16, 14, can.color, 'right');
      if (fase === 'resultado') return;
      // racha y multiplicador, en las esquinas que deja libres el anillo
      const cm = COLM[mult - 1];
      tx('RACHA', 7, 36, 12, C.gris);
      tx(String(combo), 7, 45, 26 + 5 * popCombo, combo ? cm : C.gris, 'left', combo ? 1 : 0.6, combo >= 30 ? 0.5 : 0);
      tx('×' + mult, ancho - 7, 36, 28 + 8 * popMult, cm, 'right', mult > 1 ? 1 : 0.6);
      const hechos = mult >= 4 ? 10 : combo % 10;
      g.fillStyle = 'rgba(143,132,184,0.35)';
      for (let k = hechos; k < 10; k++) g.fillRect(ancho - 66 + k * 6, 70, 4, 3);
      g.fillStyle = cm;
      for (let k = 0; k < hechos; k++) g.fillRect(ancho - 66 + k * 6, 70, 4, 3);
      if (aviso.t < aviso.dur) tx(aviso.txt, ancho - 7, 204, 14, aviso.color, 'right', Math.min(1, aviso.t / 0.1, (aviso.dur - aviso.t) / 0.35), 0, true);
    }

    function dibujarPresentacion(g) {
      const f = -tr.pos / negra();
      if (f < 2.9 || api.demo) return;
      const a = Math.min(1, (f - 2.9) / 0.5, (6.1 - f) / 0.25 + 0.15);
      g.fillStyle = `rgba(7,5,15,${0.82 * a})`; g.fillRect(0, 92, ancho, 70);
      g.fillStyle = rgba(can.color, 0.5 * a); g.fillRect(0, 92, ancho, 1); g.fillRect(0, 161, ancho, 1);
      tx(can.nombre, ancho / 2, 95, 28, can.color, 'center', a, 0.6);
      tx(Math.round(can.bpm * factor) + ' BPM · ' + can.nivel, ancho / 2, 123, 16, C.lila, 'center', a);
      tx(superadas ? can.lema : 'Pulsa la dirección cuando el pulso toque el anillo', ancho / 2, 142, 14, C.blanco, 'center', a * 0.9);
    }

    function dibujarElegir(g, t) {
      const c = CANCIONES[sel], lat = latido();
      dibujarNebulosa(g, t, sel, CX, 84, 460, 0.9);
      dibujarEstrellas(g, CX, 84, t, 1, 0.9);
      dibujarFaro(g, CX, 84, giro, 230, 0.12, 0.3);
      tx('ELIGE CANCIÓN', ancho / 2, 6, 22, C.lila, 'center', 1, 0.5);
      // las tres canciones giran como en un carrusel; la elegida, delante
      for (let vuelta_ = 0; vuelta_ < 2; vuelta_++) for (let i = 0; i < 3; i++) {
        const a = (i - selSuave) * TAU / 3, prof = Math.cos(a);
        if ((prof > 0.4) !== (vuelta_ === 1)) continue;
        const esc = 0.52 + 0.48 * (prof + 0.5) / 1.5, r = 42 * esc, x = CX + Math.sin(a) * 118, y = 84 + (1 - esc) * 10;
        g.globalAlpha = 0.4 + 0.6 * (prof + 0.5) / 1.5;
        g.drawImage(emblemas[i].c, x - r, y - r, 2 * r, 2 * r);
      }
      g.globalAlpha = 1;
      // la canción en miniatura: sus pulsos salen por los cuatro lados al ritmo de la previa
      const llega = Math.abs(selSuave - Math.round(selSuave)) < 0.08 ? 1 : 0.2, rm = 46;
      g.globalAlpha = (0.35 + 0.4 * lat) * llega; g.strokeStyle = c.color; g.lineWidth = 1.2;
      g.beginPath(); g.arc(CX, 84, rm, 0, TAU); g.stroke();
      const dur = (tr.b - tr.a) * tr.d16, ini = tr.a * tr.d16;
      if (dur > 0 && tr.can === c) {
        const p = ini + (((tr.pos - ini) % dur) + dur) % dur, k0 = c.primera[tr.a], k1 = c.primera[tr.b];
        for (let k = k0; k < k1; k++) {
          let q = tiempoDe(c.notas[k].paso) - p;
          if (q < -0.12) q += dur;
          if (q > 1.1) continue;
          const d = c.notas[k].d, r = q > 0 ? rm - q / 1.1 * 24 : rm, s = q > 0 ? 3 : 5 + q * 20;
          g.globalAlpha = llega * (q > 0 ? Math.min(1, (r - 22) / 8) : 1 + q / 0.12);
          g.fillStyle = COL[d];
          g.fillRect(CX + DX[d] * r - (d % 2 ? s / 2 : s * 1.3), 84 + DY[d] * r - (d % 2 ? s * 1.3 : s / 2), d % 2 ? s : s * 2.6, d % 2 ? s * 2.6 : s);
        }
      }
      g.globalAlpha = 0.6 + 0.4 * Math.sin(t * 5);
      tx('◀', 92, 74, 20, C.lila, 'center'); tx('▶', ancho - 92, 74, 20, C.lila, 'center');
      g.globalAlpha = 1;
      tx(c.nombre, ancho / 2, 134, 28, c.color, 'center', 1, 0.6);
      const seg = Math.round(c.segundos), info = `${c.bpm} BPM · ${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, '0')} · ${c.nivel}`;
      tx(info, ancho / 2 - 24, 163, 16, C.blanco, 'center');
      const xs = ancho / 2 - 24 + info.length * 3.2 + 14;
      for (let k = 0; k < 3; k++) { estrellita(g, xs + k * 13, 172, 5); g.fillStyle = k < c.estrellas ? C.ambar : 'rgba(143,132,184,0.35)'; g.fill(); }
      tx(c.lema, ancho / 2, 181, 14, C.lila, 'center', 0.9);
      const queda = Math.ceil(ESPERA - tFase);
      if (Math.sin(t * 6) > -0.4) tx(queda <= 9 ? `Empieza sola en ${queda}…` : '◀ ▶ elegir · A empezar', ancho / 2, 201, 16, C.verde, 'center');
    }

    function dibujarResultado(g, t) {
      const a = Math.min(1, tFase / 0.3), x0 = 36, y0 = 42, w = 248, h = 168;
      g.fillStyle = `rgba(13,8,28,${0.9 * a})`; g.fillRect(x0, y0, w, h);
      g.strokeStyle = rgba(can.color, 0.7 * a); g.lineWidth = 1; g.strokeRect(x0 + 0.5, y0 + 0.5, w - 1, h - 1);
      tx('¡Canción superada!', ancho / 2, y0 + 5, 22, can.color, 'center', a, 0.5);
      const f = k => limitar((tFase - 0.35 - k * 0.22) / 0.2, 0, 1), u = limitar((tFase - 0.35) / 0.9, 0, 1);
      tx('Precisión', x0 + 14, y0 + 34, 16, C.lila, 'left', f(0));
      tx(coma(res.precision * 100 * u, 1) + ' %', x0 + 152, y0 + 34, 16, C.blanco, 'right', f(0));
      tx('Racha máxima', x0 + 14, y0 + 51, 16, C.lila, 'left', f(1));
      tx(String(comboCancion), x0 + 152, y0 + 51, 16, C.blanco, 'right', f(1));
      for (let j = 0; j < 4; j++) {
        const der = j % 2, x = x0 + 14 + der * 84, y = y0 + 71 + (j >> 1) * 14;
        tx(JUICIOS[j].txt, x, y, 14, JUICIOS[j].color, 'left', f(2));
        tx(String(cuenta[j] + (j === 3 ? hazMal : 0)), x0 + (der ? 152 : 86), y, 14, C.blanco, 'right', f(2));
      }
      tx(res.sinFallos ? 'Extra · sin fallos' : 'Extra', x0 + 14, y0 + 105, 14, C.ambar, 'left', f(4));
      tx('+' + res.extra, x0 + 152, y0 + 105, 14, C.ambar, 'right', f(4));
      if (tFase > 1.3) {
        const k = limitar((tFase - 1.3) / 0.18, 0, 1), cx = x0 + 200;
        tx(res.nota.letra, cx, y0 + 38 - (1 - k) * 12, 72 + (1 - k) * 40, res.nota.color, 'center', k, 1);
        tx('NOTA', cx, y0 + 104, 14, C.gris, 'center', k);
      }
      g.fillStyle = `rgba(181,155,255,${0.25 * f(5)})`; g.fillRect(x0 + 12, y0 + 126, w - 24, 1);
      const s = CANCIONES[res.siguiente];
      tx('Ahora: ' + s.nombre + ' · ×' + coma(res.factor, 2), ancho / 2, y0 + 131, 16, s.color, 'center', f(5));
      if (tFase > 1.6 && Math.sin(t * 6) > -0.3) tx('A para seguir', ancho / 2, y0 + 149, 14, C.verde, 'center');
    }

    /* ============================================================ contrato con el núcleo */

    function reiniciar() {
      parar(0.05);
      enPausa = false;
      fase = 'elegir'; tFase = 0; tSel = 0;
      superadas = 0; factor = 1; estab = estabVis = EST_INICIAL; combo = 0; mult = 1; comboCancion = 0; puntosVis = 0;
      popCombo = popMult = destelloEst = tGolpeBarra = ahogo = 0; energia = 0.5; giro = 0;
      hazBien = hazMal = 0; tReanuda = -1e9; finEnviado = estallado = false; avisoHaz = avisoDiag = false; iVis = 0;
      cuenta.fill(0); est.fill(PEND);
      for (let d = 0; d < 4; d++) { sig[d] = 0; enHaz[d] = -1; brillo[d] = golpe[d] = 0; pil.hasta[d] = -9; }
      for (const o of textos) o.t = 9;
      for (const o of ondas) o.t = 9;
      aviso.t = 9; iTexto = iOnda = 0;
      parts.vaciar();
      sel = 0; selSuave = 0; can = CANCIONES[0];
      if (api.demo) { pil.quiere = [1, 2, 0][demos % 3]; demos++; }
      previa();
    }

    function animar(dt) {
      const k = Math.min(1, dt * 8);
      estabVis += (estab - estabVis) * k;
      if (Math.abs(estab - estabVis) < 0.05) estabVis = estab;
      const dif = api.puntos - puntosVis;
      puntosVis = Math.abs(dif) < 3 ? api.puntos : puntosVis + dif * Math.min(1, dt * 14);
      popCombo = Math.max(0, popCombo - dt * 7); popMult = Math.max(0, popMult - dt * 3);
      destelloEst = Math.max(0, destelloEst - dt * 5); tGolpeBarra = Math.max(0, tGolpeBarra - dt);
      for (let d = 0; d < 4; d++) {
        golpe[d] = Math.max(0, golpe[d] - dt * 6);
        if (!api.entrada[DIRS[d]]) brillo[d] = Math.max(0, brillo[d] - dt * 7);
      }
      for (const o of textos) o.t += dt;
      for (const o of ondas) o.t += dt;
      aviso.t += dt;
      giro = (giro + dt * TAU / (negra() * 8)) % TAU; // una vuelta cada dos compases
      parts.actualizar(dt);
      moverEstrellas(dt, fase === 'cancion' ? 16 + 26 * energia + 5 * mult : 16);
    }

    return {
      iniciar: reiniciar,

      actualizar(dt) {
        tFase += dt;
        animar(dt);
        const e = api.entrada;
        if (fase === 'elegir') {
          tSel += dt;
          const dir = (e.pulsa('right') || e.pulsa('down') ? 1 : 0) - (e.pulsa('left') || e.pulsa('up') ? 1 : 0);
          if (dir && tFase > 0.1) {
            sel = (sel + dir + 3) % 3; tFase = Math.min(tFase, 2);
            S.tono({ f: 560 + sel * 90, dur: 0.07, tipo: 'sine', vol: 0.05 });
            previa();
          }
          let dif = sel - selSuave; dif -= Math.round(dif / 3) * 3;
          selSuave += dif * Math.min(1, dt * 11);
          if (Math.abs(dif) < 0.005) selSuave = sel;
          if (!avanzar(dt)) previa();
          else if (!tr.audio && S.activo && !api.demo && tSel > 0.2) previa(); // el audio acaba de despertar
          programar();
          if ((e.pulsa('a') && tFase > 0.25) || tFase > ESPERA) {
            S.arpegio([67, 72, 76, 79], { paso: 0.06, dur: 0.14, tipo: 'sine', vol: 0.05 });
            onda(false, 0, 14, 170, CANCIONES[sel].color, 3, 0.8);
            empezarCancion(sel);
          }
        } else if (fase === 'cancion') tocar(dt);
        else if (fase === 'resultado') {
          tr.pos += dt;
          const n = Math.min(6, Math.floor((tFase - 0.35) / 0.22) + 1);
          if (n > filas) { filas = n; S.tono({ f: 520 + n * 60, dur: 0.05, tipo: 'sine', vol: 0.03 }); }
          if (!res.dado && tFase > 1.3) {
            res.dado = true; api.sumar(res.extra);
            OP_FIESTA.n = 40; parts.emitir(236, 100, OP_FIESTA); OP_FIESTA.n = 26;
            S.arpegio(res.nota.min >= 0.78 ? [72, 76, 79, 84, 88] : [67, 71, 74], { paso: 0.07, dur: 0.2, tipo: 'triangle', vol: 0.05 });
          }
          if (tFase > 9 || (tFase > 1.6 && e.pulsa('a'))) empezarCancion(res.siguiente);
        } else if (fase === 'colapso') {
          tr.pos += dt * Math.max(0, 1 - tFase / 0.6);
          if (tFase < 0.65 && az() < dt * 70) {
            const a = az() * TAU, r = az.entre(45, 95);
            OP_DENTRO.angulo = a + Math.PI; parts.emitir(CX + Math.cos(a) * r, CY + Math.sin(a) * r, OP_DENTRO);
          }
          if (!estallado && tFase >= 0.75) {
            estallado = true;
            parts.emitir(CX, CY, OP_BOOM);
            onda(false, 0, 4, 190, C.lila, 4, 0.8); onda(false, 0, 2, 120, C.rosa, 2.5, 0.65);
            api.temblor(4, 0.4); api.destello(C.lila, 0.22);
            S.ruido({ dur: 1, vol: 0.12, filtro: 1600, filtro2: 90 });
          }
          if (!finEnviado && tFase > 1.75) { finEnviado = true; api.fin(); }
        }
      },

      dibujar(g) {
        const t = api.t;
        if (fase === 'elegir') { dibujarElegir(g, t); return; }
        dibujarEscena(g, t);
        dibujarHUD(g, t);
        if (fase === 'cancion') dibujarPresentacion(g);
        else if (fase === 'resultado') { dibujarResultado(g, t); parts.dibujar(g); }
        else if (fase === 'colapso' && tFase > 0.9) tx('El púlsar se ha apagado', ancho / 2, 160, 18, C.lila, 'center', Math.min(1, (tFase - 0.9) / 0.3), 0, true);
      },

      piloto,

      fondo(g, t) {
        const x = 272, y = 62, dt = limitar(t - tFondo, 0, 0.05);
        tFondo = t;
        moverEstrellas(dt, 14);
        dibujarNebulosa(g, t, 0, x, y, 700, 0.8);
        dibujarEstrellas(g, x, y, t, 1.55, 0.9);
        dibujarFaro(g, x, y, t * 0.42, 330, 0.1, 0.5);
        g.strokeStyle = C.violeta; g.lineWidth = 1;
        for (let k = 0; k < 3; k++) { // frentes de onda que cruzan la pantalla
          const u = ((t / 4.2 + k / 3) % 1);
          g.globalAlpha = 0.32 * (1 - u) * Math.min(1, u * 8);
          g.beginPath(); g.arc(x, y, 14 + u * 250, 0, TAU); g.stroke();
        }
        g.globalAlpha = 1;
        const f = (t * 1.1) % 1;
        dibujarPulsar(g, x, y, ESC0 + 0.26 * Math.exp(-f * 4), 0, t * 0.42, 0.8);
      },

      pausar() { enPausa = true; if (fase === 'cancion') tReanuda = Math.max(tr.pos, tReanuda); parar(0.05); },
      reanudar() {
        enPausa = false;
        if (fase === 'cancion') { tr.pos = Math.max(tr.pos, tReanuda); reentrar(); }
        else if (fase === 'elegir') previa();
      },
      terminar() { parar(0.15); },
      destruir() { parar(0.02); },

      // ayudas para las pruebas
      _pruebas: {
        CANCIONES, crearSinte, tocarPaso, pil, tr,
        get estado() { return { fase, tFase, sel, estab, combo, mult, superadas, factor, cuenta: cuenta.slice(), hazBien, hazMal, pos: tr.pos, audio: tr.audio, activas: tr.si ? tr.si.activas : 0, reinicios: tr.reinicios, particulas: parts.cuantas, iVis }; },
        ir(p) { const N = can.notas.length; for (let k = 0; k < N; k++) if (nt[k] < p && est[k] === PEND) { est[k] = HECHA; sig[can.notas[k].d]++; cuenta[0]++; } tReanuda = -1e9; arrancar(can, factor, p, 1); },
        cantar(i, desdeCompas) { empezarCancion(i); if (desdeCompas) this.ir((desdeCompas * 16 - 4) * tr.d16); },
        poner(v) { estab = v; },
      },
    };
  },
};
