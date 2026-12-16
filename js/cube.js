import * as THREE from './vendor/three.module.min.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { COLOURS, draw } from './faces.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// Outward normal, reading direction and up direction of each face.
export const FRAMES = [
  [V(1, 0, 0), V(0, 0, -1), V(0, 1, 0)],
  [V(-1, 0, 0), V(0, 0, 1), V(0, 1, 0)],
  [V(0, 1, 0), V(1, 0, 0), V(0, 0, -1)],
  [V(0, -1, 0), V(1, 0, 0), V(0, 0, 1)],
  [V(0, 0, 1), V(1, 0, 0), V(0, 1, 0)],
  [V(0, 0, -1), V(-1, 0, 0), V(0, 1, 0)],
];

// Moves are [axis, layer, quarter turns].
const LETTERS = { R: [0, 1, -1], L: [0, -1, 1], U: [1, 1, -1], D: [1, -1, 1], F: [2, 1, -1], B: [2, -1, 1] };
export const parse = (s) => s.split(' ').map((m) => {
  const [a, l, q] = LETTERS[m[0]];
  return [a, l, q * (m[1] === '2' ? 2 : m[1] === "'" ? -1 : 1)];
});
export const invert = (ms) => ms.slice().reverse().map(([a, l, q]) => [a, l, -q]);

const AXES = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)];
const tmpQ = new THREE.Quaternion();
// Mostly steady, with a slight softening, so a turn never stalls at either end.
const ease = (t) => t * 0.75 + t * t * (3 - 2 * t) * 0.25;

// A run of moves that can be shown at any point, forwards or backwards.
export class Track {
  constructor(start, moves) {
    this.moves = moves;
    this.states = [start];
    for (const [a, l, q] of moves) {
      const r = new THREE.Quaternion().setFromAxisAngle(AXES[a], q * Math.PI / 2);
      this.states.push(this.states.at(-1).map((c) => {
        if (Math.round(c.p.getComponent(a)) !== l) return c;
        return { p: c.p.clone().applyQuaternion(r).round(), q: r.clone().multiply(c.q).normalize() };
      }));
    }
  }
  get end() { return this.states.at(-1); }
  // Position in moves after fraction t of the run. Half turns get twice the room of quarter turns.
  at(t) {
    this.cost ??= this.moves.map((m) => Math.abs(m[2]) === 2 ? 1.6 : 1);
    let left = t * this.cost.reduce((a, b) => a + b, 0);
    for (let i = 0; i < this.cost.length; i++) { if (left < this.cost[i]) return i + left / this.cost[i]; left -= this.cost[i]; }
    return this.cost.length;
  }
}

export class Cube {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    r.toneMapping = THREE.NoToneMapping;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture;
    this.scene.environmentIntensity = 0.34;
    const key = new THREE.DirectionalLight('#ffffff', 1.15);
    key.position.set(-3, 5, 8);
    this.scene.add(key);
    this.group = new THREE.Group();
    this.group.scale.setScalar(0.8); // cube size
    this.scene.add(this.group);
    this.build();
  }

  build() {
    const body = new RoundedBoxGeometry(0.985, 0.985, 0.985, 5, 0.1);
    const plastic = new THREE.MeshPhysicalMaterial({ color: '#020202', roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.25 });
    const s = 0.435, k = 0.11, shape = new THREE.Shape();
    shape.moveTo(-s + k, -s); shape.lineTo(s - k, -s); shape.quadraticCurveTo(s, -s, s, -s + k);
    shape.lineTo(s, s - k); shape.quadraticCurveTo(s, s, s - k, s); shape.lineTo(-s + k, s);
    shape.quadraticCurveTo(-s, s, -s, s - k); shape.lineTo(-s, -s + k); shape.quadraticCurveTo(-s, -s, -s + k, -s);
    const plate = new THREE.ExtrudeGeometry(shape, { depth: 0.014, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 6 });

    const gloss = { roughness: 0.6, specularIntensity: 0.3, clearcoat: 0.3, clearcoatRoughness: 0.08 };
    const aniso = this.renderer.capabilities.getMaxAnisotropy();
    const top = draw().map((c) => {
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
      return new THREE.MeshPhysicalMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.42, ...gloss });
    });
    const edge = COLOURS.map((c) => new THREE.MeshPhysicalMaterial({ color: c, emissive: c, emissiveIntensity: 0.42, ...gloss }));

    this.cubies = []; this.solved = [];
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      const home = V(x, y, z);
      const g = new THREE.Group();
      g.add(new THREE.Mesh(body, plastic));
      FRAMES.forEach(([n, u, v], f) => {
        if (home.dot(n) !== 1) return;
        const geo = plate.clone(), pos = geo.attributes.position, uv = geo.attributes.uv;
        const cu = home.dot(u) + 1.5, cv = home.dot(v) + 1.5;
        for (let i = 0; i < pos.count; i++) uv.setXY(i, (cu + pos.getX(i)) / 3, (cv + pos.getY(i)) / 3);
        const m = new THREE.Mesh(geo, [top[f], edge[f]]);
        m.matrixAutoUpdate = false;
        m.matrix.makeBasis(u, v, n).setPosition(n.clone().multiplyScalar(0.486));
        g.add(m);
      });
      this.group.add(g); this.cubies.push(g);
      this.solved.push({ p: home.clone(), q: new THREE.Quaternion() });
    }
    this.fly = this.cubies.map(() => V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(9 + Math.random() * 8));
  }

  // Show a track at position f (in moves). `apart` scatters the pieces for the opening.
  show(track, f, apart = 0) {
    const i = Math.min(track.moves.length, Math.max(0, Math.floor(f)));
    const m = track.moves[i], state = track.states[i];
    if (m) tmpQ.setFromAxisAngle(AXES[m[0]], m[2] * Math.PI / 2 * ease(Math.min(1, Math.max(0, f - i))));
    this.cubies.forEach((g, n) => {
      const c = state[n];
      g.position.copy(c.p); g.quaternion.copy(c.q);
      if (m && Math.round(c.p.getComponent(m[0])) === m[1]) { g.position.applyQuaternion(tmpQ); g.quaternion.premultiply(tmpQ); }
      if (apart) g.position.addScaledVector(this.fly[n], apart);
    });
  }

  resize(w, h) {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // The cube never leaves the centre. This distance leaves room for the words around it,
    // and depends only on the window, never on the scroll.
    const short = Math.min(1, Math.max(0, (760 - h) / 140));
    this.camera.position.z = w / h <= 1.5 ? Math.max(24 + 4 * short, 10.2 / (w / h)) : 15;
    this.camera.updateProjectionMatrix();
  }
  render() { this.renderer.render(this.scene, this.camera); }
}
export { THREE };
