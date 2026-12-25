// Trabajo por partes. Lo largo se escribe como generador, con un `yield` entre faena y faena, y se adelanta en tandas cortas que sueltan
// la página entre una y otra: así la cortina de carga no se para, y la web puede cargar la nave detrás de lo que se esté leyendo.
//
// Esperar a una promesa ya cumplida no suelta la página, un setTimeout encadenado pierde 4 ms cada vez, y con la nave dormida detrás de la
// web no llega ningún fotograma. Un mensaje a uno mismo hace las tres cosas bien.
const canal = new MessageChannel(), enEspera = []; canal.port1.onmessage = () => enEspera.shift()?.();

/** Suelta la página un instante. */
export const turno = () => new Promise(r => { enEspera.push(r); canal.port2.postMessage(0); });

/** Hace un trabajo en tandas de unos `ms` milisegundos y devuelve su resultado. La primera también espera su turno: varios trabajos pedidos a la vez no se juntan. */
export async function porTandas(obra, ms = 8) {
  for (;;) {
    await turno();
    const fin = performance.now() + ms; let r;
    do { r = obra.next(); if (r.done) return r.value; } while (performance.now() < fin);
  }
}
