# quien.py sitio.js calidad  "[x,y,z,yaw,pitch]" … : en esa vista, qué malla escondida cambia la imagen al enseñarla (zona, material, puntos)
import sys,json,subprocess,os
sitio,cal=sys.argv[1],sys.argv[2]; V=[json.loads(v) for v in sys.argv[3:]]
s="""// pone
document.querySelectorAll('.hs').forEach(e => { e.style.display = 'none'; }); const m = window.motor; m.capitan.calma = true;
const cv = m.revelado?.renderer?.domElement || document.querySelector('canvas'), W = 240, H = 135, c2 = document.createElement('canvas'); c2.width = W; c2.height = H; const x = c2.getContext('2d', { willReadFrequently: true });
const foto = () => { sitio.pintar(); x.drawImage(cv, 0, 0, W, H); return x.getImageData(0, 0, W, H).data; };
const dif = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 48) n++; return n; };
window.quien = e => { sitio.poner(...e); for (let i = 0; i < 50; i++) m.avanzar(1 / 60, false); const r = []; const base = foto(), ruido = dif(base, foto()); const hid = []; m.sitio.raiz.children.forEach(o => { if (!o.layers.mask && o.userData.zona) hid.push(o); });
 const real = m.sitio.verZonas || null; for (const o of hid) { const g = o.onBeforeRender; let k = 0; Object.defineProperty(o.layers, 'mask', { configurable: true, get: () => 1, set: () => {} }); const d = dif(base, foto()); delete o.layers.mask; o.layers.mask = 0; if (d > ruido + 20) r.push([d, o.userData.zona, o.name || o.material?.name || o.material?.type, (o.geometry?.index?.count / 3) | 0]); }
 r.sort((a, b) => b[0] - a[0]); const l = m.zona?.se_ve; return { zona: m.zona?.id, ve: typeof l === 'function' ? l() : l, ruido, escondidas: hid.length, cambian: r.slice(0, 8) }; };"""
for i,e in enumerate(V): s+=f"\n---\n// {i}\nreturn quien({json.dumps(e)});"
open('/tmp/quien.js','w').write(s)
u="http://localhost:8123/modulos/historia/banco.html?prueba=1&limpio=1&calidad="+cal+"&sitio="+sitio
r=subprocess.run(['node','/tmp/foto2.cjs',u,'/tmp/f/quien-%.png','480','270','/tmp/quien.js'],capture_output=True,text=True,env={**os.environ,'NODE_PATH':subprocess.run('npm root -g',shell=True,capture_output=True,text=True).stdout.strip()})
print('\n'.join(l[:900] for l in r.stdout.split('\n') if l[:2].strip().isdigit() or 'rror' in l)); print(r.stderr[-400:])
