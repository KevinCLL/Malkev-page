# tres.py calidad ancho alto vistas sitio=vista… : tres maneras de pintar lo mismo — como estaba, el cielo al final, y eso más la pasada previa. Tiempos sumados y puntos que cambian
import sys,json,subprocess,os
cal,w,h,n=sys.argv[1:5]; env={**os.environ,'NODE_PATH':subprocess.run('npm root -g',shell=True,capture_output=True,text=True).stdout.strip()}
for a in sys.argv[5:]:
    s,_,v=a.partition('='); V=[json.loads(v)] if v else []
    g=f'/tmp/tres-{os.getpid()}.js'
    open(g,'w').write("""// p
const m = window.motor || sitio.motor; m.capitan.calma = true; const cv = document.querySelector('canvas'), W = cv.width, H = cv.height, c2 = document.createElement('canvas'); c2.width = W; c2.height = H; const x = c2.getContext('2d', { willReadFrequently: true });
const q = [], ci = []; m.sitio.raiz.traverse(o => { if (o.material && o.material === m.sitio.materia.previa) q.push(o); else if (o.userData.cubre && o.material && !o.material.transparent && o.renderOrder > 20) ci.push(o); });
const pon = (p, c) => { for (const o of q) o.visible = p; for (const o of ci) { if (c !== o.renderOrder > 20) o.renderOrder += c ? 100 : -100; } };
const foto = () => { sitio.pintar(); x.drawImage(cv, 0, 0); return x.getImageData(0, 0, W, H).data; };
const mide = () => { const t = []; for (let i = 0; i < 5; i++) { const a = performance.now(); sitio.pintar(); x.drawImage(cv, 0, 0, 2, 2); x.getImageData(0, 0, 1, 1); t.push(performance.now() - a); } t.sort((a, b) => a - b); return t[2]; };
const dif = (a, b) => { let d = 0; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 6) d++; return d; };
const V = %s, N = %s, zs = m.sitio.R.zonas.filter(z => z.caja && z.sondas !== false && !/^(lonas|tapa|debajo)$/.test(z.id)); let s = 11; const az = () => (s = (s * 16807) %% 2147483647) / 2147483647;
for (let i = 0; i < N && zs.length; i++) { const z = zs[(i * 5) %% zs.length], a = z.a, b = z.b; V.push([a.x + (b.x - a.x) * (.2 + .6 * az()), Math.max(a.y, 0) + .02, a.z + (b.z - a.z) * (.2 + .6 * az()), az() * 6.28, az() * 1.1 - .55]); }
const T = [0, 0, 0], r = []; for (const e of V) { sitio.poner(...e); pon(false, false); for (let i = 0; i < 40; i++) m.avanzar(1 / 60, false); foto(); const a0 = foto(), a = foto(), ta = mide(); pon(false, true); const b = foto(), tb = mide(); pon(true, true); const c = foto(), tc = mide(); pon(false, false); const a1 = foto(); T[0] += ta; T[1] += tb; T[2] += tc; r.push([Math.round(ta), Math.round(tb), Math.round(tc), dif(a, b), dif(a, c), Math.max(dif(a, a0), dif(a, a1)), m.zona?.id]); }
const raros = r.map((x, i) => [x, V[i].map(v => +v.toFixed(2))]).filter(([x]) => Math.max(x[3], x[4]) > x[5] * 1.5 + 40); return { previas: q.length, tp: Math.round(q.reduce((s, o) => s + o.geometry.index.count / 3000, 0)), tt: Math.round(m.sitio.raiz.children.reduce((s, o) => s + (o.material === m.sitio.materia.solida ? o.geometry.index.count / 3000 : 0), 0)), cielos: ci.length, T: T.map(Math.round), r, raros };""" % (json.dumps(V),n))
    o=subprocess.run(['node','/tmp/foto2.cjs',f'http://localhost:8123/modulos/historia/banco.html?prueba=1&limpio=1&calidad={cal}&sitio={s}',f'/tmp/f/tres-%.png',w,h,g],capture_output=True,text=True,env=env).stdout
    ok=False
    for l in o.split('\n'):
        if l.startswith('p {'):
            ok=True; d=json.loads(l[2:]); T=d['T']; print(f"{s:28s} previas {d['previas']:3d} ({d['tp']}k de {d['tt']}k) cielos {d['cielos']}  antes {T[0]:5d}  cielo al final {T[1]:5d} ({100-100*T[1]/T[0]:4.0f} %)  con la pasada {T[2]:5d} ({100-100*T[2]/T[0]:4.0f} %)  la 1.ª: {d['r'][0][:3]}  raros {len(d['raros'])}",flush=True)
            for x in d['raros']: print('      ',x)
        elif 'rror' in l or 'FALLO' in l: print('   !',l[:300])
    if not ok: print(s,'SIN RESULTADO',o[-300:])
