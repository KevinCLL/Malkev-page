// Mundo espejo · equipo A (mineral)
// Un océano de metal líquido que refleja un cielo procedural (estrellas, nebulosa púrpura, una banda
// galáctica que hace de «horizonte» y el sol según uLightDir), con reflect() en espacio de mundo.
// Ondas lentas y gotas que dibujan anillos alteran la normal; a veces islas de metal oxidado (cinabrio,
// escoria, verdín…). Variantes: mercurio, oro fundido, cobre/bronce, espejo negro y titanio irisado.

const VARIANTES = {
  mercurio: { nombre: 'Mercurio',         peso: 3.0, f0: [0.80, 0.82, 0.86], isla: [0x7a1e1a, 0xb0402e], islaN: 'islas de cinabrio', glow: 0 },
  oro:      { nombre: 'Oro fundido',      peso: 2.0, f0: [1.00, 0.76, 0.34], isla: [0x2a1a10, 0x4a3020], islaN: 'costras de escoria', glow: 1 },
  cobre:    { nombre: 'Cobre y bronce',   peso: 2.0, f0: [0.96, 0.62, 0.50], isla: [0x2e7a6a, 0x5ab09a], islaN: 'islas de verdín', glow: 0 },
  negro:    { nombre: 'Espejo negro',     peso: 1.5, f0: [0.05, 0.05, 0.06], isla: [0x2a2438, 0x4a4060], islaN: 'arrecifes de ceniza violeta', glow: 0 },
  titanio:  { nombre: 'Titanio irisado',  peso: 1.5, f0: [0.62, 0.58, 0.70], isla: [0x45424a, 0x77727e], islaN: 'islas de óxido gris', glow: 0, irid: 1 },
};

const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

export default {
  id: 'espejo',
  nombre: 'Mundo espejo',
  familia: 'mineral',
  zonas: ['interior', 'habitable', 'exterior'],
  peso: 8,
  descripcionCorta: 'Un océano de metal líquido tan quieto que el cielo se mira en él para peinarse.',
  epitetos: ['Especular', 'el Bruñido', 'de Azogue', 'Reflejado', 'que te Mira', 'Pulido', 'Argénteo', 'el Narciso'],
  radioKm: [2000, 9000],
  lunas: [0, 5],
  lunaPesos: { metalica: 3, rocosa: 3, helada: 2, cristal: 2 },
  civilizacion: [46, 18, 14, 12, 6, 4],

  spec(rng, base) {
    const col = base.col;
    const vid = rng.weighted(Object.entries(VARIANTES).map(([k, v]) => [k, v.peso]));
    const V = VARIANTES[vid];
    const civ = rng.weighted([[0, 46], [1, 18], [2, 14], [3, 12], [4, 6], [5, 4]]);
    const islas = vid === 'negro' ? rng.range(0.0, 0.25) : rng.chance(0.65) ? rng.range(0.15, 0.5) : 0;
    const nebH = rng.chance(0.65) ? rng.range(0.74, 0.86) : rng.pick([0.5, 0.55, 0.95, 0.6]);
    const neb2H = rng.pick([0.52, 0.58, 0.92, 0.66, 0.1]);
    const radioKm = Math.round(rng.range(2000, 9000));
    const temp = vid === 'oro' ? Math.round(rng.range(1070, 1300)) : vid === 'mercurio' ? Math.round(rng.range(-30, 120)) : vid === 'cobre' ? Math.round(rng.range(1090, 1250)) : Math.round(rng.range(-60, 200));
    const f0hex = (r, g, b) => (Math.round(r * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(b * 255);
    const metal = f0hex(...V.f0);
    const rocas = islas > 0 ? [V.islaN, 'bloques de escoria pulida'] : ['monolitos de metal solidificado'];
    if (civ >= 2) rocas.push(civ >= 4 ? 'torres flotantes de espejo' : 'cupulas sobre balsas');
    if (civ === 1) rocas.push('ruinas de balsas varadas');
    const civColor = vid === 'oro' || vid === 'cobre' ? rng.pick([col(0.55, 0.8, 0.7), 0xe8f0ff]) : rng.pick([col(0.11, 0.95, 0.65), col(0.92, 0.7, 0.72), col(0.5, 0.85, 0.65)]);
    return {
      meta: {
        temperatura: temp,
        gravedad: +rng.range(0.7, 1.7).toFixed(2),
        duracionDia: +rng.range(8, 50).toFixed(1),
        habitabilidad: Math.round(rng.range(2, 18)),
        radioKm,
        civilizacion: civ,
        atmosfera: vid === 'negro' ? 'casi inexistente; huele a tormenta lejana' : 'vapor metálico finísimo que hace brillar los atardeceres',
        descripcion: [
          'Un océano de ' + V.nombre.toLowerCase() + ' cubre {nombre} de polo a polo, tan liso que las estrellas se ven dos veces: arriba y abajo.',
          'Desde órbita parece una canica de feria: refleja el sol, la nebulosa y, si te asomas lo suficiente, también tu nave saludando.',
          'Las mareas son lentas y pesadas; cada ola tarda horas en cruzar el horizonte y nadie tiene prisa por verla llegar.',
          'Cuando cae un meteorito, los anillos que dibuja en {lugar} tardan días en desaparecer, como un aplauso que se apaga despacio.',
          'Los navegantes dicen que en este planeta no se pierde nadie: basta con mirar abajo para ver el mapa del cielo.',
          'Hay quien jura que, en las noches sin viento, el planeta entero hace de espejo de tocador para la nebulosa.',
          'Las islas que flotan en el metal se mueven como hojas en un estanque, y nunca están dos veces en el mismo sitio.',
        ],
        lugares: ['el Mar Bruñido', 'la Isla Herrumbre', 'el Remolino de Plata', 'la Bahía del Reflejo', 'el Atolón de Escoria', 'el Ojo Quieto', 'el Estrecho de los Anillos'],
        leyendas: [
          'Dicen que en {lugar} el reflejo va un segundo por detrás de la realidad, y que los más rápidos pueden ver lo que acaban de hacer.',
          'Una vieja historia cuenta que un caballero perdió aquí su armadura y que el planeta, por cortesía, se la sigue puliendo.',
          'Sputnik se pasa horas mirando el planeta; el ordenador sospecha que ve algo que nosotros no.',
          'En {lugar} hay un remolino que gira al revés que todos los demás. Nadie sabe si es un error o una opinión.',
          'Se cuenta que quien mira {lugar} al amanecer ve su reflejo con el peinado que siempre quiso.',
        ],
        civFrases: [
          'Sus habitantes viven en balsas de cerámica que flotan sobre el metal, y navegan remando con cucharas gigantes.',
          'Las ciudades flotantes se reúnen una vez al año en {lugar}; desde órbita parece un tablero de juego con todas las fichas en el centro.',
          'Han aprendido a leer las ondas del metal como quien lee un periódico: las grandes noticias llegan en olas lentas.',
          'Fabrican telescopios sin lentes: basta con apuntar al suelo y esperar a que el cielo pase por debajo.',
          'Su deporte favorito es hacer saltar piedras planas sobre el metal; el récord está en cuarenta y dos rebotes y una ovación.',
        ],
        extras: {
          'Variante': V.nombre,
          'Reflectancia': `${Math.round((V.f0[0] + V.f0[1] + V.f0[2]) / 3 * 100)} %`,
          'Profundidad media': `${fmt(rng.range(20, 900))} m`,
          'Superficie emergida': `${Math.round(islas * 40)} %`,
        },
        superficie: {
          caminable: islas > 0.05,
          plataforma: islas > 0.05 ? null : 'balsas de cerámica sobre el metal líquido',
          suelo: islas > 0.05 ? (vid === 'mercurio' ? 'cinabrio' : vid === 'cobre' ? 'roca con verdín' : 'escoria metálica') : 'metal líquido',
          paleta: [metal, V.isla[0], V.isla[1], col(nebH, 0.4, 0.75)],
          rugosidad: +rng.range(0.15, 0.4).toFixed(2),
          relieve: +rng.range(0.1, 0.35).toFixed(2),
          biomas: ['mar de metal', islas > 0 ? V.islaN : 'calma especular', rng.pick(['bahía de anillos', 'remolinos plateados', 'playa de escoria'])],
          liquido: { tipo: V.nombre.toLowerCase(), color: metal, nivel: islas > 0 ? +(0.75 - islas * 0.5).toFixed(2) : 0.95 },
          cielo: { dia: col(nebH, 0.35, 0.3), horizonte: col(nebH, 0.5, 0.6), noche: col(nebH, 0.6, 0.06), estrellasDeDia: true },
          niebla: { color: col(nebH, 0.25, 0.7), densidad: +rng.range(0.03, 0.15).toFixed(2) },
          luzAmbiente: col(nebH, 0.3, 0.35),
          emisivo: V.glow ? { color: 0xff8a2a, intensidad: 0.5 } : null,
          flora: [],
          rocas,
          particulas: ['chispas de luz reflejada'],
          clima: ['niebla de vapor metálico'],
          sonido: ['chapoteo pesado', 'silencio de estanque'],
          fauna: rng.chance(0.3) ? ['flotantes de vidrio'] : ['ninguna'],
          vida: 0.05,
        },
      },
      visual: {
        variante: vid,
        f0: V.f0,
        isla: V.isla,
        islas,
        glow: V.glow,
        irid: V.irid ? 1 : 0,
        neb: [col(nebH, 0.75, 0.5), col(neb2H, 0.7, 0.45), col(nebH + 0.05, 0.5, 0.7)],
        galaxy: rng.dir(),
        waves: Array.from({ length: 8 }, () => [...rng.dir(), rng.range(6, 22), rng.range(0.08, 0.3) * rng.sign(), rng.range(0.4, 1.0)]),
        waveAmp: rng.range(0.035, 0.07),
        drops: rng.int(2, 4),
        civColor,
        atmo: vid === 'negro' || rng.chance(0.4) ? null : { color: col(nebH, 0.4, 0.7), strength: rng.range(0.25, 0.4), shell: 1.06 },
        rings: 0.2,
        ringHue: nebH,
        spin: rng.range(0.02, 0.05),
        seedOff: [rng.range(-40, 40), rng.range(-40, 40), rng.range(-40, 40)],
      },
    };
  },

  build(v, ctx) {
    const { THREE } = ctx;
    const C = (h) => new THREE.Color(h);
    const seg = ctx.detail.seg;
    const VERT = /* glsl */`
varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vWorldN;varying vec3 vM0;varying vec3 vM1;varying vec3 vM2;
void main(){
  vObj=position;vWorldN=normalize(mat3(modelMatrix)*normal);
  vM0=modelMatrix[0].xyz;vM1=modelMatrix[1].xyz;vM2=modelMatrix[2].xyz;
  vec4 w=modelMatrix*vec4(position,1.0);vWorldPos=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
    const FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform vec3 uSeed;
uniform vec3 uF0;uniform vec3 uIsA;uniform vec3 uIsB;uniform float uIslas;uniform float uGlow;uniform float uIrid;
uniform vec3 uNeb0;uniform vec3 uNeb1;uniform vec3 uNeb2;uniform vec3 uGal;
uniform vec4 uWv[8];uniform vec4 uWk[8];uniform float uWaveAmp;uniform float uDrops;
uniform float uCiv;uniform vec3 uCivColor;uniform int uOct;
varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vWorldN;varying vec3 vM0;varying vec3 vM1;varying vec3 vM2;
${ctx.NOISE_GLSL}
${ctx.CITY_GLSL}
vec3 sky(vec3 R,vec3 L,float n1,float n2){
  float s=max(dot(R,L),0.0);n1=n1*0.5+0.5;n2=n2*0.5+0.5;
  float g=dot(R,uGal);
  float band=exp(-g*g*28.0)*(0.55+0.45*n2);
  vec3 c=vec3(0.006,0.005,0.012);
  c+=uNeb0*smoothstep(0.42,0.85,n1)*0.55;
  c+=uNeb1*smoothstep(0.55,0.9,n2)*0.35*n1;
  c+=uNeb2*band*0.6;
  c+=mix(uNeb2,uLightColor,0.6)*pow(max(0.5+0.5*dot(R,L),0.0),3.0)*0.18;
  vec3 cell=floor(R*130.0);vec3 st=hash33(cell);
  float star=smoothstep(0.35,0.0,length(fract(R*130.0)-st))*step(0.86,st.x);
  c+=vec3(0.9,0.88,1.0)*star*(0.5+band*1.5);
  c+=uLightColor*(pow(max(s,0.0),2200.0)*40.0+pow(max(s,0.0),300.0)*3.0+pow(max(s,0.0),24.0)*0.35+pow(max(s,0.0),4.0)*0.06);
  return c;
}
vec3 film(float x){return 0.5+0.5*cos(6.28318*(x+vec3(0.0,0.33,0.67)));}
void main(){
  vec3 n=normalize(vObj);
  mat3 M=mat3(vM0,vM1,vM2);
  // ondas lentas (gradiente analítico) en espacio objeto
  vec3 g=vec3(0.0);
  for(int i=0;i<8;i++){
    vec4 w=uWv[i];vec4 k=uWk[i];
    float ph=k.x*dot(n,w.xyz)-k.y*uTime+w.w;
    g+=w.xyz*(k.z*k.x*cos(ph));
  }
  g*=uWaveAmp/8.0;
  // gotas: anillos que se expanden y se apagan
  for(int j=uMxCero;j<4;j++){
    if(float(j)>=uDrops)break;
    float per=26.0+float(j)*7.0;
    float tt=uTime+float(j)*11.3;
    float cyc=floor(tt/per);float age=tt-cyc*per;
    vec3 c=normalize(hash33(vec3(cyc,float(j)*7.1,3.3)+uSeed)*2.0-1.0);
    float d=acos(clamp(dot(n,c),-1.0,1.0));
    float x=d-age*0.012;
    float env=exp(-x*x*900.0)*exp(-age*0.09)*smoothstep(0.0,1.0,age);
    vec3 td=normalize(c-n*dot(n,c)+1e-5);
    g+=-td*cos(x*260.0)*env*0.35;
  }
  // islas de óxido
  float is=fbm(n*2.1+uSeed,uOct)*0.5+0.5;
  float isl=uIslas>0.0?smoothstep(0.72-uIslas*0.3,0.74-uIslas*0.3,is):0.0;
  float shore=uIslas>0.0?smoothstep(0.62-uIslas*0.3,0.72-uIslas*0.3,is)*(1.0-isl):0.0;
  g*=1.0-isl;g*=1.0-shore*0.6;
  vec3 no=normalize(n-(g-n*dot(g,n)));
  vec3 N=normalize(M*no);
  vec3 Ng=normalize(vWorldN);
  vec3 L=normalize(uLightDir);
  vec3 V=normalize(cameraPosition-vWorldPos);
  float NdV=max(dot(N,V),0.0);
  vec3 R=reflect(-V,N);
  // n1 y n2: nebulosas reflejadas; ir: irisado; tr: calor del metal fundido; rr: relieve de las islas
  ${ctx.ruidosGLSL([['n1', 'R*1.4+uSeed*0.05', 4], ['n2', 'R*3.2-uSeed*0.04', 3], ['ir', 'n*3.0+uSeed', 2, '', 'uIrid>0.5'], ['tr', 'n*9.0+vec3(uTime*0.03)', 3, '', 'uGlow>0.5'], ['rr', 'n*14.0+uSeed', 3, '', 'isl>0.0||shore>0.0']])}
  vec3 F0=uF0;
  if(uIrid>0.5)F0=mix(F0,film(0.15+NdV*0.9+ir*0.4)*0.9,0.75);
  vec3 F=F0+(1.0-F0)*pow(max(1.0-NdV,0.0),5.0);
  float dayG=smoothstep(-0.2,0.15,dot(Ng,L));
  vec3 env=sky(R,L,n1,n2);
  // el propio planeta tapa el sol en su cara nocturna
  env*=mix(0.55,1.0,dayG);
  vec3 col=env*F;
  // oro/cobre fundido: brillo de calor en los valles de las olas
  col+=vec3(1.0,0.42,0.1)*uGlow*smoothstep(0.02,0.0,length(g)*0.0+0.02-abs(dot(g,g))*40.0)*0.0;
  if(uGlow>0.5){col+=vec3(1.0,0.45,0.12)*smoothstep(0.6,0.85,tr*0.5+0.5)*0.18*(1.0-dayG*0.6);}
  // islas: superficie mate con relieve
  if(isl>0.0||shore>0.0){
    rr=rr*0.5+0.5;
    vec3 ic=mix(uIsA,uIsB,rr);
    float lam=max(dot(Ng,L),0.0);
    vec3 ilit=ic*(lam*uLightColor*(0.75+0.5*rr)+0.02);
    col=mix(col,ilit,isl);
    col+=uIsB*shore*0.04*lam;
  }
  // civilización: ciudades en las islas y balsas flotantes
  float night=1.0-smoothstep(-0.12,0.12,dot(Ng,L));
  float cityI=civLights(n,uCiv,uSeed*0.3)*isl;
  vec3 vr=voronoi(n*34.0+uSeed);
  float raft=smoothstep(0.12,0.06,vr.x)*step(1.0-uCiv*0.07,vr.z)*step(1.5,uCiv)*(1.0-isl);
  col=mix(col,vec3(0.5,0.48,0.52)*max(dot(Ng,L),0.0)*uLightColor,raft*0.8);
  col+=uCivColor*(cityI*1.3+raft*1.1)*night;
  col+=uCivColor*raft*0.15;
  gl_FragColor=vec4(col,1.0);
  #include <colorspace_fragment>
}`;
    const wv = [], wk = [];
    for (const w of v.waves) {
      const d = new THREE.Vector3(w[0], w[1], w[2]).normalize();
      wv.push(new THREE.Vector4(d.x, d.y, d.z, w[3] * 0.37));
      wk.push(new THREE.Vector4(w[3], w[4], w[5], 0));
    }
    const geo = ctx.track(new THREE.SphereGeometry(1, seg, seg / 2));
    const mat = ctx.track(new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      uniforms: {
        uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime, uSeed: { value: new THREE.Vector3(...v.seedOff) },
        uF0: { value: new THREE.Vector3(...v.f0) }, uIsA: { value: C(v.isla[0]) }, uIsB: { value: C(v.isla[1]) }, uIslas: { value: v.islas }, uGlow: { value: v.glow }, uIrid: { value: v.irid },
        uNeb0: { value: C(v.neb[0]) }, uNeb1: { value: C(v.neb[1]) }, uNeb2: { value: C(v.neb[2]) }, uGal: { value: new THREE.Vector3(...v.galaxy).normalize() },
        uWv: { value: wv }, uWk: { value: wk }, uWaveAmp: { value: v.waveAmp }, uDrops: { value: v.drops },
        uCiv: { value: v.civ }, uCivColor: { value: C(v.civColor) }, uOct: { value: Math.min(ctx.detail.oct, 5) },
      },
    }));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'mar-de-metal';
    const root = new THREE.Group();
    root.add(mesh);
    return { root, mesh };
  },
};
