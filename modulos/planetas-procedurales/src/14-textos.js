/* ================================================================== */
/*  Textos de la ficha                                                  */
/* ================================================================== */
// Hechos y tono: lore/04-civilizaciones-y-eras.md y lore/08-estilo.md. Un dato antes que un adjetivo, sin sustos y el chiste al final.
// Lo que va {entre llaves} lo rellena redacta(). {lugar} puede empezar por «el»: fill() lo contrae detrás de «de» y de «a».

const NAVES = ['La Sobremesa', 'El Ovillo', 'La Regadera', 'El Quinto Pino', 'La Tostadora', 'El Paraguas', 'La Lupa', 'El Cuaderno Azul', 'La Merienda', 'El Domingo', 'La Siesta', 'El Botijo', 'La Mecedora', 'El Dedal', 'La Percha', 'El Rodeo', 'La Posdata', 'El Despiste'];

/** Cómo llegó al mapa. */
const ORIGEN = [
  'Lo apuntó la sonda Lirio en el ciclo {ciclo}, y su ficha empieza por cómo era la luz.',
  'En el ciclo {ciclo}, la sonda Lirio abrió aquí sus seis paneles y tardó tres días en volver a cerrarlos.',
  'La sonda Paciencia le tomó la temperatura en el ciclo {ciclo}. Once veces, por si acaso.',
  'La ficha es de Paciencia, ciclo {ciclo}: cuatro páginas de medidas y una sola opinión, «precioso».',
  'Farolillo, la sonda más pequeña, pasó en el ciclo {ciclo} por el lado de la noche con la bombilla encendida.',
  'Lo encontró Farolillo en el ciclo {ciclo}. En la foto salen el planeta y, en una esquina, su propia lucecita.',
  'La sonda Vigía-3 lo observó cuarenta días en el ciclo {ciclo} y resumió: «Es un planeta. Precioso.»',
  'La ficha es de Vigía-3, ciclo {ciclo}, y no contiene ninguna broma.',
  'La sonda Marea Lenta llegó en el ciclo {ciclo}, escuchó un rato y se fue sin hacer ruido.',
  'Según Marea Lenta, que pasó en el ciclo {ciclo}, lo mejor de este sitio es que todo tarda.',
  'Cometa Azul lo cruzó tan deprisa en el ciclo {ciclo} que la foto salió movida. Lo de «precioso» se lee bien.',
  'La sonda Cometa Azul llegó en el ciclo {ciclo}, antes de que nadie hubiera preguntado por él.',
  'La sonda Grulla repartió su hoja del Atlas en el ciclo {ciclo}, y todavía se nota por dónde iba doblada.',
  'Grulla apareció por aquí en el ciclo {ciclo} al desdoblarse. Iba a otro sitio, pero se quedó a verlo.',
  'La sonda Errante lo descubrió en el ciclo {ciclo} buscando otra cosa, como pasa con las mejores cosas.',
  'Errante lo ha descubierto tres veces, la primera en el ciclo {ciclo}. Las tres le pareció precioso.',
  'La ficha es de Duermevela, ciclo {ciclo}, así que hubo que venir a comprobar que existía.',
  'La sonda Duermevela lo apuntó en el ciclo {ciclo} entre dos cabezadas, y acertó hasta en el color.',
  'La sonda Linterna vino en el ciclo {ciclo} a ver qué tenía dentro. Se fue contenta y sin dar explicaciones.',
  'En el ciclo {ciclo}, Linterna lo alumbró de polo a polo y dejó escrito que faltaba por mirar debajo.',
  'La sonda Nana pasó por aquí en el ciclo {ciclo}. La radio todavía pilla a veces un trozo de su canción.',
  'Nana le cantó una órbita entera en el ciclo {ciclo}, y en la ficha pone que el planeta no se quejó.',
  'La sonda Polilla lo vio brillar desde dos sistemas más allá, y en el ciclo {ciclo} ya estaba dando vueltas alrededor.',
  'La ficha es de Polilla, ciclo {ciclo}, y habla sobre todo de la estrella.',
  'La sonda Sextante comprobó su posición en el ciclo {ciclo} y la dio por buena a la primera, que no es poco.',
  'En el ciclo {ciclo}, Sextante lo encontró a un palmo de donde ponía el mapa. Movió el mapa.',
  'En el Atlas lleva un círculo a lápiz y una nota al margen: «volver con calma».',
  'Su hoja del Atlas llevaba {doblada} ciclos sin desdoblarse. La abrimos buscando otra.',
  'En el margen de su panel hay dos letras distintas: una dice «bonito» y la otra, «muy bonito».',
  'Su nota del Atlas está escrita con la letra que pone lunas en lugar de puntos sobre las íes.',
  'Está en un panel del Atlas donde alguien apoyó una taza. El cerco le hace de órbita.',
  'Lo dibujaron dos veces en la misma hoja del Atlas, de frente y de perfil, como en los carnés.',
  'Venía en un mapa doblado dentro de una caja de juego de segunda mano, entre dos reglamentos.',
  'Apareció en el radar un martes cualquiera, mientras en el puente sonaba algo tranquilo.',
  'Su señal llegó antes que su luz: un pulso suave cada {pulso} segundos.',
  'Nadie recuerda quién le puso el nombre, pero MALK-OS no deja que se lo cambien.',
  'MALK-OS lo tenía apuntado desde el principio y esperaba a que alguien preguntara.',
  'Ada lo encontró en una ficha mal archivada, entre «nebulosas» y «natillas».',
  'Vega siguió una línea del mapa que resultó ser un doblez. El planeta estaba dentro.',
  'Tuerca lo vio por el ventanal, dijo «hmpf» y lo apuntó él mismo en la carta.',
  'Sputnik señaló el ventanal con la pata, y allí estaba. Luego se lavó la pata.',
  'Lo vimos de paso, a la salida de un salto, y hubo que dar la vuelta.',
  '{nave} nos pasó las coordenadas en el ciclo {reciente}, con una nota: «no se lo digáis a todo el mundo».',
  'Lo recomendó {nave} por radio en el ciclo {reciente}. Solo dijo: «Vosotros id».',
];

/** Qué se ve. Por variante o, en los mundos de un solo material, para todo el tipo. */
const RETRATO = {
  rocoso: {
    lunar: [
      'Los mares oscuros son lava antigua que se enfrió en silencio; los rayos claros, golpes recientes. «Recientes» son cien millones de años.',
      'No hay aire que borre nada: una pisada dura aquí más que la bota.',
    ],
    mercurio: [
      'Hay cráteres dentro de cráteres dentro de cráteres, y ninguno se ha borrado nunca.',
      'Tiene más cráteres que nombres de cráter. El último de la lista se llama «otro».',
    ],
    placas: [
      'Su corteza está rota en placas que crujen al amanecer, cuando el frío cede.',
      'Desde arriba parece una vajilla pegada con paciencia. Las juntas tienen kilómetros de hondo.',
    ],
    bicolor: [
      'Una mitad es clara como la ceniza y la otra, oscura como el café, y nadie sabe por qué.',
      'La frontera entre el lado claro y el oscuro es tan limpia que se puede tener un pie en cada uno.',
    ],
    montanoso: [
      'Cordilleras sin nieve ni lluvia, afiladas como el primer día, porque aquí nada las desgasta.',
      'Las cumbres pasan de los diez kilómetros. Lo único que sube por ellas es la luz de la mañana.',
    ],
    erosionado: [
      'Por estos valles corrió agua una vez. Ya no se acuerda nadie, salvo las piedras.',
      'Los cauces secos siguen bajando hacia un mar que ya no está. Quedan cantos rodados perfectos para hacer la rana, y ninguna orilla.',
    ],
  },
  desertico: {
    marciano: [
      'Un cañón más largo que un continente parte el óxido en dos, y los volcanes asoman por encima del polvo.',
      'El polvo es tan fino que los atardeceres salen azules. El resto del día, todo es del color de un ladrillo.',
    ],
    dunas: [
      'Las dunas cambian de sitio cada noche, y el viento no termina nunca de contar lo que sabe.',
      'Una duna normal mide aquí lo que una torre de treinta pisos y camina un metro al año, siempre hacia el mismo lado.',
    ],
    mesas: [
      'Cada estrato es un millón de años; las mesetas son estanterías llenas de tiempo.',
      'Todas las mesetas acaban a la misma altura, como si alguien hubiera pasado una regla y se hubiera llevado lo demás.',
    ],
    palido: [
      'Un desierto casi blanco, tan luminoso que la cabina se atenúa sola al acercarse.',
      'La arena es de yeso, blanca y fresca aunque pegue el sol. Se puede andar descalzo.',
    ],
    negro: [
      'Arena volcánica negra, con vetas de óxido que parecen brasas apagadas.',
      'La arena negra guarda el calor hasta bien entrada la noche. Sputnik preguntaría por el alquiler.',
    ],
    oasis: [
      'Alrededor de cada mar pequeño crece un anillo verde, y entre uno y otro hay días de camino.',
      'Desde la órbita, los oasis parecen botones cosidos a una manta de color arena.',
    ],
  },
  oceanico: {
    global: [
      'No hay orillas: solo horizonte, y alguna cima solitaria que asoma para tomar aire.',
      'Una ola puede dar la vuelta entera sin tropezar con nada. Las hay que van ya por la tercera.',
    ],
    plancton: [
      'El plancton florece en remolinos de miles de kilómetros y tiñe el mar como una acuarela.',
      'De noche el agua se enciende donde algo la mueve, así que todo lo que nada va firmando el camino.',
    ],
    tormentoso: [
      'Sus huracanes tienen nombre propio y llevan siglos dando vueltas sin prisa.',
      'Hay siempre cuatro o cinco huracanes a la vez. Se conocen, y procuran no coincidir.',
    ],
    banquisa: [
      'La mitad del año el mar se cierra en placas de hielo que se saludan al chocar.',
      'El hielo avanza en invierno y en verano lo devuelve todo, salvo algún iceberg que se ha aficionado a viajar.',
    ],
  },
  archipielago: {
    volcanico: [
      'Miles de islas volcánicas, cada una con su playa negra y su nube particular.',
      'Cada pocos años sale una isla nueva. Los mapas llevan un hueco al final, por si acaso.',
    ],
    atolones: [
      'Atolones y lagunas turquesa hasta donde alcanza la vista. El fondo se ve desde la órbita.',
      'Los atolones son volcanes que se hundieron despacio mientras el coral iba subiendo. Quedó la corona.',
    ],
    laberinto: [
      'Los canales se cruzan sin plan alguno: perderse aquí es parte del viaje.',
      'Entre dos islas cualesquiera hay al menos seis caminos por agua, y ninguno es recto.',
    ],
  },
  continental: {
    templado: [
      'Selvas, desiertos, praderas y glaciares conviven en un mismo planeta, como un atlas abierto.',
      'Se puede desayunar en la nieve, comer en la selva y ver ponerse el sol en un desierto, todo en el mismo vuelo.',
    ],
    pangea: [
      'Un único supercontinente: verde en las costas, y en el centro un desierto que no conoce el mar.',
      'Toda la tierra está junta en un lado y todo el mar en el otro, como una habitación a medio ordenar.',
    ],
    tectonico: [
      'Las cordilleras dibujan los bordes de las placas, como costuras de una colcha.',
      'Los continentes se separan dos dedos al año. Ninguno tiene prisa por llegar.',
    ],
    sabana: [
      'Hierba dorada hasta el horizonte y tardes que duran lo que uno quiera.',
      'Hay un árbol cada dos kilómetros y, debajo de cada uno, sombra para todo el que venga.',
    ],
  },
  vergel: {
    selva: [
      'La selva lo cubre casi todo, y los ríos son la única forma de orientarse.',
      'Las copas se tocan de costa a costa: en teoría se podría cruzar un continente sin bajar al suelo.',
    ],
    lagos: [
      'Tiene más lagos que nombres; los mapas se rinden y ponen números.',
      'La niebla del amanecer tapa los mil lagos y luego los va devolviendo uno a uno.',
    ],
    floral: [
      'Florece por continentes, y el planeta cambia de color según la estación.',
      'Cuando florece el norte descansa el sur, y a mitad de año se cambian el turno.',
    ],
  },
  tundra: {
    lagos: [
      'Lagos helados como espejos, y un sol que nunca sube del todo.',
      'El hielo de los lagos canta al partirse: una nota larga que baja hasta que se acaba el lago.',
    ],
    glaciar: [
      'Los glaciares avanzan un palmo al día, con toda la calma del mundo.',
      'Los glaciares bajan cargados de piedras de muy lejos y las dejan en fila al llegar, como quien vacía los bolsillos.',
    ],
    estepa: [
      'Hierba rala, viento constante y una luz dorada que dura horas en cada atardecer.',
      'El verano dura tres semanas, y en esas tres semanas florece todo a la vez.',
    ],
  },
  pantanoso: {
    cienaga: [
      'Agua oscura, juncos y un zumbido de vida que no cesa ni de noche.',
      'En medio planeta el agua no pasa de la rodilla. En la otra mitad, nadie lo ha comprobado.',
    ],
    manglar: [
      'Ríos lentos que se dividen y vuelven a juntarse, como si dudaran del camino.',
      'Los manglares andan: echan raíces hacia el mar y en un siglo han movido la costa.',
    ],
    niebla: [
      'La niebla no se levanta nunca. Si vive alguien debajo, no debe de saber que existen las estrellas.',
      'La niebla no se levanta nunca, así que aquí las distancias se miden de oído.',
    ],
  },
  volcanico: {
    calderas: [
      'Volcanes tan anchos que desde la cima no se ve la ladera, solo más volcán.',
      'Cada caldera tiene dentro otra más joven, y en la última todavía se mueve algo naranja.',
    ],
    coladas: [
      'Ríos de lava trazan su superficie como venas encendidas bajo una costra negra.',
      'La lava baja a paso de paseo. Se puede ir delante sin correr, pero no conviene pararse a atarse los cordones.',
    ],
    grietas: [
      'El suelo se abre en grietas ardientes que se ven a simple vista desde la órbita.',
      'De noche las grietas alumbran desde abajo, y se lee sin forzar la vista.',
    ],
    ceniza: [
      'Nieva ceniza, despacio y sin ruido, sobre un paisaje que parece dibujado a lápiz.',
      'Todo lo que se deja quieto una semana amanece gris. Pulcro ha pedido que no bajemos.',
    ],
  },
  magma: {
    oceano: [
      'Un océano de roca fundida cubre el planeta entero; de noche es una brasa suspendida en el vacío.',
      'Todavía no ha decidido dónde van los continentes. Cada semana prueba con uno y lo vuelve a fundir.',
    ],
    placas: [
      'Placas de costra negra flotan a la deriva, se rompen y se vuelven a soldar.',
      'Las placas se encuentran despacio, una pasa por debajo de la otra y al rato ya es mar otra vez.',
    ],
    hemisferio: [
      'Medio planeta es piedra y el otro medio, fuego. La frontera entre los dos no para quieta.',
      'En un lado se podría patinar y en el otro se funde el cobre. La temperatura media sale muy razonable.',
    ],
  },
  invernadero: {
    acido: [
      'Lo envuelven nubes espesas de ácido; debajo, el suelo hierve en silencio.',
      'La lluvia es de ácido, pero hace tanto calor que se evapora antes de llegar abajo. Nunca ha mojado a nadie.',
    ],
    coral: [
      'Desde la órbita parece un caramelo de coral; abajo, la presión arrugaría un submarino.',
      'Las nubes altas van mucho más deprisa que el suelo. Nadie le ha explicado al suelo adónde van.',
    ],
    verdoso: [
      'Su cielo es verde pálido y huele a piscina, según el sensor más optimista de la nave.',
      'Con tanto cloro en el aire no queda una mota en todo el planeta. Pulcro lo tiene en favoritos.',
    ],
    violeta: [
      'Capas de nubes violetas resbalan unas sobre otras, y nadie ha visto nunca lo que hay debajo.',
      'Hay siete capas de nubes, y entre la tercera y la cuarta se está francamente bien.',
    ],
  },
  metano: {
    bruma: [
      'Una bruma naranja lo tapa todo; por encima flota un velo violeta finísimo.',
      'El aire es tan espeso y se pesa tan poco que se podría volar con dos bandejas bien agarradas.',
    ],
    lagos: [
      'Llueve metano despacio sobre lagos negros y quietos como el aceite.',
      'Las gotas de lluvia son gordas y caen a la velocidad de la nieve. Da tiempo a apartarse.',
    ],
    dunas: [
      'Dunas de hollín oscuro rodean el planeta como líneas de pentagrama.',
      'Las dunas son de algo parecido al poso del café y huelen a gasolinera.',
    ],
  },
  helado: {
    europa: [
      'Grietas rojizas cruzan el hielo de lado a lado; debajo hay un mar que nunca ha visto el sol.',
      'Debajo de la costra hay un mar tibio y a oscuras, como un baño con la luz apagada.',
    ],
    encelado: [
      'Del polo sur salen géiseres de hielo que llegan al espacio y se quedan ahí, brillando.',
      'Lo que sueltan los géiseres vuelve a caer en forma de nieve. Lleva nevando agua de mar desde antes de los mapas.',
    ],
    pluton: [
      'Una llanura clara de hielo de nitrógeno se mueve muy despacio, bajo capas de bruma azul.',
      'Tiene una llanura clara con forma de algo. Cada cual ve una cosa; Sputnik, un cojín.',
    ],
    triton: [
      'El casquete rosado se arruga como la piel de un melón y suelta penachos oscuros al amanecer.',
      'El hielo rosa es nitrógeno con un poco de metano. A lo que más se parece es a un helado de fresa visto de muy cerca.',
    ],
    ganimedes: [
      'Terrenos viejos y oscuros, surcos claros y cráteres que salpican hielo limpio.',
      'Cada golpe destapa el hielo limpio de debajo, como quien rasca un boleto.',
    ],
    glaciar: [
      'Hay grietas tan profundas que el eco tarda minutos en volver.',
      'El hielo es tan viejo que se ha vuelto azul. Las burbujas que lleva dentro son aire de otra época.',
    ],
  },
  ciudad: {
    dorada: [
      'De noche, las avenidas de luz dorada se siguen con el dedo desde la órbita.',
      'Las luces se encienden por barrios, de este a oeste, y cuando acaban ya toca apagar las primeras.',
    ],
    neon: [
      'Los letreros de neón se ven desde el espacio, y alguno parece que nos guiña.',
      'Hay un letrero de setenta kilómetros que pone «abierto». Lleva encendido desde que hay registros.',
    ],
    jardin: [
      'Entre barrio y barrio dejaron bosques y embalses, y prometieron no tocarlos nunca.',
      'Cada azotea tiene su huerto, y en verano el planeta entero huele a tomatera.',
    ],
    industrial: [
      'Una bruma cobriza cubre las fábricas; dicen que cada tarde regala el mejor atardecer del sector.',
      'Las fábricas paran todas a la misma hora para merendar, y durante veinte minutos se ven las estrellas.',
    ],
  },
  gaseoso: {
    joviano: [
      'Bandas crema y canela que se empujan unas a otras, y una tormenta más vieja que cualquier idioma.',
      'La gran mancha da una vuelta cada seis días. Las demás nubes la rodean con educación.',
    ],
    saturnal: [
      'Un gigante pálido y sereno, con las bandas tan suaves que hay que mirarlo dos veces para encontrarlas.',
      'Va todo en tonos crema y sin levantar la voz. MALK-OS lo usa para probar los monitores.',
    ],
    tormenta: [
      'Nubes de color pizarra revueltas hasta el fondo; el radar solo devuelve truenos.',
      'Cada tormenta se come a la de al lado, y al terminar el día vuelve a haber las mismas.',
    ],
    pastel: [
      'Colores de helado que se mezclan sin prisa y nunca llegan a ser uno solo.',
      'Las bandas van del melocotón al pistacho. Es mejor no mirarlo antes de cenar.',
    ],
    purpura: [
      'Púrpura en todas sus versiones. Se votó cuál era el más bonito y ganó por unanimidad: votaba uno.',
      'Es del color de las paredes de la nave. Al acercarse no se sabe dónde acaba la ventana.',
    ],
    esmeralda: [
      'Verde musgo y oro viejo, como la tapa de un libro encuadernado en piel.',
      'Verde y dorado de polo a polo. Ada dice que, si tuviera lomo, sabría en qué balda ponerlo.',
    ],
    carbon: [
      'Casi negro: se lo traga todo salvo unas vetas de brasa que asoman entre las nubes.',
      'Refleja menos luz que el carbón, y por eso casi todo el mundo pasa de largo sin verlo.',
    ],
  },
  gigante_helado: {
    neptuniano: [
      'Azul profundo, con cirros blancos que corren más que el sonido.',
      'Los cirros dan sombra sobre el azul de debajo, y por ahí se nota lo altos que van.',
    ],
    uraniano: [
      'Gira tumbado, como si se hubiera cansado de estar de pie hace mucho.',
      'Como gira tumbado, cada polo pasa medio año al sol y el otro medio esperando turno.',
    ],
    lavanda: [
      'Un gigante lavanda que huele a silencio, o eso dice la nariz electrónica de a bordo.',
      'Es del color exacto del traje de Sputnik. Él sostiene que el planeta le copia.',
    ],
    marino: [
      'Remolinos verde mar que se abren y se cierran como si respirasen.',
      'Es verde mar por arriba y, doscientos kilómetros más abajo, también. No hay playa.',
    ],
  },
  jupiter_caliente: {
    brasa: [
      'Su cara nocturna brilla de puro calor, con nubes negras flotando sobre la brasa.',
      'Está tan cerca de su estrella que hasta la noche alumbra. Nadie ha encontrado todavía las persianas.',
    ],
    zafiro: [
      'Azul precioso y engañoso: allí llueve vidrio, y llueve de lado.',
      'El azul no es de agua, es de vidrio molido. El paraguas no ayuda.',
    ],
    hinchado: [
      'El calor lo ha inflado como un globo; tiene el tamaño de un gigante y el peso de casi nada.',
      'Ha subido como un bizcocho. Si alguien abriera el horno de golpe, se vendría abajo.',
    ],
  },
  mini_neptuno: {
    crema: [
      'Una neblina color crema difumina el sol en un halo enorme.',
      'Es crema por fuera y, hasta donde llega el radar, también por dentro.',
    ],
    celeste: [
      'Demasiado grande para ser rocoso y demasiado pequeño para ser gigante: un mundo de brumas celestes.',
      'Es el tipo de planeta más corriente de la galaxia, y en casa no teníamos ninguno.',
    ],
    malva: [
      'Bruma malva de arriba abajo; el horizonte es solo una opinión.',
      'La bruma sube tanto que el planeta no tiene borde, solo un sitio donde deja de haber planeta.',
    ],
    agua: [
      'Un océano caliente bajo kilómetros de vapor. Entre uno y otro no hay raya: se va bajando y en algún momento ya es agua.',
      'Es una olla con la tapa puesta desde hace mil millones de años. Por lo que se oye, va a fuego lento.',
    ],
  },
  hierro: [
    'Un núcleo desnudo: lo que queda de un planeta que perdió su manto, todo hierro y níquel.',
    'Sus llanuras de metal oxidado tienen reflejos violetas a la luz de las estrellas.',
    'La brújula de la nave da vueltas al pasar. Errante decía que por fin alguien la entendía.',
    'Un martillazo se oiría en las antípodas. Tuerca ha preguntado si se puede probar.',
  ],
  oro: [
    'Un planeta de oro nativo, pulido por el viento de su estrella durante millones de años.',
    'Hay tanto oro que no vale nada. Por eso sigue aquí.',
    'Es demasiado blando para tener montañas altas: el oro se pliega en ondas suaves.',
    'Con el sol bajo, el reflejo pinta de amarillo el techo del puente durante media órbita.',
  ],
  cobre: [
    'Cobre rojizo, con una pátina verde allí donde alguna vez hubo agua.',
    'Sus llanuras pasan del rojo al turquesa según la humedad de cada estación.',
    'Parece una moneda vieja olvidada en el bolsillo de un abrigo.',
    'Conduce tan bien que una chispa en un polo se nota en el otro. Tuerca lo llama «el enchufe».',
  ],
  diamante: [
    'Un planeta de carbono: costras de grafito negro sobre un manto de diamante.',
    'Cuando el sol lo alcanza en el ángulo justo, el suelo se enciende en miles de destellos de colores.',
    'La presión de dentro ordenó el carbono en cristales del tamaño de montañas.',
    'Está hecho de lo mismo que la mina de un lápiz, pero con más paciencia.',
  ],
  obsidiana: [
    'Vidrio volcánico negro hasta donde alcanza la vista, con reflejos de aceite.',
    'Sus llanuras de obsidiana son tan lisas que reflejan las estrellas como un lago en calma.',
    'Cada grieta tiene filo. Se mira todo y no se toca nada.',
    'La lava se enfrió tan deprisa que no le dio tiempo a hacerse piedra. Se quedó en vidrio.',
  ],
  sal: [
    'Salares blancos partidos en hexágonos, y lagunas de salmuera de colores.',
    'El suelo cruje como azúcar y el horizonte se confunde con el cielo.',
    'El océano se evaporó sin prisa y dejó puesta la sal.',
    'Cuando llueve, el salar se cubre con un dedo de agua y se anda sobre el cielo.',
  ],
  azufre: [
    'Amarillo, naranja y blanco: un mundo de azufre salpicado de volcanes que sueltan penachos azules.',
    'Huele a cerilla recién encendida incluso a través del casco.',
    'Las mareas lo amasan sin descanso y lo mantienen hirviendo por dentro.',
    'Parece una pizza, y no es una opinión: Ada ha encontrado tres fichas que dicen lo mismo.',
  ],
  malaquita: [
    'Bandas de verde y negro, como una piedra pulida a escala de planeta.',
    'Sus colinas tienen vetas como las ondas de un estanque que llevara un millón de años quieto.',
    'Los anillos verdes se cuentan como los de un árbol. Pulcro va por el 40.112.',
    'Si se partiera por la mitad, saldrían dos mesitas para un salón muy elegante.',
  ],
  ambar: [
    'Resina fósil de polo a polo, con burbujas, hojas y sombras quietas dentro.',
    'La luz lo atraviesa y sale cálida por el otro lado, como una lámpara de miel.',
    'Dicen que en su interior hay bosques enteros con la tarde parada.',
    'Frotándolo con un jersey se le pegarían los papelitos. Haría falta un jersey grande.',
  ],
  amatista: [
    'Una geoda abierta del tamaño de un mundo, con prismas violetas de kilómetros de alto.',
    'De cerca es un bosque de cristales; de lejos, una uva luminosa colgada en la oscuridad.',
    'Cuando sale el sol, todo el horizonte se enciende en violeta a la vez.',
    'Es del color de las paredes de la nave, y a bordo se le tiene cariño por eso.',
  ],
  opalo: [
    'Esconde fuegos de todos los colores, que cambian según desde dónde se mire.',
    'Agua y sílice en capas finísimas: el planeta entero juega con la luz.',
    'Nadie se pone de acuerdo sobre su color, y todos tienen razón.',
    'En cada órbita es de otro color. El parte de Pulcro ocupa ya cuatro páginas.',
  ],
  bismuto: [
    'Escaleras de metal que nadie construyó, oxidadas en todos los colores del arcoíris.',
    'Sus cristales crecen en espirales cuadradas, como dibujados con regla.',
    'Parece la maqueta de una ciudad imposible, pero solo es bismuto enfriándose muy despacio.',
    'Hay escaleras que suben, escaleras que bajan y un rellano de ochenta kilómetros.',
  ],
  marmol: [
    'Mármol pulido por el viento, con vetas que recorren continentes enteros.',
    'Una escultura sin terminar: valles lisos, cantos suaves y ninguna firma.',
    'Las cuevas son tan blancas que las linternas sobran.',
    'Está frío en verano y frío en invierno, como la encimera de una abuela.',
  ],
  mercurio: [
    'Un océano de metal líquido sin orillas, tan brillante que refleja la nave entera.',
    'Las olas son lentas y pesadas, y cada una lleva dentro una copia del cielo.',
    'No hay suelo: solo un espejo que tiembla.',
    'Un ancla flotaría. Costó mucho explicárselo a Tuerca.',
  ],
};

const LUGARES = {
  rocoso: ['el fondo de un cañón', 'el cráter más viejo', 'un cráter polar', 'una llanura sin nombre', 'la sombra de un risco'],
  desertico: ['las dunas del ecuador', 'una meseta solitaria', 'un cauce seco', 'la sombra de un arco de piedra', 'el llano más quieto'],
  oceanico: ['la isla más pequeña', 'un islote redondo', 'un arrecife luminoso', 'una playa sin estrenar', 'una roca con vistas'],
  archipielago: ['una isla sin nombre', 'el atolón del sur', 'una laguna turquesa', 'la última isla', 'una cala orientada al sur'],
  continental: ['la gran cordillera', 'el delta del río más largo', 'el desierto central', 'un valle con niebla', 'una costa de acantilados'],
  vergel: ['un bosque de copas altas', 'la desembocadura del gran río', 'un valle con niebla', 'una pradera en cuesta', 'un claro del bosque'],
  tundra: ['la orilla de un lago helado', 'la llanura de los vientos', 'una colina de piedras apiladas', 'el borde del glaciar', 'un valle de musgo'],
  pantanoso: ['el manglar más viejo', 'una isla de juncos', 'la ciénaga mayor', 'un recodo del río', 'una pasarela de raíces'],
  volcanico: ['la ladera del volcán mayor', 'una isla de roca fría', 'una cueva de obsidiana', 'el cráter dormido', 'un campo de ceniza'],
  magma: ['la placa de costra más grande', 'la única orilla que no quema', 'el polo menos caliente', 'una isla de piedra negra'],
  invernadero: ['una meseta bajo la niebla', 'el polo de las tormentas', 'la ladera de un volcán tapado', 'un llano que no ve el sol'],
  metano: ['la orilla de un lago negro', 'las dunas de hollín', 'una costa de hielo', 'la desembocadura de un río de metano', 'una isla con bruma'],
  helado: ['el casquete norte', 'una grieta azul', 'una llanura recién nevada', 'el pie de un glaciar', 'la orilla de un lago de hielo'],
  gaseoso: ['la banda ecuatorial', 'el borde de la noche', 'las nubes más altas', 'el polo sur', 'un claro entre dos bandas'],
  jupiter_caliente: ['la cara nocturna', 'el borde del amanecer', 'las nubes de hierro', 'el lado de sombra', 'el polo menos caliente'],
  gigante_helado: ['el polo que mira al sol', 'las nubes más altas', 'la banda más clara', 'el borde de la noche', 'un remolino del sur'],
  mini_neptuno: ['la capa de bruma alta', 'el borde del día', 'un claro entre brumas', 'el polo sur', 'el lado de la noche'],
  hierro: ['un cráter de metal', 'la llanura oxidada', 'una cresta pulida', 'un valle imantado', 'el risco más alto'],
  oro: ['una ladera dorada', 'el valle de los reflejos', 'una veta oscura', 'una loma de pepitas', 'un hoyuelo del ecuador'],
  cobre: ['un campo de pátina', 'la meseta roja', 'un antiguo lecho de río', 'la costa turquesa', 'una loma bruñida'],
  diamante: ['un risco de diamante', 'la llanura de grafito', 'una grieta luminosa', 'el prisma mayor', 'un valle de esquirlas'],
  obsidiana: ['un espejo de obsidiana', 'el campo de láminas', 'una colada antigua', 'la orilla de vidrio', 'una burbuja abierta'],
  sal: ['la orilla de una laguna rosa', 'el salar del ecuador', 'un hexágono perfecto', 'una isla de sal', 'la llanura más blanca'],
  azufre: ['el volcán azul', 'la orilla de un lago de azufre', 'la escarcha blanca del polo', 'una ladera naranja', 'el cráter amarillo'],
  malaquita: ['una colina veteada', 'el círculo verde', 'una cueva pulida', 'la banda más oscura', 'un valle en espiral'],
  ambar: ['una burbuja muy antigua', 'el bosque detenido', 'la zona más clara', 'una hoja del tamaño de un lago', 'el lado que da al sol'],
  amatista: ['el prisma más alto', 'una geoda sin abrir', 'el valle violeta', 'una cueva de cristales', 'la punta más clara'],
  opalo: ['una veta de fuego verde', 'la llanura más lisa', 'un charco de colores', 'una loma que cambia de color', 'la grieta azul'],
  bismuto: ['la escalera mayor', 'una espiral cuadrada', 'la terraza azul', 'el último peldaño', 'un patio sin puertas'],
  marmol: ['una cantera tranquila', 'la veta más larga', 'una columna a medio tallar', 'el valle pulido', 'una cueva fresca'],
  mercurio: ['el centro del espejo', 'una ola inmóvil', 'la gota más grande', 'la orilla que no existe'],
  ciudad: ['la azotea más alta', 'el barrio de los relojes', 'una estación de metro sin nombre', 'el mercado de los tejados', 'la plaza donde se cruzan todas las calles'],
};

/** Lo que se cuenta de él. 'todos' vale en cualquier sitio; lo demás, según haya suelo, nubes o calles. */
const LEYENDAS = {
  todos: [
    'Al pasar cerca, la radio pilla una canción de cuna cada 41\u00a0segundos. Es Nana, que anda por el barrio.',
    'Cada noche, siempre a la misma hora, sale un destello breve de {lugar}. Contestamos con las luces de navegación.',
    'Su órbita es tan regular que a bordo se usa para poner los relojes en hora.',
    'Una vieja guía de viaje lo describe como «ideal para leer sin prisa».',
    'Los sensores ven formas geométricas en {lugar}. MALK-OS las clasifica como «probablemente nada».',
    'En órbita hay una baliza farera que marca el compás cada 7,3\u00a0s. Nadie le ha dicho que pare, y mejor.',
    'Cada vez que pasamos, el tiempo mejora en {lugar}. MALK-OS dice que es estadística.',
    'Sputnik lo mira fijo en cada aproximación. No ha querido explicar por qué.',
    'En los Pliegues se dice que quien lo ve salir por el ventanal encuentra esa semana lo que había perdido.',
    'Pulcro ha contado {cuenta} manchas distintas en el disco. Pide que no se muevan.',
    'Vega dice su nombre en voz alta cada vez que salimos de su sombra. Por educación.',
    'Tuerca asegura que zumba en fa. Nadie más lo oye, pero nadie le lleva la contraria.',
    'Ada guarda tres descripciones suyas, de tres ciclos distintos, y las tres terminan en «habrá que volver».',
    'Alguien dibujó una tetera junto a su nombre en el Atlas. No consta el motivo.',
    'Su hoja del Atlas tiene una miga dentro del doblez. Se ha decidido no tocarla.',
    'En la carta lleva pegado un pósit: «preguntar por {lugar}». No pone a quién.',
    'Dicen que visto desde {lugar} el cielo dibuja una cara. Depende mucho de la cara que uno lleve.',
    'Errante pasa de vez en cuando, saluda y pregunta dónde está. Luego se va hacia el otro lado.',
    'Hay dos versiones de cómo consiguió su nombre, y las dos acaban con alguien tropezando.',
    'Figura en una lista titulada «sitios para cuando haya tiempo». Es una lista larga.',
    'Un cometa lo visita cada {rato} ciclos y siempre llega tarde.',
    'En el puente hay una apuesta abierta sobre lo que brilla en {lugar}. El premio es un café.',
    'Si se pone la oreja en el casco se oye un rumor. Puede ser el planeta o la cafetera.',
    'Por la radio llegan de vez en cuando tres notas y un silencio. Son los Fareros, o lo que dejaron puesto.',
    '{nave} paró aquí a descansar un rato en el ciclo {reciente} y tardó dos semanas en irse.',
    'En órbita hay una baliza con un recado de {nave}: «Guardadnos sitio».',
    '{nave} lo tiene de fondo en la cabina. Lo sabemos porque nos mandó la foto.',
  ],
  suelo: [
    'Un faro apagado en {lugar} sigue llevando el compás por radio: tres notas y un silencio.',
    'En {lugar} hay una biblioteca con la puerta entornada. El libro de visitas tiene una sola firma, y es la huella de un gato.',
    'Hay quien jura haber visto una sala de recreativas encendida en {lugar}. No llevaba cambio.',
    'Alguien dejó una partida a medias en {lugar}. Las fichas siguen en su casilla y le toca al azul.',
    'Aquí se proyectó una película al aire libre. La pantalla sigue en pie en {lugar}, y las sillas, plegadas.',
    'En {lugar} hay una baliza con un mensaje grabado: «Volved cuando queráis. La puerta está abierta.»',
    'Un pueblo entero se mudó de {lugar} hace {rato} ciclos. Barrieron antes de salir.',
    'En {lugar} hay un banco de piedra mirando al oeste. No hay otro en mil kilómetros a la redonda.',
    'Linterna asomó el foco en {lugar} y dejó escrito: «por dentro también es bonito».',
    'En {lugar} el suelo suena a hueco. Hay teorías; la de Sputnik es que debajo hay una caja.',
    'En {lugar} crece una sola flor, o algo que se le parece mucho. Nadie ha querido arrancarla para salir de dudas.',
    'Las piedras de {lugar} están puestas en fila, de menor a mayor. Pulcro dice que no ha sido él.',
    'Una tetera de barro espera boca abajo en {lugar}, como se dejan las teteras limpias.',
    'Unas huellas salen de {lugar}, dan un paseo y vuelven. Tienen {rato} ciclos y van sin prisa.',
    'El eco de {lugar} devuelve la voz con un poco más de ánimo.',
    'En {lugar} hay un buzón. Está vacío, pero con la banderita levantada.',
    'Grulla dejó en {lugar} una hoja doblada en forma de pájaro. Todavía no ha aprendido a volar.',
    'Un cartel en {lugar} avisa: «Precaución, paisaje». Le falta un tornillo, y Tuerca lo sabe.',
    'Dicen que en {lugar} el tiempo pasa más despacio. El reloj de la Libélula dice que no, pero poco convencido.',
    'Algunas noches, una hilera de faroles cruza {lugar}. Debe de ser una caravana que se ha ido lejos.',
    'Hay un columpio en {lugar}. Las cuerdas suben hasta donde no llega la linterna.',
    'En {lugar} hay un montón de piedras. Cada visita añade una, y ya van {piedras}.',
    'Hay una puerta sola, con su marco, en {lugar}. Está abierta por los dos lados.',
  ],
  gas: [
    'Una plataforma farera flota en {lugar}, con sus siete amarres libres.',
    'Quien ha bajado hasta {lugar} cuenta que el cielo sigue por debajo.',
    'Linterna bajó hasta donde dejó de verse la luz de arriba y avisó: «aquí también hay nubes».',
    'Algo muy grande y muy tranquilo sube a respirar en {lugar} de vez en cuando.',
    'Las sondas que cruzan {lugar} salen un poco más limpias. Pulcro ha pedido los planos.',
    'Una cometa de papel lleva {rato} ciclos volando en {lugar}. Nadie ha encontrado el otro extremo del hilo.',
    'En {lugar} se forma a veces una nube con forma de butaca. Dura lo que una película.',
    'El viento de {lugar} silba siempre las mismas cuatro notas. Vega las tiene apuntadas.',
    'Polilla se acercó a {lugar} persiguiendo un reflejo, y tuvo que esperar al siguiente.',
    'No hay suelo donde poner un buzón, así que el correo se suelta en {lugar} y llega cuando llega.',
    'Un globo de colores da vueltas por {lugar}. Dentro hay una cesta, una manta y nadie con prisa.',
  ],
  ciudad: [
    'En {lugar} hay una cafetería que no cierra. Nadie sabe dónde está la llave.',
    'El metro da la vuelta al planeta. La línea circular es, de verdad, circular.',
    'Todo el mundo sabe llegar a {lugar}; explicarlo es otra cosa.',
    'Hay una ventana que se apaga siempre la última. Desde la órbita se ve, y se le dan las buenas noches.',
    'El callejero ocupa {pulso} tomos, y el último está en blanco por si construyen.',
    'Las palomas, o lo que haga aquí de palomas, también cogen el metro.',
    'Una vez al ciclo apagan todas las luces durante un minuto para ver las estrellas. Luego aplauden.',
    'En {lugar} se alquilan sillas para ver pasar naves. Hoy han alquilado unas cuantas.',
    'Hay un cine en cada esquina y todos ponen la misma película a distinta hora, así que nadie llega tarde.',
    'Un ascensor de {lugar} tiene un botón que nadie ha pulsado. Pone «más arriba».',
  ],
};

/** Quien habla cambia: el capitán, el equipo, el gato y el ordenador. 'templado' pide poder bajar sin traje ignífugo; 'horno', lo contrario. */
const CONSEJOS = {
  todos: [
    'Nota del capitán: mirar el amanecer desde la órbita al menos una vez.',
    'Nota del capitán: apuntar las coordenadas y volver otro día.',
    'Nota del capitán: ideal para dar tres vueltas y no decidir nada.',
    'Nota del capitán: poner una película y dejar que el planeta gire de fondo.',
    'Vega sugiere apagar las luces del puente al pasar por la cara nocturna.',
    'Vega sugiere una órbita alta y ninguna prisa.',
    'Vega aconseja mirarlo primero por la claraboya.',
    'Tuerca pide que no se acelere cerca. No es por el planeta, es por el café.',
    'Pulcro solicita permiso para limpiar el ventanal antes de la foto.',
    'Ada recomienda acompañarlo con un poema corto.',
    'Ada ha dejado un libro en el sillón para la tercera vuelta.',
    'MALK-OS calcula un 98\u00a0% de probabilidades de querer quedarse.',
    'MALK-OS no ve motivos para marcharse. Los ha buscado.',
    'Sputnik lo ha inspeccionado desde la consola y lo aprueba con reservas.',
    'Sputnik informa de que en la cuarta vuelta es cuando mejor se duerme.',
    'Se ve mejor a media luz y con algo caliente en la mano.',
    'Mejor hora para la visita: la que sea.',
    'Conviene llegar sin planes.',
    'Conviene avisar en casa de que se va a llegar tarde.',
    'Sale bien en la foto desde cualquier lado. Aun así, haremos doce.',
  ],
  templado: [
    'Nota del capitán: traer termo y manta.',
    'Nota del capitán: bajar despacio y con música.',
    'Nota del capitán: no tocar nada que brille. Bueno, una cosa.',
    'Nota del capitán: dejarlo todo como estaba, y la puerta entornada.',
    'Para bajar: botas, chaqueta y un bolsillo libre para una piedra.',
    'Tuerca pone una condición para bajar: que la Libélula vuelva entera.',
    'Pulcro ruega sacudirse las botas a la vuelta. Por favor.',
    'Si se baja, que sea por la tarde: hay mejor luz y el café ya ha hecho efecto.',
  ],
  horno: [
    'Nota del capitán: este se mira desde arriba, que también es una manera de visitarlo.',
    'Tuerca ha escondido las llaves de la Libélula hasta que pasemos de largo.',
    'Sputnik ha pedido acercarse un poco más. Dice que da calorcito.',
  ],
  gas: [
    'Nota del capitán: no hay dónde posarse, así que se mira y se dan las gracias.',
    'Nota del capitán: acercarse hasta que el ventanal sea todo nube, y quedarse un rato.',
    'Tuerca recuerda que la Libélula no flota. Él tampoco.',
  ],
  ciudad: [
    'Nota del capitán: dejar la nave en órbita y bajar en ascensor.',
    'Nota del capitán: pedir lo mismo que la mesa de al lado.',
    'Para moverse, el metro. Para perderse, también.',
    'Tuerca pregunta si hay ferreterías. Hay cuatro mil.',
  ],
};

const RASGOS = {
  aurora: [
    'Sus auroras {aurora} se ven desde la órbita como cortinas lentas.',
    'De noche, los polos se encienden con auroras {aurora}.',
    'Las auroras {aurora} se mueven como una cortina con la ventana abierta.',
    'Cada vez que la estrella estornuda, los polos se llenan de auroras {aurora}.',
    'Las auroras de aquí son {aurora}. Empiezan sin avisar y nadie se ha quejado.',
  ],
  rayos: [
    'Hay tormenta: las nubes se encienden por dentro y se vuelven a apagar.',
    'Los relámpagos van de nube en nube y casi nunca bajan.',
    'De noche se cuentan los relámpagos desde la nave, como quien cuenta ovejas.',
    'Las tormentas se ven y no se oyen. El trueno se queda allí abajo.',
    'Cuando empieza una tormenta, la de al lado contesta.',
  ],
  anillos: [
    'Los anillos le dibujan encima una sombra fina, como la raya de una libreta.',
    'Los anillos lo rodean como un disco de vinilo. Suena la cara B.',
    'Los anillos miden {anillos}\u00a0km de ancho y, de grosor, lo que una casa de tres pisos.',
    'Cada piedra de los anillos lleva su propia órbita, y aun así no se empujan.',
    'Vistos de canto, los anillos desaparecen. Luego vuelven.',
  ],
  lunas: [
    'Lo acompaña un pequeño cortejo de {n} lunas.',
    'Tiene {n} lunas, y casi siempre hay alguna despierta.',
    'Con {n} lunas, siempre hay una tapando a otra.',
    'Sus {n} lunas solo se ponen en fila de vez en cuando. Es buen momento para la foto.',
  ],
  huracan: [
    'Un huracán del tamaño de un país gira sin salirse de su hemisferio.',
    'Desde la órbita se ven los ciclones enroscarse sobre el mar.',
    'El ojo del huracán está despejado, y por él se ve el mar, muy tranquilo.',
    'Hay un huracán en marcha. No va a ningún sitio en particular.',
  ],
  polvo: [
    'Una tormenta de polvo cubre ahora mismo una región entera.',
    'El polvo que levanta el viento tiñe el cielo durante semanas.',
    'Hay una tormenta de polvo del tamaño de un país. Pulcro no ha querido mirar.',
    'Cuando pasa la tormenta de polvo, el paisaje es otro y nadie lo comenta.',
  ],
  geiser: [
    'Los géiseres sueltan agua al espacio, y el hielo se queda en órbita una temporada.',
    'Los géiseres saltan cada pocas horas. Se podría poner una tetera en hora con ellos.',
  ],
  penacho: [
    'Los penachos de los volcanes suben cientos de kilómetros y caen abiertos como un paraguas.',
    'Los volcanes van dibujando un anillo de ceniza a su alrededor, como quien fuma en pipa.',
  ],
  bruma: [
    'Por encima flotan varias capas de bruma, finas como papel de calco.',
    'De perfil se cuentan las capas de bruma, una encima de otra.',
  ],
  caras: [
    'Siempre muestra la misma cara a su estrella: en un lado es de día y en el otro, de noche, y así llevan toda la vida.',
    'Una cara vive de día y la otra, de noche. No se han visto nunca.',
  ],
};

/* ---------- Frases calculadas con los datos de cada planeta ---------- */

// Un formateador por cada número de decimales: toLocaleString crea uno nuevo en cada llamada, y era media ficha
const FORMATOS = {};
const num = (x, dec = 0) => (FORMATOS[dec] ??= new Intl.NumberFormat('es-ES', { maximumFractionDigits: dec })).format(x);
const grados = (t) => `${t < 0 ? '−' : ''}${num(Math.abs(t))}\u00a0°C`;
const FIRMES = new Set(['rocoso', 'desertico', 'tundra', 'volcanico', 'helado', 'hierro', 'oro', 'cobre', 'diamante', 'obsidiana', 'sal', 'azufre', 'malaquita', 'ambar', 'amatista', 'opalo', 'bismuto', 'marmol']);
/** [peso, frase]. La función devuelve algo falso si no viene a cuento. Pesan menos las que valen para casi cualquier mundo. d: lo que recibe redacta(). */
const DATOS = [
  [3, (d) => !d.gas && d.g < 0.35 && `Con la gravedad que hay, un salto corriente sube a ${num(0.5 / d.g, 1)}\u00a0m. Bajar es otro rato.`],
  [3, (d) => !d.gas && d.g < 0.35 && `Un kilo de café pesa aquí ${num(Math.max(1, Math.round(d.g * 1000)))}\u00a0g y dura lo mismo.`],
  [3, (d) => !d.gas && d.g >= 0.35 && d.g < 0.86 && `Aquí todo pesa un ${Math.round((1 - d.g) * 100)}\u00a0% menos, también las cajas de la mudanza.`],
  [3, (d) => !d.gas && d.g > 0.92 && d.g < 1.08 && 'La gravedad es casi la de casa: una taza de café pesa lo que una taza de café.'],
  [3, (d) => !d.gas && d.g > 1.3 && `Aquí todo pesa ${num(d.g, 1)} veces lo que en casa. La siesta deja de ser opcional.`],
  [1, (d) => !d.gas && d.escape > 0.4 && d.escape < 14 && `Para despegar hacen falta ${num(d.escape, 1)}\u00a0km/s. La Libélula los da al segundo intento.`],
  [3, (d) => FIRMES.has(d.tipo) && d.radioKm >= 1700 && `Dar la vuelta a pie, sin parar a merendar, lleva ${num((2 * Math.PI * d.radioKm) / 120)} días.`],
  [3, (d) => FIRMES.has(d.tipo) && d.radioKm < 1700 && `El horizonte queda a ${num(Math.sqrt(2 * d.radioKm * 0.0017), 1)}\u00a0km. Da tiempo a ir a mirar qué hay detrás y volver con el café caliente.`],
  [3, (d) => d.tipo === 'ciudad' && `Cruzarla en metro de punta a punta son ${num((Math.PI * d.radioKm) / 1920)} días, sin contar los transbordos.`],
  [3, (d) => !d.fijo && d.dia < 16 && `Amanece cada ${num(d.dia, 1)}\u00a0h. A la segunda vez ya no pilla por sorpresa.`],
  [3, (d) => !d.fijo && d.dia >= 16 && d.dia < 22 && `El día dura ${num(d.dia, 1)}\u00a0h. Las que faltan se quitan de los recados.`],
  [3, (d) => !d.fijo && d.dia >= 22 && d.dia < 27 && `El día dura ${num(d.dia, 1)}\u00a0h, casi como en casa. Cuesta no quedarse.`],
  [2, (d) => !d.fijo && d.dia >= 27 && d.dia < 72 && `El día dura ${num(d.dia, 1)}\u00a0h, y las ${num(d.dia - 24, 1)} que sobran van enteras a la sobremesa.`],
  [3, (d) => !d.fijo && d.dia >= 72 && `Un día dura aquí ${num(d.dia / 24, 1)} de los de casa. Se madruga una vez y ya está hecho.`],
  [3, (d) => !d.gas && d.t <= -120 && `Hace ${grados(d.t)}. El aliento no hace nube: tintinea.`],
  [3, (d) => !d.gas && d.t > -120 && d.t < -8 && `Hace ${grados(d.t)}. Nada que no arreglen dos mantas y una sopa.`],
  [3, (d) => !d.gas && d.t >= 14 && d.t <= 27 && `Hace ${grados(d.t)}: manga corta, y una chaqueta por si refresca.`],
  [3, (d) => !d.gas && d.t > 48 && d.t <= 200 && `Hace ${grados(d.t)} a la sombra. Falta encontrar la sombra.`],
  [3, (d) => !d.gas && d.t > 330 && d.t < 800 && `Hace ${grados(d.t)}. El plomo sería aquí un refresco.`],
  [3, (d) => !d.gas && d.t >= 800 && `Hace ${grados(d.t)}. El pan se tuesta solo, y por los dos lados a la vez.`],
  [2, (d) => d.gas && d.t < 0 && `En lo alto de las nubes hace ${grados(d.t)}, y corre el aire.`],
  [3, (d) => /respirable/.test(d.aire) && !/casi/.test(d.aire) && 'El aire se respira sin casco. MALK-OS recomienda casco de todas formas.'],
  [3, (d) => d.gas && d.densidad < 1 && `Pesa tan poco para su tamaño que flotaría en una bañera. Habría que encontrar una de ${num(Math.ceil(d.radioKm / 4500) * 10000)}\u00a0km.`],
  [3, (d) => d.gas && d.radioKm > 30000 && `Dentro cabrían ${num(Math.round((d.radioKm / 6371) ** 3))} Tierras, y quedaría sitio para las llaves.`],
  [3, (d) => d.lunas.length === 1 && `Su única luna se llama ${d.lunas[0].nombre} y enseña siempre la misma cara, la buena.`],
  [3, (d) => d.lunas.length === 2 && `Sus dos lunas, ${d.lunas[0].nombre} y ${d.lunas[1].nombre}, se adelantan por turnos y ninguna lleva la cuenta.`],
  [3, (d) => {
    if (d.lunas.length < 3) return null;
    const mayor = d.lunas.reduce((a, b) => (b.radio > a.radio ? b : a)), veloz = d.lunas[0];
    return `De sus ${d.lunas.length} lunas, ${mayor.nombre} es la más grande ${mayor === veloz ? 'y también la que más corre' : `y ${veloz.nombre}, la que más corre`}.`;
  }],
  [2, (d) => !d.gas && d.tipo !== 'ciudad' && !d.lunas.length && !d.anillos && !d.acompanado && !d.fijo && 'No tiene lunas, así que la noche es noche de verdad y se ve todo lo demás.'],
];

function fill(tpl, vars) {
  return tpl.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '').replace(/(?<!\p{L})([Dd]e|[Aa]) el(?!\p{L})/gu, '$1l');
}

/**
 * Las frases de la ficha. Todo sale de un azar propio, para que cambiar un texto no cambie el planeta.
 * d: { tipo, variante, gas, g, escape, radioKm, densidad, t, dia, fijo, aire, lunas, anillos, anchoAnillos, acompanado, aurora, rasgos, anomalia, contexto }
 */
function redacta(seed, d) {
  const r = makeRng(seed, 'lore');
  const ciclo = r.int(212, 989);
  const v = {
    ciclo, doblada: 1026 - ciclo, reciente: r.int(1010, 1025), nave: r.pick(NAVES), pulso: r.int(3, 41), cuenta: num(r.int(1200, 98000)), rato: r.int(40, 700), piedras: r.int(12, 940),
    lugar: r.pick(LUGARES[d.tipo]), aurora: d.aurora, n: d.lunas.length, anillos: num(d.anchoAnillos),
  };
  const di = (lista) => fill(r.pick(lista), v);
  const donde = d.gas ? 'gas' : d.tipo === 'ciudad' ? 'ciudad' : 'suelo';
  const R = RETRATO[d.tipo];
  const origen = di(ORIGEN);
  const retrato = di(Array.isArray(R) ? R : R[d.variante] ?? Object.values(R)[0]);
  const rasgo = d.rasgos.length && r.chance(0.7) ? di(RASGOS[r.pick(d.rasgos)]) : null;
  const datos = DATOS.map(([peso, f]) => [f(d), peso]).filter(([frase]) => frase);
  const dato = datos.length ? r.weighted(datos) : null;
  // La mitad de las veces habla el sitio y la otra mitad, cualquiera
  const leyenda = di(LEYENDAS[r.chance(0.5) ? donde : 'todos']);
  const bajada = donde !== 'suelo' ? donde : d.t > 150 ? 'horno' : 'templado';
  const consejo = di(CONSEJOS[r.chance(0.4) ? bajada : 'todos']);
  // El final y el orden también cambian: con el mismo esqueleto, todas las fichas suenan igual
  const lleno = !!d.anomalia && !!rasgo;
  const final = r.weighted(lleno ? [[[leyenda], 4], [[dato], 3], [[consejo], 2]] : [[[dato, leyenda], 5], [[leyenda, consejo], 3], [[dato, consejo], 3], [[leyenda], 2]]);
  const orden = r();
  const frases = orden < 0.5 ? [origen, retrato, d.anomalia, rasgo, d.contexto, ...final]
    : orden < 0.8 || !d.anomalia ? [retrato, d.anomalia, rasgo, origen, d.contexto, ...final]
      : [d.anomalia, retrato, rasgo, origen, d.contexto, ...final];
  return frases.filter(Boolean);
}
