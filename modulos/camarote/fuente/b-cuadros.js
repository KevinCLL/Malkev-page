
/* ------------------------------------------------------------------------------------------------
   Cuadros (pintados en canvas)
   ------------------------------------------------------------------------------------------------ */
function estrellas(g, w, h, n, R, maxY = h, alfa = 0.9) {
  for (let i = 0; i < n; i++) {
    const y = Math.pow(R(), 1.25) * maxY, a = (1 - y / maxY) * R() * alfa, s = R() < 0.04 ? 2.4 : R() < 0.3 ? 1.5 : 1;
    g.fillStyle = `rgba(255,246,255,${a})`; g.fillRect(R() * w, y, s, s);
  }
}
function pintarThalassa(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height, R = rng(11), hz = h * 0.62;
  let gr = g.createLinearGradient(0, 0, 0, hz);
  gr.addColorStop(0, '#09061a'); gr.addColorStop(0.42, '#271a50'); gr.addColorStop(0.78, '#7a4a8f'); gr.addColorStop(1, '#eb9ba8');
  g.fillStyle = gr; g.fillRect(0, 0, w, hz);
  estrellas(g, w, h, 320, R, hz * 0.75);
  const px = w * 0.63, py = hz * 0.52, pr = w * 0.25;
  const anillo = (delante) => {
    g.save(); g.translate(px, py); g.rotate(-0.3); g.scale(1, 0.25);
    const a0 = delante ? 0 : Math.PI, a1 = delante ? Math.PI : TAU;
    g.lineWidth = pr * 0.36; g.strokeStyle = 'rgba(245,205,232,.32)'; g.beginPath(); g.arc(0, 0, pr * 1.9, a0, a1); g.stroke();
    g.lineWidth = pr * 0.06; g.strokeStyle = 'rgba(255,232,246,.6)'; g.beginPath(); g.arc(0, 0, pr * 1.68, a0, a1); g.stroke();
    g.lineWidth = pr * 0.03; g.strokeStyle = 'rgba(255,232,246,.4)'; g.beginPath(); g.arc(0, 0, pr * 2.12, a0, a1); g.stroke();
    g.restore();
  };
  anillo(false);
  gr = g.createRadialGradient(px - pr * 0.42, py - pr * 0.45, pr * 0.08, px, py, pr);
  gr.addColorStop(0, '#ffe2ee'); gr.addColorStop(0.42, '#c47cab'); gr.addColorStop(1, '#341b4c');
  g.fillStyle = gr; g.beginPath(); g.arc(px, py, pr, 0, TAU); g.fill();
  g.save(); g.beginPath(); g.arc(px, py, pr, 0, TAU); g.clip();
  for (let i = 0; i < 11; i++) { g.fillStyle = `rgba(255,240,250,${0.04 + R() * 0.07})`; g.fillRect(px - pr, py - pr + i * pr * 0.19 + R() * 6, pr * 2, pr * 0.05 + R() * 7); }
  const sh = g.createLinearGradient(px - pr, py, px + pr, py); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(15,5,30,.55)');
  g.fillStyle = sh; g.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  g.restore();
  anillo(true);
  g.fillStyle = '#f6e9ff'; g.beginPath(); g.arc(w * 0.2, hz * 0.28, w * 0.028, 0, TAU); g.fill();
  g.fillStyle = 'rgba(40,20,70,.85)'; g.beginPath(); g.arc(w * 0.209, hz * 0.274, w * 0.026, 0, TAU); g.fill();
  gr = g.createLinearGradient(0, hz, 0, h); gr.addColorStop(0, '#6e4a88'); gr.addColorStop(0.3, '#33215a'); gr.addColorStop(1, '#0b0717');
  g.fillStyle = gr; g.fillRect(0, hz, w, h - hz);
  for (let i = 0; i < 120; i++) {
    const t = Math.pow(R(), 1.5), y = hz + 3 + t * (h - hz) * 0.85, ww = (8 + R() * 60) * (1 - t * 0.4);
    g.fillStyle = `rgba(255,212,232,${(0.08 + R() * 0.24) * (1 - t * 0.6)})`; g.fillRect(px - ww / 2 + (R() - 0.5) * 34 * (1 + t * 2), y, ww, 1.2 + R() * 1.8);
  }
  for (let i = 0; i < 300; i++) {
    const t = Math.pow(R(), 0.85), y = hz + t * (h - hz), x = R() * w, ww = 10 + t * 70 * R();
    g.strokeStyle = R() < 0.5 ? `rgba(232,192,244,${0.08 + R() * 0.18})` : `rgba(110,80,160,${0.12 + R() * 0.2})`; g.lineWidth = 0.8 + t * 2.6;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + ww / 2, y - 1.5 - t * 4, x + ww, y); g.stroke();
  }
  gr = g.createLinearGradient(0, hz - 7, 0, hz + 9); gr.addColorStop(0, 'rgba(255,200,220,0)'); gr.addColorStop(0.5, 'rgba(255,214,228,.55)'); gr.addColorStop(1, 'rgba(255,200,220,0)');
  g.fillStyle = gr; g.fillRect(0, hz - 7, w, 16);
  trama(g, w, h, 0.05);
}
function pintarGelida(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height, R = rng(23), hz = h * 0.66;
  let gr = g.createLinearGradient(0, 0, 0, hz); gr.addColorStop(0, '#040713'); gr.addColorStop(0.7, '#0f1d3a'); gr.addColorStop(1, '#22385c');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  estrellas(g, w, h, 260, R, hz * 0.8);
  // auroras: cortinas de líneas verticales a lo largo de curvas suaves
  g.globalCompositeOperation = 'lighter';
  const cortinas = [['#4dffb8', 0.34, 1], ['#b07dff', 0.27, 0.85], ['#54e0ff', 0.45, 0.8], ['#4dffb8', 0.5, 0.7]];
  for (const [col, y0, a] of cortinas) {
    const ph = R() * TAU, k = 1 + R() * 1.5;
    for (let x = 0; x < w; x += 2) {
      const yb = h * y0 + Math.sin((x / w) * TAU * k + ph) * h * 0.06 + Math.sin((x / w) * TAU * 3.3 + ph) * h * 0.015;
      const alto = h * (0.2 + 0.09 * Math.sin((x / w) * 9 + ph)), rayo = 0.72 + 0.28 * Math.sin(x * 0.21 + Math.sin(x * 0.043 + ph) * 5);
      const gv = g.createLinearGradient(0, yb - alto, 0, yb);
      gv.addColorStop(0, rgba(col, 0)); gv.addColorStop(0.6, rgba(col, 0.2 * a * rayo)); gv.addColorStop(0.92, rgba(col, 0.62 * a * rayo)); gv.addColorStop(1, rgba(col, 0));
      g.fillStyle = gv; g.fillRect(x, yb - alto, 2, alto);
    }
  }
  g.globalCompositeOperation = 'source-over';
  // montañas de hielo
  for (const [base, alto, col, luzc] of [[hz + 6, 0.2, '#22324f', '#9fc4ef'], [hz + 16, 0.13, '#18243c', '#7fa6d8']]) {
    g.beginPath(); g.moveTo(0, base); let x = 0;
    const picos = [];
    while (x < w) { const px = x + 30 + R() * 70, py = base - h * alto * (0.35 + R() * 0.65); picos.push([px, py]); g.lineTo(px, py); x = px + 20 + R() * 60; g.lineTo(x, base - h * alto * R() * 0.25); }
    g.lineTo(w, base); g.closePath(); g.fillStyle = col; g.fill();
    g.strokeStyle = rgba(luzc, 0.55); g.lineWidth = 1.5;
    for (const [px, py] of picos) { g.beginPath(); g.moveTo(px, py); g.lineTo(px - 14 - R() * 20, py + 26 + R() * 30); g.stroke(); }
  }
  gr = g.createLinearGradient(0, hz + 12, 0, h); gr.addColorStop(0, '#6f8dbb'); gr.addColorStop(1, '#26395c');
  g.fillStyle = gr; g.fillRect(0, hz + 14, w, h - hz - 14);
  for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(255,255,255,${R() * 0.25})`; g.fillRect(R() * w, hz + 14 + R() * (h - hz), 10 + R() * 50, 1); }
  // reflejo verde de la aurora sobre la nieve
  gr = g.createLinearGradient(0, hz + 14, 0, h); gr.addColorStop(0, 'rgba(77,255,184,.42)'); gr.addColorStop(1, 'rgba(77,255,184,.05)');
  g.fillStyle = gr; g.fillRect(0, hz + 14, w, h - hz - 14);
  trama(g, w, h, 0.045);
}
function pintarRuta(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height, R = rng(31);
  let gr = g.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, w * 0.7); gr.addColorStop(0, '#16123a'); gr.addColorStop(1, '#07061a');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  // nubes de gas muy tenues para que el fondo no sea plano
  for (const [x, y, r, col] of [[0.24, 0.72, 0.34, '#5b2f9a'], [0.72, 0.3, 0.3, '#244a8a'], [0.62, 0.86, 0.26, '#8a2f6a']]) { gr = g.createRadialGradient(w * x, h * y, 0, w * x, h * y, w * r); gr.addColorStop(0, rgba(col, 0.32)); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
  g.strokeStyle = 'rgba(155,123,255,.16)'; g.lineWidth = 1;
  for (let x = 0; x <= w; x += w / 12) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y <= h; y += h / 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  // círculos de alcance desde el punto de salida y cotas en el margen
  g.strokeStyle = 'rgba(155,123,255,.2)'; for (let k = 1; k <= 6; k++) { g.beginPath(); g.arc(w * 0.1, h * 0.665, k * w * 0.145, -1.35, 0.55); g.stroke(); }
  g.fillStyle = 'rgba(205,190,255,.5)'; g.font = `400 ${Math.round(h * 0.018)}px ${FONT_M}`; g.textAlign = 'center'; for (let i = 1; i < 12; i++) g.fillText(String(i * 30).padStart(3, '0') + '°', (w / 12) * i, h - h * 0.014); g.textAlign = 'left'; for (let i = 1; i < 8; i++) if (i > 2) g.fillText((i < 4 ? '+' : '−') + String(Math.abs(4 - i) * 15).padStart(2, '0'), w * 0.008, (h / 8) * i - 5);
  estrellas(g, w, h, 520, R, h, 0.85);
  // constelaciones tenues
  g.strokeStyle = 'rgba(200,180,255,.18)';
  for (let k = 0; k < 4; k++) { g.beginPath(); let x = R() * w, y = R() * h; g.moveTo(x, y); for (let i = 0; i < 4; i++) { x += (R() - 0.5) * 120; y += (R() - 0.5) * 80; g.lineTo(x, y); g.fillStyle = 'rgba(230,220,255,.7)'; g.fillRect(x - 1.5, y - 1.5, 3, 3); } g.stroke(); }
  const pts = RUTA.map((p, i) => [w * (0.1 + 0.8 * (i / (RUTA.length - 1))), h * (0.52 + 0.26 * Math.sin(i * 1.25 + 0.6)), p]);
  g.setLineDash([8, 7]); g.strokeStyle = 'rgba(224,168,255,.8)'; g.lineWidth = 2.2;
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.setLineDash([]);
  pts.forEach(([x, y, [nombre, col]], i) => {
    const r = i === pts.length - 1 ? 15 : 9 + (i % 3) * 3;
    const gp = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r); gp.addColorStop(0, '#fff'); gp.addColorStop(0.35, col); gp.addColorStop(1, mixHex(col, '#000000', 0.6));
    if (i === pts.length - 1) {      // El Abismo: sombra negra, anillo de fotones y disco visto casi de canto
      g.save(); g.translate(x, y); g.rotate(-0.24); const R0 = r * 1.05; let q = g.createRadialGradient(0, 0, R0, 0, 0, R0 * 3.4); q.addColorStop(0, 'rgba(255,170,90,.55)'); q.addColorStop(0.35, 'rgba(255,110,70,.16)'); q.addColorStop(1, 'rgba(255,90,60,0)'); g.fillStyle = q; g.fillRect(-R0 * 4, -R0 * 4, R0 * 8, R0 * 8);
      const disco = (a0, a1) => { for (const [k, gr2, c2] of [[2.6, 1.5, 'rgba(200,80,50,.7)'], [2.15, 2.4, 'rgba(255,140,70,.9)'], [1.7, 2.4, 'rgba(255,225,170,1)']]) { g.strokeStyle = c2; g.lineWidth = gr2; g.beginPath(); g.ellipse(0, 0, R0 * k, R0 * k * 0.2, 0, a0, a1); g.stroke(); } };
      disco(Math.PI, TAU); g.fillStyle = '#000'; g.beginPath(); g.arc(0, 0, R0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,214,150,.95)'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, R0 * 1.08, 0, TAU); g.stroke(); disco(0, Math.PI); g.restore(); }
    else { g.fillStyle = gp; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    if (i < pts.length - 1) { g.strokeStyle = rgba(col, 0.4); g.lineWidth = 1.2; g.beginPath(); g.ellipse(x, y, r * 2.3, r * 0.8, -0.35, 0, TAU); g.stroke(); }
    // el nombre lleva un halo del color del fondo: la línea de ruta no lo cruza
    const ty = y + ([1, -1, 1, -1, 1, 1, 1][i] < 0 ? -r - 14 : r + 32), tx = x + [0, 0, 46, 0, -34, 44, 0][i]; g.font = `600 ${Math.round(h * 0.036)}px ${FONT_B}`; g.textAlign = 'center'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(14,11,40,.92)'; g.lineWidth = 9; g.strokeText(nombre, tx, ty); g.fillStyle = '#f3ecff'; g.fillText(nombre, tx, ty);
  });
  g.textAlign = 'left'; g.fillStyle = '#e0a8ff'; g.font = `700 ${Math.round(h * 0.05)}px ${FONT_D}`; g.fillText('CARTA DE NAVEGACIÓN', w * 0.05, h * 0.12);
  g.fillStyle = 'rgba(224,214,255,.7)'; g.font = `400 ${Math.round(h * 0.03)}px ${FONT_M}`; g.fillText('La Hoja Conocida · 7 destinos', w * 0.05, h * 0.18);
  // rosa de los vientos
  g.save(); g.translate(w * 0.9, h * 0.15); g.strokeStyle = 'rgba(224,168,255,.7)'; g.lineWidth = 1.5;
  g.beginPath(); g.arc(0, 0, h * 0.07, 0, TAU); g.stroke();
  g.fillStyle = 'rgba(224,168,255,.85)'; for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(0, -h * 0.1); g.lineTo(h * 0.015, 0); g.lineTo(-h * 0.015, 0); g.closePath(); g.fill(); }
  g.restore();
  trama(g, w, h, 0.03);
}
function pintarPlano(c, layout) {
  const g = c.getContext('2d'), w = c.width, h = c.height;
  const L = layout && layout.rooms ? layout : PLANO_DEFECTO;
  const SW = L.ship?.width || 67.5, SD = L.ship?.depth || 24;
  g.fillStyle = '#123a74'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1;
  for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y < h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  const m = w * 0.06, s = Math.min((w - m * 2) / SW, (h - m * 2.6) / SD), ox = (w - SW * s) / 2, oy = m * 1.7;
  g.strokeStyle = 'rgba(235,245,255,.9)'; g.lineWidth = 2.5; g.lineJoin = 'round';
  // casco con la proa redondeada; la sala más a proa sigue la misma curva
  const proa = L.rooms.reduce((a, r) => Math.max(a, r.x + r.width), 0), nariz = (x, y, ww, hh, k) => { g.moveTo(x, y); g.lineTo(x + ww * k, y); g.bezierCurveTo(x + ww * (k + (1 - k) * 0.9), y + hh * 0.04, x + ww, y + hh * 0.26, x + ww, y + hh * 0.5); g.bezierCurveTo(x + ww, y + hh * 0.74, x + ww * (k + (1 - k) * 0.9), y + hh * 0.96, x + ww * k, y + hh); g.lineTo(x, y + hh); g.closePath(); };
  g.beginPath(); nariz(ox, oy, SW * s, SD * s, 0.86); g.stroke(); g.fillStyle = 'rgba(255,255,255,.035)'; g.fill();
  for (const [a, b] of [[0.12, 0.2], [0.8, 0.88]]) { g.strokeRect(ox - 14, oy + SD * s * a, 14, SD * s * (b - a)); }
  g.lineWidth = 1.4;
  for (const r of L.rooms) {
    const x = ox + r.x * s, y = oy + r.z * s, ww = r.width * s, hh = r.depth * s, yo = r.id === 'camarote';
    if (yo) { g.fillStyle = 'rgba(224,168,255,.28)'; g.fillRect(x, y, ww, hh); }
    g.strokeStyle = yo ? '#ffd6ff' : 'rgba(235,245,255,.75)'; if (r.x + r.width >= proa - 0.01) { g.beginPath(); nariz(x, y, ww, hh, 0.3); g.stroke(); } else g.strokeRect(x, y, ww, hh);
    if (ww > 40) {
      g.fillStyle = yo ? '#fff' : 'rgba(235,245,255,.8)'; g.textAlign = 'center';
      const fs = Math.max(9, Math.min(15, ww / 9)); g.font = `600 ${fs}px ${FONT_M}`;
      const nombre = (r.name || r.id).replace('Sala de ', '').replace(' del capitán', '').replace('Puente de mando', 'Puente').replace('Ordenador de a bordo', 'Ordenador');
      g.fillText(nombre.toUpperCase(), x + ww / 2, y + hh / 2 + fs * 0.35, ww - 6);
      if (yo) { g.font = `400 ${fs * 0.8}px ${FONT_M}`; g.fillText('estás aquí', x + ww / 2, y + hh / 2 + fs * 1.5); }
    }
  }
  g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = `700 ${Math.round(h * 0.055)}px ${FONT_D}`; g.fillText('LA MALKEVNIA', m, m * 1.1);
  g.fillStyle = 'rgba(235,245,255,.75)'; g.font = `400 ${Math.round(h * 0.03)}px ${FONT_M}`;
  g.fillText(`PLANO GENERAL · CUBIERTA PRINCIPAL · ${String(SW).replace('.', ',')} × ${SD} M`, m, h - m * 0.6);
  { // la flecha va a trazos: su signo no está en las letras de la nave
    const u = h * 0.03, x = w - m - 60, y = h - m * 0.6, a = x + g.measureText('PROA ').width; g.fillText('PROA', x, y);
    g.strokeStyle = g.fillStyle; g.lineWidth = u * 0.09; g.lineJoin = 'miter'; g.beginPath(); g.moveTo(a, y - u * 0.33); g.lineTo(a + u * 0.56, y - u * 0.33); g.moveTo(a + u * 0.33, y - u * 0.55); g.lineTo(a + u * 0.56, y - u * 0.33); g.lineTo(a + u * 0.33, y - u * 0.11); g.stroke();
  }
  trama(g, w, h, 0.03);
}
function pintarIzaro(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height, R = rng(41);
  let gr = g.createRadialGradient(w / 2, h / 2, w * 0.1, w / 2, h / 2, w * 0.7); gr.addColorStop(0, '#eedcb8'); gr.addColorStop(1, '#b89466');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(90,60,30,${R() * 0.07})`; g.fillRect(R() * w, R() * h, 2, 2); }
  // costa: polígono con ruido
  const cx = w * 0.5, cy = h * 0.615, pts = [];
  for (let i = 0; i < 80; i++) { const a = (i / 80) * TAU, r = (0.3 + 0.07 * Math.sin(a * 3 + 1) + 0.04 * Math.sin(a * 7) + (R() - 0.5) * 0.03) * w; pts.push([cx + Math.cos(a) * r * 1.12, cy + Math.sin(a) * r * 0.72]); }
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
  g.fillStyle = 'rgba(150,120,70,.25)'; g.fill(); g.strokeStyle = '#5a3d1e'; g.lineWidth = 2.2; g.stroke();
  for (let k = 1; k <= 3; k++) { g.save(); g.translate(cx, cy); g.scale(1 + k * 0.05, 1 + k * 0.08); g.translate(-cx, -cy); g.globalAlpha = 0.35 / k; g.stroke(); g.restore(); }
  // montañas, río, bosques
  g.strokeStyle = '#5a3d1e'; g.lineWidth = 1.6;
  for (let i = 0; i < 16; i++) { const x = cx - w * 0.2 + R() * w * 0.25, y = cy - h * 0.12 + R() * h * 0.15; g.beginPath(); g.moveTo(x - 9, y + 7); g.lineTo(x, y - 7); g.lineTo(x + 9, y + 7); g.stroke(); }
  g.strokeStyle = 'rgba(60,90,140,.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - w * 0.05, cy - h * 0.05); g.bezierCurveTo(cx + w * 0.05, cy + h * 0.05, cx + w * 0.1, cy + h * 0.02, cx + w * 0.3, cy + h * 0.12); g.stroke();
  g.fillStyle = 'rgba(70,90,50,.6)'; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(cx + w * 0.08 + R() * w * 0.16, cy - h * 0.02 + R() * h * 0.16, 2.5, 0, TAU); g.fill(); }
  g.fillStyle = '#5a1e1e'; g.beginPath(); g.arc(cx + w * 0.02, cy + h * 0.08, 5, 0, TAU); g.fill();
  g.fillStyle = '#3a2410'; trazo(g, 'IZARO', w / 2, h * 0.15, h * 0.11); trazo(g, 'Proyecto Arca', w / 2, h * 0.215, h * 0.05);
  // rosa de los vientos en la esquina
  g.save(); g.translate(w * 0.86, h * 0.83); g.strokeStyle = 'rgba(90,58,28,.7)'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, h * 0.06, 0, TAU); g.stroke(); g.fillStyle = 'rgba(90,58,28,.75)'; for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(0, -h * 0.085); g.lineTo(h * 0.014, 0); g.lineTo(-h * 0.014, 0); g.closePath(); g.fill(); } g.restore();
  g.strokeStyle = 'rgba(70,45,20,.6)'; g.lineWidth = 3; g.strokeRect(10, 10, w - 20, h - 20); g.lineWidth = 1; g.strokeRect(17, 17, w - 34, h - 34);
}

/* ------------------------------------------------------------------------------------------------
   Lomos y portadas de lo que hay en la balda (texto y formas; nada de carátulas reales)
   ------------------------------------------------------------------------------------------------ */
function motivo(g, x, y, w, h, item, R) {
  const col = item.color || '#5a4196', clar = luz(col, 0.45), osc = luz(col, -0.45);
  switch (hashStr(item.id) % 4) {
    case 0: for (let i = 0; i < 5; i++) { g.strokeStyle = rgba(clar, 0.5 - i * 0.08); g.lineWidth = 3; g.beginPath(); g.arc(x + w * 0.5, y + h * 0.55, w * (0.12 + i * 0.07), 0, TAU); g.stroke(); } break;
    case 1: for (let i = 0; i < 9; i++) { g.fillStyle = rgba(i % 2 ? clar : osc, 0.35); g.fillRect(x, y + h * (0.3 + i * 0.05), w, h * 0.025); } break;
    case 2: g.fillStyle = rgba(clar, 0.4); g.beginPath(); g.moveTo(x + w * 0.5, y + h * 0.3); g.lineTo(x + w * 0.85, y + h * 0.78); g.lineTo(x + w * 0.15, y + h * 0.78); g.closePath(); g.fill(); break;
    default: for (let i = 0; i < 40; i++) { g.fillStyle = rgba(clar, R() * 0.6); g.beginPath(); g.arc(x + R() * w, y + h * (0.3 + R() * 0.5), 1 + R() * 3, 0, TAU); g.fill(); }
  }
}
// Atlas de un libro (512×640): lomo [0,0,128,512] · tapa [128,0,512,512] · cantos [0,512,512,640]
function atlasLibro(item, { blu = false, esc: E = 1 } = {}) {
  const c = lienzoLeido(512 * E, 640 * E), g = c.getContext('2d'), R = rng(hashStr(item.id)), col = item.color || '#4a3480';
  const tinta = (hexNum(col) & 0xff) + ((hexNum(col) >> 8) & 0xff) + ((hexNum(col) >> 16) & 0xff) > 420 ? '#1a1024' : '#f6efff';
  g.scale(E, E);
  // tapa
  let gr = g.createLinearGradient(128, 0, 512, 512); gr.addColorStop(0, luz(col, 0.12)); gr.addColorStop(1, luz(col, -0.3));
  g.fillStyle = gr; g.fillRect(128, 0, 384, 512);
  motivo(g, 128, 0, 384, 512, item, R);
  if (blu) { g.fillStyle = '#1d4fb8'; g.fillRect(128, 0, 384, 54); g.fillStyle = '#fff'; g.font = `700 30px ${FONT_D}`; g.textAlign = 'center'; g.fillText(item.tipo === 'serie' ? 'SERIE COMPLETA' : 'BLU-RAY', 320, 38); }
  g.textAlign = 'center'; g.fillStyle = tinta;
  const titulo = item.titulo.toUpperCase();
  g.font = `700 44px ${FONT_D}`;
  const ls = lineas(g, titulo, 330).slice(0, 4);
  ls.forEach((l, i) => { textoAjustado(g, l, 330, 44, 700, FONT_D, 18); g.fillText(l, 320, (blu ? 120 : 92) + i * 50); });
  if (item.autor) { g.font = `400 24px ${FONT_B}`; g.globalAlpha = 0.85; g.fillText(item.autor, 320, 470, 340); g.globalAlpha = 1; }
  // lomo
  gr = g.createLinearGradient(0, 0, 128, 0); gr.addColorStop(0, luz(col, -0.35)); gr.addColorStop(0.5, luz(col, 0.05)); gr.addColorStop(1, luz(col, -0.35));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 512);
  if (blu) { g.fillStyle = '#1d4fb8'; g.fillRect(0, 0, 128, 70); }
  g.save(); g.translate(64, 256); g.rotate(Math.PI / 2); g.fillStyle = tinta; g.textAlign = 'center';
  const fs = textoAjustado(g, item.titulo, 400, 54, 700, FONT_B, 22); g.font = `700 ${fs}px ${FONT_B}`; g.fillText(item.titulo, 0, item.autor ? -2 : 16);
  if (item.autor) { g.globalAlpha = 0.75; const fa = textoAjustado(g, item.autor, 380, 28, 400, FONT_B, 14); g.font = `400 ${fa}px ${FONT_B}`; g.fillText(item.autor, 0, 38); }
  g.restore();
  g.fillStyle = rgba('#000000', 0.25); g.fillRect(0, 0, 128, 6); g.fillRect(0, 506, 128, 6);
  // cantos (páginas o plástico)
  g.fillStyle = blu ? '#1a3f8f' : '#efe5cf'; g.fillRect(0, 512, 512, 128);
  if (!blu) { g.strokeStyle = 'rgba(120,100,70,.25)'; for (let y = 514; y < 640; y += 3) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); } }
  contraportada(g, 256, 512, 256, 128, col, tinta, R);
  return c;
}
// Contraportada tumbada (el alto del libro va a lo largo): sinopsis en rayas y código de barras
function contraportada(g, x, y, w, h, col, tinta, R) {
  const gr = g.createLinearGradient(x, y, x + w, y); gr.addColorStop(0, luz(col, 0.05)); gr.addColorStop(1, luz(col, -0.3)); g.fillStyle = gr; g.fillRect(x, y, w, h);
  g.fillStyle = rgba(tinta, 0.5); for (let i = 0; i < 13; i++) { const l = i % 5 === 4 ? 0.35 : 0.62 + R() * 0.12; g.fillRect(x + w * 0.16 + i * w * 0.034, y + h * 0.13, w * 0.011, h * l); }
  g.fillStyle = '#fff'; g.fillRect(x + w * 0.8, y + h * 0.56, w * 0.13, h * 0.3); g.fillStyle = '#111'; for (let i = 0; i < 16; i++) if (R() < 0.62) g.fillRect(x + w * 0.815, y + h * (0.585 + i * 0.0155), w * 0.1, h * 0.009);
}
function atlasTomo(item, n, { esc: E = 1 } = {}) {
  const c = lienzoLeido(256 * E, 640 * E), g = c.getContext('2d'), col = item.color || '#592635'; g.scale(E, E);
  let gr = g.createLinearGradient(64, 0, 256, 512); gr.addColorStop(0, luz(col, 0.2)); gr.addColorStop(1, luz(col, -0.35));
  g.fillStyle = gr; g.fillRect(64, 0, 192, 512);
  g.fillStyle = '#f6efff'; g.textAlign = 'center'; g.font = `800 30px ${FONT_B}`;
  lineas(g, item.titulo.toUpperCase(), 170).slice(0, 3).forEach((l, i) => g.fillText(l, 160, 70 + i * 34));
  g.font = `800 120px ${FONT_D}`; g.globalAlpha = 0.22; g.fillText(String(n), 160, 330); g.globalAlpha = 1;
  if (TRAZOS[item.original]) trazo(g, item.original, 160, 470, 26, 180); else if (item.original) { g.font = `600 26px ${FONT_B}`; g.fillText(item.original, 160, 470, 180); }
  // lomo vertical: título, tomo y autor
  gr = g.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, luz(col, -0.3)); gr.addColorStop(0.5, luz(col, 0.12)); gr.addColorStop(1, luz(col, -0.3));
  g.fillStyle = gr; g.fillRect(0, 0, 64, 512);
  g.fillStyle = '#fff'; g.fillRect(0, 18, 64, 52); g.fillStyle = luz(col, -0.4); g.font = `800 36px ${FONT_B}`; g.fillText(String(n), 32, 58);
  g.save(); g.translate(32, 290); g.rotate(Math.PI / 2); g.fillStyle = '#fff';
  const fs = textoAjustado(g, item.titulo, 380, 34, 800, FONT_B, 14); g.font = `800 ${fs}px ${FONT_B}`; g.fillText(item.titulo, 0, 4);
  g.restore();
  g.fillStyle = '#eee5d2'; g.fillRect(0, 512, 256, 128);
  g.strokeStyle = 'rgba(120,100,70,.25)'; for (let y = 514; y < 640; y += 3) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); }
  contraportada(g, 128, 512, 128, 128, col, '#f6efff', rng(hashStr(item.id) + n));
  return c;
}
// Caja de juego tumbada (512×640): tapa [0,0,512,512] · cantos [0,512,512,640]
function atlasCaja(item, { esc: E = 1 } = {}) {
  const c = lienzoLeido(512 * E, 640 * E), g = c.getContext('2d'), R = rng(hashStr(item.id) + 7), col = item.color || '#3a5f8f';
  g.scale(E, E); let gr = g.createLinearGradient(0, 0, 512, 512); gr.addColorStop(0, luz(col, 0.25)); gr.addColorStop(1, luz(col, -0.35));
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  if (item.id === 'cryptid') {
    // rejilla de hexágonos
    g.strokeStyle = rgba('#d9fff0', 0.35); g.lineWidth = 2;
    const r = 26;
    for (let row = 0; row < 12; row++) for (let q = 0; q < 12; q++) {
      const x = q * r * 1.5 + 20, y = row * r * 1.732 + (q % 2) * r * 0.866 + 160; if (y > 500) continue;
      g.beginPath(); for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.stroke();
      if (R() < 0.07) { g.fillStyle = rgba('#ffe9a8', 0.5); g.fill(); }
    }
  } else {
    // olas y velas
    for (let i = 0; i < 8; i++) { g.strokeStyle = rgba('#e8f4ff', 0.18 + i * 0.03); g.lineWidth = 3; g.beginPath(); for (let x = 0; x <= 512; x += 8) { const y = 300 + i * 26 + Math.sin(x / 40 + i) * 8; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    for (const [x, y, s] of [[150, 250, 1], [330, 220, 0.75], [420, 300, 0.55]]) { g.fillStyle = rgba('#f6f0e2', 0.85); g.beginPath(); g.moveTo(x, y - 90 * s); g.lineTo(x + 60 * s, y); g.lineTo(x, y); g.closePath(); g.fill(); g.fillStyle = rgba('#2a1a10', 0.8); g.fillRect(x - 40 * s, y, 100 * s, 14 * s); }
  }
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 30, 512, 110);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `800 72px ${FONT_D}`; textoAjustado(g, item.titulo.toUpperCase(), 460, 72, 800, FONT_D, 24);
  g.fillText(item.titulo.toUpperCase(), 256, 110);
  // canto con el título
  g.fillStyle = luz(col, -0.25); g.fillRect(0, 512, 512, 128);
  g.fillStyle = '#fff'; g.font = `800 64px ${FONT_D}`; textoAjustado(g, item.titulo.toUpperCase(), 470, 64, 800, FONT_D, 20); g.fillText(item.titulo.toUpperCase(), 256, 598);
  return c;
}

// Sputnik, el gato de a bordo, con su traje: la foto enmarcada de la balda
function pintarSputnik(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height, R = rng(64), cx = w * 0.5, cy = h * 0.56, r = h * 0.3;
  const gr = g.createRadialGradient(cx, cy, r * 0.4, cx, cy, w * 0.75); gr.addColorStop(0, '#5a3f96'); gr.addColorStop(0.6, '#2c1c57'); gr.addColorStop(1, '#130c2b'); g.fillStyle = gr; g.fillRect(0, 0, w, h); estrellas(g, w, h, 70, R, h * 0.8);
  // traje
  g.fillStyle = '#7565b8'; g.beginPath(); g.ellipse(cx, h * 1.12, r * 1.45, r * 0.95, 0, 0, TAU); g.fill(); g.fillStyle = '#8d7ecb'; g.beginPath(); g.ellipse(cx, cy + r * 0.93, r * 0.98, r * 0.24, 0, 0, TAU); g.fill(); g.fillStyle = '#503f97'; g.beginPath(); g.ellipse(cx, cy + r * 0.9, r * 0.8, r * 0.14, 0, 0, TAU); g.fill();
  g.fillStyle = '#b85a8d'; g.beginPath(); g.arc(cx + r * 0.62, h * 0.95, r * 0.13, 0, TAU); g.fill();
  // orejas y cabeza
  for (const s of [-1, 1]) { g.fillStyle = '#a79a96'; g.beginPath(); g.moveTo(cx + s * r * 0.95, cy - r * 0.25); g.quadraticCurveTo(cx + s * r * 1.02, cy - r * 1.2, cx + s * r * 0.8, cy - r * 1.24); g.quadraticCurveTo(cx + s * r * 0.45, cy - r * 1.05, cx + s * r * 0.2, cy - r * 0.8); g.closePath(); g.fill(); g.fillStyle = '#a86a86'; g.beginPath(); g.moveTo(cx + s * r * 0.82, cy - r * 0.5); g.quadraticCurveTo(cx + s * r * 0.88, cy - r * 1.0, cx + s * r * 0.76, cy - r * 1.04); g.quadraticCurveTo(cx + s * r * 0.55, cy - r * 0.92, cx + s * r * 0.42, cy - r * 0.74); g.closePath(); g.fill(); }
  const gc = g.createRadialGradient(cx - r * 0.3, cy - r * 0.4, r * 0.1, cx, cy, r * 1.1); gc.addColorStop(0, '#c2b5ae'); gc.addColorStop(1, '#8d7f80'); g.fillStyle = gc; g.beginPath(); g.ellipse(cx, cy, r * 1.04, r * 0.88, 0, 0, TAU); g.fill();
  // cara
  for (const s of [-1, 1]) { g.fillStyle = '#1c1428'; g.beginPath(); g.ellipse(cx + s * r * 0.42, cy - r * 0.02, r * 0.15, r * 0.2, 0, 0, TAU); g.fill(); g.fillStyle = '#e8e0f0'; g.beginPath(); g.arc(cx + s * r * 0.42 - r * 0.05, cy - r * 0.1, r * 0.055, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,140,180,.35)'; g.beginPath(); g.ellipse(cx + s * r * 0.68, cy + r * 0.3, r * 0.16, r * 0.09, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(120,100,120,.6)'; g.lineWidth = Math.max(1, r * 0.018); for (const k of [-0.05, 0.08, 0.2]) { g.beginPath(); g.moveTo(cx + s * r * 0.5, cy + r * (0.3 + k * 0.4)); g.lineTo(cx + s * r * 1.22, cy + r * (0.22 + k)); g.stroke(); } }
  g.fillStyle = '#b85f7d'; g.beginPath(); g.moveTo(cx - r * 0.085, cy + r * 0.2); g.lineTo(cx + r * 0.085, cy + r * 0.2); g.lineTo(cx, cy + r * 0.3); g.closePath(); g.fill(); g.strokeStyle = '#6b4a5e'; g.lineWidth = Math.max(1.2, r * 0.03); for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * r * 0.11, cy + r * 0.32, r * 0.11, s > 0 ? 0.3 : 0.2, s > 0 ? Math.PI - 0.2 : Math.PI - 0.3); g.stroke(); }
  // brillo del casco
  g.strokeStyle = 'rgba(170,160,215,.4)'; g.lineWidth = r * 0.05; g.beginPath(); g.arc(cx, cy - r * 0.05, r * 1.42, 0, TAU); g.stroke(); g.strokeStyle = 'rgba(210,205,240,.4)'; g.lineWidth = r * 0.09; g.lineCap = 'round'; g.beginPath(); g.arc(cx, cy - r * 0.05, r * 1.28, -2.5, -1.95); g.stroke();
  g.fillStyle = 'rgba(255,190,120,.08)'; g.fillRect(0, 0, w, h);
}
