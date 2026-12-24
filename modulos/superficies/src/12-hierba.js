
/* ---------------------------------------------------------------------
   Hierba: matas instanciadas que envuelven a la cámara (dos anillos, uno
   denso cerca y otro ralo lejos). La altura, el bioma y el color salen
   del mapa local, así que nace pegada al suelo y con su mismo tono.
   Según el planeta son briznas, hifas luminosas, púas de cristal…
   --------------------------------------------------------------------- */
function crearHierba(P, U, Q, uPerfil, mapa, campo) {
  const grupo = new THREE.Group(); grupo.name = 'sp-hierba';
  const F = P.flora.tipos, rng = makeRng(P.seed, 'hierba');
  const tiene = F.some((t) => /hierba|pradera|flores|arbol|bosque|helecho|arbusto|conif|setas|hongos|manglar|junco|palmer|bulbo|cristal/.test(t));
  if (!Q.hierba || !tiene || P.flora.densidad < 0.12 || ['tablero', 'ciudad', 'pixel', 'papel', 'maquina'].includes(P.estilo)) return null;
  const cris = P.arq === 'cristal' || (F.includes('cristales') && !F.some((t) => /hierba|pradera|arbol|bosque/.test(t)));
  const hifa = P.arq === 'hongos' || (/setas|hongos/.test(F.join(' ')) && !F.some((t) => /hierba|pradera/.test(t)));
  const seco = P.arq === 'desierto' || P.arq === 'tundra';
  const alto = cris ? rng.range(0.14, 0.26) : hifa ? rng.range(0.14, 0.3) : seco ? rng.range(0.18, 0.32) : rng.range(0.26, 0.62), ancho = cris ? 0.016 : hifa ? 0.008 : rng.range(0.010, 0.020);
  const forma = new THREE.Vector4(alto, ancho, cris ? 0.05 : hifa ? 0.25 : rng.range(0.35, 0.9), cris ? 0 : hifa ? 0.5 : 1);
  const punta = cris ? hsl(colorHSL(P.pal.tierra[2]).h, 0.6, 0.6) : hifa ? P.florCol.luz.clone() : P.florCol.hoja[1].clone().lerp(P.florCol.hoja[2], 0.35);
  const umbral = seco ? [0.42, 0.66] : P.arq === 'pantano' ? [0.2, 0.45] : [0.34, 0.52];
  const uC = { uTierraK: { value: 1 } };
  for (const k of ['uSea', 'uLiqTipo', 'uC0', 'uC1', 'uC2', 'uC3', 'uHMin', 'uHMax', 'uVeg', 'uSnow']) uC[k] = uPerfil[k];
  const mats = [], mallas = [];
  function anillo(S, n, hojas, seg, kAlto, kAncho, r0, r1) {
    const g = new THREE.InstancedBufferGeometry(); const pos = [], dat = [], idx = []; const r = makeRng(P.seed, 'mata' + S);
    for (let h = 0; h < hojas; h++) {
      const a = r() * TAU, d = Math.sqrt(r()) * 0.13 * (S > 60 ? 2.6 : 1), l = 0.6 + r() * 0.55, az = r() * TAU, b = pos.length / 3;
      for (let k = 0; k <= seg; k++) { const t = k / seg; if (k === seg) { pos.push(Math.cos(a) * d, t, Math.sin(a) * d); dat.push(0, l, az, r()); } else for (const s of [-1, 1]) { pos.push(Math.cos(a) * d, t, Math.sin(a) * d); dat.push(s * (1 - t * 0.72), l, az, 0); } }
      for (let k = 0; k < seg; k++) { const q = b + k * 2; if (k === seg - 1) idx.push(q, q + 1, q + 2); else idx.push(q, q + 1, q + 3, q, q + 3, q + 2); }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('aHoja', new THREE.Float32BufferAttribute(dat, 4)); g.setIndex(idx);
    const of = new Float32Array(n * 4), lado = Math.ceil(Math.sqrt(n)); for (let k = 0; k < n; k++) { of[k * 4] = ((k % lado) + r()) / lado * S; of[k * 4 + 1] = (Math.floor(k / lado) + r()) / lado * S; of[k * 4 + 2] = r(); of[k * 4 + 3] = r(); }
    g.setAttribute('aMata', new THREE.InstancedBufferAttribute(of, 4)); g.instanceCount = n;
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: cris ? 0.25 : 0.75, metalness: 0, side: THREE.DoubleSide });
    parchear(mat, U, 'hierba', { uniforms: { ...uC, ...mapa.uniforms, uForma: { value: forma }, uAnillo: { value: new THREE.Vector4(S, r0, r1, 1) }, uKh: { value: new THREE.Vector2(kAlto, kAncho) }, uPunta: { value: punta }, uUmb: { value: new THREE.Vector2(...umbral) }, uBrillo: { value: (hifa ? 0.9 : cris ? 0.45 : P.biolum * 0.22) }, uLuzH: { value: P.florCol.luz }, uPadR: { value: campo.pad.cubierta + 3.5 } },
      vertPars: GLSL_MAPA + GLSL_TIERRA + 'attribute vec4 aMata;attribute vec4 aHoja;\nuniform vec4 uForma;uniform vec4 uAnillo;uniform vec2 uKh;uniform vec2 uUmb;uniform vec2 uWind;uniform float uWindK;uniform vec3 uPie;uniform float uPadR;uniform float uSnow;\nvarying vec3 vHC;varying vec3 vHN;varying vec2 vHT;\n',
      vertBegin: 'vec3 transformed=position;',
      mundo: /* glsl */`
        vec2 c0=aMata.xy; float S=uAnillo.x;
        vec2 bp=c0+floor((cameraPosition.xz-c0)/S+0.5)*S;
        vec4 mp=spMapa(bp); vec4 mx=spMapa(bp+vec2(0.6,0.0)),mz=spMapa(bp+vec2(0.0,0.6));
        vec2 gr=vec2(mx.x-mp.x,mz.x-mp.x)/0.6; float pend=length(gr);
        float dC=distance(bp,cameraPosition.xz);
        float vive=smoothstep(uUmb.x,uUmb.y,mp.y+(aMata.z-0.5)*0.22)*smoothstep(0.85,0.55,pend)*smoothstep(uPadR,uPadR+5.0,length(bp)+aMata.w*4.0);
        vive*=uLiqTipo==0?1.0:smoothstep(uSea+0.55,uSea+1.7,mp.x);
        vive*=1.0-smoothstep(uSnow-10.0,uSnow+4.0,mp.x);
        vive*=step(-0.5,mp.w)*spMapaBorde(bp);
        vive*=smoothstep(uAnillo.z,uAnillo.z*0.72,dC+aMata.w*uAnillo.z*0.12)*smoothstep(uAnillo.y*0.72,uAnillo.y,dC+0.001+step(uAnillo.y,0.0));
        float zona=0.60+0.75*mp.z; float al=uForma.x*uKh.x*aHoja.y*(0.62+0.65*aMata.w)*zona*vive;
        if(vive<0.04||mp.x<-9000.0)al=0.0;
        float t=position.y; float giro=aMata.z*6.2831+aHoja.z; vec2 dr=vec2(cos(giro),sin(giro)); vec2 la=vec2(-dr.y,dr.x);
        vec3 pp=vec3(bp.x+position.x*uKh.y,mp.x,bp.y+position.z*uKh.y);
        pp.y=mp.x+gr.x*(pp.x-bp.x)+gr.y*(pp.z-bp.y)-0.03;
        float rafa=texture2D(uMapa,vec2(0.0)).x*0.0+sin(uT*1.5+dot(bp,uWind)*0.33+aMata.z*1.2)*0.5+0.5; rafa=rafa*rafa;
        float caer=uForma.z*(0.35+0.65*aMata.w)*t*t;
        vec2 dob=dr*caer+uWind*uForma.w*uWindK*(0.35+1.25*rafa+0.15*sin(uT*5.0+aMata.z*40.0))*t*t;
        vec2 vp=pp.xz-uPie.xz; float dp=length(vp); float pis=smoothstep(1.15,0.15,dp)*smoothstep(1.2,0.3,abs(uPie.y-mp.x)); dob+=normalize(vp+1e-3)*pis*1.6*t; 
        float arr=sqrt(max(1.0-min(dot(dob,dob)*0.55,0.9),0.08));
        pp.xz+=dob*al; pp.y+=al*t*arr*(1.0-pis*0.55);
        float an=uForma.y*uKh.y*(1.0+dC*0.045)*step(0.001,al);
        pp.xz+=la*aHoja.x*an;
        spW=vec4(pp,1.0);
        vec4 bio=vec4(mp.y,mp.z,max(mp.w,0.0),0.0);
        vHC=spTierra(mp.x,bio,0.0); vHT=vec2(t,aMata.z); vHN=normalize(vec3(-gr.x+dr.x*0.35-dob.x*0.2,1.0,-gr.y+dr.y*0.35-dob.y*0.2));`,
      fragPars: 'varying vec3 vHC;varying vec3 vHN;varying vec2 vHT;uniform vec3 uPunta;uniform float uBrillo;uniform vec3 uLuzH;\n',
      color: 'diffuseColor.rgb=mix(vHC*0.50,mix(vHC*1.25,uPunta*(0.75+0.6*vHT.y),0.62),smoothstep(0.0,0.85,vHT.x))*(0.85+0.3*fract(vHT.y*17.0));',
      normal: 'normal=normalize((viewMatrix*vec4(vHN,0.0)).xyz);',
      emis: 'totalEmissiveRadiance+=uLuzH*uBrillo*smoothstep(0.55,1.0,vHT.x)*(0.08+uNight)*(0.4+0.6*fract(vHT.y*7.0));',
      luz: `
        #if NUM_DIR_LIGHTS > 0
        reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*RECIPROCAL_PI*pow(max(dot(-geometryViewDir,directLight.direction),0.0),3.0)*1.1*vHT.x*spSombraNube(vSpWorld);
        #endif` });
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; m.matrixAutoUpdate = false; grupo.add(m); mats.push(mat); mallas.push(m);
  }
  const k = Q.hierba, R = Q.radioHierba;
  anillo(34, Math.round(23000 * k), 5, 4, 1, 1, 0, 17);
  anillo(R * 2, Math.round(26000 * k), 4, 2, 1.12, 2.1, 15, R);
  return { grupo, dispose() { for (const m of mallas) m.geometry.dispose(); for (const m of mats) m.dispose(); }, alto };
}
