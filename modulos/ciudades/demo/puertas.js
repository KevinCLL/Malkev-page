// puertas.js · La forma del hueco de cada puerta de la portada, en píxeles: (ancho, alto) → un camino de SVG, que vale igual para recortar la foto y para dibujar el marco.
const n1 = (v) => Math.round(v * 10) / 10;
export const FORMAS = {
  /** Un arco de pompas de espuma, unas mayores que otras. */
  espuma(w, h) {
    const m = Math.min(20, w * 0.042), R = w / 2 - m, H = Math.min(R, h * 0.34), cy = H + m * 1.15, T = [1, 1.35, 0.9, 1.2, 1.45, 1.1, 0.85, 1.3, 1]; const tot = T.reduce((a, b) => a + b, 0); let a = Math.PI, x = w / 2 - R, y = cy, d = `M${n1(x)} ${h}V${n1(y)}`;
    for (const t of T) { a -= Math.PI * t / tot; const X = w / 2 + Math.cos(a) * R, Y = cy - Math.sin(a) * H, r = Math.hypot(X - x, Y - y) * 0.56; d += `A${n1(r)} ${n1(r)} 0 0 1 ${n1(X)} ${n1(Y)}`; x = X; y = Y; } return `${d}V${h}Z`;
  },
  /** Un arco en punta, como las vidrieras de la Asamblea. */
  hoja(w, h) { const H = Math.min(w * 0.64, h * 0.4), r = H > w / 2 ? (w * w / 4 + H * H) / w : 0; return r ? `M0 ${h}V${n1(H)}A${n1(r)} ${n1(r)} 0 0 1 ${n1(w / 2)} 0A${n1(r)} ${n1(r)} 0 0 1 ${w} ${n1(H)}V${h}Z` : `M0 ${h}V${n1(H)}Q${n1(w * 0.12)} ${n1(H * 0.18)} ${n1(w / 2)} 0Q${n1(w * 0.88)} ${n1(H * 0.18)} ${w} ${n1(H)}V${h}Z`; },
  /** La boca de una tienda: dos aguas que se comban y el fleco del toldo. */
  lona(w, h) {
    const H = Math.min(w * 0.46, h * 0.3), n = 7, en = (t) => { const u = 1 - t, a = w * 0.33, b = H * 0.86; return [2 * u * t * a + t * t * w / 2, u * u * H + 2 * u * t * b]; }, iz = Array.from({ length: n + 1 }, (_, i) => en(i / n)), L = [...iz, ...iz.slice(0, -1).reverse().map(([x, y]) => [w - x, y])]; let d = `M0 ${h}V${n1(H)}`, [x, y] = L[0];
    for (const [X, Y] of L.slice(1)) { const r = Math.hypot(X - x, Y - y) * 0.62; d += `A${n1(r)} ${n1(r)} 0 0 0 ${n1(X)} ${n1(Y)}`; x = X; y = Y; } return `${d}V${h}Z`;
  },
};
