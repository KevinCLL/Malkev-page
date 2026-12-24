// EL ABISMO — agujero negro supermasivo (gran final del viaje).
// Volumen raymarcheado con geodésicas de Schwarzschild (a = -1.5·h²·x/r⁵, integración Verlet):
// sombra exacta (b < 3√3/2), anillo de fotones nítido, disco de acreción fino con estrías keplerianas,
// factor de corrimiento relativista exacto g = √(1-1.5/r)/(1-Ωλ) (Doppler + gravitatorio, λ conservado),
// imágenes lensadas del disco por encima y por debajo, chorros polares y el cielo del viaje lensado
// (réplica de la nebulosa de universo.js para que el paso al cielo real sea continuo).
//
// Unidades internas del shader: 1 = radio de Schwarzschild (rs = 40 unidades de mundo).

export default function create(THREE /* , { sunDir, renderer } */) {
  const RS = 40;            // horizonte de sucesos (unidades de mundo)
  const RP = 35;            // radio del volumen proxy en rs  (= 1400 unidades)

  const vertexShader = /* glsl */`
    varying vec3 vWorld;
    varying vec3 vCenter;
    void main() {
      vCenter = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      vec4 w = modelMatrix * vec4(position, 1.0);
      vWorld = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }
  `;

  // Direct3D (Chrome en Windows) copia el cuerpo de una función en cada sitio donde se llama y despliega los bucles cortos: aquí las octavas de todos los ruidos van en un
  // solo bucle por uso, y los bucles empiezan en uCero, un uniforme que siempre vale 0, para que no los despliegue.
  const fragmentShader = /* glsl */`
    precision highp float;
    uniform int uCero;
    uniform float uTime;
    uniform float uRs;
    uniform float uRp;
    uniform float uExpo;
    uniform float uPx;
    uniform vec3 uSkyA;
    uniform vec3 uSkyB;
    uniform vec3 uSkyC;
    varying vec3 vWorld;
    varying vec3 vCenter;

    const float BC = 2.5980762;     // parámetro de impacto crítico (sombra)
    const float ROUT = 12.8;        // más allá no hay disco: se termina el trazado
    const float SKY0 = 13.0;        // cielo lensado propio (opaco) hasta aquí...
    const float SKY1 = 33.0;        // ...y fundido con el cielo real hasta aquí (< borde del proxy)
    const int MAXS = 110;

    // ---------------------------------------------------------------- ruido (disco, chorros, estrellas)
    float hash13(vec3 p) {
      p = fract(p * 0.1031);
      p += dot(p, p.zyx + 31.32);
      return fract((p.x + p.y) * p.z);
    }
    float vnoise(vec3 x) {
      vec3 i = floor(x);
      vec3 f = fract(x);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash13(i);
      float b = hash13(i + vec3(1,0,0));
      float c = hash13(i + vec3(0,1,0));
      float d = hash13(i + vec3(1,1,0));
      float e = hash13(i + vec3(0,0,1));
      float g = hash13(i + vec3(1,0,1));
      float h = hash13(i + vec3(0,1,1));
      float k = hash13(i + vec3(1,1,1));
      return mix(mix(mix(a,b,f.x), mix(c,d,f.x), f.y),
                 mix(mix(e,g,f.x), mix(h,k,f.x), f.y), f.z);
    }

    // ---------------------------------------------------------------- réplica del cielo de universo.js
    // (misma función de nebulosa y misma paleta: con desviación pequeña coincide con el cielo real de detrás)
    float hsx(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453123); }
    float noise3s(vec3 x) {
      vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
      float a = hsx(i), b = hsx(i + vec3(1,0,0)), c = hsx(i + vec3(0,1,0)), d = hsx(i + vec3(1,1,0));
      float e = hsx(i + vec3(0,0,1)), g = hsx(i + vec3(1,0,1)), h = hsx(i + vec3(0,1,1)), k = hsx(i + vec3(1,1,1));
      return mix(mix(mix(a,b,f.x), mix(c,d,f.x), f.y), mix(mix(e,g,f.x), mix(h,k,f.x), f.y), f.z);
    }
    vec3 skyNebula(vec3 d) {
      vec3 gN = normalize(vec3(0.25, 1.0, 0.35));
      float sb = dot(d, gN) * 3.2;
      float band = exp(-sb * sb);
      // siete turbulencias de seis octavas: 0 y 1-3 deforman el punto · 4 y 5 color · 6 polvo
      vec3 q = d * 2.2, r = q, x = q;
      float w = 0.0, n = 0.0, n2 = 0.0, dust = 0.0, a = 0.5;
      for (int i = uCero; i < 42; i++) {
        int j = i / 6;
        if (i % 6 == 0) {
          a = 0.5;
          x = j == 0 ? q + vec3(0., 0., uTime * 0.002) : j < 4 ? q + w + (j == 1 ? 3.1 : j == 2 ? 7.7 : 1.3) : j == 4 ? r : j == 5 ? r * 2.7 + 11.0 : d * 6.0 + r * 0.6;
        }
        float v = a * noise3s(x);
        if (j == 0) w += v; else if (j < 4) r += 1.8 * v * vec3(j == 1, j == 2, j == 3); else if (j == 4) n += v; else if (j == 5) n2 += v; else dust += v;
        x = x * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5;
      }
      dust = smoothstep(0.42, 0.75, dust);
      vec3 col = mix(uSkyA, uSkyB, smoothstep(0.35, 0.75, n));
      col = mix(col, uSkyC, smoothstep(0.55, 0.85, n2) * 0.7);
      float dens = pow(smoothstep(0.3, 0.9, n), 1.6) * (0.25 + 1.2 * band);
      vec3 neb = col * dens * 0.55;
      neb += vec3(1.0, 0.82, 0.95) * pow(band, 6.0) * n2 * n2 * 0.35;
      neb *= 1.0 - dust * 0.75 * band;
      neb += vec3(0.03, 0.015, 0.06) * (0.6 + 0.4 * n);
      return neb;
    }
    // estrellas con la misma estadística que los puntos de universo.js (~26 000; 55 % en una banda galáctica gaussiana;
    // brillo f = 0,2·u^-0,55 y tamaño (2,1 + 0,55·f)·px): rejilla 2D sobre las caras de un cubo,
    // vecindario 2×2 para que ninguna estrella se recorte y densidad independiente de la resolución
    vec3 faceDir(float face, vec2 uv) {
      if (face < 0.5) return vec3(1.0, uv);
      if (face < 1.5) return vec3(-1.0, uv);
      if (face < 2.5) return vec3(uv.x, 1.0, uv.y);
      if (face < 3.5) return vec3(uv.x, -1.0, uv.y);
      if (face < 4.5) return vec3(uv, 1.0);
      return vec3(uv, -1.0);
    }
    vec3 skyStars(vec3 d, float pixA) {
      vec3 ad = abs(d);
      vec2 uv; float face;
      if (ad.x >= ad.y && ad.x >= ad.z) { uv = d.yz / ad.x; face = d.x > 0.0 ? 0.0 : 1.0; }
      else if (ad.y >= ad.z) { uv = d.xz / ad.y; face = d.y > 0.0 ? 2.0 : 3.0; }
      else { uv = d.xy / ad.z; face = d.z > 0.0 ? 4.0 : 5.0; }
      float J = 1.0 + dot(uv, uv);
      vec3 gN = normalize(vec3(0.25, 1.0, 0.35));
      vec3 c = vec3(0.0);
      // dos capas de cuatro celdas: población uniforme (47 %) y, cerca de la banda, la suya (53 %)
      int fin = abs(dot(d, gN)) < 0.26 ? 8 : 4;
      for (int i = uCero; i < fin; i++) {
        int k = i & 3;
        float N = 120.0, prob0 = 0.062, band = 0.0, seed = 0.0;
        if (i > 3) { N = 170.0; prob0 = 0.039; band = 1.0; seed = 31.0; }
        vec2 g = uv * N;
        float pixC = pixA * N * pow(J, 0.75);          // celdas por píxel
        vec2 id = floor(g - 0.5) + vec2(k & 1, k >> 1);
        vec3 key = vec3(id, face * 7.31 + seed);
        vec2 sp = id + vec2(hash13(key + 1.3), hash13(key + 2.7));
        float pr = prob0 * pow(J, -1.5);
        if (band > 0.0) {
          float s = abs(dot(normalize(faceDir(face, sp / N)), gN));
          pr *= 8.58 * exp(-57.8 * s * s);
        }
        if (hash13(key) > pr) continue;
        float f = min(3.4, 0.2 * pow(1.0005 - hash13(key + 7.7), -0.55)) * (band > 0.0 ? 0.8 : 1.1);
        float sig = max(0.42, 0.1976 * (2.1 + 0.55 * min(2.4, f)) * uPx) * pixC;
        vec2 e = (g - sp) / sig;
        float a = exp(-0.5 * dot(e, e));
        float ct = hash13(key + 4.4);
        vec3 sc = ct < 0.12 ? vec3(0.62, 0.74, 1.0) : ct < 0.42 ? vec3(0.82, 0.88, 1.0) : ct < 0.68 ? vec3(1.0, 0.98, 0.95) : ct < 0.85 ? vec3(1.0, 0.9, 0.74) : ct < 0.94 ? vec3(1.0, 0.76, 0.54) : vec3(0.93, 0.74, 1.0);
        float ph = hash13(key + 9.1) * 100.0;
        float tw = 0.88 + 0.12 * sin(uTime * (0.8 + fract(ph) * 1.8) + ph);
        c += sc * f * tw * a * (1.0 - smoothstep(0.45, 0.9, pixC));   // celda menor que un píxel: la capa se apaga
      }
      return c;
    }

    // ---------------------------------------------------------------- disco de acreción
    // paleta de temperatura observada: índigo -> violeta -> rosa -> ámbar -> oro -> champán -> blanco
    vec3 diskPal(float x) {
      vec3 c0 = vec3(0.10, 0.035, 0.32);
      vec3 c1 = vec3(0.40, 0.10, 0.85);
      vec3 c2 = vec3(0.90, 0.22, 0.62);
      vec3 c3 = vec3(1.00, 0.46, 0.20);
      vec3 c4 = vec3(1.00, 0.70, 0.32);
      vec3 c5 = vec3(1.00, 0.88, 0.66);
      vec3 c6 = vec3(0.98, 0.96, 1.00);
      x = clamp(x, 0.0, 2.0);
      if (x < 0.32) return mix(c0, c1, x / 0.32);
      if (x < 0.50) return mix(c1, c2, (x - 0.32) / 0.18);
      if (x < 0.66) return mix(c2, c3, (x - 0.50) / 0.16);
      if (x < 0.85) return mix(c3, c4, (x - 0.66) / 0.19);
      if (x < 1.10) return mix(c4, c5, (x - 0.85) / 0.25);
      return mix(c5, c6, clamp((x - 1.10) / 0.5, 0.0, 1.0));
    }
    // emisión (función fuente HDR) y profundidad óptica vertical en el punto P del plano medio
    vec4 diskEval(vec3 P, float fp, float lam, vec3 u) {
      float rho = length(P.xz);
      float env = smoothstep(2.45, 3.15, rho) * (1.0 - smoothstep(7.0, 12.4, rho));
      if (env <= 0.001) return vec4(0.0);
      float phi = atan(P.z, P.x);
      float lr = log(rho);
      // huella del píxel a lo largo del radio (elipse estirada 1/μ en la dirección de la vista proyectada)
      float mu2 = max(u.y * u.y, 0.004);
      float uxl = length(u.xz);
      float cps = uxl > 1e-4 ? dot(P.xz / rho, u.xz / uxl) : 0.0;
      float lod = fp * 44.0 / rho * sqrt(1.0 + (1.0 / mu2 - 1.0) * cps * cps);
      // dos capas desfasadas para no enrollar la cizalla sin fin (mezcla que conserva la varianza)
      const float PER = 22.0;
      float f = fract(uTime / PER);
      float wA = 1.0 - abs(2.0 * f - 1.0);
      // cada capa gira a velocidad kepleriana (Ω ∝ r^-1.5, rad/s visuales) y lleva cuatro octavas de grumos (x: brazos cizallados) y cinco de estrías finas (y).
      // l = ciclos por píxel de cada octava: las que no llegan al píxel valen su media
      vec2 nA = vec2(0.0), nB = vec2(0.0), cs = vec2(1.0, 0.0);
      vec3 x3 = vec3(0.0); float am = 0.5, l = lod, seed = 0.0;
      for (int i = uCero; i < 18; i++) {
        int j = i % 9;
        if (j == 0) {
          if (i == 9) seed = 17.3;
          float ph = phi - 1.25 * exp(-1.5 * lr) * (i == 0 ? f : fract(uTime / PER + 0.5)) * PER;
          cs = vec2(cos(ph), sin(ph));
          x3 = vec3(cs * 2.2, lr * 5.0) + seed; am = 0.5 / 0.9375; l = lod * 0.114;
        } else if (j == 4) { x3 = vec3(cs * 0.85, lr * 44.0) + vec3(seed * 1.7, 3.1, 0.0); am = 0.5 / 1.055190625; l = lod; }
        float v = 0.5;
        if (l < 0.8) v = mix(0.5, vnoise(x3), 1.0 - smoothstep(0.3, 0.8, l));
        vec2 dn = am * v * (j < 4 ? vec2(1.0, 0.0) : vec2(0.0, 1.0));
        if (i < 9) nA += dn; else nB += dn;
        x3 = x3 * 2.02 + (j < 4 ? vec3(1.7, 9.2, 3.1) : vec3(5.3, 1.1, 7.7)); am *= j < 4 ? 0.5 : 0.55; l *= 2.02;
      }
      vec2 n = 0.5 + (mix(nB, nA, wA) - 0.5) * inversesqrt(wA * wA + (1.0 - wA) * (1.0 - wA));
      float cl = smoothstep(0.2, 0.8, n.x);
      float fil = smoothstep(0.5, 0.8, n.y);
      float lane = smoothstep(0.42, 0.2, n.y);
      float dens = env * (0.3 + 1.2 * cl) * (1.0 - 0.8 * lane);
      // temperatura emitida y corrimiento relativista exacto (órbita circular, λ = L_z/E conservado)
      float rr = max(rho, 2.7);
      float x = pow(3.3 / rr, 0.8);
      float Om = sqrt(0.5 / (rr * rr * rr));
      float gg = sqrt(1.0 - 1.5 / rr);                 // gravitatorio + Doppler transverso
      float gd = 1.0 / max(1.0 - Om * lam, 0.25);      // Doppler longitudinal
      float xo = x * pow(gg * gd, 0.9) * (0.85 + 0.35 * fil);
      // beaming suavizado (g^2.2) para que el lado que se acerca sea filamentos calientes, no una mancha blanca
      float I = 0.75 * pow(x, 1.6) * pow(gd, 2.2) * gg * (0.5 + 0.7 * cl) * (0.75 + 1.8 * fil * fil) * (1.0 - 0.6 * lane);
      I = I / (1.0 + 0.15 * I);
      // brillo violeta no beamed (el lado que se aleja se lee violeta en vez de negro)
      vec3 glow = vec3(0.30, 0.10, 0.62) * (0.18 * x) * (0.4 + 0.8 * cl);
      return vec4(diskPal(xo) * I + glow, 2.6 * dens * min(1.0, 3.6 / rho));
    }

    // ---------------------------------------------------------------- chorros (integral de línea analítica)
    float erfA(float x) { return tanh(clamp(1.2027606 * x, -9.0, 9.0)); }   // tanh(>~44) da NaN en algunos drivers
    vec3 jetSeg(vec3 P0, vec3 u, float Ls) {
      vec2 pxz = P0.xz, uxz = u.xz;
      float A = dot(uxz, uxz);
      float B = dot(pxz, uxz);
      float C = dot(pxz, pxz);
      float sS = A > 1e-5 ? -B / A : 0.5 * Ls;
      float sc = clamp(sS, 0.0, Ls);
      float ys = P0.y + u.y * sc;
      float yc = abs(ys);
      if (yc < 1.3 || yc > 34.0) return vec3(0.0);
      float w = 0.2 + 0.11 * yc;
      float rmin2 = A > 1e-5 ? max(C - B * B / A, 0.0) : C;
      if (rmin2 > 9.0 * w * w) return vec3(0.0);
      // integral de línea de dos gaussianas (vaina ancha + espina estrecha) a lo largo del segmento
      float li;
      if (A > 1e-5) {
        float ra = sqrt(A);
        float k1 = ra / w, k2 = ra / (0.3 * w);
        li = exp(-rmin2 / (w * w)) * (0.8862269 / k1) * (erfA((Ls - sS) * k1) - erfA(-sS * k1))
           + 1.6 * exp(-rmin2 / (0.09 * w * w)) * (0.8862269 / k2) * (erfA((Ls - sS) * k2) - erfA(-sS * k2));
      } else {
        li = (exp(-C / (w * w)) + 1.6 * exp(-C / (0.09 * w * w))) * Ls;
      }
      li *= (0.3 / w) * (0.3 / w);     // emisividad ∝ 1/w²: brillante en la base, se apaga al abrirse
      float fade = smoothstep(1.3, 3.0, yc) * (1.0 - smoothstep(5.0, 21.0, yc));
      float kn = vnoise(vec3(yc * 0.55 - uTime * 2.2, sign(ys) * 5.3, 0.0));
      float knots = 0.35 + 1.1 * kn * kn;
      // Doppler suave del chorro (β≈0.5): el que se acerca brilla más
      float cosT = -sign(ys) * u.y;
      float D = 1.0 / (1.1547 * (1.0 - 0.35 * cosT));
      float axial = 1.0 - 0.85 * smoothstep(0.55, 0.92, abs(u.y));
      return vec3(0.55, 0.42, 1.35) * (li * fade * knots * D * D * 0.35 * axial);
    }

    float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

    void main() {
      vec3 ro = (cameraPosition - vCenter) / uRs;
      vec3 rd = normalize(vWorld - cameraPosition);
      float pixA = max(length(fwidth(rd)) * 0.7071, 1e-6);   // radianes por píxel (antes de cualquier rama)
      float dith = ign(gl_FragCoord.xy);

      float dCam = length(ro);
      vec3 Lv = cross(ro, rd);
      float b = length(Lv);          // parámetro de impacto (conservado)
      float h2 = b * b;
      float lam = Lv.y;              // L_z/E respecto al eje de giro del disco (-y)

      // entrada en el proxy si la cámara está fuera
      vec3 p = ro;
      float S = 0.0;
      float c0 = dot(ro, ro) - uRp * uRp;
      float bd = dot(ro, rd);
      if (c0 > 0.0) {
        float disc = bd * bd - c0;
        if (disc <= 0.0 || bd >= 0.0) discard;
        S = -bd - sqrt(disc);
        p = ro + rd * S;
      }
      bool inward = dot(p, rd) < 0.0;
      bool captured = inward && b < BC;     // sombra exacta

      vec3 colH = vec3(0.0);   // luz del agujero (disco, anillo) — escalada por la exposición
      vec3 colJ = vec3(0.0);   // chorros
      vec3 colS = vec3(0.0);   // cielo lensado
      float T = 1.0;
      vec3 v = rd;
      bool ringEnd = false;

      float r = length(p);
      vec3 acc = -1.5 * h2 * p / (r * r * r * r * r);
      for (int i = uCero; i < MAXS; i++) {
        r = length(p);
        // último tramo: el rayo pasa muy lejos (no se traza), ya escapa o no le llega luz; solo queda el chorro que tenga delante
        bool lejos = dot(p, v) > 0.0 && r > ROUT || T < 0.003, ultimo = b >= SKY1 || lejos && !captured;
        vec3 pn = p, vn = v, accn = acc, u = v;
        float ds = 45.0;
        if (ultimo) u = normalize(v);
        else {
          if (captured && (r < 2.4 || lejos)) break;                // sólo queda el horizonte
          if (r < 1.05) { if (!captured) ringEnd = true; break; }   // guarda numérica
          if (i == MAXS - 1) { ringEnd = !captured; break; }        // órbitas casi críticas: anillo
          // paso espacial adaptativo: grande lejos, fino junto a la esfera de fotones
          ds = r > ROUT ? 0.2 * r : clamp(0.085 * r * (0.55 + 0.45 * smoothstep(1.6, 4.0, r)), 0.04, 1.2);
          if (i == 0) ds *= 0.35 + 0.65 * dith;
          float dt = ds / length(v);
          // Verlet (kick-drift-kick)
          vec3 vh = v + acc * (0.5 * dt);
          pn = p + vh * dt;
          float rn = max(length(pn), 0.5);
          accn = -1.5 * h2 * pn / (rn * rn * rn * rn * rn);
          vn = vh + accn * (0.5 * dt);
          u = (pn - p) / ds;

          // disco: lámina de semiespesor H, solape analítico del segmento con la lámina
          float rhoM = length(0.5 * (p.xz + pn.xz));
          if (rhoM < 13.2 && rhoM > 1.8) {
            float H = 0.025 + 0.016 * rhoM;
            float y0 = p.y, y1 = pn.y;
            if (min(y0, y1) < H && max(y0, y1) > -H) {
              float dy = y1 - y0;
              float s0 = 0.0, s1 = 1.0;
              if (abs(dy) > 1e-6) {
                float sa = (-H - y0) / dy, sb = (H - y0) / dy;
                s0 = clamp(min(sa, sb), 0.0, 1.0); s1 = clamp(max(sa, sb), 0.0, 1.0);
              }
              float ell = (s1 - s0) * ds;
              if (ell > 1e-5) {
                float sm = 0.5 * (s0 + s1);
                vec3 P = mix(p, pn, sm);
                vec4 de = diskEval(P, pixA * (S + ds * sm), lam, u);
                if (de.w > 0.0) {
                  float al = 1.0 - exp(-de.w * ell / (2.0 * H) * min(1.0, abs(u.y) * 5.0));
                  colH += T * de.rgb * al;
                  T *= 1.0 - al;
                }
              }
            }
          }
        }
        // chorros a lo largo del segmento
        colJ += T * jetSeg(p, u, ds);
        if (ultimo) break;
        S += ds;
        p = pn; v = vn; acc = accn;
      }

      if (captured) {
        T = 0.0;
      } else if (ringEnd) {
        colH += T * vec3(1.0, 0.80, 0.56) * 1.05;
        T = 0.0;
      } else {
        // dirección final + resto analítico de la desviación (campo débil) desde el último punto
        vec3 dir = normalize(v);
        r = length(p);
        float bq = length(cross(p, dir));
        float rem = bq > 1e-4 ? (1.0 - dot(p, dir) / r) / bq : 0.0;
        vec3 nrm = dot(p, dir) * dir - p;
        float nl = length(nrm);
        vec3 dirOut = nl > 1e-6 ? normalize(dir * cos(rem) + (nrm / nl) * sin(rem)) : dir;
        // anillo de fotones: rayos que rozan la esfera de fotones (ancho ~1-2 px a cualquier distancia)
        if (inward) {
          float xr = max(b - BC, 0.0);
          float rw = max(0.012, 1.1 * dCam * pixA);
          float ring = exp(-xr / rw) + 0.10 * exp(-xr / (5.0 * rw + 0.05));
          float asym = clamp(1.0 + 0.55 * lam / BC, 0.35, 1.7);
          colH += T * vec3(1.0, 0.80, 0.56) * ring * asym * 1.05;
        }
        // cielo lensado (réplica), fundido con el cielo real a medida que la desviación se hace pequeña
        float wSky = 1.0 - smoothstep(SKY0, SKY1, b);
        if (wSky > 0.0 && T > 0.002) {
          colS = T * wSky * (skyNebula(dirOut) + skyStars(dirOut, pixA));
        }
        T *= 1.0 - wSky;
      }

      // chorros con saturación suave (mirando a lo largo del eje no tapan la sombra)
      colJ = colJ / (1.0 + dot(colJ, vec3(0.3, 0.5, 0.2)) * 1.2);
      vec3 col = (colH + colJ) * uExpo + colS;
      if (!(col.r + col.g + col.b < 1e5)) col = vec3(0.0);                      // guarda anti-NaN/Inf
      col = max(col, 0.0) * (1.0 + (dith - 0.5) * 0.05) + (dith - 0.5) * 0.0004;   // tramado anti-bandas
      gl_FragColor = vec4(max(col, 0.0), clamp(1.0 - T, 0.0, 1.0));
    }
  `;

  const uniforms = {
    uTime: { value: 0 },
    uRs: { value: RS },
    uRp: { value: RP },
    uExpo: { value: 1 },
    uPx: { value: 1 },
    // paleta del cielo de esta parada en universo.js (ROUTE_DEF abismo.sky): el cielo lensado la replica
    uSkyA: { value: new THREE.Color(0x40136e) },
    uSkyB: { value: new THREE.Color(0xb0502a) },
    uSkyC: { value: new THREE.Color(0x7a2cff) },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    premultipliedAlpha: true,
    blending: THREE.NormalBlending,
  });

  const proxy = new THREE.Mesh(new THREE.SphereGeometry(RS * RP, 64, 32), mat);
  proxy.frustumCulled = false;
  proxy.renderOrder = -1;   // antes que el polvo y los brillos aditivos de la nave (que quedan delante)

  const object = new THREE.Group();
  object.name = 'abismo';
  object.add(proxy);

  const tmpC = new THREE.Vector3();

  return {
    object,
    radius: RS,
    viewDistance: 900,
    info: {
      nombre: 'El Abismo',
      tipo: 'Agujero negro supermasivo',
      descripcion:
        'Aquí termina el viaje: un pozo de noche absoluta rodeado de un anillo de fuego que gira a una fracción de la velocidad de la luz. ' +
        'La luz del disco se curva sobre sí misma y dibuja arcos imposibles por encima y por debajo del horizonte, ' +
        'mientras las estrellas del fondo se deforman en lentes de cristal. Nada de lo que cruza esa frontera vuelve a verse. El capitán deja aquí la pila de pendientes, por si acaso.',
      datos: [
        ['Masa', '4,1 millones de soles'],
        ['Horizonte de sucesos', '12,1 millones de km de radio'],
        ['Disco de acreción', 'de 36 a 139 millones de km'],
        ['Velocidad interior del disco', '0,41 c'],
        ['Temperatura interior', '≈ 9 millones K'],
        ['Dilatación temporal (ISCO)', '× 1,22'],
      ],
      estrella: { nombre: '—', color: 0xffb070 },
    },
    update(dt, t, ctx) {
      uniforms.uTime.value = t;
      const cam = ctx && ctx.camera;
      if (cam) {
        object.getWorldPosition(tmpC);
        const d = cam.position.distanceTo(tmpC) / RS;
        // de cerca el disco llena la vista: se baja un poco su emisión (además de la exposición de main)
        uniforms.uExpo.value = 0.8 + 0.2 * THREE.MathUtils.smoothstep(d, 10.5, 24);
      }
      const r = ctx && ctx.renderer;
      if (r && r.getPixelRatio) uniforms.uPx.value = r.getPixelRatio();
    },
  };
}
