# Todo lo que hace la página en un rato de una traza:   python3 -I rato.py <carpeta>/<nombre> <desde s> <hasta s> [ms mínimos]
import gzip,json,sys
r,a,z=sys.argv[1],float(sys.argv[2]),float(sys.argv[3]); minimo=float(sys.argv[4]) if len(sys.argv)>4 else 0
S=json.load(open(r+'.sonda.json')); T=None; pag=None; ev=[]; guarda=[]
for l in gzip.open(r+'.json.gz','rt',encoding='utf8',errors='replace'):
    if T is None:
        if '"name":"cero"' in l:
            e=json.loads(l[l.find('{"args"'):l.rfind('}')+1]); T=e['ts']-S['cero']*1000; pag='"pid":%d,'%e['pid']; tid='"tid":%d,'%e['tid']; hilo=(e['pid'],e['tid'])
        continue
for l in gzip.open(r+'.json.gz','rt',encoding='utf8',errors='replace'):
    if pag not in l or tid not in l: continue
    try: e=json.loads(l[l.find('{"args"'):l.rfind('}')+1])
    except Exception: continue
    if e.get('ts') and a<=(e['ts']-T)/1e6<=z: ev.append(e)
ev.sort(key=lambda e:(e['ts'],-e.get('dur',0))); pila=[]
for e in ev:
    while pila and pila[-1]<=e['ts']: pila.pop()
    h=len(pila)
    if e['ph']=='X': pila.append(e['ts']+e.get('dur',0))
    d=e.get('dur',0)/1000
    if d>=minimo: x=json.dumps(e.get('args',{}),ensure_ascii=False); print('%9.4f %s %6.2f %s%s %s'%((e['ts']-T)/1e6,e['ph'],d,'  '*min(h,12),e['name'],x[:210] if len(x)>2 else ''))
