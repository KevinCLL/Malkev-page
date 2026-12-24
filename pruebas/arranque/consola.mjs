// Abre `node probar` como quien la lanza a mano, en su propia consola, y pulsa Ctrl+C. No es lo mismo que matarla: la consola se
// lo dice a la vez a todos los programas que cuelgan de ella, también a los servidores y a PostgreSQL.
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { setTimeout as esperar } from 'node:timers/promises';

// En Windows, Ctrl+C solo se puede mandar desde dentro de la consola: este PowerShell deja la suya y se engancha a la otra.
const POWERSHELL = `
$ErrorActionPreference = 'Stop'
$k = Add-Type -PassThru -Name Consola -Namespace Mk -MemberDefinition '
  [DllImport("kernel32.dll")] public static extern bool FreeConsole();
  [DllImport("kernel32.dll")] public static extern bool AttachConsole(uint pid);
  [DllImport("kernel32.dll")] public static extern bool SetConsoleCtrlHandler(IntPtr h, bool sordo);
  [DllImport("kernel32.dll")] public static extern bool GenerateConsoleCtrlEvent(uint que, uint grupo);
  [DllImport("kernel32.dll")] public static extern uint GetConsoleProcessList(uint[] pids, uint caben);
  [DllImport("kernel32.dll")] public static extern bool GetConsoleSelectionInfo(int[] info);
  [DllImport("kernel32.dll")] public static extern IntPtr GetConsoleWindow();
  [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr ventana, uint que, IntPtr a, IntPtr b);'
# Las máquinas del CI lanzan sus programas sordos al Ctrl+C, y eso se hereda.
$null = $k::SetConsoleCtrlHandler([IntPtr]::Zero, $false)
$p = Start-Process -FilePath $env:MK_NODE -ArgumentList $env:MK_ARGS -PassThru -WindowStyle Minimized
$null = $p.Handle
[Console]::Out.WriteLine("abierta $($p.Id)")
$null = [Console]::In.ReadLine()
$null = $k::FreeConsole()
if (-not $k::AttachConsole([uint32]$p.Id)) { throw 'no puedo entrar en su consola' }
if ($env:MK_CLIC) {
  $null = $k::SendMessage($k::GetConsoleWindow(), 0x0112, [IntPtr]0xFFF2, [IntPtr]::Zero) # «Marcar», en el menú de la ventana
  $s = New-Object int[] 4
  $null = $k::GetConsoleSelectionInfo($s)
  [Console]::Out.WriteLine("seleccionando $($s[0])")
}
$null = $k::SetConsoleCtrlHandler([IntPtr]::Zero, $true)
$null = $k::GenerateConsoleCtrlEvent(0, 0)
if ($p.WaitForExit(30000)) { [Console]::Out.WriteLine("cerrada $($p.ExitCode)") }
else {
  $l = New-Object uint32[] 64
  $n = $k::GetConsoleProcessList($l, 64)
  Get-CimInstance Win32_Process | Where-Object { $l[0..($n - 1)] -contains $_.ProcessId } | ForEach-Object { [Console]::Out.WriteLine("vivo $($_.ProcessId) de $($_.ParentProcessId): $($_.CommandLine)") }
  [Console]::Out.WriteLine('colgada')
  taskkill /T /F /PID $p.Id | Out-Null
}
`;

/** Con `clic`, la consola se queda como al hacer clic dentro: Windows se pone a seleccionar texto y hace esperar a quien escriba en ella. */
export function abrirEnConsola(args, { clic = false } = {}) {
  const dicho = [];
  if (process.platform !== 'win32') {
    const p = spawn(process.execPath, args, { detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    for (const flujo of [p.stdout, p.stderr]) createInterface({ input: flujo }).on('line', (l) => dicho.push(l));
    const fin = once(p, 'exit').then(([codigo]) => codigo);
    const ctrlC = async () => {
      // El aviso les llega a todos a la vez, y a veces los servidores se van antes de que se entere quien los lanzó: aquí, siempre.
      for (const hijo of spawnSync('pgrep', ['-P', String(p.pid)], { encoding: 'utf8' }).stdout.match(/\d+/g) ?? []) process.kill(Number(hijo), 'SIGINT');
      await esperar(100);
      process.kill(-p.pid, 'SIGINT');
      return fin;
    };
    return { dicho, fin, ctrlC };
  }
  const p = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', POWERSHELL], {
    env: { ...process.env, MK_NODE: process.execPath, MK_ARGS: args.map((a) => `"${a}"`).join(' '), MK_CLIC: clic ? '1' : '' }, stdio: ['pipe', 'pipe', 'pipe'],
  });
  for (const flujo of [p.stdout, p.stderr]) createInterface({ input: flujo }).on('line', (l) => dicho.push(l));
  const fin = once(p, 'close').then(() => { const l = dicho.find((x) => x.startsWith('cerrada ')); return l ? Number(l.slice(8)) : null; });
  return { dicho, fin, ctrlC: () => { p.stdin.write('\n'); return fin; } };
}
