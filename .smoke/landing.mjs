const PORT = 9223, PAGE = 'http://127.0.0.1:8941/?chapter=spring';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const t = await (await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(PAGE)}`, { method: 'PUT' })).json();
const ws = new WebSocket(t.webSocketDebuggerUrl);
let id = 1; const pend = new Map();
ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } });
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
const send = (method, params = {}) => new Promise((res) => { const i = id++; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result?.result?.value; };
await send('Page.enable'); await send('Runtime.enable'); await send('Page.bringToFront');
await ev('localStorage.clear()'); await send('Page.reload', { ignoreCache: true });
for (let i = 0; i < 60; i++) { if (await ev('typeof window.__bg === "function"')) break; await wait(250); }
await ev(`document.querySelector('.card:not([hidden]) button.big').click()`); await wait(400);
await ev(`document.querySelector('.card:not([hidden]) button.big').click()`); await wait(300);
for (let i = 0; i < 10; i++) { if (await ev('__bg().paused === false')) break; await ev(`(() => { const b = document.querySelector('.card:not([hidden]) button.big'); return b ? (b.click(), 'clicked') : 'none'; })()`); await wait(300); }
const out = { paused: await ev('__bg().paused') };
// hold her on the first target flower until she lands
out.flower = await ev(`(() => { const b = __bg(); const id = 'lantana'; const f = __bg().flowers.find(x => x[0] === id); return f; })()`);
out.before = await ev(`(() => { const l = document.querySelector('.label'); return { on: l.querySelectorAll('.leg.on').length, voice: __bgVoice.state }; })()`);
// teleport onto the flower repeatedly until the mission records the drink
await ev(`(() => { const st = __bgGarden().flowers.get('lantana'); const p = st.data.pos; window.__hold = setInterval(() => __bgTeleport(p.x, p.y, p.z, 0), 80); })()`);
for (let i = 0; i < 30; i++) { await wait(250); if (await ev('__bg().ms.targetPos > 0')) break; }
await ev('clearInterval(window.__hold)');
out.after = await ev(`(() => { const l = document.querySelector('.label'); return { on: l.querySelectorAll('.leg.on').length, targetPos: __bg().ms.targetPos, voice: __bgVoice.state }; })()`);
out.queued = await ev(`(() => { const s = __bgVoice.state; return s && s.queue ? s.queue.slice(0, 5) : s; })()`);
await wait(2500);
out.spoken = await ev('__bgVoice.state');
console.log(JSON.stringify(out, null, 2));
ws.close();
