// Mundo nebular · equipo G («física imposible»)
// Un planeta que no ha salido todavía de su nebulosa. El gas es un volumen de verdad: una esfera que se
// recorre a pasos cortos leyendo un cubo de ruido 3D (64³, calculado una vez y compartido por todos los
// mundos), con gas que emite, polvo que absorbe y estrellas recién nacidas que lo iluminan desde dentro.
// Cinco formas: capullo con una boca por la que asoma el planeta, remanente de filamentos, pilares de
// polvo, anillo de gas y remolino espiral. El planeta recibe la luz de color de esas mismas estrellas.

const VARIANTES = [
  {
    id: 'capullo', v: 0, nombre: 'Capullo rosa', peso: 24, extent: 2.1, forma: 'capullo de seda luminosa', dens: [0.9, 1.2],
    pals: [ // gas A (denso), gas B (tenue), gas C (junto a las estrellas), polvo, estrella
      { a: [0.92, 0.85, 0.52], b: [0.8, 0.7, 0.42], c: [0.06, 0.95, 0.66], p: [0.9, 0.45, 0.07], s: [0.11, 0.9, 0.86], m: 1 },
      { a: [0.95, 0.8, 0.56], b: [0.52, 0.7, 0.4], c: [0.1, 0.95, 0.68], p: [0.95, 0.4, 0.07], s: [0.56, 0.9, 0.88], m: 0 },
      { a: [0.89, 0.75, 0.55], b: [0.69, 0.7, 0.5], c: [0.95, 0.9, 0.74], p: [0.78, 0.5, 0.07], s: [0.93, 0.8, 0.88], m: 3 },
    ],
  },
  {
    id: 'remanente', v: 1, nombre: 'Remanente', peso: 20, extent: 1.92, forma: 'cáscara de filamentos de una estrella que se despidió a lo grande', dens: [0.95, 1.25],
    pals: [
      { a: [0.04, 0.95, 0.55], b: [0.52, 0.8, 0.42], c: [0.5, 0.8, 0.62], p: [0.04, 0.5, 0.06], s: [0.55, 0.9, 0.88], m: 2 },
      { a: [0.5, 0.85, 0.5], b: [0.93, 0.8, 0.45], c: [0.94, 0.85, 0.68], p: [0.55, 0.4, 0.06], s: [0.6, 0.9, 0.88], m: 4 },
      { a: [0.09, 0.95, 0.56], b: [0.62, 0.75, 0.5], c: [0.12, 0.95, 0.7], p: [0.08, 0.5, 0.06], s: [0.13, 0.9, 0.86], m: 1 },
    ],
  },
  {
    id: 'pilares', v: 2, nombre: 'Pilares', peso: 20, extent: 2.15, forma: 'columnas de polvo de miles de kilómetros', dens: [0.95, 1.15],
    pals: [
      { a: [0.49, 0.7, 0.32], b: [0.56, 0.75, 0.34], c: [0.1, 0.95, 0.62], p: [0.05, 0.55, 0.2], s: [0.56, 0.9, 0.9], m: 0 },
      { a: [0.92, 0.6, 0.36], b: [0.74, 0.65, 0.4], c: [0.06, 0.95, 0.64], p: [0.02, 0.5, 0.19], s: [0.09, 0.9, 0.88], m: 0 },
      { a: [0.6, 0.7, 0.4], b: [0.5, 0.6, 0.3], c: [0.96, 0.85, 0.66], p: [0.8, 0.4, 0.2], s: [0.62, 0.9, 0.9], m: 4 },
    ],
  },
  {
    id: 'anillo', v: 3, nombre: 'Anillo de gas', peso: 18, extent: 2.2, forma: 'trenza de gas de tres cabos, regalo de una estrella jubilada', dens: [0.9, 1.15],
    pals: [
      { a: [0.02, 0.9, 0.52], b: [0.49, 0.85, 0.45], c: [0.13, 0.95, 0.6], p: [0.02, 0.5, 0.06], s: [0.55, 0.8, 0.9], m: 2 },
      { a: [0.88, 0.8, 0.52], b: [0.56, 0.85, 0.5], c: [0.78, 0.8, 0.68], p: [0.75, 0.5, 0.06], s: [0.6, 0.9, 0.9], m: 0 },
      { a: [0.09, 0.95, 0.54], b: [0.42, 0.7, 0.42], c: [0.15, 0.95, 0.66], p: [0.06, 0.5, 0.06], s: [0.12, 0.8, 0.88], m: 3 },
    ],
  },
  {
    id: 'remolino', v: 4, nombre: 'Violeta profundo', peso: 18, extent: 2.4, forma: 'remolino en espiral, como una galaxia de bolsillo', dens: [0.95, 1.2],
    pals: [
      { a: [0.76, 0.8, 0.5], b: [0.68, 0.8, 0.45], c: [0.9, 0.9, 0.68], p: [0.74, 0.55, 0.06], s: [0.58, 0.9, 0.88], m: 1 },
      { a: [0.71, 0.8, 0.52], b: [0.56, 0.8, 0.45], c: [0.8, 0.9, 0.74], p: [0.7, 0.5, 0.06], s: [0.13, 0.9, 0.88], m: 4 },
      { a: [0.82, 0.75, 0.5], b: [0.72, 0.8, 0.4], c: [0.05, 0.95, 0.68], p: [0.8, 0.5, 0.07], s: [0.55, 0.9, 0.88], m: 2 },
    ],
  },
];
// planetas que asoman entre el gas: mar hondo, mar claro, tierra baja, tierra alta
const MUNDOS = [
  { n: 'océano turquesa y tierras lavanda', suelo: 'arena violeta', c: [[0.52, 0.75, 0.13], [0.49, 0.6, 0.38], [0.75, 0.3, 0.42], [0.8, 0.35, 0.68]], mar: 0.5, civ: [0.12, 0.9, 0.7] },
  { n: 'océano índigo y praderas de jade', suelo: 'pradera húmeda', c: [[0.66, 0.65, 0.16], [0.58, 0.6, 0.4], [0.42, 0.4, 0.3], [0.2, 0.35, 0.55]], mar: 0.52, civ: [0.09, 0.95, 0.7] },
  { n: 'desiertos de cobalto', suelo: 'arena azul', c: [[0.6, 0.5, 0.15], [0.58, 0.45, 0.34], [0.55, 0.35, 0.42], [0.1, 0.4, 0.68]], mar: 0.3, civ: [0.13, 0.9, 0.72] },
  { n: 'mares de vino y costas doradas', suelo: 'arena dorada', c: [[0.86, 0.5, 0.13], [0.9, 0.45, 0.33], [0.07, 0.42, 0.32], [0.1, 0.4, 0.62]], mar: 0.53, civ: [0.5, 0.8, 0.75] },
  { n: 'hielo nacarado', suelo: 'hielo', c: [[0.55, 0.45, 0.3], [0.52, 0.4, 0.55], [0.6, 0.25, 0.62], [0.65, 0.2, 0.82]], mar: 0.42, civ: [0.08, 0.95, 0.68] },
];

/* ---------- Cubo de ruido (una vez por página) ---------- */
let CUBO = null;
function* cuboRuido() {
  if (CUBO) return CUBO;
  const N = 64, T = N * N * N;
  let s = 0x3c6ef372;
  const r = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  const suma = new Float32Array(T);
  const octava = function* (f, amp, cresta) { // ruido de valor que se repite cada N texeles
    const L = new Float32Array(f * f * f); for (let i = 0; i < L.length; i++) L[i] = r();
    const i0 = new Int32Array(N), i1 = new Int32Array(N), w = new Float32Array(N);
    for (let i = 0; i < N; i++) { const x = (i / N) * f, a = Math.floor(x), t = x - a; i0[i] = a % f; i1[i] = (a + 1) % f; w[i] = t * t * t * (t * (t * 6 - 15) + 10); }
    let o = 0;
    for (let z = 0; z < N; z++) {
      if ((z & 7) === 0) yield 'cubo';
      const z0 = i0[z] * f * f, z1 = i1[z] * f * f, wz = w[z];
      for (let y = 0; y < N; y++) {
        const y0 = i0[y] * f, y1 = i1[y] * f, wy = w[y];
        for (let x = 0; x < N; x++, o++) {
          const a = i0[x], b = i1[x], wx = w[x];
          const c00 = L[z0 + y0 + a] + (L[z0 + y0 + b] - L[z0 + y0 + a]) * wx, c10 = L[z0 + y1 + a] + (L[z0 + y1 + b] - L[z0 + y1 + a]) * wx;
          const c01 = L[z1 + y0 + a] + (L[z1 + y0 + b] - L[z1 + y0 + a]) * wx, c11 = L[z1 + y1 + a] + (L[z1 + y1 + b] - L[z1 + y1 + a]) * wx;
          const c0 = c00 + (c10 - c00) * wy, c1 = c01 + (c11 - c01) * wy, v = c0 + (c1 - c0) * wz;
          suma[o] += amp * (cresta ? 1 - Math.abs(2 * v - 1) : v);
        }
      }
    }
  };
  const datos = new Uint8Array(T * 4);
  const vuelca = function* (canal, exp = 1) {
    let mn = 1e9, mx = -1e9; for (let i = 0; i < T; i++) { const v = suma[i]; if (v < mn) mn = v; if (v > mx) mx = v; }
    yield 'cubo'; const k = 1 / (mx - mn); for (let i = 0; i < T; i++) { if ((i & 65535) === 65535) yield 'cubo'; const v = (suma[i] - mn) * k; datos[i * 4 + canal] = Math.round(255 * (exp === 1 ? v : Math.pow(v, exp))); suma[i] = 0; }
  };
  yield* octava(4, 0.5); yield* octava(8, 0.27); yield* octava(16, 0.15); yield* octava(32, 0.08); yield* vuelca(0);              // R: nubes
  yield* octava(5, 0.5, true); yield* octava(10, 0.3, true); yield* octava(20, 0.16, true); yield* vuelca(1, 1.4);          // G: hebras
  yield* octava(9, 0.5); yield* octava(18, 0.3); yield* octava(32, 0.2); yield* vuelca(2);                                  // B: detalle
  { // A: burbujas (distancia al punto más cercano)
    const f = 6, P = new Float32Array(f * f * f * 3); for (let i = 0; i < P.length; i++) P[i] = r();
    let o = 0;
    for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, o++) {
      if ((o & 4095) === 4095) yield 'cubo';
      const X = x / N * f, Y = y / N * f, Z = z / N * f, cx = Math.floor(X), cy = Math.floor(Y), cz = Math.floor(Z); let m = 9;
      for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const q = (((cz + k + f) % f) * f * f + ((cy + j + f) % f) * f + ((cx + i + f) % f)) * 3;
        const a = cx + i + P[q] - X, b = cy + j + P[q + 1] - Y, c = cz + k + P[q + 2] - Z, d = a * a + b * b + c * c; if (d < m) m = d;
      }
      suma[o] = 1 - Math.sqrt(m);
    }
    yield* vuelca(3);
  }
  CUBO = { N, datos };
  return CUBO;
}

/* ---------- GLSL ---------- */
// Densidad del gas y del polvo en p (radio 1 = suelo del planeta). Devuelve x gas, y polvo, z tono 0..1, w luz interior
const CAMPO = /* glsl */`
precision highp sampler3D;
uniform sampler3D uVol;uniform float uTime;uniform float uRN;uniform vec4 uA;uniform vec4 uBoca;uniform vec3 uDe;uniform vec4 uCol[6];uniform vec4 uColB[6];
const mat3 MG=mat3(0.36,0.48,-0.80,-0.80,0.60,0.0,0.48,0.64,0.60);
vec4 V(vec3 p){return textureLod(uVol,p,0.0);}
vec4 campo(vec3 p){
  float r=length(p);if(r>uRN||r<0.99)return vec4(0.0);
  vec3 de=uDe+vec3(0.0,uTime*0.0025,0.0);
  float suelo=smoothstep(1.02,1.12,r);
  #if VAR==0
    // capullo: hebras enrolladas alrededor de un eje, con una boca abierta
    float g=(r-1.0)*1.5+p.y*0.7;float c=cos(g),s=sin(g);vec3 q=vec3(p.x*c+p.z*s,p.y*0.72,-p.x*s+p.z*c);
    vec4 a=V(q*uA.x+de);
    float bo=dot(p/r,uBoca.xyz)+(a.x-0.5)*0.5;
    float env=suelo*smoothstep(uRN,uRN-0.75,r+(a.x-0.42)*1.5)*smoothstep(uBoca.w+0.14,uBoca.w-0.2,bo);
    if(env<0.004)return vec4(0.0);
    vec4 b=V(MG*(q*vec3(1.0,2.0,1.0))*uA.x*2.4+a.xyz*0.34+de);
    float f=a.x*0.55+b.x*0.45;float hebra=smoothstep(0.55,0.95,b.y);
    float gas=(pow(smoothstep(0.36,0.82,f),1.5)*1.25+hebra*0.9*smoothstep(0.35,0.62,a.x))*env;
    float po=smoothstep(0.50,0.64,a.w*0.5+b.z*0.5+(0.5-a.z)*0.25)*env*smoothstep(1.95,1.3,r);
    return vec4(gas,po,clamp(a.y*1.3-0.25+(r-1.45)*0.9,0.0,1.0),0.0);
  #elif VAR==1
    // remanente: red de filamentos en una cáscara abollada, con hebras que caen hacia dentro
    vec3 n=p/r;vec4 a=V(n*0.23+de);
    float x=r-uA.y-(a.x-0.5)*0.55;
    float env=x>0.0?exp(-x*x*210.0):exp(-x*x*26.0);env*=suelo;
    if(env<0.01)return vec4(0.0);
    vec4 w=V(p*0.30+de.zxy);vec3 q=p*uA.x+(w.xyz-0.5)*0.30;
    vec4 b=V(q+de);vec4 e=V(MG*q*2.2+b.xyz*0.10+de);
    float f1=smoothstep(0.66,0.96,b.y);float f2=smoothstep(0.66,0.97,e.y);
    float cla=smoothstep(0.34,0.60,w.x);float piel=exp(-x*x*260.0);
    float gas=(f1*f1*3.4+f2*f2*(0.5+1.6*f1)*cla*1.5+0.05)*env+piel*(0.10+0.5*f2);
    return vec4(gas*1.6,f1*smoothstep(0.55,0.8,e.w)*env*0.2,clamp(0.40+x*5.0+(w.z-0.5)*1.1,0.0,1.0),0.0);
  #elif VAR==2
    // pilares de polvo que suben desde abajo, deshilachados por la luz de las estrellas
    vec4 a=V(p*uA.x+de);
    float env=suelo*smoothstep(uRN,uRN-0.95,r+(a.x-0.45)*1.4)*(0.08+0.92*smoothstep(0.75,-0.75,p.z*uBoca.z+0.15*p.x));
    float mejor=-9.0,al=0.0;
    for(int i=0;i<NP2;i++){
      vec4 P=uCol[i];vec4 Q=uColB[i]; // P: pie xyz, w radio · Q: punta xyz, w grosor de punta
      vec3 ax=Q.xyz-P.xyz;float h=clamp(dot(p-P.xyz,ax)/dot(ax,ax),0.0,1.0);
      vec3 c=P.xyz+ax*h,z=p-c;float lim=max(P.w,Q.w)*2.5+0.30;if(dot(z,z)>lim*lim)continue; // lejos de este pilar: ni se calcula
      c.xz+=0.10*vec2(sin(h*5.0+P.x*9.0),cos(h*4.0+P.z*9.0))*h;
      float ra=mix(P.w,Q.w,pow(max(h,0.0),0.55))*(0.86+0.30*sin(h*8.0+P.w*40.0)*(1.0-0.4*h))+0.09*exp(-pow(abs((h-0.93)*9.0),2.0));
      float k=1.0-length(p-c)/ra;
      if(k>mejor){mejor=k;al=h;}
    }
    if(mejor<-1.25&&env<0.01)return vec4(0.0);
    vec4 b=V(MG*p*uA.x*2.3+a.xyz*0.25+de);
    if(mejor>-1.25){vec4 e=V(vec3(p.x*1.25,p.y*0.42,p.z*1.25)+a.xyz*0.10+de);mejor+=((e.x-0.5)*2.3+(b.x-0.5)*1.25+(a.x-0.5)*0.9)*smoothstep(-1.6,-0.3,mejor);}
    float fin=smoothstep(uRN,uRN-0.55,r+(a.x-0.5)*0.5);
    float po=smoothstep(0.0,0.22,mejor)*suelo*fin;
    float piel=smoothstep(-0.42,-0.02,mejor)*smoothstep(0.30,0.02,mejor)*suelo*fin; // gas que se evapora en la piel del pilar
    float gas=(pow(smoothstep(0.34,0.84,a.x*0.5+b.x*0.35+b.y*0.15),1.4)*1.2+0.10)*env;
    return vec4(gas*(1.0-po)+piel*(0.06+0.45*al),po*2.0,clamp(0.45+0.6*(b.x-0.5)-0.35*p.y,0.0,1.0),piel*(0.10+0.9*al*al));
  #elif VAR==3
    // anillo: tres cabos de gas trenzados alrededor del planeta
    float rho=max(length(p.xz),0.3);vec2 cs=p.xz/rho;
    vec2 q=vec2(rho-uA.y,p.y)/uA.z;float d0=dot(q,q);if(d0>4.6)return vec4(0.0);
    vec4 a=V(p*0.42+de);q+=(a.xz-0.5)*0.95;
    float g=atan(cs.y,cs.x)*uA.w-uTime*0.02;float c=cos(g),s=sin(g);vec2 k=vec2(q.x*c+q.y*s,q.y*c-q.x*s);
    vec4 b=V(vec3(cs.x*0.42+k.x*0.30,k.y*0.30,cs.y*0.42-k.x*0.12)+a.xyz*0.05+de);
    vec4 e=V(vec3(cs.x*1.3+k.x*0.75,k.y*0.75,cs.y*1.3)+b.xyz*0.10+de);
    vec2 h1=k-vec2(0.60,0.0),h2=k-vec2(-0.30,0.52),h3=k-vec2(-0.30,-0.52);
    vec3 e3=exp(-vec3(dot(h1,h1),dot(h2,h2),dot(h3,h3))*5.2);float su=e3.x+e3.y+e3.z;
    float fib=smoothstep(0.30,0.78,b.x*0.5+e.x*0.3+e.y*0.2);
    float bruma=exp(-dot(k,k)*0.9)*0.16*smoothstep(0.3,0.7,a.x);
    float gas=(su*(0.10+1.7*fib*fib)+e3.x*0.7*pow(smoothstep(0.5,0.95,e.y),2.0)+bruma)*suelo;
    float po=smoothstep(0.50,0.66,b.z*0.5+e.w*0.5)*exp(-dot(k,k)*1.6)*(1.0-0.6*su)*suelo;
    return vec4(gas,max(po,0.0)*1.1,clamp((e3.y*0.45+e3.z)/(su+0.02)+(a.y-0.5)*0.5,0.0,1.0),0.0);
  #else
    // remolino: disco grueso con brazos de espiral y carriles de polvo
    float rho=max(length(p.xz),0.2);float g=uA.z*log(rho);float c=cos(g),s=sin(g);
    vec3 q=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);
    vec4 a=V(q*vec3(1.0,1.6,1.0)*uA.x+de);
    float h=uA.y*(1.2-0.33*rho)*(0.7+0.8*a.x);float yy=p.y/h;
    float env=suelo*exp(-yy*yy)*smoothstep(uRN,uRN-0.85,rho+(a.x-0.5)*0.7);
    if(env<0.004)return vec4(0.0);
    float th=atan(q.z,q.x);float br=0.5+0.5*cos(th*2.0+uBoca.w+(a.x-0.5)*2.4);
    float brz=0.05+0.95*br*br;
    vec4 b=V(MG*q*uA.x*2.4+a.xyz*0.3+de);
    float f=a.x*0.45+b.x*0.55;
    float gas=(pow(smoothstep(0.3,0.82,f),1.4)*1.5+0.9*smoothstep(0.55,0.95,b.y))*env*brz*1.5;
    float carril=0.5+0.5*cos(th*2.0+uBoca.w+1.1);
    float po=smoothstep(0.42,0.62,b.w*0.5+a.z*0.5)*env*carril*carril*exp(-yy*yy*4.0)*1.6;
    return vec4(gas,po,clamp(0.05+0.62*(rho-1.0)+0.7*(a.y-0.5),0.0,1.0),0.0);
  #endif
}
`;

const VERT_VOL = /* glsl */`
uniform vec3 uLightDir;varying vec3 vPos;varying vec3 vCam;varying vec3 vL;
void main(){
  mat4 inv=inverse(modelMatrix);vPos=position;vCam=(inv*vec4(cameraPosition,1.0)).xyz;vL=normalize((inv*vec4(uLightDir,0.0)).xyz);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
}`;
const FRAG_VOL = /* glsl */`
#CAMPO
uniform vec3 uGA;uniform vec3 uGB;uniform vec3 uGC;uniform vec3 uPo;uniform vec3 uLightColor;uniform vec4 uSt[NS];uniform vec3 uStC[NS];uniform vec2 uK;
varying vec3 vPos;varying vec3 vCam;varying vec3 vL;
void main(){
  vec3 ro=vCam;vec3 rd=normalize(vPos-vCam);
  float b=dot(ro,rd),c=dot(ro,ro),D=b*b-c+uRN*uRN;if(D<=0.0)discard;D=sqrt(D);
  float t0=max(-b-D,0.0),t1=-b+D;
  float P=b*b-c+1.0;if(P>0.0){float t=-b-sqrt(P);if(t>0.0)t1=min(t1,t);}
  if(t1<=t0)discard;
  #if VAR==1
  // la cáscara es hueca: los pasos se gastan solo entre la esfera exterior y la interior
  float hueco=0.0,ti=1e5;float H=b*b-c+uA.y*uA.y*0.62;if(H>0.0){H=sqrt(H);ti=-b-H;hueco=2.0*H;if(t1<=ti+hueco){hueco=0.0;t1=min(t1,ti);}}
  if(t1<=t0)discard;
  float dt=(t1-t0-hueco)/float(PASOS);
  #else
  float dt=(t1-t0)/float(PASOS);
  #endif
  float ji=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
  float T=1.0;vec3 C=vec3(0.0);float ant=0.0,so=0.7;
  for(int i=0;i<PASOS;i++){
    float t=t0+(float(i)+0.1+0.8*ji)*dt;
    #if VAR==1
    if(t>ti)t+=hueco;
    #endif
    vec3 p=ro+rd*t;
    vec4 g=campo(p);
    #if VAR==2
    // al entrar en un pilar se afina el punto de entrada: superficie limpia, sin tramado
    if(g.y>0.5&&ant<0.5){float u=t-dt,w=t;for(int k=0;k<3;k++){float m=(u+w)*0.5;if(campo(ro+rd*m).y>0.5)w=m;else u=m;}p=ro+rd*w;g=campo(p);g.y=2.0;ant=2.0;}else ant=g.y;
    #endif
    if(g.x+g.y<0.004)continue;
    // luz de las estrellas jóvenes (la más cercana da la dirección para el sombreado)
    vec3 li=vec3(0.0);vec3 dir=vec3(0.0);
    for(int j=0;j<NS;j++){vec3 d=uSt[j].xyz-p;float q=dot(d,d);float k=uSt[j].w/(0.035+q);li+=uStC[j]*k;dir+=d*k/(0.05+sqrt(q));}
    #ifdef SOMBRA
    float canto=0.0; // donde el gas apenas pesa se reutiliza la última sombra
    if((g.x*1.2+g.y*8.5)*dt*T*uK.y>0.012){vec4 h=campo(p+normalize(dir+vL*0.15)*0.085);so=exp(-(h.x*0.9+h.y*2.2));canto=clamp((g.x+g.y)-(h.x+h.y),0.0,1.0);}
    #else
    float canto=0.3;so=0.6;
    #endif
    vec3 gas=mix(uGA,uGB,g.z);
    float ce=clamp(dot(li,vec3(0.10)),0.0,1.0);gas=mix(gas,uGC,ce*0.8);
    vec3 em=gas*g.x*(0.30+1.25*so)*uK.x+li*g.x*so*0.20*uK.x;
    // polvo: casi negro, con el borde encendido por las estrellas y un hilo de sol
    vec3 luzP=li*0.8*so+uLightColor*0.10*so;
    em+=uPo*(uGA*0.45+0.03+luzP*(1.2+1.6*canto))*g.y*uK.y*2.4+mix(uGC,li,0.35)*g.w*(0.25+1.5*so)*uK.x;
    float ex=g.x*1.2+g.y*8.5;ex*=uK.y;
    float a=1.0-exp(-ex*dt);
    C+=T*em*a/max(ex,1e-3)*2.7;T*=1.0-a;
    if(T<0.04)break;
  }
  if(T>0.997)discard;
  C=C/(1.0+max(C.r,max(C.g,C.b))*0.22);
  gl_FragColor=vec4(C,1.0-T);
  #include <colorspace_fragment>
}`;

// Estrellas: tarjetas orientadas a cámara; el gas que tienen delante las atenúa (se mide en el vértice)
const VERT_EST = /* glsl */`
#CAMPO
attribute vec3 aP;attribute vec4 aD;attribute vec3 aC;varying vec2 vUv;varying vec3 vC;varying float vG;
void main(){
  vUv=position.xy;vec3 cam=(inverse(modelMatrix)*vec4(cameraPosition,1.0)).xyz;
  vec3 d=normalize(cam-aP);float T=0.0;
  for(int i=0;i<6;i++){vec4 g=campo(aP+d*(0.05+float(i)*0.13));T+=(g.x*0.8+g.y*7.0)*0.13;}
  float tit=0.88+0.12*sin(uTime*aD.y+aD.z*6.2831)*sin(uTime*aD.y*0.37+aD.z*17.0);
  vC=aC*tit*(0.22+0.78*exp(-T*1.5));vG=aD.w;
  float esc=length(modelMatrix[0].xyz);
  vec4 mv=modelViewMatrix*vec4(aP,1.0);mv.xy+=position.xy*aD.x*esc;
  gl_Position=projectionMatrix*mv;
}`;
const FRAG_EST = /* glsl */`
varying vec2 vUv;varying vec3 vC;varying float vG;
void main(){
  float r=length(vUv);if(r>1.0)discard;
  float c=cos(vG),s=sin(vG);vec2 q=mat2(c,s,-s,c)*vUv;vec2 a=abs(q);
  float nu=exp(-r*r*620.0)*3.2+exp(-r*r*90.0)*0.55;float ha=0.030/(0.02+r*r*2.6)*0.10;
  float es=exp(-a.y*a.y*5200.0/(0.12+a.x))*exp(-a.x*5.2)+exp(-a.x*a.x*5200.0/(0.12+a.y))*exp(-a.y*5.2);
  vec2 w=abs(vec2(q.x+q.y,q.x-q.y)*0.7071);es+=0.35*(exp(-w.y*w.y*9000.0/(0.12+w.x))*exp(-w.x*11.0)+exp(-w.x*w.x*9000.0/(0.12+w.y))*exp(-w.y*11.0));
  float f=smoothstep(1.0,0.55,r);
  vec3 col=mix(vC,vec3(1.0),clamp(nu*0.45,0.0,0.85))*nu+vC*(es*0.95+ha)*f;
  gl_FragColor=vec4(col,1.0);
  #include <colorspace_fragment>
}`;

const RUIDO_G = /* glsl */`
// ruido simplex con su gradiente (xyz) y su valor (w): relieve sin evaluar el ruido tres veces
vec4 snG(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.0-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  vec3 ns=0.142857142857*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;vec4 s1=floor(b1)*2.0+1.0;vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 nr=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));p0*=nr.x;p1*=nr.y;p2*=nr.z;p3*=nr.w;
  vec4 m=max(0.5-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);vec4 m2=m*m;vec4 m4=m2*m2;
  vec4 px=vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3));vec4 t=m2*m*px;
  return 105.0*vec4(-8.0*(t.x*x0+t.y*x1+t.z*x2+t.w*x3)+m4.x*p0+m4.y*p1+m4.z*p2+m4.w*p3,dot(m4,px));
}
vec4 fbmG(vec3 p,int oct){
  vec4 s=vec4(0.0);float a=0.5,n=0.0,f=1.0;
  for(int i=0;i<oct;i++){vec4 g=snG(p);s+=a*vec4(g.xyz*f,g.w);n+=a;p=p*2.03+vec3(1.7,9.2,4.1);f*=1.5;a*=0.5;}
  return s/n;
}
`;

const RUIDOS = [['w.x', 'p*0.9'], ['w.y', 'p*0.9+vec3(4.1,2.7,8.3)'], ['w.z', 'p*0.9+vec3(9.7,5.3,1.9)'], ['nu', 'vec3(n.x,n.y*1.9,n.z)*2.3+w*0.55+uSeed.yzx+vec3(uTime*0.006,0.0,0.0)', 'NUB'], ['ciu', 'n*13.0+uSeed.zxy', 1, '', 'uCiv>0.5']];
const FRAG_PLANETA = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform vec3 uSeed;uniform vec3 uC0;uniform vec3 uC1;uniform vec3 uC2;uniform vec3 uC3;
uniform float uMar;uniform float uCiv;uniform vec3 uCivColor;uniform vec3 uGA;uniform vec3 uGB;uniform vec3 uGC;uniform vec3 uStN[NS];uniform vec3 uStC[NS];uniform float uStI[NS];
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
#RUIDO
#RUIDOG
uniform mat3 uGiro;
// ciudades: núcleos con trama de calles, halo y carreteras; fp = tamaño del píxel en radianes
float ciudad(vec3 n,float nv,vec3 se,float fp,float borde){
  if(nv<0.5)return 0.0;
  vec3 p=n*(nv<2.5?6.5:5.5)+se;vec3 v=voronoi(p);
  float hay=step(nv<1.5?0.8:nv<2.5?0.6:nv<3.5?0.42:nv<4.5?0.25:0.1,fract(v.z*17.31));
  float tam=mix(0.13,0.30,fract(v.z*7.77))*(nv<1.5?0.7:nv<2.5?0.8:nv<4.5?1.0:1.25);
  float d=v.x/tam+0.4*borde;
  vec3 g=n*78.0,c=floor(g),l=fract(g)-0.5;float h=hash13(c+se);
  float pt=step(0.22+0.55*smoothstep(0.1,1.1,d),h)*smoothstep(0.52,0.12,length(l));
  pt=mix(0.2,pt,1.0-smoothstep(0.4,1.2,fp*78.0));
  float r=hay*(exp(-d*d*3.0)*0.18+(1.0-smoothstep(0.75,1.25,d))*pt*1.2);
  if(nv>2.5){float ca=smoothstep(0.03,0.0,v.y-v.x)*smoothstep(0.5,0.2,fp*30.0);r+=ca*(0.35+0.65*step(0.45,fract(dot(p,vec3(3.1,2.3,1.7))*3.0)))*(nv>3.5?0.45:0.26);}
  return r*(nv<1.5?0.4:1.0);
}
void main(){
  vec3 n=normalize(vObj);vec3 N=normalize(vWorldN);vec3 L=normalize(uLightDir);vec3 V=normalize(cameraPosition-vWorldPos);
  vec3 p=n*1.7+uSeed;
  vec3 w=vec3(0.0);vec4 hg=vec4(0.0),f2=vec4(0.0); // nu: nubes; ciu: borde de las ciudades; hg y f2: relieve grande y fino, con su pendiente
  #MANCHAS
  for(int j=uMxCero;j<2;j++){vec4 g=fbmG(j==0?p+w*0.22:n*15.0+uSeed.zxy,j==0?OCT:1);if(j==0)hg=g;else f2=g;}
  float h=hg.w*0.5+0.5;
  float fp=max(length(dFdx(n)),length(dFdy(n)));
  float ti=smoothstep(uMar-0.004-fp*0.5,uMar+0.006+fp*0.5,h);
  float fi=f2.w*(1.0-smoothstep(0.03,0.08,fp));
  vec3 mar=mix(uC1,uC0,smoothstep(uMar,uMar-0.22,h))+uC1*0.35*smoothstep(uMar-0.05,uMar,h);
  float alt=(h-uMar)/max(1.0-uMar,0.2);vec3 tie=mix(uC2*mix(1.35,0.72,smoothstep(0.0,0.10,alt)),uC3,smoothstep(0.16,0.42,alt+0.05*fi));
  tie*=0.9+0.22*fi;
  vec3 alb=mix(mar,tie,ti);
  vec3 gr=uGiro*(hg.xyz*0.16+f2.xyz*0.028*(1.0-smoothstep(0.03,0.08,fp)))*ti;
  vec3 Nb=normalize(N-(gr-N*dot(gr,N)));
  // nubes teñidas por el gas
  float cl=smoothstep(0.08,0.55,nu);alb=mix(alb,vec3(0.72,0.7,0.78),cl*0.85);Nb=normalize(mix(Nb,N,cl));
  float nl=max(dot(Nb,L),0.0);float dia=smoothstep(-0.1,0.15,dot(N,L));
  // luz de las estrellas de la nebulosa y resplandor general del gas
  vec3 li=vec3(0.0);vec3 re=vec3(0.0);vec3 R=reflect(-V,Nb);float agua=(1.0-ti)*(1.0-cl);
  for(int j=0;j<NS;j++){vec3 d=uStN[j]-N;float q=dot(d,d);vec3 e=d*inversesqrt(q);
    li+=uStC[j]*uStI[j]*max(dot(Nb,e)*0.85+0.15,0.0)/(0.12+q);re+=uStC[j]*pow(max(dot(R,e),0.0),60.0)*agua;}
  vec3 amb=mix(uGB,uGA,0.5+0.5*N.y)*0.10+uGA*0.05;
  vec3 col=alb*(uLightColor*nl*0.95+li*0.42+amb);
  col+=uLightColor*pow(max(dot(Nb,normalize(L+V)),0.0),70.0)*agua*0.5*dia+re*0.45;
  float fr=pow(max(1.0-max(dot(N,V),0.0),0.0),3.0);col+=mix(uGA,uGC,0.25)*fr*(0.32+0.25*dia);
  float noche=1.0-smoothstep(-0.05,0.2,dot(N,L));
  col+=uCivColor*ciudad(n,uCiv,uSeed,fp,ciu)*ti*(1.0-cl*0.6)*noche*1.5;
  gl_FragColor=vec4(col,1.0);
  #include <colorspace_fragment>
}`;

export default {
  id: 'nebular',
  nombre: 'Mundo nebular',
  familia: 'extremo',
  zonas: ['habitable', 'exterior'],
  peso: 6,
  descripcionCorta: 'Un planeta que aún no ha salido de su nebulosa: gas de colores, polvo y estrellas recién nacidas.',
  epitetos: ['Nebular', 'del Capullo', 'Envuelto', 'de Gas y Seda', 'de las Estrellas Niñas', 'Recién Nacido', 'del Velo Rosa', 'Entre Nubes de Luz'],
  radioKm: [3500, 12000],
  lunas: [0, 3],
  lunaPesos: { rocosa: 4, helada: 3, exotica: 3, cristal: 1 },
  civilizacion: [34, 18, 18, 16, 9, 5],

  spec(rng, base) {
    const hsl = base.hsl;
    const V = rng.weighted(VARIANTES.map(v => [v, v.peso]));
    const PL = rng.pick(V.pals), dh = rng.range(-0.018, 0.018);
    const c = (x, dl = 0) => hsl(x[0] + dh, x[1], x[2] + dl);
    const M = MUNDOS[rng.chance(0.75) ? PL.m : rng.int(0, MUNDOS.length - 1)];
    const RN = V.extent;

    // la boca del capullo mira más o menos hacia la nave (vista por defecto), nunca del todo de frente
    const bx = rng.range(-0.55, 0.55), by = rng.range(-0.15, 0.55), bl = Math.hypot(bx, by, 1);
    const boca = [bx / bl, by / bl, 1 / bl, V.id === 'remolino' ? rng.range(0, 6.28) : rng.range(0.28, 0.5)];
    const A = {
      capullo: [rng.range(0.34, 0.46), 0, 0, 0],
      remanente: [rng.range(0.27, 0.36), rng.range(1.5, 1.6), 0, 0],
      pilares: [rng.range(0.4, 0.5), 0, 0, 0],
      anillo: [0, rng.range(1.66, 1.74), rng.range(0.27, 0.32), rng.pick([2, 3, 4]) * rng.sign()],
      remolino: [rng.range(0.42, 0.55), rng.range(0.24, 0.34), rng.range(1.5, 2.6) * rng.sign(), 0],
    }[V.id];

    // pilares: pies abajo, puntas arriba, dejando libre el centro del planeta
    const pilares = [], puntas = [];
    if (V.id === 'pilares') {
      const n = rng.int(3, 4), lado = rng.sign();
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n * 2 - 1, x = u * 1.55 + rng.range(-0.1, 0.1) + (Math.abs(u) < 0.25 ? 0.3 * lado : 0);
        const z = Math.abs(x) < 0.55 ? rng.range(0.95, 1.12) * (rng.chance(0.55) ? -1 : 1) : rng.range(-0.55, 0.75);
        const alto = Math.abs(x) < 0.55 && z > 0 ? rng.range(-0.75, -0.35) : rng.range(0.1, 1.25) * (1.1 - 0.35 * Math.abs(x));
        const incl = rng.range(-0.25, 0.25);
        pilares.push([x * 0.95, -1.75 + 0.35 * Math.abs(x), z * 0.85, rng.range(0.42, 0.6)]);
        puntas.push([x + incl, alto, z, rng.range(0.13, 0.2)]);
      }
    }

    // estrellas recién nacidas: posiciones dentro del gas; las NS primeras iluminan
    const est = [];
    const nE = { capullo: rng.int(6, 9), remanente: rng.int(4, 6), pilares: rng.int(6, 9), anillo: rng.int(7, 11), remolino: rng.int(10, 15) }[V.id];
    const lejosDelFrente = (p) => !(p[2] > 0.4 && Math.hypot(p[0], p[1]) < 0.75);
    for (let i = 0; i < nE; i++) {
      let p;
      for (let k = 0; k < 14; k++) {
        if (V.id === 'pilares') p = i < 4 ? [rng.range(-1.1, 1.1), rng.range(1.0, 1.6), rng.range(-0.8, 0.3)] : (() => { const q = puntas[i % puntas.length]; return [q[0] + rng.range(-0.1, 0.1), q[1] + rng.range(0.1, 0.22), q[2] + rng.range(-0.1, 0.1)]; })();
        else if (V.id === 'anillo') { const a = rng.range(0, 6.28), R = A[1] + rng.range(-0.2, 0.2); p = [Math.cos(a) * R, rng.range(-0.12, 0.12), Math.sin(a) * R]; }
        else if (V.id === 'remolino') { const R = rng.range(1.2, RN * 0.82), a = (-boca[3] + Math.PI * 2 * rng.int(0, 1) + rng.range(-0.55, 0.55)) / 2 - A[2] * Math.log(R); p = [Math.cos(a) * R, rng.range(-0.08, 0.08), Math.sin(a) * R]; }
        else { const d = rng.dir(), R = V.id === 'remanente' ? rng.range(1.15, 1.45) : rng.range(1.16, RN - 0.3); p = d.map(x => x * R); }
        const l = Math.hypot(...p); if (l < 1.12) p = p.map(x => x * 1.16 / l);
        if (lejosDelFrente(p) && Math.hypot(...p) < RN * 0.97) break;
      }
      const gr = i < 3 ? rng.range(0.75, 1) : rng.range(0.28, 0.6);
      est.push({ p, t: gr, h: rng.chance(0.65) ? 0 : 1, v: rng.range(0.5, 1.3), f: rng(), g: rng.range(-0.25, 0.25) });
    }

    const pal = { a: c(PL.a), b: c(PL.b), c: c(PL.c), p: c(PL.p), s: c(PL.s), s2: c(PL.c, 0.1) };
    const mundo = M.c.map(x => hsl(x[0] + rng.range(-0.015, 0.015), x[1], x[2] + rng.range(-0.02, 0.02)));
    const visual = {
      variante: V.id, v: V.v, extent: RN, pal, mundo, mar: M.mar + rng.range(-0.03, 0.03), A, boca, pilares, puntas, est,
      k: [rng.range(0.85, 1.1), rng.range(...V.dens)], inclina: V.id === 'anillo' ? [rng.range(0.55, 1.05), rng.range(-0.35, 0.35)] : V.id === 'remolino' ? [rng.range(0.45, 0.8), rng.range(-0.3, 0.3)] : [rng.range(-0.12, 0.12), rng.range(-0.2, 0.2)],
      giro: V.id === 'capullo' || V.id === 'pilares' ? 0 : rng.range(0.008, 0.016) * rng.sign(),
      deriva: [rng(), rng(), rng()], seedOff: [rng.range(-30, 30), rng.range(-30, 30), rng.range(-30, 30)],
      atmo: { color: hsl(PL.a[0] + dh, 0.7, 0.68), strength: 0.34, shell: 1.06, nightGlow: 0.18, warm: pal.c },
      rings: false, spin: rng.range(0.03, 0.06), tilt: rng.range(-0.2, 0.2), civColor: hsl(...M.civ), radioGravedad: 1.07, sombras: true,
    };
    const edad = rng.int(2, 95) * 10000;
    const grosor = Math.round((RN - 1) * rng.range(4, 9) * 10) / 10;
    return {
      meta: {
        temperatura: Math.round(rng.range(-50, 28)),
        gravedad: +rng.range(0.45, 1.25).toFixed(2),
        duracionDia: +rng.range(12, 52).toFixed(1),
        habitabilidad: Math.round(rng.range(25, 68)),
        atmosfera: rng.pick(['respirable y luminosa, con sabor a hidrógeno y a algodón de azúcar', 'suave; nadie sabe muy bien dónde acaba el aire y dónde empieza la nebulosa', 'de nitrógeno y neón, siempre un poco encendida']),
        descripcion: [
          '{nombre} vive dentro de su propia nebulosa, envuelto en gas de colores, como quien se queda cinco minutos más debajo de la manta.',
          'En {nombre} no existe la noche cerrada: cuando se pone el sol, el cielo se queda encendido en rosa, oro y turquesa hasta la mañana.',
          'Las estrellas de alrededor son tan jóvenes que todavía parpadean con torpeza; los habitantes de {lugar} les cuentan cuentos para que cojan el ritmo.',
          'Su nebulosa es una ' + V.forma + ', y el planeta asoma entre los claros como quien mira por la rendija de una puerta.',
          'La sonda intentó hacer una foto de {nombre} y volvió con cuatrocientas; el ordenador de a bordo las ha puesto todas de fondo de pantalla.',
          'Desde {lugar} se ven caer velos de polvo que tardan siglos en posarse. Nadie tiene prisa por barrer.',
          'Cada pocos años el gas se abre un poco y se ve el universo de fuera: es fiesta, y luego todo el mundo prefiere volver a cerrar.',
        ],
        lugares: ['el Claro de las Niñas', 'el Velo Tibio', 'la Costa del Gas', 'el Mirador de los Pilares', 'el Mar que se Enciende', 'la Cuna', 'el Bosque de Faroles'],
        leyendas: [
          'Dicen que en {lugar} se oye nacer a las estrellas: es un sonido parecido al de abrir un libro nuevo.',
          'Un pintor de {lugar} lleva cuarenta años con el mismo cuadro del cielo; cada vez que lo termina, el cielo cambia, y él vuelve a empezar tan contento.',
          'Cuando una estrella joven se enciende, en {lugar} apagan una vela, para que las cuentas del universo salgan bien.',
          'Los más viejos aseguran que la nebulosa es el sueño del planeta, y que por eso nadie debe gritar por la mañana.',
          'Hay un mapa que solo muestra los huecos entre las nubes; con él se llega a {lugar} o a una tienda de cómics que cierra tardísimo.',
        ],
        civFrases: [
          'Suben al gas en globos de seda y lo cosechan con redes finísimas: de ahí salen sus lámparas, sus tintes y sus caramelos.',
          'Sus ciudades cuelgan farolillos del color contrario al del cielo, para no perderse al volver a casa.',
          'Ponen nombre a cada estrella recién nacida y le mandan una postal; las respuestas tardan, pero llegan.',
          'Tienen un oficio precioso: abrevelos, los que apartan el polvo para que entre la luz en los barrios del norte.',
          'Las lucecitas que suben hasta las nubes son globos de línea regular; el viaje dura lo que una película, y ponen películas.',
        ],
        extras: {
          Variante: V.nombre,
          'Grosor de la nebulosa': `${String(grosor).replace('.', ',')} horas de vuelo`,
          'Estrellas recién nacidas': `${nE} a la vista`,
          'Edad del gas': `${String(edad).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} años`,
        },
        superficie: {
          caminable: true, plataforma: null, suelo: M.suelo, paleta: [mundo[1], mundo[2], mundo[3], hsl(PL.a[0], 0.4, 0.75)],
          rugosidad: +rng.range(0.3, 0.55).toFixed(2), relieve: +rng.range(0.3, 0.6).toFixed(2),
          biomas: ['costa encendida', 'valles con bruma de gas', 'colinas bajo los velos'],
          liquido: { tipo: 'agua', color: mundo[1], nivel: +(M.mar - 0.05).toFixed(2) },
          cielo: { dia: pal.a, horizonte: pal.c, noche: hsl(PL.b[0], 0.6, 0.16), estrellasDeDia: true },
          niebla: { color: pal.a, densidad: 0.38 }, luzAmbiente: pal.b, emisivo: { color: pal.c, intensidad: 0.45 },
          flora: ['árboles de copa translúcida', 'flores que se abren con la luz del gas', 'hierba plateada'], rocas: ['agujas pulidas por el polvo', 'cantos de vidrio', 'torres con farolillos'],
          particulas: ['polvo de estrellas (polvo)', 'chispas', 'luciérnagas de gas'], clima: ['auroras permanentes', 'niebla luminosa'],
          sonido: ['zumbido suave del gas', 'campanillas lejanas'], fauna: ['medusas de aire', 'bandadas translúcidas', 'pastadores de luz'], vida: +rng.range(0.3, 0.6).toFixed(2),
        },
      },
      visual,
    };
  },

  *build(v, ctx) {
    const { THREE, track } = ctx;
    const nivel = ctx.detail.nivel, low = nivel === 'baja';
    const C = (h) => new THREE.Color(h);
    const NS = low ? 2 : 3;
    const { N, datos } = yield* cuboRuido(); yield 'cubo listo';
    const vol = track(new THREE.Data3DTexture(datos, N, N, N));
    vol.format = THREE.RGBAFormat; vol.type = THREE.UnsignedByteType; vol.minFilter = vol.magFilter = THREE.LinearFilter;
    vol.wrapS = vol.wrapT = vol.wrapR = THREE.RepeatWrapping; vol.unpackAlignment = 1; vol.needsUpdate = true;

    const NP2 = Math.max(1, v.pilares.length), relleno = (a) => Array.from({ length: 6 }, (_, i) => new THREE.Vector4(...(a[i] || [0, -9, 0, 0.1])));
    const uC = {
      uVol: { value: vol }, uTime: ctx.uTime, uRN: { value: v.extent }, uA: { value: new THREE.Vector4(...v.A) }, uBoca: { value: new THREE.Vector4(...v.boca) },
      uDe: { value: new THREE.Vector3(...v.deriva) }, uCol: { value: relleno(v.pilares) }, uColB: { value: relleno(v.puntas) },
    };
    const lum = v.est.slice(0, NS);
    const colE = v.est.map(e => C(e.h ? v.pal.s2 : v.pal.s));
    const gas = { uGA: { value: C(v.pal.a) }, uGB: { value: C(v.pal.b) }, uGC: { value: C(v.pal.c) } };
    const uStC = { value: colE.slice(0, NS) };
    const con = (src) => src.replace('#CAMPO\n', CAMPO);

    /* ---------- planeta ---------- */
    const uStN = { value: lum.map(() => new THREE.Vector3()) }, uGiro = { value: new THREE.Matrix3() };
    const mat = track(new THREE.ShaderMaterial({
      vertexShader: ctx.SPHERE_VERT, fragmentShader: FRAG_PLANETA.replace('#MANCHAS', () => ctx.ruidosGLSL(RUIDOS)).replace('#RUIDO\n', ctx.NOISE_GLSL).replace('#RUIDOG\n', RUIDO_G),
      defines: { NS, OCT: { alta: 6, media: 5, baja: 3 }[nivel], NUB: { alta: 4, media: 3, baja: 2 }[nivel] },
      uniforms: {
        uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime, uSeed: { value: new THREE.Vector3(...v.seedOff) },
        uC0: { value: C(v.mundo[0]) }, uC1: { value: C(v.mundo[1]) }, uC2: { value: C(v.mundo[2]) }, uC3: { value: C(v.mundo[3]) }, uMar: { value: v.mar },
        uCiv: { value: v.civ }, uCivColor: { value: C(v.civColor) }, ...gas, uGiro, uStN, uStC, uStI: { value: lum.map(e => e.t * 0.5) },
      },
    }));
    const planeta = new THREE.Mesh(track(new THREE.SphereGeometry(1, ctx.detail.seg, ctx.detail.seg / 2)), mat);
    planeta.name = 'superficie';

    yield 'nebulosa';
    /* ---------- nebulosa ---------- */
    const fixed = new THREE.Group(); fixed.name = 'nebulosa';
    const incl = new THREE.Group(); incl.rotation.set(v.inclina[0], 0, v.inclina[1]); fixed.add(incl);
    const giro = new THREE.Group(); incl.add(giro);
    const matV = track(new THREE.ShaderMaterial({
      vertexShader: VERT_VOL, fragmentShader: con(FRAG_VOL),
      defines: { VAR: v.v, NS, NP2, PASOS: { alta: 32, media: 20, baja: 11 }[nivel], ...(low ? {} : { SOMBRA: 1 }) },
      uniforms: {
        ...uC, ...gas, uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uPo: { value: C(v.pal.p) },
        uSt: { value: lum.map(e => new THREE.Vector4(...e.p, e.t * 0.16)) }, uStC, uK: { value: new THREE.Vector2(...v.k) },
      },
      transparent: true, premultipliedAlpha: true, depthWrite: false,
    }));
    const neb = new THREE.Mesh(track(new THREE.SphereGeometry(v.extent * 1.01, low ? 32 : 64, low ? 16 : 32)), matV);
    neb.name = 'gas'; neb.renderOrder = 4;
    const camL = new THREE.Vector3();
    neb.onBeforeRender = (_r, _s, cam) => { // con la cámara dentro del gas se pintan las caras interiores
      neb.worldToLocal(camL.setFromMatrixPosition(cam.matrixWorld));
      const dentro = camL.length() < v.extent * 1.02;
      matV.side = dentro ? THREE.BackSide : THREE.FrontSide; matV.depthTest = !dentro;
    };
    giro.add(neb);

    /* ---------- estrellas recién nacidas ---------- */
    {
      const E = low ? v.est.slice(0, 6) : v.est, g = track(new THREE.InstancedBufferGeometry());
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
      const P = [], D = [], K = [];
      E.forEach((e, i) => { P.push(...e.p); D.push(0.16 + e.t * 0.42, e.v, e.f, e.g); const q = colE[i]; K.push(q.r, q.g, q.b); });
      g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(P), 3)); g.setAttribute('aD', new THREE.InstancedBufferAttribute(new Float32Array(D), 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(K), 3));
      g.instanceCount = E.length; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), v.extent + 0.6);
      const m = track(new THREE.ShaderMaterial({ vertexShader: con(VERT_EST), fragmentShader: FRAG_EST, defines: { VAR: v.v, NP2 }, uniforms: uC, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      const s = new THREE.Mesh(g, m); s.name = 'estrellas'; s.renderOrder = 5; giro.add(s);
    }

    /* ---------- globos cosechadores: farolillos que suben al gas en bandadas (civilización ≥ 2) ---------- */
    if (v.civ >= 2) {
      const n = Math.round([0, 0, 5, 9, 15, 22][v.civ]), por = low ? 4 : 9, r = ctx.rng, P = [], F = [];
      for (let i = 0; i < n; i++) {
        const d = r.dir(), alto = r.range(0.05, v.civ >= 4 ? 0.22 : 0.14);
        for (let k = 0; k < por; k++) { // cada bandada es una columna suelta que se abre al subir
          const u = k / (por - 1), h = 1.012 + alto * u, e = 0.012 + 0.05 * u, q = d.map(x => x + r.range(-e, e)), l = h / Math.hypot(...q);
          P.push(q[0] * l, q[1] * l, q[2] * l); F.push(r.range(0.35, 0.8) * (1.1 - 0.5 * u), r());
        }
      }
      const gp = track(new THREE.BufferGeometry());
      gp.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gp.setAttribute('aF', new THREE.Float32BufferAttribute(F, 2));
      const far = new THREE.Points(gp, track(new THREE.ShaderMaterial({
        vertexShader: `attribute vec2 aF;uniform float uTime;varying float vB;
          void main(){vec3 p=position*(1.0+0.006*sin(uTime*0.4+aF.y*30.0));vec4 mv=modelViewMatrix*vec4(p,1.0);gl_Position=projectionMatrix*mv;vB=aF.x*(0.8+0.2*sin(uTime*1.1+aF.y*40.0));
          gl_PointSize=clamp(length(modelMatrix[0].xyz)*projectionMatrix[1][1]*7.0/-mv.z,1.3,9.0);}`,
        fragmentShader: 'uniform vec3 uColor;varying float vB;void main(){float d=length(gl_PointCoord-0.5)*2.0;float a=exp(-d*d*5.0)-0.007;if(a<=0.0)discard;gl_FragColor=vec4(uColor*a*vB*1.7,1.0);\n#include <colorspace_fragment>\n}',
        uniforms: { uTime: ctx.uTime, uColor: { value: C(v.civColor) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      })));
      far.name = 'farolillos'; far.renderOrder = 6; planeta.add(far);
    }

    const cen = new THREE.Vector3(), esc = new THREE.Vector3(), tv = new THREE.Vector3();
    function update(dt, t) {
      giro.rotation.y = t * v.giro;
      giro.updateWorldMatrix(true, false); ctx.group.getWorldPosition(cen); ctx.group.getWorldScale(esc);
      planeta.updateWorldMatrix(true, false); uGiro.value.setFromMatrix4(planeta.matrixWorld).multiplyScalar(1 / (esc.x || 1)); // objeto → mundo, para el relieve
      lum.forEach((e, i) => uStN.value[i].copy(tv.set(...e.p).applyMatrix4(giro.matrixWorld).sub(cen).divideScalar(esc.x || 1)));
    }
    return { root: planeta, mesh: planeta, fixed, update };
  },
};
