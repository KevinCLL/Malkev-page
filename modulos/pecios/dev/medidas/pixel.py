# pixel.py : lo que cuesta pintar la vista que más pesa de cada sitio, en el navegador sin tarjeta, a dos tamaños (la diferencia es el precio por punto)
import subprocess,json,os,sys
from concurrent.futures import ThreadPoolExecutor
V=[('telmo','sitios/telmo.js',[13.95,-3.2,58.25,-0.33,0]),('ceniza','sitios/ceniza.js',[0.24,-13.08,-40.13,-2.69,-0.26]),('coro','../ciudades/coro.js',[0,0,-87.58,3.14,0]),('coro-sala','../ciudades/coro.js',[0,0,-82.62,3.14,0]),('cometa','sitios/cometa.js',[15.82,-41.23,-89.95,3.08,-0.51]),('lumen','sitios/lumen.js',[-2.45,13.6,-0.35,-2.36,-0.82]),('gelida','sitios/gelida.js',[0.02,0,-10.13,0,0]),('umbra','sitios/umbra.js',[-3.56,11.49,-29.45,-1.27,-0.87]),('mecedora','../pecios/mecedora.js',[0.41,0.3,2.22,0.19,-0.23]),('reves','sitios/reves.js',[91.23,-92.14,-163.64,0.54,-0.11]),('rodeo','../pecios/rodeo.js',[-3.09,0.63,-8.81,-2.32,-0.02]),('gusano','../pecios/gusano.js',[199.31,0,-3.27,-0.29,-0.23]),('trastero','../pecios/trastero.js',[-1.57,0,-14.5,-3.09,0]),('corona','../ciudades/corona.js',[0.01,0,-108.44,3.14,0]),('corona-calle','../ciudades/corona.js',[-6.3,0,-9,6.036,0.635]),('casa-cocina','sitios/casa.js',[0.81,0,-2.23,-0.96,-0.18]),('casa-fuera','sitios/casa.js',[14.48,-2.86,31.65,0.43,0.18])]
if len(sys.argv)>1: V=[v for v in V if v[0] in sys.argv[1:]]
env={**os.environ,'NODE_PATH':subprocess.run('npm root -g',shell=True,capture_output=True,text=True).stdout.strip()}
def corre(v):
    n,s,e=v; r={}
    for w,h in ((480,270),(960,540)):
        g=f'/tmp/px-{n}-{w}.js'
        open(g,'w').write(f"""// {n}{w}
const m = window.motor || sitio.motor; sitio.poner(...{json.dumps(e)}); for (let i = 0; i < 25; i++) m.avanzar(1 / 60, false); const cv = document.querySelector('canvas'); const c2 = document.createElement('canvas'); c2.width = c2.height = 2; const x = c2.getContext('2d', {{ willReadFrequently: true }}); const t = []; for (let i = 0; i < 9; i++) {{ const a = performance.now(); sitio.pintar(); x.drawImage(cv, 0, 0, 2, 2); x.getImageData(0, 0, 1, 1); t.push(performance.now() - a); }} t.sort((a, b) => a - b); const q = sitio.medidas(); return {{ ms: +t[3].toFixed(1), tri: q.triangulos, dib: q.llamadas, zona: sitio.estado().zona }};""")
        o=subprocess.run(['node','/tmp/foto2.cjs',f'http://localhost:8123/modulos/historia/banco.html?prueba=1&limpio=1&calidad=alto&sitio={s}',f'/tmp/f/px-%.png',str(w),str(h),g],capture_output=True,text=True,env=env).stdout
        l=[x for x in o.split('\n') if x.startswith(f'{n}{w} ')]; r[w]=json.loads(l[0].split(' ',1)[1]) if l else {'ms':0,'tri':0,'dib':0,'zona':o[-200:]}
    a,b=r[480]['ms'],r[960]['ms']; pp=(b-a)/(960*540-480*270)*1e6
    return f"{n:13s} {r[960]['tri']/1000:5.0f}k {r[960]['dib']:4d} dib  480: {a:6.1f} ms  960: {b:6.1f} ms  por millón de puntos {pp:6.0f} ms  fijo {a-pp*480*270/1e6:5.0f} ms  zona {str(r[960]['zona'])[:60]}"
for v in V[:0]: pass
with ThreadPoolExecutor(1) as ex:
    for l in ex.map(corre,V): print(l,flush=True)
