// aparte-hilo.js · El otro hilo de aparte.js: carga el módulo que le digan y llama a la función que le pidan.
const llevables = (r, s = new Set()) => { if (ArrayBuffer.isView(r)) s.add(r.buffer); else if (r && typeof r === 'object') for (const x of Object.values(r)) llevables(x, s); return s; };
let cola = Promise.resolve(); onmessage = ({ data: { id, url, nombre, args } }) => { cola = cola.then(async () => { try { const r = await (await import(url))[nombre](...args); postMessage({ id, r }, [...llevables(r)]); } catch (e) { postMessage({ id, mal: String(e) }); } }); };
