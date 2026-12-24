// Mundo bifronte · equipo A (mineral)
// Dos hemisferios geográficos opuestos (fuego/hielo, selva/desierto, océano/ceniza, día eterno/noche
// cristalina, primavera/otoño) separados por una frontera ondulada FIJA en el planeta (no es el
// terminador), recorrida por una franja de tormenta/vapor con relámpagos y un muro de nubes que se ve
// en el limbo. Las ciudades viven en la franja templada, a ambos lados de la frontera.

const VARIANTES = {
  'fuego-hielo':     { nombre: 'Fuego y hielo',                 peso: 4.0, a: 'fuego', b: 'hielo' },
  'selva-desierto':  { nombre: 'Selva y desierto',              peso: 2.2, a: 'selva', b: 'desierto' },
  'oceano-ceniza':   { nombre: 'Océano y ceniza',               peso: 2.2, a: 'océano', b: 'ceniza' },
  'dia-noche':       { nombre: 'Día eterno y noche cristalina', peso: 2.0, a: 'día eterno', b: 'noche cristalina' },
  'primavera-otono': { nombre: 'Primavera y otoño',             peso: 1.4, a: 'primavera', b: 'otoño' },
};

// GLSL por variante. r: ruidos y v: celdas, que se piden todos juntos en un solo bucle (ver ruidosGLSL); 'A' o 'B' al final dice de qué cara son, y solo se calculan
// en su cara y en la frontera. a y b: lo que cada cara hace con ellos (col, emis, spec y h, el relieve)
const SURF = {
  'fuego-hielo': {
    r: [['r1', 'n*2.1+uSeed', 'uOct', 'cresta', 'A'], ['r2', 'n*5.2+uSeed*1.7', 4, 'cresta', 'A'], ['lk', 'n*1.3+uSeed*2.0', 4, '', 'A'], ['g', 'n*7.0+uSeed', 3, '', 'A'], ['fl', 'n*9.0+vec3(0.0,uTime*0.02,uTime*0.013)', 3, '', 'A'],
      ['f', 'n*2.6+uSeed', 'uOct', '', 'B'], ['f2', 'n*9.0-uSeed', 3, '', 'B'], ['g1', 'n*3.8+uSeed*1.3', 4, 'cresta', 'B'], ['g2', 'n*10.0+uSeed*0.3', 3, 'cresta', 'B']],
    v: [['vp', 'n*16.0+uSeed', 'A']],
    a: /* glsl */`
  lk=lk*0.5+0.5;g=g*0.5+0.5;fl=fl*0.5+0.5;
  float riv=smoothstep(0.84,0.96,r1);
  float halo=smoothstep(0.62,0.97,r1);
  float vein=smoothstep(0.9,0.985,r2)*0.75;
  float lake=smoothstep(0.62,0.67,lk);
  float crust=smoothstep(0.02,0.12,vp.y-vp.x)*lake*smoothstep(0.72,0.64,lk);
  float lava=max(max(riv,vein),lake*(1.0-crust*0.85));
  vec3 rock=mix(vec3(0.035,0.028,0.03),vec3(0.13,0.09,0.075),g);
  rock=mix(rock,vec3(0.2,0.06,0.03),halo*0.5);
  col=mix(rock,vec3(0.1,0.02,0.0),lava);
  vec3 hot=mix(uA1,uA2,smoothstep(0.35,0.95,lava*fl+lava*0.3));
  emis=hot*(lava*(0.8+0.6*fl))+uA1*halo*0.12;
  spec=0.12*(1.0-lava);h=(1.0-lava)*0.6+g*0.4;`,
    b: /* glsl */`
  f=f*0.5+0.5;f2=f2*0.5+0.5;
  float cr=smoothstep(0.88,0.97,g1);
  float cr2=smoothstep(0.9,0.98,g2)*0.6;
  col=mix(uB0,uB1,smoothstep(0.32,0.75,f*0.8+f2*0.3));
  col=mix(col,uB2,max(cr,cr2)*0.85);
  emis=uB2*max(cr,cr2)*0.08;
  spec=0.6*(1.0-cr);h=f*0.7+f2*0.3-cr*0.5;`,
  },
  'selva-desierto': {
    r: [['c', 'n*4.0+uSeed', 'uOct', '', 'A'], ['rv', 'n*1.9+uSeed', 5, 'cresta', 'A'],
      ['big', 'n*1.8+uSeed', 4, '', 'B'], ['w.x', 'n*3.0+uSeed', 1, '', 'B'], ['w.y', 'n*3.0+uSeed+7.0', 1, '', 'B'], ['w.z', 'n*3.0-uSeed', 1, '', 'B'], ['du', 'n*2.5+uSeed', 3, '', 'B']],
    v: [['vd', 'n*48.0+uSeed', 'A'], ['vb', 'n*22.0-uSeed', 'A']],
    a: /* glsl */`
  c=c*0.5+0.5;
  float riv=smoothstep(0.92,0.975,rv);
  float crown=1.0-smoothstep(0.0,0.55,vd.x);
  col=mix(uA0,uA1,smoothstep(0.25,0.8,c)*0.7+vd.z*0.3)*(0.55+0.6*crown);
  col=mix(col,vec3(0.05,0.12,0.14),riv);
  float bio=smoothstep(0.16,0.0,vb.x)*step(0.72,vb.z)*(0.6+0.4*sin(uTime*0.7+vb.z*50.0));
  emis=uA2*(bio*0.55+riv*0.25*smoothstep(0.4,0.8,c));
  spec=riv*0.7+0.04;h=crown*0.6+c*0.4-riv;`,
    b: /* glsl */`
  big=big*0.5+0.5;
  vec3 q=n+0.08*w;
  float d=sin(dot(q,normalize(vec3(0.6,0.25,0.76)))*95.0+du*6.0);
  float dune=pow(max(0.5+0.5*d,0.0),1.6);
  float mesa=smoothstep(0.66,0.70,big);
  float salt=smoothstep(0.34,0.3,big);
  col=mix(uB0,uB1,dune*0.7+big*0.3);
  col=mix(col,uB2,mesa*0.85);col=mix(col,vec3(0.86,0.84,0.8),salt*0.7);
  emis=vec3(0.0);spec=0.06+salt*0.3;h=dune*0.35+mesa*0.9;`,
  },
  'oceano-ceniza': {
    r: [['isl', 'n*2.2+uSeed', 'uOct', '', 'A'], ['o1', 'n*45.0+vec3(uTime*0.05,0.0,0.0)', 1, '', 'A'], ['o2', 'n*110.0-vec3(0.0,uTime*0.07,0.0)', 1, '', 'A'],
      ['a', 'n*3.5+uSeed', 'uOct', '', 'B'], ['g1', 'n*3.0+uSeed*0.7', 4, 'cresta', 'B'], ['g2', 'n*8.0-uSeed', 3, 'cresta', 'B']],
    v: [['vc', 'n*3.2+uSeed', 'B']],
    a: /* glsl */`
  isl=isl*0.5+0.5;
  float land=smoothstep(0.66,0.68,isl);
  float wv=o1*0.5+o2*0.5;
  vec3 sea=mix(uA0,uA1,smoothstep(0.38,0.66,isl));
  vec3 grnd=mix(vec3(0.78,0.7,0.5),uA2,smoothstep(0.69,0.76,isl));
  col=mix(sea,grnd,land);
  float coast=smoothstep(0.6,0.66,isl)*(1.0-land);
  emis=vec3(0.15,0.85,0.9)*coast*0.22*(0.6+0.4*sin(uTime*0.5+isl*80.0));
  spec=(1.0-land)*0.95;h=land*0.6+(1.0-land)*wv*0.12;`,
    b: /* glsl */`
  a=a*0.5+0.5;
  float cr=smoothstep(0.88,0.97,g1);
  float cr2=smoothstep(0.92,0.985,g2)*0.5;
  float cone=smoothstep(0.1,0.0,vc.x)*step(0.7,vc.z);
  float slope=smoothstep(0.3,0.0,vc.x)*step(0.7,vc.z);
  col=mix(uB0,uB1,a)*(1.0-0.5*max(cr,cr2));col=mix(col,uB0*0.6,slope*0.5);
  emis=uB2*(cr*0.9+cr2*0.6+cone*1.4)*(0.75+0.25*sin(uTime*0.5+a*20.0));
  spec=0.05;h=a*0.6+slope*0.6;`,
  },
  'dia-noche': {
    r: [['m1', 'n*3.5+uSeed', 'uOct', '', 'A'], ['m2', 'n*12.0-uSeed', 3, '', 'A'], ['k', 'n*3.0+uSeed', 'uOct', '', 'B'], ['g1', 'n*4.0-uSeed', 3, 'cresta', 'B']],
    v: [['vf', 'n*38.0+uSeed', 'A'], ['vd', 'n*60.0+uSeed', 'B'], ['vc', 'n*7.0+uSeed', 'B']],
    a: /* glsl */`
  m1=m1*0.5+0.5;m2=m2*0.5+0.5;
  float fl=smoothstep(0.25,0.0,vf.x)*step(0.8,vf.z);
  col=mix(uA0,uA1,smoothstep(0.3,0.75,m1)*0.75+m2*0.25);col=mix(col,uA2,fl*0.7);
  emis=col*0.42+uA2*fl*0.35;
  spec=0.08;h=m1*0.6+m2*0.4;`,
    b: /* glsl */`
  k=k*0.5+0.5;
  float star=smoothstep(0.2,0.0,vd.x)*step(0.55,vd.z);
  float tw=0.45+0.55*sin(uTime*(0.5+vd.z)+vd.z*80.0);
  float facet=smoothstep(0.0,0.35,vc.y-vc.x);
  float vein=smoothstep(0.9,0.98,g1);
  col=mix(uB0,uB1,k*0.5+vc.z*0.25)*(0.8+0.2*facet);
  emis=uB2*star*tw*1.1+uB1*vein*0.5+uB1*pow(max(k,0.0),3.0)*0.25;
  spec=0.5;h=k*0.5+facet*0.3;`,
  },
  'primavera-otono': {
    r: [['c', 'n*2.4+uSeed', 'uOct', '', 'A'], ['m1', 'n*11.0+uSeed', 3, '', 'A'], ['m2', 'n*28.0-uSeed', 2, '', 'A'], ['rv', 'n*2.0+uSeed', 4, 'cresta', 'A'],
      ['k', 'n*2.4+uSeed*1.3', 'uOct', '', 'B'], ['k1', 'n*11.0-uSeed', 3, '', 'B'], ['k2', 'n*28.0+uSeed', 2, '', 'B'], ['zone', 'n*4.0-uSeed', 3, '', 'B']],
    v: [],
    a: /* glsl */`
  c=c*0.5+0.5;m1=m1*0.5+0.5;m2=m2*0.5+0.5;
  float forest=smoothstep(0.44,0.54,c);
  vec3 bloom=mix(uA1*0.75,uA2,smoothstep(0.3,0.8,m1)*0.7+m2*0.3);
  vec3 meadow=uA0*(0.75+0.5*m1);
  col=mix(meadow,bloom,forest);
  float riv=smoothstep(0.93,0.98,rv);
  col=mix(col,vec3(0.08,0.2,0.28),riv);
  emis=uA2*smoothstep(0.82,0.9,m2)*forest*0.12;
  spec=0.04+riv*0.5;h=c*0.4+m1*0.4+m2*0.2;`,
    b: /* glsl */`
  k=k*0.5+0.5;k1=k1*0.5+0.5;k2=k2*0.5+0.5;zone=zone*0.5+0.5;
  float forest=smoothstep(0.40,0.52,k);
  vec3 leaf=mix(uB0,uB1,smoothstep(0.3,0.7,zone));leaf=mix(leaf,uB2,smoothstep(0.62,0.78,zone));
  leaf*=0.72+0.45*(k1*0.7+k2*0.3);
  vec3 ground=mix(vec3(0.32,0.22,0.12),uB1*0.55,0.4)*(0.8+0.3*k1);
  col=mix(ground,leaf,forest);
  emis=vec3(1.0,0.55,0.2)*smoothstep(0.86,0.93,k2)*forest*0.1;
  spec=0.04;h=k*0.4+k1*0.4+k2*0.2;`,
  },
};

const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

export default {
  id: 'bifronte',
  nombre: 'Mundo bifronte',
  familia: 'mineral',
  zonas: ['interior', 'habitable'],
  peso: 11,
  descripcionCorta: 'Medio mundo arde y el otro duerme; entre ambos, una frontera de tormenta que nunca se mueve.',
  epitetos: ['de las Dos Caras', 'Jano', 'el Partido en Dos', 'Bicolor', 'de la Frontera', 'Medianero', 'el Indeciso', 'Ambidiestro'],
  radioKm: [2800, 10000],
  lunas: [0, 4],
  lunaPesos: { rocosa: 3, helada: 3, volcanica: 3, oceano: 1 },
  civilizacion: [34, 18, 18, 16, 9, 5],

  spec(rng, base) {
    const col = base.col;
    const vid = rng.weighted(Object.entries(VARIANTES).map(([k, v]) => [k, v.peso]));
    const V = VARIANTES[vid];
    const civ = rng.weighted([[0, 34], [1, 18], [2, 18], [3, 16], [4, 9], [5, 5]]);
    const j = () => rng.range(-0.02, 0.02);
    let pal, atmo, band, temp, liquido, suelo, biomas, flora, particulas, clima, sonido, fauna, cieloDia;
    if (vid === 'fuego-hielo') {
      const lavaH = rng.pick([0.03, 0.05, 0.07, 0.9]); // a veces lava magenta
      const iceH = rng.pick([0.55, 0.58, 0.62, 0.72]);
      pal = { a0: 0x120a08, a1: col(lavaH + j(), 1.0, 0.5), a2: col(lavaH + 0.07 + j(), 1.0, 0.62),
        b0: col(iceH, 0.45, 0.55), b1: col(iceH - 0.02, 0.25, 0.9), b2: col(iceH - 0.04, 0.9, 0.42) };
      atmo = col(0.7, 0.4, 0.65); band = [0xdfe6ef, 0x6a7080]; temp = Math.round(rng.range(-20, 35));
      liquido = { tipo: 'lava', color: pal.a1, nivel: 0.2 }; suelo = 'basalto y hielo';
      biomas = ['campos de lava', 'glaciar azul', 'franja de vapor', 'ríos de deshielo'];
      flora = ['liquenes termofilos en la franja']; particulas = ['ceniza', 'nieve'];
      clima = ['tormenta de vapor', 'rayos en la frontera']; sonido = ['siseo de vapor', 'crujido de glaciar'];
      fauna = ['reptantes de la franja templada', 'bandadas que cruzan la niebla'];
      cieloDia = col(0.62, 0.35, 0.55);
    } else if (vid === 'selva-desierto') {
      pal = { a0: col(0.33 + j(), 0.7, 0.13), a1: col(0.28 + j(), 0.65, 0.32), a2: col(rng.pick([0.48, 0.52, 0.8]), 0.9, 0.6),
        b0: col(0.09 + j(), 0.6, 0.5), b1: col(0.11 + j(), 0.55, 0.72), b2: col(0.04, 0.5, 0.38) };
      atmo = col(0.58, 0.45, 0.65); band = [0xf0f2f5, 0x58606a]; temp = Math.round(rng.range(18, 42));
      liquido = { tipo: 'agua', color: 0x1e5a6a, nivel: 0.25 }; suelo = 'tierra de selva y arena';
      biomas = ['selva cerrada', 'mar de dunas', 'franja de lluvia', 'mesetas rojas'];
      flora = ['arboles gigantes', 'helechos', 'cactus en la orilla de la arena']; particulas = ['polen', 'arena'];
      clima = ['lluvia en la frontera', 'tormenta de arena']; sonido = ['lluvia constante', 'viento sobre las dunas'];
      fauna = ['voladores de la selva', 'reptantes de las dunas', 'pastadores'];
      cieloDia = col(0.57, 0.5, 0.6);
    } else if (vid === 'oceano-ceniza') {
      pal = { a0: col(0.62 + j(), 0.75, 0.12), a1: col(0.55 + j(), 0.7, 0.32), a2: col(0.3, 0.5, 0.35),
        b0: col(0.0, 0.0, 0.14), b1: col(0.08, 0.06, 0.42), b2: col(rng.pick([0.02, 0.05, 0.93]), 1.0, 0.5) };
      atmo = col(0.6, 0.25, 0.6); band = [0xe8ecf0, 0x7a8088]; temp = Math.round(rng.range(5, 45));
      liquido = { tipo: 'agua', color: pal.a1, nivel: 0.55 }; suelo = 'ceniza y arena volcánica';
      biomas = ['océano abierto', 'llanura de ceniza', 'costa humeante', 'conos volcánicos'];
      flora = ['manglar en la orilla templada']; particulas = ['ceniza', 'brasas'];
      clima = ['niebla de vapor', 'lluvia caliente']; sonido = ['olas', 'retumbar volcánico'];
      fauna = ['marinos', 'medusas', 'voladores marinos'];
      cieloDia = col(0.58, 0.3, 0.55);
    } else if (vid === 'dia-noche') {
      const dh = rng.pick([0.1, 0.12, 0.08]);
      const nh = rng.pick([0.72, 0.76, 0.8, 0.66]);
      pal = { a0: col(dh, 0.85, 0.45), a1: col(dh + 0.03, 0.9, 0.62), a2: col(dh - 0.05, 0.9, 0.7),
        b0: col(nh, 0.6, 0.06), b1: col(nh, 0.5, 0.22), b2: col(nh - 0.12 + j(), 0.7, 0.8) };
      atmo = col(0.78, 0.5, 0.7); band = [col(0.38, 0.9, 0.65), col(0.8, 0.8, 0.6)]; temp = Math.round(rng.range(-10, 30));
      liquido = null; suelo = 'pradera dorada y cristal oscuro';
      biomas = ['pradera de mediodía eterno', 'llanura de cristal nocturno', 'franja de auroras', 'bosque de luz'];
      flora = ['hierba dorada que brilla', 'flores de luz', 'cristales como juncos']; particulas = ['luciernagas', 'polvo de estrellas'];
      clima = ['auroras perpetuas']; sonido = ['zumbido de abejas', 'silencio estrellado'];
      fauna = ['bandadas doradas', 'flotantes de la noche'];
      cieloDia = col(0.12, 0.6, 0.65);
    } else {
      pal = { a0: col(0.27, 0.45, 0.34), a1: col(0.93 + j(), 0.6, 0.6), a2: col(0.95 + j(), 0.7, 0.8),
        b0: col(0.05 + j(), 0.85, 0.45), b1: col(0.1 + j(), 0.9, 0.5), b2: col(0.0, 0.75, 0.38) };
      atmo = col(0.92, 0.45, 0.75); band = [0xfff0f6, 0x8a7a88]; temp = Math.round(rng.range(8, 24));
      liquido = { tipo: 'agua', color: 0x3a7a9a, nivel: 0.2 }; suelo = 'hierba y hojarasca';
      biomas = ['bosque en flor', 'bosque de otoño', 'franja de viento', 'praderas'];
      flora = ['arboles en flor', 'arboles de hoja roja', 'flores']; particulas = ['hojas', 'polen'];
      clima = ['viento de pétalos', 'lluvia fina']; sonido = ['hojas secas', 'pájaros'];
      fauna = ['pastadores', 'bandadas', 'voladores'];
      cieloDia = col(0.58, 0.45, 0.72);
    }
    // eje de la frontera: inclinado respecto al eje de giro para que siempre se vean las dos caras
    const tiltB = rng.range(0.15, 0.85), azB = rng.range(0, Math.PI * 2);
    const A = [Math.sin(tiltB) * Math.cos(azB), Math.cos(tiltB), Math.sin(tiltB) * Math.sin(azB)];
    const flip = rng.chance(0.5) ? 1 : -1;
    const radioKm = Math.round(rng.range(2800, 10000));
    const rocas = vid === 'fuego-hielo' ? ['agujas de hielo', 'bloques de basalto', 'conos de lava'] : vid === 'selva-desierto' ? ['mesetas rojas', 'arcos de arenisca'] : vid === 'oceano-ceniza' ? ['conos volcánicos', 'rocas negras'] : vid === 'dia-noche' ? ['cristales negros', 'monolitos dorados'] : ['rocas musgosas', 'puentes de piedra'];
    if (civ >= 2) rocas.push(civ >= 4 ? 'torres a ambos lados de la frontera' : 'pueblos de la franja templada');
    if (civ === 1) rocas.push('ruinas de una muralla fronteriza');
    const anchoKm = Math.round(rng.range(80, 400));
    return {
      meta: {
        temperatura: temp,
        gravedad: +rng.range(0.6, 1.4).toFixed(2),
        duracionDia: +rng.range(12, 60).toFixed(1),
        habitabilidad: Math.round(rng.range(18, 55)),
        radioKm,
        civilizacion: civ,
        atmosfera: vid === 'fuego-hielo' ? 'densa y nerviosa: vapor en la frontera, azufre en un lado y escarcha en el otro' : vid === 'dia-noche' ? 'quieta y luminosa, con olor a heno de un lado y a lluvia del otro' : 'respirable en la franja templada, caprichosa en todo lo demás',
        descripcion: [
          'Medio planeta es ' + V.a + ' y el otro medio es ' + V.b + '. Entre ambos corre una frontera ondulada, siempre en el mismo sitio, como la costura de una pelota.',
          'La frontera de {nombre} no se mueve con los días: la dibujó el planeta hace millones de años y la repasa cada tarde con una tormenta.',
          'En {lugar} puedes poner un pie en ' + V.a + ' y otro en ' + V.b + ', y la foto queda estupenda aunque se te congele (o se te queme) media sonrisa.',
          'Visto desde órbita parece una moneda indecisa que no termina de caer de ningún lado.',
          'Una franja de nubes y relámpagos recorre la frontera como una cremallera mal cerrada entre dos mundos que no se hablan.',
          'Los dos hemisferios llevan eras discutiendo quién tiene razón; la franja templada, en medio, se limita a poner el té.',
          'De noche, una de sus caras sigue encendida y la otra guarda silencio, como dos hermanos que comparten habitación.',
        ],
        lugares: ['la Costura', 'el Paso de las Dos Caras', 'la Torre del Equilibrio', 'el Valle Tibio', 'el Mirador Bifronte', 'la Orilla del Vapor', 'el Puente de la Tregua'],
        leyendas: [
          'Dicen que en {lugar} vive un relojero que pone en hora los dos hemisferios, y que por eso uno nunca alcanza al otro.',
          'Cuenta la leyenda que dos gemelos se repartieron el planeta jugando a las cartas; la frontera es la mesa, y todavía no han acabado la partida.',
          'En {lugar} hay una tetera centenaria que hierve con el calor de un lado y se enfría con el viento del otro: el té perfecto, siempre.',
          'Los poetas de la franja afirman que si cruzas {lugar} a medianoche, oyes al fuego y al hielo contarse chistes. Malos, pero chistes.',
          'Una caravana dejó un tablero de damas en la frontera: las fichas blancas se escarchan y las negras se tuestan, y nadie se atreve a mover.',
        ],
        civFrases: [
          'Sus ciudades se alinean a lo largo de la franja templada, como cuentas de un collar que rodea el planeta.',
          'Cada familia tiene dos casas, una a cada lado de la frontera, y se mudan según el humor del día.',
          'Celebran el Día de la Costura con una carrera de relevos que cruza de un hemisferio a otro sin perder el testigo ni la paciencia.',
          'Su cocina es famosa: platos mitad asados, mitad helados, servidos en bandejas que nunca terminan de decidirse.',
          'En la frontera han levantado una muralla que no separa nada: sirve de banco, de mirador y de pista de patinaje.',
        ],
        extras: {
          'Variante': V.nombre,
          'Ancho de la franja': `${fmt(anchoKm)} km`,
          'Hemisferio A': V.a.charAt(0).toUpperCase() + V.a.slice(1),
          'Hemisferio B': V.b.charAt(0).toUpperCase() + V.b.slice(1),
        },
        superficie: {
          caminable: true,
          plataforma: null,
          suelo,
          paleta: [pal.a0, pal.a1, pal.b0, pal.b1, pal.b2],
          rugosidad: +rng.range(0.4, 0.75).toFixed(2),
          relieve: +rng.range(0.3, 0.7).toFixed(2),
          biomas,
          liquido,
          cielo: { dia: cieloDia, horizonte: atmo, noche: col(0.7, 0.5, 0.06), estrellasDeDia: false },
          niebla: { color: band[0], densidad: +rng.range(0.2, 0.45).toFixed(2) },
          luzAmbiente: col(0.7, 0.25, 0.3),
          emisivo: vid === 'selva-desierto' || vid === 'primavera-otono' ? { color: pal.a2, intensidad: 0.25 } : { color: vid === 'dia-noche' ? pal.a1 : vid === 'oceano-ceniza' ? pal.b2 : pal.a1, intensidad: 0.7 },
          flora,
          rocas,
          particulas,
          clima,
          sonido,
          fauna,
          vida: +rng.range(0.15, 0.5).toFixed(2),
        },
      },
      visual: {
        variante: vid,
        pal,
        band,
        A,
        flip,
        wav: [rng.range(0.08, 0.22), rng.int(2, 4), rng.range(0.03, 0.1), rng.int(5, 8)],
        ph: [rng.range(0, 6.28), rng.range(0, 6.28)],
        bandW: rng.range(0.07, 0.12),
        lightning: vid === 'fuego-hielo' || vid === 'selva-desierto' || vid === 'oceano-ceniza' ? 1 : 0,
        aurora: vid === 'dia-noche' ? 1 : 0,
        civColor: vid === 'dia-noche' ? col(0.55, 0.8, 0.72) : rng.pick([col(0.12, 0.95, 0.65), col(0.1, 0.9, 0.62), 0xfff0d8]),
        atmo: { color: atmo, strength: rng.range(0.55, 0.75), shell: 1.1 },
        rings: 0.12,
        spin: rng.range(0.03, 0.07),
        seedOff: [rng.range(-40, 40), rng.range(-40, 40), rng.range(-40, 40)],
      },
    };
  },

  build(v, ctx) {
    const { THREE } = ctx;
    const nivel = ctx.detail.nivel;
    const C = (h) => new THREE.Color(h);
    const P = v.pal;
    const A = new THREE.Vector3(...v.A).normalize();
    const U = new THREE.Vector3(1, 0, 0).cross(A); if (U.lengthSq() < 1e-3) U.set(0, 0, 1).cross(A); U.normalize();
    const W = A.clone().cross(U).normalize();
    const BOUND = /* glsl */`
uniform vec3 uAx;uniform vec3 uUx;uniform vec3 uWx;uniform vec4 uWav;uniform vec2 uPh;uniform float uFlip;
float sideF(vec3 n){
  float th=atan(dot(n,uWx),dot(n,uUx)+1e-7);
  float lat=dot(n,uAx);
  float wob=uWav.x*sin(uWav.y*th+uPh.x)+uWav.z*sin(uWav.w*th+uPh.y);
  return (lat+wob*sqrt(max(1.0-lat*lat,0.0)))*uFlip;
}`;
    const common = {
      uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime,
      uAx: { value: A }, uUx: { value: U }, uWx: { value: W }, uWav: { value: new THREE.Vector4(...v.wav) }, uPh: { value: new THREE.Vector2(...v.ph) }, uFlip: { value: v.flip },
      uSeed: { value: new THREE.Vector3(...v.seedOff) }, uBandW: { value: v.bandW },
    };
    const S = SURF[v.variante], LADO = { A: 'lad>-0.006', B: 'lad<0.006' }; // más allá de ese margen la otra cara no pinta nada
    const FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform vec3 uSeed;uniform int uOct;uniform float uBandW;
uniform vec3 uA0;uniform vec3 uA1;uniform vec3 uA2;uniform vec3 uB0;uniform vec3 uB1;uniform vec3 uB2;
uniform float uCiv;uniform vec3 uCivColor;
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
${ctx.NOISE_GLSL}
${ctx.LIGHT_GLSL}
${ctx.CITY_GLSL}
${BOUND}
vec3 bumpN(vec3 N,vec3 p,float h,float k){
  vec3 dpx=dFdx(p),dpy=dFdy(p);float hx=dFdx(h)*k,hy=dFdy(h)*k;
  vec3 r1=cross(dpy,N),r2=cross(N,dpx);float det=dot(dpx,r1);
  if(abs(det)<1e-14)return N;
  vec3 g=sign(det)*(hx*r1+hy*r2);
  float gl=length(g)/abs(det);
  if(gl>1.2)g*=1.2/gl;
  return normalize(abs(det)*N-g);
}
void main(){
  vec3 n=normalize(vObj);
  float s0=sideF(n);vec3 w=vec3(0.0);
  #define lad (s0+0.025*s1+0.01*s2)
  ${ctx.ruidosGLSL([['s1', 'n*5.0+uSeed'], ['s2', 'n*14.0-uSeed'], ...S.r.map(([a, p, o, t, l]) => [a, p, o, t, LADO[l]])])}
  float s=lad;
  ${ctx.celdasGLSL([...S.v.map(([a, p, l]) => [a, p, l === 'A' ? 's>-0.006' : 's<0.006']), ['vt', 'n*70.0+uSeed', 'uCiv>0.5&&uCiv<2.5']])}
  vec3 cA,eA,cB,eB;float sA,sB,hA,hB;
  {vec3 col,emis;float spec,h;${S.a}
  cA=col;eA=emis;sA=spec;hA=h;}
  {vec3 col,emis;float spec,h;${S.b}
  cB=col;eB=emis;sB=spec;hB=h;}
  float m=smoothstep(-0.006,0.006,s);
  // zonas de transición: quemado / mojado
  float nearA=smoothstep(0.12,0.0,s)*m,nearB=smoothstep(-0.12,0.0,s)*(1.0-m);
  vec3 col=mix(cB,cA,m);vec3 emis=mix(eB,eA,m);float spec=mix(sB,sA,m);float h=mix(hB,hA,m);
  col*=1.0-0.35*nearA-0.25*nearB;
  vec3 N=normalize(vWorldN);
  N=bumpN(N,vWorldPos,h,0.012);
  vec3 L=normalize(uLightDir);vec3 V=normalize(cameraPosition-vWorldPos);
  float lam=max(dot(N,L),0.0);
  float night=nightTerm(normalize(vWorldN),L);
  vec3 H=normalize(L+V);
  float sp=pow(max(dot(N,H),0.0),mix(16.0,90.0,spec))*spec*1.2;
  float fres=fresnelTerm(N,V,5.0);
  vec3 lit=col*(lam*uLightColor+0.018)+uLightColor*sp*step(0.0,dot(N,L))+col*fres*0.08*lam;
  // ciudades en la franja templada, a ambos lados de la frontera
  float temper=smoothstep(uBandW*0.6,uBandW*1.2,abs(s))*smoothstep(uBandW*3.6,uBandW*1.5,abs(s));
  float city=civLights(n,uCiv,uSeed*0.31)*temper*1.4;
  if(uCiv>0.5&&uCiv<2.5){ city+=smoothstep(0.14,0.0,vt.x)*step(0.6,vt.z)*temper*(uCiv-0.5)*0.6; }
  lit+=uCivColor*city*night;
  lit+=emis*(0.55+0.45*night);
  gl_FragColor=vec4(lit,1.0);
  #include <colorspace_fragment>
}`;
    const seg = ctx.detail.seg;
    const geo = ctx.track(new THREE.SphereGeometry(1, seg, seg / 2));
    const mat = ctx.track(new THREE.ShaderMaterial({
      vertexShader: ctx.SPHERE_VERT, fragmentShader: FRAG,
      extensions: { derivatives: true },
      uniforms: {
        ...common, uOct: { value: Math.min(ctx.detail.oct, 6) },
        uA0: { value: C(P.a0) }, uA1: { value: C(P.a1) }, uA2: { value: C(P.a2) }, uB0: { value: C(P.b0) }, uB1: { value: C(P.b1) }, uB2: { value: C(P.b2) },
        uCiv: { value: v.civ }, uCivColor: { value: C(v.civColor) },
      },
    }));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'superficie-bifronte';
    const root = new THREE.Group();
    root.add(mesh);

    // ---------- franja de tormenta (casquete de nubes con relámpagos o auroras) ----------
    const CLOUD_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform vec3 uSeed;uniform float uBandW;
uniform vec3 uCloud;uniform vec3 uCloud2;uniform float uLightning;uniform float uAurora;uniform vec3 uUnder;
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
${ctx.NOISE_GLSL}
${BOUND}
void main(){
  vec3 n=normalize(vObj);
  float s=sideF(n);
  float th=atan(dot(n,uWx),dot(n,uUx)+1e-7);
  ${ctx.ruidosGLSL([['nw', 'n*3.0+uSeed'], ['c', 'n*5.0+uSeed+uAx*uTime*0.01+vec3(uTime*0.012,0.0,0.0)+vec3(0.0,0.0,uTime*0.008)', 4], ['c2', 'n*14.0-uSeed+vec3(uTime*0.02)', 3]])}
  c=c*0.5+0.5;c2=c2*0.5+0.5;
  float w=uBandW*(0.85+0.45*nw);
  float band=smoothstep(w*1.25,w*0.15,abs(s));
  float dens=band*smoothstep(0.28,0.62,c*0.8+c2*0.35);
  vec3 L=normalize(uLightDir);vec3 N=normalize(vWorldN);
  float lam=max(dot(N,L),0.0);
  float night=1.0-smoothstep(-0.15,0.15,dot(N,L));
  vec3 col;float a;
  if(uAurora>0.5){
    float cur=pow(0.5+0.5*sin(th*18.0+uTime*0.25+c*6.0),3.0)*band;
    col=mix(uCloud,uCloud2,smoothstep(0.2,0.8,c2))*(0.5+1.2*cur)*(0.6+0.8*night);
    a=clamp(band*(0.25+0.6*cur)*(0.5+0.5*c),0.0,0.85);
  }else{
    col=mix(uCloud2,uCloud,smoothstep(0.25,0.85,c2))*(lam*1.1+0.05)*uLightColor;
    col+=uUnder*smoothstep(0.0,0.08,s)*0.35*night*band;
    a=clamp(dens*1.4,0.0,0.95);
    if(uLightning>0.5){
      vec3 vc=voronoi(n*9.0+uSeed);
      float slot=floor(uTime*1.7+vc.z*97.0);
      float fl=step(0.965,hash13(vec3(vc.z*31.0,slot,1.7)))*smoothstep(0.45,0.0,vc.x);
      col+=vec3(0.75,0.82,1.0)*fl*band*2.2;
      a=max(a,fl*band*0.9);
    }
  }
  gl_FragColor=vec4(col,a);
  #include <colorspace_fragment>
}`;
    const cGeo = ctx.track(new THREE.SphereGeometry(1.022, Math.max(32, seg * 0.75), Math.max(16, seg * 0.375)));
    const cMat = ctx.track(new THREE.ShaderMaterial({
      vertexShader: ctx.SPHERE_VERT, fragmentShader: CLOUD_FRAG, transparent: true, depthWrite: false,
      uniforms: { ...common, uCloud: { value: C(v.band[0]) }, uCloud2: { value: C(v.band[1]) }, uLightning: { value: v.lightning }, uAurora: { value: v.aurora }, uUnder: { value: C(v.variante === 'oceano-ceniza' ? P.b2 : P.a1) } },
    }));
    const clouds = new THREE.Mesh(cGeo, cMat);
    clouds.name = 'franja-tormenta';
    clouds.renderOrder = 2;
    root.add(clouds);

    // ---------- muro de nubes a lo largo de la frontera (se ve en el limbo) ----------
    const segs = nivel === 'alta' ? 384 : nivel === 'media' ? 220 : 96;
    const wallH = v.aurora ? 0.16 : 0.075;
    const wp = [], wu = [], idx = [];
    for (let i = 0; i <= segs; i++) {
      const th = (i / segs) * Math.PI * 2;
      // punto de la frontera: lat tal que lat + wob*sqrt(1-lat²) = 0  ->  lat = -wob/sqrt(1+wob²)
      const wob = v.wav[0] * Math.sin(v.wav[1] * th + v.ph[0]) + v.wav[2] * Math.sin(v.wav[3] * th + v.ph[1]);
      const lat = -wob / Math.sqrt(1 + wob * wob);
      const cl = Math.sqrt(1 - lat * lat);
      const d = U.clone().multiplyScalar(Math.cos(th) * cl).addScaledVector(W, Math.sin(th) * cl).addScaledVector(A, lat).normalize();
      for (let k = 0; k < 2; k++) { const r = 1.0 + k * wallH; wp.push(d.x * r, d.y * r, d.z * r); wu.push(i / segs, k); }
      if (i < segs) { const b = i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    }
    const wGeo = ctx.track(new THREE.BufferGeometry());
    wGeo.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
    wGeo.setAttribute('uv', new THREE.Float32BufferAttribute(wu, 2));
    wGeo.setIndex(idx);
    const wMat = ctx.track(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: v.aurora ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime, uCloud: { value: C(v.band[0]) }, uCloud2: { value: C(v.band[1]) }, uAurora: { value: v.aurora }, uSeed: common.uSeed },
      vertexShader: /* glsl */`
varying vec2 vUv;varying vec3 vWN;varying vec3 vWP;
void main(){vUv=uv;vWN=normalize(mat3(modelMatrix)*normalize(position));vec4 w=modelMatrix*vec4(position,1.0);vWP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform vec3 uCloud;uniform vec3 uCloud2;uniform float uAurora;uniform vec3 uSeed;
varying vec2 vUv;varying vec3 vWN;varying vec3 vWP;
${ctx.NOISE_GLSL}
void main(){
  float x=vUv.x*90.0;float y=vUv.y;
  float puff=fbm(vec3(x*0.35,y*2.2-uTime*0.05,uSeed.x*0.1),4)*0.5+0.5;
  float top=smoothstep(1.0,0.25+0.45*puff,y);
  vec3 L=normalize(uLightDir);
  float lam=max(dot(normalize(vWN),L),0.0);
  vec3 col;float a;
  if(uAurora>0.5){
    float cur=pow(0.5+0.5*sin(x*0.9+uTime*0.3+puff*5.0),2.0);
    col=mix(uCloud,uCloud2,y)*(0.4+1.1*cur);
    a=top*smoothstep(0.0,0.15,y)*(0.25+0.5*cur);
    col*=a;a=1.0;
  }else{
    col=mix(uCloud2,uCloud,y*0.6+puff*0.5)*(0.06+0.95*lam)*uLightColor;
    a=top*smoothstep(0.0,0.06,y)*smoothstep(0.2,0.55,puff+0.25)*0.95;
  }
  gl_FragColor=vec4(col,a);
  #include <colorspace_fragment>
}`,
    }));
    const wall = new THREE.Mesh(wGeo, wMat);
    wall.name = 'muro-de-nubes';
    wall.renderOrder = 3;
    root.add(wall);

    return { root, mesh };
  },
};
