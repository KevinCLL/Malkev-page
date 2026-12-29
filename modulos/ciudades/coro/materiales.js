// Materiales del Coro: espuma cocida, algas trenzadas, nácar, coral y lo que trae la marea.
import { colorEspuma } from '../comun/espuma.js';
export const M = {
  espuma: { tipo: 'espuma', color: colorEspuma(), rugosidad: 0.78, translucido: 0.32 }, espumaDentro: { tipo: 'espuma', color: colorEspuma('#e6e6ee', { tinte: '#c3a9e2', verdin: 0 }), rugosidad: 0.82, translucido: 0.35 }, espumaSuelo: { tipo: 'espuma', color: '#cfd8e2', rugosidad: 0.85 },
  estera: { tipo: 'tela', color: '#9a8450', rugosidad: 0.95 }, estera2: { tipo: 'tela', color: '#6c558f', rugosidad: 0.95 }, estera3: { tipo: 'tela', color: '#5f7553', rugosidad: 0.95 }, cojin: { tipo: 'tela', color: '#8f5fb0', rugosidad: 0.9 }, cojin2: { tipo: 'tela', color: '#d98a6a', rugosidad: 0.9 },
  cabo: { tipo: 'tela', color: '#46503a', rugosidad: 0.9 }, caboClaro: { tipo: 'tela', color: '#8d8455', rugosidad: 0.9 }, alga: { tipo: 'planta', color: '#4f6b3c', rugosidad: 0.6, translucido: 0.5 }, algaRoja: { tipo: 'planta', color: '#8c3f5e', rugosidad: 0.55, translucido: 0.55 },
  nacar: { tipo: 'liso', color: '#eadfee', rugosidad: 0.2, metal: 0.12 }, coral: { tipo: 'piedra', color: '#dd7f86', rugosidad: 0.75 }, coralClaro: { tipo: 'piedra', color: '#f0c3b4', rugosidad: 0.8 }, deriva: { tipo: 'madera', color: '#8b7464', rugosidad: 0.85 }, piedra: { tipo: 'piedra', color: '#8f8aa3', rugosidad: 0.9 }, chapa: { tipo: 'chapa', color: '#a9adc2', rugosidad: 0.35, metal: 0.85 },
  vidrioTibio: { tipo: 'vidrio', color: '#ffc98c', rugosidad: 0.12, brillo: 0.85 }, vidrioDentro: { tipo: 'vidrio', color: '#c9b4ee', rugosidad: 0.25, brillo: 0.7 },
  lampara: { tipo: 'liso', color: '#ffd499', brillo: 2.7, rugosidad: 0.5 }, lamparaTenue: { tipo: 'liso', color: '#ffcf92', brillo: 1.2, rugosidad: 0.5 },
};
