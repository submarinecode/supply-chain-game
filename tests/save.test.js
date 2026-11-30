import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { COMPANY_MARK, LEGACY_SAVE_KEY, SAVE_KEY, SIGN_LINES } from '../js/brand.js';
import { introPages } from '../js/content.js';
import { textWidth } from '../js/font.js';
import { loadSave, rememberRun } from '../js/save.js';

function memoryStorage(seed = {}) {
  const store = new Map(Object.entries(seed));
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
  };
}

function barsClear(left, center, right) {
  const leftEnd = 4 + textWidth(left);
  const centerStart = Math.floor((256 - textWidth(center)) / 2);
  const centerEnd = centerStart + textWidth(center);
  const rightStart = 252 - textWidth(right);
  assert.ok(leftEnd + 4 <= centerStart, `${left} overlaps ${center}`);
  assert.ok(centerEnd + 4 <= rightStart, `${center} overlaps ${right}`);
  assert.ok(rightStart >= 0);
}

describe('save', () => {
  it('copies a Harbor & Wick save into the Squawk key', () => {
    const legacy = {
      v: 1,
      sound: false,
      cleared: { bullwhip: true },
      best: { bullwhip: { cost: 12600, grade: 'A' } },
    };
    globalThis.localStorage = memoryStorage({
      [LEGACY_SAVE_KEY]: JSON.stringify(legacy),
    });
    const save = loadSave();
    assert.equal(save.sound, false);
    assert.equal(save.cleared.bullwhip, true);
    assert.deepEqual(save.best.bullwhip, { cost: 12600, grade: 'A' });
    assert.deepEqual(JSON.parse(localStorage.getItem(SAVE_KEY)), legacy);
    assert.equal(localStorage.getItem(LEGACY_SAVE_KEY), JSON.stringify(legacy));
  });

  it('keeps the Squawk save when both keys exist', () => {
    globalThis.localStorage = memoryStorage({
      [SAVE_KEY]: JSON.stringify({ v: 1, sound: true, cleared: { bullwhip: true }, best: {} }),
      [LEGACY_SAVE_KEY]: JSON.stringify({ v: 1, sound: false, cleared: {}, best: {} }),
    });
    const save = loadSave();
    assert.equal(save.sound, true);
    assert.equal(save.cleared.bullwhip, true);
    assert.equal(JSON.parse(localStorage.getItem(SAVE_KEY)).sound, true);
  });

  it('writes new progress only to the Squawk key', () => {
    globalThis.localStorage = memoryStorage();
    const save = loadSave();
    rememberRun(save, 'bullwhip', 10400, 'A');
    assert.equal(save.best.bullwhip.grade, 'A');
    assert.equal(localStorage.getItem(LEGACY_SAVE_KEY), null);
    assert.equal(JSON.parse(localStorage.getItem(SAVE_KEY)).best.bullwhip.cost, 10400);
  });
});

describe('pixel headers', () => {
  it('keeps the company mark inside the 256-wide bars', () => {
    assert.equal(COMPANY_MARK, 'SQUAWK LOGISTICS CORP');
    assert.ok(textWidth(COMPANY_MARK) <= 256);
    barsClear('WK 24', COMPANY_MARK, 'WHOLESALER');
    barsClear('DEBRIEF', COMPANY_MARK, 'A');
    barsClear('OPS LAB', COMPANY_MARK, 'RC-100');
    const titleLeft = 8 + textWidth(COMPANY_MARK);
    const titleRight = 250 - textWidth('OPS LAB');
    assert.ok(titleLeft + 4 <= titleRight);
  });

  it('fits the yard sign and the briefing memo', () => {
    const widest = Math.max(...SIGN_LINES.map((line) => textWidth(line)));
    const board = widest + 16;
    assert.ok(board <= 256);
    assert.deepEqual(SIGN_LINES, ['SQUAWK LOGISTICS', 'CORP.']);
    const memo = introPages('bullwhip')[0];
    assert.ok(memo.includes(COMPANY_MARK));
    assert.ok(memo.length <= 16);
    for (const line of memo) assert.ok(textWidth(line) <= 236, line);
  });
});
