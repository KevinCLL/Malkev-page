# vh2.py nombre sitio.js cuantos salida.jpg [calidad] : fotos antes/después de los peores de /tmp/hu-<nombre>.txt, en cuatro columnas
import sys,json,subprocess,os
from PIL import Image
n,sitio,k,sal=sys.argv[1],sys.argv[2],int(sys.argv[3]),sys.argv[4]; cal=sys.argv[5] if len(sys.argv)>5 else 'medio'; salta=int(sys.argv[6]) if len(sys.argv)>6 else 0
L=[json.loads(l.split('HUECO ',1)[1]) for l in open(f'/tmp/hu-{n}.txt') if l.startswith('HUECO {')][salta:salta+k]
s="""// pone
window.todas = () => { const a = [], m = window.motor || sitio.motor; m.sitio.raiz.traverse(o => { a.push([o, o.layers.mask]); o.layers.mask = 1; }); return () => { for (const [o, k] of a) o.layers.mask = k; }; }; document.querySelectorAll('.hs').forEach(e => { e.style.display = 'none'; }); window.va = e => { const m = window.motor || sitio.motor; sitio.poner(...e); for (let i = 0; i < 9; i++) m.avanzar(1 / 60, false); return [sitio.estado().zona, sitio.medidas().triangulos]; };"""
for i,h in enumerate(L): s+=f"\n---\n// {i}a\nwindow.quita?.(); window.quita = null; return va({json.dumps(h['en'])});\n---\n// {i}b\nwindow.quita = todas();"
open(f'/tmp/vh-{n}.js','w').write(s)
u="http://localhost:8123/modulos/historia/banco.html?prueba=1&limpio=1&calidad="+cal+"&sitio="+sitio
r=subprocess.run(['node','/tmp/foto2.cjs',u,f'/tmp/f/vh-{n}-%.png','480','270',f'/tmp/vh-{n}.js'],capture_output=True,text=True,env={**os.environ,'NODE_PATH':subprocess.run('npm root -g',shell=True,capture_output=True,text=True).stdout.strip()}); print(r.stdout[-200:])
o=Image.new('RGB',(480*4,270*((len(L)+1)//2)))
for i in range(len(L)):
    for j,c in enumerate('ab'): o.paste(Image.open(f'/tmp/f/vh-{n}-{i}{c}.png').convert('RGB'),((i%2)*960+480*j,270*(i//2)))
o.save(sal,quality=86)
