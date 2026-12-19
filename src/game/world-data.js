import { PLACES } from '../core/town.js';
export const positions = [
  { id: 'home', x: -10, z: -4, color: 0xb9a783, activity: 'rest' },
  { id: 'warehouse', x: 10, z: -23, color: 0x918779, activity: 'work' },
  { id: 'school', x: -13, z: -23, color: 0xc5ae8f, activity: 'training' },
  { id: 'park', x: 16, z: 21, color: 0x738f60, activity: 'socialize' },
  { id: 'bakery', x: 9, z: -3, color: 0xdab890, activity: 'eat' },
  { id: 'garage', x: 22, z: 41, color: 0x998d83, activity: 'repair' },
];
export const buildings = positions.map((p) => ({
  ...PLACES.find((q) => q.id === p.id),
  ...p,
}));
export function canMove(x, z, obstacles = []) {
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(z) ||
    Math.abs(x) > 146 ||
    Math.abs(z) > 146
  )
    return false;
  return !obstacles.some(
    (o) =>
      Math.abs(x - o.x) < o.w / 2 + 0.32 && Math.abs(z - o.z) < o.d / 2 + 0.32,
  );
}
export function findNearby(x, z, objects, radius = 4.5) {
  let nearest = null,
    dist = radius;
  for (const o of objects) {
    const d = Math.hypot(x - o.x, z - o.z);
    if (d < dist) {
      dist = d;
      nearest = o;
    }
  }
  return nearest;
}
