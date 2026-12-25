# Lo que habría enseñado la barra en cargas ya medidas, con la cuenta de antes y con la nueva
import json,glob,sys,statistics as st
def pts(a, nueva, core=.15, mod=.55, prep=.3):
    F={}; 
    for q in a: F.setdefault(q['fase'],q)
    mods=[q for q in a if q['fase'].startswith('  ')]; N=len(mods); T=next(q['desde'] for q in a if q['fase']=='lista'); ini=F['capa pedida']['desde']
    ev=[(ini,'capa',0)]+[(q['desde'],'abre',0) for q in mods]+[(q['desde']+q['ms'],'cierra',0) for q in mods]
    c0,c1=F['sombreadores']['desde'],F['sombreadores']['desde']+F['sombreadores']['ms']
    for i in range(1,11): ev.append((c0+(c1-c0)*i/10,'prep',.7*i/10))
    x0,x1=F['texturas']['desde'],F['texturas']['desde']+F['texturas']['ms']
    for i in range(1,6): ev.append((x0+(x1-x0)*i/5,'prep',.7+.15*i/5))
    if 'salas' in F:
        s0,s1=F['salas']['desde'],F['salas']['desde']+F['salas']['ms']
        for i in range(1,11): ev.append((s0+(s1-s0)*i/10,'prep',.85+.12*i/10))
    ev.append((T,'prep',1)); ev.sort(key=lambda e:e[0]); ab=ce=0; l=0; out=[]; lleno=0
    for t,k,v in ev:
        if k=='abre': ab+=1
        if k=='cierra': ce+=1
        if k=='prep': l=v
        f=.5*(12+ce)/(12+ab)+.5*l if not nueva else core+mod*ce/N+prep*l
        if nueva: lleno=f=max(lleno,f)
        out.append((t,f))
    return out,T
def desvio(out,T):
    s=0; n=0; i=0; f=0
    for k in range(200):
        t=T*k/200
        while i<len(out) and out[i][0]<=t: f=out[i][1]; i+=1
        s+=abs(f-k/200); n+=1
    return 100*s/n
for patron,nom in ((sys.argv[1]+'/camarote-final-*/pronto-espera-*-1.json','Windows, primera visita'),(sys.argv[1]+'/camarote-final-*/pronto-espera-*-2.json','Windows, segunda')):
    A=[json.load(open(f))['arranque'] for f in glob.glob(patron)]
    print(nom,len(A),'cargas · antes',round(st.mean(desvio(*pts(a,False)) for a in A)),'· ahora',round(st.mean(desvio(*pts(a,True)) for a in A)), {f'{c}/{m}/{p}':round(st.mean(desvio(*pts(a,True,c,m,p)) for a in A)) for c,m,p in ((.1,.5,.4),(.1,.45,.45),(.1,.55,.35),(.15,.55,.3))})
# El PC de Malkev, con la 1.9 (carga-1.9-en-el-pc-de-malkev.md)
PC={'primera':"capa pedida 0.2 · nave creada 0.6 · iluminacion 1.3+1.05 · módulos 1.3+5.50 · libreria-3d 2.3+0.62 · intro 2.3+1.53 · sistemas-estelares 2.3+1.82 · fenomenos 2.3+1.83 · superficies 2.3+1.83 · civilizaciones 2.3+2.83 · mundos-exoticos 2.3+2.84 · paseo-espacial 2.3+3.07 · sala-maquinas 2.3+4.34 · camarote 2.3+4.45 · logros 2.3+1.79 · orbitas 2.3+2.54 · recreativas 2.3+2.75 · tripulacion 2.3+2.83 · cuerpo-fps 2.3+3.99 · sombreadores 7.2+1.40 · obra 7.2+0.15 · luz 7.2+0.27 · geometría 7.4+0.12 · texturas 8.6+0.01 · salas 8.6+1.17 · lista 9.8 · a bordo 9.9",
'segunda':"capa pedida 0.1 · nave creada 0.3 · iluminacion 0.9+0.77 · módulos 0.9+3.41 · intro 1.7+0.33 · sistemas-estelares 1.7+0.76 · fenomenos 1.7+0.78 · superficies 1.7+0.79 · civilizaciones 1.7+1.63 · mundos-exoticos 1.7+1.64 · paseo-espacial 1.7+1.78 · libreria-3d 1.7+0.15 · logros 1.7+0.74 · orbitas 1.7+1.38 · recreativas 1.7+1.55 · tripulacion 1.7+1.62 · cuerpo-fps 1.7+2.28 · sala-maquinas 1.7+2.52 · camarote 1.7+2.64 · sombreadores 4.3+0.94 · obra 4.3+0.33 · luz 4.3+0.41 · geometría 4.6+0.10 · texturas 5.3+0.02 · salas 5.3+0.50 · lista 5.8 · a bordo 5.8"}
SUELTAS={'capa pedida','nave creada','módulos','sombreadores','obra','luz','geometría','texturas','salas','lista','a bordo'}
for k,s in PC.items():
    a=[]
    for q in s.split(' · '):
        n,v=q.rsplit(' ',1); d,_,m=v.partition('+'); a.append({'fase':n if n in SUELTAS else '  '+n,'desde':float(d)*1000,'ms':float(m or 0)*1000})
    va=pts(a,False); vn=pts(a,True); T=va[1]
    en=lambda o,t: next((f for x,f in reversed(o) if x<=t),0)
    print('PC de Malkev,',k,'visita · antes',round(desvio(*va)),'· ahora',round(desvio(*vn)),'· cada segundo, antes',[round(100*en(va[0],s*1000)) for s in range(1,int(T/1000)+1)],'ahora',[round(100*en(vn[0],s*1000)) for s in range(1,int(T/1000)+1)], {f'{c}/{m}/{p}':round(desvio(*pts(a,True,c,m,p))) for c,m,p in ((.1,.5,.4),(.1,.45,.45),(.1,.55,.35),(.15,.55,.3))})
