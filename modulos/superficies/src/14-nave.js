
/* ---------------------------------------------------------------------
   La Libélula, la lanzadera de La Malkevnia (lore/01-nave.md): 6 m, dos
   asientos, cabina de burbuja partida en dos, cuatro alas translúcidas
   que en tierra hacen de sombrilla y cola violeta de siete segmentos que
   se encienden de uno en uno. Las medidas y el dibujo de las alas son los
   de la que cuelga bajo la panza en paseo-espacial/libelula.js.
   En metros, con el morro a −Z y el origen en el eje del fuselaje.
   --------------------------------------------------------------------- */
const LIB_EJE = 1.78; // altura del eje con las patas fuera

/** Un ala: nervios que nacen juntos en la raíz y se abren, celdas irregulares y la mancha violeta de la punta. */
function texturaAla() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'), n = 6, azar = (i, j) => fract(Math.sin(i * 127.1 + j * 311.7) * 43758.5453);
  g.fillStyle = 'rgba(207,232,255,.24)'; g.fillRect(0, 0, 512, 128);
  const nervio = (k, u) => { const f = k / (n - 1); return 5 + (f * 0.94) * 122 * (0.22 + 0.78 * smooth(0, 0.5, u)) + Math.sin(u * 3 + k) * 2.2 * f; };
  g.lineCap = 'round'; g.strokeStyle = 'rgba(226,241,255,.78)';
  for (let k = 0; k < n; k++) { g.lineWidth = k === 0 ? 8 : k < 3 ? 2.6 : 1.7; g.beginPath(); for (let i = 0; i <= 64; i++) g.lineTo(i * 8, nervio(k, i / 64)); g.stroke(); }
  g.strokeStyle = 'rgba(226,241,255,.5)'; g.lineWidth = 1.2;
  for (let k = 0; k < n - 1; k++) for (let x = 10; x < 512; x += 13 + azar(k, x) * 13) { const u = x / 512, d = (azar(x, k) - 0.5) * 9; g.beginPath(); g.moveTo(x, nervio(k, u)); g.lineTo(x + d, nervio(k + 1, u)); g.stroke(); }
  g.fillStyle = 'rgba(122,79,208,.9)'; g.fillRect(432, 3, 34, 11);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Lo que se ve por el cristal, sin geometría: mamparo con su luz, dos respaldos y el salpicadero con los pilotos. */
const GLSL_CABINA = /* glsl */`
vec3 spCabina(vec3 p,vec3 d){
  float m=1e9,t; vec3 c=vec3(0.02,0.018,0.034);
  t=(-1.34-p.z)/d.z; if(t>0.0){ m=t; vec3 q=p+d*t; c=vec3(0.034,0.028,0.062)*(0.6+0.5*smoothstep(-0.5,0.5,q.y))+vec3(1.0,0.66,0.34)*(smoothstep(0.030,0.012,abs(q.y-0.43))*smoothstep(0.36,0.30,abs(q.x))*1.1+0.10*exp(-9.0*abs(q.y-0.43))); }
  t=(-0.44-p.y)/d.y; if(t>0.0&&t<m){ m=t; c=vec3(0.022,0.020,0.034); }
  t=(-1.60-p.z)/d.z; if(t>0.0&&t<m){ vec3 q=p+d*t; vec2 b=abs(vec2(abs(q.x)-0.28,q.y+0.10))-vec2(0.13,0.30); float r=length(max(b,0.0))+min(max(b.x,b.y),0.0)-0.07; if(r<0.0){ m=t; c=mix(vec3(0.030,0.018,0.075),vec3(0.105,0.070,0.205),smoothstep(-0.35,0.32,q.y))*(0.45+0.55*smoothstep(0.0,-0.04,r))*(1.0-0.45*smoothstep(0.010,0.004,abs(q.y-0.06))); } }
  t=(-0.14-p.y)/d.y; if(t>0.0&&t<m){ vec3 q=p+d*t; if(q.z<-2.0&&q.z>-2.5&&abs(q.x)<0.52){ vec2 g=vec2(q.x*15.0,(q.z+2.5)*17.0),k=floor(g),f=fract(g)-0.5; float h=fract(sin(dot(k,vec2(12.99,78.23)))*43758.5),on=step(0.42,h)*smoothstep(0.36,0.20,max(abs(f.x),abs(f.y)))*(0.65+0.35*sin(uT*(0.8+2.4*h)+h*40.0)); vec3 l=h>0.86?vec3(1.0,0.52,0.18):h>0.66?vec3(0.35,0.80,1.0):vec3(0.60,0.42,1.0); c=vec3(0.035,0.032,0.052)+l*on*1.1; } }
  return c;
}
`;

function crearLibelula(P, U, uP, Q) {
  const basura = [], guardar = (x) => { basura.push(x); return x; }; const objeto = new THREE.Group(); objeto.name = 'La Libélula';
  const M = new Malla(), fino = Q?.nivelCueva !== 'baja', sg = (n) => (fino ? n : Math.max(8, Math.round(n * 0.6))), C = (h) => new THREE.Color(h);
  const PERLA = C('#dcd8e4'), LAVANDA = C('#a79fc4'), GRAFITO = C('#454056'), VIOLETA = C('#7a4cc4'), METAL = C('#8f8b9c'), TOBERA = C('#4a4550'), AMBAR = C('#e9a94e'), LILA = C('#b89cf0'), CALIDA = C('#ffe2ba');
  // por vértice: sw = rugosidad · em = brillo · tr = metal · fa = qué pieza es (1 chapa, 2 a 8 anillos de la cola, 10 luz de posición, 11 faro, 12 tobera, 13 cristal, 14 pata)
  const liso = { sw: 0.42, tr: 0.06 }, graf = { sw: 0.5, tr: 0.12 }, acero = { sw: 0.34, tr: 0.9 };
  /** Revolución sobre el eje Z; perfil [[z, radio], …] de popa a proa. `pule` intercala puntos suavizados. */
  const revol = (perfil, n, col, o = {}) => {
    let p = perfil; if (o.pule && fino) { p = []; for (let k = 0; k < perfil.length - 1; k++) { const a = perfil[Math.max(0, k - 1)], b = perfil[k], c = perfil[k + 1], d = perfil[Math.min(perfil.length - 1, k + 2)]; for (let i = 0; i < 3; i++) { const t = i / 3, h = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); p.push([h(0), h(1)]); } } p.push(perfil[perfil.length - 1]); }
    const b = M.nv; for (const [z, r] of p) for (let s = 0; s < n; s++) { const a = s / n * TAU; M.v((o.cx || 0) + Math.cos(a) * r, (o.cy || 0) + Math.sin(a) * r * (o.sy || 1), z, col, o.sw, o.em || 0, o.tr, o.fa || 0); }
    for (let k = 0; k < p.length - 1; k++) for (let s = 0; s < n; s++) { const A = b + k * n, s1 = (s + 1) % n; M.q(A + s, A + n + s, A + n + s1, A + s1); }
  };
  /** Cinta alrededor de un eje, estirada como la burbuja: los nervios del cristal. */
  const cinta = (eje, corre, r, w) => { const e = eje.clone().normalize(), u = Math.abs(e.y) > 0.9 ? V3(1, 0, 0) : V3(0, 1, 0), v = u.clone().cross(e), b = M.nv, n = sg(56), q = V3(); for (const [h, rr] of [[-w, r - 0.05], [-w, r], [w, r], [w, r - 0.05]]) for (let s = 0; s < n; s++) { const a = s / n * TAU; q.copy(e).multiplyScalar(h + corre).addScaledVector(u, Math.cos(a) * rr).addScaledVector(v, Math.sin(a) * rr); M.v(q.x * 1.08, 0.05 + q.y * 0.93, -1.84 + q.z * 1.06, PERLA, 0.42, 0, 0.06, 0); } for (let k = 0; k < 3; k++) for (let s = 0; s < n; s++) { const A = b + k * n, s1 = (s + 1) % n; M.q(A + s, A + n + s, A + n + s1, A + s1); } };
  const bloque = (x, y, z, hx, hy, hz, col, o) => M.bulto(x, y, z, hx, hy, hz, fino ? 3 : 2, col, { ...o, f: (d) => Math.pow(Math.abs(d.x) ** 6 + Math.abs(d.y) ** 6 + Math.abs(d.z) ** 6, -1 / 6) });

  /* --- tórax, vientre y cabina --- */
  revol([[1.02, 0.2], [0.9, 0.36], [0.5, 0.6], [-0.05, 0.75], [-0.62, 0.79], [-1.2, 0.72], [-1.66, 0.56], [-1.9, 0.4]], sg(48), PERLA, { ...liso, fa: 1, pule: true });
  const SILLA = [[0, 0.74], [-0.04, 0.782], [-0.5, 0.815], [-0.98, 0.79], [-1.03, 0.745]]; revol(SILLA, sg(48), LAVANDA, { sw: 0.46, tr: 0.12 });
  bloque(0, -0.62, -0.35, 0.36, 0.2, 0.95, GRAFITO, graf); bloque(0, -0.42, -1.45, 0.3, 0.14, 0.45, GRAFITO, graf);
  revol([[-1.3, 0.62], [-1.36, 0.715], [-1.5, 0.745], [-1.58, 0.7]], sg(48), PERLA, { ...liso, cy: 0.03 });
  M.bulto(0, 0.05, -1.84, 0.756, 0.651, 0.742, fino ? 4 : 3, C('#0a0912'), { sw: 0.05, tr: 0, fa: 13 });
  cinta(V3(1, 0, 0), 0, 0.716, 0.05); cinta(V3(0, 1, 0), -0.188, 0.686, 0.012); for (const s of [-1, 1]) cinta(V3(s * Math.cos(0.86), 0, -Math.sin(0.86)), 0, 0.709, 0.011);
  bloque(0, -0.52, -2.1, 0.2, 0.12, 0.3, PERLA, liso);
  for (const s of [-1, 1]) {
    M.bulto(s * 0.1, -0.5, -2.39, 0.055, 0.055, 0.035, 2, CALIDA, { sw: 0.2, tr: 0, em: 1, fa: 11 });
    M.tubo([V3(s * 0.16, -0.38, -2.4), V3(s * 0.22, -0.41, -2.6), V3(s * 0.3, -0.5, -2.78)], (t) => lerp(0.018, 0.007, t), 6, METAL, acero);
    M.tubo([V3(s * 0.695, 0.3, -1.05), V3(s * 0.678, 0.295, -1.18), V3(s * 0.65, 0.285, -1.31)], 0.016, 6, LILA, { sw: 0.4, tr: 0, em: 1.1 });
    // motores en la raíz de las alas
    bloque(s * 0.74, 0.12, 0.12, 0.13, 0.17, 0.42, GRAFITO, graf); revol([[0.84, 0.15], [0.7, 0.125], [0.5, 0.09]], sg(20), TOBERA, { ...acero, cx: s * 0.77, cy: 0.12 }); revol([[0.56, 0.06], [0.84, 0.143]], sg(20), TOBERA, { ...acero, cx: s * 0.77, cy: 0.12 }); M.bulto(s * 0.77, 0.12, 0.6, 0.085, 0.085, 0.03, 2, LILA, { sw: 0.4, tr: 0, em: 1.6, fa: 12 });
    M.bulto(s * 0.36, 0.72, 0.02, 0.035, 0.03, 0.05, 1, s > 0 ? C('#4dff9a') : C('#ff4d5e'), { sw: 0.3, tr: 0, em: 1, fa: 10 });
    bloque(s * 0.18, 0.62, -0.5, 0.1, 0.09, 0.16, GRAFITO, graf); bloque(s * 0.2, 0.5, 0.06, 0.1, 0.09, 0.15, GRAFITO, graf); // charnelas de las alas
  }
  /* --- cola: siete segmentos violeta con un anillo de luz detrás de cada uno --- */
  for (let k = 0; k < 7; k++) {
    const a = 1 + k * 0.345, r0 = 0.27 - k * 0.022, r1 = r0 - 0.018; revol([[a + 0.305, r1 * 0.8], [a + 0.285, r1], [a + 0.15, r0 * 1.01], [a + 0.02, r0], [a, r0 * 0.8]], sg(26), VIOLETA, { sw: 0.36, tr: 0.1, em: 0.10, cy: 0.02 });
    revol([[a + 0.36, r1 * 0.72], [a + 0.28, r1 * 0.72]], sg(20), GRAFITO, { ...graf, cy: 0.02 }); revol([[a + 0.343, r1 * 0.79], [a + 0.307, r1 * 0.79]], sg(20), C('#8a5cff'), { sw: 0.4, tr: 0, em: 1.5, fa: 2 + k, cy: 0.02 });
  }
  revol([[3.62, 0.115], [3.42, 0.07]], sg(16), TOBERA, { ...acero, cy: 0.02 }); revol([[3.45, 0.05], [3.62, 0.108]], sg(16), TOBERA, { ...acero, cy: 0.02 }); M.bulto(0, 0.02, 3.5, 0.06, 0.06, 0.02, 1, LILA, { sw: 0.4, tr: 0, em: 1.6, fa: 12 });

  const uL = { ...uP, uCamL: { value: V3(0, 0, -9) }, uCola: { value: 0 }, uVuelo: { value: 0 } };
  const mat = guardar(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2 }));
  parchear(mat, U, 'libelula', { uniforms: uL, vertPars: 'attribute vec4 aDat;varying vec4 vDat;varying vec3 vSpLoc;\n', vertBegin: '#include <begin_vertex>\nvDat=aDat;vSpLoc=position;',
    fragPars: 'varying vec4 vDat;varying vec3 vSpLoc;uniform vec3 uCamL;uniform float uCola;uniform float uVuelo;\n' + GLSL_ESPEJO + GLSL_CABINA,
    color: /* glsl */`
      float pz=vDat.w,rug=vDat.x; vec4 cN=texture2D(uTexN,vSpLoc.xz*0.23+vSpLoc.y*0.13)*0.55+texture2D(uTexN,vSpLoc.zy*0.87+0.3)*0.45;
      float aw=length(fwidth(vSpLoc))*0.8;
      if(pz>0.5&&pz<1.5){ // chapa: anillos, costuras y remaches
        float rr=length(vSpLoc.xy),an=atan(vSpLoc.y,vSpLoc.x+1e-7);
        float dz=abs(fract(vSpLoc.z/0.47+0.11)-0.5)*0.47,da=abs(fract(an*1.2732395+0.5)-0.5)*0.7853982*rr;
        float cerca=1.0-smoothstep(0.012,0.05,aw),j=(1.0-smoothstep(0.004,0.005+aw*1.3,min(dz,da)))*cerca;
        float re=smoothstep(0.0065+aw,0.004,length(vec2((fract(an*rr/0.062)-0.5)*0.062,dz-0.026)))*(1.0-smoothstep(0.004,0.011,aw));
        diffuseColor.rgb*=(0.95+0.09*fract(sin(floor(vSpLoc.z/0.47+0.61)*7.7+floor(an*1.2732395+1.0)*13.3)*437.5))*(0.90+0.20*cN.r);
        diffuseColor.rgb*=1.0-0.62*j-0.3*re; rug+=0.18*j+0.12*(cN.g-0.5);
        float bajo=smoothstep(-0.18,-0.75,vSpLoc.y)*smoothstep(0.30,0.70,cN.b+0.15); diffuseColor.rgb=mix(diffuseColor.rgb,uSueloRef,bajo*0.42); rug+=bajo*0.25;
      }
      if(pz>13.5){ float q=smoothstep(-0.45,-1.12,vSpLoc.y)*(0.6+0.6*cN.r); diffuseColor.rgb=mix(diffuseColor.rgb,uSueloRef*0.95,clamp(q,0.0,0.85)); rug+=q*0.4; } // en las patas se queda el polvo de cada mundo
      if(pz>12.5&&pz<13.5)diffuseColor.rgb=vec3(0.004);`,
    normal: 'roughnessFactor=clamp(rug,0.04,1.0);metalnessFactor=vDat.z*(pz>13.5?1.0-smoothstep(-0.45,-1.0,vSpLoc.y)*0.8:1.0);',
    emis: /* glsl */`
      float e=vDat.y;
      if(pz>1.5&&pz<9.0){ float k=pz-2.0,corre=pow(0.5+0.5*sin(uT*1.1-k*0.75),4.0); e*=mix(0.25+0.95*corre,0.10+2.3*smoothstep(k-0.1,k+0.6,uCola*7.3),uVuelo); }
      else if(pz>9.5&&pz<10.5)e*=0.12+2.8*step(0.88,fract(uT*0.6));
      else if(pz>10.5&&pz<11.5)e*=0.35+2.4*max(uNight,uVuelo);
      else if(pz>11.5&&pz<12.5)e*=uVuelo*uCola*2.4;
      else e*=0.45+0.9*uNight;
      totalEmissiveRadiance+=vColor*e;
      if(pz>12.5&&pz<13.5)totalEmissiveRadiance+=spCabina(vSpLoc,normalize(vSpLoc-uCamL))*vec3(0.62,0.60,0.74)*(0.55+0.45*uDia);`,
    final: 'vec3 kN=inverseTransformDirection(normal,viewMatrix),kV=normalize(vSpWorld-cameraPosition);float kF=pow(clamp(1.0-abs(dot(kN,kV)),0.0,1.0),5.0);vec3 esp=spEspejo(kV,kN,roughnessFactor);\nif(pz>12.5&&pz<13.5)outgoingLight+=esp*(0.07+0.80*kF);else outgoingLight+=esp*(diffuseColor.rgb*(0.22+0.78*metalnessFactor)+0.32*kF*(1.0-roughnessFactor*0.7));' });
  const malla = (m, sombra = true) => { const o = new THREE.Mesh(guardar(m.geo()), mat); o.castShadow = sombra; o.receiveShadow = true; objeto.add(o); return o; };
  malla(M);

  /* --- tres pares de patas, de insecto: se recogen hacia atrás --- */
  const patas = [[-1.0, -0.26, 1.16], [-0.35, 0.05, 1.32], [0.35, 0.5, 1.12]].map(([z, dz, x]) => {
    const T = new Malla(), H = LIB_EJE - 0.6, pata = { ...acero, fa: 14 };
    for (const s of [-1, 1]) {
      const r = V3(s * 0.94, 0, dz * 0.6); T.tubo([V3(s * 0.28, 0, 0), V3(s * 0.62, 0.05, dz * 0.3), r], (t) => lerp(0.06, 0.042, t), 10, METAL, pata); T.bulto(r.x, r.y, r.z, 0.062, 0.062, 0.062, 1, AMBAR, { sw: 0.42, tr: 0.25, fa: 14 });
      T.tubo([r, V3(s * 1.03, -H * 0.45, dz * 0.82), V3(s * x, -H + 0.03, dz)], (t) => lerp(0.042, 0.024, t), 10, METAL, pata); T.torno(s * x, -H, dz, [[0.15, 0], [0.145, 0.03], [0.06, 0.055], [0.03, 0.1]], 14, GRAFITO, { sw: 0.6, tr: 0.2, fa: 14 });
    }
    const m = malla(T); m.position.set(0, -0.6, z); return m;
  });
  /* --- escalerilla telescópica, a estribor de la cabina --- */
  const E = new Malla(); for (const s of [-1, 1]) E.tubo([V3(0, 0, s * 0.17), V3(0.1, -0.34, s * 0.17), V3(0.36, -1.5, s * 0.17)], 0.018, 8, METAL, acero); for (let k = 1; k < 6; k++) { const t = k / 5.4, x = lerp(0.06, 0.36, t), y = -1.5 * t; E.tubo([V3(x, y, -0.18), V3(x, y, 0.18)], 0.015, 8, k % 2 ? AMBAR : METAL, { sw: 0.42, tr: 0.3 }); }
  const escala = malla(E); escala.position.set(0.65, -0.27, -1.68);

  /* --- alas --- */
  const nu = 20, nw = 5, L = 3.3, gA = guardar(new THREE.BufferGeometry()); { const p = [], uv = [], ix = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nw; j++) { const u = i / nu, t = j / nw, f = (0.2 + 0.8 * smooth(0, 0.42, u)) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (u - 0.8) / 0.2), 2.2))); p.push(u * L, 0.055 * Math.sin(t * Math.PI) * f + 0.012 * Math.sin(t * 9 + u * 4) * f - 0.11 * u * u, t * f * 0.78 - 0.05 * Math.sin(u * Math.PI)); uv.push(u, 1 - t * f); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nw; j++) { const k = i * (nw + 1) + j; ix.push(k, k + 1, k + nw + 2, k, k + nw + 2, k + nw + 1); }
    gA.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); gA.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); gA.setIndex(ix); gA.computeVertexNormals(); }
  const tA = guardar(texturaAla()), matA = guardar(new THREE.MeshStandardMaterial({ map: tA, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, roughness: 0.3, metalness: 0 }));
  parchear(matA, U, 'ala', { uniforms: uL, fragPars: 'uniform float uVuelo;uniform vec3 uSunCol;\n' + GLSL_ESPEJO,
    emis: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(0.62,0.80,1.0)*(0.04+0.05*uNight+0.10*uVuelo)+diffuseColor.rgb*(uSunCol*uDia*0.10+uHorizon*0.22);', // la luz que atraviesa la membrana
    final: 'vec3 kN=inverseTransformDirection(normal,viewMatrix),kV=normalize(vSpWorld-cameraPosition);float kD=abs(dot(kN,kV)),kF=pow(max(1.0-kD,0.0),4.0);vec3 iris=0.5+0.5*cos(6.2831853*(kD*1.7+vMapUv.x*0.9)+vec3(0.0,2.1,4.2));outgoingLight+=spEspejo(kV,kN,0.15)*(0.10+0.55*kF)*mix(vec3(1.0),iris*1.5,0.6);diffuseColor.a=min(1.0,diffuseColor.a+0.45*kF);' });
  const profA = guardar(profundidad(U, 'ala')); { const antes = profA.onBeforeCompile; profA.side = THREE.DoubleSide; profA.onBeforeCompile = (sh) => { antes(sh); sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'void main() {\nif(mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),2.0)<0.5)discard;'); }; } // media sombra: la membrana deja pasar parte de la luz
  // abre de una en una, y la trasera izquierda llega siempre tarde
  const alas = [[1, 0.17, 0.68, -0.5, 1, 0.10, 0], [-1, 0.17, 0.70, -0.5, 1, 0.10, 0.14], [1, 0.2, 0.56, 0.06, 0.93, -0.30, 0.28], [-1, 0.2, 0.58, 0.06, 0.93, -0.30, 0.60]].map(([s, x, y, z, k, abre, tarde], i) => { const m = new THREE.Mesh(gA, matA); m.position.set(s * x, y, z); m.scale.set(s * k, k, k); m.rotation.order = 'YXZ'; m.renderOrder = 5; m.castShadow = true; m.customDepthMaterial = profA; m.receiveShadow = false; objeto.add(m); return { m, s, abre, tarde, i }; });

  /* --- nombre en los costados --- */
  { const c = document.createElement('canvas'); c.width = 1024; c.height = 192; const g = c.getContext('2d'); g.fillStyle = '#3b2a66'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 112px Orbitron, "Exo 2", sans-serif'; g.fillText('LIBÉLULA', 512, 82, 1000); g.font = '600 30px "Exo 2", sans-serif'; g.fillStyle = '#6a5a96'; g.fillText('ARRANCA A LA SEGUNDA', 512, 170); const t = guardar(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const p = [], uv = [], ix = [], n = 12, h = 4, rad = (z) => { let k = 0; while (k < SILLA.length - 2 && z < SILLA[k + 1][0]) k++; const a = SILLA[k], b = SILLA[k + 1]; return lerp(a[1], b[1], (z - a[0]) / (b[0] - a[0])) + 0.005; };
    for (const s of [-1, 1]) { const b = p.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= h; j++) { const u = i / n, v = j / h, z = -0.51 - s * (u - 0.5) * 0.92, y = -0.33 + v * 0.172, r = rad(z); p.push(s * Math.sqrt(r * r - y * y), y, z); uv.push(u, v); } for (let i = 0; i < n; i++) for (let j = 0; j < h; j++) { const k = b + i * (h + 1) + j; ix.push(k, k + h + 1, k + h + 2, k, k + h + 2, k + 1); } }
    const g2 = guardar(new THREE.BufferGeometry()); g2.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g2.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g2.setIndex(ix); g2.computeVertexNormals();
    const mR = guardar(new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.55, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); parchear(mR, U, 'rotulo'); const o = new THREE.Mesh(g2, mR); o.renderOrder = 1; o.receiveShadow = true; objeto.add(o); }

  return {
    objeto, basura,
    /** alas y patas de 0 (recogidas) a 1 · rampa: escalerilla · cola: segmentos encendidos · vel: 0 posada */
    update(dt, t, est, cam) {
      uL.uCola.value = est.cola; uL.uVuelo.value = est.posada ? 0 : 1; if (cam) { objeto.updateWorldMatrix(true, false); objeto.worldToLocal(uL.uCamL.value.copy(cam)); }
      for (const a of alas) { const k = smooth(a.tarde, a.tarde + 0.38, est.alas), vib = est.posada ? 0.012 * Math.sin(t * 1.1 + a.i * 0.9) : 0.045 * Math.sin(t * 33 + a.i * 1.9) * (0.4 + 0.6 * k); a.m.rotation.set(lerp(0.04, 0.24, k), a.s * lerp(-1.2, a.abre, k), a.s * (lerp(0.16, 0.17, k) + vib)); }
      for (const p of patas) p.rotation.x = -1.2 * (1 - est.tren); escala.visible = est.rampa > 0.02; escala.scale.y = Math.max(0.02, est.rampa);
    },
    dispose() { for (const b of basura) b.dispose?.(); },
  };
}
