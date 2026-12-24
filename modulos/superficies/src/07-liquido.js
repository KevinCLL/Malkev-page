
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
uniform float uLuna;
uniform vec3 uLunaDir;
uniform sampler2D uTexA;
varying vec3 vW;
varying vec3 vF;
${GLSL_ATMO}
${GLSL_SOMBRA_NUBE}
${GLSL_LAMPARA}
${GLSL_MAPA}
void main(){
  vec2 p=vF.xz;
  vec3 V=normalize(cameraPosition-vW);
  float dist=distance(cameraPosition,vW);
  float borde=spMapaBorde(p);
  float hs=borde>0.0?spMapa(p).x:-60.0;
  float prof=mix(60.0,vF.y-hs,borde);
  vec3 col; float alpha=1.0;
  if(uTipo==2){ // lava: costra que se agrieta y manchas al rojo
    vec2 fl=vec2(uT*0.0021,uT*0.0013);
    vec4 a=texture2D(uTexN,p*0.0047+fl);
    vec4 b=texture2D(uTexN,p*0.0190+a.rg*0.10+fl*2.0);
    vec4 c=texture2D(uTexN,p*0.0710+b.rg*0.06-fl*3.0);
    float lat=0.8+0.2*sin(uT*0.8+a.r*21.0);
    float calor=smoothstep(0.52,0.70,a.r*0.7+b.g*0.42);
    float gr=max(smoothstep(0.25,0.95,b.b),smoothstep(0.35,1.0,c.b)*0.7);
    float g=clamp(calor*0.75+gr*(0.45+0.75*calor)+smoothstep(1.4,0.1,prof)*0.35,0.0,1.4)*lat;
    vec3 cor=vec3(0.040,0.026,0.024)*(0.5+1.1*c.a)*(uDia*uSunCol*1.2+uAmb*0.5+0.12);
    col=cor*(1.0-clamp(g,0.0,1.0))+uLiq*(g*g*2.4+g*0.35)+vec3(1.0,0.85,0.45)*pow(clamp(g,0.0,1.0),6.0)*0.9;
  } else if(uTipo==3){ // hielo: placa con vetas, nieve arrastrada y reflejo
    vec4 a=texture2D(uTexA,p*0.0525);
    vec4 b=texture2D(uTexA,p*0.0089+0.37);
    vec4 m=texture2D(uTexN,p*0.0026);
    vec2 t=(a.rg*2.0-1.0)*0.5+(b.rg*2.0-1.0)*0.4;
    vec3 n=normalize(vec3(t.x,1.0,t.y));
    float nieve=smoothstep(0.44,0.66,m.r*0.8+m.g*0.25+(b.b-0.4)*0.25);
    vec3 base=mix(mix(uMar0,uMar1,0.75)*(0.45+1.1*b.a*a.a*1.6),vec3(0.86,0.91,1.0)*(0.75+0.4*a.a),nieve*0.85);
    vec3 R=reflect(-V,normalize(mix(n,vec3(0.0,1.0,0.0),0.45))); R.y=abs(R.y)+0.01;
    float fres=0.03+0.62*pow(1.0-clamp(dot(n,V),0.0,1.0),5.0);
    float s=spSombraNube(vW);
    col=base*(uSunCol*max(dot(n,uSunDir),0.0)*uDia*s+uAmb*0.9+vec3(0.55,0.60,1.0)*uLuna*max(dot(n,uLunaDir),0.0)*0.32)+spSky(normalize(R))*fres*(1.0-nieve*0.75);
    col+=uSunCol*pow(max(dot(R,uSunDir),0.0),260.0)*5.0*(1.0-nieve)*uDia*s;
    col+=spLampara(vW,n,base);
  } else { // agua o líquido exótico
    vec2 v1=texture2D(uTexA,p*0.0190+uT*vec2(0.0062,0.0041)).rg*2.0-1.0;
    vec2 v2=texture2D(uTexA,vec2(p.y,-p.x)*0.0570-uT*vec2(0.0090,0.0130)).rg*2.0-1.0;
    vec2 v3=texture2D(uTexA,p*0.1930+uT*vec2(-0.0210,0.0160)).rg*2.0-1.0;
    float cer=exp(-dist/160.0);
    float calma=smoothstep(0.0,2.5,prof)*0.75+0.25;
    vec2 t=(v1*0.62+v2*0.55*(0.35+0.65*cer)+v3*0.42*cer)*calma*0.62;
    vec3 n=normalize(vec3(t.x,1.0,t.y));
    float ndv=clamp(dot(n,V),0.0,1.0);
    float fres=0.02+0.98*pow(1.0-ndv,5.0);
    vec3 R=reflect(-V,n); R.y=abs(R.y)+0.015; R=normalize(R);
    float s=spSombraNube(vW);
    vec3 hondo=uTipo==4?uLiq*0.55:uMar0;
    vec3 claro=uTipo==4?uLiq:uMar1;
    float ab=1.0-exp(-prof*0.22);
    vec3 luz=uSunCol*(0.18+0.82*max(uSunDir.y,0.0))*uDia*(0.35+0.65*s)+uAmb*0.75+vec3(0.55,0.60,1.0)*uLuna*0.10;
    vec3 cuerpo=mix(claro,hondo,ab)*luz;
    cuerpo+=claro*pow(max(dot(-V,uSunDir)*0.5+0.5,0.0),6.0)*max(t.x*uSunDir.x+t.y*uSunDir.z,0.0)*uSunCol*uDia*0.9;
    col=mix(cuerpo,spSky(R),fres);
    float ro=mix(900.0,140.0,smoothstep(0.0,900.0,dist));
    col+=uSunCol*(pow(max(dot(R,uSunDir),0.0),ro)*ro*0.035+pow(max(dot(R,uSunDir),0.0),28.0)*0.10)*uDia*s*step(-0.02,uSunDir.y);
    col+=vec3(0.75,0.80,1.0)*pow(max(dot(R,uLunaDir),0.0),180.0)*uLuna*1.6;
    if(uTipo==4)col+=uLiq*(0.10+0.26*uNight)*(0.4+texture2D(uTexN,p*0.013+uT*0.002).g);
    // espuma en la orilla y en las crestas
    float es=texture2D(uTexN,p*0.105+uT*vec2(0.006,-0.004)).g*0.6+texture2D(uTexN,p*0.31-uT*0.008).a*0.55;
    float or=smoothstep(1.15,0.0,prof+0.35*sin(uT*0.9+p.x*0.12+p.y*0.09))*borde;
    float fo=smoothstep(0.60,0.82,es*0.75+or*0.45)*or;
    col=mix(col,vec3(0.95)*luz*1.15,fo*0.85*(uTipo==4?0.4:1.0));
    col+=spLampara(vW,n,claro)*0.5;
    alpha=mix(0.30,0.96,1.0-exp(-prof*0.42));
    alpha=max(alpha,max(fres,fo))*smoothstep(0.0,0.10,prof);
    alpha=mix(alpha,1.0,smoothstep(120.0,700.0,dist));
  }
  col=spAtmo(clamp(col,0.0,24.0),vW);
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
    ...U, ...cfg.mapa.uniforms, uTexA: { value: cfg.tex.agua || cfg.tex.ruido }, uLuna: { value: 0 }, uLunaDir: { value: V3(0, 1, 0) },
    uTipo: { value: tipo }, uMar0: { value: P.pal.mar[0].clone() }, uMar1: { value: P.pal.mar[1].clone() }, uLiq: { value: liq.color.clone() },
    uAmb: { value: new THREE.Color(0.3, 0.35, 0.45) },
  };
  if (tipo === 2) u.uLiq.value = (P.pal.emisivo || liq.color).clone();
  const transparente = tipo === 1 || tipo === 4;
  const mat = new THREE.ShaderMaterial({ vertexShader: LIQ_VERT, fragmentShader: LIQ_FRAG, uniforms: u, transparent: transparente, depthWrite: !transparente || true });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = transparente ? 5 : 0;
  mesh.name = 'sp-liquido';
  function update(cam, cielo) {
    mesh.position.set(Math.round(cam.x / 4) * 4, campo.nivelLiquido, Math.round(cam.z / 4) * 4);
    u.uAmb.value.copy(cielo.hemi.color).multiplyScalar(cielo.hemi.intensity * 0.6);
    const noche = cielo.estado.dia < 0.5;
    u.uLuna.value = noche ? cielo.sol.intensity : 0;
    if (noche) u.uLunaDir.value.copy(cielo.sol.position).sub(cielo.sol.target.position).normalize();
  }
  return { mesh, update, tipo, dispose() { g.dispose(); mat.dispose(); } };
}
