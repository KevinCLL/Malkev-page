//# allFunctionsCalledOnLoad
// montaje.js · El cuerpo del capitán dentro de La Malkevnia unificada (extensión, ver CONTRATO.md).
//
// Qué conecta, sin tocar el código de la nave ni de los demás módulos:
//   - el balanceo de la cámara y el sonido de los pasos salen de la zancada del cuerpo;
//   - al usar algo (evento `use`) la mano va hacia ello: pulsar, coger, saludar a Vega, acariciar a Sputnik;
//   - la caja de la Kallax o el libro que sacas (evento `item`) flota sobre la palma izquierda;
//   - en la sala de máquinas la mano sujeta el volante de la válvula que giras;
//   - la palma se levanta ante las puertas, de vez en cuando;
//   - H mira el holo-reloj (sala, rumbo, pasos, pulso, avisos) y G saluda; en el móvil, un botón;
//   - un espejo en el pasillo, junto a la esclusa, para verse y cambiarse de traje;
//   - ajustes propios en el menú de pausa.
// Deja la API del cuerpo en M.cuerpo. Fuera de la nave (universo, vuelo, superficies) no se ve ni se calcula.
import * as Cuerpo from './cuerpo-fps.js';
import { crearVestidor } from './vestidor.js';

const CLAVE = 'malkevnia.cuerpo.v1', OJOS = 1.65;
const ESPEJO = { x: 43.5, z: 13.46, giro: Math.PI };          // pared sur del pasillo, entre dos cuadernas y junto a la esclusa
const limpio = s => String(s ?? '').replace(/<[^>]*>/g, '').replace(/&(amp|lt|gt|quot|#39);/g, (_, k) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }[k])).trim();
const visible = el => !!el && !el.hidden && getComputedStyle(el).display !== 'none';

export default async function montar(M, N = {}, opciones = {}) {
  if (!M?.scene || !M.camera || !M.player || typeof M.onFrame !== 'function') throw new Error('cuerpo-fps: la nave no expone scene, camera, player u onFrame');
  const THREE = M.THREE, bus = M.bus, tactil = matchMedia('(pointer: coarse)').matches;
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const desmontar = [];                                          // lo que hay que deshacer en dispose()
  const oir = (ev, fn) => desmontar.push(bus.on(ev, fn));
  const conf = { traje: 'capitan', tono: 'violeta', casco: true, cabeceo: reducido ? 0.3 : 0.8, manos: true, puertas: true, pista: false };
  try { Object.assign(conf, JSON.parse(localStorage.getItem(CLAVE)) || {}); } catch { /* sin almacenamiento */ }
  if (!Cuerpo.TRAJES[conf.traje]) conf.traje = 'capitan';
  if (!Cuerpo.TONOS[conf.tono]) conf.tono = 'violeta';
  const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(conf)); } catch { /* sin almacenamiento */ } };
  const colores = () => ({ ...Cuerpo.coloresDe(conf.traje, conf.tono), ...premio });
  let premio = {};                                               // colores ganados con un logro (evento equip)

  /* ---------- sonido: una pisada, un paso ---------- */
  // La nave enciende sus pasos con AudioNave.setWalking(); a bordo los marca el cuerpo. En los modos a pantalla
  // completa (superficies…) setWalking sigue haciendo lo suyo.
  const audio = window.AudioNave || null;
  let modo = M.modos?.actual || 'nave';
  if (audio?.setWalking && audio.footstep) {
    const original = audio.setWalking;
    const propio = function (on, op) { if (modo !== 'nave') original.call(audio, on, op); };
    original.call(audio, false); audio.setWalking = propio;
    desmontar.push(() => { if (audio.setWalking === propio) audio.setWalking = original; if (M.player.moving) original.call(audio, true); });
  }

  const cuerpo = await Cuerpo.initPorPartes(M.camera, M.scene, {
    traje: conf.traje, colores: colores(), casco: conf.traje === 'espacial' ? conf.casco : null, cabeceo: conf.cabeceo, manos: conf.manos,
    calidad: M.calidad?.() || 'alta',
    onStep(pie, d) { try { audio?.footstep?.({ intensity: 0.5 + 0.4 * Math.min(1, d.velocidad / 6), pan: pie === 'izquierdo' ? -0.05 : 0.05 }); } catch { /* sin audio todavía */ } },
  });
  desmontar.push(() => cuerpo.dispose());
  modo = M.modos?.actual || 'nave';                            // ha podido cambiar mientras se hacía
  if (M.lastRoom) cuerpo.setHud({ sala: M.lastRoom.name, sub: M.lastRoom.sub });

  /* ---------- cuándo se ve ---------- */
  const inicio = document.getElementById('start');
  let embarcado = !!inicio?.hidden, camaraSuya = true, duerme = false, consola = null;
  const seVe = () => modo === 'nave' && camaraSuya && !duerme;
  const ver = () => cuerpo.setVisible(seVe());
  oir('start', () => { embarcado = true; pista(); });
  oir('mode', d => { modo = d?.mode || 'nave'; if (modo !== 'nave') { soltar(); cuerpo.setReloj(false); } ver(); });
  oir('sleep', d => { duerme = d?.phase === 'start' || d?.phase === 'dream'; ver(); });

  /* ---------- lo que tienes delante ---------- */
  const cosas = M.interact || window.__nave?.interact || [];
  let foco = null, etiqueta = '', gestoFoco = null;
  // las cajas y los libros vienen flotando: basta una mano para llamarlos
  const gestoDe = txt => { const g = Cuerpo.gestoPara(txt); return g !== 'coger' ? g : /\blata\b|cabecera/i.test(txt) ? 'pulsar' : 'atraer'; };
  function mirarFoco(p) {
    let d = 1e9; foco = null;
    for (const it of cosas) { const q = Math.hypot(p.x - it.x, p.z - it.z); if (q < it.r && q < d) { d = q; foco = it; } }
    const txt = foco && !p.seated ? String(typeof foco.label === 'function' ? foco.label() : foco.label ?? '') : '';
    if (txt !== etiqueta) { etiqueta = txt; gestoFoco = gestoDe(limpio(txt)); cuerpo.setHud({ cerca: limpio(txt) }); }
    if (!foco || !gestoFoco || d > 2.2) return null;
    if (gestoFoco === 'atraer' && /mirilla/i.test(etiqueta) && M.modules?.kallax && !M.modules.kallax.hovered) return null;   // la mirilla no apunta a nada
    const cara = d < 0.5 ? 1 : ((foco.x - p.x) * -Math.sin(p.yaw) + (foco.z - p.z) * -Math.cos(p.yaw)) / d;
    return cara > 0.6 ? gestoFoco : null;
  }
  const dir = new THREE.Vector3();
  const alFrente = d => M.camera.getWorldDirection(dir).multiplyScalar(d).add(M.camera.position).clone();
  // el lomo, un poco hacia la cola; si lo tienes de cara y en el suelo, el costado de tu derecha: así la mano no le tapa la cabeza
  const lomo = new THREE.Object3D();
  function seguirLomo() {
    const gato = M.tripulacion?.personajes?.find(q => q.id === 'gato'); if (!gato) return false;
    const p = M.player, giro = gato.root?.rotation.y || 0, fx = Math.sin(giro), fz = Math.cos(giro), dx = gato.x - p.x, dz = gato.z - p.z, d = Math.hypot(dx, dz) || 1;
    const y = gato.y || 0, lado = y < 0.55 ? 0.13 * Math.abs((fx * dx + fz * dz) / d) : 0, atras = 0.06 * (1 - Math.abs((fx * dx + fz * dz) / d));
    lomo.position.set(gato.x - fx * atras - dz / d * lado, y + (lado ? 0.2 : 0.22), gato.z - fz * atras + dx / d * lado);
    return true;
  }
  function objetivoDe(g) {
    if (g === 'atraer') return alFrente(1);
    if (g === 'acariciar') return seguirLomo() ? lomo : alFrente(0.8);
    if (g === 'girar' || g === 'pulsar') { const c = mandoDelReactor(); if (c) return new THREE.Vector3(c.x, c.y, c.z); }
    if ((g !== 'pulsar' && g !== 'girar') || !foco) return null;
    const p = M.player, dx = foco.x - p.x, dz = foco.z - p.z, d = Math.hypot(dx, dz) || 1;
    return (dx * -Math.sin(p.yaw) + dz * -Math.cos(p.yaw)) / d > 0.6 ? new THREE.Vector3(foco.x, 1.05, foco.z) : null;
  }
  oir('use', d => {
    if (modo !== 'nave' || (uso && foco === uso)) return;       // el vestidor lanza su propio gesto
    const txt = limpio(d?.label), g = gestoDe(txt);
    if (/sentar.*consola/i.test(txt)) consola = [...document.querySelectorAll('.mode-hint')].find(e => /rdenes/.test(e.textContent)) || null;
    if (/\bsorbo\b/i.test(txt) && tomarCafe()) return;
    if (g === 'acariciar') acariciar(objetivoDe(g)); else if (g) cuerpo.playGesture(g, { objetivo: objetivoDe(g) });
  });

  /* ---------- agacharse para acariciar a Sputnik cuando está en el suelo ---------- */
  let agacha = 0, mimo = null;                                   // mimo: mientras dura la caricia; el lomo se sigue por si se gira
  function acariciar(objetivo) {
    const este = mimo = (objetivo.isObject3D ? objetivo.position.y : objetivo.y) < 0.55 && !reducido ? {} : null;
    cuerpo.playGesture('acariciar', { objetivo }).then(() => { if (mimo === este) mimo = null; });
  }
  function agacharse(dt, p, cam) {
    if (p.moving || p.seated) mimo = null;
    agacha += ((mimo ? 1 : 0) - agacha) * (1 - Math.exp(-(mimo ? 7 : 5) * dt)); if (agacha < 0.002) agacha = 0;
    if (p.eye == null) cam.position.y = OJOS - 0.6 * agacha;     // aquí también: el balanceo de la nave deja sitio al de la zancada
    if (!mimo || !seguirLomo()) return;
    // la mirada baja hacia él, sin quitarle el ratón a nadie
    const q = lomo.position, dx = q.x - p.x, dz = q.z - p.z, k = 1 - Math.exp(-5 * dt);
    let giro = (Math.atan2(-dx, -dz) - p.yaw) % (Math.PI * 2); if (giro > Math.PI) giro -= Math.PI * 2; else if (giro < -Math.PI) giro += Math.PI * 2;
    p.yaw += giro * k; p.pitch += (Math.max(-1.05, Math.atan2(q.y - cam.position.y, Math.hypot(dx, dz))) + 0.1 - p.pitch) * k;
    cam.rotation.set(p.pitch, p.yaw, 0);
  }

  /* ---------- sala de máquinas: el dedo va al mando de verdad y la mano sujeta el volante mientras giras una válvula ---------- */
  let reactor = null, sinReactor = null;
  function mandoDelReactor() {
    if (!foco || !M.reactor?.controles) return null;
    let mejor = null, d = 0.3; for (const c of M.reactor.controles()) { const q = Math.hypot(c.x - foco.x, c.z - foco.z); if (q < d) { d = q; mejor = c; } }
    return mejor;
  }
  function mirarReactor() {
    if ((M.reactor || null) === reactor) return;                 // esa sala puede montarse antes o después que el cuerpo
    sinReactor?.(); reactor = M.reactor || null;
    sinReactor = reactor?.on?.('modo', d => {
      const c = d?.modo === 'valvula' && reactor.controles?.().find(q => q.id === d.id); let rueda = null;
      if (c) reactor.group.traverse(n => { if (n.name === 'volante' && n.children[0] && n.getWorldPosition(_p).distanceTo(c) < 0.05) rueda = n; });
      if (rueda) cuerpo.sujetar(rueda, { radio: rueda.children[0].scale.x, giro: () => rueda.children[0].rotation.z }); else cuerpo.sujetar(null);
    });
  }
  desmontar.push(() => sinReactor?.());

  /* ---------- cajas y libros: flotan sobre la palma ---------- */
  // La Kallax y la librería llevan el objeto hasta delante de la cámara. Aquí solo se averigua cuál es: el que se acerca.
  let sigue = null;
  const abierto = { juego: () => !!M.modules?.kallax?.isOpen, libro: () => !!M.modules?.libreria?.abierto, taza: () => !!taza()?.sorbo };
  const taza = () => M.extensiones?.camarote?.camarote?._interno?.taza;   // la del camarote: viene sola hasta la boca
  function tomarCafe() { const t = taza(); if (!t?.malla) return false; sigue = { clase: 'taza', antes: null, t: 0 }; cuerpo.presentar(t.malla, { hueco: 0.012 }); return true; }
  const _p = new THREE.Vector3(), _s = new THREE.Vector3();
  const lejania = n => n.getWorldPosition(_p).distanceTo(M.camera.position);
  function soltar() { sigue = null; if (cuerpo.presentando) cuerpo.presentar(null); if (cuerpo.sujetando) cuerpo.sujetar(null); }
  oir('item', d => {
    const clase = d?.kind === 'juego' ? 'juego' : d?.kind === 'libro' || d?.kind === 'manga' ? 'libro' : null;
    const grupo = clase === 'juego' ? M.modules?.kallax?.group : M.modules?.libreria?.group;
    if (!clase || !grupo || modo !== 'nave') return;
    const antes = new Map();
    grupo.traverse(n => {
      if (!n.isMesh || n.isInstancedMesh || !n.visible || !n.geometry) return;
      if (!n.geometry.boundingBox) n.geometry.computeBoundingBox();
      const r = n.geometry.boundingBox.getSize(_p).multiply(n.getWorldScale(_s)).length() / 2;   // un libro es una caja unidad con escala
      if (r > 0.05 && r < 0.45) antes.set(n, { d: lejania(n), r });
    });
    sigue = { clase, antes, t: 0 };
  });
  function seguirObjeto(dt) {
    if (!sigue) return;
    if (!abierto[sigue.clase]()) return soltar();
    if (sigue.clase === 'taza') {                                // junto a la boca la palma se aparta, que taparía el café
      const t = taza().malla, cerca = lejania(t) < 0.55;
      if (cerca === !!cuerpo.presentando) cuerpo.presentar(cerca ? null : t, { hueco: 0.012 });
      return;
    }
    if (!sigue.antes || (sigue.t += dt) < 0.22) return;
    let mejor = null, nota = 0.05;
    for (const [n, a] of sigue.antes) { const cerca = a.d - lejania(n); if (n.parent && n.visible && cerca * a.r > nota * 0.15 && cerca > 0.05) { nota = cerca * a.r / 0.15; mejor = n; } }
    if (mejor) { sigue.antes = null; cuerpo.presentar(mejor, { hueco: 0.07 }); } else if (sigue.t > 1.2) sigue.antes = null;
  }

  /* ---------- puertas: la palma se levanta al llegar, sin repetirse en cada paso ---------- */
  const puertas = (M.layout?.doors || []).map(d => ({ p: new THREE.Vector3(d.x + d.width / 2, 1.36, d.z + d.depth / 2), d: 9, t: -99 }));
  let reloj = 0, ultimaPuerta = -99;
  function mirarPuertas(p) {
    if (!conf.puertas) return;
    for (const q of puertas) {
      const dx = q.p.x - p.x, dz = q.p.z - p.z, d = Math.hypot(dx, dz), llega = d < q.d; q.d = d;
      if (!llega || d > 2.75 || d < 1.7 || !p.moving || reloj - q.t < 75 || reloj - ultimaPuerta < 9) continue;
      if ((dx * -Math.sin(p.yaw) + dz * -Math.cos(p.yaw)) / d < 0.86 || cuerpo.presentando || cuerpo.relojAbierto) continue;
      q.t = ultimaPuerta = reloj; cuerpo.playGesture('puerta', { objetivo: q.p });
    }
  }

  /* ---------- vestidor ---------- */
  const TXT = { capitan: 'Ponerte el uniforme', espacial: 'Ponerte el traje espacial' };
  const otro = () => (conf.traje === 'capitan' ? 'espacial' : 'capitan');
  let vestidor = null, uso = null, cambiando = false;
  const casco = () => (conf.traje === 'espacial' ? conf.casco : null);
  function vestir() { cuerpo.setTraje(conf.traje, colores(), casco()); vestidor?.pintar(otro()); if (uso) uso.label = TXT[otro()]; guardar(); pintarAjustes(); }
  function cambiarTraje() {
    if (cambiando) return; cambiando = true;
    const hacer = () => { conf.traje = otro(); vestir(); cambiando = false; M.hud?.toast?.(conf.traje === 'espacial' ? 'Traje espacial puesto' : 'Uniforme de capitán puesto', { ms: 2200 }); };
    if (M.fadeTo) M.fadeTo(hacer); else hacer();
  }
  if (opciones.espejo !== false) {
    try {
      vestidor = await crearVestidor(cuerpo, { calidad: M.calidad?.() || 'alta' });
      const e = { ...ESPEJO, ...(opciones.espejo || {}) };
      vestidor.grupo.position.set(e.x, 0, e.z); vestidor.grupo.rotation.y = e.giro;
      vestidor.grupo.userData.structural = vestidor.grupo.userData.module = true;
      vestidor.pintar(otro()); M.scene.add(vestidor.grupo);
      const nx = Math.sin(e.giro), nz = Math.cos(e.giro);
      uso = { x: e.x + nx * 1.05, z: e.z + nz * 1.05, r: 1.15, label: TXT[otro()], module: true, run() {
        cuerpo.playGesture('pulsar', { objetivo: vestidor.boton, alContacto() { vestidor.pulsar(); M.audio?.beep?.('ok'); cambiarTraje(); } });
      } };
      M.addInteract(uso);
      desmontar.push(() => { const i = cosas.indexOf(uso); if (i >= 0) cosas.splice(i, 1); vestidor.dispose(); });
      oir('quality', d => vestidor.calidad(d?.calidad));
    } catch (e) { console.warn('cuerpo-fps: vestidor', e); }
  }

  /* ---------- holo-reloj ---------- */
  const dato = (extra, aviso, ms = 45000) => { if (extra) cuerpo.setHud({ extra: extra.toUpperCase() }); if (aviso) cuerpo.notificar(aviso, { ms }); };
  const nombrePlaneta = id => M.planetas?.porId?.(id)?.nombre || String(id || '').replace(/-/g, ' ');
  oir('room', d => { const r = M.rooms?.[d?.id]; if (r) cuerpo.setHud({ sala: r.name, sub: r.sub }); });
  oir('course', d => dato('Rumbo · ' + nombrePlaneta(d?.id)));
  oir('planet', d => d?.name && dato('Última escala · ' + d.name));
  oir('land', d => d?.name && dato('Última escala · ' + d.name));
  oir('achievement', d => d?.name && dato(null, 'Logro: ' + d.name));
  // colores ganados: se aplican al casco y a los ribetes; el resto del traje sigue siendo tuyo
  oir('equip', d => {
    if (d?.slot !== 'casco') return;
    const p = d.palette || {}, c = v => { try { return v == null ? undefined : new THREE.Color(v).getHex(); } catch { return undefined; } };
    const casco = c(p.casco ?? p.base ?? p.principal), visor = c(p.visor ?? p.cristal), ribete = c(p.ribete ?? p.acento ?? p.accent ?? p.luz);
    premio = { ...(casco !== undefined && { cascoColor: casco }), ...(visor !== undefined && { visor }), ...(ribete !== undefined && { ribete }) };
    cuerpo.setTraje(conf.traje, colores());
  });

  /* ---------- teclas y botón táctil ---------- */
  // sentado en el cine se puede mirar la hora; con una ficha, la pausa o un panel delante, no
  const libre = () => embarcado && modo === 'nave' && (!M.modal || (M.player.seated && !visible(document.getElementById('pause')) && !visible(document.getElementById('panel'))));
  let pistaReloj = null; const mirarReloj = () => { if (!libre() || cuerpo.presentando) return; pistaReloj?.remove(); cuerpo.alternarReloj(); };
  const tecla = e => {
    if ((e.code !== 'KeyH' && e.code !== 'KeyG') || e.ctrlKey || e.metaKey || e.altKey || e.target?.matches?.('input,textarea,select,[contenteditable]') || !libre()) return false;
    if (!e.repeat) { if (e.code === 'KeyH') mirarReloj(); else cuerpo.playGesture('saludar'); }
    return true;
  };
  const capturas = M.captures;
  if (capturas) { capturas.push(tecla); desmontar.push(() => { const i = capturas.indexOf(tecla); if (i >= 0) capturas.splice(i, 1); }); }
  if (tactil && M.hud?.pildora) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'cf-reloj'; b.setAttribute('aria-label', 'Mirar el reloj de la muñeca');
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.500" y="6" width="11" height="12" rx="3"/><path d="M9 6l.6-3h4.800l.6 3M9 18l.6 3h4.800l.6-3M12 9.500V12l1.800 1.300"/></svg>Reloj';
    b.addEventListener('click', e => { e.stopPropagation(); mirarReloj(); });
    desmontar.push(M.hud.pildora('cuerpo-reloj', b));
    // en el móvil el botón de sonido vive en el mismo sitio que las píldoras: si coinciden, el reloj baja
    const sonido = document.getElementById('sound');
    const apartar = () => {
      b.style.marginTop = ''; if (!sonido) return;
      const a = b.getBoundingClientRect(), s = sonido.getBoundingClientRect();
      if (a.width && s.width && a.left < s.right && s.left < a.right && a.top < s.bottom + 4 && s.top < a.bottom) b.style.marginTop = Math.ceil(s.bottom + 8 - a.top) + 'px';
    };
    apartar(); oir('start', () => setTimeout(apartar, 60)); addEventListener('resize', apartar);
    desmontar.push(() => removeEventListener('resize', apartar));
  }
  let tPista = conf.pista ? -1 : 7;                              // la primera vez, un aviso de que el reloj y el vestidor existen
  function pista() {
    const ayuda = document.getElementById('help');
    if (tactil) return;
    const poner = () => { if (ayuda && ayuda.innerHTML && !/reloj/.test(ayuda.textContent)) ayuda.insertAdjacentHTML('beforeend', ' · <b>H</b> reloj'); };
    if (ayuda) { const ob = new MutationObserver(poner); ob.observe(ayuda, { childList: true }); poner(); desmontar.push(() => ob.disconnect()); }
  }

  /* ---------- ajustes en el menú de pausa ---------- */
  const estilo = document.createElement('style');
  estilo.textContent = `
.cf-aj{display:grid;gap:14px;font:500 14px var(--f-txt,"Exo 2",system-ui,sans-serif);color:var(--text,#efe9ff)}
.cf-aj fieldset{border:0;margin:0;padding:0;min-width:0;display:grid;gap:6px}
.cf-aj legend,.cf-aj label.cf-l{padding:0;display:flex;justify-content:space-between;width:100%;font-size:14px;color:var(--muted,#b5a9de)}
.cf-op{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:4px;padding:4px;border-radius:14px;background:rgba(170,140,255,.1)}
.cf-op button{min-height:44px;border:0;border-radius:10px;background:none;color:inherit;font:inherit;cursor:pointer;display:grid;place-items:center;padding:0 6px}
.cf-op button:hover{background:rgba(170,140,255,.14)}
.cf-op button[aria-pressed=true]{background:var(--accent,#b59bff);color:var(--void,#07050f)}
.cf-op button:focus-visible,.cf-aj input:focus-visible,.cf-reloj:focus-visible{outline:2px solid var(--glow,#8fe3ff);outline-offset:2px}
.cf-op i{width:22px;height:22px;border-radius:50%;border:2px solid rgba(255,255,255,.75)}
.cf-aj input[type=range]{width:100%;height:44px;margin:0;accent-color:var(--accent,#b59bff);background:none}
.cf-n{margin:0;color:var(--muted,#b5a9de)}.cf-n kbd{font:600 12px var(--f-mono,monospace);color:var(--text,#efe9ff);padding:2px 7px;border:1px solid var(--line,rgba(170,140,255,.28));border-radius:6px}
.cf-reloj{display:flex;align-items:center;gap:8px;min-height:44px;padding:0 16px 0 12px;border-radius:999px;border:1px solid var(--line,rgba(170,140,255,.28));background:var(--panel,rgba(18,12,36,.72));color:var(--text,#efe9ff);font:600 13px var(--f-mono,monospace);backdrop-filter:blur(6px)}
.cf-reloj svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}`;
  document.head.appendChild(estilo); desmontar.push(() => estilo.remove());
  const caja = document.createElement('div'); caja.className = 'cf-aj';
  const grupos = [];
  function grupo(titulo, clave, valores, cambiar) {
    const f = document.createElement('fieldset'), l = document.createElement('legend'), o = document.createElement('div');
    l.textContent = titulo; o.className = 'cf-op'; f.append(l, o); caja.append(f);
    const botones = valores.map(([v, txt, color]) => {
      const b = document.createElement('button'); b.type = 'button';
      if (color) { const i = document.createElement('i'); i.style.background = color; b.append(i); b.setAttribute('aria-label', txt); b.title = txt; } else b.textContent = txt;
      b.addEventListener('click', () => { if (conf[clave] === v) return; conf[clave] = v; cambiar(); guardar(); pintarAjustes(); }); o.append(b); return [v, b];
    });
    grupos.push(() => { for (const [v, b] of botones) b.setAttribute('aria-pressed', String(conf[clave] === v)); });
    return f;
  }
  grupo('Traje', 'traje', [['capitan', 'Uniforme'], ['espacial', 'Espacial']], vestir);
  grupo('Color', 'tono', Object.entries(Cuerpo.TONOS).map(([id, t]) => [id, t.nombre, t.muestra]), () => cuerpo.setTraje(conf.traje, colores()));
  const fCasco = grupo('Casco', 'casco', [[true, 'Puesto'], [false, 'Quitado']], () => { if (conf.traje === 'espacial') cuerpo.setCasco(conf.casco); });
  grupo('Manos a la vista', 'manos', [[true, 'Sí'], [false, 'No']], () => cuerpo.setVisible({ manos: conf.manos }));
  grupo('Palma al llegar a una puerta', 'puertas', [[true, 'Sí'], [false, 'No']], () => { });
  const lb = document.createElement('label'); lb.className = 'cf-l'; lb.htmlFor = 'cf-cabeceo'; lb.textContent = 'Balanceo al andar '; const vb = document.createElement('span'); lb.append(vb);
  const rb = Object.assign(document.createElement('input'), { type: 'range', id: 'cf-cabeceo', min: 0, max: 150, step: 5 });
  rb.addEventListener('input', () => { conf.cabeceo = rb.value / 100; cuerpo.setCabeceo(conf.cabeceo); guardar(); pintarAjustes(); });
  const fb = document.createElement('fieldset'); fb.append(lb, rb); caja.append(fb);
  if (!tactil) { const n = document.createElement('p'); n.className = 'cf-n'; n.innerHTML = '<kbd>H</kbd> mirar el reloj · <kbd>G</kbd> saludar'; caja.append(n); }
  function pintarAjustes() { for (const g of grupos) g(); fCasco.hidden = conf.traje !== 'espacial'; fCasco.style.display = fCasco.hidden ? 'none' : ''; rb.value = Math.round(conf.cabeceo * 100); vb.textContent = conf.cabeceo < 0.02 ? 'sin balanceo' : Math.round(conf.cabeceo * 100) + ' %'; }
  pintarAjustes();
  if (M.pausa?.seccion) desmontar.push(M.pausa.seccion('Tu cuerpo', caja));

  /* ---------- bucle: después de que la nave coloque la cámara ---------- */
  const previo = { x: M.player.x, z: M.player.z };
  desmontar.push(M.onFrame((t, dt) => {
    reloj += dt;
    if (modo !== 'nave') return;
    const p = M.player, cam = M.camera;
    // si la cámara la lleva otro (una siesta, una cinemática), el cuerpo no va pegado a ella. Quien la mueva puede
    // correr después que esto, así que también se mira dónde estaba al pintar el fotograma anterior.
    const m = cam.matrixWorld.elements;
    const suya = Math.hypot(cam.position.x - p.x, cam.position.z - p.z) < 0.05 && Math.hypot(m[12] - previo.x, m[14] - previo.z) < 0.2;
    previo.x = p.x; previo.z = p.z;
    if (suya !== camaraSuya) { camaraSuya = suya; ver(); }
    if (!suya || duerme) return;
    agacharse(dt, p, cam);
    if (consola && !visible(consola)) consola = null;
    if (tPista > 0 && embarcado && (tPista -= dt) <= 0) {
      if (libre()) { conf.pista = true; guardar(); pistaReloj = M.hud?.toast?.(tactil ? 'Toca «Reloj» para mirar tu muñeca. En el pasillo hay un espejo para cambiarte de traje.' : 'Pulsa H para mirar tu reloj. En el pasillo hay un espejo para cambiarte de traje.', { ms: 7000 }); } else tPista = 3;
    }
    seguirObjeto(dt); mirarReactor();
    const listo = mirarFoco(p);
    mirarPuertas(p);
    vestidor?.update(dt, foco === uso);
    cuerpo.update(dt, { moving: !!p.moving, seated: !!p.seated, interacting: p.seated || cuerpo.relojAbierto ? null : listo, lowered: !embarcado || !!consola || sigue?.clase === 'taza' || cam.position.y > OJOS + 0.2 });   // al bajar del techo tras la cinemática, las manos suben al llegar
  }));

  // para los demás módulos: gestos, espejos (crearEspejo) y figuras (crearFigura)
  const publico = Object.assign(Object.create(cuerpo), { crearFigura: Cuerpo.crearFigura, TRAJES: Cuerpo.TRAJES, CAPAS: Cuerpo.CAPAS, vestidor });
  try { if (!M.cuerpo) M.cuerpo = publico; } catch { /* API sellada */ }
  if (embarcado) pista();
  ver();

  return {
    cuerpo: publico, conf,
    dispose() {
      for (const f of desmontar.reverse()) { try { f?.(); } catch (e) { console.warn('cuerpo-fps', e); } }
      try { if (M.cuerpo === publico) delete M.cuerpo; } catch { /* API sellada */ }
    },
  };
}
