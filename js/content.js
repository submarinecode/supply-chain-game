import { formatMoney } from './sim.js';
import { COMPANY_MARK } from './brand.js';

export const LEVELS = [
  {
    id: 'bullwhip',
    code: '01',
    title: 'Bullwhip effect',
    blurb: ['A modest step in end demand.', 'You see only the store order.', 'Other desks order alone.'],
  },
  {
    id: 'infoshare',
    code: '02',
    title: 'Information sharing',
    requires: 'bullwhip',
    blurb: ['Same demand as module 01.', 'Point of sale is on your desk.', 'The other desks still cannot see it.'],
  },
  {
    id: 'eoq',
    code: '03',
    title: 'Safety stock and EOQ',
    locked: true,
    blurb: ['Holding cost against order cost.', 'Not in this build.'],
  },
  {
    id: 'lead',
    code: '04',
    title: 'Lead time variability',
    locked: true,
    blurb: ['Arrivals on a spread, not a date.', 'Not in this build.'],
  },
  {
    id: 'source',
    code: '05',
    title: 'Single vs multi-source',
    locked: true,
    blurb: ['One supplier stops shipping.', 'Not in this build.'],
  },
  {
    id: 'kanban',
    code: '06',
    title: 'Kanban vs push',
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
      'Operations memo',
      COMPANY_MARK,
      'To the wholesaler desk',
      'Re: SKU RC-100',
      '',
      'You order this SKU each',
      'week. It is a 12-inch',
      'rubber chicken with a',
      'squeaker. Treat the',
      'numbers as you would',
      'for any case-pack item.',
    ],
    [
      'Each week',
      '',
      'The desk shows on-hand',
      'stock, backlog, and the',
      'store order. L or R opens',
      'the pipeline page.',
      '',
      'Lead time is 2 weeks.',
      'Holding is $1.00 a case.',
      'A backorder is $2.00.',
      'Arrows set the order.',
    ],
  ];
  if (levelId === 'infoshare') {
    pages.push([
      'Information sharing',
      '',
      'This replays module 01.',
      'End demand is on the',
      'desk each week.',
      '',
      'The store, distributor,',
      'and factory still cannot',
      'see that figure.',
      '',
      'Y copies it into the',
      'order. You still decide.',
    ]);
  } else {
    pages.push([
      'The desk',
      '',
      'End demand has been',
      '4 cases a week. You do',
      'not see that figure.',
      '',
      'You see the store order.',
      'The other desks order',
      'from their own customer.',
      '',
      'Do not treat a spike as',
      'the new base rate.',
    ]);
  }
  return pages;
}

export function debriefCopy(summary) {
  const peaks = summary.peaks;
  const first = 'The bullwhip effect is the growth of order swings as they move upstream, away from the customer.';
  const second = `End demand settled at ${peaks.demand}. Peaks were store ${peaks.retailer}, this desk ${peaks.wholesaler}, distributor ${peaks.distributor}, factory ${peaks.factory}.`;
  const third = summary.infoSharing
    ? 'Point of sale was visible, so the order could follow the customer. Passing it upstream, and keeping changes small, damps the wave.'
    : 'Sharing end demand, keeping order changes small, and shortening the two-week lead time stops the chain from amplifying noise.';
  return [first, second, third];
}

export function levelStatus(save, level) {
  if (level.locked) return 'Later';
  if (level.requires && !save.cleared[level.requires]) return 'Locked';
  const best = save.best[level.id];
  if (!best) return 'Ready';
  return `${best.grade} ${formatMoney(best.cost)}`;
}

export function levelOpen(save, level) {
  if (level.locked) return false;
  if (level.requires && !save.cleared[level.requires]) return false;
  return true;
}

export function lockedReason(level) {
  if (level.locked) return 'Not in this build';
  return 'Complete module 01';
}
