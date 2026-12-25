// hud.js · HUD del casco del traje (DOM + CSS + SVG) · La Malkevnia · paseo espacial
// API (CONTRATO.md §6):
//   const hud = createHUD({ container, opts })
//   hud.update(dt, { eva: eva.state, tasks, camera, markers, ubicacion })
//   hud.message(texto, { de, ms }) · hud.toast(texto) · hud.toggleHelp() · hud.setHelp(b)
//   hud.guia(ms) (tira de controles) · hud.onExit(fn) → off · hud.setLocked(b) · hud.setVisible(b) · hud.fade(0..1, ms) → Promise · hud.espera(texto | null) · hud.dispose()
// opts: { onRequestLock(), onToggle('asistencia' | 'linterna' | 'camara'), touch: 'auto' | true | false, ubicacion }
// Todo el DOM cuelga de un solo nodo .pe-root (prefijo pe-) con su <style> dentro. Sin requestAnimationFrame propio:
// lo que se anima en JS avanza en update(dt); lo demás son transiciones CSS.

const SVGNS = 'http://www.w3.org/2000/svg';
let UID = 0;

// Nombre del botón táctil que corresponde a cada tecla (controles-moviles)
const TOUCH_NAME = { E: 'Usar', clic: 'Usar', F: 'Agarrar', X: 'Frenar', R: 'Cable', V: 'Cámara', Espacio: 'Subir', 'Mayús': 'Bajar' };
const KEY_RE = /(^|\s)(E|F|R|X|L|V|T|H|Z|C|Espacio|Mayús|clic)(?=\s|$|[.,;:·)])/;

const PHASE_TXT = { despresurizando: 'Esclusa · despresurizando', presurizando: 'Esclusa · presurizando', fin: 'A bordo' }, PHASE_CORTO = { despresurizando: 'Despresurizando', presurizando: 'Presurizando', fin: 'A bordo' };
const SPEAKER = { ordenador: 'c', puente: 'l' };

function isTouchDevice() {
  if (typeof window === 'undefined') return false;
  const mq = q => window.matchMedia?.(q).matches;
  const hover = mq('(hover: hover)');
  return !!(mq('(pointer: coarse)') || (mq('(any-pointer: coarse)') && !hover) || (navigator.maxTouchPoints > 0 && !hover));
}

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const fx = (v, d = 1) => v.toFixed(d).replace('.', ',').replace('-', '−');
const mmss = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(r).padStart(2, '0'); };
const dist = m => (m >= 1000 ? fx(m / 1000, 1) + ' km' : m >= 10 ? Math.round(m) + ' m' : fx(m, 1) + ' m');
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rgb = c => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
const C_LILAC = [185, 156, 255], C_CYAN = [127, 227, 255], C_AMBER = [255, 194, 122], C_ROSE = [255, 106, 213];

const CSS = `
.pe-root{position:absolute;inset:0;pointer-events:none!important;overflow:hidden;font-family:var(--f-body,"Exo 2","Segoe UI",system-ui,sans-serif);color:var(--pe-ink);-webkit-font-smoothing:antialiased;line-height:1.25;text-rendering:optimizeLegibility;
  --pe-ink:#efe9ff;--pe-dim:#cbc1e8;--pe-mute:rgba(203,193,232,.80);--pe-lilac:var(--accent,#b59bff);--pe-cyan:var(--glow,#7fd6ff);--pe-amber:#ffc27a;--pe-rose:#ff6ad5;--pe-violet:#7a4fd0;
  --pe-edge:rgba(196,172,255,.17);--pe-display:var(--f-display,"Orbitron","Exo 2",system-ui,sans-serif);--pe-data:var(--f-mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);   /* las letras de la nave */
  --pe-t:calc(16px + env(safe-area-inset-top,0px));--pe-b:calc(16px + env(safe-area-inset-bottom,0px));
  --pe-l:max(20px,calc(env(safe-area-inset-left,0px) + 12px));--pe-r:max(20px,calc(env(safe-area-inset-right,0px) + 12px))}
.pe-root *{box-sizing:border-box}
.pe-root [hidden]{display:none!important}
.pe-hud{position:absolute;inset:0;z-index:5;pointer-events:none;transition:opacity .45s ease,visibility 0s linear 0s}
.pe-root.pe-hide .pe-hud,.pe-root.pe-hide .pe-help,.pe-root.pe-hide .pe-lock{opacity:0;visibility:hidden;transition:opacity .45s ease,visibility 0s linear .45s}
.pe-hud button,.pe-help button,.pe-lock button{pointer-events:auto}

/* visera */
.pe-frame{position:absolute;inset:0;width:100%;height:100%;overflow:visible;will-change:transform}
.pe-vig{position:absolute;inset:0;background:radial-gradient(ellipse 75% 70% at 50% 48%,transparent 58%,rgba(8,4,20,.20) 82%,rgba(6,3,16,.38) 100%)}
.pe-flt{position:absolute;inset:0;will-change:transform;text-shadow:0 0 9px rgba(170,140,255,.30),0 1px 2px rgba(4,2,12,.8)}
.pe-marks{position:absolute;inset:0}

/* vidrio: sin desenfoque de fondo (sobre WebGL se repinta en cada fotograma) */
.pe-glass{background:linear-gradient(180deg,rgba(20,12,44,.66),rgba(9,5,24,.60));border:1px solid var(--pe-edge);border-radius:14px;box-shadow:0 0 22px rgba(120,90,220,.10)}
/* proyección en el visor: sin caja; una veladura de borde difuso para leer sobre el casco blanco y dos trazos en la esquina */
.pe-proy::before,.pe-vel::before{content:"";position:absolute;inset:6px 8px;z-index:-1;pointer-events:none;border-radius:26px;background:rgba(7,3,18,.72);box-shadow:0 0 38px 22px rgba(7,3,18,.72)}
.pe-proy::after{content:"";position:absolute;top:-4px;bottom:-4px;width:18px;border:1px solid rgba(206,186,255,.62);pointer-events:none;
  -webkit-mask:linear-gradient(180deg,#000 0,#000 8px,transparent 34px,transparent calc(100% - 34px),#000 calc(100% - 8px));mask:linear-gradient(180deg,#000 0,#000 8px,transparent 34px,transparent calc(100% - 34px),#000 calc(100% - 8px))}
.pe-vel::before{inset:12px 22px;border-radius:20px;background:rgba(7,3,18,.62);box-shadow:0 0 28px 16px rgba(7,3,18,.62)}
.pe-izq::after{left:-2px;border-right:0;border-radius:14px 0 0 14px}
.pe-der::after{right:-2px;border-left:0;border-radius:0 14px 14px 0}
.pe-lbl{font-family:var(--pe-data);font-size:10px;letter-spacing:.1em;text-transform:uppercase;color:var(--pe-dim);white-space:nowrap}
.pe-val{font-family:var(--pe-data);font-size:13px;color:var(--pe-ink);font-variant-numeric:tabular-nums;white-space:nowrap;flex:none}
.pe-mute{font-family:var(--pe-data);font-size:10px;color:var(--pe-mute);letter-spacing:.04em;white-space:nowrap}
.pe-h{margin:0 0 9px;font-family:var(--pe-data);font-weight:400;font-size:9.5px;letter-spacing:.24em;color:#cdb9ff;text-transform:uppercase;display:flex;align-items:center;gap:8px;white-space:nowrap}
.pe-h::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,rgba(185,156,255,.35),transparent)}

/* cabecera */
.pe-brand{position:absolute;top:var(--pe-t);left:var(--pe-l);display:flex;flex-direction:column;gap:4px;max-width:calc(100% - 260px)}
.pe-title{font-family:var(--pe-display);font-size:11.5px;letter-spacing:.3em;line-height:1.5;text-shadow:0 0 18px rgba(185,156,255,.55),0 1px 6px rgba(4,2,12,.7)}
.pe-title b{font-weight:400}
.pe-title em{font-style:normal;color:var(--pe-dim)}
.pe-title .pe-sep{color:var(--pe-lilac);margin:0 .7em 0 .4em}
.pe-loc{font-family:var(--pe-data);font-size:11px;color:var(--pe-dim);letter-spacing:.06em;text-shadow:0 1px 6px rgba(4,2,12,.8)}
.pe-clock{font-family:var(--pe-data);font-size:11px;letter-spacing:.06em;color:var(--pe-mute);display:flex;gap:10px;text-shadow:0 1px 6px rgba(4,2,12,.8)}
.pe-clock b{flex:none;font-weight:500;color:var(--pe-cyan);font-variant-numeric:tabular-nums}
.pe-loc,.pe-clock span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* la misma píldora que «Volver a la nave» en los demás modos, sin desenfoque (ver .pe-glass) */
.pe-root .pe-exit{all:unset;box-sizing:border-box;position:absolute;top:var(--pe-t);right:var(--pe-r);display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:36px;padding:0 16px;border-radius:999px;pointer-events:auto;cursor:pointer;
  border:1px solid var(--line,rgba(170,140,255,.28));background:var(--panel,rgba(18,12,36,.72));color:var(--text,#e9e2ff);font:600 12px/1 var(--pe-data);letter-spacing:.06em;white-space:nowrap;transition:color .25s,border-color .25s}
.pe-root .pe-exit:hover{border-color:var(--pe-lilac);color:var(--pe-cyan)}
.pe-root .pe-exit:focus-visible,.pe-tasks-h:focus-visible,.pe-help-x:focus-visible,.pe-lockc:focus-visible{outline:1px solid var(--pe-cyan);outline-offset:3px}
.pe-modes{position:absolute;top:calc(var(--pe-t) + 52px);right:var(--pe-r);display:flex;flex-direction:column;align-items:flex-end;gap:7px;padding-right:4px}
.pe-tog,.pe-est{display:contents}
.pe-chip{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent;display:inline-flex;align-items:center;gap:8px;font-family:var(--pe-data);font-size:10px;letter-spacing:.12em;color:rgba(190,180,220,.72);white-space:nowrap;transition:color .3s,opacity .3s}
.pe-chip i{order:3;width:7px;height:7px;border-radius:50%;border:1px solid currentColor;transition:background .3s,box-shadow .3s}
.pe-chip kbd,.pe-guia kbd{display:inline-grid;place-items:center;min-width:17px;height:17px;padding:0 4px;border-radius:4px;border:1px solid rgba(196,172,255,.38);background:rgba(16,9,34,.45);font:500 10px/1 var(--pe-data);letter-spacing:0;color:var(--pe-ink)}
.pe-chip em{font-style:normal}
.pe-touch .pe-chip kbd{display:none}
.pe-root:not(.pe-touch) .pe-solo-t{display:none}
.pe-est .pe-chip{cursor:inherit}
.pe-chip.pe-on{color:var(--pe-ink)}
.pe-chip.pe-on i{background:var(--pe-lilac);border-color:var(--pe-lilac);box-shadow:0 0 8px var(--pe-lilac)}
.pe-chip.pe-cy.pe-on i{background:var(--pe-cyan);border-color:var(--pe-cyan);box-shadow:0 0 8px var(--pe-cyan)}

/* paneles laterales */
.pe-panel{position:absolute;padding:12px 16px 13px;width:226px}
.pe-life{left:calc(var(--pe-l) + 10px);top:48%;transform:translateY(-50%) perspective(900px) rotateY(15deg);transform-origin:0 50%}
.pe-nav{right:calc(var(--pe-r) + 10px);top:48%;transform:translateY(-50%) perspective(900px) rotateY(-15deg);transform-origin:100% 50%}
.pe-o2{display:flex;align-items:center;gap:12px;margin-bottom:8px}
.pe-gauge{position:relative;width:78px;height:78px;flex:none;--o2:#b99cff;--o2b:#7fe3ff}
.pe-gauge svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.pe-arc-tk{fill:none;stroke:rgba(185,156,255,.14);stroke-width:5;stroke-linecap:round}
.pe-arc-v{fill:none;stroke-width:5;stroke-linecap:round;filter:drop-shadow(0 0 3px var(--o2))}
.pe-arc-tick{stroke:rgba(214,200,255,.32);stroke-width:1}
.pe-gauge-c{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding-top:2px}
.pe-gauge-c b{font-family:var(--pe-data);font-weight:500;font-size:19px;color:var(--pe-ink);font-variant-numeric:tabular-nums;line-height:1;text-shadow:-.6px 0 0 rgba(255,106,213,.35),.6px 0 0 rgba(127,227,255,.35),0 0 12px var(--o2)}
.pe-gauge-c small{font-family:var(--pe-data);font-size:9px;color:var(--pe-mute);margin-top:3px;letter-spacing:.12em}
.pe-o2-s{display:flex;flex-direction:column;gap:3px;min-width:0}
.pe-o2-s .pe-val{font-size:17px;color:var(--o2c,var(--pe-ink));transition:color .6s}
.pe-row{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:19px}
.pe-row+.pe-row{margin-top:4px}
.pe-bar{flex:1;height:4px;border-radius:2px;background:rgba(185,156,255,.13);overflow:hidden;min-width:30px}
.pe-bar i{display:block;height:100%;width:100%;transform-origin:0 50%;background:linear-gradient(90deg,var(--pe-violet),var(--pe-lilac));border-radius:2px;transition:background .5s}
.pe-bar.pe-warn i{background:linear-gradient(90deg,#c98a4a,var(--pe-amber))}
.pe-bar.pe-crit i{background:linear-gradient(90deg,#b0428f,var(--pe-rose))}
.pe-ok{display:inline-block;width:5px;height:5px;border-radius:50%;background:#9be7c4;box-shadow:0 0 6px #9be7c4;margin-right:6px;vertical-align:1px}
.pe-att-w{display:flex;align-items:center;gap:12px;margin-bottom:8px}
.pe-att{width:60px;height:60px;flex:none;overflow:visible}
.pe-sky{fill:rgba(150,120,255,.20)}
.pe-gnd{fill:rgba(20,12,44,.62)}
.pe-hl{stroke:rgba(200,236,255,.85);stroke-width:1}
.pe-lad{stroke:rgba(214,200,255,.38);stroke-width:.8}
.pe-att-rim{fill:none;stroke:rgba(196,172,255,.38);stroke-width:1}
.pe-att-sym{fill:none;stroke:var(--pe-amber);stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
.pe-att-car{fill:var(--pe-cyan)}
.pe-tens{position:relative;height:5px;border-radius:3px;background:rgba(185,156,255,.12);margin-top:6px;overflow:hidden}
.pe-tens i{position:absolute;inset:0;transform-origin:0 50%;background:linear-gradient(90deg,rgba(127,227,255,.55),var(--pe-cyan));border-radius:3px;transition:background .5s}
.pe-tens.pe-warn i{background:linear-gradient(90deg,#c98a4a,var(--pe-amber))}
.pe-tens.pe-crit i{background:linear-gradient(90deg,#c98a4a,var(--pe-amber) 60%,var(--pe-rose))}
.pe-tens::after{content:"";position:absolute;top:0;bottom:0;left:88%;width:1px;background:rgba(255,194,122,.55)}

/* arriba al centro: ciclo de la esclusa, avisos y notas */
.pe-top{position:absolute;left:50%;top:calc(var(--pe-t) + 40px);transform:translateX(-50%);width:min(440px,calc(100% - 2 * 280px));min-width:280px;display:flex;flex-direction:column;align-items:center;gap:8px}
.pe-cycle{width:100%;padding:12px 16px 13px;text-align:left;transition:opacity .6s,transform .6s}
.pe-cycle.pe-gone{opacity:0;transform:translateY(-8px)}
.pe-cycle-h{display:flex;align-items:baseline;justify-content:space-between;gap:12px}
.pe-cycle-p{font-family:var(--pe-data);font-size:10px;letter-spacing:.14em;color:var(--pe-cyan);text-transform:uppercase}
.pe-cycle-v{display:flex;align-items:baseline;gap:8px;margin:6px 0 8px}
.pe-cycle-v b{font-family:var(--pe-display);font-weight:400;font-size:24px;letter-spacing:.04em;font-variant-numeric:tabular-nums;text-shadow:0 0 18px rgba(127,227,255,.4)}
.pe-cycle-v span{font-family:var(--pe-data);font-size:12px;color:var(--pe-dim)}
.pe-cycle-v em{font-style:normal;font-family:var(--pe-data);font-size:15px;color:var(--pe-cyan);margin-left:auto}
.pe-pbar{position:relative;height:6px;border-radius:3px;background:rgba(127,227,255,.10);overflow:hidden}
.pe-pbar i{position:absolute;inset:0;transform-origin:0 50%;border-radius:3px;background-color:rgba(127,227,255,.55);
  background-image:repeating-linear-gradient(115deg,rgba(255,255,255,.0) 0 8px,rgba(255,255,255,.28) 8px 12px);background-size:40px 100%;animation:pe-flow 1.4s linear infinite}
.pe-cycle.pe-up .pe-pbar i{animation-direction:reverse}
.pe-cycle.pe-still .pe-pbar i{animation:none}
@keyframes pe-flow{from{background-position:40px 0}to{background-position:0 0}}
.pe-warns{display:flex;flex-direction:column;align-items:center;gap:6px;width:100%}
.pe-warn-b{display:flex;align-items:center;gap:10px;padding:8px 14px 8px 12px;border-radius:12px;font-size:13px;font-weight:600;letter-spacing:.02em;max-width:100%;
  color:#ffe8cc;background:linear-gradient(180deg,rgba(60,34,18,.72),rgba(32,16,12,.66));border:1px solid rgba(255,194,122,.32);
  box-shadow:0 0 24px rgba(255,170,90,.12);transition:opacity .5s,transform .5s}
.pe-warn-b i{width:8px;height:8px;flex:none;border-radius:50%;background:var(--pe-amber);box-shadow:0 0 10px var(--pe-amber);animation:pe-breath 2.4s ease-in-out infinite}
.pe-warn-b.pe-crit{color:#ffe1f6;background:linear-gradient(180deg,rgba(62,16,52,.74),rgba(34,8,32,.68));border-color:rgba(255,106,213,.38);box-shadow:0 0 26px rgba(255,106,213,.16)}
.pe-warn-b.pe-crit i{background:var(--pe-rose);box-shadow:0 0 12px var(--pe-rose)}
.pe-warn-b small{font-family:var(--pe-data);font-weight:400;font-size:11px;color:rgba(255,232,210,.72);letter-spacing:.02em}
.pe-warn-b.pe-crit small{color:rgba(255,220,245,.75)}
@keyframes pe-breath{0%,100%{opacity:.45;transform:scale(.85)}50%{opacity:1;transform:scale(1)}}
.pe-toasts{display:flex;flex-direction:column;align-items:center;gap:6px}
.pe-toast{padding:7px 14px;border-radius:999px;font-size:13px;font-weight:600;letter-spacing:.03em;color:var(--pe-ink);opacity:0;transform:translateY(-6px);transition:opacity .4s,transform .4s;max-width:100%;text-align:center}
.pe-toast.pe-in{opacity:1;transform:none}
.pe-toast::before{content:"";display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--pe-cyan);box-shadow:0 0 8px var(--pe-cyan);margin-right:9px;vertical-align:1px}

/* tareas */
.pe-tasks{position:absolute;left:calc(var(--pe-l) + 6px);bottom:calc(var(--pe-b) + 4px);width:min(300px,calc(100% - 40px));padding:4px 6px 6px;transform:perspective(900px) rotateY(9deg);transform-origin:0 100%}
.pe-tasks-h{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:9px;width:100%;padding:8px 8px 7px;cursor:pointer;border-radius:10px}
.pe-tasks-h:hover{background:rgba(185,156,255,.08)}
.pe-tasks-h .pe-h{margin:0;flex:1}
.pe-tasks-h .pe-h::after{display:none}
.pe-tasks-n{font-family:var(--pe-data);font-size:11px;color:var(--pe-ink);font-variant-numeric:tabular-nums}
.pe-chev{width:10px;height:10px;flex:none;border-right:1.5px solid var(--pe-dim);border-bottom:1.5px solid var(--pe-dim);transform:translateY(-2px) rotate(45deg);transition:transform .3s}
.pe-tasks.pe-closed .pe-chev{transform:translateY(2px) rotate(-135deg)}
.pe-tasks ol{list-style:none;margin:0;padding:0 8px 4px;display:flex;flex-direction:column;gap:7px;max-height:40vh;overflow:hidden;transition:max-height .45s ease,opacity .35s}
.pe-tasks.pe-closed ol{max-height:0;opacity:0;padding-bottom:0}
.pe-task{display:grid;grid-template-columns:14px 1fr;gap:2px 9px;align-items:start;font-size:13.5px;font-weight:500;color:var(--pe-dim)}
.pe-task .pe-ic{width:9px;height:9px;margin:4px 0 0 2px;transform:rotate(45deg);border:1.3px solid rgba(185,156,255,.6)}
.pe-task.pe-activa{color:var(--pe-ink)}
.pe-task.pe-activa .pe-ic{background:var(--pe-lilac);border-color:var(--pe-lilac);box-shadow:0 0 10px var(--pe-lilac);animation:pe-breath 2.6s ease-in-out infinite}
.pe-task.pe-hecha{color:var(--pe-mute)}
.pe-task.pe-hecha .pe-ic{transform:none;border:0;width:12px;height:8px;margin:3px 0 0 0;border-left:1.6px solid #9be7c4;border-bottom:1.6px solid #9be7c4;transform:rotate(-45deg) scale(.85);transform-origin:50% 50%}
.pe-task.pe-hecha .pe-tt{text-decoration:line-through;text-decoration-color:rgba(178,167,211,.45)}
.pe-task .pe-td{grid-column:2;font-size:11.5px;font-weight:400;color:var(--pe-mute);line-height:1.35}
.pe-task .pe-tp{grid-column:2;display:flex;align-items:center;gap:8px;margin-top:3px}
.pe-task .pe-tp .pe-bar i{background:linear-gradient(90deg,var(--pe-violet),var(--pe-cyan))}

/* subtítulos de radio y acción contextual */
.pe-sub{position:absolute;left:50%;bottom:calc(var(--pe-b) + 104px);transform:translateX(-50%);width:min(600px,calc(100% - 2 * 360px));min-width:300px;display:flex;justify-content:center;transition:opacity .5s,transform .5s}
.pe-sub.pe-gone{opacity:0;transform:translate(-50%,6px)}
.pe-sub-in{display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 18px 11px;border-radius:14px;max-width:100%;
  position:relative;z-index:0}
.pe-sub-de{font-family:var(--pe-data);font-size:9.5px;letter-spacing:.28em;color:var(--pe-lilac);display:flex;align-items:center;gap:7px}
.pe-sub-de::before{content:"";width:5px;height:5px;border-radius:50%;background:currentColor;box-shadow:0 0 8px currentColor}
.pe-sub-de.pe-c{color:var(--pe-cyan)}
.pe-sub-t{margin:0;font-size:15.5px;font-weight:500;line-height:1.42;text-align:center;color:var(--pe-ink);text-wrap:balance}
.pe-sub-t span+span{color:transparent}
.pe-prompt{position:absolute;left:50%;bottom:calc(var(--pe-b) + 40px);transform:translateX(-50%);display:flex;align-items:center;gap:12px;padding:7px 18px 7px 7px;border-radius:999px;max-width:calc(100% - 32px);
  transition:opacity .3s,transform .3s}
.pe-prompt.pe-gone{opacity:0;transform:translate(-50%,8px)}
.pe-cap{position:relative;flex:none;min-width:42px;height:42px;padding:0 8px;border-radius:21px;display:grid;place-items:center;font-family:var(--pe-data);font-weight:500;font-size:16px;color:var(--pe-ink);
  background:radial-gradient(circle at 50% 35%,rgba(185,156,255,.30),rgba(90,60,180,.22));border:1px solid rgba(196,172,255,.45);box-shadow:0 0 16px rgba(150,110,255,.25)}
.pe-cap.pe-word{font-size:10.5px;letter-spacing:.12em;text-transform:uppercase}
.pe-ring{position:absolute;inset:-5px;width:calc(100% + 10px);height:calc(100% + 10px);overflow:visible}
.pe-ring circle{fill:none;stroke:var(--pe-cyan);stroke-width:2.2;stroke-linecap:round;filter:drop-shadow(0 0 3px var(--pe-cyan))}
.pe-prompt-t{font-size:14.5px;font-weight:600;letter-spacing:.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

.pe-guia{position:absolute;left:50%;bottom:calc(var(--pe-b) + 4px);transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;gap:5px 18px;width:max-content;max-width:calc(100% - 2 * 340px);padding:6px 26px;
  font-size:12.5px;font-weight:500;color:#d9d1f2;z-index:0;transition:opacity .6s,transform .6s}
.pe-guia.pe-gone{opacity:0;transform:translate(-50%,8px)}
.pe-guia span{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}
.pe-guia kbd:last-of-type{margin-right:3px}

/* retícula */
.pe-ret{position:absolute;left:50%;top:50%;width:0;height:0}
.pe-ret i,.pe-ret b{position:absolute;left:0;top:0;border-radius:50%;transform:translate(-50%,-50%);transition:all .3s ease}
.pe-ret i{width:3px;height:3px;background:rgba(239,233,255,.85);box-shadow:0 0 4px rgba(185,156,255,.8)}
.pe-ret b{width:22px;height:22px;border:1px solid rgba(214,200,255,.32)}
.pe-ret.pe-act i{background:var(--pe-cyan);box-shadow:0 0 8px var(--pe-cyan)}
.pe-ret.pe-act b{width:30px;height:30px;border-color:rgba(127,227,255,.75);box-shadow:0 0 12px rgba(127,227,255,.35),inset 0 0 8px rgba(127,227,255,.2)}
.pe-ret.pe-ext{opacity:.55}

/* marcadores */
.pe-mk{position:absolute;left:0;top:0;width:0;height:0;will-change:transform;--mk:var(--pe-lilac);transition:opacity .4s}
.pe-mk[data-kind="esclusa"]{--mk:var(--pe-cyan)}
.pe-mk[data-kind="taquilla"]{--mk:var(--pe-amber)}
.pe-mk-d{position:absolute;left:-6px;top:-6px;width:12px;height:12px;transform:rotate(45deg);border:1.5px solid var(--mk);background:rgba(16,9,34,.35);box-shadow:0 0 10px var(--mk),inset 0 0 4px var(--mk)}
.pe-mk-d::after{content:"";position:absolute;inset:3px;background:var(--mk);opacity:.85}
.pe-mk-l{position:absolute;left:0;top:11px;transform:translateX(-50%);font-family:var(--pe-data);font-size:11px;letter-spacing:.04em;white-space:nowrap;color:var(--pe-ink);
  padding:2px 7px;border-radius:6px;background:rgba(9,5,22,.62);transition:opacity .35s}
.pe-mk-l em{font-style:normal;color:var(--mk)}
.pe-mk-a{position:absolute;left:-7px;top:-7px;width:14px;height:14px;display:none}
.pe-mk-a::before{content:"";position:absolute;left:1px;top:2px;width:9px;height:9px;border-top:2px solid var(--mk);border-right:2px solid var(--mk);transform:rotate(45deg);filter:drop-shadow(0 0 4px var(--mk))}
.pe-mk.pe-off .pe-mk-d{transform:rotate(45deg) scale(.7);opacity:.7}
.pe-mk.pe-off .pe-mk-a{display:block}
.pe-mk.pe-lej .pe-mk-l{opacity:0}
.pe-mk.pe-tras{opacity:.22}
.pe-mk.pe-act .pe-mk-d{animation:pe-pulse 2.4s ease-in-out infinite}
.pe-mk.pe-done{opacity:.28}
.pe-mk.pe-done .pe-mk-d::after{opacity:0}
.pe-mk.pe-done.pe-off,.pe-mk.pe-hid{opacity:0}
@keyframes pe-pulse{0%,100%{box-shadow:0 0 8px var(--mk),inset 0 0 4px var(--mk)}50%{box-shadow:0 0 18px var(--mk),0 0 2px var(--mk),inset 0 0 6px var(--mk)}}

/* aviso de control (puntero) */
.pe-lock{position:absolute;inset:0;z-index:42;display:grid;place-items:end center;padding-bottom:max(26vh,212px);pointer-events:none;transition:opacity .4s}
.pe-lock.pe-gone{opacity:0;visibility:hidden;transition:opacity .4s,visibility 0s linear .4s}
.pe-lockc{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:16px;padding:16px 24px 16px 18px;border-radius:18px;cursor:pointer;max-width:calc(100% - 32px);
  background:linear-gradient(180deg,rgba(40,24,84,.62),rgba(18,10,40,.56));border:1px solid rgba(196,172,255,.3);-webkit-backdrop-filter:blur(14px) saturate(1.3);backdrop-filter:blur(14px) saturate(1.3);
  box-shadow:0 0 40px rgba(130,90,230,.28),inset 0 1px 0 rgba(255,255,255,.06);animation:pe-glow 3.2s ease-in-out infinite}
.pe-lock.pe-pass .pe-lockc{pointer-events:none}
.pe-lockc svg{width:30px;height:40px;flex:none}
.pe-lockc b{display:block;font-family:var(--pe-display);font-weight:400;font-size:14px;letter-spacing:.12em;line-height:1.4}
.pe-lockc small{display:block;margin-top:5px;text-wrap:balance;font-family:var(--pe-data);font-size:11px;color:var(--pe-dim);letter-spacing:.03em}
@keyframes pe-glow{0%,100%{box-shadow:0 0 30px rgba(130,90,230,.22),inset 0 1px 0 rgba(255,255,255,.06)}50%{box-shadow:0 0 52px rgba(150,110,255,.40),inset 0 1px 0 rgba(255,255,255,.06)}}

/* ayuda */
.pe-help{position:absolute;inset:0;z-index:46;display:grid;place-items:center;padding:calc(16px + env(safe-area-inset-top,0px)) 16px calc(16px + env(safe-area-inset-bottom,0px));
  background:radial-gradient(ellipse at 50% 50%,rgba(20,10,46,.42),rgba(5,3,12,.62));transition:opacity .35s,visibility 0s linear 0s}
.pe-help.pe-gone{opacity:0;visibility:hidden;transition:opacity .35s,visibility 0s linear .35s}
.pe-help-in{position:relative;pointer-events:auto;width:min(760px,100%);max-height:100%;overflow:auto;padding:22px 26px 18px;border-radius:20px;scrollbar-width:thin;scrollbar-color:rgba(185,156,255,.3) transparent;
  background:linear-gradient(180deg,rgba(34,20,70,.82),rgba(14,8,32,.8));border:1px solid rgba(196,172,255,.22);-webkit-backdrop-filter:blur(16px) saturate(1.3);backdrop-filter:blur(16px) saturate(1.3);box-shadow:0 20px 60px rgba(0,0,0,.45)}
.pe-help-k{font-family:var(--pe-data);font-size:10px;letter-spacing:.36em;color:var(--pe-cyan)}
.pe-help h2{margin:6px 0 16px;font-family:var(--pe-display);font-weight:400;font-size:19px;letter-spacing:.12em;text-shadow:0 0 24px rgba(185,156,255,.5)}
.pe-help-x{all:unset;position:absolute;top:14px;right:14px;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;cursor:pointer;color:var(--pe-dim);font-size:18px;line-height:1}
.pe-help-x:hover{background:rgba(185,156,255,.14);color:var(--pe-ink)}
.pe-help-g{display:grid;grid-template-columns:1fr;gap:10px 30px}
.pe-help .pe-help-kb dl{grid-template-columns:max-content 1fr max-content 1fr}
.pe-help h3{margin:0 0 8px;font-family:var(--pe-data);font-weight:400;font-size:10px;letter-spacing:.24em;text-transform:uppercase;color:var(--pe-lilac)}
.pe-help dl{margin:0;display:grid;grid-template-columns:max-content 1fr;gap:6px 14px;align-items:center}
.pe-help dt{display:flex;gap:4px;flex-wrap:wrap}
.pe-help dd{margin:0;font-size:13.5px;color:#ddd5f5}
.pe-help kbd{display:inline-block;min-width:22px;padding:3px 7px;border-radius:6px;font-family:var(--pe-data);font-size:11px;text-align:center;color:var(--pe-ink);
  background:rgba(185,156,255,.12);border:1px solid rgba(196,172,255,.3);border-bottom-width:2px}
.pe-help kbd.pe-t{border-radius:999px;color:#e6dcff;background:rgba(122,79,208,.28)}
.pe-help-f{margin:16px 0 0;padding-top:12px;border-top:1px solid rgba(196,172,255,.12);font-size:13px;line-height:1.5;color:var(--pe-dim)}
.pe-help-f b{color:var(--pe-ink);font-weight:600}
.pe-root.pe-touch .pe-help-g{grid-template-columns:1fr}
.pe-root.pe-touch .pe-help-kb,.pe-root:not(.pe-touch) .pe-help-tc{display:none}
.pe-root.pe-touch .pe-help-in{width:min(430px,100%)}

/* fundido */
.pe-fade{position:absolute;inset:0;z-index:80;pointer-events:none;opacity:0;background:radial-gradient(ellipse at 50% 50%,#0d0720,#030208 75%);transition:opacity .6s ease}

.pe-fade{display:grid;place-items:center}
.pe-fade span{font-family:var(--pe-data);font-size:12px;letter-spacing:.12em;color:var(--pe-dim)}
.pe-fade.pe-esp span{opacity:0;animation:pe-esp 1.6s .5s ease-in-out infinite alternate}
@keyframes pe-esp{from{opacity:.25}to{opacity:.95}}

.pe-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap}

/* ---------- pantallas medianas y móviles ---------- */
.pe-root.pe-mid .pe-sub{width:min(560px,calc(100% - 2 * 250px))}
.pe-root.pe-mid .pe-panel{width:206px;padding:10px 13px 11px}
.pe-root.pe-mid .pe-guia{max-width:calc(100% - 2 * 325px);gap:4px 12px;font-size:12px}
.pe-root.pe-bajo .pe-life{top:39%}
.pe-root.pe-bajo .pe-nav{top:52%}
.pe-root.pe-bajo .pe-sub{bottom:calc(var(--pe-b) + 92px)}
.pe-root.pe-bajo .pe-lock,.pe-root.pe-short .pe-lock,.pe-root.pe-narrow .pe-lock{place-items:center;padding-bottom:0}
.pe-root.pe-narrow:has(.pe-cycle:not(.pe-gone)) .pe-lock{padding-top:70px}   /* por debajo de la presión de la esclusa */
.pe-mid .pe-lockc{max-width:max(236px,100% - 446px)}.pe-short .pe-lockc{max-width:max(300px,100% - 394px);padding:12px 20px 12px 16px}   /* cabe entre los dos paneles de los lados */
.pe-root.pe-narrow{--pe-l:max(14px,calc(env(safe-area-inset-left,0px) + 8px));--pe-r:max(14px,calc(env(safe-area-inset-right,0px) + 8px));--pe-t:calc(12px + env(safe-area-inset-top,0px))}
.pe-narrow .pe-brand{max-width:calc(100% - 180px);gap:3px}
.pe-narrow .pe-title{font-size:9.5px;letter-spacing:.24em;line-height:1.55}
.pe-narrow .pe-title .pe-sep{display:none}
.pe-narrow .pe-title em{display:block;font-size:8.5px;letter-spacing:.2em}
.pe-narrow .pe-loc,.pe-narrow .pe-clock{font-size:10px;letter-spacing:0;gap:8px}
.pe-narrow .pe-exit{font-size:11px;letter-spacing:.03em;padding:0 13px}
.pe-narrow .pe-panel{top:calc(var(--pe-t) + 84px);transform:none;width:calc(50% - var(--pe-l) - 8px);padding:7px 9px 8px}
.pe-narrow .pe-life{left:var(--pe-l)}.pe-narrow .pe-nav{right:var(--pe-r)}
.pe-narrow .pe-proy::before{inset:4px;border-radius:16px;box-shadow:0 0 16px 8px rgba(7,3,18,.72)}
.pe-narrow .pe-h{font-size:8px;letter-spacing:.22em;margin-bottom:6px}
.pe-narrow .pe-gauge{width:56px;height:56px}
.pe-narrow .pe-gauge-c b{font-size:14px}
.pe-narrow .pe-gauge-c small{display:none}
.pe-narrow .pe-o2{gap:8px;margin-bottom:5px}
.pe-narrow .pe-o2-s .pe-val{font-size:14px}
.pe-narrow .pe-lbl{font-size:8px;letter-spacing:.1em}
.pe-narrow .pe-val{font-size:11px}
.pe-narrow .pe-mute{font-size:9px}
.pe-narrow .pe-row{min-height:16px}
.pe-narrow .pe-row+.pe-row{margin-top:2px}
.pe-narrow .pe-att{width:44px;height:44px}
.pe-narrow .pe-att-w{gap:8px;margin-bottom:5px}
.pe-narrow .pe-hide-n{display:none}
.pe-narrow .pe-modes{top:calc(var(--pe-t) + 246px);left:var(--pe-l);right:var(--pe-r);flex-flow:row wrap;justify-content:center;gap:5px 14px;padding:0}
.pe-narrow .pe-chip{font-size:9px;letter-spacing:.08em;gap:6px}
.pe-narrow .pe-guia{bottom:auto;top:calc(50% + 178px);max-width:calc(100% - 40px);font-size:12px}
.pe-narrow .pe-top{top:calc(var(--pe-t) + 276px);width:calc(100% - 28px);min-width:0}
.pe-narrow .pe-tasks{bottom:auto;top:calc(var(--pe-t) + 252px);display:none}
.pe-narrow .pe-cycle-v b{font-size:19px}
.pe-narrow .pe-prompt{bottom:auto;top:calc(50% + 40px)}
.pe-narrow .pe-sub{bottom:auto;top:calc(50% + 110px);left:var(--pe-l);right:96px;width:auto;min-width:0;transform:none;justify-content:flex-start}
.pe-narrow .pe-sub.pe-gone{transform:translateY(6px)}
.pe-narrow .pe-sub-in{align-items:flex-start;padding:8px 13px 9px}
.pe-narrow .pe-sub-t{text-align:left;font-size:14px}
.pe-narrow .pe-prompt-t{font-size:13px;white-space:normal}
.pe-narrow .pe-warn-b{font-size:12px}
.pe-narrow .pe-help .pe-help-kb dl{grid-template-columns:max-content 1fr}
.pe-narrow .pe-help-in{padding:18px 18px 14px}
.pe-narrow .pe-help h2{font-size:16px}
.pe-narrow .pe-help dd{font-size:13px}
.pe-narrow .pe-lockc b{font-size:12px}
.pe-root.pe-narrow.pe-tall .pe-tasks{display:block;top:auto;bottom:calc(var(--pe-b) + 4px);left:50%;transform:translateX(-50%);width:min(250px,calc(100% - 2 * 120px));min-width:150px;padding:2px 4px 4px}
.pe-narrow.pe-tall .pe-tasks-h{padding:7px 6px 6px}
.pe-narrow.pe-tall .pe-tasks ol{position:absolute;left:0;right:auto;width:min(300px,calc(100vw - 28px));bottom:calc(100% + 6px);padding:10px 12px;border-radius:14px;
  background:linear-gradient(180deg,rgba(24,14,52,.90),rgba(11,6,28,.88));border:1px solid var(--pe-edge)}
.pe-root.pe-short{--pe-t:calc(10px + env(safe-area-inset-top,0px));--pe-b:calc(10px + env(safe-area-inset-bottom,0px))}
.pe-short .pe-title{font-size:9.5px;letter-spacing:.22em}
.pe-short .pe-brand{gap:2px}
.pe-short .pe-loc,.pe-short .pe-clock{font-size:10px}
.pe-short .pe-exit{min-height:32px;padding:0 14px}
.pe-short .pe-panel{top:calc(var(--pe-t) + 62px);width:190px;padding:7px 11px 8px}
.pe-short .pe-life{left:calc(var(--pe-l) + 2px);transform:perspective(900px) rotateY(11deg);transform-origin:0 0}
.pe-short .pe-nav{right:calc(var(--pe-r) + 2px);transform:perspective(900px) rotateY(-11deg);transform-origin:100% 0;top:calc(var(--pe-t) + 104px)}
.pe-short .pe-proy::before{inset:4px;border-radius:18px;box-shadow:0 0 22px 12px rgba(7,3,18,.72)}
.pe-short .pe-h{font-size:8px;margin-bottom:5px}
.pe-short .pe-gauge{width:52px;height:52px}
.pe-short .pe-gauge-c b{font-size:13px}
.pe-short .pe-gauge-c small{display:none}
.pe-short .pe-o2{gap:9px;margin-bottom:4px}
.pe-short .pe-o2-s .pe-val{font-size:13px}
.pe-short .pe-lbl{font-size:8px;letter-spacing:.1em}
.pe-short .pe-val{font-size:11px}
.pe-short .pe-row{min-height:15px}
.pe-short .pe-row+.pe-row{margin-top:1px}
.pe-short .pe-att{width:40px;height:40px}
.pe-short .pe-att-w{margin-bottom:4px}
.pe-short .pe-hide-n{display:none}
.pe-short .pe-modes{top:calc(var(--pe-t) + 42px);gap:4px}
.pe-short .pe-chip{font-size:9px;letter-spacing:.08em}
.pe-short .pe-chip kbd{height:14px;min-width:14px;font-size:9px}
.pe-short .pe-guia{max-width:calc(100% - 2 * 215px);font-size:11.5px;gap:3px 12px;padding:4px 18px}
.pe-short .pe-top{top:calc(var(--pe-t) + 34px);width:min(380px,calc(100% - 2 * 226px));min-width:240px}
.pe-short .pe-cycle{padding:8px 12px 9px}
.pe-short .pe-cycle-v{margin:2px 0 5px}
.pe-short .pe-cycle-v b{font-size:17px}
.pe-short .pe-tasks{width:216px;left:var(--pe-l);bottom:var(--pe-b);padding:2px 4px 3px}
.pe-short .pe-tasks-h{padding:6px 6px 5px}
.pe-short .pe-task{font-size:12px}
.pe-short .pe-task .pe-td{display:none}
.pe-short .pe-prompt{bottom:auto;top:calc(50% + 34px)}
.pe-short .pe-sub{bottom:calc(var(--pe-b) + 26px);width:min(500px,calc(100% - 2 * 200px));min-width:260px}
.pe-short .pe-sub-in{padding:7px 14px 8px}
.pe-short .pe-sub-t{font-size:13.5px}
.pe-short .pe-help-in{padding:16px 20px 12px}
.pe-short .pe-help h2{font-size:15px;margin-bottom:10px}
.pe-short .pe-help dl{gap:4px 12px}
.pe-short .pe-help dd{font-size:12.5px}
/* ---------- táctil: racimo para el pulgar derecho, píldoras arriba y sitio para las dos manos ---------- */
.pe-cm{--cm-color:rgba(196,172,255,.42);--cm-fill:rgba(20,12,44,.34)}
.pe-cm .cm-knob{background:radial-gradient(circle at 35% 30%,#efe9ff,var(--accent,#b59bff) 58%,#5d44b8);box-shadow:0 0 16px rgba(150,110,255,.45)}
.pe-cm .cm-btns{display:grid;grid-template-areas:"cable subir" "frenar bajar" "agarrar usar";gap:9px 10px;align-items:end;justify-items:end;
  right:calc(env(safe-area-inset-right,0px) + 16px);bottom:calc(env(safe-area-inset-bottom,0px) + 18px)}
.pe-cm .cm-btn{display:grid;place-items:center;align-content:center;gap:4px;width:62px;min-width:0;height:52px;padding:0;border-radius:17px;border:1px solid rgba(196,172,255,.32);
  background:linear-gradient(180deg,rgba(30,18,64,.66),rgba(11,6,28,.62));color:#e9e2ff;font:500 9px/1 var(--f-mono,"JetBrains Mono",ui-monospace,Menlo,monospace);letter-spacing:.05em;
  -webkit-backdrop-filter:none;backdrop-filter:none;transition:background .15s,border-color .3s,box-shadow .3s}
.pe-cm .cm-btn::before{content:"";width:20px;height:20px;background:currentColor;-webkit-mask:var(--pe-ic) center/contain no-repeat;mask:var(--pe-ic) center/contain no-repeat}
.pe-cm .cm-btn[data-id="pe-usar"]{grid-area:usar;width:74px;height:74px;border-radius:50%;font-size:10px;border-color:rgba(196,172,255,.55);--pe-ic:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M14.6 6.4a4.2 4.2 0 0 0-5.4 5.4L3.8 17.2a2 2 0 0 0 3 3l5.4-5.4a4.2 4.2 0 0 0 5.4-5.4l-2.7 2.7-2.6-.6-.6-2.6z'/%3E%3C/svg%3E")}
.pe-cm .cm-btn[data-id="pe-usar"]::before{width:26px;height:26px}
.pe-cm .cm-btn[data-id="pe-agarrar"]{grid-area:agarrar;--pe-ic:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 7h4M17 7h4M5 7v6a4 4 0 0 0 4 4h6a4 4 0 0 0 4-4V7'/%3E%3C/svg%3E")}
.pe-cm .cm-btn[data-id="pe-subir"]{grid-area:subir;--pe-ic:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 20V5M5.5 11.5 12 5l6.5 6.5'/%3E%3C/svg%3E")}
.pe-cm .cm-btn[data-id="pe-bajar"]{grid-area:bajar;--pe-ic:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 4v15M5.5 12.5 12 19l6.5-6.5'/%3E%3C/svg%3E")}
.pe-cm .cm-btn[data-id="pe-frenar"]{grid-area:frenar;--pe-ic:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M8.3 3.5h7.4l4.8 4.8v7.4l-4.8 4.8H8.3l-4.8-4.8V8.3zM8.5 12h7'/%3E%3C/svg%3E")}
.pe-cm .cm-btn[data-id="pe-cable"]{grid-area:cable;--pe-ic:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M9 3.5h5a4.5 4.5 0 0 1 4.500 4.500v8a4.500 4.500 0 0 1-9 0v-5M9.500 11 6.500 5.500'/%3E%3C/svg%3E")}
.pe-cm .cm-btn.pe-lista{border-color:var(--glow,#7fd6ff);box-shadow:0 0 22px rgba(127,214,255,.38),inset 0 0 14px rgba(127,214,255,.16)}
.pe-cm .cm-btn.down{background:linear-gradient(180deg,rgba(181,155,255,.86),rgba(130,96,224,.82));color:#160c33;border-color:transparent}
.pe-cm.pe-cm-off{opacity:0;visibility:hidden}

.pe-touch .pe-tog .pe-chip{position:relative;gap:7px;height:32px;padding:0 11px;border-radius:999px;border:1px solid var(--pe-edge);background:rgba(16,9,34,.60);color:var(--pe-dim)}
.pe-touch .pe-tog .pe-chip::after{content:"";position:absolute;inset:-6px -3px}
.pe-touch .pe-exit{min-height:34px}
.pe-touch.pe-short .pe-exit{min-height:30px}
.pe-touch .pe-exit::after{content:"";position:absolute;inset:-7px -5px}
.pe-touch .pe-tog .pe-chip.pe-on{color:var(--pe-ink);border-color:rgba(196,172,255,.36)}
.pe-touch .pe-tog .pe-chip:active{background:rgba(130,90,230,.40)}
.pe-touch .pe-tog [data-k="mCam"]:not(.pe-ext) i{background:none;border-color:currentColor;box-shadow:none}
.pe-touch.pe-narrow .pe-chip em,.pe-touch.pe-short .pe-chip em{display:none}
.pe-touch .pe-guia{left:calc(var(--pe-l) + 4px);right:auto;top:auto;bottom:calc(env(safe-area-inset-bottom,0px) + 154px);transform:none;flex-direction:column;align-items:flex-start;gap:3px;max-width:205px;padding:4px 10px;font-size:12px}
.pe-touch .pe-guia.pe-gone{transform:translateY(8px)}
/* la lista de tareas se despliega sobre su botón, centrada entre las dos manos */
.pe-touch .pe-tasks{z-index:4;left:50%;right:auto;bottom:calc(env(safe-area-inset-bottom,0px) + 8px);transform:translateX(-50%);width:246px;padding:0 4px}
.pe-touch .pe-tasks::after{display:none}
.pe-touch .pe-tasks-h{min-height:40px}
.pe-touch .pe-tasks ol{position:absolute;left:50%;transform:translateX(-50%);width:min(310px,calc(100vw - 28px));bottom:calc(100% + 6px);padding:12px 14px;border-radius:14px;max-height:44vh;overflow:auto;
  background:linear-gradient(180deg,rgba(24,14,52,.94),rgba(11,6,28,.92));border:1px solid var(--pe-edge);z-index:3}
.pe-touch .pe-tasks.pe-closed ol{padding-top:0;padding-bottom:0;border-color:transparent;pointer-events:none}
.pe-touch.pe-narrow .pe-title,.pe-touch.pe-short .pe-title{display:none}
/* vertical */
.pe-touch.pe-narrow .pe-panel{top:calc(var(--pe-t) + 46px)}
.pe-touch.pe-narrow .pe-modes{top:calc(var(--pe-t) + 191px);left:0;right:0;display:block;padding:0}
.pe-touch.pe-narrow .pe-tog{display:flex;justify-content:center;gap:6px}
.pe-touch.pe-narrow .pe-est{display:flex;justify-content:flex-end;align-items:center;gap:12px;height:40px;margin:6px calc(var(--pe-r) + 2px) 0 0}
.pe-root.pe-touch.pe-narrow .pe-tasks{display:block;top:calc(var(--pe-t) + 229px);bottom:auto;left:calc(var(--pe-l) - 4px);transform:none;width:214px;min-width:0;padding:0 4px}
.pe-root.pe-touch.pe-narrow .pe-tasks ol{left:0;transform:none;top:calc(100% + 4px);bottom:auto}
.pe-touch.pe-narrow .pe-top{top:calc(var(--pe-t) + 274px)}
.pe-touch.pe-narrow .pe-prompt{top:calc(50% + 26px)}
.pe-touch.pe-narrow .pe-sub{top:auto;bottom:calc(env(safe-area-inset-bottom,0px) + 226px);left:var(--pe-l);right:var(--pe-r);justify-content:center}
.pe-touch.pe-narrow .pe-sub-in{align-items:center}
.pe-touch.pe-narrow .pe-sub-t{text-align:center}
/* apaisado */
.pe-touch.pe-short .pe-modes{top:var(--pe-t);left:0;right:0;align-items:center;gap:7px;padding:0}
.pe-touch.pe-short .pe-tog{display:flex;gap:6px}
.pe-touch.pe-short .pe-brand{max-width:calc(50% - 192px)}
.pe-touch.pe-short .pe-est{display:flex;gap:14px}
.pe-touch.pe-short .pe-life,.pe-touch.pe-short .pe-nav{top:calc(var(--pe-t) + 38px)}
.pe-touch.pe-short .pe-top{top:calc(var(--pe-t) + 60px)}
.pe-touch.pe-short .pe-sub{bottom:calc(env(safe-area-inset-bottom,0px) + 50px);width:min(500px,calc(100% - 2 * 184px))}
.pe-touch.pe-short .pe-prompt{top:calc(50% + 30px)}
.pe-touch.pe-short .pe-att{width:34px;height:34px}
.pe-touch.pe-short .pe-nav .pe-o2-s{gap:1px}
.pe-touch.pe-short .pe-nav .pe-o2-s .pe-lbl{display:none}
@media (max-width:720px){.pe-touch.pe-short .pe-tog{gap:4px}.pe-touch.pe-short .pe-tog .pe-chip{padding:0 8px;letter-spacing:.03em}}
@media (max-height:372px){.pe-touch.pe-short .pe-tens{display:none}}
@media (max-height:500px){.pe-cm .cm-btns{gap:8px 9px;bottom:calc(env(safe-area-inset-bottom,0px) + 14px)}.pe-cm .cm-btn{height:48px}.pe-cm .cm-btn[data-id="pe-usar"]{width:70px;height:70px}}
/* acción y radio, más ceñidas */
.pe-touch .pe-prompt{width:max-content;padding:4px 16px 4px 4px;gap:10px}
.pe-touch .pe-prompt-t{white-space:nowrap;font-size:13.5px}
.pe-touch .pe-cap{height:34px;border-radius:17px}
.pe-touch.pe-narrow .pe-sub-in,.pe-touch.pe-short .pe-sub-in{padding:5px 14px 6px;gap:4px}
@media (max-height:740px){.pe-touch.pe-narrow .pe-prompt{top:calc(50% + 18px)}.pe-touch.pe-narrow .pe-sub-t{font-size:13px}.pe-touch.pe-narrow .pe-sub{bottom:calc(env(safe-area-inset-bottom,0px) + 218px)}}
/* tableta */
.pe-touch.pe-mid .pe-tog,.pe-touch:not(.pe-mid):not(.pe-narrow):not(.pe-short) .pe-tog{display:flex;flex-direction:column;align-items:flex-end;gap:10px}
.pe-touch:not(.pe-narrow):not(.pe-short) .pe-sub{bottom:calc(env(safe-area-inset-bottom,0px) + 62px)}
.pe-touch:not(.pe-narrow):not(.pe-short) .pe-prompt{bottom:auto;top:calc(50% + 44px)}
/* encendido del visor */
@keyframes pe-enc{0%{opacity:0}9%{opacity:.75}14%{opacity:.08}24%{opacity:.8}30%{opacity:.35}46%,100%{opacity:1}}
.pe-boot .pe-brand,.pe-boot .pe-modes,.pe-boot .pe-panel,.pe-boot .pe-tasks{animation:pe-enc 1.5s linear both}
.pe-boot .pe-life{animation-delay:.35s}.pe-boot .pe-nav{animation-delay:.6s}.pe-boot .pe-tasks{animation-delay:.85s}.pe-boot .pe-modes{animation-delay:1s}
@media (prefers-reduced-motion:reduce){.pe-root *{animation:none!important;transition-duration:.01s!important}}
`;

// ---------------------------------------------------------------- ayuda
const kb = s => s.split(' ').map(k => `<kbd>${k}</kbd>`).join('');
const HELP_KB = [
  ['Ratón', 'Mirar alrededor'], ['W S', 'Adelante · atrás'], ['A D', 'Hacia los lados'], ['Espacio', 'Subir'], ['Mayús', 'Bajar'],
  ['Z C', 'Girar sobre la vista'], ['F', 'Agarrar o soltar un asidero'], ['X', 'Frenar'], ['R', 'Mantener: recoger cable'], ['E clic', 'Mantener: usar'],
  ['L', 'Linterna'], ['V', 'Cámara: casco o exterior'], ['T', 'Asistencia de vuelo'], ['H', 'Esta ayuda'], ['Esc', 'Volver a la nave'],
];
const HELP_TOUCH = [
  ['Joystick', 'Desplazarse'], ['Arrastrar', 'Mirar alrededor'], ['Subir Bajar', 'Subir · bajar'], ['Usar', 'Mantener: usar, soldar'],
  ['Agarrar', 'Agarrar o soltar un asidero'], ['Frenar', 'Frenar'], ['Cable', 'Mantener: recoger cable'], ['Asistencia', 'Vuelo asistido, sí o no'], ['Linterna', 'Encender o apagar'], ['Cámara', 'Casco o exterior'],
];

function helpHTML() {
  const rows = (list, touch) => list.map(([k, d]) => `<dt>${touch ? k.split(' ').map(x => `<kbd class="pe-t">${x}</kbd>`).join('') : kb(k)}</dt><dd>${d}</dd>`).join('');
  return `<div class="pe-help-in" role="dialog" aria-modal="false" aria-labelledby="pe-help-t-$ID">
    <button class="pe-help-x" type="button" aria-label="Cerrar la ayuda" data-k="helpx">✕</button>
    <div class="pe-help-k">TRAJE · MANUAL DE A BORDO</div>
    <h2 id="pe-help-t-$ID">Controles del traje</h2>
    <div class="pe-help-g">
      <section class="pe-help-kb"><dl>${rows(HELP_KB, false)}</dl></section>
      <section class="pe-help-tc"><dl>${rows(HELP_TOUCH, true)}</dl></section>
    </div>
    <p class="pe-help-f">Con la <b>asistencia</b> encendida el traje estabiliza el giro y amortigua la deriva. Sin ella, cada impulso se conserva: así es el vacío. El cable te une a la esclusa; si llega al límite, recógelo.</p>
  </div>`;
}

const HTML = `
<div class="pe-hud" data-k="hud">
  <svg class="pe-frame" data-k="frame" aria-hidden="true" focusable="false">
    <defs>
      <filter id="pe-fb-$ID" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="16"/></filter>
      <filter id="pe-fs-$ID" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>
      <filter id="pe-fw-$ID" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="28"/></filter>
      <linearGradient id="pe-gs-$ID" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8e0ff" stop-opacity="0"/><stop offset=".5" stop-color="#e8e0ff" stop-opacity=".22"/><stop offset="1" stop-color="#e8e0ff" stop-opacity="0"/></linearGradient>
      <linearGradient id="pe-gr-$ID" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cbb8ff" stop-opacity=".30"/><stop offset=".5" stop-color="#9a80e0" stop-opacity=".10"/><stop offset="1" stop-color="#cbb8ff" stop-opacity=".22"/></linearGradient>
    </defs>
    <path data-k="vout" fill="rgba(5,2,13,.62)" fill-rule="evenodd" filter="url(#pe-fb-$ID)"/>
    <path data-k="vglow" fill="none" stroke="rgba(120,90,220,.10)" stroke-width="22" filter="url(#pe-fb-$ID)"/>
    <path data-k="vrim" fill="none" stroke="url(#pe-gr-$ID)" stroke-width="5" filter="url(#pe-fs-$ID)"/>
    <g data-k="vrefl" filter="url(#pe-fs-$ID)"></g>
    <ellipse data-k="vsheen" fill="rgba(220,210,255,.035)" filter="url(#pe-fw-$ID)"/>
  </svg>
  <div class="pe-vig"></div>
  <div class="pe-marks" data-k="marks" aria-hidden="true"></div>
  <div class="pe-ret" data-k="ret" aria-hidden="true"><b></b><i></i></div>

  <div class="pe-flt" data-k="flt">
  <header class="pe-brand">
    <div class="pe-title"><b>LA MALKEVNIA</b><span class="pe-sep">·</span><em>PASEO ESPACIAL</em></div>
    <div class="pe-loc" data-k="loc"></div>
    <div class="pe-clock"><b data-k="clock">T+00:00</b><span data-k="phase"></span></div>
  </header>
  <button class="pe-exit pe-glass" type="button" data-k="exit" title="Volver a la nave (Esc)">⟵ Volver a la nave</button>
  <div class="pe-modes" data-k="modes">
    <div class="pe-tog">
    <button class="pe-chip" type="button" tabindex="-1" data-k="mAssist"><i></i><kbd>T</kbd>ASISTENCIA</button>
    <button class="pe-chip" type="button" tabindex="-1" data-k="mLamp"><i></i><kbd>L</kbd>LINTERNA</button>
    <button class="pe-chip pe-on" type="button" tabindex="-1" data-k="mCam"><i></i><kbd>V</kbd><span>CÁMARA<em data-k="mCamV"> · CASCO</em></span></button>
    <button class="pe-chip pe-solo-t" type="button" tabindex="-1" data-k="mHelp">AYUDA</button>
    </div><div class="pe-est">
    <span class="pe-chip pe-cy pe-on" data-k="mVis" hidden><i></i>FILTRO DE SOLDADURA</span>
    <span class="pe-chip pe-cy pe-on" data-k="mGrab" hidden><i></i>AGARRE</span>
    <span class="pe-chip pe-cy pe-on" data-k="mBrake" hidden><i></i>FRENANDO</span>
    <span class="pe-chip pe-cy pe-on" data-k="mReel" hidden><i></i>RECOGIENDO CABLE</span>
    <span class="pe-chip pe-on" data-k="mCarry" hidden><i></i><span></span></span>
    </div>
  </div>

  <section class="pe-panel pe-proy pe-izq pe-life" aria-label="Soporte vital">
    <h3 class="pe-h">Soporte vital</h3>
    <div class="pe-o2">
      <div class="pe-gauge" data-k="gauge">
        <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
          <g data-k="ticks"></g>
          <circle class="pe-arc-tk" cx="50" cy="50" r="42" transform="rotate(135 50 50)"/>
          <circle class="pe-arc-v" data-k="arc" cx="50" cy="50" r="42" transform="rotate(135 50 50)" stroke="url(#pe-ga-$ID)"/>
          <defs><linearGradient id="pe-ga-$ID" x1="0" y1="1" x2="1" y2="0"><stop offset="0" data-k="sa" stop-color="#b99cff"/><stop offset="1" data-k="sb" stop-color="#7fe3ff"/></linearGradient></defs>
        </svg>
        <div class="pe-gauge-c"><b data-k="o2">100</b><small>%</small></div>
      </div>
      <div class="pe-o2-s">
        <span class="pe-lbl">Oxígeno</span>
        <span class="pe-val" data-k="o2t">20:00</span>
        <span class="pe-mute">restante</span>
      </div>
    </div>
    <div class="pe-row"><span class="pe-lbl">Propulsor</span><span class="pe-bar" data-k="fuelbar"><i data-k="fuelb"></i></span><span class="pe-val" data-k="fuel">100 %</span></div>
    <div class="pe-row"><span class="pe-lbl">Presión<span class="pe-hide-n"> traje</span></span><span class="pe-val"><span class="pe-ok"></span><span data-k="suit">29,6 kPa</span></span></div>
  </section>

  <section class="pe-panel pe-proy pe-der pe-nav" aria-label="Navegación">
    <h3 class="pe-h">Navegación</h3>
    <div class="pe-att-w">
      <svg class="pe-att" viewBox="-32 -32 64 64" aria-hidden="true" focusable="false">
        <defs><clipPath id="pe-ac-$ID"><circle r="29"/></clipPath></defs>
        <g clip-path="url(#pe-ac-$ID)"><g data-k="hz">
          <rect class="pe-sky" x="-80" y="-140" width="160" height="140"/><rect class="pe-gnd" x="-80" y="0" width="160" height="140"/>
          <line class="pe-lad" x1="-7" x2="7" y1="-10" y2="-10"/><line class="pe-lad" x1="-11" x2="11" y1="-20" y2="-20"/><line class="pe-lad" x1="-7" x2="7" y1="10" y2="10"/><line class="pe-lad" x1="-11" x2="11" y1="20" y2="20"/>
          <line class="pe-hl" x1="-80" x2="80" y1="0" y2="0"/>
        </g></g>
        <circle class="pe-att-rim" r="29"/>
        <g data-k="car"><path class="pe-att-car" d="M0 -33.5 L-3.2 -28.2 L3.2 -28.2 Z"/></g>
        <path class="pe-att-sym" d="M-14 0 H-5 L0 4 L5 0 H14"/>
      </svg>
      <div class="pe-o2-s">
        <span class="pe-lbl">Actitud</span>
        <span class="pe-mute" data-k="attP">cabeceo 0°</span>
        <span class="pe-mute" data-k="attR">alabeo 0°</span>
      </div>
    </div>
    <div class="pe-row"><span class="pe-lbl">Velocidad</span><span class="pe-val" data-k="vel">0,00 m/s</span></div>
    <div class="pe-row"><span class="pe-lbl"><span class="pe-hide-n">A la </span>esclusa</span><span class="pe-val" data-k="dist">0,0 m</span></div>
    <div class="pe-row"><span class="pe-lbl">Cable</span><span class="pe-val" data-k="cable">0 / 90 m</span></div>
    <div class="pe-tens" data-k="tensw"><i data-k="tens"></i></div>
  </section>

  <div class="pe-top">
    <section class="pe-cycle pe-glass pe-gone" data-k="cycle" aria-label="Presión de la esclusa">
      <div class="pe-cycle-h"><span class="pe-lbl">Presión de la esclusa</span><span class="pe-cycle-p" data-k="cycP">Despresurizando</span></div>
      <div class="pe-cycle-v"><b data-k="cycV">101,3</b><span>kPa</span><em data-k="cycA">↓</em></div>
      <div class="pe-pbar"><i data-k="cycB"></i></div>
    </section>
    <div class="pe-warns" data-k="warns"></div>
    <div class="pe-toasts" data-k="toasts"></div>
  </div>

  <section class="pe-tasks pe-proy pe-izq" data-k="tasks">
    <button class="pe-tasks-h" type="button" data-k="tasksH" aria-expanded="true" aria-controls="pe-tl-$ID">
      <span class="pe-chev"></span><h3 class="pe-h">Mantenimiento del casco</h3><span class="pe-tasks-n" data-k="tasksN">0/0</span>
    </button>
    <ol id="pe-tl-$ID" data-k="tasksL"></ol>
  </section>

  <div class="pe-sub pe-gone" data-k="sub" aria-hidden="true"><div class="pe-sub-in pe-vel"><span class="pe-sub-de" data-k="subDe"></span><p class="pe-sub-t"><span data-k="subA"></span><span data-k="subB"></span></p></div></div>
  <div class="pe-prompt pe-glass pe-gone" data-k="prompt" aria-hidden="true">
    <span class="pe-cap" data-k="cap"><svg class="pe-ring" data-k="ring" viewBox="0 0 52 52" hidden><circle data-k="ringC" cx="26" cy="26" r="24" transform="rotate(-90 26 26)"/></svg><span data-k="capT">E</span></span>
    <span class="pe-prompt-t" data-k="promptT"></span>
  </div>
  <div class="pe-guia pe-vel pe-gone" data-k="guia" aria-hidden="true"></div>
  </div>
  <div class="pe-sr" role="status" aria-live="polite" data-k="sr"></div>
  <div class="pe-sr" role="alert" data-k="srAlert"></div>
</div>
<div class="pe-lock pe-gone" data-k="lock">
  <button class="pe-lockc" type="button" data-k="lockc">
    <svg viewBox="0 0 30 40" aria-hidden="true" focusable="false"><rect x="2" y="2" width="26" height="36" rx="13" fill="none" stroke="#b99cff" stroke-width="1.6"/><line x1="15" y1="2" x2="15" y2="15" stroke="#b99cff" stroke-width="1.2" opacity=".6"/><rect x="13.4" y="7" width="3.2" height="6" rx="1.6" fill="#7fe3ff"/></svg>
    <span><b>Haz clic para controlar el traje</b><small>El ratón mueve la mirada · H muestra los controles · Esc vuelve a la nave</small></span>
  </button>
</div>
<div class="pe-help pe-gone" data-k="help" aria-hidden="true">${helpHTML()}</div>
<div class="pe-fade" data-k="fade"><span data-k="fadeT"></span></div>`;

// ---------------------------------------------------------------- utilidades del DOM (escriben solo si cambia)
const setT = (n, v) => { if (n._t !== v) { n._t = v; n.textContent = v; } };
const setC = (n, c, on) => { on = !!on; const k = '_c' + c; if (n[k] !== on) { n[k] = on; n.classList.toggle(c, on); } };
const setS = (n, p, v) => { const k = '_s' + p; if (n[k] !== v) { n[k] = v; n.style.setProperty(p, v); } };
const setA = (n, a, v) => { const k = '_a' + a; if (n[k] !== v) { n[k] = v; n.setAttribute(a, v); } };
const setH = (n, hide) => { hide = !!hide; if (n._h !== hide) { n._h = hide; n.hidden = hide; } };

function superellipse(cx, cy, a, b, n, t0 = 0, t1 = Math.PI * 2, steps = 128, close = true) {
  let d = '';
  for (let i = 0; i <= steps; i++) {
    const t = t0 + (t1 - t0) * (i / steps), c = Math.cos(t), s = Math.sin(t);
    const x = cx + a * Math.sign(c) * Math.pow(Math.abs(c), 2 / n), y = cy + b * Math.sign(s) * Math.pow(Math.abs(s), 2 / n);
    d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
  }
  return close ? d + 'Z' : d;
}

// ================================================================ createHUD
export function createHUD({ container, opts = {} } = {}) {
  if (!container) throw new Error('createHUD: falta container');
  const id = 'h' + (++UID);
  const root = document.createElement('div');
  root.className = 'pe-root';
  root.setAttribute('lang', 'es');
  const style = document.createElement('style');
  style.textContent = CSS;
  root.appendChild(style);
  const tpl = document.createElement('div');
  tpl.innerHTML = HTML.replaceAll('$ID', id);
  while (tpl.firstChild) root.appendChild(tpl.firstChild);
  if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
  container.appendChild(root);

  const $ = k => root.querySelector(`[data-k="${k}"]`);
  const N = {};
  root.querySelectorAll('[data-k]').forEach(n => { N[n.dataset.k] = n; });

  // marcas del indicador de oxígeno (estáticas)
  {
    let s = '';
    for (let i = 0; i <= 10; i++) {
      const a = (135 + i * 27) * Math.PI / 180, r0 = i % 5 ? 47 : 46, r1 = 50;
      s += `<line class="pe-arc-tick" x1="${(50 + Math.cos(a) * r0).toFixed(2)}" y1="${(50 + Math.sin(a) * r0).toFixed(2)}" x2="${(50 + Math.cos(a) * r1).toFixed(2)}" y2="${(50 + Math.sin(a) * r1).toFixed(2)}"/>`;
    }
    N.ticks.innerHTML = s;
  }
  const ARC_C = 2 * Math.PI * 42, ARC_L = ARC_C * 0.75;
  N.arc.setAttribute('stroke-dasharray', `${ARC_L} ${ARC_C}`);
  const RING_C = 2 * Math.PI * 24;
  N.ringC.setAttribute('stroke-dasharray', `${RING_C} ${RING_C}`);

  // ---------------- estado interno
  let disposed = false, W = container.clientWidth || innerWidth, H = container.clientHeight || innerHeight;
  let touch = opts.touch === true || (opts.touch !== false && isTouchDevice());
  let locked = true, helpOn = false, visible = true;
  let clock = 0, ubicacion = opts.ubicacion || '';
  const exitFns = new Set();
  const timers = new Set();
  let lastData = null;

  // ---------------- visera (se rehace al cambiar el tamaño)
  function buildVisor() {
    const w = W, h = H, narrow = w < 640, cx = w / 2, cy = h / 2;
    const n = narrow ? 3.6 : 3.0;
    const a = w / 2 + w * (narrow ? 0.05 : 0.03), b = h / 2 + h * (narrow ? 0.035 : 0.06);
    const outer = `M${-60} ${-60}H${w + 60}V${h + 60}H${-60}Z`;
    const rim = superellipse(cx, cy, a, b, n);
    N.vout.setAttribute('d', outer + rim);
    N.vout.setAttribute('fill', narrow ? 'rgba(5,2,13,.48)' : 'rgba(5,2,13,.62)');
    N.vrim.setAttribute('d', rim);
    N.vglow.setAttribute('d', superellipse(cx, cy, a - 6, b - 6, n));
    const P = Math.PI;
    const arcs = [
      [0.955, 1.07 * P, 1.36 * P, 9, .8],
      [0.965, 0.08 * P, 0.30 * P, 7, .5], [0.95, 1.66 * P, 1.80 * P, 5, .4],
    ];
    N.vrefl.innerHTML = arcs.map(([k, t0, t1, sw, op]) =>
      `<path d="${superellipse(cx, cy, a * k, b * k, n, t0, t1, 40, false)}" fill="none" stroke="url(#pe-gs-${id})" stroke-width="${narrow ? sw * 0.8 : sw}" stroke-linecap="round" opacity="${op}"/>`).join('');
    N.vsheen.setAttribute('cx', (w * 0.78).toFixed(0)); N.vsheen.setAttribute('cy', (h * 0.12).toFixed(0));
    N.vsheen.setAttribute('rx', (w * 0.22).toFixed(0)); N.vsheen.setAttribute('ry', (h * 0.07).toFixed(0));
    N.vsheen.setAttribute('transform', `rotate(-14 ${(w * 0.78).toFixed(0)} ${(h * 0.12).toFixed(0)})`);
    N.frame.setAttribute('viewBox', `0 0 ${w} ${h}`);
  }
  function layoutClasses() {
    const narrow = W < 640, short = !narrow && H < 500;
    root.classList.toggle('pe-narrow', narrow);
    root.classList.toggle('pe-tall', narrow && H >= 560);
    root.classList.toggle('pe-short', short);
    root.classList.toggle('pe-mid', !narrow && !short && W < 1100);
    root.classList.toggle('pe-bajo', !narrow && !short && H < 690);
    root.classList.toggle('pe-touch', touch);
  }
  let narrowDefaultApplied = false;
  function onResize() {
    const w = container.clientWidth || innerWidth, h = container.clientHeight || innerHeight;
    if (w === W && h === H && N.frame.getAttribute('viewBox')) return;
    W = w; H = h; layoutClasses(); buildVisor();
    if (!narrowDefaultApplied && (W < 640 || H < 600)) { narrowDefaultApplied = true; setTasksOpen(false); }
  }
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
  ro?.observe(container);
  if (!ro) addEventListener('resize', onResize);

  // ---------------- detección táctil al primer toque (equipos híbridos)
  const onPointer = e => {
    const t = e.pointerType === 'touch';
    if (opts.touch === undefined || opts.touch === 'auto') { if (t !== touch && (t || e.pointerType === 'mouse')) { touch = t; layoutClasses(); updLock(); lastPromptKey = null; } }
  };
  addEventListener('pointerdown', onPointer, true);

  // ---------------- botones
  const onExitClick = () => { for (const f of [...exitFns]) { try { f(); } catch (e) { console.error(e); } } };
  N.exit.addEventListener('click', onExitClick);
  let tasksOpen = true;
  function setTasksOpen(b) { tasksOpen = b; N.tasks.classList.toggle('pe-closed', !b); N.tasksH.setAttribute('aria-expanded', String(b)); }
  const onTasksClick = () => setTasksOpen(!tasksOpen);
  N.tasksH.addEventListener('click', onTasksClick);
  const onHelpX = () => setHelp(false);
  N.helpx.addEventListener('click', onHelpX);
  const onLockClick = e => { e.stopPropagation(); opts.onRequestLock?.(); };
  N.lockc.addEventListener('click', onLockClick);
  if (!opts.onRequestLock) N.lock.classList.add('pe-pass');
  // conmutadores (en táctil son la única forma de encender la linterna o quitar la asistencia)
  const togs = [[N.mAssist, 'asistencia'], [N.mLamp, 'linterna'], [N.mCam, 'camara'], [N.mHelp, 'ayuda']];
  const onTog = e => { const t = togs.find(([n]) => n === e.currentTarget); e.currentTarget.blur(); if (!t) return; if (t[1] === 'ayuda') toggleHelp(); else opts.onToggle?.(t[1]); };
  for (const [n] of togs) n.addEventListener('click', onTog);

  // ---------------- tareas
  let tasksSig = '';
  function renderTasks(list) {
    let sig = '';
    for (const t of list) sig += t.id + '|' + t.estado + '|' + (typeof t.progreso === 'number' ? Math.round(t.progreso * 100) : '-') + '|' + t.titulo + '|' + (t.detalle || '') + ';';
    if (sig === tasksSig) return;
    const firstTime = !tasksSig;
    tasksSig = sig;
    const done = list.filter(t => t.estado === 'hecha').length;
    setT(N.tasksN, `${done}/${list.length}`);
    const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    N.tasksL.innerHTML = list.map(t => {
      const p = typeof t.progreso === 'number' && t.estado === 'activa' && t.progreso > 0 && t.progreso < 1 ? t.progreso : null;
      return `<li class="pe-task pe-${esc(t.estado)}"><span class="pe-ic" aria-hidden="true"></span><span class="pe-tt">${esc(t.titulo)}</span>`
        + (t.estado === 'activa' && t.detalle ? `<span class="pe-td">${esc(t.detalle)}</span>` : '')
        + (p != null ? `<span class="pe-tp"><span class="pe-bar"><i style="transform:scaleX(${p.toFixed(3)})"></i></span><span class="pe-mute">${Math.round(p * 100)} %</span></span>` : '')
        + `<span class="pe-sr">${t.estado === 'hecha' ? 'hecha' : t.estado === 'activa' ? 'en curso' : 'pendiente'}</span></li>`;
    }).join('');
    if (firstTime) N.tasks.hidden = list.length === 0;
    else if (list.length === 0) N.tasks.hidden = true; else N.tasks.hidden = false;
  }

  // ---------------- marcadores
  const marks = new Map();
  function markerEl(m) {
    let el = marks.get(m.id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'pe-mk';
      el.innerHTML = '<i class="pe-mk-d"></i><b class="pe-mk-a"></b><span class="pe-mk-l"><span></span> · <em></em></span>';
      el._lab = el.querySelector('.pe-mk-l > span'); el._dst = el.querySelector('.pe-mk-l em'); el._arr = el.querySelector('.pe-mk-a'); el._rot = el.querySelector('.pe-mk-l');
      N.marks.appendChild(el); marks.set(m.id, el);
    }
    return el;
  }
  function updateMarkers(list, camera, from, activeIds) {
    const seen = new Set();
    // lo que toca ahora: la tarea en curso o, si no hay, la pendiente más cercana
    let sig = null, sd = 1e9;
    for (const m of list || []) {
      if (!m?.position || m.done || (m.kind || 'tarea') === 'taquilla') continue;
      const esc = m.kind === 'esclusa'; if (esc && !activeIds.has(m.id)) continue;
      const d = Math.hypot(m.position.x - from.x, m.position.y - from.y, m.position.z - from.z) * (activeIds.has(m.id) ? 0.01 : 1);
      if (d < sd) { sd = d; sig = m.id; }
    }
    if (camera && list?.length) {
      camera.updateMatrixWorld?.();
      const me = camera.matrixWorldInverse.elements, pe = camera.projectionMatrix.elements;
      const cw = W / 2, ch = H / 2;
      const small = W < 640 || H < 500;
      const hx = cw - (small ? 30 : 40), hyT = ch - (small ? 40 : 50), hyB = ch - (small ? 34 : 44);          // borde de la vista
      const ex = Math.max(60, W < 640 ? cw - 40 : H < 500 ? cw - 230 : Math.min(cw - 285, ch * 1.35)), ey = Math.max(50, W < 640 ? ch * 0.44 : ch - (small ? 62 : 128));   // elipse de las flechas, por dentro de los paneles
      for (const m of list) {
        if (!m || !m.position) continue;
        seen.add(m.id);
        const el = markerEl(m);
        setA(el, 'data-kind', m.kind || 'tarea');
        const p = m.position;
        const vx = me[0] * p.x + me[4] * p.y + me[8] * p.z + me[12];
        const vy = me[1] * p.x + me[5] * p.y + me[9] * p.z + me[13];
        const vz = me[2] * p.x + me[6] * p.y + me[10] * p.z + me[14];
        const qx = pe[0] * vx + pe[4] * vy + pe[8] * vz + pe[12];
        const qy = pe[1] * vx + pe[5] * vy + pe[9] * vz + pe[13];
        const qw = pe[3] * vx + pe[7] * vy + pe[11] * vz + pe[15];
        let sx, sy, off = false, ang = 0;
        if (qw > 1e-4) {
          sx = (qx / qw) * cw; sy = -(qy / qw) * ch;              // relativo al centro, y hacia abajo
          const hy = sy < 0 ? hyT : hyB;
          if (Math.abs(sx) > hx || Math.abs(sy) > hy) off = true;
        } else { sx = qx; sy = -qy; if (Math.abs(sx) + Math.abs(sy) < 1e-6) sy = 1; off = true; }
        if (off) {
          const hy = sy < 0 ? hyT : hyB;
          ang = Math.atan2(sy, sx);
          sx = Math.cos(ang) * ex; sy = Math.sin(ang) * ey; void hy;
        }
        const x = Math.round(cw + sx), y = Math.round(ch + sy);
        setS(el, 'transform', `translate3d(${x}px,${y}px,0)`);
        setC(el, 'pe-off', off);
        const cerca = Math.hypot(sx / cw, sy / ch) < (small ? 0.55 : 0.42);
        setC(el, 'pe-lej', off ? m.id !== sig : !(cerca || m.id === sig));                                       // rótulo solo donde miras o de lo que toca
        setC(el, 'pe-tras', !off && W >= 640 && Math.abs(sx) > cw - 262 && Math.abs(sy) < 118);                   // detrás de un panel
        if (off) setS(el._arr, 'transform', `rotate(${Math.round(ang * 180 / Math.PI)}deg) translateX(14px)`);
        setC(el, 'pe-done', !!m.done);
        setC(el, 'pe-act', !m.done && activeIds.has(m.id));
        const dx = p.x - from.x, dy = p.y - from.y, dz = p.z - from.z;
        const rot = m.label || '', lej = dist(Math.sqrt(dx * dx + dy * dy + dz * dz));
        setT(el._lab, rot); setT(el._dst, lej);
        const med = (rot.length + lej.length + 3) * 3.52 + 12, cx = Math.round(Math.max(med, Math.min(W - med, x)) - x);   // cerca del borde el rótulo se corre hacia dentro para verse entero
        setS(el._rot, 'transform', cx ? `translateX(calc(-50% + ${cx}px))` : '');
        setC(el, 'pe-hid', false);
      }
    }
    for (const [k, el] of marks) if (!seen.has(k)) setC(el, 'pe-hid', true);
  }

  // ---------------- mensajes de radio
  const queue = [];
  let cur = null;           // { texto, de, ms, shown, hold, out }
  const TYPE_CPS = 44;
  function message(texto, { de = 'Ordenador', ms } = {}) {
    if (disposed || !texto) return;
    if (queue.length > 4) queue.shift();
    queue.push({ texto: String(texto), de: String(de || ''), ms: ms ?? Math.min(9000, 2200 + texto.length * 40), t: reloj });
    if (!cur) nextMessage();
  }
  function nextMessage() {
    while (queue.length > 1 && reloj - queue[0].t > 6) queue.shift();   // lo que ya pasó no se cuenta tarde
    cur = queue.shift() || null;
    if (!cur) { setC(N.sub, 'pe-gone', true); return; }
    cur.shown = 0; cur.hold = 0; cur.out = 0;
    setT(N.subDe, cur.de.toUpperCase());
    setC(N.subDe, 'pe-c', SPEAKER[cur.de.toLowerCase()] === 'c' || !SPEAKER[cur.de.toLowerCase()]);
    setT(N.subA, ''); setT(N.subB, cur.texto);
    setC(N.sub, 'pe-gone', false);
    N.sr.textContent = `${cur.de}: ${cur.texto}`;
  }
  let reloj = 0;
  const reduce = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function tickMessage(dt) {
    reloj += dt;
    if (!cur) return;
    if (cur.shown < cur.texto.length) {
      cur.shown = reduce ? cur.texto.length : Math.min(cur.texto.length, cur.shown + dt * TYPE_CPS * (queue.length ? 1.6 : 1));
      const n = Math.floor(cur.shown);
      setT(N.subA, cur.texto.slice(0, n)); setT(N.subB, cur.texto.slice(n));
      return;
    }
    const tope = queue.length ? Math.min(cur.ms / 1000, 0.8 + cur.texto.length * 0.02) : cur.ms / 1000;   // con cola, lo justo para leerlo
    if (cur.hold < tope) { cur.hold += dt; return; }
    if (!cur.out) { setC(N.sub, 'pe-gone', true); }
    cur.out += dt;
    if (cur.out > 0.55) nextMessage();
  }

  // ---------------- notas breves
  const toasts = [];
  function toast(texto, { ms = 2800 } = {}) {
    if (disposed || !texto) return;
    const el = document.createElement('div');
    el.className = 'pe-toast pe-glass';
    el.textContent = texto;
    N.toasts.appendChild(el);
    void el.offsetWidth;   // un reflow para que entre con transición
    el.classList.add('pe-in');
    const t = { el, life: ms / 1000, age: 0 };
    toasts.push(t);
    while (toasts.length > 3) { const o = toasts.shift(); o.el.remove(); }
    N.sr.textContent = texto;
  }
  function tickToasts(dt) {
    for (let i = toasts.length - 1; i >= 0; i--) {
      const t = toasts[i]; t.age += dt;
      if (t.age > t.life && !t.leaving) { t.leaving = true; t.el.classList.remove('pe-in'); }
      if (t.age > t.life + 0.45) { t.el.remove(); toasts.splice(i, 1); }
    }
  }

  // ---------------- avisos
  const warnDefs = {
    cable: { crit: false },
    oxigeno: { crit: false },
    propulsor: { crit: false },
  };
  const warnEls = {};
  for (const k of Object.keys(warnDefs)) {
    const el = document.createElement('div');
    el.className = 'pe-warn-b'; el.hidden = true;
    el.innerHTML = '<i></i><span><span class="pe-wt"></span> <small class="pe-ws"></small></span>';
    el._t = null; el._wt = el.querySelector('.pe-wt'); el._ws = el.querySelector('.pe-ws');
    N.warns.appendChild(el); warnEls[k] = el;
  }
  const warnState = { cable: false, oxigeno: false, propulsor: false };
  function setWarn(k, on, title, sub, crit) {
    const el = warnEls[k];
    if (on) { setT(el._wt, title); setT(el._ws, sub || ''); setC(el, 'pe-crit', crit); }
    if (warnState[k] !== on) {
      warnState[k] = on; setH(el, !on);
      if (on) N.srAlert.textContent = title + (sub ? '. ' + sub : '');
    }
  }

  // ---------------- acción contextual
  let lastPromptKey = null, bUsar = null;
  function updatePrompt(pr) {
    const on = !!(pr && pr.texto);
    setC(N.prompt, 'pe-gone', !on);
    setC(N.ret, 'pe-act', on);
    if (touch) { if (!bUsar?.isConnected) bUsar = document.querySelector('.pe-cm .cm-btn[data-id="pe-usar"]'); if (bUsar) setC(bUsar, 'pe-lista', on); }
    if (!on) return;
    const key = pr.texto + '|' + (pr.tecla || '') + '|' + touch;
    if (key !== lastPromptKey) {
      lastPromptKey = key;
      let k = pr.tecla || null, text = pr.texto;
      if (!k) {
        const m = text.match(KEY_RE);
        if (m) {
          k = m[2];
          text = (text.slice(0, m.index) + m[1] + text.slice(m.index + m[0].length)).replace(/\s+o\s+clic\b/, '').replace(/\s{2,}/g, ' ').trim();
          text = text.charAt(0).toUpperCase() + text.slice(1);
        }
      }
      const capText = k ? (touch ? (TOUCH_NAME[k] || k) : (k === 'clic' ? 'Clic' : k)) : '•';
      setT(N.capT, capText);
      setC(N.cap, 'pe-word', capText.length > 2);
      setT(N.promptT, text);
    }
    const p = typeof pr.progreso === 'number' ? clamp01(pr.progreso) : null;
    setH(N.ring, p == null);
    if (p != null) setA(N.ringC, 'stroke-dashoffset', (RING_C * (1 - p)).toFixed(1));
  }

  // ---------------- guía de controles (una tira discreta al salir)
  let guiaT = 0;
  function guia(ms = 14000) {
    const k = (t, d) => `<span>${t.split(' ').map(x => `<kbd>${x}</kbd>`).join('')} ${d}</span>`;
    N.guia.innerHTML = touch
      ? '<span>Pulgar izquierdo: moverte</span><span>Arrastra a la derecha: mirar</span>'
      : k('W A S D', 'moverte') + k('Espacio', 'subir') + k('Mayús', 'bajar') + k('X', 'frenar') + k('F', 'asideros') + k('R', 'recoger cable') + k('H', 'ayuda');
    guiaT = Math.max(0, ms / 1000);
    setC(N.guia, 'pe-gone', guiaT <= 0);
  }

  // ---------------- ayuda y aviso de control
  function updLock() {
    const show = !locked && !touch && !helpOn;
    setC(N.lock, 'pe-gone', !show);
  }
  function setHelp(b) {
    helpOn = !!b;
    N.help.classList.toggle('pe-gone', !helpOn);
    N.help.setAttribute('aria-hidden', String(!helpOn));
    if (touch) document.querySelector('.cm-root.pe-cm')?.classList.toggle('pe-cm-off', helpOn);
    updLock();
  }
  function toggleHelp() { setHelp(!helpOn); return helpOn; }
  function setLocked(b) {
    locked = !!b;
    if (locked && root.contains(document.activeElement)) document.activeElement.blur?.();
    updLock();
  }

  // ---------------- fundido y visibilidad
  let fadeTimer = 0, fadeResolve = null;
  function fade(to = 1, ms = 600) {
    to = clamp01(+to || 0);
    if (fadeResolve) { fadeResolve(); fadeResolve = null; clearTimeout(fadeTimer); timers.delete(fadeTimer); }
    N.fade.style.transitionDuration = Math.max(0, ms) + 'ms';
    N.fade.style.opacity = String(to);
    N.fade.style.pointerEvents = to > 0.98 ? 'auto' : 'none';
    return new Promise(res => {
      fadeResolve = res;
      fadeTimer = setTimeout(() => { timers.delete(fadeTimer); fadeResolve = null; res(); }, Math.max(0, ms) + 20);
      timers.add(fadeTimer);
    });
  }
  /** Pantalla en negro con un texto mientras se prepara la escena; con null se aparta. */
  function espera(texto) {
    if (texto != null) { N.fadeT.textContent = texto; N.fade.classList.add('pe-esp'); return fade(1, 0); }
    return fade(0, 900).then(() => { N.fade.classList.remove('pe-esp'); N.fadeT.textContent = ''; });
  }
  function setVisible(b) { visible = !!b; root.classList.toggle('pe-hide', !visible); }

  // ---------------- update
  const fromV = { x: 0, y: 0, z: 0 };
  let attReady = false, qAnt = null, inX = 0, inY = 0;
  function update(dt = 0, data = {}) {
    if (disposed) return;
    dt = Math.max(0, Math.min(0.25, dt || 0));
    lastData = data;
    const eva = data.eva || {}, tasks = data.tasks || {};
    const phase = tasks.phase || 'exterior';
    if (phase !== 'fin') clock += dt;
    if (typeof data.tiempo === 'number') clock = data.tiempo;

    // cabecera
    if (data.ubicacion !== undefined) ubicacion = data.ubicacion;
    setT(N.loc, ubicacion || '');
    setT(N.clock, 'T+' + mmss(clock));
    setT(N.phase, phase === 'exterior' ? (eva.inside ? 'En la esclusa' : 'En el exterior') : ((W < 640 || H < 500 ? PHASE_CORTO : PHASE_TXT)[phase] || ''));

    // oxígeno
    const o2 = clamp01(eva.oxygen ?? 1);
    setT(N.o2, String(Math.round(o2 * 100)));
    setT(N.o2t, mmss(eva.oxygenTime ?? 0));
    setA(N.arc, 'stroke-dasharray', `${(ARC_L * o2).toFixed(1)} ${ARC_C.toFixed(1)}`);
    const ka = sstep(0.30, 0.25, o2), kr = sstep(0.18, 0.15, o2);
    const ca = mix3(mix3(C_LILAC, C_AMBER, ka), C_ROSE, kr), cb = mix3(mix3(C_CYAN, C_AMBER, ka), C_ROSE, kr);
    const sa = rgb(ca), sb = rgb(cb);
    setA(N.sa, 'stop-color', sa); setA(N.sb, 'stop-color', sb);
    setS(N.gauge, '--o2', sa);
    setS(N.gauge.parentNode, '--o2c', ka > 0.01 ? sa : 'var(--pe-ink)');

    // propulsor
    const fuel = clamp01(eva.fuel ?? 1);
    setT(N.fuel, Math.round(fuel * 100) + ' %');
    setS(N.fuelb, 'transform', `scaleX(${fuel.toFixed(3)})`);
    setC(N.fuelbar, 'pe-warn', fuel < 0.2 && fuel > 0.005);
    setC(N.fuelbar, 'pe-crit', fuel <= 0.005);
    const suitP = typeof eva.suitPressure === 'number' ? eva.suitPressure : 29.6;
    setT(N.suit, fx(suitP, 1) + ' kPa');

    // navegación
    const tether = eva.tether || {};
    const tl = tether.length ?? 0, tm = tether.max ?? 90;
    const tens = clamp01(tether.tension ?? (tm ? tl / tm : 0));
    setT(N.vel, fx(eva.speed ?? 0, 2) + ' m/s');
    setT(N.dist, fx(eva.distHatch ?? 0, 1) + ' m');
    setT(N.cable, (tl < 10 ? fx(tl, 1) : String(Math.round(tl))) + ' / ' + Math.round(tm) + ' m');
    setS(N.tens, 'transform', `scaleX(${clamp01(tm ? tl / tm : tens).toFixed(3)})`);
    const atLimit = tm > 0 && (tl >= tm - 1 || tens >= 0.93);
    setC(N.tensw, 'pe-warn', !atLimit && tens > 0.8);
    setC(N.tensw, 'pe-crit', atLimit);

    // actitud: dónde queda el «arriba» (+Y) de la nave respecto a la vista
    const q = data.camera?.quaternion || eva.quaternion;
    if (q) {
      const { x, y, z, w } = q;
      const ux = 2 * (x * y + z * w), uy = 1 - 2 * (x * x + z * z), uz = 2 * (y * z - x * w);
      const pitch = Math.asin(Math.max(-1, Math.min(1, -uz))) * 180 / Math.PI;
      if (Math.hypot(ux, uy) > 0.04 || !attReady) {
        attReady = true;
        const roll = Math.atan2(ux, uy) * 180 / Math.PI;
        const r1 = Math.round(roll), p1 = Math.round(pitch);
        setA(N.hz, 'transform', `rotate(${r1}) translate(0 ${(pitch * 0.5).toFixed(1)})`);
        setA(N.car, 'transform', `rotate(${r1})`);
        setT(N.attR, 'alabeo ' + (r1 > 0 ? '+' : r1 < 0 ? '−' : '') + Math.abs(r1) + '°');
        setT(N.attP, 'cabeceo ' + (p1 > 0 ? '+' : p1 < 0 ? '−' : '') + Math.abs(p1) + '°');
      }
    }

    // modos
    setC(N.mAssist, 'pe-on', eva.assist !== false);
    setC(N.mLamp, 'pe-on', !!eva.lamp);
    setT(N.mCamV, eva.view === 'exterior' ? ' · EXTERIOR' : ' · CASCO'); setC(N.mCam, 'pe-ext', eva.view === 'exterior');
    setH(N.mGrab, !eva.grab);
    setH(N.mBrake, !eva.braking);
    setH(N.mReel, !eva.reeling);
    const carry = tasks.carrying;
    setH(N.mCarry, !carry);
    if (carry) setT(N.mCarry.lastChild, carry === 'modulo-viejo' ? 'CARGA · MÓDULO VIEJO' : carry === 'modulo-nuevo' ? 'CARGA · MÓDULO NUEVO' : 'CARGA');
    setC(N.ret, 'pe-ext', eva.view === 'exterior');

    setH(N.mVis, !((data.visor || 0) > 0.3));
    if (guiaT > 0) { guiaT -= dt; if (guiaT <= 0) setC(N.guia, 'pe-gone', true); }

    // la proyección llega un poco tarde cuando giras la cabeza
    if (q && !reduce && dt > 0) {
      if (qAnt) {
        const { x, y, z, w } = q, a = qAnt;   // conj(qAnt) · q en ejes de la vista
        let dx = a.w * x - a.x * w - a.y * z + a.z * y, dy = a.w * y + a.x * z - a.y * w - a.z * x, dw = a.w * w + a.x * x + a.y * y + a.z * z;
        if (dw < 0) { dx = -dx; dy = -dy; }
        const k = 1 - Math.exp(-dt * 7), g = 2 * 9 / dt, lim = (v, m) => Math.max(-m, Math.min(m, v));
        inX += (lim(dy * g, 16) - inX) * k; inY += (lim(dx * g, 11) - inY) * k;
        setS(N.flt, 'transform', `translate3d(${inX.toFixed(1)}px,${inY.toFixed(1)}px,0)`);
      } else qAnt = { x: 0, y: 0, z: 0, w: 1 };
      qAnt.x = q.x; qAnt.y = q.y; qAnt.z = q.z; qAnt.w = q.w;
    }

    // ciclo de la esclusa
    const cyc = phase === 'despresurizando' || phase === 'presurizando';
    setC(N.cycle, 'pe-gone', !cyc);
    if (cyc) {
      const kpa = Math.max(0, tasks.pressure ?? 0);
      setT(N.cycV, fx(kpa, 1));
      setT(N.cycP, phase === 'despresurizando' ? (kpa < 0.5 ? 'Vacío · abriendo compuerta' : 'Despresurizando') : (kpa > 100.8 ? 'Presión de cabina' : 'Presurizando'));
      setT(N.cycA, phase === 'despresurizando' ? '↓' : '↑');
      setS(N.cycB, 'transform', `scaleX(${clamp01(kpa / 101.3).toFixed(3)})`);
      setC(N.cycle, 'pe-up', phase === 'presurizando');
      setC(N.cycle, 'pe-still', phase === 'despresurizando' ? kpa < 0.5 : kpa > 100.8);
    }

    // avisos (con histéresis)
    const kR = touch ? '«Cable»' : 'R', kF = touch ? '«Agarrar»' : 'F';
    const outside = phase === 'exterior' && !eva.inside;
    const tetherOn = outside && (warnState.cable ? (tl >= tm - 2.5 || tens >= 0.88) : atLimit);
    setWarn('cable', tetherOn, 'Cable al límite', `mantén ${kR} para recogerlo o vuelve hacia la esclusa`, false);
    const lowO2 = warnState.oxigeno ? o2 < 0.27 : o2 < 0.25;
    const critO2 = o2 < 0.15;
    setWarn('oxigeno', lowO2 && phase !== 'fin', critO2 ? 'Reserva de oxígeno' : 'Oxígeno bajo',
      critO2 ? `quedan ${mmss(eva.oxygenTime ?? 0)} · toca entrar` : `quedan ${mmss(eva.oxygenTime ?? 0)} · vuelve a la esclusa con calma`, critO2);
    const noFuel = warnState.propulsor ? fuel < 0.01 : fuel <= 0.002;
    setWarn('propulsor', noFuel && outside, 'Sin propulsor', `avanza por los asideros (${kF}) o recoge el cable (${kR})`, false);

    // tareas
    const list = Array.isArray(tasks.list) ? tasks.list : [];
    renderTasks(list);

    // acción contextual
    updatePrompt(tasks.prompt);

    // marcadores
    const activeIds = new Set();
    for (const t of list) if (t.estado === 'activa') activeIds.add(t.id);
    const cam = data.camera;
    const pos = eva.position;
    if (pos) { fromV.x = pos.x; fromV.y = pos.y; fromV.z = pos.z; }
    else if (cam) { const e = cam.matrixWorld.elements; fromV.x = e[12]; fromV.y = e[13]; fromV.z = e[14]; }
    updateMarkers(data.markers || tasks.markers || [], cam, fromV, activeIds);

    tickMessage(dt);
    tickToasts(dt);
  }

  function onExit(fn) { if (typeof fn === 'function') { exitFns.add(fn); return () => exitFns.delete(fn); } return () => {}; }

  function dispose() {
    if (disposed) return;
    disposed = true;
    ro?.disconnect(); if (!ro) removeEventListener('resize', onResize);
    removeEventListener('pointerdown', onPointer, true);
    N.exit.removeEventListener('click', onExitClick);
    N.tasksH.removeEventListener('click', onTasksClick);
    N.helpx.removeEventListener('click', onHelpX);
    N.lockc.removeEventListener('click', onLockClick);
    for (const [n] of togs) n.removeEventListener('click', onTog);
    for (const t of timers) clearTimeout(t); timers.clear();
    if (fadeResolve) { fadeResolve(); fadeResolve = null; }
    exitFns.clear(); marks.clear(); queue.length = 0; toasts.length = 0; cur = null;
    root.remove();
  }

  layoutClasses(); buildVisor(); setLocked(true);
  root.classList.add('pe-boot'); { const t = setTimeout(() => { timers.delete(t); root.classList.remove('pe-boot'); }, 3200); timers.add(t); }
  if (W < 640 || H < 600 || touch) { narrowDefaultApplied = true; setTasksOpen(false); }

  return {
    root, update, message, toast, guia, toggleHelp, setHelp, onExit, setLocked, setVisible, fade, espera, dispose,
    get helpVisible() { return helpOn; },
    get visible() { return visible; },
    setTouch(b) { touch = !!b; layoutClasses(); updLock(); lastPromptKey = null; },
    setTasksOpen,
  };
}

export default createHUD;
