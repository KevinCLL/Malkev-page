// Graba el sonido de la demo mientras pasa un fenómeno y mide lo que sale: pico, volumen medio y nodos creados por segundo.
//   node pruebas/sonido.mjs --tipos cometa,tormenta [--seg 45] [--out DIR] (guarda un WAV por tipo si se da --out)
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url); let pw; for (const c of [process.env.PW_PATH, 'playwright', '/opt/node-tools/node_modules/playwright']) { if (!c) continue; try { pw = req(c); break; } catch { } }
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), VENDOR = path.resolve(RAIZ, '..', 'vendor');
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => { if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : '1']); return acc; }, []));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const srv = http.createServer((rq, res) => { const f = path.join(RAIZ, decodeURIComponent(new URL(rq.url, 'http://x').pathname)); if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const nav = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const seg = +(args.seg || 45);
async function uno(tipo) {
  const page = await nav.newPage({ viewport: { width: 200, height: 112 } }); const errores = [];
  page.on('pageerror', (e) => errores.push(e.message));
  await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (rt) => { const u = new URL(rt.request().url()).pathname.replace('/npm/three@0.160.0/', ''); const f = u.startsWith('build/') ? path.join(VENDOR, 'three.module.js') : path.join(VENDOR, 'addons', u.replace('examples/jsm/', '')); return fs.existsSync(f) ? rt.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(f) }) : rt.abort(); });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  await page.addInitScript(() => {   // todo lo que va a los altavoces pasa también por un grabador, y se cuentan los nodos
    window.__n = 0; const G = window.__g = { trozos: [], sr: 0 };
    for (const m of ['createOscillator', 'createBufferSource']) { const o = BaseAudioContext.prototype[m]; BaseAudioContext.prototype[m] = function () { window.__n++; return o.call(this); }; }
    const con = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (d, ...r) { if (d === this.context.destination && !this.__g) { const ac = this.context; if (!ac.__p) { G.sr = ac.sampleRate; const p = ac.__p = ac.createScriptProcessor(4096, 2, 2); p.onaudioprocess = (e) => { const a = e.inputBuffer.getChannelData(0), b = e.inputBuffer.getChannelData(1), s = new Float32Array(a.length); for (let i = 0; i < a.length; i++) s[i] = (a[i] + b[i]) / 2; G.trozos.push(s); }; con.call(p, ac.destination); } con.call(this, ac.__p); } return con.call(this, d, ...r); };
  });
  await page.goto(`http://127.0.0.1:${srv.address().port}/index.html?intro=0&gira=0`); await page.waitForFunction(() => window.demo, null, { timeout: 30000 });
  await page.evaluate(() => { demo.tuner.stop(); demo.R.applyPreset(demo.renderer, demo.scene, 'bajo', { composer: demo.composer }); demo.R.setEscala?.(0.35); document.querySelector('#bSon').click(); });
  await page.waitForTimeout(1500);
  const r = await page.evaluate(async ([tipo, seg]) => {
    demo.lanzar(tipo); const G = window.__g, cuentas = []; let n = window.__n, i0 = G.trozos.length;
    for (let k = 0; k < seg; k++) { await new Promise((r) => setTimeout(r, 1000)); cuentas.push(window.__n - n); n = window.__n; }
    const t = G.trozos.slice(i0), tot = t.reduce((a, b) => a + b.length, 0), s = new Float32Array(tot); let o = 0; for (const x of t) { s.set(x, o); o += x.length; }
    const nseg = Math.floor(tot / G.sr), rms = [], pico = []; for (let k = 0; k < nseg; k++) { let q = 0, p = 0; for (let i = k * G.sr; i < (k + 1) * G.sr; i++) { q += s[i] * s[i]; p = Math.max(p, Math.abs(s[i])); } rms.push(Math.sqrt(q / G.sr)); pico.push(p); }
    const paso = Math.max(1, Math.round(G.sr / 22050)), pcm = new Int16Array(Math.floor(tot / paso)); for (let i = 0; i < pcm.length; i++) pcm[i] = Math.max(-1, Math.min(1, s[i * paso])) * 32767;
    let bin = ''; const u8 = new Uint8Array(pcm.buffer); for (let i = 0; i < u8.length; i += 32768) bin += String.fromCharCode(...u8.subarray(i, i + 32768));
    return { sr: G.sr / paso, rms, pico, cuentas, fase: demo.fen.activos().map((h) => h.estado.fase).join(), t: demo.fen.tiempo, pcm: btoa(bin) };
  }, [tipo, seg]);
  const db = (x) => (20 * Math.log10(Math.max(x, 1e-5))).toFixed(0);
  console.log(`${tipo}: pico máx ${db(Math.max(...r.pico))} dBFS · RMS por segundo ${r.rms.map(db).join(' ')}\n   nodos/s máx ${Math.max(...r.cuentas)} (${r.cuentas.join(' ')}) · sim ${r.t.toFixed(0)} s · ${r.fase || 'terminado'}${errores.length ? ' · ERRORES ' + errores.join(' | ') : ''}`);
  if (args.out) { const d = Buffer.from(r.pcm, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(r.sr, 24); h.writeUInt32LE(r.sr * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40); fs.mkdirSync(args.out, { recursive: true }); fs.writeFileSync(path.join(args.out, tipo + '.wav'), Buffer.concat([h, d])); }
  await page.close();
}
await Promise.all((args.tipos || 'cometa').split(',').map((t) => uno(t).catch((e) => console.log(t, 'ERROR', e.message))));
await nav.close(); srv.close();
