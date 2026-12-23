
/* ---------------------------------------------------------------------
   Terreno con LOD: quadtree de trozos (chunks) alineados a una rejilla
   global. Cada trozo lleva la altura del nivel padre por vértice y se
   "geomorfa" con la distancia, así que no hay saltos al cambiar de nivel.
   Faldones en los bordes tapan cualquier grieta residual. La generación
   va repartida entre fotogramas con un presupuesto de milisegundos.
   --------------------------------------------------------------------- */
const TERRENO_FRAG_PARS = /* glsl */`
varying float vSpH;
varying vec3 vSpN;
varying vec4 vSpBio;
uniform float uSea;
uniform int uLiqTipo;
uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3;
uniform vec3 uRoca; uniform vec3 uArena; uniform vec3 uNieve; uniform vec3 uMar0; uniform vec3 uMar1;
uniform vec3 uEmis; uniform float uEmisK; uniform float uBiolum;
uniform float uHMin; uniform float uHMax; uniform float uSnow; uniform int uArq; uniform float uRug; uniform float uVeg;
uniform vec4 uCapA[6]; uniform vec4 uCapB[6]; uniform int uNumCap;
vec3 spRamp4(vec3 a,vec3 b,vec3 c,vec3 d,float t){
  t=clamp(t,0.0,1.0);
  if(t<0.333)return mix(a,b,t*3.0);
  if(t<0.666)return mix(b,c,(t-0.333)*3.0);
  return mix(c,d,(t-0.666)*3.0);
}
vec3 spBumpN(vec3 pos,vec3 N,float h){
  vec3 dpx=dFdx(pos),dpy=dFdy(pos);
  float dhx=dFdx(h),dhy=dFdy(h);
  vec3 r1=cross(dpy,N),r2=cross(N,dpx);
  float det=dot(dpx,r1);
  if(abs(det)<1e-7)return N;
  vec3 g=(dhx*r1+dhy*r2)/det;
  return normalize(N-g);
}
float spDetalle;
float spRoughK;
vec3 spEmisT;
`;

const TERRENO_COLOR = /* glsl */`
{
  vec2 q=vSpWorld.xz+vec2(0.0);
  vec3 wn=normalize(vSpN);
  float camD=distance(cameraPosition,vSpWorld);
  float nA=fbm2(q*0.0045,3);
  float nB=sn2(q*0.06);
  float nC=sn2(q*0.47);
  float slope=1.0-clamp(wn.y,0.0,1.0);
  float sea=uLiqTipo>0?uSea:uHMin;
  float t=clamp((vSpH-max(sea,uHMin))/max(uHMax-max(sea,uHMin),20.0),0.0,1.0);
  t=clamp(pow(t,0.8)+nA*0.12+(vSpBio.y-0.5)*0.12,0.0,1.0);
  vec3 land=spRamp4(uC0,uC1,uC2,uC3,t);
  land=mix(land,mix(uC0,uC1,0.55)*(0.9+0.2*vSpBio.y),clamp((vSpBio.x-0.45)*0.6*uVeg,0.0,0.45));
  land*=0.86+0.26*(nB*0.5+0.5);
  float rockK=smoothstep(0.30,0.52,slope+nB*0.07);
  float strata=sin(vSpH*0.85+nA*6.0+sn2(q*0.02)*3.0)*0.5+0.5;
  vec3 rock=uRoca*(0.7+0.5*strata)*(0.88+0.24*(nC*0.5+0.5));
  vec3 col=mix(land,rock,rockK);
  spRoughK=0.92;
  spEmisT=vec3(0.0);
  spDetalle=1.0;
  // rasgos de cada arquetipo
  if(uArq==1){ // desierto: rizos de arena y salares
    float riz=sin(dot(q,vec2(0.83,0.56))*2.6+nB*3.0+nC*0.8)*0.5+0.5;
    col*=0.93+0.1*riz*(1.0-rockK);
    float sal=vSpBio.z;
    float grieta=smoothstep(0.08,0.0,abs(sn2(q*0.35)))*sal;
    col=mix(col,vec3(0.93,0.9,0.86)*(0.95-grieta*0.4),sal*0.9);
  } else if(uArq==7){ // volcánico: grietas incandescentes y calor cerca de la lava
    float cr=1.0-abs(sn2(q*0.05+vec2(sn2(q*0.013))*0.6));
    float cr2=1.0-abs(sn2(q*0.19+3.7));
    float g=pow(cr,26.0)*0.9+pow(cr2,40.0)*0.45;
    g*=(1.0-rockK*0.5);
    float cerca=uLiqTipo==2?smoothstep(uSea+4.5,uSea+0.2,vSpH):0.0;
    spEmisT=uEmis*(g*(0.55+0.9*uNight)+cerca*cerca*1.6)*uEmisK;
    col=mix(col,col*0.45,g);
    col=mix(col,vec3(0.86,0.78,0.3),smoothstep(0.62,0.9,vSpBio.y*nA+0.5)*0.25); // azufre
  } else if(uArq==8){ // helado: grietas azules y escarcha
    float cr=pow(1.0-abs(sn2(q*0.035)),34.0);
    col=mix(col,uMar1*0.6,cr*0.7);
    spEmisT=uEmis*cr*0.25*uEmisK;
    spRoughK=0.35+0.4*(nC*0.5+0.5);
  } else if(uArq==5){ // tundra: escarcha a manchas
    col=mix(col,uNieve,smoothstep(0.55,0.85,nA*0.5+0.5+vSpBio.z*0.2)*0.55);
  } else if(uArq==0||uArq==9){ // rocoso/cristal: polvo claro en lo llano, roca oscura en pendientes
    col=mix(col,col*1.18,smoothstep(0.2,0.0,slope)*0.4);
    if(uArq==9){
      float v=pow(1.0-abs(sn2(q*0.04+vec2(nA))),40.0);
      spEmisT=uEmis*v*(0.35+0.9*uNight)*uEmisK;
    }
  } else if(uArq==4||uArq==10||uArq==2||uArq==3){ // vergel, hongos, islas: praderas de flores
    float fl=vSpBio.z*(1.0-rockK)*smoothstep(0.55,0.95,nC*0.5+0.5+nB*0.3);
    col=mix(col,mix(uArena,uEmis,0.5)*1.1,fl*0.25);
  } else if(uArq==6){ // pantano: musgo húmedo
    col*=0.8+0.2*(nB*0.5+0.5);
  } else if(uArq==11){ // mar de nubes
    col=mix(uC2,uC3,clamp(nA*0.5+0.5+slope,0.0,1.0));
  }
  // bioluminiscencia: motas en el suelo de noche
  if(uBiolum>0.05&&uArq!=11){
    float m=smoothstep(0.82,0.97,sn2(q*0.9+7.1))*(0.4+vSpBio.x)*(1.0-rockK);
    spEmisT+=mix(uEmis,uC3,0.3)*m*uBiolum*uNight*0.9;
  }
  // playa
  if(uLiqTipo==1||uLiqTipo==4){
    float b=1.0-smoothstep(uSea+0.6+nB*0.5,uSea+2.0+nB*1.1,vSpH);
    col=mix(col,uArena*(0.92+0.14*nC),b*(1.0-rockK*0.7));
    float mojado=1.0-smoothstep(uSea-0.05,uSea+0.45+0.12*sin(uT*0.8+q.x*0.05),vSpH);
    col*=1.0-mojado*0.32;
    spRoughK=mix(spRoughK,0.28,mojado);
  }
  // nieve
  float sn=smoothstep(uSnow-18.0+nA*24.0,uSnow+6.0+nA*24.0,vSpH)*(1.0-smoothstep(0.42,0.68,slope));
  col=mix(col,uNieve*(0.92+0.1*nC),sn);
  spRoughK=mix(spRoughK,0.72,sn);
  // bajo el líquido
  if((uLiqTipo==1||uLiqTipo==4)&&vSpH<uSea){
    float dep=uSea-vSpH;
    float ca=pow(1.0-abs(sn2(q*0.32+vec2(uT*0.18,uT*0.11))),6.0)+pow(1.0-abs(sn2(q*0.5-vec2(uT*0.13,uT*0.2))),8.0);
    col=mix(col*vec3(0.78,0.92,1.0),uMar1*0.55,1.0-exp(-dep*0.28));
    col+=uMar1*ca*0.22*exp(-dep*0.22);
    spRoughK=0.5;
  }
  spDetalle=1.0-sn*0.6;
  diffuseColor.rgb=col;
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
      if(distance(P,c)<r&&P.y>suelo+0.15)discard;
    }
  }
}
`;

function crearMaterialTerreno(U, P, campo, perfilU) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0.0 });
  const u = perfilU;
  parchear(mat, U, 'terreno', {
    uniforms: u,
    vertPars: 'attribute vec4 aMorph;\nattribute vec2 aLod;\nattribute vec4 aBio;\nvarying float vSpH;\nvarying vec3 vSpN;\nvarying vec4 vSpBio;\nfloat spK;\n',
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
      vSpBio=aBio;`,
    fragPars: TERRENO_FRAG_PARS,
    color: TERRENO_COLOR,
    rough: 'roughnessFactor=spRoughK;',
    normal: /* glsl */`
      {
        float camD=distance(cameraPosition,vSpWorld);
        float fade=smoothstep(38.0,5.0,camD)*spDetalle;
        if(fade>0.01){
          vec2 q=vSpWorld.xz;
          float hb=(sn2(q*0.55)*0.6+sn2(q*1.35)*0.25+sn2(q*3.1)*0.08)*uRug*0.09*fade;
          normal=spBumpN(-vViewPosition,normal,hb);
        }
      }`,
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
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), mor = new Float32Array(total * 4), lod = new Float32Array(total * 2), bio = new Float32Array(total * 4);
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
    lod[k * 2] = mStart; lod[k * 2 + 1] = mEnd;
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
    lod[d * 2] = mStart; lod[d * 2 + 1] = mEnd;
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
  g.setAttribute('aLod', new THREE.BufferAttribute(lod, 2));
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
