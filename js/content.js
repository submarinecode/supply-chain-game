import { formatMoney } from './sim.js';
import { COMPANY_MARK } from './brand.js';

export const LEVELS = [
  {
    id: 'bullwhip',
    code: '01',
    title: 'BULLWHIP EFFECT',
    blurb: ['A modest step in end demand.', 'You see only the store order.', 'Other desks order alone.'],
  },
  {
    id: 'infoshare',
    code: '02',
    title: 'INFORMATION SHARING',
    requires: 'bullwhip',
    blurb: ['Same demand as module 01.', 'Point of sale is on your desk.', 'The other desks still cannot see it.'],
  },
  {
    id: 'eoq',
    code: '03',
    title: 'SAFETY STOCK AND EOQ',
    locked: true,
    blurb: ['Holding cost against order cost.', 'Not in this build.'],
  },
  {
    id: 'lead',
    code: '04',
    title: 'LEAD TIME VARIABILITY',
    locked: true,
    blurb: ['Arrivals on a spread, not a date.', 'Not in this build.'],
  },
  {
    id: 'source',
    code: '05',
    title: 'SINGLE VS MULTI-SOURCE',
    locked: true,
    blurb: ['One supplier stops shipping.', 'Not in this build.'],
  },
  {
    id: 'kanban',
    code: '06',
    title: 'KANBAN VS PUSH',
    locked: true,
    blurb: ['Replenish to a card, or push.', 'Not in this build.'],
  },
];

export const GRADE_NOTE = {
  A: 'Cost control was tight.',
  B: 'Within a normal planning variance.',
  C: 'Holding or backlog ran hot.',
  D: 'The desk paid for a large imbalance.',
  F: 'Inventory and backlog both ran away.',
};

export function introPages(levelId) {
  const pages = [
    [
      'OPERATIONS MEMO',
      COMPANY_MARK,
      'FROM  PLANNING OFFICE',
      'TO    WHOLESALER DESK',
      'RE    SKU RC-100',
      '',
      'You are assigned weekly',
      'replenishment for SKU',
      'RC-100, rubber chicken,',
      '12-inch, with squeaker.',
      '',
      'It is a standard catalog',
      'item. Treat the numbers',
      'as you would for any',
      'other case-pack SKU.',
    ],
    [
      'EACH WEEK',
      '',
      'You will see the store',
      'order, on-hand stock,',
      'backlog, and cases',
      'already in transit.',
      '',
      'Lead time is 2 weeks.',
      'Holding cost is $1.00',
      'per case per week.',
      'A backorder costs $2.00',
      'per case per week.',
      '',
      'Arrows set the order.',
      'A confirms it.',
    ],
  ];
  if (levelId === 'infoshare') {
    pages.push([
      'INFORMATION SHARING',
      '',
      'This replays module 01.',
      'End-customer demand is',
      'on the desk each week.',
      '',
      'The store, distributor,',
      'and factory still cannot',
      'see that figure.',
      '',
      'Y copies point of sale',
      'into the order field.',
      'What you send upstream',
      'is still your decision.',
    ]);
  } else {
    pages.push([
      'THE DESK',
      '',
      'End demand has been',
      '4 cases a week. You do',
      'not see that figure.',
      '',
      'You see the store order.',
      'The store, distributor,',
      'and factory are other',
      'planners. Each orders',
      'from their own customer.',
      '',
      'Do not assume a spike',
      'is the new base rate.',
    ]);
  }
  return pages;
}

export function debriefCopy(summary) {
  const peaks = summary.peaks;
  const first = 'The bullwhip effect is the amplification of order swings as they move upstream, away from the customer.';
  const second = `End demand settled at ${peaks.demand} cases. Peaks were store ${peaks.retailer}, this desk ${peaks.wholesaler}, distributor ${peaks.distributor}, factory ${peaks.factory}.`;
  const third = summary.infoSharing
    ? 'Point of sale was visible, so the order could follow the customer instead of the store swing. Passing that same figure upstream, and keeping changes small, is what damps the wave.'
    : 'Sharing end-customer demand, keeping order changes small, and shortening the two-week lead time are how a chain stops amplifying noise.';
  return [first, second, third];
}

export function levelStatus(save, level) {
  if (level.locked) return 'LATER';
  if (level.requires && !save.cleared[level.requires]) return 'LOCKED';
  const best = save.best[level.id];
  if (!best) return 'READY';
  return `${best.grade} ${formatMoney(best.cost)}`;
}

export function levelOpen(save, level) {
  if (level.locked) return false;
  if (level.requires && !save.cleared[level.requires]) return false;
  return true;
}

export function lockedReason(level) {
  if (level.locked) return 'NOT IN THIS BUILD';
  return 'COMPLETE MODULE 01';
}
