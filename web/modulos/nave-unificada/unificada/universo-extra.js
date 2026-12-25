// Añadidos al viaje por el universo (universo-3d) sin tocar su código:
// - emite `planet` al llegar a un planeta y `jump` al saltar entre dos (con sus eventos propios si la versión
//   del universo los trae, `u.on('planet' | 'jump')`; si no, mirando su ficha);
// - pone en la ficha del planeta el botón «Descender a …» que lleva a su museo (planetas-hobby).

const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/^el\s+/, '').trim();
const ID_POR_NOMBRE = { thalassa: 'thalassa', verdalia: 'verdalia', 'brasa menor': 'brasa', brasa: 'brasa', gelida: 'gelida', opalia: 'opalia', izaro: 'izaro', abismo: 'abismo' };

const CSS = `.mk-descender{margin-top:14px;justify-self:start;font:700 12px var(--f-display,sans-serif);letter-spacing:.12em;text-transform:uppercase;color:var(--void,#07050f);background:var(--accent,#b59bff);border:0;border-radius:999px;padding:11px 18px;cursor:pointer;box-shadow:0 0 20px rgba(181,155,255,.45);pointer-events:auto}
.mk-descender:focus-visible{outline:2px solid var(--glow,#7fd6ff);outline-offset:3px}
.mk-descender small{display:block;font:500 10px var(--f-mono,monospace);letter-spacing:.06em;text-transform:none;opacity:.8;margin-top:2px}`;

export function vigilarUniverso({ bus, planetas, descender }) {
  if (!document.querySelector('style[data-mk="uni"]')) { const st = document.createElement('style'); st.dataset.mk = 'uni'; st.textContent = CSS; document.head.appendChild(st); }
  let obsCuerpo = null, obsCard = null, actual = null, nativo = false, quitar = [];

  const enganchar = root => {
    const card = root.querySelector('[data-k="card"]'), nombre = root.querySelector('[data-k="nombre"]'), tipo = root.querySelector('[data-k="tipo"]');
    if (!card || !nombre) return;
    const btn = document.createElement('button'); btn.className = 'mk-descender'; btn.type = 'button'; btn.hidden = true;
    card.appendChild(btn);
    const leer = () => {
      const visible = !card.classList.contains('uv-hide');
      const id = ID_POR_NOMBRE[norm(nombre.textContent)] || null;
      if (!visible || !id) return;
      if (id !== actual) {
        if (actual && !nativo) bus.emit('jump', { from: actual, to: id });
        actual = id;
        if (!nativo) bus.emit('planet', { id, name: nombre.textContent, type: tipo?.textContent || '', system: 'malkevnia' });
      }
      const p = planetas.deUniverso(id);
      btn.hidden = !p || !descender;
      if (p) { btn.innerHTML = ''; btn.append(`${norm(p.nombre) === norm(nombre.textContent) ? 'Descender' : 'Viajar'} a ${p.nombre}`); const s = document.createElement('small'); s.textContent = `Museo · ${p.hobby}`; btn.appendChild(s); btn.onclick = () => descender(p.museo); }
    };
    obsCard = new MutationObserver(leer);
    obsCard.observe(card, { attributes: true, attributeFilter: ['class'] });
    obsCard.observe(nombre, { childList: true, characterData: true, subtree: true });
    leer();
  };

  bus.on('modeready', d => {
    const u = d?.mode === 'universo' ? d.instancia : null;
    if (typeof u?.on !== 'function') return;
    // si la nave ya reenvía los eventos del universo al bus, no se duplican
    if (u.reenviado) { nativo = true; return; }
    try {
      quitar.push(u.on('jump', e => bus.emit('jump', { from: e?.from ?? null, to: e?.to ?? null })));
      quitar.push(u.on('planet', e => bus.emit('planet', { id: e?.id, name: e?.name || e?.id, type: e?.type || '', system: e?.system || 'malkevnia' })));
      nativo = true;
    } catch (e) { console.warn('eventos del universo', e); }
  });

  bus.on('mode', d => {
    if (d?.mode !== 'universo') { quitar.forEach(f => { try { f?.(); } catch { /* ya no está */ } }); quitar = []; nativo = false; }
    if (d?.mode !== 'universo') { obsCuerpo?.disconnect(); obsCard?.disconnect(); obsCuerpo = obsCard = null; actual = null; return; }
    const buscar = () => { const r = document.querySelector('#uniWrap .uv-root'); if (r) { obsCuerpo?.disconnect(); enganchar(r); return true; } return false; };
    if (!buscar()) { obsCuerpo = new MutationObserver(() => buscar()); obsCuerpo.observe(document.body, { childList: true, subtree: true }); }
  });
}
