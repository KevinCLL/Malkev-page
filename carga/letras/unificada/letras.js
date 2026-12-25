// Las letras del ordenador se piden en otro hilo y antes que los sombreadores.
//
// La primera vez que se pinta con una letra del sistema (Georgia, Consolas…) o con un signo que no está en las nuestras (★, ₂, japonés), Chrome
// se la pide a otro proceso y la página espera parada a que conteste. En Windows, con todos los núcleos compilando sombreadores, contestaba
// en 0,5 a 2,5 s cada vez. Lo que se pide una vez queda para toda la página, así que se piden aquí, nada más abrirla.
//
// Son las que usan los módulos al montarse. Si falta alguna no se rompe nada: solo espera como antes.
// Las nuestras también van, y con todos sus gruesos: vienen de la web, pero `document.fonts.check` le pregunta antes al ordenador si él tiene una que se
// llame igual, y para él cada grueso es otra pregunta.
const SISTEMA = 'system-ui, sans-serif', LATINO = 'Aa09ÁÉÍÓÚÑáéíóúñü·°—’…', SIGNOS = '★✦✕◆▲▼◀▶−→↗₂Ωマンガゴドボラルンー世紀少年漫画만화';
const LETRAS = [
  ['400 600 700', 'Georgia, "Times New Roman", "Noto Serif", serif', SIGNOS], ['400 700', 'sans-serif', SIGNOS],
  ['700 400', '"Noto Sans JP", "Hiragino Sans", "Yu Gothic", Meiryo, "Malgun Gothic", "Noto Sans CJK JP", sans-serif', SIGNOS], ['700 400', 'Meiryo, sans-serif', ''], ['700 400', '"Malgun Gothic", sans-serif', ''],
  ['600 400 700', '"Times New Roman", serif', ''], ['400 600 700', '"Segoe UI Symbol", sans-serif', ''],
  ['300 400 500 600 700 800 900', `"Segoe UI", ${SISTEMA}`, SIGNOS], ['400 500 600 700', 'ui-monospace, Consolas, monospace', SIGNOS],
  ['400 600', '"DejaVu Sans Mono", monospace', SIGNOS], ['400 600', '"Cascadia Mono", Menlo, "DejaVu Sans Mono", monospace', SIGNOS], ['400 600', '"DejaVu Sans", sans-serif', ''],
  ['italic 300 400', `"Segoe UI", ${SISTEMA}`, ''], ['italic 400', 'Georgia, serif', ''], ['600 700', '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive', ''],
  ['300 500 600 800 900', 'sans-serif', ''], ['italic 400 600', 'sans-serif', ''], ['300 400 500 600 700 800', 'monospace', ''], ['italic 400 600', 'monospace', ''],
  ...['Orbitron', '"Exo 2"', '"JetBrains Mono"', 'VT323', 'Jura', 'Inter', '"IBM Plex Mono"'].map(f => ['400', `${f}, sans-serif`, SIGNOS]),
  ['500 600 700 800 900', 'Orbitron, sans-serif', ''], ['300 500 600 700 800', '"Exo 2", sans-serif', ''], ['italic 300 400', '"Exo 2", sans-serif', ''], ['500 600 700', '"JetBrains Mono", sans-serif', ''],
  ['600 700', '"Caveat del camarote", sans-serif', ''],
];

// Primero el nombre de cada letra, en el orden en que las piden las salas, y después los signos: para cada uno que no traiga la nuestra, Windows repasa
// varias letras suyas, y en un ordenador recién encendido son de 30 a 190 ms cada vez. Lo que la página pida mientras tanto se pone detrás en la misma cola.
function pedir(letras, latino) {
  const g = new OffscreenCanvas(8, 8).getContext('2d', { willReadFrequently: true }), t = performance.now();
  for (const conSignos of [false, true]) for (const [pesos, familias, signos] of letras) {
    if (conSignos && !signos) continue;
    const [, italica, lista] = pesos.match(/^(italic )?(.*)$/);
    for (const peso of lista.split(' ')) { g.font = `${italica || ''}${peso} 20px ${familias}`; g.measureText(conSignos ? signos : latino); }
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
  const codigo = `postMessage((${pedir})(${JSON.stringify(LETRAS)},${JSON.stringify(LATINO)}))`, quedan = [...DIRECCIONES];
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
