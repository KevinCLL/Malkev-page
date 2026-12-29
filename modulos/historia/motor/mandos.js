// mandos.js · Teclado, ratón, dedos y mando de consola, traducidos a una sola orden: hacia dónde se anda, hacia dónde se mira y qué se pulsa.
import { init as crearTactil } from '../../controles-moviles/controles-moviles.js';

const TEC = { KeyW: ['y', 1], ArrowUp: ['y', 1], KeyS: ['y', -1], ArrowDown: ['y', -1], KeyA: ['x', -1], ArrowLeft: ['x', -1], KeyD: ['x', 1], ArrowRight: ['x', 1] };
const escribe = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) || e.target?.isContentEditable;

export class Mandos {
  /** f: { mira(dyaw, dpitch), usar(bajado), linterna(), pausa(), numero(n), rueda(d), toque(), primero(), dejar(), panel() → lo que haya abierto encima, o null } */
  constructor(lienzo, contenedor, f, { tactil = false } = {}) {
    this.l = lienzo; this.f = f; this.tactil = tactil; this.tec = new Set(); this.joy = { x: 0, y: 0 }; this.orden = { x: 0, y: 0, corre: false, salta: false, sube: 0 }; this.activo = true; this.sens = 0.0021; this.quita = []; this.arrastra = null; this.sinCandado = false; this.libre = false; this.saltaDedo = false; this.bajaDedo = false; this.pad = {};
    const on = (el, t, fn, o) => { el.addEventListener(t, fn, o); this.quita.push(() => el.removeEventListener(t, fn, o)); };
    on(window, 'keydown', e => {
      if (!this.activo || escribe(e) || e.ctrlKey && e.code !== 'ControlLeft' || e.metaKey || e.altKey) return; f.primero?.(); const pan = f.panel?.(); if (pan && this._enPanel(pan, e)) return; if (TEC[e.code] || ['Space', 'KeyE', 'KeyF', 'Enter', 'Tab'].includes(e.code)) e.preventDefault(); if (e.repeat) return; this.tec.add(e.code);
      if (e.code === 'KeyE' || e.code === 'Enter') f.usar(true); else if (e.code === 'KeyF') f.linterna(); else if (e.code === 'KeyP' || e.code === 'Escape') f.pausa(e.code); else if (/^Digit[1-4]$/.test(e.code)) f.numero(+e.code[5] - 1); else if (e.code === 'ArrowUp' || e.code === 'KeyW') f.rueda(-1, true); else if (e.code === 'ArrowDown' || e.code === 'KeyS') f.rueda(1, true); else if (e.code === 'KeyQ') f.dejar?.();
    }, true);
    on(window, 'keyup', e => { this.tec.delete(e.code); if (e.code === 'KeyE' || e.code === 'Enter') f.usar(false); }, true); on(window, 'blur', () => this.suelta());
    on(lienzo, 'mousedown', e => {
      if (!this.activo || e.button !== 0) return; f.primero?.(); if (this.candado) { f.usar(true); this.clic = true; return; } this.arrastra = { x: e.clientX, y: e.clientY, d: 0, t: performance.now() }; if (!this.sinCandado && !this.libre) this.pideCandado();
    });
    on(window, 'mouseup', e => { if (e.button !== 0) return; if (this.clic) { this.clic = false; f.usar(false); } const a = this.arrastra; this.arrastra = null; if (a && a.d < 5 && performance.now() - a.t < 350 && (this.sinCandado || this.libre)) { f.usar(true); setTimeout(() => f.usar(false), 60); } });
    on(window, 'mousemove', e => { if (!this.activo) return; if (this.candado) { const x = Math.abs(e.movementX) > 400 ? 0 : e.movementX, y = Math.abs(e.movementY) > 400 ? 0 : e.movementY; f.mira(-x * this.sens, -y * this.sens); } else if (this.arrastra && !this.pidiendo) { const a = this.arrastra, dx = e.clientX - a.x, dy = e.clientY - a.y; a.x = e.clientX; a.y = e.clientY; a.d += Math.abs(dx) + Math.abs(dy); f.mira(-dx * 0.0042, -dy * 0.0042); } });
    on(lienzo, 'wheel', e => { if (this.activo) { e.preventDefault(); f.rueda(Math.sign(e.deltaY)); } }, { passive: false }); on(lienzo, 'contextmenu', e => e.preventDefault());
    on(document, 'pointerlockchange', () => { const antes = this.candado; this.candado = document.pointerLockElement === lienzo; this.pidiendo = false; if (antes && !this.candado && !this.suelto && this.activo) f.pausa('candado'); this.suelto = false; }); on(document, 'pointerlockerror', () => { this.pidiendo = false; this.sinCandado = true; });
    const previas = new Set(document.querySelectorAll('.cm-root'));   // a bordo, la nave ya tiene la suya
    this.dedos = crearTactil(lienzo, { onMove: (x, y) => { this.joy.x = x; this.joy.y = y; if (x || y) f.primero?.(); }, onLook: (a, b) => { if (this.activo) f.mira(a, b); }, onTap: () => { f.primero?.(); f.toque?.(); }, buttons: [{ id: 'usar', label: 'Usar', onPress: () => f.usar(true), onRelease: () => { f.primero?.(); f.usar(false); } }, { id: 'saltar', label: 'Saltar', onPress: () => { this.saltaDedo = true; }, onRelease: () => { this.saltaDedo = false; } }, { id: 'luz', label: 'Luz', onPress: () => {}, onRelease: () => f.linterna() }], zIndex: 3 });
    const caja = [...document.querySelectorAll('.cm-root')].find(e => !previas.has(e)); if (caja) { caja.classList.add('hs-dedos'); caja.style.setProperty('z-index', '3', 'important'); if (caja.parentNode !== contenedor) contenedor.append(caja); this.cajaDedos = caja; }
  }
  /** Con algo abierto, el teclado es suyo: Tab y las flechas van de botón en botón, e Intro o Espacio pulsan el que esté señalado. */
  _enPanel(pan, e) {
    const a = document.activeElement, mio = pan.contains(a) && a.tagName === 'BUTTON', flecha = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.code];
    if (e.code === 'Tab' || flecha) { e.preventDefault(); if (!this._foco(pan, flecha || (e.shiftKey ? -1 : 1)) && flecha) pan.scrollBy({ top: flecha * 90, behavior: 'smooth' }); return true; } return mio && (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space');
  }
  _foco(pan, d) { const l = [...pan.querySelectorAll('button:not([disabled]),input')]; if (l.length < 2) { l[0]?.focus({ preventScroll: true }); return false; } const i = l.indexOf(document.activeElement); l[i < 0 ? (d > 0 ? 0 : l.length - 1) : (i + d + l.length) % l.length].focus(); return true; }
  pideCandado() { if (this.candado || this.sinCandado || this.tactil || !this.l.requestPointerLock) return; this.pidiendo = true; try { const p = this.l.requestPointerLock(); p?.catch?.(() => { this.pidiendo = false; this.sinCandado = true; }); } catch { this.pidiendo = false; this.sinCandado = true; } setTimeout(() => { this.pidiendo = false; }, 700); }
  sueltaCandado() { if (this.candado) { this.suelto = true; document.exitPointerLock?.(); } }
  suelta() { this.tec.clear(); this.joy.x = this.joy.y = 0; this.saltaDedo = false; this.f.usar(false); }
  activa(si) { this.activo = si; if (!si) this.suelta(); this.dedos.setEnabled?.(si); }
  lee(dt = 1 / 60) {
    const o = this.orden; let x = this.joy.x, y = this.joy.y; for (const c of this.tec) { const t = TEC[c]; if (t) { if (t[0] === 'x') x += t[1]; else y += t[1]; } } this._mando(dt); x += this.pad.x || 0; y += this.pad.y || 0;
    const T = this.tec; o.x = Math.max(-1, Math.min(1, x)); o.y = Math.max(-1, Math.min(1, y)); o.corre = T.has('ShiftLeft') || T.has('ShiftRight') || Math.hypot(this.joy.x, this.joy.y) > 0.97 || !!this.pad.corre; o.salta = T.has('Space') || this.saltaDedo || !!this.pad.salta; o.sube = T.has('ControlLeft') || T.has('KeyC') || this.bajaDedo || this.pad.baja ? -1 : 0; return o;
  }
  /** El mando de consola. En pausa también se lee, para poder salir de ella. */
  _mando(dt) {
    const g = navigator.getGamepads?.()?.[0], p = this.pad; if (!g?.connected) { if (p.x !== undefined) this.pad = {}; return; } const z = v => Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84, b = i => !!g.buttons[i]?.pressed; p.x = z(g.axes[0] || 0); p.y = -z(g.axes[1] || 0); this.f.mira(-z(g.axes[2] || 0) * dt * 2.6, -z(g.axes[3] || 0) * dt * 1.8);
    const borde = (n, si, bajar, subir) => { if (si && !p[n]) bajar(); else if (!si && p[n]) subir?.(); p[n] = si; }; borde('a', b(0), () => { this.f.primero?.(); const pan = this.f.panel?.(), a = document.activeElement; if (pan && pan.contains(a) && a.tagName === 'BUTTON') a.click(); else this.f.usar(true); }, () => this.f.usar(false)); borde('cu', b(2), () => this.f.dejar?.()); borde('yy', b(3), () => this.f.linterna()); borde('st', b(9), () => this.f.pausa('mando')); const palo = p.y > 0.6 ? 1 : p.y < -0.6 ? -1 : 0, va = d => { const pan = this.f.panel?.(); if (pan) this._foco(pan, d); else this.f.rueda(d); }; borde('u', b(12) || palo > 0 && !!this.f.elige?.(), () => va(-1)); borde('d', b(13) || palo < 0 && !!this.f.elige?.(), () => va(1)); borde('b', b(1), () => { if (this.f.panel?.()) this.f.pausa('mando'); }); p.salta = b(1) && !this.f.panel?.(); p.corre = b(10) || b(5); p.baja = b(4);
  }
  dispose() { this.sueltaCandado(); for (const q of this.quita) q(); this.dedos.dispose?.(); this.cajaDedos?.remove(); }
}
