// pintura.js · La pintura que el capitán elige en el hangar (módulo de logros), puesta en el casco del plano.
//   prepararPintura({ paleta, dibujar }, calidad) → { rotulo, gris, motivo, acabados(MAT), tono(hex), textura(claros, aniso), dispose() }
// `paleta` = { casco, placas, franja, motor, cristal, rotulo?, motivo?, acentos? } y `dibujar` = dibujarCasco de modulos/logros/pintura.js
// (opcional: sin ella la nave cambia de colores, pero no lleva el dibujo). Es la misma pintura que ya lucen el viaje y el vuelo libre.
import * as THREE from 'three';
import { DEL_PROCESADOR } from './ritmo.js';

const rgb = h => { const n = parseInt(String(h).replace('#', ''), 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const mezcla = (a, b, t) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const lineal = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const luz = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const contraste = (a, b) => { const x = luz(lineal(a)), y = luz(lineal(b)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

const DE_FRANJA = new Set(['#7a4bff', '#8a5cff', '#5b2fe0', '#7f4dff', '#b89cf0', '#5a34b0']), DE_MOTOR = new Set(['#8d5bff', '#cfe0ff']);
const METAL = { cobre: 0.3, honor: 0.35 };   // las dos pinturas metalizadas

export function prepararPintura({ paleta, dibujar } = {}, calidad = 'alta') {
  const p = { casco: '#e9e6ef', placas: '#2e2c38', franja: '#7a4fd0', motor: '#9a6bff', motivo: null, ...paleta };
  if (!p.rotulo) { const osc = mezcla(p.franja, '#0a0614', 0.62), cla = mezcla(p.franja, '#ffffff', 0.62); p.rotulo = contraste(osc, p.casco) >= contraste(cla, p.casco) ? osc : cla; }
  const K = 0.9, base = lineal(p.casco).map(v => v * K), placas = lineal(p.placas), met = METAL[p.motivo] ?? 0.06;
  const hexa = c => '#' + new THREE.Color(...c).getHexString();
  // luces: el color de la pintura con el brillo que tenía la luz (un amarillo pesa mucho más que un violeta)
  const cache = new Map(), tono = h => {
    const de = DE_FRANJA.has(h) ? p.franja : DE_MOTOR.has(h) ? (h === '#cfe0ff' ? mezcla(p.motor, '#ffffff', 0.6) : p.motor) : null; if (!de) return h;
    if (!cache.has(h)) { const a = lineal(h), b = lineal(de), k = Math.max(...a) / Math.max(...b, 1e-3), q = b.map(v => v * k), f = Math.min(1, Math.pow((luz(a) + 0.02) / (luz(q) + 0.02), 0.45)); cache.set(h, hexa(q.map(v => v * f))); }
    return cache.get(h);
  };
  let tex = null;
  return {
    rotulo: p.rotulo, gris: mezcla(p.rotulo, p.casco, 0.35), tono, motivo: !!(p.motivo && dibujar),
    acabados(M) {
      const claro = { c: base, m: met, r: met > 0.1 ? 0.36 : 0.44 }, med = base.map((v, i) => v * 0.66 + placas[i] * 0.34), osc = q => placas.map(v => v * q);
      return { ...M, perla: { ...M.perla, ...claro }, perlaLisa: { ...M.perlaLisa, ...claro }, lavanda: { ...M.lavanda, c: med }, grafito: { ...M.grafito, c: osc(1) }, grafitoLiso: { ...M.grafitoLiso, c: osc(0.85) }, radiador: { ...M.radiador, c: osc(0.75) }, violeta: { ...M.violeta, c: lineal(p.franja).map(v => v * 0.7) } };
    },
    /** Dibujo de la pintura: u = 0 en la punta de proa … 1 en popa, v = 0 en el lomo … 1 en la quilla. `claros`: rectángulos [u0, u1, v0, v1] que quedan casi lisos para que se lean los rótulos. */
    textura(claros = [], aniso = 8) {
      const W = calidad === 'alta' ? 4096 : 2048, H = W / 2, c = document.createElement('canvas'); c.width = W; c.height = H / 2; const x = c.getContext('2d', DEL_PROCESADOR);
      x.fillStyle = p.casco; x.fillRect(0, 0, W, H / 2);
      // de dibujarCasco solo interesa el motivo de un costado: el fondo y las franjas ya los pone este casco
      x.fillRect = () => {}; x.putImageData = () => {}; x.getImageData = () => ({ data: [] });
      try { dibujar(x, W, H, p, { recolorear: true, nombre: false }); } catch (e) { console.warn('[paseo] pintura', e); }
      delete x.fillRect; delete x.putImageData; delete x.getImageData;
      x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 0.84; x.fillStyle = p.casco; for (const [u0, u1, v0, v1] of claros) x.fillRect(u0 * W, (1 - v1) * H / 2, (u1 - u0) * W, (v1 - v0) * H / 2); x.globalAlpha = 1;
      tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = aniso; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.userData = { k: K };
      return tex;
    },
    dispose() { tex?.dispose(); tex = null; },
  };
}
