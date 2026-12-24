const PI = Math.PI;
const piloto = `
  globalThis.piloto = (seg, ayudar = true) => {
    const { sala, player } = demo, e = sala.state, r = { fugas: 0, bombas: 0, anillos: 0, critico: 0, atencion: 0, min: 1 }; let espera = 0;
    for (let i = 0; i < seg * 30 && (e.turno?.activo ?? false); i++) {
      sala.update(1 / 30, player); espera -= 1 / 30;
      if (e.nivel === 'critico') r.critico++; if (e.nivel === 'atencion') r.atencion++; r.min = Math.min(r.min, e.estabilidad);
      if (!ayudar) continue;
      for (const c of sala.controles()) if (c.tipo === 'valvula') { /* se ajustan abajo */ }
      const T = e.temperatura;
      sala.interact('v-refrigerante', { valor: Math.min(1, Math.max(0, 0.5 + (T - 0.48) * 2.2)) });
      sala.interact('v-inyector', { valor: Math.min(1, e.demanda / (0.55 + 0.45 * Math.max(0.3, e.contencion))) });
      sala.interact('v-reserva', { valor: e.refrigerante < 0.82 && e.reserva > 0.05 ? 1 : 0 });
      sala.interact('v-alivio', { valor: e.presion > 0.78 ? 1 : 0 });
      if (espera > 0) continue;
      const a = e.averias[0]; if (!a) continue;
      if (a.tipo === 'fuga') { sala.interact('fuga-' + a.lugar.slice(-1)); r.fugas++; espera = 0.6; }
      else if (a.tipo === 'contencion') {
        const k = e.anillos.findIndex(x => x.desalineacion > 0), an = e.anillos[k];
        if (!e.calibrando) sala.sim.accion('calibrando', true);
        const f = Math.atan2(Math.sin(an.fase), Math.cos(an.fase)); if (Math.abs(f) < sala.sim.VENTANA_ANILLO * 0.4) { const q = sala.sim.accion('fijarAnillo'); if (q.acierto) r.anillos++; espera = 0.4; }
      } else { sala.interact('bomba'); r.bombas++; espera = 0.6; }
    }
    return { ...r, resta: e.turno ? +(e.turno.duracion - e.turno.tiempo).toFixed(1) : null, puntos: e.turno ? Math.round(e.turno.puntos) : null, nivel: e.nivel, mejor: e.mejorTurno };
  };`;
export default [
  { n: 'consola-cerca', x: 3.0, z: 13.25, yaw: PI / 2, pitch: -0.35, js: piloto + "return sala.controles().filter(c => c.activo).map(c => c.id + ' ' + c.etiqueta)", ms: 1200 },
  { n: 'turno-inicio', x: 9.0, z: 12.6, yaw: PI / 2, pitch: 0, js: "const r = sala.interact('consola'); return [r, piloto(20)]", ms: 1000 },
  { n: 'turno-medio', x: 8.4, z: 13.6, yaw: PI / 2 + 0.2, pitch: 0, js: "return piloto(100)", ms: 1000 },
  { n: 'turno-fin', js: "const r = piloto(200); return [r, sala.modo]", ms: 1500 },
  { n: 'turno-critico', x: 8.4, z: 13.6, yaw: PI / 2 + 0.2, pitch: 0, js: "sala.cerrarModo(); sala.sim.accion('regulador', false); sala.forzarAveria('contencion'); let n = 0; while (e.contencion > 0.5 && n++ < 2400) sala.update(1/30, player); return [n, e.contencion, e.nivel, e.temperatura]", ms: 1200 },
  { n: 'turno-tras', js: "sala.cerrarModo(); let n = 0; while (!e.enParada && n++ < 6000) sala.update(1/30, player); const m = n; n = 0; const motivos = []; while (e.enParada && n++ < 9000) { sala.update(1/30, player); const a = e.averias[0]; if (a?.tipo === 'contencion' && n > 60) { const k = e.anillos.findIndex(x => x.desalineacion > 0); if (k >= 0) sala.sim.accion('fijarAnillo'); } const q = sala.sim.puedeArrancar(); if (motivos.at(-1) !== (q.motivo || 'listo')) motivos.push(q.motivo || 'listo'); if (q.ok) sala.interact('consola'); } let k = 0; while (e.arranque > 0 && k++ < 3000) sala.update(1/30, player); return [m / 30, n / 30, k / 30, motivos, e.nivel, e.modo]", s: 2, ms: 900 },
];
