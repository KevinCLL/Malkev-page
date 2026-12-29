// telar-hilo.js · El otro hilo de telar.js: una capa por encargo.
import { capa } from './detalle.js';
onmessage = ({ data: { tipo, lado } }) => { const c = capa(tipo, lado); postMessage({ tipo, capa: c }, [c.buffer]); };
