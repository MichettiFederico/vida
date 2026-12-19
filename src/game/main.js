import { builder } from './architecture.js';
import { landscape } from './landscape.js';
import { human, sedan } from './actors.js';
import { walk, drive, carFits } from './motion.js';
import * as THREE from 'three';
import { soundscape } from './sound.js';
import { moveTo } from '../core/town.js';
import { actions, lifeAction } from '../core/life.js';
import { wealthActions, wealthAction } from '../core/wealth.js';
import { PEOPLE, visit, relationship, goals } from '../core/relationships.js';
import { buildings, canMove, findNearby } from './world-data.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const audio = soundscape();
const STORAGE = 'vida-web-v1';
const init = () => ({
  day: 1,
  hour: 17,
  cash: 1750,
  energy: 100,
  morale: 70,
  skill: 0,
  vehicleWear: 0,
  hunger: 20,
  health: 100,
  savings: 0,
  homeOwned: false,
  job: 'Depósito',
  inventory: 0,
  business: false,
  stock: 0,
  vehicleOwned: false,
  location: 'home',
  relationships: {},
  log: [],
});
let state = init();
try {
  const old = JSON.parse(localStorage.getItem(STORAGE) || '{}');
  if (old && typeof old === 'object') state = { ...state, ...old };
} catch {}
const residents = [
  { ...PEOPLE[0], x: -3, z: 3, shirt: 0x9b6272 },
  { ...PEOPLE[1], x: 2, z: -13, shirt: 0x5c7881 },
  { ...PEOPLE[2], x: 26, z: 25, shirt: 0xc3a36b },
];
residents.forEach((p) => (p.kind = 'person'));
let active = null,
  near = null,
  started = false,
  paused = true,
  elapsed = 0,
  noticeTimer = 0;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xe8c9a1);
scene.fog = new THREE.FogExp2(0xd7c5a4, 0.019);
const canvas = $('game');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
    alpha: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
} catch (e) {
  $('startupError').textContent =
    'No se pudo iniciar WebGL. Habilitá la aceleración por hardware del navegador: ' +
    e.message;
  throw e;
}
const camera = new THREE.PerspectiveCamera(60, 1, 0.11, 116);
camera.rotation.order = 'YXZ';
const skyLight = new THREE.HemisphereLight(0xc2e5ff, 0x6d654b, 2.1);
scene.add(skyLight);
const sun = new THREE.DirectionalLight(0xffd4a0, 3.1);
sun.position.set(65, 24, -85);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -105;
sun.shadow.camera.right = 105;
sun.shadow.camera.top = 105;
sun.shadow.camera.bottom = -105;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 240;
sun.shadow.normalBias = 0.055;
sun.shadow.bias = -0.00035;
scene.add(sun);
const ambient = new THREE.AmbientLight(0xffd5a4, 0.25);
scene.add(ambient);
const mat = (color, roughness = 1, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });
const ground = mat(0x607b51),
  road = mat(0x9b9380),
  wood = mat(0x6d5140),
  windowMat = new THREE.MeshStandardMaterial({
    color: 0xffd99d,
    emissive: 0xc38c3d,
    emissiveIntensity: 0.4,
    roughness: 0.24,
    metalness: 0.15,
  });
function box(parent, w, h, d, material, x, y, z, shadow = true) {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
function plane(w, h, material, x, z, y = 0.01) {
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  o.rotation.x = -Math.PI / 2;
  o.position.set(x, y, z);
  o.receiveShadow = true;
  scene.add(o);
  return o;
}
function texture(base, kind, repeat) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  let seed = 17;
  const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 18000; i++) {
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(255,245,210,.09)' : 'rgba(20,15,8,.12)';
    ctx.fillRect(rand() * 256, rand() * 256, 1 + rand() * 4, 1 + rand() * 3);
  }
  if (kind === 'tile' || kind === 'brick') {
    for (let y = 0; y < 256; y += 16) {
      ctx.fillStyle = 'rgba(40,25,15,.35)';
      ctx.fillRect(0, y, 256, 2);
      for (let x = y % 32 ? 12 : 0; x < 256; x += 24) ctx.fillRect(x, y, 2, 16);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}
ground.map = texture('#718354', 'grass', 65);
ground.color.set(0xffffff);
road.map = texture('#bfa284', 'dirt', 1);
road.color.set(0xffffff);
const roadX = (z) => 2.22 * Math.sin(z * 0.17) + 0.85 * Math.sin(z * 0.31);
plane(320, 320, ground, 0, 0, 0);
const vertices = [],
  uv = [],
  indices = [];
for (let i = 0; i <= 300; i++) {
  const z = i - 150,
    x = roadX(z);
  vertices.push(
    x - 2.36 + 0.1 * Math.sin(i * 2),
    0.025,
    z,
    x + 2.36 + 0.12 * Math.sin(i * 3),
    0.025,
    z,
  );
  uv.push(0, i / 5, 1, i / 5);
  if (i < 300) {
    const k = i * 2;
    indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
  }
}
const roadGeo = new THREE.BufferGeometry();
roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
roadGeo.setIndex(indices);
roadGeo.computeVertexNormals();
const lane = new THREE.Mesh(roadGeo, road);
lane.receiveShadow = true;
scene.add(lane);
const crossing = road.clone();
crossing.map = road.map.clone();
crossing.map.repeat.set(46, 0.65);
plane(300, 3.4, crossing, 0, 6, 0.026);
const tileTex = texture('#89634f', 'tile', 5),
  brickTex = texture('#ad9072', 'brick', 3);
const smoke = [];
const obstacles = [];
function registerObstacle(x, z, w, d, pad = 0.45) {
  obstacles.push({ x, z, w: w + pad * 2, d: d + pad * 2 });
}
const doors = [],
  flowers = [],
  treeSpots = [];
const rng = (() => {
  let s = 18321;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
})();
const stone = mat(0x857d70);
const cottages = Array.from({ length: 14 }, (_, i) => ({
  x: (i % 2 ? 1 : -1) * (11 + rng() * 5),
  z: -41 - 14 * Math.floor(i / 2) + rng() * 3,
  color: [0xc7b49c, 0xb79980, 0xdbc4a1][i % 3],
}));
const lots = [...buildings, ...cottages, { x: -15, z: 34, color: 0xd1bd9e }];
lots.forEach(
  builder({
    scene,
    mat,
    box,
    wood,
    stone,
    windowMat,
    registerObstacle,
    obstacles,
    doors,
    flowers,
    smoke,
    tileTex,
    brickTex,
    rng,
  }),
);
function tree(x, z, s) {
  treeSpots.push([x, z, s]);
  registerObstacle(x, z, 0.49 * s, 0.49 * s, 0);
}
for (let i = 0; i < 165; i++) {
  const x = (rng() - 0.5) * 290,
    z = (rng() - 0.5) * 290;
  if (
    Math.abs(x - roadX(z)) > 8 &&
    Math.abs(z - 6) > 5 &&
    !lots.some((p) => Math.hypot(p.x - x, p.z - z) < 9)
  )
    tree(x, z, 0.8 + rng() * 1.28);
}
for (const [x, z, s] of [
  [-7, 9, 1.65],
  [8, 8, 1.3],
  [-8, -13, 1.4],
  [7, -12, 1.65],
  [-6, -35, 1.22],
  [4, -38, 1.5],
  [-16, 3, 1.7],
  [15, 1, 1.6],
])
  tree(x, z, s);
for (let i = 0; i < 180; i++) {
  const z = rng() * 149 - 135,
    x = roadX(z) + (rng() > 0.5 ? 1 : -1) * (3.4 + rng() * 1.23);
  if (
    Math.abs(z - 6) > 4.5 &&
    Math.abs(z - 2) > 2 &&
    !lots.some((p) => Math.abs(x - p.x) < 6 && Math.abs(z - p.z) < 5)
  )
    flowers.push([x, z, 0.2 + rng() * 0.75]);
}
function bench(x, z) {
  registerObstacle(x, z, 2.8, 0.65, 0);
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  scene.add(g);
  box(g, 2.8, 0.16, 0.65, wood, 0, 0.83, 0);
  box(g, 2.8, 0.75, 0.13, wood, 0, 1.28, -0.3);
  for (const a of [-1, 1]) box(g, 0.13, 0.85, 0.5, stone, a * 1.08, 0.44, 0);
}
const park = buildings.find((p) => p.id === 'park');
plane(18, 17, mat(0x7e9968), park.x, park.z, 0.039);
for (let i = 0; i < 14; i++) {
  let a = i * 2.4,
    r = 4 + (i % 3) * 1.1;
  tree(park.x + Math.cos(a) * r, park.z + Math.sin(a) * r, 0.65);
}
bench(park.x - 2, park.z + 2);
bench(park.x + 3, park.z - 1);
const fountain = new THREE.Group();
fountain.position.set(park.x, 0, park.z);
scene.add(fountain);
const basin = new THREE.Mesh(
  new THREE.CylinderGeometry(1.6, 1.8, 0.45, 16),
  stone,
);
basin.position.y = 0.3;
basin.receiveShadow = true;
fountain.add(basin);
const water = new THREE.Mesh(
  new THREE.CylinderGeometry(1.39, 1.39, 0.035, 24),
  new THREE.MeshStandardMaterial({
    color: 0x6ea7b7,
    metalness: 0.35,
    roughness: 0.13,
  }),
);
water.position.y = 0.55;
fountain.add(water);
const fountainPost = new THREE.Mesh(
  new THREE.CylinderGeometry(0.19, 0.3, 1.25, 12),
  stone,
);
fountainPost.position.y = 1;
fountain.add(fountainPost);
registerObstacle(park.x, park.z, 3, 3, 0);
for (const side of [-1, 1]) {
  for (let j = 0; j < 14; j++) {
    const x = side * (5.75 + j * 0.49);
    box(scene, 0.11, 0.9, 0.12, wood, x, 0.45, -10);
    if (j < 13)
      for (const y of [0.35, 0.69])
        box(scene, 0.5, 0.096, 0.085, wood, x + side * 0.245, y, -10);
  }
  registerObstacle(side * 8.94, -10, 6.53, 0.14, 0);
}
const weather = landscape(scene, rng, treeSpots, flowers, smoke);
// Batch rigid architecture before adding moving actors and vehicles.
scene.updateMatrixWorld(true);
const groups = new Map();
scene.traverse((o) => {
  if (
    !o.isMesh ||
    o.geometry.type !== 'BoxGeometry' ||
    doors.some((d) => d.door === o || d.door === o.parent)
  )
    return;
  const mat = o.material;
  const key =
    mat.map || mat.emissive?.getHex() || !mat.isMeshStandardMaterial
      ? mat.uuid
      : mat.roughness + '-' + mat.metalness;
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(o);
});
const unit = new THREE.BoxGeometry();
for (const list of groups.values()) {
  if (list.length < 2) continue;
  const base = list[0].material.clone();
  base.color.set(0xffffff);
  const mesh = new THREE.InstancedMesh(unit, base, list.length);
  list.forEach((o, i) => {
    const { width, height, depth } = o.geometry.parameters;
    mesh.setColorAt(i, o.material.color);
    mesh.setMatrixAt(
      i,
      o.matrixWorld.clone().scale(new THREE.Vector3(width, height, depth)),
    );
    o.removeFromParent();
    o.geometry.dispose();
  });
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
}
const peopleMeshes = residents.map((r, i) => human(scene, r, i));
const first = { x: roadX(15), z: 15, yaw: 0, pitch: 0, height: 1.73 };
const player = { ...first };
let waypoint = null;
const parked = { x: -3.9, z: 6, yaw: -Math.PI / 2, speed: 0 };
const car = { ...parked },
  model = sedan(scene);
const carBlock = {};
function syncCar() {
  model.position.set(car.x, 0, car.z);
  model.rotation.y = car.yaw;
  const c = Math.abs(Math.cos(car.yaw)),
    s = Math.abs(Math.sin(car.yaw));
  Object.assign(carBlock, {
    x: car.x,
    z: car.z,
    w: 1.9 * c + 4.25 * s,
    d: 1.9 * s + 4.25 * c,
  });
}
const walking = [...obstacles, carBlock];
let driving = false;
function restore() {
  Object.assign(player, first);
  Object.assign(car, parked);
  const p = state.position,
    v = state.car;
  if (v && [v.x, v.z, v.yaw].every(Number.isFinite) && carFits(v, obstacles))
    Object.assign(car, { x: v.x, z: v.z, yaw: v.yaw });
  syncCar();
  if (
    p &&
    canMove(
      p.x,
      p.z,
      walking.filter((o) => !doors.some((d) => o === d.blocker)),
    ) &&
    Number.isFinite(p.yaw)
  )
    Object.assign(player, { x: p.x, z: p.z, yaw: p.yaw });
  driving = !!state.driving && !!v && v.x === car.x && v.z === car.z;
  if (driving) Object.assign(player, { x: car.x, z: car.z, yaw: car.yaw });
}
restore();
const keys = new Set(),
  blocked = new Set([
    'w',
    'a',
    's',
    'd',
    'arrowup',
    'arrowdown',
    'arrowleft',
    'arrowright',
    'shift',
    'e',
    'tab',
    'f',
    'h',
    'm',
    'escape',
  ]);
let mouseDown = false;
function vehicle() {
  if (!driving) {
    if (Math.hypot(car.x - player.x, car.z - player.z) > 3.5)
      return notify('Acercate al auto azul del cruce');
    if (!state.vehicleOwned && state.rental !== state.day) {
      if (
        state.cash < 25 ||
        !confirm('¿Alquilar el auto por $25 hasta mañana?')
      )
        return;
      state.cash -= 25;
      state.rental = state.day;
    }
    driving = true;
    Object.assign(player, { x: car.x, z: car.z, yaw: car.yaw, pitch: 0 });
    notify('W y S acelerar o retroceder · A y D doblar · F bajar');
  } else {
    for (const side of [1, -1, 1.7, -1.7]) {
      const x = car.x + Math.cos(car.yaw) * side * 2.1,
        z = car.z - Math.sin(car.yaw) * side * 2.1;
      if (canMove(x, z, walking)) {
        Object.assign(player, { x, z });
        driving = false;
        car.speed = 0;
        break;
      }
    }
    if (driving) return notify('Buscá espacio para bajar');
  }
  stateSave();
}
function updatePosition(dt) {
  const axis = (a, b) => Number(keys.has(a)) - Number(keys.has(b));
  const side = axis('d', 'a'),
    forward = axis('w', 's');
  if (driving) {
    for (let n = 0; n < 4; n++) drive(car, side, forward, dt / 4, obstacles);
    syncCar();
    Object.assign(player, { x: car.x, z: car.z, yaw: car.yaw, pitch: 0 });
    state.vehicleWear = clamp(
      state.vehicleWear + Math.abs(car.speed) * dt * 0.015,
      0,
      100,
    );
    return;
  }
  rotateView(
    axis('arrowright', 'arrowleft') * dt * 680,
    axis('arrowdown', 'arrowup') * dt * 520,
  );
  if (!side && !forward) return;
  const speed = keys.has('shift') && state.energy > 8 ? 7.6 : 4.2;
  for (let n = 0; n < 4; n++)
    walk(player, side, forward, (speed * dt) / 4, walking);
  if (speed > 7) state.energy = clamp(state.energy - dt * 0.65, 0, 100);
}
function updateDoors() {
  for (const d of doors) {
    const open =
      Math.abs(player.x - d.x) < 1.95 && Math.abs(player.z - d.z) < 2.4;
    d.door.position.x = open ? 1.6 : 0;
    d.blocker.x = open ? d.x + 1.6 : d.x;
  }
}
function rotateView(dx, dy) {
  player.yaw -= dx * 0.0025;
  player.pitch = clamp(player.pitch - dy * 0.0023, -1.35, 1.35);
}
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (!started || !blocked.has(k)) return;
  if (
    e.target.matches('input,textarea,select') &&
    k !== 'escape' &&
    k !== 'tab'
  )
    return;
  e.preventDefault();
  if (k === 'escape') {
    closePanel();
    return;
  }
  if (k === 'tab' && !e.repeat) {
    togglePanel();
    return;
  }
  if (!$('panel').hidden) return;
  if (k === 'm' && !e.repeat) {
    showPanel({ kind: 'map' });
    return;
  }
  if (k === 'f' && !e.repeat) {
    vehicle();
    return;
  }
  if (k === 'h' && !e.repeat) {
    $('hud').hidden = !$('hud').hidden;
    return;
  }
  if (k === 'e' && !e.repeat) {
    if (near) interact(near);
    return;
  }
  keys.add(k);
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => {
  keys.clear();
  audio.silence();
});
canvas.addEventListener('click', () => {
  if (started && $('panel').hidden)
    canvas
      .requestPointerLock?.()
      ?.catch(() => notify('Usá las flechas para mirar'));
});
document.addEventListener('pointerlockchange', () => {
  mouseDown = document.pointerLockElement === canvas;
});
document.addEventListener('mousemove', (e) => {
  if (
    mouseDown &&
    !paused &&
    !driving &&
    $('panel').hidden &&
    Math.abs(e.movementX) < 250 &&
    Math.abs(e.movementY) < 250
  )
    rotateView(e.movementX, e.movementY);
});
window.addEventListener('resize', resize);
function resize() {
  const w = innerWidth,
    h = innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}
resize();
const m = $('minimap').getContext('2d');
function drawMap() {
  const w = m.canvas.width,
    h = m.canvas.height;
  m.clearRect(0, 0, w, h);
  m.fillStyle = '#263e35';
  m.fillRect(0, 0, w, h);
  const scale = 1.42,
    center = { x: w / 2 - player.x * scale, y: h / 2 - player.z * scale };
  if (waypoint) {
    const dx = waypoint.x - player.x,
      dz = waypoint.z - player.z;
    const angle = Math.atan2(dx, -dz) + player.yaw;
    const arrow = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][
      (Math.round((angle * 4) / Math.PI) + 8) % 8
    ];
    $('guide').textContent =
      arrow +
      ' ' +
      (waypoint.name || 'Auto') +
      ' · ' +
      Math.round(Math.hypot(dx, dz)) +
      ' m';
  } else $('guide').textContent = '';

  m.fillStyle = '#9d9480';
  m.strokeStyle = '#9d9480';
  m.lineWidth = 6;
  m.beginPath();
  for (let z = -150; z <= 150; z++) {
    const x = center.x + roadX(z) * scale,
      y = center.y + z * scale;
    if (z === -150) m.moveTo(x, y);
    else m.lineTo(x, y);
  }
  m.stroke();
  m.fillRect(0, center.y + 6 * scale, w, 4);
  const dot = (x, z, color, r) => {
    m.fillStyle = color;
    m.beginPath();
    m.arc(center.x + x * scale, center.y + z * scale, r, 0, Math.PI * 2);
    m.fill();
  };
  dot(car.x, car.z, '#e8875b', 3);
  for (const p of buildings) dot(p.x, p.z, '#e6ca9b', 4);
  for (const p of residents) dot(p.x, p.z, '#98badd', 3);
  m.save();
  m.translate(center.x + player.x * scale, center.y + player.z * scale);
  m.rotate(-player.yaw);
  m.fillStyle = '#fff';
  m.beginPath();
  m.moveTo(0, -7);
  m.lineTo(-5, 5);
  m.lineTo(5, 5);
  m.closePath();
  m.fill();
  m.restore();
}
function stateSave() {
  state.position = { ...player };
  state.car = { ...car };
  state.driving = driving;
  try {
    localStorage.setItem(STORAGE, JSON.stringify(state));
  } catch {
    notify('No se pudo guardar en este navegador');
  }
  renderHud();
}
function money(n) {
  return '$ ' + Math.round(n).toLocaleString('es-AR');
}
function renderHud() {
  $('clock').textContent =
    'Día ' +
    state.day +
    ' · ' +
    String(Math.floor(state.hour)).padStart(2, '0') +
    ':' +
    String(state.minutes || 0).padStart(2, '0');
  $('money').textContent = money(state.cash);
  $('meters').replaceChildren();
  for (const [label, n] of [
    ['Energía', state.energy],
    ['Salud', state.health],
    ['Ánimo', state.morale],
    ['Saciedad', 100 - state.hunger],
  ]) {
    const span = document.createElement('span');
    span.className = 'pill';
    span.textContent = label + ' ' + Math.round(n) + '%';
    $('meters').append(span);
  }
}
function notify(message) {
  $('toast').textContent = message;
  $('toast').hidden = false;
  noticeTimer = 5;
}
function action(label, net, energy, morale, extra = {}) {
  if (state.energy + energy < 0) throw Error('Necesitás descansar');
  if (state.cash + net < 0) throw Error('Fondos insuficientes');
  state = {
    ...state,
    ...extra,
    day: state.day + 1,
    hour: 8,
    cash: state.cash + net,
    energy: clamp(state.energy + energy, 0, 100),
    morale: clamp(state.morale + morale, 0, 100),
    hunger: clamp(state.hunger + 12, 0, 100),
    log: [{ outcome: label, net }, ...state.log].slice(0, 15),
  };
  stateSave();
  notify(label + ' · ' + money(net));
}
const activities = {
  eat: ['Comprar pan ($25)'],
  rest: ['Descansar', -20, 40, 12],
  work: ['Trabajar', 210, -25, -5],
  training: ['Capacitarse', -50, -15, 8],
  socialize: ['Pasear', -35, -8, 24],
  repair: ['Reparar vehículo', -140, -5, 5],
};
function performPlace(p) {
  if (p.activity === 'eat') {
    state = lifeAction(state, 'eat');
    stateSave();
    notify('Pan recién horneado');
    return;
  }
  const a = activities[p.activity],
    net =
      a[1] -
      (state.homeOwned ? 25 : 65) +
      (p.activity === 'work'
        ? 30 * state.skill + (state.job === 'Administración' ? 60 : 0)
        : 0);
  action(a[0], net, a[2], a[3], {
    skill: Math.min(5, state.skill + (p.activity === 'training' ? 1 : 0)),
    vehicleWear: Math.max(
      0,
      state.vehicleWear - (p.activity === 'repair' ? 35 : 0),
    ),
  });
}
function button(label, fn) {
  const el = document.createElement('button');
  el.textContent = label;
  el.addEventListener('click', () => {
    try {
      fn();
      if (!$('panel').hidden) showPanel(active);
    } catch (e) {
      notify(e.message);
    }
  });
  $('panelActions').append(el);
}
function showPanel(subject) {
  keys.clear();
  audio.silence();
  $('prompt').hidden = true;
  active = subject || null;
  $('panel').hidden = false;
  $('panelActions').replaceChildren();
  if (document.pointerLockElement) document.exitPointerLock();
  if (subject?.kind === 'map') {
    $('panelTitle').textContent = 'Valdavia';
    $('panelInfo').textContent =
      'Elegí una referencia para orientarte mientras caminás.';
    for (const place of [...buildings, { ...car, name: 'Auto' }]) {
      const dest = place.name === 'Auto' ? car : place;
      button(
        place.name +
          ' · ' +
          Math.round(Math.hypot(place.x - player.x, place.z - player.z)) +
          ' m',
        () => {
          waypoint = dest;
          closePanel();
        },
      );
    }
    button('Quitar destino', () => {
      waypoint = null;
      closePanel();
    });
  } else if (subject?.kind === 'place') {
    $('panelTitle').textContent = subject.name;
    $('panelInfo').textContent = 'Realizá actividades en ' + subject.name + '.';
    button(activities[subject.activity][0], () => performPlace(subject));
  } else if (subject?.kind === 'person') {
    $('panelTitle').textContent = subject.name;
    $('panelInfo').textContent =
      subject.role + ' · Amistad ' + relationship(state, subject.id) + '/100';
    button('Pasar el día juntos ($125)', () => {
      state = visit(state, subject.id);
      stateSave();
      notify('Compartiste tiempo con ' + subject.name);
    });
  } else {
    $('panelTitle').textContent = 'Mi vida';
    $('panelInfo').textContent =
      'Oficio: ' +
      state.job +
      ' · Formación ' +
      state.skill +
      '/5 · Ahorros ' +
      money(state.savings) +
      ' · ' +
      (state.homeOwned ? 'Vivienda propia' : 'Alquiler');
    for (const a of actions)
      button(a.label, () => {
        state = lifeAction(state, a.id);
        stateSave();
        notify(a.label);
      });
    for (const a of wealthActions)
      button(a.label, () => {
        state = wealthAction(state, a.id);
        stateSave();
        notify(a.label);
      });
    button(state.mute ? 'Activar sonido' : 'Silenciar', () => {
      state.mute = !state.mute;
      if (state.mute) audio.silence();
      else audio.start();
      stateSave();
    });
    button('Guardar partida', () => {
      stateSave();
    });
    const select = document.createElement('select');
    select.setAttribute('aria-label', 'Calidad gráfica');
    for (const name of Object.keys(levels))
      select.add(
        new Option(
          'Calidad ' + name,
          name,
          false,
          name === (state.quality || 'Media'),
        ),
      );
    select.onchange = () => {
      state.quality = select.value;
      quality(state.quality);
      stateSave();
    };
    $('panelActions').append(select);
    $('panelInfo').textContent +=
      ' · Provisiones ' +
      state.inventory +
      ' · Desgaste ' +
      Math.round(state.vehicleWear) +
      '%';
    const g = goals(state);
    const summary = document.createElement('p');
    summary.className = 'muted';
    summary.textContent =
      'Objetivos: ' +
      g.map((o) => (o.done ? '✓ ' : '○ ') + o.label).join(' · ');
    $('panelActions').append(summary);
  }
  $('history').replaceChildren();
  for (const h of state.log.slice(0, 6)) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = h.outcome + ' · ' + money(h.net);
    $('history').append(p);
  }
}
function closePanel() {
  $('panel').hidden = true;
  active = null;
}
function togglePanel() {
  if ($('panel').hidden) showPanel(null);
  else closePanel();
}
function interact(target) {
  if (target.kind === 'place') {
    state = moveTo(state, target.id);
    stateSave();
  }
  showPanel(target);
}
$('menuBtn').onclick = togglePanel;
$('closePanel').onclick = closePanel;
$('reset').onclick = () => {
  if (!window.confirm('¿Reiniciar todos los avances de VIDA?')) return;
  state = init();
  waypoint = null;
  minutes = 0;
  audio.start();
  restore();
  quality();
  stateSave();
  closePanel();
  notify('Partida reiniciada');
};
$('start').onclick = () => {
  $('overlay').hidden = true;
  started = true;
  paused = false;
  if (!state.mute) audio.start();
  $('hud').hidden = false;
  canvas.focus();
};
let minutes = state.minutes || 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    audio.silence();
    keys.clear();
    if (started) stateSave();
  }
});
const clock = new THREE.Clock();
let lastStats = -1,
  lastSave = 0;
const dayFog = new THREE.Color(0xe2c9ae),
  nightFog = new THREE.Color(0x172038);
const cabinLight = new THREE.PointLight(0xffc079, 14, 7);
scene.add(cabinLight);
const levels = {
  Baja: [0.58, 0],
  Media: [0.9, 1024],
  Alta: [1.25, 2048],
  Ultra: [1.6, 4096],
};
function quality(name) {
  const [scale, size] = levels[name] || levels.Media;
  renderer.setPixelRatio(Math.min(devicePixelRatio, scale));
  renderer.shadowMap.enabled = !!size;
  sun.shadow.mapSize.set(size || 512, size || 512);
  sun.shadow.map?.dispose();
  sun.shadow.map = null;
  sun.shadow.needsUpdate = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  resize();
}
quality(state.quality);
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.12, clock.getDelta());
  if (document.hidden || !started || paused || !$('panel').hidden) {
    if (noticeTimer > 0 && (noticeTimer -= dt) <= 0) $('toast').hidden = true;
    return;
  }
  elapsed += dt;
  minutes += dt * 0.5;
  if (minutes >= 60) {
    minutes -= 60;
    state.hour++;
    if (state.hour >= 24) {
      state.hour = 0;
      state.day++;
      state.cash -= state.homeOwned ? 25 : 65;
    }
    state.hunger = clamp(state.hunger + 3, 0, 100);
  }
  if (Math.floor(minutes) !== state.minutes) {
    state.minutes = Math.floor(minutes);
    renderHud();
  }
  updateDoors();
  updatePosition(dt);
  const bob =
    !driving && ['w', 'a', 's', 'd'].some((k) => keys.has(k))
      ? Math.sin(elapsed * 11) * 0.028
      : 0;
  camera.position.set(player.x, player.height + bob, player.z);
  camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
  if (driving) {
    camera.position.y = 1.61;
    camera.position.x -= Math.sin(car.yaw) * 1.22;
    camera.position.z -= Math.cos(car.yaw) * 1.22;
    camera.rotation.x = -0.08;
  }
  const day = clamp(
    Math.sin(((state.hour + minutes / 60 - 5.5) / 14) * Math.PI) * 2,
    0,
    1,
  );
  skyLight.intensity = 0.48 + day * 1.15;
  sun.intensity = 0.13 + day * 3;
  scene.fog.color.copy(nightFog).lerp(dayFog, day);
  weather(camera, elapsed, day);
  for (const person of peopleMeshes) person(elapsed, player, dt);
  const room = doors.find(
    (d) =>
      Math.abs(player.x - d.x) < d.width / 2 &&
      Math.abs(player.z - d.z + 4) < 4,
  );
  cabinLight.visible = !!room;
  if (!state.mute && !document.hidden)
    audio.play({
      driving,
      speed: car.speed,
      moving: ['w', 's', 'a', 'd'].some((k) => keys.has(k)),
      running: keys.has('shift'),
      inside: !!room,
      road:
        Math.abs(player.x - roadX(player.z)) < 2.36 ||
        Math.abs(player.z - 6) < 1.7,
      light: day,
    });
  if (room) cabinLight.position.set(room.x, 2.8, room.z - 4);
  near = driving ? null : findNearby(player.x, player.z, residents, 2.8);
  if (!near && !driving) {
    const place =
      room?.place ||
      findNearby(player.x, player.z, doors, 2.35)?.place ||
      findNearby(player.x, player.z, [park], 4);
    if (place?.id) near = { ...place, kind: 'place' };
  }
  const byCar = Math.hypot(car.x - player.x, car.z - player.z) < 3.5;
  $('prompt').hidden = !near && !byCar;
  $('prompt').textContent = near
    ? '[ E ]  ' +
      (near.kind === 'person' ? 'Hablar con ' : '') +
      near.name +
      (byCar ? ' · F auto' : '')
    : driving
      ? Math.round(Math.abs(car.speed) * 3.6) + ' km/h  ·  F bajar'
      : state.vehicleOwned || state.rental === state.day
        ? 'F subir'
        : 'F alquilar · $25 por día';
  if (noticeTimer > 0 && (noticeTimer -= dt) <= 0) $('toast').hidden = true;
  if (elapsed - lastStats > 0.25) {
    drawMap();
    lastStats = elapsed;
  }
  if (elapsed - lastSave > 5) {
    stateSave();
    lastSave = elapsed;
  }
  renderer.render(scene, camera);
  if (location.search.includes('qa'))
    canvas.dataset.frame = JSON.stringify({
      x: player.x,
      z: player.z,
      yaw: player.yaw,
      driving,
      room: room?.place.id,
      near: near?.id,
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
    });
}
window.addEventListener('pagehide', () => {
  if (started) stateSave();
});
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  paused = true;
  notify('Recuperando gráficos…');
});
canvas.addEventListener('webglcontextrestored', () => {
  paused = false;
  sun.shadow.needsUpdate = true;
});
renderHud();
camera.position.set(roadX(15), 3.3, 15);
camera.rotation.x = -0.1;
weather(camera, 0, 1);
renderer.render(scene, camera);
$('startupError').textContent = '';
$('start').disabled = false;
animate();
