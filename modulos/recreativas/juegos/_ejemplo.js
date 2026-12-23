/**
 * Juego de EJEMPLO (no sale en la sala): enseña el contrato que cumple cada máquina.
 * «Recolector»: mueve la lanzadera, coge las estrellas y esquiva los meteoritos.
 *
 * Lo mínimo que exporta un juego: metadatos + crear(api) → { iniciar, actualizar, dibujar }.
 * Opcionales: piloto (demo automática), fondo (fondo del título), pausar, reanudar, terminar, destruir.
 */
export default {
  id: 'ejemplo',
  titulo: 'Recolector',
  subtitulo: 'Juego de ejemplo',
  descripcion: 'Coge estrellas con la lanzadera y esquiva los meteoritos.',
  color: '#8affc1',
  colores: ['#8affc1', '#b59bff'],
  ancho: 320, alto: 240,
  mando: { direcciones: 'cuatro', botones: { a: 'Turbo' } },
  instrucciones: ['◀ ▶ ▲ ▼ mueve la lanzadera', 'A turbo · coge estrellas, esquiva rocas'],
  records: [3000, 2400, 1800, 1200, 600],

  crear(api) {
    const { ancho, alto, PALETA } = api;
    const parts = api.crearParticulas(200);
    const cielo = api.crearEstrellas(ancho, alto, { n: 70, azar: api.azar });
    let nave, estrellas, rocas, vidas, invul, tRoca, muriendo;

    function nuevaEstrella() { return { x: api.azar.entre(20, ancho - 20), y: api.azar.entre(30, alto - 20), f: api.azar() * 6 }; }

    return {
      iniciar() {
        nave = { x: ancho / 2, y: alto / 2, vx: 0, vy: 0 };
        estrellas = [nuevaEstrella(), nuevaEstrella(), nuevaEstrella()];
        rocas = []; vidas = 3; invul = 1.5; tRoca = 1; muriendo = 0;
        parts.vaciar();
      },

      actualizar(dt) {
        const e = api.entrada;
        cielo.actualizar(dt, -20, 0);
        parts.actualizar(dt);
        if (muriendo) { muriendo -= dt; if (muriendo <= 0) api.fin(); return; }

        const v = e.a ? 170 : 110;
        nave.vx += (e.x * v - nave.vx) * Math.min(1, dt * 8);
        nave.vy += (e.y * v - nave.vy) * Math.min(1, dt * 8);
        nave.x = api.limitar(nave.x + nave.vx * dt, 8, ancho - 8);
        nave.y = api.limitar(nave.y + nave.vy * dt, 22, alto - 8);
        if (e.pulsa('a')) api.sonido.tono({ f: 220, f2: 440, dur: 0.15, tipo: 'sawtooth', vol: 0.05 });
        invul = Math.max(0, invul - dt);

        for (const s of estrellas) {
          if (Math.hypot(s.x - nave.x, s.y - nave.y) < 12) {
            api.sumar(100);
            parts.emitir(s.x, s.y, { n: 16, vel: 80, color: PALETA.ambar, vida: 0.5 });
            api.sonido.arpegio([76, 83], { paso: 0.05, vol: 0.08 });
            Object.assign(s, nuevaEstrella());
          }
        }

        tRoca -= dt;
        if (tRoca <= 0) {
          tRoca = Math.max(0.35, 1.3 - api.tiempo * 0.02);
          rocas.push({ x: ancho + 10, y: api.azar.entre(26, alto - 10), v: api.azar.entre(60, 110 + api.tiempo * 2), r: api.azar.entre(5, 10) });
        }
        for (const r of rocas) r.x -= r.v * dt;
        rocas = rocas.filter(r => r.x > -20);

        if (!invul) for (const r of rocas) {
          if (Math.hypot(r.x - nave.x, r.y - nave.y) < r.r + 5) {
            vidas--; invul = 2;
            api.temblor(4, 0.3); api.destello(PALETA.rojo, 0.2);
            api.sonido.ruido({ dur: 0.5, vol: 0.2, filtro: 1200, filtro2: 100 });
            parts.emitir(nave.x, nave.y, { n: 40, vel: 120, colores: [PALETA.rosa, PALETA.ambar, PALETA.blanco], vida: 0.8 });
            if (vidas <= 0) muriendo = 1.4;
            break;
          }
        }
      },

      dibujar(g) {
        cielo.dibujar(g, api.t);
        for (const s of estrellas) {
          const k = 3 + Math.sin(api.t * 6 + s.f);
          g.globalCompositeOperation = 'lighter';
          g.drawImage(api.halo(PALETA.ambar, 8), s.x - 8, s.y - 8, 16, 16);
          g.globalCompositeOperation = 'source-over';
          g.fillStyle = PALETA.ambar; g.fillRect(s.x - k / 2, s.y - k / 2, k, k);
        }
        g.fillStyle = '#6b5a8f';
        for (const r of rocas) { g.beginPath(); g.arc(r.x, r.y, r.r, 0, Math.PI * 2); g.fill(); }
        if (!muriendo && (!invul || Math.floor(api.t * 12) % 2)) {
          g.fillStyle = PALETA.verde;
          g.beginPath(); g.moveTo(nave.x + 8, nave.y); g.lineTo(nave.x - 6, nave.y - 5); g.lineTo(nave.x - 3, nave.y); g.lineTo(nave.x - 6, nave.y + 5); g.closePath(); g.fill();
        }
        parts.dibujar(g);
        // marcador
        api.texto(api.formato(api.puntos), 6, 3, { tam: 16, color: PALETA.blanco });
        api.texto('RÉCORD ' + api.formato(Math.max(api.record, api.puntos)), ancho / 2, 3, { tam: 16, color: PALETA.ambar, alinear: 'center' });
        api.texto('♥'.repeat(Math.max(0, vidas)), ancho - 6, 3, { tam: 16, color: PALETA.rosa, alinear: 'right' });
      },

      // demo: ir hacia la estrella más cercana apartándose de las rocas
      piloto() {
        let best = estrellas[0], bd = 1e9;
        for (const s of estrellas) { const d = Math.hypot(s.x - nave.x, s.y - nave.y); if (d < bd) { bd = d; best = s; } }
        let dx = best.x - nave.x, dy = best.y - nave.y;
        for (const r of rocas) { const d = Math.hypot(r.x - nave.x, r.y - nave.y); if (d < 40) { dx -= (r.x - nave.x) * 3; dy -= (r.y - nave.y) * 3; } }
        return { left: dx < -4, right: dx > 4, up: dy < -4, down: dy > 4 };
      },

      fondo(g, t) {
        cielo.actualizar(1 / 60, -20, 0);
        cielo.dibujar(g, t);
      },
    };
  },
};
