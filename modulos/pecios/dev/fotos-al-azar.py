#!/usr/bin/env python3
# fotos-al-azar.py · Escribe los pasos para sacar fotos desde puntos al azar por donde se puede andar, o flotar, como mira quien pasea. Enseñan lo que no sale en las fotos con el encuadre pensado.
# Uso, desde modulos/pecios: python3 dev/fotos-al-azar.py SEMILLA CUÁNTAS salida.js ['orden que se da antes, como encender unas luces']   y luego, desde modulos/historia: node pruebas/foto.cjs "…/banco.html?prueba=1&limpio=1&calidad=alto&sitio=../pecios/rodeo.js" "/tmp/fotos/%.png" 800 450 salida.js
# La función que busca los puntos es la de dev/reveses.js. No sirve para un sitio sin zonas, como el cometa.
import os, sys
sem,n,sal=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]; luces=sys.argv[4] if len(sys.argv)>4 else ''
s=open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'reveses.js'), encoding='utf8').read()
a=s.index('/** Por dónde se puede andar'); b=s.index('const por = flota ? null')
pis=s[a:b]
z0=s.index("zonaDe = (x, y, z)"); z1=s.index('/** Por dónde se puede andar')
cab="""// prep
const m = window.m = window.motor || sitio.motor, R = m.sitio.R, ch = m.sitio.choques, T = m.THREE, P = new T.Vector3(), Q = new T.Vector3(), t0 = performance.now(); (m.hud.raiz || m.hud.caja || document.querySelector('.hud'))?.style.setProperty('visibility','hidden'); let sem = %d; const az = () => (sem = (sem * 16807) %% 2147483647) / 2147483647; for (let i = 0; i < 9; i++) az();
m.capitan.calma = true; const flota = sitio.estado().modo === 'flotar', %s
%s
%s
const por = flota ? null : pisables(), zs = R.zonas.filter(z => z.caja && (por ? por.get(z.id)?.length > 8 : true)), PO = window.POSES = []; let int = 0;
while (PO.length < %d && int++ < 4000) { const z = zs[PO.length %% zs.length], [a, b] = z.caja, L = i => a[i] + az() * (b[i] - a[i]); let x, y, q; if (flota) { x = L(0); y = L(1) - 1.2; q = L(2); if ([1.65, 1.23].some(h => { P.set(x, y + h, q); return ch.saca(P, .33, Q); })) continue; } else { const u = por.get(z.id); [x, y, q] = u[Math.floor(az() * u.length)]; }
  const yaw = az() * 6.283, pit = (az() - .5) * .8, d = [-Math.sin(yaw) * Math.cos(pit), Math.sin(pit), -Math.cos(yaw) * Math.cos(pit)], r = ch.rayo(x, y + 1.65, q, ...d, 1.3); if (r) continue; if (flota && !ch.rayo(x, y + 1.65, q, ...d, 40) && az() < .6) continue; PO.push([x, y, q, yaw, pit, z.id]); }
window.pon = async k => { const p = PO[k]; if (!p) return 'nada'; for (const n of [30, 2]) { sitio.poner(...p.slice(0, 5)); m.capitan.pitch = p[4]; for (let i = 0; i < n; i++) m.avanzar(1 / 60, false); } sitio.pintar(); return p[5] + ' ' + p.slice(0, 5).map(v => +v.toFixed(2)).join(' '); };
for (let k = 0; k < 40; k++) { m.avanzar(1 / 60, false); if (k %% 10 === 0) await new Promise(r => setTimeout(r, 0)); } return [PO.length, zs.map(z => z.id).join(' ')];
"""%(sem,s[z0:z1].rstrip().rstrip(',;')+';',pis,luces,n)
open(sal,'w',encoding='utf8').write(cab+''.join("---\n// %02d\nreturn await pon(%d);\n"%(k+1,k) for k in range(n)))
