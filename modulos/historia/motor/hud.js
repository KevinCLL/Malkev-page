// hud.js · Lo que se lee encima del sitio: qué se puede usar, quién habla, qué pone en un papel, por dónde va la historia y la pausa.
// Mismo estilo que la nave: paneles densos sin cristal, filetes opacos y las tres letras de la casa. Todo cuelga de una caja con pointer-events: none; solo los botones lo recuperan.
const CSS = `
.hs{--hs-panel:rgba(18,12,36,.9);--hs-linea:var(--line,#46386f);--hs-t:var(--text,#e9e2ff);--hs-s:var(--muted,#a99cd6);--hs-a:var(--accent,#b59bff);--hs-g:var(--glow,#7fd6ff);--fd:var(--f-display,"Orbitron","Exo 2",system-ui,sans-serif);--fb:var(--f-body,"Exo 2",system-ui,sans-serif);--fm:var(--f-mono,"JetBrains Mono",ui-monospace,monospace);
 position:absolute;inset:0;overflow:hidden;pointer-events:none;color:var(--hs-t);font:400 16px/1.5 var(--fb);-webkit-font-smoothing:antialiased;user-select:none;-webkit-user-select:none;z-index:2}
:where(.hs) *{box-sizing:border-box}.hs [hidden]{display:none!important}
:where(.hs) button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;pointer-events:auto;touch-action:manipulation}
.hs button:focus-visible{outline:2px solid var(--hs-g);outline-offset:3px}
.hs-mira{position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px;border-radius:50%;background:#efe9ff;opacity:.5;transition:opacity .2s,transform .2s}
.hs-mira.on{opacity:.95;transform:scale(1.7)}
.hs-aro{position:absolute;left:50%;top:50%;width:44px;height:44px;margin:-22px;opacity:0;transition:opacity .15s}.hs-aro.on{opacity:1}
.hs-accion{position:absolute;left:50%;top:calc(50% + 46px);transform:translateX(-50%);display:flex;align-items:center;gap:10px;max-width:calc(100vw - 32px);padding:8px 14px 8px 9px;border:1px solid var(--hs-a);border-radius:999px;background:var(--hs-panel);font:600 14px/1.25 var(--fm);letter-spacing:.02em;white-space:nowrap}
.hs kbd{display:inline-grid;place-items:center;min-width:24px;height:24px;padding:0 6px;border:1px solid var(--hs-linea);border-radius:6px;background:#241a42;color:var(--hs-g);font:600 12px/1 var(--fm)}
.hs-tactil .hs-accion{top:auto;bottom:calc(150px + env(safe-area-inset-bottom,0px));padding:12px 18px}.hs-tactil .hs-accion kbd{display:none}
.hs-rumbo{position:absolute;left:calc(18px + env(safe-area-inset-left,0px));top:calc(16px + env(safe-area-inset-top,0px));max-width:min(340px,calc(100vw - 110px));padding:9px 14px 10px;border:1px solid var(--hs-linea);border-left:3px solid var(--hs-c,var(--hs-a));border-radius:4px 12px 12px 4px;background:var(--hs-panel)}
.hs-rumbo b{display:block;font:600 11px/1.3 var(--fm);letter-spacing:.06em;color:var(--hs-c,var(--hs-a))}.hs-rumbo span{display:block;margin-top:2px;font-size:15px;line-height:1.35;text-wrap:pretty}
.hs-rumbo.nuevo{animation:hs-late 1.6s ease-out}@keyframes hs-late{0%{transform:translateX(-10px);opacity:0}25%{transform:none;opacity:1}}
.hs-lugar{position:absolute;left:0;right:0;top:22%;text-align:center;opacity:0;transition:opacity .9s;text-shadow:0 1px 14px rgba(5,3,14,.85)}.hs-lugar.on{opacity:1}
.hs-lugar b{display:block;font:500 clamp(22px,3.4vw,38px)/1.15 var(--fd);letter-spacing:.02em;text-wrap:balance;padding:0 20px}.hs-lugar span{display:block;margin-top:8px;color:#d3c8f5;font-size:16px}
.hs-avisos{position:absolute;right:calc(18px + env(safe-area-inset-right,0px));top:calc(70px + env(safe-area-inset-top,0px));display:grid;justify-items:end;gap:8px;max-width:min(340px,calc(100vw - 36px))}
.hs-aviso{padding:9px 14px;border:1px solid var(--hs-linea);border-radius:12px;background:var(--hs-panel);font-size:14.5px;line-height:1.35;opacity:0;transform:translateX(14px);transition:opacity .35s,transform .35s;text-wrap:pretty}.hs-aviso.on{opacity:1;transform:none}.hs-aviso b{display:block;font:600 11px/1.4 var(--fm);color:var(--hs-g)}
.hs-dice{position:absolute;left:50%;bottom:calc(34px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);width:min(660px,calc(100vw - 28px));padding:13px 18px 14px;border:1px solid var(--hs-linea);border-radius:14px;background:var(--hs-panel);pointer-events:auto;cursor:pointer}
.hs-dice b{display:flex;align-items:center;gap:8px;font:600 13px/1.3 var(--fd);letter-spacing:.03em;color:var(--hs-c,var(--hs-a))}.hs-dice b i{font:500 11px/1 var(--fm);color:var(--hs-s)}
.hs-dice p{margin:5px 0 0;min-height:1.5em;font-size:17px;line-height:1.5;text-wrap:pretty}.hs-dice p .f{opacity:0}
.hs-dice .sig{position:absolute;right:14px;top:12px;display:flex;align-items:center;gap:7px;font:500 11.5px/1 var(--fm);color:var(--hs-s)}
.hs-dice.radio{width:min(560px,calc(100vw - 28px));padding:10px 16px 11px;pointer-events:none;border-style:solid}.hs-dice.radio p{font-size:16px}
.hs.con-ficha .hs-dice{bottom:auto;top:calc(20px + env(safe-area-inset-top,0px))}
.hs-hablando .hs-dedos{opacity:0!important;pointer-events:none!important;transition:opacity .2s}
.hs-tactil .hs-dice{bottom:calc(18px + env(safe-area-inset-bottom,0px))}.hs-tactil .hs-dice.radio{bottom:auto;top:calc(92px + env(safe-area-inset-top,0px))}
.hs-op{display:grid;gap:7px;margin-top:11px}.hs-op button{display:flex;align-items:center;gap:11px;width:100%;min-height:42px;padding:8px 13px;border:1px solid var(--hs-linea);border-radius:10px;background:#1c1436;text-align:left;font-size:16px;line-height:1.3}
.hs-op button.on,.hs-op button:hover{border-color:var(--hs-a);background:#2c2050}.hs-op button.visto{color:var(--hs-s)}
.hs-velo{position:absolute;inset:0;background:rgba(7,5,15,.62);pointer-events:auto;display:grid;place-items:center;padding:20px;overflow:auto}
.hs-papel{position:relative;width:min(560px,100%);padding:30px 34px 26px;background:#efe6d2;color:#2f2347;border-radius:3px 3px 14px 3px;box-shadow:0 24px 60px rgba(4,2,12,.7);transform:rotate(-.5deg)}
.hs-papel h3{margin:0 0 12px;font:600 19px/1.25 var(--fb);color:#5b3fa0;text-wrap:balance}.hs-papel p{margin:0 0 10px;font-size:18px;line-height:1.55;font-style:italic;white-space:pre-line;text-wrap:pretty}.hs-papel em{display:block;text-align:right;font-size:16px;color:#6f6a7d}
.hs-papel.con-dibujo{width:auto;max-width:min(560px,100%);padding:16px 16px 18px;text-align:center}.hs-papel canvas{display:block;margin:0 auto 14px;max-width:100%;max-height:min(58vh,520px);object-fit:contain}
.hs-papel .hs-b{margin-top:14px;color:#f7f2ff;background:#5b3fa0;border-color:#5b3fa0}.hs-papel .hs-b kbd{background:#432c7c;border-color:#7d62c4;color:#efe6d2}
.hs-ficha{position:absolute;left:50%;bottom:calc(34px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);width:min(520px,calc(100vw - 28px));padding:14px 18px;border:1px solid var(--hs-linea);border-radius:14px;background:var(--hs-panel);text-align:center;pointer-events:auto}
.hs-ficha h3{margin:0;font:600 17px/1.3 var(--fb)}.hs-ficha p{margin:5px 0 0;font-size:16px;line-height:1.45;color:#d8cff5;text-wrap:pretty}
.hs-fila{display:flex;flex-wrap:wrap;gap:9px;justify-content:center;margin-top:12px}
.hs-b{display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:42px;padding:8px 18px;border:1px solid var(--hs-linea);border-radius:999px;background:#1c1436;font:600 14px/1.2 var(--fb)}.hs-b:hover{border-color:var(--hs-a)}.hs-b.pri{background:var(--hs-a);border-color:var(--hs-a);color:#07050f}
.hs-pausa{width:min(720px,100%);padding:26px 28px;border:1px solid var(--hs-linea);border-radius:18px;background:#120c24}
.hs-pausa h2{margin:0;font:500 26px/1.2 var(--fd)}.hs-pausa>p{margin:6px 0 18px;color:var(--hs-s)}
.hs-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:22px 28px}.hs-cols h3{margin:0 0 8px;font:600 15px/1.3 var(--fb);color:var(--hs-g)}
.hs-teclas{display:grid;grid-template-columns:auto 1fr;gap:7px 12px;align-items:center;font-size:14.5px;margin:0}.hs-teclas dt{display:flex;gap:4px}.hs-teclas dd{margin:0;color:#d8cff5}
.hs-aj{display:grid;gap:8px}.hs-aj button{display:flex;justify-content:space-between;gap:12px;align-items:center;min-height:42px;padding:8px 13px;border:1px solid var(--hs-linea);border-radius:10px;background:#1c1436;font-size:15px;text-align:left}.hs-aj button:hover{border-color:var(--hs-a)}.hs-aj button b{font:600 13px/1.2 var(--fm);color:var(--hs-g)}
.hs-barra{position:absolute;right:calc(16px + env(safe-area-inset-right,0px));top:calc(16px + env(safe-area-inset-top,0px));display:flex;gap:8px}
.hs-barra button{min-height:40px;padding:7px 15px;border:1px solid var(--hs-linea);border-radius:999px;background:var(--hs-panel);font:600 13px/1.2 var(--fm)}.hs-barra button:hover{border-color:var(--hs-a)}
.hs-pistas{position:absolute;left:50%;bottom:calc(30px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;gap:8px 18px;padding:9px 16px;border:1px solid var(--hs-linea);border-radius:14px;background:var(--hs-panel);font-size:14px;color:#d8cff5;transition:opacity .6s;max-width:calc(100vw - 24px)}.hs-pistas span{display:flex;align-items:center;gap:6px;white-space:nowrap}
.hs-suelto{position:absolute;right:calc(18px + env(safe-area-inset-right,0px));bottom:calc(22px + env(safe-area-inset-bottom,0px));background:var(--hs-panel);color:#d8cff5}
.hs-carga{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:14px;padding:24px;text-align:center;background:#07050f;transition:opacity .7s;pointer-events:auto}.hs-carga.fuera{opacity:0;pointer-events:none}
.hs-carga b{font:500 clamp(24px,4.4vw,44px)/1.15 var(--fd);text-wrap:balance}.hs-carga span{color:var(--hs-s);min-height:1.5em}.hs-carga i{display:block;width:min(320px,70vw);height:3px;border-radius:3px;background:#2a2048;overflow:hidden}.hs-carga i::after{content:'';display:block;height:100%;background:linear-gradient(90deg,var(--hs-a),var(--hs-g));transform:scaleX(var(--k,0));transform-origin:0 50%;transition:transform .3s}
@media (max-width:640px){.hs-dice p{font-size:16px}.hs-papel{padding:24px 22px 20px}.hs-papel p{font-size:17px}}
@media (max-height:430px){.hs-dice p{font-size:15px;line-height:1.4}.hs-op{grid-template-columns:1fr 1fr}.hs-lugar{top:12%}.hs-rumbo{max-width:min(280px,42vw)}.hs-rumbo span{font-size:13.5px}.hs-tactil .hs-accion{bottom:calc(18px + env(safe-area-inset-bottom,0px))}.hs-pausa{padding:16px 18px}}
@media (prefers-reduced-motion:reduce){.hs *{animation:none!important;transition-duration:.01s!important}}`;
const E = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }, dormir = ms => new Promise(r => setTimeout(r, ms));
const TECLA = { KeyE: 'E', Space: 'Espacio', ShiftLeft: 'Mayús', KeyF: 'F', Escape: 'Esc' };

export class Hud {
  constructor(contenedor, { sonido, tactil = false, avisar = null } = {}) {
    if (!document.getElementById('hs-css')) { const s = E('style'); s.id = 'hs-css'; s.textContent = CSS; document.head.append(s); }
    this.sonido = sonido; this.avisarFuera = avisar; const r = this.raiz = E('div', 'hs'); r.classList.toggle('hs-tactil', tactil); this.tactil = tactil; contenedor.append(r);
    r.innerHTML = `<div class="hs-mira"></div><svg class="hs-aro" viewBox="0 0 44 44"><circle cx="22" cy="22" r="19" fill="none" stroke="#2a2048" stroke-width="3"/><circle class="k" cx="22" cy="22" r="19" fill="none" stroke="#7fd6ff" stroke-width="3" stroke-linecap="round" stroke-dasharray="119.4" stroke-dashoffset="119.4" transform="rotate(-90 22 22)"/></svg>
<button class="hs-accion" type="button" tabindex="-1" hidden><kbd>E</kbd><span></span></button><div class="hs-lugar" aria-live="polite"><b></b><span></span></div><div class="hs-rumbo" hidden><b></b><span></span></div><div class="hs-avisos" aria-live="polite"></div>
<div class="hs-dice" role="log" aria-live="polite" hidden><b></b><p></p><div class="hs-op" hidden></div><div class="sig">${tactil ? '' : '<kbd>E</kbd>'}<span>${tactil ? 'Toca para seguir' : 'Seguir'}</span></div></div><div class="hs-pistas" hidden></div>`;
    const $ = s => r.querySelector(s); this.mira = $('.hs-mira'); this.aro = $('.hs-aro'); this.aroK = $('.hs-aro .k'); this.accion = $('.hs-accion'); this.accionT = $('.hs-accion span'); this.lugarE = $('.hs-lugar'); this.rumboE = $('.hs-rumbo'); this.avisos = $('.hs-avisos'); this.dice = $('.hs-dice'); this.pistasE = $('.hs-pistas');
    this.dice.addEventListener('click', e => { if (!e.target.closest('.hs-op')) this.sigue(); }); this.accion.addEventListener('pointerdown', e => { e.preventDefault(); this.alUsar?.(true); }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) this.accion.addEventListener(t, () => this.alUsar?.(false));
    this.cola = []; this.habla = null; this.texto = ''; this.abiertos = new Set();
  }
  muestra(si) { this.raiz.style.visibility = si ? '' : 'hidden'; }
  // ——— usar ———
  puedeUsar(texto, tecla = 'E') { if (texto === this.texto) return; this.texto = texto; this.accion.hidden = !texto; this.mira.classList.toggle('on', !!texto); if (texto) { this.accionT.textContent = texto; this.accion.firstChild.textContent = tecla; } }
  carga(k) { this.aro.classList.toggle('on', k > 0); this.aroK.setAttribute('stroke-dashoffset', 119.4 * (1 - k)); }
  // ——— carteles ———
  lugar(nombre, sub = '', ms = 3600) { const [b, s] = this.lugarE.children; b.textContent = nombre; s.textContent = sub; this.lugarE.classList.add('on'); clearTimeout(this._l); this._l = setTimeout(() => this.lugarE.classList.remove('on'), ms); }
  rumbo(titulo, texto, color) { if (!texto) { this.rumboE.hidden = true; return; } const [b, s] = this.rumboE.children; if (s.textContent === texto && !this.rumboE.hidden) return; b.textContent = titulo; s.textContent = texto; if (color) this.rumboE.style.setProperty('--hs-c', color); this.rumboE.hidden = false; this.rumboE.classList.remove('nuevo'); void this.rumboE.offsetWidth; this.rumboE.classList.add('nuevo'); }
  aviso(texto, titulo = '') { if (this.avisarFuera) return this.avisarFuera(titulo ? `${titulo}: ${texto}` : texto); const a = E('div', 'hs-aviso'); if (titulo) a.append(Object.assign(E('b'), { textContent: titulo })); a.append(texto); this.avisos.append(a); requestAnimationFrame(() => a.classList.add('on')); while (this.avisos.children.length > 3) this.avisos.firstChild.remove(); setTimeout(() => { a.classList.remove('on'); setTimeout(() => a.remove(), 400); }, 3200 + Math.max(0, texto.length - 48) * 66); }
  pistas(lista, ms = 9000) { if (!lista) { this.pistasE.hidden = true; return; } this.pistasE.innerHTML = lista.map(([k, t]) => `<span>${[].concat(k).map(x => `<kbd>${x}</kbd>`).join('')} ${t}</span>`).join(''); this.pistasE.style.opacity = 1; this.pistasE.hidden = false; clearTimeout(this._p); this._p = setTimeout(() => { this.pistasE.style.opacity = 0; setTimeout(() => { this.pistasE.hidden = true; }, 600); }, ms); }
  // ——— hablar ———
  /** quien: { nombre, color, voz, medio } · espera: la conversación aguarda a que se siga · opciones: [texto, …]. Promesa: undefined o el número elegido. */
  decir(quien, texto, { espera = true, opciones = null, vistas = null, pausa = 0, alEmpezar = null } = {}) { return new Promise(ok => { this.cola.push({ quien, texto, espera, opciones, vistas, pausa, alEmpezar, ok }); if (!this.habla) this._siguiente(); }); }
  _siguiente() {
    const h = this.habla = this.cola.shift(); if (!h) { this.dice.hidden = true; this.alHablar?.(false); return; } const d = this.dice, [b, p, op, sig] = d.children; d.hidden = false; d.classList.toggle('radio', !h.espera && !h.opciones); d.style.setProperty('--hs-c', h.quien.color || '#b59bff'); b.textContent = h.quien.nombre; if (h.quien.medio) b.append(Object.assign(E('i'), { textContent: h.quien.medio })); op.hidden = true; op.innerHTML = ''; sig.hidden = !h.espera || !!h.opciones; sig.style.visibility = 'hidden'; this.alHablar?.(true, h);
    h.letras = [...h.texto]; h.n = 0; h.t = 0; h.fin = false; p.innerHTML = ''; h.a = document.createTextNode(''); h.b = E('span', 'f'); h.b.textContent = h.texto; p.append(h.a, h.b); h.alEmpezar?.(); this.alEmpezar?.(h); if (matchMedia('(prefers-reduced-motion: reduce)').matches) this._acaba();
  }
  _acaba() {
    const h = this.habla; if (!h || h.fin) return; h.fin = true; h.a.textContent = h.texto; h.b.textContent = ''; const [, , op, sig] = this.dice.children; h.t = 0;
    if (h.opciones) { op.hidden = false; h.sel = 0; op.replaceChildren(...h.opciones.map((t, i) => { const b = E('button'); b.type = 'button'; b.append(Object.assign(E('kbd'), { textContent: i + 1 }), t); if (h.vistas?.has(i)) b.classList.add('visto'); b.addEventListener('pointerdown', () => { b._mio = true; }); b.addEventListener('click', e => { if (b._mio || e.detail === 0) this.elige(i); }); b.addEventListener('pointerenter', () => { h.sel = i; this._pintaSel(); }); return b; })); this._pintaSel(); this.alElegir?.(true); } else sig.style.visibility = '';
  }
  _pintaSel() { const h = this.habla; [...this.dice.children[2].children].forEach((b, i) => b.classList.toggle('on', i === h.sel)); }
  elige(i) { const h = this.habla; if (!h?.opciones || !h.fin || i >= h.opciones.length) return false; this.alElegir?.(false); this.dice.children[2].hidden = true; h.ok(i); this._siguiente(); return true; }
  mueveSel(d) { const h = this.habla; if (!h?.opciones || !h.fin) return false; h.sel = (h.sel + d + h.opciones.length) % h.opciones.length; this._pintaSel(); return true; }
  /** Seguir: completa la frase o pasa a la siguiente. true si ha hecho algo. */
  sigue() { const h = this.habla; if (!h || (!h.espera && !h.opciones)) return false; if (!h.fin) { this._acaba(); return true; } if (h.opciones) return this.elige(h.sel); h.ok(); this._siguiente(); return true; }
  get conversando() { return !!this.habla && (this.habla.espera || !!this.habla.opciones); }
  callar() { for (const h of [this.habla, ...this.cola]) h?.ok(h.opciones ? 0 : undefined); this.cola = []; this.habla = null; this.dice.hidden = true; }
  actualiza(dt) {
    const h = this.habla; if (!h) return; const prisa = !h.espera && !h.opciones && this.cola.some(x => x.espera || x.opciones); h.t += prisa ? dt * 2.6 : dt;   // si alguien quiere hablar cara a cara, la radio abrevia
    if (!h.fin) { const n = Math.min(h.letras.length, Math.floor(h.t * (h.quien.ritmo || 46))); if (n > h.n) { const l = h.letras[n - 1]; if (h.quien.voz && /[\p{L}\d]/u.test(l) && n >= (h.v || 0)) { this.sonido?.voz(h.quien.voz, l); h.v = n + (h.quien.voz.cada || 3); } h.n = n; const s = h.letras.slice(0, n).join(''); h.a.textContent = s; h.b.textContent = h.letras.slice(n).join(''); } if (h.n >= h.letras.length) this._acaba(); }
    else if (!h.espera && !h.opciones && h.t > (h.pausa || 1.5 + h.letras.length * 0.042)) { h.ok(); this._siguiente(); }
  }
  // ——— papeles, objetos y pausa ———
  _abre(caja, cerrar) { const v = E('div', 'hs-velo'); v.append(caja); this.raiz.append(v); const a = { v, cerrar: () => { if (!this.abiertos.delete(a)) return; v.remove(); cerrar?.(); this.alPanel?.(this.abiertos.size > 0); } }; this.abiertos.add(a); this.alPanel?.(true); let mio = false; v.addEventListener('pointerdown', e => { mio = e.target === v; }); v.addEventListener('click', e => { if (mio && e.target === v) a.cerrar(); }); return a; }
  papel({ titulo, texto = '', firma, boton = 'Dejarlo donde estaba', dibujo = null }) { return new Promise(ok => { const c = E('div', 'hs-papel'); if (dibujo) { c.classList.add('con-dibujo'); dibujo.setAttribute('role', 'img'); c.append(dibujo); } if (titulo) c.append(Object.assign(E('h3'), { textContent: titulo })); for (const t of [].concat(texto || [])) c.append(Object.assign(E('p'), { textContent: t })); if (firma) c.append(Object.assign(E('em'), { textContent: firma })); const b = E('button', 'hs-b'); b.type = 'button'; if (!this.tactil) b.append(Object.assign(E('kbd'), { textContent: 'E' })); b.append(boton); c.append(b); this.sonido?.golpe({ tipo: 'tela', fuerza: 0.7 }); const a = this._abre(c, ok); let mio = false; b.addEventListener('pointerdown', () => { mio = true; }); b.addEventListener('click', e => { if (mio || e.detail === 0) a.cerrar(); }); }); }
  /** Lo que se tiene en la mano: título, nota y botones. */
  ficha({ titulo, texto, botones }) { this.quitaFicha(); const c = this.fichaE = E('div', 'hs-ficha'); c.append(Object.assign(E('h3'), { textContent: titulo })); if (texto) c.append(Object.assign(E('p'), { textContent: texto })); const f = E('div', 'hs-fila'); botones.forEach(([t, k, fn], i) => { const b = E('button', 'hs-b' + (i ? '' : ' pri')); b.type = 'button'; if (!this.tactil) b.append(Object.assign(E('kbd'), { textContent: k })); b.append(t); let mio = false; b.addEventListener('pointerdown', () => { mio = true; }); b.addEventListener('click', e => { if (mio || e.detail === 0) fn(); }); f.append(b); }); c.append(f); this.raiz.classList.add('con-ficha'); this.raiz.append(c); }
  quitaFicha() { this.fichaE?.remove(); this.fichaE = null; this.raiz.classList.remove('con-ficha'); }
  /** Un botón suelto, abajo a la derecha: para saltar algo que se está viendo. */
  suelto(texto, tecla, fn) { this.quitaSuelto(); const b = this.sueltoE = E('button', 'hs-b hs-suelto'); b.type = 'button'; if (!this.tactil) b.append(Object.assign(E('kbd'), { textContent: tecla })); b.append(texto); b.addEventListener('click', () => fn()); this.raiz.append(b); }
  quitaSuelto() { this.sueltoE?.remove(); this.sueltoE = null; }
  cierraPanel() { const a = [...this.abiertos].pop(); if (!a) return false; a.cerrar(); return true; }
  pausa({ titulo, texto, ajustes, botones, teclas }) {
    const c = E('div', 'hs-pausa'); c.append(Object.assign(E('h2'), { textContent: titulo }), Object.assign(E('p'), { textContent: texto })); const g = E('div', 'hs-cols'), t = E('div'), aj = E('div'); t.append(Object.assign(E('h3'), { textContent: this.tactil ? 'Con los dedos' : 'Mandos' })); const dl = E('dl', 'hs-teclas'); for (const [k, x] of teclas) dl.append(E('dt', '', [].concat(k).map(z => `<kbd>${z}</kbd>`).join('')), Object.assign(E('dd'), { textContent: x })); t.append(dl); aj.append(Object.assign(E('h3'), { textContent: 'Ajustes' })); const l = E('div', 'hs-aj'); for (const [n, ver, fn] of ajustes) { const b = E('button'); b.type = 'button'; const v = E('b'); v.textContent = ver(); b.append(n, v); b.addEventListener('click', async () => { await fn(); v.textContent = ver(); }); l.append(b); } aj.append(l); g.append(t, aj); c.append(g); const f = E('div', 'hs-fila'); f.style.marginTop = '20px'; c.append(f); const a = this._abre(c, () => this.alCerrarPausa?.()); botones.forEach(([x, fn], i) => { const b = E('button', 'hs-b' + (i ? '' : ' pri')); b.type = 'button'; b.append(x); b.addEventListener('click', () => { a.cerrar(); fn?.(); }); f.append(b); }); f.firstChild.focus({ preventScroll: true }); return a;
  }
  // ——— pantalla de carga propia, para la página suelta ———
  /** `color` y `entra`: en vez de aparecer de golpe, se funde a ese color en tantos segundos. */
  cortina(nombre, { color = '', entra = 0 } = {}) { const c = this.cort = E('div', 'hs-carga', '<b></b><i></i><span></span>'); c.firstChild.textContent = nombre; if (color) c.style.background = color; if (entra) { c.style.transitionDuration = `${entra}s`; c.classList.add('fuera'); } this.raiz.append(c); if (entra) { void c.offsetWidth; c.classList.remove('fuera'); } return { cubre: dormir(entra * 1000 + (entra ? 40 : 0)), pon: (k, t) => { c.children[1].style.setProperty('--k', k); if (t) c.lastChild.textContent = t; }, async quita() { c.classList.add('fuera'); await dormir(720); c.remove(); } }; }
  dispose() { this.callar(); this.raiz.remove(); }
}
