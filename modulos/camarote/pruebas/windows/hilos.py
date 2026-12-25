# Los Workers de una carga: de quién son, cuándo trabajan, cuándo se cierran y cuánto esperan a la tarjeta al cerrarse:   python3 -I hilos.py <carpeta>/<nombre> …
import gzip,json,sys,re,urllib.parse
for r in sys.argv[1:]:
    S=json.load(open(r+'.sonda.json')); T=None; H={}
    for l in gzip.open(r+'.json.gz','rt',encoding='utf8',errors='replace'):
        if T is None and '"name":"cero"' in l: e=json.loads(l[l.find('{"args"'):l.rfind('}')+1]); T=e['ts']-S['cero']*1000; pid=e['pid']; pag=e['tid']
        if '"thread_name"' in l:
            try: e=json.loads(l[l.find('{"args"'):l.rfind('}')+1]); H[(e['pid'],e['tid'])]=e['args']['name']
            except Exception: pass
    print('\n==',r.split('/')[-1],'módulos %.1f'%(S['h']['loaded'][0]/1000)); W={}; largas=[]
    for l in gzip.open(r+'.json.gz','rt',encoding='utf8',errors='replace'):
        if '"pid":%d,'%pid not in l: continue
        try: e=json.loads(l[l.find('{"args"'):l.rfind('}')+1])
        except Exception: continue
        if not e.get('ts') or e.get('ph')=='M': continue
        t=(e['ts']-T)/1e6; d=e.get('dur',0)/1e6; k=e['tid']
        if k==pag:
            if 'src_func' in l and 'DidTerminateWorkerThread' in l: largas.append((t,d))
            continue
        if H.get((pid,k))!='DedicatedWorker thread': continue
        w=W.setdefault(k,{'url':'','desde':t,'trabajo':0,'fin':0,'cierra':None,'espera':0}); w['desde']=min(w['desde'],t)
        if e['name']=='FunctionCall': w['trabajo']+=d; w['fin']=max(w['fin'],t+d); u=e['args'].get('data',{}).get('url',''); w['url']=w['url'] or urllib.parse.unquote(u)[:90].replace('\n',' ')
        if '"src_func":"Terminate"' in l: w['cierra']=t
        if e['name']=='CommandBufferHelper::Finish': w['espera']+=d; w.setdefault('cuando',t)
    for k,w in sorted(W.items(),key=lambda x:x[1]['desde']): print('  hilo %5d desde %5.2f · trabaja %5.2f s, acaba a los %5.2f · se cierra %s · espera a la tarjeta %5.2f s%s · %s'%(k,w['desde'],w['trabajo'],w['fin'],'%.2f'%w['cierra'] if w['cierra'] else '—',w['espera'],' desde %.2f'%w['cuando'] if 'cuando' in w else '',w['url']))
    print('  la página espera a que se cierren:',' · '.join('%.0f ms a los %.2f'%(d*1000,t) for t,d in sorted(largas)))
