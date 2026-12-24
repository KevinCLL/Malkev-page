// Mundo ferrofluido · equipo G («física imposible»)
// Un océano negro y brillante de fluido magnético. Donde el campo es intenso (casquetes alrededor de
// los polos magnéticos y algunas anomalías) el fluido se eriza en púas: miles de conos instanciados en
// una red de Fibonacci (cuasi hexagonal, como la inestabilidad de Rosensweig real) cuya altura, anchura
// e inclinación se calculan en el vértice a partir de un campo dipolar con patrones que viajan despacio
// (anillos, espirales o racimos). Reflejos nítidos de un entorno procedural (sol, estrellas, banda de
// nebulosa) con película fina iridiscente, auroras en los polos magnéticos y fuego de San Telmo en las
// puntas de noche.

function hsl(h, s, l) {
  h = ((h % 1) + 1) % 1; s = Math.min(1, Math.max(0, s)); l = Math.min(1, Math.max(0, l));
  const a = s * Math.min(l, 1 - l);
  const f = (n) => { const k = (n + h * 12) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return (Math.round(f(0) * 255) << 16) | (Math.round(f(8) * 255) << 8) | Math.round(f(4) * 255);
}

const VARIANTES = [
  {
    id: 'negro', nombre: 'Negro clásico', peso: 4, metal: 0, film: 0.38,
    paletas: [
      { base: [0.7, 0.2, 0.025], f0: [0.66, 0.1, 0.07], aur: [0.42, 0.85, 0.55], aur2: [0.78, 0.8, 0.6], isla: [0.07, 0.25, 0.12], isla2: [0.05, 0.35, 0.20], civ: [0.1, 0.9, 0.7] },
      { base: [0.62, 0.15, 0.03], f0: [0.6, 0.1, 0.07], aur: [0.76, 0.8, 0.62], aur2: [0.52, 0.85, 0.6], isla: [0.6, 0.08, 0.12], isla2: [0.08, 0.3, 0.21], civ: [0.55, 0.7, 0.75] },
    ],
  },
  {
    id: 'petroleo', nombre: 'Azul petróleo', peso: 3, metal: 0, film: 0.6,
    paletas: [
      { base: [0.54, 0.75, 0.045], f0: [0.53, 0.5, 0.08], aur: [0.47, 0.9, 0.55], aur2: [0.62, 0.85, 0.62], isla: [0.08, 0.2, 0.14], isla2: [0.12, 0.3, 0.22], civ: [0.12, 0.9, 0.7] },
      { base: [0.58, 0.7, 0.05], f0: [0.56, 0.5, 0.09], aur: [0.5, 0.85, 0.58], aur2: [0.8, 0.75, 0.64], isla: [0.55, 0.12, 0.14], isla2: [0.1, 0.25, 0.24], civ: [0.14, 0.85, 0.72] },
    ],
  },
  {
    id: 'oro', nombre: 'Oro líquido', peso: 2, metal: 1, film: 0.15,
    paletas: [
      { base: [0.11, 0.6, 0.04], f0: [0.11, 0.85, 0.62], aur: [0.72, 0.8, 0.62], aur2: [0.52, 0.8, 0.6], isla: [0.08, 0.15, 0.12], isla2: [0.1, 0.25, 0.25], civ: [0.6, 0.6, 0.78] },
      { base: [0.09, 0.6, 0.035], f0: [0.095, 0.8, 0.6], aur: [0.82, 0.75, 0.64], aur2: [0.6, 0.8, 0.62], isla: [0.05, 0.12, 0.11], isla2: [0.08, 0.2, 0.22], civ: [0.75, 0.6, 0.8] },
    ],
  },
  {
    id: 'magenta', nombre: 'Magenta', peso: 3, metal: 1, film: 0.3,
    paletas: [
      { base: [0.9, 0.7, 0.04], f0: [0.89, 0.55, 0.45], aur: [0.8, 0.85, 0.62], aur2: [0.55, 0.8, 0.62], isla: [0.8, 0.12, 0.11], isla2: [0.75, 0.15, 0.21], civ: [0.12, 0.85, 0.72] },
      { base: [0.83, 0.65, 0.04], f0: [0.82, 0.5, 0.45], aur: [0.92, 0.8, 0.65], aur2: [0.7, 0.8, 0.62], isla: [0.72, 0.1, 0.10], isla2: [0.95, 0.12, 0.20], civ: [0.5, 0.75, 0.75] },
    ],
  },
];
const PATRONES = ['Anillos concéntricos', 'Espirales', 'Racimos'];

function paleta(rng, P) {
  const dh = rng.range(-0.015, 0.015);
  const out = {};
  for (const [k, [h, s, l]] of Object.entries(P)) out[k] = hsl(h + dh, s, l);
  return out;
}

const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

// Campo magnético: casquetes polares con un patrón que viaja + anomalías puntuales. d unitario (objeto).
const FIELD_GLSL = /* glsl */`
uniform vec3 uMagAxis;uniform float uCapLo;uniform float uPattern;uniform vec4 uAnom[3];
float field(vec3 d,float t){
  float c=dot(d,uMagAxis);float ac=abs(c);
  float cap=smoothstep(uCapLo,uCapLo+0.28,ac);
  float th=acos(clamp(ac,0.0,1.0));
  vec3 e1=normalize(cross(uMagAxis,abs(uMagAxis.y)<0.9?vec3(0.0,1.0,0.0):vec3(1.0,0.0,0.0)));
  vec3 e2=cross(uMagAxis,e1);
  float ph=atan(dot(d,e2),dot(d,e1)+1e-7);
  float wave;
  if(uPattern<0.5)wave=0.5+0.5*sin(th*24.0-t*0.32);
  else if(uPattern<1.5)wave=0.5+0.5*sin(th*18.0+ph*3.0*sign(c)-t*0.28);
  else wave=0.5+0.5*sin(ph*6.0+t*0.1+th*5.0)*sin(th*15.0-t*0.18);
  float f=cap*(0.4+0.6*wave);
  for(int i=0;i<3;i++){
    float a=dot(d,uAnom[i].xyz);
    float r=1.0-a;
    float ring=0.65+0.35*sin(sqrt(max(r,0.0))*90.0-t*0.5+float(i)*2.1);
    f=max(f,uAnom[i].w*(1.0-smoothstep(0.004,0.016,r))*ring);
  }
  return f;
}
float mound(vec3 d,float t){return 0.012*smoothstep(0.12,1.0,field(d,t));}
`;

// Sombreado del fluido: base casi negra, reflejo de un entorno procedural, Fresnel y película fina.
const FLUID_GLSL = /* glsl */`
uniform vec3 uBase;uniform vec3 uF0;uniform float uFilm;uniform vec3 uAur;uniform vec3 uAur2;
vec3 envMap(vec3 R,vec3 L,float lit){
  float sd=max(dot(R,L),0.0);
  vec3 sun=uLightColor*(pow(max(sd,0.0),900.0)*260.0+pow(max(sd,0.0),110.0)*11.0+pow(max(sd,0.0),16.0)*0.5)*lit;
  // cielo: banda de nebulosa violeta y turquesa, como el que se ve desde la nave
  float band=exp(-pow(abs(dot(R,normalize(vec3(0.35,1.0,0.25)))*2.2),2.0));
  float wv=0.5+0.5*sin(R.x*3.1+R.z*2.3+sin(R.y*4.0+R.x*1.7));
  vec3 sky=vec3(0.05,0.036,0.1)+mix(vec3(0.95,0.26,1.35),vec3(0.16,0.9,1.15),wv)*band*1.5;
  sky+=vec3(0.32,0.18,0.6)*pow(max(1.0-abs(R.y),0.0),3.0);
  // un gran difusor de luz sobre el hombro del sol: dibuja la forma de cada púa y de cada onda
  float dif=dot(R,normalize(L+vec3(0.15,0.95,0.1)));
  sky+=vec3(2.6,2.35,3.1)*smoothstep(0.7,0.9,dif)*(0.15+0.85*lit);
  vec3 cell=floor(R*70.0);
  float st=step(0.986,hash13(cell))*smoothstep(0.42,0.0,length(fract(R*70.0)-0.5));
  return sky+sun+vec3(0.9,0.88,1.0)*st*0.9;
}
vec3 shadeFluid(vec3 N,vec3 V,vec3 L,float lit,float film){
  float NV=max(dot(N,V),0.0);
  vec3 R=reflect(-V,N);
  vec3 F=uF0+(1.0-uF0)*pow(max(1.0-NV,0.0),5.0);
  vec3 irid=0.5+0.5*cos(6.2831*(film*(1.3+0.7*NV)+vec3(0.0,0.33,0.67)));
  F*=mix(vec3(1.0),irid*1.5,uFilm*(0.35+0.65*pow(max(1.0-NV,0.0),1.5)));
  vec3 col=envMap(R,L,lit)*F;
  col+=uBase*(0.25+0.75*max(dot(N,L),0.0)*lit)*uLightColor;
  return col;
}
`;

export default {
  id: 'ferrofluido',
  nombre: 'Mundo ferrofluido',
  familia: 'extremo',
  zonas: ['interior', 'habitable'],
  peso: 7,
  descripcionCorta: 'Un océano negro de fluido magnético que se eriza en púas hacia sus polos.',
  epitetos: ['Erizado', 'Magnético', 'de Azabache', 'Espinoso', 'Polar', 'del Imán', 'Brillante', 'de Tinta Viva'],
  radioKm: [2500, 9000],
  lunas: [0, 3],
  lunaPesos: { metalica: 3, rocosa: 3, cristal: 1, helada: 1 },
  civilizacion: [42, 20, 15, 12, 7, 4],

  spec(rng, base) {
    const V = rng.weighted(VARIANTES.map(v => [v, v.peso]));
    const P = paleta(rng, rng.pick(V.paletas));
    const pattern = rng.int(0, 2);
    const tiltM = rng.range(0.55, 1.25), azM = rng.range(0, Math.PI * 2);
    const magAxis = [Math.sin(tiltM) * Math.cos(azM), Math.cos(tiltM), Math.sin(tiltM) * Math.sin(azM)];
    const capLo = rng.range(0.3, 0.52);
    const anomalies = [];
    const nAn = rng.int(1, 3);
    for (let i = 0; i < 3; i++) {
      let d = rng.dir();
      for (let k = 0; k < 8 && Math.abs(d[0] * magAxis[0] + d[1] * magAxis[1] + d[2] * magAxis[2]) > capLo - 0.1; k++) d = rng.dir();
      anomalies.push([...d, i < nAn ? rng.range(0.75, 1) : 0]);
    }
    const spikeH = rng.range(0.12, 0.19);
    const land = rng.range(0.0, 0.18);
    const temperatura = Math.round(rng.range(-40, 60));
    const campo = Math.round(rng.range(18, 95));

    const visual = {
      variante: V.id, pal: P, metal: V.metal, film: V.film * rng.range(0.8, 1.2),
      pattern, magAxis, capLo, anomalies, spikeH, spikeR: rng.range(0.032, 0.04), lean: rng.range(0.18, 0.42),
      land, seedOff: [rng.range(-40, 40), rng.range(-40, 40), rng.range(-40, 40)],
      atmo: { color: P.aur, strength: 0.09, shell: 1.08 },
      rings: 0.12,
      ringHue: rng.range(0.6, 0.8),
      spin: rng.range(0.03, 0.08),
      civColor: P.civ,
    };

    const meta = {
      temperatura,
      gravedad: +rng.range(0.7, 1.4).toFixed(2),
      duracionDia: +rng.range(9, 40).toFixed(1),
      habitabilidad: rng.int(3, 18),
      atmosfera: rng.pick(['fina y ionizada, con olor a tormenta', 'de nitrógeno y argón, cargada de electricidad estática', 'limpia y fría, siempre al borde de la aurora']),
      descripcion: [
        'Un océano negro como la tinta cubre {nombre}; cuando el campo magnético se tensa, la superficie se eriza en bosques de púas que brillan como cromo.',
        'Cerca de los polos el fluido se levanta en espinas de cientos de metros, tan ordenadas que parecen colocadas con escuadra y cartabón.',
        'Las púas crecen, se inclinan y se apagan siguiendo el pulso magnético del planeta; visto desde órbita, parece que el mundo respira.',
        'Su superficie refleja las estrellas tan bien que los navegantes se orientan mirando hacia abajo.',
        'Una película finísima tiñe el océano de arcoíris cuando el sol lo roza; el resto del tiempo es negro, muy negro, elegantemente negro.',
        'En {lugar} el campo es tan intenso que las espinas forman anillos que se alejan despacio, como ondas en un estanque que no termina de congelarse.',
        'Los imanes de la nave se ponen de punta cada vez que pasamos cerca; en la cocina faltan ya tres cucharas.',
      ],
      lugares: ['el Polo Erizado', 'la Corona Norte', 'el Mar de Azabache', 'el Archipiélago de Magnetita', 'la Anomalía de los Cien Anillos', 'el Estrecho Espejo', 'la Bahía de las Agujas'],
      leyendas: [
        'Dicen que si dejas caer una brújula en {lugar}, el océano te la devuelve girando, como quien devuelve una moneda.',
        'Una vieja balada asegura que, cada mil años, las púas del polo dibujan el mapa exacto de las estrellas.',
        'Los pescadores juran que algo enorme y magnético nada bajo {lugar}: las brújulas lo siguen como girasoles.',
        'Hubo una vez un concurso de esculturas de fluido. Ganó una tetera perfecta que duró once segundos.',
        'En las noches de aurora, el océano refleja el cielo tan bien que nadie sabe dónde termina uno y empieza el otro.',
      ],
      civFrases: [
        'Sus ciudades flotan sobre plataformas de cerámica y se desplazan con imanes, como fichas sobre un tablero con truco.',
        'Cultivan esculturas: moldean el fluido con campos magnéticos y lo dejan solidificar en torres negras y relucientes.',
        'Se saludan enseñando la brújula; quien la tiene más quieta invita a la siguiente ronda.',
        'Han levantado anillos superconductores en los polos que dirigen las púas como un director de orquesta.',
        'Navegan en barcos de vidrio, porque cualquier clavo acabaría saliendo disparado hacia el polo.',
      ],
      extras: {
        Variante: V.nombre,
        'Campo en los polos': `${campo} mT`,
        'Altura de las púas': `${fmt(spikeH * rng.range(2600, 3400))} m`,
        'Patrón': PATRONES[pattern],
      },
      superficie: {
        caminable: true,
        plataforma: null,
        suelo: 'magnetita',
        paleta: [P.base, P.isla, P.isla2, hsl(0.07, 0.2, 0.55)],
        rugosidad: 0.35,
        relieve: 0.25,
        biomas: ['océano de ferrofluido', 'bosque de púas', 'archipiélago de magnetita', 'playas de limaduras'],
        liquido: { tipo: 'ferrofluido', color: P.base, nivel: +(0.75 - land).toFixed(2) },
        cielo: { dia: hsl(0.62, 0.35, 0.42), horizonte: hsl(0.6, 0.25, 0.7), noche: 0x04040c, estrellasDeDia: false },
        niebla: { color: hsl(0.62, 0.2, 0.55), densidad: 0.15 },
        luzAmbiente: hsl(0.65, 0.25, 0.22),
        emisivo: { color: P.aur, intensidad: 0.4 },
        flora: ['líquenes de hierro'],
        rocas: ['agujas de ferrofluido', 'rocas de magnetita', 'columnas negras de fluido solidificado'],
        estructuras: ['plataformas flotantes con cúpulas', 'torres de fluido solidificado', 'antenas superconductoras'],
        particulas: ['chispas', 'polvo de hierro'],
        clima: ['auroras', 'viento salino', 'tormentas magnéticas'],
        sonido: ['zumbido magnético', 'chasquido de púas', 'oleaje espeso'],
        fauna: ['cangrejos de hierro (reptantes)', 'peces imán (marinos)'],
        vida: 0.12,
      },
    };
    return { meta, visual };
  },

  build(v, ctx) {
    const { THREE } = ctx;
    const nivel = ctx.detail.nivel;
    const P = v.pal;
    const C = (h) => new THREE.Color(h);
    const oct = Math.min(ctx.detail.oct, 5);
    const magAxis = new THREE.Vector3(...v.magAxis).normalize();
    const shared = {
      uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime,
      uMagAxis: { value: magAxis }, uCapLo: { value: v.capLo }, uPattern: { value: v.pattern },
      uAnom: { value: v.anomalies.map(a => new THREE.Vector4(a[0], a[1], a[2], a[3])) },
      uBase: { value: C(P.base) }, uF0: { value: C(P.f0) }, uFilm: { value: v.film },
      uAur: { value: C(P.aur) }, uAur2: { value: C(P.aur2) },
      uSeedOff: { value: new THREE.Vector3(...v.seedOff) }, uCiv: { value: v.civ }, uCivColor: { value: C(v.civColor) },
      uLand: { value: v.land }, uIsla: { value: C(P.isla) }, uIsla2: { value: C(P.isla2) },
    };
    const uRot = { value: new THREE.Matrix3() };

    /* ---------------- Océano ---------------- */
    const seg = ctx.detail.seg;
    const geo = ctx.track(new THREE.SphereGeometry(1, seg, seg / 2));
    const oceanMat = ctx.track(new THREE.ShaderMaterial({
      vertexShader: /* glsl */`
        uniform float uTime;
        varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vWorldN;
        ${FIELD_GLSL}
        void main(){
          vec3 d=normalize(position);
          vec3 p=d*(1.0+mound(d,uTime));
          vObj=p;
          vWorldN=normalize(mat3(modelMatrix)*d);
          vec4 w=modelMatrix*vec4(p,1.0);vWorldPos=w.xyz;
          gl_Position=projectionMatrix*viewMatrix*w;
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform mat3 uRot;
        uniform vec3 uSeedOff;uniform float uCiv;uniform vec3 uCivColor;uniform float uLand;uniform vec3 uIsla;uniform vec3 uIsla2;
        varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vWorldN;
        ${ctx.NOISE_GLSL}${ctx.LIGHT_GLSL}${ctx.CITY_GLSL}${FIELD_GLSL}${FLUID_GLSL}
        float isla(float hl,float f){return smoothstep(0.68-uLand*0.5,0.695-uLand*0.5,hl*0.5+0.5)*(1.0-smoothstep(0.1,0.4,f));}
        void main(){
          vec3 n=normalize(vObj);
          vec3 N=normalize(vWorldN);
          vec3 L=normalize(uLightDir);
          vec3 V=normalize(cameraPosition-vWorldPos);
          float mu=dot(N,L);
          float lit=smoothstep(-0.08,0.1,mu);
          float f=field(n,uTime);
          // islas de magnetita
          vec3 t1=normalize(cross(n,abs(n.y)<0.9?vec3(0.0,1.0,0.0):vec3(1.0,0.0,0.0))),t2=cross(n,t1);
          const float e=0.004;vec3 n1=normalize(n+t1*e),n2=normalize(n+t2*e),a=vec3(0.0),b=vec3(0.0);
          ${ctx.ruidosGLSL([['hl', 'n*1.6+uSeedOff', oct], ['fi', 'n*3.2+uSeedOff*0.1+vec3(uTime*0.01)'], ...[['x', 'n'], ['y', 'n1'], ['z', 'n2']].flatMap(([k, p]) => [[`a.${k}`, `${p}*14.0+vec3(0.0,uTime*0.04,0.0)`], [`b.${k}`, `${p}*31.0-vec3(uTime*0.05,0.0,0.0)`]]), ['g', 'n*9.0+uSeedOff', 3, '', 'isla(hl,f)>0.0']])}
          float land=isla(hl,f);
          // superficie del fluido: ondas finas (su altura en el punto y a un paso hacia cada lado), más tensas donde hay campo
          vec3 h=a*0.5+b*0.22,gw=uRot*((t1*(h.y-h.x)+t2*(h.z-h.x))/e);gw-=N*dot(gw,N);
          vec3 Nf=normalize(N-(0.0022+0.0025*(1.0-f))*gw);
          float film=0.55+0.45*fi;
          vec3 col=shadeFluid(Nf,V,L,lit,film);
          // halo de aurora reflejado y óvalo auroral alrededor de los polos magnéticos
          float c=abs(dot(n,uMagAxis));
          float oval=exp(-pow(abs((c-0.955)/0.02),2.0));
          float night=nightTerm(N,L);
          col+=mix(uAur,uAur2,0.5+0.5*sin(uTime*0.2+n.x*8.0))*oval*(0.12+0.55*night);
          col+=uAur*smoothstep(0.86,0.99,c)*pow(max(1.0-max(dot(Nf,V),0.0),0.0),3.0)*0.35*(0.3+0.7*night);
          // tierra
          if(land>0.0){
            vec3 alb=mix(uIsla,uIsla2,g*0.5+0.5);
            vec3 lc=alb*(max(dot(N,L),0.0)*uLightColor+0.02);
            vec3 H=normalize(L+V);
            lc+=uLightColor*pow(max(dot(N,H),0.0),40.0)*0.15*lit;
            lc+=uCivColor*civLights(n,uCiv,uSeedOff)*night*1.3;
            col=mix(col,lc,land);
          }
          // plataformas flotantes en niveles altos
          if(uCiv>2.5){
            vec3 vo=voronoi(n*38.0+uSeedOff);
            float plat=smoothstep(0.08,0.0,vo.x)*step(0.86,vo.z)*(1.0-land)*(1.0-smoothstep(0.05,0.3,f));
            col+=uCivColor*plat*night*(uCiv>3.5?1.4:0.9);
          }
          gl_FragColor=vec4(col,1.0);
          #include <colorspace_fragment>
        }`,
      uniforms: { ...shared, uRot },
    }));
    const ocean = new THREE.Mesh(geo, oceanMat);
    ocean.name = 'superficie';

    /* ---------------- Púas (instanciadas) ---------------- */
    const R = nivel === 'baja' ? v.spikeR * 1.35 : v.spikeR;
    const spacing = R * 1.9;
    const H = nivel === 'baja' ? v.spikeH * 1.15 : v.spikeH;
    const N = Math.round(4 * Math.PI / (spacing * spacing));
    const dirs = [];
    const ga = Math.PI * (3 - Math.sqrt(5));
    const an = v.anomalies.filter(a => a[3] > 0);
    // red de Fibonacci alineada con el eje magnético (púas ordenadas alrededor de los polos)
    const qAlign = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), magAxis);
    const tv = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      const y = 1 - 2 * (i + 0.5) / N, r = Math.sqrt(1 - y * y), ph = i * ga;
      tv.set(r * Math.cos(ph), y, r * Math.sin(ph)).applyQuaternion(qAlign);
      const c = Math.abs(tv.dot(magAxis));
      let keep = c > v.capLo + 0.02;
      for (const a of an) if (1 - (tv.x * a[0] + tv.y * a[1] + tv.z * a[2]) < 0.017) keep = true;
      if (keep) dirs.push(tv.x, tv.y, tv.z);
    }
    const count = dirs.length / 3;
    const radial = nivel === 'alta' ? 10 : nivel === 'media' ? 8 : 6;
    const rows = nivel === 'alta' ? 7 : nivel === 'media' ? 5 : 4;
    const prof = [];
    for (let i = 0; i <= rows; i++) {
      const y = Math.pow(i / rows, 1.25);
      prof.push(new THREE.Vector2(Math.max(0.0001, 1 - Math.sqrt(y)), y));
    }
    const spikeGeo = ctx.track(new THREE.LatheGeometry(prof, radial));
    const aRand = new Float32Array(count * 2);
    const rng = ctx.rng;
    for (let i = 0; i < count; i++) { aRand[i * 2] = rng(); aRand[i * 2 + 1] = rng(); }
    spikeGeo.setAttribute('aRand', new THREE.InstancedBufferAttribute(aRand, 2));
    const spikeMat = ctx.track(new THREE.ShaderMaterial({
      vertexShader: /* glsl */`
        attribute vec2 aRand;
        uniform float uTime;uniform float uSpikeH;uniform float uSpikeR;uniform float uLean;
        varying vec3 vWorldPos;varying vec3 vWorldN;varying vec3 vBaseN;varying float vTip;varying float vG;
        ${FIELD_GLSL}
        void main(){
          vec3 dir=normalize((instanceMatrix*vec4(0.0,1.0,0.0,0.0)).xyz);
          float g=smoothstep(0.16,1.0,field(dir,uTime));
          float H=uSpikeH*g*(0.7+0.6*aRand.x)*(0.88+0.12*sin(uTime*0.55+aRand.y*6.2831));
          float R=uSpikeR*(0.5+0.5*g);
          vec3 lp=vec3(position.x*R,position.y*H,position.z*R);
          vec3 ln=normalize(vec3(normal.x/R,normal.y/max(H,1e-4),normal.z/R));
          vec3 op=(instanceMatrix*vec4(lp,1.0)).xyz+dir*(1.0+mound(dir,uTime)-0.002);
          vec3 on=normalize((instanceMatrix*vec4(ln,0.0)).xyz);
          vec3 B=3.0*dot(dir,uMagAxis)*dir-uMagAxis;
          if(dot(B,dir)<0.0)B=-B;
          vec3 bt=B-dir*dot(B,dir);
          float bl=length(bt);
          if(bl>1e-4)bt/=max(bl,0.5);
          op+=bt*uLean*position.y*position.y*H*2.5;
          on=normalize(on-bt*uLean*position.y*1.2);
          vTip=position.y;vG=g;
          vec4 w=modelMatrix*vec4(op,1.0);vWorldPos=w.xyz;
          vWorldN=normalize(mat3(modelMatrix)*on);
          vBaseN=normalize(mat3(modelMatrix)*dir);
          gl_Position=projectionMatrix*viewMatrix*w;
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;
        varying vec3 vWorldPos;varying vec3 vWorldN;varying vec3 vBaseN;varying float vTip;varying float vG;
        ${ctx.NOISE_GLSL}${ctx.LIGHT_GLSL}${FLUID_GLSL}
        void main(){
          vec3 N=normalize(vWorldN);
          if(!gl_FrontFacing)N=-N;
          vec3 L=normalize(uLightDir);
          vec3 V=normalize(cameraPosition-vWorldPos);
          float mu=dot(normalize(vBaseN),L);
          float lit=smoothstep(-0.12,0.12,mu);
          float film=0.5+0.5*sin(vTip*5.0+vWorldPos.y*3.0);
          vec3 col=shadeFluid(N,V,L,lit,film);
          // fuego de San Telmo en las puntas (de noche)
          float night=1.0-lit;
          col+=mix(uAur2,vec3(1.0),0.3)*smoothstep(0.72,1.0,vTip)*vG*(0.08+0.9*night)*(0.7+0.3*sin(uTime*2.0+vWorldPos.x*40.0));
          gl_FragColor=vec4(col,1.0);
          #include <colorspace_fragment>
        }`,
      uniforms: { ...shared, uSpikeH: { value: H }, uSpikeR: { value: R }, uLean: { value: v.lean } },
    }));
    const spikes = new THREE.InstancedMesh(spikeGeo, spikeMat, Math.max(1, count));
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < count; i++) {
      tv.set(dirs[i * 3], dirs[i * 3 + 1], dirs[i * 3 + 2]);
      q.setFromUnitVectors(Y, tv);
      m4.makeRotationFromQuaternion(q);
      spikes.setMatrixAt(i, m4);
    }
    spikes.count = count;
    spikes.frustumCulled = false;
    spikes.name = 'puas';
    ocean.add(spikes);

    /* ---------------- Auroras (cortinas en los polos magnéticos) ---------------- */
    const aurSeg = nivel === 'alta' ? 96 : nivel === 'media' ? 64 : 32;
    const thA = Math.acos(0.955);
    const rA = Math.sin(thA) * 1.01, hA = 0.13;
    const curtainGeo = ctx.track(new THREE.CylinderGeometry(rA * 1.18, rA, hA, aurSeg, 1, true));
    curtainGeo.translate(0, Math.cos(thA) * 1.0 + hA / 2, 0);
    const curtainMat = ctx.track(new THREE.ShaderMaterial({
      vertexShader: /* glsl */`
        varying vec2 vUv;varying vec3 vWorldN;varying vec3 vWorldPos;
        void main(){vUv=uv;vWorldN=normalize(mat3(modelMatrix)*normalize(vec3(position.x,0.0,position.z)));
          vec4 w=modelMatrix*vec4(position,1.0);vWorldPos=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: /* glsl */`
        uniform vec3 uLightDir;uniform float uTime;uniform vec3 uAur;uniform vec3 uAur2;
        varying vec2 vUv;varying vec3 vWorldN;varying vec3 vWorldPos;
        float h1(float x){return fract(sin(x*127.1)*43758.5453);}
        float vn(float x){float i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);return mix(h1(i),h1(i+1.0),f);}
        void main(){
          float a=vUv.x*6.2831853;
          float rays=pow(abs(vn(vUv.x*70.0+uTime*0.6)),2.0)*0.7+pow(max(vn(vUv.x*23.0-uTime*0.25),0.0),3.0)*0.8;
          float fold=0.6+0.4*sin(a*5.0+uTime*0.15);
          float v=vUv.y;
          float k=smoothstep(0.0,0.18,v)*(1.0-smoothstep(0.35,1.0,v))*rays*fold;
          float night=1.0-smoothstep(-0.25,0.25,dot(normalize(vWorldN),normalize(uLightDir)));
          vec3 c=mix(uAur,uAur2,smoothstep(0.15,0.9,v))*k*(0.15+0.85*night)*0.9;
          gl_FragColor=vec4(c,1.0);
          #include <colorspace_fragment>
        }`,
      uniforms: { uLightDir: ctx.uLightDir, uTime: ctx.uTime, uAur: shared.uAur, uAur2: shared.uAur2 },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }));
    for (const s of [1, -1]) {
      const cm = new THREE.Mesh(curtainGeo, curtainMat);
      cm.quaternion.setFromUnitVectors(Y, magAxis.clone().multiplyScalar(s));
      cm.renderOrder = 3;
      cm.name = 'aurora';
      ocean.add(cm);
    }

    function syncRot() {
      ocean.updateWorldMatrix(true, false);
      uRot.value.setFromMatrix4(ocean.matrixWorld);
      const e = uRot.value.elements, sc = Math.hypot(e[0], e[1], e[2]) || 1;
      uRot.value.multiplyScalar(1 / sc);
    }

    return {
      root: ocean,
      mesh: ocean,
      update() { syncRot(); },
    };
  },
};
