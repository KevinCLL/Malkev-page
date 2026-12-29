# gato-mide.py robot.js salida.js [hasta] · añade a un robot la medida de lo cerca que pasa Sputnik de la cámara cuando se flota
import re,sys
t=open('/tmp/taller/modulos/historia/pruebas/'+sys.argv[1]).read(); hasta=sys.argv[3] if len(sys.argv)>3 else None
pasos=re.split(r'\n---\n',t)
if hasta:
    k=[i for i,p in enumerate(pasos) if re.search(r'^// '+re.escape(hasta)+r'\s*$',p,re.M)][0]; pasos=pasos[:k+1]
gancho='''
{ const M = H.M, sigue = M.avanzar.bind(M), G = window.G = { n: 0, dentro: 0, tapa: 0, medio: 0, min: 9, casos: [], hist: new Array(12).fill(0) }; let en = null; const V = new M.camara.position.constructor(), W = V.clone();
M.avanzar = (dt, p) => { const r = sigue(dt, p); const g = H.C?.gato, c = M.camara; if (!g || !g.visible || M.capitan.modo !== 'flotar') return r; G.n++; c.updateMatrixWorld(); g.raiz.updateMatrixWorld(true); const h = g.cara, d = h.distanceTo(c.position); G.min = Math.min(G.min, d); G.hist[Math.min(11, Math.floor(d / 0.15))]++; W.copy(h).project(c); const delante = V.copy(h).applyMatrix4(c.matrixWorldInverse).z < 0; const ang = Math.asin(Math.min(1, 0.24 / Math.max(d, 0.24))) * 2, alto = c.fov * Math.PI / 180, cubre = ang / alto; const enVista = delante && Math.abs(W.x) < 1.2 && Math.abs(W.y) < 1.2; if (d < 0.32) G.dentro++; if (enVista && cubre > 0.45) G.tapa++; if (enVista && Math.abs(W.x) < 0.25 && Math.abs(W.y) < 0.35 && cubre > 0.18) G.medio++; if (d < 0.32) { if (!en) { en = { t: +(R.t).toFixed(1), d, dura: 0, paso: H.C.enPaso }; G.casos.push(en); } en.dura += dt; en.d = Math.min(en.d, d); } else en = null; return r; }; }
'''
pasos[0]=pasos[0].replace("window.P = () => H.M.sitio.piezas;","window.P = () => H.M.sitio.piezas;"+gancho,1)
if 'const M = H.M, sigue' not in pasos[0]: sys.exit('sin gancho')
pasos.append('// medida\nreturn { seg: +(G.n / 30).toFixed(0), dentro: +(G.dentro / G.n * 100).toFixed(1), tapa: +(G.tapa / G.n * 100).toFixed(1), medio: +(G.medio / G.n * 100).toFixed(1), min: +G.min.toFixed(2), hist: G.hist, casos: G.casos.map(c => [c.t, +c.d.toFixed(2), +c.dura.toFixed(1), c.paso]) };')
open(sys.argv[2],'w').write('\n---\n'.join(pasos))
print(len(pasos),'pasos')
