// preferencias.js · Cuándo se ve la cinemática de arranque (sin Three.js: lo lee también apertura.js antes que nada).
//
// Se guarda en localStorage: { modo: 'siempre' | 'primera' | 'nunca', vista: fecha ISO }.
// La URL manda sobre lo guardado: ?intro=1, #intro o #modo=intro la fuerzan; ?intro=0 la quita.

const CLAVE = 'malkevnia.intro.v1';
const MODOS = ['siempre', 'primera', 'nunca'];

const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE) || '{}') || {}; } catch { return {}; } };
const guardar = (p) => { try { localStorage.setItem(CLAVE, JSON.stringify(p)); } catch { /* sin almacenamiento (visor en modo privado) */ } };

/** 'siempre' | 'primera' | 'nunca' (por defecto 'primera') */
export function preferenciaIntro() { const m = leer().modo; return MODOS.includes(m) ? m : 'primera'; }
export function setPreferenciaIntro(modo) { const p = leer(); p.modo = MODOS.includes(modo) ? modo : 'primera'; guardar(p); }
export function introVista() { return !!leer().vista; }
export function marcarIntroVista() { const p = leer(); p.vista = new Date().toISOString(); guardar(p); }
/** Para volver a verla como si fuera la primera vez. */
export function olvidarIntroVista() { const p = leer(); delete p.vista; guardar(p); }

/** Lo que pide la URL: true (verla), false (no verla) o null (no dice nada). */
export function introEnURL(loc = location) {
  try {
    const q = new URLSearchParams(loc.search).get('intro');
    if (q === '1' || q === 'si') return true;
    if (q === '0' || q === 'no') return false;
    const h = loc.hash.replace(/^#/, '').trim().toLowerCase();
    if (h === 'intro' || h === 'cinematica' || new URLSearchParams(h).get('modo') === 'intro') return true;
  } catch { /* URL rara */ }
  return null;
}

/** ¿Toca reproducirla? Respeta la URL y la preferencia guardada. */
export function debeVerseIntro() {
  const url = introEnURL();
  if (url != null) return url;
  const modo = preferenciaIntro();
  return modo === 'siempre' || (modo === 'primera' && !introVista());
}
