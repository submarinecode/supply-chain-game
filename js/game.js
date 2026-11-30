import { PAL } from './palette.js';
import { makeRng } from './rng.js';
import {
  commitOrder,
  createRun,
  playerSnapshot,
  stageStocks,
  summarize,
  trailingIncoming,
} from './sim.js';
import { rememberRun, writeSave } from './save.js';
import { COMPANY_MARK } from './brand.js';
import {
  LEVELS,
  debriefCopy,
  introPages,
  levelOpen,
  levelStatus,
  lockedReason,
} from './content.js';
import { LEVEL_MENU, PAUSE_MENU, TITLE_MENU, buildingById, menuIndexAt, GROUND_Y } from './layout.js';
import { drawBottom, drawTop } from './render.js';

const IDLE_STOCKS = {
  factory: { inventory: 12, backlog: 0 },
  distributor: { inventory: 12, backlog: 0 },
  wholesaler: { inventory: 12, backlog: 0 },
  retailer: { inventory: 8, backlog: 0 },
};

function clamp(value, lo, hi) {
  return Math.max(lo, Math.min(hi, value));
}

function dockX(id) {
  const building = buildingById(id);
  return building.x + Math.floor(building.w / 2) - 13;
}

export class Game {
  constructor(opts) {
    this.audio = opts.audio;
    this.save = opts.save;
    this.fast = Boolean(opts.fast);
    this.reduce = Boolean(opts.reduce);
    this.mode = 'title';
    this.index = 0;
    this.introPage = 0;
    this.debriefPage = 0;
    this.levelId = 'bullwhip';
    this.run = null;
    this.orderQty = 4;
    this.summary = null;
    this.copy = [];
    this.events = null;
    this.animStocks = null;
    this.animT = 0;
    this.animLen = 70;
    this.t = 0;
    this.shake = 0;
    this.pulse = 0;
    this.toast = '';
    this.toastT = 0;
    this.recorded = false;
    this.particles = [];
    this.deskPage = 0;
    this.rng = makeRng(1);
  }

  update(input) {
    this.t += 1;
    if (this.pulse > 0) this.pulse -= 1;
    if (this.toastT > 0) {
      this.toastT -= 1;
      if (this.toastT === 0) this.toast = '';
    }
    if (!this.reduce) this.shake *= 0.82;
    if (this.shake < 0.2) this.shake = 0;
    this.stepParticles();
    if (this.t % 12 === 0) this.spawnSmoke();

    if (this.mode === 'anim' && !this.fast) {
      this.animT += 1;
      if (this.animT >= this.animLen) this.finishAnim();
    }

    let used = false;
    for (const button of input.buttons) {
      used = true;
      if (this.onButton(button)) break;
    }
    if (!used) {
      for (const click of input.clicks) this.onClick(click);
    }
  }

  onButton(button) {
    if (this.mode === 'title') return this.onTitle(button);
    if (this.mode === 'intro') return this.onIntro(button);
    if (this.mode === 'select') return this.onSelect(button);
    if (this.mode === 'records') return this.onRecords(button);
    if (this.mode === 'play') return this.onPlay(button);
    if (this.mode === 'anim') return this.onAnim(button);
    if (this.mode === 'debrief') return this.onDebrief(button);
    if (this.mode === 'pause') return this.onPause(button);
    if (this.mode === 'help') return this.onHelp(button);
    return false;
  }

  onTitle(button) {
    if (button === 'up' || button === 'down') {
      this.index = (this.index + (button === 'down' ? 1 : -1) + TITLE_MENU.count) % TITLE_MENU.count;
      this.audio.blip();
      return true;
    }
    if (button === 'start') {
      this.index = 0;
      this.activateTitle();
      return true;
    }
    if (button === 'a') {
      this.activateTitle();
      return true;
    }
    if (button === 'select') {
      this.toggleSound();
      return true;
    }
    return false;
  }

  activateTitle() {
    if (this.index === 0) this.startLevel('bullwhip', false);
    else if (this.index === 1) {
      this.mode = 'select';
      this.index = 0;
    } else {
      this.mode = 'records';
      this.index = 0;
    }
    this.audio.blip();
  }

  onIntro(button) {
    const pages = introPages(this.levelId);
    if (button === 'a' || button === 'start') {
      if (this.introPage < pages.length - 1) this.introPage += 1;
      else this.mode = 'play';
      this.audio.blip();
      return true;
    }
    if (button === 'b') {
      if (this.introPage > 0) this.introPage -= 1;
      else this.mode = 'title';
      return true;
    }
    return false;
  }

  onSelect(button) {
    if (button === 'up' || button === 'down') {
      this.index = (this.index + (button === 'down' ? 1 : -1) + LEVELS.length) % LEVELS.length;
      this.audio.blip();
      return true;
    }
    if (button === 'a' || button === 'start') {
      this.activateLevel();
      return true;
    }
    if (button === 'b') {
      this.mode = 'title';
      this.index = 1;
      return true;
    }
    return false;
  }

  activateLevel() {
    const level = LEVELS[this.index];
    if (!levelOpen(this.save, level)) {
      this.flash(lockedReason(level));
      return;
    }
    this.startLevel(level.id, false);
    this.audio.blip();
  }

  onRecords(button) {
    if (button === 'b' || button === 'a' || button === 'start') {
      this.mode = 'title';
      this.index = 2;
      return true;
    }
    return false;
  }

  onPlay(button) {
    if (button === 'l' || button === 'r' || button === 'select') {
      const next = button === 'l' ? 0 : button === 'r' ? 1 : this.deskPage ? 0 : 1;
      if (next !== this.deskPage) {
        this.deskPage = next;
        this.audio.blip();
      }
      return true;
    }
    const delta = { up: 1, down: -1, right: 5, left: -5 }[button];
    if (delta) {
      this.orderQty = clamp(this.orderQty + delta, 0, 99);
      this.pulse = 8;
      return true;
    }
    if (button === 'x') {
      this.orderQty = this.run.decision.incomingOrder;
      this.pulse = 8;
      return true;
    }
    if (button === 'y') {
      this.orderQty = this.run.infoSharing
        ? this.run.decision.customerDemand
        : trailingIncoming(this.run);
      this.pulse = 8;
      return true;
    }
    if (button === 'b') {
      this.orderQty = this.run.stages.wholesaler.lastOrder;
      this.pulse = 8;
      return true;
    }
    if (button === 'a') {
      this.confirm();
      return true;
    }
    if (button === 'start') {
      this.mode = 'pause';
      this.index = 0;
      return true;
    }
    return false;
  }

  confirm() {
    this.animStocks = stageStocks(this.run);
    const result = commitOrder(this.run, this.orderQty);
    this.run = result.state;
    this.events = result.events;
    this.mode = 'anim';
    this.animT = 0;
    this.animLen = this.reduce ? 28 : 72;
    if (result.events.playerOrder > 0) this.audio.squeak();
    const dock = buildingById('wholesaler');
    this.burst(dock.x + dock.w / 2, GROUND_Y - 6, 10, PAL.yellow);
    if (result.events.backlog > 0) this.burst(dock.x + 8, GROUND_Y - 4, 6, PAL.red);
    if (!this.reduce) {
      this.shake = result.events.backlog > 0 ? 2.4 : 1;
    }
    if (this.fast) {
      this.particles = [];
      this.finishAnim();
    }
  }

  finishAnim() {
    this.animStocks = null;
    this.events = null;
    if (this.run.phase === 'done') this.enterDebrief();
    else {
      this.mode = 'play';
      this.orderQty = this.run.stages.wholesaler.lastOrder;
    }
  }

  onAnim(button) {
    if (button === 'a' || button === 'start') {
      this.finishAnim();
      return true;
    }
    return false;
  }

  enterDebrief() {
    this.summary = summarize(this.run);
    this.copy = debriefCopy(this.summary);
    this.debriefPage = 0;
    this.mode = 'debrief';
    if (!this.recorded) {
      this.recorded = true;
      rememberRun(this.save, this.levelId, this.summary.player, this.summary.grade);
    }
  }

  onDebrief(button) {
    if (button === 'a' || button === 'start') {
      if (this.debriefPage === 0) this.debriefPage = 1;
      else this.exitToModules();
      return true;
    }
    if (button === 'b') {
      if (this.debriefPage === 1) this.debriefPage = 0;
      else this.exitToModules();
      return true;
    }
    return false;
  }

  exitToModules() {
    this.mode = 'select';
    this.index = Math.max(0, LEVELS.findIndex((level) => level.id === this.levelId));
    this.run = null;
  }

  onPause(button) {
    if (button === 'up' || button === 'down') {
      this.index = (this.index + (button === 'down' ? 1 : -1) + PAUSE_MENU.count) % PAUSE_MENU.count;
      this.audio.blip();
      return true;
    }
    if (button === 'b' || button === 'start') {
      this.mode = 'play';
      return true;
    }
    if (button === 'a') {
      this.activatePause();
      return true;
    }
    return false;
  }

  activatePause() {
    if (this.index === 0) this.mode = 'play';
    else if (this.index === 1) this.startLevel(this.levelId, true);
    else if (this.index === 2) this.toggleSound();
    else if (this.index === 3) this.mode = 'help';
    else {
      this.mode = 'title';
      this.index = 0;
      this.run = null;
    }
  }

  onHelp(button) {
    if (button === 'b' || button === 'select' || button === 'a' || button === 'start') {
      this.mode = 'play';
      return true;
    }
    return false;
  }

  onClick(click) {
    if (click.name !== 'bottom') return;
    const y = click.y;
    if (this.mode === 'title') {
      const index = menuIndexAt(y, TITLE_MENU);
      if (index < 0) return;
      this.index = index;
      this.activateTitle();
    } else if (this.mode === 'select') {
      const index = menuIndexAt(y, LEVEL_MENU);
      if (index < 0) return;
      this.index = index;
      this.activateLevel();
    } else if (this.mode === 'pause') {
      const index = menuIndexAt(y, PAUSE_MENU);
      if (index < 0) return;
      this.index = index;
      this.activatePause();
    } else if (this.mode === 'intro') this.onIntro('a');
    else if (this.mode === 'records') this.onRecords('b');
    else if (this.mode === 'debrief') this.onDebrief('a');
    else if (this.mode === 'help') this.onHelp('b');
    else if (this.mode === 'anim') this.onAnim('a');
  }

  startLevel(id, skipIntro) {
    const seed = (Date.now() >>> 0) || 1;
    this.levelId = id;
    this.run = createRun({ seed, infoSharing: id === 'infoshare' });
    this.rng = makeRng(seed);
    this.orderQty = 4;
    this.summary = null;
    this.events = null;
    this.animStocks = null;
    this.recorded = false;
    this.particles = [];
    this.introPage = 0;
    this.deskPage = 0;
    this.mode = skipIntro ? 'play' : 'intro';
  }

  toggleSound() {
    const next = !this.audio.enabled;
    this.audio.setEnabled(next);
    this.save.sound = next;
    writeSave(this.save);
    this.flash(next ? 'Sound on' : 'Sound off');
  }

  flash(message) {
    this.toast = message;
    this.toastT = 90;
  }

  stepParticles() {
    this.particles = this.particles.filter((particle) => {
      particle.x += particle.vx;
      particle.y += particle.vy;
      particle.vy += 0.04;
      particle.life -= 1;
      return particle.life > 0 && particle.y < 200;
    });
  }

  burst(x, y, count, color) {
    const n = this.reduce ? Math.min(4, count) : count;
    for (let i = 0; i < n; i += 1) {
      const angle = this.rng.next() * Math.PI * 2;
      const speed = 0.25 + this.rng.next() * 0.85;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: -0.35 - this.rng.next(),
        life: 14 + this.rng.int(16),
        color,
      });
    }
  }

  spawnSmoke() {
    if (this.reduce) return;
    if (this.mode === 'help') return;
    if (this.particles.length > 70) return;
    const building = buildingById('factory');
    this.particles.push({
      x: building.x + building.w - 13 + this.rng.int(5),
      y: GROUND_Y - building.h - 18,
      vx: -0.04,
      vy: -0.22 - this.rng.next() * 0.12,
      life: 26 + this.rng.int(10),
      color: PAL.cloud,
    });
  }

  trucks() {
    if (this.mode === 'anim' && this.events) {
      const p = Math.min(1, this.animT / Math.max(1, this.animLen));
      const trucks = [];
      if (this.events.distributorShipped > 0) {
        trucks.push({
          x: Math.round(dockX('distributor') + (dockX('wholesaler') - dockX('distributor')) * p),
          moving: true,
        });
      }
      if (this.events.shipped > 0) {
        trucks.push({
          x: Math.round(dockX('wholesaler') + (dockX('retailer') - dockX('wholesaler')) * p),
          moving: true,
        });
      }
      if (trucks.length === 0) trucks.push({ x: dockX('wholesaler') - 4, moving: false });
      return trucks;
    }
    if (this.mode === 'title' || this.mode === 'records' || this.mode === 'select' || this.mode === 'intro') {
      const p = (this.t % 340) / 340;
      return [{ x: Math.round(-36 + p * 310), moving: true }];
    }
    return [{ x: dockX('wholesaler') - 8, moving: false }];
  }

  draw(top, bot) {
    const mag = this.reduce ? 0 : this.shake;
    const sceneTop = {
      t: this.t,
      reduce: this.reduce,
      shakeX: mag ? Math.round(Math.sin(this.t * 1.7) * mag) : 0,
      shakeY: mag ? Math.round(Math.cos(this.t * 2.1) * mag * 0.45) : 0,
      particles: this.particles,
      stocks: this.animStocks || (this.run ? stageStocks(this.run) : IDLE_STOCKS),
      trucks: this.trucks(),
      dim: this.mode === 'pause',
      peaks: this.mode === 'debrief' ? this.summary.peaks : null,
      sign: this.mode === 'title' || this.mode === 'intro',
      showYou: this.mode === 'play' || this.mode === 'anim' || this.mode === 'pause' || this.mode === 'help',
      caption: this.caption(),
      barLeft: this.barLeft(),
      barCenter: this.barCenter(),
      barRight: this.barRight(),
    };
    drawTop(top, sceneTop);
    drawBottom(bot, this.bottomScene());
  }

  caption() {
    if (this.mode === 'select') return LEVELS[this.index].blurb;
    if (this.mode === 'records') return ['Best cost is kept on this terminal.'];
    return null;
  }

  barLeft() {
    if ((this.mode === 'play' || this.mode === 'anim' || this.mode === 'pause' || this.mode === 'help') && this.run) {
      const week = this.mode === 'anim' && this.events ? this.events.week : this.run.week;
      return `Wk ${String(week).padStart(2, '0')}`;
    }
    if (this.mode === 'debrief') return 'Debrief';
    return 'Ops lab';
  }

  barCenter() {
    if (this.mode === 'title' || this.mode === 'intro') return '';
    return COMPANY_MARK;
  }

  barRight() {
    if (this.mode === 'play' || this.mode === 'pause' || this.mode === 'help' || this.mode === 'anim') {
      return 'Wholesaler';
    }
    if (this.mode === 'debrief') return this.summary.grade;
    return 'RC-100';
  }

  bottomScene() {
    const base = {
      mode: this.mode,
      toast: this.toast,
      sound: this.audio.enabled,
      index: this.index,
    };
    if (this.mode === 'intro') {
      return { ...base, page: this.introPage, pages: introPages(this.levelId) };
    }
    if (this.mode === 'select' || this.mode === 'records') {
      return {
        ...base,
        levels: LEVELS.map((level) => ({
          code: level.code,
          title: level.title,
          blurb: level.blurb[0],
          status: levelStatus(this.save, level),
          open: levelOpen(this.save, level),
          played: Boolean(this.save.best[level.id]),
        })),
      };
    }
    if (this.mode === 'play' || this.mode === 'help') {
      const snap = playerSnapshot(this.run);
      return {
        ...base,
        mode: this.mode === 'help' ? 'help' : 'play',
        snap,
        orderQty: this.orderQty,
        pulse: this.pulse,
        memo: this.memo(snap),
        infoSharing: snap.infoSharing,
        deskPage: this.deskPage,
      };
    }
    if (this.mode === 'anim') return { ...base, events: this.events };
    if (this.mode === 'debrief') {
      return { ...base, page: this.debriefPage, summary: this.summary, copy: this.copy };
    }
    return base;
  }

  memo(snap) {
    if (snap.infoSharing && snap.week <= 3) return 'Point of sale is on the desk.';
    if (snap.week >= 5 && snap.week <= 7) return 'Store orders stepped up.';
    return '';
  }
}

export { LEVEL_MENU, TITLE_MENU };
