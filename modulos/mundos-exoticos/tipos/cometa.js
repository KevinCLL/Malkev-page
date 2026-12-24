// Planeta cometa · equipo G («física imposible»)
// Un mundo tan pegado a su estrella que se evapora: cara diurna fundida (mar de lava con placas de
// corteza que derivan), cara nocturna escarchada y una coma luminosa de la que salen dos colas que
// apuntan siempre lejos del sol: la de iones, recta, azulada y llena de filamentos, y la de polvo,
// ancha, curva y dorada (luz del sol reflejada, así que se tiñe con uLightColor). La coma y las colas
// son un volumen calculado por píxel dentro de una caja que vive en `fixed` (no gira con el día) y se
// reorienta cada frame desde ctx.lightDir. Chorros de gas en la cara diurna y granos de polvo que se
// alejan por la cola le dan movimiento tranquilo.

const VARIANTES = [
  {
    id: 'zafiro', nombre: 'Cola de zafiro', peso: 3,
    paletas: [
      { ion: [0.6, 0.8, 0.62], dust: [0.11, 0.62, 0.66], coma: [0.55, 0.4, 0.72], hot: [0.13, 1, 0.86], mid: [0.07, 1, 0.55], deep: [0.01, 0.9, 0.32], crust: [0.05, 0.16, 0.085], rock: [0.06, 0.12, 0.30], frost: [0.6, 0.45, 0.8], civ: [0.1, 0.85, 0.72] },
      { ion: [0.55, 0.75, 0.6], dust: [0.085, 0.6, 0.64], coma: [0.52, 0.35, 0.74], hot: [0.12, 1, 0.84], mid: [0.06, 1, 0.52], deep: [0.0, 0.9, 0.3], crust: [0.62, 0.1, 0.08], rock: [0.6, 0.06, 0.28], frost: [0.55, 0.4, 0.82], civ: [0.13, 0.8, 0.75] },
    ],
  },
  {
    id: 'esmeralda', nombre: 'Coma esmeralda', peso: 2,
    paletas: [
      { ion: [0.5, 0.7, 0.58], dust: [0.13, 0.32, 0.78], coma: [0.37, 0.65, 0.56], hot: [0.15, 1, 0.88], mid: [0.1, 1, 0.55], deep: [0.04, 0.9, 0.34], crust: [0.33, 0.12, 0.075], rock: [0.3, 0.08, 0.28], frost: [0.42, 0.45, 0.8], civ: [0.16, 0.8, 0.72] },
      { ion: [0.47, 0.65, 0.55], dust: [0.15, 0.3, 0.76], coma: [0.4, 0.6, 0.55], hot: [0.16, 1, 0.86], mid: [0.12, 1, 0.52], deep: [0.06, 0.9, 0.32], crust: [0.45, 0.14, 0.07], rock: [0.42, 0.08, 0.27], frost: [0.46, 0.4, 0.8], civ: [0.12, 0.75, 0.72] },
    ],
  },
  {
    id: 'amatista', nombre: 'Estela amatista', peso: 2,
    paletas: [
      { ion: [0.8, 0.75, 0.66], dust: [0.04, 0.5, 0.72], coma: [0.76, 0.45, 0.75], hot: [0.86, 0.6, 0.92], mid: [0.88, 0.95, 0.62], deep: [0.8, 0.85, 0.3], crust: [0.78, 0.22, 0.075], rock: [0.75, 0.12, 0.28], frost: [0.72, 0.5, 0.84], civ: [0.9, 0.7, 0.78] },
      { ion: [0.74, 0.7, 0.66], dust: [0.93, 0.45, 0.74], coma: [0.82, 0.4, 0.74], hot: [0.9, 0.55, 0.9], mid: [0.92, 0.9, 0.6], deep: [0.85, 0.85, 0.28], crust: [0.72, 0.2, 0.07], rock: [0.7, 0.1, 0.27], frost: [0.68, 0.45, 0.84], civ: [0.12, 0.7, 0.75] },
    ],
  },
  {
    id: 'sodio', nombre: 'Lágrima de sodio', peso: 2,
    paletas: [
      { ion: [0.6, 0.7, 0.6], na: [0.1, 1, 0.58], dust: [0.075, 0.58, 0.64], coma: [0.11, 0.6, 0.68], hot: [0.11, 1, 0.8], mid: [0.04, 1, 0.5], deep: [0.0, 0.95, 0.27], crust: [0.03, 0.2, 0.08], rock: [0.05, 0.15, 0.28], frost: [0.11, 0.55, 0.84], civ: [0.13, 0.85, 0.75] },
      { ion: [0.57, 0.7, 0.62], na: [0.12, 1, 0.6], dust: [0.06, 0.55, 0.62], coma: [0.09, 0.55, 0.7], hot: [0.1, 1, 0.82], mid: [0.03, 1, 0.5], deep: [0.98, 0.9, 0.27], crust: [0.02, 0.18, 0.075], rock: [0.04, 0.12, 0.27], frost: [0.1, 0.5, 0.84], civ: [0.55, 0.6, 0.78] },
    ],
  },
];

// HSL en espacio sRGB (como en CSS) → hex. base.col trabaja en el espacio lineal de Three y aclara mucho.
function hsl(h, s, l) {
  h = ((h % 1) + 1) % 1; s = Math.min(1, Math.max(0, s)); l = Math.min(1, Math.max(0, l));
  const a = s * Math.min(l, 1 - l);
  const f = (n) => { const k = (n + h * 12) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return (Math.round(f(0) * 255) << 16) | (Math.round(f(8) * 255) << 8) | Math.round(f(4) * 255);
}

function paleta(rng, P) {
  const dh = rng.range(-0.018, 0.018), dl = rng.range(-0.035, 0.035);
  const out = {};
  for (const [k, [h, s, l]] of Object.entries(P)) out[k] = hsl(h + dh, s, Math.min(0.95, Math.max(0.03, l + dl * (l > 0.25 ? 1 : 0.25))));
  return out;
}

function ruidoTex(THREE, track) {
  // Textura 256² para ruido de valor 3D en una sola lectura (truco de los canales desplazados 37,17).
  const N = 256, d = new Uint8Array(N * N * 4), a = new Uint8Array(N * N), b = new Uint8Array(N * N);
  let s = 0x2545f491;
  const r = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) & 255; };
  for (let i = 0; i < N * N; i++) { a[i] = r(); b[i] = r(); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, j = ((y + 17) & 255) * N + ((x + 37) & 255);
    d[i * 4] = a[i]; d[i * 4 + 1] = a[j]; d[i * 4 + 2] = b[i]; d[i * 4 + 3] = b[j];
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return track(t);
}

const VNOISE = /* glsl */`
float vnoise(vec3 x){vec3 p=floor(x);vec3 f=fract(x);f=f*f*(3.0-2.0*f);
  vec2 uv=(p.xy+vec2(37.0,17.0)*p.z)+f.xy;vec2 rg=textureLod(uNoise,(uv+0.5)/256.0,0.0).xy;return mix(rg.x,rg.y,f.z);}
`;

const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

export default {
  id: 'cometa',
  nombre: 'Planeta cometa',
  familia: 'extremo',
  zonas: ['interior'],
  peso: 6,
  descripcionCorta: 'Tan cerca de su estrella que se evapora: un mar de lava con dos colas de millones de kilómetros.',
  epitetos: ['Errante', 'de la Estela', 'Evaporado', 'Crepuscular', 'del Velo', 'Incandescente', 'Fugaz', 'de Dos Colas'],
  radioKm: [1800, 6500],
  lunas: [0, 2],
  lunaPesos: { volcanica: 3, rocosa: 3, helada: 1 },
  civilizacion: [46, 24, 14, 9, 5, 2],
  acopladoMarea: true,

  spec(rng, base) {
    const { col } = base;
    const V = rng.weighted(VARIANTES.map(v => [v, v.peso]));
    const P = paleta(rng, rng.pick(V.paletas));
    let molten = rng.range(0.12, 0.55);
    if (Number.isFinite(base.temperatura)) molten = Math.min(0.85, Math.max(0.08, 0.8 - base.temperatura / 2200));
    const tailLen = rng.range(5.6, 8.0);
    const temperatura = Math.round(rng.range(650, 1450) - molten * 350);
    const radioKm = Math.round(rng.range(1800, 6500));
    const perdida = rng.int(4, 90) * 500;
    const largoCola = (tailLen * rng.range(0.35, 0.6)).toFixed(1).replace('.', ',');
    const vida = rng.int(6, 90);

    const visual = {
      variante: V.id,
      pal: P,
      tailLen, molten,
      crack: rng.range(0.55, 1.0),
      frost: rng.range(0.4, 1.0),
      ion: [rng.range(0.075, 0.11), rng.range(0.03, 0.05), rng.range(11.0, 14.0), 0],
      dust: [rng.range(0.2, 0.3), rng.range(0.11, 0.18), rng.range(0.14, 0.2), rng.range(0.035, 0.07)],
      dustCurve: rng.range(0.04, 0.09),
      dustK: rng.range(3.6, 4.6),
      dustAngle: rng.range(-1.0, 1.0),
      dustSign: rng.sign(),
      coma: [rng.range(1.6, 1.85), rng.range(0.12, 0.16), rng.range(0.3, 0.45)],
      na: V.id === 'sodio' ? [rng.range(0.1, 0.16), rng.range(3.0, 4.0), rng.range(0.05, 0.075), rng.range(0.02, 0.035)] : null,
      jets: rng.range(2.6, 4.2),
      seedOff: [rng.range(-40, 40), rng.range(-40, 40), rng.range(-40, 40)],
      seedF: rng.range(0, 100),
      atmo: null,
      rings: false,
      extent: 1.6,
      spin: rng.range(0.015, 0.04),
      tilt: rng.range(-0.15, 0.15),
      civColor: P.civ,
    };

    const meta = {
      temperatura,
      gravedad: +rng.range(0.25, 0.8).toFixed(2),
      habitabilidad: rng.int(1, 6),
      radioKm,
      atmosfera: rng.pick([
        'de vapor de roca, sodio y potasio que huye hacia la cola',
        'tenue y fugitiva: metales evaporados camino del espacio',
        'una despedida lenta de vapor de silicatos y polvo brillante',
      ]),
      descripcion: [
        '{nombre} pasa tan cerca de su estrella que pierde cada día un trocito de sí mismo; lo que deja atrás es la cola más bonita del sector.',
        'La cara diurna es un mar de roca fundida que hierve sin prisa; la nocturna, un desierto de escarcha que todavía no se ha enterado de que el mundo se está evaporando.',
        'Tiene dos colas: una recta y azul, de iones que el viento solar peina con regla, y otra curva y dorada, de polvo que se queda mirando atrás.',
        'Desde {lugar} el sol ocupa medio cielo, y la cola cruza por encima como una autopista de luz que no termina nunca.',
        'Los astrónomos calculan que le quedan unos cuantos millones de años; él, de momento, se lo toma con calma y deja estela.',
        'Visto desde la nave parece un cometa más, hasta que el telescopio enfoca y descubre continentes dentro de la coma.',
        'Su atmósfera no es exactamente una atmósfera: es una despedida larguísima, átomo a átomo, hacia el espacio.',
      ],
      lugares: ['el Mar de Vidrio Hirviente', 'la Franja del Crepúsculo', 'los Géiseres de Sodio', 'la Llanura de Escarcha Eterna', 'el Punto Subsolar', 'el Cráter del Último Hielo', 'el Paso de Obsidiana'],
      leyendas: [
        'Dicen que la cola guarda, átomo a átomo, todo lo que el planeta ha sido; un archivero con paciencia podría leerla entera, como un manga de mil tomos.',
        'Una caravana recorre {lugar} sin detenerse nunca, siempre un paso por delante del amanecer. Nadie recuerda cuándo salió.',
        'Los pilotos piden un deseo al cruzar la cola; el ordenador de a bordo dice que es superstición, pero también lo pide.',
        'En {lugar} hay una cápsula del tiempo enterrada en hielo: el día que el sol llegue a tocarla, se abrirá sola.',
        'Hay quien jura que, en las noches largas, la cola se enrosca un poco, como un gato que se acomoda.',
      ],
      civFrases: [
        'Sus habitantes viven en la franja del crepúsculo, en ciudades sobre raíles que avanzan al ritmo exacto de la sombra.',
        'Han aprendido a cosechar la cola: redes de kilómetros que filtran vapor de metal y lo convierten en herramientas y campanillas.',
        'Cada ciudad tiene un reloj que marca cuánto planeta queda; lo miran con la misma calma con la que se mira llover.',
        'Construyen sombrillas orbitales para enfriar sus ciudades, y las decoran con dibujos para que se vean desde lejos.',
        'Cuando se desprende un trozo grande de corteza lo despiden con farolillos, como quien despide un barco.',
      ],
      extras: {
        Variante: V.nombre,
        'Longitud de la cola': `${largoCola} millones de km`,
        'Pérdida de masa': `${fmt(perdida)} t/s`,
        'Esperanza de vida': `${vida} millones de años`,
      },
      superficie: {
        caminable: true,
        plataforma: null,
        suelo: 'basalto vítreo',
        paleta: [P.crust, P.rock, P.deep, P.frost],
        rugosidad: 0.72,
        relieve: 0.4,
        biomas: ['mar de lava diurno', 'franja del crepúsculo', 'llanura de escarcha nocturna', 'campos de géiseres'],
        liquido: { tipo: 'lava', color: P.mid, nivel: +(0.55 - molten * 0.5).toFixed(2) },
        cielo: { dia: hsl(0.07, 0.45, 0.2), horizonte: P.coma, noche: 0x05040c, estrellasDeDia: true },
        niebla: { color: P.coma, densidad: 0.35 },
        luzAmbiente: P.rock,
        emisivo: { color: P.mid, intensidad: 0.9 },
        flora: ['ninguna'],
        rocas: ['columnas de obsidiana', 'bloques de corteza flotante', 'agujas de vidrio volcánico'],
        estructuras: ['ciudades sobre raíles (torres móviles)', 'antenas cosechadoras de cola', 'cúpulas de sombra'],
        particulas: ['ceniza', 'chispas de sodio', 'escarcha'],
        clima: ['viento de vapor de roca', 'niebla de metal evaporado', 'lluvia de vidrio'],
        sonido: ['siseo de géiseres', 'crepitar de lava', 'zumbido del viento solar'],
        fauna: ['ninguna'],
        vida: 0.02,
      },
    };
    return { meta, visual };
  },

  build(v, ctx) {
    const { THREE } = ctx;
    const nivel = ctx.detail.nivel;
    const oct = Math.min(ctx.detail.oct, 6);
    const C = (h) => new THREE.Color(h);
    const P = v.pal;
    const uNoise = { value: ruidoTex(THREE, ctx.track) };

    /* ---------------- Cuerpo ---------------- */
    const geo = ctx.track(new THREE.SphereGeometry(1, ctx.detail.seg, ctx.detail.seg / 2));
    const uRot = { value: new THREE.Matrix3() };
    const planetMat = ctx.track(new THREE.ShaderMaterial({
      vertexShader: ctx.SPHERE_VERT,
      fragmentShader: /* glsl */`
        uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform mat3 uRot;
        uniform vec3 uSeedOff;uniform float uCiv;uniform vec3 uCivColor;
        uniform vec3 uHot;uniform vec3 uMid;uniform vec3 uDeep;uniform vec3 uCrust;uniform vec3 uRock;uniform vec3 uFrost;uniform vec3 uComa;
        uniform float uMolten;uniform float uCrack;uniform float uFrostAmt;uniform float uBump;
        varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
        ${ctx.NOISE_GLSL}${ctx.LIGHT_GLSL}${ctx.CITY_GLSL}
        void main(){
          vec3 n=normalize(vObj);
          vec3 N=normalize(vWorldN);
          vec3 L=normalize(uLightDir);
          vec3 V=normalize(cameraPosition-vWorldPos);
          float mu=dot(N,L);
          vec3 p=n*2.0+uSeedOff;
          vec3 q=n*6.5+uSeedOff.zxy*0.21;
          // relieve por diferencias finitas en espacio objeto; el gradiente no depende de la base elegida, así que no hay costuras
          vec3 t1=normalize(cross(n,abs(n.y)<0.9?vec3(0.0,1.0,0.0):vec3(1.0,0.0,0.0))),t2=cross(n,t1);const float e=0.006;
          // todos los ruidos en un solo bucle. j: 0, altura; 1, crestas; 2 a 4, deriva muy lenta de las celdas de convección; 5, escarcha; 6 a 11, el relieve en tres puntos, dos capas cada uno
          float h=0.0,rg=0.0,ne=0.0;vec3 w=vec3(0.0),hb=vec3(0.0);
          for(int j=uMxCero;j<12;j++){
            vec3 a=p;int o=${oct};
            if(j==1){a=p*2.4+4.7;o=${Math.max(2, oct - 2)};}
            else if(j>1&&j<5){a=q*0.33+(j==2?vec3(0.0,uTime*0.01,0.0):j==3?vec3(5.2,1.3,-uTime*0.01):vec3(2.7,9.1,3.3));o=1;}
            else if(j==5){a=p*6.3+1.3;o=1;}
            else if(j>5){a=(j<8?n:normalize(n+(j<10?t1:t2)*e))*2.0+uSeedOff;o=3;if((j&1)==1){a=a*4.3+2.0;o=2;}}
            float r=mxRuido(a,o,j==1);
            if(j==0)h=r*0.5+0.5;else if(j==1)rg=r;else if(j==2)w.x=r;else if(j==3)w.y=r;else if(j==4)w.z=r;else if(j==5)ne=r;
            else{r*=(j&1)==0?0.6:0.3;if(j<8)hb.x+=r;else if(j<10)hb.y+=r;else hb.z+=r;}
          }
          vec3 vo=voronoi(q+w*0.8);
          float edge=vo.y-vo.x;
          float heat=(mu-uMolten)/max(1.0-uMolten,0.05)+(h-0.5)*0.8;
          float lava=smoothstep(-0.03,0.08,heat);
          float core=smoothstep(0.55,1.25,heat);
          float floeCell=step(core*1.2+0.1+0.25*smoothstep(0.0,0.5,heat),vo.z);
          float floe=floeCell*smoothstep(0.02,0.07,edge);
          float lv=lava*(1.0-floe);
          // roca abrasada y escarcha nocturna
          vec3 rock=mix(uCrust,uRock,smoothstep(0.25,0.8,h))*(0.7+0.6*rg*rg);
          rock=mix(rock,uCrust*0.55+uDeep*0.1,smoothstep(-0.7,0.0,heat)*0.65);
          float frost=smoothstep(0.05,-0.35,mu)*smoothstep(0.5,0.66,1.0-h+0.22*ne)*uFrostAmt;
          vec3 alb=mix(rock,uFrost,frost);
          vec3 gw=uRot*((t1*(hb.y-hb.x)+t2*(hb.z-hb.x))/e);gw-=N*dot(gw,N);
          vec3 Nb=normalize(N-uBump*(1.0-lv)*gw);
          float dif=max(dot(Nb,L),0.0);
          vec3 col=alb*dif*uLightColor*(1.0-lv);
          float night=nightTerm(N,L);
          col+=alb*uComa*(0.02+0.09*frost)*night;
          col+=uFrost*frost*night*0.05*pow(hash13(floor(n*900.0)),24.0);
          // mar de lava con placas de corteza
          float conv=1.0-smoothstep(0.0,0.16,edge);
          vec3 lc=mix(uDeep,uMid,clamp(smoothstep(0.0,0.5,heat)+0.3*conv,0.0,1.0));
          lc=mix(lc,uHot,core*(0.35+0.65*conv));
          col+=lc*(0.8+0.6*core)*lv;
          col+=uMid*floeCell*lava*(1.0-smoothstep(0.07,0.13,edge))*0.25;
          // grietas incandescentes en la roca caliente (siguen un poco en la noche)
          float crack=smoothstep(0.84,0.98,rg)*smoothstep(-1.1,0.0,heat)*uCrack*(1.0-lava);
          col+=mix(uDeep,uMid,0.4)*crack*(0.55+0.8*smoothstep(-0.5,0.0,heat));
          // brillo especular del magma
          vec3 H=normalize(L+V);
          col+=uLightColor*pow(max(dot(N,H),0.0),60.0)*lv*0.3;
          // ciudades en la franja del crepúsculo (todo el lado nocturno en niveles altos)
          float tw=smoothstep(0.12,-0.03,mu)*(uCiv>3.5?1.0:smoothstep(-0.75,-0.3,mu));
          col+=uCivColor*civLights(n,uCiv,uSeedOff)*tw*(1.0-lava)*1.4;
          gl_FragColor=vec4(col,1.0);
          #include <colorspace_fragment>
        }`,
      uniforms: {
        uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime, uRot,
        uSeedOff: { value: new THREE.Vector3(...v.seedOff) }, uCiv: { value: v.civ }, uCivColor: { value: C(v.civColor) },
        uHot: { value: C(P.hot) }, uMid: { value: C(P.mid) }, uDeep: { value: C(P.deep) }, uCrust: { value: C(P.crust) },
        uRock: { value: C(P.rock) }, uFrost: { value: C(P.frost) }, uComa: { value: C(P.coma) },
        uMolten: { value: v.molten }, uCrack: { value: v.crack }, uFrostAmt: { value: v.frost }, uBump: { value: 0.035 },
      },
    }));
    const planet = new THREE.Mesh(geo, planetMat);
    planet.name = 'superficie';

    /* ---------------- Coma y colas (volumen en una caja) ---------------- */
    const fixed = new THREE.Group();
    fixed.name = 'cola-cometa';
    const pivot = new THREE.Group();
    fixed.add(pivot);

    const L = v.tailLen;
    const ion = v.ion, dust = v.dust;
    const ionWEnd = ion[0] + ion[1] * L, dustWEnd = dust[0] + dust[1] * L, dustTEnd = dust[2] + dust[3] * L;
    const zMax = Math.max(2.05, v.dustCurve * L * L + dustWEnd * 2.3);
    const yMax = Math.max(2.05, dustTEnd * 2.6, ionWEnd * 2.8);
    const zMin = -Math.max(2.05, ionWEnd * 2.8, dustWEnd * 1.2);
    const boxMin = new THREE.Vector3(-2.05, -yMax, zMin), boxMax = new THREE.Vector3(L + 0.4, yMax, zMax);
    const boxGeo = ctx.track(new THREE.BoxGeometry(boxMax.x - boxMin.x, boxMax.y - boxMin.y, boxMax.z - boxMin.z));
    boxGeo.translate((boxMax.x + boxMin.x) / 2, (boxMax.y + boxMin.y) / 2, (boxMax.z + boxMin.z) / 2);
    const steps = nivel === 'alta' ? 40 : nivel === 'media' ? 26 : 12;
    const na = v.na || [0, 0, 0.05, 0.02];
    const tailMat = ctx.track(new THREE.ShaderMaterial({
      vertexShader: /* glsl */`
        varying vec3 vPos;varying vec3 vCam;
        void main(){
          vPos=position;
          vCam=(inverse(modelMatrix)*vec4(cameraPosition,1.0)).xyz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform float uTime;uniform vec3 uLightColor;uniform sampler2D uNoise;
        uniform vec3 uBoxMin;uniform vec3 uBoxMax;
        uniform vec3 uIonCol;uniform vec3 uDustCol;uniform vec3 uComaCol;uniform vec3 uNaCol;
        uniform float uLen;uniform vec4 uIon;uniform vec4 uDust;uniform vec4 uDust2;uniform vec4 uComa;uniform vec4 uNa;uniform float uSeedF;
        varying vec3 vPos;varying vec3 vCam;
        ${ctx.CERO_GLSL}${VNOISE}
        void main(){
          vec3 ro=vCam;vec3 rd=normalize(vPos-vCam);
          bool inside=all(greaterThan(ro,uBoxMin))&&all(lessThan(ro,uBoxMax));
          if(inside==gl_FrontFacing)discard;
          vec3 rs=vec3(rd.x>=0.0?1.0:-1.0,rd.y>=0.0?1.0:-1.0,rd.z>=0.0?1.0:-1.0);
          vec3 inv=rs/max(abs(rd),vec3(1e-5));
          vec3 ta=(uBoxMin-ro)*inv,tb=(uBoxMax-ro)*inv;
          vec3 tn=min(ta,tb),tf=max(ta,tb);
          float t0=max(max(max(tn.x,tn.y),tn.z),0.0);
          float t1=min(min(tf.x,tf.y),tf.z);
          float bq=dot(ro,rd);float dq=bq*bq-(dot(ro,ro)-1.0);
          if(dq>0.0){float th=-bq-sqrt(dq);if(th>0.0)t1=min(t1,th);}
          if(t1<=t0)discard;
          vec3 col=vec3(0.0);

          // --- coma: perfil 1/r^2 - 1/R^2 integrado analíticamente ---
          float tc=-bq;float b2=max(dot(ro,ro)-tc*tc,1e-6);float b=sqrt(b2);float R=uComa.x;
          if(b<R){
            float sh=sqrt(R*R-b2);
            float s0=max(t0,tc-sh)-tc,s1=min(t1,tc+sh)-tc;
            if(s1>s0){
              float I=(atan(s1/b)-atan(s0/b))/b-(s1-s0)/(R*R);
              vec3 pc=ro+rd*clamp(tc,t0,t1);
              float asym=0.4+0.8*smoothstep(-1.4,1.6,pc.x);
              float fan=0.7+0.6*vnoise(normalize(pc)*2.3+vec3(uSeedF,0.0,uTime*0.03));
              col+=uComaCol*I*uComa.y*asym*fan;
              // chorros: rayos que salen del lado diurno y el viento solar dobla hacia la cola
              float r=length(pc);
              vec3 dj=normalize(pc-vec3(0.45*(r-1.0)*(r-1.0)+0.15*(r-1.0),0.0,0.0));
              float jn=vnoise(dj*uComa.w+vec3(uSeedF*0.13,uSeedF*0.29,uTime*0.025));
              float jets=pow(max(jn,0.0),5.0)*smoothstep(0.35,-0.3,dj.x)*exp(-(r-1.0)/0.55)*(0.75+0.25*sin(r*9.0-uTime*0.9+jn*6.0));
              col+=mix(uComaCol,vec3(1.0),0.35)*jets*I*uComa.y*9.0;
              float limb=exp(-max(b-1.0,0.0)/0.07)*smoothstep(0.8,1.0,b);
              col+=uComaCol*limb*uComa.z*(0.3+0.7*smoothstep(0.4,-0.7,pc.x/max(length(pc),1e-3)));
            }
          }

          // --- cola de iones: tubo gaussiano recto, columna analítica en el punto más cercano ---
          {
            float a=max(rd.y*rd.y+rd.z*rd.z,1e-4);
            float ts=clamp(-(ro.y*rd.y+ro.z*rd.z)/a,t0,t1);
            vec3 pc=ro+rd*ts;
            float x=pc.x;
            if(x>0.0){
              float w=uIon.x+uIon.y*x;
              vec2 off=(vec2(vnoise(vec3(x*0.28-uTime*0.07,uSeedF,2.0)),vnoise(vec3(x*0.28-uTime*0.07,uSeedF,9.0)))-0.5)*0.55*(x/uLen);
              vec2 qy=pc.yz-off;
              float d=length(qy);
              float sg=(qy.x*rd.z-qy.y*rd.y)>=0.0?1.0:-1.0;
              float s=sg*d/w;
              float lon=smoothstep(0.7,2.0,x)*(1.0-smoothstep(uLen*0.5,uLen,x));
              float colLen=min(1.7725*w/sqrt(a),uLen*0.7);
              float fil=0.15+2.4*pow(max(vnoise(vec3(s*2.6+17.0,x*0.22-uTime*0.09,uSeedF*0.37)),0.0),3.5)+0.9*pow(max(vnoise(vec3(s*6.5+5.0,x*0.5-uTime*0.12,uSeedF)),0.0),3.0);
              float knots=0.72+0.75*smoothstep(0.5,0.92,vnoise(vec3(x*0.42-uTime*0.2,4.0,uSeedF)));
              float k=uIon.z*lon*exp(-s*s)*fil*knots*colLen*(uIon.x*uIon.x)/(w*w);
              col+=uIonCol*k+vec3(0.85,0.92,1.0)*k*k*0.1;
            }
          }

          // --- cola de sodio (solo en su variante): otro tubo recto, algo girado ---
          if(uNa.y>0.0){
            float ca=cos(uNa.x),sa=sin(uNa.x);
            vec3 ro2=vec3(ro.x*ca+ro.z*sa,ro.y,-ro.x*sa+ro.z*ca);
            vec3 rd2=vec3(rd.x*ca+rd.z*sa,rd.y,-rd.x*sa+rd.z*ca);
            float a=max(rd2.y*rd2.y+rd2.z*rd2.z,1e-4);
            float ts=clamp(-(ro2.y*rd2.y+ro2.z*rd2.z)/a,t0,t1);
            vec3 pc=ro2+rd2*ts;
            float x=pc.x;
            if(x>0.0){
              float w=uNa.z+uNa.w*x;
              float d=length(pc.yz);
              float lon=smoothstep(0.3,1.4,x)*(1.0-smoothstep(uLen*0.35,uLen*0.85,x));
              float colLen=min(1.7725*w/sqrt(a),uLen*0.6);
              col+=uNaCol*uNa.y*lon*exp(-d*d/(w*w))*colLen*(uNa.z*uNa.z)/(w*w);
            }
          }

          // --- cola de polvo: abanico curvo, integrado con pasos (con tramado) ---
          {
            float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
            float dt=(t1-t0)/${steps}.0;
            float acc=0.0;
            for(int i=uMxCero;i<${steps};i++){
              vec3 p=ro+rd*(t0+(float(i)+jit)*dt);
              float x=p.x;
              if(x<-0.3)continue;
              float xx=max(x,0.0);
              float zc=uDust2.x*xx*xx;
              float wz=uDust.x+uDust.y*xx;
              float wy=uDust.z+uDust.w*xx;
              float dz=(p.z-zc)/wz,dy=p.y/wy;
              float prof=exp(-(dz*dz+dy*dy));
              float lon=smoothstep(-0.3,1.0,x)*exp(-xx/(uLen*0.55))*(1.0-smoothstep(uLen*0.8,uLen*1.04,x));
              float ang=(p.z-zc*0.35)/(xx+0.7);
              float stri=0.5+1.0*vnoise(vec3(ang*6.5+3.0,xx*0.11-uTime*0.02,uSeedF*0.71));
              acc+=prof*lon*stri*(uDust.x*uDust.z)/(wz*wy);
            }
            col+=uDustCol*uLightColor*acc*dt*uDust2.y;
          }

          col=1.0-exp(-col);
          gl_FragColor=vec4(col,1.0);
          #include <colorspace_fragment>
        }`,
      uniforms: {
        uTime: ctx.uTime, uLightColor: ctx.uLightColor, uNoise,
        uBoxMin: { value: boxMin }, uBoxMax: { value: boxMax },
        uIonCol: { value: C(P.ion) }, uDustCol: { value: C(P.dust) }, uComaCol: { value: C(P.coma) }, uNaCol: { value: C(P.na ?? P.dust) },
        uLen: { value: L }, uIon: { value: new THREE.Vector4(ion[0], ion[1], ion[2], 0) },
        uDust: { value: new THREE.Vector4(dust[0], dust[1], dust[2], dust[3]) },
        uDust2: { value: new THREE.Vector4(v.dustCurve, v.dustK, 0, 0) },
        uComa: { value: new THREE.Vector4(v.coma[0], v.coma[1], v.coma[2], v.jets) },
        uNa: { value: new THREE.Vector4(na[0], v.na ? na[1] : 0, na[2], na[3]) },
        uSeedF: { value: v.seedF },
      },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }));
    const tail = new THREE.Mesh(boxGeo, tailMat);
    tail.name = 'coma-y-colas';
    tail.renderOrder = 6;
    pivot.add(tail);

    /* ---------------- Orientación anti-solar ---------------- */
    const qP = new THREE.Quaternion(), ax = new THREE.Vector3(), ay = new THREE.Vector3(), az = new THREE.Vector3();
    const UP = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4();
    function orientar() {
      const parent = fixed.parent || ctx.tilt;
      if (parent) parent.getWorldQuaternion(qP).invert(); else qP.identity();
      ax.copy(ctx.lightDir).normalize().negate();
      az.crossVectors(ax, UP);
      if (az.lengthSq() < 1e-6) az.set(0, 0, 1);
      az.normalize().applyAxisAngle(ax, v.dustAngle).multiplyScalar(v.dustSign);
      ay.crossVectors(az, ax).normalize();
      ax.applyQuaternion(qP); ay.applyQuaternion(qP); az.applyQuaternion(qP);
      M.makeBasis(ax, ay, az);
      pivot.quaternion.setFromRotationMatrix(M);
    }
    orientar();

    return {
      root: planet,
      mesh: planet,
      fixed,
      update() {
        orientar();
        planet.updateWorldMatrix(true, false);
        uRot.value.setFromMatrix4(planet.matrixWorld);
        const e = uRot.value.elements, sc = Math.hypot(e[0], e[1], e[2]) || 1;
        uRot.value.multiplyScalar(1 / sc);
      },
    };
  },
};
