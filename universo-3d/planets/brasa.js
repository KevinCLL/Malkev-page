// BRASA MENOR — mundo volcánico de lava junto a una enana roja-anaranjada.
// Módulo procedural (Three.js r160). Sin imports: THREE llega por parámetro.
//
// Notas de imagen (pipeline: HDR lineal → UnrealBloom umbral 0.85 → ACES + sRGB):
//  · Solo los núcleos finos de las grietas, las costuras de los lagos y las bocas de los
//    volcanes superan luma 0.85; bordes, halos y costras quedan por debajo para que el
//    bloom no lave la imagen de cerca.
//  · Todas las líneas emisivas tienen antialiasing que conserva la energía (si una grieta
//    es más fina que un píxel se dibuja de 1 px y más tenue), así que lejos se lee una
//    telaraña de fuego y de cerca grietas nítidas.
//  · El relieve usa gradientes analíticos (Voronoi + ruido simplex con derivadas), sin
//    dFdx: normales nítidas por píxel, sin bloques de 2×2, con LOD por huella de píxel.

export default function create(THREE, { sunDir }) {
  const R = 60;
  const RING_IN = 1.55, RING_OUT = 2.35;          // en radios planetarios
  const ATM_R = R * 1.12, ATM_H = R * 0.04;
  const NV = 7;                                    // número de volcanes activos

  // ---------- RNG determinista ----------
  let seed = 1337;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  const sun = sunDir.clone().normalize();
  const SUN_COL = new THREE.Vector3(1.0, 0.56, 0.33).multiplyScalar(2.7);

  // ---------- Volcanes ----------
  const volcDirs = [];
  const volcParams = [];
  for (let i = 0; i < NV; i++) {
    const v = new THREE.Vector3(rnd() * 2 - 1, (rnd() * 2 - 1) * 0.8, rnd() * 2 - 1).normalize();
    volcDirs.push(v);
    volcParams.push({ w: 0.25 + rnd() * 0.5, ph: rnd() * 6.283, base: 0.25 + rnd() * 0.45 });
  }
  // asegurar un volcán claramente visible desde las vistas típicas y otro en el lado nocturno
  volcDirs[0].set(0.55, 0.35, 0.76).normalize();
  volcDirs[1].set(-0.75, 0.15, -0.55).normalize();
  volcDirs[2].set(0.1, -0.25, 0.96).normalize();
  volcParams[0].base = 0.8; volcParams[1].base = 0.75;
  const volcUniform = volcDirs.map(v => new THREE.Vector4(v.x, v.y, v.z, 1));

  // uniformes compartidos por todos los materiales (se actualizan una vez por fotograma)
  const uTime = { value: 0 };
  const uPx = { value: 600 };                      // píxeles por unidad de mundo a distancia 1
  const uVolc = { value: volcUniform };
  const uSun = { value: sun };
  const uSunCol = { value: SUN_COL };
  const uR = { value: R };

  // ---------- GLSL compartido ----------
  const NOISE = /* glsl */`
  vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
  vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
  vec4 permute(vec4 x){return mod289(((x*34.0)+10.0)*x);}
  vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
  float snoise(vec3 v){
    const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
    vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
    vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
    vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
    i=mod289(i);
    vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
    float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
    vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
    vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
    vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
    vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
    vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
    vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
    vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
    p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
    vec4 m=max(0.5-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
    return 105.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
  }
  vec3 hash33(vec3 p){ p=fract(p*vec3(0.1031,0.1030,0.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
  float hash13(vec3 p){ p=fract(p*0.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  // rampa de cuerpo negro (HDR lineal). Luma > 0.85 (umbral del bloom) a partir de T≈0.55.
  vec3 lavaCol(float T){
    T=clamp(T,0.0,1.2);
    vec4 k=clamp((T-vec4(0.0,0.18,0.45,0.8))/vec4(0.22,0.32,0.35,0.3),0.0,1.0); k*=k*(3.0-2.0*k);   // los cuatro tramos a la vez
    vec3 c=vec3(0.45,0.02,0.005)*k.x;
    c+=(vec3(1.7,0.26,0.02)-c)*k.y;
    c+=(vec3(3.2,1.1,0.14)-c)*k.z;
    c+=(vec3(5.5,3.8,1.6)-c)*k.w;
    return c;
  }
  float gauss(float x, float c, float w){ float u=(x-c)/w; return exp(-u*u); }
  float ringDensity(float r){ // r en radios planetarios
    float base=smoothstep(${RING_IN.toFixed(3)},${(RING_IN + 0.07).toFixed(3)},r)*smoothstep(${RING_OUT.toFixed(3)},${(RING_OUT - 0.2).toFixed(3)},r);
    float b=0.5+0.5*sin(r*83.0+sin(r*21.0)*3.0);
    float b2=0.5+0.5*sin(r*211.0+sin(r*57.0)*2.0);
    float d=base*(0.25+0.55*b*b+0.35*b2);
    d*=1.0-0.88*gauss(r,1.93,0.022);   // división principal
    d*=1.0-0.5*gauss(r,1.72,0.012);
    d*=mix(1.0,0.45,smoothstep(2.05,2.3,r));
    return clamp(d,0.0,1.0);
  }
  `;

  // Funciones solo de la superficie (ruido con derivadas, Voronoi con distancia a borde, AA).
  // Direct3D copia el cuerpo de una función en cada sitio donde se llama, y estas son largas: cada una se llama una sola vez, dentro de un bucle que empieza en uCero
  // (un uniforme que siempre vale 0) para que tampoco lo despliegue. Así la superficie compila en Windows varias veces más rápido, con la misma imagen.
  const SURF = /* glsl */`
  uniform int uCero;
  // simplex con gradiente analítico: (valor, d/dx, d/dy, d/dz)
  vec4 snoiseD(vec3 v){
    const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
    vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
    vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
    vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
    i=mod289(i);
    vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
    float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
    vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
    vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
    vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
    vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
    vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
    vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
    vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
    p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
    vec4 m=max(0.5-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
    vec4 m2=m*m; vec4 m4=m2*m2;
    vec4 pdx=vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3));
    vec4 tm=m2*m*pdx;
    vec3 gr=-8.0*(tm.x*x0+tm.y*x1+tm.z*x2+tm.w*x3) + m4.x*p0+m4.y*p1+m4.z*p2+m4.w*p3;
    return 105.0*vec4(dot(m4,pdx), gr);
  }
  // J^T·v para una entrada x = s·p + k·warp(p): lleva gradientes del espacio deformado a p
  vec3 jt(vec3 v, float s, float k, vec3 Gx, vec3 Gy, vec3 Gz){ return s*v + k*(v.x*Gx + v.y*Gy + v.z*Gz); }
  // todos los campos de octavas con gradiente (valor, d/dx, d/dy, d/dz), con una sola llamada al ruido:
  // la deformación de dominio (tres componentes de 3 octavas), los lagos (4), el relieve fino (6) y las crestas de presión (4).
  // Las octavas que caerían por debajo de ~2 px se desvanecen y no se pagan lejos (fp = huella de un píxel en unidades de p).
  void campos(vec3 p, float fp, out vec4 wx, out vec4 wy, out vec4 wz, out vec4 lk, out vec4 det, out vec4 rdg){
    wx=vec4(0.0); wy=wx; wz=wx; lk=wx; det=wx; rdg=wx;
    vec3 q=p*1.7, x=q; float a=0.5, f=1.0;
    for(int i=uCero;i<23;i++){
      int g=i<9?i/3:i<13?3:i<19?4:5, k=i<9?i-g*3:i<13?i-9:i<19?i-13:i-19;
      if(k==0){ a=0.5; f=1.0; vec3 w=vec3(wx.x,wy.x,wz.x); x=g==0?q+vec3(0.0,3.1,7.2):g==1?q+vec3(5.2,1.3,2.8):g==2?q+vec3(9.1,4.7,0.4):g==3?p*1.25+vec3(7.0,2.0,5.0):g==4?p*22.0+w:p*7.0+w*1.3; }
      float w=g<4?1.0:1.0-smoothstep(0.2,0.5,fp*(g==4?22.0:7.0)*f), h=float(k); if(w<=0.0) continue;
      vec4 n=snoiseD(g<3?x:g<5?x*f+vec3(h*7.31,h*3.17,h*5.13):x*f+vec3(3.3,7.1,1.9)*h);
      if(g==5){ float r=1.0-abs(n.x), sg=n.x>=0.0?1.0:-1.0; n=vec4(r*r, -2.0*r*sg*n.yzw*f); } else n=vec4(n.x, n.yzw*f);
      n*=a*w; a*=0.5;
      if(g<3){ x=x*2.03+vec3(1.7,9.2,3.1); f*=2.03; if(g==0) wx+=n; else if(g==1) wy+=n; else wz+=n; }
      else if(g==3){ f*=2.02; lk+=n; } else if(g==4){ f*=2.02; det+=n; } else { f*=2.11; rdg+=n; }
    }
  }
  // Voronoi: distancia (en unidades de entrada) desde x al borde de celda más cercano
  // (plano bisector con el 2º y 3er punto), dirección del gradiente y celda.
  float vorEdge(vec3 x, out vec3 gdir, out vec3 cell){
    vec3 i=floor(x), f=fract(x);
    float F1=8.0, F2=8.0, F3=8.0; vec3 r1=vec3(0.0), r2=vec3(1.0), r3=vec3(2.0); vec3 c1=i;
    for(int k=uCero;k<27;k++){
      vec3 g=vec3(float(k%3),float(k/3%3),float(k/9))-1.0; vec3 r=g+hash33(i+g)-f; float d=dot(r,r);
      if(d<F1){ F3=F2; r3=r2; F2=F1; r2=r1; F1=d; r1=r; c1=i+g; }
      else if(d<F2){ F3=F2; r3=r2; F2=d; r2=r; }
      else if(d<F3){ F3=d; r3=r; }
    }
    vec3 n2=normalize(r2-r1); float e2=dot(0.5*(r1+r2),n2);
    vec3 n3=normalize(r3-r1); float e3=dot(0.5*(r1+r3),n3);
    if(e3<e2){ e2=e3; n2=n3; }
    gdir=-n2; cell=c1;
    return max(e2,0.0);
  }
  // línea antialias: semiancho w, huella fp (mismas unidades). Si es más fina que un píxel
  // se dibuja de ~1 px y más tenue (casi conservando la energía; algo más viva para que
  // la red de grietas siga leyéndose desde lejos)
  float lineAA(float d, float w, float fp){
    float hp=0.35*fp;                 // medio píxel (fp = |fwidth| ≈ 1.4 px)
    float ww=max(w,hp); float s=max(hp,0.3*ww);
    return (1.0-smoothstep(max(ww-s,0.0), ww+s, d))*pow(w/ww, 0.7);
  }
  // smoothstep y su derivada
  float sstepD(float a, float b, float x, out float dx){
    float t=clamp((x-a)/(b-a),0.0,1.0); dx=6.0*t*(1.0-t)/(b-a); return t*t*(3.0-2.0*t);
  }
  // perfil de grieta: suelo hundido, labio levantado, vuelve a nivel de placa → dh/dd
  float crackSlope(float d, float w, float A){
    float s1, s2;
    sstepD(w*0.7, w*2.8, d, s1);
    sstepD(w*2.8, w*13.0, d, s2);
    return A*(1.35*s1 - 0.35*s2);
  }
  `;

  const object = new THREE.Group();
  const spin = new THREE.Group();   // rotación propia lenta
  spin.rotation.z = 0.18;
  object.add(spin);

  // Ring orientation (top-level, no spin)
  const ringGroup = new THREE.Group();
  ringGroup.rotation.set(-Math.PI / 2 + 0.42, 0.0, 0.22);
  object.add(ringGroup);
  ringGroup.updateMatrixWorld(true);
  const ringNormal = new THREE.Vector3(0, 0, 1).applyQuaternion(ringGroup.quaternion).normalize();

  // ================= SUPERFICIE =================
  const surfUniforms = {
    uTime, uSun, uSunCol, uVolc, uR,
    uRingN: { value: ringNormal },
  };
  const surfMat = new THREE.ShaderMaterial({
    uniforms: surfUniforms,
    vertexShader: /* glsl */`
      varying vec3 vObj; varying vec3 vWorld; varying vec3 vCenter;
      varying vec3 vM0; varying vec3 vM1; varying vec3 vM2;
      void main(){
        vObj = normalize(position);
        vCenter = (modelMatrix*vec4(0.0,0.0,0.0,1.0)).xyz;
        vec4 w = modelMatrix*vec4(position,1.0);
        vWorld = w.xyz;
        // base de rotación objeto→mundo (modelMatrix no existe en el fragment shader)
        vM0 = normalize(modelMatrix[0].xyz); vM1 = normalize(modelMatrix[1].xyz); vM2 = normalize(modelMatrix[2].xyz);
        gl_Position = projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform float uTime; uniform vec3 uSun; uniform vec3 uSunCol; uniform vec4 uVolc[${NV}];
      uniform vec3 uRingN; uniform float uR;
      varying vec3 vObj; varying vec3 vWorld; varying vec3 vCenter;
      varying vec3 vM0; varying vec3 vM1; varying vec3 vM2;
      ${NOISE}
      ${SURF}
      void main(){
        vec3 p = normalize(vObj);
        float t = uTime;
        // huella de un píxel sobre la esfera unidad (LOD y antialias). Fuera de toda rama.
        float fp = max(length(fwidth(vObj)), 1e-6);

        // --- deformación de dominio para placas orgánicas ---
        // (con su jacobiano: las distancias a grieta se miden en p, no en el espacio deformado,
        //  para que el ancho de las grietas no se dispare donde la deformación comprime)
        vec4 wx, wy, wz, lk4, det, rdg; campos(p, fp, wx, wy, wz, lk4, det, rdg);
        vec3 warp = vec3(wx.x, wy.x, wz.x);
        vec3 Gx = wx.yzw*1.7, Gy = wy.yzw*1.7, Gz = wz.yzw*1.7;
        vec3 pc = p*3.2 + warp*0.55;

        vec3 gH = vec3(0.0);        // gradiente del relieve (unidades de la esfera unidad)

        // --- lagos de lava (distancia a la orilla con gradiente analítico) ---
        vec3 lg = lk4.yzw*1.25; lg -= dot(lg,p)*p;
        float lgl = max(length(lg), 0.05);
        vec3 lgn = lg/lgl;
        float sd = (lk4.x - 0.38)/lgl;                    // >0 dentro del lago (unidades de p)
        float lod3 = 1.0 - smoothstep(0.0024, 0.0048, fp);

        // --- las cuatro redes de celdas: placas, grietas secundarias, microgrietas (solo de cerca) y costra de los lagos (solo dentro) ---
        vec3 gd1, gd2, gd3, gdl, cell1, celll; float e1, e2, e3, el;
        for(int i=uCero;i<4;i++){
          if(i==2 && lod3<=0.0 || i==3 && sd<=-0.004) continue;
          vec3 x = i==0 ? pc : i==1 ? pc*2.6 + vec3(11.0,3.0,7.0) + warp*0.6 : i==2 ? pc*8.5 + vec3(2.0,9.0,1.0) + warp*0.3 : p*9.0 + vec3(t*0.035, t*0.012, -t*0.028) + warp*0.8;
          vec3 g, c; float e = vorEdge(x, g, c);
          if(i==0){ e1=e; gd1=g; cell1=c; } else if(i==1){ e2=e; gd2=g; } else if(i==2){ e3=e; gd3=g; } else { el=e; gdl=g; celll=c; }
        }
        // --- los ruidos sueltos ---
        vec4 nA = vec4(0.0); vec3 nB = vec3(0.0);         // ancho de grieta, actividad, máscara de fractura, flujo A · flujo B, fumarolas, afloramientos
        for(int i=uCero;i<7;i++){
          if(i==6 && sd<=-0.004) continue;
          float n = snoise(i==0 ? pc*2.2 + vec3(0.0, 0.0, t*0.01) : i==1 ? pc*0.9 + vec3(2.0,5.0,1.0) : i==2 ? p*2.3 + vec3(4.0) : i==3 ? pc*3.0 + vec3(t*0.10, -t*0.07, t*0.05)
            : i==4 ? pc*6.9 + vec3(-t*0.13, t*0.11, -t*0.06) : i==5 ? p*5.0 + vec3(3.0) : p*4.0 + vec3(1.3, t*0.015, 2.1));
          if(i<4) nA += n*vec4(i==0,i==1,i==2,i==3); else nB += n*vec3(i==4,i==5,i==6);
        }

        // --- grietas mayores (bordes de placa) ---
        vec3 G1 = jt(gd1, 3.2, 0.55, Gx, Gy, Gz); float gl1 = max(length(G1), 0.4);
        float d1 = e1/gl1; gd1 = G1/gl1;
        float plateId = hash13(cell1);
        gH += (hash33(cell1 + 17.0) - 0.5) * 0.12;          // cada placa algo inclinada
        float wN = nA.x;
        float act1 = smoothstep(-0.65, 0.35, nA.y); // tramos más fríos
        float wc1 = 0.0012 * (0.6 + 0.6*act1) * (1.0 + 0.45*wN);
        float core1 = lineAA(d1, wc1, fp);
        float rim1  = lineAA(d1, wc1*1.9, fp);
        float halo1 = exp(-d1/(wc1*6.0 + 0.0012));
        gH += crackSlope(d1, wc1*1.3, 0.0030) * smoothstep(0.8, 2.5, wc1*2.7/fp) * gd1;

        // --- grietas secundarias (solo en algunas placas) ---
        float fracMask = smoothstep(-0.15, 0.25, nA.z + (plateId-0.5)*0.6);
        vec3 G2 = jt(gd2, 8.32, 2.03, Gx, Gy, Gz); float gl2 = max(length(G2), 1.0);
        float d2 = e2/gl2; gd2 = G2/gl2;
        float wc2 = 0.0009 * (0.65 + 0.35*wN);
        float core2 = lineAA(d2, wc2, fp) * fracMask;
        float rim2  = lineAA(d2, wc2*1.9, fp) * fracMask;
        float halo2 = exp(-d2/(wc2*6.0 + 0.0008)) * fracMask;
        gH += crackSlope(d2, wc2*1.3, 0.0015) * smoothstep(0.8, 2.5, wc2*2.7/fp) * fracMask * gd2;

        // --- microgrietas: solo de cerca (se saltan por completo a distancia) ---
        float core3 = 0.0;
        if(lod3 > 0.0){
          vec3 G3 = jt(gd3, 27.2, 4.975, Gx, Gy, Gz); float gl3 = max(length(G3), 3.0);
          float d3 = e3/gl3; gd3 = G3/gl3;
          core3 = lineAA(d3, 0.00038, fp) * lod3 * (0.3 + 0.7*fracMask);
          float s3; sstepD(0.0003, 0.0018, d3, s3);
          gH += 0.0007 * s3 * lod3 * gd3;
        }

        // --- flujo animado (lava viva) ---
        float flowA = nA.w, flowB = nB.x;
        float flow = clamp(0.5 + 0.32*flowA + 0.18*flowB, 0.0, 1.0);

        // --- relieve fino y crestas (octavas limitadas por la huella del píxel) ---
        gH += jt(det.yzw, 22.0, 1.0, Gx, Gy, Gz)*0.0024 + jt(rdg.yzw, 7.0, 1.3, Gx, Gy, Gz)*0.0040;

        float lakeAA = max(fp*0.75, 0.0005);
        float lake = smoothstep(-lakeAA, lakeAA, sd);
        float notLake = 1.0 - lake;
        gH *= 1.0 - lake*0.92;                            // superficie del lago casi plana
        {
          float sl; sstepD(-0.002, 0.003, sd, sl);
          float u = (sd + 0.006)/0.004;
          gH += (-0.0035*sl + 0.0022*exp(-u*u)*(-2.0*u/0.004)) * lgn;   // lago hundido + dique
        }
        vec3 emL = vec3(0.0); float crustK = 1.0;
        if(sd > -0.004){
          // costra que deriva lentamente, rota en placas por costuras incandescentes
          vec3 GL = jt(gdl, 9.0, 0.8, Gx, Gy, Gz); float gll = max(length(GL), 1.0);
          float dl = el/gll; gdl = GL/gll;
          float hot = smoothstep(0.25, 0.85, nB.z);  // afloramientos
          float cellR = hash13(celll);
          float wl = 0.0007*(1.0 + 2.0*hot);
          float sc = lineAA(dl, wl, fp);
          float sr = lineAA(dl, wl*2.6, fp);
          float torn = smoothstep(0.76, 0.92, hot*0.85 + cellR*0.3);   // costra hundida: lava al aire
          vec3 cCr = lavaCol(0.08 + 0.10*hot + 0.04*cellR) * 0.6;
          vec3 cSr = lavaCol(0.34 + 0.10*hot);
          vec3 cSc = lavaCol(0.64 + 0.12*hot + 0.04*flowA);
          vec3 e = cCr + sr*(cSr - cCr) + sc*(cSc - cSr);
          emL = mix(e, lavaCol(0.56 + 0.08*flowB + 0.06*hot), torn);
          crustK = 1.0 - torn;
          float sL; sstepD(wl*0.8, wl*4.0, dl, sL);
          gH += 0.0009 * sL * lake * crustK * gdl;
        }
        // orilla: margen incandescente estrecho donde la costra choca con la pared
        float shoreC = lineAA(abs(sd - 0.0014), 0.0005, fp);
        float shoreR = lineAA(abs(sd - 0.0014), 0.0015, fp);

        // --- volcanes: cono, caldera con estanque de lava, boca, coladas radiales ---
        vec3 emV = vec3(0.0); float sulfur = 0.0, ash = 0.0, crater = 0.0;
        for(int i=uCero;i<${NV};i++){
          vec3 vd = uVolc[i].xyz; float act = uVolc[i].w;
          vec3 dv = p - vd; float d = length(dv);
          ash += smoothstep(0.42, 0.08, d);
          if(d > 0.34) continue;
          float fi = float(i);
          vec3 rdir = dv/max(d, 1e-4);
          float rc = 0.022 + 0.008*fract(fi*0.618 + 0.3);
          gH += 0.012*exp(-d*d/0.010)*(-2.0*d/0.010)*rdir;                 // escudo
          float sF; sstepD(rc*0.72, rc*1.0, d, sF);
          gH += 0.007*sF*rdir;                                              // suelo de caldera
          float u = (d - rc*1.12)/(rc*0.28);
          gH += 0.0045*exp(-u*u)*(-2.0*u/(rc*0.28))*rdir;                   // borde del cráter
          crater = max(crater, 1.0 - smoothstep(rc*0.9, rc*1.35, d));
          sulfur += smoothstep(0.10, 0.045, d)*smoothstep(rc*1.3, rc*2.4, d);
          float pondR = rc*0.70;
          if(d < pondR + fp){
            float pond = 1.0 - smoothstep(pondR - fp, pondR + fp, d);
            vec4 cr = snoiseD(dv*95.0 + vec3(fi*3.1, t*0.06, -t*0.05));
            float dz = abs(cr.x)/max(length(cr.yzw)*95.0, 1e-3);           // distancia a la costura
            float seam = lineAA(dz, 0.0004 + 0.0005*act, fp);
            vec3 base = lavaCol(0.12 + 0.14*act)*0.7;
            emV += pond*(base + seam*(lavaCol(0.45 + 0.25*act) - base));
          }
          emV += lineAA(abs(d - pondR), 0.0006 + 0.0006*act, fp) * lavaCol(0.55 + 0.25*act);  // margen
          emV += lineAA(d, 0.0018 + 0.0032*act*act, fp) * lavaCol(0.90 + 0.12*act);          // boca
          if(d > rc*1.25 && d < 0.27){
            vec3 tg = normalize(cross(vd, abs(vd.y)<0.9?vec3(0.0,1.0,0.0):vec3(1.0,0.0,0.0)));
            vec3 bt = cross(vd, tg);
            float ca = dot(dv,tg), sa = dot(dv,bt);
            float ang = atan(sa, ca);
            float wig = snoise(vec3(ca/d*1.4 + fi, sa/d*1.4, d*12.0))*1.3;
            float ph = ang*5.0 + wig + d*8.0;                  // 10 coladas alrededor, sin costura
            float kk = mod(floor(ph/3.14159265 + 0.5), 10.0);
            if(fract(sin(kk*12.9898 + fi*78.233)*43758.5453) > 0.4){
              float dch = abs(sin(ph))*d/5.0;                    // distancia al eje de la colada
              float cool = smoothstep(rc*1.2, 0.25, d);
              float wch = 0.0009 - 0.0004*cool;
              float Tch = act*(0.76 - 0.50*cool);
              float fade = 1.0 - smoothstep(0.19, 0.27, d);
              float chc = lineAA(dch, wch, fp)*fade;
              float chr = lineAA(dch, wch*2.4, fp)*fade;
              vec3 cR = lavaCol(Tch*0.45);
              emV += chr*cR + chc*(lavaCol(Tch) - cR);
            }
          }
        }

        // --- emisión ---
        // capas: halo (rojo apagado) < borde (naranja, bajo el umbral) < núcleo (HDR fino)
        vec3 cH1 = lavaCol(0.21)*0.14*act1;
        vec3 cR1 = lavaCol(0.25 + 0.07*act1);
        vec3 cC1 = lavaCol((0.64 + 0.18*flow)*(0.84 + 0.16*act1));   // luma ≈ 0.8–1.7: blanco-amarillo tras ACES
        vec3 cH2 = lavaCol(0.21)*0.08;
        vec3 cR2 = lavaCol(0.23 + 0.05*flow);
        vec3 cC2 = lavaCol(0.42 + 0.14*flow);                         // por debajo del umbral del bloom
        vec3 em = halo1*cH1 + rim1*(cR1 - cH1) + core1*(cC1 - cR1);
        em += halo2*cH2 + rim2*(cR2 - cH2) + core2*(cC2 - cR2);
        em += core3 * lavaCol(0.22 + 0.10*flow) * 0.8;
        em *= notLake;
        em += lake*emL;
        em += shoreR*lavaCol(0.30) + shoreC*(lavaCol(0.66 + 0.06*flowA) - lavaCol(0.30));
        em += emV;

        // --- albedo ---
        float tone = smoothstep(-0.5, 0.7, det.x + rdg.x*0.6 - 0.3);
        vec3 basalt = mix(vec3(0.014,0.012,0.014), vec3(0.052,0.044,0.042), tone);
        basalt *= 0.75 + 0.5*plateId;
        basalt = mix(basalt, vec3(0.055,0.042,0.072), smoothstep(0.35,0.9,rdg.x)*0.45);        // ceniza violácea
        basalt = mix(basalt, vec3(0.07,0.03,0.018), clamp(halo1*act1 + halo2*0.5, 0.0, 1.0)*0.4);  // roca oxidada junto al fuego
        vec3 sulfurC = vec3(0.34,0.27,0.06);
        float sulfurAmt = clamp(sulfur,0.0,1.0) * smoothstep(-0.3,0.5,det.x) * 0.8;
        sulfurAmt += smoothstep(0.6,0.92, nB.y) * 0.25;                       // fumarolas
        vec3 albedo = mix(basalt, sulfurC, clamp(sulfurAmt*notLake,0.0,1.0));
        albedo = mix(albedo, vec3(0.018,0.014,0.017), clamp(ash,0.0,1.0)*0.4);                  // tefra
        albedo = mix(albedo, vec3(0.012,0.010,0.011), crater*0.6);
        albedo = mix(albedo, vec3(0.032,0.027,0.027), lake);                                     // costra vítrea
        float moltenM = clamp(max(rim1*notLake, rim2*notLake) + lake*(1.0-crustK) + shoreR, 0.0, 1.0);
        albedo *= 1.0 - 0.9*moltenM;

        // --- normal perturbada (gradiente analítico → mundo) ---
        gH -= dot(gH, p)*p;
        vec3 nO = normalize(p - gH);
        vec3 Nb = normalize(vM0*nO.x + vM1*nO.y + vM2*nO.z);
        vec3 N = normalize(vWorld - vCenter);

        // --- iluminación ---
        vec3 V = normalize(cameraPosition - vWorld);
        vec3 L = normalize(uSun);
        float terminator = smoothstep(-0.10, 0.25, dot(N, L));
        float diff = max(dot(Nb, L), 0.0);
        // sombra de los anillos sobre el planeta
        vec3 P = vWorld - vCenter;
        float denom = dot(L, uRingN);
        float ringShadow = 1.0;
        if(abs(denom) > 1e-3){
          float s = -dot(P, uRingN)/denom;
          if(s > 0.0){ ringShadow = 1.0 - 0.75*ringDensity(length(P + s*L)/uR); }
        }
        vec3 Hh = normalize(L + V + vec3(1e-5));
        float glassy = lake*crustK;
        float gloss = mix(22.0, 70.0, glassy);                 // roca rugosa; costra vítrea apenas satinada
        float specAmt = mix(0.025, 0.032, glassy) * (1.0 - moltenM);
        float spec = pow(max(dot(Nb,Hh),0.0), gloss) * specAmt * (gloss+8.0)/25.0;
        float fres = pow(1.0 - clamp(dot(N,V),0.0,1.0), 5.0);

        float sunK = terminator * ringShadow;
        vec3 col = albedo * uSunCol * diff * sunK;
        col += uSunCol * spec * sunK;
        // luz ambiente: cielo violáceo + rebote rojo de la lava cercana sobre la roca
        col += albedo * vec3(0.05,0.025,0.07);
        col += albedo * vec3(1.0,0.28,0.07) * clamp(halo1*act1*1.4 + halo2*0.7 + lake*0.4 + crater*0.8, 0.0, 1.5) * 0.45;

        // menor contraste en el lado diurno (la luz del sol compite) y bordes de canto
        em *= mix(1.0, 0.62, terminator);
        em *= mix(1.0, 0.7, fres);
        col += em;

        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  surfMat.extensions = { derivatives: true };
  const surface = new THREE.Mesh(new THREE.SphereGeometry(R, 256, 128), surfMat);
  spin.add(surface);

  // ================= ERUPCIONES =================
  // (a) bombas de lava incandescentes: aditivas, pequeñas, tamaño en píxeles acotado
  const PER_V = 300;
  const bTot = NV * PER_V;
  const bPos = new Float32Array(bTot * 3), bDir = new Float32Array(bTot * 3);
  const bSeed = new Float32Array(bTot * 4), bVol = new Float32Array(bTot);
  // (b) penachos de ceniza: alfa premultiplicado (oscurecen y se iluminan), no aditivos
  const PL_V = 64;
  const pTot = NV * PL_V;
  const pPos = new Float32Array(pTot * 3), pDir = new Float32Array(pTot * 3);
  const pSeed = new Float32Array(pTot * 4), pVol = new Float32Array(pTot);
  for (let v = 0, kb = 0, kp = 0; v < NV; v++) {
    const d = volcDirs[v];
    for (let j = 0; j < PER_V; j++, kb++) {
      bDir.set([d.x, d.y, d.z], kb * 3); bPos.set([d.x * R, d.y * R, d.z * R], kb * 3);
      bSeed.set([rnd(), rnd(), rnd(), rnd()], kb * 4); bVol[kb] = v;
    }
    for (let j = 0; j < PL_V; j++, kp++) {
      pDir.set([d.x, d.y, d.z], kp * 3); pPos.set([d.x * R, d.y * R, d.z * R], kp * 3);
      pSeed.set([rnd(), rnd(), rnd(), rnd()], kp * 4); pVol[kp] = v;
    }
  }
  const mkGeo = (pos, dir, sd, vol) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aDir', new THREE.BufferAttribute(dir, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 4));
    g.setAttribute('aVolc', new THREE.BufferAttribute(vol, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), R * 1.4);
    return g;
  };
  const eUniforms = { uTime, uR, uPx, uVolc, uSun, uSunCol };
  const BASIS = /* glsl */`
    vec3 up = normalize(aDir);
    vec3 t1 = normalize(cross(up, abs(up.y)<0.9?vec3(0.0,1.0,0.0):vec3(1.0,0.0,0.0)));
    vec3 t2 = cross(up, t1);
    float act = uVolc[int(aVolc + 0.5)].w;
  `;
  const bombMat = new THREE.ShaderMaterial({
    uniforms: eUniforms,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec3 aDir; attribute vec4 aSeed; attribute float aVolc;
      uniform float uTime, uR, uPx; uniform vec4 uVolc[${NV}];
      varying float vHeat; varying float vAlpha;
      void main(){
        ${BASIS}
        float a = aSeed.z*6.28318;
        vec3 lat = cos(a)*t1 + sin(a)*t2;
        float P = 2.0 + aSeed.x*2.4;
        float tau = fract(uTime/P + aSeed.y);
        float T = tau*P;
        float v0 = (3.5 + 8.5*pow(aSeed.w,1.6)) * (0.55 + 0.6*act);
        float spread = 0.06 + 0.40*fract(aSeed.x*17.31);
        vec3 vel = up*v0 + lat*v0*spread;
        vec3 pos = up*(uR*0.995) + vel*T - up*(4.0*T*T);                  // g = 8
        float hgt = dot(pos, up) - uR;
        float alpha = smoothstep(0.0, 0.3, hgt) * smoothstep(0.0, 0.04, tau);
        alpha *= step(fract(aSeed.x*13.7 + aSeed.w*3.1), act*0.85);         // cuántas vuelan
        vHeat = 1.0 - tau*0.7;
        float size = 0.16 + 0.38*fract(aSeed.w*7.7);
        vec4 mv = modelViewMatrix*vec4(pos,1.0);
        float dist = max(-mv.z, 0.5);
        float ps = size*uPx/dist;
        // subpíxel: más tenue en vez de más pequeño; de cerca: tamaño acotado y desvanecido
        vAlpha = alpha * clamp(ps/1.5, 0.0, 1.0) * smoothstep(4.0, 16.0, dist);
        gl_PointSize = clamp(ps, 1.5, max(uPx*0.0055, 1.5));
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */`
      varying float vHeat; varying float vAlpha;
      ${NOISE.slice(NOISE.indexOf('vec3 lavaCol'), NOISE.indexOf('float gauss'))}
      void main(){
        vec2 c = gl_PointCoord - 0.5;
        float r2 = dot(c,c)*4.0;
        if(r2 > 1.0) discard;
        gl_FragColor = vec4(lavaCol(vHeat) * 0.32 * exp(-r2*3.5) * vAlpha, 1.0);
      }`,
  });
  const bombs = new THREE.Points(mkGeo(bPos, bDir, bSeed, bVol), bombMat);
  bombs.frustumCulled = false;
  bombs.renderOrder = 4;
  spin.add(bombs);

  const plumeMat = new THREE.ShaderMaterial({
    uniforms: eUniforms,
    transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */`
      attribute vec3 aDir; attribute vec4 aSeed; attribute float aVolc;
      uniform float uTime, uR, uPx; uniform vec4 uVolc[${NV}]; uniform vec3 uSun, uSunCol;
      varying vec3 vCol; varying float vA;
      void main(){
        ${BASIS}
        float P = 10.0 + aSeed.x*6.0;
        float tau = fract(uTime/P + aSeed.y);
        float Hm = 5.0 + 7.0*act;
        float hgt = Hm*(1.0 - (1.0-tau)*(1.0-tau));                         // ascenso que frena
        float um = smoothstep(0.45, 1.0, tau);                              // se abre en paraguas
        float rad = (0.35 + 1.1*tau + 5.0*um) * (0.5 + aSeed.w);
        float a = aSeed.z*6.28318 + uTime*0.04*(aSeed.w - 0.5);
        vec3 lat = cos(a)*t1 + sin(a)*t2;
        vec3 pos = up*(uR + 0.4 + hgt) + lat*rad;
        vec3 wUp = normalize(mat3(modelMatrix)*up);
        vec3 wDir = normalize(mat3(modelMatrix)*pos);
        vec3 L = normalize(uSun);
        float day = smoothstep(-0.12, 0.25, dot(wDir, L));
        vec3 wN = normalize(mat3(modelMatrix)*(lat*0.7) + wUp*0.8);
        vec3 c = vec3(0.15,0.12,0.11) * uSunCol * 0.55 * day * (0.45 + 0.55*max(dot(wN, L), 0.0));
        c += vec3(1.0,0.30,0.08) * 0.28 * exp(-hgt/1.6) * (0.35 + 0.65*act);   // fuego desde abajo
        c += vec3(0.02,0.012,0.03);
        vCol = c;
        float alpha = smoothstep(0.0, 0.12, tau) * (1.0 - smoothstep(0.6, 1.0, tau)) * (0.35 + 0.65*act) * 0.30;
        float size = (1.1 + 3.2*tau) * (0.7 + 0.6*aSeed.w);
        vec4 mv = modelViewMatrix*vec4(pos,1.0);
        float dist = max(-mv.z, 0.5);
        float ps = size*uPx/dist;
        float k = clamp(ps/2.0, 0.0, 1.0);
        vA = alpha * k * k * smoothstep(3.0, 10.0, dist);
        gl_PointSize = clamp(ps, 2.0, max(uPx*0.2, 2.0));
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vCol; varying float vA;
      void main(){
        vec2 c = gl_PointCoord - 0.5;
        float r2 = dot(c,c)*4.0;
        if(r2 > 1.0) discard;
        float a = exp(-r2*2.6) * (1.0 - r2) * vA;
        gl_FragColor = vec4(vCol*a, a);
      }`,
  });
  const plumes = new THREE.Points(mkGeo(pPos, pDir, pSeed, pVol), plumeMat);
  plumes.frustumCulled = false;
  plumes.renderOrder = 3;
  spin.add(plumes);

  // ================= ATMÓSFERA (ceniza y azufre) =================
  const atmUniforms = {
    uSun, uSunCol, uTime, uR,
    uRa: { value: ATM_R }, uH: { value: ATM_H },
  };
  const atmMat = new THREE.ShaderMaterial({
    uniforms: atmUniforms,
    transparent: true, depthWrite: false, side: THREE.FrontSide,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */`
      varying vec3 vWorld; varying vec3 vCenter;
      void main(){ vCenter = (modelMatrix*vec4(0.0,0.0,0.0,1.0)).xyz; vec4 w = modelMatrix*vec4(position,1.0); vWorld = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform vec3 uSun, uSunCol; uniform float uTime, uR, uRa, uH;
      varying vec3 vWorld; varying vec3 vCenter;
      float vhash(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float vnoise(vec3 x){ vec3 i=floor(x); vec3 f=fract(x); f=f*f*(3.0-2.0*f);
        return mix(mix(mix(vhash(i),vhash(i+vec3(1,0,0)),f.x),mix(vhash(i+vec3(0,1,0)),vhash(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(vhash(i+vec3(0,0,1)),vhash(i+vec3(1,0,1)),f.x),mix(vhash(i+vec3(0,1,1)),vhash(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){
        vec3 ro = cameraPosition - vCenter;
        vec3 rd = normalize(vWorld - cameraPosition);
        float b = dot(ro, rd);
        float c = dot(ro,ro) - uRa*uRa;
        float disc = b*b - c;
        if(disc <= 0.0) discard;
        float sq = sqrt(disc);
        float t0 = max(-b - sq, 0.0), t1 = -b + sq;
        float cp = dot(ro,ro) - uR*uR; float dp = b*b - cp;
        if(dp > 0.0){ float tp = -b - sqrt(dp); if(tp > 0.0) t1 = min(t1, tp); }
        if(t1 <= t0) discard;
        vec3 L = normalize(uSun);
        float mu = dot(rd, L);
        float phaseM = 0.35*(1.0-0.55*0.55)/pow(1.0+0.55*0.55-2.0*0.55*mu, 1.5)/12.566;
        float phaseR = 0.0597*(1.0+mu*mu);
        const int STEPS = 12;
        float ds = (t1 - t0)/float(STEPS);
        vec3 acc = vec3(0.0); float tau = 0.0;
        for(int i=0;i<STEPS;i++){
          vec3 pos = ro + rd*(t0 + (float(i)+0.5)*ds);
          float r = max(length(pos), 1e-3);
          float h = max(r - uR, 0.0);
          vec3 up = pos/r;
          float turb = 0.75 + 0.5*vnoise(up*9.0 + vec3(uTime*0.05, -uTime*0.03, uTime*0.04));
          float dens = exp(-h/uH) * turb;
          float sunVis = smoothstep(-0.28, 0.25, dot(up, L));
          // color: ceniza ámbar-carmesí abajo, velo violáceo en altura
          float hn = clamp(h/(uRa-uR), 0.0, 1.0);
          vec3 sc = mix(vec3(1.0,0.40,0.13), vec3(0.55,0.20,0.55), smoothstep(0.15,0.8,hn));
          vec3 sunS = uSunCol * sc * (phaseR*1.4 + phaseM*2.2) * sunVis;
          // resplandor de lava reflejado por la ceniza (lado nocturno incluido)
          vec3 lavaGlow = vec3(1.0,0.22,0.04) * 0.055 * exp(-h/(uH*0.55));
          acc += (sunS + lavaGlow) * dens * ds * exp(-tau);
          tau += dens * ds * 0.035;
        }
        acc *= 0.022;
        float alpha = (1.0 - exp(-tau)) * 0.35;
        gl_FragColor = vec4(acc, alpha);
      }`,
  });
  const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(ATM_R, 128, 64), atmMat);
  atmosphere.renderOrder = 2;
  object.add(atmosphere);

  // ================= ANILLO DE EYECTA =================
  const ringUniforms = { uSun, uSunCol, uR, uTime };
  const ringMat = new THREE.ShaderMaterial({
    uniforms: ringUniforms,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    vertexShader: /* glsl */`
      varying vec3 vLocal; varying vec3 vWorld; varying vec3 vCenter;
      void main(){ vCenter = (modelMatrix*vec4(0.0,0.0,0.0,1.0)).xyz; vLocal = position; vec4 w = modelMatrix*vec4(position,1.0); vWorld = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform vec3 uSun, uSunCol; uniform float uR, uTime;
      varying vec3 vLocal; varying vec3 vWorld; varying vec3 vCenter;
      ${NOISE}
      void main(){
        float r = length(vLocal.xy)/uR;
        float ang = atan(vLocal.y, vLocal.x);
        float dens = ringDensity(r);
        if(dens < 0.003) discard;
        // grumos azimutales lentos
        float omega = 0.02*pow(r, -1.5);
        float clump = 0.75 + 0.5*snoise(vec3(cos(ang-uTime*omega)*r*6.0, sin(ang-uTime*omega)*r*6.0, r*30.0));
        dens *= clump;
        if(dens < 0.003) discard;
        vec3 P = vWorld - vCenter;
        vec3 L = normalize(uSun);
        // sombra del planeta
        float along = dot(P, L);
        float perp = length(P - along*L);
        float shadow = along < 0.0 ? smoothstep(uR*0.97, uR*1.06, perp) : 1.0;
        vec3 V = normalize(cameraPosition - vWorld);
        float mu = dot(-V, L);
        float forward = 0.5 + 1.6*pow(max(mu,0.0), 6.0);
        vec3 dust = mix(vec3(0.32,0.17,0.13), vec3(0.24,0.14,0.26), smoothstep(1.8,2.3,r));
        vec3 col = dust * uSunCol * 0.45 * forward * shadow;
        // calor residual: eyecta todavía incandescente cerca del borde interior
        float hot = smoothstep(1.85, 1.56, r);
        col += lavaCol(0.25 + 0.2*hot) * 0.25 * hot;
        col += vec3(0.04,0.012,0.006);  // luz rojiza del planeta
        float alpha = clamp(dens*0.62, 0.0, 0.85);
        gl_FragColor = vec4(col, alpha);
      }`,
  });
  const ringMesh = new THREE.Mesh(new THREE.RingGeometry(R * RING_IN, R * RING_OUT, 384, 12), ringMat);
  ringMesh.renderOrder = 1;
  ringGroup.add(ringMesh);

  // brasas orbitales (puntos incandescentes keplerianos)
  const NE = 5000;
  const emb = new Float32Array(NE * 4);
  for (let i = 0; i < NE; i++) {
    let r;
    do { r = RING_IN + rnd() * (RING_OUT - RING_IN); } while (Math.abs(r - 1.93) < 0.03 && rnd() < 0.9);
    emb.set([r, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.012, rnd()], i * 4);
  }
  const embGeo = new THREE.BufferGeometry();
  embGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NE * 3), 3));
  embGeo.setAttribute('aEmb', new THREE.BufferAttribute(emb, 4));
  embGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), R * RING_OUT * 1.1);
  const embUniforms = { uTime, uR, uPx };
  const embMat = new THREE.ShaderMaterial({
    uniforms: embUniforms,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec4 aEmb; uniform float uTime, uR, uPx;
      varying vec3 vCol; varying float vA;
      void main(){
        float r = aEmb.x;
        float ang = aEmb.y + uTime*0.035*pow(r, -1.5);
        vec3 pos = vec3(cos(ang)*r*uR, sin(ang)*r*uR, aEmb.z*uR);
        float heat = aEmb.w*aEmb.w*aEmb.w;
        // titileo lento de brasas que se enfrían y reavivan
        float flick = 0.7 + 0.3*sin(uTime*(0.6+aEmb.w*2.0) + aEmb.y*40.0);
        float T = clamp(0.22 + 0.6*heat*flick + 0.15*smoothstep(1.9, 1.55, r), 0.0, 1.0);
        vec3 c = mix(vec3(0.35,0.03,0.01), vec3(2.4,0.5,0.06), smoothstep(0.2,0.55,T));
        c = mix(c, vec3(5.0,2.2,0.5), smoothstep(0.55,0.9,T));
        vCol = c;
        vec4 mv = modelViewMatrix*vec4(pos,1.0);
        float dist = max(-mv.z, 0.5);
        float ps = (0.18 + 0.35*aEmb.w)*uPx/dist;
        vA = min(ps/1.4, 1.0) * smoothstep(2.0, 10.0, dist);
        gl_PointSize = clamp(ps, 1.4, max(uPx*0.006, 1.4));   // de cerca no crecen hasta manchas
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vCol; varying float vA;
      void main(){
        vec2 c = gl_PointCoord-0.5; float r2 = dot(c,c)*4.0; if(r2>1.0) discard;
        gl_FragColor = vec4(vCol*exp(-r2*3.0)*vA*0.55, 1.0);
      }`,
  });
  const embers = new THREE.Points(embGeo, embMat);
  embers.frustumCulled = false;
  embers.renderOrder = 5;
  ringGroup.add(embers);

  // ================= API =================
  const tmp = new THREE.Vector2();
  const info = {
    nombre: 'Brasa Menor',
    tipo: 'Mundo volcánico de lava',
    descripcion: 'Una corteza de basalto negro se resquebraja en placas que flotan sobre un océano de roca fundida, y por cada grieta asoma el fuego del interior. En su cara nocturna, el planeta entero se convierte en una telaraña incandescente bajo un cielo de ceniza ámbar y carmesí. Un anillo de eyecta todavía tibia lo rodea: los restos de erupciones que escaparon a su gravedad.',
    datos: [
      ['Temperatura superficial', '1.180 °C en las grietas · 420 °C en las placas'],
      ['Gravedad', '0,83 g'],
      ['Periodo orbital', '61 horas'],
      ['Volcanes activos', 'más de 2.400 catalogados'],
      ['Atmósfera', 'dióxido de azufre, ceniza y vapor de sodio'],
      ['Anillo', 'eyecta volcánica, radio 93–141 mil km'],
    ],
    estrella: { nombre: 'Rescoldo', color: 0xff8a4a },
  };

  return {
    object,
    radius: R,
    viewDistance: 340,
    info,
    update(dt, t, ctx) {
      spin.rotation.y = t * 0.012;
      uTime.value = t;
      for (let i = 0; i < NV; i++) {
        const p = volcParams[i];
        const s = 0.5 + 0.5 * Math.sin(t * p.w + p.ph);
        volcUniform[i].w = Math.min(1, p.base + (1 - p.base) * s * s);
      }
      if (ctx && ctx.camera && ctx.renderer) {
        ctx.renderer.getDrawingBufferSize(tmp);
        const fov = (ctx.camera.fov || 50) * Math.PI / 180;
        uPx.value = tmp.y / (2 * Math.tan(fov / 2));
      }
    },
  };
}
