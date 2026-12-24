// ============================================================ HUD (scoped DOM + CSS). Layout classes (uv-phone, uv-land, uv-short, uv-compact, uv-hint-up)
// are set from the size of the container, not of the window, so it also fits when embedded.
const CSS = `
.uv-root{position:absolute;inset:0;pointer-events:none;overflow:hidden;font-family:"Exo 2","Segoe UI",system-ui,sans-serif;color:#e9e2ff;-webkit-font-smoothing:antialiased;
  --uv-glass:rgba(18,12,36,.72);--uv-edge:rgba(170,140,255,.28);--uv-ink:#e9e2ff;--uv-dim:#a99cd6;--uv-lilac:#b59bff;--uv-cyan:#7fd6ff;--uv-dock-h:56px;
  --uv-display:"Orbitron","Exo 2","Segoe UI",system-ui,sans-serif;--uv-data:"JetBrains Mono",ui-monospace,Consolas,monospace;
  --uv-t:env(safe-area-inset-top,0px);--uv-b:env(safe-area-inset-bottom,0px);--uv-l:max(18px,env(safe-area-inset-left,0px));--uv-r:max(18px,env(safe-area-inset-right,0px))}
.uv-root *{box-sizing:border-box}
.uv-root[hidden],.uv-root [hidden]{display:none!important}
.uv-hud{position:absolute;inset:0;pointer-events:none;transition:opacity .6s ease,visibility 0s}
.uv-hud.uv-off{opacity:0;visibility:hidden;transition:opacity .6s ease,visibility 0s .6s}
.uv-hud>*{pointer-events:auto}
.uv-glass{background:var(--uv-glass);border:1px solid var(--uv-edge);backdrop-filter:blur(14px) saturate(1.3);-webkit-backdrop-filter:blur(14px) saturate(1.3);border-radius:14px}
.uv-brand{position:absolute;top:calc(18px + var(--uv-t));left:var(--uv-l);display:flex;flex-direction:column;gap:4px;pointer-events:none!important}
.uv-brand b{font-family:var(--uv-display);font-weight:700;font-size:13px;letter-spacing:.28em;text-shadow:0 0 18px rgba(185,156,255,.6)}
.uv-brand span{font-family:var(--uv-data);font-size:11px;color:var(--uv-dim);letter-spacing:.08em}
.uv-card{position:absolute;left:var(--uv-l);bottom:calc(34px + var(--uv-dock-h) + var(--uv-b));width:min(380px,calc(100% - 36px));padding:18px 20px 16px;transition:opacity .7s ease,transform .7s ease}
.uv-card.uv-hide{opacity:0;transform:translateY(14px);pointer-events:none;visibility:hidden;transition:opacity .7s ease,transform .7s ease,visibility 0s .7s}
.uv-tipo{font-family:var(--uv-data);font-weight:600;font-size:11px;letter-spacing:.22em;text-transform:uppercase;color:var(--uv-dim)}
.uv-card h1{font-family:var(--uv-display);font-weight:700;font-size:clamp(22px,3.2vw,34px);letter-spacing:.05em;margin:6px 0 8px;text-wrap:balance;text-shadow:0 0 30px rgba(185,156,255,.45)}
.uv-card p{margin:0 0 12px;font-size:15px;line-height:1.5;color:#d7cff0}
.uv-card dl{display:grid;grid-template-columns:auto 1fr;gap:4px 14px;margin:0;font-family:var(--uv-data);font-size:12px}
.uv-card dt{color:var(--uv-dim)}
.uv-card dd{margin:0;font-variant-numeric:tabular-nums}
.uv-star{margin-top:12px;display:flex;align-items:center;gap:8px;font-family:var(--uv-data);font-size:11px;color:var(--uv-dim);letter-spacing:.06em}
.uv-star i{width:9px;height:9px;border-radius:50%;box-shadow:0 0 10px currentColor;background:currentColor}
.uv-route{position:absolute;right:var(--uv-r);top:calc(18px + var(--uv-t));padding:12px 10px;display:flex;flex-direction:column;gap:2px;transition:opacity .8s ease}
.uv-route h2{font-family:var(--uv-data);font-weight:600;font-size:10px;letter-spacing:.22em;color:var(--uv-dim);margin:0 8px 6px;text-transform:uppercase}
.uv-route button{all:unset;box-sizing:border-box;width:100%;cursor:pointer;display:flex;align-items:center;gap:10px;padding:6px 8px;border-radius:8px;font-size:13px;color:var(--uv-dim);letter-spacing:.04em}
.uv-route button:hover{background:rgba(185,156,255,.1);color:var(--uv-ink)}
.uv-route button:focus-visible,.uv-dock button:focus-visible{outline:2px solid var(--uv-cyan);outline-offset:2px}
.uv-route button i{width:8px;height:8px;border-radius:50%;border:1px solid currentColor;flex:none}
.uv-route button.uv-on{color:var(--uv-ink)}
.uv-route button.uv-on i{background:var(--uv-lilac);border-color:var(--uv-lilac);box-shadow:0 0 10px var(--uv-lilac)}
.uv-route button.uv-next i{border-color:var(--uv-cyan);box-shadow:0 0 8px var(--uv-cyan)}
.uv-dock{position:absolute;left:0;right:0;margin:0 auto;width:max-content;max-width:calc(100% - 36px);bottom:calc(18px + var(--uv-b));display:flex;gap:6px;padding:7px;overflow:hidden;transition:opacity .8s ease}
.uv-dock button{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:40px;font:600 12px var(--uv-data);letter-spacing:.06em;padding:0 13px;border:1px solid transparent;border-radius:999px;color:var(--uv-ink);white-space:nowrap;flex:0 0 auto}
.uv-dock svg{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
.uv-dock button:hover{background:rgba(181,155,255,.14);border-color:var(--uv-edge)}
.uv-dock button[aria-pressed="true"]{background:rgba(181,155,255,.16);border-color:var(--uv-lilac);color:var(--uv-cyan)}
.uv-dock button[aria-pressed="false"] .uv-wave{opacity:.25}
.uv-dock .uv-main{background:var(--uv-lilac);border-color:var(--uv-lilac);color:#07050f;box-shadow:0 0 18px rgba(181,155,255,.4);flex-direction:row-reverse}
.uv-dock .uv-main:hover{background:#c7b4ff;border-color:#c7b4ff}
.uv-warp{position:absolute;left:50%;top:16%;transform:translateX(-50%);width:max-content;max-width:calc(100% - 36px);text-align:center;pointer-events:none!important;opacity:0;transition:opacity .5s}
.uv-warp.uv-on{opacity:1}
.uv-warp::before{content:"";position:absolute;inset:-26px -70px;z-index:-1;background:radial-gradient(closest-side,rgba(8,4,22,.74),rgba(8,4,22,.5) 55%,transparent)}
.uv-warp .uv-k{font-family:var(--uv-data);font-weight:600;font-size:11px;letter-spacing:.3em;margin-right:-.3em;color:var(--uv-cyan)}
.uv-warp .uv-d{font-family:var(--uv-display);font-weight:700;font-size:clamp(18px,2.6vw,26px);letter-spacing:.12em;margin-top:8px;text-shadow:0 0 24px rgba(127,227,255,.6)}
.uv-warp .uv-s{font-family:var(--uv-data);font-size:12px;color:var(--uv-ink);opacity:.8;margin-top:6px;font-variant-numeric:tabular-nums}
.uv-hint{position:absolute;right:var(--uv-r);bottom:calc(24px + var(--uv-b));font-family:var(--uv-data);font-size:11px;color:var(--uv-dim);text-align:right;line-height:1.7;pointer-events:none!important;transition:opacity .8s ease}
.uv-intro{position:absolute;inset:0;display:grid;place-items:center;pointer-events:auto;background:radial-gradient(ellipse at 50% 55%,rgba(24,10,54,.28),rgba(8,4,20,.62) 55%,rgba(5,3,12,.92));transition:opacity 1.2s ease;padding:0 max(16px,env(safe-area-inset-right,0px)) 0 max(16px,env(safe-area-inset-left,0px))}
.uv-intro.uv-gone{opacity:0;pointer-events:none}
.uv-intro .uv-box{text-align:center;max-width:560px;display:flex;flex-direction:column;align-items:center;gap:18px}
.uv-intro .uv-k{font-family:var(--uv-data);font-weight:600;font-size:11px;letter-spacing:.3em;margin-right:-.3em;color:var(--uv-dim)}
.uv-intro h1{font-family:var(--uv-display);font-weight:700;font-size:clamp(28px,5.6vw,54px);letter-spacing:.06em;margin:0;line-height:1.1;text-wrap:balance;background:linear-gradient(180deg,#fff,#b9a6ff);-webkit-background-clip:text;background-clip:text;color:transparent}
.uv-intro p{margin:0;color:#dcd4f4;font-size:16px;line-height:1.55;text-wrap:balance}
.uv-bar{width:min(320px,80vw);height:2px;background:rgba(185,156,255,.15);border-radius:2px;overflow:hidden}
.uv-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--uv-lilac),var(--uv-cyan));transition:width .3s;box-shadow:0 0 12px var(--uv-lilac)}
.uv-status{font-family:var(--uv-data);font-size:12px;color:var(--uv-dim);min-height:1.4em}
.uv-go{all:unset;cursor:pointer;font:700 14px var(--uv-display);letter-spacing:.14em;text-transform:uppercase;color:#07050f;background:var(--uv-lilac);padding:14px 26px;border-radius:999px;box-shadow:0 0 24px rgba(181,155,255,.5);transition:background .3s,box-shadow .3s,opacity .4s}
.uv-go:hover{background:#c7b4ff;box-shadow:0 0 30px rgba(181,155,255,.6)}
.uv-go:disabled{opacity:.3;cursor:default}
.uv-go:focus-visible{outline:2px solid var(--uv-cyan);outline-offset:3px}
.uv-compact .uv-dock{gap:2px;padding:5px}
.uv-compact .uv-dock button{padding:0;width:46px;min-width:32px;min-height:42px;flex:0 1 46px}
.uv-compact .uv-dock button span,.uv-compact .uv-hint{display:none}
.uv-compact .uv-dock svg{width:20px;height:20px}
.uv-phone .uv-route,.uv-land .uv-route{display:none}
.uv-short .uv-card{padding:14px 16px}
.uv-short .uv-card p{display:none}
.uv-more{display:none}
.uv-phone .uv-more,.uv-land .uv-more{all:unset;box-sizing:border-box;cursor:pointer;position:absolute;top:6px;right:6px;width:44px;height:44px;display:grid;place-items:center;border-radius:10px;color:var(--uv-lilac)}
.uv-more:focus-visible{outline:2px solid var(--uv-cyan)}
.uv-more svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;transition:transform .3s}
.uv-open .uv-more svg{transform:rotate(180deg)}
.uv-phone .uv-card,.uv-land .uv-card{overflow:auto;padding:14px 16px;scrollbar-width:none}
.uv-phone .uv-card{bottom:calc(30px + var(--uv-dock-h) + var(--uv-b));max-height:calc(100% - 112px - var(--uv-dock-h) - var(--uv-b) - var(--uv-t))}
.uv-land .uv-card{top:calc(56px + var(--uv-t));bottom:auto;width:min(330px,46%);max-height:calc(100% - 86px - var(--uv-dock-h) - var(--uv-b) - var(--uv-t))}
.uv-phone .uv-card h1,.uv-land .uv-card h1{font-size:22px;margin:4px 40px 6px 0}
.uv-phone .uv-tipo,.uv-land .uv-tipo{margin-right:44px}
.uv-phone .uv-card p,.uv-land .uv-card p{font-size:14px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;margin:0}
.uv-open.uv-phone .uv-card p,.uv-open.uv-land .uv-card p{-webkit-line-clamp:unset;margin:0 0 12px}
.uv-phone:not(.uv-open) .uv-card dl,.uv-phone:not(.uv-open) .uv-star,.uv-land:not(.uv-open) .uv-card dl,.uv-land:not(.uv-open) .uv-star{display:none}
.uv-warp .uv-bar{display:none;width:200px;margin:14px auto 0}
.uv-loading .uv-warp .uv-bar{display:block}
.uv-loading .uv-hint,.uv-loading .uv-route{opacity:0;visibility:hidden}
.uv-loading .uv-dock button:is([data-k="prev"],[data-k="next"],[data-k="auto"],[data-k="ship"]){opacity:.35;pointer-events:none}
.uv-hint-up .uv-hint{bottom:calc(36px + var(--uv-dock-h) + var(--uv-b))}
.uv-learned .uv-hint{opacity:0}
.uv-idle .uv-route:not(:focus-within),.uv-idle .uv-dock:not(:focus-within),.uv-idle .uv-hint{opacity:0}
@media (prefers-reduced-motion:reduce){.uv-card,.uv-hud,.uv-intro,.uv-dock,.uv-route{transition:none!important}}
`;
const ICON = {
  exit: '<path d="M10.5 6 4.5 12l6 6M5 12h14.5"/>',
  prev: '<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>',
  next: '<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>',
  auto: '<circle cx="12" cy="12" r="8.5"/><path d="m10 8.6 5.4 3.4-5.4 3.4z" fill="currentColor"/>',
  ship: '<path d="M12 3c2.9 2.5 4.2 5.8 4.2 9.4L14.6 17H9.4l-1.6-4.6C7.8 8.8 9.1 5.5 12 3Z"/><path d="m7.9 12.6-3 3.2V19l4.3-1.8M16.1 12.6l3 3.2V19l-4.3-1.8M12 19.2V21"/><circle cx="12" cy="10" r="1.5"/>',
  snd: '<path d="M4.5 9.5v5h3.3L12 18V6L7.8 9.5H4.5Z"/><path class="uv-wave" d="M15.2 9.2a4 4 0 0 1 0 5.6M17.8 6.7a7.5 7.5 0 0 1 0 10.6"/>',
  fs: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
};
const btn = (k, label, title, aria, extra = '') => `<button type="button" data-k="${k}" title="${title}" aria-label="${aria}"${extra}><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg><span>${label}</span></button>`;
const HUD_HTML = (withExit, withIntro) => `
<div class="uv-hud${withIntro ? ' uv-off' : ''}" data-k="hud">
  <div class="uv-brand"><b>LA MALKEVNIA</b><span data-k="coords">Diario de navegación · rumbo libre</span></div>
  <nav class="uv-route uv-glass" aria-label="Ruta"><h2>Ruta de navegación</h2><div data-k="route"></div></nav>
  <section class="uv-card uv-glass uv-hide" data-k="card" aria-live="polite">
    <button type="button" class="uv-more" data-k="more" aria-expanded="false" aria-label="Ficha completa"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 15 6-6 6 6"/></svg></button>
    <div class="uv-tipo" data-k="tipo"></div><h1 data-k="nombre"></h1><p data-k="desc"></p><dl data-k="datos"></dl>
    <div class="uv-star" data-k="star"><i></i><span></span></div>
  </section>
  <div class="uv-warp" data-k="warp"><div class="uv-k" data-k="warpK">SALTO HIPERESPACIAL</div><div class="uv-d" data-k="warpTo"></div><div class="uv-s" data-k="warpS"></div><div class="uv-bar"><i data-k="lbar"></i></div></div>
  <div class="uv-dock uv-glass" role="toolbar" aria-label="Controles de vuelo" data-k="dock">
    ${withExit ? btn('exit', 'Volver a la nave', 'Volver a la nave (Esc)', 'Volver a la nave') : ''}
    ${btn('prev', 'Anterior', 'Mundo anterior (←)', 'Mundo anterior')}
    ${btn('next', 'Siguiente', 'Siguiente mundo (→)', 'Siguiente mundo', ' class="uv-main"')}
    ${btn('auto', 'Piloto automático', 'Recorrido automático (espacio)', 'Piloto automático', ' aria-pressed="false"')}
    ${btn('ship', 'Nave', 'Mostrar u ocultar la nave (N)', 'Nave', ' aria-pressed="true"')}
    ${btn('snd', 'Sonido', 'Sonido ambiente (M)', 'Sonido', ' aria-pressed="false"')}
    ${btn('fs', 'Pantalla completa', 'Pantalla completa (F)', 'Pantalla completa')}
  </div>
  <div class="uv-hint" data-k="hint">Arrastra para mirar · rueda para acercarte<br>← → cambia de rumbo · H oculta la interfaz</div>
</div>
${withIntro ? `<div class="uv-intro" data-k="intro"><div class="uv-box">
  <div class="uv-k">BITÁCORA DE LA MALKEVNIA</div>
  <h1>Viaje por el universo</h1>
  <p>Siete mundos que no salen en ningún mapa. Una nave, el silencio del espacio y todo el tiempo del cosmos.</p>
  <div class="uv-bar"><i data-k="bar"></i></div>
  <div class="uv-status" data-k="status" role="status">Preparando la nave…</div>
  <button type="button" class="uv-go" data-k="go" disabled>Encender motores</button>
</div></div>` : ''}`;

function ensureFonts() {   // the ship already brings them when we are inside it
  if (document.querySelector('link[data-uv-fonts],link[href*="Orbitron"][href*="Exo+2"]')) return;
  const l = document.createElement('link');
  l.rel = 'stylesheet'; l.dataset.uvFonts = '1';
  l.href = 'https://fonts.googleapis.com/css2?family=Orbitron:wght@700&family=Exo+2:wght@400;600&family=JetBrains+Mono:wght@400;600&display=swap';
  document.head.appendChild(l);
}

// ============================================================ ambient sound: a slow drone whose chord changes with each world, plus engine noise
function startAudio() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  const ac = new AC();
  const master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination);
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.Q.value = 0.6; lp.connect(master);
  const delay = ac.createDelay(2); delay.delayTime.value = 0.9; const fb = ac.createGain(); fb.gain.value = 0.45;
  delay.connect(fb); fb.connect(delay); delay.connect(lp);
  const hz = (semi) => 55 * Math.pow(2, semi / 12);
  const voices = [0, 7, 12, 19, 24, 28].map((semi, i) => [-6, 6].map((det) => {
    const o = ac.createOscillator(); o.type = i < 2 ? 'sine' : 'triangle'; o.frequency.value = hz(semi); o.detune.value = det + i;
    const g = ac.createGain(); g.gain.value = 0.05 / (1 + i * 0.6);
    const lfo = ac.createOscillator(); lfo.frequency.value = 0.03 + i * 0.017; const lg = ac.createGain(); lg.gain.value = g.gain.value * 0.8;
    lfo.connect(lg); lg.connect(g.gain); lfo.start();
    o.connect(g); g.connect(lp); g.connect(delay); o.start();
    return o;
  }));
  const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = buf.getChannelData(0);
  let b = 0; for (let i = 0; i < d.length; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = b * 3; }
  const noise = ac.createBufferSource(); noise.buffer = buf; noise.loop = true;
  const nf = ac.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 300; nf.Q.value = 0.8;
  const ng = ac.createGain(); ng.gain.value = 0.0;
  noise.connect(nf); nf.connect(ng); ng.connect(master); noise.start();
  master.gain.setTargetAtTime(0.55, ac.currentTime, 2.0);
  return { ac, master, lp, nf, ng, setChord(semis) { voices.forEach((pair, i) => pair.forEach((o) => o.frequency.setTargetAtTime(hz(semis[i] ?? 0), ac.currentTime, 1.6))); } };
}

