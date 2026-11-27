const stops = [...document.querySelectorAll('.stop')];
const hero = stops[0];
const display = document.querySelector('#floor-display');
const floorNav = [...document.querySelectorAll('.lift nav a')];
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const canvas = document.querySelector('.embers');
const context = canvas.getContext('2d');
const embers = Array.from({ length: 38 }, () => ({
  x: Math.random(),
  y: Math.random(),
  phase: Math.random() * Math.PI * 2,
  speed: .023 + Math.random() * .055,
  size: .6 + Math.random() * 1.8,
}));
let frame = 0;
let activeStop = -1;
let emberFrame = 0;
let lastTime = 0;
let canvasWidth = 0;
let canvasHeight = 0;
let heroVisible = false;


const stage = document.querySelector('.descent-stage');
const depthViews = [...stage.querySelectorAll('.descent-view')];
const revealItems = document.querySelectorAll('.reveal');
const lightStops = [
  [70, 129, 166, .52],
  [172, 119, 72, .54],
  [181, 90, 44, .55],
  [214, 65, 32, .62],
  [249, 36, 18, .79],
];
const sceneStops = [0, .55, 1.45, 2.5, 3];

function paintDepth(bounds, marker, scrollProgress) {
  const depthStart = bounds[0].top + bounds[0].height * .24;
  const centers = [depthStart, ...bounds.slice(1).map(rect => rect.top + Math.min(rect.height * .24, marker * .7))];
  let lower = centers.findIndex(center => center >= marker);
  if (lower < 0) lower = centers.length - 1;
  lower = Math.max(1, lower);
  const upper = lower - 1;
  const fraction = Math.min(1, Math.max(0, (marker - centers[upper]) / (centers[lower] - centers[upper])));
  const blend = fraction * fraction * (3 - 2 * fraction);
  const artPosition = sceneStops[upper] + (sceneStops[lower] - sceneStops[upper]) * blend;
  const light = lightStops[upper].map((value, index) => value + (lightStops[lower][index] - value) * blend);
  stage.style.setProperty('--shaft-glow', `rgba(${light.slice(0, 3).map(Math.round).join(',')},${light[3].toFixed(3)})`);

  depthViews.forEach((view, index) => {
    if (index === 0) return;
    const opacity = Math.min(1, Math.max(0, artPosition - index + 1));
    view.style.setProperty('--visibility', opacity.toFixed(3));
  });

  if (!reducedMotion.matches) {
    stage.style.setProperty('--shaft-drift', `${(50 - scrollProgress * 100).toFixed(1)}px`);
    stage.style.setProperty('--rail-travel', `${-(window.scrollY * .46 % 160).toFixed(1)}px`);
  }
}

function drawElevator() {
  frame = 0;
  const viewport = document.documentElement.clientHeight;
  const scrollRange = Math.max(1, document.documentElement.scrollHeight - viewport);
  const progress = Math.min(1, Math.max(0, window.scrollY / scrollRange));
  const marker = viewport * .47;
  let nextStop = 0;

  const bounds = stops.map(stop => stop.getBoundingClientRect());
  bounds.forEach((rect, index) => {
    if (rect.top <= marker) nextStop = index;
  });
  paintDepth(bounds, marker, progress);
  if (progress >= .999) nextStop = stops.length - 1;
  document.documentElement.style.setProperty('--travel', progress.toFixed(3));

  if (nextStop !== activeStop) {
    display.value = stops[nextStop].dataset.floor;
    floorNav.forEach((link, index) => {
      if (index === nextStop) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    activeStop = nextStop;
  }

  if (!reducedMotion.matches) {
    const travel = Math.min(hero.offsetHeight, Math.max(0, -hero.getBoundingClientRect().top));
    hero.style.setProperty('--shaft-shift', `${travel * -.19}px`);
    hero.style.setProperty('--portrait-shift', `${travel * .12}px`);
  }
}

function scheduleDraw() {
  if (!frame) frame = window.requestAnimationFrame(drawElevator);
}

function sizeCanvas() {
  if (!context || reducedMotion.matches) return;
  const bounds = canvas.getBoundingClientRect();
  const scale = Math.min(window.devicePixelRatio || 1, 1.5);
  canvasWidth = bounds.width;
  canvasHeight = bounds.height;
  canvas.width = Math.round(canvasWidth * scale);
  canvas.height = Math.round(canvasHeight * scale);
  context.setTransform(scale, 0, 0, scale, 0, 0);
}

function drawEmbers(time) {
  const delta = lastTime ? Math.min((time - lastTime) / 1000, .05) : 0;
  lastTime = time;
  context.clearRect(0, 0, canvasWidth, canvasHeight);
  context.fillStyle = '#ff9d55';

  for (const ember of embers) {
    ember.y = (ember.y - ember.speed * delta + 1) % 1;
    const flicker = Math.sin(time * .003 + ember.phase);
    const x = ember.x * canvasWidth + Math.sin(ember.y * 9 + ember.phase) * 28;
    const y = ember.y * canvasHeight;
    context.globalAlpha = (.34 + flicker * .2) * Math.min(1, ember.y * 9, (1 - ember.y) * 9);
    context.beginPath();
    context.ellipse(x, y, ember.size / 1.5, ember.size * 1.45, .42, 0, Math.PI * 2);
    context.fill();
  }
  context.globalAlpha = 1;
  emberFrame = window.requestAnimationFrame(drawEmbers);
}

function updateEmbers() {
  if (!context) return;
  if (!heroVisible || document.hidden || reducedMotion.matches) {
    window.cancelAnimationFrame(emberFrame);
    emberFrame = 0;
    lastTime = 0;
    context.clearRect(0, 0, canvasWidth, canvasHeight);
  } else if (!emberFrame) {
    emberFrame = window.requestAnimationFrame(drawEmbers);
  }
}

new ResizeObserver(sizeCanvas).observe(hero);
new IntersectionObserver(([entry]) => {
  heroVisible = entry.isIntersecting;
  updateEmbers();
}).observe(hero);

window.addEventListener('scroll', scheduleDraw, { passive: true });
window.addEventListener('resize', scheduleDraw, { passive: true });
window.addEventListener('pageshow', scheduleDraw);
document.addEventListener('visibilitychange', updateEmbers);
reducedMotion.addEventListener('change', () => {
  sizeCanvas();
  updateEmbers();
  scheduleDraw();
});
drawElevator();
const revealObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.isIntersecting) {
      entry.target.classList.add('arrived');
      revealObserver.unobserve(entry.target);
    }
  }
}, { rootMargin: '0px 0px -9% 0px', threshold: .12 });
revealItems.forEach(item => {
  if (item.getBoundingClientRect().top < window.innerHeight * .88) item.classList.add('arrived');
  else revealObserver.observe(item);
});
document.documentElement.classList.add('script-ready');
