// Una partida con las trece hechas y la entrada ya encontrada, como quien va a volver al cuarto. Para --antes, con trece.cjs.
try {
  performance.setResourceTimingBufferSize(9000);
  const ids = ['farolillo', 'paciencia', 'marea', 'cometa', 'polilla', 'lirio', 'errante', 'duermevela', 'nana', 'grulla', 'linterna', 'vigia', 'sextante'];
  if (!localStorage.getItem('malkevnia.historia.v1')) {
    localStorage.setItem('malkevnia.historia.v1', JSON.stringify({ v: 1, empezada: true, prologo: 2, caps: Object.fromEntries(ids.map(i => [i, { fin: true, vuelta: 1 }])), pliegues: ids, recuerdos: ids, cuarto: { hechos: {}, sitio: {}, estado: { d: 0.5, tres: 1, cuatro: 1 } }, vistos: {}, actual: null, titulo: null, final: false, t: 1 }));
    localStorage.setItem('malkevnia.historia.panel', JSON.stringify({ dentro: 1, oido: 1 }));
  }
} catch {}
