
/* ---------------------------------------------------------------------
   Líquidos: agua (olas, reflejo del cielo, destello del sol), lava
   (corteza que se agrieta y brilla), hielo (mar helado transitable) y
   líquidos exóticos. Un disco que sigue a la cámara a nivel y = 0.
   --------------------------------------------------------------------- */
const LIQ_VERT = /* glsl */`
uniform float uCurv;
varying vec3 vW;
varying vec3 vF;
void main(){
  vec4 w=modelMatrix*vec4(position,1.0);
  vF=w.xyz;
  vec2 d=w.xz-cameraPosition.xz;
  w.y-=dot(d,d)*uCurv;
  vW=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const LIQ_FRAG = /* glsl */`
uniform float uT;
uniform int uTipo;
uniform vec3 uMar0;
uniform vec3 uMar1;
uniform vec3 uLiq;
uniform vec3 uSunCol;
uniform float uDia;
uniform vec3 uAmb;
varying vec3 vW;
varying vec3 vF;
${GLSL_RUIDO}
${GLSL_ATMO}
${GLSL_LAMPARA}
float olas(vec2 p,float k){
  return sn2(p*0.045+uT*vec2(0.021,0.013))*0.5+sn2(p*0.13-uT*vec2(0.03,0.05))*0.22*k+sn2(p*0.41+uT*vec2(0.09,-0.04))*0.08*k*k+sn2(p*1.3-uT*0.14)*0.025*k*k*k;
}
void main(){
  vec2 p=vF.xz;
  vec3 V=normalize(cameraPosition-vW);
  float dist=distance(cameraPosition,vW);
  vec3 col; float alpha=1.0;
  if(uTipo==2){ // lava
    vec2 fl=vec2(uT*0.35,uT*0.22);
    float w=fbm2(p*0.012+fl*0.01,3);
    float n1=fbm2(p*0.045+vec2(w*1.6)+fl*0.02,4)*0.5+0.5;
    float n2=sn2(p*0.18-fl*0.05)*0.5+0.5;
    float corteza=smoothstep(0.42,0.62,n1)*smoothstep(0.25,0.55,n2+0.2);
    float grieta=pow(1.0-abs(sn2(p*0.09+vec2(w))),10.0);
    vec3 cal=uLiq*(3.2+1.8*sin(uT*1.3+n1*9.0))*(0.6+0.6*n2);
    vec3 cor=vec3(0.035,0.02,0.018)*(0.6+0.8*n2)*(uDia*0.8+0.2);
    col=mix(cal,cor,corteza*(1.0-grieta*0.85));
    col+=uLiq*grieta*1.5*corteza;
  } else if(uTipo==3){ // hielo
    float e=0.6;
    float h0=sn2(p*0.02)*1.0+sn2(p*0.11)*0.2;
    vec3 n=normalize(vec3(-(sn2((p+vec2(e,0.0))*0.11)-sn2((p-vec2(e,0.0))*0.11))*0.08,1.0,-(sn2((p+vec2(0.0,e))*0.11)-sn2((p-vec2(0.0,e))*0.11))*0.08));
    float cr=pow(1.0-abs(sn2(p*0.05)),40.0)+pow(1.0-abs(sn2(p*0.17+3.0)),60.0)*0.6;
    float nieve=smoothstep(0.1,0.6,fbm2(p*0.01,3)*0.5+0.5);
    vec3 base=mix(uMar1*1.2,vec3(0.9,0.95,1.0),nieve*0.75);
    base=mix(base,uMar0*0.8,cr*0.6);
    float ndl=max(dot(n,uSunDir),0.0);
    vec3 R=reflect(-V,n); R.y=abs(R.y);
    float fres=0.04+0.5*pow(1.0-max(dot(n,V),0.0),5.0);
    col=base*(uSunCol*ndl*uDia*1.6+uAmb)+spSky(R)*fres*(1.0-nieve*0.7);
    col+=uSunCol*pow(max(dot(R,uSunDir),0.0),300.0)*8.0*(1.0-nieve)*uDia;
    col+=spLampara(vW,n,base);
  } else { // agua o exótico
    float k=exp(-dist/140.0);
    float amp=0.55*exp(-dist/900.0)+0.08;
    float e=0.35+dist*0.004;
    float hx=olas(p+vec2(e,0.0),k)-olas(p-vec2(e,0.0),k);
    float hz=olas(p+vec2(0.0,e),k)-olas(p-vec2(0.0,e),k);
    vec3 n=normalize(vec3(-hx/(2.0*e)*amp,1.0,-hz/(2.0*e)*amp));
    float ndv=max(dot(n,V),0.0);
    float fres=0.02+0.98*pow(1.0-ndv,5.0);
    vec3 R=reflect(-V,n); R.y=abs(R.y)+0.02;
    vec3 refl=spSky(normalize(R));
    vec3 cuerpo=(uTipo==4?uLiq:mix(uMar0,uMar1,0.35))*(uSunCol*max(uSunDir.y,0.0)*0.7*uDia+uAmb*0.8);
    float sss=pow(max(dot(-V,uSunDir),0.0),4.0)*0.0+pow(max(dot(n,uSunDir),0.0),2.0)*0.05;
    col=mix(cuerpo+uMar1*sss*uDia,refl,fres);
    float sp=pow(max(dot(R,uSunDir),0.0),900.0)*90.0+pow(max(dot(R,uSunDir),0.0),70.0)*0.8;
    col+=uSunCol*sp*uDia*step(0.0,uSunDir.y+0.05);
    col+=spLampara(vW,n,uMar1)*0.5;
    if(uTipo==4)col+=uLiq*0.25*(0.5+0.5*sn2(p*0.05+uT*0.1));
    alpha=mix(0.62,1.0,fres);
    alpha=mix(alpha,1.0,smoothstep(60.0,900.0,dist));
  }
  col=spAtmo(col,vW);
  gl_FragColor=vec4(col,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function crearLiquido(P, U, campo, cfg) {
  const liq = campo.liquido;
  if (!liq) return null;
  const tipo = { agua: 1, lava: 2, hielo: 3, exotico: 4 }[liq.tipo] || 1;
  // malla radial: anillos cada vez más separados
  const nr = cfg.anillos || 64, ns = cfg.sectores || 96, R = cfg.radio;
  const pos = [], idx = [];
  pos.push(0, 0, 0);
  for (let r = 1; r <= nr; r++) {
    const rad = R * Math.pow(r / nr, 2.2);
    for (let s = 0; s < ns; s++) { const a = s / ns * TAU; pos.push(Math.cos(a) * rad, 0, Math.sin(a) * rad); }
  }
  for (let s = 0; s < ns; s++) idx.push(0, 1 + ((s + 1) % ns), 1 + s);
  for (let r = 1; r < nr; r++) for (let s = 0; s < ns; s++) {
    const a = 1 + (r - 1) * ns + s, b = 1 + (r - 1) * ns + ((s + 1) % ns), c = 1 + r * ns + s, d = 1 + r * ns + ((s + 1) % ns);
    idx.push(a, b, d, a, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const u = {
    uT: U.uT, uCurv: U.uCurv, uSunDir: U.uSunDir, uZenith: U.uZenith, uHorizon: U.uHorizon, uSunGlow: U.uSunGlow, uSunset: U.uSunset,
    uFogDens: U.uFogDens, uFogFall: U.uFogFall, uFogBase: U.uFogBase, uViewDist: U.uViewDist, uNight: U.uNight,
    uLampOn: U.uLampOn, uLampPos: U.uLampPos, uLampDir: U.uLampDir, uLampCol: U.uLampCol,
    uTipo: { value: tipo }, uMar0: { value: P.pal.mar[0].clone() }, uMar1: { value: P.pal.mar[1].clone() }, uLiq: { value: liq.color.clone() },
    uSunCol: U.uSunCol, uDia: { value: 1 }, uAmb: { value: new THREE.Color(0.3, 0.35, 0.45) },
  };
  if (tipo === 2) u.uLiq.value = (P.pal.emisivo || liq.color).clone();
  const transparente = tipo === 1 || tipo === 4;
  const mat = new THREE.ShaderMaterial({ vertexShader: LIQ_VERT, fragmentShader: LIQ_FRAG, uniforms: u, transparent: transparente, depthWrite: !transparente || true });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = transparente ? 5 : 0;
  mesh.name = 'sp-liquido';
  function update(cam, dia, amb) {
    mesh.position.set(Math.round(cam.x / 4) * 4, campo.nivelLiquido, Math.round(cam.z / 4) * 4);
    u.uDia.value = dia;
    u.uAmb.value.copy(amb);
  }
  return { mesh, update, tipo, dispose() { g.dispose(); mat.dispose(); } };
}
