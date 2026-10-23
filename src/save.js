// Saved-progress normalisation. A save can be partial (an older build, or the shuffle
// button which only writes a new seed), so every field is validated before use.
export function normalizeSave(raw) {
  if (!raw || typeof raw !== 'object' || raw.done) return null;
  const arr = (v) => (Array.isArray(v) ? v : []);
  return {
    missionIndex: Number.isInteger(raw.missionIndex) && raw.missionIndex >= 0 ? raw.missionIndex : 0,
    gifts: arr(raw.gifts),
    discoveries: arr(raw.discoveries),
    layers: arr(raw.layers),
    pantry: Number.isFinite(raw.pantry) ? raw.pantry : 0,
    rewards: arr(raw.rewards),
  };
}
