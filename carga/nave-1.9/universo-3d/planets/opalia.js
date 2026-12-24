// OPALIA — mundo geoda cristalino. Módulo de planeta (Three.js r160), todo procedural.
export default function create(THREE, { sunDir }) {
  const R = 60;
  const BELT_IN = 92, BELT_OUT = 148;
  const ATM_R = R * 1.06;
  const SUN = sunDir.clone().normalize();

  // ---------- deterministic RNG ----------
  let seed = 1337;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const gauss = () => { let u = 0, v = 0; while (u === 0) u = rnd(); while (v === 0) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2831853 * v); };

  // ---------- shared GLSL ----------
  // thin-film interference (opal / soap film), d in nm. 205–420 nm runs through the vivid
  // 2nd-order Newton colours: violet → teal → gold → magenta → violet.
  const FILM = /* glsl */`
  vec3 thinFilm(float d, float cosV){
    float n=1.42; float sinT2=(1.-cosV*cosV)/(n*n); float cosT=sqrt(max(1.-sinT2,0.));
    vec3 ph=12.566370*n*d*cosT/vec3(650.,532.,450.);
    vec3 c=0.5-0.5*cos(ph);
    return c*c*(3.-2.*c);
  }`;
  // Direct3D (Chrome en Windows) copia el cuerpo de una función en cada sitio donde se llama, y el ruido y las celdas son largos: aquí cada sombreador los llama
  // una sola vez, dentro de un bucle que recorre todos los puntos que necesita. Los bucles empiezan en uCero, un uniforme que siempre vale 0, para que no los despliegue.
  const NOISE = /* glsl */`
  uniform int uCero;
  vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
  vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
  vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}
  vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
  float snoise(vec3 v){
    const vec2 C=vec2(1./6.,1./3.); const vec4 D=vec4(0.,.5,1.,2.);
    vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
    vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
    vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
    i=mod289(i);
    vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
    float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
    vec4 j=p-49.*floor(p*ns.z*ns.z);
    vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.*x_);
    vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.-abs(x)-abs(y);
    vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
    vec4 s0=floor(b0)*2.+1.; vec4 s1=floor(b1)*2.+1.; vec4 sh=-step(h,vec4(0.));
    vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
    vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
    vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
    p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
    vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.); m=m*m;
    return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
  }
  vec3 hash33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
  float hash13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
  // cellular: returns (F1,F2), nearest cell id and second-nearest cell id
  vec2 voronoi(vec3 x, out vec3 id, out vec3 id2){
    vec3 p=floor(x), f=fract(x); float d1=8., d2=8.; id=p; id2=p;
    for(int k=uCero;k<27;k++){
      vec3 b=vec3(float(k%3),float(k/3%3),float(k/9))-1.;
      vec3 r=b+hash33(p+b)*0.85+0.075-f; float d=dot(r,r);
      if(d<d1){ d2=d1; id2=id; d1=d; id=p+b; } else if(d<d2){ d2=d; id2=p+b; }
    }
    return vec2(sqrt(d1), sqrt(d2));
  }
  ${FILM}
  // radial density of the debris belt (shared by belt dust, shadow on planet)
  float beltDensity(float r){
    float x=(r-${BELT_IN.toFixed(1)})/${(BELT_OUT - BELT_IN).toFixed(1)};
    if(x<0.||x>1.) return 0.;
    float d=smoothstep(0.,0.12,x)*smoothstep(1.,0.7,x);
    d*=0.62+0.38*sin(x*38.+sin(x*11.)*2.);
    float g1=(x-0.43)*30.; d*=1.-0.85*exp(-g1*g1);   // Cassini-like gap
    float g2=(x-0.78)*45.; d*=1.-0.6*exp(-g2*g2);
    return clamp(d,0.,1.);
  }
  `;

  const root = new THREE.Group();
  const planetPivot = new THREE.Group();   // spins (planet + spires)
  root.add(planetPivot);

  // ---------- spire cluster centres (object space unit dirs) ----------
  const clusterDirs = [];
  for (let i = 0; i < 8; i++) {
    const v = new THREE.Vector3(gauss(), gauss() * 0.7, gauss()).normalize();
    clusterDirs.push(v);
  }
  // make sure one cluster sits near the initial day side & limb for nice framing
  clusterDirs[0].set(0.55, 0.45, 0.7).normalize();
  clusterDirs[1].set(0.95, -0.15, 0.2).normalize();
  clusterDirs[2].set(-0.2, 0.6, 0.78).normalize();

  // ---------- belt orientation ----------
  const beltGroup = new THREE.Group();
  beltGroup.rotation.set(0.34, 0, 0.16);
  root.add(beltGroup);
  beltGroup.updateMatrix();
  const beltN = new THREE.Vector3(0, 1, 0).applyQuaternion(beltGroup.quaternion).normalize();

  const uTime = { value: 0 };
  const uSun = { value: SUN };
  const uRot = { value: new THREE.Matrix3() };

  // =====================================================================
  // PLANET SURFACE
  // =====================================================================
  const planetMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime, uSun, uRot,
      uBeltN: { value: beltN },
      uClusters: { value: clusterDirs },
    },
    vertexShader: /* glsl */`
      varying vec3 vObj; varying vec3 vWorld; varying vec3 vN; varying vec3 vCenter;
      void main(){
        vObj = position;
        vec4 w = modelMatrix*vec4(position,1.);
        vWorld = w.xyz;
        vN = normalize(mat3(modelMatrix)*normal);
        vCenter = (modelMatrix*vec4(0.,0.,0.,1.)).xyz;
        gl_Position = projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform vec3 uSun; uniform mat3 uRot; uniform vec3 uBeltN; uniform vec3 uClusters[8];
      varying vec3 vObj; varying vec3 vWorld; varying vec3 vN; varying vec3 vCenter;
      ${NOISE}
      float ggx(float NdH, float a){ float a2=a*a; float d=NdH*NdH*(a2-1.)+1.; return a2/(3.14159265*d*d); }
      // anti-aliased line of half-width w around x=0; dims instead of aliasing when sub-pixel
      float aaLine(float x, float w, float fx){
        float ww = max(w, fx*0.75);
        return (1.-smoothstep(ww-fx*0.75, ww+fx*0.75, x))*(w/ww);
      }
      void main(){
        vec3 p = normalize(vObj);
        vec3 Ng = normalize(vN);
        vec3 V = normalize(cameraPosition - vWorld);
        vec3 L = uSun;

        // pixel footprint on the unit sphere → detail that would be sub-pixel fades out
        // (otherwise it aliases into a milky haze at distance)
        float fw = max(length(fwidth(p)), 1e-6);
        float vis1 = smoothstep(1.5, 5., 0.095/fw);   // facets (10.5 / unit)
        float vis2 = smoothstep(1.5, 5., 0.029/fw);   // micro facets (34 / unit)
        float visG = smoothstep(1.0, 3., 0.011/fw);   // grain (90 / unit)

        float subFade = smoothstep(0.4, 1.2, 0.0021/fw) * vis1;   // fine veins between facets

        // ---- every noise and cell of the surface ----
        // 0-8 domain warp (3 components, 3 octaves) · 9-13 regions (5) · 14-16 cells (rifts, facets, micro facets) · 17-19 grain (3)
        // 20 energy flow · 21 vein width · 22 dormant rifts · 23 fine veins
        vec3 q = p*1.9, w = vec3(0.), pw = p, x = q, id0 = vec3(0.), id0b = vec3(0.), id1 = vec3(0.), id2 = vec3(0.);
        vec2 v0 = vec2(0.), v1 = vec2(0.); vec4 nA = vec4(0.); float region = 0., grain = 0., am = 0.5;
        for(int i=uCero;i<24;i++){
          if(i==16 && vis2<=0. || i>16 && i<20 && visG<=0. || i==23 && subFade<=0.) continue;
          if(i>13 && i<17){
            vec3 ida, idb; vec2 v = voronoi(i==14 ? pw*3.1 : i==15 ? pw*10.5 + w*0.8 : p*34.0 + w*0.3, ida, idb);
            if(i==14){ v0 = v; id0 = ida; id0b = idb; } else if(i==15){ v1 = v; id1 = ida; } else id2 = ida;
            continue;
          }
          if(i<9){ if(i%3==0){ x = q + (i==0 ? 1.7 : i==3 ? 9.2 : 4.4); am = 0.5; } }
          else if(i==9){ pw = p + 0.16*w; x = p*1.5 + w*0.7 + 3.3; am = 0.5; }
          else if(i==17){ x = p*90.; am = 0.5; }
          else if(i==20) x = p*4.0 + vec3(0., uTime*0.03, 0.);
          else if(i==21) x = p*9.+5.;
          else if(i==22) x = (id0 + id0b)*0.35 + 2.;
          else if(i==23) x = pw*6. + 11.;
          float n = snoise(x);
          if(i<9) w += am*n*vec3(i<3, i>2&&i<6, i>5); else if(i<14) region += am*n; else if(i<20) grain += am*n; else nA += n*vec4(i==20, i==21, i==22, i==23);
          x = x*2.03 + vec3(1.7,9.2,3.1); am *= 0.5;
        }

        // ---- regions ----
        float cryst = smoothstep(0.03, 0.24, region);
        float spireNear = 0.;
        for(int i=0;i<8;i++){ spireNear = max(spireNear, smoothstep(0.42, 0.02, distance(p, uClusters[i]))); }
        cryst = max(cryst, spireNear);

        // ---- cellular layers ----
        float rift = v0.y - v0.x;
        float e1 = v1.y - v1.x;
        float h1 = hash13(id1), h2 = vis2 > 0. ? hash13(id2+7.1) : 0.5;
        float hE = hash13(id0 + id0b + 0.37);   // symmetric: both walls of a crack agree
        float fRift = fwidth(rift), fE1 = fwidth(e1);

        // ---- faceted normal (flat per cell) + conchoidal undulation on obsidian ----
        vec3 r1 = hash33(id1*1.31+2.)*2.-1.;
        vec3 r2 = hash33(id2*0.77+5.)*2.-1.;
        float tilt1 = mix(0.08, 0.5, cryst);
        float tilt2 = mix(0.04, 0.15, cryst);
        vec3 pert = uRot*(r1*(tilt1*vis1) + r2*(tilt2*vis2) + w*(0.25*(1.-cryst)));
        vec3 N = normalize(Ng + pert - Ng*dot(pert,Ng));
        if(dot(N,Ng) < 0.3) N = normalize(N + Ng*0.7);
        // unresolved facets turn into roughness (specular anti-aliasing)
        float rough = mix(0.16, 0.05, cryst);
        rough = sqrt(rough*rough + (1.-vis1)*tilt1*tilt1*0.45 + (1.-vis2)*tilt2*tilt2*0.45);
        float groove = 1. - smoothstep(0.0, 0.09 + fRift, rift);

        // ---- albedo: near-black glassy obsidian, deep saturated amethyst ----
        grain = mix(0.5, grain*0.5+0.5, visG);
        vec3 obsidian = mix(vec3(0.0050,0.0042,0.0095), vec3(0.015,0.010,0.024), grain);
        vec3 amethyst = mix(vec3(0.010,0.002,0.030), vec3(0.034,0.005,0.075), h1);
        amethyst = mix(amethyst, vec3(0.016,0.012,0.052), smoothstep(0.75,1.,h2)*0.6);
        float facetEdge = (1. - smoothstep(0.0, 0.05 + fE1, e1)) * vis1;
        float cm = cryst*(0.55+0.45*h1);
        vec3 alb = mix(obsidian, amethyst, cm);
        alb *= 1. - 0.5*facetEdge*cryst;
        alb *= 1. - 0.6*groove;

        // ---- lighting ----
        float geo = dot(Ng, L);
        float term = smoothstep(-0.08, 0.22, geo);
        float termS = smoothstep(-0.16, 0.12, geo);   // tilted facets keep catching light past the terminator
        float NdL = max(dot(N, L), 0.);
        float diff = mix(NdL, max(geo,0.), 0.3) * term;

        // belt shadow on surface
        float bShadow = 0.;
        float den = dot(L, uBeltN);
        if(abs(den) > 1e-3){
          float tt = dot(vCenter - vWorld, uBeltN)/den;
          if(tt > 0.){
            vec3 hp = vWorld + L*tt;
            float rr = length(hp - vCenter);
            bShadow = beltDensity(rr)*0.55;
          }
        }
        vec3 sunCol = vec3(0.82,0.9,1.12)*2.6*(1.-bShadow);

        vec3 H = normalize(L+V);
        float NdV = clamp(dot(N,V),0.,1.);
        float NdH = clamp(dot(N,H),0.,1.);
        float VdH = clamp(dot(V,H),0.,1.);
        float Fs = pow(1.-VdH, 5.);
        float Fv = pow(1.-NdV, 5.);

        // film thickness per facet; hue also slides with the facet's orientation (play-of-colour)
        float cosI = clamp(0.5*(NdL+NdV), 0., 1.);
        vec3 film = thinFilm(205. + 215.*fract(h1*3.7 + h2*0.35) + 25.*w.x, cosI);
        // rainbow-obsidian sheen bands in the glassy plains
        vec3 band = thinFilm(230. + 170.*(0.5+0.5*sin(dot(pw, vec3(7.,3.,5.))*2.2 + w.y*5.)), VdH);

        vec3 col = alb * sunCol * diff;
        // opal play-of-colour: saturated flash only on facets turned towards the half-vector
        // opal play-of-colour: every facet holds a silica-sphere lattice with its own orientation;
        // it flashes a saturated Bragg colour only while that lattice normal bisects sun and eye
        vec3 lat = Ng*0.55 + uRot*(hash33(id1*2.17 + id2*0.31 + 9.)*2.-1.);
        lat *= inversesqrt(max(dot(lat,lat), 1e-6));   // never NaN
        float LdH = clamp(dot(lat, H), 0., 1.);
        vec3 bragg = thinFilm(205. + 215.*fract(h1*5.3 + h2*0.6) + 25.*w.z, clamp(dot(lat, L), 0., 1.));
        float flash = pow(LdH, mix(18., 44., h2)) * cm * (0.5 + 0.5*vis1) * smoothstep(0., 0.25, NdV);
        col += sunCol * bragg * flash * 0.5 * termS;
        // glassy GGX reflection: broad obsidian sheen + sharp crystal glints (Kelemen visibility)
        vec3 F0 = mix(vec3(0.04)*mix(vec3(1.), band*1.8, 0.45), film*0.22 + 0.02, cryst);
        vec3 F = F0 + (1.-F0)*Fs;
        vec3 specC = sunCol * F * (ggx(NdH, rough) * NdL / (4.*max(VdH*VdH, 0.05))) * termS;
        col += specC / (1. + max(specC.r, max(specC.g, specC.b))*0.25);   // soft cap ≈4: glints bloom, no veil
        // reflected sky: black space, faint lavender towards the lit side
        vec3 env = mix(vec3(0.003,0.002,0.008), vec3(0.014,0.010,0.032), smoothstep(-0.3,0.6,geo));
        col += env * (F0 + (1.-F0)*Fv) * mix(vec3(1.), film*1.6, cryst*0.5) * 2.;

        // ---- energy veins ----
        float flowN = nA.x;
        vec3 edgeDir = hash33(id0 + id0b + 1.3) - 0.5;
        edgeDir *= inversesqrt(max(dot(edgeDir,edgeDir), 1e-6));
        float pulse = 0.55 + 0.45*sin(dot(p, edgeDir)*26. - uTime*1.1 + hE*6.283);
        pulse *= 0.75 + 0.25*sin(uTime*0.45 + hE*12.);
        vec3 violet = vec3(0.62,0.16,1.0), cyan = vec3(0.10,0.85,1.0);
        vec3 vcol = mix(violet, cyan, smoothstep(-0.4,0.6,flowN + (hE-0.5)));
        float veinW = 0.030*(0.7+0.6*nA.y);
        float vein = aaLine(rift, veinW, fRift);
        float core = aaLine(rift, veinW*0.3, fRift);
        float halo = 1. - smoothstep(0.0, 0.16, rift);
        float riftOn = smoothstep(-0.35, 0.1, nA.z);  // some rifts dormant
        vec3 emis = vcol * (vein*0.9 + core*3.4) * pulse * riftOn;
        emis += vcol * halo*halo * 0.07 * riftOn * (0.6+0.4*pulse);
        // fine veins between facets, only once they are resolvable
        if(subFade > 0.){
          float subOn = smoothstep(0.35, 0.75, nA.w) * (0.4 + 0.6*cryst);
          float sub = aaLine(e1, 0.022, fE1) * subOn;
          float subPulse = 0.5+0.5*sin(uTime*0.8 + h1*30. + dot(p,vec3(13.,7.,-9.)));
          emis += mix(vcol, vec3(0.7,0.5,1.0), 0.4) * sub * (0.35 + 0.9*subPulse) * subFade;
        }
        // glow pooled around spire clusters
        emis += vec3(0.30,0.15,0.85) * pow(spireNear, 3.) * 0.07 * (0.8+0.2*sin(uTime*0.6));
        emis *= mix(1., 0.8, term);
        col += emis;

        // faint belt-shine on the night side (keeps facets barely readable, not grey)
        col += alb * vec3(0.5,0.4,1.0) * 0.3 * (1.-term);

        col = max(col, vec3(0.));
        if(any(isnan(col))) col = vec3(0.);
        gl_FragColor = vec4(min(col, vec3(16.)), 1.);
      }`,
  });
  planetMat.extensions = { derivatives: true };
  const planet = new THREE.Mesh(new THREE.SphereGeometry(R, 256, 128), planetMat);
  planetPivot.add(planet);

  // =====================================================================
  // CRYSTAL SPIRES (instanced hexagonal prisms)
  // =====================================================================
  const lathePts = [
    new THREE.Vector2(0, -0.6), new THREE.Vector2(1, -0.6), new THREE.Vector2(1, 1.0),
    new THREE.Vector2(0.55, 1.22), new THREE.Vector2(0, 1.38),
  ];
  let spireGeo = new THREE.LatheGeometry(lathePts, 6);
  spireGeo = spireGeo.toNonIndexed();
  spireGeo.computeVertexNormals();

  const spireList = [];
  const up = new THREE.Vector3(0, 1, 0);
  function addSpire(dir, h, wRatio, tiltAxisHint, tiltAng) {
    const n = dir.clone().normalize();
    let t = tiltAxisHint.clone().sub(n.clone().multiplyScalar(tiltAxisHint.dot(n)));
    if (t.lengthSq() < 1e-6) t = new THREE.Vector3(1, 0, 0).cross(n);
    if (t.lengthSq() < 1e-6) t = new THREE.Vector3(0, 0, 1).cross(n);
    t.normalize();
    const axis = n.clone().multiplyScalar(Math.cos(tiltAng)).add(t.multiplyScalar(Math.sin(tiltAng))).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(up, axis);
    const twist = new THREE.Quaternion().setFromAxisAngle(up, rnd() * Math.PI);
    q.multiply(twist);
    const w = h * wRatio;
    const pos = n.clone().multiplyScalar(R - 0.15);
    spireList.push({ m: new THREE.Matrix4().compose(pos, q, new THREE.Vector3(w, h, w)), seed: rnd() });
  }
  function randTangentOffset(n, ang) {
    const a = new THREE.Vector3(gauss(), gauss(), gauss());
    a.sub(n.clone().multiplyScalar(a.dot(n))).normalize();
    return n.clone().multiplyScalar(Math.cos(ang)).add(a.multiplyScalar(Math.sin(ang))).normalize();
  }
  clusterDirs.forEach((c, ci) => {
    const big = ci < 3 ? 1.25 : 1.0;
    const nBig = 6 + Math.floor(rnd() * 6);
    for (let i = 0; i < nBig; i++) {
      const d = randTangentOffset(c, Math.abs(gauss()) * 0.035);
      const out = d.clone().sub(c);
      const h = (i === 0 ? 11 + rnd() * 4 : 3.5 + rnd() * 7.5) * big;
      addSpire(d, h, 0.13 + rnd() * 0.07, out.lengthSq() > 1e-8 ? out : new THREE.Vector3(gauss(), gauss(), gauss()),
        i === 0 ? rnd() * 0.12 : 0.15 + rnd() * 0.55);
    }
    const nSmall = 40 + Math.floor(rnd() * 30);
    for (let i = 0; i < nSmall; i++) {
      const d = randTangentOffset(c, Math.abs(gauss()) * 0.13);
      const out = d.clone().sub(c);
      addSpire(d, 0.5 + Math.pow(rnd(), 2) * 3.2, 0.16 + rnd() * 0.1,
        out.lengthSq() > 1e-8 ? out : new THREE.Vector3(1, 0, 0), 0.1 + rnd() * 0.7);
    }
  });
  // scattered lone crystals
  for (let i = 0; i < 260; i++) {
    const d = new THREE.Vector3(gauss(), gauss(), gauss()).normalize();
    addSpire(d, 0.35 + Math.pow(rnd(), 3) * 2.2, 0.18 + rnd() * 0.1, new THREE.Vector3(gauss(), gauss(), gauss()), rnd() * 0.8);
  }

  const spireMat = new THREE.ShaderMaterial({
    uniforms: { uTime, uSun },
    vertexShader: /* glsl */`
      attribute float aSeed;
      varying vec3 vWorld; varying vec3 vN; varying vec3 vLocal; varying float vSeed; varying vec3 vAxis; varying vec3 vCenter;
      void main(){
        vLocal = position; vSeed = aSeed;
        mat3 im = mat3(instanceMatrix);
        vec3 s2 = vec3(dot(im[0],im[0]), dot(im[1],im[1]), dot(im[2],im[2]));
        vec3 n = im*(normal/s2);
        vec4 w = modelMatrix*instanceMatrix*vec4(position,1.);
        vWorld = w.xyz;
        vN = normalize(mat3(modelMatrix)*n);
        vAxis = normalize(mat3(modelMatrix)*im[1]);
        vCenter = (modelMatrix*vec4(0.,0.,0.,1.)).xyz;
        gl_Position = projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform vec3 uSun;
      varying vec3 vWorld; varying vec3 vN; varying vec3 vLocal; varying float vSeed; varying vec3 vAxis; varying vec3 vCenter;
      ${FILM}
      float interior(vec3 r, float sunlit, vec3 side){
        float trans = pow(max(dot(r, uSun)*0.5+0.5, 0.), 6.)*1.6*sunlit;
        float bands = 0.5+0.5*sin(dot(r, vAxis)*14. + vSeed*40.);
        float bands2 = 0.5+0.5*sin(dot(r, side)*9. + vSeed*17.);
        return trans + 0.25*bands*bands2 + 0.04;
      }
      void main(){
        vec3 N = normalize(vN);
        vec3 V = normalize(cameraPosition - vWorld);
        if(dot(N,V) < 0.) N = -N;
        vec3 L = uSun;
        vec3 up = normalize(vWorld - vCenter);
        float sunlit = smoothstep(-0.12, 0.2, dot(up, L));
        float NdV = clamp(dot(N,V), 0., 1.);
        float NdL = max(dot(N,L), 0.);
        float F = 0.04 + 0.96*pow(1.-NdV, 5.);
        float y = vLocal.y;
        // fake refraction with dispersion
        vec3 side = normalize(cross(vAxis, vec3(0.3,0.9,0.1)) + vec3(1e-4));
        vec3 rR = refract(-V, N, 1./1.47);
        vec3 rG = refract(-V, N, 1./1.50);
        vec3 rB = refract(-V, N, 1./1.54);
        vec3 inside = vec3(interior(rR,sunlit,side), interior(rG,sunlit,side), interior(rB,sunlit,side));
        float hN = clamp(y/1.38, 0., 1.);
        vec3 tint = mix(vec3(0.20,0.02,0.64), vec3(0.12,0.66,1.0), smoothstep(0.25, 1.0, hN));
        tint = mix(tint, vec3(0.80,0.28,1.0), 0.3*fract(vSeed*7.3));
        vec3 sunCol = vec3(0.82,0.9,1.12)*2.6;
        vec3 col = tint * inside * sunCol * (0.06 + 0.11*NdL);
        // internal energy: slow pulse rising towards the tip
        float rise = fract(hN*0.8 - uTime*0.12 + vSeed);
        float energy = pow(1.-abs(rise-0.5)*2., 6.);
        vec3 eCol = mix(vec3(0.55,0.18,1.0), vec3(0.15,0.9,1.0), hN);
        col += eCol * (0.04 + 0.55*energy*smoothstep(0.1,0.9,hN) + 0.8*pow(hN,8.)) * (0.6+0.4*sin(uTime*0.5+vSeed*20.));
        // base glow where it emerges from the rock
        col += vec3(0.5,0.2,1.0) * smoothstep(0.05, -0.55, y) * 0.6;
        // hex edges (prism corners sit at 30°+k·60° in atan(z,x)) & shoulder ridge
        float ang = atan(vLocal.z, vLocal.x + 1e-5);
        float e = abs(fract(ang/1.0471976 + 0.5) - 0.5)*2.;   // 0 = face centre, 1 = corner
        float edge = smoothstep(0.86, 1.0, e);
        float ridge = 1. - smoothstep(0., 0.035, abs(y-1.0));
        col += vec3(0.55,0.7,1.0) * (edge*0.12 + ridge*0.16) * (0.08 + sunlit*(0.15 + 0.8*NdL));
        // reflection: environment + sun glint with thin-film
        vec3 Rf = reflect(-V, N);
        vec3 env = mix(vec3(0.005,0.003,0.014), vec3(0.03,0.02,0.07), smoothstep(-0.2, 0.8, dot(Rf, up)));
        vec3 H = normalize(L+V);
        float NdH = max(dot(N,H),0.);
        vec3 tf = thinFilm(205. + 215.*fract(vSeed*13.1), clamp(dot(V,H),0.,1.));
        col = mix(col, env*mix(tf,vec3(1.),0.4)*2., F*0.7);
        col += sunCol * pow(NdH, 380.)*2.5 * mix(vec3(1.), tf*1.6, 0.65) * sunlit;
        col += sunCol * tf * pow(NdH, 24.) * 0.10 * sunlit;   // opal flash on the faces
        col += tf * F * 0.10 * (0.2+sunlit);
        if(any(isnan(col)) || any(isinf(col))) col = vec3(0.);
        gl_FragColor = vec4(clamp(col, 0., 4.), 1.);
      }`,
  });
  const spires = new THREE.InstancedMesh(spireGeo, spireMat, spireList.length);
  const seedArr = new Float32Array(spireList.length);
  spireList.forEach((s, i) => { spires.setMatrixAt(i, s.m); seedArr[i] = s.seed; });
  spireGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seedArr, 1));
  spires.instanceMatrix.needsUpdate = true;
  spires.frustumCulled = false;
  planetPivot.add(spires);

  // =====================================================================
  // ATMOSPHERE (thin lavender halo — hugs the limb, never veils the disk)
  // =====================================================================
  const atmoMat = new THREE.ShaderMaterial({
    uniforms: { uSun, uR: { value: R }, uRa: { value: ATM_R } },
    vertexShader: /* glsl */`
      varying vec3 vWorld; varying vec3 vCenter;
      void main(){ vec4 w = modelMatrix*vec4(position,1.); vWorld=w.xyz; vCenter=(modelMatrix*vec4(0.,0.,0.,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSun; uniform float uR; uniform float uRa;
      varying vec3 vWorld; varying vec3 vCenter;
      void main(){
        vec3 ro = cameraPosition; vec3 rd = normalize(vWorld - ro);
        vec3 oc = vCenter - ro; float tca = dot(oc, rd); float b2 = dot(oc,oc) - tca*tca;
        float Ra2 = uRa*uRa, R2 = uR*uR;
        if(b2 > Ra2) discard;
        float b = sqrt(max(b2,0.));
        float L; vec3 pos;
        if(b < uR){ L = sqrt(Ra2-b2) - sqrt(max(R2-b2,0.)); pos = ro + rd*(tca - sqrt(max(R2-b2,0.))); }
        else { L = 2.*sqrt(Ra2-b2); pos = ro + rd*tca; }
        vec3 n = normalize(pos - vCenter);
        float h = clamp((length(pos - vCenter) - uR)/(uRa - uR), 0., 1.);
        float dens = exp(-h*5.0);
        float depth = 1. - exp(-L*dens*0.03);
        if(b < uR) depth *= pow(smoothstep(uR*0.9, uR, b), 3.);
        float mu = dot(n, uSun);
        float lit = smoothstep(-0.3, 0.4, mu);
        float cosT = dot(rd, uSun);
        float rayl = 0.75*(1.+cosT*cosT);
        float g = 0.72; float mie = (1.-g*g)/pow(1.+g*g-2.*g*cosT, 1.5)*0.08;
        vec3 lav = mix(vec3(0.62,0.46,1.0), vec3(0.40,0.52,1.0), h);
        vec3 col = lav * depth * (lit*(rayl*0.6 + mie) + 0.02);
        // twilight band at terminator: warmer magenta
        col += vec3(0.8,0.3,0.9) * depth * exp(-mu*mu*25.) * 0.22;
        gl_FragColor = vec4(col*0.32, 1.);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
  });
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(ATM_R, 128, 64), atmoMat);
  root.add(atmo);

  // =====================================================================
  // DEBRIS BELT — dust sheet
  // =====================================================================
  const ringGeo = new THREE.RingGeometry(BELT_IN - 2, BELT_OUT + 4, 256, 8);
  ringGeo.rotateX(-Math.PI / 2);
  const dustMat = new THREE.ShaderMaterial({
    uniforms: { uSun, uTime },
    vertexShader: /* glsl */`
      varying vec3 vWorld; varying vec3 vLocal; varying vec3 vCenter;
      void main(){ vLocal=position; vec4 w=modelMatrix*vec4(position,1.); vWorld=w.xyz; vCenter=(modelMatrix*vec4(0.,0.,0.,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSun; uniform float uTime;
      varying vec3 vWorld; varying vec3 vLocal; varying vec3 vCenter;
      ${NOISE}
      void main(){
        float r = length(vLocal.xz);
        float d = beltDensity(r);
        if(d <= 0.001) discard;
        float ang = atan(vLocal.z, vLocal.x);
        float clump = 0., fine = 0., am = 0.5; vec3 x = vec3(r*0.18, cos(ang)*2.5, sin(ang)*2.5);
        for(int i=uCero;i<5;i++){ if(i==4) x = vec3(r*0.5,0.,0.); float n = snoise(x); if(i<4) clump += am*n; else fine = n; x = x*2.03+vec3(1.7,9.2,3.1); am *= 0.5; }
        clump = 0.55 + 0.45*clump;
        fine = 0.7 + 0.3*sin(r*3.1 + fine*3.);
        d *= clump*fine;
        // planet shadow
        vec3 oc = vCenter - vWorld; float tca = dot(oc, uSun);
        float sh = 1.;
        if(tca > 0.){ float b = sqrt(max(dot(oc,oc)-tca*tca,0.)); sh = smoothstep(${(R * 0.97).toFixed(1)}, ${(R * 1.04).toFixed(1)}, b); }
        vec3 rd = normalize(vWorld - cameraPosition);
        float cosT = dot(rd, uSun);
        float g = 0.6; float phase = 0.35 + (1.-g*g)/pow(1.+g*g-2.*g*cosT,1.5)*0.25;
        vec3 col = mix(vec3(0.50,0.38,0.85), vec3(0.70,0.78,1.0), smoothstep(0.3,1.,clump));
        col *= d * sh * phase * 0.12;
        col += vec3(0.25,0.12,0.5)*d*0.006; // faint self-glow from energised dust
        if(any(isnan(col))) col = vec3(0.);
        gl_FragColor = vec4(min(col, vec3(14.)), 1.);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true,
  });
  const dust = new THREE.Mesh(ringGeo, dustMat);
  beltGroup.add(dust);

  // =====================================================================
  // DEBRIS BELT — instanced crystal shards
  // =====================================================================
  function beltDensityJS(r) {
    const x = (r - BELT_IN) / (BELT_OUT - BELT_IN);
    if (x < 0 || x > 1) return 0;
    const ss = (a, b, v) => { const t = Math.min(Math.max((v - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
    let d = ss(0, 0.12, x) * ss(1, 0.7, x);
    d *= 0.62 + 0.38 * Math.sin(x * 38 + Math.sin(x * 11) * 2);
    d *= 1 - 0.85 * Math.exp(-Math.pow((x - 0.43) * 30, 2));
    d *= 1 - 0.6 * Math.exp(-Math.pow((x - 0.78) * 45, 2));
    return Math.max(0, Math.min(1, d));
  }
  const shardMat = new THREE.ShaderMaterial({
    uniforms: { uSun, uTime },
    vertexShader: /* glsl */`
      attribute vec4 aOrb; // x: orbital angular speed, y: spin speed, z: seed, w: glowing
      varying vec3 vWorld; varying vec3 vN; varying vec3 vCenter; varying vec4 vOrb;
      uniform float uTime;
      mat3 rotY(float a){ float c=cos(a), s=sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
      void main(){
        vOrb = aOrb;
        mat3 spin = rotY(mod(aOrb.y*uTime + aOrb.z*40., 6.2831853));
        vec3 lp = spin*position; vec3 ln = spin*normal;
        mat3 im = mat3(instanceMatrix);
        vec3 s2 = vec3(dot(im[0],im[0]), dot(im[1],im[1]), dot(im[2],im[2]));
        vec3 ip = (instanceMatrix*vec4(lp,1.)).xyz;
        vec3 inr = im*(ln/s2);
        mat3 orb = rotY(mod(aOrb.x*uTime, 6.2831853));
        vec4 w = modelMatrix*vec4(orb*ip, 1.);
        vWorld = w.xyz;
        vN = normalize(mat3(modelMatrix)*(orb*inr));
        vCenter = (modelMatrix*vec4(0.,0.,0.,1.)).xyz;
        gl_Position = projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSun; uniform float uTime;
      varying vec3 vWorld; varying vec3 vN; varying vec3 vCenter; varying vec4 vOrb;
      ${FILM}
      void main(){
        vec3 N = normalize(vN);
        vec3 V = normalize(cameraPosition - vWorld);
        if(dot(N,V) < 0.) N = -N;
        vec3 L = uSun;
        vec3 oc = vCenter - vWorld; float tca = dot(oc, L);
        float sh = 1.;
        if(tca > 0.){ float b = sqrt(max(dot(oc,oc)-tca*tca,0.)); sh = smoothstep(${(R * 0.98).toFixed(1)}, ${(R * 1.03).toFixed(1)}, b); }
        float seed = vOrb.z;
        vec3 sunCol = vec3(0.82,0.9,1.12)*2.6*sh;
        float NdL = max(dot(N,L),0.);
        float NdV = clamp(dot(N,V),0.,1.);
        vec3 H = normalize(L+V);
        float NdH = max(dot(N,H),0.);
        float F = 0.04 + 0.96*pow(1.-NdV,5.);
        vec3 alb = mix(vec3(0.035,0.014,0.075), vec3(0.10,0.06,0.18), fract(seed*5.3));
        alb = mix(alb, vec3(0.008,0.006,0.014), step(0.62, fract(seed*11.7)));   // obsidian chips
        float film = 205. + 215.*fract(seed*23.1);
        vec3 tf = thinFilm(film, clamp(dot(V,H),0.,1.));
        vec3 tfv = thinFilm(film, NdV);
        vec3 col = alb*sunCol*NdL;
        // opal flash: faces turned to the half-vector light up in saturated colour
        col += tfv*sunCol*pow(NdH, 18.)*0.22;
        // transmitted light (backlit crystal glows)
        float back = pow(max(dot(-V, L), 0.), 6.)*sh;
        col += mix(vec3(0.5,0.3,1.0), tfv, 0.5)*back*0.3;
        vec3 gl1 = sunCol*mix(vec3(1.), tf*1.6, 0.7)*pow(NdH, 140.)*2.;
        col += gl1 / (1. + max(gl1.r, max(gl1.g, gl1.b))*0.33);
        col += mix(vec3(0.02,0.014,0.05), tfv*0.1, 0.5)*F;
        // a few energised shards
        float gl = vOrb.w;
        col += mix(vec3(0.6,0.2,1.0), vec3(0.2,0.9,1.0), fract(seed*3.1)) * gl * (0.9+0.6*sin(uTime*1.3+seed*50.));
        col += vec3(0.010,0.005,0.020); // ambient
        if(any(isnan(col))) col = vec3(0.);
        gl_FragColor = vec4(min(col, vec3(4.)),1.);
      }`,
  });

  function makeShardGeo(base, jitter) {
    const g = base.index ? base.toNonIndexed() : base;
    const pos = g.attributes.position;
    // jitter shared vertices consistently
    const map = new Map();
    for (let i = 0; i < pos.count; i++) {
      const k = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
      if (!map.has(k)) map.set(k, [1 + (rnd() - 0.5) * jitter, 1 + (rnd() - 0.5) * jitter, 1 + (rnd() - 0.5) * jitter]);
      const j = map.get(k);
      pos.setXYZ(i, pos.getX(i) * j[0], pos.getY(i) * j[1], pos.getZ(i) * j[2]);
    }
    g.computeVertexNormals();
    return g;
  }
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3();
  function buildBelt(geo, count, sizeFn, thick, glowFrac) {
    const mesh = new THREE.InstancedMesh(geo, shardMat, count);
    const orb = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      let r;
      for (let k = 0; k < 30; k++) { r = BELT_IN + rnd() * (BELT_OUT - BELT_IN); if (rnd() < beltDensityJS(r)) break; }
      const a = rnd() * Math.PI * 2;
      tmpP.set(Math.cos(a) * r, gauss() * thick, Math.sin(a) * r);
      tmpE.set(rnd() * 6.283, rnd() * 6.283, rnd() * 6.283);
      tmpQ.setFromEuler(tmpE);
      const s = sizeFn();
      tmpS.set(s * (0.35 + rnd() * 0.4), s * (0.9 + rnd() * 1.1), s * (0.3 + rnd() * 0.45));
      tmpM.compose(tmpP, tmpQ, tmpS);
      mesh.setMatrixAt(i, tmpM);
      orb[i * 4] = 30 * Math.pow(r, -1.5);   // Keplerian: ≈0.023 rad/s at r=120
      orb[i * 4 + 1] = (rnd() - 0.5) * 1.2;
      orb[i * 4 + 2] = rnd();
      orb[i * 4 + 3] = rnd() < glowFrac ? 0.5 + rnd() : 0;
    }
    geo.setAttribute('aOrb', new THREE.InstancedBufferAttribute(orb, 4));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    return mesh;
  }
  const shardGeoA = makeShardGeo(new THREE.OctahedronGeometry(1, 0), 0.5);
  const shardGeoB = makeShardGeo(new THREE.TetrahedronGeometry(1, 0), 0.5);
  const chunkGeo = makeShardGeo(new THREE.IcosahedronGeometry(1, 1), 0.45);
  beltGroup.add(buildBelt(shardGeoA, 6500, () => 0.15 + Math.pow(rnd(), 3) * 1.5, 1.6, 0.012));
  beltGroup.add(buildBelt(shardGeoB, 4000, () => 0.08 + Math.pow(rnd(), 4) * 0.6, 2.4, 0.004));
  beltGroup.add(buildBelt(chunkGeo, 70, () => 1.4 + Math.pow(rnd(), 2) * 3.4, 0.8, 0.0));

  // =====================================================================
  const rotM4 = new THREE.Matrix4();
  return {
    object: root,
    radius: R,
    viewDistance: 400,
    info: {
      nombre: 'Opalia',
      tipo: 'Mundo geoda cristalino',
      descripcion: 'Una geoda del tamaño de un planeta: llanuras de obsidiana quebradas por campos de amatista y ópalo que cambian de color según desde dónde se las mire. Por sus grietas late despacio una energía violeta y cian, y agujas de cristal de kilómetros de altura atrapan la luz de su estrella azul. A su alrededor giran los fragmentos de Iris, una luna que se fue deshaciendo sin prisa hace muchísimo.',
      datos: [
        ['Gravedad', '0,84 g'],
        ['Día', '44 h 30 min'],
        ['Temperatura media', '−71 °C'],
        ['Composición', 'Sílice opalino, obsidiana y amatista'],
        ['Agujas más altas', '≈ 9 km'],
        ['Cinturón de Iris', 'unos 10.500 fragmentos cartografiados'],
      ],
      estrella: { nombre: 'Vélira', color: 0xcfdcff },
    },
    update(dt, t) {
      uTime.value = t;
      planetPivot.rotation.y += dt * 0.006;
      planetPivot.updateMatrixWorld();
      rotM4.extractRotation(planetPivot.matrixWorld);
      uRot.value.setFromMatrix4(rotM4);
    },
  };
}
