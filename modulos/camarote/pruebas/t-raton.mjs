import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 800, height: 600 } })).newPage();
await p.setContent('<canvas id=c width=800 height=600 style="position:fixed;inset:0"></canvas><script>window.L=[];c.onclick=()=>c.requestPointerLock().catch(e=>L.push("no "+e.name));document.addEventListener("mousemove",e=>L.push([!!document.pointerLockElement,e.movementX,e.movementY,e.clientX]))</script>');
await p.mouse.click(100, 100); await p.waitForTimeout(300); await p.mouse.move(300, 200); await p.mouse.move(400, 200); await p.mouse.move(420, 210); await p.waitForTimeout(200); console.log(JSON.stringify(await p.evaluate(() => L))); await b.close();
