// cuenta los sonidos que tiemblan: cada vez que algo se conecta a un parámetro (uso.cjs)
try { performance.setResourceTimingBufferSize(6000); } catch {}
window.__temblores = 0; { const P = AudioNode.prototype, c = P.connect; P.connect = function (a, ...r) { if (a instanceof AudioParam) window.__temblores++; return c.call(this, a, ...r); }; }
