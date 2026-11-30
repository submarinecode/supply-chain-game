const KEY = 'hw-ops-lab-v1';

function blank() {
  return { v: 1, sound: true, cleared: {}, best: {} };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return blank();
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.v !== 1) return blank();
    parsed.cleared = parsed.cleared || {};
    parsed.best = parsed.best || {};
    if (typeof parsed.sound !== 'boolean') parsed.sound = true;
    return parsed;
  } catch {
    return blank();
  }
}

export function writeSave(save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Private mode and blocked storage still leave the in-memory copy.
  }
}

export function rememberRun(save, levelId, cost, grade) {
  save.cleared[levelId] = true;
  const prev = save.best[levelId];
  if (!prev || cost < prev.cost) save.best[levelId] = { cost, grade };
  writeSave(save);
}
