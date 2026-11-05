// DOM overlay: title, HUD, story cards, toasts, banners, discoveries, pause menu. No game logic here.

const GIFT_ICON = { sunwings: '☀️', bigsip: '🍯', scent: '🌸', badtaste: '🤢', eyespots: '👁️',
  steady: '🪶', nightsight: '🌙', glide: '🪂', compass: '🧭', brave: '💪', flock: '🦋', traveller: '🏅',
  fur: '🧥', sunseeker: '🌞', quick: '⚡', store: '🏺', sharp: '🔭' };

function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
const describeHelper = (v) => v < 0.3 ? 'free flight' : v < 1 ? 'a little' : v < 1.8 ? 'lots' : 'nearly flies itself';

export function createUI({ chapter, chapters = [], settings = { helper: 1.2, volume: 0.7, muted: false, narration: true, shadows: true },
  onStart, onNewGame, onFly, onHelper, onVolume, onMute, onNextTrack, onChapter, onRestart, onPause, onResume, onNarration = () => {}, onShuffle = () => {}, onShadows = () => {},
  onLearning = () => {}, onCopyStats = () => {}, onReplayStory = () => {} }) {
  const root = document.getElementById('overlay');

  // ---------- HUD
  const hud = el('div', 'hud'); hud.hidden = true;
  const tank = el('div', 'tank'); tank.appendChild(el('div')); hud.appendChild(tank);
  const label = el('div', 'label'); hud.appendChild(label);
  const gifts = el('div', 'gifts'); hud.appendChild(gifts);
  const speedEl = el('div', 'speed'); speedEl.innerHTML = '<span class="on"></span><span class="on"></span><span class="on"></span><span></span><span></span><span></span>'; speedEl.title = 'Speed: SHIFT faster, Z slower'; hud.appendChild(speedEl);
  const hudx = el('div', 'hudx'); const sunEl = el('span'); const windEl = el('span'); const pantryEl = el('div', 'pantry'); hudx.append(sunEl, windEl, pantryEl); hud.appendChild(hudx);
  root.appendChild(hud);

  const topright = el('div', 'topright'); topright.hidden = true;
  const discBtn = el('button', null, 'Discoveries'); topright.appendChild(discBtn);
  const pauseBtn = el('button', 'pause-btn', '⏸'); pauseBtn.title = 'Pause (Esc)'; topright.appendChild(pauseBtn);
  root.appendChild(topright);
  pauseBtn.onclick = () => onPause();

  // ---------- discoveries
  const disc = el('div', 'disc'); disc.hidden = true;
  const discClose = el('button', 'close', 'Close'); disc.appendChild(discClose);
  disc.appendChild(el('h2', null, 'Discoveries'));
  const discList = el('ul'); disc.appendChild(discList);
  root.appendChild(disc);
  discBtn.onclick = () => { disc.hidden = false; }; discClose.onclick = () => { disc.hidden = true; };

  // ---------- title
  const title = el('div', 'card');
  title.innerHTML = `<h1>🦋 ${chapter.title ?? 'Butterfly Garden'}</h1><p>${chapter.subtitle ?? ''}</p>`;
  const trow = el('div', 'row'); title.appendChild(trow);
  const startBtn = el('button', 'big', 'Start'); trow.appendChild(startBtn);
  const newBtn = el('button', null, 'New game'); newBtn.hidden = true; trow.appendChild(newBtn);
  const slider = el('div', 'slider'); slider.innerHTML = `<span>Helper wings</span>`;
  const range = document.createElement('input'); range.type = 'range'; range.min = '0'; range.max = '2.5'; range.step = '0.1'; range.value = String(settings.helper); slider.appendChild(range);
  const rangeVal = el('span', null, describeHelper(settings.helper)); slider.appendChild(rangeVal);
  title.appendChild(slider);
  const chRow = el('div', 'row'); title.appendChild(chRow);
  const chapterButtons = (row) => { for (const c of chapters) { const b = el('button', 'small' + (c.id === chapter.id ? ' on' : ''), `${c.locked ? '🔒 ' : ''}${c.subtitle}${c.done ? ' ✓' : ''}`); if (c.locked) b.title = 'Finish every season to open this'; b.onclick = () => onChapter(c.id); row.appendChild(b); } };
  chapterButtons(chRow);
  title.appendChild(el('div', 'keys', 'Arrows ← → turn · ↑ ↓ up and down · SHIFT faster · Z slower · SPACE fold wings and hide · ESC pause<br>or hold the mouse and drag, wheel for speed'));
  root.appendChild(title);
  startBtn.onclick = () => onStart();
  newBtn.onclick = () => onNewGame();

  // ---------- pause menu
  const menu = el('div', 'card menu'); menu.hidden = true;
  menu.appendChild(el('h1', null, '⏸ Paused'));
  const resumeBtn = el('button', 'big', 'Resume'); menu.appendChild(resumeBtn); resumeBtn.onclick = () => onResume();
  const mHelper = el('div', 'row'); mHelper.innerHTML = '<span>Helper wings</span>';
  const mRange = document.createElement('input'); mRange.type = 'range'; mRange.min = '0'; mRange.max = '2.5'; mRange.step = '0.1'; mRange.value = String(settings.helper); mHelper.appendChild(mRange);
  const mRangeVal = el('span', null, describeHelper(settings.helper)); mHelper.appendChild(mRangeVal); menu.appendChild(mHelper);
  const mSound = el('div', 'row'); mSound.innerHTML = '<span>Sound</span>';
  const vol = document.createElement('input'); vol.type = 'range'; vol.min = '0'; vol.max = '100'; vol.step = '5'; vol.value = String(Math.round(settings.volume * 100)); mSound.appendChild(vol);
  const muteBtn = el('button', 'small' + (settings.muted ? ' on' : ''), 'Mute'); mSound.appendChild(muteBtn); menu.appendChild(mSound);
  const mMusic = el('div', 'row'); mMusic.appendChild(el('span', null, '🎵')); const trackName = el('span', null, ''); mMusic.appendChild(trackName);
  const nextBtn = el('button', 'small', 'Next track'); mMusic.appendChild(nextBtn); menu.appendChild(mMusic);
  const mCh = el('div', 'row'); mCh.appendChild(el('span', null, 'Chapter')); chapterButtons(mCh); menu.appendChild(mCh);
  const mNar = el('div', 'row'); mNar.appendChild(el('span', null, '🗣️ Narration'));
  const narBtn = el('button', 'small' + (settings.narration !== false ? ' on' : ''), settings.narration !== false ? 'On' : 'Off'); mNar.appendChild(narBtn);
  mNar.appendChild(el('span', null, '· Shadows'));
  const shBtn = el('button', 'small' + (settings.shadows !== false ? ' on' : ''), settings.shadows !== false ? 'On' : 'Off'); mNar.appendChild(shBtn); menu.appendChild(mNar);
  shBtn.onclick = () => { const v = !shBtn.classList.contains('on'); shBtn.classList.toggle('on', v); shBtn.textContent = v ? 'On' : 'Off'; onShadows(v); };
  narBtn.onclick = () => { const v = !narBtn.classList.contains('on'); narBtn.classList.toggle('on', v); narBtn.textContent = v ? 'On' : 'Off'; onNarration(v); };
  const mLearn = el('div', 'row'); mLearn.appendChild(el('span', null, '📊 Learning data'));
  const learnBtn = el('button', 'small' + (settings.learning !== false ? ' on' : ''), settings.learning !== false ? 'On' : 'Off'); mLearn.appendChild(learnBtn);
  const copyBtn = el('button', 'small', 'Copy report'); copyBtn.title = 'Where she got stuck, for the next polish round'; mLearn.appendChild(copyBtn); menu.appendChild(mLearn);
  learnBtn.onclick = () => { const v = !learnBtn.classList.contains('on'); learnBtn.classList.toggle('on', v); learnBtn.textContent = v ? 'On' : 'Off'; onLearning(v); };
  copyBtn.onclick = () => onCopyStats();
  const mStory = el('div', 'row');
  const replayBtn = el('button', 'small', '▶ Watch story again'); mStory.appendChild(replayBtn); menu.appendChild(mStory);
  replayBtn.onclick = () => onReplayStory();
  const mBottom = el('div', 'row');
  const shuffleBtn = el('button', 'small', '🎲 Shuffle garden'); shuffleBtn.title = 'A new layout for this chapter'; mBottom.appendChild(shuffleBtn); shuffleBtn.onclick = () => onShuffle();
  const restartBtn = el('button', 'small', 'Restart chapter'); mBottom.appendChild(restartBtn); restartBtn.onclick = () => onRestart();
  menu.appendChild(mBottom);
  root.appendChild(menu);
  vol.oninput = () => onVolume(+vol.value / 100);
  muteBtn.onclick = () => { const m = !muteBtn.classList.contains('on'); muteBtn.classList.toggle('on', m); onMute(m); };
  nextBtn.onclick = () => onNextTrack();
  const setHelper = (v, from) => { if (from !== range) range.value = String(v); if (from !== mRange) mRange.value = String(v); rangeVal.textContent = mRangeVal.textContent = describeHelper(v); onHelper(v); };
  range.oninput = () => setHelper(+range.value, range);
  mRange.oninput = () => setHelper(+mRange.value, mRange);

  // ---------- story card, toast, banner, flash, end
  const card = el('div', 'card'); card.hidden = true;
  const cardGlyph = el('div', 'card-glyph'); cardGlyph.hidden = true; card.appendChild(cardGlyph);
  const cardFly = el('span', 'card-firefly'); cardFly.hidden = true; card.appendChild(cardFly);
  const cardText = el('p'); card.appendChild(cardText);
  const cardBtn = el('button', 'big', 'Fly!'); card.appendChild(cardBtn);
  root.appendChild(card);
  cardBtn.onclick = () => onFly();

  // story caption: narration text the parent can read, plus a skip hint (no reading needed to play)
  const storyBar = el('div', 'storybar'); storyBar.hidden = true;
  const storyText = el('p'); storyBar.appendChild(storyText);
  storyBar.appendChild(el('small', null, 'Enter to skip'));
  root.appendChild(storyBar);

  const toastEl = el('div', 'toast'); toastEl.hidden = true; root.appendChild(toastEl);
  let toastTimer = null;

  const banner = el('div', 'banner'); banner.hidden = true;
  const bannerText = el('div'); banner.appendChild(bannerText);
  const bar = el('div', 'bar'); bar.appendChild(el('div')); banner.appendChild(bar);
  root.appendChild(banner);

  const flashEl = el('div', 'flash'); root.appendChild(flashEl);
  const starEl = el('div', 'star', '⭐'); root.appendChild(starEl);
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
    setMission(i, n, targetName, colour, legsDone = 0, legsTotal = 3) {
      const legs = Array.from({ length: legsTotal }, (_, k) => `<span class="leg${k < legsDone ? ' on' : ''}"></span>`).join('');
      label.innerHTML = `<span class="legs">${legs}</span><span class="dot" style="background:#${(colour ?? 0xffffff).toString(16).padStart(6, '0')}"></span><span>Fly to: ${targetName}</span><small class="dim">  ${i + 1}/${n}</small>`;
    },
    showCard(text, button = 'Fly!', opts = {}) {
      cardText.textContent = text;
      cardBtn.textContent = button;
      const glyph = opts.glyph ?? '';
      cardGlyph.textContent = glyph;
      cardGlyph.hidden = !glyph;
      cardGlyph.style.setProperty('--accent', opts.colour != null ? `#${opts.colour.toString(16).padStart(6, '0')}` : 'rgba(232,180,90,0.5)');
      card.classList.toggle('big-story', !!opts.big || !!glyph);
      cardFly.hidden = !opts.big;
      card.hidden = false;
    },
    hideCard() { card.hidden = true; },
    showStory(text) { storyText.textContent = text; storyBar.hidden = false; },
    hideStory() { storyBar.hidden = true; },
    setHudVisible(v) { hud.hidden = !v; topright.hidden = !v; },
    cardOpen() { return !title.hidden || !card.hidden || !end.hidden; },
    toast(titleText, text, ms = 4500) {
      toastEl.innerHTML = `<b>${titleText}</b>${text}`; toastEl.hidden = false; toastEl.style.opacity = '1';
      clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastEl.style.opacity = '0'; setTimeout(() => { toastEl.hidden = true; }, 400); }, ms);
    },
    hideToast() { clearTimeout(toastTimer); toastEl.hidden = true; toastEl.style.opacity = '0'; },
    showBanner(kind, text) {
      if (!kind) { banner.hidden = true; return; }
      banner.hidden = false; banner.className = `banner ${kind}`; bannerText.textContent = text; bar.hidden = kind !== 'encounter';
    },
    setBannerProgress(p) { bar.firstChild.style.width = `${Math.round((1 - p) * 100)}%`; },
    celebrate() { starEl.classList.remove('show'); void starEl.offsetWidth; starEl.classList.add('show'); },
    flash() { flashEl.style.transition = 'none'; flashEl.style.opacity = '0.85'; requestAnimationFrame(() => { flashEl.style.transition = 'opacity 0.6s'; flashEl.style.opacity = '0'; }); },
    setDiscoveries(list) {
      discList.innerHTML = list.length ? '' : '<li>Nothing yet. Fly to a flower!</li>';
      for (const d of list) { const li = el('li', null, `<b>${d.kind === 'gift' ? '🎁 ' : '💡 '}${d.title}</b>${d.text}`); discList.appendChild(li); }
    },
    showPause(name) { trackName.textContent = name; mRange.value = String(range.value); mRangeVal.textContent = describeHelper(+range.value); menu.hidden = false; },
    hidePause() { menu.hidden = true; },
    setTrackName(name) { trackName.textContent = name; },
    setSunset(s) { sunEl.textContent = s == null ? '' : `🌇 ${Math.max(0, Math.ceil(s))}s`; },
    setWind(w, heading) {
      if (w == null || w < 0.3) { windEl.innerHTML = ''; return; }
      const deg = Math.round(-(heading ?? 0) * 180 / Math.PI);
      windEl.innerHTML = `🍃 <span class="arrow" style="transform: rotate(${deg - 90}deg)">➤</span> ${w >= 2 ? 'strong' : w >= 1.2 ? 'medium' : 'light'}`;
    },
    setSpeed(mul) {
      const n = mul >= 1.6 ? 6 : mul >= 1.3 ? 5 : mul >= 1.1 ? 4 : mul >= 0.85 ? 3 : mul >= 0.65 ? 2 : 1;
      speedEl.querySelectorAll('span').forEach((sp, i) => { sp.className = i < n ? (i >= 3 ? 'on boost' : 'on') : ''; });
    },
    setPantry(n, total) { pantryEl.innerHTML = ''; if (total == null) return; for (let i = 0; i < total; i++) pantryEl.appendChild(el('span', i < n ? 'on' : '')); },
    showEnd(text, next) {
      end.innerHTML = `<h1>${chapter.endTitle ?? 'Chapter complete'}</h1><p>${text}</p>`;
      if (next) { const b = el('button', 'big', next.nextLabel); b.onclick = () => onChapter(next.nextId); end.appendChild(b); }
      if (chapter.endNote) end.appendChild(el('small', null, chapter.endNote));
      end.hidden = false;
    },
  };
}
