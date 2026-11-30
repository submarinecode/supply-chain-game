// Weekly supply-chain simulation.
// No DOM, canvas, or clock access. One call advances one week.
// Costs are integer cents. Forecasts are milli-cases (1000 = 1 case).
// Grade bands, checked against scripted desks: a backlog catch-up lands
// near $100 (A), stepping straight to 8 and leaving the backlog near $240
// (B), and a panic order near $1,900 (F).
//
// Chain, downstream to upstream:
//   customer -> store (retailer) -> wholesaler (player) -> distributor -> factory
//
// Week sequence:
//   1. Every stage receives the shipment due this week (lead time 2).
//   2. The store fills end-customer demand and places its own order.
//   3. The wholesaler fills the store's order. Play stops here for a decision.
//   4. On commit, the wholesaler order is sent upstream.
//   5. Distributor, then factory, fill and place orders the same way.
//   6. Only goods actually shipped enter a pipeline. Unfilled demand stays
//      as backlog and ships in a later week, then still takes 2 weeks.
//   7. The factory starts production for its full order; that arrives in 2 weeks.

import { makeRng } from './rng.js';

export const STAGES = ['retailer', 'wholesaler', 'distributor', 'factory'];
export const LEAD_TIME = 2;
export const HOLDING_CENTS = 100;
export const BACKORDER_CENTS = 200;
export const ORDER_CAP = 99;
export const DEFAULT_WEEKS = 24;

// Behavioral ordering used by the non-player desks.
// alpha/beta/panic are thousandths. anchor is the on-hand target, in cases.
// The target does not scale with the latest order, but the supply-line
// target does. beta < 1 under-weights that pipeline, so a step in demand
// still overshoots as it moves upstream.
const AI = {
  retailer: { alpha: 550, beta: 500, panic: 1400, theta: 2, anchor: 12, cap: 40 },
  distributor: { alpha: 600, beta: 350, panic: 900, theta: 2, anchor: 12, cap: 56 },
  factory: { alpha: 550, beta: 400, panic: 700, theta: 2, anchor: 12, cap: 72 },
};

export function standardDemand(weeks = DEFAULT_WEEKS) {
  const demand = [];
  for (let week = 1; week <= weeks; week += 1) demand.push(week < 5 ? 4 : 8);
  return demand;
}

export function weekCostCents(inventory, backlog) {
  return inventory * HOLDING_CENTS + backlog * BACKORDER_CENTS;
}

export function gradeForCost(cents) {
  const dollars = cents / 100;
  if (dollars <= 180) return 'A';
  if (dollars <= 420) return 'B';
  if (dollars <= 800) return 'C';
  if (dollars <= 1600) return 'D';
  return 'F';
}

export function formatMoney(cents) {
  const sign = cents < 0 ? '-' : '';
  const v = Math.abs(Math.round(cents));
  const dollars = Math.floor(v / 100);
  const frac = String(v % 100).padStart(2, '0');
  const withComma = String(dollars).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${sign}$${withComma}.${frac}`;
}

function clamp(n, lo, hi) {
  return Math.max(lo, Math.min(hi, n));
}

function freshStage(inventory, pipeline) {
  return {
    inventory,
    backlog: 0,
    pipeline: [pipeline[0], pipeline[1]],
    onOrder: pipeline[0] + pipeline[1],
    forecastMilli: 4000,
    lastOrder: 4,
    cost: 0,
    arrived: 0,
    shipped: 0,
    incoming: 0,
    orderPlaced: 0,
  };
}

function receive(stage) {
  const arrived = stage.pipeline[0];
  stage.pipeline[0] = stage.pipeline[1];
  stage.pipeline[1] = 0;
  stage.inventory += arrived;
  stage.onOrder = Math.max(0, stage.onOrder - arrived);
  stage.arrived = arrived;
  stage.shipped = 0;
  stage.incoming = 0;
  stage.orderPlaced = 0;
}

function fulfill(stage, demand) {
  stage.incoming = demand;
  const need = stage.backlog + demand;
  const shipped = Math.min(stage.inventory, need);
  stage.inventory -= shipped;
  stage.backlog = need - shipped;
  stage.shipped = shipped;
}

function place(stage, qty) {
  stage.orderPlaced = qty;
  stage.lastOrder = qty;
  stage.onOrder += qty;
}

function enqueue(stage, qty) {
  if (qty > 0) stage.pipeline[1] += qty;
}

// Anchoring-and-adjustment. At a flat 4-case demand and the opening
// stocks, the gaps are zero and the desk orders 4. A step in incoming
// orders opens an inventory gap; a low beta means pipeline stock does
// not fully cancel it, so the next order overshoots.
export function planOrder(stage, incoming, params) {
  const prev = stage.forecastMilli;
  const forecastMilli = Math.round(
    (params.alpha * incoming * 1000 + (1000 - params.alpha) * prev) / 1000,
  );
  const surpriseMilli = incoming * 1000 - prev;
  const netMilli = (stage.inventory - stage.backlog) * 1000;
  const desiredInvMilli = params.anchor * 1000;
  const desiredSlMilli = forecastMilli * (LEAD_TIME - 1);
  const invGapMilli = desiredInvMilli - netMilli;
  const slGapMilli = desiredSlMilli - stage.onOrder * 1000;
  const panicMilli = surpriseMilli > 0
    ? Math.round((params.panic * surpriseMilli) / 1000)
    : 0;
  const theta = params.theta ?? 1;
  let rawMilli = forecastMilli
    + Math.round(invGapMilli / theta)
    + Math.round((params.beta * slGapMilli) / 1000)
    + panicMilli;
  if (Math.abs(invGapMilli) < 1500 && Math.abs(slGapMilli) < 1500 && surpriseMilli <= 0) {
    rawMilli = forecastMilli;
  }
  const order = clamp(Math.round(rawMilli / 1000), 0, params.cap);
  return { order, forecastMilli };
}

function decideAI(stage, incoming, params) {
  const plan = planOrder(stage, incoming, params);
  stage.forecastMilli = plan.forecastMilli;
  return plan.order;
}

function mapStages(state, fn) {
  const out = {};
  for (const name of STAGES) out[name] = fn(state.stages[name]);
  return out;
}

function openWeek(state) {
  const s = structuredClone(state);
  for (const name of STAGES) receive(s.stages[name]);

  const demand = s.demand[s.week - 1];
  fulfill(s.stages.retailer, demand);
  place(s.stages.retailer, decideAI(s.stages.retailer, demand, AI.retailer));

  fulfill(s.stages.wholesaler, s.stages.retailer.orderPlaced);

  s.phase = 'decision';
  s.decision = {
    incomingOrder: s.stages.wholesaler.incoming,
    customerDemand: demand,
    shipped: s.stages.wholesaler.shipped,
    arrived: s.stages.wholesaler.arrived,
  };
  return s;
}

export function createRun(opts = {}) {
  const weeks = opts.weeks ?? DEFAULT_WEEKS;
  const demand = opts.demand ? opts.demand.slice() : standardDemand(weeks);
  if (demand.length !== weeks) {
    throw new Error('Demand length must match the number of weeks');
  }
  const inventory = opts.inventory ?? 12;
  const pipeline = opts.pipeline ? opts.pipeline.slice() : [4, 4];
  const seed = opts.seed ?? 1;
  const rng = makeRng(seed);
  const boot = {
    seed,
    rngState: rng.state(),
    // Drawn once so a port has a consumed seed even when the scenario is fixed.
    mark: rng.int(1000),
    weeks,
    week: 1,
    phase: 'boot',
    infoSharing: Boolean(opts.infoSharing),
    demand,
    decision: null,
    history: [],
    stages: {
      retailer: freshStage(inventory, pipeline),
      wholesaler: freshStage(inventory, pipeline),
      distributor: freshStage(inventory, pipeline),
      factory: freshStage(inventory, pipeline),
    },
  };
  return openWeek(boot);
}

export function commitOrder(state, qty) {
  if (state.phase !== 'decision') throw new Error('No order is open');
  const s = structuredClone(state);
  const q = clamp(Math.round(Number.isFinite(qty) ? qty : 0), 0, ORDER_CAP);

  place(s.stages.wholesaler, q);
  enqueue(s.stages.retailer, s.stages.wholesaler.shipped);

  fulfill(s.stages.distributor, q);
  place(s.stages.distributor, decideAI(s.stages.distributor, q, AI.distributor));
  enqueue(s.stages.wholesaler, s.stages.distributor.shipped);

  const distributorOrder = s.stages.distributor.orderPlaced;
  fulfill(s.stages.factory, distributorOrder);
  const production = decideAI(s.stages.factory, distributorOrder, AI.factory);
  place(s.stages.factory, production);
  enqueue(s.stages.distributor, s.stages.factory.shipped);
  enqueue(s.stages.factory, production);

  const weekCost = {};
  for (const name of STAGES) {
    const stage = s.stages[name];
    const cost = weekCostCents(stage.inventory, stage.backlog);
    weekCost[name] = cost;
    stage.cost += cost;
  }

  s.history.push({
    week: s.week,
    customerDemand: s.decision.customerDemand,
    orders: mapStages(s, (stage) => stage.orderPlaced),
    incoming: mapStages(s, (stage) => stage.incoming),
    inventory: mapStages(s, (stage) => stage.inventory),
    backlog: mapStages(s, (stage) => stage.backlog),
    shipped: mapStages(s, (stage) => stage.shipped),
    arrived: mapStages(s, (stage) => stage.arrived),
    weekCost,
    cost: mapStages(s, (stage) => stage.cost),
  });

  const events = {
    week: s.week,
    playerOrder: q,
    shipped: s.stages.wholesaler.shipped,
    arrived: s.stages.wholesaler.arrived,
    incoming: s.stages.wholesaler.incoming,
    distributorShipped: s.stages.distributor.shipped,
    backlog: s.stages.wholesaler.backlog,
    inventory: s.stages.wholesaler.inventory,
    weekCost: weekCost.wholesaler,
    customerDemand: s.decision.customerDemand,
  };

  s.week += 1;
  if (s.week > s.weeks) {
    s.phase = 'done';
    s.decision = null;
    return { state: s, events };
  }
  return { state: openWeek(s), events };
}

export function runScript(policy, opts) {
  let state = createRun(opts);
  while (state.phase === 'decision') {
    const qty = policy(state);
    state = commitOrder(state, qty).state;
  }
  return state;
}

export function playerSnapshot(state) {
  const stage = state.stages.wholesaler;
  const weekCost = weekCostCents(stage.inventory, stage.backlog);
  const committed = state.history.reduce((sum, row) => sum + row.weekCost.wholesaler, 0);
  const recentIncoming = state.history.map((row) => row.incoming.wholesaler);
  if (state.decision) recentIncoming.push(state.decision.incomingOrder);
  return {
    week: state.week,
    weeks: state.weeks,
    infoSharing: state.infoSharing,
    phase: state.phase,
    inventory: stage.inventory,
    backlog: stage.backlog,
    pipeline: stage.pipeline.slice(),
    onOrder: stage.onOrder,
    lastOrder: stage.lastOrder,
    arrived: state.decision ? state.decision.arrived : 0,
    incomingOrder: state.decision ? state.decision.incomingOrder : 0,
    shipped: state.decision ? state.decision.shipped : 0,
    customerDemand: state.decision ? state.decision.customerDemand : null,
    weekCost,
    totalCost: committed + (state.phase === 'decision' ? weekCost : 0),
    committedCost: committed,
    recentIncoming,
    recentOrders: state.history.map((row) => row.orders.wholesaler),
  };
}

export function trailingIncoming(state) {
  const values = state.history.slice(-3).map((row) => row.incoming.wholesaler);
  if (state.decision) values.push(state.decision.incomingOrder);
  if (values.length === 0) return 0;
  const sum = values.reduce((a, b) => a + b, 0);
  return Math.round(sum / values.length);
}

export function summarize(state) {
  const history = state.history;
  const peakOf = (fn) => history.reduce((max, row) => Math.max(max, fn(row)), 0);
  const peaks = {
    demand: peakOf((row) => row.customerDemand),
    retailer: peakOf((row) => row.orders.retailer),
    wholesaler: peakOf((row) => row.orders.wholesaler),
    distributor: peakOf((row) => row.orders.distributor),
    factory: peakOf((row) => row.orders.factory),
  };
  const costs = mapStages(state, (stage) => stage.cost);
  const chain = STAGES.reduce((sum, name) => sum + costs[name], 0);
  return {
    peaks,
    costs,
    chain,
    player: costs.wholesaler,
    grade: gradeForCost(costs.wholesaler),
    weeks: history.length,
    infoSharing: state.infoSharing,
    seed: state.seed,
    history,
  };
}

export function stageStocks(state) {
  return mapStages(state, (stage) => ({
    inventory: stage.inventory,
    backlog: stage.backlog,
  }));
}
