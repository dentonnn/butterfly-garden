import { writeFileSync } from 'node:fs';
const PORT = 9223, PAGE = 'http://127.0.0.1:8941/?chapter=bush';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const t = await (await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(PAGE)}`, { method: 'PUT' })).json();
const ws = new WebSocket(t.webSocketDebuggerUrl);
let id = 1; const pend = new Map(); const errs = [];
ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); });
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
const send = (method, params = {}) => new Promise((res) => { const i = id++; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result?.result?.value; };
await send('Page.enable'); await send('Runtime.enable'); await send('Page.bringToFront');
await ev('localStorage.clear()'); await send('Page.reload', { ignoreCache: true });
for (let i = 0; i < 60; i++) { if (await ev('typeof window.__bg === "function"')) break; await wait(250); }
await wait(600);
const out = {};
out.chapter = await ev('__bg().chapter');
out.fence = await ev('__bg().fenceRadius');
out.zones = await ev(`(() => { const s = __bgScene(); let g = null; s.traverse(o => { if (o.name === 'zones') g = o; }); return g ? { meshes: g.children.length } : null; })()`);
out.counts = await ev(`(() => { const g = __bgGarden(); return { occluders: g.occluders.length, flowers: g.flowers.size }; })()`);
await ev(`document.querySelector('.card:not([hidden]) button.big').click()`); await wait(400);
// skip the intro + opening scenes
for (let i = 0; i < 3; i++) { await ev(`window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', bubbles: true }))`); await wait(500); if (await ev('!__bgStory().active')) break; }
await ev(`document.querySelector('.card:not([hidden]) button.big').click()`); await wait(1200);
out.playing = await ev('!__bg().paused');
const shot = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync('.smoke/bush-wide.png', Buffer.from(shot.result.data, 'base64'));
// look outward from a far flower to catch another zone
await ev(`(() => { const z = (__bgZones()?.zones ?? []).find(z => z.kind === 'petalplateau') ?? __bgZones().zones[0]; __bgTeleport(z.x, 5, z.z, 0); })()`);
await wait(1200);
const shot2 = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync('.smoke/bush-far.png', Buffer.from(shot2.result.data, 'base64'));
out.fps = await ev(`(() => new Promise(res => { let n = 0; const t0 = performance.now(); const tick = () => { n++; if (performance.now() - t0 < 1000) requestAnimationFrame(tick); else res(n); }; requestAnimationFrame(tick); }))()`);
out.zoneKinds = await ev(`(__bgZones()?.zones ?? []).map(z => z.kind)`);
  out.errors = errs;
console.log(JSON.stringify(out, null, 2));
ws.close();
