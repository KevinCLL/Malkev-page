#!/usr/bin/env node
// luzde.mjs · De qué línea sale cada luz de un sitio.  node pruebas/reves/luzde.mjs ../ciudades/corona.js 36 101
import { construye } from './taller.mjs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const [f, ...n] = process.argv.slice(2), T = process.env.TALLER || '/tmp/taller', { Obra } = await import(pathToFileURL(T + '/modulos/historia/motor/obra.js').href); const push = Array.prototype.push, de = new Map();
Array.prototype.push = function (...a) { if (a.length === 1 && a[0] && typeof a[0] === 'object' && ('fuerza' in a[0] || 'alcance' in a[0]) && 'g' in a[0]) de.set(a[0], new Error().stack.split('\n').slice(2, 9).map(x => x.trim().replace(/.*modulos\//, '').replace(/\)$/, '')).filter(x => !/motor\/sitio/.test(x)).slice(0, 4).join(' < ')); return push.apply(this, a); };
const { R } = await construye(f); Array.prototype.push = push; for (const i of n) { const l = R.obra.luces[+i]; console.log(i, JSON.stringify(l).slice(0, 260), '\n   ', de.get(l)); } process.exit(0);
