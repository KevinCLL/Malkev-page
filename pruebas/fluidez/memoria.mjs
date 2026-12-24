// Cuánta memoria se lleva la nave, en MB: la que usa la página, la de todos los procesos del navegador y, en Windows, la que
// ocupan en la tarjeta gráfica. En un ordenador sin tarjeta, las texturas se guardan en la memoria normal y todo sale en «navegador».
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { promisify } from 'node:util';

const ejecutar = promisify(execFile), MB = 1024 * 1024;

// Los contadores de Windows cambian de nombre con el idioma; estas clases, no.
const enWindows = async (pids) => {
  const orden = `$p=@(${pids.join(',')});Get-Process -Id $p -ErrorAction SilentlyContinue|%{"p $($_.PrivateMemorySize64)"};Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUProcessMemory -ErrorAction SilentlyContinue|?{$p -contains [int]($_.Name -split '_')[1]}|%{"t $($_.DedicatedUsage)"}`;
  const { stdout } = await ejecutar('powershell', ['-NoProfile', '-NonInteractive', '-Command', orden], { windowsHide: true }), suma = (q) => stdout.split(/\r?\n/).filter((l) => l.startsWith(q)).reduce((s, l) => s + Number(l.slice(2)), 0);
  return { navegador: suma('p '), tarjeta: suma('t ') };
};
const enLinux = (pids) => ({
  navegador: pids.reduce((s, pid) => {
    try { return s + Number(readFileSync(`/proc/${pid}/smaps_rollup`, 'utf8').match(/^Pss:\s+(\d+)/m)[1]) * 1024; } catch { return s; }
  }, 0),
});

/** Devuelve la función que la mira. `limpia`: antes tira lo que ya no se usa, que para la página un momento. */
export async function memoria(b, p) {
  const navegador = await b.newBrowserCDPSession(), pagina = await p.context().newCDPSession(p);
  return async ({ limpia = false } = {}) => {
    if (limpia) await pagina.send('HeapProfiler.collectGarbage');
    const { usedSize, embedderHeapUsedSize = 0, backingStorageSize = 0 } = await pagina.send('Runtime.getHeapUsage');
    const pids = (await navegador.send('SystemInfo.getProcessInfo')).processInfo.map((x) => x.id);
    const { navegador: procesos, tarjeta } = await (process.platform === 'win32' ? enWindows(pids) : enLinux(pids)), mb = (v) => Math.round(v / MB);
    return { 'página MB': mb(usedSize + embedderHeapUsedSize + backingStorageSize), 'navegador MB': mb(procesos), ...(tarjeta ? { 'tarjeta MB': mb(tarjeta) } : {}) };
  };
}
