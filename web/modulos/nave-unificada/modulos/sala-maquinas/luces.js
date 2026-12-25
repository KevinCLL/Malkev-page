//# allFunctionsCalledOnLoad
// luces.js · luminarias de la sala de máquinas y sus charcos de luz.
// Una luz real más encarecería todos los materiales de la nave. En su lugar, cada charco es un plano pegado al suelo o a la
// pared que multiplica lo que tiene debajo (resultado = fondo · (1 + luz)): la textura de la nave se ve como si le diera luz.
import * as THREE from 'three';
import { PALETA, liberar, suavizar } from './comun.js';

const Z = new THREE.Vector3(0, 0, 1), BLANCO = new THREE.Color(1, 1, 1);
// Lo que hay debajo ya está teñido por la luz ambiente azul violeta de la nave: se compensa en parte para que el charco
// tenga su propio color sobre el material, como una lámpara de verdad.
const AMBIENTE = [0.62, 0.53, 1];

// charcos: [{ pos: Vector3, normal: Vector3, ancho, alto, color, fuerza, grupo: 'sala' | 'pantalla' | 'motor' | 'fluido' }]
// regletas: [{ x, z, largo, giro }] luminarias de techo (el largo va por Z con giro 0)
export function crearLuminarias({ charcos = [], regletas = [], techo = 3 } = {}) {
  const group = new THREE.Group(); group.name = 'luminarias';
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();

  const geo = new THREE.PlaneGeometry(1, 1);
  const mat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */`
      varying vec2 vP; varying vec3 vLuz;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main() {
        vP = position.xy * 2.; vLuz = instanceColor;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vP; varying vec3 vLuz;
      #include <common>
      #include <logdepthbuf_pars_fragment>
      void main() {
        #include <logdepthbuf_fragment>
        float f = max(1. - dot(vP, vP), 0.);
        gl_FragColor = vec4(vLuz * f * f, 1.);
      }`,
    transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
  const malla = new THREE.InstancedMesh(geo, mat, charcos.length);
  malla.renderOrder = 0;
  const base = charcos.map((k, i) => {
    q.setFromUnitVectors(Z, k.normal);
    malla.setMatrixAt(i, m4.compose(k.pos, q, new THREE.Vector3(k.ancho, k.alto, 1)));
    const col = new THREE.Color(k.color).lerp(BLANCO, k.blanco ?? 0.22).multiplyScalar(k.fuerza);
    col.r /= AMBIENTE[0]; col.g /= AMBIENTE[1]; col.b /= AMBIENTE[2]; malla.setColorAt(i, col);
    return { col, grupo: k.grupo || 'sala' };
  });
  malla.instanceMatrix.needsUpdate = true; malla.computeBoundingSphere(); group.add(malla);

  // regletas de techo: carcasa metálica y difusor
  let difusor = null;
  if (regletas.length) {
    const caja = new THREE.BoxGeometry(1, 1, 1);
    const cuerpo = new THREE.InstancedMesh(caja, new THREE.MeshStandardMaterial({ color: PALETA.metal, roughness: 0.5, metalness: 0.7 }), regletas.length);
    difusor = new THREE.InstancedMesh(caja, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), regletas.length);
    regletas.forEach((r, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r.giro || 0);
      cuerpo.setMatrixAt(i, m4.compose(new THREE.Vector3(r.x, techo - 0.03, r.z), q, new THREE.Vector3(0.2, 0.06, r.largo)));
      difusor.setMatrixAt(i, m4.compose(new THREE.Vector3(r.x, techo - 0.062, r.z), q, new THREE.Vector3(0.09, 0.012, r.largo - 0.16)));
    });
    group.add(cuerpo, difusor);
  }

  const tono = { calma: new THREE.Color(0xc2afff), atencion: new THREE.Color(0xffd9b0), critico: new THREE.Color(0xff9dbd), parada: new THREE.Color(0x6a48c8) };
  const actual = tono.calma.clone(), tinte = new THREE.Color();
  let nivelLuz = 1, reloj = 1;
  return {
    group,
    // nivel: 'estable' | 'atencion' | 'critico' | 'parada' | 'arranque'; energia y caudal: 0..1 del reactor; factor: atenuación de los charcos
    update(dt, t, { nivel = 'estable', energia = 1, caudal = 0.5, factor = 1 } = {}) {
      const critico = nivel === 'critico', parada = nivel === 'parada';
      actual.lerp(critico ? tono.critico : nivel === 'atencion' ? tono.atencion : parada ? tono.parada : tono.calma, 1 - Math.exp(-dt / 0.5));
      nivelLuz = suavizar(nivelLuz, parada ? 0.32 : critico ? 0.72 + 0.28 * Math.sin(t * 3.4) : 1, dt, 0.25);
      if (difusor) difusor.material.color.copy(actual).multiplyScalar(0.95 * nivelLuz);
      if ((reloj += dt) < 0.05) return;                    // los charcos se actualizan a 20 Hz
      reloj = 0;
      tinte.copy(BLANCO).lerp(actual, nivel === 'estable' ? 0 : 0.75);
      for (let i = 0; i < base.length; i++) {
        const b = base[i], k = b.grupo === 'motor' ? 0.12 + 0.88 * energia : b.grupo === 'fluido' ? 0.55 + 0.45 * Math.min(1, caudal * 1.6) : b.grupo === 'pantalla' ? (parada ? 0.7 : 1) : nivelLuz;
        c.copy(b.col).multiplyScalar(k * factor); if (b.grupo === 'sala' || b.grupo === 'pantalla') c.multiply(tinte);
        malla.setColorAt(i, c);
      }
      malla.instanceColor.needsUpdate = true;
    },
    dispose() { malla.dispose(); liberar(group); },
  };
}
