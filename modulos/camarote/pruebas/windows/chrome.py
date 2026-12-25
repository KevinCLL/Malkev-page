# Programas que Chrome compila para sus propios dibujos durante la carga, quién se los pide y cuánto esperan:  python3 -I chrome.py <carpeta>/<nombre> …
import gzip,json,sys,collections
for r in sys.argv[1:]:
    S=json.load(open(r+'.sonda.json')); T=None; H={}; P={}; ev=[]
    for l in gzip.open(r+'.json.gz','rt',encoding='utf8',errors='replace'):
        i=l.find('{"args"')
        if i<0: continue
        try: e=json.loads(l[i:l.rfind('}')+1])
        except Exception: continue
        if e.get('ph')=='M':
            if e['name']=='thread_name': H[(e['pid'],e['tid'])]=e['args']['name']
            if e['name']=='process_name': P[e['pid']]=e['args']['name']
            continue
        if e['name']=='cero' and T is None and 'user_timing' in e['cat']: T=e['ts']-S['cero']*1000
        ev.append(e)
    A=lambda e:(e['ts']-T)/1e6
    g=sorted((e for e in ev if H.get((e['pid'],e['tid']))=='CrGpuMain' and e['ph']=='X'),key=lambda e:(e['ts'],-e.get('dur',0)))
    print(f"\n== {r.split('/')[-1]} · módulos {S['h']['loaded'][0]/1000:.1f} · {len(ev)} sucesos · tareas ≥0,5 s: {' '.join('%.1f:%.1f'%(a/1000,d/1000) for a,d in S['tareas'] if d>=500)} · sin fotogramas ≥0,7 s: {' '.join('%.1f:%.1f'%(a/1000,(b-a)/1000) for a,b in zip(S['latidos'],S['latidos'][1:]) if b-a>=700)}")
    pila=[]; n=0; tot=0
    for e in g:
        while pila and pila[-1]['ts']+pila[-1].get('dur',0)<=e['ts']: pila.pop()
        if e['name']=='shader_compile' and e.get('dur',0)>=0:
            n+=1; tot+=e['dur']/1000
            if e['dur']>=100e3:
                quien=next((x['name'] for x in pila if x['name'] in ('RendererMainThread','RasterWorker','DisplayCompositor','CompositorTileWorker','RenderCompositor') or 'Worker' in x['name'] or 'Thread' in x['name'] and 'Controller' not in x['name']),'?'); hoja=pila[-1]['name'] if pila else ''
                print(f"   {A(e):6.2f}  {e['dur']/1000:7.0f} ms  {quien} · {' › '.join(x['name'] for x in pila[1:] if x['name'] not in ('Scheduler::RunTask','GpuChannel::ExecuteDeferredRequest','CommandBuffer::Flush'))[:200]}")
        pila.append(e)
    print(f"   programas de Chrome: {n}, {tot:.0f} ms · tareas de CrGpuMain ≥0,3 s: {' '.join('%.1f:%.1f'%(A(e),e['dur']/1e6) for e in g if 'RunTask' in e['name'] and 'Scheduler' not in e['name'] and e.get('dur',0)>=300e3)}")
