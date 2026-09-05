// DOM overlay: title, HUD, story cards, toasts, banners, discoveries. No game logic here.

const GIFT_ICON = { sunwings: '☀️', bigsip: '🍯', scent: '🌸', badtaste: '🤢', eyespots: '👁️' };

function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

export function createUI({ onStart, onNewGame, onFly, onHelper }) {
  const root = document.getElementById('overlay');

  const hud = el('div', 'hud'); hud.hidden = true;
  const tank = el('div', 'tank'); tank.appendChild(el('div')); hud.appendChild(tank);
  const label = el('div', 'label'); hud.appendChild(label);
  const gifts = el('div', 'gifts'); hud.appendChild(gifts);
  root.appendChild(hud);

  const topright = el('div', 'topright'); topright.hidden = true;
  const discBtn = el('button', null, 'Discoveries'); topright.appendChild(discBtn);
  root.appendChild(topright);

  const disc = el('div', 'disc'); disc.hidden = true;
  const discClose = el('button', 'close', 'Close'); disc.appendChild(discClose);
  disc.appendChild(el('h2', null, 'Discoveries'));
  const discList = el('ul'); disc.appendChild(discList);
  root.appendChild(disc);
  discBtn.onclick = () => { disc.hidden = false; }; discClose.onclick = () => { disc.hidden = true; };

  const title = el('div', 'card');
  title.innerHTML = `<h1>🦋 Butterfly Garden</h1><p>A spring afternoon</p>`;
  const trow = el('div', 'row'); title.appendChild(trow);
  const startBtn = el('button', 'big', 'Start'); trow.appendChild(startBtn);
  const newBtn = el('button', null, 'New game'); newBtn.hidden = true; trow.appendChild(newBtn);
  const slider = el('div', 'slider'); slider.innerHTML = `<span>Helper wings</span>`;
  const range = document.createElement('input'); range.type = 'range'; range.min = '0'; range.max = '2.5'; range.step = '0.1'; range.value = '1.2'; slider.appendChild(range);
  const rangeVal = el('span', null, 'lots'); slider.appendChild(rangeVal);
  title.appendChild(slider);
  title.appendChild(el('div', 'keys', 'Arrows ← → turn · ↑ ↓ up and down · SPACE fold wings and hide<br>or hold the mouse and drag'));
  root.appendChild(title);
  const describeHelper = (v) => v < 0.3 ? 'free flight' : v < 1 ? 'a little' : v < 1.8 ? 'lots' : 'nearly flies itself';
  range.oninput = () => { rangeVal.textContent = describeHelper(+range.value); onHelper(+range.value); };
  startBtn.onclick = () => onStart();
  newBtn.onclick = () => onNewGame();

  const card = el('div', 'card'); card.hidden = true;
  const cardText = el('p'); card.appendChild(cardText);
  const cardBtn = el('button', 'big', 'Fly!'); card.appendChild(cardBtn);
  root.appendChild(card);
  cardBtn.onclick = () => onFly();

  const toastEl = el('div', 'toast'); toastEl.hidden = true; root.appendChild(toastEl);
  let toastTimer = null;

  const banner = el('div', 'banner'); banner.hidden = true;
  const bannerText = el('div'); banner.appendChild(bannerText);
  const bar = el('div', 'bar'); bar.appendChild(el('div')); banner.appendChild(bar);
  root.appendChild(banner);

  const flashEl = el('div', 'flash'); root.appendChild(flashEl);

  const end = el('div', 'card'); end.hidden = true; root.appendChild(end);

  return {
    showTitle({ canContinue }) { title.hidden = false; startBtn.textContent = canContinue ? 'Continue' : 'Start'; newBtn.hidden = !canContinue; },
    hideTitle() { title.hidden = true; hud.hidden = false; topright.hidden = false; },
    helperValue() { return +range.value; },
    setTank(v) { tank.firstChild.style.width = `${Math.round(v * 100)}%`; tank.classList.toggle('low', v < 0.2); },
    setGifts(ids, all) {
      gifts.innerHTML = '';
      for (const g of all) { const d = el('div', 'gift' + (ids.includes(g.id) ? ' on' : ''), GIFT_ICON[g.id] ?? '★'); d.title = g.name; gifts.appendChild(d); }
    },
    setMission(i, n, targetName, colour) {
      label.innerHTML = `<span>Mission ${i + 1} of ${n}</span> · <span class="dot" style="background:#${(colour ?? 0xffffff).toString(16).padStart(6, '0')}"></span><span>Fly to: ${targetName}</span>`;
    },
    showCard(text, button = 'Fly!') { cardText.textContent = text; cardBtn.textContent = button; card.hidden = false; },
    hideCard() { card.hidden = true; },
    toast(titleText, text, ms = 4500) {
      toastEl.innerHTML = `<b>${titleText}</b>${text}`; toastEl.hidden = false; toastEl.style.opacity = '1';
      clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastEl.style.opacity = '0'; setTimeout(() => { toastEl.hidden = true; }, 400); }, ms);
    },
    showBanner(kind, text) {
      if (!kind) { banner.hidden = true; return; }
      banner.hidden = false; banner.className = `banner ${kind}`; bannerText.textContent = text; bar.hidden = kind !== 'encounter';
    },
    setBannerProgress(p) { bar.firstChild.style.width = `${Math.round((1 - p) * 100)}%`; },
    flash() { flashEl.style.transition = 'none'; flashEl.style.opacity = '0.85'; requestAnimationFrame(() => { flashEl.style.transition = 'opacity 0.6s'; flashEl.style.opacity = '0'; }); },
    setDiscoveries(list) {
      discList.innerHTML = list.length ? '' : '<li>Nothing yet. Fly to a flower!</li>';
      for (const d of list) { const li = el('li', null, `<b>${d.kind === 'gift' ? '🎁 ' : '💡 '}${d.title}</b>${d.text}`); discList.appendChild(li); }
    },
    showEnd(text) { end.innerHTML = `<h1>🌼 Spring is over</h1><p>${text}</p><small>Summer is the caterpillar's chapter. Coming soon.</small>`; end.hidden = false; },
  };
}
