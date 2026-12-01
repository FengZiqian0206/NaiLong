const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const lerp = (a, b, t) => a + (b - a) * t;
const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const scatterTime = 155;

function fragments(source, bounds, sample) {
  const { image, corners } = source ?? {};
  if (!image || corners?.length !== 4 ||
      !corners.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y))) return [];

  const [tl, tr, br, bl] = corners;
  const width = Math.max(distance(tl, tr), distance(bl, br));
  const height = Math.max(distance(tl, bl), distance(tr, br));
  if (width < 2 || height < 2 || !bounds.width || !bounds.height) return [];

  const density = 19 / Math.sqrt(width * height);
  const columns = clamp(Math.round(width * density), 5, 38);
  const rows = clamp(Math.round(height * density), 5, 38);
  sample.width = columns;
  sample.height = rows;
  let pixels;
  try {
    const context = sample.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0, columns, rows);
    pixels = context.getImageData(0, 0, columns, rows).data;
  } catch {
    return [];
  }

  const pigment = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const index = (row * columns + col) * 4;
      if (pixels[index + 3] < 60) continue;
      const u = (col + .5) / columns, v = (row + .5) / rows;
      const x = (lerp(lerp(tl.x, tr.x, u), lerp(bl.x, br.x, u), v) - bounds.left) / bounds.width;
      const y = (lerp(lerp(tl.y, tr.y, u), lerp(bl.y, br.y, u), v) - bounds.top) / bounds.height;
      if (x < 0 || x > 1 || y < 0 || y > 1) continue;
      pigment.push({ x, y, u, index });
    }
  }

  const count = Math.min(pigment.length, 132);
  const size = clamp(Math.sqrt(width * height / Math.max(1, count)) * .68, 2.1, 5.8);
  return Array.from({ length: count }, (_, i) => {
    const { x, y, u, index } = pigment[Math.floor((i + Math.random()) * pigment.length / count)];
    const angle = Math.random() * 2 * Math.PI;
    const radius = 8 + Math.random() * 23;
    return { x, y, dx: Math.cos(angle) * radius, dy: Math.sin(angle) * radius - 11,
      color: `rgb(${pixels[index]}, ${pixels[index + 1]}, ${pixels[index + 2]})`,
      alpha: .36 + .64 * pixels[index + 3] / 255,
      size: size * (.65 + .7 * Math.random()), delay: (1 - u) * 92 + Math.random() * 106,
      travel: 470 + Math.random() * 185, arc: .15 + Math.random() * .48, angle,
      glint: i % 4 === 0 };
  });
}

export function createPickupFlight(root) {
  const doc = root.ownerDocument;
  const view = doc.defaultView;
  const canvas = doc.createElement('canvas');
  const sample = doc.createElement('canvas');
  canvas.className = 'prop-pickup-flight';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.hidden = true;
  root.querySelector('#world').after(canvas);
  const context = canvas.getContext('2d');
  const flights = new Map();
  let frame = null;

  function hideWhenIdle() {
    if (flights.size) return;
    if (frame !== null) view.cancelAnimationFrame(frame);
    frame = null;
    canvas.hidden = true;
    canvas.width = canvas.height = 1;
  }

  function draw(now) {
    frame = null;
    const bounds = canvas.getBoundingClientRect();
    const ratio = Math.min(view.devicePixelRatio || 1, 1.5);
    const width = Math.round(bounds.width * ratio), height = Math.round(bounds.height * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, bounds.width, bounds.height);

    for (const [slot, flight] of flights) {
      const age = now - flight.started;
      const target = slot.getBoundingClientRect();
      if (age >= flight.duration || !target.width || !target.height) {
        flights.delete(slot);
        flight.arrive();
        continue;
      }
      const viewport = slot.parentElement.getBoundingClientRect();
      const tx = target.left + target.width / 2 - bounds.left;
      const ty = clamp(target.top + target.height / 2, viewport.top + 2, viewport.bottom - 2) - bounds.top;
      for (const chip of flight.chips) {
        const time = age - chip.delay;
        if (time < 0 || time >= scatterTime + chip.travel) continue;
        const scatter = 1 - (1 - Math.min(1, time / scatterTime)) ** 2;
        const progress = Math.max(0, (time - scatterTime) / chip.travel);
        const ease = progress * progress * (3 - 2 * progress);
        const sx = chip.x * bounds.width + chip.dx * scatter;
        const sy = chip.y * bounds.height + chip.dy * scatter;
        const lift = Math.max(0, Math.min(sy - 6, ty - 6, 98, 18 + Math.hypot(tx - sx, ty - sy) * chip.arc));
        const x = lerp(sx, tx, ease);
        const y = lerp(sy, ty, ease) - 4 * lift * ease * (1 - ease);
        const radius = chip.size * lerp(1, .37, ease);
        const angle = chip.angle + time * .008;
        const dx = Math.cos(angle) * radius, dy = Math.sin(angle) * radius;
        const alpha = chip.alpha * Math.min(1, time / 38, (1 - progress) * 11);
        if (progress > 0 && chip.glint) {
          // Short traces give the flight a clear direction against busy scenery.
          const tail = Math.max(0, ease - .028 * Math.sin(Math.PI * progress));
          context.globalAlpha = alpha * .57;
          context.strokeStyle = '#ffe6bf';
          context.lineWidth = Math.max(.8, radius * .6);
          context.beginPath();
          context.moveTo(lerp(sx, tx, tail), lerp(sy, ty, tail) - 4 * lift * tail * (1 - tail));
          context.lineTo(x, y);
          context.stroke();
        }
        context.globalAlpha = alpha;
        context.beginPath();
        context.moveTo(x + dx, y + dy);
        context.lineTo(x - dy * .7, y + dx * .7);
        context.lineTo(x - dx, y - dy);
        context.lineTo(x + dy * .7, y - dx * .7);
        context.closePath();
        context.fillStyle = chip.color;
        context.fill();
        context.lineWidth = chip.glint ? 1 : .75;
        context.strokeStyle = chip.glint ? '#fff2ca' : '#36271965';
        context.stroke();
      }
    }
    if (flights.size) frame = view.requestAnimationFrame(draw);
    else hideWhenIdle();
  }

  return {
    get count() { return flights.size; },
    launch(slot, source, arrive) {
      if (!context || !view || view.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
      const chips = fragments(source, root.getBoundingClientRect(), sample);
      if (!chips.length) return false;
      const duration = scatterTime + Math.max(...chips.map(chip => chip.delay + chip.travel));
      flights.set(slot, { chips, duration, arrive, started: view.performance.now() });
      canvas.hidden = false;
      if (frame === null) frame = view.requestAnimationFrame(draw);
      return true;
    },
    cancel(slot) {
      if (flights.delete(slot)) hideWhenIdle();
    },
    clear() {
      flights.clear();
      hideWhenIdle();
    },
  };
}
