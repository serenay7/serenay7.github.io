// The cat is one closed line of points on springs.
// Every pose is the same line pulled somewhere else.
const cat = (() => {
  const N = 180;
  const outline = document.getElementById('outline');
  const grip = document.getElementById('grip');
  const svg = document.getElementById('cat');
  const say = document.getElementById('say');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const NS = 'http://www.w3.org/2000/svg';

  // path, then the middle of the face
  const shapes = {
    sit: ['M100 36Q110 36 118 39L138 16Q146 40 144 62Q143 82 128 92C142 108 148 134 148 160Q172 162 172 140Q172 128 180 128Q188 128 188 140Q188 180 150 180L56 180C50 140 56 112 72 92Q57 82 56 62Q54 40 62 16L82 39Q90 36 100 36Z', 100, 64],
    tall: ['M100 6Q110 6 118 9L138 -14Q146 10 144 32Q143 52 126 62C136 90 142 130 142 162Q170 166 184 158Q194 154 196 162Q196 170 186 174Q172 180 146 180L58 180C54 130 64 90 74 62Q57 52 56 32Q54 10 62 -14L82 9Q90 6 100 6Z', 100, 34],
    wave: ['M100 36Q110 36 118 39L138 16Q146 40 144 62Q143 82 128 92C142 108 148 134 148 158Q168 156 162 118Q160 84 176 82Q190 84 183 104Q177 116 182 136Q188 180 150 180L56 180C50 140 56 112 72 92Q57 82 56 62Q54 40 62 16L82 39Q90 36 100 36Z', 100, 64],
    loaf: ['M100 78Q110 78 118 81L138 58Q146 82 144 104Q143 118 136 126C166 126 184 146 182 166Q180 180 164 180L36 180Q20 180 18 166C16 146 34 126 64 126Q57 118 56 104Q54 82 62 58L82 81Q90 78 100 78Z', 100, 106],
    flat: ['M100 126Q110 126 120 130L146 120Q152 136 148 152Q150 160 166 162Q190 166 188 174Q186 181 170 181L30 181Q14 181 12 174Q10 166 34 162Q50 160 52 152Q48 136 54 120L80 130Q90 126 100 126Z', 100, 152],
    long: ['M46 84Q56 84 63 87L81 66Q88 88 86 104Q124 100 160 104Q174 104 176 92Q180 72 175 54Q173 42 182 42Q191 43 192 58Q196 98 189 122L189 172Q189 180 181 180Q173 180 173 172L172 144Q126 150 78 142L76 172Q76 180 68 180Q60 180 60 172L58 142Q10 144 6 108Q4 88 12 66L30 87Q36 84 46 84Z', 46, 112],
    kitten: ['M100 94Q109 94 117 97L134 78Q142 98 140 118Q139 136 126 144C136 154 138 162 138 168Q152 168 152 156Q152 148 159 148Q166 149 166 158Q166 182 142 182L64 182C60 166 64 154 74 144Q61 136 60 118Q58 98 66 78L83 97Q91 94 100 94Z', 100, 120],
  };

  const ruler = document.createElementNS(NS, 'path');
  function sample(d) {
    ruler.setAttribute('d', d);
    const length = ruler.getTotalLength();
    return Array.from({ length: N }, (_, i) => {
      const p = ruler.getPointAtLength(length * i / N);
      return [p.x, p.y];
    });
  }
  // Start each loop at the point that needs the least travel from sitting.
  function align(points, base) {
    let best = Infinity, shift = 0;
    for (let s = 0; s < N; s++) {
      let sum = 0;
      for (let i = 0; i < N; i++) {
        const p = points[(i + s) % N];
        sum += (p[0] - base[i][0]) ** 2 + (p[1] - base[i][1]) ** 2;
      }
      if (sum < best) { best = sum; shift = s; }
    }
    return points.map((_, i) => points[(i + shift) % N]);
  }
  const base = sample(shapes.sit[0]);
  const loops = {};
  for (const name in shapes) loops[name] = align(sample(shapes[name][0]), base);

  // --- face
  const make = (tag, attrs) => {
    const el = document.createElementNS(NS, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    document.getElementById('face').append(el);
    return el;
  };
  const eyes = [-1, 1].map(side => ({ side, el: make('ellipse', { rx: 4.5, fill: '#111' }) }));
  const lines = make('path', { fill: 'none', stroke: '#111', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });

  // --- state
  let shape = 'sit';
  const pts = base.map(([x, y]) => ({ x, y, vx: 0, vy: 0 }));
  const face = { x: 100, y: 64 };
  const look = { x: 0, y: 1 };
  let pull = null, blinkAt = 2, shut = 0, last = 0;

  function toLocal(e) {
    const m = svg.getScreenCTM();
    return { x: (e.clientX - m.e) / m.a, y: (e.clientY - m.f) / m.d };
  }

  function step(dt, time) {
    const loop = loops[shape];
    const breath = still.matches ? 0 : Math.sin(time * 2) * 1.2;
    const next = pts.map((p, i) => {
      let tx = loop[i][0], ty = loop[i][1] + breath * (1 - loop[i][1] / 180);
      if (pull) {
        // weight by distance on the page, so a tail moves as one piece
        const grabbed = loop[pull.i];
        const d = Math.hypot(loop[i][0] - grabbed[0], loop[i][1] - grabbed[1]);
        const w = Math.exp(-d * d / 2600);
        tx += (pull.x - pull.from.x) * w;
        ty += (pull.y - pull.from.y) * w;
      }
      if (still.matches) return [tx, ty, 0, 0];
      const a = pts[(i + N - 1) % N], b = pts[(i + 1) % N];
      const k = pull ? 420 : 190, drag = pull ? 26 : 11;
      const la = loop[(i + N - 1) % N], lb = loop[(i + 1) % N];
      // neighbours pull on the offset from the shape, so corners survive
      const nx = (a.x - la[0] + b.x - lb[0]) / 2 - (p.x - loop[i][0]);
      const ny = (a.y - la[1] + b.y - lb[1]) / 2 - (p.y - loop[i][1]);
      const vx = p.vx + ((tx - p.x) * k + nx * 900 - p.vx * drag) * dt;
      const vy = p.vy + ((ty - p.y) * k + ny * 900 - p.vy * drag) * dt;
      return [p.x + vx * dt, p.y + vy * dt, vx, vy];
    });
    next.forEach((n, i) => { [pts[i].x, pts[i].y, pts[i].vx, pts[i].vy] = n; });
  }

  function draw(time, dt) {
    let d = '';
    for (let i = 0; i < N; i++) {
      const p = pts[i], q = pts[(i + 1) % N];
      const mx = ((p.x + q.x) / 2).toFixed(1), my = ((p.y + q.y) / 2).toFixed(1);
      d += i ? `Q${p.x.toFixed(1)} ${p.y.toFixed(1)} ${mx} ${my}` : `M${mx} ${my}`;
    }
    d += `Q${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)} ${((pts[0].x + pts[1].x) / 2).toFixed(1)} ${((pts[0].y + pts[1].y) / 2).toFixed(1)}Z`;
    outline.setAttribute('d', d);
    grip.setAttribute('d', d);

    const [, fx, fy] = shapes[shape];
    const ease = still.matches ? 1 : 1 - Math.exp(-dt * 11);
    const stretch = pull ? Math.hypot(pull.x - pull.from.x, pull.y - pull.from.y) : 0;
    const tx = fx + (pull ? (pull.x - pull.from.x) * .12 : 0);
    const ty = fy + (pull ? (pull.y - pull.from.y) * .12 : 0);
    face.x += (tx - face.x) * ease;
    face.y += (ty - face.y) * ease;
    outline.style.strokeWidth = 5 - Math.min(2, stretch / 80);

    if (!still.matches && time > blinkAt) { shut = .13; blinkAt = time + 2 + Math.random() * 4; }
    shut = Math.max(0, shut - dt);
    // the whole face leans towards what it is looking at
    const x = face.x + look.x * 5, y = face.y + look.y * 4;
    for (const { side, el } of eyes) {
      el.setAttribute('cx', x + side * 18 + look.x * 2);
      el.setAttribute('cy', y - 3 + look.y * 2);
      el.setAttribute('ry', shut ? 1 : stretch > 40 ? 9 : 6);
    }
    const mouth = stretch > 40
      ? `M${x - 4} ${y + 13}a4 4 0 1 0 8 0a4 4 0 1 0 -8 0`
      : `M${x - 7} ${y + 11}q3.5 4 7 0q3.5 4 7 0`;
    const whiskers = [-1, 1].map(s =>
      `M${x + s * 28} ${y + 7}l${s * 15} -2M${x + s * 28} ${y + 12}l${s * 14} 3`).join('');
    lines.setAttribute('d', `M${x - 2} ${y + 7}h4l-2 2z` + mouth + whiskers);
  }

  function tick(ms) {
    const time = ms / 1000, dt = Math.min(.04, Math.max(0, time - last));
    last = time;
    const n = Math.max(1, Math.ceil(dt * 120));
    for (let i = 0; i < n; i++) step(dt / n, time);
    draw(time, dt);
    requestAnimationFrame(tick);
  }

  function lookAt(x, y) {
    const m = svg.getScreenCTM();
    const dx = (x - m.e) / m.a - face.x, dy = (y - m.f) / m.d - face.y;
    const d = Math.max(20, Math.hypot(dx, dy));
    look.x = dx / d;
    look.y = dy / d;
  }

  // --- pulling
  grip.addEventListener('pointerdown', e => {
    const at = toLocal(e);
    let i = 0, best = Infinity;
    pts.forEach((p, k) => {
      const d = Math.hypot(p.x - at.x, p.y - at.y);
      if (d < best) { best = d; i = k; }
    });
    pull = { i, from: at, ...at };
    pull.from = { x: at.x, y: at.y };
    grip.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  grip.addEventListener('pointermove', e => {
    if (!pull) return;
    Object.assign(pull, toLocal(e));
    if (Math.hypot(pull.x - pull.from.x, pull.y - pull.from.y) > 230) pull = null;
  });
  const release = () => { pull = null; };
  grip.addEventListener('pointerup', release);
  grip.addEventListener('pointercancel', release);
  addEventListener('pointermove', e => lookAt(e.clientX, e.clientY));

  requestAnimationFrame(tick);

  return {
    lookAt,
    become(name, words) {
      shape = name;
      say.textContent = words || '';
    },
  };
})();
