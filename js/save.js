import { LEGACY_SAVE_KEY, SAVE_KEY } from './brand.js';

function blank() {
  return { v: 1, sound: true, cleared: {}, best: {} };
}

function readKey(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.v !== 1) return null;
    parsed.cleared = parsed.cleared || {};
    parsed.best = parsed.best || {};
    if (typeof parsed.sound !== 'boolean') parsed.sound = true;
    return parsed;
  } catch {
    return null;
  }
}

export function loadSave() {
  const current = readKey(SAVE_KEY);
  if (current) return current;
  const legacy = readKey(LEGACY_SAVE_KEY);
  if (legacy) {
    writeSave(legacy);
    return legacy;
  }
  return blank();
}

export function writeSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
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
