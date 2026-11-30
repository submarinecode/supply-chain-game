import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { Game } from './game.js';
import { loadSave } from './save.js';

const top = document.getElementById('top');
const bottom = document.getElementById('bottom');
const topCtx = top.getContext('2d', { alpha: false });
const bottomCtx = bottom.getContext('2d', { alpha: false });
topCtx.imageSmoothingEnabled = false;
bottomCtx.imageSmoothingEnabled = false;

const params = new URLSearchParams(location.search);
const save = loadSave();
const audio = createAudio(save.sound);
const input = createInput(window);
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const game = new Game({
  audio,
  save,
  fast: params.get('fast') === '1',
  reduce,
});

function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: Math.floor(((event.clientX - rect.left) / rect.width) * canvas.width),
    y: Math.floor(((event.clientY - rect.top) / rect.height) * canvas.height),
  };
}

bottom.addEventListener('pointerdown', (event) => {
  audio.unlock();
  const point = canvasPoint(bottom, event);
  input.click('bottom', point.x, point.y);
});

window.addEventListener('keydown', () => audio.unlock());

function fit() {
  const brand = document.getElementById('brand');
  const hint = document.getElementById('hint');
  brand.style.display = 'block';
  hint.style.display = 'block';
  const maxW = window.innerWidth - 16;
  const maxH = window.innerHeight - 16;
  const labelsH = brand.offsetHeight + hint.offsetHeight + 16;
  const scaleFull = Math.floor(Math.min(maxW / 256, (maxH - 8) / 384));
  const scaleLabels = Math.floor(Math.min(maxW / 256, (maxH - 8 - labelsH) / 384));
  let scale = scaleFull;
  let showLabels = false;
  if (scale >= 1 && scaleLabels === scaleFull) {
    showLabels = true;
    scale = scaleLabels;
  }
  if (scale < 1) {
    showLabels = false;
    scale = Math.round(Math.max(0.45, Math.min(maxW / 256, (maxH - 8) / 384)) * 100) / 100;
  }
  brand.style.display = showLabels ? 'block' : 'none';
  hint.style.display = showLabels ? 'block' : 'none';
  document.documentElement.style.setProperty('--scale', String(scale));
  document.documentElement.dataset.scale = String(scale);
}

window.addEventListener('resize', fit);
fit();

window.__SCG = {
  get mode() { return game.mode; },
  get week() { return game.run ? game.run.week : 0; },
  get phase() { return game.run ? game.run.phase : ''; },
  get orderQty() { return game.orderQty; },
  get incoming() { return game.run && game.run.decision ? game.run.decision.incomingOrder : 0; },
  get introPage() { return game.introPage; },
  get debriefPage() { return game.debriefPage; },
  get grade() { return game.summary ? game.summary.grade : ''; },
  get levelId() { return game.levelId; },
};

function frame() {
  input.poll();
  game.update(input.consume());
  game.draw(topCtx, bottomCtx);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
