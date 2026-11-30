import { PAL } from './palette.js';
import { BUILDINGS, GROUND_Y, LEVEL_MENU, PAUSE_MENU, TITLE_MENU } from './layout.js';
import { drawNumber, LINE, numberWidth, text, textCenter, textRight, textWidth, wrapText } from './font.js';
import { formatMoney } from './sim.js';
import { GRADE_NOTE } from './content.js';
import { COMPANY_MARK, SIGN_LINES } from './brand.js';

function fill(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x | 0, y | 0, w | 0, h | 0);
}

function stroke(ctx, x, y, w, h, color) {
  fill(ctx, x, y, w, 1, color);
  fill(ctx, x, y + h - 1, w, 1, color);
  fill(ctx, x, y, 1, h, color);
  fill(ctx, x + w - 1, y, 1, h, color);
}

function line(ctx, x0, y0, x1, y1, color) {
  let a = Math.round(x0);
  let b = Math.round(y0);
  const c = Math.round(x1);
  const d = Math.round(y1);
  const dx = Math.abs(c - a);
  const dy = Math.abs(d - b);
  const sx = a < c ? 1 : -1;
  const sy = b < d ? 1 : -1;
  let err = dx - dy;
  ctx.fillStyle = color;
  for (;;) {
    ctx.fillRect(a, b, 1, 1);
    if (a === c && b === d) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      a += sx;
    }
    if (e2 < dx) {
      err += dx;
      b += sy;
    }
  }
}

function bob(t, phase, reduce) {
  if (reduce) return 0;
  return Math.sin(t * 0.18 + phase) > 0.15 ? -1 : 0;
}

const CHICKEN = [
  '..rrr.....',
  '.ryyyyy...',
  'ryyywyyo..',
  '.ryyyyyo..',
  '.ryyyyy...',
  '..yyyyk...',
  '...yy.....',
  '...y..y...',
];

const CHICK = [
  '.rr..',
  'yyyO.',
  'ywyO.',
  '.yy..',
  '.y.y.',
];

const MAP = {
  r: PAL.comb,
  y: PAL.yellow,
  w: PAL.ink,
  o: PAL.beak,
  O: PAL.beak,
  k: PAL.yolk,
};

function blit(ctx, rows, x, y, map, extra = {}) {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i += 1) {
      const color = map[row[i]] || extra[row[i]];
      if (!color) continue;
      fill(ctx, x + i, y + j, 1, 1, color);
    }
  });
}

function drawChicken(ctx, x, y, mini) {
  blit(ctx, mini ? CHICK : CHICKEN, x, y, MAP);
}

function drawTruck(ctx, x, y, moving, t) {
  const hop = moving && !((Math.floor(t / 4) % 2)) ? -1 : 0;
  const py = y + hop;
  fill(ctx, x + 8, py, 18, 8, PAL.navy);
  fill(ctx, x + 1, py + 2, 8, 6, PAL.navy);
  fill(ctx, x + 2, py + 3, 4, 3, PAL.window);
  fill(ctx, x + 16, py + 3, 3, 2, PAL.yellow);
  fill(ctx, x + 17, py + 3, 1, 1, PAL.comb);
  fill(ctx, x, py + 7, 27, 2, PAL.steel);
  for (const wx of [2, 10, 20]) {
    fill(ctx, x + wx, py + 8, 4, 4, PAL.black);
    fill(ctx, x + wx + 1, py + 9, 2, 2, PAL.mute);
  }
}

function drawWorker(ctx, x, y) {
  fill(ctx, x + 2, y, 3, 2, PAL.hair);
  fill(ctx, x + 2, y + 2, 3, 2, PAL.skin);
  fill(ctx, x + 3, y + 2, 1, 1, PAL.ink);
  fill(ctx, x + 1, y + 4, 5, 4, PAL.shirt);
  fill(ctx, x + 2, y + 8, 1, 4, PAL.navy);
  fill(ctx, x + 4, y + 8, 1, 4, PAL.navy);
}

function drawPallet(ctx, x, y, chickens) {
  fill(ctx, x, y, 16, 3, PAL.card);
  fill(ctx, x, y + 3, 16, 2, PAL.wood);
  fill(ctx, x + 1, y + 5, 3, 2, PAL.wood);
  fill(ctx, x + 12, y + 5, 3, 2, PAL.wood);
  if (chickens > 0) drawChicken(ctx, x + 1, y - 8, false);
  if (chickens > 1) drawChicken(ctx, x + 8, y - 8 + bob(y, 1, false), false);
}

function sky(ctx) {
  const bands = [PAL.sky1, PAL.sky1, PAL.sky2, PAL.sky2, PAL.sky3, PAL.sky3];
  for (let i = 0; i < 28; i += 1) {
    fill(ctx, 0, i * 4, 256, 4, bands[Math.min(bands.length - 1, Math.floor(i / 5))]);
  }
}

function clouds(ctx, t) {
  const drift = Math.floor(t / 8);
  const puffs = [
    [((drift + 10) % 290) - 28, 20],
    [((Math.floor(drift * 0.7) + 150) % 300) - 30, 32],
  ];
  for (const [x, y] of puffs) {
    fill(ctx, x, y, 18, 3, PAL.cloud);
    fill(ctx, x + 4, y - 2, 10, 2, PAL.cloud);
  }
}

function drawBuilding(ctx, building, t, stock, showYou) {
  const y = GROUND_Y - building.h;
  fill(ctx, building.x + 2, y + 3, building.w, building.h, PAL.black);
  const wall = building.kind === 'factory' ? PAL.steel2 : building.kind === 'store' ? PAL.panel : PAL.steel;
  fill(ctx, building.x, y, building.w, building.h, wall);
  fill(ctx, building.x - 1, y, building.w + 2, 3, PAL.roof);
  fill(ctx, building.x, y + 3, building.w, 1, building.you ? PAL.yellow : PAL.line);
  if (building.you) stroke(ctx, building.x - 2, y - 2, building.w + 4, building.h + 3, PAL.yellow);
  text(ctx, building.label, building.x + 4, y + 6, PAL.paper);

  const cols = Math.max(2, Math.floor((building.w - 8) / 7));
  const rows = building.kind === 'store' ? 1 : 2;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const wx = building.x + 4 + col * 7;
      const wy = y + 16 + row * 8;
      if (wy > GROUND_Y - 16) continue;
      const lit = ((col * 5 + row * 3 + Math.floor(t / 50)) % 7) !== 0;
      const furnace = building.kind === 'factory' && row === 0 && col === 0;
      fill(ctx, wx, wy, 4, 3, furnace ? PAL.orange : lit ? PAL.window : PAL.winDim);
    }
  }

  if (building.kind === 'factory') {
    fill(ctx, building.x + building.w - 14, y - 16, 6, 16, PAL.roof);
    fill(ctx, building.x + building.w - 16, y - 18, 10, 3, PAL.steel);
  }
  if (building.kind === 'store') {
    fill(ctx, building.x, y + 16, building.w, 3, PAL.awning);
    for (let i = 0; i < building.w; i += 4) fill(ctx, building.x + i, y + 19, 2, 2, PAL.bg);
    fill(ctx, building.x + 6, y + 24, building.w - 12, 10, PAL.sky2);
  } else {
    const doorW = 12;
    const dx = building.x + Math.floor((building.w - doorW) / 2);
    fill(ctx, dx, GROUND_Y - 11, doorW, 11, PAL.bg);
    fill(ctx, dx, GROUND_Y - 11, doorW, 1, PAL.line);
  }

  const backlog = stock && stock.backlog > 0;
  const low = stock && stock.inventory < 4;
  const lamp = backlog ? PAL.red : low ? PAL.orange : PAL.green;
  fill(ctx, building.x + building.w - 6, y + building.h - 16, 2, 2, lamp);

  if (showYou && building.you) {
    textRight(ctx, 'You', building.x + building.w - 2, y - 12, PAL.yellow);
  }

  if (!building.you) {
    const mini = !stock || stock.inventory <= 0 ? 0 : stock.inventory < 10 ? 1 : stock.inventory < 24 ? 2 : 3;
    for (let i = 0; i < mini; i += 1) {
      drawChicken(ctx, building.x + 4 + i * 6, GROUND_Y + 24, true);
    }
  }
}

function yard(ctx) {
  fill(ctx, 0, GROUND_Y, 256, 22, PAL.road);
  for (let x = 4; x < 256; x += 14) fill(ctx, x, GROUND_Y + 10, 6, 1, PAL.roadLine);
  fill(ctx, 0, GROUND_Y + 22, 256, 192 - GROUND_Y - 22, PAL.yard);
  for (let y = GROUND_Y + 24; y < 192; y += 3) {
    for (let x = (y * 3) % 5; x < 256; x += 11) {
      if (((x * 13 + y * 7) & 7) === 0) fill(ctx, x, y, 1, 1, PAL.yard2);
    }
  }
}

function topBar(ctx, left, center, right) {
  fill(ctx, 0, 0, 256, 15, PAL.bg);
  fill(ctx, 0, 15, 256, 1, PAL.line);
  text(ctx, left, 4, 3, PAL.dim);
  if (center) text(ctx, center, Math.floor((256 - textWidth(center)) / 2), 3, PAL.text);
  if (right) textRight(ctx, right, 252, 3, PAL.yellow);
}

function dither(ctx) {
  ctx.fillStyle = 'rgba(8, 10, 14, 0.55)';
  ctx.fillRect(0, 0, 256, 192);
}

function sign(ctx) {
  const widest = Math.max(...SIGN_LINES.map((line) => textWidth(line)));
  const w = widest + 16;
  const x = Math.floor((256 - w) / 2);
  const y = 20;
  const h = 30;
  fill(ctx, x, y, w, h, PAL.navy);
  stroke(ctx, x, y, w, h, PAL.steel);
  fill(ctx, x, y, w, 2, PAL.yellow);
  text(ctx, SIGN_LINES[0], x + Math.floor((w - textWidth(SIGN_LINES[0])) / 2), y + 6, PAL.paper);
  text(ctx, SIGN_LINES[1], x + Math.floor((w - textWidth(SIGN_LINES[1])) / 2), y + 18, PAL.mute);
}

export function drawTop(ctx, scene) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  fill(ctx, 0, 0, 256, 192, PAL.sky1);
  ctx.save();
  ctx.translate(scene.shakeX || 0, scene.shakeY || 0);
  sky(ctx);
  clouds(ctx, scene.t || 0);
  if (scene.sign) sign(ctx);
  if (scene.caption && !scene.peaks) {
    scene.caption.forEach((lineText, index) => {
      text(ctx, lineText, 8, 20 + index * LINE, PAL.paper);
    });
  }
  yard(ctx);

  const stocks = scene.stocks;
  for (const building of BUILDINGS) {
    drawBuilding(
      ctx,
      building,
      scene.t || 0,
      stocks ? stocks[building.id] : null,
      scene.showYou,
    );
  }

  if (scene.peaks) drawPeaks(ctx, scene.peaks);

  const hero = stocks ? stocks.wholesaler : { inventory: 12, backlog: 0 };
  const chickens = hero.inventory <= 0 ? 0 : hero.inventory < 8 ? 1 : 2;
  const px = 146;
  const py = GROUND_Y + 38 + bob(scene.t || 0, 0.4, scene.reduce);
  fill(ctx, 136, GROUND_Y + 28, 52, 1, PAL.line);
  drawPallet(ctx, px, py, 0);
  if (chickens > 0) drawChicken(ctx, px + 1, py - 9 + bob(scene.t, 0, scene.reduce), false);
  if (chickens > 1) drawChicken(ctx, px + 8, py - 10 + bob(scene.t, 1.2, scene.reduce), false);
  drawWorker(ctx, 172, GROUND_Y + 32 + bob(scene.t, 2, scene.reduce));

  for (const truck of scene.trucks || []) {
    drawTruck(ctx, truck.x, GROUND_Y + 4, truck.moving, scene.t || 0);
  }

  for (const particle of scene.particles || []) {
    fill(ctx, Math.round(particle.x), Math.round(particle.y), 1, 1, particle.color);
  }

  ctx.restore();
  topBar(ctx, scene.barLeft || '', scene.barCenter || '', scene.barRight || '');
  if (scene.dim) dither(ctx);
}

function drawPeaks(ctx, peaks) {
  const max = Math.max(peaks.demand, peaks.factory, peaks.distributor, peaks.wholesaler, peaks.retailer, 1);
  const color = {
    factory: PAL.orange,
    distributor: PAL.blue,
    wholesaler: PAL.yellow,
    retailer: PAL.green,
  };
  textRight(ctx, 'Peaks', 250, 18, PAL.dim);
  for (const building of BUILDINGS) {
    const value = peaks[building.id] || 0;
    const h = Math.max(3, Math.round((value / max) * 34));
    const x = building.x + Math.floor(building.w / 2) - 4;
    const roof = GROUND_Y - building.h;
    const y = Math.max(26, roof - h - 3);
    fill(ctx, x, y, 8, roof - y - 2, color[building.id]);
    const label = String(value);
    const ly = Math.max(18, y - 10);
    text(ctx, label, x - 2, ly, color[building.id]);
  }
}

function rule(ctx, y) {
  fill(ctx, 6, y, 244, 1, PAL.line);
}

function bottomChrome(ctx) {
  fill(ctx, 0, 0, 256, 192, PAL.bg);
  fill(ctx, 0, 0, 256, 16, PAL.panel);
  fill(ctx, 0, 16, 256, 2, PAL.yellow);
}

function footer(ctx, left, right) {
  text(ctx, left, 6, 178, PAL.mute);
  if (right) textRight(ctx, right, 250, 178, PAL.mute);
}

export function drawBottom(ctx, scene) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  bottomChrome(ctx);
  switch (scene.mode) {
    case 'title':
      drawTitle(ctx, scene);
      break;
    case 'intro':
      drawIntro(ctx, scene);
      break;
    case 'select':
      drawSelect(ctx, scene);
      break;
    case 'records':
      drawRecords(ctx, scene);
      break;
    case 'play':
      drawDesk(ctx, scene);
      break;
    case 'anim':
      drawPosting(ctx, scene);
      break;
    case 'debrief':
      if (scene.page === 0) drawChart(ctx, scene);
      else drawExplanation(ctx, scene);
      break;
    case 'pause':
      drawPause(ctx, scene);
      break;
    case 'help':
      drawHelp(ctx, scene);
      break;
    default:
      text(ctx, scene.mode || '', 8, 24, PAL.text);
  }
  if (scene.toast) textCenter(ctx, scene.toast, 164, PAL.orange);
}

function drawTitle(ctx, scene) {
  text(ctx, COMPANY_MARK, 8, 4, PAL.text);
  textRight(ctx, 'Ops lab', 250, 4, PAL.dim);
  textCenter(ctx, 'Supply chain', 28, PAL.text, 2);
  textCenter(ctx, 'Operations lab', 52, PAL.dim);
  textCenter(ctx, 'SKU RC-100   rubber chicken', 70, PAL.yellow);
  const items = ['Begin module', 'Module list', 'Records'];
  items.forEach((label, index) => {
    const y = TITLE_MENU.top + index * TITLE_MENU.stride;
    if (index === scene.index) fill(ctx, 40, y - 3, 176, 16, PAL.panel2);
    text(ctx, `${index === scene.index ? '>' : ' '} ${label}`, 52, y, index === scene.index ? PAL.text : PAL.dim);
  });
  footer(ctx, 'A confirm', scene.sound ? 'Sound on' : 'Sound off');
}

function drawIntro(ctx, scene) {
  text(ctx, 'Briefing', 8, 4, PAL.text);
  textRight(ctx, `${scene.page + 1}/${scene.pages.length}`, 250, 4, PAL.dim);
  const lines = scene.pages[scene.page] || [];
  lines.forEach((lineText, index) => {
    const color = index === 0 ? PAL.yellow : PAL.text;
    text(ctx, lineText, 10, 26 + index * LINE, color);
  });
  footer(ctx, 'A next', 'B back');
}

function drawSelect(ctx, scene) {
  text(ctx, 'Modules', 8, 4, PAL.text);
  textRight(ctx, '24 weeks', 250, 4, PAL.dim);
  scene.levels.forEach((level, index) => {
    const y = LEVEL_MENU.top + index * LEVEL_MENU.stride;
    const open = level.open;
    if (index === scene.index) fill(ctx, 4, y - 3, 248, 16, PAL.panel2);
    text(ctx, level.code, 8, y, open ? PAL.yellow : PAL.line);
    text(ctx, level.title, 28, y, open ? PAL.text : PAL.mute);
    textRight(ctx, level.status, 250, y, open ? PAL.green : PAL.line);
  });
  const selected = scene.levels[scene.index];
  if (selected) text(ctx, selected.blurb, 8, 164, PAL.mute);
  footer(ctx, 'A open', 'B back');
}

function drawRecords(ctx, scene) {
  text(ctx, 'Records', 8, 4, PAL.text);
  textRight(ctx, 'Best cost', 250, 4, PAL.dim);
  if (!scene.levels.some((level) => level.played)) {
    text(ctx, 'No module completed.', 8, 28, PAL.dim);
  }
  scene.levels.forEach((level, index) => {
    const y = 36 + index * LINE;
    text(ctx, `${level.code}  ${level.title}`, 8, y, PAL.text);
    textRight(ctx, level.status, 250, y, level.played ? PAL.yellow : PAL.mute);
  });
  footer(ctx, '', 'B back');
}

function stat(ctx, label, value, x, color) {
  text(ctx, label, x, 26, PAL.mute);
  const w = numberWidth(value);
  drawNumber(ctx, value, x + Math.floor((72 - w) / 2), 40, color);
}

function drawDesk(ctx, scene) {
  if (scene.deskPage) drawPipeline(ctx, scene);
  else drawFigures(ctx, scene);
}

function drawFigures(ctx, scene) {
  const snap = scene.snap;
  text(ctx, 'RC-100', 8, 4, PAL.yellow);
  textRight(ctx, `Week ${String(snap.week).padStart(2, '0')}/${snap.weeks}`, 250, 4, PAL.text);
  stat(ctx, 'On hand', snap.inventory, 8, snap.inventory < 4 ? PAL.orange : PAL.text);
  stat(ctx, 'Backlog', snap.backlog, 92, snap.backlog > 0 ? PAL.red : PAL.text);
  stat(ctx, 'Store order', snap.incomingOrder, 176, snap.incomingOrder >= 12 ? PAL.orange : PAL.blue);

  const demand = snap.infoSharing
    ? `End demand  ${snap.customerDemand} cases`
    : 'End demand  withheld';
  text(ctx, demand, 8, 64, snap.infoSharing ? PAL.blue : PAL.mute);
  rule(ctx, 80);

  text(ctx, 'Your order', 8, 90, PAL.dim);
  const box = scene.pulse > 0 ? PAL.yellow : PAL.line;
  stroke(ctx, 168, 84, 78, 24, box);
  fill(ctx, 169, 85, 76, 22, PAL.panel);
  const nw = numberWidth(scene.orderQty);
  drawNumber(ctx, scene.orderQty, 168 + Math.floor((78 - nw) / 2), 88, PAL.yellow);
  const yHint = snap.infoSharing ? 'Y demand' : 'Y average';
  text(ctx, `A send     X match     ${yHint}`, 8, 116, PAL.mute);
  rule(ctx, 132);

  text(ctx, `This week  ${formatMoney(snap.weekCost)}`, 8, 142, PAL.text);
  textRight(ctx, `Total  ${formatMoney(snap.totalCost)}`, 250, 142, PAL.yellow);
  if (scene.memo) text(ctx, scene.memo, 8, 158, PAL.orange);
  footer(ctx, 'L figures', 'R pipeline');
}

function drawPipeline(ctx, scene) {
  const snap = scene.snap;
  text(ctx, 'Pipeline', 8, 4, PAL.text);
  textRight(ctx, `Week ${String(snap.week).padStart(2, '0')}`, 250, 4, PAL.yellow);
  text(ctx, `Arrived  ${snap.arrived}`, 8, 26, PAL.text);
  text(ctx, `Shipped  ${snap.shipped}`, 130, 26, PAL.text);
  const demand = snap.infoSharing
    ? `End demand  ${snap.customerDemand}`
    : 'End demand  withheld';
  text(ctx, demand, 8, 42, snap.infoSharing ? PAL.blue : PAL.mute);
  rule(ctx, 58);

  text(ctx, 'In transit', 8, 66, PAL.dim);
  const due1 = snap.week + 1;
  const due2 = snap.week + 2;
  text(ctx, `Due week ${String(due1).padStart(2, '0')}`, 8, 82, PAL.text);
  textRight(ctx, String(snap.pipeline[0]), 118, 82, PAL.text);
  meter(ctx, 128, 86, snap.pipeline[0]);
  text(ctx, `Due week ${String(due2).padStart(2, '0')}`, 8, 98, PAL.text);
  textRight(ctx, String(snap.pipeline[1]), 118, 98, PAL.text);
  meter(ctx, 128, 102, snap.pipeline[1]);

  spark(ctx, snap.recentIncoming, 8, 114, 240, 22);
  text(ctx, 'Hold $1.00 / case-week', 8, 146, PAL.mute);
  text(ctx, 'Backorder $2.00 / case-week', 8, 160, PAL.mute);
  footer(ctx, 'L figures', 'R pipeline');
}

function meter(ctx, x, y, value) {
  const w = Math.max(0, Math.min(48, Math.round(value * 3)));
  fill(ctx, x, y, 48, 3, PAL.panel2);
  fill(ctx, x, y, w, 3, PAL.blue);
}

function spark(ctx, values, x, y, w, h) {
  const shown = values.slice(-20);
  text(ctx, 'Store orders', x, y, PAL.mute);
  if (shown.length === 0) return;
  const max = Math.max(8, ...shown);
  const slot = Math.floor(w / 20);
  shown.forEach((value, index) => {
    const bh = Math.max(1, Math.round((value / max) * (h - 8)));
    fill(ctx, x + index * slot, y + h - bh, Math.max(1, slot - 1), bh, value >= 12 ? PAL.orange : PAL.blue);
  });
}

function drawPosting(ctx, scene) {
  const events = scene.events;
  text(ctx, 'Posting', 8, 4, PAL.text);
  textRight(ctx, `Week ${String(events.week).padStart(2, '0')}`, 250, 4, PAL.yellow);
  const rows = [
    ['Shipped to the store', events.shipped],
    ['Order to the distributor', events.playerOrder],
    ['On hand after the fill', events.inventory],
    ['Backlog', events.backlog],
    ['Distributor dispatched', events.distributorShipped],
  ];
  rows.forEach((row, index) => {
    const y = 30 + index * 18;
    text(ctx, row[0], 8, y, PAL.dim);
    textRight(ctx, String(row[1]), 250, y, index === 3 && row[1] > 0 ? PAL.red : PAL.text);
  });
  text(ctx, `Week cost  ${formatMoney(events.weekCost)}`, 8, 132, PAL.yellow);
  text(ctx, 'Dispatched goods arrive in 2 weeks.', 8, 152, PAL.mute);
  footer(ctx, 'A skip', '');
}

function drawChart(ctx, scene) {
  const history = scene.summary.history;
  text(ctx, 'Orders vs end demand', 8, 4, PAL.text);
  const x0 = 28;
  const y0 = 26;
  const x1 = 248;
  const y1 = 100;
  fill(ctx, x0, y0, x1 - x0, y1 - y0, PAL.panel);
  const max = niceMax(Math.max(
    scene.summary.peaks.factory,
    scene.summary.peaks.distributor,
    scene.summary.peaks.retailer,
    scene.summary.peaks.wholesaler,
    scene.summary.peaks.demand,
  ));
  const step = max <= 16 ? 4 : max <= 40 ? 8 : 10;
  for (let v = 0; v <= max; v += step) {
    const y = y1 - (v / max) * (y1 - y0);
    line(ctx, x0, y, x1, y, PAL.line);
    textRight(ctx, String(v), x0 - 3, y - 3, PAL.mute);
  }
  const n = history.length;
  const X = (i) => x0 + ((i + 0.5) * (x1 - x0)) / n;
  const Y = (v) => y1 - (v / max) * (y1 - y0);
  const series = [
    ['retailer', PAL.green],
    ['distributor', PAL.blue],
    ['factory', PAL.orange],
    ['wholesaler', PAL.yellow],
  ];
  for (const [key, color] of series) {
    for (let i = 1; i < n; i += 1) {
      line(ctx, X(i - 1), Y(history[i - 1].orders[key]), X(i), Y(history[i].orders[key]), color);
    }
  }
  for (let i = 0; i < n - 1; i += 1) {
    const y = Y(history[i].customerDemand);
    const a = Math.round(X(i));
    const b = Math.round(X(i + 1));
    for (let x = a; x <= b; x += 1) {
      if (Math.floor(x / 2) % 2 === 0) fill(ctx, x, Math.round(y), 1, 1, PAL.white);
    }
  }
  text(ctx, 'W1', x0, y1 + 4, PAL.mute);
  textCenter(ctx, 'Week', y1 + 4, PAL.mute);
  textRight(ctx, `W${n}`, x1, y1 + 4, PAL.mute);

  const legend = [
    ['POS', PAL.white],
    ['Store', PAL.green],
    ['You', PAL.yellow],
    ['Dist', PAL.blue],
    ['Plant', PAL.orange],
  ];
  legend.forEach((item, index) => {
    const x = 8 + index * 50;
    const y = 118;
    fill(ctx, x, y + 2, 6, 4, item[1]);
    text(ctx, item[0], x + 8, y, PAL.dim);
  });
  text(ctx, `Your cost  ${formatMoney(scene.summary.player)}`, 8, 136, PAL.text);
  textRight(ctx, `Grade ${scene.summary.grade}`, 250, 136, gradeColor(scene.summary.grade));
  text(ctx, `Chain  ${formatMoney(scene.summary.chain)}`, 8, 150, PAL.dim);
  text(ctx, GRADE_NOTE[scene.summary.grade] || '', 8, 164, PAL.mute);
  footer(ctx, 'A explanation', 'B modules');
}

function drawExplanation(ctx, scene) {
  text(ctx, 'Debrief', 8, 4, PAL.text);
  textRight(ctx, `Grade ${scene.summary.grade}`, 250, 4, gradeColor(scene.summary.grade));
  text(ctx, scene.summary.grade, 8, 24, gradeColor(scene.summary.grade), 2);
  text(ctx, 'Your cost', 40, 24, PAL.mute);
  text(ctx, formatMoney(scene.summary.player), 40, 36, PAL.text);
  text(ctx, `Chain  ${formatMoney(scene.summary.chain)}`, 40, 50, PAL.dim);
  rule(ctx, 66);
  let y = 74;
  for (const sentence of scene.copy) {
    for (const lineText of wrapText(sentence, 240)) {
      text(ctx, lineText, 8, y, PAL.text);
      y += LINE;
    }
    y += 4;
  }
  footer(ctx, 'A modules', 'B chart');
}

function gradeColor(grade) {
  if (grade === 'A') return PAL.green;
  if (grade === 'B') return PAL.blue;
  if (grade === 'C') return PAL.yellow;
  if (grade === 'D') return PAL.orange;
  return PAL.red;
}

function niceMax(value) {
  const padded = Math.max(8, value);
  const step = padded <= 16 ? 4 : padded <= 40 ? 8 : 10;
  return Math.ceil(padded / step) * step;
}

function drawPause(ctx, scene) {
  text(ctx, 'Paused', 8, 4, PAL.text);
  text(ctx, 'Week held', 8, 28, PAL.dim);
  const items = [
    'Resume',
    'Restart module',
    scene.sound ? 'Sound on' : 'Sound off',
    'Desk reference',
    'Quit to menu',
  ];
  items.forEach((label, index) => {
    const y = PAUSE_MENU.top + index * PAUSE_MENU.stride;
    if (index === scene.index) fill(ctx, 24, y - 3, 200, 16, PAL.panel2);
    text(ctx, `${index === scene.index ? '>' : ' '} ${label}`, 32, y, index === scene.index ? PAL.text : PAL.dim);
  });
  footer(ctx, 'A confirm', 'B resume');
}

function drawHelp(ctx, scene) {
  text(ctx, 'Desk reference', 8, 4, PAL.text);
  const rows = [
    ['Arrows', 'Order by 1 and by 5'],
    ['A', 'Confirm the order'],
    ['B', 'Restore the last order'],
    ['X', 'Copy the store order'],
    ['Y', scene.infoSharing ? 'Copy end demand' : 'Use a 4-week average'],
    ['L / R', 'Figures or pipeline'],
    ['Select', 'Toggle that page'],
    ['Start', 'Pause'],
    ['Holding', '$1.00 per case-week'],
    ['Backorder', '$2.00 per case-week'],
    ['Lead time', '2 weeks'],
  ];
  rows.forEach((row, index) => {
    const y = 24 + index * 13;
    text(ctx, row[0], 8, y, PAL.yellow);
    text(ctx, row[1], 78, y, PAL.text);
  });
  footer(ctx, '', 'B close');
}
