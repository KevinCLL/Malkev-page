// planetario.js · El planetario holográfico de La Malkevnia
//
//   planetarium(objeto3D, sim, opts)  -> maqueta para el puente (sin DOM, renderer ni bucle)
//   planetarium(elemento, sim, opts)  -> pantalla completa: tiempo, destinos, viajes y eclipses
//
// Las dos dibujan el mismo simulador, así que lo que se ve en el puente es lo que se abre.
// Devuelven { update(dt), dispose(), … }; ver README.md.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Holograma, COLOR, RUIDO_BASE, rgb } from './holograma.js';
import { NIVELES_TIEMPO, diasDesdeFecha, fechaDesdeDias, textoDuracion, TAU, clamp, makeRng, norm, sub } from './orbitas.js';

const UA_KM = 149597870.7, MASA_TIERRA = 3.0034896149157645e-6;
const NIVELES = NIVELES_TIEMPO.slice(0, 11);

export function planetarium(contenedor, sim, opts = {}) {
  return contenedor?.isObject3D ? enPuente(contenedor, sim, opts) : enPantalla(contenedor, sim, opts);
}

/** Estrella (o par con planetas) en cuyo dominio está la nave. */
export function nucleoDe(sim, id = sim.nave.dominante) {
  let c = sim.cuerpo(id) || sim.raiz;
  while (c.padre && c.tipo !== 'estrella' && !c.virtual) c = sim.cuerpo(c.padre);
  const p = c.padre ? sim.cuerpo(c.padre) : null; // un par cerrado se mira entero
  return p && p.virtual && !c.hijos.some((h) => sim.cuerpo(h).tipo === 'planeta') && p.hijos.some((h) => sim.cuerpo(h).tipo === 'planeta') ? p : c;
}

/** Lo que conviene encuadrar: el subsistema de la nave o, si el viaje va a otra estrella, todo. */
function nucleoConRuta(sim, plan) {
  const a = nucleoDe(sim); if (!plan || plan.error) return a;
  return nucleoDe(sim, plan.destino) === a ? a : sim.raiz;
}

/**
 * Ritmo del reloj (días por segundo) para seguir un viaje en menos de un minuto: la espera pasa
 * rápido; la salida y la llegada, despacio. Sin viaje en marcha devuelve null.
 */
export function ritmoDeViaje(sim) {
  const p = sim.nave.plan; if (!p || sim.nave.estadoViaje === 'aparcada' || sim.t >= p.llegada) return null;
  const f = (sim.t - p.salida) / p.duracion;
  return f < 0 ? Math.max((p.salida - sim.t) / 0.9, p.duracion / 60) : (p.duracion / 22) * (0.3 + 1.4 * Math.sin(Math.PI * clamp(f, 0, 1)) ** 2);
}

/* ================================================================== */
/*  Maqueta del puente                                                  */
/* ================================================================== */

function enPuente(padre, sim, { radio = 0.72, inclinacion = 0.34, calidad = 'media', rotulos = true } = {}) {
  let centro = nucleoDe(sim);
  const holo = new Holograma(sim, { detalle: 'puente', calidad, centro: centro.id }), g = new THREE.Group(), res = [];
  const medir = () => { holo.centro = centro.id; holo.raiz.scale.setScalar(radio / holo.mapa.extensionDe(centro.id)); };
  medir();
  const inclinado = new THREE.Group(); inclinado.rotation.x = inclinacion; g.add(inclinado);
  const giro = new THREE.Group(); inclinado.add(giro); giro.add(holo.group);
  const rejilla = holo.crearRejilla(1, 0.42); rejilla.scale.setScalar(radio * 1.12); giro.add(rejilla);
  // Haz del proyector y motas de polvo que flotan en él. El clamp hace falta: con multimuestreo vU.y pasa de 1 en el borde y pow de un negativo es NaN en Windows
  const cono = new THREE.CylinderGeometry(radio * 1.1, radio * 0.42, 0.62, 48, 1, true); cono.translate(0, -0.33, 0);
  const haz = new THREE.ShaderMaterial({ name: 'orbitas:haz', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float uT; varying vec2 vU; void main(){ float r=.75+.25*sin(vU.x*188.5+uT*.4)*sin(vU.x*69.1-uT*.23), k=pow(clamp(1.-vU.y,0.,1.),1.6)*r; gl_FragColor=vec4(vec3(.42,.3,1.)*k*.2,1.); \n#include <colorspace_fragment>\n }' });
  const rng = makeRng('polvo'), n = calidad === 'baja' ? 60 : 160, pos = new Float32Array(3 * n), motas = [];
  for (let k = 0; k < n; k++) motas.push([radio * 1.05 * Math.sqrt(rng()), rng.range(0, TAU), rng.range(-0.5, 0.42), rng.range(0.004, 0.02)]);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pm = new THREE.PointsMaterial({ color: 0xb8a4ff, size: 0.0045, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
  const polvo = new THREE.Points(pg, pm); polvo.frustumCulled = false;
  g.add(new THREE.Mesh(cono, haz), polvo); res.push(cono, haz, pg, pm);

  const carteles = [], titulo = rotulos ? cartel(0.052) : null, sitio = rotulos ? cartel(0.034) : null;
  if (titulo) { titulo.s.position.set(0, radio * 0.62, 0); g.add(titulo.s, sitio.s); carteles.push(titulo, sitio); }
  let t = 0, plan = null, cada = 0; const v = new THREE.Vector3();
  const api = {
    group: g, holo, sim,
    update(dt) {
      t += dt; haz.uniforms.uT.value = t; giro.rotation.y = t * 0.018;
      if ((cada -= dt) < 0) {
        cada = 0.6;
        const c = nucleoConRuta(sim, sim.nave.estadoViaje === 'aparcada' ? null : sim.nave.plan); if (c !== centro) { centro = c; medir(); holo.ponerRuta(sim.nave.plan?.prediccion ?? null, sim.nave.plan?.maniobras ?? []); }
        if (sim.nave.plan !== plan) { plan = sim.nave.plan; holo.destino = plan?.destino ?? null; holo.ponerRuta(plan?.prediccion ?? null, plan?.maniobras ?? []); }
        titulo?.poner(sim.nombre, 'rgba(233,226,255,.95)');
        const d = sim.cuerpo(sim.nave.dominante); sitio?.poner(plan && sim.nave.estadoViaje !== 'aparcada' ? `Rumbo a ${sim.cuerpo(plan.destino).nombre}` : `En órbita de ${d.nombre}`, '#ffc98a');
      }
      holo.update(dt);
      for (let k = 0; k < n; k++) { const m = motas[k]; m[2] += m[3] * dt; if (m[2] > 0.42) m[2] = -0.5; const a = m[1] + t * 0.03; pos[3 * k] = m[0] * Math.cos(a); pos[3 * k + 1] = m[2]; pos[3 * k + 2] = m[0] * Math.sin(a); }
      pg.attributes.position.needsUpdate = true;
      if (sitio) { g.updateMatrixWorld(true); holo.nave.getWorldPosition(v); g.worldToLocal(v); sitio.s.position.set(v.x, v.y + 0.06, v.z); }
    },
    dispose() { holo.dispose(); carteles.forEach((c) => c.dispose()); res.forEach((r) => r.dispose()); g.removeFromParent(); },
  };
  padre.add(g); api.update(0);
  return api;
}

/** Rótulo de texto que mira a la cámara (alto en metros). */
function cartel(alto) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), tex = new THREE.CanvasTexture(c), m = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }), s = new THREE.Sprite(m);
  tex.colorSpace = THREE.SRGBColorSpace; s.renderOrder = 8; let previo = null;
  return { s, poner(txt, color) {
    if (txt === previo) return; previo = txt;
    const f = '600 44px "Exo 2", system-ui, sans-serif'; x.font = f; const w = Math.ceil(x.measureText(txt).width) + 40;
    tex.dispose(); c.width = w; c.height = 72; x.font = f; x.textBaseline = 'middle'; x.textAlign = 'center'; x.shadowColor = 'rgba(120,90,255,.9)'; x.shadowBlur = 12; x.fillStyle = color; x.fillText(txt, w / 2, 37); tex.needsUpdate = true;
    s.scale.set((alto * w) / 72, alto, 1);
  }, dispose() { tex.dispose(); m.dispose(); } };
}

/* ================================================================== */
/*  Pantalla completa                                                   */
/* ================================================================== */

const CSS = `
.mkor{--v:var(--void,#07050f);--pn:var(--panel-denso,rgba(18,12,36,.9));--ln:var(--line,rgba(170,140,255,.28));--tx:var(--text,#e9e2ff);--mu:var(--muted,#a99cd6);--ac:var(--accent,#b59bff);--gl:var(--glow,#7fd6ff);--me:#6affc8;--am:#ffc27a;--ro:#ff8aa8;
  --fd:var(--f-display,"Orbitron","Exo 2",system-ui,sans-serif);--fb:var(--f-body,"Exo 2",system-ui,sans-serif);--fm:var(--f-mono,"JetBrains Mono",ui-monospace,monospace);
  position:absolute;inset:0;overflow:hidden;background:var(--v);color:var(--tx);font:400 14px/1.45 var(--fb);-webkit-font-smoothing:antialiased;color-scheme:dark;user-select:none;-webkit-user-select:none}
.mkor *,.mkor *::before{box-sizing:border-box}
.mkor canvas.mkor-c{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab}
.mkor canvas.mkor-c.sobre{cursor:pointer}.mkor canvas.mkor-c:active{cursor:grabbing}
.mkor button{font:600 12px/1.2 var(--fm);letter-spacing:.03em;color:var(--tx);background:transparent;border:1px solid var(--ln);border-radius:999px;padding:9px 14px;cursor:pointer;-webkit-tap-highlight-color:transparent}
.mkor button:hover{border-color:var(--ac);background:rgba(181,155,255,.14)}
.mkor :focus-visible{outline:2px solid var(--gl);outline-offset:2px}
.mkor button[aria-pressed=true],.mkor button[aria-checked=true]{background:rgba(181,155,255,.18);border-color:var(--ac);color:var(--gl)}
.mkor .pri{font:700 12px/1.2 var(--fd);letter-spacing:.1em;text-transform:uppercase;background:var(--ac);border-color:var(--ac);color:var(--v);box-shadow:0 0 22px rgba(181,155,255,.4);padding:12px 20px}
.mkor .pri:hover{background:#c7b4ff;border-color:#c7b4ff}.mkor button:disabled{opacity:.45;cursor:default;box-shadow:none}
.mkor .ey{font:600 10.5px/1.3 var(--fm);letter-spacing:.22em;text-transform:uppercase;color:var(--mu)}
.mkor .pn{position:absolute;background:var(--pn);border:1px solid var(--ln);border-radius:14px;z-index:4;scrollbar-width:thin;scrollbar-color:var(--ln) transparent}
.mkor .cab{position:absolute;z-index:4;left:max(20px,env(safe-area-inset-left,0px));top:calc(18px + env(safe-area-inset-top,0px));max-width:min(420px,52vw);pointer-events:none}
.mkor h1{font:700 24px/1.15 var(--fd);letter-spacing:.02em;margin:5px 0 4px;text-wrap:balance}
.mkor .cab p{margin:0;color:var(--mu);font-size:13.5px}.mkor::before{content:'';position:absolute;z-index:3;inset:0 0 auto;height:150px;pointer-events:none;background:linear-gradient(rgba(5,3,12,.78),rgba(5,3,12,.4) 55%,transparent)}
.mkor .der{position:absolute;z-index:6;right:max(20px,env(safe-area-inset-right,0px));top:calc(18px + env(safe-area-inset-top,0px));display:flex;gap:8px;align-items:flex-start}
.mkor .der>button,.mkor .der .cp>button{background:var(--pn)}
.mkor .cp{position:relative}.mkor .cp .pn{right:0;top:calc(100% + 8px);width:236px;padding:8px;z-index:9}.mkor .cp .ep{width:min(330px,calc(100vw - 28px));padding:10px;max-height:min(440px,60vh);overflow:auto}.mkor .ep p{margin:6px 8px;color:var(--mu)}
.mkor .cp label{display:flex;align-items:center;gap:10px;padding:7px 8px;border-radius:8px;cursor:pointer}.mkor .cp label:hover{background:rgba(181,155,255,.1)}
.mkor input[type=checkbox]{accent-color:var(--ac);width:16px;height:16px;margin:0}
.mkor .ls{left:max(20px,env(safe-area-inset-left,0px));top:calc(112px + env(safe-area-inset-top,0px));width:268px;max-height:calc(100% - 262px);overflow:auto;padding:8px}
.mkor .ls ul{list-style:none;margin:0;padding:0}.mkor .ls li>button{display:grid;grid-template-columns:14px 1fr auto;gap:10px;align-items:center;width:100%;text-align:left;border-color:transparent;border-radius:9px;padding:6px 9px;font:400 14px/1.25 var(--fb);letter-spacing:0}
.mkor .ls li.lu>button{padding-left:26px;font-size:13px}.mkor .ls li.es>button{font-weight:600;color:#ffe2b8}
.mkor .ls i{width:10px;height:10px;border-radius:50%;box-shadow:0 0 8px currentColor;background:currentColor;justify-self:center}.mkor .ls li.lu i{width:7px;height:7px}
.mkor .ls small{color:var(--mu);font:500 11px var(--fm)}.mkor .ls .aq small{color:var(--am)}
.mkor .fi{right:max(20px,env(safe-area-inset-right,0px));top:calc(72px + env(safe-area-inset-top,0px));width:336px;max-height:calc(100% - 196px);overflow:auto;padding:18px}
.mkor .fi h2{font:700 19px/1.2 var(--fd);margin:4px 30px 2px 0;letter-spacing:.02em}.mkor .fi .x{position:absolute;right:10px;top:10px;width:34px;height:34px;padding:0;font:400 15px var(--fb)}
.mkor .fi .sub{color:var(--mu);margin:0 0 12px}.mkor dl{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;margin:0 0 14px;font-size:13.5px}.mkor dt{color:var(--mu)}.mkor dd{margin:0;text-align:right;font-variant-numeric:tabular-nums}
.mkor .fi h3{font:600 10.5px var(--fm);letter-spacing:.22em;text-transform:uppercase;color:var(--mu);margin:16px 0 8px}
.mkor .fi p{margin:0 0 12px;color:#d5caf5}.mkor .av{border:1px solid rgba(255,194,122,.4);background:rgba(255,194,122,.08);border-radius:10px;padding:9px 12px;font-size:13px;color:#ffdcae!important}
.mkor .cuerpo{margin:0 0 14px}.mkor .fila{display:flex;gap:8px;flex-wrap:wrap}.mkor .fila .pri{flex:1}
.mkor .ec{list-style:none;margin:0;padding:0;display:grid;gap:4px}.mkor .ec button{display:grid;grid-template-columns:1fr auto;gap:2px 10px;width:100%;text-align:left;border-radius:10px;font:400 13.5px/1.35 var(--fb);letter-spacing:0;padding:8px 11px}.mkor .ec small{color:var(--mu);font-size:12.5px;grid-column:1}.mkor .ec em{font:600 11px var(--fm);color:var(--gl);grid-row:1/3;grid-column:2;align-self:center}
.mkor .op{display:grid;gap:8px;margin:0 0 12px}.mkor .op button{border-radius:12px;text-align:left;padding:11px 14px;font:400 13px/1.4 var(--fb);letter-spacing:0;color:var(--mu)}.mkor .op b{display:block;font:600 14.5px var(--fb);color:var(--tx)}.mkor .op button[aria-checked=true] b{color:var(--gl)}
.mkor .ti{left:50%;bottom:calc(20px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);display:grid;grid-template-columns:auto auto minmax(150px,210px) auto;gap:8px 14px;align-items:center;padding:11px 18px;border-radius:18px;white-space:nowrap}
.mkor .ti .bt{display:flex;gap:6px}.mkor .ti .bt button{width:40px;height:40px;padding:0;display:grid;place-items:center;font:400 14px var(--fb)}
.mkor .fe{min-width:176px}.mkor .fe b{display:block;font:600 15px/1.25 var(--fm);font-variant-numeric:tabular-nums}.mkor .fe span{color:var(--mu);font-size:12.5px}
.mkor input[type=range]{width:100%;height:28px;margin:0;accent-color:var(--ac);background:transparent;cursor:pointer}
.mkor .ve{text-align:center}.mkor .ve span{display:block;color:var(--mu);font-size:12.5px;margin-top:-3px}.mkor .ve span.li{color:var(--am)}
.mkor .mo{position:absolute;z-index:4;left:max(20px,env(safe-area-inset-left,0px));bottom:calc(26px + env(safe-area-inset-bottom,0px));display:flex;background:var(--pn);border:1px solid var(--ln);border-radius:999px;padding:3px}.mkor .mo button{border-color:transparent;padding:8px 13px}
.mkor .vi{left:50%;top:calc(18px + env(safe-area-inset-top,0px));transform:translateX(-50%);padding:10px 18px;border-radius:16px;min-width:300px;text-align:center;font-size:13.5px}
.mkor .vi b{color:var(--am);font-weight:600}.mkor .vi .ba{height:3px;border-radius:9px;background:rgba(255,194,122,.18);margin-top:8px;overflow:hidden}.mkor .vi .ba i{display:block;height:100%;background:var(--am);transform-origin:0 50%}
.mkor .cl{left:max(20px,env(safe-area-inset-left,0px));top:calc(112px + env(safe-area-inset-top,0px));width:min(268px,calc(100vh - 306px));padding:12px}.mkor .cl canvas{width:100%;aspect-ratio:1;border-radius:9px;display:block}.mkor .cl p{margin:10px 2px;font-size:13px;color:var(--mu)}.mkor .cl b{display:block;color:var(--tx);font:600 14.5px/1.3 var(--fb)}.mkor .cl button{width:100%}.mkor.mirando .ls,.mkor.mirando .fi,.mkor.mirando .vi{display:none!important}
.mkor .ns{position:absolute;inset:0;z-index:2;pointer-events:none;overflow:hidden}.mkor .ns span{position:absolute;left:0;top:0;white-space:nowrap;font:500 12px/1 var(--fb);letter-spacing:.02em;color:#cfc3f5;text-shadow:0 0 5px #05030c,0 0 2px #05030c,0 0 10px #05030c;will-change:transform;transition:opacity .25s;opacity:0}
.mkor .ns .es{color:#ffe2b8;font-weight:600;font-size:13px}.mkor .ns .lu{font-size:11px;color:#a99cd6}.mkor .ns .na{color:var(--am);font-weight:600}.mkor .ns .de{color:var(--me);font-weight:600}.mkor .ns .el{color:var(--gl);font-weight:600}.mkor .ns .lg{color:var(--gl);font:600 11px var(--fm)}
.mkor .to{position:absolute;z-index:8;left:50%;bottom:calc(112px + env(safe-area-inset-bottom,0px));transform:translate(-50%,8px);background:var(--pn);border:1px solid var(--ln);border-radius:999px;padding:9px 18px;font-size:13.5px;opacity:0;transition:.35s;pointer-events:none;text-align:center;max-width:calc(100vw - 32px)}.mkor .to.on{opacity:1;transform:translate(-50%,0)}
.mkor .so,.mkor .mm{display:none}.mkor [hidden]{display:none!important}
@media (max-width:1180px){.mkor .mo{bottom:calc(112px + env(safe-area-inset-bottom,0px))}.mkor .ls{max-height:calc(100% - 330px)}}
@media (min-width:761px) and (max-width:1180px){.mkor .vi{left:max(20px,env(safe-area-inset-left,0px));top:calc(104px + env(safe-area-inset-top,0px));transform:none;width:268px;min-width:0;text-align:left}.mkor.viajando .ls{top:calc(192px + env(safe-area-inset-top,0px));max-height:calc(100% - 410px)}.mkor.mirando .mo{display:none}}
@media (max-width:980px),(max-height:520px){.mkor .so{display:block}.mkor .ls:not(.ab){display:none}}
@media (max-width:760px) and (min-height:521px){
  .mkor h1{font-size:18px}.mkor .cab{left:max(14px,env(safe-area-inset-left,0px));top:calc(14px + env(safe-area-inset-top,0px));max-width:calc(100vw - 28px)}.mkor .cab p{font-size:12.5px}.mkor.volver .cab{max-width:calc(100vw - 200px)}.mkor.volver .cab p{white-space:nowrap}.mkor .der{right:auto;left:max(12px,env(safe-area-inset-left,0px));top:calc(80px + env(safe-area-inset-top,0px))}.mkor .der [data-a=salir]{position:fixed;right:max(12px,env(safe-area-inset-right,0px));top:calc(12px + env(safe-area-inset-top,0px))}.mkor .cp{position:static}.mkor .cp .pn{left:0;right:auto}
  .mkor .ls,.mkor .fi{left:max(10px,env(safe-area-inset-left,0px));right:max(10px,env(safe-area-inset-right,0px));width:auto;top:auto;bottom:calc(130px + env(safe-area-inset-bottom,0px));max-height:min(46%,400px)}
  .mkor .ti{left:max(10px,env(safe-area-inset-left,0px));right:max(10px,env(safe-area-inset-right,0px));bottom:calc(10px + env(safe-area-inset-bottom,0px));transform:none;grid-template-columns:auto 1fr auto;gap:4px 10px;padding:9px 12px}.mkor .fe{min-width:0;text-align:right;grid-column:2/4;grid-row:1}.mkor .fe b{font-size:13px}.mkor .ti .bt{grid-row:1}.mkor .ve{grid-column:1/3;grid-row:2}.mkor .ah{grid-column:3;grid-row:2}
  .mkor .mo{display:none}.mkor .mm{display:flex;gap:6px;padding:8px 4px 4px;border-top:1px solid var(--ln);margin-top:6px}.mkor .mm button{flex:1;padding:8px}
  .mkor .vk{display:none}.mkor .vi{top:calc(138px + env(safe-area-inset-top,0px));min-width:0;width:calc(100vw - 28px);padding:9px 14px}.mkor .cl{left:max(10px,env(safe-area-inset-left,0px));top:calc(138px + env(safe-area-inset-top,0px));width:152px;padding:8px}.mkor .cl p{margin:8px 2px;font-size:12px}.mkor .cl b{font-size:13px}.mkor .to{bottom:calc(128px + env(safe-area-inset-bottom,0px));border-radius:16px}
}
@media (max-height:520px){
  .mkor::before{height:96px}.mkor h1{font-size:17px;margin:3px 0 0}.mkor .cab{left:max(14px,env(safe-area-inset-left,0px));top:calc(10px + env(safe-area-inset-top,0px));max-width:calc(100vw - 460px)}.mkor .cab p{display:none}.mkor .der{right:max(10px,env(safe-area-inset-right,0px));top:calc(8px + env(safe-area-inset-top,0px));gap:6px}.mkor .cp .ep{max-height:calc(100vh - 140px)}
  .mkor .ls,.mkor.viajando .ls{left:max(10px,env(safe-area-inset-left,0px));top:calc(60px + env(safe-area-inset-top,0px));width:250px;max-height:calc(100% - 138px)}.mkor .fi{right:max(10px,env(safe-area-inset-right,0px));top:calc(60px + env(safe-area-inset-top,0px));width:min(300px,44vw);max-height:calc(100% - 138px);padding:14px}
  .mkor .ti{bottom:calc(8px + env(safe-area-inset-bottom,0px));padding:6px 14px;gap:4px 12px}.mkor .fe{min-width:158px}.mkor .fe b{font-size:14px}.mkor .mo{display:none}.mkor .mm{display:flex;gap:6px;padding:8px 4px 4px;border-top:1px solid var(--ln);margin-top:6px}.mkor .mm button{flex:1;padding:8px}
  .mkor .vi{left:max(10px,env(safe-area-inset-left,0px));top:calc(60px + env(safe-area-inset-top,0px));transform:none;width:250px;min-width:0;padding:8px 14px;text-align:left;font-size:13px}.mkor .ls.ab~.vi{display:none}.mkor .vk{display:none}
  .mkor .cl{left:max(10px,env(safe-area-inset-left,0px));top:calc(60px + env(safe-area-inset-top,0px));width:290px;padding:10px;display:grid;grid-template-columns:122px 1fr;gap:2px 12px;align-content:start}.mkor .cl canvas{grid-row:1/3}.mkor .cl p{margin:2px 0;font-size:12.5px}.mkor .cl b{font-size:13.5px}.mkor .cl button{align-self:end;padding:8px}.mkor .to{bottom:calc(82px + env(safe-area-inset-bottom,0px))}
}
@media (pointer:coarse){.mkor button{min-height:44px}.mkor .ls li>button{min-height:44px}.mkor .ti .bt button{width:44px;height:44px}.mkor .fi .x{width:44px;min-height:44px}.mkor .cp label{min-height:44px}}
@media (prefers-reduced-motion:reduce){.mkor .to{transition:none}}
`;

const HTML = `
<canvas class="mkor-c" aria-label="Maqueta tridimensional del sistema. Arrastra para girar y toca un cuerpo para ver su ficha."></canvas>
<div class="ns" aria-hidden="true"></div>
<header class="cab"><div class="ey">Planetario</div><h1></h1><p></p></header>
<div class="der"><button class="so" data-a="lista" aria-expanded="false">Destinos</button><div class="cp"><button data-a="eclipses" aria-expanded="false">Eclipses</button><div class="pn ep" hidden></div></div><div class="cp"><button data-a="capas" aria-expanded="false">Capas</button><div class="pn ca" hidden></div></div><button data-a="salir" hidden>⟵ Volver a la nave</button></div>
<nav class="pn ls" aria-label="Cuerpos del sistema"><ul></ul></nav>
<aside class="pn fi" aria-live="polite" hidden></aside>
<div class="pn vi" hidden><span></span><div class="ba"><i></i></div></div>
<div class="pn cl" hidden><canvas width="384" height="384"></canvas><p><b></b><span></span></p><button data-a="dejar">Dejar de mirar</button></div>
<div class="mo" role="group" aria-label="Cálculo de las órbitas"><button data-m="kepler" title="Órbitas exactas con sus precesiones. Puedes ir a cualquier fecha.">Kepler</button><button data-m="n-cuerpos" title="Todos tiran de todos: puede haber choques, capturas y fugas.">N-cuerpos</button></div>
<div class="pn ti" role="group" aria-label="Tiempo"><div class="bt"><button data-a="atras" aria-label="Invertir el tiempo" title="Invertir el tiempo (R)">⇄</button><button data-a="pausa" aria-label="Pausa" title="Pausa (espacio)"></button></div><div class="fe"><b></b><span></span></div><div class="ve"><input type="range" min="0" max="${NIVELES.length - 1}" step="1" aria-label="Velocidad del tiempo"><span></span></div><button class="ah" data-a="ahora" title="Volver a la fecha de hoy">Ahora</button></div>
<div class="to" role="status"></div>`;

const _formatos = new Map(), formato = (clave, crear) => { let f = _formatos.get(clave); if (!f) _formatos.set(clave, (f = crear())); return f; }; // crear uno cuesta mucho más que usarlo
const nf = (x, d = 1, m = 0) => formato(`${d} ${m}`, () => new Intl.NumberFormat('es-ES', { maximumFractionDigits: d, minimumFractionDigits: m })).format(Number(x));
const fecha = (d, op) => formato(JSON.stringify(op), () => new Intl.DateTimeFormat('es-ES', { ...op, timeZone: 'UTC' })).format(d);
const cifra = (x) => (x === 0 ? '0' : Math.abs(x) >= 1e6 ? potencia(x) : nf(x, Math.abs(x) >= 100 ? 0 : Math.abs(x) >= 1 ? 2 : clamp(1 - Math.floor(Math.log10(Math.abs(x))), 2, 5)));
const potencia = (x) => { const e = Math.floor(Math.log10(Math.abs(x))); return `${nf(x / 10 ** e, 1)}·10${String(e).split('').map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c] ?? '⁻').join('')}`; };
const distancia = (ua) => (ua < 0.02 ? `${nf(ua * UA_KM, 0)} km` : `${nf(ua, ua < 1 ? 3 : 2)} UA`);
const css = (h) => `#${rgb(h).getHexString()}`;
const TIPO = { estrella: 'Estrella', planeta: 'Planeta', luna: 'Luna', cometa: 'Cometa' };
const NOMBRE_TIPO = { gaseoso: 'Gigante gaseoso', jupiter_caliente: 'Júpiter caliente', gigante_helado: 'Gigante helado', mini_neptuno: 'Minineptuno', oceanico: 'Mundo oceánico', archipielago: 'Mundo archipiélago', vergel: 'Mundo vergel', pantanoso: 'Mundo pantanoso', helado: 'Mundo helado', tundra: 'Mundo de tundra', desertico: 'Mundo desértico', volcanico: 'Mundo volcánico', rocoso: 'Mundo rocoso' };
const NOMBRE_LUNA = { rocoso: 'Luna rocosa', helado: 'Luna helada', volcanico: 'Luna volcánica', desertico: 'Luna desértica', tundra: 'Luna de tundra', oceanico: 'Luna oceánica' };
const ECLIPSE = { solar: 'Eclipse', lunar: 'Eclipse de luna', estelar: 'Eclipse entre estrellas' }, CLASE = { total: 'total', anular: 'anular', parcial: 'parcial', penumbral: 'penumbral', transito: 'tránsito' };

/** `actual` (otro instante) quita el año cuando es el mismo. */
export function textoFecha(t, hora = true, actual = null) {
  const d = fechaDesdeDias(t), mismo = d && actual !== null && fechaDesdeDias(actual)?.getUTCFullYear() === d.getUTCFullYear();
  if (!d || Math.abs(t) > 2.9e6) return `Año ${nf(2000 + t / 365.2425, 0)}`;
  return fecha(d, { day: 'numeric', month: 'short', ...(mismo ? {} : { year: 'numeric' }) }).replace(/\./g, '') + (hora ? `, ${fecha(d, { hour: '2-digit', minute: '2-digit' })}` : '');
}

function enPantalla(contenedor, simInicial, opts) {
  let sim = simInicial, vivo = true, enMarcha = false;
  const calidad = opts.calidad ?? 'media', oyentes = new Map(), emitir = (e, d) => (oyentes.get(e) || []).forEach((f) => { try { f(d); } catch (x) { console.error(x); } });
  if (!document.getElementById('mkor-css')) { const s = document.createElement('style'); s.id = 'mkor-css'; s.textContent = CSS; document.head.appendChild(s); }
  const el = document.createElement('div'); el.className = 'mkor'; el.innerHTML = HTML; contenedor.appendChild(el);
  const $ = (s) => el.querySelector(s), lienzo = $('canvas.mkor-c');

  /* ---------------- Escena ---------------- */
  const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance' }); // los bordes los suaviza el destino del compositor
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.debug.checkShaderErrors = !!window.MALKEVNIA_DEPURAR || /[?&]depurar=1/.test(location.search); // preguntar por los errores de cada sombreador hace esperar a la tarjeta
  let dpr = Math.min(devicePixelRatio || 1, calidad === 'baja' ? 1 : calidad === 'media' ? 1.5 : 2);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05030c);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.02, 4000), mandos = new OrbitControls(camera, lienzo);
  Object.assign(mandos, { enableDamping: true, dampingFactor: 0.07, enablePan: false, rotateSpeed: 0.55, zoomSpeed: 0.8, minPolarAngle: 0.08, maxPolarAngle: Math.PI - 0.08, autoRotateSpeed: 0.18 });
  const fondo = crearFondo(); scene.add(fondo.g);
  let composer = null, bloom = null;
  if (calidad !== 'baja') {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: calidad === 'alta' ? 4 : 2 }));
    bloom = haloRedondo(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.6, 0.95));
    composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(sumarAlFinal(bloom, new OutputPass()));
  }
  let holo = null, rejilla = null, foco = null, vuelo = null, quieto = 0; const objetivo = new THREE.Vector3(), antes = new THREE.Vector3(), v = new THREE.Vector3();
  const capas = { nombres: true }; let ancho = 1, alto = 1;

  /* ---------------- Interfaz ---------------- */
  const ficha = $('.fi'), lista = $('.ls'), reloj = { fecha: $('.fe b'), nota: $('.fe span'), vel: $('.ve span'), barra: $('.ve input') }, pausa = $('[data-a=pausa]'), caja = $('.ca'), cajaE = $('.ep'), nombres = $('.ns'), viaje = $('.vi'), cielo = $('.cl');
  let sentido = 1, nivel = 4, seleccion = null, propuesta = null, autom = null, vista = null, avisoT = 0, limitado = 0;
  const etiquetas = new Map(), bajas = [];

  const CAPAS = [['orbitas', 'Órbitas'], ['nombres', 'Nombres'], ['zona', 'Zona habitable'], ['cinturones', 'Cinturones y troyanos'], ['lagrange', 'Puntos de Lagrange'], ['esferas', 'Esfera de influencia'], ['sombras', 'Cono de sombra'], ['real', 'Distancias reales']];
  const activas = { orbitas: true, nombres: true, zona: true, cinturones: true, lagrange: true, esferas: false, sombras: true, real: false };
  caja.innerHTML = CAPAS.map(([k, n]) => `<label><input type="checkbox" data-c="${k}" ${activas[k] ? 'checked' : ''}>${n}</label>`).join('') + `<div class="mm">${$('.mo').innerHTML}</div>`;
  caja.addEventListener('change', (e) => { const k = e.target.dataset.c; activas[k] = e.target.checked; ponerCapas(); });
  function ponerCapas() {
    if (!holo) return; Object.assign(holo.capas, { orbitas: activas.orbitas, zona: activas.zona, cinturones: activas.cinturones, lagrange: activas.lagrange, esferas: activas.esferas, sombras: activas.sombras }); capas.nombres = activas.nombres;
    const m = activas.real ? 'real' : 'maqueta'; if (holo.mapa.modo !== m) { holo.setModo(m); if (rejilla) rejilla.visible = m !== 'real'; enfocar(foco, true); }
  }

  const aviso = (txt, ms = 4200) => { const a = $('.to'); a.textContent = txt; a.classList.add('on'); avisoT = performance.now() + ms; };

  function pintarTiempo() {
    pausa.textContent = sim.pausado ? '▶' : '❚❚'; pausa.setAttribute('aria-label', sim.pausado ? 'Reanudar' : 'Pausa');
    reloj.barra.value = nivel; $('[data-a=atras]').setAttribute('aria-pressed', sentido < 0);
    for (const b of el.querySelectorAll('[data-m]')) b.setAttribute('aria-pressed', b.dataset.m === sim.modo);
  }
  function ponerVelocidad(k, s = sentido, manual = true) { nivel = clamp(k, 0, NIVELES.length - 1); sentido = s; if (manual) autom = null; sim.setEscalaTiempo(NIVELES[nivel].dias * sentido); pintarTiempo(); }

  function pintarLista() {
    const filas = [], sel = seleccion ? sim.cuerpo(seleccion) : null, abierto = sel?.tipo === 'luna' ? sel.padre : seleccion, donde = sim.nave.dominante;
    const fila = (c, cls, dato) => filas.push(`<li class="${cls}${c.id === donde ? ' aq' : ''}"><button data-id="${c.id}"${c.id === seleccion ? ' aria-pressed="true"' : ''}><i style="color:${css(c.color)}"></i><span></span><small>${c.id === donde ? 'aquí' : dato}</small></button></li>`) && nombresLista.push(c.nombre);
    const nombresLista = [];
    const de = (id) => sim.cuerpo(id).hijos.map((h) => sim.cuerpo(h)).filter((h) => !h.destruido), por = (a, b) => (sim.alm.orb[a.indice]?.a ?? 0) - (sim.alm.orb[b.indice]?.a ?? 0);
    const planetas = (id) => { for (const p of de(id).filter((h) => h.tipo === 'planeta').sort(por)) { fila(p, 'pl', distancia(sim.alm.orb[p.indice].a)); if (p.id === abierto) for (const l of de(p.id).filter((h) => h.tipo === 'luna').sort(por)) fila(l, 'lu', distancia(sim.alm.orb[l.indice].a)); } };
    const nodo = (c) => { const comp = sim.alm.comp[c.indice]; if (comp) { comp.forEach((k) => nodo(sim.cuerpos[k])); planetas(c.id); } else if (!c.destruido) { fila(c, 'es', c.datos?.claseNombre ? `clase ${c.subtipo}`.replace('clase agujero-negro', 'agujero negro').replace(/clase ([a-zé-]{3,})/, '$1').replace(/-/g, ' ') : ''); planetas(c.id); } };
    nodo(sim.raiz); for (const k of sim.cuerpos) if (k.tipo === 'cometa' && !k.destruido) fila(k, 'co', 'cometa');
    const y = lista.scrollTop; lista.firstElementChild.innerHTML = filas.join(''); lista.querySelectorAll('li span').forEach((s, i) => { s.textContent = nombresLista[i]; }); lista.scrollTop = y;
  }

  function cabecera() {
    const n = (t) => sim.cuerpos.filter((c) => c.tipo === t && !c.destruido).length, e = n('estrella'), p = n('planeta'), l = n('luna');
    $('h1').textContent = sim.nombre;
    $('.cab p').textContent = [sim.meta.arquitecturaNombre || (e > 1 ? `${e} estrellas` : 'Una estrella'), `${p} planeta${p === 1 ? '' : 's'}`, `${l} luna${l === 1 ? '' : 's'}`].join(' · ');
  }

  const vuelta = (w) => (Math.abs(w) > 1e-12 ? textoDuracion(TAU / Math.abs(w)) : null);
  function datosDe(c) {
    const d = [], x = c.padre && !c.virtual ? sim.elementos(c.id) : null, padre = c.padre ? sim.cuerpo(c.padre) : null;
    if (c.tipo === 'estrella') {
      d.push(['Masa', `${cifra(c.masa)} soles`], ['Radio', c.radio * UA_KM < 5e4 ? `${nf(c.radio * UA_KM, 0)} km` : `${cifra(c.radio / 0.00465047)} soles`]);
      if (c.luminosidad > 0) d.push(['Brillo', `${cifra(c.luminosidad)} soles`]); if (c.temperaturaK) d.push(['Temperatura', `${nf(c.temperaturaK, 0)} K`]);
      const par = padre && sim.alm.comp[padre.indice]?.includes(c.indice) ? sim.elementos(padre.id) : null;
      if (par) d.push(['Separación', distancia(par.a)], ['Una vuelta', textoDuracion(par.periodo)], ['Excentricidad', nf(par.e, 3)]);
      return d;
    }
    if (x) {
      d.push(['Distancia media', distancia(x.a)], ['Una vuelta', x.e < 1 ? textoDuracion(x.periodo) : 'no vuelve'], ['Excentricidad', nf(x.e, 3)]);
      if (c.tipo === 'cometa') d.push(['Más cerca', distancia(x.periapsis)], ['Más lejos', distancia(x.apoapsis)]);
      const g = x.precesion?.perihelio ? vuelta(x.precesion.perihelio) : null; if (g && c.tipo !== 'cometa') d.push(['Su órbita gira en', g]);
    }
    const mt = c.masa > 0 ? c.masa / MASA_TIERRA : c.datos?.masaTierra ?? 0;
    if (c.tipo !== 'cometa') { if (mt > 0) d.push(['Masa', `${cifra(mt)} Tierras`]); d.push(['Radio', `${nf(c.radioKm, 0)} km`]); }
    if (c.tipo === 'planeta') d.push(['Día', c.acoplado ? 'siempre la misma cara' : textoDuracion(c.periodoRotacion ?? 1)]);
    if (Number.isFinite(c.soi) && c.masa > 0 && c.tipo !== 'cometa') d.push(['Retiene lunas hasta', distancia(0.4 * c.hill)]);
    const m = c.tipo === 'luna' || c.tipo === 'planeta' ? sim.mareas(c.id) : null, f = m?.fuentes?.slice().sort((a, b) => b.alturaAbultamientoM - a.alturaAbultamientoM)[0];
    if (f && f.alturaAbultamientoM > 0.01) d.push(['Marea', f.alturaAbultamientoM >= 1000 ? `${nf(f.alturaAbultamientoM / 1000, 1)} km` : `${nf(f.alturaAbultamientoM, 2)} m`]);
    return d;
  }

  const subtitulo = (c) => c.tipo === 'estrella' ? c.datos?.claseNombre || 'Estrella' : c.tipo === 'luna' ? `${NOMBRE_LUNA[c.subtipo] ?? 'Luna'} de ${sim.cuerpo(c.padre).nombre}` : c.tipo === 'planeta' ? [c.datos?.tipoNombre ?? NOMBRE_TIPO[c.subtipo] ?? 'Planeta', c.datos?.zonaNombre?.toLowerCase()].filter(Boolean).join(', ') : TIPO[c.tipo] ?? '';

  function pintarFicha() {
    const c = seleccion ? sim.cuerpo(seleccion) : null;
    if (!c || c.destruido) { ficha.hidden = true; ficha._id = null; dejar('ficha'); return; }
    const aqui = sim.nave.dominante === c.id && sim.nave.estadoViaje === 'aparcada', est = sim.estabilidad().cuerpos[c.id], mismo = ficha._id === c.id && !ficha.hidden, y = ficha.scrollTop;
    ficha._id = c.id; ficha.hidden = false; ficha.innerHTML = `<div class="ey"></div><button class="x" data-a="cerrar" aria-label="Cerrar">✕</button><h2></h2><p class="sub"></p><p class="av" hidden></p><div class="cuerpo"></div><dl></dl><div class="ecl"></div>`;
    ficha.querySelector('.ey').textContent = TIPO[c.tipo]; ficha.querySelector('h2').textContent = c.nombre; ficha.querySelector('.sub').textContent = subtitulo(c);
    if (est?.estado === 'inestable') { const a = ficha.querySelector('.av'); a.hidden = false; a.textContent = `Órbita inestable: ${est.motivo}.`; }
    const dl = ficha.querySelector('dl'); if (propuesta?.id === c.id) dl.remove(); else for (const [k, x] of datosDe(c)) { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = k; d.textContent = x; dl.append(t, d); }
    const q = ficha.querySelector('.cuerpo');
    if (propuesta?.id === c.id) pintarPropuesta(q);
    else {
      const enCurso = sim.nave.plan && sim.nave.estadoViaje !== 'aparcada', va = enCurso && sim.nave.plan.destino === c.id;
      q.innerHTML = `<div class="fila"><button class="pri" data-a="destino" ${aqui || enCurso ? 'disabled' : ''}>${aqui ? 'Estamos aquí' : va ? 'En camino' : 'Fijar destino'}</button><button data-a="centrar">Centrar</button></div>`;
      if (c.tipo === 'planeta' || c.tipo === 'luna' || c.tipo === 'estrella') pintarEclipses(c);
    }
    ficha.scrollTop = mismo ? y : 0;
  }

  /* Lo largo (eclipses y rutas) va por partes: unos milisegundos de cada fotograma, sin parar la imagen. Pedir otra vez lo mismo deja a medias lo anterior. */
  const largas = new Map(), aLoLargo = (clave, hacer) => { largas.set(clave, hacer()); }, dejar = (clave) => largas.delete(clave);
  function adelantar(ms = 5) {
    const tope = performance.now() + ms;
    for (const [k, g] of largas) while (performance.now() < tope) { let x; try { x = g.next(); } catch (e) { console.warn('planetario', k, e); x = { done: true }; } if (largas.get(k) !== g) break; if (x.done) { largas.delete(k); break; } }
  }
  const buscarEclipses = function* (o) { const ev = yield* sim.proximosEclipsesPorPartes({ minimo: 0.004, ...o }); return ev.filter((e) => e.fin > sim.t); };
  /** Los primeros `n`, dando paso antes a parejas distintas que a repeticiones. */
  const variados = (ev, n, clave = (e) => `${e.ocultador}|${e.receptor}|${e.tipo}`) => { const vistos = new Map(); return ev.map((e) => { const k = clave(e), i = vistos.get(k) || 0; vistos.set(k, i + 1); return [i, e]; }).sort((a, b) => a[0] - b[0] || (b[1].clase === 'total') - (a[1].clase === 'total') || a[1].maximo - b[1].maximo).slice(0, n).map((x) => x[1]).sort((a, b) => a.maximo - b.maximo); };
  function ponerEclipses(q, ev, conSitio) {
    q.innerHTML = `<ul class="ec">${ev.map(() => '<li><button><span></span><small></small><em>Ver</em></button></li>').join('')}</ul>`;
    q.querySelectorAll('button').forEach((b, i) => {
      const e = ev[i], n = (id) => sim.cuerpo(id).nombre, cl = CLASE[e.clase] ?? e.clase ?? ''; b._e = e;
      b.querySelector('span').textContent = e.tipo === 'solar' ? `${n(e.ocultador)} tapa a ${n(e.estrella)}` : e.tipo === 'lunar' ? `${n(e.receptor)} entra en la sombra` : `${n(e.ocultador)} pasa ante ${n(e.estrella)}`;
      b.querySelector('small').textContent = `${conSitio && e.tipo === 'solar' ? `Desde ${n(e.receptor)}, ` : ''}${textoFecha(e.maximo, true, sim.t)} · ${cl}${e.clase !== 'total' && e.fraccionMax < 0.995 ? ` ${nf(e.fraccionMax * 100, 0)} %` : ''}`;
    });
  }
  let vistos = null; // los de la última ficha: al repintarla salen al momento
  function pintarEclipses(c) {
    const poner = (ev) => { const q = ficha.querySelector('.ecl'); if (!q || ficha._id !== c.id || propuesta) return; if (!ev.length) { q.innerHTML = ''; return; } q.innerHTML = '<h3>Próximos eclipses</h3><div></div>'; ponerEclipses(q.lastChild, variados(ev, 4)); };
    if (vistos?.id === c.id && vistos.version === sim.version && sim.t >= vistos.t && sim.t < vistos.hasta) { dejar('ficha'); poner(vistos.ev.filter((e) => e.fin > sim.t)); return; }
    aLoLargo('ficha', function* () {
      const t = sim.t, version = sim.version, ev = c.tipo === 'estrella' ? (yield* buscarEclipses({ tipos: ['estelar'], hasta: t + 40000, max: 24, porPareja: 4 })).filter((e) => e.estrella === c.id || e.ocultador === c.id) : (yield* buscarEclipses({ cuerpo: c.id, hasta: t + 14610, max: 24, porPareja: 4 })).filter((e) => e.receptor === c.id || e.tipo !== 'lunar');
      vistos = { id: c.id, version, t, hasta: ev.length > 4 ? ev[ev.length - 4].inicio : t + 30, ev }; poner(ev);
    });
  }
  function pintarEclipsesSistema() {
    cajaE.innerHTML = '<p>Buscando sombras…</p>';
    aLoLargo('sistema', function* () {
      const ev = yield* buscarEclipses({ tipos: ['solar', 'estelar'], hasta: sim.t + 730, max: 60, porPareja: 1 });
      if (cajaE.hidden) return;
      ev.sort((a, b) => (b.clase === 'total') - (a.clase === 'total') || a.maximo - b.maximo); // los totales son los que más se ven
      if (ev.length) ponerEclipses(cajaE, variados(ev, 6, (e) => e.receptor), true); else cajaE.innerHTML = '<p>Ninguno en los próximos dos años.</p>';
    });
  }

  /* ---------------- Eclipse: ir a verlo y cómo se ve desde el suelo ---------------- */
  function verEclipse(e) {
    const d = e.fin - e.inicio, base = e.tipo === 'lunar' ? e.ocultador : e.receptor; autom = null; sim.setPausa(false);
    sim.setTime(e.inicio - 0.06 * d); sentido = 1; sim.setEscalaTiempo(d / 26); nivel = masCerca(d / 26);
    let lugar = e.lugar;
    if (!lugar) { const { r } = sim.stateAt(e.maximo), i = 3 * sim.cuerpo(e.tipo === 'lunar' ? e.receptor : e.estrella).indice, j = 3 * sim.cuerpo(base).indice; lugar = sim.geografia(base, [0, 1, 2].map((k) => r[i + k] - r[j + k]), e.maximo); }
    vista = { e, lugar, base }; mirar(true); cerrarCapas();
    enfocar(e.receptor, false, e.tipo === 'solar' ? 5.2 : 6.5, e); pintarTiempo();
  }
  /** Entra o sale del modo de mirar un eclipse, con la pantalla despejada. */
  function mirar(si) { cielo.hidden = !si; el.classList.toggle('mirando', si); if (!si) vista = null; medirZonas(); }
  const masCerca = (d) => NIVELES.reduce((m, x, i) => (Math.abs(Math.log(x.dias / d)) < Math.abs(Math.log(NIVELES[m].dias / d)) ? i : m), 0);
  function pintarCielo() {
    if (!vista) return; const { e, lugar } = vista, t = sim.t;
    if (t > e.fin + 0.12 * (e.fin - e.inicio) || t < e.inicio - 0.2 * (e.fin - e.inicio)) { if (t > e.fin) { sim.setEscalaTiempo(NIVELES[nivel = 3].dias); pintarTiempo(); } mirar(false); if (seleccion) { pintarFicha(); enfocar(seleccion); } return; }
    const q = sim.cieloEclipse(e, lugar.lat, lugar.lon), x = cielo.querySelector('canvas').getContext('2d'), W = 384, R = clamp(136 / Math.max(q.r, 1), 3.5, 72), cx = W / 2, cy = W / 2, S = sim.cuerpo(e.estrella);
    const sep = Math.hypot(q.x, q.y), tapa = q.lunar ? 0 : clamp((1 + q.r - sep) / 2, 0, 1) * Math.min(1, q.r), noche = q.lunar ? 1 : Math.pow(tapa, 3), g = x.createLinearGradient(0, 0, 0, W), aire = rgb(sim.cuerpo(vista.base).datos?.meta?.atmosfera === 'ninguna' ? 0x0a0714 : 0x6a8fd8);
    const mezcla = (a, b, f) => `#${rgb(a).lerp(rgb(b), f).getHexString()}`; g.addColorStop(0, mezcla(aire.getHex(), 0x05030c, 0.45 + 0.55 * noche)); g.addColorStop(1, mezcla(aire.clone().lerp(rgb(0xffb48a), 0.45).getHex(), 0x1a1030, 0.25 + 0.7 * noche));
    x.globalCompositeOperation = 'source-over'; x.fillStyle = g; x.fillRect(0, 0, W, W);
    if (noche > 0.5) for (let k = 1; k < 90; k++) { const l = k % 9 ? 1.5 : 2.6; x.fillStyle = `rgba(235,230,255,${((noche - 0.5) * (0.5 + (k % 5) * 0.35)).toFixed(2)})`; x.fillRect((k * 137.508) % W, (k * k * 31.71) % W, l, l); }
    const disco = (X, Y, r, f) => { x.beginPath(); x.arc(X, Y, r, 0, TAU); x.fillStyle = f; x.fill(); }, px = cx + q.x * R, py = cy - q.y * R;
    if (q.lunar) {
      const L = sim.cuerpo(e.receptor); disco(cx, cy, R, css(L.color)); x.save(); x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.clip();
      const u = x.createRadialGradient(px, py, 0, px, py, Math.max(q.penumbra, q.r + 0.05) * R), k = clamp(q.r / Math.max(q.penumbra, 1e-6), 0, 0.98); u.addColorStop(0, 'rgba(46,8,4,.93)'); u.addColorStop(k * 0.94, 'rgba(70,14,6,.9)'); u.addColorStop(k, 'rgba(8,4,10,.7)'); u.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = u; x.fillRect(0, 0, W, W); x.restore();
    } else {
      const c = css(S.color), h = x.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 3); h.addColorStop(0, `${c}${noche > 0.75 ? 'cc' : '88'}`); h.addColorStop(1, `${c}00`); x.fillStyle = h; x.fillRect(0, 0, W, W);
      if (noche > 0.75) { x.globalCompositeOperation = 'lighter'; for (let k = 0; k < 40; k++) { const a = k * 2.399, l = R * (1.5 + 0.9 * Math.abs(Math.sin(k * 1.7))); const s = x.createLinearGradient(cx, cy, cx + Math.cos(a) * l, cy + Math.sin(a) * l); s.addColorStop(0.4, 'rgba(255,255,255,.16)'); s.addColorStop(1, 'rgba(255,255,255,0)'); x.strokeStyle = s; x.lineWidth = 7; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); x.stroke(); } x.globalCompositeOperation = 'source-over'; }
      disco(cx, cy, R, mezcla(S.color, 0xffffff, 0.7)); const r = q.r * R, base = mezcla(0x0a0714, aire.getHex(), 0.28 * (1 - noche)), l = x.createRadialGradient(px - 0.4 * r, py - 0.4 * r, 0, px, py, r); // de noche, la cara que vemos la alumbra nuestro propio mundo
      l.addColorStop(0, mezcla(base, sim.cuerpo(e.ocultador).color, 0.17 * noche)); l.addColorStop(0.75, mezcla(base, sim.cuerpo(e.ocultador).color, 0.07 * noche)); l.addColorStop(1, base); disco(px, py, r, l);
    }
    const f = q.lunar ? null : sim.eclipseDesdeLugar(e, lugar.lat, lugar.lon).fraccion;
    cielo.querySelector('b').textContent = `El cielo de ${sim.cuerpo(vista.base).nombre}`; cielo.querySelector('span').textContent = f != null ? `${sim.cuerpo(e.ocultador).nombre} tapa el ${nf(f * 100, 0)} % de la luz` : `${sim.cuerpo(e.receptor).nombre} cruza la sombra`;
  }

  /* ---------------- Viajes ---------------- */
  function proponer(id) {
    const estaba = sim.pausado; propuesta = { id, planes: null, modo: 'directo', estaba }; sim.setPausa(true); pintarTiempo(); pintarFicha();
    const esta = propuesta, pedir = function* (modo) { try { return yield* sim.planificarPorPartes(id, { modo }); } catch (e) { console.warn('ruta', e); return { error: 'No he encontrado una ruta.' }; } };
    aLoLargo('ruta', function* () {
      const planes = { directo: yield* pedir('directo'), balistico: yield* pedir('balistico') };
      if (propuesta !== esta) return;
      propuesta.planes = planes; if (planes.directo.error) propuesta.modo = 'balistico';
      verPropuesta(); pintarFicha();
    });
  }
  function verPropuesta() { const p = propuesta?.planes?.[propuesta.modo]; holo.destino = propuesta?.id ?? sim.nave.plan?.destino ?? null; holo.ponerRuta(p && !p.error ? p.prediccion : null, p?.maniobras ?? []); if (p && !p.error) enfocar(null, false); }
  function pintarPropuesta(q) {
    const pl = propuesta.planes;
    if (!pl) { q.innerHTML = '<p>Calculando rutas…</p>'; return; }
    const op = (k, nombre) => { const p = pl[k]; return `<button role="radio" data-r="${k}" aria-checked="${propuesta.modo === k}" ${p.error ? 'disabled' : ''}><b>${nombre}</b>${p.error ? p.error : k === 'directo' ? `${textoDuracion(p.duracion)} con el motor siempre encendido, a ${nf(p.aceleracionG, 1)} g` : `${textoDuracion(p.duracion)} en caída libre, saliendo en ${textoDuracion(p.espera)}. Δv de ${nf(p.dvTotalKmS, 1)} km/s`}</button>`; };
    const p = pl[propuesta.modo];
    q.innerHTML = `<h3>Elige la ruta</h3><div class="op" role="radiogroup">${op('directo', 'Directa')}${op('balistico', 'Económica')}</div><p class="res"></p><div class="fila"><button class="pri" data-a="partir" ${p.error ? 'disabled' : ''}>Iniciar viaje</button><button data-a="descartar">Descartar</button></div>`;
    q.querySelector('.res').textContent = p.error ? '' : p.resumen;
  }
  function descartar(callado) { if (!propuesta) return; const e = propuesta.estaba; propuesta = null; dejar('ruta'); sim.setPausa(e); rutaActual(); pintarTiempo(); if (!callado) pintarFicha(); }
  const rutaActual = () => { const p = sim.nave.plan; holo.destino = p && sim.nave.estadoViaje !== 'aparcada' ? p.destino : null; holo.ponerRuta(holo.destino ? p.prediccion : null, p?.maniobras ?? []); };
  function partir() {
    const p = propuesta?.planes?.[propuesta.modo]; if (!p || p.error) return;
    const id = propuesta.id; propuesta = null;
    if (!sim.ejecutar(p)) { aviso('La ventana de salida ha pasado. Calculo la ruta otra vez.'); return proponer(id); }
    sim.setPausa(false); sentido = 1; autom = p; mirar(false); rutaActual(); emitir('destino', { id, plan: p }); pintarFicha(); pintarTiempo(); pintarLista();
    aviso(`Rumbo a ${sim.cuerpo(id).nombre}`);
    if (vertical() || alto <= 520) seleccionar(null);
    enfocar(null, false);
  }
  function ritmo() {
    const p = autom; if (!p) return; const w = ritmoDeViaje(sim);
    if (sim.nave.plan !== p || !w) { autom = null; const c = sim.cuerpo(p.destino), P = c.tipo === 'estrella' ? 2 : 0.25; sim.setEscalaTiempo(P); nivel = masCerca(P); pintarTiempo(); return; }
    sim.setEscalaTiempo(w); nivel = masCerca(w);
  }
  function pintarViaje() {
    const nv = sim.nave, p = nv.plan, on = !!p && nv.estadoViaje !== 'aparcada'; viaje.hidden = !on; el.classList.toggle('viajando', on); if (!on) return;
    const n = sim.cuerpo(p.destino).nombre, fase = sim.t < p.salida; viaje.querySelector('span').innerHTML = fase ? `Rumbo a <b></b> · salida en ${textoDuracion(p.salida - sim.t)}` : `Rumbo a <b></b> · llegada en ${textoDuracion(p.llegada - sim.t)}<span class="vk"> · ${nf(norm(sub(nv.v, sim.vel(sim.cuerpo(p.destino)))) * 1731.4568, 0)} km/s</span>`;
    viaje.querySelector('b').textContent = n; viaje.querySelector('i').style.transform = `scaleX(${fase ? 0 : clamp((sim.t - p.salida) / p.duracion, 0, 1)})`;
  }

  /* ---------------- Cámara ---------------- */
  /** Mira a un cuerpo (o al sistema entero con null) desde una distancia cómoda. */
  function enfocar(id, seco = false, radios = 0, ecl = null) {
    const c = id === 'nave' ? null : id ? sim.cuerpo(id) : null; foco = c && !c.destruido ? c.id : null;
    const base = c ?? nucleoVista(), i = base.indice, m = holo.mapa, estr = base.tipo === 'estrella' || base.virtual, ratio = Math.min(1, camera.aspect * 1.05);
    let d = estr && !c ? m.extensionDe(base.id) * 2.05 : c.tipo === 'estrella' ? Math.max(m.radio(c) * 9, 3) : radios ? m.radio(c) * radios : c.tipo === 'planeta' ? Math.max(Math.min(m.alcance[i] * 3, m.radio(c) * 16), m.radio(c) * 6.5) : m.radio(c) * 8;
    if (m.modo === 'real' && c) d = Math.max(m.extensionDe(c.id) * 2.4, m.radio(c) * 8);
    medirZonas(); if (c) d /= Math.sqrt(libre.f);
    d /= ratio; mandos.minDistance = Math.max((c ? m.radio(c) : 1) * 1.6, 1e-4); mandos.maxDistance = Math.max(m.extension * 6, 200);
    let dir;
    if (ecl && ecl.tipo !== 'estelar') { // del lado del sol, algo ladeado, para ver llegar la sombra
      const a = sim.pos(ecl.estrella), b = sim.pos(ecl.receptor), s = a.map((x, k) => x - b[k]), n = norm(s), h = vista?.lugar && ecl.tipo === 'solar' ? sim.direccionDe(ecl.receptor, vista.lugar.lat, vista.lugar.lon, ecl.maximo) : [0, 0.3, 0];
      dir = new THREE.Vector3((0.4 * s[0]) / n + h[0], (0.4 * s[1]) / n + h[1] + 0.12, (0.4 * s[2]) / n + h[2]).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), camera.aspect < 0.8 ? 0.75 : 0.5);
      const p = m.posicion(ecl.estrella), k = m.posicion(ecl.receptor), sol = norm(sub(p, k)); if (camera.aspect >= 0.8) d = Math.max(Math.min(d, 0.72 * sol), m.radio(c) * 3.2); // en vertical, la estrella queda fuera del encuadre
    } else { dir = v.copy(camera.position).sub(mandos.target).normalize().clone(); if (!Number.isFinite(dir.x) || dir.lengthSq() < 0.1) dir.set(0.35, 0.55, 1).normalize(); if (!c) { dir.y = clamp(dir.y, 0.42, 0.8); dir.normalize(); } }
    vuelo = { t: seco ? 1 : 0, d0: camera.position.distanceTo(mandos.target), d1: d, dir0: v.copy(camera.position).sub(mandos.target).normalize().clone(), dir1: dir, o0: mandos.target.clone() };
    if (seco) { camera.position.copy(puntoFoco(objetivo)).addScaledVector(dir, d); mandos.target.copy(objetivo); vuelo = null; }
    camera.near = Math.max(d * 0.002, 1e-5); camera.updateProjectionMatrix(); antes.copy(puntoFoco(objetivo));
  }
  const nucleoVista = () => nucleoConRuta(sim, propuesta?.planes?.[propuesta.modo] ?? (sim.nave.estadoViaje !== 'aparcada' ? sim.nave.plan : null));
  function puntoFoco(out) { const p = foco ? holo.mapa.posicion(foco) : holo.mapa.posicion(nucleoVista()); return out.set(p[0], p[1], p[2]); }
  function moverCamara(dt) {
    puntoFoco(objetivo);
    if (vuelo) {
      vuelo.t = Math.min(1, vuelo.t + dt / 1.6); const e = vuelo.t * vuelo.t * (3 - 2 * vuelo.t);
      v.copy(vuelo.dir0).lerp(vuelo.dir1, e).normalize(); mandos.target.copy(vuelo.o0).lerp(objetivo, e); camera.position.copy(mandos.target).addScaledVector(v, Math.exp(Math.log(vuelo.d0) + (Math.log(vuelo.d1) - Math.log(vuelo.d0)) * e)); if (vuelo.t >= 1) vuelo = null;
    } else { v.copy(objetivo).sub(antes); camera.position.add(v); mandos.target.copy(objetivo); }
    antes.copy(objetivo); quieto += dt; mandos.autoRotate = quieto > 9 && !vuelo && !reducido; mandos.update(dt);
  }
  const reducido = matchMedia('(prefers-reduced-motion:reduce)').matches;
  /** La escena se centra en el hueco que dejan los paneles, no en el lienzo. */
  const libre = { x: 0, y: 0, tx: 0, ty: 0, f: 1 }, vertical = () => ancho <= 760 && alto > 520;
  function centrarHueco() {
    const b = el.getBoundingClientRect(), caja = (q) => { const e = $(q); return !e.hidden && e.offsetWidth ? e.getBoundingClientRect() : null; }, li = caja('.ls') || caja('.cl'), fi = caja('.fi');
    if (!vertical()) { const l = li ? li.right - b.left : 0, r = fi ? fi.left - b.left : ancho; libre.tx = r - l > 240 ? (l + r - ancho) / 2 : 0; libre.ty = 0; libre.f = 1; }
    else { const hoja = fi || (li && lista.classList.contains('ab') ? li : null), y0 = 130, y1 = hoja ? hoja.top - b.top : alto - 130; libre.tx = 0; libre.ty = (y0 + y1 - alto) / 2; libre.f = clamp((y1 - y0) / (alto - 260), 0.3, 1); }
  }
  function aplicarHueco(dt) {
    const k = 1 - Math.exp(-dt * 5); libre.x += (libre.tx - libre.x) * k; libre.y += (libre.ty - libre.y) * k;
    if (Math.abs(libre.x) + Math.abs(libre.y) > 0.5) camera.setViewOffset(ancho, alto, -libre.x, -libre.y, ancho, alto); else if (camera.view) camera.clearViewOffset();
  }

  function seleccionar(id, centrar = false) {
    if (propuesta && propuesta.id !== id) descartar(true);
    seleccion = id && sim.cuerpo(id) ? id : null; holo.seleccion = seleccion; pintarFicha(); pintarLista(); if (seleccion && centrar) enfocar(seleccion); if (seleccion) lista.classList.remove('ab');
    emitir('seleccion', { id: seleccion });
  }

  /* ---------------- Puntero ---------------- */
  const proyectar = (p, out) => { out.set(p.x, p.y, p.z).project(camera); return out.z < 1 ? [(out.x * 0.5 + 0.5) * ancho, (-out.y * 0.5 + 0.5) * alto] : null; };
  function bajo(x, y, holgura) {
    let mejor = null, nota = Infinity;
    for (const n of holo.visibles()) { const q = proyectar(n.grupo.position, v); if (!q) continue; const r = Math.max(n.radio * n.px, 4), d = Math.hypot(q[0] - x, q[1] - y); if (d > r + holgura) continue; const k = Math.max(0, d - r) + (n.c.tipo === 'luna' ? 3 : 0) - Math.min(r, 20) * 0.05; if (k < nota) { nota = k; mejor = n.c.id; } }
    return mejor;
  }
  let pulsado = null;
  const enPunto = (e) => { const r = lienzo.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  lienzo.addEventListener('pointerdown', (e) => { quieto = 0; pulsado = [...enPunto(e), performance.now(), e.pointerType]; cerrarCapas(); });
  // Con el clic y no al soltar: en el móvil la ficha se abre bajo el dedo y el mismo toque pulsaría su botón
  lienzo.addEventListener('click', (e) => { if (!pulsado) return; const [x, y] = enPunto(e), dedo = pulsado[3] === 'touch', corto = Math.hypot(x - pulsado[0], y - pulsado[1]) < (dedo ? 12 : 7) && performance.now() - pulsado[2] < 500; pulsado = null; if (!corto) return; const id = bajo(x, y, dedo ? 22 : 12); if (id) seleccionar(id, id === seleccion || holo.porId.get(id).px * holo.porId.get(id).radio < 5); else if (!propuesta) seleccionar(null); });
  lienzo.addEventListener('pointermove', (e) => { if (e.buttons) quieto = 0; else if (e.pointerType === 'mouse') lienzo.classList.toggle('sobre', !!bajo(...enPunto(e), 10)); });
  lienzo.addEventListener('dblclick', (e) => { const id = bajo(...enPunto(e), 14); enfocar(id); });
  lienzo.addEventListener('wheel', () => { quieto = 0; vuelo = null; }, { passive: true });
  mandos.addEventListener('start', () => { vuelo = null; quieto = 0; });

  const cerrarCapas = () => { for (const [k, c] of [['capas', caja], ['eclipses', cajaE]]) { c.hidden = true; $(`[data-a=${k}]`).setAttribute('aria-expanded', 'false'); } };
  const alternar = (k, c) => { const abrir = c.hidden; cerrarCapas(); if (abrir) { c.hidden = false; $(`[data-a=${k}]`).setAttribute('aria-expanded', 'true'); } medirZonas(); return abrir; };
  const ACCIONES = {
    pausa: () => { if (propuesta) descartar(); sim.setPausa(!sim.pausado); pintarTiempo(); },
    atras: () => ponerVelocidad(nivel, -sentido), ahora: () => { autom = null; mirar(false); if (sim.nave.plan) sim.cancelarPlan(); sim.setTime(diasDesdeFecha()); rutaActual(); pintarFicha(); aviso('De vuelta a hoy'); },
    capas: () => alternar('capas', caja), eclipses: () => { if (alternar('eclipses', cajaE)) pintarEclipsesSistema(); }, dejar: () => { mirar(false); ponerVelocidad(3, 1); if (seleccion) { pintarFicha(); enfocar(seleccion); } },
    lista: () => { const a = lista.classList.toggle('ab'); $('[data-a=lista]').setAttribute('aria-expanded', String(a)); if (a) { if (vertical()) ficha.hidden = true; pintarLista(); } medirZonas(); },
    cerrar: () => { descartar(true); seleccionar(null); }, centrar: () => enfocar(seleccion), destino: () => proponer(seleccion), partir, descartar: () => descartar(), salir: () => salir(),
  };
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; quieto = 0;
    if (b.dataset.a) ACCIONES[b.dataset.a]?.(); else if (b.dataset.id) seleccionar(b.dataset.id, true); else if (b._e) verEclipse(b._e);
    else if (b.dataset.r) { propuesta.modo = b.dataset.r; verPropuesta(); pintarFicha(); } else if (b.dataset.m) { sim.setModo(b.dataset.m); pintarTiempo(); aviso(b.dataset.m === 'kepler' ? 'Órbitas de Kepler con sus precesiones' : 'Ahora todos los cuerpos tiran de todos'); }
    if (e.detail) b.blur();
  });
  reloj.barra.addEventListener('input', () => { sim.setPausa(false); ponerVelocidad(+reloj.barra.value); });
  const salir = () => { if (!opts.alSalir) return; emitir('salir'); opts.alSalir(); };
  if (opts.alSalir) { $('[data-a=salir]').hidden = false; el.classList.add('volver'); }
  const tecla = (e) => {
    if (!enMarcha || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'range') return;
    const k = e.key;
    if (k === 'Escape') { if (!caja.hidden || !cajaE.hidden) cerrarCapas(); else if (vista) ACCIONES.dejar(); else if (propuesta) descartar(); else if (seleccion) seleccionar(null); else if (opts.alSalir) salir(); else return; } else if (k === ' ') { if (e.target.tagName === 'BUTTON') return; ACCIONES.pausa(); } else if (k === ',') ponerVelocidad(nivel - 1); else if (k === '.') ponerVelocidad(nivel + 1); else if (k === 'r' || k === 'R') ACCIONES.atras(); else return;
    e.preventDefault(); e.stopPropagation();
  };
  addEventListener('keydown', tecla, true); bajas.push(() => removeEventListener('keydown', tecla, true));

  /* ---------------- Nombres ---------------- */
  let zonas = [];
  function medirZonas() { const b = el.getBoundingClientRect(); zonas = [...el.querySelectorAll('.cab,.pn,.mo,.der>button,.cp>button')].filter((e) => e.offsetWidth && !e.hidden).map((e) => { const r = e.getBoundingClientRect(); return [r.left - b.left - 4, r.top - b.top - 4, r.right - b.left + 4, r.bottom - b.top + 4]; }); centrarHueco(); }
  function pintarNombres() {
    const pon = [], usado = new Set(), grandes = [];
    for (const n of holo.visibles()) { const R = n.radio * n.px; if (R < 9) continue; const q = proyectar(n.grupo.position, v); if (q) grandes.push([q[0], q[1], R * 0.97, n.grupo.position.distanceTo(camera.position) - n.radio, n.c.id]); }
    if (capas.nombres) {
      for (const n of holo.visibles()) { const c = n.c, r = n.radio * n.px, el1 = c.id === seleccion, de = c.id === holo.destino; if (c.tipo === 'luna' && !el1 && !de && r < 2.2 && n.alfa < 0.99) continue; pon.push({ k: c.id, t: c.nombre, p: n.grupo.position, r: el1 || de ? r * 1.22 + 9 : Math.max(r, 3), cl: de ? 'de' : el1 ? 'el' : c.tipo === 'estrella' ? 'es' : c.tipo === 'luna' ? 'lu' : '', w: (el1 || de ? 1e3 : 0) + (c.tipo === 'estrella' ? 60 : c.tipo === 'planeta' ? 40 + r : 5 + r) }); }
      pon.push({ k: '#nave', t: 'La Malkevnia', p: holo.nave.position, r: 9, cl: 'na', w: 900 }); for (const s of holo.puntosL) if (s.visible) pon.push({ k: `#${s.userData.nombre}`, t: s.userData.nombre, p: s.position, r: 7, cl: 'lg', w: 30 });
    }
    pon.sort((a, b) => b.w - a.w); const cajas = zonas.slice();
    for (const o of pon) {
      const q = proyectar(o.p, v); if (!q) continue; const lejos = o.p.distanceTo(camera.position); if (grandes.some((g) => g[4] !== o.k && lejos > g[3] + 1e-3 && Math.hypot(q[0] - g[0], q[1] - g[1]) < g[2])) continue; let e = etiquetas.get(o.k);
      if (!e) { e = document.createElement('span'); e.textContent = o.t; nombres.appendChild(e); e._w = e.offsetWidth; etiquetas.set(o.k, e); }
      if (e.textContent !== o.t) { e.textContent = o.t; e._w = e.offsetWidth; } if (e.className !== o.cl) { e.className = o.cl; e._w = e.offsetWidth; }
      const w = e._w, sitios = [[o.r + 7, -6], [-o.r - 7 - w, -6], [-w / 2, o.r + 7], [-w / 2, -o.r - 19]]; let s = null;
      for (const i of [e._s ?? 0, 0, 1, 2, 3]) { const [a, b] = sitios[i], c = [q[0] + a, q[1] + b, q[0] + a + w, q[1] + b + 13]; if (!cajas.some((z) => c[0] < z[2] + 4 && c[2] > z[0] - 4 && c[1] < z[3] + 2 && c[3] > z[1] - 2)) { s = i; cajas.push(c); break; } }
      if (s === null || q[0] < -50 || q[0] > ancho + 50) continue;
      e._s = s; e.style.transform = `translate(${(q[0] + sitios[s][0]).toFixed(1)}px,${(q[1] + sitios[s][1]).toFixed(1)}px)`; usado.add(o.k);
    }
    for (const [k, e] of etiquetas) { const a = usado.has(k) ? '1' : '0'; if (e.style.opacity !== a) e.style.opacity = a; }
  }

  /* ---------------- Cargar un sistema ---------------- */
  function cargar(nuevo, { destino } = {}) {
    sim = nuevo; largas.clear(); vistos = null; bajasSim.splice(0).forEach((f) => f()); if (holo) { scene.remove(holo.group); holo.dispose(); }
    etiquetas.forEach((e) => e.remove()); etiquetas.clear(); propuesta = null; autom = null; vista = null; cielo.hidden = true; el.classList.remove('mirando'); seleccion = null; foco = null; nivel = sim.escalaTiempo ? masCerca(Math.abs(sim.escalaTiempo)) : nivel; sentido = sim.escalaTiempo < 0 ? -1 : 1;
    holo = new Holograma(sim, { detalle: 'pantalla', calidad }); scene.add(holo.group); api.holo = holo; api.sim = sim;
    const n = nucleoDe(sim), R = holo.mapa.extensionDe(n.id) * 1.08; rejilla = holo.crearRejilla(R, 0.3); rejilla.scale.setScalar(R); holo.group.add(rejilla); rejilla.userData.id = n.id;
    ponerCapas(); rutaActual(); if (ritmoDeViaje(sim)) autom = sim.nave.plan; cabecera(); pintarLista(); pintarFicha(); pintarTiempo();
    for (const [ev, f] of [['colision', (d) => { aviso(`${sim.cuerpo(d.b).nombre} ha chocado con ${sim.cuerpo(d.a).nombre}`); cabecera(); pintarLista(); if (seleccion === d.b) seleccionar(null); if (foco === d.b) enfocar(d.a); }], ['llegada', (d) => { aviso(`Hemos llegado a ${sim.cuerpo(d.destino).nombre}`); rutaActual(); pintarLista(); if (seleccion) pintarFicha(); enfocar(d.destino); emitir('llegada', { id: d.destino }); }], ['limitado', () => { limitado = performance.now(); }], ['modo', pintarTiempo], ['soi', () => pintarLista()]]) bajasSim.push(sim.on(ev, f));
    camera.position.set(0.4, 0.62, 1).multiplyScalar(R * 3.4); mandos.target.set(0, 0, 0); holo.update(0, camera, alto); enfocar(null); if (vuelo) vuelo.t = -0.12;
    if (destino && sim.cuerpo(destino)) seleccionar(destino, true);
  }
  const bajasSim = [];

  /* ---------------- Bucle ---------------- */
  let medida = '';
  function medir() {
    const r = contenedor.getBoundingClientRect(); ancho = Math.max(1, r.width | 0); alto = Math.max(1, r.height | 0);
    const ahora = `${ancho} ${alto} ${dpr}`; if (ahora === medida) return; medida = ahora; camera.aspect = ancho / alto; camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr); renderer.setSize(ancho, alto, false); if (composer) { composer.setPixelRatio(dpr); composer.setSize(ancho, alto); }
  }
  // Cambiar el tamaño borra el lienzo: se hace al empezar el fotograma siguiente, justo antes de pintar. Después de pintar se vería uno en negro.
  let previo = 0, tareas = 0, vueltas = 0, media = 16, cuenta = 0, cambio = false;
  const ro = new ResizeObserver(() => { if (enMarcha) cambio = true; else medir(); }); ro.observe(contenedor); medir();
  function cuadro(ahora) {
    if (!enMarcha) return; const bruto = (ahora - previo) / 1000; previo = ahora;
    if (!opts.rendimientoExterno && bruto < 0.5) { media += (bruto * 1000 - media) * 0.05; if (++cuenta > 90 && media > 30 && dpr > 0.75) { dpr = Math.max(0.75, dpr * 0.82); cuenta = 0; cambio = true; } }
    if (cambio) { cambio = false; medir(); }
    paso(clamp(bruto, 0, 0.1));
  }
  function paso(dt, pintar = true) {
    ritmo(); if (!opts.simExterno) sim.step(dt); else opts.simExterno(dt);
    aplicarHueco(dt); holo.update(dt, camera, alto); moverCamara(dt); holo.group.updateMatrixWorld(); fondo.g.position.copy(camera.position); fondo.u.uT.value += dt;
    const p = holo.mapa.posicion(rejilla.userData.id); rejilla.position.set(p[0], p[1], p[2]);
    pintarNombres();
    if ((tareas -= dt) < 0) {
      tareas = 0.12; if (!(++vueltas % 4)) medirZonas(); const d = Math.abs(sim.escalaTiempo); reloj.fecha.textContent = textoFecha(sim.t); reloj.nota.textContent = sim.pausado ? 'En pausa' : autom ? 'Al ritmo del viaje' : vista ? 'Al ritmo del eclipse' : sentido < 0 ? 'Hacia atrás' : Math.abs(sim.t - diasDesdeFecha()) < 0.02 ? 'Ahora mismo' : 'Hora de la nave';
      const lento = performance.now() - limitado < 700; reloj.vel.textContent = lento ? 'El cálculo no da para más' : autom || vista ? `${textoDuracion(d)} por segundo` : NIVELES[nivel].etiqueta.replace('/s', ' por segundo'); reloj.vel.classList.toggle('li', lento);
      pintarViaje(); pintarCielo(); if (avisoT && performance.now() > avisoT) { $('.to').classList.remove('on'); avisoT = 0; }
    }
    if (largas.size) adelantar();
    if (!pintar) return; if (composer) composer.render(dt); else renderer.render(scene, camera);
  }

  const api = {
    el, scene, camera, renderer, composer, bloom, holo: null, sim, mandos,
    /** Compila los shaders antes de enseñar nada (promesa). */
    async preparar() {
      // Como compileAsync, que en r160 lanza un error suelto si se cierra a medias. Se compila para el destino
      // del compositor: con la pantalla puesta saldría otra variante y el primer fotograma daría el tirón igual.
      try {
        paso(0, false); renderer.setRenderTarget(composer ? composer.readBuffer : null); const mats = [...(renderer.compile(scene, camera) || [])]; renderer.setRenderTarget(null);
        const fin = performance.now() + 9000, falta = (m) => { const p = renderer.properties.get(m).currentProgram; return p && !p.isReady(); };
        while (vivo && performance.now() < fin && mats.some(falta)) await new Promise((r) => setTimeout(r, 12));
        if (vivo) paso(0); // y los pases del compositor
      } catch (e) { console.warn('planetario', e); }
    },
    start() { if (enMarcha || !vivo) return; enMarcha = true; previo = performance.now(); renderer.setAnimationLoop(cuadro); },
    stop() { enMarcha = false; renderer.setAnimationLoop(null); },
    update: (dt) => paso(dt), cargar, seleccionar: (id) => seleccionar(id, true), enfocar, proponer, setCapas(c) { Object.assign(activas, c); for (const i of caja.querySelectorAll('input')) i.checked = activas[i.dataset.c]; ponerCapas(); }, verEclipse, setCalidad() {},
    on(e, f) { oyentes.set(e, [...(oyentes.get(e) || []), f]); return () => oyentes.set(e, oyentes.get(e).filter((x) => x !== f)); },
    dispose() { if (!vivo) return; if (propuesta) descartar(true); vivo = false; api.stop(); ro.disconnect(); bajas.forEach((f) => f()); bajasSim.forEach((f) => f()); mandos.dispose(); holo.dispose(); fondo.dispose(); composer?.dispose(); bloom?.dispose(); renderer.dispose(); renderer.forceContextLoss(); el.remove(); },
  };
  cargar(sim, { destino: opts.destino }); if (opts.arrancar !== false) api.start();
  return api;
}

/**
 * UnrealBloomPass corta la gaussiana en 1 sigma y deja un cuadrado alrededor de lo muy brillante; con estos pesos sale redondo.
 * Y lo que entra va con tope: un píxel NaN o infinito repartido por el halo dejaría cuadrados negros o la pantalla entera en negro.
 */
function haloRedondo(pase, corte = 2.3) {
  const f = pase.materialHighPassFilter; if (f) f.fragmentShader = f.fragmentShader.replace('texture2D( tDiffuse, vUv )', 'clamp( texture2D( tDiffuse, vUv ), vec4( 0. ), vec4( 48., 48., 48., 1. ) )');
  for (const m of pase.separableBlurMaterials || []) { const c = m.uniforms?.gaussianCoefficients?.value, r = m.defines?.KERNEL_RADIUS; if (!Array.isArray(c) || !r) continue; const s = r / corte; for (let i = 0; i < c.length; i++) c[i] = (0.39894 * Math.exp((-0.5 * i * i) / (s * s))) / s; }
  return pase;
}

/** Suma el resplandor en el último paso. Three lo suma sobre la imagen, y eso obliga a resolver otra vez todo el multimuestreo. */
function sumarAlFinal(halo, salida) {
  const q = halo.fsQuad, pintar = q.render, m = salida.material, f = m.fragmentShader, leer = 'gl_FragColor = texture2D( tDiffuse, vUv );'; if (!f.includes(leer)) return salida;
  q.render = function (r) { if (this.material !== halo.blendMaterial) pintar.call(this, r); };
  salida.uniforms.tHalo = { value: halo.renderTargetsHorizontal[0].texture };
  m.fragmentShader = f.replace('uniform sampler2D tDiffuse;', 'uniform sampler2D tDiffuse; uniform sampler2D tHalo;').replace(leer, `${leer} vec4 halo = texture2D( tHalo, vUv ); gl_FragColor.rgb += halo.rgb * halo.a;`);
  return salida;
}

/** Cielo profundo: nebulosa tenue y estrellas. */
function crearFondo() {
  const g = new THREE.Group(), u = { uT: { value: 0 } }, esf = new THREE.SphereGeometry(900, 40, 24), m = new THREE.ShaderMaterial({ name: 'orbitas:cielo', side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: u, vertexShader: 'varying vec3 vP; void main(){ vP=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uT; varying vec3 vP; ${RUIDO_BASE}
      float f(vec3 p){ float a=.5,s=0.; for(int i=uCero;i<4;i++){ s+=a*ruido(p); p=p*2.1+4.; a*=.5; } return s; }
      void main(){ float a=f(vP*2.2+3.),b=f(vP*3.1+a*1.6+9.),t=vP.y*.8+vP.x*.35-.1*a,k=exp(-6.*t*t); vec3 c=mix(vec3(.012,.007,.03),vec3(.085,.04,.19),k*smoothstep(.3,.8,b)); c+=vec3(.02,.06,.09)*smoothstep(.55,.85,a)*k; gl_FragColor=vec4(c,1.); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` });
  const cielo = new THREE.Mesh(esf, m); cielo.renderOrder = -10; cielo.frustumCulled = false; g.add(cielo);
  const rng = makeRng('fondo'), n = 2600, p = new Float32Array(3 * n), c = new Float32Array(3 * n), tonos = [0xffffff, 0xcfe0ff, 0xffe4c4, 0xd8c8ff];
  for (let i = 0; i < n; i++) { const z = rng.range(-1, 1), a = rng.range(0, TAU), r = Math.sqrt(1 - z * z) * 850; p.set([r * Math.cos(a), z * 850, r * Math.sin(a)], 3 * i); const t = rgb(tonos[(rng() * 4) | 0]).multiplyScalar(0.12 + 0.9 * rng() ** 5); c.set([t.r, t.g, t.b], 3 * i); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(p, 3)); pg.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const pm = new THREE.PointsMaterial({ vertexColors: true, size: 1.7, sizeAttenuation: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }), pts = new THREE.Points(pg, pm); pts.renderOrder = -9; pts.frustumCulled = false; g.add(pts);
  return { g, u, dispose() { esf.dispose(); m.dispose(); pg.dispose(); pm.dispose(); } };
}

export { COLOR };
