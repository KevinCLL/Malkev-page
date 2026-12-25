/**
 * Los módulos sueltos (/planetas, /museos) llevan en su dirección el mundo que enseñan (#duna, #thalassa). La de la web se
 * la pasa al abrir y luego la copia: si se recarga o se comparte /planetas#duna, se vuelve a ese mundo.
 */
const suelto = () => document.querySelector<HTMLIFrameElement>('iframe.suelto');

addEventListener('hashchange', () => {
  const w = suelto()?.contentWindow;
  if (w) w.location.hash = location.hash;
});

document.addEventListener('astro:page-load', () => {
  const s = suelto();
  if (!s) return;
  const copiar = () => {
    if (!s.isConnected) return;
    const { hash } = s.contentWindow!.location;
    if (hash !== location.hash) history.replaceState(history.state, '', hash || location.pathname);
  };
  const escuchar = () => {
    copiar();
    const w = s.contentWindow!;
    w.addEventListener('hashchange', copiar);
    const { replaceState } = w.history; // no da hashchange, y el aviso de `navigation` falta en Safari
    w.history.replaceState = function (...a) { replaceState.apply(this, a); copiar(); };
  };
  s.addEventListener('load', escuchar);
  const d = s.contentDocument;
  if (d?.readyState === 'complete' && d.URL !== 'about:blank') escuchar(); // ya había cargado
  s.focus(); // llegando desde otra página, autofocus no cuenta
});
