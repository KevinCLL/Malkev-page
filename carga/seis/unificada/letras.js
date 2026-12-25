// Las letras del ordenador se piden en otro hilo y antes que los sombreadores.
//
// La primera vez que se pinta con una letra del sistema (Georgia, Consolas…) o con un signo que no está en las nuestras (★, ₂, japonés), Chrome
// se la pide a otro proceso y la página espera parada a que conteste. En Windows, con todos los núcleos compilando sombreadores, contestaba
// en 0,5 a 2,5 s cada vez. Lo que se pide una vez queda para toda la página, así que se piden aquí, nada más abrirla.
//
// Son las que usan los módulos al montarse. Si falta alguna no se rompe nada: solo espera como antes. Qué letra, con qué grueso y qué signos: cada
// grueso es otra pregunta. Cuáles son, y cuándo, lo enseña una traza de Chrome con la categoría `fonts`.
//
// Contesta un solo proceso y de una en una, así que lo que la página pida mientras tanto se pone detrás. Por eso va primero lo que las salas piden antes,
// y nada que no haga falta: en un ordenador recién encendido cada letra son de 20 a 800 ms, que es leerla del disco.
const SISTEMA = 'system-ui, sans-serif', LATINO = 'Aa09ÁÉÍÓÚÑáéíóúñü·°—’…';
const LIBROS = 'Georgia, "Times New Roman", "Noto Serif", serif', MANGA = '"Noto Sans JP", "Hiragino Sans", "Yu Gothic", Meiryo, "Malgun Gothic", "Noto Sans CJK JP", sans-serif', MAQUINA = 'ui-monospace, Consolas, monospace';
const NOMBRES = [
  ['400 600', LIBROS], ['700', MANGA], ['700', 'Meiryo, sans-serif'], ['700', '"Malgun Gothic", sans-serif'], ['600 700', 'sans-serif'],
  // cuando un signo no está en ninguna de las que se piden, Chrome prueba con estas dos y con el mismo grueso
  ['500 600 400 700', '"Times New Roman", serif'], ['500 600 400 700', '"Segoe UI Symbol", sans-serif'],
  ['300 400 500 600 700 800 900', `"Segoe UI", ${SISTEMA}`], ['400 500 600 700', MAQUINA], ['400 600', '"DejaVu Sans Mono", monospace'], ['400 600', '"Cascadia Mono", Menlo, "DejaVu Sans Mono", monospace'],
  ['400 600', '"DejaVu Sans", sans-serif'], ['400', MANGA], ['400', 'Meiryo, sans-serif'], ['400', '"Malgun Gothic", sans-serif'], ['700', LIBROS],
  ['italic 300 400', `"Segoe UI", ${SISTEMA}`], ['italic 400', 'Georgia, serif'], ['600 700', '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive'],
  ['300 400 500 800 900', 'sans-serif'], ['italic 400 600', 'sans-serif'], ['300 400 500 600 700 800', 'monospace'], ['italic 400 600', 'monospace'],
  // las nuestras vienen de la web, pero `document.fonts.check` le pregunta antes al ordenador si él tiene una que se llame igual
  ['400 500 600 700 800 900', 'Orbitron, sans-serif'], ['300 400 500 600 700 800', '"Exo 2", sans-serif'], ['italic 300 400', '"Exo 2", sans-serif'], ['400 500 600 700', '"JetBrains Mono", sans-serif'],
  ...['VT323', 'Jura', 'Inter', '"IBM Plex Mono"'].map(f => ['400', `${f}, sans-serif`]), ['600 700', '"Caveat del camarote", sans-serif'],
];
const SIGNOS = [
  ['700', MANGA, 'マンガ만화漫画'], ['600', LIBROS, 'Ω'], ['500', MAQUINA, '✦'], ['400', MAQUINA, '★−₂'], ['600', MAQUINA, '−✦'],
  ['400 600', `"Segoe UI", ${SISTEMA}`, '★✦✕◆▲▼◀▶−→↗₂Ω'], ['400 600', MAQUINA, '◆▲▼◀▶→↗✕'], ['700', MANGA, 'ゴドボラルンー世紀少年'],
];

function pedir(nombres, signos, latino) {
  const g = new OffscreenCanvas(8, 8).getContext('2d', { willReadFrequently: true }), t = performance.now();
  for (const [pesos, familias, texto = latino] of [...nombres, ...signos]) {
    const [, italica, lista] = pesos.match(/^(italic )?(.*)$/);
    for (const peso of lista.split(' ')) { g.font = `${italica || ''}${peso} 20px ${familias}`; g.measureText(texto); }
  }
  return performance.now() - t;
}

// Un hilo abierto desde un Blob llegó a costar 5,2 s con la página parada en Windows; desde una dirección `data:`, 2 ms. Si la página no la admite, el Blob.
const DIRECCIONES = [c => 'data:text/javascript,' + encodeURIComponent(c), c => URL.createObjectURL(new Blob([c], { type: 'text/javascript' }))];

// Y las nuestras, que vienen de la web. Las salas se montan de una en una y cada una esperaba a la suya hasta 2,5 s; pedidas a mitad de la carga, con
// el procesador compilando sombreadores, se agotaba esa espera varias veces seguidas. Pedidas todas al abrir la página, ya están cuando hacen falta.
const NUESTRAS = ['500 20px Orbitron', '700 20px Orbitron', ...[300, 400, 600].map(p => `${p} 20px "Exo 2"`), ...[400, 500, 600].map(p => `${p} 20px "JetBrains Mono"`), '20px VT323'];

/** Pide todas las letras en otro hilo; se cumple con los ms que ha tardado, o con null si no se puede. */
export function pedirLetras() {
  for (const f of NUESTRAS) document.fonts?.load(f).catch(() => {});
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return Promise.resolve(null);
  const codigo = `postMessage((${pedir})(${[NOMBRES, SIGNOS, LATINO].map(x => JSON.stringify(x))}))`, quedan = [...DIRECCIONES];
  return new Promise(listo => {
    const abrir = () => {
      const url = quedan.shift()?.(codigo); if (!url) return listo(null);
      try {
        const hilo = new Worker(url); if (url.startsWith('blob:')) URL.revokeObjectURL(url);
        hilo.onmessage = e => { hilo.terminate(); listo(e.data); };
        hilo.onerror = e => { e.preventDefault?.(); hilo.terminate(); abrir(); };
      } catch { abrir(); }
    };
    abrir();
  });
}
