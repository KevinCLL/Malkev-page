// black frames: giving a canvas another size wipes it, so whatever changes the size after painting (the quality ladder, the window) shows one black frame.
// Counts them in two ways: by the order of events inside each frame, and in the frames that the browser really presents.
const { execFileSync } = require('child_process'); const fs = require('fs'), path = require('path');
module.exports = async ({ pg, cx, open, log }) => {
  await pg.addInitScript(() => {
    const L = window.__neg = { last: '', sizes: 0, black: 0, when: [] }, P = HTMLCanvasElement.prototype, G = WebGL2RenderingContext.prototype;
    for (const k of ['width', 'height']) { const d = Object.getOwnPropertyDescriptor(P, k); Object.defineProperty(P, k, { ...d, set(v) { if (this.id === 'c' && this.isConnected) { L.last = 'size'; if (k === 'width') L.sizes++; } d.set.call(this, v); } }); }
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const f = G[k]; G[k] = function (...a) { if (this.canvas.id === 'c' && !this.getParameter(this.DRAW_FRAMEBUFFER_BINDING)) L.last = 'paint'; return f.apply(this, a); }; }
    const tick = () => { requestAnimationFrame(tick); setTimeout(() => { if (L.last === 'size' && window.__u?._state().drawable) { L.black++; L.when.push(Math.round(performance.now())); L.last = 'seen'; } }, 0); }; requestAnimationFrame(tick);
  });
  await open('#izaro'); await pg.waitForFunction(() => window.__u?._state().drawable, null, { timeout: 90000 }); await pg.evaluate(() => window.__u.goToPlanet('izaro', { instant: true })); await pg.waitForTimeout(1500);
  const dir = path.join(__dirname, 'shots', 'cine'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const cdp = await cx.newCDPSession(pg); let n = 0; cdp.on('Page.screencastFrame', (e) => { fs.writeFileSync(path.join(dir, String(n++).padStart(4, '0') + '.jpg'), Buffer.from(e.data, 'base64')); cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {}); });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 60, everyNthFrame: 1 });
  const read = () => pg.evaluate(() => { const L = window.__neg, s = window.__u._state(); return { sizes: L.sizes, black: L.black, level: s.adaptive.lv, of: s.adaptive.lad.length, pr: +s.pr.toFixed(3) }; });
  const count = (from) => +execFileSync('python3', ['-c', `
import sys,os
from PIL import Image
d,a=sys.argv[1],int(sys.argv[2]); n=0
for f in sorted(os.listdir(d))[a:]:
    i=Image.open(os.path.join(d,f)).convert('L'); w,h=i.size; m=i.crop((int(w*.44),int(h*.12),int(w*.76),int(h*.62))).resize((32,32)); n+=(sum(m.tobytes())/1024)<8
print(n)`, dir, String(from)]).toString();
  await pg.evaluate(() => { window.__neg.sizes = window.__neg.black = 0; });
  await pg.waitForTimeout(20000); let r = await read(), a = n; log('quality ladder', JSON.stringify(r), `· black frames shown: ${r.black} by order, ${count(0)} of ${a} presented`);
  await pg.evaluate(() => { window.__neg.sizes = window.__neg.black = 0; });
  for (const [w, h] of [[1240, 700], [1180, 660], [1100, 620], [1280, 720], [900, 640], [1000, 560], [1280, 720], [820, 500], [1280, 720]]) { await pg.setViewportSize({ width: w, height: h }); await pg.waitForTimeout(500); }
  r = await read(); log('window        ', JSON.stringify(r), `· black frames shown: ${r.black} by order, ${count(a)} of ${n - a} presented`);
  await cdp.send('Page.stopScreencast');
};
