import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { LEVELS, debriefCopy, introPages } from '../js/content.js';
import { GRADE_NOTE } from '../js/content.js';
import { glyphOf, textWidth, wrapText } from '../js/font.js';

function differs(a, b) {
  assert.notDeepEqual(glyphOf(a), glyphOf(b), `${a} and ${b} share a glyph`);
}

describe('desk face', () => {
  it('keeps I, J, l, and 1 distinct, with serifs on I', () => {
    const I = glyphOf('I');
    assert.ok(I.rows[0].includes('##'), 'I needs a top bar');
    assert.ok(I.rows.at(-1).includes('##'), 'I needs a bottom bar');
    const J = glyphOf('J');
    assert.equal(J.rows[0].includes('##'), true);
    assert.notEqual(J.rows[0], '#'.repeat(J.w));
    assert.ok(J.rows.at(-1).startsWith('.') || J.rows.at(-2).includes('#'));
    differs('I', 'J');
    differs('I', 'l');
    differs('l', '1');
    differs('I', '1');
    differs('J', '1');
    const tee = glyphOf('t');
    const fullRows = tee.rows
      .map((row, index) => (row === '#'.repeat(tee.w) ? index : -1))
      .filter((index) => index >= 0);
    assert.ok(fullRows.some((index) => index < tee.rows.length - 1), 't needs a crossbar above the baseline');
  });

  it('keeps S distinct from 5, and 0 distinct from O', () => {
    const five = glyphOf('5');
    const S = glyphOf('S');
    assert.equal(five.rows[0], '#'.repeat(five.w));
    assert.notEqual(S.rows[0], '#'.repeat(S.w));
    differs('S', '5');
    differs('s', '5');
    differs('0', 'O');
    differs('0', 'o');
    differs('B', '8');
  });

  it('uses mixed case, 8px caps, descenders, and 1px tracking', () => {
    assert.equal(glyphOf('A').rows.length, 8);
    assert.equal(glyphOf('g').rows.length, 10);
    assert.notDeepEqual(glyphOf('A'), glyphOf('a'));
    assert.equal(textWidth('II'), textWidth('I') * 2 + 1);
    assert.ok(textWidth('Wholesaler') < textWidth('WHOLESALER'));
  });

  it('fits module titles, blurbs, grade notes, and the debrief', () => {
    const status = textWidth('A $1,610.00');
    for (const level of LEVELS) {
      const left = 28 + textWidth(level.title);
      assert.ok(left + 8 <= 250 - status, level.title);
      assert.ok(textWidth(level.blurb[0]) <= 240, level.blurb[0]);
    }
    for (const note of Object.values(GRADE_NOTE)) {
      assert.ok(textWidth(note) <= 240, note);
    }
    for (const id of ['bullwhip', 'infoshare']) {
      for (const page of introPages(id)) {
        assert.ok(page.length <= 12, page[0]);
        for (const line of page) assert.ok(textWidth(line) <= 236, line);
      }
    }
    const summary = {
      infoSharing: false,
      peaks: { demand: 8, retailer: 15, wholesaler: 15, distributor: 28, factory: 51 },
    };
    let lines = 0;
    for (const sentence of debriefCopy(summary)) {
      const wrapped = wrapText(sentence, 240);
      lines += wrapped.length;
      for (const line of wrapped) assert.ok(textWidth(line) <= 240, line);
    }
    assert.ok(lines <= 8, `debrief wrapped to ${lines} lines`);
  });
});
