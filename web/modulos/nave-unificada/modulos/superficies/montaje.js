// montaje.js · Extensión para La Malkevnia unificada: superficies planetarias a pie.
// Sigue /mnt/project-files/malkevnia-unificada/CONTRATO.md (secciones 2, 4, 5 y 6).
//
//   - Modo a pantalla completa `superficie` con M.modos.entrar: aterrizaje en la Libélula, paseo a pie y despegue.
//   - Se llega desde: la lanzadera del puente (sección «Explorar a pie»), el planeta de proa (al escanearlo),
//     el viaje por el universo, el vuelo libre (al aterrizar), la cartografía estelar y el atlas de mundos exóticos
//     (un botón «Bajar a pie» en la ficha de cada planeta), el ordenador (orden `superficie <semilla>`) y el
//     enlace directo #superficie o #superficie-<semilla>.
//   - Emite `land` { id, name, type, system, seed } al aterrizar y `landmark` { planet, id, name } al catalogar un hito o entrar en una cueva.
//
// Qué deja en M:  M.superficies = { bajar(planeta, opciones) → Promise (se resuelve de vuelta en la nave), destinos(),
//                                   puedeBajar(planeta), perfil(planeta), cerrar(), abierta, instancia }
// `planeta` puede ser: { meta, visual } o meta de planetas-procedurales y mundos-exoticos, un planeta del vuelo libre o
// del universo, un id canónico de M.planetas, o una semilla.

import { explorar, perfilSuperficie } from './superficies.js';
import * as controles from '../controles-moviles/controles-moviles.js';

const MODO = 'superficie';
const COMANDOS = new Set(['superficie', 'superficies', 'bajar', 'aterrizar', 'explorar']);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const pintado = () => new Promise((r) => { const f = () => { clearTimeout(t); r(); }, t = setTimeout(f, 120); requestAnimationFrame(() => requestAnimationFrame(f)); }); // cuando ya se ha visto el último cambio

// Los mundos del viaje por el universo, tal y como se ven desde el espacio (id de universo-3d).
const UNIVERSO = {
  thalassa: { nombre: 'Thalassa', tipoNombre: 'Mundo oceánico', gravedad: 0.94, temperatura: 22, duracionDia: 26.83, radioKm: 6400, lunas: [{ nombre: 'Ápside', periodoDias: 10 }], superficie: { arq: 'archipielago', suelo: 'arena de coral', paleta: [0xf0dcc0, 0x2f8f74, 0x1f5a52, 0x6a5a70], liquido: { tipo: 'agua', color: 0x18a8c0, nivel: 0.62 }, flora: ['palmeras', 'coral', 'helechos', 'flores', 'hierba'], rocas: ['rocas', 'arcos', 'cantos'], fauna: ['marinos', 'voladores', 'medusas', 'pastadores'], particulas: ['luciernagas'], cielo: { dia: 0x3f7fe0, horizonte: 0xf0d8f0 }, vida: 0.9, relieve: 0.5, rugosidad: 0.45, emisivo: { color: 0x3fe8ff, intensidad: 0.7 } } },
  verdalia: { nombre: 'Verdalia', tipoNombre: 'Mundo vivo, luna jardín', gravedad: 0.94, temperatura: 19, duracionDia: 31.2, radioKm: 6100, atmosfera: 'nitrógeno, oxígeno y neón', superficie: { arq: 'vergel', suelo: 'hierba magenta', paleta: [0xf0d0c8, 0xa8458c, 0x5a2f86, 0xd8b8e8], liquido: { tipo: 'agua', color: 0x48b8c0, nivel: 0.36 }, flora: ['arboles', 'hierba', 'flores', 'helechos', 'zarcillos', 'arbustos'], rocas: ['rocas', 'cantos', 'arcos'], fauna: ['pastadores', 'voladores', 'gigantes', 'flotantes'], particulas: ['polen', 'luciernagas'], cielo: { dia: 0x8a70e8, horizonte: 0xffd0a8 }, vida: 1, relieve: 0.6, rugosidad: 0.4, emisivo: { color: 0xff7ae8, intensidad: 0.8 } } },
  brasa: { nombre: 'Brasa Menor', tipoNombre: 'Mundo volcánico de lava', gravedad: 0.83, temperatura: 420, duracionDia: 61, radioKm: 7600, atmosfera: 'dióxido de azufre y ceniza', superficie: { arq: 'volcan', suelo: 'basalto', paleta: [0x120c0c, 0x241a1a, 0x3a2c2a, 0x5c4640], liquido: { tipo: 'lava', color: 0xff7a20, nivel: 0.24 }, flora: ['ninguna'], rocas: ['columnas', 'agujas', 'rocas', 'cantos'], fauna: ['reptantes'], particulas: ['brasas', 'ceniza'], clima: ['rayos'], cielo: { dia: 0x8a4a28, horizonte: 0xffa050 }, vida: 0.1, relieve: 0.85, rugosidad: 0.7, emisivo: { color: 0xff6a18, intensidad: 1 } } },
  gelida: { nombre: 'Gélida', tipoNombre: 'Mundo helado con auroras', gravedad: 0.82, temperatura: -188, duracionDia: 19.08, radioKm: 8900, auroras: true, atmosfera: 'nitrógeno y neón, tenue', lunas: [{ nombre: 'Nívea', periodoDias: 1.4 }, { nombre: 'Escarcha', periodoDias: 4.9 }], superficie: { arq: 'hielo', suelo: 'hielo azul', paleta: [0x9fd8f0, 0xc8e8f8, 0xe4f2fc, 0xffffff], liquido: { tipo: 'hielo', color: 0x2a88b0, nivel: 0.3 }, flora: ['ninguna'], rocas: ['agujas', 'cristales', 'bloques'], fauna: ['reptantes', 'flotantes'], particulas: ['nieve'], clima: ['auroras', 'ventisca'], vida: 0.15, relieve: 0.55, rugosidad: 0.4 } },
  opalia: { nombre: 'Opalia', tipoNombre: 'Mundo geoda cristalino', gravedad: 0.84, temperatura: -71, duracionDia: 44.5, radioKm: 9700, superficie: { arq: 'cristal', suelo: 'obsidiana y ópalo', paleta: [0x1c1430, 0x4a2f78, 0x8a5ac0, 0xd8c8f8], flora: ['cristales', 'liquenes'], rocas: ['cristales', 'agujas', 'arcos', 'rocas'], fauna: ['flotantes', 'medusas'], particulas: ['chispas'], clima: ['auroras'], cielo: { dia: 0x5a48c8, horizonte: 0xc0a8ff }, vida: 0.3, relieve: 0.65, rugosidad: 0.5, emisivo: { color: 0x8a5cff, intensidad: 0.9 } } },
  izaro: { nombre: 'Izaro', tipo: 'gas', tipoNombre: 'Gigante gaseoso anillado', gravedad: 2.1, temperatura: -110, duracionDia: 10.2, radioKm: 65000, anillos: true, colores: [0x5a3a90, 0x8a68c0, 0xc8a8e0, 0xf0e0d0, 0xa880c8, 0xfff0e0], atmosfera: '#c8a8f0' },
};
const COLOR_ESTRELLA = { thalassa: 0xfff2e2, verdalia: 0xffd98a, brasa: 0xff8a4a, gelida: 0xdbe8ff, opalia: 0xcfdcff, izaro: 0xfff0dd };

// Mundos que ofrece la lanzadera. `exo`: tipo de mundos-exoticos (si ese módulo no está a bordo, no salen).
// El orden es el de la lámina de miniaturas, fotos/destinos.webp (5 por fila). La saca demo/fotos.py.
const DESTINOS = [
  { nombre: 'Vergel', nota: 'bosques, lagos y manadas', tipo: 'vergel', semilla: 'rocio' },
  { nombre: 'Selva de setas', nota: 'brilla de noche', tipo: 'pantanoso', semilla: 'micelio', hora: 20, cambios: { tipoNombre: 'Selva de setas', superficie: { arq: 'hongos' } } },
  { nombre: 'Mar de dunas', nota: 'arena violeta bajo los anillos', tipo: 'desertico', semilla: 'oasis' },
  { nombre: 'Archipiélago', nota: 'playas y arrecifes', tipo: 'archipielago', semilla: 'atolon' },
  { nombre: 'Volcanes', nota: 'ríos de lava', tipo: 'volcanico', semilla: 'tizon' },
  { nombre: 'Glaciar', nota: 'auroras sobre el hielo', tipo: 'helado', semilla: 'ventisquero', hora: 20 },
  { nombre: 'Tundra', nota: 'nieve, coníferas y anillos', tipo: 'tundra', semilla: 'pino' },
  { nombre: 'Gigante gaseoso', nota: 'su luna, con el planeta en el cielo', tipo: 'gaseoso', semilla: 'gigante' },
  { nombre: 'Mundo de diamante', nota: 'bajo un arco de anillos', tipo: 'diamante', semilla: 'prisma' },
  { nombre: 'Mundo de oro', nota: 'colinas de oro macizo', tipo: 'oro', semilla: 'tesoro' },
  { nombre: 'Mar de mercurio', nota: 'islas que flotan sobre metal', tipo: 'mercurio', semilla: 'luna-roja' },
  { nombre: 'Ciudad sin fin', nota: 'planeta entero de rascacielos', exo: 'ecumenopolis', semilla: 'malkevnia' },
  { nombre: 'Tablero', nota: 'ajedrez a escala de planeta', exo: 'tablero', semilla: 'malkevnia' },
  { nombre: 'Mundo de cristal', nota: 'agujas y destellos', exo: 'cristalino', semilla: 'malkevnia' },
  { nombre: 'Tinta china', nota: 'un cuadro que se pisa', exo: 'tinta', semilla: 'malkevnia' },
  { nombre: 'Planeta máquina', nota: 'engranajes y latón', exo: 'maquina', semilla: 'laton' },
  { nombre: 'Bloques', nota: 'todo son cubos', exo: 'pixelado', semilla: 'malkevnia' },
];

const LAMINA = new URL('./fotos/destinos.webp', import.meta.url).href; // miniaturas de los destinos, en su orden, de cinco en cinco
const CSS = `.sp-lanz{width:100%;margin-top:14px;padding-top:14px;border-top:1px solid var(--line,rgba(170,140,255,.28))}
.sp-lanz h3{margin:0 0 4px;font:700 15px var(--f-display,sans-serif);letter-spacing:.05em;color:var(--text,#e9e2ff)}
.sp-lanz p{margin:0 0 12px;font:400 14px/1.45 var(--f-body,sans-serif);color:var(--muted,#a99cd6)}
.sp-lanz .sp-rej{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(154px,46%),1fr));gap:10px}
.sp-lanz .sp-rej button{position:relative;display:flex;flex-direction:column;justify-content:flex-end;width:100%;min-width:0;aspect-ratio:16/10;padding:10px 12px;overflow:hidden;text-align:left;border-radius:12px;border:1px solid var(--line,rgba(170,140,255,.28));background:linear-gradient(200deg,#5b3f9e,#1a1033 70%);color:var(--text,#e9e2ff);font:700 13px/1.2 var(--f-display,sans-serif);letter-spacing:.02em;text-shadow:0 1px 8px rgba(7,5,15,.9);cursor:pointer;transition:border-color .2s,box-shadow .2s}
.sp-lanz .sp-rej button::after{content:"";position:absolute;inset:0;background:linear-gradient(to top,rgba(7,5,15,.90) 0,rgba(7,5,15,.62) 34%,rgba(7,5,15,0) 72%)}
.sp-lanz .sp-rej i{position:absolute;inset:0;background-size:500% 400%;transition:transform .6s cubic-bezier(.2,.7,.3,1)}
.sp-lanz .sp-rej .sp-retrato{background-size:cover;background-position:50% 0;opacity:0;transition:opacity .5s,transform .6s cubic-bezier(.2,.7,.3,1)}
.sp-lanz .sp-rej button:hover{border-color:var(--accent,#b59bff);box-shadow:0 6px 24px rgba(150,110,255,.35)}
.sp-lanz .sp-rej button:hover i{transform:scale(1.07)}
.sp-lanz .sp-rej button:focus-visible,.sp-lanz input:focus-visible,.sp-bajar:focus-visible{outline:2px solid var(--glow,#7fd6ff);outline-offset:2px}
.sp-lanz .sp-rej span,.sp-lanz .sp-rej small{position:relative;z-index:1}
.sp-lanz .sp-rej small{display:block;margin-top:3px;font:400 12px/1.3 var(--f-body,sans-serif);letter-spacing:0;color:#d3c8f0}
.sp-lanz form{display:flex;gap:8px;margin-top:10px}
.sp-lanz input{flex:1;min-width:0;padding:10px 13px;border-radius:12px;border:1px solid var(--line,rgba(170,140,255,.28));background:rgba(8,5,18,.55);color:var(--text,#e9e2ff);font:500 13px var(--f-mono,monospace)}
.sp-bajar{font:700 12px var(--f-display,sans-serif);letter-spacing:.08em;color:var(--void,#07050f);background:var(--accent,#b59bff);border:0;border-radius:999px;padding:11px 18px;cursor:pointer}
.sp-bajar:hover{background:#c7b4ff}
@media (pointer:coarse){.sp-bajar,.sp-lanz input{min-height:44px}}
/* a pie, los avisos de la nave y los del planeta salen en la misma pila: con el dedo, por encima de la indicación y sin llegar a los botones */
@media (pointer:coarse){html:has(.sp-hud) #mk-toasts{bottom:calc(244px + env(safe-area-inset-bottom,0px))}}
@media (pointer:coarse) and (max-width:480px){html:has(.sp-hud) #mk-toasts{bottom:calc(264px + env(safe-area-inset-bottom,0px))}}
@media (pointer:coarse) and (max-height:480px){html:has(.sp-hud) #mk-toasts{bottom:112px}}
/* al aterrizar y al despegar, por encima del título: un aviso que siguiera en pantalla al subir a la nave lo tapaba */
html:has(.sp-hud.sp-encine) #mk-toasts{bottom:calc(min(11vh,96px) + 130px)}
@media (prefers-reduced-motion:reduce){.sp-lanz .sp-rej i{transform:none!important;transition:none}}`;

export default async function montar(M) {
  let instancia = null, abierta = null, salirModo = null; const offs = [];
  const st = document.createElement('style'); st.dataset.sp = 'montaje'; st.textContent = CSS; document.head.appendChild(st);
  const escuchar = (ev, fn) => { const f = (e) => { try { fn(e?.detail ?? {}); } catch (x) { console.warn('[superficies]', ev, x); } }; addEventListener('malkevnia:' + ev, f); offs.push(() => removeEventListener('malkevnia:' + ev, f)); };
  const emitir = (ev, d) => (M.bus?.emit ? M.bus.emit(ev, d) : dispatchEvent(new CustomEvent('malkevnia:' + ev, { detail: d })));
  const generador = () => import('../planetas-procedurales/planetas.js');
  const pantalla = import('../intro/carga.js').catch(() => ({})); // la pantalla de carga de la nave, la misma en todos los viajes. Sin ella se baja igual, a oscuras

  /* ---------- de qué planeta se trata ---------- */
  async function resolver(p) {
    if (p && typeof p === 'object') { if (p.exo) return M.exoticos?.planetSpec ? M.exoticos.planetSpec(p.semilla || 'malkevnia', { tipo: p.exo }) : null; if (p.semilla && p.tipo && !p.nombreSuperficie && !p.meta && !p.colores) { const e = (await generador()).planetSpec(p.semilla, { tipo: p.tipo }); return p.cambios ? { ...e, meta: { ...e.meta, ...p.cambios } } : e; } return p; }
    const id = String(p ?? '').trim(); if (!id) return resolver(DESTINOS[Math.floor(Math.random() * DESTINOS.length)]) || resolver('malkevnia');
    const canon = M.planetas?.porId?.(id) || M.planetas?.deUniverso?.(id); const u = UNIVERSO[canon?.universo || id]; if (u) return { seed: canon?.universo || id, ...u, contexto: { colorEstrella: COLOR_ESTRELLA[canon?.universo || id] } };
    const [t, s] = id.split('--'); if (M.exoticos?.EXOTIC_TYPES?.[t]) return M.exoticos.planetSpec(s || t, { tipo: t }); const g = await generador(); if (s && g.PLANET_TYPES?.[t]) return g.planetSpec(s, { tipo: t }); return g.planetSpec(id);
  }
  /** Enlace de un destino: con su tipo delante, porque la misma semilla da otro mundo si el tipo no se dice. */
  const idDe = (d) => (d && (d.tipo || d.exo) && d.semilla ? `${d.tipo || d.exo}--${d.semilla}` : null);
  const puedeBajar = (p) => { try { return !!perfilSuperficie(p); } catch { return false; } };

  /* ---------- salir de donde estemos (universo, vuelo, cartografía, atlas) sin asomarse al puente ---------- */
  async function salirDeOtroModo() {
    const m = M.modos?.actual; if (!m || m === 'nave') return () => {};
    document.documentElement.classList.add('mk-negro'); const f = document.getElementById('fade'); if (f) f.style.opacity = 1; /* a negro en 0,35 s, como al ir a cualquier viaje */ const listo = () => setTimeout(() => document.documentElement.classList.remove('mk-negro'), 120);
    const enNave = new Promise((r) => { const f = (e) => { if (e.detail?.mode === 'nave') { removeEventListener('malkevnia:mode', f); r(); } }; addEventListener('malkevnia:mode', f); setTimeout(r, 5000); });
    if (m === 'universo') document.querySelector('#uniWrap [data-k="exit"]')?.click(); else if (m === 'vuelo') document.querySelector('#uniWrap [data-a="exit"]')?.click(); else if (m === 'sistema') M.sistemasEstelares?.cerrar?.(); else if (m === 'atlas') M.exoticos?.cerrar?.(); else { const b = document.querySelector('.mk-modo .mk-salir'); if (b) b.click(); else M.modos.salir?.(); }
    await enNave; await espera(700); return listo;
  }

  /* ---------- bajar ---------- */
  function bajar(destino, op = {}) {
    if (abierta) return abierta;
    abierta = (async () => {
      if (typeof destino === 'string') destino = DESTINOS.find((d) => idDe(d) === destino.trim()) || destino; // un enlace a un mundo de la lanzadera trae también su hora y sus cambios
      const planeta = await resolver(destino); const perfil = planeta && perfilSuperficie(planeta); if (!perfil) { M.showPanel?.('Lanzadera', 'Aquí no hay dónde posarse', 'Ese destino no tiene superficie en la que aterrizar. Prueba con otro mundo.'); return; }
      const panel = document.getElementById('panel'); if (panel && !panel.hidden) document.getElementById('pClose')?.click();
      // la pantalla de carga sale en cuanto se ha oscurecido la nave, dice por dónde va de verdad y se va al abrirse la cortina, ya sobre el planeta, o si se arrepienten
      const { loadingScreen } = await pantalla, carga = loadingScreen?.(document.body, { titulo: perfil.nombre, antetitulo: 'Descenso en la Libélula', texto: 'Leyendo la superficie…', pasos: false, indeterminada: true, quieta: M.calidad?.() === 'baja', retardo: 350 }); if (carga) carga.el.dataset.viaje = MODO;
      let fuera = false; const alAbrir = () => { if (instancia) carga?.hide({ duracion: 650 }); }, alIrse = (e) => { if (salirModo && e.detail?.mode === 'nave') carga?.hide({ duracion: 300 }); };
      addEventListener('malkevnia:cortina', alAbrir); addEventListener('malkevnia:mode', alIrse);
      try {
        // el planeta se empieza a levantar ya, en un lienzo que aún no está en la página, mientras se funde la pantalla y se cierra el modo de antes: es medio segundo largo que no se espera después
        const caja = document.createElement('div'); caja.style.cssText = 'position:absolute;inset:0'; const lienzo = document.createElement('canvas'); lienzo.style.cssText = 'width:100%;height:100%;display:block;touch-action:none'; caja.appendChild(lienzo);
        let salirDe = null; const audio = () => (M.audio?.context?.() ? { contexto: M.audio.context(), ambiente: M.audio.bus?.('ambiente'), efectos: M.audio.bus?.('efectos'), musica: M.audio.bus?.('musica') } : null), id = op.id || idDe(destino) || perfil.seed;
        const viene = pintado().then(() => explorar(lienzo, planeta, {
          calidad: M.calidad?.() ?? 'alta', contenedor: caja, controles, zTactil: 32, avisar: M.hud?.toast ? (t) => M.hud.toast(t, { ms: 3800 }) : undefined, hora: op.hora ?? destino?.hora, estrella: op.estrella, audio: audio(), cancelado: () => fuera || (!!salirDe && !lienzo.isConnected),
          onCarga: (k, t) => carga?.setProgress(k, k < 1 ? t + '…' : t),
          onReturn: () => salirDe?.(), onError: (e) => { console.warn('[superficies]', e); salirDe?.(); },
          onEvento: (t, d) => { if (t === 'aterrizado') setTimeout(() => { if (!fuera) emitir('land', { id, name: perfil.nombre, type: perfil.tipoNombre, system: op.sistema || 'a pie', seed: perfil.seed }); }, 120); /* cuando la brújula ya se ve: los logros buscan un hueco libre al salir, y si no, se le ponían encima */ else if ((t === 'descubrimiento' && d.hito) || t === 'cueva') emitir('landmark', { planet: id, id: d.nombre, name: d.nombre }); },
        })); viene.catch(() => {}); // si falla, se entera quien lo espera, más abajo
        const listo = await salirDeOtroModo(); const A = window.AudioNave?.ROOMS; const base = A && (A.espacio || A.puente);
        if (base && !A['sup-' + id]) A['sup-' + id] = { ...base, name: 'Superficie · ' + perfil.nombre, mood: 'Al aire libre', engine: 0, air: 0.12, airCutoff: 900, music: 0.55, reverb: 0.85, texture: null, events: {} };
        const crear = async ({ contenedor, salir }) => {
          salirModo = salirDe = salir; contenedor.prepend(caja); listo(); const i = await viene;
          if (!contenedor.isConnected) { i?.dispose(); return new Promise(() => {}); } // se han arrepentido mientras cargaba: la nave ya está a otra cosa y no tiene que anunciar un modo que no se ha abierto
          instancia = i; return i;
        };
        if (M.modos?.entrar) await M.modos.entrar(MODO, { idDestino: id, lienzo: false, crear });
        else await aMano(crear);
      } catch (e) { console.warn('[superficies]', e); const f = document.getElementById('fade'); if (f) f.style.opacity = 0; document.documentElement.classList.remove('mk-negro'); if (!M.modos?.entrar) M.showPanel?.('Lanzadera', 'Descenso cancelado', 'No se pudo aterrizar en ese planeta. Inténtalo más tarde.'); }
      finally { fuera = true; removeEventListener('malkevnia:cortina', alAbrir); removeEventListener('malkevnia:mode', alIrse); carga?.hide({ duracion: 300 }); instancia = null; salirModo = null; }
    })().finally(() => { abierta = null; });
    return abierta;
  }
  async function aMano(crear) { // nave sin la capa unificada
    const w = document.createElement('div'); w.style.cssText = 'position:fixed;inset:0;z-index:30;background:#000'; document.body.appendChild(w); M.suspend?.(); M.movil?.setEnabled?.(false); (M.setMode || ((m, id) => emitir('mode', { mode: m, id })))(MODO, null);
    let fin; const vuelta = new Promise((r) => { fin = r; }); const tecla = (e) => { if (e.code === 'Escape') fin(); }; addEventListener('keydown', tecla); let i = null;
    try { i = await crear({ contenedor: w, salir: fin }); i?.start(); emitir('modeready', { mode: MODO, id: null, instancia: i }); dispatchEvent(new Event('malkevnia:cortina')); await vuelta; } finally { removeEventListener('keydown', tecla); i?.dispose(); w.remove(); M.movil?.setEnabled?.(true); (M.setMode || ((m, id) => emitir('mode', { mode: m, id })))('nave', M.lastRoom?.id ?? null); M.resume?.(); }
  }

  /* ---------- la lanzadera del puente y el planeta de proa ---------- */
  const boton = (txt, fn, clase = 'sp-bajar') => { const b = document.createElement('button'); b.type = 'button'; b.className = clase; b.textContent = txt; b.dataset.superficies = '1'; b.onclick = (e) => { e.stopPropagation(); fn(); }; return b; };
  function seccionLanzadera() {
    const d = document.createElement('div'); d.className = 'extra sp-lanz'; d.innerHTML = '<h3>Explorar a pie</h3><p>La Libélula te deja en tierra y te espera con las alas abiertas. Cada mundo tiene su gravedad, su cielo y su fauna.</p><div class="sp-rej"></div><form><input type="text" aria-label="Semilla del planeta" placeholder="Escribe una semilla y descubre qué hay" maxlength="60"></form>';
    const r = d.querySelector('.sp-rej'); const poner = (n, nota, dest, op) => { const b = boton('', () => bajar(dest, op), ''), t = document.createElement('span'), s = document.createElement('small'), k = DESTINOS.indexOf(dest); t.textContent = n; s.textContent = nota; if (k >= 0) { const f = document.createElement('i'); f.style.backgroundImage = `url("${LAMINA}")`; f.style.backgroundPosition = `${k % 5 * 25}% ${Math.floor(k / 5) / 3 * 100}%`; b.append(f); } b.append(t, s); r.appendChild(b); return b; };
    const proa = M.modules?.planetaProa?.meta; if (proa && puedeBajar(proa)) {
      const d = { meta: proa, visual: M.modules.planetaProa.visual }, b = poner(proa.nombre || 'Planeta de proa', 'el planeta que se ve por el ventanal', d, { sistema: 'proa' }), f = document.createElement('i'); f.className = 'sp-retrato'; b.prepend(f); // cambia en cada viaje y no puede traer foto: se le hace un retrato
      import('./retrato.js').then(({ retrato }) => retrato(perfilSuperficie(d))).then((u) => { f.style.backgroundImage = `url("${u}")`; f.style.opacity = 1; }).catch((e) => console.warn('[superficies] retrato', e));
    }
    const porTipo = []; for (const x of DESTINOS) if (!x.exo || M.exoticos?.EXOTIC_TYPES?.[x.exo]) { const b = poner(x.nombre, x.nota, x); if (x.tipo) porTipo.push([x.tipo, b]); }
    generador().then((g) => { for (const [t, b] of porTipo) if (g.PLANET_TYPES && !g.PLANET_TYPES[t]) b.remove(); }).catch(() => {}); // con un generador antiguo, los tipos que no conoce no salen
    const f = d.querySelector('form'), i = d.querySelector('input'); f.appendChild(boton('Bajar', () => { if (i.value.trim()) bajar(i.value.trim()); })); f.onsubmit = (e) => { e.preventDefault(); if (i.value.trim()) bajar(i.value.trim()); }; i.addEventListener('keydown', (e) => e.stopPropagation()); return d;
  }
  const colgar = (re, hacer) => { const it = (M.interact || []).find((q) => re.test(typeof q.label === 'string' ? q.label : '')); if (!it) return false; const run = it.run; it.run = (...a) => { const r = run(...a); try { hacer(); } catch (e) { console.warn('[superficies]', e); } return r; }; offs.push(() => { it.run = run; }); return true; };
  const enPanel = (nodo) => { const c = document.getElementById('pBtns'); if (c && !document.getElementById('panel')?.hidden) { const cierre = document.getElementById('pClose'); if (cierre?.parentElement === c) c.insertBefore(nodo, cierre); else c.appendChild(nodo); } };
  const lanz = colgar(/lanzadera/i, () => enPanel(seccionLanzadera()));
  colgar(/escanear el planeta/i, () => { const p = M.modules?.planetaProa; if (p?.meta && puedeBajar(p.meta)) { const b = boton('Bajar a pie', () => bajar({ meta: p.meta, visual: p.visual }, { sistema: 'proa' })); b.classList.add('extra'); enPanel(b); } });
  if (!lanz && M.rooms?.puente && M.addInteract) { const b = M.rooms.puente; M.addInteract({ x: b.cx + 1.2, z: b.z0 + 1.7, r: 2, label: 'Lanzadera · explorar a pie', run: () => { M.showPanel('Lanzadera', 'Elige destino', '', seccionLanzadera()); } }); }

  /* ---------- botones en las fichas de los demás mapas ---------- */
  let vigia = null; const vigilar = (fn) => { vigia?.disconnect(); let pend = false; const f = () => { if (pend) return; pend = true; requestAnimationFrame(() => { pend = false; try { fn(); } catch { /* la ficha ya no está */ } }); }; vigia = new MutationObserver(f); vigia.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] }); f(); };
  let ultimoVuelo = null; escuchar('land', (d) => { if (M.modos?.actual === 'vuelo') ultimoVuelo = d; });
  const nombrePlano = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/^el\s+/, '').trim();
  escuchar('mode', (d) => { vigia?.disconnect(); vigia = null; if (d.mode === 'nave' || d.mode === MODO) return;
    if (d.mode === 'universo') vigilar(() => { const c = document.querySelector('#uniWrap [data-k="card"]'), n = nombrePlano(c?.querySelector('[data-k="nombre"]')?.textContent); if (!c) return; const id = Object.keys(UNIVERSO).find((k) => nombrePlano(UNIVERSO[k].nombre) === n) || null; let b = c.querySelector('[data-superficies]'); if (!id) { b?.remove(); return; } if (!b) { b = boton('', () => {}); b.style.cssText = 'margin-top:10px;justify-self:start'; c.appendChild(b); } if (b.dataset.id !== id) { b.dataset.id = id; b.textContent = `Bajar a pie a ${UNIVERSO[id].nombre}`; b.onclick = () => bajar(id, { sistema: 'universo' }); } });
    else if (d.mode === 'vuelo') vigilar(() => { const c = document.querySelector('#uniWrap .vl-card[data-k="land"]'), b = c?.querySelector('.vl-btns'); if (!b || getComputedStyle(c).display === 'none' || !ultimoVuelo || b.querySelector('[data-superficies]')) return; b.appendChild(boton('Bajar a pie', async () => { const V = await import('../vuelo-libre/vuelo-libre.js').catch(() => null); const p = V?.PLANETAS_POR_DEFECTO?.find((q) => q.id === ultimoVuelo.id); bajar(p || ultimoVuelo.id, { id: ultimoVuelo.id, sistema: 'vuelo-libre' }); }, 'vl-btn')); });
    else if (d.mode === 'sistema') vigilar(() => { const s = M.modos?.instancia?.sistema || M.sistemasEstelares?.instancia?.sistema; const h = [...document.querySelectorAll('.mkv-carto .panel.open h2, .mkv-carto .panel h2')].find((x) => x.closest('.panel')?.querySelector('.desig')); const p = h && s?.spec?.planetas?.find((q) => q.nombre === h.textContent); const f = h?.closest('.panel'); if (!p?.meta || !f || f.querySelector('[data-superficies]') || !puedeBajar(p.meta)) return; const b = boton('Bajar a pie', () => bajar({ meta: p.meta, visual: p.visual }, { sistema: s.spec.nombre || 'cartografía' })); b.style.marginTop = '12px'; f.appendChild(b); });
    else if (d.mode === 'atlas') vigilar(() => { const b = document.querySelector('.mx-bajar'), m = M.exoticos?.visor?.meta; if (!b || !m) return; if (b.hidden) b.hidden = false; /* el atlas lo esconde en cada cambio de mundo */ if (b.dataset.superficies) return; b.dataset.superficies = '1'; b.addEventListener('click', () => { const q = M.exoticos?.visor?.meta; if (q) bajar(q, { sistema: 'atlas' }); }); });
  });

  /* ---------- ordenador y enlaces directos ---------- */
  escuchar('command', ({ name, args }) => { if (!COMANDOS.has(nombrePlano(name))) return; const s = (Array.isArray(args) ? args.join(' ') : String(args ?? '')).trim(); bajar(s || DESTINOS[0]); });
  escuchar('destino', ({ modo, id }) => { if (modo === MODO) bajar(id || DESTINOS[0]); });

  M.superficies = { bajar, puedeBajar, perfil: (p) => perfilSuperficie(p), destinos: () => DESTINOS.filter((x) => !x.exo || M.exoticos?.EXOTIC_TYPES?.[x.exo]), cerrar: () => salirModo?.(), get abierta() { return !!instancia; }, get instancia() { return instancia; } };
  return { dispose() { salirModo?.(); vigia?.disconnect(); for (const f of offs) f(); st.remove(); delete M.superficies; } };
}
