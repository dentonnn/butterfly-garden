// Saved-progress normalisation. A save can be partial (an older build, or the shuffle
// button which only writes a new seed), so every field is validated before use.
// `missionCount` is the selected chapter's mission count: an index outside it cannot be
// loaded safely, so the whole save is rejected rather than resuming a mission that is not there.
const strings = (v) => (Array.isArray(v) ? v.filter(x => typeof x === 'string') : []);
const discovery = (d) => {
  if (!d || typeof d !== 'object') return null;
  if (d.kind !== 'fact' && d.kind !== 'gift') return null;
  if (typeof d.id !== 'string' || typeof d.title !== 'string' || typeof d.text !== 'string') return null;
  const out = { kind: d.kind, id: d.id, title: d.title, text: d.text };
  if (typeof d.flowerId === 'string') out.flowerId = d.flowerId;
  return out;
};

export function normalizeSave(raw, missionCount) {
  if (!Number.isInteger(missionCount) || missionCount <= 0) return null;
  if (!raw || typeof raw !== 'object' || raw.done) return null;
  const idx = raw.missionIndex;
  // a nonnegative integer beyond the chapter's missions is impossible progress: reject the save
  if (Number.isInteger(idx) && idx >= missionCount) return null;
  return {
    missionIndex: Number.isInteger(idx) && idx >= 0 ? idx : 0,
    gifts: strings(raw.gifts),
    discoveries: (Array.isArray(raw.discoveries) ? raw.discoveries : []).map(discovery).filter(Boolean),
    layers: strings(raw.layers),
    pantry: Number.isFinite(raw.pantry) ? Math.max(0, Math.floor(raw.pantry)) : 0,
    rewards: strings(raw.rewards),
  };
}
