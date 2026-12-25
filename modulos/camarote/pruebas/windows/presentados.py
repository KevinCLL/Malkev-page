# Cuánto rato pasa sin que salga una imagen nueva por pantalla durante la carga, y cuánto sin que la página tenga un fotograma:  python3 -I presentados.py <carpeta>/<nombre> …
import gzip,json,sys
for r in sys.argv[1:]:
    S=json.load(open(r+'.sonda.json')); T=None; sw=[]
    for l in gzip.open(r+'.json.gz','rt',encoding='utf8',errors='replace'):
        i=l.find('{"args"')
        if i<0: continue
        if T is None and '"name":"cero"' in l:
            e=json.loads(l[i:l.rfind('}')+1])
            if 'user_timing' in e['cat']: T=e['ts']-S['cero']*1000
            continue
        if '"name":"Display::FrameDisplayed"' in l:
            j=l.find('"ts":')+5; k=j
            while l[k].isdigit(): k+=1
            sw.append(int(l[j:k]))
    fin=S['h']['loaded'][0]/1000; sw=sorted((t-T)/1e6 for t in sw); a=[t for t in sw if 1.5<=t<=fin]; L=[t/1000 for t in S['latidos'] if 1.5<=t/1000<=fin]
    h=lambda v:sorted(((round(y-x,2),round(x,1)) for x,y in zip(v,v[1:])),reverse=True)[:4]
    print(f"{r.split('/')[-2][-2:]} {r.split('/')[-1]:8} montadas {fin:5.1f} · imágenes {len(a):4} ({len(a)/(fin-1.5):4.1f}/s) · las peores esperas entre dos: {h(a)} · fotogramas de la página {len(L)}: {h(L)}")
