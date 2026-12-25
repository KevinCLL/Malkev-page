# Ficheros que se piden con la carga ya en marcha y lo que tardan en llegar:  python3 -I tardios.py <desde s> <carpeta>/<nombre> …
import gzip,json,sys
D=float(sys.argv[1])
for r in sys.argv[2:]:
    S=json.load(open(r+'.sonda.json')); T=None; P={}; F=[]
    for l in gzip.open(r+'.json.gz','rt',encoding='utf8',errors='replace'):
        i=l.find('{"args"')
        if i<0: continue
        if T is None and '"name":"cero"' in l: e=json.loads(l[i:l.rfind('}')+1]); T=e['ts']-S['cero']*1000; continue
        if '"name":"ResourceSendRequest"' in l or '"name":"ResourceReceiveResponse"' in l or '"name":"ResourceFinish"' in l:
            try: e=json.loads(l[i:l.rfind('}')+1])
            except Exception: continue
            d=e['args']['data']; k=d['requestId']; t=e['ts']
            if e['name']=='ResourceSendRequest': P[k]=[t,d['url'],None]
            elif k in P and e['name']=='ResourceReceiveResponse': P[k][2]=t
            elif k in P: F.append((P[k][0],t,P[k][1],P[k][2]))
    print('==',r.split('/')[-2][-1],r.split('/')[-1],'módulos %.1f'%(S['h']['loaded'][0]/1000))
    for a,b,u,m in sorted(F):
        ta,tb=(a-T)/1e6,(b-T)/1e6
        if ta>=D and tb-ta>=.3 and ta<S['h']['loaded'][0]/1000: print('  pedido a los %5.2f · tarda %5.2f s%s · %s'%(ta,tb-ta,'' if m is None else ' (respuesta a los %.2f)'%((m-a)/1e6),u.split('/',3)[-1][:110]))
