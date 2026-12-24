
/* ---------------------------------------------------------------------
   Texturas procedurales horneadas en la GPU al aterrizar: ruido repetible
   (nubes, grietas, macrovariación), detalle del suelo y de la roca según
   el material del planeta, oleaje y la nebulosa del cielo nocturno. Con
   mipmaps, así que de lejos no centellean, y salen de la semilla.

   En Windows, el compilador de Direct3D copia cada función donde se llama y
   despliega los bucles: un sombreador que aquí tarda nada allí puede tardar
   un minuto. Por eso cada material es un programa aparte (MODO se decide al
   compilar), la altura se calcula una sola vez por píxel y el relieve sale
   en una segunda pasada, y los bucles empiezan en uCero, que siempre vale 0
   pero el compilador no lo sabe. `pruebas/direct3d/` mide lo que tarda cada uno.
   --------------------------------------------------------------------- */
const HORNO_VERT = 'in vec3 position;\nout vec2 vUv;\nvoid main(){vUv=position.xy*0.5+0.5;gl_Position=vec4(position.xy,0.0,1.0);}';
const GLSL_TILE = /* glsl */`
precision highp float;
precision highp int;
in vec2 vUv;
out vec4 fSal;
uniform float uSal;
uniform int uCero;
float tH(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973)+uSal); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec2 tH2(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973)+uSal); p3+=dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
vec2 tG(vec2 c){ float a=tH(c)*6.2831853; return vec2(cos(a),sin(a)); }
float tN(vec2 p,vec2 per){
  vec2 i=floor(p),f=fract(p); vec2 u=f*f*f*(f*(f*6.0-15.0)+10.0);
  vec2 a=mod(i,per),b=mod(i+1.0,per);
  float n00=dot(tG(a),f),n10=dot(tG(vec2(b.x,a.y)),f-vec2(1.0,0.0)),n01=dot(tG(vec2(a.x,b.y)),f-vec2(0.0,1.0)),n11=dot(tG(b),f-vec2(1.0));
  return mix(mix(n00,n10,u.x),mix(n01,n11,u.x),u.y)*1.5;
}
float tF2(vec2 uv,vec2 f,int oct){ float a=0.5,s=0.0,n=0.0; for(int i=uCero;i<oct;i++){ s+=a*tN(uv*f,f); n+=a; f*=2.0; a*=0.5; } return s/n; }
float tF(vec2 uv,float f,int oct){ return tF2(uv,vec2(f),oct); }
vec3 tW(vec2 uv,float f,float jit){
  vec2 p=uv*f; vec2 i=floor(p),fr=fract(p); float d1=9.0,d2=9.0,id=0.0;
  for(int y=uCero-1;y<=1;y++)for(int x=uCero-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)); vec2 c=mod(i+g,f); vec2 o=0.5+(tH2(c)-0.5)*jit; vec2 r=g+o-fr; float d=dot(r,r); if(d<d1){d2=d1;d1=d;id=tH(c+7.7);}else if(d<d2)d2=d; }
  return vec3(sqrt(d1),sqrt(d2),id);
}
`;

const RUIDO_FRAG = GLSL_TILE + /* glsl */`
void main(){
  vec2 uv=vUv;
  float r=tF(uv,4.0,6)*0.62+0.5;
  float w=(1.0-tW(uv,6.0,0.95).x)*0.58+(1.0-tW(uv,12.0,0.95).x)*0.28+(1.0-tW(uv,24.0,0.95).x)*0.14;
  vec2 q=uv+vec2(tF(uv+0.31,5.0,4),tF(uv+0.77,5.0,4))*0.05;
  vec3 v=tW(q,7.0,0.95);
  float cr=1.0-smoothstep(0.0,0.10,v.y-v.x);
  vec3 v2=tW(q+0.13,19.0,0.95);
  cr=max(cr,(1.0-smoothstep(0.0,0.12,v2.y-v2.x))*0.5*smoothstep(0.35,0.75,r));
  float h=tF(uv+0.5,16.0,5)*0.62+0.5;
  fSal=clamp(vec4(r,w,cr,h),0.0,1.0);
}`;

// Detalle de materiales: alt(uv) = (altura, tono). La altura va de -1 a 3, repartida en tres canales (24 bits), y el tono en el cuarto.
const materialFrag = (modo) => `#define MODO ${modo}\n` + GLSL_TILE + /* glsl */`
float domo(vec3 w,float a,float b,float dens){ float s=a+b*fract(w.z*7.31); return step(1.0-dens,w.z)*sqrt(max(0.0,1.0-(w.x*w.x)/(s*s))); }
vec2 alt(vec2 uv){
#if MODO!=3 && MODO!=7 && MODO!=10 && MODO!=11
  float f1=tF(uv,5.0,6)*0.5+0.5;
  float gr=tF(uv,72.0,3)*0.5+0.5;
#endif
#if MODO==0 // tierra con guijarros
    vec2 q=uv+vec2(tN(uv*9.0,vec2(9.0)),tN(uv*9.0+4.0,vec2(9.0)))*0.006;
    vec3 a=tW(q,15.0,0.9),b=tW(q+0.21,38.0,0.9),c=tW(uv,90.0,0.9);
    float p=domo(a,0.16,0.2,0.34),p2=domo(b,0.18,0.2,0.5),p3=domo(c,0.2,0.2,0.6);
    float h=f1*0.34+gr*0.10+max(p*0.42,max(p2*0.2,p3*0.08));
    float t=0.36+0.26*f1+0.14*gr+p*(fract(a.z*13.7)-0.35)*0.5+p2*(1.0-p)*(fract(b.z*13.7)-0.4)*0.4;
    return vec2(h,t);
#elif MODO==1 // arena con rizos
    float wv=tF(uv,3.0,4);
    float ph=fract((uv.y+wv*0.055)*23.0);
    float rz=ph<0.68?ph/0.68:(1.0-ph)/0.32; rz=rz*rz*(3.0-2.0*rz);
    float am=smoothstep(-0.35,0.45,tF(uv+0.37,3.0,3));
    return vec2(rz*(0.12+0.34*am)+gr*0.07+f1*0.22,0.40+0.12*rz*am+0.18*(gr-0.5)+0.12*f1);
#elif MODO==2 // nieve y escarcha
    float s=tF2(uv,vec2(3.0,9.0),5)*0.5+0.5;
    float c=pow(tH(floor(uv*512.0)),24.0);
    return vec2(s*0.42+f1*0.2+gr*0.05,0.46+0.12*s+c*0.35);
#elif MODO==3 // musgo y hierba corta
    vec3 a=tW(uv+tF(uv,8.0,3)*0.02,46.0,1.0),b=tW(uv+0.4,95.0,1.0);
    float m=(1.0-a.x)*0.6+(1.0-b.x)*0.4;
    float cl=tF(uv,7.0,4)*0.5+0.5;
    return vec2(m*0.5+cl*0.4,0.16+0.42*m+0.22*cl+0.12*(a.z-0.5));
#elif MODO==4 // costra volcánica
    vec2 q=uv+vec2(tF(uv,4.0,4),tF(uv+0.5,4.0,4))*0.05;
    vec3 a=tW(q,8.0,0.95),b=tW(uv,34.0,0.95);
    float e=smoothstep(0.0,0.16,a.y-a.x);
    float po=1.0-domo(b,0.12,0.22,0.55);
    float rg=pow(max(1.0-abs(tF(q,9.0,5)),0.0),2.0);
    return vec2(e*(0.26+0.22*a.z)+rg*0.26+po*0.14+gr*0.06,(0.24+0.2*rg+0.16*gr+0.16*a.z)*mix(0.45,1.0,e));
#elif MODO==5 // regolito con microcráteres
    float h=f1*0.3+gr*0.08,t=0.42+0.16*f1+0.12*(gr-0.5);
    for(int i=uCero;i<3;i++){
      float fi=float(i); float fr=fi<0.5?6.0:fi<1.5?15.0:37.0;
      vec3 a=tW(uv+0.17*fi,fr,0.9); float s=0.16+0.2*fract(a.z*5.7); float r=a.x/s;
      float on=step(0.45,a.z);
      float cr=(r<1.0?r*r-1.0:0.0)+exp(-(r-1.0)*(r-1.0)*18.0)*0.4;
      h+=on*cr*(0.17-0.045*fi); t+=on*exp(-(r-1.0)*(r-1.0)*12.0)*0.06;
    }
    vec3 c=tW(uv+0.63,48.0,0.9); float p=domo(c,0.14,0.2,0.22);
    return vec2(h+p*0.12+0.18,t+p*(fract(c.z*17.0)-0.5)*0.3);
#elif MODO==6 // roca fracturada con estratos
    vec2 q=uv+vec2(tF(uv,3.0,4),tF(uv+0.5,3.0,4))*0.06;
    float r=pow(max(1.0-abs(tF(q,4.0,6)),0.0),2.2);
    float st=tF2(vec2(uv.x,uv.y+tF(uv,2.0,3)*0.05),vec2(2.0,13.0),4)*0.5+0.5;
    vec3 a=tW(vec2(q.x,q.y),6.0,0.95),b=tW(q+0.3,17.0,0.95);
    float e=smoothstep(0.0,0.07,a.y-a.x),e2=smoothstep(0.0,0.09,b.y-b.x);
    float h=r*0.28+st*0.3+a.z*0.2+b.z*0.08+gr*0.05;
    return vec2(h*mix(0.5,1.0,e)*mix(0.8,1.0,e2),(0.2+0.26*r+0.3*st+0.1*gr+0.1*(a.z-0.5))*mix(0.45,1.0,e)*mix(0.75,1.0,e2));
#elif MODO==7 // oleaje
    float h=0.0;
    h+=tF2(uv,vec2(4.0,7.0),4)*0.5; h+=tF2(uv+0.37,vec2(9.0,6.0),4)*0.35;
    float c=1.0-abs(tF2(uv+0.71,vec2(6.0,11.0),4)); h+=c*c*0.35;
    return vec2(h*0.5+0.5,c);
#elif MODO==8 // barro y charcos
    float m=smoothstep(0.36,0.62,tF(uv,6.0,5)*0.5+0.5);
    vec3 a=tW(uv+tF(uv,5.0,3)*0.03,11.0,1.0);
    return vec2(m*0.45+(1.0-a.x)*0.12*m+gr*0.04*m,0.22+0.34*m+0.08*gr);
#elif MODO==9 // placas técnicas
    vec2 g=uv*8.0; vec2 c=floor(g); float k=tH(c);
    if(k>0.55){ g=uv*vec2(8.0,16.0); c=floor(g)+31.0; } else if(k>0.3){ g=uv*vec2(16.0,8.0); c=floor(g)+57.0; }
    vec2 f=abs(fract(g)-0.5); float b=smoothstep(0.5,0.455,max(f.x,f.y)); float id=tH(c);
    vec2 r=abs(f-0.40); float rv=smoothstep(0.035,0.02,length(r));
    float ln=step(0.72,id)*step(0.5,fract(uv.x*64.0))*step(max(f.x,f.y),0.36);
    return vec2(b*(0.35+0.35*id)+rv*0.12*b-ln*0.12,(0.3+0.34*id)*mix(0.35,1.0,b)+0.1*(gr-0.5)-ln*0.12);
#elif MODO==10 // facetas de cristal
    vec3 a=tW(uv,7.0,1.0),b=tW(uv+0.41,16.0,1.0);
    vec2 d=vec2(cos(a.z*6.283),sin(a.z*6.283)),d2=vec2(cos(b.z*6.283),sin(b.z*6.283));
    float h=a.x*0.7+a.z*0.5+b.x*0.16+b.z*0.1; float e=smoothstep(0.0,0.05,a.y-a.x);
    return vec2(h*mix(0.8,1.0,e),0.24+0.42*a.z+0.18*b.z+(1.0-e)*0.25);
#elif MODO==11 // copos de nube
    float w=(1.0-tW(uv,5.0,1.0).x)*0.6+(1.0-tW(uv,11.0,1.0).x)*0.3+(1.0-tW(uv,23.0,1.0).x)*0.12;
    return vec2(w*0.8,0.3+0.3*w);
#elif MODO==12 // baldosas y bloques
    vec2 g=uv*8.0; vec2 c=floor(g); vec2 f=abs(fract(g)-0.5); float b=smoothstep(0.5,0.44,max(f.x,f.y));
    float pr=mod(c.x+c.y,2.0);
    return vec2(b*(0.4+0.12*tH(c)),mix(0.3,mix(0.34,0.66,pr)+0.06*(tH(c)-0.5),b)+0.04*(gr-0.5));
#else // 13: hielo con vetas
  vec2 q=uv+vec2(tF(uv,3.0,4),tF(uv+0.5,3.0,4))*0.07;
  vec3 a=tW(q,5.0,0.95),b=tW(q+0.2,13.0,0.95);
  float e=1.0-smoothstep(0.0,0.045,a.y-a.x),e2=1.0-smoothstep(0.0,0.05,b.y-b.x);
  return vec2(f1*0.4+0.25-e*0.16-e2*0.06+gr*0.03,0.46+0.2*f1-e*0.2+e2*0.08);
#endif
}
void main(){
  vec2 c=alt(vUv); float h=clamp((c.x+1.0)*0.25,0.0,0.999999);
  vec3 p=fract(h*vec3(1.0,255.0,65025.0)); p.xy-=p.yz/255.0;
  fSal=vec4(p,clamp(c.y,0.0,1.0));
}`;
// Segunda pasada: del relieve de alrededor sale la normal. Salida: normal.xz, altura, tono.
const RELIEVE_FRAG = /* glsl */`
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uAlt;
uniform float uFuerza;
uniform int uTam;
out vec4 fSal;
vec4 lee(ivec2 p){ return texelFetch(uAlt,(p+uTam)&(uTam-1),0); }
float alto(vec4 c){ return dot(c.rgb,vec3(1.0,1.0/255.0,1.0/65025.0))*4.0-1.0; }
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy); vec4 c=lee(p);
  float hx=alto(lee(p+ivec2(1,0)))-alto(lee(p-ivec2(1,0))),hy=alto(lee(p+ivec2(0,1)))-alto(lee(p-ivec2(0,1)));
  float k=uFuerza*float(uTam)*0.5; vec3 n=normalize(vec3(-hx*k,1.0,-hy*k));
  fSal=vec4(n.x*0.5+0.5,n.z*0.5+0.5,clamp(alto(c),0.0,1.0),c.a);
}`;

const NEBULOSA_FRAG = /* glsl */`
precision highp float;
precision highp int;
in vec2 vUv;
out vec4 fSal;
uniform int uCero;
uniform int uCara;
uniform float uSal;
uniform vec3 uGalN;
uniform vec3 uGalC;
uniform vec3 uNc[5];
uniform vec3 uNubeA;
uniform vec3 uNubeB;
float h3(vec3 p){ p=fract(p*vec3(0.1031,0.1030,0.0973)+uSal); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.0-15.0)+10.0);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float f3(vec3 p,int o){ float a=0.5,s=0.0,n=0.0; for(int i=uCero;i<o;i++){ s+=a*n3(p); n+=a; p=p*2.03+vec3(7.1,3.7,5.3); a*=0.52; } return s/n; }
vec3 dirCara(vec2 uv){ vec2 s=uv*2.0-1.0;
  if(uCara==0)return vec3(1.0,-s.y,-s.x); if(uCara==1)return vec3(-1.0,-s.y,s.x);
  if(uCara==2)return vec3(s.x,1.0,s.y); if(uCara==3)return vec3(s.x,-1.0,-s.y);
  if(uCara==4)return vec3(s.x,-s.y,1.0); return vec3(-s.x,-s.y,-1.0); }
void main(){
  vec3 d=normalize(dirCara(vUv));
  vec3 w=vec3(f3(d*2.1+3.0,5),f3(d*2.1+11.0,5),f3(d*2.1+19.0,5))-0.5;
  float b=dot(d,uGalN)+w.x*0.34;
  float nuc=pow(max(dot(d,uGalC),0.0),3.0);
  float n1=f3(d*3.2+w*1.6+5.0,6);
  float n2=f3(d*6.5+w*2.4+31.0,6);
  float banda=exp(-b*b*(11.0-5.0*nuc));
  float cuerpo=banda*(0.18+1.15*smoothstep(0.30,0.78,n1))*(0.55+0.9*nuc);
  float polvo=smoothstep(0.48,0.70,f3(d*4.6+w*2.2+53.0,6))*exp(-b*b*30.0);
  vec3 c=mix(uNc[0],uNc[1],smoothstep(0.25,0.72,n2))*cuerpo;
  c+=uNc[2]*pow(banda,3.0)*(0.25+nuc)*0.7*smoothstep(0.35,0.7,n1);
  c*=1.0-polvo*0.86;
  // dos nebulosas sueltas, con filamentos
  float r1=max(dot(d,uNubeA)+w.y*0.42,0.0),r2=max(dot(d,uNubeB)+w.z*0.42,0.0);
  float fil=pow(max(1.0-abs(f3(d*5.2+w*3.0+71.0,6)*2.0-1.0),0.0),3.0);
  c+=uNc[3]*smoothstep(0.80,1.05,r1)*(0.25+1.3*fil)*0.75;
  c+=uNc[4]*smoothstep(0.86,1.08,r2)*(0.25+1.3*fil)*0.7;
  // polvo de estrellas sin resolver
  vec3 g=floor(d*190.0); float s=h3(g+3.0);
  vec3 cf=fract(d*190.0)-0.5; float pt=smoothstep(0.42,0.05,length(cf));
  c+=vec3(0.85,0.85,1.0)*pt*step(0.955-0.05*banda,s)*(0.10+0.5*banda)*(1.0-polvo*0.8)*fract(s*91.7);
  fSal=vec4(sqrt(clamp(c*0.55,0.0,1.0)),1.0);
}`;

/* Programas del horno: 'ruido', 'nebulosa', 'relieve' y 'm<modo>'. Se comparten por renderer para poder compilarlos antes y en paralelo. */
const HORNOS = new WeakMap();
function piezaHorno(renderer, clave) {
  let H = HORNOS.get(renderer); if (!H) HORNOS.set(renderer, H = new Map());
  let m = H.get(clave);
  if (!m) {
    const uniforms = { uCero: { value: 0 }, uSal: { value: 0 } };
    if (clave === 'relieve') Object.assign(uniforms, { uAlt: { value: null }, uFuerza: { value: 0 }, uTam: { value: 1 } });
    if (clave === 'nebulosa') Object.assign(uniforms, { uCara: { value: 0 }, uGalN: { value: null }, uGalC: { value: null }, uNc: { value: null }, uNubeA: { value: null }, uNubeB: { value: null } });
    m = new THREE.RawShaderMaterial({ name: 'sp-horno-' + clave, glslVersion: THREE.GLSL3, vertexShader: HORNO_VERT, uniforms, depthTest: false, depthWrite: false,
      fragmentShader: clave === 'ruido' ? RUIDO_FRAG : clave === 'nebulosa' ? NEBULOSA_FRAG : clave === 'relieve' ? RELIEVE_FRAG : materialFrag(clave.slice(1)) });
    H.set(clave, m);
  }
  return m;
}
/** Lo que necesita un planeta, para compilarlo sin parar la página antes de llamar a init(). */
function calentarHorno(renderer, P, vivo, alAvanzar) {
  const suelo = materialSuelo(P), claves = new Set(['ruido', 'relieve', 'nebulosa', 'm' + MODO_SUELO[suelo].m, 'm' + MODO_SUELO[materialRoca(P, suelo)].m]);
  if (P.liquido && P.liquido.tipo !== 'lava') claves.add(P.liquido.tipo === 'hielo' ? 'm' + MODO_SUELO.hielo.m : 'm7');
  const esc = new THREE.Scene(), g = new THREE.PlaneGeometry(2, 2); for (const k of claves) esc.add(new THREE.Mesh(g, piezaHorno(renderer, k)));
  const mats = renderer.compile(esc, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)); g.dispose(); return esperarProgramas(renderer, mats instanceof Set ? mats : [], vivo, alAvanzar);
}
function soltarHorno(renderer) { const H = HORNOS.get(renderer); if (H) { for (const m of H.values()) m.dispose(); HORNOS.delete(renderer); } }

function crearHorno(renderer) {
  const esc = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
  quad.frustumCulled = false; esc.add(quad);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy?.() || 1);
  const objetivos = [];
  function pintar(clave, valores, rt, cara) {
    const m = piezaHorno(renderer, clave); for (const k in valores) m.uniforms[k].value = valores[k]; m.uniformsNeedUpdate = true; quad.material = m;
    const antes = renderer.getRenderTarget(), xr = renderer.xr.enabled, ac = renderer.autoClear, sm = renderer.shadowMap.autoUpdate;
    renderer.xr.enabled = false; renderer.autoClear = true; renderer.shadowMap.autoUpdate = false;
    try { renderer.setRenderTarget(rt, cara); renderer.render(esc, cam); } finally { renderer.setRenderTarget(antes); renderer.xr.enabled = xr; renderer.autoClear = ac; renderer.shadowMap.autoUpdate = sm; }
  }
  const lienzo = (tam) => { const rt = new THREE.WebGLRenderTarget(tam, tam, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, colorSpace: THREE.NoColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: aniso, depthBuffer: false }); objetivos.push(rt); return rt; };
  function plana(clave, valores, tam) { const rt = lienzo(tam); pintar(clave, valores, rt); return rt.texture; }
  /** Suelo, roca, agua…: una pasada con la altura y otra que saca de ella la normal. */
  function material(modo, sal, fuerza, tam) {
    const alt = new THREE.WebGLRenderTarget(tam, tam, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, colorSpace: THREE.NoColorSpace, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
    pintar('m' + modo, { uSal: sal }, alt); const t = plana('relieve', { uAlt: alt.texture, uFuerza: fuerza, uTam: tam }, tam); piezaHorno(renderer, 'relieve').uniforms.uAlt.value = null; alt.dispose(); return t;
  }
  function cubo(clave, valores, tam) {
    const rt = new THREE.WebGLCubeRenderTarget(tam, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, colorSpace: THREE.NoColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    for (let i = 0; i < 6; i++) { rt.texture.generateMipmaps = i === 5; pintar(clave, { ...valores, uCara: i }, rt, i); }
    objetivos.push(rt); return rt.texture;
  }
  return { plana, material, cubo, dispose() { quad.geometry.dispose(); for (const o of objetivos) o.dispose(); objetivos.length = 0; } };
}

// Material del suelo y de la roca según el planeta (modo del horno, tamaño del mosaico en metros, relieve en metros).
const MODO_SUELO = {
  tierra: { m: 0, t: 2.8, a: 0.05 }, arena: { m: 1, t: 3.4, a: 0.05 }, nieve: { m: 2, t: 4.2, a: 0.06 }, musgo: { m: 3, t: 2.0, a: 0.035 },
  ceniza: { m: 4, t: 3.6, a: 0.09 }, regolito: { m: 5, t: 3.4, a: 0.07 }, roca: { m: 6, t: 7.0, a: 0.5 }, barro: { m: 8, t: 3.2, a: 0.05 },
  placas: { m: 9, t: 6.0, a: 0.05 }, facetas: { m: 10, t: 4.5, a: 0.22 }, nubes: { m: 11, t: 30, a: 3 }, baldosas: { m: 12, t: 8.0, a: 0.06 }, hielo: { m: 13, t: 6.0, a: 0.12 },
};
function materialSuelo(P) {
  const t = sinNorm([P.suelo, ...(P.biomas || [])].join(' '));
  if (/tablero|pixel|baldos|bloque|casilla|voxel|mosaic/.test(t)) return 'baldosas';
  if (/metal|placa|acero|panel|ciudad|urban|circuit|maquin|engran|tecno|asfalt|hormig|casco|chapa/.test(t)) return 'placas';
  if (/crist|gema|diamant|cuarzo|vidri|espejo|vitral|prisma|geoda|facet|obsidian/.test(t)) return 'facetas';
  if (/arena|duna|salar|\bsal\b/.test(t)) return 'arena';
  if (/nieve|escarcha|helad|hielo|glaciar/.test(t)) return 'nieve';
  if (/lava|basalt|ceniza|volc|escoria|brasa|magma/.test(t)) return 'ceniza';
  if (/barro|lodo|fango|turba|cienag|limo|pantan/.test(t)) return 'barro';
  if (/hierba|musgo|prado|micel|bosque|selva|follaje|raiz|hoja|pradera|jardin/.test(t)) return 'musgo';
  if (/regolit|polvo|crater/.test(t)) return 'regolito';
  return { rocoso: P.densAtmo < 0.35 ? 'regolito' : 'tierra', desierto: 'arena', oceano: 'musgo', archipielago: 'musgo', vergel: 'musgo', tundra: 'tierra', pantano: 'barro', volcan: 'ceniza', hielo: 'nieve', cristal: 'facetas', hongos: 'musgo', nubes: 'nubes' }[P.arq] || 'tierra';
}
function materialRoca(P, suelo) {
  if (suelo === 'placas' || suelo === 'baldosas') return suelo;
  if (suelo === 'facetas' || P.arq === 'cristal') return 'facetas';
  if (P.arq === 'hielo') return 'hielo';
  if (P.arq === 'nubes') return 'nubes';
  return 'roca';
}

function hornearTexturas(renderer, P, Q) {
  const horno = crearHorno(renderer);
  const rng = makeRng(P.seed, 'texturas');
  const T = Q.texturas || 1024;
  const sal = () => rng();
  const suelo = materialSuelo(P), roca = materialRoca(P, suelo);
  const mat = (nombre) => { const D = MODO_SUELO[nombre]; return horno.material(D.m, sal(), D.a / D.t, T); };
  const ruido = horno.plana('ruido', { uSal: sal() }, Math.min(512, T));
  const tSuelo = mat(suelo), tRoca = mat(roca);
  const agua = !P.liquido || P.liquido.tipo === 'lava' ? null : P.liquido.tipo === 'hielo' ? mat('hielo') : horno.material(7, sal(), 0.09, Math.min(512, T));
  // nebulosa: colores por semilla, siempre vivos
  const h = rng.pick([0.74, 0.78, 0.83, 0.62, 0.9, 0.52, 0.02]) + rng.range(-0.03, 0.03);
  const dir = () => V3(rng.range(-1, 1), rng.range(-0.2, 1), rng.range(-1, 1)).normalize();
  const galN = V3(rng.range(-1, 1), rng.range(-0.25, 0.55), rng.range(-1, 1)).normalize();
  const galC = V3(rng.range(-1, 1), rng.range(0.1, 0.8), rng.range(-1, 1)); galC.addScaledVector(galN, -galC.dot(galN)).normalize();
  const nebulosa = horno.cubo('nebulosa', {
    uSal: sal(), uGalN: galN, uGalC: galC,
    uNc: [hsl(h, 0.7, 0.34), hsl(h + rng.range(-0.2, 0.2), 0.75, 0.55), hsl(rng.range(0.02, 0.12), 0.8, 0.62), hsl(h + rng.range(0.25, 0.45), 0.85, 0.5), hsl(h - rng.range(0.12, 0.3), 0.85, 0.52)],
    uNubeA: dir(), uNubeB: dir(),
  }, Math.min(Q.nebulosa || 512, 1024));
  soltarHorno(renderer);
  return { horno, ruido, suelo: tSuelo, roca: tRoca, agua, nebulosa, galN, nombreSuelo: suelo, nombreRoca: roca, tamSuelo: MODO_SUELO[suelo].t, tamRoca: MODO_SUELO[roca].t, dispose() { horno.dispose(); } };
}
