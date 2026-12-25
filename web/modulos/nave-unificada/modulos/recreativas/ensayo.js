//# allFunctionsCalledOnLoad
/**
 * Ensayo de las pantallas: las clases de dibujo que usan los seis juegos, pintadas una vez y sin que se vean.
 *
 * La primera vez que la tarjeta gráfica pinta una clase de dibujo en un lienzo (un círculo, una imagen girada, un texto), Chrome prepara
 * un programa suyo, y mientras tanto no enseña fotogramas. Entre los seis juegos son unos cuarenta. Si cada máquina estrena los suyos con
 * alguien delante, la imagen da un tirón; pintados aquí de una vez, Chrome los prepara a la par, y quien aloja la sala elige cuándo: la
 * nave, al final de su carga. Los guarda en el disco, así que basta con hacerlo en la primera visita.
 *
 * Hay otra tanda, `ensayarMitades()`. Si a Chrome le llega un panel de la página con una pantalla a medio dibujar (un aviso que aparece en
 * plena partida), la deja en dos mitades, y para la segunda, que ya no empieza tapándolo todo, usa programas aparte. Pasa pocas veces y puede
 * tocarle a cualquier trazo, así que son casi otros tantos: van solo cuando nadie espera.
 *
 * Al cambiar un juego, `pruebas/programas.mjs` dice si pide alguno que falta aquí.
 */

const W = 640, H = 480, TAU = Math.PI * 2;   // el tamaño de las pantallas
const LISO = '#b59bff', VELO = 'rgba(181,155,255,.5)';
const lienzo = (w, h, op) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', op)]; };

/** Un lienzo con las clases de dibujo de un fotograma entero o, con `mitad`, las que solo salen si Chrome lo parte. */
function pintar(conTrazos, mitad = false) {
  const [sello, s] = lienzo(32, 32, { willReadFrequently: true }), [tapa, o] = lienzo(32, 32, { alpha: false, willReadFrequently: false });
  s.fillStyle = VELO; s.fillRect(4, 4, 24, 24); o.fillStyle = '#1d1539'; o.fillRect(0, 0, 32, 32);
  const [c, g] = lienzo(W, H, { willReadFrequently: false });
  if (!mitad) { g.fillStyle = '#07050f'; g.fillRect(0, 0, W, H); }   // como empieza cada pantalla: tapándolo todo

  const modo = (m, alfa, pinta) => { g.globalCompositeOperation = m; g.globalAlpha = alfa; pinta(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; };
  const recta = () => g.drawImage(sello, 40, 40), girada = () => { g.save(); g.translate(120, 60); g.rotate(.3); g.drawImage(sello, 0, 0); g.restore(); };
  const circulo = () => { g.beginPath(); g.arc(100, 100, 12, 0, TAU); g.fill(); }, cuadro = () => g.fillRect(200, 40, 30, 30);
  const degradado = d => { d.addColorStop(0, LISO); d.addColorStop(1, 'rgba(181,155,255,0)'); return d; };
  /** Un polígono; con `hueco`, una estrella. */
  const poligono = (n, hueco = 1) => { g.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * TAU, r = 60 * (i % 2 ? hueco : 1); g.lineTo(300 + Math.cos(a) * r, 200 + Math.sin(a) * r); } g.closePath(); g.fill(); };

  g.fillStyle = VELO; cuadro(); circulo();
  g.font = '32px VT323, monospace'; g.fillText('MALKEVNIA', 40, 200);
  for (const imagen of [recta, girada]) { imagen(); modo('lighter', .5, imagen); }
  if (conTrazos || mitad) {   // en un fotograma entero, esto siempre va acompañado de algún trazado; en una mitad, no
    for (const imagen of [recta, girada]) { modo('source-over', .5, imagen); modo('lighter', 1, imagen); }
    g.drawImage(tapa, 80, 40);
    for (const pinta of [circulo, cuadro]) modo('lighter', 1, pinta);
    g.lineWidth = 3; g.strokeStyle = VELO; g.beginPath(); g.arc(200, 300, 30, .3, 2.6); g.stroke();
  }
  if (!conTrazos) {
    modo('source-over', .5, recta); modo('source-atop', 1, recta); modo('destination-out', 1, cuadro);
    g.fillStyle = degradado(g.createLinearGradient(0, 0, 0, 100)); g.fillRect(0, 0, 100, 100);
    g.fillStyle = degradado(g.createRadialGradient(100, 100, 0, 100, 100, 60)); const mancha = () => g.fillRect(40, 40, 120, 120);
    mancha(); modo('lighter', 1, mancha);   // la primera es el fondo de una pantalla cuyo juego aún no se ha creado
    return c;
  }
  modo('lighter', 1, () => poligono(5));
  for (const color of [VELO, LISO]) {
    g.fillStyle = g.strokeStyle = color; cuadro(); poligono(5); poligono(9, .5);
    g.beginPath(); g.moveTo(10, 300); g.lineTo(80, 350); g.lineTo(120, 310); g.stroke();
  }
  // una figura grande y con muchas curvas va por otro camino
  g.beginPath(); g.moveTo(20, 300); for (let i = 0; i < 60; i++) g.quadraticCurveTo(20 + i * 10, i % 2 ? 60 : 100, 30 + i * 10, 80 + (i % 3) * 20); g.lineTo(620, 440); g.lineTo(20, 440); g.closePath(); g.fill();
  g.save(); g.beginPath(); g.arc(450, 200, 60, 0, TAU); g.clip(); g.fillRect(400, 150, 100, 100); g.restore();
  g.fillStyle = degradado(g.createLinearGradient(0, 0, 0, 100)); g.fillRect(0, 0, 100, 100);
  g.fillStyle = degradado(g.createRadialGradient(300, 200, 4, 300, 200, 60)); modo('source-over', .5, () => poligono(9, .5));
  return c;
}

/**
 * Devuelve los lienzos ya pintados. Chrome no los dibuja hasta que alguien los usa: hay que ponerlos en la página, aunque sea en dos
 * píxeles casi transparentes, o subirlos como textura. Cuando ese fotograma sale por pantalla, los programas ya están.
 * Son dos porque, si en un fotograma hay algún trazado, Chrome suaviza el lienzo entero y todos sus programas son otros.
 */
export const ensayar = () => [pintar(false), pintar(true)];

/** Lo mismo para una pantalla partida por la mitad. Va detrás de `ensayar()`, sin prisa: a quien no le toque no lo echa de menos. */
export const ensayarMitades = () => [pintar(false, true), pintar(true, true)];
