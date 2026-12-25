// El brillo de la barra de la nave se para mientras se dibujan las salas y vuelve si hay que repetir la preparación:  node t-pasos.mjs <nave>
import { createRequire } from 'module'; const { chromium } = createRequire('/home/user/x.mjs')('playwright'); import http from 'http'; import fs from 'fs'; import path from 'path';
const P = `<!doctype html><meta charset=utf-8><body><div id=loadStatus>Todos los sistemas en línea</div><script type=module>import * as H from './unificada/hud.js'; H.crearHud(); window.nave = H.crearCarga({ alAvanzar: f => (window.fs ||= []).push(f) }); window.ya = 1;</script>`;
const raiz = process.argv[2], s = await new Promise((si) => { const s = http.createServer((q, r) => { const u = q.url.split('?')[0]; if (u === '/p.html') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(P); } fs.readFile(path.join(raiz, u), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': 'text/javascript' }); r.end(d || ''); }); }).listen(0, () => si(s)); });
const b = await chromium.launch(), pg = await b.newPage(); await pg.goto(`http://localhost:${s.address().port}/p.html`); await pg.waitForFunction('window.ya');
const mira = (que) => pg.evaluate((que) => { const m = document.getElementById('mk-carga'), i = m.firstChild; return { que, clase: m.className, ancho: i.style.width, escala: i.style.transform, transicion: getComputedStyle(i).transitionDuration, brillo: getComputedStyle(m, '::after').display, moviendose: document.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length }; }, que);
const R = []; const paso = async (que, f, ms) => { await pg.evaluate(f); await pg.waitForTimeout(ms); R.push(await mira(que)); };
await paso('montando', () => { nave.faltan(4); nave.paso('a', 'a'); nave.hecho?.('a'); }, 300);
await paso('preparando .5', () => nave.preparacion(.5), 2700);
await paso('salas .86, enseguida', () => nave.preparacion(.86), 60);
await paso('salas .9, tras una pasada', () => nave.preparacion(.9), 2700);
await paso('vuelve atrás .72', () => nave.preparacion(.72), 300);
await paso('salas otra vez .95', () => nave.preparacion(.95), 2700);
await paso('fin', () => { nave.preparacion(1); nave.terminar(); }, 200);
console.table(R); const fs1 = await pg.evaluate('window.fs'); const baja = fs1.some((x, i) => i && x < fs1[i - 1]);
const bien = R[1].brillo === 'block' && R[1].transicion !== '0s' && R[2].transicion === '0s' && R[3].brillo === 'none' && R[3].moviendose === 0 && R[4].brillo === 'block' && R[5].brillo === 'none' && R[6].ancho === '100%' && !baja; console.log(bien ? 'BIEN' : 'MAL', baja ? 'retrocede' : ''); await b.close(); s.close(); process.exit(bien ? 0 : 1);
