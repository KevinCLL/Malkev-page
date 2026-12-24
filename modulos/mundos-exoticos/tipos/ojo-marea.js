// Mundo ojo · equipo C (clima)
// Planeta acoplado por marea que mira fijamente a su estrella: pupila abrasada en el punto subestelar,
// iris de fibras radiales (vientos y ríos), anillo habitable en el terminador, anillo limbal oscuro y
// esclerótica de hielo en la cara nocturna. El +X local de root apunta EXACTAMENTE al sol (el núcleo
// fija el acimut y aquí se corrige la elevación), así que el ojo sigue a su estrella.
export default {
  id: 'ojo-marea',
  nombre: 'Mundo ojo',
  familia: 'clima',
  zonas: ['interior', 'habitable'],
  peso: 12,
  descripcionCorta: 'Un planeta que mira siempre a su sol, con un iris de selvas y océanos y una esclerótica de hielo.',
  epitetos: ['Vigilante', 'del Ojo Abierto', 'que Nunca Parpadea', 'Crepuscular', 'del Iris Verde', 'Insomne', 'de la Mirada Fija'],
  radioKm: [3500, 9500],
  lunas: [0, 2],
  lunaPesos: { rocosa: 5, helada: 3, oceano: 1, exotica: 1 },
  civilizacion: [35, 20, 18, 14, 8, 5],
  acopladoMarea: true,

  spec(rng, base) {
    const { col } = base;
    const VARS = {
      azul: {
        nombre: 'Ojo azul', modo: 0, atmos: 'templada, de nitrógeno y vapor de agua, con nubes perpetuas sobre la pupila',
        pals: [
          { n: 'océano y esmeralda', p: [0x020f2e, 0x06306a], i: [0x0e7a93, 0xd9c99a], h: [0x2f8f45, 0x7fbf55], l: 0x1b2a17, s: [0xf0f5ff, 0x9fb8d8], a: 0x6aa8ff, civ: 0xffd08a, g: 0x7fd8ff },
          { n: 'océano y ámbar', p: [0x031735, 0x0a3f78], i: [0x149aa5, 0xe8d8a8], h: [0x7d8f2e, 0xc8a040], l: 0x2a2010, s: [0xf4f6ff, 0xa8bfdc], a: 0x7ab4ff, civ: 0xffe2a6, g: 0x9fe8ff },
        ],
      },
      fuego: {
        nombre: 'Ojo de fuego', modo: 1, atmos: 'espesa, de CO₂ y azufre, que huele a hoguera recién apagada',
        pals: [
          { n: 'lava y óxido', p: [0xff5a12, 0x2a0a04], i: [0x1a0d0a, 0xb0461c], h: [0x8a6a2a, 0x5f7a32], l: 0x1a120c, s: [0xf3e9e6, 0xc0a8a8], a: 0xff9a5a, civ: 0x9fe8ff, g: 0xff7a3a },
          { n: 'magma rosado', p: [0xff4a6a, 0x2a0610], i: [0x180a10, 0xa03a50], h: [0x7a6a3a, 0x4f6a3a], l: 0x1a0c12, s: [0xf2e6ee, 0xbca4bc], a: 0xff7aa0, civ: 0xa8f4ff, g: 0xff5a8a },
        ],
      },
      verde: {
        nombre: 'Ojo verde', modo: 2, atmos: 'húmeda y cálida, de nitrógeno y oxígeno, perfumada de selva',
        pals: [
          { n: 'jade', p: [0xf2e2b0, 0xc89a50], i: [0xd49a4a, 0x9a6a2a], h: [0x1f7a3a, 0x5fb04a], l: 0x0f2a18, s: [0xeef6f2, 0xa8c8c0], a: 0x7ad0a0, civ: 0xffcf80, g: 0xb8ffd0 },
          { n: 'avellana', p: [0xf5ead0, 0xb88a50], i: [0xc0803a, 0x7a4a20], h: [0x4a7a2a, 0x9aa040], l: 0x1f1a0c, s: [0xf2f2ea, 0xb8c0b0], a: 0x9ac890, civ: 0xffe0a0, g: 0xe0ffb0 },
        ],
      },
      violeta: {
        nombre: 'Ojo violeta', modo: 3, atmos: 'tenue y rosada; bajo una estrella roja, la vida aprendió a ser púrpura',
        pals: [
          { n: 'amatista', p: [0x12062e, 0x2e1260], i: [0x7a3a9a, 0xd8b0d0], h: [0x5a2a8a, 0xa060c8], l: 0x1a0c24, s: [0xf0eaff, 0xb8a8dc], a: 0xb08aff, civ: 0xffd8a0, g: 0xd8a8ff },
          { n: 'ciruela y oro', p: [0x1a0820, 0x40124a], i: [0x9a4a6a, 0xe8c890], h: [0x6a2a6a, 0xc06aa0], l: 0x200a1a, s: [0xf6eef6, 0xc8b0c8], a: 0xd08ac0, civ: 0xbff0ff, g: 0xffb0e0 },
        ],
      },
    };
    const vk = rng.weighted([['azul', 30], ['fuego', 24], ['verde', 28], ['violeta', 18]]);
    const V = VARS[vk];
    const pal = rng.pick(V.pals);
    const rp = rng.range(0.26, 0.42);                 // radio de la pupila (rad)
    const ri = rng.range(0.95, 1.2);                  // fin del iris interior abrasado
    const rh = rng.range(1.72, 1.9);                  // fin del anillo habitable (más allá del terminador)
    const civ = rng.weighted([[0, 35], [1, 20], [2, 18], [3, 14], [4, 8], [5, 5]]);
    const radioKm = Math.round(rng.range(3500, 9500));
    const fmt = (x) => String(x).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const anchoAnillo = fmt(Math.round((rh - ri) * radioKm / 10) * 10);
    const tPupila = vk === 'fuego' ? Math.round(rng.range(700, 1200)) : Math.round(rng.range(45, 90));
    const tNoche = -Math.round(rng.range(90, 160));
    const temp = vk === 'fuego' ? rng.range(60, 140) : rng.range(2, 28);
    const rocas = vk === 'fuego' ? ['columnas de basalto', 'agujas de obsidiana'] : ['cantos rodados', 'arcos de hielo en el borde'];
    if (civ === 1) rocas.push('ruinas de torres-reloj');
    if (civ >= 2) rocas.push(civ >= 4 ? 'torres crepusculares' : 'aldeas de cúpulas en el terminador');
    const flora = { azul: ['palmeras', 'manglar', 'hierba de costa'], fuego: ['liquenes resistentes al calor', 'cactus de ceniza'], verde: ['bosque de helechos gigantes', 'arboles de copa ancha', 'flores enormes'], violeta: ['bosque violeta', 'helechos purpura', 'bulbos luminosos'] }[vk];
    const sup = {
      caminable: true, plataforma: null,
      suelo: { azul: 'arena de costa', fuego: 'basalto', verde: 'hierba', violeta: 'musgo violeta' }[vk],
      paleta: [pal.p[0], pal.i[0], pal.h[0], pal.h[1], pal.s[0]],
      rugosidad: +rng.range(0.35, 0.6).toFixed(2), relieve: +rng.range(0.3, 0.6).toFixed(2),
      biomas: ['anillo crepuscular', vk === 'fuego' ? 'mar de lava subestelar' : vk === 'azul' ? 'océano de la pupila' : 'desierto subestelar', 'glaciar de la cara oscura', rng.pick(['ríos radiales', 'acantilados del iris', 'tundra del borde'])],
      liquido: vk === 'fuego' ? { tipo: 'lava', color: pal.p[0], nivel: 0.2 } : { tipo: vk === 'violeta' ? 'agua violácea' : 'agua', color: pal.p[1], nivel: vk === 'azul' ? 0.45 : 0.25 },
      cielo: { dia: vk === 'fuego' ? 0xc8784a : vk === 'violeta' ? 0xb090d0 : 0x8ab8e8, horizonte: pal.a, noche: 0x070912, estrellasDeDia: false },
      niebla: { color: pal.a, densidad: +rng.range(0.15, 0.35).toFixed(2) },
      luzAmbiente: pal.h[0],
      emisivo: vk === 'fuego' ? { color: pal.p[0], intensidad: 0.8 } : vk === 'violeta' ? { color: pal.g, intensidad: 0.3 } : null,
      flora, rocas,
      particulas: vk === 'fuego' ? ['ceniza', 'brasas'] : ['polen', 'nieve en el borde'],
      clima: ['viento constante del lado oscuro', vk === 'fuego' ? 'calima' : 'niebla en el terminador'],
      sonido: ['viento que nunca cambia de dirección', vk === 'azul' ? 'olas' : 'hielo crujiendo a lo lejos'],
      fauna: vk === 'fuego' ? ['reptantes de ceniza'] : ['pastadores del crepúsculo', 'bandadas migratorias', vk === 'azul' ? 'marinos' : 'voladores'],
      vida: +(vk === 'fuego' ? rng.range(0.1, 0.25) : rng.range(0.4, 0.75)).toFixed(2),
    };

    return {
      meta: {
        temperatura: Math.round(temp),
        gravedad: +rng.range(0.6, 1.35).toFixed(2),
        habitabilidad: Math.round(vk === 'fuego' ? rng.range(8, 22) : rng.range(35, 72)),
        radioKm,
        civilizacion: civ,
        atmosfera: V.atmos,
        descripcion: [
          '{nombre} mira a su estrella sin parpadear desde hace millones de años. Visto desde la nave, es imposible no sentirse observado.',
          'Una cara siempre de día y otra siempre de noche; entre ambas, un anillo de crepúsculo eterno donde la vida decidió quedarse a vivir.',
          'Su iris son selvas, ríos y costas que dibujan fibras desde la pupila hasta el hielo. Hay quien jura que, si lo miras mucho rato, te guiña.',
          'Aquí nadie pregunta la hora: basta con mirar dónde está el sol, que lleva siglos clavado en el mismo punto del cielo.',
          'El viento sopla siempre desde la noche hacia el día, ordenado como un pasillo de biblioteca, y peina el planeta en líneas radiales.',
          'La esclerótica de {nombre} es un glaciar del tamaño de un hemisferio; en {lugar} brilla tenue, como una lámpara olvidada en el cuarto de al lado.',
          'En {lugar} el sol se queda eternamente a punto de ponerse. Quien viaja con cámara lo considera el paraíso.',
        ],
        lugares: ['la Pupila', 'el Anillo Crepuscular', 'la Ceja de Hielo', 'el Collar de Ríos', 'la Orilla del Atardecer', 'el Glaciar de la Medianoche', 'el Mirador del Párpado'],
        leyendas: [
          'Cuentan que {nombre} no mira a su estrella: la está esperando. Que un día ella le devolverá la mirada y entonces, por fin, parpadeará.',
          'En {lugar} vive un relojero que fabrica relojes de arena sin arena, porque aquí el tiempo no se mueve; solo se mira.',
          'Los niños del anillo crepuscular juegan a cruzar hasta el hielo y volver antes de que se les enfríe la merienda. Nadie lo ha conseguido todavía.',
          'Hay una partida de ajedrez gigante en {lugar}, con piezas de hielo en el lado oscuro y de piedra en el lado del sol. Lleva cinco siglos en tablas.',
          'Según un viejo cómic de la biblioteca de a bordo, el planeta fue una vez un gigante dormido que abrió un ojo para ver quién encendía la luz.',
        ],
        civFrases: [
          'Sus ciudades forman un collar de luces a lo largo del terminador, donde siempre es la hora dorada.',
          'Viven en el anillo crepuscular y emigran unos metros hacia la noche cuando hace calor, y hacia el día cuando refresca.',
          'Construyen faros que apuntan al lado oscuro, para que los que se pierden en el hielo encuentren el camino de vuelta.',
          'Sus calendarios no tienen días ni noches, solo estaciones de viento; celebran el año nuevo cuando el viento cambia de tono.',
        ],
        extras: {
          Variante: V.nombre,
          'Temperatura en la pupila': tPupila + ' °C',
          'Temperatura en la noche': tNoche + ' °C',
          'Anchura del anillo habitable': anchoAnillo + ' km',
        },
        superficie: sup,
      },
      visual: {
        variante: vk, paleta: pal.n, modo: V.modo,
        pupil: pal.p, inner: pal.i, iris: pal.h, limb: pal.l, ice: pal.s, glow: pal.g,
        rp, ri, rh,
        fib: rng.range(13, 24), wob: rng.range(0.06, 0.14), crev: rng.range(0.4, 1.0),
        clouds: vk === 'fuego' ? rng.range(0.25, 0.5) : rng.range(0.45, 0.8),
        offs: [rng.range(-60, 60), rng.range(-60, 60), rng.range(-60, 60)],
        atmo: { color: pal.a, strength: rng.range(0.5, 0.7), shell: rng.range(1.05, 1.08), nightGlow: 0.03 },
        rings: 0.05,
        spin: rng.range(0.02, 0.05),
        civColor: pal.civ,
      },
    };
  },

  build(v, ctx) {
    const { THREE } = ctx;
    const nivel = ctx.detail.nivel;
    const low = nivel === 'baja';
    const seg = ctx.detail.seg;
    const C = (h) => new THREE.Color(h);
    const uniforms = {
      uTime: ctx.uTime, uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor,
      uPup0: { value: C(v.pupil[0]) }, uPup1: { value: C(v.pupil[1]) },
      uIn0: { value: C(v.inner[0]) }, uIn1: { value: C(v.inner[1]) },
      uIr0: { value: C(v.iris[0]) }, uIr1: { value: C(v.iris[1]) },
      uLimbC: { value: C(v.limb) }, uIce0: { value: C(v.ice[0]) }, uIce1: { value: C(v.ice[1]) },
      uGlowC: { value: C(v.glow) }, uCivCol: { value: C(v.civColor) }, uCiv: { value: v.civ || 0 },
      uRp: { value: v.rp }, uRi: { value: v.ri }, uRh: { value: v.rh },
      uFib: { value: v.fib }, uWob: { value: v.wob }, uCrev: { value: v.crev }, uMode: { value: v.modo },
      uSeed: { value: new THREE.Vector3(...v.offs) }, uOct: { value: ctx.detail.oct },
    };
    const frag = /* glsl */`
uniform float uTime;uniform vec3 uLightDir;uniform vec3 uLightColor;
uniform vec3 uPup0;uniform vec3 uPup1;uniform vec3 uIn0;uniform vec3 uIn1;uniform vec3 uIr0;uniform vec3 uIr1;
uniform vec3 uLimbC;uniform vec3 uIce0;uniform vec3 uIce1;uniform vec3 uGlowC;uniform vec3 uCivCol;uniform float uCiv;
uniform float uRp;uniform float uRi;uniform float uRh;uniform float uFib;uniform float uWob;uniform float uCrev;uniform float uMode;
uniform vec3 uSeed;uniform int uOct;
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
${ctx.NOISE_GLSL}
${ctx.LIGHT_GLSL}
${ctx.CITY_GLSL}
void main(){
  vec3 n=normalize(vObj);
  float rho=acos(clamp(n.x,-1.0,1.0));
  vec2 yz=n.yz;float l=length(yz);
  vec2 dir=l>1e-5?yz/l:vec2(1.0,0.0);
  // wob y cren: bordes de los anillos, ondulados y festoneados (como las criptas de un iris)
  // fib y fib2: fibras radiales, viento, dunas y ríos que salen de la pupila; tn: manchas; crev: grietas del hielo; gl: su brillo de noche
  ${ctx.ruidosGLSL([['wob', 'vec3(dir*2.5,0.0)+uSeed', 3], ['cren', 'vec3(dir*12.0,rho*2.0)+uSeed*1.3'], ['fib', 'vec3(dir*uFib,(rho+wob*uWob+cren*0.028)*2.4)+uSeed', 3, 'cresta'], ['fib2', 'vec3(dir*uFib*0.45,(rho+wob*uWob+cren*0.028)*1.3)+uSeed*1.7', 3],
    ['tn', 'n*3.2+uSeed', 'uOct'], ['crev', 'n*5.0+uSeed*0.7', 4, 'cresta'], ['gl', 'n*6.0+uSeed+vec3(0.0,uTime*0.01,0.0)', 3]])}
  ${ctx.celdasGLSL([['vv', 'n*14.0+uSeed', 'uMode>=0.5&&uMode<1.5'], ['vs', 'n*34.0+uSeed', 'uCiv>0.5&&uCiv<2.5']])}
  float r=rho+wob*uWob+cren*0.028;
  fib2=fib2*0.5+0.5;tn=tn*0.5+0.5;gl=gl*0.5+0.5;
  float zP=1.0-smoothstep(uRp-0.035,uRp+0.035,r);
  float zH=smoothstep(uRi-0.06,uRi+0.06,r);
  float zS=smoothstep(uRh-0.015,uRh+0.07,r);
  float lb=(r-uRh+0.03)/0.06;float zL=exp(-lb*lb);
  float coll=exp(-pow(abs((r-uRp*1.9)/(uRp*0.22)),2.0))*smoothstep(0.35,0.7,fib2+cren*0.3); // collarete
  vec3 col;float water=0.0;vec3 emis=vec3(0.0);
  // iris interior (abrasado)
  vec3 inner=mix(uIn0,uIn1,smoothstep(0.25,0.85,fib2*0.7+fib*0.35));
  // iris exterior: anillo habitable con ríos
  vec3 hab=mix(uIr0,uIr1,smoothstep(0.3,0.8,tn*0.6+fib2*0.5));
  float river=smoothstep(0.86,0.97,fib)*smoothstep(uRi,uRi+0.15,r)*(1.0-zS);
  vec3 pupil=mix(uPup1,uPup0,smoothstep(uRp*1.05,uRp*0.15,r));
  if(uMode<0.5){ // océano: pupila profunda, bajíos e islas en el iris interior
    float isl=smoothstep(0.6,0.66,tn+fib*0.18);
    inner=mix(uIn0*mix(0.75,1.15,fib2),uIn1,isl);
    water=zP+(1.0-zP)*(1.0-zH)*(1.0-isl);
    hab=mix(hab,uIn0*0.8,river);
  }else if(uMode<1.5){ // fuego: mar de lava y basalto agrietado
    float crack=smoothstep(0.06,0.0,vv.y-vv.x)*(1.0-smoothstep(uRp,uRi,r));
    float pulse=0.75+0.25*sin(uTime*0.6+tn*9.0);
    emis+=uPup0*zP*(0.65+0.5*fib2)*pulse*1.6;
    emis+=uPup0*crack*(1.0-zP)*(1.0-zH)*1.2*pulse;
    pupil=mix(uPup1,uPup0*0.6,smoothstep(0.3,0.7,tn));
    hab=mix(hab,uIn0,river*0.6);
  }else if(uMode<2.5){ // verde: salar y dunas en el centro, selva en el iris
    pupil=mix(uPup1,uPup0,smoothstep(uRp*1.1,uRp*0.2,r)*0.7+0.3*fib2);
    hab=mix(hab,uIr0*0.55,river*0.8);
    water=river*0.6;
  }else{ // violeta: mar púrpura y selvas violetas
    float isl=smoothstep(0.62,0.68,tn+fib*0.2);
    inner=mix(uIn0*mix(0.7,1.1,fib2),uIn1,isl);
    water=zP+(1.0-zP)*(1.0-zH)*(1.0-isl)*0.8;
    hab=mix(hab,uPup1,river);
  }
  col=mix(pupil,inner,1.0-zP);
  col=mix(col,uIn1*1.15,coll*(1.0-zP)*0.6);
  col=mix(col,hab,zH);
  col=mix(col,uLimbC,zL*0.85);
  // esclerótica de hielo con grietas azuladas
  vec3 ice=mix(uIce0,uIce1,smoothstep(0.75,0.98,crev)*uCrev+tn*0.15);
  col=mix(col,ice,zS);
  water*=(1.0-zS);

  vec3 Nw=normalize(vWorldN);
  vec3 V=normalize(cameraPosition-vWorldPos);
  vec3 L=normalize(uLightDir);
  float ndl=dot(Nw,L);
  float lam=max(ndl,0.0);
  float wrap=smoothstep(-0.2,0.6,ndl);
  vec3 lit=col*(lam*0.9+wrap*0.12)*uLightColor*1.1;
  // brillo del sol en el agua: el reflejo del ojo
  vec3 Hh=normalize(L+V);
  float sp=pow(max(dot(Nw,Hh),0.0),70.0)*water*step(0.0,ndl);
  float spw=pow(max(dot(Nw,Hh),0.0),12.0)*water*step(0.0,ndl);
  lit+=uLightColor*(sp*1.4+spw*0.12);
  float fr=pow(max(1.0-max(dot(Nw,V),0.0),0.0),3.0);
  lit+=uIr1*0.0+uIce0*fr*0.05*wrap*uLightColor;
  float night=nightTerm(Nw,L);
  // la esclerótica brilla tenue de noche (escarcha luminosa)
  lit+=uGlowC*zS*night*(0.012+0.035*smoothstep(0.55,0.85,gl)*smoothstep(0.7,0.95,crev));
  lit+=emis;
  // ciudades del crepúsculo: el collar habitable de la cara oscura
  if(uCiv>0.5){
    float band=zH*(1.0-zS*0.85);
    float cv=civLights(n,uCiv,uSeed*0.31);
    if(uCiv<2.5){cv=max(cv,smoothstep(0.15,0.0,vs.x)*step(0.6,vs.z)*(uCiv>1.5?1.0:0.4));}
    float tw=smoothstep(0.32,-0.12,ndl);
    lit+=uCivCol*cv*band*tw*1.5;
  }
  gl_FragColor=vec4(lit,1.0);
  #include <colorspace_fragment>
}`;
    const geo = ctx.track(new THREE.SphereGeometry(1, seg, Math.max(16, seg / 2)));
    const mat = ctx.track(new THREE.ShaderMaterial({ vertexShader: ctx.SPHERE_VERT, fragmentShader: frag, uniforms }));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'mundo-ojo';

    // ---------- Nubes: collar convectivo alrededor de la pupila y rayos de viento ----------
    if (!low) {
      const cmat = ctx.track(new THREE.ShaderMaterial({
        uniforms: {
          uTime: ctx.uTime, uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor,
          uRp: { value: v.rp }, uRh: { value: v.rh }, uAmt: { value: v.clouds }, uFire: { value: v.modo === 1 ? 1 : 0 },
          uSeed: { value: new THREE.Vector3(...v.offs).multiplyScalar(0.7) },
        },
        vertexShader: ctx.SPHERE_VERT,
        fragmentShader: /* glsl */`
uniform float uTime;uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uRp;uniform float uRh;uniform float uAmt;uniform float uFire;uniform vec3 uSeed;
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
${ctx.NOISE_GLSL}
vec3 rotX(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);}
void main(){
  vec3 n=normalize(vObj);
  float rho=acos(clamp(n.x,-1.0,1.0));
  vec3 q=rotX(n,uTime*0.008);
  vec2 yz=q.yz;float l=length(yz);vec2 dir=l>1e-5?yz/l:vec2(1.0,0.0);
  ${ctx.ruidosGLSL([['spokes', 'vec3(dir*7.0,rho*2.6-uTime*0.012)+uSeed', 4], ['puff', 'q*5.5+uSeed*1.3', 4]])}
  spokes=spokes*0.5+0.5;puff=puff*0.5+0.5;
  float ring=exp(-pow(abs((rho-uRp*1.55)/(uRp*0.55)),2.0));
  float outer=smoothstep(uRp*2.2,uRp*3.2,rho)*(1.0-smoothstep(1.2,uRh+0.1,rho));
  float d=ring*(spokes*0.9+puff*0.5)+outer*smoothstep(0.55,0.8,puff*0.6+spokes*0.5)*0.8;
  float a=smoothstep(0.35,0.85,d)*uAmt;
  vec3 Nw=normalize(vWorldN);vec3 L=normalize(uLightDir);
  float ndl=dot(Nw,L);
  float lit=max(ndl,0.0)*0.9+smoothstep(-0.2,0.5,ndl)*0.12;
  vec3 c=mix(vec3(1.0),vec3(0.55,0.5,0.5),uFire)*lit*uLightColor*1.05;
  a*=smoothstep(-0.25,0.15,ndl);
  gl_FragColor=vec4(c,a);
  #include <colorspace_fragment>
}`,
        transparent: true, depthWrite: false,
      }));
      const cgeo = ctx.track(new THREE.SphereGeometry(1.012, Math.max(32, seg / 2), Math.max(16, seg / 4)));
      const clouds = new THREE.Mesh(cgeo, cmat);
      clouds.name = 'nubes-pupila';
      clouds.renderOrder = 1;
      mesh.add(clouds);
    }

    // ---------- La mirada: +X apunta exactamente al sol ----------
    const X = new THREE.Vector3(1, 0, 0), q = new THREE.Quaternion(), Ls = new THREE.Vector3();
    function update() {
      if (!v.acopladoMarea || !mesh.parent) return;
      mesh.parent.getWorldQuaternion(q).invert();
      Ls.copy(ctx.lightDir).applyQuaternion(q).normalize();
      mesh.quaternion.setFromUnitVectors(X, Ls);
    }
    return { root: mesh, mesh, update };
  },
};
