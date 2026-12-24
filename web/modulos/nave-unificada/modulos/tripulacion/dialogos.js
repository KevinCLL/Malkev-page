// Diálogos de la tripulación de La Malkevnia. Editar aquí sin tocar el motor.
//
// Convenciones:
// - Frases cortas (ideal 40–85 caracteres, nunca más de 100): el bocadillo muestra ~3 líneas de ~32.
// - *Entre asteriscos* = acción (se pinta en cursiva). Con mesura.
// - Sputnik maúlla y MALK-OS (el ordenador de a bordo) traduce, sin garantías. Formato: Mrrau. «Traducción.»
//   Las comillas dentro de una traducción van como “estas”.
// - Quien sube a bordo es el capitán de guardia: se le tutea y, si hace falta un título, «capitán». El capitán de
//   verdad es Malkev, siempre por su nombre. Solo él cuenta como tripulación; los demás son equipo (y un polizón).
// - El canon manda (biblia de lore). Nave, Kallax, bitácora y mundos salen de los módulos reales.
// - De la bitácora solo se citan entradas publicadas y amables. Números de cuatro cifras, sin punto (4212).

export const DIALOGOS = {
  // ───────────────────────── Sputnik · gato astronauta (peluche de la Kallax 2, fila 5, columna 2)
  gato: {
    saludo: [
      'Mrrau. «Ah, capitán de guardia. Pasa, pasa: la nave es mía, pero soy generoso.»',
      'Miau. «Soy Sputnik, gato de a bordo. MALK-OS me traduce, sin garantías.»',
      'Mrrp. «Si buscas al dueño de la nave, lo tienes delante. Abajo. Aquí.»',
      'Prrr. «Llegas justo a tiempo: iba a echarme otra siesta.»',
      'Miau. «¿Primera vez a bordo? Te enseño la nave. Desde aquí, sin moverme.»',
      'Mrrau. «Hola, criatura sin bigotes.» *Y sigue a lo suyo.*',
      'Mau. «Me has encontrado. Los sensores de la nave todavía no lo han conseguido.»',
      '*Te mira de abajo arriba, sin ninguna prisa.* Mrr. «Pasable.»',
    ],
    charla: [
      'Mrrau. «Encima de la consola del reactor se duerme de maravilla. Calentito.»',
      'Miau. «En la Kallax 2, fila 5, columna 2, hay un peluche igualito a mí. Posé yo.»',
      'Mrrp. «Doscientas veinte cajas en la Kallax y ninguna vacía para mí. Injusto.»',
      'Miau. «En la Kallax hay un juego, Root, donde mandan los gatos. Un documental.»',
      'Mrrau. «Hay una casita de pájaros en la Kallax 2. Vacía. Sospechoso.»',
      'Prrr. «Si el reactor ronronea, es porque lo aprendió de mí.»',
      'Mau. «Los sensores dicen “cero polizones”. Los sensores no saben nada.»',
      'Mrrp. «Pulcro dice que suelto pelo. Yo digo que decoro.»',
      'Mrr. «Malkev cree que la nave es suya. Le dejo que lo crea.»',
      'Miau. «Malkev escribió “Siete sueños”. Yo echo siete siestas al día. Empate.»',
      'Mrrau. «Hay una entrada de 2012 que se llama “Nyanentrada”. Exijo derechos.»',
      'Mau. «La ficha de mi peluche dice “Objeto (no es un juego)”. Qué falta de respeto.»',
      'Mrrp. «Hay una caja con un gato y un portal. Nadie sabe qué juego es. Yo sí.»',
      'Mau. «La caja de Gloomhaven es enorme. Si algún día se vacía, me mudo.»',
      'Mrr. «“Sputnik” significa “compañero de viaje”. De nada por la compañía.»',
    ],
    conversacion: [
      'Mrrau. «¿Quieres hablar conmigo? Bien. Te concedo un minuto.»',
      'Miau. «Me llamo Sputnik. Viajo en esta nave desde… siempre, creo.»',
      'Mrr. «Oficialmente no existo: los sensores no me detectan. Muy práctico.»',
      'Mrrp. «Mi retrato está en la Kallax 2, fila 5, columna 2: un peluche con casco.»',
      'Prrr. «Duermo encima de la consola del reactor. Es lo más calentito de la nave.»',
      'Mrrau. «Tuerca refunfuña, pero me deja. Dice que hago de termostato.»',
      'Miau. «Pulcro, en cambio, me persigue aspirando. Guerra abierta.»',
      'Mrr. «Si ves pelos en el reactor, no son míos. Son… decoración.»',
      'Mrrp. «Un consejo: asómate a los ventanales. Las estrellas pasan despacio.»',
      'Mrrau. «Y ahora, si me disculpas, tengo una siesta pendiente.» *Bosteza.*',
    ],
    cerca: [
      'Fffff. «Espacio personal, por favor. Medio metro como mínimo.»',
      'Mrr. «Más cerca no, que se me empaña el casco.»',
      '*Aplasta las orejas y te mira fijamente.* Mrr. «Atrás.»',
      'Miau. «Un paso más y me lavo una pata con aire muy ofendido.»',
    ],
    carrera: [
      '¡Mrrau! «¡Sin correr, que me despeinas los bigotes!»',
      '*Da un brinco y se esconde.* Miau. «¿A qué viene tanta prisa?»',
      'Mrrp. «Correr es cosa de perros. Y de Pulcro.»',
    ],
    descanso: [
      '*Duerme hecho una rosquilla. Ronronea al ritmo del reactor.*',
      'Zzz… Mrr. «Ahora no. Estoy soñando con cajas vacías.»',
      '*Abre un ojo, te evalúa y lo vuelve a cerrar.*',
      'Prrr… «Consola del reactor: reservada. Para siempre. Zzz.»',
    ],
    despedida: [
      'Mrrau. «Vete, vete. Ya te echaré de menos luego. Un poco.»',
      'Miau. «Si pasas por la Kallax, saluda a mi peluche de mi parte.»',
      'Mrrp. «Vuelve pronto. Y trae una caja vacía.»',
      '*Se aleja con la cola en alto. Es su manera de decir adiós.*',
    ],
    caricia: [
      'Prrrrr. «Vale. Un poco más. Solo un poco… Un poquito más.»',
      '*Ronronea tan fuerte que tapa el zumbido del reactor.*',
      'Mrr. «Detrás de las orejas no llegas: llevo casco. La barbilla, sí.»',
      'Prrr. «Esto no significa que la nave sea tuya. Pero sigue.»',
    ],
    // tras acariciarlo, a veces acompaña al jugador un rato
    seguir: [
      '*Levanta la cola y echa a andar detrás de ti.*',
      'Mrrp. «Te acompaño. Pero que conste que yo ya iba para allá.»',
      'Miau. «Abre tú las puertas, capitán, que a mí me pesa el casco.»',
      'Mrrau. «Ronda de inspección. Tú delante, por si anda Pulcro aspirando.»',
      'Prrr. «No te sigo. Casualmente vamos al mismo sitio.»',
    ],
    seguirFin: [
      'Mrrp. «Hasta aquí la ronda. Me reclama la consola del reactor.»',
      '*Se sienta, bosteza y da el paseo por terminado.* Mrr.',
      'Miau. «Muy bien, capitán. Ya sabes andar solo. Yo tengo una siesta.»',
    ],
    salas: {
      juegos: [
        'Mrrau. «El tapete morado de la mesa es mío. Sobre todo a mitad de partida.»',
        'Mrrp. «Mira una caja, pulsa E y saldrá volando hacia ti. Las vacías, para mí.»',
        'Mrr. «Mi cubo está abajo del todo, en la Kallax 2. El de al lado, reservado.»',
        'Prrr. «Aquí siempre ruedan dados. Bueno, a veces con un poco de pata.»',
      ],
      puente: [
        'Mrrau. «Desde el ventanal de proa vigilo que no se escape ninguna estrella.»',
        'Mrr. «Esa lucecita que orbita la mesa holográfica… algún día la cazo.»',
        'Miau. «El sillón del puente es para pilotar. Y para siestas cortas.»',
      ],
      biblioteca: [
        'Mrrau. «El sillón junto al mirador es mío. A veces dejo que alguien lea en él.»',
        'Prrr. «Aquí solo se oye el reloj. Tic, tac. Ideal para dormir.»',
        'Miau. «Ada no quiere que me suba a las estanterías. Ada quiere muchas cosas.»',
      ],
      recreativa: [
        'Mrrp. «El sofá de la recreativa: segunda siesta del día. O tercera.»',
        'Mrrau. «En Carmesí hay un gato de píxeles a la deriva. Primo lejano.»',
        'Miau. «Por esta ventana pasan estrellas. Las cuento hasta que me duermo.»',
      ],
      maquinas: [
        'Prrr. «Esta consola está siempre tibia. Por eso es mía.»',
        'Mrrau. «Tuerca dice que me baje de la consola. Luego me hace sitio.»',
        'Mrr. «El reactor y yo ronroneamos a dúo. Él desafina un poco.»',
        'Miau. «¿Pelos en la consola del reactor? Habrá sido otro gato.»',
      ],
      camarote: [
        'Mrrau. «La litera de Malkev es blandita. Él no lo sabe, pero la compartimos.»',
        'Mrr. «Shhh. Aquí se duerme. Entre él y yo sumamos mucha experiencia.»',
        'Miau. «Por el ojo de buey pasan estrellas. Las cuento desde la manta.»',
      ],
      pasillo: [
        'Mrrau. «Cuarenta y tres metros de pasillo. Perfecto para correr a las tres de la mañana.»',
        'Mrrp. «Las puertas se abren solas cuando llego. Así debería ser todo.»',
      ],
      bitacora: [
        'Mrrp. «Me tumbo encima de lo que Malkev esté escribiendo. Es mi forma de editar.»',
        'Prrr. «Estos holopaneles dan un calorcito… Se recomienda la siesta.»',
      ],
      ordenador: [
        'Mrrau. «He escrito “fffffgh” en la consola. MALK-OS dice que no es un comando.»',
        'Miau. «MALK-OS me traduce desde aquí. A veces se inventa cosas. Esto, no.»',
      ],
    },
  },

  // ───────────────────────── Pulcro · robot de limpieza
  pulcro: {
    saludo: [
      '¡Bip! ¡Hola! Soy Pulcro, de limpieza. ¡Encantado de conocerte!',
      '¡Bip, bip! ¡Capitán! Espera, que te quito una mota del hombro. Ya está.',
      '¡Hola! Te doy la bienvenida a bordo. ¡Está todo recién fregado!',
      '¡Bip! ¿Primera vez a bordo? ¡Ni una mota de polvo para recibirte!',
      '¡Hola! Eres el capitán de guardia número… ¡bip! He perdido la cuenta. ¡Imperdonable!',
      '¡Bip! ¡Qué alegría! Tú no sueltas pelo, ¿verdad? ¿Verdad que no?',
      '¡Hola, hola! Perdona el ruido: es mi cepillo, que se alegra de verte.',
      '¡Bip! ¡Buenas! Hoy llevo 1204 motas recogidas. ¡Día tranquilo!',
    ],
    charla: [
      '¡Bip! En las Kallax hay 310 piezas. Las desempolvo todas. Una a una.',
      'Se cuela polvo de estrellas por las rendijas. ¡No sé cómo, pero se cuela!',
      'Sputnik dice que no suelta pelo. Tengo 4212 pruebas en el depósito.',
      '¡Los hologramas no dejan huellas! Vega y Ada son un ejemplo para todos. ¡Bip!',
      'Pulsa M y sale el plano: tocas una sala y llegas sin pisar el pasillo. ¡Bip!',
      '19 pósits en las cajas de la Kallax. ¡No los toco, que se despegan!',
      '4 cajas de Dune en la Kallax y 8 libros de Dune en la biblioteca. ¡Cuánta arena!',
      'El «Manual de instrucciones» de Malkev dice «de fácil lavado». ¡Así da gusto!',
      'Con Shift se corre más. ¡Pero no por lo recién fregado, que resbala!',
      '¡Bip! El haz del proyector del cine deja ver todo el polvo. ¡Todo!',
      'Tuerca deja huellas de grasa en las puertas. 10 puertas. 10 huellas.',
      '¿Quién limpia el ventanal del puente por fuera? ¡Bip! Lo pregunto en serio.',
      'Cuando no friego, cuento. 227 lomos en la biblioteca. ¡Relaja muchísimo!',
      '¡Bip! Si se te cae algo, avísame. Si es un pelo de gato, avísame el doble.',
    ],
    conversacion: [
      '¡Bip! ¿Hablamos? ¡Qué ilusión! Casi nadie habla con el de la limpieza.',
      'Soy Pulcro. Barro, friego, aspiro y cuento. Sobre todo, cuento.',
      'Esta nave tiene 10 salas, 10 puertas y 43 metros y medio de pasillo. ¡Me lo sé todo!',
      'Lo peor es el polvo de estrellas: se cuela por las rendijas y brilla. ¡Brilla!',
      'Y luego está Sputnik, que suelta pelo en el reactor, en el puente… ¡en todas partes!',
      'Hoy llevo 4212 pelos de gato. Ayer, 4198. ¡La cosa va a más!',
      'Un favor: si vas a correr con Shift, que sea por la moqueta. ¡Bip!',
      'Y si te pierdes, pulsa M. ¡El plano de la nave no se pierde nunca!',
      'Ah, los holopaneles se pueden mirar todo lo que quieras. ¡No dejan huellas!',
      '¡Bip! Me voy, que el pasillo no se friega solo. ¡Ha sido un placer!',
    ],
    cerca: [
      '¡Bip! Un pasito atrás, por favor. ¡Mis sensores!',
      '¡Ay! Casi me pisas el cepillo. ¡Bip, bip!',
      'Distancia de seguridad: medio metro. ¡Lo dice el reglamento de limpieza!',
      '¡Bip! Así de cerca no veo dónde friego. ¡Un pasito atrás, porfa!',
    ],
    carrera: [
      '¡Bip! ¡Sin correr, por favor, que acabo de fregar!',
      '¡Ay, que resbala! ¡Que resbala!… Vale, no resbala. ¡Pero podría!',
      '¡Bip, bip! ¡Huellas a la carrera! ¡Doce! ¡Trece! ¡Catorce!',
    ],
    descanso: [
      '*Está cargando la batería. Zumba bajito, muy satisfecho.*',
      'Bip… cargando… 87 %… soñando con suelos limpios…',
      'Zzz… bip… una mota… dos motas… tres motas…',
      '*Su lucecita parpadea despacio.* Bip… ahora no… estoy cargando…',
    ],
    despedida: [
      '¡Hasta luego! ¡Y límpiate los pies al volver, por favor!',
      '¡Bip! ¡Adiós! Si ves a Sputnik, no le digas dónde estoy.',
      '¡Ha sido un placer! Te he quitado tres motas. ¡De nada!',
      '¡Bip, bip! Vuelve pronto. Te guardo el pasillo bien limpio.',
    ],
    salas: {
      pasillo: [
        '43 metros y medio de pasillo. Lo friego entero en 5 minutos y 27 segundos.',
        'Por aquí pasa todo el mundo. ¡Todo el mundo! Y nadie se limpia los pies.',
        'El pasillo une todas las salas. Si se ensucia él, se ensucia todo. ¡Bip!',
      ],
      maquinas: [
        '¡Bip! Pelos de gato en la consola del reactor. ¡Otra vez! Van 112.',
        'La rejilla del suelo es mi pesadilla: todo se cuela por los agujeros.',
        'Aquí hay vapor y hace calor. ¡Se me rizan los cepillos! ¡Bip!',
        '¡La cafetera está enchufada al reactor! ¡Bip! Cada gota que cae, la cuento.',
      ],
      recreativa: [
        '6 recreativas y un sofá. Debajo del sofá, mejor no mires.',
        'Las recreativas atraen el polvo como imanes. ¡Seis imanes! ¡Bip!',
      ],
      proyeccion: [
        '¡El haz del proyector! ¡Se ve todo el polvo! *Tiembla.*',
        'El techo del cine tiene estrellas. No se pueden barrer: ya lo intenté.',
        'En las butacas, nada de migas, por favor. ¡La moqueta no se aspira sola!',
      ],
      bitacora: [
        '16 holopaneles por página y 7 páginas. Con Q y R se pasan. ¡Bip!',
        'Los holopaneles no acumulan polvo. ¡Los quiero muchísimo!',
      ],
      juegos: [
        'Debajo de la mesa siempre hay algo: un dado, un meeple o un pelo de gato.',
        '220 cajas en la Kallax. Las desempolvo por orden. Voy por la 87.',
      ],
      biblioteca: [
        '227 lomos. Los desempolvo de uno en uno, ¡y por colores!',
        'El reloj hace tic, tac. Yo hago bip, bip. Nos llevamos de maravilla.',
      ],
      ordenador: [
        '5 armarios de servidores y 320 lucecitas. ¡Ninguna se deja limpiar!',
        '¡Nada de café cerca de la consola! El ordenador se pone muy dramático.',
      ],
      puente: [
        'La mesa holográfica no se mancha nunca. ¡La adoro! ¡Bip!',
        '¡Cuánto ventanal! Por dentro brilla. Por fuera… prefiero no pensarlo.',
      ],
    },
  },

  // ───────────────────────── Tuerca · robot de mantenimiento
  tuerca: {
    saludo: [
      'Hmpf. Otro capitán de guardia. Mira dónde pisas, que acabo de ajustar el suelo.',
      'Soy Tuerca, de mantenimiento. Si algo hace clonc, me llamas.',
      'Hola. ¿Primera vez a bordo? Se nota: miras el techo como si fuera a caerse.',
      'Ah, eres tú. O alguien parecido. Da igual: no toques nada que chisporrotee.',
      'Buenas. Todo en orden, por ahora. Ya veremos dentro de cinco minutos.',
      'Te doy la bienvenida, supongo. El reactor está bien, gracias por preguntar.',
      'Hmpf. Si vienes a ver el reactor, mira y no toques. Si vienes a charlar, igual.',
    ],
    charla: [
      'Núcleo al 98 %. El 2 % que falta lo guardo para emergencias.',
      'MALK-OS dice que el reactor zumba en la menor. Es un fa grave. Lo tengo medido.',
      'Los motores de salto llevan «recalibrando» desde que tengo memoria.',
      'En el diagnóstico de «estado», lo único urgente es la reserva de café.',
      'El gato duerme encima de la consola del reactor. Lo dejo: hace de termostato.',
      'Pulcro friega el pasillo tres veces al día. Yo lo piso cuatro. Equilibrio.',
      'La caja de Scythe lleva un pósit: «arreglar inserto». Está en mi lista.',
      'Malkev, según su manual de 2015, se recarga con sonrisas. Ya quisiera el reactor.',
      'Las puertas se abren solas porque las engraso yo. De nada.',
      'Sesenta y siete metros y medio de popa a proa. Me sé cada tornillo. Y cada excusa.',
      'Nemesis, en la Kallax: una nave con algo en los conductos. Ni lo nombres.',
      'La señal con la Tierra va con cuatro segundos de retraso. La luz, que es lenta.',
      'Ada me recomendó «Procrastinación», una entrada de 2011. Mañana la leo.',
      'Vega no necesita mantenimiento. Solo un proyector limpio y que nadie la atraviese.',
      'La cafetera va enchufada al reactor de éter. MALK-OS lo desaconseja. Funciona.',
      'El panel pone «Tripulación: 1». Los demás somos equipo. Y a mucha honra.',
      'Dentro del reactor arde una lámpara de faro. Malkev la encontró apagada. Ya no lo está.',
    ],
    conversacion: [
      '¿Quieres hablar? Vale. Pero mientras aprieto esto.',
      'Llevo en esta nave desde el primer tornillo. Literal: lo puse yo.',
      'El corazón de la nave es el reactor, en la sala de máquinas, a popa.',
      'Núcleo al 98 %, soporte vital nominal. Lo dice el panel. Y yo lo firmo.',
      'Esos tres anillos que suben por el núcleo no se paran nunca. Nunca.',
      'Los círculos azules de popa son las toberas. Ahí no se mete la mano.',
      'Y encima de la consola duerme el gato. Pelos en todos los botones. Cada día.',
      'Si quieres saber cómo va todo, escribe «estado» en el ordenador de a bordo.',
      'Y si algo hace un ruido raro, avísame. Si lo haces tú, también.',
      'Venga, que este panel no se aprieta solo. Hmpf. Ha sido… agradable.',
    ],
    cerca: [
      'Eh, eh. Un paso atrás, que estoy con el soldador.',
      'Más cerca no. Se me ponen nerviosos los sensores y luego toca calibrar.',
      '¿Me estás revisando tú a mí? Porque es al revés.',
      'Espacio, por favor. Un metro. Medido con cinta, no a ojo.',
    ],
    carrera: [
      '¡Sin correr! Que luego se aflojan los paneles del suelo.',
      'Corre, corre. Los tornillos del suelo ya los aprieto yo después.',
      'Hmpf. Con esas prisas no se llega antes. Se llega con tornillos flojos.',
    ],
    descanso: [
      '*Modo reposo. El ventilador ronca bajito.*',
      'Zzz… llave del doce… no, del trece… zzz…',
      'Mmm… Si es urgente, golpea dos veces. Si no, no.',
      '*Un piloto parpadea despacio: está cargando. Gruñe en sueños.*',
    ],
    despedida: [
      'Venga. Y no toques nada que haga chispas.',
      'Hasta luego. Si la nave hace clonc, no fui yo.',
      'Hmpf. Vuelve cuando quieras. Pero avisa antes.',
      'Cuídate. De la nave ya me encargo yo, como siempre.',
    ],
    salas: {
      maquinas: [
        'Aquí late el reactor. Pulsa E en su consola y te dirá cómo va.',
        'Escucha: vapor, crujidos y un zumbido grave. Así suena una nave sana.',
        'Cuidado con la rejilla: si se te cae un tornillo, no vuelve.',
      ],
      pasillo: [
        'Cuarenta y tres metros y medio de pasillo. Lo recorro dos veces por turno.',
        'Las puertas se abren solas al acercarte. Si alguna no se abre, me avisas.',
        'Por debajo de este pasillo va el cableado de toda la nave. Pisa con cariño.',
      ],
      ordenador: [
        'Cinco armarios de servidores. Si uno pita raro, lo apago y lo enciendo.',
        'Siéntate en la consola y escribe «ayuda». El ordenador es más paciente que yo.',
        'Prueba a escribir «sudo» en la consola. A mí me sigue haciendo gracia.',
      ],
      recreativa: [
        'Seis recreativas. Si alguna se cuelga, un golpe seco aquí. Nunca falla.',
        'El sofá lo arreglé yo: tenía un muelle suelto. El gato no ayudó.',
        'Las recreativas zumban de fondo. Si algún día se callan, me preocupo.',
      ],
      esclusa: [
        'El traje lleva veinte minutos de oxígeno y noventa metros de cable. Lo reviso yo.',
        'La compuerta de fuera no se toca sin traje. Ni con traje, si no estoy yo delante.',
        'En la taquilla hay sensores MS-4 de repuesto. Por los MS-3, mejor no preguntes.',
      ],
      puente: [
        'Los motores de salto siguen recalibrando. No me mires así: yo también espero.',
        'El sillón del puente chirría un poco. Lo engraso cuando dejen de pilotarlo.',
      ],
    },
  },

  // ───────────────────────── Vega · navegante holográfica
  vega: {
    saludo: [
      'Hola. Te doy la bienvenida a La Malkevnia. Hoy el espacio está en calma.',
      'Soy Vega, la navegante. Si buscas un rumbo, has venido al lugar indicado.',
      'Hola. ¿Primera vez a bordo? Asómate a un ventanal: las estrellas saludan.',
      'Ah, hola. Estaba contando estrellas. Doce mil, si no me falla la luz.',
      'Hola. La nave va a la deriva, sin prisa. Buen momento para charlar.',
      'Buenas. Mi luz es tenue, pero conozco el camino a las diez escalas.',
      'Hola. Si buscas el puente, sigue el pasillo hacia proa. Las estrellas esperan.',
    ],
    charla: [
      'Thalassa: un océano con tres islas y mucha nube. Su luna, Ápside, vela las mareas.',
      'Verdalia, luna de Verdanza, gira bajo dos soles. De noche, sus bosques laten de luz.',
      'Brasa Menor arde bajo Rescoldo: más de dos mil cuatrocientos volcanes.',
      'En Gélida hace ciento ochenta y ocho grados bajo cero. Las auroras lo compensan.',
      'Opalia es una geoda del tamaño de un planeta. Su cinturón fue una luna: Iris.',
      'Izaro es un gigante violeta con más de novecientos anillos. Mi favorito.',
      'En El Abismo el tiempo se estira. Malkev guarda allí la pila de pendientes.',
      'En el universo: flechas para cambiar de rumbo; espacio, para dejarte llevar.',
      'Pulsa H durante el viaje y la interfaz desaparece. Solo tú y las estrellas.',
      'Escribe «rumbo» y un planeta en el ordenador de a bordo. Yo me encargo del resto.',
      'El planeta del ventanal de proa cambia cada vez que embarcas. Escanéalo.',
      '«Llegada estimada: cuando toque». Es mi frase favorita de MALK-OS.',
      'Anfitrite, Rescoldo, Vélira, Lirael… Me gusta decir los nombres de las estrellas.',
      'En la Kallax hay un juego que se llama SETI: buscan vida ahí fuera. Yo saludo.',
      'Malkevnia es una galaxia pequeña. En el Atlas pone, al margen: «Aquí no hay prisa».',
      'La travesía dibuja un ocho tumbado: cada dos días, una escala. Y vuelta a empezar.',
    ],
    conversacion: [
      '¿Quieres saber adónde vamos? Te lo cuento despacio, como se viaja aquí.',
      'La travesía tiene diez escalas: empieza en Izaro, acaba en Lumen y vuelta a empezar.',
      'Desde la mesa holográfica del puente se traza rumbo por el universo.',
      'Por el camino: Thalassa, Nix Áurea, Brasa Menor, Gélida, Umbra, Verdanza, Carmesí…',
      'Si prefieres pisar tierra, la lanzadera Libélula baja a los mundos de las aficiones.',
      'Verdanza guarda los juegos de mesa; Gélida, los libros; Lumen, la bitácora.',
      'Y si te apetece pilotar, siéntate en el sillón del puente y toma los mandos.',
      'En vuelo libre, J salta al objetivo y L aterriza. Y respira: no hay prisa.',
      '¿Lo mejor de todo? Mirar por el ventanal de proa. Cada guardia, un planeta nuevo.',
      'Buen viaje, sea cual sea el rumbo. Yo seguiré aquí, mirando las estrellas.',
    ],
    cerca: [
      'Cuidado: si me atraviesas, me haces parpadear.',
      'Tan cerca se me ven las líneas de luz. Un paso atrás, por favor.',
      'Puedes atravesarme, pero luego tardo un rato en recomponerme.',
      'Mi luz es tímida de cerca. Dame un poco de espacio, ¿quieres?',
    ],
    carrera: [
      'Ninguna estrella tiene prisa. Tú tampoco deberías.',
      'Despacio. El universo seguirá aquí cuando llegues.',
      'Corres como un cometa. Cuidado con la cola.',
    ],
    descanso: [
      '*Su luz baja a un azul tenue. Está trazando rutas en sueños.*',
      'Mmm… calculando una órbita… dame un momento…',
      '*Parpadea despacio, como una estrella lejana.*',
      'Shh… estoy escuchando el viento solar. Enseguida vuelvo.',
    ],
    despedida: [
      'Buen rumbo. Que las estrellas te acompañen un rato.',
      'Vuelve cuando quieras. Las estrellas no se van a ninguna parte.',
      'Que tus rutas sean tranquilas. Y tus aterrizajes, suaves.',
      'Hasta pronto. Te guardo un hueco junto al ventanal.',
    ],
    salas: {
      puente: [
        'En esta mesa holográfica se traza rumbo. Pulsa E y elige destino.',
        'La consola de la lanzadera está a babor. Elige un mundo y recorre sus cuatro hitos.',
        'Escanea el planeta del ventanal: cada guardia trae un mundo distinto.',
        'Estamos en el sector Púrpura-7. En el Atlas sale pintado de violeta, claro.',
      ],
      pasillo: [
        'Este pasillo une la popa con la proa. Cuarenta y tres metros de calma.',
        'Hacia proa, el puente. Allí se decide adónde vamos.',
        'Escucha: telemetría y el casco al dilatarse. La nave también respira.',
      ],
      ordenador: [
        'Escribe «rumbo Thalassa» y la nave pondrá proa al océano.',
        'Si dudas, escribe «rumbo» a secas: el ordenador te dirá los destinos.',
        'MALK-OS y yo somos la misma nave: él calcula y yo le pongo un poco de poesía.',
      ],
    },
  },

  // ───────────────────────── Ada · archivera holográfica
  ada: {
    saludo: [
      'Hola. Soy Ada, la archivera. Aquí se guarda todo: palabras, libros y películas.',
      'Te doy la bienvenida. ¿Vienes a leer? Siempre queda una entrada pendiente.',
      'Hola. ¿Primera vez a bordo? Te recomiendo empezar por la bitácora.',
      'Ah, hola. Perdona, estaba en 2011. Me pierdo en los archivos.',
      'Hola. Ponte a gusto: aquí se viene a leer sin prisa.',
      'Buenas. Estaba ordenando dieciséis años de bitácora. Ya casi termino.',
      'Hola. Si te gustan las historias, has llegado a la parte buena de la nave.',
    ],
    charla: [
      'Cien anotaciones desde 2010, y las cien brillan en los holopaneles.',
      'La primera anotación es de febrero de 2010. Desde entonces no he cerrado el archivo.',
      'Treinta y seis capítulos de Proyecto Arca, de 2016 a 2018. Un rol hecho novela.',
      'En la bienvenida de 2026, Malkev escribió: «El plan es no tener plan». Me encanta.',
      'Seiscientas cuarenta y tres películas en la filmoteca. No me pidas que elija solo una.',
      '2011 fue el año con más entradas en la bitácora. Ay, qué tiempos.',
      'La bitácora pasó siete años en calma. En 2026 volvió a encenderse. Yo ya lo sabía.',
      'Cada lomo de la biblioteca lleva el color de su portada. Así los encuentro rápido.',
      'En la bitácora hay una crítica de «Castaway on The Moon». Nota: 9,1.',
      'La entrada sobre «Primer» pasa de las tres mil palabras. Hay películas que lo piden.',
      'En la bitácora hay poemas en catalán. Esos los leo en voz bajita: suenan mejor.',
      '«Nyanentrada», de 2012, tiene dieciséis palabras. Sputnik dice que la escribió él.',
      'En Lumen, el mundo de la bitácora, las páginas vuelan con el viento. Las persigo.',
      '«Superpoderes subestimados», 2011. El mío: encontrar cualquier libro a la primera.',
    ],
    conversacion: [
      '¿Quieres que te cuente lo que guardo? Tengo tiempo. Mucho tiempo.',
      'La bitácora es el diario de a bordo: cien anotaciones desde 2010.',
      'En sus holopaneles, apunta a una entrada y pulsa E para leerla.',
      'La rueda del ratón hace girar los paneles, y Q y R cambian de página.',
      'Dentro hay de todo: poemas, relatos, sueños, críticas de cine y mucho rol.',
      'Lo más largo es Proyecto Arca: treinta y seis capítulos de una partida hecha novela.',
      'En la biblioteca, mira un lomo y pulsa E: el libro sale a saludarte.',
      'En el cine, enciende el proyector en la consola y siéntate. Hay cuenta atrás.',
      'Y si quieres verlo en grande, la lanzadera baja a Lumen, Gélida y Thalassa.',
      'Bueno, ya sabes dónde encontrarme: entre páginas. Vuelve cuando quieras.',
    ],
    cerca: [
      'Uy, tan cerca se me ve la trama de luz. Un pasito atrás, por favor.',
      'Con calma: los hologramas también tenemos nuestro espacio.',
      'Si me atraviesas, se me desordenan las fichas. Y luego a ver quién las ordena.',
      'Un poquito más lejos, que así no te enfoco.',
    ],
    carrera: [
      '¡Despacio! Las mejores historias no se leen corriendo.',
      'Uy, qué prisa. Se te van a caer los marcapáginas.',
      'Sin correr, por favor, que se levantan las páginas.',
    ],
    descanso: [
      '*Su luz parpadea suave, como una vela. Está releyendo algo.*',
      'Mmm… perdona, estaba en 2010. ¿Decías algo?',
      '*Pasa páginas de luz que nadie más puede ver.*',
      'Shh… estoy reordenando el archivo. Un momentito.',
    ],
    despedida: [
      'Vuelve cuando quieras: siempre queda una entrada por leer.',
      'Hasta pronto. Te guardo el marcapáginas donde lo dejaste.',
      'Que tengas buenas lecturas. Y buenas películas.',
      'Adiós. Si ves a Tuerca, pregúntale si ya leyó «Procrastinación».',
    ],
    salas: {
      bitacora: [
        'Apunta a un holopanel y pulsa E para leer la entrada. Con Esc, vuelves.',
        'Rueda para girar los paneles; Q y R para cambiar de página. Son siete.',
        'En el monitor del escritorio brilla siempre la entrada más reciente.',
        '¿Oyes teclear? Aquí siempre hay alguien escribiendo algo.',
      ],
      biblioteca: [
        'Mira un lomo con la mirilla y pulsa E. El libro sale a saludarte.',
        'Ciento veintisiete libros y cien series de manga, cada uno con su lomo.',
        'Shh. Aquí solo hablan el reloj y las páginas. Tic, tac.',
      ],
      proyeccion: [
        'Enciende el proyector en la consola y siéntate en una butaca. Hay cuenta atrás.',
        'La mejor butaca es la de la última fila, junto al pasillo. Hazme caso.',
        'Mira el techo: estrellas de fibra óptica. Como las de verdad, pero sin frío.',
      ],
    },
  },
};

// Encuentros entre tripulantes: 2–4 líneas cortas cuando se cruzan.
export const PAREJAS = [
  { a: 'pulcro', b: 'gato', lineas: [
    ['pulcro', '¡Bip! Sputnik, llevo 4212 pelos tuyos solo hoy.'],
    ['gato', 'Mrrau. «Cuatro mil doscientos trece.» *Se sacude con mucha calma.*'],
    ['pulcro', '¡¡Bip!! ¡Esto es la guerra!'],
  ] },
  { a: 'tuerca', b: 'gato', lineas: [
    ['tuerca', 'Otra vez encima de la consola del reactor, ¿eh?'],
    ['gato', 'Prrr. «Estoy calibrando la temperatura.»'],
    ['tuerca', 'Ya. Calibrando. Con pelos en todos los botones.'],
  ] },
  { a: 'vega', b: 'gato', lineas: [
    ['vega', 'Sputnik, ¿otra vez vigilando el ventanal?'],
    ['gato', 'Mrr. «Alguien tiene que contar las estrellas.»'],
    ['vega', 'Son doce mil. Pero cuéntalas otra vez, por si acaso.'],
  ] },
  { a: 'ada', b: 'gato', lineas: [
    ['ada', 'Sputnik, ¿sabías que hay una entrada que se llama «Nyanentrada»?'],
    ['gato', 'Mrrp. «La escribí yo.»'],
    ['ada', 'Tiene dieciséis palabras.'],
    ['gato', 'Mrrau. «Las justas.»'],
  ] },
  { a: 'tuerca', b: 'pulcro', lineas: [
    ['tuerca', 'Pulcro, deja de fregar el reactor, que lo vas a desgastar.'],
    ['pulcro', '¡Bip! ¡Es polvo de estrellas, Tuerca! ¡Se cuela por las rendijas!'],
    ['tuerca', 'Pues tapo las rendijas. Mañana.'],
  ] },
  { a: 'pulcro', b: 'vega', lineas: [
    ['pulcro', '¡Bip! Vega, ¿en Brasa Menor hay mucha ceniza?'],
    ['vega', 'Un cielo entero de ceniza ámbar y carmesí.'],
    ['pulcro', '*Tiembla.* No pienso bajar. Nunca. ¡Bip!'],
  ] },
  { a: 'pulcro', b: 'ada', lineas: [
    ['pulcro', '¡Bip! Ada, ¡tus holopaneles no dejan huellas! ¡Son preciosos!'],
    ['ada', 'Gracias, Pulcro. Lo que guardan, en cambio, sí deja huella.'],
  ] },
  { a: 'tuerca', b: 'vega', lineas: [
    ['tuerca', 'Vega, ¿adónde vamos hoy?'],
    ['vega', 'A la deriva, sin prisa. Como dice MALK-OS.'],
    ['tuerca', 'Hmpf. Por lo menos no se gasta combustible.'],
  ] },
  { a: 'ada', b: 'tuerca', lineas: [
    ['ada', 'Tuerca, ¿leíste por fin «Procrastinación»?'],
    ['tuerca', 'Mañana.'],
    ['ada', 'Eso dijiste ayer.'],
    ['tuerca', 'Y lo mantengo.'],
  ] },
  { a: 'vega', b: 'ada', lineas: [
    ['vega', 'Ada, ¿cómo se llamaba aquel capítulo de las estrellas?'],
    ['ada', '«La canción de las estrellas». Proyecto Arca, capítulo veintinueve.'],
    ['vega', 'Ese. Lo releo cada vez que pasamos cerca de Izaro.'],
  ] },
];
