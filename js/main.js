import { Cube, Track, THREE, FRAMES, parse, invert } from './cube.js';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sections = [...document.querySelectorAll('section')];
const nav = document.querySelector('nav');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

await document.fonts.load('800 100px Rubik').catch(() => {});

let cube;
try { cube = new Cube(document.getElementById('cube')); } catch { /* no WebGL: the page still reads fine */ }

// Face shown at each stop: Ciena, Portage, FAIR, Compiler, Watopoly, offline.
const STOPS = [null, 0, 5, 4, 1, 3, 2, null];
const SCRAMBLE = parse("R U F' L2 D B' R2 U'");
// Turning only the two layers behind a face leaves its picture whole.
// Four rounds of this bring the cube back to where it began.
const round = (f) => { const a = f >> 1, s = f % 2 ? -1 : 1; return [[a, 0, 1], [a, -s, -1]]; };
// Slice half turns across the picture: they break it up, then bring it back.
const weave = (a) => [[(a + 1) % 3, 0, 2], [(a + 2) % 3, 0, 2], [(a + 1) % 3, 0, -2], [(a + 2) % 3, 0, -2]];

// How the whole cube is held at each stop.
const hold = (f, yaw, pitch, roll = 0) => {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll));
  if (f === null) return q;
  const [n, u, v] = FRAMES[f];
  return q.multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(u, v, n)).invert());
};

if (cube) {
  const HOLD = [hold(null, -0.7, 0.5, 0.1), hold(0, -0.5, 0.3), hold(5, -0.42, 0.28), hold(4, -0.5, 0.26), hold(1, -0.44, 0.34), hold(3, -0.5, 0.34), hold(2, -0.46, 0.3), hold(null, -0.72, 0.56)];

  // ----- The timeline: every pixel of the page belongs to a turn -----
  // "read" stretches turn the layers behind the picture; "travel" stretches bring in the next one.
  const line = [];
  let at = new Track(cube.solved, SCRAMBLE).end;
  const add = (stop, kind, moves) => { const track = new Track(at, moves); line.push({ stop, kind, track }); at = track.end; };
  add(0, 'travel', [...invert(SCRAMBLE), ...round(STOPS[1])]);
  for (let i = 1; i < 7; i++) {
    const f = STOPS[i], next = STOPS[i + 1];
    add(i, 'read', [...round(f), ...round(f)]);
    add(i, 'travel', [...round(f), ...weave(f >> 1), ...(next === null ? [] : round(next))]);
  }

  const measure = () => {
    // The canvas height ignores the phone's address bar, so the cube holds still when it slides away
    const vh = document.getElementById('cube').clientHeight;
    const probe = document.body.appendChild(Object.assign(document.createElement('div'), { style: 'position:absolute;top:0;height:100lvh;visibility:hidden' }));
    const lvh = probe.offsetHeight; probe.remove();
    cube.resize(innerWidth, vh);
    let y = 0;
    sections.slice(0, 7).forEach((s, i) => {
      // The picture is whole from just before a section lines up until it starts to leave
      const box = lvh; // a full screen with the address bar hidden: fixed, so the cube never jumps when the bar moves
      const leave = s.offsetTop + s.offsetHeight - box + 0.13 * vh, arrive = sections[i + 1].offsetTop - (i === 6 ? 0 : 0.13 * vh);
      line.filter((l) => l.stop === i).forEach((l) => {
        l.from = y;
        y = l.to = l.kind === 'read' ? leave : arrive;
      });
    });
  };
  const screen = () => document.documentElement.style.setProperty('--screen', innerHeight + 'px');
  addEventListener('resize', screen); visualViewport?.addEventListener('resize', screen); screen();
  addEventListener('resize', measure); measure();

  // ----- The 5.56 second solve -----
  const raceMix = parse("R U' F2 L D' B R2 U F' L2 D R' B2 U L' F");
  const clock = document.getElementById('clock'), button = document.getElementById('race');
  // Every turn of the two back layers in the piano section, from solved round to solved again.
  const loop = new Track(cube.solved, [0, 1, 2, 3].flatMap(() => round(STOPS[6])));
  const mixed = new Track(cube.solved, [...raceMix, ...invert(raceMix)]);
  let run = null, extra = 0, rest = null; // rest: scroll position where a finished solve is on show
  button.addEventListener('click', () => { const spot = line.find((l) => l.stop === 6);
    // Bring the section fully into view first if it is still sliding past
    if (scrollY < spot.from || scrollY >= spot.to) scrollTo({ top: sections[6].offsetTop + (sections[6].offsetHeight - innerHeight) / 2, behavior: still ? 'auto' : 'smooth' });
    run = { from: null }; rest = null; button.disabled = true; button.textContent = 'Scrambling'; clock.textContent = '0.00'; });
  const stopRace = () => { run = null; rest = scrollY; button.disabled = false; button.textContent = 'Watch it again'; clock.textContent = '5.56'; };

  // ----- Drag to turn (mouse only, so touch still scrolls) -----
  const drag = { x: 0, y: 0, on: false };
  addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button || e.target.closest('a,button,p')) return;
    drag.on = true; document.body.style.userSelect = 'none'; document.body.style.cursor = 'grabbing';
  });
  addEventListener('pointermove', (e) => { if (drag.on) { drag.x += e.movementX * 0.008; drag.y += e.movementY * 0.008; } });
  const drop = () => { drag.on = false; document.body.style.userSelect = document.body.style.cursor = ''; };
  addEventListener('pointerup', drop); addEventListener('blur', drop);

  let y = scrollY, last = performance.now(), opening = still || y > 100 ? 1 : 0;
  const q = new THREE.Quaternion(), spin = new THREE.Quaternion(), e = new THREE.Euler();
  const DRIFT = 0.15; // how far the cube swings while you read

  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    // Follow the scroll closely, rounding off the steps of a mouse wheel
    y = still ? scrollY : y + (scrollY - y) * (1 - Math.exp(-dt * 11));
    if (Math.abs(scrollY - y) < 0.2) y = scrollY;

    const seg = line.find((l) => y < l.to) ?? line.at(-1);
    let t = clamp((y - seg.from) / (seg.to - seg.from));
    if (still) t = Math.round(t);
    const i = seg.stop, reading = seg.kind === 'read';

    let track = seg.track, f = track.at(t);
    const there = i === 6 && reading;
    if (run && there && Math.abs(scrollY - y) < 2) run.from ??= now; // wait for the page to settle
    if (run && run.from !== null && !there) { stopRace(); rest = null; }
    if (rest !== null && Math.abs(scrollY - rest) > 3) rest = null;
    if (i === 6 && (reading || f < 2)) {
      // Close up to fully solved for the timed solve, and stay solved until the next scroll
      const place = f + (reading ? 2 : 6), full = place < 4 ? 0 : 8;
      const goal = (run && there) || rest !== null ? full - place : 0;
      extra += (goal - extra) * (1 - Math.exp(-dt * 12));
      if (Math.abs(goal - extra) < 0.004) extra = goal;
      track = loop; f = clamp(place + extra, 0, 8);
    } else extra = 0;
    if (run && run.from !== null) {
      const s = (now - run.from) / 1000 - 0.6;
      if (s > 0) {
        const n = raceMix.length, go = s - 1.1;
        track = mixed;
        if (go < 0) f = s / 1.1 * n;
        else {
          button.textContent = 'Solving';
          f = n + Math.min(1, go / 5.56) * n;
          clock.textContent = Math.min(5.56, go).toFixed(2);
          if (go >= 5.56) stopRace();
        }
      }
    }
    opening = Math.min(1, opening + dt / 1.5);
    cube.show(track, f, (1 - opening) ** 3);

    // Hold, drift, idle sway, drag
    const k = reading ? 0 : t * 0.6 + t * t * (3 - 2 * t) * 0.4;
    q.slerpQuaternions(HOLD[i], HOLD[i + 1], k);
    const drift = reading ? DRIFT * (2 * t - 1) : i === 0 ? -DRIFT * t : DRIFT * (1 - t) - (i < 6 ? DRIFT * t : 0);
    if (!drag.on) { const d = Math.exp(-dt * 3.2); drag.x *= d; drag.y *= d; }
    const s = still ? 0 : 1, o = (1 - opening) ** 2;
    spin.setFromEuler(e.set(drag.y + s * Math.sin(now / 1900) * 0.015, drag.x + drift + s * Math.sin(now / 2600) * 0.025 - o * 2.4, 0));
    cube.group.quaternion.copy(spin).multiply(q);

    cube.render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// Nav takes the colour of whatever section is behind it.
const paint = () => {
  const s = sections.findLast((x) => x.offsetTop <= scrollY + 34) ?? sections[0];
  nav.style.setProperty('--nav', s.dataset.ink === 'light' ? '#fff' : '#000');
};
addEventListener('scroll', paint, { passive: true }); paint();
