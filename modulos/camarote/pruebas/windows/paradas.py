# De una carpeta de medidas: cuándo se queda quieta la pantalla en cada carga, y qué acababa entonces.
import json,sys,os,glob
for m in sys.argv[1:]:
  for f in sorted(glob.glob(m+'/*-*-*.json')):
    if f.endswith('tabla.json'): continue
    j=json.load(open(f))
    if 'latidos' not in j: continue
    lat=j['latidos']; A={a['fase'].strip():a for a in j['arranque']}; fin=lambda k:(A[k]['desde']+A[k]['ms'])/1000 if k in A else 0
    g=[(a/1000,b/1000) for a,b in zip(lat,lat[1:]) if b-a>=700 and b/1000<fin('módulos')+6]
    print(os.path.basename(m)[9:],os.path.basename(f)[:-5].ljust(12),'capa %.1f · 1er sombr %.1f · módulos %.1f-%.1f · máq %.1f · cam %.1f · cuerpo %.1f |'%(A['capa pedida']['desde']/1000,min(j['enlaces'])/1000,A['módulos']['desde']/1000,fin('módulos'),fin('sala-maquinas'),fin('camarote'),fin('cuerpo-fps')),' '.join('%.1f-%.1f'%x for x in g),'| tareas',' '.join('%.1f:%.1f'%(x[0]/1000,x[1]/1000) for x in j['tareas'] if x[1]>=600))
