const canvas = document.querySelector('#field');
const context = canvas.getContext('2d');
const phaseLabel = document.querySelector('#phase-label');
const sections = [...document.querySelectorAll('.scene')];
const preference = matchMedia('(prefers-reduced-motion: reduce)');
const facts = [
  'Two winding arms share one grid of characters. Dense glyphs brighten the core while dots trace the faint outer strands.',
  'Four moving centers each contribute to the brightness of nearby glyphs. Where their fields overlap, separate contours appear to fuse.',
  'Crossing wave patterns draw the filaments. Characters brighten along their curves, turning a regular grid into a web.',
  'A ripple in the radius bends a ring into an uneven arc. The brighter characters mark its crest.',
];
const labels = ['GALACTIC DISK', 'MATTER IN MOTION', 'COSMIC WEB', 'DEEP FIELD'];
const glyphs = ' .·:-=+*ox%#@';
const palettes = [
  ['#33234e', '#493775', '#6253a0', '#8772d9', '#b59aff', '#e2ceff'],
  ['#242952', '#3b407d', '#5860aa', '#777ee3', '#a4aeff', '#d5dfff'],
  ['#1c3354', '#254c79', '#3c69a2', '#6792d7', '#9abbff', '#cce6ff'],
  ['#32234f', '#4d387b', '#7153a7', '#9a75db', '#c2a0ff', '#ebd5ff'],
];

const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
const mix = (start, end, fraction) => start + (end - start) * fraction;
const smooth = fraction => fraction * fraction * (3 - 2 * fraction);
const seedAt = (x, y) => {
  const seed = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return seed - Math.floor(seed);
};

if (context) {
  let width, height, spacingX, spacingY, cells, centers;
  let time = 0, last = 0, frame = 0, stage = 0, targetStage = 0;
  const tightness = 5.5;
  let pulse = null, pointer = null;

  function measure() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    spacingX = Math.max(4.5, width / 215, Math.sqrt(width * height / 23500));
    spacingY = spacingX * 1.29;
    context.font = (spacingY + 1) + 'px monospace';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    cells = [];
    for (let row = 0; row * spacingY < height; row++) {
      for (let col = 0; col * spacingX < width; col++) {
        cells.push({ x: (col + 0.5) * spacingX, y: (row + 0.5) * spacingY, seed: seedAt(col, row) });
      }
    }
    centers = sections.map(section => section.offsetTop + (section.offsetHeight - height) / 2);
    centers[centers.length - 1] = document.documentElement.scrollHeight - height;
    readScroll();
  }

  function readScroll() {
    const position = scrollY;
    let index = centers.findIndex(center => center > position) - 1;
    if (index < 0) index = position >= centers.at(-1) ? centers.length - 2 : 0;
    targetStage = index + clamp((position - centers[index]) / (centers[index + 1] - centers[index]));
    if (preference.matches) {
      stage = targetStage;
      draw();
    }
  }

  function draw() {
    const index = Math.min(Math.floor(stage), 2);
    const blend = smooth(stage - index);
    const anchorX = [0.73, 0.30, 0.70, 0.63];
    const anchorY = [0.47, 0.53, 0.44, 0.48];
    const narrow = width <= 680 || height >= width;
    const centerX = width * (narrow ? 0.5 : mix(anchorX[index], anchorX[index + 1], blend));
    const centerY = height * (narrow ? 0.295 : mix(anchorY[index], anchorY[index + 1], blend));
    const scale = narrow ? Math.min(width * 0.52, height * 0.31) : Math.min(width * 0.33, height * 0.58);
    const label = 'FIELD / ' + labels[Math.round(stage)];
    if (phaseLabel.textContent !== label) {
      phaseLabel.textContent = label;
      const scene = Math.round(stage);
      document.querySelector('#fact-title').textContent = labels[scene];
      document.querySelector('#scene-fact').textContent = facts[scene];
    }
    const paletteMix = Math.round(blend * 10) / 10;
    const colors = palettes[index].map((color, step) =>
      `color-mix(in srgb, ${color} ${(1 - paletteMix) * 100}%, ${palettes[index + 1][step]})`);
    const orchid = ['#392849', '#59406e', '#805996', '#af84c6', '#dfbdec', '#fff7ff'];
    const cool = ['#372866', '#50418c', '#666ac2', '#9299ed', '#cec7ff', '#fffaff'];
    const rotation = time * 0.17 + stage * 1.35;
    const turn = time * 0.40 + stage;
    const bodies = Array.from({ length: 4 }, (_, i) => {
      const angle = turn + i * Math.PI / 2;
      const orbit = 0.39 + 0.18 * Math.sin(turn * 1.4 + i * 2);
      return [orbit * Math.cos(angle), orbit * Math.sin(angle)];
    });

    context.clearRect(0, 0, width, height);
    for (const cell of cells) {
      const x = (cell.x - centerX) / scale;
      const y = (cell.y - centerY) / scale;
      const disturbance = pointer && !preference.matches
        ? Math.exp(-Math.hypot(cell.x - pointer.x, cell.y - pointer.y) / 93)
        : 0;
      const dx = x + 0.11 * disturbance * Math.sin(y * 17 - time * 3);
      const dy = y * 1.36 + 0.11 * disturbance * Math.cos(x * 17 - time * 3);
      const radius = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      let matter = 0;
      for (const [bx, by] of bodies) {
        matter += 0.067 / (0.052 + (dx - bx) ** 2 + (dy - by) ** 2);
      }

      // Two winding arms, with offset dust lanes and broken secondary strands.
      let disk = 0;
      let tint = 0;
      if (index === 0 && radius < 1.65) {
        const r = Math.hypot(dx, dy * 0.87);
        const azimuth = Math.atan2(dy * 0.87, dx);
        const winding = azimuth + tightness * Math.log(0.22 + r) - rotation * 0.44;
        const knots = Math.sin(dx * 32 + Math.cos(dy * 19)) * Math.cos(dy * 27 - dx * 11);
        const phase = winding + 0.14 * Math.sin(azimuth * 3 + r * 6) + 0.08 * knots;
        const arm = Math.abs(Math.cos(phase));
        const strands = Math.abs(Math.cos(phase + 0.48 + 0.19 * Math.sin(r * 14)));
        const dust = Math.abs(Math.cos(phase - 0.23)) ** 100;
        const core = 1.25 * Math.exp(-r * r * 38) + 0.38 * Math.exp(-r * 4);
        const halo = Math.exp(-r * r * 1.55);
        disk = core + halo * (0.16 + arm ** 12 * (0.84 + knots * 0.32)
          + 0.42 * strands ** 35 - 0.24 * dust);
        tint = clamp((dx + 0.2 * dy + 0.12) * 3) * clamp(r * 5);
      }
      const contour = 0.5 + 0.5 * Math.cos(14 * matter - time + stage * 2);
      const fluid = smooth(clamp((matter - 0.32) * 1.6)) * (0.23 + 0.48 * contour ** 4);
      const filaments = Math.abs(Math.sin(dx * 6 + Math.sin(dy * 5 + rotation)) * Math.cos(dy * 6 - Math.sin(dx * 4)));
      const web = Math.exp(-radius * 0.67) * Math.exp(-filaments * 17) * 0.65;
      const arcRadius = radius + 0.10 * Math.sin(angle * 3 + rotation) + 0.06 * Math.cos(angle * 5 - rotation);
      const arc = Math.exp(-((arcRadius - 0.57 - 0.08 * Math.sin(rotation)) ** 2) * 93)
        * (0.18 + 0.56 * (0.5 + 0.5 * Math.cos(angle * 2 - rotation)) ** 2);
      const layers = [disk, fluid, web, arc];
      let intensity = mix(layers[index], layers[index + 1], blend) * (0.62 + cell.seed * 0.52);
      intensity += disturbance * 0.16;
      if (pulse) {
        const age = time - pulse.time;
        const distance = Math.hypot(cell.x - pulse.x, cell.y - pulse.y);
        intensity += clamp(0.45 - age * 0.24) * Math.exp(-(((distance - age * 230) / 18) ** 2));
      }
      intensity += cell.seed > 0.971 ? 0.22 + 0.16 * Math.sin(cell.seed * 340 + time) : 0.025;
      if (intensity < 0.075) continue;
      const level = clamp(intensity, 0, 0.999);
      const shade = Math.floor(level * colors.length);
      const galaxyColor = cell.seed < tint ? orchid[shade] : cool[shade];
      context.fillStyle = index === 0 && cell.seed > blend ? galaxyColor : colors[shade];
      context.fillText(glyphs[Math.max(1, Math.floor(level * glyphs.length))], cell.x, cell.y);
    }
  }

  function tick(now) {
    if (!last || now - last >= 32) {
      const elapsed = last ? Math.min((now - last) / 1000, 0.06) : 0;
      last = now;
      time += elapsed;
      stage = mix(stage, targetStage, 1 - Math.exp(-elapsed * 6));
      if (pulse && time - pulse.time > 2) pulse = null;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }

  function syncMotion() {
    cancelAnimationFrame(frame);
    last = 0;
    if (!preference.matches && !document.hidden) frame = requestAnimationFrame(tick);
    else {
      pulse = null;
      draw();
    }
  }

  addEventListener('resize', measure);
  addEventListener('scroll', readScroll, { passive: true });
  addEventListener('pointermove', event => { pointer = { x: event.clientX, y: event.clientY }; });
  document.documentElement.addEventListener('pointerleave', () => { pointer = null; });
  addEventListener('pointerdown', event => {
    if (preference.matches || event.target.closest('a, button, label, input, summary')) return;
    pulse = { x: event.clientX, y: event.clientY, time };
  });
  document.addEventListener('visibilitychange', syncMotion);
  preference.addEventListener('change', syncMotion);
  measure();
  stage = targetStage;
  syncMotion();
}
