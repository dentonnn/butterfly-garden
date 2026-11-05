import { writeFileSync } from 'node:fs';
const PORT = 9223, PAGE = 'http://127.0.0.1:8941/?chapter=spring';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const t = await (await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(PAGE)}`, { method: 'PUT' })).json();
const ws = new WebSocket(t.webSocketDebuggerUrl);
let id = 1; const pend = new Map(); const errs = [];
ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); });
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
const send = (method, params = {}) => new Promise((res) => { const i = id++; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result?.result?.value; };
const key = (code) => ev(`window.dispatchEvent(new KeyboardEvent('keydown', { code: '${code}', bubbles: true }))`);
const shot = async (name) => { const s = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`.smoke/${name}.png`, Buffer.from(s.result.data, 'base64')); };
await send('Page.enable'); await send('Runtime.enable'); await send('Page.bringToFront');
await ev('localStorage.clear()'); await send('Page.reload', { ignoreCache: true });
for (let i = 0; i < 60; i++) { if (await ev('typeof window.__bg === "function"')) break; await wait(250); }
const out = {};
await wait(800);
out.intro = await ev('__bgStory()');
out.caption = await ev(`document.querySelector('.storybar p')?.textContent ?? null`);
out.titleHidden = await ev(`document.querySelector('#overlay .card').hidden`);
await shot('story-intro');
// mashing arrows must not skip
for (let i = 0; i < 6; i++) await key('ArrowLeft');
await wait(300);
out.afterMash = await ev('__bgStory()');
// Enter skips to the title
await key('Enter'); await wait(500);
out.afterSkip = await ev('__bgStory()');
out.titleShown = await ev(`!document.querySelector('#overlay .card').hidden`);
// Start on a fresh save plays the chapter scene
await ev(`document.querySelector('.card:not([hidden]) button.big').click()`); await wait(700);
out.openScene = await ev('__bgStory()');
await shot('story-spring');
await key('Enter'); await wait(500);
out.afterOpenSkip = await ev('__bgStory()');
out.card = await ev(`(() => { const c = [...document.querySelectorAll('#overlay .card')].find(n => n.querySelector('.card-glyph')); return c ? { hidden: c.hidden, big: c.className.includes('big-story'), glyph: c.querySelector('.card-glyph').textContent, text: c.querySelector('p').textContent } : null; })()`);
await shot('story-card');
// pause -> replay
await key('Escape'); await wait(300);
out.replay = await ev(`(() => { const b = [...document.querySelectorAll('#overlay button')].find(n => n.textContent.includes('Watch story again')); if (!b) return 'no button'; b.click(); return 'clicked'; })()`);
await wait(500);
out.afterReplay = await ev('__bgStory()');
out.errors = errs;
console.log(JSON.stringify(out, null, 2));
ws.close();
