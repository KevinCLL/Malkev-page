
/* ---------------------------------------------------------------------
   Interfaz: ficha del planeta, brújula, mira, avisos, escáner, barras de
   cine y ayuda. Usa las variables de estilo de la nave si existen.
   --------------------------------------------------------------------- */
const CSS_HUD = `
.sp-hud{position:absolute;inset:0;z-index:1;pointer-events:none;overflow:hidden;font-family:var(--f-body,"Exo 2",system-ui,sans-serif);color:var(--text,#e9e2ff);--sp-pan:var(--panel-denso,rgba(18,12,36,.9));--sp-lin:var(--line,rgba(170,140,255,.28));--sp-ap:var(--muted,#a99cd6);--sp-ac:var(--accent,#b59bff);--sp-gl:var(--glow,#7fd6ff);--sp-d:var(--f-display,"Orbitron","Exo 2",sans-serif);--sp-m:var(--f-mono,"JetBrains Mono",ui-monospace,monospace);-webkit-user-select:none;user-select:none;-webkit-text-size-adjust:100%;text-size-adjust:100%}
.sp-hud *{box-sizing:border-box}
.sp-juego{position:absolute;inset:0;transition:opacity .6s}
.sp-hud.sp-encine .sp-juego{opacity:0}
.sp-cab{position:absolute;left:max(18px,env(safe-area-inset-left,0px));top:calc(16px + env(safe-area-inset-top,0px));max-width:min(330px,calc(50% - min(190px,22vw) - 34px));padding:11px 16px 12px;border:1px solid var(--sp-lin);border-radius:12px;background:var(--sp-pan)}
.sp-cab h2{margin:0;font:700 19px/1.15 var(--sp-d);letter-spacing:.06em;color:#fff}
.sp-cab p{margin:5px 0 0;font:500 12px/1.55 var(--sp-m);color:var(--sp-ap)}
.sp-cab p b{font-weight:600;color:var(--text,#e9e2ff)}
.sp-bru{position:absolute;left:50%;top:calc(17px + env(safe-area-inset-top,0px));margin-top:-3px;transform:translateX(-50%);width:calc(min(380px,44vw) + 12px);height:52px;padding:2px 5px;border:1px solid var(--sp-lin);border-radius:12px;background:var(--sp-pan)}
.sp-bru canvas{width:100%;height:100%;display:block;-webkit-mask-image:linear-gradient(90deg,transparent,#000 18%,#000 82%,transparent);mask-image:linear-gradient(90deg,transparent,#000 18%,#000 82%,transparent)}
body:has(.sp-hud.sp-encine) .cm-root{display:none}
.sp-mira{position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px;border-radius:50%;background:rgba(255,255,255,.75);box-shadow:0 0 0 1px rgba(10,5,25,.5);transition:transform .15s,background .15s}
.sp-mira.sp-on{transform:scale(1.5);background:var(--sp-gl)}
.sp-marco{position:absolute;left:0;top:0;opacity:0;transition:opacity .18s;will-change:transform}
.sp-marco i{position:absolute;width:12px;height:12px;border:2px solid var(--sp-gl)}
.sp-marco i:nth-child(1){left:0;top:0;border-right:0;border-bottom:0}.sp-marco i:nth-child(2){right:0;top:0;border-left:0;border-bottom:0}.sp-marco i:nth-child(3){left:0;bottom:0;border-right:0;border-top:0}.sp-marco i:nth-child(4){right:0;bottom:0;border-left:0;border-top:0}
.sp-marco span{position:absolute;left:0;top:100%;margin-top:7px;white-space:nowrap;font:600 12px var(--sp-m);color:#fff;text-shadow:0 1px 6px rgba(5,2,16,.95)}
.sp-marco em{display:block;height:2px;width:0;margin-top:4px;background:var(--sp-gl)}
.sp-prompt{position:absolute;left:50%;bottom:calc(92px + env(safe-area-inset-bottom,0px));transform:translate(-50%,8px);opacity:0;transition:opacity .2s,transform .2s;padding:9px 16px;border:1px solid var(--sp-lin);border-radius:999px;background:var(--sp-pan);font:600 13px var(--sp-m);white-space:nowrap}
.sp-prompt.sp-on{opacity:1;transform:translate(-50%,0)}
.sp-prompt kbd,.sp-ayu kbd{display:inline-block;min-width:20px;padding:2px 6px;margin-right:6px;border:1px solid var(--sp-lin);border-radius:5px;background:rgba(181,155,255,.14);font:600 11px var(--sp-m);color:#fff;text-align:center}
.sp-avisos{position:absolute;left:50%;bottom:calc(142px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:8px;width:max-content;max-width:calc(100vw - 32px)}
.sp-avisos div{max-width:min(520px,100%);padding:10px 16px;border:1px solid var(--sp-ac);border-radius:22px;background:var(--sp-pan);box-shadow:0 0 24px rgba(181,155,255,.25);font:600 13px/1.4 var(--sp-m);letter-spacing:.04em;text-align:center;text-wrap:balance;animation:sp-sube .3s ease both}
.sp-avisos div.sp-fuera{opacity:0;transition:opacity .4s}
@keyframes sp-sube{from{opacity:0;transform:translateY(8px)}}
.sp-prop{position:absolute;left:50%;bottom:calc(70px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);width:150px;height:5px;border-radius:3px;background:rgba(18,12,36,.6);box-shadow:0 0 0 1px var(--sp-lin);opacity:0;transition:opacity .3s}
.sp-prop i{display:block;height:100%;border-radius:3px;background:linear-gradient(90deg,var(--sp-ac),var(--sp-gl));transform-origin:0 50%}
.sp-ficha{position:absolute;right:max(18px,env(safe-area-inset-right,0px));top:calc(78px + env(safe-area-inset-top,0px));width:min(290px,calc(100vw - 36px));padding:14px 16px 15px;border:1px solid var(--sp-lin);border-radius:12px;background:var(--sp-pan);opacity:0;transform:translateX(16px);transition:opacity .3s,transform .3s}
.sp-ficha.sp-on{opacity:1;transform:none}
.sp-ficha small{font:600 11px var(--sp-m);letter-spacing:.08em;color:var(--sp-gl)}
.sp-ficha h3{margin:4px 0 0;font:700 17px/1.2 var(--sp-d);letter-spacing:.03em;color:#fff}
.sp-ficha em{display:block;margin-top:3px;font:italic 400 14px var(--f-body,"Exo 2",system-ui,sans-serif);color:var(--sp-ap)}
.sp-ficha dl{display:grid;grid-template-columns:auto 1fr;gap:3px 14px;margin:10px 0 0;font:500 12px/1.5 var(--sp-m)}
.sp-ficha dt,.sp-ficha dd{margin:0;font:inherit}.sp-ficha dt{color:var(--sp-ap)}.sp-ficha dd{text-align:right}
.sp-ayu{position:absolute;left:max(18px,env(safe-area-inset-left,0px));bottom:calc(18px + env(safe-area-inset-bottom,0px));display:flex;flex-wrap:wrap;gap:6px 16px;max-width:min(620px,calc(100vw - 36px));font:500 12px/1.9 var(--sp-m);color:var(--text,#e9e2ff);padding:9px 14px;border:1px solid var(--sp-lin);border-radius:12px;background:var(--sp-pan);opacity:0;transition:opacity .5s}
.sp-ayu.sp-on{opacity:1}
.sp-cine{position:absolute;inset:0;opacity:0;transition:opacity .5s}
.sp-hud.sp-encine .sp-cine{opacity:1}
.sp-cine::before,.sp-cine::after{content:"";position:absolute;left:0;right:0;height:0;background:#05030c;transition:height .7s cubic-bezier(.2,.7,.2,1)}
.sp-cine::before{top:0}.sp-cine::after{bottom:0}
.sp-hud.sp-encine .sp-cine::before,.sp-hud.sp-encine .sp-cine::after{height:min(11vh,96px)}
.sp-cine div{position:absolute;left:24px;right:24px;bottom:calc(min(11vh,96px) + 20px);text-align:center;text-shadow:0 2px 14px rgba(5,2,16,.9)}
.sp-cine b{display:block;font:700 clamp(16px,2.2vw,24px)/1.25 var(--sp-d);letter-spacing:.05em;color:#fff}
.sp-cine span{display:block;margin-top:6px;font:600 13px var(--sp-m);color:#ddd3ff}
.sp-cine.sp-gran b{font-size:clamp(26px,4.4vw,52px);letter-spacing:.08em}
.sp-cine u{position:absolute;right:max(20px,env(safe-area-inset-right,0px));bottom:calc(min(11vh,96px)/2 - 8px);z-index:1;font:500 12px var(--sp-m);color:var(--sp-ap);text-decoration:none}
.sp-calor{position:absolute;inset:0;opacity:0;background:radial-gradient(ellipse at 50% 55%,transparent 32%,rgba(255,120,50,.34) 72%,rgba(255,190,120,.62) 100%);mix-blend-mode:screen}
.sp-negro{position:absolute;inset:0;background:#05030c;opacity:0;transition:opacity .75s}
.sp-golpe{position:absolute;inset:0;opacity:0;background:radial-gradient(ellipse at 50% 50%,transparent 40%,rgba(255,90,20,.65))}
.sp-raton{position:absolute;left:50%;top:calc(50% + 44px);transform:translateX(-50%);padding:8px 14px;border-radius:999px;background:var(--sp-pan);border:1px solid var(--sp-lin);font:500 12px var(--sp-m);white-space:nowrap;opacity:0;transition:opacity .4s}
.sp-raton.sp-on{opacity:1}
.sp-salir{position:absolute;pointer-events:auto;top:calc(14px + env(safe-area-inset-top,0px));right:max(16px,env(safe-area-inset-right,0px));z-index:3;padding:10px 16px;border-radius:999px;border:1px solid var(--sp-lin);background:var(--sp-pan);color:var(--text,#e9e2ff);font:600 13px var(--sp-m);cursor:pointer}
.sp-salir:hover{border-color:var(--sp-ac)}.sp-salir:focus-visible{outline:2px solid var(--sp-gl);outline-offset:2px}
@media (max-width:1000px){.sp-cab h2{font-size:16px}.sp-cab p{font-size:11px}}
@media (max-width:820px){.sp-cab{max-width:min(300px,calc(100% - 236px));padding:8px 13px 9px}.sp-cab h2{font-size:15px}.sp-cab p{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sp-cab .sp-extra,.sp-cab p:last-child{display:none}.sp-bru{width:calc(min(300px,70vw) + 12px);height:46px}.sp-ficha{width:min(250px,64vw)}}
/* ventana estrecha: tarjeta, brújula y ficha van una debajo de otra, así que un nombre de dos líneas empuja a las demás en vez de quedar debajo. */
@media (max-width:820px) and (min-height:481px){.sp-hud :is(.sp-cab,.sp-bru,.sp-ficha){position:static}.sp-cab{width:fit-content;margin:calc(16px + env(safe-area-inset-top,0px)) 0 0 max(18px,env(safe-area-inset-left,0px))}.sp-bru{margin:10px auto 0;transform:none}.sp-ficha{margin:9px max(18px,env(safe-area-inset-right,0px)) 0 auto}}
@media (pointer:coarse){.sp-ayu{display:none}.sp-prompt{bottom:calc(196px + env(safe-area-inset-bottom,0px))}.sp-avisos{bottom:calc(244px + env(safe-area-inset-bottom,0px))}.sp-prop{bottom:calc(178px + env(safe-area-inset-bottom,0px))}.sp-salir{min-height:44px}}
/* teléfono tumbado: no hay alto para apilarlas, pero caben las tres en fila; la ficha va compacta y a la izquierda de los botones, que si no tapan sus datos */
@media (max-height:480px){.sp-hud .sp-ficha{top:calc(70px + env(safe-area-inset-top,0px));padding:10px 14px 11px}.sp-ficha dl{margin-top:6px}}
@media (max-width:820px) and (max-height:480px){.sp-cab{max-width:calc(50% - min(150px,19vw) - 34px)}.sp-hud .sp-bru{top:calc(17px + env(safe-area-inset-top,0px));width:calc(min(300px,38vw) + 12px)}}
@media (pointer:coarse) and (max-height:480px){.sp-prompt{bottom:66px}.sp-avisos{bottom:112px}.sp-prop{bottom:50px}.sp-hud .sp-ficha{right:calc(90px + max(18px,env(safe-area-inset-right,0px)));width:min(290px,calc(50vw - 126px))}}
/* de pie, la indicación se parte en dos líneas antes que meterse debajo de los botones */
@media (pointer:coarse) and (max-width:480px){.sp-prompt{width:max-content;max-width:calc(100% - 204px);white-space:normal;text-align:center;text-wrap:balance;border-radius:18px}.sp-avisos{bottom:calc(264px + env(safe-area-inset-bottom,0px))}}
@media (prefers-reduced-motion:reduce){.sp-hud *{animation:none!important;transition-duration:.01s!important}}
`;

function crearHUD(lienzo, P, opts) {
  const padre = opts.contenedor || lienzo.parentElement || document.body; if (!document.getElementById('sp-css')) { const s = document.createElement('style'); s.id = 'sp-css'; s.textContent = CSS_HUD; document.head.appendChild(s); }
  const tactil = !!opts.controles?.isTouchDevice?.() || !!opts.tactil; const raiz = document.createElement('div'); raiz.className = 'sp-hud sp-encine'; const nodo = (t, c, p, h) => { const n = document.createElement(t); if (c) n.className = c; if (h != null) n.innerHTML = h; p.appendChild(n); return n; };
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const calor = nodo('div', 'sp-calor', raiz), golpe = nodo('div', 'sp-golpe', raiz), juego = nodo('div', 'sp-juego', raiz);
  const cab = nodo('div', 'sp-cab', juego); nodo('h2', '', cab).textContent = P.nombre; nodo('p', '', cab, `<b>${esc(P.tipoNombre)}</b>`); nodo('p', 'sp-extra', cab, `Gravedad <b>${fmtNum(P.gravedad, 2)} g</b> · <b>${fmtNum(P.temperatura)} °C</b><br>Atmósfera ${esc(P.atmosferaTxt)}`); const linea = nodo('p', '', cab);
  const bru = nodo('div', 'sp-bru', juego), cv = nodo('canvas', '', bru), cx = cv.getContext('2d'); cv.style.position = 'static'; /* la página puede tener una regla para sus lienzos */ const mira = nodo('div', 'sp-mira', juego); const marco = nodo('div', 'sp-marco', juego, '<i></i><i></i><i></i><i></i><span></span>'), rot = marco.querySelector('span');
  const ficha = nodo('div', 'sp-ficha', juego), prompt = nodo('div', 'sp-prompt', juego), avisos = nodo('div', 'sp-avisos', juego); avisos.setAttribute('role', 'status'); avisos.setAttribute('aria-live', 'polite'); const prop = nodo('div', 'sp-prop', juego, '<i></i>'), barra = prop.firstChild; const raton = nodo('div', 'sp-raton', juego); raton.textContent = 'Haz clic para mirar con el ratón';
  const ayu = nodo('div', 'sp-ayu', juego, [['W A S D', 'andar'], ['Mayús', 'correr'], ['Espacio', 'saltar; mantén para el propulsor'], ['E', 'usar y escanear'], ['F', 'linterna'], ['T', 'acelerar el tiempo'], ['L', 'despegar'], ['H', 'ayuda']].map(([k, t]) => `<span><kbd>${k}</kbd>${t}</span>`).join(''));
  const cine = nodo('div', 'sp-cine', raiz), caja = nodo('div', '', cine), cT = nodo('b', '', caja), cS = nodo('span', '', caja), cU = nodo('u', '', cine); cU.textContent = tactil ? 'Toca para saltar' : 'Espacio para saltar'; const negro = nodo('div', 'sp-negro', raiz);
  let salir = null; if (opts.botonVolver) { salir = nodo('button', 'sp-salir', raiz); salir.type = 'button'; salir.textContent = '⟵ Volver a la nave'; salir.onclick = () => opts._salir?.(); }
  padre.appendChild(raiz); if (getComputedStyle(padre).position === 'static' && padre !== document.body) padre.style.position = 'relative'; else if (padre === document.body) raiz.style.position = 'fixed';
  let enCine = true, tFicha = 0, tAyuda = 0, tNegro = 0, tHora = 0, tHola = 0, hola = '', ultimo = {}, conRaton = false, arrastra = false, ayudaVista = false; const vistos = new Map(); const _p = V3();
  const texto = (n, s) => { if (n._t !== s) { n._t = s; n.textContent = s; } }; const clase = (n, c, v) => { if (n['_' + c] !== v) { n['_' + c] = v; n.classList.toggle(c, v); } };
  // el mismo aviso no se repite en 2,6 s; con id null sale siempre (al pulsar T dos veces seguidas hay que decir que el tiempo vuelve a ser el normal)
  function aviso(s, id = s) { const t = now(); if (id && vistos.has(id) && t - vistos.get(id) < 2600) return; vistos.set(id, t); if (opts.avisar) { opts.avisar(s); return; } while (avisos.children.length > 2) avisos.firstChild.remove(); const d = nodo('div', '', avisos); d.textContent = s; setTimeout(() => { d.classList.add('sp-fuera'); setTimeout(() => d.remove(), 450); }, 3600); }
  const RUMBOS = [[0, 'N'], [45, 'NE'], [90, 'E'], [135, 'SE'], [180, 'S'], [225, 'SO'], [270, 'O'], [315, 'NO']];
  function brujula(j, campo, base) {
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (!w) return; if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); } cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, w, h);
    const rumbo = -j.yaw * 180 / Math.PI, amp = 120, dif = (a) => { let d = (a - rumbo) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return d; }; const X = (d) => w / 2 + d / amp * w; cx.textAlign = 'center'; cx.shadowColor = 'rgba(5,2,16,.9)'; cx.shadowBlur = 4;
    for (let a = 0; a < 360; a += 15) { const d = dif(a); if (Math.abs(d) > amp / 2) continue; const r = RUMBOS.find((q) => q[0] === a); if (r) { cx.fillStyle = r[1].length === 1 ? '#fff' : '#cfc3f5'; cx.font = `600 ${r[1].length === 1 ? 14 : 11}px ${getFont()}`; cx.fillText(r[1], X(d), 14); } else { cx.fillStyle = 'rgba(200,185,255,.55)'; cx.fillRect(X(d) - 0.5, 6, 1, 6); } }
    // la cueva más cercana y la nave: si caen casi en el mismo sitio (las dos detrás, por ejemplo) se separan lo justo para leerse
    const tope = amp / 2 - 21, marcas = []; const marca = (x, z, col, forma) => { const dx = x - j.x, dz = z - j.z, d = dif(Math.atan2(dx, -dz) * 180 / Math.PI); marcas.push({ d, px: X(clamp(d, -tope, tope)), dist: Math.hypot(dx, dz), col, forma }); };
    const c = campo.cuevas.filter((q) => Math.hypot(q.cx - j.x, q.cz - j.z) < 900).sort((a, b) => Math.hypot(a.cx - j.x, a.cz - j.z) - Math.hypot(b.cx - j.x, b.cz - j.z))[0]; if (c) marca(c.ex ?? c.cx, c.ez ?? c.cz, '#7fd6ff', 'cueva'); if (j.distanciaNave > base.R * 0.7) marca(0, 0, '#e0d5ff', 'nave');
    if (marcas.length > 1) { const [a, b] = marcas, falta = 42 - Math.abs(a.px - b.px); if (falta > 0) { const q = a.d < b.d ? falta / 2 : -falta / 2; a.px -= q; b.px += q; const sobra = Math.max(0, Math.max(a.px, b.px) - X(tope)) + Math.min(0, Math.min(a.px, b.px) - X(-tope)); a.px -= sobra; b.px -= sobra; } }
    for (const { px, dist, col, forma } of marcas) { cx.fillStyle = col; cx.beginPath(); if (forma === 'nave') { cx.moveTo(px, 18); cx.lineTo(px + 5, 27); cx.lineTo(px, 24.5); cx.lineTo(px - 5, 27); } else { cx.arc(px, 23, 3.4, Math.PI, 0); cx.lineTo(px + 3.4, 27); cx.lineTo(px - 3.4, 27); } cx.fill(); cx.font = `500 10px ${getFont()}`; cx.fillText(dist < 1000 ? Math.round(dist) + ' m' : (dist / 1000).toFixed(1).replace('.', ',') + ' km', px, 38); }
  }
  let fuente = ''; const getFont = () => fuente || (fuente = getComputedStyle(raiz).getPropertyValue('--sp-m') || 'monospace');
  return {
    raiz, aviso,
    cine(o) { if (!o) { enCine = false; clase(raiz, 'sp-encine', false); calor.style.opacity = 0; return; } enCine = true; clase(raiz, 'sp-encine', true); clase(cine, 'sp-gran', !!o.grande); texto(cT, o.texto || ''); texto(cS, o.sub || ''); calor.style.opacity = (o.calor || 0).toFixed(2); },
    // a bordo, al aterrizar salen los avisos de la nave: el de la gravedad espera a que se vayan
    bienvenida() { if (!ayudaVista) { ayudaVista = true; tAyuda = 14; } hola = P.gravedad < 0.55 ? `Gravedad ${fmtNum(P.gravedad, 2)} g: se salta muy alto` : P.gravedad > 1.6 ? `Gravedad ${fmtNum(P.gravedad, 1)} g: el traje ayuda a andar` : ''; tHola = hola ? opts.avisar ? 5.5 : 0.6 : 0; },
    ayuda() { tAyuda = tAyuda > 0 ? 0 : 14; }, ayudaArrastre() { arrastra = true; raton.textContent = 'Arrastra para mirar'; },
    raton(v) { conRaton = v; }, negro(v) { negro.style.opacity = v ? 1 : 0; }, fundido() { negro.style.transition = 'none'; negro.style.opacity = 1; tNegro = 0.08; }, golpe() { golpe.style.transition = 'none'; golpe.style.opacity = 1; requestAnimationFrame(() => { golpe.style.transition = 'opacity .9s'; golpe.style.opacity = 0; }); },
    ficha(o, nuevo, van, total) { ficha.innerHTML = `<small>${nuevo ? 'Descubrimiento nuevo' : esc(o.clase)}</small><h3>${esc(o.nombre)}</h3>${o.latin ? `<em>${esc(o.latin)}</em>` : ''}<dl><dt>Clase</dt><dd>${esc(o.clase)}</dd><dt>Altura</dt><dd>${fmtNum(o.alto, o.alto < 10 ? 1 : 0)} m</dd>${o.nota ? `<dt>Conducta</dt><dd>${esc(o.nota)}</dd>` : ''}<dt>Catálogo</dt><dd>${van} de ${total}</dd></dl>`; clase(ficha, 'sp-on', true); tFicha = 7; },
    pausa() {},
    update(dt, c) {
      const j = c.jugador, e = j.estadoPublico(); if (tNegro > 0) { tNegro -= dt; if (tNegro <= 0) { negro.style.transition = ''; negro.style.opacity = 0; } } if (tFicha > 0) { tFicha -= dt; if (tFicha <= 0) clase(ficha, 'sp-on', false); } if (tAyuda > 0) tAyuda -= dt; clase(ayu, 'sp-on', tAyuda > 0); if (enCine) return; if (tHola > 0 && (tHola -= dt) <= 0) aviso(hola);
      tHora -= dt; if (tHora <= 0) { tHora = 0.5; const h = Math.floor(c.hora), m = Math.floor((c.hora - h) * 60); texto(linea, `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} hora local · catálogo ${e.descubiertos}/${j.totalEspecies}`); }
      brujula(e, c.campo, c.base); barra.style.transform = `scaleX(${e.combustible.toFixed(3)})`; prop.style.opacity = e.combustible < 0.99 ? 1 : 0; clase(raton, 'sp-on', !conRaton && !tactil && (!arrastra || tAyuda > 0));
      const o = j.escaneo?.o || j.mira, cerca = j.cercaNave; const cam = c.camara; let ver = false;
      if (o && !cerca && cam && o.dist < (o.tipo === 'fauna' ? 90 : 26)) { _p.set(o.ref?.x ?? o.x, o.ref?.y ?? o.y, o.ref?.z ?? o.z).project(cam); if (_p.z < 1) { ver = true; const W = raiz.clientWidth, H = raiz.clientHeight, s = clamp(o.alto / Math.max(1, o.dist) * H * 0.55 / Math.tan(cam.fov * Math.PI / 360) * 0.5, 34, H * 0.42), x = (_p.x * 0.5 + 0.5) * W, y = (0.5 - _p.y * 0.5) * H; marco.style.width = marco.style.height = s.toFixed(0) + 'px'; marco.style.transform = `translate(${(x - s / 2).toFixed(1)}px,${(y - s / 2).toFixed(1)}px)`; const ya = j.descubiertos.has(o.clave), txt = j.escaneo ? 'Escaneando…' : ya ? o.nombre : 'Sin catalogar'; texto(rot, txt); marco.style.opacity = j.escaneo ? 1 : ya ? 0.35 : 0.8; } }
      if (!ver) marco.style.opacity = 0; clase(mira, 'sp-on', ver || cerca); const pt = cerca ? 'Subir a la Libélula' : ver && !j.escaneo && !j.descubiertos.has(o.clave) ? 'Escanear' : ''; if (pt !== ultimo.pt) { ultimo.pt = pt; if (pt) prompt.innerHTML = tactil ? `Usar: ${pt[0].toLowerCase()}${pt.slice(1)}` : `<kbd>E</kbd>${pt}`; clase(prompt, 'sp-on', !!pt); }
    },
    dispose() { raiz.remove(); },
  };
}
