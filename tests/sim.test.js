import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { makeRng } from '../js/rng.js';
import {
  STAGES,
  commitOrder,
  createRun,
  formatMoney,
  gradeForCost,
  runScript,
  standardDemand,
  summarize,
  weekCostCents,
} from '../js/sim.js';

describe('rng', () => {
  it('repeats a known stream for seed 1', () => {
    const rng = makeRng(1);
    assert.equal(rng.next(), 0.6270739405881613);
    assert.equal(rng.next(), 0.002735721180215478);
  });

  it('matches another generator with the same seed', () => {
    const a = makeRng(42);
    const b = makeRng(42);
    for (let i = 0; i < 20; i += 1) assert.equal(a.next(), b.next());
  });
});

describe('demand and cost', () => {
  it('steps from 4 cases to 8 at week 5', () => {
    const demand = standardDemand(24);
    assert.equal(demand.length, 24);
    assert.deepEqual(demand.slice(0, 5), [4, 4, 4, 4, 8]);
    assert.equal(demand[23], 8);
  });

  it('prices holding at $1 and backlog at $2', () => {
    assert.equal(weekCostCents(12, 0), 1200);
    assert.equal(weekCostCents(0, 5), 1000);
    assert.equal(weekCostCents(2, 3), 800);
    assert.equal(formatMoney(123456), '$1,234.56');
    assert.equal(formatMoney(0), '$0.00');
  });

  it('grades a tight desk above a panic desk', () => {
    assert.equal(gradeForCost(10400), 'A');
    assert.equal(gradeForCost(18000), 'A');
    assert.equal(gradeForCost(18100), 'B');
    assert.equal(gradeForCost(42000), 'B');
    assert.equal(gradeForCost(80000), 'C');
    assert.equal(gradeForCost(160000), 'D');
    assert.equal(gradeForCost(160100), 'F');
  });
});

describe('week engine', () => {
  it('is deterministic for the same orders and ignores the info flag', () => {
    const policy = (state) => (state.week % 2 === 0 ? 6 : 4);
    const shared = runScript(policy, { seed: 9, infoSharing: false });
    const sharedPos = runScript(policy, { seed: 9, infoSharing: true });
    assert.equal(JSON.stringify(shared.history), JSON.stringify(sharedPos.history));
    assert.equal(shared.mark, sharedPos.mark);
    assert.equal(sharedPos.infoSharing, true);
  });

  it('delivers a filled order two weeks later', () => {
    let state = createRun({ inventory: 500, pipeline: [4, 4] });
    state = commitOrder(state, 10).state;
    assert.equal(state.week, 2);
    assert.equal(state.stages.wholesaler.arrived, 4);
    state = commitOrder(state, 4).state;
    assert.equal(state.week, 3);
    assert.equal(state.stages.wholesaler.arrived, 10);
  });

  it('clamps orders and keeps cost identity across 24 weeks', () => {
    let state = createRun();
    const high = commitOrder(state, 250);
    assert.equal(high.events.playerOrder, 99);
    const low = commitOrder(high.state, -4);
    assert.equal(low.events.playerOrder, 0);
    const finished = runScript((current) => current.decision.incomingOrder, { seed: 3 });
    assert.equal(finished.phase, 'done');
    assert.equal(finished.history.length, 24);
    const summed = finished.history.reduce((sum, row) => sum + row.weekCost.wholesaler, 0);
    assert.equal(summed, finished.stages.wholesaler.cost);
    assert.throws(() => commitOrder(finished, 4), /No order is open/);
  });

  it('holds every desk at 4 before the demand step', () => {
    const state = runScript(() => 4);
    for (const row of state.history.slice(0, 4)) {
      assert.equal(row.customerDemand, 4);
      for (const stage of STAGES) assert.equal(row.orders[stage], 4, `week ${row.week} ${stage}`);
    }
    assert.equal(state.history[4].customerDemand, 8);
  });

  it('amplifies a chased order upstream of the wholesaler', () => {
    const state = runScript((current) => current.decision.incomingOrder);
    const peak = (key) => Math.max(...state.history.map((row) => row.orders[key]));
    assert.ok(peak('retailer') >= 12);
    assert.ok(peak('wholesaler') >= peak('retailer'));
    assert.ok(peak('distributor') > peak('wholesaler'));
    assert.ok(peak('factory') > peak('distributor'));
    assert.equal(Math.max(...state.history.map((row) => row.customerDemand)), 8);
    const summary = summarize(state);
    assert.equal(summary.peaks.factory, peak('factory'));
    assert.ok(summary.chain >= summary.player);
  });

  it('still shows a factory overshoot when the desk orders the new rate', () => {
    const state = runScript((current) => (current.week < 5 ? 4 : 8));
    const peak = (key) => Math.max(...state.history.map((row) => row.orders[key]));
    assert.ok(peak('retailer') > 8);
    assert.ok(peak('distributor') > 8);
    assert.ok(peak('factory') > peak('distributor'));
  });
});
