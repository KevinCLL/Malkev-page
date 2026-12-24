// seguro.js · Cuentas de sombreador que no dan píxeles imposibles
//
// Un solo píxel que no sea un número (NaN) o que valga infinito se convierte, al pasar por el resplandor o por la lente de un
// agujero negro, en un cuadrado negro o en una mancha. Casi todos salen de pow() con la base negativa, y eso pasa donde menos se
// espera: con multimuestreo, lo que llega del vértice se extrapola fuera de los triángulos finos, y un valor de 0 a 1 se sale.
//
//   elev(x, y)    pow() que no admite bases negativas
//   cuad(x)       x al cuadrado (pow(x, 2.0) tampoco vale si x puede ser negativo)
//   imposible(c)  ¿tiene este color algo que no sea un número normal?
//   limpio(c)     el color sin imposibles ni negativos

export const SEGURO_GLSL = /* glsl */`
float elev(float x, float y){ return pow(max(x, 0.0), y); }
float cuad(float x){ return x * x; }
// Se miran los bits: isnan() se lo puede saltar un compilador que dé por hecho que nunca pasa
bool imposible(vec3 c){ uvec3 b = floatBitsToUint(c) & uvec3(0x7f800000u); return b.x == 0x7f800000u || b.y == 0x7f800000u || b.z == 0x7f800000u; }
vec3 limpio(vec3 c){ return imposible(c) ? vec3(0.0) : max(c, 0.0); }
`;
