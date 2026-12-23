
/* ---------------------------------------------------------------------
   Terreno con LOD: quadtree de trozos (chunks) alineados a una rejilla
   global. Cada trozo lleva la altura del nivel padre por vértice y se
   "geomorfa" con la distancia, así que no hay saltos al cambiar de nivel.
   Faldones en los bordes tapan cualquier grieta residual. La generación
   va repartida entre fotogramas con un presupuesto de milisegundos.
   --------------------------------------------------------------------- */
// Color base de la tierra: lo comparten el terreno y la hierba, para que se fundan.
const GLSL_TIERRA = /* glsl */`
uniform float uSea;
uniform int uLiqTipo;
uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3;
uniform float uHMin; uniform float uHMax; uniform float uVeg;
vec3 spRamp4(vec3 a,vec3 b,vec3 c,vec3 d,float t){
  t=clamp(t,0.0,1.0);
  if(t<0.333)return mix(a,b,t*3.0);
  if(t<0.666)return mix(b,c,(t-0.333)*3.0);
  return mix(c,d,(t-0.666)*3.0);
}
vec3 spTierra(float h,vec4 bio,float nA){
  float base=uLiqTipo>0?max(uSea,uHMin):uHMin;
  float t=clamp((h-base)/max(uHMax-base,20.0),0.0,1.0);
  t=clamp(pow(t,0.8)+nA*0.16+(bio.y-0.5)*0.14,0.0,1.0);
  vec3 land=spRamp4(uC0,uC1,uC2,uC3,t);
  return mix(land,mix(uC0,uC1,0.55)*(0.88+0.24*bio.y),clamp((bio.x-0.42)*0.8*uVeg,0.0,0.6));
}
`;
const TERRENO_FRAG_PARS = GLSL_TIERRA + /* glsl */`
varying float vSpH;
varying vec3 vSpN;
varying vec4 vSpBio;
varying float vSpAO;
uniform sampler2D uTexS; uniform sampler2D uTexR;
uniform vec4 uEsc; // repeticiones por metro del suelo y de la roca, umbral de roca, nitidez
uniform vec3 uRoca; uniform vec3 uArena; uniform vec3 uNieve; uniform vec3 uMar0; uniform vec3 uMar1; uniform vec3 uBosque;
uniform vec3 uEmis; uniform float uEmisK; uniform float uBiolum;
uniform float uSnow; uniform int uArq; uniform float uRug;
uniform vec2 uLejos; // distancia a la que las plantas pasan a ser color
uniform vec4 uCapA[6]; uniform vec4 uCapB[6]; uniform int uNumCap;
vec3 spNW;
float spRoughK;
vec3 spEmisT;
`;

const TERRENO_COLOR = /* glsl */`
{
  // agujeros de las bocas de cueva (solo trozos marcados)
  if(vSpBio.w>0.5){
    vec3 P=vec3(vSpWorld.x,vSpH,vSpWorld.z);
    for(int i=0;i<6;i++){
      if(i>=uNumCap)break;
      vec3 a=uCapA[i].xyz,b=uCapB[i].xyz;
      vec3 ab=b-a;
      float tt=clamp(dot(P-a,ab)/dot(ab,ab),0.0,1.0);
      vec3 c=a+ab*tt;
      float r=uCapA[i].w;
      float suelo=mix(a.y,b.y,tt)-uCapB[i].w;
      if(distance(P,c)<r&&P.y>suelo+0.2)discard;
    }
  }
  vec2 q=vSpWorld.xz;
  vec3 wn=normalize(vSpN);
  float camD=distance(cameraPosition,vSpWorld);
  vec4 m1=texture2D(uTexN,q*0.00113+0.13);
  vec4 m2=texture2D(uTexN,q*0.0079+0.37);
  vec4 m3=texture2D(uTexN,q*0.063);
  float nA=m1.r*2.0-1.0,nB=m2.r*2.0-1.0,nC=m3.a*2.0-1.0;
  // detalle del suelo a dos escalas (la segunda girada, para que no se note la repetición)
  vec2 q2=mat2(0.83,-0.557,0.557,0.83)*q;
  vec4 s1=texture2D(uTexS,q*uEsc.x+nB*0.05);
  vec4 s2=texture2D(uTexS,q2*uEsc.x*0.143+0.5);
  // roca proyectada en las paredes
  vec3 aw=abs(wn);
  float wx=smoothstep(0.38,0.62,aw.x/(aw.x+aw.z+1e-3));
  vec2 ux=vec2(vSpWorld.z,vSpH),uz=vec2(vSpWorld.x,vSpH);
  vec4 r1=mix(texture2D(uTexR,uz*uEsc.y),texture2D(uTexR,ux*uEsc.y+0.41),wx);
  vec4 r2=mix(texture2D(uTexR,uz*uEsc.y*0.127+0.2),texture2D(uTexR,ux*uEsc.y*0.127+0.7),wx);
  float slope=1.0-clamp(wn.y,0.0,1.0);
  float rockK=smoothstep(uEsc.z,uEsc.z+0.15,slope+nB*0.05+(r2.b-0.5)*0.16-(s2.b-0.4)*0.08);
  vec3 land=spTierra(vSpH,vSpBio,nA);
  float tono=1.0+(s1.a-0.45)*1.15+(s2.a-0.45)*(0.25+0.6*uEsc.w);
  land*=max(tono,0.12)*(0.90+0.20*m2.g+0.12*nC);
  vec3 rock=uRoca*max(0.30,1.0+(r1.a-0.45)*1.2+(r2.a-0.45)*1.5)*(0.88+0.24*m2.g);
  rock=mix(rock,rock*land/max(dot(land,vec3(0.333)),0.05)*0.9,0.22);
  vec3 col=mix(land,rock,rockK);
  spRoughK=0.93;
  spEmisT=vec3(0.0);
  // normales de detalle en el mundo
  vec2 t1=s1.rg*2.0-1.0,t2=(s2.rg*2.0-1.0)*mat2(0.83,0.557,-0.557,0.83);
  vec3 nS=normalize(wn+vec3(t1.x,0.0,t1.y)*0.95+vec3(t2.x,0.0,t2.y)*uEsc.w);
  vec2 rt=(r1.rg*2.0-1.0)*0.85+(r2.rg*2.0-1.0)*0.9;
  vec3 nR=normalize(wn+mix(vec3(rt.x,rt.y,0.0),vec3(0.0,rt.y,rt.x),wx));
  spNW=normalize(mix(nS,nR,rockK));
  float cav=mix(mix(0.62,1.08,smoothstep(0.05,0.55,s1.b)),mix(0.55,1.1,smoothstep(0.05,0.6,r1.b)),rockK);
  // rasgos de cada arquetipo
  if(uArq==1){ // desierto: salares agrietados
    float sal=vSpBio.z*(1.0-rockK);
    col=mix(col,vec3(0.90,0.87,0.83)*(0.92-0.5*smoothstep(0.35,0.95,texture2D(uTexN,q*0.045).b)),sal*0.88);
  } else if(uArq==7){ // volcánico: grietas incandescentes por zonas y calor cerca de la lava
    float zona=smoothstep(0.02,0.42,nA+nB*0.35);
    float g1=smoothstep(0.32,0.95,texture2D(uTexN,q*0.021+vec2(nB*0.05)).b);
    float g2=smoothstep(0.45,1.0,texture2D(uTexN,q*0.083+0.2).b)*smoothstep(260.0,30.0,camD);
    float g=max(g1,g2*0.6)*zona*(1.0-rockK*0.7);
    float cerca=uLiqTipo==2?smoothstep(uSea+5.5,uSea+0.1,vSpH+nB*1.5):0.0;
    g=max(g,cerca*smoothstep(0.25,0.8,texture2D(uTexN,q*0.055+0.6).b+cerca*0.35));
    float lat=0.75+0.25*sin(uT*0.9+nC*5.0+nA*9.0);
    spEmisT=uEmis*g*g*(0.75+0.9*uNight)*uEmisK*lat*mix(0.35,1.0,smoothstep(1800.0,200.0,camD));
    col=mix(col,col*0.3,g);
    col=mix(col,vec3(0.72,0.60,0.20)*tono,smoothstep(0.55,0.8,m2.a+nA*0.2)*0.28*(1.0-g)); // azufre
  } else if(uArq==8){ // helado: vetas azules y reflejos fríos
    float cr=smoothstep(0.35,1.0,texture2D(uTexN,q*0.017+0.3).b)*(1.0-rockK);
    col=mix(col,mix(uMar1,uNieve,0.25)*0.62,cr*0.6);
    spRoughK=mix(0.62,0.30,cr);
  } else if(uArq==5){ // tundra: escarcha a manchas
    col=mix(col,uNieve*(0.75+0.5*s1.a),smoothstep(0.52,0.72,m2.g*0.6+m1.r*0.5+vSpBio.z*0.12-(s1.b-0.4)*0.2)*0.8*(1.0-rockK));
  } else if(uArq==9){ // cristal: vetas luminosas
    float v=smoothstep(0.4,1.0,texture2D(uTexN,q*0.026+0.7).b);
    spEmisT=uEmis*v*(0.12+0.75*uNight)*uEmisK*smoothstep(0.35,0.75,m1.g+nB*0.3);
    spRoughK=mix(0.5,0.25,rockK);
  } else if(uArq==4||uArq==10||uArq==2||uArq==3){ // vergel, hongos, islas: manchas de flores a lo lejos
    float fl=vSpBio.z*(1.0-rockK)*smoothstep(0.5,0.75,m3.a+nB*0.2);
    col=mix(col,mix(uArena,uEmis,0.55)*tono,fl*0.30);
    col=mix(col,uBosque*(0.55+0.95*m3.g)*(0.8+0.5*m2.a),smoothstep(uLejos.x,uLejos.y,camD)*smoothstep(0.44,0.62,vSpBio.x)*(1.0-rockK)*uVeg*0.72);
  } else if(uArq==6){ // pantano: charcos y musgo húmedo
    float ch=smoothstep(0.42,0.22,s1.b*0.5+s2.b*0.5+(vSpH-uSea)*0.10);
    col*=mix(1.0,0.45,ch); spRoughK=mix(0.9,0.14,ch);
    spNW=normalize(mix(spNW,wn,ch));
  } else if(uArq==11){ // mar de nubes
    col=mix(uC2,uC3,clamp(nA*0.5+0.5+slope,0.0,1.0))*(0.8+0.4*s2.b);
  }
  // bioluminiscencia: motas y venas en el suelo de noche, solo cerca
  if(uBiolum>0.05&&uArq!=11){
    float m=smoothstep(0.62,0.80,m3.a+0.12*vSpBio.x)*smoothstep(0.45,0.7,s1.b);
    float ven=smoothstep(0.45,1.0,texture2D(uTexN,q*0.031+0.11).b)*smoothstep(0.42,0.62,vSpBio.x);
    spEmisT+=mix(uEmis,uC3,0.25)*(m*0.55+ven*0.35)*(1.0-rockK)*uBiolum*uNight*smoothstep(220.0,25.0,camD);
  }
  // playa, espuma y arena mojada
  if(uLiqTipo==1||uLiqTipo==4){
    float b=1.0-smoothstep(uSea+0.5+nB*0.6,uSea+2.1+nB*1.2,vSpH+(s1.b-0.4)*0.5);
    col=mix(col,uArena*(0.62+0.85*s1.a),b*(1.0-rockK*0.75));
    float ola=sin(uT*0.55+q.x*0.035+q.y*0.028+nB*3.0);
    float linea=uSea+0.10+0.16*ola;
    float mojado=1.0-smoothstep(linea-0.05,linea+0.40,vSpH);
    col*=1.0-mojado*0.42;
    spRoughK=mix(spRoughK,0.18,mojado);
    spNW=normalize(mix(spNW,wn,mojado*0.6));
    float esp=smoothstep(0.17,0.0,abs(vSpH-linea))*smoothstep(0.30,0.62,m3.g+0.35*texture2D(uTexN,q*0.21+uT*0.01).a);
    if(uLiqTipo==1)col=mix(col,vec3(0.95),esp*0.75*(1.0-rockK)*smoothstep(500.0,60.0,camD));
  }
  // nieve: se acumula en lo alto y en lo llano, y rellena los huecos de la textura
  float sn=smoothstep(uSnow-16.0,uSnow+8.0,vSpH+nA*30.0+(s2.b-0.4)*10.0)*(1.0-smoothstep(0.30,0.46,slope+(r2.b-0.5)*0.15));
  col=mix(col,uNieve*(0.80+0.30*s1.a+0.08*nC),sn);
  spNW=normalize(mix(spNW,normalize(wn+vec3(t2.x,0.0,t2.y)*0.5),sn*0.8));
  cav=mix(cav,1.0,sn*0.8);
  spRoughK=mix(spRoughK,0.62,sn);
  // bajo el líquido: absorción y cáusticas
  if((uLiqTipo==1||uLiqTipo==4)&&vSpH<uSea){
    float dep=uSea-vSpH;
    float c1=texture2D(uTexN,q*0.11+vec2(uT*0.014,uT*0.009)).b,c2=texture2D(uTexN,q*0.13-vec2(uT*0.011,uT*0.015)+0.4).b;
    col=mix(col*vec3(0.72,0.90,1.0),mix(uMar1,uMar0,0.35)*0.45,1.0-exp(-dep*0.30));
    col+=uMar1*smoothstep(0.08,0.55,c1*c2*2.0+min(c1,c2))*1.1*exp(-dep*0.35)*uDia;
    spRoughK=0.6;
  }
  diffuseColor.rgb=max(col,0.0)*cav*mix(0.62,1.0,vSpAO);
}
`;

function crearMaterialTerreno(U, P, campo, perfilU) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0.0 });
  parchear(mat, U, 'terreno', {
    uniforms: perfilU,
    vertPars: 'attribute vec4 aMorph;\nattribute vec3 aLod;\nattribute vec4 aBio;\nvarying float vSpH;\nvarying vec3 vSpN;\nvarying vec4 vSpBio;\nvarying float vSpAO;\nfloat spK;\n',
    vertNormal: /* glsl */`
      float spDist=distance(position,cameraPosition);
      spK=clamp((spDist-aLod.x)/max(aLod.y-aLod.x,1e-3),0.0,1.0);
      vec3 objectNormal=normalize(mix(normal,aMorph.yzw,spK));
      #ifdef USE_TANGENT
        vec3 objectTangent=vec3(tangent.xyz);
      #endif`,
    vertBegin: /* glsl */`
      vec3 transformed=vec3(position);
      transformed.y=mix(position.y,aMorph.x,spK);
      vSpH=transformed.y;
      vSpN=objectNormal;
      vSpBio=aBio;
      vSpAO=aLod.z;`,
    fragPars: TERRENO_FRAG_PARS,
    color: TERRENO_COLOR,
    rough: 'roughnessFactor=spRoughK;',
    normal: 'normal=normalize((viewMatrix*vec4(spNW,0.0)).xyz);',
    emis: 'totalEmissiveRadiance+=spEmisT;',
  });
  return mat;
}

/* --- generación de un trozo --- */
function generarTrozo(campo, x0, z0, size, res, mStart, mEnd, conBio = true) {
  const n = res + 1, B = 2, NS = n + 2 * B, step = size / res;
  const H = new Float32Array(NS * NS);
  for (let j = 0; j < NS; j++) {
    const z = z0 + (j - B) * step;
    for (let i = 0; i < NS; i++) H[j * NS + i] = campo.altura(x0 + (i - B) * step, z);
  }
  const nv = n * n, nSk = 4 * res;
  const total = nv + nSk;
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), mor = new Float32Array(total * 4), lod = new Float32Array(total * 3), bio = new Float32Array(total * 4);
  const hAt = (i, j) => H[(j + B) * NS + (i + B)];
  let minY = Infinity, maxY = -Infinity;
  const tmpBio = [0, 0, 0, 0];
  const pn = new Float32Array(nv * 3); // normal del padre (paso doble)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i;
    const dx2 = hAt(i + 2, j) - hAt(i - 2, j), dz2 = hAt(i, j + 2) - hAt(i, j - 2);
    let ax = -dx2 / (4 * step), az = -dz2 / (4 * step); const l = Math.hypot(ax, 1, az);
    pn[k * 3] = ax / l; pn[k * 3 + 1] = 1 / l; pn[k * 3 + 2] = az / l;
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, x = x0 + i * step, z = z0 + j * step, y = hAt(i, j);
    pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    const dx = hAt(i + 1, j) - hAt(i - 1, j), dz = hAt(i, j + 1) - hAt(i, j - 1);
    let ax = -dx / (2 * step), az = -dz / (2 * step); const l = Math.hypot(ax, 1, az);
    nor[k * 3] = ax / l; nor[k * 3 + 1] = 1 / l; nor[k * 3 + 2] = az / l;
    // altura y normal del nivel padre (rejilla de paso doble, misma diagonal)
    const oi = i & 1, oj = j & 1;
    let mh, k1, k2;
    if (!oi && !oj) { mh = y; k1 = k; k2 = k; }
    else if (oi && !oj) { mh = (hAt(i - 1, j) + hAt(i + 1, j)) / 2; k1 = k - 1; k2 = k + 1; }
    else if (!oi && oj) { mh = (hAt(i, j - 1) + hAt(i, j + 1)) / 2; k1 = k - n; k2 = k + n; }
    else { mh = (hAt(i - 1, j - 1) + hAt(i + 1, j + 1)) / 2; k1 = k - n - 1; k2 = k + n + 1; }
    mor[k * 4] = mh;
    let mx = (pn[k1 * 3] + pn[k2 * 3]) / 2, my = (pn[k1 * 3 + 1] + pn[k2 * 3 + 1]) / 2, mz = (pn[k1 * 3 + 2] + pn[k2 * 3 + 2]) / 2;
    const ml = Math.hypot(mx, my, mz) || 1; mor[k * 4 + 1] = mx / ml; mor[k * 4 + 2] = my / ml; mor[k * 4 + 3] = mz / ml;
    // oclusión por concavidad: los valles y las grietas quedan más oscuros que las crestas
    const lap = (hAt(i - 2, j) + hAt(i + 2, j) + hAt(i, j - 2) + hAt(i, j + 2)) * 0.25 - y;
    lod[k * 3] = mStart; lod[k * 3 + 1] = mEnd; lod[k * 3 + 2] = clamp(0.92 - lap / (step * 2) * 0.9, 0, 1);
    if (conBio) campo.bio(x, z, tmpBio);
    bio[k * 4] = tmpBio[0]; bio[k * 4 + 1] = tmpBio[1]; bio[k * 4 + 2] = tmpBio[2]; bio[k * 4 + 3] = tmpBio[3];
  }
  // faldones: copia del borde hundida
  const sk = Math.max(1.2, step * 2.5);
  const borde = [];
  for (let i = 0; i < res; i++) borde.push(i);                       // z0 (j=0)
  for (let j = 0; j < res; j++) borde.push(j * n + res);             // x1
  for (let i = res; i > 0; i--) borde.push(res * n + i);             // z1
  for (let j = res; j > 0; j--) borde.push(j * n);                   // x0
  for (let b = 0; b < nSk; b++) {
    const s = borde[b], d = nv + b;
    pos[d * 3] = pos[s * 3]; pos[d * 3 + 1] = pos[s * 3 + 1] - sk; pos[d * 3 + 2] = pos[s * 3 + 2];
    for (let c = 0; c < 3; c++) nor[d * 3 + c] = nor[s * 3 + c];
    mor[d * 4] = mor[s * 4] - sk; for (let c = 1; c < 4; c++) mor[d * 4 + c] = mor[s * 4 + c];
    lod[d * 3] = mStart; lod[d * 3 + 1] = mEnd; lod[d * 3 + 2] = lod[s * 3 + 2];
    for (let c = 0; c < 4; c++) bio[d * 4 + c] = bio[s * 4 + c];
  }
  const idx = new (total > 65535 ? Uint32Array : Uint16Array)(res * res * 6 + nSk * 6);
  let t = 0;
  for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    idx[t++] = a; idx[t++] = d; idx[t++] = b;
    idx[t++] = a; idx[t++] = c; idx[t++] = d;
  }
  for (let b = 0; b < nSk; b++) {
    const s0 = borde[b], s1 = borde[(b + 1) % nSk], d0 = nv + b, d1 = nv + ((b + 1) % nSk);
    idx[t++] = s0; idx[t++] = s1; idx[t++] = d0;
    idx[t++] = s1; idx[t++] = d1; idx[t++] = d0;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aMorph', new THREE.BufferAttribute(mor, 4));
  g.setAttribute('aLod', new THREE.BufferAttribute(lod, 3));
  g.setAttribute('aBio', new THREE.BufferAttribute(bio, 4));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.boundingBox = new THREE.Box3(new THREE.Vector3(x0, minY - sk, z0), new THREE.Vector3(x0 + size, maxY, z0 + size));
  g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
  // el radio crece con la curvatura (los trozos lejanos bajan): margen amplio para no recortarlos de más
  g.boundingSphere.radius += size * 0.15 + 30;
  return { geo: g, minY, maxY };
}

function crearTerreno(campo, mat, cfg) {
  const grupo = new THREE.Group(); grupo.name = 'sp-terreno';
  const nodos = new Map();
  const cola = new Set();
  const res = cfg.res, minSize = cfg.minSize, F = cfg.F ?? 1.6;
  const niveles = cfg.niveles;
  const rootSize = minSize * Math.pow(2, niveles);
  campo.pasoFino = minSize / res;
  let usados = 0, marca = 0, pendientes = 0, generados = 0;
  const clave = (s, ix, iz) => s + ':' + ix + ':' + iz;
  function nodo(size, ix, iz, padre) {
    const k = clave(size, ix, iz);
    let n = nodos.get(k);
    if (!n) {
      n = { k, size, ix, iz, x0: ix * size, z0: iz * size, mesh: null, minY: padre ? padre.minY : campo.hMin - 50, maxY: padre ? padre.maxY : campo.hMax + 50, uso: 0, prio: 0 };
      nodos.set(k, n);
    }
    return n;
  }
  const _c = V3();
  function distCaja(n, c) {
    const dx = Math.max(n.x0 - c.x, 0, c.x - (n.x0 + n.size));
    const dz = Math.max(n.z0 - c.z, 0, c.z - (n.z0 + n.size));
    const dy = Math.max(n.minY - c.y, 0, c.y - n.maxY);
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }
  function pedir(n, d) { if (!n.mesh) { n.prio = d; cola.add(n); } }
  const visibles = [];
  function visitar(n, c) {
    const d = distCaja(n, c);
    if (d > cfg.vista) return;
    n.uso = marca;
    const partir = n.size > minSize && d < F * n.size;
    if (partir) {
      const h = n.size / 2, ix = n.ix * 2, iz = n.iz * 2;
      const hijos = [nodo(h, ix, iz, n), nodo(h, ix + 1, iz, n), nodo(h, ix, iz + 1, n), nodo(h, ix + 1, iz + 1, n)];
      if (hijos.every((x) => x.mesh)) { for (const x of hijos) visitar(x, c); return; }
      for (const x of hijos) { x.uso = marca; pedir(x, distCaja(x, c)); }
    }
    if (n.mesh) visibles.push(n); else pedir(n, d);
  }
  function construir(n) {
    const s = n.size;
    const mEnd = 2 * F * s * 0.985, mStart = mEnd * 0.72;
    const r = generarTrozo(campo, n.x0, n.z0, s, res, mStart, mEnd);
    const m = new THREE.Mesh(r.geo, mat);
    m.matrixAutoUpdate = false; m.updateMatrix();
    m.receiveShadow = true;
    m.castShadow = s <= minSize * 4;
    m.visible = false;
    m.userData.nodo = n;
    n.mesh = m; n.minY = r.minY; n.maxY = r.maxY;
    grupo.add(m);
    generados++;
  }
  let ultima = null;
  function update(c, presupuestoMs = cfg.presupuesto ?? 5) {
    marca++;
    visibles.length = 0;
    const R = Math.ceil(cfg.vista / rootSize) + 1;
    const cx = Math.floor(c.x / rootSize), cz = Math.floor(c.z / rootSize);
    for (let iz = cz - R; iz <= cz + R; iz++) for (let ix = cx - R; ix <= cx + R; ix++) visitar(nodo(rootSize, ix, iz, null), c);
    for (const ch of grupo.children) ch.visible = false;
    for (const n of visibles) n.mesh.visible = true;
    // generar por prioridad (cercanos primero; los niveles gruesos antes que sus hijos)
    pendientes = cola.size;
    let nuevos = 0;
    if (cola.size) {
      const lista = [...cola].sort((a, b) => (a.prio - b.prio) || (b.size - a.size));
      const t0 = now();
      for (const n of lista) {
        if (n.uso !== marca) { cola.delete(n); continue; }
        construir(n); cola.delete(n); nuevos++;
        if (now() - t0 > presupuestoMs) break;
      }
      pendientes = cola.size;
    }
    pendientes += nuevos;
    // liberar trozos que no se usan desde hace rato
    if (nodos.size > cfg.maxNodos) {
      const viejos = [...nodos.values()].filter((n) => n.mesh && marca - n.uso > 90).sort((a, b) => a.uso - b.uso);
      for (const n of viejos.slice(0, nodos.size - cfg.maxNodos)) { grupo.remove(n.mesh); n.mesh.geometry.dispose(); n.mesh = null; nodos.delete(n.k); }
      for (const [k, n] of nodos) if (!n.mesh && marca - n.uso > 90) nodos.delete(k);
    }
    ultima = c.clone();
    return pendientes;
  }
  function regenerarZona(x, z, radio) {
    // tras tallar cuevas: rehacer los trozos que tocan la zona
    for (const n of nodos.values()) {
      if (!n.mesh) continue;
      const dx = Math.max(n.x0 - x, 0, x - (n.x0 + n.size)), dz = Math.max(n.z0 - z, 0, z - (n.z0 + n.size));
      if (Math.hypot(dx, dz) < radio) { grupo.remove(n.mesh); n.mesh.geometry.dispose(); n.mesh = null; }
    }
  }
  function dispose() {
    for (const n of nodos.values()) if (n.mesh) n.mesh.geometry.dispose();
    nodos.clear(); cola.clear();
    grupo.clear();
  }
  return {
    grupo, update, dispose, regenerarZona,
    get pendientes() { return pendientes; }, get generados() { return generados; },
    get visibles() { return visibles.length; }, rootSize,
  };
}
