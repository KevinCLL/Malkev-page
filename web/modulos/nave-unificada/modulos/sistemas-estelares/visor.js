// visor.js · Cartografía estelar: visor a pantalla completa de un sistema procedural
// Monta su propia interfaz (ficha del sistema, ficha del cuerpo, tiempo, capas, mapa,
// nombres flotantes, destinos recomendados) y su propio renderer dentro de un contenedor. Al cerrarlo
// libera el contexto WebGL. Lo usan index.html (página suelta) y montaje.js (nave unificada).
//
//   const visor = crearVisor({ contenedor, semilla, usarHash, calidad, alSalir, crearCivilizacion });
//   visor.cargar('otra-semilla', { id: 'A', dist: 30 }); visor.enfocar('A-c'); visor.vistaGeneral();
//   visor.stop(); visor.start(); visor.dispose();

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { pasosDeSemilla, pasosDelSistema, pasosDelFondo, LensingShader, lensUniformsFrom } from './sistemas-estelares.js';
import { Resplandor } from './resplandor.js';

/* ------------------------------------------------------------------ */
/*  Estilos (con prefijo .mkv-carto para no pisar a nadie)             */
/* ------------------------------------------------------------------ */
// Layout: lienzo a pantalla completa. Arriba: marca + semilla. Izquierda: ficha del sistema.
// Derecha: ficha del cuerpo seleccionado. Abajo: tiempo + capas. Esquina inferior derecha: mapa.
const CSS = `
/* Mismos tokens que la nave (unificada/estilo.css). Con :where valen de reserva: si la página ya los trae, mandan los suyos. */
:where(:root){--void:#07050f;--panel:rgba(18,12,36,.72);--panel-denso:rgba(18,12,36,.9);--line:rgba(170,140,255,.28);--text:#e9e2ff;--muted:#a99cd6;--accent:#b59bff;--accent-claro:#c7b4ff;--accent-suave:rgba(181,155,255,.14);--glow:#7fd6ff;
  --f-display:"Orbitron","Exo 2",system-ui,sans-serif;--f-body:"Exo 2",system-ui,sans-serif;--f-mono:"JetBrains Mono",ui-monospace,monospace}
.mkv-carto{--line-strong:rgba(181,155,255,.55);--claro:#d9ccff;--teal:#6ff0c0;--gold:#ffd27a;--rose:#ff8aa8;--cab:56px;--barra:64px;--mapa:218px;
  position:absolute;inset:0;overflow:hidden;background:var(--void);color:var(--text);font-family:var(--f-body);-webkit-font-smoothing:antialiased;color-scheme:dark;z-index:30}
.mkv-carto *,.mkv-carto *::before,.mkv-carto *::after{box-sizing:border-box}
.mkv-carto canvas.mkv-c{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;transition:opacity .9s ease}
/* Salto a otro sistema: la imagen se apaga mientras se preparan los sombreadores y vuelve cuando el cielo está listo */
.mkv-carto.saltando canvas.mkv-c{opacity:0;transition-duration:.24s}
.mkv-carto.saltando .labels{opacity:0}
/* Con una cortina encima, el primer sistema no se funde: ya lo hace la cortina */
.mkv-carto.tapado canvas.mkv-c,.mkv-carto.tapado .labels,.mkv-carto.tapado .loading{transition:none}
.mkv-carto button,.mkv-carto input{font:600 12px/1 var(--f-mono);color:var(--text)}
.mkv-carto button{cursor:pointer;background:var(--panel);border:1px solid var(--line);border-radius:999px;padding:9px 14px;letter-spacing:.03em;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
.mkv-carto button:hover{border-color:var(--accent)}
.mkv-carto button:focus-visible,.mkv-carto input:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.mkv-carto button.primary{background:var(--accent);border-color:var(--accent);color:var(--void);box-shadow:0 0 18px rgba(181,155,255,.35)}
.mkv-carto button.primary:hover{background:var(--accent-claro);border-color:var(--accent-claro)}
.mkv-carto button[aria-pressed="true"]{background:rgba(181,155,255,.18);border-color:var(--accent);color:var(--glow)}
.mkv-carto .top{position:absolute;top:0;left:0;right:0;display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;
  padding:calc(12px + env(safe-area-inset-top,0px)) max(16px,env(safe-area-inset-right,0px)) 8px max(16px,env(safe-area-inset-left,0px));pointer-events:none;z-index:5}
.mkv-carto .top>*{pointer-events:auto}
.mkv-carto .brand{font:500 11.5px/1.2 var(--f-display);letter-spacing:.2em;text-transform:uppercase;color:var(--muted)}
.mkv-carto .brand b{color:var(--accent);font-weight:700}
.mkv-carto .controls{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.mkv-carto .seed{display:flex}
.mkv-carto .seed input{width:9.5em;background:var(--panel);border:1px solid var(--line);border-right:0;border-radius:999px 0 0 999px;padding:9px 8px 9px 14px;letter-spacing:.03em}
.mkv-carto .seed button{border-radius:0 999px 999px 0}
.mkv-carto .panel{position:absolute;z-index:4;background:var(--panel-denso);border:1px solid var(--line);border-radius:14px;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
.mkv-carto .sys{left:max(16px,env(safe-area-inset-left,0px));top:var(--cab);width:clamp(232px,23vw,320px);max-height:calc(100% - var(--cab) - var(--barra) - 4px);overflow:auto;padding:14px 14px 10px;scrollbar-width:thin;scrollbar-color:rgba(176,156,255,.3) transparent}
.mkv-carto .sys h1{font:700 18px/1.25 var(--f-display);margin:4px 0 2px;letter-spacing:.04em;color:#fff}
.mkv-carto .desig{font:500 10.5px/1.45 var(--f-mono);letter-spacing:.1em;color:var(--muted);text-transform:uppercase}
.mkv-carto .info .desig{font-size:11px;letter-spacing:.03em;text-transform:none}
.mkv-carto .tags{display:flex;flex-wrap:wrap;gap:5px;margin:10px 0}
.mkv-carto .tag{font-size:11px;padding:3px 7px;border-radius:99px;border:1px solid var(--line);color:var(--claro);background:rgba(150,118,255,.12)}
.mkv-carto .tag.civ{border-color:rgba(255,210,122,.45);color:var(--gold);background:rgba(255,210,122,.08)}
.mkv-carto .tag.anom{border-color:rgba(255,138,168,.45);color:var(--rose);background:rgba(255,138,168,.08)}
.mkv-carto .nota{font-style:italic;color:var(--muted);font-size:13.5px;line-height:1.5;margin:6px 0 10px}
.mkv-carto .sec{font-size:10.5px;letter-spacing:.2em;text-transform:uppercase;color:var(--muted);margin:12px 0 6px;list-style:none}
.mkv-carto .list{list-style:none;margin:0;padding:0}
.mkv-carto .list li button{width:100%;display:flex;align-items:center;gap:8px;text-align:left;background:transparent;border:1px solid transparent;padding:6px 8px;border-radius:9px;font:400 13px/1.2 var(--f-body);letter-spacing:0;backdrop-filter:none;-webkit-backdrop-filter:none}
.mkv-carto .list li button:hover,.mkv-carto .list li button[aria-current="true"]{background:var(--accent-suave);border-color:var(--line)}
.mkv-carto .dot{flex:0 0 auto;width:10px;height:10px;border-radius:50%;box-shadow:0 0 8px currentColor}
.mkv-carto .li-main{flex:1;min-width:0}
.mkv-carto .li-name{display:block;font-size:13.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mkv-carto .li-sub{display:block;font-size:11px;color:var(--muted);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mkv-carto .li-badge{font-size:10px;color:var(--gold)}
.mkv-carto .info{right:max(16px,env(safe-area-inset-right,0px));top:var(--cab);width:clamp(250px,25vw,330px);max-height:calc(100% - var(--cab) - var(--barra) - var(--mapa) - 14px);overflow:auto;padding:14px;display:none;scrollbar-width:thin;scrollbar-color:rgba(176,156,255,.3) transparent}
.mkv-carto .info button.primary{width:100%;margin-top:6px;padding:11px;white-space:normal;line-height:1.3}
.mkv-carto .info.open{display:block}
.mkv-carto .info h2{margin:3px 0 0;font:700 16px/1.3 var(--f-display);letter-spacing:.04em;color:#fff}
.mkv-carto .info .close{float:right;padding:6px 9px;margin:-4px -4px 0 8px}
.mkv-carto .kv{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;font-size:12.5px;margin:10px 0}
.mkv-carto .kv dt{color:var(--muted)}
.mkv-carto .kv dd{margin:0;text-align:right;font-variant-numeric:tabular-nums}
.mkv-carto .lore{font-size:14px;line-height:1.55;color:var(--claro);margin:8px 0}
.mkv-carto .callout{border-left:2px solid var(--gold);padding:6px 10px;margin:10px 0;background:rgba(255,210,122,.06);font-size:13px;line-height:1.45}
.mkv-carto .callout.g{border-color:var(--teal);background:rgba(111,240,192,.06)}
.mkv-carto .callout.r{border-color:var(--rose);background:rgba(255,138,168,.06)}
.mkv-carto .bottom{position:absolute;left:0;right:0;bottom:0;z-index:5;display:flex;gap:10px;align-items:flex-end;justify-content:space-between;flex-wrap:wrap;
  padding:8px max(16px,env(safe-area-inset-right,0px)) calc(12px + env(safe-area-inset-bottom,0px)) max(16px,env(safe-area-inset-left,0px));pointer-events:none}
.mkv-carto .bottom>*{pointer-events:auto}
.mkv-carto .time{display:flex;gap:6px;align-items:center;flex-wrap:wrap;background:var(--panel);border:1px solid var(--line);border-radius:999px;padding:5px 6px;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
.mkv-carto .speeds{display:flex;gap:4px}
.mkv-carto .time button{padding:7px 9px;backdrop-filter:none;-webkit-backdrop-filter:none}
.mkv-carto .clock{font:500 12px/1 var(--f-mono);color:var(--claro);padding:0 10px;min-width:11em}
.mkv-carto .layers{display:flex;gap:6px;flex-wrap:wrap}
.mkv-carto .layers button{font-size:12px;padding:7px 9px}
.mkv-carto .mapWrap{right:max(16px,env(safe-area-inset-right,0px));bottom:calc(var(--barra) + 2px);width:var(--mapa);height:var(--mapa);padding:0;overflow:hidden}
.mkv-carto .map{width:100%;height:100%;display:block;cursor:crosshair}
.mkv-carto .maplabel{position:absolute;left:10px;top:8px;font-size:10px;letter-spacing:.2em;text-transform:uppercase;color:var(--muted);pointer-events:none}
.mkv-carto .mapa-f{display:none}
.mkv-carto .labels{position:absolute;inset:0;pointer-events:none;z-index:3;overflow:hidden;transition:opacity .5s}
.mkv-carto .lbl{position:absolute;left:0;top:0;will-change:transform;font-size:11.5px;letter-spacing:.06em;color:var(--claro);white-space:nowrap;text-shadow:0 0 6px #000,0 0 2px #000;pointer-events:auto;cursor:pointer;padding:2px 4px;opacity:.88}
.mkv-carto .lbl:hover{opacity:1;color:#fff}
.mkv-carto .lbl.estrella{color:#ffe7c0;font-weight:600}
.mkv-carto .lbl.lagrange{color:var(--gold);font-size:10.5px}
.mkv-carto .lbl.cometa{color:#a8d4ff}
.mkv-carto .lbl.anomalia{color:var(--rose)}
.mkv-carto .lbl.cinturon{color:#cbbfe8;font-size:10.5px;opacity:.7}
.mkv-carto .toast{position:absolute;left:50%;top:70px;transform:translateX(-50%);z-index:9;background:var(--panel-denso);border:1px solid var(--line-strong);padding:8px 14px;border-radius:6px;font-size:13px;opacity:0;transition:opacity .25s;pointer-events:none}
.mkv-carto .toast.on{opacity:1}
.mkv-carto .help{position:absolute;left:50%;bottom:calc(var(--barra) + 8px);transform:translateX(-50%);font-size:12px;color:var(--claro);z-index:3;pointer-events:none;letter-spacing:.06em;text-align:center;line-height:1.6;text-shadow:0 0 6px #000,0 0 2px #000;animation:mkvayuda 11s ease forwards}
@keyframes mkvayuda{0%,8%{opacity:0}14%,82%{opacity:.9}100%{opacity:0;visibility:hidden}}
.mkv-carto .loading{position:absolute;inset:0;display:grid;place-items:center;z-index:10;background:var(--void);font-size:13px;letter-spacing:.2em;text-transform:uppercase;color:var(--muted);transition:opacity .6s}
.mkv-carto .loading.hide{opacity:0;pointer-events:none;background:transparent}
.mkv-carto.saltando .loading.hide{opacity:1;transition:opacity .4s .8s}
.mkv-carto.velando .loading{color:#2f2163}
.mkv-carto .toggleSys,.mkv-carto .capasBtn{display:none}
.mkv-carto .derecha{display:flex;gap:6px;align-items:center}
.mkv-carto .entorno{font-size:12px;line-height:1.5;color:var(--muted);margin:0 0 8px}
.mkv-carto .entorno b{color:var(--claro);font-weight:500}
/* Destinos: hoja con las paradas que merecen la pena */
.mkv-carto .destinos{position:absolute;inset:0;z-index:8;display:none;place-items:center;padding:calc(var(--cab) + 4px) 16px calc(var(--barra) + 4px);background:rgba(5,3,18,.55)}
.mkv-carto .destinos.on{display:grid}
.mkv-carto .hoja{width:min(1060px,100%);max-height:100%;overflow:auto;background:rgb(12,8,27);border:1px solid var(--line-strong);border-radius:16px;padding:18px 18px 20px;scrollbar-width:thin;scrollbar-color:rgba(176,156,255,.3) transparent}
.mkv-carto .hoja header{display:flex;align-items:baseline;gap:12px;margin:0 0 14px}
.mkv-carto .hoja h2{margin:0;font:700 18px/1.2 var(--f-display);letter-spacing:.05em;color:#fff}
.mkv-carto .hoja header p{margin:0;flex:1;color:var(--muted);font-size:13px;line-height:1.45}
.mkv-carto .rejilla{display:grid;grid-template-columns:repeat(auto-fill,minmax(186px,1fr));gap:12px}
.mkv-carto button.dest{display:flex;flex-direction:column;justify-content:flex-start;align-items:stretch;text-align:left;padding:0;overflow:hidden;border-radius:9px;background:rgba(26,18,58,.6);backdrop-filter:none;-webkit-backdrop-filter:none;letter-spacing:0}
.mkv-carto button.dest img{display:block;flex:0 0 auto;width:100%;aspect-ratio:8/5;object-fit:cover;background:#05030f}
.mkv-carto button.dest span{display:block;padding:0 11px}
.mkv-carto button.dest .t{font:600 14px/1.3 var(--f-body);color:#fff;margin:9px 0 4px}
.mkv-carto button.dest .d{font:400 12.5px/1.45 var(--f-body);color:var(--muted);padding-bottom:11px}
.mkv-carto button.dest[aria-current="true"]{border-color:var(--gold)}
.mkv-carto .velo{position:absolute;inset:0;z-index:7;pointer-events:none;opacity:0;background:radial-gradient(circle,#fff 0%,#e4d6ff 40%,#8a6bff 100%)}
@media (max-width: 1360px){
  /* Las capas se recogen en un botón para que la barra quepa en una fila */
  .mkv-carto .capasBtn{display:inline-block}
  .mkv-carto .derecha{position:relative}
  .mkv-carto .layers{display:none;position:absolute;right:0;bottom:calc(100% + 8px);flex-direction:column;align-items:stretch;width:max-content;background:var(--panel-denso);border:1px solid var(--line-strong);border-radius:14px;padding:8px}
  .mkv-carto .layers.on{display:flex}
  .mkv-carto .layers button{text-align:left}
}
@media (max-width: 1100px){ .mkv-carto{--mapa:168px} .mkv-carto .brand{font-size:11px;letter-spacing:.14em} .mkv-carto .seed input{width:7.5em} .mkv-carto .copy{display:none} .mkv-carto .clock{min-width:8.5em} }
@media (max-width: 1100px) and (min-width: 761px){ .mkv-carto .help{left:calc((100% + 294px - var(--mapa)) / 2);width:max-content;max-width:calc(100% - 294px - var(--mapa) - 64px)} }
@media (max-height: 640px){ .mkv-carto{--mapa:140px} }
@media (max-width: 760px){
  .mkv-carto{--mapa:104px}
  .mkv-carto .sys{top:auto;bottom:calc(var(--barra) + 4px);left:max(12px,env(safe-area-inset-left,0px));right:max(12px,env(safe-area-inset-right,0px));width:auto;max-height:42vh;display:none}
  .mkv-carto .sys.open{display:block}
  .mkv-carto .toggleSys{display:inline-block}
  .mkv-carto .info{left:max(12px,env(safe-area-inset-left,0px));right:max(12px,env(safe-area-inset-right,0px));width:auto;top:auto;bottom:calc(var(--barra) + 4px);max-height:42vh}
  .mkv-carto .mapWrap{top:calc(var(--cab) + 2px);bottom:auto;right:max(12px,env(safe-area-inset-right,0px))}
  .mkv-carto .brand,.mkv-carto .wide{display:none}
  .mkv-carto .top{gap:6px;padding-left:max(12px,env(safe-area-inset-left,0px));padding-right:max(12px,env(safe-area-inset-right,0px))}
  .mkv-carto .controls{gap:6px;width:100%}
  .mkv-carto .seed{flex:1 1 72px;min-width:0}
  .mkv-carto .controls>button{padding:9px 11px}
  .mkv-carto .seed input{width:100%;min-width:0}
  .mkv-carto .help{width:calc(100% - 32px);bottom:calc(var(--barra) + 14px)}
  .mkv-carto .bottom{flex-wrap:nowrap;align-items:center;justify-content:space-between;gap:6px;padding-left:max(12px,env(safe-area-inset-left,0px));padding-right:max(12px,env(safe-area-inset-right,0px))}
  .mkv-carto .time{flex:0 1 auto;min-width:0;flex-wrap:nowrap;gap:4px;padding:4px}
  .mkv-carto .time>*{flex:0 0 auto}
  .mkv-carto .speeds button{display:none}
  .mkv-carto .speeds button[aria-pressed="true"]{display:inline-block}
  .mkv-carto .seed button,.mkv-carto .clock,.mkv-carto .mapa-t{display:none}
  .mkv-carto .mapa-f{display:inline}
  .mkv-carto .mapWrap{height:calc(var(--mapa) + 15px)}
  .mkv-carto .map{height:var(--mapa)}
  .mkv-carto .maplabel{left:0;right:0;top:auto;bottom:6px;text-align:center;letter-spacing:.02em;text-transform:none;color:var(--claro)}
  .mkv-carto .seed input{border-right:1px solid var(--line);border-radius:999px}
  .mkv-carto .time button,.mkv-carto .derecha>button{padding:9px 9px;font-size:12px;white-space:nowrap}
  .mkv-carto .hoja{padding:14px 12px}
  .mkv-carto .hoja header{flex-wrap:wrap;gap:4px 12px}
  .mkv-carto .rejilla{grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:9px}
}
/* Móvil tumbado: la ficha ocupa el sitio del mapa mientras está abierta */
@media (max-height: 480px) and (min-width: 761px){
  .mkv-carto{--mapa:112px}
  .mkv-carto .speeds button{display:none}
  .mkv-carto .speeds button[aria-pressed="true"]{display:inline-block}
  .mkv-carto .help{display:none}
  .mkv-carto .info{max-height:calc(100% - var(--cab) - var(--barra) - 4px)}
  .mkv-carto .info.open~.mapWrap{display:none}
  .mkv-carto .destinos{padding:8px 16px}
}
`;

const HTML = `
<canvas class="mkv-c" aria-label="Vista 3D del sistema estelar"></canvas>
<div class="labels" aria-hidden="true"></div>
<div class="loading">Calculando órbitas…</div>
<header class="top">
  <div class="brand">La <b>Malkevnia</b> · Cartografía estelar</div>
  <div class="controls">
    <button class="toggleSys" aria-expanded="false">Sistema</button>
    <button class="primary" data-act="destinos" aria-expanded="false">Destinos</button>
    <div class="seed"><input aria-label="Semilla del sistema" spellcheck="false" autocomplete="off" autocapitalize="off" enterkeyhint="go"><button data-act="go">Ir</button></div>
    <button class="copy" data-act="copy" title="Copiar enlace a este sistema">Copiar</button>
    <button data-act="next" title="Saltar a un sistema al azar (N)">Al azar<span class="wide"> ›</span></button>
    <button data-act="exit" hidden>⟵ Volver a la nave</button>
  </div>
</header>
<aside class="panel sys" aria-label="Sistema"></aside>
<aside class="panel info" aria-live="polite"></aside>
<div class="panel mapWrap"><span class="maplabel"><span class="mapa-t">Mapa</span><span class="mapa-f"></span></span><canvas class="map" aria-label="Mapa del sistema visto desde arriba"></canvas></div>
<div class="help">Arrastra para girar, acércate con la rueda o pellizcando y pulsa un nombre para seguirlo</div>
<footer class="bottom">
  <div class="time" role="group" aria-label="Tiempo">
    <button data-act="pause" aria-pressed="false" title="Pausa (espacio)">❚❚</button>
    <span class="speeds"></span>
    <span class="clock">Día 0</span>
  </div>
  <div class="derecha">
  <button data-act="general" title="Ver el sistema entero (V)">Vista general</button>
  <button class="capasBtn" data-act="capas" aria-expanded="false">Capas</button>
  <div class="layers" role="group" aria-label="Capas">
    <button data-layer="orbitas" aria-pressed="true">Órbitas</button>
    <button data-layer="zonas" aria-pressed="false">Gravedad y zonas</button>
    <button data-layer="civilizacion" aria-pressed="true">Civilización</button>
    <button data-layer="cinturones" aria-pressed="true">Cinturones</button>
    <button data-layer="etiquetas" aria-pressed="true">Nombres</button>
  </div>
  </div>
</footer>
<div class="destinos" role="dialog" aria-modal="true" aria-label="Destinos"><div class="hoja"></div></div>
<div class="velo"></div>
<div class="toast"></div>`;

function ensureStyles() {
  if (document.getElementById('mkv-carto-css')) return;
  const st = document.createElement('style'); st.id = 'mkv-carto-css'; st.textContent = CSS; document.head.appendChild(st);
  if (!document.querySelector('link[data-mkv-fonts],link[href*="Orbitron"]')) {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.mkvFonts = '1';
    l.href = 'https://fonts.googleapis.com/css2?family=Orbitron:wght@500;700&family=Exo+2:ital,wght@0,400;0,600;1,400&family=JetBrains+Mono:wght@500;600&display=swap';
    document.head.appendChild(l);
  }
}

/* ------------------------------------------------------------------ */
/*  Formato                                                             */
/* ------------------------------------------------------------------ */
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const fmt = (x, d = 2) => {
  const n = Math.abs(x);
  if (n === 0 || (n < 1e6 && n >= 1e-2)) return (n >= 1e5 ? +(+x).toPrecision(2) : +(+x).toFixed(d)).toLocaleString('es-ES').replace('-', '−');
  const [m, e] = x.toExponential(1).split('e'); return `${m.replace('.', ',')} × 10${[...String(+e)].map((c) => c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join('')}`;
};
const ecc = (e) => e.toLocaleString('es-ES', { maximumFractionDigits: 3 });
const cuantasLunas = (n) => (n ? `${n} ${n === 1 ? 'luna' : 'lunas'}` : 'sin lunas');
const uds = (x, uno, varios, d) => { const t = fmt(x, d); return `${t} ${t === '1' ? uno : varios}`; };   // «1 sol», «2,3 soles»
const fmtDias = (d) => d < 2 ? `${fmt(d * 24, 1)} h` : d < 800 ? `${fmt(d, 1)} días` : `${fmt(d / 365.25, 1)} años`;
const minus = (s) => (s ? s[0].toLowerCase() + s.slice(1) : '');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Cada planeta lleva en la lista y en el mapa su color de verdad, aclarado si es oscuro para que se vea sobre el fondo
const puntoDe = (p) => {
  if (!Number.isFinite(p.color)) return '#c8b8ff';
  const c = [16, 8, 0].map((k) => (p.color >> k) & 255), m = Math.max(...c, 1), f = Math.max(1, 205 / m), g = m < 60 ? 0.35 : 0.08;
  return `rgb(${c.map((x) => Math.round(Math.min(255, x * f) * (1 - g) + 214 * g)).join(',')})`;
};
const SPEEDS = [[1 / 24, '1 h/s'], [0.25, '¼ d/s'], [2, '2 d/s'], [10, '10 d/s'], [60, '2 meses/s'], [365, '1 año/s'], [3650, '10 años/s']], PASO_NORMAL = 2;
function randomSeed() { const c = 'abcdefghijkmnpqrstuvwxyz23456789'; let s = ''; const b = crypto.getRandomValues(new Uint32Array(7)); for (const v of b) s += c[v % c.length]; return s; }

/**
 * @param {{contenedor?:HTMLElement, semilla?:string, usarHash?:boolean, calidad?:'alta'|'media'|'baja', alSalir?:Function, alCargar?:Function, crearCivilizacion?:Function, resolucionFija?:boolean}} opts
 *   crearCivilizacion: (semilla, meta, { star }) => objeto con attach(planeta, { scene }), update(dt) y dispose() (módulo de civilizaciones)
 *   resolucionFija: no baja la resolución aunque el equipo vaya justo (para capturas)
 *   aPlazos: los ms que lo de antes sigue a la vista (una cortina que baja). El primer sistema se monta mientras a ratos, sin parar la página, y lo que falte, de golpe.
 *     `visor.montado` es una promesa que se cumple cuando ya está, o al cerrar
 *   cortina: hay una cortina encima, que se abre al cumplirse `visor.visto`: con el primer sistema pintado y a la vista, o al cerrar
 */
export function crearVisor(opts = {}) {
  ensureStyles();
  const host = opts.contenedor || document.body;
  const root = document.createElement('div');
  root.className = 'mkv-carto';
  root.innerHTML = HTML;
  if (host === document.body) root.style.position = 'fixed';
  host.appendChild(root);
  let tapado = !!opts.cortina, yaVisto; const visto = new Promise((si) => { yaVisto = si; });
  if (tapado) { root.classList.add('tapado'); root.inert = true; }   // lo que no se ve no se pulsa
  const $ = (s) => root.querySelector(s);
  const calidad = opts.calidad || (innerWidth < 760 ? 'media' : 'alta');

  /* ---------- Render ---------- */
  const canvas = $('canvas.mkv-c');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });   // el compositor pinta aparte: el antialias del lienzo no haría nada
  renderer.setPixelRatio(calidad === 'baja' ? 1 : Math.min(devicePixelRatio, calidad === 'media' ? 1.25 : 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  // Preguntar por los errores de cada sombreador para la página hasta que la tarjeta contesta, tres veces por programa. Donde se compila en segundo plano, no se pregunta
  renderer.debug.checkShaderErrors = !renderer.extensions.has('KHR_parallel_shader_compile');
  // Los mapas de los planetas se hornean con compileAsync. El de three sigue preguntando por sus programas aunque ya se haya cerrado todo, y falla; este lo deja
  renderer.compileAsync = (objetos, cam, destino = null) => new Promise((ya) => {
    let faltan = [...renderer.compile(objetos, cam, destino)].map((m) => renderer.properties.get(m).currentProgram);
    const mira = () => {
      if (disposed) return;
      faltan = faltan.filter((q) => renderer.info.programs.includes(q) && !q.isReady());
      if (faltan.length) setTimeout(mira, 10); else ya(objetos);
    };
    if (renderer.extensions.has('KHR_parallel_shader_compile')) mira(); else setTimeout(mira, 10);
  });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 30000);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.07; controls.zoomSpeed = 1.1; controls.rotateSpeed = 0.6;
  // Orden: escena → bloom → lente gravitatoria → salida (con la lente antes, el bloom rellena de gris la sombra del agujero negro)
  // Antialias solo donde se pinta la escena (renderTarget1); el segundo destino es para los efectos
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: calidad === 'baja' ? 0 : 4 }));
  composer.renderTarget2.samples = 0; composer.renderTarget2.depthBuffer = false;
  composer.addPass(new RenderPass(scene, camera));
  const bloom = calidad === 'baja' ? null : new Resplandor({ fuerza: 0.95, umbral: 0.85, niveles: 6 });
  if (bloom) composer.addPass(bloom);
  const lensPass = new ShaderPass(LensingShader);
  composer.addPass(lensPass);
  const salida = new OutputPass();
  salida._outputColorSpace = renderer.outputColorSpace; salida._toneMapping = renderer.toneMapping;      // lo pone él en su primer fotograma; puesto ya, se compila con los demás
  salida.material.defines = { SRGB_TRANSFER: '', ACES_FILMIC_TONE_MAPPING: '' };
  composer.addPass(salida);
  // Los efectos no cuelgan de la escena: aquí tienen cada uno su cuadrado, para compilarlos a la vez que ella y no de uno en uno en el primer fotograma
  const efectos = new THREE.Scene(), cuadrado = new THREE.PlaneGeometry(2, 2);
  for (const m of [...(bloom ? bloom.materiales : []), lensPass.material, salida.material]) efectos.add(new THREE.Mesh(cuadrado, m));

  let sys = null, backdrop = null, focus = null, labels = [], showLabels = true, flight = null, speedIdx = PASO_NORMAL, disposed = false, cruzando = null;
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const prevFocusPos = new THREE.Vector3();
  const detail = calidad === 'alta' ? 'media' : 'baja';

  /* ---------- Tiempo ---------- */
  const speedsEl = $('.speeds');
  let pasoPrevio = null;       // el paso que llevaba el reloj antes de aflojarlo por acercarse a un planeta
  function ponVelocidad(i, solo = false) {
    if (!solo) pasoPrevio = null;
    speedIdx = i; sys?.setTimeScale(SPEEDS[i][0]); if (!solo && sys?.state.paused) togglePause();
    [...speedsEl.children].forEach((c, k) => c.setAttribute('aria-pressed', String(k === i)));
  }
  // De cerca, un mundo que da la vuelta a su sol en un mes pasaría del día a la noche en segundos: el reloj afloja
  // mientras se le mira, y al dejarlo vuelve al paso que llevaba
  function acomodaReloj(b) {
    if (pasoPrevio !== null) { const i = pasoPrevio; pasoPrevio = null; ponVelocidad(i, true); }
    if (!b || (b.tipo !== 'planeta' && !acompasa)) return;
    const i = pasoComodo(b, speedIdx);
    if (i !== speedIdx) { const antes = speedIdx; ponVelocidad(i, true); pasoPrevio = antes; }
  }
  // El paso más rápido, sin pasar de `i`, con el que mirar a ese cuerpo no marea. En grados de órbita por segundo: si la
  // cámara gira con él, lo que da vueltas es el cielo entero, y se nota antes
  function pasoComodo(b, i) {
    const o = b.tipo === 'planeta' ? b.datos.orbita : b.tipo === 'estrella' ? findPair(sys.spec.jerarquia, b.id)?.orbita : null;
    const grados = o ? 360 / (o.periodoVisualDias ?? o.periodoDias) : 0, tope = acompasa ? 3 : b.tipo === 'planeta' ? 8 : 20;
    while (i > 0 && SPEEDS[i][0] * grados > tope) i--;
    return i;
  }
  SPEEDS.forEach(([v, l], i) => {
    const b = document.createElement('button'); b.textContent = l; b.title = v < 0.1 ? 'una hora por segundo' : `${fmt(v)} días por segundo`;
    b.setAttribute('aria-pressed', String(i === speedIdx));
    b.onclick = () => ponVelocidad(i === speedIdx && !sys?.state.paused && matchMedia('(max-width: 760px), (max-height: 480px)').matches ? (i + 1) % SPEEDS.length : i);
    speedsEl.appendChild(b);
  });
  const pauseBtn = $('[data-act="pause"]');
  function togglePause() { if (!sys) return; sys.setPaused(!sys.state.paused); pauseBtn.setAttribute('aria-pressed', String(sys.state.paused)); pauseBtn.textContent = sys.state.paused ? '▶' : '❚❚'; }
  pauseBtn.onclick = togglePause;

  /* ---------- Capas ---------- */
  root.querySelectorAll('[data-layer]').forEach((b) => b.onclick = () => {
    const k = b.dataset.layer; const on = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', String(on));
    if (k === 'etiquetas') { showLabels = on; return; }
    sys?.setVisible({ [k]: on });
  });

  /* ---------- Semilla ---------- */
  const seedInput = $('.seed input');
  const go = (s) => { if (!s) return; if (opts.usarHash && s !== decodeURIComponent(location.hash.slice(1))) location.hash = encodeURIComponent(s); else if (!opts.usarHash || s !== sys?.spec.seed) viaja(s); };
  $('[data-act="go"]').onclick = () => go(seedInput.value.trim());
  seedInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { go(seedInput.value.trim()); seedInput.blur(); } else if (e.key === 'Escape') { seedInput.value = sys?.spec.seed ?? ''; seedInput.blur(); } e.stopPropagation(); });
  $('[data-act="next"]').onclick = () => go(randomSeed());
  $('[data-act="general"]').onclick = () => vistaGeneral();
  const capasBtn = $('[data-act="capas"]'), capasEl = $('.layers');
  const abreCapas = (on) => { capasEl.classList.toggle('on', on); capasBtn.setAttribute('aria-expanded', String(on)); capasBtn.setAttribute('aria-pressed', String(on)); };
  capasBtn.onclick = () => abreCapas(!capasEl.classList.contains('on'));

  /* ---------- Destinos ---------- */
  const destBtn = $('[data-act="destinos"]'), destEl = $('.destinos'), hoja = $('.hoja');
  let destinos = null;
  async function abreDestinos(on) {
    destEl.classList.toggle('on', on); destBtn.setAttribute('aria-expanded', String(on));
    if (!on) return;
    try { destinos ??= (await import('./destinos.js')).DESTINOS; } catch (e) { destinos = []; }
    hoja.innerHTML = `<header><h2>Destinos</h2><p>Sistemas que merecen la parada. Todos salen de su semilla, igual que los que te toquen al azar.</p><button aria-label="Cerrar destinos">✕</button></header>
      <div class="rejilla">${destinos.map((d, i) => `<button class="dest" data-i="${i}" ${d.semilla === sys?.spec.seed ? 'aria-current="true"' : ''}>${d.mini ? `<img alt="" src="${d.mini}">` : ''}<span class="t">${esc(d.titulo)}</span><span class="d">${esc(d.texto)}</span></button>`).join('')}</div>`;
    hoja.querySelector('header button').onclick = () => abreDestinos(false);
    hoja.querySelectorAll('.dest').forEach((b) => b.onclick = () => { const d = destinos[+b.dataset.i]; abreDestinos(false); if (d.semilla === sys?.spec.seed) llegar(d.llegada); else { proxima = { semilla: d.semilla, llegada: d.llegada }; go(d.semilla); } });
    hoja.querySelector('.dest[aria-current]')?.focus?.({ preventScroll: true });
  }
  destBtn.onclick = () => abreDestinos(!destEl.classList.contains('on'));
  destEl.addEventListener('click', (e) => { if (e.target === destEl) abreDestinos(false); });
  let proxima = null;          // cómo llegar al siguiente sistema (lo ponen los destinos y el agujero de gusano)
  // Dentro de un marco de otra web (el visor de Artifacts) la dirección de la página no lleva a ningún sitio: se copia la semilla
  let enlazable = !!opts.usarHash; try { if (window.top !== window) enlazable = enlazable && window.top.location.origin === location.origin; } catch { enlazable = false; }
  if (!enlazable) $('[data-act="copy"]').title = 'Copiar la semilla de este sistema para volver a él';
  $('[data-act="copy"]').onclick = async () => {
    try { await navigator.clipboard.writeText(enlazable ? location.href : sys.spec.seed); toast(enlazable ? 'Enlace copiado' : `Semilla copiada: ${sys.spec.seed}`); } catch { toast(`Semilla: ${sys.spec.seed}`); }
  };
  const exitBtn = $('[data-act="exit"]');
  if (opts.alSalir) { exitBtn.hidden = false; exitBtn.onclick = () => opts.alSalir(); }
  const onHash = () => { const s = decodeURIComponent(location.hash.slice(1)); if (s && s !== sys?.spec.seed) viaja(s); };
  if (opts.usarHash) addEventListener('hashchange', onHash);
  const sysPanel = $('.sys'), toggleSys = $('.toggleSys');
  toggleSys.onclick = () => { const o = sysPanel.classList.toggle('open'); toggleSys.setAttribute('aria-expanded', String(o)); if (o) closeInfo(); else updateViewOffset(); };
  let toastT; function toast(m) { const t = $('.toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1600); }
  const onKey = (e) => {
    if (!root.isConnected || e.target.tagName === 'INPUT') return;
    if (e.code === 'Space') { e.preventDefault(); togglePause(); }
    else if (e.key === 'n' || e.key === 'N') $('[data-act="next"]').click();
    else if (e.key === 'v' || e.key === 'V') vistaGeneral();
    else if (e.key === 'Escape') {
      if (tapado) opts.alSalir?.();          // la llegada puede haber abierto ya una ficha, que aún no se ve
      else if (destEl.classList.contains('on')) abreDestinos(false);
      else if (capasEl.classList.contains('on')) abreCapas(false);
      else if ($('.info').classList.contains('open')) { closeInfo(); vistaGeneral(); }
      else if (opts.alSalir) opts.alSalir();
    }
  };
  addEventListener('keydown', onKey);

  /* ---------- Carga ---------- */
  // Un sistema con su cielo, todavía sin enseñar. Va por pasos cortos: de golpe son hasta 0,1 s con la imagen parada
  function* montar(seed) {
    const spec = yield* pasosDeSemilla(seed), cielo = { value: null };          // cubo del fondo: lo comparten los agujeros negros y de gusano
    // Los planetas se afinan solos según lo grandes que se vean, así que pueden ir un escalón por encima del resto
    const planetas = calidad === 'alta' ? { planetDetail: spec.planetas.length > 9 ? 'media' : 'alta', planetResolucion: 1024 } : { planetDetail: calidad };
    const s = yield* pasosDelSistema(spec, { detail, ...planetas, timeScale: SPEEDS[speedIdx][0], viewportHeight: innerHeight * renderer.getPixelRatio(), cielo, crearCivilizacion: opts.crearCivilizacion });
    let f = null; try { f = yield* pasosDelFondo(spec, { stars: calidad === 'baja' ? 3500 : 7000 }); } finally { if (!f) s.dispose(); }
    cielo.value = f.textura;
    return { seed, spec, sys: s, backdrop: f, soltar() { s.dispose(); f.dispose(); } };
  }
  // El que se está montando mientras se ve otro, a ratos entre fotograma y fotograma: un tercio de lo que dure uno, 5 ms si van a 60 por segundo.
  // `visto`: hasta cuándo se ve el otro; lo que falte después va de golpe, que ya no se nota. `acaba` lo termina en el acto
  let obra = null, ritmo = 1 / 60, yaMontado, noMontado; const montado = new Promise((si, no) => { yaMontado = si; noMontado = no; });
  function monta(seed, ya, visto = Infinity) {
    obra?.suelta();
    const pasos = montar(seed); let m = null, reloj = 0; visto += performance.now();
    const avanza = (hasta) => { while (!m) { const r = pasos.next(); if (r.done) m = r.value; else if (performance.now() > hasta) break; } return m; };
    const rato = () => {
      const t = performance.now();
      try { if (!avanza(t > visto ? Infinity : t + Math.min(16, Math.max(3, ritmo * 300)))) { reloj = setTimeout(rato); return; } } catch (e) { noSale(seed, e); return; }
      reloj = setTimeout(() => ya(m));
    };
    reloj = setTimeout(rato);
    return obra = { seed, compilando: false, acaba() { clearTimeout(reloj); return avanza(Infinity); }, suelta() { clearTimeout(reloj); obra = null; if (m) m.soltar(); else pasos.return(); } };
  }
  // Un sistema que no se deja montar no deja la pantalla a oscuras: nos quedamos donde estábamos
  function noSale(seed, e) {
    obra = proxima = cruzando = null; if (!sys) { if (!opts.aPlazos) throw e; noMontado(e); return; }
    console.warn(`cartografía: no se ha podido montar «${seed}»`, e); toast('No hay forma de llegar a ese sistema');
    velando = false; velo.style.opacity = '0'; controls.enabled = true; root.classList.remove('saltando', 'velando');
  }
  // El sistema de antes se sigue moviendo mientras se apaga la imagen (0,24 s), y el nuevo entra en cuanto está
  function viaja(seed) {
    if (velando || !listo) { cargar(seed); return; }
    if (obra?.seed === seed) return;
    root.classList.add('saltando'); monta(seed, () => cargar(seed), 260);
  }
  function cargar(seed, llegada) {
    seed ||= 'malkevnia';
    if (obra?.seed !== seed) monta(seed);
    const o = obra; let m; try { m = o.acaba(); } catch (e) { return noSale(seed, e); }
    const spec = m.spec; obra = null; ventaja = o.compilando ? 900 : 0;
    if (sys) { sys.dispose(); sys = null; }
    if (backdrop) { backdrop.dispose(); backdrop = null; }
    sys = m.sys; backdrop = m.backdrop; scene.add(sys.group, backdrop.group);
    sys.setViewportHeight((root.clientHeight || innerHeight) * renderer.getPixelRatio());
    root.querySelectorAll('[data-layer]').forEach((b) => { const k = b.dataset.layer; if (k !== 'etiquetas') sys.setVisible({ [k]: b.getAttribute('aria-pressed') === 'true' }); });
    pauseBtn.setAttribute('aria-pressed', 'false'); pauseBtn.textContent = '❚❚';
    seedInput.value = spec.seed;
    if (opts.usarHash) document.title = `${spec.nombre} · Cartografía estelar`;
    renderSystemPanel(spec);
    buildLabels();
    closeInfo();
    focus = null; flight = null; cruzando = null; controls.enabled = true; if (!velando) velo.style.opacity = '0';          // si se cambia de rumbo cayendo por un agujero
    controls.maxDistance = Math.max(sys.extension * 4, 400);
    if (proxima?.semilla === spec.seed) llegada ??= proxima.llegada;
    proxima = null;
    camera.position.set(0, sys.extension * 0.4, sys.extension); controls.target.set(0, 0, 0);
    llegar(llegada);
    preparar();
    opts.alCargar?.(spec); yaMontado();
    return spec;
  }

  // Los sombreadores se compilan en segundo plano antes de pintar el primer fotograma, y ya no se sueltan al cambiar
  // de sistema: ni tirón al llegar ni vuelta a compilar en el siguiente salto.
  let listo = false, turno = 0, saltoDesde = 0, ventaja = 0, programas = 0;          // ventaja: los ms que lo nuevo lleva ya compilándose, si se viene de un agujero de gusano
  const guardados = new WeakSet();
  // Three borra un programa cuando se suelta el último material que lo usa: el primero de cada clase no se suelta
  const guarda = (o) => {
    for (const m of o.material ? [o.material].flat() : []) {
      let nuevo = false; renderer.properties.get(m).programs?.forEach((p) => { if (!guardados.has(p)) { guardados.add(p); nuevo = true; } });
      if (nuevo) m.dispose = () => {};
    }
  };
  function guardaProgramas() {
    if (renderer.info.programs.length === programas) return;
    scene.traverse(guarda);
    programas = renderer.info.programs.length;
  }
  // Prepara lo que cuelga de unas escenas y lo que pintan aparte (el cielo se hornea fuera), sin que la página se pare. En Windows cada programa tarda, y
  // Chrome compila los suyos (el texto, los paneles) con los mismos hilos: con cincuenta nuestros en la cola, la página entera se queda parada hasta que le
  // toca el turno. Así que hay tantos en marcha como hilos y ninguno esperando detrás, y los de `luego` van los últimos. Cada uno se dibuja además una vez en un
  // destino de 4×4 en cuanto está: la tarjeta no termina de prepararlo hasta entonces, y si se estrenan treinta en el primer fotograma, o uno al girar la cámara,
  // sale un tirón. Entre tanda y tanda se espera a que la tarjeta acabe. Lo que más tarda en compilarse es también lo que más le cuesta estrenar (las nubes de una
  // tormenta, 0,4 s en una RTX 3090): si ya hay algo a la vista, espera un rato por si la tarjeta lo adelanta por su cuenta, y con `cayendo` no se estrena
  const nucleos = navigator.hardwareConcurrency || 4;
  const estrenados = new WeakSet(), probeta = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: composer.renderTarget1.samples });
  const programasDe = (m) => [...renderer.properties.get(m).programs?.values() || []], todas = new THREE.Layers(); todas.enableAll();
  function compila(escenas, { luego = null, cayendo = false, sigue = () => true, alPasar = () => {}, alAcabar = () => {} } = {}) {
    const gl = renderer.getContext(), cola = [], enMarcha = new Set(), faltan = new Set(), vistos = new Map(), ensayos = new Map(); let aviso = null, desde = 0;
    const avisa = () => { aviso = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); };
    const mete = (e, c) => e.traverse((o) => {
      for (const m of [o.material].flat()) {
        if (!m) continue;
        const k = [m.uuid, o.type, !!o.isInstancedMesh, !!o.instanceColor, Object.keys(o.geometry?.attributes || {})].join(), ya = vistos.get(k);
        if (ya) { if (luego?.has(ya.o) && !luego.has(o)) ya.o = o; continue; }
        const q = { o, m, c, e, p: [], t: 0, ya: 0, bucles: (m.fragmentShader?.match(/\bfor\s*\(/g) || []).length }; vistos.set(k, q); cola.push(q);
      }
    });
    for (const e of escenas) e.traverse((o) => { for (const [e2, c] of o.userData.sombreadores?.(renderer) || []) mete(e2, c); });      // primero lo que más tarda
    for (const e of escenas) mete(e, camera);
    // Lo que alarga un sombreador en Windows son sus bucles. De lo que se va a ver, primero lo que más tarda; de lo demás, al revés, para que un mundo lento no haga esperar a los otros
    // Cayendo por un agujero de gusano nadie espera todavía, así que lo más lento va delante siempre
    if (luego) cola.sort((a, b) => luego.has(a.o) - luego.has(b.o) || (luego.has(a.o) && !cayendo ? a.bucles - b.bucles : b.bucles - a.bucles));
    const doble = (o, mas) => Object.create(o, { children: { value: [] }, visible: { value: true }, frustumCulled: { value: false }, ...mas }), nada = { value() {} };
    const dibuja = ({ o, c, e }) => {
      let q = ensayos.get(e);          // una copia de su escena que solo tiene las luces y lo que toca: así sale el mismo programa
      if (!q) { ensayos.set(e, q = { luces: [], e: Object.create(e, { children: { value: null, writable: true }, matrixWorldAutoUpdate: { value: false } }) }); e.traverseVisible((l) => { if (l.isLight) q.luces.push(doble(l)); }); }
      q.e.children = [...q.luces, doble(o, { count: { value: 1 }, layers: { value: todas }, onBeforeRender: nada, onAfterRender: nada })];
      renderer.setRenderTarget(probeta); renderer.render(q.e, c);
    };
    const vuelta = () => {
      if (disposed || !sigue()) return;
      const antes = renderer.getRenderTarget(), t0 = performance.now();
      const tapado = !listo, caben = tapado ? Math.max(3, Math.min(12, nucleos - 1)) : Math.max(2, Math.min(8, nucleos >> 1));          // ya a la vista, con más calma
      for (const p of enMarcha) if (!renderer.info.programs.includes(p) || p.isReady()) enMarcha.delete(p);
      renderer.setRenderTarget(composer.renderTarget1);          // con el mismo destino que al pintar: si no, saldría otra variante
      while (cola.length && enMarcha.size < caben && performance.now() - t0 < 6) {
        const q = cola.shift(), n1 = renderer.info.programs.length;
        renderer.compile({ traverse: (f) => f(q.o), traverseVisible() {} }, q.c, q.e);          // solo él, con las luces de su escena
        for (const p of renderer.info.programs.slice(n1)) enMarcha.add(p);
        guarda(q.o); q.t = t0; q.p = programasDe(q.m).filter((p) => !estrenados.has(p)); if (q.p.length) faltan.add(q);
      }
      if (faltan.size && (!aviso || gl.getSyncParameter(aviso, gl.SYNC_STATUS) === gl.SIGNALED)) {
        if (aviso) { gl.deleteSync(aviso); aviso = null; }
        const tanda = [];
        for (const q of faltan) {
          if (tanda.length === (tapado ? 4 : 1)) break;
          q.p = q.p.filter((p) => !estrenados.has(p) && renderer.info.programs.includes(p)); if (!q.p.every((p) => p.isReady())) continue;
          q.ya ||= t0; if (!tapado && q.ya - q.t > 300 && (cayendo || t0 - q.ya < 600)) continue;
          faltan.delete(q); if (!q.p.length || ![q.o.material].flat().includes(q.m)) continue;
          for (const p of q.p) estrenados.add(p); tanda.push(q);
        }
        // Primero se pregunta por todos y luego se dibujan: la tarjeta no contesta hasta que acaba lo que ya se le ha mandado, y dibujar uno por primera vez puede costarle
        for (const q of tanda) for (const p of q.p) p.getUniforms();
        for (const q of tanda) dibuja(q);
        if (tanda.length) avisa();
      }
      renderer.setRenderTarget(antes);
      // Tras la cortina, un equipo muy lento no espera a estrenarlo todo: lo que falte, al verse. Ya sin ella se sigue de uno en uno: soltar juntos los que faltan sería un parón
      if (!desde && !cola.length && [...faltan].every((q) => q.p.every((p) => p.isReady()))) desde = t0;
      const sigo = cola.length || (faltan.size && !(tapado && desde && t0 - desde > 1200)); if (!sigo) faltan.clear();
      alPasar();
      if (sigo) { setTimeout(vuelta, tapado ? 4 : 24); return; }
      if (aviso) gl.deleteSync(aviso);
      alAcabar();
    };
    avisa(); vuelta();
    return {          // lo que falta: algo que no cuelga de esa escena (el cielo, el posproceso), algo que es cosa de poco o que ya solo espera turno para estrenarse, o una pieza
      fuera: (e) => cola.some((q) => q.e !== e) || [...faltan].some((q) => q.e !== e),
      turno: () => [...cola, ...faltan].some((q) => q.bucles < 5 || (q.p.length && q.p.every((p) => p.isReady()))),
      pieza() { const M = new Set(cola.map((q) => q.m)), P = new Set([...faltan].flatMap((q) => q.p)); return (o) => [o.material].flat().some((m) => m && (M.has(m) || programasDe(m).some((p) => P.has(p)))); },
    };
  }
  const apartados = new Map();          // piezas que esperan su sombreador sin pintarse, con sus capas
  function preparar() {
    const mio = ++turno; listo = false; saltoDesde = performance.now(); root.classList.add('saltando');
    // Recién abierta, la página aún no se ha pintado: primero ella, y sus sombreadores no se encuentran los hilos ocupados con los nuestros
    if (!pintada) { pintada = true; requestAnimationFrame(() => setTimeout(() => { if (!disposed && mio === turno) prepara(mio); })); } else prepara(mio);
  }
  let pintada = false;
  // Lo que puede llegar después: los demás planetas y las lunas del que se viene a ver
  const lejosDe = (s, foco) => { const l = new Set(); for (const b of s.bodies) if (b.tipo === 'planeta') b.object3D.traverse((o) => { if (b !== foco) l.add(o); else if (o.name.startsWith('luna:')) o.traverse((q) => l.add(q)); }); return l; };
  function prepara(mio) {
    // Si se llega a un planeta, se hornea antes que los demás (el horno de planetas.js atiende por orden de llegada)
    const asa = focus?.asa; asa?.preparar?.(renderer, { sincrono: false, cara: 512 });
    let desde = 0, compilado = false; apartados.clear();
    const lejos = lejosDe(sys, focus);
    const falta = compila([efectos, scene], { luego: lejos,
      sigue: () => mio === turno, alAcabar: () => { compilado = true; },
      alPasar: () => { if (!apartados.size) return; const f = falta.pieza(); for (const [o, capas] of apartados) if (!f(o)) { o.layers.mask = capas; apartados.delete(o); } },
    });
    // Hay mundos raros con un sombreador que en Windows tarda segundos. Pasado un segundo no se espera más por lo que está lejos: se queda sin pintar y entra en cuanto está
    const sinEsperar = (ms) => {
      if (ms < 1000 || falta.fuera(scene) || (ms < 1500 && falta.turno())) return false;
      const aparte = [], f = falta.pieza(); let bien = true;
      scene.traverse((o) => { if (bien && o.material && f(o)) { if (lejos.has(o)) aparte.push(o); else bien = false; } });
      if (bien) for (const o of aparte) { apartados.set(o, o.layers.mask); o.layers.mask = 0; }
      return bien;
    };
    const mira = () => {
      if (disposed || mio !== turno) return;
      const ya = performance.now();
      if (!compilado && ya - saltoDesde < 12000 && !sinEsperar(ya - saltoDesde + ventaja)) { setTimeout(mira, 12); return; }
      if (asa && asa.listo === false && ya - (desde ||= ya) < 1500) { setTimeout(mira, 20); return; }
      listo = true; marca = 0;
    };
    mira();
  }

  function renderSystemPanel(spec) {
    const el = sysPanel;
    const stars = spec.estrellas.map((s) => `<li><button data-focus="${s.id}"><span class="dot" style="color:${hex(s.clase === 'agujero-negro' ? 0x553366 : s.color)};background:${hex(s.clase === 'agujero-negro' ? 0x110818 : s.color)}"></span><span class="li-main"><span class="li-name">${esc(s.nombre)}</span><span class="li-sub">${esc(s.claseNombre)}${s.fantasia ? ' ✧' : ''}</span></span></button></li>`).join('');
    const groups = {};
    for (const p of spec.planetas) (groups[p.orbita.alrededorDe] ||= []).push(p);
    const multi = spec.estrellas.length > 1;
    const planets = Object.entries(groups).map(([hostId, ps]) => `${multi ? `<li class="sec">${hostId.length > 1 ? `Circumbinarios de ${hostId.split('').join(' y ')}` : `En torno a ${hostId}`}</li>` : ''}` + ps.map((p) => `<li><button data-focus="${p.id}"><span class="dot" style="color:${puntoDe(p)};background:${puntoDe(p)}"></span><span class="li-main"><span class="li-name">${esc(p.nombre)} <span class="li-sub" style="display:inline">· ${esc(p.letra)}</span></span><span class="li-sub">${esc(p.tipoNombre)} · ${fmt(p.orbita.aUA)} UA · ${cuantasLunas(p.lunas)}</span></span>${p.civilizacion ? `<span class="li-badge" title="${esc(p.civilizacion.nivelNombre)}">${p.civilizacion.extinta ? '☖' : '✦'.repeat(Math.max(1, p.civilizacion.nivel))}</span>` : ''}</button></li>`).join('')).join('');
    const extra = [...spec.cometas.map((c) => ({ id: c.id, n: c.nombre, s: `Cometa · e = ${ecc(c.orbita.e)}` })), ...spec.anomalias.filter((a) => a.distanciaEscena).map((a) => ({ id: a.id, n: a.nombre, s: 'Anomalía' }))];
    el.innerHTML = `
      <div class="desig">${esc(spec.designacion)} · ${esc(spec.arquitecturaNombre)}</div>
      <h1>${esc(spec.nombre)}</h1>
      <div class="tags">${spec.etiquetas.filter((t) => t !== spec.arquitecturaNombre).map((t) => `<span class="tag ${/[Cc]ivilizaci/.test(t) ? 'civ' : spec.rarezas?.includes(t) || spec.anomalias.some((a) => a.nombre === t) ? 'anom' : ''}">${esc(t)}</span>`).join('')}
        <span class="tag">${spec.planetas.length} ${spec.planetas.length === 1 ? 'planeta' : 'planetas'}</span><span class="tag">${cuantasLunas(spec.totalLunas)}</span></div>
      <p class="nota">«${esc(spec.notaCapitan)}»</p>
      ${spec.entorno ? `<p class="entorno"><b>${esc(spec.entorno.nombre)}.</b> ${esc(spec.entorno.descripcion)}</p>` : ''}
      <div class="sec">Estrellas</div><ul class="list">${stars}</ul>
      <div class="sec">Planetas</div><ul class="list">${planets || '<li class="li-sub" style="padding:6px">Ningún planeta. Solo polvo y silencio.</li>'}</ul>
      ${spec.cinturones.length ? `<div class="sec">Cinturones</div><ul class="list">${spec.cinturones.map((c) => `<li><button data-focus="${c.id}"><span class="dot" style="color:#a898c8;background:#a898c8;border-radius:2px"></span><span class="li-main"><span class="li-name">${esc(c.tipoNombre)}</span><span class="li-sub">${fmt(c.interiorUA)}–${fmt(c.exteriorUA)} UA</span></span></button></li>`).join('')}</ul>` : ''}
      ${extra.length ? `<div class="sec">Otros</div><ul class="list">${extra.map((x) => `<li><button data-focus="${x.id}"><span class="dot" style="color:#9ad0ff;background:#9ad0ff"></span><span class="li-main"><span class="li-name">${esc(x.n)}</span><span class="li-sub">${esc(x.s)}</span></span></button></li>`).join('')}</ul>` : ''}`;
    el.querySelectorAll('[data-focus]').forEach((b) => b.onclick = () => { const body = sys.getBody(b.dataset.focus); setFocus(body); openInfo(body); if (innerWidth < 760) { el.classList.remove('open'); toggleSys.setAttribute('aria-expanded', 'false'); } });
  }

  /* ---------- Ficha ---------- */
  const info = $('.info');
  function closeInfo() { info.classList.remove('open'); root.querySelectorAll('.sys [aria-current]').forEach((x) => x.removeAttribute('aria-current')); updateViewOffset(); }
  // En el móvil las fichas tapan la mitad de abajo: subimos el centro de la vista para que el cuerpo seguido quede a la vista
  function updateViewOffset() {
    const w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight;
    const panelOpen = info.classList.contains('open') || sysPanel.classList.contains('open');
    if (w < 760 && panelOpen) camera.setViewOffset(w, h, 0, Math.round(h * 0.22), w, h); else camera.clearViewOffset();
  }
  function findPair(n, id) {
    if (!n || n.tipo !== 'par') return null;
    if ((n.a.tipo === 'estrella' && n.a.id === id) || (n.b.tipo === 'estrella' && n.b.id === id)) return n;
    return findPair(n.a, id) || findPair(n.b, id);
  }
  function openInfo(b) {
    if (!b) return;
    const d = b.datos || {};
    root.querySelectorAll('.sys [data-focus]').forEach((x) => x.toggleAttribute('aria-current', x.dataset.focus === b.id));
    let html = `<button class="close" aria-label="Cerrar ficha">✕</button><div class="desig">${esc(b.subtitulo || '')}</div><h2>${esc(b.nombre)}</h2>`;
    if (b.tipo === 'estrella') {
      html += `<p class="lore">${esc(d.descripcion)}</p><dl class="kv">
        <dt>Clase</dt><dd>${esc(d.claseNombre)}</dd>
        ${d.clase !== 'agujero-negro' ? `<dt>Temperatura</dt><dd>${fmt(d.temperaturaK, 0)} K</dd>` : ''}
        <dt>Masa</dt><dd>${uds(d.masaSol, 'sol', 'soles')}</dd>
        <dt>Radio</dt><dd>${d.radioSol < 0.001 ? `${fmt(d.radioSol * 696000, 0)} km` : uds(d.radioSol, 'sol', 'soles')}</dd>
        <dt>Luminosidad</dt><dd>${uds(d.luminosidadSol, 'sol', 'soles')}</dd>
        <dt>Edad</dt><dd>${d.edadGa < 0.01 ? uds(d.edadGa * 1000, 'millón de años', 'millones de años', 1) : `${fmt(d.edadGa * 1000, 0)} millones de años`}</dd>
        ${d.clase === 'pulsar' ? `<dt>Periodo de giro</dt><dd>${fmt(d.rotacionPeriodo * 1000, 0)} ms (a cámara lenta)</dd>` : ''}
      </dl>`;
      if (d.flags?.discoAcrecion) html += `<div class="callout">Tiene un disco de acreción: materia que cae en espiral y se calienta hasta brillar en rayos X.</div>`;
      if (d.flags?.nebulosa === 'planetaria') html += `<div class="callout g">La envuelve la nebulosa planetaria que soltó al morir: gas iluminado desde dentro.</div>`;
      if (d.clase === 'agujero-negro' || d.clase === 'neutrones' || d.clase === 'pulsar' || d.clase === 'magnetar') html += `<div class="callout g">Fíjate en las estrellas del fondo al pasar cerca: su gravedad dobla la luz (lente gravitatoria).</div>`;
      const par = findPair(sys.spec.jerarquia, d.id);
      if (par?.transferencia) html += `<div class="callout r">Binaria interactiva: ${esc(par.transferencia.donante === d.id ? 'esta estrella llena su lóbulo de Roche y cede materia por el punto L1' : 'recibe materia de su compañera a través del punto L1')}. Activa «Gravedad y zonas» para ver los lóbulos.</div>`;
      else if (par) html += `<div class="callout g">Orbita con su compañera alrededor del baricentro común cada ${fmtDias(par.orbita.periodoDias)} (a = ${fmt(par.orbita.aUA)} UA, e = ${ecc(par.orbita.e)}).</div>`;
    } else if (b.tipo === 'planeta') {
      const m = d.meta || {}, par = d.multiple, raras = (m.anomalias || []).map((a) => (a.clave === par?.modo ? par.nombre : a.nombre));
      if (raras.length) html += `<div class="tags">${raras.map((t) => `<span class="tag anom">${esc(t)}</span>`).join('')}</div>`;
      html += `<dl class="kv">
        <dt>Tipo</dt><dd>${esc(m.descripcionTipo || d.tipoNombre)}</dd>
        ${par?.miembros.length ? `<dt>${par.miembros.length > 1 ? 'Compañeros' : 'Compañero'}</dt><dd>${par.miembros.map((c) => `${esc(c.nombre)}, ${esc(minus(c.tipoNombre))}`).join('<br>')}</dd>` : ''}
        <dt>Zona</dt><dd>${esc(d.zonaNombre)}</dd>
        <dt>Órbita</dt><dd>${fmt(d.orbita.aUA, 3)} UA · e ${ecc(d.orbita.e)}</dd><dt>Año</dt><dd>${fmtDias(d.orbita.periodoDias)}</dd>
        <dt>Temperatura</dt><dd>${fmt(d.temperaturaC, 0)} °C</dd><dt>Radio</dt><dd>${fmt(d.radioKm, 0)} km</dd>
        <dt>Gravedad</dt><dd>${fmt(d.gravedad)} g</dd><dt>Masa</dt><dd>${uds(d.masaTierra, 'Tierra', 'Tierras')}</dd>
        <dt>Lunas</dt><dd>${d.lunas || 'ninguna'}${d.lunasMenores ? ` (${uds(d.lunasPrincipales, 'grande', 'grandes')})` : ''}</dd>
        <dt>Esfera de Hill</dt><dd>${d.hillUA * 149.6 < 0.1 ? `${fmt(+(d.hillUA * 149.6e6).toPrecision(2), 0)} km` : uds(d.hillUA * 149.6, 'millón de km', 'millones de km')}</dd><dt>Límite de Roche</dt><dd>${fmt(d.limiteRocheKm, 0)} km</dd>
        ${m.atmosfera ? `<dt>Atmósfera</dt><dd>${esc(m.atmosfera)}</dd>` : ''}
      </dl>`;
      if (d.circumbinario) html += `<div class="callout g">Circumbinario: orbita a las dos estrellas a la vez. Tiene dos soles y dos sombras.</div>`;
      if (d.mareas) html += `<div class="callout">${esc(d.mareas)}</div>`;
      if (d.civilizacion) html += `<div class="callout ${d.civilizacion.extinta ? 'g' : ''}"><b>${esc(d.civilizacion.nivelNombre)}</b> · ${esc(d.civilizacion.pueblo)}<br>${esc(d.civilizacion.descripcion)}</div>`;
      if (d.anomalia === 'desintegrandose') html += `<div class="callout r">Se está desintegrando: la estrella lo evapora y deja una cola de roca.</div>`;
      if (d.troyanos) html += `<div class="callout g">Tiene asteroides troyanos atrapados en sus puntos L4 y L5, 60° por delante y por detrás.</div>`;
      if (m.lore) html += `<p class="lore">${esc(m.lore)}</p>`;
    } else if (b.tipo === 'lagrange') {
      html += `<p class="lore">${/L4|L5/.test(b.id) ? 'Un punto estable: lo que cae aquí se queda, mecido entre las dos gravedades. Ideal para fondear.' : 'Un equilibrio inestable: un empujoncito y todo se va. Las naves aparcan aquí con el motor encendido.'}</p>`;
    } else if (b.tipo === 'cometa') {
      html += `<dl class="kv"><dt>Órbita</dt><dd>${fmt(d.orbita.aUA)} UA · e ${ecc(d.orbita.e)}</dd><dt>Periodo</dt><dd>${fmtDias(d.orbita.periodoDias)}</dd></dl><p class="lore">La cola siempre apunta lejos de la luz: azul la de iones, recta; blanca la de polvo, curvada hacia atrás. Detrás deja una corriente de meteoroides: si un planeta la cruza, lluvia de estrellas.</p>`;
    } else {
      html += `<p class="lore">${esc(d.descripcion || '')}</p>`;
      if (b.destino) html += `<button class="primary" data-cruzar>Cruzar a ${esc(b.destino.nombre)}</button><div class="callout g">Lo que se ve dentro es el cielo de ${esc(b.destino.nombre)}: ${esc(minus(b.destino.entorno?.nombre))}.</div>`;
      if (d.huecosKirkwood?.length) html += `<div class="callout g">${d.huecosKirkwood.length} ${d.huecosKirkwood.length === 1 ? 'hueco' : 'huecos'} de Kirkwood por resonancia con ${esc(sys.spec.planetas.find((p) => p.id === d.resonanteCon)?.nombre || 'el gigante')}.</div>`;
    }
    info.innerHTML = html;
    info.querySelector('.close').onclick = () => { closeInfo(); };
    const cr = info.querySelector('[data-cruzar]'); if (cr) cr.onclick = () => cruzar(b);
    info.classList.add('open');
    if (innerWidth < 760) { sysPanel.classList.remove('open'); toggleSys.setAttribute('aria-expanded', 'false'); }
    updateViewOffset();
  }

  /* ---------- Cámara que sigue ---------- */
  const _dir = new THREE.Vector3(), _fin = new THREE.Vector3();
  const distDe = (b) => b.encuadre ?? (b.tipo === 'cinturon' ? Math.max(80, (b.datos?.exteriorEscena || 0) * 1.6) : b.tipo === 'lagrange' ? 25 : Math.max(b.alcance || b.radio || 1, 0.6) * 4.5 + 3);
  function dirActual(out) { out.copy(camera.position).sub(controls.target); return out.lengthSq() < 1e-6 ? out.set(0, 0.4, 1).normalize() : out.normalize(); }
  // En pantallas anchas los cuerpos caben con holgura; en vertical hay que alejarse para que no se salgan
  const holgura = () => { const a = (root.clientWidth || innerWidth) / (root.clientHeight || innerHeight); return a < 1 ? 1 / Math.max(a, 0.5) * 0.8 : 1; };
  const gira = (p, a) => { const x = p.x, c = Math.cos(a), s = Math.sin(a); p.x = x * c + p.z * s; p.z = p.z * c - x * s; };
  const vuelta = (a) => Math.atan2(Math.sin(a), Math.cos(a));   // un ángulo, entre -π y π
  // La estrella que puede cruzarse entre la cámara y un cuerpo: la que lo alumbra o, si es una estrella, su compañera.
  // `hacia` es hacia dónde queda (en un planeta con dos soles, el centro de los dos), `D` a qué distancia y `R` lo que abulta.
  const _vec = { hacia: new THREE.Vector3(), D: 0, R: 0 };
  function vecina(b) {
    if (!sys || !b || !['planeta', 'estrella', 'cometa', 'lagrange'].includes(b.tipo)) return null;
    const par = b.tipo === 'estrella' ? findPair(sys.spec.jerarquia, b.id) : null, otras = par && (par.a.id === b.id ? par.b : par.a).id;
    if (b.tipo === 'estrella' && !par) return null;
    let cerca = null;
    for (const s of sys.bodies) {
      if (s.tipo !== 'estrella' || s === b || (otras && !otras.includes(s.id))) continue;
      const D = s.position.distanceTo(b.position), R = s.radioVista || s.radio;
      if (!cerca || D - 1.6 * R < _vec.D - 1.6 * _vec.R) { cerca = s; _vec.D = D; _vec.R = R; }
    }
    if (!cerca) return null;
    if (b.asa) _vec.hacia.copy(b.asa.lightDirection); else _vec.hacia.copy(otras?.length > 1 ? barycenter(otras) : cerca.position).sub(b.position);
    return _vec;
  }
  // Si la cámara, a `d` del cuerpo, llega hasta esa estrella, tarde o temprano pasaría por delante o nos meteríamos en ella.
  // Desde mucho más lejos no hay que seguirla: se ve la pareja entera dar vueltas, y así tiene que ser.
  const alcanza = (v, d) => d > v.D - 1.6 * v.R, cabe = (v, d) => d < v.D * 2.2;
  // La cámara gira con el cuerpo para que su estrella se quede donde está: a contraluz, detrás; con una estrella cerca, a un
  // lado. Mientras nadie toca, se mece despacio sin dejar que el ángulo entre las dos (0: la estrella a la espalda) baje de `min` ni pase de `max`.
  let acompasa = null;
  function setFocus(b, o = {}) {
    focus = b; acompasa = null; controls.autoRotate = false;
    const dist = b ? (o.dist ?? distDe(b)) * holgura() : 0, v = vecina(b), junto = !!v && cabe(v, dist) && alcanza(v, dist * (o.llegada ? 1.9 : 1.2));
    if (o.contraluz && b?.asa) acompasa = { ang: null, min: 2.5, max: 4 };
    else if (junto) acompasa = b.tipo === 'estrella' ? { ang: null, min: 1.75, max: 4 } : { ang: null, min: 0.75, max: 2.2 };
    if (!o.llegada) acomodaReloj(b);
    if (!b) return;
    prevFocusPos.copy(b.position);
    controls.minDistance = Math.max(0.12, (b.cerca || b.radioVista || b.radio || 0.3) * 1.15);
    const dir = dirActual(new THREE.Vector3());
    if (junto && b.tipo === 'estrella') conCompa(v, dist, dir, o.llegada);
    if (b.vista && o.contraluz) b.vista(dir, null, Math.PI + Math.atan(o.contraluz * Math.tan(camera.fov * Math.PI / 360) * camera.aspect), o.sube ?? 0.12);
    else if (b.vista) b.vista(dir, _dir.copy(dir)); else { dir.y = Math.max(dir.y, 0.22); dir.normalize(); }
    flight = { t: 0, dur: o.dur ?? 1.4, fromPos: camera.position.clone(), fromTgt: controls.target.clone(), tgt: null, dir, dist };
  }
  // Junto a otra estrella, la cámara se pone donde la compañera asoma detrás y a un lado: a tres cuartos de media pantalla del
  // centro, o casi en el borde si la pantalla es estrecha. Al llegar, por la derecha, que por la izquierda está la lista.
  function conCompa(v, dist, dir, llegando) {
    const k = (camera.aspect < 1 ? 0.95 : 0.75) * Math.tan(camera.fov * Math.PI / 360) * camera.aspect;
    const abre = Math.PI - Math.atan(k) - Math.asin(Math.min(0.5, k * dist / v.D / Math.hypot(1, k))), ang = Math.atan2(v.hacia.x, v.hacia.z);
    const a = ang + (llegando || vuelta(Math.atan2(dir.x, dir.z) - ang) < 0 ? -abre : abre);
    dir.set(Math.sin(a), 0, Math.cos(a));
  }
  // Llegada a un sistema: directo a lo más llamativo, acercándose despacio.
  // l = { id, dist, contraluz, sube }. contraluz: el planeta delante y su estrella detrás, a esa fracción de media pantalla
  // hacia la derecha (0.6) o la izquierda (-0.6), y `sube` la altura de la cámara.
  function llegar(l) {
    const P = l || sys.portada(), b = sys.getBody(P.id) || sys.bodies[0];
    setFocus(b, { dist: P.dist, contraluz: P.contraluz, sube: P.sube, dur: quieto ? 0 : 3.2, llegada: true });
    ponVelocidad(pasoComodo(b, PASO_NORMAL));   // el reloj, al paso que pide el sitio: una binaria de tres días a 2 d/s marea
    const f = flight; f.fromTgt.copy(b.position); f.fromPos.copy(b.position).addScaledVector(f.dir, f.dist * (quieto ? 1 : 1.9)); f.suave = true;
    camera.position.copy(f.fromPos); controls.target.copy(b.position);
    controls.autoRotate = !quieto; controls.autoRotateSpeed = 0.22;
    root.querySelectorAll('.sys [data-focus]').forEach((x) => x.toggleAttribute('aria-current', x.dataset.focus === b.id));
  }
  function vistaGeneral() {
    if (!sys || cruzando) return;
    closeInfo(); focus = acompasa = null; acomodaReloj(null); controls.autoRotate = false; controls.minDistance = 0.6;
    const ext = sys.extension, lejos = ext > 700, c = lejos ? sys.getBody('A').position.clone() : new THREE.Vector3();
    flight = { t: 0, dur: 1.8, fromPos: camera.position.clone(), fromTgt: controls.target.clone(), tgt: c, dir: new THREE.Vector3(0, 0.52, 1).normalize(), dist: (lejos ? 260 : ext * 1.2) * holgura() };
  }
  // Agujero de gusano: la nave se deja caer dentro y sale en el sistema del otro lado
  function cruzar(b) {
    if (cruzando || !b?.destino) return;
    closeInfo(); setFocus(b); flight = null; controls.enabled = false; controls.minDistance = 0;
    cruzando = { t: 0, b, de: camera.position.clone(), semilla: b.destino.seed };
    // El sistema del otro lado se monta, se compila y se estrena ya, mientras se cae: al salir está listo. Lo que más pesa se estrena al salir, tapado por el velo
    const suyo = cruzando, suya = monta(b.destino.seed, (m) => {
      const antesala = new THREE.Scene(); antesala.add(m.sys.group, m.backdrop.group);
      const foco = m.sys.getBody(m.sys.portada().id); foco?.asa?.preparar?.(renderer, { sincrono: false, cara: 512 });
      suya.compilando = true;
      compila([antesala], { luego: lejosDe(m.sys, foco), cayendo: true, sigue: () => cruzando === suyo && obra === suya });
    });
  }
  function updateCamera(dt) {
    if (focus) {
      const delta = _fin.copy(focus.position).sub(prevFocusPos);
      camera.position.add(delta); controls.target.add(delta);
      if (flight) { flight.fromPos.add(delta); flight.fromTgt.add(delta); }
      if (cruzando) cruzando.de.add(delta);
      prevFocusPos.copy(focus.position);
    }
    const v = vecina(focus);
    if (v && !flight) {        // al acercarse o alejarse a mano también cambia lo que puede ponerse en medio
      const d = camera.position.distanceTo(focus.position);
      if (acompasa && d > v.D * 3) acompasa = null; else if (!acompasa && cabe(v, d) && alcanza(v, d * 1.2)) acompasa = { ang: null, min: 0, max: 4 };
    }
    if (acompasa && v) {
      const ang = Math.atan2(v.hacia.x, v.hacia.z), g = vuelta(ang - (acompasa.ang ?? ang)); acompasa.ang = ang;
      if (g && Math.abs(g) < 0.7 * dt) {           // con el reloj muy deprisa no se sigue: el cielo daría vueltas como una peonza
        for (const p of flight ? [camera.position, flight.fromPos] : [camera.position]) { p.sub(focus.position); gira(p, g); p.add(focus.position); }
        if (flight) gira(flight.dir, g);
      }
      if (controls.autoRotate) {
        const a = vuelta(Math.atan2(camera.position.x - focus.position.x, camera.position.z - focus.position.z) - ang), m = Math.abs(a);
        if (m < acompasa.min) acompasa.sentido = Math.sign(a); else if (m > acompasa.max) acompasa.sentido = -Math.sign(a);
        controls.autoRotateSpeed = -0.08 * (acompasa.sentido ??= Math.sign(a) || 1);
      }
    }
    if (cruzando) {
      const c = cruzando; c.t = Math.min(1, c.t + dt / 2.4);
      camera.position.lerpVectors(c.de, c.b.position, 1 - Math.pow(1 - c.t * c.t * c.t, 1.15));
      velo.style.opacity = String(Math.max(0, (c.t - 0.86) / 0.14));
      if (c.t >= 1) {
        const s = c.semilla; cruzando = null; controls.enabled = true;
        velando = true; root.classList.add('velando'); velo.style.opacity = '1'; go(s);
      }
      return;
    }
    if (flight) {
      flight.t = flight.dur > 0 ? Math.min(1, flight.t + dt / flight.dur) : 1;
      const k = flight.suave ? 1 - Math.pow(1 - flight.t, 3) : flight.t < 0.5 ? 4 * flight.t ** 3 : 1 - Math.pow(-2 * flight.t + 2, 3) / 2;
      const tgt = flight.tgt || (focus ? focus.position : flight.fromTgt);
      _fin.copy(tgt).addScaledVector(flight.dir, flight.dist);
      controls.target.lerpVectors(flight.fromTgt, tgt, k);
      camera.position.lerpVectors(flight.fromPos, _fin, k);
      if (flight.t >= 1) flight = null;
    }
    // Cerca de un cuerpo las órbitas son rayas que estorban: se apagan casi del todo
    if (sys) { const ext = Math.min(sys.extension, 700); sys.setAtenuacion(0.12 + 0.88 * THREE.MathUtils.smoothstep(camera.position.distanceTo(controls.target), ext * 0.10, ext * 0.62)); }
  }
  const velo = $('.velo'); let velando = false;
  const suelta = () => { flight = acompasa = null; controls.autoRotate = false; };
  canvas.addEventListener('pointerdown', suelta); canvas.addEventListener('wheel', suelta, { passive: true });

  /* ---------- Etiquetas ---------- */
  const labelsEl = $('.labels');
  function buildLabels() {
    labelsEl.innerHTML = ''; labels = [];
    for (const b of sys.bodies) {
      const d = document.createElement('div');
      d.className = `lbl ${b.tipo}`; d.textContent = b.etiqueta || b.nombre;
      d.onclick = () => { setFocus(b); openInfo(b); };
      labelsEl.appendChild(d);
      const prio = { estrella: 0, planeta: 1, anomalia: 2, cometa: 3, cinturon: 4, lagrange: 5 }[b.tipo] ?? 6;
      labels.push({ b, d, shown: true, prio, w: (d.textContent.length * 6.6 + 8), x: 0, y: 0 });
    }
    for (const L of labels) L.w = L.d.offsetWidth || L.w; // ancho real, medido una vez
    // Primero lo importante: estrellas, luego planetas grandes…
    labels.sort((A, B) => A.prio - B.prio || (B.b.radio || 0) - (A.b.radio || 0));
  }
  const _p = new THREE.Vector3();
  const placed = [], tapan = []; let altoCab = 0;
  function updateLabels() {
    const w = root.clientWidth, h = root.clientHeight;
    const zonas = sys.visible.zonas;
    placed.length = 0; tapan.length = 0;
    if (showLabels) for (const { b } of labels) {          // lo que se ve lo bastante grande como para tapar a los que tiene detrás
      const R = b.tipo === 'estrella' ? (b.radioVista ? b.radioVista / 1.75 : b.radio) : b.tipo === 'planeta' || b.tipo === 'anomalia' ? b.radio : 0;
      _p.copy(b.position).applyMatrix4(sys.group.matrixWorld);
      const dist = _p.distanceTo(camera.position), r = R / dist * h;
      if (r > 9 && _p.project(camera).z < 1) tapan.push([(_p.x * 0.5 + 0.5) * w, (-_p.y * 0.5 + 0.5) * h, r * r, dist]);
    }
    for (const L of labels) {
      const { b, d } = L;
      let show = showLabels && (b.tipo !== 'lagrange' || zonas);
      if (b.tipo === 'cinturon' && !sys.visible.cinturones) show = false;
      if (show) {
        _p.copy(b.position).applyMatrix4(sys.group.matrixWorld);
        const dist = _p.distanceTo(camera.position);
        _p.project(camera);
        if (_p.z > 1 || _p.z < -1 || Math.abs(_p.x) > 1.1 || Math.abs(_p.y) > 1.1) show = false;
        const pr = (b.radioVista || b.radio || 0.3) / dist * h;
        if (b.tipo === 'planeta' && pr < 0.25 && dist > 600) show = false;
        if ((b.tipo === 'lagrange' || b.tipo === 'cinturon') && dist > 900) show = false;
        if (show) {
          const off = Math.min(Math.max(pr * 1.12 + 6, 9), h * 0.42);
          const x = (_p.x * 0.5 + 0.5) * w, yc = (-_p.y * 0.5 + 0.5) * h, y = yc + off;
          if (y < altoCab - 8) show = false;                 // en la fila de arriba van el título y los botones
          for (const q of tapan) if (dist > q[3] * 1.001 && (x - q[0]) ** 2 + (yc - q[1]) ** 2 < q[2]) { show = false; break; }
          // Si choca con un nombre más importante ya colocado, se esconde
          const x0 = x - L.w / 2, x1 = x + L.w / 2, y0 = y, y1 = y + 16;
          if (show) for (const q of placed) if (x0 < q[2] && x1 > q[0] && y0 < q[3] && y1 > q[1]) { show = false; break; }
          if (show) {
            placed.push([x0, y0, x1, y1]);
            if (Math.abs(x - L.x) > 0.3 || Math.abs(y - L.y) > 0.3) { d.style.transform = `translate(${x - L.w / 2}px, ${y}px)`; L.x = x; L.y = y; }
          }
        }
      }
      if (show !== L.shown) { d.style.display = show ? '' : 'none'; L.shown = show; }
    }
  }

  /* ---------- Mapa ---------- */
  const map = $('.map'); const mctx = map.getContext('2d', { willReadFrequently: true });          // lo dibuja el procesador: en la tarjeta, Chrome compila un sombreador suyo, se pone a la cola de los nuestros y para todo hasta que le toca
  function mapTransform() {
    const ext = sys.extension, R = map.width / 2 - 8, k = Math.max(ext * 0.04, 6);
    return (x, z) => { const r = Math.hypot(x, z); if (r < 1e-6) return [map.width / 2, map.height / 2]; const rr = R * Math.log(1 + r / k) / Math.log(1 + ext / k); return [map.width / 2 + x / r * rr, map.height / 2 + z / r * rr]; };
  }
  function barycenter(id) {
    const p = new THREE.Vector3(); let m = 0;
    for (const s of id.split('')) { const b = sys.getBody(s); if (b) { p.addScaledVector(b.position, b.datos.masaSol); m += b.datos.masaSol; } }
    return m ? p.multiplyScalar(1 / m) : p;
  }
  function drawMap() {
    const dpr = Math.min(devicePixelRatio, 2);
    const W = Math.round(map.clientWidth * dpr), H = Math.round(map.clientHeight * dpr);
    if (!W || !H) return;
    if (map.width !== W || map.height !== H) { map.width = W; map.height = H; }
    const T = mapTransform(); const c = mctx;
    c.clearRect(0, 0, W, H);
    c.fillStyle = 'rgba(10,6,28,.55)'; c.fillRect(0, 0, W, H);
    c.lineWidth = dpr * 0.8;
    for (const b of sys.bodies) {
      if (b.tipo !== 'planeta') continue;
      const p = b.datos; const hostB = sys.getBody(p.orbita.alrededorDe);
      const hp = hostB ? hostB.position : barycenter(p.orbita.alrededorDe);
      c.strokeStyle = p.zona === 'habitable' ? 'rgba(111,240,192,.45)' : p.civilizacion && !p.civilizacion.extinta ? 'rgba(255,210,122,.4)' : 'rgba(164,140,255,.28)';
      c.beginPath();
      const a = p.orbita.aEscena, e = p.orbita.eEscena ?? 0, ang = p.orbita.argPeri + p.orbita.nodo, cw = Math.cos(ang), sw = Math.sin(ang);
      for (let i = 0; i <= 48; i++) { const E = i / 48 * Math.PI * 2; const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E); const [mx, my] = T(hp.x + x * cw - y * sw, hp.z + x * sw + y * cw); i ? c.lineTo(mx, my) : c.moveTo(mx, my); }
      c.stroke();
    }
    for (const b of sys.bodies) {
      if (!['estrella', 'planeta', 'cometa', 'anomalia'].includes(b.tipo)) continue;
      const [x, y] = T(b.position.x, b.position.z);
      const r = (b.tipo === 'estrella' ? 3.6 : b.tipo === 'planeta' ? 2.2 : 1.6) * dpr;
      c.fillStyle = b.tipo === 'estrella' ? hex(b.datos.clase === 'agujero-negro' ? 0x9966cc : b.datos.color) : b.tipo === 'planeta' ? (b.punto ??= puntoDe(b.datos)) : b.tipo === 'cometa' ? '#9ad0ff' : '#ff8aa8';
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
      if (focus === b) { c.strokeStyle = '#fff'; c.lineWidth = dpr; c.beginPath(); c.arc(x, y, r + 3 * dpr, 0, Math.PI * 2); c.stroke(); c.lineWidth = dpr * 0.8; }
    }
    const [cx, cy] = T(controls.target.x, controls.target.z);
    c.strokeStyle = 'rgba(228,214,255,.7)'; c.beginPath(); c.moveTo(cx - 5 * dpr, cy); c.lineTo(cx + 5 * dpr, cy); c.moveTo(cx, cy - 5 * dpr); c.lineTo(cx, cy + 5 * dpr); c.stroke();
  }
  map.addEventListener('click', (e) => {
    const rect = map.getBoundingClientRect(); const k = map.width / rect.width;
    const mx = (e.clientX - rect.left) * k, my = (e.clientY - rect.top) * k;
    const T = mapTransform(); let best = null, bd = 1e9;
    for (const b of sys.bodies) { if (!['estrella', 'planeta', 'cometa', 'anomalia'].includes(b.tipo)) continue; const [x, y] = T(b.position.x, b.position.z); const d = Math.hypot(x - mx, y - my); if (d < bd) { bd = d; best = b; } }
    if (best && bd < 18 * k) { setFocus(best); openInfo(best); }
  });

  /* ---------- Bucle ---------- */
  const clockEl = $('.clock'), fechaEl = $('.mapa-f');
  const clockText = (t) => { const y = Math.floor(t / 365.25), d = Math.floor(t - y * 365.25); return `Año ${y.toLocaleString('es-ES')} · día ${d}`; };
  // Cambiar el tamaño de un lienzo lo borra: se hace al empezar un fotograma, justo antes de volver a pintarlo, y no se ve ningún parpadeo
  let otroTam = false;
  function resize() {
    otroTam = false; const w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight;
    renderer.setSize(w, h, false); composer.setSize(w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    updateViewOffset();
    sys?.setViewportHeight(h * renderer.getPixelRatio());
    lensPass.uniforms.uAspect.value = w / h;
  }
  const cabEl = $('.top'), barraEl = $('.bottom');
  const mide = () => { altoCab = cabEl.offsetHeight; root.style.setProperty('--cab', `${altoCab}px`); root.style.setProperty('--barra', `${barraEl.offsetHeight}px`); };
  const ro = new ResizeObserver(() => { mide(); otroTam = true; }); ro.observe(root);
  const roBarras = new ResizeObserver(mide); roBarras.observe(cabEl); roBarras.observe(barraEl);
  // El tiempo sale de la marca que da el navegador a cada fotograma, no de la hora a la que le toca el turno a este código: esa baila unos milisegundos y el movimiento temblaría
  let mapT = 0, corriendo = false, marca = 0, pintado = 0, calma = 0;
  const paso = (t) => { const d = marca && t > marca ? (t - marca) / 1000 : 0; marca = t; return d; };
  // Si el equipo va justo se baja la resolución poco a poco (los agujeros negros y las nebulosas llenan la pantalla de cuentas)
  const prBase = renderer.getPixelRatio();
  let escala = 1, tMedida = 0, subidas = 0, parones = 0, malas = 0, buenas = 0, vuelta0 = null; const tiempos = [];
  const ponSuavizado = (n) => { composer.renderTarget1.samples = n; composer.renderTarget1.dispose(); };
  const ponEscala = (e) => { escala = e; renderer.setPixelRatio(prBase * e); composer.setPixelRatio(prBase * e); resize(); };
  function ajustaResolucion(bruto) {
    if (opts.resolucionFija) return;
    if (bruto <= 0.4) parones = 0; else if (++parones < 3) return; else bruto = 0.4;   // un parón suelto no cuenta; varios seguidos, sí
    tiempos.push(bruto * 1000); tMedida += bruto;
    if (tMedida < 1.6) return;
    // Manda el fotograma de en medio, no la media: un tirón (un planeta que se hornea, otra ventana) no dice nada de lo que puede el equipo
    const ms = tiempos.sort((a, b) => a - b)[tiempos.length >> 1], suave = composer.renderTarget1.samples > 0; tiempos.length = tMedida = 0;
    if (ms > 33) { malas++; buenas = 0; } else { malas = 0; buenas = ms < 17.5 ? buenas + 1 : 0; }
    if (vuelta0 && ms > 20) { vuelta0(); vuelta0 = null; subidas = 9; malas = 0; return; }   // se probó a subir y no podía: como estaba, y ya no se prueba más
    vuelta0 = null;
    if (malas > (ms > 60 ? 0 : 1)) {
      malas = 0;
      if (suave) ponSuavizado(0);                                                      // lo primero, el antialias
      else if (escala > 0.5) ponEscala(Math.max(0.5, escala * (ms > 60 ? 0.7 : 0.84)));
      else if (ms > 45 && bloom?.enabled) bloom.enabled = false;                       // ya no hay más que bajar: fuera el resplandor
    } else if (buenas > 3 && subidas < 3 && (escala < 1 || (!suave && calidad !== 'baja'))) {
      buenas = 0; subidas++; const e0 = escala;
      if (e0 < 1) { ponEscala(Math.min(1, e0 * 1.15)); vuelta0 = () => ponEscala(e0); } else { ponSuavizado(4); vuelta0 = () => ponSuavizado(0); }
    }
  }
  const frame = (t = performance.now()) => {
    if (otroTam) resize();
    if (disposed || !sys || !listo) return;
    const bruto = paso(t), dt = Math.min(bruto, 0.1); if (dt) ritmo += (dt - ritmo) * 0.1;
    if (saltoDesde) calma = 0; else if ((calma += bruto) > 1) ajustaResolucion(bruto);      // al llegar se hornean el cielo y los planetas: eso no dice nada de lo que puede el equipo
    sys.update(dt, camera);
    updateCamera(dt);
    if (!listo) return;          // se acaba de salir por el otro lado de un agujero de gusano: lo nuevo no se pinta hasta que estén sus sombreadores
    if (!cruzando) controls.update(dt);
    backdrop.update(camera, renderer.getPixelRatio() * (root.clientHeight || innerHeight) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)));
    lensUniformsFrom(sys.lenses, camera, lensPass.uniforms); lensPass.enabled = lensPass.uniforms.uCount.value > 0;
    composer.readBuffer = composer.renderTarget1; composer.writeBuffer = composer.renderTarget2;
    composer.render(); guardaProgramas();
    if (saltoDesde) {
      const ya = performance.now(); pintado ||= ya;
      if (!backdrop.completo && ya - pintado > 4000) backdrop.hornear(renderer);        // equipo muy lento: el resto del cielo, de una vez
      if (backdrop.completo && (tapado || ya - saltoDesde > 280)) { saltoDesde = pintado = 0; root.classList.remove('saltando'); $('.loading').classList.add('hide'); if (velando) { velando = false; root.classList.remove('velando'); velo.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: 900, easing: 'ease-out' }); velo.style.opacity = '0'; } if (tapado) destapa(); }
    }
    updateLabels();
    if ((mapT += dt) > 0.1) { mapT = 0; drawMap(); clockEl.textContent = fechaEl.textContent = clockText(sys.time); }
  };
  // El primer sistema ya está pintado: que se abra la cortina
  const destapa = () => { tapado = root.inert = false; yaVisto(); setTimeout(() => root.classList.remove('tapado'), 300); };
  // start()/stop(): para el bucle sin soltar nada (la capa unificada los llama al pausar)
  const start = () => { if (disposed || corriendo) return; corriendo = true; marca = 0; renderer.setAnimationLoop(frame); };
  const stop = () => { corriendo = false; renderer.setAnimationLoop(null); };
  start();

  mide(); resize();
  const delHash = opts.usarHash ? decodeURIComponent(location.hash.slice(1)) : '';
  const primera = opts.semilla || delHash || opts.portada?.semilla || 'malkevnia', empieza = () => cargar(primera, !opts.semilla && !delHash ? opts.portada?.llegada : undefined);
  if (opts.aPlazos) monta(primera, empieza, opts.aPlazos); else empieza();

  function dispose() {
    if (disposed) return;
    disposed = true;
    renderer.setAnimationLoop(null);
    removeEventListener('keydown', onKey);
    if (opts.usarHash) removeEventListener('hashchange', onHash);
    ro.disconnect(); roBarras.disconnect();
    sys?.dispose(); backdrop?.dispose(); obra?.suelta();
    controls.dispose();
    composer.passes.forEach((p) => p.dispose?.());
    composer.renderTarget1?.dispose(); composer.renderTarget2?.dispose(); probeta.dispose(); cuadrado.dispose();
    renderer.dispose(); renderer.forceContextLoss();
    root.remove(); yaMontado(); yaVisto();
  }

  return {
    cargar, dispose, start, stop, root, renderer, scene, camera, montado, visto,
    get sistema() { return sys; },
    enfocar(id, o) { const b = sys?.getBody(id); if (b) { setFocus(b, o); openInfo(b); } return !!b; },
    vistaGeneral, destinos: () => abreDestinos(true),
    /** Entra por el agujero de gusano del sistema, si lo hay */
    cruzar() { const b = sys?.bodies.find((x) => x.destino); if (b) cruzar(b); return !!b; },
  };
}
