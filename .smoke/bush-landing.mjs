const PORT = 9223, PAGE = 'http://127.0.0.1:8941/?chapter=bush';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const t = await (await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(PAGE)}`, { method: 'PUT' })).json();
const ws = new WebSocket(t.webSocketDebuggerUrl);
let id = 1; const pend = new Map();
ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } });
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
const send = (method, params = {}) => new Promise((res) => { const i = id++; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result?.result?.value; };
const key = () => ev(`window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', bubbles: true }))`);
await send('Page.enable'); await send('Runtime.enable'); await send('Page.bringToFront');
await ev('localStorage.clear()'); await send('Page.reload', { ignoreCache: true });
for (let i = 0; i < 60; i++) { if (await ev('typeof window.__bg === "function"')) break; await wait(250); }
await ev(`document.querySelector('.card:not([hidden]) button.big').click()`); await wait(500);
for (let i = 0; i < 4; i++) { if (!(await ev('__bgStory().active'))) break; await key(); await wait(600); }
if (await ev('__bgStory().active')) await key();
await wait(600);
for (let i = 0; i < 10; i++) { if (await ev('__bg().paused === false')) break; const b = await ev(`(() => { const b = document.querySelector('.card:not([hidden]) button.big'); if (!b) return false; b.click(); return true; })()`); if (!b) break; await wait(300); }
const out = { paused: await ev('__bg().paused') };
await ev(`(() => { const st = __bgGarden().flowers.get('buddleia-spike'); const p = st.data.pos; window.__hold = setInterval(() => __bgTeleport(p.x, p.y, p.z, 0), 80); })()`);
for (let i = 0; i < 40; i++) { await wait(250); if (await ev('__bg().ms.targetPos > 0')) break; }
await ev('clearInterval(window.__hold)');
out.landed = await ev(`({ targetPos: __bg().ms.targetPos, pips: document.querySelectorAll('.label .leg.on').length })`);
console.log(JSON.stringify(out, null, 2));
ws.close();
