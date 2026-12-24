// Abre `node probar` como quien la lanza a mano, en su propia consola, y pulsa Ctrl+C. No es lo mismo que matarla: la consola se
// lo dice a la vez a todos los programas que cuelgan de ella, también a los servidores.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';

// En Windows, Ctrl+C solo se puede mandar desde dentro de la consola: este PowerShell deja la suya y se engancha a la otra.
const POWERSHELL = `
$ErrorActionPreference = 'Stop'
$p = Start-Process -FilePath $env:MK_NODE -ArgumentList $env:MK_ARGS -PassThru -WindowStyle Minimized
$null = $p.Handle
[Console]::Out.WriteLine("abierta $($p.Id)")
$null = [Console]::In.ReadLine()
$k = Add-Type -PassThru -Name Consola -Namespace Mk -MemberDefinition '
  [DllImport("kernel32.dll")] public static extern bool FreeConsole();
  [DllImport("kernel32.dll")] public static extern bool AttachConsole(uint pid);
  [DllImport("kernel32.dll")] public static extern bool SetConsoleCtrlHandler(IntPtr h, bool ignorar);
  [DllImport("kernel32.dll")] public static extern bool GenerateConsoleCtrlEvent(uint que, uint grupo);'
$null = $k::FreeConsole()
if (-not $k::AttachConsole([uint32]$p.Id)) { throw 'no puedo entrar en su consola' }
$null = $k::SetConsoleCtrlHandler([IntPtr]::Zero, $true)
$null = $k::GenerateConsoleCtrlEvent(0, 0)
if ($p.WaitForExit(60000)) { [Console]::Out.WriteLine("cerrada $($p.ExitCode)") }
else {
  Get-CimInstance Win32_Process | Where-Object { $_.Name -match 'node|postgres|pg_ctl|cmd' } | ForEach-Object { [Console]::Out.WriteLine("vivo $($_.ProcessId) de $($_.ParentProcessId): $($_.CommandLine)") }
  [Console]::Out.WriteLine('colgada')
  Stop-Process -Id $p.Id -Force
}
`;

export function abrirEnConsola(args) {
  const dicho = [];
  if (process.platform !== 'win32') {
    const p = spawn(process.execPath, args, { detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    for (const flujo of [p.stdout, p.stderr]) createInterface({ input: flujo }).on('line', (l) => dicho.push(l));
    const fin = once(p, 'exit').then(([codigo]) => codigo);
    return { dicho, fin, ctrlC: () => { process.kill(-p.pid, 'SIGINT'); return fin; } };
  }
  const p = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', POWERSHELL], {
    env: { ...process.env, MK_NODE: process.execPath, MK_ARGS: args.map((a) => `"${a}"`).join(' ') }, stdio: ['pipe', 'pipe', 'pipe'],
  });
  for (const flujo of [p.stdout, p.stderr]) createInterface({ input: flujo }).on('line', (l) => dicho.push(l));
  const fin = once(p, 'close').then(() => { const l = dicho.find((x) => x.startsWith('cerrada ')); return l ? Number(l.slice(8)) : null; });
  return { dicho, fin, ctrlC: () => { p.stdin.write('\n'); return fin; } };
}
