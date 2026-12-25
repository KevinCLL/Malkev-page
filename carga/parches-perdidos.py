# Qué parches de construir.py dejan de encontrar su texto cuando cambia un módulo. La construcción los salta sin avisar.
#   python3 carga/parches-perdidos.py <construir.py> <piezas de antes> <piezas de ahora>
# Las piezas son una copia de /mnt/project-files/ con la carpeta modulos/ dentro. De cada parche que cambia dice, antes y ahora, (se pone, su resultado está).
import os, sys, importlib.util
from pathlib import Path
sys.dont_write_bytecode=True
fuente,*piezas=sys.argv[1:4]
os.environ['MALKEVNIA_PIEZAS']=piezas[0]
spec=importlib.util.spec_from_file_location('construir',fuente); m=importlib.util.module_from_spec(spec)
try: spec.loader.exec_module(m)
except SystemExit: pass
listas=[(k,v) for k,v in vars(m).items() if isinstance(v,list) and v and isinstance(v[0],tuple) and len(v[0])>=3 and isinstance(v[0][0],str)]
print([ (k,len(v)) for k,v in listas])
def texto(raiz,ruta):
    for p in (Path(raiz)/ruta, Path(raiz)/'modulos'/ruta, Path(raiz)/ruta.replace('modulos/','')):
        if p.is_file(): return p.read_text(encoding='utf-8')
n=0
for k,v in listas:
    estado={}
    for q in v:
        ruta,mal,bien=q[0],q[1],q[2]
        if not isinstance(mal,str) or not isinstance(bien,str): continue
        r=[]
        for i,raiz in enumerate(piezas):
            t=estado.get((i,ruta)) or texto(raiz,ruta)
            if t is None: r.append(None); continue
            va=mal in t and bien not in t
            if va: t=t.replace(mal,bien)
            estado[(i,ruta)]=t; r.append((va, bien in t))
        if r[0]!=r[1]: n+=1; print('DISTINTO',ruta,r,'·',(q[3] if len(q)>3 else '')[:110],'·',mal[:90].replace('\n','⏎'))
print('distintos:',n)
