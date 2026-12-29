// entrada
await listo; const M = window.M || motor; S = window.sitio; S.poner(0.15, 0, 2.05, 0, -0.05); await S.avanzar(0.5);
---
// radio
S.poner(0, 0, -0.75, 0, -0.45); await S.avanzar(0.4);
---
// estante
S.poner(-0.35, 0, -0.1, Math.PI / 2, 0); await S.avanzar(0.4);
---
// mesa
S.poner(0, 0, 1.4, 0, -0.75); await S.avanzar(0.4);
---
// sillon
S.poner(-0.7, 0, 0.6, -2.0, -0.2); await S.avanzar(0.4);
---
// puerta
S.poner(-0.3, 0, -0.9, Math.PI + 0.1, -0.05); await S.avanzar(0.4);
