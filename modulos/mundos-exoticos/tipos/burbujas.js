// Mundo de burbujas · equipo D (rarezas cósmicas)
// Un núcleo líquido rodeado de cientos de esferas de líquido que orbitan y se mecen (InstancedMesh animado en
// vértice). Cada gota refleja de verdad el planeta (intersección rayo-esfera), deja ver una imagen invertida,
// cáusticas internas y un punto focal; las gotas grandes proyectan manchas de luz enfocada sobre el océano.
// Subvariantes: Agua, Jabón (iridiscente), Mercurio (espejo) y Miel (ámbar translúcido).
// Estructura: nube esférica, anillo de gotas o corriente helicoidal.
export default {
  id: 'burbujas',
  nombre: 'Mundo de burbujas',
  familia: 'cosmico',
  zonas: ['habitable', 'exterior'],
  peso: 7,
  descripcionCorta: 'Un océano con su propia corte de gotas gigantes que flotan y orbitan a su alrededor.',
  epitetos: ['de las Gotas', 'Burbujeante', 'Flotante', 'Espumoso', 'de Rocío', 'Ingrávido', 'Saltarín', 'de Agua Alta'],
  radioKm: [3000, 9000],
  lunas: [0, 3],
  lunaPesos: { oceano: 4, helada: 3, cristal: 2, rocosa: 1 },
  civilizacion: [38, 14, 16, 16, 10, 6],

  spec(rng, base) {
    const col = base.col;
    const variante = rng.weighted([['agua', 4], ['jabon', 3], ['mercurio', 2], ['miel', 2]]);
    const NOMBRE = { agua: 'Agua', jabon: 'Jabón', mercurio: 'Mercurio', miel: 'Miel' };
    const civW = [38, 14, 16, 16, 10, 6];
    const civNivel = rng.weighted(civW.map((w, i) => [i, w]));
    const estructura = rng.weighted([['nube', 4], ['anillo', 3], ['corriente', 2]]);

    let deep, shallow, foam, tint, sky, glow, liquido;
    if (variante === 'agua') {
      const h = rng.weighted([[0.58, 3], [0.53, 2], [0.62, 2], [0.72, 1.5], [0.47, 1]]);
      deep = col(h + 0.02, 0.85, 0.08); shallow = col(h - 0.04, 0.75, 0.32); foam = col(h - 0.05, 0.3, 0.9);
      tint = col(h - 0.03, 0.7, 0.55); sky = col(h, 0.6, 0.6); glow = col(h - 0.06, 0.9, 0.55); liquido = 'agua';
    } else if (variante === 'jabon') {
      const h = rng.pick([0.78, 0.83, 0.88, 0.55, 0.92]);
      deep = col(h, 0.45, 0.2); shallow = col(h + 0.04, 0.4, 0.45); foam = col(h, 0.2, 0.93);
      tint = col(h, 0.3, 0.8); sky = col(h, 0.5, 0.7); glow = col(h + 0.05, 0.7, 0.6); liquido = 'agua jabonosa';
    } else if (variante === 'mercurio') {
      const m = rng.pick([[0.62, 0.06], [0.1, 0.45], [0.58, 0.18], [0.95, 0.22], [0.75, 0.15]]);
      deep = col(m[0], m[1], 0.16); shallow = col(m[0], m[1], 0.5); foam = col(m[0], m[1] * 0.5, 0.85);
      tint = col(m[0], m[1], 0.75); sky = col(m[0] + 0.05, m[1] * 0.6 + 0.1, 0.55); glow = col(0.58, 0.6, 0.6); liquido = 'mercurio';
    } else {
      const h = rng.pick([0.065, 0.075, 0.05, 0.085]);
      deep = col(h - 0.02, 0.95, 0.1); shallow = col(h + 0.01, 0.95, 0.3); foam = col(h + 0.03, 0.85, 0.62);
      tint = col(h, 0.95, 0.38); sky = col(h + 0.02, 0.7, 0.6); glow = col(h, 0.95, 0.5); liquido = 'miel';
    }
    const ncount = rng.int(8, 30) * 1000;
    const big = rng.range(120, 900);
    const visual = {
      variante, estructura,
      deep, shallow, foam, tint, sky, glow,
      ringN: rng.dir(), shellIn: 1.1, shellOut: estructura === 'anillo' ? 1.5 : 1.42,
      spread: estructura === 'anillo' ? rng.range(0.03, 0.08) : 0,
      helix: rng.range(2, 4) * rng.sign(),
      speed: rng.range(0.05, 0.11) * rng.sign(),
      wave: rng.range(6, 11),
      islands: variante === 'agua' ? rng.range(0.0, 0.08) : 0,
      seedOff: [rng.range(-30, 30), rng.range(-30, 30), rng.range(-30, 30)],
      bseed: rng.int(1, 1e6),
      atmo: { color: sky, strength: variante === 'mercurio' ? 0.35 : 0.55, shell: 1.07 },
      rings: false,
      extent: 1.5,
      spin: rng.range(0.03, 0.07),
      civColor: col(rng.pick([0.12, 0.14, 0.5, 0.95]), 0.85, 0.68),
    };

    const ATM = {
      agua: ['húmeda y salada, con olor a tormenta lejana', 'de vapor de agua y nitrógeno', 'limpia, con arcoíris a cualquier hora'],
      jabon: ['perfumada, con trazas de lavanda y glicerina', 'de vapor jabonoso que hace cosquillas', 'húmeda y resbaladiza'],
      mercurio: ['fina y metálica; desaconsejada para respirar', 'de vapores de mercurio y argón', 'casi inexistente, con brillos de plata'],
      miel: ['densa y dulce, con olor a flores de tilo', 'de vapor de néctar y polen', 'cálida y pegajosa'],
    };
    const meta = {
      temperatura: Math.round(variante === 'mercurio' ? rng.range(-20, 140) : variante === 'miel' ? rng.range(22, 44) : rng.range(6, 32)),
      gravedad: +rng.range(0.25, 0.6).toFixed(2),
      duracionDia: +rng.range(10, 48).toFixed(1),
      habitabilidad: variante === 'agua' ? rng.int(55, 82) : variante === 'jabon' ? rng.int(30, 55) : variante === 'miel' ? rng.int(25, 50) : rng.int(1, 8),
      radioKm: Math.round(rng.range(3000, 9000)),
      atmosfera: rng.pick(ATM[variante]),
      civilizacion: civNivel,
      descripcion: [
        'Alrededor de {nombre} orbitan miles de esferas de líquido, algunas tan grandes como lagos y otras del tamaño de una casa; cuando el sol las atraviesa, el océano de abajo se llena de puntitos de luz.',
        'La gravedad aquí es tan amable que el líquido no termina de decidirse entre caer y flotar. Casi siempre gana flotar.',
        'Cada gota es un pequeño mundo: tiene sus corrientes, su arcoíris privado y, a veces, un pez muy sorprendido.',
        'Desde órbita parece un planeta rodeado de pompas, como si alguien soplara un pompero gigante desde {lugar}.',
        'Las gotas chocan muy despacio, se funden en una sola y vuelven a separarse, como en un baile que nadie ha ensayado.',
        'El océano tiene mareas en todas direcciones; los marineros han renunciado a los mapas y se guían por el sonido del agua.',
        'Algunas gotas llevan dentro tormentas diminutas. Los meteorólogos de la nave las llaman «tazas de té con temperamento».',
      ],
      lugares: ['la Fosa del Rocío', 'el Archipiélago Flotante', 'la Gran Gota Madre', 'el Mar de los Reflejos', 'la Corriente Ingrávida', 'el Arrecife de Espuma', 'la Bahía Saltarina'],
      leyendas: [
        'Dicen que dentro de la Gran Gota Madre hay un barco que flota boca abajo, con la tripulación jugando a las cartas en el techo.',
        'Una vez por siglo todas las gotas se alinean y el océano entero refleja una sola estrella. Ese día, nadie habla.',
        'Los niños de las islas aprenden a nadar entre gotas antes que a caminar; los adultos aún no han aprendido a secarse.',
        'En {lugar} hay una gota que no refleja nada. Quien se asoma jura que ve la nave desde fuera.',
        'Se cuenta que un pez saltó tan alto en {lugar} que se quedó a vivir en una gota y hoy reina sobre un país del tamaño de una piscina.',
      ],
      civFrases: [
        'Sus ciudades flotan dentro de las gotas más grandes, como farolillos en un estanque; de noche brillan desde la órbita.',
        'Viajan de gota en gota en burbujas de jabón reforzado. Los atascos son espectaculares y muy silenciosos.',
        'En {lugar} hay balsas-ciudad que siguen las mareas desde hace siglos; su capital cambia de sitio cada martes.',
        'Han construido observatorios dentro de las gotas para mirar las estrellas a través del líquido: dicen que así parpadean con más cariño.',
      ],
      civDescripcion: [
        'Solo peces, y no parecen interesados en hablar.',
        'Restos de balsas y faros a la deriva dentro de algunas gotas.',
        'Aldeas sobre balsas que se pasan las noticias de gota en gota.',
        'Ciudades-farolillo dentro de las gotas más grandes.',
        'Tráfico constante de burbujas-taxi entre gotas y órbita.',
        'Han domesticado las gotas: las mueven como piezas de un tablero.',
      ],
      extras: {
        Variante: NOMBRE[variante],
        'Gotas en órbita': `≈ ${String(ncount).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`,
        'Gota más grande': `${Math.round(big)} km`,
        Disposición: { nube: 'nube esférica', anillo: 'anillo de gotas', corriente: 'corriente en espiral' }[estructura],
      },
    };

    const estructuras = variante === 'miel' ? ['torres de cera', 'cúpulas de panal'] : ['torres-farol en balsas', 'cúpulas flotantes'];
    meta.superficie = {
      caminable: true,
      plataforma: null,
      suelo: { agua: 'arena clara', jabon: 'arena con espuma', mercurio: 'roca pulida', miel: 'cera de panal' }[variante],
      paleta: [deep, shallow, foam, variante === 'miel' ? col(0.12, 0.7, 0.75) : col(0.1, 0.25, 0.75)],
      rugosidad: variante === 'mercurio' ? 0.15 : 0.3,
      relieve: 0.2,
      biomas: variante === 'miel' ? ['islas de panal', 'mar de miel', 'orillas pegajosas'] : variante === 'mercurio' ? ['islotes de roca', 'mar de espejo'] : ['archipiélago', 'playas de espuma', 'lagunas bajo gotas gigantes'],
      liquido: { tipo: liquido, color: variante === 'mercurio' ? shallow : deep, nivel: 0.72 },
      cielo: { dia: sky, horizonte: foam, noche: col(0.7, 0.4, 0.05), estrellasDeDia: false },
      niebla: { color: foam, densidad: 0.3 },
      luzAmbiente: shallow,
      emisivo: variante === 'agua' ? { color: glow, intensidad: 0.35 } : null,
      flora: variante === 'mercurio' ? [] : variante === 'miel' ? ['flores de tilo', 'juncos de cera'] : ['coral de agua dulce', 'juncos', 'manglar flotante'],
      rocas: ['rocas pulidas por el agua', 'arcos de espuma'].concat(civNivel >= 2 ? estructuras : []),
      particulas: ['burbujas', 'gotas de lluvia hacia arriba'],
      clima: ['brisa marina', 'lluvia ingrávida'],
      sonido: ['gotas que chocan', 'oleaje lento'],
      fauna: variante === 'mercurio' ? ['ninguna'] : variante === 'miel' ? ['bandadas de abejas de cristal', 'voladores de néctar'] : ['peces voladores', 'medusas de burbuja', 'marinos'],
      vida: variante === 'mercurio' ? 0.03 : +rng.range(0.3, 0.6).toFixed(2),
      civEstructuras: estructuras,
    };
    return { meta, visual };
  },

  build(v, ctx) {
    const { THREE } = ctx;
    const nivel = ctx.detail.nivel;
    const seg = ctx.detail.seg;
    const rng = ctx.rng;
    const root = new THREE.Group();
    const C = (hex) => new THREE.Color(hex);
    const VAR = { agua: 0, jabon: 1, mercurio: 2, miel: 3 }[v.variante];
    const uSeed = { value: new THREE.Vector3(...v.seedOff) };

    // ---------- Gotas: distribución determinista ----------
    const NB = nivel === 'alta' ? 260 : nivel === 'media' ? 150 : 60;
    const NBIG = 6;
    const ringN = new THREE.Vector3(...v.ringN).normalize();
    const rp = new THREE.Vector3(0, 1, 0).cross(ringN);
    if (rp.lengthSq() < 1e-4) rp.set(1, 0, 0); else rp.normalize();
    const rq = ringN.clone().cross(rp);
    const drops = [];
    for (let i = 0; i < NB; i++) {
      const giant = i < 3;
      const r = giant ? rng.range(0.11, 0.16) : 0.014 + 0.085 * Math.pow(rng(), 3.2);
      let pos, axis;
      const R = rng.range(v.shellIn + r, v.shellOut - r * 0.5);
      if (v.estructura === 'anillo') {
        const a = rng.range(0, Math.PI * 2), h = (rng() - 0.5) * 2 * v.spread * (1 + (R - 1.1) * 2);
        pos = rp.clone().multiplyScalar(Math.cos(a)).addScaledVector(rq, Math.sin(a)).addScaledVector(ringN, h).normalize().multiplyScalar(R);
        axis = ringN.clone().add(new THREE.Vector3(...rng.dir()).multiplyScalar(0.08)).normalize();
      } else if (v.estructura === 'corriente') {
        const s = rng.range(0, Math.PI * 2);
        const lat = Math.sin(s * v.helix * 0.5) * 0.8 + rng.range(-0.15, 0.15);
        pos = rp.clone().multiplyScalar(Math.cos(s) * Math.cos(lat)).addScaledVector(rq, Math.sin(s) * Math.cos(lat)).addScaledVector(ringN, Math.sin(lat)).normalize().multiplyScalar(R);
        axis = ringN.clone().add(new THREE.Vector3(...rng.dir()).multiplyScalar(0.25)).normalize();
      } else {
        pos = new THREE.Vector3(...rng.dir()).multiplyScalar(R);
        axis = new THREE.Vector3(...rng.dir()).cross(pos).normalize();
      }
      const speed = v.speed * Math.pow(1.12 / R, 1.5) * rng.range(0.8, 1.2) * (v.estructura === 'nube' && rng() < 0.3 ? -1 : 1);
      drops.push({ pos, axis, speed, r, ph: rng.range(0, Math.PI * 2), wob: rng.range(0.3, 1), city: giant || rng() < 0.12 ? 1 : 0 });
    }
    drops.sort((a, b) => b.r - a.r);

    // posición animada (idéntica a la del vertex shader) para las gotas grandes
    const tmpV = new THREE.Vector3();
    const dropPos = (d, t, out) => {
      out.copy(d.pos).applyAxisAngle(d.axis, t * d.speed);
      const len = out.length();
      return out.multiplyScalar((len + Math.sin(t * 0.5 + d.ph) * 0.012) / len);
    };

    // ---------- Núcleo líquido ----------
    const VERT = /* glsl */`
      uniform vec3 uLightDir;
      varying vec3 vObj;varying vec3 vLobj;varying vec3 vCobj;
      void main(){
        vObj=position;
        mat3 R=mat3(modelMatrix);
        vLobj=normalize(vec3(dot(R[0],uLightDir),dot(R[1],uLightDir),dot(R[2],uLightDir)));
        vec3 d=cameraPosition-modelMatrix[3].xyz;
        vCobj=vec3(dot(R[0],d),dot(R[1],d),dot(R[2],d))/dot(R[0],R[0]);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }`;
    const CORE_FRAG = /* glsl */`
      uniform vec3 uLightColor;uniform float uTime;uniform vec3 uSeed;uniform float uVar;
      uniform vec3 uDeep;uniform vec3 uShallow;uniform vec3 uFoam;uniform vec3 uSky;uniform vec3 uGlow;uniform vec3 uTint;
      uniform float uWave;uniform float uIslands;uniform float uCiv;uniform vec3 uCivColor;
      uniform vec4 uBig[${NBIG}];
      varying vec3 vObj;varying vec3 vLobj;varying vec3 vCobj;
      ${ctx.NOISE_GLSL}
      ${ctx.CITY_GLSL}
      vec3 film(float c,float d){
        vec3 ph=2.0*3.14159*(2.0*1.33*d*c)/vec3(650.0,520.0,440.0);
        return 0.5+0.5*cos(ph+3.14159);
      }
      void main(){
        vec3 n=normalize(vObj);
        vec3 L=normalize(vLobj);
        vec3 V=normalize(vCobj-vObj);
        // olas: normal perturbada
        vec3 t1=normalize(cross(n,abs(n.y)<0.99?vec3(0.0,1.0,0.0):vec3(1.0,0.0,0.0)));
        vec3 t2=cross(n,t1);
        float e=0.01,wt=uTime*0.25;
        float amp=uVar>2.5?0.25:uVar>1.5?0.55:1.0;
        // Todos los ruidos en un solo bucle. j: 0 a 5, las olas en tres puntos (dos capas cada uno); 6, profundidad; 7, remolinos; 8, líneas de espuma; 9, espuma del jabón;
        // 10, dónde hay espuma en el agua; 11 a 13, plancton (solo agua); 14, el cielo que refleja el mercurio, que necesita la normal ya hecha
        vec3 wv=vec3(0.0),N=n,plk=vec3(0.0),R=n;float depth=0.0,swirl=0.0,rf=0.0,rj=0.0,rd=0.0,rn=0.0;
        for(int j=uMxCero;j<15;j++){
          if(j>10&&j<14&&uVar>0.5)continue;if(j==14&&!(uVar>1.5&&uVar<2.5))break;
          vec3 a;int o=1;
          if(j<6){vec3 q=(j<2?n:normalize(n+(j<4?t1:t2)*e))*uWave;a=(j&1)==0?q+vec3(wt,0.0,-wt):q*2.3+vec3(-wt*1.3,wt,0.0);}
          else if(j==6){a=n*2.2+uSeed;o=4;}
          else if(j==7)a=n*3.0+uSeed.zxy+vec3(0.0,uTime*0.01,0.0);
          else if(j==8)a=n*7.0+uSeed+vec3(uTime*0.02,0.0,0.0);
          else if(j==9)a=n*2.4+uSeed.zxy+vec3(uTime*0.01,0.0,0.0);
          else if(j==10)a=n*2.0+uSeed.yzx;
          else if(j==11)a=n*3.5+uSeed.yzx+vec3(0.0,uTime*0.01,0.0);
          else if(j==12)a=n*1.6+uSeed;
          else if(j==13)a=n*30.0+uSeed;
          else{a=R*2.2+uSeed*0.1;o=3;}
          float r=fbm(a,o);
          if(j<6){r*=(j&1)==0?0.6:0.4;if(j<2)wv.x+=r;else if(j<4)wv.y+=r;else wv.z+=r;if(j==5){N=normalize(n-(t1*(wv.y-wv.x)+t2*(wv.z-wv.x))*amp*0.22);R=reflect(-V,N);}}
          else if(j==6)depth=r*0.5+0.5;else if(j==7)swirl=r;else if(j==8)rf=r;else if(j==9)rj=r;else if(j==10)rd=r;else if(j==11)plk.x=r;else if(j==12)plk.y=r;else if(j==13)plk.z=r;else rn=r;
        }
        vec3 water=mix(uDeep,uShallow,smoothstep(0.35,0.85,depth+swirl*0.12));
        float isl=smoothstep(0.86-uIslands,0.9-uIslands,depth)*step(0.001,uIslands);
        // espuma (jabón: remolinos de espuma; agua: líneas de espuma en corrientes)
        float fl=1.0-abs(rf);
        float suds=smoothstep(0.1,0.6,rj);
        float foam=uVar>0.5&&uVar<1.5?smoothstep(0.8,0.97,fl)*suds*0.8+smoothstep(0.55,0.9,swirl)*0.35*suds:smoothstep(0.96,0.995,fl)*smoothstep(0.45,0.75,rd)*0.3;
        if(uVar>2.5){ // miel: pliegues lentos
          float fold=sin(dot(n,vec3(0.3,1.0,0.2))*9.0+swirl*3.0+uTime*0.05);
          water=mix(uDeep,uShallow,0.45+0.35*fold+0.2*depth);foam=0.0;
        }
        vec3 albedo=mix(water,uFoam,foam);
        albedo=mix(albedo,mix(vec3(0.85,0.78,0.6),vec3(0.25,0.45,0.2),smoothstep(0.92-uIslands,0.97-uIslands,depth)),isl);
        float NL=dot(N,L);float nl0=dot(n,L);
        float diff=max(NL,0.0);
        vec3 H=normalize(L+V);
        float NH=max(dot(N,H),0.0);
        float ndv=max(dot(N,V),0.0);
        float F0=uVar>1.5&&uVar<2.5?0.75:0.02;
        float fres=F0+(1.0-F0)*pow(max(1.0-ndv,0.0),5.0);
        // cielo reflejado (gradiente) y sol
        float up=dot(R,n);
        vec3 env=mix(uSky*0.25,uSky,smoothstep(-0.2,0.6,up))*smoothstep(-0.3,0.4,nl0);
        if(uVar>1.5&&uVar<2.5){env=uSky*(0.03+0.5*pow(max(rn*0.5+0.5,0.0),3.0))+vec3(step(0.985,hash13(floor(R*90.0)))*0.6)+uSky*0.35*smoothstep(-0.2,0.6,nl0)*pow(max(1.0-ndv,0.0),1.5);}
        float spec=pow(max(NH,0.0),uVar>1.5&&uVar<2.5?400.0:220.0)*4.0+pow(max(NH,0.0),40.0)*0.25;
        vec3 col;
        if(uVar>1.5&&uVar<2.5){ // mercurio: espejo
          col=albedo*diff*0.12*uLightColor+env*fres*uTint*1.5+uLightColor*spec*step(0.0,NL)*1.6;
          float rip=sin(length(n.xz-vec2(0.3,-0.2))*80.0-uTime*0.8)*0.5+0.5;
          col+=uTint*uLightColor*pow(max(NH,0.0),30.0)*rip*0.25;
        }else{
          col=albedo*(diff*0.85+0.04)*uLightColor+env*fres*0.8*(1.0-isl)+uLightColor*spec*step(0.0,NL)*(1.0-isl)*(uVar>2.5?0.6:1.0);
          if(uVar>0.5&&uVar<1.5){col+=film(ndv,350.0+250.0*swirl)*uLightColor*pow(max(NH,0.0),12.0)*0.35*(1.0-foam);}
          if(uVar>2.5){col+=uTint*uLightColor*smoothstep(-0.25,0.05,nl0)*smoothstep(0.35,0.0,nl0)*0.35;}
        }
        // cáusticas de las gotas grandes: luz enfocada en el centro y sombra suave alrededor
        float lens=0.0;float shade=1.0;
        for(int i=uMxCero;i<${NBIG};i++){
          vec4 b=uBig[i];
          vec3 D=b.xyz-n;
          float al=dot(D,L);
          if(al>0.0){
            float perp=length(D-L*al);
            float r=b.w;
            lens+=exp(-pow(abs(perp/(r*0.28)),2.0))*1.6;
            shade*=1.0-0.35*smoothstep(r*0.25,r*0.8,perp)*(1.0-smoothstep(r*0.85,r*1.05,perp));
          }
        }
        float sunlit=smoothstep(-0.05,0.2,nl0);
        col*=mix(1.0,shade,sunlit);
        col+=(uVar>1.5&&uVar<2.5?vec3(1.0):mix(uTint,vec3(1.0),0.5))*lens*sunlit*uLightColor*0.6;
        // cáusticas animadas en aguas someras
        if(uVar<1.5){
          vec3 vc=voronoi(n*26.0+vec3(uTime*0.05,0.0,uTime*0.04));
          float cau=pow(smoothstep(0.25,0.0,vc.y-vc.x),3.0)*smoothstep(0.72,0.95,depth);
          col+=uFoam*cau*0.14*diff*uLightColor;
        }
        // noche: plancton luminoso (agua), espuma tenue (jabón), ciudades-balsa
        float night=1.0-smoothstep(-0.12,0.12,nl0);
        if(uVar<0.5){float cur=1.0-abs(plk.x);float pl=pow(max(cur,0.0),16.0)*smoothstep(0.15,0.75,plk.y)*(0.6+0.4*plk.z);col+=uGlow*pl*night*0.55;}
        if(uVar>0.5&&uVar<1.5){col+=uGlow*foam*night*0.25;}
        if(uVar>2.5){col+=uGlow*pow(max(swirl,0.0),2.0)*night*0.18;}
        if(uCiv>0.5){col+=uCivColor*civLights(n,uCiv,uSeed)*night*1.2;}
        gl_FragColor=vec4(col,1.0);
        #include <colorspace_fragment>
      }`;
    const uBig = { value: Array.from({ length: NBIG }, () => new THREE.Vector4(0, 50, 0, 0.01)) };
    const coreMat = ctx.track(new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: CORE_FRAG,
      uniforms: {
        uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime, uSeed, uVar: { value: VAR },
        uDeep: { value: C(v.deep) }, uShallow: { value: C(v.shallow) }, uFoam: { value: C(v.foam) }, uSky: { value: C(v.sky) },
        uGlow: { value: C(v.glow) }, uTint: { value: C(v.tint) }, uWave: { value: v.wave }, uIslands: { value: v.islands },
        uCiv: { value: v.civ || 0 }, uCivColor: { value: C(v.civColor) }, uBig,
      },
    }));
    const core = new THREE.Mesh(ctx.track(new THREE.SphereGeometry(1, seg, Math.max(16, seg / 2))), coreMat);
    core.name = 'oceano';
    root.add(core);

    // ---------- Gotas (InstancedMesh animado en el vertex shader) ----------
    const det = nivel === 'alta' ? 3 : nivel === 'media' ? 2 : 1;
    const dGeo = ctx.track(new THREE.IcosahedronGeometry(1, det));
    const aOrb = new Float32Array(NB * 4), aPh = new Float32Array(NB * 3);
    const DROP_VERT = /* glsl */`
      uniform float uTime;
      attribute vec4 aOrb;attribute vec3 aPh;
      varying vec3 vW;varying vec3 vN;varying vec3 vLoc;varying vec3 vCW;varying vec3 vPW;varying float vSW;varying vec3 vPh;
      vec3 rotA(vec3 v,vec3 k,float a){float c=cos(a),s=sin(a);return v*c+cross(k,v)*s+k*dot(k,v)*(1.0-c);}
      void main(){
        vec3 c0=instanceMatrix[3].xyz;
        float sc=length(instanceMatrix[0].xyz);
        vec3 c=rotA(c0,aOrb.xyz,uTime*aOrb.w);
        float len=length(c);
        c*=(len+sin(uTime*0.5+aPh.x)*0.012)/len;
        // bamboleo de gota líquida
        vec3 ax=normalize(vec3(sin(aPh.x*3.1),cos(aPh.x*1.7),sin(aPh.x*2.3+1.0)));
        float wob=sin(uTime*1.1+aPh.x*5.0)*0.07*aPh.y;
        vec3 lp=position+ax*dot(position,ax)*wob-(position-ax*dot(position,ax))*wob*0.5;
        vec4 w=modelMatrix*vec4(c+lp*sc,1.0);
        vW=w.xyz;
        vN=normalize(mat3(modelMatrix)*normal);
        vLoc=position;
        vCW=(modelMatrix*vec4(c,1.0)).xyz;
        vPW=(modelMatrix*vec4(0.0,0.0,0.0,1.0)).xyz;
        vSW=length(modelMatrix[0].xyz);
        vPh=aPh;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`;
    const DROP_FRAG = /* glsl */`
      uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform float uVar;
      uniform vec3 uDeep;uniform vec3 uShallow;uniform vec3 uTint;uniform vec3 uSky;uniform vec3 uFoam;
      uniform float uCiv;uniform vec3 uCivColor;
      varying vec3 vW;varying vec3 vN;varying vec3 vLoc;varying vec3 vCW;varying vec3 vPW;varying float vSW;varying vec3 vPh;
      ${ctx.NOISE_GLSL}
      // entorno: el planeta líquido (si el rayo lo toca) o el espacio con el sol
      vec3 envir(vec3 P,vec3 R,vec3 L){
        vec3 oc=P-vPW;float b=dot(oc,R);float cc=dot(oc,oc)-vSW*vSW;float h=b*b-cc;
        if(h>0.0){
          float t=-b-sqrt(h);
          if(t>0.0){
            vec3 Np=normalize(oc+R*t);
            float dl=max(dot(Np,L),0.0);
            vec3 pc=mix(uDeep,uShallow,0.5)*(dl*0.9+0.03)*uLightColor;
            pc+=uLightColor*pow(max(dot(reflect(R,Np),L),0.0),60.0)*0.8*step(0.0,dot(Np,L));
            return pc;
          }
        }
        float s=max(dot(R,L),0.0);
        float neb=snoise(R*2.2+vPh*0.0)*0.5+0.5;
        vec3 dome=uSky*(uVar>1.5&&uVar<2.5?0.05+0.45*pow(max(neb,0.0),2.5)+0.2*pow(max(s,0.0),3.0):0.03*(0.5+0.5*R.y));
        return uLightColor*(pow(max(s,0.0),900.0)*14.0+pow(max(s,0.0),30.0)*0.12)+dome;
      }
      vec3 film(float c,float d){
        vec3 ph=2.0*3.14159*(2.0*1.33*d*c)/vec3(650.0,520.0,440.0);
        return 0.5+0.5*cos(ph+3.14159);
      }
      void main(){
        vec3 N=normalize(vN);
        vec3 V=normalize(cameraPosition-vW);
        vec3 L=normalize(uLightDir);
        float ndv=max(dot(N,V),0.0);
        vec3 R=reflect(-V,N);
        vec3 H=normalize(L+V);
        float NL=dot(N,L);
        float spec=pow(max(dot(N,H),0.0),260.0)*step(0.0,NL);
        // k: 0, lo que refleja; 1, lo que se ve a través (el mercurio es opaco)
        vec3 refl=vec3(0.0),trans=vec3(0.0);
        for(int k=uMxCero;k<2;k++){if(k==1&&uVar>1.5&&uVar<2.5)break;vec3 x=envir(vW,k==0?R:normalize(refract(-V,N,1.0/1.33)-N*0.9),L);if(k==0)refl=x;else trans=x;}
        // ¿está la gota a la sombra del planeta?
        vec3 oc=vCW-vPW;float bb=dot(oc,L);float cc=dot(oc,oc)-vSW*vSW;
        float sh=(bb<0.0&&bb*bb-cc>0.0)?0.15:1.0;
        vec3 col;float a;
        if(uVar>1.5&&uVar<2.5){
          // mercurio: espejo opaco
          float F=0.7+0.3*pow(max(1.0-ndv,0.0),5.0);
          col=refl*uTint*F*1.25*sh+uLightColor*spec*3.0*sh+uTint*0.02;
          a=1.0;
        }else{
          float F=0.02+0.98*pow(max(1.0-ndv,0.0),5.0);
          // rayo refractado: imagen invertida del entorno y cáusticas en la pared del fondo
          vec3 loc=normalize(vLoc);
          vec3 back=-loc+(loc-dot(loc,N)*N)*0.4;
          vec3 vc=voronoi(back*2.6+vPh*7.0+vec3(uTime*0.12,0.0,uTime*0.09));
          float cau=pow(smoothstep(0.32,0.0,vc.y-vc.x),2.5);
          float focus=pow(max(dot(normalize(back),-normalize(L)),0.0),18.0);
          float lit=smoothstep(-0.4,0.3,NL)*sh;
          if(uVar<0.5){
            col=refl*F+trans*mix(vec3(1.0),uTint,0.5)*(1.0-F)*0.4+uTint*(cau*0.07+focus*2.2)*lit*uLightColor+uLightColor*spec*4.0*sh;
            col+=uTint*0.02*lit;
            a=clamp(F*0.85+0.07,0.0,1.0);
          }else if(uVar<1.5){
            float d=380.0+300.0*snoise(loc*1.6+vPh*5.0+vec3(0.0,uTime*0.05,0.0))-160.0*loc.y;
            vec3 fc=film(ndv,d);
            float rim=pow(max(1.0-ndv,0.0),1.6);
            col=fc*(0.02+refl*1.1+rim*0.55*lit)*uLightColor*(0.25+0.75*lit)+uLightColor*spec*4.0*sh;
            col+=trans*0.03;
            a=clamp(rim*0.16+0.015,0.0,1.0);
          }else{
            // miel: ámbar translúcido que se enciende a contraluz
            float backlit=pow(max(dot(-V,L),0.0),2.0);
            float wrap=max((NL+0.5)/1.5,0.0)*sh;
            col=uTint*(wrap*0.55+backlit*1.4*sh+0.03)*uLightColor+refl*F+trans*uTint*0.25+uTint*focus*1.2*lit*uLightColor+uLightColor*spec*3.0*sh;
            col+=uTint*cau*0.08*lit;
            a=clamp(0.42+F*0.45,0.0,1.0);
          }
        }
        // ciudades-farolillo dentro de las gotas grandes
        if(uCiv>1.5&&vPh.z>0.5){
          vec3 loc=normalize(vLoc);
          float core=pow(max(dot(-normalize(V),-loc)*0.5+0.5,0.0),1.0);
          float g=pow(max(ndv,0.0),3.0);
          float sp=step(0.75,fract(sin(dot(floor(loc*9.0),vec3(12.9898,78.233,37.719)))*43758.5453));
          col+=uCivColor*(g*0.55+g*sp*0.8)*(0.35+0.2*uCiv)*(0.6+0.4*sin(uTime*0.8+vPh.x*9.0));
          a=max(a,g*0.5);
        }
        gl_FragColor=vec4(col,a);
        #include <colorspace_fragment>
      }`;
    const dropMat = ctx.track(new THREE.ShaderMaterial({
      vertexShader: DROP_VERT, fragmentShader: DROP_FRAG,
      uniforms: {
        uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime, uVar: { value: VAR },
        uDeep: { value: C(v.deep) }, uShallow: { value: C(v.shallow) }, uTint: { value: C(v.tint) }, uSky: { value: C(v.sky) }, uFoam: { value: C(v.foam) },
        uCiv: { value: v.civ || 0 }, uCivColor: { value: C(v.civColor) },
      },
      transparent: VAR !== 2,
      depthWrite: VAR === 2,
      blending: VAR === 2 ? THREE.NormalBlending : THREE.CustomBlending,
      blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    }));
    const inst = ctx.track(new THREE.InstancedMesh(dGeo, dropMat, NB));
    const m4 = new THREE.Matrix4();
    drops.forEach((d, i) => {
      m4.makeScale(d.r, d.r, d.r);
      m4.setPosition(d.pos);
      inst.setMatrixAt(i, m4);
      aOrb.set([d.axis.x, d.axis.y, d.axis.z, d.speed], i * 4);
      aPh.set([d.ph, d.wob, d.city], i * 3);
    });
    dGeo.setAttribute('aOrb', new THREE.InstancedBufferAttribute(aOrb, 4));
    dGeo.setAttribute('aPh', new THREE.InstancedBufferAttribute(aPh, 3));
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    inst.renderOrder = 2;
    inst.name = 'gotas';
    root.add(inst);

    const big = drops.slice(0, NBIG);
    return {
      root,
      mesh: core,
      update(dt, t) {
        for (let i = 0; i < NBIG; i++) {
          const d = big[i];
          if (!d) continue;
          dropPos(d, t, tmpV);
          uBig.value[i].set(tmpV.x, tmpV.y, tmpV.z, d.r);
        }
      },
    };
  },
};
